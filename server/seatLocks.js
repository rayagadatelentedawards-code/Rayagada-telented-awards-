const HOLD_TTL_MS = 5 * 60 * 1000; // 5-minute temporary seat lock during checkout

const locksByKey = new Map();

function makeKey(seasonId, seatCode) {
  return `${Number(seasonId)}:${String(seatCode || '').trim()}`;
}

function purgeExpired(now = Date.now()) {
  for (const [key, entry] of locksByKey.entries()) {
    if (!entry || entry.expiresAt <= now) {
      locksByKey.delete(key);
    }
  }
}

export function getSeasonLocksMap(seasonId) {
  purgeExpired();
  const sidPrefix = `${Number(seasonId)}:`;
  const result = new Map();
  for (const [key, entry] of locksByKey.entries()) {
    if (key.startsWith(sidPrefix)) {
      result.set(key.slice(sidPrefix.length), entry);
    }
  }
  return result;
}

export function enrichSeatsWithLocks(seats, seasonId, holderId = '', unavailableSet = new Set()) {
  const activeLocks = getSeasonLocksMap(seasonId);
  const cleanHolder = String(holderId || '').trim();
  const now = Date.now();
  return seats.map((s) => {
    if (s.status === 'unavailable' || unavailableSet.has(s.seat_code)) {
      return { ...s, effective_status: 'unavailable', hold_expires_at: null };
    }
    if (s.status === 'booked') {
      return { ...s, effective_status: 'booked', hold_expires_at: null };
    }
    const lock = activeLocks.get(s.seat_code);
    if (lock && lock.expiresAt > now) {
      if (cleanHolder && lock.holderId === cleanHolder) {
        return { ...s, effective_status: 'held_by_me', hold_expires_at: new Date(lock.expiresAt).toISOString() };
      }
      return { ...s, effective_status: 'reserved', hold_expires_at: new Date(lock.expiresAt).toISOString() };
    }
    return { ...s, effective_status: 'available', hold_expires_at: null };
  });
}

export function syncSeatHolds({ seasonId, seatCodes = [], holderId = '', unavailableOrBookedSet = new Set() }) {
  purgeExpired();
  const cleanHolder = String(holderId || '').trim();
  if (!cleanHolder) return { ok: false, status: 400, error: 'Missing seat session holder ID.' };

  const requested = [...new Set((seatCodes || []).map((c) => String(c || '').trim()).filter(Boolean))];
  if (requested.length > 10) {
    return { ok: false, status: 400, error: 'You can hold up to 10 seats at a time.' };
  }

  const now = Date.now();
  const sidPrefix = `${Number(seasonId)}:`;

  // Check conflicts first before modifying holder's existing holds
  for (const code of requested) {
    if (unavailableOrBookedSet.has(code)) {
      return { ok: false, status: 409, error: `Seat ${code} is no longer available.` };
    }
    const existing = locksByKey.get(makeKey(seasonId, code));
    if (existing && existing.expiresAt > now && existing.holderId !== cleanHolder) {
      return { ok: false, status: 409, error: `Seat ${code} is temporarily reserved by another customer.` };
    }
  }

  // Release any seats this holder no longer holds
  for (const [key, entry] of locksByKey.entries()) {
    if (key.startsWith(sidPrefix) && entry.holderId === cleanHolder) {
      const code = key.slice(sidPrefix.length);
      if (!requested.includes(code)) {
        locksByKey.delete(key);
      }
    }
  }

  // Acquire/refresh requested seats
  const expiresAt = now + HOLD_TTL_MS;
  for (const code of requested) {
    locksByKey.set(makeKey(seasonId, code), { holderId: cleanHolder, expiresAt });
  }

  return { ok: true, held_codes: requested, expires_at: new Date(expiresAt).toISOString() };
}

export function checkBookingLockConflicts(seasonId, seatCodes = [], holderId = '') {
  purgeExpired();
  const cleanHolder = String(holderId || '').trim();
  const now = Date.now();
  const conflicted = [];
  for (const code of seatCodes) {
    const lock = locksByKey.get(makeKey(seasonId, code));
    if (lock && lock.expiresAt > now && (!cleanHolder || lock.holderId !== cleanHolder)) {
      conflicted.push(code);
    }
  }
  return conflicted;
}

export function releaseSeatHolds(seasonId, seatCodes = [], holderId = '') {
  const cleanHolder = String(holderId || '').trim();
  for (const code of seatCodes) {
    const key = makeKey(seasonId, code);
    const lock = locksByKey.get(key);
    if (lock && (!cleanHolder || lock.holderId === cleanHolder)) {
      locksByKey.delete(key);
    }
  }
}
