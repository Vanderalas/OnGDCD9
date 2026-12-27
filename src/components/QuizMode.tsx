import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Flame,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getTopicById } from '../data/questions';
import { LETTERS, type Question } from '../types';
import { playClick, playComplete, playCorrect, playWrong } from '../utils/sound';
import { shuffleArray } from '../utils/storage';

interface QuizModeProps {
  questions: Question[];
  sessionLabel: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAnswer: (questionId: string, isCorrect: boolean, combo: number) => void;
  onExit: () => void;
  onSessionComplete: () => void;
}

interface ShuffledOption {
  originalIndex: number;
  text: string;
}

interface RoundState {
  queue: Question[];
  completedIds: string[];
  wrongIds: string[];
  currentOptions: ShuffledOption[];
  selectedOriginal: number[];
  eliminatedOriginal: number[];
  submitted: boolean;
  isCurrentCorrect: boolean;
  requeuedNow: boolean;
  combo: number;
  maxCombo: number;
  score: number;
  hintsLeft: number;
  totalAttempts: number;
  firstTryCorrect: number;
  seenOnceIds: string[];
  finished: boolean;
}

function buildShuffledOptions(q: Question): ShuffledOption[] {
  return shuffleArray(q.options.map((text, originalIndex) => ({ originalIndex, text })));
}

function createInitialState(questions: Question[]): RoundState {
  const queue = shuffleArray(questions);
  return {
    queue,
    completedIds: [],
    wrongIds: [],
    currentOptions: queue.length > 0 ? buildShuffledOptions(queue[0]) : [],
    selectedOriginal: [],
    eliminatedOriginal: [],
    submitted: false,
    isCurrentCorrect: false,
    requeuedNow: false,
    combo: 0,
    maxCombo: 0,
    score: 0,
    hintsLeft: Math.max(2, Math.floor(questions.length / 6)),
    totalAttempts: 0,
    firstTryCorrect: 0,
    seenOnceIds: [],
    finished: queue.length === 0,
  };
}

