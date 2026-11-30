import { Encounter } from '../../src/forest-v3/domain/encounter.ts';
import { combatV2Enemies, combatV2Encounters, swordStages } from '../../src/forest-v3/domain/combatV2.ts';
import { initialProgress, applyReward } from '../../src/forest-v3/domain/progression.ts';
import { ForestAudio, soundsForEvent } from '../../forest-v3-preview/audio.ts';
import { geometry, width, height } from './geometry.js';
import { CREEK_FIND, openAdventure } from './adventure.js';
import { prompts, matches, localRecognizer } from './speech.js';
import { showcaseSounds } from './showcase-audio.ts';

const $ = id => document.getElementById(id);
const audio = new ForestAudio('three-realms:9b1-audio:v1');
const runTime = 180000;
const rewardNames = ['風刃護符','苔木徽章'];
const encounters = ['lantern-sprout','east-wind-pair','mosswood-guardian'];
const gear = new Set();
let runs = 0, serial = 0, clock = 0, elapsed = 0, restAt = 0, stage = 0;
let mode = 'start', battle, progress, facing = 'east', effects = [], warnings = new Map();
let promptIndex = 0, speechOpened = false, speaking, speechTimer, speechGeneration = 0;
let previousFrame = performance.now();
let presenter, canvasPresenter, after = false;
let measured = false, showcaseAudio = false;
let showcaseReleaseCues = 0, showcaseContactCues = 0;
let adventure, expedition, status, rewardAt, saveEnabled;
export function configureAdventure(persistent = false) {
  // The integrated lab defaults to session storage in memory. The PR #59
  // persistence path has its own key and is explicitly experimental.
  saveEnabled = persistent;
  const memory = new Map();
  const volatile = { getItem: key => memory.get(key), setItem: (key, value) => memory.set(key, value) };
  adventure = openAdventure(() => persistent ? localStorage : volatile);
  status = adventure.status();
  if (status.guardian) gear.add(0);
  $('card').innerHTML = '<h1>影空・霧竹林</h1><p>打倒苔木守衛，領取青羽風刃。</p><button id="start" class="primary">開始</button>';
  $('start').onclick = start;
}
function adventureView() {
  return status && { ...status, persistent: saveEnabled && status.persistent, position: expedition, find: CREEK_FIND, rewardAt };
}
function awardAdventure(feat) {
  if (!adventure) return false;
  const earned = adventure.award(feat);
  status = adventure.status();
  return earned;
}
const inputTimes = new Map();
const inputToAction = [];
export function configureCombatFeel(enabled, measure = false) {
  after = enabled;
  measured = measure;
}
export function configureShowcaseAudio(enabled) { showcaseAudio = enabled; }
export function setPresenter(next) { presenter = next; }
export function observeRun() {
  return { mode, stage, elapsed, showcaseAudio: showcaseAudio ? { release:showcaseReleaseCues, contact:showcaseContactCues } : undefined, adventure: adventureView(), simulationMs: battle?.now, inputToAction: [...inputToAction], action: effects.find(event => event.type === 'ActionStarted')?.action, player: battle?.playerPosition, enemies: battle?.enemyState, hud: battle?.hud };
}
const keys = new Set();
let pointer, stick = { x:0,y:0 }, edges = {}, facingVector = { x:1,y:0 };

function image(src) { const result = new Image(); result.src = src; return result; }
function card(markup) { $('card').innerHTML = markup; $('panel').hidden = false; }
function soundMute() { $('mute').textContent = audio.preferences.mute ? '🔇' : '🔊'; }
$('mute').onclick = () => { audio.set({mute:!audio.preferences.mute}); soundMute(); void audio.unlock(); };
soundMute();
card('<h1>霧竹林試煉</h1><button id="start" class="primary">開始</button><small>鍵盤 WASD／方向鍵 · J 揮劍 · K 閃避 · L 風刃</small>');
$('start').onclick = start;

