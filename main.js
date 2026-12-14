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
  const gauge = $('gauge');
  const gaugeLabel = $('gauge-label');
  const sections = [...document.querySelectorAll('[data-section]')];
  const needle = spring(140, 13);
  let needleNode;
  (function buildGauge() {
    el('path', { class: 'hair', d: arc(30, -120, 120) }, gauge);
    sections.forEach((_, i) => {
      const a = -120 + (240 * i) / (sections.length - 1);
      el('line', { class: 'tick', x1: 0, y1: -30, x2: 0, y2: -24, transform: `rotate(${a})` }, gauge);
    });
    needleNode = el('line', { class: 'needle', x1: 0, y1: 7, x2: 0, y2: -22 }, gauge);
    el('circle', { class: 'pin', r: 3 }, gauge);
  })();

  // The gauge doubles as the menu button. The menu is the same gauge grown large:
  // section names sit around the rim and the needle can be dragged or tapped.
  const SWEEP = 100;                       // the big dial runs from -100 to +100 degrees
  const count = sections.length;
  const root = document.documentElement;
  const menu = $('menu');
  const menuDial = $('menu-dial');
  const menuButton = $('menu-button');
  const bigNeedle = spring(150, 14);
  const tops = sections.map(() => 0);      // where each section starts on the page, refreshed every frame
  const menuNames = [];
  let pos = 0;                             // where the page is, counted in sections: 2.5 is halfway from the third to the fourth
  let bigNeedleNode, menuRead, menuDrag = null, closeTimer = 0, aim = 0, aimAt = 0;

  (function buildMenuDial() {
    const defs = el('defs', {}, menuDial);
    el('path', { class: 'hair', d: arc(102, -SWEEP, SWEEP) }, menuDial);
    const steps = (count - 1) * 5;
    for (let k = 0; k <= steps; k++) {
      const major = k % 5 === 0;
      el('line', { class: major ? 'tick' : 'tick minor', x1: 0, y1: -102, x2: 0, y2: major ? -88 : -96,
        transform: `rotate(${(-SWEEP + (2 * SWEEP * k) / steps).toFixed(2)})` }, menuDial);
    }
    sections.forEach((s, i) => {
      const a = -SWEEP + (2 * SWEEP * i) / (count - 1);
      el('path', { id: `menu-arc-${i}`, d: arc(111, a - 19.5, a + 19.5) }, defs);
      const text = el('text', { class: 'name' }, menuDial);
      el('textPath', { href: `#menu-arc-${i}`, startOffset: '50%' }, text).textContent = s.dataset.section.toUpperCase();
      menuNames.push(text);
    });
    bigNeedleNode = el('g', {}, menuDial);
    el('line', { class: 'needle', x1: 0, y1: 16, x2: 0, y2: -84 }, bigNeedleNode);
    el('circle', { class: 'bead', cy: -84, r: 6.5 }, bigNeedleNode);
    el('circle', { class: 'pin', r: 5 }, menuDial);
    menuRead = el('text', { class: 'read', y: 66 }, menuDial);
    el('text', { class: 'tip', y: 88 }, menuDial).textContent = 'TURN OR TAP';
  })();

  function posFromY(y) {
    let i = 0;
    while (i < count - 1 && y >= tops[i + 1]) i++;
    if (i >= count - 1) return count - 1;
    return i + clamp((y - tops[i]) / Math.max(1, tops[i + 1] - tops[i]), 0, 1);
  }
  function yFromPos(p) {
    const i = Math.min(count - 2, Math.floor(p));
    return tops[i] + (tops[i + 1] - tops[i]) * (p - i);
  }
  const goSection = (i) => scrollTo(0, tops[clamp(i, 0, count - 1)]);

  function setMenu(open, refocus) {
    clearTimeout(closeTimer);
    menu.classList.toggle('open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    if (open) {
      bigNeedle.x = pos - 1.2; bigNeedle.v = 0;         // the needle sweeps up to where you are
      menuDial.focus({ preventScroll: true });
    } else if (refocus) menuButton.focus({ preventScroll: true });
  }
  function markMenu(name) {
    sections.forEach((s, i) => {
      const on = s.dataset.section === name;
      menuNames[i].classList.toggle('on', on);
      if (on) menuDial.setAttribute('aria-valuenow', i + 1);
    });
    menuRead.textContent = name;
    menuDial.setAttribute('aria-valuetext', name);
  }
  // Pointer -> angle on the dial -> position in sections.
  function dialPoint(e) {
    const r = menuDial.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const a = (Math.atan2(dx, -dy) * 180) / Math.PI;
    return { a, d: Math.hypot(dx, dy) / (r.width / 2), p: ((clamp(a, -SWEEP, SWEEP) + SWEEP) / (2 * SWEEP)) * (count - 1) };
  }
  menuButton.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  menuDial.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    clearTimeout(closeTimer);
    try { menuDial.setPointerCapture(e.pointerId); } catch (_) {}
    menuDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, pos };
  });
  menuDial.addEventListener('pointermove', (e) => {
    if (!menuDrag || e.pointerId !== menuDrag.id) return;
    if (!menuDrag.moved) {
      if (Math.hypot(e.clientX - menuDrag.x, e.clientY - menuDrag.y) < 6) return;
      menuDrag.moved = true;
      root.style.scrollBehavior = 'auto';              // the page follows the needle directly while you turn it
    }
    const q = dialPoint(e);
    // Below the ends of the scale the needle stays at the end it was nearest to.
    menuDrag.pos = Math.abs(q.a) > SWEEP ? (menuDrag.pos > (count - 1) / 2 ? count - 1 : 0) : q.p;
    scrollTo(0, yFromPos(menuDrag.pos));
  });
  const menuRelease = (e) => {
    if (!menuDrag || e.pointerId !== menuDrag.id) return;
    const g = menuDrag;
    menuDrag = null;
    root.style.scrollBehavior = '';
    if (e.type === 'pointercancel') return;
    if (g.moved) { goSection(Math.round(g.pos)); return; }          // let go: settle on the nearest section
    const q = dialPoint(e);
    if (q.d < 0.16 || Math.abs(q.a) > SWEEP + 22) { setMenu(false); return; }   // the middle or the foot closes it
    goSection(Math.round(q.p));
    closeTimer = setTimeout(() => setMenu(false), 800);
  };
  menuDial.addEventListener('pointerup', menuRelease);
  menuDial.addEventListener('pointercancel', menuRelease);
  menuDial.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    const now = performance.now();
    if (step || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      const from = now - aimAt < 900 ? aim : Math.round(pos);
      aim = e.key === 'Home' ? 0 : e.key === 'End' ? count - 1 : clamp(from + step, 0, count - 1);
      aimAt = now;
      goSection(aim);
    } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setMenu(false, true); }
  });
  document.addEventListener('pointerdown', (e) => {
    if (menu.classList.contains('open') && !e.target.closest('.dock')) setMenu(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.classList.contains('open')) setMenu(false, true);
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
  let lastY = scrollY, lastT = performance.now(), current = '';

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
    needle.target = pos;
    needle.step(dt);
    needleNode.style.transform = `rotate(${(-120 + (240 * needle.x) / (count - 1)).toFixed(2)}deg)`;
    if (menu.classList.contains('open')) {
      if (menuDrag && menuDrag.moved) { bigNeedle.x = bigNeedle.target = menuDrag.pos; bigNeedle.v = 0; }
      else { bigNeedle.target = pos; bigNeedle.step(dt); }
      bigNeedleNode.style.transform = `rotate(${(-SWEEP + (2 * SWEEP * bigNeedle.x) / (count - 1)).toFixed(2)}deg)`;
    }
    if (name !== current) { current = name; gaugeLabel.textContent = name; markMenu(name); }

    // Knob.
    if (!drag) knobSpring.step(dt);
    knobCap.style.transform = `rotate(${knobSpring.x.toFixed(2)}deg)`;

    stepRope(dt, vel, now / 1000);

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
