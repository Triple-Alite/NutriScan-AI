import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export type AppRoute =
  | 'landing'
  | 'scanner'
  | 'loading'
  | 'results'
  | 'dashboard'
  | 'history'
  | 'explorer'
  | 'compare'
  | 'tracker'
  | 'assistant'
  | 'recommendations'
  | 'planner'
  | 'grocery'
  | 'reports'
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'profile'
  | 'settings'
  | 'admin'
  | 'privacy'
  | 'terms';

interface NavbarProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export function Navbar({ currentRoute, onNavigate }: NavbarProps) {
  const { user, isAuthenticated } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (route: AppRoute) => {
    setMobileOpen(false);
    onNavigate(route);
  };

  // Top sticky bar keeps strictly 5 concise links
  const navItems: { label: string; route: AppRoute }[] = [
    { label: 'Scanner', route: 'scanner' },
    { label: 'Tracker', route: 'tracker' },
    { label: 'Assistant', route: 'assistant' },
    { label: 'Explorer', route: 'explorer' },
    { label: 'Dashboard', route: 'dashboard' },
  ];

  // Mobile drawer surfaces all workspace destinations cleanly
  const mobileWorkspaceItems: { label: string; route: AppRoute }[] = [
    { label: 'Scanner (Photo, Label & Barcode)', route: 'scanner' },
    { label: 'Daily Nutrition Tracker', route: 'tracker' },
    { label: 'AI Nutrition Assistant', route: 'assistant' },
    { label: 'Recommendations', route: 'recommendations' },
    { label: 'Meal Planner', route: 'planner' },
    { label: 'Smart Grocery List', route: 'grocery' },
    { label: 'Weekly Nutrition Report', route: 'reports' },
    { label: 'Food Explorer', route: 'explorer' },
    { label: 'Compare Foods', route: 'compare' },
    { label: 'Dashboard', route: 'dashboard' },
    { label: 'Scan History', route: 'history' },
  ];

  const firstName = user?.fullName.split(' ')[0] || 'Account';

  return (
    <header className="sticky top-0 z-40 bg-[#F7F6F0]/95 backdrop-blur-sm border-b border-[#34443A]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleNav('landing')}
          className="font-editorial text-xl font-semibold tracking-tight text-[#34443A] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
        >
          NutriScan AI
        </button>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#777B73]"
        >
          {navItems.map((item) => {
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors cursor-pointer ${
                  active
                    ? 'text-[#34443A] border-[#34443A]'
                    : 'border-transparent hover:text-[#34443A] hover:border-[#A3B18A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="hidden md:flex items-center shrink-0">
          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => handleNav('profile')}
              className="px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg hover:bg-[#29362E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {firstName}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('login')}
              className="px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg hover:bg-[#29362E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="md:hidden p-2 rounded-lg text-[#34443A] hover:bg-[#EAE6DC] transition-colors cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#F7F6F0] border-t border-[#34443A]/10 px-4 py-4 space-y-1 max-h-[80vh] overflow-y-auto">
          {mobileWorkspaceItems.map((item) => {
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#EAE6DC] text-[#34443A]'
                    : 'text-[#777B73] hover:bg-[#EAE6DC]/60 hover:text-[#34443A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-3 border-t border-[#34443A]/10 flex flex-col gap-2">
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('profile')}
                  className="w-full px-4 py-2.5 text-sm font-medium text-center text-[#FFFFFF] bg-[#34443A] rounded-lg cursor-pointer"
                >
                  Profile & Preferences ({firstName})
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('settings')}
                  className="w-full px-4 py-2.5 text-sm font-medium text-center text-[#34443A] bg-[#EAE6DC] rounded-lg cursor-pointer"
                >
                  Settings
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleNav('login')}
                className="w-full px-4 py-2.5 text-sm font-medium text-center text-[#FFFFFF] bg-[#34443A] rounded-lg cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
