# Tiranga Play — 100 Playable Games (Player App)

Zero-build mobile web app (`390px` dark-navy UI) running **100 playable games** across 7 verticals on **one shared vanilla JS engine** with seeded RNG and virtual `localStorage` coins.

> **Live Demo (GitHub Pages):** https://shouryerepos.github.io/tirangaplay/
>
> **Note:** Admin Panel has been removed from this player-facing app so it can be maintained separately.

## Quick Start
Open `index.html` directly in any browser, or run:
```bash
python3 -m http.server 8095
```
Then visit `http://localhost:8095`.

## Key Highlights
- **Single Win Go Button (`#game/1–#4`)**: One lobby card (`4 MODES`) with `30 sec`, `1 min`, `3 min`, and `5 min` independent countdown tabs inside.
- **Aviator & 6 Crash Variants**: Seeded curve (`P(crash ≥ m) = 0.97 / m`), manual Cash Out, and optional Auto Cash Out multiplier.
- **100 Games Across 7 Categories**:
  - **Lottery (9)**: Win Go (`30s/1m/3m/5m`), TRX Win Go, Video WinGo, K3, 5D, MotoRace (`js/06-games-lottery.js`)
  - **Original (21)**: Aviator, Chicken Road 1/2, Mines, Vortex, Plinko, Limbo, Keno, Tower, Dice, Hilo, Wheel, Crash variants (`js/07-games-original.js`)
  - **Casino (20)**: Crazy Time, Dragon Tiger, Andar Bahar, Sic Bo, Roulette, Blackjack, Baccarat, Teen Patti, Poker, 7 Up 7 Down, Jhandi Munda, AAA (`js/08-games-casino.js`)
  - **Slots (30)**: Shared 5×3 engine + 30 paytable configs (`js/09-games-slots-configs.js`, `js/10-games-slots-engine.js`)
  - **Fishing (8), Rummy & Cards (7), Sports (5)**: `js/11-games-fishing.js`, `js/12-games-rummy-cards.js`, `js/13-games-sports.js`
- **Virtual Demo Wallet**: Demo coin balance, transactions, bet history, daily check-in, and gift codes in browser `localStorage`.

## Run Headless Tests
```bash
node tools/test_engine.js
```

> **Demo Disclaimer:** Entertainment prototype using virtual, non-redeemable coins inside browser `localStorage`. No real-money payments, UPI, banking, or external gambling providers are connected.
