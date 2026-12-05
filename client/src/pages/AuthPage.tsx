import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  GraduationCap,
  Mail,
  Lock,
  User,
  ArrowRight,
  Users,
  ArrowLeft,
  Sun,
  Moon,
  Send,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../hooks/useTheme';
import { apiRequest } from '../api/client';
import { InvitePreview } from '../types';
import { InteractiveBackgroundGrid } from '../components/InteractiveBackgroundGrid';

interface AuthPageProps {
  defaultMode?: 'login' | 'register';
}

function loadTelegramWidgetScript(): Promise<void> {
  if (window.Telegram?.Login?.auth) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-unihub-tg-sdk="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Не вдалося завантажити Telegram SDK')), {
        once: true,
      });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://telegram.org/js/telegram-widget.js?22';
    script.async = true;
    script.setAttribute('data-unihub-tg-sdk', 'true');
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Не вдалося завантажити Telegram SDK'));
    document.head.appendChild(script);
  });
}

function extractTelegramHashResult(): Record<string, unknown> | null {
  try {
    const match = window.location.hash.match(/[#?&]tgAuthResult=([A-Za-z0-9\-_=]+)$/);
    if (!match) return null;
    let b64 = match[1].replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const json = window.atob(b64);
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export const AuthPage: React.FC<AuthPageProps> = ({ defaultMode = 'login' }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const inviteCode = searchParams.get('invite') || '';
  const initialMode = searchParams.get('mode') === 'register' ? 'register' : defaultMode;
  const oauthError = searchParams.get('error');

  const { user, groups, providers, loginEmail, registerEmail, loginTelegramWidget } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [inviteInfo, setInviteInfo] = useState<InvitePreview | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [tgLoading, setTgLoading] = useState(false);
  const [error, setError] = useState<string | null>(oauthError ? `Помилка входу (${oauthError})` : null);

  useEffect(() => {
    if (user) {
      if (inviteCode) {
        navigate(`/join/${encodeURIComponent(inviteCode)}`, { replace: true });
      } else {
        navigate('/workspaces', { replace: true });
      }
    }
  }, [user, groups, inviteCode, navigate]);

  useEffect(() => {
    if (!inviteCode) return;
    apiRequest<{ invite: InvitePreview }>(`/api/invites/${encodeURIComponent(inviteCode)}`)
      .then((res) => setInviteInfo(res.invite))
      .catch(() => setInviteInfo(null));
  }, [inviteCode]);

  const finishTelegramAuth = useCallback(
    async (tgUser: Record<string, unknown>) => {
      setError(null);
      setTgLoading(true);
      try {
        const res = await loginTelegramWidget(tgUser, inviteCode || undefined);
        if (res.joinedGroupSlug) {
          navigate(`/g/${res.joinedGroupSlug}`, { replace: true });
        } else {
          navigate('/workspaces', { replace: true });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Помилка входу через Telegram');
      } finally {
        setTgLoading(false);
      }
    },
    [inviteCode, loginTelegramWidget, navigate]
  );

  // Check if returning via redirect fallback (#tgAuthResult=...)
  useEffect(() => {
    const hashUser = extractTelegramHashResult();
    if (hashUser) {
      void finishTelegramAuth(hashUser);
    }
  }, [finishTelegramAuth]);

  const handleTelegramClick = async () => {
    if (!providers.telegramBotId) return;
    setError(null);
    setTgLoading(true);
    try {
      await loadTelegramWidgetScript();
      if (!window.Telegram?.Login?.auth) {
        throw new Error('Telegram SDK недоступний');
      }
      window.Telegram.Login.auth(
        { bot_id: Number(providers.telegramBotId), request_access: 'write' },
        (authData) => {
          if (!authData) {
            setTgLoading(false);
            return;
          }
          void finishTelegramAuth(authData);
        }
      );
    } catch {
      // Fallback direct redirect if script/popup blocked
      const url = `https://oauth.telegram.org/auth?bot_id=${encodeURIComponent(
        providers.telegramBotId
      )}&origin=${encodeURIComponent(window.location.origin)}&request_access=write&return_to=${encodeURIComponent(
        window.location.href
      )}`;
      window.location.href = url;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res =
        mode === 'register'
          ? await registerEmail(email.trim(), password, nickname.trim(), inviteCode || undefined)
          : await loginEmail(email.trim(), password, inviteCode || undefined);

      if (res.joinedGroupSlug) {
        navigate(`/g/${res.joinedGroupSlug}`, { replace: true });
      } else {
        navigate('/workspaces', { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося виконати вхід');
    } finally {
      setSubmitting(false);
    }
  };

  const googleHref = `/api/auth/google${inviteCode ? `?invite=${encodeURIComponent(inviteCode)}` : ''}`;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F14] flex flex-col items-center justify-center p-4 font-comfortaa relative overflow-hidden">
      <InteractiveBackgroundGrid darkMode={darkMode} />

      {/* Ambient subtle radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[620px] h-[360px] rounded-full bg-emerald-500/15 dark:bg-emerald-500/10 blur-3xl"
      />

      <div className="w-full max-w-md space-y-5 relative z-10 animate-reveal-up">
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>На головну</span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              to="/demo"
              className="text-xs font-bold text-brand-green dark:text-emerald-400 hover:underline px-2 py-1"
            >
              Спробувати демо →
            </Link>
            <button
              type="button"
              onClick={toggleDarkMode}
              className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-brand-green transition-colors"
              title={darkMode ? 'Світла тема' : 'Темна тема'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Invite Banner */}
        {inviteInfo && (
          <div className="p-4 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/80 flex items-center gap-3 backdrop-blur-md">
            <div className="w-10 h-10 rounded-xl bg-brand-green text-white flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                Запрошення до групи «{inviteInfo.name}»
              </div>
              <div className="text-[11px] text-emerald-700/85 dark:text-emerald-300/80">
                Після входу або реєстрації ви автоматично потрапите в цей простір
              </div>
            </div>
          </div>
        )}

        <div className="rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-card space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-green to-emerald-700 text-white flex items-center justify-center mx-auto shadow-lg shadow-brand-green/25">
              <GraduationCap className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white">
              {mode === 'login' ? 'Вхід в UniHub' : 'Створення акаунта'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Доступ до розкладу, нотаток і простору вашої групи
            </p>
          </div>

          {/* Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/90">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 rounded-xl text-xs font-bold transition-all ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Увійти
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 rounded-xl text-xs font-bold transition-all ${
                mode === 'register'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Реєстрація
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 text-xs font-bold">
              {error}
            </div>
          )}

          {/* Email Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                  Ім&apos;я або нікнейм
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={40}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="Як вас підписати у групі?"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-green transition-colors"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@university.ua"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-green transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                Пароль {mode === 'register' && '(від 8 символів)'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-green transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-sm font-bold shadow-md shadow-brand-green/20 flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60"
            >
              <span>{submitting ? 'Зачекайте...' : mode === 'login' ? 'Увійти' : 'Створити акаунт'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* OAuth Providers — Matched Full-Width Buttons */}
          {(providers.google || providers.telegram) && (
            <div className="space-y-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="text-center text-[11px] font-bold text-slate-400 uppercase tracking-wider pb-0.5">
                Або швидкий вхід через
              </div>

              {providers.google && (
                <a
                  href={googleHref}
                  className="w-full h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] shadow-xs"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.05v3.14C3.09 21.22 7.24 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.03 14.04c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.18H1.05C.38 7.52 0 9.02 0 11.68s.38 4.16 1.05 5.5l3.98-3.14z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.24 0 3.09 2.78 1.05 6.82l3.98 3.14c.98-2.94 3.73-5.21 6.97-5.21z"
                    />
                  </svg>
                  <span>Продовжити з Google</span>
                </a>
              )}

              {providers.telegram && providers.telegramBotId && (
                <button
                  type="button"
                  disabled={tgLoading}
                  onClick={() => void handleTelegramClick()}
                  className="w-full h-11 px-4 rounded-xl bg-[#2AABEE] hover:bg-[#229ED9] text-white text-xs font-bold flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] shadow-sm shadow-[#2AABEE]/25 disabled:opacity-60"
                >
                  {tgLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <Send className="w-4 h-4 shrink-0" />
                  )}
                  <span>{tgLoading ? 'Авторизація Telegram...' : 'Продовжити з Telegram'}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
