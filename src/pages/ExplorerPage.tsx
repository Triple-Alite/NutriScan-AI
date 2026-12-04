import { useEffect, useState } from 'react';
import { ArrowRight, Scale, Search, X } from 'lucide-react';
import { api } from '../lib/api';
import { FoodImage } from '../components/FoodImage';
import type { NutritionCatalogFood } from '../shared/types';

interface ExplorerPageProps {
  onAddToCompare: (food: NutritionCatalogFood) => void;
}

const CATEGORIES = [
  { id: 'all', label: 'All Foods' },
  { id: 'meal', label: 'Meals' },
  { id: 'fruit', label: 'Fruits' },
  { id: 'vegetable', label: 'Vegetables' },
  { id: 'ingredient', label: 'Ingredients' },
  { id: 'snack', label: 'Snacks' },
];

export function ExplorerPage({ onAddToCompare }: ExplorerPageProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [foods, setFoods] = useState<NutritionCatalogFood[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedFood, setSelectedFood] = useState<NutritionCatalogFood | null>(null);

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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="space-y-2 max-w-2xl">
        <p className="text-xs font-medium text-[#777B73]">
          West African FAO/INFOODS & USDA Reference Catalog
        </p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#34443A]">
          Food Explorer
        </h1>
        <p className="text-sm sm:text-base text-[#777B73] leading-relaxed">
          Search Nigerian and international dishes, tropical fruits, vegetables, and staples to
          inspect verified nutrient composition per standard serving.
        </p>
      </div>

      {/* Search & Segmented Category Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative w-full md:max-w-sm">
          <Search className="w-4 h-4 text-[#777B73] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Jollof, Egusi, Amala, Mango..."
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
                  onClick={() => setSelectedFood(food)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg transition-colors cursor-pointer"
                >
                  Inspect Nutrients
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onAddToCompare(food)}
                  title="Compare this food"
                  className="inline-flex items-center gap-1.5 py-2 px-3 text-xs font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg transition-colors cursor-pointer"
                >
                  <Scale className="w-3.5 h-3.5" />
                  Compare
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

            <div className="flex items-center justify-end gap-3 pt-2">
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
