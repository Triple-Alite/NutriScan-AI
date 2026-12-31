import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import { db, logApiUsage } from './src/server/db.ts';
import {
  hashPassword,
  isAdminPasscodeConfigured,
  mapUserProfile,
  optionalAuth,
  requireAdmin,
  requireAuth,
  signToken,
  verifyAdminPasscode,
  verifyPassword,
  type AuthenticatedRequest,
} from './src/server/auth.ts';
import {
  analyzeFoodImageWithGemini,
  GeminiConfigError,
  GeminiUpstreamError,
  reanalyzeFoodItemsWithGemini,
  sumScanTotals,
} from './src/server/geminiService.ts';
import {
  NUTRITION_CATALOG,
  matchFoodToCatalog,
  searchNutritionFoods,
} from './src/server/nutritionCatalog.ts';
import {
  applyCookingMethodAdjustment,
  askNutritionAssistant,
  extractNutritionLabelWithGemini,
  generateDailyCoachBrief,
  generateMealPlanWithGemini,
  generateRecommendationsWithGemini,
  parseNaturalLanguageMeal,
} from './src/server/advancedServices.ts';
import type {
  AnalyzedFoodItem,
  AssistantMessage,
  BarcodeProductResult,
  CookingMethod,
  DailyMealLog,
  DietaryPreference,
  FoodScanRecord,
  GroceryItem,
  HealthInsights,
  HydrationLog,
  MealPlanDay,
  MealPlanRecord,
  MealSlot,
  SavedMealItemSnapshot,
  SavedMealTemplate,
  UserNutritionTargets,
  WeeklyReportData,
} from './src/shared/types.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Basic in-memory sliding-window rate limiter for AI & auth endpoints
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const record = rateLimitMap.get(key);
    if (!record || now > record.resetAt) {
      rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (record.count >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests in a short period. Please wait a moment before trying again.',
      });
      return;
    }
    record.count += 1;
    next();
  };
}

app.use(express.json({ limit: '10mb' }));

// Security headers compatible with iframe preview
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Request latency & API usage logging middleware for /api routes
app.use('/api', (req: AuthenticatedRequest, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    if (req.path !== '/health') {
      logApiUsage({
        endpoint: `${req.method} ${req.path}`,
        userId: req.userId ?? null,
        statusCode: res.statusCode,
        latencyMs: Date.now() - start,
        errorMessage: res.statusCode >= 400 ? `HTTP ${res.statusCode}` : null,
      });
    }
  });
  next();
});

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
]);

const VALID_DIETARY_PREFS = new Set<DietaryPreference>([
  'balanced',
  'vegetarian',
  'vegan',
  'high_protein',
  'low_sodium',
  'low_sugar',
  'gluten_free',
]);

function sanitizeDietaryPreferences(input: unknown): DietaryPreference[] {
  if (!Array.isArray(input)) return ['balanced'];
  const clean = input.filter(
    (p): p is DietaryPreference => typeof p === 'string' && VALID_DIETARY_PREFS.has(p as DietaryPreference)
  );
  return clean.length > 0 ? clean : ['balanced'];
}

function hydrateScan(scanId: string): FoodScanRecord | null {
  const scanRow = db
    .prepare('SELECT * FROM food_scans WHERE id = ?')
    .get(scanId) as
    | {
        id: string;
        user_id: string | null;
        meal_title: string;
        image_url: string | null;
        retain_image: number;
        scan_status: 'completed' | 'failed';
        total_calories: number;
        total_protein: number;
        total_carbs: number;
        total_fat: number;
        total_fibre: number;
        created_at: string;
      }
    | undefined;

  if (!scanRow) return null;

  const itemRows = db
    .prepare('SELECT * FROM scan_items WHERE scan_id = ?')
    .all(scanId) as Array<{
    id: string;
    food_name: string;
    food_category: AnalyzedFoodItem['foodCategory'];
    observed_cues: string;
    inferred_ingredients: string;
    uncertainties: string;
    estimated_portion: number;
    portion_unit: string;
    portion_multiplier: number;
    estimated_calories: number | null;
    protein: number | null;
    carbohydrates: number | null;
    fat: number | null;
    fibre: number | null;
    sugar: number | null;
    sodium: number | null;
    saturated_fat: number | null;
    micronutrients: string;
    nutritional_source: string;
    confidence_score: number;
    matched_catalog_id: string | null;
  }>;

  const insightRow = db
    .prepare('SELECT * FROM health_insights WHERE scan_id = ?')
    .get(scanId) as
    | {
        benefits: string;
        concerns: string;
        dietary_observations: string;
        portion_guidance: string;
        healthier_alternatives: string;
        meal_balance_suggestions: string;
        preparation_notes: string;
        disclaimer: string;
      }
    | undefined;

  const safeJson = <T,>(str: string | undefined, fallback: T): T => {
    if (!str) return fallback;
    try {
      return JSON.parse(str) as T;
    } catch {
      return fallback;
    }
  };

  return {
    id: scanRow.id,
    userId: scanRow.user_id,
    mealTitle: scanRow.meal_title,
    imageUrl: scanRow.retain_image ? scanRow.image_url : null,
    retainImage: Boolean(scanRow.retain_image),
    scanStatus: scanRow.scan_status,
    totalCalories: scanRow.total_calories,
    totalProtein: scanRow.total_protein,
    totalCarbs: scanRow.total_carbs,
    totalFat: scanRow.total_fat,
    totalFibre: scanRow.total_fibre,
    createdAt: scanRow.created_at,
    items: itemRows.map((row) => ({
      id: row.id,
      foodName: row.food_name,
      foodCategory: row.food_category,
      observedVisualCues: safeJson<string[]>(row.observed_cues, []),
      inferredIngredients: safeJson<string[]>(row.inferred_ingredients, []),
      uncertainties: safeJson<string[]>(row.uncertainties, []),
      estimatedPortion: row.estimated_portion,
      portionUnit: row.portion_unit,
      portionMultiplier: row.portion_multiplier,
      estimatedCalories: row.estimated_calories,
      protein: row.protein,
      carbohydrates: row.carbohydrates,
      fat: row.fat,
      fibre: row.fibre,
      sugar: row.sugar,
      sodium: row.sodium,
      saturatedFat: row.saturated_fat,
      micronutrients: safeJson(row.micronutrients, []),
      nutritionalSource: row.nutritional_source,
      confidenceScore: row.confidence_score,
      matchedCatalogId: row.matched_catalog_id,
    })),
    insights: {
      benefits: safeJson<string[]>(insightRow?.benefits, []),
      concerns: safeJson<string[]>(insightRow?.concerns, []),
      dietaryObservations: safeJson<string[]>(insightRow?.dietary_observations, []),
      portionGuidance: insightRow?.portion_guidance || '',
      healthierAlternatives: safeJson<string[]>(insightRow?.healthier_alternatives, []),
      mealBalanceSuggestions: safeJson<string[]>(insightRow?.meal_balance_suggestions, []),
      preparationNotes: insightRow?.preparation_notes || '',
      disclaimer:
        insightRow?.disclaimer ||
        'NutriScan AI provides general nutritional information only and is not a substitute for professional medical advice.',
    },
  };
}

function persistScanToDb(params: {
  scanId: string;
  userId: string;
  mealTitle: string;
  imageUrl: string | null;
  retainImage: boolean;
  items: AnalyzedFoodItem[];
  insights: HealthInsights;
}) {
  const totals = sumScanTotals(params.items);
  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO food_scans (id, user_id, meal_title, image_url, retain_image, scan_status, total_calories, total_protein, total_carbs, total_fat, total_fibre)
       VALUES (?, ?, ?, ?, ?, 'completed', ?, ?, ?, ?, ?)`
    ).run(
      params.scanId,
      params.userId,
      params.mealTitle,
      params.retainImage ? params.imageUrl : null,
      params.retainImage ? 1 : 0,
      totals.totalCalories,
      totals.totalProtein,
      totals.totalCarbs,
      totals.totalFat,
      totals.totalFibre
    );

    const insertItem = db.prepare(
      `INSERT INTO scan_items (
        id, scan_id, food_name, food_category, observed_cues, inferred_ingredients,
        uncertainties, estimated_portion, portion_unit, portion_multiplier,
        estimated_calories, protein, carbohydrates, fat, fibre, sugar, sodium,
        saturated_fat, micronutrients, nutritional_source, confidence_score, matched_catalog_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const item of params.items) {
      insertItem.run(
        crypto.randomUUID(),
        params.scanId,
        item.foodName,
        item.foodCategory,
        JSON.stringify(item.observedVisualCues),
        JSON.stringify(item.inferredIngredients),
        JSON.stringify(item.uncertainties),
        item.estimatedPortion,
        item.portionUnit,
        item.portionMultiplier,
        item.estimatedCalories,
        item.protein,
        item.carbohydrates,
        item.fat,
        item.fibre,
        item.sugar,
        item.sodium,
        item.saturatedFat,
        JSON.stringify(item.micronutrients),
        item.nutritionalSource,
        item.confidenceScore,
        item.matchedCatalogId ?? null
      );
    }

    db.prepare(
      `INSERT INTO health_insights (
        id, scan_id, benefits, concerns, dietary_observations, portion_guidance,
        healthier_alternatives, meal_balance_suggestions, preparation_notes, disclaimer
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      params.scanId,
      JSON.stringify(params.insights.benefits),
      JSON.stringify(params.insights.concerns),
      JSON.stringify(params.insights.dietaryObservations),
      params.insights.portionGuidance,
      JSON.stringify(params.insights.healthierAlternatives),
      JSON.stringify(params.insights.mealBalanceSuggestions),
      params.insights.preparationNotes,
      params.insights.disclaimer
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// ==========================================
// SYSTEM HEALTH
// ==========================================
app.get('/api/health', (_req, res) => {
  try {
    db.prepare('SELECT 1 as ok').get();
    const geminiConfigured =
      Boolean(process.env.GEMINI_API_KEY) && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY';
    res.json({
      status: 'ok',
      database: 'connected',
      aiEngine: geminiConfigured ? 'configured' : 'missing_key',
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({ status: 'error', database: 'unavailable' });
  }
});

// ==========================================
// AUTHENTICATION ROUTES
// ==========================================
app.post('/api/auth/register', rateLimit(15, 60_000), (req, res) => {
  const { fullName, email, password, dietaryPreferences } = req.body ?? {};

  if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.trim().length > 80) {
    res.status(400).json({ error: 'Please enter your full name (2 to 80 characters).' });
    return;
  }
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = db
    .prepare('SELECT id FROM profiles WHERE email = ?')
    .get(normalizedEmail) as { id: string } | undefined;

  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const userId = crypto.randomUUID();
  const prefs = sanitizeDietaryPreferences(dietaryPreferences);
  const passwordHash = hashPassword(password);

  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO profiles (id, full_name, email, password_hash, dietary_preferences)
       VALUES (?, ?, ?, ?, ?)`
    ).run(userId, fullName.trim(), normalizedEmail, passwordHash, JSON.stringify(prefs));

    db.prepare(
      `INSERT INTO user_settings (id, user_id, preferred_units, dietary_preferences, retain_scan_images)
       VALUES (?, ?, 'metric', ?, 1)`
    ).run(crypto.randomUUID(), userId, JSON.stringify(prefs));

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Registration failed:', err);
    res.status(500).json({ error: 'Unable to create account right now.' });
    return;
  }

  const user = mapUserProfile(userId);
  const token = signToken(userId, 'user');
  res.status(201).json({ token, user });
});

