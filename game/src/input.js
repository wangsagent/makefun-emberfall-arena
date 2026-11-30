// Keyboard input: a held-set plus a pressed-this-frame set, fed by window events.
// The game reads intent per fighter from a control map (see config.js), so the same
// code drives a human on either side or, in 1P mode, only player 1.

export class Input {
  constructor() {
    this.held = new Set();
    this.pressed = new Set();
    this.anyPressed = new Set();
    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Slash'].includes(e.code)) e.preventDefault();
      if (!e.repeat) { this.pressed.add(e.code); this.anyPressed.add(e.code); }
      this.held.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => this.held.clear());
  }
  // Call once at the end of each fixed update.
  endFrame() { this.pressed.clear(); }
  endRender() { this.anyPressed.clear(); }
  down(code) { return this.held.has(code); }
  hit(code) { return this.pressed.has(code); }
  anyHit(...codes) { return codes.some((c) => this.pressed.has(c)); }
}

// Per-fighter intent for one frame, from a control map.
export function intent(input, map, alt = {}) {
  const light = alt.light ?? map.light, heavy = alt.heavy ?? map.heavy, special = alt.special ?? map.special;
  return {
    left: input.down(map.left),
    right: input.down(map.right),
    jump: input.hit(map.jump),
    crouch: input.down(map.crouch),
    light: input.hit(light) || (alt.light ? input.hit(map.light) : false),
    heavy: input.hit(heavy) || (alt.heavy ? input.hit(map.heavy) : false),
    special: input.hit(special) || (alt.special ? input.hit(map.special) : false),
    tapLeft: input.hit(map.left),
    tapRight: input.hit(map.right),
  };
}
