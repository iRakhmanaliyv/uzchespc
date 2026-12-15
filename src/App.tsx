import { useCallback, useEffect, useState } from 'react';
import { Color } from 'chess.js';
import { onAuthStateChanged } from 'firebase/auth';
import { Download, LogIn, Swords, User as UserIcon } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { BotsView } from './components/BotsView';
import { BrandLogo } from './components/BrandLogo';
import { ClockView } from './components/ClockView';
import { CoursesView } from './components/CoursesView';
import { HomeView } from './components/HomeView';
import { InstallModal } from './components/InstallModal';
import { LibraryView } from './components/LibraryView';
import { MentorsView } from './components/MentorsView';
import { PlayArenaView } from './components/PlayArenaView';
import { ProfileModal } from './components/ProfileModal';
import { PuzzlesView } from './components/PuzzlesView';
import { Sidebar } from './components/Sidebar';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import {
  createMentorBookingInDb,
  ensureUserDocuments,
  fetchMentorBookingsInDb,
  saveGameRecord,
  syncStatsToFirestore,
} from './lib/dbService';
import { auth, logoutUser, testFirestoreConnection } from './lib/firebase';
import { AppTab, BoardTheme, MentorBooking, OnlineRoomState, UserStats } from './types/chess';
import { sound } from './utils/sound';

const STATS_KEY = 'uzchess_pc_stats_v1';
const BOOKINGS_KEY = 'uzchess_pc_bookings_v1';
const PREFS_KEY = 'uzchess_pc_prefs_v1';

const DEFAULT_STATS: UserStats = {
  playerName: 'Shaxmatchi',
  elo: 1480,
  puzzleRating: 1620,
  puzzlesSolved: 12,
  gamesPlayed: 0,
  gamesWon: 0,
  completedCourseSteps: [],
};

const TAB_TITLES: Record<AppTab, string> = {
  home: 'Asosiy sahifa',
  play: "O'ynash",
  bots: 'Shaxmat AI',
  puzzles: 'Boshqotirma',
  clock: 'Shaxmat soati',
  courses: 'Darslar va tahlil',
  mentors: 'Mentorlar',
  library: 'Kutubxona',
};

