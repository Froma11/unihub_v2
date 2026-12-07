import React, { useState } from 'react';
import { X, Video, Plus, Clock } from 'lucide-react';
import { SubjectItem, DayOfWeek, WeekType, TimeSlot, DayTimeSlots, Discipline, GroupSubgroup } from '../types';
import { TIME_SLOTS, DAYS } from '../utils/scheduleConstants';
import { getTimeSlotsForDay } from '../utils/timeSlotUtils';
import { GoogleMeetIcon } from './GoogleMeetIcon';
import { TeamsIcon } from './TeamsIcon';
import { BottomSheetModal } from './BottomSheetModal';

interface AddSubjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (subject: Omit<SubjectItem, 'id'>) => void;
  defaultDay?: DayOfWeek;
  defaultSlotId?: number;
  defaultWeekType?: WeekType;
  defaultSubgroupId?: string;
  selectedSubgroupId?: string;
  subgroups?: GroupSubgroup[];
  timeSlots?: TimeSlot[];
  dayTimeSlots?: DayTimeSlots;
  disciplines?: Discipline[];
  prefillDiscipline?: Partial<Discipline> | null;
  onOpenBellsModal?: () => void;
  isParityEnabled?: boolean;
}

export const AddSubjectModal: React.FC<AddSubjectModalProps> = ({
  isOpen,
  onClose,
  onAdd,
  defaultDay = 'mon',
  defaultSlotId = 1,
  defaultWeekType = 'all',
  defaultSubgroupId,
  selectedSubgroupId,
  subgroups = [],
  timeSlots = TIME_SLOTS,
  dayTimeSlots,
  disciplines = [],
  prefillDiscipline = null,
  onOpenBellsModal,
  isParityEnabled = true,
}) => {
  const baseSlots = timeSlots && timeSlots.length > 0 ? timeSlots : TIME_SLOTS;
  const [day, setDay] = useState<DayOfWeek>(defaultDay);
  const activeSlots = getTimeSlotsForDay(day, baseSlots, dayTimeSlots);
  const [slotId, setSlotId] = useState<number>(defaultSlotId);
  const [weekType, setWeekType] = useState<WeekType>(defaultWeekType || 'all');
  const [name, setName] = useState('');
  const [teacher, setTeacher] = useState('');
  const [room, setRoom] = useState('');
  const [videoPlatform, setVideoPlatform] = useState<'meet' | 'zoom' | 'teams' | 'none'>('zoom');
  const [zoomUrl, setZoomUrl] = useState('');
  const [meetUrl, setMeetUrl] = useState('');
  const [teamsUrl, setTeamsUrl] = useState('');
  const [classroomUrl, setClassroomUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [subgroupId, setSubgroupId] = useState<string | undefined>(() => {
    if (defaultSubgroupId && defaultSubgroupId !== 'all') return defaultSubgroupId;
    if (selectedSubgroupId && selectedSubgroupId !== 'all') return selectedSubgroupId;
    return undefined;
  });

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

  React.useEffect(() => {
    const isOpening = isOpen && !prevIsOpenRef.current;
    prevIsOpenRef.current = isOpen;

    if (isOpening) {
      setDay(defaultDay);
      setSlotId(defaultSlotId);
      setName(prefillDiscipline?.name || '');
      setTeacher(prefillDiscipline?.teacher || '');
      setRoom(prefillDiscipline?.room || '');
      setZoomUrl(prefillDiscipline?.zoomUrl || '');
      setMeetUrl(prefillDiscipline?.meetUrl || '');
      setTeamsUrl(prefillDiscipline?.teamsUrl || '');
      setVideoPlatform(
        prefillDiscipline?.teamsUrl
          ? 'teams'
          : prefillDiscipline?.meetUrl
          ? 'meet'
          : 'zoom'
      );
      setClassroomUrl(prefillDiscipline?.classroomUrl || '');
      setNotes(prefillDiscipline?.notes || '');
      setWeekType(defaultWeekType || 'all');
      const initialSubgroup = prefillDiscipline?.subgroupId
        ? prefillDiscipline.subgroupId
        : (defaultSubgroupId && defaultSubgroupId !== 'all')
        ? defaultSubgroupId
        : (selectedSubgroupId && selectedSubgroupId !== 'all' ? selectedSubgroupId : undefined);
      setSubgroupId(initialSubgroup);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const currentVideoUrl =
    videoPlatform === 'zoom' ? zoomUrl : videoPlatform === 'meet' ? meetUrl : videoPlatform === 'teams' ? teamsUrl : '';

  const setCurrentVideoUrl = (val: string) => {
    if (videoPlatform === 'zoom') setZoomUrl(val);
    else if (videoPlatform === 'meet') setMeetUrl(val);
    else if (videoPlatform === 'teams') setTeamsUrl(val);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      alert('Будь ласка, введіть назву предмета');
      return;
    }

    onAdd({
      day,
      slotId,
      weekType: isParityEnabled ? weekType : 'all',
      name: name.trim(),
      teacher: teacher.trim(),
      room: room.trim(),
      zoomUrl: normalizeUrl(zoomUrl),
      meetUrl: normalizeUrl(meetUrl),
      teamsUrl: normalizeUrl(teamsUrl),
      classroomUrl: normalizeUrl(classroomUrl),
      notes: notes.trim(),
      subgroupId: subgroupId || undefined,
    });

    onClose();
  };

  const handleVideoUrlChange = (val: string) => {
    const trimmed = val.trim().toLowerCase();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      if (trimmed.includes('teams.microsoft.com') || trimmed.includes('teams.live.com')) {
        setVideoPlatform('teams');
        setTeamsUrl(val);
        return;
      }
      if (trimmed.includes('meet.google.com')) {
        setVideoPlatform('meet');
        setMeetUrl(val);
        return;
      }
      if (trimmed.includes('zoom.us')) {
        setVideoPlatform('zoom');
        setZoomUrl(val);
        return;
      }
    }
    setCurrentVideoUrl(val);
  };

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      ariaLabel="Додати нову пару в розклад"
    >
      <div data-sheet-header="true" className="flex items-center justify-between px-6 py-5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Додати нову пару в розклад
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Вкажіть день, пару, посилання та викладача
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Quick Select from Saved Disciplines Catalog */}
          {disciplines && disciplines.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                  <span>⚡ Швидкий вибір зі збережених</span>
                </label>
                <span className="text-[10px] bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 font-bold px-2 py-0.5 rounded-full">
                  {disciplines.length} в каталозі
                </span>
              </div>
              <select
                defaultValue=""
                onChange={(e) => {
                  const selectedId = e.target.value;
                  const found = disciplines.find(d => d.id === selectedId || d.name === selectedId);
                  if (found) {
                    setName(found.name);
                    if (found.teacher) setTeacher(found.teacher);
                    if (found.room) setRoom(found.room);
                    if (found.classroomUrl) setClassroomUrl(found.classroomUrl);
                    setZoomUrl(found.zoomUrl || '');
                    setMeetUrl(found.meetUrl || '');
                    setTeamsUrl(found.teamsUrl || '');
                    if (found.teamsUrl) setVideoPlatform('teams');
                    else if (found.meetUrl) setVideoPlatform('meet');
                    else if (found.zoomUrl) setVideoPlatform('zoom');
                    if (found.subgroupId) setSubgroupId(found.subgroupId);
                  }
                  e.target.value = '';
                }}
                className="w-full px-3 py-2 text-xs rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold focus:outline-none focus:ring-2 focus:ring-brand-green/30 cursor-pointer"
              >
                <option value="">— Обрати збережений предмет для автозаповнення —</option>
                {disciplines.map(d => (
                  <option key={d.id} value={d.id}>
                    {d.name}{d.teacher ? ` • ${d.teacher}` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Day and Slot selection */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                День тижня
              </label>
              <select
                value={day}
                onChange={(e) => {
                  const newDay = e.target.value as DayOfWeek;
                  setDay(newDay);
                }}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none"
              >
                {DAYS.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Пара
                </label>
                {onOpenBellsModal && (
                  <button
                    type="button"
                    onClick={onOpenBellsModal}
                    className="text-[11px] font-bold text-brand-green dark:text-emerald-400 hover:underline flex items-center gap-1"
                    title="Налаштувати розклад дзвінків (час пар)"
                  >
                    <Clock className="w-3 h-3" />
                    <span>Час пар</span>
                  </button>
                )}
              </div>
              <select
                value={slotId}
                onChange={(e) => setSlotId(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none font-medium"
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

          {/* Week type - only shown if parity is enabled */}
          {isParityEnabled && (
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Періодичність
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'all' as WeekType, label: 'Щотижня' },
                  { id: 'num' as WeekType, label: 'Чисельник' },
                  { id: 'denom' as WeekType, label: 'Знаменник' },
                ].map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setWeekType(t.id)}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold text-center transition-all ${
                      weekType === t.id
                        ? 'border-brand-green bg-emerald-50 dark:bg-emerald-950/40 text-brand-green dark:text-emerald-400'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Subject Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Назва предмета *
            </label>
            <input
              type="text"
              list="catalog-disciplines-datalist"
              value={name}
              onChange={(e) => {
                const val = e.target.value;
                setName(val);
                const found = disciplines.find(d => d.name.trim().toLowerCase() === val.trim().toLowerCase());
                if (found) {
                  if (found.teacher) setTeacher(found.teacher);
                  if (found.room) setRoom(found.room);
                  if (found.classroomUrl) setClassroomUrl(found.classroomUrl);
                  if (found.zoomUrl) setZoomUrl(found.zoomUrl);
                  if (found.meetUrl) setMeetUrl(found.meetUrl);
                  if (found.teamsUrl) setTeamsUrl(found.teamsUrl);
                  if (found.teamsUrl) setVideoPlatform('teams');
                  else if (found.meetUrl) setVideoPlatform('meet');
                  else if (found.zoomUrl) setVideoPlatform('zoom');
                }
                if (found?.subgroupId) {
                  setSubgroupId(found.subgroupId);
                }
              }}
              placeholder="Введіть назву предмета"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-green"
              required
            />
            {disciplines && disciplines.length > 0 && (
              <datalist id="catalog-disciplines-datalist">
                {disciplines.map(d => (
                  <option key={d.id} value={d.name}>
                    {d.teacher ? `${d.teacher}` : ''}
                  </option>
                ))}
              </datalist>
            )}
          </div>

          {/* Teacher */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Викладач
            </label>
            <input
              type="text"
              value={teacher}
              onChange={(e) => setTeacher(e.target.value)}
              placeholder="ПІБ викладача"
              className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none"
            />
          </div>

          {/* Video Platform Selection (Zoom, Google Meet, Microsoft Teams, None) */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Відеозв'язок (де проходить пара)
            </label>
            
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
                {zoomUrl && <span className="w-1.5 h-1.5 rounded-full bg-sky-500 shrink-0" />}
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
                {meetUrl && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />}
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
                {teamsUrl && <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setVideoPlatform('none');
                  setZoomUrl('');
                  setMeetUrl('');
                  setTeamsUrl('');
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

            {/* Input Field based on selected platform */}
            {videoPlatform !== 'none' ? (
              <div className="space-y-1.5 animate-fade-in">
                <div className="relative">
                  <input
                    type="text"
                    value={currentVideoUrl}
                    onChange={(e) => handleVideoUrlChange(e.target.value)}
                    onBlur={(e) => {
                      const norm = normalizeUrl(e.target.value);
                      if (norm !== e.target.value) setCurrentVideoUrl(norm);
                    }}
                    placeholder={
                      videoPlatform === 'teams'
                        ? 'https://teams.microsoft.com/l/meetup-join/...'
                        : videoPlatform === 'meet'
                        ? 'https://meet.google.com/xxx-yyyy-zzz'
                        : 'https://us05web.zoom.us/j/...'
                    }
                    className={`w-full pl-3.5 pr-10 py-2.5 rounded-xl border bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none transition-all ${
                      videoPlatform === 'teams'
                        ? 'border-indigo-300 dark:border-indigo-800/80 focus:border-indigo-500'
                        : videoPlatform === 'meet'
                        ? 'border-emerald-300 dark:border-emerald-800/80 focus:border-emerald-500'
                        : 'border-sky-300 dark:border-sky-800/80 focus:border-sky-500'
                    }`}
                  />
                  {currentVideoUrl && (
                    <button
                      type="button"
                      onClick={() => setCurrentVideoUrl('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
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

          {/* Classroom */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Google Classroom (необов'язково)
            </label>
            <div className="relative">
              <input
                type="text"
                value={classroomUrl}
                onChange={(e) => setClassroomUrl(e.target.value)}
                onBlur={(e) => {
                  const norm = normalizeUrl(e.target.value);
                  if (norm !== e.target.value) setClassroomUrl(norm);
                }}
                placeholder="https://classroom.google.com/..."
                className="w-full pl-4 pr-10 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-sky-500 transition-all"
              />
              {classroomUrl && (
                <button
                  type="button"
                  onClick={() => setClassroomUrl('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                  title="Очистити посилання Classroom"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Room & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Аудиторія / Кабінет
              </label>
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="Ауд. 204, корп. 1"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Нотатки (тип пари)
                </label>
                {notes && (
                  <button
                    type="button"
                    onClick={() => setNotes('')}
                    className="text-[11px] text-red-500 hover:text-red-700 dark:hover:text-red-400 font-semibold flex items-center gap-1 transition-colors"
                  >
                    <X className="w-3 h-3" />
                    <span>Очистити</span>
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Лекція, Лабораторна..."
                  className={`w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green ${notes ? 'pr-9' : ''}`}
                />
                {notes && (
                  <button
                    type="button"
                    onClick={() => setNotes('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-red-500 dark:hover:text-red-400 rounded-lg transition-colors"
                    title="Стерти нотатку"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Скасувати
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-xl bg-brand-green text-white text-xs font-bold hover:bg-emerald-700 transition-all flex items-center gap-1.5 shadow-md shadow-brand-green/20"
            >
              <Plus className="w-4 h-4" />
              <span>Додати</span>
            </button>
          </div>
        </form>
    </BottomSheetModal>
  );
};
