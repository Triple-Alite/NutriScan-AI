import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Calendar,
  Camera,
  Check,
  Droplets,
  Flame,
  Loader2,
  MessageSquare,
  Plus,
  ShoppingBasket,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import {
  CalorieRing,
  MacroProgressBar,
  TargetCalibratorModal,
} from '../components/NutritionProgress';
import type {
  DailyCoachBrief,
  DailyMealLog,
  FoodScanRecord,
  SavedMealTemplate,
  UserNutritionTargets,
  WeeklyReportData,
} from '../shared/types';
import type { AppRoute } from '../components/Navbar';

interface DashboardPageProps {
  onNavigate: (route: AppRoute) => void;
  onOpenScan: (scan: FoodScanRecord) => void;
}

const WORKSPACE_TOOLS: {
  route: AppRoute;
  title: string;
  desc: string;
  icon: typeof Utensils;
}[] = [
  {
    route: 'tracker',
    title: 'Daily Tracker',
    desc: 'Log meals, quick text & hydration',
    icon: Utensils,
  },
  {
    route: 'assistant',
    title: 'AI Assistant',
    desc: 'Ask context-aware nutrition questions',
    icon: MessageSquare,
  },
  {
    route: 'recommendations',
    title: 'Meal Ideas',
    desc: 'Recommendations from your ingredients',
    icon: Sparkles,
  },
  {
    route: 'planner',
    title: 'Meal Planner',
    desc: 'Build daily or 7-day Nigerian & global plans',
    icon: Calendar,
  },
  {
    route: 'grocery',
    title: 'Grocery List',
    desc: 'Manage market items from meal plans',
    icon: ShoppingBasket,
  },
  {
    route: 'reports',
    title: 'Weekly Report',
    desc: 'Charts for calories, macros & top foods',
    icon: BarChart3,
  },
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

export function DashboardPage({ onNavigate, onOpenScan }: DashboardPageProps) {
  const { user, isAuthenticated } = useAuth();
  const [scans, setScans] = useState<FoodScanRecord[]>([]);
  const [todayLogs, setTodayLogs] = useState<DailyMealLog[]>([]);
  const [savedMeals, setSavedMeals] = useState<SavedMealTemplate[]>([]);
  const [weeklyReport, setWeeklyReport] = useState<WeeklyReportData | null>(null);
  const [waterMl, setWaterMl] = useState(0);
  const [targets, setTargets] = useState<UserNutritionTargets>(DEFAULT_TARGETS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showCalibrator, setShowCalibrator] = useState(false);
  const [hydrating, setHydrating] = useState(false);

  // AI Coach Brief state
  const [coachBrief, setCoachBrief] = useState<DailyCoachBrief | null>(null);
  const [loadingBrief, setLoadingBrief] = useState(false);
  const [loggingSuggested, setLoggingSuggested] = useState(false);
  const [loggingSavedId, setLoggingSavedId] = useState<string | null>(null);

  const todayKey = new Date().toISOString().slice(0, 10);

  const loadDashboard = () => {
    if (!isAuthenticated) return;
    setLoading(true);
    Promise.all([
      api.listScans(),
      api.getTrackerLogs(todayKey),
      api.getHydrationLogs(todayKey),
      api.getTargets(),
      api.listSavedMeals(),
      api.getWeeklyReport(),
    ])
      .then(([scanRes, logRes, hydRes, targetRes, savedRes, reportRes]) => {
        setScans(scanRes.scans);
        setTodayLogs(logRes.logs);
        setWaterMl(hydRes.totalMl);
        setTargets(targetRes.targets);
        setSavedMeals(savedRes.meals);
        setWeeklyReport(reportRes.report);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load dashboard.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, todayKey]);

  if (!isAuthenticated || !user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-16">
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-8 sm:p-12 space-y-5 text-center">
          <p className="text-xs font-medium text-[#777B73]">Personalized Nutrition Overview</p>
          <h1 className="font-editorial text-3xl font-medium text-[#34443A]">
            Sign In to View Your Nutrition Dashboard
          </h1>
          <p className="text-sm text-[#777B73] max-w-lg mx-auto leading-relaxed">
            Create an account or sign in to track recorded meal estimates, calibrate daily macro
            and hydration goals, receive daily nutrition coach briefs, and view trends over time.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg hover:bg-[#29362E] transition-colors cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="px-5 py-2.5 text-sm font-medium text-[#34443A] bg-[#EAE6DC] rounded-lg hover:bg-[#A3B18A]/35 transition-colors cursor-pointer"
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="px-5 py-2.5 text-sm font-medium text-[#777B73] hover:text-[#34443A] transition-colors cursor-pointer"
            >
              Continue as Guest
            </button>
          </div>
        </div>
      </div>
    );
  }

  const todayScans = scans.filter((s) => s.createdAt.slice(0, 10) === todayKey);

  const combinedCalories =
    todayScans.reduce((sum, s) => sum + s.totalCalories, 0) +
    todayLogs.reduce((sum, l) => sum + l.calories, 0);
  const combinedProtein = Number(
    (
      todayScans.reduce((sum, s) => sum + s.totalProtein, 0) +
      todayLogs.reduce((sum, l) => sum + l.protein, 0)
    ).toFixed(1)
  );
  const combinedCarbs = Number(
    (
      todayScans.reduce((sum, s) => sum + s.totalCarbs, 0) +
      todayLogs.reduce((sum, l) => sum + l.carbohydrates, 0)
    ).toFixed(1)
  );
  const combinedFat = Number(
    (
      todayScans.reduce((sum, s) => sum + s.totalFat, 0) +
      todayLogs.reduce((sum, l) => sum + l.fat, 0)
    ).toFixed(1)
  );

  // Build 7-day trend using combined weekly report if available
  const last7Days: { label: string; dateKey: string; calories: number }[] = weeklyReport
    ? weeklyReport.dailySeries.map((d) => ({
        label: d.label.split(',')[0],
        dateKey: d.date,
        calories: d.totalCalories,
      }))
    : (() => {
        const arr: { label: string; dateKey: string; calories: number }[] = [];
        for (let i = 6; i >= 0; i--) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          const key = d.toISOString().slice(0, 10);
          const label = d.toLocaleDateString(undefined, { weekday: 'short' });
          const dayCals = scans
            .filter((s) => s.createdAt.slice(0, 10) === key)
            .reduce((sum, s) => sum + s.totalCalories, 0);
          arr.push({ label, dateKey: key, calories: dayCals });
        }
        return arr;
      })();

  const maxBarCals = Math.max(targets.dailyCalories, ...last7Days.map((d) => d.calories), 800);

  const handleQuickWater = async () => {
    if (hydrating) return;
    setHydrating(true);
    try {
      await api.addHydrationLog({ logDate: todayKey, amountMl: 250, beverage: 'Water' });
      setWaterMl((prev) => prev + 250);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log water.');
    } finally {
      setHydrating(false);
    }
  };

  const handleGenerateBrief = async () => {
    if (loadingBrief) return;
    setLoadingBrief(true);
    setError(null);
    try {
      const res = await api.getCoachBrief();
      setCoachBrief(res.brief);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate daily coach brief.');
    } finally {
      setLoadingBrief(false);
    }
  };

  const handleLogSuggestedAddition = async () => {
    if (!coachBrief || loggingSuggested) return;
    setLoggingSuggested(true);
    setError(null);
    try {
      const s = coachBrief.suggestedAddition;
      const res = await api.addTrackerLog({
        logDate: todayKey,
        mealSlot: s.mealSlot,
        foodName: s.title,
        servingAmount: 1,
        servingUnit: 'serving',
        cookingMethod: 'original',
        calories: s.calories,
        protein: s.protein,
        carbohydrates: s.carbohydrates,
        fat: s.fat,
        fibre: s.fibre,
        source: 'NutriScan Daily Coach Brief',
      });
      setTodayLogs((prev) => [...prev, res.log]);
      setNotice(`Logged "${s.title}" to today's ${s.mealSlot}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log suggested item.');
    } finally {
      setLoggingSuggested(false);
    }
  };

  const handleQuickLogSavedPlate = async (plate: SavedMealTemplate) => {
    if (loggingSavedId) return;
    setLoggingSavedId(plate.id);
    setError(null);
    setNotice(null);
    try {
      const created: DailyMealLog[] = [];
      for (const item of plate.items) {
        const res = await api.addTrackerLog({
          logDate: todayKey,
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
      setTodayLogs((prev) => [...prev, ...created]);
      setNotice(`Logged "${plate.title}" (${plate.totalCalories} kcal) to today's ${plate.mealSlot}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log saved plate.');
    } finally {
      setLoggingSavedId(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteScan(id);
      setScans((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete scan.');
    }
  };

  const waterPct = Math.min(100, Math.round((waterMl / Math.max(1, targets.waterMl)) * 100));
  const streakDays = weeklyReport?.streakDays ?? 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#777B73]">
            Personal Overview · {user.dietaryPreferences.join(', ').replaceAll('_', ' ')}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#34443A]">
            Welcome back, {user.fullName.split(' ')[0]}
          </h1>
          <p className="text-xs text-[#777B73] max-w-2xl">
            Today&apos;s summary combines saved photo scans and Daily Tracker logs against your
            calibrated personal targets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#34443A] bg-[#FFFFFF] border border-[#34443A]/10 rounded-lg font-mono tabular-nums">
            <Flame className="w-3.5 h-3.5 text-[#34443A]" />
            {streakDays} {streakDays === 1 ? 'day' : 'days'} streak
          </div>
          <button
            type="button"
            onClick={() => setShowCalibrator(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#34443A] bg-[#EAE6DC] rounded-lg hover:bg-[#A3B18A]/35 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Calibrate Goals
          </button>
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg hover:bg-[#29362E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            Quick Meal Scan
          </button>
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

      {/* Today's Progress Ring + Macro Targets + Hydration Quick Action */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-5">
            <CalorieRing consumed={combinedCalories} target={targets.dailyCalories} />
          </div>
          <div className="md:col-span-7 space-y-3">
            <MacroProgressBar
              label="Protein Today"
              value={combinedProtein}
              target={targets.proteinGrams}
              unit="g"
              accent="bg-[#34443A]"
            />
            <MacroProgressBar
              label="Carbohydrates Today"
              value={combinedCarbs}
              target={targets.carbsGrams}
              unit="g"
              accent="bg-[#A3B18A]"
            />
            <MacroProgressBar
              label="Fat Today"
              value={combinedFat}
              target={targets.fatGrams}
              unit="g"
              accent="bg-[#C9BFA8]"
            />
          </div>
        </div>

        <div className="lg:col-span-4 bg-[#EAE6DC]/65 rounded-2xl border border-[#34443A]/10 p-6 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-[#777B73]">Hydration Today</p>
              <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
                {waterMl}{' '}
                <span className="text-xs font-sans font-normal text-[#777B73]">
                  / {targets.waterMl} ml
                </span>
              </p>
            </div>
            <Droplets className="w-5 h-5 text-[#34443A]" />
          </div>

          <div className="h-2 rounded-full bg-[#FFFFFF] overflow-hidden border border-[#34443A]/10">
            <div
              style={{ width: `${waterPct}%` }}
              className="h-full bg-[#34443A] rounded-full transition-all duration-300"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleQuickWater}
              disabled={hydrating}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg transition-colors cursor-pointer"
            >
              +250 ml Water
            </button>
            <button
              type="button"
              onClick={() => onNavigate('tracker')}
              className="text-xs font-medium text-[#34443A] hover:underline cursor-pointer"
            >
              Open Full Tracker →
            </button>
          </div>
        </div>
      </div>

      {/* Today's AI Nutrition Coach Brief */}
      <section className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#777B73]">
              Personal Nutrition Coach · Live Context From Today&apos;s Intake
            </p>
            <h2 className="font-editorial text-2xl font-medium text-[#34443A]">
              {coachBrief ? coachBrief.headline : "Today's Nutrition Coach Brief"}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="px-3.5 py-2 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg transition-colors cursor-pointer"
            >
              Ask Assistant →
            </button>
            <button
              type="button"
              onClick={handleGenerateBrief}
              disabled={loadingBrief}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {loadingBrief ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Analyzing Today...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  {coachBrief ? 'Refresh Brief' : "Generate Today's Brief"}
                </>
              )}
            </button>
          </div>
        </div>

        {coachBrief ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2 border-t border-[#34443A]/10">
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl bg-[#A3B18A]/15 border border-[#A3B18A]/30 p-4 space-y-1.5">
                <p className="text-xs font-semibold text-[#34443A]">What&apos;s Working Today</p>
                <p className="text-xs text-[#34443A]/90 leading-relaxed">
                  {coachBrief.whatsWorking}
                </p>
              </div>
              <div className="rounded-xl bg-[#EAE6DC]/60 border border-[#34443A]/10 p-4 space-y-1.5">
                <p className="text-xs font-semibold text-[#34443A]">Focus for Your Next Meal</p>
                <p className="text-xs text-[#777B73] leading-relaxed">
                  {coachBrief.focusNext}
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-[#F7F6F0] border border-[#34443A]/10 p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <p className="text-[11px] font-medium text-[#777B73] capitalize">
                  Suggested {coachBrief.suggestedAddition.mealSlot} Pairing
                </p>
                <p className="text-sm font-semibold text-[#34443A]">
                  {coachBrief.suggestedAddition.title}
                </p>
                <p className="text-xs text-[#777B73] leading-relaxed">
                  {coachBrief.suggestedAddition.reason}
                </p>
                <p className="text-xs font-mono tabular-nums text-[#34443A] pt-1">
                  ~{coachBrief.suggestedAddition.calories} kcal ·{' '}
                  {coachBrief.suggestedAddition.protein}g P ·{' '}
                  {coachBrief.suggestedAddition.carbohydrates}g C ·{' '}
                  {coachBrief.suggestedAddition.fibre}g Fibre
                </p>
              </div>
              <button
                type="button"
                disabled={loggingSuggested}
                onClick={handleLogSuggestedAddition}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3.5 text-xs font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg transition-colors cursor-pointer"
              >
                {loggingSuggested ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                Log Suggested Item to Today
              </button>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#777B73] leading-relaxed">
            Click &ldquo;Generate Today&apos;s Brief&rdquo; for a tailored check-in based on your
            recorded calories, macros, hydration, and remaining daily budget.
          </p>
        )}
      </section>

      {/* Quick Log Saved Plates */}
      {savedMeals.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#34443A]">
              Quick-Log Favorite Plates ({savedMeals.length})
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('tracker')}
              className="text-xs font-medium text-[#34443A] hover:text-[#777B73] inline-flex items-center gap-1 cursor-pointer"
            >
              Manage in Tracker
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {savedMeals.slice(0, 4).map((plate) => (
              <div
                key={plate.id}
                className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <p className="text-[11px] text-[#777B73] capitalize">{plate.mealSlot}</p>
                  <p className="text-sm font-semibold text-[#34443A] truncate">{plate.title}</p>
                  <p className="text-xs font-mono tabular-nums text-[#777B73] mt-0.5">
                    {plate.totalCalories} kcal · {plate.totalProtein}g P
                  </p>
                </div>
                <button
                  type="button"
                  disabled={loggingSavedId === plate.id}
                  onClick={() => handleQuickLogSavedPlate(plate)}
                  className="w-full py-1.5 px-3 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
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

      {/* Quick Workspace Tools */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[#34443A]">Nutrition Intelligence Tools</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {WORKSPACE_TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.route}
                type="button"
                onClick={() => onNavigate(tool.route)}
                className="text-left bg-[#FFFFFF] hover:bg-[#EAE6DC]/55 rounded-xl border border-[#34443A]/10 p-4 space-y-2 transition-colors cursor-pointer"
              >
                <Icon className="w-4 h-4 text-[#34443A]" />
                <div>
                  <p className="text-xs font-semibold text-[#34443A]">{tool.title}</p>
                  <p className="text-[11px] text-[#777B73] leading-snug mt-0.5">{tool.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 7-Day Recorded Energy Chart & Recent Scans */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#34443A]">
                7-Day Recorded Energy Trend
              </h2>
              <p className="text-xs text-[#777B73]">
                Combined scans & meal logs per day (target: {targets.dailyCalories} kcal)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-[#34443A] hover:text-[#777B73] inline-flex items-center gap-1 cursor-pointer"
            >
              Full Weekly Report
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-52 flex items-end gap-3 pt-4">
            {last7Days.map((day) => {
              const heightPct = Math.max(4, Math.round((day.calories / maxBarCals) * 100));
              return (
                <div key={day.dateKey} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <span className="text-[11px] font-mono tabular-nums text-[#777B73]">
                    {day.calories > 0 ? day.calories : '0'}
                  </span>
                  <div className="w-full max-w-[44px] bg-[#EAE6DC] rounded-t-md h-36 flex items-end overflow-hidden">
                    <div
                      style={{ height: `${day.calories > 0 ? heightPct : 0}%` }}
                      className="w-full bg-[#A3B18A] rounded-t-md transition-all duration-300"
                    />
                  </div>
                  <span className="text-xs text-[#777B73]">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#34443A]">
              Recent Scans ({scans.length})
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-medium text-[#34443A] hover:text-[#777B73] inline-flex items-center gap-1 cursor-pointer"
            >
              View All
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-14 rounded-lg bg-[#EAE6DC]/60 animate-pulse" />
              ))}
            </div>
          ) : scans.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-[#777B73]">No saved meal scans yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('scanner')}
                className="px-4 py-2 text-xs font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg cursor-pointer"
              >
                Scan Your First Meal
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#34443A]/10">
              {scans.slice(0, 5).map((scan) => (
                <div key={scan.id} className="py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenScan(scan)}
                    className="text-left min-w-0 flex-1 cursor-pointer group"
                  >
                    <p className="text-sm font-medium text-[#34443A] truncate group-hover:underline">
                      {scan.mealTitle}
                    </p>
                    <p className="text-xs text-[#777B73] font-mono tabular-nums">
                      {scan.totalCalories} kcal · {scan.totalProtein}g P ·{' '}
                      {new Date(scan.createdAt).toLocaleDateString()}
                    </p>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${scan.mealTitle}`}
                    onClick={() => handleDelete(scan.id)}
                    className="p-2 text-[#777B73] hover:text-[#7A2721] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showCalibrator && (
        <TargetCalibratorModal
          initialTargets={targets}
          onClose={() => setShowCalibrator(false)}
          onSaved={(updated) => setTargets(updated)}
        />
      )}
    </div>
  );
}
