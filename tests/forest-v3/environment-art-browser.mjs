// Capture public procedural evidence. This runner never selects a GLB.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_BIN,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const url = new URL(process.env.TEST_BASE_URL ?? 'http://127.0.0.1:4233/environment-art-lab/');
url.search = '?measure=1&capture=1';
const output = process.env.EVIDENCE_DIR ?? '/tmp/environment-art-evidence';
const results = [];
await mkdir(output, { recursive: true });
try {
  for (const [profile, viewport, deviceScaleFactor] of [
    ['iphone', { width: 852, height: 393 }, 3],
    ['ipad', { width: 1194, height: 834 }, 2],
  ]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor, isMobile: true, hasTouch: true });
    const errors = [];
    const offOrigin = [];
    page.on('console', message => {
      if (message.type() === 'error' || /GL_INVALID|THREE.WebGLProgram/.test(message.text())) errors.push(message.text());
    });
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
      if (new URL(request.url()).origin !== url.origin) offOrigin.push(request.url());
    });
    await page.goto(url.href);
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    const read = () => page.evaluate(() => window.integrationProbe());
    const set = (id, value) => page.locator('#' + id).evaluate((control, value) => {
      control.value = value;
      control.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
    const capture = async name => {
      const uri = await page.evaluate(() => window.integrationFrame());
      await writeFile(join(output, name + '.png'), Buffer.from(uri.split(',')[1], 'base64'));
    };
    const initial = await read();
    assert.equal(initial.mode, 'C');
    assert.equal(initial.quality, 'high');
    assert.equal(initial.view, 'scene');
    assert.equal(initial.forest, 'after');
    assert.equal(initial.stats, null);
    assert.ok(initial.demo);
    if (profile === 'iphone') {
      for (const view of ['scene', 'close']) {
        await set('view', view);
        for (const forest of ['before', 'after']) {
          await set('forest-style', forest);
          await capture(`${view}-${forest}`);
        }
      }
    }

    const stats = [];
    if (!process.env.CAPTURE_ONLY) {
      await set('view', 'scene');
      for (const quality of ['high', 'low']) {
        await set('quality', quality);
        for (const forest of ['before', 'after']) {
          await set('forest-style', forest);
          // Warm the selected lighting and shader state before the timed loop.
          await page.evaluate(() => window.integrationFrame());
          await page.locator('#measure').evaluate(button => button.click());
          await page.waitForFunction(() => document.querySelector('#metrics').value.includes('p95'));
          const result = await read();
          assert.equal(result.forest, forest);
          assert.ok(result.frames > 0 && result.fps);
          stats.push(result);
          console.log(profile, quality, forest, result.fps.toFixed(1), result.calls, result.triangles);
        }
      }
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(offOrigin, []);
    results.push({ profile, viewport, deviceScaleFactor, stats, offOrigin });
    await page.close();
  }
  if (!process.env.CAPTURE_ONLY) {
    await writeFile(join(output, 'metrics.json'), JSON.stringify({
      browser: browser.version(), renderer: 'Chromium WebGL2 / ANGLE SwiftShader', results,
    }, null, 2) + '\n');
  }
} finally {
  await browser.close();
}
