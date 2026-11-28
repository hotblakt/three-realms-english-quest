import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { bodyRatios, enemyDirection, enemyManifest, runtimeEnemyFrame } from '../../forest-v3-preview/enemyArt.ts';

test('runtime renders every direction without publishing rejected Wind Seed art', () => {
  for(const kind of Object.keys(bodyRatios)) for(const direction of ['north','south','east','west']) {
    const art=runtimeEnemyFrame(kind,direction);
    assert.ok(art.layout.bodyPixels>0);
    assert.ok(art.layout.anchor[0]>=4 && art.layout.anchor[0]<=art.layout.rect[2]-4);
    assert.ok(art.layout.anchor[1]>=4 && art.layout.anchor[1]<=art.layout.rect[3]-4);
  }
  assert.equal(runtimeEnemyFrame('wind-seed','east').frame,'wind-seed-west');
  assert.equal(runtimeEnemyFrame('wind-seed','east').flipX,true);
  assert.equal(runtimeEnemyFrame('wind-seed','south').frame,'wind-seed-west');
  assert.equal(runtimeEnemyFrame('wind-seed','south').flipX,false);
  assert.equal(runtimeEnemyFrame('mosswood-guardian','east').frame,'mosswood-guardian-east');
  assert.equal(Object.keys(enemyManifest.frames).length,10);
  assert.equal(Object.keys(enemyManifest.source.directionalSha256).length,12);
});

test('enemy facing uses the same cardinal axes without jitter while stationary', () => {
  for(const [point, facing] of [[{x:9,y:1},'east'],[{x:-9,y:1},'west'],[{x:1,y:-9},'north'],[{x:1,y:9},'south']]) {
    assert.equal(enemyDirection(point,'south'),facing);
  }
  assert.equal(enemyDirection({x:.04,y:-.01},'west'),'west');
});

test('atlas byte count and SHA-256 are pinned without increasing decoded budget', () => {
  const bytes=readFileSync(new URL('../../forest-v3-preview/assets/enemy-v001.webp',import.meta.url));
  assert.equal(bytes.length,enemyManifest.atlas.bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),enemyManifest.atlas.sha256);
  assert.equal(enemyManifest.atlas.width*enemyManifest.atlas.height*4,655360);
});
