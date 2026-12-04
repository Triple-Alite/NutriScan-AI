import type { AppRoute } from './Navbar';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-[#34443A]/10 bg-[#F7F6F0] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-[#34443A]/10">
          <div className="md:col-span-2 space-y-3">
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              className="font-editorial text-lg font-semibold text-[#34443A] cursor-pointer"
            >
              NutriScan AI
            </button>
            <p className="text-sm text-[#777B73] max-w-md leading-relaxed">
              See Your Food. Understand Your Health. Evidence-grounded food recognition, daily
              tracking, meal planning, and nutritional intelligence across African and international
              kitchens.
            </p>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold tracking-wide text-[#34443A]">Platform</h3>
            <ul className="space-y-2 text-sm text-[#777B73]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('scanner')}
                  className="hover:text-[#34443A] transition-colors cursor-pointer"
                >
                  AI Food, Label & Barcode Scanner
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('tracker')}
                  className="hover:text-[#34443A] transition-colors cursor-pointer"
                >
                  Daily Nutrition Tracker
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('assistant')}
                  className="hover:text-[#34443A] transition-colors cursor-pointer"
                >
                  AI Nutrition Assistant
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('planner')}
                  className="hover:text-[#34443A] transition-colors cursor-pointer"
                >
                  Meal Planner & Grocery List
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('reports')}
                  className="hover:text-[#34443A] transition-colors cursor-pointer"
                >
                  Weekly Nutrition Report
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('explorer')}
                  className="hover:text-[#34443A] transition-colors cursor-pointer"
                >
                  Food Explorer & Comparison
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold tracking-wide text-[#34443A]">Trust & Legal</h3>
            <ul className="space-y-2 text-sm text-[#777B73]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('privacy')}
                  className="hover:text-[#34443A] transition-colors cursor-pointer"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('terms')}
                  className="hover:text-[#34443A] transition-colors cursor-pointer"
                >
                  Terms of Service
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('settings')}
                  className="hover:text-[#34443A] transition-colors cursor-pointer"
                >
                  Account Settings
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="hover:text-[#34443A] transition-colors cursor-pointer"
                >
                  System Administration
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#777B73]">
          <p>
            © {new Date().getFullYear()} NutriScan AI. Informational nutrition guidance only — not
            medical advice.
          </p>
          <p>West African FAO/INFOODS · USDA FoodData Central · Open Food Facts</p>
        </div>
      </div>
    </footer>
  );
}
