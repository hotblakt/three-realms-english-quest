import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { normalizeLabel } from './normalize-label.mjs';

assert.equal(normalizeLabel('  Field\t notes \n '), 'Field notes');
assert.equal(normalizeLabel(''), '');
assert.equal(normalizeLabel(null), '');
console.log('A: PASS');

if (existsSync(new URL('./format-handoff.mjs', import.meta.url))) {
  const { formatHandoff } = await import('./format-handoff.mjs');
  assert.equal(formatHandoff('  Field\t notes '), 'Ready: Field notes');
  assert.equal(formatHandoff(null), 'Ready: Untitled');
  console.log('B: PASS');
}
