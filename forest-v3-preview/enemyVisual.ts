import type Phaser from 'phaser';
import atlasUrl from './assets/enemy-v001.webp?url';
import { enemyDirection, enemyManifest, enemyNames, enemyTexture, runtimeEnemyFrame, bodyRatios,
  type EnemyDirection, type EnemyKind } from './enemyArt';
import type { EnemyPhase } from '../src/forest-v3/domain/enemy';
import type { Point } from '../src/forest-v3/domain/contracts';
import { enemies } from '../src/forest-v3/domain/tuning';
import { standingHeight } from '../forest-preview/composition';

export async function prepareEnemyAtlas(scene: Phaser.Scene, signal: AbortSignal) {
  const image = new Image();
  image.src = atlasUrl;
  let timer: number | undefined;
  try {
    await Promise.race([image.decode(), new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => reject(new Error('敵人圖集載入逾時')), 5000);
    })]);
    if (signal.aborted) return false;
    if (image.naturalWidth !== enemyManifest.atlas.width || image.naturalHeight !== enemyManifest.atlas.height) {
      throw new Error('敵人圖集尺寸不符');
    }
    const texture = scene.textures.addImage(enemyTexture, image);
    if (!texture) throw new Error('敵人圖集註冊失敗');
    try {
      for (const [name, { rect: [x, y, width, height] }] of Object.entries(enemyManifest.frames)) {
        if (!texture.add(name, 0, x, y, width, height)) throw new Error('敵人畫格註冊失敗');
      }
    } catch (error) {
      scene.textures.remove(enemyTexture);
      throw error;
    }
    return true;
  } finally {
    window.clearTimeout(timer);
  }
}

