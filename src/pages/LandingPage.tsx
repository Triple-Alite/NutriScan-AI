import { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BotMessageSquare,
  CalendarDays,
  Camera,
  CheckCircle2,
  Droplets,
  Eye,
  Scale,
  ShieldCheck,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { FoodImage } from '../components/FoodImage';
import type { AppRoute } from '../components/Navbar';

interface LandingPageProps {
  onNavigate: (route: AppRoute) => void;
  onStartSampleScan: (imagePath: string, note: string) => void;
}

interface SampleMealSpec {
  id: string;
  title: string;
  origin: string;
  meta: string;
  image: string;
  note: string;
  totals: {
    kcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  };
  components: Array<{
    name: string;
    portion: string;
    kcal: number;
    source: string;
  }>;
  observed: string;
  inferred: string;
}

const SAMPLE_MEALS: SampleMealSpec[] = [
  {
    id: 'jollof',
    title: 'Jollof Rice, Chicken & Plantain',
    origin: 'Nigerian Mixed Plate',
    meta: 'Nigerian Mixed Plate · ~620 kcal est.',
    image: '/src/assets/images/scanner_demo_jollof_1796382185239.jpg',
    note: 'Nigerian Jollof rice with roasted chicken thigh, fried plantain, and fresh tomato-cucumber salad',
    totals: { kcal: 620, proteinG: 31, carbsG: 72, fatG: 22, fiberG: 6.4 },
    components: [
      { name: 'Smoky Party Jollof Rice', portion: '210g cooked', kcal: 295, source: 'FAO West Africa' },
      { name: 'Roasted Spiced Chicken Thigh', portion: '115g', kcal: 205, source: 'USDA FDC' },
      { name: 'Fried Ripe Plantain (Dodo)', portion: '65g', kcal: 105, source: 'FAO West Africa' },
      { name: 'Fresh Cucumber & Tomato Slaw', portion: '55g', kcal: 15, source: 'USDA FDC' },
    ],
    observed: 'Long-grain tomato-coated rice, roasted chicken skin, caramelized plantain slices, raw cucumber.',
    inferred: 'Cooking oil absorbed in jollof stew base and plantain frying; seasoning sodium levels.',
  },
  {
    id: 'egusi',
    title: 'Egusi Soup & Pounded Yam',
    origin: 'Traditional Swallow',
    meta: 'Traditional Swallow · ~775 kcal est.',
    image: '/src/assets/images/explorer_nigerian_egusi_1796382186528.jpg',
    note: 'Egusi melon seed soup with leafy greens beside pounded yam',
    totals: { kcal: 775, proteinG: 27, carbsG: 86, fatG: 36, fiberG: 8.2 },
    components: [
      { name: 'Pounded Yam (Iyan)', portion: '280g swallow', kcal: 330, source: 'FAO West Africa' },
      { name: 'Egusi Melon Seed Soup with Ugu Greens', portion: '220g ladle', kcal: 355, source: 'FAO West Africa' },
      { name: 'Braised Lean Beef Cuts', portion: '55g', kcal: 90, source: 'USDA FDC' },
    ],
    observed: 'Smooth pounded yam mound, speckled melon seed soup, chopped dark leafy greens.',
    inferred: 'Red palm oil content in the soup emulsion and stock seasoning cube sodium.',
  },
  {
    id: 'fruits',
    title: 'Fresh Tropical Fruit Platter',
    origin: 'Whole Produce',
    meta: 'Mango, Pawpaw, Watermelon & Banana',
    image: '/src/assets/images/explorer_tropical_fruits_1796382187246.jpg',
    note: 'Fresh sliced mango, pawpaw, watermelon wedges, and banana',
    totals: { kcal: 235, proteinG: 3, carbsG: 58, fatG: 1, fiberG: 7.5 },
    components: [
      { name: 'Ripe Mango Slices', portion: '110g', kcal: 66, source: 'FAO West Africa' },
      { name: 'Fresh Pawpaw (Papaya)', portion: '110g', kcal: 47, source: 'FAO West Africa' },
      { name: 'Watermelon Wedges', portion: '140g', kcal: 42, source: 'USDA FDC' },
      { name: 'Sweet Banana', portion: '90g', kcal: 80, source: 'USDA FDC' },
    ],
    observed: 'Uncooked sliced tropical fruits with no added glazes, syrups, or oils.',
    inferred: 'Natural ripeness sugar variance; minimal unmeasured preparation variables.',
  },
];

const WORKSPACE_CAPABILITIES: Array<{
  route: AppRoute;
  title: string;
  subtitle: string;
  description: string;
  icon: typeof Camera;
}> = [
  {
    route: 'scanner',
    title: 'AI Vision, Label & Barcode Scanner',
    subtitle: 'Meal Photos · Nutrition Labels · Barcodes',
    description:
      'Detect multi-item plates, read packaged nutrition facts panels, or look up product barcodes in one unified intake.',
    icon: Camera,
  },
  {
    route: 'tracker',
    title: 'Daily Nutrition & Hydration Tracker',
    subtitle: 'Calorie Rings · Macros · Water & Zobo Logs',
    description:
      'Log breakfast, lunch, dinner, snacks, and daily hydration against calibrated calorie and macronutrient targets.',
    icon: Droplets,
  },
  {
    route: 'explorer',
    title: 'Food Explorer & Plate Composer',
    subtitle: 'West African & USDA Reference Database',
    description:
      'Search regional dishes, switch cooking methods, compose multi-food plates live, and log directly to your day.',
    icon: Utensils,
  },
  {
    route: 'assistant',
    title: 'AI Nutrition Assistant',
    subtitle: 'Context-Aware Meal & Ingredient Q&A',
    description:
      'Ask evidence-grounded questions about portion swaps, Nigerian staples, glycemic balance, and dietary preferences.',
    icon: BotMessageSquare,
  },
  {
    route: 'planner',
    title: 'Meal Planner & Smart Grocery List',
    subtitle: 'Weekly Plans · Automated Ingredient Lists',
    description:
      'Generate structured daily or 7-day meal plans matched to your calorie budget and convert them into aisle-sorted checklists.',
    icon: CalendarDays,
  },
  {
    route: 'reports',
    title: 'Weekly Nutrition & Hydration Reports',
    subtitle: '7-Day Trends · Target Tracking · CSV & Print',
    description:
      'Review calorie consistency, macro splits, water intake trends, and export clean reports for personal or clinician review.',
    icon: BarChart3,
  },
];

export function LandingPage({ onNavigate, onStartSampleScan }: LandingPageProps) {
  const [selectedSampleId, setSelectedSampleId] = useState<string>(SAMPLE_MEALS[0].id);
  const activeSample = SAMPLE_MEALS.find((m) => m.id === selectedSampleId) || SAMPLE_MEALS[0];

  return (
    <div className="space-y-24 pb-12">
      {/* 1. Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-10 lg:pt-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium text-[#777B73]">
              Nutrition Intelligence · Prepared Meals, Produce & Packaged Labels
            </p>
            <h1 className="font-editorial text-[clamp(2.25rem,4vw,3.75rem)] font-medium leading-[1.08] tracking-tight text-[#34443A]">
              See Your Food. Understand Your Health.
            </h1>
            <p className="text-base sm:text-lg text-[#777B73] max-w-xl leading-relaxed">
              Photograph or upload any meal, fruit, vegetable, or dish to identify individual food
              components, review transparent nutritional estimates, and receive calm, practical
              dietary observations.
            </p>
            <div className="flex flex-wrap items-center gap-5 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('scanner')}
                className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg hover:bg-[#29362E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                Open Food Scanner
              </button>
              <button
                type="button"
                onClick={() => onNavigate('explorer')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#34443A] hover:text-[#777B73] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Food Database
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-[#34443A]/10 bg-[#EAE6DC]">
              <FoodImage
                src="/src/assets/images/hero_nutriscan_meal_1796382186157.jpg"
                alt="Balanced plate of smoky jollof rice, grilled herb salmon, roasted plantain, and steamed greens"
                className="w-full h-full object-cover"
                fallbackLabel="Balanced Meal Recognition"
              />
            </div>
          </div>
        </div>

        {/* Full-width 4-column capability strip below hero */}
        <div className="mt-14 pt-10 border-t border-[#34443A]/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#777B73]">01. Multi-Item Vision</p>
            <p className="text-base font-semibold text-[#34443A]">
              Independent Component Detection
            </p>
            <p className="text-sm text-[#777B73] leading-relaxed">
              Separates rice, proteins, soups, sides, and raw produce on a single plate.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#777B73]">02. Honest Precision</p>
            <p className="text-base font-semibold text-[#34443A]">
              Observed vs. Estimated Clarity
            </p>
            <p className="text-sm text-[#777B73] leading-relaxed">
              Distinguishes visible ingredients from inferred cooking oils and hidden sodium.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#777B73]">03. Cultural Breadth</p>
            <p className="text-base font-semibold text-[#34443A]">
              Nigerian, African & Global Foods
            </p>
            <p className="text-sm text-[#777B73] leading-relaxed">
              Grounded in West African FAO/INFOODS and USDA FoodData Central references.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#777B73]">04. Guest & Account Ready</p>
            <p className="text-base font-semibold text-[#34443A]">
              Instant Scan or Saved History
            </p>
            <p className="text-sm text-[#777B73] leading-relaxed">
              Scan immediately as a guest, or sign in to track meals, water, and targets.
            </p>
          </div>
        </div>
      </section>

      {/* 2. Methodology & Transparency Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="bg-[#EAE6DC]/65 rounded-2xl border border-[#34443A]/10 p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5">
            <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#34443A]/10 bg-[#FFFFFF]">
              <FoodImage
                src="/src/assets/images/about_wellness_bowl_1796382187011.jpg"
                alt="Moi moi steamed bean pudding with avocado, roasted plantain, and fresh leafy salad"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#777B73]">Scientific Humility</p>
              <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#34443A]">
                Built for Real Kitchens, Without Overclaiming Precision
              </h2>
              <p className="text-sm sm:text-base text-[#777B73] leading-relaxed">
                A photograph cannot weigh hidden cooking oil or salt on a scale. NutriScan AI
                explicitly separates what the camera sees from what reference tables provide—and lets
                you adjust gram sizes, cooking methods, or food matches to recalculate instantly.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-2">
              <div className="space-y-2">
                <Eye className="w-5 h-5 text-[#34443A]" />
                <h3 className="text-sm font-semibold text-[#34443A]">Directly Observed</h3>
                <p className="text-xs text-[#777B73] leading-relaxed">
                  Visible textures, char marks, grains, leafy greens, and label text.
                </p>
              </div>
              <div className="space-y-2">
                <Scale className="w-5 h-5 text-[#34443A]" />
                <h3 className="text-sm font-semibold text-[#34443A]">Editable Portions</h3>
                <p className="text-xs text-[#777B73] leading-relaxed">
                  Adjust gram weights or cooking methods and recalculate macros live.
                </p>
              </div>
              <div className="space-y-2">
                <ShieldCheck className="w-5 h-5 text-[#34443A]" />
                <h3 className="text-sm font-semibold text-[#34443A]">Balanced Guidance</h3>
                <p className="text-xs text-[#777B73] leading-relaxed">
                  Context-aware meal observations and kitchen swaps aligned with your goals.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Interactive Sample Plate Inspector + Live Vision Cards */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#777B73]">Interactive Plate Inspector</p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#34443A]">
              Inspect Component Breakdowns Before You Scan
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="text-sm font-medium text-[#34443A] hover:text-[#777B73] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Upload your own photo →
          </button>
        </div>

        {/* Plate Selector Switcher + Live Inspection Panel */}
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-3 border-b border-[#34443A]/10 bg-[#EAE6DC]/35">
            {SAMPLE_MEALS.map((meal) => {
              const isSelected = meal.id === activeSample.id;
              return (
                <button
                  key={meal.id}
                  type="button"
                  onClick={() => setSelectedSampleId(meal.id)}
                  className={`text-left px-5 py-4 transition-colors cursor-pointer border-b-2 md:border-b-0 md:border-r last:border-r-0 border-[#34443A]/10 ${
                    isSelected
                      ? 'bg-[#FFFFFF] text-[#34443A]'
                      : 'text-[#777B73] hover:bg-[#FFFFFF]/60 hover:text-[#34443A]'
                  }`}
                >
                  <p className="text-[11px] font-medium text-[#777B73]">{meal.origin}</p>
                  <p className="text-sm font-semibold text-[#34443A] mt-0.5">{meal.title}</p>
                  <p className="text-xs font-mono tabular-nums text-[#777B73] mt-1">
                    {meal.totals.kcal} kcal · {meal.components.length} items detected
                  </p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 sm:p-8 items-start">
            {/* Image + Quick Actions */}
            <div className="lg:col-span-5 space-y-4">
              <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#EAE6DC] border border-[#34443A]/10">
                <FoodImage
                  src={activeSample.image}
                  alt={activeSample.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onStartSampleScan(activeSample.image, activeSample.note)}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4" />
                  Run Live AI Scan
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('explorer')}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-sm font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  Build in Plate Composer
                </button>
              </div>
            </div>

            {/* Structured Nutrient & Component Breakdown */}
            <div className="lg:col-span-7 space-y-6">
              <div className="flex flex-wrap items-baseline justify-between gap-4 pb-4 border-b border-[#34443A]/10">
                <div>
                  <p className="text-xs font-medium text-[#777B73]">{activeSample.origin}</p>
                  <h3 className="font-editorial text-2xl font-medium text-[#34443A] mt-0.5">
                    {activeSample.title}
                  </h3>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-mono font-semibold tabular-nums text-[#34443A]">
                    {activeSample.totals.kcal} kcal
                  </p>
                  <p className="text-xs text-[#777B73]">Reference plate estimate</p>
                </div>
              </div>

              {/* 4 Macro Metrics */}
              <div className="grid grid-cols-4 gap-3">
                <div className="bg-[#F7F6F0] rounded-lg p-3 border border-[#34443A]/8">
                  <p className="text-[11px] text-[#777B73]">Protein</p>
                  <p className="text-base font-mono font-semibold tabular-nums text-[#34443A] mt-0.5">
                    {activeSample.totals.proteinG}g
                  </p>
                </div>
                <div className="bg-[#F7F6F0] rounded-lg p-3 border border-[#34443A]/8">
                  <p className="text-[11px] text-[#777B73]">Carbs</p>
                  <p className="text-base font-mono font-semibold tabular-nums text-[#34443A] mt-0.5">
                    {activeSample.totals.carbsG}g
                  </p>
                </div>
                <div className="bg-[#F7F6F0] rounded-lg p-3 border border-[#34443A]/8">
                  <p className="text-[11px] text-[#777B73]">Fat</p>
                  <p className="text-base font-mono font-semibold tabular-nums text-[#34443A] mt-0.5">
                    {activeSample.totals.fatG}g
                  </p>
                </div>
                <div className="bg-[#F7F6F0] rounded-lg p-3 border border-[#34443A]/8">
                  <p className="text-[11px] text-[#777B73]">Fibre</p>
                  <p className="text-base font-mono font-semibold tabular-nums text-[#34443A] mt-0.5">
                    {activeSample.totals.fiberG}g
                  </p>
                </div>
              </div>

              {/* Detected Components Table */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#777B73]">
                  Decomposed Plate Components
                </p>
                <div className="divide-y divide-[#34443A]/10 border border-[#34443A]/10 rounded-xl bg-[#F7F6F0]/50">
                  {activeSample.components.map((item) => (
                    <div
                      key={item.name}
                      className="px-4 py-2.5 flex items-center justify-between gap-4 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#34443A] truncate">{item.name}</p>
                        <p className="text-xs text-[#777B73]">
                          {item.portion} · {item.source}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-medium tabular-nums text-[#34443A] shrink-0">
                        {item.kcal} kcal
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Directly Observed vs Inferred */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="rounded-xl bg-[#A3B18A]/15 border border-[#A3B18A]/30 p-3.5 space-y-1">
                  <p className="text-xs font-semibold text-[#34443A] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#34443A]" />
                    Directly Observed
                  </p>
                  <p className="text-xs text-[#34443A]/85 leading-relaxed">
                    {activeSample.observed}
                  </p>
                </div>
                <div className="rounded-xl bg-[#EAE6DC]/60 border border-[#34443A]/10 p-3.5 space-y-1">
                  <p className="text-xs font-semibold text-[#34443A]">
                    Inferred Preparation Variables
                  </p>
                  <p className="text-xs text-[#777B73] leading-relaxed">
                    {activeSample.inferred}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Complete Nutrition Platform Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-[#777B73]">Complete Platform</p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#34443A]">
              One Calm Workspace for Scanning, Planning & Daily Habits
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('recommendations')}
            className="text-sm font-medium text-[#34443A] hover:text-[#777B73] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Explore Meal Recommendations →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {WORKSPACE_CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <button
                key={cap.route}
                type="button"
                onClick={() => onNavigate(cap.route)}
                className="text-left bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-6 flex flex-col justify-between gap-5 hover:border-[#34443A]/30 hover:-translate-y-0.5 transition-all cursor-pointer group"
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-lg bg-[#EAE6DC]/80 flex items-center justify-center text-[#34443A]">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-[11px] font-medium text-[#777B73]">{cap.subtitle}</p>
                    <h3 className="text-base font-semibold text-[#34443A]">{cap.title}</h3>
                  </div>
                  <p className="text-sm text-[#777B73] leading-relaxed">{cap.description}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#34443A] group-hover:gap-2.5 transition-all">
                  Open tool
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
