const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const BASE = ALPHABET.length; // 62

export const INITIAL_ID = 62 ** 5; // 916,132,832 -> "100000" (6 chars immediately)

export function encodeBase62(num) {
  if (!Number.isInteger(num) || num < 0) {
    throw new Error(`Expected a non-negative integer, got: ${num}`);
  }
  if (num === 0) return ALPHABET[0];

  let n = num;
  let out = '';
  while (n > 0) {
    out = ALPHABET[n % BASE] + out;
    n = Math.floor(n / BASE);
  }
  return out;
}

export function decodeBase62(str) {
  if (typeof str !== 'string' || str.length === 0) {
    throw new Error(`Expected a non-empty Base62 string, got: ${str}`);
  }

  let num = 0;
  for (const ch of str) {
    const idx = ALPHABET.indexOf(ch);
    if (idx === -1) {
      throw new Error(`Invalid Base62 character: "${ch}"`);
    }
    num = num * BASE + idx;
  }
  return num;
}

