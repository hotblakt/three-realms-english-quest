import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const [baseline,candidate]=process.argv.slice(2);
assert.ok(baseline&&candidate);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
const runs=[];
try {
 for(let pair=1;pair<=3;pair++) {
  const options=[
   ['baseline',baseline,'forest-v3-preview',''],
   ['candidate',candidate,'forest-cinematic-preview',''],
   ['low',candidate,'forest-cinematic-preview','&quality=low'],
  ];
  for(const index of pair===2?[2,1,0]:pair===3?[1,2,0]:[0,1,2]) {
   const [version,origin,entry,query]=options[index];
   const context=await browser.newContext({viewport:{width:852,height:393},deviceScaleFactor:3,
    isMobile:true,hasTouch:true,serviceWorkers:'block'});
   try {
    const page=await context.newPage();
    await page.addInitScript(()=>{
     const observer=new MutationObserver(()=>{
      if(document.querySelector('#startup-state')?.textContent?.includes('已繪製')){
       window.firstSceneMs=performance.now();
       observer.disconnect();
      }
     });
     observer.observe(document,{childList:true,subtree:true,characterData:true});
    });
    const url=new URL(`/${entry}/?renderer=canvas${query}`,origin).href;
    for(const temperature of ['cold','warm']){
     if(temperature==='cold')await page.goto(url,{waitUntil:'commit'});
     else await page.reload({waitUntil:'commit'});
     await page.waitForFunction(()=>window.firstSceneMs&&!!document.querySelector('#alpha-hud'));
     const startup=await page.evaluate(()=>({firstSceneMs:window.firstSceneMs,
      transferredBytes:performance.getEntriesByType('resource').reduce((sum,r)=>sum+r.transferSize,0)}));
     const collect=page.evaluate(()=>new Promise(resolve=>{
      const frames=[];let last;
      function sample(time){
       if(last!==undefined)frames.push(time-last);
       last=time;
       if(frames.length>=90)resolve(frames.sort((a,b)=>a-b));
       else requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
     }));
     const movement=(async()=>{
      await page.keyboard.down('ArrowUp');
      await page.waitForTimeout(1000);
      await page.keyboard.up('ArrowUp');
     })();
     const [frames]=await Promise.all([collect,movement]);
     runs.push({pair,version,temperature,...startup,frames:frames.length,
      p50:frames[Math.ceil(frames.length*.5)-1],p95:frames[Math.ceil(frames.length*.95)-1]});
    }
   } finally {await context.close();}
  }
 }
 console.log(JSON.stringify({browser:browser.version(),conditions:'local Vite, same device and Canvas, iPhone 852×393 DPR3, navigation then reload in same context; no interception; 90 RAF intervals per run; keyboard north 1 s from entrance',runs},null,2));
} finally {await browser.close();}
