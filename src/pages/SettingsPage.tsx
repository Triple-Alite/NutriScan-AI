import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { DietaryPreference, UserNutritionTargets } from '../shared/types';
import type { AppRoute } from '../components/Navbar';

interface SettingsPageProps {
  onNavigate: (route: AppRoute) => void;
}

const PREF_OPTIONS: { id: DietaryPreference; label: string }[] = [
  { id: 'balanced', label: 'Balanced Diet' },
  { id: 'high_protein', label: 'High Protein' },
  { id: 'low_sodium', label: 'Low Sodium' },
  { id: 'low_sugar', label: 'Low Sugar' },
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'gluten_free', label: 'Gluten Free' },
];

export function SettingsPage({ onNavigate }: SettingsPageProps) {
  const { user, isAuthenticated, refreshUser } = useAuth();

  const [prefs, setPrefs] = useState<DietaryPreference[]>(
    user?.dietaryPreferences || ['balanced']
  );
  const [units, setUnits] = useState<'metric' | 'imperial'>(user?.preferredUnits || 'metric');
  const [retainImages, setRetainImages] = useState<boolean>(user?.retainScanImages ?? true);
  const [weeklyDigest, setWeeklyDigest] = useState<boolean>(
    user?.notificationPreferences.weeklyDigest ?? true
  );
  const [portionTips, setPortionTips] = useState<boolean>(
    user?.notificationPreferences.portionTips ?? true
  );

  const [targets, setTargets] = useState<UserNutritionTargets>({
    dailyCalories: 2000,
    proteinGrams: 90,
    carbsGrams: 240,
    fatGrams: 65,
    fibreGrams: 28,
    waterMl: 2500,
    goalMode: 'maintain',
  });

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savingTargets, setSavingTargets] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    api
      .getTargets()
      .then((res) => setTargets(res.targets))
      .catch(() => {});
  }, [isAuthenticated]);

  if (!isAuthenticated || !user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-editorial text-3xl text-[#34443A]">Account Settings</h1>
        <p className="text-sm text-[#777B73]">
          Sign in to configure dietary preferences, daily targets, image retention privacy, and
          account password.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    setErrMsg(null);
    try {
      const res = await api.updatePreferences({
        dietaryPreferences: prefs,
        preferredUnits: units,
        retainScanImages: retainImages,
        notificationPreferences: { weeklyDigest, portionTips },
      });
      refreshUser(res.user);
      setStatusMsg('Settings and dietary preferences saved.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTargets(true);
    setStatusMsg(null);
    setErrMsg(null);
    try {
      const res = await api.updateTargets(targets);
      setTargets(res.targets);
      setStatusMsg('Daily nutrition and hydration targets updated.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to save daily targets.');
    } finally {
      setSavingTargets(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrMsg(null);
    try {
      await api.updatePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setStatusMsg('Password updated successfully.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to update password.');
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="space-y-1">
        <p className="text-xs font-medium text-[#777B73]">Personalization, Targets & Privacy</p>
        <h1 className="font-editorial text-3xl font-medium text-[#34443A]">Settings</h1>
      </div>

      {statusMsg && (
        <div role="status" className="p-3.5 rounded-xl bg-[#A3B18A]/20 text-xs text-[#34443A]">
          {statusMsg}
        </div>
      )}
      {errMsg && (
        <div role="alert" className="p-3.5 rounded-xl bg-[#FFFFFF] border border-[#9E3B33]/35 text-xs text-[#7A2721]">
          {errMsg}
        </div>
      )}

      <form
        onSubmit={handleSavePrefs}
        className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 sm:p-8 space-y-6"
      >
        <div className="space-y-3">
          <h2 className="text-base font-semibold text-[#34443A]">Dietary Preferences</h2>
          <div className="flex flex-wrap gap-2">
            {PREF_OPTIONS.map((opt) => {
              const active = prefs.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setPrefs((prev) => {
                      const next = prev.includes(opt.id)
                        ? prev.filter((x) => x !== opt.id)
                        : [...prev, opt.id];
                      return next.length > 0 ? next : ['balanced'];
                    })
                  }
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#34443A] text-[#FFFFFF]'
                      : 'bg-[#F7F6F0] text-[#777B73] border border-[#34443A]/10'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 pt-4 border-t border-[#34443A]/10">
          <label htmlFor="pref-units" className="block text-sm font-semibold text-[#34443A]">
            Preferred Measurement Units
          </label>
          <select
            id="pref-units"
            value={units}
            onChange={(e) => setUnits(e.target.value === 'imperial' ? 'imperial' : 'metric')}
            className="rounded-lg border border-[#34443A]/15 bg-[#F7F6F0] px-3.5 py-2 text-sm text-[#34443A]"
          >
            <option value="metric">Metric (grams, ml, kcal)</option>
            <option value="imperial">Imperial (ounces, fl oz, kcal)</option>
          </select>
        </div>

        <div className="space-y-3 pt-4 border-t border-[#34443A]/10">
          <h2 className="text-sm font-semibold text-[#34443A]">Privacy & Retention</h2>
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={retainImages}
              onChange={(e) => setRetainImages(e.target.checked)}
              className="mt-0.5 accent-[#34443A]"
            />
            <span className="text-xs text-[#777B73] leading-relaxed">
              Retain meal photographs in my private scan history by default. You can always delete
              individual scans at any time.
            </span>
          </label>
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={weeklyDigest}
              onChange={(e) => setWeeklyDigest(e.target.checked)}
              className="mt-0.5 accent-[#34443A]"
            />
            <span className="text-xs text-[#777B73]">Include weekly nutritional summary insights</span>
          </label>
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={portionTips}
              onChange={(e) => setPortionTips(e.target.checked)}
              className="mt-0.5 accent-[#34443A]"
            />
            <span className="text-xs text-[#777B73]">
              Show portion guidance and meal balance suggestions on scan reports
            </span>
          </label>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-xs font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Daily Nutrition & Hydration Targets */}
      <form
        onSubmit={handleSaveTargets}
        className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 sm:p-8 space-y-5"
      >
        <div>
          <h2 className="text-base font-semibold text-[#34443A]">
            Daily Nutrition & Hydration Targets
          </h2>
          <p className="text-xs text-[#777B73] mt-0.5">
            Used for progress rings on your Dashboard and Daily Tracker.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {[
            { key: 'dailyCalories' as const, label: 'Energy (kcal)', min: 1000, max: 6000 },
            { key: 'proteinGrams' as const, label: 'Protein (g)', min: 25, max: 400 },
            { key: 'carbsGrams' as const, label: 'Carbs (g)', min: 20, max: 800 },
            { key: 'fatGrams' as const, label: 'Fat (g)', min: 15, max: 300 },
            { key: 'fibreGrams' as const, label: 'Fibre (g)', min: 10, max: 100 },
            { key: 'waterMl' as const, label: 'Water (ml)', min: 500, max: 8000 },
          ].map((f) => (
            <div key={f.key} className="space-y-1">
              <label className="block text-xs text-[#777B73]">{f.label}</label>
              <input
                type="number"
                min={f.min}
                max={f.max}
                value={targets[f.key]}
                onChange={(e) =>
                  setTargets((prev) => ({
                    ...prev,
                    [f.key]: Number(e.target.value) || prev[f.key],
                  }))
                }
                className="w-full rounded-lg border border-[#34443A]/15 bg-[#F7F6F0] px-3 py-2 text-sm font-mono tabular-nums text-[#34443A]"
              />
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingTargets}
            className="px-5 py-2.5 text-xs font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg cursor-pointer"
          >
            {savingTargets ? 'Saving...' : 'Save Daily Targets'}
          </button>
        </div>
      </form>

      {/* Password Update */}
      <form
        onSubmit={handlePasswordChange}
        className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 sm:p-8 space-y-4"
      >
        <h2 className="text-base font-semibold text-[#34443A]">Update Password</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label htmlFor="curr-pass" className="block text-xs text-[#777B73]">
              Current Password
            </label>
            <input
              id="curr-pass"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-[#34443A]/15 px-3.5 py-2 text-sm text-[#34443A]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="new-pass" className="block text-xs text-[#777B73]">
              New Password (8+ chars)
            </label>
            <input
              id="new-pass"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-[#34443A]/15 px-3.5 py-2 text-sm text-[#34443A]"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="px-5 py-2 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg cursor-pointer"
          >
            Change Password
          </button>
        </div>
      </form>
    </div>
  );
}
