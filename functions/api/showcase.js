import { handle, json, getList, HttpError } from '../../lib/core.js';

// Public: certificates (visible and not expired) and previous clients, for the website.
export const onRequestGet = handle(async ({ env }) => {
  let certs = [], clients = [];
  try {
    const today = new Date().toISOString().slice(0, 10);
    certs = (await getList(env, 'certs'))
      .filter((c) => c.visible !== false && (!c.valid_until || c.valid_until >= today))
      .sort((a, b) => (b.created || 0) - (a.created || 0))
      .map(({ id, title_en, title_it, title_ar, issuer, number, valid_until, logo }) => ({ id, title_en, title_it, title_ar, issuer, number, valid_until, logo: logo || 0 }));
    clients = (await getList(env, 'clients'))
      .filter((c) => c.visible !== false)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map(({ id, name, country, url, logo }) => ({ id, name, country, url, logo: !!logo }));
  } catch (e) { if (!(e instanceof HttpError)) throw e; }
  return json({ certs, clients }, 200, { 'cache-control': 'public, max-age=60' });
});
