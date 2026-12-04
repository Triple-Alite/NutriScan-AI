import { useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar, type AppRoute } from './components/Navbar';
import { Footer } from './components/Footer';
import { LandingPage } from './pages/LandingPage';
import { ScannerPage } from './pages/ScannerPage';
import { AnalysisLoadingPage } from './pages/AnalysisLoadingPage';
import { ResultsPage } from './pages/ResultsPage';
import { DashboardPage } from './pages/DashboardPage';
import { HistoryPage } from './pages/HistoryPage';
import { ExplorerPage } from './pages/ExplorerPage';
import { ComparePage } from './pages/ComparePage';
import { TrackerPage } from './pages/TrackerPage';
import { AssistantPage } from './pages/AssistantPage';
import { RecommendationsPage } from './pages/RecommendationsPage';
import { MealPlannerPage } from './pages/MealPlannerPage';
import { GroceryListPage } from './pages/GroceryListPage';
import { WeeklyReportPage } from './pages/WeeklyReportPage';
import { AuthPages } from './pages/AuthPages';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { AdminPage } from './pages/AdminPage';
import { LegalPages } from './pages/LegalPages';
import { api } from './lib/api';
import type {
  AnalyzedFoodItem,
  DietaryPreference,
  FoodScanRecord,
  NutritionCatalogFood,
} from './shared/types';

const VALID_ROUTES = new Set<AppRoute>([
  'landing',
  'scanner',
  'loading',
  'results',
  'dashboard',
  'history',
  'explorer',
  'compare',
  'tracker',
  'assistant',
  'recommendations',
  'planner',
  'grocery',
  'reports',
  'login',
  'register',
  'forgot-password',
  'profile',
  'settings',
  'admin',
  'privacy',
  'terms',
]);

const WORKSPACE_ROUTES = new Set<AppRoute>([
  'scanner',
  'results',
  'dashboard',
  'history',
  'explorer',
  'compare',
  'tracker',
  'assistant',
  'recommendations',
  'planner',
  'grocery',
  'reports',
]);

const SUB_NAV_ITEMS: { label: string; route: AppRoute }[] = [
  { label: 'Scanner', route: 'scanner' },
  { label: 'Daily Tracker', route: 'tracker' },
  { label: 'AI Assistant', route: 'assistant' },
  { label: 'Recommendations', route: 'recommendations' },
  { label: 'Meal Planner', route: 'planner' },
  { label: 'Grocery List', route: 'grocery' },
  { label: 'Weekly Report', route: 'reports' },
  { label: 'Food Explorer', route: 'explorer' },
  { label: 'Compare Foods', route: 'compare' },
  { label: 'Scan History', route: 'history' },
];

function parseHashRoute(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '') as AppRoute;
  return VALID_ROUTES.has(hash) ? hash : 'landing';
}

