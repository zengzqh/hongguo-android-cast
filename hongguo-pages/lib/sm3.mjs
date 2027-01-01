const IV = new Uint32Array([0x7380166f, 0x4914b2b9, 0x172442d7, 0xda8a0600, 0xa96f30bc, 0x163138aa, 0xe38dee4d, 0xb0fb0e4e]);
const T = new Uint32Array(64);
for (let i = 0; i < 64; i++) T[i] = i < 16 ? 0x79cc4519 : 0x7a879d8a;

function rotl(x, n) { return (x << n) | (x >>> (32 - n)); }
function p0(x) { return x ^ rotl(x, 9) ^ rotl(x, 17); }
function p1(x) { return x ^ rotl(x, 15) ^ rotl(x, 23); }
function ff0(x, y, z) { return x ^ y ^ z; }
function ff1(x, y, z) { return (x & y) | (x & z) | (y & z); }
function gg0(x, y, z) { return x ^ y ^ z; }
function gg1(x, y, z) { return (x & y) | (~x & z); }

function cf(v, b) {
  const w = new Uint32Array(68), w1 = new Uint32Array(64);
  for (let i = 0; i < 16; i++) w[i] = (b[i * 4] << 24) | (b[i * 4 + 1] << 16) | (b[i * 4 + 2] << 8) | b[i * 4 + 3];
  for (let i = 16; i < 68; i++) w[i] = p1(w[i - 16] ^ w[i - 9] ^ rotl(w[i - 3], 15)) ^ rotl(w[i - 13], 7) ^ w[i - 6];
  for (let i = 0; i < 64; i++) w1[i] = w[i] ^ w[i + 4];
  let A = v[0], B = v[1], C = v[2], D = v[3], E = v[4], F = v[5], G = v[6], H = v[7];
  for (let i = 0; i < 64; i++) {
    const SS1 = rotl(rotl(A, 12) + E + rotl(T[i], i), 7);
    const SS2 = SS1 ^ rotl(A, 12);
    const TT1 = (i < 16 ? ff0(A, B, C) : ff1(A, B, C)) + D + SS2 + w1[i];
    const TT2 = (i < 16 ? gg0(E, F, G) : gg1(E, F, G)) + H + SS1 + w[i];
    D = C; C = rotl(B, 9); B = A; A = TT1;
    H = G; G = rotl(F, 19); F = E; E = p0(TT2);
  }
  return [v[0] ^ A, v[1] ^ B, v[2] ^ C, v[3] ^ D, v[4] ^ E, v[5] ^ F, v[6] ^ G, v[7] ^ H];
}

export async function sm3(data) {
  const bytes = data instanceof Uint8Array ? data : new TextEncoder().encode(data);
  const len = bytes.length;
  const paddingLen = (120 - (len + 1) % 64) % 64;
  const padded = new Uint8Array(len + 1 + paddingLen + 8);
  padded.set(bytes);
  padded[len] = 0x80;
  const bitLen = BigInt(len * 8);
  for (let i = 0; i < 8; i++) padded[padded.length - 8 + i] = Number((bitLen >> BigInt(56 - i * 8)) & 0xffn);
  let v = IV.slice();
  for (let i = 0; i < padded.length; i += 64) v = cf(v, padded.slice(i, i + 64));
  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i++) {
    out[i * 4] = v[i] >>> 24;
    out[i * 4 + 1] = (v[i] >>> 16) & 0xff;
    out[i * 4 + 2] = (v[i] >>> 8) & 0xff;
    out[i * 4 + 3] = v[i] & 0xff;
  }
  return out;
}