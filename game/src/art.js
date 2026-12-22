// art.js — every room is painted procedurally on the 2D canvas: plaster and
// stone walls, wood grain, storm windows, warm lamplight, drifting dust.
// No images, no libraries. drawScene(ctx, S, t) paints the room S.room;
// S.flags change what is open / lit / taken, so the picture always tells
// the truth about the puzzle state.
(function () {
  'use strict';
  const W = 1280, H = 720, FLOOR = 600;

  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function grad(c, x, y, w, h, stops, vertical) {
    const g = vertical === false ? c.createLinearGradient(x, y, x + w, y) : c.createLinearGradient(x, y, x, y + h);
    stops.forEach(s => g.addColorStop(s[0], s[1]));
    c.fillStyle = g; c.fillRect(x, y, w, h);
  }
  function glow(c, x, y, r, color, alpha) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.save(); c.globalAlpha = alpha; c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
  }
  // Deterministic pseudo-random so grain / stones don't shimmer between frames.
  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function wallPlaster(c, top, bottom, seed) {
    grad(c, 0, 0, W, FLOOR, [[0, top], [1, bottom]]);
    const r = rng(seed);
    c.save();
    for (let i = 0; i < 260; i++) {
      c.fillStyle = r() > 0.5 ? 'rgba(255,240,210,0.035)' : 'rgba(20,14,8,0.05)';
      c.beginPath(); c.ellipse(r() * W, r() * FLOOR, 14 + r() * 60, 8 + r() * 30, r() * 3, 0, 7); c.fill();
    }
    c.restore();
    // skirting board
    c.fillStyle = 'rgba(43,28,16,0.9)'; c.fillRect(0, FLOOR - 16, W, 16);
    c.fillStyle = 'rgba(255,220,170,0.12)'; c.fillRect(0, FLOOR - 16, W, 2);
  }
  function wallStone(c, seed) {
    grad(c, 0, 0, W, FLOOR, [[0, '#2c3038'], [1, '#191c22']]);
    const r = rng(seed);
    for (let row = 0; row < 9; row++) {
      const y = row * 68, off = row % 2 ? -70 : 0;
      for (let x = off; x < W; x += 150) {
        const l = 0.9 + r() * 0.25;
        c.fillStyle = 'rgb(' + Math.floor(58 * l) + ',' + Math.floor(63 * l) + ',' + Math.floor(74 * l) + ')';
        rr(c, x + 4, y + 4, 142, 60, 10); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.05)'; rr(c, x + 4, y + 4, 142, 14, 7); c.fill();
      }
    }
    grad(c, 0, 0, W, FLOOR, [[0, 'rgba(0,0,0,0.25)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.45)']]);
  }
  function floorWood(c, toneA, toneB, seed) {
    grad(c, 0, FLOOR, W, H - FLOOR, [[0, toneA], [1, toneB]]);
    const r = rng(seed);
    c.save(); c.strokeStyle = 'rgba(30,18,8,0.55)'; c.lineWidth = 2;
    for (let i = 0; i <= 10; i++) { const x = i * 140 - 40; c.beginPath(); c.moveTo(x + 60, FLOOR); c.lineTo(x - 30, H); c.stroke(); }
    c.strokeStyle = 'rgba(255,215,160,0.10)'; c.lineWidth = 1;
    for (let i = 0; i < 70; i++) {
      const y = FLOOR + 6 + r() * (H - FLOOR - 12), x = r() * W;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + 40 + r() * 90, y + (r() - 0.5) * 4); c.stroke();
    }
    c.restore();
  }
  function rug(c, x, y, w, h, main, trim, lifted) {
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(x + w / 2, y + h + 4, w / 2, 12, 0, 0, 7); c.fill();
    c.fillStyle = main; rr(c, x, y, w, h, 8); c.fill();
    c.strokeStyle = trim; c.lineWidth = 3; rr(c, x + 8, y + 6, w - 16, h - 12, 6); c.stroke();
    c.strokeStyle = 'rgba(255,235,200,0.35)'; c.lineWidth = 1.5;
    for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(x + i * w / 6, y + 8); c.lineTo(x + i * w / 6, y + h - 8); c.stroke(); }
    if (lifted) { // corner folded back where Miso dug
      c.fillStyle = trim; c.beginPath();
      c.moveTo(x + w, y); c.lineTo(x + w - 74, y); c.lineTo(x + w, y + 34); c.closePath(); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath();
      c.moveTo(x + w - 74, y); c.lineTo(x + w, y + 34); c.lineTo(x + w - 60, y + 30); c.closePath(); c.fill();
    }
    c.restore();
  }
  function stormWindow(c, x, y, w, h, t, opts) {
    opts = opts || {};
    c.save();
    rr(c, x - 10, y - 10, w + 20, h + 20, 12); c.fillStyle = '#3a2a18'; c.fill();
    rr(c, x - 4, y - 4, w + 8, h + 8, 9); c.fillStyle = '#5a4126'; c.fill();
    c.beginPath(); rr(c, x, y, w, h, 6); c.clip();
    grad(c, x, y, w, h, [[0, '#101a33'], [0.55, '#1b2c4d'], [1, '#27405e']]);
    // moon behind cloud
    glow(c, x + w * 0.78, y + h * 0.2, 90, 'rgba(220,232,255,0.8)', 0.5);
    c.fillStyle = '#e8eefc'; c.beginPath(); c.arc(x + w * 0.78, y + h * 0.2, 21, 0, 7); c.fill();
    c.fillStyle = 'rgba(16,26,51,0.55)';
    c.beginPath(); c.ellipse(x + w * 0.7 + Math.sin(t * 0.05) * 14, y + h * 0.22, 74, 20, 0, 0, 7); c.fill();
    // sea
    grad(c, x, y + h * 0.68, w, h * 0.32, [[0, '#16324a'], [1, '#0b1e30']]);
    c.strokeStyle = 'rgba(190,220,255,0.5)'; c.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const wy = y + h * (0.72 + i * 0.04), ph = t * (1.4 + i * 0.23) + i * 2.1;
      c.beginPath();
      for (let px = 0; px <= w; px += 16) c.lineTo(x + px, wy + Math.sin(ph + px * 0.045) * 3.4);
      c.stroke();
    }
    if (opts.ship) { // the mail ship, closer every minute
      const sx = x + w * 0.30, sy = y + h * 0.66 + Math.sin(t * 0.9) * 3;
      c.fillStyle = '#0a1424';
      c.beginPath(); c.moveTo(sx - 44, sy); c.lineTo(sx + 48, sy); c.lineTo(sx + 34, sy + 15); c.lineTo(sx - 30, sy + 15); c.closePath(); c.fill();
      c.fillRect(sx - 3, sy - 42, 5, 42); c.fillRect(sx + 16, sy - 30, 4, 30);
      c.beginPath(); c.moveTo(sx + 2, sy - 40); c.lineTo(sx + 2, sy - 6); c.lineTo(sx + 26, sy - 6); c.closePath();
      c.fillStyle = 'rgba(226,234,248,0.85)'; c.fill();
      const blink = (Math.sin(t * 2.4) > 0.55);
      glow(c, sx - 30, sy - 8, blink ? 30 : 12, 'rgba(255,90,80,0.9)', blink ? 0.8 : 0.35);
      c.fillStyle = '#ff6b5e'; c.beginPath(); c.arc(sx - 30, sy - 8, 3.4, 0, 7); c.fill();
      c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(sx + 18, sy - 12, 2.6, 0, 7); c.fill();
    }
    // rain streaks on glass
    c.strokeStyle = 'rgba(200,222,255,0.4)'; c.lineWidth = 1.4;
    const r = rng(77);
    for (let i = 0; i < 46; i++) {
      const rx = x + r() * w, ry = y + ((r() * h + t * (46 + r() * 60)) % h);
      c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx - 3, ry + 13 + r() * 12); c.stroke();
    }
    c.restore();
    // mullions
    c.fillStyle = '#4a351e';
    c.fillRect(x + w / 2 - 4, y, 8, h); c.fillRect(x, y + h / 2 - 4, w, 8);
    c.fillStyle = 'rgba(255,220,170,0.14)'; c.fillRect(x - 10, y + h + 8, w + 20, 4);
  }
  function lantern(c, x, y, s, lit, t) {
    c.save(); c.translate(x, y); c.scale(s, s);
    if (lit) glow(c, 0, 0, 190, 'rgba(255,176,66,0.85)', 0.55 + Math.sin(t * 7) * 0.05);
    c.strokeStyle = '#2c2c34'; c.lineWidth = 5;
    c.beginPath(); c.arc(0, -52, 17, Math.PI, 0); c.stroke();
    c.fillStyle = '#33333e'; rr(c, -26, -46, 52, 12, 4); c.fill();
    c.fillStyle = lit ? 'rgba(255,196,92,0.92)' : 'rgba(150,170,200,0.35)';
    rr(c, -24, -34, 48, 62, 7); c.fill();
    if (lit) {
      const fl = Math.sin(t * 11) * 2.2;
      c.fillStyle = '#fff3c4'; c.beginPath();
      c.moveTo(fl, -22); c.quadraticCurveTo(11, -2, 6, 14); c.quadraticCurveTo(0, 20, -6, 14);
      c.quadraticCurveTo(-11, -2, fl, -22); c.fill();
      c.fillStyle = '#ff9d2e'; c.beginPath(); c.ellipse(0, 8, 5.5, 10, 0, 0, 7); c.fill();
    }
    c.strokeStyle = '#26262f'; c.lineWidth = 4; rr(c, -24, -34, 48, 62, 7); c.stroke();
    c.beginPath(); c.moveTo(0, -34); c.lineTo(0, 28); c.stroke();
    c.fillStyle = '#33333e'; rr(c, -30, 28, 60, 13, 4); c.fill();
    c.restore();
  }
  function bookSpines(c, x, y, w, seed, palette) {
    const r = rng(seed); let bx = x;
    while (bx < x + w - 16) {
      const bw = 15 + r() * 17, bh = 58 + r() * 26;
      c.fillStyle = palette[Math.floor(r() * palette.length)];
      rr(c, bx, y + 86 - bh, bw, bh, 3); c.fill();
      c.fillStyle = 'rgba(255,230,180,0.5)'; c.fillRect(bx + 3, y + 86 - bh + 8, bw - 6, 2.4);
      c.fillRect(bx + 3, y + 86 - bh + 15, bw - 6, 1.6);
      c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(bx + bw - 4, y + 86 - bh, 4, bh);
      bx += bw + 2.5;
    }
  }
  const BOOK_PALETTE = ['#7a3b2e', '#2e5a5e', '#8a6a2f', '#4a3a6e', '#5e2e3e', '#33513a', '#96603a', '#2e4666'];

  function dust(c, t, seed, n, warm) {
    const r = rng(seed); c.save();
    for (let i = 0; i < (n || 34); i++) {
      const px = (r() * W + Math.sin(t * 0.22 + i * 1.7) * 22 + W) % W;
      const py = (r() * FLOOR + t * (3 + r() * 6)) % FLOOR;
      c.globalAlpha = 0.10 + 0.16 * Math.abs(Math.sin(t * 0.7 + i));
      c.fillStyle = warm ? '#ffdca6' : '#cfe0ff';
      c.beginPath(); c.arc(px, py, 1.4 + r() * 1.8, 0, 7); c.fill();
    }
    c.restore();
  }
  // One little brass star glints in every room until Miso collects it.
  function brassStar(c, x, y, t) {
    const pulse = 0.72 + Math.sin(t * 3.2 + x * 0.01) * 0.28;
    glow(c, x, y, 52, 'rgba(255,214,130,0.9)', 0.5 * pulse);
    c.save(); c.translate(x, y); c.rotate(Math.sin(t * 1.6 + x) * 0.14);
    c.fillStyle = '#f2c14e';
    c.strokeStyle = 'rgba(120,74,10,0.85)'; c.lineWidth = 1.8;
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 - Math.PI / 2, rad = i % 2 ? 8 : 19;
      c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(0, 0, 4.2, 0, 7); c.fill();
    // four-point sparkle, breathing
    c.strokeStyle = 'rgba(255,243,196,' + (0.55 * pulse) + ')'; c.lineWidth = 2; c.lineCap = 'round';
    const sp = 24 + pulse * 8;
    c.beginPath();
    c.moveTo(-sp, 0); c.lineTo(sp, 0); c.moveTo(0, -sp); c.lineTo(0, sp);
    c.stroke();
    c.restore();
  }
  // Weather that lives in every room, not just outside the glass: wind
  // gusts slant the rain past the windows, mist bands drift through the
  // tower rooms, and the cellar drips. Pure atmosphere — it never covers
  // a hotspot label, and reduced-motion stills it to a held breath.
  function stormOverlay(c, S, t) {
    const calm = S.settings && S.settings.reducedMotion;
    const gust = calm ? 0.45 : 0.5 + 0.5 * Math.sin(t * 0.37) * Math.sin(t * 0.13 + 2);
    c.save();
    if (S.room === 'cellar') {
      // drips from the stone ceiling, catching the lantern light
      const r = rng(211);
      c.strokeStyle = 'rgba(190,220,255,0.55)'; c.lineWidth = 2; c.lineCap = 'round';
      for (let i = 0; i < 14; i++) {
        const dx = 40 + r() * (W - 80), period = 2.6 + r() * 3.4;
        const p = calm ? 0.4 : ((t + r() * 9) % period) / period;
        const dy = 26 + p * p * 430;
        c.globalAlpha = 0.16 + p * 0.5;
        c.beginPath(); c.moveTo(dx, dy); c.lineTo(dx, dy + 9 + p * 12); c.stroke();
        if (p > 0.92) { // the splash ring where it lands
          c.globalAlpha = 0.35 * (1 - p) * 12;
          c.beginPath(); c.ellipse(dx, 462, 12, 3.4, 0, 0, 7); c.stroke();
        }
      }
      c.globalAlpha = 1;
    } else {
      // wind-driven rain slanting across the room's light
      const r = rng(S.room === 'lamp' ? 223 : 227);
      const n = S.room === 'lamp' ? 90 : 52;
      c.strokeStyle = 'rgba(200,222,255,0.5)'; c.lineWidth = 1.5; c.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const speed = 300 + r() * 340;
        const rx = calm ? r() * W : ((r() * (W + 300) + t * speed * (0.35 + gust)) % (W + 300)) - 150;
        const ry = calm ? r() * FLOOR : (r() * FLOOR + t * speed) % FLOOR;
        const slant = 7 + gust * 17, len = 13 + r() * 15;
        c.globalAlpha = (S.room === 'lamp' ? 0.30 : 0.17) * (0.45 + gust * 0.75);
        c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx - slant, ry + len); c.stroke();
      }
      // mist bands breathing through the tower
      for (let i = 0; i < 3; i++) {
        const my = 150 + i * 165 + (calm ? 0 : Math.sin(t * 0.21 + i * 2.2) * 17);
        const mx = calm ? W / 2 : ((t * (13 + i * 7) + i * 430) % (W + 720)) - 360;
        const g = c.createRadialGradient(mx, my, 0, mx, my, 390);
        g.addColorStop(0, 'rgba(205,222,248,' + (0.055 + gust * 0.05) + ')');
        g.addColorStop(1, 'rgba(205,222,248,0)');
        c.globalAlpha = 1; c.fillStyle = g;
        c.save(); c.translate(mx, my); c.scale(1, 0.24); c.translate(-mx, -my);
        c.fillRect(mx - 390, my - 390, 780, 780); c.restore();
      }
      c.globalAlpha = 1;
    }
    c.restore();
  }
  function vignette(c, strength) {
    const g = c.createRadialGradient(W / 2, H / 2 - 40, H * 0.42, W / 2, H / 2, W * 0.72);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(4,6,14,' + (strength || 0.5) + ')');
    c.fillStyle = g; c.fillRect(0, 0, W, FLOOR + 4);
  }
  function door(c, x, y, w, h, label, locked, t) {
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.35)'; rr(c, x + 6, y + 8, w, h, 10); c.fill();
    grad(c, x, y, w, h, [[0, '#5d4023'], [1, '#3f2a14']]);
    c.strokeStyle = '#2c1d0e'; c.lineWidth = 4; rr(c, x, y, w, h, 8); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 2;
    for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x + i * w / 4, y + 6); c.lineTo(x + i * w / 4, y + h - 6); c.stroke(); }
    c.strokeStyle = 'rgba(255,220,170,0.16)'; rr(c, x + 14, y + 18, w - 28, h * 0.36, 6); c.stroke();
    rr(c, x + 14, y + h * 0.52, w - 28, h * 0.36, 6); c.stroke();
    // round window with stair light
    c.fillStyle = locked ? '#182238' : '#2c4a6e';
    c.beginPath(); c.arc(x + w / 2, y + 52, 24, 0, 7); c.fill();
    c.strokeStyle = '#c9a45c'; c.lineWidth = 4; c.beginPath(); c.arc(x + w / 2, y + 52, 24, 0, 7); c.stroke();
    c.fillStyle = '#d8b96a'; c.beginPath(); c.arc(x + w - 24, y + h * 0.52, 8, 0, 7); c.fill();
    c.fillStyle = '#8a6c34'; c.beginPath(); c.arc(x + w - 24, y + h * 0.52, 4, 0, 7); c.fill();
    if (locked) {
      c.fillStyle = '#22242e'; rr(c, x + w / 2 - 17, y + h * 0.52 - 4, 34, 30, 6); c.fill();
      c.strokeStyle = '#9aa4b8'; c.lineWidth = 5;
      c.beginPath(); c.arc(x + w / 2, y + h * 0.52 - 4, 12, Math.PI, 0); c.stroke();
      c.fillStyle = '#d8b96a'; c.beginPath(); c.arc(x + w / 2, y + h * 0.52 + 9, 4.6, 0, 7); c.fill();
      c.fillRect(x + w / 2 - 2, y + h * 0.52 + 9, 4, 9);
    }
    if (label) {
      c.font = '600 15px Georgia, serif'; c.textAlign = 'center';
      c.fillStyle = 'rgba(20,12,4,0.65)'; rr(c, x + w / 2 - 62, y - 34, 124, 24, 12); c.fill();
      c.fillStyle = '#f3dfae'; c.fillText(label, x + w / 2, y - 17);
    }
    c.restore();
  }

  // ---- Miso the cat -------------------------------------------------------
  function drawCat(c, x, y, t, mood, walkPhase) {
    c.save(); c.translate(x, y);
    // Padding to a clicked hotspot: a purposeful little trot — paws
    // alternating, body leaning into it, scarf bouncing behind.
    const walking = walkPhase !== undefined && walkPhase !== null;
    if (walking) c.rotate(Math.sin(walkPhase) * 0.035);
    const breathe = Math.sin(t * 2.1) * 1.6;
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(0, 4, 46, 10, 0, 0, 7); c.fill();
    // tail, wagging with intent
    c.strokeStyle = '#2e2a33'; c.lineWidth = 13; c.lineCap = 'round';
    c.beginPath(); c.moveTo(30, -8);
    c.quadraticCurveTo(74, -16 + Math.sin(t * 2.6) * 7, 82, -52 + Math.sin(t * 2.6 + 1) * 10); c.stroke();
    c.strokeStyle = '#e8e2d4'; c.lineWidth = 12;
    c.beginPath(); c.moveTo(78, -44 + Math.sin(t * 2.6 + 1) * 9); c.lineTo(82, -54 + Math.sin(t * 2.6 + 1) * 10); c.stroke();
    // body
    const bg = c.createLinearGradient(0, -96, 0, 0);
    bg.addColorStop(0, '#454050'); bg.addColorStop(1, '#2b2733');
    c.fillStyle = bg;
    c.beginPath();
    c.moveTo(-38, 0); c.quadraticCurveTo(-46, -62 + breathe, -18, -84 + breathe);
    c.quadraticCurveTo(14, -96 + breathe, 34, -66); c.quadraticCurveTo(46, -30, 38, 0);
    c.closePath(); c.fill();
    // cream chest
    c.fillStyle = '#efe6d2';
    c.beginPath(); c.ellipse(-4, -34, 17, 30, 0.12, 0, 7); c.fill();
    // front paws — planted when sitting, trotting when padding somewhere
    const stepA = walking ? Math.sin(walkPhase) * 11 : 0;
    const stepB = walking ? Math.sin(walkPhase + Math.PI) * 11 : 0;
    const liftA = walking ? Math.max(0, Math.cos(walkPhase)) * 7 : 0;
    const liftB = walking ? Math.max(0, -Math.cos(walkPhase)) * 7 : 0;
    c.fillStyle = '#35313f';
    rr(c, -30 + stepA, -12 - liftA, 17, 13, 6); c.fill();
    rr(c, -6 + stepB, -12 - liftB, 17, 13, 6); c.fill();
    c.fillStyle = '#efe6d2';
    rr(c, -30 + stepA, -6 - liftA, 17, 7, 4); c.fill();
    rr(c, -6 + stepB, -6 - liftB, 17, 7, 4); c.fill();
    // idle life: every few seconds a paw comes up for a wash, duty or no
    // duty (main.js freezes t under reduced-motion, so this stills too)
    const groom = t % 11;
    if (mood === 'awake' && groom > 8.4 && groom < 10.1) {
      const lift = Math.sin((groom - 8.4) / 1.7 * Math.PI);
      const px = -34 + lift * 6, py = -16 - lift * 62 + Math.sin(t * 13) * 3.2 * lift;
      c.strokeStyle = '#35313f'; c.lineWidth = 13; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-22, -26); c.quadraticCurveTo(px - 8, py + 26, px, py); c.stroke();
      c.fillStyle = '#efe6d2'; c.beginPath(); c.ellipse(px, py, 9.5, 11, 0.4, 0, 7); c.fill();
      c.fillStyle = '#d98a94'; c.beginPath(); c.ellipse(px, py + 3, 4.6, 5.6, 0.4, 0, 7); c.fill();
    }
    // head
    const hy = -102 + breathe;
    c.fillStyle = '#3d3847';
    const twitch = (t % 6.7) > 6.45 ? Math.sin(t * 46) * 3.4 : 0; // an ear, hearing weather
    c.beginPath(); // ears
    c.moveTo(-30, hy - 14); c.lineTo(-34, hy - 46); c.lineTo(-8, hy - 30); c.closePath();
    c.moveTo(30, hy - 14); c.lineTo(34 + twitch, hy - 46); c.lineTo(8, hy - 30); c.closePath(); c.fill();
    c.fillStyle = '#d98a94';
    c.beginPath(); c.moveTo(-27, hy - 20); c.lineTo(-29, hy - 38); c.lineTo(-14, hy - 28); c.closePath();
    c.moveTo(27, hy - 20); c.lineTo(29, hy - 38); c.lineTo(14, hy - 28); c.closePath(); c.fill();
    c.fillStyle = '#423d4f'; c.beginPath(); c.ellipse(0, hy, 35, 30, 0, 0, 7); c.fill();
    c.fillStyle = '#efe6d2'; c.beginPath(); c.ellipse(0, hy + 13, 19, 14, 0, 0, 7); c.fill();
    // forehead star (the keeper swore it was a tiny lamp)
    c.fillStyle = '#f2c14e';
    c.save(); c.translate(0, hy - 19); c.rotate(Math.sin(t * 1.3) * 0.1);
    c.beginPath();
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rad = i % 2 ? 3.4 : 8; c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
    c.closePath(); c.fill(); c.restore();
    // eyes
    const blink = (t % 4.3) > 4.12;
    [-14, 14].forEach(ex => {
      if (blink || mood === 'sleep') {
        c.strokeStyle = '#191521'; c.lineWidth = 3; c.lineCap = 'round';
        c.beginPath(); c.arc(ex, hy - 2, 7, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
      } else {
        c.fillStyle = '#f5b942'; c.beginPath(); c.ellipse(ex, hy - 2, 7.5, 8.5, 0, 0, 7); c.fill();
        c.fillStyle = '#191521'; c.beginPath(); c.ellipse(ex, hy - 2, 2.6, 6.4, 0, 0, 7); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(ex - 2.4, hy - 5.4, 1.9, 0, 7); c.fill();
      }
    });
    // nose + mouth + whiskers
    c.fillStyle = '#d96a7c'; c.beginPath();
    c.moveTo(-4.4, hy + 8); c.lineTo(4.4, hy + 8); c.lineTo(0, hy + 13); c.closePath(); c.fill();
    c.strokeStyle = '#5a4a44'; c.lineWidth = 1.8;
    c.beginPath(); c.arc(-4.6, hy + 13, 4.6, 0, Math.PI * 0.9); c.stroke();
    c.beginPath(); c.arc(4.6, hy + 13, 4.6, Math.PI * 0.1, Math.PI); c.stroke();
    c.strokeStyle = 'rgba(240,238,230,0.75)'; c.lineWidth = 1.3;
    [-1, 1].forEach(s => { for (let i = 0; i < 3; i++) {
      c.beginPath(); c.moveTo(s * 13, hy + 9 + i * 3.4);
      c.quadraticCurveTo(s * 34, hy + 6 + i * 5, s * 50, hy + 2 + i * 7); c.stroke();
    }});
    // red keeper scarf
    c.fillStyle = '#b23a3a'; rr(c, -24, hy + 24, 48, 13, 6); c.fill();
    c.fillStyle = '#96302f'; rr(c, 10, hy + 34, 15, 30 + Math.sin(t * 2.2) * 2.4, 5); c.fill();
    c.fillStyle = '#f2c14e'; c.fillRect(10, hy + 58 + Math.sin(t * 2.2) * 2.4, 15, 4);
    c.restore();
  }

  // ---- rooms --------------------------------------------------------------
  function study(c, S, t) {
    wallPlaster(c, '#4d3b2a', '#2e2115', 11);
    floorWood(c, '#5a3d22', '#33200f', 12);
    rug(c, 470, 548, 340, 46, '#6e2f35', '#c9a45c', S.flags.rugLifted);
    stormWindow(c, 900, 84, 250, 216, t, { ship: true });
    // painting: four harbour lanterns — the bookcase clue
    c.save();
    c.fillStyle = '#2c1d0e'; rr(c, 108, 66, 244, 168, 8); c.fill();
    c.strokeStyle = '#c9a45c'; c.lineWidth = 3; rr(c, 116, 74, 228, 152, 5); c.stroke();
    grad(c, 122, 80, 216, 140, [[0, '#16263f'], [1, '#0d1626']]);
    c.fillStyle = '#e8eefc'; c.beginPath(); c.arc(306, 104, 13, 0, 7); c.fill();
    c.fillStyle = 'rgba(140,190,230,0.5)';
    for (let i = 0; i < 4; i++) c.fillRect(132, 186 + i * 8, 196, 2.4);
    const cols = ['#2e8b8b', '#e8a33d', '#c0392b', '#7d5ba6'];
    cols.forEach((col, i) => {
      const lx = 158 + i * 50, ly = 138 + Math.sin(i * 1.7) * 7;
      c.strokeStyle = 'rgba(220,200,160,0.7)'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(lx, 82); c.lineTo(lx, ly - 20); c.stroke();
      glow(c, lx, ly, 44, col, 0.55);
      c.fillStyle = col; rr(c, lx - 12, ly - 18, 24, 36, 9); c.fill();
      c.fillStyle = 'rgba(255,246,220,0.92)'; c.beginPath(); c.ellipse(lx, ly, 5.4, 10, 0, 0, 7); c.fill();
      c.fillStyle = '#1c1c24'; c.fillRect(lx - 13, ly - 22, 26, 5); c.fillRect(lx - 13, ly + 17, 26, 5);
    });
    c.font = 'italic 14px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#e6d3a3';
    c.fillText('“Four lights keep the harbour.”', 230, 254);
    c.restore();
    // bookcase
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.4)'; rr(c, 392, 118, 292, 372, 8); c.fill();
    grad(c, 384, 108, 292, 372, [[0, '#4a3018'], [1, '#2e1c0c']]);
    c.strokeStyle = '#1e1206'; c.lineWidth = 4; rr(c, 384, 108, 292, 372, 6); c.stroke();
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const sy = 128 + sIdx * 118;
      grad(c, 398, sy, 264, 96, [[0, '#241608'], [1, '#180e04']]);
      bookSpines(c, 404, sy + 4, 252, 31 + sIdx * 7, BOOK_PALETTE);
      c.fillStyle = '#5d4023'; c.fillRect(394, sy + 92, 272, 10);
    }
    if (S.flags.bookcaseOpen) { // secret compartment, bottom shelf
      grad(c, 520, 372, 128, 92, [[0, '#120a04'], [1, '#050302']]);
      c.strokeStyle = '#c9a45c'; c.lineWidth = 2.4; rr(c, 520, 372, 128, 92, 4); c.stroke();
      glow(c, 584, 418, 66, 'rgba(255,190,90,0.8)', 0.4);
      if (!S.flags.crankTaken) {
        c.strokeStyle = '#c8ccd6'; c.lineWidth = 8; c.lineCap = 'round';
        c.beginPath(); c.moveTo(556, 446); c.lineTo(556, 404); c.lineTo(598, 404); c.lineTo(598, 428); c.stroke();
        c.fillStyle = '#8a4a2a'; rr(c, 588, 424, 20, 30, 7); c.fill();
      }
      c.font = 'italic 13px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#e6d3a3';
      c.fillText('the keeper’s secret shelf', 584, 486);
    }
    c.restore();
    // clock stopped at 7:42
    c.save();
    c.fillStyle = '#33220f'; rr(c, 716, 76, 104, 196, 12); c.fill();
    c.strokeStyle = '#c9a45c'; c.lineWidth = 3; rr(c, 716, 76, 104, 196, 12); c.stroke();
    c.fillStyle = '#f3e8cf'; c.beginPath(); c.arc(768, 132, 40, 0, 7); c.fill();
    c.strokeStyle = '#5a4126'; c.lineWidth = 3; c.beginPath(); c.arc(768, 132, 40, 0, 7); c.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      c.fillStyle = '#4a351e';
      c.beginPath(); c.arc(768 + Math.sin(a) * 32, 132 - Math.cos(a) * 32, i % 3 ? 1.8 : 3, 0, 7); c.fill();
    }
    const ha = (7.7 / 12) * Math.PI * 2, ma = (42 / 60) * Math.PI * 2;
    c.strokeStyle = '#2c1d0e'; c.lineCap = 'round';
    c.lineWidth = 6; c.beginPath(); c.moveTo(768, 132); c.lineTo(768 + Math.sin(ha) * 21, 132 - Math.cos(ha) * 21); c.stroke();
    c.lineWidth = 4; c.beginPath(); c.moveTo(768, 132); c.lineTo(768 + Math.sin(ma) * 31, 132 - Math.cos(ma) * 31); c.stroke();
    c.fillStyle = '#b23a3a'; c.beginPath(); c.arc(768, 132, 4.4, 0, 7); c.fill();
    c.strokeStyle = '#c9a45c'; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(768, 182); c.lineTo(768, 232); c.stroke();
    c.fillStyle = '#c9a45c'; c.beginPath(); c.arc(768, 242, 13, 0, 7); c.fill();
    c.font = 'italic 13px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#cbb27a';
    c.fillText('stopped', 768, 292);
    c.restore();
    // stair door to the lamp room
    door(c, 706, 308, 128, 276, 'LAMP ROOM ↑', !S.flags.lampDoorOpen, t);
    // desk + logbook + drawer
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(272, 592, 220, 16, 0, 0, 7); c.fill();
    grad(c, 84, 442, 384, 26, [[0, '#6b4a26'], [1, '#4a3018']]);
    c.fillStyle = '#3c2712'; c.fillRect(96, 468, 360, 116);
    c.fillStyle = '#2e1c0c'; c.fillRect(96, 468, 26, 116); c.fillRect(430, 468, 26, 116);
    // drawer
    const dy = S.flags.drawerOpen ? 14 : 0;
    grad(c, 140, 486 + dy, 210, 74, [[0, '#5d4023'], [1, '#402a14']]);
    c.strokeStyle = '#241608'; c.lineWidth = 3; rr(c, 140, 486 + dy, 210, 74, 5); c.stroke();
    if (S.flags.drawerOpen) {
      c.fillStyle = '#120a04'; rr(c, 140, 478, 210, 20, 4); c.fill();
      if (!S.flags.matchesTaken) {
        c.fillStyle = '#c0392b'; rr(c, 196, 466, 74, 20, 4); c.fill();
        c.fillStyle = '#f3e8cf'; c.font = '700 12px Georgia, serif'; c.textAlign = 'center';
        c.fillText('MATCHES', 233, 480);
      }
    } else {
      // three brass code wheels
      for (let i = 0; i < 3; i++) {
        c.fillStyle = '#c9a45c'; c.beginPath(); c.arc(196 + i * 50, 516, 17, 0, 7); c.fill();
        c.fillStyle = '#2c1d0e'; c.font = '700 19px Georgia, serif'; c.textAlign = 'center';
        c.fillText('?', 196 + i * 50, 523);
      }
      c.fillStyle = '#e6d3a3'; c.font = 'italic 13px Georgia, serif';
      c.fillText('three brass wheels', 245, 552);
    }
    c.fillStyle = '#d8b96a'; c.beginPath(); c.arc(245, 486 + dy + 8, 6, 0, 7); c.fill();
    // logbook
    c.save(); c.translate(392, 430); c.rotate(-0.06);
    c.fillStyle = '#5e2e3e'; rr(c, -58, -14, 116, 30, 5); c.fill();
    c.fillStyle = '#f3e8cf'; rr(c, -52, -11, 104, 24, 3); c.fill();
    c.strokeStyle = 'rgba(90,65,38,0.65)'; c.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-44, -4 + i * 7); c.lineTo(40 - i * 12, -4 + i * 7); c.stroke(); }
    c.fillStyle = '#7a3b2e'; c.fillRect(30, 10, 9, 26);
    c.restore();
    // candle stub + mug + spectacles on desk
    lantern(c, 128, 402, 0.62, true, t);
    c.fillStyle = '#2e5a5e'; rr(c, 300, 416, 30, 26, 5); c.fill();
    c.strokeStyle = '#2e5a5e'; c.lineWidth = 4; c.beginPath(); c.arc(334, 429, 9, -1.2, 1.2); c.stroke();
    c.restore();
    // fireplace with embers
    c.save();
    c.fillStyle = '#4a3a34'; rr(c, 1006, 372, 228, 212, 8); c.fill();
    const r = rng(55);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = 'rgba(' + (90 + r() * 50) + ',' + (52 + r() * 26) + ',' + (42 + r() * 18) + ',0.9)';
      rr(c, 1014 + r() * 196, 380 + r() * 196, 30 + r() * 26, 16 + r() * 10, 4); c.fill();
    }
    c.fillStyle = '#5d4023'; c.fillRect(994, 356, 252, 20);
    grad(c, 1046, 428, 148, 156, [[0, '#160b06'], [1, '#2a1206']]);
    c.beginPath(); c.moveTo(1046, 584); c.lineTo(1046, 478); c.quadraticCurveTo(1120, 412, 1194, 478);
    c.lineTo(1194, 584); c.closePath(); c.fillStyle = '#1c0d05'; c.fill();
    glow(c, 1120, 540, 130, 'rgba(255,120,40,0.9)', 0.5 + Math.sin(t * 5.3) * 0.07);
    c.fillStyle = '#3a2210';
    c.save(); c.translate(1086, 566); c.rotate(0.16); rr(c, -52, -11, 104, 22, 10); c.fill(); c.restore();
    c.save(); c.translate(1150, 572); c.rotate(-0.12); rr(c, -48, -10, 96, 20, 10); c.fill(); c.restore();
    for (let i = 0; i < 9; i++) {
      const fx = 1072 + i * 12 + Math.sin(t * 6 + i * 2.2) * 3, fh = 34 + Math.sin(t * 7.4 + i * 1.9) * 12 + (i % 3) * 8;
      c.fillStyle = i % 2 ? 'rgba(255,150,50,0.88)' : 'rgba(255,196,92,0.92)';
      c.beginPath(); c.moveTo(fx - 9, 572); c.quadraticCurveTo(fx, 572 - fh, fx + 9, 572); c.closePath(); c.fill();
    }
    c.fillStyle = '#fff3c4';
    for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(1080 + i * 14, 566 + Math.sin(t * 9 + i) * 2, 2.6, 0, 7); c.fill(); }
    // mantel treasures: tiny ship in a bottle, photo
    c.fillStyle = 'rgba(160,210,230,0.4)'; rr(c, 1030, 318, 66, 36, 16); c.fill();
    c.fillStyle = '#7a4a26'; c.beginPath(); c.moveTo(1044, 342); c.lineTo(1084, 342); c.lineTo(1076, 350); c.lineTo(1050, 350); c.closePath(); c.fill();
    c.fillStyle = '#f3e8cf'; c.beginPath(); c.moveTo(1063, 342); c.lineTo(1063, 324); c.lineTo(1078, 342); c.closePath(); c.fill();
    c.fillStyle = '#2c1d0e'; rr(c, 1146, 306, 52, 48, 4); c.fill();
    grad(c, 1151, 311, 42, 38, [[0, '#8fb6d9'], [1, '#e8d9b0']]);
    c.fillStyle = '#2e2a33'; c.beginPath(); c.ellipse(1172, 336, 9, 11, 0, 0, 7); c.fill();
    c.beginPath(); c.moveTo(1164, 330); c.lineTo(1162, 320); c.lineTo(1169, 327); c.closePath();
    c.moveTo(1180, 330); c.lineTo(1182, 320); c.lineTo(1175, 327); c.closePath(); c.fill();
    c.restore();
    // cat bed
    c.save();
    c.fillStyle = '#5e2e3e'; c.beginPath(); c.ellipse(90, 576, 66, 24, 0, 0, 7); c.fill();
    c.fillStyle = '#7a4256'; c.beginPath(); c.ellipse(90, 568, 54, 18, 0, 0, 7); c.fill();
    c.fillStyle = '#e6d3a3'; c.font = 'italic 13px Georgia, serif'; c.textAlign = 'center';
    c.fillText('MISO', 90, 573);
    c.restore();
    if (!S.flags.star_study) brassStar(c, 983, 335, t);
    dust(c, t, 21, 30, true);
    glow(c, 128, 402, 240, 'rgba(255,176,66,0.7)', 0.32);
    vignette(c, 0.42);
  }

  function kitchen(c, S, t) {
    wallPlaster(c, '#3e4a42', '#232b26', 41);
    floorWood(c, '#4c3a26', '#2a1d10', 42);
    // chequered tiles splashback
    c.save();
    for (let x = 0; x < W; x += 64) for (let y = 300; y < 428; y += 64) {
      c.fillStyle = ((x + y) / 64) % 2 ? 'rgba(214,226,214,0.10)' : 'rgba(20,34,28,0.16)';
      c.fillRect(x, y, 64, 64);
    }
    c.restore();
    rug(c, 760, 552, 330, 44, '#33513a', '#c9a45c', false);
    stormWindow(c, 896, 76, 270, 240, t, { ship: true });
    // seagull on the sill, iron key in beak
    if (!S.flags.gullGone) {
      c.save(); c.translate(1028, 322);
      const bob = Math.sin(t * 2.8) * 2.4;
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(0, 26, 52, 9, 0, 0, 7); c.fill();
      c.fillStyle = '#eef1f4'; c.beginPath(); c.ellipse(0, bob, 46, 27, -0.14, 0, 7); c.fill();
      c.fillStyle = '#c3ccd6'; c.beginPath(); c.ellipse(-8, bob - 4, 34, 17, -0.3, 0, 7); c.fill();
      c.fillStyle = '#39424e'; c.beginPath(); c.moveTo(-42, bob - 2); c.lineTo(-72, bob + 8); c.lineTo(-40, bob + 14); c.closePath(); c.fill();
      c.fillStyle = '#f7f9fb'; c.beginPath(); c.arc(40, bob - 24, 19, 0, 7); c.fill();
      c.fillStyle = '#1c2430'; c.beginPath(); c.arc(46, bob - 28, 3.2, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(47, bob - 29.4, 1.2, 0, 7); c.fill();
      c.fillStyle = '#e8a33d'; c.beginPath();
      c.moveTo(56, bob - 26); c.lineTo(92, bob - 19); c.lineTo(57, bob - 15); c.closePath(); c.fill();
      c.fillStyle = '#c0392b'; c.beginPath(); c.arc(80, bob - 19, 3, 0, 7); c.fill();
      if (!S.flags.ironKeyTaken) { // the key, dangling smugly
        c.save(); c.translate(84, bob - 16); c.rotate(Math.sin(t * 3.4) * 0.16);
        c.strokeStyle = '#d8b96a'; c.lineWidth = 4.4;
        c.beginPath(); c.arc(0, 6, 8, 0, 7); c.stroke();
        c.beginPath(); c.moveTo(0, 14); c.lineTo(0, 38); c.stroke();
        c.beginPath(); c.moveTo(0, 30); c.lineTo(10, 30); c.moveTo(0, 38); c.lineTo(9, 38); c.stroke();
        c.restore();
      }
      c.strokeStyle = '#e8a33d'; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-6, 22); c.lineTo(-6, 34); c.moveTo(14, 22); c.lineTo(14, 34); c.stroke();
      c.restore();
    }
    // pantry shelves
    c.save();
    grad(c, 404, 104, 380, 330, [[0, '#3c2c18'], [1, '#241708']]);
    c.strokeStyle = '#180e04'; c.lineWidth = 4; rr(c, 404, 104, 380, 330, 6); c.stroke();
    const jarCols = ['#b25a3a', '#7a9a4e', '#c9a45c', '#8a5a7a', '#4e7a9a', '#b23a3a'];
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const sy = 128 + sIdx * 104;
      grad(c, 418, sy, 352, 84, [[0, '#1c1206'], [1, '#120a03']]);
      const r = rng(61 + sIdx * 13);
      let jx = 432;
      while (jx < 740) {
        const jw = 26 + r() * 22, jh = 38 + r() * 34;
        c.fillStyle = jarCols[Math.floor(r() * jarCols.length)];
        rr(c, jx, sy + 80 - jh, jw, jh, 6); c.fill();
        c.fillStyle = 'rgba(255,246,220,0.75)'; rr(c, jx + 4, sy + 80 - jh + 12, jw - 8, 15, 3); c.fill();
        c.fillStyle = '#2c1d0e'; c.fillRect(jx + 2, sy + 80 - jh - 6, jw - 4, 8);
        jx += jw + 12 + r() * 16;
      }
      c.fillStyle = '#5d4023'; c.fillRect(414, sy + 80, 360, 10);
    }
    // fish tin (middle shelf, front and centre) + oil can (bottom shelf)
    if (!S.flags.fishTaken) {
      c.save(); c.translate(594, 292);
      glow(c, 0, 0, 62, 'rgba(150,210,255,0.7)', 0.35);
      c.fillStyle = '#9fb6c4'; c.beginPath(); c.ellipse(0, 10, 52, 17, 0, 0, 7); c.fill();
      c.fillStyle = '#c8d8e2'; c.beginPath(); c.ellipse(0, 4, 52, 16, 0, 0, 7); c.fill();
      c.fillStyle = '#5a7a94'; // one brave sardine
      c.beginPath(); c.ellipse(-4, 0, 34, 10, -0.1, 0, 7); c.fill();
      c.beginPath(); c.moveTo(28, 0); c.lineTo(46, -10); c.lineTo(46, 9); c.closePath(); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(-28, -3, 4, 0, 7); c.fill();
      c.fillStyle = '#14202e'; c.beginPath(); c.arc(-28, -3, 2, 0, 7); c.fill();
      c.restore();
    }
    if (!S.flags.oilCanTaken) {
      c.save(); c.translate(688, 398);
      c.fillStyle = '#7a4a26'; rr(c, -26, -34, 52, 62, 9); c.fill();
      c.fillStyle = '#96603a'; rr(c, -26, -34, 52, 18, 9); c.fill();
      c.strokeStyle = '#5a3418'; c.lineWidth = 6;
      c.beginPath(); c.moveTo(20, -26); c.quadraticCurveTo(48, -44, 54, -66); c.stroke();
      c.fillStyle = '#f3e8cf'; rr(c, -19, -8, 38, 24, 4); c.fill();
      c.fillStyle = '#7a3b2e'; c.font = '700 12px Georgia, serif'; c.textAlign = 'center';
      c.fillText('OIL', 0, 8);
      c.restore();
    }
    c.font = 'italic 14px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#d8e2d0';
    c.fillText('the pantry — keeper’s stores', 520, 462);
    c.restore();
    // stove with kettle
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(226, 590, 150, 15, 0, 0, 7); c.fill();
    grad(c, 108, 392, 236, 192, [[0, '#33363f'], [1, '#1c1e24']]);
    c.strokeStyle = '#101216'; c.lineWidth = 4; rr(c, 108, 392, 236, 192, 10); c.stroke();
    c.fillStyle = '#22242c'; rr(c, 96, 372, 260, 26, 8); c.fill();
    [160, 292].forEach(bx => {
      c.strokeStyle = '#454a56'; c.lineWidth = 5;
      c.beginPath(); c.arc(bx, 385, 30, 0, 7); c.stroke();
      c.beginPath(); c.arc(bx, 385, 17, 0, 7); c.stroke();
    });
    // kettle, steaming
    c.fillStyle = '#8a94a4'; c.beginPath();
    c.moveTo(258, 374); c.quadraticCurveTo(252, 322, 292, 318); c.quadraticCurveTo(332, 322, 326, 374); c.closePath(); c.fill();
    c.fillStyle = '#6e7888'; c.beginPath(); c.moveTo(258, 356); c.lineTo(230, 332); c.lineTo(244, 324); c.lineTo(264, 344); c.closePath(); c.fill();
    c.strokeStyle = '#454a56'; c.lineWidth = 6;
    c.beginPath(); c.arc(292, 320, 26, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
    c.strokeStyle = 'rgba(235,242,250,0.55)'; c.lineWidth = 3.4; c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.7 + i * 0.33) % 1;
      c.globalAlpha = 0.55 * (1 - ph);
      c.beginPath(); c.moveTo(234, 326 - ph * 44);
      c.quadraticCurveTo(224 + Math.sin(t * 3 + i) * 6, 306 - ph * 44, 238, 288 - ph * 48); c.stroke();
    }
    c.globalAlpha = 1;
    // oven door with ember glow
    grad(c, 140, 440, 172, 112, [[0, '#26282f'], [1, '#17191f']]);
    c.strokeStyle = '#454a56'; c.lineWidth = 3; rr(c, 140, 440, 172, 112, 8); c.stroke();
    glow(c, 226, 506, 84, 'rgba(255,130,50,0.9)', 0.4 + Math.sin(t * 4.6) * 0.06);
    c.fillStyle = '#ff9d2e'; rr(c, 168, 488, 116, 34, 14); c.fill();
    c.fillStyle = '#ffd98a'; rr(c, 182, 496, 88, 18, 9); c.fill();
    c.fillStyle = '#c8ccd6'; rr(c, 150, 428, 152, 9, 4); c.fill();
    c.restore();
    // hanging herbs + pans
    c.save();
    [120, 196, 272].forEach((hx, i) => {
      c.strokeStyle = 'rgba(220,200,160,0.6)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(hx, 60); c.lineTo(hx, 108); c.stroke();
      c.fillStyle = i % 2 ? '#4e7a4e' : '#5e8a52';
      for (let j = 0; j < 7; j++) {
        c.save(); c.translate(hx, 116 + j * 9); c.rotate((j - 3) * 0.34);
        c.beginPath(); c.ellipse(0, 12, 6, 15, 0, 0, 7); c.fill(); c.restore();
      }
    });
    c.strokeStyle = '#22242c'; c.lineWidth = 7;
    c.beginPath(); c.moveTo(340, 66); c.lineTo(340, 118); c.stroke();
    c.fillStyle = '#33363f'; c.beginPath(); c.arc(340, 150, 34, 0, 7); c.fill();
    c.fillStyle = '#454a56'; c.beginPath(); c.arc(340, 150, 25, 0, 7); c.fill();
    c.restore();
    // table + lantern + teapot + note
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(986, 590, 200, 15, 0, 0, 7); c.fill();
    grad(c, 806, 452, 364, 24, [[0, '#6b4a26'], [1, '#4a3018']]);
    c.fillStyle = '#3c2712'; c.fillRect(830, 476, 22, 108); c.fillRect(1124, 476, 22, 108);
    c.fillStyle = '#e8e2d4'; rr(c, 826, 440, 324, 16, 6); c.fill();
    c.fillStyle = '#b23a3a';
    for (let i = 0; i < 8; i++) c.fillRect(838 + i * 40, 440, 18, 16);
    if (!S.flags.lanternTaken) lantern(c, 908, 392, 1.05, false, t);
    // teapot + cups
    c.fillStyle = '#2e5a5e'; c.beginPath(); c.ellipse(1046, 424, 40, 27, 0, 0, 7); c.fill();
    c.beginPath(); c.moveTo(1010, 416); c.lineTo(984, 398); c.lineTo(996, 392); c.lineTo(1016, 406); c.closePath(); c.fill();
    c.strokeStyle = '#2e5a5e'; c.lineWidth = 6; c.beginPath(); c.arc(1084, 420, 15, -1.2, 1.2); c.stroke();
    c.fillStyle = '#f3e8cf'; c.beginPath(); c.arc(1046, 398, 9, 0, 7); c.fill();
    [972, 1116].forEach(cx => {
      c.fillStyle = '#f3e8cf'; rr(c, cx, 428, 30, 20, 5); c.fill();
      c.fillStyle = '#7a4a26'; c.beginPath(); c.ellipse(cx + 15, 431, 12, 4, 0, 0, 7); c.fill();
    });
    c.restore();
    // cellar hatch
    c.save();
    c.fillStyle = '#241708'; rr(c, 496, 540, 272, 56, 8); c.fill();
    grad(c, 504, 546, 256, 44, [[0, '#5d4023'], [1, '#3c2712']]);
    c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 2;
    for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(504 + i * 51, 546); c.lineTo(504 + i * 51, 590); c.stroke(); }
    c.strokeStyle = '#c8ccd6'; c.lineWidth = 5;
    c.beginPath(); c.arc(716, 568, 13, 0, 7); c.stroke();
    c.font = '600 14px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#e6d3a3';
    c.fillText('CELLAR ↓  (mind the dark)', 540, 532);
    c.restore();
    if (!S.flags.star_kitchen) brassStar(c, 363, 239, t);
    dust(c, t, 43, 24, true);
    vignette(c, 0.44);
  }

  function cellar(c, S, t) {
    wallStone(c, 71);
    floorWood(c, '#3a2c1c', '#1e140a', 72);
    // arch + hanging bulb (dead) / lantern light does the work
    c.save();
    c.strokeStyle = 'rgba(10,8,6,0.8)'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(640, 0); c.lineTo(640, 74); c.stroke();
    c.fillStyle = 'rgba(200,216,235,0.28)'; c.beginPath(); c.arc(640, 92, 19, 0, 7); c.fill();
    c.strokeStyle = 'rgba(200,216,235,0.5)'; c.lineWidth = 2; c.beginPath(); c.arc(640, 92, 19, 0, 7); c.stroke();
    c.font = 'italic 13px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(220,228,240,0.55)';
    c.fillText('the bulb gave up years ago', 640, 132);
    c.restore();
    // oil barrel with three valves
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.beginPath(); c.ellipse(300, 590, 150, 16, 0, 0, 7); c.fill();
    const bg2 = c.createLinearGradient(196, 0, 404, 0);
    bg2.addColorStop(0, '#4a3018'); bg2.addColorStop(0.5, '#7a5326'); bg2.addColorStop(1, '#3c2712');
    c.fillStyle = bg2;
    c.beginPath();
    c.moveTo(212, 300); c.quadraticCurveTo(192, 440, 212, 584);
    c.lineTo(388, 584); c.quadraticCurveTo(408, 440, 388, 300);
    c.quadraticCurveTo(300, 278, 212, 300); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(24,14,5,0.6)'; c.lineWidth = 2.4;
    for (let i = 1; i < 6; i++) { const x = 212 + i * 30; c.beginPath(); c.moveTo(x, 292); c.quadraticCurveTo(x - 8, 440, x, 584); c.stroke(); }
    [336, 452, 552].forEach(hy => {
      c.strokeStyle = '#2c2c34'; c.lineWidth = 11;
      c.beginPath(); c.moveTo(202, hy); c.quadraticCurveTo(300, hy + 16, 398, hy); c.stroke();
      c.strokeStyle = 'rgba(200,210,225,0.35)'; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(202, hy - 4); c.quadraticCurveTo(300, hy + 12, 398, hy - 4); c.stroke();
    });
    c.fillStyle = '#f3e8cf'; rr(c, 248, 380, 104, 56, 6); c.fill();
    c.fillStyle = '#7a3b2e'; c.font = '700 19px Georgia, serif'; c.textAlign = 'center';
    c.fillText('LAMP OIL', 300, 406);
    c.font = 'italic 12.5px Georgia, serif'; c.fillStyle = '#5a4126';
    c.fillText(S.flags.valvesSolved ? 'tap runs sweet & clear' : 'tap is bone dry…', 300, 426);
    // tap
    c.fillStyle = '#8a94a4'; rr(c, 388, 478, 44, 20, 6); c.fill();
    c.fillRect(418, 478, 14, 34);
    if (S.flags.valvesSolved) {
      c.strokeStyle = 'rgba(232,163,61,0.85)'; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(425, 514); c.lineTo(425, 556 + Math.sin(t * 9) * 3); c.stroke();
      c.fillStyle = '#e8a33d'; c.beginPath(); c.ellipse(425, 566, 17, 6, 0, 0, 7); c.fill();
    }
    // three coloured valves on the wall pipes
    const vcols = ['#2e8b8b', '#e8a33d', '#c0392b'];
    const vnames = ['sea', 'sun', 'rose'];
    vcols.forEach((col, i) => {
      const vx = 180 + i * 120, vy = 196;
      c.strokeStyle = '#454a56'; c.lineWidth = 13;
      c.beginPath(); c.moveTo(vx, 60); c.lineTo(vx, vy); c.quadraticCurveTo(vx, 252, 262 + i * 38, 288); c.stroke();
      c.strokeStyle = 'rgba(200,210,225,0.3)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(vx - 4, 60); c.lineTo(vx - 4, vy - 6); c.stroke();
      c.save(); c.translate(vx, vy);
      c.rotate(S.flags.valvesSolved ? t * 0.4 + i : i * 0.7);
      c.strokeStyle = col; c.lineWidth = 8; c.lineCap = 'round';
      for (let s2 = 0; s2 < 3; s2++) {
        const a = s2 * Math.PI * 2 / 3;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 30, Math.sin(a) * 30); c.stroke();
        c.fillStyle = col; c.beginPath(); c.arc(Math.cos(a) * 30, Math.sin(a) * 30, 7, 0, 7); c.fill();
      }
      c.fillStyle = '#22242c'; c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill();
      c.restore();
      c.font = 'italic 14px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#e8e2d4';
      c.fillText(vnames[i], vx, vy + 56);
    });
    // chalk note
    c.save(); c.translate(300, 118); c.rotate(-0.02);
    c.fillStyle = 'rgba(16,20,26,0.82)'; rr(c, -196, -34, 392, 62, 8); c.fill();
    c.strokeStyle = 'rgba(230,238,248,0.4)'; c.lineWidth = 2; rr(c, -196, -34, 392, 62, 8); c.stroke();
    c.font = 'italic 19px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#eef3fa';
    c.fillText('“First the sea, then the sun, then the rose.”', 0, -6);
    c.font = 'italic 13.5px Georgia, serif'; c.fillStyle = 'rgba(220,230,245,0.7)';
    c.fillText('— chalked by the keeper, for whoever comes next', 0, 17);
    c.restore();
    c.restore();
    // crates, bottles, rope, wick crate
    c.save();
    function crate(x, y, w, h, label) {
      grad(c, x, y, w, h, [[0, '#6b4a26'], [1, '#45300f']]);
      c.strokeStyle = '#2c1d0e'; c.lineWidth = 3.4; rr(c, x, y, w, h, 4); c.stroke();
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y + h); c.moveTo(x + w, y); c.lineTo(x, y + h);
      c.strokeStyle = 'rgba(44,29,14,0.55)'; c.lineWidth = 5; c.stroke();
      if (label) {
        c.fillStyle = '#f3e8cf'; rr(c, x + w / 2 - 52, y + h / 2 - 15, 104, 30, 4); c.fill();
        c.fillStyle = '#5a3418'; c.font = '700 14px Georgia, serif'; c.textAlign = 'center';
        c.fillText(label, x + w / 2, y + h / 2 + 5);
      }
    }
    crate(560, 452, 190, 132, 'WICKS');
    crate(586, 336, 150, 116, null);
    crate(790, 470, 170, 114, 'GLASS');
    crate(1020, 486, 180, 98, null);
    if (S.flags.wickCrateOpen && !S.flags.wickTaken) {
      glow(c, 655, 452, 80, 'rgba(255,220,160,0.8)', 0.4);
      c.strokeStyle = '#f3e8cf'; c.lineWidth = 7; c.lineCap = 'round';
      c.beginPath(); c.arc(655, 446, 24, 0.4, 5.6); c.stroke();
      c.beginPath(); c.arc(655, 446, 13, 2.2, 7.4); c.stroke();
    }
    // bottles shelf
    c.fillStyle = '#3c2712'; c.fillRect(806, 300, 330, 12);
    const r = rng(83);
    for (let i = 0; i < 9; i++) {
      const bx = 822 + i * 36, bh = 52 + r() * 36;
      c.fillStyle = ['#2e5a4e', '#5a3a5e', '#6e5326', '#33506e'][i % 4];
      rr(c, bx, 300 - bh, 24, bh, 7); c.fill();
      c.fillRect(bx + 7, 292 - bh, 10, 14);
      c.fillStyle = 'rgba(255,246,220,0.35)'; c.fillRect(bx + 4, 300 - bh + 8, 5, bh - 18);
    }
    // coiled rope + anchor
    c.strokeStyle = '#a8845a'; c.lineWidth = 9;
    [0, 1, 2].forEach(i => { c.beginPath(); c.ellipse(1108, 420 - i * 15, 62 - i * 11, 20 - i * 3, 0, 0, 7); c.stroke(); });
    c.strokeStyle = '#39424e'; c.lineWidth = 9; c.lineCap = 'round';
    c.beginPath(); c.moveTo(972, 150); c.lineTo(972, 252); c.stroke();
    c.beginPath(); c.moveTo(932, 186); c.lineTo(1012, 186); c.stroke();
    c.beginPath(); c.arc(972, 226, 46, 0.25 * Math.PI, 0.75 * Math.PI); c.stroke();
    c.beginPath(); c.arc(972, 138, 14, 0, 7); c.stroke();
    // mouse hole (someone lives here)
    c.fillStyle = '#0a0c10'; c.beginPath(); c.arc(1180, 584, 26, Math.PI, 0); c.fill();
    if (Math.sin(t * 0.6) > 0.72) {
      c.fillStyle = '#ffd98a';
      c.beginPath(); c.arc(1172, 574, 2.6, 0, 7); c.arc(1188, 574, 2.6, 0, 7); c.fill();
    }
    // puddle reflecting lantern
    c.fillStyle = 'rgba(120,170,220,0.16)';
    c.beginPath(); c.ellipse(880, 578, 130, 15, 0, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,190,90,0.28)';
    c.beginPath(); c.ellipse(880 + Math.sin(t * 2.2) * 8, 578, 44, 6, 0, 0, 7); c.fill();
    c.restore();
    if (!S.flags.star_cellar) brassStar(c, 1025, 143, t);
    dust(c, t, 73, 18, false);
    vignette(c, 0.62);
  }

  function lampRoom(c, S, t) {
    // glass dome: storm all around, sea below
    grad(c, 0, 0, W, FLOOR, [[0, '#0d1730'], [0.6, '#1a2c4c'], [1, '#24405e']]);
    c.save();
    c.fillStyle = '#e8eefc'; c.beginPath(); c.arc(1120, 96, 30, 0, 7); c.fill();
    glow(c, 1120, 96, 150, 'rgba(220,232,255,0.8)', 0.45);
    c.fillStyle = 'rgba(13,23,48,0.6)';
    c.beginPath(); c.ellipse(1080 + Math.sin(t * 0.06) * 20, 104, 110, 26, 0, 0, 7); c.fill();
    const r = rng(97);
    c.fillStyle = '#dfe9fb';
    for (let i = 0; i < 90; i++) {
      c.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(t * 0.8 + i * 1.3));
      c.beginPath(); c.arc(r() * W, r() * 300, 1.3 + r() * 1.4, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    // sea + ship + rocks
    grad(c, 0, 452, W, 148, [[0, '#16324a'], [1, '#0a1c2e']]);
    c.strokeStyle = 'rgba(190,220,255,0.45)'; c.lineWidth = 2.2;
    for (let i = 0; i < 6; i++) {
      const wy = 472 + i * 22, ph = t * (1.3 + i * 0.2) + i * 2;
      c.beginPath();
      for (let px = 0; px <= W; px += 18) c.lineTo(px, wy + Math.sin(ph + px * 0.03) * 3.6);
      c.stroke();
    }
    c.fillStyle = '#0a1424';
    [[90, 560, 150], [1060, 566, 180], [300, 584, 110]].forEach(rk => {
      c.beginPath(); c.moveTo(rk[0], FLOOR); c.lineTo(rk[0] + rk[2] * 0.4, rk[1]);
      c.lineTo(rk[0] + rk[2] * 0.72, rk[1] + 26); c.lineTo(rk[0] + rk[2], FLOOR); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(220,238,255,0.65)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(rk[0] + 8, FLOOR - 6); c.quadraticCurveTo(rk[0] + rk[2] / 2, FLOOR - 20 - Math.sin(t * 2.4) * 5, rk[0] + rk[2] - 8, FLOOR - 6); c.stroke();
    });
    const sx = S.flags.lampLit ? 330 : 250, sy = 486 + Math.sin(t * 0.9) * 4;
    c.fillStyle = '#0a1424';
    c.beginPath(); c.moveTo(sx - 74, sy); c.lineTo(sx + 80, sy); c.lineTo(sx + 56, sy + 24); c.lineTo(sx - 48, sy + 24); c.closePath(); c.fill();
    c.fillRect(sx - 5, sy - 70, 7, 70); c.fillRect(sx + 28, sy - 50, 6, 50);
    c.fillStyle = 'rgba(226,234,248,0.9)';
    c.beginPath(); c.moveTo(sx + 4, sy - 66); c.lineTo(sx + 4, sy - 8); c.lineTo(sx + 44, sy - 8); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(sx - 8, sy - 58); c.lineTo(sx - 8, sy - 8); c.lineTo(sx - 40, sy - 8); c.closePath(); c.fill();
    const blink = Math.sin(t * 2.4) > 0.55;
    glow(c, sx - 52, sy - 14, blink ? 44 : 16, 'rgba(255,90,80,0.9)', blink ? 0.85 : 0.4);
    c.fillStyle = '#ff6b5e'; c.beginPath(); c.arc(sx - 52, sy - 14, 5, 0, 7); c.fill();
    c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(sx + 30, sy - 20, 4, 0, 7); c.fill();
    if (S.flags.signalDone) { // her answering lamp, green for "understood"
      glow(c, sx + 30, sy - 34, 58, 'rgba(120,255,170,0.9)', 0.75);
      c.fillStyle = '#7dffb0'; c.beginPath(); c.arc(sx + 30, sy - 34, 5, 0, 7); c.fill();
    } else if (S.flags.lampLit && S.signalSeq && S.signalSeq.length) {
      glow(c, sx + 30, sy - 34, 40, 'rgba(255,233,168,0.9)', 0.6);
      c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(sx + 30, sy - 34, 4, 0, 7); c.fill();
    }
    // rain on the dome glass
    c.strokeStyle = 'rgba(200,222,255,0.35)'; c.lineWidth = 1.4;
    const r2 = rng(101);
    for (let i = 0; i < 60; i++) {
      const rx = r2() * W, ry = (r2() * 470 + t * (52 + r2() * 66)) % 470;
      c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx - 4, ry + 15 + r2() * 13); c.stroke();
    }
    c.restore();
    // iron dome ribs
    c.save();
    c.strokeStyle = 'rgba(24,28,38,0.92)'; c.lineWidth = 13;
    [-560, -300, 0, 300, 560].forEach(off => {
      c.beginPath(); c.moveTo(640 + off * 1.55, FLOOR);
      c.quadraticCurveTo(640 + off, 210, 640 + off * 0.24, -30); c.stroke();
    });
    c.lineWidth = 10;
    c.beginPath(); c.moveTo(0, 168); c.quadraticCurveTo(640, 96, W, 168); c.stroke();
    c.beginPath(); c.moveTo(0, 392); c.quadraticCurveTo(640, 330, W, 392); c.stroke();
    c.restore();
    floorWood(c, '#4a3822', '#281a0c', 103);
    // gallery rail
    c.save();
    c.fillStyle = '#22242c'; c.fillRect(0, 556, W, 9);
    for (let x = 24; x < W; x += 56) c.fillRect(x, 556, 7, 44);
    c.restore();
    // the great lens
    const lx = 640, ly = 296;
    if (S.flags.lampLit) {
      const sweep = Math.sin(t * 0.55);
      // the signal shutter, mid-flash, throws the beam harder and wider
      const flashing = S.signalFlashUntil && performance.now() < S.signalFlashUntil;
      c.save(); c.globalCompositeOperation = 'lighter';
      [-1, 1].forEach(sgn => {
        const bx = lx + sgn * (560 + sweep * sgn * 130), by = ly - 66 + sweep * 60 * sgn;
        const g = c.createLinearGradient(lx, ly, bx, by);
        g.addColorStop(0, 'rgba(255,214,130,' + (flashing ? 0.92 : 0.55) + ')'); g.addColorStop(1, 'rgba(255,214,130,0)');
        c.fillStyle = g;
        c.beginPath(); c.moveTo(lx, ly - 26); c.lineTo(bx, by - 92); c.lineTo(bx, by + 92); c.lineTo(lx, ly + 26);
        c.closePath(); c.fill();
      });
      c.restore();
      glow(c, lx, ly, flashing ? 460 : 340, 'rgba(255,196,92,0.95)', flashing ? 0.95 : 0.75);
    }
    c.save();
    // pedestal
    grad(c, lx - 118, 452, 236, 148, [[0, '#3a3e4a'], [1, '#1e2028']]);
    c.strokeStyle = '#101216'; c.lineWidth = 4; rr(c, lx - 118, 452, 236, 148, 10); c.stroke();
    c.fillStyle = '#c9a45c'; rr(c, lx - 132, 438, 264, 20, 7); c.fill();
    c.font = '600 14px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#e6d3a3';
    c.fillText('· EST. 1897 ·', lx, 492);
    // oil reservoir gauge
    c.fillStyle = '#14161e'; rr(c, lx - 86, 508, 70, 66, 8); c.fill();
    c.strokeStyle = '#c9a45c'; c.lineWidth = 2.4; rr(c, lx - 86, 508, 70, 66, 8); c.stroke();
    const oilLvl = S.flags.lampOiled ? 0.86 : 0.08;
    c.fillStyle = '#e8a33d'; rr(c, lx - 79, 508 + 59 * (1 - oilLvl), 56, 59 * oilLvl, 5); c.fill();
    c.font = 'italic 12px Georgia, serif'; c.fillStyle = '#e6d3a3'; c.fillText('oil', lx - 51, 590);
    // wick window
    c.fillStyle = '#14161e'; rr(c, lx + 16, 508, 70, 66, 8); c.fill();
    c.strokeStyle = '#c9a45c'; rr(c, lx + 16, 508, 70, 66, 8); c.stroke();
    if (S.flags.wickIn) {
      c.strokeStyle = '#f3e8cf'; c.lineWidth = 8; c.lineCap = 'round';
      c.beginPath(); c.moveTo(lx + 51, 566); c.quadraticCurveTo(lx + 44, 538, lx + 51, 520); c.stroke();
      if (S.flags.lampLit) {
        glow(c, lx + 51, 516, 52, 'rgba(255,196,92,0.95)', 0.8);
        c.fillStyle = '#fff3c4'; c.beginPath(); c.ellipse(lx + 51, 514, 7, 13, 0, 0, 7); c.fill();
      }
    } else {
      c.font = 'italic 12px Georgia, serif'; c.fillStyle = 'rgba(230,211,163,0.6)';
      c.fillText('no wick', lx + 51, 546);
    }
    // lens rings (Fresnel)
    const ringCols = ['rgba(150,210,235,0.5)', 'rgba(255,214,150,0.5)', 'rgba(190,170,240,0.5)'];
    for (let ring = 2; ring >= 0; ring--) {
      const rad = 168 - ring * 42;
      const pos = S.lens[ring];
      c.save(); c.translate(lx, ly);
      c.fillStyle = ringCols[ring];
      c.beginPath(); c.arc(0, 0, rad, 0, 7); c.arc(0, 0, rad - 34, 0, 7, true); c.fill();
      c.strokeStyle = 'rgba(240,248,255,0.55)'; c.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8 + pos * Math.PI / 4;
        c.beginPath();
        c.moveTo(Math.cos(a) * (rad - 34), Math.sin(a) * (rad - 34));
        c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); c.stroke();
      }
      // brass notch — must point straight up
      const na = -Math.PI / 2 + pos * Math.PI / 4;
      c.fillStyle = pos === 0 ? '#ffe9a8' : '#c9a45c';
      c.save(); c.translate(Math.cos(na) * (rad - 17), Math.sin(na) * (rad - 17)); c.rotate(na + Math.PI / 2);
      c.beginPath(); c.moveTo(0, -13); c.lineTo(10, 9); c.lineTo(-10, 9); c.closePath(); c.fill();
      c.restore();
      c.restore();
    }
    // centre flame / dark core
    if (S.flags.lampLit) {
      const fl = Math.sin(t * 9) * 3;
      c.fillStyle = '#fff6d8'; c.beginPath();
      c.moveTo(lx + fl, ly - 52); c.quadraticCurveTo(lx + 30, ly + 6, lx + 17, ly + 40);
      c.quadraticCurveTo(lx, ly + 52, lx - 17, ly + 40); c.quadraticCurveTo(lx - 30, ly + 6, lx + fl, ly - 52);
      c.fill();
      c.fillStyle = '#ff9d2e'; c.beginPath(); c.ellipse(lx, ly + 22, 15, 26, 0, 0, 7); c.fill();
    } else {
      c.fillStyle = 'rgba(16,20,34,0.88)'; c.beginPath(); c.arc(lx, ly, 42, 0, 7); c.fill();
      c.strokeStyle = 'rgba(200,216,235,0.4)'; c.lineWidth = 2.4;
      c.beginPath(); c.arc(lx, ly, 42, 0, 7); c.stroke();
      c.font = 'italic 14px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(220,232,248,0.75)';
      c.fillText(S.flags.lensClean ? 'dark…' : 'dark & sooty…', lx, ly + 5);
    }
    // top marker
    c.fillStyle = '#ffe9a8';
    c.beginPath(); c.moveTo(lx, ly - 196); c.lineTo(lx + 13, ly - 172); c.lineTo(lx - 13, ly - 172); c.closePath(); c.fill();
    c.font = 'italic 13.5px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#e6d3a3';
    c.fillText(S.flags.lensAligned ? 'lens aligned — the beam will fly true' : 'three brass notches, one true line', lx, ly - 206);
    c.restore();
    // crank socket
    c.save(); c.translate(902, 512);
    c.fillStyle = '#22242c'; c.beginPath(); c.arc(0, 0, 46, 0, 7); c.fill();
    c.strokeStyle = '#c9a45c'; c.lineWidth = 3.4; c.beginPath(); c.arc(0, 0, 46, 0, 7); c.stroke();
    if (S.flags.crankIn) {
      c.save(); c.rotate(S.crankTurns * 1.05 + (S.flags.crankCharged ? Math.sin(t * 2) * 0.04 : 0));
      c.strokeStyle = '#c8ccd6'; c.lineWidth = 10; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, 0); c.lineTo(52, 0); c.lineTo(52, 40); c.stroke();
      c.fillStyle = '#8a4a2a'; rr(c, 42, 36, 20, 34, 8); c.fill();
      c.restore();
      c.font = 'italic 13.5px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#e6d3a3';
      c.fillText(S.flags.crankCharged ? 'wound tight — ready' : 'turn… turn… turn…', 0, 76);
    } else {
      c.fillStyle = '#0e1016'; rr(c, -13, -13, 26, 26, 5); c.fill();
      c.strokeStyle = 'rgba(230,211,163,0.6)'; c.lineWidth = 2.4; rr(c, -13, -13, 26, 26, 5); c.stroke();
      c.font = 'italic 13.5px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#e6d3a3';
      c.fillText('an empty square socket', 0, 76);
    }
    c.restore();
    // keeper's stool, telescope, charts
    c.save();
    c.fillStyle = '#5d4023'; c.beginPath(); c.ellipse(252, 512, 54, 15, 0, 0, 7); c.fill();
    c.fillRect(216, 512, 12, 76); c.fillRect(276, 512, 12, 76);
    c.save(); c.translate(356, 428); c.rotate(-0.5);
    c.fillStyle = '#c9a45c'; rr(c, -16, -74, 32, 120, 12); c.fill();
    c.fillStyle = '#8a6c34'; rr(c, -19, -80, 38, 18, 8); c.fill();
    c.fillStyle = 'rgba(150,210,235,0.85)'; c.beginPath(); c.ellipse(0, -74, 13, 6, 0, 0, 7); c.fill();
    c.restore();
    c.strokeStyle = '#33363f'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(356, 462); c.lineTo(318, 584); c.moveTo(356, 462); c.lineTo(396, 584); c.stroke();
    c.fillStyle = '#e8dfc8'; rr(c, 96, 470, 96, 70, 4); c.fill();
    c.strokeStyle = 'rgba(90,65,38,0.7)'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(106, 522); c.quadraticCurveTo(140, 492, 182, 506); c.stroke();
    c.strokeStyle = 'rgba(46,90,94,0.8)';
    c.beginPath(); c.moveTo(106, 532); c.quadraticCurveTo(146, 514, 182, 524); c.stroke();
    c.fillStyle = '#b23a3a'; c.beginPath(); c.arc(162, 502, 4, 0, 7); c.fill();
    c.restore();
    // the signal shutter lever, waiting by the glass for the epilogue
    if (S.flags.lampLit && !S.flags.signalDone) {
      const flashing = S.signalFlashUntil && performance.now() < S.signalFlashUntil;
      c.save(); c.translate(1060, 392);
      glow(c, 0, -30, 120, 'rgba(255,214,130,0.9)', flashing ? 0.75 : 0.34 + Math.sin(t * 2.6) * 0.1);
      c.fillStyle = '#22242c'; rr(c, -34, 6, 68, 86, 10); c.fill();
      c.strokeStyle = '#c9a45c'; c.lineWidth = 3; rr(c, -34, 6, 68, 86, 10); c.stroke();
      c.fillStyle = '#14161e'; c.beginPath(); c.arc(0, 34, 17, 0, 7); c.fill();
      c.strokeStyle = '#c9a45c'; c.lineWidth = 2.4; c.beginPath(); c.arc(0, 34, 17, 0, 7); c.stroke();
      c.save(); c.translate(0, 34); c.rotate(flashing ? 0.62 : -0.5 + Math.sin(t * 1.8) * 0.05);
      c.strokeStyle = '#c8ccd6'; c.lineWidth = 9; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -88); c.stroke();
      c.fillStyle = '#b23a3a'; c.beginPath(); c.arc(0, -96, 14, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,240,210,0.5)'; c.beginPath(); c.arc(-4, -101, 4.6, 0, 7); c.fill();
      c.restore();
      c.font = '700 13px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#e6d3a3';
      c.fillText('S I G N A L', 0, 80);
      c.font = 'italic 12.5px Georgia, serif'; c.fillStyle = '#ffe9a8';
      c.fillText('· · —  answer her', 0, 118);
      c.restore();
    }
    if (!S.flags.star_lamp) brassStar(c, 1147, 453, t);
    dust(c, t, 107, 20, true);
    vignette(c, 0.36);
  }

  // The watch room: halfway up the tower, between the study stair and
  // the iron hatch to the lamp. Signal flags, a fog bell, a winch and
  // its counterweights — the keeper's working floor.
  function watchRoom(c, S, t) {
    wallStone(c, 131);
    floorWood(c, '#4c3a26', '#281a0c', 132);
    // curved tower wall shading: darker at the edges, lamplit centre
    grad(c, 0, 0, W, FLOOR, [[0, 'rgba(6,8,16,0.55)'], [0.22, 'rgba(6,8,16,0)'], [0.78, 'rgba(6,8,16,0)'], [1, 'rgba(6,8,16,0.55)']], false);
    rug(c, 380, 552, 300, 44, '#2e4666', '#c9a45c', false);

    function flagIcon(x, y, w, h, color, symbol) {
      c.save();
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y - h * 0.16, x + w, y + h * 0.08);
      c.lineTo(x + w, y + h * 0.92);
      c.quadraticCurveTo(x + w / 2, y + h * 1.08, x, y + h);
      c.closePath(); c.fill();
      c.strokeStyle = 'rgba(20,14,8,0.5)'; c.lineWidth = 1.6; c.stroke();
      c.strokeStyle = '#fdf3d8'; c.fillStyle = '#fdf3d8'; c.lineWidth = Math.max(2, w * 0.07); c.lineCap = 'round';
      const cx = x + w / 2, cy = y + h / 2;
      if (symbol === 'wave') {
        c.beginPath();
        for (let px = -w * 0.3; px <= w * 0.3; px += 3) {
          const py = cy + Math.sin(px * 0.22) * h * 0.13;
          if (px === -w * 0.3) c.moveTo(cx + px, py); else c.lineTo(cx + px, py);
        }
        c.stroke();
      } else if (symbol === 'moon') {
        c.beginPath(); c.arc(cx, cy, w * 0.24, Math.PI * 0.35, Math.PI * 1.65); c.stroke();
        c.beginPath(); c.arc(cx + w * 0.13, cy, w * 0.19, Math.PI * 1.5, Math.PI * 0.5, true); c.stroke();
      } else if (symbol === 'star') {
        c.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = i * Math.PI / 5 - Math.PI / 2, rad = i % 2 ? w * 0.11 : w * 0.26;
          c.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        }
        c.closePath(); c.fill();
      } else { // anchor
        c.beginPath(); c.arc(cx, cy - h * 0.22, w * 0.1, 0, 7); c.stroke();
        c.beginPath(); c.moveTo(cx, cy - h * 0.12); c.lineTo(cx, cy + h * 0.26); c.stroke();
        c.beginPath(); c.arc(cx, cy + h * 0.05, w * 0.26, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
      }
      c.restore();
    }

    // porthole: storm, reef, and the ship flying the home signal
    c.save();
    c.beginPath(); c.arc(210, 198, 96, 0, 7); c.clip();
    grad(c, 114, 102, 192, 192, [[0, '#101a33'], [0.6, '#1b2c4d'], [1, '#27405e']]);
    c.fillStyle = '#e8eefc'; c.beginPath(); c.arc(268, 140, 17, 0, 7); c.fill();
    glow(c, 268, 140, 74, 'rgba(220,232,255,0.8)', 0.5);
    grad(c, 114, 228, 192, 66, [[0, '#16324a'], [1, '#0b1e30']]);
    c.strokeStyle = 'rgba(190,220,255,0.5)'; c.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const wy = 240 + i * 13, ph = t * (1.5 + i * 0.3) + i * 2;
      c.beginPath();
      for (let px = 0; px <= 192; px += 14) c.lineTo(114 + px, wy + Math.sin(ph + px * 0.05) * 3);
      c.stroke();
    }
    const sx = 196, sy = 226 + Math.sin(t * 0.9) * 3;
    c.fillStyle = '#0a1424';
    c.beginPath(); c.moveTo(sx - 52, sy); c.lineTo(sx + 56, sy); c.lineTo(sx + 40, sy + 17); c.lineTo(sx - 36, sy + 17); c.closePath(); c.fill();
    c.fillRect(sx - 3, sy - 58, 5, 58);
    c.fillStyle = 'rgba(226,234,248,0.88)';
    c.beginPath(); c.moveTo(sx + 4, sy - 52); c.lineTo(sx + 4, sy - 8); c.lineTo(sx + 34, sy - 8); c.closePath(); c.fill();
    // her signal flags, snapping: wave, moon, star
    flagIcon(sx + 6, sy - 76, 26, 19, '#2e8b8b', 'wave');
    flagIcon(sx + 6, sy - 54, 26, 19, '#e8a33d', 'moon');
    flagIcon(sx + 6, sy - 32, 26, 19, '#7d5ba6', 'star');
    const blink = Math.sin(t * 2.4) > 0.55;
    glow(c, sx - 40, sy - 8, blink ? 30 : 12, 'rgba(255,90,80,0.9)', blink ? 0.8 : 0.35);
    c.fillStyle = '#ff6b5e'; c.beginPath(); c.arc(sx - 40, sy - 8, 3.6, 0, 7); c.fill();
    c.strokeStyle = 'rgba(200,222,255,0.4)'; c.lineWidth = 1.4;
    const rr2 = rng(137);
    for (let i = 0; i < 30; i++) {
      const rx = 120 + rr2() * 180, ry = 106 + ((rr2() * 180 + t * (48 + rr2() * 56)) % 180);
      c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx - 3, ry + 12 + rr2() * 10); c.stroke();
    }
    c.restore();
    c.strokeStyle = '#8a6c34'; c.lineWidth = 13;
    c.beginPath(); c.arc(210, 198, 100, 0, 7); c.stroke();
    c.strokeStyle = '#c9a45c'; c.lineWidth = 3;
    c.beginPath(); c.arc(210, 198, 93, 0, 7); c.stroke();
    c.fillStyle = '#d8b96a';
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5;
      c.beginPath(); c.arc(210 + Math.cos(a) * 100, 198 + Math.sin(a) * 100, 4.4, 0, 7); c.fill();
    }
    c.font = 'italic 13.5px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#cbb27a';
    c.fillText('the ship, signalling home', 210, 322);

    // keeper's coat & sou'wester on pegs
    c.save();
    c.fillStyle = '#3c2712'; rr(c, 118, 348, 176, 16, 6); c.fill();
    [146, 206, 266].forEach(px => { c.fillStyle = '#c9a45c'; c.beginPath(); c.arc(px, 356, 6, 0, 7); c.fill(); });
    const sway = Math.sin(t * 0.9) * 2;
    c.fillStyle = '#c9862a'; // oilskin coat
    c.beginPath();
    c.moveTo(176 + sway, 362); c.quadraticCurveTo(140, 392, 146, 520);
    c.quadraticCurveTo(176, 538, 210, 520); c.quadraticCurveTo(216, 392, 192 + sway, 362);
    c.closePath(); c.fill();
    c.fillStyle = 'rgba(90,52,10,0.55)'; c.fillRect(172 + sway, 380, 5, 138);
    c.fillStyle = '#a86e20'; rr(c, 150, 468, 26, 30, 5); c.fill(); rr(c, 186, 468, 26, 30, 5); c.fill();
    c.fillStyle = '#8a5a16'; // sou'wester
    c.beginPath(); c.ellipse(258, 392, 40, 13, -0.14, 0, 7); c.fill();
    c.beginPath(); c.ellipse(258, 380, 24, 17, -0.1, Math.PI, 0); c.fill();
    c.strokeStyle = '#b23a3a'; c.lineWidth = 9; c.lineCap = 'round'; // spare scarf
    c.beginPath(); c.moveTo(128, 366); c.quadraticCurveTo(120, 420, 130, 470 + Math.sin(t * 1.7) * 4); c.stroke();
    c.restore();

    // signal-flag locker
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.45)'; rr(c, 360, 168, 238, 292, 8); c.fill();
    grad(c, 352, 158, 238, 292, [[0, '#4a3018'], [1, '#2e1c0c']]);
    c.strokeStyle = '#1e1206'; c.lineWidth = 4; rr(c, 352, 158, 238, 292, 6); c.stroke();
    grad(c, 368, 196, 206, 196, [[0, '#1c1206'], [1, '#100a03']]);
    const flagDefs = [
      ['wave', '#2e8b8b'], ['moon', '#e8a33d'], ['star', '#7d5ba6'], ['anchor', '#c0392b']
    ];
    flagDefs.forEach((fd, i) => {
      const fx = 382 + i * 50;
      c.strokeStyle = 'rgba(220,200,160,0.65)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(fx + 20, 200); c.lineTo(fx + 20, 214); c.stroke();
      flagIcon(fx, 214 + Math.sin(t * 1.8 + i * 1.4) * 2, 42, 58, fd[1], fd[0]);
      c.font = 'italic 12.5px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#e6d3a3';
      c.fillText(fd[0], fx + 21, 296);
    });
    // folded flags shelf + the winch handle, until taken
    c.fillStyle = '#5d4023'; c.fillRect(368, 312, 206, 9);
    flagDefs.forEach((fd, i) => {
      c.fillStyle = fd[1]; rr(c, 380 + i * 34, 330, 30, 20, 4); c.fill();
      c.fillStyle = 'rgba(255,246,220,0.35)'; c.fillRect(380 + i * 34, 336, 30, 3);
    });
    if (S.flags.signalOpen && !S.flags.winchTaken) {
      glow(c, 528, 348, 62, 'rgba(255,214,130,0.9)', 0.55);
      c.strokeStyle = '#c8ccd6'; c.lineWidth = 8; c.lineCap = 'round';
      c.beginPath(); c.moveTo(506, 372); c.lineTo(506, 334); c.lineTo(544, 334); c.lineTo(544, 356); c.stroke();
      c.fillStyle = '#8a4a2a'; rr(c, 535, 352, 18, 28, 7); c.fill();
    }
    if (S.flags.signalOpen) { // door swung wide
      c.fillStyle = 'rgba(70,48,24,0.92)';
      c.beginPath(); c.moveTo(352, 196); c.lineTo(306, 224); c.lineTo(306, 404); c.lineTo(352, 392); c.closePath(); c.fill();
      c.strokeStyle = '#c9a45c'; c.lineWidth = 2.4; c.stroke();
    } else {
      c.fillStyle = 'rgba(170,205,235,0.13)'; rr(c, 368, 196, 206, 196, 5); c.fill();
      c.strokeStyle = 'rgba(220,238,255,0.28)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(396, 384); c.lineTo(492, 204); c.stroke();
      c.fillStyle = '#22242e'; rr(c, 452, 400, 38, 32, 6); c.fill();
      c.strokeStyle = '#9aa4b8'; c.lineWidth = 5;
      c.beginPath(); c.arc(471, 400, 12, Math.PI, 0); c.stroke();
      c.fillStyle = '#d8b96a'; c.beginPath(); c.arc(471, 414, 4.6, 0, 7); c.fill();
    }
    c.font = '600 15px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#f3dfae';
    c.fillText('SIGNAL FLAGS', 471, 184);
    c.font = 'italic 12.5px Georgia, serif'; c.fillStyle = '#cbb27a';
    c.fillText(S.flags.signalOpen ? 'the home signal opened it' : 'locked by a signal latch', 471, 470);
    c.restore();

    // harbour signal chart — the clue, in pictures
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.4)'; rr(c, 636, 112, 232, 178, 8); c.fill();
    grad(c, 628, 104, 232, 178, [[0, '#e8dfc8'], [1, '#d8c8a4']]);
    c.strokeStyle = '#8a6c34'; c.lineWidth = 4; rr(c, 628, 104, 232, 178, 6); c.stroke();
    c.font = '700 15px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#5a3418';
    c.fillText('THE HOME SIGNAL', 744, 132);
    flagIcon(654, 148, 52, 44, '#2e8b8b', 'wave');
    flagIcon(718, 148, 52, 44, '#e8a33d', 'moon');
    flagIcon(782, 148, 52, 44, '#7d5ba6', 'star');
    c.font = '700 19px Georgia, serif'; c.fillStyle = '#7a3b2e';
    c.fillText('→', 712, 178); c.fillText('→', 776, 178);
    c.font = 'italic 13.5px Georgia, serif'; c.fillStyle = '#5a4126';
    c.fillText('wave · moon · star — raise them in order', 744, 220);
    flagIcon(684, 234, 30, 25, '#c0392b', 'anchor');
    c.font = 'italic 12.5px Georgia, serif'; c.textAlign = 'left';
    c.fillText('anchor means stay away', 722, 252);
    c.textAlign = 'center';
    c.restore();

    // fog bell on its beam
    c.save();
    c.fillStyle = '#3c2712'; c.fillRect(646, 318, 182, 16);
    const swing = Math.sin(t * 1.1) * 0.045;
    c.translate(737, 334); c.rotate(swing);
    c.strokeStyle = '#a8845a'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 26); c.stroke();
    const bellG = c.createLinearGradient(-44, 0, 44, 0);
    bellG.addColorStop(0, '#8a6c34'); bellG.addColorStop(0.45, '#e8c87a'); bellG.addColorStop(1, '#7a5c28');
    c.fillStyle = bellG;
    c.beginPath();
    c.moveTo(-14, 26); c.quadraticCurveTo(-40, 58, -46, 104);
    c.lineTo(46, 104); c.quadraticCurveTo(40, 58, 14, 26);
    c.closePath(); c.fill();
    c.fillStyle = '#6e5326'; rr(c, -50, 100, 100, 13, 6); c.fill();
    c.fillStyle = '#4a3a1a'; c.beginPath(); c.arc(0, 122, 9, 0, 7); c.fill();
    c.strokeStyle = '#a8845a'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(38, 60); c.quadraticCurveTo(58, 110, 52, 158); c.stroke();
    c.restore();
    c.font = 'italic 13px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#cbb27a';
    c.fillText('the fog bell', 737, 502);

    // wall lantern, keeping the watch room kind
    lantern(c, 614, 356, 0.72, true, t);
    glow(c, 614, 356, 210, 'rgba(255,176,66,0.7)', 0.3);

    // iron hatch to the lamp room + brass plaque
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.5)'; rr(c, 1014, 148, 190, 360, 12); c.fill();
    if (S.flags.hatchOpen) {
      grad(c, 1006, 140, 190, 360, [[0, '#2c4a6e'], [1, '#16263f']]);
      glow(c, 1101, 260, 190, 'rgba(255,214,130,0.85)', 0.5);
      c.fillStyle = '#f3e8cf'; // stair treads rising into the light
      for (let i = 0; i < 5; i++) c.fillRect(1024 + i * 8, 452 - i * 52, 150 - i * 14, 13);
      c.font = '600 15px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#fdf3d8';
      c.fillText('↑ TO THE LAMP', 1101, 182);
      // the swung-open iron door, edge-on at the side
      c.fillStyle = '#33363f';
      c.beginPath(); c.moveTo(1006, 140); c.lineTo(962, 176); c.lineTo(962, 472); c.lineTo(1006, 500); c.closePath(); c.fill();
      c.strokeStyle = '#c9a45c'; c.lineWidth = 2.4; c.stroke();
    } else {
      grad(c, 1006, 140, 190, 360, [[0, '#3a3e4a'], [1, '#1e2028']]);
      c.strokeStyle = '#101216'; c.lineWidth = 4; rr(c, 1006, 140, 190, 360, 12); c.stroke();
      c.strokeStyle = 'rgba(200,210,225,0.22)'; c.lineWidth = 2.4;
      rr(c, 1024, 158, 154, 150, 10); c.stroke();
      rr(c, 1024, 330, 154, 150, 10); c.stroke();
      c.fillStyle = '#c8ccd6';
      [[1022, 156], [1180, 156], [1022, 484], [1180, 484], [1022, 320], [1180, 320]].forEach(p => {
        c.beginPath(); c.arc(p[0], p[1], 5, 0, 7); c.fill();
      });
      // hatch wheel
      c.save(); c.translate(1101, 318);
      c.strokeStyle = '#c9a45c'; c.lineWidth = 8;
      c.beginPath(); c.arc(0, 0, 42, 0, 7); c.stroke();
      c.lineWidth = 6; c.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + 0.4;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 42, Math.sin(a) * 42); c.stroke();
      }
      c.fillStyle = '#22242c'; c.beginPath(); c.arc(0, 0, 12, 0, 7); c.fill();
      c.restore();
      c.font = '600 15px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#e6d3a3';
      c.fillText('LAMP ROOM ↑', 1101, 190);
    }
    // brass plaque: the exact load
    c.fillStyle = '#8a6c34'; rr(c, 1028, 516, 146, 40, 7); c.fill();
    c.fillStyle = '#2c1d0e'; c.font = '700 14.5px Georgia, serif'; c.textAlign = 'center';
    c.fillText('COUNTERWEIGHT', 1101, 534);
    c.font = 'italic 13px Georgia, serif';
    c.fillText('eight stone, exactly', 1101, 550);
    c.restore();

    // pulley, chain and counterweight basket (sinks as it loads)
    const total = (S.weights || []).reduce((a, b) => a + b, 0);
    const basketY = S.flags.hatchOpen ? 428 : 268 + total * 13;
    c.save();
    c.strokeStyle = '#454a56'; c.lineWidth = 9;
    c.beginPath(); c.moveTo(904, 470); c.lineTo(958, 96); c.lineTo(1101, 140); c.stroke();
    c.fillStyle = '#22242c'; c.beginPath(); c.arc(958, 96, 21, 0, 7); c.fill();
    c.strokeStyle = '#c9a45c'; c.lineWidth = 3.4; c.beginPath(); c.arc(958, 96, 21, 0, 7); c.stroke();
    c.strokeStyle = 'rgba(200,210,225,0.75)'; c.lineWidth = 3.4;
    c.setLineDash([7, 5]);
    c.beginPath(); c.moveTo(958, 117); c.lineTo(958, basketY); c.stroke();
    c.setLineDash([]);
    // basket
    c.strokeStyle = '#6e5326'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(958, basketY); c.lineTo(920, basketY + 30); c.moveTo(958, basketY); c.lineTo(996, basketY + 30); c.stroke();
    grad(c, 916, basketY + 30, 84, 44, [[0, '#5d4023'], [1, '#3c2712']]);
    c.strokeStyle = '#241608'; c.lineWidth = 3; rr(c, 916, basketY + 30, 84, 44, 5); c.stroke();
    c.strokeStyle = 'rgba(20,12,4,0.55)'; c.lineWidth = 2.4;
    [937, 958, 979].forEach(bx => { c.beginPath(); c.moveTo(bx, basketY + 32); c.lineTo(bx, basketY + 72); c.stroke(); });
    c.strokeStyle = 'rgba(255,220,170,0.25)';
    c.beginPath(); c.moveTo(918, basketY + 44); c.lineTo(998, basketY + 44); c.stroke();
    (S.weights || []).forEach((wgt, i) => {
      const wx = 928 + i * 24;
      c.fillStyle = '#39424e'; rr(c, wx, basketY + 8, 22, 26, 6); c.fill();
      c.fillStyle = '#e6d3a3'; c.font = '700 13px Georgia, serif'; c.textAlign = 'center';
      c.fillText(String(wgt), wx + 11, basketY + 26);
    });
    c.font = 'italic 12.5px Georgia, serif'; c.fillStyle = '#cbb27a';
    c.fillText(total + ' / 8 stone', 958, basketY + 92);
    c.restore();

    // winch with drum; handle appears once seated
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.ellipse(904, 572, 86, 13, 0, 0, 7); c.fill();
    grad(c, 848, 470, 112, 96, [[0, '#3a3e4a'], [1, '#1e2028']]);
    c.strokeStyle = '#101216'; c.lineWidth = 4; rr(c, 848, 470, 112, 96, 9); c.stroke();
    c.fillStyle = '#6e5326'; c.beginPath(); c.arc(904, 506, 34, 0, 7); c.fill();
    c.strokeStyle = 'rgba(200,210,225,0.8)'; c.lineWidth = 3.4;
    [26, 19, 12].forEach(rad => { c.beginPath(); c.arc(904, 506, rad, 0, 7); c.stroke(); });
    c.fillStyle = '#22242c'; c.beginPath(); c.arc(904, 506, 9, 0, 7); c.fill();
    if (S.flags.winchIn) {
      c.save(); c.translate(904, 506);
      c.rotate(S.flags.hatchOpen ? 2.4 : 0.7);
      c.strokeStyle = '#c8ccd6'; c.lineWidth = 9; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, 0); c.lineTo(48, 0); c.lineTo(48, 34); c.stroke();
      c.fillStyle = '#8a4a2a'; rr(c, 39, 30, 18, 30, 7); c.fill();
      c.restore();
    } else {
      c.fillStyle = '#0e1016'; rr(c, 892, 494, 24, 24, 5); c.fill();
      c.strokeStyle = 'rgba(230,211,163,0.6)'; c.lineWidth = 2.4; rr(c, 892, 494, 24, 24, 5); c.stroke();
    }
    c.font = 'italic 13px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#e6d3a3';
    c.fillText(S.flags.hatchOpen ? 'the winch, triumphant' : (S.flags.winchIn ? 'the winch — load & pull' : 'the winch (no handle)'), 904, 588);
    c.restore();

    // iron counterweights on the floorboards (absent while in the basket)
    c.save();
    [2, 3, 4, 5].forEach((wgt, i) => {
      const wx = 618 + i * 58, inBasket = (S.weights || []).indexOf(wgt) >= 0;
      if (inBasket) {
        c.strokeStyle = 'rgba(230,211,163,0.3)'; c.lineWidth = 2; c.setLineDash([5, 5]);
        rr(c, wx, 530, 48, 48, 9); c.stroke(); c.setLineDash([]);
        return;
      }
      c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(wx + 24, 582, 28, 7, 0, 0, 7); c.fill();
      grad(c, wx, 530, 48, 48, [[0, '#4a5462'], [1, '#262c36']]);
      c.strokeStyle = '#14181f'; c.lineWidth = 3; rr(c, wx, 530, 48, 48, 9); c.stroke();
      c.strokeStyle = '#39424e'; c.lineWidth = 6;
      c.beginPath(); c.arc(wx + 24, 530, 12, Math.PI, 0); c.stroke();
      c.fillStyle = '#e6d3a3'; c.font = '700 21px Georgia, serif'; c.textAlign = 'center';
      c.fillText(String(wgt), wx + 24, 564);
    });
    c.restore();

    if (!S.flags.star_watch) brassStar(c, 621, 493, t);
    dust(c, t, 139, 22, true);
    vignette(c, 0.5);
  }

  // Title panorama: the whole night in one frame — lighthouse on the
  // rocks, its beam sweeping a storm sea, the mail ship feeling for the
  // harbour, rain slanting through it all. This is the first thing a
  // player (or a reviewer) sees, so it earns the paint.
  function drawTitleBackdrop(c, S, t) {
    grad(c, 0, 0, W, H, [[0, '#0a1128'], [0.45, '#16264a'], [0.72, '#1d3557'], [1, '#0b1e30']]);
    // moon + drifting cloud banks
    glow(c, 1085, 105, 150, 'rgba(220,232,255,0.85)', 0.55);
    c.fillStyle = '#eef3fd'; c.beginPath(); c.arc(1085, 105, 34, 0, 7); c.fill();
    c.fillStyle = 'rgba(180,198,228,0.5)';
    c.beginPath(); c.arc(1072, 94, 7, 0, 7); c.arc(1098, 118, 5, 0, 7); c.fill();
    c.fillStyle = 'rgba(13,22,44,0.72)';
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 330 + t * (9 + i * 3)) % (W + 360)) - 180;
      c.beginPath(); c.ellipse(cx, 62 + i * 34, 150 - i * 12, 22 + i * 3, 0, 0, 7); c.fill();
    }
    // distant harbour lights, far right shore
    for (let i = 0; i < 9; i++) {
      const hx = 980 + i * 34, hy = 492 + (i % 3) * 9;
      glow(c, hx, hy, 26, 'rgba(255,196,92,0.9)', 0.35 + 0.2 * Math.sin(t * 2 + i * 1.7));
      c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(hx, hy, 2.6, 0, 7); c.fill();
    }
    // sea
    grad(c, 0, 500, W, H - 500, [[0, '#173a57'], [1, '#081a2c']]);
    c.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const wy = 516 + i * 23, ph = t * (1.3 + i * 0.21) + i * 2.3;
      c.strokeStyle = 'rgba(190,220,255,' + (0.34 - i * 0.022) + ')'; c.lineWidth = 2.4;
      c.beginPath();
      for (let px = 0; px <= W; px += 18) c.lineTo(px, wy + Math.sin(ph + px * 0.038) * 4.2);
      c.stroke();
    }
    // moon path glittering on the water
    const mr = rng(913);
    for (let i = 0; i < 42; i++) {
      const gx = 1010 + mr() * 170, gy = 512 + mr() * 190;
      c.globalAlpha = 0.18 + 0.4 * Math.abs(Math.sin(t * 2.6 + i * 1.9));
      c.fillStyle = '#dfe9fb'; c.fillRect(gx, gy, 9 + mr() * 22, 2);
    }
    c.globalAlpha = 1;
    // the mail ship, red light blinking, riding the swell right of centre
    const sx = 1015, sy = 478 + Math.sin(t * 0.85) * 5;
    c.save(); c.translate(sx, sy); c.rotate(Math.sin(t * 0.85 + 0.6) * 0.028);
    c.fillStyle = '#081120';
    c.beginPath(); c.moveTo(-78, 0); c.lineTo(86, 0); c.lineTo(58, 26); c.lineTo(-52, 26); c.closePath(); c.fill();
    c.fillRect(-6, -76, 7, 76); c.fillRect(30, -54, 6, 54); c.fillRect(-42, -20, 34, 20);
    c.beginPath(); c.moveTo(3, -72); c.lineTo(3, -8); c.lineTo(46, -8); c.closePath();
    c.fillStyle = 'rgba(226,234,248,0.88)'; c.fill();
    c.beginPath(); c.moveTo(-4, -66); c.lineTo(-4, -10); c.lineTo(-36, -10); c.closePath();
    c.fillStyle = 'rgba(190,205,232,0.7)'; c.fill();
    const blink = Math.sin(t * 2.4) > 0.45;
    glow(c, -56, -14, blink ? 44 : 16, 'rgba(255,90,80,0.95)', blink ? 0.85 : 0.35);
    c.fillStyle = '#ff6b5e'; c.beginPath(); c.arc(-56, -14, 4.6, 0, 7); c.fill();
    glow(c, 34, -20, 30, 'rgba(255,214,130,0.9)', 0.6);
    c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(34, -20, 3.6, 0, 7); c.fill();
    c.restore();
    // rocks the lighthouse stands on
    c.fillStyle = '#141c2c';
    c.beginPath();
    c.moveTo(0, H); c.lineTo(0, 586); c.lineTo(90, 548); c.lineTo(180, 566);
    c.lineTo(268, 540); c.lineTo(352, 584); c.lineTo(430, H); c.closePath(); c.fill();
    c.fillStyle = 'rgba(190,220,255,0.16)';
    c.beginPath(); c.moveTo(90, 548); c.lineTo(180, 566); c.lineTo(150, 578); c.lineTo(66, 562); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(220,238,255,0.55)'; c.lineWidth = 2.6;
    for (let i = 0; i < 4; i++) {
      const wy = 592 + i * 26;
      c.beginPath();
      for (let px = 300; px <= 520; px += 16) c.lineTo(px, wy + Math.sin(t * 2 + px * 0.05 + i) * 3.6);
      c.stroke();
    }
    // the tower: red-and-white bands, gallery, lamp room, keeper's cottage
    const tx = 168;
    c.save();
    c.beginPath();
    c.moveTo(tx - 52, 560); c.lineTo(tx - 34, 252); c.lineTo(tx + 34, 252); c.lineTo(tx + 52, 560);
    c.closePath(); c.clip();
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i % 2 ? '#a8322e' : '#e9e2d2';
      c.fillRect(tx - 56, 252 + i * 52, 112, 52);
    }
    grad(c, tx - 56, 252, 112, 308, [[0, 'rgba(255,240,210,0.20)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(4,8,18,0.55)']], false);
    c.restore();
    c.fillStyle = '#232a3a'; rr(c, tx - 46, 232, 92, 14, 5); c.fill();
    for (let i = 0; i < 7; i++) c.fillRect(tx - 42 + i * 14, 214, 3.4, 20);
    // lamp room: tonight it burns only in Miso's intentions — a faint
    // hopeful glow that swells as the beam sweeps past the viewer
    const sweep = Math.sin(t * 0.42);
    glow(c, tx, 192, 120, 'rgba(255,196,92,0.95)', 0.34 + 0.3 * Math.max(0, sweep));
    c.fillStyle = 'rgba(255,214,130,0.92)'; rr(c, tx - 24, 168, 48, 46, 6); c.fill();
    c.strokeStyle = '#232a3a'; c.lineWidth = 4; rr(c, tx - 24, 168, 48, 46, 6); c.stroke();
    c.beginPath(); c.moveTo(tx, 168); c.lineTo(tx, 214); c.stroke();
    c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(tx, 191, 9 + Math.sin(t * 7) * 1.4, 0, 7); c.fill();
    c.fillStyle = '#1a2233';
    c.beginPath(); c.moveTo(tx - 34, 168); c.lineTo(tx, 132); c.lineTo(tx + 34, 168); c.closePath(); c.fill();
    // sweeping beam, two cones, additive over the storm
    const ang = -0.18 + sweep * 0.5;
    c.save(); c.globalCompositeOperation = 'lighter';
    [ang, ang + Math.PI].forEach(a => {
      const bx = tx + Math.cos(a) * 980, by = 191 + Math.sin(a) * 980;
      const bg = c.createLinearGradient(tx, 191, bx, by);
      bg.addColorStop(0, 'rgba(255,224,150,0.34)'); bg.addColorStop(1, 'rgba(255,224,150,0)');
      c.fillStyle = bg;
      c.beginPath();
      c.moveTo(tx, 191);
      c.lineTo(bx + Math.cos(a + Math.PI / 2) * 120, by + Math.sin(a + Math.PI / 2) * 120);
      c.lineTo(bx - Math.cos(a + Math.PI / 2) * 120, by - Math.sin(a + Math.PI / 2) * 120);
      c.closePath(); c.fill();
    });
    c.restore();
    // keeper's cottage at the tower foot, one window lit
    c.fillStyle = '#1c2639'; rr(c, tx + 58, 492, 118, 72, 5); c.fill();
    c.fillStyle = '#121a2a';
    c.beginPath(); c.moveTo(tx + 48, 494); c.lineTo(tx + 117, 452); c.lineTo(tx + 186, 494); c.closePath(); c.fill();
    glow(c, tx + 92, 524, 54, 'rgba(255,196,92,0.9)', 0.55);
    c.fillStyle = '#ffd98a'; rr(c, tx + 80, 510, 24, 28, 3); c.fill();
    c.strokeStyle = '#121a2a'; c.lineWidth = 3; rr(c, tx + 80, 510, 24, 28, 3); c.stroke();
    c.beginPath(); c.moveTo(tx + 92, 510); c.lineTo(tx + 92, 538); c.stroke();
    // slanting rain over everything
    c.strokeStyle = 'rgba(200,222,255,0.34)'; c.lineWidth = 1.5;
    const rrng = rng(4711);
    c.beginPath();
    for (let i = 0; i < 130; i++) {
      const rx = rrng() * (W + 160) - 80, ry = (rrng() * H + t * (210 + rrng() * 160)) % H;
      c.moveTo(rx, ry); c.lineTo(rx - 7, ry + 19);
    }
    c.stroke();
    vignette(c, 0.42);
  }

  function drawScene(c, S, t) {
    if (S.room === 'study') study(c, S, t);
    else if (S.room === 'kitchen') kitchen(c, S, t);
    else if (S.room === 'cellar') cellar(c, S, t);
    else if (S.room === 'watch') watchRoom(c, S, t);
    else lampRoom(c, S, t);
    stormOverlay(c, S, t);
  }

  window.LS = window.LS || {};
  window.LS.art = { drawScene, drawTitleBackdrop, drawCat, lantern, brassStar, rr, glow, grad, W, H, FLOOR };
})();