function getInitialRoomParam(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const room = params.get('room')?.trim().toUpperCase();
    return room && /^[A-Z0-9]{4,10}$/.test(room) ? room : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [initialRoomCode, setInitialRoomCode] = useState<string | null>(() => getInitialRoomParam());
  const [activeTab, setActiveTab] = useState<AppTab>(() => (getInitialRoomParam() ? 'play' : 'home'));
  const [requestedPlayMode, setRequestedPlayMode] = useState<'bot' | 'online' | 'local' | null>(null);
  const [selectedBotId, setSelectedBotId] = useState<string>('nodirbek-abdusattorov');
  const [playerColorPref, setPlayerColorPref] = useState<Color>('w');
  const [selectedAnalysisId, setSelectedAnalysisId] = useState<string | null>(null);
  const [selectedMentorId, setSelectedMentorId] = useState<string | null>(null);
  const [showInstallModal, setShowInstallModal] = useState<boolean>(false);

  // Auth & Profile Modals
  const [currentUid, setCurrentUid] = useState<string | null>(null);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showProfileModal, setShowProfileModal] = useState<boolean>(false);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(PREFS_KEY);
      return saved ? !!JSON.parse(saved).darkMode : false;
    } catch {
      return false;
    }
  });

  const [boardTheme, setBoardTheme] = useState<BoardTheme>(() => {
    try {
      const saved = localStorage.getItem(PREFS_KEY);
      return saved?.includes('boardTheme') ? JSON.parse(saved).boardTheme : 'uzchess';
    } catch {
      return 'uzchess';
    }
  });

  const [muted, setMuted] = useState<boolean>(false);

  const [stats, setStats] = useState<UserStats>(() => {
    try {
      const raw = localStorage.getItem(STATS_KEY);
      return raw ? { ...DEFAULT_STATS, ...JSON.parse(raw) } : DEFAULT_STATS;
    } catch {
      return DEFAULT_STATS;
    }
  });

  const [bookings, setBookings] = useState<MentorBooking[]>(() => {
    try {
      const raw = localStorage.getItem(BOOKINGS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const { isInstallable, isInstalled, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  // Verify Firestore connection on boot
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUid(user.uid);
        try {
          const [loadedStats, dbBookings] = await Promise.all([
            ensureUserDocuments(user),
            fetchMentorBookingsInDb(user.uid).catch(() => []),
          ]);
          setStats(loadedStats);
          setBookings(dbBookings);
        } catch {
          // Keep current state if temporary network glitch
        }
      } else {
        setCurrentUid(null);
        try {
          const rawStats = localStorage.getItem(STATS_KEY);
          setStats(rawStats ? { ...DEFAULT_STATS, ...JSON.parse(rawStats) } : DEFAULT_STATS);
          const rawBookings = localStorage.getItem(BOOKINGS_KEY);
          setBookings(rawBookings ? JSON.parse(rawBookings) : []);
        } catch {
          setStats(DEFAULT_STATS);
          setBookings([]);
        }
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');

    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ darkMode, boardTheme }));
    } catch {
      // Ignore storage error
    }
  }, [darkMode, boardTheme]);

  useEffect(() => {
    if (currentUid) return;
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    } catch {
      // Ignore
    }
  }, [stats, currentUid]);

  useEffect(() => {
    if (currentUid) return;
    try {
      localStorage.setItem(BOOKINGS_KEY, JSON.stringify(bookings));
    } catch {
      // Ignore
    }
  }, [bookings, currentUid]);

  const persistStats = useCallback(
    (nextStats: UserStats) => {
      if (currentUid) {
        void syncStatsToFirestore(currentUid, nextStats).catch(() => {});
      }
    },
    [currentUid]
  );

  const handleToggleMute = () => {
    const next = !muted;
    sound.muted = next;
    setMuted(next);
  };

  const handleStartGameWithBot = (botId: string, color: Color) => {
    setSelectedBotId(botId);
    setPlayerColorPref(color);
    setRequestedPlayMode('bot');
    setActiveTab('play');
  };

  const handleBotGameResult = useCallback(
    (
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
    ) => {
      setStats((prev) => {
        const next: UserStats = {
          ...prev,
          gamesPlayed: prev.gamesPlayed + 1,
          gamesWon: prev.gamesWon + (won ? 1 : 0),
          elo: Math.max(
            100,
            Math.min(4000, prev.elo + (won ? 12 : isDraw ? 0 : -6))
          ),
        };
        persistStats(next);
        return next;
      });

      if (currentUid) {
        const gameId = `bot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const winnerSide: 'w' | 'b' | 'draw' = isDraw
          ? 'draw'
          : won
          ? details.playerColor
          : details.playerColor === 'w'
          ? 'b'
          : 'w';

        void saveGameRecord(currentUid, {
          gameId,
          participantUids: [currentUid],
          whiteName: details.playerColor === 'w' ? stats.playerName : details.botName,
          blackName: details.playerColor === 'b' ? stats.playerName : details.botName,
          whiteElo: Math.max(
            100,
            Math.min(4000, Math.round(details.playerColor === 'w' ? stats.elo : details.botElo))
          ),
          blackElo: Math.max(
            100,
            Math.min(4000, Math.round(details.playerColor === 'b' ? stats.elo : details.botElo))
          ),
          mode: 'bot',
          timeControl: details.timeControl,
          fen: details.fen.slice(0, 190),
          pgn: details.pgn.slice(0, 9800),
          status: 'finished',
          winner: winnerSide,
          resultReason: details.reason.slice(0, 115),
        }).catch(() => {});
      }
    },
    [currentUid, persistStats, stats.elo, stats.playerName]
  );

  const handleOnlineGameFinished = useCallback(
    (room: OnlineRoomState, myColor: Color) => {
      const won = room.winner === myColor;
      const delta = room.eloDelta
        ? myColor === 'w'
          ? room.eloDelta.white
          : room.eloDelta.black
        : 0;

      setStats((prev) => {
        const next: UserStats = {
          ...prev,
          gamesPlayed: prev.gamesPlayed + 1,
          gamesWon: prev.gamesWon + (won ? 1 : 0),
          elo: Math.max(100, Math.min(4000, prev.elo + delta)),
        };
        persistStats(next);
        return next;
      });

      if (currentUid) {
        const rawParticipants = [room.white?.uid, room.black?.uid].filter(
          (id): id is string => !!id && id !== currentUid && !id.startsWith('guest_')
        );
        const participantUids = [currentUid, ...rawParticipants].slice(0, 2);
        const gameId = `onl_${room.code}_${Date.now()}`;

        void saveGameRecord(currentUid, {
          gameId,
          participantUids,
          whiteName: (room.white?.name || 'Oqlar').slice(0, 95),
          blackName: (room.black?.name || 'Qoralar').slice(0, 95),
          whiteElo: Math.max(100, Math.min(4000, Math.round(room.white?.elo || 1480))),
          blackElo: Math.max(100, Math.min(4000, Math.round(room.black?.elo || 1480))),
          mode: 'online',
          timeControl: room.timeControlLabel.slice(0, 18),
          fen: room.fen.slice(0, 190),
          pgn: (room.pgn || '').slice(0, 9800),
          status: 'finished',
          winner: room.winner,
          resultReason: (room.resultReason || 'Partiya yakunlandi').slice(0, 115),
        }).catch(() => {});
      }
    },
    [currentUid, persistStats]
  );

  const handlePuzzleSolved = (_puzzleId: string, ratingGain: number) => {
    setStats((prev) => {
      const next: UserStats = {
        ...prev,
        puzzlesSolved: prev.puzzlesSolved + 1,
        puzzleRating: Math.max(100, Math.min(4000, prev.puzzleRating + ratingGain)),
      };
      persistStats(next);
      return next;
    });
  };

  const handleCompleteCourseStep = (stepKey: string) => {
    setStats((prev) => {
      if (prev.completedCourseSteps.includes(stepKey)) return prev;
      const next: UserStats = {
        ...prev,
        completedCourseSteps: [...prev.completedCourseSteps, stepKey],
      };
      persistStats(next);
      return next;
    });
  };

  const handleBookMentor = (booking: Omit<MentorBooking, 'id' | 'createdAt'>) => {
    if (currentUid) {
      void createMentorBookingInDb(currentUid, booking)
        .then((saved) => {
          setBookings((prev) => [saved, ...prev]);
        })
        .catch(() => {
          const fallback: MentorBooking = {
            ...booking,
            id: `bk_${Date.now()}`,
            createdAt: new Date().toISOString(),
          };
          setBookings((prev) => [fallback, ...prev]);
        });
      return;
    }

    const entry: MentorBooking = {
      ...booking,
      id: `bk_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setBookings((prev) => [entry, ...prev]);
  };

  const handleClearInitialRoomCode = useCallback(() => {
    setInitialRoomCode(null);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('room')) {
        url.searchParams.delete('room');
        window.history.replaceState({}, '', url.pathname + url.search);
      }
    } catch {
      // Ignore
    }
  }, []);

  const handleClearRequestedMode = useCallback(() => {
    setRequestedPlayMode(null);
  }, []);

  return (
    <div className="min-h-screen flex bg-[#F3F5F9] dark:bg-[#0C1524] text-slate-900 dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (tab !== 'courses') setSelectedAnalysisId(null);
          if (tab !== 'mentors') setSelectedMentorId(null);
          setActiveTab(tab);
        }}
        stats={stats}
        isSignedIn={!!currentUid}
        onOpenAuth={() => setShowAuthModal(true)}
        onOpenProfile={() => setShowProfileModal(true)}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        muted={muted}
        onToggleMute={handleToggleMute}
        boardTheme={boardTheme}
        onChangeBoardTheme={setBoardTheme}
        onOpenInstallModal={() => setShowInstallModal(true)}
        isInstalled={isInstalled}
      />

      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        {/* Clean 3-Zone Top Bar */}
        <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-5 sm:px-8 py-3.5 flex items-center justify-between gap-8">
          <div className="flex items-center gap-4 min-w-0">
            <div className="lg:hidden">
              <BrandLogo variant={darkMode ? 'light' : 'dark'} compact />
            </div>
            <span className="hidden lg:inline text-base font-bold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
              {TAB_TITLES[activeTab]}
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => setActiveTab('bots')}
              className="hover:text-[#1976E8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              AI Botlar
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('puzzles')}
              className="hover:text-[#1976E8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Boshqotirma
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('clock')}
              className="hover:text-[#1976E8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Soat
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('mentors')}
              className="hover:text-[#1976E8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Mentorlar
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('library')}
              className="hover:text-[#1976E8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Kutubxona
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {!isInstalled && (
              <button
                type="button"
                onClick={async () => {
                  if (isInstallable) {
                    await install();
                  } else {
                    setShowInstallModal(true);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-[#1976E8] text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#1976E8]" />
                <span className="hidden sm:inline">PC ilovani yuklash</span>
                <span className="sm:hidden">Oʻrnatish</span>
              </button>
            )}

            {currentUid ? (
              <button
                type="button"
                onClick={() => setShowProfileModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#1976E8] text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserIcon className="w-3.5 h-3.5 text-[#1976E8]" />
                <span className="hidden sm:inline">
                  {stats.username ? `@${stats.username}` : stats.playerName}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#1976E8] text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-[#1976E8]" />
                <span>Kirish</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('play')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1976E8] hover:bg-[#1460C2] text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Swords className="w-3.5 h-3.5" />
              <span>Yangi oʻyin</span>
            </button>
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {activeTab === 'home' && (
            <HomeView
              stats={stats}
              onNavigate={(tab) => setActiveTab(tab)}
              onOpenOnlineArena={() => {
                setRequestedPlayMode('online');
                setActiveTab('play');
              }}
              onOpenAnalysis={(id) => {
                setSelectedAnalysisId(id);
                setActiveTab('courses');
              }}
              onSelectMentor={(id) => {
                setSelectedMentorId(id);
                setActiveTab('mentors');
              }}
            />
          )}

          {activeTab === 'play' && (
            <PlayArenaView
              boardTheme={boardTheme}
              selectedBotId={selectedBotId}
              playerColorPref={playerColorPref}
              playerName={stats.playerName}
              playerElo={stats.elo}
              currentUid={currentUid}
              initialRoomCode={initialRoomCode}
              onClearInitialRoomCode={handleClearInitialRoomCode}
              requestedMode={requestedPlayMode}
              onClearRequestedMode={handleClearRequestedMode}
              onBotGameResult={handleBotGameResult}
              onOnlineGameFinished={handleOnlineGameFinished}
              onOpenBots={() => setActiveTab('bots')}
              onOpenAuth={() => setShowAuthModal(true)}
            />
          )}

          {activeTab === 'bots' && (
            <BotsView
              selectedBotId={selectedBotId}
              onStartGameWithBot={handleStartGameWithBot}
            />
          )}

          {activeTab === 'puzzles' && (
            <PuzzlesView
              boardTheme={boardTheme}
              puzzleRating={stats.puzzleRating}
              puzzlesSolved={stats.puzzlesSolved}
              onPuzzleSolved={handlePuzzleSolved}
            />
          )}

          {activeTab === 'clock' && <ClockView />}

          {activeTab === 'courses' && (
            <CoursesView
              boardTheme={boardTheme}
              initialAnalysisId={selectedAnalysisId}
              completedSteps={stats.completedCourseSteps}
              onCompleteCourseStep={handleCompleteCourseStep}
            />
          )}

          {activeTab === 'mentors' && (
            <MentorsView
              initialMentorId={selectedMentorId}
              bookings={bookings}
              onBookMentor={handleBookMentor}
            />
          )}

          {activeTab === 'library' && <LibraryView boardTheme={boardTheme} />}
        </main>
      </div>

      {!isOnline && (
        <div className="fixed bottom-20 lg:bottom-5 left-5 z-50 rounded-xl bg-amber-600 text-white px-4 py-2 text-xs font-semibold shadow-lg">
          Oflayn rejim — ilova keshlangan maʼlumotlar bilan ishlamoqda
        </div>
      )}

      <AuthModal
        open={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onAuthenticated={(uid, nextStats) => {
          setCurrentUid(uid);
          setStats(nextStats);
        }}
      />

      <ProfileModal
        open={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        uid={currentUid}
        stats={stats}
        onLogout={logoutUser}
      />

      <InstallModal
        open={showInstallModal}
        onClose={() => setShowInstallModal(false)}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        onTriggerNativeInstall={install}
      />
    </div>
  );
}
