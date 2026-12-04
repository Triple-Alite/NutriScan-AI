import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Calendar,
  Camera,
  MessageSquare,
  ShoppingBasket,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { FoodScanRecord } from '../shared/types';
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
    desc: 'Log breakfast, lunch, dinner & snacks',
    icon: Utensils,
  },
  {
    route: 'assistant',
    title: 'AI Assistant',
    desc: 'Ask evidence-based nutrition questions',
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

export function DashboardPage({ onNavigate, onOpenScan }: DashboardPageProps) {
  const { user, isAuthenticated } = useAuth();
  const [scans, setScans] = useState<FoodScanRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    setLoading(true);
    api
      .listScans()
      .then((res) => setScans(res.scans))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load dashboard.'))
      .finally(() => setLoading(false));
  }, [isAuthenticated]);

  if (!isAuthenticated || !user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-16">
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-8 sm:p-12 space-y-5 text-center">
          <p className="text-xs font-medium text-[#777B73]">Personalized Nutrition Overview</p>
          <h1 className="font-editorial text-3xl font-medium text-[#34443A]">
            Sign In to View Your Nutrition Dashboard
          </h1>
          <p className="text-sm text-[#777B73] max-w-lg mx-auto leading-relaxed">
            Create an account or sign in to track recorded meal estimates, build daily and weekly
            meal plans, and view macronutrient trends over time. You can still scan meals freely as
            a guest.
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

  const todayKey = new Date().toISOString().slice(0, 10);
  const todayScans = scans.filter((s) => s.createdAt.slice(0, 10) === todayKey);

  const todayCalories = todayScans.reduce((sum, s) => sum + s.totalCalories, 0);
  const todayProtein = Number(
    todayScans.reduce((sum, s) => sum + s.totalProtein, 0).toFixed(1)
  );
  const todayCarbs = Number(todayScans.reduce((sum, s) => sum + s.totalCarbs, 0).toFixed(1));
  const todayFat = Number(todayScans.reduce((sum, s) => sum + s.totalFat, 0).toFixed(1));

  // Build 7-day trend
  const last7Days: { label: string; dateKey: string; calories: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString(undefined, { weekday: 'short' });
    const dayCals = scans
      .filter((s) => s.createdAt.slice(0, 10) === key)
      .reduce((sum, s) => sum + s.totalCalories, 0);
    last7Days.push({ label, dateKey: key, calories: dayCals });
  }
  const maxBarCals = Math.max(800, ...last7Days.map((d) => d.calories));

  const handleDelete = async (id: string) => {
    try {
      await api.deleteScan(id);
      setScans((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete scan.');
    }
  };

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
            Summaries reflect only meals you have scanned and recorded — they do not assume a
            complete daily food diary unless every meal and beverage has been logged.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('scanner')}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg hover:bg-[#29362E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Camera className="w-4 h-4" />
          Quick Meal Scan
        </button>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-[#FFFFFF] border border-[#9E3B33]/35 text-sm text-[#7A2721]">
          {error}
        </div>
      )}

      {/* Daily Recorded KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-5">
          <p className="text-xs text-[#777B73]">Scanned Today</p>
          <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
            {todayCalories} <span className="text-xs font-sans text-[#777B73]">kcal</span>
          </p>
        </div>
        <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-5">
          <p className="text-xs text-[#777B73]">Protein Today</p>
          <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
            {todayProtein} <span className="text-xs font-sans text-[#777B73]">g</span>
          </p>
        </div>
        <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-5">
          <p className="text-xs text-[#777B73]">Carbohydrates Today</p>
          <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
            {todayCarbs} <span className="text-xs font-sans text-[#777B73]">g</span>
          </p>
        </div>
        <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-5">
          <p className="text-xs text-[#777B73]">Fat Today</p>
          <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
            {todayFat} <span className="text-xs font-sans text-[#777B73]">g</span>
          </p>
        </div>
        <div className="bg-[#EAE6DC]/75 rounded-xl border border-[#34443A]/10 p-5 col-span-2 lg:col-span-1">
          <p className="text-xs text-[#777B73]">Total Saved Scans</p>
          <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
            {scans.length}
          </p>
        </div>
      </div>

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
                7-Day Recorded Scan Trend
              </h2>
              <p className="text-xs text-[#777B73]">Estimated kcal from saved scans per day</p>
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
            <h2 className="text-base font-semibold text-[#34443A]">Recent Scans</h2>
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
    </div>
  );
}
