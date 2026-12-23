import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Lightbulb, Play, RotateCcw } from 'lucide-react';
import {
  DOMAIN_LABELS,
  GRADE_LABELS,
  STATUS_LABELS,
  type ActivityAttempt,
  type AnswerRecord,
  type UnitProgress,
} from '../models/types';
import { getRoadmapLabel, getUnitById } from '../content/index';
import { countCompletedReadingLetters, countCompletedWritingLetters } from '../content/alphabet';
import {
  applyAdaptiveResponse,
  buildSessionQueue,
  checkQuestionAnswer,
  createAdaptiveSessionState,
} from '../features/adaptive-learning/engine';
import { createShuffleSeed } from '../features/adaptive-learning/shuffle';
import {
  POINTS_PASS_BONUS,
  POINTS_PER_CORRECT,
  getUnitStars,
} from '../features/adaptive-learning/roadmap';
import { useApp } from '../app/AppContext';
import { FeedbackPanel } from '../components/ActivityPrimitives';
import { BackToMapButton } from '../components/BackToMapButton';
import { AudioButton, ErrorState, OfflineIndicator, ProgressIndicator } from '../components/CommonUI';
import { InteractiveActivityRenderer } from '../components/InteractiveActivities';
import { TrophyIllustration } from '../components/ArtworkImage';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { MagneticButton } from '../components/MotionPrimitives';
import { DomainMedallion, StarBadgeSvg } from '../components/RoadmapVectors';
import { playUiSound, stopSpeaking } from '../services/audio';

type StudioPhase = 'intro' | 'practice' | 'complete';

