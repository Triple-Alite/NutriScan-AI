import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AnalyzedFoodItem,
  CookingMethod,
  DietaryPreference,
  FoodCategory,
  HealthInsights,
  NutrientEntry,
} from '../shared/types.ts';
import { matchFoodToCatalog } from './nutritionCatalog.ts';
import { applyCookingMethodAdjustment } from './advancedServices.ts';

const MEDICAL_DISCLAIMER =
  'NutriScan AI provides general nutritional estimates and dietary observations for informational purposes only. Image-based analysis cannot determine exact weights, hidden cooking ingredients, or clinical values, and is not a substitute for professional medical or dietetic advice.';

function getGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiConfigError(
      'Gemini API key is not configured on the server. Please set GEMINI_API_KEY in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export class GeminiConfigError extends Error {
  statusCode = 503;
}

export class GeminiUpstreamError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 502) {
    super(message);
    this.statusCode = statusCode;
  }
}

interface RawGeminiFoodItem {
  foodName: string;
  foodCategory: FoodCategory;
  observedVisualCues: string[];
  inferredIngredients: string[];
  uncertainties: string[];
  estimatedPortion: number;
  portionUnit: string;
  estimatedCalories?: number | null;
  proteinGrams?: number | null;
  carbsGrams?: number | null;
  fatGrams?: number | null;
  fibreGrams?: number | null;
  sugarGrams?: number | null;
  sodiumMg?: number | null;
  saturatedFatGrams?: number | null;
  confidenceScore: number;
}

interface RawGeminiAnalysis {
  isFoodImage: boolean;
  nonFoodReason?: string;
  mealTitle: string;
  items: RawGeminiFoodItem[];
  benefits: string[];
  concerns: string[];
  dietaryObservations: string[];
  portionGuidance: string;
  healthierAlternatives: string[];
  mealBalanceSuggestions: string[];
  preparationNotes: string;
}

function round1(val: number | null | undefined): number | null {
  if (typeof val !== 'number' || Number.isNaN(val) || !Number.isFinite(val)) {
    return null;
  }
  return Math.max(0, Number(val.toFixed(1)));
}

