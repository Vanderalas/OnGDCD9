import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Shuffle,
  X,
} from 'lucide-react';
import { getTopicById } from '../data/questions';
import { LETTERS, type Question, type QuestionProgress } from '../types';
import { playClick, playCorrect, playWrong } from '../utils/sound';
import { shuffleArray } from '../utils/storage';

interface FlashcardModeProps {
  questions: Question[];
  topicLabel: string;
  progressById: Record<string, QuestionProgress>;
  soundEnabled: boolean;
  onMarkMastered: (questionId: string, mastered: boolean) => void;
  onExit: () => void;
}

export function FlashcardMode({
  questions,
  topicLabel,
  progressById,
  soundEnabled,
  onMarkMastered,
  onExit,
}: FlashcardModeProps) {
  const [onlyUnmastered, setOnlyUnmastered] = useState(false);
  const [deck, setDeck] = useState<Question[]>(questions);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const activeDeck = useMemo(() => {
    if (!onlyUnmastered) return deck;
    return deck.filter((q) => !progressById[q.id]?.mastered);
  }, [deck, onlyUnmastered, progressById]);

  const safeIndex = activeDeck.length > 0 ? index % activeDeck.length : 0;
  const current = activeDeck[safeIndex] ?? null;

  const masteredInTopic = useMemo(
    () => questions.filter((q) => progressById[q.id]?.mastered).length,
    [progressById, questions],
  );

  const goNext = useCallback(() => {
    if (activeDeck.length === 0) return;
    setFlipped(false);
    setIndex((prev) => (prev + 1) % activeDeck.length);
  }, [activeDeck.length]);

  const goPrev = useCallback(() => {
    if (activeDeck.length === 0) return;
    setFlipped(false);
    setIndex((prev) => (prev - 1 + activeDeck.length) % activeDeck.length);
  }, [activeDeck.length]);

  const handleMark = (mastered: boolean) => {
    if (!current) return;
    if (mastered) {
      playCorrect(soundEnabled, 1);
    } else {
      playWrong(soundEnabled);
    }
    onMarkMastered(current.id, mastered);
    setFlipped(false);
    if (!onlyUnmastered || !mastered) {
      setIndex((prev) => (prev + 1) % Math.max(1, activeDeck.length));
    }
  };

  const handleShuffle = () => {
    playClick(soundEnabled);
    setDeck((prev) => shuffleArray(prev));
    setIndex(0);
    setFlipped(false);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!current) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === ' ') {
        e.preventDefault();
        playClick(soundEnabled);
        setFlipped((f) => !f);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [current, goNext, goPrev, soundEnabled]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-[#4B5B56] hover:bg-[#E6ECE9] hover:text-[#14211E] whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại
        </button>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center rounded-lg bg-[#E6ECE9] p-1">
            <button
              type="button"
              onClick={() => {
                setOnlyUnmastered(false);
                setIndex(0);
                setFlipped(false);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                !onlyUnmastered
                  ? 'bg-white text-[#14211E] shadow-sm'
                  : 'text-[#4B5B56] hover:text-[#14211E]'
              }`}
            >
              Tất cả ({questions.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setOnlyUnmastered(true);
                setIndex(0);
                setFlipped(false);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                onlyUnmastered
                  ? 'bg-white text-[#14211E] shadow-sm'
                  : 'text-[#4B5B56] hover:text-[#14211E]'
              }`}
            >
              Chưa thuộc ({questions.length - masteredInTopic})
            </button>
          </div>

          <button
            type="button"
            onClick={handleShuffle}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DCE3E0] bg-white px-3 py-1.5 text-xs font-medium text-[#14211E] hover:bg-[#F4F6F5] whitespace-nowrap"
          >
            <Shuffle className="h-3.5 w-3.5" />
            Trộn thẻ
          </button>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between text-xs text-[#5A6A65] tabular-nums">
        <span>
          {topicLabel} · Đã thuộc {masteredInTopic}/{questions.length} câu
        </span>
        {activeDeck.length > 0 && (
          <span>
            Thẻ {safeIndex + 1}/{activeDeck.length}
          </span>
        )}
      </div>

      {!current ? (
        <div className="mt-8 rounded-2xl border border-[#DCE3E0] bg-white p-8 text-center shadow-sm">
          <Check className="mx-auto h-9 w-9 text-[#0F766E]" />
          <h2 className="mt-3 text-xl font-bold text-[#14211E]">
            Bạn đã thuộc hết bộ thẻ này!
          </h2>
          <p className="mt-2 text-sm text-[#4B5B56]">
            Chuyển sang chế độ Thử thách 60 giây hoặc xem lại toàn bộ thẻ để giữ trí nhớ.
          </p>
          <button
            type="button"
            onClick={() => {
              setOnlyUnmastered(false);
              setIndex(0);
            }}
            className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl border-b-4 border-[#0A534D] bg-[#0F766E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0D655E]"
          >
            <RotateCcw className="h-4 w-4" />
            Xem lại tất cả
          </button>
        </div>
      ) : (
        <>
          {/* 3D Flip Card */}
          <div className="perspective-1000 mt-5">
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                playClick(soundEnabled);
                setFlipped((f) => !f);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  playClick(soundEnabled);
                  setFlipped((f) => !f);
                }
              }}
              className={`transform-style-3d relative min-h-[300px] w-full cursor-pointer sm:min-h-[320px] ${
                flipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front Face */}
              <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-2xl border border-[#DCE3E0] border-b-4 bg-white p-7 shadow-sm sm:p-9">
                <div className="flex items-center justify-between text-xs text-[#5A6A65]">
                  <span>
                    {getTopicById(current.topicId).title} · Câu {current.number}
                  </span>
                  <span className="font-medium text-[#0F766E]">
                    {progressById[current.id]?.mastered ? 'Đã thuộc' : 'Chưa thuộc'}
                  </span>
                </div>

                <div className="my-auto py-6">
                  <p className="text-xl font-semibold leading-relaxed text-[#14211E] sm:text-2xl">
                    {current.prompt}
                  </p>
                  {current.sheetNote && (
                    <p className="mt-3 text-xs font-medium text-[#92400E]">{current.sheetNote}</p>
                  )}
                </div>

                <p className="text-center text-xs font-medium text-[#6B7A75]">
                  Nhấn vào thẻ hoặc phím Space để lật xem đáp án
                </p>
              </div>

              {/* Back Face */}
              <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-2xl border border-[#0F766E]/40 border-b-4 border-b-[#0F766E] bg-[#F2F9F8] p-7 shadow-sm sm:p-9">
                <div className="flex items-center justify-between text-xs text-[#0F766E]">
                  <span className="font-semibold">Đáp án đúng</span>
                  <span>Câu {current.number}</span>
                </div>

                <div className="my-auto space-y-4 py-4">
                  <div className="space-y-2">
                    {current.correctIndices.map((idx) => (
                      <p
                        key={idx}
                        className="text-lg font-bold leading-snug text-[#0B4F49] sm:text-xl"
                      >
                        <span className="mr-2 font-mono text-base text-[#0F766E]">
                          {LETTERS[idx]}.
                        </span>
                        {current.options[idx]}
                      </p>
                    ))}
                  </div>

                  <div className="border-t border-[#CBE4DF] pt-3">
                    <p className="text-sm leading-relaxed text-[#24403B]">
                      <strong className="font-semibold text-[#0B4F49]">Mẹo nhớ:</strong>{' '}
                      {current.tip}
                    </p>
                  </div>
                </div>

                <p className="text-center text-xs text-[#4C6E68]">
                  Chọn bên dưới để đánh dấu mức độ nhớ
                </p>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goPrev}
                aria-label="Thẻ trước"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#DCE3E0] bg-white text-[#14211E] hover:bg-[#F4F6F5]"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Thẻ sau"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#DCE3E0] bg-white text-[#14211E] hover:bg-[#F4F6F5]"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleMark(false)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#EAB5B5] border-b-[3px] bg-white px-5 py-2 text-sm font-semibold text-[#B91C1C] transition-colors hover:bg-[#FEF4F4] whitespace-nowrap"
              >
                <X className="h-4 w-4" />
                Chưa thuộc
              </button>
              <button
                type="button"
                onClick={() => handleMark(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-b-4 border-[#0A534D] bg-[#0F766E] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0D655E] whitespace-nowrap"
              >
                <Check className="h-4 w-4" />
                Đã thuộc
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
