import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from './config.js';

const SCOPE_REGEX = /^(avatars|[0-9a-f-]{36})$/i;
const FILENAME_REGEX = /^[a-z0-9_-]+(?:\.[a-z0-9]{1,12})?$/i;
const INLINE_IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);

export function isInlineImageExtension(filename: string): boolean {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  return INLINE_IMAGE_EXTS.has(ext);
}

export function extractSafeFileExtension(originalName: string): string {
  const base = path.basename(originalName || '');
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx <= 0) return '';
  const rawExt = base.slice(dotIdx + 1).toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!rawExt || rawExt.length > 12) return '';
  return `.${rawExt}`;
}

export async function saveUploadedFileBuffer(
  scope: string,
  buffer: Buffer,
  originalName: string,
  maxBytes = 10 * 1024 * 1024
): Promise<string> {
  if (!SCOPE_REGEX.test(scope)) {
    throw new Error('Invalid upload scope');
  }
  if (!buffer || buffer.length === 0) {
    throw new Error('Порожній файл не можна завантажити');
  }
  if (buffer.length > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    throw new Error(`Розмір файлу перевищує ліміт ${maxMb} МБ`);
  }

  const ext = extractSafeFileExtension(originalName);
  const dir = path.join(config.uploadDir, scope);
  await fs.mkdir(dir, { recursive: true });

  const filename = `${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
  const fullPath = path.join(dir, filename);
  await fs.writeFile(fullPath, buffer);

  return `/api/uploads/${scope}/${filename}`;
}

export async function saveBase64Image(
  scope: string,
  dataUrl: string,
  maxBytes = 2.5 * 1024 * 1024
): Promise<string> {
  if (!SCOPE_REGEX.test(scope)) {
    throw new Error('Invalid upload scope');
  }

  let ext = '';
  let b64 = '';
  if (dataUrl.startsWith('data:image/jpeg;base64,')) {
    ext = 'jpg';
    b64 = dataUrl.slice('data:image/jpeg;base64,'.length);
  } else if (dataUrl.startsWith('data:image/png;base64,')) {
    ext = 'png';
    b64 = dataUrl.slice('data:image/png;base64,'.length);
  } else if (dataUrl.startsWith('data:image/webp;base64,')) {
    ext = 'webp';
    b64 = dataUrl.slice('data:image/webp;base64,'.length);
  } else {
    throw new Error('Дозволені лише формати JPEG, PNG та WebP');
  }

  const buffer = Buffer.from(b64, 'base64');
  if (buffer.length === 0 || buffer.length > maxBytes) {
    throw new Error(`Розмір зображення має бути до ${Math.round(maxBytes / (1024 * 1024) * 10) / 10} МБ`);
  }

  const dir = path.join(config.uploadDir, scope);
  await fs.mkdir(dir, { recursive: true });

  const filename = `${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
  const fullPath = path.join(dir, filename);
  await fs.writeFile(fullPath, buffer);

  return `/api/uploads/${scope}/${filename}`;
}

export async function deleteUploadedUrl(url: string | null | undefined): Promise<void> {
  if (!url || !url.startsWith('/api/uploads/')) return;
  const rel = url.slice('/api/uploads/'.length);
  const parts = rel.split('/');
  if (parts.length !== 2) return;
  const [scope, filename] = parts;
  if (!SCOPE_REGEX.test(scope) || !FILENAME_REGEX.test(filename)) return;

  const fullPath = path.join(config.uploadDir, scope, filename);
  await fs.unlink(fullPath).catch(() => {});
}

export function resolveSafeUploadPath(scope: string, filename: string): string | null {
  if (!SCOPE_REGEX.test(scope) || !FILENAME_REGEX.test(filename)) {
    return null;
  }
  return path.join(config.uploadDir, scope, filename);
}

export async function saveRemoteAvatar(remoteUrl: string | null | undefined): Promise<string | null> {
  if (!remoteUrl || !/^https:\/\//i.test(remoteUrl)) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(remoteUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; UniHub-v2/2.0)',
        Referer: 'https://oauth.telegram.org/',
      },
    });
    clearTimeout(timer);
    if (!res.ok) return null;

    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('gif')) return null;

    let ext = 'jpg';
    if (ct.includes('png')) ext = 'png';
    else if (ct.includes('webp')) ext = 'webp';
    else if (!ct.includes('jpeg') && !ct.includes('jpg') && !ct.includes('image/')) {
      return null;
    }

    const arrayBuf = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    // Reject 1x1 transparent placeholder GIFs / broken stubs
    if (buffer.length < 256 || buffer.length > 1.5 * 1024 * 1024) {
      return null;
    }

    const dir = path.join(config.uploadDir, 'avatars');
    await fs.mkdir(dir, { recursive: true });
    const filename = `${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
    await fs.writeFile(path.join(dir, filename), buffer);
    return `/api/uploads/avatars/${filename}`;
  } catch {
    return null;
  }
}

export async function saveTelegramBotProfileAvatar(
  tgUserId: string,
  botToken: string
): Promise<string | null> {
  if (!tgUserId || !botToken) return null;
  try {
    const photosRes = await fetch(
      `https://api.telegram.org/bot${botToken}/getUserProfilePhotos?user_id=${encodeURIComponent(tgUserId)}&limit=1`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (!photosRes.ok) return null;
    const photosJson = (await photosRes.json()) as {
      ok?: boolean;
      result?: { total_count?: number; photos?: Array<Array<{ file_id: string }>> };
    };
    const firstPhotoSizes = photosJson.result?.photos?.[0];
    if (!firstPhotoSizes || firstPhotoSizes.length === 0) return null;

    const bestSize = firstPhotoSizes[firstPhotoSizes.length - 1];
    const fileRes = await fetch(
      `https://api.telegram.org/bot${botToken}/getFile?file_id=${encodeURIComponent(bestSize.file_id)}`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (!fileRes.ok) return null;
    const fileJson = (await fileRes.json()) as { ok?: boolean; result?: { file_path?: string } };
    const filePath = fileJson.result?.file_path;
    if (!filePath) return null;

    return await saveRemoteAvatar(`https://api.telegram.org/file/bot${botToken}/${filePath}`);
  } catch {
    return null;
  }
}
