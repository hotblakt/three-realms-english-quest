import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const [baseline, candidate, output] = process.argv.slice(2);
assert.ok(baseline && candidate && output);
await mkdir(output, { recursive:true });
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--no-sandbox','--use-angle=swiftshader','--enable-webgl','--enable-unsafe-swiftshader']});
const variants=[
 ['baseline', baseline, 'forest-v3-preview', 'canvas', 'phone', ''],
 ['framed', candidate, 'forest-cinematic-preview', 'canvas', 'phone', ''],
 ['wide', candidate, 'forest-cinematic-preview', 'canvas', 'phone', '&camera=wide'],
 ['close', candidate, 'forest-cinematic-preview', 'canvas', 'phone', '&camera=close'],
 ['tier384', candidate, 'forest-cinematic-preview', 'canvas', 'phone', '&tier=384'],
 ['baseline-tablet', baseline, 'forest-v3-preview', 'webgl', 'tablet', ''],
 ['tablet', candidate, 'forest-cinematic-preview', 'webgl', 'tablet', ''],
 ['low', candidate, 'forest-cinematic-preview', 'canvas', 'phone', '&quality=low'],
];
const metrics=[];
try {
 for (const [name,origin,entry,renderer,device,query] of variants) {
  const captureAll=['baseline','framed'].includes(name);
  const viewport=device==='tablet'?{width:1194,height:834}:{width:852,height:393};
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,
   deviceScaleFactor:device==='tablet'?2:3,reducedMotion:'reduce'});
  try {
   const page=await context.newPage();
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/forest-batch-b-preview/boot.ts*',async route=>{
    const response=await route.fetch(), source=await response.text();
    const body=source.replace(/postBoot:\s*\(?game\)?\s*=>\s*\{/,'$& window.cinematicQA = game;');
    assert.notEqual(body,source);
    await route.fulfill({response,body});
   });
   const start=performance.now();
   await page.goto(new URL(`/${entry}/?renderer=${renderer}${query}`,origin).href);
   await page.waitForFunction(cinematic=>window.cinematicQA?.scene.getScene('misty-forest')?.loaded &&
     (!cinematic || !!document.querySelector('.cin-vitals')),entry==='forest-cinematic-preview');
   const readyMs=Math.round(performance.now()-start);
   const shot=async label=>page.screenshot({path:`${output}/${name}-${label}.jpg`,type:'jpeg',quality:88,scale:'css',timeout:15000});
   const place=async(x,y)=>page.evaluate(([x,y])=>{
    const scene=window.cinematicQA.scene.getScene('misty-forest');
    scene.player.body.reset(x,y);
    scene.player.syncView();
    scene.cameras.main.centerOn(x,y+18);
   },[x,y]);
   await place(535,580);
   await page.waitForFunction(()=>window.cinematicQA.scene.getScene('misty-forest').forestAvatar.y>570);
   await page.waitForTimeout(300);
   await shot('exploration');
   const sample = await page.evaluate(()=>{
    const game=window.cinematicQA, scene=game.scene.getScene('misty-forest'), sprite=scene.forestAvatar;
    const frame=sprite.frame;
    const scratch=document.createElement('canvas');
    scratch.width=frame.cutWidth; scratch.height=frame.cutHeight;
    const context=scratch.getContext('2d',{willReadFrequently:true});
    context.drawImage(frame.source.image,frame.cutX,frame.cutY,scratch.width,scratch.height,0,0,scratch.width,scratch.height);
    const pixels=context.getImageData(0,0,scratch.width,scratch.height).data;
    let top=scratch.height,bottom=0;
    for(let y=0;y<scratch.height;y++) for(let x=0;x<scratch.width;x++) {
      if(pixels[4*(y*scratch.width+x)+3]>40){top=Math.min(top,y);bottom=Math.max(bottom,y);break;}
    }
    const rect=game.canvas.getBoundingClientRect();
    const zoom=scene.cameras.main.zoom;
    const sources=new Set();
    for(const key of game.textures.getTextureKeys()) for(const source of game.textures.get(key).source) sources.add(source);
    const decodedRGBABytes=[...sources].reduce((sum,{width,height})=>sum+width*height*4,0);
    const hud=[...document.querySelectorAll('.forest-hud, #alpha-hud>*')].filter(el=>{
      const box=el.getBoundingClientRect(), style=getComputedStyle(el);
      return box.width>1&&box.height>1&&style.display!=='none';
    }).reduce((area,el)=>{const r=el.getBoundingClientRect();return area+r.width*r.height;},0);
    const world=scene.cameras.main.worldView;
    return {zoom, backing:[game.canvas.width,game.canvas.height], cssCanvas:[rect.width,rect.height],
      dpr:devicePixelRatio, backend:game.renderer.type===1?'Canvas':'WebGL',
      idleFrame:[frame.name,frame.cutWidth,frame.cutHeight], atlas:frame.texture.key,
      screenSilhouetteCssPx:(bottom-top+1)*Math.abs(sprite.scaleY)*zoom*rect.height/game.canvas.height,
      screenSilhouettePct:(bottom-top+1)*Math.abs(sprite.scaleY)*zoom/game.canvas.height*100,
      hudPct:hud/(rect.width*rect.height)*100, decodedRGBABytes, uniqueTextureSources:sources.size,
      staticFallbacks:game.textures.getTextureKeys().filter(key=>key.includes('eiku-concept')).length,
      tierMotionKeys:game.textures.getTextureKeys().filter(key=>/^.*(?:idle|run).*-(256|384)$/.test(key)),
      imageSampling: game.renderer.type===1 ? { enabled: game.canvas.getContext('2d').imageSmoothingEnabled,
        quality:game.canvas.getContext('2d').imageSmoothingQuality } : { antialias:game.config.antialias },
      worldView:[world.left,world.top,world.right,world.bottom],
    };
   });
   assert.equal(sample.backend,renderer==='canvas'?'Canvas':'WebGL');
   assert.equal(sample.backing[1],400);
   assert.ok(sample.worldView[0]>=-1&&sample.worldView[1]>=-1&&sample.worldView[2]<=1221&&sample.worldView[3]<=891);
   if(!name.startsWith('baseline')) assert.ok(sample.tierMotionKeys.every(key=>key.endsWith(name==='tier384'?'-384':'-256')));
   metrics.push({name,device,readyMs,...sample});

   if (name === 'framed' || name === 'tier384') {
    // Wait for one actual rendered idle-frame 0 at the same fixed world location.
    const raw=await page.evaluate(()=>new Promise((resolve,reject)=>{
      const game=window.cinematicQA, scene=game.scene.getScene('misty-forest');
      const pick=()=>{
        const sprite=scene.forestAvatar;
        if (String(sprite.frame.name)!=='0') return;
        game.events.off('postrender',pick);
        clearTimeout(timer);
        resolve(game.canvas.toDataURL('image/png').split(',')[1]);
      };
      const timer=setTimeout(()=>{game.events.off('postrender',pick);reject(new Error('idle frame 0'));},6000);
      game.events.on('postrender',pick);
    }));
    await writeFile(`${output}/${name}-matched-idle.png`,Buffer.from(raw,'base64'));
   }

   if (captureAll) {
    const tap = action=>page.locator(`[data-action="${action}"]`).tap();
    const hint = word=>page.waitForFunction(word=>document.querySelector('#forest-message')?.textContent.includes(word),word);
    await place(536,567);
    await hint('石燈小徑・竹芽');
    await tap('interact');
    await page.waitForFunction(()=>window.cinematicQA.scene.getScene('misty-forest').active==='lantern-sprout');
    await shot('first-encounter');
    await shot('mobile-hud');
    await page.getByRole('button',{name:'安全撤退'}).tap();
    await page.evaluate(async()=>{
      const scene=window.cinematicQA.scene.getScene('misty-forest');
      await scene.save.commit('alpha-v1',{kind:'clear',encounterId:'east-wind-pair',reward:'encounter-clear'});
      scene.progress=await scene.save.read('alpha-v1');
    });
    await place(1050,317);
    await hint('苔木守衛');
    await tap('interact');
    await page.waitForFunction(()=>window.cinematicQA.scene.getScene('misty-forest').encounter.enemyState.some(foe=>foe.phase==='telegraph'));
    await shot('guardian');
    await page.getByRole('button',{name:'安全撤退'}).tap();
   }
   if(name==='framed') {
    const storage=await page.evaluate(async()=> (await indexedDB.databases()).map(db=>db.name));
    assert.ok(storage.includes('three-realms-forest-cinematic-v2'));
    assert.ok(!storage.includes('three-realms-forest-v3-alpha'));
    const touch=await page.locator('#actions button').evaluateAll(nodes=>nodes.map(node=>{
      const {width,height}=node.getBoundingClientRect();return [width,height,node.getAttribute('aria-label')];
    }));
    assert.ok(touch.every(([width,height,label])=>width>=44&&height>=44&&label));
   }
   assert.deepEqual(errors,[]);
   console.log(name,sample);
  } finally {await context.close();}
 }
 await writeFile(output+'/audit.json',JSON.stringify(metrics,null,2)+'\n');
} finally {await browser.close();}
