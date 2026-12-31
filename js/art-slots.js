/* =====================================================================
   TirangaPlay — Local Art Slot Resolver (all 30 games)
   Reads local manifest paths matching assets/art-manifest.json.
   ===================================================================== */
window.TP = window.TP || {};

TP.ArtSlots = (function () {
  function all() {
    const f = (window.TP && window.TP.Families) || {};
    const lists = [f.crash, f.mines, f.ladder, f.wheel, f.lottery]
      .filter(Boolean)
      .flatMap((mod) => mod.CONFIGS || []);
    return lists.reduce((acc, g) => {
      acc[g.slug] = {
        slug: g.slug,
        name: g.name,
        family: g.family,
        accent: g.accent,
        path: g.art,
        kind: String(g.art || '').startsWith('assets/slots/') ? 'slot-svg' : 'raster'
      };
      return acc;
    }, {});
  }

  function get(slug) {
    const map = all();
    return map[slug] || null;
  }

  return { all, get };
})();
