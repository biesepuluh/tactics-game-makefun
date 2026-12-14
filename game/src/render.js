// Emberfall Tactics — all canvas drawing: isometric board, units, HUD, screens.
import { W, H, MISSIONS, CLASSES } from './config.js';
import { mission, terrain, tileChar, objectiveTile, moveRange, inRange, forecast, heroes, foes, ready, fireAt, moraleState, standardsHeld, lavaAt, chainBonus } from './world.js';
import { dist, key } from './random.js';
import { isMuted } from './audio.js';

export const VW = 1280, VH = 720;
const TW = 88, TH = 44, OX = 574, OY = 104;
export const iso = (x, y) => [OX + (x - y) * TW / 2, OY + (x + y) * TH / 2];
export function pickTile(mx, my) {
  let best = null, bd = 1e9;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const [sx, sy] = iso(x, y);
    const d = Math.abs(mx - sx) / (TW / 2) + Math.abs(my - sy) / (TH / 2);
    if (d < bd) { bd = d; best = { x, y }; }
  }
  return bd <= 1.15 ? best : null;
}
const hash = (x, y) => { let n = x * 374761393 + y * 668265263; n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) >>> 0) / 4294967295; };

let c;
function rr(x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function panel(x, y, w, h, fill = 'rgba(18,20,30,0.92)', stroke = '#4a4234') {
  rr(x, y, w, h, 10); c.fillStyle = fill; c.fill();
  c.strokeStyle = stroke; c.lineWidth = 1.5; c.stroke();
}
function text(str, x, y, size = 16, color = '#eef1f5', align = 'left', weight = '600', font = 'system-ui, sans-serif') {
  c.font = `${weight} ${size}px ${font}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle';
  c.fillText(str, x, y);
}
function wrap(str, x, y, maxW, size, color, lh = 21, align = 'left') {
  c.font = `500 ${size}px system-ui, sans-serif`;
  const words = str.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (c.measureText(line + w).width > maxW && line) { text(line, x, yy, size, color, align, '500'); line = ''; yy += lh; }
    line += w + ' ';
  }
  if (line) text(line.trim(), x, yy, size, color, align, '500');
  return yy + lh;
}
function button(G, id, x, y, w, h, label, opts = {}) {
  const hov = G.hoverBtn === id;
  rr(x, y, w, h, 9);
  c.fillStyle = opts.disabled ? 'rgba(60,62,72,0.85)' : hov ? (opts.color || '#8a5a2e') : (opts.color ? shade(opts.color, -28) : 'rgba(38,40,54,0.95)');
  c.fill(); c.strokeStyle = opts.disabled ? '#555' : '#d8b45a'; c.lineWidth = hov ? 2.5 : 1.5; c.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 17, opts.disabled ? '#8b93a3' : '#fff7e0', 'center', '700');
  if (!opts.disabled) G.buttons.push({ id, x, y, w, h });
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt)), g = Math.max(0, Math.min(255, (n >> 8 & 255) + amt)), b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}
function diamond(sx, sy, w = TW, h = TH) {
  c.beginPath(); c.moveTo(sx, sy - h / 2); c.lineTo(sx + w / 2, sy); c.lineTo(sx, sy + h / 2); c.lineTo(sx - w / 2, sy); c.closePath();
}

const TILE_COLORS = {
  '.': ['#5d6b4a', '#546344'], s: ['#8a7355', '#7d684c'], f: ['#47603e', '#3f5738'],
  h: ['#7a7d5c', '#6e7154'], w: ['#2e6b8a', '#2a6280'], r: ['#5a5a63', '#51515a'],
  b: ['#8a6a44', '#7d6040'], O: ['#a8843c', '#9c7a36'],
};
function drawTile(G, x, y) {
  const ch = tileChar(G, x, y), [sx, sy] = iso(x, y), t = G.time, hsh = hash(x, y);
  const lift = ch === 'h' ? 10 : ch === 'r' ? 14 : 0;
  if (lift) { // cliff sides
    c.fillStyle = ch === 'r' ? '#3c3c44' : '#565840';
    c.beginPath(); c.moveTo(sx - TW / 2, sy); c.lineTo(sx, sy + TH / 2); c.lineTo(sx + TW / 2, sy);
    c.lineTo(sx + TW / 2, sy - lift); c.lineTo(sx, sy + TH / 2 - lift); c.lineTo(sx - TW / 2, sy - lift); c.closePath(); c.fill();
  }
  diamond(sx, sy - lift);
  c.fillStyle = TILE_COLORS[ch][hsh > 0.5 ? 0 : 1]; c.fill();
  c.strokeStyle = 'rgba(20,24,18,0.35)'; c.lineWidth = 1; c.stroke();
  const top = sy - lift;
  if (ch === 'w') {
    c.strokeStyle = 'rgba(180,225,245,0.55)'; c.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const wy = top - 6 + i * 12, ph = Math.sin(t * 2 + x * 1.3 + y + i * 2) * 5;
      c.beginPath(); c.moveTo(sx - 22 + ph, wy); c.quadraticCurveTo(sx + ph, wy - 4, sx + 22 + ph, wy); c.stroke();
    }
  } else if (ch === 'b') {
    c.strokeStyle = 'rgba(60,40,20,0.6)'; c.lineWidth = 2;
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(sx + i * 13 - 8, top + 8); c.lineTo(sx + i * 13 + 8, top - 8); c.stroke(); }
  } else if (ch === 'f') {
    for (const [dx, dy, s] of [[-16, 2, 1], [12, -4, 0.8], [2, 8, 0.65]]) drawPine(sx + dx, top + dy, s);
  } else if (ch === 'r') {
    c.fillStyle = '#6d6d78';
    c.beginPath(); c.moveTo(sx - 20, top + 8); c.lineTo(sx - 8, top - 20); c.lineTo(sx + 6, top - 12); c.lineTo(sx + 20, top + 8); c.closePath(); c.fill();
    c.fillStyle = '#83838f';
    c.beginPath(); c.moveTo(sx - 8, top - 20); c.lineTo(sx + 6, top - 12); c.lineTo(sx + 2, top + 6); c.lineTo(sx - 12, top + 4); c.closePath(); c.fill();
  } else if (ch === 'h') {
    c.strokeStyle = 'rgba(240,230,190,0.5)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(sx - 14, top + 2); c.lineTo(sx, top - 8); c.lineTo(sx + 14, top + 2); c.stroke();
  } else {
    c.fillStyle = ch === 's' ? 'rgba(60,45,30,0.35)' : 'rgba(30,40,24,0.4)';
    for (let i = 0; i < 3; i++) c.fillRect(sx - 24 + hash(x * 3 + i, y) * 48, top - 8 + hash(x, y * 3 + i) * 16, 3, 2);
  }
  if (ch === 'O') drawObjective(G, sx, top);
}
function drawPine(x, y, s) {
  c.fillStyle = '#5a4028'; c.fillRect(x - 2 * s, y - 6 * s, 4 * s, 8 * s);
  for (let i = 0; i < 3; i++) {
    const w = (26 - i * 6) * s, yy = y - 4 * s - i * 11 * s;
    c.fillStyle = ['#2e5230', '#35603a', '#3e6e42'][i];
    c.beginPath(); c.moveTo(x - w / 2, yy); c.lineTo(x, yy - 16 * s); c.lineTo(x + w / 2, yy); c.closePath(); c.fill();
  }
  c.fillStyle = 'rgba(240,161,60,0.8)'; c.beginPath(); c.arc(x, y - 38 * s, 2.2 * s, 0, 7); c.fill();
}
function drawObjective(G, sx, sy) {
  const pulse = 0.6 + Math.sin(G.time * 3.2) * 0.25;
  diamond(sx, sy, TW - 8, TH - 4);
  c.strokeStyle = `rgba(255,215,110,${pulse})`; c.lineWidth = 3; c.stroke();
  // shrine pillar + lantern
  c.fillStyle = '#8d8574'; c.fillRect(sx - 5, sy - 30, 10, 30);
  c.fillStyle = '#6e675a'; c.fillRect(sx - 9, sy - 34, 18, 6); c.fillRect(sx - 9, sy - 4, 18, 5);
  const glow = c.createRadialGradient(sx, sy - 42, 2, sx, sy - 42, 34);
  glow.addColorStop(0, 'rgba(255,205,100,0.85)'); glow.addColorStop(1, 'rgba(255,205,100,0)');
  c.fillStyle = glow; c.beginPath(); c.arc(sx, sy - 42, 34, 0, 7); c.fill();
  c.fillStyle = '#3a3428'; c.fillRect(sx - 6, sy - 50, 12, 15);
  c.fillStyle = '#ffd97a'; c.fillRect(sx - 4, sy - 47, 8, 9);
  text('✦', sx, sy - 62, 17, '#ffd97a', 'center', '700');
}

function drawUnit(G, u) {
  if (!u.alive) return;
  const [bx, by] = iso(u.px + u.lunge * u.lungeDir[0] * 0.6, u.py + u.lunge * u.lungeDir[1] * 0.6);
  const lift = terrain(G, Math.round(u.px), Math.round(u.py)).height * 10;
  const bob = Math.sin(G.time * 2.4 + u.bob) * 1.6;
  const s = u.boss ? 1.42 : 1;
  const x = bx, y = by - lift + bob;
  // shadow + team ring
  c.fillStyle = 'rgba(0,0,0,0.32)'; c.beginPath(); c.ellipse(bx, by - lift + 4, 21 * s, 8 * s, 0, 0, 7); c.fill();
  const done = u.side === 'hero' && u.moved && u.acted;
  c.strokeStyle = u.side === 'hero' ? (done ? 'rgba(126,200,247,0.35)' : '#7ec8f7') : '#ff7a6b';
  c.lineWidth = G.selected === u ? 3.5 : 2;
  c.beginPath(); c.ellipse(bx, by - lift + 3, 24 * s, 10 * s, 0, 0, 7); c.stroke();
  if (G.selected === u) {
    c.strokeStyle = `rgba(255,217,122,${0.6 + Math.sin(G.time * 5) * 0.35})`; c.lineWidth = 2.5;
    c.beginPath(); c.ellipse(bx, by - lift + 3, 30, 13, 0, 0, 7); c.stroke();
  }
  c.save(); c.translate(x, y); c.scale(u.face * s, s);
  if (done) c.globalAlpha = 0.62;
  const flash = u.flash > 0.4;
  const body = flash ? '#ffffff' : u.color, trim = flash ? '#ffe9a8' : u.trim;
  // cape
  if (['mage', 'cleric', 'boss', 'shaman'].includes(u.cls)) {
    c.fillStyle = shade(u.color.startsWith('#') ? u.color : '#555555', -34);
    c.beginPath(); c.moveTo(-6, -34); c.lineTo(-17, -2); c.lineTo(2, -2); c.lineTo(4, -34); c.closePath(); c.fill();
  }
  // legs + boots
  c.fillStyle = '#33333e'; c.fillRect(-9, -15, 7, 13); c.fillRect(3, -15, 7, 13);
  c.fillStyle = '#22222a'; c.fillRect(-11, -3, 10, 4); c.fillRect(2, -3, 10, 4);
  // torso armour/robe
  c.fillStyle = body;
  c.beginPath(); c.moveTo(-12, -16); c.lineTo(-10, -38); c.lineTo(10, -38); c.lineTo(12, -16); c.closePath(); c.fill();
  c.fillStyle = trim; c.fillRect(-11, -22, 22, 4);
  c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(-10, -38, 6, 20);
  // arms
  c.strokeStyle = body; c.lineWidth = 7; c.lineCap = 'round';
  c.beginPath(); c.moveTo(8, -35); c.lineTo(17, -25); c.stroke();
  c.beginPath(); c.moveTo(-8, -35); c.lineTo(-15, -26); c.stroke();
  c.fillStyle = u.skin; c.beginPath(); c.arc(17, -25, 4, 0, 7); c.arc(-15, -26, 4, 0, 7); c.fill();
  drawWeapon(u, trim);
  if (u.cls === 'knight') { // tower shield
    c.fillStyle = '#7a8aa0'; rr(-26, -40, 15, 30, 4); c.fill();
    c.strokeStyle = trim; c.lineWidth = 2; c.stroke();
    c.fillStyle = trim; c.beginPath(); c.moveTo(-18.5, -34); c.lineTo(-13, -27); c.lineTo(-18.5, -20); c.lineTo(-24, -27); c.closePath(); c.fill();
  }
  // head + headgear
  c.fillStyle = u.skin; c.beginPath(); c.arc(0, -47, 10, 0, 7); c.fill();
  c.fillStyle = '#26262e'; c.beginPath(); c.arc(4, -47, 1.7, 0, 7); c.fill();
  if (u.cls === 'knight') {
    c.fillStyle = '#9aa8bc'; c.beginPath(); c.arc(0, -49, 11, Math.PI, 0); c.fill(); c.fillRect(-11, -50, 22, 4);
    c.fillStyle = '#c94f42'; c.beginPath(); c.moveTo(-2, -60); c.quadraticCurveTo(10, -66, 14, -56); c.quadraticCurveTo(4, -58, 2, -52); c.closePath(); c.fill();
  } else if (u.cls === 'mage' || u.cls === 'shaman') {
    c.fillStyle = trim; c.beginPath(); c.moveTo(-13, -52); c.lineTo(2, -76); c.lineTo(13, -52); c.closePath(); c.fill();
    c.fillStyle = body; c.fillRect(-14, -54, 28, 5);
    c.fillStyle = '#e8e2d4'; c.beginPath(); c.moveTo(-5, -40); c.lineTo(5, -40); c.lineTo(0, -28); c.closePath(); c.fill();
  } else if (u.cls === 'archer' || u.cls === 'rogue' || u.cls === 'hexer') {
    c.fillStyle = body; c.beginPath(); c.arc(0, -48, 12, Math.PI * 0.95, Math.PI * 2.05); c.lineTo(10, -40); c.lineTo(-10, -40); c.closePath(); c.fill();
  } else if (u.cls === 'cleric') {
    c.fillStyle = '#4a3428'; c.beginPath(); c.arc(0, -50, 10.5, Math.PI, 0); c.fill();
    c.strokeStyle = '#ffd97a'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(0, -61, 8, 3, 0, 0, 7); c.stroke();
  } else { // raider/brute/boss: war helm with horns
    c.fillStyle = '#3a3a44'; c.beginPath(); c.arc(0, -49, 11, Math.PI, 0); c.fill(); c.fillRect(-11, -50, 22, 5);
    c.strokeStyle = '#e8e2d4'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(-10, -54); c.quadraticCurveTo(-20, -58, -19, -68); c.stroke();
    c.beginPath(); c.moveTo(10, -54); c.quadraticCurveTo(20, -58, 19, -68); c.stroke();
    c.fillStyle = '#26262e'; c.fillRect(-6, -40, 13, 5);
  }
  if (u.elite) { // v4 👑 elite variant: gold crown, +8 HP / +2 ATK / +1 DEF
    c.fillStyle = '#f0c75e'; c.strokeStyle = '#a8843c'; c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(-11, -58); c.lineTo(-11, -70); c.lineTo(-5, -62); c.lineTo(0, -73);
    c.lineTo(5, -62); c.lineTo(11, -70); c.lineTo(11, -58); c.closePath();
    c.fill(); c.stroke();
    c.fillStyle = '#e5534b'; c.beginPath(); c.arc(0, -62, 2.6, 0, 7); c.fill();
  }
  c.restore();
  // HP bar + status icons + name
  const bw = 46 * s, bxr = bx - bw / 2, byr = y - 74 * s;
  c.fillStyle = 'rgba(10,10,16,0.75)'; rr(bxr - 1, byr - 1, bw + 2, 9, 3); c.fill();
  const frac = Math.max(0, u.hp / u.maxhp);
  c.fillStyle = frac > 0.5 ? '#6fce62' : frac > 0.25 ? '#f0c75e' : '#e5534b';
  if (frac > 0) { rr(bxr, byr, bw * frac, 7, 3); c.fill(); }
  if (u.shield > 0) { c.fillStyle = '#9ad1d4'; rr(bxr, byr - 5, bw * Math.min(1, u.shield / 8), 3.5, 2); c.fill(); }
  // v3 morale bar (violet→gold): nerve is as visible as health
  const ms = moraleState(u);
  c.fillStyle = 'rgba(10,10,16,0.75)'; rr(bxr - 1, byr + 8, bw + 2, 6, 3); c.fill();
  c.fillStyle = ms === 'inspired' ? '#ffd97a' : ms === 'routing' ? '#ff5a4a' : ms === 'shaken' ? '#f0a13c' : '#9a7fd4';
  if (u.morale > 0) { rr(bxr, byr + 9, bw * u.morale / 100, 4, 2); c.fill(); }
  text(u.boss ? 'GORVATH' : u.name, bx, byr - 11, u.boss ? 14 : 12.5, u.side === 'hero' ? '#d6ecff' : '#ffd2c9', 'center', '700');
  if (u.enraged) { // boss phase 2 aura
    c.strokeStyle = `rgba(255,80,60,${0.65 + Math.sin(G.time * 7) * 0.3})`; c.lineWidth = 3.5;
    c.beginPath(); c.ellipse(bx, by - lift + 3, 38, 16, 0, 0, 7); c.stroke();
  }
  if (u.phase3) { // v4 🌋 phase 3: molten double aura
    c.strokeStyle = `rgba(255,140,40,${0.75 + Math.sin(G.time * 9) * 0.25})`; c.lineWidth = 4.5;
    c.beginPath(); c.ellipse(bx, by - lift + 3, 46, 20, 0, 0, 7); c.stroke();
  }
  if (u.id === G.chain.carrierId && G.chain.count >= 1) { // v4 ⛓ marked carrier
    c.strokeStyle = `rgba(255,217,122,${0.7 + Math.sin(G.time * 6) * 0.3})`; c.lineWidth = 3;
    c.setLineDash([6, 4]);
    c.beginPath(); c.ellipse(bx, by - lift + 3, 33, 14.5, 0, 0, 7); c.stroke();
    c.setLineDash([]);
  }
  const icons = [];
  if (ms === 'routing') icons.push(['🏃ROUTING', '#ff8a7a']);
  else if (ms === 'shaken') icons.push(['💔SHAKEN', '#ffb37a']);
  else if (ms === 'inspired') icons.push(['⭐INSPIRED', '#ffd97a']);
  if (u.phase3) icons.push(['🌋PHASE 3', '#ff7a3c']);
  else if (u.enraged) icons.push(['💢ENRAGED', '#ff6b5e']);
  if (u.elite) icons.push(['👑ELITE', '#f0c75e']);
  if (u.id === G.chain.carrierId && G.chain.count >= 1) icons.push([`⛓CHAIN x${G.chain.count}`, '#ffd97a']);
  if (u.burn > 0) icons.push(['🔥', '#f0a13c']);
  if (u.stun > 0) icons.push(['✦STUN', '#9ad1d4']);
  if (u.overwatch) icons.push(['◎WATCH', '#9ad1d4']);
  icons.forEach(([ic, col], i) => text(ic, bx + bw / 2 + 16, byr + 4 + i * 14, 11, col, 'left', '700'));
}
function drawWeapon(u, trim) {
  c.lineCap = 'round';
  if (u.weapon === 'sword') {
    c.strokeStyle = '#d8dee8'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(17, -25); c.lineTo(32, -46); c.stroke();
    c.strokeStyle = trim; c.lineWidth = 3.5;
    c.beginPath(); c.moveTo(13, -30); c.lineTo(22, -21); c.stroke();
  } else if (u.weapon === 'bow') {
    c.strokeStyle = '#8a5a33'; c.lineWidth = 3.5;
    c.beginPath(); c.arc(14, -32, 17, -1.25, 1.25); c.stroke();
    c.strokeStyle = 'rgba(240,240,230,0.85)'; c.lineWidth = 1.4;
    const ex = 14 + Math.cos(1.25) * 17, ey = Math.sin(1.25) * 17;
    c.beginPath(); c.moveTo(ex, -32 - ey); c.lineTo(8, -32); c.lineTo(ex, -32 + ey); c.stroke();
    c.strokeStyle = '#d8dee8'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(6, -32); c.lineTo(30, -32); c.stroke();
  } else if (u.weapon === 'staff') {
    c.strokeStyle = '#6a4a2e'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(17, -8); c.lineTo(21, -58); c.stroke();
    const glow = c.createRadialGradient(21, -62, 1, 21, -62, 15);
    glow.addColorStop(0, 'rgba(255,190,90,0.95)'); glow.addColorStop(1, 'rgba(255,140,50,0)');
    c.fillStyle = glow; c.beginPath(); c.arc(21, -62, 15, 0, 7); c.fill();
    c.fillStyle = '#ffb347'; c.beginPath(); c.arc(21, -62, 5, 0, 7); c.fill();
  } else if (u.weapon === 'mace') {
    c.strokeStyle = '#6a4a2e'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(17, -25); c.lineTo(26, -42); c.stroke();
    c.fillStyle = '#ffd97a'; c.beginPath(); c.arc(27, -45, 6.5, 0, 7); c.fill();
  } else if (u.weapon === 'daggers') {
    c.strokeStyle = '#d8dee8'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(17, -25); c.lineTo(28, -34); c.stroke();
    c.beginPath(); c.moveTo(-15, -26); c.lineTo(-25, -17); c.stroke();
  } else if (u.weapon === 'axe') {
    c.strokeStyle = '#6a4a2e'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(17, -20); c.lineTo(24, -44); c.stroke();
    c.fillStyle = '#aab4c4'; c.beginPath(); c.moveTo(24, -48); c.quadraticCurveTo(38, -42, 34, -30); c.quadraticCurveTo(27, -34, 23, -34); c.closePath(); c.fill();
  } else { // club
    c.strokeStyle = '#5a4028'; c.lineWidth = 8;
    c.beginPath(); c.moveTo(17, -24); c.lineTo(30, -48); c.stroke();
    c.fillStyle = '#6e5136'; c.beginPath(); c.arc(31, -50, 8, 0, 7); c.fill();
  }
}
function portrait(u, x, y, r) {
  c.beginPath(); c.arc(x, y, r, 0, 7);
  c.fillStyle = u.color; c.fill();
  c.strokeStyle = u.side === 'hero' ? '#7ec8f7' : '#ff7a6b'; c.lineWidth = 2; c.stroke();
  c.save(); c.beginPath(); c.arc(x, y, r - 1.5, 0, 7); c.clip();
  c.fillStyle = shade(u.color, -30); c.beginPath(); c.ellipse(x, y + r * 0.95, r * 0.85, r * 0.6, 0, 0, 7); c.fill();
  c.fillStyle = u.skin; c.beginPath(); c.arc(x, y - r * 0.12, r * 0.46, 0, 7); c.fill();
  c.fillStyle = u.trim; c.beginPath(); c.arc(x, y - r * 0.3, r * 0.5, Math.PI, 0); c.fill();
  c.fillStyle = '#26262e';
  c.beginPath(); c.arc(x - r * 0.16, y - r * 0.1, r * 0.07, 0, 7); c.arc(x + r * 0.16, y - r * 0.1, r * 0.07, 0, 7); c.fill();
  c.restore();
  if (!u.alive) { c.strokeStyle = '#e5534b'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - r * 0.6, y - r * 0.6); c.lineTo(x + r * 0.6, y + r * 0.6); c.stroke(); }
}

function drawBoard(G) {
  // backdrop: dusk gradient + distant ember hills
  const grad = c.createLinearGradient(0, 0, 0, VH);
  grad.addColorStop(0, '#232038'); grad.addColorStop(0.45, '#3a2f42'); grad.addColorStop(1, '#1c1a26');
  c.fillStyle = grad; c.fillRect(0, 0, VW, VH);
  c.fillStyle = 'rgba(240,180,110,0.9)'; c.beginPath(); c.arc(1140, 92, 34, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,220,170,0.25)'; c.beginPath(); c.arc(1140, 92, 58, 0, 7); c.fill();
  c.fillStyle = '#2c2740';
  c.beginPath(); c.moveTo(0, 300);
  for (let x = 0; x <= VW; x += 80) c.lineTo(x, 268 + Math.sin(x * 0.011) * 42);
  c.lineTo(VW, VH); c.lineTo(0, VH); c.closePath(); c.fill();
  // drifting embers
  for (let i = 0; i < 36; i++) {
    const ex = (hash(i, 7) * VW + G.time * (8 + hash(i, 3) * 14)) % VW;
    const ey = (hash(i, 11) * VH - G.time * 12) % VH;
    c.fillStyle = `rgba(255,${150 + (hash(i, 5) * 70) | 0},70,${0.25 + hash(i, 9) * 0.5})`;
    c.beginPath(); c.arc(ex, ey < 0 ? ey + VH : ey, 1.6, 0, 7); c.fill();
  }
  c.save();
  if (G.shake > 0) c.translate((Math.random() - 0.5) * G.shake * 14, (Math.random() - 0.5) * G.shake * 10);
  for (let s = 0; s <= W + H - 2; s++)
    for (let x = 0; x < W; x++) { const y = s - x; if (y >= 0 && y < H) drawTile(G, x, y); }
  drawHighlights(G);
  drawHazards(G);
  const sorted = [...G.units].filter(u => u.alive).sort((a, b) => (a.px + a.py) - (b.px + b.py));
  for (const u of sorted) drawUnit(G, u);
  drawLinkLines(G);
  drawFx(G);
  drawWeather(G);
  c.restore();
}
// v3 weather fronts are visible on the board, not just in the maths.
function drawWeather(G) {
  if (G.screen !== 'battle' || G.weather.id === 'clear') return;
  if (G.weather.id === 'rain') {
    c.strokeStyle = 'rgba(170,205,230,0.5)'; c.lineWidth = 1.6;
    for (let i = 0; i < 90; i++) {
      const rx = (hash(i, 21) * VW + G.time * 130) % VW;
      const ry = (hash(i, 23) * VH + G.time * 430) % VH;
      c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx - 7, ry + 19); c.stroke();
    }
    c.fillStyle = 'rgba(90,110,140,0.13)'; c.fillRect(0, 0, VW, VH);
  } else { // ember gale: horizontal ember streaks tearing across the ford
    for (let i = 0; i < 70; i++) {
      const gx = (hash(i, 31) * VW + G.time * (260 + hash(i, 33) * 260)) % VW;
      const gy = 90 + hash(i, 37) * 500 + Math.sin(G.time * 3 + i) * 9;
      c.strokeStyle = `rgba(255,${140 + (hash(i, 39) * 80) | 0},60,${0.35 + hash(i, 41) * 0.45})`;
      c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + 34 + hash(i, 43) * 30, gy - 5); c.stroke();
    }
    c.fillStyle = 'rgba(240,140,60,0.07)'; c.fillRect(0, 0, VW, VH);
  }
}
function drawHighlights(G) {
  const u = G.selected;
  if (G.hover && G.screen === 'battle') {
    const [sx, sy] = iso(G.hover.x, G.hover.y);
    diamond(sx, sy - terrain(G, G.hover.x, G.hover.y).height * 10, TW - 4, TH - 2);
    c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 2; c.stroke();
  }
  if (!u || !u.alive || G.phase !== 'player' || G.screen !== 'battle') return;
  if (!u.moved && !G.abilityMode) {
    const range = moveRange(G, u);
    for (const n of range.values()) {
      if (n.x === u.x && n.y === u.y) continue;
      const [sx, sy] = iso(n.x, n.y);
      diamond(sx, sy - terrain(G, n.x, n.y).height * 10, TW - 6, TH - 3);
      c.fillStyle = 'rgba(80,160,255,0.30)'; c.fill();
      c.strokeStyle = 'rgba(140,200,255,0.8)'; c.lineWidth = 1.6; c.stroke();
    }
    if (G.hover && range.has(key(G.hover.x, G.hover.y))) { // path preview
      const path = range.get(key(G.hover.x, G.hover.y)).path;
      c.strokeStyle = '#ffd97a'; c.lineWidth = 3.5; c.setLineDash([7, 5]); c.beginPath();
      path.forEach((p, i) => { const [sx, sy] = iso(p.x, p.y); i ? c.lineTo(sx, sy - 4) : c.moveTo(sx, sy - 4); });
      c.stroke(); c.setLineDash([]);
    }
  }
  // attack / ability target tiles glow red (or green for Mend)
  const healMode = G.abilityMode && u.cls === 'cleric';
  const pool = healMode ? heroes(G) : foes(G);
  for (const t of pool) {
    if (!t.alive || t === u) continue;
    const ok = G.abilityMode
      ? (u.cls === 'mage' ? dist(u, t) <= 3 : u.cls === 'knight' ? dist(u, t) === 1 : dist(u, t) <= 2)
      : inRange(G, u, t);
    if (!ok || u.acted) continue;
    const [sx, sy] = iso(t.x, t.y);
    diamond(sx, sy - terrain(G, t.x, t.y).height * 10, TW - 4, TH - 2);
    c.fillStyle = healMode ? 'rgba(110,230,140,0.32)' : 'rgba(255,70,55,0.34)'; c.fill();
    c.strokeStyle = healMode ? '#8affa8' : '#ff8a7a'; c.lineWidth = 2.2; c.stroke();
    text(healMode ? '✚' : '⚔', sx, sy - 58, 19, healMode ? '#8affa8' : '#ffb0a4', 'center', '700');
  }
}
// v2 hazards: pulsing catapult telegraphs (⚠) and animated wildfire flames.
// v3 adds 🚩 reinforcement gates: where next round's fresh foes will enter.
function drawHazards(G) {
  // v4 🌋 lava cracks: blackened diamond, glowing jagged fissures
  for (const l of G.lavas) {
    const [sx, sy] = iso(l.x, l.y), top = sy - terrain(G, l.x, l.y).height * 10;
    diamond(sx, top, TW - 4, TH - 2);
    c.fillStyle = 'rgba(40,18,14,0.82)'; c.fill();
    c.strokeStyle = '#ff7a3c'; c.lineWidth = 2.5; c.stroke();
    const glow = 0.65 + Math.sin(G.time * 5 + l.x * 2 + l.y) * 0.3;
    c.strokeStyle = `rgba(255,${120 + (glow * 80) | 0},40,${glow})`; c.lineWidth = 3.5; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(sx - 30, top + 4); c.lineTo(sx - 14, top - 3); c.lineTo(sx - 4, top + 6);
    c.lineTo(sx + 10, top - 5); c.lineTo(sx + 28, top + 3);
    c.moveTo(sx - 4, top + 6); c.lineTo(sx + 2, top + 14);
    c.moveTo(sx + 10, top - 5); c.lineTo(sx + 16, top - 13);
    c.stroke();
    text('🌋 LAVA −5', sx, top - 24, 13, '#ff9a5c', 'center', '800');
  }
  // v4 ⚑ war standards: tall capturable banners, colour = current owner
  for (const s of G.standards) {
    const [sx, sy] = iso(s.x, s.y), top = sy - terrain(G, s.x, s.y).height * 10;
    const col = s.owner === 'hero' ? '#3f7fd4' : s.owner === 'foe' ? '#c23b2e' : '#8b93a3';
    const trim = s.owner === 'hero' ? '#ffd97a' : s.owner === 'foe' ? '#ffb37a' : '#d6deee';
    diamond(sx, top, TW - 6, TH - 3);
    c.fillStyle = s.owner === 'hero' ? 'rgba(63,127,212,0.34)' : s.owner === 'foe' ? 'rgba(194,59,46,0.34)' : 'rgba(200,205,220,0.22)';
    c.fill();
    c.strokeStyle = trim; c.lineWidth = 2.5; c.stroke();
    // pole + finial + waving banner cloth
    c.strokeStyle = '#4a3826'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(sx - 14, top + 8); c.lineTo(sx - 14, top - 84); c.stroke();
    c.fillStyle = '#f0c75e'; c.beginPath(); c.arc(sx - 14, top - 88, 5, 0, 7); c.fill();
    const wave = Math.sin(G.time * 4 + s.x) * 4;
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(sx - 14, top - 84);
    c.quadraticCurveTo(sx + 12, top - 88 + wave, sx + 34, top - 78 + wave);
    c.lineTo(sx + 26, top - 62 + wave);
    c.quadraticCurveTo(sx + 8, top - 66 - wave, sx - 14, top - 58);
    c.closePath(); c.fill();
    c.strokeStyle = trim; c.lineWidth = 2; c.stroke();
    text('⚑', sx + 8, top - 72 + wave * 0.5, 19, '#fff7e0', 'center', '800');
    const label = s.owner === 'hero' ? '⚑ YOUR STANDARD +5%' : s.owner === 'foe' ? '⚑ ENEMY +5% HIT' : '⚑ CAPTURE! +5% HIT';
    c.font = '800 12.5px system-ui, sans-serif';
    const w = c.measureText(label).width + 18;
    panel(sx - w / 2, top - 112, w, 22, 'rgba(14,16,26,0.92)', trim);
    text(label, sx, top - 100, 12.5, trim, 'center', '800');
  }
  for (const s of G.spawnMarks) {
    const [sx, sy] = iso(s.x, s.y), top = sy - terrain(G, s.x, s.y).height * 10;
    const pulse = 0.6 + Math.sin(G.time * 5) * 0.3;
    diamond(sx, top, TW - 2, TH - 1);
    c.fillStyle = `rgba(150,70,220,${pulse * 0.5})`; c.fill();
    c.strokeStyle = '#c99aff'; c.lineWidth = 3; c.stroke();
    c.strokeStyle = '#e8ddff'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(sx - 4, top + 10); c.lineTo(sx - 4, top - 30); c.stroke();
    c.fillStyle = '#a03c2e';
    c.beginPath(); c.moveTo(sx - 4, top - 30); c.lineTo(sx + 20, top - 23); c.lineTo(sx - 4, top - 16); c.closePath(); c.fill();
    text('🚩', sx + 8, top - 42, 20, '#e8ddff', 'center', '800');
  }
  const pulse = 0.55 + Math.sin(G.time * 6) * 0.3;
  for (const t of G.telegraphs) {
    const [sx, sy] = iso(t.x, t.y), top = sy - terrain(G, t.x, t.y).height * 10;
    diamond(sx, top, TW - 2, TH - 1);
    c.fillStyle = `rgba(255,45,35,${pulse * 0.55})`; c.fill();
    c.strokeStyle = '#ff5a4a'; c.lineWidth = 3; c.stroke();
    c.strokeStyle = 'rgba(255,230,220,0.9)'; c.lineWidth = 2;
    c.beginPath(); c.arc(sx, top, 13, 0, 7); c.stroke();
    c.beginPath();
    c.moveTo(sx - 19, top); c.lineTo(sx - 7, top); c.moveTo(sx + 7, top); c.lineTo(sx + 19, top);
    c.moveTo(sx, top - 11); c.lineTo(sx, top - 5); c.moveTo(sx, top + 5); c.lineTo(sx, top + 11);
    c.stroke();
    text('⚠', sx, top - 26, 21, '#ff8a7a', 'center', '800');
  }
  for (const f of G.fires) {
    const [sx, sy] = iso(f.x, f.y), top = sy - terrain(G, f.x, f.y).height * 10;
    diamond(sx, top, TW - 8, TH - 4);
    c.fillStyle = 'rgba(240,110,40,0.38)'; c.fill();
    for (let i = 0; i < 5; i++) {
      const fx = sx - 24 + i * 12, fh = 20 + Math.sin(G.time * 9 + f.x * 3 + i * 1.7) * 8 + hash(f.x + i, f.y) * 12;
      c.fillStyle = ['#e5534b', '#f07a2e', '#f0a13c', '#ffd97a'][i % 4];
      c.beginPath();
      c.moveTo(fx - 7, top + 8);
      c.quadraticCurveTo(fx - 3, top + 8 - fh * 0.6, fx + Math.sin(G.time * 7 + i) * 3, top + 8 - fh);
      c.quadraticCurveTo(fx + 4, top + 8 - fh * 0.55, fx + 7, top + 8);
      c.closePath(); c.fill();
    }
    text('🔥', sx + 26, top - 30, 17, '#f0a13c', 'center', '700');
  }
}
// v2 LINK ATTACK preview: gold line attacker→target, cyan line link ally→target.
function drawLinkLines(G) {
  const p = G.preview;
  if (!p || p.kind !== 'attack') return;
  const f = forecast(G, p.attacker, p.target, p.kind);
  if (!f.link) return;
  const [tx, ty] = iso(p.target.x, p.target.y);
  for (const [u, col] of [[p.attacker, '#ffd97a'], [f.link, '#7ec8f7']]) {
    const [ux, uy] = iso(u.x, u.y);
    c.strokeStyle = col; c.lineWidth = 3.5; c.setLineDash([8, 5]);
    c.beginPath(); c.moveTo(ux, uy - 52); c.quadraticCurveTo((ux + tx) / 2, Math.min(uy, ty) - 104, tx, ty - 52); c.stroke();
    c.setLineDash([]);
    c.strokeStyle = col; c.lineWidth = 3;
    c.beginPath(); c.ellipse(ux, uy + 3, 31, 13.5, 0, 0, 7); c.stroke();
  }
  const label = `✦ LINK ATTACK +${f.linkDmg} (${f.link.name})`;
  c.font = '800 23px system-ui, sans-serif';
  const w = c.measureText(label).width + 36;
  panel(tx - 320 - w / 2, ty - 207, w, 44, 'rgba(46,32,10,0.96)', '#ffd97a');
  text(label, tx - 320, ty - 184, 23, '#ffd97a', 'center', '800');
}
function drawFx(G) {
  for (const pr of G.projs) {
    const [x0, y0] = iso(pr.x0, pr.y0), [x1, y1] = iso(pr.x1, pr.y1);
    const t = Math.min(1, pr.t), arc = Math.sin(t * Math.PI) * (pr.kind === 'arrow' ? 52 : 34);
    const x = x0 + (x1 - x0) * t, y = (y0 - 44) + (y1 - 40 - (y0 - 44)) * t - arc;
    if (pr.kind === 'arrow') {
      const ang = Math.atan2((y1 - 40) - (y0 - 44) - Math.cos(t * Math.PI) * 52, x1 - x0);
      c.save(); c.translate(x, y); c.rotate(ang);
      c.strokeStyle = '#e8dcc0'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-13, 0); c.lineTo(9, 0); c.stroke();
      c.fillStyle = '#d8dee8'; c.beginPath(); c.moveTo(9, -3.5); c.lineTo(16, 0); c.lineTo(9, 3.5); c.closePath(); c.fill();
      c.restore();
    } else {
      const col = pr.kind === 'fire' ? '255,150,60' : '190,140,255';
      const glow = c.createRadialGradient(x, y, 1, x, y, 26);
      glow.addColorStop(0, `rgba(255,240,200,0.95)`); glow.addColorStop(0.4, `rgba(${col},0.8)`); glow.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = glow; c.beginPath(); c.arc(x, y, 26, 0, 7); c.fill();
      c.fillStyle = '#fff3d0'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill();
    }
  }
  for (const p of G.parts) {
    const [sx, sy] = iso(p.x, p.y);
    c.globalAlpha = Math.max(0, 1 - p.t / p.life);
    c.fillStyle = p.color; c.beginPath(); c.arc(sx, sy - 26 - p.t * 22, p.r, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  for (const t of G.texts) {
    const [sx, sy] = iso(t.x, t.y);
    c.globalAlpha = Math.max(0, 1 - t.t / 1.25);
    const size = t.big ? 25 : 19;
    c.font = `800 ${size}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 4; c.strokeStyle = 'rgba(10,10,16,0.85)';
    const yy = sy - 92 - t.t * 42;
    c.strokeText(t.text, sx, yy); c.fillStyle = t.color; c.fillText(t.text, sx, yy);
  }
  c.globalAlpha = 1;
}
function drawTopBar(G) {
  panel(10, 8, VW - 20, 56, 'rgba(16,18,28,0.94)');
  const m = mission(G);
  text('EMBERFALL TACTICS', 26, 27, 19, '#f0c75e', 'left', '800', 'Georgia, serif');
  text(m.name.replace(/^Mission \w+ — /, ''), 26, 50, 14.5, '#aeb8cc', 'left', '600');
  // objective + progress center-left
  const objTxt = '★ ' + m.objective + (m.kind !== 'boss' ? `  (${G.progress}/${m.need})` : '');
  text(objTxt, 300, 36, 16.5, '#ffe9a8', 'left', '700');
  // initiative / turn-order strip
  const order = [...G.units].filter(u => u.alive).sort((a, b) => b.spd - a.spd);
  const sx0 = 690;
  text('ORDER', sx0 - 18, 36, 11, '#8b93a3', 'right', '700');
  order.slice(0, 12).forEach((u, i) => {
    const x = sx0 + i * 28, active = (G.phase === 'player') === (u.side === 'hero');
    portrait(u, x, 36, active ? 14 : 12);
    if (G.selected === u) { c.strokeStyle = '#ffd97a'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, 36, 18, 0, 7); c.stroke(); }
    if (u.side === 'hero' && u.moved && u.acted) text('✓', x, 36, 15, '#a8e6a1', 'center', '800');
  });
  text('ROUND ' + G.round, VW - 184, 36, 16, '#eef1f5', 'right', '800');
  button(G, 'help', VW - 172, 16, 40, 40, '?', { size: 20 });
  button(G, 'mute', VW - 124, 16, 46, 40, isMuted() ? '✕♪' : '♪', { size: 18 });
  button(G, 'menuBtn', VW - 70, 16, 52, 40, 'Menu', { size: 14 });
}

