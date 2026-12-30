import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PronunciationAnalysisMethod, TeacherId } from '../types';
import { requestTeacherTts } from './api';

interface NativeTtsPlugin {
  speak(options: { text: string; lang: string; rate: number; pitch: number }): Promise<void>;
  stop(): Promise<void>;
}

const NativeTTS = registerPlugin<NativeTtsPlugin>('NativeTTS');

let currentAudio: HTMLAudioElement | null = null;
let isSpeakingNow = false;
const speakingListeners = new Set<(speaking: boolean) => void>();

function notifySpeaking(active: boolean) {
  if (isSpeakingNow === active) return;
  isSpeakingNow = active;
  for (const listener of speakingListeners) {
    try {
      listener(active);
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function subscribeSpeakingState(listener: (speaking: boolean) => void): () => void {
  speakingListeners.add(listener);
  listener(isSpeakingNow);
  return () => {
    speakingListeners.delete(listener);
  };
}

/**
 * Provider interface for true acoustic phoneme / stress / intonation evaluation.
 * Not yet connected in this workspace — browser STT only provides transcript word matching.
 */
export interface AcousticPronunciationProvider {
  isAvailable(): boolean;
  evaluateAudio(audioBlob: Blob, targetText: string): Promise<{
    overallScore: number;
    phonemeScore?: number;
    stressScore?: number;
    intonationScore?: number;
  }>;
}

export const unavailableAcousticProvider: AcousticPronunciationProvider = {
  isAvailable: () => false,
  async evaluateAudio() {
    throw new Error('No external acoustic pronunciation provider is configured.');
  },
};

export function stopAllSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.removeAttribute('src');
    currentAudio.load();
    currentAudio = null;
  }
  if (Capacitor.isNativePlatform()) {
    void NativeTTS.stop().catch(() => undefined);
  }
  notifySpeaking(false);
}

function loadBrowserVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve([]);
  }
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return Promise.resolve(existing);
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    window.setTimeout(done, 250);
  });
}

function pickDistinctVoice(
  voices: SpeechSynthesisVoice[],
  teacherId: TeacherId
): { voice: SpeechSynthesisVoice | null; lang: string; rate: number; pitch: number } {
  const enVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const score = (v: SpeechSynthesisVoice, patterns: RegExp[]) => {
    const hay = `${v.name} ${v.voiceURI} ${v.lang}`.toLowerCase();
    for (let i = 0; i < patterns.length; i++) {
      if (patterns[i].test(hay)) return patterns.length - i;
    }
    return 0;
  };

  const pickBest = (patterns: RegExp[], exclude?: SpeechSynthesisVoice | null) => {
    const candidates = enVoices.filter((v) => !exclude || v.voiceURI !== exclude.voiceURI);
    let best: SpeechSynthesisVoice | null = null;
    let bestScore = 0;
    for (const v of candidates) {
      const s = score(v, patterns);
      if (s > bestScore) {
        bestScore = s;
        best = v;
      }
    }
    return best;
  };

  const alexVoice = pickBest([
    /en[-_ ]gb.*(male|daniel|george|oliver|arthur|ryan|brian|alfie)/i,
    /google uk english male/i,
    /daniel|george|oliver|arthur|ryan|thomas/i,
    /en[-_ ]gb/i,
    /(microsoft )?(david|mark|guy|andrew|christopher|eric|roger|steffan)/i,
    /\b(male|man|boy|fred|ralph|alex|aaron|tom|matthew)\b/i,
  ]);

  const emmaVoice = pickBest(
    [
      /en[-_ ]us.*(female|samantha|aria|jenny|ava|allison|zira|michelle|nancy|sarah)/i,
      /google us english/i,
      /samantha|aria|jenny|ava|allison|victoria|karen|zira|emma/i,
      /en[-_ ]us/i,
      /(female|woman|kate|serena|susan|heather|libby|sonia)/i,
    ],
    alexVoice
  );

  // Try to assign a third distinct voice for Ogo (bright/friendly mascot voice).
  const ogoVoice =
    pickBest(
      [
        /en[-_ ](au|ie|nz|ca)/i,
        /moira|tessa|karen|fiona|junior|reed|eddy|shelley|sandy|flo|rocko|grandpa|grandma/i,
        /en[-_ ]gb.*female|google uk english female/i,
        /en[-_ ]us/i,
      ],
      emmaVoice || alexVoice
    ) ||
    enVoices.find(
      (v) => v.voiceURI !== alexVoice?.voiceURI && v.voiceURI !== emmaVoice?.voiceURI
    ) ||
    enVoices[0] ||
    null;

  if (teacherId === 'alex') {
    const v = alexVoice || enVoices[0] || null;
    return { voice: v, lang: v?.lang || 'en-GB', rate: 1.0, pitch: 0.8 };
  }
  if (teacherId === 'ogo') {
    const v = ogoVoice;
    return { voice: v, lang: v?.lang || 'en-US', rate: 0.86, pitch: 1.24 };
  }
  const v = emmaVoice || enVoices[0] || null;
  return { voice: v, lang: v?.lang || 'en-US', rate: 0.98, pitch: 1.06 };
}

const CLIENT_TTS_CACHE_MAX = 80;
const clientTtsCache = new Map<string, { audioBase64: string; mimeType: string }>();
let aiTtsCooldownUntil = 0;

function saveClientTtsCache(key: string, value: { audioBase64: string; mimeType: string }) {
  if (clientTtsCache.size >= CLIENT_TTS_CACHE_MAX) {
    const oldest = clientTtsCache.keys().next().value;
    if (oldest) clientTtsCache.delete(oldest);
  }
  clientTtsCache.set(key, value);
}

function audioFromBase64(audioBase64: string, mimeType: string): HTMLAudioElement {
  const binary = window.atob(audioBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: mimeType });
  const audio = new Audio(URL.createObjectURL(blob));
  audio.dataset.objectUrl = audio.src;
  return audio;
}

async function playAudioElement(audio: HTMLAudioElement): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(playbackTimeout);
      const objectUrl = audio.dataset.objectUrl;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      notifySpeaking(false);
      if (currentAudio === audio) currentAudio = null;
      resolve(ok);
    };
    audio.preload = 'auto';
    audio.setAttribute('playsinline', 'true');
    notifySpeaking(true);
    const playbackTimeout = window.setTimeout(() => finish(false), 20_000);
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);
    // Android WebView can emit transient pause events during audio focus changes.
    // Do not treat pause as a fatal playback error.
    audio.play().catch(() => finish(false));
  });
}

