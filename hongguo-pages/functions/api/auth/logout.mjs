import { handleAccountApi } from '../../lib/account.mjs';

export async function onRequestPost(context) {
  return handleAccountApi(context.request, { ...context, waitUntil: context.waitUntil });
}