import React, { useState } from 'react';
import FadeIn from './FadeIn';
import {
  getTodayLocal,
  checkDateRangeAvailability,
  getBookedPeriods,
  formatIndoDate,
} from '../utils/capacityUtils';

const QuotaTable = ({ quotas, pendaftar = [] }) => {
  // Default filter bulan berjalan (YYYY-MM)
  const currentMonth = getTodayLocal().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);

  const getMonthBounds = (ym) => {
    const [year, month] = ym.split('-').map(Number);
    const firstDay = `${ym}-01`;
    const lastDayDate = new Date(year, month, 0).getDate();
    const lastDay = `${ym}-${String(lastDayDate).padStart(2, '0')}`;
    return { firstDay, lastDay };
  };

  const formatNamaBulan = (ym) => {
    const [year, month] = ym.split('-').map(Number);
    return new Date(year, month - 1, 1).toLocaleDateString('id-ID', {
      month: 'long',
      year: 'numeric',
    });
  };

  const getStatusBulananDivisi = (divisiId, maxKuota) => {
    const { firstDay, lastDay } = getMonthBounds(selectedMonth);
    const activeInterns = pendaftar.filter(
      (p) => String(p.divisi_id) === String(divisiId) && p.status_seleksi === 'diterima'
    );

    // Cek ketersediaan selama 1 bulan penuh
    const { isAvailable, remainingSeats } = checkDateRangeAvailability(
      firstDay,
      lastDay,
      maxKuota,
      activeInterns
    );

    // Ambil rentang tanggal penuh yang beririsan dengan bulan terpilih
    const bookedPeriods = getBookedPeriods(maxKuota, activeInterns).filter(
      (r) => r.start <= lastDay && r.end >= firstDay
    );

    return {
      isFullAllMonth: remainingSeats === 0 && bookedPeriods.some((r) => r.start <= firstDay && r.end >= lastDay),
      isAvailableAllMonth: isAvailable,
      remainingSeats,
      bookedPeriods,
    };
  };

  return (
    <FadeIn>
      <div className="max-w-4xl mx-auto my-8 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">

        {/* Header Tabel + Filter Cek Bulan */}
        <div className="bg-blue-900 text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-base md:text-lg tracking-wide">📊 Informasi Kapasitas Magang</h3>
            <p className="text-xs text-blue-200">
              Pilih bulan rencana magang untuk mengecek ketersediaan kursi per divisi
            </p>
          </div>
          <div className="flex items-center gap-2 bg-blue-800/80 px-3 py-1.5 rounded-lg border border-blue-700">
            <label htmlFor="quota-month-filter" className="text-xs text-blue-200 font-medium">
              Bulan:
            </label>
            <input
              id="quota-month-filter"
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-white text-slate-800 text-xs font-bold px-2.5 py-1 rounded outline-none cursor-pointer"
            />
          </div>
        </div>

        {/* Konten Tabel */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-600 uppercase text-xs tracking-wider border-b border-slate-200">
                <th className="py-4 px-6 font-semibold">Divisi Penempatan</th>
                <th className="py-4 px-4 font-semibold text-center">Kapasitas</th>
                <th className="py-4 px-4 font-semibold">Keterangan Jadwal ({formatNamaBulan(selectedMonth)})</th>
                <th className="py-4 px-6 font-semibold text-center">Status Kursi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(!quotas || quotas.length === 0) ? (
                <tr>
                  <td colSpan="4" className="py-8 text-center text-slate-400 italic">
                    Memuat data kuota divisi...
                  </td>
                </tr>
              ) : (
                quotas.map((row) => {
                  const {
                    isFullAllMonth,
                    isAvailableAllMonth,
                    remainingSeats,
                    bookedPeriods,
                  } = getStatusBulananDivisi(row.id, row.total);

                  return (
                    <tr key={row.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-4 px-6 font-bold text-slate-800">
                        {row.divisi}
                      </td>
                      <td className="py-4 px-4 text-center font-semibold text-slate-700">
                        {row.total} Kursi
                      </td>
                      <td className="py-4 px-4 text-xs">
                        {bookedPeriods.length === 0 ? (
                          <span className="text-emerald-700 font-medium">
                            Tersedia sepanjang bulan ({row.total} kursi kosong)
                          </span>
                        ) : (
                          <div className="space-y-1">
                            <span className="text-slate-500 block">Periode sudah penuh:</span>
                            <div className="flex flex-wrap gap-1">
                              {bookedPeriods.map((bp, i) => (
                                <span
                                  key={i}
                                  className="inline-block bg-red-50 text-red-700 border border-red-200 px-2 py-0.5 rounded font-semibold text-[11px]"
                                >
                                  {formatIndoDate(bp.start)} – {formatIndoDate(bp.end)}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-6 text-center">
                        {isAvailableAllMonth ? (
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-50 text-emerald-600 border border-emerald-200">
                            {remainingSeats} Kursi Tersedia
                          </span>
                        ) : isFullAllMonth ? (
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold bg-red-50 text-red-600 border border-red-200">
                            Penuh Sebulan
                          </span>
                        ) : (
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold bg-amber-50 text-amber-700 border border-amber-200">
                            Terisi Sebagian
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

      </div>
    </FadeIn>
  );
};

export default QuotaTable;