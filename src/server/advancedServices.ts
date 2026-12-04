import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AnalyzedFoodItem,
  AssistantMessage,
  CookingMethod,
  DailyCoachBrief,
  DietaryPreference,
  MealPlanDay,
  MealRecommendation,
  MealSlot,
  NutritionLabelResult,
  ParsedQuickMealItem,
  UserNutritionTargets,
} from '../shared/types.ts';
import {
  GeminiConfigError,
  GeminiUpstreamError,
} from './geminiService.ts';
import { matchFoodToCatalog, NUTRITION_CATALOG, searchNutritionFoods } from './nutritionCatalog.ts';

const MEDICAL_DISCLAIMER =
  'NutriScan AI provides informational nutritional estimates and general dietary guidance only. It does not diagnose medical conditions or substitute for qualified dietetic or medical care.';

function getClient(): GoogleGenAI {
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

async function callGeminiWithRetry<T>(
  fn: (abortSignal: AbortSignal) => Promise<T>,
  timeoutMs = 25_000
): Promise<T> {
  const maxAttempts = 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('GEMINI_TIMEOUT')), timeoutMs);
    try {
      const result = await fn(controller.signal);
      clearTimeout(timer);
      return result;
    } catch (err: unknown) {
      clearTimeout(timer);
      const msg = err instanceof Error ? err.message : String(err || 'Gemini request failed');
      const isTimeout =
        msg === 'GEMINI_TIMEOUT' ||
        (err instanceof Error && err.name === 'AbortError');
      const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE');

      if (isTransient && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 900 * attempt));
        continue;
      }
      if (isTimeout) {
        throw new GeminiUpstreamError(
          'The AI service took too long to respond. Please try again in a moment.',
          504
        );
      }
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        throw new GeminiUpstreamError(
          'AI request quota limit reached temporarily. Please wait a moment and try again.',
          429
        );
      }
      if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        throw new GeminiConfigError(
          'Gemini API key appears invalid or lacks permission. Please check Settings > Secrets.'
        );
      }
      if (isTransient) {
        throw new GeminiUpstreamError(
          'The AI service is experiencing temporary high demand. Please retry shortly.',
          503
        );
      }
      throw new GeminiUpstreamError('Unable to complete AI request right now.', 502);
    }
  }
  throw new GeminiUpstreamError('Unable to complete AI request right now.', 502);
}

export function applyCookingMethodAdjustment(
  item: AnalyzedFoodItem,
  cookingMethod: CookingMethod
): AnalyzedFoodItem {
  if (!cookingMethod || cookingMethod === 'original') {
    return { ...item, cookingMethod: 'original' };
  }

  const portionG = Math.max(20, item.estimatedPortion || 100);
  const per100Factor = portionG / 100;

  let addedFatG = 0;
  let addedSatFatG = 0;
  let hydrationCalFactor = 1;
  let methodNote = '';

  switch (cookingMethod) {
    case 'fried':
      // Shallow/deep frying absorbs ~7.5g oil per 100g food on average
      addedFatG = Number((7.5 * per100Factor).toFixed(1));
      addedSatFatG = Number((1.2 * per100Factor).toFixed(1));
      methodNote =
        'Adjusted for frying oil absorption (~7.5g fat / ~68 kcal per 100g; actual absorption varies by batter & oil temperature).';
      break;
    case 'roasted':
    case 'baked':
      addedFatG = Number((2.0 * per100Factor).toFixed(1));
      addedSatFatG = Number((0.3 * per100Factor).toFixed(1));
      methodNote =
        'Adjusted for light roasting/baking oil coating (~2g fat per 100g).';
      break;
    case 'grilled':
      hydrationCalFactor = 0.96;
      methodNote =
        'Adjusted for grilling (minimal added fat; slight fat drip loss).';
      break;
    case 'boiled':
    case 'steamed':
      hydrationCalFactor = 1.0;
      methodNote =
        'Boiled/steamed preparation assumes no added cooking oils.';
      break;
  }

  const baseCal = item.estimatedCalories ?? 0;
  const baseFat = item.fat ?? 0;
  const baseSat = item.saturatedFat ?? 0;

  const adjustedCalories = Math.max(
    0,
    Math.round(baseCal * hydrationCalFactor + addedFatG * 9)
  );
  const adjustedFat = Number(Math.max(0, baseFat * hydrationCalFactor + addedFatG).toFixed(1));
  const adjustedSat =
    item.saturatedFat !== null
      ? Number(Math.max(0, baseSat * hydrationCalFactor + addedSatFatG).toFixed(1))
      : null;

  return {
    ...item,
    cookingMethod,
    estimatedCalories: item.estimatedCalories !== null ? adjustedCalories : null,
    fat: item.fat !== null ? adjustedFat : null,
    saturatedFat: adjustedSat,
    nutritionalSource: `${item.nutritionalSource} · ${cookingMethod} adjustment`,
    uncertainties: [
      ...item.uncertainties.filter((u) => !u.startsWith('Cooking method (')),
      `Cooking method (${cookingMethod}): ${methodNote}`,
    ],
  };
}

