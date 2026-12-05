import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Sparkles,
  Mail,
  Lock,
  User,
  ArrowRight,
  Users,
  Globe,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api/client';
import { InvitePreview } from '../types';

interface AuthPageProps {
  defaultMode?: 'login' | 'register';
}

declare global {
  interface Window {
    onUniHubTelegramAuth?: (user: Record<string, unknown>) => void;
  }
}

export const AuthPage: React.FC<AuthPageProps> = ({ defaultMode = 'login' }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const inviteCode = searchParams.get('invite') || '';
  const initialMode = searchParams.get('mode') === 'register' ? 'register' : defaultMode;
  const oauthError = searchParams.get('error');

  const { user, groups, providers, loginEmail, registerEmail, loginTelegramWidget } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [inviteInfo, setInviteInfo] = useState<InvitePreview | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(oauthError ? `Помилка входу (${oauthError})` : null);

  const tgContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) {
      if (inviteCode) {
        navigate(`/join/${encodeURIComponent(inviteCode)}`, { replace: true });
      } else if (groups.length > 0) {
        navigate('/workspaces', { replace: true });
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

  // Mount official Telegram Login Widget when enabled
  useEffect(() => {
    if (!providers.telegram || !providers.telegramBotUsername || !tgContainerRef.current) return;
    const container = tgContainerRef.current;
    container.innerHTML = '';

    window.onUniHubTelegramAuth = async (tgUser: Record<string, unknown>) => {
      setError(null);
      setSubmitting(true);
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
        setSubmitting(false);
      }
    };

    const script = document.createElement('script');
    script.src = 'https://telegram.org/js/telegram-widget.js?22';
    script.async = true;
    script.setAttribute('data-telegram-login', providers.telegramBotUsername);
    script.setAttribute('data-size', 'large');
    script.setAttribute('data-radius', '12');
    script.setAttribute('data-onauth', 'onUniHubTelegramAuth(user)');
    script.setAttribute('data-request-access', 'write');
    container.appendChild(script);

    return () => {
      container.innerHTML = '';
      delete window.onUniHubTelegramAuth;
    };
  }, [providers.telegram, providers.telegramBotUsername, inviteCode, loginTelegramWidget, navigate]);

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
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F14] flex flex-col items-center justify-center p-4 font-comfortaa">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>На головну</span>
          </Link>

          <Link to="/demo" className="text-xs font-bold text-brand-green hover:underline">
            Спробувати демо →
          </Link>
        </div>

        {/* Invite Banner */}
        {inviteInfo && (
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-green text-white flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                Запрошення до групи «{inviteInfo.name}»
              </div>
              <div className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                Після входу або реєстрації ви автоматично потрапите в цей простір
              </div>
            </div>
          </div>
        )}

        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-card space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-green to-emerald-700 text-white flex items-center justify-center mx-auto shadow-lg shadow-brand-green/25">
              <Sparkles className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white">
              {mode === 'login' ? 'Вхід в UniHub' : 'Створення акаунта'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Доступ до всіх ваших студентських просторів
            </p>
          </div>

          {/* Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 rounded-xl text-xs font-bold transition-all ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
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
                  : 'text-slate-500 dark:text-slate-400'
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
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:border-brand-green"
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
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:border-brand-green"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase mb-1">
                Пароль {mode === 'register' && '(від 6 символів)'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:border-brand-green"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-sm font-bold shadow-md shadow-brand-green/20 flex items-center justify-center gap-2 transition-all disabled:opacity-60"
            >
              <span>{submitting ? 'Зачекайте...' : mode === 'login' ? 'Увійти' : 'Створити акаунт'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* OAuth Providers */}
          {(providers.google || providers.telegram) && (
            <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="text-center text-[11px] font-bold text-slate-400 uppercase">
                Або швидкий вхід через
              </div>

              {providers.google && (
                <a
                  href={googleHref}
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-brand-green bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-2 transition-all"
                >
                  <Globe className="w-4 h-4 text-emerald-500" />
                  <span>Продовжити з Google</span>
                </a>
              )}

              {providers.telegram && providers.telegramBotUsername && (
                <div ref={tgContainerRef} className="flex justify-center pt-1" />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
