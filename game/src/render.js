// Everything the player sees, drawn on one canvas: the garden beds with crops at
// four growth stages, the gardener with the tool in hand, the top HUD, the
// season calendar, the shop and the inventories on the right, and the title and
// festival screens. All drawing is procedural (no images), and nothing here
// depends on the clock, so the same state always paints the same frame.
import {
  CROPS, FIELD, GRID, MAX_BEDS, PALETTE, PANEL, PLOTS_PER_BED, SEASONS,
  UPGRADES, cropById, upgradeById,
} from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_OVER = 2;

export function plotRect(bed, col) {
  return {
    x: GRID.x + col * (GRID.plotW + GRID.gapX),
    y: GRID.y + bed * (GRID.plotH + GRID.gapY),
    w: GRID.plotW,
    h: GRID.plotH,
  };
}

export function plotAtPoint(x, y) {
  for (let bed = 0; bed < MAX_BEDS; bed += 1) {
    for (let col = 0; col < PLOTS_PER_BED; col += 1) {
      const rect = plotRect(bed, col);
      if (x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h) {
        return { bed, col };
      }
    }
  }
  return null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, color, align = 'left', weight = '600') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function leaf(ctx, x, y, size, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -size / 2, size / 3, size / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrop(ctx, plot, crop, rect) {
  const cx = rect.x + rect.w / 2;
  const base = rect.y + rect.h - 10;
  const frac = plot.target > 0 ? plot.growth / plot.target : 0;
  // Stage: 0 seed dots, 1 sprout, 2 bush, 3 ripe. A regrowing crop never goes
  // back to bare seeds: it keeps a sprout.
  let stage = 0;
  if (plot.growth > 0 || (crop.regrow > 0 && plot.growth === 0 && plot.target === crop.regrow)) stage = 1;
  if (frac >= 0.5 && frac < 1) stage = 2;
  if (frac >= 1) stage = 3;

  if (plot.withered) {
    ctx.strokeStyle = '#8a7a5a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 14, base);
    ctx.quadraticCurveTo(cx - 18, base - 14, cx - 26, base - 8);
    ctx.moveTo(cx + 12, base);
    ctx.quadraticCurveTo(cx + 16, base - 12, cx + 24, base - 6);
    ctx.stroke();
    text(ctx, '✕', cx, base - 12, 18, '#8a7a5a', 'center', '700');
    return;
  }

  if (stage === 0) {
    // Fresh seeds show as three little green tips poking out of the soil, so
    // a just-planted bed already reads as a crop at a glance.
    leaf(ctx, cx - 12, base - 2, 10, -0.5, crop.leaf);
    leaf(ctx, cx + 2, base - 4, 10, 0.3, crop.leaf);
    leaf(ctx, cx + 14, base - 2, 10, 0.8, crop.leaf);
    return;
  }

  const stemH = stage === 1 ? 14 : stage === 2 ? 24 : 30;
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, base);
  ctx.lineTo(cx, base - stemH);
  ctx.stroke();
  leaf(ctx, cx, base - stemH + 6, 16, -0.7, crop.leaf);
  leaf(ctx, cx, base - stemH + 6, 16, 0.7, crop.leaf);
  if (stage >= 2) {
    leaf(ctx, cx, base - stemH + 14, 18, -1.1, crop.leaf);
    leaf(ctx, cx, base - stemH + 14, 18, 1.1, crop.leaf);
  }
  if (stage === 3) {
    if (crop.id === 'pumpkin') {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.ellipse(cx, base - 8, 24, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b85c14';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 8, base - 22);
      ctx.lineTo(cx - 8, base + 4);
      ctx.moveTo(cx + 8, base - 22);
      ctx.lineTo(cx + 8, base + 4);
      ctx.stroke();
    } else if (crop.id === 'sunflower') {
      circle(ctx, cx, base - stemH - 10, 13, crop.fruit);
      circle(ctx, cx, base - stemH - 10, 6, '#6e4525');
    } else {
      circle(ctx, cx - 10, base - stemH + 2, 7, crop.fruit);
      circle(ctx, cx + 10, base - stemH - 2, 7, crop.fruit);
      circle(ctx, cx, base - stemH - 8, 7, crop.fruit);
    }
  }
}

function drawPlot(ctx, plot, locked) {
  const rect = plotRect(plot.bed, plot.col);
  if (locked) {
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = '#b9c4a8';
    ctx.lineWidth = 2;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.stroke();
    ctx.restore();
    text(ctx, '🔒', rect.x + rect.w / 2, rect.y + rect.h / 2 + 7, 20, '#9aa78a', 'center');
    return;
  }
  ctx.fillStyle = plot.watered ? PALETTE.soilWet : plot.tilled ? PALETTE.soilTilled : PALETTE.soilDry;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.bedEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (plot.tilled) {
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    for (let i = 1; i <= 2; i += 1) {
      const y = rect.y + (rect.h / 3) * i;
      ctx.beginPath();
      ctx.moveTo(rect.x + 8, y);
      ctx.lineTo(rect.x + rect.w - 8, y);
      ctx.stroke();
    }
  }
  if (plot.watered) {
    circle(ctx, rect.x + 14, rect.y + 12, 3, '#7fb3d5');
    circle(ctx, rect.x + rect.w - 16, rect.y + 16, 3, '#7fb3d5');
  }
  if (plot.crop !== null) {
    const crop = cropById(plot.crop);
    drawCrop(ctx, plot, crop, rect);
  }
  if (plot.pest) {
    circle(ctx, rect.x + rect.w - 18, rect.y + 14, 4, '#1c1c1c');
    circle(ctx, rect.x + rect.w - 30, rect.y + 22, 4, '#1c1c1c');
    circle(ctx, rect.x + rect.w - 12, rect.y + 26, 4, '#1c1c1c');
    text(ctx, '!', rect.x + rect.w - 20, rect.y - 4, 20, PALETTE.red, 'center', '800');
  }
  const ripe = plot.crop !== null && !plot.withered && plot.growth >= plot.target;
  if (ripe) {
    ctx.save();
    ctx.setLineDash([8, 5]);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    roundRect(ctx, rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, 9);
    ctx.stroke();
    ctx.restore();
    text(ctx, 'READY', rect.x + rect.w / 2, rect.y + 16, 11, PALETTE.gold, 'center', '800');
  }
}

// The gardener stands where the player last worked, holding the selected tool:
// the watering can is the one the screenshots must show in hand.
function drawGardener(ctx, gardener, tool) {
  const x = gardener.x;
  const y = gardener.y;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: green overalls.
  ctx.fillStyle = '#3d8a3d';
  roundRect(ctx, x - 11, y - 26, 22, 26, 7);
  ctx.fill();
  ctx.fillStyle = '#f2c94c';
  ctx.fillRect(x - 11, y - 26, 22, 5);
  // Head and straw hat.
  circle(ctx, x, y - 34, 11, '#f2c9a0');
  ctx.fillStyle = '#f2d06b';
  ctx.beginPath();
  ctx.ellipse(x, y - 42, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e0b93f';
  ctx.beginPath();
  ctx.arc(x, y - 42, 10, Math.PI, 0);
  ctx.fill();
  // Eyes.
  circle(ctx, x - 4, y - 35, 1.6, '#2e2118');
  circle(ctx, x + 4, y - 35, 1.6, '#2e2118');
  // The tool in hand, on the right side.
  if (tool === 'water') {
    ctx.fillStyle = '#3d7ab8';
    roundRect(ctx, x + 12, y - 22, 18, 13, 4);
    ctx.fill();
    ctx.fillStyle = '#2e5f8a';
    ctx.fillRect(x + 28, y - 26, 10, 4);
    ctx.beginPath();
    ctx.moveTo(x + 36, y - 24);
    ctx.lineTo(x + 46, y - 14);
    ctx.lineTo(x + 42, y - 10);
    ctx.lineTo(x + 32, y - 20);
    ctx.closePath();
    ctx.fill();
    circle(ctx, x + 15, y - 25, 3, '#2e5f8a');
    circle(ctx, x + 46, y - 12, 2, '#7fb3d5');
    circle(ctx, x + 42, y - 8, 2, '#7fb3d5');
  } else if (tool === 'hoe') {
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 12, y - 30);
    ctx.lineTo(x + 26, y - 2);
    ctx.stroke();
    ctx.strokeStyle = '#9aa78a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + 26, y - 2);
    ctx.lineTo(x + 34, y + 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#c9a86a';
    roundRect(ctx, x + 12, y - 22, 16, 15, 4);
    ctx.fill();
    ctx.strokeStyle = '#8a6a3a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 12, y - 22);
    ctx.lineTo(x + 20, y - 30);
    ctx.lineTo(x + 28, y - 22);
    ctx.stroke();
    circle(ctx, x + 20, y - 16, 2, '#5d8a3d');
    circle(ctx, x + 15, y - 12, 2, '#5d8a3d');
    circle(ctx, x + 25, y - 12, 2, '#5d8a3d');
  }
}

function drawHud(ctx, state, ui) {
  ctx.fillStyle = '#fff8e7';
  ctx.fillRect(0, 0, FIELD.width, 100);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, 100, FIELD.width, 3);
  text(ctx, '🌻 SUNGROVE', 24, 44, 30, PALETTE.text, 'left', '800');
  text(ctx, 'a tiny gardening year', 24, 70, 13, PALETTE.muted, 'left', '500');
  // Coins.
  circle(ctx, 300, 36, 14, PALETTE.gold);
  text(ctx, '◉', 300, 41, 15, '#8a6a00', 'center', '800');
  text(ctx, `${state.coins}`, 320, 44, 26, PALETTE.text, 'left', '800');
  text(ctx, 'coins', 320, 66, 12, PALETTE.muted, 'left', '500');
  // Day and season. Past the last day the festival screen is up, so the HUD
  // never shows a Day 29 of a 28-day year.
  const shownDay = Math.min(state.day, 28);
  const seasonIdx = Math.min(3, Math.floor((shownDay - 1) / 7));
  const seasonName = SEASONS[seasonIdx].name;
  text(ctx, `Day ${shownDay} / 28`, 430, 44, 24, PALETTE.text, 'left', '800');
  text(ctx, `${seasonName} · day ${((shownDay - 1) % 7) + 1} of 7`, 430, 66, 13, PALETTE.muted, 'left', '500');
  // Energy bar.
  text(ctx, 'Energy', 620, 30, 13, PALETTE.muted, 'left', '600');
  ctx.fillStyle = '#e8dcc0';
  roundRect(ctx, 620, 38, 130, 16, 8);
  ctx.fill();
  ctx.fillStyle = state.energy > 6 ? PALETTE.green : PALETTE.red;
  const energyW = Math.max(0, (state.energy / 20) * 130);
  if (energyW > 0) {
    roundRect(ctx, 620, 38, energyW, 16, 8);
    ctx.fill();
  }
  text(ctx, `${state.energy}/20`, 758, 52, 14, PALETTE.text, 'left', '700');
  // Weather.
  const weatherIcon = state.weather === 'rainy' ? '🌧' : state.weather === 'cloudy' ? '☁️' : '☀️';
  text(ctx, weatherIcon, 800, 46, 26, PALETTE.text, 'left', '400');
  text(ctx, state.weather, 832, 44, 14, PALETTE.text, 'left', '700');
  text(ctx, state.weather === 'rainy' ? 'free watering!' : 'water daily', 832, 64, 12, PALETTE.muted, 'left', '500');
  // Tool buttons.
  const tools = [
    { id: 'hoe', label: '🔨 Hoe', key: '1' },
    { id: 'seed', label: '🌱 Seeds', key: '2' },
    { id: 'water', label: '🚿 Water', key: '3' },
  ];
  tools.forEach((tool, i) => {
    const x = 920 + i * 92;
    const active = state.tool === tool.id;
    ctx.fillStyle = active ? '#3d8a3d' : '#efe6cf';
    roundRect(ctx, x, 22, 84, 56, 10);
    ctx.fill();
    ctx.strokeStyle = active ? '#2e6b2e' : PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, tool.label, x + 42, 48, 15, active ? '#fffdf5' : PALETTE.text, 'center', '700');
    text(ctx, `[${tool.key}]`, x + 42, 68, 11, active ? '#d8f0c8' : PALETTE.muted, 'center', '500');
  });
  // Sleep button.
  ctx.fillStyle = '#3d5a8a';
  roundRect(ctx, 1204, 22, 56, 56, 10);
  ctx.fill();
  text(ctx, '🌙', 1232, 52, 24, '#fffdf5', 'center', '400');
  text(ctx, '[S]', 1232, 70, 11, '#c8d8f0', 'center', '500');
}

