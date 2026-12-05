import React, { useState } from 'react';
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
  Info
} from 'lucide-react';
import { TimeSlot, DayTimeSlots } from '../types';
import { 
  createTimeSlot, 
  calculateDuration, 
  formatDuration, 
  calculateEndFromDuration, 
  DEFAULT_COLLEGE_TIME_SLOTS, 
  DEFAULT_UNIVERSITY_TIME_SLOTS,
  DEFAULT_COLLEGE_FRIDAY_TIME_SLOTS,
  shrinkSlotsToDuration
} from '../utils/timeSlotUtils';
import { TimeStepPicker } from './TimeStepPicker';
import { BottomSheetModal } from './BottomSheetModal';

interface BellsScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  timeSlots: TimeSlot[];
  dayTimeSlots?: DayTimeSlots;
  onSaveTimeSlots: (newSlots: TimeSlot[], newDaySlots?: DayTimeSlots) => void;
}

export const BellsScheduleModal: React.FC<BellsScheduleModalProps> = ({
  isOpen,
  onClose,
  timeSlots,
  dayTimeSlots,
  onSaveTimeSlots,
}) => {
  const [activeTab, setActiveTab] = useState<'main' | 'fri'>('main');

  // Main slots state (Mon - Thu)
  const [mainSlots, setMainSlots] = useState<TimeSlot[]>(() => {
    return timeSlots && timeSlots.length > 0 ? timeSlots : DEFAULT_COLLEGE_TIME_SLOTS;
  });

  // Friday slots state
  const [isFridayCustomEnabled, setIsFridayCustomEnabled] = useState<boolean>(() => {
    return Boolean(dayTimeSlots?.fri && dayTimeSlots.fri.length > 0);
  });

  const [fridaySlots, setFridaySlots] = useState<TimeSlot[]>(() => {
    if (dayTimeSlots?.fri && dayTimeSlots.fri.length > 0) {
      return dayTimeSlots.fri;
    }
    return DEFAULT_COLLEGE_FRIDAY_TIME_SLOTS;
  });

  // Re-sync whenever modal opens
  React.useEffect(() => {
    if (isOpen) {
      setMainSlots(timeSlots && timeSlots.length > 0 ? timeSlots : DEFAULT_COLLEGE_TIME_SLOTS);
      const hasFri = Boolean(dayTimeSlots?.fri && dayTimeSlots.fri.length > 0);
      setIsFridayCustomEnabled(hasFri);
      setFridaySlots(hasFri && dayTimeSlots?.fri ? dayTimeSlots.fri : DEFAULT_COLLEGE_FRIDAY_TIME_SLOTS);
    }
  }, [isOpen, timeSlots, dayTimeSlots]);

  if (!isOpen) return null;

  // Active slots depending on selected tab
  const currentSlots = activeTab === 'main' ? mainSlots : fridaySlots;
  const setCurrentSlots = activeTab === 'main' ? setMainSlots : setFridaySlots;

  const handleUpdateSlot = (id: number, updates: Partial<TimeSlot>) => {
    setCurrentSlots((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const next = { ...s, ...updates };
        return createTimeSlot(next.id, next.label, next.start, next.end);
      })
    );
  };

  const handleSetDuration = (id: number, durationMinutes: number) => {
    setCurrentSlots((prev) =>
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
    setCurrentSlots((prev) => [...prev, newSlot]);
  };

  const handleDeleteSlot = (id: number) => {
    if (currentSlots.length <= 1) {
      alert('Повинна бути щонайменше одна пара');
      return;
    }
    setCurrentSlots((prev) => prev.filter((s) => s.id !== id));
  };

  const handleApplyPreset = (preset: TimeSlot[]) => {
    setCurrentSlots(preset);
  };

  const handleMakeAll60Min = () => {
    const updated = shrinkSlotsToDuration(currentSlots, 60);
    setCurrentSlots(updated);
  };

  const handleSave = () => {
    const sortedMain = [...mainSlots].sort((a, b) => a.startMinutes - b.startMinutes);
    const sortedFriday = [...fridaySlots].sort((a, b) => a.startMinutes - b.startMinutes);

    const newDaySlots: DayTimeSlots = {
      ...(dayTimeSlots || {}),
      fri: isFridayCustomEnabled ? sortedFriday : undefined,
    };

    onSaveTimeSlots(sortedMain, newDaySlots);
    onClose();
  };

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      zIndexClass="z-[120]"
      ariaLabel="Розклад дзвінків"
    >
      {/* Header */}
      <div data-sheet-header="true" className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-brand-green/10 text-brand-green flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
                Розклад дзвінків (Час пар)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Налаштуйте час дзвінків окремо для звичайних днів та п'ятниці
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

        {/* Day Tabs Switcher */}
        <div className="px-6 pt-3 pb-2 bg-slate-50/70 dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('main')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                activeTab === 'main'
                  ? 'bg-brand-green text-white shadow-sm shadow-brand-green/20'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-slate-300'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Основний (Пн - Чт)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('fri')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                activeTab === 'fri'
                  ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/20'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-slate-300'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span>П'ятниця</span>
              {isFridayCustomEnabled && (
                <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-white/25 text-white font-extrabold">
                  60 хв
                </span>
              )}
            </button>
          </div>

          {activeTab === 'fri' && (
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isFridayCustomEnabled}
                onChange={(e) => setIsFridayCustomEnabled(e.target.checked)}
                className="w-4 h-4 rounded text-amber-500 focus:ring-amber-400 border-slate-300"
              />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Окремий розклад
              </span>
            </label>
          )}
        </div>

        {/* Quick Presets Bar */}
        <div className="px-6 py-2.5 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-2 shrink-0">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
            Шаблони:
          </span>

          {activeTab === 'main' ? (
            <>
              <button
                type="button"
                onClick={() => handleApplyPreset(DEFAULT_COLLEGE_TIME_SLOTS)}
                className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-brand-green hover:text-brand-green transition-all flex items-center gap-1.5 shadow-2xs"
              >
                <School className="w-3.5 h-3.5 text-brand-green" />
                <span>Коледж (8:15, 80 хв)</span>
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset(DEFAULT_UNIVERSITY_TIME_SLOTS)}
                className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-brand-green hover:text-brand-green transition-all flex items-center gap-1.5 shadow-2xs"
              >
                <GraduationCap className="w-3.5 h-3.5 text-indigo-500" />
                <span>Університет (8:00, 80 хв)</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setIsFridayCustomEnabled(true);
                  handleApplyPreset(DEFAULT_COLLEGE_FRIDAY_TIME_SLOTS);
                }}
                className="px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs font-bold text-amber-800 dark:text-amber-200 hover:bg-amber-100 transition-all flex items-center gap-1.5 shadow-2xs"
              >
                <Zap className="w-3.5 h-3.5 text-amber-500" />
                <span>⚡ Скорочена п'ятниця (пари по 60 хв, з 8:15)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsFridayCustomEnabled(true);
                  handleMakeAll60Min();
                }}
                className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-amber-500 hover:text-amber-600 transition-all flex items-center gap-1.5 shadow-2xs"
              >
                <span>Зробити всі пари по 60 хв</span>
              </button>
            </>
          )}
        </div>

        {/* Scrollable Slots List */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-3 flex-1">
          {activeTab === 'fri' && !isFridayCustomEnabled ? (
            <div className="p-6 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 text-center space-y-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                <Info className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200">
                  П'ятниця використовує основний розклад дзвінків
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                  У коледжі в п'ятницю пари можуть тривати лише 60 хвилин. Увімкніть скорочений розклад для п'ятниці, щоб налаштувати дзвінки окремо.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsFridayCustomEnabled(true);
                  setFridaySlots(DEFAULT_COLLEGE_FRIDAY_TIME_SLOTS);
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 text-white font-bold text-xs hover:bg-amber-600 transition-all inline-flex items-center gap-1.5 shadow-sm shadow-amber-500/20"
              >
                <Zap className="w-4 h-4" />
                <span>Увімкнути скорочені пари (по 60 хв) для п'ятниці</span>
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
                    {/* Slot Top: Label + Duration + Delete */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className={`w-6 h-6 rounded-lg font-bold text-xs flex items-center justify-center ${
                          activeTab === 'fri' 
                            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400' 
                            : 'bg-emerald-500/10 text-brand-green dark:text-emerald-400'
                        }`}>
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
                        <span className={`text-xs font-bold px-2.5 py-1 rounded-full font-mono ${
                          duration === 60
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300/60'
                            : 'bg-slate-200/70 dark:bg-slate-700/70 text-slate-700 dark:text-slate-200'
                        }`}>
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

                    {/* Slot Middle: Start & End 5-minute Pickers */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <TimeStepPicker
                        label="Початок пари (крок 5 хв)"
                        value={slot.start}
                        onChange={(newStart) => {
                          const newEnd = calculateEndFromDuration(newStart, duration > 0 ? duration : (activeTab === 'fri' ? 60 : 80));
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

                    {/* Slot Bottom: Quick Duration Presets for this slot */}
                    <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">
                        Тривалість:
                      </span>
                      {[60, 70, 75, 80, 45].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => handleSetDuration(slot.id, d)}
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold border transition-all ${
                            duration === d
                              ? activeTab === 'fri'
                                ? 'bg-amber-500 text-white border-amber-500 shadow-2xs'
                                : 'bg-brand-green text-white border-brand-green shadow-2xs'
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

              {/* Add Slot Button */}
              <button
                type="button"
                onClick={handleAddSlot}
                className="w-full py-3 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700/80 hover:border-brand-green text-slate-600 dark:text-slate-300 hover:text-brand-green text-xs font-bold transition-all flex items-center justify-center gap-2 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20"
              >
                <Plus className="w-4 h-4" />
                <span>Додати {currentSlots.length + 1} пару ({activeTab === 'fri' ? "П'ятниця" : 'Основний'})</span>
              </button>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900 flex items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-slate-400 hidden sm:block">
            {activeTab === 'fri' && isFridayCustomEnabled
              ? "Розклад п'ятниці зберігається окремо"
              : "Зміни зберігаються для всієї групи автоматично"}
          </p>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Скасувати
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2.5 rounded-xl bg-brand-green text-white text-xs font-bold hover:bg-emerald-700 transition-all flex items-center gap-1.5 shadow-md shadow-brand-green/20"
            >
              <Save className="w-4 h-4" />
              <span>Зберегти розклад</span>
            </button>
          </div>
        </div>
    </BottomSheetModal>
  );
};
