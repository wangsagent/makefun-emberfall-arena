// Emberfall Arena — all drawing: the sunset rooftop stage, the two fighters (procedural
// canvas figures, no image assets), projectiles, particles, the HUD and the title screen.
// The same functions render live play and the staged screenshot scenes.

import { CHARACTERS, GROUND, H, ROUND_SECONDS, W } from './config.js';
import { mulberry32 } from './random.js';

// --- stage dressing, generated once from a fixed seed so every frame agrees ---------
const stageRng = mulberry32(20261129);
function makeBuildings(count, base, maxH, minH) {
  const out = [];
  let x = -40;
  while (x < W + 60) {
    const w = 60 + stageRng() * 110;
    const h = minH + stageRng() * (maxH - minH);
    const windows = [];
    const cols = Math.floor(w / 17), rows = Math.floor(h / 22);
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      if (stageRng() < 0.34) windows.push({ c, r, warm: stageRng() < 0.7, tw: stageRng() * 6.28 });
    }
    out.push({ x, w, h, base, windows });
    x += w + 4 + stageRng() * 26;
  }
  return out;
}
const FAR = makeBuildings(16, 478, 300, 120);
const MID = makeBuildings(12, 540, 210, 80);
const STARS = Array.from({ length: 110 }, () => ({ x: stageRng() * W, y: stageRng() * 300, r: stageRng() * 1.4 + 0.3, tw: stageRng() * 6.28 }));
const EMBERS = Array.from({ length: 42 }, () => ({ x: stageRng() * W, y: stageRng() * H, s: 0.5 + stageRng() * 1.6, v: 9 + stageRng() * 22, ph: stageRng() * 6.28 }));

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackground(ctx, t, dim = 0) {
  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, '#0d0620');
  sky.addColorStop(0.42, '#2c1152');
  sky.addColorStop(0.74, '#75224f');
  sky.addColorStop(1, '#c8512f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GROUND + 2);
  // Stars
  for (const s of STARS) {
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t * 1.7 + s.tw);
    ctx.fillStyle = '#cfd8ff';
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;
  // Sun with synthwave cuts
  const sunX = 955, sunY = 356, sunR = 128;
  const sun = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
  sun.addColorStop(0, '#ffd76a');
  sun.addColorStop(0.55, '#ff8a3d');
  sun.addColorStop(1, '#ff3d6e');
  ctx.save();
  ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = sun; ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
  ctx.fillStyle = 'rgba(20,6,36,0.85)';
  for (let i = 0; i < 5; i++) {
    const y = sunY + 18 + i * 22;
    ctx.fillRect(sunX - sunR, y, sunR * 2, 3 + i * 1.6);
  }
  ctx.restore();
  // Building layers
  for (const [layer, color] of [[FAR, '#1c0d38'], [MID, '#28134a']]) {
    for (const b of layer) {
      ctx.fillStyle = color;
      ctx.fillRect(b.x, b.base - b.h, b.w, b.h + (GROUND - b.base));
      for (const win of b.windows) {
        const flick = 0.55 + 0.45 * Math.sin(t * 0.7 + win.tw);
        ctx.fillStyle = win.warm ? `rgba(255,196,110,${0.75 * flick})` : `rgba(140,220,255,${0.7 * flick})`;
        ctx.fillRect(b.x + 7 + win.c * 17, b.base - b.h + 9 + win.r * 22, 7, 10);
      }
    }
  }
  // Rooftop floor
  const floor = ctx.createLinearGradient(0, GROUND, 0, H);
  floor.addColorStop(0, '#241536');
  floor.addColorStop(0.12, '#1a0f2b');
  floor.addColorStop(1, '#0d0718');
  ctx.fillStyle = floor;
  ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.strokeStyle = 'rgba(140,110,220,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const x = i * (W / 8);
    ctx.beginPath(); ctx.moveTo(x, GROUND + 4); ctx.lineTo(x + (x - W / 2) * 0.14, H); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(0, GROUND + 44); ctx.lineTo(W, GROUND + 44); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, GROUND + 84); ctx.lineTo(W, GROUND + 84); ctx.stroke();
  // Neon edge strip along the roof lip
  const neon = ctx.createLinearGradient(0, 0, W, 0);
  neon.addColorStop(0, '#2ad4ff'); neon.addColorStop(0.5, '#7a5cff'); neon.addColorStop(1, '#ff3d7e');
  ctx.save();
  ctx.shadowColor = '#8a5cff'; ctx.shadowBlur = 16;
  ctx.fillStyle = neon;
  ctx.fillRect(0, GROUND - 3, W, 4);
  ctx.restore();
  // Rooftop props: water tower (left), antenna (right), crates
  ctx.fillStyle = '#160b2c';
  ctx.fillRect(64, GROUND - 128, 12, 128); ctx.fillRect(116, GROUND - 128, 12, 128);
  ctx.beginPath(); ctx.moveTo(52, GROUND - 128); ctx.lineTo(140, GROUND - 128); ctx.lineTo(128, GROUND - 196); ctx.lineTo(64, GROUND - 196); ctx.closePath(); ctx.fill();
  ctx.fillRect(58, GROUND - 204, 76, 10);
  ctx.fillRect(1130, GROUND - 210, 6, 210);
  ctx.beginPath(); ctx.moveTo(1133, GROUND - 210); ctx.lineTo(1106, GROUND - 158); ctx.moveTo(1133, GROUND - 210); ctx.lineTo(1160, GROUND - 158); ctx.strokeStyle = '#160b2c'; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = Math.sin(t * 2.4) > 0 ? '#ff4455' : '#57121c';
  ctx.beginPath(); ctx.arc(1133, GROUND - 214, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d1036';
  roundRect(ctx, 160, GROUND - 46, 74, 46, 4); ctx.fill();
  roundRect(ctx, 1052, GROUND - 34, 58, 34, 4); ctx.fill();
  // String lights across the back
  ctx.strokeStyle = 'rgba(10,4,24,0.9)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(30, 92); ctx.quadraticCurveTo(W / 2, 178, 1250, 92); ctx.stroke();
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const x = (1 - u) * (1 - u) * 30 + 2 * (1 - u) * u * (W / 2) + u * u * 1250;
    const y = (1 - u) * (1 - u) * 92 + 2 * (1 - u) * u * 178 + u * u * 92;
    ctx.fillStyle = i % 2 ? '#ffb03a' : '#35e0ff';
    ctx.save(); ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 9;
    ctx.beginPath(); ctx.arc(x, y + 7, 3.4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  // Drifting embers
  for (const e of EMBERS) {
    const y = H - ((e.y + t * e.v) % (H + 40)) + 20;
    const x = e.x + Math.sin(t * 0.9 + e.ph) * 16;
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#ff9a3d';
    ctx.beginPath(); ctx.arc(x, y, e.s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (dim > 0) { ctx.fillStyle = `rgba(6,2,14,${dim})`; ctx.fillRect(0, 0, W, H); }
}

// --- the fighters -------------------------------------------------------------
function limb(ctx, x0, y0, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

export function drawFighter(ctx, f, t) {
  const def = f.def;
  const flash = f.hurtFlash > 2;
  // Hit flash: a bright tint of the fighter's own colours, never a white-out.
  const P = flash
    ? (def.weapon === 'blade'
      ? { main: '#ff9a86', dark: '#c96a5e', skin: '#ffd9b0', hair: '#7a4a3a', accent: '#ffd76a' }
      : { main: '#9ab8ff', dark: '#5a76c9', skin: '#ffd9b0', hair: '#aef2ea', accent: '#bdf3ff' })
    : def;
  // Ground shadow
  const airH = Math.max(0, GROUND - f.y);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND + 9, Math.max(18, 46 - airH * 0.11), 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(f.x, f.y);
  if (f.state === 'ko') {
    ctx.translate(0, -8);
    ctx.rotate(-f.dir * Math.PI / 2 * 0.94);
    ctx.translate(0, 8);
  }
  ctx.scale(f.dir, 1);
  const wide = def.weapon === 'fists' ? 1.14 : 1.0;
  ctx.scale(wide, 1);

  const st = f.state;
  const crouchDrop = (st === 'crouch' || (st === 'attack' && f.move === 'low')) ? 30 : 0;
  const bob = st === 'idle' ? Math.sin(t * 2.2 + f.walkPhase * 3) * 2.4 : 0;
  const lean = st === 'hurt' ? -11 : st === 'attack' && f.move === 'heavy' ? 7 : st === 'walk' ? 3 : 0;
  const hipY = -76 + crouchDrop + bob;
  const chestX = lean, chestY = -116 + crouchDrop + bob;
  const headX = lean + 3, headY = -140 + crouchDrop + bob;

  // Legs
  let footF = { x: 13, y: 0 }, footB = { x: -13, y: 0 };
  if (st === 'walk' || f.dashT > 0) {
    const s = Math.sin(f.walkPhase * 6);
    footF = { x: s * 24, y: -Math.max(0, Math.cos(f.walkPhase * 6)) * 9 };
    footB = { x: -s * 24, y: -Math.max(0, -Math.cos(f.walkPhase * 6)) * 9 };
  } else if (st === 'crouch' || (st === 'attack' && f.move === 'low')) {
    footF = { x: 24, y: 0 }; footB = { x: -22, y: 0 };
  } else if (!f.grounded) {
    footF = { x: 16, y: -24 }; footB = { x: -9, y: -36 };
  } else if (st === 'win') {
    footF = { x: 15, y: 0 }; footB = { x: -15, y: 0 };
  }
  limb(ctx, 0, hipY, footB.x * 0.4, (hipY + footB.y) / 2 + 12, footB.x, footB.y, 13, P.dark);
  limb(ctx, 0, hipY, footF.x * 0.4 + 4, (hipY + footF.y) / 2 + 12, footF.x, footF.y, 13, P.dark);
  // Boots
  ctx.fillStyle = '#120a20';
  ctx.fillRect(footF.x - 3, footF.y - 6, 17, 6);
  ctx.fillRect(footB.x - 3, footB.y - 6, 17, 6);

  // Torso: a tapered jacket / vest
  ctx.fillStyle = P.main;
  ctx.beginPath();
  ctx.moveTo(-13, hipY + 4);
  ctx.lineTo(13, hipY + 4);
  ctx.lineTo(chestX + 11, chestY + 8);
  ctx.lineTo(chestX - 11, chestY + 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = P.accent;
  ctx.fillRect(chestX - 11, chestY + 22, 22, 5);            // belt / sash
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.fillRect(chestX - 11, chestY + 8, 6, 30);              // rim light

  // Back arm
  let handB = { x: -14, y: -88 + crouchDrop };
  if (st === 'hurt') handB = { x: -24, y: -128 + crouchDrop };
  else if (st === 'block') handB = { x: 2, y: -96 + crouchDrop };
  limb(ctx, chestX - 6, chestY + 12, (chestX + handB.x) / 2 - 6, (chestY + handB.y) / 2 + 8, handB.x, handB.y, 11, P.main);

  // Front arm + weapon, posed by state
  const atk = st === 'attack' ? f.move : null;
  const m = atk ? { startup: { light: 5, heavy: 12, low: 7, air: 6, special: 13 }[atk] } : null;
  let handF = { x: 17, y: -92 + crouchDrop + bob };
  let bladeAngle = 0.5; // radians from horizontal, for KAEL's sword
  if (st === 'win') { handF = { x: 8, y: -172 }; bladeAngle = -1.35; }
  else if (st === 'hurt') { handF = { x: -18, y: -136 + crouchDrop }; bladeAngle = 2.4; }
  else if (st === 'block') { handF = { x: 15, y: -112 + crouchDrop }; bladeAngle = -0.4; }
  else if (atk === 'light') {
    const ph = f.stateT < m.startup ? f.stateT / m.startup : 1;
    handF = { x: 14 + 40 * ph, y: -106 + crouchDrop }; bladeAngle = -0.15;
  } else if (atk === 'heavy') {
    if (f.stateT < m.startup) { const ph = f.stateT / m.startup; handF = { x: 10 - 14 * ph, y: -118 - 34 * ph }; bladeAngle = -2.2 + 0.6 * ph; }
    else { handF = { x: 40, y: -88 + crouchDrop }; bladeAngle = 0.85; }
  } else if (atk === 'low') {
    const ph = f.stateT < m.startup ? f.stateT / m.startup : 1;
    handF = { x: 12 + 36 * ph, y: -44 }; bladeAngle = 0.1;
  } else if (atk === 'air') {
    handF = { x: 42, y: -78 }; bladeAngle = 0.6;
  } else if (atk === 'special') {
    const ph = Math.min(1, f.stateT / m.startup);
    handF = { x: 12 + 22 * ph, y: -108 + crouchDrop };
    bladeAngle = -0.3;
  }
  limb(ctx, chestX + 6, chestY + 12, (chestX + handF.x) / 2 + 7, (chestY + handF.y) / 2 + 6, handF.x, handF.y, 11, P.main);

  if (def.weapon === 'blade') {
    // Sword: grip + glowing edge
    const bx = handF.x + Math.cos(bladeAngle) * 44, by = handF.y + Math.sin(bladeAngle) * 44;
    ctx.strokeStyle = '#2a2438'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(handF.x - Math.cos(bladeAngle) * 7, handF.y - Math.sin(bladeAngle) * 7); ctx.lineTo(handF.x, handF.y); ctx.stroke();
    const grad = ctx.createLinearGradient(handF.x, handF.y, bx, by);
    grad.addColorStop(0, '#f4f7ff'); grad.addColorStop(1, def.glow);
    ctx.strokeStyle = grad; ctx.lineWidth = 5;
    ctx.save(); ctx.shadowColor = def.glow; ctx.shadowBlur = atk ? 14 : 5;
    ctx.beginPath(); ctx.moveTo(handF.x, handF.y); ctx.lineTo(bx, by); ctx.stroke(); ctx.restore();
    // Slash arc while a swing is live
    if (atk && atk !== 'special') {
      const box = f.attackBox();
      if (box) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = def.glow; ctx.lineWidth = 6;
        ctx.beginPath();
        if (atk === 'low') ctx.arc(6, -26, 58, -0.5, 0.65);
        else if (atk === 'heavy') ctx.arc(4, -96, 66, -1.15, 0.75);
        else ctx.arc(8, -92, 60, -0.65, 0.55);
        ctx.stroke();
        ctx.globalAlpha = 0.75;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        ctx.beginPath();
        if (atk === 'low') ctx.arc(6, -26, 58, -0.5, 0.65);
        else if (atk === 'heavy') ctx.arc(4, -96, 66, -1.15, 0.75);
        else ctx.arc(8, -92, 60, -0.65, 0.55);
        ctx.stroke(); ctx.restore();
      }
    }
    // Scarf, streaming behind
    ctx.fillStyle = def.accent;
    const w1 = Math.sin(t * 5 + f.walkPhase * 2) * 6;
    ctx.beginPath();
    ctx.moveTo(chestX - 8, chestY + 10);
    ctx.lineTo(chestX - 34, chestY + 16 + w1);
    ctx.lineTo(chestX - 30, chestY + 26 + w1);
    ctx.lineTo(chestX - 6, chestY + 20);
    ctx.closePath(); ctx.fill();
  } else {
    // VEX: twin storm gauntlets
    for (const [hx, hy, r] of [[handF.x, handF.y, 12.5], [handB.x, handB.y, 11]]) {
      ctx.fillStyle = P.dark;
      ctx.beginPath(); ctx.arc(hx, hy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = def.accent; ctx.lineWidth = 3;
      ctx.save(); ctx.shadowColor = def.glow; ctx.shadowBlur = atk ? 12 : 4;
      ctx.beginPath(); ctx.arc(hx, hy, r - 2.5, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    // Shoulder pad
    ctx.fillStyle = P.dark;
    ctx.beginPath(); ctx.arc(chestX + 8, chestY + 10, 10, 0, Math.PI * 2); ctx.fill();
  }
  if (atk === 'special') {
    // Charging glow at the hands just before the projectile leaves
    const ph = Math.min(1, f.stateT / 13);
    ctx.save(); ctx.globalAlpha = 0.35 + 0.5 * ph;
    ctx.fillStyle = def.glow; ctx.shadowColor = def.glow; ctx.shadowBlur = 22;
    ctx.beginPath(); ctx.arc(handF.x + 14, handF.y, 6 + 8 * ph, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }

  // Head
  ctx.fillStyle = P.skin;
  ctx.beginPath(); ctx.arc(headX, headY, 12.5, 0, Math.PI * 2); ctx.fill();
  if (def.weapon === 'blade') {
    // KAEL: dark swept hair + headband
    ctx.fillStyle = P.hair;
    ctx.beginPath(); ctx.arc(headX, headY - 3, 12.5, Math.PI * 1.02, Math.PI * 2.02); ctx.fill();
    ctx.beginPath(); ctx.moveTo(headX - 12, headY - 8); ctx.lineTo(headX - 20, headY + 6); ctx.lineTo(headX - 9, headY + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.fillRect(headX - 12.5, headY - 7, 25, 4.5);
  } else {
    // VEX: teal mohawk + visor shades
    ctx.fillStyle = flash ? '#ffffff' : def.hair;
    ctx.beginPath();
    ctx.moveTo(headX - 3, headY - 10);
    ctx.lineTo(headX + 2, headY - 26);
    ctx.lineTo(headX + 7, headY - 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0d1526';
    ctx.fillRect(headX + 1, headY - 4, 12, 5);
  }
  // Eye
  if (st === 'ko') {
    ctx.strokeStyle = '#1c1026'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(headX + 4, headY - 2); ctx.lineTo(headX + 10, headY + 3); ctx.moveTo(headX + 10, headY - 2); ctx.lineTo(headX + 4, headY + 3); ctx.stroke();
  } else {
    ctx.fillStyle = '#1c1026';
    ctx.fillRect(headX + 5, headY - 2, 3.4, 3.4);
  }
  ctx.restore();

  // Guard shield shimmer while actually blocking a hit
  if (f.state === 'block') {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#9adcff'; ctx.lineWidth = 4;
    ctx.shadowColor = '#9adcff'; ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(f.x + f.dir * 34, f.y - 92, 44, f.dir > 0 ? -1.1 : Math.PI - 0.45, f.dir > 0 ? 1.1 : Math.PI + 0.45, false);
    ctx.stroke(); ctx.restore();
  }
}

// --- the whole fight frame ------------------------------------------------------
export function drawFight(ctx, world, t) {
  ctx.save();
  if (world.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake * 0.7);
  }
  drawBackground(ctx, t, 0);
  // Projectiles under the fighters' front layer look best above the stage
  for (const f of world.fighters) drawFighter(ctx, f, t);
  for (const p of world.projectiles) {
    ctx.save();
    ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 24;
    ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(p.x, p.y, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  drawHUD(ctx, world, t);
}

function drawHUD(ctx, world, t) {
  const [a, b] = world.fighters;
  drawBar(ctx, a, 36, false, t);
  drawBar(ctx, b, W - 36, true, t);
  // Timer in a centre diamond
  const secs = Math.max(0, Math.ceil(world.timer / 60));
  ctx.save();
  ctx.translate(W / 2, 52);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#150b28'; ctx.fillRect(-27, -27, 54, 54);
  ctx.strokeStyle = secs <= 10 && world.phase === 'fight' ? '#ff4455' : '#8a5cff'; ctx.lineWidth = 3; ctx.strokeRect(-27, -27, 54, 54);
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = '#fff';
  ctx.font = '900 30px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(secs), 0, 2);
  ctx.restore();
  // Combo callouts
  for (const [i, f] of world.fighters.entries()) {
    if (f.combo >= 2 && f.comboT > 0) {
      const pop = 1 + Math.max(0, (f.comboT - 82)) * 0.03;
      ctx.save();
      ctx.translate(i === 0 ? 210 : W - 210, 210);
      ctx.scale(pop, pop);
      ctx.rotate(i === 0 ? -0.06 : 0.06);
      ctx.font = '900 34px "Arial Black", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = f.def.glow;
      ctx.shadowColor = f.def.glow; ctx.shadowBlur = 16;
      ctx.fillText(`${f.combo} HITS!`, 0, 0);
      ctx.restore();
    }
  }
  // Centre announcements
  if (world.announce) {
    const isKO = world.announce.includes('K.O.');
    ctx.save();
    ctx.translate(W / 2, 268);
    const scale = isKO ? 1.25 : 1;
    ctx.scale(scale, scale);
    ctx.font = `900 ${isKO ? 92 : 64}px "Arial Black", Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(10,3,22,0.9)';
    const grad = ctx.createLinearGradient(0, -40, 0, 40);
    grad.addColorStop(0, '#fff6d8'); grad.addColorStop(0.5, '#ffb03a'); grad.addColorStop(1, '#ff3d6e');
    ctx.fillStyle = grad;
    ctx.shadowColor = '#ff7a2a'; ctx.shadowBlur = 26;
    ctx.strokeText(world.announce, 0, 0);
    ctx.fillText(world.announce, 0, 0);
    ctx.restore();
    if (world.phase === 'over' && world.winner >= 0 && !isKO) {
      ctx.font = '700 26px Arial, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#e9e2ff';
      ctx.fillText(`${world.fighters[world.winner].def.name} TAKES THE ROUND`, W / 2, 336);
    }
  }
  if (world.phase === 'matchover' && world.winner >= 0) {
    const champ = world.fighters[world.winner];
    ctx.fillStyle = 'rgba(5,2,12,0.45)';
    ctx.fillRect(0, 380, W, 128);
    ctx.textAlign = 'center';
    ctx.font = '900 54px "Arial Black", Arial, sans-serif';
    ctx.fillStyle = champ.def.glow;
    ctx.shadowColor = champ.def.glow; ctx.shadowBlur = 22;
    ctx.fillText(`${champ.def.name} WINS THE MATCH`, W / 2, 436);
    ctx.shadowBlur = 0;
    ctx.font = '700 22px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    const blink = Math.sin(t * 3.2) > -0.2;
    if (blink) ctx.fillText('PRESS ENTER TO PLAY AGAIN', W / 2, 480);
  }
  ctx.font = '600 14px Arial, sans-serif';
  ctx.fillStyle = 'rgba(230,225,255,0.55)';
  ctx.textAlign = 'left';
  ctx.fillText('P — pause    M — mute', 16, H - 14);
}

function drawBar(ctx, f, edgeX, flip, t) {
  const bw = 520, bh = 24, y = 30;
  const x = flip ? edgeX - bw : edgeX;
  // Ghost (recent damage) eases toward real hp
  if (f._ghost === undefined) f._ghost = f.hp;
  f._ghost += (f.hp - f._ghost) * 0.06;
  if (Math.abs(f._ghost - f.hp) < 0.05) f._ghost = f.hp;
  ctx.save();
  ctx.beginPath();
  const skew = flip ? -14 : 14;
  ctx.moveTo(x, y); ctx.lineTo(x + bw, y); ctx.lineTo(x + bw - skew, y + bh); ctx.lineTo(x - skew, y + bh); ctx.closePath();
  ctx.fillStyle = 'rgba(8,3,18,0.82)'; ctx.fill();
  ctx.clip();
  const hpW = bw * Math.max(0, f.hp) / 100;
  const ghW = bw * Math.max(0, f._ghost) / 100;
  const segX = flip ? x + bw - ghW : x;
  ctx.fillStyle = '#e8e4da';
  ctx.fillRect(segX, y, ghW, bh);
  const grad = ctx.createLinearGradient(x, y, x + bw, y);
  grad.addColorStop(0, f.def.main); grad.addColorStop(1, f.def.glow);
  ctx.fillStyle = grad;
  const hpX = flip ? x + bw - hpW : x;
  ctx.fillRect(hpX, y, hpW, bh);
  if (f.hp <= 25) { ctx.fillStyle = `rgba(255,40,60,${0.25 + 0.2 * Math.sin(t * 9)})`; ctx.fillRect(x, y, bw, bh); }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + bw, y); ctx.lineTo(x + bw - skew, y + bh); ctx.lineTo(x - skew, y + bh); ctx.closePath(); ctx.stroke();
  // Name, title and round pips
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 21px "Arial Black", Arial, sans-serif';
  ctx.textAlign = flip ? 'right' : 'left';
  ctx.fillText(f.def.name, flip ? edgeX : edgeX, y + bh + 24);
  ctx.font = '600 12px Arial, sans-serif';
  ctx.fillStyle = f.def.accent;
  ctx.fillText(f.def.title, flip ? edgeX : edgeX, y + bh + 40);
  for (let i = 0; i < 2; i++) {
    const px = flip ? edgeX - 14 - i * 22 : edgeX + 14 + i * 22;
    ctx.beginPath(); ctx.arc(px, y + bh + 56, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < f.wins ? f.def.glow : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  void t;
}

// --- title screen -----------------------------------------------------------------
export function drawTitle(ctx, world, t, mode) {
  drawBackground(ctx, t, 0.18);
  // Fighters posed on the rooftop, facing off
  for (const f of world.fighters) drawFighter(ctx, f, t);
  ctx.fillStyle = 'rgba(8,3,18,0.35)';
  ctx.fillRect(0, 96, W, 190);
  ctx.textAlign = 'center';
  // Logo
  ctx.save();
  ctx.translate(W / 2, 168);
  ctx.transform(1, 0, -0.08, 1, 0, 0);
  ctx.font = '900 92px "Arial Black", Arial, sans-serif';
  const grad = ctx.createLinearGradient(0, -60, 0, 40);
  grad.addColorStop(0, '#ffe9a8'); grad.addColorStop(0.45, '#ff8a3d'); grad.addColorStop(1, '#ff3d6e');
  ctx.fillStyle = grad;
  ctx.shadowColor = '#ff5a2a'; ctx.shadowBlur = 34;
  ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(16,4,30,0.92)';
  ctx.strokeText('EMBERFALL', 0, 0);
  ctx.fillText('EMBERFALL', 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(W / 2, 226);
  ctx.font = '900 40px "Arial Black", Arial, sans-serif';
  try { ctx.letterSpacing = '26px'; } catch { /* older canvas: spacing is decorative */ }
  ctx.fillStyle = '#35e0ff';
  ctx.shadowColor = '#35e0ff'; ctx.shadowBlur = 18;
  ctx.fillText('ARENA', 13, 0);
  ctx.restore();
  ctx.font = '700 17px Arial, sans-serif';
  ctx.fillStyle = '#e9e2ff';
  ctx.fillText('A TWO-PLAYER ROOFTOP FIGHTING GAME — FIRST TO TAKE TWO ROUNDS', W / 2, 262);
  // VS medallion
  ctx.save();
  ctx.translate(W / 2, 452);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#150b28'; ctx.fillRect(-30, -30, 60, 60);
  ctx.strokeStyle = '#ffb03a'; ctx.lineWidth = 3; ctx.strokeRect(-30, -30, 60, 60);
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = '#ffb03a';
  ctx.font = '900 26px "Arial Black", Arial, sans-serif';
  ctx.fillText('VS', 0, 9);
  ctx.restore();
  // Fighter nameplates under the posed fighters
  for (const [i, f] of world.fighters.entries()) {
    ctx.font = '900 30px "Arial Black", Arial, sans-serif';
    ctx.fillStyle = f.def.glow;
    ctx.shadowColor = f.def.glow; ctx.shadowBlur = 12;
    ctx.fillText(f.def.name, f.x, 634);
    ctx.shadowBlur = 0;
    ctx.font = '600 14px Arial, sans-serif';
    ctx.fillStyle = '#cfc6f5';
    ctx.fillText(`${f.def.title} — ${f.def.projectileName}`, f.x, 654);
  }
  void CHARACTERS;
  // Menu
  const lines = [
    { text: '1  —  ONE PLAYER vs CPU', mode: 'cpu' },
    { text: '2  —  TWO PLAYERS · ONE KEYBOARD', mode: 'versus' },
  ];
  lines.forEach((ln, i) => {
    const y = 330 + i * 34;
    const active = mode === ln.mode;
    ctx.font = active ? '900 23px Arial, sans-serif' : '700 21px Arial, sans-serif';
    ctx.fillStyle = active ? '#ffffff' : 'rgba(230,225,255,0.62)';
    if (active) { ctx.shadowColor = '#ff8a3d'; ctx.shadowBlur = 14; }
    ctx.fillText((active ? '▶ ' : '') + ln.text, W / 2, y);
    ctx.shadowBlur = 0;
  });
  if (Math.sin(t * 3.4) > -0.25) {
    ctx.font = '900 20px Arial, sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('PRESS ENTER TO FIGHT', W / 2, 330 + 2 * 34 + 6);
  }
  // Controls panel, on the rooftop floor below the fighters' nameplates
  ctx.fillStyle = 'rgba(8,3,18,0.66)';
  roundRect(ctx, 215, 664, 850, 50, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(160,130,255,0.4)'; ctx.lineWidth = 1.5;
  roundRect(ctx, 215, 664, 850, 50, 10); ctx.stroke();
  ctx.font = '600 13.5px Arial, sans-serif';
  ctx.fillStyle = '#ffb59a';
  ctx.textAlign = 'center';
  ctx.fillText('P1  A/D move · W jump · S crouch · J light · K heavy · L special · hold away to block', W / 2, 684);
  ctx.fillStyle = '#a8e6ff';
  ctx.fillText('P2  ←/→ move · ↑ jump · ↓ crouch · , light · . heavy · / special · double-tap to dash', W / 2, 703);
  ctx.textAlign = 'center';
}
