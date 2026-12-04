import { useEffect, useState } from 'react';
import { Camera, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { FoodImage } from '../components/FoodImage';
import type { FoodScanRecord } from '../shared/types';
import type { AppRoute } from '../components/Navbar';

interface HistoryPageProps {
  onNavigate: (route: AppRoute) => void;
  onOpenScan: (scan: FoodScanRecord) => void;
}

export function HistoryPage({ onNavigate, onOpenScan }: HistoryPageProps) {
  const { isAuthenticated } = useAuth();
  const [scans, setScans] = useState<FoodScanRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadScans = async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.listScans({
        q: query.trim() || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
      });
      setScans(res.scans);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch scan history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadScans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, fromDate, toDate]);

  if (!isAuthenticated) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-16">
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-8 sm:p-12 text-center space-y-5">
          <h1 className="font-editorial text-3xl font-medium text-[#34443A]">
            Private Scan History
          </h1>
          <p className="text-sm text-[#777B73] max-w-md mx-auto leading-relaxed">
            Sign in to access your saved nutritional reports, search past meals by ingredient or
            date, and manage retained meal photographs.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="px-5 py-2.5 text-sm font-medium text-[#34443A] bg-[#EAE6DC] rounded-lg cursor-pointer"
            >
              Scan as Guest
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleDelete = async (id: string) => {
    try {
      await api.deleteScan(id);
      setScans((prev) => prev.filter((s) => s.id !== id));
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete scan.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#777B73]">Saved Meal Archive</p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#34443A]">
            Scan History
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('scanner')}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg hover:bg-[#29362E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Camera className="w-4 h-4" />
          New Meal Scan
        </button>
      </div>

      {/* Filter Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadScans();
        }}
        className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-5">
          <label htmlFor="history-search" className="block text-xs text-[#777B73] mb-1">
            Search meal or ingredient
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-[#777B73] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="history-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Jollof, Egusi, Mango..."
              className="w-full rounded-lg border border-[#34443A]/15 pl-9 pr-3 py-2 text-sm text-[#34443A]"
            />
          </div>
        </div>
        <div className="md:col-span-3">
          <label htmlFor="from-date" className="block text-xs text-[#777B73] mb-1">
            From date
          </label>
          <input
            id="from-date"
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full rounded-lg border border-[#34443A]/15 px-3 py-2 text-sm text-[#34443A]"
          />
        </div>
        <div className="md:col-span-3">
          <label htmlFor="to-date" className="block text-xs text-[#777B73] mb-1">
            To date
          </label>
          <input
            id="to-date"
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full rounded-lg border border-[#34443A]/15 px-3 py-2 text-sm text-[#34443A]"
          />
        </div>
        <div className="md:col-span-1 flex gap-2">
          <button
            type="submit"
            className="w-full px-3 py-2 text-xs font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg hover:bg-[#29362E] cursor-pointer"
          >
            Filter
          </button>
        </div>
      </form>

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-[#FFFFFF] border border-[#9E3B33]/35 text-sm text-[#7A2721]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-64 rounded-2xl bg-[#EAE6DC]/60 animate-pulse" />
          ))}
        </div>
      ) : scans.length === 0 ? (
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-12 text-center space-y-4">
          <p className="text-base font-medium text-[#34443A]">No matching scans found</p>
          <p className="text-sm text-[#777B73]">
            {query || fromDate || toDate
              ? 'Try clearing your search or date range filters.'
              : 'Your analyzed meals will appear here automatically when signed in.'}
          </p>
          {(query || fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setFromDate('');
                setToDate('');
              }}
              className="px-4 py-2 text-xs font-medium text-[#34443A] bg-[#EAE6DC] rounded-lg cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {scans.map((scan) => (
            <div
              key={scan.id}
              className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[16/10] bg-[#EAE6DC] overflow-hidden">
                  <FoodImage
                    src={scan.imageUrl}
                    alt={scan.mealTitle}
                    className="w-full h-full object-cover"
                    fallbackLabel={scan.mealTitle}
                  />
                </div>
                <div className="p-5 space-y-2">
                  <p className="text-xs text-[#777B73]">
                    {new Date(scan.createdAt).toLocaleDateString()} · {scan.items.length} items
                  </p>
                  <h2 className="text-base font-semibold text-[#34443A]">{scan.mealTitle}</h2>
                  <p className="text-xs text-[#777B73] font-mono tabular-nums">
                    {scan.totalCalories} kcal · {scan.totalProtein}g P · {scan.totalCarbs}g C ·{' '}
                    {scan.totalFat}g F
                  </p>
                </div>
              </div>

              <div className="px-5 pb-5 pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onOpenScan(scan)}
                  className="flex-1 py-2 px-4 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg transition-colors cursor-pointer"
                >
                  Open Report
                </button>

                {confirmDeleteId === scan.id ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDelete(scan.id)}
                      className="px-3 py-2 text-xs font-medium text-[#FFFFFF] bg-[#7A2721] rounded-lg cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-2 text-xs text-[#777B73] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-label={`Delete ${scan.mealTitle}`}
                    onClick={() => setConfirmDeleteId(scan.id)}
                    className="p-2 text-[#777B73] hover:text-[#7A2721] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
