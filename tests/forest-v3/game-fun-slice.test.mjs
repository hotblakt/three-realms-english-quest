import assert from 'node:assert/strict';
import test from 'node:test';
import {createRun, LIMIT, updateRun} from '../../labs/forest-9c3a/run.js';

const tick = (run, input = {}, dt = .016) => updateRun(run, dt, {x: 0, y: 0, ...input});

test('first warning gives room to disengage or dash through for a powered slash', () => {
  const dodge = createRun();
  const sprout = dodge.foes[0];
  while (sprout.phase === 'ready') tick(dodge);
  assert.ok(dodge.elapsed < 1);
  while (sprout.timer > .08) tick(dodge);
  tick(dodge, {x: 1, dash: true});
  while (sprout.phase === 'warning') tick(dodge);
  assert.equal(dodge.hp, 3);
  assert.equal(dodge.counters, 1);
  while (dodge.player.dash > 0) tick(dodge, {sword: true});
  assert.equal(sprout.hp, 0);
  assert.equal(dodge.player.charge, 0);

  const safe = createRun();
  const foe = safe.foes[0];
  while (foe.phase === 'ready') tick(safe);
  while (foe.phase === 'warning') tick(safe, {x: -1});
  assert.equal(safe.hp, 3);
  assert.equal(safe.counters, 0);
});

test('seed pressure changes sides on replay and boss shell requires a release window', () => {
  const lanes = [false, true].map(mirrored => {
    const run = createRun(mirrored);
    run.foes[0].hp = 0;
    while (run.wave === 1) tick(run);
    const seed = run.foes.find(foe => foe.kind === 'seed');
    assert.ok(seed);
    const lane = seed.y;
    while (!run.bolts.length) tick(run);
    for (const foe of run.foes) foe.hp = 0;
    while (run.wave === 2) tick(run);
    const [boss] = run.foes;
    Object.assign(run.player, {x: boss.x - 50, y: boss.y, angle: 0});
    tick(run, {sword: true});
    assert.equal(boss.hp, 11);
    assert.equal(run.events.some(event => event.type === 'block'), true);
    const before = run.hp;
    while (boss.phase === 'ready') tick(run);
    while (boss.phase === 'warning') tick(run, {x: -1});
    assert.equal(run.hp, before);
    Object.assign(run.player, {x: boss.x - 50, y: boss.y, angle: 0});
    tick(run, {sword: true});
    assert.equal(boss.hp, 10);
    boss.hp = 0;
    while (run.status === 'active') tick(run);
    assert.equal(run.status, 'rescued');
    return lane;
  });
  assert.deepEqual(lanes, [91, 175]);
});

test('timeout stops simulation and a fresh run restores all hearts', () => {
  const run = createRun();
  run.elapsed = LIMIT - .01;
  tick(run);
  assert.equal(run.status, 'timeout');
  assert.equal(run.elapsed, LIMIT);
  const {x} = run.player;
  tick(run, {x: 1, dash: true});
  assert.equal(run.player.x, x);
  assert.equal(createRun().hp, 3);
});
