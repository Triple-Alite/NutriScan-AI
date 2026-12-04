import { ArrowRight, Camera, Eye, Scale, ShieldCheck } from 'lucide-react';
import { FoodImage } from '../components/FoodImage';
import type { AppRoute } from '../components/Navbar';

interface LandingPageProps {
  onNavigate: (route: AppRoute) => void;
  onStartSampleScan: (imagePath: string, note: string) => void;
}

export function LandingPage({ onNavigate, onStartSampleScan }: LandingPageProps) {
  const sampleMeals = [
    {
      title: 'Jollof Rice, Chicken & Plantain',
      meta: 'Nigerian Mixed Plate · ~620 kcal est.',
      image: '/src/assets/images/scanner_demo_jollof_1796382185239.jpg',
      note: 'Nigerian Jollof rice with roasted chicken thigh, fried plantain, and fresh tomato-cucumber salad',
    },
    {
      title: 'Egusi Soup & Pounded Yam',
      meta: 'Traditional Swallow · ~775 kcal est.',
      image: '/src/assets/images/explorer_nigerian_egusi_1796382186528.jpg',
      note: 'Egusi melon seed soup with leafy greens beside pounded yam',
    },
    {
      title: 'Fresh Tropical Fruit Platter',
      meta: 'Mango, Pawpaw, Watermelon & Banana',
      image: '/src/assets/images/explorer_tropical_fruits_1796382187246.jpg',
      note: 'Fresh sliced mango, pawpaw, watermelon wedges, and banana',
    },
  ];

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
              Scan immediately as a guest, or sign in to track meals and customize preferences.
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
                you correct any food name or serving size to recalculate your report instantly.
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
                  Adjust estimated gram weights or servings and recalculate macros live.
                </p>
              </div>
              <div className="space-y-2">
                <ShieldCheck className="w-5 h-5 text-[#34443A]" />
                <h3 className="text-sm font-semibold text-[#34443A]">Balanced Guidance</h3>
                <p className="text-xs text-[#777B73] leading-relaxed">
                  Context-aware meal observations aligned with your dietary preferences.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Try Sample Meal Scans */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#777B73]">Interactive Demonstration</p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#34443A]">
              Test the Vision Engine on Real Plates
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="text-sm font-medium text-[#34443A] hover:text-[#777B73] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Or upload your own meal →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {sampleMeals.map((meal) => (
            <div
              key={meal.title}
              className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div>
                <div className="aspect-[4/3] bg-[#EAE6DC] overflow-hidden">
                  <FoodImage
                    src={meal.image}
                    alt={meal.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 space-y-2">
                  <p className="text-xs text-[#777B73]">{meal.meta}</p>
                  <h3 className="text-base font-semibold text-[#34443A]">{meal.title}</h3>
                </div>
              </div>
              <div className="px-5 pb-5">
                <button
                  type="button"
                  onClick={() => onStartSampleScan(meal.image, meal.note)}
                  className="w-full py-2.5 px-4 text-sm font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg transition-colors cursor-pointer"
                >
                  Analyze This Meal
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
