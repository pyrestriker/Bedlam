export type SoundId =
  | 'beep'
  | 'pulse'
  | 'chirp'
  | 'birds'
  | 'siren'
  | 'klaxon'
  | 'bell'
  | 'chime'
  | 'marimba'
  | 'buzzer'
  | 'foghorn'
  | 'trainWhistle'
  | 'seagulls'
  | 'airhorn'
  | 'jackhammer'
  | 'smokeAlarm'
  | 'drumAndBass'
  | 'oldTelephone'
  | 'sonar'
  | 'musicBox'
  | 'tripleBeep'
  | 'cuckoo'
  | 'carHorn'
  | 'crash'
  | 'boing'
  | 'slideWhistle'
  | 'anvil'
  | 'sadTrombone'
  | 'deathWhistle';

export type SoundGroup = 'classic' | 'rude' | 'more' | 'cartoon';

/** How the sound changes while one alarm is ringing. */
export type RingMode = 'same' | 'cycle' | 'shuffle';

export interface SoundDef {
  id: SoundId;
  name: string;
  hint: string;
  /** Missing means "classic". */
  group?: SoundGroup;
  /** A recorded file to play on repeat instead of the pattern. */
  file?: string;
  /** Loudness multiplier for the generated pattern. Missing means 1. */
  level?: number;
  /** Seconds of one full pattern, or of the recording. */
  loop: number;
  /** Used when the recording cannot be loaded. */
  schedule: (ctx: AudioContext, out: AudioNode, at: number) => void;
}

interface ToneOptions {
  type?: OscillatorType;
  freq: number;
  to?: number;
  at: number;
  dur: number;
  gain?: number;
  attack?: number;
}

function tone(ctx: AudioContext, out: AudioNode, options: ToneOptions): void {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  const at = options.at;
  const dur = Math.max(0.03, options.dur);
  const peak = Math.max(0.0004, options.gain ?? 0.15);
  const attack = Math.min(options.attack ?? 0.006, dur * 0.5);

  osc.type = options.type ?? 'sine';
  osc.frequency.setValueAtTime(Math.max(1, options.freq), at);
  if (options.to !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, options.to), at + dur);
  }

  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(peak, at + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur);

  osc.connect(env);
  env.connect(out);
  osc.start(at);
  osc.stop(at + dur + 0.05);
  osc.onended = () => {
    try {
      osc.disconnect();
      env.disconnect();
    } catch {
      /* already gone */
    }
  };
}

const noiseCache = new WeakMap<AudioContext, AudioBuffer>();

/** Two seconds of white noise, made once for each audio context. */
function noiseBuffer(ctx: AudioContext): AudioBuffer {
  const cached = noiseCache.get(ctx);
  if (cached) return cached;
  const length = Math.floor(ctx.sampleRate * 2);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  noiseCache.set(ctx, buffer);
  return buffer;
}

/** A shaped burst of filtered noise, for wind, breath and hits. */
function noise(
  ctx: AudioContext,
  out: AudioNode,
  at: number,
  dur: number,
  gain: number,
  freq: number,
  type: BiquadFilterType = 'bandpass',
  q = 1,
): void {
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(0.03, dur));
  source.connect(filter);
  filter.connect(env);
  env.connect(out);
  source.start(at);
  source.stop(at + dur + 0.03);
  source.onended = () => {
    try {
      source.disconnect();
      filter.disconnect();
      env.disconnect();
    } catch {
      /* already gone */
    }
  };
}

/** A tone that holds its level, then stops. For horns and buzzers. */
function hold(
  ctx: AudioContext,
  out: AudioNode,
  opts: {
    type: OscillatorType;
    freq: number;
    at: number;
    dur: number;
    gain: number;
    attack?: number;
    release?: number;
    to?: number;
    /** Runs when the tone has ended, after its own nodes are gone. */
    onEnd?: () => void;
  },
): void {
  const { type, freq, at, dur, gain, attack = 0.02, release = 0.09, to, onEnd } = opts;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (to !== undefined) osc.frequency.linearRampToValueAtTime(to, at + dur);
  const peak = Math.max(0.0002, gain);
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(peak, at + attack);
  env.gain.setValueAtTime(peak, at + Math.max(attack + 0.01, dur - release));
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(env);
  env.connect(out);
  osc.start(at);
  osc.stop(at + dur + 0.02);
  osc.onended = () => {
    try {
      osc.disconnect();
      env.disconnect();
    } catch {
      /* already gone */
    }
    onEnd?.();
  };
}

function kick(ctx: AudioContext, out: AudioNode, at: number): void {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, at);
  osc.frequency.exponentialRampToValueAtTime(45, at + 0.14);
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(0.3, at + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, at + 0.28);
  osc.connect(env);
  env.connect(out);
  osc.start(at);
  osc.stop(at + 0.3);
  osc.onended = () => {
    try {
      osc.disconnect();
      env.disconnect();
    } catch {
      /* already gone */
    }
  };
}

function buzz(ctx: AudioContext, out: AudioNode, at: number, length: number): void {
  const oscA = ctx.createOscillator();
  const oscB = ctx.createOscillator();
  const amp = ctx.createGain();
  const tremolo = ctx.createGain();
  const lfo = ctx.createOscillator();
  const lfoAmount = ctx.createGain();

  oscA.type = 'square';
  oscB.type = 'square';
  oscA.frequency.setValueAtTime(124, at);
  oscB.frequency.setValueAtTime(131, at);

  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(0.055, at + 0.02);
  amp.gain.setValueAtTime(0.055, at + length * 0.86);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length);

  tremolo.gain.value = 0.55;
  lfo.type = 'square';
  lfo.frequency.value = 24;
  lfoAmount.gain.value = 0.45;
  lfo.connect(lfoAmount);
  lfoAmount.connect(tremolo.gain);

  oscA.connect(tremolo);
  oscB.connect(tremolo);
  tremolo.connect(amp);
  amp.connect(out);

  oscA.start(at);
  oscB.start(at);
  lfo.start(at);
  oscA.stop(at + length + 0.05);
  oscB.stop(at + length + 0.05);
  lfo.stop(at + length + 0.05);

  oscA.onended = () => {
    try {
      oscA.disconnect();
      oscB.disconnect();
      lfo.disconnect();
      lfoAmount.disconnect();
      tremolo.disconnect();
      amp.disconnect();
    } catch {
      /* already gone */
    }
  };
}

