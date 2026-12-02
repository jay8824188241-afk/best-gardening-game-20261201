// The garden's rules and state, with no drawing and no browser in it: plots with soil moisture
// and fertility that carry between days, crops growing through five visible stages, weather and
// seasons, the watering can, and the clean overnight step that ends each day. Money lives in
// economy.js; this file only grows things. Every action returns a small result object so the
// caller can answer at once with sound, particles and a log line.
import { CROPS, DAYS_PER_SEASON, DAYS_PER_YEAR, GRID, PLOT_COUNT, SEASONS, START, STAGE_COUNT, WEATHERS } from './config.js';

export function cropById(id) {
  return CROPS.find((c) => c.id === id) ?? CROPS[0];
}
export function cropIndexById(id) {
  return Math.max(0, CROPS.findIndex((c) => c.id === id));
}

/** Season record for a 1-based day of the year. */
export function seasonOf(dayOfYear) {
  return SEASONS[Math.floor(((dayOfYear - 1) % DAYS_PER_YEAR) / DAYS_PER_SEASON)];
}
/** Day within its season, 1..7. */
export function dayInSeason(dayOfYear) {
  return ((dayOfYear - 1) % DAYS_PER_SEASON) + 1;
}

/** Growth stage 0..4 (Seed, Sprout, Growing, Budding, Ripe). Stage 4 means truly ripe and
 * harvestable, so the Ripe art and tag never appear before the crop can be picked. */
export function stageOf(plot) {
  if (!plot.cropId) return -1;
  if (plot.progress >= 1) return STAGE_COUNT - 1;
  return Math.min(STAGE_COUNT - 2, Math.floor(plot.progress * (STAGE_COUNT - 1)));
}
export function isRipe(plot) {
  return Boolean(plot.cropId) && plot.progress >= 1;
}

/** How fast a crop grows in a season: favourites race, winter slows all but hardy carrots. */
export function seasonGrowthFactor(crop, season) {
  if (season.id === crop.favourite) return 1.45;
  if (season.id === 'winter') return crop.winterFactor;
  return 1.0;
}

/** Today's selling price: base, lifted in its favourite season, lifted again by winter scarcity. */
export function priceOf(state, crop) {
  const season = seasonOf(state.dayOfYear);
  let factor = 1;
  if (season.id === crop.favourite) factor *= 1.3;
  if (season.id === 'winter') factor *= 1.2;
  factor *= state.priceDrift[crop.id] ?? 1;
  return Math.max(1, Math.round(crop.sellPrice * factor));
}

function emptyPlot() {
  return { cropId: null, progress: 0, moisture: START.moistureStart, fertility: START.fertilityStart, regrowsLeft: 0, thirsty: false };
}

