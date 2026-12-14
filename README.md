# Emberfall Tactics — Hold the Ashen Ford

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/biesepuluh/tactics-game-makefun/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/biesepuluh/tactics-game-makefun/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics campaign in the browser: five heroes, an isometric
battlefield, and three missions against the Ashen Court raiders. Seize the
river ford, defend the lantern shrine through the night, then bring down
Gorvath, the Ford-Breaker. Every number is on the table — hit chances,
damage ranges, cover, flanking, **chain momentum**, **war standards**,
**morale** and **weather** modifiers — before you commit to a strike. Stack
consecutive hits into a chain the enemy hunts your carrier to break, capture
the banners for squad-wide buffs, and break the warband's nerve until they
rout off the field.

Built for the make.fun bounty
[Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).
Pure HTML canvas + ES modules, no libraries, no network: it runs fully offline.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts   # then open http://localhost:8080
```

## How to play

- **Your phase:** click a hero. Blue tiles are movement (dashed line previews
  the path), red tiles are attack targets. Click an enemy to see the attack
  forecast — hit %, damage range, cover / high-ground / flanking modifiers —
  then **Confirm Attack**. Each hero may move once and act once, in any order;
  **↩ Undo** takes back a move before attacking.
- **Terrain matters:** forest gives −20% to be hit, high ground grants +1
  archer range and +10% hit, rivers and basalt rock block movement, and the
  gold ★ tile is the mission objective.
- **Flanking:** an ally standing beside your target adds +15% hit and +2
  damage. The rogue's flanking hits crit for +6.
- **⛓ Chain Momentum (v4):** consecutive hero hits stack a **CHAIN** counter
  (big HUD panel + forecast line). The next hero strike gains **+5% hit and
  +1 damage per link** (caps +15% / +4). Momentum carries through the enemy
  phase, but the carrier is marked with a gold ring: **any hero miss, or the
  carrier being wounded or falling, breaks the chain** — and the enemy AI
  actively hunts the carrier to snap it. Attack order matters every phase.
- **⚑ War Standards (v4):** two tall capturable banners per mission. End a
  move on one to claim it (enemies recapture the same way, and the AI will).
  Each held standard gives your whole side **+5% hit** and **+5 morale/round**
  regen; holding **both** adds **+1 damage**. Capture swings nearby nerve,
  the HUD tracks the score (⚑ 1–1), and undoing the move un-captures.
- **✦ Link Attack (v2):** that flanking ally also joins the strike for bonus
  damage (once per round per ally). The forecast shows the link partner and
  the big **TOTAL DAMAGE** before you commit — positioning pays twice.
- **⚠ Siege Catapult & 🔥 Wildfire (v2):** from round 2 the Ashen Court
  telegraphs a cross of red ⚠ tiles around your most clustered hero; anyone
  still standing there at end of your turn takes 6 damage (both sides!) and
  the shells ignite wildfire. Fireballs ignite it too: burning ground deals
  3/round, slows movement, and spreads through ember pines. Enemy AI flees
  shell zones and flames. Gorvath **enrages below 50% HP** (Phase 2: +3 ATK,
  harder slam), and **🌋 Phase 3 below 25% HP (v4)** cracks permanent **lava
  fissures** (−5/phase to occupants, +2 move cost) under your nearest heroes,
  summons a **👑 elite guard**, and gains +2 ATK/SPD. Crowned **elite** foes
  (+8 HP, +2 ATK, +1 DEF, morale 85) anchor every mission.
- **💜 Morale & Rout (v3):** every unit has a violet morale bar. Wounds,
  crits, flanks, shelling and watching comrades fall break nerve; kills,
  Mend and holding the objective restore it. **⭐ INSPIRED** (≥75) +10% hit
  and +1 damage, **💔 SHAKEN** (<35) −15% hit and −1 damage, **🏃 ROUTING**
  (≤15) cannot attack at all — enemy routers flee east and leave the battle
  for good (counted separately from kills), routing heroes may only move to
  regroup. The forecast even warns *"this strike should ROUT the target!"*
  Gorvath can be shaken, never routed. The ash shaman rallies broken allies.
- **🌪 Weather fronts (v3):** a new front rolls in every two rounds —
  **☀ Clear Dusk** +5% hit for everyone, **🌧 Ash Rain** douses wildfire and
  ruins archery (ranged −15%, fireballs weaker, nothing ignites), **🌪 Ember
  Gale** ranged −10% while wildfire burns hotter (4/round) and always
  spreads. Rain and ember streaks are drawn on the board; the forecast shows
  the exact modifier.
- **🚩 Reinforcement waves (v3):** every mission has telegraphed waves —
  purple 🚩 gates mark where fresh enemies enter **next round**, and they
  arrive INSPIRED. Finish the objective (or the boss) before they settle.
- **Abilities (Q):** Knight *Shield Bash* (stun), Archer *Overwatch* (shoots
  the first enemy that moves in range), Pyromancer *Fireball* (area blast
  that sets targets Burning), Cleric *Mend* (heal + shield + morale rally),
  Rogue *Backstab* (passive crits). Cooldowns tick down each round.
- **Enemy phase:** raiders, hex archers, brutes and an ash shaman (who heals
  and rallies her allies) **focus fire** on the hero a comrade already hurt,
  **hunt your ⛓ chain carrier** to break momentum, **seize and recapture ⚑
  war standards**, prey on shaken heroes to rout them, set up their own link
  attacks, kite out of melee, count how many heroes could hit a tile before
  committing, and wounded/shaken foes retreat toward cover and their shaman.
  Gorvath hunts clustered heroes for his slam.
- **Campaign:** heroes earn XP, level up, rest between missions and choose one
  of three perks. Optional **permadeath** (menu toggle): fallen heroes never
  return. Progress auto-saves in the browser (Continue Campaign).

### Controls

| Input | Action |
| --- | --- |
| Mouse click | Select hero / move / target |
| Tab | Cycle ready heroes |
| 1–5 | Select hero |
| Q | Ability |
| U | Undo move |
| E | End turn |
| Space / Enter | Confirm forecast |
| Esc | Cancel / pause |
| H | Help |
| M | Mute |
| P | Pause |

## The campaign

1. **Hold the Ashen Ford** — seize the river crossing and hold it for two rounds.
2. **The Lantern Shrine** — defend the shrine for five rounds; never let a
   raider end a round standing on it.
3. **Gorvath, Ford-Breaker** — kill the boss while his warband closes in.

## Features

- Isometric 12×9 grid with forest cover, high ground, river, ford planks,
  rocks and objective shrines, all drawn in code
- 5 hero classes with distinct weapons, abilities, portraits and names;
  5 enemy types including a healing shaman and a slam-attacking boss
- Initiative (turn-order) strip, phase banners, battle log, unit cards,
  attack forecasts with link-attack totals, floating damage numbers,
  particles, screen shake
- ⛓ Chain momentum with a hunted carrier, ⚑ capturable war standards with
  side-wide buffs, 🌋 boss Phase 3 lava cracks + elite-guard summon, and
  👑 crowned elite enemy variants
- ✦ Link attacks, ⚠ telegraphed siege-catapult zones, 🔥 spreading wildfire
  terrain, and a boss Phase 2 enrage
- 💜 Morale & rout, 🌪 rotating weather fronts (clear / ash rain / ember
  gale), and 🚩 telegraphed reinforcement waves that arrive inspired
- Enemy AI that scores every reachable tile for damage, kills, routs, cover,
  height, exposure and objective pressure — focus fire, chain-carrier
  hunting, standard capture/recapture, kiting, tactical retreats, shaman
  rallies, and fleeing catapult zones, wildfire and lava
- XP / level-ups, between-mission perk draft (incl. War Banner morale),
  permadeath toggle, save/continue
- Procedural WebAudio sound effects (no audio files), seeded RNG
  (`?seed=N`), screenshot scenes (`?shot=battle|campaign|enemy|victory`)

## Screenshots

- `screenshots/01-battle.jpg` — THE FINAL BLOW, every system at once:
  ⛓ CHAIN x3 HUD feeding INSPIRED Fenn's lethal forecast (98% · crit 65% ·
  ✦ LINK +6 · TOTAL 17–19) on 🌋 Phase-3 Gorvath at 14 HP, ⚑ standards 1–1
  (Sable on the captured west banner, 👑 elite brute guarding the east),
  lava cracks, 🏃 routing raider, 🌪 gale wildfire, ⚠ catapult cross,
  🚩 reinforcement gates
- `screenshots/02-campaign.jpg` — campaign map and mission briefing
  (war standards + chain in the brief)
- `screenshots/03-enemy.jpg` — enemy phase in 🌧 ash rain: 🌋 Phase-3
  Gorvath slams the line, ⛓ chain carrier Bram hunted, ⚑ east standard
  recaptured, lava under the heroes
- `screenshots/04-victory.jpg` — victory screen: slain, routed, link,
  best-chain and standards-captured stats

## Layout

- `game/` — the game (`index.html` + `src/*.js`: config, world rules + AI,
  renderer, input, audio, screenshot staging)
- `main.ts`, `vendor/` — make.fun starter-kit entry point and dossier builder
- `serve.ts` — tiny local static server for development
