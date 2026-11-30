export const WIDTH = 480;
export const HEIGHT = 250;
export const LIMIT = 60;
export const RULES = {
  sprout: { hp: 3, radius: 26, windup: .85, pace: 1.15, recovery: .5 },
  seed: { hp: 2, radius: 17, windup: 1, pace: 1.6, recovery: .58 },
  guardian: { hp: 11, radius: 49, windup: 1.04, pace: 1.35, recovery: 1.45 },
};
const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const aim = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);
const makeEnemy = (kind, x, y, timer) => ({kind, x, y, hp: RULES[kind].hp, phase: 'ready', timer, flash: 0});

export function createRun(mirrored = false, adventure) {
  return {
    mirrored, adventure, status: 'active', wave: 1, elapsed: 0, hp: 3, score: 0, counters: 0,
    player: {x: 170, y: 146, angle: 0, dash: 0, dashCooldown: 0, slash: 0, hurt: 0, charge: 0},
    foes: [makeEnemy('sprout', 228, 146, .58)], bolts: [], events: [],
  };
}

function nextWave(run) {
  const lane = run.adventure?.route === 'creek' || run.mirrored ? 175 : 91;
  run.wave++;
  run.bolts = [];
  run.events.push({type: 'wave'});
  if (run.wave === 2) {
    run.foes = [makeEnemy('sprout', 253, 153, .75), makeEnemy('seed', 361, lane, 1.7)];
  } else {
    run.foes = [makeEnemy('guardian', 276, lane + (run.mirrored ? -38 : 42), .95)];
  }
}

function dodgeOrDamage(run, x, y) {
  const p = run.player;
  if (p.dash > 0) {
    p.charge = 2.6;
    run.counters++;
    run.score += 60;
    run.events.push({type: 'dodge', x, y});
  } else if (p.hurt <= 0) {
    p.hurt = 1.15;
    run.hp--;
    run.events.push({type: 'hurt', x: p.x, y: p.y});
    if (run.hp === 0) run.status = 'down';
  }
}

function slash(run) {
  const p = run.player;
  const charged = p.charge > 0;
  const wind = charged && Boolean(run.adventure?.wind);
  const range = charged ? (wind ? 106 : 82) : 56;
  p.slash = .28;
  run.events.push({type: 'slash', charged, wind, x: p.x, y: p.y, angle: p.angle, range});
  let landed = false;
  for (const foe of run.foes) {
    const delta = aim(p, foe) - p.angle;
    if (foe.hp <= 0 || distance(p, foe) > range || (!charged && Math.cos(delta) < .18)) continue;
    if (foe.kind === 'guardian' && (foe.phase !== 'recover' || foe.coreHits >= 2)) {
      run.events.push({type: 'block', x: foe.x, y: foe.y});
      continue;
    }
    landed = true;
    foe.hp = Math.max(0, foe.hp - (charged ? 3 : 1));
    if (foe.kind === 'guardian') foe.coreHits += charged ? 2 : 1;
    foe.flash = .13;
    run.events.push({type: foe.hp ? 'hit' : 'clear', charged, x: foe.x, y: foe.y});
    run.score += foe.hp ? (charged ? 45 : 15) : 100;
  }
  if (charged && landed) p.charge = 0;
}

function updateEnemy(run, foe, dt) {
  const {player: p} = run;
  const rule = RULES[foe.kind];
  foe.flash = Math.max(0, foe.flash - dt);
  foe.timer -= dt;
  if (foe.phase === 'ready') {
    const separation = distance(foe, p);
    if (separation > (foe.kind === 'seed' ? 140 : 36)) {
      const angle = aim(foe, p);
      const speed = foe.kind === 'guardian' ? 54 : 75;
      foe.x += Math.cos(angle) * speed * dt;
      foe.y += Math.sin(angle) * speed * dt;
    }
    if (foe.timer <= 0 && separation < (foe.kind === 'seed' ? 300 : rule.radius + 42)) {
      foe.phase = 'warning';
      foe.timer = rule.windup;
      foe.angle = aim(foe, p);
      run.events.push({type: 'warn', x: foe.x, y: foe.y});
    }
    return;
  }
  if (foe.timer > 0) return;
  if (foe.phase === 'warning') {
    foe.phase = 'recover';
    foe.coreHits = 0;
    foe.timer = rule.recovery;
    if (foe.kind === 'seed') {
      run.bolts.push({x: foe.x, y: foe.y, angle: foe.angle, life: 2.4});
    } else {
      // A small grace radius recognizes a dash that is crossing the edge at impact.
      if (distance(foe, p) <= rule.radius + (p.dash > 0 ? 12 : 0)) dodgeOrDamage(run, foe.x, foe.y);
      run.events.push({type: 'impact', x: foe.x, y: foe.y, range: rule.radius});
    }
  } else {
    foe.phase = 'ready';
    foe.timer = rule.pace;
  }
}

export function updateRun(run, dt, input, elapsedDelta = dt) {
  run.events.length = 0;
  if (run.status !== 'active') return;
  run.elapsed = Math.min(LIMIT, run.elapsed + elapsedDelta);
  if (run.elapsed >= LIMIT) { run.status = 'timeout'; return; }
  const p = run.player;
  for (const timer of ['dash', 'dashCooldown', 'slash', 'hurt', 'charge']) p[timer] = Math.max(0, p[timer] - dt);
  if ((input.x || input.y) && p.dash === 0) p.angle = Math.atan2(input.y, input.x);
  if (input.dash && p.dashCooldown === 0) {
    p.dash = .21;
    p.dashCooldown = .72;
    p.slash = 0;
    run.events.push({type: 'dash', x: p.x, y: p.y});
  }
  if (p.dash > 0 || input.x || input.y) {
    const speed = p.dash > 0 ? 290 : 136;
    p.x = clamp(p.x + Math.cos(p.angle) * speed * dt, 27, WIDTH - 27);
    p.y = clamp(p.y + Math.sin(p.angle) * speed * dt, 54, HEIGHT - 17);
  }
  if (input.sword && p.dash === 0 && p.slash === 0) {
    slash(run);
    input.sword = false;
  }
  for (const foe of run.foes) {
    if (foe.hp > 0 && run.status === 'active') updateEnemy(run, foe, dt);
  }
  for (const bolt of run.bolts) {
    bolt.x += Math.cos(bolt.angle) * 170 * dt;
    bolt.y += Math.sin(bolt.angle) * 170 * dt;
    bolt.life -= dt;
    if (run.status === 'active' && distance(bolt, p) < 12) {
      dodgeOrDamage(run, bolt.x, bolt.y);
      bolt.life = 0;
    }
  }
  run.bolts = run.bolts.filter(bolt => bolt.life > 0);
  if (run.status !== 'active' || run.foes.some(foe => foe.hp)) return;
  run.breathe = (run.breathe ?? .85) - dt;
  if (run.breathe > 0) return;
  if (run.wave === 3) {
    run.status = 'rescued';
    run.score += Math.ceil(LIMIT - run.elapsed) * 4 + run.hp * 35;
  } else {
    nextWave(run);
    run.breathe = undefined;
  }
}
