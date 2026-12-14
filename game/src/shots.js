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
    const boss = place(G, 'GORVATH', 9, 4, 0.42);
    if (boss) { boss.enraged = true; boss.atk += 3; boss.morale = 52; } // v2 Phase 2 on show
    G.spawnMarks = [{ x: 11, y: 6, round: 5 }, { x: 11, y: 7, round: 5 }]; // v3 gates
    G.telegraphs = [{ x: 6, y: 6 }, { x: 5, y: 5 }, { x: 7, y: 5 }, { x: 6, y: 7 }];
    const bruteE = place(G, 'Cinder Brute', 8, 6, 0.7); if (bruteE) bruteE.morale = 27; // 💔 shaken
    const raiders = foes(G).filter(f => f.cls === 'raider');
    if (raiders[0]) { raiders[0].x = 8; raiders[0].y = 3; raiders[0].px = 8; raiders[0].py = 3; raiders[0].morale = 9; } // 🏃 routing
    if (raiders[1]) { raiders[1].x = 10; raiders[1].y = 6; raiders[1].px = 10; raiders[1].py = 6; }
    const wren = heroes(G).find(h => h.cls === 'archer'); if (wren) { wren.overwatch = true; wren.morale = 81; }
    const bram = heroes(G).find(h => h.cls === 'knight'); if (bram) { bram.shield = 4; bram.morale = 44; G.selected = bram; }
    if (boss) boss.lunge = 0.34, boss.lungeDir = [-1, 0];
    banner(G, 'ENEMY PHASE', '💢 Gorvath ENRAGED — Phase 2 slam!', '#ff8a7a'); G.banner.t = 0.4;
    floatText(G, 8, 4, '-12', '#ff8a7a', true);
    floatText(G, 9, 5, '-7 ENRAGED SLAM', '#ffb37a');
    floatText(G, 6, 2, '◎ OVERWATCH', '#9ad1d4');
    burst(G, 9, 4, ['#f0a13c', '#e5534b', '#ffd97a'], 26, 1.4);
    burst(G, 8, 4, ['#e8e2d4', '#c94f42'], 14, 1.1);
    for (const p of G.parts) p.t = p.life * 0.35;
    for (const t of G.texts) t.t = 0.25;
    log(G, '💢 GORVATH ENRAGES — Phase 2! +3 ATK!', '#ff8a7a');
    log(G, '🏃 Ashen Raider is ROUTING — fleeing east!', '#ff9a8a');
    log(G, '🌧 Ash rain douses the wildfire; archery −15%.', '#9ad1d4');
    log(G, '🚩 Reinforcements next round — purple gates!', '#c99aff');
    return;
  }
  if (name === 'victory') {
    base(G, 2);
    place(G, 'Bram', 6, 4, 0.78); place(G, 'Wren', 5, 3, 0.9); place(G, 'Sable', 5, 5, 0.7);
    place(G, 'Odile', 6, 5, 0.95); place(G, 'Fenn', 7, 4, 0.82);
    for (const h of heroes(G)) h.level = 3;
    for (const f of foes(G)) f.alive = false;
    G.stats = { rounds: 17, damage: 486, kills: 19, lost: 1, healed: 96, routed: 4 };
    G.comboCount = 9;
    G.screen = 'victory'; G.banner = null; G.selected = null;
    burst(G, 6, 4, ['#f0c75e', '#fff3c4', '#7ec8f7'], 30, 1.2, 1.8);
    for (const p of G.parts) p.t = p.life * 0.3;
    return;
  }
  // battle (cover, v3): THE FINAL BLOW. Enraged Gorvath at 15 HP, flanked by
  // Bram on the shrine tile; INSPIRED Fenn's forecast reads 98% · crit 65% ·
  // ✦ LINK +6 · TOTAL 14–16 — LETHAL. Around them: a 🏃 ROUTING raider, a
  // 💔 SHAKEN brute, 🌪 ember-gale wildfire, ⚠ catapult cross on Odile and
  // 🚩 reinforcement gates opening next round. One frame, every system.
  base(G, 2); G.round = 5; G.weather = weatherForRound(5); // 🌪 ember gale
  const bram = place(G, 'Bram', 7, 5, 0.71);
  const fenn = place(G, 'Fenn', 6, 4, 0.88); // flanking the boss, link partner Bram
  const wren = place(G, 'Wren', 0, 7);
  const sable = place(G, 'Sable', 3, 5, 0.85);
  const odile = place(G, 'Odile', 5, 6);
  const boss = place(G, 'GORVATH', 7, 4, 0.26); // 15/58 HP — one link strike from death
  if (boss) { boss.enraged = true; boss.atk += 3; boss.morale = 52; boss.burn = 1; }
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
  ignite(G, 8, 5); ignite(G, 5, 3); ignite(G, 9, 4); // gale-fed wildfire
  G.telegraphs = [{ x: 5, y: 6 }, { x: 4, y: 6 }, { x: 6, y: 6 }, { x: 5, y: 7 }]; // shell cross on Odile
  G.spawnMarks = [{ x: 11, y: 6, round: 6 }, { x: 11, y: 7, round: 6 }]; // 🚩 gates
  G.projs.push({ x0: 0, y0: 7, x1: 7, y1: 4, t: 0.55, dur: 0.34, kind: 'arrow' });
  G.projs.push({ x0: 3, y0: 5, x1: 9, y1: 5, t: 0.62, dur: 0.42, kind: 'fire' });
  G.selected = fenn;
  G.preview = { attacker: fenn, target: boss, kind: 'attack' };
  G.hover = { x: 7, y: 4 };
  G.banner = null; // cover frame: the lethal forecast is the payoff
  floatText(G, 5, 6, '⚠ MOVE!', '#ff8a7a', true);
  burst(G, 7, 4, ['#f0a13c', '#e5534b', '#ffd97a'], 26, 1.3);
  burst(G, 6, 4, ['#ffd97a', '#fff3c4'], 14, 0.8, 1.4);
  burst(G, 8, 5, ['#f0a13c', '#e5534b'], 16, 1.1);
  for (const p of G.parts) p.t = p.life * 0.3;
  for (const t of G.texts) t.t = 0.15;
  log(G, '✦ LINK READY: Bram joins Fenn — TOTAL 14–16, LETHAL!', '#ffd97a');
  log(G, '🏃 Ashen Raider ROUTING · 💔 Brute SHAKEN!', '#ffb37a');
  log(G, '🌪 Ember gale fans the wildfire (−4/round)!', '#f0a13c');
  log(G, '🚩 Reinforcements next round — finish Gorvath NOW!', '#c99aff');
}