function unitCard(G, u, x, y, w) {
  panel(x, y, w, 108);
  portrait(u, x + 40, y + 42, 30);
  text(`${u.name}`, x + 82, y + 24, 20, '#fff7e0', 'left', '800');
  text(`${u.side === 'hero' ? CLASSES[u.cls].name + ' · Lv' + u.level : u.title}${u.elite ? ' · 👑 ELITE' : ''}${u.phase3 ? ' · 🌋 PHASE 3' : ''}`, x + 82, y + 47, 14, '#aeb8cc', 'left', '600');
  // hp bar
  c.fillStyle = 'rgba(255,255,255,0.14)'; rr(x + 82, y + 60, w - 102, 13, 5); c.fill();
  const frac = Math.max(0, u.hp / u.maxhp);
  c.fillStyle = frac > 0.5 ? '#6fce62' : frac > 0.25 ? '#f0c75e' : '#e5534b';
  if (frac > 0) { rr(x + 82, y + 60, (w - 102) * frac, 13, 5); c.fill(); }
  text(`HP ${u.hp}/${u.maxhp}${u.shield ? '  🛡' + u.shield : ''}`, x + 82 + (w - 102) / 2, y + 67, 13.5, '#10131c', 'center', '800');
  const ms = moraleState(u);
  text(`ATK ${u.atk}  DEF ${u.def}  MOVE ${u.move}  RNG ${u.rng[0]}–${u.rng[1]}`, x + 20, y + 93, 15, '#d6deee', 'left', '700');
  text(`💜 ${u.morale} ${ms.toUpperCase()}`, x + 268, y + 93, 14.5,
    ms === 'inspired' ? '#ffd97a' : ms === 'routing' ? '#ff8a7a' : ms === 'shaken' ? '#ffb37a' : '#c9b8f0', 'left', '800');
  if (u.side === 'hero') {
    const cls = CLASSES[u.cls];
    text(`✦ ${cls.ability}${u.cd > 0 ? ' (CD ' + u.cd + ')' : ''}`, x + w - 18, y + 24, 15, u.cd > 0 ? '#8b93a3' : '#ffd97a', 'right', '700');
    text(cls.abilityDesc, x + w - 18, y + 47, 12.5, '#8b93a3', 'right', '500');
  }
}
function drawBottom(G) {
  const y = VH - 122;
  const sel = G.selected, hoverUnit = G.hover ? G.units.find(u => u.alive && u.x === G.hover.x && u.y === G.hover.y) : null;
  const shown = G.preview ? G.preview.target : (sel || hoverUnit);
  if (shown) unitCard(G, shown, 10, y, 452);
  else {
    panel(10, y, 452, 108);
    text(G.phase === 'enemy' ? 'Enemy phase…' : 'Select a hero (click, Tab, or 1–5)', 32, y + 40, 18, '#d6deee', 'left', '700');
    text('Blue tiles = move · Red tiles = attack · E = end turn', 32, y + 70, 15, '#8b93a3', 'left', '500');
  }
  // battle log
  panel(472, y, 430, 108, 'rgba(14,16,24,0.92)');
  text('BATTLE LOG', 490, y + 18, 12, '#8b93a3', 'left', '700');
  G.log.slice(-4).forEach((l, i) => text(l.msg, 490, y + 42 + i * 18, 14.5, l.color, 'left', '500'));
  // action buttons
  const bx = 914;
  if (G.preview) {
    const p = G.preview;
    button(G, 'confirm', bx, y + 4, 168, 50, p.kind === 'heal' ? '✚ Confirm Mend' : '⚔ Confirm Attack', { color: '#a03c2e', size: 16 });
    button(G, 'cancel', bx + 178, y + 4, 168, 50, 'Cancel (Esc)', { size: 16 });
  } else {
    const canAbility = sel && sel.side === 'hero' && !sel.acted && sel.cd === 0 && G.phase === 'player' && !G.busy;
    button(G, 'ability', bx, y + 4, 168, 50, sel ? '✦ ' + CLASSES[sel.cls].ability : '✦ Ability',
      { disabled: !canAbility, color: G.abilityMode ? '#a03c2e' : '#54486a', size: 15.5 });
    button(G, 'undo', bx + 178, y + 4, 80, 50, '↩ Undo', { disabled: !(sel && sel.prevPos && !sel.acted && !G.busy), size: 15 });
    button(G, 'wait', bx + 266, y + 4, 80, 50, 'Wait', { disabled: !(sel && G.phase === 'player' && !G.busy), size: 15 });
  }
  button(G, 'endTurn', bx, y + 62, 346, 44, G.phase === 'player' ? 'END TURN  (E)  →' : 'ENEMY PHASE…',
    { disabled: G.phase !== 'player' || G.busy, color: '#2e6b4f', size: 19 });
  if (G.abilityMode && sel) text('Choose a target for ' + CLASSES[sel.cls].ability + '…', bx + 173, y - 14, 16, '#ffd97a', 'center', '700');
}
function drawPreview(G) {
  const p = G.preview; if (!p) return;
  const u = p.attacker, t = p.target;
  const [tx, ty] = iso(t.x, t.y);
  const w = 300, h = p.kind === 'heal' ? 122 : 274;
  let x = Math.min(VW - w - 14, Math.max(14, tx + 52)), y = Math.max(76, Math.min(VH - 140 - h, ty - h - 30));
  panel(x, y, w, h, 'rgba(24,18,22,0.96)', '#a03c2e');
  if (p.kind === 'heal') {
    text('✚ Mend — ' + t.name, x + 16, y + 26, 18, '#a8e6a1', 'left', '800');
    text(`Heal 12 HP · Shield 6 · 💜 rally +28 morale`, x + 16, y + 56, 15.5, '#eef1f5', 'left', '600');
    text(`Target HP ${t.hp}/${t.maxhp} · Morale ${t.morale} ${moraleState(t).toUpperCase()}`, x + 16, y + 86, 15, '#aeb8cc', 'left', '600');
    return;
  }
  const f = forecast(G, u, t, p.kind);
  const kindName = p.kind === 'fireball' ? '🔥 Fireball' : p.kind === 'bash' ? '🛡 Shield Bash' : '⚔ Attack';
  text(`${kindName}: ${u.name} → ${t.boss ? 'GORVATH' : t.name}`, x + 16, y + 24, 16.5, '#ffd2c9', 'left', '800');
  text(`Hit chance`, x + 16, y + 54, 15, '#aeb8cc', 'left', '600');
  text(f.hit + '%', x + w - 16, y + 54, 27, f.hit >= 75 ? '#a8e6a1' : f.hit >= 55 ? '#f0c75e' : '#ff8a7a', 'right', '800');
  text(`Damage`, x + 16, y + 84, 15, '#aeb8cc', 'left', '600');
  text(`${f.dmgLo}–${f.dmgHi}${f.critCh > 10 ? '  (crit ' + f.critCh + '%!)' : ''}`, x + w - 16, y + 84, 19, '#fff7e0', 'right', '800');
  if (f.link) {
    rr(x + 10, y + 98, w - 20, 56, 8);
    c.fillStyle = 'rgba(240,199,94,0.16)'; c.fill();
    c.strokeStyle = '#ffd97a'; c.lineWidth = 1.8; c.stroke();
    text(`✦ LINK: ${f.link.name} joins!`, x + 18, y + 115, 16.5, '#ffd97a', 'left', '800');
    text('+' + f.linkDmg, x + w - 18, y + 115, 20, '#ffd97a', 'right', '800');
    text('TOTAL DAMAGE', x + 18, y + 139, 15.5, '#fff7e0', 'left', '800');
    text(`${f.totalLo}–${f.totalHi}`, x + w - 18, y + 139, 31, '#ffd97a', 'right', '800');
  } else if (p.kind === 'attack') {
    text('✦ No link — park an ally beside the target!', x + 16, y + 112, 13.5, '#8b93a3', 'left', '600');
  }
  const notes = [];
  if (f.chainHit || f.chainDmg) notes.push(`⛓ CHAIN x${f.chainCount}→x${f.chainCount + 1}: +${f.chainHit}% hit, +${f.chainDmg} dmg!`);
  if (f.held) notes.push(`⚑ ${f.held} standard${f.held > 1 ? 's' : ''} held: +${f.stdHit}% hit${f.stdDmg ? ', +1 dmg' : ''}`);
  if (t.elite) notes.push('👑 ELITE target: +8 HP, +2 ATK, +1 DEF');
  if (t.phase3) notes.push('🌋 PHASE 3: lava cracks, elite guard, +2 ATK/SPD');
  if (lavaAt(G, t.x, t.y)) notes.push('Target in 🌋 lava crack (−5/phase)');
  if (f.willRout) notes.push('🏃 This strike should ROUT the target!');
  else if (f.willShake) notes.push('💔 This strike should SHAKE the target!');
  if (f.morale === 'inspired') notes.push('⭐ Attacker INSPIRED +10% hit, +1 dmg');
  if (f.morale === 'shaken') notes.push('💔 Attacker SHAKEN −15% hit, −1 dmg');
  if (f.weatherHit) notes.push(`${G.weather.icon} ${G.weather.name} ${f.weatherHit > 0 ? '+' : ''}${f.weatherHit}% hit`);
  if (f.flank) notes.push('Flanking +15% hit, +2 dmg');
  if (f.cover) notes.push(`Cover −${f.cover}% hit`);
  if (f.heightAdv > 0) notes.push('High ground +10% hit, +1 dmg');
  if (f.heightAdv < 0) notes.push('Attacking uphill −10% hit');
  if (fireAt(G, t.x, t.y)) notes.push(`Target in 🔥 wildfire (−${G.weather.fireDmg}/round)`);
  if (G.telegraphs.some(z => z.x === t.x && z.y === t.y)) notes.push('Target in ⚠ catapult zone (−6!)');
  if (p.kind === 'fireball') notes.push(G.weather.id === 'rain' ? 'Splashes · Burning · rain stops wildfire' : 'Splashes neighbours · Burning · ignites wildfire');
  if (p.kind === 'bash') notes.push('Stuns: target skips its turn');
  if (!notes.length) notes.push('Clean shot — no modifiers');
  notes.slice(0, 4).forEach((n, i) => text('• ' + n, x + 16, y + 170 + i * 19, 13, i === 0 && f.chainHit ? '#ffd97a' : '#ffe9a8', 'left', '700'));
  const lethal = f.totalHi >= t.hp;
  text(`Target HP ${t.hp}/${t.maxhp} · 💜 ${t.morale}${lethal ? '  — LETHAL!' : ''}`, x + 16, y + h - 14, 15, lethal ? '#ff8a7a' : '#aeb8cc', 'left', '800');
}
function drawBanner(G) {
  if (!G.banner) return;
  const b = G.banner, k = Math.min(1, b.t / 0.25, Math.max(0, (b.dur - b.t) / 0.35));
  c.save(); c.globalAlpha = k;
  const grad = c.createLinearGradient(0, 148, 0, 268);
  grad.addColorStop(0, 'rgba(10,10,18,0)'); grad.addColorStop(0.5, 'rgba(10,10,18,0.7)'); grad.addColorStop(1, 'rgba(10,10,18,0)');
  c.fillStyle = grad; c.fillRect(0, 148, VW, 120);
  text(b.text, VW / 2, 196, 44, b.color, 'center', '800', 'Georgia, serif');
  if (b.sub) text(b.sub, VW / 2, 232, 18, '#eef1f5', 'center', '600');
  c.restore();
}

