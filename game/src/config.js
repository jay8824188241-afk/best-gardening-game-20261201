// Sunpatch Hollow — every tuning number, crop, season, colour and screen rectangle in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window, so no
// rule or layout below depends on the screen size. Layout helpers here are shared by the renderer
// (which draws the panels) and main.js (which hit-tests clicks against the same rectangles).

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'sunpatch-hollow.best';

/** The garden bed: 5 columns by 4 rows of plots, the hero of the screen. */
export const GRID = { cols: 5, rows: 4, x: 240, y: 118, plotW: 112, plotH: 116, gap: 12 };
export const PLOT_COUNT = GRID.cols * GRID.rows;

/** Screen regions. Top bar, season calendar strip, tool panel, bed, market panel, log bar. */
export const LAYOUT = {
  topBar: { x: 0, y: 0, w: 1280, h: 56 },
  calendar: { x: 16, y: 62, w: 1248, h: 44 },
  tools: { x: 16, y: 114, w: 208, h: 512 },
  market: { x: 864, y: 114, w: 400, h: 512 },
  log: { x: 16, y: 634, w: 1248, h: 74 },
  endDay: { x: 1108, y: 10, w: 156, h: 38 },
  pauseBtn: { x: 1036, y: 10, w: 62, h: 38 },
  muteBtn: { x: 966, y: 10, w: 62, h: 38 },
};

/** The rectangle of plot `index` (row-major) inside the bed. */
export function plotRect(index) {
  const col = index % GRID.cols;
  const row = Math.floor(index / GRID.cols);
  return {
    x: GRID.x + col * (GRID.plotW + GRID.gap),
    y: GRID.y + row * (GRID.plotH + GRID.gap),
    w: GRID.plotW,
    h: GRID.plotH,
  };
}

/** Plot index under a logical point, or -1 when the point is outside every plot. */
export function plotAt(x, y) {
  for (let i = 0; i < PLOT_COUNT; i += 1) {
    const r = plotRect(i);
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return i;
  }
  return -1;
}

export const TOOLS = ['plant', 'water', 'harvest', 'clear'];
export const TOOL_LABEL = { plant: 'Seed Pouch', water: 'Watering Can', harvest: 'Harvest Basket', clear: 'Hand Shovel' };

/** Tool card rectangles in the left panel (plant, water, harvest, clear, top to bottom). */
export function toolCardRect(toolIndex) {
  return { x: 26, y: 146 + toolIndex * 66, w: 188, h: 58 };
}
export const WELL_RECT = { x: 26, y: 420, w: 188, h: 52 };
export const CROP_CARD_RECT = { x: 26, y: 482, w: 188, h: 136 };

/** Market panel rows: seed shop rows, harvest basket rows, upgrade rows, goal rows. */
export function seedRowRect(i) { return { x: 874, y: 146 + i * 34, w: 380, h: 30 }; }
export function buySeedRect(i) { const r = seedRowRect(i); return { x: r.x + 308, y: r.y + 3, w: 64, h: 24 }; }
export function basketRowRect(i) { return { x: 874, y: 356 + i * 26, w: 380, h: 22 }; }
export function sellRect(i) { const r = basketRowRect(i); return { x: r.x + 312, y: r.y + 1, w: 60, h: 20 }; }
export const SELL_ALL_RECT = { x: 874, y: 492, w: 180, h: 30 };
export function upgradeRect(i) { return { x: 874, y: 544 + i * 27, w: 380, h: 24 }; }
export function buyUpgradeRect(i) { const r = upgradeRect(i); return { x: r.x + 300, y: r.y + 2, w: 72, h: 20 }; }

/** Seasons run 7 days each; a year is 28 days, then the garden loops into a new year. */
export const DAYS_PER_SEASON = 7;
export const DAYS_PER_YEAR = 28;
export const SEASONS = [
  { id: 'spring', name: 'Spring', color: '#7fb069', tint: '#dff0d2', moistureDecay: 26, rainChance: 0.30 },
  { id: 'summer', name: 'Summer', color: '#e9a13b', tint: '#fdeec9', moistureDecay: 38, rainChance: 0.14 },
  { id: 'autumn', name: 'Autumn', color: '#c96f2e', tint: '#f6ddc4', moistureDecay: 24, rainChance: 0.26 },
  { id: 'winter', name: 'Winter', color: '#5b8eaa', tint: '#dcebf2', moistureDecay: 15, rainChance: 0.18 },
];

/** Weather rolled each morning; tomorrow's is forecast on the calendar so planting can plan. */
export const WEATHERS = {
  sunny: { name: 'Sunny', moisture: -6, growth: 1.05 },
  cloudy: { name: 'Cloudy', moisture: 0, growth: 1.0 },
  rain: { name: 'Rain', moisture: 46, growth: 1.1 },
  heat: { name: 'Heatwave', moisture: -18, growth: 0.9 },
};

