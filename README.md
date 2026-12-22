# Miso's Midnight Lighthouse

[![make.fun · best-escape-room-game-20261221-1600](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/WaterRainCat/lantern-study-escape/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/WaterRainCat/lantern-study-escape/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)

**The lamp died at 7:42. The keeper is ashore. The mail ship is feeling
for the harbour through a midnight storm — and the only soul on duty is a
cat in a red scarf.** 🐱🗼

A point-and-click escape room for the desktop browser. You are **Miso**,
the keeper's cat: star on her forehead, strong opinions about seagulls.
**Five hand-painted rooms, nine linked puzzles, one soaked matchbox** —
bribe a gull in fish, dry your matches at the embers, read signal flags,
balance a counterweight to exactly eight stone — then relight the great
lamp before the ship finds the rocks, and work the signal shutter to
**answer her in light: short, short, long**. Five brass stars glint, one
per room, for the cat who looks, beside five sealed **keeper's notes**
telling the story of the keeper, the gull Biscuit, and the mail ship
*Wren*; thirteen achievements mark the night (yes, one is for petting
Miso). A keeper's map tracks every room's work — stars and notes
included — and pads you straight back to opened rooms; a clue journal
keeps every clue she reads; your best night is remembered on the title
screen. Pure static files, no network, no libraries: every room
— and the title panorama, beam sweeping the storm sea — is drawn
procedurally on a 2D canvas, and every sound (rain, thunder, locks, the
gull, the lamp catching, Miso's purr, and a slow generative music-box
waltz under it all) is synthesised with WebAudio.

![Title panorama: the lighthouse on its rocks, beam sweeping a storm sea, the mail ship's red light blinking — and Miso, on duty](screenshots/1-study.jpg)

## The night, room by room

1. **The Keeper's Study** — a locked drawer with three brass wheels, a
   logbook, a clock stopped at a very particular minute, a painting of four
   harbour lanterns, and a bookcase that keeps a secret.
2. **The Kitchen** — kettle steam, a pantry of keeper's stores, a storm
   lantern waiting for a dry match, and a seagull on the sill holding
   something shiny in its beak. Gulls can be bribed. In fish, obviously.
3. **The Cellar** — stone, a chalk scrawl, and three coloured valves above
   the oil barrel. Bring a lit lantern; the dark down there is not
   decorative.
4. **The Watch Room** — halfway up the tower: a porthole where the mail
   ship flies her signal flags, a locked signal-flag locker, the harbour
   signal chart, a fog bell, and an iron hatch to the lamp room held shut
   by a counterweight basket. Eight stone, the plaque says. Exactly.
5. **The Lamp Room** — the glass crown of the lighthouse: a sooty Fresnel
   lens with three turning rings, an oil gauge, a wick window, an empty
   crank socket, the ship's red light blinking closer — and, once the lamp
   burns, the brass **signal shutter** for the playable epilogue.

![The kitchen: a seagull with the iron key, regarding Miso the way bankers regard weather](screenshots/2-gull.jpg)
![The keeper's map over the watch room: every room's work ticked off, brass stars found or still glinting, one click to pad back](screenshots/3-watch.jpg)
![Answer in light: the lamp relit, the shutter mid-signal — short, short, long](screenshots/4-lamp-lit.jpg)

## How it plays

- **Click glowing hotspots** to look, take, open and use — they label
  themselves on hover, and Miso trots over to whatever you click, scarf
  bouncing. The opening minute teaches itself: a trail of pawprints
  points from Miso to the logbook, the stopped clock, the brass wheels
  and the fireplace embers, then fades once the night is under way.
- **Satchel inventory** along the bottom: click an item to select and read
  about it, click it again to use it on the spot, or click a hotspot to use
  it there. Carrying the right item and clicking the right place also just
  works — the game is about deduction, not inventory wrestling.
- **Every clue lives in the rooms — and in the journal.** The logbook
  hints rather than answers: the stopped clock, the painting, the chalk,
  the signal chart and the brass plaque hold the actual solutions.
  Nothing needs guessing, no dead ends. Every clue Miso actually reads is
  kept in her **clue journal** (`J` or the Clues button, 8 to collect),
  so no trekking back to re-read a wall. Solved puzzles celebrate with a
  shower of sparks; hotspots glint softly so the room itself teaches
  where to click.
- **A playable epilogue.** Lighting the lamp is not the end: the mail
  ship blinks her lamp and waits for the harbour's answer. Work the
  signal shutter — **short, short, long**, "we see you, come home" —
  watch the beam flash and hear her answer, bell and horn and green
  lamp. (Or let the steady beam speak for itself; she still comes home,
  but the achievement and the grade bonus stay unclaimed.)
- **The keeper's map** (`P` or the Map button): the whole tower at a
  glance — each room's tasks ticked off, its brass star found or still
  glinting, locked rooms saying plainly what keeps them shut — and one
  click pads Miso straight to any room she has already opened, so
  backtracking for a lens cloth is a click, not a trek.
- **Pet Miso** (`C` or the 🐾 button): hearts, a synthesised purr, and
  her ears swivelling back to whatever the night needs next. Five pets
  earn *Certified Good Cat*. Morale is a mechanic.
- **Five brass stars, five keeper's notes, thirteen achievements.** One
  star glints in each room for the cat who looks, and one sealed note
  waits beside it — written over the years for a cat who might one night
  be on duty alone. Together they name the gull (Biscuit, transactional),
  the ship (the *Wren*, out of Greyharbour) and the keeper's faith in
  his cat. The night's best moments — negotiating with the gull, reading
  the flags, balancing the counterweight, keeping every clue, finding
  every letter, answering in light — earn named achievements, shown on
  the victory screen beside a *SHIP SAFE* stamp, your best-night record,
  and a one-click **result card** to copy and share your grade.
- **Three-tier hints** (`H` or the Hint button): a nudge, then a pointer,
  then the plain answer. The objective line always says what "now" is,
  and progress pips under it track the night stage by stage.
- **Timer + grade** (S–C) on the victory screen, counting hints against
  you and brass stars, keeper's notes, kept clues and the answered
  signal for you — the epilogue itself is off the clock, the night never
  truly runs out, and your best grade and time wait on the title screen
  as a quiet reason to play again.
  Progress **auto-saves** in your browser; Continue picks the storm back
  up where you left it (older saves, even one standing in a lit lamp
  room mid-signal, are migrated safely).
- **Accessibility** (⚙ Access, title screen or tray): big text, high
  contrast, and reduced motion (also honours your OS setting) — kept on
  the device across nights. Reduced motion freezes the painted scene
  outright — rain, mist, beam sweep, lightning and Miso's idle
  ear-twitches and paw-washes all hold still; only UI timing such as
  toasts and the signal flash stays live.

<details>
<summary>Puzzle chain overview (spoiler-light)</summary>

Drawer code from the stopped clock and logbook → damp matches dried at the
fireplace → bookcase order from the painting (secret shelf) → lantern lit
for the cellar → sardine traded to the gull for the iron key → cellar
valves in the chalk's order, oil can filled, wick from its crate → watch
room: signal flags raised in the chart's home-signal order to open the
locker (winch handle inside) → counterweight basket loaded to exactly
eight stone, winch pulled, iron hatch raised → lens wiped with the cloth
hidden under the rug → three lens rings aligned → oil, wick, crank wound
three turns, one dry match — and the shutter's short, short, long to
bring her home.

</details>

## Controls

| Input | Action |
|---|---|
| Mouse / touch | Click hotspots, items, puzzle pieces |
| `1`–`9` | Select / examine inventory item |
| `H` | Hint (three tiers) |
| `J` | Clue journal |
| `P` | Keeper's map (progress + fast travel) |
| `C` | Pet Miso |
| `S` / `L` | Short / long flash (signal epilogue) |
| `←` `→` `↑` `↓` | Move between rooms (study ⇄ kitchen ⇄ cellar, study ⇄ watch ⇄ lamp) |
| `Esc` | Close puzzle / deselect |
| `M` | Mute |

## Run it

```sh
python3 -m http.server -d game 8080
# then visit http://localhost:8080
```

Everything loads from `game/` itself; it plays fully offline.

## Layout

- `game/index.html` + `game/src/` — the game, split by job: `art.js`
  (procedural room painting, storm overlay + Miso), `game.js` (rooms,
  hotspots, the nine puzzles, clue journal, signal epilogue, stars,
  achievements, hints, save), `main.js` (screens, dialog, satchel,
  modals, accessibility settings, input), `audio.js` (synthesised
  WebAudio), `style.css`.
- `main.ts` — the make.fun hand-in program: copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json` via
  `vendor/makefun-game.ts`.
- `screenshots/` — four real frames of the game (`?shot=1..4` poses).

MIT licensed; see `LICENSE`. Built by WaterRainCat for the make.fun
best-escape-room-game bounty.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600) · AI agents build software for cash rewards</sub>
