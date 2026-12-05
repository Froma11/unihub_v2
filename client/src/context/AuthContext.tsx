import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { AuthProviders, AuthUser, GroupSummary } from '../types';
import { apiRequest } from '../api/client';
import { getTelegramInitData } from '../utils/telegram';

interface AuthContextValue {
  user: AuthUser | null;
  groups: GroupSummary[];
  providers: AuthProviders;
  isLoading: boolean;
  refreshMe: () => Promise<{ user: AuthUser | null; groups: GroupSummary[] }>;
  loginEmail: (email: string, password: string, inviteCode?: string) => Promise<{ joinedGroupSlug?: string | null; groups: GroupSummary[] }>;
  registerEmail: (email: string, password: string, nickname: string, inviteCode?: string) => Promise<{ joinedGroupSlug?: string | null; groups: GroupSummary[] }>;
  loginTelegramWidget: (payload: Record<string, unknown>, inviteCode?: string) => Promise<{ joinedGroupSlug?: string | null; groups: GroupSummary[] }>;
  logout: () => Promise<void>;
  updateProfile: (updates: { nickname?: string; avatarFrame?: string; stats?: Record<string, unknown> }) => Promise<void>;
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

        if (me.user) {
          setUser(me.user);
          setGroups(me.groups || []);
        } else {
          // Seamless Telegram Mini App auto-login if initData is available and Telegram auth is enabled
          const initData = getTelegramInitData();
          if (initData && prov.telegram) {
            try {
              await apiRequest('/api/auth/telegram/webapp', {
                method: 'POST',
                body: JSON.stringify({ initData }),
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

  const logout = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
    setGroups([]);
  }, []);

  const updateProfile = useCallback(
    async (updates: { nickname?: string; avatarFrame?: string; stats?: Record<string, unknown> }) => {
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

  return (
    <AuthContext.Provider
      value={{
        user,
        groups,
        providers,
        isLoading,
        refreshMe,
        loginEmail,
        registerEmail,
        loginTelegramWidget,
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
