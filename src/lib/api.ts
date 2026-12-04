import type {
  AdminOverview,
  AssistantMessage,
  AuthSession,
  BarcodeProductResult,
  CookingMethod,
  DailyCoachBrief,
  DailyMealLog,
  DietaryPreference,
  FoodScanRecord,
  GroceryItem,
  HydrationLog,
  MealPlanRecord,
  MealRecommendation,
  MealSlot,
  NutritionCatalogFood,
  NutritionLabelResult,
  ParsedQuickMealItem,
  SavedMealItemSnapshot,
  SavedMealTemplate,
  UserNutritionTargets,
  UserProfile,
  WeeklyReportData,
} from '../shared/types';

// In-memory token store (never persisted in localStorage or sessionStorage)
let authTokenInMemory: string | null = null;
let adminTokenInMemory: string | null = null;

export function setAuthToken(token: string | null) {
  authTokenInMemory = token;
}

export function getAuthToken(): string | null {
  return authTokenInMemory;
}

export function setAdminToken(token: string | null) {
  adminTokenInMemory = token;
}

export function getAdminToken(): string | null {
  return adminTokenInMemory;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  tokenOverride?: string | null
): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError(
      'You appear to be offline. Please check your internet connection and try again.',
      0
    );
  }

  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  const token = tokenOverride !== undefined ? tokenOverride : authTokenInMemory;
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let res: Response;
  try {
    res = await fetch(path, { ...options, headers });
  } catch {
    throw new ApiError(
      'Unable to reach the NutriScan AI server. Please check your connection.',
      0
    );
  }

  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    data = {};
  }

  if (!res.ok) {
    const msg =
      typeof data.error === 'string'
        ? data.error
        : `Request failed with status ${res.status}.`;
    throw new ApiError(msg, res.status);
  }

  return data as T;
}

