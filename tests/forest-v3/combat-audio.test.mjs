import test from 'node:test';
import assert from 'node:assert/strict';
import { ForestAudio, audioKey, audioPreferences, maxVoices, sound, soundsForEvent } from '../../forest-v3-preview/audio.ts';

test('audio preferences are bounded and malformed values fall back separately', () => {
  assert.deepEqual(audioPreferences({music:-2,sfx:6,mute:true}), {music:0,sfx:1,mute:true});
  assert.deepEqual(audioPreferences({music:'loud',sfx:Infinity,mute:1}), audioPreferences(null));
});

test('confirmed events choose distinct sounds and zero-damage contact remains silent', () => {
  assert.deepEqual([1,2,3].map(stage=>soundsForEvent({type:'ActionStarted',action:'sword',stage})[0]),
    ['slash','follow','heavy']);
  for(const [type, expected] of [['PerfectDodge','perfect'],['CounterLanded','counter'],
    ['AttackTelegraphed','warn'],['RewardCommitted','reward']]) assert.deepEqual(soundsForEvent({type}),[expected]);
  assert.deepEqual(soundsForEvent({type:'HitResolved',hpDelta:0}),[]);
  assert.deepEqual(soundsForEvent({type:'ActionStarted',action:'ultimate'}),['ultimate']);
  assert.ok(maxVoices*.19*.54+.045*.54<1,'summed envelope amplitude has headroom');
  assert.equal(new Set(Object.values(sound).map(i=>i.join(':'))).size,Object.keys(sound).length);
});

test('gesture, mixing, throttling, speech ducking, suspension, cleanup and stored settings', async t => {
  const previous = Object.getOwnPropertyDescriptors(globalThis);
  const storage = new Map();
  const param = () => ({
    setTargetAtTime(value) { this.target=value; },
    setValueAtTime() {}, exponentialRampToValueAtTime() {},
  });
  let context;
  let timers = 0;
  let stopped = 0;
  class FakeContext {
    state='suspended'; currentTime=0; sampleRate=4; destination={};
    constructor(){context=this;}
    createGain(){return {gain:param(),connect(){},disconnect(){}};}
    createBuffer(_,length){ return {getChannelData:()=>new Float32Array(length)}; }
    createBufferSource(){
      return {connect(){},disconnect(){},start(){},stop(at){if(at===undefined){stopped++;this.onended?.();}}};
    }
    createOscillator(){return {...this.createBufferSource(),frequency:param()};}
    async resume(){this.state='running';}
    async suspend(){this.state='suspended';}
    async close(){this.state='closed';}
  }
  const fake={
    window:{AudioContext:FakeContext,setInterval(){return ++timers;},clearInterval(){timers--;}},
    document:{hidden:false},
    localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)},
  };
  for (const [key,value] of Object.entries(fake)) Object.defineProperty(globalThis,key,{value,configurable:true});
  t.after(()=>{
    for(const key of Object.keys(fake)) {
      if(previous[key]) Object.defineProperty(globalThis,key,previous[key]); else delete globalThis[key];
    }
  });
  const audio=new ForestAudio();
  audio.resume();
  assert.equal(context,undefined,'no audio context before first gesture');
  await audio.unlock();
  await audio.unlock();
  assert.equal(timers,1);
  audio.set({music:.25,sfx:.4});
  assert.equal(JSON.parse(storage.get(audioKey)).sfx,.4);
  assert.equal(new ForestAudio().preferences.music,.25);
  audio.play('slash');
  audio.play('slash');
  assert.equal(audio.voices.size,1);
  audio.setSpeech(true);
  audio.play('warn');
  assert.equal(audio.voices.size,1);
  assert.ok(Math.abs(audio.sfx.gain.target-.04)<1e-10);
  audio.setSpeech(false);
  for(const cue of Object.keys(sound)) audio.play(cue);
  assert.equal(audio.voices.size,maxVoices);
  audio.suspend();
  assert.equal(context.state,'suspended');
  assert.equal(audio.voices.size,0);
  assert.equal(timers,0);
  assert.equal(stopped,maxVoices+1);
  audio.resume();
  await Promise.resolve();
  assert.equal(context.state,'running');
  audio.destroy();
  assert.equal(context.state,'closed');
  assert.equal(timers,0);
});
