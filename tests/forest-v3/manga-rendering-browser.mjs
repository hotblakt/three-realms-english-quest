// Optional evidence runner. Use the same executable, viewport, and DPR across comparisons.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_BIN,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const output = process.env.EVIDENCE_DIR ?? '/tmp/manga-rendering-evidence';
const base = process.env.TEST_BASE_URL ?? 'http://localhost:4221/three-realms-english-quest/';
const profiles = {
  'iphone-viewport': { viewport: { width: 852, height: 393 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  'ipad-viewport': { viewport: { width: 1194, height: 834 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
const stats = [];
await mkdir(output, { recursive: true });
const read = page => page.evaluate(() => window.forest3dProbe());

try {
  for (const [profile, options] of Object.entries(profiles)) {
    const context = await browser.newContext(options);
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
      for (const quality of ['low', 'high']) {
        for (const mode of ['A', 'B', 'C']) {
          await page.goto(base + 'manga-rendering-lab/?' + new URLSearchParams({ mode, quality, measure: '1' }));
          await page.waitForFunction(() => document.body.dataset.ready === 'true', {}, { timeout: 20000 });
          assert.equal((await read(page)).renderMode, mode);
          const initial = await read(page);
          await page.waitForTimeout(400);
          const sample = await page.evaluate(() => new Promise(resolve => {
            const values = [];
            let previous = 0;
            const sampleFrame = now => {
              if (previous) values.push(now - previous);
              previous = now;
              if (values.length < 40) requestAnimationFrame(sampleFrame);
              else {
                values.sort((a, b) => a - b);
                resolve({
                  frames: values.length,
                  fps: 1000 * values.length / values.reduce((sum, ms) => sum + ms, 0),
                  p50: values[19], p95: values[37],
                });
              }
            };
            requestAnimationFrame(sampleFrame);
          }));
          // Capture the restart-from-idle costs of the first sword and dash separately.
          const action = async (key, state) => {
            const start = performance.now();
            await page.keyboard.press(key);
            await page.waitForFunction(state => window.forest3dProbe()[state], state);
            const inputToObservedMs = performance.now() - start;
            await page.waitForFunction(state => !window.forest3dProbe()[state], state);
            return { inputToObservedMs, actionFrameMax: (await read(page))[state === 'attack' ? 'swordFrameMax' : 'dashFrameMax'] };
          };
          const sword = await action('j', 'attack');
          await page.waitForTimeout(500);
          const dash = await action('Space', 'dash');
          stats.push({ profile, ...initial, ...sample, sword, dash });
          assert.deepEqual(errors, []);
          console.log(profile, quality, mode, sample);
        }
      }
      if (profile === 'iphone-viewport') {
        for (const quality of ['low', 'high']) {
          for (const study of ['scene', 'close']) {
            await page.goto(base + 'manga-rendering-lab/?' + new URLSearchParams({ quality, study, measure: '1', capture: '1' }));
            await page.waitForFunction(() => document.body.dataset.ready === 'true');
            for (const mode of ['A', 'B', 'C']) {
              await page.locator('#render-mode').evaluate((picker, mode) => {
                picker.value = mode;
                picker.dispatchEvent(new Event('change'));
              }, mode);
              const frame = await page.evaluate(() => window.forest3dFrame());
              await writeFile(join(output, `${quality}-${study}-${mode}.png`), Buffer.from(frame.split(',')[1], 'base64'));
            }
            assert.deepEqual(errors, []);
          }
        }
      }
    } finally {
      await context.close();
    }
  }
  await writeFile(join(output, 'metrics.json'), JSON.stringify({
    renderer: 'Chromium WebGL2 / SwiftShader software GPU',
    browser: browser.version(),
    profiles,
    stats,
  }, null, 2) + '\n');
} finally {
  await browser.close();
}
