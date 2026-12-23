/**
 * Procedural offline Web Audio API nature & birdsong ambient soundscape + tactile UI SFX.
 * - Single shared AudioContext (lazy-initialized & unlocked on first user gesture).
 * - Open-garden diffused stereo reverb, warm low-pass filter, gentle master dynamics compressor.
 * - Relaxing morning ambience: stereo rustling breeze, soft distant brook trickle, and 5 natural
 *   Indonesian garden bird call voices (kutilang, prenjak, perkutut, pipit, pleci) with randomized
 *   stereo panning, distance filtering, and calm silence intervals for focused studying.
 * - Auto-ducks smoothly during Indonesian TTS and pauses when the tab is hidden or muted.
 * - Harmonious warm bamboo-marimba tactile UI/UX feedback cues.
 */

export type UiSoundKind =
  | 'tap'
  | 'select'
  | 'pair_match'
  | 'nav'
  | 'toggle_on'
  | 'toggle_off'
  | 'start'
  | 'stroke'
  | 'erase'
  | 'locked'
  | 'gentle_ok'
  | 'gentle_nudge'
  | 'celebrate'
  | 'unlock'
  | 'download';

interface AmbientPreferences {
  soundEnabled: boolean;
  ambientEnabled: boolean;
}

interface AmbientLoopNodes {
  breezeLeft: AudioBufferSourceNode;
  breezeRight: AudioBufferSourceNode;
  streamSrc: AudioBufferSourceNode;
  lfoLeft: OscillatorNode;
  lfoRight: OscillatorNode;
  lfoStream: OscillatorNode;
  bedGain: GainNode;
}

interface AudioGraph {
  ctx: AudioContext;
  masterGain: GainNode;
  sfxDry: GainNode;
  sfxWet: GainNode;
  ambientGain: GainNode;
  ambientDry: GainNode;
  ambientWet: GainNode;
  duckGain: GainNode;
  pinkNoiseBuffer: AudioBuffer;
  reverb: ConvolverNode;
  loops: AmbientLoopNodes | null;
}

const NOTE = {
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  C6: 1046.5,
} as const;

const AMBIENT_TARGET_GAIN = 0.28;
const DUCK_TARGET_GAIN = 0.16;

let graph: AudioGraph | null = null;
let audioUnavailable = false;
let gestureBound = false;
let hasUserGesture = false;
let isDucked = false;
let ambientActive = false;
let birdTimer: number | null = null;
let replyTimer: number | null = null;
let brookDropTimer: number | null = null;
let lastSpecies = -1;

let prefs: AmbientPreferences = {
  soundEnabled: true,
  ambientEnabled: true,
};

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function createPinkNoiseBuffer(ctx: AudioContext, seconds = 6): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
      // Seamless cross-fade edges at buffer loop boundary
      const fadeLen = Math.min(2048, Math.floor(length * 0.05));
      let env = 1;
      if (i < fadeLen) env = i / fadeLen;
      else if (i > length - fadeLen) env = (length - i) / fadeLen;
      out[i] = sample * env;
    }
  }
  return buffer;
}

function createGardenImpulse(ctx: AudioContext, duration = 2.2): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * duration);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // Gentle outdoor-courtyard air decay with high-frequency damping
      const decay = Math.pow(1 - t, 3.1);
      const raw = (Math.random() * 2 - 1) * decay;
      lp = lp * 0.72 + raw * 0.28;
      // Tiny pre-delay for spaciousness
      data[i] = i < Math.floor(rate * 0.016) ? 0 : lp * 0.42;
    }
  }
  return impulse;
}

function createPanner(ctx: AudioContext, pan: number): AudioNode {
  if (typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    return p;
  }
  const g = ctx.createGain();
  g.gain.value = 1;
  return g;
}

