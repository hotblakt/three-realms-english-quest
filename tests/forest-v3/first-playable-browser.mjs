// Optional Chromium evidence. The standalone build contains only procedural art.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_BIN,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const url = new URL(process.env.TEST_BASE_URL ?? 'http://127.0.0.1:4235/first-playable-lab/');
url.searchParams.set('measure', '1');
const output = process.env.EVIDENCE_DIR ?? '/tmp/first-playable-evidence';
const results = [];
await mkdir(output, { recursive: true });
try {
  for (const [profile, viewport, deviceScaleFactor] of [
    ['iPhone viewport', { width: 852, height: 393 }, 3],
    ['iPad viewport', { width: 1194, height: 834 }, 2],
  ]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor, isMobile: true, hasTouch: true });
    // Exercise the deterministic unsupported-device path. Native recognition is a physical-device test.
    await page.addInitScript(() => {
      Object.defineProperty(window, 'SpeechRecognition', { value: undefined, configurable: true });
      Object.defineProperty(window, 'webkitSpeechRecognition', { value: undefined, configurable: true });
    });
    const errors = [];
    const offOrigin = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' || /GL_INVALID|THREE.WebGLProgram/.test(message.text())) errors.push(message.text());
    });
    page.on('request', request => { if (new URL(request.url()).origin !== url.origin) offOrigin.push(request.url()); });
    const snapshot = () => page.evaluate(() => window.playableProbe());
    const start = async () => {
      await page.goto(url.href);
      await page.waitForFunction(() => window.playableProbe?.().render?.frameCount > 0);
      await page.getByRole('button', { name: '開始', exact: true }).tap();
      await page.waitForFunction(() => window.playableProbe().gameplay.mode === 'fight');
    };
    await start();
    const client = await page.context().newCDPSession(page);
    const bounds = id => page.locator('#' + id).boundingBox();
    const pad = await bounds('pad'), dash = await bounds('dash'), sword = await bounds('sword');
    const position = (box, id, fraction = .5) => ({ x: box.x + box.width * fraction, y: box.y + box.height / 2, id });
    const movement = position(pad, 0, .84);
    assert.ok(dash.y + dash.height <= viewport.height && sword.y + sword.height <= viewport.height);
    const touch = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints });
    const x0 = (await snapshot()).gameplay.player.x;
    await touch('touchStart', [movement]);
    const dashStarted = performance.now();
    await touch('touchStart', [movement, position(dash, 1)]);
    await page.waitForFunction(() => window.playableProbe().gameplay.hud.dodgeReady === false);
    const dashObservedMs = performance.now() - dashStarted;
    assert.ok((await snapshot()).gameplay.player.x > x0);
    await touch('touchEnd', []);
    await page.waitForFunction(() => window.playableProbe().gameplay.hud.dodgeReady);
    await touch('touchStart', [movement]);
    const swordStarted = performance.now();
    await touch('touchStart', [movement, position(sword, 1)]);
    await page.waitForFunction(() => window.playableProbe().gameplay.action === 'sword');
    const swordObservedMs = performance.now() - swordStarted;
    await touch('touchEnd', []);
    if (profile.startsWith('iPhone')) {
      const uri = await page.evaluate(() => window.playableCapture());
      await writeFile(join(output, 'iphone-combat.png'), Buffer.from(uri.split(',')[1], 'base64'));
      await page.screenshot({ path: join(output, 'iphone-controls.png'), scale: 'css' });
    }

    // Wait the same number of presentation frames on both tiers to avoid including page load.
    const stats = [];
    for (const tier of ['high', 'low']) {
      await start();
      await page.selectOption('#quality', tier);
      await page.waitForFunction(tier => {
        const state = window.playableProbe().render;
        return state.quality === tier && state.samples >= 32;
      }, tier, { timeout: 25000 });
      stats.push((await snapshot()).render);
    }
    if (profile.startsWith('iPhone')) {
      // Force WebGL context loss in the running integration and confirm continuous game state.
      const before = await snapshot();
      await page.locator('#arena canvas').evaluate(canvas => canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
      await page.waitForFunction(() => window.playableProbe().render === null);
      const after = await snapshot();
      assert.equal(after.gameplay.mode, before.gameplay.mode);
      assert.equal(after.gameplay.stage, before.gameplay.stage);
      assert.ok(after.gameplay.elapsed >= before.gameplay.elapsed);
    }
    let journey = null;
    if (profile.startsWith('iPhone')) {
      await start();
      await page.selectOption('#quality', 'low');
      const fight = () => page.evaluate(() => new Promise((resolve, reject) => {
        let frame = 0;
        let held = [];
        const key = (type, key) => dispatchEvent(new KeyboardEvent(type, { key }));
        const step = () => {
          const { gameplay } = window.playableProbe();
          for (const direction of held) key('keyup', direction);
          held = [];
          if (gameplay.mode === 'done' || ['rest', 'transition'].includes(gameplay.mode)) {
            resolve(gameplay.mode);
            return;
          }
          if (frame++ > 1600) { reject(Error('Encounter timed out')); return; }
          const foe = gameplay.enemies?.find(foe => foe.health > 0);
          const p = gameplay.player;
          if (gameplay.mode === 'fight' && foe && p) {
            const boss = gameplay.stage === 2;
            const goal = { x: foe.position.x, y: foe.position.y + (boss ? 35 : 0) };
            const dx = goal.x - p.x, dy = goal.y - p.y;
            if (Math.abs(dx) > (boss ? 4 : 19)) held.push(dx > 0 ? 'd' : 'a');
            if (Math.abs(dy) > (boss ? 5 : 19)) held.push(dy > 0 ? 's' : 'w');
            if (frame % 5 === 0 && (!boss || foe.phase === 'recovery') &&
                Math.hypot(p.x-foe.position.x,p.y-foe.position.y) < 62) {
              if (!held.length) {
                const x = foe.position.x - p.x, y = foe.position.y - p.y;
                held.push(Math.abs(x)>Math.abs(y) ? (x>0?'d':'a') : (y>0?'s':'w'));
              }
              for (const direction of held) key('keydown', direction);
              key('keydown', 'j');
            } else for (const direction of held) key('keydown', direction);
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }));
      assert.equal(await fight(), 'transition');
      await page.locator('#next').click();
      assert.equal(await fight(), 'rest');
      await page.locator('#optional').click();
      assert.match(await page.locator('#card').innerText(), /Find the light/);
      await page.locator('#say').click();
      await page.waitForFunction(() => document.querySelector('#speech-status').textContent.includes('自己唸'));
      await page.screenshot({ path: join(output, 'iphone-optional.png'), scale: 'css' });
      await page.locator('#next').click();
      assert.equal(await fight(), 'done');
      assert.match(await page.locator('#card').innerText(), /守衛擊破.*風刃護符/s);
      await page.screenshot({ path: join(output, 'iphone-reward.png'), scale: 'css' });
      await page.locator('#replay').click();
      await page.locator('#wind').waitFor({ state: 'visible' });
      journey = 'two Three.js encounters, local-speech fallback and skip, guardian clear, reward and replay Wind Blade';
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(offOrigin, []);
    results.push({ profile, viewport, deviceScaleFactor, dashObservedMs, swordObservedMs, stats, journey, offOrigin });
    console.log(profile, JSON.stringify(results.at(-1)));
    await page.close();
  }
  await writeFile(join(output, 'metrics.json'), JSON.stringify({
    browser: browser.version(), renderer: 'Chromium WebGL2 / ANGLE SwiftShader', results,
  }, null, 2) + '\n');
} finally {
  await browser.close();
}
