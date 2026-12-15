import React from 'react';

interface EvalBarProps {
  centipawns: number; // + white advantage, - black advantage
  orientation?: 'w' | 'b';
}

export const EvalBar: React.FC<EvalBarProps> = ({ centipawns, orientation = 'w' }) => {
  // Clamp centipawns to [-1000, 1000] for smooth sigmoid percentage
  const isMateWhite = centipawns > 90000;
  const isMateBlack = centipawns < -90000;

  let whitePercent = 50;
  if (isMateWhite) {
    whitePercent = 100;
  } else if (isMateBlack) {
    whitePercent = 0;
  } else {
    const clamped = Math.max(-1000, Math.min(1000, centipawns));
    whitePercent = 50 + (50 * (2 / (1 + Math.exp(-0.004 * clamped)) - 1));
  }

  const label = isMateWhite
    ? 'M+'
    : isMateBlack
    ? 'M-'
    : `${centipawns >= 0 ? '+' : ''}${(centipawns / 100).toFixed(1)}`;

  const topIsBlack = orientation === 'w';
  const topHeight = topIsBlack ? 100 - whitePercent : whitePercent;

  return (
    <div
      className="flex flex-col items-center justify-between w-7 h-full min-h-[260px] rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 select-none shrink-0"
      title={`Pozitsiya bahosi: ${label}`}
    >
      <div className="relative w-full h-full flex flex-col">
        <div
          style={{ height: `${topHeight}%` }}
          className={`w-full transition-all duration-300 ease-out ${
            topIsBlack ? 'bg-[#1E293B]' : 'bg-[#F8FAFC]'
          }`}
        />
        <div
          style={{ height: `${100 - topHeight}%` }}
          className={`w-full transition-all duration-300 ease-out ${
            topIsBlack ? 'bg-[#F8FAFC]' : 'bg-[#1E293B]'
          }`}
        />
        <span
          className={`absolute left-1/2 -translate-x-1/2 text-[9px] font-mono-tabular font-bold px-0.5 rounded ${
            whitePercent >= 50
              ? 'bottom-1.5 text-slate-900'
              : 'top-1.5 text-white'
          }`}
        >
          {label}
        </span>
      </div>
    </div>
  );
};
