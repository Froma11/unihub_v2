import React, { useState } from 'react';
import { 
  Video, 
  Calendar, 
  Clock, 
  Globe, 
  ChevronRight,
  ShoppingBag,
  Plus,
  Send,
  X
} from 'lucide-react';
import { SubjectItem, ActiveClassInfo, TimeSlot, DayOfWeek, SaturdayConfig, MarketplaceItem } from '../types';
import { TIME_SLOTS } from '../utils/scheduleConstants';
import { getDayOfWeekKey, getMappedDayUkrainianLabel, getWeekTypeLabel } from '../utils/scheduleUtils';
import { LivePairWidget } from './LivePairWidget';
import { TodayTimeline } from './TodayTimeline';
import { BottomSheetModal } from './BottomSheetModal';
import { UseTimezoneReturn } from '../hooks/useTimezone';
import { haptics } from '../utils/haptics';
import { openTelegramChat } from '../utils/telegram';

interface DashboardOverviewProps {
  schedule: SubjectItem[];
  effectiveDate: Date;
  currentWeekType: 'num' | 'denom';
  activeClassInfo: ActiveClassInfo;
  onEditSubject: (subject: SubjectItem) => void;
  onViewAllWeek: () => void;
  onNavigateLinks: () => void;
  onNavigateNotes?: () => void;
  onNavigateTeachers?: () => void;
  onNavigateMarketplace?: () => void;
  marketplaceItems?: MarketplaceItem[];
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
  showMarketplace?: boolean;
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
  effectiveDate,
  currentWeekType,
  activeClassInfo,
  onEditSubject,
  onViewAllWeek,
  onNavigateLinks,
  onNavigateNotes,
  onNavigateTeachers,
  onNavigateMarketplace,
  marketplaceItems = [],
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
  showMarketplace = true,
}) => {
  const currentDayKey = getDayOfWeekKey(effectiveDate, saturdayConfig);
  const targetDay =
    currentDayKey === 'sat'
      ? (saturdayConfig?.mode === 'duplicate' ? (saturdayMappedDay || 'wed') : 'sat')
      : currentDayKey;
  const slots = timeSlots || TIME_SLOTS;

  const [selectedMarketplaceItem, setSelectedMarketplaceItem] = useState<MarketplaceItem | null>(null);

  // Active marketplace listings sorted by newest first
  const activeMarketplaceItems = React.useMemo(() => {
    return (marketplaceItems || [])
      .filter(item => item.status === 'open')
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [marketplaceItems]);

  const recentMarketplaceItems = React.useMemo(() => {
    return activeMarketplaceItems.slice(0, 2);
  }, [activeMarketplaceItems]);

  // Today's classes count
  const todayClasses = React.useMemo(() => {
    if (currentDayKey === 'weekend') return [];
    return schedule
      .filter(item => {
        if (item.day !== targetDay) return false;
        if (isParityEnabled && item.weekType !== 'all' && item.weekType !== currentWeekType) return false;
        if (item.isHoliday) return false;
        if (selectedElectiveId && selectedElectiveId !== 'all' && item.subgroupId && item.subgroupId !== selectedElectiveId) {
          return false;
        }
        return true;
      });
  }, [schedule, currentDayKey, targetDay, currentWeekType, isParityEnabled, selectedElectiveId]);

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
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-900 dark:text-amber-200 shadow-xs">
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

      {/* 2-Column Responsive Dashboard Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        
        {/* ================= LEFT MAIN COLUMN (65% on desktop) ================= */}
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
          />

          {/* 2. Today's Timeline with properly proportioned cards */}
          <TodayTimeline
            schedule={schedule}
            effectiveDate={effectiveDate}
            currentWeekType={currentWeekType}
            activeClassInfo={activeClassInfo}
            onEdit={onEditSubject}
            onViewAllWeek={onViewAllWeek}
            isEditMode={isEditMode}
            timeSlots={timeSlots}
            saturdayConfig={saturdayConfig}
            saturdayMappedDay={saturdayMappedDay}
            isParityEnabled={isParityEnabled}
            selectedElectiveId={selectedElectiveId}
          />
        </div>

        {/* ================= RIGHT SIDEBAR COLUMN (35% on desktop) ================= */}
        <div className="xl:col-span-4 space-y-5 w-full">
          
          {/* 1. Student Marketplace Recent Listings Widget (Replaces redundant Next Class card) */}
          {showMarketplace && (
            <div className="rounded-3xl bg-white dark:bg-surface-dark1 border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6 shadow-card space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      Біржа робіт
                    </h4>
                    <span className="text-[10px] font-bold text-slate-400">
                      Всього оголошень: <strong className="text-amber-600 dark:text-amber-400 font-mono">{activeMarketplaceItems.length}</strong>
                    </span>
                  </div>
                </div>

                {onNavigateMarketplace && (
                  <button
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      onNavigateMarketplace();
                    }}
                    className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 flex items-center gap-0.5 transition-colors cursor-pointer"
                  >
                    <span>Усі оголошення</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Top 2 Latest Listings */}
              {recentMarketplaceItems.length > 0 ? (
                <div className="space-y-2.5 pt-1">
                  {recentMarketplaceItems.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        haptics.selection();
                        setSelectedMarketplaceItem(item);
                      }}
                      className="p-3 sm:p-3.5 rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/60 dark:bg-surface-dark2 hover:border-amber-500/50 hover:bg-amber-50/20 dark:hover:bg-surface-dark3 transition-all cursor-pointer group space-y-2 active:scale-[0.99]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wide flex items-center gap-1 ${
                          item.type === 'order'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                        }`}>
                          <span>{item.type === 'order' ? '🙋‍♂️ Шукаю' : '💼 Послуга'}</span>
                        </span>

                        <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 font-mono">
                          {item.isNegotiable ? 'Договірна' : item.price ? `${item.price} грн` : 'Договірна'}
                        </span>
                      </div>

                      <h5 className="text-xs font-black text-slate-900 dark:text-white line-clamp-2 leading-snug group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                        {item.title}
                      </h5>

                      <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
                        <span className="truncate max-w-[140px] font-medium">
                          {item.authorName || 'Анонімно'}
                        </span>
                        {item.deadline ? (
                          <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400 font-medium">
                            <Clock className="w-3 h-3 text-amber-500" />
                            <span className="truncate max-w-[100px]">{item.deadline}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">
                            {formatRelativeTimeUk(item.createdAt)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-6 px-4 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 space-y-2">
                  <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    Поки що немає нових оголошень
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Потрібна допомога з лабораторною чи розрахунковою?
                  </p>
                  {onNavigateMarketplace && (
                    <button
                      type="button"
                      onClick={() => {
                        haptics.selection();
                        onNavigateMarketplace();
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-bold transition-all cursor-pointer"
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
              {isParityEnabled && (
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-brand-lightGreen dark:bg-emerald-950/50 text-brand-green dark:text-emerald-400 border border-brand-green/20">
                  {getWeekTypeLabel(currentWeekType)}
                </span>
              )}
            </div>

            {/* Metrics grid */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 text-xs mb-1">
                  <Calendar className="w-3.5 h-3.5 text-brand-green shrink-0" />
                  <span className="font-semibold text-[11px]">Пар сьогодні</span>
                </div>
                <div className="text-xl font-black text-slate-900 dark:text-white">
                  {todayClasses.length} {todayClasses.length === 1 ? 'пара' : todayClasses.length > 4 ? 'пар' : 'пари'}
                </div>
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  {currentDayKey === 'weekend' ? 'Вихідний' : 'Навчальний день'}
                </span>
              </div>

              <div 
                onClick={onNavigateLinks}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800/80 hover:border-brand-green/40 transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 text-xs mb-1">
                  <Video className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                  <span className="font-semibold text-[11px]">Відеолінки</span>
                </div>
                <div className="text-xl font-black text-slate-900 dark:text-white group-hover:text-brand-green transition-colors">
                  {videoConfiguredCount} <span className="text-xs font-semibold text-slate-400">/ {totalUniqueSubjects}</span>
                </div>
                <span className="text-[10px] font-semibold text-slate-500 group-hover:text-brand-green transition-colors flex items-center gap-0.5">
                  <span>Zoom / Meet</span>
                  <ChevronRight className="w-3 h-3" />
                </span>
              </div>
            </div>

            {/* Daily progress line if classes exist today */}
            {todayClasses.length > 0 && (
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

      {/* Listing Detail Bottom Sheet inside Dashboard */}
      <BottomSheetModal
        isOpen={Boolean(selectedMarketplaceItem)}
        onClose={() => setSelectedMarketplaceItem(null)}
        maxWidthClass="max-w-xl"
        zIndexClass="z-[140]"
        ariaLabel="Деталі оголошення з біржі"
      >
        {selectedMarketplaceItem && (
          <div className="p-6 sm:p-7 space-y-5 max-h-[85vh] overflow-y-auto">
            {/* Modal Header */}
            <div data-sheet-header="true" className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5 select-none">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-extrabold uppercase tracking-wide border ${
                  selectedMarketplaceItem.type === 'order'
                    ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                    : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                }`}>
                  <span>{selectedMarketplaceItem.type === 'order' ? '🙋‍♂️ Шукаю виконавця' : '💼 Пропоную послуги'}</span>
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-bold">
                  {selectedMarketplaceItem.workType}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMarketplaceItem(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Title & Status */}
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-tight">
                {selectedMarketplaceItem.title}
              </h2>
            </div>

            {/* Price & Deadline Cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
                <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-600 dark:text-emerald-400 block mb-1">
                  Вартість
                </span>
                <div className="text-base sm:text-lg font-black text-emerald-700 dark:text-emerald-300">
                  {selectedMarketplaceItem.isNegotiable
                    ? 'Договірна'
                    : selectedMarketplaceItem.price
                    ? `${selectedMarketplaceItem.price} грн`
                    : 'Договірна'}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block mb-1">
                  Термін (дедлайн)
                </span>
                <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                  {selectedMarketplaceItem.deadline || 'Не вказано'}
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Опис завдання / умов:
              </h5>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                {selectedMarketplaceItem.description}
              </div>
            </div>

            {/* Author info */}
            <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-brand-green/10 text-brand-green flex items-center justify-center font-bold text-xs">
                  {selectedMarketplaceItem.authorName?.charAt(0) || 'А'}
                </div>
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-200">
                    {selectedMarketplaceItem.authorName || 'Анонімно'}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {formatRelativeTimeUk(selectedMarketplaceItem.createdAt)}
                  </div>
                </div>
              </div>
            </div>

            {/* Contact in Telegram Button */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  haptics.medium();
                  openTelegramChat(selectedMarketplaceItem.telegramUsername);
                }}
                className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white font-extrabold text-sm shadow-lg shadow-sky-500/25 transition-all cursor-pointer active:scale-[0.98]"
              >
                <Send className="w-4 h-4" />
                <span>Написати в Telegram (@{selectedMarketplaceItem.telegramUsername.replace(/^@/, '')})</span>
              </button>
            </div>
          </div>
        )}
      </BottomSheetModal>
    </div>
  );
};
