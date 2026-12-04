import { handle, json, readJson, requireUser, getUsers, saveUsers, findUser, publicUser, validateUsername, hashInto, HttpError } from '../../../../lib/core.js';

// Owner only: list the team and add moderators.
export const onRequestGet = handle(async ({ request, env }) => {
  await requireUser(env, request, 'owner');
  return json({ items: (await getUsers(env)).map(publicUser) });
});

export const onRequestPost = handle(async ({ request, env }) => {
  await requireUser(env, request, 'owner');
  const b = await readJson(request, 4096);
  const username = validateUsername(b.username);
  const users = await getUsers(env);
  if (findUser(users, username)) throw new HttpError(409, 'That username is already taken.');
  if (users.length >= 20) throw new HttpError(400, 'The team is limited to 20 accounts.');
  const u = { username, role: 'moderator', created: Date.now() };
  await hashInto(u, b.password);
  users.push(u);
  await saveUsers(env, users);
  return json({ item: publicUser(u) }, 201);
});
