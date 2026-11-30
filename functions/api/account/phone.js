import { handle, json, readJson, requireOwner, getOwner, saveOwner, checkPassword, normalizePhone, HttpError } from '../../../lib/core.js';

export const onRequestPost = handle(async ({ request, env }) => {
  await requireOwner(env, request);
  const { phone, password } = await readJson(request, 4096);
  const p = normalizePhone(phone);
  if (!p) throw new HttpError(400, 'Enter the number with country code, for example +201001234567.');
  const owner = await getOwner(env);
  if (typeof password !== 'string' || !(await checkPassword(owner, password))) throw new HttpError(400, 'Your password is not correct.');
  owner.phone = p;
  await saveOwner(env, owner);
  return json({ ok: true, phone: p });
});
