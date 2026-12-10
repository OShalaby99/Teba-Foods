import { handle, json, readJson, requireUser, getProducts, saveProducts, kv, cleanText, HttpError } from '../../../../lib/core.js';

export const onRequestDelete = handle(async ({ request, env, params }) => {
  await requireUser(env, request, 'owner');
  const list = await getProducts(env);
  const next = list.filter((p) => p.id !== params.id);
  if (next.length === list.length) throw new HttpError(404, 'That product no longer exists.');
  await saveProducts(env, next);
  if (!params.id.startsWith('b-')) await kv(env).delete('img:' + params.id);
  return json({ ok: true });
});

function cleanList(v, max, len) {
  if (!Array.isArray(v)) throw new HttpError(400, 'Send the list as a list of words.');
  return v.map((x) => cleanText(x, len)).filter(Boolean).slice(0, max);
}

export const onRequestPatch = handle(async ({ request, env, params }) => {
  const me = await requireUser(env, request, 'owner');
  const body = await readJson(request, 16384);
  const list = await getProducts(env);
  const p = list.find((x) => x.id === params.id);
  if (!p) throw new HttpError(404, 'That product no longer exists.');
  if (body.status === 'out' || body.status === 'available') p.status = body.status;
  if (typeof body.visible === 'boolean') p.visible = body.visible;
  for (const f of ['name_en', 'name_it', 'name_ar']) if (typeof body[f] === 'string') p[f] = cleanText(body[f]);
  if (!p.name_en) throw new HttpError(400, 'The English name cannot be empty.');
  // Product details shown on the Products page: cuts, packing options, season.
  if (body.prep !== undefined) p.prep = cleanList(body.prep, 12, 40);
  if (body.pack !== undefined) p.pack = cleanList(body.pack, 8, 90);
  if (typeof body.season === 'string') p.season = cleanText(body.season, 60);
  if (body.packAll === true) for (const x of list) x.pack = p.pack.slice();
  p.edited = Date.now(); p.editedBy = me.username;
  await saveProducts(env, list);
  return json({ item: p });
});
