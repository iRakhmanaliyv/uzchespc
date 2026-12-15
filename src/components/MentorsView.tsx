import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Search, X } from 'lucide-react';
import { MENTORS } from '../data/uzchessData';
import { Mentor, MentorBooking } from '../types/chess';

interface MentorsViewProps {
  initialMentorId?: string | null;
  bookings: MentorBooking[];
  onBookMentor: (booking: Omit<MentorBooking, 'id' | 'createdAt'>) => void;
}

export const MentorsView: React.FC<MentorsViewProps> = ({
  initialMentorId,
  bookings,
  onBookMentor,
}) => {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'elo' | 'price' | 'experience'>('elo');
  const [activeMentor, setActiveMentor] = useState<Mentor | null>(
    () => MENTORS.find((m) => m.id === initialMentorId) || null
  );

  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>('2026-12-16');
  const [studentName, setStudentName] = useState<string>('');
  const [phone, setPhone] = useState<string>('+998 ');
  const [bookingConfirmed, setBookingConfirmed] = useState<boolean>(false);

  const filteredMentors = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = MENTORS.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.specialty.toLowerCase().includes(q) ||
        m.title.toLowerCase().includes(q)
    );
    return [...list].sort((a, b) => {
      if (sortBy === 'elo') return b.elo - a.elo;
      if (sortBy === 'experience') return b.experienceYears - a.experienceYears;
      return a.priceUzs - b.priceUzs;
    });
  }, [search, sortBy]);

  const openMentorModal = (m: Mentor) => {
    setActiveMentor(m);
    setSelectedSlot(m.availableSlots[0] || '16:00');
    setBookingConfirmed(false);
  };

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMentor || !studentName.trim()) return;
    onBookMentor({
      mentorId: activeMentor.id,
      mentorName: activeMentor.name,
      date: selectedDate,
      timeSlot: selectedSlot,
      studentName: studentName.trim(),
      phone: phone.trim(),
    });
    setBookingConfirmed(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Mentorlar
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Tajribali ustoz va grossmeysterlar bilan individual darslarni band qiling
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Mentor qidirish..."
              className="pl-9 pr-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#146EE6]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            {(
              [
                { id: 'elo', label: 'ELO boʻyicha' },
                { id: 'experience', label: 'Tajriba' },
                { id: 'price', label: 'Narx' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  sortBy === opt.id
                    ? 'bg-[#146EE6] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Saved Bookings Banner if user booked any */}
      {bookings.length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#146EE6]" />
            <span>Mening band qilingan darslarim ({bookings.length})</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {bookings.map((b) => (
              <div
                key={b.id}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs"
              >
                <p className="font-bold text-slate-900 dark:text-white">{b.mentorName}</p>
                <p className="mt-1 text-slate-600 dark:text-slate-300 font-mono-tabular">
                  {b.date} · {b.timeSlot}
                </p>
                <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                  Oʻquvchi: {b.studentName}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mentors Directory List / Grid matching Screenshot 6 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredMentors.map((mentor) => (
          <div
            key={mentor.id}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex items-center justify-between gap-4 hover:border-[#146EE6] transition-colors"
          >
            <div className="flex items-center gap-4 min-w-0">
              {mentor.image ? (
                <img
                  src={mentor.image}
                  alt={mentor.name}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-2xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div
                  style={{ backgroundColor: mentor.accentColor }}
                  className="w-16 h-16 rounded-2xl flex items-center justify-center text-white font-bold text-lg shrink-0"
                >
                  {mentor.initials}
                </div>
              )}

              <div className="min-w-0 space-y-1">
                <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  {mentor.name}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  {mentor.title} · {mentor.specialty}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                  Tajriba: {mentor.experienceYears} yil · ELO: {mentor.elo}
                </p>
              </div>
            </div>

            <div className="flex flex-col items-end gap-2 shrink-0">
              <span className="text-sm font-bold text-[#146EE6] font-mono-tabular whitespace-nowrap">
                {mentor.priceUzs.toLocaleString('uz-UZ')} UZS
              </span>
              <button
                type="button"
                onClick={() => openMentorModal(mentor)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-[#146EE6] text-slate-800 hover:text-white dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-[#146EE6] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Darsga yozilish
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Mentor Booking Modal */}
      {activeMentor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {activeMentor.name} bilan dars
              </h2>
              <button
                type="button"
                onClick={() => setActiveMentor(null)}
                aria-label="Yopish"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex items-start gap-4">
                {activeMentor.image ? (
                  <img
                    src={activeMentor.image}
                    alt={activeMentor.name}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-2xl object-cover shrink-0"
                  />
                ) : (
                  <div
                    style={{ backgroundColor: activeMentor.accentColor }}
                    className="w-16 h-16 rounded-2xl flex items-center justify-center text-white font-bold text-lg shrink-0"
                  >
                    {activeMentor.initials}
                  </div>
                )}
                <div className="space-y-1 text-sm">
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    {activeMentor.title} · ELO {activeMentor.elo}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {activeMentor.bio}
                  </p>
                  <p className="text-xs font-bold text-[#146EE6] font-mono-tabular">
                    1 soatlik dars narxi: {activeMentor.priceUzs.toLocaleString('uz-UZ')} UZS
                  </p>
                </div>
              </div>

              {bookingConfirmed ? (
                <div className="p-5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <p className="text-sm font-bold text-emerald-800 dark:text-emerald-200">
                    Soʻrovingiz muvaffaqiyatli saqlandi!
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">
                    {selectedDate} kuni soat {selectedSlot} da {activeMentor.name} bilan dars band qilindi.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveMentor(null)}
                    className="mt-3 px-5 py-2 rounded-xl bg-[#146EE6] text-white text-xs font-semibold cursor-pointer"
                  >
                    Tayyor
                  </button>
                </div>
              ) : (
                <form onSubmit={handleConfirmBooking} className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Sana
                      </label>
                      <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        required
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Boʻsh vaqtlar
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {activeMentor.availableSlots.map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => setSelectedSlot(slot)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-mono-tabular font-semibold border cursor-pointer ${
                              selectedSlot === slot
                                ? 'bg-[#146EE6] text-white border-[#146EE6]'
                                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Ismingiz
                    </label>
                    <input
                      type="text"
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="Masalan: Jasur Karimov"
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Telefon raqami
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono-tabular"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 px-5 rounded-xl bg-[#146EE6] hover:bg-[#0F5CC4] text-white text-sm font-bold transition-colors cursor-pointer"
                  >
                    Darsni tasdiqlash
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
