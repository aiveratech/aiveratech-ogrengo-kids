import { useEffect, useReducer, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Pause, Play, RotateCcw, Volume2, X } from 'lucide-react';
import { OgoCharacter, type OgoState } from './OgoCharacter';
import {
  validateMicroSessionScript,
  type MicroSessionScript,
  type MicroSessionTimelineStep,
} from '../lib/microSessionScript';
import {
  advanceMicroSession,
  completeMicroSession,
  createMicroSessionRuntimeState,
  getActiveMicroSessionStep,
  getActiveMicroSessionTarget,
  retryMicroSessionStep,
  selectMicroSessionOption,
  startMicroSession,
  toggleMicroSessionPause,
} from '../lib/microSessionPlayerState';

interface AgeAwareMicroSessionPlayerProps {
  script: unknown;
  uiLang?: 'tr' | 'en';
  onExit: () => void;
  onSessionStarted?: (sessionId: string) => void;
  onSessionCompleted?: (result: {
    lessonId: string;
    sessionId: string;
    outcome: 'completed';
  }) => void;
}

const COLOR_CARDS: Record<string, { hex: string; labelTr: string; labelEn: string }> = {
  red: { hex: '#E5484D', labelTr: 'Kırmızı kart', labelEn: 'Red card' },
  blue: { hex: '#287CF5', labelTr: 'Mavi kart', labelEn: 'Blue card' },
  yellow: { hex: '#FFD23F', labelTr: 'Sarı kart', labelEn: 'Yellow card' },
};

function speakLocally(text: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve(false);
  }
  window.speechSynthesis.cancel();
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.86;
    utterance.pitch = 1;
    utterance.onend = () => resolve(true);
    utterance.onerror = () => resolve(false);
    window.speechSynthesis.speak(utterance);
  });
}

function stepMessage(step: MicroSessionTimelineStep, uiLang: 'tr' | 'en'): string {
  return (uiLang === 'tr' ? step.teacher_tr : step.teacher_en) ||
    (uiLang === 'tr' ? 'Birlikte öğrenelim.' : 'Let us learn together.');
}

function cardLabel(target: string, uiLang: 'tr' | 'en'): string {
  const card = COLOR_CARDS[target];
  if (card) return uiLang === 'tr' ? card.labelTr : card.labelEn;
  return target;
}

