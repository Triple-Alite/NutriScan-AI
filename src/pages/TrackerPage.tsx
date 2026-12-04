import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  Droplets,
  Loader2,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import {
  CalorieRing,
  MacroProgressBar,
  TargetCalibratorModal,
} from '../components/NutritionProgress';
import type {
  CookingMethod,
  DailyMealLog,
  HydrationLog,
  MealSlot,
  NutritionCatalogFood,
  ParsedQuickMealItem,
  SavedMealTemplate,
  UserNutritionTargets,
} from '../shared/types';
import type { AppRoute } from '../components/Navbar';

interface TrackerPageProps {
  onNavigate: (route: AppRoute) => void;
}

const MEAL_SLOTS: { id: MealSlot; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snack', label: 'Snacks' },
];

const COOKING_METHODS: { id: CookingMethod; label: string }[] = [
  { id: 'original', label: 'Standard / As Served' },
  { id: 'boiled', label: 'Boiled' },
  { id: 'steamed', label: 'Steamed' },
  { id: 'grilled', label: 'Grilled' },
  { id: 'baked', label: 'Baked' },
  { id: 'roasted', label: 'Roasted' },
  { id: 'fried', label: 'Fried' },
];

const BEVERAGES = ['Water', 'Unsweetened Zobo', 'Herbal Tea', 'Coconut Water'];

const QUICK_PARSE_EXAMPLES = [
  'Jollof rice, grilled chicken thigh, and 2 slices fried plantain',
  '2 wraps of fufu with egusi soup and lean beef',
  '2 boiled eggs, rolled oats, and sliced mango',
];

const DEFAULT_TARGETS: UserNutritionTargets = {
  dailyCalories: 2000,
  proteinGrams: 90,
  carbsGrams: 240,
  fatGrams: 65,
  fibreGrams: 28,
  waterMl: 2500,
  goalMode: 'maintain',
};

interface ReviewParsedItem extends ParsedQuickMealItem {
  selected: boolean;
}

