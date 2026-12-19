/* The radar of Berry, for a web page. Built after the app (family-radar/App/Views/Radar.swift), with the same numbers:
   the time ahead is a string, a bead on it is something planned, a speck is an empty moment, and what still needs you
   hangs under it as a berry until you pull it off. One or two hang low with their name; more hang as a list on one cord.
   Taken care of, a berry stays as a ring. A ring around a moon sets how far you look: days, weeks or months.
   Different from the app, because this is a page that scrolls: a list is never longer than its room (the room grows),
   and under a finger the string does not go down, so that a finger can still move the page. */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement, $ = (s) => document.querySelector(s);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
  const put = (e, a) => { for (const k in a) e.setAttribute(k, typeof a[k] === 'number' ? a[k].toFixed(2) : a[k]); };
  const spring = (k, d, x = 0) => ({ k, d, x, v: 0, target: x, step(dt) {
    if (reduce) { this.x = this.target; this.v = 0; return; }
    for (let i = 0; i < 4; i++) { const h = dt / 4; this.v += (-this.k * (this.x - this.target) - this.d * this.v) * h; this.x += this.v * h; }
  } });
  const rubber = (d, m) => Math.sign(d) * m * (1 - Math.exp(-Math.abs(d) / (m * 1.4)));
  const token = (n) => getComputedStyle(root).getPropertyValue(n).trim();
  const DOWN = [260, 9], SIDE = [120, 4];          // the swing of the light switch
  const SKY = ['--morning', '--amber', '--puffin', '--ember', '--last-light'].map(token).map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const light = (p) => { const i = clamp(Math.floor(p), 0, SKY.length - 2), t = clamp(p - i, 0, 1); return `rgb(${SKY[i].map((v, k) => Math.round(mix(v, SKY[i + 1][k], t))).join(',')})`; };
  const magnet = (q) => { const i = Math.round(q), d = q - i; return i + (Math.sign(d) * Math.pow(Math.abs(2 * d), 1.45)) / 2; };

  const H = berryExample(new Date());

  /* ---------- the parts ---------- */
  const radar = $('#radar'), svg = $('#weeks'), box = $('#line'), wash = $('#wash'), words = [$('#move'), $('#things')];
  const R = 26, MID = 62, ZOOM = 6;                // one step out, and the string holds about six times as much
  let W = 0, HIGH = 400, BASE = 800, GUTTER = 20, EDGE = 46, REACH = 118, short = false;
  let h = 0, at = 0, raw = 0, held = null, timer = 0, homeTimer = 0;
  const pos = spring(300, 26), dip = spring(...DOWN), hum = spring(1500, 9), show = spring(90, 18), zoom = spring(120, 20), hue = spring(70, 16);
  const layers = H.map((o) => { const g = el('g', {}, svg); return { g, cords: el('g', {}, g), n: o.stops.length }; });
  const string = el('path', { class: 'string' }, svg);
  H.forEach((o, k) => { layers[k].dots = o.stops.map((stop) => { const planned = stop.planned.length > 0; return el('circle', { class: 'stop', r: planned ? 5.5 : 1.8, opacity: planned ? 1 : 0.55 }, layers[k].g); }); });
  for (const l of layers) svg.append(l.g);
  const sun = el('ellipse', { class: 'sun' }, svg), hung = el('path', { class: 'string' }, svg), flying = el('circle', { r: 13 }, svg);
  flying.style.display = 'none';

  const namer = () => { const n = document.createElement('div'); n.className = 'name'; n.innerHTML = '<span class="what"></span><span class="label"></span>'; box.appendChild(n); return n; };
  const ruler = namer(); ruler.style.visibility = 'hidden';
  const cords = H.flatMap((o) => o.stops.flatMap((stop) => stop.berries)).map((b, n) => {
    const c = { b, h: b.h, i: b.i, open: !b.isDone, gone: false, touched: false, order: n, n: 0, of: 1, off: 0, x: 0, y: 0, shown: 0, row: null, listed: false, fly: null, g: null, key: '', m: null, worst: {},
      line: el('path', { class: 'string' }, layers[b.h].cords), ball: el('circle', {}, layers[b.h].cords),
      down: spring(...DOWN, 50), side: spring(...SIDE), load: spring(90, 9, b.isDone ? 0 : 1), size: spring(200, 18, 6),
      hit: document.createElement('button'), name: namer() };
    c.hit.type = 'button'; c.hit.className = 'pull'; c.hit.tabIndex = -1;
    box.appendChild(c.hit);
    return c;
  });
  const left = (k) => cords.filter((c) => c.open && (k === undefined || c.h === k));
  const hanging = (k, i) => cords.filter((c) => c.h === k && c.i === i);
  function arrange() {
    cords.sort((a, b) => a.order - b.order);
    for (const c of cords) { const same = hanging(c.h, c.i); c.of = same.length; c.n = same.indexOf(c); c.off = c.n - (same.length - 1) / 2; }
  }
  arrange();
  const state = (id) => { const c = cords.find((c) => c.b.id === id); return !c || c.open ? 'open' : c.gone ? 'gone' : 'done'; };

  const travel = (k = h) => (W - 2 * EDGE) / (H[k].stops.length - 1);
  const sunX = (p) => EDGE + p * travel();
  const last = () => H[h].stops.length - 1;
  const set = (v) => { raw = clamp(v, 0, last()); pos.target = magnet(raw); };
  const settle = () => { set(Math.round(raw)); pos.target = raw; if (Math.abs(pos.target - pos.x) > 0.8) { pos.k = SIDE[0]; pos.d = 13; } else [pos.k, pos.d] = SIDE; };
  // The sky comes for a berry in your hand and for the ring. Moving along the string is quiet.
  const rest = (ms = 1100) => { clearTimeout(timer); timer = setTimeout(() => { show.target = 0; }, ms); };
  const touch = () => { clearTimeout(timer); show.target = 1; };
  // Look further or closer: the string draws in or opens up, and the sun starts at the near end.
  function look(k) {
    if (k === h) return;
    const was = travel(h);
    h = k; pos.x *= was / travel(h); pos.v *= was / travel(h); raw = at = 0; settle();
    zoom.target = h; hum.v += 130; tell();
  }
  const go = (k, i) => { look(k); raw = i; settle(); hum.v += 90; };

  /* One or two hang low next to each other, each with its name. More than that hang under each other as a list. */
  const gap = () => clamp(W * 0.05, 20, 64);
  const listed = (k, i) => hanging(k, i).length > Math.min(2, Math.max(1, Math.floor((W - 2 * GUTTER + gap()) / (150 + gap()))));
  // Where a list hangs: the names stand on the side where there is room for them.
  function listAt(ax) {
    const want = Math.min(260, W - 2 * GUTTER - 37), right = ax > W * 0.5;
    const lx = right ? clamp(ax, Math.min(W - EDGE, GUTTER + want + 26), W - EDGE) : clamp(ax, EDGE, Math.max(EDGE, W - GUTTER - 26 - want));
    return { right, lx, room: Math.min(420, right ? lx - 26 - GUTTER : W - GUTTER - lx - 26) };
  }

  /* ---------- the words on a berry ---------- */
  const aside = (c) => !!c.g && c.open && Math.abs(c.g.rx) > 52 && Math.abs(c.g.rx) > Math.abs(c.g.ry) * 1.2;
  // While you pull, the name says what letting go will do. Just pulled, the ring says how to take it back.
  function wordsOf(c) {
    const pulled = !!c.g && c.g.far > 18, b = c.b;
    return [aside(c) ? b.skip : c.open !== pulled ? b.what : c.gone ? b.skip : b.done, c.open || pulled || !c.touched ? b.about : 'Undo'];
  }
  const range = document.createRange();
  function measure(n, big, small, width) {
    const [a, b] = n.children;
    if (a.textContent !== big) a.textContent = big;
    if (b.textContent !== small) b.textContent = small;
    n.style.width = `${Math.max(40, width)}px`;
    const wide = (e) => { range.selectNodeContents(e); return range.getBoundingClientRect().width; };
    return { bw: wide(a), bh: a.offsetHeight, sw: wide(b), sh: b.offsetHeight };
  }
  function fit(c, width) {
    const [big, small] = wordsOf(c), key = `${big}|${small}|${Math.round(width)}`;
    if (c.key !== key) { c.key = key; c.m = measure(c.name, big, small, width); c.m.w = Math.max(c.m.bw, c.m.sw) + 1; }
    return c.m;
  }
  // The most room a berry's words can take, whatever they say.
  function worst(c, width) {
    const key = Math.round(width);
    if (!c.worst[key]) c.worst[key] = Math.max(...[c.b.what, c.b.done, c.b.skip].map((s) => measure(ruler, s, c.b.about, width)).map((m) => m.bh + 4 + m.sh));
    return c.worst[key];
  }

  /* ---------- the room ---------- */
  const probe = $('#screen');
  function size() {
    W = svg.clientWidth || radar.clientWidth; BASE = probe.clientHeight || innerHeight;
    short = BASE <= 712;
    radar.dataset.size = short ? 'short' : BASE <= 760 ? 'mid' : 'tall';
    GUTTER = parseFloat(getComputedStyle($('#top')).paddingLeft) || 20; EDGE = GUTTER + R;
    for (const c of cords) { c.key = ''; c.worst = {}; }
    // The string and what hangs on it get a good half of the screen, and more when the longest list asks for it.
    let need = 0;
    H.forEach((o, k) => o.stops.forEach((_, i) => {
      if (!listed(k, i)) return;
      const { room } = listAt(EDGE + i * travel(k));
      need = Math.max(need, hanging(k, i).reduce((top, c) => top + Math.max(48, worst(c, room) + 12), MID + 58) + 16);
    }));
    HIGH = Math.ceil(Math.max(clamp(BASE * (W >= 600 && short ? 0.6 : 0.54), 300, 440), need));
    box.style.height = `${HIGH}px`;
    REACH = clamp(HIGH - 214, 90, 140);
    svg.setAttribute('viewBox', `0 0 ${W} ${HIGH}`);
    say();
  }

  /* ---------- the words above the string ---------- */
  const knob = $('#knob'), word = knob.lastElementChild;
  function say() {
    const stop = H[h].stops[at], things = stop.planned, most = short ? 3 : 4, shown = things.length > most ? most - 1 : things.length;
    $('#when').textContent = stop.when; $('#name').textContent = stop.loud;
    // Up here only what is planned. What still needs you says its own name, on the string.
    const rows = things.slice(0, shown).map((t) => {
      const li = document.createElement('li'), what = document.createElement('p'), about = document.createElement('p');
      what.className = 'what'; about.className = 'label'; what.textContent = t.what; about.textContent = typeof t.about === 'function' ? t.about(state) : t.about;
      li.append(what, about); return li;
    });
    if (things.length > shown) { const li = document.createElement('li'), more = document.createElement('p'); more.className = 'label'; more.textContent = `And ${things.length - shown} more`; li.append(more); rows.push(li); }
    if (!things.length && !hanging(h, at).length) { const li = document.createElement('li'), none = document.createElement('p'); none.className = 'what'; none.textContent = 'Nothing planned'; li.append(none); rows.push(li); }
    $('#things').replaceChildren(...rows);
    $('#things').classList.toggle('many', things.length > 2);
    // A name stays on one line: when it is too long the letters get smaller, down to seven tenths.
    for (const e of $('#things').querySelectorAll('.what')) { e.style.fontSize = ''; const over = e.scrollWidth / Math.max(1, e.clientWidth); if (over > 1) e.style.fontSize = `${Math.max(0.7, 1 / over) * parseFloat(getComputedStyle(e).fontSize)}px`; }
    svg.setAttribute('aria-valuemax', H[h].stops.length); svg.setAttribute('aria-valuenow', at + 1);
    svg.setAttribute('aria-valuetext', `${stop.loud}: ${things.map((t) => t.what).join(', ') || 'nothing planned'}`);
    const n = left(h).length;
    word.textContent = H[h].name; knob.setAttribute('aria-label', `How far you look: ${H[h].name}, ${n === 0 ? 'all clear' : n === 1 ? '1 thing needs you' : `${n} things need you`}`);
    for (const c of cords) label(c);
  }
  function label(c) {
    const here = c.h === h && c.i === at;
    c.hit.tabIndex = here ? 0 : -1;
    c.hit.setAttribute('aria-label', c.open ? `${c.b.what}, ${c.b.about}. Enter: ${c.b.done}. Delete: ${c.b.skip}` : `${c.gone ? c.b.skip : c.b.done}. Enter: undo`);
  }
  // The sun came to another stop. What was pulled a moment ago is no longer fresh, and where you are not, what is done hangs last.
  function tell() {
    for (const c of cords) if (!(c.h === h && c.i === at)) c.touched = false;
    H.forEach((o, k) => o.stops.forEach((_, i) => {
      if (k === h && i === at) return;
      const all = hanging(k, i), slots = all.map((c) => c.order).sort((a, b) => a - b);
      [...all.filter((c) => c.open), ...all.filter((c) => !c.open)].forEach((c, n) => { c.order = slots[n]; });
    }));
    arrange(); follows(); say();
  }

  /* ---------- the string under a finger ---------- */
  svg.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    const q = svg.getBoundingClientRect(), x = e.clientX - q.left, y = e.clientY - q.top;
    if (listed(h, at) && y > MID + 52) return;     // in a list, only a row answers
    try { svg.setPointerCapture(e.pointerId); } catch (_) {}
    held = { x: e.clientX, y: e.clientY, raw: pos.target, tap: x, low: y > MID + REACH + 22, moved: false, mouse: e.pointerType === 'mouse' };   // low: on the names, where a tap does nothing
  });
  svg.addEventListener('pointermove', (e) => {
    if (!held) return;
    const dx = e.clientX - held.x, dy = e.clientY - held.y;
    if (Math.hypot(dx, dy) > 4) held.moved = true;
    if (!held.moved) return;
    pos.k = 300; pos.d = 26; set(held.raw + dx / travel()); if (held.mouse) dip.target = rubber(dy, 46);
  });
  const drop = (e) => {
    if (!held) return;
    const off = held.tap - sunX(pos.x);
    if (!held.moved && !held.low && e.type === 'pointerup' && Math.abs(off) > R) raw = clamp(Math.round(raw) + Math.sign(off) * Math.max(1, Math.round(Math.abs(off) / travel())), 0, last());
    settle(); hum.v += held.moved ? 170 : 110; dip.target = 0; held = null;
  };
  svg.addEventListener('pointerup', drop); svg.addEventListener('pointercancel', drop);
  svg.addEventListener('keydown', (e) => {
    const to = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, Home: 0, End: last() }[e.key];
    if (to === undefined) return;
    e.preventDefault(); go(h, clamp(to, 0, last()));
  });

  /* ---------- the ring: how far you look. Turn it and the moon inside fills up: a crescent is days, half is weeks, full is months ---------- */
  const steps = H.length, THIRD = 360 / steps, MOON = 18, PHASE = [0.17, 0.5, 1];
  const spin = spring(110, 9), face = knob.firstElementChild;      // spin: 0 days, 1 weeks, 2 months, and on: 3 is days again
  const tilt = el('g', {}, face), filled = el('path', {}, tilt);
  el('circle', { class: 'string', r: MOON, opacity: 0.4 }, tilt); el('circle', { class: 'string cap', r: 29 }, face);
  const turn = el('g', {}, face), around = (r, d) => [r * Math.sin(d * Math.PI / 180), -r * Math.cos(d * Math.PI / 180)];
  for (let i = 1; i < 40; i++) el('path', { class: 'string', d: 'M0,-29 V-25', transform: `rotate(${i * 9})`, opacity: 0.45 }, turn);
  const needle = el('path', { d: 'M0,-29 V-23.5', fill: 'none', 'stroke-width': 4, 'stroke-linecap': 'round' }, turn);
  const marks = H.map((_, k) => { const [cx, cy] = around(36, k * THIRD); return el('circle', { cx, cy, r: 3 }, face); });
  function drawRing(t, glow, bead) {
    const x = ((spin.x % steps) + steps) % steps, i = Math.floor(x) % steps, lit = clamp(mix(PHASE[i], PHASE[(i + 1) % steps], x - Math.floor(x)), 0.03, 1), rx = MOON * Math.cos(Math.PI * lit);
    filled.setAttribute('d', `M0,${-MOON} A${MOON},${MOON} 0 0 1 0,${MOON} A${Math.abs(rx).toFixed(2)},${MOON} 0 0 ${rx > 0 ? 0 : 1} 0,${-MOON} Z`);
    filled.style.fill = needle.style.stroke = glow;
    put(tilt, { transform: `rotate(${(-24 + Math.sin(t * 0.5) * 2 + clamp(spin.v * 4, -20, 20)).toFixed(2)})` });
    put(turn, { transform: `rotate(${(spin.x * THIRD).toFixed(2)})` });
    marks.forEach((n, k) => { const on = left(k).length; n.style.fill = on ? bead : 'currentColor'; n.style.opacity = on ? 1 : 0.35; });
  }
  let turning = null;
  {
    const angle = (e) => { const q = face.getBoundingClientRect(); return Math.atan2(e.clientX - q.left, -(e.clientY - q.top)) * 180 / Math.PI; };
    const to = (n) => look(((n % steps) + steps) % steps);
    const next = () => { spin.target = Math.round(spin.target) + 1; to(spin.target); };
    knob.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      try { knob.setPointerCapture(e.pointerId); } catch (_) {}
      turning = { x: e.clientX, y: e.clientY, last: angle(e), raw: spin.target, far: 0 }; touch();
    });
    knob.addEventListener('pointermove', (e) => {
      const g = turning; if (!g) return;
      const a = angle(e), d = ((a - g.last + 540) % 360) - 180; g.last = a;
      g.far = Math.max(g.far, Math.hypot(e.clientX - g.x, e.clientY - g.y)); if (g.far < 5) return;
      g.raw += d / THIRD; spin.target = magnet(g.raw); to(Math.round(g.raw));
    });
    const letGo = (e) => {
      const g = turning; if (!g) return;
      turning = null; rest(1300);
      if (g.far >= 5) spin.target = Math.round(g.raw); else if (e.type === 'pointerup') next();
    };
    knob.addEventListener('pointerup', letGo); knob.addEventListener('pointercancel', letGo);
    knob.addEventListener('click', (e) => { if (e.detail === 0) { touch(); next(); rest(1300); } });
  }
  // The sun was sent somewhere else: the ring turns along, the short way round.
  function follows() {
    if (turning) return;
    const off = ((h - spin.target) % steps + steps * 1.5) % steps - steps / 2; if (Math.abs(off) > 0.5) spin.target += off;
  }

  /* ---------- pull a berry and it is done, throw it aside and it is not needed. Pull the ring to undo ---------- */
  function toggle(c, gone = false) {
    c.touched = true; c.open = !c.open; c.gone = !c.open && gone;
    c.load.target = c.open ? 1 : 0;
    hum.v += c.open ? 120 : 300;
    say();
    clearTimeout(homeTimer);
    if (!left().length) homeTimer = setTimeout(() => { if (!left().length) go(0, 0); }, 900);   // nothing left: the sun goes home
  }
  function toss(c, v) {
    if (!reduce) c.fly = { x: c.x, y: c.y, vx: v, vy: -260 };
    if (!c.row) { c.side.x = c.side.v = 0; c.down.x = 0; }
    toggle(c, true);
  }
  for (const c of cords) {
    const b = c.hit;
    b.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      try { b.setPointerCapture(e.pointerId); } catch (_) {}
      c.g = { x: e.clientX, y: e.clientY, far: 0, dx: 0, dy: 0, rx: 0, ry: 0, vx: 0 };
      if (!c.row) touch();
    });
    b.addEventListener('pointermove', (e) => {
      const g = c.g; if (!g) return;
      g.vx = mix(g.vx, (e.clientX - g.x - g.rx) * 60, 0.3);
      g.rx = e.clientX - g.x; g.ry = e.clientY - g.y;
      g.dx = rubber(g.rx, 110); g.dy = c.row ? 0 : rubber(g.ry, g.ry > 0 ? 64 : 24);
      g.far = Math.max(g.far, Math.hypot(g.rx, g.ry)); dip.target = Math.max(0, g.dy) * 0.3;
    });
    const letGo = (e) => {
      const g = c.g, away = aside(c), list = !!c.row; if (!g) return;
      c.g = null; dip.target = 0;
      if (e.type !== 'pointerup') { if (!list) rest(); return; }
      let acted = false;
      if (g.far >= 5 && away) { toss(c, Math.sign(g.rx) * clamp(Math.abs(g.vx), 420, 1100)); acted = true; }
      else {
        if (g.far < 5 && !list) { c.down.v += 260; c.side.v -= 60; }
        // A berry that hangs low is done with a pull or a tap. In the list only a tap counts.
        if (g.far < 5 || (g.far > 18 && !list)) { toggle(c); acted = true; }
      }
      if (acted && list) touch();
      if (acted || !list) rest();
    };
    b.addEventListener('pointerup', letGo); b.addEventListener('pointercancel', letGo);
    b.addEventListener('keydown', (e) => { if (c.open && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); touch(); toss(c, 600); rest(1500); } });
    b.addEventListener('click', (e) => { if (e.detail === 0) { touch(); if (!c.row) c.down.v += 260; toggle(c); rest(1500); } });
  }

  /* ---------- every frame ---------- */
  const trace = (f) => { let d = ''; const n = Math.max(80, Math.round(W / 8)); for (let k = 0; k <= n; k++) { const x = mix(-20, W + 20, k / n); d += `${k ? 'L' : 'M'}${x.toFixed(1)},${f(x).toFixed(1)}`; } return d; };
  const bell = (d, w) => Math.exp(-Math.pow(d / w, 2));
  const wave = (x, n) => Math.sin(((x + 20) / (W + 40)) * Math.PI * n);
  const hang = (ax, ay, x, y) => `M${ax.toFixed(1)},${ay.toFixed(1)} Q${ax.toFixed(1)},${mix(ay, y, 0.55).toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`;
  const move = (e, x, y) => { e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; };

  function frame(dt, t) {
    for (const s of [pos, dip, hum, show, zoom, hue, spin]) s.step(dt);
    const now = Math.round(raw);
    if (now !== at) { hum.v += 45; at = now; tell(); }
    const end = last(), p = clamp(pos.x, -0.3, end + 0.3), sx = sunX(p), z = zoom.x;
    hue.target = mix(...H[h].sky, clamp(p / end, 0, 1));
    const o = clamp(show.x, 0, 1), lit = o > 0.55, sky = hue.x, glow = lit ? 'var(--sun)' : 'var(--dot)', bead = lit ? 'var(--night-ink)' : 'var(--dot)';
    wash.style.background = light(sky); wash.style.opacity = o.toFixed(3);
    root.classList.toggle('lit', lit); root.classList.toggle('late', lit && sky > 3.1);
    // A ring is hollow: it shows what is behind it, also while the sky comes or goes.
    const hole = o < 0.004 ? 'var(--panel)' : `color-mix(in srgb, ${light(sky)} ${(o * 100).toFixed(1)}%, var(--panel))`;

    const X = (k, i) => EDGE + i * travel(k) * Math.pow(ZOOM, k - z);      // drawn in when you look further, opened up when closer
    const seen = layers.map((l, k) => clamp(1 - Math.abs(k - z) * 1.7, 0, 1)), idle = reduce ? 0 : Math.sin(t * 1.1) * 1.4;
    for (const c of cords) c.load.step(dt);
    // What still hangs there pulls the string down a little. Take it off and the string rises.
    const weights = cords.filter((c) => seen[c.h] > 0).map((c) => [X(c.h, c.i), c.load.x * 9 * Math.min(1, 2 / c.of) * seen[c.h], clamp(travel(c.h) * 0.8, 40, 90)]);
    const f = (x) => { let y = MID + (idle + dip.x) * bell(x - sx, W * 0.2) + hum.x * wave(x, 5); for (const [wx, w, wide] of weights) y += w * bell(x - wx, wide); return y; };
    put(string, { d: trace(f) });
    layers.forEach((l, k) => {
      l.g.style.opacity = seen[k].toFixed(3); l.g.style.display = seen[k] ? '' : 'none';
      if (seen[k]) l.dots.forEach((n, i) => { const x = X(k, i); put(n, { cx: x, cy: f(x) }); });
    });
    const st = reduce ? 0 : clamp(Math.abs(pos.v) * 0.02, 0, 0.13);
    put(sun, { cx: sx, cy: f(sx), rx: R * (1 + st), ry: R * (1 - st * 0.7) });
    sun.style.fill = glow;

    const list = listed(h, at), all = hanging(h, at), slots = list ? [] : all, rows = list ? all : [], between = gap();
    const wide = Math.min(slots.length > 1 ? 250 : 320, (W - 2 * GUTTER - (slots.length - 1) * between) / Math.max(1, slots.length));
    // The names under the low ones always fit: with more to say, the cord is shorter.
    const tall = slots.reduce((m, c) => Math.max(m, worst(c, wide)), 0), low = Math.max(50, Math.min(REACH, HIGH - MID - 14 - 23 - tall - 4));

    // More than fit next to each other hang under each other on one cord from the sun, each with its name beside it.
    for (const c of cords) c.row = null;
    if (rows.length) {
      const ax = X(h, at), ay = f(ax), { right, lx, room } = listAt(ax);
      let top = MID + 58, d = '';
      for (const c of rows) {
        const m = fit(c, room);
        c.down.target = top + 14 - MID; c.side.target = lx - ax + (c.g ? c.g.dx : 0); c.size.target = 11;
        c.side.d = 14;                             // in a list they hang still, so the names can be read
        for (const s of [c.down, c.side, c.size]) s.step(dt);
        c.x = ax + c.side.x; c.y = MID + c.down.x; c.listed = true;
        c.shown = clamp(c.shown + dt * 6, 0, 1);
        const high = Math.max(48, m.bh + 4 + m.sh + 12);
        c.row = { top: c.y - 14, bottom: c.y - 14 + high };
        c.name.style.textAlign = right ? 'right' : 'left'; c.name.style.opacity = (c.shown * seen[h]).toFixed(3);
        c.name.classList.toggle('settled', !c.open);
        move(c.name, right ? c.x - 26 - room : c.x + 26, c.y - 14);
        c.hit.style.width = `${room + 39}px`; c.hit.style.height = `${high}px`;
        move(c.hit, right ? c.x - 26 - room : c.x - 13, c.y - 14);
        d += d ? `L${c.x.toFixed(1)},${c.y.toFixed(1)}` : (() => { const drop = c.y - ay; return `M${ax.toFixed(1)},${ay.toFixed(1)} C${ax.toFixed(1)},${(ay + drop * 0.6).toFixed(1)} ${c.x.toFixed(1)},${(c.y - drop * 0.5).toFixed(1)} ${c.x.toFixed(1)},${c.y.toFixed(1)}`; })();
        top += high;
      }
      put(hung, { d }); hung.style.opacity = seen[h].toFixed(3); hung.style.display = '';
    } else hung.style.display = 'none';

    cords.forEach((c, n) => {
      const slot = slots.indexOf(c), here = slot >= 0, line = !!c.row, ax = X(c.h, c.i), ay = f(ax);
      // Where things hang at the sun: one under it, two next to each other, each with room for its name.
      const lean = ax < W * 0.4 ? 0 : ax > W * 0.6 ? 1 : 0.5;
      if (!line) {
        if (c.listed) { c.listed = false; c.shown = 0; c.side.d = SIDE[1]; }
        let at2 = ax;
        if (here && slots.length > 1) {
          const whole = wide * slots.length + between * (slots.length - 1), from = clamp(ax - mix(R, whole - R, lean), GUTTER, W - GUTTER - whole);
          at2 = from + slot * (wide + between) + mix(R, wide - R, lean);
        }
        // Next to the sun they hang short, and so does everything while a list is open: out of its way.
        const near = c.h === h && (rows.length > 0 || Math.abs(c.i - at) * travel() < 64);
        const fan = c.off * Math.min(18, 64 / Math.max(1, c.of - 1));
        // A berry hangs low, a ring a little higher: its weight is off the string.
        c.down.target = (c.open ? (here ? low : near ? 26 : 44) : here ? Math.min(low, 62) : near ? 22 : 32) + (c.g ? c.g.dy : 0);
        c.side.target = (here ? at2 - ax : fan) + (c.g ? c.g.dx : 0);
        c.size.target = here ? 13 : c.open ? 6 : 5;
        if (!reduce) c.side.v += (-pos.v * 26 + Math.sin(t * 0.9 + n * 1.7) * 9) * dt;
        for (const s of [c.down, c.side, c.size]) s.step(dt);
        c.x = ax + c.side.x; c.y = ay + Math.max(0, c.down.x);
        c.shown = clamp(c.shown + (here ? 1 : -1) * dt * 6, 0, 1);
      }
      const x = c.x, y = c.y;
      if (!line && (c.open || here || c.down.x > 3)) { put(c.line, { d: hang(ax, ay, x, y) }); c.line.style.visibility = 'visible'; } else c.line.style.visibility = 'hidden';
      put(c.ball, { cx: x, cy: y, r: Math.max(0, c.size.x) });
      c.ball.style.fill = c.open ? bead : hole;
      c.ball.style.stroke = c.open ? 'none' : 'currentColor'; c.ball.style.strokeWidth = 1.25;
      if (c.fly) {                                 // thrown: the ball leaves, the cord springs back without it
        const b = c.fly; b.vy += 2400 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        put(flying, { cx: b.x, cy: b.y, r: 13 }); flying.style.fill = bead; flying.style.display = '';
        if (b.y > HIGH + 60 || c.open) { c.fly = null; flying.style.display = 'none'; }
      }
      const live = line || here;
      c.hit.classList.toggle('here', live); c.hit.classList.toggle('row', line);
      if (!line) {
        if (c.shown > 0.01) {                      // the name goes with the ball but never off the screen
          const m = fit(c, wide), w = m.w;
          c.name.style.width = `${Math.ceil(w)}px`; c.name.style.textAlign = ['left', 'center', 'right'][lean * 2];
          c.name.style.opacity = (c.shown * seen[c.h]).toFixed(3); c.name.classList.remove('settled');
          move(c.name, clamp(x - mix(R, w - R, lean), GUTTER, Math.max(GUTTER, W - GUTTER - w)), y + 23);
        } else if (c.name.style.opacity !== '0') c.name.style.opacity = '0';
        if (here) { c.hit.style.width = '104px'; c.hit.style.height = '88px'; move(c.hit, x - 52, y - 44); }
      }
    });

    drawRing(reduce ? 0 : t, glow, bead);

    // The words trail the sun a little. They fade only when it is really on its way somewhere else.
    const off = clamp(p, 0, end) - at;
    for (const e of words) { e.style.transform = `translateX(${(-clamp(off, -1.5, 1.5) * 24).toFixed(1)}px)`; e.style.opacity = clamp(2 - Math.abs(off) * 2.4, 0, 1).toFixed(3); }
  }

  /* ---------- the light switch ---------- */
  {
    const hit = $('#cord'), draw = $('#cord-draw'), r = 7;
    const line = el('path', { class: 'string' }, draw), ball = el('circle', { r }, draw), down = spring(...DOWN), side = spring(...SIDE);
    let g = null;
    const flip = () => { root.dataset.theme = ((root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark') ? 'light' : 'dark'; };
    hit.addEventListener('pointerdown', (e) => { if (e.button) return; try { hit.setPointerCapture(e.pointerId); } catch (_) {} g = { x: e.clientX, y: e.clientY, far: 0 }; });
    hit.addEventListener('pointermove', (e) => {
      if (!g) return;
      const dx = e.clientX - g.x, dy = e.clientY - g.y;
      g.far = Math.max(g.far, Math.hypot(dx, dy)); down.target = rubber(dy, dy > 0 ? 110 : 33); side.target = rubber(dx, dx > 0 ? hit.clientWidth / 2 - 10 : 110);
    });
    const letGo = (e) => {
      if (!g) return;
      const far = g.far; g = null; down.target = side.target = 0;
      if (e.type !== 'pointerup') return;
      if (far < 5) { down.v += 260; side.v -= 60; }
      if (far < 5 || far > 18) flip();
    };
    hit.addEventListener('pointerup', letGo); hit.addEventListener('pointercancel', letGo);
    hit.addEventListener('click', (e) => { if (e.detail === 0) { down.v += 260; side.v -= 60; flip(); } });
    frame.cord = (dt) => {
      down.step(dt); side.step(dt);
      const a = root.clientWidth - hit.clientWidth / 2, wall = root.clientWidth - r - 2 - a;
      if (side.x > wall) { side.x = wall; side.v = -Math.abs(side.v) * 0.6; }
      const x = a + side.x, y = Math.max(r + 2, (innerHeight > 712 ? 62 : 34) + down.x);
      put(line, { d: `M${a},-10 Q${a},${mix(-10, y, 0.55)} ${x},${y}` }); put(ball, { cx: x, cy: y });
      ball.style.fill = root.classList.contains('lit') ? 'var(--sun)' : 'var(--dot)';
    };
  }

  size(); new ResizeObserver(size).observe(radar); new ResizeObserver(size).observe(probe); if (document.fonts) document.fonts.ready.then(size);

  let before = performance.now();
  requestAnimationFrame(function tick(ms) { const dt = Math.min(0.032, (ms - before) / 1000) || 0.016; before = ms; frame(dt, ms / 1000); frame.cord(dt); requestAnimationFrame(tick); });
})();
