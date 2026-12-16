import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, Color, PieceSymbol, Square } from 'chess.js';
import { BoardTheme } from '../types/chess';
import { ChessPiece } from './ChessPiece';

interface ChessBoardProps {
  fen: string;
  orientation?: Color;
  interactive?: boolean;
  allowedColor?: Color;
  onMove?: (from: Square, to: Square, promotion?: PieceSymbol) => boolean | void;
  lastMove?: { from: string; to: string } | null;
  highlightSquares?: string[];
  boardTheme?: BoardTheme;
  sizeClass?: string;
  showCoordinates?: boolean;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const THEME_COLORS: Record<
  BoardTheme,
  { light: string; dark: string; lastMove: string; coordLight: string; coordDark: string }
> = {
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

interface ActiveDrag {
  from: Square;
  pieceType: PieceSymbol;
  pieceColor: Color;
  startX: number;
  startY: number;
  x: number;
  y: number;
  squareSize: number;
  moved: boolean;
  wasAlreadySelected: boolean;
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  orientation = 'w',
  interactive = true,
  allowedColor,
  onMove,
  lastMove,
  highlightSquares = [],
  boardTheme = 'uzchess',
  sizeClass = 'w-full max-w-[540px]',
  showCoordinates = true,
}) => {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
    color: Color;
  } | null>(null);
  const [dragState, setDragState] = useState<ActiveDrag | null>(null);
  const [hoverSquare, setHoverSquare] = useState<Square | null>(null);

  const gridRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<ActiveDrag | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const displayRanks = useMemo(
    () => (orientation === 'w' ? RANKS : [...RANKS].reverse()),
    [orientation]
  );
  const displayFiles = useMemo(
    () => (orientation === 'w' ? FILES : [...FILES].reverse()),
    [orientation]
  );

  // Clear transient selection, drag, and promotion whenever FEN or interactivity changes
  useEffect(() => {
    setSelectedSquare(null);
    setPendingPromotion(null);
    setDragState(null);
    setHoverSquare(null);
    dragRef.current = null;
  }, [fen, interactive]);

  const canPickSquare = useCallback(
    (sq: Square): boolean => {
      if (!interactive) return false;
      const piece = chess.get(sq);
      if (!piece) return false;
      if (piece.color !== chess.turn()) return false;
      if (allowedColor && piece.color !== allowedColor) return false;
      return true;
    },
    [interactive, chess, allowedColor]
  );

  const activeSourceSquare = dragState?.moved ? dragState.from : selectedSquare;

  const legalTargets = useMemo(() => {
    if (!activeSourceSquare || !interactive) return new Map<Square, boolean>();
    if (!canPickSquare(activeSourceSquare)) return new Map<Square, boolean>();
    const moves = chess.moves({ square: activeSourceSquare, verbose: true });
    const map = new Map<Square, boolean>();
    for (const m of moves) {
      map.set(m.to as Square, !!m.captured || m.isEnPassant());
    }
    return map;
  }, [chess, activeSourceSquare, interactive, canPickSquare]);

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

  const palette = THEME_COLORS[boardTheme];