export async function askNutritionAssistant(params: {
  question: string;
  history: AssistantMessage[];
  dietaryPreferences: DietaryPreference[];
  recentMealsSummary?: string;
  todayContextSummary?: string;
}): Promise<{ answer: string; referencedFoods: string[] }> {
  const ai = getClient();

  // Grounding: search our verified catalog for any food names mentioned in the question
  const { results: matchedFoods } = await searchNutritionFoods(params.question, 'all');
  const groundingSlice = matchedFoods.slice(0, 6);
  const groundingText =
    groundingSlice.length > 0
      ? groundingSlice
          .map(
            (f) =>
              `- ${f.name} (${f.servingSize}${f.servingUnit}): ${f.calories} kcal, ${f.protein}g protein, ${f.carbohydrates}g carbs, ${f.fat}g fat, ${f.fibre}g fibre, sodium ${
                f.sodium ?? 'N/A'
              }mg. Source: ${f.source}.`
          )
          .join('\n')
      : 'No exact catalog keyword match found in this query; remind users that specific recipes vary.';

  const historyText = params.history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n');

  const systemInstruction = `You are NutriScan AI Assistant, a calm, evidence-grounded nutrition educator supporting global and African/Nigerian cuisines.
Rules:
1. Ground numbers in the Verified Reference Data provided below whenever discussing those foods. Never fabricate exact lab measurements or pretend recipe variations are identical.
2. Tailor practical advice to the user's dietary preferences (${params.dietaryPreferences.join(', ')}).
3. Do NOT diagnose medical conditions, prescribe clinical diets, or replace a healthcare professional.
4. Keep responses concise, structured, respectful of cultural dishes (Jollof, Egusi, Amala, Eba, Fufu, Ogbono, Moi Moi, Akara, Suya), and helpful.
5. End with a brief caveat when giving personal health-adjacent guidance.

Verified Reference Data from NutriScan Catalog:
${groundingText}
${params.todayContextSummary ? `\nUser's Live Progress Today:\n${params.todayContextSummary}` : ''}
${params.recentMealsSummary ? `\nUser Recent Recorded Meals:\n${params.recentMealsSummary}` : ''}`;

  const prompt = historyText
    ? `${historyText}\nUser: ${params.question}`
    : params.question;

  const response = await callGeminiWithRetry((abortSignal) =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        abortSignal,
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );

  return {
    answer:
      (response.text || '').trim() ||
      'I could not generate a response right now. Please try rephrasing your nutrition question.',
    referencedFoods: groundingSlice.map((f) => f.name),
  };
}

export async function extractNutritionLabelWithGemini(params: {
  base64Data: string;
  mimeType: string;
}): Promise<NutritionLabelResult> {
  const ai = getClient();

  const systemInstruction = `You are NutriScan AI's Nutrition Label OCR Engine.
Read the packaged food Nutrition Facts / Nutritional Information panel and Ingredients list from the image.
Rules:
1. Extract ONLY values that are clearly visible on the label.
2. If a value is blurry, cropped, or not printed on the label, set it to null — NEVER guess or fabricate numbers.
3. If the image is not a food label or nutrition table, explain that clearly in observations and set numeric fields to null.
4. Provide 2-3 neutral, practical nutritional observations (e.g., sodium per serving, added sugar presence, fibre contribution).`;

  const resp = await callGeminiWithRetry((abortSignal) =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: params.mimeType,
              data: params.base64Data,
            },
          },
          {
            text: 'Extract all visible Nutrition Facts values, serving size, ingredients, and allergens from this packaged food label.',
          },
        ],
      },
      config: {
        abortSignal,
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            productName: { type: Type.STRING },
            brand: { type: Type.STRING },
            servingSize: { type: Type.STRING },
            servingsPerContainer: { type: Type.STRING },
            caloriesPerServing: { type: Type.NUMBER },
            proteinGrams: { type: Type.NUMBER },
            carbsGrams: { type: Type.NUMBER },
            sugarGrams: { type: Type.NUMBER },
            addedSugarGrams: { type: Type.NUMBER },
            fatGrams: { type: Type.NUMBER },
            saturatedFatGrams: { type: Type.NUMBER },
            transFatGrams: { type: Type.NUMBER },
            fibreGrams: { type: Type.NUMBER },
            sodiumMg: { type: Type.NUMBER },
            ingredientsText: { type: Type.STRING },
            allergens: { type: Type.ARRAY, items: { type: Type.STRING } },
            observations: { type: Type.ARRAY, items: { type: Type.STRING } },
            uncertainties: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
        },
      },
    })
  );

  let parsed: Partial<NutritionLabelResult> = {};
  try {
    parsed = JSON.parse((resp.text || '{}').trim());
  } catch {
    throw new GeminiUpstreamError('Could not read structured fields from that label photo.', 422);
  }

  return {
    productName: parsed.productName || null,
    brand: parsed.brand || null,
    servingSize: parsed.servingSize || null,
    servingsPerContainer: parsed.servingsPerContainer || null,
    caloriesPerServing:
      typeof parsed.caloriesPerServing === 'number' ? parsed.caloriesPerServing : null,
    proteinGrams: typeof parsed.proteinGrams === 'number' ? parsed.proteinGrams : null,
    carbsGrams: typeof parsed.carbsGrams === 'number' ? parsed.carbsGrams : null,
    sugarGrams: typeof parsed.sugarGrams === 'number' ? parsed.sugarGrams : null,
    addedSugarGrams:
      typeof parsed.addedSugarGrams === 'number' ? parsed.addedSugarGrams : null,
    fatGrams: typeof parsed.fatGrams === 'number' ? parsed.fatGrams : null,
    saturatedFatGrams:
      typeof parsed.saturatedFatGrams === 'number' ? parsed.saturatedFatGrams : null,
    transFatGrams: typeof parsed.transFatGrams === 'number' ? parsed.transFatGrams : null,
    fibreGrams: typeof parsed.fibreGrams === 'number' ? parsed.fibreGrams : null,
    sodiumMg: typeof parsed.sodiumMg === 'number' ? parsed.sodiumMg : null,
    ingredientsText: parsed.ingredientsText || null,
    allergens: Array.isArray(parsed.allergens) ? parsed.allergens : [],
    observations: Array.isArray(parsed.observations) ? parsed.observations : [],
    uncertainties:
      Array.isArray(parsed.uncertainties) && parsed.uncertainties.length > 0
        ? parsed.uncertainties
        : ['Verify allergen statements directly on the physical package before consumption.'],
    disclaimer: MEDICAL_DISCLAIMER,
  };
}

export async function generateRecommendationsWithGemini(params: {
  dietaryPreferences: DietaryPreference[];
  goal: string;
  availableIngredients: string;
  recentFoods: string[];
}): Promise<MealRecommendation[]> {
  const ai = getClient();

  const catalogSummary = NUTRITION_CATALOG.slice(0, 20)
    .map(
      (f) =>
        `${f.name} (${f.region}, ${f.servingSize}${f.servingUnit}): ${f.calories}kcal, P:${f.protein}g, C:${f.carbohydrates}g, F:${f.fat}g, Fib:${f.fibre}g`
    )
    .join('\n');

  const resp = await callGeminiWithRetry((abortSignal) =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Recommend 4 practical, balanced meal ideas (including Nigerian/African and international options) tailored to:
- Dietary preferences: ${params.dietaryPreferences.join(', ')}
- Goal: ${params.goal}
- Available ingredients: ${params.availableIngredients || 'flexible everyday pantry'}
- Recent food history: ${params.recentFoods.length > 0 ? params.recentFoods.join(', ') : 'none recorded'}

Use realistic macro estimates grounded in these verified references where applicable:
${catalogSummary}`,
      config: {
        abortSignal,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  region: { type: Type.STRING },
                  mealSlot: {
                    type: Type.STRING,
                    enum: ['breakfast', 'lunch', 'dinner', 'snack'],
                  },
                  reason: { type: Type.STRING },
                  ingredients: { type: Type.ARRAY, items: { type: Type.STRING } },
                  estimatedCalories: { type: Type.NUMBER },
                  protein: { type: Type.NUMBER },
                  carbohydrates: { type: Type.NUMBER },
                  fat: { type: Type.NUMBER },
                  fibre: { type: Type.NUMBER },
                  source: { type: Type.STRING },
                },
                required: [
                  'title',
                  'region',
                  'mealSlot',
                  'reason',
                  'ingredients',
                  'estimatedCalories',
                  'protein',
                  'carbohydrates',
                  'fat',
                  'fibre',
                  'source',
                ],
              },
            },
          },
          required: ['recommendations'],
        },
      },
    })
  );

  const parsed = JSON.parse((resp.text || '{"recommendations":[]}').trim()) as {
    recommendations?: MealRecommendation[];
  };
  return (parsed.recommendations || []).slice(0, 6);
}

