import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Clock, RotateCcw, Trophy, Volume2, VolumeX } from 'lucide-react';
import type { Question, TopicId } from '../types';
import { playClick, playComplete, playMatch, playWrong } from '../utils/sound';
import { shuffleArray } from '../utils/storage';

interface MatchModeProps {
  questions: Question[];
  topicId: TopicId;
  topicLabel: string;
  bestTimeSec: number | null;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onFinishTime: (topicId: TopicId, seconds: number) => void;
  onExit: () => void;
}

interface MatchCard {
  uid: string;
  pairId: string;
  side: 'left' | 'right';
  text: string;
}

const PAIRS_PER_ROUND = 6;

function buildBoard(questions: Question[]): {
  leftCards: MatchCard[];
  rightCards: MatchCard[];
  totalPairs: number;
} {
  const chosen = shuffleArray(questions).slice(0, Math.min(PAIRS_PER_ROUND, questions.length));
  const leftCards = shuffleArray(
    chosen.map((q) => ({ uid: `l-${q.id}`, pairId: q.id, side: 'left' as const, text: q.matchLeft })),
  );
  const rightCards = shuffleArray(
    chosen.map((q) => ({ uid: `r-${q.id}`, pairId: q.id, side: 'right' as const, text: q.matchRight })),
  );
  return { leftCards, rightCards, totalPairs: chosen.length };
}

