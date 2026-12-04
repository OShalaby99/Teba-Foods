import { handle, json, readJson, requireUser, getUsers, saveUsers, findUser, checkPassword, hashInto, endSessionsFor, createSession, HttpError } from '../../../../lib/core.js';

// Any team member: change your own password.
export const onRequestPost = handle(async ({ request, env }) => {
  const me = await requireUser(env, request);
  const { current, next } = await readJson(request, 4096);
  const users = await getUsers(env);
  const u = findUser(users, me.username);
  if (!(await checkPassword(u, current))) throw new HttpError(400, 'Your current password is not correct.');
  await hashInto(u, next);
  await saveUsers(env, users);
  await endSessionsFor(env, u.username);
  return json({ ok: true }, 200, { 'set-cookie': await createSession(env, u.username) });
});