app.post('/api/auth/login', rateLimit(20, 60_000), (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const row = db
    .prepare('SELECT id, password_hash FROM profiles WHERE email = ?')
    .get(email.trim().toLowerCase()) as { id: string; password_hash: string } | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const user = mapUserProfile(row.id);
  const token = signToken(row.id, 'user');
  res.json({ token, user });
});

app.post('/api/auth/logout', (_req, res) => {
  res.json({ success: true });
});

app.post('/api/auth/forgot-password', rateLimit(10, 60_000), (req, res) => {
  const { email } = req.body ?? {};
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }

  const user = db
    .prepare('SELECT id FROM profiles WHERE email = ?')
    .get(email.trim().toLowerCase()) as { id: string } | undefined;

  if (user) {
    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
    db.prepare(
      `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at)
       VALUES (?, ?, ?, ?)`
    ).run(crypto.randomUUID(), user.id, tokenHash, expiresAt);
  }

  // Always return neutral confirmation to prevent email enumeration
  res.json({
    message:
      'If an account matches that email, a password reset request has been recorded. Signed-in users can also update their password directly in Settings.',
  });
});

// ==========================================
// FOOD ANALYSIS & HISTORY ROUTES
// ==========================================
app.post(
  '/api/food/analyze',
  optionalAuth,
  rateLimit(15, 60_000),
  async (req: AuthenticatedRequest, res) => {
    try {
      const { imageDataUrl, retainImage, dietaryPreferences, mealNote } = req.body ?? {};

      if (typeof imageDataUrl !== 'string' || !imageDataUrl.startsWith('data:image/')) {
        res.status(400).json({
          error: 'Please upload or capture a valid image file (JPEG, PNG, or WebP).',
        });
        return;
      }

      const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (!match) {
        res.status(400).json({ error: 'Unsupported or corrupted image encoding.' });
        return;
      }

      const mimeType = match[1].toLowerCase();
      const base64Data = match[2];

      if (!ALLOWED_IMAGE_MIME.has(mimeType)) {
        res.status(415).json({
          error: 'Unsupported image type. Please use JPEG, PNG, or WebP.',
        });
        return;
      }

      // Limit decoded image payload to ~6MB
      const approxBytes = Math.floor((base64Data.length * 3) / 4);
      if (approxBytes > 6 * 1024 * 1024) {
        res.status(413).json({
          error: 'Image file is too large (max 6 MB). Please select a smaller photograph.',
        });
        return;
      }

      let prefs = sanitizeDietaryPreferences(dietaryPreferences);
      let userRetainSetting = Boolean(retainImage);

      if (req.userId) {
        const profile = mapUserProfile(req.userId);
        if (profile) {
          prefs = profile.dietaryPreferences;
          userRetainSetting = retainImage !== undefined ? Boolean(retainImage) : profile.retainScanImages;
        }
      }

      const analysis = await analyzeFoodImageWithGemini({
        base64Data,
        mimeType,
        dietaryPreferences: prefs,
        mealNote: typeof mealNote === 'string' ? mealNote.slice(0, 200) : undefined,
      });

      const scanId = crypto.randomUUID();
      const totals = sumScanTotals(analysis.items);

      if (req.userId) {
        persistScanToDb({
          scanId,
          userId: req.userId,
          mealTitle: analysis.mealTitle,
          imageUrl: userRetainSetting ? imageDataUrl : null,
          retainImage: userRetainSetting,
          items: analysis.items,
          insights: analysis.insights,
        });

        const saved = hydrateScan(scanId);
        res.status(200).json(saved);
        return;
      }

      // Guest mode returns complete report without saving to persistent account history
      const guestResult: FoodScanRecord = {
        id: scanId,
        userId: null,
        mealTitle: analysis.mealTitle,
        imageUrl: imageDataUrl,
        retainImage: false,
        scanStatus: 'completed',
        ...totals,
        items: analysis.items,
        insights: analysis.insights,
        createdAt: new Date().toISOString(),
      };
      res.status(200).json(guestResult);
    } catch (err) {
      if (err instanceof GeminiConfigError || err instanceof GeminiUpstreamError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      console.error('Analyze endpoint error:', err);
      res.status(500).json({ error: 'An unexpected error occurred while analyzing your meal.' });
    }
  }
);

app.post(
  '/api/food/reanalyze',
  optionalAuth,
  rateLimit(20, 60_000),
  async (req: AuthenticatedRequest, res) => {
    try {
      const { scanId, items, dietaryPreferences } = req.body ?? {};
      if (!Array.isArray(items) || items.length === 0 || items.length > 20) {
        res.status(400).json({ error: 'Please provide 1 to 20 valid food items to recalculate.' });
        return;
      }

      const VALID_METHODS = new Set<CookingMethod>([
        'original',
        'boiled',
        'steamed',
        'grilled',
        'baked',
        'roasted',
        'fried',
      ]);

      const sanitizedItems = items.map((item) => {
        const portion = Number(item?.estimatedPortion);
        const mult = Number(item?.portionMultiplier);
        const cm = item?.cookingMethod;
        return {
          foodName: String(item?.foodName || '').trim().slice(0, 120),
          estimatedPortion: Number.isFinite(portion) && portion > 0 && portion <= 5000 ? portion : 100,
          portionUnit: String(item?.portionUnit || 'g').slice(0, 16),
          portionMultiplier: Number.isFinite(mult) && mult >= 0.25 && mult <= 10 ? mult : 1,
          cookingMethod:
            typeof cm === 'string' && VALID_METHODS.has(cm as CookingMethod)
              ? (cm as CookingMethod)
              : ('original' as CookingMethod),
          foodCategory: item?.foodCategory,
          observedVisualCues: Array.isArray(item?.observedVisualCues) ? item.observedVisualCues : undefined,
          inferredIngredients: Array.isArray(item?.inferredIngredients) ? item.inferredIngredients : undefined,
          uncertainties: Array.isArray(item?.uncertainties) ? item.uncertainties : undefined,
          confidenceScore: typeof item?.confidenceScore === 'number' ? item.confidenceScore : undefined,
        };
      });

      if (sanitizedItems.some((i) => !i.foodName)) {
        res.status(400).json({ error: 'Every food item must have a valid name.' });
        return;
      }

      let prefs = sanitizeDietaryPreferences(dietaryPreferences);
      if (req.userId) {
        const profile = mapUserProfile(req.userId);
        if (profile) prefs = profile.dietaryPreferences;
      }

      const updated = await reanalyzeFoodItemsWithGemini({
        items: sanitizedItems,
        dietaryPreferences: prefs,
      });

      const totals = sumScanTotals(updated.items);

      // Persist updates if user owns this scan
      if (req.userId && typeof scanId === 'string') {
        const existing = db
          .prepare('SELECT id, user_id, image_url, retain_image, created_at FROM food_scans WHERE id = ?')
          .get(scanId) as
          | { id: string; user_id: string | null; image_url: string | null; retain_image: number; created_at: string }
          | undefined;

        if (existing && existing.user_id === req.userId) {
          db.exec('BEGIN');
          try {
            db.prepare(
              `UPDATE food_scans
               SET meal_title = ?, total_calories = ?, total_protein = ?, total_carbs = ?, total_fat = ?, total_fibre = ?
               WHERE id = ? AND user_id = ?`
            ).run(
              updated.mealTitle,
              totals.totalCalories,
              totals.totalProtein,
              totals.totalCarbs,
              totals.totalFat,
              totals.totalFibre,
              scanId,
              req.userId
            );

            db.prepare('DELETE FROM scan_items WHERE scan_id = ?').run(scanId);
            const insertItem = db.prepare(
              `INSERT INTO scan_items (
                id, scan_id, food_name, food_category, observed_cues, inferred_ingredients,
                uncertainties, estimated_portion, portion_unit, portion_multiplier,
                estimated_calories, protein, carbohydrates, fat, fibre, sugar, sodium,
                saturated_fat, micronutrients, nutritional_source, confidence_score, matched_catalog_id
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            );
            for (const item of updated.items) {
              insertItem.run(
                crypto.randomUUID(),
                scanId,
                item.foodName,
                item.foodCategory,
                JSON.stringify(item.observedVisualCues),
                JSON.stringify(item.inferredIngredients),
                JSON.stringify(item.uncertainties),
                item.estimatedPortion,
                item.portionUnit,
                item.portionMultiplier,
                item.estimatedCalories,
                item.protein,
                item.carbohydrates,
                item.fat,
                item.fibre,
                item.sugar,
                item.sodium,
                item.saturatedFat,
                JSON.stringify(item.micronutrients),
                item.nutritionalSource,
                item.confidenceScore,
                item.matchedCatalogId ?? null
              );
            }

            db.prepare(
              `UPDATE health_insights
               SET benefits = ?, concerns = ?, dietary_observations = ?, portion_guidance = ?,
                   healthier_alternatives = ?, meal_balance_suggestions = ?, preparation_notes = ?
               WHERE scan_id = ?`
            ).run(
              JSON.stringify(updated.insights.benefits),
              JSON.stringify(updated.insights.concerns),
              JSON.stringify(updated.insights.dietaryObservations),
              updated.insights.portionGuidance,
              JSON.stringify(updated.insights.healthierAlternatives),
              JSON.stringify(updated.insights.mealBalanceSuggestions),
              updated.insights.preparationNotes,
              scanId
            );
            db.exec('COMMIT');
          } catch (err) {
            db.exec('ROLLBACK');
            throw err;
          }

          const hydrated = hydrateScan(scanId);
          res.json(hydrated);
          return;
        }
      }

      res.json({
        id: typeof scanId === 'string' ? scanId : crypto.randomUUID(),
        userId: req.userId ?? null,
        mealTitle: updated.mealTitle,
        imageUrl: null,
        retainImage: false,
        scanStatus: 'completed',
        ...totals,
        items: updated.items,
        insights: updated.insights,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      if (err instanceof GeminiConfigError || err instanceof GeminiUpstreamError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      console.error('Reanalyze error:', err);
      res.status(500).json({ error: 'Unable to recalculate nutrition report.' });
    }
  }
);

app.get('/api/food/scans', requireAuth, (req: AuthenticatedRequest, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const from = typeof req.query.from === 'string' ? req.query.from.trim() : '';
  const to = typeof req.query.to === 'string' ? req.query.to.trim() : '';

  const rows = db
    .prepare(
      `SELECT id FROM food_scans
       WHERE user_id = ?
       ORDER BY datetime(created_at) DESC
       LIMIT 100`
    )
    .all(req.userId!) as Array<{ id: string }>;

  let scans = rows
    .map((r) => hydrateScan(r.id))
    .filter((s): s is FoodScanRecord => s !== null);

  if (q) {
    scans = scans.filter(
      (s) =>
        s.mealTitle.toLowerCase().includes(q) ||
        s.items.some((i) => i.foodName.toLowerCase().includes(q))
    );
  }
  if (from) {
    scans = scans.filter((s) => s.createdAt.slice(0, 10) >= from);
  }
  if (to) {
    scans = scans.filter((s) => s.createdAt.slice(0, 10) <= to);
  }

  res.json({ scans });
});

app.get('/api/food/scans/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const scan = hydrateScan(String(req.params.id));
  if (!scan || scan.userId !== req.userId) {
    res.status(404).json({ error: 'Scan report not found.' });
    return;
  }
  res.json(scan);
});

app.delete('/api/food/scans/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = db
    .prepare('DELETE FROM food_scans WHERE id = ? AND user_id = ?')
    .run(String(req.params.id), req.userId!);

  if (result.changes === 0) {
    res.status(404).json({ error: 'Scan report not found or already deleted.' });
    return;
  }
  res.json({ success: true });
});

// ==========================================
// NUTRITION EXPLORER & COMPARISON
// ==========================================
app.get('/api/nutrition/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  const category = typeof req.query.category === 'string' ? req.query.category : 'all';
  const data = await searchNutritionFoods(q, category);
  res.json(data);
});

app.get('/api/nutrition/food/:id', (req, res) => {
  const food = NUTRITION_CATALOG.find((f) => f.id === req.params.id);
  if (!food) {
    res.status(404).json({ error: 'Food item not found in composition catalog.' });
    return;
  }
  res.json({ food });
});

// ==========================================
// USER PROFILE & SETTINGS
// ==========================================
app.get('/api/user/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = mapUserProfile(req.userId!);
  if (!user) {
    res.status(404).json({ error: 'Profile not found.' });
    return;
  }
  res.json({ user });
});

app.put('/api/user/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const { fullName, avatarUrl } = req.body ?? {};
  if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.trim().length > 80) {
    res.status(400).json({ error: 'Full name must be between 2 and 80 characters.' });
    return;
  }

  let cleanAvatar: string | null = null;
  if (typeof avatarUrl === 'string' && avatarUrl.trim()) {
    if (avatarUrl.startsWith('data:image/') && avatarUrl.length < 500_000) {
      cleanAvatar = avatarUrl;
    } else {
      res.status(400).json({ error: 'Invalid avatar image format.' });
      return;
    }
  }

  db.prepare(
    `UPDATE profiles SET full_name = ?, avatar_url = COALESCE(?, avatar_url), updated_at = datetime('now')
     WHERE id = ?`
  ).run(fullName.trim(), cleanAvatar, req.userId!);

  res.json({ user: mapUserProfile(req.userId!) });
});

app.put('/api/user/preferences', requireAuth, (req: AuthenticatedRequest, res) => {
  const {
    dietaryPreferences,
    preferredUnits,
    retainScanImages,
    notificationPreferences,
  } = req.body ?? {};

  const prefs = sanitizeDietaryPreferences(dietaryPreferences);
  const units = preferredUnits === 'imperial' ? 'imperial' : 'metric';
  const retain = retainScanImages === false ? 0 : 1;
  const notif = {
    weeklyDigest: Boolean(notificationPreferences?.weeklyDigest ?? true),
    portionTips: Boolean(notificationPreferences?.portionTips ?? true),
  };

  db.prepare(
    `UPDATE profiles SET dietary_preferences = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(JSON.stringify(prefs), req.userId!);

  db.prepare(
    `INSERT INTO user_settings (id, user_id, preferred_units, dietary_preferences, retain_scan_images, notification_preferences, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       preferred_units = excluded.preferred_units,
       dietary_preferences = excluded.dietary_preferences,
       retain_scan_images = excluded.retain_scan_images,
       notification_preferences = excluded.notification_preferences,
       updated_at = datetime('now')`
  ).run(
    crypto.randomUUID(),
    req.userId!,
    units,
    JSON.stringify(prefs),
    retain,
    JSON.stringify(notif)
  );

  res.json({ user: mapUserProfile(req.userId!) });
});

app.put('/api/user/password', requireAuth, (req: AuthenticatedRequest, res) => {
  const { currentPassword, newPassword } = req.body ?? {};
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
    res.status(400).json({ error: 'Current and new passwords are required.' });
    return;
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
    return;
  }

  const row = db
    .prepare('SELECT password_hash FROM profiles WHERE id = ?')
    .get(req.userId!) as { password_hash: string } | undefined;

  if (!row || !verifyPassword(currentPassword, row.password_hash)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  db.prepare(
    `UPDATE profiles SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(hashPassword(newPassword), req.userId!);

  res.json({ success: true });
});

const DEFAULT_TARGETS: UserNutritionTargets = {
  dailyCalories: 2000,
  proteinGrams: 90,
  carbsGrams: 240,
  fatGrams: 65,
  fibreGrams: 28,
  waterMl: 2500,
  goalMode: 'maintain',
};

function getTargetsForUser(userId: string): UserNutritionTargets {
  const row = db
    .prepare(
      `SELECT daily_calories as dailyCalories, protein_grams as proteinGrams,
              carbs_grams as carbsGrams, fat_grams as fatGrams,
              fibre_grams as fibreGrams, water_ml as waterMl,
              goal_mode as goalMode, updated_at as updatedAt
       FROM user_targets WHERE user_id = ?`
    )
    .get(userId) as unknown as UserNutritionTargets | undefined;
  return row ?? DEFAULT_TARGETS;
}

app.get('/api/user/targets', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ targets: getTargetsForUser(req.userId!) });
});

app.put('/api/user/targets', requireAuth, (req: AuthenticatedRequest, res) => {
  const body = req.body ?? {};
  const clampInt = (val: unknown, fallback: number, min: number, max: number) => {
    const n = Math.round(Number(val));
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };

  const dailyCalories = clampInt(body.dailyCalories, 2000, 1000, 6000);
  const proteinGrams = clampInt(body.proteinGrams, 90, 25, 400);
  const carbsGrams = clampInt(body.carbsGrams, 240, 20, 800);
  const fatGrams = clampInt(body.fatGrams, 65, 15, 300);
  const fibreGrams = clampInt(body.fibreGrams, 28, 10, 100);
  const waterMl = clampInt(body.waterMl, 2500, 500, 8000);
  const goalMode =
    body.goalMode === 'lose' || body.goalMode === 'gain' ? body.goalMode : 'maintain';

  db.prepare(
    `INSERT INTO user_targets (
       user_id, daily_calories, protein_grams, carbs_grams, fat_grams,
       fibre_grams, water_ml, goal_mode, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       daily_calories = excluded.daily_calories,
       protein_grams = excluded.protein_grams,
       carbs_grams = excluded.carbs_grams,
       fat_grams = excluded.fat_grams,
       fibre_grams = excluded.fibre_grams,
       water_ml = excluded.water_ml,
       goal_mode = excluded.goal_mode,
       updated_at = datetime('now')`
  ).run(req.userId!, dailyCalories, proteinGrams, carbsGrams, fatGrams, fibreGrams, waterMl, goalMode);

  res.json({ targets: getTargetsForUser(req.userId!) });
});

// ==========================================
// ADMINISTRATION (PROTECTED)
// ==========================================
app.get('/api/admin/status', (_req, res) => {
  const { hasEnvPasscode, hasStoredHash } = isAdminPasscodeConfigured();
  res.json({
    configured: hasEnvPasscode || hasStoredHash,
    needsFirstRunSetup: !hasEnvPasscode && !hasStoredHash,
  });
});

app.post('/api/admin/bootstrap', rateLimit(10, 60_000), (req, res) => {
  const { passcode } = req.body ?? {};
  const { hasEnvPasscode, hasStoredHash } = isAdminPasscodeConfigured();

  if (hasEnvPasscode || hasStoredHash) {
    res.status(409).json({
      error: 'Administrator passcode is already configured. Please sign in instead.',
    });
    return;
  }

  if (typeof passcode !== 'string' || passcode.length < 8 || passcode.length > 128) {
    res.status(400).json({ error: 'Choose an admin passcode between 8 and 128 characters.' });
    return;
  }

  const hashed = hashPassword(passcode);
  db.prepare(
    `INSERT INTO system_secrets (key, value, updated_at) VALUES ('admin_passcode_hash', ?, datetime('now'))`
  ).run(hashed);

  const token = signToken('admin', 'admin');
  res.status(201).json({ token });
});

app.post('/api/admin/login', rateLimit(10, 60_000), (req, res) => {
  const { passcode } = req.body ?? {};
  if (typeof passcode !== 'string' || !verifyAdminPasscode(passcode)) {
    res.status(401).json({ error: 'Invalid administrator passcode.' });
    return;
  }
  const token = signToken('admin', 'admin');
  res.json({ token });
});

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const totalUsersRow = db.prepare('SELECT COUNT(*) as c FROM profiles').get() as { c: number };
  const totalScansRow = db.prepare('SELECT COUNT(*) as c FROM food_scans').get() as { c: number };
  const scansTodayRow = db
    .prepare("SELECT COUNT(*) as c FROM food_scans WHERE date(created_at) = date('now')")
    .get() as { c: number };
  const failedRow = db
    .prepare('SELECT COUNT(*) as c FROM api_usage_logs WHERE status_code >= 400')
    .get() as { c: number };
  const avgLatRow = db
    .prepare('SELECT COALESCE(AVG(latency_ms), 0) as avg_ms FROM api_usage_logs')
    .get() as { avg_ms: number };

  const users = db
    .prepare(
      `SELECT p.id, p.full_name as fullName, p.email, p.created_at as createdAt,
              COUNT(f.id) as scanCount
       FROM profiles p
       LEFT JOIN food_scans f ON f.user_id = p.id
       GROUP BY p.id
       ORDER BY datetime(p.created_at) DESC
       LIMIT 50`
    )
    .all();

  const recentLogs = db
    .prepare(
      `SELECT id, endpoint, status_code as statusCode, latency_ms as latencyMs,
              error_message as errorMessage, created_at as createdAt
       FROM api_usage_logs
       ORDER BY id DESC
       LIMIT 40`
    )
    .all();

  res.json({
    totalUsers: totalUsersRow.c,
    totalScans: totalScansRow.c,
    scansToday: scansTodayRow.c,
    failedScans: failedRow.c,
    avgLatencyMs: Math.round(avgLatRow.avg_ms),
    users,
    recentLogs,
  });
});

// ==========================================
// AI NUTRITION ASSISTANT
// ==========================================
app.get('/api/assistant/messages', optionalAuth, (req: AuthenticatedRequest, res) => {
  if (!req.userId) {
    res.json({ messages: [] });
    return;
  }
  const rows = db
    .prepare(
      `SELECT id, role, content, referenced_foods, created_at
       FROM assistant_messages
       WHERE user_id = ?
       ORDER BY datetime(created_at) ASC
       LIMIT 60`
    )
    .all(req.userId) as Array<{
    id: string;
    role: 'user' | 'assistant';
    content: string;
    referenced_foods: string;
    created_at: string;
  }>;

  const messages: AssistantMessage[] = rows.map((r) => {
    let refs: string[] = [];
    try {
      refs = JSON.parse(r.referenced_foods);
    } catch {
      refs = [];
    }
    return {
      id: r.id,
      role: r.role,
      content: r.content,
      referencedFoods: refs,
      createdAt: r.created_at,
    };
  });
  res.json({ messages });
});

app.post(
  '/api/assistant/chat',
  optionalAuth,
  rateLimit(25, 60_000),
  async (req: AuthenticatedRequest, res) => {
    try {
      const { question, history } = req.body ?? {};
      if (typeof question !== 'string' || question.trim().length < 2 || question.trim().length > 1000) {
        res.status(400).json({ error: 'Please enter a nutrition question (2 to 1000 characters).' });
        return;
      }

      let prefs: DietaryPreference[] = ['balanced'];
      let recentMealsSummary = '';
      let todayContextSummary = '';
      let priorHistory: AssistantMessage[] = Array.isArray(history) ? history.slice(-8) : [];

      if (req.userId) {
        const profile = mapUserProfile(req.userId);
        if (profile) prefs = profile.dietaryPreferences;

        const todayKey = new Date().toISOString().slice(0, 10);
        const userTargets = getTargetsForUser(req.userId);
        const todayScanAgg = db
          .prepare(
            `SELECT COALESCE(SUM(total_calories), 0) as cals,
                    COALESCE(SUM(total_protein), 0) as pro,
                    COALESCE(SUM(total_carbs), 0) as carbs,
                    COALESCE(SUM(total_fat), 0) as fat,
                    COALESCE(SUM(total_fibre), 0) as fibre
             FROM food_scans WHERE user_id = ? AND date(created_at) = ?`
          )
          .get(req.userId, todayKey) as {
          cals: number;
          pro: number;
          carbs: number;
          fat: number;
          fibre: number;
        };
        const todayLogAgg = db
          .prepare(
            `SELECT COALESCE(SUM(calories), 0) as cals,
                    COALESCE(SUM(protein), 0) as pro,
                    COALESCE(SUM(carbohydrates), 0) as carbs,
                    COALESCE(SUM(fat), 0) as fat,
                    COALESCE(SUM(fibre), 0) as fibre
             FROM daily_meal_logs WHERE user_id = ? AND log_date = ?`
          )
          .get(req.userId, todayKey) as {
          cals: number;
          pro: number;
          carbs: number;
          fat: number;
          fibre: number;
        };
        const todayHydAgg = db
          .prepare(
            `SELECT COALESCE(SUM(amount_ml), 0) as waterMl
             FROM hydration_logs WHERE user_id = ? AND log_date = ?`
          )
          .get(req.userId, todayKey) as { waterMl: number };

        const tCal = Math.round((todayScanAgg.cals || 0) + (todayLogAgg.cals || 0));
        const tPro = Number(((todayScanAgg.pro || 0) + (todayLogAgg.pro || 0)).toFixed(1));
        const tCarb = Number(((todayScanAgg.carbs || 0) + (todayLogAgg.carbs || 0)).toFixed(1));
        const tFat = Number(((todayScanAgg.fat || 0) + (todayLogAgg.fat || 0)).toFixed(1));
        const tFib = Number(((todayScanAgg.fibre || 0) + (todayLogAgg.fibre || 0)).toFixed(1));
        const tWater = Math.round(todayHydAgg.waterMl || 0);

        todayContextSummary = `Today (${todayKey}) intake so far: ${tCal} / ${userTargets.dailyCalories} kcal, ${tPro} / ${userTargets.proteinGrams}g protein, ${tCarb} / ${userTargets.carbsGrams}g carbs, ${tFat} / ${userTargets.fatGrams}g fat, ${tFib} / ${userTargets.fibreGrams}g fibre, ${tWater} / ${userTargets.waterMl} ml water (goal mode: ${userTargets.goalMode}).`;

        const recentLogs = db
          .prepare(
            `SELECT meal_slot, food_name, calories, log_date FROM daily_meal_logs
             WHERE user_id = ? ORDER BY log_date DESC, created_at DESC LIMIT 8`
          )
          .all(req.userId) as Array<{
          meal_slot: string;
          food_name: string;
          calories: number;
          log_date: string;
        }>;
        if (recentLogs.length > 0) {
          recentMealsSummary = recentLogs
            .map((l) => `${l.log_date} (${l.meal_slot}): ${l.food_name} (~${l.calories} kcal)`)
            .join('\n');
        }

        const dbMsgs = db
          .prepare(
            `SELECT id, role, content, created_at FROM assistant_messages
             WHERE user_id = ? ORDER BY datetime(created_at) DESC LIMIT 8`
          )
          .all(req.userId) as unknown as AssistantMessage[];
        priorHistory = dbMsgs.reverse();
      }

      const reply = await askNutritionAssistant({
        question: question.trim(),
        history: priorHistory,
        dietaryPreferences: prefs,
        recentMealsSummary,
        todayContextSummary,
      });

      const userMsg: AssistantMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        content: question.trim(),
        createdAt: new Date().toISOString(),
      };
      const assistantMsg: AssistantMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: reply.answer,
        referencedFoods: reply.referencedFoods,
        createdAt: new Date().toISOString(),
      };

      if (req.userId) {
        const stmt = db.prepare(
          `INSERT INTO assistant_messages (id, user_id, role, content, referenced_foods)
           VALUES (?, ?, ?, ?, ?)`
        );
        stmt.run(userMsg.id, req.userId, 'user', userMsg.content, '[]');
        stmt.run(
          assistantMsg.id,
          req.userId,
          'assistant',
          assistantMsg.content,
          JSON.stringify(assistantMsg.referencedFoods || [])
        );
      }

      res.json({ userMessage: userMsg, assistantMessage: assistantMsg });
    } catch (err) {
      if (err instanceof GeminiConfigError || err instanceof GeminiUpstreamError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      console.error('Assistant chat error:', err);
      res.status(500).json({ error: 'Unable to answer your question right now.' });
    }
  }
);

app.delete('/api/assistant/messages', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare('DELETE FROM assistant_messages WHERE user_id = ?').run(req.userId!);
  res.json({ success: true });
});

// ==========================================
// DAILY NUTRITION TRACKER
// ==========================================
const VALID_SLOTS = new Set<MealSlot>(['breakfast', 'lunch', 'dinner', 'snack']);
const VALID_COOKING = new Set<CookingMethod>([
  'original',
  'boiled',
  'steamed',
  'grilled',
  'baked',
  'roasted',
  'fried',
]);

app.get('/api/tracker/logs', requireAuth, (req: AuthenticatedRequest, res) => {
  const dateParam = typeof req.query.date === 'string' ? req.query.date.trim() : '';
  const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
    ? dateParam
    : new Date().toISOString().slice(0, 10);

  const rows = db
    .prepare(
      `SELECT id, user_id as userId, log_date as logDate, meal_slot as mealSlot,
              food_name as foodName, serving_amount as servingAmount, serving_unit as servingUnit,
              cooking_method as cookingMethod, calories, protein, carbohydrates, fat, fibre,
              sodium, source, created_at as createdAt
       FROM daily_meal_logs
       WHERE user_id = ? AND log_date = ?
       ORDER BY datetime(created_at) ASC`
    )
    .all(req.userId!, targetDate) as unknown as DailyMealLog[];

  res.json({ date: targetDate, logs: rows });
});

app.post('/api/tracker/logs', requireAuth, (req: AuthenticatedRequest, res) => {
  const {
    logDate,
    mealSlot,
    foodName,
    catalogId,
    servingAmount,
    servingUnit,
    cookingMethod,
    calories,
    protein,
    carbohydrates,
    fat,
    fibre,
    sodium,
    source,
  } = req.body ?? {};

  const dateStr =
    typeof logDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(logDate)
      ? logDate
      : new Date().toISOString().slice(0, 10);

  if (typeof mealSlot !== 'string' || !VALID_SLOTS.has(mealSlot as MealSlot)) {
    res.status(400).json({ error: 'Meal slot must be breakfast, lunch, dinner, or snack.' });
    return;
  }
  if (typeof foodName !== 'string' || foodName.trim().length < 1 || foodName.trim().length > 140) {
    res.status(400).json({ error: 'Please provide a valid food name.' });
    return;
  }

  const method: CookingMethod =
    typeof cookingMethod === 'string' && VALID_COOKING.has(cookingMethod as CookingMethod)
      ? (cookingMethod as CookingMethod)
      : 'original';

  let finalAmount = Number(servingAmount);
  if (!Number.isFinite(finalAmount) || finalAmount <= 0 || finalAmount > 5000) {
    finalAmount = 100;
  }
  let finalUnit = typeof servingUnit === 'string' && servingUnit.trim() ? servingUnit.trim().slice(0, 16) : 'g';

  let finalCal = Number(calories);
  let finalPro = Number(protein);
  let finalCarb = Number(carbohydrates);
  let finalFat = Number(fat);
  let finalFibre = Number(fibre);
  let finalSodium = sodium !== null && sodium !== undefined ? Number(sodium) : null;
  let finalSource =
    typeof source === 'string' && source.trim() ? source.trim().slice(0, 120) : 'User Logged Entry';

  // Ground in verified catalog if catalogId or exact match is supplied and user did not pass custom overrides
  const catalogMatch =
    (typeof catalogId === 'string' && NUTRITION_CATALOG.find((c) => c.id === catalogId)) ||
    (!Number.isFinite(finalCal) ? matchFoodToCatalog(foodName) : null);

  if (catalogMatch && (!Number.isFinite(finalCal) || catalogId)) {
    const scale = finalAmount / (catalogMatch.servingSize || 100);
    let item: AnalyzedFoodItem = {
      foodName: catalogMatch.name,
      foodCategory: 'prepared_meal',
      observedVisualCues: [],
      inferredIngredients: [],
      uncertainties: [],
      estimatedPortion: finalAmount,
      portionUnit: finalUnit || catalogMatch.servingUnit,
      portionMultiplier: 1,
      estimatedCalories: Math.round(catalogMatch.calories * scale),
      protein: Number((catalogMatch.protein * scale).toFixed(1)),
      carbohydrates: Number((catalogMatch.carbohydrates * scale).toFixed(1)),
      fat: Number((catalogMatch.fat * scale).toFixed(1)),
      fibre: Number((catalogMatch.fibre * scale).toFixed(1)),
      sugar: null,
      sodium: catalogMatch.sodium !== null ? Math.round(catalogMatch.sodium * scale) : null,
      saturatedFat: null,
      micronutrients: [],
      nutritionalSource: catalogMatch.source,
      confidenceScore: 0.9,
    };
    if (method !== 'original') {
      item = applyCookingMethodAdjustment(item, method);
    }
    finalCal = item.estimatedCalories ?? 0;
    finalPro = item.protein ?? 0;
    finalCarb = item.carbohydrates ?? 0;
    finalFat = item.fat ?? 0;
    finalFibre = item.fibre ?? 0;
    finalSodium = item.sodium;
    finalSource = item.nutritionalSource;
    finalUnit = catalogMatch.servingUnit;
  } else {
    finalCal = Number.isFinite(finalCal) && finalCal >= 0 ? Math.round(finalCal) : 0;
    finalPro = Number.isFinite(finalPro) && finalPro >= 0 ? Number(finalPro.toFixed(1)) : 0;
    finalCarb = Number.isFinite(finalCarb) && finalCarb >= 0 ? Number(finalCarb.toFixed(1)) : 0;
    finalFat = Number.isFinite(finalFat) && finalFat >= 0 ? Number(finalFat.toFixed(1)) : 0;
    finalFibre = Number.isFinite(finalFibre) && finalFibre >= 0 ? Number(finalFibre.toFixed(1)) : 0;
    if (finalSodium !== null && (!Number.isFinite(finalSodium) || finalSodium < 0)) {
      finalSodium = null;
    }
  }

  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO daily_meal_logs (
      id, user_id, log_date, meal_slot, food_name, serving_amount, serving_unit,
      cooking_method, calories, protein, carbohydrates, fat, fibre, sodium, source
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    req.userId!,
    dateStr,
    mealSlot,
    foodName.trim(),
    finalAmount,
    finalUnit,
    method,
    finalCal,
    finalPro,
    finalCarb,
    finalFat,
    finalFibre,
    finalSodium,
    finalSource
  );

  const created = db
    .prepare(
      `SELECT id, user_id as userId, log_date as logDate, meal_slot as mealSlot,
              food_name as foodName, serving_amount as servingAmount, serving_unit as servingUnit,
              cooking_method as cookingMethod, calories, protein, carbohydrates, fat, fibre,
              sodium, source, created_at as createdAt
       FROM daily_meal_logs WHERE id = ?`
    )
    .get(id) as unknown as DailyMealLog;

  res.status(201).json({ log: created });
});

app.delete('/api/tracker/logs/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = db
    .prepare('DELETE FROM daily_meal_logs WHERE id = ? AND user_id = ?')
    .run(String(req.params.id), req.userId!);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Log entry not found.' });
    return;
  }
  res.json({ success: true });
});

app.get('/api/tracker/hydration', requireAuth, (req: AuthenticatedRequest, res) => {
  const dateParam = typeof req.query.date === 'string' ? req.query.date.trim() : '';
  const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
    ? dateParam
    : new Date().toISOString().slice(0, 10);

  const logs = db
    .prepare(
      `SELECT id, user_id as userId, log_date as logDate, amount_ml as amountMl,
              beverage, created_at as createdAt
       FROM hydration_logs
       WHERE user_id = ? AND log_date = ?
       ORDER BY datetime(created_at) DESC`
    )
    .all(req.userId!, targetDate) as unknown as HydrationLog[];

  const totalMl = logs.reduce((sum, l) => sum + (l.amountMl || 0), 0);
  res.json({ date: targetDate, logs, totalMl });
});

app.post('/api/tracker/hydration', requireAuth, (req: AuthenticatedRequest, res) => {
  const { logDate, amountMl, beverage } = req.body ?? {};
  const dateStr =
    typeof logDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(logDate)
      ? logDate
      : new Date().toISOString().slice(0, 10);
  const ml = Math.round(Number(amountMl));
  if (!Number.isFinite(ml) || ml < 50 || ml > 3000) {
    res.status(400).json({ error: 'Hydration amount must be between 50 ml and 3000 ml.' });
    return;
  }
  const cleanBev =
    typeof beverage === 'string' && beverage.trim()
      ? beverage.trim().slice(0, 40)
      : 'Water';

  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO hydration_logs (id, user_id, log_date, amount_ml, beverage)
     VALUES (?, ?, ?, ?, ?)`
  ).run(id, req.userId!, dateStr, ml, cleanBev);

  const created = db
    .prepare(
      `SELECT id, user_id as userId, log_date as logDate, amount_ml as amountMl,
              beverage, created_at as createdAt
       FROM hydration_logs WHERE id = ?`
    )
    .get(id) as unknown as HydrationLog;

  res.status(201).json({ log: created });
});

app.delete('/api/tracker/hydration/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = db
    .prepare('DELETE FROM hydration_logs WHERE id = ? AND user_id = ?')
    .run(String(req.params.id), req.userId!);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Hydration entry not found.' });
    return;
  }
  res.json({ success: true });
});

// ==========================================
// NATURAL LANGUAGE QUICK MEAL PARSER
// ==========================================
app.post(
  '/api/tracker/parse-meal',
  requireAuth,
  rateLimit(20, 10 * 60 * 1000),
  async (req: AuthenticatedRequest, res) => {
    try {
      const { text } = req.body ?? {};
      if (typeof text !== 'string' || text.trim().length < 2 || text.trim().length > 500) {
        res.status(400).json({ error: 'Please describe your meal (between 2 and 500 characters).' });
        return;
      }
      const profile = mapUserProfile(req.userId!);
      const items = await parseNaturalLanguageMeal({
        text: text.trim(),
        dietaryPreferences: profile?.dietaryPreferences ?? ['balanced'],
      });
      res.json({ items });
    } catch (err) {
      if (err instanceof GeminiConfigError || err instanceof GeminiUpstreamError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      console.error('Quick meal parse error:', err);
      res.status(500).json({ error: 'Unable to parse that meal description right now.' });
    }
  }
);

// ==========================================
// SAVED FAVORITE PLATES (REUSABLE MEALS)
// ==========================================
app.get('/api/saved-meals', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT id, user_id as userId, title, meal_slot as mealSlot,
              total_calories as totalCalories, total_protein as totalProtein,
              total_carbs as totalCarbs, total_fat as totalFat,
              total_fibre as totalFibre, items_json as itemsJson,
              source, created_at as createdAt
       FROM saved_meals
       WHERE user_id = ?
       ORDER BY datetime(created_at) DESC
       LIMIT 40`
    )
    .all(req.userId!) as Array<
    Omit<SavedMealTemplate, 'items'> & { itemsJson: string }
  >;

  const meals: SavedMealTemplate[] = rows.map((r) => {
    let items: SavedMealItemSnapshot[] = [];
    try {
      items = JSON.parse(r.itemsJson) as SavedMealItemSnapshot[];
    } catch {
      items = [];
    }
    return {
      id: r.id,
      userId: r.userId,
      title: r.title,
      mealSlot: r.mealSlot,
      totalCalories: r.totalCalories,
      totalProtein: r.totalProtein,
      totalCarbs: r.totalCarbs,
      totalFat: r.totalFat,
      totalFibre: r.totalFibre,
      items,
      source: r.source,
      createdAt: r.createdAt,
    };
  });

  res.json({ meals });
});

app.post('/api/saved-meals', requireAuth, (req: AuthenticatedRequest, res) => {
  const { title, mealSlot, items, source } = req.body ?? {};
  if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 140) {
    res.status(400).json({ error: 'Please provide a valid meal title (2–140 characters).' });
    return;
  }
  const slot: MealSlot =
    typeof mealSlot === 'string' && VALID_SLOTS.has(mealSlot as MealSlot)
      ? (mealSlot as MealSlot)
      : 'lunch';
  if (!Array.isArray(items) || items.length === 0 || items.length > 20) {
    res.status(400).json({ error: 'Saved meal must include between 1 and 20 items.' });
    return;
  }

  const sanitizedItems: SavedMealItemSnapshot[] = items.map((raw) => {
    const method: CookingMethod =
      typeof raw?.cookingMethod === 'string' && VALID_COOKING.has(raw.cookingMethod as CookingMethod)
        ? (raw.cookingMethod as CookingMethod)
        : 'original';
    const amt = Math.max(1, Math.min(5000, Number(raw?.servingAmount) || 100));
    const cal = Math.max(0, Math.min(10000, Math.round(Number(raw?.calories) || 0)));
    const pro = Number(Math.max(0, Math.min(500, Number(raw?.protein) || 0)).toFixed(1));
    const carb = Number(Math.max(0, Math.min(1000, Number(raw?.carbohydrates) || 0)).toFixed(1));
    const fat = Number(Math.max(0, Math.min(500, Number(raw?.fat) || 0)).toFixed(1));
    const fib = Number(Math.max(0, Math.min(200, Number(raw?.fibre) || 0)).toFixed(1));

    return {
      foodName: String(raw?.foodName || 'Food item').trim().slice(0, 140),
      servingAmount: amt,
      servingUnit: String(raw?.servingUnit || 'g').trim().slice(0, 16),
      cookingMethod: method,
      calories: cal,
      protein: pro,
      carbohydrates: carb,
      fat,
      fibre: fib,
      source: String(raw?.source || 'Saved Meal Snapshot').trim().slice(0, 120),
    };
  });

  const totalCalories = Math.round(sanitizedItems.reduce((s, i) => s + i.calories, 0));
  const totalProtein = Number(sanitizedItems.reduce((s, i) => s + i.protein, 0).toFixed(1));
  const totalCarbs = Number(sanitizedItems.reduce((s, i) => s + i.carbohydrates, 0).toFixed(1));
  const totalFat = Number(sanitizedItems.reduce((s, i) => s + i.fat, 0).toFixed(1));
  const totalFibre = Number(sanitizedItems.reduce((s, i) => s + i.fibre, 0).toFixed(1));
  const cleanSource =
    typeof source === 'string' && source.trim() ? source.trim().slice(0, 120) : 'Saved User Plate';

  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO saved_meals (
       id, user_id, title, meal_slot, total_calories, total_protein,
       total_carbs, total_fat, total_fibre, items_json, source
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    req.userId!,
    title.trim(),
    slot,
    totalCalories,
    totalProtein,
    totalCarbs,
    totalFat,
    totalFibre,
    JSON.stringify(sanitizedItems),
    cleanSource
  );

  const createdRow = db
    .prepare(
      `SELECT id, user_id as userId, title, meal_slot as mealSlot,
              total_calories as totalCalories, total_protein as totalProtein,
              total_carbs as totalCarbs, total_fat as totalFat,
              total_fibre as totalFibre, source, created_at as createdAt
       FROM saved_meals WHERE id = ?`
    )
    .get(id) as unknown as Omit<SavedMealTemplate, 'items'>;

  res.status(201).json({
    meal: {
      ...createdRow,
      items: sanitizedItems,
    },
  });
});

app.delete('/api/saved-meals/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = db
    .prepare('DELETE FROM saved_meals WHERE id = ? AND user_id = ?')
    .run(String(req.params.id), req.userId!);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Saved plate not found.' });
    return;
  }
  res.json({ success: true });
});

// ==========================================
// DAILY NUTRITION COACH BRIEF
// ==========================================
app.post(
  '/api/dashboard/coach-brief',
  requireAuth,
  rateLimit(15, 10 * 60 * 1000),
  async (req: AuthenticatedRequest, res) => {
    try {
      const profile = mapUserProfile(req.userId!);
      if (!profile) {
        res.status(404).json({ error: 'Profile not found.' });
        return;
      }

      const todayKey = new Date().toISOString().slice(0, 10);
      const targets = getTargetsForUser(req.userId!);

      const todayScans = db
        .prepare(
          `SELECT meal_title, total_calories, total_protein, total_carbs, total_fat, total_fibre
           FROM food_scans WHERE user_id = ? AND date(created_at) = ?`
        )
        .all(req.userId!, todayKey) as Array<{
        meal_title: string;
        total_calories: number;
        total_protein: number;
        total_carbs: number;
        total_fat: number;
        total_fibre: number;
      }>;

      const todayLogs = db
        .prepare(
          `SELECT food_name, calories, protein, carbohydrates, fat, fibre
           FROM daily_meal_logs WHERE user_id = ? AND log_date = ?`
        )
        .all(req.userId!, todayKey) as Array<{
        food_name: string;
        calories: number;
        protein: number;
        carbohydrates: number;
        fat: number;
        fibre: number;
      }>;

      const todayHyd = db
        .prepare(
          `SELECT COALESCE(SUM(amount_ml), 0) as waterMl
           FROM hydration_logs WHERE user_id = ? AND log_date = ?`
        )
        .get(req.userId!, todayKey) as { waterMl: number };

      const consumed = {
        calories: Math.round(
          todayScans.reduce((s, r) => s + r.total_calories, 0) +
            todayLogs.reduce((s, r) => s + r.calories, 0)
        ),
        protein: Number(
          (
            todayScans.reduce((s, r) => s + r.total_protein, 0) +
            todayLogs.reduce((s, r) => s + r.protein, 0)
          ).toFixed(1)
        ),
        carbs: Number(
          (
            todayScans.reduce((s, r) => s + r.total_carbs, 0) +
            todayLogs.reduce((s, r) => s + r.carbohydrates, 0)
          ).toFixed(1)
        ),
        fat: Number(
          (
            todayScans.reduce((s, r) => s + r.total_fat, 0) +
            todayLogs.reduce((s, r) => s + r.fat, 0)
          ).toFixed(1)
        ),
        fibre: Number(
          (
            todayScans.reduce((s, r) => s + r.total_fibre, 0) +
            todayLogs.reduce((s, r) => s + r.fibre, 0)
          ).toFixed(1)
        ),
        waterMl: Math.round(todayHyd.waterMl || 0),
      };

      const loggedFoodNames = [
        ...todayScans.map((s) => s.meal_title),
        ...todayLogs.map((l) => l.food_name),
      ].slice(0, 12);

      const brief = await generateDailyCoachBrief({
        firstName: profile.fullName.split(' ')[0] || 'there',
        dietaryPreferences: profile.dietaryPreferences,
        targets,
        consumed,
        loggedFoodNames,
      });

      res.json({ brief });
    } catch (err) {
      if (err instanceof GeminiConfigError || err instanceof GeminiUpstreamError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      console.error('Coach brief error:', err);
      res.status(500).json({ error: 'Unable to generate nutrition brief right now.' });
    }
  }
);

// ==========================================
// NUTRITION LABEL OCR SCANNER
// ==========================================
app.post(
  '/api/scanner/label',
  optionalAuth,
  rateLimit(15, 60_000),
  async (req, res) => {
    try {
      const { imageDataUrl } = req.body ?? {};
      if (typeof imageDataUrl !== 'string' || !imageDataUrl.startsWith('data:image/')) {
        res.status(400).json({ error: 'Please upload a valid packaged food label image.' });
        return;
      }
      const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (!match) {
        res.status(400).json({ error: 'Invalid image format.' });
        return;
      }
      const mimeType = match[1].toLowerCase();
      const base64Data = match[2];
      if (!ALLOWED_IMAGE_MIME.has(mimeType)) {
        res.status(415).json({ error: 'Unsupported image type. Use JPEG, PNG, or WebP.' });
        return;
      }
      const approxBytes = Math.floor((base64Data.length * 3) / 4);
      if (approxBytes > 6 * 1024 * 1024) {
        res.status(413).json({ error: 'Image exceeds 6 MB maximum size.' });
        return;
      }

      const result = await extractNutritionLabelWithGemini({ base64Data, mimeType });
      res.json({ label: result });
    } catch (err) {
      if (err instanceof GeminiConfigError || err instanceof GeminiUpstreamError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      console.error('Label OCR error:', err);
      res.status(500).json({ error: 'Unable to extract nutrition label values.' });
    }
  }
);

// ==========================================
// BARCODE PRODUCT LOOKUP (OPEN FOOD FACTS)
// ==========================================
app.get('/api/scanner/barcode/:code', optionalAuth, rateLimit(30, 60_000), async (req, res) => {
  const code = String(req.params.code || '').trim();
  if (!/^\d{8,14}$/.test(code)) {
    res.status(400).json({
      error: 'Barcode must be 8 to 14 numeric digits (EAN-8, UPC-A, EAN-13, or GTIN-14).',
    });
    return;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const url = `https://world.openfoodfacts.org/api/v2/product/${code}.json`;
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'NutriScanAI/1.0 (https://nutriscan.ai)',
      },
    });
    clearTimeout(timeout);

    if (!resp.ok) {
      res.status(502).json({ error: 'Product database lookup failed. Please try again.' });
      return;
    }

    const data = (await resp.json()) as {
      status: number;
      product?: {
        product_name?: string;
        brands?: string;
        quantity?: string;
        serving_size?: string;
        nutriscore_grade?: string;
        nova_group?: number;
        ingredients_text?: string;
        image_front_small_url?: string;
        nutriments?: Record<string, number | undefined>;
      };
    };

    if (data.status !== 1 || !data.product || !data.product.product_name) {
      res.status(404).json({
        error: `No verified product found for barcode ${code} in Open Food Facts. You can photograph the Nutrition Facts panel instead.`,
      });
      return;
    }

    const p = data.product;
    const n = p.nutriments || {};
    const numOrNull = (val: unknown): number | null =>
      typeof val === 'number' && Number.isFinite(val) ? Number(val.toFixed(1)) : null;

    const sodiumG = numOrNull(n.sodium_100g);
    const product: BarcodeProductResult = {
      barcode: code,
      productName: p.product_name || 'Packaged Food Product',
      brand: p.brands || null,
      quantity: p.quantity || null,
      servingSize: p.serving_size || null,
      nutriScore: p.nutriscore_grade ? p.nutriscore_grade.toUpperCase() : null,
      novaGroup: typeof p.nova_group === 'number' ? p.nova_group : null,
      ingredientsText: p.ingredients_text || null,
      imageUrl: p.image_front_small_url || null,
      per100g: {
        calories: numOrNull(n['energy-kcal_100g']),
        protein: numOrNull(n.proteins_100g),
        carbohydrates: numOrNull(n.carbohydrates_100g),
        sugar: numOrNull(n.sugars_100g),
        fat: numOrNull(n.fat_100g),
        saturatedFat: numOrNull(n['saturated-fat_100g']),
        fibre: numOrNull(n.fiber_100g),
        sodiumMg: sodiumG !== null ? Math.round(sodiumG * 1000) : null,
      },
      source: 'Open Food Facts Product Database',
      disclaimer:
        'Product compositions are retrieved from Open Food Facts crowd-verified records. Always check physical packaging for exact allergen and nutrition details.',
    };

    res.json({ product });
  } catch {
    res.status(504).json({
      error: 'Barcode lookup timed out. Check internet connectivity or scan the nutrition label directly.',
    });
  }
});

// ==========================================
// PERSONALIZED FOOD RECOMMENDATIONS
// ==========================================
app.post('/api/recommendations', optionalAuth, rateLimit(15, 60_000), async (req: AuthenticatedRequest, res) => {
  try {
    const { goal, availableIngredients, dietaryPreferences } = req.body ?? {};
    let prefs = sanitizeDietaryPreferences(dietaryPreferences);
    let recentFoods: string[] = [];

    if (req.userId) {
      const profile = mapUserProfile(req.userId);
      if (profile) prefs = profile.dietaryPreferences;
      const scanRows = db
        .prepare('SELECT meal_title FROM food_scans WHERE user_id = ? ORDER BY datetime(created_at) DESC LIMIT 6')
        .all(req.userId) as Array<{ meal_title: string }>;
      const logRows = db
        .prepare('SELECT food_name FROM daily_meal_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 6')
        .all(req.userId) as Array<{ food_name: string }>;
      recentFoods = [...scanRows.map((s) => s.meal_title), ...logRows.map((l) => l.food_name)];
    }

    const recommendations = await generateRecommendationsWithGemini({
      dietaryPreferences: prefs,
      goal: typeof goal === 'string' && goal.trim() ? goal.trim().slice(0, 100) : 'balanced daily nourishment',
      availableIngredients:
        typeof availableIngredients === 'string' ? availableIngredients.trim().slice(0, 300) : '',
      recentFoods,
    });

    res.json({ recommendations });
  } catch (err) {
    if (err instanceof GeminiConfigError || err instanceof GeminiUpstreamError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    console.error('Recommendations error:', err);
    res.status(500).json({ error: 'Unable to generate recommendations right now.' });
  }
});

// ==========================================
// MEAL PLANNER
// ==========================================
app.get('/api/meal-plans', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT id, user_id as userId, title, duration_type as durationType, goal,
              days_json as daysJson, disclaimer, created_at as createdAt
       FROM meal_plans WHERE user_id = ? ORDER BY datetime(created_at) DESC LIMIT 20`
    )
    .all(req.userId!) as Array<{
    id: string;
    userId: string;
    title: string;
    durationType: 'daily' | 'weekly';
    goal: string;
    daysJson: string;
    disclaimer: string;
    createdAt: string;
  }>;

  const plans: MealPlanRecord[] = rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    title: r.title,
    durationType: r.durationType,
    goal: r.goal,
    days: JSON.parse(r.daysJson) as MealPlanDay[],
    disclaimer: r.disclaimer,
    createdAt: r.createdAt,
  }));
  res.json({ plans });
});

app.post('/api/meal-plans/generate', optionalAuth, rateLimit(10, 60_000), async (req: AuthenticatedRequest, res) => {
  try {
    const { durationType, goal, cuisineFocus, dietaryPreferences } = req.body ?? {};
    const dur = durationType === 'weekly' ? 'weekly' : 'daily';
    let prefs = sanitizeDietaryPreferences(dietaryPreferences);
    if (req.userId) {
      const profile = mapUserProfile(req.userId);
      if (profile) prefs = profile.dietaryPreferences;
    }

    const generated = await generateMealPlanWithGemini({
      durationType: dur,
      dietaryPreferences: prefs,
      goal: typeof goal === 'string' && goal.trim() ? goal.trim().slice(0, 120) : 'Balanced Nutrition',
      cuisineFocus: typeof cuisineFocus === 'string' ? cuisineFocus.trim().slice(0, 120) : '',
    });

    const planId = crypto.randomUUID();
    const record: MealPlanRecord = {
      id: planId,
      userId: req.userId || 'guest',
      title: generated.title,
      durationType: dur,
      goal: typeof goal === 'string' && goal.trim() ? goal.trim() : 'Balanced Nutrition',
      days: generated.days,
      disclaimer: generated.disclaimer,
      createdAt: new Date().toISOString(),
    };

    if (req.userId) {
      db.prepare(
        `INSERT INTO meal_plans (id, user_id, title, duration_type, goal, days_json, disclaimer)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        planId,
        req.userId,
        record.title,
        record.durationType,
        record.goal,
        JSON.stringify(record.days),
        record.disclaimer
      );
    }

    res.status(201).json({ plan: record });
  } catch (err) {
    if (err instanceof GeminiConfigError || err instanceof GeminiUpstreamError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    console.error('Meal plan error:', err);
    res.status(500).json({ error: 'Unable to generate meal plan right now.' });
  }
});

