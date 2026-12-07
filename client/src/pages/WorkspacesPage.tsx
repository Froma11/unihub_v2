import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Users,
  ArrowRight,
  LogOut,
  Copy,
  Check,
  KeyRound,
  GraduationCap,
  ChevronLeft,
  Sun,
  Moon,
} from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api/client';
import { GroupSummary, InstitutionType } from '../types';
import { normalizeGroupFeatures, WORKSPACE_MODULES } from '../utils/groupFeatures';

const FALLBACK_REGIONS = [
  'Дніпропетровська область',
  'м. Київ',
  'Київська область',
  'Львівська область',
  'Харківська область',
  'Одеська область',
];

export const WorkspacesPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, groups, isLoading, refreshMe, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();

  const [joinInput, setJoinInput] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 3-step Wizard State
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [groupName, setGroupName] = useState('');
  const [institutionType, setInstitutionType] = useState<InstitutionType>('university');
  const [description, setDescription] = useState('');
  const [bellsPreset, setBellsPreset] = useState<'university' | 'college' | 'school'>('university');
  const [parityEnabled, setParityEnabled] = useState(true);
  const [alertRegion, setAlertRegion] = useState('м. Київ');
  const [alertDistrict, setAlertDistrict] = useState('');
  const [features, setFeatures] = useState(() => normalizeGroupFeatures());
  const [regions, setRegions] = useState<string[]>(FALLBACK_REGIONS);
  const [districtsByRegion, setDistrictsByRegion] = useState<Record<string, Array<{ id: string; label: string }>>>({});
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && !user) {
      navigate('/auth', { replace: true });
    }
  }, [isLoading, user, navigate]);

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

  if (isLoading || !user) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F14] flex items-center justify-center font-comfortaa text-sm text-slate-500">
        Завантаження просторів...
      </div>
    );
  }

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    const raw = joinInput.trim();
    if (!raw) return;
    // Allow pasting full /join/CODE URL or bare code
    const codeMatch = raw.match(/\/join\/([^/?#]+)/i);
    const code = codeMatch ? codeMatch[1] : raw;

    try {
      const res = await apiRequest<{ success: boolean; slug: string; groupId: string; name: string }>(
        `/api/invites/${encodeURIComponent(code)}/join`,
        { method: 'POST' }
      );
      await refreshMe();
      navigate(`/g/${res.slug}`);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Код не знайдено');
    }
  };

  const handleCreateGroup = async () => {
    if (!groupName.trim()) {
      setCreateError('Введіть назву групи');
      setWizardStep(1);
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      const res = await apiRequest<{ group: GroupSummary }>('/api/groups', {
        method: 'POST',
        body: JSON.stringify({
          name: groupName.trim(),
          institutionType,
          description: description.trim(),
          bellsPreset,
          parityEnabled,
          alertRegion,
          alertDistrict,
          features,
        }),
      });
      await refreshMe();
      navigate(`/g/${res.group.slug}`);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Не вдалося створити групу');
    } finally {
      setCreating(false);
    }
  };

  const handleCopyInvite = async (g: GroupSummary) => {
    const url = `${window.location.origin}/join/${g.inviteCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(g.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      window.prompt('Інвайт-посилання:', url);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F14] text-slate-900 dark:text-slate-100 font-comfortaa">
      <header className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-green to-emerald-700 text-white flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <span className="font-black text-base">
              UniHub <span className="text-brand-green dark:text-emerald-400">2.0</span>
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleDarkMode}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
              title={darkMode ? 'Світла тема' : 'Темна тема'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 hidden sm:inline">
              {user.nickname}
            </span>
            <button
              type="button"
              onClick={() => logout()}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Вийти</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              Мої навчальні простори
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Оберіть вашу групу, створіть нову або приєднайтесь за інвайт-посиланням
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsWizardOpen((v) => !v);
              setWizardStep(1);
            }}
            className="px-5 py-3 rounded-2xl bg-brand-green hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-lg shadow-brand-green/25 flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Створити простір групи</span>
          </button>
        </div>

        {/* 3-Step Creation Wizard */}
        {isWizardOpen && (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border-2 border-brand-green/30 p-6 sm:p-8 shadow-card space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <span className="text-[11px] font-bold text-brand-green dark:text-emerald-400 uppercase tracking-wider">
                  Крок {wizardStep} з 3
                </span>
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  {wizardStep === 1 && 'Основна інформація про групу'}
                  {wizardStep === 2 && 'Дзвінки, тижні та тривоги'}
                  {wizardStep === 3 && 'Оберіть потрібні модулі'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsWizardOpen(false)}
                className="text-xs font-bold text-slate-400 hover:text-slate-700"
              >
                Скасувати
              </button>
            </div>

            {createError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-xs font-bold">
                {createError}
              </div>
            )}

            {wizardStep === 1 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase mb-1">Назва групи *</label>
                  <input
                    type="text"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="Наприклад: КН-21, ІПЗ-301, 11-А"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase mb-1">Тип закладу</label>
                  <select
                    value={institutionType}
                    onChange={(e) => {
                      const val = e.target.value as InstitutionType;
                      setInstitutionType(val);
                      if (val === 'school') setBellsPreset('school');
                      else if (val === 'college') setBellsPreset('college');
                      else setBellsPreset('university');
                    }}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold"
                  >
                    <option value="university">Університет</option>
                    <option value="college">Коледж / Технікум</option>
                    <option value="school">Школа / Ліцей</option>
                    <option value="custom">Курси / Інше</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase mb-1">Опис (необов&apos;язково)</label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Факультет, курс або коротка памʼятка для одногрупників"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>
            )}

            {wizardStep === 2 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase mb-1">Шаблон розкладу дзвінків</label>
                  <select
                    value={bellsPreset}
                    onChange={(e) => setBellsPreset(e.target.value as 'university' | 'college' | 'school')}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold"
                  >
                    <option value="university">Університетський (пари 80 хв)</option>
                    <option value="college">Коледж (з 8:15, пари 80 хв)</option>
                    <option value="school">Школа (уроки по 45 хв)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase mb-1">Область тривог</label>
                  <select
                    value={alertRegion}
                    onChange={(e) => {
                      setAlertRegion(e.target.value);
                      setAlertDistrict('');
                    }}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold"
                  >
                    {regions.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                {districtsByRegion[alertRegion] && districtsByRegion[alertRegion].length > 0 && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold uppercase mb-1">Місто / Район (точна тривога)</label>
                    <select
                      value={alertDistrict}
                      onChange={(e) => setAlertDistrict(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold"
                    >
                      <option value="">Уся область</option>
                      {districtsByRegion[alertRegion].map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <label className="sm:col-span-2 flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
                  <div>
                    <div className="text-xs font-bold">Чергування тижнів (Чисельник / Знаменник)</div>
                    <div className="text-[11px] text-slate-500">Вимкніть, якщо у вас кожен тиждень однаковий розклад</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={parityEnabled}
                    onChange={(e) => setParityEnabled(e.target.checked)}
                    className="accent-brand-green"
                  />
                </label>
              </div>
            )}

            {wizardStep === 3 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {WORKSPACE_MODULES.map((m) => (
                  <label
                    key={m.key}
                    className="flex items-start justify-between gap-3 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-bold">{m.label}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{m.desc}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={features[m.key]}
                      onChange={(e) => setFeatures({ ...features, [m.key]: e.target.checked })}
                      className="accent-brand-green mt-1"
                    />
                  </label>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              {wizardStep > 1 ? (
                <button
                  type="button"
                  onClick={() => setWizardStep((s) => (s - 1) as 1 | 2 | 3)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Назад</span>
                </button>
              ) : (
                <div />
              )}

              {wizardStep < 3 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (wizardStep === 1 && groupName.trim().length < 2) {
                      setCreateError('Введіть назву групи (мінімум 2 символи)');
                      return;
                    }
                    setCreateError(null);
                    setWizardStep((s) => (s + 1) as 1 | 2 | 3);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center gap-1.5"
                >
                  <span>Далі</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={creating}
                  onClick={handleCreateGroup}
                  className="px-6 py-2.5 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-brand-green/25"
                >
                  {creating ? 'Створення...' : 'Створити і відкрити'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Join by Invite Code */}
        <form
          onSubmit={handleJoinByCode}
          className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0">
            <KeyRound className="w-4 h-4 text-brand-green dark:text-emerald-400" />
            <span>Маєте інвайт-код або посилання?</span>
          </div>
          <input
            type="text"
            value={joinInput}
            onChange={(e) => setJoinInput(e.target.value)}
            placeholder="Вставте код або посилання /join/..."
            className="flex-1 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:border-brand-green"
          />
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
          >
            Приєднатися
          </button>
        </form>
        {joinError && <p className="text-xs font-bold text-rose-500 -mt-4">{joinError}</p>}

        {/* Groups Grid */}
        {groups.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-3">
            <GraduationCap className="w-10 h-10 text-brand-green dark:text-emerald-400 mx-auto" />
            <h2 className="text-lg font-bold">У вас ще немає жодної групи</h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Натисніть «Створити простір групи» зверху або попросіть старосту скинути інвайт-посилання.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {groups.map((g) => (
              <div
                key={g.id}
                className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 shadow-card flex flex-col justify-between gap-4 hover:border-brand-green/50 transition-all"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-brand-green dark:text-emerald-400">
                      {g.myRole === 'owner' ? 'Власник' : g.myRole === 'moderator' ? 'Модератор' : 'Учасник'}
                    </span>
                    <span className="text-xs text-slate-400 font-semibold flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> {g.memberCount} уч.
                    </span>
                  </div>
                  <h3 className="text-xl font-black text-slate-900 dark:text-white">{g.name}</h3>
                  {g.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{g.description}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <Link
                    to={`/g/${g.slug}`}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <span>Відкрити простір</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>

                  {g.inviteEnabled && g.inviteCode && (
                    <button
                      type="button"
                      onClick={() => void handleCopyInvite(g)}
                      className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1 hover:border-brand-green"
                      title="Скопіювати інвайт-посилання"
                    >
                      {copiedId === g.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>Інвайт</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};
