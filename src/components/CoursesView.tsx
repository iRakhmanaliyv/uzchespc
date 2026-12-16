import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, PieceSymbol, Square } from 'chess.js';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileUp,
  GraduationCap,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { ANALYSES, VIDEO_COURSES } from '../data/uzchessData';
import { BoardTheme, GameAnalysis } from '../types/chess';
import { evaluateBoard } from '../utils/chessEngine';
import { sound } from '../utils/sound';
import { ChessBoard } from './ChessBoard';
import { EvalBar } from './EvalBar';

interface CoursesViewProps {
  boardTheme: BoardTheme;
  initialAnalysisId?: string | null;
  completedSteps: string[];
  onCompleteCourseStep: (stepKey: string) => void;
}

export const CoursesView: React.FC<CoursesViewProps> = ({
  boardTheme,
  initialAnalysisId,
  completedSteps,
  onCompleteCourseStep,
}) => {
  const [subTab, setSubTab] = useState<'courses' | 'analyses'>(
    initialAnalysisId ? 'analyses' : 'courses'
  );

  // Course state
  const course = VIDEO_COURSES[0];
  const [lessonIdx, setLessonIdx] = useState<number>(0);
  const currentStep = course.steps[lessonIdx];
  const [lessonFen, setLessonFen] = useState<string>(currentStep.fen);
  const [lessonDone, setLessonDone] = useState<boolean>(false);
  const [lessonFeedback, setLessonFeedback] = useState<string | null>(null);

  useEffect(() => {
    setLessonFen(currentStep.fen);
    setLessonDone(false);
    setLessonFeedback(null);
  }, [lessonIdx, currentStep.fen]);

  const isStepCompleted = lessonDone || completedSteps.includes(`${course.id}-${lessonIdx}`);
  const lessonTurn = useMemo(() => new Chess(lessonFen).turn(), [lessonFen]);

  // Analysis & PGN import state
  const [importedAnalyses, setImportedAnalyses] = useState<GameAnalysis[]>([]);
  const allAnalyses = useMemo(
    () => [...importedAnalyses, ...ANALYSES],
    [importedAnalyses]
  );

  const [selectedAnalysisId, setSelectedAnalysisId] = useState<string>(
    initialAnalysisId || ANALYSES[0].id
  );
  const analysis = useMemo(
    () => allAnalyses.find((a) => a.id === selectedAnalysisId) || allAnalyses[0],
    [allAnalyses, selectedAnalysisId]
  );
  const [ply, setPly] = useState<number>(0);

  const [showPgnImport, setShowPgnImport] = useState<boolean>(false);
  const [pgnInput, setPgnInput] = useState<string>('');
  const [pgnError, setPgnError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialAnalysisId) {
      setSubTab('analyses');
      setSelectedAnalysisId(initialAnalysisId);
      setPly(0);
    }
  }, [initialAnalysisId]);

  const analysisState = useMemo(() => {
    const c = new Chess();
    let lastMove: { from: string; to: string } | null = null;
    for (let i = 0; i < ply && i < analysis.pgnMoves.length; i++) {
      try {
        const mv = c.move(analysis.pgnMoves[i]);
        if (mv) lastMove = { from: mv.from, to: mv.to };
      } catch {
        break;
      }
    }
    return {
      fen: c.fen(),
      evalScore: evaluateBoard(c),
      lastMove,
    };
  }, [analysis, ply]);

  // Keyboard arrow navigation in Analysis tab
  useEffect(() => {
    if (subTab !== 'analyses') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;
      if (e.key === 'ArrowRight') {
        setPly((p) => Math.min(analysis.pgnMoves.length, p + 1));
      } else if (e.key === 'ArrowLeft') {
        setPly((p) => Math.max(0, p - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [subTab, analysis.pgnMoves.length]);

  const handleImportPgn = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setPgnError('PGN matnini kiriting yoki fayl yuklang.');
      return;
    }

    const parser = new Chess();
    try {
      parser.loadPgn(trimmed);
    } catch {
      setPgnError('PGN formati notoʻgʻri. Iltimos, yaroqli PGN kiriting.');
      return;
    }

    const moves = parser.history();
    if (moves.length === 0) {
      setPgnError('PGN tarkibida birorta ham yurish topilmadi.');
      return;
    }

    const headers = parser.getHeaders();
    const white = headers.White || 'Oqlar';
    const black = headers.Black || 'Qoralar';
    const whiteElo = Number(headers.WhiteElo) || 2000;
    const blackElo = Number(headers.BlackElo) || 2000;
    const event = headers.Event || 'Import qilingan PGN';
    const result = headers.Result || '*';

    const newItem: GameAnalysis = {
      id: `pgn_${Date.now()}`,
      title: `${white} — ${black}`,
      whitePlayer: white,
      whiteElo,
      blackPlayer: black,
      blackElo,
      event,
      result,
      pgnMoves: moves,
      comments: {
        0: 'Partiya muvaffaqiyatli import qilindi. Klaviatura strelkalari (← / →) bilan tahlil qiling.',
      },
    };

    setImportedAnalyses((prev) => [newItem, ...prev]);
    setSelectedAnalysisId(newItem.id);
    setPly(0);
    setPgnError(null);
    setPgnInput('');
    setShowPgnImport(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setPgnInput(content);
      handleImportPgn(content);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleLessonMove = (from: Square, to: Square, promotion?: PieceSymbol) => {
    const c = new Chess(lessonFen);
    try {
      const mv = c.move({ from, to, promotion: promotion || 'q' });
      if (!mv) return false;

      if (currentStep.taskMoveSan && mv.san === currentStep.taskMoveSan) {
        sound.success();
        setLessonFen(c.fen());
        setLessonDone(true);
        setLessonFeedback(`Ajoyib! ${mv.san} — toʻgʻri topildi.`);
        onCompleteCourseStep(`${course.id}-${lessonIdx}`);
        return true;
      }

      sound.error();
      setLessonFeedback(
        `Yaxshi urinish (${mv.san}), lekin ushbu darsda ${currentStep.taskMoveSan} yurishini sinab koʻring.`
      );
      return false;
    } catch {
      return false;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Darslar va Grossmeyster Tahlillari
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Interaktiv video darslar va dunyo yulduzlarining partiyalarini chuqur oʻrganing
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setSubTab('courses')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              subTab === 'courses'
                ? 'bg-[#1976E8] text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Video darslar
          </button>
          <button
            type="button"
            onClick={() => setSubTab('analyses')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              subTab === 'analyses'
                ? 'bg-[#1976E8] text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Tahlillar (PGN)
          </button>
        </div>
      </div>

      {subTab === 'courses' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-6 flex flex-col items-center">
            <ChessBoard
              fen={lessonFen}
              allowedColor={lessonTurn}
              interactive={!isStepCompleted}
              onMove={handleLessonMove}
              boardTheme={boardTheme}
              sizeClass="w-full max-w-[520px]"
            />
          </div>

          <div className="xl:col-span-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs p-6 space-y-5">
            <div className="flex items-center gap-3.5 border-b border-slate-100 dark:border-slate-800 pb-4">
              {course.thumbnail && (
                <img
                  src={course.thumbnail}
                  alt={course.instructor}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-xl object-cover shrink-0"
                />
              )}
              <div>
                <p className="text-xs font-semibold text-[#1976E8]">{course.instructorTitle}</p>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">{course.title}</h2>
              </div>
            </div>

            {/* Step Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {course.steps.map((st, idx) => {
                const isComplete = completedSteps.includes(`${course.id}-${idx}`);
                return (
                  <button
                    key={st.title}
                    type="button"
                    onClick={() => setLessonIdx(idx)}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      idx === lessonIdx
                        ? 'bg-[#12243F] text-white border-[#12243F]'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {isComplete && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                    <span>{idx + 1}-dars</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-[#1976E8]" />
                <span>{currentStep.title}</span>
              </h3>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {currentStep.explanation}
              </p>
            </div>

            {currentStep.taskMoveSan && (
              <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs text-slate-800 dark:text-slate-200">
                <strong>Amaliy topshiriq:</strong> Taxtada{' '}
                <span className="font-mono-tabular font-bold text-[#1976E8]">
                  {currentStep.taskMoveSan}
                </span>{' '}
                yurishini bajaring.
              </div>
            )}

            {(lessonFeedback || (isStepCompleted && !lessonFeedback)) && (
              <div
                className={`p-3.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-3 ${
                  isStepCompleted
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800'
                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800'
                }`}
              >
                <span>
                  {lessonFeedback ||
                    `Ushbu dars muvaffaqiyatli yakunlangan (${currentStep.taskMoveSan}).`}
                </span>
                {isStepCompleted && (
                  <button
                    type="button"
                    onClick={() => {
                      setLessonFen(currentStep.fen);
                      setLessonDone(false);
                      setLessonFeedback(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 shrink-0 transition-all cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Qayta urinish</span>
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={lessonIdx === 0}
                onClick={() => setLessonIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold disabled:opacity-40 transition-all active:scale-[0.98] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Oldingi</span>
              </button>
              <button
                type="button"
                disabled={lessonIdx >= course.steps.length - 1}
                onClick={() => setLessonIdx((i) => Math.min(course.steps.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1976E8] hover:bg-[#1460C2] text-white text-xs font-semibold disabled:opacity-40 transition-all active:scale-[0.98] cursor-pointer"
              >
                <span>Keyingi dars</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Board + Eval bar */}
          <div className="xl:col-span-7 flex flex-col items-center">
            <div className="w-full max-w-[560px] flex items-stretch gap-3">
              <EvalBar centipawns={analysisState.evalScore} />
              <ChessBoard
                fen={analysisState.fen}
                interactive={false}
                lastMove={analysisState.lastMove}
                boardTheme={boardTheme}
                sizeClass="flex-1"
              />
            </div>

            {/* Playback Controls */}
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPly(0)}
                aria-label="Boshiga"
                className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-[#1976E8] cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPly((p) => Math.max(0, p - 1))}
                aria-label="Oldingi yurish"
                className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-[#1976E8] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPly((p) => Math.min(analysis.pgnMoves.length, p + 1))}
                aria-label="Keyingi yurish"
                className="px-5 py-2.5 rounded-xl bg-[#1976E8] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Keyingi yurish</span>
              </button>
              <button
                type="button"
                onClick={() => setPly(analysis.pgnMoves.length)}
                aria-label="Oxiriga"
                className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-[#1976E8] cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right Panel: Game selector + PGN Import + Move notation + Commentary */}
          <div className="xl:col-span-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {allAnalyses.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setSelectedAnalysisId(a.id);
                      setPly(0);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      a.id === analysis.id
                        ? 'bg-[#12243F] text-white border-[#12243F]'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {a.whitePlayer.split(' ')[0]} vs {a.blackPlayer.split(' ')[0]}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowPgnImport((s) => !s);
                  setPgnError(null);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1976E8] hover:bg-[#1460C2] text-white text-xs font-bold shrink-0 cursor-pointer"
              >
                {showPgnImport ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>PGN yuklash</span>
              </button>
            </div>

            {showPgnImport && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    PGN partiya import qilish
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1976E8] hover:underline cursor-pointer"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    <span>.PGN fayl tanlash</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pgn,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </div>
                <textarea
                  rows={4}
                  value={pgnInput}
                  onChange={(e) => setPgnInput(e.target.value)}
                  placeholder={'[White "Abdusattorov"]\n[Black "Carlsen"]\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 ...'}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#1976E8] text-xs font-mono-tabular"
                />
                {pgnError && (
                  <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                    {pgnError}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowPgnImport(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    Bekor qilish
                  </button>
                  <button
                    type="button"
                    onClick={() => handleImportPgn(pgnInput)}
                    className="px-4 py-1.5 rounded-lg bg-[#1976E8] text-white text-xs font-bold cursor-pointer"
                  >
                    Tahlilga ochish
                  </button>
                </div>
              </div>
            )}

            <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {analysis.title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {analysis.event} · Natija: {analysis.result}
              </p>
            </div>

            {analysis.comments[ply - 1] && (
              <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                {analysis.comments[ply - 1]}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 max-h-[260px] overflow-y-auto p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              {analysis.pgnMoves.map((mv, idx) => (
                <button
                  key={`${mv}-${idx}`}
                  type="button"
                  onClick={() => setPly(idx + 1)}
                  className={`px-2 py-1 rounded text-xs font-mono-tabular font-semibold cursor-pointer ${
                    ply === idx + 1
                      ? 'bg-[#1976E8] text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ` : ''}
                  {mv}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
