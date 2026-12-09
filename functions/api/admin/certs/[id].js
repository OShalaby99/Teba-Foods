import { handle, json, readJson, requireUser, getList, saveList, kv, storeImage, cleanText, cleanDate, HttpError } from '../../../../lib/core.js';

export const onRequestPatch = handle(async ({ request, env, params }) => {
  await requireUser(env, request, 'owner');
  const b = await readJson(request, 3 * 1024 * 1024);
  const list = await getList(env, 'certs');
  const c = list.find((x) => x.id === params.id);
  if (!c) throw new HttpError(404, 'That certificate no longer exists.');
  if (typeof b.visible === 'boolean') c.visible = b.visible;
  for (const f of ['title_en', 'title_it', 'title_ar', 'issuer']) if (typeof b[f] === 'string') c[f] = cleanText(b[f], 120);
  if (typeof b.number === 'string') c.number = cleanText(b.number, 80);
  if (typeof b.valid_until === 'string') c.valid_until = cleanDate(b.valid_until);
  if (!c.title_en) throw new HttpError(400, 'The English name cannot be empty.');
  if (b.logo) { await storeImage(env, c.id + '-logo', b.logo, { maxBytes: 2 * 1024 * 1024 }); c.logo = Date.now(); }
  if (b.removeLogo === true && c.logo) { await kv(env).delete('img:' + c.id + '-logo'); c.logo = 0; }
  await saveList(env, 'certs', list);
  return json({ item: c });
});

export const onRequestDelete = handle(async ({ request, env, params }) => {
  await requireUser(env, request, 'owner');
  const list = await getList(env, 'certs');
  const next = list.filter((x) => x.id !== params.id);
  if (next.length === list.length) throw new HttpError(404, 'That certificate no longer exists.');
  await saveList(env, 'certs', next);
  await kv(env).delete('img:' + params.id);
  await kv(env).delete('img:' + params.id + '-logo');
  return json({ ok: true });
});
