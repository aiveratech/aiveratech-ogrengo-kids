import type { PronunciationAnalysisMethod, TeacherId } from '../types';
import { requestTeacherTts } from './api';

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
    currentAudio = null;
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

type AudioElementResult = 'ended' | 'failed' | 'stopped';

async function playAudioElement(
  audio: HTMLAudioElement,
  cleanup?: () => void,
): Promise<AudioElementResult> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: AudioElementResult) => {
      if (settled) return;
      settled = true;
      audio.onended = null;
      audio.onerror = null;
      audio.onpause = null;
      cleanup?.();
      notifySpeaking(false);
      if (currentAudio === audio) currentAudio = null;
      resolve(result);
    };
    audio.onended = () => finish('ended');
    audio.onerror = () => finish('failed');
    // A pause is an interruption, never evidence of successful completion.
    audio.onpause = () => finish('stopped');
    notifySpeaking(true);
    audio.play().catch(() => finish('failed'));
  });
}

export type ListeningAudioSource = 'recording' | 'gemini' | 'browser' | 'none';
export type ListeningAudioResult =
  | { status: 'completed'; source: Exclude<ListeningAudioSource, 'none'> }
  | { status: 'failed' | 'stopped'; source: 'none'; reason: string };

export function getListeningAudioPlan(
  asset: ExerciseItemAudioAsset | undefined,
  transcript: string,
): 'verified_asset' | 'tts_fallback' | 'unavailable' {
  if (!asset) return transcript.trim() ? 'tts_fallback' : 'unavailable';
  if (
    asset.status === 'verified' &&
    Boolean(asset.uri) &&
    Boolean(asset.checksumSha256)
  ) return 'verified_asset';
  return asset.ttsFallback && transcript.trim() ? 'tts_fallback' : 'unavailable';
}

type ExerciseItemAudioAsset = {
  status: 'required' | 'planned' | 'available' | 'verified' | 'blocked';
  uri?: string;
  checksumSha256?: string;
  ttsFallback?: boolean;
};

async function playVerifiedAudioAsset(
  asset: ExerciseItemAudioAsset & { uri: string; checksumSha256: string },
): Promise<AudioElementResult> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) return 'failed';
  let objectUrl: string | null = null;
  try {
    const url = new URL(asset.uri, window.location.href);
    if (
      (url.protocol !== 'https:' && url.origin !== window.location.origin) ||
      url.username ||
      url.password
    ) return 'failed';

    const response = await fetch(url.toString(), { credentials: 'omit' });
    if (!response.ok) return 'failed';
    const blob = await response.blob();
    if (!blob.type.toLowerCase().startsWith('audio/')) return 'failed';

    const digest = await window.crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
    const actual = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
    if (actual.toLowerCase() !== asset.checksumSha256.toLowerCase()) return 'failed';

    objectUrl = URL.createObjectURL(blob);
    const audio = new Audio(objectUrl);
    currentAudio = audio;
    const playback = await playAudioElement(audio, () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    });
    return playback;
  } catch {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    return 'failed';
  }
}

export async function playListeningAudio(
  asset: ExerciseItemAudioAsset | undefined,
  transcript: string,
  teacherId: TeacherId = 'emma',
): Promise<ListeningAudioResult> {
  stopAllSpeech();
  const plan = getListeningAudioPlan(asset, transcript);

  if (plan === 'verified_asset' && asset?.uri && asset.checksumSha256) {
    const playback = await playVerifiedAudioAsset({
      status: asset.status,
      uri: asset.uri,
      checksumSha256: asset.checksumSha256,
    });
    if (playback === 'ended') return { status: 'completed', source: 'recording' };
    if (playback === 'stopped') return { status: 'stopped', source: 'none', reason: 'Playback was stopped.' };
    if (!asset.ttsFallback) {
      return { status: 'failed', source: 'none', reason: 'The verified audio asset could not be loaded or played.' };
    }
  } else if (plan === 'unavailable') {
    return {
      status: 'failed',
      source: 'none',
      reason: 'No verified audio asset or explicitly permitted speech fallback is available.',
    };
  }

  const fallback = await speakEnglish(transcript, teacherId, true);
  if (fallback === 'gemini') return { status: 'completed', source: 'gemini' };
  if (fallback === 'browser') return { status: 'completed', source: 'browser' };
  return { status: 'failed', source: 'none', reason: 'Speech synthesis is unavailable or could not play the audio.' };
}

