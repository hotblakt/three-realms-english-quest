import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
const origin=process.env.FOREST_DEV_ORIGIN??'http://localhost:4211';
try {
 const page=await browser.newPage({viewport:{width:852,height:393}});
 await page.route('**/forest-batch-b-preview/boot.ts*',async route=>{
  const response=await route.fetch(), source=await response.text();
  await route.fulfill({response,body:source.replace(/postBoot:\s*\(?game\)?\s*=>\s*\{/,'$& window.cinematicQA=game;')});
 });
 await page.goto(origin+'/forest-cinematic-preview/?renderer=canvas');
 await page.waitForFunction(()=>window.cinematicQA?.scene.getScene('misty-forest')?.loaded);
 const result=await page.evaluate(async()=>{
  const {AlphaSave}=await import('/forest-v3-preview/save.ts');
  const original=new AlphaSave(()=>false);
  const scene=window.cinematicQA.scene.getScene('misty-forest');
  const slot='alpha-v1';
  await original.commit(slot,{kind:'discover'});
  const old=await original.load();
  const before=await scene.save.load();
  await scene.save.commit(slot,{kind:'treasure',landmarkId:'west-chest'});
  const after=await scene.save.load();
  const previousMusic='{"music":0.23,"sfx":0.55,"mute":false}';
  localStorage.setItem('three-realms:forest-alpha-audio:v1',previousMusic);
  return {old,before,after,oldAfter:await original.load(),previousMusic};
 });
 assert.equal(result.old.progress.companion.discovered,true);
 assert.deepEqual(result.oldAfter,result.old);
 assert.equal(result.before.progress.companion.discovered,false);
 assert.equal(result.after.progress.rewardReceipts.length,1);
 await page.getByText('聲音',{exact:true}).click();
 await page.getByLabel('靜音',{exact:true}).check();
 const audio=await page.evaluate(()=>[
  localStorage.getItem('three-realms:forest-alpha-audio:v1'),
  JSON.parse(localStorage.getItem('three-realms:forest-cinematic-audio:v1')).mute,
 ]);
 assert.deepEqual(audio,[result.previousMusic,true]);
 console.log('cinematic reward and mute keys independent on same origin');
} finally {await browser.close();}
