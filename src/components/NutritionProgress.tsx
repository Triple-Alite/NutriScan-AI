import React, { useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../lib/api';
import type { UserNutritionTargets } from '../shared/types';

interface CalorieRingProps {
  consumed: number;
  target: number;
  size?: number;
}

export function CalorieRing({ consumed, target, size = 132 }: CalorieRingProps) {
  const safeTarget = Math.max(1, target);
  const ratio = Math.min(1, Math.max(0, consumed / safeTarget));
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);
  const overTarget = consumed > safeTarget;
  const remaining = Math.max(0, safeTarget - consumed);

  return (
    <div className="flex items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#EAE6DC"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={overTarget ? '#7A2721' : '#34443A'}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-300"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xl font-semibold text-[#34443A] font-mono tabular-nums leading-none">
            {consumed}
          </span>
          <span className="text-[11px] text-[#777B73] mt-1 font-mono tabular-nums">
            / {safeTarget} kcal
          </span>
        </div>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-medium text-[#777B73]">
          {overTarget ? 'Above Daily Target' : 'Remaining Allowance'}
        </p>
        <p className="text-lg font-semibold text-[#34443A] font-mono tabular-nums">
          {overTarget ? `+${consumed - safeTarget} kcal` : `${remaining} kcal`}
        </p>
        <p className="text-xs text-[#777B73] font-mono tabular-nums">
          {Math.round((consumed / safeTarget) * 100)}% of daily target
        </p>
      </div>
    </div>
  );
}

interface MacroBarProps {
  label: string;
  value: number;
  target: number;
  unit: string;
  accent?: string;
}

export function MacroProgressBar({
  label,
  value,
  target,
  unit,
  accent = 'bg-[#34443A]',
}: MacroBarProps) {
  const safeTarget = Math.max(1, target);
  const pct = Math.min(100, Math.round((value / safeTarget) * 100));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#34443A]">{label}</span>
        <span className="font-mono tabular-nums text-[#777B73]">
          <strong className="font-semibold text-[#34443A]">{value}</strong> / {target} {unit}
        </span>
      </div>
      <div className="h-2 rounded-full bg-[#EAE6DC] overflow-hidden">
        <div
          style={{ width: `${pct}%` }}
          className={`h-full rounded-full transition-all duration-300 ${accent}`}
        />
      </div>
    </div>
  );
}

interface TargetCalibratorModalProps {
  initialTargets: UserNutritionTargets;
  onClose: () => void;
  onSaved: (targets: UserNutritionTargets) => void;
}