export async function speakEnglish(
  text: string,
  teacherId: TeacherId = 'emma',
  preferAiVoice = true
): Promise<'gemini' | 'browser' | 'none'> {
  stopAllSpeech();

  const cacheKey = `${teacherId}:${text.trim().toLowerCase()}`;
  const cached = clientTtsCache.get(cacheKey);
  if (preferAiVoice && cached) {
    const audio = new Audio(`data:${cached.mimeType};base64,${cached.audioBase64}`);
    currentAudio = audio;
    const played = await playAudioElement(audio);
    if (played === 'ended') return 'gemini';
    if (played === 'stopped') return 'none';
  }

  if (preferAiVoice && Date.now() >= aiTtsCooldownUntil) {
    try {
      const result = await requestTeacherTts(text, teacherId);
      if (result.audioBase64 && result.mimeType) {
        saveClientTtsCache(cacheKey, {
          audioBase64: result.audioBase64,
          mimeType: result.mimeType,
        });
        const audio = new Audio(`data:${result.mimeType};base64,${result.audioBase64}`);
        currentAudio = audio;
        const played = await playAudioElement(audio);
        if (played === 'ended') return 'gemini';
        if (played === 'stopped') return 'none';
      }
      if (result.fallbackToBrowser) {
        const waitSec = result.retryAfterSeconds && result.retryAfterSeconds > 0 ? result.retryAfterSeconds : 60;
        aiTtsCooldownUntil = Date.now() + waitSec * 1000;
      }
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 429) {
        aiTtsCooldownUntil = Date.now() + 60_000;
      }
      // Gracefully fall back to distinct browser speech synthesis voices.
    }
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    const voices = await loadBrowserVoices();
    const chosen = pickDistinctVoice(voices, teacherId);
    return new Promise((resolve) => {
      const utterance = new SpeechSynthesisUtterance(text);
      if (chosen.voice) utterance.voice = chosen.voice;
      utterance.lang = chosen.lang;
      utterance.rate = chosen.rate;
      utterance.pitch = chosen.pitch;
      utterance.onstart = () => notifySpeaking(true);
      utterance.onend = () => {
        notifySpeaking(false);
        resolve('browser');
      };
      utterance.onerror = () => {
        notifySpeaking(false);
        resolve('none');
      };
      notifySpeaking(true);
      window.speechSynthesis.speak(utterance);
    });
  }

  return 'none';
}

export interface SpeechRecognitionHandle {
  stop: () => void;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startListeningEnglish(callbacks: {
  onTranscript: (text: string, isFinal: boolean) => void;
  onError: (msg: string) => void;
  onEnd: () => void;
}): SpeechRecognitionHandle | null {
  if (!isSpeechRecognitionSupported()) {
    callbacks.onError('Speech recognition is not supported in this browser. You can type your response instead.');
    return null;
  }

  const w = window as unknown as {
    SpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      onresult: (e: {
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
      }) => void;
      onerror: (e: { error?: string }) => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };
    webkitSpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      onresult: (e: {
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
      }) => void;
      onerror: (e: { error?: string }) => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };
  };

  const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Rec) return null;

  const recognition = new Rec();
  recognition.lang = 'en-US';
  recognition.interimResults = true;
  recognition.continuous = false;

  recognition.onresult = (event) => {
    let combined = '';
    let finalFlag = false;
    for (let i = 0; i < event.results.length; i++) {
      combined += event.results[i][0].transcript;
      if (event.results[i].isFinal) finalFlag = true;
    }
    callbacks.onTranscript(combined.trim(), finalFlag);
  };

  recognition.onerror = (event) => {
    callbacks.onError(event.error ? `Microphone error: ${event.error}` : 'Could not capture audio.');
  };

  recognition.onend = () => {
    callbacks.onEnd();
  };

  recognition.start();
  return { stop: () => recognition.stop() };
}