export async function generateMealPlanWithGemini(params: {
  durationType: 'daily' | 'weekly';
  dietaryPreferences: DietaryPreference[];
  goal: string;
  cuisineFocus: string;
}): Promise<{ title: string; days: MealPlanDay[]; disclaimer: string }> {
  const ai = getClient();
  const dayCount = params.durationType === 'weekly' ? 7 : 1;

  const resp = await callGeminiWithRetry((abortSignal) =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Create a practical ${dayCount}-day meal plan (${params.durationType}).
Preferences: ${params.dietaryPreferences.join(', ')}
Goal: ${params.goal}
Cuisine focus: ${params.cuisineFocus || 'Nigerian, West African & Balanced International'}
For each day include breakfast, lunch, dinner, and snack with ingredient names, practical quantities, and realistic nutritional estimates (do not claim clinical exactness).`,
      config: {
        abortSignal,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            days: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  dayLabel: { type: Type.STRING },
                  meals: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        mealSlot: {
                          type: Type.STRING,
                          enum: ['breakfast', 'lunch', 'dinner', 'snack'],
                        },
                        title: { type: Type.STRING },
                        description: { type: Type.STRING },
                        ingredients: {
                          type: Type.ARRAY,
                          items: {
                            type: Type.OBJECT,
                            properties: {
                              name: { type: Type.STRING },
                              quantity: { type: Type.STRING },
                              category: { type: Type.STRING },
                            },
                            required: ['name', 'quantity', 'category'],
                          },
                        },
                        estimatedCalories: { type: Type.NUMBER },
                        protein: { type: Type.NUMBER },
                        carbohydrates: { type: Type.NUMBER },
                        fat: { type: Type.NUMBER },
                        fibre: { type: Type.NUMBER },
                      },
                      required: [
                        'mealSlot',
                        'title',
                        'description',
                        'ingredients',
                        'estimatedCalories',
                        'protein',
                        'carbohydrates',
                        'fat',
                        'fibre',
                      ],
                    },
                  },
                },
                required: ['dayLabel', 'meals'],
              },
            },
          },
          required: ['title', 'days'],
        },
      },
    })
  );

  const parsed = JSON.parse((resp.text || '{"title":"Meal Plan","days":[]}').trim()) as {
    title?: string;
    days?: Array<{
      dayLabel: string;
      meals: MealPlanDay['meals'];
    }>;
  };

  const days: MealPlanDay[] = (parsed.days || []).map((d) => ({
    dayLabel: d.dayLabel,
    meals: d.meals || [],
    totalCalories: Math.round(
      (d.meals || []).reduce((acc, m) => acc + (m.estimatedCalories || 0), 0)
    ),
  }));

  return {
    title: parsed.title || `${params.durationType === 'weekly' ? '7-Day' : 'Daily'} Nutrition Plan`,
    days,
    disclaimer: MEDICAL_DISCLAIMER,
  };
}

export async function parseNaturalLanguageMeal(params: {
  text: string;
  dietaryPreferences: DietaryPreference[];
}): Promise<ParsedQuickMealItem[]> {
  const ai = getClient();

  const catalogHints = NUTRITION_CATALOG.slice(0, 24)
    .map(
      (f) =>
        `${f.name} (${f.servingSize}${f.servingUnit}): ${f.calories}kcal, P:${f.protein}g, C:${f.carbohydrates}g, F:${f.fat}g, Fib:${f.fibre}g`
    )
    .join('\n');

  const resp = await callGeminiWithRetry((abortSignal) =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Parse this meal description into individual food components with realistic portion weights in grams (or ml for drinks), cooking method, and estimated macros:
"${params.text}"

User dietary context: ${params.dietaryPreferences.join(', ')}.
Reference food benchmarks (West African FAO/INFOODS & USDA):
${catalogHints}

Break combined meals into clear individual components (for example, rice + chicken + plantain separately).`,
      config: {
        abortSignal,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  foodName: { type: Type.STRING },
                  servingAmount: { type: Type.NUMBER },
                  servingUnit: { type: Type.STRING },
                  cookingMethod: {
                    type: Type.STRING,
                    enum: ['original', 'boiled', 'steamed', 'grilled', 'baked', 'roasted', 'fried'],
                  },
                  calories: { type: Type.NUMBER },
                  protein: { type: Type.NUMBER },
                  carbohydrates: { type: Type.NUMBER },
                  fat: { type: Type.NUMBER },
                  fibre: { type: Type.NUMBER },
                  source: { type: Type.STRING },
                },
                required: [
                  'foodName',
                  'servingAmount',
                  'servingUnit',
                  'cookingMethod',
                  'calories',
                  'protein',
                  'carbohydrates',
                  'fat',
                  'fibre',
                  'source',
                ],
              },
            },
          },
          required: ['items'],
        },
      },
    })
  );

  const parsed = JSON.parse((resp.text || '{"items":[]}').trim()) as {
    items?: Array<{
      foodName: string;
      servingAmount: number;
      servingUnit: string;
      cookingMethod: CookingMethod;
      calories: number;
      protein: number;
      carbohydrates: number;
      fat: number;
      fibre: number;
      source: string;
    }>;
  };

  return (parsed.items || []).slice(0, 10).map((it) => {
    const cleanAmount = Math.max(10, Math.min(2500, Math.round(Number(it.servingAmount) || 100)));
    const catalogMatch = matchFoodToCatalog(it.foodName);
    if (catalogMatch && (it.servingUnit || 'g').toLowerCase().startsWith('g')) {
      const scale = cleanAmount / (catalogMatch.servingSize || 100);
      let baseItem: AnalyzedFoodItem = {
        foodName: catalogMatch.name,
        foodCategory: 'prepared_meal',
        observedVisualCues: [],
        inferredIngredients: [],
        uncertainties: [],
        estimatedPortion: cleanAmount,
        portionUnit: catalogMatch.servingUnit,
        portionMultiplier: 1,
        estimatedCalories: Math.round(catalogMatch.calories * scale),
        protein: Number((catalogMatch.protein * scale).toFixed(1)),
        carbohydrates: Number((catalogMatch.carbohydrates * scale).toFixed(1)),
        fat: Number((catalogMatch.fat * scale).toFixed(1)),
        fibre: Number((catalogMatch.fibre * scale).toFixed(1)),
        sugar: null,
        sodium: null,
        saturatedFat: null,
        micronutrients: [],
        nutritionalSource: catalogMatch.source,
        confidenceScore: 0.9,
      };
      if (it.cookingMethod && it.cookingMethod !== 'original') {
        baseItem = applyCookingMethodAdjustment(baseItem, it.cookingMethod);
      }
      return {
        foodName: baseItem.foodName,
        servingAmount: cleanAmount,
        servingUnit: baseItem.portionUnit,
        cookingMethod: it.cookingMethod || 'original',
        calories: Math.max(0, Math.round(baseItem.estimatedCalories ?? it.calories)),
        protein: Number(Math.max(0, baseItem.protein ?? it.protein).toFixed(1)),
        carbohydrates: Number(Math.max(0, baseItem.carbohydrates ?? it.carbohydrates).toFixed(1)),
        fat: Number(Math.max(0, baseItem.fat ?? it.fat).toFixed(1)),
        fibre: Number(Math.max(0, baseItem.fibre ?? it.fibre).toFixed(1)),
        source: baseItem.nutritionalSource,
        catalogId: catalogMatch.id,
      };
    }

    return {
      foodName: (it.foodName || 'Food item').trim().slice(0, 120),
      servingAmount: cleanAmount,
      servingUnit: (it.servingUnit || 'g').trim().slice(0, 16),
      cookingMethod: it.cookingMethod || 'original',
      calories: Math.max(0, Math.round(Number(it.calories) || 0)),
      protein: Number(Math.max(0, Number(it.protein) || 0).toFixed(1)),
      carbohydrates: Number(Math.max(0, Number(it.carbohydrates) || 0).toFixed(1)),
      fat: Number(Math.max(0, Number(it.fat) || 0).toFixed(1)),
      fibre: Number(Math.max(0, Number(it.fibre) || 0).toFixed(1)),
      source: (it.source || 'AI Estimated Composition').slice(0, 100),
      catalogId: null,
    };
  });
}

