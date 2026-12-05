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
  Sun,
  Moon,
  Sparkles,
} from 'lucide-react';
import { ActiveTab, AuthUser, GroupSummary } from '../types';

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
  isDark?: boolean;
  onToggleTheme?: () => void;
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
  isDark,
  onToggleTheme,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const features = group.settings?.features || {
    teachers: true,
    marketplace: true,
    notes: true,
    airAlerts: true,
  };

  const navItems: { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }>; visible: boolean }[] = [
    { id: 'dashboard', label: 'Огляд', icon: LayoutDashboard, visible: true },
    { id: 'schedule', label: 'Розклад', icon: CalendarDays, visible: true },
    { id: 'links', label: 'Дисципліни', icon: Link2, visible: true },
    { id: 'notes', label: 'Замітки', icon: BookMarked, visible: features.notes !== false },
    { id: 'teachers', label: 'Викладачі', icon: GraduationCap, visible: features.teachers !== false },
    { id: 'marketplace', label: 'Біржа', icon: Briefcase, visible: features.marketplace !== false },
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

  return (
    <aside
      className={`hidden md:flex flex-col shrink-0 sticky top-4 h-[calc(100vh-2rem)] rounded-3xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 shadow-card transition-all duration-300 ${
        isCollapsed ? 'w-[84px] p-3' : 'w-[264px] p-4'
      }`}
    >
      {/* Top Brand + Collapse toggle */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        {!isCollapsed && (
          <button
            type="button"
            onClick={onGoWorkspaces}
            className="flex items-center gap-2.5 text-left group min-w-0"
            title="До списку просторів"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-green to-emerald-700 text-white flex items-center justify-center shadow-md shadow-brand-green/25 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-black tracking-tight text-slate-900 dark:text-white leading-none">
                UniHub <span className="text-brand-green">2.0</span>
              </div>
              <div className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 mt-1 truncate">
                {isDemo ? 'Інтерактивне демо' : 'Всі простори'}
              </div>
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={() => setIsCollapsed((v) => !v)}
          className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors mx-auto"
          title={isCollapsed ? 'Розгорнути панель' : 'Згорнути панель'}
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Group Context & Switcher */}
      {!isCollapsed && (
        <div className="mt-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${roleMeta.cls}`}>
              {isDemo ? 'Демо' : roleMeta.label}
            </span>
            {onOpenOnlineModal && (
              <button
                type="button"
                onClick={onOpenOnlineModal}
                className="flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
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
              className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-brand-green cursor-pointer"
            >
              {allGroups.map((g) => (
                <option key={g.id} value={g.slug}>
                  {g.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="text-xs font-bold text-slate-900 dark:text-white truncate px-0.5" title={group.name}>
              {group.name}
            </div>
          )}

          <div className="flex items-center gap-1.5">
            {!isDemo && group.inviteEnabled && group.inviteCode && (
              <button
                type="button"
                onClick={handleCopyInvite}
                className={`flex-1 py-1.5 px-2.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all ${
                  copiedInvite
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-brand-green'
                }`}
              >
                {copiedInvite ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedInvite ? 'Скопійовано!' : 'Інвайт'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onGoWorkspaces}
              className="py-1.5 px-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-brand-green text-[11px] font-bold flex items-center justify-center gap-1"
              title="Мої групи"
            >
              <Layers className="w-3.5 h-3.5" />
              {!isDemo && !group.inviteEnabled && <span>Групи</span>}
            </button>
          </div>
        </div>
      )}

      {/* Navigation Links */}
      <nav className="mt-4 flex-1 space-y-1 overflow-y-auto pr-0.5">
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
                className={`w-full flex items-center gap-3 rounded-2xl transition-all font-bold text-xs ${
                  isCollapsed ? 'justify-center px-2 py-3' : 'px-3.5 py-2.5'
                } ${
                  isActive
                    ? 'bg-brand-green text-white shadow-md shadow-brand-green/25'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
      </nav>

      {/* Footer: User & Theme */}
      <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
        {!isCollapsed && (
          <button
            type="button"
            onClick={() => onSelectTab('profile')}
            className="flex items-center gap-2.5 min-w-0 flex-1 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left"
          >
            <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-brand-green flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden border border-emerald-500/30">
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.nickname} className="w-full h-full object-cover" />
              ) : (
                <span>{(user?.nickname || 'Г')[0].toUpperCase()}</span>
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {user?.nickname || 'Гість'}
              </div>
              <div className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                <Users className="w-3 h-3" /> {group.memberCount} уч.
              </div>
            </div>
          </button>
        )}

        {onToggleTheme && (
          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors mx-auto"
            title={isDark ? 'Світла тема' : 'Темна тема'}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        )}
      </div>
    </aside>
  );
};
