import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { duration, movementDistance, samplePose, timings } from './pose.ts';

const cases = [
  ['movement', 100, 'movement-start'],
  ['movement', 720, 'movement-brake'],
  ['slash', 44, 'slash-anticipation'],
  ['slash', 96, 'slash-active'],
  ['slash', 180, 'slash-recovery'],
  ['dash', 35, 'dash-load'],
  ['dash', 84, 'dash-burst'],
  ['dash', 174, 'dash-settle'],
];

for (const v of ['baseline', 'candidate']) {
  for (const [time, active] of [[44,false],[45,true],[124,true],[125,false],[235,false]]) {
    assert.equal(samplePose('slash', time, v).active, active);
  }
  assert.equal(samplePose('dash',159,v).dash,true);
  assert.equal(samplePose('dash',160,v).dash,false);
}
assert.equal(movementDistance(0),0);
assert.equal(movementDistance(840),movementDistance(900));
for (const motion of ['movement','slash','dash']) {
  const rest = samplePose(motion,duration[motion],'candidate');
  assert.ok(Object.values(rest.joints).every(v => v === 0));
}
for (const boundary of [timings.anticipation,timings.activeEnd,timings.recoveryEnd]) {
  const a = samplePose('slash',boundary-.01,'candidate');
  const b = samplePose('slash',boundary+.01,'candidate');
  assert.ok(Math.abs(a.joints.sweep-b.joints.sweep) < .001);
}

const output = process.env.EVIDENCE_DIR ?? 'docs/production/animation-renaissance';
const url = new URL(process.env.TEST_BASE_URL ?? 'http://127.0.0.1:4247/animation-renaissance-lab/');
await mkdir(output,{recursive:true});
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN, args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({viewport:{width:940,height:620}});
  const errors = [];
  const external = [];
  page.on('pageerror', error=>errors.push(error.message));
  page.on('console', message=>{ if(message.type()==='error') errors.push(message.text()); });
  page.on('request', request=>{if(new URL(request.url()).origin!==url.origin)external.push(request.url());});
  await page.goto(url.href);
  const comparison = [];
  for(const [motion,time,id] of cases){
    await page.selectOption('#motion',motion);
    await page.locator('#time').fill(String(time));
    await page.waitForFunction(t=>document.querySelector('#readout').value===t+' ms',time);
    const canvases = await page.locator('canvas').all();
    assert.equal(canvases.length,2);
    assert.notDeepEqual(await canvases[0].screenshot(),await canvases[1].screenshot());
    await page.locator('main').screenshot({path:output+'/'+id+'.jpg',type:'jpeg',quality:88});
    comparison.push({motion,time,id,baseline:samplePose(motion,time,'baseline'),candidate:samplePose(motion,time,'candidate')});
  }
  await page.locator('#play').click();
  await page.waitForFunction(()=>document.querySelector('#readout').value==='280 ms');
  assert.deepEqual(errors,[]);
  assert.deepEqual(external,[]);
  await writeFile(output+'/metrics.json',JSON.stringify({timings,viewport:{width:940,height:620},engine:'Chromium software WebGL',pageErrors:errors,offOriginRequests:external,comparison},null,2)+'\n');
  console.log('Pose boundary tests and eight Chromium A/B captures passed.');
} finally {
  await browser.close();
}
