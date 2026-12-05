import React from 'react';
import { X, GraduationCap, ShieldCheck, Briefcase, ExternalLink } from 'lucide-react';
import { OnlinePeer } from '../types';
import { BottomSheetModal } from './BottomSheetModal';

interface ViewStudentProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: OnlinePeer | null;
  isCurrentUser?: boolean;
  onGoToOwnProfile?: () => void;
}

export const ViewStudentProfileModal: React.FC<ViewStudentProfileModalProps> = ({
  isOpen,
  onClose,
  student,
  isCurrentUser = false,
  onGoToOwnProfile,
}) => {
  if (!isOpen || !student) return null;

  const roleText =
    student.role === 'owner' ? 'Творець групи' : student.role === 'moderator' ? 'Модератор' : 'Учасник';

  return (
    <BottomSheetModal isOpen={isOpen} onClose={onClose} maxWidthClass="max-w-md" ariaLabel="Профіль учасника">
      <div data-sheet-header="true" className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-500">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Профіль учасника</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Картка одногрупника</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-6 space-y-5">
        <div className="flex items-center gap-4">
          {student.avatarUrl ? (
            <img src={student.avatarUrl} alt={student.nickname} className="w-16 h-16 rounded-2xl object-cover ring-2 ring-emerald-500/30" />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-green to-emerald-600 text-white font-black text-xl flex items-center justify-center">
              {student.nickname.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <h4 className="text-xl font-black text-slate-900 dark:text-white">{student.nickname}</h4>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                {roleText}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                <Briefcase className="w-3 h-3" />
                {student.groupTitle || 'Студент'}
              </span>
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
