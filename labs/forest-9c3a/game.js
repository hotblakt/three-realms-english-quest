import {createRun, LIMIT, updateRun} from './run.js';
import {makeView} from './view.js';

const prompts = [
  {word: 'the', line: 'Find the light.'},
  {word: 'they', line: 'They are here.'},
  {word: 'did', line: 'Did you see it?'},
  {word: 'was', line: 'It was here.'},
];
const $ = id => document.getElementById(id);
const view = makeView(document.querySelector('canvas'));
const controls = $('controls');
const keys = new Set();
const directions = {
  a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1],
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};
let pointer, stick = [0, 0], input = {x: 0, y: 0, sword: false, dash: false}, swordUntil = 0;
let run = createRun(), attempts = 0, active = false, best = 0;
let previous, noticeUntil = 0, audio;
let phrase = prompts[0];
let muted = false;
const cue = {
  warn: [286, 184, .09, .034], dash: [400, 164, .12, .06], slash: [320, 140, .11, .05],
  hit: [150, 72, .12, .10], block: [700, 280, .11, .075], dodge: [440, 880, .18, .08],
  clear: [300, 580, .18, .09], wave: [350, 460, .18, .05], hurt: [110, 51, .20, .10],
  rescued: [392, 784, .30, .10], impact: [90, 48, .15, .07],
};
const probe = new URLSearchParams(location.search).has('measure');
const log = [];
if (probe) window.sliceProbe = () => ({attempts, active, best, run: structuredClone(run), log: [...log]});

function sound(type, charged = false) {
  if (muted || audio?.state !== 'running' || !cue[type]) return;
  const [start, end, duration, volume] = cue[type];
  const now = audio.currentTime;
  const tone = audio.createOscillator();
  const gain = audio.createGain();
  tone.type = type === 'hurt' || type === 'hit' ? 'triangle' : 'sine';
  tone.frequency.setValueAtTime(start * (charged ? 1.45 : 1), now);
  tone.frequency.exponentialRampToValueAtTime(end, now + duration);
  gain.gain.setValueAtTime(.001, now);
  gain.gain.linearRampToValueAtTime(volume, now + .01);
  gain.gain.exponentialRampToValueAtTime(.001, now + duration);
  tone.connect(gain).connect(audio.destination);
  tone.start();
  tone.stop(now + duration);
}

function unlock() {
  const Audio = window.AudioContext ?? window.webkitAudioContext;
  if (!muted && Audio) {
    audio ??= new Audio();
    void audio.resume().catch(() => {});
  }
}

function notice(text, duration = 1.45) {
  $('notice').textContent = text;
  noticeUntil = run.elapsed + duration;
}

function play() {
  window.speechSynthesis?.cancel();
  unlock();
  run = createRun(attempts++ % 2 === 1);
  log.length = 0;
  active = true;
  resetInput();
  view.reset();
  $('card').hidden = true;
  $('phrase').hidden = true;
  controls.hidden = false;
  notice('竹芽來了！', .85);
  $('clock').textContent = LIMIT;
  $('goal').textContent = '迎戰竹芽';
}

function finish() {
  active = false;
  resetInput();
  controls.hidden = true;
  const won = run.status === 'rescued';
  const record = run.score > best;
  best = Math.max(best, run.score);
  $('notice').textContent = '';
  $('heading').textContent = won ? '風靈救回來了！' : run.status === 'timeout' ? '時間到了' : '這次先回營地';
  $('description').textContent = `得分 ${run.score} · 最高 ${best}` +
    (record ? ' · 新紀錄！' : '') + ` · 閃避反擊機會 ${run.counters}`;
  $('play').textContent = '再玩一局';
  $('english').hidden = !won;
  $('card').hidden = false;
  if (won) sound('rescued');
}

$('audio').onclick = () => {
  muted = !muted;
  $('audio').setAttribute('aria-pressed', String(!muted));
  unlock();
};
$('play').onclick = play;
$('english').onclick = () => {
  phrase = prompts[(attempts - 1) % prompts.length];
  $('line').textContent = phrase.line;
  $('speech-status').textContent = `可以自己唸一句，或唸 ${phrase.word}。`;
  $('phrase').hidden = false;
  $('listen').focus();
};
$('close').onclick = () => {
  window.speechSynthesis?.cancel();
  $('phrase').hidden = true;
  $('english').focus();
};
$('listen').onclick = () => {
  const synth = window.speechSynthesis;
  const voice = synth?.getVoices().find(candidate => candidate.localService && candidate.lang.startsWith('en'));
  if (!voice || !window.SpeechSynthesisUtterance) {
    $('speech-status').textContent = `裝置沒有離線語音。你可以自己唸 ${phrase.word}。`;
    return;
  }
  synth.cancel();
  const line = new SpeechSynthesisUtterance(phrase.line);
  line.voice = voice;
  line.rate = .82;
  synth.speak(line);
};

