import React, { useState } from 'react';
import { 
  LayoutGrid, 
  CalendarDays, 
  Link2, 
  BookMarked, 
  Settings, 
  User, 
  Menu, 
  X, 
  GraduationCap, 
  ShoppingBag,
  ChevronRight,
  Megaphone,
  ArrowLeftRight
} from 'lucide-react';
import { ActiveTab, GroupFeatures, GroupSummary } from '../types';
import { normalizeGroupFeatures } from '../utils/groupFeatures';
import { haptics } from '../utils/haptics';
import { BottomSheetModal } from './BottomSheetModal';
import { DiscordIcon } from './DiscordIcon';

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  features?: Partial<GroupFeatures>;
  group?: GroupSummary;
  allGroups?: GroupSummary[];
  onSwitchGroup?: (slug: string) => void;
  onManageWorkspaces?: () => void;
  discordUrl?: string;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  setActiveTab,
  features: rawFeatures,
  group,
  allGroups = [],
  onSwitchGroup,
  onManageWorkspaces,
  discordUrl,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const features = normalizeGroupFeatures(rawFeatures);

  // Primary bottom bar buttons (left of Menu / right of Menu)
  const leftPrimaryTabs = [
    {
      id: 'dashboard' as ActiveTab,
      label: 'Сьогодні',
      icon: LayoutGrid,
    },
    ...(features.schedule ? [{
      id: 'schedule' as ActiveTab,
      label: 'Розклад',
      icon: CalendarDays,
    }] : []),
  ];

  const rightPrimaryTabs = [
    ...(features.links ? [{
      id: 'links' as ActiveTab,
      label: 'Дисципліни',
      icon: Link2,
    }] : []),
    {
      id: 'profile' as ActiveTab,
      label: 'Профіль',
      icon: User,
    },
  ];

  // Secondary items shown inside the slide-up drawer menu
  const drawerItems = [
    ...(features.announcements ? [
      {
        id: 'announcements' as ActiveTab,
        label: 'Оголошення',
        description: 'Важливі повідомлення від модераторів',
        icon: Megaphone,
        color: 'from-brand-green to-emerald-700',
        textColor: 'text-emerald-500 dark:text-emerald-400',
        bgSoft: 'bg-emerald-500/10 dark:bg-emerald-500/20',
      }
    ] : []),
    ...(features.teachers ? [
      {
        id: 'teachers' as ActiveTab,
        label: 'Викладачі',
        description: 'Профілі, оцінки, відгуки та контакти',
        icon: GraduationCap,
        color: 'from-emerald-500 to-teal-600',
        textColor: 'text-emerald-500 dark:text-emerald-400',
        bgSoft: 'bg-emerald-500/10 dark:bg-emerald-500/20',
      }
    ] : []),
    ...(features.marketplace ? [
      {
        id: 'marketplace' as ActiveTab,
        label: 'Біржа робіт',
        description: 'Замовлення та допомога з роботами',
        icon: ShoppingBag,
        color: 'from-amber-500 to-orange-600',
        textColor: 'text-amber-500 dark:text-amber-400',
        bgSoft: 'bg-amber-500/10 dark:bg-amber-500/20',
      }
    ] : []),
    ...(features.notes ? [
      {
        id: 'notes' as ActiveTab,
        label: 'Замітки та контакти',
        description: 'Важливі контакти одногрупників та нотатки',
        icon: BookMarked,
        color: 'from-indigo-500 to-purple-600',
        textColor: 'text-indigo-500 dark:text-indigo-400',
        bgSoft: 'bg-indigo-500/10 dark:bg-indigo-500/20',
      }
    ] : []),
    {
      id: 'settings' as ActiveTab,
      label: 'Налаштування',
      description: 'Учасники, ролі, дзвінки, модулі та інвайт',
      icon: Settings,
      color: 'from-slate-600 to-slate-800',
      textColor: 'text-slate-500 dark:text-slate-400',
      bgSoft: 'bg-slate-500/10 dark:bg-slate-500/20',
    },
  ];

  const isDrawerTabActive = drawerItems.some(item => item.id === activeTab);

  const handleSelectTab = (tabId: ActiveTab) => {
    haptics.selection();
    setActiveTab(tabId);
    setIsMenuOpen(false);
  };

  return (
    <>
      {/* 1. Mobile Bottom Navigation Bar */}
      <nav 
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 px-2 py-1.5 flex items-center justify-around md:hidden shadow-2xl transition-colors"
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 8px), 8px)' }}
      >
        {/* Left Buttons: Сьогодні & Розклад */}
        {leftPrimaryTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectTab(tab.id)}
              className={`flex flex-col items-center justify-center flex-1 py-1 rounded-2xl transition-all select-none active:scale-90 ${
                isActive
                  ? 'text-brand-green dark:text-emerald-400 font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
              }`}
            >
              <div className={`relative p-1 rounded-xl transition-colors ${
                isActive ? 'bg-emerald-50 dark:bg-emerald-950/60' : ''
              }`}>
                <Icon className="w-5 h-5" />
                {isActive && (
                  <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-brand-green dark:bg-emerald-400" />
                )}
              </div>
              <span className="text-[10px] mt-0.5 tracking-tight font-comfortaa leading-none whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}

        {/* Center: Hamburger Menu Button (3 Horizontal Stripes) */}
        <div className="flex-1 flex justify-center">
          <button
            type="button"
            onClick={() => {
              haptics.light();
              setIsMenuOpen(prev => !prev);
            }}
            className={`relative flex flex-col items-center justify-center active:scale-90 transition-all select-none ${
              isDrawerTabActive || isMenuOpen
                ? 'text-brand-green dark:text-emerald-400 font-bold'
                : 'text-slate-600 dark:text-slate-300'
            }`}
            title="Інші розділи"
          >
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shadow-md transition-all ${
              isDrawerTabActive || isMenuOpen
                ? 'bg-gradient-to-br from-brand-green to-emerald-600 text-white shadow-brand-green/30 ring-2 ring-brand-green/30'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700/80'
            }`}>
              {isMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </div>
            <span className="text-[10px] mt-0.5 tracking-tight font-comfortaa leading-none whitespace-nowrap">
              Меню
            </span>
          </button>
        </div>

        {/* Right Buttons: Zoom & Профіль */}
        {rightPrimaryTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectTab(tab.id)}
              className={`flex flex-col items-center justify-center flex-1 py-1 rounded-2xl transition-all select-none active:scale-90 ${
                isActive
                  ? 'text-brand-green dark:text-emerald-400 font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
              }`}
            >
              <div className={`relative p-1 rounded-xl transition-colors ${
                isActive ? 'bg-emerald-50 dark:bg-emerald-950/60' : ''
              }`}>
                <Icon className="w-5 h-5" />
                {isActive && (
                  <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-brand-green dark:bg-emerald-400" />
                )}
              </div>
              <span className="text-[10px] mt-0.5 tracking-tight font-comfortaa leading-none whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* 2. Slide-up Drawer Sheet for Secondary Tabs */}
      <BottomSheetModal
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        maxWidthClass="max-w-md"
        zIndexClass="z-[110]"
        ariaLabel="Розділи UniHub"
      >
        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Sheet Header */}
          <div data-sheet-header="true" className="flex items-center justify-between pb-1 select-none">
            <div className="min-w-0">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                {group ? group.name : 'Розділи UniHub'}
              </h3>
              <p className="text-xs text-slate-400">
                Швидкий перехід до додаткових вкладок і просторів
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsMenuOpen(false)}
              className="p-2 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {(allGroups.length > 1 || onManageWorkspaces || discordUrl) && (
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 space-y-2">
              {allGroups.length > 1 && onSwitchGroup && (
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                    Перемкнути групу
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {allGroups.map((g) => {
                      const active = group && g.id === group.id;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => {
                            if (!active) onSwitchGroup(g.slug);
                            setIsMenuOpen(false);
                          }}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            active
                              ? 'bg-brand-green text-white shadow-sm'
                              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {g.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2">
                {onManageWorkspaces && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onManageWorkspaces();
                    }}
                    className="flex-1 py-2 px-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400" />
                    <span>Всі простори</span>
                  </button>
                )}

                {discordUrl && (
                  <a
                    href={discordUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setIsMenuOpen(false)}
                    className="py-2 px-3 rounded-xl bg-[#5865F2]/10 border border-[#5865F2]/30 text-xs font-bold text-[#5865F2] dark:text-indigo-300 flex items-center justify-center gap-1.5"
                  >
                    <DiscordIcon className="w-4 h-4 shrink-0" />
                    <span>Discord</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Menu Items Grid */}
          <div className="space-y-2.5">
            {drawerItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`w-full p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 active:scale-[0.98] ${
                    isActive
                      ? 'border-brand-green/80 bg-brand-lightGreen/60 dark:bg-emerald-950/40 shadow-sm'
                      : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${item.bgSoft} ${item.textColor} shadow-sm`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-extrabold truncate ${
                          isActive ? 'text-brand-green dark:text-emerald-400' : 'text-slate-900 dark:text-white'
                        }`}>
                          {item.label}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 truncate mt-0.5">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <div className="text-slate-400 shrink-0">
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </BottomSheetModal>
    </>
  );
};
