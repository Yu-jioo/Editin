import { ALL_FORMATS, AudioBufferSink, BlobSource, Input } from 'mediabunny';
import {
  FlyerCreatureId,
  FlyerCricketPresetId,
  SoundEvent,
  SoundEventType,
  SoundPrimitiveId,
  SoundPrimitiveLayer,
  SoundSettings,
  SoundVariant,
  StyleCustomization,
  StyleSfxEventSpec,
  StyleSfxProfile,
  VideoEndBehavior,
} from '../types';
import { clamp, isPointsStaticRevealActive } from './math';
import { combineSeed, mulberry32 } from './random';
import { DEFAULT_SOUND_SETTINGS, getSoundEventCategory } from './soundProfiles';

export interface FlyerCricketPresetMeta {
  id: FlyerCricketPresetId;
  labelAr: string;
  descriptionAr: string;
}

export const FLYER_CRICKET_PRESETS: readonly FlyerCricketPresetMeta[] = [
  {
    id: 'distant_soft',
    labelAr: 'بعيد ناعم',
    descriptionAr: 'زنين ليلي بعيد مستمر وناعم',
  },
  {
    id: 'damp_forest',
    labelAr: 'غابة رطبة',
    descriptionAr: 'زنين مستمر متناغم مع صدى غابة رطبة',
  },
  {
    id: 'midnight_calm',
    labelAr: 'سكون منتصف الليل',
    descriptionAr: 'زنين عميق مستمر ومريح لمنتصف الليل',
  },
] as const;

export const DEFAULT_FLYER_CRICKET_PRESET: FlyerCricketPresetId = 'distant_soft';
export const DEFAULT_FLYER_CRICKET_VOLUME = 0.35;

export function resolveFlyerCricketPreset(
  preset?: string | null
): FlyerCricketPresetId {
  if (
    preset === 'distant_soft' ||
    preset === 'damp_forest' ||
    preset === 'midnight_calm'
  ) {
    return preset;
  }
  return DEFAULT_FLYER_CRICKET_PRESET;
}

export function resolveFlyerCricketVolume(volume?: number | null): number {
  if (typeof volume === 'number' && Number.isFinite(volume)) {
    return clamp(volume, 0.05, 1.0);
  }
  return DEFAULT_FLYER_CRICKET_VOLUME;
}

export function isFlyerAudioCustomization(
  custom?: Partial<StyleCustomization>
): boolean {
  if (!custom) return false;
  if (custom.mode === 'phrase') {
    return (custom.phraseStyleId || custom.styleId) === 'phrase_flyer';
  }
  if (custom.mode === 'points') {
    return (custom.pointsStyleId || custom.styleId) === 'pts_flyer';
  }
  if (custom.mode === 'branch') {
    return (custom.branchStyleId || custom.styleId) === 'br_flyer';
  }
  return (
    custom.styleId === 'phrase_flyer' ||
    custom.styleId === 'pts_flyer' ||
    custom.styleId === 'br_flyer'
  );
}

export function hasFlyerCricketAudio(
  custom?: Partial<StyleCustomization>
): boolean {
  if (!isFlyerAudioCustomization(custom)) return false;
  if (isPointsStaticRevealActive(custom as StyleCustomization)) return false;
  if (!custom?.flyerCricketEnabled) return false;
  return resolveFlyerCricketVolume(custom.flyerCricketVolume) > 0.005;
}

/**
 * Generates a deterministic white-noise AudioBuffer using our seeded mulberry32 PRNG.
 */
function createSeededNoiseBuffer(
  audioCtx: BaseAudioContext,
  durationSec: number,
  seed: number
): AudioBuffer {
  const sampleRate = audioCtx.sampleRate;
  const length = Math.max(1, Math.floor(durationSec * sampleRate));
  const buffer = audioCtx.createBuffer(2, length, sampleRate);
  const rngL = mulberry32(combineSeed(seed, 8001));
  const rngR = mulberry32(combineSeed(seed, 8002));

  const chL = buffer.getChannelData(0);
  const chR = buffer.getChannelData(1);
  for (let i = 0; i < length; i++) {
    chL[i] = rngL() * 2 - 1;
    chR[i] = rngR() * 2 - 1;
  }
  return buffer;
}

/**
 * Generates a synthetic stereo reverb impulse response buffer (~0.8s exponential decay)
 * using our seeded PRNG for ConvolverNode impact tails.
 */
function createSeededReverbImpulse(
  audioCtx: BaseAudioContext,
  durationSec: number,
  seed: number
): AudioBuffer {
  const sampleRate = audioCtx.sampleRate;
  const length = Math.max(1, Math.floor(durationSec * sampleRate));
  const impulse = audioCtx.createBuffer(2, length, sampleRate);
  const rngL = mulberry32(combineSeed(seed, 8101));
  const rngR = mulberry32(combineSeed(seed, 8102));

  const chL = impulse.getChannelData(0);
  const chR = impulse.getChannelData(1);
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const env = Math.exp(-t * 5.2);
    chL[i] = (rngL() * 2 - 1) * env * 0.45;
    chR[i] = (rngR() * 2 - 1) * env * 0.45;
  }
  return impulse;
}

/**
 * -3 dBFS peak target ceiling (10^(-3/20)) to guarantee zero clipping.
 */
export const SFX_PEAK_CEILING_LINEAR = Math.pow(10, -3 / 20); // ~0.707946

/**
 * -4 dB music ducking gain multiplier (10^(-4/20)).
 */
export const MUSIC_DUCK_GAIN_LINEAR = Math.pow(10, -4 / 20); // ~0.630957

const PENTATONIC_RATIOS = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2];

const CLIP_AUDIO_ALLOWED_EVENT_TYPES = new Set<SoundEventType>([
  'enter',
  'exit',
  'power',
  'line',
  'word',
  'keyword',
]);

export interface BuildSoundGraphParams {
  settings: SoundSettings;
  seed?: number;
  playbackCursorSec?: number;
  totalDurationSec?: number;
  clipAudioSpans?: Array<{ start: number; end: number }>;
  auditionOnly?: boolean;
}

export interface SoundGraphHandle {
  stop: () => void;
  scheduledCount: number;
}

interface SynthBusTargets {
  dry: AudioNode;
  reverb: AudioNode;
  noiseBuffer: AudioBuffer;
  activeNodes: AudioScheduledSourceNode[];
}

function getVariantShaping(variant: SoundVariant): {
  lpfMult: number;
  transientMult: number;
  attackScale: number;
  decayScale: number;
} {
  if (variant === 'soft') {
    return { lpfMult: 0.72, transientMult: 0.82, attackScale: 1.45, decayScale: 1.12 };
  }
  if (variant === 'mechanical') {
    return { lpfMult: 1.24, transientMult: 1.18, attackScale: 0.65, decayScale: 0.86 };
  }
  return { lpfMult: 1.0, transientMult: 1.0, attackScale: 1.0, decayScale: 1.0 };
}

function resolveLayersForEvent(
  profile: StyleSfxProfile,
  ev: SoundEvent
): SoundPrimitiveLayer[] {
  let spec: StyleSfxEventSpec | undefined;
  if (ev.type === 'hop' && profile.creatureHops && ev.variantHint) {
    spec = profile.creatureHops[ev.variantHint as FlyerCreatureId];
  } else if (ev.type === 'power' && ev.variantHint === 'off' && profile.powerOff) {
    spec = profile.powerOff;
  }
  if (!spec) {
    spec = profile.events[ev.type];
  }
  if (!spec) {
    if (ev.type === 'keyword' || ev.type === 'reveal' || ev.type === 'correct') {
      spec = { primitive: 'chime', pitch: 1.05, gain: 0.5, reverb: 0.25 };
    } else if (ev.type === 'enter' || ev.type === 'exit') {
      spec = { primitive: 'swish', pitch: ev.type === 'exit' ? 0.86 : 1.0, gain: 0.38 };
    } else if (ev.type === 'count' || ev.type === 'tick' || ev.type === 'word') {
      spec = { primitive: 'tick', pitch: 1.0, gain: 0.22 };
    } else if (ev.type === 'keystroke') {
      spec = { primitive: 'click', pitch: 1.0, gain: 0.28 };
    } else if (ev.type === 'wrong') {
      spec = { primitive: 'wrong', pitch: 1.0, gain: 0.42 };
    } else {
      spec = { primitive: 'pop', pitch: 1.0, gain: 0.34 };
    }
  }
  return Array.isArray(spec) ? spec : [spec];
}

function computeLayerPitchAndGain(
  ev: SoundEvent,
  layer: SoundPrimitiveLayer,
  rng: () => number,
  variant: SoundVariant
): { pitch: number; gain: number; decay: number } {
  const shape = getVariantShaping(variant);
  // Seeded deterministic humanization: pitch +/-3%, gain +/-10%, zero timing variation
  const pitchHumanize = 1 + (rng() * 2 - 1) * 0.03;
  const gainHumanize = 1 + (rng() * 2 - 1) * 0.10;

  let pitch = (layer.pitch ?? 1.0) * pitchHumanize;
  if (layer.pentatonicStep) {
    const idx = Math.abs(Math.round(ev.index || 0)) % PENTATONIC_RATIOS.length;
    pitch *= PENTATONIC_RATIOS[idx];
  }
  if (typeof layer.pitchRamp === 'number' && layer.pitchRamp !== 0) {
    pitch *= 1 + layer.pitchRamp * clamp(ev.level ?? 0, 0, 1);
  }

  const baseGain =
    (layer.gain ?? 0.5) *
    clamp(ev.intensity ?? 0.7, 0.05, 1.2) *
    gainHumanize *
    shape.transientMult;

  const decay = clamp((layer.decay ?? 1.0) * shape.decayScale, 0.35, 2.5);
  return {
    pitch: clamp(pitch, 0.35, 3.2),
    gain: clamp(baseGain, 0.01, 0.95),
    decay,
  };
}

