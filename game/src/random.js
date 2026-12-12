// Deterministic integer randomness; no simulation relies on Math.random or the clock.
export function hashSeed(value) {
  let hash = 2166136261;
  for (const char of String(value)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
export function createRandom(seed) {
  let state = hashSeed(seed);
  const random = () => {
    state += 0x6d2b79f5;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  random.int = (limit) => Math.floor(random() * limit);
  random.shuffle = (items) => {
    for (let i = items.length - 1; i > 0; i--) {
      const j = random.int(i + 1);
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  };
  return random;
}
export function tileVariation(seed, tile) {
  let value = Math.imul((seed ^ tile) >>> 0, 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}
