import { handle, json, endSession } from '../../lib/core.js';

export const onRequestPost = handle(async ({ request, env }) => {
  return json({ ok: true }, 200, { 'set-cookie': await endSession(env, request) });
});
