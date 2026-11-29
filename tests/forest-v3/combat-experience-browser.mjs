import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
try {
const viewport = process.env.FOREST_TABLET ? {width:1194,height:834} : {width:852,height:393};
const page=await browser.newPage({viewport,hasTouch:true,isMobile:true});
await page.route('**/forest-batch-b-preview/boot.ts*',async route=>{
 const response=await route.fetch();
 const body=(await response.text()).replace(/postBoot:\s*\(?game\)?\s*=>\s*\{/,'$& window.testGame = game;');
 await route.fulfill({response,body});
});
await page.goto((process.env.FOREST_DEV_ORIGIN??'http://localhost:4180')+(process.env.FOREST_ENTRY??'/forest-v3-preview/')+'?renderer=canvas');
await page.waitForFunction(()=>window.testGame?.scene.getScene('misty-forest')?.loaded);
const evidence = process.env.FOREST_EVIDENCE_DIR;
if (evidence) await mkdir(evidence, { recursive:true });
if (process.env.FOREST_COMBAT_TELEMETRY) await page.evaluate(()=>{
 const game=window.testGame, scene=game.scene.getScene('misty-forest');
 const log=window.combatQA={events:[],taps:[],frames:[],activeAt:0,last:0,voicePeak:0,signalPeak:0};
 const old=scene.renderEvent;
 scene.renderEvent=function(event, now){
  log.events.push({...event, observedMs:performance.now()});
  return old.call(this,event,now);
 };
 document.querySelector('[data-action=attack]').addEventListener('pointerdown',()=>log.taps.push(performance.now()));
 game.events.on('postrender',()=>{
  if(scene.encounter.hud.phase!=='active') return;
  const now=performance.now();
  log.activeAt ||= now;
  if(log.last) log.frames.push(now-log.last);
  log.last=now;
  log.voicePeak=Math.max(log.voicePeak,scene.audio?.voices.size ?? 0);
  if(log.analyser) {
   log.analyser.getFloatTimeDomainData(log.samples);
   log.signalPeak=Math.max(log.signalPeak,...log.samples.map(Math.abs));
  }
 });
});
const state=()=>page.evaluate(()=>{
 const s=window.testGame.scene.getScene('misty-forest'), {x,y}=s.player.body.center;
 return {x,y,active:s.active, foes:s.enemyViews.size, previews:[...(s.encounterPreviews?.values()??[])].flatMap(({figures})=>figures).filter(v=>v.visible).length, phase:s.encounter.hud.phase, health:s.encounter.hud.health,
  enemies:s.encounter.enemyState, swing:s.combatFeedback?.sword.visible??false, dodge:s.combatFeedback?.ghosts.some(v=>v.visible)??false};
});
const cdp=await page.context().newCDPSession(page);
const stick=await page.locator('#stick').boundingBox();
const move=async (dx,dy,axis,bound)=>{
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:stick.x+stick.width*(.5+.32*dx),y:stick.y+stick.height*(.5+.32*dy),id:1}]});
 try{
  await page.waitForFunction(({axis,bound,sign})=>{
   const v=window.testGame.scene.getScene('misty-forest').player.body.center[axis];
   return sign*v>=sign*bound;
  },{axis,bound,sign:dx||dy},{timeout:12000});
 }finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
};
const action=(action)=>page.locator('[data-action='+action+']').tap();
const start=await state();
assert.equal(start.y,766);
if (evidence) await page.evaluate(()=>{
 const stream=window.testGame.canvas.captureStream(15);
 const recorder=new MediaRecorder(stream,{mimeType:'video/webm'});
 const chunks=[];
 window.combatClip={recorder,chunks,stream};
 const game=window.testGame;
 game.events.on('postrender',()=>{
  const scene=game.scene.getScene('misty-forest');
  if(!window.finisherFrame && scene.encounter.hud.comboStage===3 && scene.combatFeedback.sword.visible) {
   window.finisherFrame=game.canvas.toDataURL('image/png').split(',')[1];
  }
 });
 recorder.ondataavailable=event=>chunks.push(event.data);
 recorder.start();
});
const effect=key=>page.waitForFunction(key=>{
 const s=window.testGame.scene.getScene('misty-forest');
 return key==='attack' ? s.combatFeedback.sword.visible : s.combatFeedback.ghosts.some(v=>v.visible);
},key,{timeout:2500});
const tapWithEffect=async key=>Promise.all([effect(key),action(key)]);
await tapWithEffect('attack');
await page.getByText('揮劍・收招中',{exact:true}).waitFor();
await tapWithEffect('dodge');
await page.waitForTimeout(250);
if (process.env.FOREST_COMBAT_TELEMETRY === 'candidate') {
 await page.waitForFunction(()=>window.testGame.scene.getScene('misty-forest').audio.context?.state==='running');
 await page.evaluate(()=>{
  const audio=window.testGame.scene.getScene('misty-forest').audio;
  const log=window.combatQA;
  log.analyser=audio.context.createAnalyser();
  log.samples=new Float32Array(log.analyser.fftSize);
  audio.master.connect(log.analyser);
  window.dispatchEvent(new Event('blur'));
 });
 await page.waitForFunction(()=>window.testGame.scene.getScene('misty-forest').audio.context.state==='suspended');
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.waitForFunction(()=>window.testGame.scene.getScene('misty-forest').audio.context.state==='running');
}
await move(0,-1,'y',677);
await move(1,0,'x',512);
await move(0,-1,'y',590);
await move(1,0,'x',548);
await move(0,-1,'y',584);
await page.waitForFunction(()=>window.testGame.scene.getScene('misty-forest').encounterPreviews.get('lantern-sprout').figures.some(v=>v.visible));
assert.equal((await state()).active,undefined);
assert.match(await page.locator('#forest-message').innerText(),/竹芽.*互動/);
await move(0,-1,'y',562);
console.log('approach',await state(),await page.locator('#forest-message').innerText());
if(process.env.FOREST_EVIDENCE_DIR) await page.screenshot({path:process.env.FOREST_EVIDENCE_DIR+'/lantern-approach.png'});
await action('interact');
await page.waitForFunction(()=>window.testGame.scene.getScene('misty-forest').active==='lantern-sprout');
console.log('entered',await state());

