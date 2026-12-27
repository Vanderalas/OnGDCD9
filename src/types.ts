export type TopicId = 'all' | 'cong-dong' | 'khach-quan' | 'hoa-binh';

export type SpecificTopicId = Exclude<TopicId, 'all'>;

export type AppView = 'home' | 'quiz' | 'sprint' | 'flashcard' | 'match' | 'review';

export interface TopicInfo {
  id: SpecificTopicId;
  shortTitle: string;
  title: string;
  description: string;
  questionCount: number;
  pageLabel: string;
}

export interface Question {
  id: string;
  topicId: SpecificTopicId;
  number: number;
  prompt: string;
  options: [string, string, string, string];
  /**
   * 0-indexed correct option(s). Almost all questions have 1 answer;
   * Câu 11 (Chủ đề Khách quan và công bằng) has teacher note "C và B" so it has [1, 2].
   */
  correctIndices: number[];
  /** Concise mnemonic tip displayed right after answering or on flashcard back. */
  tip: string;
  /** Short cue card text for the Matching Pairs game. */
  matchLeft: string;
  /** Short answer card text for the Matching Pairs game. */
  matchRight: string;
  /** Optional note shown if the scanned sheet had a handwritten correction. */
  sheetNote?: string;
}

export interface QuestionProgress {
  attempts: number;
  correct: number;
  wrong: number;
  streak: number;
  mastered: boolean;
  lastAnsweredAt: number;
}

export interface UserStats {
  progressById: Record<string, QuestionProgress>;
  bestSprintScore: Record<TopicId, number>;
  bestMatchTimeSec: Record<TopicId, number | null>;
  bestCombo: number;
  totalSessions: number;
  soundEnabled: boolean;
}

export const LETTERS = ['A', 'B', 'C', 'D'] as const;
