import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import { Chess, Square } from 'chess.js';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

// Lightweight server-side username -> email lookup for Email/Username login (rate-limited, never listed)
const DATA_DIR = path.resolve(process.cwd(), '.data');
const ALIAS_FILE = path.join(DATA_DIR, 'usernames.json');

function loadAliases(): Record<string, string> {
  try {
    if (fs.existsSync(ALIAS_FILE)) {
      return JSON.parse(fs.readFileSync(ALIAS_FILE, 'utf8'));
    }
  } catch {
    // ignore corrupt alias file
  }
  return {};
}

function saveAliases(aliases: Record<string, string>) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(ALIAS_FILE, JSON.stringify(aliases, null, 2), 'utf8');
  } catch {
    // ignore disk errors in read-only environments
  }
}

const usernameAliases = loadAliases();
const lookupRateMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = lookupRateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    lookupRateMap.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 15) return false;
  entry.count += 1;
  return true;
}

// ---------- Authoritative Real-Time 1v1 Multiplayer Rooms ----------

interface PlayerInfo {
  uid: string;
  name: string;
  elo: number;
  ws: WebSocket | null;
  online: boolean;
}

interface RoomMove {
  ply: number;
  san: string;
  from: string;
  to: string;
  fen: string;
}

interface GameRoom {
  id: string;
  code: string;
  timeControlLabel: string;
  baseSeconds: number;
  incrementSeconds: number;
  chess: Chess;
  white: PlayerInfo | null;
  black: PlayerInfo | null;
  whiteMs: number;
  blackMs: number;
  lastTickAt: number;
  status: 'waiting' | 'active' | 'finished';
  winner: 'w' | 'b' | 'draw' | 'none';
  resultReason: string;
  lastMove: { from: string; to: string } | null;
  moves: RoomMove[];
  drawOfferFrom: 'w' | 'b' | null;
  rematchVotes: Set<'w' | 'b'>;
  eloDelta: { white: number; black: number } | null;
}

const rooms = new Map<string, GameRoom>();
const matchmakingQueue = new Map<
  string,
  { uid: string; name: string; elo: number; ws: WebSocket; timeControlLabel: string; baseSeconds: number; incrementSeconds: number }[]
>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

function computeEloDelta(ratingA: number, ratingB: number, scoreA: number): number {
  const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  return Math.round(32 * (scoreA - expectedA));
}

function serializeRoom(room: GameRoom) {
  return {
    type: 'room:state',
    room: {
      code: room.code,
      timeControlLabel: room.timeControlLabel,
      baseSeconds: room.baseSeconds,
      incrementSeconds: room.incrementSeconds,
      fen: room.chess.fen(),
      pgn: room.chess.pgn(),
      turn: room.chess.turn(),
      inCheck: room.chess.inCheck(),
      white: room.white
        ? { uid: room.white.uid, name: room.white.name, elo: room.white.elo, online: room.white.online }
        : null,
      black: room.black
        ? { uid: room.black.uid, name: room.black.name, elo: room.black.elo, online: room.black.online }
        : null,
      whiteMs: room.whiteMs,
      blackMs: room.blackMs,
      status: room.status,
      winner: room.winner,
      resultReason: room.resultReason,
      lastMove: room.lastMove,
      moves: room.moves,
      drawOfferFrom: room.drawOfferFrom,
      rematchCount: room.rematchVotes.size,
      eloDelta: room.eloDelta,
    },
  };
}

function broadcastRoom(room: GameRoom) {
  const payload = JSON.stringify(serializeRoom(room));
  if (room.white?.ws && room.white.ws.readyState === WebSocket.OPEN) {
    room.white.ws.send(payload);
  }
  if (room.black?.ws && room.black.ws.readyState === WebSocket.OPEN) {
    room.black.ws.send(payload);
  }
}

function finalizeRoom(room: GameRoom, winner: 'w' | 'b' | 'draw', reason: string) {
  room.status = 'finished';
  room.winner = winner;
  room.resultReason = reason;
  room.drawOfferFrom = null;

  if (room.white && room.black) {
    const scoreW = winner === 'w' ? 1 : winner === 'b' ? 0 : 0.5;
    const dW = computeEloDelta(room.white.elo, room.black.elo, scoreW);
    const dB = -dW;
    room.eloDelta = { white: dW, black: dB };
  }
  broadcastRoom(room);
}

