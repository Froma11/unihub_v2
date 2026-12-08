import React, { useState } from 'react';
import { 
  Calendar, 
  Plus, 
  Clock, 
  Edit3, 
  Check, 
  Globe,
  Lock,
  LayoutGrid,
  ChevronLeft,
  ChevronRight,
  CalendarPlus,
  Video,
  MapPin,
  User,
  List
} from 'lucide-react';
import {
  SubjectItem,
  DayOfWeek,
  TimeSlot,
  SaturdayConfig,
  DayTimeSlots,
  WeekType,
  InstitutionType,
  GroupSubgroup,
  ScheduleException,
  ResolvedSubjectItem,
} from '../types';
import { TIME_SLOTS, DAYS } from '../utils/scheduleConstants';
import { SubjectCard } from './SubjectCard';
import {
  calculateCurrentWeekType,
  formatDayMonth,
  formatLocalDate,
  formatPairsCount,
  getDayOfWeekKey,
  getMappedDayUkrainianLabel,
  getMonday,
  getVideoLinkInfo,
  getWeekTypeLabel,
  getWeekTypeShortLabel,
  resolveDateSchedule,
  resolveEffectiveSaturdayDay,
} from '../utils/scheduleUtils';
import { getTimeSlotsForDay } from '../utils/timeSlotUtils';
import { UseTimezoneReturn } from '../hooks/useTimezone';
import { haptics } from '../utils/haptics';

interface WeeklyScheduleGridProps {
  schedule: SubjectItem[];
  scheduleExceptions?: ScheduleException[];
  effectiveDate: Date;
  currentWeekType: 'num' | 'denom';
  anchorMonday?: string | null;
  anchorWeekType?: 'num' | 'denom';
  filterWeek: 'current' | 'all' | 'num' | 'denom';
  setFilterWeek: (filter: 'current' | 'all' | 'num' | 'denom') => void;
  onEdit: (item: ResolvedSubjectItem, dateStr?: string) => void;
  onManageException?: (item: ResolvedSubjectItem, dateStr: string) => void;
  onRemoveException?: (exceptionId: string) => void;
  onAddExtraClass?: (dateStr: string, slotId?: number) => void;
  onAddSlot: (day: DayOfWeek, slotId: number, weekType?: WeekType, electiveId?: string) => void;
  onClearDay?: (day: DayOfWeek) => void;
  currentActivePairId?: string;
  searchQuery?: string;
  isEditMode: boolean;
  setIsEditMode: (v: boolean) => void;
  canEditSchedule?: boolean;
  timeSlots?: TimeSlot[];
  dayTimeSlots?: DayTimeSlots;
  timezone?: UseTimezoneReturn;
  onOpenTimezoneModal?: () => void;
  saturdayConfig?: SaturdayConfig;
  saturdayMappedDay?: DayOfWeek | null;
  onOpenSaturdayModal?: () => void;
  onOpenBellsModal?: () => void;
  isParityEnabled?: boolean;
  institutionType?: InstitutionType;
  subgroups?: GroupSubgroup[];
  selectedElectiveId?: string;
  onOpenElectivesModal?: () => void;
}

