// Mouse + keyboard input: buttons first, then board clicks, then hotkeys.
import { pickTile } from './render.js';
import {
  select, doMove, playerAttack, playerHeal, playerOverwatch, undoMove, endPlayerTurn,
  newCampaign, startMission, applyPerk, loadData, saveData, moveRange, inRange,
  heroes, unitAt, log, ready, moraleState,
} from './world.js';
import { CLASSES } from './config.js';
import { dist, key } from './random.js';
import { sfx, setMuted, isMuted } from './audio.js';

const SAVE_KEY = 'emberfall-tactics.save';
export function readSave() {
  try { const raw = localStorage.getItem(SAVE_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
function writeSave(G) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(saveData(G))); } catch { /* private mode */ } }
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } }

// Stage the squad on the board (for briefing/menu backdrops) without starting play.
function stageBackdrop(G) {
  startMission(G, G.missionIdx);
  G.banner = null; G.selected = null; G.log = [];
}
function toBriefing(G) { stageBackdrop(G); G.screen = 'briefing'; writeSave(G); }

export function attachInput(canvas, G, view) {
  function toLogical(e) {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left - view.x) / view.scale, (e.clientY - r.top - view.y) / view.scale];
  }
  function nextHero(from) {
    const list = heroes(G).filter(h => h.alive && ready(h) && h !== from);
    G.selected = list[0] || (from && ready(from) ? from : null);
  }
  function useAbility() {
    const u = G.selected;
    if (!u || u.side !== 'hero' || u.acted || u.cd > 0 || G.phase !== 'player' || G.busy) return;
    if (moraleState(u) === 'routing') { log(G, `🏃 ${u.name} is ROUTING — move to regroup, or rally with Odile's Mend!`, '#ff9a8a'); sfx.click(); return; }
    if (u.cls === 'archer') { playerOverwatch(G, u); return; }
    if (u.cls === 'rogue') { log(G, 'Backstab is passive: flank an enemy for huge crits.', '#9ad1d4'); sfx.click(); return; }
    G.abilityMode = !G.abilityMode; G.preview = null; sfx.click();
    if (G.abilityMode) log(G, `Choose a target for ${CLASSES[u.cls].ability}.`, '#ffd97a');
  }
  function confirmPreview() {
    const p = G.preview; if (!p) return;
    if (p.kind === 'heal') playerHeal(G, p.attacker, p.target);
    else playerAttack(G, p.attacker, p.target, p.kind);
  }
  function handleButton(id) {
    sfx.click();
    if (id === 'new' || id === 'again') { clearSave(); newCampaign(G); toBriefing(G); }
    else if (id === 'continue') { const d = readSave(); if (d) { loadData(G, d); toBriefing(G); } }
    else if (id === 'howto' || id === 'help') G.help = true;
    else if (id === 'closeHelp') G.help = false;
    else if (id === 'permadeath') { G.permadeath = !G.permadeath; }
    else if (id === 'startMission') { startMission(G, G.missionIdx); }
    else if (id.startsWith('perk')) { applyPerk(G, G.perkChoices[Number(id.slice(4))]); toBriefing(G); }
    else if (id === 'toMenu' || id === 'menuBtn' || id === 'quitMenu') {
      G.paused = false; G.help = false; newCampaign(G); stageBackdrop(G); G.screen = 'menu';
    }
    else if (id === 'mute') setMuted(!isMuted());
    else if (id === 'endTurn') endPlayerTurn(G);
    else if (id === 'ability') useAbility();
    else if (id === 'undo') { if (G.selected) undoMove(G, G.selected); }
    else if (id === 'wait') { const u = G.selected; if (u) { u.moved = true; u.acted = true; log(G, `${u.name} waits.`); nextHero(u); } }
    else if (id === 'confirm') confirmPreview();
    else if (id === 'cancel') { G.preview = null; G.abilityMode = false; }
    else if (id === 'resume') G.paused = false;
    if (G.screen === 'victory' || G.screen === 'gameover') clearSave();
  }
  function boardClick(tile) {
    if (G.screen !== 'battle' || G.phase !== 'player' || G.busy || G.paused || G.help || !tile) return;
    const clicked = unitAt(G, tile.x, tile.y);
    const u = G.selected;
    if (G.preview) {
      if (clicked === G.preview.target) confirmPreview();
      else { G.preview = null; G.abilityMode = false; }
      return;
    }
    if (u && u.side === 'hero' && clicked && clicked !== u) {
      if (G.abilityMode && !u.acted) {
        if (u.cls === 'mage' && clicked.side === 'foe' && dist(u, clicked) <= 3)
          { G.preview = { attacker: u, target: clicked, kind: 'fireball' }; return; }
        if (u.cls === 'knight' && clicked.side === 'foe' && dist(u, clicked) === 1)
          { G.preview = { attacker: u, target: clicked, kind: 'bash' }; return; }
        if (u.cls === 'cleric' && clicked.side === 'hero' && dist(u, clicked) <= 2)
          { G.preview = { attacker: u, target: clicked, kind: 'heal' }; return; }
        log(G, 'Invalid target for ' + CLASSES[u.cls].ability + '.', '#ff9a8a'); return;
      }
      if (clicked.side === 'foe' && !u.acted && moraleState(u) === 'routing') {
        log(G, `🏃 ${u.name} is ROUTING and cannot attack — move to regroup!`, '#ff9a8a'); return;
      }
      if (clicked.side === 'foe' && !u.acted && inRange(G, u, clicked)) {
        G.preview = { attacker: u, target: clicked, kind: 'attack' }; sfx.click(); return;
      }
      if (clicked.side === 'hero') { select(G, clicked); return; }
      log(G, `${clicked.name}: HP ${clicked.hp}/${clicked.maxhp} — move into range to attack.`);
      return;
    }
    if (clicked && clicked.side === 'hero') { select(G, clicked); return; }
    if (u && u.side === 'hero' && !u.moved && !G.abilityMode) {
      const range = moveRange(G, u), node = range.get(key(tile.x, tile.y));
      if (node && (tile.x !== u.x || tile.y !== u.y)) {
        doMove(G, u, node, () => { if (u.acted) nextHero(u); });
        return;
      }
    }
    if (clicked) log(G, `${clicked.name}: HP ${clicked.hp}/${clicked.maxhp}, ATK ${clicked.atk}, DEF ${clicked.def}.`);
  }
  canvas.addEventListener('pointermove', (e) => {
    const [mx, my] = toLogical(e);
    const btn = [...G.buttons].reverse().find(b => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
    G.hoverBtn = btn ? btn.id : null;
    canvas.style.cursor = btn ? 'pointer' : 'default';
    G.hover = G.screen === 'battle' ? pickTile(mx, my) : null;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const [mx, my] = toLogical(e);
    const btn = [...G.buttons].reverse().find(b => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
    if (btn) { handleButton(btn.id); return; }
    boardClick(pickTile(mx, my));
  });
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (code === 'Tab') {
      e.preventDefault();
      if (G.screen !== 'battle' || G.phase !== 'player') return;
      const list = heroes(G).filter(h => h.alive && ready(h));
      if (!list.length) return;
      const i = list.indexOf(G.selected);
      select(G, list[(i + 1) % list.length]);
    } else if (code.startsWith('Digit')) {
      const n = Number(code.slice(5)) - 1, list = heroes(G).filter(h => h.alive);
      if (G.screen === 'battle' && list[n]) select(G, list[n]);
    } else if (code === 'KeyE') endPlayerTurn(G);
    else if (code === 'KeyH') G.help = !G.help;
    else if (code === 'KeyM') setMuted(!isMuted());
    else if (code === 'KeyP') { if (G.screen === 'battle') G.paused = !G.paused; }
    else if (code === 'KeyQ') useAbility();
    else if (code === 'KeyU') { if (G.selected) undoMove(G, G.selected); }
    else if (code === 'Escape') {
      if (G.help) G.help = false;
      else if (G.preview || G.abilityMode) { G.preview = null; G.abilityMode = false; }
      else if (G.screen === 'battle') G.paused = !G.paused;
    } else if (code === 'Space' || code === 'Enter') {
      e.preventDefault();
      if (G.preview) confirmPreview();
      else if (G.screen === 'menu') handleButton(readSave() ? 'continue' : 'new');
      else if (G.screen === 'briefing') handleButton('startMission');
    }
  });
  return { stageBackdrop, toBriefing };
}
