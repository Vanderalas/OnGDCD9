import { useMemo, useState } from 'react';
import { Check, Play, RotateCcw, Search, Trash2 } from 'lucide-react';
import { QUESTIONS, TOPICS, getTopicById } from '../data/questions';
import { LETTERS, type Question, type QuestionProgress, type TopicId } from '../types';

interface ReviewBankProps {
  progressById: Record<string, QuestionProgress>;
  onPracticeQuestions: (subset: Question[], label: string) => void;
  onToggleMastered: (questionId: string, mastered: boolean) => void;
  onResetAll: () => void;
}

type StatusFilter = 'all' | 'wrong' | 'unmastered' | 'mastered';

export function ReviewBank({
  progressById,
  onPracticeQuestions,
  onToggleMastered,
  onResetAll,
}: ReviewBankProps) {
  const [topicFilter, setTopicFilter] = useState<TopicId>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const wrongQuestions = useMemo(
    () =>
      QUESTIONS.filter((q) => {
        const p = progressById[q.id];
        return p && p.wrong > 0 && !p.mastered;
      }),
    [progressById],
  );

  const masteredCount = useMemo(
    () => QUESTIONS.filter((q) => progressById[q.id]?.mastered).length,
    [progressById],
  );

  const filtered = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return QUESTIONS.filter((q) => {
      if (topicFilter !== 'all' && q.topicId !== topicFilter) return false;
      const p = progressById[q.id];
      if (statusFilter === 'mastered' && !p?.mastered) return false;
      if (statusFilter === 'unmastered' && p?.mastered) return false;
      if (statusFilter === 'wrong' && !(p && p.wrong > 0)) return false;

      if (!query) return true;
      const haystack = `${q.prompt} ${q.options.join(' ')} ${q.tip}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [progressById, searchQuery, statusFilter, topicFilter]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14211E] sm:text-3xl">
            Sổ tay ôn lại & Tra cứu nhanh
          </h1>
          <p className="mt-1.5 text-sm text-[#4B5B56] tabular-nums">
            Đã thuộc <strong className="text-[#14211E]">{masteredCount}/{QUESTIONS.length} câu</strong> ·{' '}
            {wrongQuestions.length} câu đang cần ôn lại
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {wrongQuestions.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onPracticeQuestions(wrongQuestions, `Ôn ${wrongQuestions.length} câu hay sai`)
              }
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border-b-4 border-[#0A534D] bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0D655E] whitespace-nowrap"
            >
              <Play className="h-4 w-4" />
              Ôn ngay {wrongQuestions.length} câu sai
            </button>
          )}
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#DCE3E0] bg-white px-3.5 py-2 text-sm font-medium text-[#5A6A65] hover:bg-[#F4F6F5] hover:text-[#DC2626] whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            Đặt lại tiến độ
          </button>
        </div>
      </div>

      {confirmReset && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F3C6C6] bg-[#FEF4F4] px-4 py-3 text-sm text-[#8E1B1B]">
          <span>Xóa toàn bộ tiến độ đã thuộc và kỷ lục điểm số?</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="rounded-lg border border-[#E5C2C2] bg-white px-3 py-1.5 text-xs font-semibold text-[#14211E] hover:bg-[#F8FAF9]"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => {
                onResetAll();
                setConfirmReset(false);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Xóa ngay
            </button>
          </div>
        </div>
      )}

      {/* Mastery Bars by Topic */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {TOPICS.map((topic) => {
          const topicQs = QUESTIONS.filter((q) => q.topicId === topic.id);
          const done = topicQs.filter((q) => progressById[q.id]?.mastered).length;
          const pct = Math.round((done / topicQs.length) * 100);
          return (
            <div
              key={topic.id}
              className="rounded-xl border border-[#DCE3E0] bg-white p-4"
            >
              <div className="flex items-center justify-between text-xs text-[#5A6A65] tabular-nums">
                <span className="font-semibold text-[#14211E]">{topic.title}</span>
                <span>
                  {done}/{topicQs.length}
                </span>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#E6ECE9]">
                <div
                  className="h-full origin-left rounded-full bg-[#0F766E] transition-transform duration-300"
                  style={{ transform: `scaleX(${pct / 100})` }}
                />
              </div>
              <p className="mt-2 text-xs text-[#6B7A75] tabular-nums">{pct}% đã thuộc</p>
            </div>
          );
        })}
      </div>

      {/* Filters & Search */}
      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center rounded-lg bg-[#E6ECE9] p-1">
            {(
              [
                ['all', 'Tất cả'],
                ['cong-dong', 'Cộng đồng'],
                ['khach-quan', 'Khách quan'],
                ['hoa-binh', 'Hòa bình'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTopicFilter(id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  topicFilter === id
                    ? 'bg-white text-[#14211E] shadow-sm'
                    : 'text-[#4B5B56] hover:text-[#14211E]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            aria-label="Lọc theo trạng thái"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="min-h-[36px] rounded-lg border border-[#DCE3E0] bg-white px-3 py-1.5 text-xs font-medium text-[#14211E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
          >
            <option value="all">Mọi trạng thái</option>
            <option value="unmastered">Chưa thuộc</option>
            <option value="wrong">Đã từng sai</option>
            <option value="mastered">Đã thuộc</option>
          </select>
        </div>

        <label className="relative block sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7A75]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm từ khóa..."
            className="min-h-[38px] w-full rounded-lg border border-[#DCE3E0] bg-white pl-9 pr-3 text-sm text-[#14211E] placeholder:text-[#84948E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
          />
        </label>
      </div>

      {/* Question List */}
      <div className="mt-5 divide-y divide-[#E6ECE9] rounded-2xl border border-[#DCE3E0] bg-white">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5A6A65]">
            Không tìm thấy câu hỏi phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          filtered.map((q) => {
            const prog = progressById[q.id];
            const isMastered = Boolean(prog?.mastered);
            const topic = getTopicById(q.topicId);
            return (
              <div key={q.id} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A6A65]">
                      <span className="font-semibold text-[#14211E]">
                        {topic.shortTitle} · Câu {q.number}
                      </span>
                      {prog && prog.wrong > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[#DC2626] tabular-nums">
                            Sai {prog.wrong} lần
                          </span>
                        </>
                      )}
                      {isMastered && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[#0F766E]">Đã thuộc</span>
                        </>
                      )}
                    </div>

                    <p className="mt-1.5 text-sm font-semibold leading-relaxed text-[#14211E] sm:text-[15px]">
                      {q.prompt}
                    </p>

                    <div className="mt-2 space-y-1 text-sm text-[#0B4F49]">
                      {q.correctIndices.map((idx) => (
                        <p key={idx} className="font-medium">
                          <span className="mr-1.5 font-mono text-xs text-[#0F766E]">
                            {LETTERS[idx]}.
                          </span>
                          {q.options[idx]}
                        </p>
                      ))}
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-[#4B5B56]">
                      <span className="font-semibold text-[#14211E]">Mẹo nhớ:</span> {q.tip}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleMastered(q.id, !isMastered)}
                    className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isMastered
                        ? 'border-[#B9E2DC] bg-[#E8F5F3] text-[#0B4F49] hover:bg-[#D8EFEA]'
                        : 'border-[#DCE3E0] bg-white text-[#4B5B56] hover:bg-[#F4F6F5] hover:text-[#14211E]'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {isMastered ? 'Đã thuộc' : 'Đánh dấu thuộc'}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
