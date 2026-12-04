export function LegalPages({ mode }: { mode: 'privacy' | 'terms' }) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-12 space-y-8">
      <div className="space-y-2 border-b border-[#34443A]/10 pb-6">
        <p className="text-xs font-medium text-[#777B73]">NutriScan AI Policy Documentation</p>
        <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#34443A]">
          {mode === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
        </h1>
        <p className="text-xs text-[#777B73]">Effective Date: December 2026</p>
      </div>

      {mode === 'privacy' ? (
        <div className="space-y-6 text-sm text-[#777B73] leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[#34443A]">1. Image Processing & Retention</h2>
            <p>
              Uploaded or camera-captured meal photographs are transmitted securely to our server to
              perform food recognition via Google Gemini. Guest scan photographs are processed in
              memory and are never written to persistent storage.
            </p>
            <p>
              Authenticated users control image retention directly via Settings and on the Scanner
              screen. When image retention is disabled, only the structured nutritional report is
              stored. You may permanently delete any saved scan and its associated photograph from
              your Scan History at any time.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[#34443A]">2. Account Data & Security</h2>
            <p>
              Account passwords are salted and hashed on the server using scrypt. Authentication
              tokens are verified server-side and kept strictly in session memory rather than
              persistent browser storage. Private scan records are scoped to your authenticated user
              identifier.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[#34443A]">3. Data Sources</h2>
            <p>
              Nutritional composition matches reference the West African Food Composition Table
              (FAO/INFOODS) and USDA FoodData Central. We do not sell personal meal records to third
              parties.
            </p>
          </section>
        </div>
      ) : (
        <div className="space-y-6 text-sm text-[#777B73] leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[#34443A]">
              1. Informational Nutrition Disclaimer
            </h2>
            <p>
              NutriScan AI provides estimated calorie, macronutrient, and dietary observations for
              general wellness education only. Visual meal analysis cannot determine exact gram
              weights, hidden cooking oils, sodium, or clinical allergen traces. Nothing in this
              application constitutes medical diagnosis, treatment, or clinical dietetic advice.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[#34443A]">2. Acceptable Use</h2>
            <p>
              Users agree to upload only food, beverage, ingredient, or nutrition-label images they
              have permission to analyze, and not to attempt automated scraping or abuse of AI
              analysis endpoints.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-[#34443A]">3. Service Availability</h2>
            <p>
              AI food recognition depends on external model availability and network connectivity.
              NutriScan AI clearly indicates analytical uncertainties and never fabricates exact
              database matches where none exist.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