/**
 * Synthesizes any of the 37 Web Audio primitives cleanly into dry + optional reverb buses.
 */
function schedulePrimitiveSound(
  audioCtx: BaseAudioContext,
  targets: SynthBusTargets,
  primitive: SoundPrimitiveId,
  startT: number,
  pitch: number,
  gain: number,
  decay: number,
  reverbAmount: number,
  variant: SoundVariant,
  evDuration?: number,
  evSpeed?: number,
  layerDuration?: number
) {
  const t0 = Math.max(audioCtx.currentTime, startT);
  const shaping = getVariantShaping(variant);
  const revAmt = clamp(reverbAmount, 0, 1);

  const wireOutput = (node: AudioNode, sendReverb: number = revAmt) => {
    node.connect(targets.dry);
    if (sendReverb > 0.01) {
      const send = audioCtx.createGain();
      send.gain.setValueAtTime(sendReverb, t0);
      node.connect(send);
      send.connect(targets.reverb);
    }
  };

  const makeOsc = (
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    dur: number,
    amp: number,
    attack: number = 0.004,
    sendRev: number = revAmt
  ) => {
    const osc = audioCtx.createOscillator();
    osc.type = type;
    const f0 = clamp(freqStart * pitch, 24, 15000);
    const f1 = clamp(freqEnd * pitch, 24, 15000);
    osc.frequency.setValueAtTime(f0, t0);
    if (Math.abs(f1 - f0) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, f1), t0 + dur * 0.92);
    }

    const env = audioCtx.createGain();
    const atk = Math.max(0.002, attack * shaping.attackScale);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(Math.max(0.0005, amp), t0 + Math.min(atk, dur * 0.4));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.connect(env);
    wireOutput(env, sendRev);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
    targets.activeNodes.push(osc);
  };

  const makeNoise = (
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    qVal: number,
    dur: number,
    amp: number,
    attack: number = 0.005,
    offsetSec: number = 0,
    sendRev: number = revAmt
  ) => {
    const src = audioCtx.createBufferSource();
    src.buffer = targets.noiseBuffer;
    src.loop = true;

    const filter = audioCtx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(clamp(qVal, 0.3, 12), t0);
    const f0 = clamp(freqStart * pitch * shaping.lpfMult, 40, 13000);
    const f1 = clamp(freqEnd * pitch * shaping.lpfMult, 40, 13000);
    filter.frequency.setValueAtTime(f0, t0);
    if (Math.abs(f1 - f0) > 1) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur * 0.88);
    }

    const env = audioCtx.createGain();
    const atk = Math.max(0.002, attack * shaping.attackScale);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(Math.max(0.0005, amp), t0 + Math.min(atk, dur * 0.45));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(filter);
    filter.connect(env);
    wireOutput(env, sendRev);
    const bufOffset = Math.abs(offsetSec) % Math.max(0.1, targets.noiseBuffer.duration - 0.05);
    src.start(t0, bufOffset, dur + 0.03);
    src.stop(t0 + dur + 0.04);
    targets.activeNodes.push(src);
  };

  switch (primitive) {
    case 'tick': {
      const dur = 0.022 * decay;
      makeNoise('bandpass', 3200, 1800, 3.2, dur, gain * 0.45, 0.002, 0.11);
      makeOsc('sine', 1650, 920, dur, gain * 0.34, 0.002);
      break;
    }
    case 'click': {
      const dur = 0.028 * decay;
      makeNoise('bandpass', 2400, 1200, 2.5, dur, gain * 0.52, 0.002, 0.22);
      makeOsc('triangle', 980, 320, dur, gain * 0.42, 0.002);
      break;
    }
    case 'keyThunk': {
      const dur = 0.052 * decay;
      makeOsc('triangle', 235, 78, dur, gain * 0.62, 0.002, revAmt * 0.4);
      makeNoise('bandpass', 2100, 1100, 2.2, 0.024 * decay, gain * 0.48, 0.002, 0.34);
      break;
    }
    case 'odometerClick': {
      const dur = 0.025 * decay;
      makeNoise('bandpass', 2800, 1750, 4.0, dur, gain * 0.48, 0.002, 0.41);
      makeOsc('triangle', 1240, 460, dur, gain * 0.44, 0.002);
      break;
    }
    case 'filmTick': {
      const dur = 0.018 * decay;
      makeNoise('highpass', 3400, 2200, 1.5, dur, gain * 0.4, 0.001, 0.53);
      makeOsc('sine', 1900, 1100, dur, gain * 0.3, 0.001);
      break;
    }
    case 'swish': {
      const dur = (layerDuration ?? 0.17) * decay;
      makeNoise('bandpass', 580, 2500, 1.8, dur, gain * 0.54, dur * 0.32, 0.17);
      break;
    }
    case 'whoosh': {
      const dur = (layerDuration ?? 0.44) * decay;
      makeNoise('bandpass', 260, 2700, 1.9, dur, gain * 0.6, dur * 0.4, 0.61);
      makeNoise('lowpass', 380, 160, 0.8, dur * 0.9, gain * 0.35, dur * 0.35, 0.19);
      break;
    }
    case 'pop': {
      const dur = 0.075 * decay;
      makeOsc('triangle', 640, 270, dur, gain * 0.66, 0.004);
      break;
    }
    case 'bubble': {
      const dur = 0.095 * decay;
      makeOsc('sine', 370, 860, dur, gain * 0.64, 0.005);
      break;
    }
    case 'glassTap': {
      const dur = 0.14 * decay;
      makeOsc('sine', 1760, 1720, dur, gain * 0.54, 0.002);
      makeOsc('sine', 2980, 2940, dur * 0.72, gain * 0.3, 0.002);
      break;
    }
    case 'chime': {
      const dur = 0.52 * decay;
      makeOsc('sine', 784, 782, dur, gain * 0.56, 0.005, Math.max(revAmt, 0.24));
      makeOsc('sine', 1568, 1564, dur * 0.72, gain * 0.24, 0.006, Math.max(revAmt, 0.24));
      makeOsc('sine', 2352, 2348, dur * 0.45, gain * 0.1, 0.006, Math.max(revAmt, 0.24));
      break;
    }
    case 'bell': {
      const dur = 0.55 * decay;
      makeOsc('sine', 1046, 1042, dur, gain * 0.52, 0.003, Math.max(revAmt, 0.28));
      makeOsc('sine', 2092, 2088, dur * 0.65, gain * 0.26, 0.003, Math.max(revAmt, 0.28));
      makeOsc('sine', 2886, 2880, dur * 0.4, gain * 0.16, 0.003, Math.max(revAmt, 0.28));
      break;
    }
    case 'pluck': {
      const dur = 0.24 * decay;
      makeOsc('triangle', 520, 510, dur, gain * 0.56, 0.003);
      makeOsc('sine', 1040, 1020, dur * 0.5, gain * 0.22, 0.003);
      break;
    }
    case 'sparkle': {
      const offsets = [0, 0.045, 0.095];
      const ratios = [1, 1.25, 1.5];
      for (let i = 0; i < offsets.length; i++) {
        const subOsc = audioCtx.createOscillator();
        subOsc.type = 'sine';
        const subT = t0 + offsets[i];
        const f = clamp(1480 * ratios[i] * pitch, 80, 14000);
        subOsc.frequency.setValueAtTime(f, subT);
        const env = audioCtx.createGain();
        env.gain.setValueAtTime(0.0001, subT);
        env.gain.linearRampToValueAtTime(gain * 0.42, subT + 0.005);
        env.gain.exponentialRampToValueAtTime(0.0001, subT + 0.22 * decay);
        subOsc.connect(env);
        wireOutput(env, Math.max(revAmt, 0.28));
        subOsc.start(subT);
        subOsc.stop(subT + 0.24 * decay);
        targets.activeNodes.push(subOsc);
      }
      break;
    }
    case 'riser': {
      const dur = clamp(layerDuration ?? evDuration ?? 0.68, 0.25, 2.2) * decay;
      makeNoise('bandpass', 220, 2400, 2.4, dur, gain * 0.48, dur * 0.65, 0.37, Math.max(revAmt, 0.22));
      makeOsc('sine', 190, 760, dur, gain * 0.3, dur * 0.7, Math.max(revAmt, 0.22));
      break;
    }
    case 'impact': {
      const dur = 0.48 * decay;
      makeOsc('sine', 128, 42, dur, gain * 0.8, 0.006, Math.max(revAmt, 0.2));
      makeNoise('lowpass', 880, 130, 0.9, dur * 0.65, gain * 0.46, 0.004, 0.08, Math.max(revAmt, 0.25));
      break;
    }
    case 'boom': {
      const dur = 0.72 * decay;
      makeOsc('sine', 88, 32, dur, gain * 0.85, 0.008, Math.max(revAmt, 0.3));
      makeOsc('triangle', 140, 48, dur * 0.6, gain * 0.36, 0.006, Math.max(revAmt, 0.25));
      makeNoise('lowpass', 520, 95, 0.7, dur * 0.7, gain * 0.35, 0.006, 0.14, Math.max(revAmt, 0.3));
      break;
    }
    case 'stamp': {
      const dur = 0.22 * decay;
      makeOsc('triangle', 155, 48, dur, gain * 0.75, 0.004, revAmt);
      makeNoise('bandpass', 950, 280, 1.2, dur * 0.5, gain * 0.55, 0.003, 0.48, revAmt);
      break;
    }
    case 'paperRustle': {
      const dur = 0.18 * decay;
      makeNoise('bandpass', 1800, 3200, 1.3, dur, gain * 0.48, 0.025, 0.29);
      break;
    }
    case 'paperSlap': {
      const dur = 0.12 * decay;
      makeNoise('bandpass', 1450, 720, 1.1, dur, gain * 0.62, 0.003, 0.71);
      makeOsc('triangle', 220, 88, dur * 0.85, gain * 0.45, 0.003);
      break;
    }
    case 'penScribble': {
      const dur = clamp(layerDuration ?? evDuration ?? 0.32, 0.14, 1.8) * decay;
      const speedNorm = clamp(evSpeed ?? 0.7, 0.2, 1.6);
      const src = audioCtx.createBufferSource();
      src.buffer = targets.noiseBuffer;
      src.loop = true;

      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(clamp((2200 + speedNorm * 900) * pitch * shaping.lpfMult, 400, 9000), t0);
      bp.Q.setValueAtTime(2.6, t0);

      const env = audioCtx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(gain * 0.44, t0 + 0.02);

      const mod = audioCtx.createOscillator();
      mod.type = 'sine';
      mod.frequency.setValueAtTime(16 + speedNorm * 9, t0);
      const modDepth = audioCtx.createGain();
      modDepth.gain.setValueAtTime(gain * 0.16, t0);
      mod.connect(modDepth);
      modDepth.connect(env.gain);

      env.gain.setValueAtTime(gain * 0.36, t0 + Math.max(0.03, dur - 0.05));
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      src.connect(bp);
      bp.connect(env);
      wireOutput(env, revAmt * 0.5);
      src.start(t0, 0.33, dur + 0.03);
      src.stop(t0 + dur + 0.04);
      mod.start(t0);
      mod.stop(t0 + dur + 0.04);
      targets.activeNodes.push(src, mod);
      break;
    }
    case 'brushSwish': {
      const dur = (layerDuration ?? 0.24) * decay;
      makeNoise('bandpass', 520, 1750, 1.4, dur, gain * 0.52, dur * 0.25, 0.83);
      break;
    }
    case 'inkDrop': {
      const dur = 0.085 * decay;
      makeOsc('sine', 940, 410, dur, gain * 0.52, 0.003);
      makeOsc('sine', 1750, 2150, dur * 0.45, gain * 0.22, 0.002);
      break;
    }
    case 'zap': {
      const dur = 0.085 * decay;
      makeOsc('sawtooth', 520, 130, dur, gain * 0.34, 0.002);
      makeNoise('highpass', 2400, 1200, 1.6, dur, gain * 0.5, 0.002, 0.44);
      break;
    }
    case 'flicker': {
      const pulses = [0, 0.038, 0.072];
      for (const pOff of pulses) {
        const subStart = t0 + pOff;
        const pDur = 0.028 * decay;
        const osc = audioCtx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(clamp(160 * pitch, 60, 1200), subStart);
        const bp = audioCtx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(clamp(1900 * pitch * shaping.lpfMult, 300, 8000), subStart);
        bp.Q.setValueAtTime(2.0, subStart);
        const env = audioCtx.createGain();
        env.gain.setValueAtTime(0.0001, subStart);
        env.gain.linearRampToValueAtTime(gain * 0.36, subStart + 0.002);
        env.gain.exponentialRampToValueAtTime(0.0001, subStart + pDur);
        osc.connect(bp);
        bp.connect(env);
        wireOutput(env, revAmt);
        osc.start(subStart);
        osc.stop(subStart + pDur + 0.01);
        targets.activeNodes.push(osc);
      }
      break;
    }
    case 'hum': {
      const dur = clamp(layerDuration ?? evDuration ?? 0.5, 0.15, 3.0) * decay;
      const osc1 = audioCtx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(clamp(120 * pitch, 50, 480), t0);
      const osc2 = audioCtx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(clamp(240 * pitch, 100, 960), t0);
      const lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(480, t0);
      const env = audioCtx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(gain * 0.25, t0 + 0.05);
      env.gain.setValueAtTime(gain * 0.25, t0 + Math.max(0.06, dur - 0.06));
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc1.connect(lp);
      osc2.connect(lp);
      lp.connect(env);
      wireOutput(env, 0);
      osc1.start(t0);
      osc1.stop(t0 + dur + 0.02);
      osc2.start(t0);
      osc2.stop(t0 + dur + 0.02);
      targets.activeNodes.push(osc1, osc2);
      break;
    }
    case 'crtOn': {
      const dur = 0.26 * decay;
      makeOsc('triangle', 160, 62, 0.06, gain * 0.55, 0.003);
      makeOsc('sine', 1900, 6400, dur, gain * 0.28, 0.02, Math.max(revAmt, 0.15));
      break;
    }
    case 'crtOff': {
      const dur = 0.22 * decay;
      makeOsc('sine', 5200, 170, dur, gain * 0.32, 0.003, revAmt);
      makeOsc('triangle', 120, 48, 0.06, gain * 0.45, 0.003);
      break;
    }
    case 'beep': {
      const dur = 0.085 * decay;
      makeOsc('sine', 1050, 1050, dur, gain * 0.45, 0.003);
      break;
    }
    case 'digitalBlip': {
      const dur = 0.058 * decay;
      makeOsc('square', 880, 1320, dur, gain * 0.24, 0.002);
      break;
    }
    case 'shutter': {
      const offsets = [0, 0.044];
      const freqs = [2600, 3200];
      for (let i = 0; i < offsets.length; i++) {
        const subSrc = audioCtx.createBufferSource();
        subSrc.buffer = targets.noiseBuffer;
        const bp = audioCtx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(clamp(freqs[i] * pitch * shaping.lpfMult, 400, 11000), t0 + offsets[i]);
        bp.Q.setValueAtTime(3.0, t0 + offsets[i]);
        const env = audioCtx.createGain();
        env.gain.setValueAtTime(0.0001, t0 + offsets[i]);
        env.gain.linearRampToValueAtTime(gain * (i === 0 ? 0.58 : 0.46), t0 + offsets[i] + 0.002);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + offsets[i] + 0.024 * decay);
        subSrc.connect(bp);
        bp.connect(env);
        wireOutput(env, revAmt * 0.4);
        subSrc.start(t0 + offsets[i], 0.1 + i * 0.17, 0.03 * decay);
        subSrc.stop(t0 + offsets[i] + 0.03 * decay);
        targets.activeNodes.push(subSrc);
      }
      makeOsc('triangle', 190, 68, 0.04 * decay, gain * 0.5, 0.002);
      break;
    }
    case 'flutter': {
      const dur = 0.18 * decay;
      const src = audioCtx.createBufferSource();
      src.buffer = targets.noiseBuffer;
      src.loop = true;
      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(clamp(920 * pitch * shaping.lpfMult, 250, 4200), t0);
      bp.Q.setValueAtTime(1.5, t0);
      const env = audioCtx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(gain * 0.44, t0 + 0.025);
      const lfo = audioCtx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(19 * pitch, t0);
      const lfoGain = audioCtx.createGain();
      lfoGain.gain.setValueAtTime(gain * 0.2, t0);
      lfo.connect(lfoGain);
      lfoGain.connect(env.gain);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(bp);
      bp.connect(env);
      wireOutput(env, revAmt);
      src.start(t0, 0.25, dur + 0.03);
      src.stop(t0 + dur + 0.04);
      lfo.start(t0);
      lfo.stop(t0 + dur + 0.04);
      targets.activeNodes.push(src, lfo);
      break;
    }
    case 'heartbeat': {
      const lubDur = 0.14 * decay;
      makeOsc('sine', 72, 36, lubDur, gain * 0.72, 0.008);
      const dubOsc = audioCtx.createOscillator();
      dubOsc.type = 'sine';
      const dStart = t0 + 0.16;
      dubOsc.frequency.setValueAtTime(clamp(64 * pitch, 24, 240), dStart);
      dubOsc.frequency.exponentialRampToValueAtTime(clamp(32 * pitch, 20, 180), dStart + lubDur * 0.9);
      const dEnv = audioCtx.createGain();
      dEnv.gain.setValueAtTime(0.0001, dStart);
      dEnv.gain.linearRampToValueAtTime(gain * 0.54, dStart + 0.008);
      dEnv.gain.exponentialRampToValueAtTime(0.0001, dStart + lubDur);
      dubOsc.connect(dEnv);
      wireOutput(dEnv, revAmt);
      dubOsc.start(dStart);
      dubOsc.stop(dStart + lubDur + 0.02);
      targets.activeNodes.push(dubOsc);
      break;
    }
    case 'success': {
      const notes = [587.33, 880]; // D5 -> A5 warm positive interval
      for (let i = 0; i < notes.length; i++) {
        const subT = t0 + i * 0.085;
        const subDur = 0.36 * decay;
        const osc = audioCtx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(clamp(notes[i] * pitch, 80, 12000), subT);
        const env = audioCtx.createGain();
        env.gain.setValueAtTime(0.0001, subT);
        env.gain.linearRampToValueAtTime(gain * 0.52, subT + 0.008);
        env.gain.exponentialRampToValueAtTime(0.0001, subT + subDur);
        osc.connect(env);
        wireOutput(env, Math.max(revAmt, 0.25));
        osc.start(subT);
        osc.stop(subT + subDur + 0.02);
        targets.activeNodes.push(osc);
      }
      break;
    }
    case 'wrong': {
      const notes = [330, 261.63]; // gentle descending tone (soft, never harsh buzzer)
      for (let i = 0; i < notes.length; i++) {
        const subT = t0 + i * 0.095;
        const subDur = 0.24 * decay;
        const osc = audioCtx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(clamp(notes[i] * pitch, 60, 4000), subT);
        const lp = audioCtx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(900, subT);
        const env = audioCtx.createGain();
        env.gain.setValueAtTime(0.0001, subT);
        env.gain.linearRampToValueAtTime(gain * 0.44, subT + 0.01);
        env.gain.exponentialRampToValueAtTime(0.0001, subT + subDur);
        osc.connect(lp);
        lp.connect(env);
        wireOutput(env, revAmt * 0.5);
        osc.start(subT);
        osc.stop(subT + subDur + 0.02);
        targets.activeNodes.push(osc);
      }
      break;
    }
    case 'swell': {
      const dur = clamp(layerDuration ?? evDuration ?? 0.52, 0.2, 2.0) * decay;
      makeOsc('sine', 293.66, 293.66, dur, gain * 0.36, dur * 0.48, Math.max(revAmt, 0.28));
      makeOsc('sine', 440, 440, dur, gain * 0.24, dur * 0.5, Math.max(revAmt, 0.28));
      makeNoise('bandpass', 480, 1250, 1.4, dur, gain * 0.26, dur * 0.48, 0.55, Math.max(revAmt, 0.28));
      break;
    }
    case 'shimmer': {
      const dur = clamp(layerDuration ?? 0.48, 0.2, 1.5) * decay;
      makeOsc('sine', 1174.66, 1180, dur, gain * 0.3, dur * 0.22, Math.max(revAmt, 0.34));
      makeOsc('sine', 1760, 1752, dur * 0.9, gain * 0.22, dur * 0.26, Math.max(revAmt, 0.34));
      makeOsc('sine', 2637, 2644, dur * 0.75, gain * 0.14, dur * 0.3, Math.max(revAmt, 0.34));
      break;
    }
  }
}