function ensureGraph(): AudioGraph | null {
  if (audioUnavailable) return null;
  if (graph) return graph;
  const Ctor = getAudioContextCtor();
  if (!Ctor) {
    audioUnavailable = true;
    return null;
  }
  try {
    const ctx = new Ctor();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.22;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.9;
    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    const reverb = ctx.createConvolver();
    reverb.buffer = createGardenImpulse(ctx, 2.2);

    const sfxDry = ctx.createGain();
    sfxDry.gain.value = 0.78;
    sfxDry.connect(masterGain);

    const sfxWet = ctx.createGain();
    sfxWet.gain.value = 0.22;
    sfxWet.connect(reverb);

    const duckGain = ctx.createGain();
    duckGain.gain.value = isDucked ? DUCK_TARGET_GAIN : 1;
    duckGain.connect(masterGain);

    const ambientGain = ctx.createGain();
    ambientGain.gain.value = 0;
    ambientGain.connect(duckGain);

    const ambientDry = ctx.createGain();
    ambientDry.gain.value = 0.72;
    ambientDry.connect(ambientGain);

    const ambientWet = ctx.createGain();
    ambientWet.gain.value = 0.44;
    ambientWet.connect(reverb);

    const reverbReturn = ctx.createGain();
    reverbReturn.gain.value = 0.65;
    reverb.connect(reverbReturn);
    reverbReturn.connect(duckGain);

    graph = {
      ctx,
      masterGain,
      sfxDry,
      sfxWet,
      ambientGain,
      ambientDry,
      ambientWet,
      duckGain,
      pinkNoiseBuffer: createPinkNoiseBuffer(ctx, 6),
      reverb,
      loops: null,
    };
    return graph;
  } catch {
    audioUnavailable = true;
    return null;
  }
}

function shouldAmbientRun(): boolean {
  if (!hasUserGesture) return false;
  if (!prefs.soundEnabled || !prefs.ambientEnabled) return false;
  if (typeof document !== 'undefined' && document.hidden) return false;
  return true;
}

function clearTimers(): void {
  if (birdTimer !== null) {
    window.clearTimeout(birdTimer);
    birdTimer = null;
  }
  if (replyTimer !== null) {
    window.clearTimeout(replyTimer);
    replyTimer = null;
  }
  if (brookDropTimer !== null) {
    window.clearTimeout(brookDropTimer);
    brookDropTimer = null;
  }
}

