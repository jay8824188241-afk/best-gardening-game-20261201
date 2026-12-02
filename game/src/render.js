// Drawing only: garden state plus UI state in, pixels out. The 1280x720 playfield is scaled to
// fit the window and centred. Everything is vector canvas art drawn in code — beds with crops at
// five growth stages, the watering can held in the gardener's hand at the cursor plot, the seed
// and harvest inventory, and the season calendar across the top — so a screenshot reads at a
// glance even when shrunk.
import {
  CROPS, CROP_CARD_RECT, DAYS_PER_SEASON, DAYS_PER_YEAR, FIELD, FONT, GRID, LAYOUT, PALETTE,
  SEASONS, STAGE_NAMES, TOOLS, TOOL_LABEL, UPGRADES, WEATHERS, WELL_RECT,
  basketRowRect, buySeedRect, buyUpgradeRect, plotRect, seedRowRect, sellRect, toolCardRect,
  SELL_ALL_RECT, upgradeRect,
} from './config.js';
import { cropById, dayInSeason, isRipe, priceOf, seasonOf, stageOf } from './garden.js';
import { activeGoals, basketValue, festivalGrade, gardenScore, goalProgress } from './economy.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_SUMMARY = 'summary';
export const SCREEN_FESTIVAL = 'festival';

/** Click targets for overlay buttons, shared with main.js hit-testing. */
export const OVERLAY_BUTTONS = {
  titleStart: { x: 490, y: 520, w: 300, h: 52 },
  summaryContinue: { x: 490, y: 520, w: 300, h: 52 },
  festivalContinue: { x: 400, y: 540, w: 220, h: 50 },
  festivalRestart: { x: 660, y: 540, w: 220, h: 50 },
};

