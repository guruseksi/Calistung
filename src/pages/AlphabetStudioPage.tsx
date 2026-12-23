import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Eye,
  EyeOff,
  LayoutGrid,
  PenLine,
  Play,
  RotateCcw,
  Undo2,
  Volume2,
} from 'lucide-react';
import {
  ALPHABET_ITEMS,
  ALPHABET_STAGES,
  buildAlphabetStageQuiz,
  countCompletedReadingLetters,
  countCompletedWritingLetters,
  getAlphabetLetter,
  getAlphabetStage,
  getStageLetters,
  isStageCompleted,
  mergeAlphabetProgress,
  type AlphabetLetterItem,
  type AlphabetStageId,
} from '../content/alphabet';
import { createShuffleSeed } from '../features/adaptive-learning/shuffle';
import { useApp } from '../app/AppContext';
import { AnswerOption, FeedbackPanel } from '../components/ActivityPrimitives';
import { TrophyIllustration } from '../components/ArtworkImage';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { BackToMapButton } from '../components/BackToMapButton';
import { AudioButton, OfflineIndicator, ProgressIndicator } from '../components/CommonUI';
import {
  LetterTracingCanvas,
  type LetterTracingCanvasHandle,
  type LetterTracingStats,
} from '../components/LetterTracingCanvas';
import { LetterWordVisual } from '../components/LetterWordVisual';
import { MatchPairBoard } from '../components/MatchPairBoard';
import { MagneticButton } from '../components/MotionPrimitives';
import { playUiSound, speakIndonesian, stopSpeaking } from '../services/audio';

type StudioMode = 'reading' | 'writing';
type ReadingStep = 'learn' | 'blend' | 'quiz';
type WritingStep = 'write' | 'type' | 'quiz';
type LetterCase = 'upper' | 'lower';

const INK_SWATCHES = [
  { id: 'navy', label: 'Tinta biru tua', color: '#0F1B3D' },
  { id: 'violet', label: 'Tinta ungu', color: '#6D28D9' },
  { id: 'emerald', label: 'Tinta hijau', color: '#047857' },
] as const;

