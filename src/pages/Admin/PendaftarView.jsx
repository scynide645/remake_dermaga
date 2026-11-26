import React, { useState } from 'react';
import FadeIn from '../../components/FadeIn';
import { supabase } from '../../supabase';
import { checkDateRangeAvailability } from '../../utils/capacityUtils';

const PendaftarView = ({ pendaftar, quotas, refreshData }) => {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleManualRefresh = async () => {
    if (!refreshData) return;
    setIsRefreshing(true);
    try {
      await refreshData();
    } finally {
      setTimeout(() => setIsRefreshing(false), 300);
    }
  };

  const handleDownloadPDF = (fileUrl) => {
    if (!fileUrl) return alert("File tidak tersedia.");
    window.open(fileUrl, '_blank');
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    const options = { day: 'numeric', month: 'short', year: 'numeric' };
    return new Date(dateString).toLocaleDateString('id-ID', options);
  };

  const getNamaDivisi = (divisiId) => {
    const divisi = quotas.find(q => String(q.id) === String(divisiId));
    return divisi ? divisi.divisi : 'Tidak diketahui';
  };

  // Helper untuk mengecek status ketersediaan kursi per baris pendaftar
  const getKetersediaanPeserta = (peserta) => {
    const divisiTarget = quotas.find(q => String(q.id) === String(peserta.divisi_id));
    if (!divisiTarget) return { isAvailable: false, error: 'Data divisi tidak ditemukan' };

    const pesertaAktifDivisi = pendaftar.filter(
      p => String(p.divisi_id) === String(peserta.divisi_id) && p.status_seleksi === 'diterima'
    );

    return checkDateRangeAvailability(
      peserta.tanggal_mulai,
      peserta.tanggal_akhir,
      divisiTarget.total,
      pesertaAktifDivisi
    );
  };

  const handleTerima = async (peserta) => {
    const divisiTarget = quotas.find(q => String(q.id) === String(peserta.divisi_id));
    if (!divisiTarget) return alert("Gagal: Data divisi tidak ditemukan!");

    const hasilCek = getKetersediaanPeserta(peserta);

    if (!hasilCek.isAvailable) {
      const awalPenuh = hasilCek.fullDates[0];
      const akhirPenuh = hasilCek.fullDates[hasilCek.fullDates.length - 1];
      const infoRentang = awalPenuh === akhirPenuh ? awalPenuh : `${awalPenuh} s.d. ${akhirPenuh}`;

      return alert(
        hasilCek.error ||
        `Gagal Menerima! Kuota divisi ${divisiTarget.divisi} (maks. ${divisiTarget.total} kursi) sudah penuh pada ${infoRentang} (${hasilCek.fullDates.length} hari).`
      );
    }

    if (window.confirm(`Yakin ingin MENERIMA ${peserta.nama_peserta} (${formatDate(peserta.tanggal_mulai)} s.d. ${formatDate(peserta.tanggal_akhir)})?`)) {
      try {
        const { error: errPendaftar } = await supabase
          .from('pendaftaran')
          .update({ status_seleksi: 'diterima' })
          .eq('id', peserta.id);

        if (errPendaftar) throw errPendaftar;

        alert('Peserta berhasil diterima!');
        refreshData();
      } catch (error) {
        console.error(error);
        alert(`Gagal memproses penerimaan: ${error.message}`);
      }
    }
  };

  const handleTolak = async (peserta) => {
    const alasanAdmin = window.prompt(
      `Masukkan alasan menolak berkas milik ${peserta.nama_peserta}:`,
      "Berkas kurang lengkap / Kuota pada periode tersebut penuh"
    );

    if (alasanAdmin !== null) {
      try {
        const { error } = await supabase
          .from('pendaftaran')
          .update({
            status_seleksi: 'ditolak',
            alasan_tolak: alasanAdmin
          })
          .eq('id', peserta.id);

        if (error) throw error;

        alert('Peserta berhasil ditolak beserta alasannya!');
        refreshData();
      } catch (error) {
        console.error(error);
        alert(`Gagal memproses penolakan: ${error.message}`);
      }
    }
  };

  const pendaftarPending = pendaftar.filter(p => p.status_seleksi === 'pending');

  return (
    <div className="p-6 md:p-10">
      <FadeIn>
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Antrean Pendaftar Masuk</h1>
            <p className="text-slate-500 text-sm mt-1">Validasi berkas dan kapasitas kursi divisi berdasarkan periode magang yang diajukan.</p>
          </div>

          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold px-4 py-2.5 rounded-lg shadow-sm transition disabled:opacity-60 self-start sm:self-auto"
          >
            <svg
              className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            <span>{isRefreshing ? 'Memuat...' : 'Muat Ulang'}</span>
          </button>
        </div>

        <div className="admin-table-box">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr>
                  <th className="admin-th">Nama & Asal</th>
                  <th className="admin-th">NIM/NISN</th>
                  <th className="admin-th">Pilihan Divisi</th>
                  <th className="admin-th">Periode Magang</th>
                  <th className="admin-th text-center">Berkas Utama</th>
                  <th className="admin-th text-center">Bukti Sosmed</th>
                  <th className="admin-th text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {pendaftarPending.length === 0 ? (
                  <tr><td colSpan="7" className="px-6 py-10 text-center text-slate-500 italic">Tidak ada pendaftar baru dalam antrean.</td></tr>
                ) : (
                  pendaftarPending.map((row) => {
                    const statusKursi = getKetersediaanPeserta(row);

                    return (
                      <tr key={row.id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="px-6 py-4">
                          <p className="font-bold text-slate-800">{row.nama_peserta}</p>
                          <p className="text-xs text-slate-500">{row.asal_sekolah_kampus}</p>
                        </td>
                        <td className="px-6 py-4 text-slate-600">{row.nim_nisn}</td>
                        <td className="px-6 py-4 text-slate-600 font-medium text-blue-800">
                          {getNamaDivisi(row.divisi_id)}
                        </td>
                        <td className="px-6 py-4">
                          <span className="block text-xs font-bold text-slate-700">{formatDate(row.tanggal_mulai)}</span>
                          <span className="block text-xs text-slate-500">s.d. {formatDate(row.tanggal_akhir)}</span>
                          {statusKursi.isAvailable ? (
                            <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                              Tersedia ({statusKursi.remainingSeats} kursi)
                            </span>
                          ) : (
                            <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 rounded">
                              Penuh di periode ini
                            </span>
                          )}
                        </td>

                        {/* BERKAS UTAMA */}
                        <td className="px-6 py-4 text-center">
                          <div className="grid grid-cols-2 gap-1 items-center justify-center">
                            {row.berkas_ktm && <button onClick={() => handleDownloadPDF(row.berkas_ktm)} className="admin-btn-dl w-full text-[10px] py-1">KTM</button>}
                            <button onClick={() => handleDownloadPDF(row.berkas_pdf)} className="admin-btn-dl w-full text-[10px] py-1">Surat</button>
                            {row.berkas_cv && <button onClick={() => handleDownloadPDF(row.berkas_cv)} className="admin-btn-dl w-full text-[10px] py-1">CV</button>}
                            {row.berkas_portofolio && <button onClick={() => handleDownloadPDF(row.berkas_portofolio)} className="admin-btn-dl w-full text-[10px] py-1">Porto</button>}
                          </div>
                        </td>

                        {/* Kolom Bukti Screenshot Sosial Media */}
                        <td className="px-6 py-4 text-center">
                          <div className="grid grid-cols-2 gap-1 items-center justify-center">
                            {row.bukti_ig && <button onClick={() => handleDownloadPDF(row.bukti_ig)} className="bg-pink-100 text-pink-700 hover:bg-pink-600 hover:text-white rounded text-[10px] py-1 px-2 font-bold transition">IG</button>}
                            {row.bukti_fb && <button onClick={() => handleDownloadPDF(row.bukti_fb)} className="bg-blue-100 text-blue-700 hover:bg-blue-600 hover:text-white rounded text-[10px] py-1 px-2 font-bold transition">FB</button>}
                            {row.bukti_tt && <button onClick={() => handleDownloadPDF(row.bukti_tt)} className="bg-slate-200 text-slate-800 hover:bg-slate-800 hover:text-white rounded text-[10px] py-1 px-2 font-bold transition">TT</button>}
                            {row.bukti_yt && <button onClick={() => handleDownloadPDF(row.bukti_yt)} className="bg-red-100 text-red-700 hover:bg-red-600 hover:text-white rounded text-[10px] py-1 px-2 font-bold transition">YT</button>}
                          </div>
                        </td>

                        <td className="px-6 py-4 text-center">
                          <div className="flex flex-col justify-center gap-2 items-center h-full">
                            <button
                              onClick={() => handleTerima(row)}
                              disabled={!statusKursi.isAvailable}
                              title={!statusKursi.isAvailable ? 'Kuota divisi penuh pada rentang tanggal ini' : 'Terima pendaftar'}
                              className="admin-btn-acc w-full disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              Terima
                            </button>
                            <button onClick={() => handleTolak(row)} className="admin-btn-reject w-full">Tolak</button>
                          </div>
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
    </div>
  );
};

export default PendaftarView;