/**
 * Unified Web Audio sound graph builder used by BOTH:
 * 1) Live preview playback (AudioContext, scheduled from current playhead)
 * 2) Offline MP4 audio mix (OfflineAudioContext 48 kHz stereo)
 */
export function buildSoundGraph(
  audioCtx: BaseAudioContext,
  profile: StyleSfxProfile,
  events: SoundEvent[],
  params: BuildSoundGraphParams
): SoundGraphHandle {
  const settings = params.settings || DEFAULT_SOUND_SETTINGS;
  const auditionOnly = Boolean(params.auditionOnly);
  if (!auditionOnly && !settings.enabled) {
    return { stop: () => {}, scheduledCount: 0 };
  }

  const volume = clamp(settings.volume ?? 0.6, 0.05, 1.0);
  const intensityScale =
    settings.intensity === 'light'
      ? 0.72
      : settings.intensity === 'full'
        ? 1.15
        : 1.0;

  // Keep master ceiling calibrated safely below -3 dBFS (~0.707)
  const masterLevel = clamp(volume * intensityScale * 0.61, 0.01, SFX_PEAK_CEILING_LINEAR);
  const seed = typeof params.seed === 'number' && Number.isFinite(params.seed) ? params.seed : 4242;
  const cursorSec = Math.max(0, params.playbackCursorSec ?? 0);
  const totalDur =
    typeof params.totalDurationSec === 'number' && params.totalDurationSec > 0
      ? params.totalDurationSec
      : undefined;
  const offset = clamp(settings.offset ?? 0, -0.3, 0.3);
  const now = audioCtx.currentTime;

  const masterGain = audioCtx.createGain();
  masterGain.gain.setValueAtTime(masterLevel, now);
  if (totalDur !== undefined && totalDur > cursorSec + 0.04) {
    const remaining = totalDur - cursorSec;
    const fadeStart = now + Math.max(0.01, remaining - 0.04);
    masterGain.gain.setValueAtTime(masterLevel, fadeStart);
    masterGain.gain.linearRampToValueAtTime(0.0001, now + remaining);
  }
  masterGain.connect(audioCtx.destination);

  // Limiter compressor before master gain to prevent additive peak clipping
  const limiter = audioCtx.createDynamicsCompressor();
  limiter.threshold.setValueAtTime(-12, now);
  limiter.knee.setValueAtTime(6, now);
  limiter.ratio.setValueAtTime(12, now);
  limiter.attack.setValueAtTime(0.002, now);
  limiter.release.setValueAtTime(0.12, now);
  limiter.connect(masterGain);

  // Gentle 12 kHz low-pass on master bus for clean warm transients
  const masterLpf = audioCtx.createBiquadFilter();
  masterLpf.type = 'lowpass';
  masterLpf.frequency.setValueAtTime(12000, now);
  masterLpf.Q.setValueAtTime(0.7, now);
  masterLpf.connect(limiter);

  // Dry + short generated-impulse reverb return
  const reverbBuffer = createSeededReverbImpulse(audioCtx, 0.72, combineSeed(seed, 9103));
  const convolver = audioCtx.createConvolver();
  convolver.buffer = reverbBuffer;
  const reverbReturn = audioCtx.createGain();
  reverbReturn.gain.setValueAtTime(0.38, now);
  convolver.connect(reverbReturn);
  reverbReturn.connect(masterLpf);

  const noiseBuffer = createSeededNoiseBuffer(audioCtx, 1.5, combineSeed(seed, 9001));
  const activeNodes: AudioScheduledSourceNode[] = [];
  const targets: SynthBusTargets = {
    dry: masterLpf,
    reverb: convolver,
    noiseBuffer,
    activeNodes,
  };

  const clipSpans = params.clipAudioSpans || [];
  let scheduledCount = 0;

  // Optional quiet neon hum between power on and power off
  if (
    profile.steadyHumGain &&
    profile.steadyHumGain > 0 &&
    settings.categories?.transitions !== false
  ) {
    const powerOn = events.find((e) => e.type === 'power' && e.variantHint !== 'off');
    const powerOff = events.find((e) => e.type === 'power' && e.variantHint === 'off');
    const humStartScene = Math.max(0, (powerOn?.t ?? 0.25) + offset);
    const humEndScene = Math.max(
      humStartScene + 0.2,
      (powerOff?.t ?? (totalDur ? totalDur - 0.3 : 4.5)) + offset
    );
    if (humEndScene > cursorSec + 0.05) {
      const startRel = Math.max(0, humStartScene - cursorSec);
      const endRel = Math.max(startRel + 0.08, humEndScene - cursorSec);
      schedulePrimitiveSound(
        audioCtx,
        targets,
        'hum',
        now + startRel,
        1.0,
        profile.steadyHumGain,
        1.0,
        0,
        settings.variant,
        endRel - startRel
      );
    }
  }

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const category = getSoundEventCategory(ev.type);
    if (settings.categories && settings.categories[category] === false) {
      continue;
    }

    // Optional direct clip-audio attenuation if raw unprotected events were passed with clipAudioSpans
    let clipMult = 1.0;
    if (clipSpans.length > 0) {
      const inClip = clipSpans.some((sp) => ev.t >= sp.start && ev.t <= sp.end);
      if (inClip) {
        if (!CLIP_AUDIO_ALLOWED_EVENT_TYPES.has(ev.type)) {
          continue;
        }
        clipMult = 0.501; // -6 dB
      }
    }

    const sceneT = Math.max(0, ev.t + offset);
    if (sceneT < cursorSec - 0.025) {
      continue;
    }
    if (totalDur !== undefined && sceneT >= totalDur - 0.008) {
      continue;
    }

    const layers = resolveLayersForEvent(profile, ev);
    const relTime = Math.max(0, sceneT - cursorSec);

    // Subtle horizontal stereo panning mapped to [-0.35, +0.35]
    const panVal = clamp((clamp(ev.x ?? 0.5, 0, 1) - 0.5) * 0.7, -0.35, 0.35);
    let eventDryNode: AudioNode = masterLpf;
    if (typeof audioCtx.createStereoPanner === 'function') {
      const panner = audioCtx.createStereoPanner();
      panner.pan.setValueAtTime(panVal, now + relTime);
      panner.connect(masterLpf);
      eventDryNode = panner;
    }

    const eventTargets: SynthBusTargets = {
      dry: eventDryNode,
      reverb: convolver,
      noiseBuffer,
      activeNodes,
    };

    for (let li = 0; li < layers.length; li++) {
      const layer = layers[li];
      const layerTime = now + relTime + Math.max(0, layer.delay ?? 0);
      const rng = mulberry32(combineSeed(seed, i * 131 + li * 17 + 7));
      const { pitch, gain, decay } = computeLayerPitchAndGain(
        ev,
        layer,
        rng,
        settings.variant || 'default'
      );

      schedulePrimitiveSound(
        audioCtx,
        eventTargets,
        layer.primitive,
        layerTime,
        pitch,
        gain * clipMult,
        decay,
        layer.reverb ?? 0,
        settings.variant || 'default',
        ev.duration,
        ev.speed,
        layer.duration
      );
    }
    scheduledCount++;
  }

  return {
    scheduledCount,
    stop: () => {
      for (const node of activeNodes) {
        try {
          node.stop();
          node.disconnect();
        } catch {
          // Ignore already stopped nodes
        }
      }
      try {
        convolver.disconnect();
        reverbReturn.disconnect();
        masterLpf.disconnect();
        limiter.disconnect();
        masterGain.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    },
  };
}

