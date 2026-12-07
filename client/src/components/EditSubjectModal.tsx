import React, { useState, useEffect } from 'react';
import { 
  X, 
  Video, 
  BookOpen, 
  User, 
  Trash2, 
  ExternalLink, 
  RefreshCw,
  Check,
  Copy,
  Plus,
  CalendarClock
} from 'lucide-react';
import { SubjectItem, WeekType, DayOfWeek, TimeSlot, DayTimeSlots, GroupSubgroup } from '../types';
import { TIME_SLOTS, DAYS } from '../utils/scheduleConstants';
import { getTimeSlotsForDay } from '../utils/timeSlotUtils';
import { GoogleMeetIcon } from './GoogleMeetIcon';
import { TeamsIcon } from './TeamsIcon';
import { Clock } from 'lucide-react';
import { BottomSheetModal } from './BottomSheetModal';

interface EditSubjectModalProps {
  subject: SubjectItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updated: SubjectItem, syncAllOccurrences?: boolean) => void;
  onDelete: (id: string) => void;
  onDuplicate?: (subject: SubjectItem, targetDay: DayOfWeek, targetSlotId: number, targetWeekType?: WeekType) => void;
  onOpenException?: (subject: SubjectItem) => void;
  allSchedule?: SubjectItem[];
  timeSlots?: TimeSlot[];
  dayTimeSlots?: DayTimeSlots;
  onOpenBellsModal?: () => void;
  isParityEnabled?: boolean;
  subgroups?: GroupSubgroup[];
  selectedSubgroupId?: string;
}

