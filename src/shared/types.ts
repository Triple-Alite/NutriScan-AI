export type DietaryPreference =
  | 'balanced'
  | 'vegetarian'
  | 'vegan'
  | 'high_protein'
  | 'low_sodium'
  | 'low_sugar'
  | 'gluten_free';

export type FoodCategory =
  | 'prepared_meal'
  | 'fruit'
  | 'vegetable'
  | 'ingredient'
  | 'packaged_food'
  | 'beverage'
  | 'snack';

export type CookingMethod =
  | 'original'
  | 'boiled'
  | 'steamed'
  | 'grilled'
  | 'baked'
  | 'roasted'
  | 'fried';

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type NutrientConfidence =
  | 'measured_reference'
  | 'estimated_visual'
  | 'unavailable';

export interface NutrientEntry {
  name: string;
  quantity: number | null;
  unit: string;
  source: string;
  confidence: NutrientConfidence;
  note?: string;
}

export interface AnalyzedFoodItem {
  id?: string;
  foodName: string;
  foodCategory: FoodCategory;
  cookingMethod?: CookingMethod;
  observedVisualCues: string[];
  inferredIngredients: string[];
  uncertainties: string[];
  estimatedPortion: number;
  portionUnit: string;
  portionMultiplier: number;
  estimatedCalories: number | null;
  protein: number | null;
  carbohydrates: number | null;
  fat: number | null;
  fibre: number | null;
  sugar: number | null;
  sodium: number | null;
  saturatedFat: number | null;
  micronutrients: NutrientEntry[];
  nutritionalSource: string;
  confidenceScore: number;
  matchedCatalogId?: string | null;
}

export interface HealthInsights {
  benefits: string[];
  concerns: string[];
  dietaryObservations: string[];
  portionGuidance: string;
  healthierAlternatives: string[];
  mealBalanceSuggestions: string[];
  preparationNotes: string;
  disclaimer: string;
}

export interface FoodScanRecord {
  id: string;
  userId: string | null;
  mealTitle: string;
  imageUrl: string | null;
  retainImage: boolean;
  scanStatus: 'completed' | 'failed';
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  totalFibre: number;
  items: AnalyzedFoodItem[];
  insights: HealthInsights;
  createdAt: string;
}

