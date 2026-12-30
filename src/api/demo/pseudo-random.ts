const FNV_OFFSET = 2_166_136_261;
const FNV_PRIME = 16_777_619;
const UINT32_RANGE = 2 ** 32;

function pseudoRandom(key: string): number {
  let hash = FNV_OFFSET;
  for (let index = 0; index < key.length; index += 1) {
    hash = Math.imul(hash ^ key.charCodeAt(index), FNV_PRIME);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return ((hash ^ (hash >>> 16)) >>> 0) / UINT32_RANGE;
}

export function pseudoRandomBetween(key: string, minimum: number, maximum: number): number {
  return minimum + pseudoRandom(key) * (maximum - minimum);
}
