// SPDX-License-Identifier: GPL-3.0-only
// Registered 7.2.2.32 App search (branch 0), ported from src/native/app-source.js.
// The v3 search wire format is separate from v5 playback; public protocol constants only.
import { Buffer } from 'node:buffer';
import { createHash, randomBytes } from 'node:crypto';
import sm3 from './sm3.mjs';
import { encodeQuery, heliosV5 } from './playback-signature.mjs';

export const APP_SEARCH_API = 'https://api5-normal-sinfonlinea.fqnovel.com/reading/bookapi/search/tab/v';
const UA = 'com.phoenix.read/72232 (Linux; U; Android 16; zh_CN; 25053RT47C; Build/BP2A.250605.031.A3)';
const DEVICE = { ac: 'wifi', channel: 'update_64', aid: '8662', app_name: 'novelread', version_code: '72232', version_name: '7.2.2.32', device_platform: 'android', os: 'android', ssmix: 'a', device_type: '25053RT47C', device_brand: 'Redmi', language: 'zh', os_api: '36', os_version: '16', manifest_version_code: '72232', resolution: '1280*2772', dpi: '520', update_version_code: '72232', host_abi: 'arm64-v8a', dragon_device_type: 'phone', pv_player: '72232', compliance_status: '0', need_personal_recommend: '1', player_so_load: '1', is_android_pad_screen: '0' };
const MAGIC = Buffer.from('f7e85ffad7d7dc3bd62ac87057cf6118', 'hex');
const SIGN_KEY = Buffer.from('8ebdfa3806ecc5cee79423e6029ed82540bc2218bb7eaef71cb691f7aa8aa2f5', 'hex');
const AES_KEY = Buffer.from('f1593376766ea98d34f31b057a9d5be4', 'hex');
const AES_IV = Buffer.from('1fe109a4125283f418de9e051a969e12', 'hex');
const SBOX = Buffer.from('+n0Ia5xZs0sEXznQOEqRmQBnpiCf9U2Ccybu3xhmgzOAAxn72f6uqqmwUsYL83klTni0NqxdGieeiNu9PGPsSRXBMB/cuFbUbM3KCUPINaPvHvSW0vwOcnuUhNHqRVpiAj/TEoE0K91+5ijypUYTATsh9mE3KSoN7Yyvv51cuyR2D3XkU4nhmI2xmmVwT1RMWKtub4sjxAcRDLrPoKSO2AU9FLLadMPX577Wf95IFj6FkKFVt3dCIsmGUC4X+WQxLJvxbRxEaOPpqJOXyzJX6+Vxaq3AzMfF/WAdoi1Hp+JRaV56zgpBtpWP97mH4DoGEIq1+FvV8LyS/3wvwugbQOwb2r26mJEMsiuDQTRn+wrYdrVGBVlhI3WQhyrjUBVMrLF5667llUcEaPCGPVGLD8qO5LlO8hKCvA7V9+8oJc9bXelqVQLhM76T5/WtnT45JKji+hdX0HoNCDDWuKON/QeaxB5uImSX0h2wv0VmP2zd2yeApxHcpsVS+MC2yFwAc2B7oBkTqsk1SEvTpM2fmfMQREBUfin0Bh+iq6EvPPavhWI2IX9e3yAas7Tm/3KEj2UmlFp36kN4x0rMLBRrxuh0U/zUHM4xcAMYjJY4MonxOl/X+alpt2M3WMI7w3HLnpIBigtNiJu7T21v4P6lSd5WFgntnMEt7oF92XzRLkJbTcGmXepE/UVOG6E/0YnhfS+q26utWcuxzpooyeD2cDlK1/8w9d28VzsRjbLuALbmGlp8+d7EzS6Au7lMpZ+ECMZvQmzwJ+eLOpxR+2chdUExp8ogQyq3v9l68rX4jCwjg0+PYKAEEzcU4wHFY2ZcdIHfWL1okD3SszT0GZMyKdZJrg1L2AeerB4tC0C4crp2EHGo5FYdSP7lwkeR2ocmnR+Ia8CYviUJlzOjhRZef9xuVOn3qcjow3fQgivsAmKKkg4+sA8F8/GWeDiGNhg8JM8KtFPMYWWkx5TVFX5t73kiNRJqjlIGVXtGZFCV4gzt0xcDopuZ6xz8r9Rzafpf9ywev8jh8592gHFIqpStZPuJxmDDMrNN0uBE3V+oscdoIzTJbRJ/t+sVvqnReJOgDJKk10fjisJwqyZBmnmn2BSFj8BvVtCMEbkuPOKdzw7eA11GPs04Qw8zWtkaZWwiO/wwpojqN6K0jY5RnNZA7vn4hPSul+nKCkVnVwQvg1zVxcSCtqORmB9KrJaBbssbCQivGJVJfVTt+hYxOtq4ZvWl8f4QAQZ0zGPffCgl9s6yT4vlvIdpu4YhBwA25wtQWZsc6GJYGWHyvSdeuh3mmUI9DSq13Fsp8C1MU3tqc04/df9LoTUXVXI5INOw/e8C7Hd+5CvbkMEFnnrUUmskEw==', 'base64');
const HASH_TABLE = [0xebb64faf,0x7aadcc2,0xcf3187bf,0xe01138ff,0x6d0bfcff,0x5a30a3be,0xb41ad638,0x34180eb8,0xf233eb6f,0xb1a584cc,0xccc30dc7,0x47d1db51,0xd55653de,0x70a84fa1,0x57473c12,0xf76f0288,0x2c077f0a,0xda0dcad0,0xfbb86f6c,0xfdc4cf00,0x688a020d,0xe676c6a6,0x8cd6338b,0x1a3c8d0e,0xcce8b06b,0x6ad0ed0b,0xa0522717,0xdc71ac83,0x2285db71,0xd5b4dda6,0x736f8650,0x6560306c,0x617ce2a6,0xe423417e,0xa40e143,0x544e4032,0x88dffb2a,0x716c1ae0,0x4c467a88,0x5b23bb3,0xe1d0b866,0xbaa3dcb8,0xae3374d3,0xc3381a50,0x1702f75b,0xfe6da368,0xf0b4cf48,0x4e0ffbb8,0x72aad10d,0x26c53a3d,0xf2bce0f6,0xb4557581,0x4a257fdd,0x8c3182a2,0xab0b3b86,0x3d5dfb14,0x4f103634,0xd37b52d7,0x444eff16,0xeb0a33d1,0x6ca86f6e,0x284ba7,0x8387cfa,0x5fb37586];
const u32 = value => Number(value) >>> 0;
const le32 = value => { const data = Buffer.alloc(4); data.writeUInt32LE(u32(value)); return data; };
const be32 = value => { const data = Buffer.alloc(4); data.writeUInt32BE(u32(value)); return data; };
const rol = (value, count) => { const n = count & 31, x = u32(value); return u32((x << n) | (x >>> (32 - n))); };
const ror = (value, count) => { const n = count & 31, x = u32(value); return u32((x >>> n) | (x << (32 - n))); };
const md5 = value => createHash('md5').update(value).digest();
const xor = (a, b) => { const value = Buffer.from(a); for (let i = 0; i < value.length; i++) value[i] ^= b[i % b.length]; return value; };
function getIv(iv, data) { let value = u32(iv); for (let i = 0; i < data.length; i++) value = (i & 1) === 0 ? u32((value >>> 4) ^ value ^ (value << 6) ^ data[i]) : u32(~((value >>> 7) ^ value ^ (data[i] | (value << 12)))); return value; }
function sumMd5(data) { let check = 0x20220420; for (let i = 0; i < 12; i++) { const temp = (i & 1) === 0 ? (check >>> 3) ^ check : (check >>> 5) ^ check; check = (i & 1) === 0 ? data[i] ^ (check << 7) : data[i] | (check << 11); if ((i & 1) !== 0) check = ~check; check = u32(check ^ temp); } return u32((check | 4) ^ 0x1000000); }
function varint(value) { let n = BigInt(value); const result = []; while (n > 127n) { result.push(Number((n & 127n) | 128n)); n >>= 7n; } result.push(Number(n)); return Buffer.from(result); }
function proto(fields) { return Buffer.concat(fields.map(([tag, value, type = 'string']) => { if (value === undefined || value === null || value === '') return Buffer.alloc(0); if (type === 'bytes' || type === 'string' || type === 'message') { const data = type === 'bytes' || type === 'message' ? value : Buffer.from(String(value)); return Buffer.concat([varint((BigInt(tag) << 3n) | 2n), varint(data.length), data]); } if (type === 'float') { const data = Buffer.alloc(4); data.writeFloatLE(Number(value)); return Buffer.concat([varint((BigInt(tag) << 3n) | 5n), data]); } const n = BigInt(value); return Buffer.concat([varint(BigInt(tag) << 3n), varint(type === 'sint' ? n < 0n ? (-n * 2n - 1n) : n * 2n : n)]); })); }

