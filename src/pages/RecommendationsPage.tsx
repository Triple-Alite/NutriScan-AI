import React, { useState } from 'react';
import { Check, Loader2, Plus, ShoppingBasket, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { DietaryPreference, MealRecommendation } from '../shared/types';
import type { AppRoute } from '../components/Navbar';

interface RecommendationsPageProps {
  onNavigate: (route: AppRoute) => void;
}

const GOAL_OPTIONS = [
  'Balanced Daily Nourishment',
  'High-Protein Muscle & Satiety Support',
  'Heart-Healthy Low-Sodium Eating',
  'Steady Blood Sugar & High Fibre',
  'Plant-Forward West African Cooking',
];

const PREF_OPTIONS: { id: DietaryPreference; label: string }[] = [
  { id: 'balanced', label: 'Balanced' },
  { id: 'high_protein', label: 'High Protein' },
  { id: 'low_sodium', label: 'Low Sodium' },
  { id: 'low_sugar', label: 'Low Sugar' },
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'gluten_free', label: 'Gluten Free' },
];

export function RecommendationsPage({ onNavigate }: RecommendationsPageProps) {
  const { user, isAuthenticated, guestPreferences } = useAuth();
  const [goal, setGoal] = useState(GOAL_OPTIONS[0]);
  const [availableIngredients, setAvailableIngredients] = useState(
    'plantain, beans, spinach, tomatoes, chicken'
  );
  const [selectedPrefs, setSelectedPrefs] = useState<DietaryPreference[]>(
    user?.dietaryPreferences ?? guestPreferences
  );
  const [recommendations, setRecommendations] = useState<MealRecommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<number, string>>({});

  const togglePref = (pref: DietaryPreference) => {
    setSelectedPrefs((prev) => {
      const next = prev.includes(pref) ? prev.filter((p) => p !== pref) : [...prev, pref];
      return next.length > 0 ? next : ['balanced'];
    });
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setFeedback({});
    try {
      const res = await api.getRecommendations({
        goal,
        availableIngredients,
        dietaryPreferences: selectedPrefs,
      });
      setRecommendations(res.recommendations);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to generate personalized recommendations.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLogMeal = async (idx: number, rec: MealRecommendation) => {
    if (!isAuthenticated) {
      onNavigate('login');
      return;
    }
    try {
      const today = new Date().toISOString().slice(0, 10);
      await api.addTrackerLog({
        logDate: today,
        mealSlot: rec.mealSlot,
        foodName: rec.title,
        servingAmount: 1,
        servingUnit: 'serving',
        cookingMethod: 'original',
        calories: rec.estimatedCalories,
        protein: rec.protein,
        carbohydrates: rec.carbohydrates,
        fat: rec.fat,
        fibre: rec.fibre,
        source: rec.source,
      });
      setFeedback((prev) => ({ ...prev, [idx]: `Logged to today's ${rec.mealSlot}.` }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log meal.');
    }
  };

  const handleAddToGrocery = async (idx: number, rec: MealRecommendation) => {
    if (!isAuthenticated) {
      onNavigate('login');
      return;
    }
    try {
      await api.addGroceryItems({
        items: rec.ingredients.map((name) => ({
          name,
          quantity: '1 portion / pack',
          category: 'Recommended Meal Ingredients',
        })),
      });
      setFeedback((prev) => ({ ...prev, [idx]: 'Ingredients added to Smart Grocery List.' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add ingredients.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="space-y-2 max-w-2xl">
        <p className="text-xs font-medium text-[#777B73]">
          Tailored Meal Intelligence · Nigerian, African & International Kitchens
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#34443A]">
          Personalized Food Recommendations
        </h1>
        <p className="text-sm sm:text-base text-[#777B73] leading-relaxed">
          Receive practical meal ideas shaped around your nutritional goal, dietary preferences,
          ingredients you already have on hand, and your recent food history.
        </p>
      </div>

      <form
        onSubmit={handleGenerate}
        className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 space-y-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <label htmlFor="rec-goal" className="block text-xs font-semibold text-[#34443A]">
              Primary Nutritional Goal
            </label>
            <select
              id="rec-goal"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              className="w-full rounded-lg border border-[#34443A]/15 bg-[#F7F6F0] px-3.5 py-2.5 text-sm text-[#34443A]"
            >
              {GOAL_OPTIONS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="rec-ingredients" className="block text-xs font-semibold text-[#34443A]">
              Available Ingredients (optional)
            </label>
            <input
              id="rec-ingredients"
              type="text"
              maxLength={240}
              value={availableIngredients}
              onChange={(e) => setAvailableIngredients(e.target.value)}
              placeholder="e.g. yam, ogbono, tilapia, bell peppers, oats..."
              className="w-full rounded-lg border border-[#34443A]/15 bg-[#F7F6F0] px-3.5 py-2.5 text-sm text-[#34443A]"
            />
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#34443A]">Dietary Context</p>
          <div className="flex flex-wrap gap-2">
            {PREF_OPTIONS.map((opt) => {
              const active = selectedPrefs.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => togglePref(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#34443A] text-[#FFFFFF]'
                      : 'bg-[#F7F6F0] text-[#777B73] border border-[#34443A]/10 hover:text-[#34443A]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#34443A]/10">
          <p className="text-xs text-[#777B73]">
            {isAuthenticated
              ? 'Your recent scan and tracker history is automatically considered.'
              : 'Sign in anytime to include your scan history and log meals with one click.'}
          </p>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg disabled:opacity-50 transition-colors cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating Recommendations...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Suggest Meals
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

      {recommendations.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {recommendations.map((rec, idx) => (
            <article
              key={`${rec.title}-${idx}`}
              className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-3">
                <p className="text-xs text-[#777B73] capitalize">
                  {rec.mealSlot} · {rec.region}
                </p>
                <h2 className="font-editorial text-2xl font-medium text-[#34443A]">{rec.title}</h2>
                <p className="text-sm text-[#777B73] leading-relaxed">{rec.reason}</p>

                <div className="grid grid-cols-5 gap-2 py-3 border-y border-[#34443A]/10 text-center">
                  <div>
                    <p className="text-[11px] text-[#777B73]">Energy</p>
                    <p className="text-sm font-semibold font-mono tabular-nums text-[#34443A]">
                      {rec.estimatedCalories}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#777B73]">Protein</p>
                    <p className="text-sm font-semibold font-mono tabular-nums text-[#34443A]">
                      {rec.protein}g
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#777B73]">Carbs</p>
                    <p className="text-sm font-semibold font-mono tabular-nums text-[#34443A]">
                      {rec.carbohydrates}g
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#777B73]">Fat</p>
                    <p className="text-sm font-semibold font-mono tabular-nums text-[#34443A]">
                      {rec.fat}g
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#777B73]">Fibre</p>
                    <p className="text-sm font-semibold font-mono tabular-nums text-[#34443A]">
                      {rec.fibre}g
                    </p>
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#34443A]">Key Ingredients</p>
                  <p className="text-xs text-[#777B73] leading-relaxed">
                    {rec.ingredients.join(' · ')}
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#34443A]/10">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleLogMeal(idx, rec)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {isAuthenticated ? 'Log to Today' : 'Sign In to Log'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddToGrocery(idx, rec)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg transition-colors cursor-pointer"
                  >
                    <ShoppingBasket className="w-3.5 h-3.5" />
                    Add to Grocery List
                  </button>
                </div>
                {feedback[idx] && (
                  <p className="text-xs text-[#34443A] inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    {feedback[idx]}
                  </p>
                )}
                <p className="text-[11px] text-[#777B73]">
                  Estimated values · Reference: {rec.source}
                </p>
              </div>
            </article>
          ))}
        </div>
      ) : (
        !loading && (
          <div className="bg-[#EAE6DC]/55 rounded-2xl border border-[#34443A]/10 p-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#34443A]">Ready to suggest meals</p>
            <p className="text-xs text-[#777B73] max-w-md mx-auto">
              Select your nutrition goal and list any ingredients in your kitchen, then click Suggest
              Meals to see tailored African and international meal ideas.
            </p>
          </div>
        )
      )}
    </div>
  );
}
