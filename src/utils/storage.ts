import type { QuestionProgress, TopicId, UserStats } from '../types';

const STORAGE_KEY = 'on-nhanh-gdcd-stats-v1';

export function createEmptyStats(): UserStats {
  return {
    progressById: {},
    bestSprintScore: {
      all: 0,
      'cong-dong': 0,
      'khach-quan': 0,
      'hoa-binh': 0,
    },
    bestMatchTimeSec: {
      all: null,
      'cong-dong': null,
      'khach-quan': null,
      'hoa-binh': null,
    },
    bestCombo: 0,
    totalSessions: 0,
    soundEnabled: true,
  };
}

export function loadStats(): UserStats {
  if (typeof window === 'undefined') return createEmptyStats();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyStats();
    const parsed = JSON.parse(raw) as Partial<UserStats>;
    const empty = createEmptyStats();
    return {
      progressById: parsed.progressById ?? {},
      bestSprintScore: { ...empty.bestSprintScore, ...(parsed.bestSprintScore ?? {}) },
      bestMatchTimeSec: { ...empty.bestMatchTimeSec, ...(parsed.bestMatchTimeSec ?? {}) },
      bestCombo: typeof parsed.bestCombo === 'number' ? parsed.bestCombo : 0,
      totalSessions: typeof parsed.totalSessions === 'number' ? parsed.totalSessions : 0,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
    };
  } catch {
    return createEmptyStats();
  }
}

export function saveStats(stats: UserStats): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordQuestionAnswer(
  stats: UserStats,
  questionId: string,
  isCorrect: boolean,
  currentCombo: number,
): UserStats {
  const prev: QuestionProgress = stats.progressById[questionId] ?? {
    attempts: 0,
    correct: 0,
    wrong: 0,
    streak: 0,
    mastered: false,
    lastAnsweredAt: 0,
  };

  const nextStreak = isCorrect ? prev.streak + 1 : 0;
  const nextProgress: QuestionProgress = {
    attempts: prev.attempts + 1,
    correct: prev.correct + (isCorrect ? 1 : 0),
    wrong: prev.wrong + (isCorrect ? 0 : 1),
    streak: nextStreak,
    // Mastered after 2 consecutive right answers (or manually flipped in flashcard)
    mastered: isCorrect ? prev.mastered || nextStreak >= 2 : false,
    lastAnsweredAt: Date.now(),
  };

  return {
    ...stats,
    bestCombo: Math.max(stats.bestCombo, currentCombo),
    progressById: {
      ...stats.progressById,
      [questionId]: nextProgress,
    },
  };
}

export function setQuestionMastered(
  stats: UserStats,
  questionId: string,
  mastered: boolean,
): UserStats {
  const prev: QuestionProgress = stats.progressById[questionId] ?? {
    attempts: 0,
    correct: 0,
    wrong: 0,
    streak: 0,
    mastered: false,
    lastAnsweredAt: 0,
  };

  return {
    ...stats,
    progressById: {
      ...stats.progressById,
      [questionId]: {
        ...prev,
        mastered,
        streak: mastered ? Math.max(prev.streak, 2) : 0,
        lastAnsweredAt: Date.now(),
      },
    },
  };
}

export function recordSprintHighScore(stats: UserStats, topic: TopicId, score: number): UserStats {
  if (score <= (stats.bestSprintScore[topic] ?? 0)) return stats;
  return {
    ...stats,
    bestSprintScore: {
      ...stats.bestSprintScore,
      [topic]: score,
    },
  };
}

export function recordMatchBestTime(stats: UserStats, topic: TopicId, seconds: number): UserStats {
  const prev = stats.bestMatchTimeSec[topic];
  if (prev !== null && seconds >= prev) return stats;
  return {
    ...stats,
    bestMatchTimeSec: {
      ...stats.bestMatchTimeSec,
      [topic]: seconds,
    },
  };
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
