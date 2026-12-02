import { handle, json, readJson, kv, cleanText, HttpError } from '../../lib/core.js';

// Public: the visitor's browser reports whether the quote email was sent.
// Only fills in the status once, and only for a request made in the last 10 minutes.
export const onRequestPost = handle(async ({ request, env }) => {
  const b = await readJson(request, 4096);
  if (typeof b.id !== 'string' || !/^[0-9a-f-]{36}$/.test(b.id)) throw new HttpError(400, 'Invalid request.');
  const list = (await kv(env).get('quotes', 'json')) || [];
  const q = list.find((x) => x.id === b.id);
  if (!q || q.mail || Date.now() - q.created > 10 * 60 * 1000) return json({ ok: true });
  q.mail = { ok: b.ok === true, message: cleanText(b.message, 200), at: Date.now() };
  await kv(env).put('quotes', JSON.stringify(list));
  return json({ ok: true });
});