export const SOUND_LIST: SoundDef[] = [
  {
    id: 'beep',
    level: 6.45,
    name: 'Digital beep',
    hint: 'Two-tone electric beep',
    loop: 1.35,
    schedule: (ctx, out, at) => {
      for (const offset of [0, 0.18, 0.62, 0.8]) {
        tone(ctx, out, { type: 'square', freq: 1046.5, at: at + offset, dur: 0.11, gain: 0.12 });
      }
    },
  },
  {
    id: 'pulse',
    level: 3.18,
    name: 'Soft pulse',
    hint: 'Gentle repeating blips',
    loop: 1.9,
    schedule: (ctx, out, at) => {
      for (const offset of [0, 0.3, 0.6, 0.9]) {
        hold(ctx, out, {
          type: 'sine',
          freq: 660,
          at: at + offset,
          dur: 0.18,
          gain: 0.24,
          attack: 0.01,
        });
      }
    },
  },
  {
    id: 'chirp',
    level: 4.78,
    name: 'Chirp',
    hint: 'Quick electronic chirps',
    loop: 1.45,
    schedule: (ctx, out, at) => {
      const calls: Array<[number, number, number, number]> = [
        [0, 1800, 2600, 0.15],
        [0.18, 2200, 3200, 0.15],
        [0.42, 1900, 2700, 0.15],
        [0.6, 2300, 3300, 0.14],
        [0.84, 1800, 2600, 0.15],
        [1.02, 2200, 3200, 0.14],
      ];
      for (const [offset, from, to, dur] of calls) {
        tone(ctx, out, {
          freq: from,
          to,
          at: at + offset,
          dur,
          gain: 0.16,
          attack: 0.004,
        });
      }
    },
  },
  {
    id: 'birds',
    level: 4.2,
    name: 'Birdsong',
    hint: 'Morning bird calls',
    loop: 2,
    schedule: (ctx, out, at) => {
      // Quick rising sweeps, like a real bird chirp, not flat beeps.
      const chirp = (start: number, from: number, to: number, dur = 0.09, gain = 0.2) => {
        tone(ctx, out, { type: 'sine', freq: from, to, at: start, dur, gain, attack: 0.004 });
        tone(ctx, out, {
          type: 'triangle',
          freq: from * 2,
          to: to * 2,
          at: start,
          dur: dur * 0.7,
          gain: gain * 0.3,
          attack: 0.003,
        });
      };
      chirp(at, 2200, 3400, 0.1);
      chirp(at + 0.11, 2600, 3900, 0.09, 0.18);
      chirp(at + 0.2, 2400, 3600, 0.1, 0.16);
      chirp(at + 0.4, 2000, 3200, 0.11);
      chirp(at + 0.52, 2500, 3700, 0.09, 0.17);
      chirp(at + 0.62, 2300, 3500, 0.1, 0.15);
      chirp(at + 0.85, 2200, 3400, 0.1);
      chirp(at + 0.97, 2700, 4000, 0.08, 0.16);
      chirp(at + 1.1, 2400, 3600, 0.1, 0.15);
      chirp(at + 1.3, 2100, 3300, 0.11);
      chirp(at + 1.43, 2600, 3800, 0.09, 0.17);
      chirp(at + 1.55, 2300, 3500, 0.1, 0.15);
      chirp(at + 1.75, 2500, 3700, 0.1, 0.16);
      chirp(at + 1.87, 2200, 3400, 0.09, 0.15);
    },
  },
  {
    id: 'siren',
    level: 4.2,
    name: 'Siren',
    hint: 'Rising and falling wail',
    group: 'rude',
    loop: 2.6,
    schedule: (ctx, out, at) => {
      // Long sweeps that overlap, so the wail never stops.
      for (let i = 0; i < 3; i++) {
        const up = i % 2 === 0;
        tone(ctx, out, {
          type: 'triangle',
          freq: up ? 480 : 900,
          to: up ? 900 : 480,
          at: at + i * 0.7,
          dur: 1.2,
          gain: 0.24,
          attack: 0.15,
        });
      }
    },
  },
  {
    id: 'klaxon',
    level: 5.6,
    name: 'Klaxon',
    hint: 'Two-tone horn',
    group: 'rude',
    loop: 1.5,
    schedule: (ctx, out, at) => {
      for (let i = 0; i < 4; i++) {
        hold(ctx, out, {
          type: 'sawtooth',
          freq: i % 2 === 0 ? 523.25 : 415.3,
          at: at + i * 0.24,
          dur: 0.22,
          gain: 0.14,
          attack: 0.012,
          release: 0.05,
        });
      }
    },
  },
  {
    id: 'bell',
    level: 2.94,
    name: 'Ringing bell',
    hint: 'Metallic bell strikes',
    loop: 2,
    schedule: (ctx, out, at) => {
      for (const offset of [0, 0.85]) {
        const t = at + offset;
        tone(ctx, out, { freq: 880, at: t, dur: 1.5, gain: 0.18, attack: 0.003 });
        tone(ctx, out, { freq: 2428, at: t, dur: 0.8, gain: 0.055, attack: 0.003 });
        tone(ctx, out, { freq: 3520, at: t, dur: 0.45, gain: 0.03, attack: 0.003 });
      }
    },
  },
  {
    id: 'chime',
    level: 6,
    name: 'Chime',
    hint: 'Slow tuned chimes',
    loop: 2.6,
    schedule: (ctx, out, at) => {
      const notes = [1046.5, 1318.51, 1567.98, 2093];
      notes.forEach((freq, index) => {
        tone(ctx, out, {
          type: 'triangle',
          freq,
          at: at + index * 0.34,
          dur: 1.1,
          gain: 0.12,
          attack: 0.01,
        });
      });
    },
  },
  {
    id: 'marimba',
    level: 5.2,
    name: 'Marimba',
    hint: 'Warm wooden notes',
    loop: 2.15,
    schedule: (ctx, out, at) => {
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99];
      notes.forEach((freq, index) => {
        const t = at + index * 0.24;
        tone(ctx, out, { freq, at: t, dur: 0.5, gain: 0.16, attack: 0.004 });
        tone(ctx, out, { freq: freq * 4.01, at: t, dur: 0.09, gain: 0.03, attack: 0.003 });
      });
    },
  },
  {
    id: 'buzzer',
    level: 8,
    name: 'Buzzer',
    hint: 'Harsh, hard to ignore',
    group: 'rude',
    loop: 1.35,
    schedule: (ctx, out, at) => {
      buzz(ctx, out, at, 0.85);
    },
  },
  {
    id: 'foghorn',
    level: 0.9,
    name: 'Foghorn',
    hint: 'Deep ship horn',
    group: 'rude',
    file: '/sounds/foghorn.mp3',
    loop: 4.802,
    schedule: (ctx, out, at) => {
      const blast = (start: number, length: number, base: number) => {
        tone(ctx, out, { type: 'sawtooth', freq: base, at: start, dur: length, gain: 0.16, attack: 0.12 });
        tone(ctx, out, { type: 'sawtooth', freq: base * 1.5, at: start, dur: length, gain: 0.1, attack: 0.12 });
        tone(ctx, out, { type: 'sawtooth', freq: base * 0.5, at: start, dur: length, gain: 0.12, attack: 0.12 });
        noise(ctx, out, start, length, 0.03, 320, 'lowpass', 0.7);
      };
      blast(at, 1.5, 98);
      blast(at + 2.1, 1.1, 92);
    },
  },
  {
    id: 'trainWhistle',
    level: 0.87,
    name: 'Train whistle',
    hint: 'Steam whistle blast',
    group: 'rude',
    file: '/sounds/train-whistle.mp3',
    loop: 4.2,
    schedule: (ctx, out, at) => {
      const chord = [311, 370, 466, 622];
      const blast = (start: number, length: number) => {
        chord.forEach((freq) => {
          tone(ctx, out, { type: 'sawtooth', freq, at: start, dur: length, gain: 0.055, attack: 0.05 });
        });
        noise(ctx, out, start, length, 0.02, 1800, 'bandpass', 1.2);
      };
      blast(at, 0.85);
      blast(at + 1.25, 0.6);
      blast(at + 2.2, 0.9);
    },
  },
  {
    id: 'seagulls',
    level: 0.9,
    name: 'Seagulls',
    hint: 'Loud squawking gulls',
    group: 'rude',
    file: '/sounds/seagulls.mp3',
    loop: 3.848,
    schedule: (ctx, out, at) => {
      const squawk = (start: number, from: number, to: number) => {
        tone(ctx, out, { type: 'sawtooth', freq: from, to, at: start, dur: 0.22, gain: 0.09, attack: 0.01 });
        tone(ctx, out, { type: 'square', freq: from * 1.02, to: to * 1.02, at: start, dur: 0.2, gain: 0.04, attack: 0.01 });
        noise(ctx, out, start, 0.18, 0.05, 2200, 'bandpass', 2);
      };
      squawk(at, 1500, 900);
      squawk(at + 0.35, 1700, 1000);
      squawk(at + 1.4, 1400, 820);
      squawk(at + 2.3, 1600, 950);
    },
  },
  {
    id: 'airhorn',
    level: 0.93,
    name: 'Air horn',
    hint: 'Stadium horn, two blasts',
    group: 'rude',
    loop: 2.8,
    schedule: (ctx, out, at) => {
      const blast = (start: number, length: number) => {
        // One filtered bus keeps the saw stack from spiking.
        const bus = ctx.createGain();
        bus.gain.value = 1;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1500;
        filter.Q.value = 0.7;
        bus.connect(filter);
        filter.connect(out);
        // A stack of detuned saws gives the rough horn body.
        [233, 277, 311, 370].forEach((freq, index) => {
          hold(ctx, bus, {
            type: 'sawtooth',
            freq: freq * (1 + (index - 1.5) * 0.004),
            to: freq * 0.99,
            at: start,
            dur: length,
            gain: 0.2,
            attack: 0.03,
            release: 0.12,
          });
        });
        // Sub tone for weight. It runs a little past the blast, so it ends
        // last and frees the bus after every other node has stopped.
        hold(ctx, bus, {
          type: 'sine',
          freq: 116.5,
          at: start,
          dur: length + 0.06,
          gain: 0.16,
          attack: 0.04,
          release: 0.12,
          onEnd: () => {
            try {
              bus.disconnect();
              filter.disconnect();
            } catch {
              /* already gone */
            }
          },
        });
        // A short breath of air on the attack.
        noise(ctx, bus, start, length, 0.04, 1400, 'bandpass', 0.8);
      };
      blast(at, 0.7);
      blast(at + 1.1, 1.0);
    },
  },
  {
    id: 'jackhammer',
    level: 0.88,
    name: 'Jackhammer',
    hint: 'Road drill',
    group: 'rude',
    file: '/sounds/jackhammer.mp3',
    loop: 2.96,
    schedule: (ctx, out, at) => {
      for (let i = 0; i < 9; i++) {
        const t = at + i * 0.13;
        noise(ctx, out, t, 0.08, 0.16, 700, 'lowpass', 0.8);
        tone(ctx, out, { type: 'square', freq: 70, at: t, dur: 0.07, gain: 0.08 });
      }
    },
  },
  {
    id: 'smokeAlarm',
    level: 2.57,
    name: 'Smoke alarm',
    hint: 'Piercing high beeps',
    group: 'rude',
    loop: 3.4,
    schedule: (ctx, out, at) => {
      // Longer, held beeps, the way a real smoke alarm sounds.
      for (let i = 0; i < 3; i++) {
        hold(ctx, out, {
          type: 'square',
          freq: 3150,
          at: at + i * 0.45,
          dur: 0.34,
          gain: 0.15,
          attack: 0.004,
          release: 0.05,
        });
      }
      for (let i = 0; i < 3; i++) {
        hold(ctx, out, {
          type: 'square',
          freq: 3150,
          at: at + 1.7 + i * 0.45,
          dur: 0.34,
          gain: 0.15,
          attack: 0.004,
          release: 0.05,
        });
      }
    },
  },
  {
    id: 'drumAndBass',
    level: 1.9,
    name: 'Drum & bass',
    hint: 'Fast dance beat with bass',
    group: 'rude',
    loop: 2.7586,
    schedule: (ctx, out, at) => {
      const beat = 60 / 174;
      const snare = (t: number) => {
        noise(ctx, out, t, 0.16, 0.16, 1800, 'highpass', 0.7);
        tone(ctx, out, { type: 'triangle', freq: 190, at: t, dur: 0.1, gain: 0.08 });
      };
      const hat = (t: number) => noise(ctx, out, t, 0.035, 0.05, 8000, 'highpass', 0.8);
      const bass = (t: number, freq: number, length: number) => {
        tone(ctx, out, { type: 'sawtooth', freq, at: t, dur: length, gain: 0.09, attack: 0.01 });
      };
      // A breathy flute line over the break.
      const flute = (t: number, freq: number, length: number) => {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        const lfo = ctx.createOscillator();
        const depth = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        lfo.frequency.value = 5.5;
        depth.gain.value = freq * 0.008;
        lfo.connect(depth);
        depth.connect(osc.frequency);
        env.gain.setValueAtTime(0.0001, t);
        env.gain.exponentialRampToValueAtTime(0.14, t + 0.05);
        env.gain.setValueAtTime(0.14, t + length - 0.08);
        env.gain.exponentialRampToValueAtTime(0.0001, t + length);
        osc.connect(env);
        env.connect(out);
        noise(ctx, out, t, Math.min(0.25, length), 0.02, 3200, 'bandpass', 1.6);
        lfo.start(t);
        lfo.stop(t + length + 0.02);
        osc.start(t);
        osc.stop(t + length + 0.02);
        osc.onended = () => {
          try {
            osc.disconnect();
            env.disconnect();
            lfo.disconnect();
            depth.disconnect();
          } catch {
            /* already gone */
          }
        };
      };
      const melody = [440, 523.25, 587.33, 659.25, 587.33, 523.25, 493.88, 440];
      for (let bar = 0; bar < 2; bar++) {
        const b = at + bar * beat * 4;
        kick(ctx, out, b);
        kick(ctx, out, b + beat * 2.5);
        snare(b + beat * 1);
        snare(b + beat * 3);
        for (let i = 0; i < 8; i++) hat(b + i * beat * 0.5);
        bass(b, 55, beat * 0.9);
        bass(b + beat * 1.5, 41.2, beat * 0.6);
        bass(b + beat * 2, 49, beat * 0.9);
        bass(b + beat * 3.5, 36.7, beat * 0.5);
        for (let i = 0; i < 4; i++) {
          flute(b + i * beat + beat * 0.25, melody[(bar * 4 + i) % melody.length], beat * 0.7);
        }
      }
    },
  },
  {
    id: 'deathWhistle',
    level: 3.5,
    name: 'Death whistle',
    hint: 'A chilling shriek',
    group: 'rude',
    loop: 2.9,
    schedule: (ctx, out, at) => {
      // Air forced through a hollow chamber: a rough, unstable shriek.
      const shriek = (start: number, dur: number, from: number, to: number, gain: number) => {
        const osc = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const band = ctx.createBiquadFilter();
        const env = ctx.createGain();
        const lfo = ctx.createOscillator();
        const wobble = ctx.createGain();

        osc.type = 'sawtooth';
        osc2.type = 'sine';
        osc.frequency.setValueAtTime(from, start);
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + dur);
        osc2.frequency.setValueAtTime(from * 1.006, start);
        osc2.frequency.exponentialRampToValueAtTime(Math.max(1, to * 0.994), start + dur);

        band.type = 'bandpass';
        band.Q.value = 3.2;
        band.frequency.setValueAtTime(from * 1.5, start);
        band.frequency.exponentialRampToValueAtTime(Math.max(1, to * 1.6), start + dur);

        env.gain.setValueAtTime(0.0001, start);
        env.gain.exponentialRampToValueAtTime(gain, start + 0.07);
        env.gain.setValueAtTime(gain, start + dur * 0.65);
        env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        // The flutter speeds up and grows, so the tone never sits still.
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(9, start);
        lfo.frequency.linearRampToValueAtTime(18, start + dur);
        wobble.gain.setValueAtTime(from * 0.045, start);
        wobble.gain.linearRampToValueAtTime(Math.max(1, to * 0.06), start + dur);
        lfo.connect(wobble);
        wobble.connect(osc.frequency);
        wobble.connect(osc2.frequency);

        osc.connect(band);
        osc2.connect(band);
        band.connect(env);
        env.connect(out);

        osc.start(start);
        osc2.start(start);
        lfo.start(start);
        const end = start + dur + 0.05;
        osc.stop(end);
        osc2.stop(end);
        lfo.stop(end);
        osc.onended = () => {
          try {
            osc.disconnect();
            osc2.disconnect();
            band.disconnect();
            env.disconnect();
            lfo.disconnect();
            wobble.disconnect();
          } catch {
            /* already gone */
          }
        };
      };

      // A breath in, the scream, and a fall as the air runs out.
      noise(ctx, out, at, 0.28, 0.05, 800, 'highpass', 0.7);
      shriek(at + 0.16, 2.15, 2100, 1450, 0.19);
      noise(ctx, out, at + 0.2, 2.0, 0.09, 2600, 'bandpass', 1.3);
      tone(ctx, out, { type: 'sawtooth', freq: 110, to: 88, at: at + 0.2, dur: 2.0, gain: 0.09 });
      shriek(at + 2.3, 0.55, 1450, 640, 0.11);
    },
  },
  {
    id: 'oldTelephone',
    level: 1.18,
    name: 'Old telephone',
    hint: 'Classic ring-ring',
    group: 'more',
    loop: 2.8,
    schedule: (ctx, out, at) => {
      // Two bell tones chopped at 20 Hz give the old "brrring".
      const ring = (start: number, length: number) => {
        for (const freq of [1000, 1250]) {
          const osc = ctx.createOscillator();
          const env = ctx.createGain();
          const lfo = ctx.createOscillator();
          const depth = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = freq;
          lfo.type = 'sine';
          lfo.frequency.value = 20;
          depth.gain.value = 0.11;
          lfo.connect(depth);
          depth.connect(env.gain);
          env.gain.setValueAtTime(0.0001, start);
          env.gain.exponentialRampToValueAtTime(0.22, start + 0.02);
          env.gain.setValueAtTime(0.22, start + length - 0.06);
          env.gain.exponentialRampToValueAtTime(0.0001, start + length);
          osc.connect(env);
          env.connect(out);
          lfo.start(start);
          lfo.stop(start + length + 0.02);
          osc.start(start);
          osc.stop(start + length + 0.02);
          osc.onended = () => {
            try {
              osc.disconnect();
              env.disconnect();
              lfo.disconnect();
              depth.disconnect();
            } catch {
              /* already gone */
            }
          };
        }
      };
      ring(at, 1.05);
      ring(at + 1.45, 1.05);
    },
  },
  {
    id: 'sonar',
    level: 2.26,
    name: 'Sonar ping',
    hint: 'Deep single ping',
    group: 'more',
    loop: 3.6,
    schedule: (ctx, out, at) => {
      // A falling sweep with a long tail, like a real sonar ping.
      tone(ctx, out, { type: 'sine', freq: 1500, to: 900, at, dur: 0.5, gain: 0.34, attack: 0.005 });
      tone(ctx, out, { type: 'sine', freq: 900, at: at + 0.4, dur: 2.4, gain: 0.2, attack: 0.005 });
      tone(ctx, out, { type: 'sine', freq: 900, at: at + 1.2, dur: 1.6, gain: 0.07, attack: 0.005 });
    },
  },
  {
    id: 'musicBox',
    level: 7.54,
    name: 'Music box',
    hint: 'Soft twinkling tune',
    group: 'more',
    loop: 3.6,
    schedule: (ctx, out, at) => {
      const notes = [1046.5, 1318.51, 1567.98, 1318.51, 1046.5, 783.99];
      notes.forEach((freq, index) => {
        const t = at + index * 0.42;
        tone(ctx, out, { type: 'triangle', freq, at: t, dur: 0.9, gain: 0.09, attack: 0.005 });
        tone(ctx, out, { type: 'sine', freq: freq * 2, at: t, dur: 0.3, gain: 0.02, attack: 0.003 });
      });
    },
  },
  {
    id: 'tripleBeep',
    level: 7.13,
    name: 'Triple beep',
    hint: 'Three quick beeps',
    group: 'more',
    loop: 1.8,
    schedule: (ctx, out, at) => {
      for (let i = 0; i < 3; i++) {
        tone(ctx, out, { type: 'square', freq: 1000, at: at + i * 0.22, dur: 0.12, gain: 0.11 });
      }
      for (let i = 0; i < 3; i++) {
        tone(ctx, out, { type: 'square', freq: 1000, at: at + 0.95 + i * 0.22, dur: 0.12, gain: 0.11 });
      }
    },
  },
  {
    id: 'cuckoo',
    level: 3.81,
    name: 'Cuckoo',
    hint: 'Two-note bird call',
    group: 'more',
    loop: 2.6,
    schedule: (ctx, out, at) => {
      // "Cuck-oo": each note glides down, with a soft bird-like attack.
      const call = (start: number) => {
        tone(ctx, out, { type: 'sine', freq: 800, to: 700, at: start, dur: 0.26, gain: 0.2, attack: 0.02 });
        tone(ctx, out, {
          type: 'sine',
          freq: 640,
          to: 545,
          at: start + 0.3,
          dur: 0.42,
          gain: 0.2,
          attack: 0.02,
        });
      };
      call(at);
      call(at + 1.25);
    },
  },
  // ----- cartoon gags -----
  {
    id: 'carHorn',
    level: 2,
    name: 'Car horn',
    hint: 'Two-chord honk, long notes',
    group: 'cartoon',
    loop: 2,
    schedule: (ctx, out, at) => {
      // One blast is a two-note chord through a shared filter, held long.
      const blast = (start: number, length: number, chord: number[]) => {
        const bus = ctx.createGain();
        bus.gain.value = 1;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 2200;
        filter.Q.value = 0.6;
        bus.connect(filter);
        filter.connect(out);
        chord.forEach((freq) => {
          hold(ctx, bus, {
            type: 'sawtooth',
            freq,
            at: start,
            dur: length,
            gain: 0.16,
            attack: 0.02,
            release: 0.07,
          });
          hold(ctx, bus, {
            type: 'sawtooth',
            freq: freq * 2,
            at: start,
            dur: length,
            gain: 0.05,
            attack: 0.02,
            release: 0.07,
          });
        });
        noise(ctx, bus, start, length, 0.02, 1500, 'bandpass', 1);
        // The low octave runs a little past the blast and frees the bus.
        hold(ctx, bus, {
          type: 'sine',
          freq: chord[0] / 2,
          at: start,
          dur: length + 0.05,
          gain: 0.09,
          attack: 0.03,
          release: 0.12,
          onEnd: () => {
            try {
              bus.disconnect();
              filter.disconnect();
            } catch {
              /* already gone */
            }
          },
        });
      };
      blast(at, 0.55, [392, 493.88]);
      blast(at + 0.75, 0.85, [349.23, 440]);
    },
  },
  {
    id: 'crash',
    level: 3,
    name: 'Crash',
    hint: 'Cymbal crash and a bonk',
    group: 'cartoon',
    loop: 1.7,
    schedule: (ctx, out, at) => {
      // Low boom first, so the hit has weight and not only hiss.
      tone(ctx, out, { type: 'sine', freq: 110, to: 45, at, dur: 0.45, gain: 0.5, attack: 0.004 });
      // Bonky body.
      noise(ctx, out, at, 0.35, 0.32, 900, 'lowpass', 0.7);
      // Cymbal: a wide band for the body, a high band for the shine.
      noise(ctx, out, at + 0.01, 1.1, 0.34, 2200, 'bandpass', 0.6);
      noise(ctx, out, at + 0.01, 0.8, 0.22, 5200, 'highpass', 0.7);
      // Metal partials, so it rings like a plate and not like noise.
      [287, 653, 1123, 1747, 2411].forEach((freq, index) => {
        tone(ctx, out, {
          type: 'triangle',
          freq,
          at: at + 0.01,
          dur: 1.2 - index * 0.15,
          gain: 0.09 - index * 0.012,
          attack: 0.002,
        });
      });
    },
  },
  {
    id: 'boing',
    level: 5,
    name: 'Boing',
    hint: 'Spring that wobbles',
    group: 'cartoon',
    loop: 2.3,
    schedule: (ctx, out, at) => {
      // A big pitch drop with a deep wobble that slows as the spring settles.
      const spring = (start: number, from: number, to: number, dur: number, gain: number, wobble: number) => {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        const lfo = ctx.createOscillator();
        const depth = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(from, start);
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + dur);

        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(wobble, start);
        lfo.frequency.linearRampToValueAtTime(wobble * 0.35, start + dur);
        depth.gain.setValueAtTime(from * 0.6, start);
        depth.gain.exponentialRampToValueAtTime(from * 0.03, start + dur);
        lfo.connect(depth);
        depth.connect(osc.frequency);

        env.gain.setValueAtTime(0.0001, start);
        env.gain.exponentialRampToValueAtTime(gain, start + 0.015);
        env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        osc.connect(env);
        env.connect(out);
        lfo.start(start);
        osc.start(start);
        osc.stop(start + dur + 0.02);
        lfo.stop(start + dur + 0.02);
        osc.onended = () => {
          try {
            osc.disconnect();
            env.disconnect();
            lfo.disconnect();
            depth.disconnect();
          } catch {
            /* already gone */
          }
        };
      };
      spring(at, 760, 150, 1, 0.26, 22);
      spring(at + 1.15, 980, 210, 0.75, 0.17, 18);
    },
  },
  {
    id: 'slideWhistle',
    level: 0.9,
    name: 'Slide whistle',
    hint: 'Whistle that slides up and down',
    group: 'cartoon',
    loop: 1.9,
    schedule: (ctx, out, at) => {
      // One continuous whistle: up, round the top, then a long bend down. One
      // oscillator and one envelope, so the turn never re-attacks like a beep.
      const dur = 1.7;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      const vib = ctx.createOscillator();
      const vibDepth = ctx.createGain();

      osc.type = 'sine';
      const points = 96;
      const curve = new Float32Array(points);
      for (let i = 0; i < points; i++) {
        const t = i / (points - 1);
        if (t < 0.34) {
          const u = t / 0.34;
          curve[i] = 620 + (1620 - 620) * u * u;
        } else {
          const u = (t - 0.34) / 0.66;
          curve[i] = 1620 - (1620 - 380) * u * u * (3 - 2 * u);
        }
      }
      osc.frequency.setValueCurveAtTime(curve, at, dur);

      vib.frequency.value = 6;
      vibDepth.gain.setValueAtTime(4, at);
      vibDepth.gain.linearRampToValueAtTime(12, at + dur);
      vib.connect(vibDepth);
      vibDepth.connect(osc.frequency);

      env.gain.setValueAtTime(0.0001, at);
      env.gain.exponentialRampToValueAtTime(0.3, at + 0.05);
      env.gain.setValueAtTime(0.3, at + dur - 0.16);
      env.gain.exponentialRampToValueAtTime(0.0001, at + dur);

      osc.connect(env);
      env.connect(out);
      // Breath along the whole slide.
      noise(ctx, out, at, dur * 0.9, 0.03, 2400, 'bandpass', 3);

      vib.start(at);
      osc.start(at);
      osc.stop(at + dur + 0.02);
      vib.stop(at + dur + 0.02);
      osc.onended = () => {
        try {
          osc.disconnect();
          env.disconnect();
          vib.disconnect();
          vibDepth.disconnect();
        } catch {
          /* already gone */
        }
      };
    },
  },
  {
    id: 'anvil',
    level: 2,
    name: 'Anvil drop',
    hint: 'Clang and a big thud',
    group: 'cartoon',
    loop: 4.2,
    schedule: (ctx, out, at) => {
      const hit = (start: number, gain: number) => {
        // The weight: a long, very low drop under everything else.
        tone(ctx, out, { type: 'sine', freq: 52, to: 30, at: start, dur: 2.2, gain: gain * 0.75, attack: 0.012 });
        tone(ctx, out, { type: 'triangle', freq: 96, to: 58, at: start, dur: 0.5, gain: gain * 0.5, attack: 0.004 });
        noise(ctx, out, start, 0.3, gain * 0.38, 350, 'lowpass', 0.7);
        // Low, close partials ring long, so the metal sounds heavy. They start
        // a few milliseconds apart, so the hit does not stack into one spike.
        [137, 311, 587, 941, 1409].forEach((freq, index) => {
          tone(ctx, out, {
            type: 'sine',
            freq,
            at: start + index * 0.004,
            dur: 1.9 - index * 0.25,
            gain: gain * (0.42 - index * 0.06),
            attack: 0.003,
          });
        });
        // A thin high shimmer, so the metal is not only rumble.
        [2203, 3307].forEach((freq, index) => {
          tone(ctx, out, {
            type: 'sine',
            freq,
            at: start + 0.004,
            dur: 0.9 - index * 0.2,
            gain: gain * 0.06,
            attack: 0.002,
          });
        });
      };
      hit(at, 0.55);
      hit(at + 1.7, 0.22);
    },
  },
  {
    id: 'sadTrombone',
    level: 3.2,
    name: 'Sad trombone',
    hint: 'Wah, wah, wah, wahhh',
    group: 'cartoon',
    loop: 4.2,
    schedule: (ctx, out, at) => {
      // A low saw through a moving lowpass gives the brass "wah".
      const note = (start: number, from: number, to: number, dur: number, gain: number, vibrato = false) => {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(from, start);
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + dur);

        filter.type = 'lowpass';
        filter.Q.value = 4;
        filter.frequency.setValueAtTime(1200, start);
        filter.frequency.exponentialRampToValueAtTime(480, start + dur * 0.45);
        filter.frequency.exponentialRampToValueAtTime(1500, start + dur);

        env.gain.setValueAtTime(0.0001, start);
        env.gain.exponentialRampToValueAtTime(gain, start + 0.05);
        env.gain.setValueAtTime(gain, start + dur - 0.14);
        env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        osc.connect(filter);
        filter.connect(env);
        env.connect(out);

        let lfo: OscillatorNode | null = null;
        let depth: GainNode | null = null;
        if (vibrato) {
          // The last note wobbles more and more as it sinks.
          lfo = ctx.createOscillator();
          depth = ctx.createGain();
          lfo.type = 'sine';
          lfo.frequency.value = 5.5;
          depth.gain.setValueAtTime(0, start);
          depth.gain.linearRampToValueAtTime(6, start + dur * 0.35);
          depth.gain.linearRampToValueAtTime(18, start + dur * 0.85);
          lfo.connect(depth);
          depth.connect(osc.frequency);
          lfo.start(start);
          lfo.stop(start + dur + 0.02);
        }

        osc.start(start);
        osc.stop(start + dur + 0.02);
        osc.onended = () => {
          try {
            osc.disconnect();
            env.disconnect();
            filter.disconnect();
            lfo?.disconnect();
            depth?.disconnect();
          } catch {
            /* already gone */
          }
        };
      };
      note(at, 196, 196, 0.5, 0.12);
      note(at + 0.62, 174.6, 174.6, 0.5, 0.12);
      note(at + 1.24, 155.6, 155.6, 0.5, 0.12);
      note(at + 1.86, 146.8, 98, 2.1, 0.13, true);
    },
  },
];

