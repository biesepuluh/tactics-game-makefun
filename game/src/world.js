// Emberfall Tactics — game state, rules, combat, AI and animation queue.
// No drawing here: render.js paints G, input.js calls the action functions.
import { W, H, TERRAIN, CLASSES, ENEMIES, SQUAD, MISSIONS, PERKS, weatherForRound } from './config.js';
import { makeRng, clamp, dist, key } from './random.js';
import { sfx } from './audio.js';

let uid = 1;
export function createGame(seed) {
  return {
    rng: makeRng(seed), screen: 'menu', missionIdx: 0, round: 1, phase: 'player',
    units: [], selected: null, hover: null, preview: null, abilityMode: false,
    log: [], parts: [], texts: [], projs: [], queue: [], busy: false, shake: 0,
    banner: null, buttons: [], permadeath: false, help: false, paused: false,
    progress: 0, perkChoices: [], time: 0, frozen: false, hoverBtn: null,
    fires: [], telegraphs: [], comboCount: 0, // v2: wildfire tiles, catapult warning zones, link attacks landed
    weather: weatherForRound(1), spawnMarks: [], wavesSpawned: [], focusId: null, // v3: weather front, reinforcement gates, AI focus-fire target
    // v4: ⛓ chain momentum (consecutive hero hits this phase), ⚑ war standards
    // (capturable buff banners), 🌋 boss phase-3 lava cracks.
    chain: { count: 0, carrierId: null }, standards: [], lavas: [],
    mods: { hp: 0, atk: 0, move: 0, def: 0, hit: 0, swift: 0, morale: 0 },
    heroes: {}, stats: { rounds: 0, damage: 0, kills: 0, lost: 0, healed: 0, routed: 0, chainBest: 0, standardsTaken: 0 },
    lastResult: null,
  };
}
export const mission = (G) => MISSIONS[G.missionIdx];
export const tileChar = (G, x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 'r' : mission(G).map[y][x];
export const terrain = (G, x, y) => TERRAIN[tileChar(G, x, y)];
export const unitAt = (G, x, y) => G.units.find(u => u.alive && u.x === x && u.y === y) || null;
export const heroes = (G) => G.units.filter(u => u.side === 'hero');
export const foes = (G) => G.units.filter(u => u.side === 'foe');
export function objectiveTile(G) {
  const m = mission(G).map;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y][x] === 'O') return { x, y };
  return null;
}
export function log(G, msg, color = '#cfd6e4') {
  G.log.push({ msg, color }); if (G.log.length > 30) G.log.shift();
}
export function banner(G, text, sub = '', color = '#f0c75e') {
  G.banner = { text, sub, color, t: 0, dur: 1.7 };
}
export function floatText(G, x, y, text, color = '#fff', big = false) {
  G.texts.push({ x, y, text, color, t: 0, big });
}
export function burst(G, x, y, colors, n = 16, speed = 1, up = 1) {
  for (let i = 0; i < n; i++) {
    const a = G.rng() * Math.PI * 2, s = (0.4 + G.rng()) * speed;
    G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.5 - up * G.rng(),
      t: 0, life: 0.5 + G.rng() * 0.7, color: colors[(G.rng() * colors.length) | 0], r: 2 + G.rng() * 3.5 });
  }
}

function makeUnit(G, side, clsKey, name, x, y, elite = false) {
  const base = side === 'hero' ? CLASSES[clsKey] : ENEMIES[clsKey];
  const saved = side === 'hero' ? G.heroes[clsKey] : null;
  const lvl = saved ? saved.level : 1;
  const u = {
    id: uid++, side, cls: clsKey, name, title: base.title || base.name, x, y, px: x, py: y,
    maxhp: base.hp + (side === 'hero' ? G.mods.hp + (lvl - 1) * 3 : 0) + (elite ? 8 : 0),
    move: base.move + (side === 'hero' ? G.mods.move : 0),
    atk: base.atk + (side === 'hero' ? G.mods.atk + (lvl - 1) : 0) + (elite ? 2 : 0),
    def: base.def + (side === 'hero' ? G.mods.def : 0) + (elite ? 1 : 0),
    rng: base.rng, spd: base.spd, color: base.color, trim: base.trim, skin: base.skin,
    weapon: base.weapon, boss: !!base.boss, ability: base.ability, cdMax: base.cd || 0,
    hp: 0, alive: true, moved: false, acted: false, cd: 0, overwatch: false,
    // v3 MORALE: 0..100. >=75 INSPIRED, <35 SHAKEN, <=15 ROUTING (boss never routs).
    morale: base.boss ? 95 : elite ? 85 : (side === 'hero' ? 62 + G.mods.morale : 56), routed: false,
    burn: 0, stun: 0, shield: 0, linkUsed: false, enraged: false,
    elite, phase3: false, lastCapture: null, // v4: 👑 elite variant, 🌋 boss phase 3
    face: side === 'hero' ? 1 : -1, level: lvl,
    xp: saved ? saved.xp : 0, bob: G.rng() * 6.28, flash: 0, lunge: 0, lungeDir: [0, 0], prevPos: null,
  };
  u.hp = saved && saved.hp != null ? clamp(saved.hp, 1, u.maxhp) : u.maxhp;
  return u;
}

export function newCampaign(G) {
  G.missionIdx = 0; G.mods = { hp: 0, atk: 0, move: 0, def: 0, hit: 0, swift: 0, morale: 0 };
  G.heroes = {}; G.stats = { rounds: 0, damage: 0, kills: 0, lost: 0, healed: 0, routed: 0, chainBest: 0, standardsTaken: 0 };
  for (const s of SQUAD) G.heroes[s.cls] = { level: 1, xp: 0, hp: null, dead: false };
  G.screen = 'briefing';
}
export function startMission(G, idx) {
  G.missionIdx = idx; G.round = 1; G.phase = 'player'; G.progress = 0;
  G.units = []; G.selected = null; G.preview = null; G.queue = []; G.busy = false;
  G.parts = []; G.texts = []; G.projs = []; G.log = []; G.abilityMode = false;
  G.fires = []; G.telegraphs = []; G.comboCount = 0;
  G.weather = weatherForRound(1); G.spawnMarks = []; G.wavesSpawned = []; G.focusId = null;
  G.chain = { count: 0, carrierId: null }; G.lavas = [];
  const m = mission(G);
  G.standards = (m.standards || []).map(([x, y], i) => ({ x, y, owner: null, name: i === 0 ? 'West Standard' : 'East Standard' }));
  SQUAD.forEach((s, i) => {
    if (G.heroes[s.cls] && G.heroes[s.cls].dead) return;
    G.units.push(makeUnit(G, 'hero', s.cls, s.name, m.heroes[i][0], m.heroes[i][1]));
  });
  for (const [k, x, y, tag] of m.foes) G.units.push(makeUnit(G, 'foe', k, ENEMIES[k].name, x, y, tag === 'elite'));
  G.screen = 'battle';
  log(G, m.name, '#f0c75e'); log(G, 'Objective: ' + m.objective);
  log(G, '⚑ Capture the WAR STANDARDS (end a move on one): +5% hit each, morale regen!', '#7ec8f7');
  log(G, '⛓ Consecutive hits build CHAIN MOMENTUM — a miss breaks it!', '#ffd97a');
  log(G, `${G.weather.icon} Weather: ${G.weather.desc}`, '#9ad1d4');
  if (m.waves && m.waves.length) log(G, `🚩 Enemy reinforcements expected round ${m.waves[0].round} — gates telegraph a round ahead.`, '#ffb37a');
  banner(G, 'PLAYER PHASE', m.objective, '#7ec8f7'); sfx.turn();
  const first = heroes(G)[0]; if (first) select(G, first);
}
export function select(G, u) {
  G.selected = u; G.preview = null; G.abilityMode = false;
  if (u) sfx.select();
}
export const ready = (u) => u.alive && !(u.moved && u.acted) && u.stun === 0;

