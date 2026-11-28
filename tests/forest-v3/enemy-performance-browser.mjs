import assert from 'node:assert/strict';

const [baseline, candidate] = process.argv.slice(2);
assert.ok(baseline && candidate, 'Supply equivalent baseline and candidate dev origins.');
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
const observations = [];

try {
  for (let pair = 1; pair <= 3; pair++) {
    // Alternate order to reduce bias from filesystem and browser process caches.
    const urls = pair % 2 ? [['baseline',baseline],['candidate',candidate]] : [['candidate',candidate],['baseline',baseline]];
    for (const [version, base] of urls) {
      const context = await browser.newContext({ viewport: { width: 852, height: 393 },
        hasTouch: true, isMobile: true, serviceWorkers: 'block' });
      try {
        const page = await context.newPage();
        await page.addInitScript(() => {
          const observer = new MutationObserver(() => {
            if (document.querySelector('#startup-state')?.textContent.includes('已繪製')) {
              window.readyMs = performance.now();
              observer.disconnect();
            }
          });
          observer.observe(document, { subtree:true, childList:true, characterData:true });
        });
        await page.route('**/forest-batch-b-preview/boot.ts*', async route => {
          const response = await route.fetch();
          const original = await response.text();
          const body = original.replace(/postBoot:\s*\(?game\)?\s*=>\s*\{/, '$& window.enemyQA = game;');
          assert.notEqual(body, original);
          await route.fulfill({ response, body });
        });
        await page.goto(new URL('/forest-v3-preview/?renderer=canvas', base).href, { waitUntil:'commit' });
        await page.waitForFunction(() => window.readyMs && window.enemyQA?.scene.getScene('misty-forest')?.loaded);
        const loading = await page.evaluate(async version => {
          const scene = window.enemyQA.scene.getScene('misty-forest');
          const deadline = performance.now() + 5000;
          if (version === 'candidate') {
            while (!scene.textures.exists('forest-v3-enemy-v001')) {
              if (performance.now() > deadline) throw new Error('Candidate atlas not ready');
              await new Promise(requestAnimationFrame);
            }
          }
          const resource = performance.getEntriesByType('resource').find(entry => entry.initiatorType === 'img' && new URL(entry.name).pathname.endsWith('/enemy-v001.webp'));
          return { firstRenderMs: window.readyMs, atlasReadyObservedMs: version === 'candidate' ? performance.now() : null,
            atlasTransferMs: resource?.duration ?? null, atlasEncodedBytes: resource?.encodedBodySize ?? null };
        }, version);
        await page.evaluate(() => window.enemyQA.scene.getScene('misty-forest').player.body.reset(536,567));
        await page.waitForFunction(()=>document.querySelector('#forest-message')?.textContent.includes('石燈小徑・竹芽'));
        await page.locator('#actions [data-action=interact]').tap();
        await page.waitForFunction(() => window.enemyQA.scene.getScene('misty-forest').active === 'lantern-sprout');
        const frames = await page.evaluate(() => new Promise(resolve => {
          const times = [];
          let last = performance.now();
          function sample(now) {
            if (now > last) times.push(now - last);
            last = now;
            if (times.length < 150) requestAnimationFrame(sample);
            else resolve(times.sort((a,b) => a-b));
          }
          requestAnimationFrame(sample);
        }));
        observations.push({ version, pair, ...loading, frames: frames.length,
          frameP50Ms: frames[Math.ceil(frames.length * .5)-1], frameP95Ms: frames[Math.ceil(frames.length * .95)-1] });
      } finally { await context.close(); }
    }
  }
  console.log(JSON.stringify({ browser:browser.version(), renderer:'Canvas', viewport:[852,393],
    cache:'isolated BrowserContext, service workers blocked, no network throttling, local dev servers', observations }, null, 2));
} finally { await browser.close(); }
