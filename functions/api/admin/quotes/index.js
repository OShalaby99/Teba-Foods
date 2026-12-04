import { handle, json, kv, requireUser } from '../../../../lib/core.js';

export const onRequestGet = handle(async ({ request, env }) => {
  await requireUser(env, request);
  return json({ items: (await kv(env).get('quotes', 'json')) || [] });
});
