import { handle, json, readJson, requireUser, getList, saveList, kv, cleanText, cleanUrl, HttpError } from '../../../../lib/core.js';

// Edit, show/hide, move up/down, or remove a client.
export const onRequestPatch = handle(async ({ request, env, params }) => {
  await requireUser(env, request, 'owner');
  const b = await readJson(request, 8192);
  const list = (await getList(env, 'clients')).sort((a, c) => (a.order ?? 0) - (c.order ?? 0));
  const i = list.findIndex((x) => x.id === params.id);
  if (i < 0) throw new HttpError(404, 'That client no longer exists.');
  const c = list[i];
  if (typeof b.visible === 'boolean') c.visible = b.visible;
  if (typeof b.name === 'string') c.name = cleanText(b.name, 80);
  if (typeof b.country === 'string') c.country = cleanText(b.country, 60);
  if (typeof b.url === 'string') c.url = cleanUrl(b.url);
  if (!c.name) throw new HttpError(400, 'The client name cannot be empty.');
  if (b.move === 'up' || b.move === 'down') {
    const j = b.move === 'up' ? i - 1 : i + 1;
    if (j >= 0 && j < list.length) [list[i], list[j]] = [list[j], list[i]];
  }
  list.forEach((x, k) => { x.order = k + 1; });
  await saveList(env, 'clients', list);
  return json({ item: c });
});

export const onRequestDelete = handle(async ({ request, env, params }) => {
  await requireUser(env, request, 'owner');
  const list = await getList(env, 'clients');
  const next = list.filter((x) => x.id !== params.id);
  if (next.length === list.length) throw new HttpError(404, 'That client no longer exists.');
  await saveList(env, 'clients', next);
  await kv(env).delete('img:' + params.id);
  return json({ ok: true });
});
