import React, { useState, useEffect, useRef } from 'react';
import {
  Settings,
  Users,
  Copy,
  Check,
  RefreshCw,
  Shield,
  Trash2,
  Clock,
  Calendar,
  Globe,
  Bell,
  Siren,
  Plus,
  Download,
  Upload,
  AlertTriangle,
  LogOut,
  Save,
  Send,
  ExternalLink,
  BookOpen,
  FileCheck2,
  Sun,
} from 'lucide-react';
import {
  AcademicPeriodMode,
  GroupFeatures,
  GroupMember,
  GroupRole,
  GroupSettings,
  GroupSubgroup,
  GroupSummary,
  InstitutionType,
  NotificationSettings,
  TimezoneInfo,
} from '../types';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { normalizeGroupFeatures, WORKSPACE_MODULES, WorkspaceFeatureKey } from '../utils/groupFeatures';
import { triggerTelegramLoginAuth } from '../utils/telegram';
import { UserAvatar } from './UserAvatar';

interface SettingsViewProps {
  group: GroupSummary;
  members: GroupMember[];
  currentUserId?: string;
  isDemo?: boolean;
  timezoneInfo: TimezoneInfo;
  notificationSettings: NotificationSettings;
  onUpdateNotificationSettings: (patch: Partial<NotificationSettings>) => void;
  onTestNotification: () => void;
  onRequestBrowserPermission: () => void;
  onOpenBellsModal: () => void;
  onOpenSaturdayModal: () => void;
  onOpenTimezoneModal: () => void;
  onUpdateGroup: (patch: {
    name?: string;
    description?: string;
    institutionType?: InstitutionType;
    inviteEnabled?: boolean;
    settings?: Partial<GroupSettings>;
  }) => Promise<void>;
  onUpdateMembership: (patch: { selectedSubgroupId?: string | null }) => Promise<void>;
  onRegenerateInvite: () => Promise<string | void>;
  onChangeMemberRole: (targetUserId: string, role: GroupRole) => Promise<void>;
  onRemoveMember: (targetUserId: string) => Promise<void>;
  onViewMemberProfile?: (member: GroupMember) => void;
  onDeleteGroup?: () => Promise<void>;
  onExportJson: () => void;
  onImportScheduleJson?: (json: string) => Promise<void>;
}

