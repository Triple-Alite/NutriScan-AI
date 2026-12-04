import React, { useEffect, useState } from 'react';
import { Calendar, Check, Loader2, Plus, ShoppingBasket, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { DietaryPreference, MealPlanRecord, PlannedMeal } from '../shared/types';
import type { AppRoute } from '../components/Navbar';

interface MealPlannerPageProps {
  onNavigate: (route: AppRoute) => void;
}

const PLAN_GOALS = [
  'Balanced Daily Nourishment',
  'High-Protein & Active Recovery',
  'Heart-Healthy Low Sodium',
  'Weight Management & High Fibre',
];

export function MealPlannerPage({ onNavigate }: MealPlannerPageProps) {
  const { user, isAuthenticated, guestPreferences } = useAuth();
  const [durationType, setDurationType] = useState<'daily' | 'weekly'>('daily');
  const [goal, setGoal] = useState(PLAN_GOALS[0]);
  const [cuisineFocus, setCuisineFocus] = useState(
    'Nigerian and West African home-cooked dishes with balanced fruits and greens'
  );
  const [savedPlans, setSavedPlans] = useState<MealPlanRecord[]>([]);
  const [activePlan, setActivePlan] = useState<MealPlanRecord | null>(null);
  const [activeDayIndex, setActiveDayIndex] = useState(0);

  const [generating, setGenerating] = useState(false);
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [grocerySending, setGrocerySending] = useState(false);
  const [grocerySentMsg, setGrocerySentMsg] = useState<string | null>(null);
  const [loggedMealKey, setLoggedMealKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      setSavedPlans([]);
      return;
    }
    setLoadingPlans(true);
    api
      .getMealPlans()
      .then((res) => {
        setSavedPlans(res.plans);
        if (res.plans.length > 0 && !activePlan) {
          setActivePlan(res.plans[0]);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingPlans(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    setGrocerySentMsg(null);
    setLoggedMealKey(null);
    try {
      const prefs: DietaryPreference[] = user?.dietaryPreferences ?? guestPreferences;
      const res = await api.generateMealPlan({
        durationType,
        goal,
        cuisineFocus,
        dietaryPreferences: prefs,
      });
      setActivePlan(res.plan);
      setActiveDayIndex(0);
      if (isAuthenticated) {
        setSavedPlans((prev) => [res.plan, ...prev]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate meal plan.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDeletePlan = async (planId: string) => {
    try {
      await api.deleteMealPlan(planId);
      setSavedPlans((prev) => {
        const next = prev.filter((p) => p.id !== planId);
        if (activePlan?.id === planId) {
          setActivePlan(next[0] || null);
          setActiveDayIndex(0);
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete meal plan.');
    }
  };

  const handleBuildGroceryList = async () => {
    if (!activePlan) return;
    if (!isAuthenticated) {
      onNavigate('login');
      return;
    }
    setGrocerySending(true);
    setError(null);
    setGrocerySentMsg(null);
    try {
      const seen = new Map<string, { name: string; quantity: string; category: string }>();
      for (const day of activePlan.days) {
        for (const meal of day.meals) {
          for (const ing of meal.ingredients) {
            const key = ing.name.trim().toLowerCase();
            if (!key) continue;
            if (!seen.has(key)) {
              seen.set(key, {
                name: ing.name.trim(),
                quantity: ing.quantity || '1 portion',
                category: ing.category || 'Meal Plan Ingredients',
              });
            }
          }
        }
      }
      const items = Array.from(seen.values()).slice(0, 75);
      if (items.length === 0) {
        setError('No ingredients found in this meal plan.');
        return;
      }
      await api.addGroceryItems({ items, planId: activePlan.id });
      setGrocerySentMsg(`Added ${items.length} ingredients to your Smart Grocery List.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to build grocery list.');
    } finally {
      setGrocerySending(false);
    }
  };

  const handleLogPlannedMeal = async (mealKey: string, meal: PlannedMeal) => {
    if (!isAuthenticated) {
      onNavigate('login');
      return;
    }
    try {
      const today = new Date().toISOString().slice(0, 10);
      await api.addTrackerLog({
        logDate: today,
        mealSlot: meal.mealSlot,
        foodName: meal.title,
        servingAmount: 1,
        servingUnit: 'serving',
        cookingMethod: 'original',
        calories: meal.estimatedCalories,
        protein: meal.protein,
        carbohydrates: meal.carbohydrates,
        fat: meal.fat,
        fibre: meal.fibre,
        source: 'NutriScan AI Meal Plan Estimate',
      });
      setLoggedMealKey(mealKey);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log meal.');
    }
  };

  const currentDay = activePlan?.days[activeDayIndex] ?? activePlan?.days[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="space-y-2 max-w-2xl">
        <p className="text-xs font-medium text-[#777B73]">
          Structured Meal Planning · Ingredient & Macro Estimates
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#34443A]">
          Daily & Weekly Meal Planner
        </h1>
        <p className="text-sm sm:text-base text-[#777B73] leading-relaxed">
          Generate structured daily or 7-day meal plans tailored to Nigerian, West African, and
          international cuisines, complete with ingredient lists and 1-click grocery export.
        </p>
      </div>

      {/* Generator Form */}
      <form
        onSubmit={handleGenerate}
        className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 space-y-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <div className="md:col-span-3 space-y-1.5">
            <span className="block text-xs font-semibold text-[#34443A]">Plan Duration</span>
            <div className="inline-flex w-full bg-[#F7F6F0] p-1 rounded-lg border border-[#34443A]/15">
              {(['daily', 'weekly'] as const).map((dur) => (
                <button
                  key={dur}
                  type="button"
                  onClick={() => setDurationType(dur)}
                  className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer capitalize ${
                    durationType === dur
                      ? 'bg-[#34443A] text-[#FFFFFF]'
                      : 'text-[#777B73] hover:text-[#34443A]'
                  }`}
                >
                  {dur === 'daily' ? '1-Day Plan' : '7-Day Weekly'}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-4 space-y-1.5">
            <label htmlFor="plan-goal" className="block text-xs font-semibold text-[#34443A]">
              Nutrition Goal
            </label>
            <select
              id="plan-goal"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              className="w-full rounded-lg border border-[#34443A]/15 bg-[#F7F6F0] px-3.5 py-2.5 text-sm text-[#34443A]"
            >
              {PLAN_GOALS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-5 space-y-1.5">
            <label htmlFor="plan-cuisine" className="block text-xs font-semibold text-[#34443A]">
              Cuisine & Ingredient Focus
            </label>
            <input
              id="plan-cuisine"
              type="text"
              maxLength={120}
              value={cuisineFocus}
              onChange={(e) => setCuisineFocus(e.target.value)}
              className="w-full rounded-lg border border-[#34443A]/15 bg-[#F7F6F0] px-3.5 py-2.5 text-sm text-[#34443A]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#34443A]/10">
          <p className="text-xs text-[#777B73]">
            {isAuthenticated
              ? 'Generated plans are saved to your account automatically.'
              : 'Guest mode: inspect your generated plan right away, or sign in to save plans.'}
          </p>
          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg disabled:opacity-50 cursor-pointer"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Building {durationType === 'weekly' ? '7-Day' : 'Daily'} Plan...
              </>
            ) : (
              <>
                <Calendar className="w-4 h-4" />
                Generate {durationType === 'weekly' ? 'Weekly' : 'Daily'} Plan
              </>
            )}
          </button>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[#FFFFFF] border border-[#9E3B33]/35 text-sm text-[#7A2721]"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Saved Plans Sidebar (when authenticated) */}
        {isAuthenticated && (
          <aside className="lg:col-span-3 bg-[#EAE6DC]/55 rounded-2xl border border-[#34443A]/10 p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#34443A]">Saved Plans</h2>
            {loadingPlans ? (
              <p className="text-xs text-[#777B73]">Loading saved plans...</p>
            ) : savedPlans.length === 0 ? (
              <p className="text-xs text-[#777B73] leading-relaxed">
                No saved meal plans yet. Generate a daily or weekly plan above to get started.
              </p>
            ) : (
              <div className="space-y-2">
                {savedPlans.map((p) => {
                  const selected = activePlan?.id === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`rounded-xl p-3 border transition-colors flex items-start justify-between gap-2 ${
                        selected
                          ? 'bg-[#FFFFFF] border-[#34443A]/35'
                          : 'bg-[#FFFFFF]/65 border-[#34443A]/10'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActivePlan(p);
                          setActiveDayIndex(0);
                          setGrocerySentMsg(null);
                        }}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <p className="text-xs font-semibold text-[#34443A] truncate">{p.title}</p>
                        <p className="text-[11px] text-[#777B73] capitalize mt-0.5">
                          {p.durationType} · {p.days.length}{' '}
                          {p.days.length === 1 ? 'day' : 'days'}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${p.title}`}
                        onClick={() => handleDeletePlan(p.id)}
                        className="p-1 text-[#777B73] hover:text-[#7A2721] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>
        )}

        {/* Active Plan Display */}
        <div className={isAuthenticated ? 'lg:col-span-9 space-y-6' : 'lg:col-span-12 space-y-6'}>
          {activePlan && currentDay ? (
            <>
              <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-[#777B73] capitalize">
                    {activePlan.durationType} Plan · Goal: {activePlan.goal}
                  </p>
                  <h2 className="font-editorial text-2xl font-medium text-[#34443A]">
                    {activePlan.title}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleBuildGroceryList}
                    disabled={grocerySending}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg transition-colors cursor-pointer"
                  >
                    {grocerySending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ShoppingBasket className="w-3.5 h-3.5" />
                    )}
                    {isAuthenticated ? 'Generate Grocery List from Plan' : 'Sign In for Grocery List'}
                  </button>
                  {grocerySentMsg && (
                    <button
                      type="button"
                      onClick={() => onNavigate('grocery')}
                      className="text-xs font-medium text-[#34443A] underline cursor-pointer"
                    >
                      {grocerySentMsg} Open List →
                    </button>
                  )}
                </div>
              </div>

              {/* Day Tabs */}
              {activePlan.days.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {activePlan.days.map((day, idx) => {
                    const active = idx === activeDayIndex;
                    return (
                      <button
                        key={day.dayLabel}
                        type="button"
                        onClick={() => setActiveDayIndex(idx)}
                        className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#34443A] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] text-[#777B73] border border-[#34443A]/10 hover:text-[#34443A]'
                        }`}
                      >
                        {day.dayLabel} ({day.totalCalories} kcal)
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {currentDay.meals.map((meal, idx) => {
                  const mealKey = `${activePlan.id}-${activeDayIndex}-${idx}`;
                  const logged = loggedMealKey === mealKey;
                  return (
                    <article
                      key={mealKey}
                      className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-xs text-[#777B73]">
                          <span className="capitalize font-medium">{meal.mealSlot}</span>
                          <span className="font-mono tabular-nums">
                            ~{meal.estimatedCalories} kcal
                          </span>
                        </div>
                        <h3 className="text-lg font-semibold text-[#34443A]">{meal.title}</h3>
                        <p className="text-xs text-[#777B73] leading-relaxed">{meal.description}</p>

                        <div className="grid grid-cols-4 gap-2 py-2.5 border-y border-[#34443A]/10 text-center">
                          <div>
                            <p className="text-[11px] text-[#777B73]">Protein</p>
                            <p className="text-xs font-semibold font-mono tabular-nums text-[#34443A]">
                              {meal.protein}g
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-[#777B73]">Carbs</p>
                            <p className="text-xs font-semibold font-mono tabular-nums text-[#34443A]">
                              {meal.carbohydrates}g
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-[#777B73]">Fat</p>
                            <p className="text-xs font-semibold font-mono tabular-nums text-[#34443A]">
                              {meal.fat}g
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-[#777B73]">Fibre</p>
                            <p className="text-xs font-semibold font-mono tabular-nums text-[#34443A]">
                              {meal.fibre}g
                            </p>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <p className="text-xs font-semibold text-[#34443A]">Ingredients</p>
                          <ul className="space-y-1 text-xs text-[#777B73]">
                            {meal.ingredients.map((ing, i) => (
                              <li key={i} className="flex justify-between gap-2">
                                <span>· {ing.name}</span>
                                <span className="font-mono tabular-nums text-[#34443A]/80">
                                  {ing.quantity}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#34443A]/10">
                        <button
                          type="button"
                          onClick={() => handleLogPlannedMeal(mealKey, meal)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg transition-colors cursor-pointer"
                        >
                          {logged ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Logged to Today's Tracker
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              {isAuthenticated ? 'Log to Today' : 'Sign In to Log'}
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              <p className="text-xs text-[#777B73] leading-relaxed">{activePlan.disclaimer}</p>
            </>
          ) : (
            <div className="bg-[#EAE6DC]/55 rounded-2xl border border-[#34443A]/10 p-10 text-center space-y-2">
              <p className="text-sm font-medium text-[#34443A]">No meal plan selected</p>
              <p className="text-xs text-[#777B73] max-w-md mx-auto">
                Choose a 1-day or 7-day plan above to generate Nigerian and international meal
                schedules with nutritional estimates and grocery ingredients.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
