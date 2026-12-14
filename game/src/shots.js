// Screenshot scenes (?shot=battle|campaign|enemy|victory): real game states,
// staged mid-action so each frame shows the actual systems at work.
import { newCampaign, startMission, burst, floatText, banner, log, heroes, foes, ignite } from './world.js';
import { weatherForRound } from './config.js';

function place(G, name, x, y, hpFrac = 1) {
  const u = G.units.find(v => v.name === name) || G.units.filter(v => v.name.startsWith(name))[0];
  if (!u) return null;
  u.x = x; u.y = y; u.px = x; u.py = y; u.hp = Math.max(1, Math.round(u.maxhp * hpFrac));
  return u;
}
function base(G, missionIdx) {
  newCampaign(G); G.frozen = true; G.time = 2.35;
  startMission(G, missionIdx);
  G.log = [];
}
export function stageShot(G, name) {
  if (name === 'campaign') {
    base(G, 1);
    G.heroes.knight.level = 2; G.heroes.mage.level = 2;
    for (const h of heroes(G)) { h.level = h.cls === 'knight' || h.cls === 'mage' ? 2 : 1; h.hp = h.maxhp; }
    G.screen = 'briefing'; G.banner = null; G.selected = null;
    return;
  }
  if (name === 'enemy') {
    base(G, 2); G.round = 4; G.phase = 'enemy';
    G.weather = weatherForRound(4); // 🌧 ash rain front (wildfire doused)
    place(G, 'Bram', 8, 4, 0.62); place(G, 'Fenn', 9, 5, 0.8); place(G, 'Wren', 6, 2);
    place(G, 'Sable', 6, 6, 0.9); place(G, 'Odile', 7, 6);
    const boss = place(G, 'GORVATH', 9, 4, 0.22);
    if (boss) { boss.enraged = true; boss.phase3 = true; boss.atk += 5; boss.morale = 48; } // v4 🌋 Phase 3 on show
    G.lavas = [{ x: 8, y: 4 }, { x: 9, y: 5 }, { x: 10, y: 4 }]; // lava under Bram & Fenn
    G.standards[0].owner = 'hero'; G.standards[1].owner = 'foe'; // ⚑ 1–1, east banner lost
    const bram0 = heroes(G).find(h => h.cls === 'knight');
    if (bram0) G.chain = { count: 2, carrierId: bram0.id }; // ⛓ carrier hunted in enemy phase
    G.spawnMarks = [{ x: 11, y: 6, round: 5 }, { x: 11, y: 7, round: 5 }]; // v3 gates
    G.telegraphs = [{ x: 6, y: 6 }, { x: 5, y: 5 }, { x: 7, y: 5 }, { x: 6, y: 7 }];
    const bruteE = place(G, 'Cinder Brute', 8, 6, 0.7); if (bruteE) bruteE.morale = 27; // 💔 shaken
    const raiders = foes(G).filter(f => f.cls === 'raider');
    if (raiders[0]) { raiders[0].x = 8; raiders[0].y = 3; raiders[0].px = 8; raiders[0].py = 3; raiders[0].morale = 9; } // 🏃 routing
    if (raiders[1]) { raiders[1].x = 10; raiders[1].y = 6; raiders[1].px = 10; raiders[1].py = 6; }
    const wren = heroes(G).find(h => h.cls === 'archer'); if (wren) { wren.overwatch = true; wren.morale = 81; }
    const bram = heroes(G).find(h => h.cls === 'knight'); if (bram) { bram.shield = 4; bram.morale = 44; G.selected = bram; }
    if (boss) boss.lunge = 0.34, boss.lungeDir = [-1, 0];
    banner(G, 'ENEMY PHASE', '🌋 Gorvath PHASE 3 — lava cracks, chain carrier hunted!', '#ff7a3c'); G.banner.t = 0.4;
    floatText(G, 8, 4, '-12', '#ff8a7a', true);
    floatText(G, 9, 5, '-7 PHASE 3 SLAM', '#ffb37a');
    floatText(G, 6, 2, '◎ OVERWATCH', '#9ad1d4');
    burst(G, 9, 4, ['#f0a13c', '#e5534b', '#ffd97a'], 26, 1.4);
    burst(G, 8, 4, ['#e8e2d4', '#c94f42'], 14, 1.1);
    for (const p of G.parts) p.t = p.life * 0.35;
    for (const t of G.texts) t.t = 0.25;
    log(G, '🌋 GORVATH PHASE 3! Lava cracks under Bram & Fenn!', '#ff7a3c');
    log(G, '⛓ Chain x2 carrier Bram is being hunted — one wound breaks it!', '#ffd97a');
    log(G, '⚑ East Standard recaptured by the Court — standards 1–1!', '#ff9a8a');
    log(G, '🏃 Ashen Raider ROUTING · 🌧 rain douses wildfire.', '#9ad1d4');
    return;
  }
  if (name === 'victory') {
    base(G, 2);
    place(G, 'Bram', 6, 4, 0.78); place(G, 'Wren', 5, 3, 0.9); place(G, 'Sable', 5, 5, 0.7);
    place(G, 'Odile', 6, 5, 0.95); place(G, 'Fenn', 7, 4, 0.82);
    for (const h of heroes(G)) h.level = 3;
    for (const f of foes(G)) f.alive = false;
    G.stats = { rounds: 17, damage: 486, kills: 19, lost: 1, healed: 96, routed: 4, chainBest: 7, standardsTaken: 5 };
    G.comboCount = 9;
    G.screen = 'victory'; G.banner = null; G.selected = null;
    burst(G, 6, 4, ['#f0c75e', '#fff3c4', '#7ec8f7'], 30, 1.2, 1.8);
    for (const p of G.parts) p.t = p.life * 0.3;
    return;
  }
  // battle (cover, v4): THE FINAL BLOW, EVERY SYSTEM AT ONCE. 🌋 Phase-3
  // Gorvath at 14 HP flanked by Bram; ⛓ CHAIN x3 carrier Bram feeds INSPIRED
  // Fenn's forecast (+15% hit, +3 dmg, ✦ LINK, crit 65% — LETHAL); Sable
  // stands on the captured ⚑ West Standard while the 👑 elite brute guards
  // the enemy-held East Standard; lava cracks, 🏃 routing raider, 💔 shaken
  // brute, 🌪 gale wildfire, ⚠ catapult cross, 🚩 reinforcement gates.
  base(G, 2); G.round = 5; G.weather = weatherForRound(5); // 🌪 ember gale
  const bram = place(G, 'Bram', 7, 5, 0.71);
  const fenn = place(G, 'Fenn', 6, 4, 0.88); // flanking the boss, link partner Bram
  const wren = place(G, 'Wren', 0, 7);
  const sable = place(G, 'Sable', 4, 3, 0.85); // standing on the captured ⚑ standard
  const odile = place(G, 'Odile', 5, 6);
  const boss = place(G, 'GORVATH', 7, 4, 0.24); // 14/58 HP — phase 3, one strike from death
  if (boss) { boss.enraged = true; boss.phase3 = true; boss.atk += 5; boss.morale = 48; boss.burn = 1; }
  if (bram) G.chain = { count: 3, carrierId: bram.id }; // ⛓ three straight hits landed
  G.standards[0].owner = 'hero'; G.standards[1].owner = 'foe'; // ⚑ west yours, east theirs
  G.lavas = [{ x: 8, y: 4 }, { x: 7, y: 3 }, { x: 6, y: 5 }]; // 🌋 cracks around the boss
  if (bram) { bram.level = 3; bram.atk += 2; bram.morale = 72; bram.moved = true; }
  if (fenn) { fenn.level = 3; fenn.atk += 2; fenn.morale = 86; fenn.moved = true; fenn.linkUsed = false; }
  if (wren) { wren.level = 3; wren.morale = 68; wren.overwatch = true; }
  if (sable) { sable.level = 3; sable.morale = 72; }
  if (odile) odile.morale = 57;
  const brute = place(G, 'Cinder Brute', 9, 5, 0.53);
  if (brute) { brute.morale = 27; brute.burn = 2; } // 💔 shaken + burning
  const raiders = foes(G).filter(f => f.cls === 'raider');
  if (raiders[0]) { raiders[0].x = 8; raiders[0].y = 8; raiders[0].px = 8; raiders[0].py = 8; raiders[0].hp = 7; raiders[0].morale = 9; } // 🏃 routing
  if (raiders[1]) { raiders[1].x = 10; raiders[1].y = 6; raiders[1].px = 10; raiders[1].py = 6; raiders[1].hp = 13; raiders[1].morale = 44; }
  const hexers = foes(G).filter(f => f.cls === 'hexer');
  if (hexers[0]) { hexers[0].x = 10; hexers[0].y = 2; hexers[0].px = 10; hexers[0].py = 2; }
  if (hexers[1]) { hexers[1].x = 11; hexers[1].y = 4; hexers[1].px = 11; hexers[1].py = 4; hexers[1].morale = 38; }
  const shaman = place(G, 'Ash Shaman', 11, 5);
  if (shaman) shaman.morale = 70;
  ignite(G, 5, 3); ignite(G, 9, 4); ignite(G, 3, 6); // gale-fed wildfire (8,5 is the east standard)
  G.telegraphs = [{ x: 5, y: 6 }, { x: 4, y: 6 }, { x: 6, y: 6 }, { x: 5, y: 7 }]; // shell cross on Odile
  G.spawnMarks = [{ x: 11, y: 6, round: 6 }, { x: 11, y: 7, round: 6 }]; // 🚩 gates
  G.projs.push({ x0: 0, y0: 7, x1: 7, y1: 4, t: 0.55, dur: 0.34, kind: 'arrow' });
  G.projs.push({ x0: 4, y0: 3, x1: 9, y1: 5, t: 0.62, dur: 0.42, kind: 'fire' });
  G.selected = fenn;
  G.preview = { attacker: fenn, target: boss, kind: 'attack' };
  G.hover = { x: 7, y: 4 };
  G.banner = null; // cover frame: the lethal forecast is the payoff
  floatText(G, 5, 6, '⚠ MOVE!', '#ff8a7a', true);
  floatText(G, 7, 5, '⛓ CHAIN x3!', '#ffd97a', true);
  burst(G, 7, 4, ['#f0a13c', '#e5534b', '#ffd97a'], 26, 1.3);
  burst(G, 6, 4, ['#ffd97a', '#fff3c4'], 14, 0.8, 1.4);
  burst(G, 8, 5, ['#f0a13c', '#e5534b'], 16, 1.1);
  for (const p of G.parts) p.t = p.life * 0.3;
  for (const t of G.texts) t.t = 0.15;
  log(G, '⛓ CHAIN x3! Fenn next: +15% hit, +3 dmg — miss breaks it!', '#ffd97a');
  log(G, '⚑ Sable holds the West Standard (+5% hit) — east is theirs!', '#7ec8f7');
  log(G, '🌋 PHASE 3 Gorvath at 14 HP — lava cracks, elite guard near!', '#ff7a3c');
  log(G, '✦ LINK READY: Bram joins Fenn — LETHAL. Finish him NOW!', '#ffd97a');
}
