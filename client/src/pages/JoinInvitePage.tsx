import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Users, ArrowRight, UserPlus, AlertCircle, CheckCircle2, GraduationCap } from 'lucide-react';
import { apiRequest } from '../api/client';
import { InvitePreview } from '../types';
import { useAuth } from '../context/AuthContext';

export const JoinInvitePage: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { user, refreshMe } = useAuth();

  const [invite, setInvite] = useState<InvitePreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!code) return;
    setLoading(true);
    setError(null);
    apiRequest<{ invite: InvitePreview }>(`/api/invites/${encodeURIComponent(code)}`)
      .then((res) => setInvite(res.invite))
      .catch((err) => setError(err instanceof Error ? err.message : 'Посилання недійсне'))
      .finally(() => setLoading(false));
  }, [code]);

  const handleJoin = async () => {
    if (!code) return;
    setJoining(true);
    setError(null);
    try {
      const res = await apiRequest<{ success: boolean; slug: string; groupId: string; name: string }>(
        `/api/invites/${encodeURIComponent(code)}/join`,
        { method: 'POST' }
      );
      await refreshMe();
      navigate(`/g/${res.slug}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося приєднатися');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F14] flex items-center justify-center p-4 font-comfortaa">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-7 shadow-card text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-brand-green to-emerald-700 text-white flex items-center justify-center mx-auto shadow-lg shadow-brand-green/25">
          {error ? <AlertCircle className="w-7 h-7" /> : <GraduationCap className="w-7 h-7" />}
        </div>

        {loading ? (
          <p className="text-sm text-slate-500">Завантаження запрошення...</p>
        ) : error || !invite ? (
          <div className="space-y-4">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Запрошення недоступне</h1>
            <p className="text-xs text-rose-500 font-bold">{error || 'Посилання не знайдено або вимкнено'}</p>
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-green text-white text-xs font-bold"
            >
              На головну
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold mb-2">
                <UserPlus className="w-3.5 h-3.5" />
                <span>Запрошення у простір UniHub</span>
              </div>
              <h1 className="text-2xl font-black text-slate-900 dark:text-white">{invite.name}</h1>
              {invite.description && (
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">{invite.description}</p>
              )}
            </div>

            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70 text-xs font-bold text-slate-700 dark:text-slate-200">
              <Users className="w-4 h-4 text-brand-green dark:text-emerald-400" />
              <span>Учасників у групі: {invite.memberCount}</span>
            </div>

            {!invite.inviteEnabled ? (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-xs font-bold">
                Приєднання за цим посиланням тимчасово вимкнено адміністратором групи.
              </div>
            ) : user ? (
              <button
                type="button"
                disabled={joining}
                onClick={handleJoin}
                className="w-full py-3.5 rounded-2xl bg-brand-green hover:bg-emerald-700 text-white text-sm font-bold shadow-lg shadow-brand-green/25 flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{joining ? 'Приєднання...' : 'Приєднатися до групи'}</span>
              </button>
            ) : (
              <div className="space-y-2.5">
                <Link
                  to={`/auth?invite=${encodeURIComponent(invite.code)}&mode=register`}
                  className="w-full py-3.5 rounded-2xl bg-brand-green hover:bg-emerald-700 text-white text-sm font-bold shadow-lg shadow-brand-green/25 flex items-center justify-center gap-2"
                >
                  <span>Зареєструватися і увійти в групу</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to={`/auth?invite=${encodeURIComponent(invite.code)}`}
                  className="w-full py-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center"
                >
                  У мене вже є акаунт — Увійти
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
