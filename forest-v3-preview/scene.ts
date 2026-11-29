import { ForestAudio, soundsForEvent } from './audio';
import { combatV2Enemies, combatV2Encounters, swordStages, ultimate } from '../src/forest-v3/domain/combatV2';
import { CombatFeedback, explorationSwordInterval } from './combatFeedback';
import type Phaser from 'phaser';
import { Encounter, type EntryRequest } from '../src/forest-v3/domain/encounter';
import { Hayate, Recruitment, companionSnapshot, recruitmentPhrase, type EnglishCompletion } from '../src/forest-v3/domain/companion';
import { distance, scale, unit, sub, type Point, type AttackWindow, type CombatEvent } from '../src/forest-v3/domain/contracts';
import { initialProgress, proposeWindRune, type RewardProposal } from '../src/forest-v3/domain/progression';
import { enemies, tuning } from '../src/forest-v3/domain/tuning';
import { encounterAreas, guardianGeometry, type EncounterId } from '../src/forest-v3/world/encounters';
import { checkpoints, forestRegionId, landmarks, safeAnchors } from '../src/forest-v3/world/world';
import { getRoutePoints } from '../src/forest-v3/world/routes';
import { addSoftShadow } from '../src/art/villageAtmosphere';
import { SpeechRecognitionService } from '../src/speech/SpeechRecognitionService';
import { selectSpokenMatch } from '../src/speech/matchSpokenText';
import { AlphaSave, alphaSlot } from './save';
import { forestGeometry } from './geometry';
import { EnemyVisual, prepareEnemyAtlas } from './enemyVisual';
import { bodyRatios, enemyDirection, type EnemyDirection, type EnemyKind } from './enemyArt';
import { standingHeight } from '../forest-preview/composition';
import eastFox from './assets/hayate-east.webp?url';
import westFox from './assets/hayate-west.webp?url';
import northFox from './assets/hayate-north.webp?url';
import southFox from './assets/hayate-south.webp?url';

type ForestClass = typeof import('../forest-preview/ForestScene').ForestScene;
const fox = { east: eastFox, west: westFox, north: northFox, south: southFox };
type Direction = keyof typeof fox;
const bodyHeight: Record<Direction, number> = { east: 113, west: 112, north: 132, south: 115 };
const labels: Record<EncounterId, string> = {
  'lantern-sprout': '石燈小徑・竹芽',
  'east-wind-pair': '橋東試煉・竹芽與風籽',
  'mosswood-guardian': '苔木守衛',
};
const near = (a: Point, b: Point, radius = 42) => distance(a, b) < radius;
function element<T extends HTMLElement>(tag: string, parent: Element, text?: string): T {
  const result = document.createElement(tag) as T;
  if (text) result.textContent = text;
  parent.append(result);
  return result;
}
function button(parent: Element, text: string, click: () => void) {
  const result = element<HTMLButtonElement>('button', parent, text);
  result.type = 'button';
  result.addEventListener('click', click);
  return result;
}

