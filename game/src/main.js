// Boot and the one loop for Sunpatch Hollow: input is read every frame, effects advance in fixed
// steps, and the renderer paints the garden. The game moves between title, play, paused, the
// end-of-day summary and the year-end festival. Every garden action answers at once — sound,
// particles, a floater and a log line — so planting, watering and harvesting feel immediate.
//
// ?seed=N fixes the weather and prices. ?shot=garden|title|harvest|festival (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, CROPS, GRID, LAYOUT, STEP, TOOLS, WELL_RECT, basketRowRect, buySeedRect, buyUpgradeRect, plotAt, plotRect, seedRowRect, sellRect, toolCardRect, SELL_ALL_RECT, upgradeRect } from './config.js';
import { createRandom } from './random.js';
import { createGarden } from './garden.js';
import { buySeed, buyUpgrade, checkGoals, festivalGrade, sellAll, sellCrop } from './economy.js';
import { createEffects } from './effects.js';
import { createAudio } from './audio.js';
import { ACTION, createInput } from './input.js';
import { OVERLAY_BUTTONS, SCREEN_FESTIVAL, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SUMMARY, SCREEN_TITLE, createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const SHOT_TIME = 2.5;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const garden = createGarden(random);
const effects = createEffects();
const audio = createAudio();
const renderer = createRenderer(canvas);

const ui = {
  screen: SCREEN_TITLE,
  cursor: 12,
  hoverPlot: -1,
  tool: 'plant',
  cropIndex: 0,
  muted: false,
  best: readBest(),
  restartArmed: false,
};
let restartArmUntil = 0;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function announce(message) {
  status.textContent = message;
}

function inside(rect, p) {
  return p.x >= rect.x && p.x < rect.x + rect.w && p.y >= rect.y && p.y < rect.y + rect.h;
}

function plotCentre(index) {
  const r = plotRect(index);
  return { x: r.x + r.w / 2, y: r.y + r.h - 40 };
}

function celebrateGoals() {
  const finished = checkGoals(garden);
  for (const goal of finished) {
    audio.play('goal');
    const c = plotCentre(ui.cursor);
    effects.spawnFloater(c.x, c.y - 50, `Goal +${goal.reward}c`, '#4e9b47');
    announce(`Goal complete: ${goal.name}. Bonus ${goal.reward} coins.`);
  }
}

function fail(result) {
  garden.log(result.reason);
  audio.play('error');
  announce(result.reason);
}

/** Apply the tool in hand to a plot: plant, water, harvest or clear — answered immediately. */
function applyToolAt(index) {
  ui.cursor = index;
  const crop = CROPS[ui.cropIndex];
  const centre = plotCentre(index);
  if (ui.tool === 'plant') {
    const result = garden.plantSeed(index, crop.id);
    if (!result.ok) { fail(result); return; }
    audio.play('plant');
    effects.spawnPlant(centre.x, centre.y + 10, random);
    effects.spawnFloater(centre.x, centre.y - 30, crop.name, '#4e9b47');
    announce(`Planted ${crop.name} in plot ${index + 1}.`);
  } else if (ui.tool === 'water') {
    const result = garden.waterPlot(index);
    if (!result.ok) { fail(result); return; }
    audio.play('water');
    const r = plotRect(index);
    effects.spawnWater(r.x + r.w - 40, r.y + 42, random);
    announce(`Watered plot ${index + 1}. Can has ${garden.state.canWater} left.`);
  } else if (ui.tool === 'harvest') {
    const result = garden.harvestPlot(index);
    if (!result.ok) { fail(result); return; }
    audio.play('harvest');
    effects.spawnHarvest(centre.x, centre.y, random);
    effects.spawnFloater(centre.x, centre.y - 34, result.regrew ? 'Picked — regrows!' : 'Harvested!', '#b95e14');
    announce(`Harvested plot ${index + 1} into the basket.`);
  } else {
    const result = garden.clearPlot(index);
    if (!result.ok) { fail(result); return; }
    audio.play('click');
    announce(`Cleared plot ${index + 1}.`);
  }
  celebrateGoals();
}

function startGame() {
  garden.reset();
  effects.clear();
  ui.screen = SCREEN_PLAY;
  ui.cursor = 12;
  ui.tool = 'plant';
  ui.cropIndex = 0;
  ui.restartArmed = false;
  announce('Playing. Plant seeds, water them, harvest when ripe.');
}

function endDay() {
  const summary = garden.advanceDay();
  audio.play('dayEnd');
  ui.screen = SCREEN_SUMMARY;
  celebrateGoals();
  announce(`Day ${summary.dayEnded} ended. ${summary.ripened.length} crops ripened.`);
}

function continueFromSummary() {
  if (garden.state.lastSummary?.festival) {
    ui.screen = SCREEN_FESTIVAL;
    const result = festivalGrade(garden.state);
    if (result.score > ui.best) {
      ui.best = result.score;
      saveBest(result.score);
    }
    audio.play('goal');
    announce(`Harvest Festival. Grade ${result.grade}, score ${result.score}.`);
  } else {
    ui.screen = SCREEN_PLAY;
    announce(`Day ${garden.state.day}. ${garden.state.log[garden.state.log.length - 1]}`);
  }
}

function handlePlayClick(p) {
  if (inside(LAYOUT.endDay, p)) { endDay(); return; }
  if (inside(LAYOUT.pauseBtn, p)) { ui.screen = SCREEN_PAUSED; announce('Paused.'); return; }
  if (inside(LAYOUT.muteBtn, p)) { ui.muted = audio.toggleMute(); return; }
  const plot = plotAt(p.x, p.y);
  if (plot >= 0) { applyToolAt(plot); return; }
  for (let i = 0; i < TOOLS.length; i += 1) {
    if (inside(toolCardRect(i), p)) {
      ui.tool = TOOLS[i];
      audio.play('click');
      announce(`${TOOLS[i]} tool in hand.`);
      return;
    }
  }
  if (inside(WELL_RECT, p)) {
    const result = garden.refillCan();
    if (result.ok) audio.play('refill'); else fail(result);
    return;
  }
  for (let i = 0; i < CROPS.length; i += 1) {
    if (inside(buySeedRect(i), p)) {
      const result = buySeed(garden, CROPS[i].id);
      if (result.ok) audio.play('coin'); else fail(result);
      return;
    }
    if (inside(seedRowRect(i), p)) {
      ui.cropIndex = i;
      ui.tool = 'plant';
      audio.play('click');
      announce(`${CROPS[i].name} seeds in hand.`);
      return;
    }
    if (inside(sellRect(i), p)) {
      const result = sellCrop(garden, CROPS[i].id);
      if (result.ok) { audio.play('coin'); effects.spawnFloater(1064, 380 + i * 26, `+${result.total}c`, '#b8860b'); celebrateGoals(); }
      else fail(result);
      return;
    }
    if (inside(basketRowRect(i), p)) { ui.cropIndex = i; return; }
  }
  if (inside(SELL_ALL_RECT, p)) {
    const result = sellAll(garden);
    if (result.ok) { audio.play('coin'); effects.spawnFloater(964, 500, `+${result.total}c`, '#b8860b'); celebrateGoals(); }
    else fail(result);
    return;
  }
  for (let i = 0; i < 3; i += 1) {
    if (inside(buyUpgradeRect(i), p) || inside(upgradeRect(i), p)) {
      const ids = ['bigcan', 'sprinkler', 'richsoil'];
      const result = buyUpgrade(garden, ids[i]);
      if (result.ok) { audio.play('goal'); celebrateGoals(); } else fail(result);
      return;
    }
  }
}

function handleClick(p) {
  audio.unlock();
  if (ui.screen === SCREEN_TITLE) {
    if (inside(OVERLAY_BUTTONS.titleStart, p)) startGame();
    return;
  }
  if (ui.screen === SCREEN_PAUSED) {
    ui.screen = SCREEN_PLAY;
    announce('Playing.');
    return;
  }
  if (ui.screen === SCREEN_SUMMARY) {
    if (inside(OVERLAY_BUTTONS.summaryContinue, p)) continueFromSummary();
    return;
  }
  if (ui.screen === SCREEN_FESTIVAL) {
    if (inside(OVERLAY_BUTTONS.festivalContinue, p)) {
      ui.screen = SCREEN_PLAY;
      announce(`Year ${garden.state.year} begins.`);
    } else if (inside(OVERLAY_BUTTONS.festivalRestart, p)) {
      startGame();
    }
    return;
  }
  handlePlayClick(p);
}

function handleAction(action) {
  audio.unlock();
  if (action.type === 'tool') {
    if (ui.screen === SCREEN_PLAY) {
      ui.tool = action.tool;
      audio.play('click');
    }
    return;
  }
  if (action.type === ACTION.CYCLE_TOOL) {
    if (ui.screen === SCREEN_PLAY) ui.tool = TOOLS[(TOOLS.indexOf(ui.tool) + 1) % TOOLS.length];
    return;
  }
  if (action.type === ACTION.MUTE) { ui.muted = audio.toggleMute(); return; }
  if (action.type === ACTION.PAUSE) {
    if (ui.screen === SCREEN_PLAY) { ui.screen = SCREEN_PAUSED; announce('Paused.'); }
    else if (ui.screen === SCREEN_PAUSED) { ui.screen = SCREEN_PLAY; announce('Playing.'); }
    return;
  }
  if (action.type === ACTION.RESTART) {
    if (ui.screen === SCREEN_TITLE) return;
    const now = performance.now();
    if (ui.restartArmed && now < restartArmUntil) {
      startGame();
    } else {
      ui.restartArmed = true;
      restartArmUntil = now + 3000;
      announce('Press R again to restart the garden.');
    }
    return;
  }
  if (action.type === ACTION.APPLY) {
    if (ui.screen === SCREEN_TITLE) startGame();
    else if (ui.screen === SCREEN_SUMMARY) continueFromSummary();
    else if (ui.screen === SCREEN_FESTIVAL) { ui.screen = SCREEN_PLAY; announce(`Year ${garden.state.year} begins.`); }
    else if (ui.screen === SCREEN_PAUSED) { ui.screen = SCREEN_PLAY; announce('Playing.'); }
    else applyToolAt(ui.cursor);
    return;
  }
  if (action.type === ACTION.END_DAY) {
    if (ui.screen === SCREEN_PLAY) endDay();
    else if (ui.screen === SCREEN_SUMMARY) continueFromSummary();
    return;
  }
  if (action.type === ACTION.REFILL && ui.screen === SCREEN_PLAY) {
    const result = garden.refillCan();
    if (result.ok) audio.play('refill'); else fail(result);
  }
}

function handleMove([dc, dr]) {
  if (ui.screen !== SCREEN_PLAY) return;
  const col = Math.min(GRID.cols - 1, Math.max(0, (ui.cursor % GRID.cols) + dc));
  const row = Math.min(GRID.rows - 1, Math.max(0, Math.floor(ui.cursor / GRID.cols) + dr));
  ui.cursor = row * GRID.cols + col;
}

function runShot(name) {
  const scene = stageShot(name, garden, effects, random);
  ui.screen = scene.screen;
  ui.cursor = scene.cursor;
  ui.tool = scene.tool;
  ui.cropIndex = scene.cropIndex;
  let painted = 0;
  function paint() {
    renderer.draw(garden.state, ui, effects, SHOT_TIME);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.view);
  let accumulator = 0;
  let last = performance.now();
  let time = 0;

  function frame(now) {
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    for (const p of input.takeClicks()) handleClick(p);
    for (const action of input.takeActions()) handleAction(action);
    for (const pick of input.takeCropPicks()) {
      if (ui.screen === SCREEN_PLAY) {
        ui.cropIndex = pick;
        ui.tool = 'plant';
        audio.play('click');
      }
    }
    for (const move of input.takeMoves()) handleMove(move);
    const hover = input.hoverPoint();
    ui.hoverPlot = hover ? plotAt(hover.x, hover.y) : -1;
    if (ui.restartArmed && performance.now() > restartArmUntil) ui.restartArmed = false;

    if (ui.screen !== SCREEN_PAUSED) {
      accumulator += dt;
      while (accumulator >= STEP) {
        effects.update(STEP);
        accumulator -= STEP;
      }
      time += dt;
    }
    renderer.draw(garden.state, ui, effects, time);
    requestAnimationFrame(frame);
  }
  announce('Sunpatch Hollow. Press Space to start gardening.');
  requestAnimationFrame(frame);
}

// A small handle for local playtests (not used by the game itself).
window.__sunpatch = { garden, ui, applyToolAt, endDay, startGame };

if (shot) runShot(shot);
else runGame();
