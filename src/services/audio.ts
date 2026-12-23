import type { AgeMode, VoicePersona } from '../models/types';
import {
  buildSpeechSegments,
  selectBestIndonesianVoice,
  type SpeechSegment,
} from './indonesianSpeech';
import {
  bindAudioGestureUnlock,
  isAmbientPlaying,
  playAmbientSfx,
  setAmbientDucking,
  setAmbientPreferences,
  type UiSoundKind,
} from './soundscape';

export { bindAudioGestureUnlock, isAmbientPlaying, setAmbientPreferences, type UiSoundKind };

export type TtsEngineKind = 'device' | 'unavailable';

export interface TtsStatus {
  engine: TtsEngineKind;
  hasIndonesianVoice: boolean;
  voiceName?: string;
}

export interface SpeakOptions {
  rate?: number;
  persona?: VoicePersona;
  ageMode?: AgeMode;
  onStart?: () => void;
  onEnd?: () => void;
}

let defaultPrefs: { persona: VoicePersona; ageMode: AgeMode; rate: number } = {
  persona: 'ceria',
  ageMode: 'early',
  rate: 0.95,
};

let activeToken = 0;
let activeTimer: number | null = null;
// Keep a strong reference while speaking to prevent Chromium GC dropping onend callbacks
let activeUtterance: SpeechSynthesisUtterance | null = null;
let voicesListenerBound = false;
const statusListeners = new Set<(status: TtsStatus) => void>();

function isWebSpeechAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (!isWebSpeechAvailable()) return [];
  try {
    return window.speechSynthesis.getVoices();
  } catch {
    return [];
  }
}

function computeStatus(): TtsStatus {
  if (!isWebSpeechAvailable()) {
    return { engine: 'unavailable', hasIndonesianVoice: false };
  }
  const voices = getAvailableVoices();
  const best = selectBestIndonesianVoice(voices, defaultPrefs.persona);
  const hasIndonesianVoice = Boolean(best && best.lang.toLowerCase().replace('_', '-').startsWith('id'));
  return {
    engine: 'device',
    hasIndonesianVoice,
    voiceName: best?.name,
  };
}

function emitStatus(): void {
  const snapshot = computeStatus();
  statusListeners.forEach((listener) => listener(snapshot));
}

function bindVoicesListener(): void {
  if (voicesListenerBound || !isWebSpeechAvailable()) return;
  voicesListenerBound = true;
  // Trigger initial asynchronous voice list hydration in Chromium/Safari
  void getAvailableVoices();
  const synth = window.speechSynthesis;
  const handleChange = () => emitStatus();
  if (typeof synth.addEventListener === 'function') {
    synth.addEventListener('voiceschanged', handleChange);
  } else {
    synth.onvoiceschanged = handleChange;
  }
}

export function setDefaultSpeechPreferences(prefs: {
  persona?: VoicePersona;
  ageMode?: AgeMode;
  rate?: number;
}): void {
  defaultPrefs = {
    persona: prefs.persona ?? defaultPrefs.persona,
    ageMode: prefs.ageMode ?? defaultPrefs.ageMode,
    rate: prefs.rate ?? defaultPrefs.rate,
  };
  emitStatus();
}

export function getTtsEngineStatus(): TtsStatus {
  bindVoicesListener();
  return computeStatus();
}

export function subscribeTtsStatus(listener: (status: TtsStatus) => void): () => void {
  bindVoicesListener();
  statusListeners.add(listener);
  listener(computeStatus());
  return () => {
    statusListeners.delete(listener);
  };
}

export function isSpeechSupported(): boolean {
  bindVoicesListener();
  return isWebSpeechAvailable();
}

export function stopSpeaking(): void {
  activeToken += 1;
  if (activeTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(activeTimer);
    activeTimer = null;
  }
  if (activeUtterance) {
    activeUtterance.onstart = null;
    activeUtterance.onend = null;
    activeUtterance.onerror = null;
    activeUtterance = null;
  }
  setAmbientDucking(false);
  if (isWebSpeechAvailable()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore environments where speech synthesis cannot be cancelled cleanly
    }
  }
}

function speakSegmentSequence(
  segments: readonly SpeechSegment[],
  persona: VoicePersona,
  token: number,
  options?: SpeakOptions,
): boolean {
  if (!isWebSpeechAvailable() || segments.length === 0) {
    options?.onEnd?.();
    return false;
  }

  const synth = window.speechSynthesis;
  let startedNotified = false;
  let finishedNotified = false;

  const finish = () => {
    if (finishedNotified || token !== activeToken) return;
    finishedNotified = true;
    activeUtterance = null;
    setAmbientDucking(false);
    options?.onEnd?.();
  };

  const playIndex = (idx: number) => {
    if (token !== activeToken) return;
    const seg = segments[idx];
    if (!seg) {
      finish();
      return;
    }

    try {
      const utterance = new SpeechSynthesisUtterance(seg.text);
      utterance.lang = 'id-ID';
      utterance.rate = seg.rate;
      utterance.pitch = seg.pitch;

      const bestVoice = selectBestIndonesianVoice(getAvailableVoices(), persona);
      if (bestVoice) {
        utterance.voice = bestVoice;
      }

      const advance = () => {
        if (token !== activeToken) return;
        activeUtterance = null;
        if (idx + 1 >= segments.length) {
          finish();
          return;
        }
        activeTimer = window.setTimeout(() => {
          activeTimer = null;
          playIndex(idx + 1);
        }, seg.pauseAfterMs);
      };

      utterance.onstart = () => {
        if (token !== activeToken) return;
        if (!startedNotified) {
          startedNotified = true;
          setAmbientDucking(true);
          options?.onStart?.();
        }
      };
      utterance.onend = advance;
      utterance.onerror = (event) => {
        if (token !== activeToken) return;
        const code = (event as SpeechSynthesisErrorEvent | undefined)?.error;
        if (code === 'canceled' || code === 'interrupted') {
          finish();
          return;
        }
        // Continue remaining chunks if a single short token errored, otherwise finish cleanly
        if (idx + 1 < segments.length) {
          advance();
        } else {
          finish();
        }
      };

      activeUtterance = utterance;
      synth.speak(utterance);
      if (synth.paused) {
        synth.resume();
      }
    } catch {
      finish();
    }
  };

  playIndex(0);
  return true;
}

/**
 * Speaks Indonesian educational text offline using the device Web Speech API,
 * applying ejaan abjad normalization and gentle intonation pacing (no AI API).
 */
export function speakIndonesian(text: string, options?: SpeakOptions): boolean {
  bindVoicesListener();
  if (!isWebSpeechAvailable()) {
    options?.onEnd?.();
    return false;
  }

  const rate = options?.rate ?? defaultPrefs.rate;
  const persona = options?.persona ?? defaultPrefs.persona;
  const ageMode = options?.ageMode ?? defaultPrefs.ageMode;
  const segments = buildSpeechSegments(text, rate, persona, ageMode);

  if (segments.length === 0) {
    options?.onEnd?.();
    return false;
  }

  stopSpeaking();
  const token = activeToken;
  return speakSegmentSequence(segments, persona, token, options);
}

export function playUiSound(kind: UiSoundKind): void {
  playAmbientSfx(kind);
}

/** Backwards-compatible alias delegating to the shared ambient SFX engine. */
export function playSoftTone(kind: UiSoundKind): void {
  playAmbientSfx(kind);
}
