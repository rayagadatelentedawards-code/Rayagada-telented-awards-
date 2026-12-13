export const HALL_BOUNDS = {
  minX: -11.0,
  maxX: 11.0,
  minZ: -13.0,
  maxZ: 15.2,
  minFloorY: 1.1,
  maxCeilingY: 9.7,
};

export const STAGE_CENTER = [0, 2.85, -17.6];

export const SEAT_COLORS = {
  available: '#1a7540', // Deep natural emerald theater velvet
  booked: '#9a1c26',    // Classic auditorium burgundy crimson
  selected: '#eab308',  // Satin champagne gold
  reserved: '#d97706',  // Warm amber hold
  unavailable: '#475569', // Matte charcoal cloth
};

export const CAMERA_PRESETS = {
  overview: {
    label: 'Overview (Rear)',
    position: [0, 6.2, 13.8],
    target: [0, 2.2, -14.5],
  },
  stage: {
    label: 'Stage Close-Up',
    position: [0, 3.2, -7.8],
    target: [0, 3.0, -18.8],
  },
  balcony: {
    label: 'Balcony Youth',
    position: [0, 6.6, 14.6],
    target: [0, 4.1, 8.8],
  },
  top_arena: {
    label: 'Top Arena',
    position: [-6.8, 3.8, 7.8],
    target: [0, 1.3, 2.6],
  },
  mid_arena: {
    label: 'Mid Arena',
    position: [7.2, 3.0, 2.2],
    target: [0, 0.7, -2.5],
  },
  front_vip: {
    label: 'Front & VIP',
    position: [0, 2.8, -3.5],
    target: [0, 1.2, -10.5],
  },
  side_media: {
    label: 'Side Media Wings',
    position: [-8.2, 3.4, -3.2],
    target: [0, 1.6, -12.0],
  },
};

function rowLinearX(indexZeroBased, totalInGroup, minX, maxX, centerAisleGap = 0) {
  if (totalInGroup <= 1) return (minX + maxX) / 2;
  if (centerAisleGap <= 0) {
    const t = indexZeroBased / (totalInGroup - 1);
    return minX + t * (maxX - minX);
  }
  const halfLeft = Math.floor(totalInGroup / 2);
  const halfRight = totalInGroup - halfLeft;
  const span = maxX - minX - centerAisleGap;
  const step = span / Math.max(totalInGroup - 1, 1);
  if (indexZeroBased < halfLeft) {
    return minX + indexZeroBased * step;
  }
  const rightIdx = indexZeroBased - halfLeft;
  const rightStart = (minX + maxX) / 2 + centerAisleGap / 2;
  const rightSpan = maxX - rightStart;
  const rightStep = halfRight > 1 ? rightSpan / (halfRight - 1) : 0;
  return rightStart + rightIdx * rightStep;
}

/**
 * Maps all 550 database seats cleanly into reconstructed Biju Patnaik Auditorium coordinates.
 */
