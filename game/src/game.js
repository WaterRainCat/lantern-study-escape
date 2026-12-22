// game.js — the escape itself: rooms, hotspots, inventory, nine linked
// puzzles, tiered hints, hidden brass stars, achievements, save/load.
// Rendering lives in art.js + main.js; this file only decides what is
// true and what Miso says about it.
//
// The chain (every clue is findable in the rooms, nothing is guesswork):
//  1. Drawer code 742 — the stopped clock + the keeper's logbook.
//  2. Bookcase order teal→amber→crimson→violet — the harbour painting.
//  3. Damp matches dried at the fireplace → light the kitchen lantern.
//  4. Sardine for the seagull → the iron key to the stair door.
//  5. Cellar valves "sea, sun, rose" → fill the oil can; wick in the crate.
//  6. Watch-room signal flags wave→moon→star — the harbour signal chart
//     opens the flag locker and its iron winch handle.
//  7. Counterweight basket loaded to exactly eight stone, winch pulled →
//     the iron hatch to the lamp room rises.
//  8. Lens notches aligned to the top marker; soot wiped with the rug cloth.
//  9. Oil + wick + crank wound three turns + a dry match → the lamp relights.
// 10. Epilogue: answer the mail ship with the shutter — short, short, long,
//     the harbour's "we see you, come home" — for the last achievement.
// Plus five brass stars, one glinting in each room, and a clue journal
// (J) that keeps every clue Miso has actually read, for cats who look.
(function () {
  'use strict';
  const A = () => window.LS.audio;

  const ITEMS = {
    cloth:        { name: 'Lens cloth',   desc: 'Soft chamois, folded under the rug. Smells of polish and secrets.' },
    matches_damp: { name: 'Damp matches', desc: 'A red matchbox, soaked through. These will only hiss — they need drying.' },
    matches:      { name: 'Dry matches',  desc: 'Dry, rattling, ready. One good strike is all Miso needs. (Several, ideally.)' },
    fish:         { name: 'Sardine',      desc: 'One brave sardine from the pantry tin. Currency, in seagull economics.' },
    oilcan_empty: { name: 'Empty oil can',desc: 'The keeper’s oil can, light as a feather. It wants filling in the cellar.' },
    oilcan_full:  { name: 'Full oil can', desc: 'Heavy and golden. Lamp oil, ready for the great lamp upstairs.' },
    lantern_off:  { name: 'Oil lantern',  desc: 'A sturdy storm lantern, unlit. The cellar would fear it, lit.' },
    lantern_lit:  { name: 'Lit lantern',  desc: 'Warm, steady, brave. The dark downstairs has nowhere to hide now.' },
    iron_key:     { name: 'Iron key',     desc: 'Heavy, cold, faintly fishy. It fits the lamp-room stair door.' },
    crank:        { name: 'Crank handle', desc: 'A square-shafted crank from the secret shelf. Something upstairs is missing this.' },
    wick:         { name: 'New wick',     desc: 'A coiled cotton wick from the cellar crate, crisp and clean.' },
    winch_handle: { name: 'Winch handle', desc: 'A heavy iron handle from the signal-flag locker. It fits the watch-room winch that raises the lamp hatch.' }
  };

  function freshState() {
    return {
      screen: 'title',           // title | play | win
      room: 'study',
      inv: [], selected: null,
      flags: {},
      lens: [3, 6, 2],           // notch positions, 0 = pointing up (solved)
      crankTurns: 0,
      weights: [],               // counterweight stones currently in the basket
      codeEntry: '', bookSeq: [], valveSeq: [], flagSeq: [], signalSeq: [],
      signalFlashUntil: 0,      // performance.now() until the shutter flash fades
      settings: { bigText: false, contrast: false, reducedMotion: false },
      dialog: '', dialogQueue: [],
      hintsUsed: 0, hintTier: {}, moves: 0, petCount: 0,
      startedAt: 0, elapsedBefore: 0, finishedMs: 0,
      catX: 640, catTargetX: 640,
      modal: null,               // code | books | valves | flags | weights | lens | logbook | hint | help | journal | signal | settings
      modalData: null,
      toast: '', toastUntil: 0, toastQueue: [],
      bursts: [],                // sparkle celebrations {x, y, t0, color}
      fadeT0: 0                  // room-transition fade start (performance.now)
    };
  }

  let S = freshState();

  function say(text) { S.dialog = text; }
  // Toasts queue instead of stomping each other: a pickup and the
  // achievement it earns both get their moment on screen.
  function toast(text) {
    const now = performance.now();
    if (S.toast && now < S.toastUntil) { S.toastQueue.push(text); return; }
    S.toast = text; S.toastUntil = now + 2600;
  }
  function tickToast() {
    if (S.toastQueue.length && performance.now() >= S.toastUntil) {
      S.toast = S.toastQueue.shift();
      S.toastUntil = performance.now() + 2600;
    }
  }
  // A little shower of sparks where a puzzle just gave way. main.js
  // animates and prunes these; game.js only says where and what colour.
  function burst(x, y, color, kind) {
    S.bursts.push({ x: x, y: y, t0: performance.now(), color: color || '#ffd98a', kind: kind || 'spark' });
    if (S.bursts.length > 6) S.bursts.shift();
  }

  // ---- achievements & brass stars -------------------------------------------
  // Both live in S.flags as plain booleans (ach_* / star_*), so old saves
  // validate unchanged and a star found last visit stays found.
  const ACHIEVEMENTS = [
    { id: 'ach_drawer',  icon: '🕰', title: 'The 7:42 Club' },
    { id: 'ach_books',   icon: '📚', title: 'Secret Keeper' },
    { id: 'ach_gull',    icon: '🪶', title: 'Gull Negotiator' },
    { id: 'ach_valves',  icon: '🎡', title: 'Sea, Sun, Rose' },
    { id: 'ach_flags',   icon: '🚩', title: 'Flag Reader' },
    { id: 'ach_hatch',   icon: '⚖',  title: 'Counterweight Cat' },
    { id: 'ach_lens',    icon: '🔭', title: 'The True Line' },
    { id: 'ach_stars',   icon: '✦',  title: 'Five Brass Stars' },
    { id: 'ach_journal', icon: '📓', title: 'Every Clue Kept' },
    { id: 'ach_lamp',    icon: '🗼', title: 'Keeper of the Light' },
    { id: 'ach_signal',  icon: '🔦', title: 'Answer in Light' },
    { id: 'ach_pet',     icon: '🐾', title: 'Certified Good Cat' },
    { id: 'ach_notes',   icon: '✉',  title: 'Letters by Lamplight' }
  ];
  // ---- the keeper's notes ---------------------------------------------------
  // Five sealed notes, one tucked away in each room, written over the
  // years for a cat who might one night be on duty alone. Pure story —
  // no puzzle needs them — but together they tell who the keeper is,
  // who the gull is, and whose light Miso is really keeping. Flags
  // note_* are plain booleans, so old saves carry them unchanged.
  const NOTES = [
    { id: 'note_study', room: 'study', x: 850, y: 448,
      title: 'Note I — by the fireplace',
      text: '“For Miso, in case of a dark lamp: you already know this house better than I do. The drawer, the painting, the gull — I have left you a trail of small certainties. Follow them in order and do not nap until the beam turns. — K.”' },
    { id: 'note_kitchen', room: 'kitchen', x: 62, y: 100,
      title: 'Note II — behind the herbs',
      text: '“The gull is called Biscuit. She has stolen four keys, one wedding ring and my dignity, in that order. She is not wicked, only transactional. One sardine, held out politely, settles all accounts. — K.”' },
    { id: 'note_cellar', room: 'cellar', x: 536, y: 104,
      title: 'Note III — above the crates',
      text: '“My father chalked the valve order on this wall in 1962 and made me recite it before supper. Sea, sun, rose. I have kept his chalk, his oil can, and — on the evidence of tonight — his habit of trusting a cat with the light. — K.”' },
    { id: 'note_watch', room: 'watch', x: 82, y: 462,
      title: 'Note IV — under the coat pegs',
      text: '“The mail ship is the Wren, out of Greyharbour, and her captain flashes the home signal even in clear weather, out of superstition and affection. Wave, moon, star. Answer her kindly; she worries. — K.”' },
    { id: 'note_lamp', room: 'lamp', x: 166, y: 164,
      title: 'Note V — taped to the glass',
      text: '“If you are reading this by lamplight, the lamp is lit and I am very proud. If you are reading it in the dark: oil, wick, crank, match — then short, short, long, so the Wren knows she is seen. You were always the keeper, Miso. I just kept the house. — K.”' }
  ];
  function notesFound() { return NOTES.filter(n => S.flags[n.id]).length; }
  // ---- clue journal ---------------------------------------------------------
  // Every clue Miso actually reads is kept here (flags clue_*), so a player
  // who found the painting an hour ago can re-read its order without
  // trekking back. Progress flags also count as "known" — a save from
  // before the journal existed opens with the clues it must have used.
  const CLUES = [
    { id: 'clue_clock', icon: '🕰', title: 'The stopped clock', room: 'in the study',
      text: 'The clock stopped at 7:42 — the minute the lamp died. Three brass wheels, three numbers.',
      known: f => f.drawerOpen },
    { id: 'clue_logbook', icon: '📖', title: 'The keeper’s logbook', room: 'on the study desk',
      text: '“Dry the matches, light the lantern, mind the gull.” Every secret in the house is pointed at, none is spelled out.',
      known: f => f.drawerOpen },
    { id: 'clue_painting', icon: '🖼', title: 'Four harbour lanterns', room: 'on the study wall',
      text: 'The painting hangs its lanterns teal → amber → crimson → violet. The bookcase keeps its secret in those colours.',
      known: f => f.bookcaseOpen },
    { id: 'clue_gull', icon: '🪶', title: 'Gull economics', room: 'on the kitchen sill',
      text: 'The gull holds the iron key and wants paying. In fish, obviously. The pantry tin provides.',
      known: f => f.gullGone },
    { id: 'clue_chalk', icon: '✏️', title: 'The cellar chalk', room: 'on the cellar wall',
      text: '“First the sea, then the sun, then the rose.” Teal, amber, crimson — the valves, in that order.',
      known: f => f.valvesSolved },
    { id: 'clue_chart', icon: '🚩', title: 'The home signal', room: 'on the watch-room chart',
      text: 'Wave → moon → star: “harbour, we are coming home.” The flag locker’s latch knows that order.',
      known: f => f.signalOpen },
    { id: 'clue_plaque', icon: '⚖', title: 'The brass plaque', room: 'by the iron hatch',
      text: '“Counterweight: eight stone, no more, no less.” Three and five make eight. The hatch is proud.',
      known: f => f.hatchOpen },
    { id: 'clue_flash', icon: '🔦', title: 'Answer in light', room: 'in the signal chart’s small print',
      text: 'When the lamp burns again, answer the ship with the shutter: short, short, long — “we see you, come home.”',
      known: f => f.signalDone }
  ];
  function clueFound(clue) { return !!(S.flags[clue.id] || clue.known(S.flags)); }
  function cluesFound() { return CLUES.filter(clueFound).length; }
  function noteClue(id) {
    if (S.flags[id]) return;
    const clue = CLUES.find(x => x.id === id);
    S.flags[id] = true;
    if (clue) toast('Clue kept 📓 ' + clue.title + ' (' + cluesFound() + '/' + CLUES.length + ') — press J');
    if (cluesFound() >= CLUES.length) unlock('ach_journal');
  }
  const STAR_ROOMS = ['study', 'kitchen', 'cellar', 'watch', 'lamp'];
  function starsFound() { return STAR_ROOMS.filter(r => S.flags['star_' + r]).length; }
  function achievementsEarned() { return ACHIEVEMENTS.filter(a => S.flags[a.id]); }
  function unlock(id) {
    if (S.flags[id]) return;
    S.flags[id] = true;
    const a = ACHIEVEMENTS.find(x => x.id === id);
    if (a) { toast('Achievement: ' + a.icon + ' ' + a.title); if (A().star) A().star(); }
  }
  function has(id) { return S.inv.indexOf(id) >= 0; }
  function give(id) {
    if (!has(id)) S.inv.push(id);
    A().pickup(); toast('Picked up: ' + ITEMS[id].name);
  }
  function remove(id) {
    S.inv = S.inv.filter(x => x !== id);
    if (S.selected === id) S.selected = null;
  }
  function swap(oldId, newId) { remove(oldId); if (!has(newId)) S.inv.push(newId); }

  // ---- objective / hints ---------------------------------------------------
  // Ordered stages; the first unsatisfied one is "what now". Each stage has
  // three hint tiers: a nudge, a pointer, and the plain answer.
  const STAGES = [
    { done: s => s.flags.drawerOpen, objective: 'The lamp is out, a ship is coming. Start at the desk.',
      hints: ['The desk drawer has three brass wheels. Somewhere in this room, three numbers are waiting.',
              'The clock stopped at a very particular time, and the logbook explains why it matters.',
              'Read the logbook on the desk, look at the stopped clock (7:42), then enter 7-4-2 on the drawer.'] },
    { done: s => has('matches') || has('matches_damp') || s.flags.lanternLit,
      objective: 'Open the drawer and take what the keeper left inside.',
      hints: ['The drawer is open. Take what is inside — Miso has paws, not pockets, but still.',
              'Click the matchbox in the open drawer.',
              'Click the red MATCHES box in the drawer to take the damp matches.'] },
    { done: s => has('matches') || s.flags.lanternLit,
      objective: 'The matches are soaked. Dry them somewhere warm.',
      hints: ['Wet matches only hiss. This room has one reliably warm place.',
              'The fireplace embers are still glowing. Take the matches there.',
              'Click the fireplace in the study — the embers dry the matchbox.'] },
    { done: s => s.flags.bookcaseOpen,
      objective: 'Something hides in the bookcase. The painting knows.',
      hints: ['Four harbour lanterns hang in the painting, in a deliberate order. The bookcase has four special books.',
              'Click the bookcase, then press the coloured books in the painting’s order: left to right.',
              'Bookcase order: teal, amber, crimson, violet — exactly as the lanterns hang in the painting.'] },
    { done: s => has('crank') || s.flags.crankIn,
      objective: 'Take what the secret shelf was hiding.',
      hints: ['The secret shelf is open at the bottom of the bookcase.',
              'Click the crank handle in the compartment.',
              'Click the crank handle in the secret shelf to take it.'] },
    { done: s => has('lantern_lit') || s.flags.lanternLit,
      objective: 'Fetch and light the kitchen lantern for the cellar.',
      hints: ['A lantern waits on the kitchen table (→ from the study). It needs a dry match.',
              'Take the lantern in the kitchen, then click it again — or use the matches on it — to light it.',
              'Kitchen: click the lantern to take it, click it in your inventory / on the table again to light it with a dry match.'] },
    { done: s => has('iron_key') || s.flags.lampDoorOpen,
      objective: 'The stair door needs its iron key. A gull has it.',
      hints: ['The gull on the kitchen sill is holding something shiny. Gulls can be bribed.',
              'There is a sardine in the pantry tin. Trade fish for key.',
              'Take the sardine from the pantry shelf, then click the seagull to trade it for the iron key.'] },
    { done: s => has('oilcan_full') || s.flags.lampOiled,
      objective: 'Fill the oil can in the cellar. Read the chalk.',
      hints: ['Take the empty oil can from the pantry, go down the cellar hatch with your lit lantern.',
              'The chalk says: first the sea, then the sun, then the rose. Those are valve colours.',
              'Cellar: click the barrel, turn valves teal (sea) → amber (sun) → crimson (rose), then click the barrel again with the oil can to fill it.'] },
    { done: s => has('wick') || s.flags.wickIn,
      objective: 'A lamp needs a wick. The crates are labelled.',
      hints: ['One crate in the cellar is labelled with exactly what you need.',
              'Open the WICKS crate, then take the coiled wick.',
              'Cellar: click the WICKS crate to open it, click again to take the new wick.'] },
    { done: s => s.flags.lampDoorOpen,
      objective: 'Unlock the stair door and climb to the watch room.',
      hints: ['You have the iron key. The locked door is in the study, under its sign.',
              'Click the LAMP ROOM door in the study to unlock it, then click again to climb to the watch room.',
              'Study: click the lamp-room door (iron key unlocks it), click again to go up to the watch room.'] },
    { done: s => s.flags.signalOpen || has('winch_handle') || s.flags.hatchOpen,
      objective: 'The hatch is shut. The flag locker holds the handle.',
      hints: ['The flag locker wants the harbour signal, in order. The chart on the watch-room wall spells it out in pictures.',
              'Read the signal chart, then click the locker and press its flags in the chart’s order.',
              'Signal chart order: wave → moon → star. Click the flag locker and press those three flags.'] },
    { done: s => has('winch_handle') || s.flags.winchIn || s.flags.hatchOpen,
      objective: 'Take the iron winch handle from the open flag locker.',
      hints: ['The locker is open. Something heavy and iron glints among the flags.',
              'Click the open locker again to take the winch handle.',
              'Click the flag locker to take the iron winch handle.'] },
    { done: s => s.flags.hatchOpen,
      objective: 'Seat the handle, load the basket, raise the hatch.',
      hints: ['The brass plaque by the hatch names the exact load the counterweight wants — no more, no less.',
              'Click the winch to seat the handle, then choose iron weights that add up to the plaque’s number.',
              'Winch: seat the handle, load weights totalling exactly 8 stone (3 + 5), then pull the winch.'] },
    { done: s => s.flags.lensClean,
      objective: 'The lens is sooty. Something soft hides in the study.',
      hints: ['Soot eats light. Miso hid something soft and polish-smelling under the rug, long ago.',
              'Click the study rug to lift its corner and take the lens cloth, then wipe the lens.',
              'Study rug → take the lens cloth. Lamp room: click the lens to wipe it clean.'] },
    { done: s => s.flags.lensAligned,
      objective: 'Align the lens rings — notches to the top marker.',
      hints: ['Each ring turns when clicked. The notches must all point straight up.',
              'Click the lens to open the rings, then click each ring until its notch is at the top.',
              'Lens puzzle: click a ring to rotate it 45°. Repeat until all three brass notches point up at the marker.'] },
    { done: s => s.flags.lampOiled && s.flags.wickIn && s.flags.crankCharged,
      objective: 'Prepare the lamp: oil, wick, and a wound crank.',
      hints: ['The pedestal shows what is missing: an oil gauge, a wick window, an empty socket.',
              'Pour the oil, fit the wick, seat the crank and turn it three times.',
              'Lamp room: click the pedestal (oil + wick go in), click the socket to seat the crank, click it three more times to wind.'] },
    { done: s => s.flags.lampLit, objective: 'Everything is ready. Strike the match.',
      hints: ['Oil, wick, wound crank, clean aligned lens. One thing left, and it rattles in a red box.',
              'Use a dry match on the lamp.',
              'Click the great lens / lamp with your dry matches to light it.'] }
  ];
  function stage() {
    for (let i = 0; i < STAGES.length; i++) if (!STAGES[i].done(S)) return i;
    return STAGES.length - 1;
  }
  function objective() {
    if (S.flags.signalDone) return 'The ship is safe. The bed is warm. Miso, keeper-cat.';
    if (S.flags.lampLit) return 'Answer the ship: flash short, short, long.';
    return STAGES[stage()].objective;
  }
  function nextHint() {
    if (S.flags.lampLit && !S.flags.signalDone) {
      return { tier: 1, text: 'The lamp is lit — now answer her. Click the signal shutter (or the lens, or the ship) and flash short, short, long. The clue journal (J) keeps the chart’s smallest print.' };
    }
    const i = stage();
    const tier = Math.min(2, S.hintTier[i] || 0);
    S.hintTier[i] = tier + 1;
    S.hintsUsed++;
    return { tier: tier + 1, text: STAGES[i].hints[tier] };
  }

  // ---- navigation ------------------------------------------------------------
  const ROOM_ORDER = ['study', 'kitchen', 'cellar', 'watch', 'lamp'];
  const ROOM_NAMES = { study: 'The Keeper’s Study', kitchen: 'The Kitchen', cellar: 'The Cellar', watch: 'The Watch Room', lamp: 'The Lamp Room' };
  function goRoom(room, line) {
    S.room = room; S.moves++; S.modal = null;
    S.flags['visited_' + room] = true;
    S.fadeT0 = performance.now();   // main.js fades the new room in
    A().step();
    if (A().setRain) A().setRain(room === 'lamp' ? 0.085 : room === 'watch' ? 0.07 : room === 'cellar' ? 0.028 : 0.05);
    say(line || ('Miso pads into ' + ROOM_NAMES[room].toLowerCase() + '.'));
    save();
  }

  // ---- first pawsteps --------------------------------------------------------
  // The opening minute teaches itself: until the matches are dry, a trail
  // of pawprints and a soft ring point at the one thing worth clicking
  // next (logbook → clock → drawer → matches → fireplace). It only ever
  // suggests; every hotspot stays clickable, and once the night is truly
  // under way the pawprints fade and Miso is on her own — as intended.
  function guideTarget() {
    const f = S.flags;
    if (S.screen !== 'play' || S.modal || S.room !== 'study') return null;
    if (!f.drawerOpen) {
      if (!f.clue_logbook) return { x: 395, y: 427, label: 'Start here — the logbook' };
      if (!f.clue_clock) return { x: 768, y: 152, label: 'Then — the stopped clock' };
      return { x: 245, y: 520, label: 'The three brass wheels…' };
    }
    if (!f.matchesTaken) return { x: 245, y: 492, label: 'Take the matches' };
    if (has('matches_damp')) return { x: 1120, y: 500, label: 'Dry them at the embers' };
    return null;
  }

  // ---- keeper's map + Miso herself -----------------------------------------
  // The map (P) shows every room's work at a glance — tasks ticked, star
  // found or still glinting — and lets Miso pad straight to any room she
  // has already opened, so backtracking for a cloth is one click, not a
  // trek. Locked rooms say what keeps them shut; nothing teleports past
  // a puzzle that has not been solved yet.
  function roomUnlocked(room) {
    const f = S.flags;
    if (room === 'study' || room === 'kitchen') return true;
    if (room === 'cellar') return !!f.visited_cellar;
    if (room === 'watch') return !!f.lampDoorOpen;
    if (room === 'lamp') return !!f.hatchOpen;
    return false;
  }
  function roomProgress() {
    const f = S.flags;
    const defs = [
      ['lamp', '🔭', [['Lens clean & aligned', f.lensClean && f.lensAligned],
                      ['Lamp lit', f.lampLit], ['Ship answered ··—', f.signalDone]],
       'The iron hatch is shut — eight stone and a winch.'],
      ['watch', '🚩', [['Flag locker opened', f.signalOpen], ['Hatch raised', f.hatchOpen]],
       'The stair door is locked. A gull has the key.'],
      ['study', '🕰', [['Drawer opened (7:42)', f.drawerOpen],
                       ['Secret shelf found', f.bookcaseOpen], ['Lens cloth taken', f.clothTaken]],
       ''],
      ['kitchen', '🪶', [['Lantern lit', f.lanternLit], ['Gull negotiated', f.gullGone],
                         ['Oil can taken', f.oilCanTaken]],
       ''],
      ['cellar', '🎡', [['Valves sea→sun→rose', f.valvesSolved],
                        ['Oil can filled', f.lampOiled || has('oilcan_full')],
                        ['New wick taken', f.wickTaken || f.wickIn]],
       'Pitch dark — Miso needs the lit lantern first.']
    ];
    return defs.map(d => ({
      id: d[0], icon: d[1], name: ROOM_NAMES[d[0]],
      current: S.room === d[0], unlocked: roomUnlocked(d[0]),
      visited: !!f['visited_' + d[0]], star: !!f['star_' + d[0]],
      note: !!f['note_' + d[0]],
      tasks: d[2].map(t => ({ label: t[0], done: !!t[1] })),
      lockedNote: d[3]
    }));
  }
  function travelTo(room) {
    if (room === S.room || !roomUnlocked(room)) return false;
    S.catTargetX = 640; S.catX = 640;
    goRoom(room, 'Miso pads the familiar way to ' + ROOM_NAMES[room].toLowerCase() +
      ' — she knows every stair of this tower by paw now.');
    return true;
  }
  // Petting Miso is a mechanic, not a decoration: she purrs, hearts rise,
  // and between pets she glances at whatever the night needs next. Five
  // pets certify what the keeper always knew.
  const PET_LINES = [
    'Miso leans into the scratch behind her ears, eyes half shut. The storm can wait exactly four seconds.',
    'A purr like a small engine starting. “Yes,” her tail says. “This. Then heroics.”',
    'Miso headbutts the offered paw, red scarf askew, star-mark bright. Morale: restored.',
    'She rolls, shows one (1) belly, and retracts the offer before it can be accepted. Professional.',
    'Purrs, loud enough to argue with the rain. Somewhere, a keeper ashore feels briefly less worried and does not know why.'
  ];
  function petMiso() {
    S.petCount++;
    if (A().purr) A().purr();
    if (A().heart) A().heart();
    burst(S.catX, 512, '#ff9db4', 'heart');
    if (S.petCount === 5) unlock('ach_pet');
    const line = PET_LINES[(S.petCount - 1) % PET_LINES.length];
    say(line + ' Then her ears swivel back to business: ' + objective());
    save();
    return S.petCount;
  }

  // ---- hotspots ---------------------------------------------------------------
  // Rects match art.js. Each: id, rect, label (hover), when() visible.
  function hotspots() {
    const f = S.flags, hs = [];
    const add = (id, x, y, w, h, label, when) => { if (!when || when()) hs.push({ id, x, y, w, h, label }); };
    if (S.room === 'study') {
      add('painting', 108, 66, 244, 168, 'Painting: four harbour lanterns');
      add('bookcase', 384, 108, 292, 372, f.bookcaseOpen && !f.crankTaken ? 'Secret shelf — take the crank' : 'Bookcase');
      add('clock', 716, 76, 104, 196, 'Clock, stopped at 7:42');
      add('lampdoor', 706, 308, 128, 276, f.lampDoorOpen ? 'Up to the watch room ↑' : 'Stair door (locked)');
      add('window', 900, 84, 250, 216, 'Window — the ship is coming');
      add('fireplace', 1006, 356, 228, 228, 'Fireplace embers');
      add('logbook', 330, 404, 130, 46, 'Keeper’s logbook');
      add('drawer', 130, 470, 230, 100, f.drawerOpen ? (f.matchesTaken ? 'Open drawer' : 'Take the matches') : 'Locked drawer — three brass wheels');
      // Rug art runs under the lamp-room door, but its hotspot stops short
      // of the door (x 706) so the door's bottom corner stays clickable.
      add('rug', 470, 540, 228, 56, f.rugLifted && !f.clothTaken ? 'Take the lens cloth' : 'Rug (something underneath?)');
      add('catbed', 20, 538, 150, 62, 'Miso’s bed');
      add('toKitchen', 1206, 250, 66, 190, 'To the kitchen →');
      add('star_study', 960, 312, 46, 46, 'Something glints ✦', () => !f.star_study);
    } else if (S.room === 'kitchen') {
      add('toStudy', 8, 250, 66, 190, '← Back to the study');
      add('stove', 96, 300, 260, 284, 'Stove & kettle');
      add('pantry', 404, 104, 380, 330, 'Pantry shelves');
      add('fish', 530, 258, 130, 62, 'Sardine tin', () => !f.fishTaken);
      add('oilcan', 648, 330, 86, 96, 'Empty oil can', () => !f.oilCanTaken);
      add('gull', 940, 262, 210, 110, f.gullGone ? 'Empty sill' : 'Seagull (holding a key!)', () => !f.gullGone);
      add('windowK', 896, 76, 270, 180, 'Window — storm & ship');
      add('lantern', 852, 322, 112, 130, f.lanternTaken ? 'Table' : 'Oil lantern (unlit)', () => !f.lanternTaken);
      add('table', 806, 440, 364, 70, 'Kitchen table');
      add('hatch', 496, 528, 272, 68, 'Cellar hatch ↓');
      add('star_kitchen', 340, 216, 46, 46, 'Something glints ✦', () => !f.star_kitchen);
    } else if (S.room === 'cellar') {
      add('toKitchenUp', 1206, 250, 66, 190, 'Up to the kitchen ↑');
      add('valves', 120, 60, 380, 240, 'Three valves & chalk note');
      add('barrel', 192, 292, 250, 292, f.valvesSolved ? 'Oil barrel — fill the can' : 'Oil barrel (tap is dry)');
      add('wickcrate', 560, 336, 190, 248, f.wickTaken ? 'Crates' : (f.wickCrateOpen ? 'Take the new wick' : 'Crate: WICKS'));
      add('bottles', 800, 196, 340, 116, 'Bottles & rope');
      add('mousehole', 1120, 540, 120, 60, 'Mouse hole');
      add('star_cellar', 1002, 120, 46, 46, 'Something glints ✦', () => !f.star_cellar);
    } else if (S.room === 'watch') {
      add('toStudyDown', 8, 250, 66, 190, '← Down to the study');
      add('porthole', 108, 96, 204, 204, 'Porthole — the ship, signalling');
      add('coat', 120, 340, 170, 210, 'Keeper’s coat & sou’wester');
      add('flaglocker', 352, 158, 238, 292, f.signalOpen && !f.winchTaken ? 'Flag locker — take the winch handle' : 'Signal-flag locker');
      add('signalchart', 628, 104, 232, 178, 'Harbour signal chart');
      add('fogbell', 662, 318, 150, 168, 'Fog bell');
      add('winch', 838, 402, 132, 158, f.hatchOpen ? 'Winch (hatch raised)' : (f.winchIn ? 'Winch & counterweights' : 'Winch (handle missing)'));
      add('weightsFloor', 606, 512, 244, 76, 'Iron counterweights');
      add('ironhatch', 1006, 140, 190, 360, f.hatchOpen ? 'Up to the lamp room ↑' : 'Iron hatch (counterweighted)');
      add('star_watch', 598, 470, 46, 46, 'Something glints ✦', () => !f.star_watch);
    } else if (S.room === 'lamp') {
      add('toWatchDown', 8, 250, 66, 190, '← Down to the watch room');
      add('lens', 452, 104, 376, 344, f.signalDone ? 'The great lamp, lit — the ship is safe' : (f.lampLit ? 'The great lamp, lit! Answer the ship' : 'The great lens'));
      add('shutter', 972, 282, 176, 196, 'Signal shutter — answer the ship', () => f.lampLit && !f.signalDone);
      add('pedestal', 512, 438, 256, 162, 'Lamp pedestal (oil & wick)');
      add('crankSocket', 848, 452, 120, 140, f.crankCharged ? 'Crank, wound tight' : (f.crankIn ? 'Turn the crank' : 'Empty crank socket'));
      add('telescope', 296, 340, 120, 250, 'Telescope & charts');
      add('ship', 120, 400, 280, 130, 'The mail ship');
      add('star_lamp', 1124, 430, 46, 46, 'Something glints ✦', () => !f.star_lamp);
    }
    // One sealed keeper's note per room, until Miso finds it.
    NOTES.forEach(n => {
      if (n.room === S.room) add(n.id, n.x, n.y, 46, 46, 'A sealed note ✉', () => !f[n.id]);
    });
    return hs;
  }

  // ---- actions ------------------------------------------------------------------
  function act(id) {
    const f = S.flags;
    S.moves++;
    if (id.indexOf('star_') === 0) {
      // One brass star glints in each room — pure collector's joy, and
      // the fifth one earns its own achievement.
      f[id] = true;
      const n = starsFound();
      if (A().star) A().star();
      burst(S.catTargetX, 300, '#ffe9a8');
      toast('Brass star found ✦ ' + n + ' of 5');
      say(n >= 5
        ? 'The fifth brass star! One in every room, exactly where a curious cat would look. Miso arranges them in a row and sits behind them like a tiny harbour authority.'
        : 'A little brass star, warm from hiding. The keeper hid one in every room, years ago, “for the cat who looks”. That is ' + n + ' of five.');
      if (n >= 5) unlock('ach_stars');
      save();
      return;
    }
    if (id.indexOf('note_') === 0) {
      const note = NOTES.find(n => n.id === id);
      if (note && !f[id]) {
        f[id] = true;
        if (A().note) A().note(); else A().page();
        burst(note.x + 23, note.y + 23, '#ffe9a8', 'heart');
        const n = notesFound();
        toast('Keeper’s note ✉ ' + n + ' of 5 — ' + note.title);
        say(note.text + (n >= 5
          ? ' Five notes, five rooms, one keeper who believed in her all along. Miso sits with that for a moment, tail curled neat.'
          : ''));
        if (n >= 5) unlock('ach_notes');
        save();
      }
      return;
    }
    switch (id) {
      case 'painting':
        A().click(); noteClue('clue_painting');
        say('Four harbour lanterns in a row: teal, amber, crimson, violet. “Four lights keep the harbour,” the keeper wrote under it. Miso has stared at this painting for years. Tonight it looks like instructions.');
        break;
      case 'clock':
        A().click(); noteClue('clue_clock');
        say('The clock stopped at 7:42 — the minute the lamp died. The pendulum hangs still as a held breath.');
        break;
      case 'window': case 'windowK': case 'ship':
        if (id === 'ship' && f.lampLit && !f.signalDone) {
          noteClue('clue_flash'); A().shipBell(); S.modal = 'signal';
          say('Out on the water the mail ship blinks her lamp, waiting. She knows the harbour’s answer by heart: short, short, long. Miso’s paw finds the shutter lever.');
          break;
        }
        A().thunder();
        say('Rain hammers the glass. Out past the rocks, the mail ship’s red light blinks closer. If the lamp stays dark, she will not see the reef in time.');
        break;
      case 'catbed':
        A().purr();
        say('Miso’s bed, still warm. Tempting. But the ship, the storm, the dark lamp… No. Paws up, keeper-cat. Work first, nap after.');
        break;
      case 'logbook':
        A().page(); noteClue('clue_logbook'); S.modal = 'logbook';
        break;
      case 'drawer':
        if (!f.drawerOpen) { A().click(); S.codeEntry = ''; S.modal = 'code'; }
        else if (!f.matchesTaken) {
          f.matchesTaken = true; give('matches_damp');
          say('A red matchbox — and a note in the keeper’s hand: “If the lamp dies and I am ashore: dry these, light the lantern, mind the gull. — K.” The matches are soaked through.');
        } else { A().drawer(); say('The drawer holds pencils, string, and one heroic paperclip. Nothing else Miso needs.'); }
        break;
      case 'rug':
        if (!f.rugLifted) {
          f.rugLifted = true; A().step();
          say('Miso digs at the rug corner — and there it is: the lens cloth she hid last winter, folded neat as a secret. Take it.');
        } else if (!f.clothTaken) {
          f.clothTaken = true; give('cloth');
          say('Lens cloth acquired. It smells of polish and good decisions.');
        } else say('Under the rug: dust, a lost button, and the faint outline of past mischief.');
        break;
      case 'bookcase':
        if (f.bookcaseOpen && !f.crankTaken) {
          f.crankTaken = true; give('crank'); A().unlockSound();
          say('The crank handle slides free of the secret shelf. Square shaft, wooden grip — something upstairs is missing exactly this.');
        } else if (f.bookcaseOpen) {
          say('The secret shelf is empty now, except for a keeper’s pencil stub and dust shaped like history.');
        } else { A().book(); S.bookSeq = []; S.modal = 'books'; }
        break;
      case 'fireplace':
        if (has('matches_damp')) {
          swap('matches_damp', 'matches'); A().match();
          say('Miso holds the matchbox near the embers, tail politely out of the way. Steam curls, paper dries, matches rattle. Dry matches!');
        } else if (has('matches')) { A().purr(); say('Warm whiskers, dry matches, glowing embers. A cat could get used to this. The ship cannot wait, though.'); }
        else say('Embers glow in the grate — the last warmth in the house. Good for drying things, and for thinking.');
        break;
      case 'lampdoor':
        if (f.lampDoorOpen) goRoom('watch', 'Up the winding stair, past the keeper’s coat and the smell of oil — into the watch room, halfway to the light. Above her, an iron hatch. Beside it, a winch with no handle.');
        else if (has('iron_key')) {
          f.lampDoorOpen = true; remove('iron_key'); A().unlockSound(); burst(770, 430);
          say('The iron key turns with a deep, satisfying clunk. The stair door swings open. Click again to climb to the watch room.');
        } else { A().error(); say('Locked fast. The keyhole is big, iron, and smug. Somewhere in this house is a key — Miso can almost smell fish on it.'); }
        break;
      case 'toKitchen': goRoom('kitchen', 'Into the kitchen: kettle steam, pantry jars, and a seagull with something shiny in its beak.'); break;
      case 'toStudy': goRoom('study', 'Back to the study, where the clock still says 7:42 and the drawer keeps its counsel.'); break;
      case 'toKitchenUp': goRoom('kitchen', 'Up the cellar steps, lantern swinging, into the kettle-warm kitchen.'); break;
      case 'toStudyDown': goRoom('study', 'Down the winding stair to the study. The embers are still glowing for her.'); break;
      case 'toWatchDown': goRoom('watch', 'Down through the iron hatch to the watch room, where the signal flags hang in their locker and the fog bell keeps its counsel.'); break;
      case 'porthole':
        A().thunder();
        say('Through the porthole: white water, the reef, and the mail ship feeling her way in — her signal flags snapping in the gale. Wave, moon, star, over and over: “harbour, we are coming home.” Miso answers with her tail. The flags in the locker know that language too.');
        break;
      case 'coat':
        A().purr();
        say('The keeper’s oilskin coat and sou’wester, still smelling of tar, tea and weather. The pockets hold a pencil, a cork, and absolute confidence in his cat. Miso rubs her cheek on the sleeve. For luck.');
        break;
      case 'signalchart':
        A().page(); noteClue('clue_chart'); if (f.lampLit) noteClue('clue_flash');
        say('The harbour signal chart, painted in the keeper’s careful hand: three flags in a row — a teal WAVE, an amber MOON, a violet STAR — captioned “the home signal: raise them in this order and the locker knows you”. Below, smaller: “Anchor means stay away. We never signal that.” And in the smallest print of all: “When the lamp burns, answer her: short, short, long.”');
        break;
      case 'flaglocker':
        if (f.signalOpen && !f.winchTaken) {
          f.winchTaken = true; give('winch_handle'); A().unlockSound(); burst(470, 300);
          say('Among the folded signal flags lies the iron winch handle, heavy as a promise. Miso takes it in both paws. The winch by the hatch is about to have a much better night.');
        } else if (f.signalOpen) {
          say('Folded flags in teal, amber, violet and crimson, each smelling of salt and ceremony. The locker has given up its secret.');
        } else { A().click(); S.flagSeq = []; S.modal = 'flags'; }
        break;
      case 'fogbell':
        A().bell();
        say('Miso leans on the fog-bell rope — BONNNNG. The note rolls out over the water, and somewhere in the storm the mail ship answers, faint and grateful. The bell cannot show her the reef, though. Only the lamp can do that.');
        break;
      case 'weightsFloor':
        A().click(); noteClue('clue_plaque');
        say('Four iron counterweights on the floorboards, stencilled 2, 3, 4 and 5 stone. The brass plaque by the hatch is specific about the load: “Counterweight: eight stone, no more, no less — the hatch is proud and will not be argued with.”');
        break;
      case 'winch':
        if (f.hatchOpen) { A().purr(); say('The winch holds the hatch raised, creaking softly. Through the opening: glass, storm, and the great dark lens waiting for her.'); }
        else if (!f.winchIn) {
          if (has('winch_handle')) {
            f.winchIn = true; remove('winch_handle'); A().lock(); burst(904, 470);
            say('The iron handle seats into the winch with a clunk like a full stop. Now the basket: load it to exactly eight stone, then pull. Click the winch again to choose the weights.');
          } else { A().error(); say('The winch’s socket is empty — its handle is missing. Heavy iron things in this tower hide behind flags, Miso suspects. The signal locker, perhaps.'); }
        } else { A().click(); S.modal = 'weights'; }
        break;
      case 'ironhatch':
        if (f.hatchOpen) goRoom('lamp', 'Up through the hatch, counterweight sighing below her — into the glass crown of the lighthouse, where the great lens waits in the dark.');
        else { A().error(); say('The iron hatch will not budge a whisker. Its chain runs to the counterweight basket and the winch beside it. Eight stone, the plaque says, and a handle to wind with.'); }
        break;
      case 'stove':
        A().click();
        say('The kettle mutters on the stove. The keeper always said tea first, then heroics — but he also locked the lamp-room door, so his judgement is under review.');
        break;
      case 'pantry':
        A().click();
        say('Jars of jam, beans, pickled everything. The keeper stores food like the sea might stop delivering. (Tonight, it might.)');
        break;
      case 'fish':
        f.fishTaken = true; give('fish');
        say('One sardine, liberated from the tin. It gleams. Somewhere, a seagull’s heart just skipped a beat.');
        break;
      case 'oilcan':
        f.oilCanTaken = true; give('oilcan_empty');
        say('The keeper’s oil can — empty, light, labelled in his careful hand. The cellar barrel can fix that.');
        break;
      case 'gull':
        noteClue('clue_gull');
        if (has('fish')) {
          remove('fish'); f.gullGone = true; f.ironKeyTaken = true; give('iron_key'); A().gull();
          burst(1028, 300, '#bfe3ff'); unlock('ach_gull');
          say('Trade! The gull drops the iron key, snatches the sardine, and launches into the storm like it pays rent out there. Iron key acquired — faintly fishy, entirely wonderful.');
        } else {
          A().gull();
          say('The gull holds an iron key in its beak and regards Miso the way bankers regard weather. It wants paying. In fish, obviously.');
        }
        break;
      case 'lantern':
        f.lanternTaken = true;
        if (has('matches')) {
          f.lanternLit = true; give('lantern_lit'); A().match();
          say('One dry match, a held breath — the storm lantern blooms with warm light. Now the cellar hatch looks considerably less like a mouth.');
        } else {
          give('lantern_off');
          say('The storm lantern, unlit. It needs a dry match before it can argue with the cellar dark.');
        }
        break;
      case 'table':
        A().click();
        say('Two cups, a teapot, and the keeper’s chair pushed back mid-sip. He left in a hurry when the supply boat called. He trusts Miso. (He has never said so. Cats know.)');
        break;
      case 'hatch':
        if (has('lantern_lit')) goRoom('cellar', 'Down into the cellar, lantern held high. Stone, oil, chalk — and three coloured valves waiting their turn.');
        else if (has('lantern_off')) {
          if (has('matches')) {
            swap('lantern_off', 'lantern_lit'); f.lanternLit = true; A().match();
            say('First, light: a dry match, a small brave flame. The lantern lit, Miso opens the hatch. Click again to descend.');
          } else { A().error(); say('The lantern is unlit and the cellar is pitch black. Miso is brave, not foolish. Dry matches first.'); }
        } else { A().error(); say('The cellar hatch breathes cold, dark air. Without a lit lantern, even a cat’s eyes give up down there.'); }
        break;
      case 'valves':
        if (f.valvesSolved) { A().valve(); say('Sea, sun, rose — the pipes hum their little song and the tap runs sweet. The keeper’s chalk has done its work.'); }
        else { A().click(); noteClue('clue_chalk'); S.valveSeq = []; S.modal = 'valves'; }
        break;
      case 'barrel':
        if (!f.valvesSolved) { A().error(); say('The tap coughs dust. The three valves above the barrel are shut in some order the keeper chalked on the wall.'); }
        else if (has('oilcan_empty')) {
          swap('oilcan_empty', 'oilcan_full'); A().pour();
          say('Golden oil glugs into the can, rich and amber in the lantern light. Full oil can — heavy, promising, exactly what the great lamp drinks.');
        } else if (has('oilcan_full')) say('The can is already full. Any more and Miso would be wearing it.');
        else say('Oil runs clear from the tap now. If only Miso had brought the keeper’s oil can from the pantry…');
        break;
      case 'wickcrate':
        if (!f.wickCrateOpen) {
          f.wickCrateOpen = true; A().drawer();
          say('The WICKS crate lid creaks open on coils of clean cotton wick. The keeper labels things. It is his love language.');
        } else if (!f.wickTaken) {
          f.wickTaken = true; give('wick');
          say('One new wick, crisp and clean. The great lamp will burn bright and even on this.');
        } else say('More wicks than any lamp could want. The keeper was ready for a hundred dark nights. Tonight only needs one.');
        break;
      case 'bottles':
        A().click();
        say('Bottles, rope, an anchor older than the house. Everything a lighthouse might need, except a keeper. It has a cat instead. Close enough.');
        break;
      case 'mousehole':
        A().click();
        say('Two tiny eyes blink in the mouse hole. “Not tonight,” Miso thinks, with great restraint. “Tonight we save ships.”');
        break;
      case 'shutter':
        noteClue('clue_flash'); A().click(); S.modal = 'signal';
        say('The signal shutter: a brass lever that blinks the great beam. Short, short, long — “we see you, come home.” The ship is watching for exactly that.');
        break;
      case 'lens':
        if (f.signalDone) { A().bell(); S.screen = 'win'; }
        else if (f.lampLit) { noteClue('clue_flash'); A().click(); S.modal = 'signal'; say('The lamp burns — but a steady beam only says “here”. The shutter by the glass can say more: short, short, long. Answer her, keeper-cat.'); }
        else if (!f.lensClean) {
          if (has('cloth')) {
            f.lensClean = true; A().page();
            say('Round and round with the chamois, standing on tiptoe-paws. The soot comes away in grey clouds and the lens clears like a held breath released. Clean!');
          } else { A().error(); say('The lens is filmed with soot — even lit, its beam would choke. Miso needs something soft to wipe it. She hid a cloth once, under something…'); }
        } else if (!f.lensAligned) { A().click(); S.modal = 'lens'; }
        else say('Clean and aligned, the lens waits like a held note. Oil, wick, crank, flame — then it sings.');
        break;
      case 'pedestal': {
        let did = [];
        if (!f.lampOiled && has('oilcan_full')) { f.lampOiled = true; remove('oilcan_full'); did.push('oil glugs into the reservoir, the gauge rising to a happy amber'); }
        if (!f.wickIn && has('wick')) { f.wickIn = true; remove('wick'); did.push('the new wick seats neatly in its window'); }
        if (did.length) { A().pour(); say('Miso works the pedestal: ' + did.join('; ') + '. ' + lampStatus()); }
        else { A().click(); say('The pedestal keeps its ledger: ' + lampStatus()); }
        break;
      }
      case 'crankSocket':
        if (!f.crankIn) {
          if (has('crank')) {
            f.crankIn = true; remove('crank'); A().lock();
            say('The crank’s square shaft seats into the socket with a clunk like a full stop. Now wind it — three good turns.');
          } else { A().error(); say('An empty square socket. The winding crank is hidden somewhere in this house — the keeper trusted a painting and four books with it.'); }
        } else if (!f.crankCharged) {
          S.crankTurns++; A().crank();
          if (S.crankTurns >= 3) {
            f.crankCharged = true; A().unlockSound();
            say('Turn… turn… turn — the mechanism winds tight and hums with stored purpose. The lamp is ready to be lit. ' + lampStatus());
          } else say('Creak… click. Turn ' + S.crankTurns + ' of three. The gears take up the strain, paw over paw.');
        } else { A().purr(); say('Wound tight and humming. Any more turns and the lighthouse might take off.'); }
        break;
      case 'telescope':
        A().click();
        say('Through the telescope: white water on the reef, and the mail ship’s lights, closer than Miso would like. Charts on the stool mark the safe channel in red.');
        break;
      default:
        A().click();
    }
    // Final lighting: clicking lens/pedestal with everything ready + matches.
    if ((id === 'lens' || id === 'pedestal') && !f.lampLit && f.lensClean && f.lensAligned &&
        f.lampOiled && f.wickIn && f.crankCharged) {
      if (has('matches')) lightLamp();
      else say('Everything is ready except the flame. Miso needs her dry matches — where did she leave that red box?');
    }
    save();
  }
  function lampStatus() {
    const f = S.flags, bits = [];
    bits.push(f.lampOiled ? 'oil ✓' : 'oil ✗');
    bits.push(f.wickIn ? 'wick ✓' : 'wick ✗');
    bits.push(f.crankCharged ? 'crank wound ✓' : (f.crankIn ? 'crank seated, unwound' : 'crank missing'));
    bits.push(f.lensClean ? 'lens clean ✓' : 'lens sooty');
    bits.push(f.lensAligned ? 'lens aligned ✓' : 'lens unaligned');
    return 'Lamp ledger — ' + bits.join(' · ') + '.';
  }
  function lightLamp() {
    S.flags.lampLit = true;
    S.finishedMs = elapsedMs();
    unlock('ach_lamp');
    burst(640, 296, '#ffe9a8'); burst(430, 210, '#ffd98a'); burst(850, 210, '#fff3c4');
    A().match(); setTimeout(() => A().fanfare(), 420);
    if (A().setRain) A().setRain(0.03);
    say('The match flares. The wick catches. The great lens gathers the flame and throws it across the storm in a turning beam of gold. Out on the water, the mail ship blinks her lamp — waiting for the harbour’s answer. Short, short, long, says the chart’s smallest print. Miso’s paw finds the signal shutter.');
    save();
    // The epilogue opens itself once the beam has had its moment; closing
    // it is fine — the shutter, the lens and the ship all reopen it, and
    // the save now survives a lit lamp so nobody loses the ending.
    setTimeout(() => {
      if (S.screen === 'play' && S.room === 'lamp' && S.flags.lampLit && !S.flags.signalDone && !S.modal) {
        noteClue('clue_flash'); S.modal = 'signal';
      }
    }, 2800);
  }
  // ---- epilogue: answer in light ---------------------------------------------
  const SIGNAL_ORDER = ['short', 'short', 'long'];
  function signalPress(kind) {
    if (!S.flags.lampLit || S.flags.signalDone) return;
    noteClue('clue_flash');
    S.signalFlashUntil = performance.now() + (kind === 'long' ? 1000 : 380);
    if (A().flash) A().flash(kind === 'long'); else A().click();
    S.signalSeq.push(kind);
    const n = S.signalSeq.length;
    if (SIGNAL_ORDER[n - 1] !== kind) {
      A().error(); S.signalSeq = [];
      say('The beam blinks — and out on the water, nothing answers. Wrong shape. The chart’s smallest print is patient: short, short, long. “We see you, come home.” Again, keeper-cat.');
      save();
      return;
    }
    if (n === 3) {
      S.flags.signalDone = true; S.modal = null;
      unlock('ach_signal');
      burst(640, 296, '#ffe9a8'); burst(330, 470, '#bfe3ff'); burst(900, 220, '#fff3c4');
      if (A().shipBell) { A().shipBell(); setTimeout(() => A().shipBell(), 700); }
      setTimeout(() => A().fanfare(), 500);
      say('Short… short… loooong. Across the storm the Wren answers — bell, lamp, and a long grateful blast of her horn — and turns, safe and certain, for the harbour channel. Miso sits very straight in the turning light. Keeper-cat. Lamp lit, ship answered, night kept.');
      save();
      setTimeout(() => { if (S.screen === 'play') S.screen = 'win'; }, 3400);
    } else {
      if (A().shipBell) A().shipBell();
      say('The beam blinks ' + kind + ' across the water — and the ship’s lamp blinks back, listening. ' + n + ' of three…');
      save();
    }
  }
  function skipSignal() {
    // The beam alone will guide her in; the answer is for honour (and the
    // achievement, and the grade). Never trap a tired keeper-cat.
    S.modal = null;
    say('Miso lets the steady beam speak for itself. It is enough — the ship turns for the channel. (The shutter will keep its secret for another night.)');
    save();
    setTimeout(() => { if (S.screen === 'play') S.screen = 'win'; }, 1600);
  }

  // ---- modal puzzle inputs -------------------------------------------------------
  function codeDigit(d) {
    if (S.codeEntry.length < 3) { S.codeEntry += d; A().click(); }
    if (S.codeEntry.length === 3) {
      if (S.codeEntry === '742') {
        S.flags.drawerOpen = true; S.modal = null; A().unlockSound(); A().drawer();
        burst(245, 500); unlock('ach_drawer');
        say('7… 4… 2. The brass wheels sigh and the drawer slides open. Inside: a red matchbox, and a note in the keeper’s hand.');
      } else {
        A().error();
        say('The wheels click and refuse. “' + S.codeEntry + '” is not it. The answer is in this room — a stopped clock, a logbook, a keeper who loved a particular minute.');
        S.codeEntry = '';
      }
      save();
    }
  }
  function codeBackspace() {
    if (S.codeEntry.length) { S.codeEntry = S.codeEntry.slice(0, -1); A().click(); }
  }
  const BOOK_ORDER = ['teal', 'amber', 'crimson', 'violet'];
  function bookPress(col) {
    A().book();
    S.bookSeq.push(col);
    const n = S.bookSeq.length;
    if (BOOK_ORDER[n - 1] !== col) {
      A().error(); S.bookSeq = [];
      say('A dull thunk. The books settle back, unimpressed. The painting hangs its four lanterns in an order — study it left to right, then press in sequence.');
      return;
    }
    if (n === 4) {
      S.flags.bookcaseOpen = true; S.modal = null; A().unlockSound();
      burst(584, 410); unlock('ach_books');
      say('Teal, amber, crimson, violet — the fourth book sinks, something clicks deep in the shelves, and a secret compartment sighs open at the bottom. Something metal glints inside.');
    } else say('Click. The ' + col + ' book sinks a little and stays. ' + n + ' of four…');
    save();
  }
  const VALVE_ORDER = ['sea', 'sun', 'rose'];
  function valvePress(name) {
    A().valve();
    S.valveSeq.push(name);
    const n = S.valveSeq.length;
    if (VALVE_ORDER[n - 1] !== name) {
      A().error(); S.valveSeq = [];
      say('The pipes groan and the valves spin shut again. The chalk is plain: “First the sea, then the sun, then the rose.”');
      return;
    }
    if (n === 3) {
      S.flags.valvesSolved = true; S.modal = null; A().unlockSound();
      burst(300, 220, '#9fe8d8'); unlock('ach_valves');
      say('Sea… sun… rose. Deep in the wall, water — oil — begins to move. The barrel tap drips, then runs clear and golden. Now fill the can.');
    } else say('The ' + name + ' valve turns with a squeak of approval. ' + n + ' of three…');
    save();
  }
  const FLAG_ORDER = ['wave', 'moon', 'star'];
  function flagPress(name) {
    if (A().flag) A().flag(); else A().click();
    S.flagSeq.push(name);
    const n = S.flagSeq.length;
    if (FLAG_ORDER[n - 1] !== name) {
      A().error(); S.flagSeq = [];
      say('The locker latch clicks and resets, unimpressed. The chart on the wall remembers the order — and so does the ship beyond the porthole, still signalling home.');
      return;
    }
    if (n === 3) {
      S.flags.signalOpen = true; S.modal = null; A().unlockSound();
      burst(470, 300, '#ffd98a'); unlock('ach_flags');
      say('Wave… moon… star. Deep in the locker, tumblers roll like distant thunder and the door swings wide on folded flags — and something heavy and iron glinting among them. Take it.');
    } else say('The ' + name + ' flag snaps taut and the latch stirs. ' + n + ' of three…');
    save();
  }
  const WEIGHT_STONES = [2, 3, 4, 5];
  function weightsTotal() { return S.weights.reduce((a, b) => a + b, 0); }
  function toggleWeight(stone) {
    A().lock();
    const i = S.weights.indexOf(stone);
    if (i >= 0) S.weights.splice(i, 1); else S.weights.push(stone);
    say('Basket load: ' + (S.weights.length ? S.weights.slice().sort((a, b) => a - b).join(' + ') + ' = ' : '') +
        weightsTotal() + ' stone. The plaque asks for exactly eight.');
    save();
  }
  function pullWinch() {
    if (!S.flags.winchIn) { A().error(); say('The winch has no handle to pull. The signal-flag locker is keeping it.'); return; }
    if (weightsTotal() !== 8) {
      A().error();
      say(weightsTotal() < 8
        ? 'Miso hauls on the winch — the basket is too light and the hatch barely shivers. ' + weightsTotal() + ' stone will not do; the plaque says eight, exactly.'
        : 'Miso hauls — and the basket slams down, pinning the hatch harder. ' + weightsTotal() + ' stone is too much. Eight, exactly: the hatch is proud and will not be argued with.');
      return;
    }
    S.flags.hatchOpen = true; S.modal = null;
    if (A().hatch) A().hatch(); else A().unlockSound();
    burst(1100, 300, '#ffe9a8'); unlock('ach_hatch');
    say('Three and five — eight stone exactly. The basket sinks smooth as a held breath, the chain sings, and the iron hatch rises into the lamp room’s glow-less dark. Up, keeper-cat. Click the hatch to climb.');
    save();
  }
  function lensRing(i) {
    S.lens[i] = (S.lens[i] + 1) % 8;
    A().click();
    if (S.lens.every(v => v === 0)) {
      S.flags.lensAligned = true; A().unlockSound();
      burst(640, 296, '#cfe8ff'); unlock('ach_lens');
      say('Click… click… click. All three brass notches point straight up the true line. The lens is aligned — when it lights, the beam will fly exactly where the ships need it.');
      setTimeout(() => { if (S.modal === 'lens') S.modal = null; }, 900);
    }
    save();
  }

  // ---- inventory use ----------------------------------------------------------------
  function useItem(id) {
    // Clicking an inventory item selects it; clicking the selected item again
    // examines / uses it on the spot where that makes sense.
    if (S.selected !== id) {
      S.selected = id; A().click();
      say(ITEMS[id].name + ' — ' + ITEMS[id].desc);
      return;
    }
    S.selected = null;
    if (id === 'lantern_off' && has('matches')) {
      swap('lantern_off', 'lantern_lit'); S.flags.lanternLit = true; A().match();
      say('A dry match, a small brave flame — the storm lantern lights. The cellar had better behave.');
    } else if (id === 'matches_damp') {
      say('Still damp. The study fireplace could dry these in a minute.');
    } else if (id === 'fish') {
      A().gull(); say('Miso does not eat the evidence. This sardine is gull currency, and the gull is waiting in the kitchen.');
    } else {
      say(ITEMS[id].name + ' — ' + ITEMS[id].desc);
    }
    save();
  }
  // Using a selected item on a hotspot: route to the hotspot action, which
  // already knows the right item; give a kind refusal otherwise.
  function useSelectedOn(hotspotId) {
    const sel = S.selected;
    S.selected = null;
    act(hotspotId);
    if (sel && has(sel)) { /* item kept: the hotspot line explains why */ }
  }

  // ---- timer / rating / persistence ---------------------------------------------------
  function elapsedMs() {
    if (S.flags.lampLit && S.finishedMs) return S.finishedMs;
    return S.elapsedBefore + (S.startedAt ? Date.now() - S.startedAt : 0);
  }
  function rating() {
    // Answering the ship in light is worth real marks; keeping every clue
    // is worth a little. The epilogue itself is off the clock.
    const mins = elapsedMs() / 60000;
    const score = mins + S.hintsUsed * 1.5 - starsFound() * 0.4
      - (S.flags.signalDone ? 1.2 : 0) - cluesFound() * 0.05
      - notesFound() * 0.08;
    if (score <= 6) return { grade: 'S', title: 'Keeper of the Light', score };
    if (score <= 11) return { grade: 'A', title: 'First Mate Miso', score };
    if (score <= 18) return { grade: 'B', title: 'Lantern Apprentice', score };
    return { grade: 'C', title: 'Warm Bed, Lit Lamp', score };
  }
  const SAVE_KEY = 'miso-lighthouse-save-v1';
  function save() {
    if (S.screen !== 'play') return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        room: S.room, inv: S.inv, flags: S.flags, lens: S.lens,
        crankTurns: S.crankTurns, weights: S.weights.slice(),
        signalSeq: S.signalSeq.slice(), finishedMs: S.finishedMs,
        hintsUsed: S.hintsUsed, hintTier: S.hintTier, petCount: S.petCount,
        moves: S.moves, elapsedBefore: elapsedMs(), dialog: S.dialog
      }));
    } catch (e) { /* private mode: play on without saving */ }
  }
  // A save is only trusted if every field save() writes is present and
  // well-typed. Anything else (hand-edited, truncated, from an older
  // build, already finished) is discarded quietly — back to the title
  // screen with a fresh night, never a crash mid-storm.
  function isPlainObject(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function isNonNegInt(v) { return Number.isInteger(v) && v >= 0; }
  function parseSave() {
    let raw = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { return null; }
    if (!raw) return null;
    let d = null;
    try { d = JSON.parse(raw); } catch (e) { d = null; }
    const ok = isPlainObject(d) &&
      ROOM_ORDER.indexOf(d.room) >= 0 &&
      Array.isArray(d.inv) &&
      d.inv.every(id => typeof id === 'string' && Object.prototype.hasOwnProperty.call(ITEMS, id)) &&
      isPlainObject(d.flags) &&
      Object.keys(d.flags).every(k => typeof d.flags[k] === 'boolean') &&
      // A lit lamp used to end the save; now it opens the epilogue, so a
      // lit-lamp save resumes at the shutter instead of being discarded.
      (d.signalSeq === undefined ||
        // length 3 is the completed answer, saved in the breath before
        // the victory screen — rejecting it would eat the whole night.
        (Array.isArray(d.signalSeq) && d.signalSeq.length <= 3 &&
         d.signalSeq.every(v => v === 'short' || v === 'long'))) &&
      (d.finishedMs === undefined ||
        (typeof d.finishedMs === 'number' && isFinite(d.finishedMs) && d.finishedMs >= 0)) &&
      Array.isArray(d.lens) && d.lens.length === 3 &&
      d.lens.every(v => Number.isInteger(v) && v >= 0 && v <= 7) &&
      Number.isInteger(d.crankTurns) && d.crankTurns >= 0 && d.crankTurns <= 3 &&
      // weights arrived with the watch room; older saves simply lack it.
      (d.weights === undefined ||
        (Array.isArray(d.weights) &&
         d.weights.every(v => WEIGHT_STONES.indexOf(v) >= 0) &&
         d.weights.filter((v, i) => d.weights.indexOf(v) === i).length === d.weights.length)) &&
      isNonNegInt(d.hintsUsed) && isNonNegInt(d.moves) &&
      (d.petCount === undefined || isNonNegInt(d.petCount)) &&
      typeof d.elapsedBefore === 'number' && isFinite(d.elapsedBefore) && d.elapsedBefore >= 0 &&
      isPlainObject(d.hintTier) &&
      Object.keys(d.hintTier).every(k => /^\d+$/.test(k) &&
        Number.isInteger(d.hintTier[k]) && d.hintTier[k] >= 0 && d.hintTier[k] <= 3) &&
      (d.dialog === undefined || typeof d.dialog === 'string');
    if (!ok) {
      try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
      return null;
    }
    return d;
  }
  function load() {
    const d = parseSave();
    if (!d) return false;
    S = freshState();
    S.screen = 'play'; S.room = d.room;
    S.inv = d.inv.filter((id, i) => d.inv.indexOf(id) === i);
    S.flags = Object.assign({}, d.flags);
    S.lens = d.lens.slice();
    S.crankTurns = d.crankTurns; S.hintsUsed = d.hintsUsed;
    S.weights = Array.isArray(d.weights) ? d.weights.slice() : [];
    S.signalSeq = Array.isArray(d.signalSeq) ? d.signalSeq.slice() : [];
    S.finishedMs = typeof d.finishedMs === 'number' ? d.finishedMs : 0;
    if (S.flags.lampLit && !S.finishedMs) S.finishedMs = d.elapsedBefore;
    // Saves from before the watch room existed may already be standing
    // in the lamp room: grandfather the hatch open rather than strand
    // Miso above a door she never climbed through. Saves still downstairs
    // simply meet the watch room on their way up, as intended.
    if (S.room === 'lamp' && !S.flags.hatchOpen) {
      S.flags.hatchOpen = true; S.flags.signalOpen = true;
      S.flags.winchIn = true; S.flags.winchTaken = true;
      // The grandfathered locker and hatch also grant their achievements,
      // or this run could never earn more than 7 of 9. Set silently —
      // no toast fanfare for puzzles solved in another life.
      S.flags.ach_flags = true; S.flags.ach_hatch = true;
      if (!S.weights.length) S.weights = [3, 5];
    }
    S.fadeT0 = performance.now();
    S.hintTier = Object.assign({}, d.hintTier); S.moves = d.moves;
    S.petCount = isNonNegInt(d.petCount) ? d.petCount : 0;
    // Older saves predate the keeper's map: infer visited rooms from the
    // work already done in them, so fast travel opens exactly where the
    // player has genuinely been — never further.
    S.flags.visited_study = true;
    S.flags['visited_' + S.room] = true;
    if (S.flags.fishTaken || S.flags.lanternTaken || S.flags.gullGone) S.flags.visited_kitchen = true;
    if (S.flags.valvesSolved || S.flags.wickTaken) S.flags.visited_cellar = true;
    if (S.flags.lampDoorOpen) S.flags.visited_watch = true;
    if (S.flags.hatchOpen) S.flags.visited_lamp = true;
    S.elapsedBefore = d.elapsedBefore; S.startedAt = Date.now();
    S.dialog = d.dialog || (S.flags.lampLit && !S.flags.signalDone
      ? 'The lamp still burns and the ship still waits for her answer: short, short, long. The shutter is by the glass.'
      : 'Miso picks up where she left off. The storm, rudely, waited.');
    return true;
  }
  function hasSave() { return parseSave() !== null; }
  function newGame() {
    S = freshState();
    S.screen = 'play'; S.startedAt = Date.now();
    S.flags.visited_study = true;
    S.fadeT0 = performance.now();
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    say('Midnight. The storm took the lamp at 7:42, the keeper is ashore, and the mail ship Wren is feeling for the harbour through the dark. One cat remains on duty. That would be Miso. Follow her pawprints — start with the logbook on the desk.');
    save();
  }

  window.LS = window.LS || {};
  window.LS.game = {
    get S() { return S; },
    ITEMS, ROOM_NAMES, hotspots, act, useItem, useSelectedOn,
    codeDigit, codeBackspace, bookPress, valvePress, flagPress,
    toggleWeight, pullWinch, weightsTotal, lensRing,
    objective, nextHint, elapsedMs, rating, newGame, load, hasSave, save, say,
    tickToast, starsFound, achievementsEarned, ACHIEVEMENTS,
    CLUES, clueFound, cluesFound, noteClue, signalPress, skipSignal,
    roomProgress, travelTo, petMiso, guideTarget, NOTES, notesFound,
    BOOK_ORDER, VALVE_ORDER, FLAG_ORDER, WEIGHT_STONES, SIGNAL_ORDER,
    get stageIndex() { return stage(); }, get stageCount() { return STAGES.length; }
  };
})();