const FALLBACK_REGIONS = [
  'Дніпропетровська область',
  'м. Київ',
  'Київська область',
  'Львівська область',
  'Харківська область',
  'Одеська область',
  'Запорізька область',
  'Вінницька область',
  'Полтавська область',
  'Черкаська область',
  'Івано-Франківська область',
  'Волинська область',
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  group,
  members,
  currentUserId,
  isDemo = false,
  timezoneInfo,
  notificationSettings,
  onUpdateNotificationSettings,
  onTestNotification,
  onRequestBrowserPermission,
  onOpenBellsModal,
  onOpenSaturdayModal,
  onOpenTimezoneModal,
  onUpdateGroup,
  onUpdateMembership,
  onRegenerateInvite,
  onChangeMemberRole,
  onRemoveMember,
  onViewMemberProfile,
  onDeleteGroup,
  onExportJson,
  onImportScheduleJson,
}) => {
  const canModerate = !isDemo && (group.myRole === 'owner' || group.myRole === 'moderator');
  const isOwner = !isDemo && group.myRole === 'owner';
  const {
    user: authUser,
    providers,
    updateProfile,
    linkTelegramWidget,
    openTelegramMiniAppLink,
    sendTestTelegramNotification,
  } = useAuth();

  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description || '');
  const [institutionType, setInstitutionType] = useState<InstitutionType>(group.institutionType || 'university');
  const [discordUrl, setDiscordUrl] = useState(group.settings.discordUrl || '');
  const [alertRegion, setAlertRegion] = useState(group.settings.alertRegion || 'м. Київ');
  const [alertDistrict, setAlertDistrict] = useState(group.settings.alertDistrict || '');
  const [notesPolicy, setNotesPolicy] = useState<'all' | 'moderators'>(group.settings.notesPolicy || 'all');
  const [parityEnabled, setParityEnabled] = useState(group.settings.parityEnabled !== false);
  const [anchorWeekType, setAnchorWeekType] = useState<'num' | 'denom'>(group.settings.anchorWeekType || 'denom');
  const [anchorMonday, setAnchorMonday] = useState(group.settings.anchorMonday || '');
  const [academicMode, setAcademicMode] = useState<AcademicPeriodMode>(group.settings.academicMode || 'study');
  const academicModeRef = useRef<AcademicPeriodMode>(academicMode);
  const [savingAcademicMode, setSavingAcademicMode] = useState(false);
  const [academicModeFeedback, setAcademicModeFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [features, setFeatures] = useState<Required<GroupFeatures>>(() =>
    normalizeGroupFeatures(group.settings?.features)
  );
  const featuresRef = useRef<Required<GroupFeatures>>(features);
  const [savingModuleKey, setSavingModuleKey] = useState<WorkspaceFeatureKey | null>(null);
  const [modulesFeedback, setModulesFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [subgroups, setSubgroups] = useState<GroupSubgroup[]>(group.settings.subgroups || []);
  const [newSubgroupName, setNewSubgroupName] = useState('');
  const [regions, setRegions] = useState<string[]>(FALLBACK_REGIONS);
  const [districtsByRegion, setDistrictsByRegion] = useState<Record<string, Array<{ id: string; label: string }>>>({});
  const [customLeadInput, setCustomLeadInput] = useState<string>(String(notificationSettings.leadMinutes || 10));

  const [copiedInvite, setCopiedInvite] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [deleteConfirmSlug, setDeleteConfirmSlug] = useState('');
  const [tgSaving, setTgSaving] = useState(false);
  const [tgTesting, setTgTesting] = useState(false);
  const [tgFeedback, setTgFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [tgLeadInput, setTgLeadInput] = useState<string>(
    String(authUser?.telegramNotifications?.leadMinutes ?? 10)
  );

  useEffect(() => {
    setName(group.name);
    setDescription(group.description || '');
    setInstitutionType(group.institutionType || 'university');
    setDiscordUrl(group.settings.discordUrl || '');
    setAlertRegion(group.settings.alertRegion || 'Дніпропетровська область');
    setAlertDistrict(group.settings.alertDistrict || '');
    setNotesPolicy(group.settings.notesPolicy || 'all');
    setParityEnabled(group.settings.parityEnabled !== false);
    setAnchorWeekType(group.settings.anchorWeekType || 'denom');
    setAnchorMonday(group.settings.anchorMonday || '');
    const nextAcademicMode = group.settings.academicMode || 'study';
    academicModeRef.current = nextAcademicMode;
    setAcademicMode(nextAcademicMode);
    const normalizedFeatures = normalizeGroupFeatures(group.settings?.features);
    featuresRef.current = normalizedFeatures;
    setFeatures(normalizedFeatures);
    setSubgroups(group.settings.subgroups || []);
  }, [group]);

  useEffect(() => {
    setCustomLeadInput(String(notificationSettings.leadMinutes || 10));
  }, [notificationSettings.leadMinutes]);

  useEffect(() => {
    setTgLeadInput(String(authUser?.telegramNotifications?.leadMinutes ?? 10));
  }, [authUser?.telegramNotifications?.leadMinutes]);

  const tgEnabled = Boolean(authUser?.telegramNotifications?.enabled);
  const tgLeadMinutes = authUser?.telegramNotifications?.leadMinutes ?? 10;

  const handleToggleTelegramNotif = async () => {
    if (isDemo || !authUser?.telegramLinked || tgSaving) return;
    setTgSaving(true);
    setTgFeedback(null);
    try {
      const nextEnabled = !tgEnabled;
      await updateProfile({
        telegramNotifications: {
          enabled: nextEnabled,
          leadMinutes: tgLeadMinutes,
        },
      });
      setTgFeedback({
        type: 'ok',
        text: nextEnabled
          ? `Telegram-нагадування увімкнено (за ${tgLeadMinutes} хв до пари)`
          : 'Telegram-нагадування вимкнено',
      });
    } catch (err) {
      setTgFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Не вдалося оновити налаштування Telegram',
      });
    } finally {
      setTgSaving(false);
    }
  };

  const handleUpdateTelegramLead = async (minutes: number) => {
    if (isDemo || !authUser?.telegramLinked) return;
    const clamped = Math.max(1, Math.min(120, Math.round(minutes)));
    setTgLeadInput(String(clamped));
    setTgSaving(true);
    setTgFeedback(null);
    try {
      await updateProfile({
        telegramNotifications: {
          enabled: tgEnabled,
          leadMinutes: clamped,
        },
      });
    } catch (err) {
      setTgFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Не вдалося змінити час нагадування',
      });
    } finally {
      setTgSaving(false);
    }
  };

  const handleTestTelegram = async () => {
    if (isDemo || tgTesting) return;
    setTgTesting(true);
    setTgFeedback(null);
    try {
      await sendTestTelegramNotification();
      setTgFeedback({ type: 'ok', text: 'Тестове повідомлення надіслано у ваш Telegram!' });
    } catch (err) {
      setTgFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Не вдалося надіслати тестове повідомлення',
      });
    } finally {
      setTgTesting(false);
    }
  };

  const handleOpenMiniAppLink = async () => {
    if (isDemo || tgSaving) return;
    setTgFeedback(null);
    setTgSaving(true);
    try {
      const botUrl = await openTelegramMiniAppLink();
      window.open(botUrl, '_blank', 'noopener,noreferrer');
      setTgFeedback({
        type: 'ok',
        text: 'Відкрийте бота, натисніть Start та відкрийте Mini App — Telegram привʼяжеться автоматично.',
      });
    } catch (err) {
      setTgFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Не вдалося створити посилання для Mini App',
      });
    } finally {
      setTgSaving(false);
    }
  };

  const handleLinkTelegram = async () => {
    if (!providers.telegramBotId || isDemo) return;
    setTgFeedback(null);
    setTgSaving(true);
    await triggerTelegramLoginAuth(
      providers.telegramBotId,
      async (authData) => {
        try {
          await linkTelegramWidget(authData);
          setTgFeedback({ type: 'ok', text: 'Telegram успішно підключено! Тепер можна увімкнути сповіщення.' });
        } catch (err) {
          setTgFeedback({
            type: 'err',
            text: err instanceof Error ? err.message : 'Помилка привʼязки Telegram',
          });
        }
      },
      () => setTgSaving(false)
    );
  };

  useEffect(() => {
    apiRequest<{
      regions: string[];
      districtsByRegion?: Record<string, Array<{ id: string; label: string }>>;
    }>('/api/alerts/regions')
      .then((res) => {
        if (Array.isArray(res.regions) && res.regions.length > 0) {
          setRegions(res.regions);
        }
        if (res.districtsByRegion) {
          setDistrictsByRegion(res.districtsByRegion);
        }
      })
      .catch(() => {});
  }, []);

  const inviteUrl = `${window.location.origin}/join/${group.inviteCode}`;

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      window.prompt('Скопіюйте інвайт-посилання:', inviteUrl);
    }
  };

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canModerate) return;
    setSaving(true);
    setFeedback(null);
    try {
      await onUpdateGroup({
        name: name.trim() || group.name,
        description: description.trim(),
        institutionType,
        settings: {
          discordUrl: discordUrl.trim(),
          alertRegion,
          alertDistrict,
          notesPolicy,
          parityEnabled,
          anchorWeekType,
          anchorMonday: anchorMonday || null,
          academicMode: academicModeRef.current,
          features: featuresRef.current,
          subgroups,
        },
      });
      setFeedback({ type: 'ok', text: 'Налаштування простору збережено' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Помилка збереження' });
    } finally {
      setSaving(false);
    }
  };

  const handleSelectAcademicMode = async (nextMode: AcademicPeriodMode) => {
    if (!canModerate || savingAcademicMode || academicModeRef.current === nextMode) return;
    const prevMode = academicModeRef.current;
    academicModeRef.current = nextMode;
    setAcademicMode(nextMode);
    setSavingAcademicMode(true);
    setAcademicModeFeedback(null);

    const modeLabels: Record<AcademicPeriodMode, string> = {
      study: 'Навчання',
      session: 'Сесія',
      vacation: 'Канікули',
    };

    try {
      await onUpdateGroup({
        settings: {
          academicMode: nextMode,
        },
      });
      setAcademicModeFeedback({
        type: 'ok',
        text: `Режим змінено на «${modeLabels[nextMode]}»`,
      });
    } catch (err) {
      academicModeRef.current = prevMode;
      setAcademicMode(prevMode);
      setAcademicModeFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Не вдалося змінити режим періоду',
      });
    } finally {
      setSavingAcademicMode(false);
    }
  };

  const handleToggleFeature = async (key: WorkspaceFeatureKey, label: string) => {
    if (!canModerate || savingModuleKey === key) return;
    const prevFeatures = featuresRef.current;
    const nextEnabled = !prevFeatures[key];
    const nextFeatures: Required<GroupFeatures> = {
      ...prevFeatures,
      [key]: nextEnabled,
    };

    featuresRef.current = nextFeatures;
    setFeatures(nextFeatures);
    setSavingModuleKey(key);
    setModulesFeedback(null);

    try {
      await onUpdateGroup({
        settings: {
          features: nextFeatures,
        },
      });
      setModulesFeedback({
        type: 'ok',
        text: `Модуль «${label}» ${nextEnabled ? 'увімкнено' : 'вимкнено'}`,
      });
    } catch (err) {
      featuresRef.current = prevFeatures;
      setFeatures(prevFeatures);
      setModulesFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Не вдалося оновити модуль',
      });
    } finally {
      setSavingModuleKey(null);
    }
  };

  const handleAddSubgroup = async () => {
    const trimmed = newSubgroupName.trim();
    if (!trimmed || !canModerate) return;
    const id = `sg-${Date.now().toString(36)}`;
    const next = [...subgroups, { id, name: trimmed, shortName: trimmed.slice(0, 12) }];
    setSubgroups(next);
    setNewSubgroupName('');
    try {
      await onUpdateGroup({ settings: { subgroups: next } });
      setFeedback({ type: 'ok', text: `Підгрупу «${trimmed}» додано` });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Помилка збереження підгрупи' });
    }
  };

  const handleRemoveSubgroup = async (id: string) => {
    if (!canModerate) return;
    const next = subgroups.filter((s) => s.id !== id);
    setSubgroups(next);
    try {
      await onUpdateGroup({ settings: { subgroups: next } });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Помилка видалення підгрупи' });
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onImportScheduleJson) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const content = ev.target?.result as string;
      if (content) {
        try {
          await onImportScheduleJson(content);
          setFeedback({ type: 'ok', text: 'Розклад імпортовано' });
        } catch (err) {
          setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Помилка імпорту JSON' });
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-green to-emerald-700 text-white flex items-center justify-center shadow-lg shadow-brand-green/25">
            <Settings className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Налаштування простору
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Учасники, ролі, інвайт-посилання, тривоги, дзвінки та сповіщення
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportJson}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-brand-green flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Експорт JSON</span>
          </button>
          {canModerate && onImportScheduleJson && (
            <label className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-brand-green flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Імпорт розкладу</span>
              <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
            </label>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs font-bold border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 border-rose-200 dark:border-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* 1. Invite & Members */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 shadow-card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Users className="w-5 h-5 text-brand-green dark:text-emerald-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Запрошення одногрупників та ролі ({members.length})
            </h3>
          </div>

          {canModerate && (
            <label className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={group.inviteEnabled}
                onChange={(e) => onUpdateGroup({ inviteEnabled: e.target.checked })}
                className="rounded accent-brand-green"
              />
              <span>Інвайт-посилання активне</span>
            </label>
          )}
        </div>

        {!isDemo && group.inviteCode && (
          <div className="flex flex-col sm:flex-row gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
            <input
              type="text"
              readOnly
              value={inviteUrl}
              className="flex-1 min-w-0 bg-transparent text-xs font-mono font-bold text-slate-800 dark:text-slate-100 px-2 py-1.5 focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyInvite}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                  copiedInvite
                    ? 'bg-emerald-600 text-white'
                    : 'bg-brand-green hover:bg-emerald-700 text-white'
                }`}
              >
                {copiedInvite ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedInvite ? 'Скопійовано!' : 'Копіювати'}</span>
              </button>
              {canModerate && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Згенерувати нове інвайт-посилання? Старе перестане працювати.')) {
                      void onRegenerateInvite();
                    }
                  }}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-brand-green"
                  title="Оновити код"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {members.map((m) => {
            const isSelf = m.userId === currentUserId;
            return (
              <div key={m.userId} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onViewMemberProfile?.(m)}
                  className="flex items-center gap-3 flex-1 min-w-0 max-w-full text-left group cursor-pointer"
                  title="Переглянути профіль та статистику учасника"
                >
                  <UserAvatar src={m.avatarUrl} alt={m.nickname} sizeClass="w-9 h-9" roundedClass="rounded-full" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5 min-w-0 group-hover:text-brand-green dark:group-hover:text-emerald-400 transition-colors">
                      <span className="truncate min-w-0">{m.nickname}</span>
                      {isSelf && <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">Ви</span>}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {m.groupTitle || (m.role === 'owner' ? 'Власник' : m.role === 'moderator' ? 'Модератор' : 'Учасник')}
                    </div>
                  </div>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  {isOwner && !isSelf ? (
                    <>
                      <select
                        value={m.role}
                        onChange={(e) => {
                          const nextRole = e.target.value as GroupRole;
                          if (nextRole === 'owner' && !window.confirm(`Передати права власника користувачу ${m.nickname}?`)) {
                            return;
                          }
                          void onChangeMemberRole(m.userId, nextRole);
                        }}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100"
                      >
                        <option value="member">Учасник</option>
                        <option value="moderator">Модератор</option>
                        <option value="owner">Зробити власником</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Вилучити ${m.nickname} з групи?`)) {
                            void onRemoveMember(m.userId);
                          }
                        }}
                        className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title="Вилучити учасника"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        <Shield className="w-3 h-3 text-brand-green dark:text-emerald-400" />
                        {m.role === 'owner' ? 'Власник' : m.role === 'moderator' ? 'Модератор' : 'Учасник'}
                      </span>
                      {canModerate && !isSelf && m.role === 'member' && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Вилучити ${m.nickname} з групи?`)) {
                              void onRemoveMember(m.userId);
                            }
                          }}
                          className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title="Вилучити учасника"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                      {!isDemo && isSelf && m.role !== 'owner' && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm('Вийти з цього простору?')) {
                              void onRemoveMember(m.userId);
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold flex items-center gap-1"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>Вийти</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Personal Quick Preferences (Bells / Saturday / Timezone / Notifications / Subgroup) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-card space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-brand-green dark:text-emerald-400" />
            <span>Час пар, субота та часовий пояс</span>
          </h3>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onOpenBellsModal}
              className="w-full p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-brand-green bg-slate-50/70 dark:bg-slate-800/50 flex items-center justify-between text-left transition-all"
            >
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">Розклад дзвінків</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {group.settings.timeSlots.length} пар у розкладі
                </div>
              </div>
              <Clock className="w-4 h-4 text-brand-green dark:text-emerald-400" />
            </button>

            <button
              type="button"
              onClick={onOpenSaturdayModal}
              className="w-full p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-brand-green bg-slate-50/70 dark:bg-slate-800/50 flex items-center justify-between text-left transition-all"
            >
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">Суботнє навчання</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {group.settings.saturdayConfig.enabled ? 'Увімкнено' : 'Вимкнено'}
                </div>
              </div>
              <Calendar className="w-4 h-4 text-brand-green dark:text-emerald-400" />
            </button>

            <button
              type="button"
              onClick={onOpenTimezoneModal}
              className="w-full p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-brand-green bg-slate-50/70 dark:bg-slate-800/50 flex items-center justify-between text-left transition-all"
            >
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">Часовий пояс</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {timezoneInfo.flag} {timezoneInfo.displayLabel}
                </div>
              </div>
              <Globe className="w-4 h-4 text-brand-green dark:text-emerald-400" />
            </button>

            {subgroups.length > 0 && !isDemo && (
              <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 space-y-1.5">
                <label className="block text-xs font-bold text-slate-900 dark:text-white">
                  Моя активна підгрупа
                </label>
                <select
                  value={group.selectedSubgroupId || ''}
                  onChange={(e) => onUpdateMembership({ selectedSubgroupId: e.target.value || null })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white"
                >
                  <option value="">Всі предмети групи</option>
                  {subgroups.map((sg) => (
                    <option key={sg.id} value={sg.id}>
                      {sg.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Notifications */}
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-card space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Bell className="w-5 h-5 text-brand-green dark:text-emerald-400" />
            <span>Сповіщення про початок пар</span>
          </h3>

          <label className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Увімкнути нагадування</span>
            <input
              type="checkbox"
              checked={notificationSettings.enabled}
              onChange={(e) => onUpdateNotificationSettings({ enabled: e.target.checked })}
              className="accent-brand-green"
            />
          </label>

          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                За скільки хвилин нагадувати
              </span>
              <span className="text-xs font-mono font-bold text-brand-green dark:text-emerald-400">
                за {notificationSettings.leadMinutes} хв
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[1, 3, 5, 10, 15, 30].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onUpdateNotificationSettings({ leadMinutes: m })}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition-all ${
                    notificationSettings.leadMinutes === m
                      ? 'bg-brand-green text-white border-brand-green shadow-sm'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-brand-green'
                  }`}
                >
                  {m} хв
                </button>
              ))}

              <div className="flex items-center gap-1 ml-auto">
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={customLeadInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomLeadInput(val);
                    const n = Number(val);
                    if (Number.isFinite(n) && n >= 1 && n <= 120) {
                      onUpdateNotificationSettings({ leadMinutes: Math.round(n) });
                    }
                  }}
                  placeholder="Свій"
                  className="w-16 px-2 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-center focus:outline-none focus:border-brand-green"
                  title="Введіть будь-яку кількість хвилин від 1 до 120"
                />
                <span className="text-[11px] text-slate-500">хв</span>
              </div>
            </div>
          </div>

          <label className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Звуковий сигнал</span>
            <input
              type="checkbox"
              checked={notificationSettings.soundEnabled}
              onChange={(e) => onUpdateNotificationSettings({ soundEnabled: e.target.checked })}
              className="accent-brand-green"
            />
          </label>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={onRequestBrowserPermission}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-brand-green"
            >
              Дозвіл браузера
            </button>
            <button
              type="button"
              onClick={onTestNotification}
              className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
            >
              Тест сповіщення
            </button>
          </div>

          {/* Telegram Reminders before class */}
          {!isDemo && providers.telegram && (
            <div className="pt-3 mt-1 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <Send className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      Додатково у Telegram
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {authUser?.telegramLinked
                        ? authUser.telegramUsername
                          ? `@${authUser.telegramUsername}`
                          : 'Акаунт підключено'
                        : 'Потрібно привʼязати Telegram'}
                    </div>
                  </div>
                </div>

                {authUser?.telegramLinked ? (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={tgEnabled}
                    disabled={tgSaving}
                    onClick={() => void handleToggleTelegramNotif()}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-60 ${
                      tgEnabled ? 'bg-sky-500' : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        tgEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={tgSaving}
                      onClick={() => void handleLinkTelegram()}
                      className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Підключити</span>
                    </button>
                    <button
                      type="button"
                      disabled={tgSaving}
                      onClick={() => void handleOpenMiniAppLink()}
                      className="px-2.5 py-1.5 rounded-xl border border-sky-300 dark:border-sky-800 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 text-xs font-bold transition-colors disabled:opacity-60"
                    >
                      Mini App
                    </button>
                  </div>
                )}
              </div>

              {authUser?.telegramLinked && (
                <>
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        За скільки хв писати у Telegram
                      </span>
                      <span className="text-xs font-mono font-bold text-sky-600 dark:text-sky-400">
                        за {tgLeadMinutes} хв
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[5, 10, 15, 30].map((m) => (
                        <button
                          key={m}
                          type="button"
                          disabled={tgSaving}
                          onClick={() => void handleUpdateTelegramLead(m)}
                          className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition-all ${
                            tgLeadMinutes === m
                              ? 'bg-sky-500 text-white border-sky-500 shadow-sm'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-500'
                          }`}
                        >
                          {m} хв
                        </button>
                      ))}
                      <div className="flex items-center gap-1 ml-auto">
                        <input
                          type="number"
                          min={1}
                          max={120}
                          value={tgLeadInput}
                          onChange={(e) => setTgLeadInput(e.target.value)}
                          onBlur={() => {
                            const n = Number(tgLeadInput);
                            if (Number.isFinite(n) && n >= 1 && n <= 120) {
                              void handleUpdateTelegramLead(n);
                            }
                          }}
                          className="w-16 px-2 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-center focus:outline-none focus:border-sky-500"
                        />
                        <span className="text-[11px] text-slate-500">хв</span>
                        <button
                          type="button"
                          onClick={() => {
                            const n = Number(tgLeadInput);
                            if (Number.isFinite(n) && n >= 1 && n <= 120) {
                              void handleUpdateTelegramLead(n);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          Застосувати
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={tgTesting}
                      onClick={() => void handleTestTelegram()}
                      className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{tgTesting ? 'Надсилання...' : 'Тест у Telegram'}</span>
                    </button>
                    {providers.telegramBotUsername && (
                      <a
                        href={`https://t.me/${providers.telegramBotUsername}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-sky-500 flex items-center gap-1.5 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Відкрити @{providers.telegramBotUsername}</span>
                      </a>
                    )}
                  </div>
                </>
              )}

              {tgFeedback && (
                <div
                  className={`px-3 py-2 rounded-xl text-[11px] font-bold border ${
                    tgFeedback.type === 'ok'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                      : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                  }`}
                >
                  {tgFeedback.text}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 3. Workspace General Settings & Modules (Owner / Moderator) */}
      {canModerate && (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 shadow-card space-y-5">
          <form onSubmit={handleSaveGeneral} className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 min-w-0">
                <Siren className="w-5 h-5 text-brand-green dark:text-emerald-400 shrink-0" />
                <span>Налаштування групи, модулів та тривог</span>
              </h3>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Збереження...' : 'Зберегти'}</span>
              </button>
            </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Назва групи / простору
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Тип закладу
              </label>
              <select
                value={institutionType}
                onChange={(e) => setInstitutionType(e.target.value as InstitutionType)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold"
              >
                <option value="university">Університет</option>
                <option value="college">Коледж / Технікум</option>
                <option value="school">Школа / Ліцей</option>
                <option value="custom">Інше / Курси</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Область повітряних тривог
              </label>
              <select
                value={alertRegion}
                onChange={(e) => {
                  setAlertRegion(e.target.value);
                  setAlertDistrict('');
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold"
              >
                {regions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            {districtsByRegion[alertRegion] && districtsByRegion[alertRegion].length > 0 && (
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Місто / Район (точна тривога)
                </label>
                <select
                  value={alertDistrict}
                  onChange={(e) => setAlertDistrict(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold"
                >
                  <option value="">Уся область (при тривозі в будь-якому районі)</option>
                  {districtsByRegion[alertRegion].map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Discord-сервер групи (URL)
              </label>
              <input
                type="url"
                value={discordUrl}
                onChange={(e) => setDiscordUrl(e.target.value)}
                placeholder="https://discord.gg/..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
              Короткий опис
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Наприклад: Кафедра ПЗ, 2 курс"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>

          {/* Parity & Notes Policy */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
              <span className="text-xs font-bold">Чергування тижнів (Чис/Знам)</span>
              <input
                type="checkbox"
                checked={parityEnabled}
                onChange={(e) => setParityEnabled(e.target.checked)}
                className="accent-brand-green"
              />
            </label>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                Тип опорного тижня
              </label>
              <select
                value={anchorWeekType}
                onChange={(e) => setAnchorWeekType(e.target.value as 'num' | 'denom')}
                disabled={!parityEnabled}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold disabled:opacity-50"
              >
                <option value="num">Чисельник</option>
                <option value="denom">Знаменник</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                Дата опорного понеділка (необов&apos;язково)
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="date"
                  value={anchorMonday}
                  onChange={(e) => setAnchorMonday(e.target.value)}
                  disabled={!parityEnabled}
                  className="w-full sm:w-auto sm:flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold disabled:opacity-50"
                />
                {(['num', 'denom'] as const).map((wk) => (
                  <button
                    key={wk}
                    type="button"
                    disabled={!parityEnabled}
                    onClick={() => {
                      const d = new Date();
                      const dayOffset = (d.getDay() + 6) % 7;
                      d.setDate(d.getDate() - dayOffset);
                      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                      setAnchorMonday(iso);
                      setAnchorWeekType(wk);
                    }}
                    className="px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:border-brand-green disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    title={`Встановити поточний тиждень як ${wk === 'num' ? 'Чисельник' : 'Знаменник'}`}
                  >
                    {wk === 'num' ? 'Зараз Чис' : 'Зараз Знам'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
                Хто може додавати замітки
              </label>
              <select
                value={notesPolicy}
                onChange={(e) => setNotesPolicy(e.target.value as 'all' | 'moderators')}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
              >
                <option value="all">Усі учасники групи</option>
                <option value="moderators">Тільки модератори і власник</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-brand-green hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm shadow-brand-green/20 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Збереження...' : 'Зберегти загальні налаштування'}</span>
            </button>
          </div>
          </form>

          {/* Academic Period Mode (instant switch) */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Режим навчального періоду
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Відображається в шапці та на головній сторінці; на канікулах паузяться нагадування про пари
                </div>
              </div>
              {academicModeFeedback && (
                <span
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-xl border ${
                    academicModeFeedback.type === 'ok'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                      : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                  }`}
                >
                  {academicModeFeedback.text}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                {
                  key: 'study' as const,
                  label: 'Навчання',
                  desc: 'Звичайні пари за розкладом',
                  icon: BookOpen,
                  activeCls: 'border-brand-green/50 bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 ring-1 ring-brand-green/25',
                  iconCls: 'text-brand-green dark:text-emerald-400',
                },
                {
                  key: 'session' as const,
                  label: 'Сесія',
                  desc: 'Заліки, іспити та консультації',
                  icon: FileCheck2,
                  activeCls: 'border-amber-500/60 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 ring-1 ring-amber-500/30',
                  iconCls: 'text-amber-600 dark:text-amber-400',
                },
                {
                  key: 'vacation' as const,
                  label: 'Канікули',
                  desc: 'Відпочинок без пар і сповіщень',
                  icon: Sun,
                  activeCls: 'border-sky-500/60 bg-sky-50/70 dark:bg-sky-950/30 text-sky-900 dark:text-sky-200 ring-1 ring-sky-500/30',
                  iconCls: 'text-sky-600 dark:text-sky-400',
                },
              ].map((item) => {
                const Icon = item.icon;
                const active = academicMode === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    disabled={savingAcademicMode}
                    onClick={() => void handleSelectAcademicMode(item.key)}
                    className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-all cursor-pointer disabled:opacity-60 ${
                      active
                        ? item.activeCls
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        active ? 'bg-white/80 dark:bg-slate-900/60 shadow-sm' : 'bg-white dark:bg-slate-900'
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${active ? item.iconCls : 'text-slate-400'}`} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold">{item.label}</div>
                      <div className="text-[10px] opacity-75 line-clamp-1 mt-0.5">{item.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Feature Modules (instant toggle persistence) */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Активні модулі простору
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Увімкнення або вимкнення застосовується миттєво для всіх учасників
                </div>
              </div>
              {modulesFeedback && (
                <span
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-xl border ${
                    modulesFeedback.type === 'ok'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                      : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                  }`}
                >
                  {modulesFeedback.text}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {WORKSPACE_MODULES.map((m) => {
                const enabled = features[m.key];
                const isUpdating = savingModuleKey === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    disabled={isUpdating}
                    onClick={() => void handleToggleFeature(m.key, m.label)}
                    className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-left transition-all cursor-pointer disabled:opacity-60 ${
                      enabled
                        ? 'border-emerald-500/35 bg-emerald-50/40 dark:bg-emerald-950/20 hover:border-emerald-500/60'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-600 opacity-85'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                        {m.label}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                        {m.desc}
                      </div>
                    </div>
                    <span
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                        enabled ? 'bg-brand-green' : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                          enabled ? 'translate-x-[18px]' : 'translate-x-1'
                        }`}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subgroups builder */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Підгрупи / Вибіркові дисципліни
            </div>
            <div className="flex flex-wrap gap-2">
              {subgroups.map((sg) => (
                <span
                  key={sg.id}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-200 border border-purple-200 dark:border-purple-800 text-xs font-bold"
                >
                  <span>{sg.name}</span>
                  <button
                    type="button"
                    onClick={() => void handleRemoveSubgroup(sg.id)}
                    className="text-purple-500 hover:text-rose-500"
                    title="Видалити підгрупу"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
              {subgroups.length === 0 && (
                <span className="text-xs text-slate-400">Поки немає підгруп — всі пари спільні.</span>
              )}
            </div>
            <div className="flex flex-wrap sm:flex-nowrap gap-2">
              <input
                type="text"
                value={newSubgroupName}
                onChange={(e) => setNewSubgroupName(e.target.value)}
                placeholder="Наприклад: 1 підгрупа, Англійська B2, Німецька..."
                className="flex-1 min-w-0 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <button
                type="button"
                onClick={() => void handleAddSubgroup()}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Додати</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Danger Zone (Owner Only) */}
      {isOwner && onDeleteGroup && (
        <div className="rounded-3xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60 p-6 space-y-3">
          <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-bold text-sm">
            <AlertTriangle className="w-5 h-5" />
            <span>Небезпечна зона: видалення простору</span>
          </div>
          <p className="text-xs text-rose-600 dark:text-rose-400">
            Ця дія назавжди видалить групу «{group.name}», розклад, замітки, контакти та учасників. Для підтвердження введіть slug: <code className="font-mono font-bold">{group.slug}</code>
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={deleteConfirmSlug}
              onChange={(e) => setDeleteConfirmSlug(e.target.value)}
              placeholder={group.slug}
              className="flex-1 px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 text-xs font-mono"
            />
            <button
              type="button"
              disabled={deleteConfirmSlug.trim() !== group.slug}
              onClick={() => void onDeleteGroup()}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Видалити групу назавжди</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