/**
 * Builds a smooth per-sample music ducking envelope (-4 dB under active SFX events)
 * when `duckMusic` is enabled.
 */
export function computeMusicDuckingEnvelope(
  events: SoundEvent[],
  settings: SoundSettings,
  totalSamples: number,
  sampleRate: number
): Float32Array {
  const env = new Float32Array(totalSamples);
  env.fill(1.0);
  if (!settings.enabled || !settings.duckMusic || events.length === 0) {
    return env;
  }

  const offset = clamp(settings.offset ?? 0, -0.3, 0.3);
  const attackSamples = Math.max(1, Math.round(0.025 * sampleRate));
  const releaseSamples = Math.max(1, Math.round(0.22 * sampleRate));

  for (const ev of events) {
    const cat = getSoundEventCategory(ev.type);
    if (settings.categories && settings.categories[cat] === false) continue;

    const tSec = Math.max(0, ev.t + offset);
    const holdDur = Math.max(0.14, ev.duration || 0.2);
    const sStart = clamp(Math.floor(tSec * sampleRate), 0, totalSamples - 1);
    const sHoldEnd = clamp(Math.ceil((tSec + holdDur) * sampleRate), sStart, totalSamples - 1);
    const sAttackStart = Math.max(0, sStart - attackSamples);
    const sReleaseEnd = Math.min(totalSamples - 1, sHoldEnd + releaseSamples);

    for (let i = sAttackStart; i < sStart; i++) {
      const p = (i - sAttackStart) / attackSamples;
      const g = 1.0 - (1.0 - MUSIC_DUCK_GAIN_LINEAR) * p;
      if (g < env[i]) env[i] = g;
    }
    for (let i = sStart; i <= sHoldEnd; i++) {
      if (MUSIC_DUCK_GAIN_LINEAR < env[i]) env[i] = MUSIC_DUCK_GAIN_LINEAR;
    }
    for (let i = sHoldEnd + 1; i <= sReleaseEnd; i++) {
      const p = (i - sHoldEnd) / releaseSamples;
      const g = MUSIC_DUCK_GAIN_LINEAR + (1.0 - MUSIC_DUCK_GAIN_LINEAR) * p;
      if (g < env[i]) env[i] = g;
    }
  }

  return env;
}

