import { handle, json, readJson, requireOwner, getOwner, checkPassword, setPassword, createSession, HttpError } from '../../../lib/core.js';

export const onRequestPost = handle(async ({ request, env }) => {
  await requireOwner(env, request);
  const { current, next } = await readJson(request, 4096);
  const owner = await getOwner(env);
  if (typeof current !== 'string' || !(await checkPassword(owner, current))) throw new HttpError(400, 'Your current password is not correct.');
  await setPassword(env, owner, next);
  // Signing out every device, then keeping this one signed in.
  return json({ ok: true }, 200, { 'set-cookie': await createSession(env) });
});
