// The market side of Sunpatch Hollow: buying seeds, selling the harvest basket at today's
// seasonal prices, one-time upgrades, garden goals with coin bonuses, and the year-end festival
// score. Everything here operates on the garden state from garden.js and reports back in plain
// results the caller turns into sound, floaters and log lines.
import { CROPS, GOALS, UPGRADES } from './config.js';
import { cropById, priceOf } from './garden.js';

function goalMetric(state, metric) {
  if (metric === 'coinsPeak') return Math.max(state.stats.coinsPeak, state.coins);
  return state.stats[metric] ?? 0;
}

/** The next three unfinished goals, in GOALS order. */
export function activeGoals(state) {
  return GOALS.filter((g) => !state.goalsDone.includes(g.id)).slice(0, 3);
}

/** Progress 0..1 toward a goal, for its bar. */
export function goalProgress(state, goal) {
  return Math.min(1, goalMetric(state, goal.metric) / goal.target);
}

/** Award any goals just completed; returns the list of newly finished goals. */
export function checkGoals(garden) {
  const { state } = garden;
  const finished = [];
  for (const goal of GOALS) {
    if (state.goalsDone.includes(goal.id)) continue;
    if (goalMetric(state, goal.metric) >= goal.target) {
      state.goalsDone.push(goal.id);
      state.coins += goal.reward;
      state.stats.coinsPeak = Math.max(state.stats.coinsPeak, state.coins);
      garden.log(`Goal complete: ${goal.name} (+${goal.reward}c bonus).`);
      finished.push(goal);
    }
  }
  return finished;
}

/** Buy one seed of a crop into the pouch. */
export function buySeed(garden, cropId) {
  const { state } = garden;
  const crop = cropById(cropId);
  if (state.coins < crop.seedPrice) return { ok: false, reason: `A ${crop.name} seed costs ${crop.seedPrice}c — sell some harvest first.` };
  state.coins -= crop.seedPrice;
  state.seeds[cropId] += 1;
  garden.log(`Bought a ${crop.name} seed for ${crop.seedPrice}c.`);
  return { ok: true };
}

/** Sell every harvested crop of one kind at today's price. */
export function sellCrop(garden, cropId) {
  const { state } = garden;
  const count = state.basket[cropId] ?? 0;
  if (count <= 0) return { ok: false, reason: `No ${cropById(cropId).name} in the basket yet.` };
  const unit = priceOf(state, cropById(cropId));
  const total = unit * count;
  state.basket[cropId] = 0;
  state.coins += total;
  state.stats.earned += total;
  state.stats.coinsPeak = Math.max(state.stats.coinsPeak, state.coins);
  garden.log(`Sold ${count} ${cropById(cropId).name} for ${total}c.`);
  return { ok: true, total, count };
}

/** Sell the whole basket at once; returns the total earned. */
export function sellAll(garden) {
  const { state } = garden;
  let total = 0;
  let count = 0;
  for (const crop of CROPS) {
    const held = state.basket[crop.id] ?? 0;
    if (held <= 0) continue;
    total += priceOf(state, crop) * held;
    count += held;
    state.basket[crop.id] = 0;
  }
  if (count === 0) return { ok: false, reason: 'The basket is empty — harvest something ripe first.' };
  state.coins += total;
  state.stats.earned += total;
  state.stats.coinsPeak = Math.max(state.stats.coinsPeak, state.coins);
  garden.log(`Sold the whole basket (${count} crops) for ${total}c.`);
  return { ok: true, total, count };
}

/** What the basket would fetch if sold right now. */
export function basketValue(state) {
  let total = 0;
  for (const crop of CROPS) total += priceOf(state, crop) * (state.basket[crop.id] ?? 0);
  return total;
}

/** Buy a one-time upgrade (Big Can, Sprinkler, Rich Soil). */
export function buyUpgrade(garden, upgradeId) {
  const { state } = garden;
  const upgrade = UPGRADES.find((u) => u.id === upgradeId);
  if (!upgrade) return { ok: false, reason: 'Unknown upgrade.' };
  if (state.upgrades[upgradeId]) return { ok: false, reason: `${upgrade.name} is already installed.` };
  if (state.coins < upgrade.price) return { ok: false, reason: `${upgrade.name} costs ${upgrade.price}c — the garden needs ${upgrade.price - state.coins}c more.` };
  state.coins -= upgrade.price;
  state.upgrades[upgradeId] = true;
  if (upgradeId === 'bigcan') state.canWater = garden.canCapacity();
  if (upgradeId === 'richsoil') {
    for (const plot of state.plots) plot.fertility = Math.max(55, plot.fertility);
  }
  garden.log(`Installed ${upgrade.name}. ${upgrade.blurb}.`);
  return { ok: true };
}

/** The running score: coins held, lifetime earnings, and goals finished. */
export function gardenScore(state) {
  return state.coins + state.stats.earned + state.goalsDone.length * 50 + basketValue(state);
}

/** Year-end festival grade from the score, with the breakdown the festival screen shows. */
export function festivalGrade(state) {
  const score = gardenScore(state);
  const grade = score >= 1600 ? 'S' : score >= 1100 ? 'A' : score >= 700 ? 'B' : score >= 400 ? 'C' : 'D';
  return {
    score,
    grade,
    coins: state.coins,
    earned: state.stats.earned,
    harvested: state.stats.harvested,
    goals: state.goalsDone.length,
    basket: basketValue(state),
  };
}