export function MatchMode({
  questions,
  topicId,
  topicLabel,
  bestTimeSec,
  soundEnabled,
  onToggleSound,
  onFinishTime,
  onExit,
}: MatchModeProps) {
  const [board, setBoard] = useState(() => buildBoard(questions));
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [selectedRight, setSelectedRight] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [mismatchPair, setMismatchPair] = useState<{ left: string; right: string } | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [round, setRound] = useState(1);

  const isDone = matchedIds.length === board.totalPairs && board.totalPairs > 0;

  useEffect(() => {
    if (isDone) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isDone, round]);

  useEffect(() => {
    if (isDone) {
      playComplete(soundEnabled);
      onFinishTime(topicId, elapsedSec);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDone]);

  const checkPair = (leftId: string, rightId: string) => {
    if (leftId === rightId) {
      playMatch(soundEnabled);
      setMatchedIds((prev) => [...prev, leftId]);
      setSelectedLeft(null);
      setSelectedRight(null);
      setMismatchPair(null);
    } else {
      playWrong(soundEnabled);
      setMistakes((m) => m + 1);
      setMismatchPair({ left: leftId, right: rightId });
      window.setTimeout(() => {
        setSelectedLeft(null);
        setSelectedRight(null);
        setMismatchPair(null);
      }, 420);
    }
  };

  const handleSelectLeft = (pairId: string) => {
    if (mismatchPair || matchedIds.includes(pairId)) return;
    playClick(soundEnabled);
    if (selectedLeft === pairId) {
      setSelectedLeft(null);
      return;
    }
    setSelectedLeft(pairId);
    if (selectedRight) {
      checkPair(pairId, selectedRight);
    }
  };

  const handleSelectRight = (pairId: string) => {
    if (mismatchPair || matchedIds.includes(pairId)) return;
    playClick(soundEnabled);
    if (selectedRight === pairId) {
      setSelectedRight(null);
      return;
    }
    setSelectedRight(pairId);
    if (selectedLeft) {
      checkPair(selectedLeft, pairId);
    }
  };

  const handleNewBoard = () => {
    playClick(soundEnabled);
    setBoard(buildBoard(questions));
    setSelectedLeft(null);
    setSelectedRight(null);
    setMatchedIds([]);
    setMismatchPair(null);
    setMistakes(0);
    setElapsedSec(0);
    setRound((r) => r + 1);
  };

  const matchedLabel = useMemo(
    () => `${matchedIds.length}/${board.totalPairs} cặp`,
    [board.totalPairs, matchedIds.length],
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-[#4B5B56] hover:bg-[#E6ECE9] hover:text-[#14211E] whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại
        </button>

        <div className="flex items-center gap-4 text-sm font-medium text-[#4B5B56] tabular-nums">
          <span className="inline-flex items-center gap-1.5 font-mono text-[#14211E]">
            <Clock className="h-4 w-4 text-[#0F766E]" />
            {elapsedSec}s
          </span>
          <span aria-hidden="true" className="text-[#CBD5D1]">·</span>
          <span>{matchedLabel}</span>
          {bestTimeSec !== null && (
            <>
              <span aria-hidden="true" className="text-[#CBD5D1]">·</span>
              <span className="text-xs text-[#5A6A65]">Kỷ lục: {bestTimeSec}s</span>
            </>
          )}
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

      <div className="mt-5">
        <h1 className="text-2xl font-bold tracking-tight text-[#14211E]">Ghép cặp từ khóa</h1>
        <p className="mt-1 text-sm text-[#4B5B56]">
          {topicLabel} · Chọn 1 thẻ câu hỏi ở cột trái rồi ghép với từ khóa đúng ở cột phải.
        </p>
      </div>

      {isDone ? (
        <div className="animate-card-enter mt-8 rounded-2xl border border-[#DCE3E0] bg-white p-7 text-center shadow-sm sm:p-10">
          <Trophy className="mx-auto h-9 w-9 text-[#0F766E]" />
          <h2 className="mt-3 text-2xl font-bold text-[#14211E]">Ghép đúng toàn bộ!</h2>
          <p className="mt-2 text-sm text-[#4B5B56] tabular-nums">
            Thời gian: <strong className="font-mono text-[#14211E]">{elapsedSec} giây</strong> · Nhầm{' '}
            <strong className="font-mono text-[#14211E]">{mistakes} lần</strong>
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleNewBoard}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-b-4 border-[#0A534D] bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0D655E] whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              Đổi 6 cặp mới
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
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
          {/* Left Column: Prompts */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-[#5A6A65]">Ý hỏi / Tình huống</p>
            {board.leftCards.map((card) => {
              const isMatched = matchedIds.includes(card.pairId);
              const isSelected = selectedLeft === card.pairId;
              const isWrong = mismatchPair?.left === card.pairId;
              return (
                <button
                  key={card.uid}
                  type="button"
                  disabled={isMatched}
                  onClick={() => handleSelectLeft(card.pairId)}
                  className={`flex min-h-[68px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium leading-snug transition-colors ${
                    isMatched
                      ? 'border-[#C6E6E1] bg-[#EDF7F5] text-[#0F766E] opacity-60 cursor-default'
                      : isWrong
                        ? 'animate-shake border-[#DC2626] border-b-[3px] bg-[#FEEEEE] text-[#8E1B1B]'
                        : isSelected
                          ? 'border-[#0F766E] border-b-[3px] bg-[#E8F5F3] text-[#0B4F49]'
                          : 'border-[#D6DFDB] border-b-[3px] bg-white text-[#14211E] hover:border-[#0F766E]/60 hover:bg-[#F6FAF9]'
                  }`}
                >
                  <span>{card.text}</span>
                  {isMatched && <Check className="h-4 w-4 shrink-0" />}
                </button>
              );
            })}
          </div>

          {/* Right Column: Answers */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-[#5A6A65]">Từ khóa đáp án</p>
            {board.rightCards.map((card) => {
              const isMatched = matchedIds.includes(card.pairId);
              const isSelected = selectedRight === card.pairId;
              const isWrong = mismatchPair?.right === card.pairId;
              return (
                <button
                  key={card.uid}
                  type="button"
                  disabled={isMatched}
                  onClick={() => handleSelectRight(card.pairId)}
                  className={`flex min-h-[68px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium leading-snug transition-colors ${
                    isMatched
                      ? 'border-[#C6E6E1] bg-[#EDF7F5] text-[#0F766E] opacity-60 cursor-default'
                      : isWrong
                        ? 'animate-shake border-[#DC2626] border-b-[3px] bg-[#FEEEEE] text-[#8E1B1B]'
                        : isSelected
                          ? 'border-[#0F766E] border-b-[3px] bg-[#E8F5F3] text-[#0B4F49]'
                          : 'border-[#D6DFDB] border-b-[3px] bg-white text-[#14211E] hover:border-[#0F766E]/60 hover:bg-[#F6FAF9]'
                  }`}
                >
                  <span>{card.text}</span>
                  {isMatched && <Check className="h-4 w-4 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!isDone && (
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={handleNewBoard}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-[#4B5B56] hover:bg-[#E6ECE9] hover:text-[#14211E]"
          >
            <RotateCcw className="h-4 w-4" />
            Xáo lại cặp khác
          </button>
        </div>
      )}
    </div>
  );
}
