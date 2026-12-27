import { handleApi } from '../../api/handler.mjs';

export const onRequestGet = context => handleApi(context.request, { fetch: globalThis.fetch });
export const onRequestHead = context => handleApi(context.request, { fetch: globalThis.fetch });
