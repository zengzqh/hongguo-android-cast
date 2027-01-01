// SPDX-License-Identifier: GPL-3.0-only
// Identity management endpoint for Cloudflare Functions

import { handler } from '../../lib/handler.mjs';

export async function onRequest(context) {
  return handler(context.request, context.env, context.env.FETCH ? (url, opts) => context.env.FETCH(url, opts) : fetch);
}