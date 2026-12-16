import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { apiRequest, getAdminToken, getVoterToken, setAdminToken } from './api.js';
import { useDeviceInterface, useScrollReveal } from './lib/useDeviceInterface.js';
import { useGlobal3dTilt } from './lib/useTilt3d.js';
import AmbientBackdrop from './components/AmbientBackdrop.jsx';
import Navbar from './components/Navbar.jsx';
import AndroidBottomNav from './components/AndroidBottomNav.jsx';
import LiveNotificationToast from './components/LiveNotificationToast.jsx';
import Footer from './components/Footer.jsx';
import HomePage from './pages/HomePage.jsx';

const SeasonsPage = lazy(() => import('./pages/SeasonsPage.jsx'));
const RegisterPage = lazy(() => import('./pages/RegisterPage.jsx'));
const VotePage = lazy(() => import('./pages/VotePage.jsx'));
const VoterLoginPage = lazy(() => import('./pages/VoterLoginPage.jsx'));
const GalleryPage = lazy(() => import('./pages/GalleryPage.jsx'));
const AboutContactPage = lazy(() => import('./pages/AboutContactPage.jsx'));
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));
const SeatBookingPage = lazy(() => import('./pages/SeatBookingPage.jsx'));
const LegalPage = lazy(() => import('./pages/LegalPage.jsx'));

const VALID_PAGES = new Set([
  'home',
  'seasons',
  'register',
  'seats',
  'vote',
  'voter-login',
  'gallery',
  'about',
  'admin',
  'privacy',
  'terms',
]);

function getInitialPage() {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  if (VALID_PAGES.has(hash)) return hash;
  const p = window.location.pathname.replace(/\/+$/, '');
  if (p === '/privacy-policy') return 'privacy';
  if (p === '/terms') return 'terms';
  return 'home';
}

export default function App() {
  const [page, setPage] = useState(getInitialPage);
  const [meta, setMeta] = useState(null);
  const [voter, setVoter] = useState(null);
  const [voterHistory, setVoterHistory] = useState([]);
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);
  const { uiMode } = useDeviceInterface();

  useScrollReveal(`${page}-${uiMode}-${meta?.seasons?.length || 0}`);
  useGlobal3dTilt();

  const navigate = useCallback((nextPage) => {
    if (!VALID_PAGES.has(nextPage)) return;
    window.location.hash = nextPage === 'home' ? '' : `#/${nextPage}`;
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onHashChange = () => setPage(getInitialPage());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const refreshMeta = useCallback(async () => {
    const data = await apiRequest('/api/meta');
    setMeta(data);
  }, []);

  const refreshVoter = useCallback(async () => {
    if (!getVoterToken()) {
      setVoter(null);
      setVoterHistory([]);
      return;
    }
    const data = await apiRequest('/api/voter/me', { auth: 'voter' });
    setVoter(data.voter || null);
    setVoterHistory(data.history || []);
  }, []);

  const refreshAdmin = useCallback(async () => {
    if (!getAdminToken()) {
      setAdmin(null);
      return;
    }
    const data = await apiRequest('/api/admin/me', { auth: 'admin' });
    setAdmin(data.admin || null);
  }, []);

  useEffect(() => {
    const rawHash = window.location.hash.replace(/^#/, '');
    const handleMagicLink = async () => {
      if (rawHash.includes('access_token=')) {
        const params = new URLSearchParams(rawHash);
        const accessToken = params.get('access_token');
        if (accessToken) {
          try {
            const res = await apiRequest('/api/admin/supabase-session', {
              method: 'POST',
              body: { access_token: accessToken },
            });
            if (res?.token) {
              setAdminToken(res.token);
              window.location.hash = '#/admin';
              setPage('admin');
            }
          } catch {
            // Fall through and let normal admin screen show
          }
        }
      }
    };

    handleMagicLink()
      .then(() => Promise.all([refreshMeta(), refreshVoter(), refreshAdmin()]))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [refreshMeta, refreshVoter, refreshAdmin]);

  // Retry /api/meta automatically if server is waking up from Render free-tier sleep
  useEffect(() => {
    if (meta) return undefined;
    const retryId = setInterval(() => {
      refreshMeta().catch(() => {});
    }, 4000);
    return () => clearInterval(retryId);
  }, [meta, refreshMeta]);

  // Keep live season indicators, timer state, and QR config fresh across tabs & PWA resume
  useEffect(() => {
    const syncLive = () => {
      if (document.visibilityState === 'visible') {
        refreshMeta().catch(() => {});
      }
    };
    window.addEventListener('focus', syncLive);
    document.addEventListener('visibilitychange', syncLive);
    const id = setInterval(syncLive, 30000);
    return () => {
      window.removeEventListener('focus', syncLive);
      document.removeEventListener('visibilitychange', syncLive);
      clearInterval(id);
    };
  }, [refreshMeta]);

  const pageFallback = (
    <div className="container" style={{ padding: '60px 18px', textAlign: 'center', color: 'var(--text-muted)' }}>
      Loading Rayagada Talented Awards...
    </div>
  );

  return (
    <>
      <AmbientBackdrop />

      <div className="site-foreground">
        <Navbar
          page={page}
          onNavigate={navigate}
          voter={voter}
          admin={admin}
          uiMode={uiMode}
          announcements={meta?.announcements || []}
        />

        <main style={{ flex: 1 }}>
          {page === 'home' ? (
            <div key="home" className="page-slice-enter">
              <HomePage
                meta={meta}
                uiMode={uiMode}
                onNavigate={navigate}
                onRefreshMeta={refreshMeta}
              />
            </div>
          ) : loading && !meta ? (
            pageFallback
          ) : (
            <Suspense fallback={pageFallback}>
              <div key={page} className="page-slice-enter">
                {page === 'seasons' && <SeasonsPage meta={meta} onNavigate={navigate} />}
                {page === 'register' && (
                  <RegisterPage meta={meta} onRefreshMeta={refreshMeta} onNavigate={navigate} />
                )}
                {page === 'seats' && <SeatBookingPage meta={meta} uiMode={uiMode} />}
                {page === 'vote' && (
                  <VotePage
                    meta={meta}
                    voter={voter}
                    voterHistory={voterHistory}
                    onRefreshVoter={refreshVoter}
                    onRefreshMeta={refreshMeta}
                    onNavigate={navigate}
                  />
                )}
                {page === 'voter-login' && (
                  <VoterLoginPage
                    meta={meta}
                    voter={voter}
                    voterHistory={voterHistory}
                    onRefreshVoter={refreshVoter}
                    onNavigate={navigate}
                  />
                )}
                {page === 'gallery' && <GalleryPage meta={meta} uiMode={uiMode} />}
                {page === 'about' && <AboutContactPage meta={meta} />}
                {(page === 'privacy' || page === 'terms') && (
                  <LegalPage mode={page} meta={meta} onNavigate={navigate} />
                )}
                {page === 'admin' && (
                  <AdminPage
                    meta={meta}
                    admin={admin}
                    uiMode={uiMode}
                    onRefreshAdmin={refreshAdmin}
                    onRefreshMeta={refreshMeta}
                  />
                )}
              </div>
            </Suspense>
          )}
        </main>

        <Footer onNavigate={navigate} meta={meta} />
        <LiveNotificationToast
          announcements={meta?.announcements || []}
          uiMode={uiMode}
          onOpenEvents={() => navigate('seasons')}
        />
        {uiMode === 'android' && (
          <AndroidBottomNav
            currentPage={page}
            onNavigate={navigate}
            voter={voter}
            admin={admin}
          />
        )}
      </div>
    </>
  );
}
