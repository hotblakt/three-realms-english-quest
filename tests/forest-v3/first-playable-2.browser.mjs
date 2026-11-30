import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const origin = process.env.PLAYABLE_TWO_ORIGIN ?? 'http://127.0.0.1:4240';
const target = origin + '/first-playable-2-lab/?measure=1';
const output = process.env.EVIDENCE_DIR ?? '/tmp/playable-two-evidence';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_BIN || undefined,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const fps = [];
await mkdir(output, { recursive: true });
try {
  for (const [profile, viewport, deviceScaleFactor] of [
    ['iphone', { width:852, height:393 }, 3],
    ['ipad', { width:1194, height:834 }, 2],
  ]) {
    const context = await browser.newContext({ viewport, deviceScaleFactor, isMobile:true, hasTouch:true });
    const page = await context.newPage();
    const errors = [], offOrigin = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' || /GL_INVALID|THREE.WebGLProgram/.test(message.text())) errors.push(message.text());
    });
    page.on('request', request => { if (new URL(request.url()).origin !== origin) offOrigin.push(request.url()); });
    await page.addInitScript(() => {
      for(const name of ['SpeechRecognition','webkitSpeechRecognition'])
        Object.defineProperty(window,name,{value:undefined,configurable:true});
    });
    const read = () => page.evaluate(() => window.playableProbe());
    const shot = name => page.screenshot({ path: join(output, name+'.png'), scale:'css' });
    async function open(url) {
      await page.goto(url);
      await page.waitForFunction(() => window.playableProbe?.().render?.frameCount > 0);
    }
    async function start() {
      await page.locator('#start').tap();
      await page.waitForFunction(() => window.playableProbe().gameplay.mode === 'fight');
    }
    const samples = [];
    for(const [build,url] of [['baseline',origin+'/first-playable-lab/?measure=1&feel=after'],['integrated',target]]) {
      await open(url);
      if (build === 'integrated') {
        const s = await read();
        assert.equal(s.gameplay.adventure.level,1);
        assert.equal(s.gameplay.adventure.persistent,false);
        assert.equal(s.render.equipped,false);
      }
      await start();
      await page.waitForFunction(() => window.playableProbe().render.samples >= 36);
      samples.push({ build, ...(await read()).render });
    }
    assert.deepEqual(samples[0].camera, samples[1].camera);
    assert.deepEqual(samples[0].size, samples[1].size);
    await open(target);
    await start();
    const cdp = await context.newCDPSession(page);
    const point = async (id, pointer, offset = .5) => {
      const rect = await page.locator('#'+id).boundingBox();
      assert.ok(rect.y+rect.height <= viewport.height);
      return { x:rect.x+rect.width*offset,y:rect.y+rect.height/2,id:pointer };
    };
    const move = await point('pad',0,.84), dodge = await point('dash',1), sword = await point('sword',2);
    const startX = (await read()).gameplay.player.x;
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[move]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[move,dodge,sword]});
    await page.waitForFunction(() => {
      const log = window.playableProbe().gameplay.inputToAction;
      return log.some(x=>x.action==='dodge') && log.some(x=>x.action==='sword');
    });
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const touch = (await read()).gameplay;
    assert.ok(touch.player.x > startX);
    await cdp.detach();

    let journey;
    if (profile === 'iphone') {
      await open(target);
      await start();
      await shot('combat');
      const fight = () => page.evaluate(() => new Promise((resolve,reject) => {
        let frame=0, held=[];
        const key=(type,key)=>dispatchEvent(new KeyboardEvent(type,{key}));
        function step(){
          const {gameplay}=window.playableProbe();
          for(const direction of held) key('keyup',direction);
          held=[];
          if(['transition','rest','done','victory'].includes(gameplay.mode)){resolve(gameplay.mode);return;}
          if(frame++>1600){reject(Error('Encounter timed out'));return;}
          const p=gameplay.player, foe=gameplay.enemies?.find(foe=>foe.health>0);
          if(gameplay.mode==='fight'&&foe&&p){
            const boss=gameplay.stage===2;
            const dx=foe.position.x-p.x,dy=foe.position.y-p.y+(boss?35:0);
            if(Math.abs(dx)>(boss?4:19)) held.push(dx>0?'d':'a');
            if(Math.abs(dy)>(boss?5:19)) held.push(dy>0?'s':'w');
            const attack=frame%5===0&&(!boss||foe.phase==='recovery')&&Math.hypot(p.x-foe.position.x,p.y-foe.position.y)<62;
            if(attack&&!held.length){
              const x=foe.position.x-p.x,y=foe.position.y-p.y;
              held.push(Math.abs(x)>Math.abs(y)?(x>0?'d':'a'):(y>0?'s':'w'));
            }
            for(const direction of held) key('keydown',direction);
            if(attack) key('keydown','j');
          }
          requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }));
      assert.equal(await fight(),'transition');
      assert.equal((await read()).gameplay.adventure.xp,30);
      await page.locator('#next').tap();
      assert.equal(await fight(),'rest');
      await page.locator('#optional').tap();
      await page.locator('#say').tap();
      await page.waitForFunction(() => document.querySelector('#speech-status')?.textContent.includes('自己唸'));
      await shot('english');
      await page.locator('#next').tap();
      assert.equal(await fight(),'victory');
      await page.waitForFunction(() => window.playableProbe().render.equipped);
      const won = await read();
      assert.equal(won.gameplay.adventure.xp,100);
      assert.equal(won.gameplay.adventure.level,2);
      assert.equal(won.render.equipped,true);
      await shot('victory');
      await page.locator('#explore').tap();
      await page.waitForFunction(() => window.playableProbe().gameplay.mode==='explore');
      await shot('creek');
      await page.keyboard.down('d');
      await page.waitForFunction(() => window.playableProbe().gameplay.adventure.creek);
      await page.keyboard.up('d');
      assert.equal((await read()).gameplay.adventure.xp,125);
      await page.locator('#camp').tap();
      assert.match(await page.locator('#card').innerText(),/羽晶已入收藏/);
      await page.locator('#replay').tap();
      await page.locator('#wind').waitFor({state:'visible'});
      assert.equal((await read()).render.equipped,true);
      assert.equal(await page.evaluate(()=>localStorage.getItem('three-realms:9c5:adventure:v1')),null);
      await open(target+'&visual=balanced&animation=experimental');
      assert.equal((await read()).render.visual.highDpr,1.2);
      assert.equal((await read()).render.equipped,false);
      await start();
      await page.locator('#sword').tap();
      await page.waitForFunction(() => window.playableProbe().gameplay.inputToAction.some(x=>x.action==='sword'));
      await page.evaluate(() => localStorage.setItem('three-realms:9c5:adventure:v1', JSON.stringify({
        version:1, feats:['sprout','guardian','creek'],
      })));
      await open(target+'&persistence=experimental');
      assert.equal((await read()).gameplay.adventure.xp,125);
      assert.equal((await read()).gameplay.adventure.persistent,true);
      await open(target);
      assert.equal((await read()).gameplay.adventure.xp,0);
      await page.goto(target+'&renderer=canvas');
      await page.waitForFunction(() => window.playableProbe?.().render === null);
      await start();
      await page.locator('#sword').tap();
      await page.waitForFunction(() => window.playableProbe().gameplay.inputToAction.some(x=>x.action==='sword'));
      journey = 'both encounters, English unavailable fallback and skip, guardian, Lv. 2 visual reward, creek, camp, Wind Blade replay, experimental preset and slash, opt-in seeded save restore, Canvas startup and sword';
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(offOrigin,[]);
    fps.push({ profile, viewport, deviceScaleFactor, samples, touch:touch.inputToAction, journey, offOrigin });
    console.log(profile,JSON.stringify(fps.at(-1)));
    await context.close();
  }
  await writeFile(join(output,'metrics.json'), JSON.stringify({browser:browser.version(),renderer:'Chromium WebGL2 / ANGLE SwiftShader',profiles:fps},null,2)+'\n');
} finally { await browser.close(); }
