/* =====================================================================
   PART 8b — 16-app.js · Hash Router, Boot & Ticker (Player App)
   Routes: #login, #register, #home, #all/<cat>, #game/<id>,
           #activity, #promotion, #account
   ===================================================================== */
window.TP = window.TP || {};

TP.App = (function () {
  const outlet = document.getElementById('screenOutlet');
  const nav = document.getElementById('bottomNav');
  const addPill = document.getElementById('addDesktopPill');

  function parseHash() {
    const raw = (location.hash || '').replace(/^#/, '').trim();
    const logged = TP.Store.get().session.loggedIn;
    if (!logged && raw !== 'register') {
      if (raw === 'admin') { try { history.replaceState(null, '', '#login'); } catch { /* */ } }
      return 'login';
    }
    if (raw === 'admin') {
      try { history.replaceState(null, '', '#home'); } catch { /* */ }
      return 'home';
    }
    return raw || (logged ? 'home' : 'login');
  }

  function render() {
    const route = parseHash();
    const isAuth = route === 'login' || route === 'register';

    nav.hidden = isAuth;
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
    else TP.Screens.renderHome(outlet);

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

    window.addEventListener('hashchange', render);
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
