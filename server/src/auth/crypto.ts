import crypto from 'node:crypto';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 64;

export function hashPassword(plain: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(
      plain,
      salt,
      KEY_LEN,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P },
      (err, derivedKey) => {
        if (err) return reject(err);
        resolve(`scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derivedKey.toString('hex')}`);
      }
    );
  });
}

export function verifyPassword(plain: string, storedHash: string | null | undefined): Promise<boolean> {
  return new Promise((resolve) => {
    if (!plain || !storedHash || !storedHash.startsWith('scrypt$')) {
      return resolve(false);
    }
    const parts = storedHash.split('$');
    if (parts.length !== 6) return resolve(false);

    const N = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const salt = parts[4];
    const expectedHex = parts[5];

    if (!N || !r || !p || !salt || !expectedHex) return resolve(false);

    crypto.scrypt(plain, salt, KEY_LEN, { N, r, p }, (err, derivedKey) => {
      if (err) return resolve(false);
      try {
        const expectedBuf = Buffer.from(expectedHex, 'hex');
        if (expectedBuf.length !== derivedKey.length) return resolve(false);
        resolve(crypto.timingSafeEqual(derivedKey, expectedBuf));
      } catch {
        resolve(false);
      }
    });
  });
}

export function generateToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

const INVITE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

export function generateInviteCode(length = 8): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
  }
  return out;
}

const CYRILLIC_MAP: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ye', ж: 'zh',
  з: 'z', и: 'y', і: 'i', ї: 'yi', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n',
  о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts',
  ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'yu', я: 'ya', э: 'e', ы: 'y', ъ: '',
};

export function slugifyGroupName(name: string): string {
  const lower = name.trim().toLowerCase();
  let translit = '';
  for (const ch of lower) {
    if (CYRILLIC_MAP[ch] !== undefined) {
      translit += CYRILLIC_MAP[ch];
    } else {
      translit += ch;
    }
  }
  const clean = translit
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return clean || 'group';
}
