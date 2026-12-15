export type AppTab =
  | 'home'
  | 'play'
  | 'bots'
  | 'puzzles'
  | 'clock'
  | 'courses'
  | 'mentors'
  | 'library';

export type BoardTheme = 'uzchess' | 'wood' | 'emerald';

export type PuzzleDifficulty = 'Oson' | "O'rta" | 'Qiyin' | 'Master';

export interface BotProfile {
  id: string;
  name: string;
  title: string;
  elo: number;
  category: 'masters' | 'club';
  description: string;
  style: string;
  countryCode: string;
  image?: string;
  initials: string;
  accentColor: string;
  depth: number;
  blunderChance: number;
}

export interface Mentor {
  id: string;
  name: string;
  title: string;
  experienceYears: number;
  elo: number;
  priceUzs: number;
  specialty: string;
  bio: string;
  languages: string[];
  image?: string;
  initials: string;
  accentColor: string;
  availableSlots: string[];
}

export interface MentorBooking {
  id: string;
  mentorId: string;
  mentorName: string;
  date: string;
  timeSlot: string;
  studentName: string;
  phone: string;
  createdAt: string;
}

export interface BookChapter {
  title: string;
  content: string[];
  fen?: string;
  caption?: string;
}

export interface ChessBook {
  id: string;
  title: string;
  author: string;
  category: string;
  isPremium: boolean;
  coverImage?: string;
  coverTheme: string;
  pagesCount: number;
  description: string;
  chapters: BookChapter[];
}

export interface ChessPuzzle {
  id: string;
  title: string;
  theme: string;
  difficulty: PuzzleDifficulty;
  rating: number;
  fen: string;
  /** UCI or SAN moves alternating player -> opponent -> player ... */
  moves: string[];
  hint: string;
}

export interface LessonStep {
  title: string;
  fen: string;
  explanation: string;
  highlightSquares?: string[];
  taskMoveSan?: string;
}

export interface VideoCourse {
  id: string;
  title: string;
  instructor: string;
  instructorTitle: string;
  totalLessons: number;
  durationLabel: string;
  thumbnail?: string;
  description: string;
  steps: LessonStep[];
}

export interface GameAnalysis {
  id: string;
  title: string;
  whitePlayer: string;
  whiteElo: number;
  blackPlayer: string;
  blackElo: number;
  event: string;
  result: string;
  pgnMoves: string[];
  comments: Record<number, string>;
  thumbnail?: string;
}

export interface NewsItem {
  id: string;
  title: string;
  date: string;
  category: string;
  summary: string;
  readTime: string;
}

export interface TimeControl {
  id: string;
  label: string;
  category: 'Bullet' | 'Blitz' | 'Rapid' | 'Klassik';
  baseSeconds: number;
  incrementSeconds: number;
}

export interface UserStats {
  playerName: string;
  username?: string;
  email?: string;
  elo: number;
  puzzleRating: number;
  puzzlesSolved: number;
  gamesPlayed: number;
  gamesWon: number;
  completedCourseSteps: string[];
}

export interface OnlinePlayerSummary {
  uid: string;
  name: string;
  elo: number;
  online: boolean;
}

export interface OnlineRoomState {
  code: string;
  timeControlLabel: string;
  baseSeconds: number;
  incrementSeconds: number;
  fen: string;
  pgn: string;
  turn: 'w' | 'b';
  inCheck: boolean;
  white: OnlinePlayerSummary | null;
  black: OnlinePlayerSummary | null;
  whiteMs: number;
  blackMs: number;
  status: 'waiting' | 'active' | 'finished';
  winner: 'w' | 'b' | 'draw' | 'none';
  resultReason: string;
  lastMove: { from: string; to: string } | null;
  moves: { ply: number; san: string; from: string; to: string; fen: string }[];
  drawOfferFrom: 'w' | 'b' | null;
  rematchCount: number;
  eloDelta: { white: number; black: number } | null;
}