export function alphaScene(Base: ForestClass, presentation: { database?: string; audioKey?: string; cinematic?: boolean } = {}): ForestClass {
  return class ForestAlpha extends Base {
    private readonly save = new AlphaSave(undefined, presentation.database);
    private progress = initialProgress();
    private active?: EncounterId;
    private readonly audio = new ForestAudio(presentation.audioKey);
    private readonly cinematicSigns: Phaser.GameObjects.Text[] = [];
    private readonly v2 = new URLSearchParams(location.search).get('combat') !== 'baseline';
    private ultimateButton!: HTMLButtonElement;
    private combatStatus!: HTMLOutputElement;
    private ultimateQueued = false;
    private ultimateKey!: Phaser.Input.Keyboard.Key;
    private ultimateHeld = false;
    private combatFeedback!: CombatFeedback;
    private readonly encounterPreviews = new Map<EncounterId, {
      sign: Phaser.GameObjects.Text;
      marker: Phaser.GameObjects.Graphics;
      figures: Phaser.GameObjects.Container[];
    }>();
    private actionStatus!: HTMLOutputElement;
    private swordReadyAt = 0;
    private enemySize!: HTMLInputElement | HTMLSelectElement;
    private enemyAssetStatus!: HTMLOutputElement;
    private bossStatus!: HTMLOutputElement;
    private readonly enemyAim = new Map<string, EnemyDirection>();
    private readonly flashAt = new Map<string, number>();
    private enemyPoints: (Point & { height: number })[] = [];
    private readonly geometry = forestGeometry(() => this.active ? encounterAreas[this.active].bounds : undefined,
      p => this.cameras.main.worldView.contains(p.x, p.y));
    private readonly encounter = new Encounter({
      combatV2: this.v2,
      encounters: this.v2 ? combatV2Encounters : undefined,
      world: this.geometry, clock: () => performance.now(), attemptId: () => crypto.randomUUID(),
      storage: this.save, slot: alphaSlot,
      fixedAttackFacings: { 'mosswood-guardian:0': guardianGeometry.facing },
      enemies: this.v2 ? combatV2Enemies : { ...enemies, 'mosswood-guardian': { ...enemies['mosswood-guardian'], speed: 0 } },
    });
    private readonly hayate = new Hayate(this.geometry, () => performance.now());
    private readonly recruitment = new Recruitment();
    private readonly speech = new SpeechRecognitionService();
    private speechSession?: AbortController;
    private dialogue?: HTMLDialogElement;
    private foxShadow?: Phaser.GameObjects.Image;
    private companion?: Phaser.GameObjects.Image;
    private paws: Point = safeAnchors['hayate-side'].point;
    private trail: Point[] = [];
    private direction: Direction = 'south';
    private readonly effects = new Map<string, Phaser.GameObjects.Graphics>();
    private readonly bolts = new Map<string, Phaser.GameObjects.Arc>();
    private readonly enemyViews = new Map<string, Phaser.GameObjects.Container>();
    private cast = false;
    private loaded = false;
    private working = false;
    private result = '';
    private health!: HTMLOutputElement;
    private saveStatus!: HTMLOutputElement;
    private retreat!: HTMLButtonElement;
    private retry!: HTMLButtonElement;
    private readonly lifecycle = new AbortController();

    override async create() {
      await super.create();
      if (!this.controlsReady) return;
      document.body.classList.add('forest-alpha');
      const panel = element<HTMLElement>('aside', document.body);
      panel.id = 'alpha-hud';
      panel.setAttribute('aria-label', '試玩冒險狀態');
      this.setupAudio(panel);
      this.ultimateKey = this.input.keyboard!.addKey('L');
      this.ultimateButton = button(panel, '風之奧義', () => { this.ultimateQueued = true; });
      this.ultimateButton.hidden = true;
      this.combatStatus = element<HTMLOutputElement>('output', panel);
      this.combatStatus.hidden = true;
      this.health = element<HTMLOutputElement>('output', panel, '霧竹林 3.0 試玩版');
      this.health.setAttribute('aria-live', 'off');
      this.saveStatus = element<HTMLOutputElement>('output', panel);
      this.saveStatus.hidden = true;
      this.retreat = button(panel, '安全撤退', () => this.exitCombat());
      this.retry = button(panel, '重試', () => {
        if (this.encounter.hud.phase === 'settlement') void this.settle();
        else if (this.active) {
          const id = this.active;
          this.exitCombat();
          if (!this.active) void this.enter(id, true);
        }
      });
      this.retreat.hidden = this.retry.hidden = true;
      const cast = document.querySelector<HTMLButtonElement>('#east-cast-button')!;
      cast.textContent = '風之刃';
      cast.addEventListener('click', () => { this.cast = true; }, { signal: this.lifecycle.signal });
      const pause = () => {
        this.speechSession?.abort();
        window.speechSynthesis?.cancel();
        this.cast = false;
        this.controls.reset();
        this.ultimateQueued = false;
        this.audio.suspend();
        this.encounter.pause();
        this.combatFeedback?.clear();
      };
      const resume = () => { this.encounter.resume(); this.audio.resume(); };
      document.addEventListener('visibilitychange', () => document.hidden ? pause() : resume(), { signal: this.lifecycle.signal });
      window.addEventListener('blur', pause, { signal: this.lifecycle.signal });
      window.addEventListener('focus', resume, { signal: this.lifecycle.signal });
      this.game.events.on('pause', pause);
      this.game.events.on('resume', resume);
      this.events.once('shutdown', () => {
        this.game.events.off('pause', pause);
        this.game.events.off('resume', resume);
        pause();
        this.lifecycle.abort();
        this.audio.destroy();
        panel.remove();
        this.dialogue?.remove();
      });
      this.actionStatus = element<HTMLOutputElement>('output', panel);
      this.actionStatus.hidden = true;
      this.actionStatus.className = 'alpha-action-status';
      this.enemyAssetStatus = element<HTMLOutputElement>('output', panel);
      this.enemyAssetStatus.hidden = true;
      this.enemyAssetStatus.setAttribute('role', 'status');
      this.bossStatus = element<HTMLOutputElement>('output', panel);
      this.bossStatus.hidden = true;
      this.bossStatus.className = 'alpha-boss-status';
      this.enemySize = document.querySelector<HTMLInputElement | HTMLSelectElement>('[name="size"]')!;
      this.combatFeedback = new CombatFeedback(this);
      this.markRoutes();
      this.markEncounters();
      try {
        const saved = await this.save.load();
        this.progress = saved.progress;
        this.placePlayer(safeAnchors[checkpoints[saved.checkpoint]].point);
        this.updateHud();
        if (this.progress.companion.collected) this.paws = this.player.body.center.clone();
        if (this.progress.treasures.includes('west-chest')) this.chestArt.setTexture('chest-open');
      } catch {
        this.storageWarning('暫時無法讀取試玩存檔。原存檔已保留。');
      }
      if (presentation.cinematic) this.events.once('cinematic-hud-request', this.updateHud, this);
      this.loaded = true;
      void this.loadCompanion();
      void prepareEnemyAtlas(this, this.lifecycle.signal).catch(() => {
        if (this.lifecycle.signal.aborted) return;
        this.enemyAssetStatus.textContent = '敵人圖像未載入，已使用替代標記。';
        this.enemyAssetStatus.hidden = false;
      });
    }

    private setupAudio(panel: HTMLElement) {
      if (!this.v2) return;
      const options = element('details', panel);
      options.className = 'alpha-audio-options';
      element('summary', options, '聲音');
      const enabled = this.audio.preferences;
      for (const [key, title] of [['music', '音樂'], ['sfx', '音效']] as const) {
        const label = element('label', options, title);
        const input = element<HTMLInputElement>('input', label);
        input.type = 'range';
        input.min = '0'; input.max = '1'; input.step = '.05';
        input.value = String(enabled[key]);
        input.addEventListener('input', () => this.audio.set({ [key]: Number(input.value) }));
      }
      const label = element('label', options, '靜音');
      const mute = element<HTMLInputElement>('input', label);
      mute.type = 'checkbox'; mute.checked = enabled.mute;
      mute.addEventListener('change', () => this.audio.set({ mute: mute.checked }));
      const activate = () => { void this.audio.unlock(); };
      const listener = { signal: this.lifecycle.signal };
      document.addEventListener('pointerdown', activate, listener);
      document.addEventListener('pointerup', activate, listener);
      document.addEventListener('keydown', activate, listener);
    }

    private async loadCompanion() {
      try {
        const signal = this.lifecycle.signal;
        const files = await Promise.all(Object.entries(fox).map(async ([direction, url]) => {
          const image = new Image();
          image.src = url;
          let timer: number | undefined;
          try {
            await Promise.race([image.decode(), new Promise<never>((_, reject) => {
              timer = window.setTimeout(() => reject(new Error('image timeout')), 5000);
            })]);
          } finally {
            window.clearTimeout(timer);
          }
          return { direction, image };
        }));
        if (signal.aborted) return;
        for (const { direction, image } of files) {
          if (!this.textures.addImage('hayate-' + direction, image)) throw new Error(direction);
        }
        this.foxShadow = addSoftShadow(this, this.paws.x, this.paws.y + 1, 22, 8).setVisible(false);
        this.companion = this.add.image(this.paws.x, this.paws.y, 'hayate-south').setVisible(false);
      } catch {
        this.storageWarning('疾風圖像暫時無法顯示，仍可探索與完成試玩。');
      }
    }

    protected override get usesForestDemoActions(): boolean { return false; }

    protected override moveForestPlayer(direction: Phaser.Math.Vector2, now: number): boolean {
      const sword = this.controls.consume('attack');
      const burst = this.ultimateQueued || (this.ultimateKey.isDown && !this.ultimateHeld);
      this.ultimateHeld = this.ultimateKey.isDown;
      this.ultimateQueued = false;
      const k = this.castKey.isDown && !this.castHeld;
      this.castHeld = this.castKey.isDown;
      const blade = this.cast || k;
      this.cast = false;
      if (!this.loaded || this.dialogue?.open) {
        this.player.body.setVelocity(0, 0);
        return false;
      }
      if (!this.active) {
        if (blade && !this.progress.chapterWindBlade) {
          this.result = '先在第一章取得風之刃。';
          this.time.delayedCall(2700, () => { this.result = ''; });
        }
        const dodgeStarted = super.moveForestPlayer(direction, now);
        if (dodgeStarted) this.combatFeedback.startDodge(this.player.body.center, this.player.facing, now);
        if (sword && now >= this.swordReadyAt && !dodgeStarted && now >= this.exploreDodgeUntil) {
          this.swing(this.player.body.center, this.player.facing, now);
        } else if (sword && now >= this.swordReadyAt) {
          this.showAction('閃避後可揮劍', now + 240);
        }
        if (dodgeStarted) {
          this.audio.play('dodge');
          this.exploreDodgeUntil = now + tuning.dodgeDuration;
          this.showAction('閃避・回復中', now + tuning.dodgeCooldown);
        }
        return dodgeStarted;
      }
      const dodge = this.controls.consume('dodge');
      this.encounter.update({ move: direction, sword, dodge, windBlade: blade, ultimate: burst });
      this.placePlayer(this.encounter.playerPosition);
      let dodgeStarted = false;
      let swordStarted = false;
      for (const event of this.encounter.drainEvents()) {
        this.renderEvent(event, now);
        if (event.type === 'ActionStarted' && event.action === 'dodge') dodgeStarted = true;
        if (event.type === 'ActionStarted' && event.action === 'sword') swordStarted = true;
      }
      if (sword && !swordStarted && this.encounter.hud.phase === 'active' && now >= this.actionUntil) {
        this.showAction('調整姿勢後再揮劍', now + 260);
      }
      this.renderEnemies(now);
      this.renderProjectiles();
      if (this.encounter.hud.phase === 'settlement' && !this.working && !this.settlementAttempted) {
        this.settlementAttempted = true;
        void this.settle();
      }
      this.updateHud();
      return dodgeStarted;
    }
    private exploreDodgeUntil = 0;
    private actionUntil = 0;
    private showAction(label: string, until: number) {
      this.actionUntil = until;
      this.actionStatus.textContent = label;
      this.actionStatus.hidden = false;
    }

    private swing(origin: Point, facing: Point, now: number, stage?: number) {
      this.combatFeedback.slash(origin, facing, now, stage);
      const strike = stage ? swordStages[stage - 1] : undefined;
      this.swordReadyAt = now + (strike ? strike.windup + strike.active + strike.recovery : explorationSwordInterval);
      this.showAction(stage === 3 ? '三連斬・終擊' : stage === 2 ? '二連斬' : '揮劍・收招中', this.swordReadyAt);
      if (!this.active) this.audio.play('slash');
    }

    private castHeld = false;
    private settlementAttempted = false;

    override update(now: number, delta: number) {
      const before = this.loaded ? this.player.body.center.clone() : undefined;
      super.update(now, delta);
      if (before && !this.dialogue?.open) {
        this.followCompanion(delta, before);
        this.combatFeedback.update(this.forestAvatar, now);
        this.updateEncounterPreviews(now);
        if (!this.actionStatus.hidden && now >= this.actionUntil) this.actionStatus.hidden = true;
      }
    }

    private placePlayer(p: Point) {
      if (this.player.body.center.x !== p.x || this.player.body.center.y !== p.y) this.player.body.reset(p.x, p.y);
      this.player.body.setVelocity(0, 0);
      this.player.syncView();
    }

    private storageWarning(message: string) {
      this.saveStatus.hidden = false;
      this.saveStatus.textContent = message;
      this.saveStatus.setAttribute('role', 'status');
    }

    private markRoutes() {
      for (const id of ['west-lookout', 'guardian-entrance', 'skirmish-entry'] as const) {
        const points = getRoutePoints(id);
        const path = this.add.graphics().setDepth(-.1);
        path.lineStyle(4, 0xa48d63, .24);
        path.strokePoints([...points]);
      }
      // Reuse the existing upstream cascade painting at the dry-land lookout.
      if (this.textures.exists('batch-falls')) {
        const face = this.add.image(148, 361, 'batch-falls').setOrigin(.58, .29).setDepth(-.15);
        const ratio = 70 / face.width;
        face.setScale(ratio);
      }
      const signs = [
        [515, 584, '瀑布 ←　　木橋 ↗'],
        [175, 372, '聽見瀑布了・沿原路返回'],
        [798, 437, '橋東試煉 ↓'],
        [1016, 295, '守衛清地 →'],
      ] as const;
      for (const [x, y, label] of signs) {
        const sign = this.add.text(x, y, label, { fontSize: '14px', color: '#fff0c4', backgroundColor: '#1c3429',
          padding: { x: 5, y: 3 } }).setOrigin(.5, 1).setDepth(y - 1);
        if (presentation.cinematic) this.cinematicSigns.push(sign);
      }
    }

    private async enter(id: EncounterId, assisted = false) {
      if (this.working || this.active) return;
      this.working = true;
      try { this.progress = await this.save.read(alphaSlot); }
      catch { this.storageWarning('無法讀取試玩存檔。此回合可練習，獎勵可能無法保存。'); }
      this.working = false;
      const area = encounterAreas[id];
      if (this.lifecycle.signal.aborted) return;
      const request: EntryRequest = {
        encounterId: id, regionId: forestRegionId, spawnId: id + '-entry',
        enemySpawnIds: area.spawns.map((_, i) => id + '-enemy-' + i),
        landmarkId: area.landmarkId, checkpointId: area.checkpointId, assisted,
        practice: this.progress.cleared.includes(id),
      };
      if (!this.encounter.enter(request, this.progress)) {
        this.result = '還不能挑戰。先完成橋東試煉。';
        return;
      }
      this.active = id;
      for (const sign of this.cinematicSigns) {
        sign.setVisible(distance(sign, encounterAreas[id].entry) >= 135);
      }
      this.audio.setMode(id === 'mosswood-guardian' ? 'guardian' : 'combat');
      this.flashAt.clear();
      this.enemyAim.clear();
      this.settlementAttempted = false;
      this.result = '';
      this.hayate.beginAttempt(this.encounter.currentAttempt);
      this.placePlayer(this.encounter.playerPosition);
      void this.save.checkpoint(area.checkpointId).catch(() => this.storageWarning('安全據點未能儲存。'));
      this.updateHud();
    }

    private exitCombat() {
      if (this.working) return;
      const point = this.encounter.retreat();
      if (!point) return;
      for (const view of this.enemyViews.values()) view.destroy();
      this.enemyViews.clear();
      for (const mark of this.effects.values()) mark.destroy();
      this.effects.clear();
      for (const bolt of this.bolts.values()) bolt.destroy();
      this.bolts.clear();
      this.active = undefined;
      this.cinematicSigns.forEach(sign => sign.setVisible(true));
      this.audio.setMode('forest');
      this.bossStatus.hidden = true;
      this.combatFeedback.clear();
      this.flashAt.clear();
      this.enemyAim.clear();
      this.result = '';
      this.enemyPoints = [];
      this.hayate.beginAttempt();
      this.placePlayer(point);
      this.updateHud();
    }

    private updateHud() {
      const hud = this.encounter.hud;
      if (presentation.cinematic) this.events.emit('cinematic-hud', hud);
      const info = this.active
        ? `體力 ${hud.health}／5　風力 ${hud.spirit}／4${hud.practice ? '　練習' : ''}`
        : `風印 ${this.progress.seals}　${this.progress.companion.collected ? '疾風・羈絆 ' + this.progress.companion.bondStage : '探索霧竹林'}`;
      if (this.health.textContent !== info) this.health.textContent = info;
      this.retreat.hidden = !this.active;
      this.combatStatus.hidden = !this.v2 || hud.phase !== 'active';
      const status = (hud.counterDeadline ? (this.progress.companion.collected ? '疾風提醒・可反擊' : '可反擊') : hud.dodgeReady ? '可閃避' : '閃避回復')
        + `　連斬 ${hud.comboStage ?? 0}／3　`
        + (hud.ultimateSpent ? '奧義已用' : `奧義 ${hud.ultimateCharge ?? 0}／${ultimate.charge}`);
      if (this.combatStatus.textContent !== status) this.combatStatus.textContent = status;
      this.ultimateButton.hidden = !this.v2 || hud.phase !== 'active' || hud.ultimateCharge !== ultimate.charge;
      this.retry.hidden = !this.active || !['failed', 'settlement'].includes(hud.phase);
      this.retry.textContent = hud.phase === 'settlement' ? '重試儲存' : '再挑戰';
      this.retreat.textContent = hud.phase === 'cleared' ? '離開試煉' : '安全撤退';
    }

    private async commit(proposal?: RewardProposal): Promise<boolean> {
      if (!proposal || this.working) return false;
      this.working = true;
      const result = await this.save.commit(alphaSlot, proposal);
      this.working = false;
      if (result.status === 'confirmed') {
        this.progress = result.progress;
        this.updateHud();
        return true;
      }
      this.storageWarning('這次進度沒有存下來，可以再試一次。');
      return false;
    }

    private async settle() {
      if (this.working) return;
      this.working = true;
      const result = await this.encounter.settle();
      this.working = false;
      if (result.status !== 'confirmed') {
        this.storageWarning('獎勵尚未存下來。可重試儲存，或安全撤退。');
        return;
      }
      this.progress = result.progress;
      this.result = this.active === 'mosswood-guardian'
        ? '取得守衛徽章！可循捷徑回入口，或留下來練習。'
        : '試煉完成！可離開，也能再來練習。';
      this.updateHud();
    }

    protected override forestInteraction(pressed: boolean): string {
      if (!this.loaded) return '讀取試玩進度…';
      if (this.active) {
        const phase = this.encounter.hud.phase;
        if (phase === 'failed') return '先休息一下。可用「再挑戰」或安全撤退。';
        if (phase === 'settlement') return '保存試煉獎勵…';
        if (phase === 'cleared') return this.result;
        const hint = this.hayate.hint?.text;
        if (hint) return hint;
        return this.active === 'mosswood-guardian'
          ? '留意橙色範圍，向旁閃避。守衛露出核心時再揮劍。'
          : '避開橙色範圍。靠近敵人後揮劍。';
      }
      const p = this.player.body.center;
      if (near(p, safeAnchors['west-chest-interact'].point, 33)) {
        if (this.progress.treasures.includes('west-chest')) return '已取得瀑布寶藏。走原路回岔路。';
        if (pressed) void this.commit({ kind: 'treasure', landmarkId: 'west-chest' }).then(ok => {
          if (ok) { this.chestArt.setTexture('chest-open'); this.audio.play('treasure'); }
        });
        return '發現藏在瀑布小徑的寶箱！按「互動」。';
      }
      if (near(p, landmarks['shrine-approach'].point)) {
        if (this.progress.companion.collected) return '疾風已加入。靈狐會跟在你身後。';
        if (pressed && !this.working && !this.dialogue?.open) void this.discoverCompanion();
        return '神社旁有腳步聲。按「互動」打招呼。';
      }
      if (near(p, landmarks['east-return'].point)) {
        if (pressed) {
          this.placePlayer(safeAnchors['south-entry'].point);
          this.trail = [];
          if (this.progress.companion.collected) this.paws = this.player.body.center.clone();
          void this.save.checkpoint('south-entry').catch(() => this.storageWarning('入口據點未能儲存。'));
        }
        return '按「互動」，由原有捷徑回入口。';
      }
      if (near(p, landmarks['village-return'].point, 27)) {
        if (pressed) window.location.href = `${import.meta.env.BASE_URL}forest-preview/`;
        return this.progress.badge ? '冒險完成！按「互動」回穩定版森林。' : '按「互動」離開試玩。';
      }
      for (const id of Object.keys(encounterAreas) as EncounterId[]) {
        const area = encounterAreas[id];
        if (!near(p, landmarks[area.landmarkId].point, id === 'lantern-sprout' ? 46 : 36)) continue;
        if (id === 'mosswood-guardian' && !this.progress.cleared.includes('east-wind-pair')) return '先到橋東完成竹芽與風籽的試煉。';
        if (pressed) void this.enter(id);
        return labels[id] + (this.progress.cleared.includes(id) ? '・按「互動」再練習。' : '・按「互動」挑戰。');
      }
      const rune = proposeWindRune(this.progress, near(p, landmarks['east-junction'].point, 28));
      if (rune) {
        if (pressed) void this.commit(rune);
        return '把風印化為風符，延長風之刃。按「互動」。';
      }
      if (this.result) return this.result;
      if (this.progress.companion.collected && !this.progress.treasures.includes('west-chest') &&
        near(p, safeAnchors['falls-lookout'].point, 125)) return '疾風望向瀑布旁：沿著石頭找找寶箱。';
      if (this.progress.badge) return '已取得守衛徽章。可尋寶、再練習，或從東側捷徑返回。';
      if (p.x > 740) return this.progress.cleared.includes('east-wind-pair')
        ? '往北找疾風，或循東側小徑挑戰苔木守衛。' : '沿橋東小徑往南，挑戰竹芽與風籽。';
      return this.progress.cleared.includes('lantern-sprout') || p.y < 505
        ? '往北過木橋，橋東還有一場試煉。'
        : '往北沿石燈找到竹芽。靠近劍標後按「互動」。';
    }

    private async discoverCompanion() {
      if (!this.progress.companion.discovered && !await this.commit(this.recruitment.discover(true, true))) return;
      if (!this.recruitment.begin(companionSnapshot(this.progress, Boolean(this.companion)), true, true)) return;
      this.audio.setSpeech(true);
      let joined = false;
      const dialogue = element<HTMLDialogElement>('dialog', document.body);
      this.dialogue = dialogue;
      dialogue.id = 'alpha-practice';
      const title = element('h2', dialogue, '邀請疾風同行');
      title.id = 'alpha-phrase-title';
      dialogue.setAttribute('aria-labelledby', title.id);
      element('p', dialogue, '跟我來。');
      const phrase = element('p', dialogue, recruitmentPhrase);
      phrase.lang = 'en';
      const feedback = element<HTMLOutputElement>('output', dialogue, '可以跟讀，或使用輔助練習。');
      feedback.setAttribute('role', 'status');
      element('p', dialogue, '語音只比對聽到的文字。瀏覽器可能透過網路處理語音。');
      const say = button(dialogue, '聽英文', () => {
        if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
          feedback.textContent = '目前無法播放，可以看著句子練習。';
          return;
        }
        window.speechSynthesis.cancel();
        const line = new SpeechSynthesisUtterance(recruitmentPhrase);
        line.lang = 'en-US';
        line.onerror = () => { feedback.textContent = '目前無法播放，可以看著句子練習。'; };
        window.speechSynthesis.speak(line);
      });
      const finish = async (mode: EnglishCompletion) => {
        this.speechSession?.abort();
        if (await this.commit(this.recruitment.complete(mode))) {
          joined = true;
          this.paws = safeAnchors['hayate-side'].point;
          dialogue.close();
        } else {
          this.recruitment.begin(companionSnapshot(this.progress, Boolean(this.companion)), true, true);
          feedback.textContent = '還沒能儲存，請再試一次。';
        }
      };
      const listen = button(dialogue, '開啟麥克風', () => {
        if (this.speechSession) return;
        window.speechSynthesis?.cancel();
        const session = new AbortController();
        this.speechSession = session;
        listen.disabled = say.disabled = true;
        feedback.textContent = '正在準備麥克風…';
        void this.speech.recognize('en-US', session.signal, phase => {
          feedback.textContent = phase === 'listening' ? '請念出英文句子。' : '正在聽…';
        }).then(result => {
          if (session.signal.aborted) return;
          if (selectSpokenMatch(result, recruitmentPhrase)) {
            feedback.textContent = '聽到了！疾風準備好了。';
            void finish('recognized');
          } else {
            feedback.textContent = result.transcript
              ? `聽到：${result.transcript}。試著再念一次。` : '這次沒聽清楚，可以再試一次。';
          }
        }).catch(() => {
          if (!session.signal.aborted) feedback.textContent = '這次無法使用麥克風。可以重試或用輔助練習。';
        }).finally(() => {
          if (this.speechSession === session) this.speechSession = undefined;
          listen.disabled = say.disabled = false;
        });
      });
      button(dialogue, '完成輔助練習', () => { if (!this.working) void finish('assisted'); });
      button(dialogue, '稍後再來', () => dialogue.close());
      this.controls.reset();
      if (this.input.keyboard) this.input.keyboard.enabled = false;
      dialogue.addEventListener('close', () => {
        this.audio.setSpeech(false);
        if (joined) this.audio.play('recruit');
        if (this.input.keyboard) this.input.keyboard.enabled = true;
        this.speechSession?.abort();
        window.speechSynthesis?.cancel();
        this.recruitment.cancel();
        this.dialogue = undefined;
        dialogue.remove();
      }, { once: true });
      dialogue.showModal();
    }

    private followCompanion(delta: number, previous: Point) {
      const p = this.player.body.center;
      const visual = this.companion;
      if (!visual) return;
      if (distance(previous, p) < 55 && (!this.trail.length || distance(this.trail[0], previous) > 9)) {
        this.trail.unshift(previous);
        this.trail.length = Math.min(this.trail.length, 24);
      }
      const snapshot = companionSnapshot(this.progress, true);
      const walk = this.following.follow(snapshot, {
        ready: true, regionId: forestRegionId, companion: { id: 'hayate', position: this.paws, radius: 6 }, player: p,
        trailAnchorIds: this.trail.map((_, index) => 'trail-' + index),
        recoveryAnchorIds: this.trail.map((_, index) => 'trail-' + index),
        combat: Boolean(this.active), safeAnchorId: this.active === 'mosswood-guardian'
          ? 'guardian-companion-side' : this.active && encounterAreas[this.active].retreatId,
      });
      if (!snapshot.collected) {
        visual.setVisible(near(p, safeAnchors['hayate-side'].point, 130));
      } else if (walk.kind === 'hidden' || walk.kind === 'loading') visual.setVisible(false);
      else {
        visual.setVisible(true);
        if (walk.kind === 'recover') this.paws = walk.target;
        if (walk.kind === 'follow' || walk.kind === 'safe-side') {
          const offset = sub(walk.target, this.paws);
          const stride = Math.min(distance(this.paws, walk.target), Math.min(50, delta) * .123 *
            (walk.kind === 'follow' ? walk.speedRatio : .95));
          const desired = scale(unit(offset), stride);
          const next = this.geometry.move({ id: 'hayate', radius: 6, position: this.paws },
            { x: this.paws.x + desired.x, y: this.paws.y + desired.y }, forestRegionId);
          if (distance(this.paws, next) > .05) {
            this.direction = Math.abs(offset.x) > Math.abs(offset.y)
              ? offset.x > 0 ? 'east' : 'west' : offset.y > 0 ? 'south' : 'north';
          }
          this.paws = next;
        }
      }
      this.foxShadow?.setPosition(this.paws.x, this.paws.y + 1).setVisible(visual.visible);
      visual.setTexture('hayate-' + this.direction).setOrigin(.5, 213 / 256)
        .setScale(45.5 / bodyHeight[this.direction]).setPosition(this.paws.x, this.paws.y).setDepth(this.paws.y);
    }

    private readonly following = new Hayate({ ...this.geometry, anchor: id => {
      const match = /^trail-(\d+)$/.exec(id);
      const point = match && this.trail[Number(match[1])];
      return point ? { id, regionId: forestRegionId, point } : this.geometry.anchor(id);
    } }, () => performance.now());

    private renderProjectiles() {
      const shots = this.encounter.projectileState;
      for (const [id, view] of this.bolts) {
        if (!shots.some(shot => shot.attackId === id)) {
          view.destroy();
          this.bolts.delete(id);
        }
      }
      for (const { attackId, position: p } of shots) {
        const view = this.bolts.get(attackId) ?? this.add.circle(p.x, p.y, 7, 0xb2f6cc, .9).setStrokeStyle(2, 0xf6ffde);
        view.setPosition(p.x, p.y).setDepth(p.y + 1);
        this.bolts.set(attackId, view);
      }
    }

    private drawShape(graphics: Phaser.GameObjects.Graphics, event: AttackWindow, color: number, opacity: number) {
      const { origin: p, facing, shape } = event;
      const angle = Math.atan2(facing.y, facing.x);
      graphics.clear().fillStyle(color, opacity).lineStyle(2, color, Math.min(1, opacity + .35));
      if (shape.kind === 'sector') {
        const half = shape.degrees * Math.PI / 360;
        graphics.beginPath().moveTo(p.x, p.y).arc(p.x, p.y, shape.range, angle - half, angle + half, false)
          .closePath().fillPath().strokePath();
      } else {
        const corner = (u: number, v: number) => ({ x: p.x + facing.x * u - facing.y * v, y: p.y + facing.y * u + facing.x * v });
        const w = shape.halfWidth;
        graphics.fillPoints([corner(0, w), corner(shape.range, w), corner(shape.range, -w), corner(0, -w)], true);
      }
    }

    private renderEvent(event: CombatEvent, now: number) {
      this.hayate.consume(companionSnapshot(this.progress, Boolean(this.companion)), event);
      if (this.v2) for (const sound of soundsForEvent(event)) this.audio.play(sound);
      if (event.type === 'PerfectDodge') this.showAction('完美閃避・留意反擊', now + 550);
      if (event.type === 'CounterLanded') this.showAction('反擊命中', now + 360);
      if (event.type === 'AttackTelegraphed' || event.type === 'HitWindowOpened') {
        const warning = event.type === 'AttackTelegraphed';
        if (event.sourceId === 'player' && warning) return;
        if (event.sourceId !== 'player' && warning) this.enemyAim.set(event.sourceId, enemyDirection(event.facing, 'south'));
        const mark = this.effects.get(event.attackId) ?? this.add.graphics().setDepth(1300);
        this.effects.set(event.attackId, mark);
        this.drawShape(mark, event, event.sourceId === 'player' ? 0xbef9e4 : 0xffa751, warning ? .34 : .65);
      } else if (event.type === 'AttackEnded') {
        this.effects.get(event.attackId)?.destroy();
        this.enemyAim.delete(event.sourceId);
        this.effects.delete(event.attackId);
      } else if (event.type === 'HitResolved' && event.result === 'hit') {
        const target = event.targetId === 'player' ? this.player.body.center
          : this.encounter.enemyState.find(enemy => enemy.id === event.targetId)?.position;
        if (target && event.hpDelta < 0) {
          const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
          const number = this.add.text(target.x, target.y - 31, String(-event.hpDelta), {
            color: event.targetId === 'player' ? '#ffb6ab' : '#fff6cb', fontSize: '16px', stroke: '#172d24', strokeThickness: 4,
          }).setOrigin(.5).setDepth(1302);
          if (reduced) this.time.delayedCall(290, () => number.destroy());
          else this.tweens.add({ targets: number, y: number.y - 12, alpha: 0, duration: 290, onComplete: () => number.destroy() });
          if (!reduced && event.hpDelta <= -2) this.cameras.main.shake(65, presentation.cinematic ? .00075 : .0015);
          if (!reduced) for (const side of [-1, 1]) {
            const spark = this.add.circle(target.x, target.y - 18, 2, 0xfde5a1).setDepth(1301);
            this.tweens.add({ targets: spark, x: target.x + side * 14, y: spark.y - 9, alpha: 0,
              duration: 130, onComplete: () => spark.destroy() });
          }
          if (this.encounter.enemyState.some(foe => foe.id === event.targetId && foe.health === 0)) this.audio.play('defeat');
          if (event.targetId !== 'player') this.flashAt.set(event.targetId, now + 120);
          const flash = this.add.circle(target.x, target.y - 14, 11, 0xffeead, .85).setDepth(target.y + 2);
          this.time.delayedCall(95, () => flash.destroy());
        }
      } else if (event.type === 'ActionStarted') {
        if (event.action === 'sword') this.swing(event.origin, event.facing, now, event.stage);
        if (event.action === 'ultimate') {
          this.combatFeedback.slash(event.origin, event.facing, now, 3);
          this.showAction('風之奧義', now + 480);
        }
        if (event.action === 'dodge') {
          this.combatFeedback.startDodge(event.origin, event.facing, now);
          this.showAction('閃避・回復中', now + tuning.dodgeCooldown);
        }
      } else if (event.type === 'EncounterCleared' && !event.firstClear) {
        this.result = '練習完成！初次獎勵已領取。';
      }

    }

    protected override vegetationOpacity(image: Phaser.GameObjects.Image, x: number, y: number, size: number) {
      let opacity = super.vegetationOpacity(image, x, y, size);
      for (const foe of this.enemyPoints) {
        const occlusion = super.vegetationOpacity(image, foe.x, foe.y, foe.height / standingHeight * 100);
        // Fade only the foreground overlapping an enemy, without changing global forest layering.
        opacity = Math.min(opacity, Math.max(.16, 1 - (1 - occlusion) * 1.2));
      }
      return opacity;
    }

    private markEncounters() {
      for (const [id, area] of Object.entries(encounterAreas) as [EncounterId, typeof encounterAreas[EncounterId]][]) {
        const point = landmarks[area.landmarkId].point;
        const sign = this.add.text(point.x, point.y - 52, '⚔ ' + labels[id], {
          fontSize: '15px', color: '#fff0bc', backgroundColor: '#24352e',
          padding: { x: 6, y: 3 },
        }).setOrigin(.5, 1).setDepth(1299);
        const marker = this.add.graphics().setDepth(.1).lineStyle(2, 0xf3cc7e, .8);
        marker.strokeEllipse(point.x, point.y, 45, 17);
        const figures = area.spawns.map(({ enemy, point }) => this.enemyFigure(enemy)
          .setPosition(point.x, point.y).setDepth(point.y));
        this.encounterPreviews.set(id, { sign, marker, figures });
        sign.setVisible(false);
        marker.setVisible(false);
        figures.forEach(view => view.setVisible(false));
      }
    }

    private updateEncounterPreviews(now: number) {
      if (!this.active) this.enemyPoints = [];
      for (const [id, {sign, marker, figures}] of this.encounterPreviews) {
        const visible = !this.active && near(this.player.body.center, landmarks[encounterAreas[id].landmarkId].point, 230);
        sign.setVisible(visible);
        marker.setVisible(visible);
        for (const view of figures) {
          view.setVisible(visible);
          if (visible) {
            const visual = view.getData('visual') as EnemyVisual;
            visual.draw({ x: view.x, y: view.y }, 'idle', enemies[visual.kind].health, now, false, this.heroHeight, 'south', true);
            this.enemyPoints.push({ x: view.x, y: view.y, height: this.heroHeight * bodyRatios[visual.kind] });
          }
        }
      }
    }

    private get heroHeight() {
      return standingHeight * (Number(this.enemySize.value) || 207) / 100;
    }

    private enemyFigure(kind: EnemyKind) {
      return new EnemyVisual(this, kind).root;
    }

    private renderEnemies(now: number) {
      const foes = this.encounter.enemyState;
      if (!foes.length) for (const view of this.enemyViews.values()) view.setVisible(false);
      this.enemyPoints = foes.filter(foe => foe.health > 0).map(foe => ({
        ...foe.position, height: this.heroHeight * bodyRatios[foe.id.split(':')[0] as EnemyKind],
      }));
      this.bossStatus.hidden = this.active !== 'mosswood-guardian' || !foes.some(foe => foe.health > 0);
      for (const foe of foes) {
        let view = this.enemyViews.get(foe.id);
        const kind = foe.id.split(':')[0] as EnemyKind;
        if (!view) {
          view = this.enemyFigure(kind);
          this.enemyViews.set(foe.id, view);
        }
        const visual = view.getData('visual') as EnemyVisual;
        const flashUntil = this.flashAt.get(foe.id) ?? 0;
        const hit = now < flashUntil;
        const impactTime = flashUntil - 120;
        const poseNow = hit && now < impactTime + 36 ? impactTime : now;
        const aim = kind === 'mosswood-guardian' ? 'east' : this.enemyAim.get(foe.id);
        visual.draw(foe.position, foe.phase, foe.health, poseNow, hit, this.heroHeight, aim, false,
          (this.v2 ? combatV2Enemies : enemies)[kind].health);
        if (kind === 'mosswood-guardian' && foe.health > 0) {
          const label = `苔木守衛 ${foe.health}／${enemies[kind].health}${foe.phase === 'recovery' ? '・核心可攻擊' : ''}`;
          if (this.bossStatus.textContent !== label) this.bossStatus.textContent = label;
        }
      }
    }
  };
}
