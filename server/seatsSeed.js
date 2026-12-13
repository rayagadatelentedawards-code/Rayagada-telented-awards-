import { db } from './db.js';

export const AUDITORIUM_LAYOUT_SPEC = [
  {
    code: 'BALCONY_YOUTH_L',
    label: 'Balcony · Youth (Left)',
    price: 149,
    rows: [
      { row: 'A', from: 1, to: 22, status: 'available' },
      { row: 'B', from: 1, to: 22, status: 'available' },
    ],
  },
  {
    code: 'BALCONY_YOUTH_R',
    label: 'Balcony · Youth (Right)',
    price: 149,
    rows: [
      { row: 'C', from: 1, to: 22, status: 'available' },
      { row: 'D', from: 1, to: 23, status: 'available' },
    ],
  },
  {
    code: 'ARTISTS_SPECIAL',
    label: 'Artists (₹1 Special)',
    price: 1,
    rows: [
      { row: 'E', from: 1, to: 22, status: 'available' },
      { row: 'F', from: 1, to: 24, status: 'available' },
    ],
  },
  {
    code: 'TOP_ARENA',
    label: 'Top Arena',
    price: 249,
    rows: [
      { row: 'A', from: 1, to: 25, status: 'available' },
      { row: 'B', from: 1, to: 23, status: 'available' },
      { row: 'C', from: 1, to: 22, status: 'available' },
      { row: 'D', from: 1, to: 23, status: 'available' },
      { row: 'E', from: 1, to: 22, status: 'available' },
      { row: 'F', from: 1, to: 23, status: 'available' },
      { row: 'G', from: 1, to: 14, status: 'available' },
    ],
  },
  {
    code: 'MID_ARENA',
    label: 'Mid Arena',
    price: 299,
    rows: [
      { row: 'H', from: 1, to: 23, status: 'available' },
      { row: 'I', from: 1, to: 22, status: 'available' },
      { row: 'J', from: 1, to: 23, status: 'available' },
      { row: 'K', from: 1, to: 22, status: 'available' },
      { row: 'L', from: 1, to: 23, status: 'available' },
      { row: 'M', from: 1, to: 22, status: 'available' },
    ],
  },
  {
    code: 'SIDE_MEDIA_L',
    label: 'Left Side (Front Row) Media',
    price: 399,
    rows: [
      { row: 'N', from: 1, to: 4, status: 'available' },
      { row: 'O', from: 1, to: 4, status: 'available' },
      { row: 'P', from: 1, to: 4, status: 'available' },
      { row: 'Q', from: 1, to: 4, status: 'available' },
      { row: 'R', from: 1, to: 4, status: 'available' },
    ],
  },
  {
    code: 'SIDE_MEDIA_R',
    label: 'Right Side (Front Row) Media',
    price: 399,
    rows: [
      { row: 'N', from: 20, to: 23, status: 'available' },
      { row: 'O', from: 19, to: 22, status: 'available' },
      { row: 'P', from: 20, to: 23, status: 'available' },
      { row: 'Q', from: 19, to: 22, status: 'available' },
      { row: 'R', from: 20, to: 23, status: 'available' },
    ],
  },
  {
    code: 'FRONT_PHOTOGRAPHY',
    label: 'Front Row (Photography)',
    price: 499,
    rows: [{ row: 'N', from: 5, to: 18, status: 'available' }],
  },
  {
    code: 'FRONT_SENIORS',
    label: 'Front Row (Seniors Artist)',
    price: 499,
    rows: [{ row: 'O', from: 5, to: 18, status: 'available' }],
  },
  {
    code: 'FAMILY_GUESTS',
    label: 'Family Guests',
    price: 499,
    rows: [{ row: 'P', from: 5, to: 18, status: 'available' }],
  },
  {
    code: 'CELEBRITY_GUESTS',
    label: 'Celebrity Guests',
    price: 699,
    rows: [{ row: 'Q', from: 5, to: 18, status: 'available' }],
  },
  {
    code: 'VIP_GUESTS',
    label: 'VIP Guests',
    price: 999,
    rows: [{ row: 'R', from: 5, to: 18, status: 'available' }],
  },
  {
    code: 'SPECIAL_GUESTS',
    label: 'Special Guests (Sofa & Tables)',
    price: 1499,
    rows: [
      { row: 'S', from: 1, to: 6, status: 'available' },
      { row: 'T', from: 1, to: 6, status: 'available' },
      { row: 'U', from: 1, to: 6, status: 'available' },
    ],
  },
];

export function ensureSeatsForSeason(seasonId) {
  const existingCount = db
    .prepare('SELECT COUNT(*) AS count FROM seats WHERE season_id = ?')
    .get(seasonId).count;
  if (existingCount > 0) return;

  const insertSection = db.prepare(`
    INSERT INTO seat_sections (season_id, code, label, price, sort_order)
    VALUES (?, ?, ?, ?, ?)
  `);

  const insertSeat = db.prepare(`
    INSERT INTO seats (season_id, section_code, row_label, seat_number, seat_code, status, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    let seatSort = 1;
    AUDITORIUM_LAYOUT_SPEC.forEach((sec, secIdx) => {
      insertSection.run(seasonId, sec.code, sec.label, sec.price, secIdx + 1);
      for (const r of sec.rows) {
        for (let num = r.from; num <= r.to; num += 1) {
          const seatCode = `${sec.code}-${r.row}-${num}`;
          insertSeat.run(seasonId, sec.code, r.row, num, seatCode, r.status, seatSort++);
        }
      }
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
