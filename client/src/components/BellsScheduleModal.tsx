import React, { useState, useEffect } from 'react';
import {
  Clock,
  X,
  Plus,
  Trash2,
  Save,
  School,
  GraduationCap,
  Calendar,
  Zap,
  Info,
  Copy,
} from 'lucide-react';
import { TimeSlot, DayTimeSlots, DayOfWeek } from '../types';
import {
  createTimeSlot,
  calculateDuration,
  formatDuration,
  calculateEndFromDuration,
  DEFAULT_COLLEGE_TIME_SLOTS,
  DEFAULT_SCHOOL_TIME_SLOTS,
  DEFAULT_UNIVERSITY_TIME_SLOTS,
  DEFAULT_COLLEGE_FRIDAY_TIME_SLOTS,
  shrinkSlotsToDuration,
} from '../utils/timeSlotUtils';
import { TimeStepPicker } from './TimeStepPicker';
import { BottomSheetModal } from './BottomSheetModal';

interface BellsScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  timeSlots: TimeSlot[];
  dayTimeSlots?: DayTimeSlots;
  onSaveTimeSlots: (newSlots: TimeSlot[], newDaySlots?: DayTimeSlots) => void | Promise<unknown>;
  readOnly?: boolean;
}

type BellTab = 'main' | DayOfWeek;

const DAY_TABS: { id: DayOfWeek; short: string; full: string }[] = [
  { id: 'mon', short: 'Пн', full: 'Понеділок' },
  { id: 'tue', short: 'Вт', full: 'Вівторок' },
  { id: 'wed', short: 'Ср', full: 'Середа' },
  { id: 'thu', short: 'Чт', full: 'Четвер' },
  { id: 'fri', short: 'Пт', full: "П'ятниця" },
  { id: 'sat', short: 'Сб', full: 'Субота' },
];

function cloneSlots(list: TimeSlot[]): TimeSlot[] {
  return list.map((s) => ({ ...s }));
}

