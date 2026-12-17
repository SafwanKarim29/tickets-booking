// Authentic Eden Gardens, Kolkata stadium configuration, matches, blocks, tiers, and seat maps

export const MATCHES = [
  {
    id: 'ind-aus-odi',
    title: 'India vs Australia — 2nd ODI',
    shortTitle: 'IND vs AUS',
    series: 'Border-Gavaskar ODI Series • Day-Night',
    date: 'Sun, 20 Dec 2026',
    time: '1:30 PM IST (Floodlights at Dusk)',
    gatesOpen: '10:30 AM IST',
    homeTeam: { code: 'IND', name: 'India', color: '#1d6feb' },
    awayTeam: { code: 'AUS', name: 'Australia', color: '#eab308' },
    defaultLighting: 'twilight',
    priceMultiplier: 1.0,
    soldSeed: 17,
    bannerTag: 'Selling Fast'
  },
  {
    id: 'kkr-mi-t20',
    title: 'Kolkata Knight Riders vs Mumbai Indians',
    shortTitle: 'KKR vs MI',
    series: 'T20 Premier League • Night Match',
    date: 'Fri, 25 Dec 2026',
    time: '7:30 PM IST',
    gatesOpen: '5:00 PM IST',
    homeTeam: { code: 'KKR', name: 'Kolkata Knight Riders', color: '#7c3aed' },
    awayTeam: { code: 'MI', name: 'Mumbai Indians', color: '#0284c7' },
    defaultLighting: 'night',
    priceMultiplier: 1.25,
    soldSeed: 29,
    bannerTag: 'High Demand'
  },
  {
    id: 'ind-eng-test',
    title: 'India vs England — 3rd Test (Day 1)',
    shortTitle: 'IND vs ENG',
    series: 'Historic Test Match • Red Ball',
    date: 'Thu, 07 Jan 2027',
    time: '9:30 AM IST',
    gatesOpen: '8:00 AM IST',
    homeTeam: { code: 'IND', name: 'India', color: '#1d6feb' },
    awayTeam: { code: 'ENG', name: 'England', color: '#dc2626' },
    defaultLighting: 'day',
    priceMultiplier: 0.75,
    soldSeed: 11,
    bannerTag: 'Best Value'
  }
];

export const TIER_CONFIG = {
  club: {
    id: 'club',
    label: 'Club House & Hospitality',
    shortLabel: 'VIP / Club',
    color: '#f59e0b',
    hoverColor: '#fbbf24',
    rows: 6,
    seatsPerRow: 14,
    innerRx: 80,
    innerRz: 88,
    outerRx: 102,
    outerRz: 110,
    baseY: 7.5,
    risePerRow: 1.15
  },
  lower: {
    id: 'lower',
    label: 'Lower Tier',
    shortLabel: 'Lower',
    color: '#10b981',
    hoverColor: '#34d399',
    rows: 10,
    seatsPerRow: 18,
    innerRx: 81,
    innerRz: 89,
    outerRx: 103,
    outerRz: 111,
    baseY: 2.6,
    risePerRow: 1.05
  },
  upper: {
    id: 'upper',
    label: 'Upper Tier',
    shortLabel: 'Upper',
    color: '#38bdf8',
    hoverColor: '#7dd3fc',
    rows: 12,
    seatsPerRow: 20,
    innerRx: 106,
    innerRz: 114,
    outerRx: 129,
    outerRz: 137,
    baseY: 16.5,
    risePerRow: 1.12
  }
};