export function QuizMode({
  questions,
  sessionLabel,
  soundEnabled,
  onToggleSound,
  onAnswer,
  onExit,
  onSessionComplete,
}: QuizModeProps) {
  const [state, setState] = useState<RoundState>(() => createInitialState(questions));
  const [shakeKey, setShakeKey] = useState(0);
  const completedSessionRef = useRef(false);

  const currentQuestion = state.queue[0] ?? null;
  const isMultiSelect = currentQuestion ? currentQuestion.correctIndices.length > 1 : false;

  const progressPct = useMemo(() => {
    if (questions.length === 0) return 0;
    return Math.round((state.completedIds.length / questions.length) * 100);
  }, [questions.length, state.completedIds.length]);

  const evaluateAnswer = useCallback(
    (chosenOriginals: number[]) => {
      if (state.submitted || state.queue.length === 0) return;
      const q = state.queue[0];
      const expected = [...q.correctIndices].sort((a, b) => a - b);
      const picked = [...chosenOriginals].sort((a, b) => a - b);
      const isCorrect =
        expected.length === picked.length && expected.every((v, i) => v === picked[i]);

      const nextCombo = isCorrect ? state.combo + 1 : 0;
      const multiplier = Math.min(3, 1 + Math.floor(nextCombo / 3));
      const points = isCorrect ? 10 * multiplier : 0;
      const isFirstTry = !state.seenOnceIds.includes(q.id);

      if (isCorrect) {
        playCorrect(soundEnabled, nextCombo);
      } else {
        playWrong(soundEnabled);
        setShakeKey((k) => k + 1);
      }

      onAnswer(q.id, isCorrect, nextCombo);

      setState((prev) => ({
        ...prev,
        selectedOriginal: picked,
        submitted: true,
        isCurrentCorrect: isCorrect,
        requeuedNow: !isCorrect,
        combo: nextCombo,
        maxCombo: Math.max(prev.maxCombo, nextCombo),
        score: prev.score + points,
        totalAttempts: prev.totalAttempts + 1,
        firstTryCorrect: prev.firstTryCorrect + (isCorrect && isFirstTry ? 1 : 0),
        seenOnceIds: isFirstTry ? [...prev.seenOnceIds, q.id] : prev.seenOnceIds,
        wrongIds:
          !isCorrect && !prev.wrongIds.includes(q.id)
            ? [...prev.wrongIds, q.id]
            : prev.wrongIds,
      }));
    },
    [onAnswer, soundEnabled, state.combo, state.queue, state.seenOnceIds, state.submitted],
  );

  const handleOptionClick = useCallback(
    (originalIndex: number) => {
      if (state.submitted || !currentQuestion) return;
      if (state.eliminatedOriginal.includes(originalIndex)) return;

      if (isMultiSelect) {
        playClick(soundEnabled);
        setState((prev) => {
          const exists = prev.selectedOriginal.includes(originalIndex);
          const next = exists
            ? prev.selectedOriginal.filter((i) => i !== originalIndex)
            : [...prev.selectedOriginal, originalIndex];
          return { ...prev, selectedOriginal: next };
        });
        return;
      }

      evaluateAnswer([originalIndex]);
    },
    [currentQuestion, evaluateAnswer, isMultiSelect, soundEnabled, state.eliminatedOriginal, state.submitted],
  );

  const handleUseHint = useCallback(() => {
    setState((prev) => {
      if (prev.submitted || prev.hintsLeft <= 0 || prev.queue.length === 0) return prev;
      if (prev.eliminatedOriginal.length >= 2) return prev;
      const q = prev.queue[0];
      const wrongOriginals = prev.currentOptions
        .map((o) => o.originalIndex)
        .filter((idx) => !q.correctIndices.includes(idx) && !prev.eliminatedOriginal.includes(idx));
      if (wrongOriginals.length === 0) return prev;
      const toRemove = shuffleArray(wrongOriginals).slice(0, Math.min(2, wrongOriginals.length));
      playClick(soundEnabled);
      return {
        ...prev,
        hintsLeft: prev.hintsLeft - 1,
        eliminatedOriginal: [...prev.eliminatedOriginal, ...toRemove],
        selectedOriginal: prev.selectedOriginal.filter((i) => !toRemove.includes(i)),
      };
    });
  }, [soundEnabled]);

  const handleNext = useCallback(() => {
    setState((prev) => {
      if (!prev.submitted || prev.queue.length === 0) return prev;
      const [current, ...rest] = prev.queue;
      let nextQueue = [...rest];
      let nextCompleted = prev.completedIds;

      if (prev.isCurrentCorrect) {
        nextCompleted = prev.completedIds.includes(current.id)
          ? prev.completedIds
          : [...prev.completedIds, current.id];
      } else {
        // Put wrong question back 2–3 cards later so the user proves mastery before finishing
        const insertAt = Math.min(nextQueue.length, 2);
        nextQueue.splice(insertAt, 0, current);
      }

      if (nextQueue.length === 0) {
        playComplete(soundEnabled);
        return {
          ...prev,
          queue: [],
          completedIds: nextCompleted,
          finished: true,
        };
      }

      playClick(soundEnabled);
      return {
        ...prev,
        queue: nextQueue,
        completedIds: nextCompleted,
        currentOptions: buildShuffledOptions(nextQueue[0]),
        selectedOriginal: [],
        eliminatedOriginal: [],
        submitted: false,
        isCurrentCorrect: false,
        requeuedNow: false,
      };
    });
  }, [soundEnabled]);

  useEffect(() => {
    if (state.finished && !completedSessionRef.current) {
      completedSessionRef.current = true;
      onSessionComplete();
    }
  }, [onSessionComplete, state.finished]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (state.finished) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const key = e.key.toLowerCase();
      if (!state.submitted) {
        const keyMap: Record<string, number> = {
          '1': 0,
          a: 0,
          '2': 1,
          b: 1,
          '3': 2,
          c: 2,
          '4': 3,
          d: 3,
        };
        if (key in keyMap) {
          const opt = state.currentOptions[keyMap[key]];
          if (opt) {
            e.preventDefault();
            handleOptionClick(opt.originalIndex);
          }
        } else if (key === 'h') {
          e.preventDefault();
          handleUseHint();
        } else if (key === 'enter' && isMultiSelect && state.selectedOriginal.length > 0) {
          e.preventDefault();
          evaluateAnswer(state.selectedOriginal);
        }
      } else if (key === 'enter' || key === ' ') {
        e.preventDefault();
        handleNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    evaluateAnswer,
    handleNext,
    handleOptionClick,
    handleUseHint,
    isMultiSelect,
    state.currentOptions,
    state.finished,
    state.selectedOriginal,
    state.submitted,
  ]);

  const handleRestart = (subset?: Question[]) => {
    completedSessionRef.current = false;
    setState(createInitialState(subset ?? questions));
    playClick(soundEnabled);
  };

  if (state.finished) {
    const wrongQuestions = questions.filter((q) => state.wrongIds.includes(q.id));
    const accuracy =
      questions.length > 0 ? Math.round((state.firstTryCorrect / questions.length) * 100) : 0;

    return (
      <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
        <div className="animate-card-enter rounded-2xl border border-[#DCE3E0] bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3 text-[#0F766E]">
            <Trophy className="h-7 w-7" />
            <h1 className="text-2xl font-bold tracking-tight text-[#14211E]">
              Hoàn thành vòng ôn
            </h1>
          </div>
          <p className="mt-2 text-sm text-[#4B5B56]">
            {sessionLabel} · Đã trả lời đúng toàn bộ {questions.length} câu hỏi.
          </p>

          <div className="mt-6 grid grid-cols-3 gap-4 border-y border-[#E6ECE9] py-5">
            <div>
              <p className="text-xs font-medium text-[#5A6A65]">Điểm số</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#14211E] tabular-nums">
                {state.score}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#5A6A65]">Đúng lần đầu</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0F766E] tabular-nums">
                {accuracy}%
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#5A6A65]">Chuỗi cao nhất</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#B45309] tabular-nums">
                {state.maxCombo}
              </p>
            </div>
          </div>

          {wrongQuestions.length > 0 && (
            <div className="mt-6">
              <p className="text-sm font-semibold text-[#14211E]">
                Mẹo nhớ cho {wrongQuestions.length} câu bạn từng sai:
              </p>
              <ul className="mt-3 max-h-64 space-y-2.5 overflow-y-auto pr-1">
                {wrongQuestions.map((q) => (
                  <li
                    key={q.id}
                    className="rounded-xl border border-[#E6ECE9] bg-[#F8FAF9] px-4 py-3 text-sm"
                  >
                    <p className="font-medium text-[#14211E]">
                      Câu {q.number} ({getTopicById(q.topicId).shortTitle}):{' '}
                      <span className="font-normal text-[#4B5B56]">{q.prompt}</span>
                    </p>
                    <p className="mt-1.5 text-xs font-medium text-[#0F766E]">{q.tip}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            {wrongQuestions.length > 0 && (
              <button
                type="button"
                onClick={() => handleRestart(wrongQuestions)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border-b-4 border-[#0A534D] bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white transition-transform hover:bg-[#0D655E] active:translate-y-0.5 active:border-b-2 whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                Ôn lại {wrongQuestions.length} câu sai
              </button>
            )}
            <button
              type="button"
              onClick={() => handleRestart(questions)}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                wrongQuestions.length > 0
                  ? 'border border-[#CFD9D5] bg-white text-[#14211E] hover:bg-[#F4F6F5]'
                  : 'border-b-4 border-[#0A534D] bg-[#0F766E] text-white hover:bg-[#0D655E]'
              }`}
            >
              Chơi lại toàn bộ
            </button>
            <button
              type="button"
              onClick={onExit}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 py-2.5 text-sm font-medium text-[#4B5B56] hover:bg-[#E9EFEC] hover:text-[#14211E] whitespace-nowrap"
            >
              Về trang chủ
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentQuestion) return null;

  const topicInfo = getTopicById(currentQuestion.topicId);
  const multiplier = Math.min(3, 1 + Math.floor(state.combo / 3));

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
      {/* Compact Quiz HUD */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-[#4B5B56] hover:bg-[#E6ECE9] hover:text-[#14211E] whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          Thoát
        </button>

        <div className="flex items-center gap-4 text-sm font-medium text-[#4B5B56] tabular-nums">
          <span className="flex items-center gap-1.5 text-[#14211E]">
            <Flame className={`h-4 w-4 ${state.combo >= 3 ? 'text-[#D97706]' : 'text-[#84948E]'}`} />
            Chuỗi {state.combo}
            {multiplier > 1 && <span className="font-mono text-xs text-[#B45309]">×{multiplier}</span>}
          </span>
          <span aria-hidden="true" className="text-[#CBD5D1]">·</span>
          <span className="font-mono text-[#14211E]">{state.score} điểm</span>
          <span aria-hidden="true" className="text-[#CBD5D1]">·</span>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#4B5B56] hover:bg-[#E6ECE9] hover:text-[#14211E]"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mt-4">
        <div className="flex items-center justify-between text-xs text-[#5A6A65] tabular-nums">
          <span>
            {topicInfo.title} · Câu {currentQuestion.number}
          </span>
          <span>
            Đã vượt qua {state.completedIds.length}/{questions.length} ({progressPct}%)
          </span>
        </div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#DCE4E0]">
          <div
            className="h-full rounded-full bg-[#0F766E] transition-transform duration-300 ease-out origin-left"
            style={{ transform: `scaleX(${questions.length > 0 ? state.completedIds.length / questions.length : 0})` }}
          />
        </div>
      </div>

      {/* Question Card */}
      <div
        key={`${currentQuestion.id}-${state.totalAttempts}-${shakeKey}`}
        className={`mt-6 rounded-2xl border border-[#DCE3E0] bg-white p-6 shadow-sm sm:p-8 ${
          state.submitted && !state.isCurrentCorrect ? 'animate-shake' : 'animate-card-enter'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A6A65]">
          <span>
            {isMultiSelect ? 'Chọn 2 đáp án đúng' : 'Chọn 1 đáp án đúng'}
            {state.seenOnceIds.includes(currentQuestion.id) && ' · Hỏi lại để khắc sâu'}
          </span>

          <button
            type="button"
            disabled={state.submitted || state.hintsLeft <= 0 || state.eliminatedOriginal.length >= 2}
            onClick={handleUseHint}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DCE3E0] bg-[#F8FAF9] px-3 py-1 text-xs font-medium text-[#14211E] transition-colors hover:bg-[#ECF1EE] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
          >
            <Lightbulb className="h-3.5 w-3.5 text-[#D97706]" />
            Gợi ý 50/50 ({state.hintsLeft})
          </button>
        </div>

        <h2 className="mt-4 text-lg font-semibold leading-relaxed text-[#14211E] sm:text-xl">
          {currentQuestion.prompt}
        </h2>

        {currentQuestion.sheetNote && !state.submitted && (
          <p className="mt-3 rounded-lg bg-[#FEF3C7]/60 px-3.5 py-2 text-xs font-medium text-[#92400E]">
            {currentQuestion.sheetNote}
          </p>
        )}

        {/* Shuffled Options */}
        <div className="mt-6 space-y-3">
          {state.currentOptions.map((opt, displayIdx) => {
            const isEliminated = state.eliminatedOriginal.includes(opt.originalIndex);
            const isSelected = state.selectedOriginal.includes(opt.originalIndex);
            const isRightOption = currentQuestion.correctIndices.includes(opt.originalIndex);

            let buttonStyle =
              'border-[#D6DFDB] border-b-[3px] bg-white text-[#14211E] hover:border-[#0F766E]/60 hover:bg-[#F6FAF9]';
            let keyBadgeStyle = 'bg-[#EDF2F0] text-[#33443F]';
            let statusIcon: React.ReactNode = null;

            if (state.submitted) {
              if (isRightOption) {
                buttonStyle = 'border-[#0F766E] border-b-[3px] bg-[#E8F5F3] text-[#0B4F49]';
                keyBadgeStyle = 'bg-[#0F766E] text-white';
                statusIcon = <Check className="h-5 w-5 shrink-0 text-[#0F766E]" />;
              } else if (isSelected && !isRightOption) {
                buttonStyle = 'border-[#DC2626] border-b-[3px] bg-[#FEEEEE] text-[#8E1B1B]';
                keyBadgeStyle = 'bg-[#DC2626] text-white';
                statusIcon = <X className="h-5 w-5 shrink-0 text-[#DC2626]" />;
              } else {
                buttonStyle = 'border-[#E6ECE9] bg-[#F8FAF9] text-[#7A8A85] opacity-70';
              }
            } else if (isSelected) {
              buttonStyle = 'border-[#0F766E] border-b-[3px] bg-[#EDF7F5] text-[#0B4F49]';
              keyBadgeStyle = 'bg-[#0F766E] text-white';
            } else if (isEliminated) {
              buttonStyle =
                'border-[#E6ECE9] bg-[#F6F8F7] text-[#9AA8A3] line-through opacity-50 cursor-not-allowed';
            }

            return (
              <button
                key={`${currentQuestion.id}-${opt.originalIndex}`}
                type="button"
                disabled={state.submitted || isEliminated}
                onClick={() => handleOptionClick(opt.originalIndex)}
                className={`flex min-h-[56px] w-full items-center gap-3.5 rounded-xl border px-4 py-3 text-left text-[15px] font-medium leading-snug transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 ${buttonStyle}`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-semibold ${keyBadgeStyle}`}
                >
                  {LETTERS[displayIdx]}
                </span>
                <span className="flex-1">{opt.text}</span>
                {statusIcon}
              </button>
            );
          })}
        </div>

        {/* Confirm button strictly for multi-select question */}
        {isMultiSelect && !state.submitted && (
          <div className="mt-5 flex justify-end">
            <button
              type="button"
              disabled={state.selectedOriginal.length === 0}
              onClick={() => evaluateAnswer(state.selectedOriginal)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-b-4 border-[#0A534D] bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white transition-transform hover:bg-[#0D655E] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
            >
              Kiểm tra ({state.selectedOriginal.length}/2)
            </button>
          </div>
        )}

        {/* Instant Feedback & Mnemonic Tip */}
        {state.submitted && (
          <div
            className={`mt-6 rounded-xl border p-4 sm:p-5 ${
              state.isCurrentCorrect
                ? 'border-[#B9E2DC] bg-[#F0F9F7]'
                : 'border-[#F3C6C6] bg-[#FEF4F4]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {state.isCurrentCorrect ? (
                  <Sparkles className="h-5 w-5 text-[#0F766E]" />
                ) : (
                  <X className="h-5 w-5 text-[#DC2626]" />
                )}
                <p
                  className={`text-sm font-bold ${
                    state.isCurrentCorrect ? 'text-[#0B4F49]' : 'text-[#8E1B1B]'
                  }`}
                >
                  {state.isCurrentCorrect
                    ? state.combo >= 3
                      ? `Chính xác! Chuỗi ${state.combo} câu đúng`
                      : 'Chính xác!'
                    : 'Chưa đúng — câu này sẽ quay lại sau 2 câu nữa'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleNext}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border-b-[3px] px-5 py-2 text-sm font-semibold text-white transition-transform active:translate-y-0.5 whitespace-nowrap ${
                  state.isCurrentCorrect
                    ? 'border-[#0A534D] bg-[#0F766E] hover:bg-[#0D655E]'
                    : 'border-[#A51B1B] bg-[#DC2626] hover:bg-[#C32121]'
                }`}
              >
                {state.queue.length === 1 && state.isCurrentCorrect ? 'Xem kết quả' : 'Câu tiếp'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[#2A3A35]">
              <span className="font-semibold text-[#14211E]">Mẹo nhớ:</span> {currentQuestion.tip}
            </p>
          </div>
        )}
      </div>

      {/* Subtle Keyboard Shortcut Line */}
      <p className="mt-4 text-center text-xs text-[#6B7A75]">
        Phím tắt: A–D hoặc 1–4 để chọn · H gợi ý 50/50 · Enter sang câu tiếp
      </p>
    </div>
  );
}