app.delete('/api/meal-plans/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = db
    .prepare('DELETE FROM meal_plans WHERE id = ? AND user_id = ?')
    .run(String(req.params.id), req.userId!);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Meal plan not found.' });
    return;
  }
  res.json({ success: true });
});

// ==========================================
// SMART GROCERY LIST
// ==========================================
app.get('/api/grocery', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT id, user_id as userId, name, quantity, category, checked, plan_id as planId, created_at as createdAt
       FROM grocery_items WHERE user_id = ? ORDER BY checked ASC, datetime(created_at) DESC`
    )
    .all(req.userId!) as Array<Omit<GroceryItem, 'checked'> & { checked: number }>;

  res.json({
    items: rows.map((r) => ({ ...r, checked: Boolean(r.checked) })),
  });
});

app.post('/api/grocery', requireAuth, (req: AuthenticatedRequest, res) => {
  const { items, planId } = req.body ?? {};
  const list = Array.isArray(items) ? items : [req.body];
  if (list.length === 0 || list.length > 80) {
    res.status(400).json({ error: 'Provide between 1 and 80 grocery items.' });
    return;
  }

  const insertStmt = db.prepare(
    `INSERT INTO grocery_items (id, user_id, name, quantity, category, checked, plan_id)
     VALUES (?, ?, ?, ?, ?, 0, ?)`
  );
  const created: GroceryItem[] = [];

  db.exec('BEGIN');
  try {
    for (const raw of list) {
      const name = typeof raw?.name === 'string' ? raw.name.trim().slice(0, 120) : '';
      if (!name) continue;
      const quantity =
        typeof raw?.quantity === 'string' && raw.quantity.trim()
          ? raw.quantity.trim().slice(0, 60)
          : '1 unit';
      const category =
        typeof raw?.category === 'string' && raw.category.trim()
          ? raw.category.trim().slice(0, 50)
          : 'Produce & Pantry';
      const id = crypto.randomUUID();
      insertStmt.run(
        id,
        req.userId!,
        name,
        quantity,
        category,
        typeof planId === 'string' ? planId : null
      );
      created.push({
        id,
        userId: req.userId!,
        name,
        quantity,
        category,
        checked: false,
        planId: typeof planId === 'string' ? planId : null,
        createdAt: new Date().toISOString(),
      });
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  res.status(201).json({ items: created });
});

app.patch('/api/grocery/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const { checked, quantity } = req.body ?? {};
  const existing = db
    .prepare('SELECT id FROM grocery_items WHERE id = ? AND user_id = ?')
    .get(String(req.params.id), req.userId!) as { id: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Grocery item not found.' });
    return;
  }

  if (typeof checked === 'boolean') {
    db.prepare('UPDATE grocery_items SET checked = ? WHERE id = ? AND user_id = ?').run(
      checked ? 1 : 0,
      existing.id,
      req.userId!
    );
  }
  if (typeof quantity === 'string' && quantity.trim()) {
    db.prepare('UPDATE grocery_items SET quantity = ? WHERE id = ? AND user_id = ?').run(
      quantity.trim().slice(0, 60),
      existing.id,
      req.userId!
    );
  }

  res.json({ success: true });
});

app.delete('/api/grocery/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare('DELETE FROM grocery_items WHERE id = ? AND user_id = ?').run(
    String(req.params.id),
    req.userId!
  );
  res.json({ success: true });
});

app.delete('/api/grocery', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.query.checkedOnly === 'true') {
    db.prepare('DELETE FROM grocery_items WHERE user_id = ? AND checked = 1').run(req.userId!);
  } else {
    db.prepare('DELETE FROM grocery_items WHERE user_id = ?').run(req.userId!);
  }
  res.json({ success: true });
});

// ==========================================
// WEEKLY NUTRITION REPORT
// ==========================================
app.get('/api/reports/weekly', requireAuth, (req: AuthenticatedRequest, res) => {
  const days: {
    date: string;
    label: string;
    scanCalories: number;
    trackerCalories: number;
    totalCalories: number;
    protein: number;
    carbohydrates: number;
    fat: number;
    waterMl: number;
  }[] = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateKey = d.toISOString().slice(0, 10);
    days.push({
      date: dateKey,
      label: d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
      scanCalories: 0,
      trackerCalories: 0,
      totalCalories: 0,
      protein: 0,
      carbohydrates: 0,
      fat: 0,
      waterMl: 0,
    });
  }

  const startDate = days[0].date;
  const endDate = days[days.length - 1].date;
  const userTargets = getTargetsForUser(req.userId!);

  const scanRows = db
    .prepare(
      `SELECT id, meal_title, total_calories, total_protein, total_carbs, total_fat, total_fibre, date(created_at) as d
       FROM food_scans
       WHERE user_id = ? AND date(created_at) >= ?`
    )
    .all(req.userId!, startDate) as Array<{
    id: string;
    meal_title: string;
    total_calories: number;
    total_protein: number;
    total_carbs: number;
    total_fat: number;
    total_fibre: number;
    d: string;
  }>;

  const logRows = db
    .prepare(
      `SELECT meal_slot, food_name, calories, protein, carbohydrates, fat, fibre, log_date as d
       FROM daily_meal_logs
       WHERE user_id = ? AND log_date >= ?`
    )
    .all(req.userId!, startDate) as Array<{
    meal_slot: MealSlot;
    food_name: string;
    calories: number;
    protein: number;
    carbohydrates: number;
    fat: number;
    fibre: number;
    d: string;
  }>;

  const hydrationRows = db
    .prepare(
      `SELECT log_date as d, SUM(amount_ml) as totalMl
       FROM hydration_logs
       WHERE user_id = ? AND log_date >= ?
       GROUP BY log_date`
    )
    .all(req.userId!, startDate) as Array<{ d: string; totalMl: number }>;

  // Calculate genuine consecutive active-day streak across scans, meal logs, and hydration
  const activeDatesRows = db
    .prepare(
      `SELECT DISTINCT date(created_at) as d FROM food_scans WHERE user_id = ?
       UNION
       SELECT DISTINCT log_date as d FROM daily_meal_logs WHERE user_id = ?
       UNION
       SELECT DISTINCT log_date as d FROM hydration_logs WHERE user_id = ?`
    )
    .all(req.userId!, req.userId!, req.userId!) as Array<{ d: string }>;
  const activeDateSet = new Set(activeDatesRows.map((r) => r.d).filter(Boolean));
  let streakDays = 0;
  const cursor = new Date();
  const todayStr = cursor.toISOString().slice(0, 10);
  if (!activeDateSet.has(todayStr)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (streakDays < 365) {
    const key = cursor.toISOString().slice(0, 10);
    if (!activeDateSet.has(key)) break;
    streakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  let totalProtein = 0;
  let totalCarbs = 0;
  let totalFat = 0;
  let totalFibre = 0;
  const mealSlotTotals = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 };
  const freqMap = new Map<string, { count: number; totalCal: number }>();

  for (const s of scanRows) {
    const bucket = days.find((x) => x.date === s.d);
    if (bucket) {
      bucket.scanCalories += Math.round(s.total_calories);
      bucket.totalCalories += Math.round(s.total_calories);
      bucket.protein += s.total_protein;
      bucket.carbohydrates += s.total_carbs;
      bucket.fat += s.total_fat;
    }
    totalProtein += s.total_protein;
    totalCarbs += s.total_carbs;
    totalFat += s.total_fat;
    totalFibre += s.total_fibre;

    const existing = freqMap.get(s.meal_title) || { count: 0, totalCal: 0 };
    freqMap.set(s.meal_title, {
      count: existing.count + 1,
      totalCal: existing.totalCal + s.total_calories,
    });
  }

  for (const l of logRows) {
    const bucket = days.find((x) => x.date === l.d);
    if (bucket) {
      bucket.trackerCalories += Math.round(l.calories);
      bucket.totalCalories += Math.round(l.calories);
      bucket.protein += l.protein;
      bucket.carbohydrates += l.carbohydrates;
      bucket.fat += l.fat;
    }
    if (l.meal_slot in mealSlotTotals) {
      mealSlotTotals[l.meal_slot] += Math.round(l.calories);
    }
    totalProtein += l.protein;
    totalCarbs += l.carbohydrates;
    totalFat += l.fat;
    totalFibre += l.fibre;

    const existing = freqMap.get(l.food_name) || { count: 0, totalCal: 0 };
    freqMap.set(l.food_name, {
      count: existing.count + 1,
      totalCal: existing.totalCal + l.calories,
    });
  }

  for (const h of hydrationRows) {
    const bucket = days.find((x) => x.date === h.d);
    if (bucket) {
      bucket.waterMl = Math.round(h.totalMl || 0);
    }
  }

  const totalRecordedCalories = days.reduce((s, d) => s + d.totalCalories, 0);
  const activeDays = days.filter((d) => d.totalCalories > 0).length;
  const hydrationDays = days.filter((d) => d.waterMl > 0);
  const avgDailyWaterMl =
    hydrationDays.length > 0
      ? Math.round(hydrationDays.reduce((s, d) => s + d.waterMl, 0) / hydrationDays.length)
      : 0;

  const topFoods = Array.from(freqMap.entries())
    .map(([name, stats]) => ({
      name,
      count: stats.count,
      avgCalories: Math.round(stats.totalCal / stats.count),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  const observations: string[] = [];
  if (activeDays === 0) {
    observations.push('No scans or meal logs recorded during the past 7 days.');
  } else {
    observations.push(
      `Nutrition activity was logged on ${activeDays} of the last 7 days (${scanRows.length} photo scans and ${logRows.length} daily meal entries).`
    );
    if (totalFibre / activeDays < 18) {
      observations.push(
        'Average recorded fibre is below typical daily targets; adding beans, leafy greens (ewedu, efo, ugwu), or whole fruits can boost intake.'
      );
    } else {
      observations.push('Recorded meals show steady dietary fibre contribution on active days.');
    }
    if (avgDailyWaterMl > 0 && avgDailyWaterMl < userTargets.waterMl * 0.75) {
      observations.push(
        `Average logged hydration (${avgDailyWaterMl} ml/day) is below your ${userTargets.waterMl} ml daily goal.`
      );
    }
    observations.push(
      'Weekly averages reflect recorded entries only and do not assume unlogged snacks or beverages.'
    );
  }

  const report: WeeklyReportData = {
    startDate,
    endDate,
    totalRecordedCalories,
    avgDailyCalories: activeDays > 0 ? Math.round(totalRecordedCalories / activeDays) : 0,
    calorieTarget: userTargets.dailyCalories,
    avgDailyWaterMl,
    streakDays,
    totalMealsLogged: logRows.length,
    totalScansRecorded: scanRows.length,
    mealSlotTotals,
    macroTotals: {
      protein: Number(totalProtein.toFixed(1)),
      carbohydrates: Number(totalCarbs.toFixed(1)),
      fat: Number(totalFat.toFixed(1)),
      fibre: Number(totalFibre.toFixed(1)),
    },
    dailySeries: days.map((d) => ({
      ...d,
      protein: Number(d.protein.toFixed(1)),
      carbohydrates: Number(d.carbohydrates.toFixed(1)),
      fat: Number(d.fat.toFixed(1)),
    })),
    topFoods,
    observations,
  };

  res.json({ report });
});

// ==========================================
// VITE / STATIC SERVING
// ==========================================
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req, res) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'API route not found.' });
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NutriScan AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