/**
 * Transcript word-matching clarity estimator ONLY.
 * Explicitly labeled with method: 'word_match_transcript' and acousticAvailable: false
 * so UI never confuses it with acoustic phoneme/stress/intonation scoring.
 */
export function computeWordMatchClarity(target: string, recognized: string): {
  score: number;
  matchedWords: string[];
  missedWords: string[];
  method: PronunciationAnalysisMethod;
  acousticAvailable: boolean;
} {
  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9'\s]/g, '')
      .split(/\s+/)
      .filter(Boolean);

  const targetWords = clean(target);
  const spokenSet = new Set(clean(recognized));
  if (targetWords.length === 0) {
    return {
      score: 0,
      matchedWords: [],
      missedWords: [],
      method: 'word_match_transcript',
      acousticAvailable: false,
    };
  }

  const matchedWords: string[] = [];
  const missedWords: string[] = [];
  for (const w of targetWords) {
    if (spokenSet.has(w)) {
      matchedWords.push(w);
    } else {
      missedWords.push(w);
    }
  }
  const score = Math.round((matchedWords.length / targetWords.length) * 100);
  return {
    score,
    matchedWords,
    missedWords,
    method: 'word_match_transcript',
    acousticAvailable: false,
  };
}

export function isAudioRecordingSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

export interface AudioRecordingHandle {
  stop: () => void;
}

export async function startAudioRecording(callbacks: {
  onRecorded: (audioBase64: string, mimeType: string) => void;
  onError: (message: string) => void;
  maxDurationMs?: number;
}): Promise<AudioRecordingHandle | null> {
  if (!isAudioRecordingSupported()) {
    callbacks.onError('Mikrofon ses kaydı bu tarayıcıda desteklenmiyor.');
    return null;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
    const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    const chunks: Blob[] = [];
    let stopped = false;

    const cleanup = () => {
      for (const track of stream.getTracks()) track.stop();
    };

    const autoTimer = window.setTimeout(() => {
      if (recorder.state === 'recording') recorder.stop();
    }, callbacks.maxDurationMs || 10_000);

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onerror = () => {
      window.clearTimeout(autoTimer);
      cleanup();
      callbacks.onError('Ses kaydı sırasında mikrofon hatası oluştu.');
    };

    recorder.onstop = () => {
      window.clearTimeout(autoTimer);
      cleanup();
      const outMime = recorder.mimeType || mimeType || 'audio/webm';
      const blob = new Blob(chunks, { type: outMime });
      if (blob.size < 250) {
        callbacks.onError('Ses kaydı çok kısa. Lütfen mikrofona yaklaşarak tekrar konuşun.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const resultStr = typeof reader.result === 'string' ? reader.result : '';
        const base64 = resultStr.includes(',') ? resultStr.split(',')[1] : resultStr;
        if (!base64) {
          callbacks.onError('Ses dosyası çözümlenemedi.');
          return;
        }
        callbacks.onRecorded(base64, outMime.split(';')[0]);
      };
      reader.readAsDataURL(blob);
    };

    recorder.start(250);
    return {
      stop: () => {
        if (stopped) return;
        stopped = true;
        if (recorder.state === 'recording') recorder.stop();
        else cleanup();
      },
    };
  } catch (err) {
    callbacks.onError(
      err instanceof Error ? `Mikrofon izni alınamadı: ${err.message}` : 'Mikrofon erişimi reddedildi.'
    );
    return null;
  }
}
