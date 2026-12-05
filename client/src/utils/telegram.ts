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
    return (typeof window !== 'undefined' ? window.Telegram?.WebApp?.initData : '') || '';
  } catch {
    return '';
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
