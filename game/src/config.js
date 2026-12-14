// Emberfall Tactics — balance data, classes, enemies and campaign maps.
// Terrain: . plain  f forest(cover)  h hill(high ground)  w water  r rock
//          b ford planks  O objective  s cinder sand
export const W = 12, H = 9;
export const TERRAIN = {
  '.': { name: 'Ashen Plain', cost: 1, cover: 0, height: 0 },
  s: { name: 'Cinder Sand', cost: 1, cover: 0, height: 0 },
  f: { name: 'Ember Pine', cost: 2, cover: 20, height: 0 },
  h: { name: 'High Ground', cost: 2, cover: 10, height: 1 },
  w: { name: 'River', cost: 99, cover: 0, height: 0, blocked: true },
  r: { name: 'Basalt Rock', cost: 99, cover: 0, height: 1, blocked: true },
  b: { name: 'Ford Planks', cost: 1, cover: 0, height: 0 },
  O: { name: 'Objective', cost: 1, cover: 10, height: 0 },
};

// Five hero classes. rng = [min,max] attack range in Manhattan tiles.
export const CLASSES = {
  knight: { name: 'Knight', title: 'Shield of the Ford', hp: 34, move: 4, atk: 9, def: 4, rng: [1, 1], spd: 5,
    color: '#4f83cc', trim: '#d8b45a', skin: '#e8b48c', weapon: 'sword', ability: 'Shield Bash',
    abilityDesc: 'Melee hit that stuns (CD 3).', cd: 3 },
  archer: { name: 'Archer', title: 'Eyes of the Pines', hp: 22, move: 5, atk: 8, def: 1, rng: [2, 3], spd: 8,
    color: '#4da35a', trim: '#8a5a33', skin: '#c98a5e', weapon: 'bow', ability: 'Overwatch',
    abilityDesc: 'Shoot first enemy moving in range.', cd: 0 },
  mage: { name: 'Pyromancer', title: 'Voice of Embers', hp: 20, move: 4, atk: 10, def: 0, rng: [1, 3], spd: 6,
    color: '#b0483e', trim: '#f0a13c', skin: '#e8b48c', weapon: 'staff', ability: 'Fireball',
    abilityDesc: 'AoE blast r1, sets Burning (CD 3).', cd: 3 },
  cleric: { name: 'Cleric', title: 'Lantern Keeper', hp: 24, move: 4, atk: 5, def: 2, rng: [1, 2], spd: 6,
    color: '#e6ddc8', trim: '#d8b45a', skin: '#8a5a44', weapon: 'mace', ability: 'Mend',
    abilityDesc: 'Heal 12 HP + Shield + rally morale (CD 2).', cd: 2 },
  rogue: { name: 'Rogue', title: 'Knife in the Ash', hp: 24, move: 6, atk: 8, def: 1, rng: [1, 1], spd: 10,
    color: '#5a4a7a', trim: '#9ad1d4', skin: '#d99e73', weapon: 'daggers', ability: 'Backstab',
    abilityDesc: 'Flanking hits crit for +6 damage.', cd: 0 },
};
export const SQUAD = [
  { cls: 'knight', name: 'Bram' }, { cls: 'archer', name: 'Wren' }, { cls: 'mage', name: 'Sable' },
  { cls: 'cleric', name: 'Odile' }, { cls: 'rogue', name: 'Fenn' },
];

// The Ashen Court raiders (original enemy roster).
export const ENEMIES = {
  raider: { name: 'Ashen Raider', hp: 20, move: 5, atk: 7, def: 1, rng: [1, 1], spd: 7, color: '#7a4a3a', trim: '#3a3a42', skin: '#a8765a', weapon: 'axe' },
  hexer: { name: 'Hex Archer', hp: 16, move: 4, atk: 7, def: 0, rng: [2, 3], spd: 7, color: '#4a5a6a', trim: '#b0483e', skin: '#9a8a7a', weapon: 'bow' },
  brute: { name: 'Cinder Brute', hp: 30, move: 3, atk: 11, def: 3, rng: [1, 1], spd: 3, color: '#6a3a2e', trim: '#2e2e36', skin: '#b07a52', weapon: 'club' },
  shaman: { name: 'Ash Shaman', hp: 18, move: 4, atk: 6, def: 1, rng: [1, 3], spd: 6, color: '#54486a', trim: '#f0a13c', skin: '#8a7a6a', weapon: 'staff' },
  boss: { name: 'GORVATH, Ford-Breaker', hp: 58, move: 3, atk: 13, def: 4, rng: [1, 1], spd: 4, color: '#8a2e2e', trim: '#1c1c22', skin: '#c98a5e', weapon: 'club', boss: true },
};

// v3 WEATHER FRONTS: a new front rolls in every two rounds and changes the
// maths of every shot — ash rain douses wildfire but ruins archery, an ember
// gale fans the flames and throws arrows wide, clear dusk steadies everyone.
export const WEATHERS = [
  { id: 'clear', name: 'Clear Dusk', icon: '☀', rangedHit: 0, allHit: 5, fireDmg: 3,
    desc: 'Clear dusk: +5% hit for everyone.' },
  { id: 'rain', name: 'Ash Rain', icon: '🌧', rangedHit: -15, allHit: 0, fireDmg: 0,
    desc: 'Ash rain: wildfire is doused, ranged attacks −15% hit.' },
  { id: 'gale', name: 'Ember Gale', icon: '🌪', rangedHit: -10, allHit: 0, fireDmg: 4,
    desc: 'Ember gale: ranged −10% hit, wildfire burns hotter (4) and always spreads.' },
];
export const weatherForRound = (round) => WEATHERS[Math.floor((round - 1) / 2) % WEATHERS.length];

