import { handle, json, kv, requireUser, HttpError } from '../../../../lib/core.js';

export const onRequestDelete = handle(async ({ request, env, params }) => {
  await requireUser(env, request);
  const list = (await kv(env).get('quotes', 'json')) || [];
  const next = list.filter((q) => q.id !== params.id);
  if (next.length === list.length) throw new HttpError(404, 'That request no longer exists.');
  await kv(env).put('quotes', JSON.stringify(next));
  return json({ ok: true });
});
