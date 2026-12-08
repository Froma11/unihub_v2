import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  CalendarDays,
  Link2,
  BookMarked,
  Users,
  ShieldCheck,
  Siren,
  ArrowRight,
  Play,
  Layers,
  CheckCircle2,
  Clock,
  Globe,
  Sun,
  Moon,
  Video,
  Pin,
  Phone,
  Settings,
  Copy,
  Check,
  Lock,
  Briefcase,
  Bell,
  Sliders,
  KeyRound,
  Image as ImageIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/useTheme';
import { InteractiveBackgroundGrid } from '../components/InteractiveBackgroundGrid';
import { isTelegramMiniApp } from '../utils/telegram';

type PreviewTab = 'dashboard' | 'schedule' | 'notes' | 'settings';

function useScrollReveal() {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.02, rootMargin: '100px 0px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return { ref, visible };
}

const RevealBlock: React.FC<{ children: React.ReactNode; className?: string; delayMs?: number }> = ({
  children,
  className = '',
  delayMs = 0,
}) => {
  const { ref, visible } = useScrollReveal();
  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`transition-all duration-700 ease-out will-change-transform ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
      } ${className}`}
    >
      {children}
    </div>
  );
};

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, groups, isLoading } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const [previewTab, setPreviewTab] = useState<PreviewTab>('dashboard');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [previewParity, setPreviewParity] = useState<'num' | 'denom'>('num');

  useEffect(() => {
    if (!isLoading && user && isTelegramMiniApp()) {
      navigate(groups[0] ? `/g/${groups[0].slug}` : '/workspaces', { replace: true });
    }
  }, [isLoading, user, groups, navigate]);

  const handleDemoInviteCopy = () => {
    try {
      void navigator.clipboard?.writeText(`${window.location.origin}/demo`);
    } catch {}
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 1800);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F14] text-slate-900 dark:text-slate-100 font-comfortaa flex flex-col relative overflow-x-hidden">
      <InteractiveBackgroundGrid darkMode={darkMode} />

      {/* Top Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-48 left-1/2 -translate-x-1/2 w-[900px] h-[440px] rounded-full bg-emerald-500/15 dark:bg-emerald-500/10 blur-3xl"
      />

      {/* Sticky Glass Navbar */}
      <header className="sticky top-0 z-40 bg-white/80 dark:bg-[#0B0F14]/80 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-6xl mx-auto px-2.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-4">
          <Link to="/" className="flex items-center gap-1.5 sm:gap-2.5 group shrink-0 min-w-0">
            <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-brand-green to-emerald-700 text-white flex items-center justify-center shadow-md shadow-brand-green/25 transition-transform group-hover:scale-105 shrink-0">
              <GraduationCap className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <span className="font-black text-sm sm:text-lg tracking-tight whitespace-nowrap">
              UniHub <span className="text-brand-green dark:text-emerald-400">2.0</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-bold text-slate-600 dark:text-slate-300">
            <a href="#preview" className="hover:text-brand-green dark:hover:text-emerald-400 transition-colors">
              Інтерфейс
            </a>
            <a href="#settings-bento" className="hover:text-brand-green dark:hover:text-emerald-400 transition-colors">
              Налаштування
            </a>
            <a href="#roles" className="hover:text-brand-green dark:hover:text-emerald-400 transition-colors">
              Ролі та безпека
            </a>
            <a href="#steps" className="hover:text-brand-green dark:hover:text-emerald-400 transition-colors">
              Як почати
            </a>
          </nav>

          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleDarkMode}
              className="p-1.5 sm:p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 hover:border-brand-green transition-colors shrink-0"
              title={darkMode ? 'Світла тема' : 'Темна тема'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link
              to="/demo"
              className="px-2 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Демо
            </Link>

            {user ? (
              <Link
                to={groups[0] ? `/g/${groups[0].slug}` : '/workspaces'}
                className="px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-brand-green/20 flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap shrink-0"
              >
                <Layers className="hidden sm:block w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Простори</span>
                <span className="hidden sm:inline">Мої простори</span>
              </Link>
            ) : (
              <Link
                to="/auth"
                className="px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-brand-green/20 transition-all active:scale-95 whitespace-nowrap shrink-0"
              >
                <span className="sm:hidden">Увійти</span>
                <span className="hidden sm:inline">Увійти / Старт</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 relative z-10">
        {/* 1. HERO SECTION */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 sm:pt-20 pb-12 sm:pb-16">
          <div className="max-w-3xl mx-auto text-center space-y-6 animate-reveal-up">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50/90 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 text-xs font-bold shadow-sm">
              <GraduationCap className="w-4 h-4" />
              <span>Єдиний простір для вашої навчальної групи</span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-black tracking-tight text-slate-900 dark:text-white leading-[1.12]">
              Розклад, посилання на пари та замітки —{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-green via-emerald-500 to-teal-400">
                в одному швидкому хабі
              </span>
            </h1>

            <p className="text-sm sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl mx-auto">
              Створіть власний простір для групи за 30 секунд: налаштуйте дзвінки, підгрупи, область повітряних тривог та ролі, а потім просто скиньте інвайт-посилання у спільний чат.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <Link
                to={user ? '/workspaces' : '/auth?mode=register'}
                className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-brand-green hover:bg-emerald-700 text-white text-sm font-bold shadow-lg shadow-brand-green/25 flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5 active:scale-95"
              >
                <span>{user ? 'Відкрити мої групи' : 'Створити групу безкоштовно'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                to="/demo"
                className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 hover:border-brand-green text-slate-800 dark:text-slate-100 text-sm font-bold flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5 shadow-sm"
              >
                <Play className="w-4 h-4 text-brand-green dark:text-emerald-400" />
                <span>Живе демо без реєстрації</span>
              </Link>
            </div>

            {/* Quick Capabilities Badges */}
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-3 text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400" /> Вхід через Google, Telegram або Email
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400" /> Мобільна PWA-версія
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400" /> PostgreSQL RLS ізоляція
              </span>
            </div>
          </div>

          {/* Hero Floating Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-10 max-w-4xl mx-auto">
            <div className="rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 p-4 shadow-card flex items-center gap-3.5 animate-float-gentle">
              <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-brand-green dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase">Зараз іде 2 пара</div>
                <div className="text-xs font-black text-slate-900 dark:text-white truncate">Залишилось 24 хв 18 с</div>
              </div>
            </div>

            <div
              style={{ animationDelay: '0.6s' }}
              className="rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 p-4 shadow-card flex items-center gap-3.5 animate-float-gentle"
            >
              <div className="w-11 h-11 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <Link2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-sky-600 dark:text-sky-400 uppercase">Єдиний інвайт</div>
                <div className="text-xs font-mono font-bold text-slate-900 dark:text-white truncate">/join/kn-21-a8f3</div>
              </div>
            </div>

            <div
              style={{ animationDelay: '1.2s' }}
              className="rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 p-4 shadow-card flex items-center gap-3.5 animate-float-gentle"
            >
              <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Siren className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">Моніторинг тривог</div>
                <div className="text-xs font-black text-emerald-600 dark:text-emerald-400 truncate">Київська область • Тихо</div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. INTERACTIVE APP PREVIEW SHOWCASE */}
        <section id="preview" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div style={{ animationDelay: '120ms' }} className="animate-reveal-up">
            <div className="text-center max-w-2xl mx-auto space-y-2.5 mb-8">
              <div className="text-xs font-black uppercase tracking-widest text-brand-green dark:text-emerald-400">
                Інтерактивний огляд
              </div>
              <h2 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white">
                Подивіться, як виглядає простір усередині
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Перемикайте вкладки нижче, щоб побачити реальний інтерфейс розкладу, нотаток і налаштувань групи
              </p>
            </div>

            {/* Preview Tabs Bar */}
            <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
              {[
                { id: 'dashboard' as PreviewTab, label: 'Live-пара та Огляд', icon: Clock },
                { id: 'schedule' as PreviewTab, label: 'Розклад і посилання', icon: CalendarDays },
                { id: 'notes' as PreviewTab, label: 'Замітки & Контакти', icon: BookMarked },
                { id: 'settings' as PreviewTab, label: 'Налаштування і ролі', icon: Settings },
              ].map((t) => {
                const Icon = t.icon;
                const active = previewTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPreviewTab(t.id)}
                    className={`px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 transition-all ${
                      active
                        ? 'bg-brand-green text-white shadow-md shadow-brand-green/25 scale-[1.02]'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-brand-green/60'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Realistic App Browser Mockup */}
            <div className="rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 shadow-2xl overflow-hidden backdrop-blur-xl">
              {/* Browser Chrome */}
              <div className="px-4 py-3 bg-slate-100/90 dark:bg-slate-950/80 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-4">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-rose-400/90" />
                  <span className="w-3 h-3 rounded-full bg-amber-400/90" />
                  <span className="w-3 h-3 rounded-full bg-emerald-400/90" />
                </div>
                <div className="px-4 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate max-w-xs sm:max-w-md">
                  https://beta.nofuture.me/g/kn-24
                </div>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-brand-green dark:text-emerald-400 hidden sm:inline">
                  24 онлайн
                </span>
              </div>

              {/* Mockup Workspace Shell */}
              <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[430px]">
                {/* Mock Sidebar */}
                <div className="hidden lg:flex lg:col-span-3 border-r border-slate-100 dark:border-slate-800 p-4 flex-col justify-between bg-slate-50/60 dark:bg-slate-950/30">
                  <div className="space-y-4">
                    <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                          Власник
                        </span>
                        <span className="text-[10px] text-emerald-500 font-bold">● 6 онлайн</span>
                      </div>
                      <div className="text-sm font-black">КН-24 (Приклад)</div>
                      <button
                        type="button"
                        onClick={handleDemoInviteCopy}
                        className="w-full py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-bold flex items-center justify-center gap-1.5 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
                      >
                        {copiedInvite ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedInvite ? 'Демо-посилання скопійовано!' : 'Копіювати інвайт'}</span>
                      </button>
                    </div>

                    <div className="space-y-1">
                      {[
                        { id: 'dashboard' as PreviewTab, label: 'Огляд', icon: Clock },
                        { id: 'schedule' as PreviewTab, label: 'Розклад', icon: CalendarDays },
                        { id: 'notes' as PreviewTab, label: 'Замітки', icon: BookMarked },
                        { id: 'settings' as PreviewTab, label: 'Налаштування', icon: Settings },
                      ].map((item) => {
                        const Icon = item.icon;
                        const active = previewTab === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setPreviewTab(item.id)}
                            className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition-all ${
                              active
                                ? 'bg-brand-green text-white shadow-sm'
                                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-950 text-brand-green dark:text-emerald-400 font-black text-xs flex items-center justify-center">
                      ЮР
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">Староста Юра</div>
                      <div className="text-[10px] text-slate-400">28 учасників</div>
                    </div>
                  </div>
                </div>

                {/* Mock Screen Content */}
                <div className="lg:col-span-9 p-5 sm:p-7 flex flex-col justify-center">
                  {previewTab === 'dashboard' && (
                    <div key="dash" className="grid grid-cols-1 md:grid-cols-2 gap-5 animate-mac-tab">
                      {/* Live Pair Hero Card */}
                      <div className="rounded-3xl bg-gradient-to-br from-[#0f3d28] to-[#081c13] text-white p-6 space-y-5 shadow-lg relative overflow-hidden">
                        <div className="flex items-center justify-between">
                          <span className="px-3 py-1 rounded-full bg-emerald-400/20 text-emerald-300 text-[11px] font-bold flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                            ЗАРАЗ ІДЕ 2 ПАРА
                          </span>
                          <span className="text-xs font-mono text-emerald-200/80">10:25 – 11:45</span>
                        </div>
                        <div>
                          <h3 className="text-xl font-black">Обʼєктно-орієнтоване програмування</h3>
                          <p className="text-xs text-emerald-200/80 mt-1">доц. Коваленко О.В. • Лекція • Ауд. 304</p>
                        </div>
                        <div className="space-y-1.5">
                          <div className="flex justify-between text-xs font-bold">
                            <span className="text-emerald-200">Прогрес пари</span>
                            <span className="font-mono text-emerald-300">68% • ще 25 хв</span>
                          </div>
                          <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                            <div className="h-full w-[68%] rounded-full bg-gradient-to-r from-emerald-400 to-teal-300" />
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <span className="flex-1 py-2.5 rounded-xl bg-white text-emerald-900 text-xs font-black flex items-center justify-center gap-1.5">
                            <Video className="w-4 h-4" /> Увійти в Zoom
                          </span>
                          <span className="px-4 py-2.5 rounded-xl bg-white/15 text-white text-xs font-bold">
                            Classroom
                          </span>
                        </div>
                      </div>

                      {/* Timeline & Quick Cards */}
                      <div className="space-y-3">
                        <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          Розклад на сьогодні (Четвер)
                        </div>
                        {[
                          { time: '08:30', name: 'Вища математика', state: 'Пройшла', badge: 'Meet', done: true },
                          { time: '10:25', name: 'ООП (Лекція)', state: 'Зараз триває', badge: 'Zoom', active: true },
                          { time: '12:20', name: 'Англійська мова (1 підгр.)', state: 'Наступна через 35 хв', badge: 'Teams', active: false },
                        ].map((row) => (
                          <div
                            key={row.time}
                            className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                              row.active
                                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-brand-green/50'
                                : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-700/80'
                            } ${row.done ? 'opacity-60' : ''}`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="font-mono text-xs font-bold text-slate-500">{row.time}</span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{row.name}</div>
                                <div className="text-[11px] text-slate-500">{row.state}</div>
                              </div>
                            </div>
                            <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold shrink-0">
                              {row.badge}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {previewTab === 'schedule' && (
                    <div key="sched" className="space-y-4 animate-mac-tab">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                          <button
                            type="button"
                            onClick={() => setPreviewParity('num')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                              previewParity === 'num'
                                ? 'bg-white dark:bg-slate-900 text-brand-green dark:text-emerald-400 shadow-sm'
                                : 'text-slate-500'
                            }`}
                          >
                            Чисельник
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewParity('denom')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                              previewParity === 'denom'
                                ? 'bg-white dark:bg-slate-900 text-brand-green dark:text-emerald-400 shadow-sm'
                                : 'text-slate-500'
                            }`}
                          >
                            Знаменник
                          </button>
                        </div>
                        <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-300">
                          Фільтр: 1 підгрупа
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {[
                          {
                            day: 'Понеділок',
                            slot: '1 пара • 08:30',
                            subj: previewParity === 'num' ? 'Бази даних (Лекція)' : 'Бази даних (Практика)',
                            link: 'Google Meet',
                            tag: 'Щотижня',
                          },
                          {
                            day: 'Середа',
                            slot: '2 пара • 10:25',
                            subj: previewParity === 'num' ? 'Алгоритми та структури' : 'Компʼютерні мережі',
                            link: 'Zoom',
                            tag: previewParity === 'num' ? 'Чисельник' : 'Знаменник',
                          },
                          {
                            day: 'Пʼятниця',
                            slot: '3 пара • 12:20',
                            subj: 'Веб-технології',
                            link: 'MS Teams',
                            tag: '1 підгрупа',
                          },
                        ].map((card) => (
                          <div
                            key={card.day}
                            className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-2.5"
                          >
                            <div className="flex items-center justify-between text-[10px] font-bold">
                              <span className="text-brand-green dark:text-emerald-400 uppercase">{card.day}</span>
                              <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                                {card.tag}
                              </span>
                            </div>
                            <div className="text-sm font-bold text-slate-900 dark:text-white">{card.subj}</div>
                            <div className="text-[11px] font-mono text-slate-500">{card.slot}</div>
                            <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-xs font-bold text-sky-600 dark:text-sky-400">
                              <span>{card.link}</span>
                              <span>Перейти →</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {previewTab === 'notes' && (
                    <div key="notes" className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-mac-tab">
                      <div className="p-5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/60 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-bold flex items-center gap-1">
                            <Pin className="w-3 h-3" /> Закріплено
                          </span>
                          <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                            <ImageIcon className="w-3 h-3" /> + 2 фото конспекту
                          </span>
                        </div>
                        <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                          Питання на модуль з Баз Даних + Wi-Fi 4 корпусу
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          Мережа: Uni-Stud-5G, пароль у прикріпленому файлі. Складання лаб №1–4 до пʼятниці 18:00.
                        </p>
                      </div>

                      <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
                        <div className="text-xs font-bold uppercase text-brand-green dark:text-emerald-400 flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5" /> Контакти групи
                        </div>
                        <div className="space-y-2 text-xs">
                          <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 flex justify-between items-center">
                            <div>
                              <div className="font-bold">Деканат факультету</div>
                              <div className="text-[11px] text-slate-400">Ауд. 112 • Пн–Пт 09:00–17:00</div>
                            </div>
                            <span className="font-mono text-brand-green dark:text-emerald-400 font-bold">+380 (67) ...</span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 flex justify-between items-center">
                            <div>
                              <div className="font-bold">Куратор групи</div>
                              <div className="text-[11px] text-slate-400">@curator_handle</div>
                            </div>
                            <span className="text-sky-500 font-bold">Telegram →</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {previewTab === 'settings' && (
                    <div key="set" className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-mac-tab">
                      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2.5">
                        <div className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400" /> Керування ролями
                        </div>
                        {[
                          { name: 'Юрій К.', role: 'Власник', cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-300' },
                          { name: 'Аліна М.', role: 'Модератор', cls: 'bg-sky-500/15 text-sky-600 dark:text-sky-300' },
                          { name: 'Максим С.', role: 'Учасник', cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' },
                        ].map((m) => (
                          <div key={m.name} className="p-2.5 rounded-xl bg-white dark:bg-slate-900 flex items-center justify-between text-xs">
                            <span className="font-bold">{m.name}</span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${m.cls}`}>{m.role}</span>
                          </div>
                        ))}
                      </div>

                      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2.5">
                        <div className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1.5">
                          <Sliders className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400" /> Параметри простору
                        </div>
                        <div className="space-y-2 text-xs">
                          <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 flex justify-between">
                            <span className="text-slate-500">Область тривог</span>
                            <span className="font-bold">Дніпропетровська обл.</span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 flex justify-between">
                            <span className="text-slate-500">Розклад дзвінків</span>
                            <span className="font-bold">Університет (80 хв)</span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 flex justify-between">
                            <span className="text-slate-500">Модулі</span>
                            <span className="font-bold text-brand-green dark:text-emerald-400">Нотатки • Біржа • Викладачі</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. CUSTOMIZATION & SETTINGS BENTO GRID */}
        <section id="settings-bento" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <RevealBlock>
            <div className="text-center max-w-2xl mx-auto space-y-2.5 mb-10">
              <div className="text-xs font-black uppercase tracking-widest text-brand-green dark:text-emerald-400">
                Налаштовується під будь-який заклад
              </div>
              <h2 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white">
                Гнучкі налаштування без привʼязки до одного ВНЗ
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Кожна група сама обирає графік дзвінків, регіон тривог, модерацію заміток і потрібні вкладки
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* Bells Customization */}
              <div className="p-6 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 shadow-card space-y-4">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-brand-green dark:text-emerald-400 flex items-center justify-center">
                  <Clock className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold">Свій розклад дзвінків</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Обирайте готовий шаблон для університету (80 хв) або коледжу (45+45 хв), або задайте окремі дзвінки навіть для скороченої пʼятниці.
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] font-mono">
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 font-bold">1 пара: 08:30–09:50</div>
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 font-bold">2 пара: 10:05–11:25</div>
                </div>
              </div>

              {/* Air Alerts & Timezone */}
              <div className="p-6 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 shadow-card space-y-4">
                <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-500 flex items-center justify-center">
                  <Siren className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold">Тривоги та часові пояси</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Обирайте вашу область України у налаштуваннях. А студенти, що зараз за кордоном, бачать час усіх пар автоматично у своєму локальному часовому поясі.
                </p>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-[11px] font-bold">
                  <span className="flex items-center gap-1.5"><Globe className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400" /> Київ → Берлін</span>
                  <span className="text-emerald-600 dark:text-emerald-400">-1 год авто</span>
                </div>
              </div>

              {/* Modular Features */}
              <div className="p-6 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 shadow-card space-y-4">
                <div className="w-11 h-11 rounded-2xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                  <Sliders className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold">Вмикайте лише потрібні модулі</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Можна увімкнути або вимкнути «Базу викладачів», «Студентську біржу», «Замітки», «Тривоги», суботнє навчання та поділ на підгрупи.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] font-bold">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-brand-green dark:text-emerald-400">Розклад ✓</span>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-brand-green dark:text-emerald-400">Замітки ✓</span>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-brand-green dark:text-emerald-400">Викладачі ✓</span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center gap-1">
                    <Briefcase className="w-3 h-3" /> Біржа ✓
                  </span>
                </div>
              </div>

              {/* Smart Notifications */}
              <div className="p-6 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 shadow-card space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-500 flex items-center justify-center">
                  <Bell className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold">Нагадування перед парою</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Тост-сповіщення за 1–15 хвилин до початку з готовою кнопкою підключення в Zoom/Meet, щоб не запізнитися.
                </p>
              </div>

              {/* Real-time Sync & Photos */}
              <div className="p-6 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 shadow-card space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                  <BookMarked className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold">Миттєве оновлення (SSE)</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Староста змінив посилання або додав нотатку з фото — у всієї групи це оновлюється автоматично в реальному часі.
                </p>
              </div>

              {/* Backup JSON */}
              <div className="p-6 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 shadow-card space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                  <KeyRound className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold">Швидкий інвайт і бекапи</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Згенеруйте нове інвайт-посилання в один клік або вимкніть набір, якщо вся група вже приєдналася.
                </p>
              </div>
            </div>
          </RevealBlock>
        </section>

        {/* 4. ROLES & POSTGRESQL RLS SECURITY */}
        <section id="roles" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <RevealBlock>
            <div className="rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 p-7 sm:p-10 shadow-card space-y-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-brand-green dark:text-emerald-400">
                    <ShieldCheck className="w-4 h-4" /> Архітектура та ролі
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                    Чіткий розподіл прав у групі + PostgreSQL RLS
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Ніхто зі сторонніх груп не має доступу до вашого розкладу чи нотаток: дані ізольовані прямо на рівні двигуна бази даних PostgreSQL.
                  </p>
                </div>
                <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold shrink-0">
                  <Lock className="w-4 h-4 text-brand-green dark:text-emerald-400" />
                  <span>Row-Level Security Enabled</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {[
                  {
                    role: 'Власник (Owner)',
                    badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
                    items: [
                      'Створює простір та керує всіма параметрами',
                      'Призначає та знімає модераторів',
                      'Може передати права або видалити простір',
                      'Повний доступ до розкладу, нотаток і контактів',
                    ],
                  },
                  {
                    role: 'Модератор / Староста',
                    badge: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
                    items: [
                      'Редагує розклад пар та графік дзвінків',
                      'Оновлює посилання Zoom / Meet / Teams',
                      'Керує контактами, викладачами та інвайтом',
                      'Модерує замітки та коментарі групи',
                    ],
                  },
                  {
                    role: 'Учасник (Студент)',
                    badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
                    items: [
                      'Миттєво переглядає актуальні пари та таймер',
                      'Обирає свою підгрупу та часовий пояс',
                      'Додає власні замітки (якщо дозволено) та голосує',
                      'Власні сесії, аватар та сповіщення',
                    ],
                  },
                ].map((r) => (
                  <div
                    key={r.role}
                    className="p-5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60 space-y-4"
                  >
                    <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold border ${r.badge}`}>
                      {r.role}
                    </span>
                    <ul className="space-y-2.5">
                      {r.items.map((txt) => (
                        <li key={txt} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                          <CheckCircle2 className="w-4 h-4 text-brand-green dark:text-emerald-400 shrink-0 mt-0.5" />
                          <span>{txt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </RevealBlock>
        </section>

        {/* 5. 3-STEP LAUNCH + FINAL CTA */}
        <section id="steps" className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-20 space-y-12">
          <RevealBlock>
            <div className="rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-slate-800 p-7 sm:p-10 shadow-card">
              <h2 className="text-xl sm:text-3xl font-black text-center text-slate-900 dark:text-white mb-8">
                Запуск для вашої групи за 3 кроки
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  {
                    step: '01',
                    title: 'Вхід за 5 секунд',
                    desc: 'Увійдіть через Google, Telegram або Email — без довгих анкет.',
                  },
                  {
                    step: '02',
                    title: '3-кроковий майстер групи',
                    desc: 'Задайте назву, пресет дзвінків, вашу область України та модулі.',
                  },
                  {
                    step: '03',
                    title: 'Одне посилання для всіх',
                    desc: 'Надішліть /join/... в чат групи — одногрупники одразу в розкладі.',
                  },
                ].map((s) => (
                  <div
                    key={s.step}
                    className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 space-y-2"
                  >
                    <div className="flex items-center gap-2 text-brand-green dark:text-emerald-400 font-black text-sm">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Крок {s.step}</span>
                    </div>
                    <div className="font-bold text-slate-900 dark:text-white">{s.title}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{s.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          </RevealBlock>

          <RevealBlock delayMs={100}>
            <div className="rounded-3xl bg-gradient-to-br from-brand-green to-emerald-800 text-white p-8 sm:p-12 text-center shadow-xl shadow-brand-green/20 space-y-5">
              <h2 className="text-2xl sm:text-4xl font-black">
                Готові зібрати групу в одному місці?
              </h2>
              <p className="text-xs sm:text-base text-emerald-100 max-w-xl mx-auto">
                Спробуйте інтерактивне демо або створіть власний ізольований простір просто зараз.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                <Link
                  to={user ? '/workspaces' : '/auth?mode=register'}
                  className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-white text-emerald-900 hover:bg-emerald-50 text-sm font-black flex items-center justify-center gap-2 transition-all active:scale-95"
                >
                  <span>{user ? 'Перейти до просторів' : 'Створити простір групи'}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/demo"
                  className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-sm font-bold flex items-center justify-center gap-2 transition-all"
                >
                  <Play className="w-4 h-4" />
                  <span>Відкрити демо</span>
                </Link>
              </div>
            </div>
          </RevealBlock>
        </section>
      </main>

      <footer className="relative z-10 border-t border-slate-200/80 dark:border-slate-800 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
        UniHub 2.0 • Відкритий студентський простір
      </footer>
    </div>
  );
};
