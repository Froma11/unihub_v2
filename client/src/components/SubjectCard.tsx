import React, { useState } from 'react';
import { 
  Video, 
  BookOpen, 
  User, 
  Edit2, 
  Check, 
  Copy, 
  MapPin, 
  Coffee, 
  Info, 
  Clock,
  CheckCircle2
} from 'lucide-react';
import { SubjectItem, TimeSlot } from '../types';
import { TIME_SLOTS } from '../utils/scheduleConstants';
import { trackPairClick } from '../utils/pairStats';
import { GoogleMeetIcon } from './GoogleMeetIcon';
import { TeamsIcon } from './TeamsIcon';
import { getVideoLinkInfo, getWeekTypeLabel } from '../utils/scheduleUtils';
import { haptics } from '../utils/haptics';

interface SubjectCardProps {
  item: SubjectItem;
  slot?: TimeSlot;
  isCurrent?: boolean;
  isPassed?: boolean;
  onEdit: (item: SubjectItem) => void;
  compact?: boolean;
  isEditMode?: boolean;
}

export const SubjectCard: React.FC<SubjectCardProps> = ({
  item,
  slot,
  isCurrent = false,
  isPassed = false,
  onEdit,
  compact = false,
  isEditMode = false,
}) => {
  const [copiedType, setCopiedType] = useState<string | null>(null);

  const matchedSlot = slot || TIME_SLOTS.find(s => s.id === item.slotId);
  const videoInfo = getVideoLinkInfo(item);

  const handleCopy = (e: React.MouseEvent, url: string, type: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(url);
    haptics.success();
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  // Holiday special card
  if (item.isHoliday) {
    return (
      <div 
        onClick={() => isEditMode && onEdit(item)}
        className={`h-full min-h-[160px] rounded-2xl p-5 border border-dashed border-slate-300/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex flex-col items-center justify-center text-center transition-all ${
          isEditMode ? 'cursor-pointer hover:border-brand-green/60 hover:bg-emerald-50/10' : ''
        }`}
      >
        <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center mb-2">
          <Coffee className="w-5 h-5 text-emerald-500" />
        </div>
        <span className="font-bold text-slate-800 dark:text-slate-200 text-sm">{item.name}</span>
        <span className="text-xs text-slate-400 dark:text-slate-500 mt-1">{item.notes || 'Пар немає'}</span>
        {isEditMode && (
          <span className="mt-2 text-[10px] text-brand-green dark:text-emerald-400 font-semibold opacity-80">
            Натисніть для зміни
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      onClick={() => isEditMode && onEdit(item)}
      className={`group relative flex flex-col justify-between rounded-2xl p-3.5 sm:p-4 h-full transition-all duration-200 ${
        isCurrent
          ? 'bg-emerald-50/40 dark:bg-gradient-to-br dark:from-[#0e3d29] dark:via-[#0d4d31] dark:to-[#0a3824] border-2 border-emerald-500 dark:border-emerald-400 shadow-md shadow-emerald-500/10 dark:shadow-dark-glow-emerald ring-2 ring-emerald-500/20 text-slate-900 dark:text-white'
          : 'bg-white dark:bg-surface-dark2 border border-slate-200/80 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-emerald-500/35 shadow-sm dark:shadow-dark-card hover:shadow-md dark:hover:shadow-dark-card-hover dark:hover:bg-surface-dark3'
      } ${isEditMode ? 'cursor-pointer hover:border-brand-green dark:hover:border-brand-green' : ''}`}
    >
      {/* Top Header: Slot Time, Live Status & Edit Button */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          {/* Time & Slot Badge + Week Type Badge */}
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            {matchedSlot ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-black/30 px-2.5 py-1 rounded-lg border border-slate-200/60 dark:border-white/10 shrink-0">
                <Clock className="w-3 h-3 text-brand-green dark:text-emerald-400 shrink-0" />
                <span>{matchedSlot.label} • {matchedSlot.start} – {matchedSlot.end}</span>
              </span>
            ) : null}

            {item.weekType !== 'all' && (
              <span className={`inline-flex items-center text-[10px] font-extrabold px-2 py-0.5 rounded-lg border shrink-0 ${
                item.weekType === 'num'
                  ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200/60 dark:border-indigo-800/60'
                  : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200/60 dark:border-emerald-800/60'
              }`}>
                {getWeekTypeLabel(item.weekType)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Live pulsing beacon if active */}
            {isCurrent && (
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-500 text-white shadow-sm shadow-emerald-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                <span>Зараз</span>
              </span>
            )}

            {/* Completed / Passed badge */}
            {!isCurrent && isPassed && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/90 px-2 py-0.5 rounded-full border border-slate-200/50 dark:border-slate-700/50">
                <CheckCircle2 className="w-3 h-3 text-slate-400" />
                <span>Завершена</span>
              </span>
            )}

            {/* Quick Edit icon (visible ONLY in edit mode) */}
            {isEditMode && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(item);
                }}
                className="p-1.5 rounded-lg text-brand-green dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-brand-green hover:text-white transition-all"
                title="Редагувати предмет і посилання"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Subject Title (Spacious, comfortably readable) */}
        <h4 className="font-bold text-slate-900 dark:text-white text-sm md:text-[15px] leading-snug tracking-tight">
          {item.name}
        </h4>

        {/* Teacher Full Name (NO truncation, full comfortable view) */}
        {item.teacher && (
          <div className="flex items-start gap-2 text-xs md:text-sm text-slate-600 dark:text-slate-300 mt-2">
            <User className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span className="leading-snug font-medium">{item.teacher}</span>
          </div>
        )}

        {/* Notes / Room */}
        {(item.room || (item.notes && item.notes !== 'Знаменник' && item.notes !== 'Чисельник')) && (
          <div className="flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500 mt-2">
            {item.room ? <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" /> : <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
            <span className="leading-tight">{item.room || item.notes}</span>
          </div>
        )}
      </div>

      {/* Bottom Action Buttons: Video Link (Zoom / Meet) & Classroom */}
      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/[0.08] flex items-center gap-1.5 flex-wrap">
        {/* If item has both Meet and Zoom */}
        {videoInfo.hasBoth ? (
          <>
            {/* Meet */}
            <div className="flex-1 flex items-center gap-1 min-w-[70px]">
              <a
                href={videoInfo.meetUrl!}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  e.stopPropagation();
                  trackPairClick(item.id);
                }}
                className="flex-1 min-w-0 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-600 hover:text-white text-emerald-700 dark:text-emerald-300 border border-emerald-300/80 dark:border-emerald-500/30 text-xs font-bold transition-all shadow-sm"
                title="Перейти в Google Meet"
              >
                <GoogleMeetIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="whitespace-nowrap font-bold">Meet</span>
              </a>
              {isEditMode && (
                <button
                  onClick={(e) => handleCopy(e, videoInfo.meetUrl!, 'meet')}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                  title="Скопіювати посилання Meet"
                >
                  {copiedType === 'meet' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                </button>
              )}
            </div>

            {/* Zoom */}
            <div className="flex-1 flex items-center gap-1 min-w-[70px]">
              <a
                href={videoInfo.zoomUrl!}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  e.stopPropagation();
                  trackPairClick(item.id);
                }}
                className="flex-1 min-w-0 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-600 hover:text-white text-sky-700 dark:text-sky-300 border border-sky-300/80 dark:border-sky-500/30 text-xs font-bold transition-all shadow-sm"
                title="Перейти в Zoom"
              >
                <Video className="w-3.5 h-3.5 shrink-0" />
                <span className="whitespace-nowrap font-bold">Zoom</span>
              </a>
              {isEditMode && (
                <button
                  onClick={(e) => handleCopy(e, videoInfo.zoomUrl!, 'zoom')}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                  title="Скопіювати посилання Zoom"
                >
                  {copiedType === 'zoom' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                </button>
              )}
            </div>
          </>
        ) : videoInfo.type === 'meet' ? (
          /* Google Meet single */
          <div className="flex-1 flex items-center gap-1 min-w-0">
            <a
              href={videoInfo.url!}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                e.stopPropagation();
                trackPairClick(item.id);
              }}
              className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-600 hover:text-white text-emerald-700 dark:text-emerald-300 border border-emerald-300/80 dark:border-emerald-500/30 text-xs font-bold transition-all shadow-sm"
              title="Перейти в Google Meet"
            >
              <GoogleMeetIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap font-bold">Meet</span>
            </a>
            {isEditMode && (
              <button
                onClick={(e) => handleCopy(e, videoInfo.url!, 'meet')}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                title="Скопіювати посилання Meet"
              >
                {copiedType === 'meet' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        ) : videoInfo.type === 'zoom' ? (
          /* Zoom single */
          <div className="flex-1 flex items-center gap-1 min-w-0">
            <a
              href={videoInfo.url!}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                e.stopPropagation();
                trackPairClick(item.id);
              }}
              className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-600 hover:text-white text-sky-700 dark:text-sky-300 border border-sky-300/80 dark:border-sky-500/30 text-xs font-bold transition-all shadow-sm"
              title="Перейти в Zoom"
            >
              <Video className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap font-bold">Zoom</span>
            </a>
            {isEditMode && (
              <button
                onClick={(e) => handleCopy(e, videoInfo.url!, 'zoom')}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                title="Скопіювати посилання Zoom"
              >
                {copiedType === 'zoom' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        ) : videoInfo.type === 'teams' ? (
          /* Microsoft Teams single */
          <div className="flex-1 flex items-center gap-1 min-w-0">
            <a
              href={videoInfo.url!}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                e.stopPropagation();
                trackPairClick(item.id);
              }}
              className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-600 hover:text-white text-indigo-700 dark:text-indigo-300 border border-indigo-300/80 dark:border-indigo-700 text-xs font-bold transition-all shadow-sm"
              title="Перейти в Microsoft Teams"
            >
              <TeamsIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap font-bold">Teams</span>
            </a>
            {isEditMode && (
              <button
                onClick={(e) => handleCopy(e, videoInfo.url!, 'teams')}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                title="Скопіювати посилання Teams"
              >
                {copiedType === 'teams' ? <Check className="w-3.5 h-3.5 text-indigo-500" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        ) : (
          /* Neither: Add button (only in edit mode) */
          isEditMode ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit(item);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl border border-dashed border-emerald-300/80 dark:border-emerald-800/80 bg-emerald-50/40 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-xs font-semibold transition-all min-w-0"
              title="Додати посилання на відеозв'язок"
            >
              <Video className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="whitespace-nowrap font-bold">Відео</span>
            </button>
          ) : null
        )}

        {/* 2. Classroom Action Button */}
        {item.classroomUrl ? (
          <div className="flex-1 flex items-center gap-1 min-w-[70px]">
            <a
              href={item.classroomUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                e.stopPropagation();
                trackPairClick(item.id);
              }}
              className="flex-1 min-w-0 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-sky-50 dark:bg-white/[0.07] hover:bg-sky-600 hover:text-white text-sky-700 dark:text-slate-200 dark:hover:text-white border border-sky-300/80 dark:border-white/10 text-xs font-bold transition-all shadow-sm"
              title="Перейти в Google Classroom"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap font-bold">Class</span>
            </a>
            {isEditMode && (
              <button
                onClick={(e) => handleCopy(e, item.classroomUrl!, 'classroom')}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                title="Скопіювати посилання Classroom"
              >
                {copiedType === 'classroom' ? <Check className="w-3 h-3 text-sky-500" /> : <Copy className="w-3 h-3" />}
              </button>
            )}
          </div>
        ) : isEditMode ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(item);
            }}
            className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl border border-dashed border-sky-300/80 dark:border-sky-800/80 bg-sky-50/40 dark:bg-sky-950/20 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/40 text-xs font-semibold transition-all min-w-[65px]"
            title="Додати посилання на Classroom"
          >
            <BookOpen className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
            <span className="whitespace-nowrap font-bold">Class</span>
          </button>
        ) : null}
      </div>
    </div>
  );
};
