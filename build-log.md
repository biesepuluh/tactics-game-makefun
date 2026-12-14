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

## v2 update (14 Dec 2026)

Three new systems, all visible in the cover screenshot (`?shot=battle`):

- **✦ Link Attack** — an ally beside the target joins the strike for bonus
  damage (once per round per ally, both sides). Forecast panel shows the
  link partner, gold/cyan link lines on the board, and TOTAL DAMAGE.
- **⚠ Siege Catapult** — from round 2, a telegraphed cross of red ⚠ tiles
  around the most clustered hero; 6 damage to anyone (either side) still
  there at end of the player turn. Enemy AI scoring flees the zones.
- **🔥 Wildfire** — catapult shells and fireballs ignite ground tiles:
  3 damage/round to occupants, +2 movement cost to cross, spreads to
  adjacent ember pines, burns out after 2 rounds. Hazard warning chip in HUD.
- **💢 Boss Phase 2** — Gorvath enrages below 50% HP: +3 ATK, slam 4→7,
  red aura + ENRAGED tag (shown in `?shot=enemy`).
- Cover restaged: link forecast vs the Brute, catapult cross on Odile,
  wildfire in the pines, arrow + fireball mid-flight, hazard log lines.

## v3 update (14 Dec 2026)

Three new systems plus a smarter AI, all visible in the cover screenshot
(`?shot=battle`, restaged as the final blow against Gorvath):

- **💜 Morale & Rout** — per-unit morale 0–100 with a violet bar under every
  HP bar. Wounds/crits/flanks/link hits/shelling/wildfire/ally deaths break
  nerve; kills, Mend (+28 rally), shaman ash-chant, objective holds and
  quiet rounds restore it. ⭐ INSPIRED ≥75 (+10% hit, +1 dmg), 💔 SHAKEN <35
  (−15% hit, −1 dmg), 🏃 ROUTING ≤15 (cannot attack; foes flee east and
  leave the battle counted as routed, heroes move-only to regroup). Boss
  morale floors at 40. Forecast predicts shake/rout before you commit.
- **🌪 Weather fronts** — rotate every two rounds: ☀ Clear Dusk (+5% hit),
  🌧 Ash Rain (douses wildfire, ranged −15%, fireball −2, no ignition),
  🌪 Ember Gale (ranged −10%, wildfire 4/round and always spreads). Drawn
  on the board (rain streaks / ember streaks), banner + HUD chip + forecast
  modifier line.
- **🚩 Reinforcement waves** — per-mission waves telegraphed one round ahead
  with purple 🚩 gates; arrivals spawn INSPIRED (morale 82) at player-phase
  start so the player can react. HUD chip + banner + log.
- **AI v3** — focus-fire memory (finish the hero a comrade hurt), prey on
  shaken heroes and value rout/shake outcomes, set up link attacks, boss
  hunts clusters for slam, ranged kiting, exposure counting (heroes who
  could hit the tile next turn), wounded/shaken retreat toward cover and
  the shaman, shaman rallies broken allies before healing, routers flee.
- Cover restaged: enraged Gorvath at 15/58 HP flanked by Bram; INSPIRED
  Fenn forecast 98% · 8–10 (crit 65%) · ✦ LINK +6 · TOTAL 14–16 — LETHAL;
  routing raider, shaken burning brute, gale wildfire, catapult cross on
  Odile, reinforcement gates, arrow + fireball mid-flight.
- War Banner perk (+25 starting morale); victory stats add routed + links;
  unit cards and forecast panel show morale state; help/menu/briefings
  rewritten for the new systems.

## v4 update (14 Dec 2026)

Three new systems plus elite variants, all visible in the cover screenshot
(`?shot=battle`, restaged as the final blow with every system live):

- **⛓ Chain Momentum** — consecutive hero hits stack a chain counter (big
  HUD panel, carrier gold ring + tag, forecast line). Next hero strike gains
  +5% hit / +1 damage per link (caps +15% / +4). Momentum carries through
  the enemy phase, but any hero miss, or the carrier being wounded/falling,
  breaks it. Enemy AI target scoring adds a growing bonus for hitting the
  carrier, so protecting the carrier is a real positioning problem.
- **⚑ War Standards** — two capturable tall banners per mission (blue =
  yours, red = Court, grey = neutral, labelled with the buff). End a move on
  one to capture; each held standard gives the whole side +5% hit and
  +5 morale/round regen, both held adds +1 damage. Capture swings nearby
  morale, undo un-captures, HUD tracks ⚑ score, and enemy AI scoring values
  seizing neutral banners and recapturing hero-held ones even higher.
- **🌋 Boss Phase 3 + 👑 Elites** — below 25% HP Gorvath cracks permanent
  lava fissures around himself and under the two nearest heroes (−5/phase
  to occupants, +2 movement cost, AI avoids them), summons a crowned elite
  raider guard, and gains +2 ATK/SPD with a molten double aura. Elite
  variants (gold crown, +8 HP / +2 ATK / +1 DEF, morale 85) anchor the
  brute in every mission.
- Cover restaged: ⛓ CHAIN x3 (carrier Bram) feeding INSPIRED Fenn's forecast
  98% · 11–13 (crit 65%) · ✦ LINK +6 · TOTAL 17–19 — LETHAL vs 🌋 Phase-3
  Gorvath at 14/58 HP; Sable on the captured ⚑ West Standard, 👑 elite
  brute by the enemy-held East Standard (⚑ 1–1), lava cracks, routing
  raider, gale wildfire, catapult cross, reinforcement gates.
- Enemy shot: Phase-3 slam in ash rain with chain carrier hunted and east
  standard recaptured. Victory stats add best chain + standards captured.
  Help, menu, briefings, forecast notes and unit cards cover the new rules.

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
- Headless simulation: AI phases run to completion, idle heroes are wiped
  (AI moves, flanks, focuses weak targets, game-over triggers). v3 checks:
  weather cycle, inspired/shaken forecast modifiers, rout prediction,
  routing foe flees off-board and is counted, boss never routs, ash rain
  blocks ignition, reinforcement gates telegraph then spawn on schedule.
  v4 checks: standard capture/recapture/undo + forecast buff, chain bonus
  caps, hit advances chain, carrier wound breaks it, elite stats, Phase 3
  trigger with lava + elite-guard summon, AI wounds the chain carrier in
  12/12 staged enemy phases, cover forecast lethal on the low roll.
- All four `?shot=` scenes rendered headless at 1280×720 and visually
  inspected; layout fixes applied (turn-order strip overlap, banner height,
  briefing overlay contrast). JPEGs compressed well under the 262144-byte cap.
- Dossier built via `MAKEFUN_OUTPUT_DIR=/tmp/tactics-out node main.ts`
  without errors and under the size caps (see final report for exact bytes).