export function searchBranch(query, timestamp) { const iv = getIv(getIv(getIv(0x20230928, sm3(query)), Buffer.alloc(16)), le32(timestamp)); const low = iv & 15; return low - (((low * 171) >> 9) * 3); }
export function searchHash(query, timestamp) {
  const querySm3 = sm3(query), body = Buffer.alloc(16), ts = le32(timestamp), iv = getIv(getIv(getIv(0x20230928, querySm3), body), ts);
  const index = ((iv & 15) * 171) >> 9, ivV1 = [0xc4a78580,0xb3c0fd39,0xc58c5686,0xc9aa3ba7,0xf5a7adf2,0x963c2ed1][index];
  const count = (ivV1 + timestamp + 1) & 255, count2 = u32(ivV1 + timestamp), shift = (count2 + 2) & 7;
  const table = HASH_TABLE.map(value => ror(value, count)), pad = Buffer.from([0xfa,0x45,0x61,0xd7].map(value => ((value | (value << 8)) >> shift) & 255));
  const data = Buffer.concat([querySm3, body, ts, pad, Buffer.from('00000000000001a0', 'hex')]), di = [];
  for (let i = 0; i < data.length; i += 4) di.push(data.readUInt32BE(i));
  let previous = di[0]; for (let i = 0; i < 112; i++) { const a = di[i + 1], b = di[i + 14], r1 = rol(a, 14) ^ rol(a, 25) ^ (a >>> 3), r2 = rol(b, 13) ^ rol(b, 15) ^ (b >>> 10); di.push(u32(previous + di[i + 9] + r1 + r2)); previous = a; }
  const init = [0x7aba4fc8,0x67166507,0x6403fa00,0x340f512f,984304912,3005047866,2874125293,2152413264].map(value => ror(value, count2 & 31));
  const chosen = [[101,5,7,6,3,2,1,0,5,4,3],[96,0,6,7,5,3,2,1,5,4,4],[96,7,6,2,1,4,0,5,4,3,5],[99,3,6,2,4,5,1,0,0,7,6],[96,0,5,6,7,3,1,2,5,4,4],[100,2,0,3,5,4,6,7,2,1,5]][index];
  const d = init.slice();
  for (let i = 0; i < chosen[0]; i++) { const base = ivV1 + i, a = di[base & 127], b = ((d[chosen[3]] ^ d[chosen[4]]) & d[chosen[1]]) ^ d[chosen[3]], c = rol(d[chosen[1]],26) ^ rol(d[chosen[1]],21) ^ rol(d[chosen[1]],7), n4 = u32(a + b + c + table[base & 63] + d[chosen[5]]), n5 = rol(d[chosen[2]],30) ^ rol(d[chosen[2]],19) ^ rol(d[chosen[2]],10), n6 = (d[chosen[2]] & d[chosen[6]]) | ((d[chosen[2]] | d[chosen[6]]) & d[chosen[7]]), n7 = u32(n5 + n6), old = d[chosen[9]]; d.unshift(d.pop()); d[chosen[10]] = u32(n7 + n4); d[chosen[8]] = u32(old + n4); }
  const out = Buffer.alloc(32); for (let i = 0; i < 8; i++) out.writeUInt32BE(u32(d[i] + init[i]), i * 4);
  const folded = xor(out.subarray(0, 16), out.subarray(16)); return Buffer.concat([folded, le32(sumMd5(folded))]);
}