// The season calendar: four rows, one per season, seven day cells each. The
// current day is ringed in gold; past days are filled; the crop names beside
// each row say what grows in that season, so the calendar is the plan.
function drawCalendar(ctx, state) {
  const x = PANEL.x;
  const y = 112;
  const w = PANEL.width;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, 128, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, '📅 SEASON CALENDAR', x + 14, y + 22, 14, PALETTE.text, 'left', '800');
  text(ctx, 'plant in-season or crops wither at the turn', x + 210, y + 22, 12, PALETTE.muted, 'left', '500');
  const shownDay = Math.min(state.day, 28);
  SEASONS.forEach((season, s) => {
    const rowY = y + 34 + s * 23;
    text(ctx, season.name, x + 14, rowY + 15, 13, season.color === '#f2b705' ? '#a88400' : season.color, 'left', '800');
    const cropsHere = CROPS.filter((crop) => crop.season === s).map((crop) => crop.name).join(' · ');
    for (let d = 0; d < 7; d += 1) {
      const day = s * 7 + d + 1;
      const cellX = x + 96 + d * 42;
      const isToday = day === shownDay;
      const isPast = day < shownDay;
      ctx.fillStyle = isToday ? PALETTE.gold : isPast ? '#e8dcc0' : season.light;
      roundRect(ctx, cellX, rowY, 38, 19, 5);
      ctx.fill();
      if (isToday) {
        ctx.strokeStyle = '#8a6a00';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      text(ctx, `${day}`, cellX + 19, rowY + 14, 12, isToday ? '#2e2118' : PALETTE.muted, 'center', isToday ? '800' : '600');
    }
    text(ctx, cropsHere, x + 388, rowY + 15, 10, PALETTE.muted, 'left', '500');
  });
}

