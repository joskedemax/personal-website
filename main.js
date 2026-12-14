(() => {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function el(name, attrs, parent) {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  // A damped spring: gives the needle and the knob their slight analog overshoot.
  function spring(stiffness, damping) {
    return {
      x: 0, v: 0, target: 0,
      step(dt) {
        if (reduce) { this.x = this.target; this.v = 0; return; }
        const a = -stiffness * (this.x - this.target) - damping * this.v;
        this.v += a * dt;
        this.x += this.v * dt;
      },
    };
  }

  /* ---------------------------------------------------------------- dial */
  const dial = $('dial');
  const rings = [];
  let bubble;
  const bubbleX = spring(110, 11), bubbleY = spring(110, 11);
  (function buildDial() {
    el('circle', { class: 'hit', r: 300 }, dial);

    // A: tick scale with degree numerals, read against the fixed pointer.
    const a = el('g', {}, dial);
    for (let i = 0; i < 180; i++) {
      const major = i % 15 === 0;
      const len = major ? 24 : i % 5 === 0 ? 14 : 7;
      el('line', {
        class: 'hair' + (major || i % 5 === 0 ? '' : ' soft'),
        x1: 0, y1: -290, x2: 0, y2: -290 + len, transform: `rotate(${i * 2})`,
      }, a);
      if (major) {
        const t = el('text', {
          'font-size': 11, 'text-anchor': 'middle', 'letter-spacing': 1,
          transform: `rotate(${i * 2}) translate(0 -250)`,
        }, a);
        t.textContent = String(i * 2).padStart(3, '0');
      }
    }
    rings.push({ node: a, ratio: 1 });

    // B: the name, running the other way.
    const b = el('g', {}, dial);
    el('circle', { class: 'hair soft', r: 214 }, b);
    el('path', { id: 'dial-path', d: 'M0,-188 A188,188 0 1,1 -0.01,-188', fill: 'none' }, b);
    const txt = el('text', { 'font-size': 12.5, textLength: 1174, lengthAdjust: 'spacing' }, b);
    const tp = el('textPath', { href: '#dial-path' }, txt);
    tp.textContent = 'JORIS VAN GENECHTEN · CALL ME JOS · '.repeat(3);
    rings.push({ node: b, ratio: -0.55 });

    // C: three long arcs and a fine dotted track.
    const c = el('g', {}, dial);
    el('circle', { class: 'hair', r: 150, 'stroke-dasharray': '214.16 100' }, c);
    el('circle', { class: 'hair soft', r: 138, 'stroke-dasharray': '1 7.03' }, c);
    rings.push({ node: c, ratio: 1.7 });

    // D: a small orbit carrying the signal dot.
    const d = el('g', {}, dial);
    el('circle', { class: 'hair soft', r: 92 }, d);
    el('line', { class: 'hair', x1: 0, y1: 84, x2: 0, y2: 100 }, d);
    el('circle', { class: 'sig', r: 5.5, cy: -92 }, d);
    rings.push({ node: d, ratio: -3.1 });

    // Fixed parts: centre cross and the pointer the scale is read against.
    el('line', { class: 'hair', x1: -16, y1: 0, x2: 16, y2: 0 }, dial);
    el('line', { class: 'hair', x1: 0, y1: -16, x2: 0, y2: 16 }, dial);
    el('polygon', { class: 'sig', points: '-320,-8 -320,8 -298,0' }, dial);

    // A bubble, like the one in a spirit level, that leans toward the pointer.
    el('circle', { class: 'hair', r: 26 }, dial);
    bubble = el('circle', { class: 'sig', r: 6.5 }, dial);
  })();

  /* --------------------------------------------------------------- gauge */
  const gaugeLabel = $('gauge-label');
  const sections = [...document.querySelectorAll('[data-section]')];
  const needle = spring(140, 13);
  const grow = spring(150, 18);            // 0 = just the small gauge in the button, 1 = the ring out around it

  // The gauge in the corner is the menu button. Opened, the button itself becomes the menu: its
  // outline grows into a ring with the section names on it, most of it off the screen, and only
  // the label and the hand are left in the corner. The orange hand does not move: you turn the
  // ring until the section you want sits under it. The page stays still while you turn, so nothing
  // races past behind the ring; it travels there once, when you let go.
  const SWEEP = 100;                       // the small gauge runs from -100 to +100 degrees
  const HOLD = -45;                        // where the fixed hand points while the ring is out
  const STEP = 30;                         // degrees of ring between two sections
  const R = 132;                           // radius of the ring
  const PIVOT = 171;                       // the gauge's centre inside the 200-wide drawing
  const STUB = 13.6;                       // length of the needle while it is the small gauge
  const HUB = 29;                          // from the gauge's centre to the edge of the button: half the button's height
  const count = sections.length;
  const root = document.documentElement;
  const dock = $('dock');
  const field = document.querySelector('.field');
  const fan = $('fan');
  const gauge = $('gauge');
  const menuButton = $('menu-button');
  const tops = sections.map(() => 0);      // where each section starts on the page, refreshed every frame
  const menuNames = [];
  let pos = 0;                             // where the page is, counted in sections: 2.5 is halfway from the third to the fourth
  let face, stub, ring, hand, bead, shell, shellEdge, chrome = -1, drawn = '', menuOpen = false, menuDrag = null, closeTimer = 0;
  let settle = null;                       // the section the menu just sent the page to, held until the page gets there
  let swallow = false;                     // a tap that only closed the menu must not also press what is under it

  (function buildGauge() {
    face = el('g', {}, gauge);
    el('path', { class: 'hair', d: arc(16.5, -SWEEP, SWEEP) }, face);
    for (let i = 0; i < count; i++) {
      el('line', { class: 'tick', x1: 0, y1: -16.5, x2: 0, y2: -13.2, transform: `rotate(${-SWEEP + (2 * SWEEP * i) / (count - 1)})` }, face);
    }
    stub = el('line', { class: 'needle', x1: 0, y1: 3.5, x2: 0, y2: -STUB }, gauge);
    el('circle', { class: 'pin', r: 1.8 }, gauge);
  })();

  // The ring is drawn with the first section at the top; turning the whole group brings another one under the hand.
  (function buildRing() {
    const defs = el('defs', {}, fan);
    const g = el('g', { transform: `translate(${PIVOT} ${PIVOT})` }, fan);
    // No plate behind the ring. Each line only carries a thin edge in the colour of the page,
    // invisible on the bare page, so it still reads where it crosses a photo or a line of text.
    // The shell is the button's own outline: a pill when shut, the ring when open, set every frame.
    shellEdge = el('rect', { class: 'edge' }, g);
    shell = el('rect', { class: 'hair' }, g);
    hand = el('line', { class: 'needle', x1: 0, y1: 0, x2: 0, y2: -STUB }, g);
    ring = el('g', {}, g);
    const steps = (count - 1) * 5;
    for (let i = 0; i < count; i++) el('line', { class: 'edge', x1: 0, y1: -R, x2: 0, y2: -(R - 11), transform: `rotate(${i * STEP})` }, ring);
    for (let k = 0; k <= steps; k++) {
      const major = k % 5 === 0;
      el('line', { class: major ? 'tick' : 'tick minor', x1: 0, y1: -R, x2: 0, y2: major ? -(R - 11) : -(R - 5),
        transform: `rotate(${((k * STEP) / 5).toFixed(2)})` }, ring);
    }
    sections.forEach((s, i) => {
      el('path', { id: `ring-arc-${i}`, d: arc(R + 8, i * STEP - 14, i * STEP + 14) }, defs);
      const text = el('text', { class: 'name' }, ring);
      el('textPath', { href: `#ring-arc-${i}`, startOffset: '50%' }, text).textContent = s.dataset.section.toUpperCase();
      menuNames.push(text);
    });
    bead = el('circle', { class: 'bead', r: 0 }, g);
  })();

  function posFromY(y) {
    let i = 0;
    while (i < count - 1 && y >= tops[i + 1]) i++;
    if (i >= count - 1) return count - 1;
    return i + clamp((y - tops[i]) / Math.max(1, tops[i + 1] - tops[i]), 0, 1);
  }
  function goSection(i) {
    i = clamp(i, 0, count - 1);
    settle = { to: i, until: performance.now() + 2600 };
    scrollTo(0, tops[i]);
  }

  function setMenu(open, refocus) {
    clearTimeout(closeTimer);
    menuOpen = open;
    dock.classList.toggle('open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    if (refocus) menuButton.focus({ preventScroll: true });
  }
  function markMenu(name) {
    sections.forEach((s, i) => menuNames[i].classList.toggle('on', s.dataset.section === name));
  }
  // Pointer -> angle around the gauge's centre, and distance from it in drawing units.
  function ringPoint(e) {
    const r = fan.getBoundingClientRect();
    const u = r.width / 200;
    const dx = e.clientX - (r.left + PIVOT * u);
    const dy = e.clientY - (r.top + PIVOT * u);
    return { a: (Math.atan2(dx, -dy) * 180) / Math.PI, d: Math.hypot(dx, dy) / u };
  }
  menuButton.addEventListener('click', () => setMenu(!menuOpen));
  fan.addEventListener('pointerdown', (e) => {
    if (e.button || !menuOpen) return;
    clearTimeout(closeTimer);
    try { fan.setPointerCapture(e.pointerId); } catch (_) {}
    menuDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, pos: needle.x, a: ringPoint(e).a, t: performance.now(), v: 0 };
  });
  fan.addEventListener('pointermove', (e) => {
    if (!menuDrag || e.pointerId !== menuDrag.id) return;
    if (!menuDrag.moved) {
      if (Math.hypot(e.clientX - menuDrag.x, e.clientY - menuDrag.y) < 6) return;
      menuDrag.moved = true;
      menuDrag.pos = clamp(needle.x, 0, count - 1);    // pick the ring up exactly where it is
      settle = null;
    }
    const q = ringPoint(e);
    if (q.d < 22) return;                              // too close to the centre to tell which way it turns
    // The ring turns with your finger: clockwise brings earlier sections under the hand.
    const turned = ((q.a - menuDrag.a + 540) % 360) - 180;
    const now = performance.now();
    const before = menuDrag.pos;
    menuDrag.pos = clamp(before - turned / STEP, 0, count - 1);
    menuDrag.v = menuDrag.v * 0.6 + ((menuDrag.pos - before) / Math.max(0.008, (now - menuDrag.t) / 1000)) * 0.4;
    menuDrag.a = q.a;
    menuDrag.t = now;
  });
  const menuRelease = (e) => {
    if (!menuDrag || e.pointerId !== menuDrag.id) return;
    const g = menuDrag;
    menuDrag = null;
    if (g.moved) {
      // Let go: the ring carries on a little if you flicked it, settles on the nearest section,
      // and only then does the page go there.
      const carry = e.type === 'pointerup' && performance.now() - g.t < 90 ? clamp(g.v * 0.14, -1.4, 1.4) : 0;
      goSection(Math.round(g.pos + carry));
      return;
    }
    if (e.type === 'pointercancel') return;
    const q = ringPoint(e);
    const i = Math.round(needle.x + (q.a - HOLD) / STEP);   // the section whose name is under the tap
    if (q.d < R - 30 || q.d > R + 32 || i < 0 || i > count - 1) { setMenu(false); return; }   // a tap off the ring closes it
    goSection(i);
    closeTimer = setTimeout(() => setMenu(false), 800);
  };
  fan.addEventListener('pointerup', menuRelease);
  fan.addEventListener('pointercancel', menuRelease);
  // A finger on the ring belongs to the ring alone: the browser must not scroll, zoom or select
  // the page under it, whatever it makes of touch-action.
  for (const type of ['touchstart', 'touchmove']) {
    fan.addEventListener(type, (e) => { if (menuOpen && e.cancelable) e.preventDefault(); }, { passive: false });
  }
  // A tap beside the open menu closes it and does nothing else: the link or button under that
  // tap is not pressed as well. Starting to scroll there still scrolls.
  document.addEventListener('pointerdown', (e) => {
    swallow = false;
    if (!e.target.closest('.dock')) {
      settle = null;
      if (menuOpen) { setMenu(false); swallow = true; }
    }
  }, true);
  for (const type of ['pointerup', 'pointercancel']) {
    document.addEventListener(type, () => { if (swallow) setTimeout(() => { swallow = false; }, 400); }, true);
  }
  document.addEventListener('click', (e) => {
    if (!swallow) return;
    swallow = false;
    if (!e.target.closest('.dock')) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  addEventListener('wheel', () => { settle = null; }, { passive: true });
  // While it is open the arrow keys step from section to section, wherever the focus is.
  document.addEventListener('keydown', (e) => {
    if (!menuOpen || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') { setMenu(false, true); return; }
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const from = settle ? settle.to : Math.round(pos);
    goSection(e.key === 'Home' ? 0 : e.key === 'End' ? count - 1 : from + step);
  });
  markMenu(sections[0].dataset.section);

  function arc(r, from, to) {
    const p = (deg) => {
      const t = ((deg - 90) * Math.PI) / 180;
      return `${(r * Math.cos(t)).toFixed(2)},${(r * Math.sin(t)).toFixed(2)}`;
    };
    return `M${p(from)} A${r},${r} 0 ${to - from > 180 ? 1 : 0},1 ${p(to)}`;
  }

  /* ---------------------------------------------------------------- knob */
  const HOBBIES = ['love to travel.', 'mountainbike.', 'climb.', 'ski & snowboard.', 'run marathons.', 'make music.'];
  const DETENTS = [-125, -75, -25, 25, 75, 125];
  const knob = $('knob');
  const hobby = $('hobby');
  const buttons = [...document.querySelectorAll('#detents button')];
  const knobSpring = spring(230, 15);
  let knobCap, nums = [], dots = [], selected = -1, swapTimer = 0;

  (function buildKnob() {
    el('path', { class: 'hair', d: arc(112, -125, 125), opacity: 0.5 }, knob);
    DETENTS.forEach((a, i) => {
      dots.push(el('circle', { class: 'dot', r: 2.5, cy: -112, transform: `rotate(${a})` }, knob));
      const t = ((a - 90) * Math.PI) / 180;
      const n = el('text', { class: 'num', x: 134 * Math.cos(t), y: 134 * Math.sin(t) }, knob);
      n.textContent = String(i + 1);
      nums.push(n);
    });
    el('circle', { class: 'cap', r: 92 }, knob);
    knobCap = el('g', {}, knob);
    for (let i = 0; i < 48; i++) {
      el('line', { class: 'knurl', x1: 0, y1: -92, x2: 0, y2: -85, transform: `rotate(${i * 7.5})` }, knobCap);
    }
    el('circle', { class: 'hair', r: 70, opacity: 0.5 }, knobCap);
    el('line', { class: 'pointer', x1: 0, y1: -34, x2: 0, y2: -78 }, knobCap);
    knobSpring.x = knobSpring.target = DETENTS[0];
  })();

  function select(i, fromDrag) {
    i = clamp(i, 0, DETENTS.length - 1);
    if (!fromDrag) knobSpring.target = DETENTS[i];
    if (i === selected) return;
    selected = i;
    if (fromDrag) { try { navigator.vibrate && navigator.vibrate(4); } catch (err) { /* no haptics */ } }
    nums.forEach((n, k) => n.classList.toggle('on', k === i));
    dots.forEach((n, k) => n.classList.toggle('on', k === i));
    buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    knob.setAttribute('aria-valuenow', String(i + 1));
    knob.setAttribute('aria-valuetext', HOBBIES[i].replace('.', ''));
    clearTimeout(swapTimer);
    if (reduce) { hobby.textContent = HOBBIES[i]; return; }
    hobby.classList.add('swap');
    swapTimer = setTimeout(() => {
      hobby.textContent = HOBBIES[i];
      hobby.classList.remove('swap');
    }, 150);
  }
  const nearest = (angle) => DETENTS.reduce((best, a, i) => (Math.abs(a - angle) < Math.abs(DETENTS[best] - angle) ? i : best), 0);

  let drag = null;
  function pointerAngle(e) {
    const r = knob.getBoundingClientRect();
    return (Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180) / Math.PI;
  }
  knob.addEventListener('pointerdown', (e) => {
    knob.setPointerCapture(e.pointerId);
    drag = { last: pointerAngle(e), moved: 0, x: e.clientX, y: e.clientY };
  });
  knob.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const a = pointerAngle(e);
    let d = a - drag.last;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    drag.last = a;
    drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
    if (drag.moved < 5) return;
    knobSpring.x = clamp(knobSpring.x + d, -140, 140);
    knobSpring.target = knobSpring.x;
    knobSpring.v = 0;
    select(nearest(knobSpring.x), true);
  });
  const release = () => {
    if (!drag) return;
    const tapped = drag.moved < 5;
    drag = null;
    if (tapped) select((selected + 1) % DETENTS.length);
    else knobSpring.target = DETENTS[nearest(knobSpring.x)];
  };
  knob.addEventListener('pointerup', release);
  knob.addEventListener('pointercancel', release);
  knob.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (e.key === 'Home') select(0);
    else if (e.key === 'End') select(DETENTS.length - 1);
    else if (step) select(selected + step);
    else return;
    e.preventDefault();
  });
  buttons.forEach((b, i) => b.addEventListener('click', () => select(i)));
  select(0);
  hobby.classList.remove('swap');
  hobby.textContent = HOBBIES[0];
  clearTimeout(swapTimer);

  /* --------------------------------------------------------------- reels */
  const reels = $('reels');
  const reelNodes = [];
  let reelSpeed = 22;
  (function buildReels() {
    el('path', { class: 'hair', d: 'M100,150 L300,150' }, reels);
    [[100, 26], [300, 12]].forEach(([cx, wound]) => {
      const g = el('g', { transform: `translate(${cx} 80)` }, reels);
      el('circle', { class: 'tape', r: 30 + wound / 2, 'stroke-width': wound }, g);
      el('circle', { class: 'hair', r: 70 }, g);
      const spin = el('g', {}, g);
      for (let i = 0; i < 3; i++) {
        el('line', { class: 'hair', x1: 0, y1: -18, x2: 0, y2: -66, transform: `rotate(${i * 120})` }, spin);
        el('circle', { class: 'hair', r: 9, cy: -44, transform: `rotate(${i * 120 + 60})` }, spin);
      }
      el('circle', { class: 'hub', r: 18 }, spin);
      el('circle', { class: 'sig', r: 3, cy: -10 }, spin);
      reelNodes.push(spin);
    });
  })();

  const loadBtn = $('load-player');
  loadBtn.addEventListener('click', () => {
    const box = $('player');
    const frame = document.createElement('iframe');
    frame.title = 'SoundCloud player: joskedemax';
    frame.allow = 'autoplay';
    frame.loading = 'lazy';
    frame.src = 'https://w.soundcloud.com/player/?url=' + encodeURIComponent('https://soundcloud.com/joskedemax') +
      '&color=%23e95c20&auto_play=false&hide_related=true&show_comments=false&show_reposts=false&show_teaser=false&visual=false';
    box.appendChild(frame);
    box.hidden = false;
    loadBtn.hidden = true;
    reelSpeed = 110;
  });

  /* ---------------------------------------------------------- frame loop */
  const scale = $('scale');
  const tilts = [...document.querySelectorAll('.tilt')].map((node) => ({ node, dir: Number(node.dataset.dir) || 1 }));
  const IDLE = 5;            // deg/s the dial drifts when nothing happens
  let angle = 0, omega = IDLE, sway = 0, reelAngle = 0;
  let lastY = scrollY, lastT = performance.now(), current = '', wasOnField = null;

/* ------------------------------------------------------ balloon string */
  // Each work entry is a knot on one string. Knots pull on their neighbours,
  // so a nudge anywhere travels along the string and dies out.
  const track = document.querySelector('.track');
  const stops = [...track.querySelectorAll('.stop')];
  const RAIL = 12, KNOT_Y = 20.5, N = stops.length;
  const ropeX = new Array(N + 1).fill(0), ropeV = new Array(N + 1).fill(0), ropeY = new Array(N + 1).fill(0);
  const stringSvg = el('svg', { class: 'string', 'aria-hidden': 'true' });
  track.prepend(stringSvg);
  const stringPath = el('path', { class: 'hair' }, stringSvg);
  const knots = stops.map(() => el('circle', { class: 'knot', r: 3 }, stringSvg));
  const weight = el('circle', { class: 'knot', r: 2 }, stringSvg);
  const balloon = el('g', {}, stringSvg);
  el('ellipse', { class: 'sig', rx: 22, ry: 27, cy: -33 }, balloon);
  el('polygon', { class: 'sig', points: '-4.5,0 4.5,0 0,-7' }, balloon);
  el('path', { class: 'shine', d: 'M-12,-44 A15,19 0 0 1 -3,-53' }, balloon);

  function measureRope() {
    ropeY[0] = 70;
    stops.forEach((s, i) => { ropeY[i + 1] = s.offsetTop + KNOT_Y; });
  }
  measureRope();
  if ('ResizeObserver' in window) new ResizeObserver(measureRope).observe(track);

  function stepRope(dt, vel, t) {
    if (!reduce) {
      for (let i = 0; i <= N; i++) {
        const lift = i === 0 ? 1.8 : 1;                       // the balloon catches more air
        const breeze = (5 * Math.sin(t * 0.7 + i * 0.9) + 2.5 * Math.sin(t * 1.3 + i * 1.7)) * lift;
        const left = i > 0 ? ropeX[i - 1] : ropeX[i], right = i < N ? ropeX[i + 1] : ropeX[i];
        const a = 6 * (breeze - ropeX[i]) + 34 * (left + right - 2 * ropeX[i]) - 3 * ropeV[i]
                  - vel * 0.014 * (1.4 - i / (N + 1));       // scrolling drags the top most
        ropeV[i] += a * dt;
      }
      for (let i = 0; i <= N; i++) ropeX[i] = clamp(ropeX[i] + ropeV[i] * dt, -30, 30);
    }
    const bob = reduce ? 0 : 3 * Math.sin(t * 0.9);
    const pts = ropeX.map((x, i) => [RAIL + x, ropeY[i] + (i === 0 ? bob : 0)]);
    const tail = [RAIL + ropeX[N] + (ropeX[N] - ropeX[N - 1]) * 0.8, ropeY[N] + 30];
    pts.push(tail);
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {                // Catmull-Rom, so the line passes through every knot
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)}`
         + ` ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)}`
         + ` ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    stringPath.setAttribute('d', d);
    balloon.setAttribute('transform', `translate(${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}) rotate(${clamp((ropeX[0] - ropeX[1]) * 0.9, -14, 14).toFixed(1)})`);
    weight.setAttribute('cx', tail[0].toFixed(1)); weight.setAttribute('cy', tail[1].toFixed(1));
    stops.forEach((s, i) => {
      const x = ropeX[i + 1];
      knots[i].setAttribute('cx', (RAIL + x).toFixed(1)); knots[i].setAttribute('cy', ropeY[i + 1].toFixed(1));
      s.style.transform = `translateX(${x.toFixed(2)}px) rotate(${clamp((ropeX[i] - x) * 0.09, -1.6, 1.6).toFixed(2)}deg)`;
    });
  }
  // Brushing past the string with the pointer plucks the nearest knot.
  track.addEventListener('pointermove', (e) => {
    if (reduce || !e.movementX) return;
    const r = track.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    if (px > 140) return;
    let best = 0;
    for (let i = 1; i <= N; i++) if (Math.abs(ropeY[i] - py) < Math.abs(ropeY[best] - py)) best = i;
    ropeV[best] = clamp(ropeV[best] + e.movementX * 5, -260, 260);
  }, { passive: true });
  stops.forEach((s, i) => s.addEventListener('pointerenter', () => {
    if (!reduce) ropeV[i + 1] += (ropeX[i + 1] > 0 ? -1 : 1) * 70;
  }));

  // Grab the dial and spin it; let go and it coasts.
  let spin = null;
  const dialCentre = () => { const r = dial.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; };
  const dialAngle = (e) => { const [cx, cy] = dialCentre(); return (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI; };
  dial.addEventListener('pointerdown', (e) => {
    dial.setPointerCapture(e.pointerId);
    spin = { last: dialAngle(e), t: performance.now(), w: 0 };
  });
  dial.addEventListener('pointermove', (e) => {
    if (!spin) return;
    const a = dialAngle(e), t = performance.now();
    let d = a - spin.last;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    spin.w = spin.w * 0.6 + (d / Math.max(0.004, (t - spin.t) / 1000)) * 0.4;
    spin.last = a; spin.t = t;
    angle += d;
  });
  const letGo = () => {
    if (!spin) return;
    omega = performance.now() - spin.t < 120 ? clamp(spin.w, -900, 900) : 0;
    spin = null;
  };
  dial.addEventListener('pointerup', letGo);
  dial.addEventListener('pointercancel', letGo);
  addEventListener('pointermove', (e) => {
    const [cx, cy, w] = dialCentre();
    const dx = e.clientX - cx, dy = e.clientY - cy, dist = Math.hypot(dx, dy) || 1;
    const reach = Math.min(17, dist / (w / 644) / 18);   // in dial units, capped inside the ring
    bubbleX.target = (dx / dist) * reach;
    bubbleY.target = (dy / dist) * reach;
  }, { passive: true });

    function frame(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000) || 0.016;
    lastT = now;
    const y = scrollY;
    const vel = (y - lastY) / dt;      // px/s, signed
    lastY = y;

    // Flywheel: scrolling or a flick pushes it, friction eases it back to its idle drift.
    if (!reduce && !spin) {
      const friction = Math.abs(vel) > 1 ? 2.6 : 1.1;
      omega += (IDLE + vel * 0.2 - omega) * (1 - Math.exp(-dt * friction));
      angle += omega * dt;
    }
    rings.forEach((r) => { r.node.style.transform = `rotate(${(angle * r.ratio).toFixed(3)}deg)`; });
    scale.style.backgroundPositionX = `${(-angle * 2.4).toFixed(2)}px`;
    bubbleX.step(dt); bubbleY.step(dt);
    bubble.style.transform = `translate(${bubbleX.x.toFixed(2)}px, ${bubbleY.x.toFixed(2)}px)`;

    if (!reduce) {
      sway += (clamp(vel * 0.0022, -3.2, 3.2) - sway) * (1 - Math.exp(-dt * 4));
      tilts.forEach((t) => { t.node.style.transform = `rotate(${(sway * t.dir).toFixed(3)}deg)`; });

      reelAngle += reelSpeed * dt;
      reelNodes.forEach((n) => { n.style.transform = `rotate(${reelAngle.toFixed(2)}deg)`; });
    }

    // Scroll gauge.
    // The needle points at the section you are in; between two ticks it is partway to the next one.
    const max = Math.max(0, root.scrollHeight - innerHeight);
    let name = sections[0].dataset.section;
    sections.forEach((s, i) => {
      const top = s.getBoundingClientRect().top;
      tops[i] = i ? Math.min(max, Math.round(top + y)) : 0;
      if (top < innerHeight * 0.45) name = s.dataset.section;
    });
    pos = posFromY(y);
    // The ring shows where the page is, except while you hold it or while the page is still on
    // its way to the section you chose: then it shows your choice, and so does the label.
    if (settle && (Math.abs(pos - settle.to) < 0.02 || now > settle.until)) settle = null;
    if (menuDrag && menuDrag.moved) { needle.x = needle.target = menuDrag.pos; needle.v = 0; name = sections[Math.round(menuDrag.pos)].dataset.section; }
    else if (settle) { needle.target = settle.to; needle.step(dt); name = sections[settle.to].dataset.section; }
    else { needle.target = pos; needle.step(dt); }
    grow.target = menuOpen ? 1 : 0;
    grow.step(dt);
    const g = grow.x, wide = menuButton.offsetWidth;
    const state = `${g.toFixed(4)} ${needle.x.toFixed(4)} ${wide}`;
    if (state !== drawn) {                 // nothing is touched on the frames where nothing moved
      drawn = state;
      const open = clamp(g, 0, 1), at = needle.x / (count - 1);
      // Closed, the needle reads the small gauge. Open, it swings to its fixed place and reaches out
      // to the ring, and from then on it is the ring that turns.
      const handAngle = (-SWEEP + 2 * SWEEP * at) * (1 - open) + HOLD * open;
      const handReach = STUB + (R - 15 - STUB) * Math.max(0, g);
      const turn = `rotate(${handAngle.toFixed(2)})`;
      stub.setAttribute('transform', turn);
      face.style.opacity = (1 - clamp(g * 2.5, 0, 1)).toFixed(3);
      fan.style.visibility = g > 0.004 ? 'visible' : 'hidden';
      hand.setAttribute('transform', turn);
      hand.setAttribute('y2', (-handReach).toFixed(2));
      bead.setAttribute('transform', `${turn} translate(0 ${(-handReach).toFixed(2)})`);
      bead.setAttribute('r', (3.5 * open).toFixed(2));
      // The button's outline grows from the pill into the ring, and the marks and names ride out on it.
      const out = Math.max(0, g);
      const half = HUB + (R - HUB) * out;
      const left = wide - HUB + (R - (wide - HUB)) * out;
      for (const node of [shellEdge, shell]) {
        node.setAttribute('x', (-left).toFixed(2));
        node.setAttribute('y', (-half).toFixed(2));
        node.setAttribute('width', (left + half).toFixed(2));
        node.setAttribute('height', (2 * half).toFixed(2));
        node.setAttribute('rx', half.toFixed(2));
        node.style.opacity = clamp(g * 8, 0, 1).toFixed(3);
      }
      const plate = (1 - clamp(g * 8, 0, 1)).toFixed(3);   // the button's own frosted plate lets go as the outline takes over
      if (plate !== chrome) { chrome = plate; dock.style.setProperty('--chrome', plate); }
      ring.setAttribute('transform', `rotate(${(HOLD - STEP * needle.x - 30 * (1 - g)).toFixed(2)}) scale(${(half / R).toFixed(4)})`);
      ring.style.opacity = clamp(g * 1.6, 0, 1).toFixed(3);
    }
    // Over the orange field the ring takes the field's own ink and white marks.
    const onField = field.getBoundingClientRect().bottom > innerHeight - 100;
    if (onField !== wasOnField) { wasOnField = onField; dock.classList.toggle('on-field', onField); }
    if (name !== current) { current = name; gaugeLabel.textContent = name; markMenu(name); }

    // Knob.
    if (!drag) knobSpring.step(dt);
    knobCap.style.transform = `rotate(${knobSpring.x.toFixed(2)}deg)`;

    stepRope(dt, vel, now / 1000);

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