function gorgon(query, timestamp, random) {
  const input = Buffer.concat([md5(query).subarray(0, 4), Buffer.alloc(8), le32(67503104), be32(timestamp)]), key = [0x4a,0x40,0x16,(random >>> 8) & 255,0x47,0x6c,1,random & 255], box = Array.from({ length: 256 }, (_, i) => i); let j = 0;
  for (let i = 0; i < 256; i++) { j = (j + box[i] + key[i % key.length]) & 255; box[i] = box[j]; }
  j = 0; for (let i = 0; i < input.length; i++) { j += box[i + 1]; const y = box[j & 255]; box[i + 1] = y; input[i] ^= box[(y * 2) & 255]; }
  for (let i = 0; i < input.length; i++) { const value = ((input[i] << 4) | (input[i] >>> 4)) & 255, next = input[i + 1 < input.length ? i + 1 : 0]; let reversed = 0; for (let bit = 0; bit < 8; bit++) reversed = (reversed << 1) | (((next ^ value) >>> bit) & 1); input[i] = (~(reversed ^ 20)) & 255; }
  return Buffer.concat([Buffer.from([0x84,4,random & 255,(random >>> 8) & 255,0x40,1]), input]).toString('hex');
}
function xmxor(data, key) {
  const out = Buffer.alloc(data.length); for (let i = 0; i < data.length; i++) { const at = (i * 4) & 28, d0 = key[at], d1 = key[at + 1]; let d2 = ((((data[i] << 4) | (data[i] >>> 4)) & 255) + d0); d2 = (~d2) ^ d1; d2 = (((d2 & 255) << 3) | ((d2 & 255) >>> 5)); d2 = (d2 + d1) & 255; d2 = (d2 ^ d0) & 255; out[data.length - i - 1] = (~d2) & 255; }
  let last = out[out.length - 1] ^ out[out.length - 2]; const first = out[0]; out[0] = (~last + first) & 255; out[1] = ((out[0] ^ out[out.length - 1] ^ 254) + out[1]) & 255; out[2] = (out[2] + ((last - first) ^ (((out[1] << 3) | (out[1] >>> 5)) & 255) ^ 2)) & 255;
  for (let i = 0; i < out.length - 4; i++) { const temp = (((out[i + 2] << 3) | (out[i + 2] >>> 5)) & 255) ^ out[i + 1] ^ (i + 3); out[i + 3] = (~temp + out[i + 3]) & 255; }
  out[out.length - 1] ^= out[out.length - 2]; let sum = 0; for (let i = 0; i < out.length - 1; i++) sum += out[i + 1]; out[0] = ((out[0] ^ out[1]) + sum) & 255; return out;
}
function keyHash(random) { const hash = sm3(Buffer.concat([SIGN_KEY, le32(random), SIGN_KEY])), d1 = (random >>> 16) & 255; let d2 = ((d1 << 11) | (random >>> 24)) ^ (d1 >> 5) ^ d1; d2 = (~d2) >>> 0; return [hash, le32(d2)]; }