export const EditSubjectModal: React.FC<EditSubjectModalProps> = ({
  subject,
  isOpen,
  onClose,
  onSave,
  onDelete,
  onDuplicate,
  onOpenException,
  allSchedule = [],
  timeSlots,
  dayTimeSlots,
  onOpenBellsModal,
  isParityEnabled = true,
  subgroups = [],
  selectedSubgroupId,
}) => {
  const [formData, setFormData] = useState<SubjectItem | null>(null);
  const [videoPlatform, setVideoPlatform] = useState<'meet' | 'zoom' | 'teams' | 'none'>('zoom');
  const [copiedType, setCopiedType] = useState<string | null>(null);
  const [applyToAll, setApplyToAll] = useState(true);
  const [subgroupId, setSubgroupId] = useState<string | undefined>(undefined);

  const [showDuplicatePicker, setShowDuplicatePicker] = useState(false);
  const [duplicateTargetDay, setDuplicateTargetDay] = useState<DayOfWeek>('mon');
  const [duplicateTargetSlotId, setDuplicateTargetSlotId] = useState<number>(1);
  const [duplicateTargetWeekType, setDuplicateTargetWeekType] = useState<WeekType>('all');

  const baseSlots = timeSlots && timeSlots.length > 0 ? timeSlots : TIME_SLOTS;
  const activeSlots = formData ? getTimeSlotsForDay(formData.day, baseSlots, dayTimeSlots) : baseSlots;

  const handleCopy = (url: string, type: string) => {
    navigator.clipboard.writeText(url);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  // Find other occurrences of this subject in schedule (other days/slots)
  const otherOccurrences = React.useMemo(() => {
    if (!formData || !allSchedule || allSchedule.length === 0) return [];
    const nameNorm = formData.name.trim().toLowerCase();
    return allSchedule.filter(
      item => item.id !== formData.id && !item.isHoliday && item.name.trim().toLowerCase() === nameNorm
    );
  }, [formData?.name, formData?.id, allSchedule]);

  const prevSubjectIdRef = React.useRef<string | null>(null);
  const prevIsOpenRef = React.useRef(false);

  const normalizeUrl = (val: string) => {
    let clean = (val || '').trim();
    if (!clean) return '';
    clean = clean.replace(/^[`"'<(\[]+|[`"'>)\]]+$/g, '').trim();
    if (clean && !clean.startsWith('http://') && !clean.startsWith('https://')) {
      if (/^([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/.*)?$/i.test(clean)) {
        clean = `https://${clean}`;
      } else {
        return '';
      }
    }
    return clean;
  };

  useEffect(() => {
    const isOpening = isOpen && !prevIsOpenRef.current;
    const isNewSubject = isOpen && subject && subject.id !== prevSubjectIdRef.current;

    prevIsOpenRef.current = isOpen;
    if (subject) {
      prevSubjectIdRef.current = subject.id;
    }

    if ((isOpening || isNewSubject) && subject) {
      setFormData({ ...subject });
      setSubgroupId(
        subject.subgroupId ||
        (selectedSubgroupId && selectedSubgroupId !== 'all' ? selectedSubgroupId : undefined)
      );
      const currentPlatform = subject.teamsUrl?.trim()
        ? 'teams'
        : subject.meetUrl?.trim()
        ? 'meet'
        : subject.zoomUrl?.trim()
        ? 'zoom'
        : 'none';
      setVideoPlatform(currentPlatform);

      if (allSchedule && allSchedule.length > 0) {
        const nameNorm = subject.name.trim().toLowerCase();
        const others = allSchedule.filter(
          item => item.id !== subject.id && !item.isHoliday && item.name.trim().toLowerCase() === nameNorm
        );
        const hasDifferent = others.some(
          o => (o.zoomUrl || '').trim() !== (subject.zoomUrl || '').trim() ||
               (o.meetUrl || '').trim() !== (subject.meetUrl || '').trim() ||
               (o.teamsUrl || '').trim() !== (subject.teamsUrl || '').trim()
        );
        setApplyToAll(!hasDifferent);
      } else {
        setApplyToAll(true);
      }
    }
  }, [isOpen, subject?.id]);

  if (!isOpen || !formData) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      alert('Будь ласка, введіть назву предмета');
      return;
    }

    const cleanClassroom = normalizeUrl(formData.classroomUrl || '');
    const updated: SubjectItem = {
      ...formData,
      name: formData.name.trim(),
      teacher: (formData.teacher || '').trim(),
      room: (formData.room || '').trim(),
      notes: (formData.notes || '').trim(),
      classroomUrl: cleanClassroom,
      weekType: isParityEnabled ? formData.weekType : 'all',
      zoomUrl: videoPlatform === 'none' ? '' : normalizeUrl(formData.zoomUrl || ''),
      meetUrl: videoPlatform === 'none' ? '' : normalizeUrl(formData.meetUrl || ''),
      teamsUrl: videoPlatform === 'none' ? '' : normalizeUrl(formData.teamsUrl || ''),
      subgroupId: subgroupId || undefined,
    };
    onSave(updated, otherOccurrences.length > 0 ? applyToAll : true);
  };

  const activeVideoUrl = formData
    ? videoPlatform === 'zoom'
      ? formData.zoomUrl || ''
      : videoPlatform === 'meet'
      ? formData.meetUrl || ''
      : videoPlatform === 'teams'
      ? formData.teamsUrl || ''
      : ''
    : '';

  const setActiveVideoUrl = (val: string) => {
    if (!formData) return;
    if (videoPlatform === 'zoom') setFormData({ ...formData, zoomUrl: val });
    else if (videoPlatform === 'meet') setFormData({ ...formData, meetUrl: val });
    else if (videoPlatform === 'teams') setFormData({ ...formData, teamsUrl: val });
  };

  const handleVideoUrlChange = (val: string) => {
    if (!formData) return;
    const trimmed = val.trim().toLowerCase();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      if (trimmed.includes('teams.microsoft.com') || trimmed.includes('teams.live.com')) {
        setVideoPlatform('teams');
        setFormData({ ...formData, teamsUrl: val });
        return;
      }
      if (trimmed.includes('meet.google.com')) {
        setVideoPlatform('meet');
        setFormData({ ...formData, meetUrl: val });
        return;
      }
      if (trimmed.includes('zoom.us')) {
        setVideoPlatform('zoom');
        setFormData({ ...formData, zoomUrl: val });
        return;
      }
    }
    setActiveVideoUrl(val);
  };

  const slot = activeSlots.find(s => s.id === formData.slotId) || TIME_SLOTS.find(s => s.id === formData.slotId);
  const day = DAYS.find(d => d.id === formData.day);

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      ariaLabel="Налаштування предмета"
    >
      {/* Header */}
      <div data-sheet-header="true" className="flex items-center justify-between px-6 py-5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Налаштування предмета
            </h3>
            <div className="flex items-center gap-2 mt-0.5">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {day?.name} • {slot?.label || `${formData.slotId} пара`} ({slot?.start} – {slot?.end})
              </p>
              {onOpenBellsModal && (
                <button
                  type="button"
                  onClick={onOpenBellsModal}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline ml-1"
                >
                  <Clock className="w-3 h-3" />
                  <span>Час пар</span>
                </button>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {onOpenException && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenException(subject || formData);
              }}
              className="w-full py-2.5 px-3.5 rounded-2xl border border-amber-300/80 dark:border-amber-700/70 bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 text-amber-800 dark:text-amber-200 text-xs font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Скасувати або перенести лише на 1 конкретну дату</span>
              </span>
              <span className="text-[10px] opacity-80 shrink-0">Не змінює сітку →</span>
            </button>
          )}

          {/* Day & Slot Selection (Allows moving this pair to another day or slot) */}
          <div className="grid grid-cols-2 gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                День тижня
              </label>
              <select
                value={formData.day}
                onChange={(e) => setFormData({ ...formData, day: e.target.value as DayOfWeek })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold focus:outline-none focus:border-brand-green"
              >
                {DAYS.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Пара (час)
                </label>
                {onOpenBellsModal && (
                  <button
                    type="button"
                    onClick={onOpenBellsModal}
                    className="text-[10px] font-bold text-brand-green dark:text-emerald-400 hover:underline flex items-center gap-1"
                  >
                    <Clock className="w-2.5 h-2.5" />
                    <span>Дзвінки</span>
                  </button>
                )}
              </div>
              <select
                value={formData.slotId}
                onChange={(e) => setFormData({ ...formData, slotId: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold focus:outline-none focus:border-brand-green"
              >
                {activeSlots.map(s => (
                  <option key={s.id} value={s.id}>{s.label} ({s.start} – {s.end})</option>
                ))}
              </select>
            </div>
          </div>

          {/* Dynamic Subgroup Selector */}
          {subgroups.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-purple-500/10 border border-purple-500/20 space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wider">
                  Підгрупа / Вибіркова
                </label>
                <span className="text-[10px] text-purple-600 dark:text-purple-400 font-medium">
                  Фільтр для учасників підгрупи
                </span>
              </div>
              <select
                value={subgroupId || ''}
                onChange={(e) => setSubgroupId(e.target.value || undefined)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-purple-300 dark:border-purple-700/60 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold focus:outline-none focus:border-purple-500"
              >
                <option value="">Спільна пара для всієї групи</option>
                {subgroups.map((sg) => (
                  <option key={sg.id} value={sg.id}>
                    {sg.name}{sg.shortName ? ` (${sg.shortName})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Subject Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Назва предмета *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Наприклад: Технології захисту інформації"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm focus:border-brand-green focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-all"
              required
            />
          </div>

          {/* Teacher Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Викладач
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={formData.teacher}
                onChange={(e) => setFormData({ ...formData, teacher: e.target.value })}
                placeholder="ПІБ викладача"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm focus:border-brand-green focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-all"
              />
            </div>
          </div>

          {/* Video Platform Selection (Zoom, Google Meet, Microsoft Teams, None) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Відеозв'язок (де проходить пара)
              </label>

              {videoPlatform !== 'none' && activeVideoUrl && (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleCopy(activeVideoUrl, videoPlatform)}
                    className="text-xs text-slate-500 hover:text-brand-green dark:hover:text-emerald-400 flex items-center gap-1 font-medium transition-colors"
                    title="Скопіювати посилання"
                  >
                    {copiedType === videoPlatform ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedType === videoPlatform ? 'Скопійовано' : 'Копіювати'}</span>
                  </button>
                  <a
                    href={activeVideoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-brand-green dark:text-emerald-400 hover:underline flex items-center gap-1"
                  >
                    <span>Перевірити</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>

            {/* Platform Selector Buttons (preserves all platform URLs independently) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setVideoPlatform('zoom')}
                className={`py-2 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  videoPlatform === 'zoom'
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 ring-2 ring-sky-500/20'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Video className="w-3.5 h-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                <span>Zoom</span>
                {Boolean(formData.zoomUrl?.trim()) && <span className="w-1.5 h-1.5 rounded-full bg-sky-500 shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => setVideoPlatform('meet')}
                className={`py-2 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  videoPlatform === 'meet'
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <GoogleMeetIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Meet</span>
                {Boolean(formData.meetUrl?.trim()) && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => setVideoPlatform('teams')}
                className={`py-2 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  videoPlatform === 'teams'
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 ring-2 ring-indigo-500/20'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <TeamsIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Teams</span>
                {Boolean(formData.teamsUrl?.trim()) && <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setVideoPlatform('none');
                  setFormData({ ...formData, zoomUrl: '', meetUrl: '', teamsUrl: '' });
                }}
                className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  videoPlatform === 'none'
                    ? 'border-slate-400 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <X className="w-3.5 h-3.5 opacity-60" />
                <span>Без відео</span>
              </button>
            </div>

            {/* Video Link Input */}
            {videoPlatform !== 'none' ? (
              <div className="space-y-1.5 animate-fade-in">
                <div className="relative">
                  <input
                    type="text"
                    value={activeVideoUrl}
                    onChange={(e) => handleVideoUrlChange(e.target.value)}
                    onBlur={(e) => {
                      const norm = normalizeUrl(e.target.value);
                      if (norm !== e.target.value) setActiveVideoUrl(norm);
                    }}
                    placeholder={
                      videoPlatform === 'teams'
                        ? 'https://teams.microsoft.com/l/meetup-join/...'
                        : videoPlatform === 'meet'
                        ? 'https://meet.google.com/xxx-yyyy-zzz'
                        : 'https://us05web.zoom.us/j/...'
                    }
                    className={`w-full pl-4 pr-10 py-2.5 rounded-xl border bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-all ${
                      videoPlatform === 'teams'
                        ? 'border-indigo-300 dark:border-indigo-800/80 focus:border-indigo-500'
                        : videoPlatform === 'meet'
                        ? 'border-emerald-300 dark:border-emerald-800/80 focus:border-emerald-500'
                        : 'border-sky-300 dark:border-sky-800/80 focus:border-sky-500'
                    }`}
                  />
                  {activeVideoUrl && (
                    <button
                      type="button"
                      onClick={() => setActiveVideoUrl('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                      title="Очистити посилання"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-slate-400 dark:text-slate-500 italic px-1">
                Пара проводиться очно або посилання на відеозв&apos;язок не потрібне
              </p>
            )}
          </div>

          {/* Scope of link selector if there are multiple occurrences */}
          {otherOccurrences.length > 0 && videoPlatform !== 'none' && activeVideoUrl && (
            <div className="mt-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 space-y-2">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
                Застосування посилання ({videoPlatform === 'teams' ? 'Microsoft Teams' : videoPlatform === 'meet' ? 'Google Meet' : 'Zoom'}):
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setApplyToAll(false)}
                  className={`p-2.5 rounded-xl text-left border text-xs transition-all cursor-pointer ${
                    !applyToAll
                      ? 'border-brand-green bg-emerald-50 dark:bg-emerald-950/40 text-brand-green dark:text-emerald-400 font-bold shadow-sm'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <div className="font-bold flex items-center justify-between">
                    <span>Тільки для цієї пари</span>
                    {!applyToAll && <Check className="w-3.5 h-3.5" />}
                  </div>
                  <div className="text-[10px] opacity-75 font-normal mt-0.5">
                    {day?.name || formData.day}, {slot?.label || `${formData.slotId} пара`}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setApplyToAll(true)}
                  className={`p-2.5 rounded-xl text-left border text-xs transition-all cursor-pointer ${
                    applyToAll
                      ? 'border-brand-green bg-emerald-50 dark:bg-emerald-950/40 text-brand-green dark:text-emerald-400 font-bold shadow-sm'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <div className="font-bold flex items-center justify-between">
                    <span>Для всіх днів предмета</span>
                    {applyToAll && <Check className="w-3.5 h-3.5" />}
                  </div>
                  <div className="text-[10px] opacity-75 font-normal mt-0.5">
                    Всі {otherOccurrences.length + 1} пар у розкладі
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Google Classroom URL */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span>Посилання на Google Classroom</span>
              </label>
              {formData.classroomUrl && (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleCopy(formData.classroomUrl!, 'classroom')}
                    className="text-xs text-slate-500 hover:text-sky-600 flex items-center gap-1 font-medium transition-colors"
                    title="Скопіювати посилання Classroom"
                  >
                    {copiedType === 'classroom' ? <Check className="w-3.5 h-3.5 text-sky-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedType === 'classroom' ? 'Скопійовано' : 'Копіювати'}</span>
                  </button>
                  <a
                    href={formData.classroomUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-sky-600 hover:underline flex items-center gap-1"
                  >
                    <span>Перевірити</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>
            <div className="relative">
              <input
                type="text"
                value={formData.classroomUrl || ''}
                onChange={(e) => setFormData({ ...formData, classroomUrl: e.target.value })}
                onBlur={(e) => {
                  const norm = normalizeUrl(e.target.value);
                  if (norm !== e.target.value) {
                    setFormData({ ...formData, classroomUrl: norm });
                  }
                }}
                placeholder="https://classroom.google.com/c/..."
                className="w-full pl-4 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm focus:border-sky-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-all"
              />
              {formData.classroomUrl && (
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, classroomUrl: '' })}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                  title="Очистити посилання Classroom"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Week Type Selector - only shown if parity is enabled */}
          {isParityEnabled && (
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Періодичність пари
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'all' as WeekType, label: 'Щотижня', desc: 'Кожен тиждень' },
                  { id: 'num' as WeekType, label: 'Чисельник', desc: 'Тільки по чис' },
                  { id: 'denom' as WeekType, label: 'Знаменник', desc: 'Тільки по знам' },
                ].map((type) => {
                  const isSelected = formData.weekType === type.id;
                  return (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => setFormData({ ...formData, weekType: type.id })}
                      className={`p-2.5 rounded-xl border text-center transition-all ${
                        isSelected
                          ? 'border-brand-green bg-emerald-50 dark:bg-emerald-950/40 text-brand-green dark:text-emerald-300 font-bold shadow-sm'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs">{type.label}</div>
                      <div className="text-[10px] opacity-75">{type.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Room & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Аудиторія / Кабінет
              </label>
              <input
                type="text"
                value={formData.room || ''}
                onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                placeholder="Ауд. 204, корп. 1"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-xs focus:border-brand-green focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Нотатки
                </label>
                {formData.notes && (
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, notes: '' })}
                    className="text-[11px] text-red-500 hover:text-red-700 dark:hover:text-red-400 font-semibold flex items-center gap-1 transition-colors"
                    title="Очистити поле нотаток"
                  >
                    <X className="w-3 h-3" />
                    <span>Очистити</span>
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type="text"
                  value={formData.notes || ''}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Лекція, Лабораторна..."
                  className={`w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-xs focus:border-brand-green focus:outline-none ${formData.notes ? 'pr-9' : ''}`}
                />
                {formData.notes && (
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, notes: '' })}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-red-500 dark:hover:text-red-400 rounded-lg transition-colors"
                    title="Стерти нотатку"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Auto-sync hint */}
          <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              {otherOccurrences.length > 0
                ? applyToAll
                  ? `Посилання Zoom / Meet буде оновлено для всіх ${otherOccurrences.length + 1} пар цього предмета у розкладі.`
                  : `Посилання Zoom / Meet буде збережено лише для цієї пари (${day?.shortName || formData.day}, ${slot?.label || `${formData.slotId} пара`}). Інші дні не зміняться.`
                : 'Посилання на Zoom, Google Meet та Classroom збережуться для цього предмета.'}
            </span>
          </div>

          {/* Duplicate to another day panel */}
          {showDuplicatePicker && (
            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                  <Copy className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400" />
                  <span>Дублювати цю пару в інший день</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowDuplicatePicker(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs p-1"
                >
                  ✕
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                    Куди (день)
                  </label>
                  <select
                    value={duplicateTargetDay}
                    onChange={(e) => setDuplicateTargetDay(e.target.value as DayOfWeek)}
                    className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
                  >
                    {DAYS.map(d => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                    Яка пара
                  </label>
                  <select
                    value={duplicateTargetSlotId}
                    onChange={(e) => setDuplicateTargetSlotId(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
                  >
                    {activeSlots.map(s => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {isParityEnabled && (
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                    Періодичність копії
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'all' as WeekType, label: 'Щотижня' },
                      { id: 'num' as WeekType, label: 'Чисельник' },
                      { id: 'denom' as WeekType, label: 'Знаменник' },
                    ].map(t => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setDuplicateTargetWeekType(t.id)}
                        className={`py-1.5 px-2 rounded-xl border text-[11px] font-semibold text-center transition-all ${
                          duplicateTargetWeekType === t.id
                            ? 'border-brand-green bg-white dark:bg-slate-900 text-brand-green dark:text-emerald-400 font-bold shadow-sm'
                            : 'border-emerald-200 dark:border-emerald-800/60 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  if (onDuplicate) {
                    onDuplicate(formData, duplicateTargetDay, duplicateTargetSlotId, duplicateTargetWeekType);
                    setShowDuplicatePicker(false);
                    onClose();
                  }
                }}
                className="w-full py-2 px-3 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Створити копію пари</span>
              </button>
            </div>
          )}

          {/* Actions Footer */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Видалити цю пару з розкладу? Посилання та дані предмета залишаться збереженими в каталозі.')) {
                    onDelete(formData.id);
                    onClose();
                  }
                }}
                className="w-10 h-10 rounded-xl border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center transition-colors shrink-0"
                title="Видалити цю пару з цього дня розкладу"
                aria-label="Видалити пару"
              >
                <Trash2 className="w-4 h-4 text-red-500" />
              </button>

              {onDuplicate && (
                <button
                  type="button"
                  onClick={() => setShowDuplicatePicker(!showDuplicatePicker)}
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all shrink-0 ${
                    showDuplicatePicker
                      ? 'border-brand-green bg-emerald-50 dark:bg-emerald-950/40 text-brand-green dark:text-emerald-400'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  title="Дублювати цю пару на інший день тижня"
                  aria-label="Дублювати пару"
                >
                  <Copy className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors shrink-0"
              >
                Скасувати
              </button>
              <button
                type="submit"
                className="h-10 px-5 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-brand-green/20 transition-all shrink-0 cursor-pointer"
                title="Зберегти зміни"
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>Зберегти</span>
              </button>
            </div>
          </div>
        </form>
    </BottomSheetModal>
  );
};
