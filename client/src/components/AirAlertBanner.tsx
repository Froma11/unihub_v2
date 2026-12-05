import React, { useState } from 'react';
import { AlertTriangle, ExternalLink, X, ShieldAlert } from 'lucide-react';
import { AirAlertState } from '../hooks/useAirAlert';

interface AirAlertBannerProps {
  alertState: AirAlertState;
}

export const AirAlertBanner: React.FC<AirAlertBannerProps> = ({ alertState }) => {
  const { isAlert, cityName } = alertState;
  const [isDismissed, setIsDismissed] = useState(false);

  // Reset dismissed state whenever alarm state toggles
  React.useEffect(() => {
    setIsDismissed(false);
  }, [isAlert]);

  if (!isAlert || isDismissed) {
    return null;
  }

  return (
    <div className="bg-gradient-to-r from-red-600 via-rose-600 to-red-700 text-white shadow-md border-b border-red-500/50 animate-fade-in relative z-20">
      <div className="max-w-[1850px] mx-auto px-3 sm:px-4 md:px-8 py-2 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="flex h-2.5 w-2.5 relative shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white" />
          </div>
          <ShieldAlert className="w-4 h-4 text-amber-200 shrink-0" />
          <div className="text-xs sm:text-sm font-extrabold tracking-tight truncate">
            <span>ТРИВОГА: {cityName}!</span>
            <span className="hidden md:inline font-normal opacity-90 ml-2">
              Перейдіть у найближче укриття або скористайтеся правилом двох стін.
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <a
            href="https://alerts.in.ua/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 px-2 sm:px-3 py-1 rounded-lg sm:rounded-xl bg-black/25 hover:bg-black/40 text-[11px] sm:text-xs font-bold transition-colors border border-white/20 whitespace-nowrap"
          >
            <AlertTriangle className="w-3 h-3 text-amber-300" />
            <span className="hidden sm:inline">Мапа тривог</span>
            <span className="sm:hidden">Мапа</span>
            <ExternalLink className="w-2.5 h-2.5 opacity-75" />
          </a>
          <button
            onClick={() => setIsDismissed(true)}
            className="p-1 rounded-lg hover:bg-black/20 text-white/80 hover:text-white transition-colors"
            title="Приховати сповіщення"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