export function createGarden(random) {
  const plots = [];
  for (let i = 0; i < PLOT_COUNT; i += 1) plots.push(emptyPlot());

  const state = {
    plots,
    day: 1,
    dayOfYear: 1,
    year: 1,
    weather: 'sunny',
    forecast: 'sunny',
    coins: START.coins,
    seeds: { ...START.seeds },
    basket: { radish: 0, carrot: 0, tulip: 0, tomato: 0, pumpkin: 0 },
    canWater: START.canCapacity,
    upgrades: { bigcan: false, sprinkler: false, richsoil: false },
    stats: { harvested: 0, watered: 0, earned: 0, pumpkins: 0, coinsPeak: START.coins, planted: 0 },
    goalsDone: [],
    priceDrift: {},
    log: ['Welcome to Sunpatch Hollow. Pick a seed, plant it, keep it watered.'],
    lastSummary: null,
    festivalSeenYear: 0,
  };

  function rollWeather(season) {
    const roll = random();
    if (roll < season.rainChance) return 'rain';
    if (season.id === 'summer' && roll > 0.93) return 'heat';
    if (roll < season.rainChance + 0.28) return 'cloudy';
    return 'sunny';
  }

  function rollPrices() {
    for (const crop of CROPS) state.priceDrift[crop.id] = 0.9 + random() * 0.25;
  }

  function log(message) {
    state.log.push(message);
    if (state.log.length > 3) state.log.shift();
  }

  function canCapacity() {
    return state.upgrades.bigcan ? START.bigCanCapacity : START.canCapacity;
  }

  function reset() {
    for (let i = 0; i < PLOT_COUNT; i += 1) plots[i] = emptyPlot();
    state.day = 1;
    state.dayOfYear = 1;
    state.year = 1;
    state.coins = START.coins;
    state.seeds = { ...START.seeds };
    state.basket = { radish: 0, carrot: 0, tulip: 0, tomato: 0, pumpkin: 0 };
    state.upgrades = { bigcan: false, sprinkler: false, richsoil: false };
    state.canWater = START.canCapacity;
    state.stats = { harvested: 0, watered: 0, earned: 0, pumpkins: 0, coinsPeak: START.coins, planted: 0 };
    state.goalsDone = [];
    state.lastSummary = null;
    state.festivalSeenYear = 0;
    state.weather = rollWeather(seasonOf(1));
    state.forecast = rollWeather(seasonOf(2));
    rollPrices();
    state.log = ['A fresh spring morning in Sunpatch Hollow. Plant something lovely.'];
  }

  /** Plant the selected crop in an empty plot. Consumes one seed from the pouch. */
  function plantSeed(index, cropId) {
    const plot = plots[index];
    if (plot.cropId) return { ok: false, reason: 'That plot is already growing something.' };
    if ((state.seeds[cropId] ?? 0) <= 0) return { ok: false, reason: `No ${cropById(cropId).name} seeds left — buy more in the market.` };
    state.seeds[cropId] -= 1;
    plot.cropId = cropId;
    plot.progress = 0.02;
    plot.regrowsLeft = cropById(cropId).regrows;
    plot.thirsty = plot.moisture < START.thirstThreshold;
    state.stats.planted += 1;
    log(`Planted ${cropById(cropId).name}. Keep its soil moist.`);
    return { ok: true, cropId };
  }

  /** Water one plot from the can. The Big Can splashes the neighbouring plots too. */
  function waterPlot(index) {
    if (state.canWater <= 0) return { ok: false, reason: 'The can is empty — refill it at the well (F).' };
    state.canWater -= 1;
    state.stats.watered += 1;
    const plot = plots[index];
    plot.moisture = Math.min(100, plot.moisture + START.waterAmount);
    plot.thirsty = false;
    const splashed = [];
    if (state.upgrades.bigcan) {
      const col = index % GRID.cols;
      const row = Math.floor(index / GRID.cols);
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const c = col + dc;
        const r = row + dr;
        if (c < 0 || c >= GRID.cols || r < 0 || r >= GRID.rows) continue;
        const n = plots[r * GRID.cols + c];
        n.moisture = Math.min(100, n.moisture + START.splashAmount);
        if (n.moisture >= START.thirstThreshold) n.thirsty = false;
        splashed.push(r * GRID.cols + c);
      }
    }
    log(`Watered plot ${index + 1}. Soil is ${Math.round(plot.moisture)}% moist.`);
    return { ok: true, splashed };
  }

  /** Refill the watering can at the well. Always free; the walk is the only cost. */
  function refillCan() {
    if (state.canWater >= canCapacity()) return { ok: false, reason: 'The can is already full.' };
    state.canWater = canCapacity();
    log('Refilled the watering can at the well.');
    return { ok: true };
  }

  /** Harvest a ripe plot into the basket. Tomatoes regrow once; soil loses a little fertility. */
  function harvestPlot(index) {
    const plot = plots[index];
    if (!plot.cropId) return { ok: false, reason: 'Nothing planted there yet.' };
    if (!isRipe(plot)) return { ok: false, reason: `${cropById(plot.cropId).name} is still ${['a seed', 'sprouting', 'growing', 'budding'][stageOf(plot)]} — not ripe yet.` };
    const crop = cropById(plot.cropId);
    state.basket[crop.id] += 1;
    state.stats.harvested += 1;
    if (crop.id === 'pumpkin') state.stats.pumpkins += 1;
    const cost = state.upgrades.richsoil ? Math.ceil(START.harvestFertilityCost / 2) : START.harvestFertilityCost;
    plot.fertility = Math.max(state.upgrades.richsoil ? 55 : 10, plot.fertility - cost);
    if (plot.regrowsLeft > 0) {
      plot.regrowsLeft -= 1;
      plot.progress = 0.78;
      log(`Picked a ${crop.name} — the vine will fruit once more.`);
      return { ok: true, cropId: crop.id, regrew: true };
    }
    plot.cropId = null;
    plot.progress = 0;
    plot.thirsty = false;
    log(`Harvested a ${crop.name} into the basket.`);
    return { ok: true, cropId: crop.id, regrew: false };
  }

  /** Clear a plot back to bare soil (the seed is lost; fertility is untouched). */
  function clearPlot(index) {
    const plot = plots[index];
    if (!plot.cropId) return { ok: false, reason: 'That plot is already bare soil.' };
    const name = cropById(plot.cropId).name;
    plot.cropId = null;
    plot.progress = 0;
    plot.thirsty = false;
    log(`Cleared the ${name}. The plot rests.`);
    return { ok: true };
  }

  /**
   * End the day cleanly: overnight, watered crops grow by their season's pace, soil dries by the
   * season and weather, fallow plots recover fertility, the sprinkler runs, prices drift, and a
   * summary reports exactly what changed before the next morning begins.
   */
  function advanceDay() {
    const season = seasonOf(state.dayOfYear);
    const weather = WEATHERS[state.weather];
    const summary = { dayEnded: state.day, seasonName: season.name, weatherName: weather.name, grew: [], ripened: [], thirsty: 0, rained: state.weather === 'rain', festival: false };

    for (let i = 0; i < PLOT_COUNT; i += 1) {
      const plot = plots[i];
      plot.moisture = Math.max(0, Math.min(100, plot.moisture - season.moistureDecay + weather.moisture));
      if (!plot.cropId) {
        plot.fertility = Math.min(100, plot.fertility + START.fallowFertilityGain);
        plot.thirsty = false;
        continue;
      }
      const crop = cropById(plot.cropId);
      const before = stageOf(plot);
      const wasRipe = isRipe(plot);
      if (plot.moisture >= START.thirstThreshold) {
        const fertilityFactor = plot.fertility >= 50 ? 1.12 : 0.85;
        plot.progress += (seasonGrowthFactor(crop, season) * weather.growth * fertilityFactor) / crop.days;
        plot.thirsty = false;
      } else {
        plot.progress += 0.08 / crop.days;
        plot.thirsty = true;
        summary.thirsty += 1;
      }
      const after = stageOf(plot);
      if (after > before) summary.grew.push({ plot: i, cropId: crop.id, stage: after });
      if (!wasRipe && isRipe(plot)) summary.ripened.push({ plot: i, cropId: crop.id });
    }

    state.day += 1;
    state.dayOfYear += 1;
    if (state.dayOfYear > DAYS_PER_YEAR) {
      state.dayOfYear = 1;
      state.year += 1;
      summary.festival = state.festivalSeenYear < state.year - 1;
      state.festivalSeenYear = state.year - 1;
    }
    state.weather = state.forecast;
    state.forecast = rollWeather(seasonOf(state.dayOfYear + 1 > DAYS_PER_YEAR ? 1 : state.dayOfYear + 1));

    if (state.weather === 'rain') {
      for (const plot of plots) plot.moisture = Math.min(100, plot.moisture + 30);
    }
    if (state.upgrades.sprinkler) {
      for (let c = 0; c < GRID.cols; c += 1) {
        const plot = plots[c];
        plot.moisture = Math.min(100, plot.moisture + 35);
        if (plot.moisture >= START.thirstThreshold) plot.thirsty = false;
      }
    }
    rollPrices();
    state.stats.coinsPeak = Math.max(state.stats.coinsPeak, state.coins);
    state.lastSummary = summary;
    log(`Day ${state.day} dawns in ${seasonOf(state.dayOfYear).name}. ${WEATHERS[state.weather].name} today.`);
    return summary;
  }

  reset();
  return { state, reset, plantSeed, waterPlot, refillCan, harvestPlot, clearPlot, advanceDay, canCapacity, log };
}
