import React from 'react';
import { X, Users, ChevronRight, ShieldCheck } from 'lucide-react';
import { OnlinePeer } from '../types';
import { BottomSheetModal } from './BottomSheetModal';
import { UserAvatar } from './UserAvatar';

interface OnlineUsersModalProps {
  isOpen: boolean;
  onClose: () => void;
  onlineUsers: OnlinePeer[];
  onViewProfile?: (user: OnlinePeer) => void;
}

function roleLabel(role: string): string {
  if (role === 'owner') return 'Творець';
  if (role === 'moderator') return 'Модератор';
  return 'Учасник';
}

export const OnlineUsersModal: React.FC<OnlineUsersModalProps> = ({
  isOpen,
  onClose,
  onlineUsers,
  onViewProfile,
}) => {
  if (!isOpen) return null;

  return (
    <BottomSheetModal isOpen={isOpen} onClose={onClose} maxWidthClass="max-w-md" ariaLabel="Студенти онлайн">
      <div
        data-sheet-header="true"
        className="p-5 md:p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between"
      >
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-brand-lightGreen dark:bg-emerald-950/40 text-brand-green dark:text-emerald-400">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Студенти онлайн</h3>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>{onlineUsers.length}</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Хто зараз переглядає простір групи</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 md:p-5 space-y-2.5 max-h-[65vh] overflow-y-auto">
        {onlineUsers.map((peer) => {
          const rLabel = roleLabel(peer.role);
          const subtitle =
            peer.groupTitle && peer.groupTitle !== rLabel ? `${rLabel} • ${peer.groupTitle}` : rLabel;

          return (
            <button
              key={peer.userId}
              type="button"
              onClick={() => {
                onClose();
                onViewProfile?.(peer);
              }}
              className="w-full p-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-brand-green/50 transition-all flex items-center justify-between gap-3 text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <UserAvatar
                  src={peer.avatarUrl}
                  alt={peer.nickname}
                  sizeClass="w-10 h-10"
                  roundedClass="rounded-xl"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-sm text-slate-900 dark:text-white truncate">{peer.nickname}</span>
                    {peer.isSelf && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-brand-green/15 text-brand-green dark:text-emerald-400 font-bold">
                        Ви
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <ShieldCheck className="w-3 h-3 text-emerald-500 shrink-0" />
                    <span>{subtitle}</span>
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          );
        })}
      </div>
    </BottomSheetModal>
  );
};
