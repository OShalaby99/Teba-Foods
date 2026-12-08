import { handle, json, readJson, requireUser, getList, saveList, storeImage, cleanText, cleanUrl, HttpError } from '../../../../lib/core.js';

// Owner and Site Admin: list and add previous clients (logo optional).
export const onRequestGet = handle(async ({ request, env }) => {
  await requireUser(env, request, 'owner');
  return json({ items: (await getList(env, 'clients')).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)) });
});

export const onRequestPost = handle(async ({ request, env }) => {
  const me = await requireUser(env, request, 'owner');
  const b = await readJson(request, 4 * 1024 * 1024);
  const name = cleanText(b.name, 80);
  if (!name) throw new HttpError(400, 'Enter the client name.');
  const list = await getList(env, 'clients');
  if (list.length >= 60) throw new HttpError(400, 'The client list is limited to 60.');
  const id = crypto.randomUUID();
  const logo = await storeImage(env, id, b.logo, { required: false, maxBytes: 2 * 1024 * 1024 });
  const item = {
    id, name, logo,
    country: cleanText(b.country, 60),
    url: cleanUrl(b.url),
    visible: b.visible !== false,
    order: list.reduce((m, c) => Math.max(m, c.order ?? 0), 0) + 1,
    created: Date.now(),
    by: me.username,
  };
  list.push(item);
  await saveList(env, 'clients', list);
  return json({ item }, 201);
});
