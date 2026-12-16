import React, { useState } from 'react';
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight } from 'lucide-react';
import { BOOKS } from '../data/uzchessData';
import { BoardTheme, ChessBook } from '../types/chess';
import { ChessBoard } from './ChessBoard';

interface LibraryViewProps {
  boardTheme: BoardTheme;
}

export const LibraryView: React.FC<LibraryViewProps> = ({ boardTheme }) => {
  const [selectedBook, setSelectedBook] = useState<ChessBook | null>(null);
  const [chapterIdx, setChapterIdx] = useState<number>(0);

  const openBook = (book: ChessBook) => {
    setSelectedBook(book);
    setChapterIdx(0);
  };

  if (selectedBook) {
    const chapter = selectedBook.chapters[chapterIdx] || selectedBook.chapters[0];

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setSelectedBook(null)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-[#1976E8] transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kutubxonaga qaytish</span>
          </button>

          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {selectedBook.category} · {selectedBook.pagesCount} sahifa ·{' '}
            {selectedBook.isPremium ? 'Premium' : 'Bepul'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Reader Content */}
          <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs p-6 sm:p-8 space-y-6">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
              <p className="text-xs font-semibold text-[#1976E8]">{selectedBook.author}</p>
              <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                {selectedBook.title}
              </h1>
            </div>

            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {chapter.title}
              </h2>
              {chapter.content.map((para, i) => (
                <p
                  key={i}
                  className="text-base text-slate-700 dark:text-slate-300 leading-relaxed"
                >
                  {para}
                </p>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <button
                type="button"
                disabled={chapterIdx === 0}
                onClick={() => setChapterIdx((c) => Math.max(0, c - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Oldingi bob</span>
              </button>

              <span className="text-xs font-mono-tabular text-slate-500">
                {chapterIdx + 1} / {selectedBook.chapters.length}
              </span>

              <button
                type="button"
                disabled={chapterIdx >= selectedBook.chapters.length - 1}
                onClick={() =>
                  setChapterIdx((c) => Math.min(selectedBook.chapters.length - 1, c + 1))
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1976E8] hover:bg-[#1460C2] text-white text-xs font-semibold disabled:opacity-40 transition-all active:scale-[0.98] cursor-pointer"
              >
                <span>Keyingi bob</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Interactive Chess Diagram Sidebar */}
          <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#1976E8]" />
              <span>Bob pozitsiyasi</span>
            </h3>
            {chapter.fen ? (
              <>
                <ChessBoard
                  fen={chapter.fen}
                  interactive={false}
                  boardTheme={boardTheme}
                  sizeClass="w-full"
                />
                {chapter.caption && (
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300 text-center">
                    {chapter.caption}
                  </p>
                )}
              </>
            ) : (
              <div className="p-8 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-center text-xs text-slate-500">
                Ushbu bob nazariy matn va tarixiy maʼlumotlardan iborat.
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Shaxmat kutubxonasi
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Nazariya, taktika, debyut gʻoyalari va FIDE qoidalarini chuqur oʻrganing
        </p>
      </div>

      {/* Books Grid matching Screenshot 7 */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-5">
        {BOOKS.map((book) => (
          <button
            key={book.id}
            type="button"
            onClick={() => openBook(book)}
            className="group text-left flex flex-col cursor-pointer"
          >
            <div className="aspect-[3/4] w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xs relative group-hover:border-[#1976E8] transition-all">
              {book.coverImage ? (
                <>
                  <img
                    src={book.coverImage}
                    alt={book.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent p-3.5 flex flex-col justify-end">
                    <p className="text-sm font-bold text-white leading-tight">{book.title}</p>
                  </div>
                </>
              ) : (
                <div
                  className={`w-full h-full bg-gradient-to-br ${book.coverTheme} p-4 flex flex-col justify-between text-white`}
                >
                  <span className="text-[11px] font-semibold opacity-80">{book.category}</span>
                  <div>
                    <p className="font-brand text-base font-bold leading-snug">{book.title}</p>
                    <p className="mt-1 text-[11px] opacity-80">{book.author}</p>
                  </div>
                </div>
              )}

              {book.isPremium && (
                <span className="absolute bottom-3 left-3 px-2.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-extrabold tracking-wide uppercase">
                  Premium
                </span>
              )}
            </div>

            <h2 className="mt-2.5 text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#1976E8] transition-colors line-clamp-1">
              {book.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {book.author} · {book.category}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
};
