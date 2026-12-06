declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready: () => void;
        expand: () => void;
        close: () => void;
        openTelegramLink: (url: string) => void;
        openLink: (url: string, options?: { try_instant_view?: boolean }) => void;
        initData?: string;
        initDataUnsafe?: Record<string, unknown>;
        colorScheme?: 'light' | 'dark';
        themeParams?: Record<string, string>;
        isExpanded?: boolean;
        viewportHeight?: number;
      };
      Login?: {
        auth: (
          options: { bot_id: string | number; request_access?: string; lang?: string },
          callback: (user: Record<string, unknown> | false) => void
        ) => void;
      };
    };
  }
}

export function loadTelegramWidgetScript(): Promise<void> {
  if (typeof window !== 'undefined' && window.Telegram?.Login?.auth) {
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

export function extractTelegramHashResult(): Record<string, unknown> | null {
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

export async function triggerTelegramLoginAuth(
  botId: string | number,
  onSuccess: (authData: Record<string, unknown>) => Promise<void> | void,
  onFinish?: () => void
): Promise<void> {
  try {
    await loadTelegramWidgetScript();
    if (!window.Telegram?.Login?.auth) {
      throw new Error('Telegram SDK недоступний');
    }
    window.Telegram.Login.auth(
      { bot_id: Number(botId), request_access: 'write' },
      (authData) => {
        if (!authData) {
          onFinish?.();
          return;
        }
        Promise.resolve(onSuccess(authData)).finally(() => onFinish?.());
      }
    );
  } catch {
    const url = `https://oauth.telegram.org/auth?bot_id=${encodeURIComponent(
      String(botId)
    )}&origin=${encodeURIComponent(window.location.origin)}&request_access=write&return_to=${encodeURIComponent(
      window.location.href
    )}`;
    window.location.href = url;
  }
}

export function initTelegramMiniApp() {
  try {
    const tg = typeof window !== 'undefined' ? window.Telegram?.WebApp : undefined;
    if (tg) {
      if (typeof tg.ready === 'function') tg.ready();
      if (typeof tg.expand === 'function') tg.expand();
    }
  } catch {}
}

export function getTelegramInitData(): string {
  try {
    const direct = (typeof window !== 'undefined' ? window.Telegram?.WebApp?.initData : '') || '';
    if (direct) return direct;
    if (typeof window !== 'undefined' && window.location.hash) {
      const match = window.location.hash.match(/[#?&]tgWebAppData=([^&]+)/);
      if (match?.[1]) {
        return decodeURIComponent(match[1]);
      }
    }
    return '';
  } catch {
    return '';
  }
}

export function isTelegramMiniApp(): boolean {
  try {
    if (getTelegramInitData()) return true;
    const platform = typeof window !== 'undefined' ? (window.Telegram?.WebApp as { platform?: string } | undefined)?.platform : '';
    return Boolean(platform && platform !== 'unknown');
  } catch {
    return false;
  }
}

export function extractTelegramLinkToken(): string | null {
  try {
    if (typeof window === 'undefined') return null;
    const url = new URL(window.location.href);
    const paramToken = url.searchParams.get('tgLink');
    if (paramToken) {
      url.searchParams.delete('tgLink');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      return paramToken.trim() || null;
    }
    const startParam = String(window.Telegram?.WebApp?.initDataUnsafe?.start_param || '').trim();
    if (startParam.startsWith('link_')) {
      return startParam.slice('link_'.length).trim() || null;
    }
    return null;
  } catch {
    return null;
  }
}

export function openTelegramChat(rawUsernameOrUrl?: string | null, prefillText?: string) {
  if (!rawUsernameOrUrl) return;

  let username = rawUsernameOrUrl.trim();
  username = username
    .replace(/^https?:\/\/t\.me\//i, '')
    .replace(/^@+/, '')
    .split('?')[0]
    .split('/')[0];

  if (!username) return;

  const encodedText = prefillText ? encodeURIComponent(prefillText) : '';
  const webUrl = encodedText ? `https://t.me/${username}?text=${encodedText}` : `https://t.me/${username}`;
  const deepLink = `tg://resolve?domain=${username}${encodedText ? `&text=${encodedText}` : ''}`;

  const tgWebApp = typeof window !== 'undefined' ? window.Telegram?.WebApp : undefined;
  if (tgWebApp && typeof tgWebApp.openTelegramLink === 'function') {
    try {
      tgWebApp.openTelegramLink(webUrl);
      return;
    } catch {}
  }

  if (typeof navigator !== 'undefined' && /Telegram/i.test(navigator.userAgent)) {
    try {
      window.location.href = deepLink;
      return;
    } catch {}
  }

  if (typeof window !== 'undefined') {
    window.open(webUrl, '_blank', 'noopener,noreferrer');
  }
}
