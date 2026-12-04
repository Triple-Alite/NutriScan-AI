import { useEffect, useState } from 'react';
import { ArrowRight, Bookmark, Check, Loader2, Plus, Scale, Search, Trash2, Utensils, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { FoodImage } from '../components/FoodImage';
import type { CookingMethod, MealSlot, NutritionCatalogFood } from '../shared/types';
import type { AppRoute } from '../components/Navbar';

interface ExplorerPageProps {
  onAddToCompare: (food: NutritionCatalogFood) => void;
  onNavigate?: (route: AppRoute) => void;
}

interface PlateEntry {
  key: string;
  food: NutritionCatalogFood;
  grams: number;
  cookingMethod: CookingMethod;
}

const CATEGORIES = [
  { id: 'all', label: 'All Foods' },
  { id: 'meal', label: 'Meals' },
  { id: 'fruit', label: 'Fruits' },
  { id: 'vegetable', label: 'Vegetables' },
  { id: 'ingredient', label: 'Ingredients' },
  { id: 'snack', label: 'Snacks' },
];

function computeEntryMacros(entry: PlateEntry) {
  const ratio = entry.grams / Math.max(1, entry.food.servingSize || 100);
  const per100 = entry.grams / 100;
  let addedFat = 0;
  let calFactor = 1;
  if (entry.cookingMethod === 'fried') {
    addedFat = 7.5 * per100;
  } else if (entry.cookingMethod === 'roasted' || entry.cookingMethod === 'baked') {
    addedFat = 2.0 * per100;
  } else if (entry.cookingMethod === 'grilled') {
    calFactor = 0.96;
  }
  const calories = Math.round(entry.food.calories * ratio * calFactor + addedFat * 9);
  const protein = Number((entry.food.protein * ratio).toFixed(1));
  const carbs = Number((entry.food.carbohydrates * ratio).toFixed(1));
  const fat = Number((entry.food.fat * ratio * calFactor + addedFat).toFixed(1));
  const fibre = Number((entry.food.fibre * ratio).toFixed(1));
  return { calories, protein, carbs, fat, fibre };
}

export function ExplorerPage({ onAddToCompare, onNavigate }: ExplorerPageProps) {
  const { isAuthenticated } = useAuth();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [foods, setFoods] = useState<NutritionCatalogFood[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedFood, setSelectedFood] = useState<NutritionCatalogFood | null>(null);

  // Interactive Plate Composer state
  const [plate, setPlate] = useState<PlateEntry[]>([]);
  const [plateSlot, setPlateSlot] = useState<MealSlot>('lunch');
  const [loggingPlate, setLoggingPlate] = useState(false);
  const [savingPlate, setSavingPlate] = useState(false);
  const [plateLoggedMsg, setPlateLoggedMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const timer = setTimeout(() => {
      api
        .searchNutrition(query, category)
        .then((res) => {
          if (active) setFoods(res.results);
        })
        .catch((err) => {
          if (active)
            setError(err instanceof Error ? err.message : 'Unable to search nutrition catalog.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, category]);

  const addToPlate = (food: NutritionCatalogFood) => {
    setPlateLoggedMsg(null);
    setPlate((prev) => {
      const existing = prev.find((p) => p.food.id === food.id);
      if (existing) {
        return prev.map((p) =>
          p.food.id === food.id
            ? { ...p, grams: Math.min(2000, p.grams + Math.round(food.servingSize / 2)) }
            : p
        );
      }
      return [
        ...prev,
        {
          key: `${food.id}-${Date.now()}`,
          food,
          grams: food.servingSize,
          cookingMethod: 'original',
        },
      ];
    });
  };

  const plateTotals = plate.reduce(
    (acc, entry) => {
      const m = computeEntryMacros(entry);
      return {
        calories: acc.calories + m.calories,
        protein: Number((acc.protein + m.protein).toFixed(1)),
        carbs: Number((acc.carbs + m.carbs).toFixed(1)),
        fat: Number((acc.fat + m.fat).toFixed(1)),
        fibre: Number((acc.fibre + m.fibre).toFixed(1)),
      };
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }
  );

  const plateMacroEnergy =
    plateTotals.protein * 4 + plateTotals.carbs * 4 + plateTotals.fat * 9 || 1;
  const pPct = Math.round(((plateTotals.protein * 4) / plateMacroEnergy) * 100);
  const cPct = Math.round(((plateTotals.carbs * 4) / plateMacroEnergy) * 100);
  const fPct = Math.max(0, 100 - pPct - cPct);

  const handleLogPlate = async () => {
    if (plate.length === 0 || loggingPlate) return;
    if (!isAuthenticated) {
      onNavigate?.('login');
      return;
    }
    setLoggingPlate(true);
    setError(null);
    setPlateLoggedMsg(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      for (const entry of plate) {
        const m = computeEntryMacros(entry);
        await api.addTrackerLog({
          logDate: today,
          mealSlot: plateSlot,
          foodName: entry.food.name,
          servingAmount: entry.grams,
          servingUnit: entry.food.servingUnit,
          cookingMethod: entry.cookingMethod,
          calories: m.calories,
          protein: m.protein,
          carbohydrates: m.carbs,
          fat: m.fat,
          fibre: m.fibre,
          source: entry.food.source,
        });
      }
      setPlateLoggedMsg(
        `Logged ${plate.length} plate ${plate.length === 1 ? 'item' : 'items'} (~${plateTotals.calories} kcal) to today's ${plateSlot}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log composed plate.');
    } finally {
      setLoggingPlate(false);
    }
  };

  const handleSaveComposedPlate = async () => {
    if (plate.length === 0 || savingPlate) return;
    if (!isAuthenticated) {
      onNavigate?.('login');
      return;
    }
    setSavingPlate(true);
    setError(null);
    setPlateLoggedMsg(null);
    try {
      const title =
        plate.length === 1
          ? plate[0].food.name
          : `${plate[0].food.name} & ${plate.length - 1} ${plate.length - 1 === 1 ? 'Side' : 'Sides'}`;
      await api.createSavedMeal({
        title,
        mealSlot: plateSlot,
        source: 'Saved from Plate Composer',
        items: plate.map((entry) => {
          const m = computeEntryMacros(entry);
          return {
            foodName: entry.food.name,
            servingAmount: entry.grams,
            servingUnit: entry.food.servingUnit,
            cookingMethod: entry.cookingMethod,
            calories: m.calories,
            protein: m.protein,
            carbohydrates: m.carbs,
            fat: m.fat,
            fibre: m.fibre,
            source: entry.food.source,
          };
        }),
      });
      setPlateLoggedMsg(`Saved "${title}" to Favorite Plates for 1-click daily logging.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save plate.');
    } finally {
      setSavingPlate(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="space-y-2 max-w-2xl">
        <p className="text-xs font-medium text-[#777B73]">
          West African FAO/INFOODS & USDA Reference Catalog
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#34443A]">
          Food Explorer & Plate Composer
        </h1>
        <p className="text-sm sm:text-base text-[#777B73] leading-relaxed">
          Search Nigerian and international dishes, fruits, and staples, or add items to the
          Interactive Plate Composer to model custom combinations and cooking methods before logging.
        </p>
      </div>

      {/* Interactive Plate Composer Tray */}
      {plate.length > 0 && (
        <section className="bg-[#EAE6DC]/75 rounded-2xl border border-[#34443A]/15 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#34443A]/10">
            <div className="flex items-center gap-2.5">
              <Utensils className="w-4 h-4 text-[#34443A]" />
              <div>
                <h2 className="text-base font-semibold text-[#34443A]">
                  Interactive Plate Composer ({plate.length}{' '}
                  {plate.length === 1 ? 'item' : 'items'})
                </h2>
                <p className="text-xs text-[#777B73] font-mono tabular-nums">
                  {plateTotals.calories} kcal · {plateTotals.protein}g P · {plateTotals.carbs}g C ·{' '}
                  {plateTotals.fat}g F · {plateTotals.fibre}g Fibre
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Meal slot for composed plate"
                value={plateSlot}
                onChange={(e) => setPlateSlot(e.target.value as MealSlot)}
                className="rounded-lg border border-[#34443A]/15 bg-[#FFFFFF] px-2.5 py-2 text-xs text-[#34443A]"
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
                <option value="snack">Snack</option>
              </select>
              <button
                type="button"
                onClick={handleLogPlate}
                disabled={loggingPlate}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg cursor-pointer"
              >
                {loggingPlate ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                {isAuthenticated ? 'Log Entire Plate to Today' : 'Sign In to Log Plate'}
              </button>
              <button
                type="button"
                onClick={handleSaveComposedPlate}
                disabled={savingPlate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#34443A] bg-[#FFFFFF] border border-[#34443A]/15 hover:bg-[#A3B18A]/25 rounded-lg cursor-pointer"
              >
                {savingPlate ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Bookmark className="w-3.5 h-3.5" />
                )}
                Save Plate
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlate([]);
                  setPlateLoggedMsg(null);
                }}
                className="px-3 py-2 text-xs font-medium text-[#777B73] hover:text-[#34443A] cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="h-2 w-full rounded-full overflow-hidden bg-[#FFFFFF] flex">
            <div style={{ width: `${pPct}%` }} className="bg-[#34443A]" />
            <div style={{ width: `${cPct}%` }} className="bg-[#A3B18A]" />
            <div style={{ width: `${fPct}%` }} className="bg-[#C9BFA8]" />
          </div>

          <div className="space-y-2.5">
            {plate.map((entry) => {
              const m = computeEntryMacros(entry);
              return (
                <div
                  key={entry.key}
                  className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#34443A] truncate">{entry.food.name}</p>
                    <p className="text-xs text-[#777B73] font-mono tabular-nums">
                      {m.calories} kcal · {m.protein}g P · {m.carbs}g C · {m.fat}g F
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <input
                      type="number"
                      min={20}
                      max={2000}
                      aria-label={`Portion weight for ${entry.food.name}`}
                      value={entry.grams}
                      onChange={(e) => {
                        const val = Math.max(10, Number(e.target.value) || 100);
                        setPlate((prev) =>
                          prev.map((p) => (p.key === entry.key ? { ...p, grams: val } : p))
                        );
                      }}
                      className="w-20 rounded-lg border border-[#34443A]/15 bg-[#F7F6F0] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#34443A]"
                    />
                    <span className="text-xs text-[#777B73]">{entry.food.servingUnit}</span>
                    <select
                      aria-label={`Preparation method for ${entry.food.name}`}
                      value={entry.cookingMethod}
                      onChange={(e) => {
                        const method = e.target.value as CookingMethod;
                        setPlate((prev) =>
                          prev.map((p) => (p.key === entry.key ? { ...p, cookingMethod: method } : p))
                        );
                      }}
                      className="rounded-lg border border-[#34443A]/15 bg-[#F7F6F0] px-2.5 py-1.5 text-xs text-[#34443A]"
                    >
                      <option value="original">Standard</option>
                      <option value="boiled">Boiled</option>
                      <option value="steamed">Steamed</option>
                      <option value="grilled">Grilled</option>
                      <option value="baked">Baked</option>
                      <option value="roasted">Roasted</option>
                      <option value="fried">Fried</option>
                    </select>
                    <button
                      type="button"
                      aria-label={`Remove ${entry.food.name} from plate`}
                      onClick={() => setPlate((prev) => prev.filter((p) => p.key !== entry.key))}
                      className="p-1.5 text-[#777B73] hover:text-[#7A2721] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {plateLoggedMsg && (
            <div className="flex items-center justify-between text-xs text-[#34443A] pt-1">
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                {plateLoggedMsg}
              </span>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('tracker')}
                  className="font-medium underline cursor-pointer"
                >
                  Open Daily Tracker →
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* Search & Segmented Category Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative w-full md:max-w-sm">
          <Search className="w-4 h-4 text-[#777B73] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Jollof, Egusi, Amala, Ogbono, Mango..."
            className="w-full rounded-xl bg-[#FFFFFF] border border-[#34443A]/15 pl-10 pr-4 py-2.5 text-sm text-[#34443A]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EAE6DC]/80 rounded-xl">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat.id
                  ? 'bg-[#FFFFFF] text-[#34443A] shadow-xs'
                  : 'text-[#777B73] hover:text-[#34443A]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-[#FFFFFF] border border-[#9E3B33]/35 text-sm text-[#7A2721]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-52 rounded-2xl bg-[#EAE6DC]/60 animate-pulse" />
          ))}
        </div>
      ) : foods.length === 0 ? (
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-12 text-center space-y-3">
          <p className="text-base font-medium text-[#34443A]">No matching foods found</p>
          <p className="text-sm text-[#777B73]">
            We do not fabricate unverified food records. Try another dish name or clear your
            category filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {foods.map((food) => (
            <article
              key={food.id}
              className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 overflow-hidden flex flex-col justify-between"
            >
              <div>
                {food.imageUrl && (
                  <div className="aspect-[16/9] bg-[#EAE6DC] overflow-hidden">
                    <FoodImage
                      src={food.imageUrl}
                      alt={food.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="p-6 space-y-3">
                  <div className="space-y-1">
                    <p className="text-xs text-[#777B73]">
                      {food.region} · {food.servingSize} {food.servingUnit} serving
                    </p>
                    <h2 className="text-lg font-semibold text-[#34443A]">{food.name}</h2>
                  </div>
                  <p className="text-xs text-[#777B73] leading-relaxed line-clamp-2">
                    {food.description}
                  </p>
                  <div className="grid grid-cols-4 gap-2 pt-3 border-t border-[#34443A]/10 font-mono tabular-nums">
                    <div>
                      <p className="text-[11px] font-sans text-[#777B73]">Energy</p>
                      <p className="text-sm font-semibold text-[#34443A]">{food.calories}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-sans text-[#777B73]">Protein</p>
                      <p className="text-sm font-semibold text-[#34443A]">{food.protein}g</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-sans text-[#777B73]">Carbs</p>
                      <p className="text-sm font-semibold text-[#34443A]">{food.carbohydrates}g</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-sans text-[#777B73]">Fat</p>
                      <p className="text-sm font-semibold text-[#34443A]">{food.fat}g</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-6 pb-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => addToPlate(food)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add to Plate
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFood(food)}
                  className="inline-flex items-center justify-center gap-1 py-2 px-3 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg transition-colors cursor-pointer"
                >
                  Nutrients
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onAddToCompare(food)}
                  title="Compare this food"
                  aria-label={`Compare ${food.name}`}
                  className="p-2 text-xs font-medium text-[#34443A] bg-[#F7F6F0] border border-[#34443A]/15 hover:bg-[#EAE6DC] rounded-lg transition-colors cursor-pointer"
                >
                  <Scale className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {selectedFood && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#34443A]/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-[#F7F6F0] rounded-2xl border border-[#34443A]/15 max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs text-[#777B73]">
                  {selectedFood.region} · {selectedFood.servingSize} {selectedFood.servingUnit}
                </p>
                <h2 className="font-editorial text-2xl font-medium text-[#34443A]">
                  {selectedFood.name}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close detail"
                onClick={() => setSelectedFood(null)}
                className="p-2 rounded-lg text-[#777B73] hover:bg-[#EAE6DC] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-[#777B73] leading-relaxed">{selectedFood.description}</p>

            <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-4">
              <table className="w-full text-sm text-left">
                <tbody className="divide-y divide-[#34443A]/10">
                  {[
                    ['Calories', `${selectedFood.calories} kcal`],
                    ['Protein', `${selectedFood.protein} g`],
                    ['Carbohydrates', `${selectedFood.carbohydrates} g`],
                    ['Total Fat', `${selectedFood.fat} g`],
                    ['Dietary Fibre', `${selectedFood.fibre} g`],
                    [
                      'Sugars',
                      selectedFood.sugar !== null ? `${selectedFood.sugar} g` : 'Unavailable',
                    ],
                    [
                      'Sodium',
                      selectedFood.sodium !== null ? `${selectedFood.sodium} mg` : 'Unavailable',
                    ],
                    [
                      'Saturated Fat',
                      selectedFood.saturatedFat !== null
                        ? `${selectedFood.saturatedFat} g`
                        : 'Unavailable',
                    ],
                    ...selectedFood.vitaminsAndMinerals.map((v) => [
                      v.name,
                      `${v.quantity} ${v.unit}`,
                    ]),
                  ].map(([k, v]) => (
                    <tr key={k}>
                      <td className="py-2 text-[#777B73]">{k}</td>
                      <td className="py-2 text-right font-mono tabular-nums font-medium text-[#34443A]">
                        {v}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="text-xs text-[#777B73] space-y-1">
              <p>Preparation: {selectedFood.preparationSummary}</p>
              <p>Source: {selectedFood.source}</p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  addToPlate(selectedFood);
                  setSelectedFood(null);
                }}
                className="px-4 py-2.5 text-sm font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg cursor-pointer"
              >
                Add to Plate Composer
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddToCompare(selectedFood);
                  setSelectedFood(null);
                }}
                className="px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg hover:bg-[#29362E] cursor-pointer"
              >
                Open in Food Comparison
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
