import { db } from './db.js';
import { ensureSeatsForSeason } from './seatsSeed.js';

export const TALENT_CATEGORIES = [
  { name: 'Best Actor', group_name: 'Acting & Cinema' },
  { name: 'Best Actress', group_name: 'Acting & Cinema' },
  { name: 'Best Male Singer', group_name: 'Music & Singing' },
  { name: 'Best Female Singer', group_name: 'Music & Singing' },
  { name: 'Best Male Dancer', group_name: 'Dance & Choreography' },
  { name: 'Best Female Dancer', group_name: 'Dance & Choreography' },
  { name: 'Best Supporting Actor', group_name: 'Acting & Cinema' },
  { name: 'Best Supporting Actress', group_name: 'Acting & Cinema' },
  { name: 'Best Director', group_name: 'Direction & Production' },
  { name: 'Best Producer', group_name: 'Direction & Production' },
  { name: 'Best Lyricist', group_name: 'Music & Singing' },
  { name: 'Best Music Director', group_name: 'Music & Singing' },
  { name: 'Best Comedian', group_name: 'Acting & Cinema' },
  { name: 'Best Villain', group_name: 'Acting & Cinema' },
  { name: 'Best D.O.P. (Director of Photography)', group_name: 'Direction & Production' },
  { name: 'Best Editor', group_name: 'Direction & Production' },
  { name: 'Best Sound Engineer', group_name: 'Direction & Production' },
  { name: 'Best Music Video', group_name: 'Direction & Production' },
  { name: 'Best Short Film', group_name: 'Direction & Production' },
  { name: 'Best Male Folk Artist', group_name: 'Folk & Traditional Arts' },
  { name: 'Best Female Folk Artist', group_name: 'Folk & Traditional Arts' },
  { name: 'Best Rhythm Artist (Musician)', group_name: 'Music & Singing' },
  { name: 'Best Choreographer', group_name: 'Dance & Choreography' },
  { name: 'Best Rapper', group_name: 'Music & Singing' },
  { name: 'Best Anchor / Host', group_name: 'Stage & Hosting' },
  { name: 'Best Poster Editor', group_name: 'Digital & Visual Arts' },
  { name: 'Best Makeup Artist', group_name: 'Stage & Hosting' },
  { name: 'Best Model', group_name: 'Modeling & Fashion' },
  { name: 'Best Debut Artist', group_name: 'Acting & Cinema' },
  { name: 'Best Junior Singer (Girl)', group_name: 'Junior Talent' },
  { name: 'Best Junior Singer (Boy)', group_name: 'Junior Talent' },
  { name: 'Best Junior Dancer (Girl)', group_name: 'Junior Talent' },
  { name: 'Best Junior Dancer (Boy)', group_name: 'Junior Talent' },
  { name: 'Best Junior Actor', group_name: 'Junior Talent' },
  { name: 'Best Junior Actress', group_name: 'Junior Talent' },
  { name: 'Best Model (Girl)', group_name: 'Modeling & Fashion' },
  { name: 'Best Model (Boy)', group_name: 'Modeling & Fashion' },
  { name: 'Best Junior Rhythm Artist', group_name: 'Junior Talent' },
  { name: 'Best Social Media Influencer', group_name: 'Creators & Digital Media' },
  { name: 'Best YouTuber', group_name: 'Creators & Digital Media' },
  { name: 'Best Digital Art', group_name: 'Digital & Visual Arts' },
  { name: 'Best Painter (Artist)', group_name: 'Digital & Visual Arts' },
];

