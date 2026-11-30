import { handle, json, getOwner, requireOwner } from '../../lib/core.js';

export const onRequestGet = handle(async ({ request, env }) => {
  await requireOwner(env, request);
  const o = await getOwner(env);
  return json({ username: o.username, phone: o.phone || '', resetReady: Boolean(env.FIREBASE_API_KEY && env.FIREBASE_PROJECT_ID) });
});