export function TrackerPage({ onNavigate }: TrackerPageProps) {
  const { isAuthenticated } = useAuth();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [logs, setLogs] = useState<DailyMealLog[]>([]);
  const [hydrationLogs, setHydrationLogs] = useState<HydrationLog[]>([]);
  const [savedMeals, setSavedMeals] = useState<SavedMealTemplate[]>([]);
  const [targets, setTargets] = useState<UserNutritionTargets>(DEFAULT_TARGETS);
  const [catalog, setCatalog] = useState<NutritionCatalogFood[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showCalibrator, setShowCalibrator] = useState(false);
  const [beverage, setBeverage] = useState('Water');
  const [addingHydration, setAddingHydration] = useState(false);

  // Plain-language Quick Meal Parser state
  const [quickInput, setQuickInput] = useState('');
  const [parsingQuick, setParsingQuick] = useState(false);
  const [parsedItems, setParsedItems] = useState<ReviewParsedItem[]>([]);
  const [quickSlot, setQuickSlot] = useState<MealSlot>('lunch');
  const [loggingQuick, setLoggingQuick] = useState(false);
  const [savingQuickPlate, setSavingQuickPlate] = useState(false);

  // Favorite Plates state
  const [loggingSavedId, setLoggingSavedId] = useState<string | null>(null);

  // Add Entry Modal/Form state
  const [activeSlot, setActiveSlot] = useState<MealSlot | null>(null);
  const [entryMode, setEntryMode] = useState<'catalog' | 'custom'>('catalog');
  const [selectedCatalogId, setSelectedCatalogId] = useState('jollof-rice');
  const [servingAmount, setServingAmount] = useState(250);
  const [cookingMethod, setCookingMethod] = useState<CookingMethod>('original');

  const [customName, setCustomName] = useState('');
  const [customCal, setCustomCal] = useState('');
  const [customPro, setCustomPro] = useState('');
  const [customCarbs, setCustomCarbs] = useState('');
  const [customFat, setCustomFat] = useState('');
  const [customFibre, setCustomFibre] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .searchNutrition('', 'all')
      .then((res) => setCatalog(res.results))
      .catch(() => {});
  }, []);

  const loadDayData = async (targetDate: string) => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const [mealRes, hydRes, targetRes, savedRes] = await Promise.all([
        api.getTrackerLogs(targetDate),
        api.getHydrationLogs(targetDate),
        api.getTargets(),
        api.listSavedMeals(),
      ]);
      setLogs(mealRes.logs);
      setHydrationLogs(hydRes.logs);
      setTargets(targetRes.targets);
      setSavedMeals(savedRes.meals);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load daily nutrition logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDayData(date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-16">
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-8 sm:p-12 text-center space-y-5">
          <p className="text-xs font-medium text-[#777B73]">Daily Nutrition & Hydration Tracker</p>
          <h1 className="font-editorial text-3xl font-medium text-[#34443A]">
            Sign In to Log Daily Meals, Hydration & Targets
          </h1>
          <p className="text-sm text-[#777B73] max-w-lg mx-auto leading-relaxed">
            Describe meals in plain language, log saved favorite plates in one click, record
            hydration, and track calibrated daily targets.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="px-5 py-2.5 text-sm font-medium text-[#34443A] bg-[#EAE6DC] rounded-lg cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleOpenAdd = (slot: MealSlot) => {
    setActiveSlot(slot);
    const defaultFood = catalog.find((f) => f.id === selectedCatalogId) || catalog[0];
    if (defaultFood) {
      setServingAmount(defaultFood.servingSize);
    }
  };

  const handleSubmitEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSlot) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      if (entryMode === 'catalog') {
        const food = catalog.find((f) => f.id === selectedCatalogId);
        if (!food) throw new Error('Select a food from the catalog.');
        const res = await api.addTrackerLog({
          logDate: date,
          mealSlot: activeSlot,
          foodName: food.name,
          catalogId: food.id,
          servingAmount,
          servingUnit: food.servingUnit,
          cookingMethod,
        });
        setLogs((prev) => [...prev, res.log]);
      } else {
        const res = await api.addTrackerLog({
          logDate: date,
          mealSlot: activeSlot,
          foodName: customName.trim(),
          servingAmount,
          servingUnit: 'g',
          cookingMethod,
          calories: Number(customCal) || 0,
          protein: Number(customPro) || 0,
          carbohydrates: Number(customCarbs) || 0,
          fat: Number(customFat) || 0,
          fibre: Number(customFibre) || 0,
          source: 'Manual User Entry',
        });
        setLogs((prev) => [...prev, res.log]);
        setCustomName('');
        setCustomCal('');
        setCustomPro('');
        setCustomCarbs('');
        setCustomFat('');
        setCustomFibre('');
      }
      setActiveSlot(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save meal log.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleParseQuickMeal = async (e?: React.FormEvent, textOverride?: string) => {
    if (e) e.preventDefault();
    const textToParse = (textOverride ?? quickInput).trim();
    if (textToParse.length < 2 || parsingQuick) return;
    setParsingQuick(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.parseQuickMeal(textToParse);
      setParsedItems(res.items.map((it) => ({ ...it, selected: true })));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse that meal description.');
    } finally {
      setParsingQuick(false);
    }
  };

  const handleScaleParsedAmount = (idx: number, nextAmount: number) => {
    setParsedItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const safeAmt = Math.max(10, Math.min(2500, nextAmount));
        const ratio = safeAmt / Math.max(1, item.servingAmount);
        return {
          ...item,
          servingAmount: safeAmt,
          calories: Math.round(item.calories * ratio),
          protein: Number((item.protein * ratio).toFixed(1)),
          carbohydrates: Number((item.carbohydrates * ratio).toFixed(1)),
          fat: Number((item.fat * ratio).toFixed(1)),
          fibre: Number((item.fibre * ratio).toFixed(1)),
        };
      })
    );
  };

  const handleLogParsedItems = async () => {
    const selected = parsedItems.filter((i) => i.selected);
    if (selected.length === 0 || loggingQuick) return;
    setLoggingQuick(true);
    setError(null);
    setNotice(null);
    try {
      const created: DailyMealLog[] = [];
      for (const item of selected) {
        const res = await api.addTrackerLog({
          logDate: date,
          mealSlot: quickSlot,
          foodName: item.foodName,
          servingAmount: item.servingAmount,
          servingUnit: item.servingUnit,
          cookingMethod: item.cookingMethod,
          calories: item.calories,
          protein: item.protein,
          carbohydrates: item.carbohydrates,
          fat: item.fat,
          fibre: item.fibre,
          source: item.source,
        });
        created.push(res.log);
      }
      setLogs((prev) => [...prev, ...created]);
      setParsedItems([]);
      setQuickInput('');
      setNotice(`Logged ${created.length} parsed ${created.length === 1 ? 'item' : 'items'} to ${quickSlot}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log parsed meal items.');
    } finally {
      setLoggingQuick(false);
    }
  };

  const handleSaveParsedAsPlate = async () => {
    const selected = parsedItems.filter((i) => i.selected);
    if (selected.length === 0 || savingQuickPlate) return;
    setSavingQuickPlate(true);
    setError(null);
    setNotice(null);
    try {
      const title =
        selected.length === 1
          ? selected[0].foodName
          : `${selected[0].foodName} & ${selected.length - 1} ${selected.length - 1 === 1 ? 'Side' : 'Sides'}`;
      const res = await api.createSavedMeal({
        title,
        mealSlot: quickSlot,
        source: 'Saved from Quick Meal Logger',
        items: selected.map((s) => ({
          foodName: s.foodName,
          servingAmount: s.servingAmount,
          servingUnit: s.servingUnit,
          cookingMethod: s.cookingMethod,
          calories: s.calories,
          protein: s.protein,
          carbohydrates: s.carbohydrates,
          fat: s.fat,
          fibre: s.fibre,
          source: s.source,
        })),
      });
      setSavedMeals((prev) => [res.meal, ...prev]);
      setNotice(`Saved "${res.meal.title}" to My Favorite Plates.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save favorite plate.');
    } finally {
      setSavingQuickPlate(false);
    }
  };

  const handleQuickLogSavedMeal = async (plate: SavedMealTemplate) => {
    if (loggingSavedId) return;
    setLoggingSavedId(plate.id);
    setError(null);
    setNotice(null);
    try {
      const created: DailyMealLog[] = [];
      for (const item of plate.items) {
        const res = await api.addTrackerLog({
          logDate: date,
          mealSlot: plate.mealSlot,
          foodName: item.foodName,
          servingAmount: item.servingAmount,
          servingUnit: item.servingUnit,
          cookingMethod: item.cookingMethod,
          calories: item.calories,
          protein: item.protein,
          carbohydrates: item.carbohydrates,
          fat: item.fat,
          fibre: item.fibre,
          source: item.source,
        });
        created.push(res.log);
      }
      setLogs((prev) => [...prev, ...created]);
      setNotice(`Logged "${plate.title}" (${plate.totalCalories} kcal) to ${plate.mealSlot}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log saved plate.');
    } finally {
      setLoggingSavedId(null);
    }
  };

  const handleDeleteSavedMeal = async (id: string) => {
    try {
      await api.deleteSavedMeal(id);
      setSavedMeals((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove saved plate.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteTrackerLog(id);
      setLogs((prev) => prev.filter((l) => l.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete entry.');
    }
  };

  const handleAddHydration = async (amountMl: number) => {
    if (addingHydration) return;
    setAddingHydration(true);
    setError(null);
    try {
      const res = await api.addHydrationLog({
        logDate: date,
        amountMl,
        beverage,
      });
      setHydrationLogs((prev) => [res.log, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log hydration.');
    } finally {
      setAddingHydration(false);
    }
  };

  const handleDeleteHydration = async (id: string) => {
    try {
      await api.deleteHydrationLog(id);
      setHydrationLogs((prev) => prev.filter((h) => h.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove hydration log.');
    }
  };

  const totals = logs.reduce(
    (acc, l) => ({
      calories: acc.calories + l.calories,
      protein: Number((acc.protein + l.protein).toFixed(1)),
      carbs: Number((acc.carbs + l.carbohydrates).toFixed(1)),
      fat: Number((acc.fat + l.fat).toFixed(1)),
      fibre: Number((acc.fibre + l.fibre).toFixed(1)),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }
  );

  const slotCaloriesMap = {
    breakfast: logs.filter((l) => l.mealSlot === 'breakfast').reduce((s, l) => s + l.calories, 0),
    lunch: logs.filter((l) => l.mealSlot === 'lunch').reduce((s, l) => s + l.calories, 0),
    dinner: logs.filter((l) => l.mealSlot === 'dinner').reduce((s, l) => s + l.calories, 0),
    snack: logs.filter((l) => l.mealSlot === 'snack').reduce((s, l) => s + l.calories, 0),
  };

  const parsedSelectedTotal = parsedItems
    .filter((i) => i.selected)
    .reduce((sum, i) => sum + i.calories, 0);

  const totalWaterMl = hydrationLogs.reduce((sum, h) => sum + h.amountMl, 0);
  const waterPct = Math.min(100, Math.round((totalWaterMl / Math.max(1, targets.waterMl)) * 100));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#777B73]">
            Breakfast · Lunch · Dinner · Snacks · Hydration
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#34443A]">
            Daily Nutrition Tracker
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowCalibrator(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Calibrate Targets
          </button>
          <div className="flex items-center gap-2">
            <label htmlFor="tracker-date" className="text-xs font-medium text-[#777B73]">
              Date
            </label>
            <input
              id="tracker-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-3 py-2 text-sm text-[#34443A]"
            />
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-[#FFFFFF] border border-[#9E3B33]/35 text-sm text-[#7A2721]">
          {error}
        </div>
      )}

      {notice && (
        <div className="p-4 rounded-xl bg-[#A3B18A]/20 border border-[#A3B18A]/40 text-sm text-[#34443A] flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Daily Progress Ring + Macro Targets + Hydration Tracker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 flex flex-col justify-between space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <CalorieRing consumed={totals.calories} target={targets.dailyCalories} />
            <div className="text-left sm:text-right space-y-1">
              <p className="text-xs text-[#777B73]">Active Target Profile</p>
              <p className="text-sm font-semibold text-[#34443A] capitalize">
                {targets.goalMode === 'lose'
                  ? 'Gentle Deficit'
                  : targets.goalMode === 'gain'
                  ? 'Muscle / Surplus'
                  : 'Balanced Maintenance'}
              </p>
              <button
                type="button"
                onClick={() => setShowCalibrator(true)}
                className="text-xs text-[#34443A] underline cursor-pointer"
              >
                Adjust daily goals
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#34443A]/10">
            <MacroProgressBar
              label="Protein"
              value={totals.protein}
              target={targets.proteinGrams}
              unit="g"
              accent="bg-[#34443A]"
            />
            <MacroProgressBar
              label="Carbohydrates"
              value={totals.carbs}
              target={targets.carbsGrams}
              unit="g"
              accent="bg-[#A3B18A]"
            />
            <MacroProgressBar
              label="Total Fat"
              value={totals.fat}
              target={targets.fatGrams}
              unit="g"
              accent="bg-[#C9BFA8]"
            />
            <MacroProgressBar
              label="Dietary Fibre"
              value={totals.fibre}
              target={targets.fibreGrams}
              unit="g"
              accent="bg-[#5C7263]"
            />
          </div>

          {totals.calories > 0 && (
            <div className="pt-4 border-t border-[#34443A]/10 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#777B73]">
                <span>Meal-Slot Distribution</span>
                <span className="font-mono tabular-nums">
                  B {slotCaloriesMap.breakfast} · L {slotCaloriesMap.lunch} · D{' '}
                  {slotCaloriesMap.dinner} · S {slotCaloriesMap.snack} kcal
                </span>
              </div>
              <div className="h-2 w-full rounded-full overflow-hidden bg-[#EAE6DC] flex">
                <div
                  style={{ width: `${(slotCaloriesMap.breakfast / totals.calories) * 100}%` }}
                  className="bg-[#34443A]"
                />
                <div
                  style={{ width: `${(slotCaloriesMap.lunch / totals.calories) * 100}%` }}
                  className="bg-[#5C7263]"
                />
                <div
                  style={{ width: `${(slotCaloriesMap.dinner / totals.calories) * 100}%` }}
                  className="bg-[#A3B18A]"
                />
                <div
                  style={{ width: `${(slotCaloriesMap.snack / totals.calories) * 100}%` }}
                  className="bg-[#C9BFA8]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Daily Hydration Tracker Card */}
        <div className="lg:col-span-5 bg-[#EAE6DC]/65 rounded-2xl border border-[#34443A]/10 p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#777B73]">Daily Hydration</p>
                <h2 className="text-lg font-semibold text-[#34443A] font-mono tabular-nums mt-0.5">
                  {totalWaterMl}{' '}
                  <span className="text-xs font-sans font-normal text-[#777B73]">
                    / {targets.waterMl} ml ({waterPct}%)
                  </span>
                </h2>
              </div>
              <Droplets className="w-5 h-5 text-[#34443A]" />
            </div>

            <div className="h-2.5 rounded-full bg-[#FFFFFF] overflow-hidden border border-[#34443A]/10">
              <div
                style={{ width: `${waterPct}%` }}
                className="h-full bg-[#34443A] rounded-full transition-all duration-300"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <select
                aria-label="Beverage type"
                value={beverage}
                onChange={(e) => setBeverage(e.target.value)}
                className="rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-2.5 py-1.5 text-xs text-[#34443A]"
              >
                {BEVERAGES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              {[250, 500, 750].map((ml) => (
                <button
                  key={ml}
                  type="button"
                  disabled={addingHydration}
                  onClick={() => handleAddHydration(ml)}
                  className="px-2.5 py-1.5 text-xs font-mono tabular-nums font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg transition-colors cursor-pointer"
                >
                  +{ml} ml
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#34443A]/10 space-y-2 max-h-28 overflow-y-auto">
            {hydrationLogs.length === 0 ? (
              <p className="text-xs text-[#777B73]">No hydration logged yet for {date}.</p>
            ) : (
              hydrationLogs.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between text-xs text-[#34443A]"
                >
                  <span className="font-mono tabular-nums">
                    +{h.amountMl} ml · <span className="font-sans text-[#777B73]">{h.beverage}</span>
                  </span>
                  <button
                    type="button"
                    aria-label={`Delete ${h.amountMl}ml ${h.beverage}`}
                    onClick={() => handleDeleteHydration(h.id)}
                    className="text-[#777B73] hover:text-[#7A2721] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Natural Language Quick Meal Parser */}
      <section className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-[#777B73]">AI Natural-Language Quick Log</p>
            <h2 className="text-base font-semibold text-[#34443A]">
              Describe What You Ate to Estimate & Log Every Component
            </h2>
          </div>
          <span className="text-xs text-[#777B73]">Grounded in West African & USDA tables</span>
        </div>

        <form onSubmit={handleParseQuickMeal} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            maxLength={500}
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            placeholder="e.g. Plate of jollof rice, 2 pieces fried plantain, and grilled chicken thigh..."
            className="flex-1 rounded-xl bg-[#F7F6F0] border border-[#34443A]/15 px-4 py-2.5 text-sm text-[#34443A]"
          />
          <button
            type="submit"
            disabled={parsingQuick || quickInput.trim().length < 2}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] disabled:opacity-45 rounded-xl cursor-pointer whitespace-nowrap"
          >
            {parsingQuick ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Parsing Meal...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Parse Meal
              </>
            )}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#777B73]">Try:</span>
          {QUICK_PARSE_EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setQuickInput(ex);
                handleParseQuickMeal(undefined, ex);
              }}
              className="text-left px-3 py-1 rounded-lg bg-[#EAE6DC]/65 hover:bg-[#A3B18A]/30 text-[#34443A] transition-colors cursor-pointer"
            >
              {ex}
            </button>
          ))}
        </div>

        {parsedItems.length > 0 && (
          <div className="pt-4 border-t border-[#34443A]/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-medium text-[#34443A] font-mono tabular-nums">
                Parsed {parsedItems.filter((i) => i.selected).length} selected items ·{' '}
                {parsedSelectedTotal} kcal total
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Meal slot for parsed items"
                  value={quickSlot}
                  onChange={(e) => setQuickSlot(e.target.value as MealSlot)}
                  className="rounded-lg border border-[#34443A]/15 bg-[#F7F6F0] px-2.5 py-1.5 text-xs text-[#34443A]"
                >
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                  <option value="snack">Snack</option>
                </select>
                <button
                  type="button"
                  disabled={loggingQuick}
                  onClick={handleLogParsedItems}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg cursor-pointer"
                >
                  {loggingQuick ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  Log Selected Items
                </button>
                <button
                  type="button"
                  disabled={savingQuickPlate}
                  onClick={handleSaveParsedAsPlate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  Save Plate
                </button>
                <button
                  type="button"
                  onClick={() => setParsedItems([])}
                  className="px-2.5 py-1.5 text-xs text-[#777B73] hover:text-[#34443A] cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>

            <div className="divide-y divide-[#34443A]/10 border border-[#34443A]/10 rounded-xl bg-[#F7F6F0]/60">
              {parsedItems.map((item, idx) => (
                <div
                  key={`${item.foodName}-${idx}`}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <label className="flex items-start gap-2.5 min-w-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.selected}
                      onChange={(e) =>
                        setParsedItems((prev) =>
                          prev.map((it, i) =>
                            i === idx ? { ...it, selected: e.target.checked } : it
                          )
                        )
                      }
                      className="mt-1 accent-[#34443A]"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#34443A] truncate">{item.foodName}</p>
                      <p className="text-xs text-[#777B73] font-mono tabular-nums">
                        {item.calories} kcal · {item.protein}g P · {item.carbohydrates}g C ·{' '}
                        {item.fat}g F · {item.cookingMethod} · {item.source}
                      </p>
                    </div>
                  </label>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="number"
                      min={10}
                      max={2500}
                      aria-label={`Portion for ${item.foodName}`}
                      value={item.servingAmount}
                      onChange={(e) =>
                        handleScaleParsedAmount(idx, Number(e.target.value) || item.servingAmount)
                      }
                      className="w-20 rounded-lg border border-[#34443A]/15 bg-[#FFFFFF] px-2.5 py-1 text-xs font-mono tabular-nums text-[#34443A]"
                    />
                    <span className="text-xs text-[#777B73]">{item.servingUnit}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Saved Favorite Plates Quick-Log */}
      {savedMeals.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#34443A]">
                My Favorite Plates ({savedMeals.length})
              </h2>
              <p className="text-xs text-[#777B73]">
                1-click logging for repeat meals saved from scans, Plate Composer, or Quick Log.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('explorer')}
              className="text-xs font-medium text-[#34443A] underline cursor-pointer"
            >
              Compose New Plate →
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {savedMeals.map((plate) => (
              <div
                key={plate.id}
                className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] text-[#777B73] capitalize">
                      {plate.mealSlot} · {plate.items.length}{' '}
                      {plate.items.length === 1 ? 'item' : 'items'}
                    </p>
                    <p className="text-sm font-semibold text-[#34443A] truncate">{plate.title}</p>
                    <p className="text-xs font-mono tabular-nums text-[#777B73] mt-0.5">
                      {plate.totalCalories} kcal · {plate.totalProtein}g P · {plate.totalCarbs}g C
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete saved plate ${plate.title}`}
                    onClick={() => handleDeleteSavedMeal(plate.id)}
                    className="p-1 text-[#777B73] hover:text-[#7A2721] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  disabled={loggingSavedId === plate.id}
                  onClick={() => handleQuickLogSavedMeal(plate)}
                  className="w-full py-2 px-3 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {loggingSavedId === plate.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  Log to {plate.mealSlot}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Meal Slot Sections */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-2xl bg-[#EAE6DC]/60 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {MEAL_SLOTS.map((slot) => {
            const slotLogs = logs.filter((l) => l.mealSlot === slot.id);
            const slotCalories = slotLogs.reduce((s, l) => s + l.calories, 0);
            return (
              <section
                key={slot.id}
                className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 space-y-4"
              >
                <div className="flex items-center justify-between pb-3 border-b border-[#34443A]/10">
                  <div>
                    <h2 className="text-base font-semibold text-[#34443A]">{slot.label}</h2>
                    <p className="text-xs text-[#777B73] font-mono tabular-nums">
                      {slotLogs.length} {slotLogs.length === 1 ? 'entry' : 'entries'} ·{' '}
                      {slotCalories} kcal est.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenAdd(slot.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Log Food
                  </button>
                </div>

                {slotLogs.length === 0 ? (
                  <p className="text-xs text-[#777B73] py-4">
                    No {slot.label.toLowerCase()} logged for {date}.
                  </p>
                ) : (
                  <div className="divide-y divide-[#34443A]/8">
                    {slotLogs.map((item) => (
                      <div key={item.id} className="py-3 flex items-start justify-between gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <p className="text-sm font-medium text-[#34443A] truncate">
                            {item.foodName}
                          </p>
                          <p className="text-xs text-[#777B73] font-mono tabular-nums">
                            {item.servingAmount} {item.servingUnit} · {item.cookingMethod} ·{' '}
                            {item.calories} kcal · {item.protein}g P · {item.carbohydrates}g C ·{' '}
                            {item.fat}g F
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${item.foodName}`}
                          onClick={() => handleDelete(item.id)}
                          className="p-1.5 text-[#777B73] hover:text-[#7A2721] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Target Calibrator Modal */}
      {showCalibrator && (
        <TargetCalibratorModal
          initialTargets={targets}
          onClose={() => setShowCalibrator(false)}
          onSaved={(updated) => setTargets(updated)}
        />
      )}

      {/* Add Food Modal */}
      {activeSlot && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#34443A]/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSubmitEntry}
            className="bg-[#F7F6F0] rounded-2xl border border-[#34443A]/15 max-w-lg w-full p-6 sm:p-8 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl font-medium text-[#34443A] capitalize">
                Log {activeSlot}
              </h2>
              <button
                type="button"
                onClick={() => setActiveSlot(null)}
                className="text-xs text-[#777B73] hover:text-[#34443A] cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="flex gap-1.5 p-1 bg-[#EAE6DC] rounded-xl">
              <button
                type="button"
                onClick={() => setEntryMode('catalog')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                  entryMode === 'catalog' ? 'bg-[#FFFFFF] text-[#34443A]' : 'text-[#777B73]'
                }`}
              >
                Reference Catalog
              </button>
              <button
                type="button"
                onClick={() => setEntryMode('custom')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                  entryMode === 'custom' ? 'bg-[#FFFFFF] text-[#34443A]' : 'text-[#777B73]'
                }`}
              >
                Custom Food Entry
              </button>
            </div>

            {entryMode === 'catalog' ? (
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#34443A]">
                    Select African or International Food
                  </label>
                  <select
                    value={selectedCatalogId}
                    onChange={(e) => {
                      setSelectedCatalogId(e.target.value);
                      const found = catalog.find((c) => c.id === e.target.value);
                      if (found) setServingAmount(found.servingSize);
                    }}
                    className="w-full rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-3 py-2.5 text-sm text-[#34443A]"
                  >
                    {catalog.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.servingSize} {f.servingUnit} · {f.calories} kcal)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-[#34443A]">
                      Portion Weight
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={3000}
                      value={servingAmount}
                      onChange={(e) => setServingAmount(Number(e.target.value) || 100)}
                      className="w-full rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-3 py-2 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-[#34443A]">
                      Cooking Method
                    </label>
                    <select
                      value={cookingMethod}
                      onChange={(e) => setCookingMethod(e.target.value as CookingMethod)}
                      className="w-full rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-3 py-2 text-sm text-[#34443A]"
                    >
                      {COOKING_METHODS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <input
                  type="text"
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Food name (e.g., Homemade Banga Soup)"
                  className="w-full rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    min={0}
                    required
                    value={customCal}
                    onChange={(e) => setCustomCal(e.target.value)}
                    placeholder="Calories"
                    className="rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-3 py-2 text-xs font-mono"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={customPro}
                    onChange={(e) => setCustomPro(e.target.value)}
                    placeholder="Protein (g)"
                    className="rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-3 py-2 text-xs font-mono"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={customCarbs}
                    onChange={(e) => setCustomCarbs(e.target.value)}
                    placeholder="Carbs (g)"
                    className="rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-3 py-2 text-xs font-mono"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={customFat}
                    onChange={(e) => setCustomFat(e.target.value)}
                    placeholder="Fat (g)"
                    className="rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-3 py-2 text-xs font-mono"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={customFibre}
                    onChange={(e) => setCustomFibre(e.target.value)}
                    placeholder="Fibre (g)"
                    className="rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-3 py-2 text-xs font-mono"
                  />
                  <select
                    value={cookingMethod}
                    onChange={(e) => setCookingMethod(e.target.value as CookingMethod)}
                    className="rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-2 py-2 text-xs"
                  >
                    {COOKING_METHODS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg cursor-pointer"
            >
              {submitting ? 'Saving...' : 'Save to Daily Tracker'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
