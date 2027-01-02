import { handleApi } from '../../api/handler.mjs';

export const onRequest = context => handleApi(context.request, { fetch: globalThis.fetch, env: context.env, waitUntil: promise => context.waitUntil(promise) });