// Dijkstra over terrain costs; enemies block, allies can be passed but not stopped on.
export function moveRange(G, u) {
  const out = new Map(), start = key(u.x, u.y);
  out.set(start, { x: u.x, y: u.y, cost: 0, path: [{ x: u.x, y: u.y }] });
  const frontier = [{ x: u.x, y: u.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift(), curNode = out.get(key(cur.x, cur.y));
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const t = terrain(G, nx, ny); if (t.blocked) continue;
      const occ = unitAt(G, nx, ny);
      if (occ && occ.side !== u.side) continue;
      const cost = cur.cost + t.cost + (fireAt(G, nx, ny) ? 2 : 0) + (lavaAt(G, nx, ny) ? 2 : 0); // wildfire/lava crossings are slow and risky
      if (cost > u.move) continue;
      const k = key(nx, ny), old = out.get(k);
      if (!old || cost < old.cost) {
        out.set(k, { x: nx, y: ny, cost, path: [...curNode.path, { x: nx, y: ny }] });
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  for (const [k, n] of [...out]) { const occ = unitAt(G, n.x, n.y); if (occ && occ !== u) out.delete(k); }
  return out;
}
export function attackRangeMax(G, u, x = u.x, y = u.y) {
  return u.rng[1] + (terrain(G, x, y).height > 0 && u.rng[1] > 1 ? 1 : 0);
}
export function inRange(G, u, t, x = u.x, y = u.y) {
  const d = Math.abs(x - t.x) + Math.abs(y - t.y);
  return d >= u.rng[0] && d <= attackRangeMax(G, u, x, y);
}
export function flanked(G, atk, def) {
  return G.units.some(u => u.alive && u !== atk && u.side === atk.side &&
    Math.abs(u.x - def.x) + Math.abs(u.y - def.y) === 1);
}
// v2 LINK ATTACK: an ally standing beside the target who has not linked yet
// this round joins the strike for bonus damage — positioning pays twice.
export function linkAlly(G, atk, def) {
  return G.units.find(u => u.alive && u.id !== atk.id && u.side === atk.side && !u.linkUsed &&
    Math.abs(u.x - def.x) + Math.abs(u.y - def.y) === 1) || null;
}
// v2 WILDFIRE: burning ground tiles (from fireballs and catapult shells).
export const fireAt = (G, x, y) => G.fires.find(f => f.x === x && f.y === y) || null;
export function ignite(G, x, y) {
  if (G.weather.id === 'rain') return; // ash rain: nothing catches
  if (x < 0 || y < 0 || x >= W || y >= H || terrain(G, x, y).blocked) return;
  const old = fireAt(G, x, y);
  if (old) old.turns = 2; else G.fires.push({ x, y, turns: 2 });
}
// v4 ⛓ CHAIN MOMENTUM: consecutive hero hits stack a chain. The NEXT hero
// strike gains +5% hit and +1 damage per link (caps +15% / +4), shown in the
// forecast and a big HUD counter. Momentum carries through the enemy phase,
// but the carrier is marked: any hero miss, the carrier being wounded by a
// foe, or the carrier falling breaks it — so attack order matters every
// phase, and the enemy AI hunts the carrier to snap the chain.
export const chainBonus = (G) => ({
  hit: Math.min(15, G.chain.count * 5), dmg: Math.min(4, G.chain.count),
});
export function breakChain(G, reason) {
  if (G.chain.count < 1) { G.chain.carrierId = null; return; }
  log(G, `⛓ CHAIN x${G.chain.count} BROKEN — ${reason}!`, '#ff9a8a');
  const carrier = G.units.find(u => u.id === G.chain.carrierId);
  if (carrier && carrier.alive) floatText(G, carrier.x, carrier.y, '⛓ CHAIN BROKEN', '#ff8a7a', true);
  G.chain = { count: 0, carrierId: null };
}
function advanceChain(G, u, t) {
  if (u.side !== 'hero' || G.phase !== 'player') return;
  G.chain.count++; G.chain.carrierId = u.id;
  G.stats.chainBest = Math.max(G.stats.chainBest || 0, G.chain.count);
  if (G.chain.count >= 2) {
    const b = chainBonus(G);
    floatText(G, t.x, t.y - 0.9, `⛓ CHAIN x${G.chain.count}!`, '#ffd97a', true);
    burst(G, u.x, u.y, ['#ffd97a', '#fff3c4', '#7ec8f7'], 16, 1, 1.5);
    log(G, `⛓ CHAIN x${G.chain.count}! Next hero strike +${b.hit}% hit, +${b.dmg} dmg — don't miss!`, '#ffd97a');
    adjustMorale(G, u, 4);
  }
  if (G.chain.count >= 4) banner(G, `⛓ CHAIN x${G.chain.count}!`, 'Momentum is unstoppable — one miss breaks it all', '#ffd97a');
}
// v4 ⚑ WAR STANDARDS: two capturable banners per mission. End a move on one to
// claim it for your side (foes recapture the same way). Each held standard
// gives the whole side +5% hit, holding BOTH adds +1 damage, and holders
// regenerate +5 morale per standard each round. Capture swings nearby nerve.
export const standardAt = (G, x, y) => G.standards.find(s => s.x === x && s.y === y) || null;
export const standardsHeld = (G, side) => G.standards.filter(s => s.owner === side).length;
export function captureStandard(G, u) {
  const s = standardAt(G, u.x, u.y);
  if (!s || s.owner === u.side || !u.alive) return false;
  const prev = s.owner;
  s.owner = u.side; u.lastCapture = { x: s.x, y: s.y, prev };
  if (u.side === 'hero') G.stats.standardsTaken = (G.stats.standardsTaken || 0) + 1;
  const held = standardsHeld(G, u.side);
  floatText(G, s.x, s.y, u.side === 'hero' ? '⚑ STANDARD CAPTURED!' : '⚑ STANDARD LOST!', u.side === 'hero' ? '#7ec8f7' : '#ff8a7a', true);
  burst(G, s.x, s.y, u.side === 'hero' ? ['#7ec8f7', '#ffd97a', '#fff3c4'] : ['#ff8a7a', '#e5534b'], 26, 1.2, 1.7);
  log(G, `⚑ ${u.name} ${prev ? 'RE' : ''}CAPTURES the ${s.name}! ${u.side === 'hero' ? 'Squad' : 'Ashen Court'} +${held * 5}% hit${held === 2 ? ', +1 dmg' : ''}, morale regen.`,
    u.side === 'hero' ? '#7ec8f7' : '#ff9a8a');
  if (held === 2) banner(G, '⚑ BOTH STANDARDS HELD!', u.side === 'hero' ? '+10% hit, +1 damage, morale surging!' : 'The Ashen Court holds both banners!', u.side === 'hero' ? '#7ec8f7' : '#ff8a7a');
  adjustMorale(G, u, 10, 'standard captured');
  for (const o of G.units) {
    if (!o.alive || o === u || dist(o, u) > 3) continue;
    adjustMorale(G, o, o.side === u.side ? 5 : -5);
  }
  sfx.level();
  return true;
}
// v4 🌋 LAVA CRACKS (boss phase 3): permanent molten tiles, 5 damage to any
// occupant at the start of its side's phase, +2 movement cost to cross.
export const lavaAt = (G, x, y) => G.lavas.find(l => l.x === x && l.y === y) || null;
export function crackLava(G, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H || terrain(G, x, y).blocked || lavaAt(G, x, y)) return;
  G.lavas.push({ x, y });
  burst(G, x, y, ['#f07a2e', '#e5534b', '#ffd97a'], 14, 1.1);
}
// v3 MORALE & ROUT: every wound, crit, flank, ally death and shelling shakes a
// unit; kills, heals, rallies and holding the objective inspire it. INSPIRED
// (>=75) hits harder, SHAKEN (<35) fights poorly, ROUTING (<=15) cannot attack
// at all — foes flee for the east edge and leave the battle, heroes may only
// move (and regroup). Break the warband's nerve and you may not need to kill it.
export const moraleState = (u) => u.morale >= 75 ? 'inspired' : u.morale <= 15 ? 'routing' : u.morale < 35 ? 'shaken' : 'steady';
export function adjustMorale(G, u, delta, reason = '') {
  if (!u || !u.alive || delta === 0) return;
  const before = moraleState(u);
  const floor = u.boss ? 40 : 0; // Gorvath can be shaken, never routed
  u.morale = clamp(u.morale + delta, floor, 100);
  const after = moraleState(u);
  if (after === before) return;
  if (after === 'routing') {
    floatText(G, u.x, u.y, '🏃 ROUTING!', '#ff8a7a', true);
    log(G, `🏃 ${u.name} is ROUTING${reason ? ' (' + reason + ')' : ''} — no attacks until rallied!`, '#ff9a8a');
  } else if (after === 'shaken') {
    floatText(G, u.x, u.y, '💔 SHAKEN', '#ffb37a', true);
    log(G, `💔 ${u.name} is SHAKEN (-15% hit, -1 dmg).`, '#ffb37a');
  } else if (after === 'inspired') {
    floatText(G, u.x, u.y, '⭐ INSPIRED!', '#ffd97a', true);
    log(G, `⭐ ${u.name} is INSPIRED (+10% hit, +1 dmg)!`, '#ffd97a');
  } else if (before === 'routing' || before === 'shaken') {
    floatText(G, u.x, u.y, '✦ RALLIED', '#a8e6a1', true);
    log(G, `✦ ${u.name} rallies${reason ? ' (' + reason + ')' : ''}.`, '#a8e6a1');
  }
}
// v3 WEATHER FRONTS + REINFORCEMENT WAVES, resolved as each round begins.
function applyWeather(G) {
  const w = weatherForRound(G.round);
  if (w.id === G.weather.id) return;
  G.weather = w;
  banner(G, `${w.icon} ${w.name.toUpperCase()}`, w.desc, '#9ad1d4');
  log(G, `${w.icon} Weather front: ${w.desc}`, '#9ad1d4');
  if (w.id === 'rain' && G.fires.length) {
    for (const f of G.fires) burst(G, f.x, f.y, ['#cfe8f5', '#8b93a3'], 8, 0.6, 1.2);
    G.fires = [];
    log(G, '🌧 Ash rain hisses the wildfire out!', '#9ad1d4');
  }
}
function freeSpawnTile(G, x, y) {
  if (!unitAt(G, x, y) && !terrain(G, x, y).blocked) return { x, y };
  for (let r = 1; r <= 3; r++)
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      if (!unitAt(G, nx, ny) && !terrain(G, nx, ny).blocked) return { x: nx, y: ny };
    }
  return null;
}
function updateWaves(G) {
  const m = mission(G);
  if (!m.waves) return;
  for (const wave of m.waves) {
    if (wave.round === G.round + 1 && !G.wavesSpawned.includes(wave.round)) {
      G.spawnMarks = wave.foes.map(([, x, y]) => ({ x, y, round: wave.round }));
      log(G, `🚩 REINFORCEMENTS INCOMING next round — purple gates mark where they enter!`, '#ffb37a');
      for (const s of G.spawnMarks) floatText(G, s.x, s.y, '🚩 INCOMING', '#ffb37a', true);
    }
    if (wave.round === G.round && !G.wavesSpawned.includes(wave.round)) {
      G.wavesSpawned.push(wave.round);
      G.spawnMarks = G.spawnMarks.filter(s => s.round !== wave.round);
      let arrived = 0;
      for (const [k, x, y] of wave.foes) {
        const tile = freeSpawnTile(G, x, y);
        if (!tile) continue;
        const u = makeUnit(G, 'foe', k, ENEMIES[k].name, tile.x, tile.y);
        u.morale = 82; // fresh troops arrive INSPIRED
        G.units.push(u); arrived++;
        burst(G, tile.x, tile.y, ['#ff8a7a', '#ffd97a'], 18, 1.1);
        floatText(G, tile.x, tile.y, '🚩 REINFORCEMENT', '#ff8a7a', true);
      }
      if (arrived) {
        banner(G, '🚩 REINFORCEMENTS!', `${arrived} fresh Ashen Court fighters enter the battle!`, '#ff8a7a');
        log(G, `🚩 ${arrived} enemy reinforcements arrive INSPIRED — break them before they settle!`, '#ff9a8a');
        for (const h of heroes(G)) if (h.alive) adjustMorale(G, h, -4);
      }
    }
  }
}
function tickWildfire(G) { // once per round, at player-phase start: burn, spread, die down
  if (!G.fires.length) return;
  const spread = [];
  for (const f of G.fires) {
    const u = unitAt(G, f.x, f.y);
    if (u) {
      const d = hurt(G, u, G.weather.fireDmg || 3, null); // ember gale burns hotter
      floatText(G, u.x, u.y, '-' + d + ' WILDFIRE', '#f0a13c');
      log(G, `${u.name} stands in wildfire (-${d})!`, '#ffb37a');
      adjustMorale(G, u, -8, 'wildfire');
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
      if (tileChar(G, f.x + dx, f.y + dy) === 'f' && (G.weather.id === 'gale' || G.rng() < 0.6)) spread.push([f.x + dx, f.y + dy]);
    f.turns--;
  }
  G.fires = G.fires.filter(f => f.turns > 0);
  for (const [x, y] of spread) ignite(G, x, y);
  if (spread.length) log(G, '🔥 Wildfire spreads through the ember pines!', '#f0a13c');
}
// v2 SIEGE CATAPULT: from round 2 the Ashen Court shells a telegraphed cross
// of tiles around your most clustered hero. Red ⚠ tiles = move off them or
// take 6 damage (both sides!) when you end your turn; shells ignite wildfire.
export function armCatapult(G) {
  const hs = heroes(G).filter(h => h.alive);
  if (!hs.length) return;
  const center = hs.slice().sort((a, b) =>
    hs.filter(h => dist(h, b) <= 1).length - hs.filter(h => dist(h, a) <= 1).length)[0];
  G.telegraphs = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => ({ x: center.x + dx, y: center.y + dy }))
    .filter(t => t.x >= 0 && t.y >= 0 && t.x < W && t.y < H && !terrain(G, t.x, t.y).blocked);
  log(G, '⚠ SIEGE CATAPULT: red tiles are shelled at end of your turn — move!', '#ff8a7a');
  floatText(G, center.x, center.y, '⚠ CATAPULT!', '#ff8a7a', true);
}
function resolveCatapult(G) {
  if (!G.telegraphs.length) return;
  const zones = G.telegraphs; G.telegraphs = [];
  G.shake = 0.9; sfx.fire();
  for (const t of zones) {
    burst(G, t.x, t.y, ['#f0a13c', '#e5534b', '#8a7355'], 18, 1.5);
    ignite(G, t.x, t.y);
    const u = unitAt(G, t.x, t.y);
    if (u) {
      const d = hurt(G, u, 6, null);
      floatText(G, u.x, u.y, '-' + d + ' CATAPULT', '#ff8a7a', true);
      log(G, `Catapult shell hits ${u.name} for ${d}!`, '#ff9a8a');
      adjustMorale(G, u, -12, 'catapult shelling');
    }
  }
  log(G, '⚠ Catapult shells land — the ground catches fire!', '#ffb37a');
}
export function forecast(G, u, t, kind = 'attack') {
  const cover = terrain(G, t.x, t.y).cover;
  const heightAdv = terrain(G, u.x, u.y).height - terrain(G, t.x, t.y).height;
  const flank = flanked(G, u, t);
  const morale = moraleState(u), targetMorale = moraleState(t);
  const ranged = Math.abs(u.x - t.x) + Math.abs(u.y - t.y) > 1 || kind === 'fireball';
  // v3: morale + weather are part of every forecast, shown before you commit.
  const moraleHit = morale === 'inspired' ? 10 : morale === 'shaken' ? -15 : 0;
  const weatherHit = G.weather.allHit + (ranged ? G.weather.rangedHit : 0);
  // v4: chain momentum (heroes, player phase) + war-standard buffs (both sides)
  const chain = u.side === 'hero' && G.phase === 'player' ? chainBonus(G) : { hit: 0, dmg: 0 };
  const held = standardsHeld(G, u.side);
  const stdHit = held * 5, stdDmg = held === 2 ? 1 : 0;
  let hit = 85 + (u.side === 'hero' ? G.mods.hit : 0) - cover + heightAdv * 10 + (flank ? 15 : 0)
    + moraleHit + weatherHit + chain.hit + stdHit;
  if (kind === 'fireball') hit = 92 - cover / 2 + moraleHit + weatherHit + chain.hit + stdHit;
  if (kind === 'bash') hit -= 5;
  hit = clamp(Math.round(hit), 35, 98);
  let dmg = Math.max(1, u.atk - t.def + (flank ? 2 : 0) + (heightAdv > 0 ? 1 : 0)
    + (morale === 'inspired' ? 1 : morale === 'shaken' ? -1 : 0) + chain.dmg + stdDmg);
  if (kind === 'fireball') dmg = Math.max(2, u.atk + 2 - Math.floor(t.def / 2) + (G.weather.id === 'rain' ? -2 : 0));
  const critCh = u.cls === 'rogue' && flank ? 65 : 10;
  const critBonus = u.cls === 'rogue' && flank ? 6 : 4;
  const link = kind === 'attack' ? linkAlly(G, u, t) : null;
  const linkDmg = link ? Math.max(2, Math.ceil((link.atk - t.def) / 2) + 2) : 0;
  // Will this strike break the target's nerve? (damage + flank/crit shock)
  const moraleShock = Math.round(dmg * 1.2) + (flank ? 6 : 0);
  const willShake = !t.boss && t.morale - moraleShock < 35 && t.morale >= 35;
  const willRout = !t.boss && t.morale - moraleShock <= 15 && t.morale > 15;
  return { hit, dmg, dmgLo: Math.max(1, dmg - 1), dmgHi: dmg + 1, cover, heightAdv, flank, critCh, critBonus,
    link, linkDmg, totalLo: Math.max(1, dmg - 1) + linkDmg, totalHi: dmg + 1 + linkDmg,
    morale, targetMorale, moraleHit, weatherHit, ranged, willShake, willRout,
    chainCount: G.chain.count, chainHit: chain.hit, chainDmg: chain.dmg, held, stdHit, stdDmg };
}

// ---- animation queue: steps run one at a time; a step may enqueue more ----
function enqueue(G, step) { G.queue.push(step); }
function wait(G, dur) { enqueue(G, { t: 0, dur }); }
export function update(G, dt) {
  G.time += dt;
  if (G.banner) { G.banner.t += dt; if (G.banner.t > G.banner.dur) G.banner = null; }
  G.shake = Math.max(0, G.shake - dt * 3);
  for (const u of G.units) u.flash = Math.max(0, u.flash - dt * 4);
  for (const p of G.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += dt * 1.6; }
  G.parts = G.parts.filter(p => p.t < p.life);
  for (const t of G.texts) t.t += dt;
  G.texts = G.texts.filter(t => t.t < 1.25);
  for (const pr of G.projs) pr.t += dt / pr.dur;
  G.projs = G.projs.filter(pr => pr.t < 1);
  if (G.frozen) return;
  G.busy = G.queue.length > 0;
  const step = G.queue[0];
  if (!step) return;
  if (!step.started) { step.started = true; if (step.start) step.start(); }
  step.t += dt;
  if (step.tick) step.tick(Math.min(1, step.t / step.dur));
  if (step.t >= step.dur) { G.queue.shift(); if (step.done) step.done(); G.busy = G.queue.length > 0; }
}

function hurt(G, target, amount, source, opts = {}) {
  let dmg = amount;
  if (target.shield > 0) { const absorbed = Math.min(target.shield, dmg); target.shield -= absorbed; dmg -= absorbed; }
  target.hp -= dmg; target.flash = 1;
  if (source && source.side === 'hero') G.stats.damage += dmg;
  if (source && source.side === 'foe' && target.side === 'hero' && dmg > 0) G.focusId = target.id; // AI focus-fire memory
  // v4: wounding the chain carrier snaps the momentum (AI hunts the carrier).
  if (source && source.side === 'foe' && dmg > 0 && target.id === G.chain.carrierId && G.chain.count > 0)
    breakChain(G, `${target.name} was wounded`);
  // v3: wounds shake nerve; crits and flank attacks shake it much harder.
  if (target.hp > 0 && dmg > 0)
    adjustMorale(G, target, -Math.round(dmg * 1.2) - (opts.crit ? 8 : 0) - (opts.flank ? 6 : 0),
      opts.crit ? 'critical hit' : opts.flank ? 'flanked' : 'wounded');
  // v2 BOSS PHASE 2: Gorvath enrages below half HP (+3 ATK, wider slam below).
  if (target.boss && target.alive && target.hp > 0 && !target.enraged && target.hp <= target.maxhp / 2) {
    target.enraged = true; target.atk += 3; G.shake = Math.max(G.shake, 0.8);
    floatText(G, target.x, target.y, '💢 GORVATH ENRAGED!', '#ff6b5e', true);
    burst(G, target.x, target.y, ['#e5534b', '#f0a13c', '#ffd97a'], 34, 1.7);
    log(G, '💢 GORVATH ENRAGES — Phase 2! +3 ATK, slam hits harder!', '#ff8a7a');
  }
  // v4 🌋 BOSS PHASE 3: below 25% HP Gorvath cracks the ford open — lava
  // splits the ground under the nearest heroes and around him, an elite guard
  // answers his roar, and he gains +2 ATK / +2 SPD for the last stand.
  if (target.boss && target.alive && target.hp > 0 && !target.phase3 && target.hp <= target.maxhp * 0.25) {
    target.phase3 = true; target.enraged = true; target.atk += 2; target.spd += 2;
    G.shake = Math.max(G.shake, 1);
    banner(G, '🌋 PHASE 3 — THE FORD CRACKS!', 'Lava splits the ground · an elite guard answers Gorvath!', '#ff7a3c');
    floatText(G, target.x, target.y, '🌋 PHASE 3!', '#ff7a3c', true);
    burst(G, target.x, target.y, ['#f07a2e', '#e5534b', '#ffd97a', '#3a3a42'], 44, 1.9);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) crackLava(G, target.x + dx, target.y + dy);
    const nearest = heroes(G).filter(h => h.alive).sort((a, b) => dist(a, target) - dist(b, target)).slice(0, 2);
    for (const h of nearest) { crackLava(G, h.x, h.y); floatText(G, h.x, h.y, '🌋 LAVA!', '#ff7a3c', true); }
    const gate = freeSpawnTile(G, 11, 4);
    if (gate) {
      const guard = makeUnit(G, 'foe', 'raider', ENEMIES.raider.name, gate.x, gate.y, true);
      G.units.push(guard);
      floatText(G, gate.x, gate.y, '👑 ELITE GUARD!', '#ff8a7a', true);
      burst(G, gate.x, gate.y, ['#ff8a7a', '#ffd97a'], 22, 1.2);
    }
    log(G, '🌋 GORVATH PHASE 3! +2 ATK/SPD, lava cracks (−5/phase, move!), elite guard summoned!', '#ff7a3c');
    for (const h of heroes(G)) if (h.alive) adjustMorale(G, h, -6, 'the ford cracks');
  }
  if (target.hp <= 0 && target.alive) {
    target.hp = 0; target.alive = false; sfx.die();
    burst(G, target.x, target.y, ['#e8e2d4', target.color, '#f0a13c'], 22, 1.4);
    floatText(G, target.x, target.y, target.side === 'hero' ? 'FALLEN' : 'SLAIN', '#ff6b5e', true);
    log(G, `${target.name} has fallen!`, '#ff9a8a');
    if (target.side === 'hero') G.stats.lost++;
    if (source && source.side === 'hero') { G.stats.kills++; gainXp(G, source, target.boss ? 60 : 25); }
    // v3: watching a comrade fall breaks nearby nerve; the killer's side surges.
    for (const u of G.units)
      if (u.alive && u !== target && u.side === target.side && dist(u, target) <= 3)
        adjustMorale(G, u, -13, `${target.name} fell`);
    if (source && source.alive) {
      adjustMorale(G, source, 12, 'kill');
      for (const u of G.units)
        if (u.alive && u !== source && u.side === source.side && dist(u, source) <= 3)
          adjustMorale(G, u, 4);
    }
    if (G.selected === target) G.selected = null;
    if (target.id === G.chain.carrierId && G.chain.count > 0) breakChain(G, `${target.name} fell`);
  }
  return dmg;
}
function gainXp(G, u, amount) {
  if (u.side !== 'hero') return;
  u.xp += amount;
  if (u.xp >= 60 && u.level < 5) {
    u.xp -= 60; u.level++; u.maxhp += 3; u.hp = Math.min(u.maxhp, u.hp + 6); u.atk += 1;
    floatText(G, u.x, u.y, 'LEVEL UP!', '#f0c75e', true); sfx.level();
    burst(G, u.x, u.y, ['#f0c75e', '#fff3c4'], 24, 1, 1.6);
    log(G, `${u.name} reached level ${u.level}!`, '#f0c75e');
  }
}

