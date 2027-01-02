/* =====================================================================
   Tiranga Play (Win Go + Aviator) — Runtime Configuration
   Leave API_BASE empty ('') to run in UTC Clock-Synced Preview Mode.
   For REAL secret server-side results shared across every mobile device,
   deploy /server to Render + Neon PostgreSQL and paste your Render HTTPS
   URL below (no trailing slash), e.g.:
     API_BASE: 'https://tiranga-play-api.onrender.com'
   ===================================================================== */
window.TP_CONFIG = {
  API_BASE: '',
  CF_API_BASE: 'https://api.tirangaplay.app',
  CLERK_PUBLISHABLE_KEY: 'pk_test_aHVtYmxlLXdlYXNlbC00MTUyLmNsZXJrLmFjY291bnRzLmRldiQ',
  APP_NAME: 'Tiranga Play',
  START_BALANCE: 0,
  GATEWAY_LIVE: false,
  LOCK_SECONDS: 5,       // Betting locks with big 05..01 countdown overlay
  COMMIT_SECONDS: 3,     // Server generates & commits hidden SHA-256 draw hash
  MODES: [
    { id: 30, code: '10005', short: '30sec', label: 'WinGo 30sec' },
    { id: 60, code: '10001', short: '1Min', label: 'WinGo 1Min' },
    { id: 180, code: '10002', short: '3Min', label: 'WinGo 3Min' },
    { id: 300, code: '10003', short: '5Min', label: 'WinGo 5Min' }
  ],
  PAYOUTS: {
    color: 1.96,
    greenFive: 1.45,
    violet: 4.5,
    number: 8.3,
    size: 1.95
  },
  MIN_BET: 1,
  MAX_BET: 100000
};
