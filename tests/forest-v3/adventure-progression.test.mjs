import assert from 'node:assert/strict';
import test from 'node:test';
import {decodeAdventure, openAdventure} from '../../labs/forest-9c3a/adventure.js';
import {createRun, updateRun} from '../../labs/forest-9c3a/run.js';

test('one-time milestones restore boss gear and discovery without farming XP', () => {
  const records = new Map();
  const storage = () => ({getItem: key => records.get(key), setItem: (key, value) => records.set(key, value)});
  const first = openAdventure(storage);
  const otherPage = openAdventure(storage);
  assert.equal(first.award('creek'), false);
  assert.equal(first.award('sprout'), true);
  assert.equal(first.award('sprout'), false);
  assert.equal(first.status().xp, 30);
  assert.equal(otherPage.award('guardian'), true);
  assert.deepEqual(first.status(), {xp: 100, level: 2, creek: false, guardian: true, persistent: true});
  assert.equal(first.award('guardian'), false);
  assert.equal(first.award('creek'), true);
  assert.deepEqual(openAdventure(storage).status(), {xp: 125, level: 2, creek: true, guardian: true, persistent: true});
});

test('malformed or unavailable storage preserves a playable session', () => {
  assert.deepEqual(decodeAdventure('broken'), []);
  assert.deepEqual(decodeAdventure('{"version":1,"feats":["guardian","unrecognized","guardian"]}'), ['guardian']);
  const profile = openAdventure(() => { throw Error('storage unavailable'); });
  assert.equal(profile.award('guardian'), true);
  assert.deepEqual(profile.status(), {xp: 100, level: 2, creek: false, guardian: true, persistent: false});
});

test('guardian blade extends the charged slash only', () => {
  for (const [wind, charge, expected, hp] of [[false, 1, 82, 3], [true, 1, 106, 0], [true, 0, 56, 3]]) {
    const run = createRun(false, {wind});
    run.player.charge = charge;
    run.foes[0].x = run.player.x + 95;
    updateRun(run, .016, {x: 0, y: 0, sword: true});
    assert.equal(run.events.find(e => e.type === 'slash').range, expected);
    assert.equal(run.foes[0].hp, hp);
  }
});
