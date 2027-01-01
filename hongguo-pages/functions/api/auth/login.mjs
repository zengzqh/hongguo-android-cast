import { handleAccountApi } from '../../lib/account.mjs';

export async function onRequestPost(context) {
  return handleAccountApi(context.request, { ...context, waitUntil: context.waitUntil });
}

export async function onRequestOptions(context) {
  return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' } });
}