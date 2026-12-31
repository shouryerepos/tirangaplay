# Overnight Run Log — `tirangaplay` (`overnight/20261231`)

Branch: `overnight/20261231` (never pushed to `main`).
Safety boundary: strictly virtual, non-redeemable demo coins with fair RNG.

## Completed Tasks
- **Auth QA Follow-up (`d6adf04`)** — `fix: stale Clerk session in register and inline auth errors`
  - Verified live in `390×844` mobile browser against Clerk (`humble-weasel-4152.clerk.accounts.dev`): zero overflow, eye toggles OK, `#register` OTP dispatch succeeded (`OTP sent to test@example.com. Check Inbox & Spam.` + cooldown timer), `#login` and `#reset` returned real Clerk 422 inline errors with zero uncaught JS exceptions.
- **Task 7 — `feat: crash family`** (`470710e`) — `js/families/crash-family.js` (7 configs: Aviator, Lucky Jet, JetX, Space XY, Jet Rush, Balloon Burst, Rocket X) + `tools/test_crash_family.js`.
- **Task 8 — `feat: mines family`** (`d76c231`) — `js/families/mines-family.js` (6 configs: Mines, Mines Pro, Turbo Mines, Diamond Rush, Bomb Squad, Treasure Tiles) + `tools/test_mines_family.js`.
- **Task 9 — `feat: ladder family`** (`d336141`) — `js/families/ladder-family.js` (5 configs: Tower, Chicken Road, Chicken Road 2, Ladder Climb, Cliff Jump) + `tools/test_ladder_family.js`.
- **Task 10 — `feat: wheel family`** (`23e1a59`) — `js/families/wheel-family.js` (5 configs: Wheel, Plinko, Dice, Limbo, Color Game) + `tools/test_wheel_family.js`.
- **Task 11 — `feat: lottery family`** (`cadc198`) — `js/families/lottery-family.js` (7 configs: Win Go 30s, Win Go 3m, TRX Win Go, K3, 5D, Dragon Tiger, Andar Bahar) + `tools/test_lottery_family.js`.
- **Task 12 — `feat: admin UI`** (`da7b8c1`) — `styles/admin.css`, `js/admin-ui.js`, wired `#admin` route in `js/app.js` and `index.html`. Strictly server-gated (rounds draw-now via fair seed, game on/off + min/max stake, user credit/debit/block, audit log).
- **Task 13 — `feat: api wiring`** (`f60d4dd`) — centralized `TP.Http.api()` in `js/http.js` reading `VITE_API_URL` / `TP_CONFIG.API_BASE`, global offline banner on every screen, routed both `js/api.js` and `js/admin-ui.js` through it + `tools/test_http.js`.
- **Task 14 — `chore: art slots`** (`f5e9393`) — 21 dark-obsidian SVG slot assets in `assets/slots/` + `assets/art-manifest.json` covering all 30 games + `js/art-slots.js` + `tools/test_art_manifest.js`.

## Verification
- Frontend test suite (`node --test tools/test_*_family.js tools/test_http.js tools/test_art_manifest.js`): **16 / 16 passed**.
- Backend (`tirangaplay-api`, branch `overnight/20261231`): see its `NIGHT.md` (**12 / 12 passed**, `typecheck` & `build` passed; Tasks 1, 4, 5 skipped under fairness/virtual-coin boundaries).
- Zero `fetch()` calls outside `js/http.js`.
- Existing Home screen grid/layout preserved untouched.