export interface FlyerCricketAudioConfig {
  enabled: boolean;
  preset: FlyerCricketPresetId;
  volume: number;
}

interface CricketAcousticProfile {
  salt: number;
  baseFreqHz: number;
  altFreqHz?: number;
  harmonicRatio: number;
  pulsesMin: number;
  pulsesMax: number;
  pulseDurSec: number;
  pulseGapSec: number;
  minRestSec: number;
  maxRestSec: number;
  lowpassHz: number;
  reverbWet: number;
  breezeLevel: number;
  voiceGain: number;
  panBase: number;
  dualAlternating: boolean;
  bedTrillHz: number;
  bedAltTrillHz: number;
  bedLevel: number;
}

const CRICKET_ACOUSTIC_PROFILES: Record<FlyerCricketPresetId, CricketAcousticProfile> = {
  distant_soft: {
    salt: 4111,
    baseFreqHz: 3620,
    harmonicRatio: 0.055,
    pulsesMin: 5,
    pulsesMax: 7,
    pulseDurSec: 0.025,
    pulseGapSec: 0.017,
    minRestSec: 0.34,
    maxRestSec: 0.54,
    lowpassHz: 4350,
    reverbWet: 0.32,
    breezeLevel: 0.015,
    voiceGain: 0.145,
    panBase: 0.16,
    dualAlternating: false,
    bedTrillHz: 24,
    bedAltTrillHz: 20,
    bedLevel: 0.13,
  },
  damp_forest: {
    salt: 5237,
    baseFreqHz: 3980,
    altFreqHz: 3740,
    harmonicRatio: 0.07,
    pulsesMin: 5,
    pulsesMax: 8,
    pulseDurSec: 0.021,
    pulseGapSec: 0.015,
    minRestSec: 0.28,
    maxRestSec: 0.44,
    lowpassHz: 4750,
    reverbWet: 0.44,
    breezeLevel: 0.024,
    voiceGain: 0.135,
    panBase: 0.26,
    dualAlternating: true,
    bedTrillHz: 26,
    bedAltTrillHz: 22,
    bedLevel: 0.135,
  },
  midnight_calm: {
    salt: 6793,
    baseFreqHz: 3260,
    harmonicRatio: 0.042,
    pulsesMin: 4,
    pulsesMax: 6,
    pulseDurSec: 0.028,
    pulseGapSec: 0.02,
    minRestSec: 0.42,
    maxRestSec: 0.64,
    lowpassHz: 3800,
    reverbWet: 0.36,
    breezeLevel: 0.013,
    voiceGain: 0.14,
    panBase: -0.12,
    dualAlternating: false,
    bedTrillHz: 21,
    bedAltTrillHz: 18,
    bedLevel: 0.128,
  },
};

/**
 * Generates a seamlessly looping 3.0s stereo AudioBuffer containing a soft,
 * uninterrupted nocturnal cricket trill chorus (3 gently detuned overlapping voices
 * with out-of-phase slow breathing swells and silky wing-stridulation micro-pulses).
 * All frequencies are quantized to exact integer cycles over loopDurSec for click-free looping.
 */
function createContinuousCricketBedBuffer(
  audioCtx: BaseAudioContext,
  profile: CricketAcousticProfile,
  seed: number
): { buffer: AudioBuffer; loopDurSec: number } {
  const loopDurSec = 3.0;
  const sampleRate = audioCtx.sampleRate;
  const length = Math.max(1, Math.floor(loopDurSec * sampleRate));
  const buffer = audioCtx.createBuffer(2, length, sampleRate);
  const chL = buffer.getChannelData(0);
  const chR = buffer.getChannelData(1);

  const rng = mulberry32(combineSeed(seed, profile.salt + 313));
  const quantize = (hz: number) => Math.max(1, Math.round(hz * loopDurSec)) / loopDurSec;
  const twoPi = Math.PI * 2;

  // Voice 1: primary gentle continuous trill
  const f1 = quantize(profile.baseFreqHz * 0.992);
  const trill1 = quantize(profile.bedTrillHz);
  const swell1 = 2 / loopDurSec;
  const p1 = rng() * twoPi;
  const pan1 = clamp(profile.panBase, -0.55, 0.55);
  const g1L = Math.cos(((pan1 + 1) * Math.PI) / 4);
  const g1R = Math.sin(((pan1 + 1) * Math.PI) / 4);

  // Voice 2: slightly detuned companion distant cricket swelling in antiphase so there are zero silent gaps
  const f2 = quantize(profile.altFreqHz ?? profile.baseFreqHz * 0.942);
  const trill2 = quantize(profile.bedAltTrillHz);
  const swell2 = 2 / loopDurSec;
  const p2 = rng() * twoPi;
  const pan2 = clamp(-profile.panBase * 0.95, -0.55, 0.55);
  const g2L = Math.cos(((pan2 + 1) * Math.PI) / 4);
  const g2R = Math.sin(((pan2 + 1) * Math.PI) / 4);

  // Voice 3: subtle distant velvet shimmer adding natural nocturnal depth
  const f3 = quantize(profile.baseFreqHz * 1.036);
  const trill3 = quantize(profile.bedAltTrillHz + 3);
  const swell3 = 1 / loopDurSec;
  const p3 = rng() * twoPi;

  const h2 = profile.harmonicRatio;
  const invSr = 1 / sampleRate;

  for (let i = 0; i < length; i++) {
    const t = i * invSr;
    const drift = Math.sin(twoPi * (1 / loopDurSec) * t) * 0.0022;

    // Silky raised-sine stridulation micro-pulses (never harsh square clicks)
    const raw1 = 0.5 + 0.5 * Math.sin(twoPi * trill1 * t + p1);
    const pulse1 = 0.24 + 0.76 * (raw1 * raw1 * 0.72 + raw1 * 0.28);
    const breath1 = 0.58 + 0.42 * (0.5 + 0.5 * Math.sin(twoPi * swell1 * t));
    const phase1 = twoPi * f1 * t + drift * 1.6;
    const v1 = (Math.sin(phase1) + h2 * Math.sin(phase1 * 2)) * pulse1 * breath1 * 0.52;

    const raw2 = 0.5 + 0.5 * Math.sin(twoPi * trill2 * t + p2);
    const pulse2 = 0.26 + 0.74 * (raw2 * raw2 * 0.7 + raw2 * 0.3);
    const breath2 = 0.54 + 0.46 * (0.5 + 0.5 * Math.sin(twoPi * swell2 * t + Math.PI));
    const phase2 = twoPi * f2 * t - drift * 1.4;
    const v2 = (Math.sin(phase2) + h2 * 0.85 * Math.sin(phase2 * 2)) * pulse2 * breath2 * 0.44;

    const raw3 = 0.5 + 0.5 * Math.sin(twoPi * trill3 * t + p3);
    const pulse3 = 0.3 + 0.7 * (raw3 * raw3);
    const breath3 = 0.5 + 0.5 * (0.5 + 0.5 * Math.sin(twoPi * swell3 * t + Math.PI * 0.62));
    const phase3 = twoPi * f3 * t + drift * 0.9;
    const v3 = Math.sin(phase3) * pulse3 * breath3 * 0.2;

    chL[i] = v1 * g1L + v2 * g2L + v3 * 0.72;
    chR[i] = v1 * g1R + v2 * g2R + v3 * 0.68;
  }

  return { buffer, loopDurSec };
}

