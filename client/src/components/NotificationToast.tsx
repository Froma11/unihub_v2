import React from 'react';
import { 
  Bell, 
  Video, 
  BookOpen, 
  X, 
  Clock, 
  ExternalLink 
} from 'lucide-react';
import { GoogleMeetIcon } from './GoogleMeetIcon';
import { TeamsIcon } from './TeamsIcon';
import { ActiveToastNotification } from '../types';
import { trackPairClick } from '../utils/pairStats';

interface NotificationToastProps {
  notification: ActiveToastNotification | null;
  onDismiss: () => void;
}

export const NotificationToast: React.FC<NotificationToastProps> = ({
  notification,
  onDismiss,
}) => {
  if (!notification) return null;

  return (
    <div className="fixed top-4 right-4 left-4 sm:left-auto sm:w-[420px] z-50 animate-bounce-in font-comfortaa">
      <div className="relative overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border-2 border-brand-green shadow-2xl shadow-brand-green/20 p-5">
        
        {/* Top Glow & Accent Bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-brand-green via-emerald-400 to-teal-400" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-3 pt-0.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-brand-green text-white flex items-center justify-center shadow-md shadow-brand-green/30 animate-pulse">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-brand-green dark:text-emerald-400 flex items-center gap-1">
                <span>Нагадування про пару</span>
                <span>•</span>
                <span>через {notification.leadMinutes} хв</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-semibold">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>{notification.slotLabel} ({notification.timeRange})</span>
              </div>
            </div>
          </div>

          <button
            onClick={onDismiss}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Закрити"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Subject Details */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/80 mb-4">
          <h4 className="font-bold text-slate-900 dark:text-white text-sm leading-snug">
            {notification.subjectName}
          </h4>
          {notification.teacher && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
              <span>Викладач:</span>
              <span className="font-semibold text-slate-700 dark:text-slate-300">{notification.teacher}</span>
            </p>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {notification.teamsUrl ? (
            <a
              href={notification.teamsUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                trackPairClick(notification.id);
                onDismiss();
              }}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#5B5FC7] hover:bg-[#4E52B5] text-white text-xs font-bold transition-all shadow-md shadow-[#5B5FC7]/20 flex items-center justify-center gap-2 active:scale-95"
            >
              <TeamsIcon className="w-4 h-4" />
              <span>Підключитися до Teams</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          ) : notification.meetUrl ? (
            <a
              href={notification.meetUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                trackPairClick(notification.id);
                onDismiss();
              }}
              className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 active:scale-95"
            >
              <GoogleMeetIcon className="w-4 h-4" />
              <span>Підключитися до Meet</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          ) : notification.zoomUrl ? (
            <a
              href={notification.zoomUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                trackPairClick(notification.id);
                onDismiss();
              }}
              className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 active:scale-95"
            >
              <Video className="w-4 h-4" />
              <span>Підключитися до Zoom</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          ) : (
            <button
              onClick={onDismiss}
              className="flex-1 py-2.5 px-4 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-md shadow-brand-green/20 flex items-center justify-center gap-2"
            >
              <span>Зрозуміло, готуюся!</span>
            </button>
          )}

          {notification.classroomUrl && (
            <a
              href={notification.classroomUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onDismiss}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors flex items-center gap-1.5"
              title="Google Classroom"
            >
              <BookOpen className="w-4 h-4 text-emerald-600" />
            </a>
          )}

          <button
            onClick={onDismiss}
            className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-semibold transition-colors"
          >
            Закрити
          </button>
        </div>

      </div>
    </div>
  );
};
