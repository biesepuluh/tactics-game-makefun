// Emberfall Tactics — game state, rules, combat, AI and animation queue.
// No drawing here: render.js paints G, input.js calls the action functions.
import { W, H, TERRAIN, CLASSES, ENEMIES, SQUAD, MISSIONS, PERKS } from './config.js';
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
    mods: { hp: 0, atk: 0, move: 0, def: 0, hit: 0, swift: 0 },
    heroes: {}, stats: { rounds: 0, damage: 0, kills: 0, lost: 0, healed: 0 },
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

function makeUnit(G, side, clsKey, name, x, y) {
  const base = side === 'hero' ? CLASSES[clsKey] : ENEMIES[clsKey];
  const saved = side === 'hero' ? G.heroes[clsKey] : null;
  const lvl = saved ? saved.level : 1;
  const u = {
    id: uid++, side, cls: clsKey, name, title: base.title || base.name, x, y, px: x, py: y,
    maxhp: base.hp + (side === 'hero' ? G.mods.hp + (lvl - 1) * 3 : 0),
    move: base.move + (side === 'hero' ? G.mods.move : 0),
    atk: base.atk + (side === 'hero' ? G.mods.atk + (lvl - 1) : 0),
    def: base.def + (side === 'hero' ? G.mods.def : 0),
    rng: base.rng, spd: base.spd, color: base.color, trim: base.trim, skin: base.skin,
    weapon: base.weapon, boss: !!base.boss, ability: base.ability, cdMax: base.cd || 0,
    hp: 0, alive: true, moved: false, acted: false, cd: 0, overwatch: false,
    burn: 0, stun: 0, shield: 0, face: side === 'hero' ? 1 : -1, level: lvl,
    xp: saved ? saved.xp : 0, bob: G.rng() * 6.28, flash: 0, lunge: 0, lungeDir: [0, 0], prevPos: null,
  };
  u.hp = saved && saved.hp != null ? clamp(saved.hp, 1, u.maxhp) : u.maxhp;
  return u;
}

