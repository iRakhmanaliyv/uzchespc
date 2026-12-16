import React, { useCallback, useEffect, useState } from 'react';
import { FlipVertical2, Pause, Play, RotateCcw, Settings2 } from 'lucide-react';
import { TIME_CONTROLS } from '../data/uzchessData';
import { TimeControl } from '../types/chess';
import { sound } from '../utils/sound';

function formatClockMs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const ClockView: React.FC = () => {
  const [selectedControl, setSelectedControl] = useState<TimeControl>(TIME_CONTROLS[3]); // 5+0 default
  const [topMs, setTopMs] = useState<number>(300 * 1000);
  const [bottomMs, setBottomMs] = useState<number>(300 * 1000);
  const [topMoves, setTopMoves] = useState<number>(0);
  const [bottomMoves, setBottomMoves] = useState<number>(0);
  const [activeSide, setActiveSide] = useState<'top' | 'bottom' | null>(null);
  const [isPaused, setIsPaused] = useState<boolean>(true);
  const [mirrorTop, setMirrorTop] = useState<boolean>(false);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [customMin, setCustomMin] = useState<number>(5);
  const [customInc, setCustomInc] = useState<number>(3);

  const resetClock = useCallback(
    (baseSec = selectedControl.baseSeconds) => {
      setTopMs(baseSec * 1000);
      setBottomMs(baseSec * 1000);
      setTopMoves(0);
      setBottomMoves(0);
      setActiveSide(null);
      setIsPaused(true);
    },
    [selectedControl.baseSeconds]
  );

  // Tick every 100ms when running
  useEffect(() => {
    if (isPaused || !activeSide) return;

    const interval = window.setInterval(() => {
      if (activeSide === 'top') {
        setTopMs((prev) => {
          if (prev <= 100) {
            sound.gameOver();
            setIsPaused(true);
            return 0;
          }
          return prev - 100;
        });
      } else {
        setBottomMs((prev) => {
          if (prev <= 100) {
            sound.gameOver();
            setIsPaused(true);
            return 0;
          }
          return prev - 100;
        });
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [isPaused, activeSide]);

  const handleTapSide = useCallback(
    (side: 'top' | 'bottom') => {
      if (topMs <= 0 || bottomMs <= 0) return;

      // Start clock if idle
      if (!activeSide) {
        sound.clockPress();
        setActiveSide(side === 'top' ? 'bottom' : 'top');
        setIsPaused(false);
        return;
      }

      if (isPaused) {
        setIsPaused(false);
        return;
      }

      // Only the currently active clock can be tapped to pass turn
      if (activeSide === side) {
        sound.clockPress();
        const incMs = selectedControl.incrementSeconds * 1000;
        if (side === 'top') {
          setTopMs((m) => m + incMs);
          setTopMoves((n) => n + 1);
          setActiveSide('bottom');
        } else {
          setBottomMs((m) => m + incMs);
          setBottomMoves((n) => n + 1);
          setActiveSide('top');
        }
      }
    },
    [activeSide, bottomMs, isPaused, selectedControl.incrementSeconds, topMs]
  );

  // PC Spacebar shortcut to switch clock turn
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (!activeSide) {
          handleTapSide('bottom');
        } else {
          handleTapSide(activeSide);
        }
      } else if (e.key === 'p' || e.key === 'P') {
        if (activeSide) setIsPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSide, handleTapSide]);

  const applyPreset = (tc: TimeControl) => {
    setSelectedControl(tc);
    resetClock(tc.baseSeconds);
    setShowSettings(false);
  };

  const applyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const custom: TimeControl = {
      id: 'custom',
      label: `${customMin}+${customInc}`,
      category: 'Blitz',
      baseSeconds: Math.max(1, customMin) * 60,
      incrementSeconds: Math.max(0, customInc),
    };
    applyPreset(custom);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Zamonaviy shaxmat soati
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Jonli oʻyinlar uchun qulay va chiroyli soat · PC da navbatni almashtirish uchun{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-xs font-mono-tabular font-bold">
              Space
            </kbd>{' '}
            tugmasini bosing
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMirrorTop((m) => !m)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
              mirrorTop
                ? 'bg-[#12243F] text-white border-[#12243F]'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#1976E8]'
            }`}
          >
            <FlipVertical2 className="w-4 h-4" />
            <span>Yuqorini teskari qilish</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSettings((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-[#1976E8] transition-all cursor-pointer"
          >
            <Settings2 className="w-4 h-4" />
            <span>Vaqt ({selectedControl.label})</span>
          </button>
        </div>
      </div>

      {showSettings && (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {TIME_CONTROLS.map((tc) => (
              <button
                key={tc.id}
                type="button"
                onClick={() => applyPreset(tc)}
                className={`px-4 py-2 rounded-xl text-xs font-mono-tabular font-bold transition-all active:scale-[0.98] cursor-pointer ${
                  selectedControl.id === tc.id
                    ? 'bg-[#1976E8] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {tc.label} ({tc.category})
              </button>
            ))}
          </div>

          <form onSubmit={applyCustom} className="flex flex-wrap items-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Daqiqa
              </label>
              <input
                type="number"
                min={1}
                max={180}
                value={customMin}
                onChange={(e) => setCustomMin(Number(e.target.value))}
                className="w-24 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#1976E8] text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Qoʻshiladigan soniya
              </label>
              <input
                type="number"
                min={0}
                max={60}
                value={customInc}
                onChange={(e) => setCustomInc(Number(e.target.value))}
                className="w-24 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#1976E8] text-sm font-mono-tabular"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#12243F] text-white text-xs font-semibold hover:bg-[#1E3558] transition-all active:scale-[0.98] cursor-pointer"
            >
              Qoʻllash
            </button>
          </form>
        </div>
      )}

      {/* Dual Split Clock matching Screenshot 5 */}
      <div className="max-w-3xl mx-auto rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900 relative">
        {/* Top Player Clock (White panel) */}
        <button
          type="button"
          onClick={() => handleTapSide('top')}
          className={`w-full h-56 sm:h-64 flex flex-col items-center justify-center transition-colors cursor-pointer select-none ${
            topMs === 0
              ? 'bg-red-600 text-white'
              : activeSide === 'top'
              ? 'bg-[#1976E8] text-white'
              : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800/60'
          }`}
        >
          <div className={mirrorTop ? 'rotate-180 flex flex-col items-center' : 'flex flex-col items-center'}>
            <span className="font-mono-tabular text-6xl sm:text-7xl font-bold tracking-tight">
              {formatClockMs(topMs)}
            </span>
            <span className="mt-2 text-xs sm:text-sm font-medium opacity-75">
              Yurishlar: {topMoves} · 1-oʻyinchi
            </span>
          </div>
        </button>

        {/* Center Control Floating Bar */}
        <div className="relative z-10 h-0 flex items-center justify-center">
          <div className="flex items-center gap-3 px-4 py-2 rounded-full bg-[#12243F] text-white shadow-xl border border-white/15">
            <button
              type="button"
              onClick={() => {
                if (!activeSide) handleTapSide('bottom');
                else setIsPaused((p) => !p);
              }}
              aria-label={isPaused ? 'Boshlash' : 'Pauza'}
              className="w-10 h-10 rounded-full bg-white text-[#12243F] flex items-center justify-center hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {isPaused ? <Play className="w-4 h-4 fill-current ml-0.5" /> : <Pause className="w-4 h-4 fill-current" />}
            </button>
            <button
              type="button"
              onClick={() => resetClock()}
              aria-label="Qaytadan boshlash"
              className="w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom Player Clock (Vibrant UZChess Blue when active or ready) */}
        <button
          type="button"
          onClick={() => handleTapSide('bottom')}
          className={`w-full h-56 sm:h-64 flex flex-col items-center justify-center transition-colors cursor-pointer select-none border-t border-slate-200 dark:border-slate-800 ${
            bottomMs === 0
              ? 'bg-red-600 text-white'
              : activeSide === 'bottom' || !activeSide
              ? 'bg-[#1976E8] text-white'
              : 'bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white'
          }`}
        >
          <span className="font-mono-tabular text-6xl sm:text-7xl font-bold tracking-tight">
            {formatClockMs(bottomMs)}
          </span>
          <span className="mt-2 text-xs sm:text-sm font-medium opacity-85">
            Yurishlar: {bottomMoves} · 2-oʻyinchi
          </span>
        </button>
      </div>
    </div>
  );
};
