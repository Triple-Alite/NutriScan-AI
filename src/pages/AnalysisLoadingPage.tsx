import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

interface AnalysisLoadingPageProps {
  previewUrl: string | null;
  onCancel: () => void;
}

const STAGES = [
  'Validating image clarity and dimensions',
  'Identifying individual food items and preparation cues',
  'Cross-referencing West African & USDA composition tables',
  'Synthesizing portion estimates and balanced dietary insights',
];

export function AnalysisLoadingPage({ previewUrl, onCancel }: AnalysisLoadingPageProps) {
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setStageIndex((prev) => (prev < STAGES.length - 1 ? prev + 1 : prev));
    }, 1700);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-8 py-16">
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-8 sm:p-10 space-y-8 text-center">
        {previewUrl && (
          <div className="w-36 h-28 mx-auto rounded-xl overflow-hidden border border-[#34443A]/10 bg-[#EAE6DC]">
            <img
              src={previewUrl}
              alt="Meal being analyzed"
              className="w-full h-full object-cover opacity-90"
            />
          </div>
        )}

        <div className="space-y-3">
          <div className="w-10 h-10 rounded-full bg-[#EAE6DC] flex items-center justify-center mx-auto">
            <Loader2 className="w-5 h-5 text-[#34443A] animate-spin" />
          </div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-medium text-[#34443A]">
            Analyzing Your Meal
          </h1>
          <p className="text-sm text-[#777B73]">
            Separating directly observed items, reference composition values, and uncertainties.
          </p>
        </div>

        <div className="space-y-3 text-left max-w-md mx-auto pt-2">
          {STAGES.map((stage, idx) => {
            const done = idx < stageIndex;
            const active = idx === stageIndex;
            return (
              <div
                key={stage}
                className={`flex items-center justify-between gap-4 py-2 border-b border-[#34443A]/10 text-sm ${
                  active
                    ? 'text-[#34443A] font-medium'
                    : done
                    ? 'text-[#777B73]'
                    : 'text-[#777B73]/50'
                }`}
              >
                <span>{stage}</span>
                <span className="text-xs font-mono tabular-nums">
                  {done ? 'Done' : active ? 'Active' : 'Queued'}
                </span>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="text-xs font-medium text-[#777B73] hover:text-[#34443A] underline cursor-pointer"
        >
          Cancel and return to scanner
        </button>
      </div>
    </div>
  );
}