// The shop: seeds in a two-column grid, upgrades in a two-column grid below.
// A seed button both buys and selects that seed; an upgrade button buys once.
function drawShop(ctx, state) {
  const x = PANEL.x;
  const y = 248;
  const w = PANEL.width;
  const h = 258;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, '🛒 SHOP — click to buy (seeds also select)', x + 14, y + 22, 14, PALETTE.text, 'left', '800');
  CROPS.forEach((crop, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const bx = x + 12 + col * 238;
    const by = y + 32 + row * 34;
    const affordable = state.coins >= crop.seed;
    ctx.fillStyle = state.seed === crop.id ? '#dff5c8' : '#f4ecd4';
    roundRect(ctx, bx, by, 226, 30, 7);
    ctx.fill();
    ctx.strokeStyle = state.seed === crop.id ? PALETTE.green : '#e0d3ae';
    ctx.lineWidth = state.seed === crop.id ? 2 : 1;
    ctx.stroke();
    circle(ctx, bx + 16, by + 15, 7, crop.color);
    text(ctx, crop.name, bx + 30, by + 19, 13, PALETTE.text, 'left', '700');
    text(ctx, `${crop.grow}d · sells ${crop.sell}`, bx + 108, by + 19, 11, PALETTE.muted, 'left', '500');
    text(ctx, `${crop.seed}c`, bx + 214, by + 19, 13, affordable ? PALETTE.text : PALETTE.red, 'right', '800');
  });
  text(ctx, '⬆️ UPGRADES', x + 14, y + 178, 14, PALETTE.text, 'left', '800');
  UPGRADES.forEach((upgrade, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const bx = x + 12 + col * 238;
    const by = y + 186 + row * 24;
    const owned = state.upgrades[upgrade.id] ?? 0;
    const maxed = owned >= upgrade.max;
    const affordable = state.coins >= upgrade.cost;
    ctx.fillStyle = maxed ? '#dff5c8' : '#f4ecd4';
    roundRect(ctx, bx, by, 226, 21, 6);
    ctx.fill();
    text(ctx, maxed ? `✓ ${upgrade.name}` : upgrade.name, bx + 8, by + 15, 12, PALETTE.text, 'left', '700');
    text(ctx, maxed ? (upgrade.max > 1 ? `${owned}/${upgrade.max}` : 'OWNED') : `${upgrade.cost}c`, bx + 218, by + 15, 12, maxed ? PALETTE.green : affordable ? PALETTE.text : PALETTE.red, 'right', '700');
  });
}