// Angles in degrees: 270 deg (-Z) is Pavilion End (Dr. B.C. Roy Club House), 90 deg (+Z) is High Court End
export const STAND_BLOCKS = [
  {
    id: 'club-house',
    name: 'Dr. B.C. Roy Club House',
    shortName: 'Club House',
    gate: 'Gate 1 & 2 (VIP)',
    startDeg: 253,
    endDeg: 287,
    hasLower: false,
    hasUpper: false,
    hasClub: true,
    sightline: 'Straight Down the Pitch (Pavilion End)',
    vibe: 'Iconic Members Pavilion • Lounge Dining & Covered Balcony',
    tiers: {
      club: { basePrice: 9500, viewRating: 4.9, viewNote: 'Elevated straight-on bowler’s arm sightline with shaded hospitality lounge.' }
    }
  },
  {
    id: 'block-a',
    name: 'Block A',
    shortName: 'A',
    gate: 'Gate 3',
    startDeg: 289,
    endDeg: 319,
    hasLower: true,
    hasUpper: true,
    sightline: 'Fine Leg / Pavilion Wing',
    vibe: 'Close to Players’ Dressing Room & Pavilion Entry',
    tiers: {
      lower: { basePrice: 3200, viewRating: 4.6, viewNote: 'Great angle watching pacers run in from Pavilion End.' },
      upper: { basePrice: 1800, viewRating: 4.4, viewNote: 'Sweeping panoramic view across the entire oval & scoreboard.' }
    }
  },
  {
    id: 'block-b',
    name: 'Block B',
    shortName: 'B',
    gate: 'Gate 4',
    startDeg: 321,
    endDeg: 351,
    hasLower: true,
    hasUpper: true,
    sightline: 'Deep Backward Square Leg',
    vibe: 'Electric Crowd Zone • Great for Pull & Sweep Shots',
    tiers: {
      lower: { basePrice: 2800, viewRating: 4.5, viewNote: 'Boundary-side energy right behind the square-leg boundary.' },
      upper: { basePrice: 1600, viewRating: 4.3, viewNote: 'Clear tactical view of fielding placements.' }
    }
  },
  {
    id: 'block-c',
    name: 'Block C',
    shortName: 'C',
    gate: 'Gate 5 & 6',
    startDeg: 353,
    endDeg: 23,
    hasLower: true,
    hasUpper: true,
    sightline: 'Square of the Wicket (East)',
    vibe: 'Classic Side-On Cricket View • Popular Fan Stand',
    tiers: {
      lower: { basePrice: 3000, viewRating: 4.7, viewNote: 'Balanced side-on perspective to judge pace, bounce, and strokeplay.' },
      upper: { basePrice: 1700, viewRating: 4.5, viewNote: 'High-altitude side-on view with cool river breeze.' }
    }
  },
  {
    id: 'block-d',
    name: 'Block D',
    shortName: 'D',
    gate: 'Gate 7',
    startDeg: 25,
    endDeg: 55,
    hasLower: true,
    hasUpper: true,
    sightline: 'Deep Mid-Wicket',
    vibe: 'Six-Hitting Hotspot • High-Energy Atmosphere',
    tiers: {
      lower: { basePrice: 2600, viewRating: 4.5, viewNote: 'Prime spot for big lofted sixes over mid-wicket.' },
      upper: { basePrice: 1450, viewRating: 4.3, viewNote: 'Wide view of both ends of the pitch and outfield.' }
    }
  },
  {
    id: 'block-e',
    name: 'Block E',
    shortName: 'E',
    gate: 'Gate 8 & 9',
    startDeg: 57,
    endDeg: 87,
    hasLower: true,
    hasUpper: true,
    sightline: 'Long-On / High Court End',
    vibe: 'Near Straight Sightscreen • Bowler’s Line View',
    tiers: {
      lower: { basePrice: 3400, viewRating: 4.8, viewNote: 'Near-straight alignment to see swing and seam movement clearly.' },
      upper: { basePrice: 1900, viewRating: 4.6, viewNote: 'Commanding straight angle over the High Court End sightscreen.' }
    }
  },
  {
    id: 'block-f',
    name: 'Block F',
    shortName: 'F',
    gate: 'Gate 10 & 11',
    startDeg: 89,
    endDeg: 119,
    hasLower: true,
    hasUpper: true,
    sightline: 'Long-Off / High Court End',
    vibe: 'Straight Drive & Cover Drive Showcase',
    tiers: {
      lower: { basePrice: 3400, viewRating: 4.8, viewNote: 'Watch straight drives pierce the inner ring right toward you.' },
      upper: { basePrice: 1900, viewRating: 4.6, viewNote: 'Elevated straight view with zero blind spots.' }
    }
  },
  {
    id: 'block-g',
    name: 'Block G',
    shortName: 'G',
    gate: 'Gate 12',
    startDeg: 121,
    endDeg: 151,
    hasLower: true,
    hasUpper: true,
    sightline: 'Deep Extra Cover',
    vibe: 'Afternoon Shade • Crisp Off-Side Perspective',
    tiers: {
      lower: { basePrice: 2700, viewRating: 4.5, viewNote: 'Ideal off-side vantage point for cover drives & diving stops.' },
      upper: { basePrice: 1500, viewRating: 4.4, viewNote: 'Breezy upper deck overlooking the off-side boundary.' }
    }
  },
  {
    id: 'block-h',
    name: 'Block H',
    shortName: 'H',
    gate: 'Gate 13 & 14',
    startDeg: 153,
    endDeg: 183,
    hasLower: true,
    hasUpper: true,
    sightline: 'Cover Point (West Stand)',
    vibe: 'Side-On Off-Side View • Shaded Evening Stand',
    tiers: {
      lower: { basePrice: 3100, viewRating: 4.7, viewNote: 'Crisp side-on view of both batting creases and slip cordon.' },
      upper: { basePrice: 1750, viewRating: 4.5, viewNote: 'Great tactical angle facing the Giant Scoreboard.' }
    }
  },
  {
    id: 'block-j',
    name: 'Block J',
    shortName: 'J',
    gate: 'Gate 15',
    startDeg: 185,
    endDeg: 217,
    hasLower: true,
    hasUpper: true,
    sightline: 'Backward Point / Third Man',
    vibe: 'Close to Slip Cordon • Keeper & Edge Action',
    tiers: {
      lower: { basePrice: 2900, viewRating: 4.6, viewNote: 'Closest non-club seats to the wicketkeeper and slips at Pavilion End.' },
      upper: { basePrice: 1650, viewRating: 4.4, viewNote: 'Clear bird’s-eye view of the bowling run-ups.' }
    }
  },
  {
    id: 'block-kl',
    name: 'Block K & L',
    shortName: 'K-L',
    gate: 'Gate 16 & 17',
    startDeg: 219,
    endDeg: 251,
    hasLower: true,
    hasUpper: true,
    sightline: 'Third Man / Club House West',
    vibe: 'Adjacent to Pavilion • Premium Fan Experience',
    tiers: {
      lower: { basePrice: 3500, viewRating: 4.8, viewNote: 'Premium angle adjacent to the B.C. Roy Club House.' },
      upper: { basePrice: 2100, viewRating: 4.6, viewNote: 'High panoramic view framing the iconic Eden floodlights.' }
    }
  }
];

