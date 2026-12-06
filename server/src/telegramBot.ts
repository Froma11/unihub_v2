import { config, hasTelegramAuth, isHttpsApp } from './config.js';
import { query } from './db.js';

interface TgUpdate {
  update_id: number;
  message?: {
    message_id: number;
    from?: {
      id: number;
      username?: string;
      first_name?: string;
    };
    chat?: {
      id: number;
      type: string;
    };
    text?: string;
  };
}

async function callBotApi<T = unknown>(
  method: string,
  payload?: Record<string, unknown>,
  signal?: AbortSignal,
  timeoutMs = 8000
): Promise<{ ok: boolean; status: number; result?: T; description?: string }> {
  const res = await fetch(`https://api.telegram.org/bot${config.telegramBotToken}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {}),
    signal: signal ?? AbortSignal.timeout(timeoutMs),
  });
  const json = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    result?: T;
    description?: string;
  };
  return {
    ok: Boolean(res.ok && json.ok),
    status: res.status,
    result: json.result,
    description: json.description,
  };
}

async function handleStartCommand(
  chatId: number,
  fromId: number | undefined,
  text: string
): Promise<void> {
  const arg = text.replace(/^\/start(@\w+)?\s*/i, '').trim();
  const linkToken = arg.startsWith('link_') ? arg.slice('link_'.length).trim() : '';
  const inviteCode = arg.startsWith('join_') ? arg.slice('join_'.length).trim() : '';

  let webAppUrl = config.appUrl;
  if (linkToken) {
    webAppUrl = `${config.appUrl}/?tgLink=${encodeURIComponent(linkToken)}`;
  } else if (inviteCode) {
    webAppUrl = `${config.appUrl}/join/${encodeURIComponent(inviteCode)}`;
  }

  let alreadyLinkedText = '';
  if (fromId) {
    const existing = await query<{ nickname: string }>(
      'SELECT nickname FROM users WHERE telegram_id = $1 LIMIT 1',
      [String(fromId)]
    ).catch(() => ({ rows: [] as Array<{ nickname: string }> }));
    if (existing.rows[0]) {
      alreadyLinkedText = `\n\n✅ Ваш Telegram вже підключено до профілю <b>${existing.rows[0].nickname
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')}</b>.`;
    }
  }

  const messageText = linkToken
    ? [
        `🔗 <b>Привʼязка Telegram до UniHub 2.0</b>`,
        ``,
        `Натисніть кнопку нижче — відкриється Mini App, і ваш Telegram автоматично привʼяжеться до профілю.`,
      ].join('\n')
    : [
        `🎓 <b>Вітаємо в UniHub 2.0!</b>`,
        ``,
        `Натисніть кнопку нижче, щоб відкрити простір вашої групи прямо у Telegram. Ваш Telegram-акаунт підвʼяжеться автоматично, і ви зможете отримувати нагадування до початку пар.${alreadyLinkedText}`,
      ].join('\n');

  const buttonText = linkToken ? '🔗 Привʼязати та відкрити UniHub' : '🚀 Відкрити UniHub 2.0';

  const replyMarkup = isHttpsApp
    ? {
        inline_keyboard: [[{ text: buttonText, web_app: { url: webAppUrl } }]],
      }
    : {
        inline_keyboard: [[{ text: buttonText, url: webAppUrl }]],
      };

  await callBotApi('sendMessage', {
    chat_id: chatId,
    text: messageText,
    parse_mode: 'HTML',
    reply_markup: replyMarkup,
  }).catch(() => {});
}

export function startTelegramBotIntegration(): () => void {
  if (!hasTelegramAuth) return () => {};

  const abortController = new AbortController();
  let stopped = false;

  (async () => {
    try {
      if (isHttpsApp) {
        await callBotApi('setChatMenuButton', {
          menu_button: {
            type: 'web_app',
            text: 'UniHub 2.0',
            web_app: { url: config.appUrl },
          },
        }).catch(() => {});
      }

      await callBotApi('setMyCommands', {
        commands: [{ command: 'start', description: 'Відкрити UniHub 2.0 (Mini App)' }],
      }).catch(() => {});

      const webhookInfo = await callBotApi<{ url?: string }>('getWebhookInfo');
      if (webhookInfo.ok && webhookInfo.result?.url) {
        // Webhook is already configured elsewhere; do not run conflicting getUpdates polling
        return;
      }

      let offset = 0;
      while (!stopped && !abortController.signal.aborted) {
        try {
          const poll = await callBotApi<TgUpdate[]>(
            'getUpdates',
            {
              offset,
              timeout: 25,
              allowed_updates: ['message'],
            },
            abortController.signal,
            35_000
          );

          if (poll.status === 409) {
            // Another instance is polling getUpdates; stop gracefully without spamming
            break;
          }

          if (poll.ok && Array.isArray(poll.result)) {
            for (const upd of poll.result) {
              offset = Math.max(offset, upd.update_id + 1);
              const msg = upd.message;
              if (msg?.chat?.id && msg.chat.type === 'private' && msg.text && /^\/start\b/i.test(msg.text.trim())) {
                await handleStartCommand(msg.chat.id, msg.from?.id, msg.text.trim());
              }
            }
          } else if (!stopped) {
            await new Promise((r) => setTimeout(r, 3000));
          }
        } catch (err) {
          if (stopped || abortController.signal.aborted) break;
          await new Promise((r) => setTimeout(r, 3000));
          if (err instanceof Error && err.name === 'AbortError') break;
        }
      }
    } catch {}
  })();

  return () => {
    stopped = true;
    abortController.abort();
  };
}
