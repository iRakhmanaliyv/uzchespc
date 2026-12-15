import React, { useMemo, useState } from 'react';
import { Chess, Color, PieceSymbol, Square } from 'chess.js';
import { BoardTheme } from '../types/chess';
import { ChessPiece } from './ChessPiece';

interface ChessBoardProps {
  fen: string;
  orientation?: Color;
  interactive?: boolean;
  onMove?: (from: Square, to: Square, promotion?: PieceSymbol) => boolean | void;
  lastMove?: { from: string; to: string } | null;
  highlightSquares?: string[];
  boardTheme?: BoardTheme;
  sizeClass?: string;
  showCoordinates?: boolean;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const THEME_COLORS: Record<BoardTheme, { light: string; dark: string; lastMove: string; coordLight: string; coordDark: string }> = {
  uzchess: {
    light: '#EEF3F8',
    dark: '#5B87B3',
    lastMove: '#B9CA5B',
    coordLight: '#496E93',
    coordDark: '#EEF3F8',
  },
  wood: {
    light: '#F0D9B5',
    dark: '#B58863',
    lastMove: '#CDD26A',
    coordLight: '#8E6443',
    coordDark: '#F0D9B5',
  },
  emerald: {
    light: '#EEEED2',
    dark: '#5A8F58',
    lastMove: '#BACB44',
    coordLight: '#4A7848',
    coordDark: '#EEEED2',
  },
};

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  orientation = 'w',
  interactive = true,
  onMove,
  lastMove,
  highlightSquares = [],
  boardTheme = 'uzchess',
  sizeClass = 'w-full max-w-[540px]',
  showCoordinates = true,
}) => {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square; color: Color } | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const legalTargets = useMemo(() => {
    if (!selectedSquare || !interactive) return new Map<Square, boolean>();
    const moves = chess.moves({ square: selectedSquare, verbose: true });
    const map = new Map<Square, boolean>();
    for (const m of moves) {
      map.set(m.to as Square, !!m.captured);
    }
    return map;
  }, [chess, selectedSquare, interactive]);

  const kingInCheckSquare = useMemo(() => {
    if (!chess.inCheck()) return null;
    const turn = chess.turn();
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (piece && piece.type === 'k' && piece.color === turn) {
          return `${FILES[c]}${RANKS[r]}` as Square;
        }
      }
    }
    return null;
  }, [chess]);

  const displayRanks = orientation === 'w' ? RANKS : [...RANKS].reverse();
  const displayFiles = orientation === 'w' ? FILES : [...FILES].reverse();
  const palette = THEME_COLORS[boardTheme];

  const attemptMove = (from: Square, to: Square) => {
    const piece = chess.get(from);
    if (!piece) return;

    const moves = chess.moves({ square: from, verbose: true });
    const matching = moves.filter((m) => m.to === to);
    if (matching.length === 0) return;

    const isPromotion = matching.some((m) => !!m.promotion);
    if (isPromotion) {
      setPendingPromotion({ from, to, color: piece.color });
      setSelectedSquare(null);
      return;
    }

    setSelectedSquare(null);
    onMove?.(from, to);
  };

  const handleSquareClick = (sq: Square) => {
    if (!interactive) return;

    if (selectedSquare && legalTargets.has(sq)) {
      attemptMove(selectedSquare, sq);
      return;
    }

    const piece = chess.get(sq);
    if (piece && piece.color === chess.turn()) {
      setSelectedSquare(selectedSquare === sq ? null : sq);
    } else {
      setSelectedSquare(null);
    }
  };

  const handleDragStart = (e: React.DragEvent, sq: Square) => {
    if (!interactive) return;
    const piece = chess.get(sq);
    if (!piece || piece.color !== chess.turn()) {
      e.preventDefault();
      return;
    }
    setSelectedSquare(sq);
    e.dataTransfer.setData('text/plain', sq);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDrop = (e: React.DragEvent, targetSq: Square) => {
    e.preventDefault();
    if (!interactive) return;
    const fromSq = e.dataTransfer.getData('text/plain') as Square;
    if (fromSq && fromSq !== targetSq) {
      attemptMove(fromSq, targetSq);
    }
  };

  const boardMatrix = chess.board();

  return (
    <div className={`relative select-none ${sizeClass}`}>
      <div className="aspect-square w-full overflow-hidden rounded-xl border border-slate-300/80 dark:border-slate-700 shadow-sm">
        <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
          {displayRanks.map((rankLabel, visualRowIdx) =>
            displayFiles.map((fileLabel, visualColIdx) => {
              const sq = `${fileLabel}${rankLabel}` as Square;
              const boardRowIdx = RANKS.indexOf(rankLabel);
              const boardColIdx = FILES.indexOf(fileLabel);
              const piece = boardMatrix[boardRowIdx][boardColIdx];
              const isLight = (boardRowIdx + boardColIdx) % 2 === 0;
              const isSelected = selectedSquare === sq;
              const isLastMove = lastMove?.from === sq || lastMove?.to === sq;
              const isHighlighted = highlightSquares.includes(sq);
              const isCheck = kingInCheckSquare === sq;
              const isLegalTarget = legalTargets.has(sq);
              const isCaptureTarget = legalTargets.get(sq) === true;

              let bg = isLight ? palette.light : palette.dark;
              if (isLastMove) {
                bg = palette.lastMove;
              } else if (isSelected) {
                bg = '#F6F669';
              } else if (isHighlighted) {
                bg = '#93C5FD';
              }

              return (
                <button
                  key={sq}
                  type="button"
                  onClick={() => handleSquareClick(sq)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleDrop(e, sq)}
                  aria-label={`Katak ${sq}${piece ? ` (${piece.type})` : ''}`}
                  style={{ backgroundColor: bg }}
                  className="relative flex items-center justify-center w-full h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#146EE6] transition-colors duration-75 cursor-pointer"
                >
                  {isCheck && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(220,38,38,0.85) 0%, rgba(220,38,38,0.35) 55%, rgba(220,38,38,0) 75%)',
                      }}
                    />
                  )}

                  {showCoordinates && visualColIdx === 0 && (
                    <span
                      style={{ color: isLight ? palette.coordLight : palette.coordDark }}
                      className="absolute top-0.5 left-1 text-[10px] font-bold leading-none pointer-events-none"
                    >
                      {rankLabel}
                    </span>
                  )}

                  {showCoordinates && visualRowIdx === 7 && (
                    <span
                      style={{ color: isLight ? palette.coordLight : palette.coordDark }}
                      className="absolute bottom-0.5 right-1 text-[10px] font-bold leading-none pointer-events-none"
                    >
                      {fileLabel}
                    </span>
                  )}

                  {piece && (
                    <div
                      draggable={interactive && piece.color === chess.turn()}
                      onDragStart={(e) => handleDragStart(e, sq)}
                      className="w-[84%] h-[84%] z-10 transition-transform duration-100 active:scale-95"
                    >
                      <ChessPiece type={piece.type} color={piece.color} />
                    </div>
                  )}

                  {isLegalTarget && !isCaptureTarget && (
                    <span className="absolute w-[28%] h-[28%] rounded-full bg-slate-900/25 pointer-events-none z-20" />
                  )}

                  {isLegalTarget && isCaptureTarget && (
                    <span className="absolute inset-[6%] rounded-full border-[4px] border-slate-900/30 pointer-events-none z-20" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Promotion Modal */}
      {pendingPromotion && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/45 rounded-xl backdrop-blur-[1px]">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-xl">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-3 text-center">
              Donani tanlang
            </p>
            <div className="flex items-center gap-2">
              {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    onMove?.(pendingPromotion.from, pendingPromotion.to, p);
                    setPendingPromotion(null);
                  }}
                  className="w-14 h-14 p-2 rounded-lg bg-slate-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600 transition-colors cursor-pointer"
                >
                  <ChessPiece type={p} color={pendingPromotion.color} />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
