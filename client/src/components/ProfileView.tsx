import React, { useState, useRef } from 'react';
import {
  User,
  Camera,
  Palette,
  Trash2,
  Check,
  LogOut,
  Shield,
  Sparkles,
  Award,
  MousePointerClick,
  StickyNote,
  Calendar,
  Mail,
  Send,
  Globe,
} from 'lucide-react';
import { AuthUser, AvatarFrameType, GroupSummary } from '../types';
import { PaintAvatarModal } from './PaintAvatarModal';
import { compressImageFile } from '../utils/imageUtils';

interface ProfileViewProps {
  user: AuthUser | null;
  group: GroupSummary;
  isDemo?: boolean;
  onUpdateProfile: (updates: { nickname?: string; avatarFrame?: AvatarFrameType }) => Promise<void>;
  onUploadAvatar: (imageDataUrl: string) => Promise<string>;
  onClearAvatar: () => Promise<void>;
  onUpdateMembership: (updates: { groupTitle?: string; selectedSubgroupId?: string | null }) => Promise<void>;
  onLogout: () => Promise<void>;
  onGoAuth?: () => void;
}

const FRAME_OPTIONS: { id: AvatarFrameType; label: string; ring: string }[] = [
  { id: 'none', label: 'Без рамки', ring: 'border-slate-300 dark:border-slate-700' },
  { id: 'neon', label: 'Неон', ring: 'border-emerald-400 ring-2 ring-emerald-400/40' },
  { id: 'cyber', label: 'Кібер', ring: 'border-cyan-400 ring-2 ring-cyan-400/40' },
  { id: 'cyberpunk', label: 'Панк', ring: 'border-fuchsia-500 ring-2 ring-fuchsia-500/40' },
  { id: 'fire', label: 'Вогонь', ring: 'border-orange-500 ring-2 ring-orange-500/40' },
  { id: 'gold', label: 'Золото', ring: 'border-amber-400 ring-2 ring-amber-400/40' },
  { id: 'cosmic', label: 'Космос', ring: 'border-indigo-500 ring-2 ring-indigo-500/40' },
  { id: 'electric', label: 'Іскра', ring: 'border-sky-400 ring-2 ring-sky-400/40' },
  { id: 'matrix', label: 'Матриця', ring: 'border-lime-500 ring-2 ring-lime-500/40' },
];

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  group,
  isDemo = false,
  onUpdateProfile,
  onUploadAvatar,
  onClearAvatar,
  onUpdateMembership,
  onLogout,
  onGoAuth,
}) => {
  const [nickname, setNickname] = useState(user?.nickname || '');
  const [groupTitle, setGroupTitle] = useState(group.groupTitle || '');
  const [selectedSubgroupId, setSelectedSubgroupId] = useState<string>(group.selectedSubgroupId || '');
  const [avatarFrame, setAvatarFrame] = useState<AvatarFrameType>(user?.avatarFrame || 'none');
  const [isPaintOpen, setIsPaintOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (isDemo || !user) {
    return (
      <div className="max-w-3xl mx-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-8 text-center shadow-card space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-brand-green flex items-center justify-center mx-auto">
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
            className="px-6 py-3 rounded-2xl bg-brand-green hover:bg-emerald-700 text-white text-sm font-bold shadow-md shadow-brand-green/25 transition-all"
          >
            Увійти або створити акаунт
          </button>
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
        avatarFrame,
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

  const activeFrameClass = FRAME_OPTIONS.find((f) => f.id === avatarFrame)?.ring || FRAME_OPTIONS[0].ring;
  const subgroups = group.settings?.subgroups || [];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header Card */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-card">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
          <div className="relative group shrink-0">
            <div
              className={`w-28 h-28 rounded-3xl overflow-hidden bg-emerald-50 dark:bg-emerald-950/50 border-2 flex items-center justify-center text-3xl font-black text-brand-green ${activeFrameClass}`}
            >
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.nickname} className="w-full h-full object-cover" />
              ) : (
                <span>{user.nickname.slice(0, 2).toUpperCase()}</span>
              )}
            </div>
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
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                  user.telegramLinked
                    ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                }`}
              >
                <Send className="w-3 h-3" />
                Telegram {user.telegramUsername ? `@${user.telegramUsername}` : user.telegramLinked ? 'підключено' : 'не привʼязано'}
              </span>
            </div>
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

        {/* Frame Selector */}
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
            Рамка аватару
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {FRAME_OPTIONS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setAvatarFrame(f.id)}
                className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  avatarFrame === f.id
                    ? 'border-brand-green bg-emerald-50 dark:bg-emerald-950/40 text-brand-green'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{f.label}</span>
              </button>
            ))}
          </div>
        </div>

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
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
            <StickyNote className="w-4 h-4 text-amber-500" />
            <span>Заміток</span>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {user.stats?.notesCreatedCount || 0}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
            <MousePointerClick className="w-4 h-4 text-emerald-500" />
            <span>Переходів</span>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {user.stats?.pairClicksCount || 0}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
            <Award className="w-4 h-4 text-indigo-500" />
            <span>Роль у групі</span>
          </div>
          <div className="text-sm font-black text-slate-900 dark:text-white mt-2 flex items-center gap-1">
            <Shield className="w-4 h-4 text-brand-green" />
            {group.myRole === 'owner' ? 'Власник' : group.myRole === 'moderator' ? 'Модератор' : 'Учасник'}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
            <Calendar className="w-4 h-4 text-sky-500" />
            <span>З нами з</span>
          </div>
          <div className="text-xs font-bold text-slate-900 dark:text-white mt-2">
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