// The inventories: seed packets on one row, harvested crops on the next, and
// the Sell All button with the total it would pay at this morning's prices.
function drawInventory(ctx, state) {
  const x = PANEL.x;
  const y = 514;
  const w = PANEL.width;
  const h = 128;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, '🎒 SEED INVENTORY  (click a packet to select it)', x + 14, y + 22, 13, PALETTE.text, 'left', '800');
  CROPS.forEach((crop, i) => {
    const bx = x + 12 + i * 60;
    const count = state.seedInv[crop.id] ?? 0;
    ctx.fillStyle = state.seed === crop.id ? '#dff5c8' : '#f4ecd4';
    roundRect(ctx, bx, y + 30, 54, 34, 7);
    ctx.fill();
    ctx.strokeStyle = state.seed === crop.id ? PALETTE.green : '#e0d3ae';
    ctx.lineWidth = 1;
    ctx.stroke();
    circle(ctx, bx + 12, y + 47, 6, crop.color);
    text(ctx, `×${count}`, bx + 22, y + 51, 13, count > 0 ? PALETTE.text : PALETTE.muted, 'left', '800');
  });
  text(ctx, '🧺 HARVEST INVENTORY', x + 14, y + 84, 13, PALETTE.text, 'left', '800');
  let total = 0;
  CROPS.forEach((crop, i) => {
    const bx = x + 12 + i * 60;
    const count = state.harvestInv[crop.id] ?? 0;
    const price = Math.max(1, Math.round(crop.sell * (state.market[crop.id] ?? 1)));
    total += count * price;
    ctx.fillStyle = '#f4ecd4';
    roundRect(ctx, bx, y + 92, 54, 28, 7);
    ctx.fill();
    circle(ctx, bx + 12, y + 106, 6, crop.fruit);
    text(ctx, `×${count}`, bx + 22, y + 110, 13, count > 0 ? PALETTE.text : PALETTE.muted, 'left', '800');
  });
  ctx.fillStyle = total > 0 ? '#f2b705' : '#e8dcc0';
  roundRect(ctx, x + w - 128, y + 76, 116, 44, 8);
  ctx.fill();
  text(ctx, 'SELL ALL', x + w - 70, y + 95, 14, '#2e2118', 'center', '800');
  text(ctx, total > 0 ? `${total} coins` : 'nothing yet', x + w - 70, y + 112, 11, '#5d4a22', 'center', '600');
}

