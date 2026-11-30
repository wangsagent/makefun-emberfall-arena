// Staged scenes for the entry's screenshots, selected with ?shot=start|play|end&seed=1.
// Each scene poses the real world objects the game itself plays with — the screenshots in
// screenshots/ are renders of these exact scenes in a browser, never edited or composited.

import { GROUND } from './config.js';

export function stageShot(world, name) {
  const [kael, vex] = world.fighters;
  if (name === 'start') {
    // The title screen face-off: fighters idle on the rooftop, names beneath them.
    kael.x = 355; kael.y = GROUND; kael.dir = 1; kael.state = 'idle'; kael.walkPhase = 0.4;
    vex.x = 925; vex.y = GROUND; vex.dir = -1; vex.state = 'idle'; vex.walkPhase = 2.2;
    return 'title';
  }
  if (name === 'play') {
    // Round 2, mid-exchange: KAEL's heavy slash is connecting on VEX for a 3-hit combo,
    // VEX's arc surge is still in the air behind them, the clock is at 0:37.
    world.round = 2;
    world.phase = 'fight';
    world.timer = 37 * 60;
    kael.x = 545; kael.y = GROUND; kael.dir = 1;
    kael.hp = 78; kael.wins = 1;
    kael.state = 'attack'; kael.move = 'heavy'; kael.stateT = 13;
    kael.combo = 3; kael.comboT = 80;
    vex.x = 672; vex.y = GROUND; vex.dir = -1;
    vex.hp = 46; vex.wins = 0;
    vex.state = 'hurt'; vex.stateT = 3; vex.stunT = 19; vex.hurtFlash = 6;
    world.projectiles.push({ x: 268, y: GROUND - 104, vx: -520, owner: vex, id: 999, color: vex.def.glow, age: 30 });
    world.spawnParticles(648, GROUND - 96, kael.def.glow, 14, 320, 4);
    world.spawnParticles(648, GROUND - 96, '#ffffff', 6, 200, 3);
    for (const p of world.particles) p.life = Math.floor(world.rng() * 8);
    return 'game';
  }
  // 'end': the deciding K.O. — VEX is down, KAEL takes the match 2 rounds to 1.
  world.round = 3;
  world.phase = 'matchover';
  world.winner = 0;
  world.announce = 'K.O.!';
  world.timer = 24 * 60;
  kael.x = 500; kael.y = GROUND; kael.dir = 1;
  kael.hp = 34; kael.wins = 2; kael.state = 'win';
  vex.x = 745; vex.y = GROUND; vex.dir = -1;
  vex.hp = 0; vex.wins = 1; vex.state = 'ko'; vex.stateT = 30;
  world.spawnParticles(700, GROUND - 30, '#cbb7ff', 10, 150, 3);
  for (const p of world.particles) p.life = Math.floor(world.rng() * 10);
  return 'game';
}

// Fixed camera times per scene, so a staged screenshot is the same frame every render.
export const SHOT_TIMES = { start: 3.2, play: 5.7, end: 8.9 };