function pointStick(event) {
  const rect = $('stick').getBoundingClientRect();
  const x = (event.clientX - rect.x - rect.width / 2) / (rect.width / 2);
  const y = (event.clientY - rect.y - rect.height / 2) / (rect.height / 2);
  const length = Math.hypot(x, y);
  stick = length > .16 ? [x / length, y / length] : [0, 0];
  $('stick').firstElementChild.style.transform = `translate(${stick[0] * 22}px, ${stick[1] * 22}px)`;
}
function releaseStick() {
  const previousPointer = pointer;
  pointer = undefined;
  if (previousPointer !== undefined && $('stick').hasPointerCapture(previousPointer)) {
    $('stick').releasePointerCapture(previousPointer);
  }
  stick = [0, 0];
  $('stick').firstElementChild.style.transform = '';
}
$('stick').onpointerdown = event => {
  if (!active || pointer !== undefined) return;
  pointer = event.pointerId;
  $('stick').setPointerCapture(pointer);
  pointStick(event);
};
$('stick').onpointermove = event => { if (event.pointerId === pointer) pointStick(event); };
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  $('stick').addEventListener(type, event => { if (event.pointerId === pointer) releaseStick(); });
}
function resetInput() {
  releaseStick();
  keys.clear();
  input = {x: 0, y: 0, sword: false, dash: false};
  swordUntil = 0;
}
function action(name) {
  if (!active) return;
  input[name] = true;
  if (name === 'sword') swordUntil = run.elapsed + .32;
}
for (const name of ['sword', 'dash']) {
  $(name).onpointerdown = event => { event.preventDefault(); action(name); };
  $(name).onclick = event => { if (event.detail === 0) action(name); };
}
addEventListener('keydown', event => {
  if (!active || event.altKey || event.ctrlKey || event.metaKey) return;
  if (Object.hasOwn(directions, event.key)) {
    event.preventDefault();
    keys.add(event.key);
  }
  if (!event.repeat && event.key === 'j') action('sword');
  if (!event.repeat && event.key === 'k') action('dash');
});
addEventListener('keyup', event => keys.delete(event.key));
addEventListener('blur', resetInput);
function suspend() {
  resetInput();
  previous = undefined;
  window.speechSynthesis?.cancel();
  void audio?.suspend().catch(() => {});
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspend();
  else if (active) unlock();
});
addEventListener('pagehide', suspend);
addEventListener('pageshow', () => { if (active) unlock(); });

function frame(now) {
  const elapsed = Math.max(0, (now - (previous ?? now)) / 1000);
  const dt = Math.min(.05, elapsed);
  previous = now;
  if (!document.hidden && active) {
    [input.x, input.y] = stick;
    for (const key of keys) {
      input.x += directions[key][0];
      input.y += directions[key][1];
    }
    if (run.elapsed > swordUntil) input.sword = false;
    updateRun(run, dt, input, elapsed);
    input.dash = false;
    if (run.elapsed >= noticeUntil) $('notice').textContent = '';
    for (const event of run.events) {
      sound(event.type, event.charged);
      if (probe) log.push({at: +run.elapsed.toFixed(3), ...event});
      if (event.type === 'dodge') notice('閃過了！接一刀');
      if (event.type === 'block') notice('等守衛露出核心');
      if (event.type === 'hurt') notice('退一步，留意紅圈');
      if (event.type === 'wave') {
        $('goal').textContent = run.wave === 2 ? '竹芽 ＋ 風籽' : '擊破守衛，救出風靈';
        notice(run.wave === 2 ? '找風籽，或先清竹芽？' : '等守衛出招，再打核心');
      }
    }
    view.add(run.events);
    const heartText = '♥ '.repeat(run.hp) + '♡ '.repeat(3 - run.hp);
    if ($('hearts').textContent !== heartText) $('hearts').textContent = heartText;
    const seconds = String(Math.ceil(LIMIT - run.elapsed));
    if ($('clock').textContent !== seconds) $('clock').textContent = seconds;
    $('sword').classList.toggle('charged', run.player.charge > 0);
    $('dash').classList.toggle('cooling', run.player.dashCooldown > 0);
    if (run.status !== 'active') finish();
  }
  if (!document.hidden) view.draw(run);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