export function doMove(G, u, node, after) {
  const path = node.path.slice(1);
  u.prevPos = { x: u.x, y: u.y };
  if (!path.length) { if (after) after(); return; }
  for (const tile of path) {
    const from = { x: tile === path[0] ? u.x : path[path.indexOf(tile) - 1].x, y: tile === path[0] ? u.y : path[path.indexOf(tile) - 1].y };
    enqueue(G, {
      t: 0, dur: 0.14,
      start() { u.face = tile.x !== from.x ? Math.sign(tile.x - from.x) : u.face; sfx.step(); },
      tick(k) { u.px = from.x + (tile.x - from.x) * k; u.py = from.y + (tile.y - from.y) * k; },
      done() {
        u.x = tile.x; u.y = tile.y; u.px = tile.x; u.py = tile.y;
        burst(G, tile.x, tile.y, ['#cbb98a', '#a89468'], 3, 0.4, 0.3);
        if (u.side === 'foe') overwatchCheck(G, u);
      },
    });
  }
  enqueue(G, { t: 0, dur: 0.01, start() {
    u.moved = true;
    captureStandard(G, u); // v4: ending a move on a ⚑ war standard claims it
    if (u.side === 'hero' && moraleState(u) === 'routing') adjustMorale(G, u, 18, 'regrouped');
    if (after) after();
  } });
}
function overwatchCheck(G, mover) {
  if (!mover.alive) return;
  for (const h of heroes(G)) {
    if (!h.alive || !h.overwatch || !inRange(G, h, mover)) continue;
    h.overwatch = false;
    const rest = G.queue.splice(0);
    enqueue(G, { t: 0, dur: 0.05, start() { floatText(G, h.x, h.y, 'OVERWATCH!', '#9ad1d4', true); log(G, `${h.name}'s overwatch fires!`, '#9ad1d4'); } });
    strike(G, h, mover, 'attack');
    G.queue.push(...rest);
    break;
  }
}

