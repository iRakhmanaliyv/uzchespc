import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, Color, PieceSymbol, Square } from 'chess.js';
import {
  BarChart2,
  Copy,
  Cpu,
  DoorOpen,
  Flag,
  Globe,
  Handshake,
  Loader2,
  PlusCircle,
  RotateCcw,
  Search,
  Share2,
  SkipBack,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { BOTS, TIME_CONTROLS } from '../data/uzchessData';
import { BoardTheme, BotProfile, OnlineRoomState, TimeControl } from '../types/chess';
import { chooseBotMove, evaluateBoard } from '../utils/chessEngine';
import { sound } from '../utils/sound';
import { ChessBoard } from './ChessBoard';
import { EvalBar } from './EvalBar';

interface PlayArenaViewProps {
  boardTheme: BoardTheme;
  selectedBotId: string | null;
  playerColorPref: Color;
  playerName: string;
  playerElo: number;
  currentUid: string | null;
  initialRoomCode?: string | null;
  onClearInitialRoomCode?: () => void;
  requestedMode?: 'bot' | 'online' | 'local' | null;
  onClearRequestedMode?: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onBotGameResult: (
    won: boolean,
    isDraw: boolean,
    details: {
      botName: string;
      botElo: number;
      playerColor: Color;
      timeControl: string;
      fen: string;
      pgn: string;
      reason: string;
    }
  ) => void;
  onOnlineGameFinished: (room: OnlineRoomState, myColor: Color) => void;
  onOpenBots: () => void;
  onOpenAuth: () => void;
}

type OpponentMode = 'bot' | 'online' | 'local';

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function getGuestUid(): string {
  try {
    const existing = sessionStorage.getItem('uzchess_guest_uid');
    if (existing) return existing;
    const generated = `guest_${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem('uzchess_guest_uid', generated);
    return generated;
  } catch {
    return `guest_${Date.now().toString(36)}`;
  }
}

export const PlayArenaView: React.FC<PlayArenaViewProps> = ({
  boardTheme,
  selectedBotId,
  playerColorPref,
  playerName,
  playerElo,
  currentUid,
  initialRoomCode,
  onClearInitialRoomCode,
  requestedMode,
  onClearRequestedMode,
  muted,
  onToggleMute,
  onBotGameResult,
  onOnlineGameFinished,
  onOpenBots,
  onOpenAuth,
}) => {
  const [mode, setMode] = useState<OpponentMode>(initialRoomCode ? 'online' : 'bot');
  const [timeControl, setTimeControl] = useState<TimeControl>(TIME_CONTROLS[3]); // 5+0 default
  const [orientation, setOrientation] = useState<Color>(playerColorPref);
  const [showEvalBar, setShowEvalBar] = useState<boolean>(true);

  const effectiveUid = useMemo(() => currentUid || getGuestUid(), [currentUid]);

  const activeBot: BotProfile = useMemo(() => {
    return BOTS.find((b) => b.id === selectedBotId) || BOTS[9];
  }, [selectedBotId]);

  // Local & Bot Chess State
  const [fen, setFen] = useState<string>(() => new Chess().fen());
  const chessRef = useRef<Chess>(new Chess());
  const [history, setHistory] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [whiteTime, setWhiteTime] = useState<number>(timeControl.baseSeconds);
  const [blackTime, setBlackTime] = useState<number>(timeControl.baseSeconds);
  const [gameOverText, setGameOverText] = useState<string | null>(null);
  const [isBotThinking, setIsBotThinking] = useState<boolean>(false);
  const [drawOffered, setDrawOffered] = useState<boolean>(false);

  // Online WebSocket State
  const wsRef = useRef<WebSocket | null>(null);
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [isMatchmaking, setIsMatchmaking] = useState<boolean>(false);
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomState | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState<string>(initialRoomCode || '');
  const [roomError, setRoomError] = useState<string | null>(null);
  const [copiedRoomLink, setCopiedRoomLink] = useState<boolean>(false);
  const prevOnlineMovesLenRef = useRef<number>(0);
  const reportedOnlineGamesRef = useRef<Set<string>>(new Set());
  const pendingRoomJoinRef = useRef<string | null>(initialRoomCode ? initialRoomCode.toUpperCase() : null);

  const playerColor: Color = mode === 'bot' ? playerColorPref : orientation;

  const resetLocalGame = useCallback(
    (tc: TimeControl = timeControl, nextOrientation: Color = playerColorPref) => {
      const fresh = new Chess();
      chessRef.current = fresh;
      setFen(fresh.fen());
      setHistory([]);
      setLastMove(null);
      setWhiteTime(tc.baseSeconds);
      setBlackTime(tc.baseSeconds);
      setGameOverText(null);
      setIsBotThinking(false);
      setDrawOffered(false);
      setOrientation(nextOrientation);
    },
    [timeControl, playerColorPref]
  );

  // Sync when bot or color preference changes from Bots tab
  useEffect(() => {
    if (mode === 'bot') {
      resetLocalGame(timeControl, playerColorPref);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBotId, playerColorPref]);

  // Switch to online automatically if initialRoomCode is passed
  useEffect(() => {
    if (initialRoomCode) {
      const clean = initialRoomCode.trim().toUpperCase();
      setMode('online');
      setJoinCodeInput(clean);
      pendingRoomJoinRef.current = clean;
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'room:join',
            code: clean,
            uid: effectiveUid,
            name: playerName,
            elo: playerElo,
          })
        );
        pendingRoomJoinRef.current = null;
        onClearInitialRoomCode?.();
      }
    }
  }, [initialRoomCode, effectiveUid, playerName, playerElo, onClearInitialRoomCode]);

  useEffect(() => {
    if (requestedMode) {
      setMode(requestedMode);
      if (requestedMode !== 'online') {
        resetLocalGame(timeControl, requestedMode === 'bot' ? playerColorPref : 'w');
      }
      onClearRequestedMode?.();
    }
  }, [requestedMode, onClearRequestedMode, resetLocalGame, timeControl, playerColorPref]);

  const playerNameRef = useRef(playerName);
  const playerEloRef = useRef(playerElo);
  const clearInitialRoomRef = useRef(onClearInitialRoomCode);
  playerNameRef.current = playerName;
  playerEloRef.current = playerElo;
  clearInitialRoomRef.current = onClearInitialRoomCode;

  // Connect WebSocket for live presence + online 1v1
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      setRoomError(null);
      if (pendingRoomJoinRef.current) {
        ws.send(
          JSON.stringify({
            type: 'room:join',
            code: pendingRoomJoinRef.current,
            uid: effectiveUid,
            name: playerNameRef.current,
            elo: playerEloRef.current,
          })
        );
        pendingRoomJoinRef.current = null;
        clearInitialRoomRef.current?.();
      }
    };

    ws.onclose = () => {
      setWsConnected(false);
    };

    ws.onerror = () => {
      setWsConnected(false);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'presence:count') {
          setOnlineCount(Number(msg.count || 1));
          return;
        }
        if (msg.type === 'matchmaking:waiting') {
          setIsMatchmaking(true);
          setRoomError(null);
          return;
        }
        if (msg.type === 'room:error') {
          setRoomError(String(msg.message || 'Xatolik yuz berdi.'));
          setIsMatchmaking(false);
          return;
        }
        if (msg.type === 'room:clock') {
          setOnlineRoom((prev) => {
            if (!prev || prev.code !== msg.code) return prev;
            return {
              ...prev,
              whiteMs: Number(msg.whiteMs),
              blackMs: Number(msg.blackMs),
            };
          });
          return;
        }
        if (msg.type === 'room:state' && msg.room) {
          const nextRoom = msg.room as OnlineRoomState;
          setIsMatchmaking(false);
          setRoomError(null);

          // Play sound if a new move arrived
          if (nextRoom.moves.length > prevOnlineMovesLenRef.current) {
            if (nextRoom.inCheck) sound.check();
            else sound.move();
          }
          if (nextRoom.status === 'finished' && prevOnlineMovesLenRef.current > 0) {
            sound.gameOver();
          }
          prevOnlineMovesLenRef.current = nextRoom.moves.length;

          // Orient board automatically when entering room
          setOnlineRoom((prev) => {
            if (!prev || prev.code !== nextRoom.code) {
              if (nextRoom.black?.uid === effectiveUid) {
                setOrientation('b');
              } else if (nextRoom.white?.uid === effectiveUid) {
                setOrientation('w');
              }
            }
            return nextRoom;
          });
        }
      } catch {
        // Ignore malformed messages
      }
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [effectiveUid]);

  const myOnlineColor: Color | null = useMemo(() => {
    if (!onlineRoom) return null;
    if (onlineRoom.white?.uid === effectiveUid) return 'w';
    if (onlineRoom.black?.uid === effectiveUid) return 'b';
    return null;
  }, [onlineRoom, effectiveUid]);

  // Persist finished online game exactly once
  useEffect(() => {
    if (
      mode === 'online' &&
      onlineRoom &&
      onlineRoom.status === 'finished' &&
      myOnlineColor
    ) {
      const finishKey = `${onlineRoom.code}:${onlineRoom.moves.length}:${onlineRoom.winner}:${onlineRoom.resultReason}`;
      if (!reportedOnlineGamesRef.current.has(finishKey)) {
        reportedOnlineGamesRef.current.add(finishKey);
        onOnlineGameFinished(onlineRoom, myOnlineColor);
      }
    }
  }, [mode, onlineRoom, myOnlineColor, onOnlineGameFinished]);

  // Live chess clock countdown for bot / local mode
  useEffect(() => {
    if (mode === 'online' || gameOverText || history.length === 0) return;

    const timer = window.setInterval(() => {
      const turn = chessRef.current.turn();
      if (turn === 'w') {
        setWhiteTime((prev) => {
          if (prev <= 1) {
            sound.gameOver();
            const reason = 'Oqlarning vaqti tugadi';
            setGameOverText('Vaqt tugadi — Qoralar gʻalaba qozondi!');
            if (mode === 'bot') {
              onBotGameResult(playerColor === 'b', false, {
                botName: activeBot.name,
                botElo: activeBot.elo,
                playerColor: playerColorPref,
                timeControl: timeControl.label,
                fen: chessRef.current.fen(),
                pgn: chessRef.current.pgn(),
                reason,
              });
            }
            return 0;
          }
          return prev - 1;
        });
      } else {
        setBlackTime((prev) => {
          if (prev <= 1) {
            sound.gameOver();
            const reason = 'Qoralarning vaqti tugadi';
            setGameOverText('Vaqt tugadi — Oqlar gʻalaba qozondi!');
            if (mode === 'bot') {
              onBotGameResult(playerColor === 'w', false, {
                botName: activeBot.name,
                botElo: activeBot.elo,
                playerColor: playerColorPref,
                timeControl: timeControl.label,
                fen: chessRef.current.fen(),
                pgn: chessRef.current.pgn(),
                reason,
              });
            }
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    mode,
    gameOverText,
    history.length,
    onBotGameResult,
    playerColor,
    playerColorPref,
    activeBot.name,
    activeBot.elo,
    timeControl.label,
  ]);

  const checkTerminalState = useCallback(
    (c: Chess) => {
      if (c.isCheckmate()) {
        const winnerColor = c.turn() === 'w' ? 'b' : 'w';
        const winnerLabel = winnerColor === 'w' ? 'Oqlar' : 'Qoralar';
        const reason = `Mot! ${winnerLabel} gʻalaba qozondi`;
        sound.gameOver();
        setGameOverText(`${reason}!`);
        if (mode === 'bot') {
          onBotGameResult(winnerColor === playerColorPref, false, {
            botName: activeBot.name,
            botElo: activeBot.elo,
            playerColor: playerColorPref,
            timeControl: timeControl.label,
            fen: c.fen(),
            pgn: c.pgn(),
            reason,
          });
        }
        return true;
      }
      if (c.isStalemate()) {
        sound.gameOver();
        const reason = 'Pat — durang';
        setGameOverText('Pat! Partiya durang bilan yakunlandi.');
        if (mode === 'bot') {
          onBotGameResult(false, true, {
            botName: activeBot.name,
            botElo: activeBot.elo,
            playerColor: playerColorPref,
            timeControl: timeControl.label,
            fen: c.fen(),
            pgn: c.pgn(),
            reason,
          });
        }
        return true;
      }
      if (c.isDraw() || c.isThreefoldRepetition() || c.isInsufficientMaterial()) {
        sound.gameOver();
        const reason = 'Durang';
        setGameOverText('Durang!');
        if (mode === 'bot') {
          onBotGameResult(false, true, {
            botName: activeBot.name,
            botElo: activeBot.elo,
            playerColor: playerColorPref,
            timeControl: timeControl.label,
            fen: c.fen(),
            pgn: c.pgn(),
            reason,
          });
        }
        return true;
      }
      return false;
    },
    [mode, onBotGameResult, playerColorPref, activeBot.name, activeBot.elo, timeControl.label]
  );

  // Trigger bot move whenever it's bot's turn
  useEffect(() => {
    if (mode !== 'bot' || gameOverText) return;
    const c = chessRef.current;
    if (c.isGameOver()) return;

    const botColor: Color = playerColorPref === 'w' ? 'b' : 'w';
    if (c.turn() !== botColor) return;

    setIsBotThinking(true);
    const delay = 450 + Math.random() * 350;
    const timeout = window.setTimeout(() => {
      const move = chooseBotMove(c.fen(), activeBot.depth, activeBot.blunderChance);
      if (move) {
        const executed = c.move(move);
        if (executed) {
          if (executed.captured) sound.capture();
          else if (c.inCheck()) sound.check();
          else sound.move();

          if (botColor === 'w') {
            setWhiteTime((t) => t + timeControl.incrementSeconds);
          } else {
            setBlackTime((t) => t + timeControl.incrementSeconds);
          }

          setFen(c.fen());
          setHistory(c.history());
          setLastMove({ from: executed.from, to: executed.to });
          checkTerminalState(c);
        }
      }
      setIsBotThinking(false);
    }, delay);

    return () => window.clearTimeout(timeout);
  }, [fen, mode, gameOverText, playerColorPref, activeBot, timeControl.incrementSeconds, checkTerminalState]);

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      setRoomError('Server bilan aloqa uzildi. Qayta ulanilmoqda...');
      return false;
    }
    wsRef.current.send(JSON.stringify(payload));
    return true;
  }, []);

  const handleFindRandomOpponent = () => {
    setRoomError(null);
    sendWs({
      type: 'matchmaking:join',
      uid: effectiveUid,
      name: playerName,
      elo: playerElo,
      timeControlLabel: timeControl.label,
      baseSeconds: timeControl.baseSeconds,
      incrementSeconds: timeControl.incrementSeconds,
    });
  };

  const handleCancelMatchmaking = () => {
    setIsMatchmaking(false);
    sendWs({ type: 'matchmaking:leave', uid: effectiveUid });
  };

  const handleCreateRoom = () => {
    setRoomError(null);
    sendWs({
      type: 'room:create',
      uid: effectiveUid,
      name: playerName,
      elo: playerElo,
      timeControlLabel: timeControl.label,
      baseSeconds: timeControl.baseSeconds,
      incrementSeconds: timeControl.incrementSeconds,
    });
  };

  const handleJoinRoomByCode = (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = joinCodeInput.trim().toUpperCase();
    if (!clean) return;
    setRoomError(null);
    sendWs({
      type: 'room:join',
      code: clean,
      uid: effectiveUid,
      name: playerName,
      elo: playerElo,
    });
  };

  const handleLeaveOnlineRoom = () => {
    if (isMatchmaking) handleCancelMatchmaking();
    setOnlineRoom(null);
    prevOnlineMovesLenRef.current = 0;
    setRoomError(null);
  };

  const handlePlayerMove = (from: Square, to: Square, promotion?: PieceSymbol) => {
    if (mode === 'online') {
      if (!onlineRoom || onlineRoom.status !== 'active' || !myOnlineColor) return false;
      if (onlineRoom.turn !== myOnlineColor) return false;

      // Optimistic client validation
      const testChess = new Chess(onlineRoom.fen);
      try {
        const mv = testChess.move({ from, to, promotion: promotion || 'q' });
        if (!mv) return false;
      } catch {
        return false;
      }

      sendWs({
        type: 'room:move',
        code: onlineRoom.code,
        uid: effectiveUid,
        from,
        to,
        promotion: promotion || 'q',
      });
      return true;
    }

    if (gameOverText || isBotThinking) return false;
    const c = chessRef.current;

    if (mode === 'bot' && c.turn() !== playerColorPref) {
      return false;
    }

    try {
      const movedBy = c.turn();
      const move = c.move({ from, to, promotion: promotion || 'q' });
      if (!move) return false;

      if (move.captured) sound.capture();
      else if (c.inCheck()) sound.check();
      else sound.move();

      if (movedBy === 'w') {
        setWhiteTime((t) => t + timeControl.incrementSeconds);
      } else {
        setBlackTime((t) => t + timeControl.incrementSeconds);
      }

      setFen(c.fen());
      setHistory(c.history());
      setLastMove({ from: move.from, to: move.to });
      setDrawOffered(false);
      checkTerminalState(c);
      return true;
    } catch {
      return false;
    }
  };

  const handleUndo = () => {
    if (mode === 'online' || gameOverText || isBotThinking) return;
    const c = chessRef.current;
    if (c.history().length === 0) return;

    if (mode === 'bot') {
      if (c.turn() === playerColorPref && c.history().length >= 2) {
        c.undo();
        c.undo();
      } else if (c.turn() !== playerColorPref) {
        c.undo();
      } else {
        return;
      }
    } else {
      c.undo();
    }

    const prevVerbose = c.history({ verbose: true }).at(-1);
    setFen(c.fen());
    setHistory(c.history());
    setLastMove(prevVerbose ? { from: prevVerbose.from, to: prevVerbose.to } : null);
    setDrawOffered(false);
  };

  const handleResign = () => {
    if (mode === 'online') {
      if (!onlineRoom || onlineRoom.status !== 'active') return;
      sendWs({ type: 'room:resign', code: onlineRoom.code, uid: effectiveUid });
      return;
    }

    if (gameOverText) return;
    sound.gameOver();
    const loser = chessRef.current.turn() === 'w' ? 'Oqlar' : 'Qoralar';
    const reason = `${loser} taslim boʻldi`;
    setGameOverText(`${reason}.`);
    if (mode === 'bot') {
      onBotGameResult(false, false, {
        botName: activeBot.name,
        botElo: activeBot.elo,
        playerColor: playerColorPref,
        timeControl: timeControl.label,
        fen: chessRef.current.fen(),
        pgn: chessRef.current.pgn(),
        reason,
      });
    }
  };

  const handleOfferDraw = () => {
    if (mode === 'online') {
      if (!onlineRoom || onlineRoom.status !== 'active') return;
      sendWs({ type: 'room:offer_draw', code: onlineRoom.code, uid: effectiveUid });
      return;
    }

    if (gameOverText) return;
    if (mode === 'bot') {
      const evalScore = Math.abs(evaluateBoard(chessRef.current));
      if (evalScore < 120 && history.length >= 16) {
        sound.gameOver();
        const reason = `${activeBot.name} bilan durang`;
        setGameOverText(`${activeBot.name} durang taklifini qabul qildi!`);
        onBotGameResult(false, true, {
          botName: activeBot.name,
          botElo: activeBot.elo,
          playerColor: playerColorPref,
          timeControl: timeControl.label,
          fen: chessRef.current.fen(),
          pgn: chessRef.current.pgn(),
          reason,
        });
      } else {
        setDrawOffered(true);
        setTimeout(() => setDrawOffered(false), 2500);
      }
    } else {
      sound.gameOver();
      setGameOverText('Tomonlar kelishuviga koʻra durang!');
    }
  };

  const handleCopyRoomLink = (code: string) => {
    const url = `${window.location.origin}/?room=${code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedRoomLink(true);
    setTimeout(() => setCopiedRoomLink(false), 2200);
  };

  // Unified board values across local/bot vs online
  const activeFen = mode === 'online' ? onlineRoom?.fen || new Chess().fen() : fen;
  const activeLastMove = mode === 'online' ? onlineRoom?.lastMove || null : lastMove;
  const activeMoves = useMemo(
    () => (mode === 'online' ? (onlineRoom ? onlineRoom.moves.map((m) => m.san) : []) : history),
    [mode, onlineRoom, history]
  );

  const currentEval = useMemo(() => {
    try {
      return evaluateBoard(new Chess(activeFen));
    } catch {
      return 0;
    }
  }, [activeFen]);

  const movePairs = useMemo(() => {
    const pairs: { num: number; white: string; black?: string }[] = [];
    for (let i = 0; i < activeMoves.length; i += 2) {
      pairs.push({
        num: Math.floor(i / 2) + 1,
        white: activeMoves[i],
        black: activeMoves[i + 1],
      });
    }
    return pairs;
  }, [activeMoves]);

  const topColor: Color = orientation === 'w' ? 'b' : 'w';
  const bottomColor: Color = orientation;

  const resolvePlayerBar = (side: Color) => {
    if (mode === 'online') {
      const p = side === 'w' ? onlineRoom?.white : onlineRoom?.black;
      if (!p) {
        return {
          name: side === 'w' ? 'Oqlar kutilmoqda...' : 'Raqib kutilmoqda...',
          elo: 1500,
          isBot: false,
          avatar: null as string | null,
          initials: '?',
          onlineStatus: undefined as boolean | undefined,
        };
      }
      return {
        name: p.name,
        elo: p.elo,
        isBot: false,
        avatar: null as string | null,
        initials: p.name.slice(0, 2).toUpperCase(),
        onlineStatus: p.online,
      };
    }

    if (mode === 'bot') {
      if (side === playerColorPref) {
        return {
          name: playerName,
          elo: playerElo,
          isBot: false,
          avatar: null as string | null,
          initials: playerName.slice(0, 2).toUpperCase(),
          onlineStatus: undefined as boolean | undefined,
        };
      }
      return {
        name: activeBot.name,
        elo: activeBot.elo,
        isBot: true,
        avatar: activeBot.image || null,
        initials: activeBot.initials,
        onlineStatus: undefined as boolean | undefined,
      };
    }

    return {
      name: side === 'w' ? "1-o'yinchi (Oqlar)" : "2-o'yinchi (Qoralar)",
      elo: 1500,
      isBot: false,
      avatar: null as string | null,
      initials: side === 'w' ? 'O' : 'Q',
      onlineStatus: undefined as boolean | undefined,
    };
  };

  const topPlayer = resolvePlayerBar(topColor);
  const bottomPlayer = resolvePlayerBar(bottomColor);

  const topClock =
    mode === 'online'
      ? Math.ceil(((topColor === 'w' ? onlineRoom?.whiteMs : onlineRoom?.blackMs) ?? timeControl.baseSeconds * 1000) / 1000)
      : topColor === 'w'
      ? whiteTime
      : blackTime;

  const bottomClock =
    mode === 'online'
      ? Math.ceil(((bottomColor === 'w' ? onlineRoom?.whiteMs : onlineRoom?.blackMs) ?? timeControl.baseSeconds * 1000) / 1000)
      : bottomColor === 'w'
      ? whiteTime
      : blackTime;

  const activeTurn: Color =
    mode === 'online' ? onlineRoom?.turn || 'w' : chessRef.current.turn();

  const isBoardInteractive =
    mode === 'online'
      ? !!onlineRoom && onlineRoom.status === 'active' && myOnlineColor !== null && onlineRoom.turn === myOnlineColor
      : !gameOverText && !isBotThinking;

  const activeInCheck =
    mode === 'online' ? !!onlineRoom?.inCheck : chessRef.current.inCheck();

  const isGameFinished =
    mode === 'online' ? onlineRoom?.status === 'finished' : !!gameOverText;

  return (
    <div className="space-y-5">
      {/* Top Controls Bar: Mode & Time Control Pills */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode('bot');
              resetLocalGame(timeControl, playerColorPref);
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'bot'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            <Cpu className="w-3.5 h-3.5 text-[#1976E8]" />
            <span>AI Botga qarshi</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('online')}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'online'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            <Globe className="w-3.5 h-3.5 text-[#1976E8]" />
            <span>Onlayn 1v1</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('local');
              resetLocalGame(timeControl, 'w');
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'local'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-[#1976E8]" />
            <span>Bir ekranda 1v1</span>
          </button>
        </div>

        {/* Time controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {TIME_CONTROLS.map((tc) => (
            <button
              key={tc.id}
              type="button"
              disabled={mode === 'online' && !!onlineRoom && onlineRoom.status === 'active'}
              onClick={() => {
                setTimeControl(tc);
                if (mode !== 'online') {
                  resetLocalGame(tc, mode === 'bot' ? playerColorPref : 'w');
                }
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono-tabular font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                timeControl.id === tc.id
                  ? 'bg-[#1976E8] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {tc.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowEvalBar((v) => !v)}
            title="Baholash chizigʻi"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-150 cursor-pointer ${
              showEvalBar
                ? 'border-[#1976E8] text-[#1976E8] bg-blue-50 dark:bg-blue-950/40'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <BarChart2 className="w-3.5 h-3.5" />
            <span>Tahlil</span>
          </button>
        </div>
      </div>

      {/* Main Chess Arena 2-column layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left/Center: EvalBar + Board + Player Cards */}
        <div className="xl:col-span-7 flex flex-col items-center">
          <div className="w-full max-w-[580px] space-y-3">
            {/* Top Opponent Bar */}
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3 min-w-0">
                {topPlayer.avatar ? (
                  <img
                    src={topPlayer.avatar}
                    alt={topPlayer.name}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-[#12243F] text-white flex items-center justify-center text-xs font-bold shrink-0">
                    {topPlayer.initials}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {topPlayer.name}
                    </span>
                    <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                      ({topPlayer.elo})
                    </span>
                    {topPlayer.onlineStatus !== undefined && (
                      <span
                        title={topPlayer.onlineStatus ? 'Onlayn' : 'Oflayn'}
                        className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
                          topPlayer.onlineStatus ? 'text-emerald-600' : 'text-slate-400'
                        }`}
                      >
                        {topPlayer.onlineStatus ? (
                          <Wifi className="w-3 h-3" />
                        ) : (
                          <WifiOff className="w-3 h-3" />
                        )}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isBotThinking && topPlayer.isBot
                      ? 'Fikrlamoqda...'
                      : topColor === 'w'
                      ? 'Oq donalar'
                      : 'Qora donalar'}
                  </p>
                </div>
              </div>

              <div
                className={`px-3.5 py-1.5 rounded-lg font-mono-tabular text-base font-bold border ${
                  activeTurn === topColor && !isGameFinished && (mode !== 'online' || onlineRoom?.status === 'active')
                    ? 'bg-[#1976E8] text-white border-[#1976E8]'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {formatClock(topClock)}
              </div>
            </div>

            {/* Eval Bar + Chessboard */}
            <div className="flex items-stretch gap-3">
              {showEvalBar && <EvalBar centipawns={currentEval} orientation={orientation} />}
              <ChessBoard
                fen={activeFen}
                orientation={orientation}
                interactive={isBoardInteractive}
                allowedColor={
                  mode === 'bot'
                    ? playerColorPref
                    : mode === 'online'
                    ? myOnlineColor || undefined
                    : undefined
                }
                onMove={handlePlayerMove}
                lastMove={activeLastMove}
                boardTheme={boardTheme}
                sizeClass="flex-1"
              />
            </div>

            {/* Bottom Player Bar */}
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3 min-w-0">
                {bottomPlayer.avatar ? (
                  <img
                    src={bottomPlayer.avatar}
                    alt={bottomPlayer.name}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-[#1976E8] text-white flex items-center justify-center text-xs font-bold shrink-0">
                    {bottomPlayer.initials}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {bottomPlayer.name}
                    </span>
                    <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                      ({bottomPlayer.elo})
                    </span>
                    {bottomPlayer.onlineStatus !== undefined && (
                      <span
                        title={bottomPlayer.onlineStatus ? 'Onlayn' : 'Oflayn'}
                        className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
                          bottomPlayer.onlineStatus ? 'text-emerald-600' : 'text-slate-400'
                        }`}
                      >
                        {bottomPlayer.onlineStatus ? (
                          <Wifi className="w-3 h-3" />
                        ) : (
                          <WifiOff className="w-3 h-3" />
                        )}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {bottomColor === 'w' ? 'Oq donalar' : 'Qora donalar'}
                  </p>
                </div>
              </div>

              <div
                className={`px-3.5 py-1.5 rounded-lg font-mono-tabular text-base font-bold border ${
                  activeTurn === bottomColor && !isGameFinished && (mode !== 'online' || onlineRoom?.status === 'active')
                    ? 'bg-[#12243F] dark:bg-[#1976E8] text-white border-transparent'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {formatClock(bottomClock)}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Online Lobby / Notation / Match Controls */}
        <div className="xl:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col gap-4 min-h-[500px]">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {mode === 'bot'
                  ? `${activeBot.title} ${activeBot.name}`
                  : mode === 'online'
                  ? onlineRoom
                    ? `Onlayn xona #${onlineRoom.code}`
                    : 'Onlayn 1v1 Arena'
                  : 'Bir ekranda 1v1 partiya'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {mode === 'bot'
                  ? activeBot.style
                  : mode === 'online'
                  ? wsConnected
                    ? `Server ulangan · ${onlineCount} ta faol oʻyinchi · ${onlineRoom ? onlineRoom.timeControlLabel : timeControl.label}`
                    : 'Serverga ulanilmoqda...'
                  : 'Bir kompyuterda navbatma-navbat oʻynash'}
              </p>
            </div>
            {mode === 'bot' && (
              <button
                type="button"
                onClick={onOpenBots}
                className="text-xs font-semibold text-[#1976E8] hover:underline cursor-pointer shrink-0"
              >
                Botni almashtirish
              </button>
            )}
            {mode === 'online' && onlineRoom && (
              <button
                type="button"
                onClick={handleLeaveOnlineRoom}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-red-600 cursor-pointer shrink-0"
              >
                <DoorOpen className="w-3.5 h-3.5" />
                <span>Chiqish</span>
              </button>
            )}
          </div>

          {/* Guest tip in online mode */}
          {mode === 'online' && !currentUid && (
            <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-700 dark:text-slate-300">
                ELO reytingi va oʻyinlar tarixingiz saqlanishi uchun hisobingizga kiring.
              </span>
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-3 py-1.5 rounded-lg bg-[#1976E8] text-white font-bold shrink-0 cursor-pointer"
              >
                Kirish
              </button>
            </div>
          )}

          {roomError && mode === 'online' && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-semibold text-red-700 dark:text-red-300">
              {roomError}
            </div>
          )}

          {/* Online Lobby Panel when not yet in a room */}
          {mode === 'online' && !onlineRoom && (
            <div className="space-y-4">
              {isMatchmaking ? (
                <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-center space-y-3">
                  <Loader2 className="w-7 h-7 text-[#1976E8] animate-spin mx-auto" />
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      Tasodifiy raqib qidirilmoqda ({timeControl.label})...
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Boshqa oʻyinchi ushbu vaqt nazoratida qoʻshilishi bilan partiya avtomatik boshlanadi.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancelMatchmaking}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 cursor-pointer"
                  >
                    Qidiruvni bekor qilish
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={!wsConnected}
                    onClick={handleFindRandomOpponent}
                    className="p-4 rounded-xl bg-[#1976E8] hover:bg-[#1460C2] text-white text-left space-y-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Search className="w-5 h-5" />
                    <p className="text-sm font-bold">Tasodifiy raqib topish</p>
                    <p className="text-[11px] text-blue-100">
                      {timeControl.label} vaqt nazoratida tezkor juftlik
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={!wsConnected}
                    onClick={handleCreateRoom}
                    className="p-4 rounded-xl bg-[#12243F] hover:bg-[#1A3358] text-white text-left space-y-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Share2 className="w-5 h-5 text-blue-300" />
                    <p className="text-sm font-bold">Doʻst bilan xona ochish</p>
                    <p className="text-[11px] text-slate-300">
                      Maxsus kod va taklif havolasi olish
                    </p>
                  </button>
                </div>
              )}

              <form onSubmit={handleJoinRoomByCode} className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Xona kodi orqali qoʻshilish
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={8}
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="Masalan: A7K9P2"
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 text-sm font-mono-tabular uppercase focus:outline-none focus:border-[#1976E8]"
                  />
                  <button
                    type="submit"
                    disabled={!wsConnected || !joinCodeInput.trim()}
                    className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-[#1976E8] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Qoʻshilish
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Waiting for Friend Banner inside Created Room */}
          {mode === 'online' && onlineRoom && onlineRoom.status === 'waiting' && (
            <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Doʻstingizga yuborish uchun xona kodi:
                </span>
                <span className="px-3 py-1 rounded-lg bg-[#12243F] text-white font-mono-tabular text-sm font-bold tracking-wider">
                  {onlineRoom.code}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopyRoomLink(onlineRoom.code)}
                className="w-full py-2.5 px-3 rounded-xl bg-[#1976E8] hover:bg-[#1460C2] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>
                  {copiedRoomLink ? 'Taklif havolasi nusxalandi!' : 'Taklif havolasini nusxalash'}
                </span>
              </button>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                Doʻstingiz havolani ochishi bilan partiya darhol boshlanadi.
              </p>
            </div>
          )}

          {/* Online incoming draw offer */}
          {mode === 'online' &&
            onlineRoom &&
            onlineRoom.status === 'active' &&
            onlineRoom.drawOfferFrom && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs space-y-2">
                {onlineRoom.drawOfferFrom === myOnlineColor ? (
                  <p className="font-semibold text-amber-800 dark:text-amber-200">
                    Durang taklifi raqibga yuborildi. Javob kutilmoqda...
                  </p>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-amber-900 dark:text-amber-100">
                      Raqib durang taklif qildi!
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          sendWs({
                            type: 'room:accept_draw',
                            code: onlineRoom.code,
                            uid: effectiveUid,
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                      >
                        Qabul qilish
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          sendWs({
                            type: 'room:decline_draw',
                            code: onlineRoom.code,
                            uid: effectiveUid,
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold cursor-pointer"
                      >
                        Rad etish
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

          {/* Game Over Feedback (Bot / Local / Online) */}
          {mode !== 'online' && gameOverText && (
            <div className="p-4 rounded-xl bg-[#12243F] text-white space-y-3">
              <p className="text-sm font-bold">{gameOverText}</p>
              <button
                type="button"
                onClick={() => resetLocalGame(timeControl, mode === 'bot' ? playerColorPref : 'w')}
                className="w-full py-2.5 px-4 rounded-lg bg-[#1976E8] hover:bg-[#1460C2] text-xs font-bold text-white transition-colors cursor-pointer"
              >
                Qayta oʻynash
              </button>
            </div>
          )}

          {mode === 'online' && onlineRoom && onlineRoom.status === 'finished' && (
            <div className="p-4 rounded-xl bg-[#12243F] text-white space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold">{onlineRoom.resultReason}</p>
                {onlineRoom.eloDelta && myOnlineColor && (
                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono-tabular font-bold ${
                      (myOnlineColor === 'w' ? onlineRoom.eloDelta.white : onlineRoom.eloDelta.black) >= 0
                        ? 'bg-emerald-600/30 text-emerald-300'
                        : 'bg-red-600/30 text-red-300'
                    }`}
                  >
                    {(myOnlineColor === 'w' ? onlineRoom.eloDelta.white : onlineRoom.eloDelta.black) >= 0
                      ? `+${myOnlineColor === 'w' ? onlineRoom.eloDelta.white : onlineRoom.eloDelta.black}`
                      : myOnlineColor === 'w'
                      ? onlineRoom.eloDelta.white
                      : onlineRoom.eloDelta.black}{' '}
                    ELO
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    sendWs({
                      type: 'room:rematch',
                      code: onlineRoom.code,
                      uid: effectiveUid,
                    })
                  }
                  className="py-2.5 px-3 rounded-lg bg-[#1976E8] hover:bg-[#1460C2] text-xs font-bold text-white transition-colors cursor-pointer"
                >
                  Revansh ({onlineRoom.rematchCount}/2)
                </button>
                <button
                  type="button"
                  onClick={handleLeaveOnlineRoom}
                  className="py-2.5 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white transition-colors cursor-pointer"
                >
                  Lobbi
                </button>
              </div>
            </div>
          )}

          {drawOffered && mode === 'bot' && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-medium text-amber-800 dark:text-amber-200">
              {activeBot.name} hozircha durang taklifini rad etdi — oʻyin davom etmoqda.
            </div>
          )}

          {activeInCheck && !isGameFinished && (
            <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-semibold text-red-700 dark:text-red-300">
              Shoh! Qirolingizni himoya qiling.
            </div>
          )}

          {/* Move List */}
          <div className="flex-1 overflow-y-auto max-h-[280px] border border-slate-100 dark:border-slate-800 rounded-xl p-3 bg-slate-50/70 dark:bg-slate-800/30">
            {movePairs.length === 0 ? (
              <div className="h-full min-h-[140px] flex items-center justify-center text-xs text-slate-400 text-center px-4">
                Yurishlar tarixi shu yerda koʻrinadi. Oqlar birinchi yurishni boshlaydi.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-1 font-mono-tabular text-xs">
                {movePairs.map((pair) => (
                  <div
                    key={pair.num}
                    className="grid grid-cols-12 items-center px-2 py-1 rounded hover:bg-white dark:hover:bg-slate-800"
                  >
                    <span className="col-span-2 text-slate-400">{pair.num}.</span>
                    <span className="col-span-5 font-semibold text-slate-800 dark:text-slate-100">
                      {pair.white}
                    </span>
                    <span className="col-span-5 font-semibold text-slate-700 dark:text-slate-300">
                      {pair.black || ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Bottom Match Action Controls */}
          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                if (mode === 'online') {
                  handleLeaveOnlineRoom();
                } else {
                  resetLocalGame(timeControl, mode === 'bot' ? playerColorPref : 'w');
                }
              }}
              className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-slate-700 dark:text-slate-200 hover:text-[#1976E8] text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4 shrink-0" />
              <span>Yangi oʻyin</span>
            </button>

            {mode !== 'online' && (
              <button
                type="button"
                onClick={handleUndo}
                disabled={
                  !!gameOverText ||
                  isBotThinking ||
                  (mode === 'bot' ? history.length < (playerColorPref === 'w' ? 2 : 1) : history.length === 0)
                }
                className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap"
              >
                <SkipBack className="w-4 h-4 shrink-0" />
                <span>Ortga</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
              className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>Aylantirish</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap"
            >
              {muted ? <VolumeX className="w-4 h-4 shrink-0" /> : <Volume2 className="w-4 h-4 shrink-0" />}
              <span>{muted ? 'Ovozsiz' : 'Ovoz'}</span>
            </button>

            <button
              type="button"
              onClick={handleResign}
              disabled={
                mode === 'online'
                  ? !onlineRoom || onlineRoom.status !== 'active'
                  : !!gameOverText || history.length === 0
              }
              className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-700 dark:text-slate-200 hover:text-red-600 disabled:opacity-40 text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap"
            >
              <Flag className="w-4 h-4 shrink-0" />
              <span>Taslim</span>
            </button>

            <button
              type="button"
              onClick={handleOfferDraw}
              disabled={
                mode === 'online'
                  ? !onlineRoom || onlineRoom.status !== 'active' || !!onlineRoom.drawOfferFrom
                  : !!gameOverText || history.length < 2
              }
              className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap"
            >
              <Handshake className="w-4 h-4 shrink-0" />
              <span>Durang</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
