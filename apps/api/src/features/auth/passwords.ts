import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const marker = 'scrypt-v1';
const config = { N: 32768, r: 8, p: 3, maxmem: 40 * 1024 * 1024 };
const keyLength = 64;
const dummySalt = Buffer.alloc(16);
const dummyKey = Buffer.alloc(keyLength);

function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, keyLength, config, (error, key) => error ? reject(error) : resolve(key));
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await derive(password, salt);
  return [marker, salt.toString('hex'), hash.toString('hex')].join(':');
}

export async function verifyPassword(password: string, stored?: string) {
  const [version, salt, hash] = stored?.split(':') ?? [];
  const valid = version === marker && /^[a-f0-9]{32}$/.test(salt ?? '') && /^[a-f0-9]{128}$/.test(hash ?? '');
  const key = await derive(password, valid ? Buffer.from(salt, 'hex') : dummySalt);
  return timingSafeEqual(key, valid ? Buffer.from(hash, 'hex') : dummyKey) && valid;
}