// One strike with full animation: lunge/projectile, impact, damage, statuses.
export function strike(G, u, t, kind = 'attack') {
  const f = forecast(G, u, t, kind);
  const ranged = dist(u, t) > 1 || kind === 'fireball';
  enqueue(G, {
    t: 0, dur: ranged ? 0.42 : 0.34,
    start() {
      u.face = t.x !== u.x ? Math.sign(t.x - u.x) : u.face;
      u.lungeDir = [Math.sign(t.x - u.x), Math.sign(t.y - u.y)];
      if (kind === 'fireball') { sfx.fire(); G.projs.push({ x0: u.x, y0: u.y, x1: t.x, y1: t.y, t: 0, dur: 0.42, kind: 'fire' }); }
      else if (u.weapon === 'bow') { sfx.arrow(); G.projs.push({ x0: u.x, y0: u.y, x1: t.x, y1: t.y, t: 0, dur: 0.34, kind: 'arrow' }); }
      else if (u.weapon === 'staff') { sfx.fire(); G.projs.push({ x0: u.x, y0: u.y, x1: t.x, y1: t.y, t: 0, dur: 0.36, kind: 'hex' }); }
      else sfx.sword();
    },
    tick(k) { u.lunge = ranged ? 0 : Math.sin(Math.min(1, k) * Math.PI) * 0.38; },
    done() {
      u.lunge = 0;
      const roll = G.rng() * 100;
      if (roll > f.hit) {
        floatText(G, t.x, t.y, 'MISS', '#aab4c8'); sfx.miss();
        log(G, `${u.name} misses ${t.name} (${f.hit}%).`);
        adjustMorale(G, u, -3); adjustMorale(G, t, 3);
        if (u.side === 'hero' && G.phase === 'player' && G.chain.count > 0) breakChain(G, `${u.name} missed`);
        return;
      }
      const crit = G.rng() * 100 < f.critCh;
      let dmg = f.dmg + ((G.rng() * 3) | 0) - 1 + (crit ? f.critBonus : 0);
      dmg = Math.max(1, dmg);
      const dealt = hurt(G, t, dmg, u, { crit, flank: f.flank });
      sfx.hurt();
      floatText(G, t.x, t.y, (crit ? 'CRIT ' : '') + '-' + dealt, crit ? '#f0c75e' : '#ff8a7a', crit);
      burst(G, t.x, t.y, kind === 'fireball' ? ['#f0a13c', '#e5534b', '#ffd97a'] : ['#e8e2d4', '#c94f42'], kind === 'fireball' ? 30 : 12, 1.3);
      log(G, `${u.name} hits ${t.name} for ${dealt}${crit ? ' (crit!)' : ''}${f.flank ? ' [flank]' : ''}${f.chainDmg ? ` [⛓ chain +${f.chainDmg}]` : ''}.`);
      advanceChain(G, u, t); // v4: every landed hero hit stacks the momentum
      // v2 LINK ATTACK lands right after the main hit.
      if (f.link && t.alive && f.link.alive && !f.link.linkUsed) {
        f.link.linkUsed = true;
        if (u.side === 'hero') G.comboCount++;
        const ld = hurt(G, t, f.linkDmg, u, { flank: true }); // being struck from two sides terrifies
        f.link.lunge = 0.38; f.link.lungeDir = [Math.sign(t.x - f.link.x), Math.sign(t.y - f.link.y)];
        floatText(G, t.x, t.y - 0.55, '✦ LINK ' + f.link.name + ' -' + ld, '#ffd97a', true);
        burst(G, t.x, t.y, ['#ffd97a', '#fff3c4', '#7ec8f7'], 20, 1.3);
        G.shake = Math.max(G.shake, 0.35);
        log(G, `✦ LINK ATTACK! ${f.link.name} joins ${u.name} for +${ld} damage!`, '#ffd97a');
      }
      if (kind === 'fireball') {
        G.shake = 0.7;
        ignite(G, t.x, t.y); // v2: the blast sets the ground itself ablaze
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
          if (tileChar(G, t.x + dx, t.y + dy) === 'f') ignite(G, t.x + dx, t.y + dy);
        log(G, '🔥 Wildfire ignites where the fireball landed!', '#f0a13c');
        if (t.alive) { t.burn = 2; floatText(G, t.x, t.y - 0.4, 'BURNING', '#f0a13c'); }
        for (const o of G.units) {
          if (o.alive && o !== t && o.side !== u.side && dist(o, t) <= 1) {
            const splash = hurt(G, o, Math.max(1, Math.floor(dmg / 2)), u);
            floatText(G, o.x, o.y, '-' + splash, '#ffb37a');
            if (o.alive) o.burn = 2;
          }
        }
      }
      if (kind === 'bash' && t.alive) {
        t.stun = 1; sfx.stun();
        floatText(G, t.x, t.y - 0.4, 'STUNNED', '#9ad1d4', true);
        log(G, `${t.name} is stunned and will skip a turn!`, '#9ad1d4');
      }
      if (u.boss) { // Gorvath's slam shakes adjacent heroes
        G.shake = Math.max(G.shake, 0.5);
        for (const o of heroes(G)) if (o.alive && o !== t && dist(o, u) <= 1) {
          const d2 = hurt(G, o, u.enraged ? 7 : 4, u);
          floatText(G, o.x, o.y, '-' + d2 + (u.enraged ? ' ENRAGED SLAM' : ' SLAM'), '#ffb37a');
        }
      }
      checkEnd(G);
    },
  });
  wait(G, 0.16);
}

