import { handle, json, kv, requireOwner } from '../../../lib/core.js';

export const onRequestGet = handle(async ({ request, env }) => {
  await requireOwner(env, request);
  return json({ items: (await kv(env).get('quotes', 'json')) || [] });
});
