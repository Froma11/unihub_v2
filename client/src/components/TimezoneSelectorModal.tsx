import React from 'react';
import { Globe, Check, Clock, X, Compass } from 'lucide-react';
import { POPULAR_TIMEZONES } from '../utils/timezoneUtils';
import { UseTimezoneReturn } from '../hooks/useTimezone';
import { BottomSheetModal } from './BottomSheetModal';

interface TimezoneSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  timezone: UseTimezoneReturn;
}

export const TimezoneSelectorModal: React.FC<TimezoneSelectorModalProps> = ({
  isOpen,
  onClose,
  timezone,
}) => {
  if (!isOpen) return null;

  const {
    activeTimeZone,
    mode,
    systemTimeZone,
    metadata,
    timeSlots,
    setTimeZone,
    setAutoMode,
    currentLocalTimeStr,
    currentKyivTimeStr,
  } = timezone;

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-xl"
      ariaLabel="Часовий пояс розкладу"
    >
      {/* Modal Header */}
      <div data-sheet-header="true" className="p-5 md:p-6 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-brand-green dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60">
              <Globe className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Часовий пояс розкладу</span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                  {mode === 'auto' ? 'Автовизначення' : 'Вручну'}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Автоматична адаптація розкладу для студентів з України та з-за кордону
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 md:p-6 space-y-5 overflow-y-auto">
          {/* Current Active Status Card */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{metadata.flag}</span>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {metadata.cityName}, {metadata.countryName}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {metadata.timeZone} ({metadata.utcOffsetString})
                  </div>
                </div>
              </div>
              <div className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                {metadata.diffLabel}
              </div>
            </div>

            {/* Live Dual Clock */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-center">
                <div className="text-[10px] uppercase font-bold text-slate-400">Ваш місцевий час</div>
                <div className="text-base font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                  {currentLocalTimeStr}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-center">
                <div className="text-[10px] uppercase font-bold text-slate-400">Час в Україні (Київ)</div>
                <div className="text-base font-mono font-bold text-brand-green dark:text-emerald-400 mt-0.5">
                  {currentKyivTimeStr}
                </div>
              </div>
            </div>

            {/* Live Pair Preview */}
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 pt-1">
              <Clock className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400 shrink-0" />
              <span>
                1 пара: <strong className="text-slate-800 dark:text-slate-200 font-mono">{timeSlots[0].start} – {timeSlots[0].end}</strong>
                {timeSlots[0].diffMinutes !== 0 && (
                  <> (в Україні: <span className="font-mono">{timeSlots[0].kyivStart} – {timeSlots[0].kyivEnd}</span>)</>
                )}
              </span>
            </div>
          </div>

          {/* Auto Detection Button */}
          <div>
            <button
              onClick={setAutoMode}
              className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between transition-all ${
                mode === 'auto'
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-brand-green dark:text-emerald-300 ring-2 ring-emerald-500/20'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-brand-green text-slate-700 dark:text-slate-300'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 flex items-center justify-center text-brand-green dark:text-emerald-400">
                  <Compass className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold flex items-center gap-1.5">
                    <span>Автоматично за пристроєм</span>
                    <Compass className="w-3 h-3 text-amber-500" />
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Системний пояс: {systemTimeZone}
                  </div>
                </div>
              </div>
              {mode === 'auto' && <Check className="w-4 h-4 text-brand-green dark:text-emerald-400" />}
            </button>
          </div>

          {/* Quick Select Grid */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Оберіть країну або місто, де ви зараз:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
              {POPULAR_TIMEZONES.map((tz) => {
                const isSelected = activeTimeZone === tz.timeZone;
                return (
                  <button
                    key={tz.timeZone}
                    type="button"
                    onClick={() => setTimeZone(tz.timeZone)}
                    className={`p-2.5 rounded-xl border text-left text-xs transition-all flex items-center justify-between ${
                      isSelected
                        ? 'bg-emerald-500/10 border-brand-green text-emerald-900 dark:text-emerald-200 font-bold shadow-sm'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="truncate flex items-center gap-2">
                      <span className="text-base shrink-0">{tz.flag}</span>
                      <span className="truncate">{tz.city}</span>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400 shrink-0 ml-1" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 md:p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            Зміни зберігаються автоматично на цьому пристрої
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-brand-green text-white text-xs font-bold hover:bg-emerald-700 transition-colors shadow-sm"
          >
            Готово
          </button>
        </div>
    </BottomSheetModal>
  );
};