export const BellsScheduleModal: React.FC<BellsScheduleModalProps> = ({
  isOpen,
  onClose,
  timeSlots,
  dayTimeSlots,
  onSaveTimeSlots,
  readOnly = false,
}) => {
  const [activeTab, setActiveTab] = useState<BellTab>('main');
  const [mainSlots, setMainSlots] = useState<TimeSlot[]>(() =>
    timeSlots && timeSlots.length > 0 ? cloneSlots(timeSlots) : cloneSlots(DEFAULT_UNIVERSITY_TIME_SLOTS)
  );
  const [customDays, setCustomDays] = useState<Partial<Record<DayOfWeek, TimeSlot[]>>>({});

  useEffect(() => {
    if (!isOpen) return;
    setMainSlots(
      timeSlots && timeSlots.length > 0
        ? cloneSlots(timeSlots)
        : cloneSlots(DEFAULT_UNIVERSITY_TIME_SLOTS)
    );
    const nextCustom: Partial<Record<DayOfWeek, TimeSlot[]>> = {};
    for (const d of DAY_TABS) {
      const list = dayTimeSlots?.[d.id];
      if (Array.isArray(list) && list.length > 0) {
        nextCustom[d.id] = cloneSlots(list);
      }
    }
    setCustomDays(nextCustom);
  }, [isOpen, timeSlots, dayTimeSlots]);

  if (!isOpen) return null;

  const isDayTab = activeTab !== 'main';
  const isDayCustomEnabled = isDayTab && Boolean(customDays[activeTab]);
  const currentSlots: TimeSlot[] =
    activeTab === 'main' ? mainSlots : customDays[activeTab] || mainSlots;

  const updateCurrentSlots = (updater: (prev: TimeSlot[]) => TimeSlot[]) => {
    if (activeTab === 'main') {
      setMainSlots((prev) => updater(prev));
    } else {
      setCustomDays((prev) => {
        const base = prev[activeTab] || cloneSlots(mainSlots);
        return { ...prev, [activeTab]: updater(base) };
      });
    }
  };

  const toggleCustomDay = (day: DayOfWeek, enabled: boolean) => {
    setCustomDays((prev) => {
      const next = { ...prev };
      if (enabled) {
        next[day] =
          day === 'fri' && (!prev[day] || prev[day]!.length === 0)
            ? cloneSlots(mainSlots)
            : cloneSlots(prev[day] || mainSlots);
      } else {
        delete next[day];
      }
      return next;
    });
  };

  const handleUpdateSlot = (id: number, updates: Partial<TimeSlot>) => {
    updateCurrentSlots((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const next = { ...s, ...updates };
        return createTimeSlot(next.id, next.label, next.start, next.end);
      })
    );
  };

  const handleSetDuration = (id: number, durationMinutes: number) => {
    updateCurrentSlots((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const newEnd = calculateEndFromDuration(s.start, durationMinutes);
        return createTimeSlot(s.id, s.label, s.start, newEnd);
      })
    );
  };

  const handleAddSlot = () => {
    const nextId = currentSlots.length > 0 ? Math.max(...currentSlots.map((s) => s.id)) + 1 : 1;
    let suggestedStart = '08:15';
    let suggestedDuration = activeTab === 'fri' ? 60 : 80;

    if (currentSlots.length > 0) {
      const lastSlot = currentSlots[currentSlots.length - 1];
      const lastDuration = calculateDuration(lastSlot.start, lastSlot.end);
      if (lastDuration > 0) suggestedDuration = lastDuration;
      suggestedStart = calculateEndFromDuration(lastSlot.end, 10);
    }

    const suggestedEnd = calculateEndFromDuration(suggestedStart, suggestedDuration);
    const newSlot = createTimeSlot(nextId, `${nextId} пара`, suggestedStart, suggestedEnd);
    updateCurrentSlots((prev) => [...prev, newSlot]);
  };

  const handleDeleteSlot = (id: number) => {
    if (currentSlots.length <= 1) {
      alert('Повинна бути щонайменше одна пара');
      return;
    }
    updateCurrentSlots((prev) => prev.filter((s) => s.id !== id));
  };

  const handleApplyPreset = (preset: TimeSlot[]) => {
    if (activeTab !== 'main' && !customDays[activeTab]) {
      toggleCustomDay(activeTab, true);
    }
    updateCurrentSlots(() => cloneSlots(preset));
  };

  const handleMakeAllDuration = (mins: number) => {
    if (activeTab !== 'main' && !customDays[activeTab]) {
      toggleCustomDay(activeTab, true);
    }
    updateCurrentSlots((prev) => shrinkSlotsToDuration(prev, mins));
  };

  const [isSavingBells, setIsSavingBells] = useState(false);

  const handleSave = async () => {
    if (readOnly) return;
    const sortedMain = [...mainSlots].sort((a, b) => a.startMinutes - b.startMinutes);
    const cleanedDaySlots: DayTimeSlots = {};
    for (const d of DAY_TABS) {
      const list = customDays[d.id];
      if (list && list.length > 0) {
        cleanedDaySlots[d.id] = [...list].sort((a, b) => a.startMinutes - b.startMinutes);
      }
    }
    setIsSavingBells(true);
    try {
      await Promise.resolve(onSaveTimeSlots(sortedMain, cleanedDaySlots));
      onClose();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Не вдалося зберегти розклад дзвінків');
    } finally {
      setIsSavingBells(false);
    }
  };

  const activeDayMeta = DAY_TABS.find((d) => d.id === activeTab);

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      zIndexClass="z-[120]"
      ariaLabel="Розклад дзвінків"
    >
      {/* Header */}
      <div
        data-sheet-header="true"
        className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-brand-green/10 text-brand-green dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
              Розклад дзвінків (Час пар)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Задайте загальний графік або власний час для будь-якого дня тижня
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

      {/* Day Tabs Switcher (Default + Mon..Sat) */}
      <div className="px-4 sm:px-6 pt-3 pb-2.5 bg-slate-50/70 dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800/80 space-y-2.5 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('main')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
              activeTab === 'main'
                ? 'bg-brand-green text-white shadow-sm shadow-brand-green/20'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-slate-300'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Базовий (всі дні)</span>
          </button>

          {DAY_TABS.map((d) => {
            const hasCustom = Boolean(customDays[d.id]?.length);
            const isSelected = activeTab === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setActiveTab(d.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
                  isSelected
                    ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/20'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-slate-300'
                }`}
              >
                <span>{d.short}</span>
                {hasCustom && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSelected ? 'bg-white' : 'bg-amber-500'
                    }`}
                    title="Встановлено власний час"
                  />
                )}
              </button>
            );
          })}
        </div>

        {isDayTab && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isDayCustomEnabled}
                onChange={(e) => toggleCustomDay(activeTab, e.target.checked)}
                className="w-4 h-4 rounded accent-amber-500"
              />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Окремий час пар на {activeDayMeta?.full}
              </span>
            </label>

            {isDayCustomEnabled && (
              <button
                type="button"
                onClick={() => updateCurrentSlots(() => cloneSlots(mainSlots))}
                className="text-[11px] font-bold text-brand-green dark:text-emerald-400 hover:underline flex items-center gap-1"
              >
                <Copy className="w-3 h-3" />
                <span>Скопіювати з базового</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Quick Presets Bar */}
      {!readOnly && (
        <div className="px-6 py-2.5 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-700/80/80 flex flex-wrap items-center gap-2 shrink-0">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
            Шаблони:
          </span>

          <button
            type="button"
            onClick={() => handleApplyPreset(DEFAULT_UNIVERSITY_TIME_SLOTS)}
            className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-brand-green hover:text-brand-green dark:hover:text-emerald-400 transition-all flex items-center gap-1.5 shadow-sm"
          >
            <GraduationCap className="w-3.5 h-3.5 text-indigo-500" />
            <span>Університет (8:00, 80 хв)</span>
          </button>

          <button
            type="button"
            onClick={() => handleApplyPreset(DEFAULT_COLLEGE_TIME_SLOTS)}
            className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-brand-green hover:text-brand-green dark:hover:text-emerald-400 transition-all flex items-center gap-1.5 shadow-sm"
          >
            <School className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400" />
            <span>Коледж (8:15, 80 хв)</span>
          </button>

          <button
            type="button"
            onClick={() => handleApplyPreset(DEFAULT_SCHOOL_TIME_SLOTS)}
            className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-brand-green hover:text-brand-green dark:hover:text-emerald-400 transition-all flex items-center gap-1.5 shadow-sm"
          >
            <School className="w-3.5 h-3.5 text-sky-500" />
            <span>Школа (8:30, 45 хв)</span>
          </button>

          <button
            type="button"
            onClick={() =>
              activeTab === 'fri'
                ? handleApplyPreset(DEFAULT_COLLEGE_FRIDAY_TIME_SLOTS)
                : handleMakeAllDuration(60)
            }
            className="px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs font-bold text-amber-800 dark:text-amber-200 hover:bg-amber-100 transition-all flex items-center gap-1.5 shadow-sm"
          >
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            <span>Усі пари по 60 хв</span>
          </button>
        </div>
      )}

      {/* Scrollable Slots List */}
      <div className="p-4 sm:p-6 overflow-y-auto space-y-3 flex-1">
        {isDayTab && !isDayCustomEnabled ? (
          <div className="p-6 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 text-center space-y-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <Info className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200">
                {activeDayMeta?.full} зараз використовує базовий розклад дзвінків
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                Якщо у цей день пари починаються в інший час або мають іншу тривалість, увімкніть окремий графік.
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleCustomDay(activeTab, true)}
              className="px-4 py-2 rounded-xl bg-amber-500 text-white font-bold text-xs hover:bg-amber-600 transition-all inline-flex items-center gap-1.5 shadow-sm shadow-amber-500/20"
            >
              <Clock className="w-4 h-4" />
              <span>Налаштувати окремий час для ({activeDayMeta?.short})</span>
            </button>
          </div>
        ) : (
          <>
            {currentSlots.map((slot, index) => {
              const duration = calculateDuration(slot.start, slot.end);

              return (
                <div
                  key={slot.id}
                  className="p-3.5 sm:p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600 transition-all space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-6 h-6 rounded-lg font-bold text-xs flex items-center justify-center ${
                          isDayTab
                            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                            : 'bg-emerald-500/10 text-brand-green dark:text-emerald-400'
                        }`}
                      >
                        {index + 1}
                      </span>
                      <input
                        type="text"
                        value={slot.label}
                        onChange={(e) => handleUpdateSlot(slot.id, { label: e.target.value })}
                        className="font-bold text-sm text-slate-900 dark:text-white bg-transparent border-b border-transparent hover:border-slate-300 dark:hover:border-slate-600 focus:border-brand-green outline-none py-0.5 px-1 max-w-[130px]"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-full font-mono ${
                          duration === 60
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300/60'
                            : 'bg-slate-200/70 dark:bg-slate-700/70 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        Тривалість: {formatDuration(duration)}
                      </span>
                      {currentSlots.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteSlot(slot.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          title="Видалити пару"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <TimeStepPicker
                      label="Початок пари (крок 5 хв)"
                      value={slot.start}
                      onChange={(newStart) => {
                        const newEnd = calculateEndFromDuration(
                          newStart,
                          duration > 0 ? duration : 80
                        );
                        handleUpdateSlot(slot.id, { start: newStart, end: newEnd });
                      }}
                    />

                    <TimeStepPicker
                      label="Кінець пари (крок 5 хв)"
                      value={slot.end}
                      onChange={(newEnd) => {
                        handleUpdateSlot(slot.id, { end: newEnd });
                      }}
                    />
                  </div>

                  <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">
                      Тривалість:
                    </span>
                    {[45, 60, 70, 75, 80, 90].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => handleSetDuration(slot.id, d)}
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold border transition-all ${
                          duration === d
                            ? isDayTab
                              ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                              : 'bg-brand-green text-white border-brand-green shadow-sm'
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {d} хв
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={handleAddSlot}
              className="w-full py-3 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700/80 hover:border-brand-green text-slate-600 dark:text-slate-300 hover:text-brand-green dark:hover:text-emerald-400 text-xs font-bold transition-all flex items-center justify-center gap-2 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20"
            >
              <Plus className="w-4 h-4" />
              <span>
                Додати {currentSlots.length + 1} пару ({activeDayMeta?.full || 'Базовий'})
              </span>
            </button>
          </>
        )}
      </div>

      {/* Footer */}
      <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900 flex items-center justify-between gap-3 shrink-0">
        <p className="text-[11px] text-slate-400 hidden sm:block">
          {readOnly
            ? 'Тільки перегляд (змінювати дзвінки можуть модератори та власник)'
            : `Налаштування діють для всієї групи (${Object.keys(customDays).length} дн. з індивідуальним часом)`}
        </p>
        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {readOnly ? 'Закрити' : 'Скасувати'}
          </button>
          {!readOnly && (
            <button
              type="button"
              disabled={isSavingBells}
              onClick={() => void handleSave()}
              className="px-5 py-2.5 rounded-xl bg-brand-green text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50 transition-all flex items-center gap-1.5 shadow-md shadow-brand-green/20 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{isSavingBells ? 'Збереження...' : 'Зберегти розклад'}</span>
            </button>
          )}
        </div>
      </div>
    </BottomSheetModal>
  );
};
