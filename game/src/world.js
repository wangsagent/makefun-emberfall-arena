// Emberfall Arena — the fight simulation: fighters, moves, hit detection, projectiles,
// particles, rounds and the CPU opponent. Fixed-step (60 Hz) and free of rendering code,
// so the staged screenshot scenes in shots.js can pose the same world the players play.

import { CHARACTERS, GROUND, MOVES, PROJECTILE, ROUND_SECONDS, ROUNDS_TO_WIN, STAGE_MAX, STAGE_MIN } from './config.js';

const GRAVITY = 2300;
const DT = 1 / 60;

let nextAttackId = 1;

export class Fighter {
  constructor(charIndex, x, dir) {
    this.def = CHARACTERS[charIndex];
    this.charIndex = charIndex;
    this.x = x; this.y = GROUND;
    this.vx = 0; this.vy = 0;
    this.dir = dir;                    // 1 faces right, -1 faces left
    this.hp = 100;
    this.state = 'idle';               // idle | walk | crouch | jump | attack | hurt | block | ko | win
    this.stateT = 0;                   // frames in the current state
    this.move = null;                  // current move key while attacking
    this.attackId = 0;                 // unique per swing, so one swing hits once
    this.hasHit = false;
    this.spawnedProjectile = false;
    this.cooldown = 0;                  // special-move cooldown frames
    this.hurtFlash = 0;
    this.walkPhase = 0;
    this.combo = 0;                    // hits landed without the opponent recovering
    this.comboT = 0;
    this.wins = 0;
    this.lastTap = { dir: 0, t: -99 }; // double-tap dash tracking
    this.dashT = 0;
    this.crouching = false;
  }
  get grounded() { return this.y >= GROUND - 0.01; }
  get busy() { return ['attack', 'hurt', 'block', 'ko', 'win'].includes(this.state); }
  hurtHeight() { return this.crouching || this.state === 'crouch' ? 96 : 148; }
  hurtBox() {
    const h = this.state === 'ko' ? 34 : this.hurtHeight();
    return { x0: this.x - 27, x1: this.x + 27, y0: this.y - h, y1: this.y };
  }
  attackBox() {
    if (this.state !== 'attack' || !this.move || this.move === 'special') return null;
    const m = MOVES[this.move];
    const t = this.stateT;
    if (t < m.startup || t >= m.startup + m.active) return null;
    const reach = 34 + m.range;
    const x0 = this.dir > 0 ? this.x + 20 : this.x - reach;
    const x1 = this.dir > 0 ? this.x + reach : this.x - 20;
    const band = this.move === 'low' ? { y0: this.y - 52, y1: this.y - 2 }
      : { y0: this.y - 138, y1: this.y - 44 };
    return { x0, x1, ...band };
  }
}

export class World {
  constructor(rng, sound) {
    this.rng = rng;
    this.sound = sound;
    this.fighters = [new Fighter(0, 400, 1), new Fighter(1, 880, -1)];
    this.projectiles = [];
    this.particles = [];
    this.phase = 'intro';              // intro | fight | over | matchover
    this.phaseT = 0;
    this.round = 1;
    this.timer = ROUND_SECONDS * 60;   // frames left in the round
    this.hitstop = 0;
    this.shake = 0;
    this.slowmo = 0;
    this.winner = -1;                  // fighter index, set when a round ends
    this.announce = '';                // big centre text: ROUND 1 / FIGHT! / K.O.
    this.ai = { think: 0, plan: 'approach', planT: 0, blockHold: 0 };
    this.time = 0;
  }

  resetRound() {
    const [a, b] = this.fighters;
    for (const [f, x, dir] of [[a, 400, 1], [b, 880, -1]]) {
      f.x = x; f.y = GROUND; f.vx = 0; f.vy = 0; f.dir = dir;
      f.hp = 100; f.state = 'idle'; f.stateT = 0; f.move = null;
      f.cooldown = 0; f.hurtFlash = 0; f.combo = 0; f.crouching = false; f.dashT = 0;
    }
    this.projectiles = [];
    this.particles = [];
    this.phase = 'intro'; this.phaseT = 0;
    this.timer = ROUND_SECONDS * 60;
    this.hitstop = 0; this.shake = 0; this.slowmo = 0; this.winner = -1;
    this.announce = `ROUND ${this.round}`;
  }