export const LearningStudioPage: React.FC = () => {
  const { activeProfile, activeUnitId, progressMap, exitLesson, openAlphabetStudio, recordLessonSession } = useApp();
  const unit = activeUnitId ? getUnitById(activeUnitId) : undefined;
  const existingProgress = unit ? progressMap.get(unit.id) : undefined;

  const startingDifficulty = existingProgress?.currentDifficulty ?? unit?.difficulty ?? 1;
  const ageMode = activeProfile?.ageMode ?? 'teen';
  const soundEnabled = activeProfile?.settings.soundEnabled ?? true;
  const speechRate = activeProfile?.settings.speechRate ?? 0.95;

  const latestDifficultyRef = useRef(startingDifficulty);
  latestDifficultyRef.current = startingDifficulty;
  const [sessionDifficulty, setSessionDifficulty] = useState(startingDifficulty);
  const [sessionSeed, setSessionSeed] = useState<string>(() => createShuffleSeed('lesson'));
  const prevUnitIdRef = useRef<string | null>(activeUnitId);

  const queue = useMemo(
    () => (unit ? buildSessionQueue(unit, sessionDifficulty, ageMode, sessionSeed) : []),
    [unit, sessionDifficulty, ageMode, sessionSeed],
  );

  const [phase, setPhase] = useState<StudioPhase>('intro');
  const [index, setIndex] = useState(0);
  const [adaptive, setAdaptive] = useState(() => createAdaptiveSessionState(sessionDifficulty));
  const [showHint, setShowHint] = useState(false);
  const [hintsUsedTotal, setHintsUsedTotal] = useState(0);
  const [questionHints, setQuestionHints] = useState(0);
  const [questionHadWrong, setQuestionHadWrong] = useState(false);
  const [lastWrongOption, setLastWrongOption] = useState<string | null>(null);
  const [solved, setSolved] = useState(false);
  const [answers, setAnswers] = useState<Omit<AnswerRecord, 'id' | 'attemptId' | 'profileId'>[]>([]);
  const [summary, setSummary] = useState<{ attempt: ActivityAttempt; updatedProgress: UnitProgress } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [celebrationKey, setCelebrationKey] = useState<number>(0);
  const startedAtRef = useRef<string>(new Date().toISOString());
  const mainRef = useRef<HTMLElement | null>(null);
  const handleClearNudge = useCallback(() => setLastWrongOption(null), []);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [phase, index]);

  useEffect(() => {
    const nextDiff = latestDifficultyRef.current;
    if (prevUnitIdRef.current !== activeUnitId) {
      prevUnitIdRef.current = activeUnitId;
      setSessionSeed(createShuffleSeed('lesson'));
    }
    setSessionDifficulty(nextDiff);
    setPhase('intro');
    setIndex(0);
    setAdaptive(createAdaptiveSessionState(nextDiff));
    setShowHint(false);
    setHintsUsedTotal(0);
    setQuestionHints(0);
    setQuestionHadWrong(false);
    setLastWrongOption(null);
    setSolved(false);
    setAnswers([]);
    setSummary(null);
    setSaveError(null);
    startedAtRef.current = new Date().toISOString();
    return () => stopSpeaking();
  }, [activeUnitId]);

  if (!unit || !activeProfile) {
    return (
      <div className="rt-viewport-stage">
        <div className="rt-canvas-frame items-center justify-center p-6 bg-white">
          <ErrorState message="Materi tidak ditemukan." onRetry={() => exitLesson('reading')} />
        </div>
      </div>
    );
  }

  const title = ageMode === 'teen' && unit.titleTeen ? unit.titleTeen : unit.title;
  const currentQ = queue[index];

  const isTracing = phase === 'practice' && currentQ?.type === 'trace_letter';
  const isMatching =
    phase === 'practice' &&
    (currentQ?.type === 'match_pair' || currentQ?.type === 'number_matching' || currentQ?.type === 'drag_drop');
  const containerWidth = isTracing ? 'max-w-[980px]' : isMatching ? 'max-w-[840px]' : 'max-w-[680px]';
  const headerWidth = isTracing ? 'max-w-[980px]' : isMatching ? 'max-w-[840px]' : 'max-w-[720px]';

  const handleRestart = () => {
    stopSpeaking();
    playUiSound('tap');
    const nextDiff = latestDifficultyRef.current;
    setSessionDifficulty(nextDiff);
    setSessionSeed(createShuffleSeed('lesson'));
    setPhase('practice');
    setIndex(0);
    setAdaptive(createAdaptiveSessionState(nextDiff));
    setShowHint(false);
    setHintsUsedTotal(0);
    setQuestionHints(0);
    setQuestionHadWrong(false);
    setLastWrongOption(null);
    setSolved(false);
    setAnswers([]);
    setSummary(null);
    setSaveError(null);
    startedAtRef.current = new Date().toISOString();
  };

  const handleRevealHint = () => {
    if (!showHint) {
      playUiSound('tap');
      setShowHint(true);
      setQuestionHints((h) => h + 1);
      setHintsUsedTotal((h) => h + 1);
    }
  };

  const handleSubmitAnswer = (submitted: string, meta?: { selfChecked?: boolean; isWrongAttempt?: boolean }) => {
    if (!currentQ || solved) return;
    const isCorrect = !meta?.isWrongAttempt && checkQuestionAnswer(currentQ, submitted);
    const nextAdaptive = applyAdaptiveResponse(adaptive, isCorrect, currentQ.type, ageMode, index);
    setAdaptive(nextAdaptive);

    playUiSound(isCorrect ? 'gentle_ok' : 'gentle_nudge');

    if (isCorrect) {
      setSolved(true);
      setLastWrongOption(null);
      setAnswers((prev) => [
        ...prev,
        {
          unitId: unit.id,
          questionId: currentQ.id,
          activityType: currentQ.type,
          userAnswer: meta?.selfChecked ? 'Latihan mandiri / terverifikasi pendamping' : submitted,
          isCorrect: !questionHadWrong,
          selfChecked: meta?.selfChecked,
          hintsUsed: questionHints,
          difficultyAtAttempt: adaptive.difficulty,
          scaffoldShown: adaptive.activeScaffold ?? undefined,
          answeredAt: new Date().toISOString(),
        },
      ]);
    } else {
      setQuestionHadWrong(true);
      setLastWrongOption(submitted);
      if (nextAdaptive.showStepBreakdown && !showHint) {
        setShowHint(true);
      }
    }
  };

  const handleNext = async () => {
    stopSpeaking();
    if (index + 1 < queue.length) {
      playUiSound('tap');
      setIndex(index + 1);
      setSolved(false);
      setShowHint(adaptive.showStepBreakdown);
      setQuestionHints(0);
      setQuestionHadWrong(false);
      setLastWrongOption(null);
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      const durationSeconds = Math.max(
        5,
        Math.round((Date.now() - new Date(startedAtRef.current).getTime()) / 1000),
      );
      const correctCount = answers.filter((a) => a.isCorrect).length;
      const result = await recordLessonSession({
        unitId: unit.id,
        startedAt: startedAtRef.current,
        durationSeconds,
        correctCount,
        totalQuestions: queue.length,
        hintsUsed: hintsUsedTotal,
        scaffoldsTriggered: adaptive.scaffoldsTriggered,
        startingDifficulty: sessionDifficulty,
        endingDifficulty: adaptive.difficulty,
        answers,
      });
      setSummary(result);
      playUiSound('celebrate');
      setCelebrationKey((k) => k + 1);
      setPhase('complete');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan hasil latihan.');
    } finally {
      setSaving(false);
    }
  };

  const earnedPoints = summary
    ? summary.attempt.correctCount * POINTS_PER_CORRECT +
      (summary.attempt.accuracyPercent >= 80 ? POINTS_PASS_BONUS : 0)
    : 0;
  const earnedStars = summary ? getUnitStars(summary.updatedProgress) : 0;

  return (
    <div className="rt-app-shell bg-[#F6F3FF] text-ink">
      <OfflineIndicator />
      <header className="shrink-0 w-full bg-white border-b border-[#E4DCFF] pt-safe">
        <div className={`${headerWidth} mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center gap-3`}>
          <BackToMapButton
            variant="header"
            onClick={() => {
              stopSpeaking();
              playUiSound('nav');
              exitLesson(unit.domain);
            }}
          />

          <div className="flex-1 min-w-0">
            {phase === 'practice' ? (
              <ProgressIndicator
                value={index + (solved ? 1 : 0)}
                max={queue.length}
                showPercent={false}
                tone="accent"
                size="md"
              />
            ) : (
              <p className="text-sm font-display font-extrabold text-ink truncate text-center">
                {DOMAIN_LABELS[unit.domain]} · {getRoadmapLabel(unit)}
              </p>
            )}
          </div>

          <span className="text-xs font-mono font-semibold tabular-nums text-ink-muted shrink-0 min-w-[42px] text-right">
            {phase === 'intro' ? `${queue.length} soal` : phase === 'complete' ? 'Selesai' : `${index + 1}/${queue.length}`}
          </span>

          {phase === 'practice' && currentQ && soundEnabled && (
            <AudioButton
              key={`${currentQ.id}-${sessionSeed}`}
              text={currentQ.audioText}
              label={currentQ.type === 'listen_choose' ? 'Putar suara soal' : 'Bacakan soal'}
              rate={speechRate}
              iconOnly
              className={`rounded-full shrink-0 ${
                currentQ.type === 'listen_choose' ? 'bg-[#EFEAFF] border-[#7C3AED]' : ''
              }`}
            />
          )}
        </div>
      </header>

      <main ref={mainRef} id="main-content" className={`rt-canvas-scroll ${isTracing ? 'px-3 sm:px-6 pt-3 pb-4' : 'px-4 sm:px-6 pt-5 pb-6'} flex flex-col`}>
        <div className={`${containerWidth} mx-auto w-full flex-1 flex flex-col`}>
        {phase === 'intro' && (
          <div className="flex-1 flex flex-col space-y-5 rt-fade-in">
            <div className="flex items-center gap-4">
              <DomainMedallion domain={unit.domain} selected size="lg" />
              <div className="min-w-0">
                <p className="text-xs font-display font-extrabold text-[#5B21B6]">
                  {DOMAIN_LABELS[unit.domain]} · {GRADE_LABELS[unit.grade ?? 1]} · ±{unit.estimatedMinutes} mnt
                </p>
                <h1 className="font-display font-extrabold text-[26px] sm:text-[32px] text-ink leading-tight mt-0.5">
                  {title}
                </h1>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-[#C4B5FD] p-4 sm:p-5 space-y-2.5 shadow-[0_6px_20px_rgba(15,27,61,0.05)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[15px] sm:text-base font-display font-extrabold text-ink">{unit.example.title}</h2>
                {soundEnabled && (
                  <AudioButton
                    text={unit.demonstration.audioText}
                    label="Bacakan contoh"
                    rate={speechRate}
                    iconOnly
                    className="rounded-full shrink-0"
                  />
                )}
              </div>
              <ul className="space-y-1.5 text-[16px] sm:text-[17px] text-ink list-disc pl-5 font-semibold leading-relaxed">
                {unit.example.items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <p className="text-[15px] sm:text-base font-display font-extrabold text-ink">{unit.demonstration.prompt}</p>
              <ol className="space-y-1.5 text-[15px] sm:text-base text-ink-muted list-decimal pl-5 leading-relaxed">
                {unit.demonstration.steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </div>

            <div className="mt-auto pt-3 space-y-2.5">
              {(unit.id === 'read-a0' || unit.id === 'read-a1' || unit.id === 'write-b0' || unit.id === 'write-b1') &&
                (unit.domain === 'reading' || unit.domain === 'writing') && (
                  <button
                    type="button"
                    onClick={() => {
                      stopSpeaking();
                      playUiSound('tap');
                      openAlphabetStudio(unit.domain as 'reading' | 'writing');
                    }}
                    className="rt-btn-secondary w-full h-[46px] text-sm font-extrabold inline-flex items-center justify-center gap-2"
                  >
                    <span>
                      Buka Studio Huruf A–Z (
                      {unit.domain === 'reading'
                        ? countCompletedReadingLetters(activeProfile.alphabetProgress)
                        : countCompletedWritingLetters(activeProfile.alphabetProgress)}
                      /26)
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#6D28D9]" aria-hidden="true" />
                  </button>
                )}
              <MagneticButton
                type="button"
                shimmer
                onClick={() => {
                  stopSpeaking();
                  playUiSound('start');
                  startedAtRef.current = new Date().toISOString();
                  setPhase('practice');
                }}
                className="rt-btn-primary w-full h-[52px] text-[15px] inline-flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Mulai Latihan</span>
              </MagneticButton>
            </div>
          </div>
        )}

        {phase === 'practice' && currentQ && (
          <div className="flex-1 flex flex-col sm:justify-center py-2 space-y-3.5">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <h1 className="font-display font-black text-[23px] sm:text-[28px] text-ink leading-[1.28]">
                  {ageMode === 'teen' && currentQ.promptTeen ? currentQ.promptTeen : currentQ.prompt}
                </h1>
                {currentQ.type !== 'trace_letter' && (
                  <p className="text-[14px] sm:text-[15px] font-medium text-ink-muted leading-snug">{currentQ.instruction}</p>
                )}
              </div>

              <InteractiveActivityRenderer
                question={currentQ}
                ageMode={ageMode}
                speechRate={speechRate}
                soundEnabled={soundEnabled}
                reducedOptions={adaptive.reducedOptions}
                locked={solved}
                lastWrongOption={lastWrongOption}
                shuffleSeed={sessionSeed}
                onSubmitAnswer={handleSubmitAnswer}
                onClearNudge={handleClearNudge}
              />

              {showHint && !solved && (
                <FeedbackPanel
                  tone="hint"
                  title={adaptive.showStepBreakdown ? 'Langkah bantuan' : 'Petunjuk'}
                  message={currentQ.hint}
                  detail={adaptive.showStepBreakdown ? currentQ.stepHint : undefined}
                />
              )}

              {!solved && lastWrongOption && (
                <FeedbackPanel
                  tone="encourage"
                  title={adaptive.encouragement || 'Coba lagi ya!'}
                  message={
                    adaptive.showStepBreakdown
                      ? 'Lihat petunjuk di atas, lalu pilih jawaban yang paling tepat.'
                      : 'Tidak apa-apa, ayo coba sekali lagi.'
                  }
                />
              )}

              {solved && (
                <FeedbackPanel
                  tone="correct"
                  title={adaptive.encouragement || 'Mantap!'}
                  message={currentQ.positiveFeedback}
                  detail={currentQ.explanation}
                />
              )}
            </div>

            {saveError && <ErrorState message={saveError} onRetry={() => void handleNext()} />}
          </div>
        )}

        {phase === 'complete' && summary && (
          <div className="relative flex-1 flex flex-col justify-center text-center space-y-5 rt-fade-in">
            <ConfettiBurst triggerKey={celebrationKey} variant="explosion" />

            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playUiSound('celebrate');
                  setCelebrationKey((k) => k + 1);
                }}
                aria-label="Rayakan lagi piala kemenangan"
                title="Ketuk untuk merayakan lagi!"
                className="bg-transparent border-0 p-0 cursor-pointer focus-visible:outline-offset-4 rounded-full"
              >
                <TrophyIllustration className="w-44 h-44 sm:w-52 sm:h-52" />
              </button>
              {earnedStars !== 0 && (
                <div className="inline-flex items-center gap-1.5">
                  <StarBadgeSvg count={earnedStars} className="w-8 h-8" />
                  <span className="font-display font-extrabold text-base sm:text-lg text-[#5B21B6] tabular-nums">
                    +{earnedPoints} poin
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <h1 className="font-display font-extrabold text-2xl sm:text-4xl text-ink">
                {summary.updatedProgress.status === 'mastered' ? 'Hebat, level lulus!' : 'Sesi selesai!'}
              </h1>
              <p className="text-sm sm:text-base text-ink-muted">{unit.feedbackSummary}</p>
            </div>

            <div className="grid grid-cols-3 gap-3 bg-white border border-[#E4DCFF] rounded-2xl p-4">
              <div>
                <p className="text-xs text-ink-muted">Tepat</p>
                <p className="text-xl sm:text-2xl font-display font-extrabold text-ink tabular-nums">
                  {summary.attempt.correctCount}/{summary.attempt.totalQuestions}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Skor</p>
                <p className="text-xl sm:text-2xl font-display font-extrabold text-ink tabular-nums">
                  {summary.attempt.accuracyPercent}%
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Status</p>
                <p
                  className={`text-xs sm:text-sm font-display font-extrabold mt-1 ${
                    summary.updatedProgress.status === 'mastered' ? 'text-[#047857]' : 'text-[#5B21B6]'
                  }`}
                >
                  {STATUS_LABELS[summary.updatedProgress.status]}
                </p>
              </div>
            </div>

            <p className="text-sm font-semibold text-[#4B5575]">
              {summary.updatedProgress.status === 'mastered'
                ? 'Kejutan menanti! Level berikutnya sudah terbuka di peta.'
                : `Capai skor ≥ ${activeProfile.masteryConfig.minAccuracyPercent}% untuk membuka level berikutnya.`}
            </p>

            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleRestart}
                aria-label="Ulangi latihan"
                title="Ulangi latihan"
                className="rt-btn-secondary w-[50px] h-[50px] min-w-[50px] min-h-[50px] p-0 rounded-2xl border-[1.5px] border-[#C4B5FD] text-[#0F1B3D] shadow-[0_3px_0_#C4B5FD,0_10px_20px_rgba(15,27,61,0.08)] active:translate-y-[2px] active:shadow-[0_1px_0_#C4B5FD,0_3px_8px_rgba(15,27,61,0.08)] inline-flex items-center justify-center shrink-0"
              >
                <RotateCcw className="w-5 h-5" strokeWidth={2.25} aria-hidden="true" />
              </button>
              <BackToMapButton
                variant="hero"
                onClick={() => {
                  playUiSound('nav');
                  exitLesson(unit.domain);
                }}
                className="flex-1 min-w-0"
              />
            </div>
          </div>
        )}
        </div>
      </main>

      {phase === 'practice' && currentQ && (
        <footer className="shrink-0 w-full border-t border-[#E4DCFF] bg-white px-3 sm:px-6 py-3 pb-safe">
          <div className={`${containerWidth} mx-auto flex items-center justify-between gap-2.5`}>
            <div className="flex items-center gap-2">
              {!solved && (
                <button
                  type="button"
                  onClick={handleRevealHint}
                  aria-pressed={showHint}
                  aria-label={showHint ? 'Petunjuk aktif' : 'Tampilkan petunjuk'}
                  title={showHint ? 'Petunjuk aktif' : 'Petunjuk'}
                  className={`rt-btn-secondary w-[44px] h-[44px] min-w-[44px] min-h-[44px] p-0 rounded-full inline-flex items-center justify-center ${
                    showHint ? 'bg-[#EFEAFF] border-[#6D28D9] text-[#5B21B6]' : ''
                  }`}
                >
                  <Lightbulb className="w-[18px] h-[18px] text-[#6D28D9]" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={handleRestart}
                aria-label="Ulangi latihan"
                title="Ulangi latihan"
                className="rt-btn-secondary w-[44px] h-[44px] min-w-[44px] min-h-[44px] p-0 rounded-full inline-flex items-center justify-center"
              >
                <RotateCcw className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            </div>

            {solved && (
              <MagneticButton
                type="button"
                shimmer
                disabled={saving}
                onClick={() => void handleNext()}
                className="rt-btn-primary px-7 h-[46px] text-sm inline-flex items-center gap-2 ml-auto"
              >
                <span>{index + 1 < queue.length ? 'Lanjut' : 'Selesai'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </MagneticButton>
            )}
          </div>
        </footer>
      )}
    </div>
  );
};