/**
 * Deterministic Web Audio synthesizer for the 3 calm continuous night cricket sound presets.
 * Used identically during live preview playback, instant sound auditions, and offline MP4 export.
 */
export function buildFlyerCricketGraph(
  audioCtx: BaseAudioContext,
  config: FlyerCricketAudioConfig,
  totalDurationSec: number,
  seed: number = 1042,
  playbackCursorSec: number = 0,
  options?: { auditionOnly?: boolean }
): { stop: () => void; setVolume: (nextVol: number) => void; scheduledChirpCount: number } {
  const safeVol = resolveFlyerCricketVolume(config.volume);
  if (!config.enabled || safeVol <= 0.005 || totalDurationSec <= 0.05) {
    return { stop: () => {}, setVolume: () => {}, scheduledChirpCount: 0 };
  }

  const preset = resolveFlyerCricketPreset(config.preset);
  const profile = CRICKET_ACOUSTIC_PROFILES[preset];
  const auditionOnly = Boolean(options?.auditionOnly);
  const effectiveEndSec = auditionOnly
    ? Math.min(totalDurationSec, playbackCursorSec + 2.8)
    : totalDurationSec;
  const remainingSec = Math.max(0.12, effectiveEndSec - playbackCursorSec);

  const masterGain = audioCtx.createGain();
  const now = audioCtx.currentTime;
  const fadeInSec = auditionOnly ? 0.12 : Math.min(0.32, remainingSec * 0.2);
  const fadeOutSec = auditionOnly ? 0.36 : Math.min(0.45, remainingSec * 0.22);

  masterGain.gain.setValueAtTime(0.0001, now);
  masterGain.gain.linearRampToValueAtTime(safeVol, now + fadeInSec);
  if (remainingSec > fadeInSec + fadeOutSec + 0.02) {
    masterGain.gain.setValueAtTime(safeVol, now + remainingSec - fadeOutSec);
  }
  masterGain.gain.linearRampToValueAtTime(0.0001, now + remainingSec);
  masterGain.connect(audioCtx.destination);

  // Air-absorption low-pass filter keeping the cricket warm and soft on the ear
  const airFilter = audioCtx.createBiquadFilter();
  airFilter.type = 'lowpass';
  airFilter.frequency.setValueAtTime(profile.lowpassHz, now);
  airFilter.Q.setValueAtTime(0.7, now);
  airFilter.connect(masterGain);

  const reverbBuffer = createSeededReverbImpulse(audioCtx, 0.95, combineSeed(seed, profile.salt));
  const convolver = audioCtx.createConvolver();
  convolver.buffer = reverbBuffer;
  const wetGain = audioCtx.createGain();
  wetGain.gain.value = profile.reverbWet;
  convolver.connect(wetGain);
  wetGain.connect(airFilter);

  const activeNodes: AudioScheduledSourceNode[] = [];

  // Ultra-subtle nocturnal breeze bed so the night atmosphere feels deep and natural
  const noiseBuffer = createSeededNoiseBuffer(audioCtx, 1.5, combineSeed(seed, profile.salt + 99));
  const breezeSrc = audioCtx.createBufferSource();
  breezeSrc.buffer = noiseBuffer;
  breezeSrc.loop = true;

  const breezeFilter = audioCtx.createBiquadFilter();
  breezeFilter.type = 'lowpass';
  breezeFilter.frequency.setValueAtTime(340, now);
  breezeFilter.Q.setValueAtTime(0.6, now);

  const breezeGain = audioCtx.createGain();
  breezeGain.gain.setValueAtTime(auditionOnly ? profile.breezeLevel * 0.7 : profile.breezeLevel, now);

  breezeSrc.connect(breezeFilter);
  breezeFilter.connect(breezeGain);
  breezeGain.connect(masterGain);
  breezeSrc.start(now);
  breezeSrc.stop(now + remainingSec + 0.05);
  activeNodes.push(breezeSrc);

  // Continuous, calm nocturnal cricket trill bed (uninterrupted gentle buzz across entire clip)
  const { buffer: cricketBedBuffer, loopDurSec } = createContinuousCricketBedBuffer(
    audioCtx,
    profile,
    seed
  );
  const cricketBedSrc = audioCtx.createBufferSource();
  cricketBedSrc.buffer = cricketBedBuffer;
  cricketBedSrc.loop = true;

  const cricketBedGain = audioCtx.createGain();
  cricketBedGain.gain.setValueAtTime(profile.bedLevel, now);
  cricketBedSrc.connect(cricketBedGain);
  cricketBedGain.connect(airFilter);
  cricketBedGain.connect(convolver);

  const bedOffset = ((playbackCursorSec % loopDurSec) + loopDurSec) % loopDurSec;
  cricketBedSrc.start(now, bedOffset);
  cricketBedSrc.stop(now + remainingSec + 0.05);
  activeNodes.push(cricketBedSrc);

  // Build deterministic timeline of gentle, continuous rhythmic cricket trills across [0, effectiveEndSec]
  const rng = mulberry32(combineSeed(seed, profile.salt + 17));
  const firstChirpSceneTime = auditionOnly
    ? playbackCursorSec + 0.04
    : 0.1 + rng() * 0.14;

  interface ChirpEvent {
    sceneTime: number;
    freqHz: number;
    pulses: number;
    pan: number;
    ampScale: number;
  }

  const chirps: ChirpEvent[] = [];
  let cursor = firstChirpSceneTime;
  let idx = 0;
  const loopLimitSec = effectiveEndSec - 0.08;
  while (cursor < loopLimitSec) {
    const useAlt = profile.dualAlternating && Boolean(profile.altFreqHz) && idx % 2 === 1;
    const baseF = useAlt ? profile.altFreqHz! : profile.baseFreqHz;
    const freqJitter = 1 + (rng() - 0.5) * 0.02;
    const pulses =
      profile.pulsesMin === profile.pulsesMax
        ? profile.pulsesMin
        : profile.pulsesMin + Math.floor(rng() * (profile.pulsesMax - profile.pulsesMin + 1));
    const pan = useAlt
      ? -profile.panBase
      : profile.panBase + (rng() - 0.5) * 0.14;
    const ampScale = 0.82 + rng() * 0.28;

    chirps.push({
      sceneTime: cursor,
      freqHz: baseF * freqJitter,
      pulses,
      pan: clamp(pan, -0.6, 0.6),
      ampScale,
    });

    const stepDur = profile.pulseDurSec + profile.pulseGapSec;
    const chirpBodyDur = pulses * stepDur;
    const rest = profile.minRestSec + rng() * (profile.maxRestSec - profile.minRestSec);
    const secondaryEchoGap =
      profile.dualAlternating && idx % 2 === 0
        ? Math.max(0.18, chirpBodyDur * 0.72 + rng() * 0.14)
        : chirpBodyDur + rest;
    cursor += secondaryEchoGap;
    idx++;
  }

  let scheduledChirpCount = 0;
  for (const chirp of chirps) {
    const stepDur = profile.pulseDurSec + profile.pulseGapSec;
    const totalChirpDur = chirp.pulses * stepDur + 0.03;
    if (chirp.sceneTime + totalChirpDur < playbackCursorSec) {
      continue;
    }
    if (chirp.sceneTime >= effectiveEndSec - 0.04) {
      continue;
    }

    const relDelay = Math.max(0.005, chirp.sceneTime - playbackCursorSec);
    const startT = now + relDelay;
    const stopT = startT + totalChirpDur;

    // Primary resonant stridulation carrier + faint natural 2nd harmonic
    const osc1 = audioCtx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(chirp.freqHz, startT);
    // Subtle organic pitch droop across the trill like real wing deceleration
    osc1.frequency.linearRampToValueAtTime(chirp.freqHz * 0.992, stopT);

    const osc2 = audioCtx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(chirp.freqHz * 2, startT);

    const osc2Gain = audioCtx.createGain();
    osc2Gain.gain.value = profile.harmonicRatio;

    const chirpEnv = audioCtx.createGain();
    chirpEnv.gain.setValueAtTime(0.0001, startT);

    const peakAmp = profile.voiceGain * chirp.ampScale;
    for (let p = 0; p < chirp.pulses; p++) {
      const pStart = startT + p * stepDur;
      const pPeak = pStart + profile.pulseDurSec * 0.36;
      const pEnd = pStart + profile.pulseDurSec;
      // Gentle arched swell across the multi-pulse trill (soft onset and soft tail)
      const pulseCurve = 0.65 + 0.35 * Math.sin((p / Math.max(1, chirp.pulses - 1)) * Math.PI);
      chirpEnv.gain.setValueAtTime(0.0001, pStart);
      chirpEnv.gain.linearRampToValueAtTime(peakAmp * pulseCurve, pPeak);
      chirpEnv.gain.exponentialRampToValueAtTime(0.0001, pEnd);
    }

    const bandFilter = audioCtx.createBiquadFilter();
    bandFilter.type = 'bandpass';
    bandFilter.frequency.setValueAtTime(chirp.freqHz, startT);
    bandFilter.Q.setValueAtTime(1.85, startT);

    let tailNode: AudioNode = bandFilter;
    if (typeof audioCtx.createStereoPanner === 'function') {
      const panner = audioCtx.createStereoPanner();
      panner.pan.setValueAtTime(chirp.pan, startT);
      bandFilter.connect(panner);
      tailNode = panner;
    }

    osc1.connect(chirpEnv);
    osc2.connect(osc2Gain);
    osc2Gain.connect(chirpEnv);
    chirpEnv.connect(bandFilter);

    tailNode.connect(airFilter);
    tailNode.connect(convolver);

    osc1.start(startT);
    osc1.stop(stopT);
    osc2.start(startT);
    osc2.stop(stopT);

    activeNodes.push(osc1, osc2);
    scheduledChirpCount++;
  }

  return {
    scheduledChirpCount,
    setVolume: (nextVol: number) => {
      const clamped = clamp(nextVol, 0.05, 1.0);
      try {
        masterGain.gain.setTargetAtTime(clamped, audioCtx.currentTime, 0.04);
      } catch {
        masterGain.gain.value = clamped;
      }
    },
    stop: () => {
      for (const node of activeNodes) {
        try {
          node.stop();
          node.disconnect();
        } catch {
          // Ignore already stopped nodes
        }
      }
      try {
        convolver.disconnect();
        airFilter.disconnect();
        masterGain.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    },
  };
}

export interface VideoClipAudioMixConfig {
  file: File | null;
  hasAudio?: boolean;
  enabled: boolean;
  speed: number;
  volume: number;
  trimIn: number;
  trimOut: number;
  clipStartSec: number;
  clipEndSec: number;
  endBehavior: VideoEndBehavior;
}

function resampleChannelLinear(
  src: Float32Array,
  srcStartSample: number,
  srcEndSample: number,
  srcRate: number,
  dst: Float32Array,
  dstStartSample: number,
  dstLength: number,
  dstRate: number
) {
  const srcAvail = Math.max(0, srcEndSample - srcStartSample);
  if (srcAvail <= 0 || dstLength <= 0) return;
  const ratio = srcRate / dstRate;
  for (let i = 0; i < dstLength; i++) {
    const srcPos = srcStartSample + i * ratio;
    if (srcPos >= srcEndSample - 1) {
      dst[dstStartSample + i] = src[Math.max(0, srcEndSample - 1)];
    } else {
      const idx = Math.floor(srcPos);
      const frac = srcPos - idx;
      const s0 = src[clamp(idx, 0, src.length - 1)];
      const s1 = src[clamp(idx + 1, 0, src.length - 1)];
      dst[dstStartSample + i] = s0 + (s1 - s0) * frac;
    }
  }
}

async function decodeVideoClipAudioSegment(
  file: File,
  trimIn: number,
  trimOut: number,
  targetSampleRate: number
): Promise<AudioBuffer | null> {
  // Prefer mediabunny AudioBufferSink for reliable MP4/MOV/WEBM demuxing & AudioDecoder trimming
  let input: Input | null = null;
  try {
    input = new Input({
      source: new BlobSource(file),
      formats: ALL_FORMATS,
    });
    const audioTrack = await input.getPrimaryAudioTrack();
    if (!audioTrack) {
      return null;
    }
    const canDecode = await audioTrack.canDecode();
    if (canDecode) {
      const sink = new AudioBufferSink(audioTrack);
      const dur = Math.max(0.1, trimOut - trimIn);
      const totalDstSamples = Math.max(1, Math.ceil(dur * targetSampleRate));
      const offline = new OfflineAudioContext(2, totalDstSamples, targetSampleRate);
      const outBuf = offline.createBuffer(2, totalDstSamples, targetSampleRate);
      const dstL = outBuf.getChannelData(0);
      const dstR = outBuf.getChannelData(1);

      let anyWritten = false;
      const iter = sink.buffers(Math.max(0, trimIn - 0.05), trimOut + 0.05);
      try {
        for await (const wrapped of iter) {
          const b = wrapped.buffer;
          const bStart = wrapped.timestamp;
          const bEnd = bStart + wrapped.duration;
          const overlapStart = Math.max(trimIn, bStart);
          const overlapEnd = Math.min(trimOut, bEnd);
          if (overlapEnd <= overlapStart) continue;

          const srcRate = b.sampleRate;
          const srcStartIdx = clamp(Math.floor((overlapStart - bStart) * srcRate), 0, b.length);
          const srcEndIdx = clamp(Math.ceil((overlapEnd - bStart) * srcRate), srcStartIdx, b.length);
          const dstStartIdx = clamp(Math.round((overlapStart - trimIn) * targetSampleRate), 0, totalDstSamples);
          const dstCount = clamp(
            Math.round((overlapEnd - overlapStart) * targetSampleRate),
            0,
            totalDstSamples - dstStartIdx
          );
          if (dstCount > 0 && srcEndIdx > srcStartIdx) {
            const srcL = b.getChannelData(0);
            const srcR = b.getChannelData(b.numberOfChannels > 1 ? 1 : 0);
            resampleChannelLinear(srcL, srcStartIdx, srcEndIdx, srcRate, dstL, dstStartIdx, dstCount, targetSampleRate);
            resampleChannelLinear(srcR, srcStartIdx, srcEndIdx, srcRate, dstR, dstStartIdx, dstCount, targetSampleRate);
            anyWritten = true;
          }
        }
      } finally {
        await iter.return?.();
      }
      if (anyWritten) {
        return outBuf;
      }
    }
  } catch {
    // Fallback below
  } finally {
    input?.dispose();
  }

  // Fallback via OfflineAudioContext (hardware-independent, never blocked by suspended gestures or AudioContext limits)
  try {
    const arr = await file.arrayBuffer();
    const decoded = await decodeAudioBufferOffline(arr, targetSampleRate);
    if (!decoded) return null;
    const dur = Math.max(0.1, trimOut - trimIn);
    const totalDstSamples = Math.max(1, Math.ceil(dur * targetSampleRate));
    const offline = new OfflineAudioContext(2, totalDstSamples, targetSampleRate);
    const outBuf = offline.createBuffer(2, totalDstSamples, targetSampleRate);
    const srcStartIdx = clamp(Math.floor(trimIn * decoded.sampleRate), 0, decoded.length);
    const srcEndIdx = clamp(Math.ceil(trimOut * decoded.sampleRate), srcStartIdx, decoded.length);
    for (let ch = 0; ch < 2; ch++) {
      const srcCh = decoded.getChannelData(Math.min(ch, decoded.numberOfChannels - 1));
      const dstCh = outBuf.getChannelData(ch);
      resampleChannelLinear(
        srcCh,
        srcStartIdx,
        srcEndIdx,
        decoded.sampleRate,
        dstCh,
        0,
        totalDstSamples,
        targetSampleRate
      );
    }
    return outBuf;
  } catch {
    return null;
  }
}

/**
 * Decodes encoded audio bytes offline without acquiring a hardware AudioContext.
 * Safely retries with a 44.1 kHz context if the browser refuses 48 kHz OfflineAudioContext decoding.
 */
async function decodeAudioBufferOffline(
  arrayBuf: ArrayBuffer,
  preferredSampleRate: number = 48000
): Promise<AudioBuffer | null> {
  const candidates = preferredSampleRate === 44100 ? [44100, 48000] : [preferredSampleRate, 44100];
  for (const rate of candidates) {
    try {
      const offline = new OfflineAudioContext(2, 1, rate);
      const copy = arrayBuf.slice(0);
      return await offline.decodeAudioData(copy);
    } catch {
      // Try next sample rate
    }
  }
  return null;
}

/**
 * Renders the complete offline stereo audio mix (48 kHz, 2 channels) combining:
 * 1) Optional synthesized Web Audio SFX (`buildSoundGraph`) with guaranteed -3 dBFS ceiling
 * 2) Optional calm night cricket ambience in Living Creature styles
 * 3) Optional uploaded background music file (with volume + fades + optional -4 dB ducking under SFX)
 * 4) Optional video clip trimmed audio track & Gallery clip audio tracks
 * Matches the exact target video duration with a clean tail fade.
 */
export async function renderOfflineAudioMix(params: {
  targetDurationSec: number;
  soundSettings?: SoundSettings;
  soundProfile?: StyleSfxProfile;
  soundEvents?: SoundEvent[];
  musicFile: File | null;
  musicVolume: number;
  seed: number;
  videoClipAudio?: VideoClipAudioMixConfig;
  galleryVideoAudios?: VideoClipAudioMixConfig[];
  flyerCricket?: FlyerCricketAudioConfig;
}): Promise<AudioBuffer> {
  const {
    targetDurationSec,
    soundSettings,
    soundProfile,
    soundEvents,
    musicFile,
    musicVolume,
    seed,
    videoClipAudio,
    galleryVideoAudios,
    flyerCricket,
  } = params;
  const sampleRate = 48000;
  const totalSamples = Math.max(1, Math.floor(targetDurationSec * sampleRate));
  const offlineCtx = new OfflineAudioContext(2, totalSamples, sampleRate);

  const resolvedSettings = soundSettings || DEFAULT_SOUND_SETTINGS;
  const activeEvents = soundEvents || [];

  // 1. Render synthesized SFX onto an isolated offline sub-buffer so we can enforce exact -3 dBFS peak guard
  if (resolvedSettings.enabled && soundProfile && activeEvents.length > 0) {
    const sfxCtx = new OfflineAudioContext(2, totalSamples, sampleRate);
    buildSoundGraph(sfxCtx, soundProfile, activeEvents, {
      settings: resolvedSettings,
      seed,
      playbackCursorSec: 0,
      totalDurationSec: targetDurationSec,
    });
    const sfxRendered = await sfxCtx.startRendering();

    let peak = 0;
    for (let ch = 0; ch < sfxRendered.numberOfChannels; ch++) {
      const data = sfxRendered.getChannelData(ch);
      for (let i = 0; i < data.length; i++) {
        const a = Math.abs(data[i]);
        if (a > peak) peak = a;
      }
    }
    if (peak > SFX_PEAK_CEILING_LINEAR && peak > 0) {
      const scale = SFX_PEAK_CEILING_LINEAR / peak;
      for (let ch = 0; ch < sfxRendered.numberOfChannels; ch++) {
        const data = sfxRendered.getChannelData(ch);
        for (let i = 0; i < data.length; i++) {
          data[i] *= scale;
        }
      }
    }

    const sfxSrc = offlineCtx.createBufferSource();
    sfxSrc.buffer = sfxRendered;
    sfxSrc.connect(offlineCtx.destination);
    sfxSrc.start(0);
  }

  // 1b. Schedule optional calm night cricket audio in Living Creature styles
  if (flyerCricket?.enabled) {
    buildFlyerCricketGraph(offlineCtx, flyerCricket, targetDurationSec, seed, 0);
  }

  // 2. Decode and mix optional uploaded background music file (with optional -4 dB ducking under SFX)
  if (musicFile) {
    try {
      const arrayBuf = await musicFile.arrayBuffer();
      const decoded = await decodeAudioBufferOffline(arrayBuf, sampleRate);
      if (!decoded) {
        throw new Error('OfflineAudioContext.decodeAudioData failed for background music');
      }

      const musicBuffer = offlineCtx.createBuffer(2, totalSamples, sampleRate);
      const fadeInSamples = Math.floor(Math.min(1.0, targetDurationSec * 0.2) * sampleRate);
      const fadeOutSamples = Math.floor(Math.min(1.2, targetDurationSec * 0.25) * sampleRate);
      const fadeOutStart = totalSamples - fadeOutSamples;
      const rateRatio = decoded.sampleRate / sampleRate;
      const duckEnv = computeMusicDuckingEnvelope(
        activeEvents,
        resolvedSettings,
        totalSamples,
        sampleRate
      );

      for (let ch = 0; ch < 2; ch++) {
        const srcCh = decoded.getChannelData(Math.min(ch, decoded.numberOfChannels - 1));
        const dstCh = musicBuffer.getChannelData(ch);
        const srcLen = srcCh.length;
        for (let i = 0; i < totalSamples; i++) {
          let raw = 0;
          if (srcLen > 0) {
            const srcPos = (i * rateRatio) % srcLen;
            const i0 = Math.floor(srcPos) % srcLen;
            const i1 = (i0 + 1) % srcLen;
            const frac = srcPos - Math.floor(srcPos);
            raw = srcCh[i0] + (srcCh[i1] - srcCh[i0]) * frac;
          }
          let env = clamp(musicVolume, 0, 1) * duckEnv[i];
          if (i < fadeInSamples && fadeInSamples > 0) {
            env *= i / fadeInSamples;
          } else if (i > fadeOutStart && fadeOutSamples > 0) {
            env *= (totalSamples - i) / fadeOutSamples;
          }
          dstCh[i] = raw * env;
        }
      }

      const musicSource = offlineCtx.createBufferSource();
      musicSource.buffer = musicBuffer;
      musicSource.connect(offlineCtx.destination);
      musicSource.start(0);
    } catch (err) {
      console.warn('Could not decode background music file during offline mix:', err);
    }
  }

  // 3. Decode and mix optional video clip audio (supports trim, speed 0.5..2.0, volume, and loop/freeze)
  if (
    videoClipAudio &&
    videoClipAudio.file &&
    videoClipAudio.enabled &&
    videoClipAudio.hasAudio !== false &&
    videoClipAudio.volume > 0.001
  ) {
    try {
      const trimmedSeg = await decodeVideoClipAudioSegment(
        videoClipAudio.file,
        Math.max(0, videoClipAudio.trimIn),
        Math.max(videoClipAudio.trimIn + 0.1, videoClipAudio.trimOut),
        sampleRate
      );
      if (trimmedSeg && trimmedSeg.length > 0) {
        const mixBuf = offlineCtx.createBuffer(2, totalSamples, sampleRate);
        const startIdx = clamp(Math.floor(videoClipAudio.clipStartSec * sampleRate), 0, totalSamples);
        const endIdx = clamp(Math.floor(videoClipAudio.clipEndSec * sampleRate), startIdx, totalSamples);
        const segLen = trimmedSeg.length;
        const speed = clamp(videoClipAudio.speed ?? 1.0, 0.5, 2.0);
        const microFade = Math.min(Math.floor(0.014 * sampleRate), Math.floor(segLen * 0.2));
        const spanLen = endIdx - startIdx;
        const vol = clamp(videoClipAudio.volume, 0, 1);

        for (let ch = 0; ch < 2; ch++) {
          const srcCh = trimmedSeg.getChannelData(Math.min(ch, trimmedSeg.numberOfChannels - 1));
          const dstCh = mixBuf.getChannelData(ch);
          for (let i = 0; i < spanLen; i++) {
            const rawPos = i * speed;
            let pos = rawPos;
            if (videoClipAudio.endBehavior === 'loop') {
              pos = rawPos % segLen;
            } else if (rawPos >= segLen - 1) {
              break;
            }
            const idx0 = clamp(Math.floor(pos), 0, segLen - 1);
            const idx1 = clamp(idx0 + 1, 0, segLen - 1);
            const frac = pos - idx0;
            const sampleVal = srcCh[idx0] + (srcCh[idx1] - srcCh[idx0]) * frac;

            let env = vol;
            if (microFade > 0) {
              if (i < microFade) env *= i / microFade;
              const distFromSpanEnd = spanLen - 1 - i;
              if (distFromSpanEnd < microFade) env *= distFromSpanEnd / microFade;
            }
            dstCh[startIdx + i] = sampleVal * env;
          }
        }

        const clipSrc = offlineCtx.createBufferSource();
        clipSrc.buffer = mixBuf;
        clipSrc.connect(offlineCtx.destination);
        clipSrc.start(0);
      }
    } catch (clipErr) {
      console.warn('Could not decode/mix video clip audio; skipping clip audio:', clipErr);
    }
  }

  // 3b. Decode and mix multiple enabled Gallery video clip audios (with trim, speed, volume, fades, loop/freeze)
  if (galleryVideoAudios && galleryVideoAudios.length > 0) {
    for (const clipCfg of galleryVideoAudios) {
      if (
        !clipCfg.file ||
        !clipCfg.enabled ||
        clipCfg.hasAudio === false ||
        clipCfg.volume <= 0.001
      ) {
        continue;
      }
      try {
        const trimmedSeg = await decodeVideoClipAudioSegment(
          clipCfg.file,
          Math.max(0, clipCfg.trimIn),
          Math.max(clipCfg.trimIn + 0.1, clipCfg.trimOut),
          sampleRate
        );
        if (trimmedSeg && trimmedSeg.length > 0) {
          const mixBuf = offlineCtx.createBuffer(2, totalSamples, sampleRate);
          const startIdx = clamp(Math.floor(clipCfg.clipStartSec * sampleRate), 0, totalSamples);
          const endIdx = clamp(Math.floor(clipCfg.clipEndSec * sampleRate), startIdx, totalSamples);
          const segLen = trimmedSeg.length;
          const speed = clamp(clipCfg.speed ?? 1.0, 0.5, 2.0);
          const spanLen = endIdx - startIdx;
          const fadeSamples = Math.min(Math.floor(0.08 * sampleRate), Math.floor(spanLen * 0.25));
          const vol = clamp(clipCfg.volume, 0, 1);

          for (let ch = 0; ch < 2; ch++) {
            const srcCh = trimmedSeg.getChannelData(Math.min(ch, trimmedSeg.numberOfChannels - 1));
            const dstCh = mixBuf.getChannelData(ch);
            for (let i = 0; i < spanLen; i++) {
              const rawPos = i * speed;
              let pos = rawPos;
              if (clipCfg.endBehavior === 'loop') {
                pos = rawPos % segLen;
              } else if (rawPos >= segLen - 1) {
                break;
              }
              const idx0 = clamp(Math.floor(pos), 0, segLen - 1);
              const idx1 = clamp(idx0 + 1, 0, segLen - 1);
              const frac = pos - idx0;
              const sampleVal = srcCh[idx0] + (srcCh[idx1] - srcCh[idx0]) * frac;

              let env = vol;
              if (fadeSamples > 0) {
                if (i < fadeSamples) env *= i / fadeSamples;
                const distFromEnd = spanLen - 1 - i;
                if (distFromEnd < fadeSamples) env *= distFromEnd / fadeSamples;
              }
              dstCh[startIdx + i] = sampleVal * env;
            }
          }

          const clipSrc = offlineCtx.createBufferSource();
          clipSrc.buffer = mixBuf;
          clipSrc.connect(offlineCtx.destination);
          clipSrc.start(0);
        }
      } catch (clipErr) {
        console.warn('Could not decode/mix gallery video clip audio; skipping clip:', clipErr);
      }
    }
  }

  const rendered = await offlineCtx.startRendering();

  // Apply a short 40ms tail fade at the very end of the rendered buffer to prevent clicks
  const tailFadeSamples = Math.min(Math.floor(0.04 * sampleRate), totalSamples);
  if (tailFadeSamples > 0) {
    for (let ch = 0; ch < rendered.numberOfChannels; ch++) {
      const data = rendered.getChannelData(ch);
      for (let i = 0; i < tailFadeSamples; i++) {
        const idx = totalSamples - 1 - i;
        if (idx >= 0) {
          data[idx] = clamp(data[idx] * (i / tailFadeSamples), -1, 1);
        }
      }
    }
  }

  return rendered;
}
