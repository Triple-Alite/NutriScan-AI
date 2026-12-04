import { useEffect, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { api } from '../lib/api';
import type { NutritionCatalogFood } from '../shared/types';

interface ComparePageProps {
  initialFoodA?: NutritionCatalogFood | null;
}

export function ComparePage({ initialFoodA }: ComparePageProps) {
  const [catalog, setCatalog] = useState<NutritionCatalogFood[]>([]);
  const [foodAId, setFoodAId] = useState<string>(initialFoodA?.id || 'jollof-rice');
  const [foodBId, setFoodBId] = useState<string>('beans-and-plantain');
  const [scaleMode, setScaleMode] = useState<'serving' | '100g'>('serving');

  useEffect(() => {
    api
      .searchNutrition('', 'all')
      .then((res) => {
        setCatalog(res.results);
        if (initialFoodA) {
          setFoodAId(initialFoodA.id);
        }
      })
      .catch(() => {});
  }, [initialFoodA]);

  const foodA = catalog.find((f) => f.id === foodAId) || initialFoodA || catalog[0];
  const foodB = catalog.find((f) => f.id === foodBId) || catalog[1] || catalog[0];

  const scale = (food: NutritionCatalogFood, val: number | null): number | null => {
    if (val === null || val === undefined) return null;
    if (scaleMode === 'serving') return val;
    const base = food.servingSize || 100;
    return Number(((val / base) * 100).toFixed(1));
  };

  const rows: {
    label: string;
    unit: string;
    aVal: number | null;
    bVal: number | null;
    showBar?: boolean;
  }[] =
    foodA && foodB
      ? [
          {
            label: 'Reference Weight',
            unit: foodA.servingUnit,
            aVal: scaleMode === '100g' ? 100 : foodA.servingSize,
            bVal: scaleMode === '100g' ? 100 : foodB.servingSize,
          },
          {
            label: 'Energy',
            unit: 'kcal',
            aVal: scale(foodA, foodA.calories),
            bVal: scale(foodB, foodB.calories),
            showBar: true,
          },
          {
            label: 'Protein',
            unit: 'g',
            aVal: scale(foodA, foodA.protein),
            bVal: scale(foodB, foodB.protein),
            showBar: true,
          },
          {
            label: 'Carbohydrates',
            unit: 'g',
            aVal: scale(foodA, foodA.carbohydrates),
            bVal: scale(foodB, foodB.carbohydrates),
            showBar: true,
          },
          {
            label: 'Total Fat',
            unit: 'g',
            aVal: scale(foodA, foodA.fat),
            bVal: scale(foodB, foodB.fat),
            showBar: true,
          },
          {
            label: 'Dietary Fibre',
            unit: 'g',
            aVal: scale(foodA, foodA.fibre),
            bVal: scale(foodB, foodB.fibre),
            showBar: true,
          },
          {
            label: 'Total Sugars',
            unit: 'g',
            aVal: scale(foodA, foodA.sugar),
            bVal: scale(foodB, foodB.sugar),
          },
          {
            label: 'Sodium',
            unit: 'mg',
            aVal: scale(foodA, foodA.sodium),
            bVal: scale(foodB, foodB.sodium),
          },
          {
            label: 'Saturated Fat',
            unit: 'g',
            aVal: scale(foodA, foodA.saturatedFat),
            bVal: scale(foodB, foodB.saturatedFat),
          },
        ]
      : [];

  const barRows = rows.filter((r) => r.showBar && r.aVal !== null && r.bVal !== null);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#777B73]">Side-by-Side Nutritional Analysis</p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#34443A]">
            Compare Foods
          </h1>
          <p className="text-sm sm:text-base text-[#777B73] leading-relaxed">
            Evaluate energy, protein, fibre, sugar, and sodium differences between Nigerian dishes,
            fruits, vegetables, and everyday staples.
          </p>
        </div>

        <div className="inline-flex bg-[#EAE6DC] p-1 rounded-xl border border-[#34443A]/10 self-start">
          <button
            type="button"
            onClick={() => setScaleMode('serving')}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              scaleMode === 'serving'
                ? 'bg-[#34443A] text-[#FFFFFF]'
                : 'text-[#777B73] hover:text-[#34443A]'
            }`}
          >
            Per Standard Serving
          </button>
          <button
            type="button"
            onClick={() => setScaleMode('100g')}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              scaleMode === '100g'
                ? 'bg-[#34443A] text-[#FFFFFF]'
                : 'text-[#777B73] hover:text-[#34443A]'
            }`}
          >
            Normalized per 100g
          </button>
        </div>
      </div>

      {/* Selector Row */}
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 grid grid-cols-1 md:grid-cols-11 gap-4 items-end">
        <div className="md:col-span-5 space-y-1.5">
          <label htmlFor="compare-a" className="block text-xs font-medium text-[#777B73]">
            First Food (A)
          </label>
          <select
            id="compare-a"
            value={foodAId}
            onChange={(e) => setFoodAId(e.target.value)}
            className="w-full rounded-lg border border-[#34443A]/15 bg-[#F7F6F0] px-3.5 py-2.5 text-sm text-[#34443A]"
          >
            {catalog.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.servingSize} {f.servingUnit})
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-1 flex justify-center pb-1">
          <button
            type="button"
            aria-label="Swap compared foods"
            onClick={() => {
              setFoodAId(foodBId);
              setFoodBId(foodAId);
            }}
            className="p-2.5 rounded-lg bg-[#EAE6DC] text-[#34443A] hover:bg-[#A3B18A]/35 transition-colors cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>
        </div>

        <div className="md:col-span-5 space-y-1.5">
          <label htmlFor="compare-b" className="block text-xs font-medium text-[#777B73]">
            Second Food (B)
          </label>
          <select
            id="compare-b"
            value={foodBId}
            onChange={(e) => setFoodBId(e.target.value)}
            className="w-full rounded-lg border border-[#34443A]/15 bg-[#F7F6F0] px-3.5 py-2.5 text-sm text-[#34443A]"
          >
            {catalog.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.servingSize} {f.servingUnit})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Visual Macro & Calorie Comparison Bars */}
      {foodA && foodB && (
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#34443A]">
              Visual Comparison ({scaleMode === '100g' ? 'per 100 g' : 'per standard serving'})
            </h2>
            <div className="flex items-center gap-4 text-xs text-[#777B73]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#34443A] inline-block" />
                {foodA.name}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#A3B18A] inline-block" />
                {foodB.name}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {barRows.map((row) => {
              const a = row.aVal ?? 0;
              const b = row.bVal ?? 0;
              const maxVal = Math.max(a, b, 1);
              return (
                <div key={row.label} className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#34443A]">{row.label}</span>
                    <span className="font-mono tabular-nums text-[#777B73]">
                      {a} vs {b} {row.unit}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-2.5 rounded-full bg-[#F7F6F0] overflow-hidden">
                      <div
                        style={{ width: `${Math.round((a / maxVal) * 100)}%` }}
                        className="h-full bg-[#34443A] rounded-full transition-all duration-300"
                      />
                    </div>
                    <div className="h-2.5 rounded-full bg-[#F7F6F0] overflow-hidden">
                      <div
                        style={{ width: `${Math.round((b / maxVal) * 100)}%` }}
                        className="h-full bg-[#A3B18A] rounded-full transition-all duration-300"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Comparison Table */}
      {foodA && foodB && (
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="bg-[#EAE6DC]/55 border-b border-[#34443A]/10 text-xs text-[#777B73]">
                  <th className="py-4 px-6 font-medium">Nutrient</th>
                  <th className="py-4 px-6 font-semibold text-[#34443A] text-right">
                    {foodA.name}
                  </th>
                  <th className="py-4 px-6 font-semibold text-[#34443A] text-right">
                    {foodB.name}
                  </th>
                  <th className="py-4 px-6 font-medium text-right">Difference (A − B)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#34443A]/10">
                {rows.map((row) => {
                  const diff =
                    row.aVal !== null && row.bVal !== null
                      ? Number((row.aVal - row.bVal).toFixed(1))
                      : null;
                  return (
                    <tr key={row.label} className="hover:bg-[#F7F6F0]/60 transition-colors">
                      <td className="py-3.5 px-6 font-medium text-[#34443A]">{row.label}</td>
                      <td className="py-3.5 px-6 text-right font-mono tabular-nums text-[#34443A]">
                        {row.aVal !== null ? `${row.aVal} ${row.unit}` : '—'}
                      </td>
                      <td className="py-3.5 px-6 text-right font-mono tabular-nums text-[#34443A]">
                        {row.bVal !== null ? `${row.bVal} ${row.unit}` : '—'}
                      </td>
                      <td className="py-3.5 px-6 text-right font-mono tabular-nums text-[#777B73]">
                        {diff === null
                          ? 'Unavailable'
                          : diff > 0
                          ? `+${diff} ${row.unit}`
                          : `${diff} ${row.unit}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-6 py-4 bg-[#F7F6F0]/70 border-t border-[#34443A]/10 text-xs text-[#777B73] flex flex-col sm:flex-row justify-between gap-2">
            <span>A Source: {foodA.source}</span>
            <span>B Source: {foodB.source}</span>
          </div>
        </div>
      )}
    </div>
  );
}
