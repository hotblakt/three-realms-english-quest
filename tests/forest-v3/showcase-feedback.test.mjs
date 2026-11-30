import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene, Vector3 } from 'three';
import { createShowcaseSlash } from '../../first-playable-lab/showcase-slash.ts';
import { showcaseImpact } from '../../first-playable-lab/showcase-impact.ts';
import '../../labs/forest-9b1/showcase-audio.test.mjs';

test('showcase slash reuses a bounded mesh and honors reduced motion', () => {
  const scene = new Scene();
  const slash = createShowcaseSlash(scene);
  const [mesh] = scene.children;
  const position = mesh.geometry.getAttribute('position');
  const origin = new Vector3(1, 2, 3);

  for (const stage of [1, 2, 3]) {
    slash.draw(origin, Math.PI / 4, .25, stage, false);
    assert.equal(scene.children.length, 1);
    assert.equal(mesh.visible, true);
    assert.equal(mesh.position.equals(origin), true);
    assert.equal(mesh.rotation.y, Math.PI / 4);
    assert.equal(position.count / 3, 120);
    assert.ok(position.array.every(Number.isFinite));
  }

  slash.draw(origin, 0, 0, 2, true);
  const still = Array.from(position.array);
  slash.draw(origin, 0, 1, 2, true);
  assert.deepEqual(Array.from(position.array), still);
  slash.hide();
  assert.equal(mesh.visible, false);
  slash.dispose();
  assert.equal(scene.children.length, 0);
});

test('showcase contact has bounded visual hold and reduced-motion flash only', () => {
  for (const [delta, maxHold] of [[-1, 32], [-2, 48]]) {
    assert.equal(showcaseImpact(maxHold - 1, delta, 'hit', false).hold, true);
    assert.equal(showcaseImpact(maxHold, delta, 'hit', false).hold, false);
    for (let age = 0; age < 176; age++) {
      const impact = showcaseImpact(age, delta, 'hit', false);
      assert.ok(Math.abs(impact.shakeX) <= .024);
      assert.ok(Math.abs(impact.shakeY) <= .012);
    }
    assert.deepEqual(showcaseImpact(0, delta, 'hit', true), {
      hold: false, recoil: 0, shakeX: 0, shakeY: 0, flash: delta === -2 ? 1 : .78,
    });
  }
  assert.deepEqual(showcaseImpact(0, 0, 'shell', false), {
    hold: false, recoil: 0, shakeX: 0, shakeY: 0, flash: .56,
  });
  assert.equal(showcaseImpact(95, 0, 'shell', false).flash, 0);
  assert.equal(showcaseImpact(0, 0, 'protected', false).flash, 0);
});
