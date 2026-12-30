/* =====================================================================
   PART 6c — 13-games-sports.js · 5 Sports Markets (#96–#100)
   Cricket, Football, Tennis, Kabaddi, Horse Racing Live
   Pre-match 1X2 & Over/Under, odds as config, settle on final score.
   ===================================================================== */
window.TP = window.TP || {};
TP.Games = TP.Games || {};

(function () {
  const FIXTURES = {
    96: [
      { id: 'c1', home: 'Mumbai XI', away: 'Chennai Kings', line: 'Over 319.5 runs', odds: { home: 1.88, draw: 9.5, away: 1.98, over: 1.9, under: 1.9 } },
      { id: 'c2', home: 'India Blue', away: 'Aus Gold', line: 'Over 299.5 runs', odds: { home: 1.80, draw: 11.0, away: 2.08, over: 1.92, under: 1.88 } }
    ],
    97: [
      { id: 'f1', home: 'City FC', away: 'Rovers Utd', line: 'Over 2.5 goals', odds: { home: 1.92, draw: 3.35, away: 2.45, over: 1.85, under: 1.95 } },
      { id: 'f2', home: 'Madrid Stars', away: 'Barca Athletic', line: 'Over 3.5 goals', odds: { home: 2.15, draw: 3.2, away: 2.25, over: 2.1, under: 1.75 } }
    ],
    98: [
      { id: 't1', home: 'R. Verma', away: 'L. Novak', line: 'Over 22.5 games', odds: { home: 1.85, draw: 14.0, away: 1.96, over: 1.9, under: 1.9 } }
    ],
    99: [
      { id: 'k1', home: 'Puneri Bulls', away: 'Jaipur Titans', line: 'Over 64.5 pts', odds: { home: 1.92, draw: 7.5, away: 1.92, over: 1.88, under: 1.92 } }
    ],
    100: [
      { id: 'h1', home: 'Thunder Bolt', away: 'Royal Flash', line: 'Over 68.5s race', odds: { home: 2.2, draw: 5.5, away: 1.95, over: 1.9, under: 1.9 } }
    ]
  };

  TP.Engine.register('sports', {
    generate: (g, r) => ({ homeScore: TP.RNG.pickInt(r, 0, 4), awayScore: TP.RNG.pickInt(r, 0, 4) }),
    settle: () => 0
  });

  TP.Games.sports = function (root, game) {
    const matches = FIXTURES[game.id] || FIXTURES[96];
    const betState = { base: 50, mult: 1 };
    let selMatch = matches[0];
    let market = 'home'; // home | draw | away | over | under
    let lastScore = null;

    const draw = () => {
      const oddVal = selMatch.odds[market];
      root.innerHTML = `
        ${TP.UI.gameHeader(game, `<span class="badge badge-green">1X2 · O/U</span>`)}
        ${matches.map((m) => `
          <div class="match-card" style="${selMatch.id === m.id ? 'border-color:var(--blue)' : ''}">
            <div class="flex justify-between items-center text-xs text-muted mb-1">
              <span>PRE-MATCH · ${TP.Fmt.esc(game.name)}</span>
              <span class="badge badge-orange">Sim Ready</span>
            </div>
            <div class="flex justify-between items-center font-bold" style="font-size:14px">
              <span>${TP.Fmt.esc(m.home)}</span><span class="text-muted text-xs">VS</span><span>${TP.Fmt.esc(m.away)}</span>
            </div>
            <div class="odds-row">
              <button type="button" class="odd-btn ${selMatch.id === m.id && market === 'home' ? 'selected' : ''}" data-sp="${m.id}:home"><span>1 (${m.home.split(' ')[0]})</span><strong>${m.odds.home}</strong></button>
              <button type="button" class="odd-btn ${selMatch.id === m.id && market === 'draw' ? 'selected' : ''}" data-sp="${m.id}:draw"><span>X (Draw)</span><strong>${m.odds.draw}</strong></button>
              <button type="button" class="odd-btn ${selMatch.id === m.id && market === 'away' ? 'selected' : ''}" data-sp="${m.id}:away"><span>2 (${m.away.split(' ')[0]})</span><strong>${m.odds.away}</strong></button>
            </div>
            <div class="flex gap-2 mt-2">
              <button type="button" class="odd-btn ${selMatch.id === m.id && market === 'over' ? 'selected' : ''}" style="flex:1" data-sp="${m.id}:over"><span>${m.line}</span><strong>${m.odds.over}</strong></button>
              <button type="button" class="odd-btn ${selMatch.id === m.id && market === 'under' ? 'selected' : ''}" style="flex:1" data-sp="${m.id}:under"><span>Under</span><strong>${m.odds.under}</strong></button>
            </div>
          </div>
        `).join('')}
        ${lastScore ? `<div class="card mb-2 text-center"><div class="text-xs text-muted">Final Simulated Score</div><strong class="text-gold" style="font-size:18px">${lastScore.home} ${lastScore.hs} – ${lastScore.as} ${lastScore.away}</strong></div>` : ''}
        <div class="card">
          ${TP.UI.renderBetBar(game, betState)}
          <button type="button" class="btn btn-green btn-block mt-2" id="spSettle">Place Slip & Simulate Final (${oddVal}×)</button>
        </div>
      `;
      root.querySelectorAll('[data-sp]').forEach((b) => b.addEventListener('click', () => {
        const [mid, mkt] = b.dataset.sp.split(':');
        selMatch = matches.find((x) => x.id === mid) || matches[0];
        market = mkt; draw();
      }));
      TP.UI.bindBetBar(root, betState);
      root.querySelector('#spSettle').addEventListener('click', () => {
        const res = TP.Engine.placeBet(game.id, selMatch.id, market, betState.base, betState.mult);
        if (!res.ok) return TP.UI.toast(res.msg, 'error');
        TP.UI.syncBalance();
        const forced = TP.Engine.consumeForced(game.id);
        const r = TP.RNG.fromSeed(res.round.seed);
        const isCricket = game.id === 96;
        const isKabaddi = game.id === 99;
        const minS = isCricket ? 135 : isKabaddi ? 24 : 0;
        const maxS = isCricket ? 195 : isKabaddi ? 44 : 4;
        const ouLine = isCricket ? 320 : isKabaddi ? 65 : 3;
        const hs = forced && forced.homeScore !== undefined ? Number(forced.homeScore) : TP.RNG.pickInt(r, minS, maxS);
        const as = forced && forced.awayScore !== undefined ? Number(forced.awayScore) : TP.RNG.pickInt(r, minS, maxS);
        const winner = hs > as ? 'home' : as > hs ? 'away' : 'draw';
        const isOver = (hs + as) >= ouLine;
        const ok = market === winner || (market === 'over' && isOver) || (market === 'under' && !isOver);
        const pay = ok ? res.bet.stake * selMatch.odds[market] : 0;
        TP.Engine.settleInstantBet(res.bet.id, pay, { homeScore: hs, awayScore: as, winner }, game.id);
        lastScore = { home: selMatch.home, away: selMatch.away, hs, as };
        TP.UI.toast(`Final ${hs}-${as}${pay > 0 ? ` · WON ${TP.Fmt.money(pay)}!` : ''}`, pay > 0 ? 'success' : 'error');
        draw();
      });
    };
    draw();
  };
})();