export async function generateDailyCoachBrief(params: {
  firstName: string;
  dietaryPreferences: DietaryPreference[];
  targets: UserNutritionTargets;
  consumed: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fibre: number;
    waterMl: number;
  };
  loggedFoodNames: string[];
}): Promise<DailyCoachBrief> {
  const ai = getClient();

  const remainingCals = params.targets.dailyCalories - params.consumed.calories;
  const remainingProtein = Math.max(0, Number((params.targets.proteinGrams - params.consumed.protein).toFixed(1)));
  const remainingFibre = Math.max(0, Number((params.targets.fibreGrams - params.consumed.fibre).toFixed(1)));

  const resp = await callGeminiWithRetry((abortSignal) =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Generate a calm, concise daily nutrition coaching brief for ${params.firstName}.
Dietary preferences: ${params.dietaryPreferences.join(', ')}
Goal mode: ${params.targets.goalMode}
Today's targets: ${params.targets.dailyCalories} kcal, ${params.targets.proteinGrams}g protein, ${params.targets.carbsGrams}g carbs, ${params.targets.fatGrams}g fat, ${params.targets.fibreGrams}g fibre, ${params.targets.waterMl} ml water.
Today's recorded intake: ${params.consumed.calories} kcal, ${params.consumed.protein}g protein, ${params.consumed.carbs}g carbs, ${params.consumed.fat}g fat, ${params.consumed.fibre}g fibre, ${params.consumed.waterMl} ml hydration.
Remaining budget: ${remainingCals} kcal, ~${remainingProtein}g protein, ~${remainingFibre}g fibre.
Foods logged today: ${params.loggedFoodNames.length > 0 ? params.loggedFoodNames.join(', ') : 'Nothing logged yet today'}.

Provide:
1. A short headline (max 10 words).
2. whatsWorking: 1-2 sentences highlighting what is going well (or an encouraging starting note if nothing logged yet).
3. focusNext: 1-2 sentences identifying the practical priority for the rest of today (protein, fibre, hydration, or meal balance).
4. suggestedAddition: 1 practical Nigerian/African or global meal/snack matched to the remaining calorie & nutrient budget.`,
      config: {
        abortSignal,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            whatsWorking: { type: Type.STRING },
            focusNext: { type: Type.STRING },
            suggestedAddition: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                mealSlot: {
                  type: Type.STRING,
                  enum: ['breakfast', 'lunch', 'dinner', 'snack'],
                },
                reason: { type: Type.STRING },
                calories: { type: Type.NUMBER },
                protein: { type: Type.NUMBER },
                carbohydrates: { type: Type.NUMBER },
                fat: { type: Type.NUMBER },
                fibre: { type: Type.NUMBER },
              },
              required: ['title', 'mealSlot', 'reason', 'calories', 'protein', 'carbohydrates', 'fat', 'fibre'],
            },
          },
          required: ['headline', 'whatsWorking', 'focusNext', 'suggestedAddition'],
        },
      },
    })
  );

  const parsed = JSON.parse((resp.text || '{}').trim()) as Omit<DailyCoachBrief, 'generatedAt'>;
  return {
    headline: parsed.headline || 'Steady progress toward your daily balance',
    whatsWorking:
      parsed.whatsWorking ||
      'Your targets are calibrated and ready to guide meals and hydration through the day.',
    focusNext:
      parsed.focusNext ||
      'Aim to include a clear protein source, leafy greens or vegetables, and steady water intake in your next meal.',
    suggestedAddition: {
      title: parsed.suggestedAddition?.title || 'Steamed Moi Moi with Fresh Cucumber Salad',
      mealSlot: (parsed.suggestedAddition?.mealSlot as MealSlot) || 'snack',
      reason:
        parsed.suggestedAddition?.reason ||
        'Adds plant protein and dietary fibre without excessive added oil.',
      calories: Math.max(40, Math.round(parsed.suggestedAddition?.calories || 240)),
      protein: Number(Math.max(0, parsed.suggestedAddition?.protein || 14).toFixed(1)),
      carbohydrates: Number(Math.max(0, parsed.suggestedAddition?.carbohydrates || 24).toFixed(1)),
      fat: Number(Math.max(0, parsed.suggestedAddition?.fat || 8).toFixed(1)),
      fibre: Number(Math.max(0, parsed.suggestedAddition?.fibre || 6).toFixed(1)),
    },
    generatedAt: new Date().toISOString(),
  };
}
