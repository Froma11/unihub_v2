import React from 'react';
import { ChevronRight, Calendar } from 'lucide-react';
import { SubjectItem, DayOfWeek, ActiveClassInfo, TimeSlot, SaturdayConfig } from '../types';
import { TIME_SLOTS, DAYS } from '../utils/scheduleConstants';
import { getDayOfWeekKey, getMappedDayUkrainianLabel, getWeekTypeLabel } from '../utils/scheduleUtils';
import { SubjectCard } from './SubjectCard';

interface TodayTimelineProps {
  schedule: SubjectItem[];
  effectiveDate: Date;
  currentWeekType: 'num' | 'denom';
  activeClassInfo: ActiveClassInfo;
  onEdit: (item: SubjectItem) => void;
  onViewAllWeek: () => void;
  isEditMode?: boolean;
  timeSlots?: TimeSlot[];
  saturdayConfig?: SaturdayConfig;
  saturdayMappedDay?: DayOfWeek | null;
  isParityEnabled?: boolean;
  selectedElectiveId?: string;
}

export const TodayTimeline: React.FC<TodayTimelineProps> = ({
  schedule,
  effectiveDate,
  currentWeekType,
  activeClassInfo,
  onEdit,
  onViewAllWeek,
  isEditMode = false,
  timeSlots,
  saturdayConfig,
  saturdayMappedDay,
  isParityEnabled = true,
  selectedElectiveId,
}) => {
  const dayKey = getDayOfWeekKey(effectiveDate, saturdayConfig);
  const targetDay =
    dayKey === 'sat'
      ? (saturdayConfig?.mode === 'duplicate' ? (saturdayMappedDay || 'wed') : 'sat')
      : dayKey;
  const currentDayMeta = DAYS.find(d => d.id === dayKey);

  const todayClasses = React.useMemo(() => {
    if (dayKey === 'weekend') return [];
    return schedule
      .filter(item => {
        if (item.day !== targetDay) return false;
        if (isParityEnabled && item.weekType !== 'all' && item.weekType !== currentWeekType) return false;
        if (selectedElectiveId && selectedElectiveId !== 'all' && item.subgroupId && item.subgroupId !== selectedElectiveId) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.slotId - b.slotId);
  }, [schedule, dayKey, targetDay, currentWeekType, isParityEnabled, selectedElectiveId]);

  const currentMinutes = effectiveDate.getHours() * 60 + effectiveDate.getMinutes();

  return (
    <div className="rounded-3xl bg-white dark:bg-surface-dark1/95 backdrop-blur-md border border-slate-200/80 dark:border-white/[0.08] p-4 sm:p-6 shadow-card">
      <div className="flex items-start sm:items-center justify-between gap-3 mb-5 sm:mb-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
              Розклад на сьогодні ({dayKey === 'sat' ? `Субота (${getMappedDayUkrainianLabel(saturdayMappedDay)})` : (currentDayMeta?.name || 'Вихідний')})
            </h3>
            <span className="shrink-0 whitespace-nowrap text-xs px-2.5 py-0.5 rounded-full bg-brand-lightGreen dark:bg-emerald-950/40 text-brand-green dark:text-emerald-400 font-bold border border-brand-green/20">
              {todayClasses.length} {todayClasses.length === 1 ? 'пара' : todayClasses.length > 4 ? 'пар' : 'пари'}
            </span>
          </div>
          {isParityEnabled && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Тиждень: <span className="font-semibold text-slate-700 dark:text-slate-300">{getWeekTypeLabel(currentWeekType)}</span>
            </p>
          )}
        </div>

        <button
          onClick={onViewAllWeek}
          className="shrink-0 whitespace-nowrap text-xs font-bold text-brand-green dark:text-emerald-400 hover:text-emerald-700 flex items-center gap-1 transition-colors pt-0.5 sm:pt-0"
        >
          <span>Весь тиждень</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {todayClasses.length === 0 ? (
        <div className="py-12 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
          <Calendar className="w-10 h-10 text-slate-300 dark:text-slate-400 mx-auto mb-2" />
          <p className="font-semibold text-sm text-slate-700 dark:text-slate-300">
            Сьогодні немає запланованих занять
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Відпочивайте або перегляньте повний розклад на тиждень
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {todayClasses.map((item) => {
            const slots = timeSlots || TIME_SLOTS;
            const slot = slots.find(s => s.id === item.slotId);
            const isOngoing = activeClassInfo.state === 'ongoing' && activeClassInfo.currentClass?.id === item.id;
            const isPassed = slot ? currentMinutes >= slot.endMinutes : false;

            return (
              <div key={item.id}>
                <SubjectCard
                  item={item}
                  slot={slot}
                  isCurrent={isOngoing}
                  isPassed={isPassed}
                  onEdit={onEdit}
                  isEditMode={isEditMode}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