function drawMenu(G, hasSave) {
  c.fillStyle = 'rgba(12,12,22,0.55)'; c.fillRect(0, 0, VW, VH);
  text('EMBERFALL', VW / 2, 128, 84, '#f0c75e', 'center', '800', 'Georgia, serif');
  text('T A C T I C S', VW / 2, 188, 40, '#ffe9a8', 'center', '700', 'Georgia, serif');
  text('Hold the Ashen Ford — a turn-based tactics campaign in three missions', VW / 2, 232, 19, '#d6deee', 'center', '600');
  const bx = VW / 2 - 170;
  let y = 282;
  if (hasSave) { button(G, 'continue', bx, y, 340, 56, '▶  Continue Campaign', { color: '#2e6b4f', size: 20 }); y += 70; }
  button(G, 'new', bx, y, 340, 56, '⚔  New Campaign', { color: '#a03c2e', size: 20 }); y += 70;
  button(G, 'howto', bx, y, 340, 50, '?  How to Play', { size: 18 }); y += 64;
  button(G, 'permadeath', bx, y, 340, 50, (G.permadeath ? '☠' : '○') + '  Permadeath: ' + (G.permadeath ? 'ON' : 'OFF'),
    { color: G.permadeath ? '#7a2e2e' : undefined, size: 18 });
  text('Five heroes · ⛓ chain momentum · ⚑ war standards · ✦ link attacks · 💔 morale & rout', VW / 2, y + 88, 16, '#aeb8cc', 'center', '600');
  text('Mouse + keyboard · works fully offline', VW / 2, y + 114, 14.5, '#8b93a3', 'center', '500');
}
function squadRow(G, x, y, w) {
  const list = G.units.length ? heroes(G) : [];
  list.forEach((u, i) => {
    const cx = x + i * (w / Math.max(1, list.length));
    portrait(u, cx + 34, y + 30, 27);
    text(u.name, cx + 70, y + 16, 16, '#fff7e0', 'left', '700');
    text(`${CLASSES[u.cls].name} Lv${u.level}`, cx + 70, y + 38, 13, '#aeb8cc', 'left', '600');
    text(`HP ${u.hp}/${u.maxhp}`, cx + 70, y + 58, 13, u.alive ? '#a8e6a1' : '#ff8a7a', 'left', '700');
  });
}
function drawBriefing(G) {
  c.fillStyle = 'rgba(12,12,22,0.87)'; c.fillRect(0, 0, VW, VH);
  text('THE ASHEN CAMPAIGN', VW / 2, 62, 34, '#f0c75e', 'center', '800', 'Georgia, serif');
  // campaign map: winding path with 3 mission nodes
  const nodes = [[300, 190], [640, 140], [980, 190]];
  c.strokeStyle = 'rgba(216,180,90,0.55)'; c.lineWidth = 4; c.setLineDash([10, 8]); c.beginPath();
  c.moveTo(nodes[0][0], nodes[0][1]);
  c.quadraticCurveTo(470, 105, nodes[1][0], nodes[1][1]);
  c.quadraticCurveTo(810, 105, nodes[2][0], nodes[2][1]);
  c.stroke(); c.setLineDash([]);
  MISSIONS.forEach((m, i) => {
    const [nx, ny] = nodes[i], state = i < G.missionIdx ? 'done' : i === G.missionIdx ? 'now' : 'locked';
    c.beginPath(); c.arc(nx, ny, state === 'now' ? 40 : 32, 0, 7);
    c.fillStyle = state === 'done' ? '#2e6b4f' : state === 'now' ? '#a03c2e' : '#34364a'; c.fill();
    c.strokeStyle = state === 'now' ? '#ffd97a' : '#8b93a3'; c.lineWidth = state === 'now' ? 4 : 2; c.stroke();
    text(state === 'done' ? '✓' : ['I', 'II', 'III'][i], nx, ny + 1, 26, '#fff7e0', 'center', '800', 'Georgia, serif');
    text(m.name.replace(/^Mission \w+ — /, ''), nx, ny + 62, 16.5, state === 'locked' ? '#8b93a3' : '#ffe9a8', 'center', '700');
  });
  const m = mission(G);
  panel(190, 292, 900, 218, 'rgba(18,20,30,0.96)', '#d8b45a');
  text(m.name, 230, 330, 27, '#fff7e0', 'left', '800', 'Georgia, serif');
  wrap(m.brief, 230, 368, 820, 17.5, '#d6deee', 25);
  text('★ Objective: ' + m.objective, 230, 452, 18, '#ffd97a', 'left', '700');
  text(G.permadeath ? '☠ Permadeath ON — fallen heroes are gone for good.' : 'Fallen heroes return next mission at half HP.',
    230, 482, 15, G.permadeath ? '#ff9a8a' : '#8b93a3', 'left', '600');
  if (G.units.length) { panel(190, 524, 900, 84, 'rgba(18,20,30,0.9)'); squadRow(G, 214, 534, 860); }
  button(G, 'startMission', VW / 2 - 170, 626, 340, 58, '⚔  Begin Mission', { color: '#a03c2e', size: 21 });
}
function drawPerk(G) {
  c.fillStyle = 'rgba(12,12,22,0.78)'; c.fillRect(0, 0, VW, VH);
  text('MISSION COMPLETE!', VW / 2, 92, 46, '#f0c75e', 'center', '800', 'Georgia, serif');
  text('The squad rests, levels up, and chooses one blessing for the road ahead:', VW / 2, 142, 19, '#d6deee', 'center', '600');
  G.perkChoices.forEach((p, i) => {
    const x = 190 + i * 310, y = 196, w = 280, h = 216;
    const hov = G.hoverBtn === 'perk' + i;
    panel(x, y, w, h, hov ? 'rgba(52,40,30,0.98)' : 'rgba(22,24,38,0.97)', hov ? '#ffd97a' : '#d8b45a');
    text('✦', x + w / 2, y + 48, 40, '#f0c75e', 'center', '700');
    text(p.name, x + w / 2, y + 98, 24, '#fff7e0', 'center', '800', 'Georgia, serif');
    wrap(p.desc, x + w / 2, y + 138, w - 44, 16.5, '#d6deee', 23, 'center');
    G.buttons.push({ id: 'perk' + i, x, y, w, h });
  });
  panel(190, 448, 900, 92, 'rgba(18,20,30,0.92)');
  text('SQUAD', 222, 472, 13, '#8b93a3', 'left', '700');
  squadRow(G, 214, 478, 860);
  text('Click a blessing to march to the next mission →', VW / 2, 592, 17, '#aeb8cc', 'center', '600');
}
function drawEnd(G, won) {
  c.fillStyle = won ? 'rgba(20,18,10,0.72)' : 'rgba(22,10,12,0.78)'; c.fillRect(0, 0, VW, VH);
  text(won ? '★ VICTORY ★' : 'THE FORD HAS FALLEN', VW / 2, 110, 58, won ? '#f0c75e' : '#ff8a7a', 'center', '800', 'Georgia, serif');
  text(won ? 'Gorvath is broken, the lantern still burns, and the mill villages are safe.'
    : 'The Ashen Court takes the crossing… this time. Regroup and try again.',
    VW / 2, 162, 19, '#d6deee', 'center', '600');
  const s = G.stats, alive = heroes(G).filter(h => h.alive).length;
  panel(340, 200, 600, 268, 'rgba(18,20,30,0.96)', '#d8b45a');
  const rows = [
    ['Rounds fought', s.rounds], ['Enemies slain', s.kills], ['Enemies routed 🏃', s.routed || 0],
    ['✦ Link attacks', G.comboCount], ['⛓ Best chain', 'x' + (s.chainBest || 0)],
    ['⚑ Standards captured', s.standardsTaken || 0], ['Damage dealt', s.damage],
    ['HP healed', s.healed], ['Heroes standing', alive + ' / ' + heroes(G).length],
  ];
  rows.forEach(([k, v], i) => {
    text(k, 400, 230 + i * 27, 17, '#aeb8cc', 'left', '600');
    text(String(v), 880, 230 + i * 27, 19, '#fff7e0', 'right', '800');
  });
  panel(190, 478, 900, 92, 'rgba(18,20,30,0.92)');
  squadRow(G, 214, 488, 860);
  button(G, 'again', VW / 2 - 330, 600, 310, 56, '⚔  New Campaign', { color: '#a03c2e', size: 19 });
  button(G, 'toMenu', VW / 2 + 20, 600, 310, 56, 'Main Menu', { size: 19 });
}
function drawHelp(G) {
  c.fillStyle = 'rgba(8,8,14,0.82)'; c.fillRect(0, 0, VW, VH);
  panel(240, 56, 800, 608, 'rgba(18,20,30,0.98)', '#d8b45a');
  text('HOW TO PLAY', VW / 2, 100, 34, '#f0c75e', 'center', '800', 'Georgia, serif');
  const lines = [
    ['Goal', 'Complete 3 missions: seize the ford, defend the shrine, slay Gorvath.'],
    ['Your turn', 'Click a hero → blue tiles move (path preview), red tiles attack.'],
    ['', 'Click an enemy for the forecast (hit %, damage, modifiers), then Confirm.'],
    ['', 'Each hero moves once and acts once, any order. ↩ Undo takes back a move.'],
    ['Terrain', '🌲 Forest −20% to be hit · ▲ high ground +1 range, +10% hit · ★ objective.'],
    ['✦ Link', 'Flank (ally beside target): +15% hit, +2 dmg, and that ally LINK-'],
    ['', 'ATTACKS for bonus damage. Rogue flanks crit for +6.'],
    ['⛓ Chain', 'Consecutive hero hits stack CHAIN: next strike +5% hit & +1 dmg'],
    ['', 'per link (cap +15%/+4). A miss breaks it; the carrier is marked'],
    ['', 'and the Court hunts them — one wound snaps the chain!'],
    ['⚑ Standards', 'End a move on a WAR STANDARD to capture it: +5% hit per banner'],
    ['', 'for your whole side, both = +1 dmg, +5 morale/round each.'],
    ['', 'Enemies recapture them the same way. 👑 Elites: +8 HP, +2 ATK.'],
    ['💜 Morale', 'Wounds/crits/flanks break nerve: ⭐INSPIRED +10% hit · 💔SHAKEN'],
    ['', '−15% hit · 🏃ROUTING cannot attack — foes flee off the east edge!'],
    ['', 'Kills, Mend and holding the objective rally morale. Break them!'],
    ['🌪 Weather', 'Fronts change every 2 rounds: ☀ +5% hit · 🌧 rain douses fire,'],
    ['', 'ranged −15% · 🌪 gale ranged −10%, wildfire burns hotter & spreads.'],
    ['🚩 Waves', 'Reinforcements enter at purple 🚩 gates, telegraphed a round ahead.'],
    ['⚠ Siege', 'Catapult telegraphs red ⚠ tiles: −6 to anyone still there at end'],
    ['', 'of your turn. Shells & fireballs ignite 🔥 wildfire. Boss enrages <50%,'],
    ['', 'and 🌋 PHASE 3 <25%: lava cracks (−5/phase) + elite guard summon!'],
    ['Keys', 'Tab cycle · 1–5 select · Q ability · E end turn · Esc · H help · P pause'],
    ['Campaign', 'XP, levels, perk draft between missions, optional permadeath.'],
  ];
  lines.forEach(([k, v], i) => {
    if (k) text(k, 292, 136 + i * 19.5, 14.5, '#ffd97a', 'left', '800');
    text(v, 420, 136 + i * 19.5, 14, '#e6ecf6', 'left', '500');
  });
  button(G, 'closeHelp', VW / 2 - 110, 592, 220, 48, 'Close (H)', { color: '#2e6b4f', size: 17 });
}
export function draw(G, ctx, hasSave) {
  c = ctx; G.buttons = [];
  drawBoard(G);
  if (G.screen === 'battle' || G.screen === 'perk' || G.screen === 'victory' || G.screen === 'gameover') {
    if (G.screen === 'battle') {
      drawTopBar(G);
      { // v3 status chips: weather front + hazards + incoming reinforcements
        const parts = [`${G.weather.icon} ${G.weather.name.toUpperCase()}`];
        parts.push(`⚑ STANDARDS ${standardsHeld(G, 'hero')}–${standardsHeld(G, 'foe')}`);
        if (G.chain.count < 1) { // chain HUD takes the space when momentum is live
          if (G.telegraphs.length) parts.push('⚠ CATAPULT −6');
          if (G.fires.length) parts.push(`🔥 WILDFIRE −${G.weather.fireDmg}`);
          if (G.lavas.length) parts.push('🌋 LAVA −5');
          const routing = G.units.filter(u => u.alive && moraleState(u) === 'routing').length;
          if (routing) parts.push(`🏃 ${routing} ROUTING`);
        }
        const label = parts.join('   ·   ');
        c.font = '700 15px system-ui, sans-serif';
        const w = c.measureText(label).width + 36;
        panel(10, 72, w, 36, 'rgba(30,26,44,0.94)', '#9ad1d4');
        text(label, 28, 91, 15, '#e6ecf6', 'left', '700');
        if (G.spawnMarks.length) {
          const label2 = '🚩 REINFORCEMENTS NEXT ROUND — purple gates!';
          const w2 = c.measureText(label2).width + 36;
          panel(10, 112, w2, 36, 'rgba(44,24,60,0.94)', '#c99aff');
          text(label2, 28, 131, 15, '#e8ddff', 'left', '700');
        }
        // v4 ⛓ CHAIN MOMENTUM counter: the biggest number on the HUD
        if (G.chain.count >= 1) {
          const carrier = G.units.find(u => u.id === G.chain.carrierId);
          const b = chainBonus(G);
          const cx = 448, cw = 300;
          panel(cx, 72, cw, 58, 'rgba(46,32,10,0.96)', '#ffd97a');
          text(`⛓ CHAIN x${G.chain.count}`, cx + 16, 93, 23, '#ffd97a', 'left', '800');
          text(`+${b.hit}% · +${b.dmg} dmg`, cx + cw - 14, 93, 16, '#fff7e0', 'right', '800');
          text(carrier ? `carrier ${carrier.name} — miss/wound breaks it` : 'a miss breaks it',
            cx + 16, 117, 13.5, '#ffe9a8', 'left', '600');
        }
      }
      drawBottom(G); drawPreview(G);
    }
  }
  if (G.screen === 'menu') drawMenu(G, hasSave);
  else if (G.screen === 'briefing') drawBriefing(G);
  else if (G.screen === 'perk') drawPerk(G);
  else if (G.screen === 'victory') drawEnd(G, true);
  else if (G.screen === 'gameover') drawEnd(G, false);
  if (G.screen === 'battle') drawBanner(G);
  if (G.paused && G.screen === 'battle') {
    c.fillStyle = 'rgba(8,8,14,0.7)'; c.fillRect(0, 0, VW, VH);
    text('PAUSED', VW / 2, 320, 54, '#f0c75e', 'center', '800', 'Georgia, serif');
    button(G, 'resume', VW / 2 - 140, 380, 280, 54, '▶ Resume (P)', { color: '#2e6b4f', size: 19 });
    button(G, 'quitMenu', VW / 2 - 140, 448, 280, 54, 'Quit to Menu', { size: 19 });
  }
  if (G.help) drawHelp(G);
}
