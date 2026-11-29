// Optional browser evidence runner. PLAYWRIGHT_MODULE points to an installed Playwright entry.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN, args:[
  '--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader',
]});
const output=process.env.EVIDENCE_DIR ?? '/tmp/forest-3d-evidence';
const base=process.env.TEST_BASE_URL ?? 'http://localhost:4221/three-realms-english-quest/';
await mkdir(output,{recursive:true});
const url=base+'forest-3d-lab/?measure=1';
const profiles={
  desktop:{viewport:{width:1152,height:648}},
  iphone:{viewport:{width:852,height:393},deviceScaleFactor:3,isMobile:true,hasTouch:true},
  ipad:{viewport:{width:1194,height:834},deviceScaleFactor:2,isMobile:true,hasTouch:true},
};
const read=page=>page.evaluate(()=>window.forest3dProbe());
const ready=page=>page.waitForFunction(()=>window.forest3dProbe?.().running,{},{timeout:20000});
const shots=async(page,name)=>page.screenshot({path:join(output,name+'.png'),scale:'css'});
const rendered=async(page,name,state)=>{
  const result=await page.waitForFunction(key=>window.forest3dProbe()?.[key]&&window.forest3dFrame(),state,{timeout:20000});
  await writeFile(join(output,name+'.png'),Buffer.from((await result.jsonValue()).split(',')[1],'base64'));
};
const stats=[];
try {
  for(const [device,profile] of Object.entries(profiles)){
    for(const tier of ['low','high']){
      const context=await browser.newContext(profile);
      const page=await context.newPage();
      for(const cycle of ['cold','warm']){
        const navigation=performance.now();
        await (cycle==='cold'?page.goto(url+'&quality='+tier):page.reload());
        await ready(page);
        const navMs=performance.now()-navigation;
        const timing=await page.evaluate(()=>new Promise(resolve=>{
          let last=0, count=0;
          const values=[];
          function tick(time){
            if(count++>12)values.push(time-last);
            last=time;
            if(values.length===25){
              values.sort((a,b)=>a-b);
              resolve({p50:values[12],p95:values[23]});
            }else requestAnimationFrame(tick);
          }
          requestAnimationFrame(tick);
        }));
        const measured={device,tier,cycle,navMs,...await read(page),...timing};
        stats.push(measured);
        console.log(device,tier,cycle,JSON.stringify(measured));
      }
      if(tier==='low'){
        await shots(page,device+'-ortho');
        if(device==='desktop'){
          for(const camera of ['perspective','cinematic']){
            await page.selectOption('#camera',camera);
            await page.waitForFunction(mode=>window.forest3dProbe().mode===mode,camera);
            await shots(page,'desktop-'+camera);
            console.log('camera',camera,(await read(page)).nominalScreenHeight);
          }
        }
      }else if(device==='iphone'){await shots(page,'iphone-high');}
      await context.close();
    }
  }

  const context=await browser.newContext(profiles.iphone);
  const page=await context.newPage();
  await page.goto(url);await ready(page);
  await page.evaluate(()=>{
    const chunks=[];
    const video=new MediaRecorder(document.querySelector('canvas').captureStream(15),{mimeType:'video/webm;codecs=vp8'});
    video.ondataavailable=event=>chunks.push(event.data);
    window.finishEvidence=()=>new Promise(resolve=>{
      video.onstop=()=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.readAsDataURL(new Blob(chunks,{type:'video/webm'}));
      };
      video.stop();
    });
    video.start();
  });
  const client=await context.newCDPSession(page);
  const box=await page.locator('#joystick').boundingBox();
  const x=box.x+box.width/2,z=box.y+box.height/2;
  const touch=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
  await touch('touchStart',[{x,y:z}]);
  await touch('touchMove',[{x:x+box.width*.184,y:z-box.height*.347}]);
  await page.waitForFunction(()=>window.forest3dProbe().z<1.4,{},{timeout:20000});
  await shots(page,'iphone-walk');
  await page.waitForFunction(()=>window.forest3dProbe().z<.63,{},{timeout:20000});
  await touch('touchEnd',[]);
  await page.locator('#sword').tap();
  await rendered(page,'iphone-sword','attack');
  await page.waitForFunction(()=>window.forest3dProbe().health===2);
  await page.waitForFunction(()=>!window.forest3dProbe().attack);
  await page.waitForTimeout(700);
  await page.locator('#dash').tap();
  await rendered(page,'iphone-dash','dash');
  await page.waitForFunction(()=>!window.forest3dProbe().dash);
  const video=await page.evaluate(()=>window.finishEvidence());
  await writeFile(join(output,'iphone-journey.webm'),Buffer.from(video.split(',')[1],'base64'));
  console.log('joystick, sword hit, and dash passed',JSON.stringify(await read(page)));
  assert.equal(await page.evaluate(()=>localStorage.length),0);
  await page.setViewportSize({width:900,height:405});
  await page.waitForFunction(()=>window.forest3dProbe().backing[0]===900);
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.equal((await read(page)).running,false);
  await page.evaluate(()=>{
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await ready(page);
  const lostAvailable=await page.evaluate(()=>{
    const extension=document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context');
    if(!extension)return false;
    extension.loseContext();return true;
  });
  if(lostAvailable)await page.locator('#fallback').waitFor({state:'visible'});
  console.log('resize, synthetic visibility, and context loss',lostAvailable);
  await context.close();

  const noGpu=await browser.newPage();
  await noGpu.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...options){
      return kind==='webgl2'?null:get.call(this,kind,...options);
    };
  });
  await noGpu.goto(url);await noGpu.locator('#fallback').waitFor({state:'visible'});
  assert.ok((await noGpu.locator('#fallback a').getAttribute('href')).includes('forest-preview'));
  await noGpu.goto(base+'forest-cinematic-preview/');
  await noGpu.locator('canvas').first().waitFor({state:'visible',timeout:20000});
  await noGpu.waitForTimeout(2500);
  await shots(noGpu,'cinematic-2d-reference');
  await writeFile(join(output,'metrics.json'),JSON.stringify(stats,null,2)+'\n');
} finally {await browser.close();}
