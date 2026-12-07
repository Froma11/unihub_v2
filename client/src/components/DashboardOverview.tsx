import React, { useState } from 'react';
import { 
  Video, 
  Calendar, 
  Globe,
  ChevronRight,
  Megaphone,
  Pin,
  Plus,
  X,
  FileCheck2,
  Sun,
} from 'lucide-react';
import { AcademicPeriodMode, SubjectItem, ActiveClassInfo, TimeSlot, DayOfWeek, SaturdayConfig, GroupAnnouncement, ScheduleException, ResolvedSubjectItem } from '../types';
import { TIME_SLOTS } from '../utils/scheduleConstants';
import { formatPairsCount, getDayOfWeekKey, getMappedDayUkrainianLabel, getWeekTypeLabel, resolveDateSchedule } from '../utils/scheduleUtils';
import { LivePairWidget } from './LivePairWidget';
import { TodayTimeline } from './TodayTimeline';
import { BottomSheetModal } from './BottomSheetModal';
import { UseTimezoneReturn } from '../hooks/useTimezone';
import { haptics } from '../utils/haptics';

interface DashboardOverviewProps {
  schedule: SubjectItem[];
  scheduleExceptions?: ScheduleException[];
  effectiveDate: Date;
  currentWeekType: 'num' | 'denom';
  activeClassInfo: ActiveClassInfo;
  onEditSubject: (subject: ResolvedSubjectItem) => void;
  onManageException?: (subject: ResolvedSubjectItem) => void;
  onRemoveException?: (exceptionId: string) => void;
  onViewAllWeek: () => void;
  onNavigateLinks?: () => void;
  onNavigateNotes?: () => void;
  onNavigateTeachers?: () => void;
  onNavigateAnnouncements?: () => void;
  showScheduleModule?: boolean;
  showLinksModule?: boolean;
  showAnnouncementsModule?: boolean;
  announcements?: GroupAnnouncement[];
  canManageAnnouncements?: boolean;
  onQuickSimulate: (time: string) => void;
  isSimulating: boolean;
  onResetSimulate: () => void;
  isEditMode?: boolean;
  timeSlots?: TimeSlot[];
  timezone?: UseTimezoneReturn;
  onOpenTimezoneModal?: () => void;
  saturdayConfig?: SaturdayConfig;
  saturdayMappedDay?: DayOfWeek | null;
  onOpenSaturdayModal?: () => void;
  isParityEnabled?: boolean;
  canEditSchedule?: boolean;
  onOpenElectivesModal?: () => void;
  selectedElectiveName?: string;
  selectedElectiveId?: string;
  academicMode?: AcademicPeriodMode;
}