function ColorChoice({
  target,
  uiLang,
  selected,
  disabled,
  onClick,
}: {
  target: string;
  uiLang: 'tr' | 'en';
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const color = COLOR_CARDS[target];
  return (
    <button
      type="button"
      aria-label={cardLabel(target, uiLang)}
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={`group min-h-[112px] min-w-[112px] flex-1 rounded-3xl border-4 p-3 shadow-sm transition-transform focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#287CF5]/35 disabled:cursor-default ${selected ? 'border-[#0D2B6B] scale-[0.98]' : 'border-white hover:-translate-y-1'}`}
      style={{ backgroundColor: color?.hex || '#DCE6F5' }}
    >
      <span className="sr-only">{cardLabel(target, uiLang)}</span>
      <span
        aria-hidden="true"
        className="mx-auto block h-9 w-9 rounded-full border-2 border-white/80 shadow-sm"
        style={{ backgroundColor: color?.hex || '#0D2B6B' }}
      />
    </button>
  );
}

export function AgeAwareMicroSessionPlayer({
  script: rawScript,
  uiLang = 'tr',
  onExit,
  onSessionStarted,
  onSessionCompleted,
}: AgeAwareMicroSessionPlayerProps) {
  const validation = validateMicroSessionScript(rawScript);
  const script: MicroSessionScript | null = validation.ok && validation.script.session_id === 'colors-01'
    ? validation.script
    : null;
  const [runtime, dispatch] = useReducer(
    (_state: ReturnType<typeof createMicroSessionRuntimeState>, action: { type: string; option?: string }) => {
      if (!script) return _state;
      switch (action.type) {
        case 'start': return startMicroSession(_state, script);
        case 'select': return action.option ? selectMicroSessionOption(_state, script, action.option) : _state;
        case 'retry': return retryMicroSessionStep(_state);
        case 'advance': return advanceMicroSession(_state, script);
        case 'pause': return toggleMicroSessionPause(_state);
        case 'complete': return completeMicroSession(_state);
        default: return _state;
      }
    },
    undefined,
    createMicroSessionRuntimeState,
  );
  const [audioState, setAudioState] = useState<'idle' | 'playing' | 'unavailable'>('idle');
  const [audioNotice, setAudioNotice] = useState('');
  const startedNotifiedRef = useRef(false);
  const completedNotifiedRef = useRef(false);

  useEffect(() => () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  if (!script) {
    return (
      <main className="min-h-screen bg-[#F4F8FD] px-4 py-10 flex items-center justify-center">
        <section role="alert" className="w-full max-w-lg rounded-3xl border border-[#DCE6F5] bg-white p-7 text-center shadow-sm">
          <OgoCharacter state="encouraging" size="xl" message={uiLang === 'tr' ? 'Birlikte başka bir yol bulalım.' : 'Let us find another way together.'} />
          <h1 className="mt-4 text-xl font-bold text-[#0D2B6B]">
            {uiLang === 'tr' ? 'Bu mini ders şu anda açılamıyor.' : 'This mini lesson is not available yet.'}
          </h1>
          <p className="mt-2 text-sm text-[#52678E]">
            {uiLang === 'tr' ? 'İçerik doğrulamasından geçemedi. İlerlemen etkilenmedi.' : 'The content did not pass validation. Your progress has not changed.'}
          </p>
          <button type="button" onClick={onExit} className="mt-6 min-h-[56px] rounded-2xl bg-[#287CF5] px-6 font-bold text-white">
            {uiLang === 'tr' ? 'Geri dön' : 'Go back'}
          </button>
        </section>
      </main>
    );
  }

  const activeScript = script as MicroSessionScript;
  const step = getActiveMicroSessionStep(activeScript, runtime);
  const target = getActiveMicroSessionTarget(step, runtime.reviewPromptIndex);
  const isChoiceStep = step?.stage === 'guided_choice' || step?.stage === 'review';
  const isTr = uiLang === 'tr';
  const ogoState: OgoState = runtime.feedback === 'correct'
    ? 'happy'
    : runtime.feedback === 'retry'
      ? 'encouraging'
      : step?.stage === 'greeting'
        ? 'greeting'
        : step?.stage === 'model'
          ? 'speaking'
          : step?.stage === 'review'
            ? 'thinking'
            : step?.stage === 'completion'
              ? 'lessonComplete'
              : 'idle';

  async function replayTarget() {
    if (!target || runtime.paused || audioState === 'playing') return;
    setAudioState('playing');
    setAudioNotice('');
    const played = await speakLocally(target);
    setAudioState(played ? 'idle' : 'unavailable');
    if (!played) {
      setAudioNotice(isTr
        ? 'Bu cihazda sesli okuma kullanılamıyor. İstersen kelimeyi ekranda görebilirsin.'
        : 'Speech is unavailable on this device. You can reveal the word on screen.');
    }
  }

  function startSession() {
    if (startedNotifiedRef.current) return;
    startedNotifiedRef.current = true;
    onSessionStarted?.(activeScript.session_id);
    dispatch({ type: 'start' });
  }

  function finishSession() {
    if (completedNotifiedRef.current) return;
    completedNotifiedRef.current = true;
    dispatch({ type: 'complete' });
    onSessionCompleted?.({
      lessonId: activeScript.lesson_id,
      sessionId: activeScript.session_id,
      outcome: 'completed',
    });
  }

  function togglePause() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setAudioState('idle');
    dispatch({ type: 'pause' });
  }

  const showWord = step?.stage === 'model' || audioState === 'unavailable';

  return (
    <main className="min-h-screen bg-[#F4F8FD] px-3 py-4 sm:px-6 sm:py-7">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] w-full max-w-3xl flex-col">
        <header className="flex items-center justify-between gap-3">
          <button type="button" onClick={onExit} aria-label={isTr ? 'Dersten çık' : 'Exit lesson'} className="flex min-h-[56px] min-w-[56px] items-center justify-center rounded-2xl bg-white text-[#0D2B6B] shadow-sm focus-visible:ring-4 focus-visible:ring-[#287CF5]/30">
            <X className="h-6 w-6" />
          </button>
          <div className="flex-1 text-center">
            <p className="text-xs font-bold uppercase tracking-wide text-[#52678E]">{isTr ? 'OGO ile mini ders' : 'OGO micro lesson'}</p>
            <h1 className="text-base font-extrabold text-[#0D2B6B]">{isTr ? activeScript.title.tr : activeScript.title.en}</h1>
          </div>
          {runtime.started && !runtime.completed ? (
            <button type="button" onClick={togglePause} aria-label={runtime.paused ? (isTr ? 'Devam et' : 'Resume') : (isTr ? 'Duraklat' : 'Pause')} className="flex min-h-[56px] min-w-[56px] items-center justify-center rounded-2xl bg-white text-[#0D2B6B] shadow-sm focus-visible:ring-4 focus-visible:ring-[#287CF5]/30">
              {runtime.paused ? <Play className="h-6 w-6" /> : <Pause className="h-6 w-6" />}
            </button>
          ) : <span className="min-w-[56px]" />}
        </header>

        <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#DCE6F5]" aria-label={isTr ? 'Ders adımları' : 'Lesson steps'}>
          <div className="h-full rounded-full bg-[#19C6C5] transition-all" style={{ width: `${Math.min(100, Math.round(((runtime.stepIndex + 1) / activeScript.timeline.length) * 100))}%` }} />
        </div>

        <section className="flex flex-1 flex-col items-center justify-center py-6">
          <div className="mb-5 flex flex-col items-center gap-2">
            <OgoCharacter state={ogoState} size="2xl" uiLang={uiLang} interactive={false} message={runtime.feedback === 'retry' ? (isTr ? 'Sorun değil. Birlikte tekrar deneyelim.' : 'That is okay. Let us try together.') : runtime.feedback === 'correct' ? (isTr ? 'Harika dinledin!' : 'Great listening!') : step ? stepMessage(step, uiLang) : null} />
          </div>

          {runtime.paused ? (
            <div className="w-full max-w-xl rounded-3xl border border-[#DCE6F5] bg-white p-7 text-center shadow-sm">
              <h2 className="text-2xl font-extrabold text-[#0D2B6B]">{isTr ? 'Mola zamanı' : 'Taking a break'}</h2>
              <p className="mt-2 text-[#52678E]">{isTr ? 'Hazır olduğunda kaldığımız yerden devam edebiliriz.' : 'We can continue whenever you are ready.'}</p>
              <button type="button" onClick={togglePause} className="mt-6 min-h-[56px] rounded-2xl bg-[#287CF5] px-7 font-bold text-white">{isTr ? 'Devam et' : 'Resume'}</button>
            </div>
          ) : !runtime.started ? (
            <div className="w-full max-w-xl text-center">
              <p className="text-lg font-semibold text-[#0D2B6B]">{step ? stepMessage(step, uiLang) : ''}</p>
              <button type="button" onClick={startSession} className="mt-7 inline-flex min-h-[60px] items-center gap-3 rounded-2xl bg-[#287CF5] px-9 text-lg font-extrabold text-white shadow-lg shadow-[#287CF5]/20">
                {isTr ? 'Haydi başlayalım' : 'Let us begin'} <ArrowRight className="h-5 w-5" />
              </button>
            </div>
          ) : step?.stage === 'completion' ? (
            <div className="w-full max-w-xl text-center">
              <h2 className="text-2xl font-extrabold text-[#0D2B6B]">{isTr ? 'Harika çalıştın!' : 'Lovely learning!'}</h2>
              <p className="mt-2 text-[#52678E]">{isTr ? 'Renkleri birlikte keşfettik. İstersen sonra yeniden oynayabiliriz.' : 'We explored colors together. You can play again later.'}</p>
              <button type="button" onClick={finishSession} className="mt-7 min-h-[60px] rounded-2xl bg-[#287CF5] px-9 text-lg font-extrabold text-white">
                {isTr ? 'Tamamla' : 'Finish'}
              </button>
            </div>
          ) : step?.stage === 'model' ? (
            <div className="w-full max-w-xl text-center">
              <div className="mx-auto flex h-48 w-full max-w-sm items-center justify-center rounded-[2rem] border-8 border-white shadow-lg" style={{ backgroundColor: COLOR_CARDS[target || '']?.hex || '#DCE6F5' }}>
                {showWord && <span className="rounded-xl bg-white/95 px-6 py-3 text-3xl font-black lowercase text-[#0D2B6B] shadow-sm">{target}</span>}
              </div>
              <button type="button" onClick={replayTarget} disabled={audioState === 'playing'} className="mt-5 inline-flex min-h-[56px] items-center gap-3 rounded-2xl border-2 border-[#287CF5] bg-white px-6 font-bold text-[#0D2B6B] disabled:opacity-60">
                <Volume2 className="h-5 w-5" /> {audioState === 'playing' ? (isTr ? 'Dinle...' : 'Playing...') : (isTr ? 'Kelimeyi dinle' : 'Listen to the word')}
              </button>
              {audioNotice && <p role="status" className="mt-3 text-sm text-[#52678E]">{audioNotice}</p>}
              <button type="button" onClick={() => dispatch({ type: 'advance' })} className="mt-5 block min-h-[56px] w-full rounded-2xl bg-[#287CF5] px-7 font-bold text-white">{isTr ? 'Devam et' : 'Continue'}</button>
            </div>
          ) : isChoiceStep && step ? (
            <div className="w-full max-w-xl text-center">
              <p className="text-base font-semibold text-[#52678E]">{isTr ? 'Dinle ve doğru renk kartını seç.' : 'Listen and choose the correct color.'}</p>
              <button type="button" onClick={replayTarget} disabled={audioState === 'playing'} className="mt-4 inline-flex min-h-[56px] items-center gap-3 rounded-2xl border-2 border-[#287CF5] bg-white px-6 font-bold text-[#0D2B6B] disabled:opacity-60">
                <Volume2 className="h-5 w-5" /> {audioState === 'playing' ? (isTr ? 'Dinle...' : 'Playing...') : (isTr ? 'Tekrar dinle' : 'Listen again')}
              </button>
              <div className="mt-6 flex flex-wrap justify-center gap-4">
                {(step.options || []).map((option) => (
                  <ColorChoice
                    key={option}
                    target={option}
                    uiLang={uiLang}
                    selected={runtime.selectedOption === option}
                    disabled={runtime.feedback === 'correct'}
                    onClick={() => dispatch({ type: 'select', option })}
                  />
                ))}
              </div>
              {runtime.feedback === 'retry' && (
                <div role="status" className="mt-5 rounded-2xl bg-[#EAF3FF] p-4 text-sm font-semibold text-[#0D2B6B]">
                  {isTr ? 'Sorun değil. Kelimeyi yeniden dinleyelim.' : 'That is okay. Let us listen again.'}
                  <button type="button" onClick={() => { dispatch({ type: 'retry' }); void replayTarget(); }} className="mt-3 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl bg-white font-bold text-[#0D2B6B]">
                    <RotateCcw className="h-4 w-4" /> {isTr ? 'Yeniden dene' : 'Try again'}
                  </button>
                </div>
              )}
              {runtime.feedback === 'correct' && (
                <div role="status" className="mt-5 rounded-2xl bg-[#E6F9F9] p-4 text-[#0D2B6B]">
                  <p className="inline-flex items-center gap-2 font-bold"><CheckCircle2 className="h-5 w-5 text-[#0D9488]" /> {isTr ? 'Evet! Harika dinledin.' : 'Yes! Great listening.'}</p>
                  <button type="button" onClick={() => dispatch({ type: 'advance' })} className="mt-3 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl bg-[#287CF5] font-bold text-white">
                    {isTr ? 'Devam et' : 'Continue'} <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
              {audioNotice && <p role="status" className="mt-3 text-sm text-[#52678E]">{audioNotice}</p>}
              {audioState === 'unavailable' && target && (
                <p className="mt-3 rounded-xl bg-white px-5 py-3 text-xl font-extrabold lowercase text-[#0D2B6B]" role="status">
                  {target}
                </p>
              )}
            </div>
          ) : (
            <div className="w-full max-w-xl rounded-3xl bg-white p-6 text-center text-[#52678E]">
              {isTr ? 'Bu adım için içerik bulunamadı.' : 'No content is available for this step.'}
            </div>
          )}
        </section>

        <footer className="pb-safe pt-3 text-center text-xs text-[#52678E]">
          {isTr ? 'Ceza yok • Süre baskısı yok • İstediğin zaman mola verebilirsin' : 'No penalties • No time pressure • Take a break whenever you like'}
          {audioState === 'idle' && <span className="mt-1 block">{isTr ? 'Ses: cihazın yerel en-US konuşma motoru (kayıtlı öğretmen sesi değil).' : 'Audio: device-local en-US speech synthesis (not a recorded teacher voice).'}</span>}
        </footer>
      </div>
    </main>
  );
}
