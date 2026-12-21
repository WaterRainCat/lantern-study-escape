// game.js — the escape itself: rooms, hotspots, inventory, seven linked
// puzzles, tiered hints, save/load. Rendering lives in art.js + main.js;
// this file only decides what is true and what Miso says about it.
//
// The chain (every clue is findable in the rooms, nothing is guesswork):
//  1. Drawer code 742 — the stopped clock + the keeper's logbook.
//  2. Bookcase order teal→amber→crimson→violet — the harbour painting.
//  3. Damp matches dried at the fireplace → light the kitchen lantern.
//  4. Sardine for the seagull → the iron key to the lamp-room door.
//  5. Cellar valves "sea, sun, rose" → fill the oil can; wick in the crate.
//  6. Lens notches aligned to the top marker; soot wiped with the rug cloth.
//  7. Oil + wick + crank wound three turns + a dry match → the lamp relights.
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
    wick:         { name: 'New wick',     desc: 'A coiled cotton wick from the cellar crate, crisp and clean.' }
  };

  function freshState() {
    return {
      screen: 'title',           // title | play | win
      room: 'study',
      inv: [], selected: null,
      flags: {},
      lens: [3, 6, 2],           // notch positions, 0 = pointing up (solved)
      crankTurns: 0,
      codeEntry: '', bookSeq: [], valveSeq: [],
      dialog: '', dialogQueue: [],
      hintsUsed: 0, hintTier: {}, moves: 0,
      startedAt: 0, elapsedBefore: 0, finishedMs: 0,
      catX: 640, catTargetX: 640,
      modal: null,               // code | books | valves | lens | logbook | note | hint | help
      modalData: null,
      toast: '', toastUntil: 0
    };
  }

  let S = freshState();

  function say(text) { S.dialog = text; }
  function toast(text) { S.toast = text; S.toastUntil = performance.now() + 2600; }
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
    { done: s => s.flags.drawerOpen, objective: 'The lamp is out and a ship is coming. Start with the keeper’s desk.',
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
      objective: 'Something is hidden in the bookcase. The painting knows the order.',
      hints: ['Four harbour lanterns hang in the painting, in a deliberate order. The bookcase has four special books.',
              'Click the bookcase, then press the coloured books in the painting’s order: left to right.',
              'Bookcase order: teal, amber, crimson, violet — exactly as the lanterns hang in the painting.'] },
    { done: s => has('crank') || s.flags.crankIn,
      objective: 'Take what the secret shelf was hiding.',
      hints: ['The secret shelf is open at the bottom of the bookcase.',
              'Click the crank handle in the compartment.',
              'Click the crank handle in the secret shelf to take it.'] },
    { done: s => has('lantern_lit') || s.flags.lanternLit,
      objective: 'Fetch the kitchen lantern and light it. The cellar is pitch dark.',
      hints: ['A lantern waits on the kitchen table (→ from the study). It needs a dry match.',
              'Take the lantern in the kitchen, then click it again — or use the matches on it — to light it.',
              'Kitchen: click the lantern to take it, click it in your inventory / on the table again to light it with a dry match.'] },
    { done: s => has('iron_key') || s.flags.lampDoorOpen,
      objective: 'The lamp-room door needs its iron key. A seagull has opinions about it.',
      hints: ['The gull on the kitchen sill is holding something shiny. Gulls can be bribed.',
              'There is a sardine in the pantry tin. Trade fish for key.',
              'Take the sardine from the pantry shelf, then click the seagull to trade it for the iron key.'] },
    { done: s => has('oilcan_full') || s.flags.lampOiled,
      objective: 'Fill the oil can in the cellar. Mind the valves — read the chalk.',
      hints: ['Take the empty oil can from the pantry, go down the cellar hatch with your lit lantern.',
              'The chalk says: first the sea, then the sun, then the rose. Those are valve colours.',
              'Cellar: click the barrel, turn valves teal (sea) → amber (sun) → crimson (rose), then click the barrel again with the oil can to fill it.'] },
    { done: s => has('wick') || s.flags.wickIn,
      objective: 'A lamp needs a wick. The cellar crates are labelled for a reason.',
      hints: ['One crate in the cellar is labelled with exactly what you need.',
              'Open the WICKS crate, then take the coiled wick.',
              'Cellar: click the WICKS crate to open it, click again to take the new wick.'] },
    { done: s => s.flags.lampDoorOpen,
      objective: 'Unlock the lamp-room stair door in the study.',
      hints: ['You have the iron key. The locked door is in the study, under its sign.',
              'Click the LAMP ROOM door in the study to unlock it, then click again to climb.',
              'Study: click the lamp-room door (iron key unlocks it), click again to go up.'] },
    { done: s => s.flags.lensClean,
      objective: 'The great lens is sooty. Something soft is hidden in the study.',
      hints: ['Soot eats light. Miso hid something soft and polish-smelling under the rug, long ago.',
              'Click the study rug to lift its corner and take the lens cloth, then wipe the lens.',
              'Study rug → take the lens cloth. Lamp room: click the lens to wipe it clean.'] },
    { done: s => s.flags.lensAligned,
      objective: 'Align the three lens rings — every brass notch to the top marker.',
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
  function objective() { return S.flags.lampLit ? 'The lamp is lit. The ship will see the light.' : STAGES[stage()].objective; }
  function nextHint() {
    const i = stage();
    const tier = Math.min(2, S.hintTier[i] || 0);
    S.hintTier[i] = tier + 1;
    S.hintsUsed++;
    return { tier: tier + 1, text: STAGES[i].hints[tier] };
  }

  // ---- navigation ------------------------------------------------------------
  const ROOM_ORDER = ['study', 'kitchen', 'cellar', 'lamp'];
  const ROOM_NAMES = { study: 'The Keeper’s Study', kitchen: 'The Kitchen', cellar: 'The Cellar', lamp: 'The Lamp Room' };
  function goRoom(room, line) {
    S.room = room; S.moves++; S.modal = null;
    A().step();
    if (A().setRain) A().setRain(room === 'lamp' ? 0.085 : room === 'cellar' ? 0.028 : 0.05);
    say(line || ('Miso pads into ' + ROOM_NAMES[room].toLowerCase() + '.'));
    save();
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
      add('lampdoor', 706, 308, 128, 276, f.lampDoorOpen ? 'Up to the lamp room ↑' : 'Lamp-room door (locked)');
      add('window', 900, 84, 250, 216, 'Window — the ship is coming');
      add('fireplace', 1006, 356, 228, 228, 'Fireplace embers');
      add('logbook', 330, 404, 130, 46, 'Keeper’s logbook');
      add('drawer', 130, 470, 230, 100, f.drawerOpen ? (f.matchesTaken ? 'Open drawer' : 'Take the matches') : 'Locked drawer — three brass wheels');
      // Rug art runs under the lamp-room door, but its hotspot stops short
      // of the door (x 706) so the door's bottom corner stays clickable.
      add('rug', 470, 540, 228, 56, f.rugLifted && !f.clothTaken ? 'Take the lens cloth' : 'Rug (something underneath?)');
      add('catbed', 20, 538, 150, 62, 'Miso’s bed');
      add('toKitchen', 1206, 250, 66, 190, 'To the kitchen →');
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
    } else if (S.room === 'cellar') {
      add('toKitchenUp', 1206, 250, 66, 190, 'Up to the kitchen ↑');
      add('valves', 120, 60, 380, 240, 'Three valves & chalk note');
      add('barrel', 192, 292, 250, 292, f.valvesSolved ? 'Oil barrel — fill the can' : 'Oil barrel (tap is dry)');
      add('wickcrate', 560, 336, 190, 248, f.wickTaken ? 'Crates' : (f.wickCrateOpen ? 'Take the new wick' : 'Crate: WICKS'));
      add('bottles', 800, 196, 340, 116, 'Bottles & rope');
      add('mousehole', 1120, 540, 120, 60, 'Mouse hole');
    } else if (S.room === 'lamp') {
      add('toStudyDown', 8, 250, 66, 190, '← Down to the study');
      add('lens', 452, 104, 376, 344, f.lampLit ? 'The great lamp, lit!' : 'The great lens');
      add('pedestal', 512, 438, 256, 162, 'Lamp pedestal (oil & wick)');
      add('crankSocket', 848, 452, 120, 140, f.crankCharged ? 'Crank, wound tight' : (f.crankIn ? 'Turn the crank' : 'Empty crank socket'));
      add('telescope', 296, 340, 120, 250, 'Telescope & charts');
      add('ship', 120, 400, 280, 130, 'The mail ship');
    }
    return hs;
  }

  // ---- actions ------------------------------------------------------------------
  function act(id) {
    const f = S.flags;
    S.moves++;
    switch (id) {
      case 'painting':
        A().click();
        say('Four harbour lanterns in a row: teal, amber, crimson, violet. “Four lights keep the harbour,” the keeper wrote under it. Miso has stared at this painting for years. Tonight it looks like instructions.');
        break;
      case 'clock':
        A().click();
        say('The clock stopped at 7:42 — the minute the lamp died. The pendulum hangs still as a held breath.');
        break;
      case 'window': case 'windowK': case 'ship':
        A().thunder();
        say('Rain hammers the glass. Out past the rocks, the mail ship’s red light blinks closer. If the lamp stays dark, she will not see the reef in time.');
        break;
      case 'catbed':
        A().purr();
        say('Miso’s bed, still warm. Tempting. But the ship, the storm, the dark lamp… No. Paws up, keeper-cat. Work first, nap after.');
        break;
      case 'logbook':
        A().page(); S.modal = 'logbook';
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
        if (f.lampDoorOpen) goRoom('lamp', 'Up the winding stair, past the keeper’s coat and the smell of oil — into the glass crown of the lighthouse.');
        else if (has('iron_key')) {
          f.lampDoorOpen = true; remove('iron_key'); A().unlockSound();
          say('The iron key turns with a deep, satisfying clunk. The lamp-room door swings open on the stair. Click again to climb.');
        } else { A().error(); say('Locked fast. The keyhole is big, iron, and smug. Somewhere in this house is a key — Miso can almost smell fish on it.'); }
        break;
      case 'toKitchen': goRoom('kitchen', 'Into the kitchen: kettle steam, pantry jars, and a seagull with something shiny in its beak.'); break;
      case 'toStudy': goRoom('study', 'Back to the study, where the clock still says 7:42 and the drawer keeps its counsel.'); break;
      case 'toKitchenUp': goRoom('kitchen', 'Up the cellar steps, lantern swinging, into the kettle-warm kitchen.'); break;
      case 'toStudyDown': goRoom('study', 'Down the winding stair to the study. The embers are still glowing for her.'); break;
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
        if (has('fish')) {
          remove('fish'); f.gullGone = true; f.ironKeyTaken = true; give('iron_key'); A().gull();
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
        else { A().click(); S.valveSeq = []; S.modal = 'valves'; }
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
      case 'lens':
        if (f.lampLit) { A().bell(); say('The great lamp burns, sweeping the storm with light. Out on the water, the mail ship turns safely for the harbour channel.'); }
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
    A().match(); setTimeout(() => A().fanfare(), 420);
    if (A().setRain) A().setRain(0.03);
    say('The match flares. The wick catches. The great lens gathers the flame and throws it across the storm in a turning beam of gold — and out on the water, the mail ship answers with her bell and turns for home. Miso sits very straight. Keeper-cat. Lamp lit.');
    save();
    setTimeout(() => { S.screen = 'win'; }, 2600);
  }

  // ---- modal puzzle inputs -------------------------------------------------------
  function codeDigit(d) {
    if (S.codeEntry.length < 3) { S.codeEntry += d; A().click(); }
    if (S.codeEntry.length === 3) {
      if (S.codeEntry === '742') {
        S.flags.drawerOpen = true; S.modal = null; A().unlockSound(); A().drawer();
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
      say('Sea… sun… rose. Deep in the wall, water — oil — begins to move. The barrel tap drips, then runs clear and golden. Now fill the can.');
    } else say('The ' + name + ' valve turns with a squeak of approval. ' + n + ' of three…');
    save();
  }
  function lensRing(i) {
    S.lens[i] = (S.lens[i] + 1) % 8;
    A().click();
    if (S.lens.every(v => v === 0)) {
      S.flags.lensAligned = true; A().unlockSound();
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
    const mins = elapsedMs() / 60000, score = mins + S.hintsUsed * 1.5;
    if (score <= 6) return { grade: 'S', title: 'Keeper of the Light' };
    if (score <= 11) return { grade: 'A', title: 'First Mate Miso' };
    if (score <= 18) return { grade: 'B', title: 'Lantern Apprentice' };
    return { grade: 'C', title: 'Warm Bed, Lit Lamp' };
  }
  const SAVE_KEY = 'miso-lighthouse-save-v1';
  function save() {
    if (S.screen !== 'play') return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        room: S.room, inv: S.inv, flags: S.flags, lens: S.lens,
        crankTurns: S.crankTurns, hintsUsed: S.hintsUsed, hintTier: S.hintTier,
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
      !d.flags.lampLit &&
      Array.isArray(d.lens) && d.lens.length === 3 &&
      d.lens.every(v => Number.isInteger(v) && v >= 0 && v <= 7) &&
      Number.isInteger(d.crankTurns) && d.crankTurns >= 0 && d.crankTurns <= 3 &&
      isNonNegInt(d.hintsUsed) && isNonNegInt(d.moves) &&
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
    S.hintTier = Object.assign({}, d.hintTier); S.moves = d.moves;
    S.elapsedBefore = d.elapsedBefore; S.startedAt = Date.now();
    S.dialog = d.dialog || 'Miso picks up where she left off. The storm, rudely, waited.';
    return true;
  }
  function hasSave() { return parseSave() !== null; }
  function newGame() {
    S = freshState();
    S.screen = 'play'; S.startedAt = Date.now();
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    say('Midnight. The storm took the lamp at 7:42, the keeper is ashore, and the mail ship is feeling for the harbour through the dark. One cat remains on duty. That would be Miso. Click the glowing places — start with the desk, the logbook, the clock.');
    save();
  }

  window.LS = window.LS || {};
  window.LS.game = {
    get S() { return S; },
    ITEMS, ROOM_NAMES, hotspots, act, useItem, useSelectedOn,
    codeDigit, codeBackspace, bookPress, valvePress, lensRing,
    objective, nextHint, elapsedMs, rating, newGame, load, hasSave, save, say,
    BOOK_ORDER, VALVE_ORDER
  };
})();