export const SOUNDS = Object.fromEntries(SOUND_LIST.map((sound) => [sound.id, sound])) as Record<
  SoundId,
  SoundDef
>;

export const ALL_SOUND_IDS: SoundId[] = SOUND_LIST.map((sound) => sound.id);

export const SOUND_GROUPS: Array<{ id: SoundGroup; label: string; sounds: SoundDef[] }> = [
  { id: 'classic', label: 'Classic alarms', sounds: SOUND_LIST.filter((s) => (s.group ?? 'classic') === 'classic') },
  { id: 'rude', label: 'Rude awakening', sounds: SOUND_LIST.filter((s) => s.group === 'rude') },
  { id: 'more', label: 'More alarms', sounds: SOUND_LIST.filter((s) => s.group === 'more') },
  { id: 'cartoon', label: 'Cartoon gags', sounds: SOUND_LIST.filter((s) => s.group === 'cartoon') },
];

export const DEFAULT_SOUND: SoundId = 'beep';

function audioContext(): AudioContext {
  if (!sharedContext) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) throw new Error('This browser does not support the Web Audio API.');
    sharedContext = new Ctor();
  }
  return sharedContext;
}

let sharedContext: AudioContext | null = null;

export function unlockAudio(): void {
  try {
    const ctx = audioContext();
    if (ctx.state !== 'running') {
      void ctx.resume().catch(() => undefined);
    }
  } catch {
    /* no audio support: the visual alarm still works */
  }
}

