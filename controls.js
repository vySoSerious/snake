// Clockwise from east. Rejecting a reversal is the simulation's job.
const arrows = ['arrowright', 'arrowdown', 'arrowleft', 'arrowup'];
const letters = ['d', 's', 'a', 'w'];

export function controls(surface, turn, toggle, pause, mute, tap) {
  // Pointer clicks shouldn't steal the next Space from gameplay. Keep Tab navigation native.
  document.querySelector('main').addEventListener(
    'click',
    (event) => {
      if (event.detail) event.target.closest('button')?.blur();
    },
    true,
  );

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey || document.querySelector('dialog[open]')) return;
    const key = event.key.toLowerCase();
    const direction = Math.max(arrows.indexOf(key), letters.indexOf(key));
    if (direction === -1 && ![' ', 'enter', 'p', 'escape', 'm'].includes(key)) return;
    if ([' ', 'enter'].includes(key) && event.target.matches('button:focus-visible')) return;
    event.preventDefault();
    if (event.repeat) return;
    if (direction !== -1) turn(direction);
    else if (key === 'escape') pause();
    else if (key === 'm') mute();
    else toggle();
  });

  let finger;
  surface.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    surface.setPointerCapture(event.pointerId);
    finger = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });

  // Start a new stroke at each change of direction, without requiring a lift.
  function stroke(event) {
    if (finger?.id !== event.pointerId) return;
    const dx = event.clientX - finger.x;
    const dy = event.clientY - finger.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
    const direction = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3;
    if (direction !== finger.last) turn(direction);
    finger = { id: event.pointerId, x: event.clientX, y: event.clientY, last: direction };
  }
  surface.addEventListener('pointermove', stroke);
  surface.addEventListener('pointerup', (event) => {
    if (finger?.id !== event.pointerId) return;
    stroke(event);
    if (finger.last == null) tap();
    finger = null;
  });
  surface.addEventListener('lostpointercapture', () => {
    finger = null;
  });
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
}
