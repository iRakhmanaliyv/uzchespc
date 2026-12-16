import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, Color, PieceSymbol, Square } from 'chess.js';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Lightbulb,
  RotateCcw,
  Star,
  XCircle,
} from 'lucide-react';
import { PUZZLES } from '../data/uzchessData';
import { BoardTheme, PuzzleDifficulty } from '../types/chess';
import { sound } from '../utils/sound';
import { ChessBoard } from './ChessBoard';

interface PuzzlesViewProps {
  boardTheme: BoardTheme;
  puzzleRating: number;
  puzzlesSolved: number;
  onPuzzleSolved: (puzzleId: string, ratingGain: number) => void;
}

const DIFFICULTIES: ('Barchasi' | PuzzleDifficulty)[] = [
  'Barchasi',
  'Oson',
  "O'rta",
  'Qiyin',
  'Master',
];

export const PuzzlesView: React.FC<PuzzlesViewProps> = ({
  boardTheme,
  puzzleRating,
  puzzlesSolved,
  onPuzzleSolved,
}) => {
  const [difficultyFilter, setDifficultyFilter] = useState<'Barchasi' | PuzzleDifficulty>('Barchasi');
  const [puzzleIndex, setPuzzleIndex] = useState<number>(0);

  const filteredPuzzles = useMemo(() => {
    if (difficultyFilter === 'Barchasi') return PUZZLES;
    return PUZZLES.filter((p) => p.difficulty === difficultyFilter);
  }, [difficultyFilter]);

  const currentPuzzle = filteredPuzzles[puzzleIndex % filteredPuzzles.length] || PUZZLES[0];

  const [fen, setFen] = useState<string>(currentPuzzle.fen);
  const [moveStep, setMoveStep] = useState<number>(0);
  const [status, setStatus] = useState<'playing' | 'solved' | 'wrong'>('playing');
  const [isWaitingReply, setIsWaitingReply] = useState<boolean>(false);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const replyTimerRef = useRef<number | null>(null);

  const puzzleSideToMove: Color = useMemo(() => {
    try {
      return new Chess(currentPuzzle.fen).turn();
    } catch {
      return 'w';
    }
  }, [currentPuzzle.fen]);

  const clearReplyTimer = () => {
    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
  };

  useEffect(() => clearReplyTimer, []);

  const loadPuzzle = (idx: number) => {
    clearReplyTimer();
    const p = filteredPuzzles[idx % filteredPuzzles.length] || PUZZLES[0];
    setFen(p.fen);
    setMoveStep(0);
    setStatus('playing');
    setIsWaitingReply(false);
    setShowHint(false);
    setLastMove(null);
    setElapsedSec(0);
  };

  useEffect(() => {
    clearReplyTimer();
    setPuzzleIndex(0);
    const p = filteredPuzzles[0] || PUZZLES[0];
    setFen(p.fen);
    setMoveStep(0);
    setStatus('playing');
    setIsWaitingReply(false);
    setShowHint(false);
    setLastMove(null);
    setElapsedSec(0);
  }, [difficultyFilter, filteredPuzzles]);

  // Puzzle timer
  useEffect(() => {
    if (status === 'solved') return;
    const t = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, [status, currentPuzzle.id]);

  const handleMove = (from: Square, to: Square, promotion?: PieceSymbol) => {
    if (status === 'solved' || isWaitingReply) return false;

    const chess = new Chess(fen);
    const expectedUci = currentPuzzle.moves[moveStep];
    if (!expectedUci) return false;

    try {
      const attempt = chess.move({ from, to, promotion: promotion || 'q' });
      if (!attempt) return false;

      const playedUci = `${attempt.from}${attempt.to}${attempt.promotion || ''}`;
      if (playedUci !== expectedUci && `${attempt.from}${attempt.to}` !== expectedUci) {
        sound.error();
        setStatus('wrong');
        return false;
      }

      // Correct move
      const nextStep = moveStep + 1;
      setFen(chess.fen());
      setLastMove({ from: attempt.from, to: attempt.to });

      if (nextStep >= currentPuzzle.moves.length) {
        sound.success();
        setStatus('solved');
        onPuzzleSolved(currentPuzzle.id, 14);
        return true;
      }

      sound.move();
      // Opponent automatic response
      const replyUci = currentPuzzle.moves[nextStep];
      clearReplyTimer();
      setIsWaitingReply(true);
      replyTimerRef.current = window.setTimeout(() => {
        replyTimerRef.current = null;
        const nextChess = new Chess(chess.fen());
        const reply = nextChess.move({
          from: replyUci.slice(0, 2) as Square,
          to: replyUci.slice(2, 4) as Square,
          promotion: replyUci[4] as PieceSymbol | undefined,
        });
        setIsWaitingReply(false);
        if (reply) {
          sound.move();
          setFen(nextChess.fen());
          setLastMove({ from: reply.from, to: reply.to });
          setMoveStep(nextStep + 1);
          setStatus('playing');
        }
      }, 420);

      setMoveStep(nextStep);
      setStatus('playing');
      return true;
    } catch {
      return false;
    }
  };

  const handleNextPuzzle = () => {
    const nextIdx = (puzzleIndex + 1) % filteredPuzzles.length;
    setPuzzleIndex(nextIdx);
    loadPuzzle(nextIdx);
  };

  const formattedTime = `${Math.floor(elapsedSec / 60)}:${String(elapsedSec % 60).padStart(2, '0')}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Aqlni charxlaydigan shaxmat boshqotirmalari
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Turli darajadagi taktik vaziyatlarga eng kuchli yechimni toping
          </p>
        </div>

        {/* Difficulty segmented control */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          {DIFFICULTIES.map((diff) => (
            <button
              key={diff}
              type="button"
              onClick={() => setDifficultyFilter(diff)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                difficultyFilter === diff
                  ? 'bg-[#1976E8] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {diff}
            </button>
          ))}
        </div>
      </div>

      {/* Main 2-column Puzzle Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 flex flex-col items-center">
          <div className="w-full max-w-[540px] space-y-3">
            {/* Top Status Strip matching Screenshot 4 */}
            <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs text-sm">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {currentPuzzle.difficulty}
              </span>
              <span className="inline-flex items-center gap-1.5 font-bold font-mono-tabular text-slate-900 dark:text-white">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                {puzzleRating}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono-tabular text-slate-600 dark:text-slate-300">
                <Clock className="w-4 h-4 text-slate-400" />
                {formattedTime}
              </span>
            </div>

            <ChessBoard
              fen={fen}
              orientation={puzzleSideToMove}
              allowedColor={puzzleSideToMove}
              interactive={status !== 'solved' && !isWaitingReply}
              onMove={handleMove}
              lastMove={lastMove}
              highlightSquares={
                showHint
                  ? [
                      currentPuzzle.moves[moveStep]?.slice(0, 2) || '',
                      currentPuzzle.moves[moveStep]?.slice(2, 4) || '',
                    ].filter(Boolean)
                  : []
              }
              boardTheme={boardTheme}
              sizeClass="w-full"
            />
          </div>
        </div>

        {/* Right Info & Controls Panel */}
        <div className="xl:col-span-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs p-6 space-y-5">
          <div className="space-y-1.5 border-b border-slate-100 dark:border-slate-800 pb-4">
            <p className="text-xs font-semibold text-[#1976E8]">
              {currentPuzzle.theme} · Daraja {currentPuzzle.rating}
            </p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {currentPuzzle.title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {puzzleSideToMove === 'w' ? 'Oqlar' : 'Qoralar'} yuradi va ustunlikka erishadi.
            </p>
          </div>

          {/* Result Banners matching Screenshot 4 ("Boshqotirma bajarildi") */}
          {status === 'solved' && (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <p className="text-sm font-bold text-emerald-800 dark:text-emerald-200">
                  Boshqotirma bajarildi
                </p>
                <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-0.5 font-mono-tabular">
                  +14 reyting · Jami yechilgan: {puzzlesSolved} ta
                </p>
              </div>
            </div>
          )}

          {status === 'wrong' && (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800">
              <XCircle className="w-5 h-5 text-red-600 shrink-0" />
              <div>
                <p className="text-sm font-bold text-red-800 dark:text-red-200">
                  Notoʻgʻri yurish
                </p>
                <p className="text-xs text-red-700 dark:text-red-300 mt-0.5">
                  Boshqa kuchliroq davomni qidirib koʻring yoki yordamdan foydalaning.
                </p>
              </div>
            </div>
          )}

          {showHint && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              <strong className="block mb-1">Maslahat:</strong>
              {currentPuzzle.hint}
            </div>
          )}

          {/* Action Buttons matching Screenshot 4 bottom bar */}
          <div className="grid grid-cols-3 gap-3 pt-2">
            <button
              type="button"
              onClick={() => loadPuzzle(puzzleIndex)}
              className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition-all active:scale-[0.98] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Boshidan</span>
            </button>

            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition-all active:scale-[0.98] cursor-pointer"
            >
              <Lightbulb className="w-4 h-4 text-amber-500" />
              <span>Yordam</span>
            </button>

            <button
              type="button"
              onClick={handleNextPuzzle}
              className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-[#1976E8] hover:bg-[#1460C2] text-white text-xs font-bold transition-all active:scale-[0.98] cursor-pointer"
            >
              <span>Keyingisi</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
              Barcha boshqotirmalar ({filteredPuzzles.length} ta)
            </p>
            <div className="grid grid-cols-6 gap-2">
              {filteredPuzzles.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPuzzleIndex(i);
                    loadPuzzle(i);
                  }}
                  className={`py-2 rounded-lg text-xs font-mono-tabular font-bold border transition-all cursor-pointer ${
                    i === puzzleIndex % filteredPuzzles.length
                      ? 'bg-[#12243F] text-white border-[#12243F]'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#1976E8]'
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
