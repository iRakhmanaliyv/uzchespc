import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { MentorBooking, UserStats } from '../types/chess';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface PublicProfileDoc {
  uid: string;
  username: string;
  displayName: string;
  elo: number;
  puzzleRating: number;
  puzzlesSolved: number;
  gamesPlayed: number;
  gamesWon: number;
  avatarColor?: string;
}

export interface SavedGameDoc {
  gameId: string;
  ownerUid: string;
  participantUids: string[];
  whiteName: string;
  blackName: string;
  whiteElo?: number;
  blackElo?: number;
  mode: 'online' | 'bot' | 'local';
  timeControl: string;
  fen: string;
  pgn?: string;
  status: 'active' | 'finished' | 'aborted';
  winner: 'w' | 'b' | 'draw' | 'none';
  resultReason?: string;
  createdAt?: unknown;
}

export async function ensureUserDocuments(
  user: User,
  defaults?: { fullName?: string; username?: string }
): Promise<UserStats> {
  const uid = user.uid;
  const userRef = doc(db, 'users', uid);
  const pubRef = doc(db, 'publicProfiles', uid);

  let existingUser: Record<string, unknown> | null = null;
  let existingPub: Record<string, unknown> | null = null;

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) existingUser = snap.data();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  try {
    const pubSnap = await getDoc(pubRef);
    if (pubSnap.exists()) existingPub = pubSnap.data();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `publicProfiles/${uid}`);
  }

  const email = user.email || 'user@uzchess.uz';
  const rawName = defaults?.fullName || user.displayName || email.split('@')[0] || 'Shaxmatchi';
  const rawUsername = (
    defaults?.username ||
    (existingUser?.username as string | undefined) ||
    email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '_') ||
    `player_${uid.slice(0, 6)}`
  ).slice(0, 32);

  if (!existingUser) {
    try {
      await setDoc(userRef, {
        uid,
        email,
        fullName: rawName.slice(0, 100),
        username: rawUsername,
        completedCourseSteps: [],
        solvedPuzzleIds: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
    }
  }

  // Keep username alias indexed in Express for username login
  try {
    await fetch('/api/auth/register-alias', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: rawUsername.toLowerCase(), email: email.toLowerCase() }),
    });
  } catch {
    // Non-blocking
  }

  if (!existingPub) {
    const initialStats = {
      uid,
      username: rawUsername,
      displayName: rawName.slice(0, 100),
      elo: 1480,
      puzzleRating: 1620,
      puzzlesSolved: 0,
      gamesPlayed: 0,
      gamesWon: 0,
      avatarColor: '#1976E8',
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(pubRef, initialStats);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `publicProfiles/${uid}`);
    }
    return {
      playerName: rawName,
      username: rawUsername,
      email,
      elo: 1480,
      puzzleRating: 1620,
      puzzlesSolved: 0,
      gamesPlayed: 0,
      gamesWon: 0,
      completedCourseSteps: [],
    };
  }

  return {
    playerName: String(existingPub.displayName || rawName),
    username: String(existingPub.username || rawUsername),
    email,
    elo: Number(existingPub.elo || 1480),
    puzzleRating: Number(existingPub.puzzleRating || 1620),
    puzzlesSolved: Number(existingPub.puzzlesSolved || 0),
    gamesPlayed: Number(existingPub.gamesPlayed || 0),
    gamesWon: Number(existingPub.gamesWon || 0),
    completedCourseSteps: Array.isArray(existingUser?.completedCourseSteps)
      ? (existingUser!.completedCourseSteps as string[])
      : [],
  };
}

export async function syncStatsToFirestore(uid: string, stats: UserStats): Promise<void> {
  const pubRef = doc(db, 'publicProfiles', uid);
  try {
    await updateDoc(pubRef, {
      displayName: stats.playerName.slice(0, 100),
      elo: Math.max(100, Math.min(4000, Math.round(stats.elo))),
      puzzleRating: Math.max(100, Math.min(4000, Math.round(stats.puzzleRating))),
      puzzlesSolved: Math.max(0, Math.round(stats.puzzlesSolved)),
      gamesPlayed: Math.max(0, Math.round(stats.gamesPlayed)),
      gamesWon: Math.max(0, Math.round(stats.gamesWon)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${uid}`);
  }

  const userRef = doc(db, 'users', uid);
  try {
    await updateDoc(userRef, {
      completedCourseSteps: stats.completedCourseSteps.slice(0, 50),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function saveGameRecord(
  uid: string,
  payload: Omit<SavedGameDoc, 'ownerUid' | 'createdAt'>
): Promise<void> {
  const gameRef = doc(db, 'games', payload.gameId);
  try {
    await setDoc(gameRef, {
      ...payload,
      ownerUid: uid,
      participantUids: payload.participantUids.slice(0, 2),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `games/${payload.gameId}`);
  }
}

export async function fetchGameHistory(uid: string): Promise<SavedGameDoc[]> {
  try {
    const q = query(
      collection(db, 'games'),
      where('participantUids', 'array-contains', uid),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SavedGameDoc);
  } catch (error) {
    // Fallback without composite index if needed
    try {
      const qSimple = query(
        collection(db, 'games'),
        where('participantUids', 'array-contains', uid),
        limit(25)
      );
      const snap = await getDocs(qSimple);
      return snap.docs.map((d) => d.data() as SavedGameDoc);
    } catch (innerErr) {
      handleFirestoreError(innerErr, OperationType.LIST, 'games');
    }
  }
}

export async function fetchLeaderboard(): Promise<PublicProfileDoc[]> {
  try {
    const q = query(
      collection(db, 'publicProfiles'),
      where('elo', '>=', 100),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as PublicProfileDoc)
      .sort((a, b) => b.elo - a.elo);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'publicProfiles');
  }
}

export async function createMentorBookingInDb(
  uid: string,
  booking: Omit<MentorBooking, 'id' | 'createdAt'>
): Promise<MentorBooking> {
  const id = `bk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const ref = doc(db, 'mentorBookings', id);
  try {
    await setDoc(ref, {
      uid,
      mentorId: booking.mentorId,
      mentorName: booking.mentorName,
      date: booking.date,
      timeSlot: booking.timeSlot,
      studentName: booking.studentName,
      phone: booking.phone,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `mentorBookings/${id}`);
  }

  return {
    ...booking,
    id,
    createdAt: new Date().toISOString(),
  };
}

export async function fetchMentorBookingsInDb(uid: string): Promise<MentorBooking[]> {
  try {
    const q = query(
      collection(db, 'mentorBookings'),
      where('uid', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        mentorId: String(data.mentorId || ''),
        mentorName: String(data.mentorName || ''),
        date: String(data.date || ''),
        timeSlot: String(data.timeSlot || ''),
        studentName: String(data.studentName || ''),
        phone: String(data.phone || ''),
        createdAt: new Date().toISOString(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'mentorBookings');
  }
}
