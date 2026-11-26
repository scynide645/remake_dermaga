import React, { useState, useEffect } from 'react';
import FadeIn from '../../components/FadeIn';
import { supabase } from '../../supabase';
import { getTodayLocal, checkDateRangeAvailability } from '../../utils/capacityUtils';

const DashboardView = ({ user, quotas, pendaftar = [], refreshData }) => {
  const [isLoading, setIsLoading] = useState(false);

  // State untuk form tambah divisi baru
  const [newDivisi, setNewDivisi] = useState('');
  const [newKuota, setNewKuota] = useState(1);

  // State filter bulan & tahun (default: bulan berjalan YYYY-MM)
  const currentMonth = getTodayLocal().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);

  // State untuk mengelola tautan Portal Pelaksanaan
  const [pelaksanaanLinks, setPelaksanaanLinks] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', description: '', link: '' });

  useEffect(() => {
    const fetchLinks = async () => {
      const { data } = await supabase
        .from('menu_pelaksanaan')
        .select('*')
        .order('urutan', { ascending: true });
      if (data) setPelaksanaanLinks(data);
    };
    fetchLinks();
  }, []);

  // Hitung rentang awal & akhir dari bulan yang dipilih (YYYY-MM)
  const getMonthBounds = (ym) => {
    const [year, month] = ym.split('-').map(Number);
    const firstDay = `${ym}-01`;
    const lastDayDate = new Date(year, month, 0).getDate();
    const lastDay = `${ym}-${String(lastDayDate).padStart(2, '0')}`;
    return { firstDay, lastDay };
  };

  // Ambil daftar peserta yang aktif/beririsan pada bulan terpilih untuk divisi tertentu
  const getPesertaBulanIni = (divisiId) => {
    const { firstDay, lastDay } = getMonthBounds(selectedMonth);
    return pendaftar
      .filter(
        (p) =>
          String(p.divisi_id) === String(divisiId) &&
          p.status_seleksi === 'diterima' &&
          p.tanggal_mulai <= lastDay &&
          p.tanggal_akhir >= firstDay
      )
      .sort((a, b) => a.tanggal_mulai.localeCompare(b.tanggal_mulai));
  };

  // Hitung puncak okupansi & sisa kursi terendah di bulan terpilih
  const getOkupansiBulanan = (divisiId, maxKuota) => {
    const { firstDay, lastDay } = getMonthBounds(selectedMonth);
    const pesertaDivisi = pendaftar.filter(
      (p) => String(p.divisi_id) === String(divisiId) && p.status_seleksi === 'diterima'
    );
    const { remainingSeats } = checkDateRangeAvailability(
      firstDay,
      lastDay,
      maxKuota,
      pesertaDivisi
    );
    const peakTerisi = Math.max(0, maxKuota - remainingSeats);
    return { peakTerisi, remainingSeats };
  };

  const getTotalPesertaDiterima = (divisiId) => {
    return pendaftar.filter(
      (p) => String(p.divisi_id) === String(divisiId) && p.status_seleksi === 'diterima'
    );
  };

  const formatPeriodeSingkat = (start, end) => {
    if (!start || !end) return '-';
    const s = new Date(start).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    const e = new Date(end).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: '2-digit' });
    return `${s} – ${e}`;
  };

  const formatNamaBulan = (ym) => {
    const [year, month] = ym.split('-').map(Number);
    return new Date(year, month - 1, 1).toLocaleDateString('id-ID', {
      month: 'long',
      year: 'numeric'
    });
  };

  const updateKuotaDatabase = async (id, newTotal) => {
    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('divisi')
        .update({ total_kuota: newTotal })
        .eq('id', id);

      if (error) throw error;
      if (refreshData) refreshData();
    } catch (error) {
      alert('Gagal mengupdate kuota: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const tambahKuota = (id, currentTotal) => updateKuotaDatabase(id, currentTotal + 1);

  const kurangiKuota = (id, currentTotal, peakSaatIni) => {
    if (currentTotal <= 1) return;
    if (currentTotal <= peakSaatIni) {
      return alert('Tidak dapat mengurangi kapasitas di bawah jumlah peserta yang terjadwal pada bulan ini!');
    }
    updateKuotaDatabase(id, currentTotal - 1);
  };

  const handleAddDivisi = async (e) => {
    e.preventDefault();
    if (!newDivisi.trim()) return alert('Nama divisi tidak boleh kosong!');
    if (newKuota < 1) return alert('Kuota minimal 1!');

    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('divisi')
        .insert([
          {
            nama_divisi: newDivisi,
            total_kuota: parseInt(newKuota)
          }
        ]);

      if (error) throw error;

      alert('Divisi baru berhasil ditambahkan!');
      setNewDivisi('');
      setNewKuota(1);
      if (refreshData) refreshData();
    } catch (error) {
      alert('Gagal menambah divisi: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteDivisi = async (id, namaDivisi) => {
    const pesertaTerkait = getTotalPesertaDiterima(id).length;

    if (pesertaTerkait > 0) {
      const forceDelete = window.confirm(
        `Peringatan: Divisi "${namaDivisi}" memiliki ${pesertaTerkait} peserta berstatus diterima! Menghapus divisi ini dapat memengaruhi data peserta terkait.\n\nTetap lanjutkan penghapusan?`
      );
      if (!forceDelete) return;
    } else {
      const confirmDelete = window.confirm(`Apakah Anda yakin ingin menghapus divisi "${namaDivisi}"?`);
      if (!confirmDelete) return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('divisi')
        .delete()
        .eq('id', id);

      if (error) throw error;

      alert(`Divisi "${namaDivisi}" berhasil dihapus.`);
      if (refreshData) refreshData();
    } catch (error) {
      alert('Gagal menghapus divisi: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartEdit = (item) => {
    setEditingId(item.id);
    setEditForm({ title: item.title, description: item.description, link: item.link });
  };

  const handleSaveLink = async (id) => {
    if (!editForm.title.trim() || !editForm.link.trim()) {
      return alert('Judul dan URL tautan wajib diisi!');
    }
    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('menu_pelaksanaan')
        .update({
          title: editForm.title,
          description: editForm.description,
          link: editForm.link,
          updated_at: new Date().toISOString()
        })
        .eq('id', id);

      if (error) throw error;

      setPelaksanaanLinks((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...editForm } : item))
      );
      setEditingId(null);
      alert('Tautan berhasil diperbarui!');
    } catch (err) {
      alert('Gagal menyimpan tautan: ' + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-6 md:p-10">
      <FadeIn>
        <div className="bg-blue-900 text-white p-8 rounded-2xl shadow-lg mb-10 flex flex-col md:flex-row justify-between items-center gap-6">
          <div>
            <h1 className="text-3xl font-extrabold mb-2">Welcome Back, {user?.name}!</h1>
            <p className="text-blue-200 text-lg">Pantau okupansi bulanan, daftar peserta per divisi, dan kelola kapasitas kursi magang.</p>
          </div>
        </div>
      </FadeIn>

      {/* Form Buat Divisi Baru */}
      <FadeIn delay={100}>
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm mb-10">
          <h2 className="text-lg font-bold text-slate-800 mb-4 border-b pb-2">Buat Divisi Baru</h2>
          <form onSubmit={handleAddDivisi} className="flex flex-col md:flex-row gap-4 items-end">
            <div className="flex-1 w-full">
              <label className="block text-sm font-bold text-slate-600 mb-1">Nama Divisi</label>
              <input
                type="text"
                value={newDivisi}
                onChange={(e) => setNewDivisi(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="Contoh: Statistik Distribusi"
                required
              />
            </div>
            <div className="w-full md:w-40">
              <label className="block text-sm font-bold text-slate-600 mb-1">Kapasitas Kursi</label>
              <input
                type="number"
                min="1"
                value={newKuota}
                onChange={(e) => setNewKuota(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                required
              />
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full md:w-auto px-6 py-2 bg-emerald-600 text-white font-bold rounded-lg hover:bg-emerald-700 transition disabled:opacity-50"
            >
              {isLoading ? 'Menyimpan...' : 'Tambah Divisi'}
            </button>
          </form>
        </div>
      </FadeIn>

      {/* Manajemen Kapasitas & Daftar Peserta per Bulan */}
      <FadeIn delay={200}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 border-b pb-3">
          <div>
            <h2 className="text-xl font-bold text-slate-800">Okupansi & Jadwal Peserta per Divisi</h2>
            <p className="text-xs text-slate-500">Menampilkan puncak keterisian kursi dan peserta aktif pada bulan terpilih.</p>
          </div>
          <div className="flex items-center gap-2 bg-white px-3.5 py-2 rounded-lg border border-slate-200 shadow-sm">
            <label htmlFor="admin-check-month" className="text-xs font-bold text-slate-600">
              Pilih Bulan:
            </label>
            <input
              id="admin-check-month"
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="text-xs font-bold text-blue-900 outline-none cursor-pointer"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {quotas?.map((q) => {
            const pesertaBulanIni = getPesertaBulanIni(q.id);
            const { peakTerisi, remainingSeats } = getOkupansiBulanan(q.id, q.total);
            const isFull = remainingSeats === 0;

            return (
              <div key={q.id} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between relative group">
                <button
                  onClick={() => handleDeleteDivisi(q.id, q.divisi)}
                  disabled={isLoading}
                  title="Hapus Divisi"
                  className="absolute top-4 right-4 text-slate-300 hover:text-red-600 transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-50"
                >
                  🗑️
                </button>

                <div>
                  {/* Header Divisi & Badge Status Bulan */}
                  <div className="pr-6 mb-3">
                    <h3 className="font-bold text-slate-800 text-base leading-snug mb-1.5">{q.divisi}</h3>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">
                        Puncak {formatNamaBulan(selectedMonth)}: <b className="text-blue-700">{peakTerisi}/{q.total} Kursi</b>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${isFull
                            ? 'bg-red-50 text-red-600 border border-red-200'
                            : 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                          }`}
                      >
                        {isFull ? 'Penuh' : `Sisa ${remainingSeats}`}
                      </span>
                    </div>
                  </div>

                  {/* Daftar Peserta yang Beririsan pada Bulan Terpilih */}
                  <div className="bg-slate-50 rounded-lg p-3 border border-slate-100 mb-4 min-h-[88px]">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Peserta Terjadwal ({pesertaBulanIni.length})
                    </p>
                    {pesertaBulanIni.length === 0 ? (
                      <p className="text-xs text-slate-400 italic py-2">
                        Belum ada peserta pada bulan ini.
                      </p>
                    ) : (
                      <ul className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                        {pesertaBulanIni.map((p) => (
                          <li
                            key={p.id}
                            className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded border border-slate-200/70 text-xs"
                          >
                            <span className="font-semibold text-slate-700 truncate" title={p.nama_peserta}>
                              {p.nama_peserta}
                            </span>
                            <span className="text-[11px] font-medium text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded shrink-0">
                              {formatPeriodeSingkat(p.tanggal_mulai, p.tanggal_akhir)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Kontrol Kapasitas Maksimal */}
                <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="text-xs font-bold text-slate-500 uppercase">Kapasitas Maksimal:</span>
                  <div className="flex items-center gap-3 bg-slate-50 rounded-lg p-1 border border-slate-200">
                    <button
                      onClick={() => kurangiKuota(q.id, q.total, peakTerisi)}
                      className="w-8 h-8 flex items-center justify-center bg-white text-slate-600 hover:text-red-600 rounded shadow-sm font-bold disabled:opacity-50"
                      disabled={q.total <= Math.max(1, peakTerisi) || isLoading}
                    >
                      -
                    </button>
                    <span className="font-bold w-6 text-center">{q.total}</span>
                    <button
                      onClick={() => tambahKuota(q.id, q.total)}
                      className="w-8 h-8 flex items-center justify-center bg-white text-slate-600 hover:text-emerald-600 rounded shadow-sm font-bold disabled:opacity-50"
                      disabled={isLoading}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </FadeIn>

      {/* Kelola Tautan Portal Pelaksanaan */}
      <FadeIn delay={300}>
        <div className="mt-12">
          <div className="mb-4 border-b pb-3">
            <h2 className="text-xl font-bold text-slate-800">Tautan Portal Pelaksanaan Peserta</h2>
            <p className="text-xs text-slate-500">Ubah URL Google Form, Spreadsheet, atau folder Google Drive yang tampil di halaman peserta magang.</p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase">
                    <th className="p-4 font-semibold w-24">Tahap</th>
                    <th className="p-4 font-semibold w-64">Judul & Deskripsi</th>
                    <th className="p-4 font-semibold">URL Tautan</th>
                    <th className="p-4 font-semibold text-center w-36">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pelaksanaanLinks.map((item) => {
                    const isEditing = editingId === item.id;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/60">
                        <td className="p-4 font-bold text-xs text-slate-500">{item.step}</td>
                        <td className="p-4">
                          {isEditing ? (
                            <div className="space-y-2">
                              <input
                                type="text"
                                value={editForm.title}
                                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                                className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs font-bold"
                              />
                              <input
                                type="text"
                                value={editForm.description}
                                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                                className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs"
                              />
                            </div>
                          ) : (
                            <>
                              <p className="font-bold text-slate-800">{item.title}</p>
                              <p className="text-xs text-slate-500">{item.description}</p>
                            </>
                          )}
                        </td>
                        <td className="p-4 max-w-xs">
                          {isEditing ? (
                            <input
                              type="url"
                              value={editForm.link}
                              onChange={(e) => setEditForm({ ...editForm, link: e.target.value })}
                              className="w-full px-2.5 py-1.5 border border-blue-400 rounded text-xs font-mono"
                              placeholder="https://..."
                            />
                          ) : (
                            <a
                              href={item.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-blue-600 hover:underline truncate block font-mono"
                            >
                              {item.link}
                            </a>
                          )}
                        </td>
                        <td className="p-4 text-center">
                          {isEditing ? (
                            <div className="flex justify-center gap-1.5">
                              <button
                                onClick={() => handleSaveLink(item.id)}
                                disabled={isLoading}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded"
                              >
                                Simpan
                              </button>
                              <button
                                onClick={() => setEditingId(null)}
                                className="bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold px-2.5 py-1.5 rounded"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => handleStartEdit(item)}
                              className="bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200 text-xs font-bold px-3 py-1.5 rounded transition"
                            >
                              Edit Link
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </FadeIn>
    </div>
  );
};

export default DashboardView;