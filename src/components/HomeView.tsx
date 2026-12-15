import React from 'react';
import {
  Award,
  BookOpen,
  ChevronRight,
  Clock,
  Cpu,
  Globe,
  Play,
  Puzzle,
  Swords,
  Trophy,
} from 'lucide-react';
import { ANALYSES, ASSETS, MENTORS, NEWS, VIDEO_COURSES } from '../data/uzchessData';
import { AppTab, UserStats } from '../types/chess';

interface HomeViewProps {
  stats: UserStats;
  onNavigate: (tab: AppTab) => void;
  onOpenOnlineArena: () => void;
  onOpenAnalysis: (analysisId: string) => void;
  onSelectMentor: (mentorId: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  stats,
  onNavigate,
  onOpenOnlineArena,
  onOpenAnalysis,
  onSelectMentor,
}) => {
  const featuredCourse = VIDEO_COURSES[0];
  const completedCount = stats.completedCourseSteps.length;
  const courseProgressPct = Math.max(
    10,
    Math.round((completedCount / featuredCourse.steps.length) * 100)
  );
  const winRate =
    stats.gamesPlayed > 0 ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Featured Active Course Hero Card */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 border border-slate-200 dark:border-slate-700">
                <img
                  src={ASSETS.boburPortrait}
                  alt="Bobur Sattorov"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 space-y-2">
                <p className="text-xs font-semibold text-[#1976E8]">Davom etayotgan kurs</p>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-snug text-balance">
                  {featuredCourse.title}
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {featuredCourse.instructor} · {featuredCourse.totalLessons} ta dars · {featuredCourse.durationLabel}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                <span>Oʻzlashtirish jarayoni</span>
                <span className="font-mono-tabular text-slate-900 dark:text-white">{courseProgressPct}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  style={{ width: `${courseProgressPct}%` }}
                  className="h-full bg-[#1976E8] rounded-full transition-all duration-300"
                />
              </div>
              <div className="pt-1 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('courses')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1976E8] hover:bg-[#1460C2] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Darsni davom ettirish</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenOnlineArena}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#12243F] hover:bg-[#1A3358] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Globe className="w-4 h-4" />
                  <span>Onlayn 1v1</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('play')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Swords className="w-4 h-4" />
                  <span>Partiya boshlash</span>
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[220px] bg-[#12243F]">
            <img
              src={ASSETS.heroBanner}
              alt="UzChess Cup Toshkent turnir zali"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#12243F] via-[#12243F]/45 to-transparent p-6 flex flex-col justify-end">
              <p className="text-xs font-medium text-blue-200">Milliy Shaxmat Platformasi</p>
              <p className="mt-1 text-lg font-bold text-white leading-snug">
                Shaxmatda oʻsish uchun video darslar, mentorlar va onlayn bellashuvlar — bir joyda
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Foydalanuvchining statistikasi Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#1976E8] flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">ELO reytingi</p>
            <p className="text-lg font-bold font-mono-tabular text-slate-900 dark:text-white">
              {stats.elo}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center shrink-0">
            <Puzzle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Mashq reytingi</p>
            <p className="text-lg font-bold font-mono-tabular text-slate-900 dark:text-white">
              {stats.puzzleRating}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 flex items-center justify-center shrink-0">
            <Swords className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Partiyalar soni</p>
            <p className="text-lg font-bold font-mono-tabular text-slate-900 dark:text-white">
              {stats.gamesPlayed}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Gʻalabalar</p>
            <p className="text-lg font-bold font-mono-tabular text-slate-900 dark:text-white">
              {stats.gamesWon} ({winRate}%)
            </p>
          </div>
        </div>
      </section>

      {/* Quick Action Mode Cards */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('bots')}
          className="group text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#1976E8] transition-colors cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1976E8] flex items-center justify-center mb-3">
            <Cpu className="w-5 h-5" />
          </div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#1976E8] transition-colors">
            AI Botlar
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            UzChess Cup Masters bilan bellashing
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('puzzles')}
          className="group text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#1976E8] transition-colors cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center mb-3">
            <Puzzle className="w-5 h-5" />
          </div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#1976E8] transition-colors">
            Boshqotirmalar
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {stats.puzzlesSolved} ta yechilgan masala
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('clock')}
          className="group text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#1976E8] transition-colors cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center mb-3">
            <Clock className="w-5 h-5" />
          </div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#1976E8] transition-colors">
            Shaxmat soati
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Jonli oʻyinlar uchun zamonaviy soat
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('library')}
          className="group text-left p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#1976E8] transition-colors cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 flex items-center justify-center mb-3">
            <BookOpen className="w-5 h-5" />
          </div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#1976E8] transition-colors">
            Kutubxona
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Nazariya, FIDE qoidalari va kitoblar
          </p>
        </button>
      </section>

      {/* Main 2-column content: Mentorlar ro'yxati + Tahlillar & Yangiliklar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Mentorlar ro'yxati */}
        <section className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Mentorlar roʻyxati
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('mentors')}
              className="text-xs font-semibold text-[#1976E8] hover:underline cursor-pointer"
            >
              Barchasi
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {MENTORS.slice(0, 4).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMentor(m.id)}
                className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 -mx-2 px-2 rounded-xl transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {m.image ? (
                    <img
                      src={m.image}
                      alt={m.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                    />
                  ) : (
                    <div
                      style={{ backgroundColor: m.accentColor }}
                      className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0"
                    >
                      {m.initials}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {m.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono-tabular">
                      Tajriba: {m.experienceYears} yil · ELO: {m.elo}
                    </p>
                  </div>
                </div>
                <span className="text-xs sm:text-sm font-bold text-[#1976E8] font-mono-tabular whitespace-nowrap shrink-0">
                  {m.priceUzs.toLocaleString('uz-UZ')} UZS
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('clock')}
            className="mt-5 w-full flex items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#12243F] text-amber-400 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">Shaxmat soati</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Jonli oʻyinlar uchun qulay va chiroyli soat
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </button>
        </section>

        {/* Right: Tahlillar & Yangiliklar */}
        <div className="lg:col-span-6 space-y-6">
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Tahlillar
              </h2>
              <button
                type="button"
                onClick={() => onOpenAnalysis(ANALYSES[0].id)}
                className="text-xs font-semibold text-[#1976E8] hover:underline cursor-pointer"
              >
                Barchasi
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {ANALYSES.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onOpenAnalysis(a.id)}
                  className="group text-left rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 hover:border-[#1976E8] transition-colors cursor-pointer bg-slate-50 dark:bg-slate-800/40"
                >
                  <div className="aspect-[16/9] w-full bg-[#12243F] relative overflow-hidden">
                    {a.thumbnail && (
                      <img
                        src={a.thumbnail}
                        alt={a.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex items-end p-3">
                      <span className="text-[11px] font-semibold text-white">
                        {a.whitePlayer} ({a.whiteElo}) vs {a.blackPlayer}
                      </span>
                    </div>
                  </div>
                  <div className="p-3.5">
                    <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-2">
                      {a.title}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {a.event} · {a.result}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
              Yangiliklar
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {NEWS.map((item) => (
                <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    {item.category} · {item.date} · {item.readTime}
                  </p>
                  <h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-white leading-snug">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.summary}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
