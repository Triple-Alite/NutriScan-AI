import { useState } from 'react';
import { Utensils } from 'lucide-react';

interface FoodImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function FoodImage({ src, alt, className = '', fallbackLabel }: FoodImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EAE6DC] via-[#F7F6F0] to-[#A3B18A]/25 text-[#34443A]/70 p-6 ${className}`}
      >
        <div className="w-12 h-12 rounded-full bg-[#FFFFFF]/80 border border-[#34443A]/10 flex items-center justify-center mb-3">
          <Utensils className="w-5 h-5 text-[#34443A]/70" />
        </div>
        <span className="text-xs font-medium text-[#777B73] text-center max-w-[18ch] leading-snug">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
