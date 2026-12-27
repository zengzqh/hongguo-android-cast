// SPDX-License-Identifier: GPL-3.0-only
// Bounded, non-fragmented ISO CENC AES-CTR; mirrors Android's CencDecryptor without filesystem access.
import { Buffer } from 'node:buffer';
import { createDecipheriv } from 'node:crypto';
import { fail } from './official.mjs';

const MAX_FILE = 48 * 1024 * 1024, MAX_SAMPLES = 250_000, MAX_BOXES = 100_000, MAX_SUBSAMPLES = 1_000_000;
const invalid = message => fail(`加密片源结构不受支持：${message}`, 'CENC_INVALID', 502);

export function decryptCenc(data, hex) {
  if (!/^[a-f\d]{32}$/i.test(hex || '')) throw invalid('密钥无效');
  if (data.length < 24 || data.length > MAX_FILE) throw invalid('文件超过网页安全解密限制或不完整');
  const file = Buffer.isBuffer(data) ? data : Buffer.from(data.buffer, data.byteOffset, data.byteLength), key = Buffer.from(hex, 'hex'), mdats = [], erase = [], descriptions = [], encrypted = [], all = [], auxRanges = [];
  let boxes = 0, subsamples = 0;
  const bounds = (at, size, end = file.length) => { if (!Number.isSafeInteger(at) || !Number.isSafeInteger(size) || at < 0 || size < 0 || at > end || size > end - at || end > file.length) throw invalid('越界数据'); };
  const u8 = (at, end) => { bounds(at, 1, end); return file[at]; };
  const u16 = (at, end) => { bounds(at, 2, end); return file.readUInt16BE(at); };
  const u32 = (at, end) => { bounds(at, 4, end); return file.readUInt32BE(at); };
  const u64 = (at, end) => { bounds(at, 8, end); const result = Number(file.readBigUInt64BE(at)); if (!Number.isSafeInteger(result)) throw invalid('偏移量过大'); return result; };
  const bytes = (at, size, end) => { bounds(at, size, end); return file.subarray(at, at + size); };
  const type = (at, end) => { const value = bytes(at, 4, end); if ([...value].some(byte => byte < 32 || byte > 126)) throw invalid('无效容器'); return value.toString('ascii'); };
  const children = (start, end) => { const list = []; while (start < end) { if (++boxes > MAX_BOXES) throw invalid('容器数量过多'); const header = u32(start, end); const name = type(start + 4, end); let size = header, body = start + 8; if (header === 1) { size = u64(start + 8, end); body = start + 16; } else if (header === 0) size = end - start; if (size < body - start) throw invalid('容器长度无效'); bounds(start, size, end); list.push({ start, end: start + size, body, type: name }); start += size; } return list; };
  const one = (list, name, required = false) => { const items = list.filter(item => item.type === name); if (items.length > 1) throw invalid(`重复 ${name}`); if (!items.length && required) throw invalid(`缺少 ${name}`); return items[0]; };
  const nested = box => children(box.body, box.end);
  const zero = box => { if (u32(box.body, box.end) !== 0) throw invalid(`${box.type} 版本不支持`); };
  const count = value => { if (value > MAX_SAMPLES) throw invalid('样本数量过多'); return value; };
  const sampleSize = value => { if (value > MAX_FILE) throw invalid('样本过大'); return value; };
  const insideMdat = (offset, size) => { for (const box of mdats) if (offset >= box.body && offset <= box.end && size <= box.end - offset) return true; return false; };
  function description(entry) {
    const base = entry.type === 'encv' ? 78 : 28; bounds(entry.body, base, entry.end);
    if (entry.type === 'enca' && u16(entry.body + 8, entry.end) !== 0) throw invalid('不支持 QuickTime 音频');
    const extra = children(entry.body + base, entry.end), sinf = one(extra, 'sinf', true), info = nested(sinf);
    const frma = one(info, 'frma', true), schm = one(info, 'schm', true), schi = one(info, 'schi', true);
    if (frma.end - frma.body !== 4) throw invalid('原始编码无效'); const codec = type(frma.body, frma.end);
    if (['encv', 'enca', 'free'].includes(codec)) throw invalid('原始编码无效'); zero(schm);
    if (type(schm.body + 4, schm.end) !== 'cenc') throw invalid('不支持的加密方案'); bounds(schm.body, 12, schm.end);
    const tenc = one(nested(schi), 'tenc', true), full = u32(tenc.body, tenc.end), version = full >>> 24;
    if (version > 1 || (full & 0xffffff) !== 0) throw invalid('tenc 版本不支持');
    if (u8(tenc.body + 4, tenc.end) !== 0 || u8(tenc.body + 5, tenc.end) !== 0 || u8(tenc.body + 6, tenc.end) !== 1) throw invalid('不支持加密模式');
    const ivSize = u8(tenc.body + 7, tenc.end); bounds(tenc.body + 8, 16, tenc.end);
    let constant = null, end = tenc.body + 24;
    if (ivSize === 0) { const size = u8(end++, tenc.end); if (![8, 16].includes(size)) throw invalid('固定 IV 长度无效'); constant = bytes(end, size, tenc.end); end += size; }
    else if (![8, 16].includes(ivSize)) throw invalid('IV 长度无效');
    if (end !== tenc.end) throw invalid('tenc 长度无效'); erase.push(sinf); return { entry, codec, ivSize, constant };
  }
  function samples(stsz, stsc, chunks, descriptions) {
    zero(stsz); zero(stsc); zero(chunks);
    const fixed = sampleSize(u32(stsz.body + 4, stsz.end)), total = count(u32(stsz.body + 8, stsz.end));
    if (!total || stsz.end - stsz.body !== 12 + (fixed === 0 ? total * 4 : 0)) throw invalid('样本表长度无效');
    const sizes = Array.from({ length: total }, (_, index) => fixed || sampleSize(u32(stsz.body + 12 + index * 4, stsz.end)));
    const chunkCount = count(u32(chunks.body + 4, chunks.end)), width = chunks.type === 'co64' ? 8 : 4;
    if (!chunkCount || chunks.end - chunks.body !== 8 + chunkCount * width) throw invalid('块偏移表无效');
    const mappings = count(u32(stsc.body + 4, stsc.end));
    if (!mappings || mappings > chunkCount || stsc.end - stsc.body !== 8 + mappings * 12) throw invalid('块映射无效');
    const first = [], perChunk = [];
    for (let index = 0; index < mappings; index++) { const at = stsc.body + 8 + 12 * index; first[index] = count(u32(at, stsc.end)); perChunk[index] = count(u32(at + 4, stsc.end)); const desc = u32(at + 8, stsc.end); if (first[index] < 1 || first[index] > chunkCount || index === 0 && first[index] !== 1 || index > 0 && first[index] <= first[index - 1] || perChunk[index] < 1 || desc < 1 || desc > descriptions) throw invalid('块映射无效'); }
    const result = []; let map = 0, sample = 0;
    for (let chunk = 1; chunk <= chunkCount; chunk++) { while (map + 1 < mappings && first[map + 1] <= chunk) map++; const at = chunks.body + 8 + (chunk - 1) * width; let offset = width === 8 ? u64(at, chunks.end) : u32(at, chunks.end); for (let index = 0; index < perChunk[map]; index++) { if (sample >= total) throw invalid('块映射不完整'); const size = sizes[sample++]; bounds(offset, size); if (!insideMdat(offset, size)) throw invalid('样本不在媒体数据中'); result.push({ offset, size }); offset += size; } }
    if (sample !== total) throw invalid('块映射不完整'); return result;
  }
  function encryption(sample, desc, at, end, hasSubsamples, exact) {
    const iv = desc.ivSize === 0 ? desc.constant : bytes(at, desc.ivSize, end); sample.iv = Buffer.alloc(16); iv.copy(sample.iv); at += desc.ivSize;
    if (hasSubsamples) { const amount = u16(at, end); at += 2; if (subsamples > MAX_SUBSAMPLES - amount) throw invalid('子样本过多'); subsamples += amount; if (amount) { sample.clear = []; sample.cipher = []; let sum = 0; for (let index = 0; index < amount; index++) { const clear = u16(at, end), cipher = sampleSize(u32(at + 2, end)); sample.clear.push(clear); sample.cipher.push(cipher); at += 6; sum += clear + cipher; if (sum > sample.size) throw invalid('子样本长度超出'); } if (sum !== sample.size) throw invalid('子样本不完整'); } }
    if (exact && at !== end) throw invalid('辅助记录长度无效'); return at;
  }
  function auxHeader(box, offsets) { const full = u32(box.body, box.end), version = full >>> 24, flags = full & 0xffffff; if ((flags & ~1) !== 0 || version > (offsets ? 1 : 0)) throw invalid(`${box.type} 版本不支持`); let at = box.body + 4; if (flags & 1) { if (type(at, box.end) !== 'cenc' || u32(at + 4, box.end) !== 0) throw invalid('辅助方案无效'); at += 8; } return at; }
  function auxiliary(list, desc, saiz, saio, stsc, chunks) {
    let at = auxHeader(saiz, false); const fixed = u8(at++, saiz.end); if (u32(at, saiz.end) !== list.length) throw invalid('辅助样本数量不符'); at += 4;
    if (saiz.end - at !== (fixed === 0 ? list.length : 0)) throw invalid('辅助长度无效'); const sizes = Array.from({ length: list.length }, () => fixed || u8(at++, saiz.end));
    at = auxHeader(saio, true); const offsets = count(u32(at, saio.end)); at += 4; const width = u8(saio.body, saio.end) === 0 ? 4 : 8;
    if (saio.end - at !== offsets * width || !offsets) throw invalid('辅助偏移无效'); const chunkCount = count(u32(chunks.body + 4, chunks.end)); if (offsets !== 1 && offsets !== chunkCount) throw invalid('不支持分散辅助偏移');
    let sample = 0, map = 0; const maps = count(u32(stsc.body + 4, stsc.end));
    for (let index = 0; index < offsets; index++) { let offset = width === 8 ? u64(at, saio.end) : u32(at, saio.end); at += width; let n = list.length; if (offsets !== 1) { while (map + 1 < maps && u32(stsc.body + 8 + 12 * (map + 1), stsc.end) <= index + 1) map++; n = count(u32(stsc.body + 12 + 12 * map, stsc.end)); } for (let j = 0; j < n; j++) { if (sample >= list.length) throw invalid('辅助样本不完整'); const size = sizes[sample]; bounds(offset, size); const end = offset + size; encryption(list[sample++], desc, offset, end, size > desc.ivSize, true); if (size > 0) auxRanges.push([offset, end]); offset = end; } }
    if (sample !== list.length) throw invalid('辅助样本不完整');
  }
  function track(stbl) {
    const table = nested(stbl), stsd = one(table, 'stsd', true); zero(stsd); const entries = count(u32(stsd.body + 4, stsd.end)); const sampleEntries = children(stsd.body + 8, stsd.end);
    if (sampleEntries.length !== entries || !entries) throw invalid('样本描述数量不符'); let desc = null;
    for (const entry of sampleEntries) if (['encv', 'enca'].includes(entry.type)) { if (entries !== 1) throw invalid('不支持多个样本描述'); if (desc) throw invalid('重复样本描述'); desc = description(entry); descriptions.push(desc); }
    const stsz = one(table, 'stsz'), stsc = one(table, 'stsc'), stco = one(table, 'stco'), co64 = one(table, 'co64');
    if (!desc && (!stsz || !stsc || !stco && !co64)) return;
    if (!stsz || !stsc || !stco && !co64 || stco && co64) throw invalid('样本表缺失或重复'); const chunks = stco || co64, list = samples(stsz, stsc, chunks, entries);
    if (all.length > MAX_SAMPLES - list.length) throw invalid('总样本数过多'); all.push(...list); if (!desc) return;
    for (const box of table) if (['sgpd', 'sbgp'].includes(box.type) && type(box.body + 4, box.end) === 'seig') throw invalid('不支持轮换密钥');
    const senc = one(table, 'senc'), saiz = one(table, 'saiz'), saio = one(table, 'saio');
    if (senc) { const full = u32(senc.body, senc.end); if ((full & ~2) !== 0) throw invalid('senc 版本不支持'); if (u32(senc.body + 4, senc.end) !== list.length) throw invalid('senc 样本数不符'); let at = senc.body + 8; for (const sample of list) at = encryption(sample, desc, at, senc.end, (full & 2) !== 0, false); if (at !== senc.end) throw invalid('senc 记录长度无效'); erase.push(senc); }
    else if (saiz && saio) auxiliary(list, desc, saiz, saio, stsc, chunks); else throw invalid('缺少样本加密数据');
    if (saiz) erase.push(saiz); if (saio) erase.push(saio); encrypted.push(...list);
  }
  const top = children(0, file.length); if (one(top, 'moof')) throw invalid('不支持分片 MP4'); const moov = one(top, 'moov', true);
  for (const box of top) { if (box.type === 'mdat') mdats.push(box); if (box.type === 'pssh') erase.push(box); } if (!mdats.length) throw invalid('缺少媒体数据');
  const movie = nested(moov); if (one(movie, 'mvex')) throw invalid('不支持分片 MP4');
  for (const box of movie) { if (box.type === 'pssh') erase.push(box); if (box.type !== 'trak') continue; const mdia = one(nested(box), 'mdia', true), minf = one(nested(mdia), 'minf', true), stbl = one(nested(minf), 'stbl', true); track(stbl); }
  if (!encrypted.length) throw invalid('未找到加密样本');
  all.sort((a, b) => a.offset - b.offset); let previous = -1; for (const sample of all) if (sample.size > 0) { if (sample.offset < previous) throw invalid('媒体样本重叠'); previous = sample.offset + sample.size; }
  auxRanges.sort((a, b) => a[0] - b[0]); previous = -1; for (const range of auxRanges) { if (range[0] < previous) throw invalid('辅助数据重叠'); previous = range[1]; }
  let index = 0; for (const range of auxRanges) { while (index < all.length && (all[index].size === 0 || all[index].offset + all[index].size <= range[0])) index++; if (index < all.length && all[index].size > 0 && all[index].offset < range[1]) throw invalid('辅助数据与样本重叠'); }
  for (const sample of encrypted) { const decipher = createDecipheriv('aes-128-ctr', key, sample.iv); const crypt = (at, size) => { if (!size) return; const data = decipher.update(file.subarray(at, at + size)); data.copy(file, at); }; if (!sample.clear) crypt(sample.offset, sample.size); else { let at = sample.offset; for (let index = 0; index < sample.clear.length; index++) { at += sample.clear[index]; crypt(at, sample.cipher[index]); at += sample.cipher[index]; } } decipher.final(); }
  for (const desc of descriptions) file.write(desc.codec, desc.entry.start + 4, 4, 'ascii');
  for (const box of erase) { file.write('free', box.start + 4, 4, 'ascii'); file.fill(0, box.body, box.end); }
  return file;
}

export const MAX_CENC_FILE = MAX_FILE;
