import React, { useState, useRef, useEffect } from 'react';
import {
  User,
  Camera,
  Palette,
  Trash2,
  Check,
  LogOut,
  Shield,
  Award,
  MousePointerClick,
  StickyNote,
  Calendar,
  Mail,
  Send,
  Globe,
  Clock,
  Link2,
  Unlink,
  KeyRound,
  Monitor,
  Smartphone,
  RefreshCw,
  AlertTriangle,
  Eye,
  EyeOff,
} from 'lucide-react';
import { AuthUser, GroupSummary, UserSessionInfo } from '../types';
import { useAuth } from '../context/AuthContext';
import { PaintAvatarModal } from './PaintAvatarModal';
import { UserAvatar } from './UserAvatar';
import { compressImageFile } from '../utils/imageUtils';
import { formatTimeSpentUk } from '../utils/pairStats';
import { triggerTelegramLoginAuth } from '../utils/telegram';

interface ProfileViewProps {
  user: AuthUser | null;
  group: GroupSummary;
  liveTimeSpentSeconds?: number;
  isDemo?: boolean;
  onUpdateProfile: (updates: { nickname?: string }) => Promise<void>;
  onUploadAvatar: (imageDataUrl: string) => Promise<string>;
  onClearAvatar: () => Promise<void>;
  onUpdateMembership: (updates: { groupTitle?: string; selectedSubgroupId?: string | null }) => Promise<void>;
  onLogout: () => Promise<void>;
  onGoAuth?: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  group,
  liveTimeSpentSeconds,
  isDemo = false,
  onUpdateProfile,
  onUploadAvatar,
  onClearAvatar,
  onUpdateMembership,
  onLogout,
  onGoAuth,
}) => {
  const {
    providers,
    refreshMe,
    linkTelegramWidget,
    openTelegramMiniAppLink,
    unlinkTelegram,
    unlinkGoogle,
    updateCredentials,
    listSessions,
    revokeSession,
    revokeAllSessions,
    deleteAccount,
  } = useAuth();
  const [nickname, setNickname] = useState(user?.nickname || '');
  const [groupTitle, setGroupTitle] = useState(group.groupTitle || '');
  const [selectedSubgroupId, setSelectedSubgroupId] = useState<string>(group.selectedSubgroupId || '');

  useEffect(() => {
    setNickname(user?.nickname || '');
    setGroupTitle(group.groupTitle || '');
    setSelectedSubgroupId(group.selectedSubgroupId || '');
  }, [user?.nickname, group.groupTitle, group.selectedSubgroupId]);
  const [isPaintOpen, setIsPaintOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tgLinking, setTgLinking] = useState(false);
  const [tgFeedback, setTgFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Email / Password credentials state
  const [credEmail, setCredEmail] = useState(user?.email || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [credSaving, setCredSaving] = useState(false);
  const [credFeedback, setCredFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showCredForm, setShowCredForm] = useState(!user?.hasPassword);

  useEffect(() => {
    setCredEmail(user?.email || '');
    if (!user?.hasPassword) setShowCredForm(true);
  }, [user?.email, user?.hasPassword]);

  // Sessions state
  const [sessions, setSessions] = useState<UserSessionInfo[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionsBusyId, setSessionsBusyId] = useState<string | null>(null);
  const [sessionsError, setSessionsError] = useState<string | null>(null);

  // Account deletion state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadSessions = async () => {
    if (isDemo || !user) return;
    setSessionsLoading(true);
    setSessionsError(null);
    try {
      const list = await listSessions();
      setSessions(list);
    } catch (err) {
      setSessionsError(err instanceof Error ? err.message : 'Не вдалося завантажити сесії');
    } finally {
      setSessionsLoading(false);
    }
  };

  useEffect(() => {
    if (isDemo || !user) return;
    void loadSessions();
    // Handle Google link redirect params if returning from /api/auth/google/link
    const params = new URLSearchParams(window.location.search);
    const authLinked = params.get('authLinked');
    const authError = params.get('authError');
    if (authLinked || authError) {
      if (authLinked === 'google') {
        void refreshMe();
        setTgFeedback({ type: 'ok', text: 'Google-акаунт успішно привʼязано!' });
      } else if (authError) {
        const msgMap: Record<string, string> = {
          google_already_linked: 'Цей Google-акаунт вже привʼязаний до іншого профілю',
          google_not_configured: 'Google OAuth не налаштований на сервері',
          google_token_failed: 'Не вдалося авторизуватися через Google',
          google_profile_failed: 'Не вдалося отримати профіль Google',
        };
        setTgFeedback({ type: 'err', text: msgMap[authError] || `Помилка привʼязки Google (${authError})` });
      }
      params.delete('authLinked');
      params.delete('authError');
      params.delete('tab');
      const nextSearch = params.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`);
    }
  }, [user?.id, isDemo]);

  const subgroups = group.settings?.subgroups || [];

  if (isDemo || !user) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-8 text-center shadow-card space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-brand-green dark:text-emerald-400 flex items-center justify-center mx-auto">
            <User className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Демо-профіль студента</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Зареєструйтеся або увійдіть, щоб налаштувати власний аватар, прив&apos;язати Google / Telegram та керувати просторами груп.
          </p>
          {onGoAuth && (
            <button
              type="button"
              onClick={onGoAuth}
              className="px-6 py-3 rounded-2xl bg-brand-green hover:bg-emerald-700 text-white text-sm font-bold shadow-md shadow-brand-green/25 transition-all cursor-pointer"
            >
              Увійти або створити акаунт
            </button>
          )}
        </div>

        {subgroups.length > 0 && (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-card space-y-3">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Моя підгрупа у демо-просторі
            </label>
            <select
              value={group.selectedSubgroupId || ''}
              onChange={(e) => {
                const val = e.target.value || null;
                setSelectedSubgroupId(val || '');
                void onUpdateMembership({ selectedSubgroupId: val });
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
            >
              <option value="">Показувати всі підгрупи</option>
              {subgroups.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Перемикач миттєво фільтрує розклад і віджет наступної пари у демо-групі.
            </p>
          </div>
        )}
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setSavedMsg(null);
    try {
      await onUpdateProfile({
        nickname: nickname.trim() || user.nickname,
      });
      await onUpdateMembership({
        groupTitle: groupTitle.trim(),
        selectedSubgroupId: selectedSubgroupId || null,
      });
      setSavedMsg('Профіль та налаштування групи оновлено');
      setTimeout(() => setSavedMsg(null), 2500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Не вдалося зберегти профіль');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const dataUrl = await compressImageFile(file, 512, 512, 0.85);
      await onUploadAvatar(dataUrl);
      setSavedMsg('Аватар оновлено');
      setTimeout(() => setSavedMsg(null), 2500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Помилка завантаження фото');
    } finally {
      setSaving(false);
      e.target.value = '';
    }
  };

  const handlePaintSave = async (dataUrl: string) => {
    setSaving(true);
    setErrorMsg(null);
    try {
      await onUploadAvatar(dataUrl);
      setIsPaintOpen(false);
      setSavedMsg('Намальований аватар збережено');
      setTimeout(() => setSavedMsg(null), 2500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Помилка збереження аватару');
    } finally {
      setSaving(false);
    }
  };

  const handleLinkTelegram = async () => {
    if (!providers.telegramBotId || tgLinking) return;
    setTgFeedback(null);
    setTgLinking(true);
    await triggerTelegramLoginAuth(
      providers.telegramBotId,
      async (authData) => {
        try {
          await linkTelegramWidget(authData);
          setTgFeedback({ type: 'ok', text: 'Telegram-акаунт успішно привʼязано!' });
          setTimeout(() => setTgFeedback(null), 3500);
        } catch (err) {
          setTgFeedback({
            type: 'err',
            text: err instanceof Error ? err.message : 'Не вдалося привʼязати Telegram',
          });
        }
      },
      () => setTgLinking(false)
    );
  };

  const handleOpenMiniAppLink = async () => {
    if (tgLinking) return;
    setTgFeedback(null);
    setTgLinking(true);
    try {
      const botUrl = await openTelegramMiniAppLink();
      window.open(botUrl, '_blank', 'noopener,noreferrer');
      setTgFeedback({
        type: 'ok',
        text: 'Відкрийте бота у Telegram, натисніть Start і запустіть Mini App — привʼязка відбудеться автоматично.',
      });
    } catch (err) {
      setTgFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Не вдалося згенерувати посилання для Mini App',
      });
    } finally {
      setTgLinking(false);
    }
  };

  const handleUnlinkTelegram = async () => {
    if (tgLinking) return;
    if (!window.confirm('Відвʼязати Telegram від цього профілю?')) return;
    setTgFeedback(null);
    setTgLinking(true);
    try {
      await unlinkTelegram();
      setTgFeedback({ type: 'ok', text: 'Telegram відвʼязано від профілю' });
      setTimeout(() => setTgFeedback(null), 3000);
    } catch (err) {
      setTgFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Не вдалося відвʼязати Telegram',
      });
    } finally {
      setTgLinking(false);
    }
  };

  const handleUnlinkGoogle = async () => {
    if (tgLinking) return;
    if (!window.confirm('Відвʼязати Google від цього профілю?')) return;
    setTgFeedback(null);
    setTgLinking(true);
    try {
      await unlinkGoogle();
      setTgFeedback({ type: 'ok', text: 'Google відвʼязано від профілю' });
      setTimeout(() => setTgFeedback(null), 3000);
    } catch (err) {
      setTgFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Не вдалося відвʼязати Google',
      });
    } finally {
      setTgLinking(false);
    }
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setCredFeedback(null);
    if (newPassword && newPassword.length < 8) {
      setCredFeedback({ type: 'err', text: 'Пароль має містити мінімум 8 символів' });
      return;
    }
    if (newPassword && newPassword !== confirmPassword) {
      setCredFeedback({ type: 'err', text: 'Паролі не співпадають' });
      return;
    }
    setCredSaving(true);
    try {
      await updateCredentials({
        ...(credEmail.trim() ? { email: credEmail.trim() } : {}),
        ...(user.hasPassword ? { currentPassword } : {}),
        ...(newPassword ? { newPassword } : {}),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setCredFeedback({
        type: 'ok',
        text: user.hasPassword ? 'Облікові дані оновлено!' : 'Email та пароль збережено! Тепер ви можете входити за поштою.',
      });
      setShowCredForm(false);
    } catch (err) {
      setCredFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Не вдалося зберегти облікові дані',
      });
    } finally {
      setCredSaving(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    setSessionsBusyId(sessionId);
    setSessionsError(null);
    try {
      await revokeSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } catch (err) {
      setSessionsError(err instanceof Error ? err.message : 'Не вдалося завершити сесію');
    } finally {
      setSessionsBusyId(null);
    }
  };

  const handleRevokeAll = async (includeCurrent: boolean) => {
    const confirmText = includeCurrent
      ? 'Вийти з усіх пристроїв включно з поточним? Вам доведеться увійти повторно.'
      : 'Завершити всі інші активні сесії крім поточного пристрою?';
    if (!window.confirm(confirmText)) return;
    setSessionsBusyId(includeCurrent ? 'all' : 'others');
    setSessionsError(null);
    try {
      await revokeAllSessions(includeCurrent);
      if (!includeCurrent) {
        await loadSessions();
      }
    } catch (err) {
      setSessionsError(err instanceof Error ? err.message : 'Не вдалося завершити сесії');
    } finally {
      setSessionsBusyId(null);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);
    setDeleteBusy(true);
    try {
      await deleteAccount(deleteConfirmText);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Не вдалося видалити акаунт');
    } finally {
      setDeleteBusy(false);
    }
  };

  const canUnlinkGoogle = Boolean((user.email && user.hasPassword) || user.telegramLinked);
  const canUnlinkTelegram = Boolean((user.email && user.hasPassword) || user.googleLinked);
  const googleLinkHref = `/api/auth/google/link?redirect=${encodeURIComponent(`/g/${group.slug}?tab=profile`)}`;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header Card */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-card">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
          <div className="relative group shrink-0">
            <UserAvatar
              src={user.avatarUrl}
              alt={user.nickname}
              sizeClass="w-28 h-28"
              roundedClass="rounded-3xl"
              iconClass="w-12 h-12"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarFile}
              className="hidden"
            />
          </div>

          <div className="flex-1 text-center sm:text-left space-y-3">
            <div>
              <h2 className="text-2xl font-black text-slate-900 dark:text-white">{user.nickname}</h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                {group.name} • {group.groupTitle || (group.myRole === 'owner' ? 'Власник' : group.myRole === 'moderator' ? 'Модератор' : 'Учасник')}
              </p>
            </div>

            <div className="flex flex-wrap justify-center sm:justify-start gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-all"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Завантажити фото</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => setIsPaintOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 transition-all"
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Намалювати</span>
              </button>
              {user.avatarUrl && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => onClearAvatar()}
                  className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5 hover:bg-rose-100 transition-all"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Прибрати</span>
                </button>
              )}
            </div>

            {/* Linked Providers */}
            <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                <Mail className="w-3 h-3" />
                {user.email ? (user.hasPassword ? user.email : `${user.email} (без пароля)`) : 'Email не додано'}
              </span>

              {user.googleLinked ? (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                  <Globe className="w-3 h-3" />
                  <span>Google підключено</span>
                  {canUnlinkGoogle && (
                    <button
                      type="button"
                      disabled={tgLinking}
                      onClick={() => void handleUnlinkGoogle()}
                      className="ml-1 pl-2 pr-1 py-1 -my-1 border-l border-emerald-200 dark:border-emerald-800 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer disabled:opacity-50"
                      title="Відвʼязати Google"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ) : providers.google ? (
                <a
                  href={googleLinkHref}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 shadow-sm transition-colors"
                >
                  <Globe className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  <Link2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  <span>Привʼязати Google</span>
                </a>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-400">
                  <Globe className="w-3 h-3" />
                  Google не привʼязано
                </span>
              )}

              {user.telegramLinked ? (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300">
                  <Send className="w-3 h-3" />
                  <span>
                    Telegram {user.telegramUsername ? `@${user.telegramUsername}` : 'підключено'}
                  </span>
                  {canUnlinkTelegram && (
                    <button
                      type="button"
                      disabled={tgLinking}
                      onClick={() => void handleUnlinkTelegram()}
                      className="ml-1 pl-2 pr-1 py-1 -my-1 border-l border-sky-200 dark:border-sky-800 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer disabled:opacity-50"
                      title="Відвʼязати Telegram"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ) : providers.telegram ? (
                <div className="inline-flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={tgLinking}
                    onClick={() => void handleLinkTelegram()}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-sky-500 hover:bg-sky-600 text-white shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-3 h-3" />
                    <Link2 className="w-3 h-3" />
                    <span>{tgLinking ? 'Підключення...' : 'Привʼязати Telegram'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={tgLinking}
                    onClick={() => void handleOpenMiniAppLink()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border border-sky-300 dark:border-sky-800 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors cursor-pointer disabled:opacity-60"
                    title="Відкрити Mini App у Telegram-боті для автоматичної привʼязки"
                  >
                    <span>Через Mini App бота</span>
                  </button>
                </div>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-400">
                  <Send className="w-3 h-3" />
                  Telegram не привʼязано
                </span>
              )}
            </div>

            {tgFeedback && (
              <div
                className={`px-3 py-2 rounded-xl text-xs font-bold border ${
                  tgFeedback.type === 'err'
                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                }`}
              >
                {tgFeedback.text}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onLogout()}
            className="px-4 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold flex items-center gap-1.5 shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span>Вийти</span>
          </button>
        </div>
      </div>

      {/* Edit Form */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-card space-y-6"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Нікнейм у системі
            </label>
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={40}
              required
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:border-brand-green"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Посада / статус у групі «{group.name}»
            </label>
            <input
              type="text"
              value={groupTitle}
              onChange={(e) => setGroupTitle(e.target.value)}
              maxLength={50}
              placeholder="Наприклад: Староста, Профорг, Студент"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-green"
            />
          </div>
        </div>

        {subgroups.length > 0 && (
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Моя підгрупа / вибіркова у цьому просторі
            </label>
            <select
              value={selectedSubgroupId}
              onChange={(e) => setSelectedSubgroupId(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:border-brand-green"
            >
              <option value="">Показувати всі предмети групи</option>
              {subgroups.map((sg) => (
                <option key={sg.id} value={sg.id}>
                  {sg.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {(savedMsg || errorMsg) && (
          <div
            className={`px-4 py-2.5 rounded-xl text-xs font-bold ${
              errorMsg
                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
            }`}
          >
            {errorMsg || savedMsg}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold shadow-sm flex items-center gap-2 disabled:opacity-60"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Збереження...' : 'Зберегти зміни'}</span>
          </button>
        </div>
      </form>

      {/* Email & Password + Security Methods */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Email, пароль та способи входу
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {user.hasPassword
                  ? `Вхід за поштою налаштовано (${user.email})`
                  : 'Додайте email і пароль або привʼяжіть Google, щоб мати резервний доступ до акаунту'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!user.googleLinked && providers.google && (
              <a
                href={googleLinkHref}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-brand-green text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors"
              >
                <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Привʼязати Google</span>
              </a>
            )}
            {user.hasPassword && (
              <button
                type="button"
                onClick={() => {
                  setShowCredForm((v) => !v);
                  setCredFeedback(null);
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                {showCredForm ? 'Згорнути' : 'Змінити email / пароль'}
              </button>
            )}
          </div>
        </div>

        {(showCredForm || !user.hasPassword) && (
          <form onSubmit={handleSaveCredentials} className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Email для входу
                </label>
                <input
                  type="email"
                  value={credEmail}
                  onChange={(e) => setCredEmail(e.target.value)}
                  required={!user.email}
                  placeholder="student@example.com"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-green"
                />
              </div>

              {user.hasPassword && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Поточний пароль *
                  </label>
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                    placeholder="Введіть поточний пароль"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-green"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  {user.hasPassword ? 'Новий пароль (від 8 символів)' : 'Пароль (від 8 символів) *'}
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required={!user.hasPassword}
                  minLength={8}
                  placeholder="Мінімум 8 символів"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-green"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Підтвердження пароля
                </label>
                <div className="relative">
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required={Boolean(newPassword) || !user.hasPassword}
                    minLength={8}
                    placeholder="Повторіть пароль"
                    className="w-full pl-4 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-green"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswords((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                    title={showPasswords ? 'Приховати пароль' : 'Показати пароль'}
                  >
                    {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={credSaving}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Check className="w-4 h-4" />
                <span>{credSaving ? 'Збереження...' : user.hasPassword ? 'Оновити дані входу' : 'Зберегти email і пароль'}</span>
              </button>
            </div>
          </form>
        )}

        {credFeedback && (
          <div
            className={`px-4 py-2.5 rounded-xl text-xs font-bold border ${
              credFeedback.type === 'err'
                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
            }`}
          >
            {credFeedback.text}
          </div>
        )}
      </div>

      {/* Active Sessions */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Monitor className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Активні сесії ({sessions.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Пристрої та браузери, у яких зараз відкрито ваш акаунт
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={sessionsLoading}
              onClick={() => void loadSessions()}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-50"
              title="Оновити список сесій"
            >
              <RefreshCw className={`w-4 h-4 ${sessionsLoading ? 'animate-spin' : ''}`} />
            </button>
            {sessions.length > 1 && (
              <button
                type="button"
                disabled={sessionsBusyId !== null}
                onClick={() => void handleRevokeAll(false)}
                className="px-3.5 py-2 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-xs font-bold hover:bg-amber-100 transition-colors cursor-pointer disabled:opacity-50"
              >
                Вийти з інших
              </button>
            )}
            <button
              type="button"
              disabled={sessionsBusyId !== null}
              onClick={() => void handleRevokeAll(true)}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{sessionsBusyId === 'all' ? 'Вихід...' : 'Вийти з усіх пристроїв'}</span>
            </button>
          </div>
        </div>

        {sessionsError && (
          <div className="px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 text-xs font-bold">
            {sessionsError}
          </div>
        )}

        <div className="space-y-2.5">
          {sessionsLoading && sessions.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">Завантаження активних сесій...</div>
          ) : sessions.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">Немає активних сесій</div>
          ) : (
            sessions.map((s) => {
              const isMobile = /iOS|iPadOS|Android|Telegram/i.test(s.deviceLabel);
              return (
                <div
                  key={s.id}
                  className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                    s.isCurrent
                      ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60'
                      : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-700/70'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
                      {isMobile ? <Smartphone className="w-4 h-4" /> : <Monitor className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                          {s.deviceLabel}
                        </span>
                        {s.isCurrent && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-black uppercase">
                            Цей пристрій
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-2.5 gap-y-0.5 mt-0.5">
                        {s.ipAddress && <span className="font-mono">{s.ipAddress}</span>}
                        <span>Остання активність: {new Date(s.lastSeenAt).toLocaleString('uk-UA')}</span>
                      </div>
                    </div>
                  </div>

                  {!s.isCurrent && (
                    <button
                      type="button"
                      disabled={sessionsBusyId !== null}
                      onClick={() => void handleRevokeSession(s.id)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-rose-400 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-bold transition-colors shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {sessionsBusyId === s.id ? '...' : 'Завершити'}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 leading-tight">
            <Clock className="w-4 h-4 text-brand-green dark:text-emerald-400 shrink-0" />
            <span className="truncate">Живий час</span>
          </div>
          <div className="text-base sm:text-xl font-black text-slate-900 dark:text-white leading-none tabular-nums truncate">
            {formatTimeSpentUk(liveTimeSpentSeconds ?? user.stats?.timeSpentSeconds)}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 leading-tight">
            <StickyNote className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="truncate">Заміток</span>
          </div>
          <div className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-none tabular-nums truncate">
            {user.stats?.notesCreatedCount || 0}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 leading-tight">
            <MousePointerClick className="w-4 h-4 text-emerald-500 shrink-0" />
            <span className="truncate">На пари</span>
          </div>
          <div className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-none tabular-nums truncate">
            {user.stats?.pairClicksCount || 0}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 leading-tight">
            <Award className="w-4 h-4 text-indigo-500 shrink-0" />
            <span className="truncate">Роль у групі</span>
          </div>
          <div className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-none flex items-center gap-1.5 min-w-0">
            <Shield className="w-4 h-4 text-brand-green dark:text-emerald-400 shrink-0" />
            <span className="truncate">
              {group.myRole === 'owner' ? 'Власник' : group.myRole === 'moderator' ? 'Модератор' : 'Учасник'}
            </span>
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 leading-tight">
            <Calendar className="w-4 h-4 text-sky-500 shrink-0" />
            <span className="truncate">З нами з</span>
          </div>
          <div className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-none tabular-nums truncate">
            {new Date(user.createdAt).toLocaleDateString('uk-UA')}
          </div>
        </div>
      </div>

      {/* Danger Zone: Account Deletion */}
      <div className="rounded-3xl bg-rose-50/50 dark:bg-rose-950/15 border border-rose-200/80 dark:border-rose-900/50 p-6 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-rose-900 dark:text-rose-200">
                Видалення акаунту
              </h3>
              <p className="text-xs text-rose-700/80 dark:text-rose-300/80">
                Профіль, аватар, привʼязані входи, активні сесії та групи, де ви єдиний учасник, буде видалено назавжди.
              </p>
            </div>
          </div>

          {!showDeleteConfirm && (
            <button
              type="button"
              onClick={() => {
                setShowDeleteConfirm(true);
                setDeleteConfirmText('');
                setDeleteError(null);
              }}
              className="px-4 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-600 hover:text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              Видалити акаунт…
            </button>
          )}
        </div>

        {showDeleteConfirm && (
          <form onSubmit={handleDeleteAccount} className="pt-3 border-t border-rose-200/70 dark:border-rose-900/50 space-y-3">
            <p className="text-xs font-semibold text-rose-800 dark:text-rose-200">
              Щоб підтвердити безповоротне видалення акаунту, введіть слово <span className="font-mono font-black">ВИДАЛИТИ</span>:
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="ВИДАЛИТИ"
                required
                className="flex-1 px-4 py-2.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm font-bold focus:outline-none focus:border-rose-500"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold cursor-pointer"
                >
                  Скасувати
                </button>
                <button
                  type="submit"
                  disabled={deleteBusy || deleteConfirmText.trim().toUpperCase() !== 'ВИДАЛИТИ'}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{deleteBusy ? 'Видалення...' : 'Видалити назавжди'}</span>
                </button>
              </div>
            </div>
            {deleteError && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-bold">
                {deleteError}
              </div>
            )}
          </form>
        )}
      </div>

      {isPaintOpen && (
        <PaintAvatarModal
          isOpen={isPaintOpen}
          onClose={() => setIsPaintOpen(false)}
          onSaveAvatar={handlePaintSave}
          initialAvatar={user.avatarUrl || undefined}
        />
      )}
    </div>
  );
};
