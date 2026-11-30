import { handle, json, readJson, getOwner, checkPassword, createSession, limit, HttpError } from '../../lib/core.js';

export const onRequestPost = handle(async ({ request, env }) => {
  await limit(env, request, 'login', 8, 900);
  const { username, password } = await readJson(request, 4096);
  const owner = await getOwner(env);
  const okUser = typeof username === 'string' && username.trim().toLowerCase() === owner.username.toLowerCase();
  const okPass = typeof password === 'string' && (await checkPassword(owner, password));
  if (!okUser || !okPass) throw new HttpError(401, 'Wrong username or password.');
  return json({ ok: true, username: owner.username }, 200, { 'set-cookie': await createSession(env) });
});
