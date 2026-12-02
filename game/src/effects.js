// Juice: water droplets, planting puffs, harvest sparkles and floating coin text. Particles are
// pooled in fixed arrays so a frame allocates nothing; floaters rise and fade over a plot or a
// panel. Screenshot scenes spawn the same effects and step them a fixed number of times, so a
// staged frame shows real mid-splash droplets.

const MAX_PARTICLES = 240;
const MAX_FLOATERS = 24;

export function createEffects() {
  const particles = [];
  for (let i = 0; i < MAX_PARTICLES; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#4aa8e0', gravity: 300 });
  }
  const floaters = [];
  for (let i = 0; i < MAX_FLOATERS; i += 1) {
    floaters.push({ active: false, x: 0, y: 0, life: 0, text: '', color: '#3d2b1f' });
  }

  function freeParticle() {
    for (const p of particles) if (!p.active) return p;
    return null;
  }

  function spawn(x, y, vx, vy, life, size, color, gravity) {
    const p = freeParticle();
    if (!p) return;
    p.active = true;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = life; p.maxLife = life; p.size = size; p.color = color; p.gravity = gravity;
  }

  /** A fan of droplets arcing from the watering can's spout onto the soil. */
  function spawnWater(x, y, random) {
    for (let i = 0; i < 26; i += 1) {
      const spread = (random() - 0.5) * 90;
      spawn(x + spread * 0.3, y, spread, -40 - random() * 70, 0.45 + random() * 0.3, 2 + random() * 2.5, '#4aa8e0', 520);
    }
  }

  /** A soft green puff where a seed goes in. */
  function spawnPlant(x, y, random) {
    for (let i = 0; i < 12; i += 1) {
      const angle = random() * Math.PI * 2;
      spawn(x, y, Math.cos(angle) * 26, Math.sin(angle) * 18 - 14, 0.4 + random() * 0.25, 2.5 + random() * 2, '#7fb069', 60);
    }
  }

  /** Golden sparkles bursting off a freshly picked crop. */
  function spawnHarvest(x, y, random) {
    for (let i = 0; i < 20; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = 30 + random() * 70;
      spawn(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed - 30, 0.5 + random() * 0.35, 2 + random() * 3, '#e9b949', 140);
    }
  }

  /** Rising text: "+32c", "Ripe!", "Goal complete". */
  function spawnFloater(x, y, text, color) {
    for (const f of floaters) {
      if (f.active) continue;
      f.active = true;
      f.x = x; f.y = y; f.life = 1.4; f.text = text; f.color = color ?? '#3d2b1f';
      return;
    }
  }

  function update(dt) {
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (const f of floaters) {
      if (!f.active) continue;
      f.life -= dt;
      f.y -= 26 * dt;
      if (f.life <= 0) f.active = false;
    }
  }

  function clear() {
    for (const p of particles) p.active = false;
    for (const f of floaters) f.active = false;
  }

  return { particles, floaters, spawnWater, spawnPlant, spawnHarvest, spawnFloater, update, clear };
}
