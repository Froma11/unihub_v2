import React, { useState, useEffect } from 'react';
import {
  X,
  CalendarX2,
  CalendarClock,
  CalendarPlus,
  Check,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import {
  DayOfWeek,
  DayTimeSlots,
  Discipline,
  GroupSubgroup,
  ScheduleException,
  SubjectItem,
  TimeSlot,
} from '../types';
import { TIME_SLOTS } from '../utils/scheduleConstants';
import { formatLocalDate, parseLocalDate } from '../utils/scheduleUtils';
import { getTimeSlotsForDay } from '../utils/timeSlotUtils';
import { BottomSheetModal } from './BottomSheetModal';

interface ScheduleExceptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: 'subject' | 'extra';
  subject?: SubjectItem | null;
  defaultDate: string; // YYYY-MM-DD
  defaultSlotId?: number;
  existingException?: ScheduleException | null;
  allExceptions?: ScheduleException[];
  timeSlots?: TimeSlot[];
  dayTimeSlots?: DayTimeSlots;
  subgroups?: GroupSubgroup[];
  disciplines?: Discipline[];
  onSave: (payload: Omit<ScheduleException, 'id'> & { id?: string }) => Promise<void>;
  onDelete?: (exceptionId: string) => Promise<void>;
}

function getDayKeyFromDateStr(dateStr: string): DayOfWeek {
  const d = parseLocalDate(dateStr);
  const dow = d.getDay();
  switch (dow) {
    case 1: return 'mon';
    case 2: return 'tue';
    case 3: return 'wed';
    case 4: return 'thu';
    case 5: return 'fri';
    default: return 'sat';
  }
}

