import { handle, json, readJson, kv, limit, cleanText, HttpError } from '../../lib/core.js';

// Public: a visitor's quote request. Saved so the owner can see it in /admin/.
export const onRequestPost = handle(async ({ request, env }) => {
  await limit(env, request, 'quote', 5, 3600);
  const b = await readJson(request, 16 * 1024);
  const q = {
    id: crypto.randomUUID(),
    created: Date.now(),
    name: cleanText(b.name, 100),
    company: cleanText(b.company, 120),
    phone: cleanText(b.phone, 30),
    email: cleanText(b.email, 150),
    interest: Array.isArray(b.interest) ? b.interest.map((x) => cleanText(x, 30)).filter(Boolean).slice(0, 6) : [],
    message: typeof b.message === 'string' ? b.message.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, 3000) : '',
    lang: ['en', 'it', 'ar'].includes(b.lang) ? b.lang : 'en',
  };
  if (q.name.length < 2 || !q.message) throw new HttpError(400, 'Please fill in your name and your request.');
  if (!/^\+?[\d\s()-]{7,20}$/.test(q.phone)) throw new HttpError(400, 'Please enter a valid phone number.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(q.email)) throw new HttpError(400, 'Please enter a valid email address.');
  const list = (await kv(env).get('quotes', 'json')) || [];
  list.unshift(q);
  await kv(env).put('quotes', JSON.stringify(list.slice(0, 500)));
  return json({ ok: true, id: q.id }, 201);
});
