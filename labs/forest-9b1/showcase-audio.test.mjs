import assert from 'node:assert/strict';
import { test } from 'node:test';
import { showcaseSounds } from './showcase-audio.ts';

const start = { type: 'ActionStarted', action: 'sword' };
const release = { type: 'HitWindowOpened', sourceId: 'player', shape: { kind: 'sector' } };
const contact = { type: 'HitResolved', sourceId: 'player', result: 'hit', hpDelta: -1 };

test('showcase sword audio waits for the release and changes with the combo stage', () => {
  for (const stage of [1, 2, 3]) assert.deepEqual(showcaseSounds(start, stage), []);
  assert.deepEqual([1, 2, 3].map(stage => showcaseSounds(release, stage)), [
    ['slash'], ['follow'], ['follow', 'slash'],
  ]);
  assert.deepEqual(showcaseSounds(release, 0), []);
  assert.deepEqual(showcaseSounds({ ...release, shape: { kind: 'projectile' } }, 3), []);
});

test('showcase contact audio distinguishes health hits and guardian shell blocks', () => {
  assert.deepEqual(showcaseSounds(contact, 1), ['hit']);
  assert.deepEqual(showcaseSounds({ ...contact, hpDelta: -2 }, 3), ['heavy']);
  assert.deepEqual(showcaseSounds({ ...contact, result: 'shell', hpDelta: 0 }, 1), ['impact']);
  assert.deepEqual(showcaseSounds({ ...contact, result: 'protected', hpDelta: 0 }, 1), []);
  assert.deepEqual(showcaseSounds({ type: 'ActionStarted', action: 'dodge' }, 0), ['dodge']);
});
