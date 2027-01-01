import { handleAccountApi } from '../../lib/account.mjs';

export async function onRequestGet(context) {
  return handleAccountApi(context.request, { ...context, waitUntil: context.waitUntil });
}