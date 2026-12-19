/* The story hangs on one string. This is the sun that says where you are in it: it hangs at four tenths of the screen,
   stays on the string of the part that is there, and steps aside for the radar, which has a sun of its own.
   It moves like the light switch: it lags a little and swings out. */
(() => {
  'use strict';
  const here = document.getElementById('here'), tales = [...document.querySelectorAll('.tale')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let y = 0, v = 0, size = 0, before = performance.now();
  requestAnimationFrame(function tick(ms) {
    const dt = Math.min(0.032, (ms - before) / 1000) || 0.016; before = ms;
    const at = innerHeight * 0.4;
    let target = null;
    for (const t of tales) {
      const r = t.getBoundingClientRect();
      if (r.top <= at && r.bottom >= at) { target = at; break; }
    }
    const first = tales[0].getBoundingClientRect();
    if (target === null && first.top > at && first.top < innerHeight) target = first.top + 62;   // the story has not reached the sun yet: it waits at the top of the string
    if (target !== null) {
      if (reduce || size < 0.02) { y = target; v = 0; }
      else for (let i = 0; i < 4; i++) { const h = dt / 4; v += (-260 * (y - target) - 18 * v) * h; y += v * h; }
    }
    size += ((target === null ? 0 : 1) - size) * Math.min(1, dt * (reduce ? 60 : 12));
    here.style.transform = `translate(0, ${(y - 13).toFixed(1)}px) scale(${size.toFixed(3)})`;
    requestAnimationFrame(tick);
  });
})();
