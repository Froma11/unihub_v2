import React, { useState, useRef, useEffect } from 'react';
import { 
  AlertTriangle, 
  ShieldCheck, 
  RefreshCw, 
  ExternalLink, 
  Volume2, 
  VolumeX, 
  ChevronDown,
  X,
  Info,
  MapPin
} from 'lucide-react';
import { AirAlertState } from '../hooks/useAirAlert';

interface AirAlertWidgetProps {
  alertState: AirAlertState;
}

export const AirAlertWidget: React.FC<AirAlertWidgetProps> = ({ alertState }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const {
    isAlert,
    regionName,
    cityName,
    districtName,
    activeDistricts,
    lastUpdated,
    alertStartedAt,
    isLoading,
    error,
    refetch,
    soundEnabled,
    setSoundEnabled,
  } = alertState;

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const formattedTime = lastUpdated 
    ? lastUpdated.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '—';

  const formattedStartTime = alertStartedAt 
    ? new Date(alertStartedAt).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      {/* Top Navbar Pill Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 min-h-[34px] sm:min-h-0 rounded-full text-xs font-bold transition-all shadow-sm border select-none cursor-pointer active:scale-95 shrink-0 whitespace-nowrap ${
          isAlert
            ? 'bg-red-500/15 hover:bg-red-500/25 border-red-500/40 text-red-600 dark:text-red-400 ring-2 ring-red-500/20 animate-pulse-subtle'
            : 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/25 text-emerald-700 dark:text-emerald-400'
        }`}
        title={`Статус повітряної тривоги (${cityName}) — натисніть для деталей`}
      >
        {/* Status Indicator Icon / Ping */}
        <span className="relative flex h-2 sm:h-2.5 w-2 sm:w-2.5 items-center justify-center shrink-0">
          {isAlert ? (
            <>
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 sm:h-2.5 w-2 sm:w-2.5 bg-red-600" />
            </>
          ) : (
            <span className="inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          )}
        </span>

        {isAlert ? (
          <div className="flex items-center gap-1 sm:gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-red-600 dark:text-red-400 animate-bounce shrink-0" />
            <span className="hidden 2xl:inline font-extrabold tracking-tight">Тривога: {cityName}!</span>
            <span className="2xl:hidden font-extrabold tracking-tight text-[11px] sm:text-xs">Тривога!</span>
          </div>
        ) : (
          <div className="flex items-center gap-1 sm:gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="hidden 2xl:inline">Тривога: Спокійно</span>
            <span className="hidden sm:inline 2xl:hidden">Без тривоги</span>
            <span className="sm:hidden text-[11px] font-semibold">Спокійно</span>
          </div>
        )}

        <ChevronDown className={`w-3 h-3 transition-transform opacity-60 hidden sm:inline ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Popover / Dropdown Details Modal */}
      {isOpen && (
        <div className="fixed inset-x-3 top-16 max-h-[calc(100vh-5rem)] overflow-y-auto sm:absolute sm:left-0 sm:inset-x-auto sm:top-auto sm:mt-2 sm:max-h-[80vh] w-auto sm:w-96 max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-4 sm:p-5 z-50 text-slate-800 dark:text-slate-100 animate-fade-in">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-start gap-2 min-w-0">
              <MapPin className="w-4 h-4 text-brand-green dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Повітряна тривога
                </div>
                <div className="text-sm font-black tracking-tight text-slate-900 dark:text-white leading-snug">
                  {districtName ? `${cityName} (${regionName})` : regionName}
                </div>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Current Status Box */}
          <div className={`mt-3.5 p-4 rounded-xl border flex items-start gap-3.5 ${
            isAlert
              ? 'bg-red-500/10 border-red-500/30 text-red-900 dark:text-red-200'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
          }`}>
            <div className={`p-2 rounded-xl shrink-0 ${
              isAlert ? 'bg-red-500 text-white animate-pulse' : 'bg-emerald-500 text-white'
            }`}>
              {isAlert ? <AlertTriangle className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-extrabold">
                {isAlert ? `ОГОЛОШЕНО ТРИВОГУ (${cityName.toUpperCase()})!` : `ТРИВОГИ НЕМАЄ`}
              </h4>
              <p className="text-xs mt-0.5 opacity-85 leading-relaxed">
                {isAlert
                  ? `У регіоні ${cityName} зафіксовано загрозу${formattedStartTime ? ` (початок о ${formattedStartTime})` : ''}. Будь ласка, негайно перейдіть у безпечне місце!`
                  : `Обстановка у регіоні ${cityName} спокійна. Загрози з повітря зараз не зафіксовано. Пари проходять за розкладом.`}
              </p>
            </div>
          </div>

          {/* District Precision Note */}
          <div className="mt-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/80 text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed flex items-start gap-2">
            <Info className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>
              {districtName
                ? <>Моніторинг по місту/району: <strong>{cityName}</strong> ({districtName}).</>
                : <>Моніторинг ведеться по регіону <strong>{regionName}</strong>.</>}
            </span>
          </div>

          {/* Active other districts note if any */}
          {activeDistricts && activeDistricts.length > 0 && !isAlert && (
            <div className="mt-2.5 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>
                Зараз тривога в окремих районах: <strong>{activeDistricts.join(', ')}</strong>.
              </span>
            </div>
          )}

          {/* Metadata list */}
          <div className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex justify-between items-start gap-4 py-1">
              <span className="text-slate-400 dark:text-slate-400 shrink-0">Область:</span>
              <span className="font-semibold text-right">{regionName}</span>
            </div>
            {districtName && (
              <div className="flex justify-between items-start gap-4 py-1">
                <span className="text-slate-400 dark:text-slate-400 shrink-0">Місто / Район:</span>
                <span className="font-semibold text-right">{districtName}</span>
              </div>
            )}
            <div className="flex justify-between items-center py-1">
              <span className="text-slate-400 dark:text-slate-400">Останнє оновлення:</span>
              <div className="flex items-center gap-1.5 font-mono">
                <span>{formattedTime}</span>
                <button
                  onClick={() => refetch()}
                  disabled={isLoading}
                  className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-brand-green dark:text-emerald-400 disabled:opacity-50 transition-all"
                  title="Оновити зараз"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>
            {error && (
              <div className="text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1 mt-1">
                <Info className="w-3 h-3 shrink-0" />
                <span>Останнє оновлення з кешу ({error})</span>
              </div>
            )}
          </div>

          {/* Sound Notification Toggle */}
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-500" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
              <span>Звуковий сигнал при тривозі:</span>
            </span>
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                soundEnabled 
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700'
              }`}
            >
              {soundEnabled ? 'Увімкнено' : 'Вимкнено'}
            </button>
          </div>

          {/* Links & Source */}
          <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <a
              href="https://alerts.in.ua/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-brand-green dark:text-emerald-400 hover:underline font-semibold"
            >
              <span>Офіційна онлайн-мапа</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <span className="text-[11px] text-slate-400">Реальні дані: API Тривог</span>
          </div>
        </div>
      )}
    </div>
  );
};