function startNatureBeds(g: AudioGraph): void {
  if (g.loops) return;
  const { ctx, pinkNoiseBuffer, ambientDry } = g;
  const now = ctx.currentTime;

  const bedGain = ctx.createGain();
  bedGain.gain.setValueAtTime(0.0001, now);
  bedGain.gain.linearRampToValueAtTime(1, now + 2.0);
  bedGain.connect(ambientDry);

  // Warm left breeze through foliage
  const breezeLeft = ctx.createBufferSource();
  breezeLeft.buffer = pinkNoiseBuffer;
  breezeLeft.loop = true;
  const bpLeft = ctx.createBiquadFilter();
  bpLeft.type = 'bandpass';
  bpLeft.frequency.value = 410;
  bpLeft.Q.value = 0.58;
  const lpLeft = ctx.createBiquadFilter();
  lpLeft.type = 'lowpass';
  lpLeft.frequency.value = 1320;
  const gainLeft = ctx.createGain();
  gainLeft.gain.value = 0.17;
  const panLeft = createPanner(ctx, -0.58);

  const lfoLeft = ctx.createOscillator();
  lfoLeft.type = 'sine';
  lfoLeft.frequency.value = 0.068;
  const lfoLeftFreqDepth = ctx.createGain();
  lfoLeftFreqDepth.gain.value = 135;
  const lfoLeftAmpDepth = ctx.createGain();
  lfoLeftAmpDepth.gain.value = 0.055;
  lfoLeft.connect(lfoLeftFreqDepth);
  lfoLeftFreqDepth.connect(bpLeft.frequency);
  lfoLeft.connect(lfoLeftAmpDepth);
  lfoLeftAmpDepth.connect(gainLeft.gain);

  breezeLeft.connect(bpLeft);
  bpLeft.connect(lpLeft);
  lpLeft.connect(gainLeft);
  gainLeft.connect(panLeft);
  panLeft.connect(bedGain);

  // Warm right breeze (decorrelated loop offset & filter)
  const breezeRight = ctx.createBufferSource();
  breezeRight.buffer = pinkNoiseBuffer;
  breezeRight.loop = true;
  const bpRight = ctx.createBiquadFilter();
  bpRight.type = 'bandpass';
  bpRight.frequency.value = 540;
  bpRight.Q.value = 0.62;
  const lpRight = ctx.createBiquadFilter();
  lpRight.type = 'lowpass';
  lpRight.frequency.value = 1480;
  const gainRight = ctx.createGain();
  gainRight.gain.value = 0.14;
  const panRight = createPanner(ctx, 0.58);

  const lfoRight = ctx.createOscillator();
  lfoRight.type = 'sine';
  lfoRight.frequency.value = 0.094;
  const lfoRightFreqDepth = ctx.createGain();
  lfoRightFreqDepth.gain.value = 165;
  const lfoRightAmpDepth = ctx.createGain();
  lfoRightAmpDepth.gain.value = 0.048;
  lfoRight.connect(lfoRightFreqDepth);
  lfoRightFreqDepth.connect(bpRight.frequency);
  lfoRight.connect(lfoRightAmpDepth);
  lfoRightAmpDepth.connect(gainRight.gain);

  breezeRight.connect(bpRight);
  bpRight.connect(lpRight);
  lpRight.connect(gainRight);
  gainRight.connect(panRight);
  panRight.connect(bedGain);

  // Ultra-soft distant morning stream / brook shimmer
  const streamSrc = ctx.createBufferSource();
  streamSrc.buffer = pinkNoiseBuffer;
  streamSrc.loop = true;
  const bpStream = ctx.createBiquadFilter();
  bpStream.type = 'bandpass';
  bpStream.frequency.value = 860;
  bpStream.Q.value = 0.95;
  const lpStream = ctx.createBiquadFilter();
  lpStream.type = 'lowpass';
  lpStream.frequency.value = 1950;
  const gainStream = ctx.createGain();
  gainStream.gain.value = 0.045;
  const panStream = createPanner(ctx, 0.18);

  const lfoStream = ctx.createOscillator();
  lfoStream.type = 'sine';
  lfoStream.frequency.value = 0.14;
  const lfoStreamDepth = ctx.createGain();
  lfoStreamDepth.gain.value = 0.015;
  lfoStream.connect(lfoStreamDepth);
  lfoStreamDepth.connect(gainStream.gain);

  streamSrc.connect(bpStream);
  bpStream.connect(lpStream);
  lpStream.connect(gainStream);
  gainStream.connect(panStream);
  panStream.connect(bedGain);

  breezeLeft.start(now, 0.1);
  breezeRight.start(now, 2.7);
  streamSrc.start(now, 4.1);
  lfoLeft.start(now);
  lfoRight.start(now);
  lfoStream.start(now);

  g.loops = {
    breezeLeft,
    breezeRight,
    streamSrc,
    lfoLeft,
    lfoRight,
    lfoStream,
    bedGain,
  };
}