export function seedDatabase() {
  const catCount = db.prepare('SELECT COUNT(*) AS count FROM categories').get().count;
  if (catCount === 0) {
    const insertCat = db.prepare(
      'INSERT INTO categories (name, group_name, sort_order) VALUES (?, ?, ?)'
    );
    TALENT_CATEGORIES.forEach((cat, idx) => {
      insertCat.run(cat.name, cat.group_name, idx + 1);
    });
  }

  const seasonCount = db.prepare('SELECT COUNT(*) AS count FROM seasons').get().count;
  if (seasonCount === 0) {
    const insertSeason = db.prepare(`
      INSERT INTO seasons (
        season_number, title, subtitle, status, event_date, venue, description,
        registration_fee, reg_start, reg_end, vote_start, vote_end,
        results_published, is_current
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // Season 1 (Completed)
    const s1 = insertSeason.run(
      1,
      'Rayagada Talented Awards — Season 1',
      'The Inaugural Celebration of Regional Art & Talent',
      'completed',
      '2024-12-08',
      'Town Hall Auditorium, Rayagada, Odisha',
      'The historic inaugural edition hosted by Maa Majhighariani Entertainment Trust uniting regional film artists, folk performers, singers, and creators across Rayagada district.',
      250,
      '2024-10-15T00:00',
      '2024-11-30T23:59',
      '2024-10-15T00:00',
      '2024-11-30T23:59',
      1,
      0
    );

    // Season 2 (Completed)
    const s2 = insertSeason.run(
      2,
      'Rayagada Talented Awards — Season 2',
      'Celebrating Culture, Creators & Tribal Heritage',
      'completed',
      '2025-12-07',
      'Maa Majhighariani Cultural Ground, Rayagada, Odisha',
      'Season 2 expanded to 42 categories including digital creators, folk artists, and junior stars, honoring eminent personalities and spotlighting Kapadagunda and Idtal cultural heritage.',
      300,
      '2025-10-15T00:00',
      '2025-11-30T23:59',
      '2025-10-15T00:00',
      '2025-11-30T23:59',
      1,
      0
    );

    // Season 3 (Upcoming / Current Active Season - Event Date Dec 6, 2026)
    const s3 = insertSeason.run(
      3,
      'Rayagada Talented Awards — Season 3',
      'Grand Annual Edition · Celebrating 42 Talent Categories',
      'upcoming',
      '2026-12-06',
      'Biju Patnaik Auditorium, Rayagada, Odisha',
      'Season 3 brings together filmmakers, singers, folk artists, junior prodigies, YouTubers, and influencers from across Odisha. Online registration and public voting run strictly within the official window configured by Maa Majhighariani Entertainment Trust.',
      399,
      '2026-11-01T00:00',
      '2026-12-31T23:59',
      '2026-11-01T00:00',
      '2026-12-31T23:59',
      0,
      1
    );

    seedPastWinners(Number(s1.lastInsertRowid), Number(s2.lastInsertRowid));
    seedSeason3SampleParticipants(Number(s3.lastInsertRowid));
    seedGallery(Number(s1.lastInsertRowid), Number(s2.lastInsertRowid), Number(s3.lastInsertRowid));
  }

  ensureSeason3GalleryMemories();
}

export const SEASON3_MEMORIES = [
  {
    title: 'Season 3 Pre-Event Preparation Meet',
    caption: 'Organizing committee and artists at the Rayagada Talented Awards Season 3 preparation meeting.',
    tag: 'Preparation',
    image_path: '/assets/season3/s3-01.jpg',
  },
  {
    title: 'Young Folk Performer Solo Showcase',
    caption: 'Vibrant regional folk dance performance on the Season 3 LED stage.',
    tag: 'Folk Dance',
    image_path: '/assets/season3/s3-02.jpg',
  },
  {
    title: 'Junior Odissi Solo Performance',
    caption: 'Graceful classical Odissi presentation in front of Season 3 sponsors backdrop.',
    tag: 'Classical Dance',
    image_path: '/assets/season3/s3-03.jpg',
  },
  {
    title: 'Classical Odissi Mudra & Rhythm',
    caption: 'Junior classical dancer showcasing traditional Odisha dance heritage on stage.',
    tag: 'Classical Dance',
    image_path: '/assets/season3/s3-04.jpg',
  },
  {
    title: 'Junior Classical Dance Trio',
    caption: 'Synchronized classical Odissi ensemble performance at Season 3.',
    tag: 'Classical Dance',
    image_path: '/assets/season3/s3-05.jpg',
  },
  {
    title: 'Anchor Hosting Season 3 Celebration',
    caption: 'Stage host engaging the Rayagada Talented Awards Season 3 audience.',
    tag: 'Stage & Hosting',
    image_path: '/assets/season3/s3-06.jpg',
  },
  {
    title: 'Founder Santosh Kumar Bacha (Supreet) with Chief Guest',
    caption: 'Managing Trustee & Founder greeting honored chief guest on the Season 3 stage.',
    tag: 'Leadership & Guests',
    image_path: '/assets/season3/s3-07.jpg',
  },
  {
    title: 'Grand Stage Felicitation Ceremony',
    caption: 'Dignitaries, trustees, and artists honored together on the main stage.',
    tag: 'Ceremony',
    image_path: '/assets/season3/s3-08.jpg',
  },
  {
    title: 'Honoring Season 3 Talent Awardees',
    caption: 'Awardees and guests felicitated with traditional uttariya on stage.',
    tag: 'Ceremony',
    image_path: '/assets/season3/s3-09.jpg',
  },
  {
    title: 'Trophy & Honor Presentation — Biju Patnaik Auditorium',
    caption: 'Season 3 award presentation ceremony at Biju Patnaik Auditorium, Rayagada.',
    tag: 'Ceremony',
    image_path: '/assets/season3/s3-10.jpg',
  },
  {
    title: 'Bouquet Welcome with @RayagadaToday Team',
    caption: 'Organizers and @RayagadaToday team members welcoming guests at Season 3.',
    tag: 'Team & Guests',
    image_path: '/assets/season3/s3-11.jpg',
  },
  {
    title: '@RayagadaToday Team Members on Stage',
    caption: 'Creators and media team members celebrating at Rayagada Talented Awards Season 3.',
    tag: 'Team & Guests',
    image_path: '/assets/season3/s3-12.jpg',
  },
  {
    title: 'Dignitaries & Team Front-Row Portrait',
    caption: 'Founder, chief guests, and @RayagadaToday team inside Biju Patnaik Auditorium.',
    tag: 'Leadership & Guests',
    image_path: '/assets/season3/s3-13.jpg',
  },
  {
    title: 'Junior Traditional Folk Group Dance',
    caption: 'Young folk artists bringing colorful Odisha tribal rhythms to the stage.',
    tag: 'Folk Dance',
    image_path: '/assets/season3/s3-14.jpg',
  },
  {
    title: 'Sambalpuri Folk Dance Troupe',
    caption: 'Energetic traditional Sambalpuri dance performance at Season 3.',
    tag: 'Folk Dance',
    image_path: '/assets/season3/s3-15.jpg',
  },
  {
    title: 'Junior Folk Dance Spotlight',
    caption: 'Young performer dressed in traditional Odisha folk attire on stage.',
    tag: 'Folk Dance',
    image_path: '/assets/season3/s3-16.jpg',
  },
  {
    title: 'Six-Dancer Folk Choreography Ensemble',
    caption: 'Synchronized cultural folk dance troupe performing on the Season 3 main stage.',
    tag: 'Folk Dance',
    image_path: '/assets/season3/s3-17.jpg',
  },
  {
    title: 'Live Vocal & Cultural Ensemble',
    caption: 'Vocalist performing alongside folk dancers during the Season 3 showcase.',
    tag: 'Music & Folk',
    image_path: '/assets/season3/s3-18.jpg',
  },
  {
    title: 'Season 3 Grand Finale Group Moment',
    caption: 'Full stage finale with participants, winners, and guests at Biju Patnaik Auditorium.',
    tag: 'Grand Finale',
    image_path: '/assets/season3/s3-19.jpg',
  },
  {
    title: 'Biju Patnaik Auditorium — Season 3 Venue',
    caption: 'The grand auditorium venue in Rayagada hosting Rayagada Talented Awards Season 3 (Dec 6, 2026).',
    tag: 'Venue',
    image_path: '/assets/season3/s3-20.jpg',
  },
];

function ensureSeason3GalleryMemories() {
  const s3 = db.prepare('SELECT id, venue FROM seasons WHERE season_number = 3').get();
  if (!s3) return;

  if (s3.venue === 'Rayagada Grand Cultural Stage, Kasturi Nagar, Rayagada, Odisha') {
    db.prepare('UPDATE seasons SET venue = ? WHERE id = ?').run(
      'Biju Patnaik Auditorium, Rayagada, Odisha',
      s3.id
    );
  }

  const hasMemories = db
    .prepare("SELECT COUNT(*) AS count FROM gallery_images WHERE season_id = ? AND image_path LIKE '/assets/season3/%'")
    .get(s3.id).count;

  if (hasMemories === 0) {
    // Remove generic logo placeholder for Season 3 if present
    db.prepare("DELETE FROM gallery_images WHERE season_id = ? AND image_path = '/assets/mmet-logo.jpg'").run(s3.id);

    const insertGallery = db.prepare(`
      INSERT INTO gallery_images (season_id, title, caption, tag, image_path)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const item of SEASON3_MEMORIES) {
      insertGallery.run(s3.id, item.title, item.caption, item.tag, item.image_path);
    }
  }

  ensureSeatsForSeason(s3.id);
}

