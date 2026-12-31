# TirangaPlay — Project Status Summary

> Virtual, non-redeemable coins only. Zero real-money payment gateways.

## Live Links & Repositories
- **Frontend (GitHub Pages):** https://shouryerepos.github.io/tirangaplay/
- **Frontend Repo (public):** `shouryerepos/tirangaplay`
- **Backend API Repo (private):** `shouryerepos/Tirangaplay-api` (Cloudflare Workers + D1 + root `wrangler.toml`)

---

## 1. UI Theme & Shell
- **Matte Obsidian Black outer theme** (`#0E1116` background, `#171C24` cards, `#232A36` chips/tiles, `#2A313D` borders, `#F2F4F7` text, `#A9B3C1` muted, `#FFB547` amber-gold accent with `#16110A` ink).
- **Bottom navigation bar:** Duotone screenshot icons (`Home`, `Activity`, elevated segmented `WIN` wheel → `#wingo/30`, `Promotion`, `Account`) with `122px` bottom clearance on scrollable outer screens.
- **Inside-the-game palettes:** Left untouched (`body.route-wingo` preserves original Win Go navy/blue UI; all crash/arcade games keep their own themes).

---

## 2. Active Games (12 Postered Games)
All games are on the `#home` lobby with horizontal sliders and 2:3 portrait artwork:
1. **Crash (3):** Aviator, Lucky Jet (Santa jetpack poster), Rocket Queen (physics character + audio)
2. **Graph / Simulated Trading (1):** Trade Chart (`#trade` — OTC simulated chart, 6 assets, Candles/Area/Line, locked mobile viewport)
3. **Mines (1):** Mines (5×5 grid, 1–24 bombs)
4. **Ladder & Climb (1):** Chicken Road 2
5. **Wheel & Dice (3):** Plinko (8/12/16 rows), Dice (`#dice`), Limbo
6. **Slots / Arcade (1):** Roll Dog Roll
7. **Lottery (2):** Win Go 30s, Win Go 3m (plus 1m & 5m tabs inside Win Go play screen)

- Shared round-seeded live players feed (`js/crash-feed.js`) across Aviator, Lucky Jet, and Rocket Queen.

---

## 3. Auth (Clerk Email + Password + OTP)
- **Public Clerk Key configured:** `humble-weasel-4152.clerk.accounts.dev` in `js/config.js`.
- **Login (`#login`):** Email + Password verified via Clerk (strict — no silent fallback).
- **Register (`#register`):** Email + 6-digit email OTP (`Send` button) + auto-generated unique Clerk `username` + Password (min 8 chars) + Confirm Password + optional Invite Code (auto-prefilled from `?ref=CODE`). Inline OTP status line shows sending / sent / exact error.
- **Reset Password (`#reset`):** Email OTP (`reset_password_email_code`) + new password.

---

## 4. Wallet, Deposits & Rewards
- **Starting balance:** `₹0.00` (`START_BALANCE: 0` in `js/config.js`; no default welcome ₹500).
- **Deposits / Free Top-Ups:** **Paused / Disabled** (`DEPOSITS_ENABLED: false` in `js/config.js`, enforced in `js/api.js`, `js/account-ui.js`, and `js/app.js`).
- **Account Hub (`#account`):** Redesigned matte obsidian layout — `Account` header + `DEMO` pill + notifications bell, initials avatar with amber ring, uppercase name + `VIP` badge + UID copy, balance card (`Add coins`, `Wallet details`, integrated `Vault` row), 4-column History grid (`Games`, `All`, `Top-ups`, `Vault`), preferences (`Gifts`, `Top-up coupons`, `Game statistics`, `Language`), 3×2 Help & Settings grid, `Log out`.
- **Unified History (`#account/history/{all|games|topups|vault}`):** Filterable live transaction log with amber active chips and `#7EE2A8` positive amounts.
- **Activity (`#activity`):** Flush sticky header, live `Claim all`, `Deposit bonus`, `Betting rebate`, `Loss back`, `Daily deposit`, `Gift Code`, `Check-In`, `Missions`, and filterable claims History. (5× wagering lock and Invite/Reward Wheel were removed.)

---

## 5. 3-Level Referral System (`#promotion`)
- **Frontend (`js/promotion-ui.js`):** Unique `TPxxxxxx` invite code, shareable `?ref=CODE#register` link, Copy code, inline **"Enter friend's invite code → Apply"** box, live `Claim Rebate` bar, 3-level chain (`Direct` 0.85%, `Sub` 0.45%, `Team` 0.25%), real counts, searchable `My team` with level filters, and `History`. (All hardcoded mock members/payouts removed.)
- **Cloudflare Worker + D1 (`Tirangaplay-api`):**
  - `cloudflare/schema.sql`: `users` (with `invite_code`, `referred_by`), `wallets`, `ledger`, `rounds`, `bets`.
  - `cloudflare/src/index.ts`: Hono + Zod + Clerk RS256 JWT middleware, atomic D1 wallet debit/credit, fair HMAC-SHA256 RNG, `GET /health`, `GET /me`, `GET /rounds/:slug/current`, `POST /referral/apply`, `GET /referral/summary`, `POST /arcade/limbo`, `POST /arcade/plinko`, cron `tickRounds`.
  - Root `wrangler.toml` + `hono` dependency configured for zero-config Cloudflare GitHub auto-deploy.

---

## 6. Pending Connection Steps (Cloudflare)
1. Confirm latest Cloudflare Worker deploy (`a0fea33`) succeeded in `dash.cloudflare.com`.
2. Bind D1 database **`tirangaplay-db`** as variable **`DB`** in Worker **Settings → Bindings**.
3. Run `cloudflare/schema.sql` inside D1 **Console** tab.
4. Add secret **`SERVER_SEED_SECRET`** in Worker **Settings → Variables and Secrets**.
5. Set the live `https://tirangaplay-api.<subdomain>.workers.dev` URL as `API_BASE` in `js/config.js`.