export interface NutritionCatalogFood {
  id: string;
  name: string;
  aliases: string[];
  category: 'meal' | 'fruit' | 'vegetable' | 'ingredient' | 'snack';
  region: 'Nigerian & West African' | 'International';
  servingSize: number;
  servingUnit: string;
  calories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  fibre: number;
  sugar: number | null;
  sodium: number | null;
  saturatedFat: number | null;
  vitaminsAndMinerals: { name: string; quantity: number; unit: string }[];
  source: string;
  description: string;
  preparationSummary: string;
  imageUrl?: string;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  dietaryPreferences: DietaryPreference[];
  preferredUnits: 'metric' | 'imperial';
  retainScanImages: boolean;
  notificationPreferences: {
    weeklyDigest: boolean;
    portionTips: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

export interface AuthSession {
  token: string;
  user: UserProfile;
}

export interface AdminOverview {
  totalUsers: number;
  totalScans: number;
  scansToday: number;
  failedScans: number;
  avgLatencyMs: number;
  users: {
    id: string;
    fullName: string;
    email: string;
    scanCount: number;
    createdAt: string;
  }[];
  recentLogs: {
    id: number;
    endpoint: string;
    statusCode: number;
    latencyMs: number;
    errorMessage: string | null;
    createdAt: string;
  }[];
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  referencedFoods?: string[];
  createdAt: string;
}

export interface DailyMealLog {
  id: string;
  userId: string;
  logDate: string; // YYYY-MM-DD
  mealSlot: MealSlot;
  foodName: string;
  servingAmount: number;
  servingUnit: string;
  cookingMethod: CookingMethod;
  calories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  fibre: number;
  sodium: number | null;
  source: string;
  createdAt: string;
}

export interface MealRecommendation {
  title: string;
  region: string;
  mealSlot: MealSlot;
  reason: string;
  ingredients: string[];
  estimatedCalories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  fibre: number;
  source: string;
}

export interface PlannedMeal {
  mealSlot: MealSlot;
  title: string;
  description: string;
  ingredients: { name: string; quantity: string; category: string }[];
  estimatedCalories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  fibre: number;
}

export interface MealPlanDay {
  dayLabel: string;
  meals: PlannedMeal[];
  totalCalories: number;
}

export interface MealPlanRecord {
  id: string;
  userId: string;
  title: string;
  durationType: 'daily' | 'weekly';
  goal: string;
  days: MealPlanDay[];
  disclaimer: string;
  createdAt: string;
}

export interface GroceryItem {
  id: string;
  userId: string;
  name: string;
  quantity: string;
  category: string;
  checked: boolean;
  planId: string | null;
  createdAt: string;
}

export interface NutritionLabelResult {
  productName: string | null;
  brand: string | null;
  servingSize: string | null;
  servingsPerContainer: string | null;
  caloriesPerServing: number | null;
  proteinGrams: number | null;
  carbsGrams: number | null;
  sugarGrams: number | null;
  addedSugarGrams: number | null;
  fatGrams: number | null;
  saturatedFatGrams: number | null;
  transFatGrams: number | null;
  fibreGrams: number | null;
  sodiumMg: number | null;
  ingredientsText: string | null;
  allergens: string[];
  observations: string[];
  uncertainties: string[];
  disclaimer: string;
}

export interface BarcodeProductResult {
  barcode: string;
  productName: string;
  brand: string | null;
  quantity: string | null;
  servingSize: string | null;
  nutriScore: string | null;
  novaGroup: number | null;
  ingredientsText: string | null;
  imageUrl: string | null;
  per100g: {
    calories: number | null;
    protein: number | null;
    carbohydrates: number | null;
    sugar: number | null;
    fat: number | null;
    saturatedFat: number | null;
    fibre: number | null;
    sodiumMg: number | null;
  };
  source: string;
  disclaimer: string;
}

export interface UserNutritionTargets {
  dailyCalories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  fibreGrams: number;
  waterMl: number;
  goalMode: 'lose' | 'maintain' | 'gain';
  updatedAt?: string;
}

export interface HydrationLog {
  id: string;
  userId: string;
  logDate: string;
  amountMl: number;
  beverage: string;
  createdAt: string;
}

export interface WeeklyReportData {
  startDate: string;
  endDate: string;
  totalRecordedCalories: number;
  avgDailyCalories: number;
  calorieTarget: number;
  avgDailyWaterMl: number;
  streakDays: number;
  totalMealsLogged: number;
  totalScansRecorded: number;
  mealSlotTotals: {
    breakfast: number;
    lunch: number;
    dinner: number;
    snack: number;
  };
  macroTotals: {
    protein: number;
    carbohydrates: number;
    fat: number;
    fibre: number;
  };
  dailySeries: {
    date: string;
    label: string;
    scanCalories: number;
    trackerCalories: number;
    totalCalories: number;
    protein: number;
    carbohydrates: number;
    fat: number;
    waterMl: number;
  }[];
  topFoods: {
    name: string;
    count: number;
    avgCalories: number;
  }[];
  observations: string[];
}

export interface SavedMealItemSnapshot {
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
}

export interface SavedMealTemplate {
  id: string;
  userId: string;
  title: string;
  mealSlot: MealSlot;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  totalFibre: number;
  items: SavedMealItemSnapshot[];
  source: string;
  createdAt: string;
}

export interface ParsedQuickMealItem {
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
  catalogId?: string | null;
}

export interface DailyCoachBrief {
  headline: string;
  whatsWorking: string;
  focusNext: string;
  suggestedAddition: {
    title: string;
    mealSlot: MealSlot;
    reason: string;
    calories: number;
    protein: number;
    carbohydrates: number;
    fat: number;
    fibre: number;
  };
  generatedAt: string;
}
