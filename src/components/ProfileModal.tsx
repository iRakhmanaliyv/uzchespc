import React, { useEffect, useState } from 'react';
import { Award, History, LogOut, Trophy, User as UserIcon, X } from 'lucide-react';
import { fetchGameHistory, fetchLeaderboard, PublicProfileDoc, SavedGameDoc } from '../lib/dbService';
import { UserStats } from '../types/chess';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  uid: string | null;
  stats: UserStats;
  onLogout: () => Promise<void>;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  onClose,
  uid,
  stats,
  onLogout,
}) => {
  const [tab, setTab] = useState<'overview' | 'history' | 'leaderboard'>('overview');
  const [games, setGames] = useState<SavedGameDoc[]>([]);
  const [leaders, setLeaders] = useState<PublicProfileDoc[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !uid) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetchGameHistory(uid).catch(() => []),
      fetchLeaderboard().catch(() => []),
    ]).then(([g, l]) => {
      if (cancelled) return;
      setGames(g);
      setLeaders(l);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [open, uid]);

  if (!open) return null;

  const winRate =
    stats.gamesPlayed > 0 ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="bg-[#12243F] px-6 py-5 flex items-center justify-between text-white">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#1976E8] flex items-center justify-center font-bold text-lg">
              {stats.playerName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2 className="text-lg font-bold">{stats.playerName}</h2>
              <p className="text-xs text-slate-300 font-mono-tabular">
                @{stats.username || 'shaxmatchi'} {stats.email ? `· ${stats.email}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="p-2 rounded-lg text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setTab('overview')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'overview'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>Statistika</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'history'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Oʻyinlar tarixi</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('leaderboard')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'leaderboard'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Reyting jadvali</span>
            </button>
          </div>

          {tab === 'overview' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <p className="text-xs text-slate-500 dark:text-slate-400">ELO Reyting</p>
                <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#1976E8]">
                  {stats.elo}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <p className="text-xs text-slate-500 dark:text-slate-400">Mashq reytingi</p>
                <p className="mt-1 text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
                  {stats.puzzleRating}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <p className="text-xs text-slate-500 dark:text-slate-400">Partiyalar</p>
                <p className="mt-1 text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
                  {stats.gamesPlayed}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <p className="text-xs text-slate-500 dark:text-slate-400">Gʻalaba %</p>
                <p className="mt-1 text-2xl font-bold font-mono-tabular text-emerald-600">
                  {winRate}%
                </p>
              </div>
            </div>
          )}

          {tab === 'history' && (
            <div className="max-h-72 overflow-y-auto space-y-2">
              {loading ? (
                <p className="text-xs text-slate-500 py-8 text-center">Yuklanmoqda...</p>
              ) : games.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  Hozircha saqlangan partiyalar yoʻq.
                </p>
              ) : (
                games.map((g) => (
                  <div
                    key={g.gameId}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-4 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {g.whiteName} vs {g.blackName}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                        {g.mode === 'online' ? 'Onlayn 1v1' : g.mode === 'bot' ? 'AI Bot' : '1v1'} ·{' '}
                        {g.timeControl} · {g.resultReason || g.status}
                      </p>
                    </div>
                    <span className="font-mono-tabular font-bold text-[#1976E8] shrink-0">
                      {g.winner === 'w' ? '1 - 0' : g.winner === 'b' ? '0 - 1' : g.winner === 'draw' ? '½ - ½' : '*'}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'leaderboard' && (
            <div className="max-h-72 overflow-y-auto space-y-2">
              {loading ? (
                <p className="text-xs text-slate-500 py-8 text-center">Yuklanmoqda...</p>
              ) : leaders.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  Reyting jadvali boʻsh.
                </p>
              ) : (
                leaders.map((p, idx) => (
                  <div
                    key={p.uid}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 text-center font-mono-tabular font-bold text-slate-500">
                        {idx + 1}
                      </span>
                      <Award className="w-4 h-4 text-amber-500" />
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white">{p.displayName}</p>
                        <p className="text-[11px] text-slate-500 font-mono-tabular">@{p.username}</p>
                      </div>
                    </div>
                    <span className="font-mono-tabular font-bold text-[#1976E8]">
                      {p.elo} ELO
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <button
              type="button"
              onClick={async () => {
                await onLogout();
                onClose();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-300 text-xs font-bold transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Hisobdan chiqish</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Yopish
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
