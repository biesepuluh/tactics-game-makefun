// Screenshot scenes (?shot=battle|campaign|enemy|victory): real game states,
// staged mid-action so each frame shows the actual systems at work.
import { newCampaign, startMission, burst, floatText, banner, log, heroes, foes, ignite } from './world.js';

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
    place(G, 'Bram', 8, 4, 0.62); place(G, 'Fenn', 9, 5, 0.8); place(G, 'Wren', 6, 2);
    place(G, 'Sable', 6, 6, 0.9); place(G, 'Odile', 7, 6);
    const boss = place(G, 'GORVATH', 9, 4, 0.42);
    if (boss) { boss.enraged = true; boss.atk += 3; } // v2 Phase 2 on show
    ignite(G, 8, 5); ignite(G, 9, 6);
    G.telegraphs = [{ x: 6, y: 6 }, { x: 5, y: 5 }, { x: 7, y: 5 }, { x: 6, y: 7 }];
    place(G, 'Cinder Brute', 8, 6, 0.7);
    const raiders = foes(G).filter(f => f.cls === 'raider');
    if (raiders[0]) { raiders[0].x = 8; raiders[0].y = 3; raiders[0].px = 8; raiders[0].py = 3; }
    if (raiders[1]) { raiders[1].x = 10; raiders[1].y = 6; raiders[1].px = 10; raiders[1].py = 6; raiders[1].burn = 1; }
    const wren = heroes(G).find(h => h.cls === 'archer'); if (wren) wren.overwatch = true;
    const bram = heroes(G).find(h => h.cls === 'knight'); if (bram) { bram.shield = 4; G.selected = bram; }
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
    log(G, '⚠ Catapult telegraphs Sable — move her!', '#ff9a8a');
    log(G, '🔥 Wildfire spreads through the pines!', '#ffb37a');
    log(G, 'Wren\'s overwatch is ready…', '#9ad1d4');
    return;
  }
  if (name === 'victory') {
    base(G, 2);
    place(G, 'Bram', 6, 4, 0.78); place(G, 'Wren', 5, 3, 0.9); place(G, 'Sable', 5, 5, 0.7);
    place(G, 'Odile', 6, 5, 0.95); place(G, 'Fenn', 7, 4, 0.82);
    for (const h of heroes(G)) h.level = 3;
    for (const f of foes(G)) f.alive = false;
    G.stats = { rounds: 17, damage: 486, kills: 19, lost: 1, healed: 96 };
    G.screen = 'victory'; G.banner = null; G.selected = null;
    burst(G, 6, 4, ['#f0c75e', '#fff3c4', '#7ec8f7'], 30, 1.2, 1.8);
    for (const p of G.parts) p.t = p.life * 0.3;
    return;
  }
  // battle (cover, v2): Bram holds the ford and LINK-attacks the Brute with
  // Fenn beside it (forecast shows the big total), a catapult telegraph
  // threatens Odile, wildfire burns in the pines, arrow + fireball mid-flight.
  base(G, 0); G.round = 3; G.progress = 1;
  const bram = place(G, 'Bram', 6, 4, 0.82);
  const fenn = place(G, 'Fenn', 7, 5, 0.9); // adjacent to Brute = link ally
  const wren = place(G, 'Wren', 3, 2);
  const sable = place(G, 'Sable', 4, 5, 0.85);
  place(G, 'Odile', 5, 6);
  const brute = place(G, 'Cinder Brute', 7, 4, 0.66);
  const raiders = foes(G).filter(f => f.cls === 'raider');
  if (raiders[0]) { raiders[0].x = 8; raiders[0].y = 3; raiders[0].px = 8; raiders[0].py = 3; }
  if (raiders[1]) { raiders[1].x = 9; raiders[1].y = 5; raiders[1].px = 9; raiders[1].py = 5; raiders[1].hp = 13; }
  const hexers = foes(G).filter(f => f.cls === 'hexer');
  if (hexers[0]) { hexers[0].x = 10; hexers[0].y = 2; hexers[0].px = 10; hexers[0].py = 2; }
  if (hexers[1]) { hexers[1].x = 10; hexers[1].y = 6; hexers[1].px = 10; hexers[1].py = 6; }
  place(G, 'Ash Shaman', 11, 4);
  if (brute) brute.burn = 2;
  if (fenn) fenn.linkUsed = false;
  if (wren) wren.overwatch = true;
  ignite(G, 5, 5); ignite(G, 8, 7); ignite(G, 9, 1); // wildfire in the pines
  G.telegraphs = [{ x: 5, y: 6 }, { x: 5, y: 7 }, { x: 4, y: 6 }]; // shell cross on Odile
  G.projs.push({ x0: 3, y0: 2, x1: 7, y1: 4, t: 0.55, dur: 0.34, kind: 'arrow' });
  G.projs.push({ x0: 4, y0: 5, x1: 8, y1: 3, t: 0.62, dur: 0.42, kind: 'fire' });
  G.selected = bram;
  G.preview = { attacker: bram, target: brute, kind: 'attack' };
  G.hover = { x: 7, y: 4 };
  G.banner = null; // cover frame: link forecast + hazards are the payoff
  floatText(G, 7, 4, '🔥 BURNING', '#f0a13c');
  floatText(G, 5, 6, '⚠ MOVE!', '#ff8a7a', true);
  burst(G, 7, 4, ['#f0a13c', '#e5534b', '#ffd97a'], 24, 1.2);
  burst(G, 6, 4, ['#ffd97a', '#fff3c4'], 12, 0.7, 1.4);
  burst(G, 5, 5, ['#f0a13c', '#e5534b'], 14, 1);
  for (const p of G.parts) p.t = p.life * 0.3;
  for (const t of G.texts) t.t = 0.15;
  log(G, '✦ LINK READY: Fenn joins Bram\'s strike!', '#ffd97a');
  log(G, '⚠ Catapult telegraphs Odile — move her!', '#ff9a8a');
  log(G, '🔥 Sable\'s fireball ignited wildfire!', '#ffb37a');
  log(G, 'Ford held! Capture 1/2.', '#f0c75e');
}
