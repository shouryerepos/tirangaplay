/* =====================================================================
   TirangaPlay — Unified API Helper (single fetch entry point)
   Base URL priority: window.VITE_API_URL -> window.__ENV__.VITE_API_URL
   -> <meta name="vite-api-url"> -> TP_CONFIG.API_BASE.
   Displays an offline banner on every screen when offline/unreachable.
   ===================================================================== */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.TP = root.TP || {};
    root.TP.Http = api;
    root.api = api.api;
  }
})(typeof window !== 'undefined' ? window : null, function (win) {
  'use strict';

  let offline = typeof navigator !== 'undefined' ? navigator.onLine === false : false;
  let lastError = '';
  const listeners = new Set();

  function getBaseUrl() {
    if (!win) return '';
    const meta = win.document && win.document.querySelector('meta[name="vite-api-url"]');
    const raw =
      win.VITE_API_URL ||
      (win.__ENV__ && win.__ENV__.VITE_API_URL) ||
      (meta && meta.getAttribute('content')) ||
      (win.TP_CONFIG && win.TP_CONFIG.API_BASE) ||
      '';
    return String(raw || '').trim().replace(/\/+$/, '');
  }

  function ensureBanner() {
    if (!win || !win.document || !win.document.body) return null;
    let el = win.document.getElementById('tpOfflineBar');
    if (!el) {
      el = win.document.createElement('div');
      el.id = 'tpOfflineBar';
      el.setAttribute('role', 'status');
      el.style.cssText =
        'position:fixed;top:0;left:0;right:0;z-index:9999;background:#b42318;color:#fff;' +
        'font:600 11.5px/1.3 Inter,system-ui,sans-serif;text-align:center;padding:6px 12px;' +
        'box-shadow:0 2px 10px rgba(0,0,0,.45);display:none;';
      win.document.body.prepend(el);
    }
    return el;
  }

  function renderBanner() {
    const el = ensureBanner();
    if (!el) return;
    if (offline) {
      el.textContent = lastError
        ? `Offline — ${lastError}`
        : 'You are offline — showing local demo state until reconnected.';
      el.style.display = 'block';
    } else {
      el.style.display = 'none';
    }
  }

  function setOffline(state, reason) {
    offline = Boolean(state);
    lastError = offline ? String(reason || '') : '';
    renderBanner();
    listeners.forEach((fn) => {
      try { fn({ offline, reason: lastError }); } catch { /* ignore */ }
    });
  }

  if (win && win.addEventListener) {
    win.addEventListener('offline', () => setOffline(true, 'no internet connection.'));
    win.addEventListener('online', () => setOffline(false, ''));
    if (win.document) {
      if (win.document.readyState === 'loading') {
        win.document.addEventListener('DOMContentLoaded', renderBanner);
      } else {
        renderBanner();
      }
    }
  }

  async function api(path, opts) {
    const base = String((opts && opts.baseUrl) || getBaseUrl() || '').trim().replace(/\/+$/, '');
    if (!base) {
      throw new Error('Backend API URL is not configured (set VITE_API_URL or TP_CONFIG.API_BASE).');
    }
    const headers = { 'Content-Type': 'application/json', ...(opts && opts.headers) };
    const token = opts && opts.token ? opts.token : '';
    if (token && !headers.Authorization) {
      headers.Authorization = `Bearer ${token}`;
    }
    const fetchOpts = { credentials: 'include', ...(opts || {}), headers };
    delete fetchOpts.token;
    delete fetchOpts.baseUrl;

    let res;
    try {
      res = await fetch(`${base}${path}`, fetchOpts);
    } catch (networkErr) {
      setOffline(true, 'cannot reach backend server.');
      throw networkErr;
    }

    if (offline && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      setOffline(false, '');
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  return {
    api,
    getBaseUrl,
    isOffline: () => offline,
    setOffline,
    onStatusChange: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
  };
});
