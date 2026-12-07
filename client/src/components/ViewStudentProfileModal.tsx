import React from 'react';
import {
  X,
  GraduationCap,
  ShieldCheck,
  Briefcase,
  ExternalLink,
  Clock,
  StickyNote,
  MousePointerClick,
  Calendar,
} from 'lucide-react';
import { GroupMember, OnlinePeer } from '../types';
import { BottomSheetModal } from './BottomSheetModal';
import { UserAvatar } from './UserAvatar';
import { formatTimeSpentUk } from '../utils/pairStats';

interface ViewStudentProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: OnlinePeer | null;
  member?: GroupMember | null;
  isCurrentUser?: boolean;
  onGoToOwnProfile?: () => void;
}

export const ViewStudentProfileModal: React.FC<ViewStudentProfileModalProps> = ({
  isOpen,
  onClose,
  student,
  member,
  isCurrentUser = false,
  onGoToOwnProfile,
}) => {
  if (!isOpen || !student) return null;

  const roleText =
    student.role === 'owner' ? 'Творець групи' : student.role === 'moderator' ? 'Модератор' : 'Учасник';

  const stats = student.stats || member?.stats || {};
  const joinedStr = member?.joinedAt
    ? new Date(member.joinedAt).toLocaleDateString('uk-UA')
    : stats.registeredAt
      ? new Date(stats.registeredAt).toLocaleDateString('uk-UA')
      : '—';

  return (
    <BottomSheetModal isOpen={isOpen} onClose={onClose} maxWidthClass="max-w-md" ariaLabel="Профіль учасника">
      <div data-sheet-header="true" className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-500">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Профіль учасника</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Картка та активність одногрупника</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-6 space-y-5 overflow-y-auto custom-scrollbar flex-1">
        <div className="flex items-center gap-4">
          <UserAvatar
            src={student.avatarUrl}
            alt={student.nickname}
            sizeClass="w-16 h-16"
            roundedClass="rounded-2xl"
            iconClass="w-8 h-8"
          />
          <div className="min-w-0">
            <h4 className="text-xl font-black text-slate-900 dark:text-white truncate">{student.nickname}</h4>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                {roleText}
              </span>
              {student.groupTitle && student.groupTitle !== roleText && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  <Briefcase className="w-3 h-3" />
                  {student.groupTitle}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Participant Stats Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
              <Clock className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400" />
              <span>Час на сайті</span>
            </div>
            <div className="text-base font-black text-slate-900 dark:text-white mt-1">
              {formatTimeSpentUk(stats.timeSpentSeconds)}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
              <MousePointerClick className="w-3.5 h-3.5 text-emerald-500" />
              <span>Переходів на пари</span>
            </div>
            <div className="text-base font-black text-slate-900 dark:text-white mt-1">
              {stats.pairClicksCount || 0}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
              <StickyNote className="w-3.5 h-3.5 text-amber-500" />
              <span>Створено заміток</span>
            </div>
            <div className="text-base font-black text-slate-900 dark:text-white mt-1">
              {stats.notesCreatedCount || 0}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
              <Calendar className="w-3.5 h-3.5 text-sky-500" />
              <span>У групі з</span>
            </div>
            <div className="text-sm font-black text-slate-900 dark:text-white mt-1.5">
              {joinedStr}
            </div>
          </div>
        </div>

        {isCurrentUser && onGoToOwnProfile && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onGoToOwnProfile();
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <span>Відкрити мій профіль</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </BottomSheetModal>
  );
};
