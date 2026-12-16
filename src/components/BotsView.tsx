import React, { useMemo, useState } from 'react';
import { Color } from 'chess.js';
import { Star, Swords } from 'lucide-react';
import { BOTS } from '../data/uzchessData';
import { BotProfile } from '../types/chess';

interface BotsViewProps {
  selectedBotId: string;
  onStartGameWithBot: (botId: string, playerColor: Color) => void;
}

export const BotsView: React.FC<BotsViewProps> = ({ selectedBotId, onStartGameWithBot }) => {
  const [category, setCategory] = useState<'masters' | 'club'>(
    () => BOTS.find((b) => b.id === selectedBotId)?.category || 'masters'
  );
  const [focusedBotId, setFocusedBotId] = useState<string>(selectedBotId || BOTS[0].id);
  const [sideChoice, setSideChoice] = useState<'w' | 'b' | 'random'>('w');

  const filteredBots = useMemo(
    () => BOTS.filter((b) => b.category === category),
    [category]
  );

  const focusedBot: BotProfile = useMemo(() => {
    return BOTS.find((b) => b.id === focusedBotId) || BOTS[0];
  }, [focusedBotId]);

  const handleStart = () => {
    const chosenColor: Color =
      sideChoice === 'random' ? (Math.random() > 0.5 ? 'w' : 'b') : sideChoice;
    onStartGameWithBot(focusedBot.id, chosenColor);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            AI botlarga qarshi dona suring
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Turli darajadagi botlar va UzChess Cup Masters grossmeysterlariga qarshi bellashing
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setCategory('masters');
              setFocusedBotId(BOTS.find((b) => b.category === 'masters')!.id);
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              category === 'masters'
                ? 'bg-[#1976E8] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            UzChess Cup Masters
          </button>
          <button
            type="button"
            onClick={() => {
              setCategory('club');
              setFocusedBotId(BOTS.find((b) => b.category === 'club')!.id);
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              category === 'club'
                ? 'bg-[#1976E8] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Klub botlari (850–1850)
          </button>
        </div>
      </div>

      {/* 2-Column Showcase + Grid matching Screenshot 3 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Bot Roster Grid (3x3 for Masters) */}
        <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs p-6">
          <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-4">
            {category === 'masters'
              ? "UzChess Cup Masters o'yinchilari"
              : 'Mashgʻulot klub botlari'}
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {filteredBots.map((bot) => {
              const isSelected = bot.id === focusedBot.id;
              return (
                <button
                  key={bot.id}
                  type="button"
                  onClick={() => setFocusedBotId(bot.id)}
                  className={`group rounded-2xl p-3 text-left border-2 transition-all active:scale-[0.98] cursor-pointer ${
                    isSelected
                      ? 'border-[#1976E8] bg-blue-50/40 dark:bg-blue-950/30 shadow-xs'
                      : 'border-slate-100 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30'
                  }`}
                >
                  <div className="aspect-square w-full rounded-xl overflow-hidden mb-3 bg-slate-100 dark:bg-slate-800 relative">
                    {bot.image ? (
                      <img
                        src={bot.image}
                        alt={bot.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        style={{ backgroundColor: bot.accentColor }}
                        className="w-full h-full flex flex-col items-center justify-center text-white"
                      >
                        <span className="text-2xl font-extrabold tracking-tight">
                          {bot.initials}
                        </span>
                        <span className="text-[11px] font-semibold opacity-80 mt-0.5">
                          {bot.title}
                        </span>
                      </div>
                    )}
                  </div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {bot.name}
                  </p>
                  <p className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                    {bot.title} · {bot.elo}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Featured Selected Bot Card + Start Game CTA */}
        <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs p-6 sm:p-8 flex flex-col items-center text-center space-y-5 sticky top-6">
          <div className="w-32 h-32 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs">
            {focusedBot.image ? (
              <img
                src={focusedBot.image}
                alt={focusedBot.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div
                style={{ backgroundColor: focusedBot.accentColor }}
                className="w-full h-full flex flex-col items-center justify-center text-white"
              >
                <span className="text-4xl font-extrabold">{focusedBot.initials}</span>
                <span className="text-xs font-semibold opacity-85 mt-1">{focusedBot.title}</span>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {focusedBot.name}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-sm">
              {focusedBot.description}
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 text-base font-bold text-slate-900 dark:text-white font-mono-tabular">
            <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
            <span>{focusedBot.elo}</span>
          </div>

          <div className="w-full pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3 text-left">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Donalar rangini tanlang
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'w', label: 'Oqlar' },
                  { id: 'random', label: 'Tasodifiy' },
                  { id: 'b', label: 'Qoralar' },
                ] as const
              ).map((side) => (
                <button
                  key={side.id}
                  type="button"
                  onClick={() => setSideChoice(side.id)}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    sideChoice === side.id
                      ? 'bg-[#12243F] text-white border-[#12243F]'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#1976E8]'
                  }`}
                >
                  {side.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleStart}
            className="w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl bg-[#1976E8] hover:bg-[#1460C2] text-white text-sm font-bold transition-all active:scale-[0.98] shadow-sm cursor-pointer"
          >
            <Swords className="w-4 h-4" />
            <span>Oʻyinni boshlash</span>
          </button>
        </div>
      </div>
    </div>
  );
};
