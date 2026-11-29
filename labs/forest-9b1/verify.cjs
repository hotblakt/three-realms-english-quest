const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

const html = fs.readFileSync(process.argv[2], 'utf8');
const settings = new Map();
const handlers = new Map();
const elements = new Map();
const noop = () => {};
const gradient = {addColorStop:noop};
const canvas = new Proxy({createRadialGradient:()=>gradient},{get:(target,key)=>target[key]??noop});
let simulateFrame;
let now=0;
function element(id) {
  if (!elements.has(id)) elements.set(id,{
    id, hidden:false, style:{}, textContent:'', disabled:false, isConnected:true,
    getContext:()=>canvas, addEventListener:noop, setPointerCapture:noop,
    getBoundingClientRect:()=>({left:0,top:0,width:100,height:100}),
    set innerHTML(markup) { this.markup=markup; for(const [,id] of markup.matchAll(/id="([^"]+)"/g)) element(id); },
  });
  return elements.get(id);
}
const context = vm.createContext({
  addEventListener:(name,fn)=>handlers.set(name,fn), Image:class {},
  document:{getElementById:element, querySelector:()=>element('canvas'), createElement:()=>element('backdrop'), addEventListener:noop},
  performance:{now:()=>now}, matchMedia:()=>({matches:false}),
  requestAnimationFrame:fn=>{simulateFrame=fn;}, localStorage:{getItem:key=>settings.get(key),setItem:(key,value)=>settings.set(key,value)},
  structuredClone, setTimeout, clearTimeout, console,
});
context.window=context;
const script = html.split('<script>')[1].split('</script>')[0];
vm.runInContext(script.replace(/return \{[^}]*\};\n\}\)\(\);\s*$/, 'window.inspect = expression => eval(expression); return {};\n})();'), context);
const get = expr=>context.inspect(expr);
function tick(ms) { now+=ms; simulateFrame(now); }
function key(key,type='keydown') { handlers.get(type)({key,preventDefault:noop}); }
function playFight() {
  let held=[];
  for(let i=0;i<1600 && get('mode')==='fight';i++){
    const {p,foe,stage} = get('({p:battle.playerPosition,foe:battle.enemyState.find(e=>e.health>0),stage})');
    if(!foe) break;
    const boss=stage===2;
    const goal=boss?{x:foe.position.x,y:foe.position.y+35}:foe.position;
    const dx=goal.x-p.x,dy=goal.y-p.y;
    for(const direction of held) key(direction,'keyup');
    held=[];
    if(Math.abs(dx)>(boss?3:19)) held.push(dx>0?'d':'a');
    if(Math.abs(dy)>(boss?4:19)) held.push(dy>0?'s':'w');
    for(const direction of held) key(direction);
    if(i%11===0 && (!boss || foe.phase==='recovery') && Math.hypot(p.x-foe.position.x,p.y-foe.position.y)<62){
      if(!held.length){
        const x=foe.position.x-p.x,y=foe.position.y-p.y;
        const direction=Math.abs(x)>Math.abs(y)?(x>0?'d':'a'):(y>0?'s':'w');
        key(direction);held.push(direction);
      }
      key('j');
    }
    tick(25);
  }
  for(const direction of held) key(direction,'keyup');
  assert.equal(get('mode'),'settling',get('JSON.stringify({stage,elapsed,hud:battle.hud,foes:battle.enemyState})'));
}
const flush = ()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
  const after = process.argv.includes('--after');
  get('configureCombatFeel('+after+', true)');
  element('start').onclick();
  const begin = get('battle.playerPosition.x');
  key('d');
  tick(16);
  const firstMotion = get('battle.playerPosition.x')-begin;
  key('d','keyup');
  tick(80);
  assert.equal(get('battle.now'), after ? 96 : 66);
  assert.ok(after ? firstMotion > 0 && firstMotion < 1 : firstMotion > 1.9);
  key('k');
  key('j');
  tick(16);
  assert.equal(get('observeRun().inputToAction[0].action'),'dodge');
  for(let n=0;n<4;n++) tick(40);
  const inputs=get('observeRun().inputToAction.map(({action,ms})=>action+":"+ms).join(",")');
  assert.equal(inputs,after?'dodge:16,sword:176':'dodge:16');
  get('runs = 0; start()');
  key('j');
  tick(16);
  tick(69);
  key('k');
  tick(1);
  const dashAt70ms = !get('battle.hud.dodgeReady');
  assert.equal(dashAt70ms,after);
  console.log(JSON.stringify({profile:after?'After':'Before',firstMotionPx:firstMotion,
    clockAfter16and80Ms:after?96:66,pairedInputs:inputs,dashAt70ms}));
  // Restart so the existing route/reward regression runs from its original state.
  get('runs = 0; start()');
  const x=get('battle.playerPosition.x');
  element('pad').onpointerdown({pointerId:1,clientX:98,clientY:50});
  element('dash').onpointerdown({preventDefault:noop});
  tick(16);tick(40);
  assert.ok(get('battle.playerPosition.x') > x+10);
  assert.equal(get('battle.hud.dodgeReady'),false);
  element('pad').onpointermove({pointerId:1,clientX:50,clientY:50});
  playFight();await flush();element('next').onclick();
  playFight();await flush();element('optional').onclick();
  assert.match(element('card').markup,/Find the light/);
  await element('say').onclick();
  assert.match(element('speech-status').textContent,/自己唸/);
  element('next').onclick();
  playFight();await flush();
  assert.equal(get('JSON.stringify([...gear])'),'[0]');
  element('replay').onclick();tick(16);
  assert.equal(element('wind').hidden,false);
  playFight();await flush();element('next').onclick();
  playFight();await flush();element('next').onclick();
  playFight();await flush();
  assert.equal(get('JSON.stringify([...gear])'),'[0,1]');
  element('replay').onclick();tick(180000);
  assert.match(element('card').markup,/時間到/);
  assert.equal(get(`JSON.stringify(prompts.map(p=>[matches(p.line,p),matches('Um, '+p.word+'!',p),
    matches('x '+p.word,p),['the','they','did','was'].filter(w=>w!==p.word).some(w=>matches(w,p))]))`),
    JSON.stringify(Array.from({length:4},()=>[true,true,false,false])));
  element('mute').onclick();
  assert.deepEqual([...settings.keys()],['three-realms:9b1-audio:v1']);
  console.log('PASS: touch-input handler, keyboard movement, six combat encounters and two guardian clears, microphone fallback and skip, two rewards, replay Wind Blade, 180-second cap, four speech prompts, isolated audio preference.');
})().catch(error=>{console.error(error);process.exitCode=1;});
