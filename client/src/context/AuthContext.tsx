import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AuthProviders, AuthUser, GroupSummary, TelegramNotificationPrefs, UserSessionInfo } from '../types';
import { apiRequest } from '../api/client';
import {
  extractTelegramHashResult,
  extractTelegramLinkToken,
  getTelegramInitData,
} from '../utils/telegram';

interface AuthContextValue {
  user: AuthUser | null;
  groups: GroupSummary[];
  providers: AuthProviders;
  isLoading: boolean;
  liveTimeSpentSeconds: number;
  refreshMe: () => Promise<{ user: AuthUser | null; groups: GroupSummary[] }>;
  loginEmail: (email: string, password: string, inviteCode?: string) => Promise<{ joinedGroupSlug?: string | null; groups: GroupSummary[] }>;
  registerEmail: (email: string, password: string, nickname: string, inviteCode?: string) => Promise<{ joinedGroupSlug?: string | null; groups: GroupSummary[] }>;
  loginTelegramWidget: (payload: Record<string, unknown>, inviteCode?: string) => Promise<{ joinedGroupSlug?: string | null; groups: GroupSummary[] }>;
  linkTelegramWidget: (payload: Record<string, unknown>) => Promise<void>;
  openTelegramMiniAppLink: () => Promise<string>;
  unlinkTelegram: () => Promise<void>;
  unlinkGoogle: () => Promise<void>;
  updateCredentials: (payload: {
    email?: string;
    currentPassword?: string;
    newPassword?: string;
  }) => Promise<void>;
  listSessions: () => Promise<UserSessionInfo[]>;
  revokeSession: (sessionId: string) => Promise<{ revokedCurrent: boolean }>;
  revokeAllSessions: (includeCurrent?: boolean) => Promise<{ signedOutCurrent: boolean }>;
  deleteAccount: (confirmText: string) => Promise<void>;
  sendTestTelegramNotification: () => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (updates: {
    nickname?: string;
    avatarFrame?: string;
    stats?: Record<string, unknown>;
    telegramNotifications?: Partial<TelegramNotificationPrefs>;
  }) => Promise<void>;
  trackPairClickStat: () => Promise<void>;
  uploadAvatar: (imageDataUrl: string) => Promise<string>;
  clearAvatar: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [providers, setProviders] = useState<AuthProviders>({
    email: true,
    google: false,
    telegram: false,
    telegramBotUsername: null,
    telegramBotId: null,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [unsyncedSeconds, setUnsyncedSeconds] = useState(0);
  const unsyncedRef = useRef(0);

  const refreshMe = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: AuthUser | null; groups: GroupSummary[] }>('/api/auth/me');
      setUser(data.user);
      setGroups(Array.isArray(data.groups) ? data.groups : []);
      return { user: data.user, groups: Array.isArray(data.groups) ? data.groups : [] };
    } catch {
      setUser(null);
      setGroups([]);
      return { user: null, groups: [] };
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [prov, me] = await Promise.all([
          apiRequest<AuthProviders>('/api/auth/providers').catch(() => ({
            email: true,
            google: false,
            telegram: false,
            telegramBotUsername: null,
            telegramBotId: null,
          })),
          apiRequest<{ user: AuthUser | null; groups: GroupSummary[] }>('/api/auth/me').catch(() => ({
            user: null,
            groups: [],
          })),
        ]);
        if (!mounted) return;
        setProviders(prov);

        const initData = getTelegramInitData();
        const linkToken = extractTelegramLinkToken();

        if (me.user) {
          // 1. Inside Telegram Mini App: auto-link Telegram to current session (or apply explicit linkToken)
          if (initData && prov.telegram && (linkToken || !me.user.telegramLinked)) {
            try {
              if (linkToken) {
                await apiRequest('/api/auth/telegram/webapp', {
                  method: 'POST',
                  body: JSON.stringify({ initData, linkToken }),
                });
              } else {
                await apiRequest('/api/auth/telegram/webapp/link', {
                  method: 'POST',
                  body: JSON.stringify({ initData }),
                });
              }
              const refreshed = await apiRequest<{ user: AuthUser | null; groups: GroupSummary[] }>('/api/auth/me');
              if (mounted) {
                setUser(refreshed.user);
                setGroups(refreshed.groups || []);
              }
              return;
            } catch {}
          }

          // 2. Returning via Telegram Login Widget redirect fallback (#tgAuthResult=...)
          const hashTgUser = extractTelegramHashResult();
          if (hashTgUser && !me.user.telegramLinked) {
            try {
              await apiRequest('/api/auth/telegram/link', {
                method: 'POST',
                body: JSON.stringify(hashTgUser),
              });
              const refreshed = await apiRequest<{ user: AuthUser | null; groups: GroupSummary[] }>('/api/auth/me');
              if (mounted) {
                setUser(refreshed.user);
                setGroups(refreshed.groups || []);
              }
              return;
            } catch {}
          }
          setUser(me.user);
          setGroups(me.groups || []);
        } else {
          // Seamless Telegram Mini App auto-login / auto-link if initData is available
          if (initData && prov.telegram) {
            try {
              await apiRequest('/api/auth/telegram/webapp', {
                method: 'POST',
                body: JSON.stringify({ initData, ...(linkToken ? { linkToken } : {}) }),
              });
              const refreshed = await apiRequest<{ user: AuthUser | null; groups: GroupSummary[] }>('/api/auth/me');
              if (mounted) {
                setUser(refreshed.user);
                setGroups(refreshed.groups || []);
              }
            } catch {}
          }
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const loginEmail = useCallback(async (email: string, password: string, inviteCode?: string) => {
    const res = await apiRequest<{ user: AuthUser; groups: GroupSummary[]; joinedGroupSlug?: string | null }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, inviteCode }),
    });
    setUser(res.user);
    setGroups(res.groups || []);
    return { joinedGroupSlug: res.joinedGroupSlug, groups: res.groups || [] };
  }, []);

  const registerEmail = useCallback(
    async (email: string, password: string, nickname: string, inviteCode?: string) => {
      const res = await apiRequest<{ user: AuthUser; groups: GroupSummary[]; joinedGroupSlug?: string | null }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, nickname, inviteCode }),
      });
      setUser(res.user);
      setGroups(res.groups || []);
      return { joinedGroupSlug: res.joinedGroupSlug, groups: res.groups || [] };
    },
    []
  );

  const loginTelegramWidget = useCallback(async (payload: Record<string, unknown>, inviteCode?: string) => {
    const res = await apiRequest<{ groups: GroupSummary[]; joinedGroupSlug?: string | null }>('/api/auth/telegram/widget', {
      method: 'POST',
      body: JSON.stringify({ ...payload, inviteCode }),
    });
    const me = await refreshMe();
    return { joinedGroupSlug: res.joinedGroupSlug, groups: me.groups };
  }, [refreshMe]);

  const linkTelegramWidget = useCallback(async (payload: Record<string, unknown>) => {
    await apiRequest('/api/auth/telegram/link', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await refreshMe();
  }, [refreshMe]);

  const openTelegramMiniAppLink = useCallback(async () => {
    const res = await apiRequest<{ token: string; botUrl: string }>('/api/auth/telegram/link-token', {
      method: 'POST',
    });
    return res.botUrl;
  }, []);

  const unlinkTelegram = useCallback(async () => {
    await apiRequest('/api/auth/telegram/unlink', {
      method: 'POST',
    });
    await refreshMe();
  }, [refreshMe]);

  const unlinkGoogle = useCallback(async () => {
    await apiRequest('/api/auth/google/unlink', {
      method: 'POST',
    });
    await refreshMe();
  }, [refreshMe]);

  const updateCredentials = useCallback(
    async (payload: { email?: string; currentPassword?: string; newPassword?: string }) => {
      const res = await apiRequest<{ user: AuthUser }>('/api/auth/credentials', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setUser(res.user);
    },
    []
  );

  const listSessions = useCallback(async () => {
    const res = await apiRequest<{ sessions: UserSessionInfo[] }>('/api/auth/sessions');
    return res.sessions || [];
  }, []);

  const revokeSession = useCallback(async (sessionId: string) => {
    const res = await apiRequest<{ revokedCurrent: boolean }>(`/api/auth/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    });
    if (res.revokedCurrent) {
      setUser(null);
      setGroups([]);
    }
    return res;
  }, []);

  const revokeAllSessions = useCallback(async (includeCurrent = true) => {
    const res = await apiRequest<{ signedOutCurrent: boolean }>('/api/auth/sessions/revoke-all', {
      method: 'POST',
      body: JSON.stringify({ includeCurrent }),
    });
    if (res.signedOutCurrent) {
      setUser(null);
      setGroups([]);
    }
    return res;
  }, []);

  const deleteAccount = useCallback(async (confirmText: string) => {
    await apiRequest('/api/auth/me', {
      method: 'DELETE',
      body: JSON.stringify({ confirmText }),
    });
    setUser(null);
    setGroups([]);
  }, []);

  const sendTestTelegramNotification = useCallback(async () => {
    await apiRequest('/api/auth/telegram/test', {
      method: 'POST',
    });
  }, []);

  const logout = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
    setGroups([]);
  }, []);

  const updateProfile = useCallback(
    async (updates: {
      nickname?: string;
      avatarFrame?: string;
      stats?: Record<string, unknown>;
      telegramNotifications?: Partial<TelegramNotificationPrefs>;
    }) => {
      const res = await apiRequest<{ user: AuthUser; groups: GroupSummary[] }>('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      setUser(res.user);
      if (Array.isArray(res.groups)) setGroups(res.groups);
    },
    []
  );

  const trackPairClickStat = useCallback(async () => {
    try {
      const res = await apiRequest<{ stats: Record<string, unknown> }>('/api/auth/me/track-click', {
        method: 'POST',
      });
      setUser((prev) => (prev ? { ...prev, stats: res.stats } : prev));
    } catch {}
  }, []);

  const uploadAvatar = useCallback(async (imageDataUrl: string) => {
    const res = await apiRequest<{ avatarUrl: string }>('/api/auth/me/avatar', {
      method: 'POST',
      body: JSON.stringify({ image: imageDataUrl }),
    });
    setUser((prev) => (prev ? { ...prev, avatarUrl: res.avatarUrl } : prev));
    return res.avatarUrl;
  }, []);

  const clearAvatar = useCallback(async () => {
    await apiRequest('/api/auth/me/avatar', {
      method: 'POST',
      body: JSON.stringify({ clear: true }),
    });
    setUser((prev) => (prev ? { ...prev, avatarUrl: null } : prev));
  }, []);

  // Live active time tracker: counts ONLY while tab is visible (pauses immediately when minimized or switched)
  useEffect(() => {
    if (!user?.id) {
      unsyncedRef.current = 0;
      setUnsyncedSeconds(0);
      return;
    }

    const flushTime = async (useBeacon = false) => {
      const delta = unsyncedRef.current;
      if (delta <= 0) return;
      unsyncedRef.current = 0;
      setUnsyncedSeconds(0);

      if (useBeacon && navigator.sendBeacon) {
        try {
          const blob = new Blob([JSON.stringify({ deltaSeconds: delta })], {
            type: 'application/json',
          });
          navigator.sendBeacon('/api/auth/me/time', blob);
          return;
        } catch {}
      }

      try {
        const res = await apiRequest<{ stats: Record<string, unknown> }>('/api/auth/me/time', {
          method: 'POST',
          body: JSON.stringify({ deltaSeconds: delta }),
        });
        setUser((prev) => (prev ? { ...prev, stats: res.stats } : prev));
      } catch {}
    };

    const tick = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      unsyncedRef.current += 1;
      setUnsyncedSeconds(unsyncedRef.current);
      if (unsyncedRef.current >= 20) {
        void flushTime(false);
      }
    }, 1000);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void flushTime(true);
      }
    };
    const onPageHide = () => {
      void flushTime(true);
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      void flushTime(true);
    };
  }, [user?.id]);

  const liveTimeSpentSeconds = (user?.stats?.timeSpentSeconds || 0) + unsyncedSeconds;

  return (
    <AuthContext.Provider
      value={{
        user,
        groups,
        providers,
        isLoading,
        liveTimeSpentSeconds,
        refreshMe,
        loginEmail,
        registerEmail,
        loginTelegramWidget,
        linkTelegramWidget,
        openTelegramMiniAppLink,
        unlinkTelegram,
        unlinkGoogle,
        updateCredentials,
        listSessions,
        revokeSession,
        revokeAllSessions,
        deleteAccount,
        sendTestTelegramNotification,
        logout,
        updateProfile,
        trackPairClickStat,
        uploadAvatar,
        clearAvatar,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
