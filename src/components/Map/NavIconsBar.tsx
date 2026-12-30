import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { Clinic } from '../../types';
import {
  appleMapsUrl,
  buildFullAddress,
  carPlayMapsUrl,
  copyText,
  googleMapsUrl,
} from '../../lib/formatters';

interface NavIconsBarProps {
  clinic: Clinic;
  size?: 'sm' | 'md';
  onTeslaFeedback?: (msg: string) => void;
}

export const NavIconsBar: React.FC<NavIconsBarProps> = ({
  clinic,
  size = 'sm',
  onTeslaFeedback,
}) => {
  const [teslaSent, setTeslaSent] = useState(false);

  const btnSize = size === 'md' ? 'h-11 w-11' : 'h-10 w-10';
  const iconSize = size === 'md' ? 'h-5 w-5' : 'h-[19px] w-[19px]';

  const handleTeslaShare = async () => {
    const addr = buildFullAddress(clinic);
    const gUrl = googleMapsUrl(clinic);
    const shareText = `${clinic.nickname}\n${addr}`;

    // On iOS/iPadOS Safari, navigator.share opens the native Share Sheet with "Tesla" app as a 1-tap target
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: clinic.nickname,
          text: shareText,
          url: gUrl,
        });
        setTeslaSent(true);
        setTimeout(() => setTeslaSent(false), 1800);
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    // Fallback on browsers without Web Share API: copy address cleanly for Tesla app
    await copyText(addr || clinic.nickname);
    setTeslaSent(true);
    onTeslaFeedback?.('Address copied — paste or share into the Tesla app');
    setTimeout(() => setTeslaSent(false), 2000);
  };

  return (
    <div className="flex shrink-0 items-center gap-1.5" role="group" aria-label="Navigation apps">
      {/* Apple Maps Icon */}
      <a
        href={appleMapsUrl(clinic)}
        target="_blank"
        rel="noopener noreferrer"
        title="Apple Maps"
        aria-label="Open in Apple Maps"
        className={`flex ${btnSize} items-center justify-center rounded-xl border border-slate-200/90 bg-white shadow-sm hover:bg-slate-50 active:scale-95 transition-all`}
      >
        <svg className={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#E0F2FE" />
          <path d="M2 15.5L9.5 8L15 13.5L22 6.5V16.5C22 19.5 19.5 22 16.5 22H7.5C4.5 22 2 19.5 2 16.5V15.5Z" fill="#86EFAC" />
          <path d="M12 5.5C9.5 5.5 7.5 7.5 7.5 10C7.5 13.4 12 18.2 12 18.2C12 18.2 16.5 13.4 16.5 10C16.5 7.5 14.5 5.5 12 5.5Z" fill="#0284C7" />
          <circle cx="12" cy="10" r="1.9" fill="#FFFFFF" />
        </svg>
      </a>

      {/* Google Maps Icon */}
      <a
        href={googleMapsUrl(clinic)}
        target="_blank"
        rel="noopener noreferrer"
        title="Google Maps"
        aria-label="Open in Google Maps"
        className={`flex ${btnSize} items-center justify-center rounded-xl border border-slate-200/90 bg-white shadow-sm hover:bg-slate-50 active:scale-95 transition-all`}
      >
        <svg className={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12 2.5C7.9 2.5 4.5 5.9 4.5 10C4.5 15.2 12 21.8 12 21.8C12 21.8 19.5 15.2 19.5 10C19.5 5.9 16.1 2.5 12 2.5Z"
            fill="#EA4335"
          />
          <path
            d="M12 2.5C14.7 2.5 17.1 4 18.4 6.2L12 13.4V2.5Z"
            fill="#4285F4"
          />
          <path
            d="M18.4 6.2C19.1 7.3 19.5 8.6 19.5 10C19.5 13.1 15.8 17.5 13.5 20L12 13.4L18.4 6.2Z"
            fill="#34A853"
          />
          <path
            d="M5.6 13.8C4.9 12.6 4.5 11.3 4.5 10C4.5 8.4 5 7 5.9 5.8L12 13.4L5.6 13.8Z"
            fill="#FBBC05"
          />
          <circle cx="12" cy="10" r="3" fill="#FFFFFF" />
        </svg>
      </a>

      {/* Apple CarPlay / Driving Turn-by-Turn Icon */}
      <a
        href={carPlayMapsUrl(clinic)}
        target="_blank"
        rel="noopener noreferrer"
        title="CarPlay Turn-by-Turn"
        aria-label="Start CarPlay Navigation"
        className={`flex ${btnSize} items-center justify-center rounded-xl border border-slate-200/90 bg-white shadow-sm hover:bg-slate-50 active:scale-95 transition-all`}
      >
        <svg className={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="2" y="3.5" width="20" height="17" rx="4.5" fill="#1E293B" />
          <rect x="4.5" y="6.5" width="2.5" height="2.5" rx="0.8" fill="#38BDF8" />
          <rect x="4.5" y="10.75" width="2.5" height="2.5" rx="0.8" fill="#34D399" />
          <rect x="4.5" y="15" width="2.5" height="2.5" rx="0.8" fill="#FBBF24" />
          <path d="M11.5 8.2L18 12L11.5 15.8V8.2Z" fill="#FFFFFF" />
        </svg>
      </a>

      {/* Tesla Send-to-Car Icon */}
      <button
        type="button"
        onClick={handleTeslaShare}
        title="Send to Tesla"
        aria-label="Send address to Tesla"
        className={`flex ${btnSize} items-center justify-center rounded-xl border border-slate-200/90 bg-white shadow-sm hover:bg-rose-50 active:scale-95 transition-all`}
      >
        {teslaSent ? (
          <Check className="h-4 w-4 text-emerald-600 stroke-[3]" />
        ) : (
          <svg className={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M3.2 5.9C6.1 4.6 9.1 4.1 12 4.1C14.9 4.1 17.9 4.6 20.8 5.9L20 7.4C17.6 6.4 15.1 5.9 12.6 5.9L12 7.2L11.4 5.9C8.9 5.9 6.4 6.4 4 7.4L3.2 5.9Z"
              fill="#CC0000"
            />
            <path
              d="M4.8 8.3C7 7.6 9.2 7.3 11.1 7.3L12 9.4L12.9 7.3C14.8 7.3 17 7.6 19.2 8.3C18.3 9.2 17.2 9.6 15.8 9.6L14.2 9.6L12 20.5L9.8 9.6L8.2 9.6C6.8 9.6 5.7 9.2 4.8 8.3Z"
              fill="#CC0000"
            />
          </svg>
        )}
      </button>
    </div>
  );
};