function start() {
  void audio.unlock();
  runs++;
  showcaseReleaseCues = showcaseContactCues = 0;
  inputToAction.length = 0;
  expedition = rewardAt = undefined;
  if (adventure) $('camp').hidden = true;
  elapsed = 0;
  stage = 0;
  speechOpened = false;
  progress = initialProgress(gear.has(0));
  enter();
}
function enter() {
  stopSpeech();
  resetInput();
  mode = 'fight';
  $('panel').hidden = true;
  $('controls').hidden = false;
  effects = [];
  warnings = new Map();
  facing = 'east';
  facingVector = {x:1,y:0};
  const offset = runs % 2 ? 0 : 35;
  const points = {
    gate:{x:180,y:140}, first:{x:245,y:140}, ranged:{x:330,y:100+offset},
    boss:{x:305,y:140+offset},
  };
  battle = new Encounter({
    clock:() => clock, combatV2:true, combatFeel:after, enemies:combatV2Enemies, encounters:combatV2Encounters,
    world:geometry(points), slot:'9b1-session', attemptId:() => 'lab-'+ ++serial,
    fixedAttackFacings:{'mosswood-guardian:0':{x:-1,y:0}},
    storage:{
      read:async () => progress,
      commit:async (slot, proposal) => {
        const result = applyReward(slot, progress, proposal);
        if (result.status === 'confirmed') progress = result.progress;
        return result;
      },
    },
  });
  const ids = [['first'],['first','ranged'],['boss']][stage];
  if (!battle.enter({
    encounterId:encounters[stage], regionId:'arena', landmarkId:'gate', checkpointId:'gate',
    spawnId:'gate', enemySpawnIds:ids, assisted:true,
  }, progress)) {
    finish('試煉暫停');
    return;
  }
  audio.setMode(stage === 2 ? 'guardian' : 'combat');
}
function next() { stage++; enter(); }
function resetInput() { inputTimes.clear(); keys.clear(); pointer = undefined; stick = {x:0,y:0}; edges = {}; }
function rest() {
  stopSpeech();
  resetInput();
  mode = 'rest';
  restAt = elapsed;
  $('controls').hidden = true;
  audio.setMode('forest');
  card('<h2>🏮 林間歇腳處</h2><button id="next" class="primary">前往守衛</button> <button id="optional">🎙 跟風靈說話</button>');
  $('next').onclick = next;
  $('optional').onclick = speechCard;
}
function speakLine(prompt) {
  const synth = window.speechSynthesis;
  const voices = synth?.getVoices() ?? [];
  const voice = voices.find(v => v.localService && v.lang.startsWith('en'));
  if (!voice || !window.SpeechSynthesisUtterance) return false;
  synth.cancel();
  const line = new SpeechSynthesisUtterance(prompt.line);
  line.voice = voice;
  line.rate = .82;
  synth.speak(line);
  return true;
}
function speechCard() {
  if (speechOpened || mode !== 'rest') return;
  speechOpened = true;
  const prompt = prompts[promptIndex++ % prompts.length];
  audio.setSpeech(true);
  card('<h2>'+prompt.icon+' '+prompt.scene+'</h2><p lang="en">'+prompt.line+'</p>'+
    '<button id="listen">🔊 聽</button> <button id="say">🎙 說</button> <button class="primary" id="next">前往守衛</button>'+
    '<small id="speech-status" role="status"></small>');
  $('next').onclick = next;
  $('listen').onclick = () => {
    cancelRecognizer();
    $('say').disabled = false;
    $('speech-status').textContent = speakLine(prompt) ? '可以跟著唸一句，或唸其中的 '+prompt.word+'。' : '裝置暫無離線英文語音。';
  };
  $('say').onclick = async () => {
    $('say').disabled = true;
    window.speechSynthesis?.cancel();
    const status = $('speech-status');
    const generation = ++speechGeneration;
    const update = message => {
      if (generation !== speechGeneration || !status.isConnected) return;
      status.textContent = message;
      $('say').disabled = false;
    };
    try {
      const recognition = await Promise.race([localRecognizer(),new Promise(resolve => setTimeout(resolve,1500))]);
      if (generation !== speechGeneration) return;
      if (!recognition) { update('可以自己唸給風靈聽。'); return; }
      speaking = recognition;
      status.textContent = '正在聽…';
      recognition.onresult = e => {
        const guesses = Array.from(e.results[e.resultIndex] ?? []);
        if (guesses.some(guess => matches(guess.transcript, prompt))) {
          audio.setSpeech(false); audio.play('recruit');
          update('✨ 風靈回應你了！');
        } else update('可以再聽一次，或往前走。');
      };
      recognition.onerror = () => update('可以自己唸給風靈聽。');
      recognition.onend = () => {
        if (speaking === recognition) speaking = undefined;
        clearTimeout(speechTimer);
        if (status.textContent === '正在聽…') update('可以再聽一次，或往前走。');
      };
      speechTimer = setTimeout(() => { update('可以再聽一次，或往前走。'); cancelRecognizer(); }, 5000);
      recognition.start();
    } catch { cancelRecognizer(); if (status.isConnected) {
      status.textContent = '可以自己唸給風靈聽。'; $('say').disabled = false;
    } }
  };
}
function cancelRecognizer() {
  speechGeneration++;
  clearTimeout(speechTimer);
  if (!speaking) return;
  const old = speaking;
  speaking = undefined;
  old.onresult = old.onerror = old.onend = null;
  try { old.abort(); } catch {}
}
function stopSpeech() {
  cancelRecognizer();
  window.speechSynthesis?.cancel();
  audio.setSpeech(false);
}
function finish(heading, reward = '') {
  stopSpeech();
  resetInput();
  mode = 'done';
  audio.setMode('forest');
  $('controls').hidden = true;
  const collection = [...gear].map(i => rewardNames[i]).join(' · ');
  card('<h2>'+heading+'</h2>'+(reward?'<p>'+reward+'</p>':'')+
    (collection?'<p>收藏　'+collection+'</p>':'')+
    '<button id="replay" class="primary">再玩一局</button>');
  $('replay').onclick = start;
}
async function settle() {
  mode = 'settling';
  const result = await battle.settle();
  if (mode !== 'settling') return;
  if (result.status !== 'confirmed') { finish('試煉暫停'); return; }
  audio.play('reward');
  if (stage === 0) {
    awardAdventure('sprout');
    mode = 'transition';
    resetInput();
    $('controls').hidden = true;
    card('<h2>第一戰完成</h2><button id="next" class="primary">挑戰竹芽與風籽</button>');
    $('next').onclick = next;
  } else if (stage === 1) rest();
  else {
    const unlock = gear.has(0) ? 1 : 0;
    const fresh = !gear.has(unlock);
    gear.add(unlock);
    if (adventure) {
      const earned = awardAdventure('guardian');
      if (earned) { rewardAt = clock; audio.play('treasure'); }
      finishAdventure(earned);
    } else finish('🏆 守衛擊破！', fresh ? rewardNames[unlock]+(unlock === 0 ? '已解鎖 · 下局可用風刃' : '已加入收藏') : '苔木徽章已在收藏中');
  }
}
function finishAdventure(earned = false) {
  stopSpeech();
  resetInput();
  mode = 'victory';
  $('controls').hidden = true;
  $('camp').hidden = true;
  audio.setMode('forest');
  // Poses and values are recorded locally. Only fixed game strings reach markup.
  card('<h2>'+(earned ? '守衛擊破 · 等級提升！' : status.creek ? '溪畔羽晶已入收藏' : '守衛擊破！')+'</h2>'+
    '<p class="growth-level" role="status">Lv.'+status.level+' · '+status.xp+' XP</p>'+
    '<p>青羽風刃已裝備 · 下局可用風刃</p>'+
    '<button id="explore" class="primary">'+(status.creek ? '再訪溪畔' : '前往溪畔')+'</button> <button id="replay">再玩一局</button>');
  $('explore').onclick = startExploration;
  $('replay').onclick = start;
}
function startExploration() {
  resetInput();
  mode = 'explore';
  expedition = {x: 332, y: 185};
  rewardAt = undefined;
  $('panel').hidden = true;
  $('controls').hidden = false;
  $('camp').hidden = false;
  $('sword').hidden = $('dash').hidden = $('wind').hidden = true;
  $('camp').onclick = () => {
    expedition = undefined;
    $('sword').hidden = $('dash').hidden = false;
    finishAdventure();
  };
}
function moveExploration(move, delta) {
  const length = Math.max(1, Math.hypot(move.x, move.y));
  const step = Math.min(delta, 50) * .14 / length;
  expedition = {
    x: Math.min(515, Math.max(300, expedition.x + move.x * step)),
    y: Math.min(218, Math.max(150, expedition.y + move.y * step)),
  };
  if (!status.creek && Math.hypot(expedition.x-CREEK_FIND.x, expedition.y-CREEK_FIND.y) < 15 && awardAdventure('creek')) {
    audio.play('treasure');
  }
}
const moveKeys = {ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0],ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1]};
function queueAction(action) {
  edges[action] = true;
  if (measured) inputTimes.set(action, performance.now());
}
const actionKeys = {j:'sword',k:'dodge',l:'windBlade'};
addEventListener('keydown', e => {
  if (mode !== 'fight' && mode !== 'explore') return;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (key in moveKeys) { e.preventDefault(); keys.add(key); }
  if (mode === 'fight' && !e.repeat && key in actionKeys) queueAction(actionKeys[key]);
});
addEventListener('keyup', e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
function moveStick(e) {
  const rect = $('pad').getBoundingClientRect();
  const x = (e.clientX-rect.left-rect.width/2)/(rect.width/2);
  const y = (e.clientY-rect.top-rect.height/2)/(rect.height/2);
  const length = Math.hypot(x,y);
  stick = length > .2 ? {x:x/length,y:y/length} : {x:0,y:0};
}
$('pad').onpointerdown = e => {
  if (pointer !== undefined) return;
  pointer = e.pointerId; $('pad').setPointerCapture(pointer); moveStick(e);
};
$('pad').onpointermove = e => { if (e.pointerId === pointer) moveStick(e); };
for (const name of ['pointerup','pointercancel','lostpointercapture']) {
  $('pad').addEventListener(name, e => {
    if (e.pointerId === pointer) { pointer=undefined; stick={x:0,y:0}; }
  });
}
for (const [id, action] of [['dash','dodge'],['sword','sword'],['wind','windBlade']]) {
  $(id).onpointerdown = e => { e.preventDefault(); if (mode === 'fight') queueAction(action); };
  $(id).onclick = e => { if (e.detail === 0 && mode === 'fight') queueAction(action); };
}
addEventListener('blur', resetInput);
document.addEventListener('visibilitychange', () => {
  resetInput();
  previousFrame = performance.now();
  if (document.hidden) { stopSpeech(); if ($('say')) $('say').disabled = false; audio.suspend(); }
  else audio.resume();
});
addEventListener('pagehide', () => { stopSpeech(); audio.suspend(); });
addEventListener('pageshow', () => audio.resume());

function onCombat(event) {
  // The After sword whoosh belongs to the release; contact has its own cue.
  if (showcaseAudio) {
    const last = effects.filter(effect => effect.type === 'ActionStarted').at(-1);
    const stage = last?.action === 'sword' &&
      event.type === 'HitWindowOpened' &&
      last.atMs + swordStages[(last.stage ?? 1) - 1].windup === event.opensAt
      ? last.stage ?? 1 : 0;
    const cues = showcaseSounds(event,stage);
    for (const cue of cues) audio.play(cue);
    if (stage && event.sourceId === 'player' && cues.length) showcaseReleaseCues++;
    if (event.type === 'HitResolved' && event.sourceId === 'player' && cues.length) showcaseContactCues++;
  } else if (after && event.type === 'HitWindowOpened' && event.sourceId === 'player' && event.shape.kind === 'sector') {
    audio.play(effects.findLast(effect => effect.type === 'ActionStarted' && effect.action === 'sword')?.stage === 3 ? 'follow' : 'slash');
  } else if (!(after && event.type === 'ActionStarted' && event.action === 'sword')) {
    for (const cue of soundsForEvent(event)) audio.play(cue);
  }
  if (event.type === 'AttackTelegraphed' && event.sourceId !== 'player') warnings.set(event.attackId,event);
  if (event.type === 'AttackEnded') warnings.delete(event.attackId);
  if (event.type === 'ActionStarted') {
    effects.push({...event, until:clock+(after ? 360 : 190)});
    const actionAt = inputTimes.get(event.action);
    if (measured && actionAt !== undefined) {
      inputToAction.push({ action:event.action, ms:performance.now()-actionAt });
      if (inputToAction.length > 90) inputToAction.shift();
      inputTimes.delete(event.action);
    }
  }
  if (event.type === 'HitResolved') {
    const position = event.targetId === 'player' ? battle.playerPosition :
      battle.enemyState.find(foe => foe.id === event.targetId)?.position;
    if (position && (event.hpDelta || event.result === 'shell')) effects.push({...event, origin:position, until:clock+280});
  }
}
function frame(now) {
  const delta = Math.max(0,now-previousFrame);
  previousFrame = now;
  if (!document.hidden) {
    clock += Math.min(delta,after ? 100 : 50);
    if (['fight','rest','transition'].includes(mode)) elapsed += delta;
    if (elapsed >= runTime && ['fight','rest','transition'].includes(mode)) finish('試煉時間到');
    if (mode === 'rest' && elapsed-restAt >= 20000) next();
    if (mode === 'fight' || mode === 'explore') {
      const move = {...stick};
      for (const key of keys) { move.x+=moveKeys[key][0]; move.y+=moveKeys[key][1]; }
      if (move.x || move.y) {
        facing = Math.abs(move.x)>=Math.abs(move.y) ? (move.x>0?'east':'west') : (move.y>0?'south':'north');
        facingVector = move;
      }
      if (mode === 'explore') moveExploration(move,delta);
      else {
        if (after) {
          battle.update({move, dodge:edges.dodge});
          if (edges.sword) battle.update({move, sword:true});
          else if (edges.windBlade) battle.update({move, windBlade:true});
        } else battle.update({move,...edges});
        edges={};
        for (const event of battle.drainEvents()) onCombat(event);
        $('dash').style.opacity = battle.hud.dodgeReady ? '' : '.6';
        $('wind').hidden = !gear.has(0);
        $('wind').disabled = !battle.hud.windBladeReady;
        if (battle.hud.phase === 'settlement') void settle();
        else if (battle.hud.phase === 'failed') finish('這次先回營地');
      }
    }
    const seconds = Math.max(0,Math.ceil((runTime-elapsed)/1000));
    const time = mode === 'explore' ? '溪畔' : Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    if ($('clock').textContent !== time) $('clock').textContent=time;
    if (adventure && document.body.dataset.adventureView !== mode) document.body.dataset.adventureView = mode;
    const stageName = mode === 'explore' ? (status.creek ? '羽晶已收入收藏' : '沿溪光找羽晶') :
      battle ? ['竹芽','竹芽與風籽','苔木守衛'][stage]+'　♥ '+Math.max(0,battle.hud.health) : '霧竹林試煉';
    const hud = status ? 'Lv.'+status.level+' · '+stageName : stageName;
    if ($('stage').textContent !== hud) $('stage').textContent=hud;
    effects = effects.filter(effect => effect.until > clock);
    const view = {
      mode, stage, battle, facing, facingVector, effects, warnings, clock, adventure: adventureView(), delta: Math.min(delta,50),
    };
    if (presenter) presenter(view);
    else (canvasPresenter ??= makeCanvasPresenter())(view);
  }
  requestAnimationFrame(frame);
}
function makeCanvasPresenter() {
  const ctx = document.querySelector('canvas').getContext('2d');
  const assets = typeof ASSETS === 'undefined' ? undefined : ASSETS;
  const atlas = assets && image(assets.atlas);
  const sprites = assets ? Object.fromEntries(['north','east','south','west'].map(d => [d,image(assets[d])])) : {};
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const backdrop = document.createElement('canvas');
  backdrop.width=width; backdrop.height=height;
  const bg=backdrop.getContext('2d');
  const gradient=bg.createRadialGradient(254,108,18,280,170,340);
  gradient.addColorStop(0,'#59764e'); gradient.addColorStop(.58,'#344f40'); gradient.addColorStop(1,'#102b2c');
  bg.fillStyle=gradient; bg.fillRect(0,0,width,height);
  for(let i=0;i<125;i++){
    const x=(i*97)%width, y=(i*43)%height;
    bg.fillStyle=i%2?'#c9d59a1c':'#132d2660';
    bg.fillRect(x,y,2+i%6,1+i%2);
  }
  for(let i=0;i<31;i++){
    const x=(i*73)%width, y=10+(i*37)%46;
    bg.strokeStyle=i%2?'#182f28':'#426449'; bg.lineWidth=3+i%4;
    bg.beginPath(); bg.moveTo(x+8,-10); bg.lineTo(x,y); bg.stroke();
  }
  function ellipse(point, rx, ry, color) {
    ctx.fillStyle=color; ctx.beginPath(); ctx.ellipse(point.x,point.y,rx,ry,0,0,Math.PI*2); ctx.fill();
  }
  function label(text,p,color) {
    ctx.font='bold 15px system-ui'; ctx.textAlign='center'; ctx.lineWidth=3; ctx.strokeStyle='#11261f';
    ctx.strokeText(text,p.x,p.y); ctx.fillStyle=color; ctx.fillText(text,p.x,p.y);
  }
  function shape(origin, facing, spec, color) {
    const angle=Math.atan2(facing.y,facing.x);
    ctx.save(); ctx.translate(origin.x,origin.y); ctx.rotate(angle);
    ctx.fillStyle=color; ctx.strokeStyle=color; ctx.beginPath();
    if(spec.kind==='sector'){
      const arc=spec.degrees*Math.PI/360;
      ctx.moveTo(0,0); ctx.arc(0,0,spec.range,-arc,arc); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillRect(0,-spec.halfWidth,spec.range,spec.halfWidth*2);
    }
    ctx.restore();
  }
  return function draw({ battle, facing, warnings, effects, mode, adventure }) {
    ctx.drawImage(backdrop,0,0);
    if(mode==='explore' && adventure?.position){
      if(!adventure.creek) ellipse(adventure.find,9,9,'#9cf3ed');
      ellipse(adventure.position,12,15,'#f5ca71');
      return;
    }
    if(!battle) return;
    for(const warning of warnings.values()){
      if(battle.now < warning.closesAt) shape(warning.origin,warning.facing,warning.shape,
        after && battle.now>=warning.opensAt ? '#ff6741bd' : '#ffab5278');
    }
    const player=battle.playerPosition;
    const actors=battle.enemyState.filter(f=>f.health>0).map(f=>({...f, kind:f.id.split(':')[0]}));
    actors.push({position:player,kind:'hero'});
    actors.sort((a,b)=>a.position.y-b.position.y);
    for(const actor of actors){
      const p=actor.position;
      if(actor.kind==='hero'){
        ellipse(p,14,5,'#0a261aaa');
        const sprite=sprites[facing];
        if(sprite?.complete && sprite.naturalWidth) ctx.drawImage(sprite,p.x-29,p.y-51,58,58);
        else ellipse({x:p.x,y:p.y-14},10,15,'#a9e0df');
        continue;
      }
      const boss=actor.kind==='mosswood-guardian';
      const vulnerable=boss && actor.phase==='recovery';
      ellipse(p,boss?27:14,boss?8:5,vulnerable?'#c1ff80':'#0a261a99');
      const frame=assets?.frames[actor.kind+'-'+(boss?'west':actor.kind==='wind-seed'?'west':'south')];
      if(frame && atlas?.complete && atlas.naturalWidth){
        const [x,y,w,h]=frame.rect;
        const factor=(boss?70:29)/frame.bodyPixels;
        ctx.drawImage(atlas,x,y,w,h,p.x-frame.anchor[0]*factor,p.y-frame.anchor[1]*factor,w*factor,h*factor);
      } else ellipse({x:p.x,y:p.y-13},boss?24:11,boss?24:12,'#dfb064');
      const maximum=combatV2Enemies[actor.kind].health;
      const bar=boss?66:28;
      ctx.fillStyle='#16291d'; ctx.fillRect(p.x-bar/2,p.y+6,bar,5);
      ctx.fillStyle='#ffd183'; ctx.fillRect(p.x-bar/2,p.y+6,bar*actor.health/maximum,4);
      if(vulnerable) label('弱點打開！',{x:p.x,y:p.y-72},'#d1ff89');
    }
    for(const shot of battle.projectileState) ellipse(shot.position,8,5,'#7be7ee');
    for(const effect of effects){
      if(effect.type==='ActionStarted'){
        const age = battle.now-effect.atMs;
        if(effect.action==='dodge') {
          if(!after || age<160) ellipse(player,19,7,'#95e6ff88');
        } else if(after && effect.action==='sword') {
          const strike=swordStages[(effect.stage??1)-1];
          if(age>=strike.windup && age<strike.windup+strike.active) {
            shape(player,effect.facing,{kind:'sector',range:strike.range,degrees:strike.degrees},'#ffdf8892');
          }
        } else if(!after || age<190) {
          shape(effect.origin,effect.facing,{kind:'sector',range:55+(effect.stage??0)*3,degrees:105},'#ffdf8892');
        }
      }else{
        if(!reducedMotion) ellipse({x:effect.origin.x,y:effect.origin.y-16},13,12,'#fff0b888');
        label(effect.result==='shell'?'護甲':String(effect.hpDelta),{x:effect.origin.x,y:effect.origin.y-30},'#ffe4a8');
      }
    }
  }
}
requestAnimationFrame(frame);