  startMatch() {
    this.fighters[0].wins = 0; this.fighters[1].wins = 0;
    this.round = 1;
    this.resetRound();
  }

  spawnParticles(x, y, color, n, speed = 260, size = 4, grav = 500) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const s = (0.3 + this.rng() * 0.7) * speed;
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60,
        life: 0, max: 22 + this.rng() * 20, color, size: size * (0.5 + this.rng() * 0.8), grav,
      });
    }
  }

  startAttack(f, moveKey) {
    f.state = 'attack'; f.stateT = 0; f.move = moveKey;
    f.attackId = nextAttackId++; f.hasHit = false; f.spawnedProjectile = false;
    if (moveKey !== 'special') this.sound.swing();
  }

  // One fixed step. intents: [intentP1, intentP2] as built by input.js (or the AI).
  update(intents) {
    this.time++;
    this.phaseT++;
    if (this.hitstop > 0) { this.hitstop--; this.updateParticles(); return; }

    const stepScale = this.slowmo > 0 ? 0.35 : 1;
    if (this.slowmo > 0) this.slowmo--;
    // slow motion is cosmetic on the clock: run the sim but damp velocities at KO time
    void stepScale;

    if (this.phase === 'intro') {
      if (this.phaseT === 55) { this.announce = 'FIGHT!'; this.sound.bell(); }
      if (this.phaseT >= 95) { this.phase = 'fight'; this.phaseT = 0; this.announce = ''; }
      this.idleFighters();
      this.updateParticles();
      return;
    }
    if (this.phase === 'over') {
      this.updateBodiesOnly();
      this.updateParticles();
      if (this.phaseT === 200) {
        const w = this.fighters[this.winner];
        if (w && w.wins >= ROUNDS_TO_WIN) { this.phase = 'matchover'; this.phaseT = 0; }
        else { this.round++; this.resetRound(); }
      }
      return;
    }
    if (this.phase === 'matchover') { this.updateBodiesOnly(); this.updateParticles(); return; }

    // phase === 'fight'
    if (this.timer > 0) this.timer--;
    const [a, b] = this.fighters;
    // Guard input for this frame: holding away from the opponent (read by applyHit).
    a.inputAway = a.grounded && ((b.x > a.x && intents[0].left) || (b.x < a.x && intents[0].right));
    b.inputAway = b.grounded && ((a.x > b.x && intents[1].left) || (a.x < b.x && intents[1].right));
    this.applyIntent(a, b, intents[0]);
    this.applyIntent(b, a, intents[1]);
    this.integrate(a); this.integrate(b);
    this.separate(a, b);
    this.resolveAttack(a, b);
    this.resolveAttack(b, a);
    this.updateProjectiles();
    this.updateParticles();
    for (const f of this.fighters) {
      if (f.cooldown > 0) f.cooldown--;
      if (f.hurtFlash > 0) f.hurtFlash--;
      if (f.comboT > 0) { f.comboT--; if (f.comboT === 0) f.combo = 0; }
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - 1.4);

    if (a.hp <= 0 || b.hp <= 0 || this.timer <= 0) this.endRound();
  }

  idleFighters() {
    for (const f of this.fighters) { f.stateT++; f.walkPhase += 0.06; }
  }
  updateBodiesOnly() {
    for (const f of this.fighters) {
      f.stateT++;
      if (!f.grounded || f.vy !== 0) this.integrate(f);
    }
  }

  applyIntent(f, foe, it) {
    f.stateT++;
    if (f.state === 'attack') {
      const m = MOVES[f.move];
      if (f.move === 'special' && !f.spawnedProjectile && f.stateT === m.startup) {
        this.spawnProjectile(f);
        f.spawnedProjectile = true;
      }
      if (f.stateT >= m.startup + m.active + m.recovery) { f.state = f.grounded ? 'idle' : 'jump'; f.move = null; }
      return;
    }
    if (f.state === 'hurt' || f.state === 'block') {
      const m = f.move ? MOVES[f.move] : null; void m;
      const dur = f.state === 'hurt' ? f.stunT : f.blockT;
      if (f.stateT >= (dur ?? 12)) { f.state = f.grounded ? 'idle' : 'jump'; }
      return;
    }
    if (f.state === 'ko' || f.state === 'win') return;

    // Face the opponent while grounded and free.
    if (f.grounded) f.dir = foe.x >= f.x ? 1 : -1;
    f.crouching = false;

    const toward = (foe.x > f.x && it.right) || (foe.x < f.x && it.left);
    const away = (foe.x > f.x && it.left) || (foe.x < f.x && it.right);

    // Dash: double-tap toward or away.
    const now = this.time;
    if (it.tapRight || it.tapLeft) {
      const dirSign = it.tapRight ? 1 : -1;
      if (f.lastTap.dir === dirSign && now - f.lastTap.t < 16 && f.grounded) f.dashT = 9;
      f.lastTap = { dir: dirSign, t: now };
    }

    if (!f.grounded) {
      // Air control and one air attack.
      if (it.left) f.vx = Math.max(f.vx - 26, -f.def.walk);
      if (it.right) f.vx = Math.min(f.vx + 26, f.def.walk);
      if (it.light || it.heavy) this.startAttack(f, 'air');
      return;
    }

    if (it.crouch) {
      f.state = 'crouch'; f.crouching = true; f.vx = 0;
      if (it.light) this.startAttack(f, 'low');
      else if (it.heavy) this.startAttack(f, 'heavy');
      else if (it.special && f.cooldown <= 0) { this.startAttack(f, 'special'); f.cooldown = PROJECTILE.cooldown; }
      return;
    }
    if (it.jump) {
      f.vy = -f.def.jump;
      f.state = 'jump';
      if (it.left) f.vx = -f.def.walk * 0.9;
      else if (it.right) f.vx = f.def.walk * 0.9;
      this.sound.jump();
      return;
    }
    if (it.light) return this.startAttack(f, 'light');
    if (it.heavy) return this.startAttack(f, 'heavy');
    if (it.special && f.cooldown <= 0) { this.startAttack(f, 'special'); f.cooldown = PROJECTILE.cooldown; return; }

    // Blocking stance: holding away while the foe is mid-attack reads as a guard in render,
    // and resolveHit checks the same condition.
    f.blocking = away && foe.state === 'attack';
    if (f.dashT > 0) {
      f.dashT--;
      f.state = 'walk';
      f.vx = f.def.walk * 2.1 * (it.right ? 1 : it.left ? -1 : f.dir);
      f.walkPhase += 0.35;
    } else if (it.left || it.right) {
      f.state = 'walk';
      f.vx = (it.right ? 1 : -1) * f.def.walk;
      f.walkPhase += 0.16;
    } else {
      f.state = 'idle';
      f.vx = 0;
      f.walkPhase += 0.05;
    }
    void toward; void away;
  }

  integrate(f) {
    f.x += f.vx * DT;
    f.vy += GRAVITY * DT;
    f.y += f.vy * DT;
    if (f.y >= GROUND) {
      f.y = GROUND;
      if (f.vy > 300 && f.state === 'hurt') this.spawnParticles(f.x, GROUND - 4, '#cbb7ff', 6, 160, 3);
      f.vy = 0;
      if (f.state === 'jump') f.state = 'idle';
    }
    f.x = Math.max(STAGE_MIN, Math.min(STAGE_MAX, f.x));
    // Friction on the ground when not walking.
    if (f.grounded && f.state !== 'walk') f.vx *= 0.6;
  }

  separate(a, b) {
    const minGap = 52;
    if (Math.abs(a.x - b.x) < minGap && Math.abs(a.y - b.y) < 90) {
      const push = (minGap - Math.abs(a.x - b.x)) / 2;
      const s = a.x <= b.x ? 1 : -1;
      a.x -= push * s; b.x += push * s;
      a.x = Math.max(STAGE_MIN, Math.min(STAGE_MAX, a.x));
      b.x = Math.max(STAGE_MIN, Math.min(STAGE_MAX, b.x));
    }
  }

  spawnProjectile(f) {
    this.projectiles.push({
      x: f.x + f.dir * 46, y: f.y - 104, vx: f.dir * PROJECTILE.speed,
      owner: f, id: nextAttackId++, color: f.def.glow, age: 0,
    });
    this.sound.shoot();
  }

  isBlocking(f, foe, band) {
    // Guard = holding away from the attacker; low moves also need crouch.
    const heldAway = f.inputAway === true;
    if (!heldAway || !f.grounded) return false;
    if (band === 'low' && !f.crouching) return false;
    return true;
  }

  resolveAttack(att, def) {
    const box = att.attackBox();
    if (!box || att.hasHit) return;
    const hb = def.hurtBox();
    if (box.x1 < hb.x0 || box.x0 > hb.x1 || box.y1 < hb.y0 || box.y0 > hb.y1) return;
    att.hasHit = true;
    const m = MOVES[att.move];
    this.applyHit(att, def, m, att.x + att.dir * 60, def.y - 96);
  }

  applyHit(att, def, m, hx, hy) {
    const blocked = this.isBlocking(def, att, m.band);
    if (blocked) {
      def.hp = Math.max(1, def.hp - m.chip);
      def.state = 'block'; def.stateT = 0; def.blockT = m.blockstun;
      def.vx = att.dir * 120;
      this.sound.block();
      this.spawnParticles(hx, hy, '#9adcff', 7, 220, 3);
      att.combo = 0;
    } else {
      def.hp -= m.dmg;
      def.state = 'hurt'; def.stateT = 0; def.stunT = m.stun;
      def.hurtFlash = 7;
      def.vx = att.dir * m.kb / def.def.weight;
      if (m.launch) def.vy = -m.launch / def.def.weight;
      def.move = null;
      this.sound.hit(m.dmg >= 9);
      this.spawnParticles(hx, hy, att.def.glow, m.dmg >= 9 ? 16 : 10, m.dmg >= 9 ? 340 : 260, 4);
      this.hitstop = m.dmg >= 9 ? 5 : 3;
      this.shake = m.dmg >= 9 ? 7 : 4;
      att.combo++; att.comboT = 90;
    }
    // Attacker pushback keeps strings honest.
    att.x -= att.dir * (m.push ?? 20) * 0.4;
  }

  updateProjectiles() {
    const alive = [];
    for (const p of this.projectiles) {
      p.x += p.vx * DT; p.age++;
      if (this.rng() < 0.7) this.particles.push({ x: p.x, y: p.y + (this.rng() - 0.5) * 14, vx: -p.vx * 0.08, vy: (this.rng() - 0.5) * 30, life: 0, max: 14, color: p.color, size: 3, grav: -40 });
      const foe = this.fighters.find((f) => f !== p.owner);
      // Projectiles cancel each other out.
      const clash = this.projectiles.find((q) => q !== p && q.owner !== p.owner && Math.abs(q.x - p.x) < 26 && Math.abs(q.y - p.y) < 26);
      if (clash) { this.spawnParticles(p.x, p.y, '#ffffff', 12, 240, 3); continue; }
      const hb = foe.hurtBox();
      if (p.x > hb.x0 - 8 && p.x < hb.x1 + 8 && p.y > hb.y0 && p.y < hb.y1) {
        this.applyHit(p.owner, foe, { ...PROJECTILE, band: 'mid', push: 20 }, p.x, p.y);
        continue;
      }
      if (p.x < STAGE_MIN - 30 || p.x > STAGE_MAX + 30 || p.age > 240) continue;
      alive.push(p);
    }
    this.projectiles = alive;
  }

  updateParticles() {
    const alive = [];
    for (const pt of this.particles) {
      pt.life++;
      pt.x += pt.vx * DT; pt.y += pt.vy * DT;
      pt.vy += (pt.grav ?? 500) * DT;
      if (pt.life < pt.max) alive.push(pt);
    }
    this.particles = alive;
  }

  endRound() {
    const [a, b] = this.fighters;
    let winner;
    if (a.hp <= 0 && b.hp <= 0) winner = a.hp > b.hp ? 0 : 1;
    else if (a.hp <= 0) winner = 1;
    else if (b.hp <= 0) winner = 0;
    else winner = a.hp === b.hp ? (this.rng() < 0.5 ? 0 : 1) : (a.hp > b.hp ? 0 : 1);
    this.winner = winner;
    const loser = this.fighters[1 - winner];
    const champ = this.fighters[winner];
    if (loser.hp <= 0) {
      loser.state = 'ko'; loser.stateT = 0; loser.vy = -260; loser.vx = champ.dir * 160;
      this.announce = 'K.O.!';
      this.slowmo = 40; this.shake = 10;
      this.sound.ko();
      this.spawnParticles(loser.x, loser.y - 80, '#ffffff', 26, 380, 5);
    } else {
      this.announce = 'TIME!';
    }
    champ.wins++;
    if (champ.state !== 'attack') { /* champ keeps pose; win pose comes at matchover */ }
    this.phase = 'over'; this.phaseT = 0;
  }

  // --- CPU opponent -----------------------------------------------------------
  // A readable, beatable brain: re-plan a few times a second, walk in, strike in range,
  // sometimes guard a telegraphed attack, fire its special from mid range, jump in rarely.
  aiIntent(me, foe) {
    const ai = this.ai;
    const it = { left: false, right: false, jump: false, crouch: false, light: false, heavy: false, special: false, tapLeft: false, tapRight: false };
    if (this.phase !== 'fight') return it;
    ai.think--;
    const dist = foe.x - me.x;
    const adist = Math.abs(dist);
    const toward = dist > 0 ? 'right' : 'left';
    const away = dist > 0 ? 'left' : 'right';

    if (ai.blockHold > 0) { ai.blockHold--; it[away] = true; me.inputAway = true; return it; }
    me.inputAway = false;

    // React to a starting attack nearby.
    if (foe.state === 'attack' && adist < 190 && this.rng() < 0.30) { ai.blockHold = 14; it[away] = true; me.inputAway = true; return it; }

    if (ai.think <= 0) {
      ai.think = 9 + Math.floor(this.rng() * 8);
      const r = this.rng();
      if (adist > 330) ai.plan = r < 0.72 ? 'approach' : (me.cooldown <= 0 ? 'shoot' : 'approach');
      else if (adist > 150) ai.plan = r < 0.8 ? 'approach' : (r < 0.9 ? 'jumpin' : 'wait');
      else ai.plan = r < 0.62 ? 'strike' : (r < 0.78 ? 'retreat' : 'crouchstrike');
    }
    switch (ai.plan) {
      case 'approach': it[toward] = true; break;
      case 'retreat': it[away] = true; break;
      case 'jumpin': it[toward] = true; if (me.grounded) it.jump = true; else if (adist < 130) it.light = true; break;
      case 'shoot': if (me.cooldown <= 0) it.special = true; else it[toward] = true; break;
      case 'strike': {
        if (adist > 105) { it[toward] = true; break; }
        const r = this.rng();
        if (r < 0.5) it.light = true; else if (r < 0.82) it.heavy = true; else it.light = true;
        ai.think = 14;
        break;
      }
      case 'crouchstrike': it.crouch = true; if (adist <= 100) it.light = true; break;
      default: break;
    }
    return it;
  }
}