export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

export function getRowLabel(rowIndex) {
  // Row 0 is front-most row ('A')
  return String.fromCharCode(65 + rowIndex);
}

// Compute exact 3D world position for any seat in Eden Gardens
export function getSeatWorldPosition(block, tierId, rowIndex, seatIndex) {
  const tier = TIER_CONFIG[tierId];
  const rows = tier.rows;
  const seatsPerRow = tier.seatsPerRow;

  const rowT = rows > 1 ? rowIndex / (rows - 1) : 0.5;
  const seatT = seatsPerRow > 1 ? (seatIndex + 0.5) / seatsPerRow : 0.5;

  // Pad 2 degrees inside edges for aisles
  const startRad = degToRad(block.startDeg + 2);
  const endRad = degToRad(block.endDeg - 2);
  const theta = startRad + (endRad - startRad) * seatT;

  const rx = tier.innerRx + (tier.outerRx - tier.innerRx) * (0.1 + rowT * 0.82);
  const rz = tier.innerRz + (tier.outerRz - tier.innerRz) * (0.1 + rowT * 0.82);

  const x = rx * Math.cos(theta);
  const z = rz * Math.sin(theta);
  const y = tier.baseY + rowIndex * tier.risePerRow + 1.35; // Spectator eye level

  return { x, y, z, theta, rx, rz };
}

export function getSectionPrice(block, tierId, match) {
  const info = block.tiers[tierId];
  if (!info) return 0;
  return Math.round((info.basePrice * match.priceMultiplier) / 50) * 50;
}

// Deterministic seat status generator per match/block/tier
export function generateSeatGrid(match, block, tierId) {
  const tier = TIER_CONFIG[tierId];
  const rows = [];
  const blockHash = block.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  for (let r = 0; r < tier.rows; r++) {
    const rowSeats = [];
    for (let s = 0; s < tier.seatsPerRow; s++) {
      // Deterministic pseudo-random availability
      const hash =
        ((r + 1) * 73 + (s + 1) * 37 + blockHash * 13 + match.soldSeed * 41 + (tierId === 'upper' ? 19 : 7)) %
        100;
      // Front rows slightly more booked
      const soldThreshold = r < 3 ? 42 : r < 7 ? 32 : 22;
      const isSold = hash < soldThreshold;
      // Best-view tag for middle seats in sweet-spot rows
      const isBestView =
        !isSold &&
        r >= 2 &&
        r <= Math.min(tier.rows - 2, 6) &&
        s >= Math.floor(tier.seatsPerRow * 0.25) &&
        s < Math.ceil(tier.seatsPerRow * 0.75);

      rowSeats.push({
        id: `${block.id}|${tierId}|${r}|${s}`,
        blockId: block.id,
        blockName: block.name,
        tierId,
        tierLabel: tier.label,
        rowIndex: r,
        rowLabel: getRowLabel(r),
        seatIndex: s,
        seatNumber: s + 1,
        status: isSold ? 'sold' : 'available',
        isBestView,
        price: getSectionPrice(block, tierId, match)
      });
    }
    rows.push({
      rowIndex: r,
      rowLabel: getRowLabel(r),
      seats: rowSeats
    });
  }
  return rows;
}

export function getAvailableCount(match, block, tierId) {
  const grid = generateSeatGrid(match, block, tierId);
  let count = 0;
  for (const row of grid) {
    for (const seat of row.seats) {
      if (seat.status === 'available') count++;
    }
  }
  return count;
}

export function formatINR(amount) {
  return '₹' + amount.toLocaleString('en-IN');
}
