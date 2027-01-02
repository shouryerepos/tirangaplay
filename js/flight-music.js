// Game audio. Audio availability must never block the game clock.
window.TP = window.TP || {};
TP.FlightMusic = (() => {
  const tracks = new Map();
  let context, active, playing, flyby, previousPhase;

  function unlock() {
    if (!active || !TP.API.getSound()) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      if (!context) context = new Audio();
      if (context.state !== 'running') context.resume().catch(() => {});
    } catch { /* No Web Audio on this device. */ }
  }

  function preload(game) {
    if (game === 'luckyjet' || game === 'rocketqueen') load('jet-tap', 'assets/audio/jet-tap.wav?v=1');
    if (game === 'aviator') load('flyby', 'assets/audio/aviator-flyby.mp3?v=1');
    if (game === 'luckyjet') load('jet-pass', 'assets/audio/luckyjet-flyby.mp3?v=1');
    const version = 2;
    load(game, 'assets/audio/' + game + '-flight.mp3?v=' + version);
  }

  function load(game, url) {
    if (!context || tracks.has(game)) return;
    tracks.set(game, null);
    fetch(url)
      .then(response => {
        if (!response.ok) throw new Error('Audio unavailable');
        return response.arrayBuffer();
      })
      .then(bytes => context.decodeAudioData(bytes))
      .then(buffer => tracks.set(game, buffer))
      .catch(() => tracks.delete(game));
  }

  function silence() {
    if (flyby) {
      flyby.stop();
      flyby = null;
    }
    if (!playing) return;
    const { source, gain } = playing;
    playing = null;
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.009);
    source.stop(now + 0.05);
  }

  function mount(game) {
    silence();
    previousPhase = null;
    active = game;
    unlock();
    preload(game);
  }

  // One pass per observed crash, including instant crashes. Never replay a
  // stale effect after switching tabs, opening a game or turning sound on.
  function playFlyby(game) {
    const buffer = tracks.get(game === 'luckyjet' ? 'jet-pass' : 'flyby');
    if (!buffer || context.state !== 'running') return;
    try {
      if (flyby) flyby.stop();
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      gain.gain.value = game === 'luckyjet' ? 0.46 : 0.74;
      source.connect(gain);
      gain.connect(context.destination);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        if (flyby === source) flyby = null;
      };
      source.start();
      flyby = source;
    } catch { /* Audio cannot interrupt rendering. */ }
  }

  function sync(game, phase, start, now) {
    if (game !== active) return;
    const continuous = game === 'aviator' || game === 'luckyjet';
    const changed = previousPhase !== phase;
    const passed = continuous && previousPhase && changed && phase === 'crashed';
    previousPhase = phase;
    if ((!continuous && phase !== 'flying') || document.hidden || !TP.API.getSound()) {
      silence();
      return;
    }
    if (passed) playFlyby(game);
    // Keep flight music moving through the intermission under the engine.
    const volume = continuous && phase === 'crashed' ? 0.17 : 0.38;
    if (playing && (continuous || playing.start === start)) {
      if (continuous && changed) playing.gain.gain.setTargetAtTime(volume, context.currentTime, 0.08);
      return;
    }
    if (playing) silence();
    const buffer = tracks.get(game);
    if (!buffer || context.state !== 'running') return;
    try {
      const source = context.createBufferSource();
      const gain = context.createGain();
      gain.gain.value = 0;
      source.buffer = buffer;
      source.loop = true;
      source.connect(gain);
      gain.connect(context.destination);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      // Resume in time with the round after a late join or an unmute.
      const offset = Math.max(0, now - start) / 1000 % buffer.duration;
      source.start(0, offset);
      gain.gain.setTargetAtTime(volume, context.currentTime, 0.025);
      playing = { source, gain, start };
    } catch { /* Leave visual playback independent of audio. */ }
  }

  function unmount(game) {
    if (game !== active) return;
    active = null;
    silence();
  }

  // Capture before a button handler replaces the clicked DOM (e.g. history tabs).
  document.addEventListener('click', event => {
    if (active !== 'luckyjet' && active !== 'rocketqueen') return;
    const control = event.target.closest?.('button, input[type="checkbox"]');
    if (!control || control.disabled || !control.closest('.lj-screen, .rq-screen, #uxSheet.open')) return;
    if (control.matches('[data-go], #ljSoundBtn, #rqSoundBtn') || document.hidden || !TP.API.getSound()) return;
    unlock();
    const buffer = tracks.get('jet-tap');
    if (!buffer || !context) return TP.Sound.tap();
    try {
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      gain.gain.value = 0.31;
      source.connect(gain);
      gain.connect(context.destination);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      source.start();
    } catch { /* A tap must never interfere with a control. */ }
  }, true);

  function gesture() {
    if (!active) return;
    unlock();
    preload(active);
  }
  for (const event of ['pointerdown', 'touchend', 'keydown', 'click']) {
    document.addEventListener(event, gesture, { passive: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { previousPhase = null; silence(); }
    else gesture();
  });
  window.addEventListener('pagehide', () => { previousPhase = null; silence(); });
  return { mount, sync, unmount };
})();
