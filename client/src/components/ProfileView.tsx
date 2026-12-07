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
} from 'lucide-react';
import { AuthUser, GroupSummary } from '../types';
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
  const { providers, linkTelegramWidget, openTelegramMiniAppLink, unlinkTelegram } = useAuth();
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
                {user.email || 'Без email'}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                  user.googleLinked
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                }`}
              >
                <Globe className="w-3 h-3" />
                Google {user.googleLinked ? 'підключено' : 'не привʼязано'}
              </span>
              {user.telegramLinked ? (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300">
                  <Send className="w-3 h-3" />
                  <span>
                    Telegram {user.telegramUsername ? `@${user.telegramUsername}` : 'підключено'}
                  </span>
                  {(user.email || user.googleLinked) && (
                    <button
                      type="button"
                      disabled={tgLinking}
                      onClick={() => void handleUnlinkTelegram()}
                      className="ml-1 pl-1.5 border-l border-sky-200 dark:border-sky-800 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer disabled:opacity-50"
                      title="Відвʼязати Telegram"
                    >
                      <Unlink className="w-3 h-3" />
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

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 leading-tight">
            <Clock className="w-4 h-4 text-brand-green dark:text-emerald-400 shrink-0" />
            <span className="truncate">Живий час</span>
          </div>
          <div className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-none tabular-nums truncate">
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
