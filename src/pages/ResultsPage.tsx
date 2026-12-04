import { useEffect, useState } from 'react';
import { ArrowLeft, Bookmark, Camera, Check, Edit3, Loader2, Plus, Printer, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { FoodImage } from '../components/FoodImage';
import type {
  AnalyzedFoodItem,
  CookingMethod,
  FoodScanRecord,
  MealSlot,
} from '../shared/types';
import type { AppRoute } from '../components/Navbar';

interface ResultsPageProps {
  scan: FoodScanRecord;
  isRecalculating: boolean;
  recalcError: string | null;
  onRecalculate: (items: AnalyzedFoodItem[]) => void;
  onNavigate: (route: AppRoute) => void;
}

const COOKING_METHODS: { id: CookingMethod; label: string }[] = [
  { id: 'original', label: 'Original / As Scanned' },
  { id: 'boiled', label: 'Boiled' },
  { id: 'steamed', label: 'Steamed' },
  { id: 'grilled', label: 'Grilled' },
  { id: 'baked', label: 'Baked' },
  { id: 'roasted', label: 'Roasted' },
  { id: 'fried', label: 'Fried' },
];

const PORTION_PRESETS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function ResultsPage({
  scan,
  isRecalculating,
  recalcError,
  onRecalculate,
  onNavigate,
}: ResultsPageProps) {
  const { isAuthenticated } = useAuth();
  const [editing, setEditing] = useState(false);
  const [draftItems, setDraftItems] = useState<AnalyzedFoodItem[]>(scan.items);
  const [logSlot, setLogSlot] = useState<MealSlot>('lunch');
  const [loggingMeal, setLoggingMeal] = useState(false);
  const [savingPlate, setSavingPlate] = useState(false);
  const [logMessage, setLogMessage] = useState<string | null>(null);
  const [logError, setLogError] = useState<string | null>(null);

  useEffect(() => {
    setDraftItems(scan.items.map((i) => ({ ...i })));
    setEditing(false);
    setLogMessage(null);
    setLogError(null);
  }, [scan]);

  const activeItems = editing ? draftItems : scan.items;

  const macroCal =
    scan.totalProtein * 4 + scan.totalCarbs * 4 + scan.totalFat * 9 || 1;
  const proteinPct = Math.round(((scan.totalProtein * 4) / macroCal) * 100);
  const carbsPct = Math.round(((scan.totalCarbs * 4) / macroCal) * 100);
  const fatPct = Math.max(0, 100 - proteinPct - carbsPct);

  const handleOpenEdit = () => {
    setDraftItems(scan.items.map((i) => ({ ...i })));
    setEditing(true);
  };

  const handleApplyRecalc = () => {
    setEditing(false);
    onRecalculate(draftItems);
  };

  const handleQuickItemAdjust = (
    idx: number,
    patch: Partial<Pick<AnalyzedFoodItem, 'portionMultiplier' | 'cookingMethod'>>
  ) => {
    const next = scan.items.map((item, i) => (i === idx ? { ...item, ...patch } : item));
    onRecalculate(next);
  };

  const handleLogMealToTracker = async () => {
    if (!isAuthenticated || loggingMeal) return;
    setLoggingMeal(true);
    setLogError(null);
    setLogMessage(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      await api.addTrackerLog({
        logDate: today,
        mealSlot: logSlot,
        foodName: scan.mealTitle,
        servingAmount: Math.max(
          1,
          Math.round(
            scan.items.reduce(
              (sum, i) => sum + i.estimatedPortion * (i.portionMultiplier || 1),
              0
            )
          )
        ),
        servingUnit: scan.items[0]?.portionUnit || 'g',
        cookingMethod: scan.items[0]?.cookingMethod || 'original',
        calories: scan.totalCalories,
        protein: scan.totalProtein,
        carbohydrates: scan.totalCarbs,
        fat: scan.totalFat,
        fibre: scan.totalFibre,
        sodium: null,
        source: 'NutriScan AI Photo Analysis',
      });
      setLogMessage(`Logged "${scan.mealTitle}" to today's ${logSlot}.`);
    } catch (err) {
      setLogError(err instanceof Error ? err.message : 'Unable to log meal to tracker.');
    } finally {
      setLoggingMeal(false);
    }
  };

  const handleSaveToPlates = async () => {
    if (!isAuthenticated || savingPlate || scan.items.length === 0) return;
    setSavingPlate(true);
    setLogError(null);
    setLogMessage(null);
    try {
      await api.createSavedMeal({
        title: scan.mealTitle,
        mealSlot: logSlot,
        source: 'Saved from AI Photo Scan',
        items: scan.items.map((item) => {
          const m = item.portionMultiplier || 1;
          return {
            foodName: item.foodName,
            servingAmount: Math.max(1, Math.round(item.estimatedPortion * m)),
            servingUnit: item.portionUnit || 'g',
            cookingMethod: item.cookingMethod || 'original',
            calories: Math.max(0, Math.round((item.estimatedCalories || 0) * m)),
            protein: Number(Math.max(0, (item.protein || 0) * m).toFixed(1)),
            carbohydrates: Number(Math.max(0, (item.carbohydrates || 0) * m).toFixed(1)),
            fat: Number(Math.max(0, (item.fat || 0) * m).toFixed(1)),
            fibre: Number(Math.max(0, (item.fibre || 0) * m).toFixed(1)),
            source: item.nutritionalSource,
          };
        }),
      });
      setLogMessage(`Saved "${scan.mealTitle}" to your Favorite Plates.`);
    } catch (err) {
      setLogError(err instanceof Error ? err.message : 'Unable to save plate template.');
    } finally {
      setSavingPlate(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10 space-y-10">
      {/* Top breadcrumb / action bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate('scanner')}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#777B73] hover:text-[#34443A] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Scanner
        </button>

        <div className="flex flex-wrap items-center gap-3">
          {!editing ? (
            <button
              type="button"
              onClick={handleOpenEdit}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg transition-colors cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Adjust Portion, Name or Cooking Method
            </button>
          ) : (
            <button
              type="button"
              onClick={handleApplyRecalc}
              disabled={isRecalculating}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg transition-colors cursor-pointer"
            >
              {isRecalculating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              Recalculate Report
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#34443A] bg-[#FFFFFF] border border-[#34443A]/15 hover:bg-[#EAE6DC]/60 rounded-lg transition-colors cursor-pointer no-print"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Report
          </button>
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg transition-colors cursor-pointer no-print"
          >
            <Camera className="w-3.5 h-3.5" />
            New Scan
          </button>
        </div>
      </div>

      {(recalcError || logError) && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[#FFFFFF] border border-[#9E3B33]/35 text-sm text-[#7A2721]"
        >
          {recalcError || logError}
        </div>
      )}

      {/* Header & Combined Energy Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-5">
          <div className="h-full min-h-[240px] rounded-2xl overflow-hidden border border-[#34443A]/10 bg-[#EAE6DC]">
            <FoodImage
              src={scan.imageUrl}
              alt={scan.mealTitle}
              className="w-full h-full object-cover"
              fallbackLabel="Photo not retained per privacy setting"
            />
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-2">
            <p className="text-xs text-[#777B73]">
              Nutritional Report · {new Date(scan.createdAt).toLocaleString()} ·{' '}
              {scan.items.length} {scan.items.length === 1 ? 'item' : 'items'} detected
            </p>
            <h1 className="font-editorial text-2xl sm:text-3xl font-medium text-[#34443A]">
              {scan.mealTitle}
            </h1>
            {!isAuthenticated && (
              <p className="text-xs text-[#777B73]">
                Guest analysis —{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="underline text-[#34443A] cursor-pointer"
                >
                  create a free account
                </button>{' '}
                to save scans and log meals to your Daily Nutrition Tracker.
              </p>
            )}
          </div>

          {/* Combined Macro Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-4 border-t border-[#34443A]/10">
            <div>
              <p className="text-xs text-[#777B73]">Est. Energy</p>
              <p className="text-xl font-semibold text-[#34443A] font-mono tabular-nums mt-0.5">
                {scan.totalCalories}
                <span className="text-xs font-sans font-normal text-[#777B73] ml-1">kcal</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-[#777B73]">Protein</p>
              <p className="text-xl font-semibold text-[#34443A] font-mono tabular-nums mt-0.5">
                {scan.totalProtein}
                <span className="text-xs font-sans font-normal text-[#777B73] ml-1">g</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-[#777B73]">Carbs</p>
              <p className="text-xl font-semibold text-[#34443A] font-mono tabular-nums mt-0.5">
                {scan.totalCarbs}
                <span className="text-xs font-sans font-normal text-[#777B73] ml-1">g</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-[#777B73]">Total Fat</p>
              <p className="text-xl font-semibold text-[#34443A] font-mono tabular-nums mt-0.5">
                {scan.totalFat}
                <span className="text-xs font-sans font-normal text-[#777B73] ml-1">g</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-[#777B73]">Fibre</p>
              <p className="text-xl font-semibold text-[#34443A] font-mono tabular-nums mt-0.5">
                {scan.totalFibre}
                <span className="text-xs font-sans font-normal text-[#777B73] ml-1">g</span>
              </p>
            </div>
          </div>

          {/* Macro Energy Distribution Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#777B73]">
              <span>Estimated Energy Distribution</span>
              <span className="font-mono tabular-nums">
                Protein {proteinPct}% · Carbs {carbsPct}% · Fat {fatPct}%
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full overflow-hidden bg-[#EAE6DC] flex">
              <div
                style={{ width: `${proteinPct}%` }}
                className="bg-[#34443A] transition-all duration-300"
              />
              <div
                style={{ width: `${carbsPct}%` }}
                className="bg-[#A3B18A] transition-all duration-300"
              />
              <div
                style={{ width: `${fatPct}%` }}
                className="bg-[#C9BFA8] transition-all duration-300"
              />
            </div>
          </div>

          {/* Log to Daily Tracker bar */}
          {isAuthenticated && (
            <div className="pt-4 border-t border-[#34443A]/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <select
                  aria-label="Meal slot"
                  value={logSlot}
                  onChange={(e) => setLogSlot(e.target.value as MealSlot)}
                  className="rounded-lg border border-[#34443A]/15 bg-[#F7F6F0] px-3 py-2 text-xs text-[#34443A]"
                >
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                  <option value="snack">Snack</option>
                </select>
                <button
                  type="button"
                  onClick={handleLogMealToTracker}
                  disabled={loggingMeal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg transition-colors cursor-pointer"
                >
                  {loggingMeal ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  Log Meal to Today's Tracker
                </button>
                <button
                  type="button"
                  onClick={handleSaveToPlates}
                  disabled={savingPlate}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg transition-colors cursor-pointer"
                >
                  {savingPlate ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Bookmark className="w-3.5 h-3.5" />
                  )}
                  Save as Favorite Plate
                </button>
              </div>
              {logMessage && (
                <button
                  type="button"
                  onClick={() => onNavigate('tracker')}
                  className="text-xs font-medium text-[#34443A] underline cursor-pointer"
                >
                  {logMessage} View Tracker →
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Inline Correction Toolbar when editing */}
      {editing && (
        <div className="bg-[#EAE6DC]/75 rounded-2xl border border-[#34443A]/15 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#34443A]">
                Correct Foods, Portion Sizes, and Cooking Methods
              </h2>
              <p className="text-xs text-[#777B73]">
                Rename misidentified dishes, set exact weights, or change cooking method (boiled,
                steamed, grilled, baked, roasted, fried) to recalculate nutrition totals.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3.5 py-2 text-xs font-medium text-[#777B73] hover:text-[#34443A] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyRecalc}
                disabled={isRecalculating}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg hover:bg-[#29362E] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Apply & Recalculate
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {draftItems.map((item, idx) => (
              <div
                key={idx}
                className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center"
              >
                <div className="sm:col-span-4">
                  <label className="block text-xs text-[#777B73] mb-1">Food Name</label>
                  <input
                    type="text"
                    value={item.foodName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftItems((prev) =>
                        prev.map((it, i) => (i === idx ? { ...it, foodName: val } : it))
                      );
                    }}
                    className="w-full rounded-lg border border-[#34443A]/15 px-3 py-2 text-sm text-[#34443A]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-[#777B73] mb-1">
                    Base ({item.portionUnit})
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={3000}
                    value={item.estimatedPortion}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 100;
                      setDraftItems((prev) =>
                        prev.map((it, i) => (i === idx ? { ...it, estimatedPortion: val } : it))
                      );
                    }}
                    className="w-full rounded-lg border border-[#34443A]/15 px-3 py-2 text-sm font-mono tabular-nums text-[#34443A]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs text-[#777B73] mb-1">Serving Multiplier</label>
                  <select
                    value={item.portionMultiplier}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 1;
                      setDraftItems((prev) =>
                        prev.map((it, i) => (i === idx ? { ...it, portionMultiplier: val } : it))
                      );
                    }}
                    className="w-full rounded-lg border border-[#34443A]/15 px-3 py-2 text-sm text-[#34443A] bg-[#FFFFFF]"
                  >
                    <option value={0.5}>0.5× (Half)</option>
                    <option value={0.75}>0.75× (Three-quarters)</option>
                    <option value={1}>1.0× (Estimated)</option>
                    <option value={1.25}>1.25× (Medium-large)</option>
                    <option value={1.5}>1.5× (Larger)</option>
                    <option value={2}>2.0× (Double)</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs text-[#777B73] mb-1">Cooking Method</label>
                  <select
                    value={item.cookingMethod || 'original'}
                    onChange={(e) => {
                      const val = e.target.value as CookingMethod;
                      setDraftItems((prev) =>
                        prev.map((it, i) => (i === idx ? { ...it, cookingMethod: val } : it))
                      );
                    }}
                    className="w-full rounded-lg border border-[#34443A]/15 px-3 py-2 text-sm text-[#34443A] bg-[#FFFFFF]"
                  >
                    {COOKING_METHODS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Individual Identified Food Components */}
      <section className="space-y-6">
        <div className="space-y-1">
          <h2 className="font-editorial text-2xl font-medium text-[#34443A]">
            Component-by-Component Breakdown
          </h2>
          <p className="text-sm text-[#777B73]">
            Adjust any item's serving multiplier or preparation method directly below to
            recalculate nutritional totals.
          </p>
        </div>

        <div className="space-y-6">
          {activeItems.map((item, idx) => (
            <article
              key={`${item.foodName}-${idx}`}
              className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 sm:p-8 space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#34443A]/10">
                <div className="space-y-1">
                  <p className="text-xs text-[#777B73]">
                    {item.foodCategory.replace('_', ' ')} · Est.{' '}
                    {Math.round(item.estimatedPortion * (item.portionMultiplier || 1))}{' '}
                    {item.portionUnit} ({item.portionMultiplier || 1}×) ·{' '}
                    {item.cookingMethod && item.cookingMethod !== 'original'
                      ? `Method: ${item.cookingMethod} · `
                      : ''}
                    {Math.round(item.confidenceScore * 100)}% visual confidence
                  </p>
                  <h3 className="text-xl font-semibold text-[#34443A]">{item.foodName}</h3>
                  <p className="text-xs text-[#777B73]">Source: {item.nutritionalSource}</p>
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <p className="text-xs text-[#777B73]">Estimated Energy</p>
                  <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums">
                    {item.estimatedCalories !== null ? `${item.estimatedCalories} kcal` : 'Unavailable'}
                  </p>
                </div>
              </div>

              {/* Interactive Quick Portion & Cooking Controls */}
              {!editing && (
                <div className="bg-[#F7F6F0]/80 rounded-xl border border-[#34443A]/10 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium text-[#777B73] mr-1">Portion Size:</span>
                    {PORTION_PRESETS.map((mult) => {
                      const active = (item.portionMultiplier || 1) === mult;
                      return (
                        <button
                          key={mult}
                          type="button"
                          disabled={isRecalculating}
                          onClick={() => handleQuickItemAdjust(idx, { portionMultiplier: mult })}
                          className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#34443A] text-[#FFFFFF]'
                              : 'bg-[#FFFFFF] text-[#34443A] border border-[#34443A]/15 hover:bg-[#EAE6DC]'
                          }`}
                        >
                          {mult}×
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2">
                    <label
                      htmlFor={`cooking-${idx}`}
                      className="text-xs font-medium text-[#777B73] whitespace-nowrap"
                    >
                      Preparation:
                    </label>
                    <select
                      id={`cooking-${idx}`}
                      disabled={isRecalculating}
                      value={item.cookingMethod || 'original'}
                      onChange={(e) =>
                        handleQuickItemAdjust(idx, {
                          cookingMethod: e.target.value as CookingMethod,
                        })
                      }
                      className="rounded-lg border border-[#34443A]/15 bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#34443A]"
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

              {/* Nutrient Data Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#34443A]/10 text-xs text-[#777B73]">
                      <th className="py-2 pr-4 font-medium">Nutrient</th>
                      <th className="py-2 px-4 font-medium text-right">Quantity</th>
                      <th className="py-2 px-4 font-medium">Unit</th>
                      <th className="py-2 pl-4 font-medium">Basis</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#34443A]/8">
                    {[
                      { name: 'Protein', val: item.protein, unit: 'g' },
                      { name: 'Carbohydrates', val: item.carbohydrates, unit: 'g' },
                      { name: 'Total Fat', val: item.fat, unit: 'g' },
                      { name: 'Dietary Fibre', val: item.fibre, unit: 'g' },
                      { name: 'Total Sugars', val: item.sugar, unit: 'g' },
                      { name: 'Sodium', val: item.sodium, unit: 'mg' },
                      { name: 'Saturated Fat', val: item.saturatedFat, unit: 'g' },
                    ].map((row) => (
                      <tr key={row.name}>
                        <td className="py-2.5 pr-4 font-medium text-[#34443A]">{row.name}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#34443A]">
                          {row.val !== null && row.val !== undefined ? row.val : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-[#777B73]">{row.unit}</td>
                        <td className="py-2.5 pl-4 text-xs text-[#777B73]">
                          {row.val === null || row.val === undefined
                            ? 'Not determinable from photo'
                            : item.matchedCatalogId
                            ? 'Reference table scaled to est. portion'
                            : 'Visual approximation'}
                        </td>
                      </tr>
                    ))}
                    {item.micronutrients.map((micro) => (
                      <tr key={micro.name}>
                        <td className="py-2.5 pr-4 font-medium text-[#34443A]">{micro.name}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#34443A]">
                          {micro.quantity !== null ? micro.quantity : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-[#777B73]">{micro.unit}</td>
                        <td className="py-2.5 pl-4 text-xs text-[#777B73]">
                          Reference composition
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Epistemic transparency: Observed vs Inferred vs Uncertain */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-[#34443A]/10">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#34443A]">Directly Observed</p>
                  <ul className="space-y-1.5 text-xs text-[#777B73] leading-relaxed">
                    {item.observedVisualCues.length > 0 ? (
                      item.observedVisualCues.map((cue, i) => <li key={i}>· {cue}</li>)
                    ) : (
                      <li>· Standard visual dish structure</li>
                    )}
                  </ul>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#34443A]">Likely Inferred Ingredients</p>
                  <ul className="space-y-1.5 text-xs text-[#777B73] leading-relaxed">
                    {item.inferredIngredients.length > 0 ? (
                      item.inferredIngredients.map((ing, i) => <li key={i}>· {ing}</li>)
                    ) : (
                      <li>· Whole single-ingredient item</li>
                    )}
                  </ul>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#34443A]">Analytical Uncertainties</p>
                  <ul className="space-y-1.5 text-xs text-[#777B73] leading-relaxed">
                    {item.uncertainties.map((unc, i) => (
                      <li key={i}>· {unc}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Health Intelligence Section */}
      <section className="bg-[#EAE6DC]/65 rounded-2xl border border-[#34443A]/10 p-6 sm:p-10 space-y-8">
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#777B73]">Contextual Dietary Intelligence</p>
          <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#34443A]">
            Nutritional Insights & Meal Balance
          </h2>
          <p className="text-sm text-[#777B73] max-w-2xl leading-relaxed">
            Observations consider estimated serving size, preparation method, fibre density, added
            sodium, and your selected dietary preferences.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-6 space-y-3">
            <h3 className="text-sm font-semibold text-[#34443A]">Nutritional Strengths</h3>
            <ul className="space-y-2 text-sm text-[#777B73] leading-relaxed">
              {scan.insights.benefits.map((b, i) => (
                <li key={i}>· {b}</li>
              ))}
            </ul>
          </div>

          <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-6 space-y-3">
            <h3 className="text-sm font-semibold text-[#34443A]">Considerations & Moderation</h3>
            <ul className="space-y-2 text-sm text-[#777B73] leading-relaxed">
              {scan.insights.concerns.length > 0 ? (
                scan.insights.concerns.map((c, i) => <li key={i}>· {c}</li>)
              ) : (
                <li>· No major micronutrient or sodium flags detected visually.</li>
              )}
            </ul>
          </div>

          <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-6 space-y-3">
            <h3 className="text-sm font-semibold text-[#34443A]">
              Portion & Preparation Observations
            </h3>
            <p className="text-sm text-[#777B73] leading-relaxed">
              {scan.insights.portionGuidance}
            </p>
            <p className="text-xs text-[#777B73] leading-relaxed pt-2 border-t border-[#34443A]/10">
              {scan.insights.preparationNotes}
            </p>
          </div>

          <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-6 space-y-3">
            <h3 className="text-sm font-semibold text-[#34443A]">
              Practical Balance & Alternatives
            </h3>
            <ul className="space-y-2 text-sm text-[#777B73] leading-relaxed">
              {[...scan.insights.mealBalanceSuggestions, ...scan.insights.healthierAlternatives]
                .slice(0, 4)
                .map((tip, i) => (
                  <li key={i}>· {tip}</li>
                ))}
            </ul>
          </div>
        </div>

        {/* Smart Kitchen Swaps */}
        <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-6 space-y-3">
          <h3 className="text-sm font-semibold text-[#34443A]">
            Smart Kitchen Swaps & Plate Balance
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[#777B73] leading-relaxed">
            {(() => {
              const swaps: { title: string; detail: string }[] = [];
              const names = scan.items.map((i) => i.foodName.toLowerCase()).join(' ');
              const hasFried =
                names.includes('fried') ||
                names.includes('dodo') ||
                names.includes('akara') ||
                names.includes('puff') ||
                scan.items.some((i) => i.cookingMethod === 'fried');

              if (hasFried) {
                swaps.push({
                  title: 'Roast, Grill, or Steam Instead of Deep Frying',
                  detail:
                    'Switching fried plantain (dodo) or fried proteins to roasted plantain (bole) or grilled/steamed preparation reduces absorbed cooking oil by ~7–8 g fat (~65–75 kcal) per 100 g.',
                });
              }
              if (scan.totalFibre < 6) {
                swaps.push({
                  title: 'Boost Plate Fibre with Leafy Greens or Beans',
                  detail:
                    'Adding 100 g steamed ugwu, efo riro, ewedu, or a side of moi moi / cucumber-tomato salad adds 3–5 g dietary fibre and slows post-meal glucose spikes.',
                });
              }
              if (scan.totalProtein < 20) {
                swaps.push({
                  title: 'Add Lean Protein for Satiety',
                  detail:
                    'Pairing carbohydrate staples (rice, yam, eba, fufu) with grilled tilapia, boiled egg, chicken breast, or beans improves satiety and amino acid balance.',
                });
              }
              if (swaps.length < 2) {
                swaps.push({
                  title: 'Flavour with Whole Aromatics & Reduce Extra Salt',
                  detail:
                    'Seasoning stews and soups with ginger, garlic, fresh scotch bonnet, and fermented locust beans (iru) delivers deep savoury flavour with less added sodium.',
                });
              }
              return swaps.slice(0, 2).map((s, i) => (
                <div key={i} className="space-y-1">
                  <p className="font-semibold text-[#34443A]">{s.title}</p>
                  <p>{s.detail}</p>
                </div>
              ));
            })()}
          </div>
        </div>

        <div className="pt-4 border-t border-[#34443A]/10 text-xs text-[#777B73] leading-relaxed">
          <strong className="font-semibold text-[#34443A]">Disclaimer: </strong>
          {scan.insights.disclaimer}
        </div>
      </section>
    </div>
  );
}
