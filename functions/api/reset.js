import { handle, json, readJson, getOwner, setPassword, limit, normalizePhone, HttpError, b64 } from '../../lib/core.js';

// Password reset: the browser proves it controls the owner's phone with a Firebase
// SMS code, then sends the Firebase ID token here. We check Google's signature and
// that the verified number is the owner's saved number before changing the password.

const JWKS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const b64url = (s) => b64.dec(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));

async function verifyFirebaseToken(token, projectId) {
  const parts = typeof token === 'string' ? token.split('.') : [];
  if (parts.length !== 3) throw new HttpError(400, 'Verification failed. Please request a new code.');
  const dec = (x) => JSON.parse(new TextDecoder().decode(b64url(x)));
  const header = dec(parts[0]);
  const claims = dec(parts[1]);
  if (header.alg !== 'RS256') throw new HttpError(400, 'Verification failed.');
  const keys = await (await fetch(JWKS, { cf: { cacheTtl: 3600 } })).json();
  const jwk = (keys.keys || []).find((k) => k.kid === header.kid);
  if (!jwk) throw new HttpError(400, 'Verification failed. Please request a new code.');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
  const now = Math.floor(Date.now() / 1000);
  if (!ok || claims.aud !== projectId || claims.iss !== 'https://securetoken.google.com/' + projectId ||
      !(claims.exp > now) || !(claims.iat <= now + 60) || !(claims.auth_time > now - 900)) {
    throw new HttpError(400, 'Verification failed or expired. Please request a new code.');
  }
  return claims;
}

export const onRequestPost = handle(async ({ request, env }) => {
  if (!env.FIREBASE_PROJECT_ID) throw new HttpError(503, 'Password reset by phone is not set up yet.');
  await limit(env, request, 'reset', 6, 3600);
  const { idToken, newPassword } = await readJson(request, 8192);
  const claims = await verifyFirebaseToken(idToken, env.FIREBASE_PROJECT_ID);
  const owner = await getOwner(env);
  const saved = normalizePhone(owner.phone || '');
  if (!saved || normalizePhone(claims.phone_number || '') !== saved) {
    throw new HttpError(403, 'That phone number is not the one saved for the owner account.');
  }
  await setPassword(env, owner, newPassword);
  return json({ ok: true, username: owner.username });
});
