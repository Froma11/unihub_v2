import React from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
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
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const LandingPage: React.FC = () => {
  const { user, groups } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F14] text-slate-900 dark:text-slate-100 font-comfortaa flex flex-col">
      {/* Navbar */}
      <header className="sticky top-0 z-30 bg-white/80 dark:bg-[#0B0F14]/80 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-green to-emerald-700 text-white flex items-center justify-center shadow-md shadow-brand-green/25">
              <Sparkles className="w-5 h-5" />
            </div>
            <span className="font-black text-lg tracking-tight">
              UniHub <span className="text-brand-green">2.0</span>
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/demo"
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Демо
            </Link>
            {user ? (
              <Link
                to={groups[0] ? `/g/${groups[0].slug}` : '/workspaces'}
                className="px-4 py-2 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-brand-green/20 flex items-center gap-1.5 transition-all"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Мої простори</span>
              </Link>
            ) : (
              <Link
                to="/auth"
                className="px-4 py-2 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-brand-green/20 transition-all"
              >
                Увійти / Старт
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-14 pb-16 sm:pt-20 sm:pb-24">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
              <GraduationCap className="w-4 h-4" />
              <span>Єдиний простір для вашої студентської групи</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 dark:text-white leading-tight">
              Розклад, посилання на пари та замітки групи —{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-green to-emerald-400">
                в одному швидкому хабі
              </span>
            </h1>

            <p className="text-sm sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl mx-auto">
              Створіть простір своєї групи за 30 секунд, налаштуйте дзвінки, підгрупи та моніторинг повітряних тривог, і просто скиньте інвайт-посилання у спільний чат.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                to={user ? '/workspaces' : '/auth?mode=register'}
                className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-brand-green hover:bg-emerald-700 text-white text-sm font-bold shadow-lg shadow-brand-green/25 flex items-center justify-center gap-2 transition-all active:scale-95"
              >
                <span>{user ? 'Відкрити мої групи' : 'Створити групу безкоштовно'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                to="/demo"
                className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-brand-green text-slate-800 dark:text-slate-100 text-sm font-bold flex items-center justify-center gap-2 transition-all"
              >
                <Play className="w-4 h-4 text-brand-green" />
                <span>Живе демо без реєстрації</span>
              </Link>
            </div>
          </div>

          {/* Features Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-16">
            {[
              {
                icon: CalendarDays,
                title: 'Гнучкий розклад та Live-віджет',
                desc: 'Таймер до кінця поточної пари, чисельник/знаменник, свій розклад дзвінків, суботи та підгрупи.',
              },
              {
                icon: Link2,
                title: 'Усі Zoom / Meet / Teams під рукою',
                desc: 'Кожна пара одразу має кнопку підключення і посилання на Google Classroom без пошуків у чатах.',
              },
              {
                icon: Users,
                title: 'Інвайт-посилання та ролі',
                desc: 'Творець, модератори (староста) й учасники. Одногрупники приєднуються по єдиному посиланню.',
              },
              {
                icon: BookMarked,
                title: 'Замітки, фото та контакти',
                desc: 'Паролі Wi-Fi, реквізити, конспекти з фотографіями, телефони деканату та куратора.',
              },
              {
                icon: Siren,
                title: 'Повітряні тривоги по областях',
                desc: 'Кожна група обирає свою область України у налаштуваннях — статус тривоги оновлюється автоматично.',
              },
              {
                icon: ShieldCheck,
                title: 'Ізольований PostgreSQL SaaS',
                desc: 'Дані кожної групи захищені на рівні Row-Level Security бази даних. Вхід через Email, Google або Telegram.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-card space-y-3"
                >
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-brand-green flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{item.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>

          {/* 3-Step Flow */}
          <div className="mt-16 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-7 sm:p-10 shadow-card">
            <h2 className="text-xl sm:text-2xl font-black text-center text-slate-900 dark:text-white mb-8">
              Запуск для вашої групи за 3 кроки
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  step: '01',
                  title: 'Швидка реєстрація',
                  desc: 'Увійдіть через пошту, Google або Telegram-акаунт за пару секунд.',
                },
                {
                  step: '02',
                  title: 'Майстер простору',
                  desc: 'Оберіть тип закладу, розклад дзвінків, регіон тривог та потрібні модулі.',
                },
                {
                  step: '03',
                  title: 'Одне посилання для всіх',
                  desc: 'Надішліть /join/... одногрупникам — вони одразу побачать готовий розклад.',
                },
              ].map((s) => (
                <div key={s.step} className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 space-y-2">
                  <div className="flex items-center gap-2 text-brand-green font-black text-sm">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Крок {s.step}</span>
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white">{s.title}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{s.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 dark:border-slate-800 py-6 text-center text-xs text-slate-400">
        UniHub 2.0 • Відкритий студентський простір
      </footer>
    </div>
  );
};
