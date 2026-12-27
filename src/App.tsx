import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Layers,
  Puzzle,
  RotateCcw,
  Zap,
} from 'lucide-react';
import { FlashcardMode } from './components/FlashcardMode';
import { MatchMode } from './components/MatchMode';
import { QuizMode } from './components/QuizMode';
import { ReviewBank } from './components/ReviewBank';
import { SprintMode } from './components/SprintMode';
import { QUESTIONS, TOPICS, getQuestionsByTopic, getTopicById } from './data/questions';
import type { AppView, Question, TopicId, UserStats } from './types';
import { playClick } from './utils/sound';
import {
  createEmptyStats,
  loadStats,
  recordMatchBestTime,
  recordQuestionAnswer,
  recordSprintHighScore,
  saveStats,
  setQuestionMastered,
} from './utils/storage';

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [selectedTopic, setSelectedTopic] = useState<TopicId>('all');
  const [stats, setStats] = useState<UserStats>(() => loadStats());
  const [customQuiz, setCustomQuiz] = useState<{ questions: Question[]; label: string } | null>(
    null,
  );
  const [sessionKey, setSessionKey] = useState(0);

  useEffect(() => {
    saveStats(stats);
  }, [stats]);

  const activeTopicLabel = useMemo(() => {
    if (selectedTopic === 'all') return 'Tất cả 3 chủ đề (60 câu)';
    const t = getTopicById(selectedTopic);
    return `${t.title} (${t.questionCount} câu)`;
  }, [selectedTopic]);

  const activeQuestions = useMemo(
    () => getQuestionsByTopic(selectedTopic),
    [selectedTopic],
  );

  const masteredCount = useMemo(
    () => QUESTIONS.filter((q) => stats.progressById[q.id]?.mastered).length,
    [stats.progressById],
  );

  const wrongQuestions = useMemo(
    () =>
      QUESTIONS.filter((q) => {
        const p = stats.progressById[q.id];
        return p && p.wrong > 0 && !p.mastered;
      }),
    [stats.progressById],
  );

  const masteryPct = Math.round((masteredCount / QUESTIONS.length) * 100);

  const handleToggleSound = useCallback(() => {
    setStats((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  const handleAnswer = useCallback(
    (questionId: string, isCorrect: boolean, combo: number) => {
      setStats((prev) => recordQuestionAnswer(prev, questionId, isCorrect, combo));
    },
    [],
  );

  const handleMarkMastered = useCallback((questionId: string, mastered: boolean) => {
    setStats((prev) => setQuestionMastered(prev, questionId, mastered));
  }, []);

  const handleSprintFinish = useCallback((topicId: TopicId, score: number) => {
    setStats((prev) => ({
      ...recordSprintHighScore(prev, topicId, score),
      totalSessions: prev.totalSessions + 1,
    }));
  }, []);

  const handleMatchFinish = useCallback((topicId: TopicId, seconds: number) => {
    setStats((prev) => ({
      ...recordMatchBestTime(prev, topicId, seconds),
      totalSessions: prev.totalSessions + 1,
    }));
  }, []);

  const handleQuizComplete = useCallback(() => {
    setStats((prev) => ({ ...prev, totalSessions: prev.totalSessions + 1 }));
  }, []);

  const handleResetAll = useCallback(() => {
    setStats(createEmptyStats());
  }, []);

  const launchMode = (nextView: AppView, topicOverride?: TopicId) => {
    playClick(stats.soundEnabled);
    if (topicOverride) {
      setSelectedTopic(topicOverride);
    }
    setCustomQuiz(null);
    setSessionKey((k) => k + 1);
    setView(nextView);
  };

  const launchCustomQuiz = (subset: Question[], label: string) => {
    playClick(stats.soundEnabled);
    setCustomQuiz({ questions: subset, label });
    setSessionKey((k) => k + 1);
    setView('quiz');
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Clean 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-20 border-b border-[#DCE3E0] bg-[#F4F6F5]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => launchMode('home')}
            className="text-lg font-extrabold tracking-tight text-[#14211E] whitespace-nowrap shrink-0"
          >
            Ôn Nhanh GDCD
          </button>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[#4B5B56] md:flex">
            <button
              type="button"
              onClick={() => launchMode('home')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#14211E] ${
                view === 'home' ? 'text-[#0F766E] underline underline-offset-8' : ''
              }`}
            >
              Trang chủ
            </button>
            <button
              type="button"
              onClick={() => launchMode('quiz')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#14211E] ${
                view === 'quiz' ? 'text-[#0F766E] underline underline-offset-8' : ''
              }`}
            >
              Chơi nhanh
            </button>
            <button
              type="button"
              onClick={() => launchMode('flashcard')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#14211E] ${
                view === 'flashcard' ? 'text-[#0F766E] underline underline-offset-8' : ''
              }`}
            >
              Flashcard
            </button>
            <button
              type="button"
              onClick={() => launchMode('review')}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#14211E] ${
                view === 'review' ? 'text-[#0F766E] underline underline-offset-8' : ''
              }`}
            >
              Sổ tay
            </button>
          </nav>

          <button
            type="button"
            onClick={() => launchMode('quiz')}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-xl border-b-[3px] border-[#0A534D] bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white transition-transform hover:bg-[#0D655E] active:translate-y-0.5 active:border-b-2 whitespace-nowrap"
          >
            Chơi ngay
          </button>
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="flex-1">
        {view === 'home' && (
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
            {/* Hero Split: Left value prop & CTA, Right mastery desk card */}
            <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
              <div className="flex flex-col justify-center lg:col-span-7">
                <p className="text-sm font-semibold text-[#0F766E]">
                  GDCD 9 · 3 chủ đề · 60 câu trắc nghiệm
                </p>
                <h1 className="mt-3 text-balance text-3xl font-extrabold leading-tight tracking-tight text-[#14211E] sm:text-5xl">
                  Học thuộc cả đề chỉ trong vài ván chơi ngắn
                </h1>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-[#4B5B56]">
                  Trộn vị trí đáp án để nhớ đúng nghĩa thay vì học vẹt A/B/C/D. Câu nào sai sẽ tự
                  quay lại ngay sau 2 câu kèm mẹo ghi nhớ siêu gọn.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => launchMode('quiz')}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-b-4 border-[#0A534D] bg-[#0F766E] px-6 py-3 text-base font-semibold text-white transition-transform hover:bg-[#0D655E] active:translate-y-0.5 active:border-b-2 whitespace-nowrap"
                  >
                    Bắt đầu chơi
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  {wrongQuestions.length > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        launchCustomQuiz(wrongQuestions, `Ôn ${wrongQuestions.length} câu hay sai`)
                      }
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#EAB5B5] border-b-[3px] bg-white px-5 py-3 text-sm font-semibold text-[#B91C1C] transition-colors hover:bg-[#FEF4F4] whitespace-nowrap"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Ôn lại {wrongQuestions.length} câu sai
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => launchMode('review')}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#CFD9D5] border-b-[3px] bg-white px-5 py-3 text-sm font-semibold text-[#14211E] transition-colors hover:bg-[#F4F6F5] whitespace-nowrap"
                    >
                      <BookOpen className="h-4 w-4 text-[#0F766E]" />
                      Xem sổ tay 60 câu
                    </button>
                  )}
                </div>
              </div>

              {/* Right Mastery Summary Card */}
              <div className="flex flex-col justify-between rounded-2xl border border-[#DCE3E0] bg-white p-6 shadow-sm sm:p-7 lg:col-span-5">
                <div>
                  <div className="flex items-center justify-between text-xs text-[#5A6A65]">
                    <span className="font-semibold text-[#14211E]">Tiến độ thuộc bài</span>
                    <span className="font-mono tabular-nums">{masteryPct}%</span>
                  </div>
                  <p className="mt-2 font-mono text-4xl font-bold text-[#14211E] tabular-nums">
                    {masteredCount}
                    <span className="text-xl font-medium text-[#7A8A85]">/{QUESTIONS.length}</span>
                  </p>
                  <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#E6ECE9]">
                    <div
                      className="h-full origin-left rounded-full bg-[#0F766E] transition-transform duration-300"
                      style={{ transform: `scaleX(${masteredCount / QUESTIONS.length})` }}
                    />
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-3 gap-4 border-t border-[#E6ECE9] pt-5 tabular-nums">
                  <div>
                    <p className="text-xs text-[#5A6A65]">Chuỗi cao nhất</p>
                    <p className="mt-1 font-mono text-lg font-semibold text-[#B45309]">
                      {stats.bestCombo}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5A6A65]">Kỷ lục 60s</p>
                    <p className="mt-1 font-mono text-lg font-semibold text-[#0F766E]">
                      {stats.bestSprintScore.all}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5A6A65]">Cần ôn lại</p>
                    <p className="mt-1 font-mono text-lg font-semibold text-[#DC2626]">
                      {wrongQuestions.length}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Topic Selector Bar */}
            <section className="mt-12">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-[#14211E]">
                    1. Chọn chủ đề muốn học
                  </h2>
                  <p className="mt-1 text-sm text-[#5A6A65]">
                    Đang chọn: <strong className="text-[#14211E]">{activeTopicLabel}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playClick(stats.soundEnabled);
                    setSelectedTopic('all');
                  }}
                  className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                    selectedTopic === 'all'
                      ? 'bg-[#14211E] text-white'
                      : 'border border-[#DCE3E0] bg-white text-[#4B5B56] hover:text-[#14211E]'
                  }`}
                >
                  Cả 3 chủ đề (60 câu)
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                {TOPICS.map((topic) => {
                  const isSelected = selectedTopic === topic.id;
                  const topicQs = getQuestionsByTopic(topic.id);
                  const done = topicQs.filter((q) => stats.progressById[q.id]?.mastered).length;
                  const pct = Math.round((done / topicQs.length) * 100);
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => {
                        playClick(stats.soundEnabled);
                        setSelectedTopic(topic.id);
                      }}
                      className={`flex flex-col justify-between rounded-2xl border p-5 text-left transition-colors ${
                        isSelected
                          ? 'border-[#0F766E] border-b-4 bg-[#F1F9F7]'
                          : 'border-[#DCE3E0] border-b-[3px] bg-white hover:border-[#0F766E]/50'
                      }`}
                    >
                      <div>
                        <p className="text-xs text-[#5A6A65] tabular-nums">
                          {topic.pageLabel} · {topic.questionCount} câu
                        </p>
                        <h3 className="mt-1.5 text-lg font-bold text-[#14211E]">{topic.title}</h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#4B5B56]">
                          {topic.description}
                        </p>
                      </div>

                      <div className="mt-5">
                        <div className="flex items-center justify-between text-xs text-[#5A6A65] tabular-nums">
                          <span>Đã thuộc</span>
                          <span className="font-mono font-semibold text-[#14211E]">
                            {done}/{topicQs.length}
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#DCE4E0]">
                          <div
                            className="h-full origin-left rounded-full bg-[#0F766E]"
                            style={{ transform: `scaleX(${pct / 100})` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 4 Game Mode Selector */}
            <section className="mt-12">
              <h2 className="text-xl font-bold tracking-tight text-[#14211E]">
                2. Chọn kiểu chơi
              </h2>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <button
                  type="button"
                  onClick={() => launchMode('quiz')}
                  className="group flex flex-col justify-between rounded-2xl border border-[#DCE3E0] border-b-4 bg-white p-5 text-left transition-colors hover:border-[#0F766E]"
                >
                  <div>
                    <Zap className="h-6 w-6 text-[#0F766E]" />
                    <h3 className="mt-3 text-base font-bold text-[#14211E]">Luyện lặp lại</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#4B5B56]">
                      Trộn đáp án, gợi ý 50/50 và tự lặp lại câu sai cho đến khi thuộc hẳn.
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-[#0F766E]">
                    Chơi ngay <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => launchMode('sprint')}
                  className="group flex flex-col justify-between rounded-2xl border border-[#DCE3E0] border-b-4 bg-white p-5 text-left transition-colors hover:border-[#D97706]"
                >
                  <div>
                    <Clock className="h-6 w-6 text-[#D97706]" />
                    <h3 className="mt-3 text-base font-bold text-[#14211E]">Tốc độ 60 giây</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#4B5B56]">
                      Đúng cộng 2 giây, sai trừ 3 giây. Luyện phản xạ nhìn câu bắt ngay ý đúng.
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-[#B45309] tabular-nums">
                    Kỷ lục: {stats.bestSprintScore[selectedTopic]} điểm
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => launchMode('flashcard')}
                  className="group flex flex-col justify-between rounded-2xl border border-[#DCE3E0] border-b-4 bg-white p-5 text-left transition-colors hover:border-[#0F766E]"
                >
                  <div>
                    <Layers className="h-6 w-6 text-[#0F766E]" />
                    <h3 className="mt-3 text-base font-bold text-[#14211E]">Lật thẻ Flashcard</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#4B5B56]">
                      Tự nhẩm rồi lật mặt sau xem đáp án kèm mẹo nhớ nhanh. Đánh dấu đã thuộc.
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-[#0F766E]">
                    Mở bộ thẻ <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => launchMode('match')}
                  className="group flex flex-col justify-between rounded-2xl border border-[#DCE3E0] border-b-4 bg-white p-5 text-left transition-colors hover:border-[#0F766E]"
                >
                  <div>
                    <Puzzle className="h-6 w-6 text-[#0F766E]" />
                    <h3 className="mt-3 text-base font-bold text-[#14211E]">Ghép cặp từ khóa</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#4B5B56]">
                      Nối 6 ý hỏi ngắn với 6 từ khóa chuẩn xác để nhớ bản chất thật nhanh.
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-[#0F766E] tabular-nums">
                    {stats.bestMatchTimeSec[selectedTopic] !== null
                      ? `Nhanh nhất: ${stats.bestMatchTimeSec[selectedTopic]}s`
                      : 'Chưa có kỷ lục'}
                  </span>
                </button>
              </div>
            </section>
          </div>
        )}

        {view === 'quiz' && (
          <QuizMode
            key={`quiz-${sessionKey}`}
            questions={customQuiz ? customQuiz.questions : activeQuestions}
            sessionLabel={customQuiz ? customQuiz.label : activeTopicLabel}
            soundEnabled={stats.soundEnabled}
            onToggleSound={handleToggleSound}
            onAnswer={handleAnswer}
            onSessionComplete={handleQuizComplete}
            onExit={() => launchMode('home')}
          />
        )}

        {view === 'sprint' && (
          <SprintMode
            key={`sprint-${sessionKey}`}
            questions={activeQuestions}
            topicId={selectedTopic}
            topicLabel={activeTopicLabel}
            bestScore={stats.bestSprintScore[selectedTopic]}
            soundEnabled={stats.soundEnabled}
            onToggleSound={handleToggleSound}
            onAnswer={handleAnswer}
            onFinishScore={handleSprintFinish}
            onExit={() => launchMode('home')}
          />
        )}

        {view === 'flashcard' && (
          <FlashcardMode
            key={`flash-${sessionKey}`}
            questions={activeQuestions}
            topicLabel={activeTopicLabel}
            progressById={stats.progressById}
            soundEnabled={stats.soundEnabled}
            onMarkMastered={handleMarkMastered}
            onExit={() => launchMode('home')}
          />
        )}

        {view === 'match' && (
          <MatchMode
            key={`match-${sessionKey}`}
            questions={activeQuestions}
            topicId={selectedTopic}
            topicLabel={activeTopicLabel}
            bestTimeSec={stats.bestMatchTimeSec[selectedTopic]}
            soundEnabled={stats.soundEnabled}
            onToggleSound={handleToggleSound}
            onFinishTime={handleMatchFinish}
            onExit={() => launchMode('home')}
          />
        )}

        {view === 'review' && (
          <ReviewBank
            progressById={stats.progressById}
            onPracticeQuestions={launchCustomQuiz}
            onToggleMastered={handleMarkMastered}
            onResetAll={handleResetAll}
          />
        )}
      </main>

      {/* Quiet Mobile Bottom Navigation Bar */}
      <nav className="sticky bottom-0 z-20 flex items-center justify-around border-t border-[#DCE3E0] bg-white/95 py-2 backdrop-blur-sm md:hidden">
        {(
          [
            ['home', 'Trang chủ'],
            ['quiz', 'Chơi'],
            ['flashcard', 'Thẻ'],
            ['review', 'Sổ tay'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => launchMode(id)}
            className={`min-h-[40px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
              view === id ? 'text-[#0F766E]' : 'text-[#5A6A65]'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* Quiet Footer */}
      <footer className="hidden border-t border-[#E6ECE9] py-5 text-center text-xs text-[#6B7A75] md:block">
        60 câu trắc nghiệm GDCD 9 được trích đầy đủ từ đề ôn tập · Tiến độ lưu tự động trên thiết bị
      </footer>
    </div>
  );
}