export const MISSIONS = [
  {
    id: 1, name: 'Mission I — Hold the Ashen Ford',
    brief: 'Ashen raiders are crossing the river to burn the mill villages. Seize the ford ' +
      'crossing (gold tile) and hold it: end two rounds with a hero standing on it. ' +
      'Chain consecutive hits for ⛓ CHAIN MOMENTUM, capture the two ⚑ WAR STANDARDS ' +
      'for squad-wide buffs, park an ally beside your target for a ✦ LINK ATTACK, and ' +
      'break enemy 💔 MORALE until they ROUT!',
    objective: 'Seize & hold the ford (2 rounds)', kind: 'capture', need: 2,
    standards: [[4, 2], [7, 6]], // v4 war standards: end a move on one to capture it
    waves: [{ round: 4, foes: [['raider', 11, 3], ['hexer', 11, 6]] }],
    map: [
      '....f..w..h.', '.f....fw.f..', '...h..w...f.', '..f...w.h...', '.....bOb....',
      '.h...fw...f.', '....f.w..h..', '.f....w.f...', '...h..w....f',
    ],
    heroes: [[1, 4], [0, 3], [0, 5], [1, 6], [2, 3]],
    foes: [['raider', 9, 3], ['raider', 10, 5], ['hexer', 11, 2], ['hexer', 11, 6], ['brute', 9, 4, 'elite'], ['shaman', 11, 4]],
  },
  {
    id: 2, name: 'Mission II — The Lantern Shrine',
    brief: 'The shrine lantern must burn until dawn. Survive 5 rounds and never let a raider ' +
      'end a round on the shrine. Hold both ⚑ WAR STANDARDS in the pines for +10% hit, ' +
      'keep your ⛓ CHAIN alive with consecutive hits, and mind the weather fronts: ' +
      '🌧 ash rain douses wildfire, 🌪 ember gales fan it.',
    objective: 'Defend the shrine for 5 rounds', kind: 'hold', need: 5,
    standards: [[2, 4], [9, 4]],
    waves: [{ round: 3, foes: [['raider', 11, 0], ['raider', 0, 0]] },
      { round: 5, foes: [['brute', 11, 8], ['hexer', 0, 8]] }],
    map: [
      'f...h...h..f', '..f.....f...', '.h..f.f..h..', '....rrr.....', '..f..rOr..f.',
      '.....r......', '.h..f.f..h..', '..f.....f...', 'f...h...h..f',
    ],
    heroes: [[4, 4], [3, 3], [3, 5], [4, 5], [7, 3]],
    foes: [['raider', 10, 1], ['raider', 10, 7], ['raider', 1, 0], ['hexer', 11, 4], ['hexer', 0, 8], ['brute', 9, 4, 'elite'], ['shaman', 11, 0]],
  },
  {
    id: 3, name: 'Mission III — Gorvath, Ford-Breaker',
    brief: 'Gorvath himself has come to smash the crossing. Bring him down. Below half HP he ' +
      'ENRAGES (Phase 2), and below 25% HP 🌋 PHASE 3 cracks lava under your heroes and ' +
      'summons an elite guard. Capture the ⚑ WAR STANDARDS, build a ⛓ CHAIN, finish fast!',
    objective: 'Defeat Gorvath, the Ford-Breaker', kind: 'boss', need: 1,
    standards: [[4, 3], [8, 5]],
    waves: [{ round: 4, foes: [['raider', 11, 6], ['hexer', 11, 7]] }],
    map: [
      '..f..h...f..', '.h.......h..', '...f.r.r.f..', '..f.......f.', '.h...sOs..h.',
      '..f.......f.', '...f.r.r.f..', '.h.......h..', '..f..h...f..',
    ],
    heroes: [[1, 4], [0, 2], [0, 6], [1, 6], [2, 3]],
    foes: [['boss', 9, 4], ['raider', 8, 2], ['raider', 8, 6], ['hexer', 11, 1], ['hexer', 11, 7], ['shaman', 10, 4], ['brute', 8, 4, 'elite']],
  },
];

export const PERKS = [
  { id: 'vigor', name: 'Ember Vigor', desc: 'Every hero +6 max HP and heals 6.' },
  { id: 'edge', name: 'Whetted Edge', desc: 'Every hero +2 attack.' },
  { id: 'boots', name: 'Ashwalker Boots', desc: 'Every hero +1 movement.' },
  { id: 'ward', name: 'Lantern Ward', desc: 'Every hero +2 defence.' },
  { id: 'hawk', name: 'Hawk Eyes', desc: '+10% hit chance for the whole squad.' },
  { id: 'swift', name: 'Swift Hands', desc: 'Ability cooldowns recharge 1 faster.' },
  { id: 'banner', name: 'War Banner', desc: 'Squad starts INSPIRED: +25 morale every mission.' },
];
