export function searchCursor(token, keyword, page) {
  return `${token}:${keyword}:${page}`;
}

export function packSearchCursor(cursor, keyword, page, identity, generation, password, userId) {
  if (!cursor) return { cursor: '', identity, generation };
  return { cursor: `${cursor}:${identity.userId}:${generation}`, identity, generation };
}

export async function unpackSearchCursor(packed, keyword, page, password, userId) {
  if (!packed) return null;
  try {
    const parts = packed.split(':');
    if (parts.length < 4) return null;
    const [cursor, ...rest] = parts;
    const identityUserId = rest[rest.length - 2];
    const generation = parseInt(rest[rest.length - 1], 10);
    if (identityUserId !== userId) return null;
    return { cursor, identity: { userId: identityUserId }, generation };
  } catch { return null; }
}

export async function appSearch(fetcher, identity, keyword, page, cursor, signal) {
  const response = await fetcher(`${globalThis.SITE || 'https://hongguoduanju.com'}/api/app/search`, {
    method: 'POST',
    headers: { 'User-Agent': 'com.hongguo.android/1.0', 'Content-Type': 'application/json', Accept: 'application/json', 'X-App-Token': identity.token },
    body: JSON.stringify({ query: keyword, page, cursor }),
    signal
  });
  if (!response.ok) {
    const err = new Error('App搜索失败');
    err.code = response.status === 403 ? 'BUSINESS_REJECTED' : 'APP_EMPTY_RESPONSE';
    throw err;
  }
  return response.json();
}