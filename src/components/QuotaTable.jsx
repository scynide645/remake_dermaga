import React, { useState } from 'react';
import FadeIn from './FadeIn';
import { getTodayLocal } from '../utils/capacityUtils';

const QuotaTable = ({ quotas, pendaftar = [] }) => {
  const today = getTodayLocal();
  const [selectedDate, setSelectedDate] = useState(today);

  const getTerisiPadaTanggal = (divisiId) => {
    return pendaftar.filter(
      (p) =>
        String(p.divisi_id) === String(divisiId) &&
        p.status_seleksi === 'diterima' &&
        selectedDate >= p.tanggal_mulai &&
        selectedDate <= p.tanggal_akhir
    ).length;
  };

  return (
    <FadeIn>
      <div className="max-w-4xl mx-auto my-8 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">

        {/* Header Tabel + Filter Cek Tanggal */}
        <div className="bg-blue-900 text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-base md:text-lg tracking-wide">📊 Informasi Kapasitas Magang</h3>
            <p className="text-xs text-blue-200">Pilih tanggal untuk mengecek ketersediaan kursi per divisi</p>
          </div>
          <div className="flex items-center gap-2 bg-blue-800/80 px-3 py-1.5 rounded-lg border border-blue-700">
            <label htmlFor="quota-date-filter" className="text-xs text-blue-200 font-medium">
              Tanggal:
            </label>
            <input
              id="quota-date-filter"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-white text-slate-800 text-xs font-bold px-2 py-1 rounded outline-none"
            />
          </div>
        </div>

        {/* Konten Tabel */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-600 uppercase text-xs tracking-wider border-b border-slate-200">
                <th className="py-4 px-6 font-semibold">Divisi Penempatan</th>
                <th className="py-4 px-4 font-semibold text-center">Kapasitas Maksimal</th>
                <th className="py-4 px-4 font-semibold text-center">Aktif ({selectedDate === today ? 'Hari Ini' : selectedDate})</th>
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
                  const terisiDinamis = getTerisiPadaTanggal(row.id);
                  const sisa = Math.max(0, row.total - terisiDinamis);
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-4 px-6 font-bold text-slate-800">
                        {row.divisi}
                      </td>
                      <td className="py-4 px-4 text-center font-semibold text-slate-700">
                        {row.total} Kursi
                      </td>
                      <td className="py-4 px-4 text-center font-bold text-blue-600">
                        {terisiDinamis}
                      </td>
                      <td className="py-4 px-6 text-center">
                        <span className={`inline-block px-3 py-1 rounded-full text-xs font-extrabold ${sisa > 0
                          ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                          : 'bg-red-50 text-red-600 border border-red-200'
                          }`}>
                          {sisa > 0 ? `${sisa} Kursi Tersedia` : 'Penuh'}
                        </span>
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