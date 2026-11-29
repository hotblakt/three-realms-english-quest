import type { CombatEvent } from '../src/forest-v3/domain/contracts';

export const audioKey = 'three-realms:forest-alpha-audio:v1';
export const maxVoices = 7;
export const sound = {
  slash: [475, 166, .095], follow: [580, 200, .11], heavy: [170, 57, .18],
  hit: [145, 58, .085], dodge: [265, 520, .12], perfect: [510, 1046, .16],
  counter: [523, 784, .17], wind: [310, 622, .23], ultimate: [140, 880, .32],
  warn: [394, 296, .19], impact: [120, 43, .21], defeat: [355, 620, .19],
  treasure: [523, 880, .29], recruit: [392, 784, .32], reward: [659, 987, .28],
} as const;
export type Sound = keyof typeof sound;
type Mode = 'forest' | 'combat' | 'guardian';
export type Preferences = { music: number; sfx: number; mute: boolean };
const defaults: Preferences = { music: .38, sfx: .62, mute: false };
const volume = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;

export function audioPreferences(value: unknown): Preferences {
  const data = value && typeof value === 'object' ? value as Partial<Preferences> : {};
  return { music: volume(data.music, defaults.music), sfx: volume(data.sfx, defaults.sfx), mute: data.mute === true };
}

export function soundsForEvent(event: CombatEvent): Sound[] {
  switch (event.type) {
    case 'ActionStarted':
      if (event.action === 'sword') return [event.stage === 3 ? 'heavy' : event.stage === 2 ? 'follow' : 'slash'];
      return [event.action === 'windBlade' ? 'wind' : event.action];
    case 'AttackTelegraphed': return ['warn'];
    case 'HitWindowOpened': return event.sourceId.startsWith('mosswood-guardian') ? ['impact'] : [];
    case 'HitResolved': return event.hpDelta < 0 ? [event.hpDelta < -1 ? 'heavy' : 'hit'] : [];
    case 'PerfectDodge': return ['perfect'];
    case 'CounterLanded': return ['counter'];
    case 'RewardCommitted': return ['reward'];
    default: return [];
  }
}

export class ForestAudio {
  preferences: Preferences;
  private context?: AudioContext;
  private music?: GainNode;
  private sfx?: GainNode;
  private master?: GainNode;
  private voices = new Set<OscillatorNode>();
  private score?: number;
  private ambience?: AudioBufferSourceNode;
  private airBuffer?: AudioBuffer;
  private step = 0;
  private ducked = false;
  private blocked = false;
  private disposed = false;
  private mode: Mode = 'forest';
  private readonly last = new Map<Sound, number>();

  private readonly preferenceKey: string;

  constructor(preferenceKey = audioKey) {
    this.preferenceKey = preferenceKey;
    try { this.preferences = audioPreferences(JSON.parse(localStorage.getItem(this.preferenceKey) ?? 'null')); }
    catch { this.preferences = { ...defaults }; }
  }