/**
 * The five crops. Each pays off on a different schedule: radishes are quick pocket money,
 * pumpkins are a slow autumn bet, tomatoes regrow once, tulips sell as bouquets, and winter
 * scarcity lifts every price — so what to plant now is a real choice against the season.
 * `stages` names the five visible growth stages the renderer draws.
 */
export const CROPS = [
  { id: 'radish', name: 'Pip Radish', days: 2, seedPrice: 4, sellPrice: 12, favourite: 'spring', winterFactor: 0.55, regrows: 0, color: '#e5638c', leaf: '#4e9b47', blurb: 'Quick and cheerful. Ready in 2 days.' },
  { id: 'carrot', name: 'Amber Carrot', days: 3, seedPrice: 6, sellPrice: 20, favourite: 'autumn', winterFactor: 0.85, regrows: 0, color: '#e8873a', leaf: '#57a64b', blurb: 'Hardy roots. Barely minds the cold.' },
  { id: 'tulip', name: 'Star Tulip', days: 3, seedPrice: 8, sellPrice: 27, favourite: 'spring', winterFactor: 0.5, regrows: 0, color: '#d94f70', leaf: '#4e9b47', blurb: 'Sold as bouquets. Loves spring.' },
  { id: 'tomato', name: 'Sun Tomato', days: 4, seedPrice: 9, sellPrice: 32, favourite: 'summer', winterFactor: 0.45, regrows: 1, color: '#d64541', leaf: '#3f8f3a', blurb: 'Regrows once after picking. Summer star.' },
  { id: 'pumpkin', name: 'Moon Pumpkin', days: 6, seedPrice: 14, sellPrice: 58, favourite: 'autumn', winterFactor: 0.6, regrows: 0, color: '#e07b2a', leaf: '#4c8a3f', blurb: 'Slow, grand, worth the wait in autumn.' },
];
export const STAGE_NAMES = ['Seed', 'Sprout', 'Growing', 'Budding', 'Ripe'];
export const STAGE_COUNT = 5;

/** One-time garden upgrades bought with coins. */
export const UPGRADES = [
  { id: 'bigcan', name: 'Big Can', price: 80, blurb: 'Can holds 14, splashes neighbours' },
  { id: 'sprinkler', name: 'Sprinkler', price: 150, blurb: 'Top row watered every morning' },
  { id: 'richsoil', name: 'Rich Soil', price: 120, blurb: 'Soil stays fertile, harvests gentler' },
];

/** Garden goals: finish one for a coin bonus, the next in line takes its place. */
export const GOALS = [
  { id: 'first-harvests', name: 'Harvest 6 crops', target: 6, reward: 40, metric: 'harvested' },
  { id: 'water-keeper', name: 'Water plots 15 times', target: 15, reward: 30, metric: 'watered' },
  { id: 'market-earner', name: 'Earn 250c from sales', target: 250, reward: 60, metric: 'earned' },
  { id: 'pumpkin-pair', name: 'Harvest 2 Moon Pumpkins', target: 2, reward: 80, metric: 'pumpkins' },
  { id: 'garden-star', name: 'Hold 500 coins at once', target: 500, reward: 100, metric: 'coinsPeak' },
  { id: 'season-keeper', name: 'Harvest 30 crops', target: 30, reward: 120, metric: 'harvested' },
];

export const START = {
  coins: 60,
  seeds: { radish: 4, carrot: 3, tulip: 2, tomato: 2, pumpkin: 1 },
  canCapacity: 8,
  bigCanCapacity: 14,
  waterAmount: 58,
  splashAmount: 20,
  moistureStart: 55,
  fertilityStart: 72,
  thirstThreshold: 25,
  harvestFertilityCost: 12,
  fallowFertilityGain: 4,
};

/** Cozy original palette: cream panels, terracotta beds, sage grass, teal watering can. */
export const PALETTE = {
  skyTop: '#bfe3f0',
  skyBottom: '#fdf3d8',
  grass: '#8fbf6f',
  grassDark: '#79aa5c',
  panel: '#fff7e6',
  panelEdge: '#a9743f',
  panelSoft: '#f3e6c8',
  ink: '#3d2b1f',
  muted: '#7a6a58',
  wood: '#8a5a33',
  woodDark: '#6f4525',
  soilDry: '#c09a67',
  soilWet: '#5d3f24',
  can: '#2a9d8f',
  canDark: '#1f7a6e',
  water: '#4aa8e0',
  coin: '#e9b949',
  coinEdge: '#b8860b',
  good: '#4e9b47',
  warn: '#d97742',
  white: '#ffffff',
};
