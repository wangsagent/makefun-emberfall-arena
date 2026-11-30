// Emberfall Arena — shared constants: stage geometry, timing and the two fighters' move data.
// Everything the game needs is in these files; it loads no library, image, sound or font.

export const W = 1280;
export const H = 720;
export const GROUND = 604;          // y of the rooftop floor the fighters stand on
export const STAGE_MIN = 70;        // left wall
export const STAGE_MAX = 1210;      // right wall
export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;

// Move data. Frames are 1/60 s steps. `band` is the vertical band the move hits in:
// 'mid' whiffs over a crouching opponent's low profile only for light pokes; 'low' must be blocked crouching.
export const MOVES = {
  light:  { startup: 5,  active: 4, recovery: 11, range: 92,  dmg: 5, chip: 1, kb: 130, stun: 13, blockstun: 8,  band: 'mid', push: 26 },
  heavy:  { startup: 12, active: 5, recovery: 19, range: 104, dmg: 9, chip: 2, kb: 260, stun: 19, blockstun: 12, band: 'mid', push: 44, launch: 150 },
  low:    { startup: 7,  active: 4, recovery: 13, range: 88,  dmg: 4, chip: 1, kb: 110, stun: 12, blockstun: 8,  band: 'low', push: 22 },
  air:    { startup: 6,  active: 8, recovery: 10, range: 92,  dmg: 6, chip: 1, kb: 200, stun: 15, blockstun: 9,  band: 'mid', push: 34 },
  special:{ startup: 13, active: 1, recovery: 22, range: 0,   dmg: 0, chip: 0, kb: 0,   stun: 0,  blockstun: 0,  band: 'mid', push: 0 },
};
export const PROJECTILE = { speed: 520, dmg: 7, chip: 1, kb: 190, stun: 15, blockstun: 10, cooldown: 55 };

// The two fighters. Same skeleton, different silhouettes, palettes, speed and weight.
export const CHARACTERS = [
  {
    id: 'kael', name: 'KAEL', title: 'THE EMBERBLADE',
    walk: 268, jump: 790, weight: 1.0,
    skin: '#f2b183', hair: '#2b1c34', main: '#d43a2f', dark: '#7e1f24', accent: '#ffb03a', glow: '#ff7a2a',
    weapon: 'blade', projectileName: 'EMBER BOLT',
  },
  {
    id: 'vex', name: 'VEX', title: 'THE STORMFIST',
    walk: 238, jump: 760, weight: 1.12,
    skin: '#c98d64', hair: '#19d3c5', main: '#3157d6', dark: '#1d2f6e', accent: '#35e0ff', glow: '#2ad4ff',
    weapon: 'fists', projectileName: 'ARC SURGE',
  },
];

// Controls. Player 1 on the left hand, player 2 on the right hand of one keyboard.
// Blocking is holding away from the opponent; crouch-blocking guards low moves.
export const KEYS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', crouch: 'KeyS', light: 'KeyJ', heavy: 'KeyK', special: 'KeyL' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', crouch: 'ArrowDown', light: 'Comma', heavy: 'Period', special: 'Slash' },
};
export const ALT_P2 = { light: 'Numpad1', heavy: 'Numpad2', special: 'Numpad3' };
