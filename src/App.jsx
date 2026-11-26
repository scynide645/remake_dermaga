import React, { useState, useEffect, lazy, Suspense } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import GuestView from './pages/GuestView';
import { supabase } from './supabase';
import AuthModal from './Auth/AuthModal';
import './styles/App.css';

// Lazy load halaman Peserta dan Admin agar ukuran bundle awal ringan
const SeleksiView = lazy(() => import('./pages/SeleksiView'));
const PelaksanaanView = lazy(() => import('./pages/PelaksanaanView'));
const AdminLayout = lazy(() => import('./pages/Admin/AdminLayout'));

const App = () => {
  const [user, setUser] = useState(null);
  const [quotas, setQuotas] = useState([]);
  const [pendaftar, setPendaftar] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');

  const handleOpenAuth = (mode) => {
    setAuthMode(mode);
    setIsAuthOpen(true);
  };

  // 1. FUNGSI UTAMA UNTUK MENARIK SEMUA DATA DARI SUPABASE
  const fetchData = async () => {
    try {
      // Ambil data Divisi (Kapasitas Maksimal)
      const { data: qData, error: qError } = await supabase.from('divisi').select('*');
      if (qError) throw qError;

      if (qData) {
        setQuotas(qData.map(item => ({
          id: item.id,
          divisi: item.nama_divisi,
          total: item.total_kuota
        })));
      }

      // Ambil data Pendaftar
      const { data: pData, error: pError } = await supabase.from('pendaftaran').select('*');
      if (pError) throw pError;

      if (pData) {
        setPendaftar(pData);
      }
    } catch (error) {
      console.error('Gagal memuat data dari Supabase:', error.message);
    }
  };

  useEffect(() => {
    fetchData();

    const isRecovery = window.location.hash.includes('type=recovery');

    if (isRecovery) {
      handleOpenAuth('update_password');
      setLoading(false);
    } else {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user) handleUserSession(session.user);
        setLoading(false);
      });
    }

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        handleOpenAuth('update_password');
      } else if (event === 'SIGNED_IN' && session) {
        if (!window.location.hash.includes('type=recovery')) {
          handleUserSession(session.user);
        }
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const handleUserSession = async (u) => {
    const email = u.email || '';
    const fullName = u.user_metadata?.display_name ||
      u.user_metadata?.nama_lengkap ||
      u.name ||
      email.split('@')[0];
    const role = u.user_metadata?.role || u.role || 'peserta';
    let statusAktif = u.user_metadata?.status_akun || 'seleksi';

    if (email === 'admin@bps.go.id') {
      setUser({ id: u.id, email, name: 'Administrator', role: 'admin', status: 'lulus' });
      return;
    } else if (email === 'peserta.lulus@bps.go.id') {
      setUser({ id: u.id, email, name: 'Budi Peserta Lulus (Demo)', role: 'peserta', status: 'lulus' });
      return;
    } else if (email === 'peserta.seleksi@bps.go.id') {
      setUser({ id: u.id, email, name: 'Ani Peserta Seleksi (Demo)', role: 'peserta', status: 'seleksi' });
      return;
    }

    try {
      const { data: regData } = await supabase
        .from('pendaftaran')
        .select('status_seleksi')
        .eq('user_id', u.id)
        .maybeSingle();

      if (regData && regData.status_seleksi) {
        statusAktif = regData.status_seleksi;
      }
    } catch (err) {
      console.error("Gagal mengecek status seleksi:", err);
    }

    setUser({
      id: u.id,
      email: email,
      name: fullName,
      role: role,
      status: (statusAktif === 'diterima' ? 'lulus' : 'seleksi')
    });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  if (loading) {
    return <div className="flex h-screen items-center justify-center font-bold text-slate-500">Memuat Sistem...</div>;
  }

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <Navbar user={user} onLogout={handleLogout} onOpenAuth={handleOpenAuth} />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        initialMode={authMode}
        onAuthSuccess={(userData) => {
          handleUserSession(userData);
          setIsAuthOpen(false);
        }}
      />

      <main className="flex-grow">
        <Suspense
          fallback={
            <div className="flex h-64 items-center justify-center font-medium text-slate-500 text-sm">
              Memuat halaman...
            </div>
          }
        >
          {!user ? (
            <GuestView quotas={quotas} pendaftar={pendaftar} />
          ) : user.role === 'admin' ? (
            <AdminLayout
              user={user}
              onLogout={handleLogout}
              quotas={quotas}
              pendaftar={pendaftar}
              refreshData={fetchData}
            />
          ) : user.status === 'lulus' || user.status === 'diterima' ? (
            <PelaksanaanView user={user} />
          ) : (
            <SeleksiView quotas={quotas} pendaftar={pendaftar} user={user} refreshData={fetchData} />
          )}
        </Suspense>
      </main>

      {user?.role !== 'admin' && <Footer />}
    </div>
  );
};

export default App;