import { handle, json, requireUser, publicUser } from '../../../lib/core.js';

export const onRequestGet = handle(async ({ request, env }) => json(publicUser(await requireUser(env, request))));
