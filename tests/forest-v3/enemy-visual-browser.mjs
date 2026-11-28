import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const base = process.env.FOREST_DEV_ORIGIN ?? 'http://localhost:4195';
const output = process.env.FOREST_EVIDENCE_DIR ?? '/tmp/forest-enemy-evidence';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true });
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));

try {
  await mkdir(output, { recursive: true });
  await page.route('**/forest-batch-b-preview/boot.ts*', async route => {
    const response = await route.fetch();
    const original = await response.text();
    const body = original.replace(/postBoot:\s*\(?game\)?\s*=>\s*\{/, '$& window.enemyQA = game;');
    assert.notEqual(body, original);
    await route.fulfill({ response, body });
  });
  const start = () => page.goto(base + '/forest-v3-preview/?renderer=canvas');
  const ready = () => page.waitForFunction(() => window.enemyQA?.scene.getScene('misty-forest')?.loaded);
  await start();
  await ready();
  await page.waitForFunction(() => window.enemyQA.textures.exists('forest-v3-enemy-v001'));
  const place = (x, y) => page.evaluate(([x, y]) => window.enemyQA.scene.getScene('misty-forest').player.body.reset(x, y), [x, y]);
  const tap = action => page.locator(`#actions [data-action=${action}]`).tap();
  const awaitHint = hint => page.waitForFunction(hint => document.querySelector('#forest-message')?.textContent.includes(hint), hint);
  const awaitEncounter = id => page.waitForFunction(id => {
    const scene = window.enemyQA.scene.getScene('misty-forest');
    return scene.active === id && scene.enemyViews.size > 0;
  }, id);
  const state = () => page.evaluate(() => {
    const scene = window.enemyQA.scene.getScene('misty-forest');
    const { x, y } = scene.player.body.center;
    return { x, y, phase: scene.encounter.hud.phase, enemies: scene.encounter.enemyState, active: scene.active };
  });
  const screenshot = name => page.screenshot({ path: `${output}/${name}.jpg`, type:'jpeg', quality:86 });

  // Transient effects are captured from the rendered Phaser canvas on POST_RENDER.
  // This retains the actual visual frame even on slow test machines.
  const watchFrame = condition => page.evaluate(condition => {
    const game = window.enemyQA;
    return new Promise((resolve, reject) => {
      const onRender = () => {
        const scene = game.scene.getScene('misty-forest');
        const found = condition === 'sword' ? scene.combatFeedback.sword.visible
          : condition === 'defeat' ? scene.children.getChildren().some(view => view.name === 'enemy-defeat')
          : condition === 'warning' ? scene.effects.size > 0 && scene.encounter.enemyState.some(foe => foe.phase === 'telegraph')
          : [...scene.enemyViews.values()].some(view => view.getData('vulnerable'));
        if (!found) return;
        clearTimeout(timeout);
        game.events.off('postrender', onRender);
        resolve(game.canvas.toDataURL('image/jpeg', .88).split(',')[1]);
      };
      const timeout = setTimeout(() => { game.events.off('postrender', onRender); reject(new Error(condition)); }, 9000);
      game.events.on('postrender', onRender);
    });
  }, condition);
  const effectCapture = async (condition, name, action = async () => {}) => {
    const [frame] = await Promise.all([watchFrame(condition), action()]);
    await writeFile(`${output}/${name}.jpg`, Buffer.from(frame,'base64'));
  };

  await place(536,567);
  await awaitHint('石燈小徑・竹芽');
  await tap('interact');
  await awaitEncounter('lantern-sprout');
  await screenshot('01-bamboo-sprout');
  await effectCapture('warning', '05-attack-telegraph');
  await page.keyboard.down('ArrowLeft');
  await page.waitForFunction(() => window.enemyQA.scene.getScene('misty-forest').player.body.center.x <= 519);
  await page.keyboard.up('ArrowLeft');
  await effectCapture('sword', '04-eiku-attacking', () => tap('attack'));
  const defeat = effectCapture('defeat', '07-defeat');
  // Aim from the actual combat state and then operate the existing controls.
  for (let n = 0; n < 15 && (await state()).phase === 'active'; n++) {
    const player = await state();
    const foe = player.enemies.find(foe => foe.health);
    if (!foe) break;
    const dx = foe.position.x - player.x, dy = foe.position.y - player.y;
    const facing = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'ArrowRight' : 'ArrowLeft' : dy > 0 ? 'ArrowDown' : 'ArrowUp';
    await page.keyboard.press(facing, { delay: 60 });
    await tap('attack');
    await page.waitForTimeout(310);
  }
  await defeat;
  await page.getByRole('button', { name: '離開試煉' }).tap();

  await place(812,470);
  await awaitHint('橋東試煉');
  await tap('interact');
  await awaitEncounter('east-wind-pair');
  await page.keyboard.press('ArrowDown', { delay: 270 });
  await page.keyboard.press('ArrowRight', { delay: 270 });
  await screenshot('02-wind-seed');
  await page.getByRole('button', { name: '安全撤退' }).tap();

  // Prerequisite fixture for the guardian screenshot only. The game opens the
  // real arena, warns, attacks and enters recovery through its normal logic.
  await page.evaluate(async () => {
    const scene = window.enemyQA.scene.getScene('misty-forest');
    await scene.save.commit('alpha-v1', { kind: 'clear', encounterId: 'east-wind-pair', reward: 'encounter-clear' });
    scene.progress = await scene.save.read('alpha-v1');
  });
  await place(1050,317);
  await awaitHint('苔木守衛');
  await tap('interact');
  await awaitEncounter('mosswood-guardian');
  await screenshot('03-guardian');
  await effectCapture('vulnerable', '06-guardian-vulnerable');
  assert.match(await page.locator('.alpha-boss-status').innerText(), /苔木守衛/);
  await page.getByRole('button', { name: '安全撤退' }).tap();

  await place(920,145);
  await awaitHint('神社旁有腳步聲');
  await tap('interact');
  await page.getByRole('button', { name: '完成輔助練習' }).tap();
  await page.waitForFunction(() => {
    const scene = window.enemyQA.scene.getScene('misty-forest');
    return scene.progress.companion.collected && scene.companion?.visible;
  });
  await screenshot('08-eiku-hayate');

  await page.route('**/enemy-v001.webp*', route => route.request().resourceType() === 'image' ? route.abort() : route.continue());
  await start();
  await ready();
  await page.getByText('敵人圖像未載入，已使用替代標記。').waitFor();
  await place(536,567);
  await awaitHint('石燈小徑・竹芽');
  await tap('interact');
  await awaitEncounter('lantern-sprout');
  const fallback = await page.evaluate(() => {
    const scene = window.enemyQA.scene.getScene('misty-forest');
    const visual = scene.enemyViews.get('bamboo-sprout:0').getData('visual');
    return visual.root.visible && visual.substitute.visible && !visual.sprite.visible;
  });
  assert.equal(fallback, true);
  assert.deepEqual(errors, []);
  console.log('8 gameplay captures, guardian recovery, defeat, Hayate and atlas-failure fallback verified');
} finally {
  await browser.close();
}