function NutriScanAppShell() {
  const { user, guestPreferences } = useAuth();
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute());
  const [activeScan, setActiveScan] = useState<FoodScanRecord | null>(null);
  const [pendingPreview, setPendingPreview] = useState<string | null>(null);
  const [scannerInitialImage, setScannerInitialImage] = useState<string | null>(null);
  const [scannerInitialNote, setScannerInitialNote] = useState<string>('');
  const [scanError, setScanError] = useState<string | null>(null);
  const [recalcError, setRecalcError] = useState<string | null>(null);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [compareFood, setCompareFood] = useState<NutritionCatalogFood | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  const cancelAnalysisRef = useRef(false);

  const navigate = (next: AppRoute) => {
    setRoute(next);
    const targetHash = next === 'landing' ? '#/' : `#/${next}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
    };
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);

    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleSubmitScan = async (payload: {
    imageDataUrl: string;
    retainImage: boolean;
    dietaryPreferences: DietaryPreference[];
    mealNote?: string;
  }) => {
    cancelAnalysisRef.current = false;
    setScanError(null);
    setRecalcError(null);
    setPendingPreview(payload.imageDataUrl);
    navigate('loading');

    try {
      const result = await api.analyzeImage(payload);
      if (cancelAnalysisRef.current) return;
      setActiveScan(result);
      navigate('results');
    } catch (err) {
      if (cancelAnalysisRef.current) return;
      setScanError(
        err instanceof Error
          ? err.message
          : 'Unable to analyze this image right now. Please try another photograph.'
      );
      setScannerInitialImage(payload.imageDataUrl);
      navigate('scanner');
    }
  };

  const handleStartSampleScan = async (imagePath: string, note: string) => {
    try {
      const resp = await fetch(imagePath);
      const blob = await resp.blob();
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setScannerInitialImage(reader.result);
          setScannerInitialNote(note);
          navigate('scanner');
        }
      };
      reader.readAsDataURL(blob);
    } catch {
      navigate('scanner');
    }
  };

  const handleRecalculate = async (updatedItems: AnalyzedFoodItem[]) => {
    if (!activeScan) return;
    setIsRecalculating(true);
    setRecalcError(null);
    try {
      const prefs = user?.dietaryPreferences ?? guestPreferences;
      const updated = await api.reanalyzeScan({
        scanId: activeScan.id,
        items: updatedItems,
        dietaryPreferences: prefs,
      });
      setActiveScan({
        ...updated,
        imageUrl: updated.imageUrl ?? activeScan.imageUrl,
      });
    } catch (err) {
      setRecalcError(
        err instanceof Error ? err.message : 'Unable to recalculate nutritional values.'
      );
    } finally {
      setIsRecalculating(false);
    }
  };

  const handleOpenSavedScan = (scan: FoodScanRecord) => {
    setActiveScan(scan);
    setRecalcError(null);
    navigate('results');
  };

  const handleAddToCompare = (food: NutritionCatalogFood) => {
    setCompareFood(food);
    navigate('compare');
  };

  const renderPage = () => {
    switch (route) {
      case 'landing':
        return (
          <LandingPage
            onNavigate={navigate}
            onStartSampleScan={handleStartSampleScan}
          />
        );
      case 'scanner':
        return (
          <ScannerPage
            initialImage={scannerInitialImage}
            initialNote={scannerInitialNote}
            errorMessage={scanError}
            onClearError={() => setScanError(null)}
            onSubmitScan={handleSubmitScan}
          />
        );
      case 'loading':
        return (
          <AnalysisLoadingPage
            previewUrl={pendingPreview}
            onCancel={() => {
              cancelAnalysisRef.current = true;
              navigate('scanner');
            }}
          />
        );
      case 'results':
        if (!activeScan) {
          return (
            <ScannerPage
              errorMessage={null}
              onClearError={() => setScanError(null)}
              onSubmitScan={handleSubmitScan}
            />
          );
        }
        return (
          <ResultsPage
            scan={activeScan}
            isRecalculating={isRecalculating}
            recalcError={recalcError}
            onRecalculate={handleRecalculate}
            onNavigate={navigate}
          />
        );
      case 'dashboard':
        return <DashboardPage onNavigate={navigate} onOpenScan={handleOpenSavedScan} />;
      case 'history':
        return <HistoryPage onNavigate={navigate} onOpenScan={handleOpenSavedScan} />;
      case 'explorer':
        return <ExplorerPage onAddToCompare={handleAddToCompare} onNavigate={navigate} />;
      case 'compare':
        return <ComparePage initialFoodA={compareFood} />;
      case 'tracker':
        return <TrackerPage onNavigate={navigate} />;
      case 'assistant':
        return <AssistantPage />;
      case 'recommendations':
        return <RecommendationsPage onNavigate={navigate} />;
      case 'planner':
        return <MealPlannerPage onNavigate={navigate} />;
      case 'grocery':
        return <GroceryListPage onNavigate={navigate} />;
      case 'reports':
        return <WeeklyReportPage onNavigate={navigate} />;
      case 'login':
      case 'register':
      case 'forgot-password':
        return <AuthPages mode={route} onNavigate={navigate} />;
      case 'profile':
        return <ProfilePage onNavigate={navigate} />;
      case 'settings':
        return <SettingsPage onNavigate={navigate} />;
      case 'admin':
        return <AdminPage />;
      case 'privacy':
      case 'terms':
        return <LegalPages mode={route} />;
      default:
        return (
          <LandingPage
            onNavigate={navigate}
            onStartSampleScan={handleStartSampleScan}
          />
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6F0] text-[#34443A]">
      {isOffline && (
        <div
          role="status"
          className="bg-[#34443A] text-[#F7F6F0] text-xs text-center py-2 px-4"
        >
          You are currently offline. Reconnect to analyze meal images or sync scan history.
        </div>
      )}
      <Navbar currentRoute={route} onNavigate={navigate} />
      {WORKSPACE_ROUTES.has(route) && (
        <div className="bg-[#EAE6DC]/55 border-b border-[#34443A]/10">
          <nav
            aria-label="Workspace tools"
            className="max-w-7xl mx-auto px-4 sm:px-8 py-2.5 flex items-center gap-2 overflow-x-auto"
          >
            {SUB_NAV_ITEMS.map((item) => {
              const active = route === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => navigate(item.route)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#34443A] text-[#FFFFFF]'
                      : 'text-[#777B73] hover:text-[#34443A] hover:bg-[#FFFFFF]/80'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      )}
      <main className="flex-1">{renderPage()}</main>
      <Footer onNavigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NutriScanAppShell />
    </AuthProvider>
  );
}