export function buildItemWithCatalog(
  raw: RawGeminiFoodItem,
  multiplier = 1
): AnalyzedFoodItem {
  const catalogMatch = matchFoodToCatalog(raw.foodName);
  const basePortion =
    typeof raw.estimatedPortion === 'number' && raw.estimatedPortion > 0
      ? raw.estimatedPortion
      : catalogMatch?.servingSize ?? 150;
  const unit = raw.portionUnit || catalogMatch?.servingUnit || 'g';

  if (catalogMatch) {
    // Scale from verified reference composition proportional to estimated portion in grams/ml
    const referenceBase = catalogMatch.servingSize > 0 ? catalogMatch.servingSize : 100;
    const scale = (basePortion / referenceBase) * multiplier;

    const micronutrients: NutrientEntry[] = catalogMatch.vitaminsAndMinerals.map((vm) => ({
      name: vm.name,
      quantity: round1(vm.quantity * scale),
      unit: vm.unit,
      source: catalogMatch.source,
      confidence: 'measured_reference',
    }));

    return {
      foodName: raw.foodName,
      foodCategory: raw.foodCategory,
      observedVisualCues: raw.observedVisualCues || [],
      inferredIngredients: raw.inferredIngredients || [],
      uncertainties:
        raw.uncertainties && raw.uncertainties.length > 0
          ? raw.uncertainties
          : [
              'Exact cooked weight and hidden oil or seasoning quantities cannot be measured from a photograph.',
            ],
      estimatedPortion: Math.round(basePortion * multiplier),
      portionUnit: unit,
      portionMultiplier: multiplier,
      estimatedCalories: Math.round(catalogMatch.calories * scale),
      protein: round1(catalogMatch.protein * scale),
      carbohydrates: round1(catalogMatch.carbohydrates * scale),
      fat: round1(catalogMatch.fat * scale),
      fibre: round1(catalogMatch.fibre * scale),
      sugar: catalogMatch.sugar !== null ? round1(catalogMatch.sugar * scale) : null,
      sodium: catalogMatch.sodium !== null ? round1(catalogMatch.sodium * scale) : null,
      saturatedFat:
        catalogMatch.saturatedFat !== null ? round1(catalogMatch.saturatedFat * scale) : null,
      micronutrients,
      nutritionalSource: `${catalogMatch.source} (${catalogMatch.name})`,
      confidenceScore: Math.min(0.95, Math.max(0.35, raw.confidenceScore || 0.78)),
      matchedCatalogId: catalogMatch.id,
    };
  }

  return {
    foodName: raw.foodName,
    foodCategory: raw.foodCategory,
    observedVisualCues: raw.observedVisualCues || [],
    inferredIngredients: raw.inferredIngredients || [],
    uncertainties:
      raw.uncertainties && raw.uncertainties.length > 0
        ? raw.uncertainties
        : [
            'No exact match found in the reference database; macronutrients are visual approximations only.',
          ],
    estimatedPortion: Math.round(basePortion * multiplier),
    portionUnit: unit,
    portionMultiplier: multiplier,
    estimatedCalories:
      typeof raw.estimatedCalories === 'number'
        ? Math.round(raw.estimatedCalories * multiplier)
        : null,
    protein: round1(typeof raw.proteinGrams === 'number' ? raw.proteinGrams * multiplier : null),
    carbohydrates: round1(
      typeof raw.carbsGrams === 'number' ? raw.carbsGrams * multiplier : null
    ),
    fat: round1(typeof raw.fatGrams === 'number' ? raw.fatGrams * multiplier : null),
    fibre: round1(typeof raw.fibreGrams === 'number' ? raw.fibreGrams * multiplier : null),
    sugar: round1(typeof raw.sugarGrams === 'number' ? raw.sugarGrams * multiplier : null),
    sodium: round1(typeof raw.sodiumMg === 'number' ? raw.sodiumMg * multiplier : null),
    saturatedFat: round1(
      typeof raw.saturatedFatGrams === 'number' ? raw.saturatedFatGrams * multiplier : null
    ),
    micronutrients: [],
    nutritionalSource: 'Gemini Visual Estimation (No exact database match)',
    confidenceScore: Math.min(0.88, Math.max(0.25, raw.confidenceScore || 0.62)),
    matchedCatalogId: null,
  };
}

export function sumScanTotals(items: AnalyzedFoodItem[]) {
  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let fibre = 0;

  for (const item of items) {
    calories += item.estimatedCalories ?? 0;
    protein += item.protein ?? 0;
    carbs += item.carbohydrates ?? 0;
    fat += item.fat ?? 0;
    fibre += item.fibre ?? 0;
  }

  return {
    totalCalories: Math.round(calories),
    totalProtein: Number(protein.toFixed(1)),
    totalCarbs: Number(carbs.toFixed(1)),
    totalFat: Number(fat.toFixed(1)),
    totalFibre: Number(fibre.toFixed(1)),
  };
}

