// audio.js — all sound is synthesised with WebAudio: rain, thunder, clicks,
// pickups, locks, the great lamp catching. No audio files, no network.
(function () {
  'use strict';
  let ctx = null, master = null, rainGain = null, muted = false, started = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.55;
    master.connect(ctx.destination);
    startRain();
    startMusic();
    started = true;
    return true;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.18, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, filterFreq, type, delay) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = filterFreq || 800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master); src.start(t0);
  }

  function startRain() {
    // Loop of filtered noise = rain on the lighthouse roof.
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = last * 3.2; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.4;
    rainGain = ctx.createGain(); rainGain.gain.value = 0.05;
    src.connect(f); f.connect(rainGain); rainGain.connect(master); src.start();
  }

  // A slow generative music-box waltz under the rain: four chords
  // (Am – F – C – G) arpeggiated sparsely, a soft bass note at each
  // bar, and now and then a high harmonic like a distant harbour bell.
  // Quiet enough to think over; it is the keeper's gramophone, remembered.
  let musicTimer = null, musicStep = 0;
  const CHORDS = [
    [220.00, 261.63, 329.63, 392.00],
    [174.61, 220.00, 261.63, 349.23],
    [196.00, 261.63, 329.63, 392.00],
    [196.00, 246.94, 293.66, 392.00]
  ];
  const ARP = [0, 2, 1, 3, 2, 1, 2, -1];   // -1 = a held breath
  function startMusic() {
    if (musicTimer) return;
    musicTimer = setInterval(() => {
      if (!ctx || muted) return;
      const bar = Math.floor(musicStep / ARP.length) % CHORDS.length;
      const chord = CHORDS[bar], idx = ARP[musicStep % ARP.length];
      if (musicStep % ARP.length === 0) tone(chord[0] / 2, 2.6, 'sine', 0.045);
      if (idx >= 0) {
        tone(chord[idx] * 2, 1.5, 'triangle', 0.026);
        tone(chord[idx] * 4, 0.9, 'sine', 0.007);
      }
      if (musicStep % 32 === 24) tone(1046.5, 2.2, 'sine', 0.012);  // far bell
      musicStep++;
    }, 460);
  }

  const S = {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.55;
      return muted;
    },
    setRain(level) { if (rainGain) rainGain.gain.linearRampToValueAtTime(level, ctx.currentTime + 1.2); },
    click() { tone(660, 0.07, 'triangle', 0.10, 440); },
    hover() { tone(920, 0.04, 'sine', 0.03); },
    step() { noise(0.09, 0.05, 500); tone(180, 0.08, 'sine', 0.05, 120); },
    pickup() { tone(740, 0.12, 'triangle', 0.14); tone(1108, 0.16, 'triangle', 0.12, null, 0.08); },
    meow() { tone(620, 0.34, 'sawtooth', 0.045, 880); tone(880, 0.22, 'sawtooth', 0.035, 520, 0.16); },
    purr() { for (let i = 0; i < 7; i++) tone(58, 0.09, 'sine', 0.10, 48, i * 0.11); },
    error() { tone(196, 0.22, 'square', 0.06, 147); },
    lock() { noise(0.08, 0.16, 2400, 'highpass'); tone(1180, 0.14, 'triangle', 0.12, 880, 0.05); },
    unlockSound() { noise(0.07, 0.18, 3000, 'highpass'); tone(880, 0.12, 'triangle', 0.13); tone(1318, 0.2, 'triangle', 0.13, null, 0.09); },
    page() { noise(0.22, 0.07, 2600, 'bandpass'); },
    drawer() { noise(0.4, 0.10, 420); tone(120, 0.35, 'sine', 0.06, 80); },
    book() { tone(392, 0.16, 'triangle', 0.12); noise(0.12, 0.05, 1800, 'bandpass', 0.02); },
    valve() { tone(330, 0.3, 'triangle', 0.10, 495); noise(0.25, 0.05, 900, 'bandpass'); },
    pour() { noise(0.9, 0.10, 1100, 'bandpass'); tone(240, 0.8, 'sine', 0.04, 180); },
    match() { noise(0.16, 0.16, 3800, 'highpass'); tone(1560, 0.3, 'sine', 0.05, 1040, 0.1); },
    crank() { for (let i = 0; i < 4; i++) { noise(0.06, 0.12, 1600, 'bandpass', i * 0.13); tone(520 + i * 60, 0.09, 'triangle', 0.08, null, i * 0.13); } },
    gull() { tone(1240, 0.18, 'sawtooth', 0.05, 840); tone(1180, 0.22, 'sawtooth', 0.045, 760, 0.2); },
    flag() { noise(0.18, 0.09, 2200, 'bandpass'); tone(523, 0.14, 'triangle', 0.08, 659, 0.03); },
    hatch() {
      // chain rattle, counterweight sigh, iron hatch swinging up
      for (let i = 0; i < 6; i++) noise(0.05, 0.10, 2800, 'highpass', i * 0.11);
      tone(140, 0.9, 'sine', 0.10, 82, 0.1);
      noise(0.7, 0.07, 500, 'lowpass', 0.15);
      tone(784, 0.5, 'triangle', 0.12, null, 0.72);
      tone(1046, 0.6, 'triangle', 0.12, null, 0.86);
    },
    star() { [1318, 1568, 2093].forEach((f, i) => tone(f, 0.34, 'sine', 0.09, null, i * 0.07)); },
    // Finding one of the keeper's notes: paper, then a small warm chord.
    note() {
      noise(0.18, 0.06, 2400, 'bandpass');
      [659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.55, 'triangle', 0.07, null, 0.08 + i * 0.09));
    },
    // A soft two-note chime under the purr when Miso is petted.
    heart() { tone(880, 0.22, 'sine', 0.07); tone(1175, 0.3, 'sine', 0.06, null, 0.1); },
    // The signal shutter: a clack, then the beam's bright hum — short
    // flash, short flash, long held light. The ship answers lower.
    flash(long) {
      noise(0.05, 0.14, 2600, 'highpass');
      tone(1175, long ? 0.85 : 0.28, 'sine', 0.10, 1568);
      tone(587, long ? 0.85 : 0.28, 'triangle', 0.05);
    },
    shipBell() { tone(523, 1.1, 'sine', 0.09); tone(784, 0.8, 'sine', 0.05, null, 0.02); },
    thunder() { noise(2.4, 0.20, 130); noise(1.6, 0.10, 260, 'lowpass', 0.25); },
    bell() { tone(784, 1.4, 'sine', 0.14); tone(1175, 1.1, 'sine', 0.07, null, 0.02); tone(1568, 0.7, 'sine', 0.04, null, 0.03); },
    success() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.14, null, i * 0.13)); },
    fanfare() {
      [392, 523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.65, 'triangle', 0.15, null, i * 0.17));
      S.bell(); setTimeout(() => S.bell(), 900);
    },
    get started() { return started; }
  };
  window.LS = window.LS || {};
  window.LS.audio = S;
})();
