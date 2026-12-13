import express from 'express';
import {
  createRateLimiter,
  createBruteForceGuard,
  getClientIp,
  getSecurityEvents,
  recordSecurityEvent,
} from './security.js';

export function createSupabaseRouter(store, upload) {
  const router = express.Router();

  const adminAuthLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 12,
    name: 'admin_auth',
    message: 'Too many admin authentication attempts. Please wait 15 minutes.',
  });
  const voterOtpLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 15,
    name: 'voter_otp',
    message: 'Too many OTP requests from your connection. Please wait a few minutes.',
  });
  const publicWriteLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 30,
    name: 'public_write',
    message: 'Too many submissions in a short window. Please wait a few minutes.',
  });

  const adminBruteGuard = createBruteForceGuard({ maxFailures: 5, lockMs: 15 * 60 * 1000 });
  const voterBruteGuard = createBruteForceGuard({ maxFailures: 6, lockMs: 10 * 60 * 1000 });

  function extractToken(req) {
    const header = req.headers.authorization || '';
    return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  }

  async function requireSbAdmin(req, res, next) {
    try {
      const session = await store.getSession(extractToken(req));
      if (!session || session.role !== 'admin') {
        return res.status(401).json({ error: 'Admin authentication required.' });
      }
      req.admin = session;
      next();
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  async function requireSbVoter(req, res, next) {
    try {
      const token = extractToken(req);
      const session = await store.getSession(token);
      if (!session || session.role !== 'voter' || !session.subject_id) {
        return res.status(401).json({ error: 'Phone-verified voter profile required.' });
      }
      const voter = await store.getVoterById(session.subject_id);
      if (!voter || !voter.phone_verified) {
        return res.status(401).json({ error: 'Verified voter account not found.' });
      }
      req.voter = voter;
      req.session = session;
      next();
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  const asyncWrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

  // Only handle requests once Supabase schema is initialized
  router.use(async (req, res, next) => {
    if (!store.isReady()) {
      const init = await store.initAndSeed().catch(() => ({ ready: false }));
      if (!init.ready) return next('router');
    }
    return next();
  });

  router.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      database: 'supabase',
      show: 'Rayagada Talented Awards',
      organizer: 'Maa Majhighariani Entertainment Trust',
    });
  });

  router.get('/api/auth/supabase-status', asyncWrap(async (_req, res) => {
    res.json(await store.getSupabaseAuthStatus());
  }));

  router.get('/api/meta', asyncWrap(async (_req, res) => {
    res.json(await store.getMeta());
  }));

  router.get('/api/seasons/:id/results', asyncWrap(async (req, res) => {
    const data = await store.getSeasonResults(Number(req.params.id));
    if (!data) return res.status(404).json({ error: 'Season not found.' });
    res.json(data);
  }));

  router.post(
    '/api/registrations',
    publicWriteLimiter,
    upload.fields([
      { name: 'passport_photo', maxCount: 1 },
      { name: 'work_file', maxCount: 1 },
    ]),
    asyncWrap(async (req, res) => {
      const result = await store.createRegistration(req.body || {}, req.files);
      if (result.error) return res.status(result.status).json({ error: result.error });
      res.status(result.status).json(result.data);
    })
  );

  router.post('/api/registrations/:id/pay', asyncWrap(async (req, res) => {
    const result = await store.payRegistration(Number(req.params.id), req.body || {});
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.get('/api/registrations/status', asyncWrap(async (req, res) => {
    const result = await store.getRegistrationStatus(req.query.code);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.get('/api/payment-qr', asyncWrap(async (_req, res) => {
    res.json(await store.getPaymentQr());
  }));

  router.get('/api/seasons/:id/nominees', asyncWrap(async (req, res) => {
    const categoryId = req.query.category_id ? Number(req.query.category_id) : null;
    res.json(await store.getSeasonNominees(Number(req.params.id), categoryId));
  }));

  router.post('/api/voter/request-otp', voterOtpLimiter, asyncWrap(async (req, res) => {
    const result = await store.requestVoterOtp(req.body?.full_name, req.body?.phone);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json({
      ...result.data,
      message: `Verification OTP sent via SMS to ${result.data.phone}.`,
    });
  }));

  router.post('/api/voter/verify-otp', voterOtpLimiter, asyncWrap(async (req, res) => {
    const ip = getClientIp(req);
    const guardKey = `voter:${ip}:${String(req.body?.phone || '').trim()}`;
    const lock = voterBruteGuard.check(guardKey);
    if (lock.blocked) return res.status(429).json({ error: lock.error });

    const result = await store.verifyVoterOtp(req.body?.full_name, req.body?.phone, req.body?.otp);
    if (result.error) {
      voterBruteGuard.recordFailure(guardKey, ip, 'voter_otp_fail');
      return res.status(result.status).json({ error: result.error });
    }
    voterBruteGuard.clear(guardKey);
    res.json(result.data);
  }));

  router.get('/api/voter/me', asyncWrap(async (req, res) => {
    const session = await store.getSession(extractToken(req));
    res.json(await store.getVoterMe(session));
  }));

  router.patch('/api/voter/profile', requireSbVoter, asyncWrap(async (req, res) => {
    const result = await store.updateVoterProfile(req.voter, req.body || {});
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.post('/api/voter/logout', asyncWrap(async (req, res) => {
    res.json(await store.logoutSession(extractToken(req)));
  }));

  router.post('/api/votes', requireSbVoter, asyncWrap(async (req, res) => {
    const result = await store.castVote(req.voter, req.body?.season_id, req.body?.participant_id);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.get('/api/gallery', asyncWrap(async (req, res) => {
    const seasonId = req.query.season_id ? Number(req.query.season_id) : null;
    res.json(await store.getGallery(seasonId, false));
  }));

  router.post('/api/gallery/submit', publicWriteLimiter, upload.single('gallery_image'), asyncWrap(async (req, res) => {
    const result = await store.submitPublicGalleryImage(req.body || {}, req.file);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.post('/api/ratings', publicWriteLimiter, asyncWrap(async (req, res) => {
    const result = await store.submitRating(req.body || {});
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.post('/api/contact', publicWriteLimiter, asyncWrap(async (req, res) => {
    const { name, email, message } = req.body || {};
    if (!name?.trim() || !email?.trim() || !message?.trim()) {
      return res.status(400).json({ error: 'Name, email, and message are required.' });
    }
    res.status(201).json(await store.createContactMessage(req.body));
  }));

  router.post('/api/admin/login', adminAuthLimiter, asyncWrap(async (req, res) => {
    const ip = getClientIp(req);
    const guardKey = `admin:${ip}`;
    const lock = adminBruteGuard.check(guardKey);
    if (lock.blocked) return res.status(429).json({ error: lock.error });

    const result = await store.loginAdmin(req.body?.email, req.body?.password);
    if (result.error) {
      adminBruteGuard.recordFailure(guardKey, ip, 'admin_login_fail');
      recordSecurityEvent('admin_login_rejected', `Failed login for ${String(req.body?.email || '').slice(0, 80)}`, ip);
      return res.status(result.status).json({ error: result.error });
    }
    adminBruteGuard.clear(guardKey);
    res.json(result.data);
  }));

  router.post('/api/admin/request-otp', adminAuthLimiter, asyncWrap(async (req, res) => {
    const result = await store.requestAdminOtp(req.body?.email, req.body?.redirect_to);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json({
      ...result.data,
      message: result.data.demo_otp
        ? `Admin OTP sent to ${result.data.email} (Demo Mode OTP: ${result.data.demo_otp})`
        : `Supabase Auth login OTP / link sent to ${result.data.email}. Check your inbox.`,
    });
  }));

  router.post('/api/admin/verify-otp', adminAuthLimiter, asyncWrap(async (req, res) => {
    const ip = getClientIp(req);
    const guardKey = `admin_otp:${ip}`;
    const lock = adminBruteGuard.check(guardKey);
    if (lock.blocked) return res.status(429).json({ error: lock.error });

    const result = await store.verifyAdminOtp(req.body?.email, req.body?.otp);
    if (result.error) {
      adminBruteGuard.recordFailure(guardKey, ip, 'admin_otp_fail');
      return res.status(result.status).json({ error: result.error });
    }
    adminBruteGuard.clear(guardKey);
    res.json(result.data);
  }));

  router.post('/api/admin/supabase-session', asyncWrap(async (req, res) => {
    const result = await store.exchangeAdminSupabaseToken(req.body?.access_token);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json(result.data);
  }));

  router.get('/api/admin/me', asyncWrap(async (req, res) => {
    const session = await store.getSession(extractToken(req));
    if (!session || session.role !== 'admin') return res.json({ admin: null });
    res.json({ admin: { email: session.identifier } });
  }));

  router.post('/api/admin/logout', asyncWrap(async (req, res) => {
    const session = await store.getSession(extractToken(req));
    if (session && session.role === 'admin') await store.logoutSession(session.token);
    res.json({ ok: true });
  }));

  router.get('/api/admin/overview', requireSbAdmin, asyncWrap(async (_req, res) => {
    res.json(await store.getAdminOverview());
  }));

  router.post('/api/admin/seasons', requireSbAdmin, asyncWrap(async (req, res) => {
    const result = await store.createSeason(req.body || {});
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.put('/api/admin/seasons/:id', requireSbAdmin, asyncWrap(async (req, res) => {
    const result = await store.updateSeason(Number(req.params.id), req.body || {});
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.patch('/api/admin/participants/:id/status', requireSbAdmin, asyncWrap(async (req, res) => {
    const { approval_status } = req.body || {};
    if (!['pending', 'approved', 'rejected'].includes(approval_status)) {
      return res.status(400).json({ error: 'Invalid approval status.' });
    }
    res.json(await store.updateParticipantStatus(Number(req.params.id), approval_status));
  }));

  router.post('/api/admin/participants/:id/approve-payment', requireSbAdmin, asyncWrap(async (req, res) => {
    const result = await store.reviewParticipantPayment(Number(req.params.id), true);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.post('/api/admin/participants/:id/reject-payment', requireSbAdmin, asyncWrap(async (req, res) => {
    const result = await store.reviewParticipantPayment(Number(req.params.id), false);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.post('/api/admin/payment-qr', requireSbAdmin, upload.single('qr_image'), asyncWrap(async (req, res) => {
    const result = await store.uploadPaymentQr(req.body || {}, req.file);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.delete('/api/admin/payment-qr/:qrType', requireSbAdmin, asyncWrap(async (req, res) => {
    const result = await store.clearPaymentQr(req.params.qrType);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.post('/api/admin/seasons/:id/finalize-winners', requireSbAdmin, asyncWrap(async (req, res) => {
    const result = await store.finalizeSeasonWinners(Number(req.params.id));
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.get('/api/admin/gallery', requireSbAdmin, asyncWrap(async (req, res) => {
    const seasonId = req.query.season_id ? Number(req.query.season_id) : null;
    res.json(await store.getGallery(seasonId, true));
  }));

  router.post('/api/admin/gallery', requireSbAdmin, upload.single('gallery_image'), asyncWrap(async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Image file is required.' });
    if (!req.body?.title?.trim()) return res.status(400).json({ error: 'Image title is required.' });
    const result = await store.addGalleryImage(req.body, req.file);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.patch('/api/admin/gallery/:id', requireSbAdmin, asyncWrap(async (req, res) => {
    const result = await store.updateGalleryItem(Number(req.params.id), req.body || {});
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.delete('/api/admin/gallery/:id', requireSbAdmin, asyncWrap(async (req, res) => {
    const result = await store.deleteGalleryImage(Number(req.params.id));
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.patch('/api/admin/voters/:id/verify', requireSbAdmin, asyncWrap(async (req, res) => {
    const result = await store.toggleVoterVerified(Number(req.params.id), Boolean(req.body?.phone_verified));
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.post('/api/admin/categories', requireSbAdmin, asyncWrap(async (req, res) => {
    const result = await store.createCategory(req.body || {});
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.delete('/api/admin/categories/:id', requireSbAdmin, asyncWrap(async (req, res) => {
    const result = await store.deleteCategory(Number(req.params.id));
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.post('/api/admin/announcements', requireSbAdmin, asyncWrap(async (req, res) => {
    const result = await store.addAnnouncement(req.body || {});
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.delete('/api/admin/announcements/:id', requireSbAdmin, asyncWrap(async (req, res) => {
    const result = await store.deleteAnnouncement(req.params.id);
    res.status(result.status).json(result.data);
  }));

  router.delete('/api/admin/ratings/:id', requireSbAdmin, asyncWrap(async (req, res) => {
    const result = await store.deleteRating(req.params.id);
    res.status(result.status).json(result.data);
  }));

  router.patch('/api/admin/website-content', requireSbAdmin, asyncWrap(async (req, res) => {
    const result = await store.updateWebsiteContent(req.body || {});
    res.status(result.status).json(result.data);
  }));

  router.get('/api/admin/notifications', requireSbAdmin, asyncWrap(async (_req, res) => {
    res.json(await store.getNotificationOverview());
  }));

  router.patch('/api/admin/notifications', requireSbAdmin, asyncWrap(async (req, res) => {
    try {
      res.json(await store.updateNotificationConfig(req.body || {}));
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  }));

  router.get('/api/admin/security-events', requireSbAdmin, (_req, res) => {
    res.json({ events: getSecurityEvents() });
  });

  router.post('/api/admin/notifications/test', requireSbAdmin, asyncWrap(async (req, res) => {
    const out = await store.testNotification(req.body || {});
    if (out.error) return res.status(400).json({ error: out.error });
    res.json(out);
  }));

  router.delete('/api/admin/notifications/logs', requireSbAdmin, asyncWrap(async (_req, res) => {
    res.json(await store.clearNotificationLogs());
  }));

  // Auditorium seats
  router.get('/api/seasons/:id/seats', asyncWrap(async (req, res) => {
    const data = await store.getSeasonSeats(Number(req.params.id), req.query.holder_id || '');
    if (!data) return res.status(404).json({ error: 'Season not found.' });
    res.json(data);
  }));

  router.post('/api/seasons/:id/seats/lock', publicWriteLimiter, asyncWrap(async (req, res) => {
    const result = await store.lockSeasonSeats(Number(req.params.id), req.body || {});
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.post('/api/admin/auditorium-stage', requireSbAdmin, upload.single('stage_poster'), asyncWrap(async (req, res) => {
    const result = await store.updateStageConfig(req.body || {}, req.file);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.post('/api/seasons/:id/seats/book', publicWriteLimiter, asyncWrap(async (req, res) => {
    const body = req.body || {};
    if (!Array.isArray(body.seat_codes) || body.seat_codes.length === 0) {
      return res.status(400).json({ error: 'Please select at least one available seat.' });
    }
    if (body.seat_codes.length > 10) {
      return res.status(400).json({ error: 'You can book up to 10 seats per transaction.' });
    }
    if (!String(body.booker_name || '').trim()) {
      return res.status(400).json({ error: 'Full name is required to confirm your seat booking.' });
    }
    const result = await store.bookSeats(Number(req.params.id), body);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.get('/api/seasons/:id/seats/lookup', asyncWrap(async (req, res) => {
    res.json(await store.lookupSeatBookings(Number(req.params.id), req.query.q));
  }));

  router.get('/api/admin/seasons/:id/seats', requireSbAdmin, asyncWrap(async (req, res) => {
    res.json(await store.getAdminSeats(Number(req.params.id)));
  }));

  router.patch('/api/admin/seats/section-price', requireSbAdmin, asyncWrap(async (req, res) => {
    const { season_id, price } = req.body || {};
    if (!Number(season_id) || Number.isNaN(Number(price)) || Number(price) < 0) {
      return res.status(400).json({ error: 'Valid season and non-negative seat amount required.' });
    }
    res.json(await store.updateSectionPrice(req.body));
  }));

  router.patch('/api/admin/seats/toggle', requireSbAdmin, asyncWrap(async (req, res) => {
    if (!['available', 'booked', 'unavailable'].includes(req.body?.status)) {
      return res.status(400).json({ error: 'Status must be available, booked, or unavailable.' });
    }
    res.json(await store.toggleSeats(req.body));
  }));

  router.post('/api/admin/seat-bookings/:id/approve', requireSbAdmin, asyncWrap(async (req, res) => {
    const result = await store.approveSeatBooking(Number(req.params.id));
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.post('/api/admin/seat-bookings/:id/cancel', requireSbAdmin, asyncWrap(async (req, res) => {
    const result = await store.cancelSeatBooking(Number(req.params.id));
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(result.status).json(result.data);
  }));

  router.use((err, _req, res, _next) => {
    const status = err?.status || (err?.code === 'LIMIT_FILE_SIZE' ? 413 : 500);
    res.status(status).json({ error: err.message || 'Server error.' });
  });

  return router;
}
