import { kv } from '../../../lib/core.js';

export const onRequestGet = async ({ env, params }) => {
  if (!/^[0-9a-f-]{36}(-logo)?$/.test(params.id)) return new Response('Not found', { status: 404 });
  let res;
  try { res = await kv(env).getWithMetadata('img:' + params.id, 'arrayBuffer'); } catch { return new Response('Not found', { status: 404 }); }
  if (!res || !res.value) return new Response('Not found', { status: 404 });
  return new Response(res.value, {
    headers: {
      'content-type': res.metadata?.type || 'image/jpeg',
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
    },
  });
};