export async function analyzeFoodImageWithGemini(params: {
  base64Data: string;
  mimeType: string;
  dietaryPreferences: DietaryPreference[];
  mealNote?: string;
}): Promise<{
  mealTitle: string;
  items: AnalyzedFoodItem[];
  insights: HealthInsights;
}> {
  const ai = getGeminiClient();

  const prefText =
    params.dietaryPreferences.length > 0
      ? params.dietaryPreferences.join(', ')
      : 'balanced';

  const systemInstruction = `You are NutriScan AI, an evidence-grounded nutrition intelligence engine.
Analyze the uploaded food photograph carefully.
Rules:
1. If the image does not show food, beverages, ingredients, or a nutrition label, set isFoodImage=false and explain politely in nonFoodReason.
2. Identify each visible food item independently (especially on mixed plates like Jollof rice + plantain + chicken, Egusi + pounded yam, Amala + ewedu, Eba/Fufu + ogbono soup, Efo riro, Moi Moi, Akara, Beans & Dodo, Ofada rice, Suya, salads, fruit platters, or packaged food labels).
3. Clearly separate:
   - observedVisualCues: strictly what is directly visible (colors, textures, visible herbs, char marks, broth sheen, label text).
   - inferredIngredients: likely culinary ingredients (e.g., tomato paste, red palm oil, melon seeds, locust beans/iru, spices, broth) that are reasonable inferences, not proven facts.
   - uncertainties: things that cannot be known from a photo (exact gram weight, oil absorption, added sodium/sugar, hidden fillings).
4. Never claim exact weights or exact calories. Use realistic visual portion estimates in grams ("g") or ml ("ml").
5. Provide balanced, non-judgmental health intelligence tailored to the user's dietary preferences (${prefText}). Never label foods simply "healthy" or "unhealthy", and never diagnose medical conditions or prescribe clinical diets.
6. If any nutrient cannot be reasonably estimated from the image, omit or set it to null rather than fabricating precision.`;

  const promptText = params.mealNote
    ? `Analyze all food items in this photograph. Additional user context: "${params.mealNote}".`
    : 'Identify all visible food items in this photograph, estimate portions in grams or milliliters, distinguish observed cues from inferred ingredients and uncertainties, and generate balanced dietary insights.';

  const generationParams = {
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType,
            data: params.base64Data,
          },
        },
        { text: promptText },
      ],
    },
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isFoodImage: { type: Type.BOOLEAN },
          nonFoodReason: { type: Type.STRING },
          mealTitle: { type: Type.STRING },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                foodName: { type: Type.STRING },
                foodCategory: {
                  type: Type.STRING,
                  enum: [
                    'prepared_meal',
                    'fruit',
                    'vegetable',
                    'ingredient',
                    'packaged_food',
                    'beverage',
                    'snack',
                  ],
                },
                observedVisualCues: { type: Type.ARRAY, items: { type: Type.STRING } },
                inferredIngredients: { type: Type.ARRAY, items: { type: Type.STRING } },
                uncertainties: { type: Type.ARRAY, items: { type: Type.STRING } },
                estimatedPortion: { type: Type.NUMBER },
                portionUnit: { type: Type.STRING },
                estimatedCalories: { type: Type.NUMBER },
                proteinGrams: { type: Type.NUMBER },
                carbsGrams: { type: Type.NUMBER },
                fatGrams: { type: Type.NUMBER },
                fibreGrams: { type: Type.NUMBER },
                sugarGrams: { type: Type.NUMBER },
                sodiumMg: { type: Type.NUMBER },
                saturatedFatGrams: { type: Type.NUMBER },
                confidenceScore: { type: Type.NUMBER },
              },
              required: [
                'foodName',
                'foodCategory',
                'observedVisualCues',
                'inferredIngredients',
                'uncertainties',
                'estimatedPortion',
                'portionUnit',
                'confidenceScore',
              ],
            },
          },
          benefits: { type: Type.ARRAY, items: { type: Type.STRING } },
          concerns: { type: Type.ARRAY, items: { type: Type.STRING } },
          dietaryObservations: { type: Type.ARRAY, items: { type: Type.STRING } },
          portionGuidance: { type: Type.STRING },
          healthierAlternatives: { type: Type.ARRAY, items: { type: Type.STRING } },
          mealBalanceSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          preparationNotes: { type: Type.STRING },
        },
        required: [
          'isFoodImage',
          'mealTitle',
          'items',
          'benefits',
          'concerns',
          'dietaryObservations',
          'portionGuidance',
          'healthierAlternatives',
          'mealBalanceSuggestions',
          'preparationNotes',
        ],
      },
    },
  };

  let response;
  const maxAttempts = 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      response = await Promise.race([
        ai.models.generateContent(generationParams),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), 45_000)
        ),
      ]);
      break;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gemini request failed';
      const isTimeout = msg === 'GEMINI_TIMEOUT';
      const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE');
      if (isTransient && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 1200 * attempt));
        continue;
      }
      if (isTimeout) {
        throw new GeminiUpstreamError(
          'The AI food recognition service took too long to respond. Please try again in a moment.',
          504
        );
      }
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        throw new GeminiUpstreamError(
          'AI analysis quota limit reached temporarily. Please wait a moment and try again.',
          429
        );
      }
      if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        throw new GeminiConfigError(
          'Gemini API key appears invalid or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.'
        );
      }
      if (isTransient) {
        throw new GeminiUpstreamError(
          'The AI food recognition service is experiencing temporary high demand. Please try again in a few moments.',
          503
        );
      }
      throw new GeminiUpstreamError('Unable to complete image analysis right now. Please try again.', 502);
    }
  }

  if (!response) {
    throw new GeminiUpstreamError('No response received from AI engine.', 502);
  }

  const rawText = (response.text || '').trim();
  if (!rawText) {
    throw new GeminiUpstreamError('The AI model returned an empty analysis response.', 502);
  }

  let parsed: RawGeminiAnalysis;
  try {
    parsed = JSON.parse(rawText) as RawGeminiAnalysis;
  } catch {
    throw new GeminiUpstreamError('Received malformed analysis JSON from AI engine.', 502);
  }

  if (!parsed.isFoodImage || !parsed.items || parsed.items.length === 0) {
    throw new GeminiUpstreamError(
      parsed.nonFoodReason ||
        'No recognizable food items were detected in this image. Please upload a clearer photo of a meal, fruit, vegetable, or nutrition label.',
      422
    );
  }

  const items = parsed.items.map((item) => buildItemWithCatalog(item, 1));

  const insights: HealthInsights = {
    benefits: parsed.benefits || [],
    concerns: parsed.concerns || [],
    dietaryObservations: parsed.dietaryObservations || [],
    portionGuidance: parsed.portionGuidance || 'Consider pairing energy-dense staples with high-fibre vegetables.',
    healthierAlternatives: parsed.healthierAlternatives || [],
    mealBalanceSuggestions: parsed.mealBalanceSuggestions || [],
    preparationNotes: parsed.preparationNotes || 'Preparation methods influence total sodium and lipid density.',
    disclaimer: MEDICAL_DISCLAIMER,
  };

  return {
    mealTitle: parsed.mealTitle || items.map((i) => i.foodName).slice(0, 2).join(' & '),
    items,
    insights,
  };
}

