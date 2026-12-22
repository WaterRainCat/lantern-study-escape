// main.js — canvas shell: title / play / victory screens, top bar, dialog,
// inventory tray, puzzle modals, mouse + keyboard input, screenshot poses.
// All rules live in game.js; all room painting lives in art.js.
(function () {
  'use strict';
  const cv = document.getElementById('game');
  const c = cv.getContext('2d');
  const G = window.LS.game, ART = window.LS.art, AU = window.LS.audio;
  const W = 1280, H = 720;
  let mouse = { x: -99, y: -99 }, hoverId = null, buttons = [], lastHoverSnd = 0, lastFrameAt = 0;
  const t0 = performance.now();
  // Accessibility settings live outside the save (they are the player's,
  // not Miso's night) and survive restarts. Reduced motion also honours
  // the OS preference the first time.
  const SETTINGS_KEY = 'miso-lighthouse-settings-v1';
  const settings = { bigText: false, contrast: false, reducedMotion: false };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) Object.assign(settings, JSON.parse(raw));
    else if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) settings.reducedMotion = true;
  } catch (e) { /* private mode: defaults are fine */ }
  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
  }
  function fs(base) { return settings.bigText ? Math.round(base * 1.24 * 10) / 10 : base; }

  function rr(x, y, w, h, r) { ART.rr(c, x, y, w, h, r); }
  function text(str, x, y, font, color, align) {
    c.font = font; c.fillStyle = color; c.textAlign = align || 'left'; c.textBaseline = 'alphabetic';
    c.fillText(str, x, y);
  }
  // (Not wrapLines — the journal's helper of that name returns a count.)
  function wrappedLines(str, maxW, font) {
    c.font = font;
    const words = String(str).split(/\s+/), lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (c.measureText(test).width > maxW && line) { lines.push(line); line = w; }
      else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }
  function wrap(str, x, y, maxW, lineH, font, color, align) {
    c.font = font; c.fillStyle = color; c.textAlign = align || 'left';
    let yy = y;
    const lines = wrappedLines(str, maxW, font);
    for (const line of lines) { c.fillText(line, x, yy); yy += lineH; }
    return lines.length ? yy - lineH : y;
  }
  function panel(x, y, w, h, fill) {
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 26; c.shadowOffsetY = 8;
    c.fillStyle = fill || (settings.contrast ? 'rgba(5,5,10,0.98)' : 'rgba(24,20,30,0.94)'); rr(x, y, w, h, 16); c.fill();
    c.restore();
    c.strokeStyle = 'rgba(242,193,78,0.55)'; c.lineWidth = 2; rr(x, y, w, h, 16); c.stroke();
    c.strokeStyle = 'rgba(255,240,210,0.14)'; c.lineWidth = 1; rr(x + 6, y + 6, w - 12, h - 12, 12); c.stroke();
  }
  function button(x, y, w, h, label, fn, opts) {
    opts = opts || {};
    // Disabled buttons (e.g. top bar / restart while a modal is open) are
    // drawn dimmed and never registered for clicks.
    const hov = !opts.disabled && mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
    c.save();
    if (opts.disabled) c.globalAlpha = 0.42;
    const g = c.createLinearGradient(x, y, x, y + h);
    if (opts.primary) { g.addColorStop(0, hov ? '#f7cf6e' : '#eeb84e'); g.addColorStop(1, hov ? '#d99a2e' : '#c9862a'); }
    else { g.addColorStop(0, hov ? '#4a4258' : '#373145'); g.addColorStop(1, hov ? '#38304a' : '#2a2538'); }
    c.fillStyle = g; rr(x, y, w, h, 11); c.fill();
    c.strokeStyle = opts.primary ? 'rgba(120,74,10,0.8)' : 'rgba(242,193,78,0.45)';
    c.lineWidth = 1.6; rr(x, y, w, h, 11); c.stroke();
    text(label, x + w / 2, y + h / 2 + (opts.fontSize ? fs(opts.fontSize) * 0.36 : 6),
      '600 ' + fs(opts.fontSize || 17) + 'px Georgia, serif',
      opts.primary ? '#3a2606' : '#f3e8cf', 'center');
    c.restore();
    if (!opts.disabled) buttons.push({ x, y, w, h, fn });
    return hov;
  }
  function fmtTime(ms) {
    const s = Math.floor(ms / 1000);
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  // ---- item icons (drawn, not emoji) ---------------------------------------
  function itemIcon(id, x, y, s, t) {
    c.save(); c.translate(x, y); c.scale(s, s);
    if (id === 'cloth') {
      c.fillStyle = '#e8dfc8'; rr(-22, -16, 44, 32, 7); c.fill();
      c.strokeStyle = '#b8a888'; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(-22, -4); c.lineTo(22, -4); c.moveTo(-8, -16); c.lineTo(-8, 16); c.stroke();
      c.fillStyle = '#b23a3a'; c.fillRect(-22, 10, 44, 5);
    } else if (id === 'matches' || id === 'matches_damp') {
      c.fillStyle = id === 'matches' ? '#c0392b' : '#7a4a4a'; rr(-26, -17, 52, 34, 5); c.fill();
      c.fillStyle = '#f3e8cf'; rr(-19, -10, 38, 20, 3); c.fill();
      c.fillStyle = '#7a3b2e'; text('MATCH', 0, 4, '700 10.5px Georgia, serif', '#7a3b2e', 'center');
      if (id === 'matches_damp') {
        c.fillStyle = 'rgba(120,180,235,0.9)';
        [[-14, 22], [2, 26], [16, 21]].forEach(p => { c.beginPath(); c.ellipse(p[0], p[1], 3.4, 5.4, 0, 0, 7); c.fill(); });
      }
    } else if (id === 'fish') {
      c.fillStyle = '#5a7a94'; c.beginPath(); c.ellipse(-3, 0, 27, 12, -0.08, 0, 7); c.fill();
      c.beginPath(); c.moveTo(22, 0); c.lineTo(38, -12); c.lineTo(38, 11); c.closePath(); c.fill();
      c.fillStyle = '#9fc4dc'; c.beginPath(); c.ellipse(-6, -4, 18, 6, -0.1, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(-21, -3, 4.4, 0, 7); c.fill();
      c.fillStyle = '#14202e'; c.beginPath(); c.arc(-21, -3, 2.2, 0, 7); c.fill();
    } else if (id === 'oilcan_empty' || id === 'oilcan_full') {
      c.fillStyle = '#7a4a26'; rr(-19, -22, 38, 46, 8); c.fill();
      if (id === 'oilcan_full') { c.fillStyle = '#e8a33d'; rr(-15, -2, 30, 22, 5); c.fill(); }
      c.strokeStyle = '#5a3418'; c.lineWidth = 6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(14, -16); c.quadraticCurveTo(34, -30, 38, -44); c.stroke();
      c.fillStyle = '#f3e8cf'; rr(-14, -14, 28, 15, 3); c.fill();
      text('OIL', 0, -2.5, '700 10px Georgia, serif', '#7a3b2e', 'center');
    } else if (id === 'lantern_off' || id === 'lantern_lit') {
      ART.lantern(c, 0, 2, 0.72, id === 'lantern_lit', t);
    } else if (id === 'iron_key') {
      c.strokeStyle = '#d8b96a'; c.lineWidth = 6; c.lineCap = 'round';
      c.beginPath(); c.arc(-16, 0, 12, 0, 7); c.stroke();
      c.beginPath(); c.moveTo(-4, 0); c.lineTo(30, 0); c.stroke();
      c.beginPath(); c.moveTo(20, 0); c.lineTo(20, 13); c.moveTo(30, 0); c.lineTo(30, 16); c.stroke();
    } else if (id === 'crank') {
      c.strokeStyle = '#c8ccd6'; c.lineWidth = 8; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-24, 18); c.lineTo(-24, -14); c.lineTo(14, -14); c.lineTo(14, 8); c.stroke();
      c.fillStyle = '#8a4a2a'; rr(5, 6, 18, 26, 7); c.fill();
    } else if (id === 'winch_handle') {
      c.strokeStyle = '#c8ccd6'; c.lineWidth = 8; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-26, 20); c.lineTo(-26, -16); c.lineTo(12, -16); c.lineTo(12, 6); c.stroke();
      c.fillStyle = '#39424e'; c.beginPath(); c.arc(-26, 20, 10, 0, 7); c.fill();
      c.fillStyle = '#8a4a2a'; rr(3, 4, 18, 28, 7); c.fill();
      c.strokeStyle = '#c9a45c'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(3, 12); c.lineTo(21, 12); c.stroke();
    } else if (id === 'wick') {
      c.strokeStyle = '#f3e8cf'; c.lineWidth = 8; c.lineCap = 'round';
      c.beginPath(); c.arc(0, 2, 21, 0.4, 5.8); c.stroke();
      c.beginPath(); c.arc(0, 2, 11, 2.4, 7.6); c.stroke();
      c.strokeStyle = '#c9b896'; c.lineWidth = 5;
      c.beginPath(); c.moveTo(16, -12); c.quadraticCurveTo(28, -24, 24, -34); c.stroke();
    }
    c.restore();
  }

  // ---- screens ---------------------------------------------------------------
  function drawTitle(t) {
    const S = G.S;
    // The whole night in one frame: tower, sweeping beam, storm sea,
    // the ship's red light. The study can introduce itself in play.
    ART.drawTitleBackdrop(c, S, t);
    c.fillStyle = 'rgba(8,10,22,0.30)'; c.fillRect(0, 0, W, H);
    ART.glow(c, 640, 300, 520, 'rgba(255,176,66,0.55)', 0.35);
    ART.drawCat(c, 640, 512, t, 'awake');
    text('✦  A POINT-AND-CLICK ESCAPE ROOM  ✦', 640, 96, '600 16px Georgia, serif', '#c9d4ee', 'center');
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.8)'; c.shadowBlur = 18; c.shadowOffsetY = 4;
    text('Miso’s Midnight', 640, 172, '700 76px Georgia, serif', '#fdf3d8', 'center');
    text('Lighthouse', 640, 248, '700 76px Georgia, serif', '#f2c14e', 'center');
    c.restore();
    // twinkling stars over the title, and the five brass ones to find
    for (let i = 0; i < 46; i++) {
      const sx = (i * 173) % W, sy = 30 + (i * 97) % 300;
      c.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.4 + i * 1.9));
      c.fillStyle = '#dfe9fb';
      c.beginPath(); c.arc(sx, sy, 1.6, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    wrap('The lamp died at 7:42. The keeper is ashore, the mail ship is feeling for the harbour through the storm — and the only soul on duty is a cat in a red scarf.',
      640, 292, 760, 25, 'italic 18.5px Georgia, serif', '#e6ecfa', 'center');
    // the night at a glance, for a player deciding in five seconds
    const chips = ['🗼 5 hand-painted rooms', '🧩 9 linked puzzles', '✦ 5 brass stars', '✉ 5 keeper’s notes', '🔦 answer in light', '🐾 pet the cat'];
    c.font = '600 14.5px Georgia, serif';
    const chipWs = chips.map(s => c.measureText(s).width + 30);
    let chipX = 640 - (chipWs.reduce((a, b) => a + b, 0) + (chips.length - 1) * 10) / 2;
    chips.forEach((s, i) => {
      c.fillStyle = 'rgba(14,16,30,0.78)'; rr(chipX, 338, chipWs[i], 34, 17); c.fill();
      c.strokeStyle = 'rgba(242,193,78,0.55)'; c.lineWidth = 1.4; rr(chipX, 338, chipWs[i], 34, 17); c.stroke();
      text(s, chipX + chipWs[i] / 2, 360, '600 14.5px Georgia, serif', '#f3e8cf', 'center');
      chipX += chipWs[i] + 10;
    });
    // five brass stars in a shallow arc over Miso's ears — a crown she
    // has not earned yet, kept clear of the ears themselves
    for (let i = 0; i < 5; i++) {
      c.save();
      c.translate(564 + i * 38, 388 + Math.abs(i - 2) * 7);
      c.scale(0.72, 0.72);
      ART.brassStar(c, 0, 0, t + i * 0.7);
      c.restore();
    }
    const hasSave = G.hasSave();
    const behindModal = !!S.modal;
    if (hasSave) {
      button(440, 548, 190, 52, '▶  Continue', () => { AU.unlock(); if (G.load()) AU.meow(); }, { primary: true, disabled: behindModal });
      button(650, 548, 190, 52, 'New game', () => { AU.unlock(); G.newGame(); AU.meow(); }, { disabled: behindModal });
    } else {
      button(545, 548, 190, 52, '▶  Begin the night', () => { AU.unlock(); G.newGame(); AU.meow(); }, { primary: true, fontSize: 16, disabled: behindModal });
    }
    button(500, 614, 130, 40, 'How to play', () => { AU.unlock(); S.modal = 'help'; S.modalFrom = 'title'; }, { fontSize: 15, disabled: behindModal });
    button(650, 614, 130, 40, '⚙ Access', () => { AU.unlock(); S.modal = 'settings'; }, { fontSize: 15, disabled: behindModal });
    text('Mouse or touch · H hint · J journal · P map · C pet Miso · ←/→ rooms · progress auto-saves',
      640, 692, '14.5px Georgia, serif', 'rgba(201,212,238,0.85)', 'center');
    const best = readBest();
    if (best) {
      const label = '🏆 Best night: Grade ' + best.grade + ' · ' + fmtTime(best.ms);
      c.font = '600 15px Georgia, serif';
      const bw = c.measureText(label).width + 34;
      c.fillStyle = 'rgba(14,16,30,0.82)'; rr(W - bw - 18, 18, bw, 36, 18); c.fill();
      c.strokeStyle = 'rgba(242,193,78,0.65)'; c.lineWidth = 1.5; rr(W - bw - 18, 18, bw, 36, 18); c.stroke();
      text(label, W - bw / 2 - 18, 42, '600 15px Georgia, serif', '#f2c14e', 'center');
    }
    if (S.modal === 'help') drawHelp();
    else if (S.modal === 'settings') drawSettings();
  }

  // The best night so far, kept on the device: a quiet reason to play
  // again and beat your own keeper-cat record.
  const BEST_KEY = 'miso-lighthouse-best-v1';
  function readBest() {
    try {
      const d = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
      if (d && typeof d.grade === 'string' && typeof d.ms === 'number' && typeof d.score === 'number') return d;
    } catch (e) { /* private mode */ }
    return null;
  }
  let bestRecordedFor = '';
  function recordBest() {
    const S = G.S, r = G.rating();
    const key = S.finishedMs + ':' + (S.flags.signalDone ? '1' : '0') + ':' +
      S.hintsUsed + ':' + r.score;
    if (bestRecordedFor === key) return readBest();
    bestRecordedFor = key;
    const prev = readBest();
    if (!prev || r.score < prev.score) {
      try {
        localStorage.setItem(BEST_KEY, JSON.stringify(
          { grade: r.grade, title: r.title, ms: G.elapsedMs(), score: r.score }));
      } catch (e) { /* ignore */ }
      return readBest();
    }
    return prev;
  }

  // A shareable result card: one click copies the night's report card
  // as plain text, ready to paste anywhere cats are appreciated.
  let copyLabel = '⧉  Copy result card';
  function copyResultCard() {
    const S = G.S, r = G.rating();
    const card = '🗼 Miso’s Midnight Lighthouse — Grade ' + r.grade + ' (' + r.title + ')\n' +
      '⏱ ' + fmtTime(G.elapsedMs()) + ' · 💡 ' + S.hintsUsed + ' hints · ✦ ' +
      G.starsFound() + '/5 brass stars · ✉ ' + G.notesFound() + '/5 keeper’s notes · 📓 ' +
      G.cluesFound() + '/' + G.CLUES.length + ' clues' +
      (S.flags.signalDone ? ' · 🔦 answered in light (··—)' : '') +
      ' · 🐾 petted ' + S.petCount + '×\n' +
      'The lamp is lit and the mail ship is safe. Keeper-cat on duty. 🐱';
    const done = ok => { copyLabel = ok ? '✓  Copied — paste it!' : '⧉  Copy result card'; };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(card).then(() => done(true), () => done(false));
    } else {
      try {
        const ta = document.createElement('textarea');
        ta.value = card; document.body.appendChild(ta);
        ta.select(); done(document.execCommand('copy')); ta.remove();
      } catch (e) { done(false); }
    }
    AU.click();
  }

  function drawWin(t) {
    const S = G.S;
    const keepRoom = S.room; S.room = 'lamp';
    ART.drawScene(c, S, t);
    S.room = keepRoom;
    c.fillStyle = 'rgba(8,10,22,0.34)'; c.fillRect(0, 0, W, H);
    // celebratory sparkle rain over the lit lamp
    for (let i = 0; i < 70; i++) {
      const px = (i * 211 + Math.sin(t * 0.8 + i) * 18 + W) % W;
      const py = (i * 131 + t * (26 + (i % 5) * 9)) % 600;
      c.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(t * 2.2 + i * 1.7));
      c.fillStyle = i % 3 ? '#ffd98a' : '#fff3c4';
      c.beginPath(); c.arc(px, py, 2 + (i % 3), 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    ART.drawCat(c, 300, 592, t, 'awake');
    panel(410, 78, 600, 492);
    text('✦  THE LAMP IS LIT  ✦', 710, 134, '600 16px Georgia, serif', '#c9d4ee', 'center');
    const r = G.rating();
    text('Grade ' + r.grade, 710, 206, '700 68px Georgia, serif', '#f2c14e', 'center');
    text(r.title, 710, 244, 'italic 24px Georgia, serif', '#fdf3d8', 'center');
    wrap(S.flags.signalDone
      ? 'Short, short, long — and the mail ship answered, bell and horn and green lamp, sliding safe into the harbour channel. Somewhere below, a bed is still warm. Miso has earned every minute of it.'
      : 'The beam turns over the storm and the mail ship slides safe into the harbour channel. Somewhere below, a bed is still warm. Miso has earned every minute of it.',
      710, 280, 490, 23, '16px Georgia, serif', '#e6ecfa', 'center');
    const stats = [
      ['Time', fmtTime(G.elapsedMs())],
      ['Hints used', String(S.hintsUsed)],
      ['Brass stars', G.starsFound() + ' / 5'],
      ['Keeper’s notes', G.notesFound() + ' / 5'],
      ['Clues kept', G.cluesFound() + ' / ' + G.CLUES.length],
      ['Ship answered', S.flags.signalDone ? '· · — ✓' : '—']
    ];
    stats.forEach((s, i) => {
      const x = 460 + i * 100;
      text(s[1], x, 386, '700 25px Georgia, serif', '#fdf3d8', 'center');
      text(s[0], x, 408, '12.5px Georgia, serif', '#9fb0d8', 'center');
    });
    const best = recordBest();
    // achievement wall: earned in gold, the rest as silhouettes to chase
    const earned = G.achievementsEarned();
    text('Achievements  ' + earned.length + ' / ' + G.ACHIEVEMENTS.length +
      (best ? '    ·    🏆 Best night: Grade ' + best.grade + ' · ' + fmtTime(best.ms) +
        (best.ms === G.elapsedMs() && best.grade === r.grade ? ' (tonight!)' : '') : ''),
      710, 444, '600 14.5px Georgia, serif', '#c9d4ee', 'center');
    G.ACHIEVEMENTS.forEach((a, i) => {
      const spacing = 43, x = 710 - (G.ACHIEVEMENTS.length - 1) * spacing / 2 + i * spacing;
      const got = !!S.flags[a.id];
      c.save();
      if (!got) c.globalAlpha = 0.28;
      c.fillStyle = got ? 'rgba(242,193,78,0.2)' : 'rgba(255,240,210,0.06)';
      rr(x - 22, 456, 44, 40, 10); c.fill();
      c.strokeStyle = got ? 'rgba(242,193,78,0.75)' : 'rgba(201,212,238,0.4)';
      c.lineWidth = 1.6; rr(x - 22, 456, 44, 40, 10); c.stroke();
      text(a.icon, x, 485, '20px Georgia, serif', '#fdf3d8', 'center');
      c.restore();
      if (mouse.x >= x - 22 && mouse.x <= x + 22 && mouse.y >= 456 && mouse.y <= 496) {
        text((got ? '✓ ' : '· ') + a.title, 710, 516, 'italic 14.5px Georgia, serif', '#f2c14e', 'center');
      }
    });
    // harbour-authority stamp, pressed at a cheerful angle
    c.save(); c.translate(918, 150); c.rotate(-0.16);
    c.strokeStyle = 'rgba(255,157,180,0.85)'; c.lineWidth = 3; rr(-86, -26, 172, 52, 10); c.stroke();
    text('SHIP SAFE ✓', 0, 8, '700 21px Georgia, serif', 'rgba(255,183,199,0.95)', 'center');
    c.restore();
    button(462, 522, 176, 42, '↻  Play again', () => { G.newGame(); }, { primary: true, fontSize: 16 });
    button(650, 522, 196, 42, copyLabel, () => copyResultCard(), { fontSize: 15 });
    button(858, 522, 110, 42, 'Title', () => { S.screen = 'title'; }, { fontSize: 16 });
  }

  function drawHelp() {
    c.fillStyle = 'rgba(6,8,18,0.72)'; c.fillRect(0, 0, W, H);
    panel(320, 56, 640, 528);
    text('How to play', 640, 112, '700 34px Georgia, serif', '#fdf3d8', 'center');
    const lines = [
      '•  Click (or tap) glowing hotspots to look, take, open and use. Miso pads over to whatever you click.',
      '•  Items collect in the tray below: click to select & read, click again to use on the spot, or click a hotspot to use it there. Carrying the right item and clicking the right place also just works.',
      '•  Every clue lives in the rooms — logbook, painting, chalk, signal chart — and every clue Miso reads is kept in her journal (J / Clues button). Nothing needs guessing.',
      '•  Five brass stars glint, one per room; five sealed keeper’s notes (✉) are tucked away beside them, telling the story of the keeper, the gull Biscuit, and the mail ship Wren. Thirteen achievements mark the night — keeping every clue, finding every letter, answering the ship in light, and petting Miso five times among them. Stars, notes and the signal sweeten your grade, and your best night is remembered on the title screen.',
      '•  The keeper’s map (P / Map button) shows every room’s work at a glance and pads Miso straight to any room she has opened. Stuck? H gives three hint tiers, nudge to plain answer — and petting Miso (C / 🐾 button) restores morale and refocuses her ears on what is next.',
      '•  When the lamp burns, the night is not quite over: flash the signal shutter short, short, long and answer the mail ship. (Or let the beam speak; she still comes home.)',
      '•  Keys: 1–9 item · H hint · J journal · P map · C pet Miso · ←/→ rooms · Esc close · M mute. ⚙ Access sets big text, high contrast, reduced motion.',
      '•  Progress auto-saves. The clock is only for your grade — Miso never truly runs out of night.'
    ];
    let y = 148;
    lines.forEach(l => { y = wrap(l, 366, y, 548, 19, fs(14.5) + 'px Georgia, serif', '#e6ecfa') + 17; });
    button(565, 524, 150, 42, 'Close', () => { G.S.modal = null; }, { primary: true });
  }

  function drawLogbook() {
    c.fillStyle = 'rgba(6,8,18,0.66)'; c.fillRect(0, 0, W, H);
    panel(330, 64, 620, 552);
    text('Keeper’s Logbook', 640, 118, '700 34px Georgia, serif', '#fdf3d8', 'center');
    text('— last entries, in a careful hand —', 640, 146, 'italic 16px Georgia, serif', '#9fb0d8', 'center');
    // The logbook hints, it does not answer: every solution still has to
    // be read off the rooms themselves (clock face, painting, chalk).
    const entries = [
      ['Oct 3 —', 'Miso arrived in a fish crate. Staying. Obviously.'],
      ['Oct 9 —', 'Painted the four harbour lanterns over the desk. The bookcase keeps its secret in those colours — the canvas remembers the order.'],
      ['Nov 1 —', 'Gull knows where the spare iron key is. Gull is winning.'],
      ['Nov 14 —', 'Re-chalked the cellar wall by the valves — the order is written there, where it is needed. Oil can is among the stores.'],
      ['Nov 21 —', 'Watch room: the flag locker’s latch knows the home signal off the chart. Winch handle lives inside it; the hatch wants its counterweight exact — the plaque by the hatch says how much.'],
      ['Tonight —', 'Lamp died as I lit it; the clock stopped with it. Must go ashore. If it stays dark: the drawer wheels turn to that stopped minute — read it off the clock face. Matches inside. Dry them, light the lantern, mind the gull. Miso — the light is yours.']
    ];
    let y = 176;
    entries.forEach(e => {
      text(e[0], 386, y, '700 15.5px Georgia, serif', '#f2c14e');
      y = wrap(e[1], 386, y + 20, 508, 19, '15px Georgia, serif', '#e6ecfa') + 20;
    });
    button(565, 548, 150, 42, 'Close', () => { G.S.modal = null; AU.page(); }, { primary: true });
  }

  function modalShell(title, sub) {
    c.fillStyle = 'rgba(6,8,18,0.62)'; c.fillRect(0, 0, W, 600);
    panel(390, 92, 500, 440);
    text(title, 640, 152, '700 32px Georgia, serif', '#fdf3d8', 'center');
    if (sub) wrap(sub, 640, 184, 430, 21, 'italic 15.5px Georgia, serif', '#c9d4ee', 'center');
    button(826, 106, 46, 40, '✕', () => { G.S.modal = null; AU.click(); }, { fontSize: 17 });
  }
  function drawCode() {
    const S = G.S;
    modalShell('The Brass Wheels', 'Three digits. The keeper loved a particular minute — the logbook and the stopped clock both remember it.');
    for (let i = 0; i < 3; i++) {
      const x = 540 + i * 100;
      c.fillStyle = '#2a2538'; rr(x - 38, 220, 76, 84, 12); c.fill();
      c.strokeStyle = 'rgba(242,193,78,0.6)'; c.lineWidth = 2; rr(x - 38, 220, 76, 84, 12); c.stroke();
      text(S.codeEntry[i] || '·', x, 278, '700 54px Georgia, serif', '#f2c14e', 'center');
    }
    '123456789'.split('').forEach((d, i) => {
      const x = 520 + (i % 3) * 92, y = 318 + Math.floor(i / 3) * 48;
      button(x, y, 76, 40, d, () => G.codeDigit(d), { fontSize: 20 });
    });
    // Bottom row: a wide 0 (the wheels have one, even if the answer
    // doesn't) and a backspace for fat paws.
    button(520, 462, 168, 40, '0', () => G.codeDigit('0'), { fontSize: 20 });
    button(704, 462, 76, 40, '⌫', () => G.codeBackspace(), { fontSize: 19 });
    text('Keyboard digits work too.', 640, 524, 'italic 13.5px Georgia, serif', 'rgba(201,212,238,0.8)', 'center');
  }
  function drawBooks() {
    const S = G.S;
    modalShell('The Four Books', 'Four books with coloured spines, worn smooth by thumbs. The painting hangs its lanterns in an order…');
    const cols = [['teal', '#2e8b8b'], ['amber', '#e8a33d'], ['crimson', '#c0392b'], ['violet', '#7d5ba6']];
    cols.forEach((col, i) => {
      const x = 452 + i * 98, pressed = S.bookSeq.indexOf(col[0]) >= 0;
      const y = 238 + (pressed ? 16 : 0);
      const hov = mouse.x >= x && mouse.x <= x + 80 && mouse.y >= 230 && mouse.y <= 440;
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = hov ? 22 : 10; c.shadowOffsetY = 6;
      c.fillStyle = col[1]; rr(x, y, 80, 196, 8); c.fill();
      c.restore();
      c.fillStyle = 'rgba(255,240,210,0.75)'; c.fillRect(x + 10, y + 22, 60, 4); c.fillRect(x + 10, y + 34, 60, 2.6);
      c.save(); c.translate(x + 40, y + 128); c.rotate(-Math.PI / 2);
      text(col[0].toUpperCase(), 0, 6, '700 19px Georgia, serif', '#fdf3d8', 'center');
      c.restore();
      if (pressed) text('✓ ' + (S.bookSeq.indexOf(col[0]) + 1), x + 40, y + 226, '700 19px Georgia, serif', '#f2c14e', 'center');
      buttons.push({ x, y: 230, w: 80, h: 220, fn: () => G.bookPress(col[0]) });
    });
    text(S.bookSeq.length ? 'Pressed: ' + S.bookSeq.join(' → ') : 'Click the books in the painting’s order.',
      640, 500, 'italic 16px Georgia, serif', '#c9d4ee', 'center');
  }
  function drawValves() {
    const S = G.S;
    modalShell('The Three Valves', '“First the sea, then the sun, then the rose.” Turn them in the chalk’s order.');
    const cols = [['sea', '#2e8b8b'], ['sun', '#e8a33d'], ['rose', '#c0392b']];
    cols.forEach((col, i) => {
      const x = 500 + i * 140, y = 330, done = S.valveSeq.indexOf(col[0]) >= 0;
      c.save(); c.translate(x, y);
      c.strokeStyle = '#454a56'; c.lineWidth = 15;
      c.beginPath(); c.moveTo(0, -104); c.lineTo(0, 0); c.stroke();
      c.rotate(done ? 2.1 : i * 0.7);
      c.strokeStyle = col[1]; c.lineWidth = 11; c.lineCap = 'round';
      for (let s = 0; s < 3; s++) {
        const a = s * Math.PI * 2 / 3;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 46, Math.sin(a) * 46); c.stroke();
        c.fillStyle = col[1]; c.beginPath(); c.arc(Math.cos(a) * 46, Math.sin(a) * 46, 10, 0, 7); c.fill();
      }
      c.fillStyle = '#22242c'; c.beginPath(); c.arc(0, 0, 14, 0, 7); c.fill();
      c.restore();
      text(col[0], x, y + 86, 'italic 19px Georgia, serif', done ? '#f2c14e' : '#e6ecfa', 'center');
      if (done) text('✓', x, y - 74, '700 24px Georgia, serif', '#f2c14e', 'center');
      buttons.push({ x: x - 58, y: y - 58, w: 116, h: 116, fn: () => G.valvePress(col[0]) });
    });
    text(S.valveSeq.length ? 'Turned: ' + S.valveSeq.join(' → ') : 'Sea-green, sun-amber, rose-red. In that order.',
      640, 500, 'italic 16px Georgia, serif', '#c9d4ee', 'center');
  }
  function drawFlags(t) {
    const S = G.S;
    modalShell('The Signal Flags', 'The locker latch knows the home signal. The chart on the wall spells it in pictures — raise the flags in that order.');
    const defs = [
      ['wave', '#2e8b8b'], ['moon', '#e8a33d'], ['star', '#7d5ba6'], ['anchor', '#c0392b']
    ];
    defs.forEach((fd, i) => {
      const x = 446 + i * 104, y = 248, pressed = S.flagSeq.indexOf(fd[0]) >= 0;
      const hov = mouse.x >= x && mouse.x <= x + 88 && mouse.y >= y && mouse.y <= y + 150;
      const wave = Math.sin(t * 3 + i * 1.6) * 3;
      c.save();
      c.strokeStyle = '#8a6c34'; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x + 8, y - 18); c.lineTo(x + 8, y + 150); c.stroke();
      c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = hov ? 22 : 10; c.shadowOffsetY = 6;
      c.fillStyle = fd[1];
      c.beginPath();
      c.moveTo(x + 10, y + wave);
      c.quadraticCurveTo(x + 48, y - 8 + wave, x + 86, y + 6 - wave);
      c.lineTo(x + 86, y + 76 - wave);
      c.quadraticCurveTo(x + 48, y + 88 + wave, x + 10, y + 80 + wave);
      c.closePath(); c.fill();
      c.restore();
      c.strokeStyle = '#fdf3d8'; c.fillStyle = '#fdf3d8'; c.lineWidth = 4; c.lineCap = 'round';
      const cx = x + 48, cy = y + 42;
      if (fd[0] === 'wave') {
        c.beginPath();
        for (let px = -24; px <= 24; px += 4) {
          const py = cy + Math.sin(px * 0.2) * 9;
          if (px === -24) c.moveTo(cx + px, py); else c.lineTo(cx + px, py);
        }
        c.stroke();
      } else if (fd[0] === 'moon') {
        c.beginPath(); c.arc(cx, cy, 19, Math.PI * 0.35, Math.PI * 1.65); c.stroke();
        c.beginPath(); c.arc(cx + 10, cy, 15, Math.PI * 1.5, Math.PI * 0.5, true); c.stroke();
      } else if (fd[0] === 'star') {
        c.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = k * Math.PI / 5 - Math.PI / 2, rad = k % 2 ? 9 : 21;
          c.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        }
        c.closePath(); c.fill();
      } else {
        c.beginPath(); c.arc(cx, cy - 17, 8, 0, 7); c.stroke();
        c.beginPath(); c.moveTo(cx, cy - 9); c.lineTo(cx, cy + 20); c.stroke();
        c.beginPath(); c.arc(cx, cy + 3, 20, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
      }
      text(fd[0], x + 48, y + 128, 'italic 18px Georgia, serif', pressed ? '#f2c14e' : '#e6ecfa', 'center');
      if (pressed) text('✓ ' + (S.flagSeq.indexOf(fd[0]) + 1), x + 48, y + 154, '700 18px Georgia, serif', '#f2c14e', 'center');
      buttons.push({ x: x, y: y - 10, w: 92, h: 150, fn: () => G.flagPress(fd[0]) });
    });
    text(S.flagSeq.length ? 'Raised: ' + S.flagSeq.join(' → ') : 'The chart remembers the order.',
      640, 482, 'italic 16px Georgia, serif', '#c9d4ee', 'center');
  }
  function drawWeights() {
    const S = G.S;
    modalShell('The Counterweights', '“Eight stone, no more, no less.” Click weights to load or unload the basket, then pull the winch.');
    G.WEIGHT_STONES.forEach((wgt, i) => {
      const x = 452 + i * 104, y = 252, inBasket = S.weights.indexOf(wgt) >= 0;
      const hov = mouse.x >= x && mouse.x <= x + 88 && mouse.y >= y && mouse.y <= y + 120;
      c.save();
      if (inBasket) { // lifted into the basket: drawn raised, in gold
        c.translate(0, -26);
        ART.glow(c, x + 44, y + 52, 84, 'rgba(255,214,130,0.9)', 0.5);
      }
      c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = hov ? 22 : 10; c.shadowOffsetY = 6;
      const g = c.createLinearGradient(x, y, x, y + 96);
      g.addColorStop(0, inBasket ? '#6a7686' : '#4a5462'); g.addColorStop(1, '#262c36');
      c.fillStyle = g; rr(x, y + 18, 88, 84, 13); c.fill();
      c.restore();
      c.save();
      if (inBasket) c.translate(0, -26);
      c.strokeStyle = inBasket ? '#f2c14e' : '#14181f'; c.lineWidth = inBasket ? 3.4 : 3;
      rr(x, y + 18, 88, 84, 13); c.stroke();
      c.strokeStyle = '#39424e'; c.lineWidth = 8;
      c.beginPath(); c.arc(x + 44, y + 18, 19, Math.PI, 0); c.stroke();
      text(String(wgt), x + 44, y + 76, '700 42px Georgia, serif', inBasket ? '#ffe9a8' : '#e6d3a3', 'center');
      text('stone', x + 44, y + 96, 'italic 13px Georgia, serif', '#9fb0d8', 'center');
      c.restore();
      text(inBasket ? 'in the basket ✓' : 'on the floor', x + 44, y + 132,
        'italic 14.5px Georgia, serif', inBasket ? '#f2c14e' : '#9fb0d8', 'center');
      buttons.push({ x: x, y: y, w: 88, h: 118, fn: () => G.toggleWeight(wgt) });
    });
    const total = G.weightsTotal();
    text('Basket: ' + (S.weights.length ? S.weights.slice().sort((a, b) => a - b).join(' + ') + ' = ' : '') + total + ' of 8 stone',
      640, 430, '700 21px Georgia, serif', total === 8 ? '#f2c14e' : '#e6ecfa', 'center');
    button(520, 452, 240, 48, total === 8 ? '⚙  Pull the winch!' : '⚙  Pull the winch',
      () => G.pullWinch(), { primary: total === 8, fontSize: 17 });
  }
  function drawLens(t) {
    const S = G.S;
    modalShell('The Lens Rings', 'Click a ring to turn it. Every brass notch must point straight up, to the marker.');
    const cx = 640, cy = 356;
    c.fillStyle = '#ffe9a8';
    c.beginPath(); c.moveTo(cx, cy - 152); c.lineTo(cx + 13, cy - 128); c.lineTo(cx - 13, cy - 128); c.closePath(); c.fill();
    const ringCols = ['rgba(150,210,235,0.55)', 'rgba(255,214,150,0.55)', 'rgba(190,170,240,0.55)'];
    for (let ring = 2; ring >= 0; ring--) {
      const rad = 128 - ring * 36, pos = S.lens[ring];
      c.save(); c.translate(cx, cy);
      c.fillStyle = ringCols[ring];
      c.beginPath(); c.arc(0, 0, rad, 0, 7); c.arc(0, 0, rad - 30, 0, 7, true); c.fill();
      c.strokeStyle = 'rgba(240,248,255,0.5)'; c.lineWidth = 1.8;
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8 + pos * Math.PI / 4;
        c.beginPath();
        c.moveTo(Math.cos(a) * (rad - 30), Math.sin(a) * (rad - 30));
        c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); c.stroke();
      }
      const na = -Math.PI / 2 + pos * Math.PI / 4;
      c.fillStyle = pos === 0 ? '#ffe9a8' : '#c9a45c';
      c.save(); c.translate(Math.cos(na) * (rad - 15), Math.sin(na) * (rad - 15)); c.rotate(na + Math.PI / 2);
      c.beginPath(); c.moveTo(0, -12); c.lineTo(9, 8); c.lineTo(-9, 8); c.closePath(); c.fill();
      c.restore(); c.restore();
      // click target: the ring band (approximated by its top arc box + sides)
      buttons.push({ x: cx - rad, y: cy - rad, w: rad * 2, h: 34, fn: () => G.lensRing(ring), ring });
      buttons.push({ x: cx - rad, y: cy + rad - 34, w: rad * 2, h: 34, fn: () => G.lensRing(ring), ring });
      buttons.push({ x: cx - rad, y: cy - rad + 34, w: 34, h: rad * 2 - 68, fn: () => G.lensRing(ring), ring });
      buttons.push({ x: cx + rad - 34, y: cy - rad + 34, w: 34, h: rad * 2 - 68, fn: () => G.lensRing(ring), ring });
    }
    // innermost first in hit order is handled by sorting at click time
    const aligned = S.lens.filter(v => v === 0).length;
    text(aligned === 3 ? 'Aligned! The beam will fly true.' : aligned + ' of 3 notches pointing up.',
      640, 508, 'italic 16.5px Georgia, serif', aligned === 3 ? '#f2c14e' : '#c9d4ee', 'center');
  }
  function drawHint() {
    const S = G.S, d = S.modalData || { tier: 1, text: '' };
    panel(390, 196, 500, 300);
    text('✦  A whisper from the keeper  ✦', 640, 252, '600 15px Georgia, serif', '#c9d4ee', 'center');
    text('Hint ' + d.tier + ' of 3', 640, 292, '700 30px Georgia, serif', '#f2c14e', 'center');
    wrap(d.text, 640, 336, 420, 25, '17.5px Georgia, serif', '#e6ecfa', 'center');
    if (d.tier < 3) button(470, 420, 160, 44, 'Stronger hint', () => { S.modalData = G.nextHint(); AU.click(); }, { fontSize: 15 });
    button(d.tier < 3 ? 650 : 565, 420, 150, 44, 'Back to it', () => { S.modal = null; }, { primary: true, fontSize: 15 });
  }

  // Count wrapped lines without drawing, so big-text cards can shrink
  // their body font until the clue fits inside the card.
  function wrapLines(str, maxW, font) {
    c.font = font;
    let n = 1, line = '';
    for (const w of String(str).split(/\s+/)) {
      const test = line ? line + ' ' + w : w;
      if (c.measureText(test).width > maxW && line) { n++; line = w; }
      else line = test;
    }
    return n;
  }
  function drawJournal() {
    // Big text gets a taller, wider panel and taller cards: at ×1.24 the
    // longest clues wrap to three lines, which the normal 74px card with
    // a fixed 17px line height could not hold.
    const big = settings.bigText;
    c.fillStyle = 'rgba(6,8,18,0.66)'; c.fillRect(0, 0, W, H);
    if (big) panel(150, 20, 980, 572); else panel(190, 56, 900, 512);
    text('📓  Miso’s Clue Journal', 640, big ? 64 : 108, '700 32px Georgia, serif', '#fdf3d8', 'center');
    text('Every clue she has actually read, kept safe — ' + G.cluesFound() + ' of ' + G.CLUES.length +
      '. The rest are still out there in the rooms.',
      640, big ? 94 : 138, 'italic ' + fs(15) + 'px Georgia, serif', '#c9d4ee', 'center');
    const cardW = big ? 448 : 420, cardH = big ? 100 : 74;
    G.CLUES.forEach((clue, i) => {
      const x = (big ? 182 : 222) + (i % 2) * (cardW + 20);
      const y = (big ? 112 : 156) + Math.floor(i / 2) * (cardH + (big ? 6 : 10));
      const found = G.clueFound(clue);
      const body = found ? clue.text : 'Something ' + clue.room + ' is waiting to be read…';
      const textW = cardW - 72;
      let bodySize = fs(13.5);
      while (wrapLines(body, textW, bodySize + 'px Georgia, serif') > 3 && bodySize > 14) bodySize -= 0.7;
      c.save();
      if (!found) c.globalAlpha = 0.62;
      c.fillStyle = found ? 'rgba(242,193,78,0.10)' : 'rgba(255,240,210,0.04)';
      rr(x, y, cardW, cardH, 12); c.fill();
      c.strokeStyle = found ? 'rgba(242,193,78,0.65)' : 'rgba(201,212,238,0.35)';
      c.lineWidth = found ? 1.8 : 1.2; rr(x, y, cardW, cardH, 12); c.stroke();
      text(found ? clue.icon : '？', x + 30, y + (big ? 58 : 46), '26px Georgia, serif', '#fdf3d8', 'center');
      text(found ? clue.title : 'Not yet found', x + 58, y + (big ? 30 : 28),
        '700 ' + fs(16) + 'px Georgia, serif', found ? '#f2c14e' : '#9fb0d8');
      wrap(body, x + 58, y + (big ? 52 : 50), textW, big ? bodySize * 1.26 : 17,
        bodySize + 'px Georgia, serif', found ? '#e6ecfa' : '#8fa0c4');
      c.restore();
    });
    button(565, big ? 544 : 506, 150, 42, 'Close  (J)', () => { G.S.modal = null; AU.page(); }, { primary: true });
  }
  // The keeper's map: the tower top-to-bottom, each room's work ticked
  // off, its brass star found or still glinting. Opened rooms are one
  // click away; locked ones say plainly what keeps them shut.
  function drawMap(t) {
    c.fillStyle = 'rgba(6,8,18,0.66)'; c.fillRect(0, 0, W, H);
    panel(150, 36, 980, 560);
    text('🗺  The Keeper’s Map', 640, 88, '700 32px Georgia, serif', '#fdf3d8', 'center');
    text('Every room’s work at a glance — click Go and Miso pads straight there. Locked rooms keep their secrets until their puzzle gives way.',
      640, 116, 'italic ' + fs(14.5) + 'px Georgia, serif', '#c9d4ee', 'center');
    const rooms = G.roomProgress();
    // tower spine down the left, lamp at the top
    c.strokeStyle = 'rgba(242,193,78,0.4)'; c.lineWidth = 3; c.setLineDash([2, 8]); c.lineCap = 'round';
    c.beginPath(); c.moveTo(212, 162); c.lineTo(212, 466); c.stroke(); c.setLineDash([]);
    rooms.forEach((room, i) => {
      const y = 128 + i * 76, done = room.tasks.every(x => x.done);
      c.fillStyle = room.current ? '#f2c14e' : (done ? '#9fe8d8' : 'rgba(201,212,238,0.5)');
      c.beginPath(); c.arc(212, y + 34, room.current ? 9 : 6.5, 0, 7); c.fill();
      c.save();
      if (!room.unlocked) c.globalAlpha = 0.62;
      c.fillStyle = room.current ? 'rgba(242,193,78,0.16)' : 'rgba(255,240,210,0.05)';
      rr(238, y, 804, 68, 13); c.fill();
      c.strokeStyle = room.current ? '#f2c14e' : (done ? 'rgba(159,232,216,0.65)' : 'rgba(201,212,238,0.35)');
      c.lineWidth = room.current ? 2.4 : 1.5; rr(238, y, 804, 68, 13); c.stroke();
      text(room.icon, 272, y + 44, '27px Georgia, serif', '#fdf3d8', 'center');
      text(room.name + (room.current ? '  · Miso is here' : ''), 302, y + 30,
        '700 ' + fs(17.5) + 'px Georgia, serif', room.current ? '#f2c14e' : '#fdf3d8');
      const taskLine = room.unlocked
        ? room.tasks.map(x => (x.done ? '✓ ' : '○ ') + x.label).join('   ·   ')
        : '🔒 ' + room.lockedNote;
      text(taskLine, 302, y + 55, fs(13.5) + 'px Georgia, serif',
        done && room.unlocked ? '#9fe8d8' : '#b9c6e4');
      // brass star: gold when found, a pale outline still glinting
      c.save();
      if (!room.star) c.globalAlpha = 0.4;
      c.translate(892, y + 28); c.scale(0.6, 0.6);
      ART.brassStar(c, 0, 0, room.star ? t : 1.2);
      c.restore();
      text(room.star ? 'star ✓' : 'star ?', 892, y + 62, '11.5px Georgia, serif',
        room.star ? '#f2c14e' : '#8fa0c4', 'center');
      // keeper's note: sealed envelope found, or still tucked away
      c.save();
      if (!room.note) c.globalAlpha = 0.42;
      text('✉', 838, y + 38, '24px Georgia, serif', room.note ? '#ffe9a8' : '#c9d4ee', 'center');
      c.restore();
      text(room.note ? 'note ✓' : 'note ?', 838, y + 62, '11.5px Georgia, serif',
        room.note ? '#f2c14e' : '#8fa0c4', 'center');
      c.restore();
      if (room.unlocked && !room.current) {
        button(948, y + 14, 82, 40, 'Go →', () => { AU.click(); G.travelTo(room.id); },
          { primary: true, fontSize: 15 });
      } else if (room.current) {
        text('🐾 here', 989, y + 40, '600 14px Georgia, serif', '#f2c14e', 'center');
      } else {
        text('locked', 989, y + 40, 'italic 14px Georgia, serif', '#8fa0c4', 'center');
      }
    });
    button(565, 516, 150, 42, 'Close  (P)', () => { G.S.modal = null; AU.page(); }, { primary: true });
  }
  function drawSignal(t) {
    const S = G.S;
    c.fillStyle = 'rgba(6,8,18,0.45)'; c.fillRect(0, 0, W, 600);
    panel(360, 84, 560, 452);
    text('🔦  Answer in Light', 640, 140, '700 32px Georgia, serif', '#fdf3d8', 'center');
    wrap('The lamp burns. Out on the water the mail ship blinks her lamp, waiting for the harbour’s answer — the chart’s smallest print: short, short, long. “We see you, come home.”',
      640, 168, 470, 22, 'italic ' + fs(15.5) + 'px Georgia, serif', '#c9d4ee', 'center');
    // the pattern, and how much of it Miso has flashed so far
    const labels = ['SHORT', 'SHORT', 'LONG'];
    labels.forEach((lab, i) => {
      const x = 500 + i * 140, done = S.signalSeq.length > i;
      const isNext = S.signalSeq.length === i;
      c.save();
      if (done || isNext) ART.glow(c, x, 282, 74, 'rgba(255,214,130,0.9)', done ? 0.75 : 0.34 + Math.sin(t * 4) * 0.12);
      c.fillStyle = done ? '#f2c14e' : 'rgba(255,240,210,0.10)';
      if (lab === 'SHORT') { c.beginPath(); c.arc(x, 282, 17, 0, 7); c.fill(); }
      else { rr(x - 42, 268, 84, 28, 14); c.fill(); }
      c.strokeStyle = done ? '#ffe9a8' : 'rgba(242,193,78,0.6)'; c.lineWidth = 2;
      if (lab === 'SHORT') { c.beginPath(); c.arc(x, 282, 17, 0, 7); c.stroke(); }
      else { rr(x - 42, 268, 84, 28, 14); c.stroke(); }
      text((done ? '✓ ' : '') + lab, x, 332, '700 ' + fs(15) + 'px Georgia, serif',
        done ? '#f2c14e' : (isNext ? '#fdf3d8' : '#9fb0d8'), 'center');
      c.restore();
    });
    text(S.signalSeq.length ? 'Flashed: ' + S.signalSeq.join(' · ') + ' — she is listening…' :
      'Work the shutter lever, keeper-cat. Keys: S = short · L = long.',
      640, 366, 'italic ' + fs(15) + 'px Georgia, serif', '#e6ecfa', 'center');
    button(420, 392, 200, 56, '●  Short flash', () => G.signalPress('short'), { fontSize: 17 });
    button(660, 392, 200, 56, '▬  Long flash', () => G.signalPress('long'), { primary: true, fontSize: 17 });
    button(495, 466, 290, 40, 'Let the beam speak for itself', () => G.skipSignal(), { fontSize: 14 });
    button(852, 98, 46, 40, '✕', () => { G.S.modal = null; AU.click(); }, { fontSize: 17 });
  }
  function drawSettings() {
    // Full-screen dim first: on the title screen the disabled buttons
    // below the panel otherwise peek out half-lit under its lower edge.
    c.fillStyle = 'rgba(6,8,18,0.72)'; c.fillRect(0, 0, W, H);
    panel(390, 110, 500, 420);
    text('⚙  Accessibility', 640, 168, '700 32px Georgia, serif', '#fdf3d8', 'center');
    text('Kept on this device, across nights and restarts.', 640, 196,
      'italic ' + fs(14.5) + 'px Georgia, serif', '#9fb0d8', 'center');
    const rows = [
      ['bigText', 'Big text', 'Larger dialog, journal, labels and buttons'],
      ['contrast', 'High contrast', 'Darker panels, brighter outlines'],
      ['reducedMotion', 'Reduced motion', 'Freezes the painted scene — storm and all']
    ];
    rows.forEach((row, i) => {
      const y = 224 + i * 82, on = settings[row[0]];
      text(row[1], 446, y + 26, '700 ' + fs(18) + 'px Georgia, serif', '#fdf3d8');
      text(row[2], 446, y + 50, fs(13.5) + 'px Georgia, serif', '#9fb0d8');
      button(742, y, 104, 44, on ? '✓ On' : 'Off', () => {
        settings[row[0]] = !settings[row[0]]; saveSettings(); AU.click();
      }, { primary: on, fontSize: 16 });
    });
    button(565, 470, 150, 42, 'Close', () => { G.S.modal = null; AU.click(); }, { primary: true });
  }

  // Sparkle bursts where a puzzle just gave way (game.js queues them).
  function drawBursts() {
    const S = G.S, now = performance.now();
    S.bursts = S.bursts.filter(b => now - b.t0 < 1100);
    S.bursts.forEach(b => {
      const p = (now - b.t0) / 1100;
      c.save();
      if (b.kind === 'heart') {
        // petting Miso: little hearts float up and fade
        for (let i = 0; i < 9; i++) {
          const hx = b.x + Math.sin(i * 2.4) * 46 + Math.sin(p * 5 + i) * 7;
          const hy = b.y - p * (74 + (i % 4) * 22) - (i % 3) * 12;
          const s = (7 + (i % 3) * 2.6) * (0.6 + p * 0.55);
          c.globalAlpha = (1 - p) * 0.95;
          c.fillStyle = i % 3 ? '#ff9db4' : '#ffc2d1';
          c.beginPath();
          c.moveTo(hx, hy + s * 0.9);
          c.bezierCurveTo(hx - s * 1.25, hy, hx - s * 0.55, hy - s, hx, hy - s * 0.32);
          c.bezierCurveTo(hx + s * 0.55, hy - s, hx + s * 1.25, hy, hx, hy + s * 0.9);
          c.fill();
        }
        c.restore();
        return;
      }
      for (let i = 0; i < 26; i++) {
        const a = i * 2.39996, dist = 18 + p * (86 + (i % 5) * 17);
        const px = b.x + Math.cos(a) * dist;
        const py = b.y + Math.sin(a) * dist * 0.78 - p * 34;
        c.globalAlpha = (1 - p) * 0.95;
        c.fillStyle = i % 4 ? b.color : '#fff6d8';
        c.beginPath(); c.arc(px, py, 2.6 - p * 1.3, 0, 7); c.fill();
      }
      c.globalAlpha = (1 - p) * 0.5;
      c.strokeStyle = b.color; c.lineWidth = 2.4;
      c.beginPath(); c.arc(b.x, b.y, 14 + p * 92, 0, 7); c.stroke();
      c.restore();
    });
  }

  // A sealed keeper's note, tucked where a curious cat would find it:
  // cream envelope, red wax seal, breathing a little in the lamplight.
  function drawNoteEnvelope(x, y, t) {
    const bob = Math.sin(t * 2.2 + x * 0.02) * 2.4;
    c.save(); c.translate(x + 23, y + 23 + bob); c.rotate(-0.07);
    ART.glow(c, 0, 0, 56, 'rgba(255,224,160,0.85)', 0.34 + Math.sin(t * 2.6) * 0.1);
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 10; c.shadowOffsetY = 4;
    c.fillStyle = '#f0e4c4'; rr(-21, -14, 42, 29, 4); c.fill();
    c.shadowBlur = 0; c.shadowOffsetY = 0;
    c.strokeStyle = '#b8a678'; c.lineWidth = 1.8; rr(-21, -14, 42, 29, 4); c.stroke();
    c.beginPath(); c.moveTo(-21, -13); c.lineTo(0, 3); c.lineTo(21, -13); c.stroke();
    c.fillStyle = '#b23a3a'; c.beginPath(); c.arc(0, 3, 6.4, 0, 7); c.fill();
    c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(0, 3, 2.4, 0, 7); c.fill();
    c.restore();
  }
  // First pawsteps: a dotted trail of little pawprints from Miso to the
  // one thing worth clicking next, with a soft ring and a kind label.
  // Suggestion only — it vanishes once the matches are dry.
  function drawGuide(t) {
    const S = G.S, g = G.guideTarget();
    if (!g) return;
    const pulse = settings.reducedMotion ? 0.75 : 0.62 + Math.sin(t * 3.4) * 0.3;
    c.save();
    // pawprint trail along a gentle arc from cat to target
    const x0 = S.catX, y0 = 566, x1 = g.x, y1 = g.y;
    const mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 46;
    for (let i = 1; i <= 7; i++) {
      const p = i / 8, q = 1 - p;
      const px = q * q * x0 + 2 * q * p * mx + p * p * x1;
      const py = q * q * y0 + 2 * q * p * my + p * p * y1;
      const fade = settings.reducedMotion ? 0.5 : 0.24 + 0.5 * Math.abs(Math.sin(t * 2.2 - i * 0.85));
      c.globalAlpha = fade;
      c.fillStyle = '#ffe9a8';
      c.beginPath(); c.ellipse(px, py, 5.2, 4.2, 0.5, 0, 7); c.fill();
      [-6, -2, 2.4, 6.4].forEach(off => {
        c.beginPath(); c.ellipse(px + off, py - 5.6 - Math.abs(off) * 0.24, 1.9, 2.5, 0, 0, 7); c.fill();
      });
    }
    c.globalAlpha = 1;
    // breathing ring on the target
    c.strokeStyle = 'rgba(255,233,168,' + pulse + ')'; c.lineWidth = 3;
    c.beginPath(); c.arc(g.x, g.y, 34 + (settings.reducedMotion ? 0 : Math.sin(t * 3.4) * 4), 0, 7); c.stroke();
    c.strokeStyle = 'rgba(242,193,78,' + (pulse * 0.55) + ')'; c.lineWidth = 1.8;
    c.beginPath(); c.arc(g.x, g.y, 43 + (settings.reducedMotion ? 0 : Math.sin(t * 3.4) * 5), 0, 7); c.stroke();
    // label pill, kept on stage
    c.font = '600 15px Georgia, serif';
    const tw = c.measureText(g.label).width + 30;
    const lx = Math.max(10, Math.min(W - tw - 10, g.x - tw / 2));
    const ly = Math.max(58, g.y - 84);
    c.fillStyle = 'rgba(18,15,26,0.92)'; rr(lx, ly, tw, 32, 16); c.fill();
    c.strokeStyle = 'rgba(255,233,168,0.8)'; c.lineWidth = 1.6; rr(lx, ly, tw, 32, 16); c.stroke();
    text('🐾 ' + g.label, lx + tw / 2, ly + 21, '600 15px Georgia, serif', '#fdf3d8', 'center');
    c.restore();
  }

  // ---- play screen -------------------------------------------------------------
  function drawPlay(t) {
    const S = G.S;
    ART.drawScene(c, S, t);
    // the room's sealed keeper's note, until Miso finds it
    G.NOTES.forEach(n => {
      if (n.room === S.room && !S.flags[n.id]) drawNoteEnvelope(n.x, n.y, t);
    });
    // Miso, padding toward the last clicked thing — trotting, not
    // sliding. Reduced motion freezes the painted scene outright, so
    // she simply is where she was going: no glide, no trot.
    if (settings.reducedMotion) S.catX = S.catTargetX;
    else S.catX += (S.catTargetX - S.catX) * 0.045;
    const walking = Math.abs(S.catTargetX - S.catX) > 6;
    const bob = walking ? Math.abs(Math.sin(t * 9)) * 5 : 0;
    ART.drawCat(c, S.catX, 596 - bob, t, 'awake', walking ? t * 11 : null);
    if (S.room === 'cellar' && S.inv.indexOf('lantern_lit') >= 0) {
      ART.lantern(c, S.catX + 58, 548 - bob, 0.8, true, t);
      ART.glow(c, S.catX + 58, 548, 330, 'rgba(255,176,66,0.8)', 0.34);
    }
    // hotspot hover
    const hs = G.hotspots();
    hoverId = null;
    // a soft glint breathes at the corner of everything Miso can use,
    // so the room itself teaches where to click
    if (!S.modal) {
      hs.forEach((h, i) => {
        const a = 0.34 + 0.3 * Math.sin(t * 2.6 + i * 1.35);
        c.save();
        c.globalAlpha = Math.max(0.08, a);
        c.fillStyle = '#ffe9a8';
        const gx = h.x + 14, gy = h.y + 14;
        c.beginPath();
        c.moveTo(gx, gy - 7); c.lineTo(gx + 2.4, gy - 2.4); c.lineTo(gx + 7, gy);
        c.lineTo(gx + 2.4, gy + 2.4); c.lineTo(gx, gy + 7); c.lineTo(gx - 2.4, gy + 2.4);
        c.lineTo(gx - 7, gy); c.lineTo(gx - 2.4, gy - 2.4);
        c.closePath(); c.fill();
        c.restore();
      });
    }
    drawBursts();
    if (!S.modal) drawGuide(t);
    // far-off lightning, now and then, in rooms that face the storm
    if (S.room !== 'cellar') {
      const cyc = t % 17;
      if (cyc < 0.09 || (cyc > 0.16 && cyc < 0.22)) {
        c.fillStyle = 'rgba(214,228,255,' + (cyc < 0.09 ? 0.16 : 0.10) + ')';
        c.fillRect(0, 0, W, 600);
      }
    }
    if (!S.modal) {
      // smallest rect wins, so fish beats pantry, drawer beats desk
      const sorted = hs.slice().sort((a, b) => a.w * a.h - b.w * b.h);
      for (const h of sorted) {
        if (mouse.x >= h.x && mouse.x <= h.x + h.w && mouse.y >= h.y && mouse.y <= h.y + h.h) { hoverId = h.id; break; }
      }
      if (hoverId) {
        const h = hs.find(x => x.id === hoverId);
        const pulse = 0.55 + Math.sin(t * 5) * 0.25;
        c.save();
        c.strokeStyle = settings.contrast ? '#ffe600' : 'rgba(242,193,78,' + pulse + ')';
        c.lineWidth = settings.contrast ? 4 : 2.6;
        c.setLineDash([9, 7]); c.lineDashOffset = -t * 26;
        rr(h.x + 3, h.y + 3, h.w - 6, h.h - 6, 12); c.stroke();
        c.setLineDash([]);
        c.fillStyle = 'rgba(255,214,130,0.10)'; rr(h.x + 3, h.y + 3, h.w - 6, h.h - 6, 12); c.fill();
        // label pill
        c.font = '600 15.5px Georgia, serif';
        const tw = c.measureText(h.label).width + 28;
        const lx = Math.max(10, Math.min(W - tw - 10, mouse.x - tw / 2));
        const ly = Math.max(56, mouse.y - 52);
        c.fillStyle = 'rgba(18,15,26,0.92)'; rr(lx, ly, tw, 32, 16); c.fill();
        c.strokeStyle = 'rgba(242,193,78,0.65)'; c.lineWidth = 1.6; rr(lx, ly, tw, 32, 16); c.stroke();
        text(h.label, lx + tw / 2, ly + 21, '600 15.5px Georgia, serif', '#fdf3d8', 'center');
        c.restore();
        if (performance.now() - lastHoverSnd > 240) { /* hover ticks kept silent; click speaks */ }
      }
    }
    drawTopBar(t);
    drawDialogAndTray(t);
    // Toasts draw under any modal (and their clock pauses while one is
    // open — see frame()), so a clue toast never covers the journal's
    // title; it resumes, still readable, once the modal closes.
    G.tickToast();
    if (S.toast && performance.now() < S.toastUntil) {
      // toast slides gently in, holds, and fades
      const age = 2600 - (S.toastUntil - performance.now());
      const alpha = Math.min(1, age / 220, (S.toastUntil - performance.now()) / 420);
      c.save(); c.globalAlpha = Math.max(0, alpha);
      c.font = '600 16.5px Georgia, serif';
      const tw = c.measureText(S.toast).width + 40;
      const ty = 104 - (1 - Math.min(1, age / 220)) * 12;
      c.fillStyle = 'rgba(24,20,30,0.94)'; rr(640 - tw / 2, ty, tw, 38, 19); c.fill();
      c.strokeStyle = 'rgba(242,193,78,0.7)'; c.lineWidth = 1.6; rr(640 - tw / 2, ty, tw, 38, 19); c.stroke();
      text('✦ ' + S.toast, 640, ty + 24, '600 16.5px Georgia, serif', '#fdf3d8', 'center');
      c.restore();
    }
    if (S.modal === 'code') drawCode();
    else if (S.modal === 'books') drawBooks();
    else if (S.modal === 'valves') drawValves();
    else if (S.modal === 'flags') drawFlags(t);
    else if (S.modal === 'weights') drawWeights();
    else if (S.modal === 'lens') drawLens(t);
    else if (S.modal === 'logbook') drawLogbook();
    else if (S.modal === 'hint') drawHint();
    else if (S.modal === 'help') drawHelp();
    else if (S.modal === 'journal') drawJournal();
    else if (S.modal === 'map') drawMap(t);
    else if (S.modal === 'signal') drawSignal(t);
    else if (S.modal === 'settings') drawSettings();
    // room-transition fade: the storm blinks, and Miso is elsewhere
    if (S.fadeT0 && !settings.reducedMotion) {
      const fp = (performance.now() - S.fadeT0) / 480;
      if (fp < 1) {
        c.fillStyle = 'rgba(5,7,16,' + (0.88 * (1 - fp)) + ')';
        c.fillRect(0, 0, W, 600);
      }
    }
  }

  function drawTopBar(t) {
    const S = G.S;
    const g = c.createLinearGradient(0, 0, 0, 52);
    g.addColorStop(0, 'rgba(14,12,24,0.94)'); g.addColorStop(1, 'rgba(14,12,24,0.78)');
    c.fillStyle = g; c.fillRect(0, 0, W, 52);
    c.fillStyle = 'rgba(242,193,78,0.5)'; c.fillRect(0, 52, W, 1.6);
    text('✦ ' + G.ROOM_NAMES[S.room], 20, 34, '700 20px Georgia, serif', '#fdf3d8');
    // objective, centred in the free span between the room name (ends
    // ~x=212) and the star counter (starts ~x=770): 540px wide, which
    // holds every objective even at big-text size; shrink the font a
    // little before ever truncating, so big-text players read it whole
    let obj = G.objective(), objSize = fs(15.5);
    c.font = 'italic ' + objSize + 'px Georgia, serif';
    while (c.measureText(obj).width > 478 && objSize > 12.5) {
      objSize -= 0.6; c.font = 'italic ' + objSize + 'px Georgia, serif';
    }
    while (c.measureText(obj).width > 478 && obj.length > 10) obj = obj.slice(0, -2);
    if (obj !== G.objective()) obj += '…';
    text(obj, 466, 30, 'italic ' + objSize + 'px Georgia, serif', settings.contrast ? '#ffffff' : '#c9d4ee', 'center');
    // progress pips: one per stage of the night, filled as Miso advances
    const total = G.stageCount, cur = S.flags.lampLit ? total : G.stageIndex;
    for (let i = 0; i < total; i++) {
      const px = 466 - (total - 1) * 9 + i * 18;
      c.fillStyle = i < cur ? '#f2c14e' : (i === cur ? 'rgba(255,233,168,0.95)' : 'rgba(201,212,238,0.32)');
      c.beginPath(); c.arc(px, 44, i === cur ? 3.6 : 2.7, 0, 7); c.fill();
    }
    text('✦ ' + G.starsFound() + '/5', 742, 34, '600 16px Georgia, serif', '#f2c14e', 'center');
    text('⏱ ' + fmtTime(G.elapsedMs()), 800, 34, '600 17px Georgia, serif', '#f2c14e', 'center');
    // While a puzzle modal is open the top bar steps aside (Sound stays
    // live): Hint/Help must not yank the modal away mid-puzzle.
    button(834, 8, 64, 36, '🗺 Map',
      () => { S.modal = 'map'; AU.page(); }, { fontSize: 13.5, disabled: !!S.modal });
    button(902, 8, 92, 36, '📓 Clues ' + G.cluesFound() + '/' + G.CLUES.length,
      () => { S.modal = 'journal'; AU.page(); }, { fontSize: 13, disabled: !!S.modal });
    button(998, 8, 72, 36, '💡 Hint', () => { S.modalData = G.nextHint(); S.modal = 'hint'; AU.click(); }, { fontSize: 14, disabled: !!S.modal });
    button(1074, 8, 86, 36, AU.muted ? '🔇 Muted' : '🔊 Sound', () => { AU.unlock(); AU.toggleMute(); }, { fontSize: 14 });
    button(1164, 8, 102, 36, '? Help', () => { S.modal = 'help'; AU.click(); }, { fontSize: 14, disabled: !!S.modal });
  }

  function drawDialogAndTray(t) {
    const S = G.S;
    // Dialog strip (600–664, tray below it). The longest lines — a
    // keeper's note with the all-five suffix, the signal chart — run
    // ~370 characters, which is three lines in real Georgia at reading
    // size; a fixed size/offset let the tray paint over the last line.
    // So measure first: take the largest size that fits two lines
    // under the MISO label, else three lines beside it (label inline,
    // text indented), shrinking only as far as needed. Every layout
    // keeps its last baseline above 656, clear of the tray.
    let picked = null;
    for (const base of [16, 14.5, 13.5, 12.5, 11.5]) {
      const font = fs(base) + 'px Georgia, serif';
      const two = wrappedLines(S.dialog, 1096, font);
      if (two.length <= 2) { picked = { font, lines: two, three: false }; break; }
      if (base <= 13.5) {
        const three = wrappedLines(S.dialog, 1042, font);
        if (three.length === 3) { picked = { font, lines: three, three: true }; break; }
      }
    }
    if (!picked) { // longer than anything Miso says today: smallest
      // size, three-line layout, strip grows up over the floorboards
      const font = fs(11.5) + 'px Georgia, serif';
      picked = { font, lines: wrappedLines(S.dialog, 1042, font), three: true };
    }
    const n = picked.lines.length;
    const lineH = settings.bigText ? 17.5 : 17;
    const firstY = picked.three ? 656 - (n - 1) * lineH
      : (n === 1 ? 646 : (settings.bigText ? 638 : 640));
    const top = Math.min(600, (picked.three ? firstY : 622) - 20);
    const g = c.createLinearGradient(0, top, 0, 664);
    g.addColorStop(0, 'rgba(18,15,28,0.96)'); g.addColorStop(1, 'rgba(18,15,28,0.92)');
    c.fillStyle = g; c.fillRect(0, top, W, 664 - top);
    c.fillStyle = 'rgba(242,193,78,0.55)'; c.fillRect(0, top, W, 1.6);
    text('MISO', 22, picked.three ? firstY : 622, '700 13px Georgia, serif', '#f2c14e');
    c.font = picked.font;
    c.fillStyle = settings.contrast ? '#ffffff' : '#f3ecd9';
    c.textAlign = 'left';
    picked.lines.forEach((line, i) => {
      c.fillText(line, picked.three ? 72 : 22,
        firstY + i * (picked.three || settings.bigText ? lineH : 18.5));
    });
    // Petting Miso is always available (except mid-puzzle): morale,
    // hearts, and her ears swivelling back to the objective.
    button(1136, 610, 130, 44, '🐾 Pet Miso' + (S.petCount ? ' ×' + S.petCount : ''),
      () => { AU.unlock(); G.petMiso(); }, { fontSize: 14, disabled: !!S.modal });
    // inventory tray
    c.fillStyle = '#14111f'; c.fillRect(0, 664, W, 56);
    c.fillStyle = 'rgba(242,193,78,0.35)'; c.fillRect(0, 664, W, 1.4);
    text('Satchel', 22, 698, 'italic 15px Georgia, serif', '#9fb0d8');
    if (!S.inv.length) text('— empty, for now. Click glowing places to explore. —', 96, 698, 'italic 15px Georgia, serif', 'rgba(159,176,216,0.75)');
    S.inv.forEach((id, i) => {
      const x = 96 + i * 118, y = 668;
      const sel = S.selected === id;
      const hov = mouse.x >= x && mouse.x <= x + 108 && mouse.y >= y && mouse.y <= y + 48;
      c.fillStyle = sel ? 'rgba(242,193,78,0.24)' : (hov ? 'rgba(255,240,210,0.12)' : 'rgba(255,240,210,0.05)');
      rr(x, y, 108, 48, 10); c.fill();
      c.strokeStyle = sel ? '#f2c14e' : 'rgba(242,193,78,0.35)'; c.lineWidth = sel ? 2.4 : 1.4;
      rr(x, y, 108, 48, 10); c.stroke();
      itemIcon(id, x + 27, y + 25, 0.62, t);
      const name = G.ITEMS[id].name;
      c.font = '600 12.5px Georgia, serif';
      const words = name.split(' ');
      if (c.measureText(name).width <= 58) text(name, x + 52, y + 29, '600 12.5px Georgia, serif', '#f3e8cf');
      else { text(words[0], x + 52, y + 22, '600 12.5px Georgia, serif', '#f3e8cf'); text(words.slice(1).join(' '), x + 52, y + 37, '600 12.5px Georgia, serif', '#f3e8cf'); }
      text(String(i + 1), x + 98, y + 15, '11px Georgia, serif', 'rgba(201,212,238,0.7)', 'center');
      buttons.push({ x, y, w: 108, h: 48, fn: () => { if (!S.modal) G.useItem(id); } });
    });
    // accessibility + restart, far right
    button(1032, 672, 112, 40, '⚙ Access', () => { S.modal = 'settings'; AU.click(); }, { fontSize: 14, disabled: !!S.modal });
    button(1152, 672, 112, 40, '↻ Restart', () => { if (confirm('Start the night over? Miso will forget everything (the ship will not mind).')) G.newGame(); }, { fontSize: 14, disabled: !!S.modal });
  }

  // ---- input ---------------------------------------------------------------------
  function toGame(ev) {
    const r = cv.getBoundingClientRect();
    const cx = (ev.touches && ev.touches[0] ? ev.touches[0].clientX : ev.clientX);
    const cy = (ev.touches && ev.touches[0] ? ev.touches[0].clientY : ev.clientY);
    return { x: (cx - r.left) * W / r.width, y: (cy - r.top) * H / r.height };
  }
  cv.addEventListener('mousemove', ev => { mouse = toGame(ev); });
  cv.addEventListener('click', ev => {
    AU.unlock();
    mouse = toGame(ev);
    const S = G.S;
    // buttons first (modals draw last, so their buttons are last: search reverse,
    // but lens rings need innermost priority — they carry .ring, smaller first)
    const ringBtns = buttons.filter(b => b.ring !== undefined);
    if (S.modal === 'lens' && ringBtns.length) {
      const hit = ringBtns.filter(b => mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h)
        .sort((a, b) => a.ring - b.ring)[0];
      if (hit) { hit.fn(); return; }
    }
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      if (b.ring !== undefined) continue;
      if (mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h) { b.fn(); return; }
    }
    if (S.screen !== 'play' || S.modal) return;
    const hs = G.hotspots().slice().sort((a, b) => a.w * a.h - b.w * b.h);
    for (const h of hs) {
      if (mouse.x >= h.x && mouse.x <= h.x + h.w && mouse.y >= h.y && mouse.y <= h.y + h.h) {
        S.catTargetX = Math.max(70, Math.min(1210, h.x + h.w / 2));
        if (S.selected) G.useSelectedOn(h.id); else G.act(h.id);
        return;
      }
    }
    // clicked bare floor: Miso pads there
    if (mouse.y > 430 && mouse.y < 600) { S.catTargetX = Math.max(70, Math.min(1210, mouse.x)); AU.step(); }
  });
  window.addEventListener('keydown', ev => {
    const S = G.S;
    AU.unlock();
    if (ev.key === 'Escape') { S.modal = null; S.selected = null; return; }
    if (ev.key === 'm' || ev.key === 'M') { AU.toggleMute(); return; }
    if (S.screen === 'title' && (ev.key === 'Enter' || ev.key === ' ')) {
      // Enter/Space means "go" — with a save on file that is Continue,
      // never a silent wipe. New game stays an explicit button click.
      ev.preventDefault();
      if (S.modal) return;
      if (G.hasSave()) { if (G.load()) AU.meow(); }
      else { G.newGame(); AU.meow(); }
      return;
    }
    if (S.screen !== 'play') return;
    if (S.modal === 'code' && /^[0-9]$/.test(ev.key)) { G.codeDigit(ev.key); return; }
    if (S.modal === 'code' && ev.key === 'Backspace') { ev.preventDefault(); G.codeBackspace(); return; }
    if (S.modal === 'signal' && (ev.key === 's' || ev.key === 'S' || ev.key === '.')) { G.signalPress('short'); return; }
    if (S.modal === 'signal' && (ev.key === 'l' || ev.key === 'L' || ev.key === '-')) { G.signalPress('long'); return; }
    if ((ev.key === 'j' || ev.key === 'J') && (!S.modal || S.modal === 'journal')) {
      S.modal = S.modal === 'journal' ? null : 'journal'; AU.page(); return;
    }
    if ((ev.key === 'p' || ev.key === 'P') && (!S.modal || S.modal === 'map')) {
      S.modal = S.modal === 'map' ? null : 'map'; AU.page(); return;
    }
    if ((ev.key === 'c' || ev.key === 'C') && !S.modal) { G.petMiso(); return; }
    if (S.modal) return;
    if (ev.key === 'h' || ev.key === 'H') { S.modalData = G.nextHint(); S.modal = 'hint'; return; }
    if (/^[1-9]$/.test(ev.key)) {
      const id = S.inv[Number(ev.key) - 1];
      if (id) G.useItem(id);
      return;
    }
    const nav = {
      study: { ArrowRight: 'toKitchen', ArrowUp: 'lampdoor' },
      kitchen: { ArrowLeft: 'toStudy', ArrowDown: 'hatch' },
      cellar: { ArrowRight: 'toKitchenUp', ArrowUp: 'toKitchenUp' },
      watch: { ArrowLeft: 'toStudyDown', ArrowDown: 'toStudyDown', ArrowUp: 'ironhatch', ArrowRight: 'ironhatch' },
      lamp: { ArrowLeft: 'toWatchDown', ArrowDown: 'toWatchDown' }
    };
    const dest = nav[S.room] && nav[S.room][ev.key];
    if (dest) { ev.preventDefault(); G.act(dest); }
  });

  // ---- screenshot poses (?shot=1..4): real states, posed for the maker ------------
  const shot = new URLSearchParams(location.search).get('shot');
  if (shot) {
    G.newGame();
    const S = G.S;
    S.elapsedBefore = 272000; S.startedAt = Date.now();
    if (shot === '1') {
      // the title panorama itself: tower, sweeping beam, ship, Miso
      S.screen = 'title'; S.room = 'study'; S.catX = S.catTargetX = 640;
      try {
        localStorage.removeItem('miso-lighthouse-save-v1');
        localStorage.removeItem(BEST_KEY);
      } catch (e) { /* ignore */ }
      mouse = { x: 640, y: 574 };
    } else if (shot === '2') {
      S.room = 'kitchen'; S.catX = S.catTargetX = 700;
      S.inv = ['matches', 'cloth', 'crank'];
      Object.assign(S.flags, { drawerOpen: true, matchesTaken: true, rugLifted: true, clothTaken: true, bookcaseOpen: true, crankTaken: true, note_study: true });
      G.say('The gull Biscuit holds an iron key in its beak and regards Miso the way bankers regard weather. It wants paying. In fish, obviously. (A sealed keeper’s note glints by the herbs.)');
      mouse = { x: 1030, y: 300 };
    } else if (shot === '3') {
      S.room = 'watch'; S.catX = S.catTargetX = 512;
      S.inv = ['matches', 'cloth', 'crank', 'lantern_lit', 'oilcan_full', 'wick'];
      S.weights = [3];
      Object.assign(S.flags, { drawerOpen: true, matchesTaken: true, bookcaseOpen: true, crankTaken: true, clothTaken: true, lanternTaken: true, lanternLit: true, fishTaken: true, gullGone: true, ironKeyTaken: true, oilCanTaken: true, valvesSolved: true, wickCrateOpen: true, wickTaken: true, lampDoorOpen: true, star_study: true, star_kitchen: true, note_study: true, note_kitchen: true, note_cellar: true, visited_study: true, visited_kitchen: true, visited_cellar: true, visited_watch: true, clue_clock: true, clue_logbook: true, clue_painting: true, clue_gull: true, clue_chalk: true });
      S.petCount = 3;
      G.say('The keeper’s map: every room’s work ticked off, stars found or still glinting — and Miso pads straight to any room she has opened.');
      S.modal = 'map';
      mouse = { x: 470, y: 300 };
    } else if (shot === '4') {
      S.room = 'lamp'; S.catX = S.catTargetX = 380;
      S.inv = ['matches'];
      S.lens = [0, 0, 0]; S.crankTurns = 3; S.weights = [3, 5];
      Object.assign(S.flags, { lampDoorOpen: true, signalOpen: true, winchTaken: true, winchIn: true, hatchOpen: true, lensClean: true, lensAligned: true, lampOiled: true, wickIn: true, crankIn: true, crankCharged: true, lampLit: true, star_study: true, star_kitchen: true, star_cellar: true, star_watch: true, clue_flash: true, clue_clock: true, clue_logbook: true, clue_painting: true, clue_gull: true, clue_chalk: true, clue_chart: true, clue_plaque: true });
      S.finishedMs = 512000;
      S.signalSeq = ['short'];
      S.signalFlashUntil = performance.now() + 60000;
      G.say('The lamp burns — and out on the water the mail ship blinks her lamp, waiting. Short, short, long: “we see you, come home.” Miso’s paw is on the shutter.');
      S.modal = 'signal';
      mouse = { x: 640, y: 300 };
    }
  }

  // Hidden test hook (not in the README): lets the maker verify a full solve.
  window.__game = G;
  window.__solve = function () {
    G.newGame();
    const steps = [
      () => { for (let i = 0; i < 5; i++) G.petMiso(); },
      () => G.act('logbook'), () => { G.S.modal = null; },
      () => G.act('drawer'), () => { G.codeDigit('7'); G.codeDigit('4'); G.codeDigit('2'); },
      () => G.act('drawer'), () => G.act('fireplace'), () => G.act('note_study'),
      () => G.act('rug'), () => G.act('rug'),
      () => G.act('bookcase'),
      () => { G.bookPress('teal'); G.bookPress('amber'); G.bookPress('crimson'); G.bookPress('violet'); },
      () => G.act('bookcase'), () => G.act('toKitchen'),
      () => G.act('note_kitchen'),
      () => G.act('fish'), () => G.act('oilcan'), () => G.act('lantern'), () => G.act('gull'),
      () => G.act('hatch'), () => G.act('note_cellar'),
      () => G.act('valves'),
      () => { G.valvePress('sea'); G.valvePress('sun'); G.valvePress('rose'); },
      () => G.act('barrel'), () => G.act('wickcrate'), () => G.act('wickcrate'),
      () => G.act('toKitchenUp'), () => G.act('toStudy'),
      () => G.act('star_study'),
      () => G.act('lampdoor'), () => G.act('lampdoor'), () => G.act('note_watch'),
      () => G.act('signalchart'), () => G.act('flaglocker'),
      () => { G.flagPress('wave'); G.flagPress('moon'); G.flagPress('star'); },
      () => G.act('flaglocker'), () => G.act('winch'), () => G.act('winch'),
      () => { G.toggleWeight(3); G.toggleWeight(5); G.pullWinch(); },
      () => G.act('ironhatch'), () => G.act('note_lamp'),
      () => G.act('lens'), () => G.act('lens'),
      () => { for (let r = 0; r < 3; r++) while (G.S.lens[r] !== 0) G.lensRing(r); },
      () => { G.S.modal = null; },
      () => G.act('pedestal'), () => G.act('crankSocket'),
      () => G.act('crankSocket'), () => G.act('crankSocket'), () => G.act('crankSocket'),
      () => G.act('lens'),
      // epilogue: a wrong flash first (must reset, not trap), then the answer
      () => G.signalPress('long'),
      () => { G.signalPress('short'); G.signalPress('short'); G.signalPress('long'); }
    ];
    steps.forEach(fn => fn());
    return {
      lampLit: !!G.S.flags.lampLit, signalDone: !!G.S.flags.signalDone,
      room: G.S.room, inv: G.S.inv.slice(),
      stars: G.starsFound(), clues: G.cluesFound(), notes: G.notesFound(),
      achievements: G.achievementsEarned().map(a => a.id),
      dialog: G.S.dialog
    };
  };

  function frame(now) {
    // Reduced motion freezes the painted world's clock (rain, mist, beam
    // sweep, Miso's fidgets); UI timing — toasts, flashes — stays real.
    const t = settings.reducedMotion ? 12.34 : (now - t0) / 1000;
    buttons = [];
    const S = G.S;
    // A toast hidden under a modal keeps its remaining time instead of
    // expiring unseen behind the panel.
    if (S.modal && S.toast && now < S.toastUntil && lastFrameAt) {
      S.toastUntil += Math.min(100, now - lastFrameAt);
    }
    lastFrameAt = now;
    S.settings = settings;
    if (S.screen === 'title') drawTitle(t);
    else if (S.screen === 'win') drawWin(t);
    else drawPlay(t);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
