// Emberfall Arena — entry point: owns the canvas, the title/game screens, the fixed-step
// loop, pause/mute, and the ?shot= staging used to take the entry's screenshots.

import { KEYS, ALT_P2 } from './config.js';
import { Input, intent } from './input.js';
import { Sound } from './audio.js';
import { World } from './world.js';
import { drawFight, drawTitle } from './render.js';
import { mulberry32 } from './random.js';
import { stageShot, SHOT_TIMES } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? '1') || 1;

const input = new Input();
const sound = new Sound();
const world = new World(mulberry32(shot ? seed * 7919 : (Date.now() & 0xffffff)), sound);

let screen = 'title';            // 'title' | 'game'
let mode = 'cpu';                // 'cpu' | 'versus'
let paused = false;

if (shot) {
  screen = stageShot(world, shot);
  if (shot === 'play' || shot === 'end') screen = 'game';
}

let lastAnnounce = '';
function noteStatus() {
  if (world.announce !== lastAnnounce) {
    lastAnnounce = world.announce;
    if (status && world.announce) status.textContent = world.announce;
  }
}

function step() {
  if (screen !== 'game' || paused || shot) return;
  const it1 = intent(input, KEYS.p1);
  let it2;
  if (mode === 'cpu') {
    it2 = world.aiIntent(world.fighters[1], world.fighters[0]);
  } else {
    it2 = intent(input, KEYS.p2, ALT_P2);
  }
  world.update([it1, it2]);
  noteStatus();
}

function handleScreenKeys() {
  if (shot) return;
  if (input.anyPressed.size === 0) return;
  sound.unlock();
  if (input.hit('KeyM')) sound.muted = !sound.muted;
  if (screen === 'title') {
    // Keep the posed fighters idling in place behind the menu.
    for (const f of world.fighters) { f.state = 'idle'; f.walkPhase += 0.05; }
    if (input.hit('Digit1')) mode = 'cpu';
    if (input.hit('Digit2')) mode = 'versus';
    if (input.hit('Enter')) {
      screen = 'game';
      paused = false;
      world.startMatch();
    }
  } else {
    if (input.hit('KeyP') || input.hit('Escape')) {
      if (world.phase === 'matchover' && input.hit('Escape')) { screen = 'title'; }
      else paused = !paused;
    }
    if (world.phase === 'matchover' && input.hit('Enter')) world.startMatch();
  }
  input.endRender();
}

// Title-screen face-off positions (also where the 'start' shot poses them).
if (!shot) {
  const [kael, vex] = world.fighters;
  kael.x = 355; kael.dir = 1;
  vex.x = 925; vex.dir = -1;
}

let acc = 0;
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  acc += dt;
  handleScreenKeys();
  let steps = 0;
  while (acc >= 1 / 60 && steps < 4) { step(); acc -= 1 / 60; steps++; }
  if (steps > 0) input.endFrame();
  const t = shot ? (SHOT_TIMES[shot] ?? 4) : now / 1000;
  if (screen === 'title') {
    if (!shot) for (const f of world.fighters) { f.state = 'idle'; }
    drawTitle(ctx, world, t, mode);
  } else {
    drawFight(ctx, world, t);
    if (paused) {
      ctx.fillStyle = 'rgba(5,2,12,0.55)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = '900 54px "Arial Black", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('PAUSED', canvas.width / 2, canvas.height / 2);
      ctx.font = '700 20px Arial, sans-serif';
      ctx.fillText('P — resume', canvas.width / 2, canvas.height / 2 + 42);
    }
  }
}
requestAnimationFrame(frame);