// The title screen: the garden behind a warm card that teaches the loop in
// three lines and one Start button.
function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(46,33,24,0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 340, 150, 600, 420, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, '🌻 SUNGROVE', 640, 220, 44, PALETTE.text, 'center', '800');
  text(ctx, 'A tiny gardening year — 28 days, 4 seasons, 8 crops', 640, 252, 16, PALETTE.muted, 'center', '500');
  const lines = [
    '🔨 Hoe a plot, 🌱 plant a seed, 🚿 water it every day.',
    'Crops grow overnight when watered. Harvest when ripe, sell, reinvest.',
    'Rain waters for free. Aphids need shooing. Out-of-season crops wither.',
    'Buy upgrades: a bigger can, a wider hoe, a sprinkler, new beds.',
    'Reach the Harvest Festival on Day 28 with the fattest purse!',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 300 + i * 28, 15, PALETTE.text, 'center', '500'));
  ctx.fillStyle = '#3d8a3d';
  roundRect(ctx, 520, 460, 240, 56, 12);
  ctx.fill();
  text(ctx, '▶  START GARDENING', 640, 496, 20, '#fffdf5', 'center', '800');
  text(ctx, 'Mouse + keyboard · 1/2/3 tools · S sleep · M mute', 640, 548, 13, PALETTE.muted, 'center', '500');
}

