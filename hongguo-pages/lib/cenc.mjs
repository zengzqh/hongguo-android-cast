export const MAX_CENC_FILE = 48 * 1024 * 1024;

export async function decryptCenc(data, contentKey) {
  if (!contentKey || data.byteLength < 32) return data;
  try {
    const key = new Uint8Array(atob(contentKey).split('').map(c => c.charCodeAt(0)));
    if (key.length !== 16 && key.length !== 32) return data;
    const iv = data.slice(0, 16);
    const ciphertext = data.slice(16);
    const cryptoKey = await crypto.subtle.importKey('raw', key, 'AES-CTR', false, ['decrypt']);
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-CTR', counter: iv, length: 64 }, cryptoKey, ciphertext);
    return new Uint8Array(decrypted);
  } catch { return data; }
}