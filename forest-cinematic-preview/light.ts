import type Phaser from 'phaser';
import { landmarks } from '../src/forest-v3/world/world';

export function installCinematicLight(scene: Phaser.Scene) {
  const key = 'cinematic-lantern-light';
  const light = scene.textures.createCanvas(key, 512, 256);
  if (!light) return;
  const context = light.context;
  // One static, bounded light texture. The pool lights the trail, and the shafts
  // share a single upper-left direction. Transparent edges leave other biomes alone.
  const pool = context.createRadialGradient(258, 147, 0, 258, 147, 190);
  pool.addColorStop(0, 'rgba(255,218,142,.22)');
  pool.addColorStop(.55, 'rgba(234,198,122,.12)');
  pool.addColorStop(1, 'rgba(244,210,139,0)');
  context.fillStyle = pool;
  context.fillRect(0, 0, 512, 256);
  const shaft = context.createLinearGradient(106, 12, 318, 242);
  shaft.addColorStop(0, 'rgba(255,224,163,0)');
  shaft.addColorStop(.23, 'rgba(255,224,163,.14)');
  shaft.addColorStop(.66, 'rgba(246,220,161,.09)');
  shaft.addColorStop(1, 'rgba(246,220,161,0)');
  context.fillStyle = shaft;
  for (const [left, width] of [[78, 39], [135, 21], [183, 13]]) {
    context.beginPath();
    context.moveTo(left, 0);
    context.lineTo(left + width, 0);
    context.lineTo(left + 160 + width * 1.9, 256);
    context.lineTo(left + 145, 256);
    context.closePath();
    context.fill();
  }
  light.refresh();
  const p = landmarks['lantern-practice'].point;
  const patch = scene.add.image(p.x, p.y - 42, key).setScale(.8).setDepth(1);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const motes = Array.from({ length: 5 }, (_, i) =>
    scene.add.circle(p.x - 85 + i * 31, p.y - 90 + i % 3 * 19, i % 2 ? 1.1 : 1.5, 0xffe2a7, .26)
      .setDepth(21));
  const tick = (now: number) => {
    for (const [i, mote] of motes.entries()) {
      mote.setVisible(!motion.matches);
      if (!motion.matches) mote.setPosition(p.x - 85 + i * 31 + Math.sin(now / 1800 + i) * 12,
        p.y - 90 + i % 3 * 19 + Math.cos(now / 1500 + i) * 8);
    }
  };
  scene.events.on('update', tick);
  scene.events.once('shutdown', () => {
    scene.events.off('update', tick);
    patch.destroy();
    motes.forEach(mote => mote.destroy());
    scene.textures.remove(key);
  });
}