// The festival screen at the end of the year: what the year added up to.
function drawOver(ctx, state, world) {
  ctx.fillStyle = 'rgba(46,33,24,0.5)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 340, 140, 600, 440, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, '🎉 HARVEST FESTIVAL', 640, 210, 36, PALETTE.text, 'center', '800');
  text(ctx, `Your year in Sungrove is done — ${world.rating()}!`, 640, 244, 17, PALETTE.muted, 'center', '500');
  const rows = [
    ['Coins in purse', `${state.coins}`],
    ['Crops harvested', `${state.harvested}`],
    ['Crops sold', `${state.sold}`],
    ['Coins earned all year', `${state.earned}`],
    ['Festival score', `${world.finalScore()}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 300 + i * 34;
    text(ctx, label, 420, y, 17, PALETTE.text, 'left', '600');
    text(ctx, value, 860, y, 17, PALETTE.text, 'right', '800');
  });
  ctx.fillStyle = '#3d8a3d';
  roundRect(ctx, 520, 500, 240, 56, 12);
  ctx.fill();
  text(ctx, '↻  PLANT A NEW YEAR', 640, 536, 19, '#fffdf5', 'center', '800');
}

// Every clickable rectangle, named, so the main loop can answer a click
// without knowing the layout: tools, sleep, shop seeds, upgrades, inventory
// packets, Sell All, and the two big buttons on the title and festival screens.
export function hitZones(state, screen) {
  const zones = [];
  if (screen === SCREEN_TITLE) {
    zones.push({ kind: 'start', x: 520, y: 460, w: 240, h: 56 });
    return zones;
  }
  if (screen === SCREEN_OVER) {
    zones.push({ kind: 'again', x: 520, y: 500, w: 240, h: 56 });
    return zones;
  }
  const tools = ['hoe', 'seed', 'water'];
  tools.forEach((id, i) => zones.push({ kind: 'tool', id, x: 920 + i * 92, y: 22, w: 84, h: 56 }));
  zones.push({ kind: 'sleep', x: 1204, y: 22, w: 56, h: 56 });
  CROPS.forEach((crop, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    zones.push({ kind: 'buy-seed', id: crop.id, x: PANEL.x + 12 + col * 238, y: 248 + 32 + row * 34, w: 226, h: 30 });
  });
  UPGRADES.forEach((upgrade, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    zones.push({ kind: 'buy-upgrade', id: upgrade.id, x: PANEL.x + 12 + col * 238, y: 248 + 186 + row * 24, w: 226, h: 21 });
  });
  CROPS.forEach((crop, i) => {
    zones.push({ kind: 'select-seed', id: crop.id, x: PANEL.x + 12 + i * 60, y: 514 + 30, w: 54, h: 34 });
  });
  zones.push({ kind: 'sell', x: PANEL.x + PANEL.width - 128, y: 514 + 76, w: 116, h: 44 });
  return zones;
}

export function zoneAt(state, screen, x, y) {
  const zones = hitZones(state, screen);
  for (const zone of zones) {
    if (x >= zone.x && x < zone.x + zone.w && y >= zone.y && y < zone.y + zone.h) return zone;
  }
  return null;
}

// Paint one frame: sky, grass, beds, gardener, HUD, panel, toast, and the
// screen overlay when the game is not in play.
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = FIELD.width * dpr;
  canvas.height = FIELD.height * dpr;
  ctx.scale(dpr, dpr);

  function draw(state, screen, world, ui) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    // Sky and grass.
    const sky = ctx.createLinearGradient(0, 0, 0, 200);
    sky.addColorStop(0, PALETTE.sky);
    sky.addColorStop(1, '#d8ecf7');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 104, FIELD.width, FIELD.height - 104);
    ctx.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 24; i += 1) {
      const gx = 20 + ((i * 53) % 720);
      const gy = 640 + ((i * 29) % 60);
      ctx.beginPath();
      ctx.ellipse(gx, gy, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Garden label and beds.
    text(ctx, '🌿 YOUR GARDEN', 36, 122, 14, '#2e5a1e', 'left', '800');
    text(ctx, `Beds open: ${state.beds} of ${MAX_BEDS}`, 560, 122, 13, '#2e5a1e', 'left', '600');
    for (const plot of state.plots) {
      drawPlot(ctx, plot, plot.bed >= state.beds);
    }
    // Hover highlight on the plot under the mouse.
    if (ui.hover !== null && screen === SCREEN_PLAY) {
      const rect = plotRect(ui.hover.bed, ui.hover.col);
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      roundRect(ctx, rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2, 9);
      ctx.stroke();
      ctx.restore();
    }
    drawGardener(ctx, ui.gardener, state.tool);
    drawHud(ctx, state, ui);
    drawCalendar(ctx, state);
    drawShop(ctx, state);
    drawInventory(ctx, state);
    // Toast message along the bottom of the garden.
    if (state.message !== '') {
      ctx.fillStyle = 'rgba(46,33,24,0.75)';
      roundRect(ctx, 36, 660, 700, 40, 9);
      ctx.fill();
      text(ctx, state.message, 52, 686, 15, '#fffdf5', 'left', '600');
    }
    text(ctx, 'Click a plot to use the tool · 1/2/3 tools · S sleep · M sound', 36, 652, 12, '#2e5a1e', 'left', '600');
    if (screen === SCREEN_TITLE) drawTitle(ctx, state);
    else if (screen === SCREEN_OVER) drawOver(ctx, state, world);
  }

  return { draw };
}
