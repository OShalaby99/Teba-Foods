// Shared helpers for the TEBA owner area (Cloudflare Pages Functions).
// Storage: one Workers KV namespace bound as TEBA.

// Starting owner account. Only a salted PBKDF2 hash is stored, never the password itself.
// It is used until the owner changes the password, after which the KV copy takes over.
const SEED_OWNER = {
  username: 'Schibl',
  salt: 'rZN8IUMtMvsq4oECQNjePQ==',
  hash: 'YNhrvDegd3A0m/yDElW58w3R7r352M9n/HYIpi7m+/8=',
  iter: 100000,
  phone: '',
};

export const CATS = ['fruits', 'vegetables', 'pulp'];
const SESSION_TTL = 60 * 60 * 2; // a sign-in lasts at most 2 hours
const COOKIE = '__Host-teba';

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

export function fail(status, error) {
  return json({ error }, status);
}

export function kv(env) {
  if (!env.TEBA) throw new HttpError(503, 'Storage is not connected yet. Add the TEBA KV binding in Cloudflare.');
  return env.TEBA;
}

export class HttpError extends Error {
  constructor(status, msg) { super(msg); this.status = status; }
}

// Wraps a handler so thrown HttpErrors become JSON responses.
export function handle(fn) {
  return async (ctx) => {
    try {
      return await fn(ctx);
    } catch (e) {
      if (e instanceof HttpError) return fail(e.status, e.message);
      console.error(e);
      return fail(500, 'Something went wrong. Please try again.');
    }
  };
}

export async function readJson(request, limit = 8 * 1024 * 1024) {
  const type = request.headers.get('content-type') || '';
  if (!type.includes('application/json')) throw new HttpError(415, 'Expected JSON.');
  const len = Number(request.headers.get('content-length') || 0);
  if (len > limit) throw new HttpError(413, 'That upload is too large.');
  try { return await request.json(); } catch { throw new HttpError(400, 'Invalid request.'); }
}

const b64 = {
  enc: (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))),
  dec: (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
};
export { b64 };

export async function pbkdf2(password, saltB64, iter) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b64.dec(saltB64), iterations: iter }, key, 256);
  return b64.enc(bits);
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function getOwner(env) {
  const stored = await kv(env).get('owner', 'json');
  return stored || { ...SEED_OWNER };
}

export async function saveOwner(env, owner) {
  await kv(env).put('owner', JSON.stringify(owner));
}

export async function checkPassword(owner, password) {
  const h = await pbkdf2(password, owner.salt, owner.iter);
  return safeEqual(h, owner.hash);
}

export function validatePassword(pw) {
  if (typeof pw !== 'string' || pw.length < 8) throw new HttpError(400, 'The new password must be at least 8 characters.');
  if (pw.length > 200) throw new HttpError(400, 'That password is too long.');
}

export async function setPassword(env, owner, pw) {
  validatePassword(pw);
  const salt = b64.enc(crypto.getRandomValues(new Uint8Array(16)));
  owner.salt = salt;
  owner.iter = 100000;
  owner.hash = await pbkdf2(pw, salt, owner.iter);
  owner.changed = Date.now();
  await saveOwner(env, owner);
  await clearSessions(env);
}

function randomToken() {
  const a = crypto.getRandomValues(new Uint8Array(32));
  return [...a].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export async function createSession(env) {
  const token = randomToken();
  await kv(env).put('sess:' + token, '1', { expirationTtl: SESSION_TTL });
  // No Max-Age: the browser forgets the sign-in when it closes.
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict`;
}

function cookieToken(request) {
  const c = request.headers.get('cookie') || '';
  const m = c.match(new RegExp('(?:^|;\\s*)' + COOKIE + '=([a-f0-9]{64})'));
  return m ? m[1] : null;
}

export async function endSession(env, request) {
  const t = cookieToken(request);
  if (t) await kv(env).delete('sess:' + t);
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

async function clearSessions(env) {
  const list = await kv(env).list({ prefix: 'sess:' });
  await Promise.all(list.keys.map((k) => kv(env).delete(k.name)));
}

export async function requireOwner(env, request) {
  const t = cookieToken(request);
  if (!t || !(await kv(env).get('sess:' + t))) throw new HttpError(401, 'Please sign in.');
}

// Simple attempt limiter, keyed by visitor IP.
export async function limit(env, request, bucket, max, windowSec) {
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  const key = `rl:${bucket}:${ip}`;
  const n = Number((await kv(env).get(key)) || 0);
  if (n >= max) throw new HttpError(429, 'Too many attempts. Please wait a few minutes and try again.');
  await kv(env).put(key, String(n + 1), { expirationTtl: Math.max(60, windowSec) });
}

export function normalizePhone(p) {
  if (typeof p !== 'string') return '';
  const digits = p.replace(/[^\d+]/g, '');
  return /^\+\d{8,15}$/.test(digits) ? digits : '';
}

export async function getProducts(env) {
  return (await kv(env).get('products', 'json')) || [];
}

export async function saveProducts(env, list) {
  await kv(env).put('products', JSON.stringify(list));
}

export function cleanText(s, max = 80) {
  if (typeof s !== 'string') return '';
  return s.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
}
