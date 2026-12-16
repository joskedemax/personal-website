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

  /* ---------------------------------------------------------------- menu */
  // Shut, the menu is a small sun on a short line. Pull it and the line becomes a string across
  // the screen, while the page itself steps back: every section turns into a card in a sky that
  // runs from first light to last light. Let go, the string snaps back and you step in.
  //
  // The page does not scroll while you are out there. The cards are moved with transforms only,
  // and the real scroll position jumps once, unseen, just before you step in.
  const mix = (a, b, t) => a + (b - a) * t;
  const sky = $('sky'), world = $('world'), menu = $('menu'), draw = $('menu-draw');
  const view = $('menu-view'), grab = $('menu-grab'), button = $('menu-button'), menuName = $('menu-name');
  const sheets = [...document.querySelectorAll('.sheet')];
  const names = sheets.map((s) => s.dataset.section);
  const LAST = sheets.length - 1;
  const SUN = '#fff6df', LIVE = '#e95c20', MARK = '#f4f5f2';
  const LIGHT = ['#f5ab3f', '#ef832f', '#e95c20', '#d9472b', '#bf3a30'].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const lightAt = (section) => {                   // the light, spread evenly over the sections
    const p = (section / LAST) * (LIGHT.length - 1), i = clamp(Math.floor(p), 0, LIGHT.length - 2), t = clamp(p - i, 0, 1);
    return LIGHT[i].map((v, k) => mix(v, LIGHT[i + 1][k], t));
  };
  const rgb = (c) => `rgb(${c.map(Math.round).join(',')})`;
  const skyAt = (p) => rgb(lightAt(p));
  // Some phones keep their buttons in a bar beside the page (a closed iPhone Duo, or a phone held
  // sideways) and color it like the background behind the page. There the sky shows all the time:
  // the orange of the intro first, then the light of wherever you are.
  let beside = false, tinted = '';
  const FIELD = LIGHT[2];
  const tint = (p, c) => {
    const page = p < 1 ? FIELD.map((v, k) => mix(v, lightAt(1)[k], p)) : lightAt(p), light = lightAt(pos.x);
    const next = beside ? rgb(page.map((v, k) => mix(v, light[k], c))) : away ? rgb(light) : '';
    if (next !== tinted) document.body.style.backgroundColor = tinted = next;
  };
  const put = (n, attrs) => { for (const k in attrs) n.setAttribute(k, typeof attrs[k] === 'number' ? attrs[k].toFixed(2) : attrs[k]); };

  const line = el('path', { class: 'line' }, draw);
  const marks = names.map(() => el('circle', { class: 'stopdot' }, draw));
  const ball = el('g', {}, draw), sunShape = el('ellipse', {}, ball), place = el('text', { class: 'place' }, ball);

  const pos = spring(125, 21);                     // which card is in front, counted in sections
  const sun = spring(340, 27);                     // where the sun is on the line, in sections
  const open = spring(135, 17);                    // 0 = in the page, 1 = out in the sky
  const bow = spring(210, 8.5), tug = spring(260, 10);   // how far the string is bent, and pulled aside
  const hum = spring(1500, 9), pop = spring(420, 17), lean = spring(120, 10), warp = spring(170, 16);
  pop.x = pop.target = 1;

  let W = 0, H = 0, L = {};                        // the screen, and everything measured from it
  let top = [], tall = [], from = [];              // per sheet: its start, its height, and the part you were reading
  let isOpen = false, away = false, driving = false, jumped = false, held = null;
  let closeTimer = 0, sunY = 0, placed = 0, at = 0, box = '', drawn = '';
  let hold = { p: 0, y: 1 };
  let home = -1, homeY = 0;                        // the section and the exact line you stepped out from

  function measurePage() {
    top = sheets.map((s) => s.offsetTop);
    tall = sheets.map((s) => s.offsetHeight);
  }
  function measureScreen() {
    W = document.documentElement.clientWidth;
    H = innerHeight;
    const wide = innerWidth > H ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    beside = matchMedia('(pointer: coarse)').matches && wide - innerWidth > 24 && wide - innerWidth < 160;
    const full = menu.offsetHeight;                // stays the same when a phone hides its address bar
    const r = clamp(Math.min(50 + (W - 375) * 0.045, H * 0.1), 40, 84), S = W > 700 ? 0.52 : 0.46;
    const clear = parseFloat(getComputedStyle(document.querySelector('.row')).paddingRight);
    const y0 = Math.max(64, r + 16, H * 0.12), y1 = H - y0, edge = Math.max(22, H * 0.06), span = H * S + clamp(H * 0.04, 22, 40);
    L = { r, S, span, y0, y1, low: y1, edge, gap: (y1 - y0) / LAST, rest: full * 0.58,
      shut: W - Math.min(28, clear * 0.42), held: W - r * 0.74, pull: r * 0.9,
      x: Math.max(18, (W - r * 2 - 54 - W * S) / 2),
      unit: span - (H - 2 * edge - H * S) / LAST };   // so the cards stay under your finger
    put(draw, { viewBox: `0 0 ${W} ${full}` });
    put(place, { 'font-size': r * 0.45 });
    grab.style.width = r * 2 + 54 + 'px';
    view.firstElementChild.style.height = view.clientHeight + LAST * L.unit + 'px';
    drawn = '';
  }
  const middle = (p) => mix(L.edge + (H * L.S) / 2, H - L.edge - (H * L.S) / 2, p / LAST);
  const sheetAt = (y) => { let i = 0; while (i < LAST && y >= top[i + 1]) i++; return i; };
  const posFromY = (y) => {
    const i = sheetAt(y);
    const end = i < LAST ? top[i + 1] : Infinity;
    return i + clamp((y - top[i]) / (end - top[i]), 0, 1);
  };
  const roll = (p) => { view.scrollTop = p * L.unit; placed = view.scrollTop; };
  function jump(y) {
    scrollTo({ top: y, behavior: 'instant' });
    jumped = true;
  }

  // Where each stop sits. Shut: on the short line. Open: evenly down the string. While you pull,
  // the string spreads itself around your finger, so the sun stays under it and every section
  // is within reach.
  const around = (q) => (q < hold.p ? mix(L.y0, hold.y, q / hold.p) : hold.p > LAST - 0.001 ? hold.y : mix(hold.y, L.low, (q - hold.p) / (LAST - hold.p)));
  const under = (y) => clamp(y < hold.y
    ? (hold.p * (y - L.y0)) / Math.max(1, hold.y - L.y0)
    : hold.p + ((LAST - hold.p) * (y - hold.y)) / Math.max(1, L.low - hold.y), 0, LAST);
  // A stop holds the sun a moment before it lets go, like the click of a good knob.
  const magnet = (q) => { const i = Math.round(q), d = q - i; return i + (Math.sign(d) * Math.pow(Math.abs(2 * d), 1.45)) / 2; };
  const rubber = (d) => Math.sign(d) * 74 * (1 - Math.exp(-Math.abs(d) / 110));

  function stepOut() {
    clearTimeout(closeTimer);
    if (isOpen) return;
    isOpen = true;
    if (!away) {
      measureScreen(); measurePage();
      const y = scrollY, here = sheetAt(y + H * 0.5), first = sheetAt(y + 2);
      home = here; homeY = y;
      from = sheets.map((s, i) => (i === here || i === first ? clamp(y - top[i], 0, Math.max(0, tall[i] - H)) : 0));
      pos.x = pos.target = here; pos.v = 0;
      driving = true;
      away = true;
      world.inert = true;
      sky.style.display = 'block';
      sheets.forEach((s) => { s.style.willChange = 'transform'; });
    }
    open.target = bow.target = 1;
    menu.classList.add('open');
    button.setAttribute('aria-expanded', 'true');
  }
  function stepIn() {
    clearTimeout(closeTimer);
    if (!isOpen) return;
    isOpen = false;
    const i = clamp(Math.round(driving ? pos.target : pos.x), 0, LAST);
    pos.target = i; driving = true;
    if (i !== home) from[i] = 0;
    jump(i === home ? homeY : top[i]);               // back to the line you were reading, or to the start of a new section
    open.target = bow.target = 0;
    menu.classList.remove('open');
    button.setAttribute('aria-expanded', 'false');
  }
  function landed() {
    away = false; driving = false;
    open.x = open.v = 0;
    world.inert = false;
    sky.style.display = '';                        // gone, not just hidden: Safari keeps the color of a hidden layer
    sheets.forEach((s) => { s.style.transform = s.style.clipPath = s.style.visibility = s.style.willChange = ''; });
  }
  const closeIn = (ms) => { clearTimeout(closeTimer); closeTimer = setTimeout(stepIn, ms); };
  const go = (i) => { pos.target = clamp(i, 0, LAST); driving = true; };

  const grip = (e) => {
    if (e.button) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
    clearTimeout(closeTimer);
    held = { id: e.pointerId, button: e.currentTarget === button, x: e.clientX, y: e.clientY, moved: false, wasOpen: isOpen, raw: 0, off: 0 };
  };
  const pull = (e) => {
    if (!held || e.pointerId !== held.id) return;
    if (!held.moved) {
      if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < 5) return;
      const wasOpen = isOpen;
      stepOut();
      L.low = wasOpen ? L.y1 : Math.max(L.y1, H - 48);
      hold = { p: wasOpen ? clamp(sun.x, 0, LAST) : home, y: clamp(sunY, L.y0, L.low) };
      held.moved = true; held.raw = hold.p; held.off = hold.y - e.clientY;
      warp.x = warp.target = 1; warp.v = 0;
      driving = true;
      menu.classList.add('held');
      return;
    }
    held.raw = under(e.clientY + held.off);
    pos.target = magnet(held.raw);
    tug.target = rubber(held.x - e.clientX);
  };
  const letLoose = (e) => {
    if (!held || e.pointerId !== held.id) return;
    const g = held;
    held = null;
    menu.classList.remove('held');
    if (g.moved) {                                 // let go: the string snaps back and sings
      go(Math.round(g.raw));
      tug.target = warp.target = 0; bow.v -= 5; hum.v += 190;
      closeIn(1500);
    } else if (e.type === 'pointercancel') {
      if (isOpen) closeIn(1500);
    } else if (g.button) {
      if (g.wasOpen) stepIn(); else { stepOut(); hum.v += 120; closeIn(6000); }
    } else {                                       // a tap on the string goes to the nearest stop
      hum.v += 150;
      go(Math.round((g.y - L.y0) / L.gap));
      closeIn(1500);
    }
  };
  for (const n of [button, grab]) {
    n.addEventListener('pointerdown', grip);
    n.addEventListener('pointermove', pull);
    n.addEventListener('pointerup', letLoose);
    n.addEventListener('pointercancel', letLoose);
    // A finger on the string belongs to the string: no scrolling or zooming of the page under it.
    for (const type of ['touchstart', 'touchmove']) n.addEventListener(type, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  }
  // Out there, scrolling moves past the cards. Your own scroll always wins.
  const take = () => { if (isOpen) driving = false; };
  view.addEventListener('touchstart', take, { passive: true });
  menu.addEventListener('wheel', (e) => {
    if (!isOpen) return;
    take();
    if (!view.contains(e.target)) { e.preventDefault(); view.scrollTop += e.deltaY; }
  }, { passive: false });
  view.addEventListener('scroll', () => {
    if (!isOpen || driving || Math.abs(view.scrollTop - placed) <= 2) return;
    placed = -99; closeIn(4000);
  }, { passive: true });
  view.addEventListener('click', (e) => {          // tap a card to step into it
    if (!isOpen) return;
    go(Math.round(pos.x + (e.clientY - middle(pos.x)) / L.span));
    stepIn();
  });
  button.addEventListener('click', (e) => {        // keyboard and screen readers
    if (e.detail !== 0) return;
    if (isOpen) stepIn(); else { stepOut(); closeIn(6000); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || !(isOpen || document.activeElement === button)) return;
    if (e.key === 'Escape') { stepIn(); return; }
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    stepOut();
    go(e.key === 'Home' ? 0 : e.key === 'End' ? LAST : Math.round(driving ? pos.target : pos.x) + step);
    closeIn(2500);
  });
  // Links to a section take the same road: step back, fly there, step in.
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const goal = document.getElementById(a.hash.slice(1));
    const i = goal ? sheets.indexOf(goal.closest('.sheet')) : -1;
    if (i < 0) return;
    e.preventDefault();
    try { if (location.hash !== a.hash) history.pushState(null, '', a.hash); } catch (_) {}
    if (reduce) { measurePage(); jump(top[i]); } else { stepOut(); if (i === home) home = -1; go(i); closeIn(720); }
    if (e.detail === 0) { goal.tabIndex = -1; setTimeout(() => goal.focus({ preventScroll: true }), reduce ? 0 : 1500); }
  });

  function menuFrame(dt, t, y) {
    if (away) {
      if (driving) { pos.step(dt); roll(pos.x); } else { pos.x = clamp(view.scrollTop / L.unit, 0, LAST); pos.v = 0; }
      sun.target = isOpen ? (driving ? pos.target : pos.x) : posFromY(y);
    } else sun.target = posFromY(y);
    lean.target = away && driving ? clamp(pos.v * 0.55, -2.6, 2.6) : 0;
    for (const s of [sun, open, bow, tug, pop, lean, warp]) s.step(dt);
    for (let k = 0; k < 4; k++) hum.step(dt / 4);
    if (away && !isOpen && open.x <= 0.002) landed();

    const o = open.x, c = clamp(o, 0, 1), p = clamp(sun.x, 0, LAST);
    if (away) {
      sky.style.background = skyAt(pos.x);
      const s = mix(1, L.S, o), mid = middle(pos.x);
      sheets.forEach((n, i) => {
        if (isOpen && i !== home && from[i]) { from[i] *= Math.exp(-dt * 7); if (from[i] < 0.5) from[i] = 0; }
        // Each card is a window of one screen onto its sheet, opened at the part you were reading.
        const high = Math.min(H, tall[i]);
        const slot = mid + (i - pos.x) * L.span - (H * L.S) / 2 - from[i] * L.S;
        const Y = mix(top[i] - y, slot, o), seenAt = Y + from[i] * s;
        const off = seenAt > H + 40 || seenAt + high * s < -40;
        n.style.visibility = off ? 'hidden' : 'visible';
        if (off) return;
        const cx = W / 2, cy = from[i] + high / 2, turn = lean.x * c;
        n.style.transformOrigin = '0 0';
        n.style.transform = `translate(${(L.x * o).toFixed(2)}px,${(Y + y - top[i]).toFixed(2)}px) scale(${s.toFixed(4)})`
          + (Math.abs(turn) > 0.004 ? ` translate(${cx}px,${cy}px) rotate(${turn.toFixed(3)}deg) translate(${-cx}px,${-cy}px)` : '');
        n.style.clipPath = `inset(${from[i].toFixed(1)}px 0 ${Math.max(0, tall[i] - from[i] - high).toFixed(1)}px 0 round ${((34 * c) / s).toFixed(1)}px)`;
      });
    }

    tint(p, c);
    const near = away ? Math.round(p) : sheetAt(y + H * 0.45);
    if (near !== at) {
      at = near;
      menuName.textContent = names[at];
      if (c > 0.3) { pop.x = reduce ? 1 : 0.74; if (!reduce) hum.v += held ? 70 : 30; }
    }
    const onField = y + L.rest < tall[0];
    const key = away ? '' : [p, bow.x, tug.x, warp.x].map((v) => v.toFixed(3)).join() + onField;
    if (!away && key === drawn) return;            // nothing moved, nothing to draw
    drawn = key;

    // The string: pinned at both ends, bent by the sun, humming when it is let go.
    // Shut, it stays this small while you scroll too: only the sun moves.
    const short = 20;
    const Y = (q) => mix(L.rest - short + (2 * short * q) / LAST, mix(L.y0 + q * L.gap, around(q), warp.x), c);
    const sy = sunY = Y(p), x0 = mix(L.shut, L.held, c), bent = (L.pull * bow.x + tug.x) * mix(0.35, 1, c);
    const a = mix(L.rest - short, -8, c), b = mix(L.rest + short, H + 80, c), soft = L.gap * 1.05;
    const pin = (v) => clamp((v - a) / 60, 0, 1) * clamp((b - v) / 60, 0, 1);
    const bend = (v) => x0 - bent * Math.exp(-Math.pow((v - sy) / soft, 2)) * mix(1, pin(v), c) - hum.x * Math.sin(((v - a) / (b - a)) * Math.PI * 5) * c;
    let d = '';
    for (let k = 0; k <= 90; k++) { const v = mix(a, b, k / 90); d += `${k ? 'L' : 'M'}${bend(v).toFixed(1)},${v.toFixed(1)}`; }
    put(line, { d });
    marks.forEach((n, i) => { const v = Y(i); put(n, { cx: bend(v), cy: v, r: 3.4 * c }); });

    // The sun: it stretches a little as it travels and carries the name of the place.
    const r = Math.max(3, mix(7, L.r, o)), st = reduce ? 0 : clamp(Math.abs(sun.v) * 0.022, 0, 0.13) * c;
    const bx = x0 - bent + (reduce ? 0 : Math.sin(t * 1.1) * 1.4 * c);
    draw.classList.toggle('dark', c > 0.3 || onField);
    put(ball, { transform: `translate(${bx.toFixed(2)} ${sy.toFixed(2)})` });
    put(sunShape, { rx: r * (1 - st * 0.7), ry: r * (1 + st), fill: c > 0.3 ? SUN : onField ? MARK : LIVE });
    if (place.textContent !== names[at]) place.textContent = names[at];
    put(place, { opacity: clamp(c * 3 - 2, 0, 1), transform: `scale(${pop.x.toFixed(3)})` });
    const half = Math.max(22, r + 6), tallHalf = Math.max(half, mix(short + 16, half, c)), hy = mix(L.rest, sy, c);
    const next = `${bx.toFixed(0)} ${hy.toFixed(0)} ${half.toFixed(0)} ${tallHalf.toFixed(0)}`;
    if (next !== box && !held) {
      box = next;
      Object.assign(button.style, { left: bx - half + 'px', top: hy - tallHalf + 'px', width: half * 2 + 'px', height: tallHalf * 2 + 'px' });
    }
  }

  measureScreen(); measurePage();
  sun.x = sun.target = posFromY(scrollY);
  if ('ResizeObserver' in window) new ResizeObserver(() => { if (!away) { measurePage(); drawn = ''; } }).observe(world);
  addEventListener('resize', () => {
    if (away && innerWidth === W) return;          // only an address bar sliding away
    measureScreen(); measurePage(); box = '';
  });
  // The photos load quietly once the page is there, so no card is ever empty.
  addEventListener('load', () => setTimeout(() => document.querySelectorAll('img[loading="lazy"]').forEach((i) => { i.loading = 'eager'; }), 400));
  // The first time you arrive, you come in from the sky. After that the page is simply there.
  let seenBefore = true;
  try { seenBefore = !!sessionStorage.getItem('arrived'); sessionStorage.setItem('arrived', '1'); } catch (_) {}
  if (!reduce && !seenBefore && !location.hash && scrollY < 2) { stepOut(); open.x = bow.x = 1; closeIn(1500); }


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
  let lastY = scrollY, lastT = performance.now();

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
    // Flying past the sections counts as scrolling, so everything on the page moves along with it.
    const vel = away ? pos.v * innerHeight * 0.5 : jumped ? 0 : (y - lastY) / dt;      // px/s, signed
    jumped = false;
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

    menuFrame(dt, now / 1000, y);

    // Knob.
    if (!drag) knobSpring.step(dt);
    knobCap.style.transform = `rotate(${knobSpring.x.toFixed(2)}deg)`;

    stepRope(dt, vel, now / 1000);

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
