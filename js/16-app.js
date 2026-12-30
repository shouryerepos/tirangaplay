/* =====================================================================
   PART 8b — 16-app.js · Hash Router, Maintenance Gate, Boot & Ticker
   Routes: #login, #register, #home, #all/<cat>, #game/<id>,
           #activity, #promotion, #account, #admin
   ===================================================================== */
window.TP = window.TP || {};

TP.App = (function () {
  const outlet = document.getElementById('screenOutlet');
  const nav = document.getElementById('bottomNav');
  const addPill = document.getElementById('addDesktopPill');
  const adminFab = document.getElementById('adminFab');
  const adminBadge = document.getElementById('adminFabBadge');
  const maintOverlay = document.getElementById('maintOverlay');

  function parseHash() {
    const raw = (location.hash || '').replace(/^#/, '').trim();
    const logged = TP.Store.get().session.loggedIn;
    if (!logged && raw !== 'register' && raw !== 'admin') return 'login';
    return raw || (logged ? 'home' : 'login');
  }

  function updateAdminBadge() {
    const cnt = Object.keys(TP.Store.get().admin.forcedResults).length;
    adminFab.classList.toggle('forced', cnt > 0);
    adminBadge.textContent = cnt > 0 ? String(cnt) : 'A';
  }

  function render() {
    const route = parseHash();
    const isAuth = route === 'login' || route === 'register';
    const isAdmin = route === 'admin';
    const isMaint = !!TP.Store.get().admin.maintenance;

    maintOverlay.hidden = !isMaint || isAdmin;
    nav.hidden = isAuth;
    adminFab.hidden = isAuth || isAdmin;
    addPill.hidden = route !== 'home';

    nav.querySelectorAll('[data-nav]').forEach((el) => {
      if (el.dataset.nav === route) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });

    if (route === 'login') TP.Screens.renderLogin(outlet);
    else if (route === 'register') TP.Screens.renderRegister(outlet);
    else if (route === 'home') TP.Screens.renderHome(outlet);
    else if (route.startsWith('all/')) TP.Screens.renderAll(outlet, route.split('/')[1]);
    else if (route.startsWith('game/')) TP.Screens.renderGame(outlet, Number(route.split('/')[1]));
    else if (route === 'activity') TP.Screens.renderActivity(outlet);
    else if (route === 'promotion') TP.Screens.renderPromotion(outlet);
    else if (route === 'account') TP.Screens.renderAccount(outlet);
    else if (route === 'admin') { TP.Screens.stopTimers(); TP.Admin.render(outlet); }
    else TP.Screens.renderHome(outlet);

    updateAdminBadge();
    TP.UI.syncBalance();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function go(route) {
    const next = `#${route}`;
    if (location.hash !== next) location.hash = next;
    else render();
  }

  function init() {
    document.getElementById('navGoWheel').addEventListener('click', () => { TP.Sound.tap(); go('game/1'); });
    addPill.addEventListener('click', () => { TP.Sound.tap(); TP.UI.toast('Browser menu → Add to Home screen / Desktop.', 'info'); });
    adminFab.addEventListener('click', () => { TP.Sound.tap(); go('admin'); });
    document.getElementById('maintAdminBtn').addEventListener('click', () => go('admin'));

    window.addEventListener('hashchange', render);
    TP.Engine.onSettle(() => updateAdminBadge());
    TP.Engine.onTick((activeRounds) => {
      document.querySelectorAll('[data-atimer]').forEach((el) => {
        const gid = Number(el.dataset.atimer);
        const g = TP.Store.effectiveGame(gid);
        if (g && g.roundSec > 0 && activeRounds[gid]) el.textContent = `${activeRounds[gid].secondsLeft}s`;
      });
    });
    TP.Engine.startTicker();

    if (!location.hash) location.hash = `#${parseHash()}`;
    else render();
  }

  return { init, go, render };
})();

document.addEventListener('DOMContentLoaded', () => TP.App.init());
