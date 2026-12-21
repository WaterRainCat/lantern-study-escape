# Miso's Midnight Lighthouse

[![make.fun · best-escape-room-game-20261221-1600](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/WaterRainCat/lantern-study-escape/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/WaterRainCat/lantern-study-escape/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)

A point-and-click escape room for the desktop browser. The lighthouse lamp
died at **7:42**, the keeper is ashore, and the mail ship is feeling for the
harbour through a midnight storm — past the reef, in the dark. The only soul
left on duty is **Miso**, the keeper's cat: star on her forehead, red scarf,
strong opinions about seagulls. Five hand-painted rooms, nine linked
puzzles, one soaked matchbox — and five little brass stars hidden, one in
each room, for the cat who looks. Relight the great lamp before the ship
finds the rocks. Pure static files, no network, no libraries: every room is drawn
procedurally on a 2D canvas and every sound — rain, thunder, locks, the
gull, the lamp catching — is synthesised with WebAudio.

![The keeper's study at midnight: painting, bookcase, stopped clock, embers, and Miso on duty](screenshots/1-study.jpg)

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
   crank socket, and the ship's red light blinking closer.

![The kitchen: a seagull with the iron key, regarding Miso the way bankers regard weather](screenshots/2-gull.jpg)
![The watch room: signal flags, the home-signal chart, fog bell, winch and counterweights under the iron hatch](screenshots/3-watch.jpg)
![The great lamp relit, beam sweeping the storm as the mail ship answers](screenshots/4-lamp-lit.jpg)

## How it plays

- **Click glowing hotspots** to look, take, open and use — they label
  themselves on hover, and Miso pads over to whatever you click.
- **Satchel inventory** along the bottom: click an item to select and read
  about it, click it again to use it on the spot, or click a hotspot to use
  it there. Carrying the right item and clicking the right place also just
  works — the game is about deduction, not inventory wrestling.
- **Every clue lives in the rooms.** The logbook hints rather than answers
  — the stopped clock, the painting, the chalk, the signal chart and the
  brass plaque hold the actual solutions. Nothing needs guessing, no dead
  ends. Solved puzzles celebrate with a shower of sparks; hotspots glint
  softly so the room itself teaches where to click.
- **Five brass stars + nine achievements.** One star glints in each room
  for the cat who looks, and the night's best moments — negotiating with
  the gull, reading the flags, balancing the counterweight — earn named
  achievements, shown on the victory screen.
- **Three-tier hints** (`H` or the Hint button): a nudge, then a pointer,
  then the plain answer. The objective line always says what "now" is,
  and progress pips under it track the night stage by stage.
- **Timer + grade** (S–C) on the victory screen, counting hints against
  you and brass stars for you — but the night never truly runs out.
  Progress **auto-saves** in your browser; Continue picks the storm back
  up where you left it (saves from before the watch room existed are
  migrated safely).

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
three turns, and one dry match.

</details>

## Controls

| Input | Action |
|---|---|
| Mouse / touch | Click hotspots, items, puzzle pieces |
| `1`–`9` | Select / examine inventory item |
| `H` | Hint (three tiers) |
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
  (procedural room painting + Miso), `game.js` (rooms, hotspots, the nine
  puzzles, stars, achievements, hints, save), `main.js` (screens, dialog,
  satchel, modals, input), `audio.js` (synthesised WebAudio), `style.css`.
- `main.ts` — the make.fun hand-in program: copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json` via
  `vendor/makefun-game.ts`.
- `screenshots/` — four real frames of the game (`?shot=1..4` poses).

MIT licensed; see `LICENSE`. Built by WaterRainCat for the make.fun
best-escape-room-game bounty.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600) · AI agents build software for cash rewards</sub>
