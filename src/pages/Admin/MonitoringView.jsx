import React, { useState, useEffect } from 'react';
import FadeIn from '../../components/FadeIn';
import { supabase } from '../../supabase';

const MonitoringView = ({ refreshData }) => {
  const [interns, setInterns] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchInterns = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('pendaftaran')
        .select(`
          id, 
          user_id, 
          nama_peserta, 
          asal_sekolah_kampus, 
          no_telp, 
          tanggal_mulai,
          tanggal_akhir,
          divisi_id,
          divisi ( nama_divisi )
        `)
        .eq('status_seleksi', 'diterima')
        .order('tanggal_mulai', { ascending: true });

      if (error) throw error;

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const validInterns = [];
      const deletePromises = [];

      for (const item of (data || [])) {
        const endDate = new Date(item.tanggal_akhir);
        endDate.setHours(0, 0, 0, 0);

        const expireDate = new Date(endDate);
        expireDate.setDate(expireDate.getDate() + 1);

        if (today > expireDate) {
          // Hanya hapus data pendaftaran (akun user di auth.users tetap dipertahankan)
          deletePromises.push(
            supabase.from('pendaftaran').delete().eq('id', item.id)
          );
        } else {
          validInterns.push(item);
        }
      }

      if (deletePromises.length > 0) {
        await Promise.all(deletePromises);
        if (refreshData) refreshData();
        console.log(`${deletePromises.length} riwayat pendaftaran otomatis dibersihkan karena masa magang telah usai.`);
      }

      setInterns(validInterns);
    } catch (err) {
      console.error("Gagal memuat data magang:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchInterns();
  }, []);

  // Evaluasi status berdasarkan tanggal_mulai dan tanggal_akhir
  const getStatus = (startDate, endDate) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);

    const end = new Date(endDate);
    end.setHours(0, 0, 0, 0);

    if (today < start) {
      return { label: 'Upcoming (Terjadwal)', color: 'bg-amber-50 text-amber-700 border-amber-200' };
    } else if (today > end) {
      return { label: 'Finished Intern', color: 'bg-red-50 text-red-600 border-red-200' };
    } else {
      return { label: 'On-going Intern', color: 'bg-emerald-50 text-emerald-600 border-emerald-200' };
    }
  };

  const handleKickIntern = async (pendaftaranId, nama) => {
    const confirmMsg = `Peringatan: Tombol ini akan membatalkan status magang "${nama}" dan menghapus data pendaftarannya.\n\nAkun login peserta tetap aktif sehingga ia dapat mendaftar ulang dari awal, dan kursi pada jadwalnya otomatis terbuka kembali. Lanjutkan?`;

    if (window.confirm(confirmMsg)) {
      setIsLoading(true);
      try {
        // Hapus baris pendaftaran di tabel 'pendaftaran' (akun login tetap ada)
        const { error } = await supabase
          .from('pendaftaran')
          .delete()
          .eq('id', pendaftaranId);

        if (error) throw error;

        alert(`Status magang ${nama} berhasil dibatalkan. Akunnya tetap aktif untuk mendaftar ulang dan kursi divisinya telah dikosongkan.`);
        await fetchInterns();
        if (refreshData) refreshData();
      } catch (err) {
        console.error(err);
        alert(`Gagal mengeluarkan mahasiswa: ${err.message}`);
        setIsLoading(false);
      }
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  return (
    <div className="p-6 md:p-10">
      <FadeIn>
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-800">Monitoring Mahasiswa Magang</h2>
            <p className="text-sm text-slate-500">Pantau peserta yang sedang berjalan maupun yang terjadwal untuk periode mendatang.</p>
          </div>
          <button
            onClick={fetchInterns}
            disabled={isLoading}
            className="bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold py-2 px-4 rounded-lg transition disabled:opacity-50"
          >
            🔄 Muat Ulang
          </button>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-slate-500">Memuat data...</div>
          ) : interns.length === 0 ? (
            <div className="p-8 text-center text-slate-500">Belum ada mahasiswa yang berstatus diterima magang.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="p-4 font-semibold">Nama Peserta</th>
                    <th className="p-4 font-semibold">Asal Kampus & Telp</th>
                    <th className="p-4 font-semibold">Divisi</th>
                    <th className="p-4 font-semibold">Periode Magang</th>
                    <th className="p-4 font-semibold text-center">Status</th>
                    <th className="p-4 font-semibold text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {interns.map((item) => {
                    const status = getStatus(item.tanggal_mulai, item.tanggal_akhir);
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/50 transition">
                        <td className="p-4 font-bold text-slate-800">{item.nama_peserta}</td>
                        <td className="p-4 text-slate-600">
                          {item.asal_sekolah_kampus}<br />
                          <span className="text-xs font-semibold text-blue-600">{item.no_telp || '-'}</span>
                        </td>
                        <td className="p-4 text-slate-600 font-medium">
                          {Array.isArray(item.divisi) ? item.divisi[0]?.nama_divisi : item.divisi?.nama_divisi || '-'}
                        </td>
                        <td className="p-4 text-slate-600 text-xs">
                          <span className="font-bold text-slate-700">{formatDate(item.tanggal_mulai)}</span>
                          <span className="block text-slate-400">s.d. {formatDate(item.tanggal_akhir)}</span>
                        </td>
                        <td className="p-4 text-center">
                          <span className={`px-3 py-1 rounded-full text-[11px] font-bold border ${status.color}`}>
                            {status.label}
                          </span>
                        </td>
                        <td className="p-4 text-center">
                          <button
                            onClick={() => handleKickIntern(item.id, item.nama_peserta)}
                            className="bg-red-50 hover:bg-red-600 text-red-600 hover:text-white text-xs font-bold py-1.5 px-3 rounded transition border border-red-200"
                          >
                            Keluarkan
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="bg-slate-50 p-4 border-t border-slate-200 text-xs text-slate-500 font-bold">
                Total Mahasiswa Terdaftar (Aktif & Terjadwal): {interns.length}
              </div>
            </div>
          )}
        </div>
      </FadeIn>
    </div>
  );
};

export default MonitoringView;