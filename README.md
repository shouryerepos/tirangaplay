# Tiranga Play — 100 Playable Games (One Shared Engine)

Zero-build mobile web app (`390px` dark-navy UI) running **100 playable games** across 7 verticals on **one shared vanilla JS engine** with seeded RNG, atomic `localStorage` wallet, and a full built-in **Admin Console**.

## Quick Start
Open `index.html` directly in any browser, or run:
```bash
python3 -m http.server 8095
```
Then visit `http://localhost:8095`.

## Architecture (Parts 1–8)
- **Part 1 — Core Engine, Shell & Wallet**
  - `styles/tokens.css`, `styles/shell.css`, `styles/games.css`, `styles/admin.css`
  - `js/01-core-rng.js` (deterministic `mulberry32`, seed hashes, crash curve formula, deck builder, Web Audio synth)
  - `js/02-core-catalog.js` (complete 100-game catalog, RTP 94–97%, `payoutMap`, image paths)
  - `js/03-core-store.js` (`localStorage` tables: `users`, `rounds`, `bets`, `transactions`, `recharges`, `withdrawals`, `admin`)
  - `js/04-core-engine.js` (shared `rounds` / `bets`, countdowns, forced result consume-then-clear, atomic debit/credit, `1x/2x/5x/10x`, min `10` / max `10000`)
  - `js/05-core-ui.js` (top bar, wordmark, flag pill, collapse drawer, dialogs, toasts, 215px game cards, shared bet bar)
- **Part 2 — Lottery (9 games, `#1–#9`)**: `js/06-games-lottery.js`
- **Part 3 — Original (21 games, `#10–#30`)**: `js/07-games-original.js`
- **Part 4 — Casino (20 games, `#31–#50`)**: `js/08-games-casino.js`
- **Part 5 — Slots (30 games, `#51–#80`)**: `js/09-games-slots-configs.js`, `js/10-games-slots-engine.js`
- **Part 6 — Fishing (8), Rummy/Cards (7), Sports (5) (`#81–#100`)**: `js/11-games-fishing.js`, `js/12-games-rummy-cards.js`, `js/13-games-sports.js`
- **Part 7 — Admin Console**: `js/14-admin.js` (per-game cards w/ force JSON, Draw now, auto-random, payoutMap editor, min/max, on/off; global RTP override; user credit/debit/block; recharge/withdraw approve; editable results log; announcement ticker; maintenance mode)
- **Part 8 — Screens, Router & Tests**: `js/15-screens.js`, `js/16-app.js`, `tools/test_engine.js`

## Run Headless Tests
```bash
node tools/test_engine.js
```

> **Demo Disclaimer:** Entertainment prototype using virtual balance inside browser `localStorage`. No real-money payments or external providers are connected.
