// Reproduce fixed-camera evidence without importing private assets.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_BIN,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const base = new URL(process.env.TEST_BASE_URL ?? 'http://127.0.0.1:4236/visual-recovery-lab/');
const output = process.env.EVIDENCE_DIR ?? '/tmp/visual-recovery-evidence';
await mkdir(output, { recursive: true });
const combinations = {
  baseline: [1, false, false],
  resolution: [1.4, false, false],
  msaa: [1, true, false],
  outline: [1, false, true],
  balanced: [1.2, true, true],
  recovery: [1.4, true, true],
};
const results = [];
try {
  for (const [profile, viewport, deviceScaleFactor] of [
    ['iphone', { width: 852, height: 393 }, 3],
    ['ipad', { width: 1194, height: 834 }, 2],
  ]) {
    const context = await browser.newContext({ viewport, deviceScaleFactor, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    const errors = [], offOrigin = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' || /GL_INVALID|THREE.WebGLProgram/.test(message.text())) errors.push(message.text());
    });
    page.on('request', request => {
      if (new URL(request.url()).origin !== base.origin) offOrigin.push(request.url());
    });
    const read = () => page.evaluate(() => window.playableProbe());
    const open = async (visual, fixture) => {
      const u = new URL(base);
      u.search = new URLSearchParams({ measure: '1', visual, ...(fixture ? { fixture } : {}) });
      await page.goto(u.href);
      await page.waitForFunction(() => window.playableProbe?.().render?.frameCount > 0);
    };
    const capture = async name => {
      const png = await page.evaluate(() => window.playableCapture());
      await writeFile(join(output, name + '.png'), Buffer.from(png.split(',')[1], 'base64'));
    };
    let reference;
    const stats = [];
    const models = profile === 'iphone' ? Object.keys(combinations) : ['baseline', 'balanced', 'recovery'];
    for (const visual of models) {
      await open(visual, 'duel');
      // Four startup intervals plus 32 regular intervals, all on the same frozen scene.
      await page.waitForFunction(() => window.playableProbe().render.samples >= 36);
      const frame = (await read()).render;
      const [dpr, antialias, enemyOutline] = combinations[visual];
      assert.equal(frame.pixelRatio, dpr);
      assert.equal(frame.antialiasRequested, antialias);
      assert.equal(frame.enemyOutline, enemyOutline);
      assert.equal(frame.quality, 'high');
      if (!reference) reference = frame;
      assert.deepEqual(frame.camera, reference.camera);
      assert.deepEqual(frame.viewport, reference.viewport);
      assert.deepEqual(frame.key, reference.key);
      assert.equal(frame.staticShadow, reference.staticShadow);
      stats.push({ visual, ...frame });
      console.log(profile, visual, frame.fps?.toFixed(1), frame.samplesActual, frame.calls, frame.triangles);
      if (profile === 'iphone') await capture('duel-' + visual);
    }
    const touches = [];
    if (profile === 'iphone') {
      for (const visual of ['baseline', 'recovery']) {
        await open(visual, 'guardian');
        await page.waitForFunction(() => window.playableProbe().render.samples >= 3);
        await capture('guardian-' + visual);
        await open(visual);
        await page.getByRole('button', { name: '開始', exact: true }).tap();
        await page.waitForFunction(() => window.playableProbe().gameplay.mode === 'fight');
        const client = await context.newCDPSession(page);
        const point = async (id, pointer, offset = .5) => {
          const box = await page.locator('#' + id).boundingBox();
          return { x: box.x + box.width * offset, y: box.y + box.height / 2, id: pointer };
        };
        const move = await point('pad', 0, .86);
        const sword = await point('sword', 1);
        const dash = await point('dash', 2);
        const start = (await read()).gameplay.player.x;
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [move] });
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [move, sword, dash] });
        await page.waitForFunction(() => {
          const report = window.playableProbe().gameplay.inputToAction;
          return report.some(event => event.action === 'dodge') && report.some(event => event.action === 'sword');
        }, {}, { timeout: 10000 });
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        const play = await read();
        assert.ok(play.gameplay.player.x > start);
        touches.push({ visual, inputToAction: play.gameplay.inputToAction });
        await client.detach();
      }
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(offOrigin, []);
    results.push({ profile, viewport, deviceScaleFactor, stats, touches, offOrigin });
    await context.close();
  }
  await writeFile(join(output, 'metrics.json'), JSON.stringify({
    browser: browser.version(), renderer: 'Chromium WebGL2 / ANGLE SwiftShader', results,
  }, null, 2) + '\n');
} finally {
  await browser.close();
}
