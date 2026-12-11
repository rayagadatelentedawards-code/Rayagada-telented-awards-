import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from './api.js';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import HomePage from './pages/HomePage.jsx';
import SeasonsPage from './pages/SeasonsPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import VotePage from './pages/VotePage.jsx';
import GalleryPage from './pages/GalleryPage.jsx';
import AboutContactPage from './pages/AboutContactPage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import SeatBookingPage from './pages/SeatBookingPage.jsx';

const VALID_PAGES = new Set(['home', 'seasons', 'register', 'seats', 'vote', 'gallery', 'about', 'admin']);

function getInitialPage() {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  return VALID_PAGES.has(hash) ? hash : 'home';
}

export default function App() {
  const [page, setPage] = useState(getInitialPage);
  const [meta, setMeta] = useState(null);
  const [voter, setVoter] = useState(null);
  const [voterHistory, setVoterHistory] = useState([]);
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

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
    const data = await apiRequest('/api/voter/me', { auth: 'voter' });
    setVoter(data.voter || null);
    setVoterHistory(data.history || []);
  }, []);

  const refreshAdmin = useCallback(async () => {
    const data = await apiRequest('/api/admin/me', { auth: 'admin' });
    setAdmin(data.admin || null);
  }, []);

  useEffect(() => {
    Promise.all([refreshMeta(), refreshVoter(), refreshAdmin()])
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [refreshMeta, refreshVoter, refreshAdmin]);

  return (
    <>
      <div className="site-bg-backdrop" aria-hidden="true">
        <div className="site-bg-photo" />
        <div className="site-bg-overlay" />
      </div>

      <div className="site-foreground">
        <Navbar page={page} onNavigate={navigate} voter={voter} admin={admin} />

      <main style={{ flex: 1 }}>
        {loading && !meta ? (
          <div className="container" style={{ padding: '60px 18px', textAlign: 'center', color: 'var(--text-muted)' }}>
            Loading Rayagada Talented Awards...
          </div>
        ) : (
          <div key={page} className="page-slice-enter">
            {page === 'home' && <HomePage meta={meta} onNavigate={navigate} />}
            {page === 'seasons' && <SeasonsPage meta={meta} onNavigate={navigate} />}
            {page === 'register' && (
              <RegisterPage meta={meta} onRefreshMeta={refreshMeta} onNavigate={navigate} />
            )}
            {page === 'seats' && <SeatBookingPage meta={meta} />}
            {page === 'vote' && (
              <VotePage
                meta={meta}
                voter={voter}
                voterHistory={voterHistory}
                onRefreshVoter={refreshVoter}
                onRefreshMeta={refreshMeta}
              />
            )}
            {page === 'gallery' && <GalleryPage meta={meta} />}
            {page === 'about' && <AboutContactPage meta={meta} />}
            {page === 'admin' && (
              <AdminPage
                meta={meta}
                admin={admin}
                onRefreshAdmin={refreshAdmin}
                onRefreshMeta={refreshMeta}
              />
            )}
          </div>
        )}
      </main>

      <Footer onNavigate={navigate} />
      </div>
    </>
  );
}