/**
 * Plays one alarm sound on repeat with a short fade-in.
 * Call stop() to fade out and release the audio graph.
 */
const bufferCache = new Map<string, Promise<AudioBuffer>>();
const decoded = new Map<string, AudioBuffer>();

/** Fetches and decodes a recording once, then reuses it. */
function loadBuffer(ctx: AudioContext, url: string): Promise<AudioBuffer> {
  const cached = bufferCache.get(url);
  if (cached) return cached;
  const promise = fetch(url)
    .then((response) => {
      if (!response.ok) throw new Error(`Sound file ${response.status}`);
      return response.arrayBuffer();
    })
    .then((data) => ctx.decodeAudioData(data))
    .then((buffer) => {
      decoded.set(url, buffer);
      return buffer;
    });
  bufferCache.set(url, promise);
  promise.catch(() => bufferCache.delete(url));
  return promise;
}

export class Ringtone {
  private readonly pool: SoundDef[];
  private readonly mode: RingMode;
  private readonly volume: number;
  private gain: GainNode | null = null;
  private timer: number | null = null;
  private nextAt = 0;
  private index = 0;
  private stopped = false;
  private readonly sources = new Set<AudioBufferSourceNode>();
  private readonly levels = new Map<SoundDef, GainNode>();
  private chain: AudioNode[] = [];

