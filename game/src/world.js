// The game's rules and state, with no drawing and no browser in it: the garden
// beds, the crops growing in them, the weather, the pests, the shop and the
// season calendar. A day is a turn: the player spends energy hoeing, planting,
// watering and harvesting, then sleeps, and the night grows what was watered.
// Nothing here reads the clock or an unseeded random, so the same seed plays
// the same year.
import {
  CROPS, MAX_BEDS, MARKET, PEST_CHANCE, PEST_WITHER_DAYS, PLOTS_PER_BED,
  SEASON_DAYS, SEASONS, START_BEDS, START_COINS, START_ENERGY, YEAR_DAYS,
  cropById, upgradeById,
} from './config.js';
import { rollMarket, rollWeather } from './random.js';

export const EVENT_HARVEST = 1;
export const EVENT_SLEEP = 2;
export const EVENT_OVER = 4;
export const EVENT_COIN = 8;
export const EVENT_PEST = 16;

function freshPlot(bed, col) {
  return {
    bed, col, tilled: false, crop: null, growth: 0, target: 0,
    watered: false, pest: false, pestDays: 0, withered: false,
  };
}

export function createWorld(random) {
  const plots = [];
  for (let bed = 0; bed < MAX_BEDS; bed += 1) {
    for (let col = 0; col < PLOTS_PER_BED; col += 1) plots.push(freshPlot(bed, col));
  }

  const state = {
    day: 1,
    coins: START_COINS,
    energy: START_ENERGY,
    beds: START_BEDS,
    weather: 'sunny',
    market: {},
    seedInv: {},
    harvestInv: {},
    upgrades: {},
    tool: 'water',
    seed: 'turnip',
    harvested: 0,
    earned: 0,
    sold: 0,
    over: false,
    message: '',
    plots,
  };
  for (const crop of CROPS) {
    state.seedInv[crop.id] = 0;
    state.harvestInv[crop.id] = 0;
    state.market[crop.id] = 1;
  }
  // The first morning starts the player off with a few seeds in hand, so the
  // very first day already teaches plant, water and wait.
  state.seedInv.turnip = 8;
  state.seedInv.pea = 4;

  function seasonIndex() {
    return Math.min(SEASONS.length - 1, Math.floor((state.day - 1) / SEASON_DAYS));
  }

  function dayInSeason() {
    return ((state.day - 1) % SEASON_DAYS) + 1;
  }

  function daysLeftInSeason() {
    return SEASON_DAYS - dayInSeason();
  }

  function hasUpgrade(id) {
    return (state.upgrades[id] ?? 0) > 0;
  }

  function plotAt(bed, col) {
    if (bed < 0 || bed >= MAX_BEDS || col < 0 || col >= PLOTS_PER_BED) return null;
    return plots[bed * PLOTS_PER_BED + col];
  }

  function isRipe(plot) {
    return plot.crop !== null && !plot.withered && plot.growth >= plot.target;
  }

  function canPlantCrop(crop) {
    return hasUpgrade('greenhouse') || crop.season === seasonIndex();
  }

  function reset() {
    for (const plot of plots) {
      plot.tilled = false;
      plot.crop = null;
      plot.growth = 0;
      plot.target = 0;
      plot.watered = false;
      plot.pest = false;
      plot.pestDays = 0;
      plot.withered = false;
    }
    state.day = 1;
    state.coins = START_COINS;
    state.energy = START_ENERGY;
    state.beds = START_BEDS;
    state.weather = 'sunny';
    state.tool = 'water';
    state.seed = 'turnip';
    state.harvested = 0;
    state.earned = 0;
    state.sold = 0;
    state.over = false;
    state.message = 'Welcome to Sungrove! Till a plot, plant a seed, water it.';
    for (const crop of CROPS) {
      state.seedInv[crop.id] = 0;
      state.harvestInv[crop.id] = 0;
      state.market[crop.id] = 1;
    }
    state.seedInv.turnip = 8;
    state.seedInv.pea = 4;
    state.upgrades = {};
  }

  // One click of a tool on a plot. Returns { ok, message, events } so the caller
  // can play the right sound and show the right toast. A pest is shooed free by
  // any click on its plot; a withered crop is cleared by the hoe.
  function spendEnergy(cost) {
    if (state.energy < cost) {
      state.message = 'Out of energy! Sleep to start a fresh day.';
      return false;
    }
    state.energy -= cost;
    return true;
  }

  function neighbours(plot) {
    const out = [plot];
    const left = plotAt(plot.bed, plot.col - 1);
    const right = plotAt(plot.bed, plot.col + 1);
    if (left !== null) out.push(left);
    if (right !== null) out.push(right);
    return out;
  }

  function hoePlot(plot) {
    if (plot.withered) {
      if (!spendEnergy(1)) return { ok: false, message: state.message, events: 0 };
      // The wide hoe clears a whole row of withered crops at one swing.
      const targets = hasUpgrade('widehoe') ? neighbours(plot) : [plot];
      let cleared = 0;
      for (const target of targets) {
        if (target.withered) {
          target.withered = false;
          target.crop = null;
          target.growth = 0;
          target.target = 0;
          cleared += 1;
        }
      }
      return { ok: true, message: cleared > 1 ? `Cleared ${cleared} withered crops.` : 'Cleared the withered crop.', events: 0 };
    }
    if (plot.tilled) return { ok: false, message: 'Already tilled. Plant a seed here!', events: 0 };
    if (!spendEnergy(1)) return { ok: false, message: state.message, events: 0 };
    const targets = hasUpgrade('widehoe') ? neighbours(plot) : [plot];
    let tilled = 0;
    for (const target of targets) {
      if (!target.tilled && !target.withered && target.bed < state.beds) {
        target.tilled = true;
        tilled += 1;
      }
    }
    if (tilled === 0) return { ok: false, message: 'Nothing to till here.', events: 0 };
    return { ok: true, message: tilled > 1 ? `Tilled ${tilled} plots.` : 'Tilled the soil.', events: 0 };
  }

  function plantPlot(plot) {
    const crop = cropById(state.seed);
    if (crop === null) return { ok: false, message: 'Pick a seed first.', events: 0 };
    if (!plot.tilled) return { ok: false, message: 'Till the soil with the hoe first.', events: 0 };
    if (plot.crop !== null) return { ok: false, message: 'Something already grows here.', events: 0 };
    if (plot.withered) return { ok: false, message: 'Clear the withered crop with the hoe first.', events: 0 };
    if (!canPlantCrop(crop)) {
      return { ok: false, message: `${crop.name} only grows in ${SEASONS[crop.season].name}.`, events: 0 };
    }
    if (state.seedInv[crop.id] <= 0) {
      return { ok: false, message: `No ${crop.name} seeds left — buy more in the shop.`, events: 0 };
    }
    if (!spendEnergy(1)) return { ok: false, message: state.message, events: 0 };
    state.seedInv[crop.id] -= 1;
    plot.crop = crop.id;
    plot.growth = 0;
    plot.target = crop.grow;
    plot.watered = false;
    return { ok: true, message: `Planted ${crop.name}. Water it every day!`, events: 0 };
  }

  function waterPlot(plot) {
    if (!plot.tilled) return { ok: false, message: 'Nothing planted here to water.', events: 0 };
    if (plot.crop === null) return { ok: false, message: 'Plant a seed here first.', events: 0 };
    if (plot.withered) return { ok: false, message: 'This crop withered. Clear it with the hoe.', events: 0 };
    const targets = hasUpgrade('bigcan') ? neighbours(plot) : [plot];
    const thirsty = targets.filter((target) => target.tilled && target.crop !== null && !target.withered && !target.watered);
    if (thirsty.length === 0) return { ok: false, message: 'Already watered today.', events: 0 };
    if (!spendEnergy(1)) return { ok: false, message: state.message, events: 0 };
    for (const target of thirsty) target.watered = true;
    const watered = thirsty.length;
    return { ok: true, message: watered > 1 ? `Watered ${watered} plots.` : 'Watered. It will grow overnight.', events: 0 };
  }

  function harvestPlot(plot) {
    if (plot.crop === null) return { ok: false, message: 'Nothing to harvest here.', events: 0 };
    if (plot.withered) return { ok: false, message: 'This crop withered. Clear it with the hoe.', events: 0 };
    if (!isRipe(plot)) {
      const crop = cropById(plot.crop);
      const left = plot.target - plot.growth;
      return { ok: false, message: `${crop.name} needs ${left} more watered day${left > 1 ? 's' : ''}.`, events: 0 };
    }
    if (!spendEnergy(1)) return { ok: false, message: state.message, events: 0 };
    const crop = cropById(plot.crop);
    let count = 1;
    if (hasUpgrade('fertilizer') && random() < 0.25) count = 2;
    state.harvestInv[crop.id] += count;
    state.harvested += count;
    if (crop.regrow > 0) {
      plot.growth = 0;
      plot.target = crop.regrow;
      plot.watered = false;
    } else {
      plot.crop = null;
      plot.growth = 0;
      plot.target = 0;
      plot.watered = false;
    }
    const extra = count > 1 ? ' Double harvest!' : '';
    return {
      ok: true,
      message: `Harvested ${count} ${crop.name}${count > 1 ? 's' : ''}!${extra}`,
      events: EVENT_HARVEST,
    };
  }

  // Apply the currently selected tool to a plot. A ripe crop is harvested by any
  // click on its plot, whatever tool is in hand; a pest is shooed free by any
  // click too, because a player who spots aphids should deal with them at once.
  function applyTool(plot) {
    if (state.over) return { ok: false, message: 'The year is over — see the festival results!', events: 0 };
    if (plot.bed >= state.beds) return { ok: false, message: 'This bed is locked. Buy an Extra Bed!', events: 0 };
    if (plot.pest) {
      plot.pest = false;
      plot.pestDays = 0;
      return { ok: true, message: 'Shooed the aphids away!', events: EVENT_PEST };
    }
    if (isRipe(plot)) return harvestPlot(plot);
    if (state.tool === 'hoe') return hoePlot(plot);
    if (state.tool === 'seed') return plantPlot(plot);
    return waterPlot(plot);
  }

  // The shop: seeds by the packet, upgrades once (or twice for extra beds).
  function buySeed(cropId) {
    const crop = cropById(cropId);
    if (crop === null) return { ok: false, message: 'Unknown seed.', events: 0 };
    if (state.coins < crop.seed) return { ok: false, message: `Need ${crop.seed} coins for ${crop.name} seeds.`, events: 0 };
    state.coins -= crop.seed;
    state.seedInv[crop.id] += 1;
    state.seed = crop.id;
    return { ok: true, message: `Bought a ${crop.name} seed.`, events: EVENT_COIN };
  }

  function buyUpgrade(id) {
    const upgrade = upgradeById(id);
    if (upgrade === null) return { ok: false, message: 'Unknown upgrade.', events: 0 };
    const owned = state.upgrades[id] ?? 0;
    if (owned >= upgrade.max) return { ok: false, message: `${upgrade.name} is already maxed out.`, events: 0 };
    if (state.coins < upgrade.cost) return { ok: false, message: `Need ${upgrade.cost} coins for ${upgrade.name}.`, events: 0 };
    state.coins -= upgrade.cost;
    state.upgrades[id] = owned + 1;
    if (id === 'extrabed') state.beds = Math.min(MAX_BEDS, START_BEDS + state.upgrades[id]);
    return { ok: true, message: `Bought ${upgrade.name}!`, events: EVENT_COIN };
  }

  // Sell the whole harvest at this morning's market prices.
  function sellAll() {
    let total = 0;
    let count = 0;
    for (const crop of CROPS) {
      const held = state.harvestInv[crop.id];
      if (held <= 0) continue;
      const price = Math.max(1, Math.round(crop.sell * state.market[crop.id]));
      total += held * price;
      count += held;
      state.harvestInv[crop.id] = 0;
    }
    if (count === 0) return { ok: false, message: 'Nothing harvested to sell yet.', events: 0 };
    state.coins += total;
    state.earned += total;
    state.sold += count;
    return { ok: true, message: `Sold ${count} crops for ${total} coins!`, events: EVENT_COIN };
  }

  // Sleep: grow what was watered, roll tomorrow's weather, pests and prices,
  // water by rain and sprinkler, wither out-of-season crops at a season turn,
  // and open a fresh day with full energy. The last night ends the year.
  function sleep() {
    if (state.over) return EVENT_OVER;
    const oldSeason = seasonIndex();
    for (const plot of plots) {
      if (plot.crop === null || plot.withered) continue;
      if (plot.pest) {
        plot.pestDays += 1;
        if (plot.pestDays >= PEST_WITHER_DAYS) {
          plot.pest = false;
          plot.withered = true;
          plot.pestDays = 0;
        }
        continue;
      }
      if (plot.watered) plot.growth += 1;
      plot.watered = false;
    }
    state.day += 1;
    if (state.day > YEAR_DAYS) {
      state.over = true;
      state.message = 'The Harvest Festival is here! See how your year went.';
      return EVENT_SLEEP | EVENT_OVER;
    }
    const newSeason = seasonIndex();
    state.weather = rollWeather(random);
    for (const crop of CROPS) state.market[crop.id] = rollMarket(random, MARKET.low, MARKET.high);
    if (newSeason !== oldSeason) {
      for (const plot of plots) {
        if (plot.crop === null || plot.withered) continue;
        const crop = cropById(plot.crop);
        if (!hasUpgrade('greenhouse') && crop.season !== newSeason) {
          plot.withered = true;
          plot.pest = false;
        }
      }
      state.message = `${SEASONS[newSeason].name} has arrived! Out-of-season crops withered.`;
    } else if (state.weather === 'rainy') {
      state.message = 'Rain overnight — every plot is watered for free!';
    } else {
      state.message = `Day ${state.day} — a fresh ${SEASONS[newSeason].name} morning.`;
    }
    if (state.weather === 'rainy') {
      for (const plot of plots) if (plot.tilled && plot.crop !== null && !plot.withered) plot.watered = true;
    }
    if (hasUpgrade('sprinkler')) {
      for (const plot of plots) {
        if (plot.bed === 0 && plot.tilled && plot.crop !== null && !plot.withered) plot.watered = true;
      }
    }
    for (const plot of plots) {
      if (plot.crop !== null && !plot.withered && !plot.pest && random() < PEST_CHANCE) {
        plot.pest = true;
        plot.pestDays = 0;
      }
    }
    state.energy = START_ENERGY;
    return EVENT_SLEEP;
  }

  // The festival score: coins on hand plus the harvests behind them.
  function finalScore() {
    return state.coins + state.harvested * 5 + state.sold * 2;
  }

  function rating() {
    const score = finalScore();
    if (score >= 900) return 'Master Gardener';
    if (score >= 600) return 'Green Thumb';
    if (score >= 350) return 'Keen Grower';
    if (score >= 150) return 'Sprouting Gardener';
    return 'First-Season Gardener';
  }

  return {
    state, reset, seasonIndex, dayInSeason, daysLeftInSeason, hasUpgrade,
    plotAt, isRipe, canPlantCrop, applyTool, buySeed, buyUpgrade, sellAll,
    sleep, finalScore, rating,
  };
}
