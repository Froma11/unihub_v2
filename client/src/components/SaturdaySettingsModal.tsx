import React, { useEffect, useState } from 'react';
import { X, Calendar, Check, Info } from 'lucide-react';
import { DayOfWeek, SaturdayConfig } from '../types';
import { 
  SATURDAY_CYCLE, 
  getSaturdayMappedDay, 
  getMappedDayUkrainianLabel,
  getWeekTypeLabel
} from '../utils/scheduleUtils';
import { BottomSheetModal } from './BottomSheetModal';

interface SaturdaySettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  saturdayConfig: SaturdayConfig;
  onUpdateConfig: (updates: Partial<SaturdayConfig>) => void;
  effectiveDate: Date;
  currentWeekType: 'num' | 'denom';
}

export const SaturdaySettingsModal: React.FC<SaturdaySettingsModalProps> = ({
  isOpen,
  onClose,
  saturdayConfig,
  onUpdateConfig,
  effectiveDate,
  currentWeekType,
}) => {
  const [enabled, setEnabled] = useState(saturdayConfig.enabled);
  const [overrideDay, setOverrideDay] = useState<DayOfWeek | 'auto' | 'off'>(
    saturdayConfig.overrideDay || 'auto'
  );

  useEffect(() => {
    if (isOpen) {
      setEnabled(saturdayConfig.enabled);
      setOverrideDay(saturdayConfig.overrideDay || 'auto');
    }
  }, [isOpen, saturdayConfig]);

  if (!isOpen) return null;

  const currentAutoDay = getSaturdayMappedDay(effectiveDate, 'auto');
  const activeMappedDay = getSaturdayMappedDay(effectiveDate, overrideDay);

  // Next week date & mapped day
  const nextSaturdayDate = new Date(effectiveDate);
  const currentDay = effectiveDate.getDay();
  const daysUntilNextSat = (6 - currentDay + 7) % 7 || 7;
  nextSaturdayDate.setDate(effectiveDate.getDate() + daysUntilNextSat);
  const nextAutoDay = getSaturdayMappedDay(nextSaturdayDate, 'auto');

  const handleSave = () => {
    onUpdateConfig({
      enabled,
      overrideDay,
    });
    onClose();
  };

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      className="p-4 sm:p-6 overflow-y-auto custom-scrollbar flex flex-col justify-between"
      ariaLabel="Навчання по суботах"
    >
      <div>
        {/* Header */}
        <div data-sheet-header="true" className="flex items-center justify-between pb-3.5 border-b border-slate-200 dark:border-slate-800 mb-5">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/15 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shadow-lg shadow-amber-500/10 shrink-0">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                  Навчання по суботах
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Змінний суботній графік для дострокової сесії
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Master Enable Toggle Card */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 mb-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="font-bold text-sm block text-slate-900 dark:text-white">
                  Суботній навчальний день
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 block mt-0.5">
                  {enabled ? 'Субота відображається в розкладі' : 'Субота вважається звичайним вихідним'}
                </span>
              </div>
              
              <button
                type="button"
                onClick={() => setEnabled(!enabled)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                  enabled ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                    enabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {enabled && (
            <div className="space-y-5 animate-fade-in">
              {/* Current Saturday Status Banner */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/10 to-orange-500/10 border border-amber-500/30">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                    Поточний розклад для суботи
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/30">
                    {getWeekTypeLabel(currentWeekType)}
                  </span>
                </div>

                <div className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Субота {getMappedDayUkrainianLabel(activeMappedDay)}</span>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 mt-2 font-medium">
                  <span>Наступна субота (за ротацією):</span>
                  <strong className="text-amber-700 dark:text-amber-400">
                    {getMappedDayUkrainianLabel(nextAutoDay)}
                  </strong>
                </div>
              </div>

              {/* Rotation Flow Diagram */}
              <div>
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider block mb-2">
                  Схема циклу ротації (по колу щотижня):
                </span>
                <div className="grid grid-cols-4 gap-1.5 p-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-center text-xs">
                  {SATURDAY_CYCLE.map((day, idx) => {
                    const isCurrent = activeMappedDay === day;
                    const labels: Record<DayOfWeek, string> = {
                      wed: 'Середа',
                      thu: 'Четвер',
                      fri: 'П\'ятниця',
                      mon: 'Понеділок',
                      tue: 'Вівторок',
                      sat: 'Субота',
                    };

                    return (
                      <div
                        key={day}
                        className={`p-2 rounded-xl transition-all ${
                          isCurrent
                            ? 'bg-amber-500 text-white font-black shadow-sm'
                            : 'bg-white/60 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 font-semibold'
                        }`}
                      >
                        <span className="text-[10px] block opacity-70">Етап {idx + 1}</span>
                        <span>{labels[day]}</span>
                      </div>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 px-1">
                  * Вівторок пропускається, оскільки є днем самостійної роботи (вихідним).
                </p>
              </div>

              {/* Manual Override Option */}
              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider block mb-2">
                  Ручний вибір (якщо деканат змінив день):
                </label>
                <select
                  value={overrideDay}
                  onChange={(e) => setOverrideDay(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-amber-500/40"
                >
                  <option value="auto">
                    🔄 Автоматично за циклом (Зараз: {getMappedDayUkrainianLabel(currentAutoDay)})
                  </option>
                  <option value="wed">Середа</option>
                  <option value="thu">Четвер</option>
                  <option value="fri">П'ятниця</option>
                  <option value="mon">Понеділок</option>
                  <option value="tue">Вівторок (самостійна робота / вихідний)</option>
                  <option value="off">Вихідний (для цієї суботи)</option>
                </select>
              </div>
            </div>
          )}

          {/* Info Card */}
          <div className="mt-5 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Коли сесія або суботнє навчання завершиться, просто вимкніть верхній перемикач — розклад автоматично повернеться до звичного 5-денного формату (Пн–Пт).
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-4 mt-5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Скасувати
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-all shadow-lg shadow-amber-500/25 flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Зберегти налаштування</span>
          </button>
        </div>
    </BottomSheetModal>
  );
};
