import React, { useEffect, useState } from 'react';
import FadeIn from '../components/FadeIn';
import { supabase } from '../supabase';
import { getTodayLocal } from '../utils/capacityUtils';

const PelaksanaanView = ({ user }) => {
  const [userDivisi, setUserDivisi] = useState('Memuat Divisi...');
  const [periode, setPeriode] = useState(null);

  useEffect(() => {
    const fetchDivisi = async () => {
      if (user?.id) {
        try {
          const { data, error } = await supabase
            .from('pendaftaran')
            .select(`
              divisi_id,
              tanggal_mulai,
              tanggal_akhir,
              divisi (
                nama_divisi
              )
            `)
            .eq('user_id', user.id)
            .maybeSingle();

          if (error) throw error;

          if (data) {
            if (data.tanggal_mulai && data.tanggal_akhir) {
              setPeriode({ mulai: data.tanggal_mulai, akhir: data.tanggal_akhir });
            }
            if (data.divisi) {
              const nama = Array.isArray(data.divisi)
                ? data.divisi[0]?.nama_divisi
                : data.divisi.nama_divisi;
              setUserDivisi(nama || 'Divisi Belum Dipilih');
            }
          } else if (user.email === 'peserta.lulus@bps.go.id') {
            setUserDivisi('Pengembangan IT & Statistik (Demo)');
          } else {
            setUserDivisi('Belum Mengisi Formulir');
          }
        } catch (err) {
          console.error("Gagal mengambil data divisi:", err.message);
          setUserDivisi(user.email === 'peserta.lulus@bps.go.id' ? 'Pengembangan IT & Statistik (Demo)' : 'Penempatan Umum');
        }
      }
    };

    fetchDivisi();
  }, [user]);

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const today = getTodayLocal();
  const isUpcoming = periode && today < periode.mulai;
  const isFinished = periode && today > periode.akhir;

  // Susunan menu pelaksanaan magang
  const menus = [
    {
      step: "01",
      title: "Absensi Harian",
      icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
      desc: "Isi daftar hadir masuk dan pulang setiap hari kerja.",
      link: "https://docs.google.com/forms/d/e/1FAIpQLSfy37MhTvDVGGCklo_QNwgvut4g2xwo4jLEPIjQAn23QTTpRw/viewform"
    },
    {
      step: "02",
      title: "G-Form Kegiatan Harian",
      icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2",
      desc: "Catat dan laporkan aktivitas magang harian Anda.",
      link: "https://docs.google.com/forms/d/e/1FAIpQLSdLIjIjeB_gZqv9CbkIEqku6jpEZpyPNjInTecm9uk3GfK_vQ/viewform"
    },
    {
      step: "INFO",
      title: "Rekap Response Harian",
      icon: "M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1",
      desc: "Lihat hasil rekapan pengisian kegiatan harian.",
      link: "https://docs.google.com/spreadsheets/d/15v0VIzoLXIH0ub3HKd17vNlq-b6gOqtM4m6QiMin0oM/edit?gid=842150949#gid=842150949"
    },
    {
      step: "03",
      title: "Sheet Kegiatan Harian",
      icon: "M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z",
      desc: "Khusus Mahasiswa TI untuk pengisian manual & rekap.",
      link: "https://docs.google.com/spreadsheets/d/1h10vFhh64ecM8-_pQCAMFly3YwdvrN2hchbivnr-v4o/edit?gid=1938509773#gid=1938509773"
    },
    {
      step: "04",
      title: "Dokumentasi & Administrasi",
      icon: "M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z",
      desc: "Akses folder Google Drive dokumentasi dan administrasi.",
      link: "https://drive.google.com/drive/folders/1kpU5Quxk2dmevFnaKqw9ryvzKyCz5weL"
    },
    {
      step: "05",
      title: "Laporan Akhir Magang",
      icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
      desc: "Cek format dan pedoman penulisan laporan akhir.",
      link: "https://docs.google.com/document/d/1SpKCjlPpXwIlmsC3XmGBjXpeBCl01hx4/edit"
    },
    {
      step: "06",
      title: "Presentasi Laporan",
      icon: "M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z",
      desc: "Unggah dan akses folder bahan presentasi akhir.",
      link: "https://drive.google.com/drive/folders/1lczKeEN6xRNihyNVNnql3MSX1DTu63e4"
    }
  ];

  return (
    <div className="py-10 md:py-12 bg-slate-50 min-h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">

        {/* Banner Utama */}
        <FadeIn>
          <div className="bg-emerald-600 text-white p-7 md:p-9 rounded-2xl shadow-lg mb-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 bg-emerald-800/80 text-emerald-100 text-[11px] font-bold tracking-wider uppercase px-3 py-1 rounded-full mb-3 border border-emerald-500/30">
                <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse"></span>
                Lulus Seleksi Magang
              </div>
              <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-2">
                Selamat Datang di Portal Pelaksanaan
              </h2>
              <p className="text-emerald-100 text-sm md:text-base leading-relaxed">
                Gunakan tautan layanan di bawah ini untuk mengisi presensi harian, logbook kegiatan, serta administrasi laporan magang Anda.
              </p>
            </div>

            {/* Kartu Informasi Penempatan & Periode */}
            <div className="bg-white/95 backdrop-blur-sm text-slate-800 px-6 py-4 rounded-xl shadow-md border border-emerald-400/30 min-w-[260px] shrink-0">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                  Divisi Penempatan
                </span>
                {periode && (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isUpcoming
                        ? 'bg-amber-100 text-amber-700'
                        : isFinished
                          ? 'bg-slate-100 text-slate-600'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                  >
                    {isUpcoming ? 'Terjadwal' : isFinished ? 'Selesai' : 'Aktif'}
                  </span>
                )}
              </div>

              <p className="text-base font-extrabold text-slate-900 leading-snug">
                {userDivisi}
              </p>

              {periode && (
                <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-600 font-medium">
                  <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span>
                    {formatDate(periode.mulai)} – {formatDate(periode.akhir)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </FadeIn>

        {/* Sub-header Grid */}
        <div className="flex items-center justify-between mb-5 px-1">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Menu & Tautan Administrasi
          </h3>
          <span className="text-xs text-slate-400">Klik kartu untuk membuka formulir/folder</span>
        </div>

        {/* Grid Menu Pelaksanaan */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {menus.map((menu, idx) => (
            <FadeIn delay={idx * 75} key={idx} className="h-full">
              <a
                href={menu.link}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col justify-between bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-lg hover:-translate-y-1 hover:border-orange-400 transition-all duration-200 group h-full"
              >
                <div>
                  {/* Baris Atas: Ikon & Badge Langkah */}
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-12 h-12 bg-blue-50 text-blue-900 rounded-xl flex items-center justify-center group-hover:bg-orange-500 group-hover:text-white transition-colors duration-200">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={menu.icon}></path>
                      </svg>
                    </div>
                    <span className="text-[11px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-md bg-slate-100 text-slate-500 group-hover:bg-orange-50 group-hover:text-orange-600 transition-colors">
                      {menu.step === 'INFO' ? 'Rekap' : `Tahap ${menu.step}`}
                    </span>
                  </div>

                  {/* Judul & Deskripsi */}
                  <h4 className="font-bold text-base text-slate-800 mb-1.5 group-hover:text-orange-600 transition-colors">
                    {menu.title}
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {menu.desc}
                  </p>
                </div>

                {/* Footer Kartu */}
                <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-blue-900 group-hover:text-orange-600 transition-colors">
                  <span>Buka Tautan</span>
                  <svg className="w-4 h-4 transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </div>
              </a>
            </FadeIn>
          ))}
        </div>

      </div>
    </div>
  );
};

export default PelaksanaanView;