export const AlphabetStudioPage: React.FC = () => {
  const {
    activeProfile,
    alphabetDomain,
    alphabetInitialLetter,
    exitAlphabetStudio,
    recordAlphabetProgress,
  } = useApp();

  const initialMode: StudioMode = alphabetDomain === 'writing' ? 'writing' : 'reading';
  const initialLetter = getAlphabetLetter(alphabetInitialLetter ?? 'A');

  const [mode, setMode] = useState<StudioMode>(initialMode);
  const [activeStageId, setActiveStageId] = useState<AlphabetStageId>(initialLetter.stageId);
  const [activeUpper, setActiveUpper] = useState<string>(initialLetter.upper);
  const [showAllGrid, setShowAllGrid] = useState<boolean>(false);

  const [readingStep, setReadingStep] = useState<ReadingStep>('learn');
  const [writingStep, setWritingStep] = useState<WritingStep>('write');
  const [poppedKey, setPoppedKey] = useState<string | null>(null);

  // State latihan menulis
  const [letterCase, setLetterCase] = useState<LetterCase>('upper');
  const [showGuide, setShowGuide] = useState<boolean>(true);
  const [inkColor, setInkColor] = useState<string>(INK_SWATCHES[0].color);
  const [replayTrigger, setReplayTrigger] = useState<number>(0);
  const [strokeStats, setStrokeStats] = useState<LetterTracingStats>({ strokeCount: 0, coverage: 0 });
  const [writeNotice, setWriteNotice] = useState<string | null>(null);
  const canvasRef = useRef<LetterTracingCanvasHandle | null>(null);

  // State latihan mengetik (3 mini target per huruf)
  const [typeIdx, setTypeIdx] = useState<number>(0);
  const [typedValue, setTypedValue] = useState<string>('');
  const [typeFeedback, setTypeFeedback] = useState<{ tone: 'correct' | 'encourage'; message: string } | null>(null);

  // State mini-kuis tahap
  const [quizIdx, setQuizIdx] = useState<number>(0);
  const [quizSolved, setQuizSolved] = useState<boolean>(false);
  const [quizWrong, setQuizWrong] = useState<string | null>(null);
  const [quizDone, setQuizDone] = useState<boolean>(false);
  const [celebrationKey, setCelebrationKey] = useState<number>(0);
  const [quizRunKey, setQuizRunKey] = useState<number>(0);
  const [quizSeed, setQuizSeed] = useState<string>(() => createShuffleSeed('alpha'));

  const mainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setMode(alphabetDomain === 'writing' ? 'writing' : 'reading');
    const target = getAlphabetLetter(alphabetInitialLetter ?? 'A');
    setActiveStageId(target.stageId);
    setActiveUpper(target.upper);
    setReadingStep('learn');
    setWritingStep('write');
    setLetterCase('upper');
    setShowAllGrid(false);
    setWriteNotice(null);
    return () => stopSpeaking();
  }, [alphabetDomain, alphabetInitialLetter]);

  const soundEnabled = activeProfile?.settings.soundEnabled ?? true;
  const speechRate = activeProfile?.settings.speechRate ?? 0.95;
  const alphaProgress = activeProfile?.alphabetProgress;

  const activeStage = useMemo(() => getAlphabetStage(activeStageId), [activeStageId]);
  const stageLetters = useMemo(() => getStageLetters(activeStageId), [activeStageId]);
  const activeLetter = useMemo(() => getAlphabetLetter(activeUpper), [activeUpper]);

  const readSet = useMemo(() => new Set(alphaProgress?.readLetters ?? []), [alphaProgress?.readLetters]);
  const upperSet = useMemo(() => new Set(alphaProgress?.writtenUpper ?? []), [alphaProgress?.writtenUpper]);
  const lowerSet = useMemo(() => new Set(alphaProgress?.writtenLower ?? []), [alphaProgress?.writtenLower]);

  const doneCount = useMemo(
    () => (mode === 'reading' ? countCompletedReadingLetters(alphaProgress) : countCompletedWritingLetters(alphaProgress)),
    [mode, alphaProgress]
  );

  const quizItems = useMemo(() => buildAlphabetStageQuiz(activeStage, mode, quizSeed), [activeStage, mode, quizSeed]);
  const currentQuiz = quizItems[quizIdx];

  const activeChar = letterCase === 'upper' ? activeLetter.upper : activeLetter.lower;
  const isReadDone = readSet.has(activeLetter.upper);
  const isUpperDone = upperSet.has(activeLetter.upper);
  const isLowerDone = lowerSet.has(activeLetter.upper);
  const isBothWritten = isUpperDone && isLowerDone;

  const typingTargets = useMemo(
    () => [
      {
        label: `Ketik huruf besar ${activeLetter.upper}`,
        expected: activeLetter.upper,
        placeholder: activeLetter.upper,
        caseSensitive: true,
      },
      {
        label: `Ketik huruf kecil ${activeLetter.lower}`,
        expected: activeLetter.lower,
        placeholder: activeLetter.lower,
        caseSensitive: true,
      },
      {
        label: `Ketik kata ${activeLetter.exampleWord.toLowerCase()}`,
        expected: activeLetter.exampleWord.toLowerCase(),
        placeholder: activeLetter.exampleWord.toLowerCase(),
        caseSensitive: false,
      },
    ],
    [activeLetter]
  );
  const currentTypeTarget = typingTargets[typeIdx];
  const typingCompleted = typeIdx >= typingTargets.length;

  const triggerPop = useCallback((key: string) => {
    setPoppedKey(null);
    window.requestAnimationFrame(() => setPoppedKey(key));
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (!soundEnabled) return;
      stopSpeaking();
      speakIndonesian(text, { rate: speechRate });
    },
    [soundEnabled, speechRate]
  );

  const resetQuiz = useCallback(() => {
    setQuizIdx(0);
    setQuizSolved(false);
    setQuizWrong(null);
    setQuizDone(false);
    setQuizRunKey((k) => k + 1);
    setQuizSeed(createShuffleSeed('alpha'));
  }, []);

  const resetTyping = useCallback(() => {
    setTypeIdx(0);
    setTypedValue('');
    setTypeFeedback(null);
  }, []);

  const selectLetter = useCallback(
    (item: AlphabetLetterItem, options?: { keepStep?: boolean; speakNow?: boolean }) => {
      stopSpeaking();
      setActiveUpper(item.upper);
      setActiveStageId(item.stageId);
      setLetterCase('upper');
      setStrokeStats({ strokeCount: 0, coverage: 0 });
      setWriteNotice(null);
      resetTyping();
      if (!options?.keepStep) {
        if (mode === 'reading' && readingStep === 'quiz') setReadingStep('learn');
        if (mode === 'writing' && writingStep === 'quiz') setWritingStep('write');
      }
      if (options?.speakNow !== false) {
        speak(item.audioText);
      }
    },
    [mode, readingStep, writingStep, resetTyping, speak]
  );

  const handleSelectStage = (stageId: AlphabetStageId) => {
    if (soundEnabled) playUiSound('tap');
    stopSpeaking();
    setShowAllGrid(false);
    setActiveStageId(stageId);
    const letters = getStageLetters(stageId);
    if (!letters.some((l) => l.upper === activeUpper) && letters[0]) {
      setActiveUpper(letters[0].upper);
      setLetterCase('upper');
      setStrokeStats({ strokeCount: 0, coverage: 0 });
      setWriteNotice(null);
      resetTyping();
    }
    resetQuiz();
  };

  const handleSwitchMode = (nextMode: StudioMode) => {
    if (nextMode === mode) return;
    if (soundEnabled) playUiSound('nav');
    stopSpeaking();
    setMode(nextMode);
    setReadingStep('learn');
    setWritingStep('write');
    setLetterCase('upper');
    setStrokeStats({ strokeCount: 0, coverage: 0 });
    setWriteNotice(null);
    resetTyping();
    resetQuiz();
    mainRef.current?.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleBack = () => {
    stopSpeaking();
    if (soundEnabled) playUiSound('nav');
    exitAlphabetStudio(mode);
  };

  // Navigasi mundur/maju mengikuti urutan tahap atau A-Z saat grid semua dibuka
  const navList = showAllGrid ? ALPHABET_ITEMS : stageLetters;
  const navIdx = Math.max(0, navList.findIndex((item) => item.upper === activeLetter.upper));
  const hasPrev = navIdx > 0 || (!showAllGrid && activeStage.order > 1);
  const hasNext = navIdx < navList.length - 1 || (!showAllGrid && activeStage.order < ALPHABET_STAGES.length);

  const goPrevLetter = () => {
    if (soundEnabled) playUiSound('tap');
    if (navIdx > 0) {
      selectLetter(navList[navIdx - 1], { keepStep: true, speakNow: false });
      return;
    }
    if (!showAllGrid && activeStage.order > 1) {
      const prevStage = ALPHABET_STAGES[activeStage.order - 2];
      const letters = getStageLetters(prevStage.id);
      if (letters[letters.length - 1]) {
        selectLetter(letters[letters.length - 1], { keepStep: true, speakNow: false });
        resetQuiz();
      }
    }
  };

  const goNextLetter = () => {
    if (soundEnabled) playUiSound('tap');
    if (navIdx < navList.length - 1) {
      selectLetter(navList[navIdx + 1], { keepStep: true, speakNow: false });
      return;
    }
    if (!showAllGrid && activeStage.order < ALPHABET_STAGES.length) {
      const nextStage = ALPHABET_STAGES[activeStage.order];
      const letters = getStageLetters(nextStage.id);
      if (letters[0]) {
        selectLetter(letters[0], { keepStep: true, speakNow: false });
        resetQuiz();
      }
    }
  };

  const handleMarkReadAndAdvance = async () => {
    stopSpeaking();
    if (soundEnabled) playUiSound('gentle_ok');
    await recordAlphabetProgress((prev) =>
      mergeAlphabetProgress(prev, { type: 'mark_read', letters: [activeLetter.upper] })
    );
    if (!showAllGrid && navIdx === stageLetters.length - 1) {
      setReadingStep('blend');
      return;
    }
    if (navIdx < navList.length - 1) {
      selectLetter(navList[navIdx + 1], { keepStep: true, speakNow: false });
    }
  };

  const handleSaveTrace = async () => {
    if (strokeStats.strokeCount === 0) return;
    const isUpper = letterCase === 'upper';
    const nextUpperDone = isUpper ? true : isUpperDone;
    const nextLowerDone = isUpper ? isLowerDone : true;
    const neat = strokeStats.coverage >= 0.42;

    if (soundEnabled) playUiSound(nextUpperDone && nextLowerDone ? 'gentle_ok' : 'select');
    await recordAlphabetProgress((prev) =>
      mergeAlphabetProgress(prev, {
        type: isUpper ? 'mark_written_upper' : 'mark_written_lower',
        letter: activeLetter.upper,
      })
    );

    if (nextUpperDone && nextLowerDone) {
      setWriteNotice(
        neat
          ? `Hebat! Huruf ${activeLetter.upper} dan ${activeLetter.lower} sudah rapi dan lengkap.`
          : `Bagus! Huruf ${activeLetter.upper} dan ${activeLetter.lower} tersimpan.`
      );
      return;
    }

    if (isUpper && !isLowerDone) {
      setLetterCase('lower');
      setStrokeStats({ strokeCount: 0, coverage: 0 });
      setWriteNotice(
        neat
          ? `Huruf ${activeLetter.upper} rapi! Sekarang lanjut huruf kecil ${activeLetter.lower}.`
          : `Huruf ${activeLetter.upper} tersimpan! Sekarang coba huruf kecil ${activeLetter.lower}.`
      );
      return;
    }

    if (!isUpper && !isUpperDone) {
      setLetterCase('upper');
      setStrokeStats({ strokeCount: 0, coverage: 0 });
      setWriteNotice(`Huruf ${activeLetter.lower} tersimpan! Sekarang lengkapi huruf besar ${activeLetter.upper}.`);
    }
  };

  const handleCheckTyped = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentTypeTarget) return;
    const trimmed = typedValue.trim();
    if (!trimmed) return;
    const matched = currentTypeTarget.caseSensitive
      ? trimmed === currentTypeTarget.expected
      : trimmed.toLowerCase() === currentTypeTarget.expected.toLowerCase();

    if (matched) {
      if (soundEnabled) playUiSound('gentle_ok');
      const nextIdx = typeIdx + 1;
      setTypeIdx(nextIdx);
      setTypedValue('');
      setTypeFeedback(
        nextIdx >= typingTargets.length
          ? { tone: 'correct', message: `Semua latihan ketik huruf ${activeLetter.upper} tepat!` }
          : { tone: 'correct', message: 'Tepat! Lanjut target berikutnya.' }
      );
    } else {
      if (soundEnabled) playUiSound('gentle_nudge');
      const caseOnlyDiff =
        currentTypeTarget.caseSensitive &&
        trimmed.toLowerCase() === currentTypeTarget.expected.toLowerCase();
      setTypeFeedback({
        tone: 'encourage',
        message: caseOnlyDiff
          ? currentTypeTarget.expected === activeLetter.upper
            ? `Gunakan huruf besar ${activeLetter.upper} ya (tekan tombol Shift).`
            : `Gunakan huruf kecil ${activeLetter.lower} ya.`
          : `Belum tepat. Coba ketik "${currentTypeTarget.expected}".`,
      });
    }
  };

  const handleSelectQuizOption = (optionId: string) => {
    if (!currentQuiz || currentQuiz.kind === 'match_case' || quizSolved) return;
    if (optionId === currentQuiz.correctId) {
      if (soundEnabled) playUiSound('gentle_ok');
      setQuizSolved(true);
      setQuizWrong(null);
    } else {
      if (soundEnabled) playUiSound('gentle_nudge');
      setQuizWrong(optionId);
    }
  };

  const handleQuizMatch = useCallback(
    (_answer: string, meta?: { selfChecked?: boolean; isWrongAttempt?: boolean }) => {
      if (quizSolved) return;
      if (meta?.isWrongAttempt) {
        if (soundEnabled) playUiSound('gentle_nudge');
        setQuizWrong('mismatch');
        return;
      }
      if (soundEnabled) playUiSound('gentle_ok');
      setQuizSolved(true);
      setQuizWrong(null);
    },
    [quizSolved, soundEnabled]
  );

  const handleNextQuiz = async () => {
    stopSpeaking();
    if (quizIdx + 1 < quizItems.length) {
      if (soundEnabled) playUiSound('tap');
      setQuizIdx((i) => i + 1);
      setQuizSolved(false);
      setQuizWrong(null);
      return;
    }
    if (soundEnabled) playUiSound('celebrate');
    await recordAlphabetProgress((prev) =>
      mergeAlphabetProgress(prev, {
        type: mode === 'reading' ? 'complete_stage_reading' : 'complete_stage_writing',
        stageId: activeStage.id,
      })
    );
    setCelebrationKey((k) => k + 1);
    setQuizDone(true);
  };

  const handleAdvanceNextStageFromQuiz = () => {
    const nextStage = ALPHABET_STAGES[activeStage.order];
    if (!nextStage) {
      resetQuiz();
      return;
    }
    if (soundEnabled) playUiSound('start');
    setActiveStageId(nextStage.id);
    setShowAllGrid(false);
    const first = getStageLetters(nextStage.id)[0];
    if (first) {
      setActiveUpper(first.upper);
      setLetterCase('upper');
      setStrokeStats({ strokeCount: 0, coverage: 0 });
      setWriteNotice(null);
      resetTyping();
    }
    resetQuiz();
    if (mode === 'reading') setReadingStep('learn');
    else setWritingStep('write');
  };

  const currentStep = mode === 'reading' ? readingStep : writingStep;
  const headerAudioText =
    currentStep === 'quiz' && currentQuiz && !quizDone
      ? currentQuiz.audioText
      : mode === 'reading' && readingStep === 'blend'
        ? `Rangkaian bunyi huruf ${activeLetter.upper}: ${activeLetter.syllables.join(', ')}.`
        : activeLetter.audioText;

  const activeSteps = letterCase === 'upper' ? activeLetter.upperSteps : activeLetter.lowerSteps;

  if (!activeProfile) return null;

  return (
    <div className="rt-app-shell bg-[#F6F3FF] text-ink">
      <OfflineIndicator />

      {/* Header studio */}
      <header className="shrink-0 w-full bg-white border-b border-[#E4DCFF] pt-safe">
        <div className="max-w-[920px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center gap-3">
          <BackToMapButton variant="header" onClick={handleBack} />

          <div className="flex-1 min-w-0">
            <ProgressIndicator
              value={doneCount}
              max={26}
              showPercent={false}
              tone={doneCount === 26 ? 'success' : 'accent'}
              size="md"
            />
          </div>

          <span
            data-testid="alphabet-progress-count"
            className="text-xs font-mono font-semibold tabular-nums text-ink-muted shrink-0 min-w-[40px] text-right"
          >
            {doneCount}/26
          </span>

          {soundEnabled && (
            <AudioButton
              key={`${mode}-${currentStep}-${activeLetter.upper}-${quizIdx}-${quizDone}`}
              text={headerAudioText}
              label="Dengar panduan huruf"
              rate={speechRate}
              iconOnly
              className="rounded-full shrink-0"
            />
          )}
        </div>
      </header>

      {/* Area kerja utama */}
      <main ref={mainRef} id="main-content" className="rt-canvas-scroll px-3 sm:px-6 py-3.5 sm:py-4 flex flex-col">
        <div className="max-w-[920px] mx-auto w-full flex-1 flex flex-col gap-3 sm:gap-3.5">
          {/* Baris 1: Judul, pemilih 3 langkah, & pintasan ganti Membaca/Menulis */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <h1 className="font-display font-extrabold text-xl sm:text-2xl text-[#0F1B3D] leading-tight truncate">
                  {mode === 'reading' ? 'Belajar Huruf A–Z' : 'Menulis Huruf A–Z'}
                </h1>
                <p className="text-xs font-semibold text-[#4B5575] mt-0.5 truncate">
                  Tahap {activeStage.order} · {activeStage.title}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleSwitchMode(mode === 'reading' ? 'writing' : 'reading')}
                className="sm:hidden inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-white border border-[#D5CCF0] text-xs font-bold text-[#0F1B3D] hover:border-[#7C3AED] cursor-pointer shrink-0"
              >
                {mode === 'reading' ? (
                  <>
                    <PenLine className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
                    <span>Tulis</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
                    <span>Baca</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div
                role="tablist"
                aria-label="Langkah belajar huruf"
                className="flex-1 sm:flex-initial bg-[#ECE6FF] p-1 rounded-xl border border-[#D8CEFF] grid grid-cols-3 gap-1"
              >
                {(mode === 'reading'
                  ? [
                      { id: 'learn', label: '1. Kenali' },
                      { id: 'blend', label: '2. Suku Kata' },
                      { id: 'quiz', label: '3. Kuis' },
                    ]
                  : [
                      { id: 'write', label: '1. Tulis' },
                      { id: 'type', label: '2. Ketik' },
                      { id: 'quiz', label: '3. Kuis' },
                    ]
                ).map((tab) => {
                  const selected = currentStep === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => {
                        if (soundEnabled) playUiSound('tap');
                        stopSpeaking();
                        if (mode === 'reading') setReadingStep(tab.id as ReadingStep);
                        else setWritingStep(tab.id as WritingStep);
                        if (tab.id === 'quiz') resetQuiz();
                        if (tab.id === 'type') resetTyping();
                      }}
                      className={`min-h-[34px] px-2.5 sm:px-3.5 rounded-lg text-xs font-display font-extrabold whitespace-nowrap transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#0F1B3D] text-white shadow-[0_2px_6px_rgba(15,27,61,0.18)]'
                          : 'text-[#3F4868] hover:text-[#0F1B3D]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => handleSwitchMode(mode === 'reading' ? 'writing' : 'reading')}
                className="hidden sm:inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl bg-white border border-[#D5CCF0] text-xs font-bold text-[#0F1B3D] hover:border-[#7C3AED] hover:bg-[#FAF8FF] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                {mode === 'reading' ? (
                  <>
                    <PenLine className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
                    <span>Latih Tulis</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
                    <span>Baca &amp; Dengar</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Baris 2: Pemilih 5 tahap terstruktur + tombol Semua A-Z (selalu terlihat di kanan) */}
          <div className="flex items-center gap-1.5" aria-label="Pilih tahap huruf">
            <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {ALPHABET_STAGES.map((stage) => {
                const isSelected = !showAllGrid && activeStageId === stage.id;
                const completed = isStageCompleted(stage, mode, alphaProgress);
                return (
                  <button
                    key={stage.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectStage(stage.id)}
                    className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 rounded-xl border text-xs font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                      isSelected
                        ? 'bg-[#0F1B3D] text-white border-[#0F1B3D] shadow-[0_2px_8px_rgba(15,27,61,0.16)]'
                        : 'bg-white text-[#1E293B] border-[#DDD6FE] hover:border-[#A78BFA]'
                    }`}
                  >
                    <span>
                      {stage.order}. {stage.shortLabel}
                    </span>
                    {completed && (
                      <Check
                        className={`w-3.5 h-3.5 stroke-[3] ${isSelected ? 'text-[#FDE68A]' : 'text-[#047857]'}`}
                        aria-label="Selesai"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-pressed={showAllGrid}
              onClick={() => {
                if (soundEnabled) playUiSound('tap');
                setShowAllGrid((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl border text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                showAllGrid
                  ? 'bg-[#5B21B6] text-white border-[#5B21B6] shadow-[0_2px_8px_rgba(91,33,182,0.22)]'
                  : 'bg-white text-[#5B21B6] border-[#C4B5FD] hover:bg-[#EFEAFF]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              <span>A–Z</span>
            </button>
          </div>

          {/* Baris 3: Rel huruf tahap aktif atau papan lengkap 26 huruf A-Z */}
          {showAllGrid ? (
            <div
              data-testid="alphabet-all-grid"
              className="grid grid-cols-6 sm:grid-cols-9 lg:grid-cols-[repeat(13,minmax(0,1fr))] gap-1.5 rt-fade-in"
            >
              {ALPHABET_ITEMS.map((item) => {
                const selected = item.upper === activeLetter.upper;
                const done =
                  mode === 'reading'
                    ? readSet.has(item.upper)
                    : upperSet.has(item.upper) && lowerSet.has(item.upper);
                const partial =
                  mode === 'writing' && !done && (upperSet.has(item.upper) || lowerSet.has(item.upper));
                return (
                  <button
                    key={item.upper}
                    type="button"
                    aria-pressed={selected}
                    aria-label={`Huruf ${item.upper} ${item.lower}${done ? ', selesai' : partial ? ', sebagian' : ''}`}
                    onClick={() => {
                      if (soundEnabled) playUiSound('tap');
                      selectLetter(item, { speakNow: mode === 'reading' });
                    }}
                    className={`relative min-h-[44px] rounded-xl border font-display font-extrabold text-sm inline-flex items-center justify-center transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#0F1B3D] text-white border-[#0F1B3D] shadow-[0_4px_12px_rgba(15,27,61,0.2)]'
                        : done
                          ? 'bg-[#ECFDF5] text-[#065F46] border-[#6EE7B7] hover:border-[#059669]'
                          : 'bg-white text-[#0F1B3D] border-[#DDD6FE] hover:border-[#7C3AED]'
                    }`}
                  >
                    <span className="inline-flex items-baseline gap-0.5 leading-none">
                      <span>{item.upper}</span>
                      <span className={`text-xs ${selected ? 'text-[#DDD6FE]' : done ? 'text-[#047857]' : 'text-[#6D28D9]'}`}>
                        {item.lower}
                      </span>
                    </span>
                    {done && (
                      <span
                        aria-hidden="true"
                        className={`absolute top-1 right-1 w-2 h-2 rounded-full ${
                          selected ? 'bg-[#F5C451]' : 'bg-[#059669]'
                        }`}
                      />
                    )}
                    {partial && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#D97706]"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div
              data-testid="alphabet-stage-rail"
              className={`grid gap-1.5 sm:gap-2.5 ${
                stageLetters.length === 6 ? 'grid-cols-6' : 'grid-cols-5'
              }`}
            >
              {stageLetters.map((item) => {
                const selected = item.upper === activeLetter.upper && currentStep !== 'quiz';
                const uDone = upperSet.has(item.upper);
                const lDone = lowerSet.has(item.upper);
                const done = mode === 'reading' ? readSet.has(item.upper) : uDone && lDone;
                const partial = mode === 'writing' && !done && (uDone || lDone);
                return (
                  <button
                    key={item.upper}
                    type="button"
                    aria-pressed={selected}
                    aria-label={`Pilih huruf ${item.upper} ${item.lower}${done ? ', selesai' : ''}`}
                    onClick={() => {
                      if (soundEnabled) playUiSound('tap');
                      selectLetter(item, { speakNow: mode === 'reading' });
                    }}
                    className={`relative min-h-[48px] sm:min-h-[54px] rounded-xl border-2 font-display font-black text-base sm:text-lg inline-flex items-center justify-center transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#0F1B3D] text-white border-[#0F1B3D] shadow-[0_6px_16px_rgba(15,27,61,0.2)]'
                        : done
                          ? 'bg-[#ECFDF5] text-[#065F46] border-[#6EE7B7] hover:border-[#059669]'
                          : 'bg-white text-[#0F1B3D] border-[#DDD6FE] hover:border-[#7C3AED]'
                    }`}
                  >
                    <span className="inline-flex items-baseline gap-1 leading-none">
                      <span>{item.upper}</span>
                      <span className={`text-sm sm:text-base ${selected ? 'text-[#DDD6FE]' : done ? 'text-[#047857]' : 'text-[#6D28D9]'}`}>
                        {item.lower}
                      </span>
                    </span>
                    {done && (
                      <Check
                        className={`absolute top-1 right-1 w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[3] ${
                          selected ? 'text-[#FDE68A]' : 'text-[#047857]'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    {partial && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#D97706]"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Baris 4: Panggung konten langkah aktif */}
          {mode === 'reading' && readingStep === 'learn' && (
            <section className="grid grid-cols-1 md:grid-cols-12 gap-3.5 sm:gap-4 items-stretch md:my-auto rt-fade-in">
              {/* Kartu huruf besar-kecil interaktif */}
              <button
                type="button"
                onClick={() => {
                  triggerPop(`letter-${activeLetter.upper}`);
                  speak(activeLetter.audioText);
                }}
                aria-label={`Dengarkan huruf ${activeLetter.upper} ${activeLetter.lower}, dibaca ${activeLetter.phonetic}`}
                className="md:col-span-5 relative rounded-2xl bg-white border-2 border-[#C4B5FD] hover:border-[#7C3AED] shadow-[0_8px_24px_rgba(15,27,61,0.06)] p-5 sm:p-7 flex flex-col items-center justify-center overflow-hidden cursor-pointer min-h-[216px] sm:min-h-[308px] transition-colors"
              >
                {isReadDone && (
                  <span
                    aria-label="Sudah dikenal"
                    className="absolute top-3.5 right-3.5 w-7 h-7 rounded-full bg-[#ECFDF5] text-[#047857] inline-flex items-center justify-center"
                  >
                    <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />
                  </span>
                )}

                {/* Area huruf dengan garis buku halus tepat di belakang glif */}
                <div className="relative w-full py-5 sm:py-6 flex items-center justify-center">
                  <span aria-hidden="true" className="pointer-events-none absolute inset-x-2 top-[18%] h-px bg-[#E9E2FF]" />
                  <span aria-hidden="true" className="pointer-events-none absolute inset-x-2 top-[48%] border-t border-dashed border-[#D8CEFF]" />
                  <span aria-hidden="true" className="pointer-events-none absolute inset-x-2 bottom-[16%] h-[1.5px] bg-[#C4B5FD]/85" />

                  <div
                    key={activeLetter.upper}
                    className={`relative z-10 inline-flex items-baseline justify-center ${
                      poppedKey === `letter-${activeLetter.upper}` ? 'rt-letter-pop' : ''
                    }`}
                  >
                    <span className="font-display font-black text-[84px] sm:text-[102px] leading-none text-[#0F1B3D]">
                      {activeLetter.upper}
                    </span>
                    <span className="font-display font-black text-[84px] sm:text-[102px] leading-none text-[#6D28D9] ml-2">
                      {activeLetter.lower}
                    </span>
                  </div>
                </div>

                <div className="relative z-10 mt-3 inline-flex items-center gap-1.5 text-sm font-display font-extrabold text-[#5B21B6]">
                  <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>dibaca &ldquo;{activeLetter.phonetic}&rdquo;</span>
                </div>
                <p className="relative z-10 text-xs font-semibold text-[#5A6382] mt-1">
                  {activeLetter.kind === 'vowel' ? 'Vokal' : 'Konsonan'} · {activeLetter.index} dari 26
                </p>
              </button>

              {/* Kartu contoh kata, ilustrasi, & tips */}
              <div className="md:col-span-7 rounded-2xl bg-white border border-[#E4DCFF] shadow-[0_6px_20px_rgba(15,27,61,0.04)] p-4 sm:p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (soundEnabled) playUiSound('tap');
                      speak(`${activeLetter.exampleWord}. ${activeLetter.syllableWord.replace(/·/g, ',')}.`);
                    }}
                    className="w-full rounded-xl bg-[#F6F3FF] hover:bg-[#EFEAFF] border border-[#DDD6FE] px-4 py-3 flex items-center gap-4 text-left transition-colors cursor-pointer"
                  >
                    <LetterWordVisual item={activeLetter} size={62} />
                    <div className="flex-1 min-w-0">
                      <p className="font-display font-black text-2xl sm:text-[28px] text-[#0F1B3D] leading-tight">
                        <span className="text-[#6D28D9]">{activeLetter.exampleWord[0]}</span>
                        {activeLetter.exampleWord.slice(1)}
                      </p>
                      <p className="text-sm font-semibold text-[#4B5575] mt-0.5">{activeLetter.syllableWord}</p>
                    </div>
                    <Volume2 className="w-5 h-5 text-[#6D28D9] shrink-0" aria-hidden="true" />
                  </button>

                  <div className="grid grid-cols-2 gap-2.5">
                    {activeLetter.extraWords.map((word) => (
                      <button
                        key={word}
                        type="button"
                        onClick={() => {
                          if (soundEnabled) playUiSound('tap');
                          speak(word);
                        }}
                        className="rounded-xl bg-white hover:bg-[#FAF8FF] border border-[#E4DCFF] hover:border-[#A78BFA] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                      >
                        <span className="font-display font-extrabold text-[17px] sm:text-lg text-[#0F1B3D] capitalize">
                          <span className="text-[#6D28D9]">{word[0]}</span>
                          {word.slice(1)}
                        </span>
                        <Volume2 className="w-4 h-4 text-[#7C3AED] shrink-0" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#F0EBFF] space-y-2.5 text-[15px] sm:text-base">
                  <div>
                    <p className="text-xs font-display font-extrabold text-[#5B21B6]">Cara membunyikan</p>
                    <p className="text-[#1E293B] leading-snug mt-0.5">{activeLetter.readingTip}</p>
                  </div>
                  <div>
                    <p className="text-xs font-display font-extrabold text-[#5B21B6]">Bentuk huruf kecil</p>
                    <p className="text-[#4B5575] text-[14px] sm:text-[15px] mt-0.5">{activeLetter.heightLabel}</p>
                  </div>
                </div>
              </div>
            </section>
          )}

          {mode === 'reading' && readingStep === 'blend' && (
            <section className="space-y-3.5 rt-fade-in">
              <div className="rounded-2xl bg-white border border-[#E4DCFF] shadow-[0_6px_20px_rgba(15,27,61,0.04)] p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display font-extrabold text-base sm:text-lg text-[#0F1B3D]">
                      Rangkai bunyi huruf {activeLetter.upper}
                    </h2>
                    <p className="text-xs text-[#4B5575]">Ketuk tiap kotak untuk mendengar lalu tirukan pelan.</p>
                  </div>
                  {soundEnabled && (
                    <button
                      type="button"
                      onClick={() => speak(activeLetter.syllables.join(', '))}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-[#EFEAFF] text-[#5B21B6] text-xs font-extrabold hover:bg-[#E4DCFF] cursor-pointer shrink-0"
                    >
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Semua</span>
                    </button>
                  )}
                </div>

                <div data-testid="alphabet-syllable-grid" className="grid grid-cols-5 gap-2 sm:gap-3">
                  {activeLetter.syllables.map((syl, idx) => {
                    const key = `syl-${activeLetter.upper}-${syl}-${idx}`;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          triggerPop(key);
                          speak(syl);
                        }}
                        className={`min-h-[68px] sm:min-h-[82px] rounded-2xl border-2 border-[#DDD6FE] bg-[#FAF8FF] hover:border-[#6D28D9] hover:bg-[#EFEAFF] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                          poppedKey === key ? 'rt-letter-pop border-[#6D28D9] bg-[#EFEAFF]' : ''
                        }`}
                      >
                        <span className="font-display font-black text-xl sm:text-2xl text-[#0F1B3D]">{syl}</span>
                        <Volume2 className="w-3.5 h-3.5 text-[#7C3AED]" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-[#E4DCFF] p-4 sm:p-5 space-y-3">
                <h2 className="font-display font-extrabold text-sm sm:text-base text-[#0F1B3D]">
                  Huruf besar = huruf kecil · Tahap {activeStage.order}
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                  {stageLetters.map((item) => (
                    <button
                      key={item.upper}
                      type="button"
                      onClick={() => {
                        selectLetter(item, { keepStep: true, speakNow: true });
                      }}
                      className={`rounded-xl border px-3 py-2.5 text-center transition-colors cursor-pointer ${
                        item.upper === activeLetter.upper
                          ? 'bg-[#EFEAFF] border-[#6D28D9]'
                          : 'bg-white border-[#E4DCFF] hover:border-[#A78BFA]'
                      }`}
                    >
                      <p className="font-display font-black text-xl text-[#0F1B3D]">
                        {item.upper} <span className="text-[#6D28D9] font-bold">=</span>{' '}
                        <span className="text-[#5B21B6]">{item.lower}</span>
                      </p>
                      <p className="text-xs font-semibold text-[#4B5575] mt-0.5">{item.exampleWord}</p>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {mode === 'writing' && writingStep === 'write' && (
            <section className="space-y-2 rt-fade-in">
              {/* Strip instruksi ringkas di atas kanvas */}
              <div className="flex items-center gap-2.5 px-0.5">
                <LetterWordVisual item={activeLetter} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-display font-extrabold text-sm text-[#0F1B3D] leading-tight truncate">
                      {letterCase === 'upper' ? `Huruf besar ${activeLetter.upper}` : `Huruf kecil ${activeLetter.lower}`}{' '}
                      <span className="font-semibold text-[#4B5575]">· {activeLetter.exampleWord}</span>
                    </p>
                    <p className="text-xs font-mono font-semibold text-[#4B5575] tabular-nums shrink-0">
                      <span className={isUpperDone ? 'text-[#047857]' : ''}>
                        {activeLetter.upper} {isUpperDone ? '✓' : '○'}
                      </span>
                      {' · '}
                      <span className={isLowerDone ? 'text-[#047857]' : ''}>
                        {activeLetter.lower} {isLowerDone ? '✓' : '○'}
                      </span>
                    </p>
                  </div>
                  <p className="text-xs text-[#4B5575] truncate mt-0.5">
                    {activeSteps.map((step, i) => `${i + 1}. ${step}`).join(' · ')}
                  </p>
                </div>
              </div>

              {/* Kanvas menulis terpandu */}
              <LetterTracingCanvas
                ref={canvasRef}
                char={activeChar}
                inkColor={inkColor}
                showGuide={showGuide}
                replayTrigger={replayTrigger}
                soundEnabled={soundEnabled}
                onStrokeChange={setStrokeStats}
              />

              {/* Toolbar kontrol di bawah kanvas (2 baris rapi di ponsel, 1 baris di layar lebar) */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-0.5">
                <div className="flex items-center justify-between gap-2 sm:contents">
                  <div className="inline-flex items-center bg-[#ECE6FF] p-1 rounded-xl border border-[#D8CEFF] gap-1 sm:order-1">
                    <button
                      type="button"
                      aria-pressed={letterCase === 'upper'}
                      onClick={() => {
                        if (soundEnabled) playUiSound('tap');
                        setLetterCase('upper');
                        setStrokeStats({ strokeCount: 0, coverage: 0 });
                        setWriteNotice(null);
                      }}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-display font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        letterCase === 'upper' ? 'bg-[#0F1B3D] text-white' : 'text-[#3F4868] hover:text-[#0F1B3D]'
                      }`}
                    >
                      <span>Besar ({activeLetter.upper})</span>
                      {isUpperDone && <Check className="w-3 h-3 stroke-[3] text-[#10B981]" aria-hidden="true" />}
                    </button>
                    <button
                      type="button"
                      aria-pressed={letterCase === 'lower'}
                      onClick={() => {
                        if (soundEnabled) playUiSound('tap');
                        setLetterCase('lower');
                        setStrokeStats({ strokeCount: 0, coverage: 0 });
                        setWriteNotice(null);
                      }}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-display font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        letterCase === 'lower' ? 'bg-[#0F1B3D] text-white' : 'text-[#3F4868] hover:text-[#0F1B3D]'
                      }`}
                    >
                      <span>Kecil ({activeLetter.lower})</span>
                      {isLowerDone && <Check className="w-3 h-3 stroke-[3] text-[#10B981]" aria-hidden="true" />}
                    </button>
                  </div>

                  <MagneticButton
                    type="button"
                    strength={4}
                    disabled={strokeStats.strokeCount === 0}
                    onClick={() => void handleSaveTrace()}
                    className="rt-btn-primary h-[40px] sm:h-[38px] px-4 text-xs sm:text-sm inline-flex items-center gap-1.5 disabled:opacity-45 sm:order-3 shrink-0"
                  >
                    <Check className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
                    <span>Simpan</span>
                  </MagneticButton>
                </div>

                <div className="flex items-center justify-center sm:justify-end gap-2 sm:gap-1.5 sm:order-2 sm:ml-auto">
                  <button
                    type="button"
                    onClick={() => {
                      if (soundEnabled) playUiSound('tap');
                      setShowGuide(true);
                      setReplayTrigger((n) => n + 1);
                    }}
                    aria-label="Putar ulang contoh urutan goresan"
                    title="Lihat contoh goresan"
                    className="rt-btn-secondary w-[38px] h-[38px] p-0 rounded-full inline-flex items-center justify-center"
                  >
                    <Play className="w-4 h-4 text-[#6D28D9] fill-current" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    aria-pressed={showGuide}
                    onClick={() => {
                      if (soundEnabled) playUiSound(showGuide ? 'toggle_off' : 'toggle_on');
                      setShowGuide((v) => !v);
                    }}
                    aria-label={showGuide ? 'Sembunyikan garis panduan' : 'Tampilkan garis panduan'}
                    title={showGuide ? 'Sembunyikan panduan' : 'Tampilkan panduan'}
                    className={`rt-btn-secondary w-[38px] h-[38px] p-0 rounded-full inline-flex items-center justify-center ${
                      !showGuide ? 'bg-[#EFEAFF] border-[#6D28D9]' : ''
                    }`}
                  >
                    {showGuide ? (
                      <Eye className="w-4 h-4 text-[#0F1B3D]" aria-hidden="true" />
                    ) : (
                      <EyeOff className="w-4 h-4 text-[#6D28D9]" aria-hidden="true" />
                    )}
                  </button>

                  <div className="inline-flex items-center gap-1.5 px-2.5 h-[38px] rounded-full bg-white border border-[#E4DCFF]">
                    {INK_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.id}
                        type="button"
                        aria-label={swatch.label}
                        aria-pressed={inkColor === swatch.color}
                        onClick={() => {
                          if (soundEnabled) playUiSound('tap');
                          setInkColor(swatch.color);
                        }}
                        className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                          inkColor === swatch.color ? 'scale-110 ring-2 ring-offset-1 ring-[#6D28D9]' : ''
                        }`}
                        style={{ backgroundColor: swatch.color }}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={strokeStats.strokeCount === 0}
                    onClick={() => {
                      if (soundEnabled) playUiSound('erase');
                      canvasRef.current?.undo();
                    }}
                    aria-label="Urungkan goresan terakhir"
                    title="Urungkan"
                    className="rt-btn-secondary w-[38px] h-[38px] p-0 rounded-full inline-flex items-center justify-center disabled:opacity-45"
                  >
                    <Undo2 className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    disabled={strokeStats.strokeCount === 0}
                    onClick={() => {
                      if (soundEnabled) playUiSound('erase');
                      canvasRef.current?.clear();
                      setWriteNotice(null);
                    }}
                    aria-label="Hapus papan tulis"
                    title="Hapus semua"
                    className="rt-btn-secondary w-[38px] h-[38px] p-0 rounded-full inline-flex items-center justify-center disabled:opacity-45"
                  >
                    <Eraser className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {writeNotice && (
                <p
                  role="status"
                  aria-live="polite"
                  className="text-xs sm:text-sm font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3.5 py-2 rt-fade-in"
                >
                  {writeNotice}
                </p>
              )}

              <p className="text-xs text-[#4B5575] px-0.5">{activeLetter.writingTip}</p>
            </section>
          )}

          {mode === 'writing' && writingStep === 'type' && (
            <section className="max-w-[560px] mx-auto w-full rounded-2xl bg-white border border-[#E4DCFF] shadow-[0_6px_20px_rgba(15,27,61,0.05)] p-5 sm:p-6 space-y-4 rt-fade-in">
              <div className="flex items-center gap-3.5">
                <LetterWordVisual item={activeLetter} size={56} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-mono font-semibold text-[#5B21B6] tabular-nums">
                    {typingCompleted ? '3/3 selesai' : `Target ${typeIdx + 1} dari 3`}
                  </p>
                  <h2 className="font-display font-extrabold text-lg sm:text-xl text-[#0F1B3D]">
                    {typingCompleted ? `Huruf ${activeLetter.upper} ${activeLetter.lower} mantap!` : currentTypeTarget.label}
                  </h2>
                </div>
              </div>

              {!typingCompleted ? (
                <form onSubmit={handleCheckTyped} className="space-y-3">
                  <div className="rounded-xl bg-[#F6F3FF] border border-[#DDD6FE] py-4 text-center">
                    <span className="font-display font-black text-4xl sm:text-5xl text-[#0F1B3D] tracking-wide">
                      {currentTypeTarget.expected}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={typedValue}
                      onChange={(e) => {
                        setTypedValue(e.target.value);
                        if (typeFeedback?.tone === 'encourage') setTypeFeedback(null);
                      }}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      aria-label={currentTypeTarget.label}
                      placeholder={`Ketik ${currentTypeTarget.placeholder}...`}
                      className="flex-1 h-[48px] px-4 rounded-xl border-2 border-[#C4B5FD] bg-white font-display font-bold text-lg text-[#0F1B3D] focus:outline-none focus:border-[#5B21B6]"
                    />
                    <MagneticButton
                      type="button"
                      strength={4}
                      disabled={!typedValue.trim()}
                      onClick={(e) => handleCheckTyped(e)}
                      className="rt-btn-primary h-[48px] px-5 text-sm disabled:opacity-45"
                    >
                      Periksa
                    </MagneticButton>
                  </div>
                </form>
              ) : (
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={resetTyping}
                    aria-label="Ulangi latihan ketik"
                    title="Ulangi latihan ketik"
                    className="rt-btn-secondary w-[44px] h-[44px] min-w-[44px] min-h-[44px] p-0 rounded-xl inline-flex items-center justify-center shrink-0"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <MagneticButton
                    type="button"
                    strength={4}
                    onClick={() => {
                      resetQuiz();
                      setWritingStep('quiz');
                    }}
                    className="rt-btn-primary h-[44px] px-5 text-sm inline-flex items-center gap-2 flex-1 justify-center"
                  >
                    <span>Lanjut ke Kuis</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </MagneticButton>
                </div>
              )}

              {typeFeedback && (
                <FeedbackPanel
                  tone={typeFeedback.tone}
                  title={typeFeedback.tone === 'correct' ? 'Bagus!' : 'Coba lagi'}
                  message={typeFeedback.message}
                />
              )}
            </section>
          )}

          {currentStep === 'quiz' && !quizDone && currentQuiz && (
            <section className="max-w-[680px] mx-auto w-full space-y-4 rt-fade-in">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-mono font-semibold text-[#5B21B6] tabular-nums">
                    Kuis Tahap {activeStage.order} · Soal {quizIdx + 1}/{quizItems.length}
                  </p>
                  <h2 className="font-display font-extrabold text-[21px] sm:text-2xl text-[#0F1B3D] leading-snug mt-0.5">
                    {currentQuiz.prompt}
                  </h2>
                </div>
                {currentQuiz.kind === 'listen_pick' && soundEnabled && (
                  <AudioButton
                    key={`${currentQuiz.id}-${quizRunKey}`}
                    text={currentQuiz.audioText}
                    label="Putar bunyi huruf"
                    rate={speechRate}
                    iconOnly
                    className="rounded-full bg-[#EFEAFF] border-[#7C3AED] shrink-0"
                  />
                )}
              </div>

              {currentQuiz.kind === 'word_start' && (
                <div className="rounded-2xl bg-white border border-[#E4DCFF] p-4 flex items-center gap-4">
                  <LetterWordVisual item={getAlphabetLetter(currentQuiz.targetUpper)} size={60} />
                  <div>
                    <p className="font-display font-black text-[28px] sm:text-3xl text-[#0F1B3D]">
                      _{currentQuiz.word.slice(1)}
                    </p>
                    <p className="text-sm font-semibold text-[#4B5575]">{currentQuiz.word}</p>
                  </div>
                </div>
              )}

              {currentQuiz.kind === 'shape_pick' && (
                <p className="rounded-2xl bg-[#EFEAFF] border border-[#C4B5FD] px-4 py-3 text-[16px] sm:text-lg font-semibold text-[#0F1B3D] leading-snug">
                  {currentQuiz.clue}
                </p>
              )}

              {currentQuiz.kind === 'match_case' ? (
                <MatchPairBoard
                  key={`${currentQuiz.id}-${quizRunKey}`}
                  questionId={`${currentQuiz.id}-${quizRunKey}`}
                  pairs={currentQuiz.pairs}
                  soundEnabled={soundEnabled}
                  locked={quizSolved}
                  onSubmitAnswer={handleQuizMatch}
                  onClearNudge={() => setQuizWrong(null)}
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {currentQuiz.options.map((opt) => {
                    const state =
                      quizSolved && opt.id === currentQuiz.correctId
                        ? 'correct'
                        : quizWrong === opt.id
                          ? 'encourage_retry'
                          : 'idle';
                    return (
                      <AnswerOption
                        key={opt.id}
                        label={opt.label}
                        large
                        state={state}
                        disabled={quizSolved}
                        onClick={() => handleSelectQuizOption(opt.id)}
                      />
                    );
                  })}
                </div>
              )}

              {quizWrong && !quizSolved && (
                <FeedbackPanel tone="encourage" title="Coba lagi ya!" message={currentQuiz.hint} />
              )}

              {quizSolved && (
                <FeedbackPanel
                  tone="correct"
                  title="Tepat sekali!"
                  message="Kamu berhasil mengenali huruf pada tahap ini."
                />
              )}
            </section>
          )}

          {currentStep === 'quiz' && quizDone && (
            <section className="relative max-w-[520px] mx-auto w-full flex-1 flex flex-col items-center justify-center text-center space-y-4 py-4 rt-fade-in">
              <ConfettiBurst triggerKey={celebrationKey} variant="explosion" />
              <button
                type="button"
                onClick={() => {
                  if (soundEnabled) playUiSound('celebrate');
                  setCelebrationKey((k) => k + 1);
                }}
                aria-label="Rayakan lagi piala kemenangan"
                className="bg-transparent border-0 p-0 cursor-pointer rounded-full focus-visible:outline-offset-4"
              >
                <TrophyIllustration className="w-40 h-40 sm:w-44 sm:h-44" />
              </button>
              <div className="space-y-1">
                <p className="text-xs sm:text-sm font-display font-extrabold text-[#5B21B6]">
                  Tahap {activeStage.order} · {activeStage.title}
                </p>
                <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#0F1B3D]">
                  Kuis huruf selesai!
                </h2>
                <p className="text-sm text-[#4B5575]">
                  Progres {mode === 'reading' ? 'membaca' : 'menulis'} hurufmu sekarang{' '}
                  <strong className="text-[#0F1B3D] tabular-nums">{doneCount}/26</strong>.
                </p>
              </div>

              <div className="w-full flex items-center gap-2.5 pt-2">
                {activeStage.order < ALPHABET_STAGES.length ? (
                  <MagneticButton
                    type="button"
                    strength={4}
                    onClick={handleAdvanceNextStageFromQuiz}
                    className="rt-btn-secondary h-[50px] px-4 sm:px-5 rounded-2xl border-[1.5px] border-[#C4B5FD] text-sm shadow-[0_3px_0_#C4B5FD,0_10px_20px_rgba(15,27,61,0.08)] active:translate-y-[2px] active:shadow-[0_1px_0_#C4B5FD,0_3px_8px_rgba(15,27,61,0.08)] inline-flex items-center justify-center gap-1.5 font-extrabold shrink-0"
                  >
                    <span>Tahap {activeStage.order + 1}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </MagneticButton>
                ) : (
                  <button
                    type="button"
                    onClick={resetQuiz}
                    aria-label="Ulangi kuis"
                    title="Ulangi kuis"
                    className="rt-btn-secondary w-[50px] h-[50px] min-w-[50px] min-h-[50px] p-0 rounded-2xl border-[1.5px] border-[#C4B5FD] text-[#0F1B3D] shadow-[0_3px_0_#C4B5FD,0_10px_20px_rgba(15,27,61,0.08)] active:translate-y-[2px] active:shadow-[0_1px_0_#C4B5FD,0_3px_8px_rgba(15,27,61,0.08)] inline-flex items-center justify-center shrink-0"
                  >
                    <RotateCcw className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
                  </button>
                )}
                <BackToMapButton variant="hero" onClick={handleBack} className="flex-1 min-w-0" />
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Footer navigasi ringkas */}
      <footer className="shrink-0 w-full bg-white border-t border-[#E4DCFF] px-3 sm:px-6 py-2.5 pb-safe">
        <div className="max-w-[920px] mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={!hasPrev || currentStep === 'quiz'}
            onClick={goPrevLetter}
            aria-label="Huruf sebelumnya"
            title="Huruf sebelumnya"
            className="rt-btn-secondary w-[42px] h-[42px] p-0 rounded-full inline-flex items-center justify-center disabled:opacity-35 shrink-0"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <div className="flex-1 flex items-center justify-center">
            {mode === 'reading' && readingStep === 'learn' && (
              <MagneticButton
                type="button"
                strength={4}
                shimmer={!isReadDone}
                onClick={() => void handleMarkReadAndAdvance()}
                className="rt-btn-primary h-[44px] px-6 text-sm inline-flex items-center gap-2"
              >
                <span>{isReadDone ? 'Lanjut' : 'Paham, Lanjut'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </MagneticButton>
            )}

            {mode === 'reading' && readingStep === 'blend' && (
              <MagneticButton
                type="button"
                strength={4}
                onClick={() => {
                  if (soundEnabled) playUiSound('start');
                  resetQuiz();
                  setReadingStep('quiz');
                }}
                className="rt-btn-primary h-[44px] px-6 text-sm inline-flex items-center gap-2"
              >
                <span>Mulai Kuis Tahap {activeStage.order}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </MagneticButton>
            )}

            {mode === 'writing' && writingStep === 'write' && isBothWritten && (
              <MagneticButton
                type="button"
                strength={4}
                onClick={() => {
                  if (hasNext) goNextLetter();
                  else {
                    resetQuiz();
                    setWritingStep('quiz');
                  }
                }}
                className="rt-btn-primary h-[44px] px-6 text-sm inline-flex items-center gap-2"
              >
                <span>{hasNext ? 'Huruf Berikutnya' : 'Mulai Kuis'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </MagneticButton>
            )}

            {currentStep === 'quiz' && quizSolved && !quizDone && (
              <MagneticButton
                type="button"
                strength={4}
                shimmer
                onClick={() => void handleNextQuiz()}
                className="rt-btn-primary h-[44px] px-6 text-sm inline-flex items-center gap-2"
              >
                <span>{quizIdx + 1 < quizItems.length ? 'Lanjut' : 'Lihat Hasil'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </MagneticButton>
            )}
          </div>

          <button
            type="button"
            disabled={!hasNext || currentStep === 'quiz'}
            onClick={goNextLetter}
            aria-label="Huruf berikutnya"
            title="Huruf berikutnya"
            className="rt-btn-secondary w-[42px] h-[42px] p-0 rounded-full inline-flex items-center justify-center disabled:opacity-35 shrink-0"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </footer>
    </div>
  );
};
