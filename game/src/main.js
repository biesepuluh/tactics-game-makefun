// Emberfall Tactics — boot, letterboxed canvas, main loop, screenshot mode.
// ?shot=battle|campaign|enemy|victory&seed=1 stages a scene for screenshots.
import { createGame, newCampaign, update } from './world.js';
import { draw, VW, VH } from './render.js';
import { attachInput, readSave } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '', 10);
const G = createGame(Number.isInteger(seed) ? seed : (Math.random() * 4294967296) | 0);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { scale: 1, x: 0, y: 0 };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  view.dpr = dpr; // view.* stay in CSS pixels so pointer maths matches client coords
  view.scale = Math.min(innerWidth / VW, innerHeight / VH);
  view.x = (innerWidth - VW * view.scale) / 2;
  view.y = (innerHeight - VH * view.scale) / 2;
}
addEventListener('resize', resize);
resize();

function paint() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#14121e'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale * view.dpr, 0, 0, view.scale * view.dpr, view.x * view.dpr, view.y * view.dpr);
  draw(G, ctx, !!readSave());
}

if (shot) {
  stageShot(G, shot);
  let painted = 0;
  const frame = () => {
    paint(); painted++;
    if (painted < 3) requestAnimationFrame(frame);
    else window.__shotReady = true;
  };
  requestAnimationFrame(frame);
} else {
  const input = attachInput(canvas, G, view);
  newCampaign(G);
  input.stageBackdrop(G); // living board behind the menu
  G.screen = 'menu';
  let last = performance.now();
  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!G.paused) update(G, dt);
    paint();
  };
  requestAnimationFrame(loop);
}