export const api = {
  // Auth
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    dietaryPreferences: DietaryPreference[];
  }) =>
    request<AuthSession>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<AuthSession>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: () =>
    request<{ success: boolean }>('/api/auth/logout', { method: 'POST' }),

  forgotPassword: (email: string) =>
    request<{ message: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  // Food Analysis & Scans
  analyzeImage: (payload: {
    imageDataUrl: string;
    retainImage: boolean;
    dietaryPreferences: DietaryPreference[];
    mealNote?: string;
  }) =>
    request<FoodScanRecord>('/api/food/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reanalyzeScan: (payload: {
    scanId: string;
    items: FoodScanRecord['items'];
    dietaryPreferences: DietaryPreference[];
  }) =>
    request<FoodScanRecord>('/api/food/reanalyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listScans: (params?: { q?: string; from?: string; to?: string }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.from) sp.set('from', params.from);
    if (params?.to) sp.set('to', params.to);
    const qs = sp.toString();
    return request<{ scans: FoodScanRecord[] }>(
      `/api/food/scans${qs ? `?${qs}` : ''}`
    );
  },

  getScan: (id: string) =>
    request<FoodScanRecord>(`/api/food/scans/${encodeURIComponent(id)}`),

  deleteScan: (id: string) =>
    request<{ success: boolean }>(`/api/food/scans/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Nutrition Explorer
  searchNutrition: (q: string, category = 'all') =>
    request<{ results: NutritionCatalogFood[]; usdaChecked: boolean }>(
      `/api/nutrition/search?q=${encodeURIComponent(q)}&category=${encodeURIComponent(
        category
      )}`
    ),

  // AI Nutrition Assistant
  getAssistantMessages: () =>
    request<{ messages: AssistantMessage[] }>('/api/assistant/messages'),

  sendAssistantChat: (payload: { question: string; history: AssistantMessage[] }) =>
    request<{ userMessage: AssistantMessage; assistantMessage: AssistantMessage }>(
      '/api/assistant/chat',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  clearAssistantMessages: () =>
    request<{ success: boolean }>('/api/assistant/messages', { method: 'DELETE' }),

  // Daily Nutrition Tracker
  getTrackerLogs: (date: string) =>
    request<{ date: string; logs: DailyMealLog[] }>(
      `/api/tracker/logs?date=${encodeURIComponent(date)}`
    ),

  addTrackerLog: (payload: {
    logDate: string;
    mealSlot: MealSlot;
    foodName: string;
    catalogId?: string;
    servingAmount: number;
    servingUnit: string;
    cookingMethod: CookingMethod;
    calories?: number;
    protein?: number;
    carbohydrates?: number;
    fat?: number;
    fibre?: number;
    sodium?: number | null;
    source?: string;
  }) =>
    request<{ log: DailyMealLog }>('/api/tracker/logs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteTrackerLog: (id: string) =>
    request<{ success: boolean }>(`/api/tracker/logs/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Nutrition Label OCR & Barcode Lookup
  scanNutritionLabel: (imageDataUrl: string) =>
    request<{ label: NutritionLabelResult }>('/api/scanner/label', {
      method: 'POST',
      body: JSON.stringify({ imageDataUrl }),
    }),

  lookupBarcode: (code: string) =>
    request<{ product: BarcodeProductResult }>(
      `/api/scanner/barcode/${encodeURIComponent(code)}`
    ),

  // Recommendations & Meal Planner
  getRecommendations: (payload: {
    goal: string;
    availableIngredients: string;
    dietaryPreferences: DietaryPreference[];
  }) =>
    request<{ recommendations: MealRecommendation[] }>('/api/recommendations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMealPlans: () =>
    request<{ plans: MealPlanRecord[] }>('/api/meal-plans'),

  generateMealPlan: (payload: {
    durationType: 'daily' | 'weekly';
    goal: string;
    cuisineFocus: string;
    dietaryPreferences: DietaryPreference[];
  }) =>
    request<{ plan: MealPlanRecord }>('/api/meal-plans/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteMealPlan: (id: string) =>
    request<{ success: boolean }>(`/api/meal-plans/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Smart Grocery List
  getGroceryList: () => request<{ items: GroceryItem[] }>('/api/grocery'),

  addGroceryItems: (payload: {
    items: { name: string; quantity: string; category: string }[];
    planId?: string;
  }) =>
    request<{ items: GroceryItem[] }>('/api/grocery', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleGroceryItem: (id: string, checked: boolean) =>
    request<{ success: boolean }>(`/api/grocery/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ checked }),
    }),

  deleteGroceryItem: (id: string) =>
    request<{ success: boolean }>(`/api/grocery/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  clearCheckedGrocery: () =>
    request<{ success: boolean }>('/api/grocery?checkedOnly=true', {
      method: 'DELETE',
    }),

  // Weekly Report
  getWeeklyReport: () =>
    request<{ report: WeeklyReportData }>('/api/reports/weekly'),

  // Nutrition Targets & Hydration
  getTargets: () =>
    request<{ targets: UserNutritionTargets }>('/api/user/targets'),

  updateTargets: (payload: UserNutritionTargets) =>
    request<{ targets: UserNutritionTargets }>('/api/user/targets', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getHydrationLogs: (date: string) =>
    request<{ date: string; logs: HydrationLog[]; totalMl: number }>(
      `/api/tracker/hydration?date=${encodeURIComponent(date)}`
    ),

  addHydrationLog: (payload: { logDate: string; amountMl: number; beverage?: string }) =>
    request<{ log: HydrationLog }>('/api/tracker/hydration', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteHydrationLog: (id: string) =>
    request<{ success: boolean }>(`/api/tracker/hydration/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Natural Language Quick Meal Parser
  parseQuickMeal: (text: string) =>
    request<{ items: ParsedQuickMealItem[] }>('/api/tracker/parse-meal', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  // Saved Favorite Meals
  listSavedMeals: () => request<{ meals: SavedMealTemplate[] }>('/api/saved-meals'),

  createSavedMeal: (payload: {
    title: string;
    mealSlot: MealSlot;
    items: SavedMealItemSnapshot[];
    source?: string;
  }) =>
    request<{ meal: SavedMealTemplate }>('/api/saved-meals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteSavedMeal: (id: string) =>
    request<{ success: boolean }>(`/api/saved-meals/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Dashboard AI Nutrition Coach Brief
  getCoachBrief: () =>
    request<{ brief: DailyCoachBrief }>('/api/dashboard/coach-brief', {
      method: 'POST',
    }),

  // User Profile & Settings
  getProfile: () => request<{ user: UserProfile }>('/api/user/profile'),

  updateProfile: (payload: { fullName: string; avatarUrl?: string | null }) =>
    request<{ user: UserProfile }>('/api/user/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  updatePreferences: (payload: {
    dietaryPreferences: DietaryPreference[];
    preferredUnits: 'metric' | 'imperial';
    retainScanImages: boolean;
    notificationPreferences: { weeklyDigest: boolean; portionTips: boolean };
  }) =>
    request<{ user: UserProfile }>('/api/user/preferences', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  updatePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<{ success: boolean }>('/api/user/password', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Admin
  adminStatus: () =>
    request<{ configured: boolean; needsFirstRunSetup: boolean }>(
      '/api/admin/status',
      {},
      null
    ),

  adminBootstrap: (passcode: string) =>
    request<{ token: string }>(
      '/api/admin/bootstrap',
      { method: 'POST', body: JSON.stringify({ passcode }) },
      null
    ),

  adminLogin: (passcode: string) =>
    request<{ token: string }>(
      '/api/admin/login',
      { method: 'POST', body: JSON.stringify({ passcode }) },
      null
    ),

  adminOverview: () =>
    request<AdminOverview>('/api/admin/overview', {}, adminTokenInMemory),

  health: () =>
    request<{ status: string; database: string; aiEngine: string }>('/api/health'),
};
