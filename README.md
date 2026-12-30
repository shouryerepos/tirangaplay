# Tiranga Play — Win Go & Aviator (Frontend + Render/Neon Backend)

Mobile web app featuring **Win Go** (`30sec`, `1Min`, `3Min`, `5Min`) and **Aviator** (continuous live crash flights), **Activity Hub**, **Account Hub / VIP / Safe**, and a complete **Node.js + Express + Neon PostgreSQL** backend (`server/`) so every mobile receives the **exact same** live round, number, plane flight, and crash point.

> **Live Frontend (GitHub Pages):** https://shouryerepos.github.io/tirangaplay/
>
> **Demo Disclaimer:** Uses **virtual, non-redeemable demo coins** only. No real-money payments, UPI, banking, or cash-out features are included.

## Features
- **Win Go (`server/engine.js`):** 4 continuous timer modes (`30sec`, `1Min`, `3Min`, `5Min`). Betting locks at `5s` left, hidden random draw (`crypto.randomInt`) is SHA-256 committed at `3s` left, revealed & settled atomically at `0s`.
- **Aviator (`server/aviator-engine.js`):** Shared continuous `waiting (5s) -> flying -> crashed (2.6s)` loop (`crypto.randomBytes`, `P(m)=0.97/m`), live multiplayer bet feed, server-authoritative manual & auto cash-out (`/api/aviator/stream`, `/state`, `/bet`, `/cancel`, `/cashout`).
- **Offline Preview Sync:** When `API_BASE` is empty (`''`), both Win Go and Aviator use deterministic UTC clock-sync so preview devices still show the same demo round — **not** secret/unpredictable. For real secret RNG across all phones, deploy `/server` and set `API_BASE`.
- **No Admin Panel in Player App:** Env-gated foundation routes live inside `server/index.js` (`/api/admin/*`, disabled unless `ADMIN_API_KEY` is configured).

## Connect Neon PostgreSQL + Render (Recommended Backend)
1. **Create Database on [Neon](https://neon.tech):**
   - Create a free project & copy the `postgresql://...sslmode=require` connection string.
2. **Deploy Backend on [Render](https://render.com):**
   - Click **New → Blueprint** (or **Web Service**) and connect this GitHub repo (`shouryerepos/tirangaplay`).
   - Root Directory: `server` · Build: `npm install` · Start: `npm start` · Health Check: `/api/health`.
   - Set env var **`DATABASE_URL`** to your Neon connection string and **`CORS_ORIGIN`** to `https://shouryerepos.github.io`.
   - On first boot, `server/index.js` automatically runs `server/schema.sql` and seeds Win Go (500 rounds/mode) + Aviator (54 rounds).
3. **Link Frontend to Render:**
   - Open `js/config.js`, set `API_BASE` to your Render HTTPS URL (no trailing slash), and push to `main`.
   - Top-right pill switches automatically from **`DEMO`** → **`LIVE`**, streaming both `/api/wingo/stream` and `/api/aviator/stream`!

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
