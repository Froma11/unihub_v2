import React from 'react';
import {
  Moon,
  Sun,
  Clock,
  CalendarDays,
  RotateCcw,
  GraduationCap,
  Settings,
  Globe,
  User,
  FileCheck2,
} from 'lucide-react';
import { formatUkrainianDate } from '../utils/scheduleUtils';
import { AcademicPeriodMode, ActiveTab, AuthUser, DayOfWeek } from '../types';
import { AirAlertWidget } from './AirAlertWidget';
import { AirAlertState } from '../hooks/useAirAlert';
import { DiscordIcon } from './DiscordIcon';
import { UseTimezoneReturn } from '../hooks/useTimezone';

interface TopNavbarProps {
  alertState: AirAlertState;
  showAirAlert?: boolean;
  effectiveDate: Date;
  darkMode: boolean;
  setDarkMode: (v: boolean) => void;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  simulatedTimeOffset: number | null;
  setSimulatedTimeOffset: (v: number | null) => void;
  currentUser: AuthUser | null;
  onlineCount?: number;
  onOpenOnlineModal?: () => void;
  discordUrl?: string;
  timezone?: UseTimezoneReturn;
  onOpenTimezoneModal?: () => void;
  saturdayMappedDay?: DayOfWeek | null;
  academicMode?: AcademicPeriodMode;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({
  alertState,
  showAirAlert = true,
  effectiveDate,
  darkMode,
  setDarkMode,
  activeTab,
  setActiveTab,
  simulatedTimeOffset,
  setSimulatedTimeOffset,
  currentUser,
  onlineCount = 1,
  onOpenOnlineModal,
  discordUrl,
  timezone,
  onOpenTimezoneModal,
  saturdayMappedDay,
  academicMode = 'study',
}) => {
  const { dayName, formattedDate, timeString } = formatUkrainianDate(effectiveDate, saturdayMappedDay);
  const [timeHours, timeMinutes] = (timeString || '--:--').split(':');

  const hasForeignTimezone = Boolean(timezone && timezone.metadata.diffMinutesFromKyiv !== 0);
  const hasAcademicBanner = academicMode === 'session' || academicMode === 'vacation';
  const hasCompactStatusRow = hasAcademicBanner || hasForeignTimezone || simulatedTimeOffset !== null;
  const showFullDateAtXl = !hasForeignTimezone && simulatedTimeOffset === null;

  return (
    <header className="sticky top-0 z-30 bg-white/90 dark:bg-surface-dark1/90 backdrop-blur-md border-b border-slate-200/80 dark:border-white/[0.08] transition-colors shrink-0">
      <div className="px-2.5 sm:px-5 lg:px-6 xl:px-8 h-14 sm:h-16 flex items-center">
        <div className="flex items-center justify-between gap-2 lg:gap-3 w-full min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2.5 flex-1 min-w-0 overflow-hidden">
            <div className="md:hidden flex items-center shrink-0">
              <div className="w-8 h-8 rounded-xl bg-brand-green text-white flex items-center justify-center shadow-md shadow-brand-green/20">
                <GraduationCap className="w-4 h-4" />
              </div>
            </div>
            {showAirAlert && <AirAlertWidget alertState={alertState} />}

            {academicMode === 'session' && (
              <div
                className="hidden xl:inline-flex items-center gap-1.5 2xl:gap-2 px-3 2xl:px-3.5 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-800 dark:text-amber-300 text-xs font-extrabold shadow-sm shrink-0 whitespace-nowrap"
                title="У групі зараз триває сесія"
              >
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
                <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden 2xl:inline">Триває сесія</span>
                <span className="2xl:hidden">Сесія</span>
              </div>
            )}

            {academicMode === 'vacation' && (
              <div
                className="hidden xl:inline-flex items-center gap-1.5 2xl:gap-2 px-3 2xl:px-3.5 py-1.5 rounded-full bg-sky-500/15 border border-sky-500/35 text-sky-800 dark:text-sky-300 text-xs font-extrabold shadow-sm shrink-0 whitespace-nowrap"
                title="У групі зараз канікули"
              >
                <Sun className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                <span>Канікули</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 lg:gap-2.5 shrink-0">
            {simulatedTimeOffset !== null && (
              <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 2xl:py-2 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 text-xs font-semibold">
                <span>Симулятор</span>
                <button
                  onClick={() => setSimulatedTimeOffset(null)}
                  className="hover:text-amber-900 dark:hover:text-amber-200 p-0.5 rounded-full hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors"
                  title="Скинути до реального часу"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {hasForeignTimezone && timezone && (
              <button
                onClick={onOpenTimezoneModal}
                className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 2xl:py-2 rounded-full border text-xs font-semibold transition-all hover:scale-105 active:scale-95 bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200 hover:border-amber-500 cursor-pointer shrink-0"
                title={`Часовий пояс: ${timezone.metadata.flag} ${timezone.metadata.cityName}`}
              >
                <Globe className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="text-xs shrink-0">{timezone.metadata.flag}</span>
                <span className="font-medium truncate max-w-[75px] 2xl:max-w-[95px]">{timezone.metadata.cityName}</span>
                <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 bg-amber-500/20 px-1.5 py-0.5 rounded-full">
                  {timezone.metadata.diffMinutesFromKyiv > 0 ? '+' : ''}
                  {Math.round(timezone.metadata.diffMinutesFromKyiv / 60)}г
                </span>
              </button>
            )}

            <div className="hidden lg:inline-flex items-center gap-2.5 2xl:gap-3 px-3 2xl:px-4 py-1.5 2xl:py-2 rounded-full bg-slate-100/90 dark:bg-surface-dark2 border border-slate-200/90 dark:border-white/[0.08] shadow-sm text-slate-700 dark:text-slate-200 text-xs 2xl:text-[13.5px] font-medium shrink-0 group select-none backdrop-blur-md whitespace-nowrap">
              <div className={`${showFullDateAtXl ? 'hidden xl:flex' : 'hidden 2xl:flex'} items-center gap-2 whitespace-nowrap shrink-0`}>
                <div className="p-1 rounded-lg bg-emerald-500/10 dark:bg-emerald-500/20 text-brand-green dark:text-emerald-400 shrink-0">
                  <CalendarDays className="w-3.5 h-3.5 2xl:w-4 2xl:h-4 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="capitalize font-bold text-slate-800 dark:text-slate-100">{dayName}</span>
                  <span className="text-slate-300 dark:text-slate-400 font-light">•</span>
                  <span className="text-slate-500 dark:text-slate-400 font-medium">{formattedDate}</span>
                </div>
              </div>
              <span className={`${showFullDateAtXl ? 'hidden xl:block' : 'hidden 2xl:block'} w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600 shrink-0`} />
              <div className="flex items-center gap-1.5 font-mono font-bold text-xs 2xl:text-[14px] text-slate-900 dark:text-white tracking-tight shrink-0 whitespace-nowrap">
                <Clock className="w-3.5 h-3.5 2xl:w-4 2xl:h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="tabular-nums">{timeHours}</span>
                <span className="text-emerald-500 dark:text-emerald-400 font-extrabold animate-clock-pulse -mx-0.5">:</span>
                <span className="tabular-nums">{timeMinutes}</span>
              </div>
            </div>

            {currentUser && onOpenOnlineModal && (
              <button
                onClick={onOpenOnlineModal}
                className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 2xl:px-3.5 py-1.5 2xl:py-2 min-h-[34px] sm:min-h-0 rounded-full border text-xs sm:text-[13.5px] font-semibold transition-all hover:scale-105 active:scale-95 bg-emerald-50/80 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 shadow-sm shrink-0"
                title="Переглянути хто зараз онлайн"
              >
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                </span>
                <span className="font-extrabold text-xs sm:text-sm">{onlineCount}</span>
                <span className="hidden 2xl:inline text-slate-500 dark:text-slate-400 font-medium text-xs 2xl:text-[13px]">онлайн</span>
              </button>
            )}

            <button
              onClick={() => setActiveTab('profile')}
              className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 2xl:px-3.5 py-1.5 2xl:py-2 min-h-[34px] sm:min-h-0 rounded-full border text-xs sm:text-[13.5px] font-semibold transition-all hover:scale-105 active:scale-95 shrink-0 ${
                activeTab === 'profile'
                  ? 'bg-brand-green text-white border-brand-green shadow-sm'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-surface-dark2 dark:hover:bg-surface-dark3 border-slate-200/60 dark:border-white/[0.08] text-slate-700 dark:text-slate-200'
              }`}
              title={currentUser?.nickname || 'Профіль'}
            >
              {currentUser?.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt="Avatar"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  onLoad={(e) => {
                    if (e.currentTarget.naturalWidth <= 2) e.currentTarget.style.display = 'none';
                  }}
                  className="w-5 h-5 rounded-full object-cover ring-1 ring-emerald-400 shrink-0"
                />
              ) : (
                <User className="w-4 h-4 text-brand-green dark:text-emerald-400 shrink-0" />
              )}
              <span className="hidden 2xl:inline font-bold max-w-[110px] truncate text-xs 2xl:text-[13.5px]">
                {currentUser?.nickname || 'Демо'}
              </span>
            </button>

            {discordUrl && (
              <a
                href={discordUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden md:flex p-2 rounded-full text-slate-500 dark:text-slate-400 hover:text-[#5865F2] hover:bg-[#5865F2]/10 transition-all items-center justify-center shrink-0"
                title="Discord-сервер групи"
              >
                <DiscordIcon className="w-5 h-5 shrink-0" />
              </a>
            )}

            <button
              onClick={() => setActiveTab('settings')}
              className="hidden md:flex relative p-2 rounded-full text-slate-500 dark:text-slate-400 hover:text-brand-green dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              title="Налаштування групи"
              aria-label="Налаштування групи"
            >
              <Settings className="w-5 h-5 shrink-0" />
            </button>

            <button
              onClick={() => setDarkMode(!darkMode)}
              className="min-h-[34px] min-w-[34px] sm:min-h-0 sm:min-w-0 p-2 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center shrink-0"
              title={darkMode ? 'Світла тема' : 'Темна тема'}
              aria-label={darkMode ? 'Світла тема' : 'Темна тема'}
            >
              {darkMode ? <Sun className="w-5 h-5 text-amber-400 shrink-0" /> : <Moon className="w-5 h-5 text-slate-600 shrink-0" />}
            </button>
          </div>
        </div>
      </div>

      {/* Dedicated clean status row on phones & compact sidebar viewports (< xl) so Session/Vacation/Timezone/Simulator never collide */}
      {hasCompactStatusRow && (
        <div
          className={`xl:hidden border-t px-3 sm:px-5 lg:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold ${
            academicMode === 'session'
              ? 'border-amber-500/20 bg-amber-500/[0.07] dark:bg-amber-950/30'
              : academicMode === 'vacation'
              ? 'border-sky-500/20 bg-sky-500/[0.07] dark:bg-sky-950/30'
              : 'border-slate-200/70 dark:border-white/[0.06] bg-slate-50/80 dark:bg-slate-900/50'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {academicMode === 'session' && (
              <div className="inline-flex items-center gap-1.5 text-amber-800 dark:text-amber-300 font-extrabold min-w-0">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
                <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Триває сесія</span>
              </div>
            )}

            {academicMode === 'vacation' && (
              <div className="inline-flex items-center gap-1.5 text-sky-800 dark:text-sky-300 font-extrabold min-w-0">
                <Sun className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                <span className="truncate">Зараз канікули</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 ml-auto shrink-0">
            {simulatedTimeOffset !== null && (
              <button
                type="button"
                onClick={() => setSimulatedTimeOffset(null)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-300/70 dark:border-amber-700/70 text-amber-800 dark:text-amber-300 text-[11px] font-bold"
                title="Скинути симулятор до реального часу"
              >
                <span>Симулятор</span>
                <RotateCcw className="w-3 h-3" />
              </button>
            )}

            {hasForeignTimezone && timezone && (
              <button
                type="button"
                onClick={onOpenTimezoneModal}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-[11px] font-bold"
                title={`Часовий пояс: ${timezone.metadata.flag} ${timezone.metadata.cityName}`}
              >
                <span>{timezone.metadata.flag}</span>
                <span className="max-w-[90px] truncate">{timezone.metadata.cityName}</span>
                <span className="text-amber-700 dark:text-amber-300">
                  {timezone.metadata.diffMinutesFromKyiv > 0 ? '+' : ''}
                  {Math.round(timezone.metadata.diffMinutesFromKyiv / 60)}г
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