class AesV3 {
  constructor(timestamp) {
    const mode = timestamp & 3; this.box = SBOX.subarray(mode * 256, (mode + 1) * 256); this.con2 = [[1,0,2,3],[2,0,3,1],[0,1,3,2],[1,0,2,3]][mode]; this.order = [[0,9,14,11,4,13,2,7,8,1,6,15,12,5,10,3],[0,9,14,15,4,13,2,7,8,1,6,3,12,5,10,11],[0,9,14,7,4,13,2,11,8,1,6,3,12,5,10,15],[0,9,14,11,4,13,2,7,8,1,6,15,12,5,10,3]][mode];
    const init = [0xca025ddc,0x823dc546,0xc9420583,0xc298225f][mode], first = Buffer.concat([le32(init),le32(init),le32(init),le32(init)]), expanded = Buffer.concat([xor(first, AES_KEY), Buffer.alloc(32)]); let rounds = 8;
    for (let i = 4; i < 12; i++) { const at = 4 * (i - 1); let a = expanded[at], b = expanded[at + 1], c = expanded[at + 2], d = expanded[at + 3]; if ((i & 3) === 0) { const t = (u32(init >>> (rounds & 24)) ^ this.box[b]) & 255; b = this.box[c]; c = this.box[d]; d = this.box[a]; a = t; } rounds += 2; expanded[at + 4] = a ^ expanded[at - 12]; expanded[at + 5] = b ^ expanded[at - 11]; expanded[at + 6] = c ^ expanded[at - 10]; expanded[at + 7] = d ^ expanded[at - 9]; }
    this.keys = Array.from({ length: 12 }, (_, i) => Array.from(expanded.subarray(i * 4, i * 4 + 4)));
  }
  block(value) {
    const rows = Array.from({ length: 4 }, (_, i) => Array.from(value.subarray(i * 4, i * 4 + 4))), add = (keys, permuted = true) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) rows[i][j] ^= keys[i][permuted ? this.con2[j] : j]; };
    add(this.keys.slice(0, 4));
    for (let round = 1; round < 3; round++) {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) rows[i][j] = this.box[rows[i][j]];
      const old = rows.map(row => row.slice()); for (let i = 0; i < 4; i++) rows[i] = old[this.con2[i]];
      const flat = rows.flat(); for (let i = 0; i < 16; i++) rows[Math.floor(i / 4)][i % 4] = flat[this.order[i]];
      if (round === 1) {
        for (let i = 0; i < 4; i++) { const oldRow = rows[i].slice(); rows[i] = this.con2.map(x => oldRow[x]); }
        const xt = x => ((x << 1) ^ ((x & 128) ? 0x1b : 0)) & 255;
        for (let i = 0; i < 4; i++) { const t = rows[0][i] ^ rows[1][i] ^ rows[2][i] ^ rows[3][i], u = rows[0][i]; rows[0][i] ^= t ^ xt(rows[0][i] ^ rows[1][i]); rows[1][i] ^= t ^ xt(rows[1][i] ^ rows[2][i]); rows[2][i] ^= t ^ xt(rows[2][i] ^ rows[3][i]); rows[3][i] ^= t ^ xt(rows[3][i] ^ u); }
      }
      add(this.keys.slice(round * 4));
    }
    add(this.keys.slice(4), false); return Buffer.from(rows.flat());
  }
  encrypt(source) {
    const plaintext = Buffer.alloc(32);
    for (let i = 0; i < 31; i++) { const at = i * 8; plaintext[i] = ((source[at] >>> 4) & 2) | (source[at + 1] & 64) | ((source[at + 2] >>> 2) & 1) | ((source[at + 3] << 3) & 128) | ((source[at + 4] >>> 1) & 4) | ((source[at + 5] << 3) & 16) | ((source[at + 6] << 5) & 32) | ((source[at + 7] >>> 4) & 8); } plaintext[31] = 1;
    const first = this.block(xor(plaintext.subarray(0, 16), AES_IV)), second = this.block(xor(plaintext.subarray(16, 32), first)), key = Buffer.concat([first, second]), out = Buffer.from(source);
    for (let i = 0; i < 31; i++) { const at = i * 8, k = key[i]; out[at] = (out[at] & 0xdf) | ((k << 4) & 32); out[at + 1] = (out[at + 1] & 0xbf) | (k & 64); out[at + 2] = (out[at + 2] & 0xfb) | ((k << 2) & 4); out[at + 3] = (out[at + 3] & 0xef) | ((k >>> 3) & 16); out[at + 4] = (out[at + 4] & 0xf7) | ((k + k) & 8); out[at + 5] = (out[at + 5] & 0xfd) | ((k >>> 3) & 2); out[at + 6] = (out[at + 6] & 0xfe) | ((k >>> 5) & 1); out[at + 7] = (out[at + 7] & 0x7f) | ((k << 4) & 128); }
    return Buffer.concat([key.subarray(-1), out]);
  }
}

