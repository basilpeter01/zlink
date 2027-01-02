const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const BASE = ALPHABET.length; // 62

export const INITIAL_ID = 62 ** 5; // 916,132,832 -> keeps existing counter intact
export const CODE_LENGTH = 6;

const MOD = 62n ** BigInt(CODE_LENGTH); // 56,800,235,584 unique 6-char codes
const SCRAMBLE_A = 35104431881n; // large multiplier coprime to 62 (not divisible by 2 or 31)
const SCRAMBLE_B = 14792841307n;

/**
 * Bijectively scrambles a sequential integer ID into [0, 62^6 - 1]
 * so consecutive counter values map to unrelated codes with zero collisions.
 */
export function scrambleId(num) {
  if (!Number.isInteger(num) || num < 0) {
    throw new Error(`Expected a non-negative integer, got: ${num}`);
  }
  return Number((BigInt(num) * SCRAMBLE_A + SCRAMBLE_B) % MOD);
}

export function encodeShortCode(num) {
  return encodeBase62(scrambleId(num)).padStart(CODE_LENGTH, ALPHABET[0]);
}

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

