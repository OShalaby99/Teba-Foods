import { handle, json, getProducts, HttpError } from '../../../lib/core.js';

// Public: products the team added, shown on the catalogue pages.
export const onRequestGet = handle(async ({ request, env }) => {
  const cat = new URL(request.url).searchParams.get('cat');
  let items = [];
  try { items = await getProducts(env); } catch (e) { if (!(e instanceof HttpError)) throw e; }
  if (cat) items = items.filter((p) => p.cat === cat);
  return json({ items: items.map(({ id, cat, name_en, name_it, name_ar, status }) => ({ id, cat, name_en, name_it, name_ar, status })) });
});
