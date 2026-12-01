// Every tuning number, crop, season and upgrade in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size. A season lasts 7 days and a year 28 days, so
// every crop below fits inside the season it is sold in.
export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const SEASON_DAYS = 7;
export const YEAR_DAYS = 28;
export const START_COINS = 40;
export const START_ENERGY = 20;
export const MAX_BEDS = 6;
export const START_BEDS = 4;
export const PLOTS_PER_BED = 6;

// The garden grid: six plots a bed, six beds at most, the last two locked until
// the Extra Bed upgrade opens them.
export const GRID = { x: 36, y: 128, plotW: 104, plotH: 76, gapX: 12, gapY: 10 };

// The right-hand panel: calendar on top, shop in the middle, inventory below.
export const PANEL = { x: 764, width: 492 };
export const HUD_H = 104;

export const SEASONS = [
  { name: 'Spring', color: '#7ec850', light: '#dff5c8', days: SEASON_DAYS },
  { name: 'Summer', color: '#f2b705', light: '#fdf0b8', days: SEASON_DAYS },
  { name: 'Autumn', color: '#e07b39', light: '#fbe3cf', days: SEASON_DAYS },
  { name: 'Winter', color: '#7fb3d5', light: '#d8ecf7', days: SEASON_DAYS },
];

// One crop: season it grows in, days to ripen, days to regrow after a harvest
// (0 means plant again), seed price and sell price in coins. Growth is drawn in
// four stages: seed, sprout, growing, ripe.
export const CROPS = [
  { id: 'turnip', name: 'Turnip', season: 0, grow: 2, regrow: 0, seed: 4, sell: 12, color: '#e8e4f0', leaf: '#5da244', fruit: '#efeaf7' },
  { id: 'pea', name: 'Pea', season: 0, grow: 3, regrow: 2, seed: 6, sell: 18, color: '#4da34d', leaf: '#3d8a3d', fruit: '#7ed07e' },
  { id: 'sunflower', name: 'Sunflower', season: 1, grow: 3, regrow: 0, seed: 7, sell: 20, color: '#f2b705', leaf: '#4d8a3d', fruit: '#ffd94d' },
  { id: 'tomato', name: 'Tomato', season: 1, grow: 4, regrow: 2, seed: 9, sell: 30, color: '#d9382b', leaf: '#3d8a3d', fruit: '#ef4b3a' },
  { id: 'carrot', name: 'Carrot', season: 2, grow: 3, regrow: 0, seed: 6, sell: 22, color: '#e07b39', leaf: '#4da34d', fruit: '#f08c4d' },
  { id: 'pumpkin', name: 'Pumpkin', season: 2, grow: 6, regrow: 0, seed: 14, sell: 80, color: '#e07b39', leaf: '#3d7a2e', fruit: '#f08c2e' },
  { id: 'kale', name: 'Kale', season: 3, grow: 4, regrow: 0, seed: 8, sell: 28, color: '#2e7d5b', leaf: '#2e7d5b', fruit: '#4da37e' },
  { id: 'frostberry', name: 'Frostberry', season: 3, grow: 5, regrow: 3, seed: 12, sell: 38, color: '#7fb3d5', leaf: '#3d6a8a', fruit: '#a8d0e8' },
];

export function cropById(id) {
  for (let i = 0; i < CROPS.length; i += 1) if (CROPS[i].id === id) return CROPS[i];
  return null;
}

// Six upgrades, bought in the shop. Each one changes how a day plays: the big
// can and wide hoe work three plots at a click, the sprinkler waters the first
// bed every morning, extra beds add six plots each, fertilizer sometimes doubles
// a harvest, and the greenhouse lifts the season lock on every crop.
export const UPGRADES = [
  { id: 'bigcan', name: 'Big Watering Can', desc: 'Water 3 plots per click', cost: 120, max: 1 },
  { id: 'widehoe', name: 'Wide Hoe', desc: 'Till 3 plots per click', cost: 100, max: 1 },
  { id: 'sprinkler', name: 'Sprinkler', desc: 'Auto-waters Bed 1 each morning', cost: 180, max: 1 },
  { id: 'extrabed', name: 'Extra Bed', desc: '+6 plots (2 beds max)', cost: 150, max: 2 },
  { id: 'fertilizer', name: 'Fertilizer Bag', desc: '25% chance of a double harvest', cost: 140, max: 1 },
  { id: 'greenhouse', name: 'Greenhouse', desc: 'Plant any crop in any season', cost: 200, max: 1 },
];

export function upgradeById(id) {
  for (let i = 0; i < UPGRADES.length; i += 1) if (UPGRADES[i].id === id) return UPGRADES[i];
  return null;
}

// Weather for a day, rolled from the seeded random: rain waters every tilled plot
// for free, clouds are plain, sun is plain. Pests: a planted plot has a small
// daily chance of aphids; a pest left alone two mornings withers the crop.
export const WEATHER = {
  sunny: { name: 'Sunny', rain: false, chance: 0.62 },
  rainy: { name: 'Rainy', rain: true, chance: 0.2 },
  cloudy: { name: 'Cloudy', rain: false, chance: 0.18 },
};
export const PEST_CHANCE = 0.07;
export const PEST_WITHER_DAYS = 2;
export const DOUBLE_HARVEST_CHANCE = 0.25;

// Market prices wobble a little each morning, seeded, so selling on the right
// day pays: each crop's multiplier is drawn between these bounds.
export const MARKET = { low: 0.9, high: 1.12 };

// The three tools in hand, picked with keys 1-3 or by clicking the toolbar.
export const TOOLS = {
  hoe: { id: 'hoe', name: 'Hoe', key: '1', energy: 1 },
  seed: { id: 'seed', name: 'Seeds', key: '2', energy: 1 },
  water: { id: 'water', name: 'Watering Can', key: '3', energy: 1 },
};

export const PALETTE = {
  sky: '#bfe3f0',
  grass: '#8fce6e',
  grassDark: '#79bd58',
  soil: '#8a5a33',
  soilTilled: '#6e4525',
  soilWet: '#54371d',
  soilDry: '#a9743f',
  bedEdge: '#5d3a1e',
  panel: '#fff8e7',
  panelEdge: '#d9c48f',
  text: '#2e2118',
  muted: '#7a6a55',
  gold: '#f2b705',
  red: '#d9382b',
  green: '#3d8a3d',
  blue: '#3d7ab8',
  white: '#fffdf5',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'sungrove.best';
