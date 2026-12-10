// Shared helpers for the TEBA owner area (Cloudflare Pages Functions).
// Storage: one Workers KV namespace bound as TEBA.
// Everything under /admin and /api/admin is also meant to sit behind Cloudflare Access.
import { BUILTIN } from './builtin.js';

// Starting owner account, used only until the team list exists in storage.
// Only a salted PBKDF2 hash is kept, never the password itself.
const SEED_OWNER = {
  username: 'Schibl',
  role: 'owner',
  salt: 'rZN8IUMtMvsq4oECQNjePQ==',
  hash: 'YNhrvDegd3A0m/yDElW58w3R7r352M9n/HYIpi7m+/8=',
  iter: 100000,
};

// Site Admin account (the agency). Ranks above the owner: the owner cannot remove it or change its password.
const SEED_ADMIN = {
  username: 'Admin',
  role: 'admin',
  salt: 'uyIsbRsU5swa6vG8NVXtSg==',
  hash: 'fP0Z6qaLsQOEwWbutaCNSSsbx6XhtAVfi/lE4kukyt0=',
  iter: 100000,
};

// Higher number = more rights: Site Admin > Owner > Moderator.
export const RANK = { moderator: 1, owner: 2, admin: 3 };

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

export class HttpError extends Error {
  constructor(status, msg) { super(msg); this.status = status; }
}

export function kv(env) {
  if (!env.TEBA) throw new HttpError(503, 'Storage is not connected yet. Add the TEBA KV binding in Cloudflare.');
  return env.TEBA;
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

export const b64 = {
  enc: (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))),
  dec: (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
};

