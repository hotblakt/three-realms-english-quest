import {HEIGHT, RULES, WIDTH} from './run.js';
import {CREEK_FIND} from './adventure.js';

const root = '../../';
const textures = root + 'public/forest-preview-textures/';
const frame = {
  sprout: [288, 128, 96, 96, 27.839, 91.58, 86.881],
  seed: [0, 224, 96, 96, 39.673, 91.679, 87.036],
  guardian: [384, 0, 128, 128, 35.222, 123.394, 118.788],
};

const embedded = typeof SLICE_EMBEDDED_ASSETS === 'undefined' ? {} : SLICE_EMBEDDED_ASSETS;
const load = path => Object.assign(new Image(), {src: embedded[path] ?? path});
const ready = image => image.complete && image.naturalWidth > 0;
export function makeView(canvas) {
  const ctx = canvas.getContext('2d', {alpha: false});
  const backdrop = Object.assign(document.createElement('canvas'), {width: WIDTH, height: HEIGHT});
  const bg = backdrop.getContext('2d');
  const ground = load(textures + 'ground.webp');
  const torii = load(textures + 'torii.webp');
  const atlas = load(root + 'forest-v3-preview/assets/enemy-v001.webp');
  const heroes = ['east', 'south', 'west', 'north'].map(direction => load(root + 'public/eiku-composition/' + direction + '.webp'));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const effects = [];
  let time = 0;

  function paintBackdrop() {
    bg.fillStyle = '#192f29';
    bg.fillRect(0, 0, WIDTH, HEIGHT);
    if (ready(ground)) {
      bg.globalAlpha = .48;
      bg.fillStyle = bg.createPattern(ground, 'repeat');
      bg.fillRect(0, 0, WIDTH, HEIGHT);
      bg.globalAlpha = 1;
    }
    const light = bg.createRadialGradient(255, 95, 20, 240, 127, 245);
    light.addColorStop(0, '#a6be653b');
    light.addColorStop(.61, '#23392620');
    light.addColorStop(1, '#081b1be8');
    bg.fillStyle = light;
    bg.fillRect(0, 0, WIDTH, HEIGHT);
    for (let i = 0; i < 70; i++) {
      const left = (i * 43 + i * i * 11) % WIDTH;
      const top = i % 5 < 3 ? 33 + (i * 13) % 43 : HEIGHT + 26 - (i * 19) % 25;
      bg.strokeStyle = ['#0e2825', '#244436', '#49603c', '#192f2b'][i % 4];
      bg.lineWidth = 2 + i % 5;
      bg.beginPath();
      bg.moveTo(left, top);
      bg.lineTo(left + i % 12 - 6, top - 46 - i % 19);
      bg.stroke();
      bg.fillStyle = '#95ac6933';
      bg.fillRect(left - 2, top - 12, 5, 1);
    }
    if (ready(torii)) bg.drawImage(torii, 344, 1, 120, 87);
    bg.strokeStyle = '#d2dfa132';
    bg.lineWidth = 1;
    bg.strokeRect(24, 51, WIDTH - 48, HEIGHT - 65);
  }
  paintBackdrop();
  ground.onload = torii.onload = paintBackdrop;

  function ellipse(x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function ring(x, y, radius, color, width) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  function line(x, y, angle, length, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    ctx.stroke();
  }
  function warning(foe) {
    const rule = RULES[foe.kind];
    if (foe.kind === 'seed') {
      ctx.setLineDash([6, 5]);
      line(foe.x, foe.y, foe.angle, 450, 2, '#ffc16f');
      ctx.setLineDash([]);
      return;
    }
    ellipse(foe.x, foe.y, rule.radius, rule.radius, '#f1563f45');
    ring(foe.x, foe.y, rule.radius, '#ff9b74', 1.6);
    ring(foe.x, foe.y, Math.max(3, rule.radius * (1 - foe.timer / rule.windup)), '#ffce8a', 2.2);
  }

  function hero(p, wind) {
    const image = heroes[(Math.round(p.angle / (Math.PI / 2)) + 4) % 4];
    ellipse(p.x, p.y, 13, 4, '#071b1bc0');
    if (p.charge) ring(p.x, p.y, 19, '#f8df91', 2);
    if (p.dash > 0) line(p.x, p.y - 8, p.angle + Math.PI, 37, 4, '#bff9ffae');
    if (p.hurt > 0 && !reduced && Math.floor(p.hurt * 13) % 2) ctx.globalAlpha = .52;
    if (ready(image)) ctx.drawImage(image, p.x - 27, p.y - 46, 54, 54);
    else ellipse(p.x, p.y - 14, 10, 14, '#d7f0e3');
    if (wind) {
      const side = Math.cos(p.angle) < 0 ? -1 : 1;
      line(p.x - side * 3, p.y - 28, side < 0 ? -.35 : Math.PI + .35, 18, 4, '#3eb8a7');
      const a = side > 0 ? -.82 : -2.32;
      line(p.x + side * 6, p.y - 13, a, 25, 5, '#1c534f');
      line(p.x + side * 6, p.y - 13, a, 25, 2.5, '#acfff1');
    }
    ctx.globalAlpha = 1;
  }
  function enemy(foe) {
    const boss = foe.kind === 'guardian';
    const open = boss && foe.phase === 'recover' && foe.coreHits < 2;
    const [sx, sy, sw, sh, ax, ay, body] = frame[foe.kind];
    const scale = (boss ? 69 : 34) / body;
    const y = foe.y + (foe.kind === 'seed' && !reduced ? Math.sin(time * 8) * 3 : 0);
    ellipse(foe.x, foe.y, boss ? 26 : 15, boss ? 7 : 4, '#09211baf');
    if (open) ring(foe.x, foe.y, 28, '#cafa94', 2.1);
    if (ready(atlas)) ctx.drawImage(atlas, sx, sy, sw, sh, foe.x - ax * scale, y - ay * scale, sw * scale, sh * scale);
    else ellipse(foe.x, y - 13, boss ? 24 : 12, boss ? 28 : 13, '#ccaa69');
    if (foe.flash > 0) ring(foe.x, y - 12, boss ? 25 : 16, '#fff0b9', 2);
    if (open) {
      ellipse(foe.x, y - 30, 5, 5, '#e0ffb1');
      ring(foe.x, y - 30, 10, '#e0ffb1', 1);
    }
    const w = boss ? 53 : 27;
    ctx.fillStyle = '#182921';
    ctx.fillRect(foe.x - w / 2, foe.y + 7, w, 4);
    ctx.fillStyle = open ? '#d5fb9b' : '#ffba81';
    ctx.fillRect(foe.x - w / 2, foe.y + 7, w * foe.hp / RULES[foe.kind].hp, 3);
  }

  function effect(e) {
    const progress = (time - e.at) / e.life;
    ctx.globalAlpha = 1 - progress;
    if (e.type === 'slash') {
      const radius = e.range * (.6 + progress * .4);
      const spread = e.charged ? Math.PI : 1.36;
      ctx.lineWidth = e.charged ? 5 : 3;
      ctx.strokeStyle = e.wind ? '#8bffef' : e.charged ? '#ffde85' : '#fff1bd';
      ctx.beginPath();
      ctx.arc(e.x, e.y - 4, radius, e.angle - spread, e.angle + spread);
      ctx.stroke();
    } else {
      const color = e.type === 'dodge' ? '#b7fcff' : e.type === 'impact' ? '#ff825d' : '#ffdf9b';
      const radius = e.type === 'impact' ? e.range * (.7 + progress * .3) : 5 + progress * (e.type === 'clear' ? 35 : 21);
      ring(e.x, e.y - (e.type === 'impact' ? 0 : 10), radius, color, 2);
      if (!reduced && e.type !== 'impact') for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 2 / 5;
        ellipse(e.x + Math.cos(a) * radius, e.y - 10 + Math.sin(a) * radius, 2, 2, color);
      }
    }
    ctx.globalAlpha = 1;
  }

  return {
    reset() { effects.length = 0; time = 0; },
    add(events) {
      for (const event of events) if (['slash', 'hit', 'block', 'dodge', 'clear', 'impact'].includes(event.type)) {
        effects.push({...event, at: time, life: event.type === 'slash' ? .19 : .32});
      }
    },
    draw(run) {
      time = run.elapsed;
      ctx.drawImage(backdrop, 0, 0);
      if (run.adventure?.route === 'creek') {
        ctx.strokeStyle = '#53b7bb59';
        ctx.lineWidth = 26;
        ctx.beginPath();
        ctx.moveTo(500, 118);
        ctx.bezierCurveTo(340, 95, 460, 215, 226, 250);
        ctx.stroke();
        if (run.adventure.finding) {
          const {x, y} = CREEK_FIND;
          ring(x, y, 13, '#95ffee', 1.3);
          ctx.fillStyle = '#95ffee';
          ctx.beginPath();
          ctx.moveTo(x, y - 9);
          ctx.lineTo(x + 6, y);
          ctx.lineTo(x, y + 8);
          ctx.lineTo(x - 6, y);
          ctx.closePath();
          ctx.fill();
        }
      }
      const foes = run.foes.filter(foe => foe.hp > 0);
      for (const foe of foes) if (foe.phase === 'warning') warning(foe);
      for (const bolt of run.bolts) {
        line(bolt.x, bolt.y, bolt.angle + Math.PI, 16, 2, '#78dfe6aa');
        ellipse(bolt.x, bolt.y, 4.5, 4.5, '#c6fcf4');
      }
      const spirit = {x: 404, y: 96};
      ellipse(spirit.x, spirit.y, 15, 15, '#8ee9d23d');
      ellipse(spirit.x, spirit.y, 5, 8, '#c3fff0');
      if (run.status !== 'rescued') {
        ring(spirit.x, spirit.y, 13, '#ffe394', 1.25);
        line(spirit.x - 11, spirit.y, 0, 22, 1, '#ffe394');
      }
      const actors = [...foes, run.player].sort((a, b) => a.y - b.y);
      for (const actor of actors) actor === run.player ? hero(actor, run.adventure?.wind) : enemy(actor);
      while (effects.length && time - effects[0].at >= effects[0].life) effects.shift();
      for (const e of effects) if (time - e.at < e.life) effect(e);
    },
  };
}
