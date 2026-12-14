# Emberfall Tactics — Hold the Ashen Ford

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/biesepuluh/tactics-game-makefun/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/biesepuluh/tactics-game-makefun/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics campaign in the browser: five heroes, an isometric
battlefield, and three missions against the Ashen Court raiders. Seize the
river ford, defend the lantern shrine through the night, then bring down
Gorvath, the Ford-Breaker. Every number is on the table — hit chances,
damage ranges, cover and flanking modifiers — before you commit to a strike.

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
- **✦ Link Attack (v2):** that flanking ally also joins the strike for bonus
  damage (once per round per ally). The forecast shows the link partner and
  the big **TOTAL DAMAGE** before you commit — positioning pays twice.
- **⚠ Siege Catapult & 🔥 Wildfire (v2):** from round 2 the Ashen Court
  telegraphs a cross of red ⚠ tiles around your most clustered hero; anyone
  still standing there at end of your turn takes 6 damage (both sides!) and
  the shells ignite wildfire. Fireballs ignite it too: burning ground deals
  3/round, slows movement, and spreads through ember pines. Enemy AI flees
  shell zones and flames. Gorvath **enrages below 50% HP** (Phase 2: +3 ATK,
  harder slam).
- **Abilities (Q):** Knight *Shield Bash* (stun), Archer *Overwatch* (shoots
  the first enemy that moves in range), Pyromancer *Fireball* (area blast
  that sets targets Burning), Cleric *Mend* (heal + shield), Rogue
  *Backstab* (passive crits). Cooldowns tick down each round.
- **Enemy phase:** raiders, hex archers, brutes and an ash shaman (who heals
  her allies) hunt your weakest heroes, use cover and high ground, and go for
  the objective. Gorvath's slam shakes every hero standing beside him.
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
- ✦ Link attacks, ⚠ telegraphed siege-catapult zones, 🔥 spreading wildfire
  terrain, and a boss Phase 2 enrage
- Enemy AI that scores every reachable tile for damage, kills, cover,
  height and objective pressure — and flees catapult zones and wildfire
- XP / level-ups, between-mission perk draft, permadeath toggle, save/continue
- Procedural WebAudio sound effects (no audio files), seeded RNG
  (`?seed=N`), screenshot scenes (`?shot=battle|campaign|enemy|victory`)

## Screenshots

- `screenshots/01-battle.jpg` — holding the ford: ✦ link-attack forecast,
  ⚠ catapult telegraph, 🔥 wildfire
- `screenshots/02-campaign.jpg` — campaign map and mission briefing
- `screenshots/03-enemy.jpg` — enemy phase: 💢 enraged Gorvath (Phase 2) slams the line
- `screenshots/04-victory.jpg` — victory screen with campaign statistics

## Layout

- `game/` — the game (`index.html` + `src/*.js`: config, world rules + AI,
  renderer, input, audio, screenshot staging)
- `main.ts`, `vendor/` — make.fun starter-kit entry point and dossier builder
- `serve.ts` — tiny local static server for development
