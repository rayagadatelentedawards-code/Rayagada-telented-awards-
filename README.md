# Rayagada Talented Awards

Official annual season-wise awards portal and Android WebView demo app organized by **Maa Majhighariani Entertainment Trust (MMET)**, Rayagada, Odisha.

## Features

- **Season-wise Architecture:** Completed Seasons 1 & 2 archives + Season 3 (December 6, 2026 at Biju Patnaik Auditorium, Rayagada), plus Admin season creation for upcoming years.
- **42 Talent Categories:** Acting, singing, dancing, direction, technical, folk artists, junior stars, YouTubers, and social media influencers.
- **Online Registration & Fixed-Fee Checkout:** No participant login required; enforces Admin-configured registration windows with passport photo & performance link/file uploads.
- **BookMyShow-Style Auditorium Seat Booking:** 550-seat Biju Patnaik Auditorium interactive layout with Admin-configured pricing, Name + WhatsApp checkout, and ticket lookup.
- **Phone-OTP Verified Public Voting:** Prevents duplicate votes, enforces a one-vote-per-category limit, tracks Voter Profile history, and selects category winners by highest votes.
- **Email-OTP Admin Portal:** Authorized login for `mmetrgda@gmail.com` to manage seasons, fees, date windows, participants, seats, gallery photos, and winner publication.
- **Standalone Android Demo APK:** Included source in `android-demo-app/` with offline `localStorage` demo engine (`src/demoStore.js`).

## Local Setup

```bash
pnpm install
pnpm build
pnpm start
```

Server starts on `http://localhost:3000`. Configure optional SMTP/SMS/Razorpay keys using `.env.example`.
