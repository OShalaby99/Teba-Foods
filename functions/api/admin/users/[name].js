import { handle, json, readJson, requireUser, getUsers, saveUsers, findUser, hashInto, endSessionsFor, HttpError } from '../../../../lib/core.js';

// Owner only: set a new password for a moderator, or remove them.
export const onRequestPatch = handle(async ({ request, env, params }) => {
  await requireUser(env, request, 'owner');
  const b = await readJson(request, 4096);
  const users = await getUsers(env);
  const u = findUser(users, params.name);
  if (!u) throw new HttpError(404, 'That account no longer exists.');
  if (u.role === 'owner') throw new HttpError(400, 'Change the owner password from "Your password" instead.');
  await hashInto(u, b.password);
  await saveUsers(env, users);
  await endSessionsFor(env, u.username);
  return json({ ok: true });
});

export const onRequestDelete = handle(async ({ request, env, params }) => {
  await requireUser(env, request, 'owner');
  const users = await getUsers(env);
  const u = findUser(users, params.name);
  if (!u) throw new HttpError(404, 'That account no longer exists.');
  if (u.role === 'owner') throw new HttpError(400, 'The owner account cannot be removed.');
  await saveUsers(env, users.filter((x) => x !== u));
  await endSessionsFor(env, u.username);
  return json({ ok: true });
});