function deviceProto(deviceId, nonce, started) { return proto([[1,1,'sint'],[2,2,'sint'],[3,'8662'],[4,deviceId],[5,nonce],[6,'!noperm!'],[7,-888888,'sint'],[8,-888888,'sint'],[9,3,'sint'],[10,-888888,'sint'],[11,'!notset!'],[12,'Asia/Shanghai,8'],[13,'zh_CN'],[14,4,'sint'],[16,0,'float'],[17,0,'float'],[18,0,'float'],[19,0,'float'],[20,0,'float'],[21,0,'float'],[22,'16'],[23,41,'sint'],[24,36,'sint'],[25,started,'sint'],[26,started,'sint'],[27,started,'sint'],[28,started,'sint'],[29,-1,'sint'],[30,'25053RT47C'],[31,'Redmi'],[32,'25053RT47C'],[33,'25053RT47C'],[34,'Xiaomi'],[35,'Redmi'],[36,'Redmi'],[38,31,'sint']]); }
function medusa(query, timestamp, identity, nonce, started, random) {
  const querySm3 = sm3(query), hash = searchHash(query, timestamp), nested = proto([[1,111,'sint'],[2,10,'sint'],[3,694367,'sint'],[5,586952199,'sint']]);
  const messageRand = random(0x100000000), envLaunch = 100 + random(21), envPid = 10001 + random(2000);
  const env = proto([[1,envLaunch,'sint'],[2,146331399,'sint'],[3,146331396,'sint'],[5,7,'sint'],[6,'v04.06.04.03-bugfix'],[7,envPid,'sint'],[12,deviceProto(identity.device_id, nonce, started),'message'],[13,proto([[1,timestamp,'sint'],[2,-2,'sint'],[4,200,'sint']]),'message'],[14,DEVICE.version_name]]);
  const queryHash = sm3(Buffer.concat([Buffer.from(query), Buffer.alloc(16), Buffer.from('none')]));
  const message = proto([[1,MAGIC,'bytes'],[2,3,'sint'],[3,messageRand,'sint'],[4,'8662'],[5,identity.device_id],[6,'1588093228'],[7,DEVICE.version_name],[8,'v04.06.04-ml-android'],[9,67503104,'sint'],[10,Buffer.from('4001000000000000','hex'),'bytes'],[12,timestamp,'sint'],[13,hash,'bytes'],[14,querySm3.subarray(0,6),'bytes'],[15,nested,'message'],[16,nonce],[17,timestamp,'sint'],[19,queryHash,'bytes'],[20,'none'],[21,312,'sint'],[23,env,'message'],[24,'{"cmr":16777216,"cmr2":16777216,"un_h":1879194040,"vpn":0,"kd":0,"fkd":3672518972,"pd":-1872573247,"dyn":"","do":0,"tk":true}']]);
  const salt = random(0x100000000), [key, seed] = keyHash(salt); let transformed = Buffer.concat([Buffer.from('4001000000000000','hex'), xmxor(message, key)]).reverse(); for (let i = 0; i < transformed.length; i++) transformed[i] ^= seed[(~i) & 3];
  const check = ((querySm3[0] & 63) << 14) | 0x18000001 | ((hash[0] & 63) << 8), xm = random(0x100000000), packed = Buffer.concat([Buffer.from([0x35]),le32(xm),le32(check),transformed,Buffer.from([salt >>> 16,(salt >>> 24) & 255])]);
  const encrypted = new AesV3(timestamp).encrypt(packed), prefix = Buffer.alloc(20), version = Buffer.concat([Buffer.from([3,0,0,0]), MAGIC]); for (let i = 0; i < 20; i += 4) prefix.writeUInt32LE(u32(version.readUInt32LE(i) ^ timestamp), i);
  return Buffer.concat([prefix,Buffer.from([salt & 255,(salt >>> 8) & 255,0,1]),encrypted]).toString('base64');
}