export function TargetCalibratorModal({
  initialTargets,
  onClose,
  onSaved,
}: TargetCalibratorModalProps) {
  const [targets, setTargets] = useState<UserNutritionTargets>(initialTargets);
  const [age, setAge] = useState(29);
  const [sex, setSex] = useState<'female' | 'male'>('female');
  const [heightCm, setHeightCm] = useState(168);
  const [weightKg, setWeightKg] = useState(68);
  const [activity, setActivity] = useState(1.45);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyMifflinEstimator = (mode: UserNutritionTargets['goalMode']) => {
    const s = sex === 'male' ? 5 : -161;
    const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + s;
    const tdee = bmr * activity;
    const calAdjust = mode === 'lose' ? -350 : mode === 'gain' ? 300 : 0;
    const dailyCalories = Math.max(1200, Math.min(4800, Math.round((tdee + calAdjust) / 10) * 10));
    const proteinGrams = Math.round(weightKg * (mode === 'gain' ? 1.7 : 1.4));
    const fatGrams = Math.round((dailyCalories * 0.28) / 9);
    const carbsGrams = Math.max(
      40,
      Math.round((dailyCalories - proteinGrams * 4 - fatGrams * 9) / 4)
    );
    const waterMl = Math.round((weightKg * 35) / 50) * 50;

    setTargets({
      dailyCalories,
      proteinGrams,
      carbsGrams,
      fatGrams,
      fibreGrams: Math.round((dailyCalories / 1000) * 14),
      waterMl: Math.max(1500, Math.min(4500, waterMl)),
      goalMode: mode,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await api.updateTargets(targets);
      onSaved(res.targets);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save targets.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-[#34443A]/45 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <form
        onSubmit={handleSave}
        className="bg-[#F7F6F0] rounded-2xl border border-[#34443A]/15 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#777B73]">
              Mifflin-St Jeor Reference & Manual Targets
            </p>
            <h2 className="font-editorial text-2xl font-medium text-[#34443A]">
              Calibrate Daily Nutrition Targets
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close target calibrator"
            onClick={onClose}
            className="p-2 rounded-lg text-[#777B73] hover:bg-[#EAE6DC] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Reference Estimator */}
        <div className="bg-[#EAE6DC]/65 rounded-xl border border-[#34443A]/10 p-4 space-y-4">
          <p className="text-xs font-semibold text-[#34443A]">
            Optional Body & Activity Estimator
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="block text-[11px] text-[#777B73] mb-1">Sex</label>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value === 'male' ? 'male' : 'female')}
                className="w-full rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-2.5 py-2 text-xs text-[#34443A]"
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#777B73] mb-1">Age (yrs)</label>
              <input
                type="number"
                min={14}
                max={95}
                value={age}
                onChange={(e) => setAge(Number(e.target.value) || 28)}
                className="w-full rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-2.5 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#777B73] mb-1">Height (cm)</label>
              <input
                type="number"
                min={120}
                max={230}
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value) || 168)}
                className="w-full rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-2.5 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#777B73] mb-1">Weight (kg)</label>
              <input
                type="number"
                min={35}
                max={240}
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value) || 68)}
                className="w-full rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-2.5 py-2 text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#777B73] mb-1">Activity</label>
              <select
                value={activity}
                onChange={(e) => setActivity(Number(e.target.value) || 1.45)}
                className="w-full rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-2 py-2 text-xs text-[#34443A]"
              >
                <option value={1.2}>Sedentary</option>
                <option value={1.375}>Light</option>
                <option value={1.55}>Moderate</option>
                <option value={1.725}>Active</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'lose', label: 'Calculate Gentle Deficit' },
                { id: 'maintain', label: 'Calculate Maintenance' },
                { id: 'gain', label: 'Calculate Muscle / Surplus' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => applyMifflinEstimator(btn.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  targets.goalMode === btn.id
                    ? 'bg-[#34443A] text-[#FFFFFF]'
                    : 'bg-[#FFFFFF] text-[#34443A] border border-[#34443A]/15 hover:bg-[#A3B18A]/25'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Direct Target Fields */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {[
            { key: 'dailyCalories' as const, label: 'Daily Energy (kcal)', min: 1000, max: 6000 },
            { key: 'proteinGrams' as const, label: 'Protein (g)', min: 25, max: 400 },
            { key: 'carbsGrams' as const, label: 'Carbohydrates (g)', min: 20, max: 800 },
            { key: 'fatGrams' as const, label: 'Total Fat (g)', min: 15, max: 300 },
            { key: 'fibreGrams' as const, label: 'Dietary Fibre (g)', min: 10, max: 100 },
            { key: 'waterMl' as const, label: 'Hydration (ml)', min: 500, max: 8000 },
          ].map((field) => (
            <div key={field.key} className="space-y-1">
              <label className="block text-xs font-medium text-[#34443A]">{field.label}</label>
              <input
                type="number"
                min={field.min}
                max={field.max}
                value={targets[field.key]}
                onChange={(e) =>
                  setTargets((prev) => ({
                    ...prev,
                    [field.key]: Number(e.target.value) || prev[field.key],
                  }))
                }
                className="w-full rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-3 py-2 text-sm font-mono tabular-nums text-[#34443A]"
              />
            </div>
          ))}
        </div>

        {error && (
          <p className="text-xs text-[#7A2721] bg-[#FFFFFF] border border-[#9E3B33]/35 p-3 rounded-lg">
            {error}
          </p>
        )}

        <p className="text-[11px] text-[#777B73] leading-relaxed">
          Reference equations provide general informational baselines only and are not clinical
          prescriptions. Adjust any number above to fit guidance from your healthcare provider.
        </p>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-[#777B73] hover:text-[#34443A] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg cursor-pointer"
          >
            {saving ? 'Saving Targets...' : 'Save Daily Targets'}
          </button>
        </div>
      </form>
    </div>
  );
}
