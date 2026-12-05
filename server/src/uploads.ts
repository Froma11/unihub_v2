import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from './config.js';

const SCOPE_REGEX = /^(avatars|[0-9a-f-]{36})$/i;
const FILENAME_REGEX = /^[a-z0-9_-]+\.(jpg|png|webp)$/i;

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