function stopNatureBeds(g: AudioGraph): void {
  const loops = g.loops;
  if (!loops) return;
  g.loops = null;
  const now = g.ctx.currentTime;
  try {
    loops.bedGain.gain.cancelScheduledValues(now);
    loops.bedGain.gain.setValueAtTime(Math.max(0.0001, loops.bedGain.gain.value), now);
    loops.bedGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
  } catch {
    // Ignore already-closed context
  }
  window.setTimeout(() => {
    const sources: Array<AudioScheduledSourceNode> = [
      loops.breezeLeft,
      loops.breezeRight,
      loops.streamSrc,
      loops.lfoLeft,
      loops.lfoRight,
      loops.lfoStream,
    ];
    for (const s of sources) {
      try {
        s.stop();
        s.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    try {
      loops.bedGain.disconnect();
    } catch {
      // Ignore
    }
  }, 650);
}

interface BirdVoiceBus {
  input: GainNode;
  cleanupAt: number;
}

function createBirdBus(g: AudioGraph, pan: number, distance: number, startTime: number, totalDur: number): BirdVoiceBus {
  const { ctx, ambientDry, ambientWet } = g;
  const input = ctx.createGain();
  const distFilter = ctx.createBiquadFilter();
  distFilter.type = 'lowpass';
  // Farther birds lose crisp high frequencies naturally
  distFilter.frequency.setValueAtTime(4400 - distance * 2400, startTime);
  distFilter.Q.value = 0.55;

  const panner = createPanner(ctx, pan);
  const drySend = ctx.createGain();
  drySend.gain.setValueAtTime(Math.max(0.08, 1 - distance * 0.72), startTime);
  const wetSend = ctx.createGain();
  wetSend.gain.setValueAtTime(0.28 + distance * 0.58, startTime);

  input.connect(distFilter);
  distFilter.connect(panner);
  panner.connect(drySend);
  panner.connect(wetSend);
  drySend.connect(ambientDry);
  wetSend.connect(ambientWet);

  const cleanupAt = startTime + totalDur + 0.35;
  window.setTimeout(() => {
    try {
      input.disconnect();
      distFilter.disconnect();
      panner.disconnect();
      drySend.disconnect();
      wetSend.disconnect();
    } catch {
      // Ignore
    }
  }, Math.max(200, (cleanupAt - ctx.currentTime) * 1000));

  return { input, cleanupAt };
}

function scheduleSyllable(
  ctx: AudioContext,
  dest: AudioNode,
  opts: {
    start: number;
    dur: number;
    f0: number;
    fMid?: number;
    f1: number;
    peak: number;
    attack?: number;
    harmonic?: number;
    vibHz?: number;
    vibDepth?: number;
  },
): void {
  const {
    start,
    dur,
    f0,
    fMid,
    f1,
    peak,
    attack = Math.min(0.022, dur * 0.28),
    harmonic = 0.1,
    vibHz = 0,
    vibDepth = 0,
  } = opts;

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(f0, start);
  if (fMid !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(120, fMid), start + dur * 0.45);
    osc.frequency.exponentialRampToValueAtTime(Math.max(120, f1), start + dur);
  } else {
    osc.frequency.exponentialRampToValueAtTime(Math.max(120, f1), start + dur);
  }

  let vibOsc: OscillatorNode | null = null;
  if (vibHz > 0 && vibDepth > 0) {
    vibOsc = ctx.createOscillator();
    vibOsc.type = 'sine';
    vibOsc.frequency.setValueAtTime(vibHz, start);
    const vibGain = ctx.createGain();
    vibGain.gain.setValueAtTime(vibDepth, start);
    vibOsc.connect(vibGain);
    vibGain.connect(osc.frequency);
    vibOsc.start(start);
    vibOsc.stop(start + dur + 0.02);
  }

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(peak, start + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  osc.connect(env);

  let overtone: OscillatorNode | null = null;
  if (harmonic > 0.005) {
    overtone = ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(f0 * 2, start);
    overtone.frequency.exponentialRampToValueAtTime(Math.max(240, f1 * 2), start + dur);
    const hGain = ctx.createGain();
    hGain.gain.setValueAtTime(harmonic, start);
    overtone.connect(hGain);
    hGain.connect(env);
    overtone.start(start);
    overtone.stop(start + dur + 0.02);
  }

  env.connect(dest);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

function playBirdSpecies(g: AudioGraph, species: number, pan: number, distance: number): void {
  const { ctx } = g;
  const now = ctx.currentTime + 0.02;
  const pitchShift = rand(0.94, 1.07);
  const scale = (1 - distance * 0.42) * rand(0.82, 1.05);

  if (species === 0) {
    // Kutilang: warm melodic 3-note morning whistle
    const bus = createBirdBus(g, pan, distance, now, 1.05);
    scheduleSyllable(ctx, bus.input, {
      start: now,
      dur: 0.19,
      f0: 2150 * pitchShift,
      fMid: 2420 * pitchShift,
      f1: 1920 * pitchShift,
      peak: 0.075 * scale,
      harmonic: 0.09,
    });
    scheduleSyllable(ctx, bus.input, {
      start: now + 0.25,
      dur: 0.22,
      f0: 1960 * pitchShift,
      f1: 1680 * pitchShift,
      peak: 0.068 * scale,
      harmonic: 0.08,
    });
    scheduleSyllable(ctx, bus.input, {
      start: now + 0.56,
      dur: 0.26,
      f0: 1760 * pitchShift,
      fMid: 2220 * pitchShift,
      f1: 2040 * pitchShift,
      peak: 0.072 * scale,
      harmonic: 0.09,
      vibHz: 14,
      vibDepth: 16,
    });
  } else if (species === 1) {
    // Prenjak: gentle bright rising 3-chirp phrase
    const bus = createBirdBus(g, pan, distance, now, 0.85);
    const notes = [2650, 2980, 3260];
    notes.forEach((base, idx) => {
      scheduleSyllable(ctx, bus.input, {
        start: now + idx * 0.21,
        dur: 0.13,
        f0: base * 0.88 * pitchShift,
        fMid: base * 1.05 * pitchShift,
        f1: base * 0.96 * pitchShift,
        peak: 0.052 * scale,
        harmonic: 0.06,
        vibHz: 20,
        vibDepth: 22,
      });
    });
  } else if (species === 2) {
    // Perkutut / tekukur: soothing distant warm cooing phrase
    const bus = createBirdBus(g, pan, Math.max(0.42, distance), now, 1.45);
    scheduleSyllable(ctx, bus.input, {
      start: now,
      dur: 0.24,
      f0: 540 * pitchShift,
      fMid: 615 * pitchShift,
      f1: 575 * pitchShift,
      peak: 0.09 * scale,
      attack: 0.05,
      harmonic: 0.04,
      vibHz: 8,
      vibDepth: 9,
    });
    scheduleSyllable(ctx, bus.input, {
      start: now + 0.34,
      dur: 0.16,
      f0: 560 * pitchShift,
      f1: 600 * pitchShift,
      peak: 0.07 * scale,
      attack: 0.035,
      harmonic: 0.04,
    });
    scheduleSyllable(ctx, bus.input, {
      start: now + 0.58,
      dur: 0.58,
      f0: 590 * pitchShift,
      fMid: 545 * pitchShift,
      f1: 495 * pitchShift,
      peak: 0.088 * scale,
      attack: 0.06,
      harmonic: 0.03,
      vibHz: 11,
      vibDepth: 11,
    });
  } else if (species === 3) {
    // Pipit: soft delicate double-tweet (filtered warmly so never piercing)
    const bus = createBirdBus(g, pan, distance, now, 0.55);
    scheduleSyllable(ctx, bus.input, {
      start: now,
      dur: 0.085,
      f0: 2850 * pitchShift,
      f1: 3320 * pitchShift,
      peak: 0.042 * scale,
      harmonic: 0.05,
    });
    scheduleSyllable(ctx, bus.input, {
      start: now + 0.16,
      dur: 0.095,
      f0: 3020 * pitchShift,
      f1: 2740 * pitchShift,
      peak: 0.038 * scale,
      harmonic: 0.05,
    });
  } else {
    // Pleci: sweet soft flowing 4-note garden trill
    const bus = createBirdBus(g, pan, distance, now, 0.95);
    const contour = [2280, 2680, 2420, 2860];
    contour.forEach((f, idx) => {
      scheduleSyllable(ctx, bus.input, {
        start: now + idx * 0.15,
        dur: 0.125,
        f0: f * 0.95 * pitchShift,
        f1: f * 1.04 * pitchShift,
        peak: 0.048 * scale,
        harmonic: 0.07,
      });
    });
  }
}

function playSoftBrookDrop(g: AudioGraph): void {
  const { ctx, ambientWet } = g;
  const now = ctx.currentTime + 0.01;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  const base = rand(680, 1180);
  osc.frequency.setValueAtTime(base, now);
  osc.frequency.exponentialRampToValueAtTime(base * rand(1.22, 1.48), now + 0.065);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(0.012, now + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
  const panner = createPanner(ctx, rand(-0.35, 0.65));
  osc.connect(env);
  env.connect(panner);
  panner.connect(ambientWet);
  osc.start(now);
  osc.stop(now + 0.1);
}

function scheduleNextBird(delayMs?: number): void {
  if (!ambientActive || !shouldAmbientRun()) return;
  const wait = delayMs ?? Math.round(rand(2900, 6800));
  birdTimer = window.setTimeout(() => {
    birdTimer = null;
    if (!ambientActive || !shouldAmbientRun() || !graph || graph.ctx.state !== 'running') return;

    let species = Math.floor(Math.random() * 5);
    if (species === lastSpecies) species = (species + 1) % 5;
    lastSpecies = species;

    const pan = rand(-0.76, 0.76);
    const distance = rand(0.28, 0.86);
    playBirdSpecies(graph, species, pan, distance);

    // Occasional gentle distant reply on the opposite side of the garden
    if (Math.random() < 0.34) {
      const replyPan = Math.max(-0.85, Math.min(0.85, -pan * rand(0.65, 1.05)));
      const replyDist = Math.min(0.92, distance + rand(0.18, 0.32));
      replyTimer = window.setTimeout(() => {
        replyTimer = null;
        if (!ambientActive || !shouldAmbientRun() || !graph || graph.ctx.state !== 'running') return;
        playBirdSpecies(graph, species === 2 ? 2 : 3, replyPan, replyDist);
      }, Math.round(rand(950, 1750)));
    }

    scheduleNextBird();
  }, wait);
}

function scheduleNextBrookDrop(): void {
  if (!ambientActive || !shouldAmbientRun()) return;
  brookDropTimer = window.setTimeout(() => {
    brookDropTimer = null;
    if (!ambientActive || !shouldAmbientRun() || !graph || graph.ctx.state !== 'running') return;
    playSoftBrookDrop(graph);
    scheduleNextBrookDrop();
  }, Math.round(rand(2600, 5800)));
}

function startAmbient(): void {
  if (!shouldAmbientRun()) return;
  const g = ensureGraph();
  if (!g) return;
  if (g.ctx.state === 'suspended') {
    void g.ctx.resume().then(() => {
      if (shouldAmbientRun()) startAmbient();
    }).catch(() => {});
    return;
  }
  const now = g.ctx.currentTime;
  startNatureBeds(g);
  g.ambientGain.gain.cancelScheduledValues(now);
  g.ambientGain.gain.setValueAtTime(g.ambientGain.gain.value, now);
  g.ambientGain.gain.linearRampToValueAtTime(AMBIENT_TARGET_GAIN, now + 1.8);
  g.ambientWet.gain.cancelScheduledValues(now);
  g.ambientWet.gain.setValueAtTime(g.ambientWet.gain.value, now);
  g.ambientWet.gain.linearRampToValueAtTime(0.44, now + 1.4);

  if (!ambientActive) {
    ambientActive = true;
    // Welcome the learner quickly with one gentle distant bird call
    scheduleNextBird(Math.round(rand(700, 1400)));
    scheduleNextBrookDrop();
  }
}

function stopAmbient(): void {
  clearTimers();
  ambientActive = false;
  if (!graph) return;
  const now = graph.ctx.currentTime;
  try {
    graph.ambientGain.gain.cancelScheduledValues(now);
    graph.ambientGain.gain.setValueAtTime(graph.ambientGain.gain.value, now);
    graph.ambientGain.gain.linearRampToValueAtTime(0, now + 0.55);
    graph.ambientWet.gain.cancelScheduledValues(now);
    graph.ambientWet.gain.setValueAtTime(graph.ambientWet.gain.value, now);
    graph.ambientWet.gain.linearRampToValueAtTime(0, now + 0.45);
  } catch {
    // Ignore
  }
  stopNatureBeds(graph);
}

function syncAmbientState(): void {
  if (shouldAmbientRun()) {
    startAmbient();
  } else {
    stopAmbient();
  }
}

function handleVisibilityChange(): void {
  if (typeof document === 'undefined') return;
  if (document.hidden) {
    stopAmbient();
  } else {
    syncAmbientState();
  }
}

function handleFirstGesture(): void {
  hasUserGesture = true;
  const g = ensureGraph();
  if (g && g.ctx.state === 'suspended') {
    void g.ctx.resume().then(() => syncAmbientState()).catch(() => {});
  } else {
    syncAmbientState();
  }
}

export function bindAudioGestureUnlock(): void {
  if (gestureBound || typeof window === 'undefined') return;
  gestureBound = true;
  const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'touchstart'];
  const onceUnlock = () => {
    handleFirstGesture();
    for (const ev of events) {
      window.removeEventListener(ev, onceUnlock);
    }
  };
  for (const ev of events) {
    window.addEventListener(ev, onceUnlock, { passive: true });
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
}

export function setAmbientPreferences(next: Partial<AmbientPreferences>): void {
  prefs = { ...prefs, ...next };
  syncAmbientState();
}

export function getAmbientPreferences(): AmbientPreferences {
  return { ...prefs };
}

export function setAmbientDucking(ducked: boolean): void {
  isDucked = ducked;
  if (!graph) return;
  const now = graph.ctx.currentTime;
  const target = ducked ? DUCK_TARGET_GAIN : 1;
  const ramp = ducked ? 0.28 : 0.85;
  try {
    graph.duckGain.gain.cancelScheduledValues(now);
    graph.duckGain.gain.setValueAtTime(graph.duckGain.gain.value, now);
    graph.duckGain.gain.linearRampToValueAtTime(target, now + ramp);
  } catch {
    // Ignore
  }
}

export function isAmbientPlaying(): boolean {
  return ambientActive && graph?.ctx.state === 'running';
}

/* ---------------- Tactile UI / UX SFX (warm bamboo-marimba cues) ---------------- */

function playMarimbaNote(
  g: AudioGraph,
  freq: number,
  opts: { delay?: number; dur?: number; gain?: number; pan?: number; wave?: OscillatorType } = {},
): void {
  const { ctx, sfxDry, sfxWet } = g;
  const start = ctx.currentTime + (opts.delay ?? 0);
  const dur = opts.dur ?? 0.22;
  const peak = opts.gain ?? 0.085;

  const osc = ctx.createOscillator();
  osc.type = opts.wave ?? 'sine';
  osc.frequency.setValueAtTime(freq, start);

  // Soft wooden 2nd harmonic click that fades rapidly
  const wood = ctx.createOscillator();
  wood.type = 'triangle';
  wood.frequency.setValueAtTime(freq * 2, start);
  const woodGain = ctx.createGain();
  woodGain.gain.setValueAtTime(peak * 0.22, start);
  woodGain.gain.exponentialRampToValueAtTime(0.0001, start + Math.min(0.045, dur * 0.4));

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(peak, start + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  const outNode = createPanner(ctx, opts.pan ?? 0);
  osc.connect(env);
  wood.connect(woodGain);
  woodGain.connect(env);
  env.connect(outNode);
  outNode.connect(sfxDry);
  outNode.connect(sfxWet);

  osc.start(start);
  wood.start(start);
  osc.stop(start + dur + 0.02);
  wood.stop(start + dur + 0.02);
}

function playSoftBrush(g: AudioGraph, freq: number, dur: number, gain: number): void {
  const { ctx, pinkNoiseBuffer, sfxDry } = g;
  const start = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = pinkNoiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(freq, start);
  bp.Q.value = 1.4;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(gain, start + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(bp);
  bp.connect(env);
  env.connect(sfxDry);
  src.start(start, rand(0, 4), dur + 0.02);
}

export function playAmbientSfx(kind: UiSoundKind): void {
  if (!prefs.soundEnabled) return;
  hasUserGesture = true;
  const g = ensureGraph();
  if (!g) return;
  if (g.ctx.state === 'suspended') {
    void g.ctx.resume().then(() => {
      dispatchSfx(g, kind);
      syncAmbientState();
    }).catch(() => {});
    return;
  }
  dispatchSfx(g, kind);
}

function dispatchSfx(g: AudioGraph, kind: UiSoundKind): void {
  switch (kind) {
    case 'tap':
      playMarimbaNote(g, NOTE.C5, { dur: 0.11, gain: 0.06 });
      break;
    case 'select':
      playMarimbaNote(g, NOTE.E5, { dur: 0.16, gain: 0.072 });
      break;
    case 'pair_match':
      playMarimbaNote(g, NOTE.C5, { dur: 0.17, gain: 0.07, pan: -0.18 });
      playMarimbaNote(g, NOTE.G5, { delay: 0.07, dur: 0.24, gain: 0.08, pan: 0.18 });
      break;
    case 'nav':
      playMarimbaNote(g, NOTE.G4, { dur: 0.12, gain: 0.055 });
      playMarimbaNote(g, NOTE.C5, { delay: 0.045, dur: 0.14, gain: 0.05 });
      break;
    case 'toggle_on':
      playMarimbaNote(g, NOTE.F4, { dur: 0.14, gain: 0.065 });
      playMarimbaNote(g, NOTE.A4, { delay: 0.055, dur: 0.18, gain: 0.07 });
      break;
    case 'toggle_off':
      playMarimbaNote(g, NOTE.A4, { dur: 0.13, gain: 0.055 });
      playMarimbaNote(g, NOTE.F4, { delay: 0.055, dur: 0.16, gain: 0.05 });
      break;
    case 'start':
      playMarimbaNote(g, NOTE.F4, { dur: 0.18, gain: 0.07 });
      playMarimbaNote(g, NOTE.A4, { delay: 0.07, dur: 0.2, gain: 0.075 });
      playMarimbaNote(g, NOTE.C5, { delay: 0.14, dur: 0.28, gain: 0.085 });
      break;
    case 'stroke':
      playSoftBrush(g, 1150, 0.075, 0.08);
      break;
    case 'erase':
      playSoftBrush(g, 620, 0.11, 0.09);
      break;
    case 'locked':
      playMarimbaNote(g, NOTE.G3, { dur: 0.11, gain: 0.055 });
      playMarimbaNote(g, NOTE.F3, { delay: 0.075, dur: 0.14, gain: 0.048 });
      break;
    case 'gentle_ok':
      playMarimbaNote(g, NOTE.F4, { dur: 0.2, gain: 0.075, pan: -0.12 });
      playMarimbaNote(g, NOTE.A4, { delay: 0.07, dur: 0.22, gain: 0.08 });
      playMarimbaNote(g, NOTE.C5, { delay: 0.14, dur: 0.3, gain: 0.085, pan: 0.12 });
      break;
    case 'gentle_nudge':
      playMarimbaNote(g, NOTE.D4, { dur: 0.18, gain: 0.058 });
      playMarimbaNote(g, NOTE.C4, { delay: 0.09, dur: 0.22, gain: 0.052 });
      break;
    case 'unlock': {
      // Sparkling ascending bell chime + soft celebratory pop when a map node unlocks
      playSoftBrush(g, 2400, 0.08, 0.07);
      playMarimbaNote(g, NOTE.G4, { delay: 0.0, dur: 0.18, gain: 0.075, pan: -0.2 });
      playMarimbaNote(g, NOTE.C5, { delay: 0.07, dur: 0.2, gain: 0.08, pan: -0.05 });
      playMarimbaNote(g, NOTE.E5, { delay: 0.14, dur: 0.24, gain: 0.085, pan: 0.1 });
      playMarimbaNote(g, NOTE.G5, { delay: 0.22, dur: 0.34, gain: 0.095, pan: 0.22 });
      playMarimbaNote(g, NOTE.C6, { delay: 0.32, dur: 0.52, gain: 0.07, wave: 'sine', pan: 0.0 });
      break;
    }
    case 'celebrate': {
      // Festive layered victory fanfare + soft confetti cannon pops + shimmering bell sparkles
      playSoftBrush(g, 1900, 0.09, 0.085);
      playMarimbaNote(g, NOTE.C4, { delay: 0.0, dur: 0.22, gain: 0.075, pan: -0.3 });
      playMarimbaNote(g, NOTE.F4, { delay: 0.06, dur: 0.24, gain: 0.082, pan: -0.22 });
      playMarimbaNote(g, NOTE.A4, { delay: 0.13, dur: 0.26, gain: 0.088, pan: -0.08 });
      playMarimbaNote(g, NOTE.C5, { delay: 0.2, dur: 0.28, gain: 0.092, pan: 0.08 });
      playMarimbaNote(g, NOTE.F5, { delay: 0.28, dur: 0.56, gain: 0.105, pan: 0.2 });
      playMarimbaNote(g, NOTE.A4, { delay: 0.28, dur: 0.48, gain: 0.065, pan: -0.2 });
      // Twinkling celebratory crest after second soft confetti pop
      window.setTimeout(() => {
        if (!graph || graph.ctx.state !== 'running') return;
        playSoftBrush(graph, 2600, 0.08, 0.07);
        playMarimbaNote(graph, NOTE.A5, { delay: 0.0, dur: 0.36, gain: 0.062, pan: -0.24 });
        playMarimbaNote(graph, NOTE.C6, { delay: 0.09, dur: 0.52, gain: 0.072, pan: 0.24 });
      }, 360);
      window.setTimeout(() => {
        if (!graph || graph.ctx.state !== 'running') return;
        playMarimbaNote(graph, NOTE.F5, { delay: 0.0, dur: 0.32, gain: 0.058, pan: -0.15 });
        playMarimbaNote(graph, NOTE.A5, { delay: 0.07, dur: 0.42, gain: 0.065, pan: 0.15 });
        playMarimbaNote(graph, NOTE.C6, { delay: 0.15, dur: 0.65, gain: 0.078, pan: 0.0 });
      }, 740);
      break;
    }
    case 'download':
      playMarimbaNote(g, NOTE.C5, { dur: 0.14, gain: 0.068 });
      playMarimbaNote(g, NOTE.F5, { delay: 0.07, dur: 0.24, gain: 0.078 });
      break;
  }
}
