import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import {chromium} from 'playwright';

const lab = fileURLToPath(new URL('../../labs/forest-9b1/',import.meta.url));
const integrated = fileURLToPath(new URL('../../dist/first-playable-lab/',import.meta.url));

test('isolated 9B-1 builds render and respond to gameplay input', {timeout: 90000}, async t => {
  const folder = mkdtempSync(join(tmpdir(),'forest-9b1-browser-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const built=join(folder,'index.html');
  execFileSync(process.execPath,[join(lab,'build.cjs'),built]);
  const html=readFileSync(built);
  const integratedHtml=readFileSync(join(integrated,'index.html'));
  const server=createServer((req,res)=>{
    const pathname=new URL(req.url,'http://localhost').pathname;
    if(pathname==='/'){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html);
      return;
    }
    const asset=/^\/integrated\/(assets\/[a-zA-Z0-9_.-]+\.(js|css))$/.exec(pathname);
    if(pathname==='/integrated/'){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(integratedHtml);
    }else if(asset){
      const type=asset[2]==='js'?'text/javascript':'text/css';
      res.writeHead(200,{'Content-Type':type}).end(readFileSync(join(integrated,asset[1])));
    }else res.writeHead(404).end();
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>{server.close();server.closeAllConnections();});

  const browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_BIN || undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],
  });
  t.after(()=>browser.close());
  const origin='http://127.0.0.1:'+server.address().port;

  for(const [name,viewport,dpr] of [
    ['iPhone landscape',{width:844,height:390},3],
    ['iPad landscape',{width:1194,height:834},2],
  ]){
    await t.test(name,async()=>{
      const page=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:dpr});
      try {
        const errors=[];
        page.on('pageerror',error=>errors.push(error.message));
        await page.addInitScript(()=>{
          // Observe real Canvas draws and native Chromium pointer input without changing their behavior.
          window.observed={hero:null,backdrop:null,twoPointers:false};
          const nativeDraw=CanvasRenderingContext2D.prototype.drawImage;
          CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
            nativeDraw.call(this,source,...args);
            if(this.canvas.parentElement?.id!=='arena') return;
            if(source instanceof HTMLCanvasElement) window.observed.backdrop=[source.width,source.height];
            if(args.length===4&&args[2]===58) window.observed.hero=[args[0]+29,args[1]+51];
          };
          const pointers=new Set();
          addEventListener('pointerdown',event=>{
            if(event.pointerType==='touch') pointers.add(event.pointerId);
            if(pointers.size===2) window.observed.twoPointers=true;
          },true);
          for(const name of ['pointerup','pointercancel'])
            addEventListener(name,event=>pointers.delete(event.pointerId),true);
        });
        await page.goto(origin);
        await page.waitForFunction(()=>window.observed.backdrop || false,null,{timeout:5000});
        assert.deepEqual(await page.evaluate(()=>window.observed.backdrop),[560,295]);
        const pixels=await page.locator('canvas').evaluate(canvas=>{
          const ctx=canvas.getContext('2d');
          return [[40,60],[300,120],[450,250]].map(([x,y])=>Array.from(ctx.getImageData(x,y,1,1).data));
        });
        assert.ok(pixels.every(rgba=>rgba[3]===255)&&new Set(pixels.map(String)).size>=2,'Canvas must contain the opaque, nonuniform forest');
        await page.locator('#start').tap();
        await page.waitForFunction(()=>document.querySelector('#clock').textContent!=='3:00');
        await page.waitForFunction(()=>window.observed.hero!==null);
        const before=await page.evaluate(()=>window.observed.hero[0]);
        const pad=await page.locator('#pad').boundingBox();
        const dash=await page.locator('#dash').boundingBox();
        assert.ok(dash.height>=44&&dash.x>pad.x+pad.width&&dash.x+dash.width<=viewport.width);
        const stick={x:Math.round(pad.x+pad.width*.8),y:Math.round(pad.y+pad.height*.5),id:1};
        const dodge={x:Math.round(dash.x+dash.width*.5),y:Math.round(dash.y+dash.height*.5),id:2};
        const cdp=await page.context().newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[stick]});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[stick,dodge]});
        await page.waitForFunction(x=>window.observed.twoPointers&&window.observed.hero[0]>x+12&&
          document.querySelector('#dash').style.opacity==='0.6',before,{timeout:5000});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        assert.match(await page.locator('#stage').textContent(),/竹芽/);
        assert.deepEqual(errors,[]);
        if(process.env.FOREST_9B1_SCREENSHOT && dpr===3)
          writeFileSync(process.env.FOREST_9B1_SCREENSHOT,await page.screenshot());
      } finally { await page.close(); }
    });
  }

  await t.test('desktop combat and optional English fallback',async()=>{
    const page=await browser.newPage({viewport:{width:1024,height:680}});
    try {
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.clock.install();
      await page.addInitScript(()=>{
        for(const name of ['SpeechRecognition','webkitSpeechRecognition'])
          Object.defineProperty(window,name,{value:undefined,configurable:true});
        const draw=CanvasRenderingContext2D.prototype.drawImage;
        const ellipse=CanvasRenderingContext2D.prototype.ellipse;
        let hero, enemies=[], frames=0, held=[];
        let active=true;
        CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
          draw.call(this,source,...args);
          if(this.canvas.parentElement?.id==='arena'&&source instanceof HTMLCanvasElement)enemies=[];
        };
        CanvasRenderingContext2D.prototype.ellipse=function(x,y,rx,ry,...args){
          ellipse.call(this,x,y,rx,ry,...args);
          if(this.canvas.parentElement?.id!=='arena'||rx!==14||ry!==5)return;
          if(this.fillStyle==='rgba(10, 38, 26, 0.667)') hero={x,y};
          if(this.fillStyle==='rgba(10, 38, 26, 0.6)') enemies.push({x,y});
        };
        const key=(type,key)=>window.dispatchEvent(new KeyboardEvent(type,{key}));
        function attack(){
          for(const direction of held)key('keyup',direction);
          held=[];
          if(active&&hero&&enemies.length&&!document.querySelector('#controls').hidden){
            const target=enemies.reduce((best,foe)=>Math.hypot(foe.x-hero.x,foe.y-hero.y)<
              Math.hypot(best.x-hero.x,best.y-hero.y)?foe:best);
            const dx=target.x-hero.x,dy=target.y-hero.y;
            if(Math.abs(dx)>19)held.push(dx>0?'d':'a');
            if(Math.abs(dy)>19)held.push(dy>0?'s':'w');
            if(!held.length&&frames%15===0)
              held.push(Math.abs(dx)>Math.abs(dy)?(dx>0?'d':'a'):(dy>0?'s':'w'));
            for(const direction of held)key('keydown',direction);
            if(frames%15===0&&Math.hypot(dx,dy)<62)key('keydown','j');
          }
          frames++;
          requestAnimationFrame(attack);
        }
        requestAnimationFrame(attack);
        window.stopInputDriver=()=>{active=false;};
      });
      await page.goto(origin);
      await page.locator('#start').click();
      assert.equal(await page.locator('#panel').isVisible(),false,JSON.stringify(errors));
      await page.clock.runFor(8500);
      assert.match(await page.locator('#card').textContent(),/第一戰完成/);
      await page.locator('#next').click();
      await page.clock.runFor(12000);
      await page.locator('#optional').click();
      assert.equal(await page.locator('[lang="en"]').textContent(),'Find the light.');
      await page.locator('#say').click();
      await page.waitForFunction(()=>document.querySelector('#speech-status').textContent.includes('自己唸'));
      await page.evaluate(()=>window.stopInputDriver());
      await page.locator('#next').click();
      await page.clock.runFor(100);
      assert.match(await page.locator('#stage').textContent(),/苔木守衛/);
      assert.deepEqual(errors,[]);
    } finally { await page.close(); }
  });

  for(const renderer of ['canvas','webgl']){
    for(const feel of ['before','after']){
      await t.test(`Vite ${renderer} ${feel}`,async()=>{
        const page=await browser.newPage({viewport:{width:852,height:393},isMobile:true,hasTouch:true,deviceScaleFactor:3});
        try {
          const errors=[];
          page.on('pageerror',error=>errors.push(error.message));
          await page.goto(`${origin}/integrated/?measure=1&renderer=${renderer}&feel=${feel}`);
          await page.waitForFunction(()=>document.body.dataset.ready==='true');
          assert.equal(await page.locator('#performance').evaluate(node=>node.previousElementSibling.textContent),
            feel==='after'?'After':'Before');
          if(renderer==='canvas'){
            await page.waitForFunction(()=>{
              const canvas=document.querySelector('#arena canvas');
              const ctx=canvas.getContext('2d');
              return ctx?.getImageData(40,60,1,1).data[3]===255 &&
                String(ctx.getImageData(40,60,1,1).data)!==String(ctx.getImageData(450,250,1,1).data);
            });
            assert.equal(await page.evaluate(()=>window.playableProbe().render),null);
          }else{
            await page.waitForFunction(()=>window.playableProbe()?.render?.frameCount>=2);
            assert.equal(await page.locator('#arena canvas').evaluate(canvas=>!!canvas.getContext('webgl2')),true);
          }
          await page.locator('#start').tap();
          await page.waitForFunction(()=>document.querySelector('#clock').textContent!=='3:00');
          await page.locator('#sword').tap();
          await page.waitForFunction(()=>window.playableProbe().gameplay.inputToAction.some(event=>event.action==='sword'));
          assert.deepEqual(errors,[]);
        }finally{await page.close();}
      });
    }
  }

});