let processNonce, processStarted;
function processState() { if (!processNonce) { processNonce = randomBytes(18).toString('base64url'); processStarted = Date.now(); } return { nonce: processNonce, started: processStarted }; }
export function signedAppSearch({ keyword, page = 1, cursor = {}, identity, now = Date.now(), nonce, started, random = bound => Math.floor(Math.random() * bound) } = {}) {
  if (!identity || ![identity.device_id, identity.iid].every(value => typeof value === 'string' && /^\d{1,30}$/.test(value) && /[1-9]/.test(value)) || typeof identity.cdid !== 'string' || !/^[a-f0-9-]{36}$/i.test(identity.cdid)) throw new Error('App 搜索设备身份无效');
  const state = processState(), timestamp = Math.floor(now / 1000), values = { ...DEVICE, iid: identity.iid, device_id: identity.device_id, cdid: identity.cdid, query: String(keyword || '').slice(0, 80), count: '20', tab_type: '11', bookshelf_search_plan: '4', use_correct: 'true', user_is_login: '0' };
  if (cursor?.search_id) values.search_id = cursor.search_id; if (cursor?.passback) values.passback = cursor.passback;
  values.offset = String(Number.isSafeInteger(cursor?.next_offset) && cursor.next_offset >= 0 ? cursor.next_offset : (page - 1) * 20);
  let query, ticket; for (let i = 0; i < 128; i++) { ticket = now + i; query = encodeQuery({ ...values, ts: String(timestamp), _rticket: String(ticket) }); if (searchBranch(query, timestamp) === 0) break; if (i === 127) throw new Error('无法生成搜索请求签名'); }
  const headers = { 'User-Agent': UA, Accept: 'application/json; charset=utf-8,application/x-protobuf', 'x-ss-req-ticket': String(ticket), 'x-tt-request-tag': 't=0;n=0', 'sdk-version': '2', 'passport-sdk-version': '50561', 'x-xs-from-web': '0', 'x-khronos': String(timestamp), 'x-ladon': be32(timestamp).toString('base64'), 'x-argus': le32(timestamp).toString('base64'), 'x-gorgon': gorgon(query, timestamp, random(65536)), 'x-helios': heliosV5(timestamp, '1588093228'), 'x-medusa': medusa(query, timestamp, identity, nonce || state.nonce, started ?? state.started, random), 'x-tt-dt': '', ...(identity.cookies ? { cookie: identity.cookies } : {}) };
  return { url: `${APP_SEARCH_API}?${query}`, headers };
}
