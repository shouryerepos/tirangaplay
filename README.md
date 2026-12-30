# Tiranga Play — Win Go (Frontend + Render/Neon Backend)

Focused, single-game **Win Go** mobile web app (`30sec`, `1Min`, `3Min`, `5Min`) with continuous automatic UTC-synced draws, glossy 0–9 ball board, slide-up Bet Slip bottom sheet (`Balance × Quantity × X1–X100`), last-5s countdown lock overlay, paginated **Game history** (`1/50`), **Trend Chart** (`Statistic last 100` + SVG line), and expandable **My history** details.

> **Live Frontend (GitHub Pages):** https://shouryerepos.github.io/tirangaplay/
>
> **Demo Disclaimer:** Uses **virtual, non-redeemable demo coins** only. No real-money payments, UPI, banking, or cash-out features are included.

## Features
- **Single Game (`Win Go`)** with custom card image (`assets/wingo-card.jpg`) and 4 continuous timer modes inside (`30sec`, `1Min`, `3Min`, `5Min`).
- **Continuous Auto-Draw (`server/engine.js` & local fallback):** Balls never stop dropping; betting locks at `5s` left with a giant countdown overlay, result is generated randomly & committed privately (`SHA-256`) at `3s` left, and revealed/settled atomically at `0s`.
- **No Admin Panel in Player App:** Kept separate for later. Env-gated foundation routes live inside `server/index.js` (`/api/admin/*`, disabled unless `ADMIN_API_KEY` is configured).

## Connect Neon PostgreSQL + Render (Recommended Backend)
1. **Create Database on [Neon](https://neon.tech):**
   - Create a free project & copy the `postgresql://...sslmode=require` connection string.
2. **Deploy Backend on [Render](https://render.com):**
   - Click **New → Blueprint** (or **Web Service**) and connect this GitHub repo (`shouryerepos/tirangaplay`).
   - Root Directory: `server` · Build: `npm install` · Start: `npm start` · Health Check: `/api/health`.
   - Set env var **`DATABASE_URL`** to your Neon connection string and **`CORS_ORIGIN`** to `https://shouryerepos.github.io`.
   - On first boot, `server/index.js` automatically runs `server/schema.sql` and seeds 500 historical rounds per mode.
3. **Link Frontend to Render:**
   - Open `js/config.js`, set `API_BASE` to your Render HTTPS URL (no trailing slash), and push to `main`.
   - The top-right pill switches automatically from **`DEMO`** → **`LIVE`** and streams real-time ticks/reveals over SSE (`/api/wingo/stream`).

## Local Development & Tests
```bash
# Run frontend locally (works in Continuous Wall-Clock Demo mode without DB)
python3 -m http.server 8098

# Run headless tests
node tools/test_wingo.js
node server/test_server.js
```

## Payout Rules (Virtual Demo)
- **Green** (`1, 3, 7, 9`, `5`) / **Red** (`2, 4, 6, 8`, `0`): `2×`
- **Violet** (`0`, `5`): `4.5×`
- **Big** (`5–9`) / **Small** (`0–4`): `2×`
- **Exact Number** (`0–9`): `9×`
