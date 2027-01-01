// SPDX-License-Identifier: GPL-3.0-only
// SM3 hash implementation for Cloudflare Workers (port from Node.js crypto)
const IV = new Uint32Array([
  0x7380166f, 0x4914b2b9, 0x172442d7, 0xda8a0600,
  0xa96f30bc, 0x163138aa, 0xe38dee4d, 0xb0fb0e4e
]);

const T = new Uint32Array(64);
for (let i = 0; i < 64; i++) {
  T[i] = i < 16 ? 0x79cc4519 : 0x7a879d8a;
}

function rotl(x, n) {
  return ((x << n) | (x >>> (32 - n))) >>> 0;
}

function ff(x, y, z, j) {
  return j < 16 ? (x ^ y ^ z) : ((x & y) | (x & z) | (y & z));
}

function gg(x, y, z, j) {
  return j < 16 ? (x ^ y ^ z) : ((x & y) | (~x & z));
}

function p0(x) {
  return x ^ rotl(x, 9) ^ rotl(x, 17);
}

function p1(x) {
  return x ^ rotl(x, 15) ^ rotl(x, 23);
}

function cf(v, block) {
  const w = new Uint32Array(68);
  const w1 = new Uint32Array(64);
  let offset = 0;
  for (let i = 0; i < 16; i++) {
    w[i] = (block[offset] << 24) | (block[offset + 1] << 16) | (block[offset + 2] << 8) | block[offset + 3];
    offset += 4;
  }
  for (let i = 16; i < 68; i++) {
    w[i] = p1(w[i - 16] ^ w[i - 9] ^ rotl(w[i - 3], 15)) ^ rotl(w[i - 13], 7) ^ w[i - 6];
  }
  for (let i = 0; i < 64; i++) {
    w1[i] = w[i] ^ w[i + 4];
  }
  let [a, b, c, d, e, f, g, h] = v;
  for (let i = 0; i < 64; i++) {
    const ss1 = rotl(rotl(a, 12) + e + rotl(T[i], i), 7);
    const ss2 = ss1 ^ rotl(a, 12);
    const tt1 = (ff(a, b, c, i) + d + ss2 + w1[i]) >>> 0;
    const tt2 = (gg(e, f, g, i) + h + ss1 + w[i]) >>> 0;
    d = c;
    c = rotl(b, 9);
    b = a;
    a = tt1;
    h = g;
    g = rotl(f, 19);
    f = e;
    e = p0(tt2);
  }
  v[0] ^= a; v[1] ^= b; v[2] ^= c; v[3] ^= d;
  v[4] ^= e; v[5] ^= f; v[6] ^= g; v[7] ^= h;
}

export default function sm3(input) {
  if (typeof input === 'string') {
    const encoder = new TextEncoder();
    input = encoder.encode(input);
  }
  if (input instanceof ArrayBuffer) {
    input = new Uint8Array(input);
  }
  const len = input.length;
  const bitLen = len * 8;
  const padLen = (len + 9) % 64 <= 56 ? 64 - ((len + 9) % 64) : 128 - ((len + 9) % 64);
  const padded = new Uint8Array(len + 1 + padLen + 8);
  padded.set(input);
  padded[len] = 0x80;
  const view = new DataView(padded.buffer, padded.byteOffset + len + 1 + padLen);
  view.setBigUint64(0, BigInt(bitLen), false);
  const v = new Uint32Array([...IV]);
  for (let i = 0; i < padded.length; i += 64) {
    cf(v, padded.subarray(i, i + 64));
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i++) {
    out[i * 4] = (v[i] >>> 24) & 0xff;
    out[i * 4 + 1] = (v[i] >>> 16) & 0xff;
    out[i * 4 + 2] = (v[i] >>> 8) & 0xff;
    out[i * 4 + 3] = v[i] & 0xff;
  }
  return out;
}