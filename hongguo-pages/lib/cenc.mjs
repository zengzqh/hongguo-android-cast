// SPDX-License-Identifier: GPL-3.0-only
// CENC decryption for Cloudflare Workers

const SALT = new Uint8Array([0x4d, 0xd4, 0xc2, 0xe6, 0xb8, 0x31, 0x62, 0x09, 0x0e, 0x52, 0xb3, 0xc7, 0xa6, 0x73, 0x3b, 0xa4, 0x1c, 0xb2, 0x46, 0x2b, 0x82, 0x9a, 0xb5, 0x8a, 0x19, 0x6b, 0x39, 0xdb, 0x57, 0x17, 0x75, 0x24, 0xf4, 0x9b, 0xaf, 0x7f, 0x08, 0xe8, 0xd6, 0x8d, 0x26, 0xa7, 0x2e, 0x37, 0xc1, 0xa9, 0x5a, 0x2f, 0x1f, 0x05, 0xa5, 0x18, 0x92, 0xae, 0xf2, 0x94, 0x97, 0x32, 0xb6, 0x2a, 0x38, 0xaad, 0x58]);

export const CENC_MAX_DECRYPT = 48 * 1024 * 1024;

export async function decryptCenc(encrypted, contentKey) {
  const key = new Uint8Array(contentKey.match(/.{2}/g).map(byte => parseInt(byte, 16)));
  const derived = await deriveKey(key);
  const length = Math.floor((encrypted.length - 4) / 16) * 16;
  const algorithm = { name: 'AES-CBC', iv: derived.subarray(16, 32) };
  const cryptoKey = await crypto.subtle.importKey('raw', derived.subarray(0, 16), algorithm, false, ['decrypt']);
  const decrypted = await crypto.subtle.decrypt(algorithm, cryptoKey, encrypted.subarray(4, 4 + length));
  let plaintext = new Uint8Array(decrypted);
  const padding = plaintext[plaintext.length - 1];
  if (padding >= 1 && padding <= 16 && padding <= plaintext.length && plaintext.subarray(-padding).every(b => b === padding)) {
    plaintext = plaintext.subarray(0, -padding);
  }
  while (plaintext.length && plaintext[plaintext.length - 1] === 0) plaintext = plaintext.subarray(0, -1);
  return plaintext;
}

async function deriveKey(key) {
  const hash = await crypto.subtle.digest('SHA-512', key);
  const hash2 = await crypto.subtle.digest('SHA-512', new Uint8Array(hash));
  return new Uint8Array(hash2);
}

export async function cencDecrypt(url, contentKey, offset = 0, maxLength = CENC_MAX_DECRYPT, rangeHeader = null) {
  const fetchHeaders = { 'User-Agent': 'com.phoenix.read/74332 (Linux; U; Android 16; zh_CN; 25053RT47C; Build/BP2A.250605.031.A3)' };
  if (rangeHeader) fetchHeaders['Range'] = rangeHeader;
  else if (offset > 0 || maxLength < CENC_MAX_DECRYPT) fetchHeaders['Range'] = `bytes=${offset}-${offset + maxLength - 1}`;

  const response = await fetch(url, { headers: fetchHeaders, redirect: 'manual' });
  if (![200, 206].includes(response.status)) throw { message: `上游视频服务响应异常 (HTTP ${response.status})`, code: 'UPSTREAM_ERROR', status: 502 };
  
  const contentLength = Number(response.headers.get('content-length') || '0');
  const contentRange = response.headers.get('content-range');
  const encrypted = new Uint8Array(await response.arrayBuffer());
  
  const plaintext = await decryptCenc(encrypted, contentKey);
  
  return {
    body: plaintext,
    status: response.status,
    contentLength: plaintext.length,
    contentRange
  };
}