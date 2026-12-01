// The screenshot scenes behind ?shot=start|play|harvest|end. Each one plays the
// real rules forward from a fresh world for a fixed number of days, steered by
// a simple gardener bot (till, plant in-season seeds, water everything, harvest
// what is ripe, sell when the basket is full, sleep), so the frame is what a
// short game really looks like and the same seed always gives the same frame.
// The bot never touches the mouse or the clock: it calls the world's own
// actions, which is exactly what a player does.
import { CROPS, PLOTS_PER_BED, START_ENERGY } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const START_DAYS = 0;
const PLAY_DAYS = 11;
const HARVEST_DAYS = 17;
const END_DAYS = 27;

// One day of bot play, in the order a good player works: harvest what ripened
// first, water everything planted, buy the tools that save energy, stock seeds,
// then till and plant with whatever energy is left, and sell a full basket.
// Exported so a test harness can step it day by day.
export function botDay(world) {
  const state = world.state;
  const season = world.seasonIndex();
  const inSeason = CROPS.filter((crop) => crop.season === season);

  // Harvest first: ripe crops pay the day, and a harvested bed is free again.
  for (const plot of state.plots) {
    if (plot.bed >= state.beds) continue;
    if (plot.crop !== null && world.isRipe(plot) && state.energy > 0) {
      world.applyTool(plot);
    }
  }
  // Water everything planted (the can covers three plots once it is big).
  for (const plot of state.plots) {
    if (plot.bed >= state.beds) continue;
    if (plot.crop !== null && !plot.withered && !plot.watered && state.energy > 0) {
      state.tool = 'water';
      world.applyTool(plot);
    }
  }
  // Tools before seeds: a wide hoe and a big can triple the day's work. The
  // reserve is large on purpose: an upgrade must never eat the coins the next
  // season's seeds need, or the farm stalls for days with empty beds.
  const want = ['widehoe', 'bigcan', 'sprinkler', 'extrabed', 'fertilizer', 'greenhouse'];
  for (const id of want) {
    const owned = state.upgrades[id] ?? 0;
    const cost = { widehoe: 100, bigcan: 120, sprinkler: 180, extrabed: 150, fertilizer: 140, greenhouse: 200 }[id];
    if (owned === 0 && state.coins >= cost + 100) {
      world.buyUpgrade(id);
      break;
    }
  }
  // Stock up: six seeds of each in-season crop while the purse allows it, so
  // a full bed can be planted without another trip to the shop. The reserve is
  // small on purpose: seeds in the ground earn, coins in the purse do not.
  for (const crop of inSeason) {
    while (state.seedInv[crop.id] < 6 && state.coins >= crop.seed + 10) {
      const bought = world.buySeed(crop.id);
      if (!bought.ok) break;
    }
  }
  // Till and plant with the energy that is left, bed by bed.
  for (let bed = 0; bed < state.beds; bed += 1) {
    for (let col = 0; col < PLOTS_PER_BED; col += 1) {
      const plot = world.plotAt(bed, col);
      if (plot === null || state.energy <= 0) continue;
      if (plot.withered) {
        state.tool = 'hoe';
        world.applyTool(plot);
        continue;
      }
      if (!plot.tilled) {
        state.tool = 'hoe';
        world.applyTool(plot);
        if (!plot.tilled || state.energy <= 0) continue;
      }
      if (plot.crop === null) {
        const pick = inSeason.find((crop) => state.seedInv[crop.id] > 0);
        if (pick === undefined) continue;
        state.seed = pick.id;
        state.tool = 'seed';
        world.applyTool(plot);
        if (plot.crop !== null && !plot.watered && state.energy > 0) {
          state.tool = 'water';
          world.applyTool(plot);
        }
      }
    }
    if (state.energy <= 0) break;
  }
  // Sell once the basket holds a couple of crops, so coins keep flowing back
  // into seeds instead of sitting in the basket.
  let held = 0;
  for (const crop of CROPS) held += state.harvestInv[crop.id];
  if (held >= 2) world.sellAll();
}

/**
 * Set `world` to the named scene and return the screen to draw over it, the
 * gardener's place to stand, and the tool in hand. The scenes:
 * - start: Spring Day 1, a few seeds planted and watered, watering can in hand.
 * - play: Summer Day 12, beds at several growth stages, sprinkler owned.
 * - harvest: Autumn Day 18, ripe pumpkins and carrots, a full basket.
 * - end: the Harvest Festival after Day 28, with the year's totals.
 * Any other name is the start scene.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  const targetDays = name === 'play' ? PLAY_DAYS : name === 'harvest' ? HARVEST_DAYS : name === 'end' ? END_DAYS : START_DAYS;

  for (let day = 0; day < targetDays; day += 1) {
    botDay(world);
    const events = world.sleep();
    if (events & EVENT_OVER) break;
  }

  if (name === 'end') {
    // One more sleep closes the year, so the festival screen has real totals.
    if (!state.over) {
      botDay(world);
      world.sleep();
    }
    return {
      screen: SCREEN_OVER,
      gardener: { x: 400, y: 600 },
      message: state.message,
    };
  }

  if (name === 'start') {
    // Day 1 by hand: till a row, plant turnips and peas, water them, so the
    // first frame already shows the loop instead of bare dirt.
    const picks = ['turnip', 'turnip', 'pea', 'turnip', 'pea', 'turnip'];
    for (let col = 0; col < 6; col += 1) {
      const plot = world.plotAt(0, col);
      state.tool = 'hoe';
      world.applyTool(plot);
      state.seed = picks[col];
      state.tool = 'seed';
      world.applyTool(plot);
      state.tool = 'water';
      world.applyTool(plot);
    }
    state.tool = 'water';
    state.energy = START_ENERGY;
    state.message = 'Day 1 of Spring — plant, water, and watch it grow!';
    return {
      screen: SCREEN_PLAY,
      gardener: { x: 400, y: 250 },
      message: state.message,
    };
  }

  // Play and harvest scenes: the watering can in hand, standing by a ripe bed.
  state.tool = 'water';
  let ripe = null;
  for (const plot of state.plots) {
    if (plot.bed < state.beds && plot.crop !== null && world.isRipe(plot)) {
      ripe = plot;
      break;
    }
  }
  const gardener = ripe !== null
    ? { x: 36 + ripe.col * 116 + 130, y: 128 + ripe.bed * 86 + 70 }
    : { x: 400, y: 300 };
  return {
    screen: SCREEN_PLAY,
    gardener,
    message: state.message,
  };
}