export function newCampaign(G) {
  G.missionIdx = 0; G.mods = { hp: 0, atk: 0, move: 0, def: 0, hit: 0, swift: 0 };
  G.heroes = {}; G.stats = { rounds: 0, damage: 0, kills: 0, lost: 0, healed: 0 };
  for (const s of SQUAD) G.heroes[s.cls] = { level: 1, xp: 0, hp: null, dead: false };
  G.screen = 'briefing';
}
export function startMission(G, idx) {
  G.missionIdx = idx; G.round = 1; G.phase = 'player'; G.progress = 0;
  G.units = []; G.selected = null; G.preview = null; G.queue = []; G.busy = false;
  G.parts = []; G.texts = []; G.projs = []; G.log = []; G.abilityMode = false;
  const m = mission(G);
  SQUAD.forEach((s, i) => {
    if (G.heroes[s.cls] && G.heroes[s.cls].dead) return;
    G.units.push(makeUnit(G, 'hero', s.cls, s.name, m.heroes[i][0], m.heroes[i][1]));
  });
  for (const [k, x, y] of m.foes) G.units.push(makeUnit(G, 'foe', k, ENEMIES[k].name, x, y));
  G.screen = 'battle';
  log(G, m.name, '#f0c75e'); log(G, 'Objective: ' + m.objective);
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
      const cost = cur.cost + t.cost;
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
export function forecast(G, u, t, kind = 'attack') {
  const cover = terrain(G, t.x, t.y).cover;
  const heightAdv = terrain(G, u.x, u.y).height - terrain(G, t.x, t.y).height;
  const flank = flanked(G, u, t);
  let hit = 85 + (u.side === 'hero' ? G.mods.hit : 0) - cover + heightAdv * 10 + (flank ? 15 : 0);
  if (kind === 'fireball') hit = 92 - cover / 2;
  if (kind === 'bash') hit -= 5;
  hit = clamp(Math.round(hit), 35, 98);
  let dmg = Math.max(1, u.atk - t.def + (flank ? 2 : 0) + (heightAdv > 0 ? 1 : 0));
  if (kind === 'fireball') dmg = Math.max(2, u.atk + 2 - Math.floor(t.def / 2));
  const critCh = u.cls === 'rogue' && flank ? 65 : 10;
  const critBonus = u.cls === 'rogue' && flank ? 6 : 4;
  return { hit, dmg, dmgLo: Math.max(1, dmg - 1), dmgHi: dmg + 1, cover, heightAdv, flank, critCh, critBonus };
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

function hurt(G, target, amount, source) {
  let dmg = amount;
  if (target.shield > 0) { const absorbed = Math.min(target.shield, dmg); target.shield -= absorbed; dmg -= absorbed; }
  target.hp -= dmg; target.flash = 1;
  if (source && source.side === 'hero') G.stats.damage += dmg;
  if (target.hp <= 0 && target.alive) {
    target.hp = 0; target.alive = false; sfx.die();
    burst(G, target.x, target.y, ['#e8e2d4', target.color, '#f0a13c'], 22, 1.4);
    floatText(G, target.x, target.y, target.side === 'hero' ? 'FALLEN' : 'SLAIN', '#ff6b5e', true);
    log(G, `${target.name} has fallen!`, '#ff9a8a');
    if (target.side === 'hero') G.stats.lost++;
    if (source && source.side === 'hero') { G.stats.kills++; gainXp(G, source, target.boss ? 60 : 25); }
    if (G.selected === target) G.selected = null;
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
  enqueue(G, { t: 0, dur: 0.01, start() { u.moved = true; if (after) after(); } });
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
        return;
      }
      const crit = G.rng() * 100 < f.critCh;
      let dmg = f.dmg + ((G.rng() * 3) | 0) - 1 + (crit ? f.critBonus : 0);
      dmg = Math.max(1, dmg);
      const dealt = hurt(G, t, dmg, u);
      sfx.hurt();
      floatText(G, t.x, t.y, (crit ? 'CRIT ' : '') + '-' + dealt, crit ? '#f0c75e' : '#ff8a7a', crit);
      burst(G, t.x, t.y, kind === 'fireball' ? ['#f0a13c', '#e5534b', '#ffd97a'] : ['#e8e2d4', '#c94f42'], kind === 'fireball' ? 30 : 12, 1.3);
      log(G, `${u.name} hits ${t.name} for ${dealt}${crit ? ' (crit!)' : ''}${f.flank ? ' [flank]' : ''}.`);
      if (kind === 'fireball') {
        G.shake = 0.7;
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
          const d2 = hurt(G, o, 4, u); floatText(G, o.x, o.y, '-' + d2 + ' SLAM', '#ffb37a');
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
      floatText(G, t.x, t.y - 0.45, 'SHIELD', '#9ad1d4');
      log(G, `${u.name} mends ${t.name} (+${healed} HP, shield).`, '#a8e6a1');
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
  for (const u of G.units) {
    if (!u.alive || u.side !== side) continue;
    u.moved = false; u.acted = false; u.prevPos = null; u.shield = 0;
    if (side === 'hero') { u.overwatch = false; if (u.cd > 0) u.cd--; }
    if (u.burn > 0) {
      u.burn--; const d = hurt(G, u, 2, null);
      floatText(G, u.x, u.y, '-' + d + ' BURN', '#f0a13c');
      burst(G, u.x, u.y, ['#f0a13c', '#e5534b'], 10, 0.8);
      log(G, `${u.name} burns for ${d}.`, '#ffb37a');
    }
  }
}
export function endPlayerTurn(G) {
  if (G.phase !== 'player' || G.busy || G.screen !== 'battle') return;
  G.selected = null; G.preview = null; G.abilityMode = false;
  const m = mission(G), obj = objectiveTile(G);
  if (m.kind === 'capture' && heroes(G).some(h => h.alive && h.x === obj.x && h.y === obj.y)) {
    G.progress++;
    log(G, `Ford held! Capture ${G.progress}/${m.need}.`, '#f0c75e');
    floatText(G, obj.x, obj.y, 'FORD HELD ' + G.progress + '/' + m.need, '#f0c75e', true);
    if (G.progress >= m.need) return missionWon(G);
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
    else { G.progress++; log(G, `Shrine held ${G.progress}/${m.need} rounds.`, '#f0c75e'); }
    if (G.progress >= m.need) return missionWon(G);
  }
  G.round++; G.stats.rounds++;
  G.phase = 'player';
  banner(G, 'PLAYER PHASE', 'Round ' + G.round + ' — ' + m.objective, '#7ec8f7'); sfx.turn();
  phaseStart(G, 'hero');
  if (checkEnd(G)) return;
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
  // Shaman: mend the most wounded ally, else hex the weakest hero in reach.
  if (u.cls === 'shaman') {
    const hurtAlly = foes(G).filter(f => f.alive && f !== u && f.hp < f.maxhp * 0.65)
      .sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp)[0];
    if (hurtAlly && dist(u, hurtAlly) <= 3) {
      enqueue(G, { t: 0, dur: 0.5, start() {
        sfx.heal(); burst(G, hurtAlly.x, hurtAlly.y, ['#c9a8e6', '#f0a13c'], 18, 0.8, 1.6);
        const healed = Math.min(10, hurtAlly.maxhp - hurtAlly.hp);
        hurtAlly.hp += healed; hurtAlly.shield = 4;
        floatText(G, hurtAlly.x, hurtAlly.y, '+' + healed + ' HP', '#c9a8e6', true);
        log(G, `${u.name} mends ${hurtAlly.name} (+${healed}).`, '#c9a8e6');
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
    let target = null, tScore = -Infinity;
    for (const t of targets) {
      if (!inRange(G, u, t, node.x, node.y)) continue;
      const f = forecast(G, { ...u, x: node.x, y: node.y }, t);
      let s = f.dmg * f.hit / 100 + (f.dmg >= t.hp ? 14 : 0) + (t.maxhp - t.hp) * 0.12;
      if (t.cls === 'cleric' || t.cls === 'mage') s += 1.5;
      if (s > tScore) { tScore = s; target = t; }
    }
    if (target) score += 20 + tScore;
    else {
      const nearest = Math.min(...targets.map(t => Math.abs(node.x - t.x) + Math.abs(node.y - t.y)));
      score -= nearest * 1.1;
      if (m.kind !== 'boss' && node.x === obj.x && node.y === obj.y) score += 9;
      else if (m.kind !== 'boss') score -= (Math.abs(node.x - obj.x) + Math.abs(node.y - obj.y)) * 0.25;
    }
    const adjacentHeroes = targets.filter(t => Math.abs(node.x - t.x) + Math.abs(node.y - t.y) === 1).length;
    if (!u.boss) score -= Math.max(0, adjacentHeroes - 1) * 2.2;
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
  persistHeroes(G);
  G.missionIdx++; G.screen = 'briefing'; sfx.level();
}
export function saveData(G) {
  return { missionIdx: G.missionIdx, mods: G.mods, heroes: G.heroes, stats: G.stats, permadeath: G.permadeath };
}
export function loadData(G, d) {
  G.missionIdx = d.missionIdx || 0; G.mods = d.mods; G.heroes = d.heroes;
  G.stats = d.stats; G.permadeath = !!d.permadeath; G.screen = 'briefing';
}
