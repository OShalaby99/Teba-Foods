import { handle, json, readJson, requireUser, getList, saveList, storeImage, cleanText, cleanDate, HttpError } from '../../../../lib/core.js';

// Owner and Site Admin: list and add certificates.
export const onRequestGet = handle(async ({ request, env }) => {
  await requireUser(env, request, 'owner');
  return json({ items: await getList(env, 'certs') });
});

export const onRequestPost = handle(async ({ request, env }) => {
  const me = await requireUser(env, request, 'owner');
  const b = await readJson(request, 10 * 1024 * 1024);
  const title_en = cleanText(b.title_en, 120);
  if (!title_en) throw new HttpError(400, 'Enter the certificate name in English.');
  const id = crypto.randomUUID();
  await storeImage(env, id, b.image, { maxBytes: 6 * 1024 * 1024 });
  const logo = (await storeImage(env, id + '-logo', b.logo, { required: false, maxBytes: 2 * 1024 * 1024 })) ? Date.now() : 0;
  const item = {
    id, title_en,
    title_it: cleanText(b.title_it, 120),
    title_ar: cleanText(b.title_ar, 120),
    issuer: cleanText(b.issuer, 120),
    number: cleanText(b.number, 80),
    valid_until: cleanDate(b.valid_until),
    logo,
    visible: b.visible !== false,
    created: Date.now(),
    by: me.username,
  };
  const list = await getList(env, 'certs');
  list.push(item);
  await saveList(env, 'certs', list);
  return json({ item }, 201);
});