// Sync active clocks every 1000ms
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.status !== 'active' || room.moves.length === 0) {
      room.lastTickAt = now;
      continue;
    }
    const elapsed = now - room.lastTickAt;
    room.lastTickAt = now;
    const turn = room.chess.turn();
    if (turn === 'w') {
      room.whiteMs = Math.max(0, room.whiteMs - elapsed);
      if (room.whiteMs === 0) {
        finalizeRoom(room, 'b', 'Oqlarning vaqti tugadi');
        continue;
      }
    } else {
      room.blackMs = Math.max(0, room.blackMs - elapsed);
      if (room.blackMs === 0) {
        finalizeRoom(room, 'w', 'Qoralarning vaqti tugadi');
        continue;
      }
    }
    // Lightweight periodic clock sync
    const clockMsg = JSON.stringify({
      type: 'room:clock',
      code: room.code,
      whiteMs: room.whiteMs,
      blackMs: room.blackMs,
    });
    if (room.white?.ws?.readyState === WebSocket.OPEN) room.white.ws.send(clockMsg);
    if (room.black?.ws?.readyState === WebSocket.OPEN) room.black.ws.send(clockMsg);
  }
}, 1000);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  app.post('/api/auth/register-alias', (req, res) => {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!/^[a-z0-9_]{3,32}$/.test(username) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Username yoki email formati notoʻgʻri' });
      return;
    }
    if (usernameAliases[username] && usernameAliases[username] !== email) {
      res.status(409).json({ error: 'Bu username allaqachon band' });
      return;
    }
    usernameAliases[username] = email;
    saveAliases(usernameAliases);
    res.json({ ok: true });
  });

  app.post('/api/auth/resolve-username', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Juda koʻp urinish. Bir daqiqadan soʻng qayta urinib koʻring.' });
      return;
    }
    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    if (!/^[a-z0-9_]{3,32}$/.test(username)) {
      res.status(400).json({ error: 'Username formati notoʻgʻri' });
      return;
    }
    const email = usernameAliases[username];
    if (!email) {
      res.status(404).json({ error: 'Username topilmadi. Email orqali kiring.' });
      return;
    }
    res.json({ email });
  });

  const server = http.createServer(app);

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, socket, head) => {
    try {
      const pathname = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`).pathname;
      if (pathname === '/ws') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  const broadcastOnlineCount = () => {
    const msg = JSON.stringify({ type: 'presence:count', count: wss.clients.size });
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(msg);
      }
    }
  };

  wss.on('connection', (ws) => {
    let attachedRoomCode: string | null = null;
    let attachedUid: string | null = null;

    broadcastOnlineCount();

    ws.on('message', (raw) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(raw.toString());
      } catch {
        return;
      }

      const type = String(data.type || '');

      if (type === 'matchmaking:join') {
        const uid = String(data.uid || '').slice(0, 128);
        const name = String(data.name || 'Shaxmatchi').slice(0, 80);
        const elo = Math.max(100, Math.min(4000, Number(data.elo) || 1480));
        const tcLabel = String(data.timeControlLabel || '5+0').slice(0, 16);
        const baseSeconds = Math.max(30, Math.min(3600, Number(data.baseSeconds) || 300));
        const incrementSeconds = Math.max(0, Math.min(60, Number(data.incrementSeconds) || 0));
        if (!uid) return;

        attachedUid = uid;
        const queue = matchmakingQueue.get(tcLabel) || [];
        // Remove stale or duplicate entries
        const cleaned = queue.filter((q) => q.ws.readyState === WebSocket.OPEN && q.uid !== uid);

        if (cleaned.length > 0) {
          const opponent = cleaned.shift()!;
          matchmakingQueue.set(tcLabel, cleaned);

          const code = generateRoomCode();
          const assignHostWhite = Math.random() >= 0.5;
          const whiteData = assignHostWhite ? opponent : { uid, name, elo, ws };
          const blackData = assignHostWhite ? { uid, name, elo, ws } : opponent;

          const room: GameRoom = {
            id: code,
            code,
            timeControlLabel: tcLabel,
            baseSeconds,
            incrementSeconds,
            chess: new Chess(),
            white: { uid: whiteData.uid, name: whiteData.name, elo: whiteData.elo, ws: whiteData.ws, online: true },
            black: { uid: blackData.uid, name: blackData.name, elo: blackData.elo, ws: blackData.ws, online: true },
            whiteMs: baseSeconds * 1000,
            blackMs: baseSeconds * 1000,
            lastTickAt: Date.now(),
            status: 'active',
            winner: 'none',
            resultReason: '',
            lastMove: null,
            moves: [],
            drawOfferFrom: null,
            rematchVotes: new Set(),
            eloDelta: null,
          };
          rooms.set(code, room);
          attachedRoomCode = code;
          broadcastRoom(room);
        } else {
          cleaned.push({ uid, name, elo, ws, timeControlLabel: tcLabel, baseSeconds, incrementSeconds });
          matchmakingQueue.set(tcLabel, cleaned);
          ws.send(JSON.stringify({ type: 'matchmaking:waiting', timeControlLabel: tcLabel }));
        }
        return;
      }

      if (type === 'matchmaking:leave') {
        const uid = String(data.uid || attachedUid || '');
        for (const [key, q] of matchmakingQueue.entries()) {
          matchmakingQueue.set(
            key,
            q.filter((item) => item.uid !== uid && item.ws !== ws)
          );
        }
        return;
      }

      if (type === 'room:create') {
        const uid = String(data.uid || '').slice(0, 128);
        const name = String(data.name || 'Shaxmatchi').slice(0, 80);
        const elo = Math.max(100, Math.min(4000, Number(data.elo) || 1480));
        const tcLabel = String(data.timeControlLabel || '5+0').slice(0, 16);
        const baseSeconds = Math.max(30, Math.min(3600, Number(data.baseSeconds) || 300));
        const incrementSeconds = Math.max(0, Math.min(60, Number(data.incrementSeconds) || 0));
        if (!uid) return;

        const code = generateRoomCode();
        const room: GameRoom = {
          id: code,
          code,
          timeControlLabel: tcLabel,
          baseSeconds,
          incrementSeconds,
          chess: new Chess(),
          white: { uid, name, elo, ws, online: true },
          black: null,
          whiteMs: baseSeconds * 1000,
          blackMs: baseSeconds * 1000,
          lastTickAt: Date.now(),
          status: 'waiting',
          winner: 'none',
          resultReason: '',
          lastMove: null,
          moves: [],
          drawOfferFrom: null,
          rematchVotes: new Set(),
          eloDelta: null,
        };
        rooms.set(code, room);
        attachedRoomCode = code;
        attachedUid = uid;
        broadcastRoom(room);
        return;
      }

      if (type === 'room:join') {
        const code = String(data.code || '').trim().toUpperCase();
        const uid = String(data.uid || '').slice(0, 128);
        const name = String(data.name || 'Mehmon').slice(0, 80);
        const elo = Math.max(100, Math.min(4000, Number(data.elo) || 1480));
        if (!code || !uid) return;

        const room = rooms.get(code);
        if (!room) {
          ws.send(JSON.stringify({ type: 'room:error', message: 'Xona topilmadi yoki muddati tugagan.' }));
          return;
        }

        attachedRoomCode = code;
        attachedUid = uid;

        // Reconnect existing player
        if (room.white && room.white.uid === uid) {
          room.white.ws = ws;
          room.white.online = true;
          broadcastRoom(room);
          return;
        }
        if (room.black && room.black.uid === uid) {
          room.black.ws = ws;
          room.black.online = true;
          broadcastRoom(room);
          return;
        }

        if (!room.black) {
          room.black = { uid, name, elo, ws, online: true };
          room.status = 'active';
          room.lastTickAt = Date.now();
          broadcastRoom(room);
          return;
        }

        ws.send(JSON.stringify({ type: 'room:error', message: 'Bu oʻyin xonasi allaqachon toʻlgan.' }));
        return;
      }

      if (type === 'room:move') {
        const code = String(data.code || attachedRoomCode || '').toUpperCase();
        const uid = String(data.uid || attachedUid || '');
        const from = String(data.from || '') as Square;
        const to = String(data.to || '') as Square;
        const promotion = data.promotion ? String(data.promotion) : undefined;

        const room = rooms.get(code);
        if (!room || room.status !== 'active') return;

        const turn = room.chess.turn();
        const expectedUid = turn === 'w' ? room.white?.uid : room.black?.uid;
        if (!expectedUid || expectedUid !== uid) return;

        try {
          const now = Date.now();
          if (room.moves.length > 0) {
            const elapsed = now - room.lastTickAt;
            if (turn === 'w') room.whiteMs = Math.max(0, room.whiteMs - elapsed);
            else room.blackMs = Math.max(0, room.blackMs - elapsed);
          }
          room.lastTickAt = now;

          const mv = room.chess.move({ from, to, promotion: promotion || 'q' });
          if (!mv) return;

          if (turn === 'w') room.whiteMs += room.incrementSeconds * 1000;
          else room.blackMs += room.incrementSeconds * 1000;

          room.lastMove = { from: mv.from, to: mv.to };
          room.drawOfferFrom = null;
          room.moves.push({
            ply: room.moves.length + 1,
            san: mv.san,
            from: mv.from,
            to: mv.to,
            fen: room.chess.fen(),
          });

          if (room.chess.isCheckmate()) {
            finalizeRoom(room, turn, `Mot! ${turn === 'w' ? 'Oqlar' : 'Qoralar'} gʻalaba qozondi`);
          } else if (room.chess.isStalemate()) {
            finalizeRoom(room, 'draw', 'Pat — durang');
          } else if (room.chess.isDraw() || room.chess.isThreefoldRepetition() || room.chess.isInsufficientMaterial()) {
            finalizeRoom(room, 'draw', 'Durang');
          } else {
            broadcastRoom(room);
          }
        } catch {
          // Illegal move ignored
        }
        return;
      }

      if (type === 'room:resign') {
        const code = String(data.code || attachedRoomCode || '').toUpperCase();
        const uid = String(data.uid || attachedUid || '');
        const room = rooms.get(code);
        if (!room || room.status !== 'active') return;
        if (room.white?.uid === uid) {
          finalizeRoom(room, 'b', 'Oqlar taslim boʻldi');
        } else if (room.black?.uid === uid) {
          finalizeRoom(room, 'w', 'Qoralar taslim boʻldi');
        }
        return;
      }

      if (type === 'room:offer_draw') {
        const code = String(data.code || attachedRoomCode || '').toUpperCase();
        const uid = String(data.uid || attachedUid || '');
        const room = rooms.get(code);
        if (!room || room.status !== 'active') return;
        if (room.white?.uid === uid) room.drawOfferFrom = 'w';
        else if (room.black?.uid === uid) room.drawOfferFrom = 'b';
        broadcastRoom(room);
        return;
      }

      if (type === 'room:accept_draw') {
        const code = String(data.code || attachedRoomCode || '').toUpperCase();
        const uid = String(data.uid || attachedUid || '');
        const room = rooms.get(code);
        if (!room || room.status !== 'active' || !room.drawOfferFrom) return;
        const accepterColor = room.white?.uid === uid ? 'w' : room.black?.uid === uid ? 'b' : null;
        if (accepterColor && accepterColor !== room.drawOfferFrom) {
          finalizeRoom(room, 'draw', 'Tomonlar kelishuviga koʻra durang');
        }
        return;
      }

      if (type === 'room:decline_draw') {
        const code = String(data.code || attachedRoomCode || '').toUpperCase();
        const room = rooms.get(code);
        if (!room || room.status !== 'active') return;
        room.drawOfferFrom = null;
        broadcastRoom(room);
        return;
      }

      if (type === 'room:rematch') {
        const code = String(data.code || attachedRoomCode || '').toUpperCase();
        const uid = String(data.uid || attachedUid || '');
        const room = rooms.get(code);
        if (!room || room.status !== 'finished') return;
        const side = room.white?.uid === uid ? 'w' : room.black?.uid === uid ? 'b' : null;
        if (!side) return;
        room.rematchVotes.add(side);
        if (room.rematchVotes.size === 2) {
          // Swap colors for rematch
          const oldW = room.white;
          room.white = room.black;
          room.black = oldW;
          room.chess = new Chess();
          room.whiteMs = room.baseSeconds * 1000;
          room.blackMs = room.baseSeconds * 1000;
          room.lastTickAt = Date.now();
          room.status = 'active';
          room.winner = 'none';
          room.resultReason = '';
          room.lastMove = null;
          room.moves = [];
          room.drawOfferFrom = null;
          room.rematchVotes.clear();
          room.eloDelta = null;
        }
        broadcastRoom(room);
      }
    });

    ws.on('close', () => {
      // Remove from matchmaking queue
      for (const [key, q] of matchmakingQueue.entries()) {
        matchmakingQueue.set(
          key,
          q.filter((item) => item.ws !== ws)
        );
      }
      // Update presence in room
      if (attachedRoomCode && attachedUid) {
        const room = rooms.get(attachedRoomCode);
        if (room) {
          if (room.white?.uid === attachedUid) room.white.online = false;
          if (room.black?.uid === attachedUid) room.black.online = false;
          broadcastRoom(room);
        }
      }
      broadcastOnlineCount();
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`UZChess server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