export function playerAttack(G, u, t, kind = 'attack') {
  G.preview = null; G.abilityMode = false;
  strike(G, u, t, kind);
  enqueue(G, { t: 0, dur: 0.01, start() { u.acted = true; if (kind !== 'attack') u.cd = Math.max(1, u.cdMax - G.mods.swift); afterHeroAction(G, u); } });
}
export function playerHeal(G, u, t) {
  G.preview = null; G.abilityMode = false;
  enqueue(G, {
    t: 0, dur: 0.5,
    start() {
      sfx.heal(); burst(G, t.x, t.y, ['#a8e6a1', '#fff3c4', '#7ec8f7'], 22, 0.8, 1.8);
      const healed = Math.min(12, t.maxhp - t.hp);
      t.hp += healed; t.shield = 6; G.stats.healed += healed;
      floatText(G, t.x, t.y, '+' + healed + ' HP', '#a8e6a1', true);
      floatText(G, t.x, t.y - 0.45, 'SHIELD + RALLY', '#9ad1d4');
      log(G, `${u.name} mends ${t.name} (+${healed} HP, shield, morale rallied).`, '#a8e6a1');
      adjustMorale(G, t, 28, 'Mend rally'); // v3: the lantern steadies broken nerve
      gainXp(G, u, 12);
    },
  });
  enqueue(G, { t: 0, dur: 0.01, start() { u.acted = true; u.cd = Math.max(1, u.cdMax - G.mods.swift); afterHeroAction(G, u); } });
}
export function playerOverwatch(G, u) {
  u.overwatch = true; u.acted = true; G.abilityMode = false;
  floatText(G, u.x, u.y, 'OVERWATCH SET', '#9ad1d4', true); sfx.select();
  log(G, `${u.name} watches for movement.`, '#9ad1d4');
  afterHeroAction(G, u);
}
export function undoMove(G, u) {
  if (!u.prevPos || u.acted || G.busy) return;
  if (u.lastCapture && u.lastCapture.x === u.x && u.lastCapture.y === u.y) {
    const s = standardAt(G, u.x, u.y);
    if (s && s.owner === u.side) s.owner = u.lastCapture.prev; // undo also un-captures
    u.lastCapture = null;
  }
  u.x = u.prevPos.x; u.y = u.prevPos.y; u.px = u.x; u.py = u.y;
  u.moved = false; u.prevPos = null; sfx.click();
  log(G, `${u.name} steps back.`);
}
function afterHeroAction(G, u) {
  if (checkEnd(G)) return;
  const next = heroes(G).find(h => h.alive && ready(h) && h !== u) || (ready(u) ? u : null);
  G.selected = next;
  if (!next) log(G, 'All heroes have acted — press E / End Turn.', '#f0c75e');
}