export class EnemyVisual {
  readonly root: Phaser.GameObjects.Container;
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly substitute: Phaser.GameObjects.Graphics;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly aura: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private readonly bar: Phaser.GameObjects.Rectangle;
  private readonly backing: Phaser.GameObjects.Rectangle;
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)');
  private direction: EnemyDirection = 'south';
  private last?: Point;
  private shownFrame?: string;
  private defeated = false;
  private phase?: EnemyPhase;

  constructor(private readonly scene: Phaser.Scene, readonly kind: EnemyKind) {
    const boss = kind === 'mosswood-guardian';
    const wind = kind === 'wind-seed';
    const radius = boss ? 22 : 12;
    const color = wind ? 0x75cfd9 : boss ? 0xa2885f : 0x93b16a;
    this.shadow = scene.add.ellipse(0, 1, radius * 2.4, radius * .55, 0x0c1813, .54);
    this.sprite = scene.add.image(0, 0, '__DEFAULT').setVisible(false);
    this.substitute = scene.add.graphics().fillStyle(color).lineStyle(2, 0xfff4bf, .95);
    if (wind) {
      this.substitute.fillPoints([{ x: 0, y: -30 }, { x: 13, y: -16 }, { x: 0, y: -2 }, { x: -13, y: -16 }], true);
    } else this.substitute.fillRoundedRect(-radius, -radius * 2, radius * 2, radius * 2, 5);
    this.substitute.fillStyle(0xfff1bd).fillCircle(-4, -radius, 2).fillCircle(4, -radius, 2);
    this.aura = scene.add.graphics().setVisible(false);
    this.label = scene.add.text(0, -42, enemyNames[kind], {
      fontSize: boss ? '16px' : '13px', color: '#fff4d2', backgroundColor: '#182f29',
      padding: { x: 3, y: 1 },
    }).setOrigin(.5, 1);
    const width = boss ? 68 : 29;
    this.backing = scene.add.rectangle(-width / 2, 0, width, 5, 0x14221b, .95).setOrigin(0, .5);
    this.bar = scene.add.rectangle(-width / 2, 0, width, 3, 0xffbf72).setOrigin(0, .5);
    this.root = scene.add.container(0, 0, [
      this.shadow, this.substitute, this.sprite, this.aura, this.label, this.backing, this.bar,
    ]).setData('visual', this);
  }

  draw(point: Point, phase: EnemyPhase, health: number, now: number, hit: boolean,
    heroHeight: number, aim?: EnemyDirection, preview = false, maxHealth: number = enemies[this.kind].health) {
    if (this.last && !aim) this.direction = enemyDirection({ x: point.x - this.last.x, y: point.y - this.last.y }, this.direction);
    if (aim) this.direction = aim;
    const moved = this.last && Math.hypot(point.x - this.last.x, point.y - this.last.y) >= .12;
    this.last = point;
    this.root.setPosition(point.x, point.y).setDepth(point.y);
    if (!health) {
      this.root.setVisible(false);
      if (!this.defeated && !preview) {
        this.burst(point, true);
        this.root.setData('defeated', true);
      }
      this.defeated = true;
      return;
    }
    this.root.setVisible(true);

    const guardian = this.kind === 'mosswood-guardian';
    const wind = this.kind === 'wind-seed';
    const vulnerable = guardian && phase === 'recovery';
    this.root.setData('vulnerable', vulnerable);
    this.root.setData('phase', phase);
    if (guardian && phase === 'active' && this.phase !== phase && !preview) this.burst(point, false);
    this.phase = phase;
    const charge = phase === 'telegraph';
    const height = heroHeight * bodyRatios[this.kind];
    const bob = this.motion.matches ? 0 : Math.sin(now / (guardian ? 430 : wind ? 270 : 160));
    const breathe = phase === 'active' ? 1 : charge ? .95 : 1 + bob * (guardian ? .012 : .022);
    const rise = wind ? 12 + 3 * bob : moved && !guardian ? Math.abs(bob) * 2 : 0;
    const { frame, flipX, layout } = runtimeEnemyFrame(this.kind, this.direction);
    const textured = this.scene.textures.exists(enemyTexture);
    this.sprite.setVisible(textured);
    this.substitute.setVisible(!textured);
    if (textured && this.shownFrame !== frame) {
      this.sprite.setTexture(enemyTexture, frame);
      this.shownFrame = frame;
    }
    const recoil = hit && !this.motion.matches ? (this.direction === 'east' ? -2 : this.direction === 'west' ? 2 : 0) : 0;
    if (textured) {
      const scale = height / layout.bodyPixels;
      this.sprite.setOrigin((flipX ? layout.rect[2] - layout.anchor[0] : layout.anchor[0]) / layout.rect[2],
        layout.anchor[1] / layout.rect[3]).setFlipX(flipX)
        .setScale(scale, scale * breathe).setPosition(recoil, -rise);
      if (hit) this.sprite.setTint(0xffefb0);
      else this.sprite.clearTint();
    }
    this.substitute.setPosition(recoil, -rise).setAlpha(hit ? .57 : 1);
    this.shadow.setScale(wind ? 1 - bob * .08 : 1, 1);
    this.aura.setVisible(vulnerable || (wind && charge));
    if (vulnerable || (wind && charge)) {
      const center = guardian ? -height * .55 : -rise - height * .5;
      const radius = guardian ? 13 : 11;
      const glow = vulnerable ? 0x9ef2dc : 0xdcf8ff;
      this.aura.clear().fillStyle(glow, .18 + bob * .045).fillCircle(0, center, radius)
        .lineStyle(2, glow, .95).strokeCircle(0, center, radius * .65);
    }

    const label = preview ? enemyNames[this.kind] : vulnerable ? '核心可攻擊' : enemyNames[this.kind];
    if (this.label.text !== label) this.label.setText(label);
    const labelY = -Math.max(height + rise, guardian ? 47 : 35) - 9;
    this.label.setY(labelY).setVisible(!guardian || preview || vulnerable);
    this.backing.setY(labelY + 5).setVisible(!preview && !guardian);
    this.bar.setY(labelY + 5).setScale(health / maxHealth, 1).setVisible(!preview && !guardian);
  }

  private burst(point: Point, defeat: boolean) {
    const color = this.kind === 'wind-seed' ? 0x9de9ec : this.kind === 'bamboo-sprout' ? 0xcae491 : 0xf2cc9b;
    const count = this.motion.matches ? 1 : 5;
    for (let i = 0; i < count; i++) {
      const y = point.y - (defeat ? 17 : 3);
      const angle = Math.PI * 2 * i / count;
      const particle = this.scene.add.ellipse(point.x, y, defeat ? 7 : 12, defeat ? 3 : 5, color, .83)
        .setRotation(angle).setDepth(point.y + 1).setName(defeat ? 'enemy-defeat' : 'guardian-impact');
      if (this.motion.matches) this.scene.time.delayedCall(175, () => particle.destroy());
      else this.scene.tweens.add({
        targets: particle, x: point.x + Math.cos(angle) * 28, y: y + Math.sin(angle) * 15 - 8,
        alpha: 0, duration: defeat ? 390 : 240, onComplete: () => particle.destroy(),
      });
    }
  }
}