  const getSquareFromCoords = useCallback(
    (clientX: number, clientY: number): Square | null => {
      const el = gridRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null;
      }
      const col = Math.min(7, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * 8)));
      const row = Math.min(7, Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * 8)));
      return `${displayFiles[col]}${displayRanks[row]}` as Square;
    },
    [displayFiles, displayRanks]
  );

  const attemptMove = useCallback(
    (from: Square, to: Square) => {
      if (!interactive) return;
      const piece = chess.get(from);
      if (!piece || piece.color !== chess.turn()) return;
      if (allowedColor && piece.color !== allowedColor) return;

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
    },
    [interactive, chess, allowedColor, onMove]
  );

  // Unified pointer move & pointer up listeners while dragging or clicking
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;

      const dist = Math.hypot(e.clientX - current.startX, e.clientY - current.startY);
      const moved = current.moved || dist > 5;
      const updated: ActiveDrag = {
        ...current,
        x: e.clientX,
        y: e.clientY,
        moved,
      };
      dragRef.current = updated;
      setDragState(updated);

      if (moved) {
        setHoverSquare(getSquareFromCoords(e.clientX, e.clientY));
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;

      dragRef.current = null;
      setDragState(null);
      setHoverSquare(null);

      const targetSq = getSquareFromCoords(e.clientX, e.clientY);

      if (current.moved) {
        // Drag & drop finished
        if (targetSq && targetSq !== current.from) {
          attemptMove(current.from, targetSq);
        }
        setSelectedSquare(null);
      } else {
        // Click / tap on origin piece: keep selected on first click, deselect on second click
        setSelectedSquare(current.wasAlreadySelected ? null : current.from);
      }
    };

    const handlePointerCancel = () => {
      if (!dragRef.current) return;
      dragRef.current = null;
      setDragState(null);
      setHoverSquare(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    window.addEventListener('blur', handlePointerCancel);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      window.removeEventListener('blur', handlePointerCancel);
    };
  }, [attemptMove, getSquareFromCoords]);

  const handleSquarePointerDown = (e: React.PointerEvent, sq: Square) => {
    if (!interactive || pendingPromotion) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    // If a piece is already selected and user taps a legal target square, execute immediately
    if (selectedSquare && selectedSquare !== sq && legalTargets.has(sq)) {
      e.preventDefault();
      attemptMove(selectedSquare, sq);
      return;
    }

    // If user clicks a movable piece of the active turn, begin unified click/drag tracking
    if (canPickSquare(sq)) {
      e.preventDefault();
      const piece = chess.get(sq);
      const rect = gridRef.current?.getBoundingClientRect();
      if (!piece || !rect) return;

      const wasAlreadySelected = selectedSquare === sq;
      // Highlight legal targets immediately upon pressing down
      setSelectedSquare(sq);

      const initial: ActiveDrag = {
        from: sq,
        pieceType: piece.type,
        pieceColor: piece.color,
        startX: e.clientX,
        startY: e.clientY,
        x: e.clientX,
        y: e.clientY,
        squareSize: rect.width / 8,
        moved: false,
        wasAlreadySelected,
      };
      dragRef.current = initial;
      setDragState(initial);
      return;
    }

    // Clicking empty or non-movable non-target square clears selection
    setSelectedSquare(null);
  };

  const handleSquareKeyDown = (e: React.KeyboardEvent, sq: Square) => {
    if (!interactive || pendingPromotion) return;
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (selectedSquare && selectedSquare !== sq && legalTargets.has(sq)) {
      attemptMove(selectedSquare, sq);
      return;
    }
    if (canPickSquare(sq)) {
      setSelectedSquare((prev) => (prev === sq ? null : sq));
    } else {
      setSelectedSquare(null);
    }
  };

  const boardMatrix = chess.board();

  return (
    <div className={`relative select-none ${sizeClass}`}>
      <div
        ref={gridRef}
        className="aspect-square w-full overflow-hidden rounded-2xl border border-slate-300/80 dark:border-slate-700/80 shadow-sm touch-none"
      >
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
              const isBeingDraggedOrigin = dragState?.moved && dragState.from === sq;
              const isDropHover = dragState?.moved && hoverSquare === sq && isLegalTarget;

              let bg = isLight ? palette.light : palette.dark;
              if (isSelected) {
                bg = '#F6F669';
              } else if (isLastMove) {
                bg = palette.lastMove;
              } else if (isHighlighted) {
                bg = '#93C5FD';
              }

              return (
                <button
                  key={sq}
                  type="button"
                  onPointerDown={(e) => handleSquarePointerDown(e, sq)}
                  onKeyDown={(e) => handleSquareKeyDown(e, sq)}
                  aria-label={`Katak ${sq}${piece ? ` (${piece.type})` : ''}`}
                  style={{ backgroundColor: bg }}
                  className={`relative flex items-center justify-center w-full h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1976E8] transition-colors duration-75 ${
                    canPickSquare(sq)
                      ? dragState?.moved
                        ? 'cursor-grabbing'
                        : 'cursor-grab'
                      : isLegalTarget
                      ? 'cursor-pointer'
                      : 'cursor-default'
                  }`}
                >
                  {isDropHover && (
                    <span className="absolute inset-0 ring-3 ring-inset ring-white/85 pointer-events-none z-20" />
                  )}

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
                      className={`w-[84%] h-[84%] z-10 pointer-events-none transition-transform duration-100 ${
                        isBeingDraggedOrigin ? 'opacity-0' : 'opacity-100'
                      }`}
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

      {/* Floating Dragged Piece Overlay */}
      {dragState?.moved && (
        <div
          style={{
            position: 'fixed',
            left: dragState.x - dragState.squareSize / 2,
            top: dragState.y - dragState.squareSize / 2,
            width: dragState.squareSize,
            height: dragState.squareSize,
          }}
          className="pointer-events-none z-50 scale-110 drop-shadow-xl"
        >
          <ChessPiece type={dragState.pieceType} color={dragState.pieceColor} />
        </div>
      )}

      {/* Promotion Modal */}
      {pendingPromotion && (
        <div
          onClick={() => setPendingPromotion(null)}
          className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/45 rounded-2xl backdrop-blur-[1px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-xl"
          >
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
                  className="w-14 h-14 p-2 rounded-xl bg-slate-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600 transition-colors cursor-pointer"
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