// ---- phases, AI, mission end ----
function phaseStart(G, side) {
  if (side === 'hero') tickWildfire(G);
  // v4: held ⚑ standards steady the whole side's nerve each round.
  const heldStd = standardsHeld(G, side);
  if (heldStd > 0) {
    for (const u of G.units) if (u.alive && u.side === side) adjustMorale(G, u, heldStd * 5);
    log(G, `⚑ ${side === 'hero' ? 'Squad' : 'Ashen Court'} holds ${heldStd} standard${heldStd > 1 ? 's' : ''}: +${heldStd * 5} morale, +${heldStd * 5}% hit.`,
      side === 'hero' ? '#7ec8f7' : '#ff9a8a');
  }
  for (const u of G.units) {
    if (!u.alive || u.side !== side) continue;
    u.moved = false; u.acted = false; u.prevPos = null; u.shield = 0; u.linkUsed = false; u.lunge = 0;
    if (side === 'hero') { u.overwatch = false; if (u.cd > 0) u.cd--; }
    // v3: nerve steadies when no enemy is breathing down your neck; a routing
    // hero regroups a little each round (but still may not attack this round).
    const pressed = G.units.some(o => o.alive && o.side !== side && dist(o, u) <= 1);
    if (!pressed && moraleState(u) === 'shaken') adjustMorale(G, u, 6);
    if (side === 'hero' && moraleState(u) === 'routing')
      log(G, `🏃 ${u.name} is ROUTING: move to safety or rally with Mend — no attacks!`, '#ff9a8a');
    if (u.burn > 0) {
      u.burn--; const d = hurt(G, u, 2, null);
      floatText(G, u.x, u.y, '-' + d + ' BURN', '#f0a13c');
      burst(G, u.x, u.y, ['#f0a13c', '#e5534b'], 10, 0.8);
      log(G, `${u.name} burns for ${d}.`, '#ffb37a');
    }
    if (u.alive && lavaAt(G, u.x, u.y)) { // v4 🌋 standing in a lava crack
      const d = hurt(G, u, 5, null);
      floatText(G, u.x, u.y, '-' + d + ' 🌋 LAVA', '#ff7a3c', true);
      burst(G, u.x, u.y, ['#f07a2e', '#e5534b'], 14, 1);
      log(G, `🌋 ${u.name} stands in a lava crack (-${d}) — move off it!`, '#ff9a5c');
      adjustMorale(G, u, -8, 'lava');
    }
  }
}
export function endPlayerTurn(G) {
  if (G.phase !== 'player' || G.busy || G.screen !== 'battle') return;
  G.selected = null; G.preview = null; G.abilityMode = false;
  const m = mission(G), obj = objectiveTile(G);
  if (m.kind === 'capture' && heroes(G).some(h => h.alive && h.x === obj.x && h.y === obj.y)) {
    G.progress++;
    for (const h of heroes(G)) if (h.alive) adjustMorale(G, h, 8, 'ford held');
    log(G, `Ford held! Capture ${G.progress}/${m.need}.`, '#f0c75e');
    floatText(G, obj.x, obj.y, 'FORD HELD ' + G.progress + '/' + m.need, '#f0c75e', true);
    if (G.progress >= m.need) return missionWon(G);
  }
  resolveCatapult(G); // telegraphed shells land as your turn ends
  if (checkEnd(G)) return;
  // v4: momentum CARRIES into the enemy phase — but the carrier is marked.
  // The Court hunts the carrier; one wound snaps the chain before your next
  // phase can spend it. Protect the carrier or watch the bonus die.
  if (G.chain.count >= 2) {
    const carrier = G.units.find(u => u.id === G.chain.carrierId);
    log(G, `⛓ Chain x${G.chain.count} carries over — the Court will hunt ${carrier ? carrier.name : 'the carrier'} to break it!`, '#ffd97a');
  }
  G.phase = 'enemy';
  banner(G, 'ENEMY PHASE', 'The Ashen Court moves…', '#ff8a7a'); sfx.enemyTurn();
  phaseStart(G, 'foe');
  if (checkEnd(G)) return;
  const order = foes(G).filter(f => f.alive).sort((a, b) => b.spd - a.spd);
  for (const foe of order) enqueue(G, { t: 0, dur: 0.05, start() { aiAct(G, foe); } });
  enqueue(G, { t: 0, dur: 0.05, start() { finishEnemyPhase(G); } });
}
function finishEnemyPhase(G) {
  if (G.screen !== 'battle') return;
  const m = mission(G), obj = objectiveTile(G);
  if (m.kind === 'hold') {
    const occupied = foes(G).some(f => f.alive && f.x === obj.x && f.y === obj.y);
    if (occupied) log(G, 'A raider stands on the shrine — the lantern flickers!', '#ff9a8a');
    else {
      G.progress++;
      for (const h of heroes(G)) if (h.alive) adjustMorale(G, h, 6, 'lantern burns');
      log(G, `Shrine held ${G.progress}/${m.need} rounds.`, '#f0c75e');
    }
    if (G.progress >= m.need) return missionWon(G);
  }
  G.round++; G.stats.rounds++;
  G.phase = 'player';
  banner(G, 'PLAYER PHASE', 'Round ' + G.round + ' — ' + m.objective, '#7ec8f7'); sfx.turn();
  phaseStart(G, 'hero');
  if (checkEnd(G)) return;
  applyWeather(G); // v3: a new front may roll in
  updateWaves(G); // v3: telegraph next wave / land this round's reinforcements
  if (checkEnd(G)) return;
  if (G.round >= 2) armCatapult(G); // siege begins once you are committed
  const first = heroes(G).find(h => h.alive && ready(h));
  if (first) G.selected = first;
}
function aiAct(G, u) {
  if (!u.alive || G.screen !== 'battle') return;
  if (u.stun > 0) {
    u.stun = 0; floatText(G, u.x, u.y, 'STUNNED — skips turn', '#9ad1d4');
    log(G, `${u.name} is stunned and cannot act.`, '#9ad1d4'); wait(G, 0.4); return;
  }
  const rest = G.queue.splice(0);
  // v3 ROUT: a broken foe abandons the fight — it flees for the east edge and
  // leaves the battle for good (counted as routed, not slain).
  if (moraleState(u) === 'routing') {
    const leave = () => {
      u.alive = false; u.routed = true; G.stats.routed++;
      floatText(G, u.x, u.y, '🏃 ROUTED OFF!', '#ffb37a', true);
      log(G, `🏃 ${u.name} flees the battlefield — routed, not slain!`, '#ffb37a');
      checkEnd(G);
    };
    if (u.x >= W - 2) { enqueue(G, { t: 0, dur: 0.3, start: leave }); G.queue.push(...rest); return; }
    const hs = heroes(G).filter(h => h.alive);
    let flee = null;
    for (const node of moveRange(G, u).values()) {
      const nearest = hs.length ? Math.min(...hs.map(h => Math.abs(node.x - h.x) + Math.abs(node.y - h.y))) : 9;
      let s = node.x * 2.2 + nearest * 1.4 - node.cost * 0.1;
      if (fireAt(G, node.x, node.y)) s -= 8;
      if (G.telegraphs.some(t => t.x === node.x && t.y === node.y)) s -= 8;
      if (!flee || s > flee.s) flee = { node, s };
    }
    log(G, `🏃 ${u.name} is routing — fleeing east!`, '#ff9a8a');
    if (flee && (flee.node.x !== u.x || flee.node.y !== u.y))
      doMove(G, u, flee.node, () => { if (u.x >= W - 2) leave(); else adjustMorale(G, u, 5); });
    else wait(G, 0.2);
    G.queue.push(...rest); return;
  }
  // Shaman: rally broken nerve first, then mend wounds, else hex a hero.
  if (u.cls === 'shaman') {
    const broken = foes(G).filter(f => f.alive && f !== u && f.morale < 35)
      .sort((a, b) => a.morale - b.morale)[0];
    if (broken && dist(u, broken) <= 3) {
      enqueue(G, { t: 0, dur: 0.5, start() {
        sfx.heal(); burst(G, broken.x, broken.y, ['#c9a8e6', '#ffd97a'], 18, 0.8, 1.6);
        floatText(G, broken.x, broken.y, '✦ RALLIED', '#c9a8e6', true);
        log(G, `${u.name} rallies ${broken.name} with ash-chant!`, '#c9a8e6');
        adjustMorale(G, broken, 34, 'ash-chant rally');
      } });
      wait(G, 0.15); G.queue.push(...rest); return;
    }
    const hurtAlly = foes(G).filter(f => f.alive && f !== u && f.hp < f.maxhp * 0.65)
      .sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0];
    if (hurtAlly && dist(u, hurtAlly) <= 3) {
      enqueue(G, { t: 0, dur: 0.5, start() {
        sfx.heal(); burst(G, hurtAlly.x, hurtAlly.y, ['#c9a8e6', '#f0a13c'], 18, 0.8, 1.6);
        const healed = Math.min(10, hurtAlly.maxhp - hurtAlly.hp);
        hurtAlly.hp += healed; hurtAlly.shield = 4;
        floatText(G, hurtAlly.x, hurtAlly.y, '+' + healed + ' HP', '#c9a8e6', true);
        log(G, `${u.name} mends ${hurtAlly.name} (+${healed}).`, '#c9a8e6');
        adjustMorale(G, hurtAlly, 12, 'mended');
      } });
      wait(G, 0.15); G.queue.push(...rest); return;
    }
  }
  // Score every reachable tile: best attack from there, cover, height, safety.
  const range = moveRange(G, u);
  const targets = heroes(G).filter(h => h.alive);
  if (!targets.length) { G.queue.push(...rest); return; }
  const obj = objectiveTile(G), m = mission(G);
  let best = null;
  for (const node of range.values()) {
    const terr = terrain(G, node.x, node.y);
    let score = terr.cover * 0.06 + terr.height * 1.2 - node.cost * 0.08;
    if (G.telegraphs.some(t => t.x === node.x && t.y === node.y)) score -= 9; // AI flees shell zones
    if (fireAt(G, node.x, node.y)) score -= 6; // ...and wildfire
    if (lavaAt(G, node.x, node.y)) score -= 7; // ...and phase-3 lava cracks
    // v4 AI: seize ⚑ war standards — recapturing a hero-held banner is worth
    // even more, it strips the squad's buff and hands it to the Court.
    const std = standardAt(G, node.x, node.y);
    if (std && std.owner !== 'foe') score += std.owner === 'hero' ? 17 : 12;
    if (G.spawnMarks.some(t => t.x === node.x && t.y === node.y)) score -= 1.5; // don't block the gate
    // v3 AI: wounded/shaken foes value cover and distance far more (tactical
    // retreat toward the shaman), ranged foes kite, everyone counts exposure —
    // how many heroes could hit this tile next turn — before committing.
    const frail = u.hp < u.maxhp * 0.4 || moraleState(u) === 'shaken';
    if (frail) score += terr.cover * 0.14;
    const shaman = foes(G).find(f => f.alive && f.cls === 'shaman' && f !== u);
    if (frail && shaman) score -= (Math.abs(node.x - shaman.x) + Math.abs(node.y - shaman.y)) * 0.55;
    const exposure = targets.filter(t =>
      Math.abs(node.x - t.x) + Math.abs(node.y - t.y) <= t.move + t.rng[1]).length;
    score -= exposure * (frail ? 1.5 : 0.55);
    let target = null, tScore = -Infinity;
    for (const t of targets) {
      if (!inRange(G, u, t, node.x, node.y)) continue;
      const f = forecast(G, { ...u, x: node.x, y: node.y }, t);
      let s = f.dmg * f.hit / 100 + (f.totalHi >= t.hp ? 15 : 0) + (t.maxhp - t.hp) * 0.12;
      if (t.cls === 'cleric' || t.cls === 'mage') s += 1.5;
      if (t.id === G.focusId) s += 4.5; // focus fire: finish what a comrade started
      if (t.id === G.chain.carrierId && G.chain.count >= 1) s += 4 + G.chain.count * 2.5; // v4: snap the ⛓ chain carrier
      s += Math.max(0, 60 - t.morale) * 0.09; // prey on shaken heroes
      if (f.willRout) s += 7; else if (f.willShake) s += 3.5; // break their nerve
      if (f.link) s += 2.5; // positioning that enables a link attack
      if (u.boss) s += targets.filter(h => Math.abs(node.x - h.x) + Math.abs(node.y - h.y) <= 1).length * 2.4; // slam clusters
      if (s > tScore) { tScore = s; target = t; }
    }
    if (target) score += 20 + tScore;
    else {
      const nearest = Math.min(...targets.map(t => Math.abs(node.x - t.x) + Math.abs(node.y - t.y)));
      score -= nearest * (frail ? 0.25 : 1.1); // frail foes don't charge in
      if (frail) score += nearest * 0.8;
      if (m.kind !== 'boss' && node.x === obj.x && node.y === obj.y) score += 9;
      else if (m.kind !== 'boss') score -= (Math.abs(node.x - obj.x) + Math.abs(node.y - obj.y)) * 0.25;
    }
    const adjacentHeroes = targets.filter(t => Math.abs(node.x - t.x) + Math.abs(node.y - t.y) === 1).length;
    if (!u.boss) score -= Math.max(0, adjacentHeroes - 1) * 2.2;
    if (u.rng[1] > 1 && adjacentHeroes > 0) score -= 4.5; // archers/shaman kite out of melee
    if (u.cls === 'shaman') score -= adjacentHeroes * 3; // keep the healer alive
    if (!best || score > best.score) best = { node, target, score };
  }
  if (best.node.x !== u.x || best.node.y !== u.y) doMove(G, u, best.node);
  if (best.target) {
    const t = best.target;
    enqueue(G, { t: 0, dur: 0.05, start() {
      if (!u.alive || !t.alive) return;
      const r = G.queue.splice(0); strike(G, u, t, 'attack'); G.queue.push(...r);
    } });
  } else wait(G, 0.12);
  G.queue.push(...rest);
}
export function checkEnd(G) {
  if (G.screen !== 'battle') return true;
  if (!heroes(G).some(h => h.alive)) { missionLost(G); return true; }
  const m = mission(G);
  if (m.kind === 'boss' && !foes(G).some(f => f.boss && f.alive)) { missionWon(G); return true; }
  if (!foes(G).some(f => f.alive)) { missionWon(G); return true; }
  return false;
}
function persistHeroes(G) {
  for (const h of heroes(G)) {
    const saved = G.heroes[h.cls]; if (!saved) continue;
    saved.level = h.level; saved.xp = h.xp;
    if (!h.alive) {
      if (G.permadeath) { saved.dead = true; saved.hp = 0; }
      else saved.hp = Math.ceil(h.maxhp / 2);
    } else saved.hp = Math.min(h.maxhp, h.hp + 8); // camp rest between missions
  }
}
function missionWon(G) {
  persistHeroes(G);
  for (const h of heroes(G)) if (h.alive) gainXp(G, h, 20);
  persistHeroes(G);
  G.lastResult = { won: true, mission: mission(G).name };
  if (G.missionIdx >= MISSIONS.length - 1) { G.screen = 'victory'; sfx.fanfare(); }
  else {
    const pool = [...PERKS], choices = [];
    while (choices.length < 3) choices.push(pool.splice((G.rng() * pool.length) | 0, 1)[0]);
    G.perkChoices = choices; G.screen = 'perk'; sfx.fanfare();
  }
  log(G, 'Mission complete!', '#f0c75e');
}
function missionLost(G) {
  persistHeroes(G);
  G.lastResult = { won: false, mission: mission(G).name };
  G.screen = 'gameover'; sfx.defeat();
}
export function applyPerk(G, perk) {
  if (perk.id === 'vigor') { G.mods.hp += 6; for (const h of heroes(G)) { h.maxhp += 6; h.hp = Math.min(h.maxhp, h.hp + 6); } }
  if (perk.id === 'edge') G.mods.atk += 2;
  if (perk.id === 'boots') G.mods.move += 1;
  if (perk.id === 'ward') G.mods.def += 2;
  if (perk.id === 'hawk') G.mods.hit += 10;
  if (perk.id === 'swift') G.mods.swift += 1;
  if (perk.id === 'banner') G.mods.morale = (G.mods.morale || 0) + 25;
  persistHeroes(G);
  G.missionIdx++; G.screen = 'briefing'; sfx.level();
}
export function saveData(G) {
  return { missionIdx: G.missionIdx, mods: G.mods, heroes: G.heroes, stats: G.stats, permadeath: G.permadeath };
}
export function loadData(G, d) {
  G.missionIdx = d.missionIdx || 0; G.mods = { hp: 0, atk: 0, move: 0, def: 0, hit: 0, swift: 0, morale: 0, ...d.mods }; G.heroes = d.heroes;
  G.stats = d.stats; G.permadeath = !!d.permadeath; G.screen = 'briefing';
}
