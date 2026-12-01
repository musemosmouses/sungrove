// A small seeded random number generator (mulberry32): the same seed gives the
// same weather, pests and market prices, which is what makes the game and its
// screenshot scenes repeatable. Nothing in the game reads Math.random or the
// clock, so two runs from the same seed play out byte for byte alike.
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick one of the weighted weather kinds with the seeded random.
export function rollWeather(random) {
  const roll = random();
  if (roll < 0.62) return 'sunny';
  if (roll < 0.82) return 'rainy';
  return 'cloudy';
}

// A market multiplier for one crop on one morning, between the bounds the
// config names, drawn from the same seeded stream as the weather.
export function rollMarket(random, low, high) {
  return low + random() * (high - low);
}
