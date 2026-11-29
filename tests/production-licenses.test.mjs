import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const project = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, project));

test('production dist includes the complete Three.js 0.187.0 MIT notice', () => {
  const manifest = read('dist/licenses/third-party.json');
  assert.deepEqual(manifest, read('licenses/third-party.json'));
  const entry = JSON.parse(manifest).packages.find(pkg => pkg.name === 'three');
  assert.deepEqual(entry, {
    name: 'three',
    version: '0.187.0',
    spdx: 'MIT',
    notice: 'licenses/three-LICENSE.txt',
  });

  const notice = read(`dist/${entry.notice}`);
  assert.deepEqual(notice, read('node_modules/three/LICENSE'));
  assert.equal(createHash('sha256').update(notice).digest('hex'),
    '8b378ebe60e2fe500158cb0ac71cb5e8b7d92953c2abcc63a0eb90499653b5bc');
});
