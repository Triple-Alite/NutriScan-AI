import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { WeeklyReportData } from '../shared/types';
import type { AppRoute } from '../components/Navbar';

interface WeeklyReportPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function WeeklyReportPage({ onNavigate }: WeeklyReportPageProps) {
  const { isAuthenticated } = useAuth();
  const [report, setReport] = useState<WeeklyReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReport = async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getWeeklyReport();
      setReport(res.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate weekly report.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-16">
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-8 sm:p-12 text-center space-y-5">
          <h1 className="font-editorial text-3xl font-medium text-[#34443A]">
            Weekly Nutrition Report
          </h1>
          <p className="text-sm text-[#777B73] max-w-md mx-auto">
            Sign in to view 7-day calorie trends, macronutrient distribution, and frequently
            scanned foods across your scans and meal logs.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg cursor-pointer"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  const maxDayCals = report
    ? Math.max(1000, ...report.dailySeries.map((d) => d.totalCalories))
    : 1000;

  const macroSum = report
    ? report.macroTotals.protein * 4 +
        report.macroTotals.carbohydrates * 4 +
        report.macroTotals.fat * 9 || 1
    : 1;
  const pPct = report ? Math.round(((report.macroTotals.protein * 4) / macroSum) * 100) : 0;
  const cPct = report
    ? Math.round(((report.macroTotals.carbohydrates * 4) / macroSum) * 100)
    : 0;
  const fPct = Math.max(0, 100 - pPct - cPct);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#777B73]">
            7-Day Combined Analytics · {report ? `${report.startDate} to ${report.endDate}` : 'Loading'}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#34443A]">
            Weekly Nutrition Report
          </h1>
        </div>
        <button
          type="button"
          onClick={loadReport}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#34443A] bg-[#EAE6DC] rounded-lg cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Report
        </button>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-[#FFFFFF] border border-[#9E3B33]/35 text-sm text-[#7A2721]">
          {error}
        </div>
      )}

      {loading || !report ? (
        <div className="h-64 rounded-2xl bg-[#EAE6DC]/60 animate-pulse" />
      ) : (
        <>
          {/* Weekly KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-5">
              <p className="text-xs text-[#777B73]">Total Recorded Energy</p>
              <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
                {report.totalRecordedCalories} <span className="text-xs font-sans">kcal</span>
              </p>
            </div>
            <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-5">
              <p className="text-xs text-[#777B73]">Active Day Average</p>
              <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
                {report.avgDailyCalories} <span className="text-xs font-sans">kcal/day</span>
              </p>
            </div>
            <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-5">
              <p className="text-xs text-[#777B73]">Photo Scans & Tracker Logs</p>
              <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
                {report.totalScansRecorded} / {report.totalMealsLogged}
              </p>
            </div>
            <div className="bg-[#EAE6DC]/75 rounded-xl border border-[#34443A]/10 p-5">
              <p className="text-xs text-[#777B73]">Total Fibre Recorded</p>
              <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
                {report.macroTotals.fibre} <span className="text-xs font-sans">g</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Stacked Calorie Bar Chart */}
            <div className="lg:col-span-7 bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#34443A]">
                  Daily Energy Breakdown (Scans vs. Meal Logs)
                </h2>
                <div className="flex items-center gap-4 text-xs text-[#777B73]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#34443A]" /> Photo Scans
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#A3B18A]" /> Meal Logs
                  </span>
                </div>
              </div>

              <div className="h-56 flex items-end gap-3 pt-4">
                {report.dailySeries.map((day) => {
                  const scanH = Math.round((day.scanCalories / maxDayCals) * 100);
                  const logH = Math.round((day.trackerCalories / maxDayCals) * 100);
                  return (
                    <div
                      key={day.date}
                      className="flex-1 flex flex-col items-center justify-end gap-2 h-full"
                    >
                      <span className="text-[11px] font-mono tabular-nums text-[#777B73]">
                        {day.totalCalories}
                      </span>
                      <div className="w-full max-w-[46px] h-40 bg-[#F7F6F0] rounded-t-md flex flex-col justify-end overflow-hidden border border-[#34443A]/8">
                        {logH > 0 && (
                          <div
                            style={{ height: `${logH}%` }}
                            className="w-full bg-[#A3B18A]"
                            title={`Meal logs: ${day.trackerCalories} kcal`}
                          />
                        )}
                        {scanH > 0 && (
                          <div
                            style={{ height: `${scanH}%` }}
                            className="w-full bg-[#34443A]"
                            title={`Photo scans: ${day.scanCalories} kcal`}
                          />
                        )}
                      </div>
                      <span className="text-[11px] text-[#777B73] truncate max-w-full">
                        {day.label.split(',')[0]}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Macronutrient Share & Top Foods */}
            <div className="lg:col-span-5 bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 space-y-6">
              <div className="space-y-3">
                <h2 className="text-base font-semibold text-[#34443A]">
                  Weekly Macronutrient Balance
                </h2>
                <div className="h-3 w-full rounded-full overflow-hidden bg-[#EAE6DC] flex">
                  <div style={{ width: `${pPct}%` }} className="bg-[#34443A]" />
                  <div style={{ width: `${cPct}%` }} className="bg-[#A3B18A]" />
                  <div style={{ width: `${fPct}%` }} className="bg-[#C9BFA8]" />
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums pt-1">
                  <div>
                    <p className="font-sans text-[#777B73]">Protein ({pPct}%)</p>
                    <p className="font-semibold text-[#34443A]">{report.macroTotals.protein} g</p>
                  </div>
                  <div>
                    <p className="font-sans text-[#777B73]">Carbs ({cPct}%)</p>
                    <p className="font-semibold text-[#34443A]">
                      {report.macroTotals.carbohydrates} g
                    </p>
                  </div>
                  <div>
                    <p className="font-sans text-[#777B73]">Fat ({fPct}%)</p>
                    <p className="font-semibold text-[#34443A]">{report.macroTotals.fat} g</p>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#34443A]/10 space-y-3">
                <h3 className="text-sm font-semibold text-[#34443A]">Frequently Logged Foods</h3>
                {report.topFoods.length === 0 ? (
                  <p className="text-xs text-[#777B73]">No recurring foods recorded this week.</p>
                ) : (
                  <div className="divide-y divide-[#34443A]/8">
                    {report.topFoods.slice(0, 5).map((item) => (
                      <div key={item.name} className="py-2 flex items-center justify-between text-xs">
                        <span className="font-medium text-[#34443A] truncate pr-2">{item.name}</span>
                        <span className="font-mono tabular-nums text-[#777B73] shrink-0">
                          {item.count}× · ~{item.avgCalories} kcal
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="bg-[#EAE6DC]/65 rounded-2xl border border-[#34443A]/10 p-6 space-y-2">
            <h2 className="text-sm font-semibold text-[#34443A]">Weekly Trend Observations</h2>
            <ul className="space-y-1.5 text-sm text-[#777B73]">
              {report.observations.map((obs, idx) => (
                <li key={idx}>· {obs}</li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
