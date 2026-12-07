import React, { useState } from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  Link2,
  BookMarked,
  GraduationCap,
  Briefcase,
  User,
  Settings,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  Users,
  Megaphone,
  FileCheck2,
  Sun,
} from 'lucide-react';
import { ActiveTab, AuthUser, GroupSummary } from '../types';
import { normalizeGroupFeatures } from '../utils/groupFeatures';
import { UserAvatar } from './UserAvatar';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  group: GroupSummary;
  allGroups: GroupSummary[];
  onSwitchGroup: (slug: string) => void;
  onGoWorkspaces: () => void;
  user: AuthUser | null;
  isDemo?: boolean;
  onlineCount?: number;
  onOpenOnlineModal?: () => void;
}

const ROLE_LABELS: Record<string, { label: string; cls: string }> = {
  owner: {
    label: 'Власник',
    cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  moderator: {
    label: 'Модератор',
    cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  },
  member: {
    label: 'Учасник',
    cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  group,
  allGroups,
  onSwitchGroup,
  onGoWorkspaces,
  user,
  isDemo = false,
  onlineCount = 1,
  onOpenOnlineModal,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const features = normalizeGroupFeatures(group.settings?.features);

  const navItems: { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }>; visible: boolean }[] = [
    { id: 'dashboard', label: 'Огляд', icon: LayoutDashboard, visible: true },
    { id: 'announcements', label: 'Оголошення', icon: Megaphone, visible: features.announcements },
    { id: 'schedule', label: 'Розклад', icon: CalendarDays, visible: features.schedule },
    { id: 'links', label: 'Дисципліни', icon: Link2, visible: features.links },
    { id: 'notes', label: 'Замітки', icon: BookMarked, visible: features.notes },
    { id: 'teachers', label: 'Викладачі', icon: GraduationCap, visible: features.teachers },
    { id: 'marketplace', label: 'Біржа', icon: Briefcase, visible: features.marketplace },
    { id: 'profile', label: 'Профіль', icon: User, visible: true },
    { id: 'settings', label: 'Налаштування', icon: Settings, visible: true },
  ];

  const handleCopyInvite = async () => {
    if (!group.inviteCode) return;
    const url = `${window.location.origin}/join/${group.inviteCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      window.prompt('Скопіюйте інвайт-посилання:', url);
    }
  };

  const roleMeta = ROLE_LABELS[group.myRole] || ROLE_LABELS.member;
  const academicMode = group.settings?.academicMode || 'study';

  return (
    <aside
      className={`hidden md:flex flex-col shrink-0 sticky top-4 h-[calc(100vh-2rem)] rounded-3xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 shadow-card transition-all duration-300 ${
        isCollapsed ? 'w-[88px] p-3' : 'w-[280px] p-4'
      }`}
    >
      {/* Top Brand + Collapse toggle */}
      <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-slate-100 dark:border-slate-800">
        {!isCollapsed && (
          <button
            type="button"
            onClick={onGoWorkspaces}
            className="flex items-center gap-3 text-left group min-w-0 flex-1"
            title="До списку просторів"
          >
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-brand-green to-emerald-700 text-white flex items-center justify-center shadow-md shadow-brand-green/25 shrink-0">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="text-lg font-black tracking-tight text-slate-900 dark:text-white leading-tight">
                UniHub <span className="text-brand-green dark:text-emerald-400">2.0</span>
              </div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {isDemo ? 'Інтерактивне демо' : 'Всі простори'}
              </div>
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={() => setIsCollapsed((v) => !v)}
          className={`p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 ${
            isCollapsed ? 'mx-auto' : '-mr-1'
          }`}
          title={isCollapsed ? 'Розгорнути панель' : 'Згорнути панель'}
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation Links + Group Context & Invite Card below Settings */}
      <div className="mt-4 flex-1 overflow-y-auto pr-0.5 space-y-4">
        <nav className="space-y-1.5">
          {navItems
            .filter((item) => item.visible)
            .map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  title={isCollapsed ? item.label : undefined}
                  className={`w-full flex items-center gap-3.5 rounded-2xl transition-all font-bold text-sm ${
                    isCollapsed ? 'justify-center px-2 py-3.5' : 'px-4 py-3'
                  } ${
                    isActive
                      ? 'bg-brand-green text-white shadow-md shadow-brand-green/25'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
        </nav>

        {!isCollapsed && (
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${roleMeta.cls}`}>
                {isDemo ? 'Демо' : roleMeta.label}
              </span>
              {onOpenOnlineModal && (
                <button
                  type="button"
                  onClick={onOpenOnlineModal}
                  className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{onlineCount} онлайн</span>
                </button>
              )}
            </div>

            {!isDemo && allGroups.length > 1 ? (
              <select
                value={group.slug}
                onChange={(e) => onSwitchGroup(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:border-brand-green cursor-pointer"
              >
                {allGroups.map((g) => (
                  <option key={g.id} value={g.slug}>
                    {g.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="text-sm font-bold text-slate-900 dark:text-white truncate px-0.5" title={group.name}>
                {group.name}
              </div>
            )}

            {academicMode === 'session' && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-[11px] font-extrabold">
                <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Зараз триває сесія</span>
              </div>
            )}

            {academicMode === 'vacation' && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-800 dark:text-sky-300 text-[11px] font-extrabold">
                <Sun className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Зараз канікули</span>
              </div>
            )}

            <div className="flex items-center gap-2">
              {!isDemo && group.inviteEnabled && group.inviteCode && (
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    copiedInvite
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-brand-green'
                  }`}
                >
                  {copiedInvite ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedInvite ? 'Скопійовано!' : 'Інвайт'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onGoWorkspaces}
                className="py-2 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-brand-green text-xs font-bold flex items-center justify-center gap-1.5"
                title="Мої групи"
              >
                <Layers className="w-4 h-4" />
                {!isDemo && !group.inviteEnabled && <span>Групи</span>}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Footer: User Profile */}
      <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 flex items-center">
        <button
          type="button"
          onClick={() => onSelectTab('profile')}
          title={isCollapsed ? user?.nickname || 'Профіль' : undefined}
          className={`flex items-center gap-3 min-w-0 flex-1 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ${
            isCollapsed ? 'justify-center' : 'text-left'
          }`}
        >
          <UserAvatar src={user?.avatarUrl} alt={user?.nickname || 'Гість'} sizeClass="w-9 h-9" roundedClass="rounded-full" iconClass="w-4 h-4" />
          {!isCollapsed && (
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {user?.nickname || 'Гість'}
              </div>
              <div className="text-[11px] text-slate-400 truncate flex items-center gap-1">
                <Users className="w-3.5 h-3.5" /> {group.memberCount} уч.
              </div>
            </div>
          )}
        </button>
      </div>
    </aside>
  );
};