function seedPastWinners(s1Id, s2Id) {
  const categories = db.prepare('SELECT id, name FROM categories ORDER BY sort_order ASC').all();
  const s1SampleNames = [
    'Subham Mohanty', 'Priyanka Patnaik', 'Bikash Gouda', 'Sradhanjali Behera',
    'Rakesh Sabar', 'Monali Nayak', 'Debasis Panda', 'Ananya Tripathy',
    'Santosh Rath', 'Prakash Sahu', 'Chandan Mishra', 'Satyajit Kar',
    'Lokanath Dalai', 'Rudra Pratap', 'Arjun Jena', 'Kiran Majhi',
    'Surya Narayan', 'Dharani Motion Works', 'Echoes of Nagavali', 'Kirtan Kadraka',
    'Raimati Mandangi', 'Maheshwar Rao', 'Suman Swain', 'MC Rayagada',
    'Pallavi Das', 'Abinash Graphics', 'Niharika Sen', 'Rohan Kapoor',
    'Shruti Mallick', 'Aaravika Sahu', 'Omkar Panda', 'Diya Mohapatra',
    'Rohan Sabar', 'Swayam Jena', 'Kritika Nayak', 'Anshika Patro',
    'Yashwant Rao', 'Lipun Behera', 'Vlogger Biswa', 'Rayagada Tales',
    'Pixel Odisha', 'Sujit Art Studio',
  ];
  const s2SampleNames = [
    'Aditya Narayan', 'Meera Sabar', 'Chintu Maharana', 'Ipsita Dash',
    'Tapaswini Crew (L)', 'Sonali Kadraka', 'Manoj Padhy', 'Swati Biswal',
    'Nihar Ranjan', 'MMET Creations', 'Rabindra Sahu', 'Saurav Swain',
    'Gopal Krushna', 'Vikramaditya Sen', 'Pratyush Lens', 'Sanket Cuts',
    'Dinesh Audio Lab', 'Maati Ra Swara', 'Kapadagunda Calling', 'Dambaru Sabar',
    'Kausalya Mandangi', 'Bhimsen Dhol', 'Zoya Khan', 'Odisha Rapper Raj',
    'Subhashree Live', 'Studio Trishna', 'Ritu Glam', 'Siddharth Rao',
    'Aryan Bisoyi', 'Parijat Sahu', 'Swayamshree Boy', 'Tanuja Dance',
    'Kunal Sabar', 'Pranav Jena', 'Suhani Patra', 'Aishwarya Model',
    'Kabir Naik', 'Lalit Rhythm', 'Kalinga Reels', 'Odia Creator Hub',
    'Arpit Digital', 'Chandra Sekhar Art',
  ];

  const insertWinner = db.prepare(`
    INSERT INTO season_winners (season_id, category_id, winner_name, vote_count)
    VALUES (?, ?, ?, ?)
  `);

  categories.forEach((cat, idx) => {
    insertWinner.run(s1Id, cat.id, s1SampleNames[idx % s1SampleNames.length], 420 + ((idx * 37) % 580));
    insertWinner.run(s2Id, cat.id, s2SampleNames[idx % s2SampleNames.length], 610 + ((idx * 53) % 740));
  });
}

