import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type {
  CookingMethod,
  DailyMealLog,
  MealSlot,
  NutritionCatalogFood,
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

export function TrackerPage({ onNavigate }: TrackerPageProps) {
  const { isAuthenticated } = useAuth();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [logs, setLogs] = useState<DailyMealLog[]>([]);
  const [catalog, setCatalog] = useState<NutritionCatalogFood[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const loadLogs = async (targetDate: string) => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getTrackerLogs(targetDate);
      setLogs(res.logs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load daily meal logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs(date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-16">
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-8 sm:p-12 text-center space-y-5">
          <p className="text-xs font-medium text-[#777B73]">Daily Nutrition Tracker</p>
          <h1 className="font-editorial text-3xl font-medium text-[#34443A]">
            Sign In to Log Daily Meals & Track Totals
          </h1>
          <p className="text-sm text-[#777B73] max-w-lg mx-auto leading-relaxed">
            Record breakfast, lunch, dinner, and snacks with portion weights and cooking methods.
            Your daily log history stays private to your account.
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

  const handleDelete = async (id: string) => {
    try {
      await api.deleteTrackerLog(id);
      setLogs((prev) => prev.filter((l) => l.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete entry.');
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

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#777B73]">
            Breakfast · Lunch · Dinner · Snacks
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#34443A]">
            Daily Nutrition Tracker
          </h1>
        </div>
        <div className="flex items-center gap-3">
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

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-[#FFFFFF] border border-[#9E3B33]/35 text-sm text-[#7A2721]">
          {error}
        </div>
      )}

      {/* Daily Totals Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-5">
          <p className="text-xs text-[#777B73]">Estimated Calories</p>
          <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
            {totals.calories} <span className="text-xs font-sans text-[#777B73]">kcal</span>
          </p>
        </div>
        <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-5">
          <p className="text-xs text-[#777B73]">Protein</p>
          <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
            {totals.protein} <span className="text-xs font-sans text-[#777B73]">g</span>
          </p>
        </div>
        <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-5">
          <p className="text-xs text-[#777B73]">Carbohydrates</p>
          <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
            {totals.carbs} <span className="text-xs font-sans text-[#777B73]">g</span>
          </p>
        </div>
        <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-5">
          <p className="text-xs text-[#777B73]">Total Fat</p>
          <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
            {totals.fat} <span className="text-xs font-sans text-[#777B73]">g</span>
          </p>
        </div>
        <div className="bg-[#EAE6DC]/75 rounded-xl border border-[#34443A]/10 p-5 col-span-2 sm:col-span-1">
          <p className="text-xs text-[#777B73]">Fibre</p>
          <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
            {totals.fibre} <span className="text-xs font-sans text-[#777B73]">g</span>
          </p>
        </div>
      </div>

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