function normalizeOptionalUrl(val: string): string {
  const clean = (val || '').trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  if (/^([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/.*)?$/i.test(clean)) return `https://${clean}`;
  return '';
}

export const ScheduleExceptionModal: React.FC<ScheduleExceptionModalProps> = ({
  isOpen,
  onClose,
  mode,
  subject,
  defaultDate,
  defaultSlotId = 1,
  existingException,
  allExceptions = [],
  timeSlots,
  dayTimeSlots,
  subgroups = [],
  disciplines = [],
  onSave,
  onDelete,
}) => {
  const baseSlots = timeSlots && timeSlots.length > 0 ? timeSlots : TIME_SLOTS;

  const [actionKind, setActionKind] = useState<'cancel' | 'reschedule'>('cancel');
  const [date, setDate] = useState(defaultDate || formatLocalDate(new Date()));
  const [newDate, setNewDate] = useState(defaultDate || formatLocalDate(new Date()));
  const [slotId, setSlotId] = useState<number>(subject?.slotId || defaultSlotId || 1);
  const [name, setName] = useState('');
  const [teacher, setTeacher] = useState('');
  const [room, setRoom] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [classroomUrl, setClassroomUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [subgroupId, setSubgroupId] = useState<string>('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync modal state on open
  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    const initDate = existingException?.date || defaultDate || formatLocalDate(new Date());
    setDate(initDate);

    if (mode === 'extra') {
      setName(existingException?.name || '');
      setTeacher(existingException?.teacher || '');
      setRoom(existingException?.room || '');
      setVideoUrl(
        existingException?.teamsUrl ||
          existingException?.meetUrl ||
          existingException?.zoomUrl ||
          ''
      );
      setClassroomUrl(existingException?.classroomUrl || '');
      setNotes(existingException?.notes || '');
      setSubgroupId(existingException?.subgroupId || '');
      setSlotId(existingException?.slotId || defaultSlotId || 1);
      setReason(existingException?.reason || '');
      setNewDate(initDate);
    } else if (subject) {
      const matched =
        existingException ||
        allExceptions.find(
          (ex) => ex.targetScheduleItemId === subject.id && ex.date === initDate
        );
      setActionKind(matched?.kind === 'reschedule' ? 'reschedule' : 'cancel');
      setNewDate(matched?.newDate || initDate);
      setSlotId(matched?.slotId || subject.slotId);
      setName(matched?.name || subject.name);
      setTeacher(matched?.teacher ?? subject.teacher ?? '');
      setRoom(matched?.room ?? subject.room ?? '');
      setVideoUrl(
        matched?.teamsUrl ||
          matched?.meetUrl ||
          matched?.zoomUrl ||
          subject.teamsUrl ||
          subject.meetUrl ||
          subject.zoomUrl ||
          ''
      );
      setClassroomUrl(matched?.classroomUrl ?? subject.classroomUrl ?? '');
      setNotes(matched?.notes ?? subject.notes ?? '');
      setSubgroupId(matched?.subgroupId ?? subject.subgroupId ?? '');
      setReason(matched?.reason || '');
    }
  }, [isOpen, mode, subject, existingException, defaultDate, defaultSlotId, allExceptions]);

  // If date changes in 'subject' mode, auto-load existing exception on that date if present
  const activeExceptionForDate =
    mode === 'subject' && subject
      ? allExceptions.find((ex) => ex.targetScheduleItemId === subject.id && ex.date === date) || null
      : existingException || null;

  const targetDayForSlots = getDayKeyFromDateStr(mode === 'subject' && actionKind === 'reschedule' ? newDate : date);
  const availableSlots = getTimeSlotsForDay(targetDayForSlots, baseSlots, dayTimeSlots);

  if (!isOpen) return null;

  const splitVideoFields = (rawUrl: string) => {
    const clean = normalizeOptionalUrl(rawUrl);
    if (!clean) {
      return { zoomUrl: '', meetUrl: '', teamsUrl: '' };
    }
    const lower = clean.toLowerCase();
    if (lower.includes('teams.microsoft.com') || lower.includes('teams.live.com')) {
      return { zoomUrl: '', meetUrl: '', teamsUrl: clean };
    }
    if (lower.includes('meet.google.com')) {
      return { zoomUrl: '', meetUrl: clean, teamsUrl: '' };
    }
    return { zoomUrl: clean, meetUrl: '', teamsUrl: '' };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!date) {
      setError('Оберіть дату');
      return;
    }

    setSaving(true);
    try {
      if (mode === 'extra') {
        if (!name.trim()) {
          setError('Введіть назву предмета');
          setSaving(false);
          return;
        }
        const vids = splitVideoFields(videoUrl);
        await onSave({
          ...(existingException?.id ? { id: existingException.id } : {}),
          kind: 'extra',
          date,
          slotId,
          name: name.trim(),
          teacher: teacher.trim(),
          room: room.trim(),
          notes: notes.trim(),
          classroomUrl: normalizeOptionalUrl(classroomUrl),
          subgroupId: subgroupId || undefined,
          reason: reason.trim() || undefined,
          ...vids,
        });
        onClose();
        return;
      }

      if (!subject) return;

      if (actionKind === 'cancel') {
        await onSave({
          kind: 'cancel',
          date,
          targetScheduleItemId: subject.id,
          reason: reason.trim() || undefined,
        });
        onClose();
        return;
      }

      const vids = splitVideoFields(videoUrl);
      await onSave({
        kind: 'reschedule',
        date,
        targetScheduleItemId: subject.id,
        newDate: newDate || date,
        slotId,
        name: name.trim() || subject.name,
        teacher: teacher.trim(),
        room: room.trim(),
        notes: notes.trim(),
        classroomUrl: normalizeOptionalUrl(classroomUrl),
        subgroupId: subgroupId || undefined,
        reason: reason.trim() || undefined,
        ...vids,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося зберегти зміну');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExisting = async () => {
    const idToDelete = activeExceptionForDate?.id;
    if (!idToDelete || !onDelete) return;
    setSaving(true);
    setError(null);
    try {
      await onDelete(idToDelete);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося видалити зміну');
    } finally {
      setSaving(false);
    }
  };

  const applyDisciplinePreset = (discName: string) => {
    setName(discName);
    const match = disciplines.find((d) => d.name.trim().toLowerCase() === discName.trim().toLowerCase());
    if (match) {
      if (match.teacher) setTeacher(match.teacher);
      if (match.room) setRoom(match.room);
      if (match.teamsUrl || match.meetUrl || match.zoomUrl) {
        setVideoUrl(match.teamsUrl || match.meetUrl || match.zoomUrl || '');
      }
      if (match.classroomUrl) setClassroomUrl(match.classroomUrl);
      if (match.subgroupId) setSubgroupId(match.subgroupId);
    }
  };

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      zIndexClass="z-[130]"
      ariaLabel={mode === 'extra' ? 'Разова пара або заміна' : 'Разова зміна пари на дату'}
    >
      <div data-sheet-header="true" className="flex items-center justify-between px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              mode === 'extra'
                ? 'bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400'
                : actionKind === 'cancel'
                ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
                : 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400'
            }`}
          >
            {mode === 'extra' ? (
              <CalendarPlus className="w-5 h-5" />
            ) : actionKind === 'cancel' ? (
              <CalendarX2 className="w-5 h-5" />
            ) : (
              <CalendarClock className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
              {mode === 'extra'
                ? existingException
                  ? 'Редагувати разову пару'
                  : 'Додати разову пару на дату'
                : 'Разова зміна на дату'}
            </h3>
            {subject && (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {subject.name} • Постійна сітка не змінюється
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 max-h-[78vh] overflow-y-auto">
        {mode === 'subject' && (
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setActionKind('cancel')}
              className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                actionKind === 'cancel'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CalendarX2 className="w-3.5 h-3.5" />
              <span>Скасувати пару</span>
            </button>
            <button
              type="button"
              onClick={() => setActionKind('reschedule')}
              className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                actionKind === 'reschedule'
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CalendarClock className="w-3.5 h-3.5" />
              <span>Перенести / Змінити</span>
            </button>
          </div>
        )}

        <div className={`grid gap-3 ${mode === 'subject' && actionKind === 'reschedule' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              {mode === 'subject' ? 'Дата пари у календарі' : 'Дата проведення'}
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => {
                const next = e.target.value;
                setDate(next);
                if (mode === 'subject' && newDate === date) {
                  setNewDate(next);
                }
              }}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:border-brand-green"
            />
          </div>

          {mode === 'subject' && actionKind === 'reschedule' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Нова дата проведення
              </label>
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:border-brand-green"
              />
            </div>
          )}
        </div>

        {(mode === 'extra' || actionKind === 'reschedule') && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Пара (час)
                </label>
                <select
                  value={slotId}
                  onChange={(e) => setSlotId(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:border-brand-green"
                >
                  {availableSlots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} ({s.start} – {s.end})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Аудиторія / Кабінет
                </label>
                <input
                  type="text"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="Ауд. 204 або Онлайн"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-green"
                />
              </div>
            </div>

            {mode === 'extra' && disciplines.length > 0 && (
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Швидкий вибір з предметів групи
                </label>
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) applyDisciplinePreset(e.target.value);
                  }}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold focus:outline-none focus:border-brand-green"
                >
                  <option value="">Обрати предмет для автозаповнення…</option>
                  {disciplines.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Назва предмета {mode === 'extra' ? '*' : ''}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required={mode === 'extra'}
                  placeholder="Наприклад: Консультація"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-green"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Викладач
                </label>
                <input
                  type="text"
                  value={teacher}
                  onChange={(e) => setTeacher(e.target.value)}
                  placeholder="ПІБ викладача"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-green"
                />
              </div>
            </div>

            {subgroups.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Підгрупа
                </label>
                <select
                  value={subgroupId}
                  onChange={(e) => setSubgroupId(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:border-brand-green"
                >
                  <option value="">Спільна пара для всієї групи</option>
                  {subgroups.map((sg) => (
                    <option key={sg.id} value={sg.id}>
                      {sg.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Відеозвʼязок (Zoom / Meet / Teams)
                </label>
                <input
                  type="text"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Google Classroom
                </label>
                <input
                  type="text"
                  value={classroomUrl}
                  onChange={(e) => setClassroomUrl(e.target.value)}
                  placeholder="https://classroom.google.com/..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Нотатка до пари
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Наприклад: Захист лабораторних"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green"
              />
            </div>
          </>
        )}

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
            Коментар / причина (необовʼязково)
          </label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={200}
            placeholder={
              actionKind === 'cancel'
                ? 'Наприклад: Викладач на конференції'
                : 'Наприклад: Перенесено за згодою групи'
            }
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-green"
          />
        </div>

        {error && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            {activeExceptionForDate && onDelete && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleDeleteExisting()}
                className="w-full sm:w-auto h-10 px-3.5 rounded-xl border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>{mode === 'extra' ? 'Видалити пару' : 'Відновити пару'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold"
            >
              Скасувати
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 sm:flex-none h-10 px-5 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Збереження...' : 'Застосувати'}</span>
            </button>
          </div>
        </div>
      </form>
    </BottomSheetModal>
  );
};
