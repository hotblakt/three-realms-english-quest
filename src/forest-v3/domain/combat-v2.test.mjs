import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, mockWorld, point } from './fixtures.mjs';
import { combatV2Enemies, guardianWarning, ultimate } from './combatV2.ts';
import { initialProgress } from './progression.ts';

const east = point(1);
function trial(options = {}) {
  const f = fixture({
    world: options.world ?? mockWorld(), progress: initialProgress(false),
    overrides: { combatV2: true, enemies: combatV2Enemies, ...options.overrides },
  });
  assert.ok(f.enter());
  return f;
}

test('buffered inputs chain three distinct strikes, each damaging a target at most once', () => {
  const f = trial();
  f.step(0, {sword:true,move:east});
  f.step(140, {sword:true});
  f.step(235, {sword:true});
  f.step(260);
  const events = f.events();
  assert.deepEqual(events.filter(e=>e.type==='ActionStarted').map(e=>e.stage), [1,2,3]);
  const hits = events.filter(e=>e.type==='HitResolved' && e.sourceId==='player' && e.hpDelta);
  assert.deepEqual(hits.map(e=>e.hpDelta), [-1,-1,-2]);
  assert.equal(new Set(hits.map(e=>e.attackId)).size,3);
  assert.equal(f.battle.hud.phase,'settlement');
});

test('whiff does not fill ultimate or bypass Chapter 1 inventory, dodge cancels windup', () => {
  const f = trial();
  f.step(0,{sword:true,move:point(-1)});
  f.step(10,{dodge:true,move:point(-1)});
  f.step(260, { windBlade:true });
  f.step(0,{ultimate:true});
  assert.equal(f.battle.hud.ultimateCharge,0);
  assert.equal(f.battle.hud.windBladeUnlocked,false);
  assert.ok(f.events().some(e=>e.type==='AttackEnded' && e.reason==='cancelled'));
  assert.equal(f.events().length,0);
});

test('perfect contact is awarded once per dodge and a successful counter consumes the window', () => {
  const f = trial({
    overrides: { encounters: { 'lantern-sprout': {enemies:['bamboo-sprout'],reward:'wind-seal',firstWarning:100} } },
  });
  f.step(95);
  f.step(0,{dodge:true,move:east});
  f.step(165);
  const events=f.events();
  assert.equal(events.filter(e=>e.type==='PerfectDodge').length,1);
  assert.equal(events.filter(e=>e.type==='CounterOffered').length,1);
  assert.equal(f.battle.hud.ultimateCharge,2);
  f.step(0,{sword:true,move:point(-1)});
  f.step(130);
  const counter=f.events();
  assert.equal(counter.filter(e=>e.type==='CounterLanded').length,1);
  assert.equal(f.battle.hud.counterDeadline,undefined);
  assert.equal(f.battle.hud.ultimateCharge,3);
});

test('ultimate requires confirmed combat charge and spends it only once per attempt', () => {
  const tough = { ...combatV2Enemies, 'bamboo-sprout':{ ...combatV2Enemies['bamboo-sprout'], health:20 } };
  const f=trial({overrides:{enemies:tough}});
  for (let i=0;i<4;i++) {
    f.step(0,{sword:true,move:east});
    f.step(i===2?350:260);
  }
  assert.equal(f.battle.hud.ultimateCharge,ultimate.charge);
  f.step(0,{ultimate:true,move:east});
  f.step(499);
  f.step(0,{ultimate:true});
  assert.equal(f.events().filter(e=>e.type==='ActionStarted' && e.action==='ultimate').length,1);
  assert.equal(f.battle.hud.ultimateCharge,0);
});

test('guardian second phase changes cadence with a warning floor', () => {
  assert.equal(guardianWarning(1,800),800);
  assert.equal(guardianWarning(2,800),650);
  assert.equal(guardianWarning(2,640),620);
});

test('late dodge avoids damage without awarding a perfect trigger', () => {
  const f = trial({
    world: mockWorld({ front: point(43) }),
    overrides: { enemies: { ...combatV2Enemies, 'bamboo-sprout':{ ...combatV2Enemies['bamboo-sprout'], maxDistance:60 } },
      encounters: { 'lantern-sprout': {enemies:['bamboo-sprout'],reward:'wind-seal',firstWarning:145} } },
  });
  f.step(1,{dodge:true,move:east});
  f.step(151);
  const events=f.events();
  assert.ok(events.some(e=>e.type==='HitResolved' && e.result==='dodge'));
  assert.ok(!events.some(e=>e.type==='PerfectDodge' || e.type==='CounterOffered'));
  assert.equal(f.battle.hud.ultimateCharge,0);
});

test('offering an ultimate before a dodge cancel keeps the charge for a deliberate second activation', () => {
  const tough = { ...combatV2Enemies, 'bamboo-sprout':{ ...combatV2Enemies['bamboo-sprout'], health:20 } };
  const f=trial({overrides:{enemies:tough}});
  for(let i=0;i<4;i++){f.step(0,{sword:true,move:east});f.step(i===2?350:260);}
  f.step(0,{ultimate:true,move:east});
  f.step(30,{dodge:true,move:point(-1)});
  f.step(170);
  assert.equal(f.battle.hud.ultimateCharge,4);
  f.step(0,{ultimate:true,move:east});
  f.step(180);
  const events = f.events();
  assert.equal(events.filter(e=>e.type==='HitWindowOpened' && e.sourceId==='player' && e.shape.range===88).length,1);
  assert.equal(f.battle.hud.ultimateCharge,0);
});