export function computeAuditoriumSeats3D(seats = []) {
  // Pre-group seat numbers per (section_code + row_label) to space cleanly across real hall geometry
  const rowCounts = new Map();
  for (const s of seats) {
    const k = `${s.section_code}:${s.row_label}`;
    if (!rowCounts.has(k)) rowCounts.set(k, []);
    rowCounts.get(k).push(s.seat_number);
  }
  for (const arr of rowCounts.values()) arr.sort((a, b) => a - b);

  return seats.map((seat, idx) => {
    const key = `${seat.section_code}:${seat.row_label}`;
    const nums = rowCounts.get(key) || [seat.seat_number];
    const posIdx = Math.max(0, nums.indexOf(seat.seat_number));
    const count = nums.length;

    let x = 0;
    let y = 0.08;
    let z = 0;
    let yaw = 0;
    let isSofa = false;
    let sightlineNote = 'Clear main floor perspective toward Biju Patnaik Stage.';

    switch (seat.section_code) {
      case 'BALCONY_YOUTH_L': {
        const isRear = seat.row_label === 'B';
        x = rowLinearX(posIdx, count, -10.9, -0.9, 0);
        z = isRear ? 12.1 : 10.6;
        y = isRear ? 4.78 : 4.35;
        yaw = Math.atan2(x, Math.max(1, 16 + z)) * 0.22;
        sightlineNote = isRear
          ? 'Elevated upper balcony rear tier overlooking the entire hall.'
          : 'Balcony front row right behind the cream & steel balustrade.';
        break;
      }
      case 'BALCONY_YOUTH_R': {
        const isRear = seat.row_label === 'D';
        x = rowLinearX(posIdx, count, 0.9, 10.9, 0);
        z = isRear ? 12.1 : 10.6;
        y = isRear ? 4.78 : 4.35;
        yaw = Math.atan2(x, Math.max(1, 16 + z)) * 0.22;
        sightlineNote = isRear
          ? 'Elevated right balcony rear tier with panoramic hall sightline.'
          : 'Right balcony front row overlooking Main Arena & stage LED wall.';
        break;
      }
      case 'ARTISTS_SPECIAL': {
        const isRear = seat.row_label === 'E';
        x = rowLinearX(posIdx, count, -9.8, 9.8, 1.1);
        z = isRear ? 8.7 : 7.8;
        y = isRear ? 1.98 : 1.78;
        yaw = Math.atan2(x, Math.max(1, 16 + z)) * 0.18;
        sightlineNote = 'Terraced artist seating beneath balcony soffit — natural stage framing.';
        break;
      }
      case 'TOP_ARENA': {
        const rows = ['G', 'F', 'E', 'D', 'C', 'B', 'A'];
        const rIdx = Math.max(0, rows.indexOf(seat.row_label));
        const halfSpan = seat.row_label === 'G' ? 6.4 : 10.1;
        x = rowLinearX(posIdx, count, -halfSpan, halfSpan, 1.0);
        z = 1.4 + rIdx * 0.88;
        y = 0.82 + rIdx * 0.135;
        yaw = Math.atan2(x, Math.max(1, 16 + z)) * 0.14;
        sightlineNote = 'Elevated mid-rear arena row with full-stage audio & LED visibility.';
        break;
      }
      case 'MID_ARENA': {
        const rows = ['M', 'L', 'K', 'J', 'I', 'H'];
        const rIdx = Math.max(0, rows.indexOf(seat.row_label));
        x = rowLinearX(posIdx, count, -8.8, 8.8, 0.9);
        z = -4.2 + rIdx * 0.88;
        y = 0.26 + rIdx * 0.085;
        yaw = Math.atan2(x, Math.max(1, 16 + z)) * 0.12;
        sightlineNote = 'Balanced center-hall acoustic sweet spot facing the LED stage.';
        break;
      }
      case 'SIDE_MEDIA_L': {
        const rows = ['R', 'Q', 'P', 'O', 'N'];
        const rIdx = Math.max(0, rows.indexOf(seat.row_label));
        x = -9.9 + posIdx * 0.72;
        z = -9.2 + rIdx * 0.92;
        y = 0.06 + rIdx * 0.03;
        yaw = -0.26; // Angled inward toward center stage per real auditorium photo
        sightlineNote = 'Angled left media wing close to stage apron & speaker tower.';
        break;
      }
      case 'SIDE_MEDIA_R': {
        const rows = ['R', 'Q', 'P', 'O', 'N'];
        const rIdx = Math.max(0, rows.indexOf(seat.row_label));
        x = 7.7 + posIdx * 0.72;
        z = -9.2 + rIdx * 0.92;
        y = 0.06 + rIdx * 0.03;
        yaw = 0.26; // Angled inward toward center stage
        sightlineNote = 'Angled right media wing facing podium & stage performance zone.';
        break;
      }
      case 'VIP_GUESTS':
      case 'CELEBRITY_GUESTS':
      case 'FAMILY_GUESTS':
      case 'FRONT_SENIORS':
      case 'FRONT_PHOTOGRAPHY': {
        const order = ['VIP_GUESTS', 'CELEBRITY_GUESTS', 'FAMILY_GUESTS', 'FRONT_SENIORS', 'FRONT_PHOTOGRAPHY'];
        const rIdx = Math.max(0, order.indexOf(seat.section_code));
        x = rowLinearX(posIdx, count, -5.8, 5.8, 0.9);
        z = -9.2 + rIdx * 0.92;
        y = 0.06 + rIdx * 0.03;
        yaw = Math.atan2(x, Math.max(1, 17 + z)) * 0.08;
        sightlineNote = 'Prime front-block close-up view directly facing stage performers.';
        break;
      }
      case 'SPECIAL_GUESTS': {
        const rows = ['S', 'T', 'U'];
        const rIdx = Math.max(0, rows.indexOf(seat.row_label));
        x = rowLinearX(posIdx, count, -5.0, 5.0, 1.3);
        z = -12.1 + rIdx * 0.95;
        y = 0.04;
        isSofa = true;
        sightlineNote = 'Frontmost VIP Sofa & Guest Table zone directly below the stage.';
        break;
      }
      default: {
        x = ((idx % 20) - 10) * 0.7;
        z = Math.floor(idx / 20) * 0.9 - 6;
        y = 0.2;
      }
    }

    // Realistic seated human eye height above the tier surface
    const eyeHeight = isSofa ? 1.04 : 1.09;
    const eyePos = [x, y + eyeHeight, z - 0.14];
    const lookAt = [0, seat.section_code.startsWith('BALCONY') ? 2.45 : 2.9, -18.2];

    return {
      ...seat,
      index: idx,
      position3D: [x, y, z],
      yaw,
      isSofa,
      eyePos,
      lookAt,
      sightlineNote,
    };
  });
}

export function clampCameraToHall(pos) {
  pos.x = Math.max(HALL_BOUNDS.minX, Math.min(HALL_BOUNDS.maxX, pos.x));
  pos.z = Math.max(HALL_BOUNDS.minZ, Math.min(HALL_BOUNDS.maxZ, pos.z));
  // Keep camera cleanly above balcony floor when in the elevated balcony footprint, or above lower floor elsewhere
  const minFloorAtPos = pos.z >= 9.0 ? Math.max(HALL_BOUNDS.minFloorY, pos.y > 3.2 ? 4.85 : 1.15) : HALL_BOUNDS.minFloorY;
  pos.y = Math.max(minFloorAtPos, Math.min(HALL_BOUNDS.maxCeilingY, pos.y));
}
