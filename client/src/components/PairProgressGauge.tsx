import React, { useState } from 'react';
import { Zap, Clock, Coffee } from 'lucide-react';

export interface PairProgressGaugeProps {
  percent: number; // 0 to 100
  elapsedMinutes?: number;
  elapsedSeconds?: number;
  remainingMinutes?: number;
  remainingSeconds?: number;
  title?: string;
  subtitle?: string;
  startTime?: string;
  endTime?: string;
  theme?: 'dark' | 'light' | 'auto';
  className?: string;
  showCard?: boolean;
  mode?: 'class' | 'break';
}

export const PairProgressGauge: React.FC<PairProgressGaugeProps> = ({
  percent,
  elapsedMinutes = 0,
  elapsedSeconds = 0,
  remainingMinutes = 0,
  remainingSeconds = 0,
  startTime,
  endTime,
  mode = 'class',
  className = '',
}) => {
  // Toggle between 'remaining' (countdown to end) and 'elapsed' (time passed)
  const [displayMode, setDisplayMode] = useState<'remaining' | 'elapsed'>('remaining');

  // Clamp percent between 0 and 100
  const clampedPercent = Math.min(100, Math.max(0, percent));

  const pad = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, '0');

  // Calculate Remaining H:M:S
  const totalRemainingSec = Math.max(0, Math.floor(remainingMinutes * 60 + remainingSeconds));
  const remHours = Math.floor(totalRemainingSec / 3600);
  const remMinutes = Math.floor((totalRemainingSec % 3600) / 60);
  const remSeconds = totalRemainingSec % 60;

  // Calculate Elapsed H:M:S
  const totalElapsedSec = Math.max(0, Math.floor(elapsedMinutes * 60 + elapsedSeconds));
  const elHours = Math.floor(totalElapsedSec / 3600);
  const elMinutes = Math.floor((totalElapsedSec % 3600) / 60);
  const elSeconds = totalElapsedSec % 60;

  // Determine current active display values based on mode
  const isRemaining = displayMode === 'remaining';
  const displayHours = isRemaining ? remHours : elHours;
  const displayMinutes = isRemaining ? remMinutes : elMinutes;
  const displaySeconds = isRemaining ? remSeconds : elSeconds;

  // Pill badge text
  const badgeText = isRemaining
    ? `Пройшло: ${elHours > 0 ? `${elHours}г ` : ''}${elMinutes} хв`
    : `Залишилось: ${remHours > 0 ? `${remHours}г ` : ''}${remMinutes} хв`;

  // Subtitle
  const subtitleText = isRemaining
    ? (mode === 'break' ? 'До початку пари' : 'До завершення пари')
    : (mode === 'break' ? 'Пройшло перерви' : 'Часу від початку');

  const isBreak = mode === 'break';

  return (
    <div
      onClick={() => setDisplayMode(isRemaining ? 'elapsed' : 'remaining')}
      className={`group cursor-pointer select-none flex flex-col items-center md:items-end justify-center w-full transition-all duration-200 ${className}`}
      title="Натисніть для перемикання між зворотним відліком та часом від початку"
    >
      {/* 1. Top Pill Badge: Elapsed or Remaining info with subtle micro-interaction */}
      <div className="flex items-center justify-center md:justify-end w-full mb-1">
        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold backdrop-blur-md transition-all shadow-sm group-hover:scale-105 active:scale-95 ${
            isBreak
              ? 'bg-amber-950/60 border border-amber-500/30 text-amber-300 group-hover:border-amber-400/50'
              : 'bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 group-hover:border-emerald-400/50'
          }`}
        >
          {isBreak ? (
            <Coffee className="w-3.5 h-3.5 text-amber-400" />
          ) : isRemaining ? (
            <Zap className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400/20 animate-pulse-subtle" />
          ) : (
            <Clock className="w-3.5 h-3.5 text-emerald-400" />
          )}
          <span>{badgeText}</span>
        </div>
      </div>

      {/* 2. Subtitle: ДО ЗАВЕРШЕННЯ ПАРИ */}
      <div className="w-full text-center md:text-right mt-1 mb-0.5">
        <span
          className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider select-none transition-colors ${
            isBreak ? 'text-amber-200/75' : 'text-slate-400 dark:text-slate-400'
          }`}
        >
          {subtitleText}
        </span>
      </div>

      {/* 3. Big Countdown Digits: e.g. 1г 06хв 58с */}
      <div className="flex items-baseline justify-center md:justify-end gap-0.5 tracking-tight font-sans select-none my-0.5">
        {displayHours > 0 && (
          <div className="flex items-baseline">
            <span className="text-3xl sm:text-4xl lg:text-5xl font-black text-white font-mono tabular-nums tracking-tight">
              {displayHours}
            </span>
            <span className="text-xs sm:text-sm font-bold text-slate-400 lowercase ml-0.5 mr-2 sm:mr-2.5">
              г
            </span>
          </div>
        )}

        <div className="flex items-baseline">
          <span className="text-3xl sm:text-4xl lg:text-5xl font-black text-white font-mono tabular-nums tracking-tight">
            {displayHours > 0 ? pad(displayMinutes) : displayMinutes}
          </span>
          <span className="text-xs sm:text-sm font-bold text-slate-400 lowercase ml-0.5 mr-2 sm:mr-2.5">
            хв
          </span>
        </div>

        <div className="flex items-baseline">
          <span
            className={`text-3xl sm:text-4xl lg:text-5xl font-black font-mono tabular-nums tracking-tight transition-colors ${
              isBreak
                ? 'text-amber-400 drop-shadow-[0_0_14px_rgba(251,191,36,0.4)]'
                : 'text-emerald-400 drop-shadow-[0_0_14px_rgba(52,211,153,0.4)]'
            }`}
          >
            {pad(displaySeconds)}
          </span>
          <span
            className={`text-xs sm:text-sm font-bold lowercase ml-0.5 ${
              isBreak ? 'text-amber-400/80' : 'text-emerald-400/80'
            }`}
          >
            с
          </span>
        </div>
      </div>

      {/* 4. Footer Summary: End time and percentage */}
      <div className="w-full text-center md:text-right text-xs font-medium text-slate-300/90 mt-1 flex items-center justify-center md:justify-end gap-1.5 flex-wrap">
        {!isBreak && endTime && (
          <>
            <span>Кінець пари о</span>
            <span className="font-bold text-white">{endTime}</span>
            <span className="text-white/40">•</span>
          </>
        )}
        <span>{isBreak ? 'Пройдено перерви:' : isRemaining ? 'Виконано на' : 'Пройдено'}</span>
        <span
          className={`font-bold ${isBreak ? 'text-amber-300' : 'text-emerald-400'}`}
        >
          {Math.round(clampedPercent)}%
        </span>
      </div>

      {/* 5. Smooth Sleek Glowing Progress Bar */}
      <div className="w-full max-w-[280px] md:max-w-xs h-1.5 bg-black/40 rounded-full overflow-hidden mt-3 p-[1px] border border-white/10 shadow-inner">
        <div
          className={`h-full rounded-full transition-all duration-700 ease-out ${
            isBreak
              ? 'bg-gradient-to-r from-amber-500 via-orange-400 to-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.5)]'
              : 'bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-300 shadow-[0_0_8px_rgba(52,211,153,0.5)]'
          }`}
          style={{ width: `${clampedPercent}%` }}
        />
      </div>
    </div>
  );
};
