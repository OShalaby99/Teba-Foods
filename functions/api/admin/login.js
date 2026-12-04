import { handle, json, readJson, getUsers, saveUsers, findUser, checkPassword, createSession, limit, HttpError } from '../../../lib/core.js';

export const onRequestPost = handle(async ({ request, env }) => {
  await limit(env, request, 'login-v2', 8, 900); // bucket renamed to clear earlier lockouts
  const { username, password } = await readJson(request, 4096);
  const users = await getUsers(env);
  const user = findUser(users, username);
  if (!(await checkPassword(user, password))) throw new HttpError(401, 'Wrong username or password.');
  if (!(await env.TEBA.get('users'))) await saveUsers(env, users); // store the team list on first sign-in
  return json({ ok: true, username: user.username, role: user.role }, 200, { 'set-cookie': await createSession(env, user.username) });
});
