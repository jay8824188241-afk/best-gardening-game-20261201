// The screenshot scenes behind ?shot=garden|title|harvest|festival. Each one stages the real
// garden state deterministically (same seed, same frame): a summer bed with crops at every
// growth stage and the watering can in hand, the title over a spring garden, an autumn harvest
// with a full basket, and the year-end festival over a winter bed. Effects are spawned and
// stepped a fixed number of times so droplets and sparkles sit mid-flight in the frame.
import { STEP, plotRect } from './config.js';
import { SCREEN_FESTIVAL, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function setPlot(state, index, cropId, progress, moisture, extra = {}) {
  const plot = state.plots[index];
  plot.cropId = cropId;
  plot.progress = progress;
  plot.moisture = moisture;
  plot.fertility = extra.fertility ?? 70;
  plot.regrowsLeft = extra.regrowsLeft ?? 0;
  plot.thirsty = Boolean(extra.thirsty);
}

function stepEffects(effects, times) {
  for (let i = 0; i < times; i += 1) effects.update(STEP);
}

/** Summer day 11: every growth stage on show, can in hand over a thirsty radish. */
function stageGarden(garden, effects, random) {
  const { state } = garden;
  state.day = 11;
  state.dayOfYear = 11;
  state.year = 1;
  state.weather = 'sunny';
  state.forecast = 'rain';
  state.coins = 186;
  state.seeds = { radish: 2, carrot: 3, tulip: 1, tomato: 2, pumpkin: 2 };
  state.basket = { radish: 1, carrot: 1, tulip: 0, tomato: 1, pumpkin: 0 };
  state.canWater = 5;
  state.stats = { harvested: 7, watered: 12, earned: 140, pumpkins: 0, coinsPeak: 210, planted: 16 };
  state.goalsDone = ['first-harvests'];
  state.priceDrift = { radish: 1.02, carrot: 0.98, tulip: 1.05, tomato: 1.08, pumpkin: 1.0 };
  setPlot(state, 0, 'radish', 1.02, 70);
  setPlot(state, 1, 'carrot', 0.5, 60);
  setPlot(state, 2, 'tomato', 0.75, 55, { regrowsLeft: 1 });
  setPlot(state, 3, 'tulip', 1.05, 65);
  setPlot(state, 4, null, 0, 30);
  setPlot(state, 5, 'carrot', 0.25, 80);
  setPlot(state, 6, 'tomato', 1.03, 60, { regrowsLeft: 1 });
  setPlot(state, 7, 'pumpkin', 0.55, 50);
  setPlot(state, 8, 'radish', 0.8, 18, { thirsty: true });
  setPlot(state, 9, null, 0, 92);
  setPlot(state, 10, 'pumpkin', 0.3, 65);
  setPlot(state, 11, 'tulip', 0.55, 58);
  setPlot(state, 12, 'tomato', 0.05, 75, { regrowsLeft: 1 });
  setPlot(state, 13, 'carrot', 1.01, 62);
  setPlot(state, 14, 'radish', 0.3, 45);
  setPlot(state, 15, null, 0, 40);
  setPlot(state, 16, 'pumpkin', 0.8, 52);
  setPlot(state, 17, 'tulip', 0.04, 70);
  setPlot(state, 18, 'tomato', 0.5, 66, { regrowsLeft: 1 });
  setPlot(state, 19, 'carrot', 0.78, 48);
  state.log = ['Watered plot 10. Soil is 92% moist.', 'Plot 9 is thirsty — the can is in hand.'];
  const r = plotRect(8);
  effects.spawnWater(r.x + r.w - 52, r.y + 44, random);
  effects.spawnFloater(r.x + 38, r.y + 34, 'Watering…', '#1f7a6e');
  stepEffects(effects, 7);
  return { screen: SCREEN_PLAY, cursor: 8, tool: 'water', cropIndex: 3 };
}

/** The title over a young spring garden. */
function stageTitle(garden, effects, random) {
  const scene = stageGarden(garden, effects, random);
  const { state } = garden;
  state.day = 3;
  state.dayOfYear = 3;
  state.weather = 'sunny';
  state.forecast = 'cloudy';
  state.coins = 74;
  state.goalsDone = [];
  state.stats = { harvested: 1, watered: 4, earned: 12, pumpkins: 0, coinsPeak: 86, planted: 9 };
  setPlot(state, 6, 'tomato', 0.72, 60, { regrowsLeft: 1 });
  setPlot(state, 13, 'carrot', 0.66, 62);
  setPlot(state, 3, 'tulip', 0.85, 65);
  state.log = ['A fresh spring morning in Sunpatch Hollow.'];
  effects.clear();
  return { ...scene, screen: SCREEN_TITLE, cursor: 6, tool: 'water', cropIndex: 0 };
}

/** Autumn day 18: ripe pumpkins, a full basket, harvest sparkles mid-burst. */
function stageHarvest(garden, effects, random) {
  const { state } = garden;
  state.day = 18;
  state.dayOfYear = 18;
  state.year = 1;
  state.weather = 'cloudy';
  state.forecast = 'sunny';
  state.coins = 342;
  state.seeds = { radish: 3, carrot: 2, tulip: 0, tomato: 1, pumpkin: 3 };
  state.basket = { radish: 2, carrot: 2, tulip: 1, tomato: 2, pumpkin: 1 };
  state.canWater = 11;
  state.upgrades.bigcan = true;
  state.stats = { harvested: 16, watered: 26, earned: 388, pumpkins: 1, coinsPeak: 342, planted: 24 };
  state.goalsDone = ['first-harvests', 'water-keeper'];
  state.priceDrift = { radish: 0.95, carrot: 1.1, tulip: 0.92, tomato: 1.0, pumpkin: 1.12 };
  setPlot(state, 0, 'pumpkin', 1.04, 58);
  setPlot(state, 1, 'carrot', 1.02, 64);
  setPlot(state, 2, 'tomato', 0.62, 55, { regrowsLeft: 0 });
  setPlot(state, 3, 'pumpkin', 1.06, 60);
  setPlot(state, 4, 'radish', 0.45, 70);
  setPlot(state, 5, 'carrot', 0.72, 52);
  setPlot(state, 6, 'pumpkin', 1.01, 57);
  setPlot(state, 7, 'tomato', 1.03, 61, { regrowsLeft: 1 });
  setPlot(state, 8, 'tulip', 0.3, 66);
  setPlot(state, 9, null, 0, 44);
  setPlot(state, 10, 'carrot', 1.0, 59);
  setPlot(state, 11, 'pumpkin', 0.8, 50);
  setPlot(state, 12, 'radish', 1.02, 68);
  setPlot(state, 13, 'tomato', 0.5, 54, { regrowsLeft: 1 });
  setPlot(state, 14, null, 0, 80);
  setPlot(state, 15, 'carrot', 0.25, 72);
  setPlot(state, 16, 'pumpkin', 0.55, 48);
  setPlot(state, 17, 'tulip', 0.68, 56);
  setPlot(state, 18, 'radish', 0.82, 63);
  setPlot(state, 19, 'tomato', 0.9, 58, { regrowsLeft: 1 });
  state.log = ['Harvested a Moon Pumpkin into the basket.', 'Autumn favourites sell +30% today.'];
  const r = plotRect(3);
  effects.spawnHarvest(r.x + r.w / 2, r.y + 60, random);
  effects.spawnFloater(r.x + 36, r.y + 26, 'Moon Pumpkin!', '#b95e14');
  stepEffects(effects, 6);
  return { screen: SCREEN_PLAY, cursor: 3, tool: 'harvest', cropIndex: 4 };
}

/** The year-end festival over a winter bed of hardy carrots and late pumpkins. */
function stageFestival(garden, effects, random) {
  const { state } = garden;
  state.day = 29;
  state.dayOfYear = 28;
  state.year = 2;
  state.weather = 'cloudy';
  state.forecast = 'sunny';
  state.coins = 486;
  state.seeds = { radish: 5, carrot: 4, tulip: 2, tomato: 1, pumpkin: 1 };
  state.basket = { radish: 0, carrot: 3, tulip: 0, tomato: 0, pumpkin: 2 };
  state.canWater = 8;
  state.upgrades = { bigcan: true, sprinkler: true, richsoil: false };
  state.stats = { harvested: 24, watered: 41, earned: 720, pumpkins: 4, coinsPeak: 512, planted: 32 };
  state.goalsDone = ['first-harvests', 'water-keeper', 'market-earner'];
  state.priceDrift = { radish: 1.05, carrot: 1.1, tulip: 1.0, tomato: 1.12, pumpkin: 1.06 };
  setPlot(state, 0, 'carrot', 1.03, 55);
  setPlot(state, 1, null, 0, 38);
  setPlot(state, 2, 'pumpkin', 1.05, 52);
  setPlot(state, 3, 'carrot', 0.7, 58);
  setPlot(state, 4, null, 0, 42);
  setPlot(state, 5, 'carrot', 1.01, 60);
  setPlot(state, 6, 'radish', 0.5, 50);
  setPlot(state, 7, null, 0, 36);
  setPlot(state, 8, 'pumpkin', 0.85, 54);
  setPlot(state, 9, 'carrot', 0.3, 62);
  setPlot(state, 10, null, 0, 45);
  setPlot(state, 11, 'carrot', 1.02, 57);
  setPlot(state, 12, 'tulip', 0.3, 64);
  setPlot(state, 13, null, 0, 40);
  setPlot(state, 14, 'pumpkin', 1.02, 51);
  setPlot(state, 15, 'carrot', 0.62, 59);
  setPlot(state, 16, null, 0, 48);
  setPlot(state, 17, 'radish', 0.9, 53);
  setPlot(state, 18, 'carrot', 0.45, 61);
  setPlot(state, 19, null, 0, 44);
  state.log = ['The Harvest Festival judges the year.'];
  effects.clear();
  return { screen: SCREEN_FESTIVAL, cursor: 2, tool: 'harvest', cropIndex: 1 };
}

/**
 * Set the garden to the named scene (garden, title, harvest or festival; any other name is
 * garden) and return the screen and UI selection to draw with it.
 */
export function stageShot(name, garden, effects, random) {
  garden.reset();
  effects.clear();
  if (name === 'title') return stageTitle(garden, effects, random);
  if (name === 'harvest') return stageHarvest(garden, effects, random);
  if (name === 'festival') return stageFestival(garden, effects, random);
  return stageGarden(garden, effects, random);
}
