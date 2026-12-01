// Boot and the one loop: input is read every frame, the gardener eases toward
// the mouse, and the renderer paints what is there. The game moves between
// three screens: title, play and the Harvest Festival.
// ?seed=N fixes the weather, pests and market. ?shot=start|play|harvest|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { FIELD, STEP, cropById } from './config.js';
import { createRandom } from './random.js';
import { EVENT_COIN, EVENT_HARVEST, EVENT_OVER, EVENT_PEST, EVENT_SLEEP, createWorld } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, createRenderer, plotAtPoint, zoneAt } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261201;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

const ui = {
  gardener: { x: 400, y: 300 },
  target: { x: 400, y: 300 },
  hover: null,
  cursor: { bed: 0, col: 0 },
};

function announce(message) {
  status.textContent = message;
}

function soundFor(result, events) {
  if (result !== null && !result.ok) {
    audio.play('error');
    return;
  }
  if (events & EVENT_OVER) {
    audio.play('win');
    return;
  }
  if (events & EVENT_HARVEST) audio.play('harvest');
  else if (events & EVENT_COIN) audio.play('coin');
  else if (events & EVENT_PEST) audio.play('pest');
  else if (events & EVENT_SLEEP) audio.play('sleep');
  else if (result !== null && result.ok) {
    if (world.state.tool === 'hoe') audio.play('hoe');
    else if (world.state.tool === 'seed') audio.play('plant');
    else audio.play('water');
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  ui.gardener = { x: scene.gardener.x, y: scene.gardener.y };
  ui.target = { x: scene.gardener.x, y: scene.gardener.y };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, world, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let last = performance.now();

  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    ui.gardener = { x: 400, y: 300 };
    ui.target = { x: 400, y: 300 };
    announce('Playing. Till a plot, plant a seed, water it every day.');
  }

  function sleepDay() {
    const events = world.sleep();
    soundFor(null, events);
    if (events & EVENT_OVER) {
      screen = SCREEN_OVER;
      announce(`Harvest Festival! Score ${world.finalScore()}. ${world.rating()}.`);
    } else {
      announce(world.state.message);
    }
  }

  function useToolAt(bed, col) {
    const plot = world.plotAt(bed, col);
    if (plot === null) return;
    const result = world.applyTool(plot);
    soundFor(result, result.events);
    announce(result.message);
    ui.gardener = { x: 36 + col * 116 + 52, y: 128 + bed * 86 + 62 };
    ui.target = { x: ui.gardener.x, y: ui.gardener.y };
  }

  function handleClick(click) {
    audio.unlock();
    const zone = zoneAt(world.state, screen, click.x, click.y);
    if (zone !== null) {
      if (zone.kind === 'start') {
        audio.play('click');
        startGame();
      } else if (zone.kind === 'again') {
        audio.play('click');
        startGame();
      } else if (zone.kind === 'tool') {
        world.state.tool = zone.id;
        audio.play('click');
        announce(`${zone.id === 'hoe' ? 'Hoe' : zone.id === 'seed' ? 'Seeds' : 'Watering can'} in hand.`);
      } else if (zone.kind === 'sleep') {
        sleepDay();
      } else if (zone.kind === 'buy-seed') {
        const result = world.buySeed(zone.id);
        soundFor(result, result.events);
        announce(result.message);
      } else if (zone.kind === 'buy-upgrade') {
        const result = world.buyUpgrade(zone.id);
        soundFor(result, result.events);
        announce(result.message);
      } else if (zone.kind === 'select-seed') {
        world.state.seed = zone.id;
        world.state.tool = 'seed';
        audio.play('click');
        announce(`${cropById(zone.id).name} seeds selected.`);
      } else if (zone.kind === 'sell') {
        const result = world.sellAll();
        soundFor(result, result.events);
        announce(result.message);
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const plot = plotAtPoint(click.x, click.y);
    if (plot !== null) useToolAt(plot.bed, plot.col);
  }

  function handleKeys() {
    for (const key of input.takeKeys()) {
      if (key === '1') {
        world.state.tool = 'hoe';
        audio.play('click');
      } else if (key === '2') {
        world.state.tool = 'seed';
        audio.play('click');
      } else if (key === '3') {
        world.state.tool = 'water';
        audio.play('click');
      } else if (key === 's') {
        if (screen === SCREEN_PLAY) sleepDay();
      } else if (key === 'm') {
        const muted = audio.toggleMute();
        announce(muted ? 'Sound off.' : 'Sound on.');
      } else if (key === ' ' || key === 'enter') {
        if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
        else useToolAt(ui.cursor.bed, ui.cursor.col);
      } else if (key === 'arrowleft') {
        ui.cursor.col = Math.max(0, ui.cursor.col - 1);
      } else if (key === 'arrowright') {
        ui.cursor.col = Math.min(5, ui.cursor.col + 1);
      } else if (key === 'arrowup') {
        ui.cursor.bed = Math.max(0, ui.cursor.bed - 1);
      } else if (key === 'arrowdown') {
        ui.cursor.bed = Math.min(5, ui.cursor.bed + 1);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    for (const click of input.takeClicks()) handleClick(click);
    handleKeys();
    const mouse = input.mousePosition();
    if (mouse.inside) {
      ui.target = { x: mouse.x, y: mouse.y };
      const plot = plotAtPoint(mouse.x, mouse.y);
      ui.hover = plot;
    } else {
      ui.hover = null;
    }
    if (screen === SCREEN_PLAY) {
      ui.cursor = ui.hover !== null ? ui.hover : ui.cursor;
      // The gardener eases toward the mouse: a visual follow, never a rule.
      const ease = 1 - Math.pow(0.001, dt);
      ui.gardener.x += (ui.target.x - ui.gardener.x) * ease;
      ui.gardener.y += (ui.target.y - ui.gardener.y) * ease;
    }
    renderer.draw(world.state, screen, world, ui);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) announce('Paused — the garden waits for you.');
  });

  announce('Sungrove. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