  /**
   * @param soundIds One sound, or the pool to cycle or shuffle through.
   * @param mode What happens when the sound repeats: same, cycle or shuffle.
   */
  constructor(soundIds: SoundId | SoundId[], volume: number, mode: RingMode = 'same') {
    const ids = Array.isArray(soundIds) ? soundIds : [soundIds];
    const pool = ids.map((id) => SOUNDS[id] ?? SOUNDS[DEFAULT_SOUND]);
    this.pool = pool.length > 0 ? pool : [SOUNDS[DEFAULT_SOUND]];
    this.mode = mode;
    this.volume = Math.min(1, Math.max(0.0002, volume));
  }

  private get current(): SoundDef {
    return this.pool[this.index % this.pool.length];
  }

  start(): void {
    const ctx = audioContext();
    void ctx.resume().catch(() => undefined);

    const gain = ctx.createGain();
    const start = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(this.volume, start + 1.1);

    // A limiter keeps every sound just under full scale. Each sound has its
    // own level, so the quiet patterns play as loud as the recordings.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1.5;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.1;
    // A soft clip catches the last few peaks, so nothing goes over full scale.
    const clip = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 1023) * 2 - 1;
      const a = Math.abs(x);
      curve[i] = a <= 0.9 ? x : Math.sign(x) * (0.9 + 0.1 * Math.tanh((a - 0.9) / 0.1));
    }
    clip.curve = curve;
    clip.oversample = '2x';
    gain.connect(limiter);
    limiter.connect(clip);
    clip.connect(ctx.destination);
    this.chain = [gain, limiter, clip];

    this.gain = gain;
    // Load the recordings now, so later repeats can use them.
    for (const sound of this.pool) {
      if (sound.file) void loadBuffer(ctx, sound.file).catch(() => undefined);
    }
    this.nextAt = start + 0.08;
    this.pump();
    this.timer = window.setInterval(() => this.pump(), 250);
  }

  private pump(): void {
    if (!this.gain || this.stopped) return;
    const ctx = audioContext();
    const horizon = ctx.currentTime + 0.7;
    let guard = 0;
    while (this.nextAt < horizon && guard < 8) {
      const sound = this.current;
      const at = Math.max(this.nextAt, ctx.currentTime + 0.02);
      const out = this.outFor(sound);
      const buffer = sound.file ? decoded.get(sound.file) : undefined;
      if (buffer) {
        // Use the decoded length, so each repeat starts on the sample where the
        // last one ended. A rounded number here would leave a short silent gap.
        this.playBuffer(ctx, buffer, at, buffer.duration, out);
      } else {
        sound.schedule(ctx, out, at);
      }
      this.nextAt += buffer ? buffer.duration : sound.loop;
      this.advance();
      guard += 1;
    }
  }

  /** Moves to the next sound when the mode asks for a change. */
  private advance(): void {
    if (this.pool.length < 2 || this.mode === 'same') return;
    if (this.mode === 'cycle') {
      this.index = (this.index + 1) % this.pool.length;
      return;
    }
    let next = this.index;
    while (next === this.index) next = Math.floor(Math.random() * this.pool.length);
    this.index = next;
  }

  /** One gain node for each sound, so its level can differ. */
  private outFor(sound: SoundDef): GainNode {
    const existing = this.levels.get(sound);
    if (existing) return existing;
    const ctx = audioContext();
    const node = ctx.createGain();
    node.gain.value = sound.level ?? 1;
    if (this.gain) node.connect(this.gain);
    this.levels.set(sound, node);
    return node;
  }

  private playBuffer(
    ctx: AudioContext,
    buffer: AudioBuffer,
    at: number,
    length: number,
    out: AudioNode,
  ): void {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(out);
    source.start(at);
    source.stop(at + length + 0.05);
    this.sources.add(source);
    source.onended = () => {
      this.sources.delete(source);
      try {
        source.disconnect();
      } catch {
        /* already gone */
      }
    };
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    for (const source of this.sources) {
      try {
        source.stop();
        source.disconnect();
      } catch {
        /* already stopped */
      }
    }
    this.sources.clear();
    const gain = this.gain;
    this.gain = null;
    const chain = this.chain;
    this.chain = [];
    this.levels.clear();
    if (!gain) return;
    try {
      const ctx = audioContext();
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      window.setTimeout(() => {
        for (const node of chain) {
          try {
            node.disconnect();
          } catch {
            /* already gone */
          }
        }
      }, 420);
    } catch {
      /* context unavailable */
    }
  }
}

let activePreview: Ringtone | null = null;

export function playPreview(soundId: SoundId, volume: number): void {
  stopPreview();
  const ringtone = new Ringtone(soundId, Math.min(volume, 0.8));
  activePreview = ringtone;
  try {
    ringtone.start();
  } catch {
    activePreview = null;
    return;
  }
  const sound = SOUNDS[soundId] ?? SOUNDS[DEFAULT_SOUND];
  window.setTimeout(
    () => {
      if (activePreview === ringtone) stopPreview();
    },
    Math.min(5000, Math.max(2400, sound.loop * 1000)),
  );
}

export function stopPreview(): void {
  activePreview?.stop();
  activePreview = null;
}
