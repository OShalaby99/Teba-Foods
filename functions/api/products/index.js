import { handle, json, getProducts, HttpError } from '../../../lib/core.js';

// Public: every product, so the catalogue pages can show stock changes and the team's new products.
export const onRequestGet = handle(async ({ request, env }) => {
  const cat = new URL(request.url).searchParams.get('cat');
  let items = [], managed = false;
  try { items = await getProducts(env); managed = true; } catch (e) { if (!(e instanceof HttpError)) throw e; }
  if (cat) items = items.filter((p) => p.cat === cat);
  return json({
    managed,
    items: items.filter((p) => p.visible !== false).map(({ id, cat, name_en, name_it, name_ar, status, builtin, img, prep, pack, season }) => ({
      id, cat, name_en, name_it, name_ar, status, builtin: !!builtin, img: img || null,
      prep: Array.isArray(prep) ? prep : [], pack: Array.isArray(pack) ? pack : [], season: season || '',
    })),
  });
});
