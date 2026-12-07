import React, { useEffect, useState } from 'react';
import { X, Calendar, Check, Info, Repeat, CalendarDays } from 'lucide-react';
import { DayOfWeek, SaturdayConfig } from '../types';
import {
  SATURDAY_CYCLE,
  getSaturdayMappedDay,
  getMappedDayUkrainianLabel,
  getWeekTypeLabel,
} from '../utils/scheduleUtils';
import { BottomSheetModal } from './BottomSheetModal';

interface SaturdaySettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  saturdayConfig: SaturdayConfig;
  onUpdateConfig: (updates: Partial<SaturdayConfig>) => void | Promise<unknown>;
  effectiveDate: Date;
  currentWeekType: 'num' | 'denom';
  readOnly?: boolean;
}

export const SaturdaySettingsModal: React.FC<SaturdaySettingsModalProps> = ({
  isOpen,
  onClose,
  saturdayConfig,
  onUpdateConfig,
  effectiveDate,
  currentWeekType,
  readOnly = false,
}) => {
  const [enabled, setEnabled] = useState(saturdayConfig.enabled);
  const [mode, setMode] = useState<'own' | 'duplicate'>(saturdayConfig.mode || 'own');
  const [overrideDay, setOverrideDay] = useState<DayOfWeek | 'auto' | 'off'>(
    saturdayConfig.overrideDay || 'auto'
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setEnabled(saturdayConfig.enabled);
      setMode(saturdayConfig.mode || 'own');
      setOverrideDay(saturdayConfig.overrideDay || 'auto');
    }
  }, [isOpen, saturdayConfig]);

  if (!isOpen) return null;

  const currentAutoDay = getSaturdayMappedDay(effectiveDate, 'auto');
  const activeMappedDay = mode === 'own' ? 'sat' : getSaturdayMappedDay(effectiveDate, overrideDay);

  const nextSaturdayDate = new Date(effectiveDate);
  const currentDay = effectiveDate.getDay();
  const daysUntilNextSat = (6 - currentDay + 7) % 7 || 7;
  nextSaturdayDate.setDate(effectiveDate.getDate() + daysUntilNextSat);
  const nextAutoDay = getSaturdayMappedDay(nextSaturdayDate, 'auto');

  const handleSave = async () => {
    if (readOnly) return;
    setSaving(true);
    try {
      await Promise.resolve(
        onUpdateConfig({
          enabled,
          mode,
          overrideDay,
        })
      );
      onClose();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Не вдалося зберегти налаштування суботи');
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      ariaLabel="Навчання по суботах"
    >
      <div className="p-4 sm:p-6 overflow-y-auto custom-scrollbar flex-1 flex flex-col justify-between">
      <div>
        {/* Header */}
        <div
          data-sheet-header="true"
          className="flex items-center justify-between pb-3.5 border-b border-slate-200 dark:border-slate-800 mb-5"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shadow-lg shadow-amber-500/10 shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                Навчання по суботах
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Оберіть: власний розклад або дублювання буднього дня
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
                {enabled ? 'Субота відображається в тижневому розкладі' : 'Субота вважається звичайним вихідним'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setEnabled(!enabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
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
            {/* Explicit Mode Switcher: Own fixed Saturday vs Duplicate Weekday */}
            <div>
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider block mb-2">
                Формат суботнього розкладу:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setMode('own')}
                  className={`p-3.5 rounded-2xl border text-left transition-all flex items-start gap-2.5 ${
                    mode === 'own'
                      ? 'border-brand-green bg-emerald-50 dark:bg-emerald-950/40 ring-1 ring-brand-green/40'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300'
                  }`}
                >
                  <CalendarDays
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      mode === 'own' ? 'text-brand-green dark:text-emerald-400' : 'text-slate-400'
                    }`}
                  />
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Власний розклад
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      Окремі фіксовані пари спеціально для кожної суботи
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('duplicate')}
                  className={`p-3.5 rounded-2xl border text-left transition-all flex items-start gap-2.5 ${
                    mode === 'duplicate'
                      ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/30 ring-1 ring-amber-500/40'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300'
                  }`}
                >
                  <Repeat
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      mode === 'duplicate' ? 'text-amber-500' : 'text-slate-400'
                    }`}
                  />
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Дублює будній день
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      Бере пари з обраного дня (або по тижневій ротації)
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {mode === 'own' ? (
              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-1.5">
                <div className="text-sm font-black text-emerald-900 dark:text-emerald-200">
                  Обрано: Власний розклад суботи
                </div>
                <p className="text-xs text-emerald-800/85 dark:text-emerald-300/85 leading-relaxed">
                  Субота зʼявиться у вкладці «Розклад» як окремий день тижня. Ви зможете додавати й редагувати її пари незалежно від Пн–Пт (а також задати окремий час дзвінків для суботи).
                </p>
              </div>
            ) : (
              <>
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

                  {overrideDay === 'auto' && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 mt-2 font-medium">
                      <span>Наступна субота (за ротацією):</span>
                      <strong className="text-amber-700 dark:text-amber-400">
                        {getMappedDayUkrainianLabel(nextAutoDay)}
                      </strong>
                    </div>
                  )}
                </div>

                {overrideDay === 'auto' && (
                  <div>
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider block mb-2">
                      Схема циклу ротації (щотижня):
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-center text-xs">
                      {SATURDAY_CYCLE.map((day, idx) => {
                        const isCurrent = activeMappedDay === day;
                        const labels: Record<DayOfWeek, string> = {
                          wed: 'Середа',
                          thu: 'Четвер',
                          fri: "П'ятниця",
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
                  </div>
                )}

                <div>
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider block mb-2">
                    Який день дублює субота:
                  </label>
                  <select
                    value={overrideDay}
                    onChange={(e) => setOverrideDay(e.target.value as DayOfWeek | 'auto' | 'off')}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  >
                    <option value="auto">
                      Автоматично за циклом (Зараз: {getMappedDayUkrainianLabel(currentAutoDay)})
                    </option>
                    <option value="mon">Понеділок (щосуботи)</option>
                    <option value="tue">Вівторок (щосуботи)</option>
                    <option value="wed">Середа (щосуботи)</option>
                    <option value="thu">Четвер (щосуботи)</option>
                    <option value="fri">П&apos;ятниця (щосуботи)</option>
                    <option value="off">Вихідний (для поточної суботи)</option>
                  </select>
                </div>
              </>
            )}
          </div>
        )}

        {/* Info Card */}
        <div className="mt-5 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/80 text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Коли суботнє навчання завершиться, просто вимкніть верхній перемикач — розклад автоматично повернеться до звичного 5-денного формату (Пн–Пт).
          </p>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="pt-4 mt-5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
        {readOnly && (
          <span className="mr-auto text-[11px] text-slate-400">
            Тільки перегляд (змінювати можуть модератори та власник)
          </span>
        )}
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          {readOnly ? 'Закрити' : 'Скасувати'}
        </button>
        {!readOnly && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-lg shadow-amber-500/25 flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Збереження...' : 'Зберегти налаштування'}</span>
          </button>
        )}
      </div>
      </div>
    </BottomSheetModal>
  );
};