export const WeeklyScheduleGrid: React.FC<WeeklyScheduleGridProps> = ({
  schedule,
  scheduleExceptions = [],
  effectiveDate,
  currentWeekType,
  anchorMonday,
  anchorWeekType = 'num',
  filterWeek,
  setFilterWeek,
  onEdit,
  onManageException,
  onRemoveException,
  onAddExtraClass,
  onAddSlot,
  onClearDay,
  currentActivePairId,
  searchQuery = '',
  isEditMode,
  setIsEditMode,
  canEditSchedule = false,
  timeSlots,
  dayTimeSlots,
  timezone,
  onOpenTimezoneModal,
  saturdayConfig,
  saturdayMappedDay,
  onOpenSaturdayModal,
  onOpenBellsModal,
  isParityEnabled = true,
  institutionType = 'university',
  subgroups = [],
  selectedElectiveId,
  onOpenElectivesModal,
}) => {
  const slots = timeSlots || TIME_SLOTS;
  const currentDayKey = getDayOfWeekKey(effectiveDate, saturdayConfig);
  const [showAllWednesdayElectives, setShowAllWednesdayElectives] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);

  const todayDateStr = formatLocalDate(effectiveDate);
  const viewedWeekMonday = React.useMemo(() => {
    const mon = getMonday(effectiveDate);
    return new Date(mon.getTime() + weekOffset * 7 * 86400 * 1000);
  }, [effectiveDate, weekOffset]);

  const viewedWeekType = isParityEnabled
    ? weekOffset === 0
      ? currentWeekType
      : calculateCurrentWeekType(viewedWeekMonday, anchorMonday, anchorWeekType)
    : 'num';

  const activeDays = React.useMemo(() => {
    if (saturdayConfig?.enabled) {
      return DAYS;
    }
    return DAYS.filter(d => d.id !== 'sat');
  }, [saturdayConfig?.enabled]);

  const dayOffsetIndex: Record<DayOfWeek, number> = {
    mon: 0,
    tue: 1,
    wed: 2,
    thu: 3,
    fri: 4,
    sat: 5,
  };

  const dayMetaByDay = React.useMemo(() => {
    const map = {} as Record<DayOfWeek, {
      date: Date;
      dateStr: string;
      shortDate: string;
      isToday: boolean;
      mappedSatDay: DayOfWeek | null;
      targetDay: DayOfWeek;
    }>;
    for (const d of DAYS) {
      const colDate = new Date(viewedWeekMonday.getTime() + dayOffsetIndex[d.id] * 86400 * 1000);
      const dateStr = formatLocalDate(colDate);
      const mappedSatDay =
        d.id === 'sat'
          ? (weekOffset === 0 && saturdayMappedDay !== undefined
              ? saturdayMappedDay
              : resolveEffectiveSaturdayDay(saturdayConfig, colDate))
          : null;
      const targetDay =
        d.id === 'sat' && saturdayConfig?.mode === 'duplicate'
          ? mappedSatDay || 'wed'
          : d.id;
      map[d.id] = {
        date: colDate,
        dateStr,
        shortDate: formatDayMonth(colDate),
        isToday: dateStr === todayDateStr,
        mappedSatDay,
        targetDay,
      };
    }
    return map;
  }, [viewedWeekMonday, todayDateStr, weekOffset, saturdayMappedDay, saturdayConfig]);

  const viewedWeekRangeLabel = React.useMemo(() => {
    const lastDay = activeDays[activeDays.length - 1]?.id || 'fri';
    const startStr = dayMetaByDay.mon.shortDate;
    const endStr = dayMetaByDay[lastDay].shortDate;
    return `${startStr} – ${endStr}`;
  }, [activeDays, dayMetaByDay]);

  const allRowSlots = React.useMemo(() => {
    const map = new Map<number, TimeSlot>();
    for (const s of slots) map.set(s.id, s);
    if (dayTimeSlots) {
      for (const day of activeDays) {
        const targetDay = dayMetaByDay[day.id]?.targetDay || day.id;
        for (const ds of dayTimeSlots[targetDay] || []) {
          if (!map.has(ds.id)) map.set(ds.id, ds);
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.startMinutes - b.startMinutes);
  }, [slots, dayTimeSlots, activeDays, dayMetaByDay]);

  const defaultSubgroupArg = selectedElectiveId && selectedElectiveId !== 'all' ? selectedElectiveId : undefined;

  const [selectedMobileDay, setSelectedMobileDay] = useState<DayOfWeek>(() => {
    return currentDayKey === 'weekend' ? 'mon' : currentDayKey;
  });
  const [mobileViewMode, setMobileViewMode] = useState<'day' | 'grid'>('day');
  const [mobileGridLayout, setMobileGridLayout] = useState<'agenda' | 'matrix'>('agenda');

  // Resolve schedule per day in viewed week (respecting single-date exceptions, week filter, subgroup, search)
  const resolvedByDay = React.useMemo(() => {
    const map = {} as Record<DayOfWeek, ResolvedSubjectItem[]>;
    const effectiveSubgroup =
      showAllWednesdayElectives || !selectedElectiveId || selectedElectiveId === 'all'
        ? null
        : selectedElectiveId;
    const q = searchQuery.trim().toLowerCase();

    for (const day of activeDays) {
      const info = dayMetaByDay[day.id];
      const items = resolveDateSchedule(
        schedule,
        scheduleExceptions,
        info.date,
        viewedWeekType,
        saturdayConfig,
        isParityEnabled,
        effectiveSubgroup,
        true,
        filterWeek
      ).filter((item) => {
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          (item.teacher || '').toLowerCase().includes(q) ||
          (item.notes || '').toLowerCase().includes(q)
        );
      });
      map[day.id] = items;
    }
    return map;
  }, [
    schedule,
    scheduleExceptions,
    activeDays,
    dayMetaByDay,
    viewedWeekType,
    saturdayConfig,
    isParityEnabled,
    selectedElectiveId,
    showAllWednesdayElectives,
    filterWeek,
    searchQuery,
  ]);

  const weekExceptionsCount = React.useMemo(() => {
    const weekDates = new Set(activeDays.map((d) => dayMetaByDay[d.id].dateStr));
    return scheduleExceptions.filter(
      (ex) => weekDates.has(ex.date) || (ex.newDate ? weekDates.has(ex.newDate) : false)
    ).length;
  }, [scheduleExceptions, activeDays, dayMetaByDay]);

  return (
    <div className="space-y-3 sm:space-y-4 md:space-y-6">
      {/* Header & Controls Bar */}
      <div className="bg-white dark:bg-surface-dark1/95 backdrop-blur-md p-3.5 sm:p-5 md:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-white/[0.08] shadow-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-brand-lightGreen dark:bg-emerald-950/40 text-brand-green dark:text-emerald-400 shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
                Розклад занять
              </h2>
              <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Рівномірна сітка занять. Пари строго вирівняні по горизонтальних часових слотах.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Saturday Schedule Settings Button */}
            {onOpenSaturdayModal && (
              <button
                type="button"
                onClick={() => {
                  haptics.light();
                  onOpenSaturdayModal();
                }}
                className={`flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl text-xs font-bold transition-all shadow-sm border cursor-pointer ${
                  saturdayConfig?.enabled
                    ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/30 ring-1 ring-amber-500/20'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
                title="Налаштування навчальної суботи"
              >
                <Calendar className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="hidden sm:inline">Субота:</span>
                <span>
                  {saturdayConfig?.enabled
                    ? (saturdayConfig?.mode === 'duplicate'
                        ? (saturdayMappedDay ? getMappedDayUkrainianLabel(saturdayMappedDay) : 'Увімкнено')
                        : 'Власний графік')
                    : 'Вимкнено'}
                </span>
              </button>
            )}

            {/* Bells Schedule Settings Button */}
            {onOpenBellsModal && (
              <button
                type="button"
                onClick={() => {
                  haptics.light();
                  onOpenBellsModal();
                }}
                className="flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl text-xs font-bold transition-all shadow-sm border bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-900/60 cursor-pointer shrink-0"
                title="Налаштування розкладу дзвінків та часу пар"
              >
                <Clock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                <span className="hidden sm:inline">Час пар</span>
              </button>
            )}

            {/* Edit Mode Toggle Button OR Protected Lock Badge */}
            {canEditSchedule ? (
              <button
                onClick={() => {
                  haptics.medium();
                  setIsEditMode(!isEditMode);
                }}
                className={`flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl text-xs font-bold transition-all shadow-sm shrink-0 cursor-pointer ${
                  isEditMode
                    ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-amber-500/20 ring-2 ring-amber-400/40'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-brand-green hover:text-white border border-slate-200 dark:border-slate-700'
                }`}
                title="Перемкнути режим редагування предметів та слотів"
              >
                {isEditMode ? <Check className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                <span>{isEditMode ? 'Готово' : 'Редагувати'}</span>
              </button>
            ) : (
              <div
                className="flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl text-xs font-semibold text-slate-400 dark:text-slate-500 bg-slate-100/60 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/60 select-none shrink-0"
                title="Редагування розкладу закріплено за адміністратором та уповноваженими студентами"
              >
                <Lock className="w-3.5 h-3.5 opacity-70" />
                <span className="hidden sm:inline">Розклад захищено</span>
              </div>
            )}
          </div>
        </div>

        {/* Week Navigation + Parity Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <div className="inline-flex items-center rounded-xl sm:rounded-2xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200/70 dark:border-slate-700/70">
              <button
                type="button"
                onClick={() => {
                  haptics.selection();
                  setWeekOffset((w) => w - 1);
                }}
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                title="Попередній тиждень"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2.5 text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums whitespace-nowrap">
                {viewedWeekRangeLabel}
                {weekOffset === 0 ? ' • Поточний' : weekOffset > 0 ? ` • +${weekOffset} тиж.` : ` • ${weekOffset} тиж.`}
              </span>
              <button
                type="button"
                onClick={() => {
                  haptics.selection();
                  setWeekOffset((w) => w + 1);
                }}
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors cursor-pointer"
                title="Наступний тиждень"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {weekOffset !== 0 && (
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-brand-green dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold cursor-pointer hover:bg-emerald-100 transition-colors"
              >
                Поточний тиждень
              </button>
            )}

            {weekExceptionsCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/70 text-[11px] font-bold">
                Змін на тижні: {weekExceptionsCount}
              </span>
            )}

            {canEditSchedule && isEditMode && onAddExtraClass && (
              <button
                type="button"
                onClick={() => {
                  const defaultColDate = dayMetaByDay[selectedMobileDay]?.dateStr || todayDateStr;
                  onAddExtraClass(defaultColDate, 1);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                title="Додати разову пару на конкретну дату без зміни постійного розкладу"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                <span>+ Разова пара</span>
              </button>
            )}
          </div>

          {isParityEnabled && (
            <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl sm:rounded-2xl text-xs font-semibold w-full sm:w-auto">
              <button
                onClick={() => {
                  haptics.selection();
                  setFilterWeek('current');
                }}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg sm:rounded-xl transition-all whitespace-nowrap text-center ${
                  filterWeek === 'current'
                    ? 'bg-brand-green text-white shadow-sm font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Тиждень ({getWeekTypeShortLabel(viewedWeekType, institutionType)})
              </button>
              <button
                onClick={() => {
                  haptics.selection();
                  setFilterWeek('all');
                }}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg sm:rounded-xl transition-all whitespace-nowrap text-center ${
                  filterWeek === 'all'
                    ? 'bg-brand-green text-white shadow-sm font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Всі пари
              </button>
              <button
                onClick={() => {
                  haptics.selection();
                  setFilterWeek('num');
                }}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg sm:rounded-xl transition-all whitespace-nowrap text-center ${
                  filterWeek === 'num'
                    ? 'bg-brand-green text-white shadow-sm font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {getWeekTypeLabel('num', institutionType)}
              </button>
              <button
                onClick={() => {
                  haptics.selection();
                  setFilterWeek('denom');
                }}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg sm:rounded-xl transition-all whitespace-nowrap text-center ${
                  filterWeek === 'denom'
                    ? 'bg-brand-green text-white shadow-sm font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {getWeekTypeLabel('denom', institutionType)}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile-only Day Selector */}
      <div className="md:hidden space-y-2">
        <div className="flex items-center gap-1.5">
          <div className={`grid ${activeDays.length === 6 ? 'grid-cols-6' : 'grid-cols-5'} gap-1.5 select-none flex-1`}>
            {activeDays.map((day) => {
              const info = dayMetaByDay[day.id];
              const isSelected = selectedMobileDay === day.id && mobileViewMode === 'day';
              const isToday = info.isToday;

              return (
                <button
                  key={day.id}
                  onClick={() => {
                    haptics.selection();
                    setSelectedMobileDay(day.id);
                    setMobileViewMode('day');
                  }}
                  className={`py-1.5 px-1 rounded-xl flex flex-col items-center justify-center transition-all active:scale-95 border ${
                    isSelected
                      ? 'bg-brand-green text-white border-brand-green shadow-sm font-bold'
                      : isToday
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400/50 text-brand-green dark:text-emerald-300 font-semibold'
                      : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-medium'
                  }`}
                >
                  <span className="text-xs font-black">{day.shortName}</span>
                  <span className="text-[8px] opacity-80 truncate max-w-full tabular-nums">
                    {isToday ? 'Сьогодні' : info.shortDate}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Grid view switcher button */}
          <button
            onClick={() => {
              haptics.light();
              setMobileViewMode(mobileViewMode === 'day' ? 'grid' : 'day');
            }}
            className={`py-1.5 px-2.5 rounded-xl border flex flex-col items-center justify-center shrink-0 transition-all text-xs font-semibold ${
              mobileViewMode === 'grid'
                ? 'bg-brand-green text-white border-brand-green shadow-sm'
                : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400'
            }`}
            title={mobileViewMode === 'grid' ? 'Повернутися до перегляду по днях' : 'Переглянути всю сітку (таблицю)'}
          >
            <LayoutGrid className="w-4 h-4" />
            <span className="text-[8px] font-bold mt-0.5">Сітка</span>
          </button>
        </div>
      </div>

      {/* Timezone Information Banner - ONLY shown if student is in a different timezone from Kyiv! */}
      {timezone && timezone.metadata.diffMinutesFromKyiv !== 0 && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-900 dark:text-amber-200 shadow-sm">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="text-[11px] sm:text-xs">
              Час адаптовано: <strong>{timezone.metadata.flag} {timezone.metadata.cityName}</strong> ({timezone.metadata.diffLabel})
            </span>
          </div>
          {onOpenTimezoneModal && (
            <button
              type="button"
              onClick={onOpenTimezoneModal}
              className="text-[11px] font-bold text-brand-green dark:text-emerald-400 hover:underline cursor-pointer shrink-0"
            >
              Змінити
            </button>
          )}
        </div>
      )}

      {/* Mobile Day View (Vertical stack for selected day) */}
      <div className={`space-y-3 md:hidden ${mobileViewMode === 'day' ? 'block' : 'hidden'}`}>
        {selectedMobileDay === 'sat' && (
          <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex items-center justify-between gap-2 shadow-sm">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-amber-500 shrink-0" />
              <span>
                {saturdayConfig?.mode === 'duplicate' ? (
                  <>Субота працює за розкладом: <strong>{getMappedDayUkrainianLabel(saturdayMappedDay)}</strong>. Пари дублюються автоматично!</>
                ) : (
                  <>Субота працює за <strong>власним фіксованим розкладом</strong>.</>
                )}
              </span>
            </div>
            {onOpenSaturdayModal && (
              <button
                type="button"
                onClick={onOpenSaturdayModal}
                className="font-bold underline text-amber-700 dark:text-amber-300 shrink-0 cursor-pointer"
              >
                Змінити
              </button>
            )}
          </div>
        )}

        {schedule.some(s => s.day === selectedMobileDay && s.subgroupId) && (
          <div className="p-3.5 rounded-2xl bg-purple-50/80 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-purple-900 dark:text-purple-200 text-xs flex flex-wrap items-center justify-between gap-2 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="font-bold">Підгрупи:</span>
              <button
                type="button"
                onClick={() => setShowAllWednesdayElectives(!showAllWednesdayElectives)}
                className={`px-2 py-0.5 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                  showAllWednesdayElectives || !selectedElectiveId || selectedElectiveId === 'all'
                    ? 'bg-purple-600 text-white'
                    : 'bg-emerald-600 text-white'
                }`}
              >
                <span>{showAllWednesdayElectives || !selectedElectiveId || selectedElectiveId === 'all' ? 'Всі підгрупи ▾' : 'Моя підгрупа ✓'}</span>
              </button>
            </div>
            {onOpenElectivesModal && (
              <button
                type="button"
                onClick={onOpenElectivesModal}
                className="text-xs text-purple-600 dark:text-purple-400 font-bold underline cursor-pointer"
              >
                Змінити
              </button>
            )}
          </div>
        )}

        {/* Clear Day banner in Mobile Edit Mode */}
        {canEditSchedule && isEditMode && onClearDay && (() => {
          const targetDay =
            selectedMobileDay === 'sat' && saturdayConfig?.mode === 'duplicate'
              ? saturdayMappedDay || 'wed'
              : selectedMobileDay;
          const dayPairsCount = schedule.filter(item => item.day === targetDay).length;
          if (dayPairsCount === 0) return null;
          const targetDayName = DAYS.find(d => d.id === targetDay)?.name || targetDay;
          return (
            <div className="flex items-center justify-between p-3 rounded-2xl bg-red-50/80 dark:bg-red-950/30 border border-red-200/70 dark:border-red-900/40 shadow-sm">
              <span className="text-xs text-red-800 dark:text-red-300 font-medium">
                На цей день є {dayPairsCount} пар
              </span>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Ви дійсно бажаєте очистити всі ${dayPairsCount} пар на ${targetDayName}? Усі посилання залишаться збереженими в каталозі предметів.`)) {
                    onClearDay(targetDay);
                  }
                }}
                className="text-xs font-bold px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white transition-colors shadow-sm"
              >
                Очистити {targetDayName}
              </button>
            </div>
          );
        })()}

        {(() => {
          const dayInfo = dayMetaByDay[selectedMobileDay];
          const targetDay = dayInfo.targetDay;
          const daySlots = getTimeSlotsForDay(targetDay, slots, dayTimeSlots);
          const dayResolved = resolvedByDay[selectedMobileDay] || [];

          return daySlots.map((slot) => {
            const slotItems = dayResolved.filter((item) => item.slotId === slot.id);
            const activeSlotItems = slotItems.filter(
              (item) => item.exceptionStatus !== 'cancelled' && item.exceptionStatus !== 'moved_out'
            );

          return (
            <div 
              key={`mobile-slot-${selectedMobileDay}-${slot.id}`}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 shadow-sm"
            >
              {/* Pair Time Header */}
              <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-100 dark:border-slate-800/80">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <span className="font-source font-bold text-brand-green dark:text-emerald-400">
                    {slot.id}
                  </span>
                  <span>пара</span>
                </div>
                <div className="font-source text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wider">
                  {slot.start} – {slot.end}
                  {slot.diffMinutes !== undefined && slot.diffMinutes !== 0 && (
                    <span className="text-[10px] text-brand-green dark:text-emerald-400 ml-1.5 font-normal">
                      (Київ: {slot.kyivStart})
                    </span>
                  )}
                </div>
              </div>

              {/* Subject card or Empty Slot */}
              {slotItems.length > 0 ? (
                <div className="space-y-2">
                  {slotItems.map((item) => (
                    <SubjectCard
                      key={item.id}
                      item={item}
                      slot={slot}
                      isCurrent={dayInfo.isToday && currentActivePairId === item.id}
                      onEdit={(it) => canEditSchedule && onEdit(it, dayInfo.dateStr)}
                      onManageException={
                        canEditSchedule && onManageException
                          ? (it) => onManageException(it, dayInfo.dateStr)
                          : undefined
                      }
                      onRemoveException={canEditSchedule ? onRemoveException : undefined}
                      isEditMode={canEditSchedule && isEditMode}
                    />
                  ))}
                  {canEditSchedule && isEditMode && isParityEnabled && activeSlotItems.length === 1 && !activeSlotItems[0].exceptionStatus && activeSlotItems[0].weekType !== 'all' && (
                    <button
                      type="button"
                      onClick={() => {
                        const oppositeWeek: WeekType = activeSlotItems[0].weekType === 'num' ? 'denom' : 'num';
                        onAddSlot(targetDay, slot.id, oppositeWeek, defaultSubgroupArg);
                      }}
                      className="w-full py-2 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-brand-green hover:bg-emerald-50/20 text-slate-500 hover:text-brand-green dark:hover:text-emerald-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-all mt-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Додати пару ({getWeekTypeLabel(activeSlotItems[0].weekType === 'num' ? 'denom' : 'num', institutionType)})</span>
                    </button>
                  )}
                  {canEditSchedule && isEditMode && subgroups.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const preselectedWeek: WeekType = filterWeek === 'num' ? 'num' : filterWeek === 'denom' ? 'denom' : 'all';
                        onAddSlot(targetDay, slot.id, preselectedWeek, undefined);
                      }}
                      className="w-full py-2 px-3 rounded-xl border border-dashed border-purple-300 dark:border-purple-700/80 hover:border-purple-500 hover:bg-purple-50/20 text-purple-600 dark:text-purple-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Додати для іншої підгрупи</span>
                    </button>
                  )}
                </div>
              ) : (canEditSchedule && isEditMode) ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const preselectedWeek: WeekType = filterWeek === 'num' ? 'num' : filterWeek === 'denom' ? 'denom' : 'all';
                      onAddSlot(targetDay, slot.id, preselectedWeek, defaultSubgroupArg);
                    }}
                    className="py-5 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-800 hover:border-brand-green flex flex-col items-center justify-center cursor-pointer text-slate-400 hover:text-brand-green dark:hover:text-emerald-400 transition-all"
                  >
                    <Plus className="w-5 h-5 mb-1" />
                    <span className="text-xs font-semibold">Постійна пара</span>
                  </button>
                  {onAddExtraClass && (
                    <button
                      type="button"
                      onClick={() => onAddExtraClass(dayInfo.dateStr, slot.id)}
                      className="py-5 rounded-xl border-2 border-dashed border-purple-200 dark:border-purple-900/60 hover:border-purple-500 flex flex-col items-center justify-center cursor-pointer text-purple-500 dark:text-purple-300 transition-all"
                    >
                      <CalendarPlus className="w-5 h-5 mb-1" />
                      <span className="text-xs font-semibold">Разова на {dayInfo.shortDate}</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="py-4 text-center text-xs text-slate-400 dark:text-slate-400 font-medium">
                  Вільна пара
                </div>
              )}
            </div>
          );
        });
      })()}
      </div>

      {/* Edit mode alert banner when active */}
      {canEditSchedule && isEditMode && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-2 font-medium">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <span>Режим редагування активний: натискайте на будь-яку картку для зміни або на вільний слот для додавання нової пари.</span>
          </div>
          <button
            onClick={() => setIsEditMode(false)}
            className="font-bold underline hover:text-amber-900 dark:hover:text-white shrink-0"
          >
            Готово
          </button>
        </div>
      )}

      {/* Mobile Full-Week View (Clean vertical agenda by default + optional horizontal matrix toggle) */}
      {mobileViewMode === 'grid' && (
        <div className="md:hidden space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-slate-800 dark:text-white truncate">
                Весь тиждень
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {viewedWeekRangeLabel}
              </div>
            </div>

            <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 shrink-0">
              <button
                type="button"
                onClick={() => {
                  haptics.selection();
                  setMobileGridLayout('agenda');
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all ${
                  mobileGridLayout === 'agenda'
                    ? 'bg-brand-green text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Список</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  haptics.selection();
                  setMobileGridLayout('matrix');
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all ${
                  mobileGridLayout === 'matrix'
                    ? 'bg-brand-green text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Таблиця</span>
              </button>
            </div>
          </div>

          {mobileGridLayout === 'agenda' && (
            <div className="space-y-3">
              {activeDays.map((day) => {
                const info = dayMetaByDay[day.id];
                const daySlots = getTimeSlotsForDay(info.targetDay, slots, dayTimeSlots);
                const dayResolved = resolvedByDay[day.id] || [];
                const activeClasses = dayResolved.filter(
                  (it) => !it.isHoliday && it.exceptionStatus !== 'cancelled' && it.exceptionStatus !== 'moved_out'
                );
                const holidayItem = dayResolved.find((it) => it.isHoliday);

                // Sort resolved classes chronologically by slot startMinutes
                const slotById = new Map(daySlots.map((s) => [s.id, s]));
                const orderedItems = [...dayResolved]
                  .filter((it) => !it.isHoliday)
                  .sort((a, b) => {
                    const sa = slotById.get(a.slotId)?.startMinutes ?? a.slotId * 100;
                    const sb = slotById.get(b.slotId)?.startMinutes ?? b.slotId * 100;
                    return sa - sb;
                  });

                return (
                  <div
                    key={`mobile-agenda-${day.id}`}
                    className={`rounded-2xl border overflow-hidden shadow-sm transition-colors ${
                      info.isToday
                        ? 'bg-white dark:bg-slate-900 border-brand-green/60 dark:border-emerald-500/40 ring-1 ring-brand-green/20'
                        : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        haptics.selection();
                        setSelectedMobileDay(day.id);
                        setMobileViewMode('day');
                      }}
                      className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left border-b ${
                        info.isToday
                          ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200/70 dark:border-emerald-800/40'
                          : 'bg-slate-50/80 dark:bg-slate-800/50 border-slate-100 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`text-sm font-black truncate ${
                          info.isToday ? 'text-brand-green dark:text-emerald-300' : 'text-slate-900 dark:text-white'
                        }`}>
                          {day.name}
                        </span>
                        <span className="text-xs font-semibold text-slate-400 tabular-nums shrink-0">
                          {info.shortDate}
                        </span>
                        {info.isToday && (
                          <span className="px-2 py-0.5 rounded-full bg-brand-green text-white text-[10px] font-extrabold shrink-0">
                            Сьогодні
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          holidayItem
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : activeClasses.length > 0
                            ? 'bg-slate-200/70 dark:bg-slate-700/80 text-slate-700 dark:text-slate-200'
                            : 'text-slate-400'
                        }`}>
                          {holidayItem
                            ? 'Вихідний'
                            : activeClasses.length > 0
                            ? formatPairsCount(activeClasses.length)
                            : 'Немає пар'}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                      </div>
                    </button>

                    {holidayItem ? (
                      <div className="px-3.5 py-3 text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-50/40 dark:bg-amber-950/20">
                        {holidayItem.name || 'Вихідний / Святковий день'}
                      </div>
                    ) : orderedItems.length === 0 ? (
                      <div className="px-3.5 py-3 text-xs text-slate-400 dark:text-slate-500 font-medium">
                        Пар за розкладом немає
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {orderedItems.map((item) => {
                          const slot = slotById.get(item.slotId) || slots.find((s) => s.id === item.slotId);
                          const video = getVideoLinkInfo(item);
                          const videoLabel =
                            video.type === 'zoom'
                              ? 'Zoom'
                              : video.type === 'meet'
                              ? 'Meet'
                              : video.type === 'teams'
                              ? 'Teams'
                              : '';
                          const isCurrent = info.isToday && currentActivePairId === item.id;
                          const isInactive =
                            item.exceptionStatus === 'cancelled' || item.exceptionStatus === 'moved_out';

                          return (
                            <div
                              key={`${day.id}-${item.id}`}
                              onClick={() => {
                                if (canEditSchedule && isEditMode) {
                                  onEdit(item, info.dateStr);
                                }
                              }}
                              className={`px-3.5 py-2.5 flex items-start gap-3 transition-colors ${
                                isCurrent
                                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                                  : isInactive
                                  ? 'opacity-55 bg-slate-50/50 dark:bg-slate-900/50'
                                  : ''
                              } ${canEditSchedule && isEditMode ? 'cursor-pointer active:bg-slate-100 dark:active:bg-slate-800/70' : ''}`}
                            >
                              {/* Time column */}
                              <div className="w-[74px] shrink-0 pt-0.5">
                                <div className={`text-[11px] font-extrabold ${
                                  isCurrent ? 'text-brand-green dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'
                                }`}>
                                  {item.slotId} пара
                                </div>
                                {slot && (
                                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums leading-tight mt-0.5">
                                    {slot.start}–{slot.end}
                                  </div>
                                )}
                              </div>

                              {/* Subject details */}
                              <div className="flex-1 min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className={`text-xs font-bold text-slate-900 dark:text-white leading-snug break-words ${
                                    isInactive ? 'line-through' : ''
                                  }`}>
                                    {item.name}
                                  </span>
                                  {isParityEnabled && item.weekType !== 'all' && (
                                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                      {getWeekTypeShortLabel(item.weekType, institutionType)}
                                    </span>
                                  )}
                                  {item.exceptionStatus === 'cancelled' && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[10px] font-bold">
                                      Скасовано
                                    </span>
                                  )}
                                  {item.exceptionStatus === 'moved_out' && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                      Перенесено
                                    </span>
                                  )}
                                  {item.exceptionStatus === 'moved_in' && (
                                    <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-bold">
                                      Перенос
                                    </span>
                                  )}
                                  {item.exceptionStatus === 'extra' && (
                                    <span className="px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-700 dark:text-purple-300 text-[10px] font-bold">
                                      Разова
                                    </span>
                                  )}
                                </div>

                                {(item.teacher || item.room) && (
                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                    {item.teacher && (
                                      <span className="inline-flex items-center gap-1 min-w-0 truncate max-w-full">
                                        <User className="w-3 h-3 shrink-0" />
                                        <span className="truncate">{item.teacher}</span>
                                      </span>
                                    )}
                                    {item.room && (
                                      <span className="inline-flex items-center gap-1 shrink-0">
                                        <MapPin className="w-3 h-3 shrink-0" />
                                        <span>{item.room}</span>
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* Video / Edit quick action */}
                              {video.url && !isInactive && (
                                <a
                                  href={video.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="px-2.5 py-1.5 rounded-xl bg-brand-green/10 hover:bg-brand-green text-brand-green hover:text-white dark:text-emerald-400 text-[11px] font-bold inline-flex items-center gap-1 transition-colors shrink-0"
                                  title={`Підключитися: ${videoLabel}`}
                                >
                                  <Video className="w-3.5 h-3.5" />
                                  <span>{videoLabel}</span>
                                </a>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Parallel Synchronized Schedule Grid (Desktop always, Mobile only when explicitly switched to 'Таблиця') */}
      <div className={`overflow-x-auto pb-6 ${mobileViewMode === 'grid' && mobileGridLayout === 'matrix' ? 'block' : 'hidden md:block'}`}>
        <div className={`${activeDays.length === 6 ? 'min-w-[1430px] md:min-w-[1680px] grid-cols-[78px_repeat(6,minmax(215px,1fr))] md:grid-cols-[130px_repeat(6,minmax(250px,1fr))]' : 'min-w-[1190px] md:min-w-[1400px] grid-cols-[78px_repeat(5,minmax(215px,1fr))] md:grid-cols-[130px_repeat(5,minmax(250px,1fr))]'} grid gap-3 md:gap-4`}>
          
          {/* Top-Left Corner Cell */}
          <div 
            onClick={() => onOpenBellsModal?.()}
            className={`sticky left-0 z-20 p-2 md:p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 flex flex-col items-center justify-center text-center transition-all shadow-sm ${
              onOpenBellsModal ? 'cursor-pointer hover:border-teal-500/60 hover:bg-teal-50/20 group' : ''
            }`}
            title={onOpenBellsModal ? "Натисніть для зміни розкладу дзвінків" : undefined}
          >
            <Clock className="w-4 h-4 text-brand-green dark:text-emerald-400 mb-1 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Час</span>
          </div>

          {/* Day Headers */}
          {activeDays.map((day) => {
            const info = dayMetaByDay[day.id];
            const isToday = info.isToday;
            const hasCustomSlots = dayTimeSlots && dayTimeSlots[day.id] && dayTimeSlots[day.id]!.length > 0;

            return (
              <div
                key={day.id}
                className={`p-3.5 rounded-2xl text-center transition-all ${
                  isToday 
                    ? 'bg-brand-green dark:bg-gradient-to-b dark:from-[#0e3d29] dark:to-[#0a2e20] text-white border border-brand-green/80 dark:border-emerald-400/40 shadow-md shadow-brand-green/20 dark:shadow-dark-glow-emerald ring-2 ring-brand-green/30 dark:ring-emerald-400/25' 
                    : 'bg-white dark:bg-surface-dark1 text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-white/[0.08]'
                }`}
              >
                <div className="flex items-center justify-center gap-1.5 font-bold text-sm">
                  <span>{day.name}</span>
                  {hasCustomSlots && (
                    <span className={`text-[9px] uppercase font-black px-1.5 py-0.5 rounded-md ${
                      isToday ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}>
                      Свій час
                    </span>
                  )}
                  {isToday && (
                    <span className="text-[9px] bg-white/20 text-white uppercase font-black px-1.5 py-0.5 rounded-md">
                      Сьогодні
                    </span>
                  )}
                </div>
                <div className={`text-[11px] mt-0.5 font-semibold tabular-nums ${isToday ? 'text-emerald-100' : 'text-slate-400'}`}>
                  {info.shortDate} • {day.shortName}
                </div>
                {schedule.some(s => s.day === day.id && s.subgroupId) && (
                  <div className="mt-1.5 flex items-center justify-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowAllWednesdayElectives(!showAllWednesdayElectives);
                      }}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-lg transition-all cursor-pointer ${
                        showAllWednesdayElectives || !selectedElectiveId || selectedElectiveId === 'all'
                          ? 'bg-purple-600 text-white shadow-sm'
                          : isToday
                          ? 'bg-white/20 text-white hover:bg-white/30'
                          : 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-800'
                      }`}
                      title="Перемкнути між вашою підгрупою та всіма"
                    >
                      <span>{showAllWednesdayElectives || !selectedElectiveId || selectedElectiveId === 'all' ? 'Всі підгрупи ▾' : 'Моя підгрупа ✓'}</span>
                    </button>
                  </div>
                )}
                {canEditSchedule && isEditMode && onClearDay && (() => {
                  const targetDay =
                    day.id === 'sat' && saturdayConfig?.mode === 'duplicate'
                      ? saturdayMappedDay || 'wed'
                      : day.id;
                  const dayPairsCount = schedule.filter(item => item.day === targetDay).length;
                  if (dayPairsCount === 0) return null;
                  return (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm(`Очистити всі ${dayPairsCount} пар на ${day.name}? Посилання на пари залишаться збереженими в каталозі предметів.`)) {
                          onClearDay(targetDay);
                        }
                      }}
                      className={`mt-1.5 text-[10px] font-bold px-2 py-0.5 rounded-lg transition-all mx-auto flex items-center justify-center gap-1 cursor-pointer ${
                        isToday
                          ? 'bg-red-500/30 text-white hover:bg-red-500/50'
                          : 'bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100'
                      }`}
                      title={`Очистити всі пари на ${day.name}`}
                    >
                      <span>Очистити ({dayPairsCount})</span>
                    </button>
                  );
                })()}
              </div>
            );
          })}

          {/* Time Slot Rows (Strictly parallel row alignment) */}
          {allRowSlots.map((slot) => {
            return (
              <React.Fragment key={slot.id}>
                {/* 1. Time Slot Column Cell */}
                <div 
                  onClick={() => onOpenBellsModal?.()}
                  className={`sticky left-0 z-10 flex flex-col items-center justify-center p-3.5 rounded-2xl bg-white dark:bg-surface-dark1 border border-slate-200/80 dark:border-white/[0.08] text-center shadow-sm h-full min-h-[145px] transition-all ${
                    onOpenBellsModal ? 'cursor-pointer hover:border-teal-500/60 hover:bg-teal-50/10 group' : ''
                  }`}
                  title={onOpenBellsModal ? "Натисніть для зміни розкладу дзвінків" : undefined}
                >
                  {/* Pair Number Pill */}
                  <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-surface-dark2 border border-slate-200/70 dark:border-white/[0.08] mb-2.5 shadow-sm group-hover:border-teal-400/50 transition-colors">
                    <span className="font-source font-bold text-sm text-brand-green dark:text-emerald-400">
                      {slot.id}
                    </span>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      пара
                    </span>
                  </div>

                  {/* Time Digits in Source Code Pro */}
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="font-source font-bold text-base text-slate-900 dark:text-white tracking-wider">
                      {slot.start}
                    </span>
                    <div className="w-3 h-0.5 rounded-full bg-slate-200 dark:bg-slate-700 my-0.5" />
                    <span className="font-source font-semibold text-xs text-slate-500 dark:text-slate-400 tracking-wider">
                      {slot.end}
                    </span>
                    {slot.diffMinutes !== undefined && slot.diffMinutes !== 0 && (
                      <span className="text-[10px] text-brand-green dark:text-emerald-400 font-medium mt-1 font-mono">
                        Київ {slot.kyivStart}
                      </span>
                    )}
                  </div>
                </div>

                {/* 2. Days Cells for this slot */}
                {activeDays.map((day) => {
                  const info = dayMetaByDay[day.id];
                  const targetDay = info.targetDay;
                  const daySlots = getTimeSlotsForDay(targetDay, slots, dayTimeSlots);
                  const effectiveSlot = daySlots.find(s => s.id === slot.id) || slot;
                  const dayResolved = resolvedByDay[day.id] || [];
                  const slotItems = dayResolved.filter((item) => item.slotId === slot.id);
                  const activeSlotItems = slotItems.filter(
                    (item) => item.exceptionStatus !== 'cancelled' && item.exceptionStatus !== 'moved_out'
                  );
                  const isToday = info.isToday;

                  return (
                    <div 
                      key={`${day.id}-${slot.id}`} 
                      className={`h-full min-h-[145px] rounded-2xl flex flex-col ${
                        isToday ? 'p-0.5 rounded-2xl' : ''
                      }`}
                    >
                      {slotItems.length > 0 ? (
                        <div className="flex flex-col gap-2 h-full">
                          {slotItems.map((item) => (
                            <div key={item.id} className="flex-1 h-full">
                              <SubjectCard
                                item={item}
                                slot={effectiveSlot}
                                isCurrent={isToday && currentActivePairId === item.id}
                                onEdit={(it) => canEditSchedule && onEdit(it, info.dateStr)}
                                onManageException={
                                  canEditSchedule && onManageException
                                    ? (it) => onManageException(it, info.dateStr)
                                    : undefined
                                }
                                onRemoveException={canEditSchedule ? onRemoveException : undefined}
                                isEditMode={canEditSchedule && isEditMode}
                              />
                            </div>
                          ))}
                          {canEditSchedule && isEditMode && isParityEnabled && activeSlotItems.length === 1 && !activeSlotItems[0].exceptionStatus && activeSlotItems[0].weekType !== 'all' && (
                            <button
                              type="button"
                              onClick={() => {
                                const oppositeWeek: WeekType = activeSlotItems[0].weekType === 'num' ? 'denom' : 'num';
                                onAddSlot(targetDay, slot.id, oppositeWeek, defaultSubgroupArg);
                              }}
                              className="w-full py-1.5 px-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-brand-green hover:bg-emerald-50/20 text-slate-500 hover:text-brand-green dark:hover:text-emerald-400 text-[10px] font-bold flex items-center justify-center gap-1 transition-all mt-auto cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Додати ({getWeekTypeLabel(activeSlotItems[0].weekType === 'num' ? 'denom' : 'num', institutionType)})</span>
                            </button>
                          )}
                          {canEditSchedule && isEditMode && subgroups.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const preselectedWeek: WeekType = filterWeek === 'num' ? 'num' : filterWeek === 'denom' ? 'denom' : 'all';
                                onAddSlot(targetDay, slot.id, preselectedWeek, undefined);
                              }}
                              className="w-full py-1.5 px-2 rounded-xl border border-dashed border-purple-300 dark:border-purple-700/80 hover:border-purple-500 hover:bg-purple-50/20 text-purple-600 dark:text-purple-300 text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Інша підгрупа</span>
                            </button>
                          )}
                        </div>
                      ) : (
                        /* Empty Slot - Clean & Parallel */
                        (canEditSchedule && isEditMode) ? (
                          <div className="h-full min-h-[145px] flex flex-col gap-1.5">
                            <div
                              onClick={() => {
                                const preselectedWeek: WeekType = filterWeek === 'num' ? 'num' : filterWeek === 'denom' ? 'denom' : 'all';
                                onAddSlot(targetDay, slot.id, preselectedWeek, defaultSubgroupArg);
                              }}
                              className="group flex-1 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 hover:border-brand-green/60 dark:hover:border-emerald-500/60 hover:bg-emerald-50/20 dark:hover:bg-emerald-950/20 flex flex-col items-center justify-center cursor-pointer transition-all p-2"
                              title={`Додати пару на ${day.name}, ${effectiveSlot.label} (${effectiveSlot.start} – ${effectiveSlot.end})`}
                            >
                              <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 group-hover:bg-brand-green group-hover:text-white flex items-center justify-center text-slate-400 transition-colors mb-1">
                                <Plus className="w-3.5 h-3.5" />
                              </div>
                              <span className="text-[11px] font-semibold text-slate-400 group-hover:text-brand-green dark:group-hover:text-emerald-400 transition-colors">
                                + Постійна пара
                              </span>
                            </div>
                            {onAddExtraClass && (
                              <button
                                type="button"
                                onClick={() => onAddExtraClass(info.dateStr, slot.id)}
                                className="py-1.5 px-2 rounded-xl border border-dashed border-purple-300/80 dark:border-purple-800/70 hover:border-purple-500 hover:bg-purple-50/20 dark:hover:bg-purple-950/20 text-[10px] font-bold text-purple-600 dark:text-purple-300 flex items-center justify-center gap-1 transition-all cursor-pointer"
                              >
                                <CalendarPlus className="w-3 h-3" />
                                <span>Разова ({info.shortDate})</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          /* Non-edit mode: subtle, quiet empty space keeping row height uniform */
                          <div className="h-full min-h-[145px] rounded-2xl border border-dashed border-slate-200/50 dark:border-slate-800/40 bg-slate-50/30 dark:bg-slate-900/20 flex items-center justify-center text-slate-300 dark:text-slate-700/60 select-none">
                            <span className="text-xs font-light tracking-wide">—</span>
                          </div>
                        )
                      )}
                    </div>
                  );
                })}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
};