  async unlock() {
    if (this.disposed || this.blocked || document.hidden) return;
    try {
      if (!this.context) {
        const Constructor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Constructor) return;
        const context = new Constructor();
        const master = context.createGain();
        this.context = context;
        this.master = master;
        this.music = context.createGain();
        this.sfx = context.createGain();
        this.music.connect(master);
        this.sfx.connect(master);
        master.connect(context.destination);
        this.mix();
      }
      if (this.context.state !== 'running') await this.context.resume();
      this.startScore();
    } catch { /* Browser gestures can retry; gameplay proceeds silently. */ }
  }

  set(partial: Partial<Preferences>) {
    this.preferences = audioPreferences({ ...this.preferences, ...partial });
    try { localStorage.setItem(this.preferenceKey, JSON.stringify(this.preferences)); } catch { /* Session preference remains. */ }
    this.mix();
  }

  setSpeech(active: boolean) {
    this.ducked = active;
    this.mix();
  }

  setMode(mode: Mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.step = 0;
  }

  private mix() {
    const context = this.context;
    if (!context) return;
    const now = context.currentTime;
    this.master!.gain.setTargetAtTime(this.preferences.mute ? 0 : .54, now, .025);
    this.music!.gain.setTargetAtTime(this.preferences.music * (this.ducked ? .08 : 1), now, .045);
    this.sfx!.gain.setTargetAtTime(this.preferences.sfx * (this.ducked ? .10 : 1), now, .03);
  }

  play(name: Sound) {
    const context = this.context;
    if (!context || this.ducked || this.blocked || this.preferences.mute) return;
    const now = context.currentTime;
    if (now - (this.last.get(name) ?? -10) < .055) return;
    this.last.set(name, now);
    const [from, to, duration] = sound[name];
    this.tone(this.sfx!, from, to, duration, .19, name === 'hit' || name === 'heavy' ? 'triangle' : 'sine');
  }

  private tone(bus: GainNode, from: number, to: number, seconds: number, amplitude: number, type: OscillatorType) {
    const context = this.context;
    if (context?.state !== 'running' || this.voices.size >= maxVoices) return;
    const now = context.currentTime;
    const voice = context.createOscillator();
    const envelope = context.createGain();
    voice.type = type;
    voice.frequency.setValueAtTime(from, now);
    voice.frequency.exponentialRampToValueAtTime(to, now + seconds);
    envelope.gain.setValueAtTime(.0001, now);
    envelope.gain.exponentialRampToValueAtTime(amplitude, now + Math.min(.025, seconds / 3));
    envelope.gain.exponentialRampToValueAtTime(.0001, now + seconds);
    voice.connect(envelope);
    envelope.connect(bus);
    voice.onended = () => { voice.disconnect(); envelope.disconnect(); this.voices.delete(voice); };
    this.voices.add(voice);
    voice.start(now);
    voice.stop(now + seconds + .01);
  }

  private startScore() {
    if (this.score !== undefined || this.disposed || this.blocked || this.context?.state !== 'running') return;
    this.startAir();
    this.score = window.setInterval(() => {
      if (this.ducked || this.blocked || this.preferences.mute) return;
      const notes = this.mode === 'forest' ? [220, 329.63, 293.66, 440, 246.94, 329.63, 293.66, 0]
        : this.mode === 'combat' ? [220, 0, 261.63, 329.63, 220, 293.66, 261.63, 0]
          : [146.83, 220, 0, 293.66, 146.83, 174.61, 220, 0];
      const index = this.step++ % notes.length;
      const note = notes[index];
      if (note) this.tone(this.music!, note, note, this.mode === 'forest' ? .72 : .27, .13, 'sine');
      if (index % 4 === 0) {
        this.tone(this.music!, notes[0] / 2, notes[0] / 2, 1.25, .08, 'triangle');
        if (this.mode === 'forest') this.tone(this.music!, 660, 420, .88, .023, 'sine');
      }
    }, 360);
  }

  private startAir() {
    const context = this.context!;
    if (this.ambience) return;
    if (!this.airBuffer) {
      const length = context.sampleRate * 2;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const samples = buffer.getChannelData(0);
      let seed = 941;
      let low = 0;
      for (let i = 0; i < length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        low += (((seed / 4294967296) * 2 - 1) - low) * .055;
        samples[i] = low * .045 * Math.sin(Math.PI * i / length) ** 2;
      }
      this.airBuffer = buffer;
    }
    const air = context.createBufferSource();
    air.buffer = this.airBuffer;
    air.loop = true;
    air.connect(this.music!);
    air.onended = () => air.disconnect();
    air.start();
    this.ambience = air;
  }

  suspend() {
    this.blocked = true;
    window.clearInterval(this.score);
    this.score = undefined;
    this.ambience?.stop();
    this.ambience = undefined;
    for (const voice of this.voices) { try { voice.stop(); } catch { /* Already scheduled. */ } }
    this.voices.clear();
    void this.context?.suspend().catch(() => {});
  }

  resume() { this.blocked = false; if (this.context) void this.unlock(); }

  destroy() {
    this.disposed = true;
    this.suspend();
    void this.context?.close().catch(() => {});
  }
}