export async function reanalyzeFoodItemsWithGemini(params: {
  items: {
    foodName: string;
    estimatedPortion: number;
    portionUnit: string;
    portionMultiplier: number;
    cookingMethod?: CookingMethod;
    foodCategory?: FoodCategory;
    observedVisualCues?: string[];
    inferredIngredients?: string[];
    uncertainties?: string[];
    confidenceScore?: number;
  }[];
  dietaryPreferences: DietaryPreference[];
}): Promise<{
  mealTitle: string;
  items: AnalyzedFoodItem[];
  insights: HealthInsights;
}> {
  const updatedItems: AnalyzedFoodItem[] = [];

  for (const item of params.items) {
    const catalogHit = matchFoodToCatalog(item.foodName);
    let built: AnalyzedFoodItem;
    if (catalogHit) {
      built = buildItemWithCatalog(
        {
          foodName: item.foodName,
          foodCategory: item.foodCategory || 'prepared_meal',
          observedVisualCues: item.observedVisualCues || ['User-confirmed item name'],
          inferredIngredients: item.inferredIngredients || [],
          uncertainties: item.uncertainties || [
            'Recalculated against reference composition for the updated serving weight.',
          ],
          estimatedPortion: item.estimatedPortion,
          portionUnit: item.portionUnit || catalogHit.servingUnit,
          confidenceScore: item.confidenceScore || 0.85,
        },
        item.portionMultiplier || 1
      );
    } else {
      const ai = getGeminiClient();
      const resp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Provide realistic nutritional estimates for "${item.foodName}" (preparation: ${
          item.cookingMethod || 'original'
        }) at serving size ${Math.round(
          item.estimatedPortion * (item.portionMultiplier || 1)
        )} ${item.portionUnit || 'g'}. Return null for any uncertain micronutrient rather than inventing values.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              estimatedCalories: { type: Type.NUMBER },
              proteinGrams: { type: Type.NUMBER },
              carbsGrams: { type: Type.NUMBER },
              fatGrams: { type: Type.NUMBER },
              fibreGrams: { type: Type.NUMBER },
              sugarGrams: { type: Type.NUMBER },
              sodiumMg: { type: Type.NUMBER },
              saturatedFatGrams: { type: Type.NUMBER },
            },
          },
        },
      });
      let est: Record<string, number | null> = {};
      try {
        est = JSON.parse((resp.text || '{}').trim());
      } catch {
        est = {};
      }
      built = buildItemWithCatalog(
        {
          foodName: item.foodName,
          foodCategory: item.foodCategory || 'prepared_meal',
          observedVisualCues: item.observedVisualCues || ['User-corrected food label'],
          inferredIngredients: item.inferredIngredients || [],
          uncertainties: [
            'Estimated for user-corrected food name without an exact database match.',
          ],
          estimatedPortion: Math.round(item.estimatedPortion * (item.portionMultiplier || 1)),
          portionUnit: item.portionUnit || 'g',
          estimatedCalories: est.estimatedCalories ?? null,
          proteinGrams: est.proteinGrams ?? null,
          carbsGrams: est.carbsGrams ?? null,
          fatGrams: est.fatGrams ?? null,
          fibreGrams: est.fibreGrams ?? null,
          sugarGrams: est.sugarGrams ?? null,
          sodiumMg: est.sodiumMg ?? null,
          saturatedFatGrams: est.saturatedFatGrams ?? null,
          confidenceScore: 0.72,
        },
        1
      );
    }

    if (item.cookingMethod && item.cookingMethod !== 'original' && catalogHit) {
      built = applyCookingMethodAdjustment(built, item.cookingMethod);
    } else if (item.cookingMethod) {
      built.cookingMethod = item.cookingMethod;
    }
    updatedItems.push(built);
  }

  // Generate updated insights reflecting user's corrected items & portions
  const totals = sumScanTotals(updatedItems);
  const ai = getGeminiClient();
  const prefText =
    params.dietaryPreferences.length > 0 ? params.dietaryPreferences.join(', ') : 'balanced';

  let insightPayload: Partial<HealthInsights> = {};
  try {
    const insightResp = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Given this meal (${updatedItems
        .map((i) => `${i.foodName} ${i.estimatedPortion}${i.portionUnit}`)
        .join(', ')}) totaling ~${totals.totalCalories} kcal, ${totals.totalProtein}g protein, ${
        totals.totalCarbs
      }g carbs, ${totals.totalFat}g fat, ${totals.totalFibre}g fibre, and dietary preferences (${prefText}), provide concise, non-diagnostic health insights.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            benefits: { type: Type.ARRAY, items: { type: Type.STRING } },
            concerns: { type: Type.ARRAY, items: { type: Type.STRING } },
            dietaryObservations: { type: Type.ARRAY, items: { type: Type.STRING } },
            portionGuidance: { type: Type.STRING },
            healthierAlternatives: { type: Type.ARRAY, items: { type: Type.STRING } },
            mealBalanceSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            preparationNotes: { type: Type.STRING },
          },
        },
      },
    });
    insightPayload = JSON.parse((insightResp.text || '{}').trim());
  } catch {
    // Keep graceful fallback insights if summary call fails
  }

  return {
    mealTitle: updatedItems.map((i) => i.foodName).slice(0, 2).join(' & ') || 'Updated Meal',
    items: updatedItems,
    insights: {
      benefits: insightPayload.benefits || [
        'Recalculated nutritional profile reflects your updated food items and serving proportions.',
      ],
      concerns: insightPayload.concerns || [],
      dietaryObservations: insightPayload.dietaryObservations || [],
      portionGuidance:
        insightPayload.portionGuidance ||
        'Adjusting portion weights directly shifts energy and sodium density.',
      healthierAlternatives: insightPayload.healthierAlternatives || [],
      mealBalanceSuggestions: insightPayload.mealBalanceSuggestions || [],
      preparationNotes:
        insightPayload.preparationNotes || 'Preparation oils and condiments influence final totals.',
      disclaimer: MEDICAL_DISCLAIMER,
    },
  };
}
