// Optional browser evidence runner. The GLB and output paths belong outside the repository.
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const url = new URL(process.env.TEST_BASE_URL ?? 'http://127.0.0.1:4232/character-integration-lab/');
url.search = '?measure=1&capture=1';
const model = process.env.TEST_GLB;
assert.ok(model, 'Set TEST_GLB to a local GLB.');
const output = process.env.EVIDENCE_DIR ?? '/tmp/character-integration-evidence';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_BIN,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const results = [];
await mkdir(output, { recursive: true });

try {
  for (const [profile, viewport, deviceScaleFactor] of [
    ['iPhone viewport', { width: 852, height: 393 }, 3],
    ['iPad viewport', { width: 1194, height: 834 }, 2],
  ]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor, isMobile: true, hasTouch: true });
    const errors = [];
    const remoteRequests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' || /GL_INVALID|source data has been detached|THREE.WebGLProgram/.test(message.text())) {
        errors.push(message.text());
      }
    });
    page.on('request', request => {
      const target = new URL(request.url());
      if (target.origin !== url.origin && target.protocol !== 'blob:') remoteRequests.push(target.origin);
    });
    await page.goto(url.href);
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    const read = () => page.evaluate(() => window.integrationProbe());
    const open = async () => {
      await page.locator('#model').setInputFiles(model);
      await page.waitForFunction(() => !document.querySelector('#measure').disabled);
    };
    const set = (id, value) => page.locator('#' + id).evaluate((control, value) => {
      control.value = value;
      control.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
    const click = id => page.locator('#' + id).evaluate(button => button.click());
    const capture = async name => {
      const data = await page.evaluate(() => window.integrationFrame());
      await writeFile(join(output, name + '.png'), Buffer.from(data.split(',')[1], 'base64'));
    };
    const baseline = await read();
    assert.equal(baseline.stats, null);
    await open();
    const imported = await read();
    assert.ok(imported.stats.triangles > 0 && imported.stats.images.length);
    assert.ok(imported.textureCount > baseline.textureCount);
    const stats = [];
    for (const quality of ['high', 'low']) {
      await set('quality', quality);
      for (const mode of ['A', 'C']) {
        await set('mode', mode);
        await click('measure');
        await page.waitForFunction(() => document.querySelector('#metrics').value.includes('p95'));
        const result = await read();
        stats.push(result);
        console.log(profile, quality, mode, result.fps?.toFixed(1), result.calls, result.triangles);
      }
    }

    if (profile.startsWith('iPhone')) {
      await set('quality', 'high');
      for (const angle of ['0', '90', '180', '270']) {
        await set('angle', angle);
        for (const view of ['scene', 'close']) {
          await set('view', view);
          for (const mode of ['A', 'C']) {
            await set('mode', mode);
            await capture(`${view}-${angle}-${mode}`);
          }
        }
      }
    }

    // Use a genuine GLB container with a substituted external URI. No loader request should be issued.
    const bytes = await readFile(model);
    const end = 20 + bytes.readUInt32LE(12);
    const manifest = JSON.parse(bytes.subarray(20, end));
    manifest.images[0].uri = 'https://example.invalid/forbidden-texture.jpg';
    const source = JSON.stringify(manifest);
    const json = Buffer.from(source.padEnd(Math.ceil(source.length / 4) * 4));
    const header = Buffer.from(bytes.subarray(0, 20));
    header.writeUInt32LE(20 + json.length + bytes.length - end, 8);
    header.writeUInt32LE(json.length, 12);
    await page.locator('#model').setInputFiles({
      name: 'external-uri.glb', mimeType: 'model/gltf-binary',
      buffer: Buffer.concat([header, json, bytes.subarray(end)]),
    });
    await page.waitForFunction(() => document.querySelector('#status').value.includes('內嵌'));
    assert.ok((await read()).stats);
    await set('quality', 'high');
    await set('view', 'scene');
    const unloaded = [];
    for (let cycle = 0; cycle < 3; cycle++) {
      await click('unload');
      const released = await read();
      assert.equal(released.stats, null);
      assert.equal(released.geometryCount, baseline.geometryCount);
      assert.equal(released.textureCount, baseline.textureCount);
      unloaded.push(released);
      if (cycle < 2) await open();
    }
    assert.deepEqual(remoteRequests, []);
    assert.deepEqual(errors, []);
    results.push({ profile, viewport, deviceScaleFactor, imported, stats, unloaded, baseline, remoteRequests });
    await page.close();
  }
  await writeFile(join(output, 'metrics.json'), JSON.stringify({
    browser: browser.version(), renderer: 'Chromium WebGL2 / ANGLE SwiftShader', results,
  }, null, 2) + '\n');
} finally {
  await browser.close();
}
