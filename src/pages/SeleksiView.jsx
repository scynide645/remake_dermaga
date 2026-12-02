import React, { useState, useMemo } from 'react';
import FadeIn from '../components/FadeIn';
import QuotaTable from '../components/QuotaTable';
import { supabase } from '../supabase';
import {
  checkDateRangeAvailability,
  getBookedPeriods,
  formatIndoDate,
  getTodayLocal
} from '../utils/capacityUtils';
import '../styles/SeleksiView.css';

const SeleksiView = ({ quotas, pendaftar, user, refreshData }) => {
  const myApp = pendaftar.find(p => p.user_id === user?.id);

  const [nim, setNim] = useState('');
  const [asal, setAsal] = useState('');
  const [noTelp, setNoTelp] = useState('');
  const [divisiId, setDivisiId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [ktmFile, setKtmFile] = useState(null);
  const [ktmError, setKtmError] = useState('');
  const [suratFile, setSuratFile] = useState(null);
  const [suratError, setSuratError] = useState('');
  const [cvFile, setCvFile] = useState(null);
  const [cvError, setCvError] = useState('');
  const [portoFile, setPortoFile] = useState(null);
  const [portoError, setPortoError] = useState('');

  const [igFile, setIgFile] = useState(null);
  const [igError, setIgError] = useState('');
  const [fbFile, setFbFile] = useState(null);
  const [fbError, setFbError] = useState('');
  const [ttFile, setTtFile] = useState(null);
  const [ttError, setTtError] = useState('');
  const [ytFile, setYtFile] = useState(null);
  const [ytError, setYtError] = useState('');

  const [followed, setFollowed] = useState({ ig: false, fb: false, tt: false, yt: false });
  const [isLoading, setIsLoading] = useState(false);

  const today = getTodayLocal();

  const handleFileValidation = (e, setFileFunc, setErrorFunc, isPdfOnly = true, maxSize = 2097152) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > maxSize) {
      setErrorFunc(`Maksimal ukuran file ${maxSize === 1048576 ? '1MB' : '2MB'}!`);
      setFileFunc(null);
      return;
    }
    if (isPdfOnly && file.type !== 'application/pdf') {
      setErrorFunc('Format file harus PDF!');
      setFileFunc(null);
      return;
    }
    if (!isPdfOnly && !file.type.startsWith('image/')) {
      setErrorFunc('Format file harus Gambar (JPG/PNG)!');
      setFileFunc(null);
      return;
    }
    setErrorFunc('');
    setFileFunc(file);
  };

  const selectedDivisiObj = quotas.find(q => String(q.id) === String(divisiId));
  const divisiNameLower = selectedDivisiObj ? selectedDivisiObj.divisi.toLowerCase() : '';
  const isDivisiIT = divisiNameLower.includes('it') ||
    divisiNameLower.includes('informatika') ||
    divisiNameLower.includes('software') ||
    divisiNameLower.includes('komputer') ||
    divisiNameLower.includes('developer');

  // Filter peserta yang sudah 'diterima' pada divisi yang dipilih
  const activeInternsInDivisi = useMemo(() => {
    if (!divisiId) return [];
    return pendaftar.filter(
      (p) => String(p.divisi_id) === String(divisiId) && p.status_seleksi === 'diterima'
    );
  }, [pendaftar, divisiId]);

  // Daftar periode penuh pada divisi terpilih (muncul otomatis begitu divisi dipilih)
  const bookedRanges = useMemo(() => {
    if (!selectedDivisiObj) return [];
    return getBookedPeriods(selectedDivisiObj.total, activeInternsInDivisi);
  }, [selectedDivisiObj, activeInternsInDivisi]);

  // Cek ketersediaan kursi & validasi tanggal mulai minimal hari ini
  const dateAvailability = useMemo(() => {
    if (!selectedDivisiObj || !startDate || !endDate) return null;
    if (startDate < today) {
      return {
        isAvailable: false,
        remainingSeats: 0,
        fullDates: [],
        nextAvailableDate: null,
        error: `Tanggal mulai magang tidak boleh kurang dari hari ini (${formatIndoDate(today)}).`
      };
    }
    return checkDateRangeAvailability(
      startDate,
      endDate,
      selectedDivisiObj.total,
      activeInternsInDivisi
    );
  }, [selectedDivisiObj, startDate, endDate, activeInternsInDivisi, today]);

  const handleFollowAction = (platform, url) => {
    window.open(url, '_blank');
    setFollowed(prev => ({ ...prev, [platform]: true }));
  };

  const allSocialsFollowed = followed.ig && followed.fb && followed.tt && followed.yt;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!ktmFile || !suratFile || !cvFile || !portoFile || !igFile || !fbFile || !ttFile || !ytFile || !divisiId || !noTelp) {
      return alert('Mohon lengkapi semua isian dan unggah seluruh berkas wajib!');
    }
    if (!allSocialsFollowed) {
      return alert('Anda wajib mengklik semua link akun media sosial BPS Kota Semarang terlebih dahulu!');
    }
    if (startDate < today || endDate < startDate) {
      return alert('Periode tanggal magang tidak valid! Pastikan tanggal mulai minimal hari ini.');
    }
    if (dateAvailability && !dateAvailability.isAvailable) {
      return alert(dateAvailability.error || 'Maaf, kuota divisi pada rentang tanggal yang Anda pilih sudah penuh!');
    }

    setIsLoading(true);

    // Menyimpan daftar path file yang berhasil masuk ke Storage untuk di-rollback jika gagal
    const uploadedPaths = [];

    const uploadToSupabaseStorage = async (file, prefix) => {
      const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = `${user.id}/${Date.now()}-${prefix}-${cleanName}`;

      const { error: uploadErr } = await supabase.storage
        .from('berkas_pendaftar')
        .upload(filePath, file, { upsert: false });

      if (uploadErr) throw uploadErr;

      // Catat path segera setelah file sukses terunggah
      uploadedPaths.push(filePath);

      const { data } = supabase.storage
        .from('berkas_pendaftar')
        .getPublicUrl(filePath);

      return data.publicUrl;
    };

    try {
      // Unggah semua berkas secara paralel (lebih cepat & langsung berhenti jika salah satu gagal)
      const [
        ktmUrl,
        suratUrl,
        cvUrl,
        portoUrl,
        igUrl,
        fbUrl,
        ttUrl,
        ytUrl
      ] = await Promise.all([
        uploadToSupabaseStorage(ktmFile, 'ktm'),
        uploadToSupabaseStorage(suratFile, 'surat'),
        uploadToSupabaseStorage(cvFile, 'cv'),
        uploadToSupabaseStorage(portoFile, 'porto'),
        uploadToSupabaseStorage(igFile, 'ig'),
        uploadToSupabaseStorage(fbFile, 'fb'),
        uploadToSupabaseStorage(ttFile, 'tt'),
        uploadToSupabaseStorage(ytFile, 'yt'),
      ]);

      const { error: dbError } = await supabase
        .from('pendaftaran')
        .insert([
          {
            user_id: user.id,
            nama_peserta: user.name,
            nim_nisn: nim,
            no_telp: noTelp,
            asal_sekolah_kampus: asal,
            tanggal_mulai: startDate,
            tanggal_akhir: endDate,
            divisi_id: divisiId,
            berkas_ktm: ktmUrl,
            berkas_pdf: suratUrl,
            berkas_cv: cvUrl,
            berkas_portofolio: portoUrl,
            bukti_ig: igUrl,
            bukti_fb: fbUrl,
            bukti_tt: ttUrl,
            bukti_yt: ytUrl,
            status_seleksi: 'pending'
          }
        ]);

      if (dbError) throw dbError;

      alert("Pendaftaran Berhasil Dikirim dan Masuk Antrean Verifikasi!");
      refreshData();
    } catch (err) {
      console.error("Terjadi kegagalan saat mengirim pendaftaran:", err);

      // ROLLBACK: Hapus kembali semua file yang terlanjur masuk ke Storage
      if (uploadedPaths.length > 0) {
        const { error: rollbackErr } = await supabase.storage
          .from('berkas_pendaftar')
          .remove(uploadedPaths);

        if (rollbackErr) {
          console.error("Gagal membersihkan file rollback di Storage:", rollbackErr.message);
        }
      }

      alert(`Gagal mengirim berkas: ${err.message}. Seluruh file yang sempat terunggah telah dibersihkan otomatis, silakan coba kirim ulang.`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReapply = async () => {
    if (window.confirm("Hapus data pendaftaran sebelumnya dan isi ulang formulir?")) {
      try {
        const { error } = await supabase.from('pendaftaran').delete().eq('id', myApp.id);
        if (error) throw error;
        refreshData();
      } catch (e) {
        console.error(e);
        alert("Gagal menghapus data.");
      }
    }
  };

  if (myApp) {
    return (
      <div className="sv-center-wrap">
        <FadeIn>
          <div className="sv-status-box">
            {myApp.status_seleksi === 'pending' ? (
              <>
                <div className="sv-icon-spin">
                  <svg className="w-10 h-10 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
                </div>
                <h2 className="text-2xl font-bold mb-2">Sedang Diproses</h2>
                <p className="text-slate-600">Mohon bersabar, berkas pendaftaran Anda masuk dalam antrean validasi Admin 24/7.</p>
              </>
            ) : myApp.status_seleksi === 'diterima' ? (
              <>
                <div className="sv-icon-success flex justify-center text-green-500 mb-4">
                  <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                </div>
                <h2 className="text-2xl font-bold text-green-600 mb-3">Selamat, Anda Diterima!</h2>
                <p className="text-slate-600 text-sm mb-6">Berkas Anda telah diverifikasi dan diterima oleh Admin BPS Kota Semarang.</p>
                <button onClick={() => { refreshData && refreshData(); window.location.reload(); }} className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-8 rounded-lg shadow-md transition-all">
                  Masuk ke Halaman Pelaksanaan
                </button>
              </>
            ) : (
              <>
                <div className="sv-icon-fail flex justify-center text-red-500 mb-4">
                  <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                </div>
                <h2 className="text-2xl font-bold text-red-600 mb-3">Mohon Maaf, Berkas Anda Ditolak</h2>
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 text-left mx-4">
                  <p className="text-sm font-bold text-red-800 mb-1">Catatan dari Admin BPS:</p>
                  <p className="text-slate-700 text-sm italic">"{myApp.alasan_tolak || 'Tidak memenuhi kriteria yang berlaku.'}"</p>
                </div>
                <p className="text-slate-600 text-sm mb-8 leading-relaxed px-4">
                  Silakan perbaiki berkas Anda sesuai catatan di atas. Anda dapat menghapus data pendaftaran sebelumnya dan mengisi ulang formulir pendaftaran.
                </p>
                <button onClick={handleReapply} className="bg-slate-800 hover:bg-slate-900 text-white font-bold py-3 px-8 rounded-lg shadow-md transition-all">
                  Hapus & Isi Ulang Formulir
                </button>
              </>
            )}
          </div>
        </FadeIn>
      </div>
    );
  }

  return (
    <div className="sv-wrapper">
      <div className="sv-banner">
        <div>
          <p className="font-bold text-lg">Tahap Pemberkasan Magang</p>
          <p className="text-sm text-slate-700">Pastikan seluruh dokumen dan persyaratan di bawah ini terpenuhi dengan benar.</p>
        </div>
      </div>

      <FadeIn>
        <div className="max-w-4xl mx-auto px-4 mt-6">
          <div className="bg-amber-50 border-l-4 border-amber-500 p-6 rounded-r-xl shadow-sm">
            <h3 className="font-bold text-amber-900 text-lg mb-2">📋 Ketentuan Lampiran Wajib Pendaftaran</h3>
            <ol className="list-decimal list-inside text-sm text-slate-700 space-y-1.5 leading-relaxed">
              <li><b>KTM (Kartu Tanda Mahasiswa)</b> atau Surat Keterangan Kuliah Aktif.</li>
              <li><b>Surat Pengantar</b> dari instansi/kampus/sekolah.</li>
              <li><b>Formulir Permohonan Magang</b> (<a href="https://docs.google.com/document/d/1-y2Z3eAoS3irhl7XpiPIfg91O862u1YnZGZ9ialcuoU/edit?tab=t.0" target="_blank" rel="noreferrer" className="text-blue-600 underline font-semibold">Unduh Template</a>).</li>
              <li><b>Daftar Riwayat Hidup (CV)</b>.</li>
              <li><b>Portofolio</b> (<a href="http://s.bps.go.id/CTH_PORTOFOLIO" target="_blank" rel="noreferrer" className="text-blue-600 underline">s.bps.go.id/CTH_PORTOFOLIO</a>).</li>
              <li><b>Karya Infografis / Video Grafis / Content Statistik</b>.</li>
              <li><b>Bukti 4 Screenshot Follow Media Sosial BPS Kota Semarang</b>.</li>
            </ol>
          </div>
        </div>
      </FadeIn>

      <FadeIn delay={200}>
        <div className="sv-card max-w-4xl mx-auto my-6">
          <h2 className="sv-title">Formulir Pendaftaran Magang</h2>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="sv-label">Nama Lengkap (Sesuai Akun)</label>
                <input type="text" value={user?.name || ''} readOnly className="input-field bg-slate-100 cursor-not-allowed text-slate-900 font-bold" />
              </div>
              <div>
                <label className="sv-label">NIM / NISN</label>
                <input type="text" value={nim} onChange={(e) => setNim(e.target.value)} required className="input-field text-slate-900" placeholder="Masukkan NIM atau NISN" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="sv-label">Asal Kampus / Sekolah</label>
                <input type="text" value={asal} onChange={(e) => setAsal(e.target.value)} required className="input-field text-slate-900" placeholder="Contoh: Universitas Diponegoro" />
              </div>
              <div>
                <label className="sv-label">Nomor Telepon (WhatsApp)</label>
                <input type="text" value={noTelp} onChange={(e) => setNoTelp(e.target.value)} required className="input-field text-slate-900" placeholder="Contoh: 081234567890" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="sv-label">Pilih Divisi Penempatan</label>
                <select value={divisiId} onChange={(e) => setDivisiId(e.target.value)} required className="input-field text-slate-900 bg-white">
                  <option value="">-- Pilih Divisi --</option>
                  {quotas.map(q => (
                    <option key={q.id} value={q.id}>
                      {q.divisi} (Kapasitas Maksimal: {q.total} Kursi)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="sv-label">Rencana Periode Magang</label>
                <div className="flex gap-2">
                  <input
                    type="date"
                    min={today}
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (endDate && e.target.value > endDate) {
                        setEndDate('');
                      }
                    }}
                    required
                    className="input-field text-slate-900"
                    title="Tanggal Mulai"
                  />
                  <input
                    type="date"
                    min={startDate || today}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                    className="input-field text-slate-900"
                    title="Tanggal Selesai"
                  />
                </div>
              </div>
            </div>

            {/* Info Proaktif Periode Penuh & Notifikasi Ketersediaan Kuota Real-time */}
            {(bookedRanges.length > 0 || dateAvailability) && (
              <div className="space-y-2.5">
                {bookedRanges.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-blue-50/80 border border-blue-200 text-xs text-blue-900">
                    <span className="font-bold">ℹ️ Jadwal yang sudah penuh di {selectedDivisiObj?.divisi}: </span>
                    {bookedRanges.map((r, i) => (
                      <span
                        key={i}
                        className="inline-block bg-white px-2 py-0.5 rounded border border-blue-200 font-semibold mr-1.5 mt-1"
                      >
                        {formatIndoDate(r.start)} – {formatIndoDate(r.end)}
                      </span>
                    ))}
                  </div>
                )}

                {dateAvailability && (
                  <div
                    className={`p-3.5 rounded-xl text-xs border leading-relaxed ${dateAvailability.isAvailable
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-red-50 text-red-800 border-red-200'
                      }`}
                  >
                    {dateAvailability.error ? (
                      <p className="font-semibold">⚠️ {dateAvailability.error}</p>
                    ) : dateAvailability.isAvailable ? (
                      <p>
                        ✅ <strong>Jadwal Tersedia!</strong> Tersisa minimal{' '}
                        <strong>{dateAvailability.remainingSeats} kursi</strong> pada rentang{' '}
                        {formatIndoDate(startDate)} – {formatIndoDate(endDate)}.
                      </p>
                    ) : (
                      <div>
                        <p>
                          ❌ <strong>Kuota Penuh!</strong> Divisi ini sudah mencapai kapasitas maksimal (
                          {selectedDivisiObj?.total} kursi) pada{' '}
                          <strong>
                            {formatIndoDate(dateAvailability.fullDates[0])}
                            {dateAvailability.fullDates.length > 1
                              ? ` s.d. ${formatIndoDate(dateAvailability.fullDates[dateAvailability.fullDates.length - 1])}`
                              : ''}
                          </strong>{' '}
                          ({dateAvailability.fullDates.length} hari).
                        </p>
                        {dateAvailability.nextAvailableDate && (
                          <p className="mt-1 font-semibold text-red-900">
                            💡 Saran: Ubah tanggal mulai menjadi{' '}
                            <u>{formatIndoDate(dateAvailability.nextAvailableDate)}</u> atau pilih divisi lain.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Dokumen Utama */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
              <div>
                <label className="sv-label">1. Unggah KTM / Surat Kuliah Aktif (PDF/Foto, Max 2MB)</label>
                <label className={`sv-upload ${ktmError ? 'sv-upload-error' : ktmFile ? 'sv-upload-success' : 'sv-upload-default'}`}>
                  <input type="file" accept=".pdf,image/*" className="hidden" onChange={(e) => handleFileValidation(e, setKtmFile, setKtmError, false, 2097152)} required />
                  <p className="font-bold text-xs truncate">{ktmFile ? ktmFile.name : '📁 Klik untuk Pilih File KTM'}</p>
                  {ktmError && <p className="text-red-500 text-xs mt-1">{ktmError}</p>}
                </label>
              </div>
              <div>
                <label className="sv-label">2. Surat Pengantar (PDF, Max 2MB)</label>
                <label className={`sv-upload ${suratError ? 'sv-upload-error' : suratFile ? 'sv-upload-success' : 'sv-upload-default'}`}>
                  <input type="file" accept=".pdf" className="hidden" onChange={(e) => handleFileValidation(e, setSuratFile, setSuratError, true, 2097152)} required />
                  <p className="font-bold text-xs truncate">{suratFile ? suratFile.name : '📁 Klik untuk Pilih Surat Pengantar'}</p>
                  {suratError && <p className="text-red-500 text-xs mt-1">{suratError}</p>}
                </label>
              </div>
              <div>
                <label className="sv-label">3. Daftar Riwayat Hidup / CV (PDF, Max 2MB)</label>
                <label className={`sv-upload ${cvError ? 'sv-upload-error' : cvFile ? 'sv-upload-success' : 'sv-upload-default'}`}>
                  <input type="file" accept=".pdf" className="hidden" onChange={(e) => handleFileValidation(e, setCvFile, setCvError, true, 2097152)} required />
                  <p className="font-bold text-xs truncate">{cvFile ? cvFile.name : '📁 Klik untuk Pilih CV'}</p>
                  {cvError && <p className="text-red-500 text-xs mt-1">{cvError}</p>}
                </label>
              </div>
              <div>
                <label className="sv-label">4. Portofolio ({isDivisiIT ? 'Mahasiswa TI' : 'Mahasiswa Non-TI'}) (PDF, Max 2MB)</label>
                <label className={`sv-upload ${portoError ? 'sv-upload-error' : portoFile ? 'sv-upload-success' : 'sv-upload-default'}`}>
                  <input type="file" accept=".pdf" className="hidden" onChange={(e) => handleFileValidation(e, setPortoFile, setPortoError, true, 2097152)} required />
                  <p className="font-bold text-xs truncate">{portoFile ? portoFile.name : '📁 Klik untuk Pilih Portofolio'}</p>
                  {portoError && <p className="text-red-500 text-xs mt-1">{portoError}</p>}
                </label>
              </div>
            </div>

            {/* Verifikasi Follow Media Sosial BPS */}
            <div className="bg-slate-50 p-5 rounded-xl border border-slate-200 mt-4">
              <h4 className="font-bold text-slate-800 mb-2">📲 Verifikasi Follow & Bukti Screenshot</h4>
              <p className="text-xs text-slate-500 mb-4">Klik link untuk mengikuti akun resmi, lalu <b>langsung unggah screenshot</b> untuk masing-masing platform.</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-5">
                {/* 1. Instagram */}
                <div className="flex flex-col gap-2">
                  <button type="button" onClick={() => handleFollowAction('ig', 'https://www.instagram.com/bpskotasemarang?vrfl=dmRvcHEzYzUzZWli')} className="py-2.5 px-4 rounded-lg font-bold text-xs flex items-center justify-between transition bg-pink-600 hover:bg-pink-700 text-white shadow-sm">
                    <span>📷 Instagram</span><span>{followed.ig ? '✔ Sudah' : 'Ikuti ➔'}</span>
                  </button>
                  <label className={`sv-upload h-auto py-2 px-2 ${igError ? 'sv-upload-error' : igFile ? 'sv-upload-success' : 'sv-upload-default'}`}>
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleFileValidation(e, setIgFile, setIgError, false, 1048576)} required />
                    <p className="font-bold text-[10px] truncate">{igFile ? igFile.name : '+ Upload SS IG'}</p>
                    {igError && <p className="text-red-500 text-[10px]">{igError}</p>}
                  </label>
                </div>

                {/* 2. Facebook */}
                <div className="flex flex-col gap-2">
                  <button type="button" onClick={() => handleFollowAction('fb', 'https://www.facebook.com/share/19ZXZDXPby/')} className="py-2.5 px-4 rounded-lg font-bold text-xs flex items-center justify-between transition bg-blue-600 hover:bg-blue-700 text-white shadow-sm">
                    <span>📘 Facebook</span><span>{followed.fb ? '✔ Sudah' : 'Ikuti ➔'}</span>
                  </button>
                  <label className={`sv-upload h-auto py-2 px-2 ${fbError ? 'sv-upload-error' : fbFile ? 'sv-upload-success' : 'sv-upload-default'}`}>
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleFileValidation(e, setFbFile, setFbError, false, 1048576)} required />
                    <p className="font-bold text-[10px] truncate">{fbFile ? fbFile.name : '+ Upload SS FB'}</p>
                    {fbError && <p className="text-red-500 text-[10px]">{fbError}</p>}
                  </label>
                </div>

                {/* 3. TikTok */}
                <div className="flex flex-col gap-2">
                  <button type="button" onClick={() => handleFollowAction('tt', 'https://www.tiktok.com/@bps.kota.semarang?_r=1&_t=ZS-9Awv7An1UdK')} className="py-2.5 px-4 rounded-lg font-bold text-xs flex items-center justify-between transition bg-slate-900 hover:bg-black text-white shadow-sm">
                    <span>🎵 TikTok</span><span>{followed.tt ? '✔ Sudah' : 'Ikuti ➔'}</span>
                  </button>
                  <label className={`sv-upload h-auto py-2 px-2 ${ttError ? 'sv-upload-error' : ttFile ? 'sv-upload-success' : 'sv-upload-default'}`}>
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleFileValidation(e, setTtFile, setTtError, false, 1048576)} required />
                    <p className="font-bold text-[10px] truncate">{ttFile ? ttFile.name : '+ Upload SS TikTok'}</p>
                    {ttError && <p className="text-red-500 text-[10px]">{ttError}</p>}
                  </label>
                </div>

                {/* 4. YouTube */}
                <div className="flex flex-col gap-2">
                  <button type="button" onClick={() => handleFollowAction('yt', 'https://youtube.com/@bpskotasemarang8647?si=X9zCyF5OO98SqXLP')} className="py-2.5 px-4 rounded-lg font-bold text-xs flex items-center justify-between transition bg-red-600 hover:bg-red-700 text-white shadow-sm">
                    <span>▶ YouTube</span><span>{followed.yt ? '✔ Sudah' : 'Ikuti ➔'}</span>
                  </button>
                  <label className={`sv-upload h-auto py-2 px-2 ${ytError ? 'sv-upload-error' : ytFile ? 'sv-upload-success' : 'sv-upload-default'}`}>
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleFileValidation(e, setYtFile, setYtError, false, 1048576)} required />
                    <p className="font-bold text-[10px] truncate">{ytFile ? ytFile.name : '+ Upload SS YT'}</p>
                    {ytError && <p className="text-red-500 text-[10px]">{ytError}</p>}
                  </label>
                </div>
              </div>

              {!allSocialsFollowed && (
                <p className="text-xs text-amber-600 font-medium mt-4 text-center">⚠ Harap klik keempat link media sosial di atas agar tombol Kirim Berkas dapat diakses.</p>
              )}
            </div>

            <div className="flex justify-end pt-4">
              <button
                type="submit"
                disabled={isLoading || !allSocialsFollowed || (dateAvailability && !dateAvailability.isAvailable)}
                className="btn-primary px-8 py-3 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? 'Mengunggah & Mengirim...' : 'Kirim Berkas Pendaftaran'}
              </button>
            </div>
          </form>
        </div>
      </FadeIn>

      <div className="max-w-4xl mx-auto px-4 mb-12">
        <QuotaTable quotas={quotas} pendaftar={pendaftar} />
      </div>
    </div>
  );
};

export default SeleksiView;