function formatRelativeTimeUk(timestamp: number): string {
  if (!timestamp) return '';
  const diffMs = Date.now() - timestamp;
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  if (diffMinutes < 1) return 'Щойно';
  if (diffMinutes < 60) return `${diffMinutes} хв тому`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} год тому`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} дн тому`;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  schedule,
  scheduleExceptions = [],
  effectiveDate,
  currentWeekType,
  activeClassInfo,
  onEditSubject,
  onManageException,
  onRemoveException,
  onViewAllWeek,
  onNavigateLinks,
  onNavigateNotes,
  onNavigateTeachers: _onNavigateTeachers,
  onNavigateAnnouncements,
  showScheduleModule = true,
  showLinksModule = true,
  showAnnouncementsModule = true,
  announcements = [],
  canManageAnnouncements = false,
  onQuickSimulate,
  isSimulating,
  onResetSimulate,
  isEditMode = false,
  canEditSchedule = false,
  timeSlots,
  timezone,
  onOpenTimezoneModal,
  saturdayConfig,
  saturdayMappedDay,
  onOpenSaturdayModal,
  isParityEnabled = true,
  onOpenElectivesModal,
  selectedElectiveName,
  selectedElectiveId,
  academicMode = 'study',
}) => {
  const currentDayKey = getDayOfWeekKey(effectiveDate, saturdayConfig);
  const slots = timeSlots || TIME_SLOTS;

  const [selectedAnnouncement, setSelectedAnnouncement] = useState<GroupAnnouncement | null>(null);

  const sortedAnnouncements = React.useMemo(() => {
    return [...(announcements || [])].sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }, [announcements]);

  const recentAnnouncements = React.useMemo(() => {
    return sortedAnnouncements.slice(0, 3);
  }, [sortedAnnouncements]);

  // Today's active classes count (accounting for cancellations, reschedules & one-off extras)
  const todayClasses = React.useMemo(() => {
    return resolveDateSchedule(
      schedule,
      scheduleExceptions,
      effectiveDate,
      currentWeekType,
      saturdayConfig,
      isParityEnabled,
      selectedElectiveId,
      false
    ).filter((item) => !item.isHoliday);
  }, [schedule, scheduleExceptions, effectiveDate, currentWeekType, saturdayConfig, isParityEnabled, selectedElectiveId]);

  // Unique subjects count & unique Zoom/Meet links configured (no duplicate slots)
  const { totalUniqueSubjects, videoConfiguredCount } = React.useMemo(() => {
    const map = new Map<string, { hasVideo: boolean }>();
    schedule
      .filter(item => !item.isHoliday)
      .forEach(item => {
        const key = item.name.trim().toLowerCase();
        const has = !!(item.zoomUrl || item.meetUrl || item.teamsUrl);
        if (!map.has(key)) {
          map.set(key, { hasVideo: has });
        } else if (!map.get(key)!.hasVideo && has) {
          map.get(key)!.hasVideo = true;
        }
      });
    const uniqueList = Array.from(map.values());
    return {
      totalUniqueSubjects: uniqueList.length,
      videoConfiguredCount: uniqueList.filter(s => s.hasVideo).length,
    };
  }, [schedule]);

  const currentMinutes = effectiveDate.getHours() * 60 + effectiveDate.getMinutes();

  // Completed classes today
  const finishedClassesCount = React.useMemo(() => {
    return todayClasses.filter(item => {
      const slot = slots.find(s => s.id === item.slotId);
      return slot ? currentMinutes >= slot.endMinutes : false;
    }).length;
  }, [todayClasses, slots, currentMinutes]);

  // Formatted date in Ukrainian
  const formattedToday = React.useMemo(() => {
    const monthNamesUk = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
    const dayNamesUk = ['Неділя', 'Понеділок', 'Вівторок', 'Середа', 'Четвер', "П'ятниця", 'Субота'];
    const dayTitle = currentDayKey === 'sat'
      ? `Субота (${getMappedDayUkrainianLabel(saturdayMappedDay)})`
      : dayNamesUk[effectiveDate.getDay()];
    return `${dayTitle}, ${effectiveDate.getDate()} ${monthNamesUk[effectiveDate.getMonth()]}`;
  }, [effectiveDate, currentDayKey, saturdayMappedDay]);

  return (
    <div className="space-y-6 max-w-[1580px] mx-auto w-full">
      {/* Timezone adaptation alert if student is abroad */}
      {timezone && timezone.metadata.diffMinutesFromKyiv !== 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-900 dark:text-amber-200 shadow-sm">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              Ви переглядаєте розклад за часом: <strong>{timezone.metadata.flag} {timezone.metadata.cityName}</strong> ({timezone.metadata.diffLabel}). Час пар адаптовано!
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] text-amber-800 dark:text-amber-300">
              Київський час: {timezone.currentKyivTimeStr}
            </span>
            {onOpenTimezoneModal && (
              <button
                type="button"
                onClick={onOpenTimezoneModal}
                className="font-bold underline cursor-pointer hover:opacity-80"
              >
                Змінити
              </button>
            )}
          </div>
        </div>
      )}

      {/* Academic Period Mode Banner (Session / Vacation) */}
      {academicMode === 'session' && (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-rose-500/10 dark:from-amber-950/60 dark:via-orange-950/40 dark:to-slate-900 border border-amber-500/35 px-5 py-4 sm:px-6 sm:py-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/25 shrink-0">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                <span>Зараз іде сесія</span>
              </div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                Період заліків, іспитів та консультацій
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Перевіряйте актуальні оголошення та замітки групи щодо часу здачі та посилань.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {showAnnouncementsModule && onNavigateAnnouncements && (
              <button
                type="button"
                onClick={() => {
                  haptics.selection();
                  onNavigateAnnouncements();
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Оголошення
              </button>
            )}
            {onNavigateNotes && (
              <button
                type="button"
                onClick={() => {
                  haptics.selection();
                  onNavigateNotes();
                }}
                className="px-3.5 py-2 rounded-xl bg-white/80 dark:bg-slate-800 border border-amber-500/30 text-amber-800 dark:text-amber-200 hover:border-amber-500 text-xs font-bold transition-colors cursor-pointer"
              >
                Замітки
              </button>
            )}
          </div>
        </div>
      )}

      {academicMode === 'vacation' && !showScheduleModule && (
        <div className="rounded-3xl bg-gradient-to-r from-sky-500/15 via-cyan-500/10 to-emerald-500/10 dark:from-sky-950/60 dark:via-cyan-950/40 dark:to-slate-900 border border-sky-500/35 px-5 py-4 sm:px-6 sm:py-5 shadow-sm flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-sky-500 text-white flex items-center justify-center shadow-md shadow-sky-500/25 shrink-0">
            <Sun className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-black uppercase tracking-wider text-sky-700 dark:text-sky-300">
              Зараз канікули
            </div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              Навчання на паузі — гарного відпочинку!
            </h3>
          </div>
        </div>
      )}

      {/* 2-Column Responsive Dashboard Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        
        {/* ================= LEFT MAIN COLUMN (65% on desktop) ================= */}
        {showScheduleModule && (
          <div className="xl:col-span-8 space-y-6 w-full">
            {/* 1. Live Active Pair Widget (Current pair & countdown, next class handled in sidebar) */}
            <LivePairWidget
              activeInfo={activeClassInfo}
              onEdit={onEditSubject}
              onQuickSimulate={onQuickSimulate}
              isSimulating={isSimulating}
              onResetSimulate={onResetSimulate}
              todayClasses={todayClasses}
              timeSlots={timeSlots}
              hideNextClassCard={true}
              canEditSchedule={canEditSchedule}
              onOpenElectivesModal={onOpenElectivesModal}
              selectedElectiveName={selectedElectiveName}
              academicMode={academicMode}
            />

            {/* 2. Today's Timeline with properly proportioned cards */}
            <TodayTimeline
              schedule={schedule}
              scheduleExceptions={scheduleExceptions}
              effectiveDate={effectiveDate}
              currentWeekType={currentWeekType}
              activeClassInfo={activeClassInfo}
              onEdit={onEditSubject}
              onManageException={onManageException}
              onRemoveException={onRemoveException}
              onViewAllWeek={onViewAllWeek}
              isEditMode={isEditMode}
              timeSlots={timeSlots}
              saturdayConfig={saturdayConfig}
              saturdayMappedDay={saturdayMappedDay}
              isParityEnabled={isParityEnabled}
              selectedElectiveId={selectedElectiveId}
            />
          </div>
        )}

        {/* ================= RIGHT SIDEBAR COLUMN (35% on desktop) ================= */}
        <div className={`${showScheduleModule ? 'xl:col-span-4' : 'xl:col-span-12'} space-y-5 w-full min-w-0`}>
          
          {/* 1. Group Announcements Widget */}
          {showAnnouncementsModule && (
          <div className="rounded-3xl bg-white dark:bg-surface-dark1 border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6 shadow-card space-y-4 min-w-0 overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-brand-green dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 truncate">
                    Оголошення
                  </h4>
                  <span className="text-[10px] font-bold text-slate-400">
                    Усього: <strong className="text-brand-green dark:text-emerald-400 font-mono">{sortedAnnouncements.length}</strong>
                  </span>
                </div>
              </div>

              {onNavigateAnnouncements && (
                <button
                  type="button"
                  onClick={() => {
                    haptics.selection();
                    onNavigateAnnouncements();
                  }}
                  className="text-xs font-bold text-brand-green dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 flex items-center gap-0.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <span>Усі оголошення</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {recentAnnouncements.length > 0 ? (
              <div className="space-y-2.5 pt-1 min-w-0">
                {recentAnnouncements.map((item) => {
                  const badgeCls =
                    item.priority === 'urgent'
                      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25'
                      : item.priority === 'important'
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25'
                      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25';
                  const priorityLabel =
                    item.priority === 'urgent' ? 'Терміново' : item.priority === 'important' ? 'Важливо' : 'Оголошення';

                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        haptics.selection();
                        setSelectedAnnouncement(item);
                      }}
                      className="p-3 sm:p-3.5 rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/60 dark:bg-surface-dark2 hover:border-brand-green/50 hover:bg-emerald-50/20 dark:hover:bg-surface-dark3 transition-all cursor-pointer group space-y-1.5 min-w-0 overflow-hidden active:scale-[0.99]"
                    >
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                          <span className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wide border ${badgeCls}`}>
                            {priorityLabel}
                          </span>
                          {item.isPinned && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                              <Pin className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400 shrink-0 whitespace-nowrap">
                          {formatRelativeTimeUk(item.createdAt)}
                        </span>
                      </div>

                      <h5 className="text-xs font-black text-slate-900 dark:text-white line-clamp-2 break-words [overflow-wrap:anywhere] leading-snug group-hover:text-brand-green dark:group-hover:text-emerald-400 transition-colors">
                        {item.title}
                      </h5>

                      {item.content && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 break-words [overflow-wrap:anywhere] leading-relaxed">
                          {item.content}
                        </p>
                      )}

                      <div className="text-[10px] text-slate-400 font-medium truncate">
                        {item.authorNickname}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-6 px-4 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Поки що немає оголошень
                </p>
                <p className="text-[11px] text-slate-400">
                  Тут з’являться важливі повідомлення від старости та модераторів
                </p>
                {canManageAnnouncements && onNavigateAnnouncements && (
                  <button
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      onNavigateAnnouncements();
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold transition-all cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Створити оголошення</span>
                  </button>
                )}
              </div>
            )}
          </div>
          )}

          {/* 2. Today's Summary & Progress Card */}
          <div className="rounded-3xl bg-white dark:bg-surface-dark1 border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block mb-0.5">
                  Сьогодні
                </span>
                <span className="text-sm font-black text-slate-900 dark:text-white">
                  {formattedToday}
                </span>
              </div>
              {showScheduleModule && isParityEnabled && (
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-brand-lightGreen dark:bg-emerald-950/50 text-brand-green dark:text-emerald-400 border border-brand-green/20">
                  {getWeekTypeLabel(currentWeekType)}
                </span>
              )}
            </div>

            {/* Metrics grid */}
            {(showScheduleModule || showLinksModule) && (
            <div className={`grid gap-3 pt-1 ${showScheduleModule && showLinksModule ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {showScheduleModule && (
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/80/80">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 text-xs mb-1">
                  <Calendar className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400 shrink-0" />
                  <span className="font-semibold text-[11px]">Пар сьогодні</span>
                </div>
                <div className="text-xl font-black text-slate-900 dark:text-white">
                  {formatPairsCount(todayClasses.length)}
                </div>
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  {currentDayKey === 'weekend' ? 'Вихідний' : 'Навчальний день'}
                </span>
              </div>
              )}

              {showLinksModule && onNavigateLinks && (
              <div 
                onClick={onNavigateLinks}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/80/80 hover:border-brand-green/40 transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 text-xs mb-1">
                  <Video className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                  <span className="font-semibold text-[11px]">Відеолінки</span>
                </div>
                <div className="text-xl font-black text-slate-900 dark:text-white group-hover:text-brand-green dark:group-hover:text-emerald-400 transition-colors">
                  {videoConfiguredCount} <span className="text-xs font-semibold text-slate-400">/ {totalUniqueSubjects}</span>
                </div>
                <span className="text-[10px] font-semibold text-slate-500 group-hover:text-brand-green dark:group-hover:text-emerald-400 transition-colors flex items-center gap-0.5">
                  <span>Zoom / Meet</span>
                  <ChevronRight className="w-3 h-3" />
                </span>
              </div>
              )}
            </div>
            )}

            {/* Daily progress line if classes exist today */}
            {showScheduleModule && todayClasses.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
                  <span>Прогрес дня:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {finishedClassesCount} з {todayClasses.length} {todayClasses.length === 1 ? 'пари' : 'пар'} ({Math.round((finishedClassesCount / todayClasses.length) * 100)}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div 
                    className="h-full bg-brand-green rounded-full transition-all duration-500"
                    style={{ width: `${Math.round((finishedClassesCount / todayClasses.length) * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </div>


        </div>

      </div>

      {/* Full Announcement Bottom Sheet Modal */}
      <BottomSheetModal
        isOpen={Boolean(selectedAnnouncement)}
        onClose={() => setSelectedAnnouncement(null)}
        maxWidthClass="max-w-xl"
        zIndexClass="z-[140]"
        ariaLabel="Деталі оголошення"
      >
        {selectedAnnouncement && (
          <div className="p-6 sm:p-7 space-y-4 max-h-[85vh] overflow-y-auto min-w-0">
            <div data-sheet-header="true" className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5 select-none gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-extrabold uppercase tracking-wide border ${
                  selectedAnnouncement.priority === 'urgent'
                    ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60'
                    : selectedAnnouncement.priority === 'important'
                    ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                    : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                }`}>
                  {selectedAnnouncement.priority === 'urgent' ? 'Терміново' : selectedAnnouncement.priority === 'important' ? 'Важливо' : 'Оголошення'}
                </span>
                {selectedAnnouncement.isPinned && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-xs font-bold">
                    <Pin className="w-3 h-3" /> Закріплено
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedAnnouncement(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-snug break-words [overflow-wrap:anywhere]">
              {selectedAnnouncement.title}
            </h2>

            {selectedAnnouncement.content && (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/80 text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                {selectedAnnouncement.content}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 text-xs text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                {selectedAnnouncement.authorNickname}
              </span>
              <span className="shrink-0">{formatRelativeTimeUk(selectedAnnouncement.createdAt)}</span>
            </div>

            {onNavigateAnnouncements && (
              <button
                type="button"
                onClick={() => {
                  setSelectedAnnouncement(null);
                  onNavigateAnnouncements();
                }}
                className="w-full py-3 rounded-2xl bg-brand-green hover:bg-emerald-700 text-white font-bold text-xs transition-all cursor-pointer"
              >
                Перейти до всіх оголошень
              </button>
            )}
          </div>
        )}
      </BottomSheetModal>
    </div>
  );
};
