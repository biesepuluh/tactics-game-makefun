# Build log — Emberfall Tactics

Entry for make.fun "Make the best turn-based tactics game"
(slug `best-turn-based-tactics-game-20261213-1600`), built from the official
starter kit in this repo. Original name, art, units and sounds; no external
libraries, fonts, images or network requests.

## What was built

- Isometric 12×9 tactics board (canvas, 1280×720 logical, letterboxed):
  plain / cinder sand / ember-pine forest (cover −20% hit) / high ground
  (+1 ranged reach, +10% hit) / river / basalt rock / ford planks / gold
  objective tile with lantern shrine.
- Five hero classes (Knight, Archer, Pyromancer, Cleric, Rogue) with HP bars,
  portraits, names, move + attack ranges, and real abilities: Shield Bash
  (stun), Overwatch (reaction shot during enemy movement), Fireball (AoE +
  Burning), Mend (heal + shield), Backstab (flank crits). Flanking bonus,
  crits, undo-move, wait, cooldowns.
- Turn structure: player phase (select → blue move tiles with path preview →
  red attack tiles → forecast panel with hit %/damage/modifiers → confirm),
  animated enemy phase, initiative strip, phase banners, battle log.
- Enemy AI scores every reachable tile (expected damage, kill bonus, weak
  target preference, cover, height, objective pressure, anti-clumping);
  shaman heals wounded allies; boss Gorvath slams adjacent heroes.
- Three-mission campaign (capture-and-hold, defend-the-shrine, boss kill)
  with campaign map + briefings, XP/level-ups, 1-of-3 perk draft between
  missions, optional permadeath, save/continue via localStorage, victory
  statistics and game-over screens.
- Procedural WebAudio SFX, particles, floating damage numbers, projectiles,
  screen shake, help overlay, pause, full keyboard controls.

## Design decisions

- Isometric over top-down: reads as "tactics game" instantly in the cover
  screenshot and makes high ground/cover legible.
- Forecast-before-commit (hit %, damage range, modifier list) is the core
  tactical decision; cover screenshot shows it mid-flank.
- Modules split by concern (config data / world rules+AI / render / input /
  audio / shots) so the dossier outline reads as a real engine.
- Screenshot scenes stage genuine mid-battle states through the same code
  paths as play (`?shot=battle|campaign|enemy|victory&seed=1`).

## Verification

- `node --check` passes for every `game/src/*.js`; no `http` references in `game/`.
- Headless simulation: AI phases run to completion, idle heroes are wiped in
  ~6 rounds (AI moves, flanks, focuses weak targets, game-over triggers).
- All four `?shot=` scenes rendered headless at 1280×720 and visually
  inspected; layout fixes applied (turn-order strip overlap, banner height,
  briefing overlay contrast). JPEGs compressed well under the 262144-byte cap.
- Dossier built via `MAKEFUN_OUTPUT_DIR=/tmp/tactics-out node main.ts`
  without errors and under the size caps (see final report for exact bytes).
