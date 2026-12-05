import React from 'react';
import { Clock, Plus, Minus } from 'lucide-react';
import { timeStringToMinutes, minutesToTimeString } from '../utils/timeSlotUtils';

interface TimeStepPickerProps {
  value: string; // "HH:MM" format (e.g. "08:15")
  onChange: (value: string) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
}

const HOURS = Array.from({ length: 16 }, (_, i) => String(i + 7).padStart(2, '0')); // 07 to 22
const MINUTES_5_MIN = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

export const TimeStepPicker: React.FC<TimeStepPickerProps> = ({
  value,
  onChange,
  label,
  disabled = false,
  className = '',
}) => {
  const parts = (value || '08:00').split(':');
  const currentHour = parts[0] || '08';
  const currentMinute = parts[1] || '00';

  const handleStep = (deltaMinutes: number) => {
    if (disabled) return;
    const currentMin = timeStringToMinutes(value || '08:00');
    let nextMin = currentMin + deltaMinutes;
    if (nextMin < 0) nextMin += 1440;
    if (nextMin >= 1440) nextMin -= 1440;
    onChange(minutesToTimeString(nextMin));
  };

  const handleHourChange = (newHour: string) => {
    onChange(`${newHour}:${currentMinute}`);
  };

  const handleMinuteChange = (newMinute: string) => {
    onChange(`${currentHour}:${newMinute}`);
  };

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
          {label}
        </label>
      )}

      <div className="flex items-center gap-1.5">
        {/* Step Minus 5 Minutes */}
        <button
          type="button"
          disabled={disabled}
          onClick={() => handleStep(-5)}
          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 transition-colors shrink-0"
          title="Відняти 5 хвилин"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        {/* Combined Hour : Minute Selectors */}
        <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 shadow-2xs focus-within:ring-2 focus-within:ring-brand-green/30 focus-within:border-brand-green transition-all">
          <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0 mr-0.5" />

          {/* Hour Selector */}
          <select
            value={currentHour}
            disabled={disabled}
            onChange={(e) => handleHourChange(e.target.value)}
            className="bg-transparent font-bold text-sm text-slate-900 dark:text-white outline-none cursor-pointer py-0.5"
          >
            {HOURS.map((h) => (
              <option key={h} value={h} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                {h}
              </option>
            ))}
          </select>

          <span className="font-bold text-slate-400 dark:text-slate-500 text-sm">:</span>

          {/* Minute Selector with 5-minute step */}
          <select
            value={MINUTES_5_MIN.includes(currentMinute) ? currentMinute : MINUTES_5_MIN.reduce((prev, curr) => Math.abs(parseInt(curr) - parseInt(currentMinute)) < Math.abs(parseInt(prev) - parseInt(currentMinute)) ? curr : prev)}
            disabled={disabled}
            onChange={(e) => handleMinuteChange(e.target.value)}
            className="bg-transparent font-bold text-sm text-slate-900 dark:text-white outline-none cursor-pointer py-0.5"
          >
            {MINUTES_5_MIN.map((m) => (
              <option key={m} value={m} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                {m}
              </option>
            ))}
          </select>
        </div>

        {/* Step Plus 5 Minutes */}
        <button
          type="button"
          disabled={disabled}
          onClick={() => handleStep(5)}
          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 transition-colors shrink-0"
          title="Додати 5 хвилин"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
