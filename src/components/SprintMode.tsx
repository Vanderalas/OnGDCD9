import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Clock, Flame, RotateCcw, Trophy, Volume2, VolumeX, X } from 'lucide-react';
import { getTopicById } from '../data/questions';
import { LETTERS, type Question, type TopicId } from '../types';
import { playClick, playComplete, playCorrect, playWrong } from '../utils/sound';
import { shuffleArray } from '../utils/storage';

interface SprintModeProps {
  questions: Question[];
  topicId: TopicId;
  topicLabel: string;
  bestScore: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAnswer: (questionId: string, isCorrect: boolean, combo: number) => void;
  onFinishScore: (topicId: TopicId, score: number) => void;
  onExit: () => void;
}

interface ShuffledOption {
  originalIndex: number;
  text: string;
}

const INITIAL_SECONDS = 60;

export function SprintMode({
  questions,
  topicId,
  topicLabel,
  bestScore,
  soundEnabled,
  onToggleSound,
  onAnswer,
  onFinishScore,
  onExit,
}: SprintModeProps) {
  // For fast reflex sprint, exclude the single multi-select question so every question is 1-tap instant
  const pool = useRef<Question[]>(
    questions.filter((q) => q.correctIndices.length === 1),
  );

  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [timeLeft, setTimeLeft] = useState(INITIAL_SECONDS);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [wrongTip, setWrongTip] = useState<string | null>(null);
  const [deltaLabel, setDeltaLabel] = useState<{ text: string; good: boolean } | null>(null);
  const [deck, setDeck] = useState<Question[]>(() => shuffleArray(pool.current));
  const [deckIndex, setDeckIndex] = useState(0);
  const [options, setOptions] = useState<ShuffledOption[]>([]);
  const [flashState, setFlashState] = useState<'none' | 'good' | 'bad'>('none');
  const timeoutRef = useRef<number | null>(null);
  const savedRef = useRef(false);
  const initialBestRef = useRef(bestScore);

  const currentQuestion = deck[deckIndex % Math.max(deck.length, 1)] ?? null;

  useEffect(() => {
    if (currentQuestion) {
      setOptions(
        shuffleArray(
          currentQuestion.options.map((text, originalIndex) => ({ originalIndex, text })),
        ),
      );
    }
  }, [currentQuestion]);

  useEffect(() => {
    if (!started || finished) return;
    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [finished, started]);

  useEffect(() => {
    if (finished && !savedRef.current) {
      savedRef.current = true;
      playComplete(soundEnabled);
      onFinishScore(topicId, score);
    }
  }, [finished, onFinishScore, score, soundEnabled, topicId]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  const handleStart = () => {
    playClick(soundEnabled);
    savedRef.current = false;
    initialBestRef.current = bestScore;
    setStarted(true);
    setFinished(false);
    setTimeLeft(INITIAL_SECONDS);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setCorrectCount(0);
    setWrongCount(0);
    setWrongTip(null);
    setDeltaLabel(null);
    const nextDeck = shuffleArray(pool.current);
    setDeck(nextDeck);
    setDeckIndex(0);
    if (nextDeck[0]) {
      setOptions(
        shuffleArray(
          nextDeck[0].options.map((text, originalIndex) => ({ originalIndex, text })),
        ),
      );
    }
  };

  const handlePick = useCallback(
    (originalIndex: number) => {
      if (!started || finished || !currentQuestion || flashState !== 'none') return;
      const isCorrect = currentQuestion.correctIndices.includes(originalIndex);
      const nextCombo = isCorrect ? combo + 1 : 0;
      const bonus = isCorrect ? 10 + Math.min(20, combo * 2) : 0;

      onAnswer(currentQuestion.id, isCorrect, nextCombo);

      if (isCorrect) {
        playCorrect(soundEnabled, nextCombo);
        setScore((s) => s + bonus);
        setCombo(nextCombo);
        setMaxCombo((m) => Math.max(m, nextCombo));
        setCorrectCount((c) => c + 1);
        setTimeLeft((t) => Math.min(99, t + 2));
        setDeltaLabel({ text: `+${bonus} · +2s`, good: true });
        setWrongTip(null);
        setFlashState('good');

        timeoutRef.current = window.setTimeout(() => {
          setFlashState('none');
          setDeltaLabel(null);
          setDeckIndex((idx) => {
            if (idx + 1 >= deck.length) {
              setDeck(shuffleArray(pool.current));
              return 0;
            }
            return idx + 1;
          });
        }, 260);
      } else {
        playWrong(soundEnabled);
        setCombo(0);
        setWrongCount((w) => w + 1);
        setTimeLeft((t) => Math.max(0, t - 3));
        setDeltaLabel({ text: '-3s', good: false });
        setWrongTip(currentQuestion.tip);
        setFlashState('bad');

        timeoutRef.current = window.setTimeout(() => {
          setFlashState('none');
          setDeltaLabel(null);
          setWrongTip(null);
          setDeckIndex((idx) => {
            if (idx + 1 >= deck.length) {
              setDeck(shuffleArray(pool.current));
              return 0;
            }
            return idx + 1;
          });
        }, 1200);
      }
    },
    [combo, currentQuestion, deck.length, finished, flashState, onAnswer, soundEnabled, started],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!started || finished) return;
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
      const k = e.key.toLowerCase();
      if (k in keyMap && options[keyMap[k]]) {
        e.preventDefault();
        handlePick(options[keyMap[k]].originalIndex);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finished, handlePick, options, started]);

  if (!started) {
    return (
      <div className="mx-auto max-w-xl px-4 py-10 sm:py-16">
        <div className="animate-card-enter rounded-2xl border border-[#DCE3E0] bg-white p-7 shadow-sm sm:p-9">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5B56] hover:text-[#14211E]"
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại
          </button>

          <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#14211E]">
            Thử thách 60 giây
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4B5B56]">
            Chủ đề: <strong className="text-[#14211E]">{topicLabel}</strong> · Phản xạ nhanh để
            ghim sâu từ khóa vào trí nhớ.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-4 border-y border-[#E6ECE9] py-4 text-sm">
            <div>
              <p className="font-semibold text-[#0F766E]">Trả lời đúng</p>
              <p className="mt-0.5 text-[#4B5B56]">+10 điểm (+chuỗi) và +2 giây</p>
            </div>
            <div>
              <p className="font-semibold text-[#DC2626]">Trả lời sai</p>
              <p className="mt-0.5 text-[#4B5B56]">-3 giây và hiện nhanh mẹo nhớ</p>
            </div>
          </div>

          <p className="mt-4 text-xs text-[#5A6A65] tabular-nums">
            Kỷ lục hiện tại của bộ này: <strong className="font-mono text-[#14211E]">{bestScore} điểm</strong>
          </p>

          <button
            type="button"
            onClick={handleStart}
            className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border-b-4 border-[#0A534D] bg-[#0F766E] px-6 py-3 text-base font-semibold text-white transition-transform hover:bg-[#0D655E] active:translate-y-0.5 active:border-b-2"
          >
            Bắt đầu đếm ngược 60s
          </button>
        </div>
      </div>
    );
  }

  if (finished) {
    const isNewRecord = score > initialBestRef.current && score > 0;
    return (
      <div className="mx-auto max-w-xl px-4 py-10 sm:py-16">
        <div className="animate-card-enter rounded-2xl border border-[#DCE3E0] bg-white p-7 shadow-sm sm:p-9">
          <div className="flex items-center gap-3 text-[#B45309]">
            <Trophy className="h-7 w-7" />
            <h1 className="text-2xl font-bold tracking-tight text-[#14211E]">
              {isNewRecord ? 'Kỷ lục mới!' : 'Hết giờ rồi!'}
            </h1>
          </div>
          <p className="mt-2 text-sm text-[#4B5B56]">{topicLabel}</p>

          <div className="mt-6 grid grid-cols-3 gap-4 border-y border-[#E6ECE9] py-5">
            <div>
              <p className="text-xs font-medium text-[#5A6A65]">Điểm số</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#14211E] tabular-nums">
                {score}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#5A6A65]">Đúng / Sai</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0F766E] tabular-nums">
                {correctCount}
                <span className="text-[#84948E]">/</span>
                <span className="text-[#DC2626]">{wrongCount}</span>
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#5A6A65]">Chuỗi max</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#B45309] tabular-nums">
                {maxCombo}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleStart}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-b-4 border-[#0A534D] bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0D655E] whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              Chơi lại 60s
            </button>
            <button
              type="button"
              onClick={onExit}
              className="inline-flex min-h-[44px] items-center rounded-xl border border-[#CFD9D5] bg-white px-5 py-2.5 text-sm font-medium text-[#14211E] hover:bg-[#F4F6F5] whitespace-nowrap"
            >
              Về trang chủ
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentQuestion) return null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-[#4B5B56] hover:bg-[#E6ECE9] hover:text-[#14211E] whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          Dừng
        </button>

        <div className="flex items-center gap-4 tabular-nums">
          <span
            className={`inline-flex items-center gap-1.5 font-mono text-base font-semibold ${
              timeLeft <= 10 ? 'text-[#DC2626]' : 'text-[#14211E]'
            }`}
          >
            <Clock className="h-4 w-4" />
            {timeLeft}s
          </span>
          <span aria-hidden="true" className="text-[#CBD5D1]">·</span>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#B45309]">
            <Flame className="h-4 w-4" />
            {combo}
          </span>
          <span aria-hidden="true" className="text-[#CBD5D1]">·</span>
          <span className="font-mono text-sm font-semibold text-[#0F766E]">{score} điểm</span>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#4B5B56] hover:bg-[#E6ECE9]"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Time bar */}
      <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#DCE4E0]">
        <div
          className={`h-full origin-left rounded-full transition-transform duration-300 ${
            timeLeft <= 10 ? 'bg-[#DC2626]' : 'bg-[#D97706]'
          }`}
          style={{ transform: `scaleX(${Math.min(1, timeLeft / INITIAL_SECONDS)})` }}
        />
      </div>

      <div
        key={`${currentQuestion.id}-${deckIndex}`}
        className={`mt-6 rounded-2xl border bg-white p-6 shadow-sm sm:p-8 ${
          flashState === 'good'
            ? 'border-[#0F766E]'
            : flashState === 'bad'
              ? 'animate-shake border-[#DC2626]'
              : 'animate-card-enter border-[#DCE3E0]'
        }`}
      >
        <div className="flex items-center justify-between text-xs text-[#5A6A65]">
          <span>
            {getTopicById(currentQuestion.topicId).shortTitle} · Câu {currentQuestion.number}
          </span>
          {deltaLabel && (
            <span
              className={`font-mono text-xs font-semibold ${
                deltaLabel.good ? 'text-[#0F766E]' : 'text-[#DC2626]'
              }`}
            >
              {deltaLabel.text}
            </span>
          )}
        </div>

        <h2 className="mt-3 text-lg font-semibold leading-relaxed text-[#14211E] sm:text-xl">
          {currentQuestion.prompt}
        </h2>

        <div className="mt-6 space-y-3">
          {options.map((opt, idx) => {
            const isRight = currentQuestion.correctIndices.includes(opt.originalIndex);
            let style =
              'border-[#D6DFDB] border-b-[3px] bg-white text-[#14211E] hover:border-[#0F766E]/60 hover:bg-[#F6FAF9]';
            let icon: React.ReactNode = null;
            if (flashState !== 'none' && isRight) {
              style = 'border-[#0F766E] border-b-[3px] bg-[#E8F5F3] text-[#0B4F49]';
              icon = <Check className="h-5 w-5 shrink-0 text-[#0F766E]" />;
            } else if (flashState === 'bad' && !isRight) {
              style = 'border-[#E6ECE9] bg-[#F8FAF9] text-[#7A8A85] opacity-75';
            }
            return (
              <button
                key={`${currentQuestion.id}-${opt.originalIndex}`}
                type="button"
                onClick={() => handlePick(opt.originalIndex)}
                className={`flex min-h-[54px] w-full items-center gap-3.5 rounded-xl border px-4 py-3 text-left text-[15px] font-medium leading-snug transition-colors ${style}`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EDF2F0] font-mono text-xs font-semibold text-[#33443F]">
                  {LETTERS[idx]}
                </span>
                <span className="flex-1">{opt.text}</span>
                {icon}
              </button>
            );
          })}
        </div>

        {wrongTip && (
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-[#F3C6C6] bg-[#FEF4F4] px-4 py-3 text-sm text-[#8E1B1B]">
            <X className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <strong className="font-semibold">Mẹo nhớ:</strong> {wrongTip}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
