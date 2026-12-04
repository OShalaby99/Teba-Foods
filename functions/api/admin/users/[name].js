import { handle, json, readJson, requireUser, getUsers, saveUsers, findUser, hashInto, endSessionsFor, RANK, HttpError } from '../../../../lib/core.js';

// Owner or Site Admin. You can only manage accounts below your own level:
// Site Admin > Owner > Moderator. Nobody can change their own account here (use "Your password").
async function target(env, request, params) {
  const me = await requireUser(env, request, 'owner');
  const users = await getUsers(env);
  const u = findUser(users, params.name);
  if (!u) throw new HttpError(404, 'That account no longer exists.');
  if (u.username === me.username) throw new HttpError(400, 'Change your own password from "Your password" instead.');
  if ((RANK[me.role] || 0) <= (RANK[u.role] || 0)) throw new HttpError(403, 'You cannot change this account.');
  return { me, users, u };
}

export const onRequestPatch = handle(async ({ request, env, params }) => {
  const { users, u } = await target(env, request, params);
  const b = await readJson(request, 4096);
  await hashInto(u, b.password);
  await saveUsers(env, users);
  await endSessionsFor(env, u.username);
  return json({ ok: true });
});

export const onRequestDelete = handle(async ({ request, env, params }) => {
  const { users, u } = await target(env, request, params);
  if (u.role !== 'moderator') throw new HttpError(400, 'Only moderator accounts can be removed.');
  await saveUsers(env, users.filter((x) => x !== u));
  await endSessionsFor(env, u.username);
  return json({ ok: true });
});
