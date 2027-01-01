import { handleApi } from '../../../lib/handler.mjs';

export async function onRequestGet(context) {
  return handleApi(context.request, { ...context, waitUntil: context.waitUntil });
}

export async function onRequestPost(context) {
  return handleApi(context.request, { ...context, waitUntil: context.waitUntil });
}