async function pbkdf2(password, saltB64, iter) {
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

// ---------- team accounts ----------

export async function getUsers(env) {
  let list = await kv(env).get('users', 'json');
  let changed = false;
  if (!Array.isArray(list) || !list.length) {
    // First run: start from the owner account saved by the earlier version, or the seed.
    const old = await kv(env).get('owner', 'json');
    const owner = old ? { username: old.username, role: 'owner', salt: old.salt, hash: old.hash, iter: old.iter } : { ...SEED_OWNER };
    owner.created = Date.now();
    list = [owner];
    changed = true;
  }
  if (!list.some((u) => u.role === 'admin')) {
    list.unshift({ ...SEED_ADMIN, created: Date.now() });
    changed = true;
  }
  if (changed) await saveUsers(env, list);
  return list;
}

export async function saveUsers(env, list) {
  await kv(env).put('users', JSON.stringify(list));
}

export const findUser = (list, name) =>
  list.find((u) => u.username.toLowerCase() === String(name || '').trim().toLowerCase());

export const publicUser = (u) => ({ username: u.username, role: u.role, created: u.created || null, changed: u.changed || null });

export async function checkPassword(user, password) {
  if (!user || typeof password !== 'string') return false;
  return safeEqual(await pbkdf2(password, user.salt, user.iter), user.hash);
}

export function validatePassword(pw) {
  if (typeof pw !== 'string' || pw.length < 8) throw new HttpError(400, 'The password must be at least 8 characters.');
  if (pw.length > 200) throw new HttpError(400, 'That password is too long.');
}

export function validateUsername(name) {
  const n = typeof name === 'string' ? name.trim() : '';
  if (!/^[A-Za-z0-9._-]{3,30}$/.test(n)) throw new HttpError(400, 'Usernames are 3–30 letters, numbers, dots, dashes or underscores.');
  return n;
}

export async function hashInto(user, pw) {
  validatePassword(pw);
  user.salt = b64.enc(crypto.getRandomValues(new Uint8Array(16)));
  user.iter = 100000;
  user.hash = await pbkdf2(pw, user.salt, user.iter);
  user.changed = Date.now();
}

// ---------- sessions ----------

function randomToken() {
  const a = crypto.getRandomValues(new Uint8Array(32));
  return [...a].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export async function createSession(env, username) {
  const token = randomToken();
  await kv(env).put('sess:' + token, JSON.stringify({ u: username }), { expirationTtl: SESSION_TTL });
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

// Signs out every session belonging to one person (after a password change or removal).
export async function endSessionsFor(env, username) {
  const list = await kv(env).list({ prefix: 'sess:' });
  await Promise.all(list.keys.map(async (k) => {
    const s = await kv(env).get(k.name, 'json').catch(() => null);
    if (!s || !s.u || s.u.toLowerCase() === username.toLowerCase()) await kv(env).delete(k.name);
  }));
}

// Returns the signed-in team member, or throws 401/403.
export async function requireUser(env, request, role) {
  const t = cookieToken(request);
  const s = t ? await kv(env).get('sess:' + t, 'json').catch(() => null) : null;
  if (!s || !s.u) throw new HttpError(401, 'Please sign in.');
  const user = findUser(await getUsers(env), s.u);
  if (!user) throw new HttpError(401, 'Please sign in.');
  if (role && (RANK[user.role] || 0) < (RANK[role] || 99)) throw new HttpError(403, 'Only the owner can do that.');
  return user;
}

// Simple attempt limiter, keyed by visitor IP.
export async function limit(env, request, bucket, max, windowSec) {
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  const key = `rl:${bucket}:${ip}`;
  const n = Number((await kv(env).get(key)) || 0);
  if (n >= max) throw new HttpError(429, 'Too many attempts. Please wait a few minutes and try again.');
  await kv(env).put(key, String(n + 1), { expirationTtl: Math.max(60, windowSec) });
}

// ---------- products ----------

// All products on the website. The first time this runs it adds the original catalogue
// products (shown as added by "Site Admin") and marks the owner's early products.
export async function getProducts(env) {
  let list = (await kv(env).get('products', 'json')) || [];
  if (!(await kv(env).get('seed:v1'))) {
    const have = new Set(list.map((p) => p.id));
    const owner = (await getUsers(env)).find((u) => u.role === 'owner');
    for (const p of list) {
      if (!p.by && /broccoli|green\s*beans?|cauliflower/i.test(p.name_en || '')) p.by = owner ? owner.username : 'Owner';
    }
    const seeded = BUILTIN.filter((b) => !have.has(b.id))
      .map((b, i) => ({ ...b, status: 'available', created: null, builtin: true, order: i }));
    list = [...seeded, ...list];
    await saveProducts(env, list);
    await kv(env).put('seed:v1', '1');
  }
  if (!(await kv(env).get('seed:v2'))) {
    // Dec 2026: Whole Peeled Mango is kept in the Back Office but taken off the website.
    for (const p of list) if (p.id === 'b-peeledmango') p.visible = false;
    await saveProducts(env, list);
    await kv(env).put('seed:v2', '1');
  }
  if (!(await kv(env).get('seed:v3'))) {
    // Dec 2026: TEBA does not sell whole (unpeeled) mango; kept in the Back Office, hidden from the website.
    for (const p of list) if (p.id === 'b-wholemango') p.visible = false;
    await saveProducts(env, list);
    await kv(env).put('seed:v3', '1');
  }
  return list;
}

export async function saveProducts(env, list) {
  await kv(env).put('products', JSON.stringify(list));
}

export function cleanText(s, max = 80) {
  if (typeof s !== 'string') return '';
  return s.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
}

// ---------- images (product photos, certificates, client logos) ----------

function sniffImage(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45) return 'image/webp';
  return null;
}

// Saves a data: URL image under img:<id> (served by /api/img/<id>). Returns true when saved.
export async function storeImage(env, id, dataUrl, { required = true, maxBytes = 4 * 1024 * 1024 } = {}) {
  if (!dataUrl) { if (required) throw new HttpError(400, 'Add a photo (JPG, PNG or WebP).'); return false; }
  const m = typeof dataUrl === 'string' && dataUrl.match(/^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) throw new HttpError(400, 'Add a photo (JPG, PNG or WebP).');
  const bytes = b64.dec(m[1]);
  if (bytes.length > maxBytes) throw new HttpError(413, 'That photo is too large.');
  const type = sniffImage(bytes);
  if (!type) throw new HttpError(400, 'That file is not a supported photo.');
  await kv(env).put('img:' + id, bytes, { metadata: { type } });
  return true;
}

// ---------- simple lists (certificates, clients) ----------

export async function getList(env, key) {
  return (await kv(env).get(key, 'json')) || [];
}

export async function saveList(env, key, list) {
  await kv(env).put(key, JSON.stringify(list));
}

export function cleanDate(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}

export function cleanUrl(s) {
  if (typeof s !== 'string' || !s.trim()) return '';
  try {
    const u = new URL(s.trim().match(/^https?:\/\//i) ? s.trim() : 'https://' + s.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href.slice(0, 300) : '';
  } catch { return ''; }
}
