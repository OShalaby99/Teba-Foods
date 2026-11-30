import { handle, json, readJson, requireOwner, getProducts, saveProducts, kv, cleanText, CATS, HttpError, b64 } from '../../../lib/core.js';

export const onRequestGet = handle(async ({ request, env }) => {
  const cat = new URL(request.url).searchParams.get('cat');
  let items = [];
  try { items = await getProducts(env); } catch (e) { if (!(e instanceof HttpError)) throw e; }
  if (cat) items = items.filter((p) => p.cat === cat);
  return json({ items });
});

function sniff(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45) return 'image/webp';
  return null;
}

export const onRequestPost = handle(async ({ request, env }) => {
  await requireOwner(env, request);
  const body = await readJson(request);
  const cat = CATS.includes(body.cat) ? body.cat : null;
  if (!cat) throw new HttpError(400, 'Choose Fruits, Vegetables or Pulp.');
  const name_en = cleanText(body.name_en);
  if (!name_en) throw new HttpError(400, 'Enter the product name in English.');
  const m = typeof body.image === 'string' && body.image.match(/^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) throw new HttpError(400, 'Add a photo (JPG, PNG or WebP).');
  const bytes = b64.dec(m[1]);
  if (bytes.length > 4 * 1024 * 1024) throw new HttpError(413, 'That photo is too large (max 4 MB).');
  const type = sniff(bytes);
  if (!type) throw new HttpError(400, 'That file is not a supported photo.');

  const id = crypto.randomUUID();
  await kv(env).put('img:' + id, bytes, { metadata: { type } });
  const item = {
    id, cat, name_en,
    name_it: cleanText(body.name_it),
    name_ar: cleanText(body.name_ar),
    status: body.status === 'out' ? 'out' : 'available',
    created: Date.now(),
  };
  const list = await getProducts(env);
  list.push(item);
  await saveProducts(env, list);
  return json({ item }, 201);
});
