// Flight-only music. Audio availability must never block the game clock.
window.TP = window.TP || {};
TP.FlightMusic = (() => {
  const tracks = new Map();
  let context, active, playing;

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
    if (!context || tracks.has(game)) return;
    tracks.set(game, null);
    const version = game === 'rocketqueen' || game === 'aviator' ? 2 : 1;
    fetch('assets/audio/' + game + '-flight.mp3?v=' + version)
      .then(response => {
        if (!response.ok) throw new Error('Audio unavailable');
        return response.arrayBuffer();
      })
      .then(bytes => context.decodeAudioData(bytes))
      .then(buffer => tracks.set(game, buffer))
      .catch(() => tracks.delete(game));
  }

  function silence() {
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
    active = game;
    unlock();
    preload(game);
  }

  function sync(game, phase, start, now) {
    if (game !== active) return;
    if (phase !== 'flying' || document.hidden || !TP.API.getSound()) {
      silence();
      return;
    }
    if (playing && playing.start === start) return;
    silence();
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
      gain.gain.setTargetAtTime(0.38, context.currentTime, 0.025);
      playing = { source, gain, start };
    } catch { /* Leave visual playback independent of audio. */ }
  }

  function unmount(game) {
    if (game !== active) return;
    active = null;
    silence();
  }

  function gesture() {
    if (!active) return;
    unlock();
    preload(active);
  }
  for (const event of ['pointerdown', 'touchend', 'keydown', 'click']) {
    document.addEventListener(event, gesture, { passive: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) silence();
    else gesture();
  });
  window.addEventListener('pagehide', silence);
  return { mount, sync, unmount };
})();
