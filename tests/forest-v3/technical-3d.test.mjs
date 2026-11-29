import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advance, bridgeZ, connects, enemyStart, river} from '../../forest-3d-lab/rules.ts';
import {jointTargets} from '../../forest-3d-lab/pose.ts';

test('3D bridge is traversable both ways while large off-bridge moves stop at the bank',()=>{
  const bridge={x:river(bridgeZ)-1.2,z:bridgeZ};
  const original=bridge.x;
  advance(bridge,2.5,0);
  assert.ok(bridge.x>river(bridgeZ)+1);
  advance(bridge,-2.5,0);
  assert.ok(Math.abs(original-bridge.x)<1e-8);
  const bank={x:river(-1.9)-1.3,z:-1.9};
  advance(bank,4,0);
  assert.ok(bank.x<=river(bank.z)-.91);
});

test('3D sword requires range and a forward arc',()=>{
  assert.equal(connects({x:-2.75,z:.6},enemyStart,Math.PI),true);
  assert.equal(connects({x:-2.75,z:.6},enemyStart,0),false);
  assert.equal(connects({x:-2.75,z:1.1},enemyStart,Math.PI),false);
});

test('3D movement has alternating procedural limbs and distinct sword and dash poses',()=>{
  const idle=jointTargets(0,0,0,0);
  const left=jointTargets(Math.PI/2,1,0,0),right=jointTargets(3*Math.PI/2,1,0,0);
  assert.equal(left.leftHip,right.rightHip);
  assert.ok(left.leftHip>idle.leftHip);
  assert.notEqual(jointTargets(0,0,.5,0).rightArm,idle.rightArm);
  assert.ok(jointTargets(0,0,0,1).lean>idle.lean);
});