function seedSeason3SampleParticipants(s3Id) {
  const catMap = new Map(
    db.prepare('SELECT id, name FROM categories').all().map((c) => [c.name, c.id])
  );

  const sampleNominees = [
    {
      cat: 'Best Actor',
      name: 'Ritesh Kumar Sabar',
      email: 'ritesh.sabar@example.com',
      whatsapp: '+91 98610 11223',
      address: 'Gautam Nagar, Rayagada, Odisha 765001',
      work_link: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    },
    {
      cat: 'Best Actor',
      name: 'Debaprasad Mohanty',
      email: 'debaprasad.m@example.com',
      whatsapp: '+91 98610 22334',
      address: 'New Colony, Rayagada, Odisha 765001',
      work_link: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    },
    {
      cat: 'Best Actress',
      name: 'Snigdha Rani Patro',
      email: 'snigdha.patro@example.com',
      whatsapp: '+91 98610 33445',
      address: 'Kasturi Nagar 2nd Line, Rayagada, Odisha 765001',
      work_link: 'https://www.instagram.com/',
    },
    {
      cat: 'Best Male Singer',
      name: 'Abhijit Majhi',
      email: 'abhijit.majhi@example.com',
      whatsapp: '+91 98610 44556',
      address: 'Gunupur Road, Rayagada, Odisha 765022',
      work_link: 'https://www.youtube.com/',
    },
    {
      cat: 'Best Female Singer',
      name: 'Subhalaxmi Tripathy',
      email: 'subhalaxmi.t@example.com',
      whatsapp: '+91 98610 55667',
      address: 'JK Pur, Rayagada, Odisha 765017',
      work_link: 'https://www.youtube.com/',
    },
    {
      cat: 'Best Social Media Influencer',
      name: 'Rayagada Vibes (Sagarika)',
      email: 'sagarika.vibes@example.com',
      whatsapp: '+91 98610 66778',
      address: 'Station Road, Rayagada, Odisha 765001',
      work_link: 'https://www.instagram.com/',
    },
    {
      cat: 'Best YouTuber',
      name: 'Koraput & Rayagada Explorer',
      email: 'explorer.rgda@example.com',
      whatsapp: '+91 98610 77889',
      address: 'Majhighariani Mandir Road, Rayagada, Odisha 765001',
      work_link: 'https://www.youtube.com/',
    },
    {
      cat: 'Best Male Folk Artist',
      name: 'Lakshman Kadraka',
      email: 'lakshman.folk@example.com',
      whatsapp: '+91 98610 88990',
      address: 'Bissamcuttack, Rayagada, Odisha 765019',
      work_link: 'https://www.youtube.com/',
    },
  ];

  const insertPart = db.prepare(`
    INSERT INTO participants (
      season_id, category_id, registration_code, full_name, email, whatsapp,
      full_address, work_link, work_file_path, passport_photo_path,
      payment_status, payment_amount, payment_txn_id, payment_method, approval_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', '', 'paid', 399, ?, 'UPI', 'approved')
  `);

  sampleNominees.forEach((n, idx) => {
    const catId = catMap.get(n.cat);
    if (!catId) return;
    insertPart.run(
      s3Id,
      catId,
      `RTA-S3-${String(idx + 101).padStart(4, '0')}`,
      n.name,
      n.email,
      n.whatsapp,
      n.address,
      n.work_link,
      `TXN-RTA-SEED-${1001 + idx}`
    );
  });
}

function seedGallery(s1Id, s2Id) {
  const insertGallery = db.prepare(`
    INSERT INTO gallery_images (season_id, title, caption, tag, image_path)
    VALUES (?, ?, ?, ?, ?)
  `);

  insertGallery.run(
    s2Id,
    'Founder Address — Santosh Kumar Bacha (Supreet)',
    'Managing Trustee & Founder addressing artists and dignitaries at Rayagada Talented Awards.',
    'Leadership',
    '/assets/founder.jpg'
  );
  insertGallery.run(
    s1Id,
    'Maa Majhighariani Entertainment Trust Official Emblem',
    'Official emblem of Maa Majhighariani Entertainment Trust (MMET), Rayagada.',
    'Trust Heritage',
    '/assets/mmet-logo.jpg'
  );
  insertGallery.run(
    s2Id,
    'Season 2 Cultural Preservation Charter',
    'Honoring hidden regional artists and promoting Kapadagunda & Idtal tribal heritage.',
    'Cultural Mission',
    '/assets/about-ref.jpg'
  );
}
