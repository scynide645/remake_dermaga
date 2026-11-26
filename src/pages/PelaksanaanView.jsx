import React, { useEffect, useState } from 'react';
import FadeIn from '../components/FadeIn';
import { supabase } from '../supabase';
import { getTodayLocal } from '../utils/capacityUtils';

const PelaksanaanView = ({ user }) => {
  const [userDivisi, setUserDivisi] = useState('Memuat Divisi...');
  const [periode, setPeriode] = useState(null);
  const [menus, setMenus] = useState([]);
  const [isLoadingMenus, setIsLoadingMenus] = useState(true);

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
              divisi ( nama_divisi )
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

    const fetchMenus = async () => {
      setIsLoadingMenus(true);
      try {
        const { data, error } = await supabase
          .from('menu_pelaksanaan')
          .select('*')
          .order('urutan', { ascending: true });

        if (error) throw error;
        setMenus(data || []);
      } catch (err) {
        console.error("Gagal memuat tautan pelaksanaan:", err.message);
      } finally {
        setIsLoadingMenus(false);
      }
    };

    fetchDivisi();
    fetchMenus();
  }, [user]);

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const today = getTodayLocal();
  const isUpcoming = periode && today < periode.mulai;
  const isFinished = periode && today > periode.akhir;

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
        {isLoadingMenus ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-slate-500 font-medium">
            Memuat daftar tautan layanan...
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {menus.map((menu, idx) => (
              <FadeIn delay={idx * 75} key={menu.id} className="h-full">
                <a
                  href={menu.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col justify-between bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-lg hover:-translate-y-1 hover:border-orange-400 transition-all duration-200 group h-full"
                >
                  <div>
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

                    <h4 className="font-bold text-base text-slate-800 mb-1.5 group-hover:text-orange-600 transition-colors">
                      {menu.title}
                    </h4>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      {menu.description}
                    </p>
                  </div>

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
        )}

      </div>
    </div>
  );
};

export default PelaksanaanView;