function hexLerp(a, b, t) {
  const pa = [1, 3, 5].map((i) => Number.parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => Number.parseInt(b.slice(i, i + 2), 16));
  const mixed = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${mixed[0]},${mixed[1]},${mixed[2]})`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }
  function text(value, x, y, size, color, align = 'left', bold = false) {
    ctx.font = `${bold ? '700 ' : ''}${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }
  function panel(x, y, w, h, title) {
    rr(x, y, w, h, 12);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (title) text(title, x + 12, y + 22, 14, PALETTE.ink, 'left', true);
  }
  function button(rect, label, fill, ink = '#ffffff', size = 14) {
    rr(rect.x, rect.y, rect.w, rect.h, 8);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = 'rgba(61,43,31,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    text(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + size * 0.36, size, ink, 'center', true);
  }
  function wrapLines(value, maxChars) {
    const words = value.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      if ((line + ' ' + word).trim().length > maxChars && line) { lines.push(line); line = word; }
      else line = (line + ' ' + word).trim();
    }
    if (line) lines.push(line);
    return lines;
  }

  // ---- crop art -----------------------------------------------------------

  function leaf(x, y, len, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(len / 2, 0, len / 2, len / 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** One crop at one growth stage, rooted at (cx, groundY). Recognisable at every stage. */
  function drawCropStage(crop, stage, cx, groundY, scale, time, phase) {
    const sway = Math.sin(time * 1.4 + phase) * 0.05;
    ctx.save();
    ctx.translate(cx, groundY);
    ctx.rotate(sway);
    ctx.scale(scale, scale);
    if (stage === 0) {
      ctx.fillStyle = '#f5e6c4';
      for (const dx of [-14, 0, 14]) { ctx.beginPath(); ctx.arc(dx, -3, 4, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = crop.leaf;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -4); ctx.quadraticCurveTo(2, -12, 5, -16); ctx.stroke();
    } else if (stage === 1) {
      ctx.strokeStyle = crop.leaf;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -20); ctx.stroke();
      leaf(0, -20, 20, -0.7, crop.leaf);
      leaf(0, -20, 20, Math.PI + 0.7, crop.leaf);
    } else if (stage === 2) {
      ctx.strokeStyle = crop.leaf;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -26); ctx.stroke();
      leaf(0, -18, 30, -0.5, crop.leaf);
      leaf(0, -18, 30, Math.PI + 0.5, crop.leaf);
      leaf(0, -28, 26, -1.1, crop.leaf);
      leaf(0, -28, 26, Math.PI + 1.1, crop.leaf);
      leaf(0, -34, 22, -Math.PI / 2, crop.leaf);
    } else if (stage === 3) {
      ctx.strokeStyle = crop.leaf;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -34); ctx.stroke();
      leaf(0, -20, 36, -0.45, crop.leaf);
      leaf(0, -20, 36, Math.PI + 0.45, crop.leaf);
      leaf(0, -32, 30, -1.0, crop.leaf);
      leaf(0, -32, 30, Math.PI + 1.0, crop.leaf);
      if (crop.id === 'tulip') {
        ctx.fillStyle = crop.color;
        ctx.beginPath(); ctx.ellipse(0, -48, 9, 15, 0, 0, Math.PI * 2); ctx.fill();
      } else if (crop.id === 'tomato') {
        ctx.fillStyle = '#f2c94c';
        for (const [dx, dy] of [[-14, -40], [12, -46], [0, -34]]) { ctx.beginPath(); ctx.arc(dx, dy, 5, 0, Math.PI * 2); ctx.fill(); }
      } else if (crop.id === 'pumpkin') {
        ctx.fillStyle = '#f2994a';
        for (const [dx, dy] of [[-16, -30], [14, -36]]) { ctx.beginPath(); ctx.arc(dx, dy, 7, 0, Math.PI * 2); ctx.fill(); }
      } else if (crop.id === 'radish') {
        ctx.fillStyle = crop.color;
        ctx.beginPath(); ctx.arc(0, -4, 8, Math.PI, 0); ctx.fill();
      } else {
        ctx.fillStyle = crop.color;
        ctx.beginPath(); ctx.arc(0, -3, 7, Math.PI, 0); ctx.fill();
      }
    } else {
      // Ripe: the harvest itself, big and unmistakable.
      if (crop.id === 'radish') {
        leaf(0, -22, 34, -0.6, crop.leaf);
        leaf(0, -22, 34, Math.PI + 0.6, crop.leaf);
        leaf(0, -26, 28, -Math.PI / 2, crop.leaf);
        ctx.fillStyle = crop.color;
        ctx.beginPath(); ctx.arc(0, -10, 17, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f7c9d8';
        ctx.beginPath(); ctx.arc(-6, -16, 6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#f7c9d8'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, 12); ctx.stroke();
      } else if (crop.id === 'carrot') {
        leaf(0, -26, 36, -0.9, crop.leaf);
        leaf(0, -26, 36, Math.PI + 0.9, crop.leaf);
        leaf(0, -28, 34, -Math.PI / 2, crop.leaf);
        ctx.fillStyle = crop.color;
        for (const dx of [-16, 0, 16]) {
          ctx.beginPath();
          ctx.moveTo(dx - 10, -14); ctx.lineTo(dx + 10, -14); ctx.lineTo(dx, 8); ctx.closePath(); ctx.fill();
        }
      } else if (crop.id === 'tulip') {
        ctx.strokeStyle = crop.leaf; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -52); ctx.stroke();
        leaf(0, -16, 32, -0.5, crop.leaf);
        leaf(0, -22, 28, Math.PI + 0.5, crop.leaf);
        ctx.fillStyle = crop.color;
        for (const dx of [-11, 0, 11]) {
          ctx.beginPath(); ctx.ellipse(dx, -60, 8, 16, dx * 0.02, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#f2c94c';
        ctx.beginPath(); ctx.arc(0, -56, 4, 0, Math.PI * 2); ctx.fill();
      } else if (crop.id === 'tomato') {
        ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -58); ctx.stroke();
        leaf(0, -24, 34, -0.5, crop.leaf);
        leaf(0, -24, 34, Math.PI + 0.5, crop.leaf);
        leaf(0, -44, 28, -1.0, crop.leaf);
        leaf(0, -44, 28, Math.PI + 1.0, crop.leaf);
        for (const [dx, dy, r] of [[-18, -30, 11], [16, -38, 12], [0, -54, 10]]) {
          ctx.fillStyle = crop.color;
          ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.beginPath(); ctx.arc(dx - 3, dy - 4, r * 0.35, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        leaf(-6, -14, 38, -0.4, crop.leaf);
        leaf(6, -14, 38, Math.PI + 0.4, crop.leaf);
        ctx.fillStyle = crop.color;
        ctx.beginPath(); ctx.ellipse(0, -20, 30, 22, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#b95e14'; ctx.lineWidth = 2;
        for (const dx of [-16, -6, 6, 16]) {
          ctx.beginPath(); ctx.ellipse(dx, -20, 7, 20, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.strokeStyle = '#4c8a3f'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(0, -40); ctx.quadraticCurveTo(4, -50, 10, -50); ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** A small crop icon for inventory rows and tool cards. */
  function drawCropIcon(crop, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    const s = size / 30;
    ctx.scale(s, s);
    if (crop.id === 'radish') {
      leaf(0, -6, 16, -0.8, crop.leaf); leaf(0, -6, 16, Math.PI + 0.8, crop.leaf);
      ctx.fillStyle = crop.color; ctx.beginPath(); ctx.arc(0, 3, 9, 0, Math.PI * 2); ctx.fill();
    } else if (crop.id === 'carrot') {
      leaf(0, -6, 16, -Math.PI / 2, crop.leaf);
      ctx.fillStyle = crop.color;
      ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(8, -4); ctx.lineTo(0, 14); ctx.closePath(); ctx.fill();
    } else if (crop.id === 'tulip') {
      ctx.strokeStyle = crop.leaf; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, -4); ctx.stroke();
      ctx.fillStyle = crop.color;
      for (const dx of [-6, 0, 6]) { ctx.beginPath(); ctx.ellipse(dx, -9, 5, 9, 0, 0, Math.PI * 2); ctx.fill(); }
    } else if (crop.id === 'tomato') {
      ctx.fillStyle = crop.color; ctx.beginPath(); ctx.arc(0, 2, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = crop.leaf; ctx.beginPath(); ctx.arc(0, -9, 5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = crop.color; ctx.beginPath(); ctx.ellipse(0, 3, 14, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b95e14'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(0, 3, 5, 9, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = crop.leaf; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(2, -12); ctx.stroke();
    }
    ctx.restore();
  }

  /** The teal watering can, gripped by a gardener's hand — drawn large at the cursor plot. */
  function drawWateringCanInHand(x, y, tilt, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(scale, scale);
    // Sleeve and hand gripping the handle.
    ctx.fillStyle = '#c96f2e';
    rr(26, -30, 30, 20, 8); ctx.fill();
    ctx.fillStyle = '#f2c49b';
    ctx.beginPath(); ctx.ellipse(24, -22, 12, 9, 0.3, 0, Math.PI * 2); ctx.fill();
    // Handle.
    ctx.strokeStyle = PALETTE.canDark; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(4, -16, 17, Math.PI * 0.9, Math.PI * 2.05); ctx.stroke();
    // Body.
    rr(-26, -18, 52, 40, 9);
    ctx.fillStyle = PALETTE.can; ctx.fill();
    ctx.strokeStyle = PALETTE.canDark; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    rr(-20, -12, 12, 26, 5); ctx.fill();
    // Spout and rose head, pointing down-left toward the soil.
    ctx.fillStyle = PALETTE.can;
    ctx.beginPath();
    ctx.moveTo(-24, 2); ctx.lineTo(-56, 20); ctx.lineTo(-48, 30); ctx.lineTo(-22, 16); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PALETTE.canDark; ctx.stroke();
    ctx.fillStyle = PALETTE.canDark;
    ctx.beginPath(); ctx.ellipse(-54, 27, 8, 5, 0.7, 0, Math.PI * 2); ctx.fill();
    // Water visible in the can mouth.
    ctx.fillStyle = PALETTE.water;
    ctx.beginPath(); ctx.ellipse(4, -18, 10, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawToolInHand(tool, crop, x, y) {
    if (tool === 'water') { drawWateringCanInHand(x, y, -0.32, 0.92); return; }
    ctx.save();
    ctx.translate(x, y);
    if (tool === 'plant') {
      ctx.fillStyle = '#a9743f';
      ctx.beginPath(); ctx.ellipse(0, 6, 24, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a5a33';
      ctx.beginPath(); ctx.ellipse(0, -12, 15, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f5e6c4';
      for (const dx of [-7, 0, 7]) { ctx.beginPath(); ctx.arc(dx, -13, 3, 0, Math.PI * 2); ctx.fill(); }
      drawCropIcon(crop, 0, 8, 26);
    } else if (tool === 'harvest') {
      ctx.fillStyle = '#b98a4e';
      ctx.beginPath();
      ctx.moveTo(-26, -8); ctx.lineTo(26, -8); ctx.lineTo(18, 20); ctx.lineTo(-18, 20); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -8, 22, Math.PI, 0); ctx.stroke();
      drawCropIcon(crop, -9, -12, 22);
      drawCropIcon(CROPS[3], 10, -14, 22);
    } else {
      ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(10, -24); ctx.lineTo(-4, 8); ctx.stroke();
      ctx.fillStyle = '#9aa5b1';
      ctx.beginPath(); ctx.moveTo(-14, 4); ctx.lineTo(4, 12); ctx.lineTo(-4, 26); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  // ---- scenery --------------------------------------------------------------

  function drawBackdrop(state, time) {
    const season = seasonOf(state.dayOfYear);
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, season.tint);
    sky.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = season.id === 'winter' ? '#cfe0d8' : PALETTE.grass;
    ctx.fillRect(0, 106, FIELD.width, FIELD.height - 106);
    // Sun or clouds by weather, tucked behind the top bar's right side.
    if (state.weather === 'sunny' || state.weather === 'heat') {
      ctx.fillStyle = state.weather === 'heat' ? '#f2994a' : '#f7d154';
      ctx.beginPath(); ctx.arc(928, 34, state.weather === 'heat' ? 20 : 16, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = state.weather === 'rain' ? '#8fa3b0' : '#e8eef2';
      for (const [cx, cy, r] of [[912, 30, 16], [934, 26, 20], [956, 31, 15]]) {
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (state.weather === 'rain') {
      ctx.strokeStyle = 'rgba(74,168,224,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 60; i += 1) {
        const rx = ((i * 173 + Math.floor(time * 220)) % 1300) - 10;
        const ry = 110 + ((i * 97 + Math.floor(time * 340)) % 520);
        ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 14);
      }
      ctx.stroke();
    }
    // Season drift: petals, leaves or snow specks in the grass margins.
    const driftColor = season.id === 'spring' ? '#f4b8c9' : season.id === 'autumn' ? '#e08a3c' : season.id === 'winter' ? '#ffffff' : 'rgba(255,255,255,0)';
    if (season.id !== 'summer') {
      ctx.fillStyle = driftColor;
      for (let i = 0; i < 26; i += 1) {
        const dx = 232 + ((i * 211 + Math.floor(time * 18)) % 630);
        const dy = 116 + ((i * 131 + Math.floor(time * 26)) % 500);
        ctx.beginPath(); ctx.arc(dx, dy, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawTopBar(state, ui) {
    rr(0, 0, FIELD.width, LAYOUT.topBar.h, 0);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, LAYOUT.topBar.h - 2, FIELD.width, 2);
    text('Sunpatch Hollow', 16, 36, 24, PALETTE.ink, 'left', true);
    // Coins pill.
    rr(268, 12, 118, 34, 17);
    ctx.fillStyle = PALETTE.panelSoft; ctx.fill();
    ctx.fillStyle = PALETTE.coin;
    ctx.beginPath(); ctx.arc(288, 29, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.coinEdge; ctx.stroke();
    text(`${state.coins}c`, 304, 36, 18, PALETTE.ink, 'left', true);
    const season = seasonOf(state.dayOfYear);
    text(`Day ${state.day} · ${season.name} ${dayInSeason(state.dayOfYear)}/${DAYS_PER_SEASON} · Year ${state.year}`, 402, 36, 17, PALETTE.ink, 'left', true);
    text(`Today: ${WEATHERS[state.weather].name} · Tomorrow: ${WEATHERS[state.forecast].name}`, 402, 52, 12, PALETTE.muted);
    text(`Score ${gardenScore(state)}`, 700, 36, 16, PALETTE.ink, 'left', true);
    if (ui.best > 0) text(`Best ${ui.best}`, 700, 52, 12, PALETTE.muted);
    button(LAYOUT.muteBtn, ui.muted ? 'Muted' : 'Sound', PALETTE.panelSoft, PALETTE.ink, 12);
    button(LAYOUT.pauseBtn, 'Pause', PALETTE.panelSoft, PALETTE.ink, 12);
    button(LAYOUT.endDay, 'End Day (N)', PALETTE.good, '#ffffff', 15);
  }

  /** The season calendar: 28 day cells grouped by season, today ringed, tomorrow forecast. */
  function drawSeasonCalendar(state) {
    const cal = LAYOUT.calendar;
    panel(cal.x, cal.y, cal.w, cal.h, null);
    text('SEASON CALENDAR', cal.x + 12, cal.y + 27, 13, PALETTE.ink, 'left', true);
    const cellsX = cal.x + 158;
    const cellW = (cal.w - 170) / DAYS_PER_YEAR;
    for (let s = 0; s < 4; s += 1) {
      const sx = cellsX + s * DAYS_PER_SEASON * cellW;
      ctx.fillStyle = SEASONS[s].tint;
      ctx.fillRect(sx, cal.y + 5, DAYS_PER_SEASON * cellW - 4, cal.h - 10);
      text(SEASONS[s].name.toUpperCase(), sx + 6, cal.y + 16, 10, SEASONS[s].color, 'left', true);
    }
    for (let d = 1; d <= DAYS_PER_YEAR; d += 1) {
      const cx = cellsX + (d - 1) * cellW;
      const isToday = d === state.dayOfYear;
      const isTomorrow = d === (state.dayOfYear % DAYS_PER_YEAR) + 1;
      rr(cx + 2, cal.y + 20, cellW - 5, 18, 4);
      ctx.fillStyle = isToday ? SEASONS[Math.floor((d - 1) / DAYS_PER_SEASON)].color : d < state.dayOfYear ? '#d8c9a8' : '#ffffff';
      ctx.fill();
      if (isToday) { ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2; ctx.stroke(); }
      text(String(d), cx + cellW / 2 - 1, cal.y + 34, 11, isToday ? '#ffffff' : PALETTE.ink, 'center', isToday);
      if (isTomorrow) {
        ctx.fillStyle = state.forecast === 'rain' ? PALETTE.water : state.forecast === 'heat' ? '#f2994a' : '#f7d154';
        ctx.beginPath(); ctx.arc(cx + cellW - 8, cal.y + 24, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawToolPanel(state, ui) {
    const t = LAYOUT.tools;
    panel(t.x, t.y, t.w, t.h, 'TOOLS');
    text('in hand ↓', t.x + t.w - 12, t.y + 22, 11, PALETTE.muted, 'right');
    TOOLS.forEach((tool, i) => {
      const r = toolCardRect(i);
      const selected = ui.tool === tool;
      rr(r.x, r.y, r.w, r.h, 10);
      ctx.fillStyle = selected ? '#dff2ec' : '#ffffff';
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.can : PALETTE.panelSoft;
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.stroke();
      if (tool === 'water') drawWateringCanInHand(r.x + 38, r.y + 32, -0.15, 0.62);
      else if (tool === 'plant') drawToolInHand('plant', CROPS[ui.cropIndex], r.x + 38, r.y + 30);
      else drawToolInHand(tool, CROPS[ui.cropIndex], r.x + 38, r.y + 30);
      text(TOOL_LABEL[tool], r.x + 78, r.y + 24, 14, PALETTE.ink, 'left', true);
      if (selected) text('IN HAND', r.x + 78, r.y + 40, 10, PALETTE.canDark, 'left', true);
      if (tool === 'water') {
        const cap = state.upgrades.bigcan ? 14 : 8;
        for (let p = 0; p < cap; p += 1) {
          ctx.fillStyle = p < state.canWater ? PALETTE.water : '#d8c9a8';
          ctx.beginPath(); ctx.arc(r.x + 80 + p * 7.5, r.y + 50, 2.6, 0, Math.PI * 2); ctx.fill();
        }
      } else if (tool === 'plant') {
        text(`${CROPS[ui.cropIndex].name} ×${state.seeds[CROPS[ui.cropIndex].id]}`, r.x + 78, r.y + 52, 11, PALETTE.muted);
      } else if (tool === 'harvest') {
        text(`Basket value ${basketValue(state)}c`, r.x + 78, r.y + 52, 11, PALETTE.muted);
      } else {
        text('Clear a plot (X)', r.x + 78, r.y + 52, 11, PALETTE.muted);
      }
    });
    // The well: refill the can.
    rr(WELL_RECT.x, WELL_RECT.y, WELL_RECT.w, WELL_RECT.h, 10);
    ctx.fillStyle = '#e3f0f7'; ctx.fill();
    ctx.strokeStyle = PALETTE.water; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#8a5a33';
    ctx.fillRect(WELL_RECT.x + 14, WELL_RECT.y + 22, 26, 18);
    ctx.fillStyle = PALETTE.water;
    ctx.beginPath(); ctx.ellipse(WELL_RECT.x + 27, WELL_RECT.y + 22, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(WELL_RECT.x + 12, WELL_RECT.y + 22); ctx.lineTo(WELL_RECT.x + 27, WELL_RECT.y + 6); ctx.lineTo(WELL_RECT.x + 42, WELL_RECT.y + 22); ctx.stroke();
    text('Well — refill can (F)', WELL_RECT.x + 50, WELL_RECT.y + 24, 13, PALETTE.ink, 'left', true);
    text(`Can ${state.canWater}/${state.upgrades.bigcan ? 14 : 8}`, WELL_RECT.x + 50, WELL_RECT.y + 42, 12, PALETTE.muted);
    // Selected crop card, with the cursor plot's soil.
    rr(CROP_CARD_RECT.x, CROP_CARD_RECT.y, CROP_CARD_RECT.w, CROP_CARD_RECT.h, 10);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.strokeStyle = PALETTE.panelSoft; ctx.stroke();
    const crop = CROPS[ui.cropIndex];
    drawCropIcon(crop, CROP_CARD_RECT.x + 26, CROP_CARD_RECT.y + 28, 34);
    text(crop.name, CROP_CARD_RECT.x + 52, CROP_CARD_RECT.y + 26, 15, PALETTE.ink, 'left', true);
    text(`Seeds ×${state.seeds[crop.id]} · grows ${crop.days}d`, CROP_CARD_RECT.x + 52, CROP_CARD_RECT.y + 44, 11, PALETTE.muted);
    text(`Loves ${crop.favourite} · sells ${priceOf(state, crop)}c today`, CROP_CARD_RECT.x + 12, CROP_CARD_RECT.y + 66, 12, PALETTE.ink);
    wrapLines(crop.blurb, 30).slice(0, 2).forEach((line, i) => {
      text(line, CROP_CARD_RECT.x + 12, CROP_CARD_RECT.y + 84 + i * 15, 11, PALETTE.muted);
    });
    const plot = state.plots[ui.cursor];
    const soilWord = plot.fertility >= 65 ? 'rich' : plot.fertility >= 40 ? 'fair' : 'tired';
    text(`Plot ${ui.cursor + 1}: moist ${Math.round(plot.moisture)}% · soil ${soilWord}`, CROP_CARD_RECT.x + 12, CROP_CARD_RECT.y + 124, 11, PALETTE.canDark, 'left', true);
  }

  /** The beds: wooden frames, soil darkening with moisture, crops at their stage, ripe tags. */
  function drawGardenBeds(state, ui, time) {
    const frameX = GRID.x - 14;
    const frameY = GRID.y - 14;
    const frameW = GRID.cols * GRID.plotW + (GRID.cols - 1) * GRID.gap + 28;
    const frameH = GRID.rows * GRID.plotH + (GRID.rows - 1) * GRID.gap + 28;
    rr(frameX, frameY, frameW, frameH, 16);
    ctx.fillStyle = PALETTE.wood; ctx.fill();
    ctx.strokeStyle = PALETTE.woodDark; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(frameX + 6, frameY + 6, frameW - 12, 8);
    state.plots.forEach((plot, i) => {
      const r = plotRect(i);
      rr(r.x, r.y, r.w, r.h, 10);
      ctx.fillStyle = hexLerp(PALETTE.soilDry, PALETTE.soilWet, plot.moisture / 100);
      ctx.fill();
      ctx.strokeStyle = 'rgba(61,43,31,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
      // Furrows.
      ctx.strokeStyle = 'rgba(61,43,31,0.18)';
      ctx.lineWidth = 3;
      for (let f = 1; f <= 3; f += 1) {
        ctx.beginPath();
        ctx.moveTo(r.x + 10, r.y + f * 26);
        ctx.lineTo(r.x + r.w - 10, r.y + f * 26);
        ctx.stroke();
      }
      // Soil mound.
      ctx.fillStyle = 'rgba(61,43,31,0.22)';
      ctx.beginPath(); ctx.ellipse(r.x + r.w / 2, r.y + r.h - 34, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
      if (plot.cropId) {
        const crop = cropById(plot.cropId);
        const stage = stageOf(plot);
        drawCropStage(crop, stage, r.x + r.w / 2, r.y + r.h - 34, 1.05, time, i * 1.7);
        // Stage dots.
        for (let d = 0; d < 5; d += 1) {
          ctx.fillStyle = d <= stage ? PALETTE.good : 'rgba(255,255,255,0.55)';
          ctx.beginPath(); ctx.arc(r.x + 12 + d * 11, r.y + 12, 3.4, 0, Math.PI * 2); ctx.fill();
        }
        text(STAGE_NAMES[stage], r.x + r.w - 8, r.y + 16, 10, 'rgba(255,255,255,0.92)', 'right', true);
        if (isRipe(plot)) {
          const pulse = 0.65 + Math.sin(time * 4 + i) * 0.35;
          ctx.strokeStyle = `rgba(233,185,73,${pulse})`;
          ctx.lineWidth = 3;
          rr(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 9); ctx.stroke();
          rr(r.x + r.w / 2 - 24, r.y + r.h - 58, 48, 16, 8);
          ctx.fillStyle = PALETTE.coin; ctx.fill();
          text('RIPE', r.x + r.w / 2, r.y + r.h - 46, 11, PALETTE.ink, 'center', true);
        }
        if (plot.thirsty) {
          ctx.fillStyle = PALETTE.warn;
          ctx.beginPath(); ctx.arc(r.x + r.w - 14, r.y + 30, 9, 0, Math.PI * 2); ctx.fill();
          text('!', r.x + r.w - 14, r.y + 34, 12, '#ffffff', 'center', true);
        }
      } else {
        text('empty', r.x + r.w / 2, r.y + 52, 12, 'rgba(255,255,255,0.65)', 'center');
        text('click to plant', r.x + r.w / 2, r.y + 68, 10, 'rgba(255,255,255,0.5)', 'center');
      }
      // Moisture bar.
      rr(r.x + 8, r.y + r.h - 16, r.w - 16, 8, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
      rr(r.x + 8, r.y + r.h - 16, (r.w - 16) * (plot.moisture / 100), 8, 4);
      ctx.fillStyle = plot.moisture < 25 ? PALETTE.warn : PALETTE.water; ctx.fill();
      if (ui.hoverPlot === i && ui.cursor !== i) {
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
        rr(r.x + 1, r.y + 1, r.w - 2, r.h - 2, 9); ctx.stroke();
      }
      if (ui.cursor === i) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
        ctx.setLineDash([8, 5]);
        rr(r.x - 2, r.y - 2, r.w + 4, r.h + 4, 11); ctx.stroke();
        ctx.setLineDash([]);
      }
    });
  }

  /** Seed pouch inventory and shop: one row per crop, click to select, Buy for one seed. */
  function drawSeedInventory(state, ui) {
    text('SEED POUCH — click a row to plant it', 874, 138, 13, PALETTE.ink, 'left', true);
    CROPS.forEach((crop, i) => {
      const r = seedRowRect(i);
      rr(r.x, r.y, r.w, r.h, 8);
      ctx.fillStyle = ui.cropIndex === i ? '#dff2ec' : '#ffffff';
      ctx.fill();
      ctx.strokeStyle = ui.cropIndex === i ? PALETTE.can : PALETTE.panelSoft;
      ctx.lineWidth = ui.cropIndex === i ? 2.5 : 1.5;
      ctx.stroke();
      drawCropIcon(crop, r.x + 20, r.y + 16, 24);
      text(crop.name, r.x + 42, r.y + 20, 13, PALETTE.ink, 'left', true);
      text(`×${state.seeds[crop.id]}`, r.x + 168, r.y + 20, 13, PALETTE.ink, 'left', true);
      text(`${crop.days}d · loves ${crop.favourite}`, r.x + 205, r.y + 20, 11, PALETTE.muted);
      button(buySeedRect(i), `Buy ${crop.seedPrice}c`, state.coins >= crop.seedPrice ? PALETTE.good : '#b9ac93', '#ffffff', 11);
    });
  }

  /** Harvest basket inventory: counts, today's seasonal prices, per-crop Sell and Sell All. */
  function drawHarvestBasket(state) {
    text(`HARVEST BASKET — worth ${basketValue(state)}c today`, 874, 342, 13, PALETTE.ink, 'left', true);
    CROPS.forEach((crop, i) => {
      const r = basketRowRect(i);
      const held = state.basket[crop.id] ?? 0;
      rr(r.x, r.y, r.w, r.h, 6);
      ctx.fillStyle = held > 0 ? '#fdf3d8' : '#ffffff';
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelSoft; ctx.stroke();
      drawCropIcon(crop, r.x + 16, r.y + 12, 18);
      text(crop.name, r.x + 34, r.y + 16, 12, PALETTE.ink);
      text(`×${held}`, r.x + 168, r.y + 16, 12, PALETTE.ink, 'left', true);
      text(`@${priceOf(state, crop)}c = ${priceOf(state, crop) * held}c`, r.x + 205, r.y + 16, 11, PALETTE.muted);
      button(sellRect(i), 'Sell', held > 0 ? PALETTE.coin : '#d8c9a8', PALETTE.ink, 11);
    });
    button(SELL_ALL_RECT, 'Sell whole basket', basketValue(state) > 0 ? PALETTE.coin : '#d8c9a8', PALETTE.ink, 13);
    const season = seasonOf(state.dayOfYear);
    text(season.id === 'winter' ? 'Winter scarcity: all prices +20%' : `${season.name} favourites sell +30%`, 1070, 512, 11, PALETTE.muted);
  }

  function drawUpgrades(state) {
    text('UPGRADES', 874, 538, 13, PALETTE.ink, 'left', true);
    UPGRADES.forEach((upgrade, i) => {
      const r = upgradeRect(i);
      const owned = state.upgrades[upgrade.id];
      rr(r.x, r.y, r.w, r.h, 6);
      ctx.fillStyle = owned ? '#dff2ec' : '#ffffff';
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelSoft; ctx.stroke();
      text(upgrade.name, r.x + 10, r.y + 16, 12, PALETTE.ink, 'left', true);
      text(upgrade.blurb, r.x + 92, r.y + 16, 10, PALETTE.muted);
      if (owned) text('Installed ✓', r.x + r.w - 10, r.y + 16, 11, PALETTE.good, 'right', true);
      else button(buyUpgradeRect(i), `${upgrade.price}c`, state.coins >= upgrade.price ? PALETTE.good : '#b9ac93', '#ffffff', 11);
    });
  }

  function drawMarketPanel(state, ui) {
    const m = LAYOUT.market;
    panel(m.x, m.y, m.w, m.h, null);
    text('MARKET & INVENTORY', m.x + m.w - 12, m.y + 22, 11, PALETTE.muted, 'right', true);
    drawSeedInventory(state, ui);
    drawHarvestBasket(state);
    drawUpgrades(state);
  }

  function drawLogBar(state, ui) {
    const l = LAYOUT.log;
    panel(l.x, l.y, l.w, l.h, null);
    text('GARDEN LOG', l.x + 12, l.y + 20, 12, PALETTE.ink, 'left', true);
    state.log.slice(-2).forEach((line, i) => {
      text(line, l.x + 12, l.y + 40 + i * 16, 12, PALETTE.muted);
    });
    text('Arrows/WASD move · Space use tool · 1-5 seeds · Q water · E harvest', 470, l.y + 40, 11, PALETTE.muted);
    text('F refill · N end day · P pause · M mute · R restart', 470, l.y + 58, 11, PALETTE.muted);
    text('GOALS', 900, l.y + 20, 12, PALETTE.ink, 'left', true);
    activeGoals(state).forEach((goal, i) => {
      const gy = l.y + 30 + i * 15;
      text(`${goal.name} (+${goal.reward}c)`, 900, gy + 9, 11, PALETTE.ink);
      rr(1130, gy, 110, 9, 4);
      ctx.fillStyle = '#e8dcc0'; ctx.fill();
      rr(1130, gy, 110 * goalProgress(state, goal), 9, 4);
      ctx.fillStyle = PALETTE.good; ctx.fill();
    });
    if (ui.restartArmed) text('Press R again to restart the garden', 470, l.y + 20, 12, PALETTE.warn, 'left', true);
  }

  function drawEffects(effects) {
    for (const p of effects.particles) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of effects.floaters) {
      if (!f.active) continue;
      ctx.globalAlpha = Math.min(1, f.life);
      text(f.text, f.x, f.y, 16, f.color, 'center', true);
    }
    ctx.globalAlpha = 1;
  }

  // ---- overlays ---------------------------------------------------------------

  function dimOverlay() {
    ctx.fillStyle = 'rgba(61,43,31,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawTitleScreen(state, ui) {
    dimOverlay();
    panel(320, 120, 640, 470, null);
    text('Sunpatch Hollow', 640, 200, 52, PALETTE.ink, 'center', true);
    text('A cozy gardening game of seeds, seasons and second helpings', 640, 232, 16, PALETTE.muted, 'center');
    drawWateringCanInHand(520, 292, -0.2, 0.9);
    drawCropStage(CROPS[4], 4, 640, 330, 1.1, 0, 0);
    drawCropStage(CROPS[3], 4, 760, 330, 1.1, 0, 2);
    const lines = [
      'Plant seeds in the beds, water them with the can in hand,',
      'and harvest when the RIPE tag sparkles. Soil moisture and',
      'fertility carry overnight — dry plots barely grow.',
      'Each crop loves a season: radishes race in spring,',
      'pumpkins pay off in autumn, winter lifts every price.',
      'Sell the basket, finish goals, and shine at the festival.',
    ];
    lines.forEach((line, i) => text(line, 640, 382 + i * 20, 14, PALETTE.ink, 'center'));
    if (ui.best > 0) text(`Best festival score so far: ${ui.best}`, 640, 512, 13, PALETTE.muted, 'center');
    button(OVERLAY_BUTTONS.titleStart, 'Start gardening', PALETTE.good, '#ffffff', 17);
    text('Mouse or keyboard · Space to start', 640, 584, 12, PALETTE.muted, 'center');
  }

  function drawPauseOverlay() {
    dimOverlay();
    panel(440, 260, 400, 200, null);
    text('Paused', 640, 330, 36, PALETTE.ink, 'center', true);
    text('The garden waits, patient as ever.', 640, 362, 14, PALETTE.muted, 'center');
    text('P or Esc to resume · R to restart', 640, 410, 14, PALETTE.ink, 'center');
  }

  /** The clean end of a day: what grew, what ripened, what thirsts, and tomorrow's weather. */
  function drawDaySummary(state) {
    dimOverlay();
    panel(340, 110, 600, 470, null);
    const summary = state.lastSummary;
    text(`Day ${summary.dayEnded} ended — ${summary.seasonName}`, 640, 168, 30, PALETTE.ink, 'center', true);
    text(`Weather was ${summary.weatherName}. Tomorrow: ${WEATHERS[state.forecast].name}.`, 640, 196, 15, PALETTE.muted, 'center');
    let y = 236;
    if (summary.ripened.length > 0) {
      text('Ripened overnight:', 400, y, 16, PALETTE.good, 'left', true); y += 24;
      for (const item of summary.ripened.slice(0, 4)) {
        drawCropIcon(cropById(item.cropId), 420, y - 5, 20);
        text(`${cropById(item.cropId).name} in plot ${item.plot + 1} is RIPE`, 442, y, 14, PALETTE.ink);
        y += 24;
      }
    }
    if (summary.grew.length > 0) {
      text('Grew a stage:', 400, y, 16, PALETTE.ink, 'left', true); y += 24;
      for (const item of summary.grew.slice(0, 4)) {
        text(`${cropById(item.cropId).name} (plot ${item.plot + 1}) is now ${STAGE_NAMES[item.stage]}`, 420, y, 14, PALETTE.ink);
        y += 22;
      }
    }
    if (summary.ripened.length === 0 && summary.grew.length === 0) {
      text('A quiet night — nothing changed stage. Water and wait.', 640, y + 10, 14, PALETTE.muted, 'center');
      y += 36;
    }
    if (summary.thirsty > 0) {
      text(`${summary.thirsty} plot${summary.thirsty === 1 ? '' : 's'} went thirsty — growth stalled. Water today!`, 640, y + 8, 14, PALETTE.warn, 'center', true);
      y += 30;
    }
    if (summary.rained) text('Rain soaked every bed (+30 moisture).', 640, y + 8, 14, PALETTE.canDark, 'center');
    text(`Coins ${state.coins}c · Basket worth ${basketValue(state)}c · Score ${gardenScore(state)}`, 640, 500, 15, PALETTE.ink, 'center', true);
    button(OVERLAY_BUTTONS.summaryContinue, `Start Day ${state.day}`, PALETTE.good, '#ffffff', 16);
  }

  function drawFestivalScreen(state) {
    dimOverlay();
    panel(340, 100, 600, 500, null);
    const result = festivalGrade(state);
    text(`Year ${state.year - 1} Harvest Festival`, 640, 162, 32, PALETTE.ink, 'center', true);
    ctx.fillStyle = PALETTE.coin;
    ctx.beginPath(); ctx.arc(640, 232, 44, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.coinEdge; ctx.lineWidth = 3; ctx.stroke();
    text(result.grade, 640, 252, 52, PALETTE.ink, 'center', true);
    const rows = [
      ['Festival score', String(result.score)],
      ['Coins in hand', `${result.coins}c`],
      ['Lifetime sales', `${result.earned}c`],
      ['Crops harvested', String(result.harvested)],
      ['Goals finished', String(result.goals)],
      ['Basket still to sell', `${result.basket}c`],
    ];
    rows.forEach(([label, value], i) => {
      text(label, 460, 316 + i * 26, 15, PALETTE.muted);
      text(value, 820, 316 + i * 26, 15, PALETTE.ink, 'right', true);
    });
    text('The garden rolls into a new spring — keep growing, or start fresh.', 640, 492, 13, PALETTE.muted, 'center');
    button(OVERLAY_BUTTONS.festivalContinue, `Continue Year ${state.year}`, PALETTE.good, '#ffffff', 15);
    button(OVERLAY_BUTTONS.festivalRestart, 'Restart garden', PALETTE.panelSoft, PALETTE.ink, 15);
  }

  function draw(state, ui, effects, time) {
    ctx.fillStyle = '#11141b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(view.x, view.y);
    ctx.scale(view.scale, view.scale);
    drawBackdrop(state, time);
    drawTopBar(state, ui);
    drawSeasonCalendar(state);
    drawToolPanel(state, ui);
    drawGardenBeds(state, ui, time);
    drawMarketPanel(state, ui);
    drawLogBar(state, ui);
    drawEffects(effects);
    if (ui.screen === SCREEN_PLAY || ui.screen === SCREEN_TITLE) {
      const r = plotRect(ui.cursor);
      drawToolInHand(ui.tool, CROPS[ui.cropIndex], r.x + r.w - 6, r.y + 28);
    }
    if (ui.screen === SCREEN_TITLE) drawTitleScreen(state, ui);
    else if (ui.screen === SCREEN_PAUSED) drawPauseOverlay();
    else if (ui.screen === SCREEN_SUMMARY && state.lastSummary) drawDaySummary(state);
    else if (ui.screen === SCREEN_FESTIVAL) drawFestivalScreen(state);
    ctx.restore();
  }

  return { draw, view, resize };
}