{
 await move(0,1,'y',529);
 await tapWithEffect('dodge');
 await page.waitForTimeout(205);
 let slashInCombat = false;
 for(let i=0;i<15&&(await state()).phase==='active';i++){
  const current=await state();
  if (process.env.FOREST_COMBAT_TELEMETRY) console.log('TURN', i, current.x,current.y,current.health,current.enemies[0]?.health);
  const enemy=current.enemies[0];
  if(!enemy?.health) break;
  const dx=enemy.position.x-current.x;
  const dy=enemy.position.y-current.y;
  const horizontal=Math.abs(dx)>Math.abs(dy);
  const axis=horizontal?'x':'y';
  const offset=horizontal?dx:dy;
  if(Math.abs(offset)>2) {
   const sign=Math.sign(offset);
   const stride=Math.min(Math.abs(offset) / 2,4);
   await move(horizontal?sign:0,horizontal?0:sign,axis,current[axis]+stride*sign);
  }
  if(!slashInCombat) {
   await tapWithEffect('attack');
   slashInCombat=true;
  } else await action('attack');
  if (i === 0 && process.env.FOREST_COMBAT_TELEMETRY) {
   const sword = await page.locator('[data-action=attack]').boundingBox();
   for (let repeat=0; repeat<2; repeat++) {
    await page.waitForTimeout(145);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:sword.x+sword.width/2,y:sword.y+sword.height/2}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   }
  }
  await page.waitForTimeout(310);
 }
 const reached=await state();
 assert.notEqual(reached.phase,'failed',JSON.stringify(reached));
 await page.waitForFunction(()=>window.testGame.scene.getScene('misty-forest').encounter.hud.phase==='cleared',undefined,{timeout:5000});
 assert.equal((await state()).phase,'cleared',JSON.stringify(await state()));
 if (evidence) {
  const raw = await page.evaluate(()=>new Promise(resolve=>{
   const {recorder,chunks,stream}=window.combatClip;
   recorder.onstop=()=>{
    stream.getTracks().forEach(track=>track.stop());
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result.split(',')[1]);
    reader.readAsDataURL(new Blob(chunks,{type:'video/webm'}));
   };
   recorder.stop();
  }));
  await writeFile(evidence+'/first-encounter.webm',Buffer.from(raw,'base64'));
  await page.screenshot({path:evidence+'/first-clear.png'});
  const finisher=await page.evaluate(()=>window.finisherFrame);
  if(finisher) await writeFile(evidence+'/three-hit-combo.png', Buffer.from(finisher,'base64'));
 }
 if (process.env.FOREST_COMBAT_TELEMETRY) {
  const result=await page.evaluate(()=>{
   const {events,taps,frames,voicePeak,signalPeak}=window.combatQA;
   const damage=events.filter(event=>event.type==='HitResolved');
   const strikes=events.filter(event=>event.type==='ActionStarted'&&event.action==='sword');
   const immediate=strikes.map(event=>event.observedMs-taps.filter(time=>time<=event.observedMs).at(-1)).filter(Number.isFinite);
   const sorted=frames.sort((a,b)=>a-b);
   return {clockMs:window.testGame.scene.getScene('misty-forest').encounter.now,
    damageReceived:damage.filter(event=>event.targetId==='player').reduce((sum,event)=>sum-event.hpDelta,0),
    combo:strikes.map(event=>event.stage??1), counters:events.filter(event=>event.type==='CounterLanded').length,
    ultimate:events.filter(event=>event.type==='ActionStarted'&&event.action==='ultimate').length,
    inputToFeedbackMs:immediate, frameP95Ms:sorted[Math.ceil(sorted.length*.95)-1], frameCount:sorted.length,
    voicePeak, signalPeak, enemyWarnings:events.filter(event=>event.type==='AttackTelegraphed').length};
  });
  if (process.env.FOREST_COMBAT_TELEMETRY==='candidate') {
   assert.ok(result.voicePeak>0 && result.voicePeak<=7);
   assert.ok(result.signalPeak>0 && result.signalPeak<1,JSON.stringify(result));
  }
  console.log('MEASURED',JSON.stringify(result));
 }
 await page.getByRole('button',{name:'離開試煉'}).tap();
 await page.waitForFunction(()=>!window.testGame.scene.getScene('misty-forest').active);
 console.log('clear and retreat',await state());
}
}finally{await browser.close();}
