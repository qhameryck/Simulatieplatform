// Shared code for all simulations: controls, canvas helpers, graphs, landscape and the animation loop.
// Every page loads this file first and then its own script<Onderwerp>.js.
//
// Drawing happens in "units", not in pixels: a canvas is always at least 460 units wide and 320 units high.
// The view scales by itself, so the drawing is large on the projector.

// constants =====================================================================================================================
const G = 9.81;            // m/s² or N/kg, gravitational field strength
const MIN_W = 460;         // units, minimum width of a view
const MIN_H = 320;         // units, minimum height of a view
const MAX_DT = 0.05;       // s, largest time step (after switching tabs the simulation does not jump)

// ============================================================================================================================


// Colours and numbers ============================================================================================================

// read a CSS variable from :root
function cssVar(name){
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

const COL = {
  force: cssVar('--mass'),       // applied force (orange)
  speed: cssVar('--trace'),      // velocity (blue)
  friction: cssVar('--bad'),     // friction (red)
  fz: cssVar('--fz'),            // gravity (purple)
  fn: cssVar('--fn'),            // normal force (green)
  fg: cssVar('--fg'), muted: cssVar('--muted'), grid: cssVar('--grid'), eq: cssVar('--eq'), line: cssVar('--line'),
  body: cssVar('--body'), mono: cssVar('--mono')
};

// number with a decimal comma (Dutch notation), without "-0"
function fmt(x, dec){
  let s = x.toFixed(dec);
  if (parseFloat(s) === 0) s = s.replace('-', '');
  return s.replace('.', ',').replace('-', '−');
}

function clamp(x, lo, hi){
  return Math.min(hi, Math.max(lo, x));
}

// round step for the grid: 1, 2 or 5 times a power of ten
function niceStep(raw){
  const p = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / p;
  return (r < 1.5 ? 1 : r < 3.5 ? 2 : r < 7.5 ? 5 : 10) * p;
}

// ============================================================================================================================


// Controls =======================================================================================================================

// slider with its value next to the label (the output has id "<id>Out")
function slider(id, dec, unit, onInput){
  const el = document.getElementById(id), out = document.getElementById(id + 'Out');
  const s = {
    value: parseFloat(el.value),
    max: parseFloat(el.max),
    set(v){ el.value = v; s.value = v; show(); },
    range(min, max, step, v){ el.min = min; el.max = max; el.step = step; s.max = max; s.set(v); }
  };
  function show(){ out.textContent = fmt(s.value, dec) + ' ' + unit; }
  el.addEventListener('input', () => { s.value = parseFloat(el.value); show(); if (onInput) onInput(s.value); });
  show();
  return s;
}

function choice(id, onChange){
  const el = document.getElementById(id);
  el.addEventListener('change', () => onChange(el.value));
  return el;                                           // read the choice with .value
}

function button(id, onClick){
  const el = document.getElementById(id);
  el.addEventListener('click', onClick);
  return el;
}

// on/off button, green when it is on
function toggle(id, start, onChange){
  const el = document.getElementById(id), t = { on: start };
  el.classList.toggle('active', t.on);
  el.addEventListener('click', () => {
    t.on = !t.on;
    el.classList.toggle('active', t.on);
    if (onChange) onChange(t.on);
  });
  return t;
}

// fill in a tile with a live value
function tile(id, text){
  document.getElementById(id).textContent = text;
}

// state in words: calm = green, otherwise orange
function stateTile(text, calm){
  const el = document.getElementById('rState');
  el.textContent = text;
  el.className = 'state ' + (calm ? 'rest' : 'slide');
}

// ============================================================================================================================


// Views and animation loop =======================================================================================================

function makeView(selector){
  const canvas = document.querySelector(selector);
  const v = { ctx: canvas.getContext('2d'), w: MIN_W, h: MIN_H };
  v.fit = () => {
    const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (r.width === 0) return;
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    const k = Math.min(r.width / MIN_W, r.height / MIN_H);
    v.ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
    v.w = r.width / k; v.h = r.height / k;
  };
  v.fit();
  return v;
}

const scene = makeView('canvas.sim-scene');            // drawing on the left
const graph = makeView('canvas.sim-graph');            // graph on the right

// Start the simulation. The page gives four functions:
//   reset()   back to the start          step(dt)   physics, dt in s
//   show()    fill in the tiles          draw()     draw scene and graph
// The buttons Opnieuw, Pauze, Vertraagd and Waarden work the same everywhere and are handled here.
function startSim(page){
  let paused = false, speed = 1, prev = performance.now();
  const pauseBtn = document.getElementById('pauseBtn');
  const readout = document.getElementById('readout');

  const sim = {
    setPaused(on){
      paused = on;
      pauseBtn.textContent = on ? 'Verder' : 'Pauze';
      pauseBtn.classList.toggle('active', on);
    }
  };

  pauseBtn.addEventListener('click', () => sim.setPaused(!paused));
  button('resetBtn', () => { sim.setPaused(false); page.reset(); });
  toggle('slowBtn', false, on => { speed = on ? 0.5 : 1; });
  toggle('valuesBtn', true, on => { readout.hidden = !on; });
  window.addEventListener('resize', () => { scene.fit(); graph.fit(); });

  function loop(now){
    const dt = Math.min(MAX_DT, (now - prev) / 1000); prev = now;
    if (!paused) page.step(dt * speed);
    page.show();
    for (const v of [scene, graph]) v.ctx.clearRect(0, 0, v.w, v.h);
    page.draw();
    requestAnimationFrame(loop);
  }
  page.reset();
  requestAnimationFrame(loop);
  return sim;
}

// ============================================================================================================================


// Drawing helpers ================================================================================================================

function line(v, x0, y0, x1, y1, color, width, dash){
  const c = v.ctx;
  c.save(); c.strokeStyle = color; c.lineWidth = width || 1.5; c.lineCap = 'round'; c.setLineDash(dash || []);
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.restore();
}

function circle(v, x, y, r, fill, stroke, width){
  const c = v.ctx;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
  if (fill){ c.fillStyle = fill; c.fill(); }
  if (stroke){ c.strokeStyle = stroke; c.lineWidth = width || 1.5; c.stroke(); }
}

function rect(v, x, y, w, h, fill, stroke, width){
  const c = v.ctx;
  if (fill){ c.fillStyle = fill; c.fillRect(x, y, w, h); }
  if (stroke){ c.strokeStyle = stroke; c.lineWidth = width || 1.5; c.strokeRect(x, y, w, h); }
}

// arrow from (x,y) over (dx,dy)
function arrow(v, x, y, dx, dy, color, width){
  const c = v.ctx, w = width || 4, len = Math.hypot(dx, dy);
  if (len < 2) return;
  const ux = dx / len, uy = dy / len, head = Math.min(14, len * 0.6) * Math.max(1, w / 3.5), x1 = x + dx, y1 = y + dy;
  line(v, x, y, x1 - ux * head * 0.8, y1 - uy * head * 0.8, color, w);
  c.fillStyle = color; c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x1 - ux * head - uy * head * 0.55, y1 - uy * head + ux * head * 0.55);
  c.lineTo(x1 - ux * head + uy * head * 0.55, y1 - uy * head - ux * head * 0.55);
  c.closePath(); c.fill();
}

// text with a white edge, always inside the view
function label(v, text, x, y, color, align, size){
  const c = v.ctx, s = size || 15;
  c.font = '700 ' + s + 'px ' + COL.body;
  const w = c.measureText(text).width, left = align === 'center' ? w / 2 : align === 'right' ? w : 0;
  const X = clamp(x - left, 6, Math.max(6, v.w - w - 6)), Y = clamp(y, s, v.h - 6);
  c.textAlign = 'left'; c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.lineJoin = 'round';
  c.strokeText(text, X, Y); c.fillStyle = color || COL.fg; c.fillText(text, X, Y);
}

// arrow with its name: above a horizontal arrow, next to the tip of another arrow
function vector(v, x, y, dx, dy, color, text, width){
  if (Math.hypot(dx, dy) < 2) return;
  arrow(v, x, y, dx, dy, color, width);
  if (!text) return;
  if (Math.abs(dy) < 0.25 * Math.abs(dx)) label(v, text, x + dx / 2, y + dy / 2 - 10, color, 'center');
  else label(v, text, x + dx + (dx < -2 ? -8 : 8), y + dy + (dy > 0 ? 4 : 10), color, dx < -2 ? 'right' : 'left');
}

// ============================================================================================================================


// Graphs =========================================================================================================================

// grid and axes; returns the functions X() and Y() that turn a value into a place in the graph
function axes(v, o){
  const x0 = o.x0 || 0, y0 = o.y0 || 0, L = 58, R = v.w - 18, T = 34, B = v.h - 42;
  const g = { L, R, T, B, X: x => L + (x - x0) / (o.x1 - x0) * (R - L), Y: y => B - (y - y0) / (o.y1 - y0) * (B - T) };
  const c = v.ctx, sx = niceStep((o.x1 - x0) / 6), sy = niceStep((o.y1 - y0) / 5), base = g.Y(clamp(0, y0, o.y1));
  const dec = s => Math.max(0, -Math.floor(Math.log10(s) + 1e-9));
  for (let i = Math.ceil(x0 / sx - 1e-9); i * sx <= o.x1 + 1e-9; i++){
    line(v, g.X(i * sx), T, g.X(i * sx), B, COL.grid, 1);
    c.font = '12px ' + COL.mono; c.fillStyle = COL.muted; c.textAlign = 'center';
    c.fillText(fmt(i * sx, dec(sx)), g.X(i * sx), B + 16);
  }
  for (let i = Math.ceil(y0 / sy - 1e-9); i * sy <= o.y1 + 1e-9; i++){
    line(v, L, g.Y(i * sy), R, g.Y(i * sy), COL.grid, 1);
    c.font = '12px ' + COL.mono; c.fillStyle = COL.muted; c.textAlign = 'right';
    c.fillText(fmt(i * sy, dec(sy)), L - 6, g.Y(i * sy) + 4);
  }
  arrow(v, L, base, R - L + 8, 0, COL.fg, 1.8);
  arrow(v, L, B, 0, T - B - 12, COL.fg, 1.8);
  label(v, o.xLabel, R, B + 35, COL.fg, 'right');
  label(v, o.yLabel, L + 10, T - 14, COL.fg);
  return g;
}

// line through the points [x, y], only inside the axes
function plot(v, g, points, color, width, dash){
  const c = v.ctx;
  c.save(); c.beginPath(); c.rect(g.L, g.T - 6, g.R - g.L + 6, g.B - g.T + 12); c.clip();
  c.strokeStyle = color; c.lineWidth = width || 3; c.lineJoin = 'round'; c.setLineDash(dash || []);
  c.beginPath();
  points.forEach((p, i) => i ? c.lineTo(g.X(p[0]), g.Y(p[1])) : c.moveTo(g.X(p[0]), g.Y(p[1])));
  c.stroke(); c.restore();
}

// points of a function y = f(x), to use with plot()
function curve(f, x0, x1){
  return Array.from({ length: 201 }, (_, i) => { const x = x0 + (x1 - x0) * i / 200; return [x, f(x)]; });
}

// coloured area between the x-axis and y = f(x)
function area(v, g, f, x0, x1, color){
  if (x1 <= x0) return;
  const c = v.ctx;
  c.save(); c.globalAlpha = 0.28; c.fillStyle = color; c.beginPath(); c.moveTo(g.X(x0), g.Y(0));
  for (const p of curve(f, x0, x1)) c.lineTo(g.X(p[0]), g.Y(p[1]));
  c.lineTo(g.X(x1), g.Y(0)); c.closePath(); c.fill(); c.restore();
}

// live dot with dashed lines to the axes
function dot(v, g, x, y, color){
  line(v, g.X(x), g.Y(0), g.X(x), g.Y(y), COL.muted, 1, [3, 4]);
  line(v, g.L, g.Y(y), g.X(x), g.Y(y), COL.muted, 1, [3, 4]);
  circle(v, g.X(x), g.Y(y), 7, color || COL.force, '#fff', 2.5);
}

// vertical bars next to each other: bars = [{name, value, color, unit}], range from min to max
function bars(v, list, min, max, title, dec){
  const T = 50, B = v.h - 44, Y = y => B - (y - min) / (max - min) * (B - T), step = (v.w - 40) / list.length;
  label(v, title, 14, 24, COL.fg);
  list.forEach((b, i) => {
    const x = 20 + step * (i + 0.5), w = Math.min(64, step * 0.6), y = Y(clamp(b.value, min, max));
    rect(v, x - w / 2, Math.min(y, Y(0)), w, Math.abs(y - Y(0)), b.color);
    label(v, fmt(b.value, dec) + ' ' + b.unit, x, b.value < 0 ? y + 18 : y - 7, b.color, 'center', 14);
    label(v, b.name, x, v.h - 14, COL.fg, 'center', 14);
  });
  line(v, 14, Y(0), v.w - 14, Y(0), COL.fg, 2);
}

// ============================================================================================================================


// Landscape ======================================================================================================================

const IMG_DIR = new URL('img/', document.currentScript.src).href;     // shared folder img/, next to this file
const PICTURES = {};
for (const [key, file] of Object.entries({ tree: 'boom', pine: 'den', cloud: 'wolk', hills: 'heuvels', crate: 'kist' })){
  PICTURES[key] = new Image();
  PICTURES[key].src = IMG_DIR + file + '.svg';
}

function picture(v, key, x, y, w, h){
  if (PICTURES[key].complete && PICTURES[key].naturalWidth) v.ctx.drawImage(PICTURES[key], x, y, w, h);
}

// pseudo-random number between 0 and 1, always the same for the same i (trees and clouds stay on their place)
function rnd(i){
  const r = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return r - Math.floor(r);
}

// sky, clouds, hills, trees and ground. shift = how far we moved (units): far away moves slower (parallax)
function landscape(v, groundY, shift, groundColor){
  const c = v.ctx, sky = c.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#cfe9f8'); sky.addColorStop(1, '#f3fafe');
  rect(v, 0, 0, v.w, groundY, sky);
  const each = (gap, s, fn) => { for (let i = Math.floor(s / gap) - 1; i <= (s + v.w) / gap + 1; i++) fn(i, i * gap - s); };
  each(260, shift * 0.1, (i, x) => picture(v, 'cloud', x + rnd(i) * 120, 14 + rnd(i + 99) * 50, 100, 47));
  each(800, shift * 0.3, (i, x) => picture(v, 'hills', x, groundY - 80, 801, 80));
  each(120, shift * 0.7, (i, x) => {
    if (rnd(i + 3) < 0.25) return;                     // a gap now and then: looks more natural
    const pine = rnd(i + 13) < 0.4, h = 60 + rnd(i + 5) * 35;
    picture(v, pine ? 'pine' : 'tree', x + rnd(i) * 60, groundY - h, h * (pine ? 0.54 : 0.67), h);
  });
  rect(v, 0, groundY, v.w, v.h - groundY, groundColor || '#c9b79c');
  line(v, 0, groundY, v.w, groundY, 'rgba(0,0,0,0.35)', 2);
}

// marks on the ground: a number every "every" metres; X(m) gives the place in units
function metreMarks(v, X, groundY, from, to, every){
  for (let m = Math.ceil(from / every) * every; m <= to; m += every){
    line(v, X(m), groundY + 4, X(m), groundY + 12, COL.fg, 1.5);
    label(v, fmt(m, 0) + ' m', X(m), groundY + 27, COL.fg, 'center', 12);
  }
}

// ============================================================================================================================


// Objects ========================================================================================================================

// wheel with spokes, turn in radians
function wheel(v, x, y, r, turn){
  circle(v, x, y, r, r < 12 ? '#b9c3cb' : null, '#26323c', 3);
  for (let i = 0; i < 3; i++){
    const a = turn + i * Math.PI / 3;
    line(v, x - Math.cos(a) * (r - 2), y - Math.sin(a) * (r - 2), x + Math.cos(a) * (r - 2), y + Math.sin(a) * (r - 2), '#7a8a96', 1);
  }
}

// person: (x, y) = between the feet, height in units; one arm reaches over (ax, ay) from the shoulder
function person(v, x, y, height, ax, ay, color){
  const u = height / 80, c = v.ctx, shoulder = y - 56 * u;
  line(v, x, y - 32 * u, x - 9 * u, y - 2, '#33475b', 7 * u);
  line(v, x, y - 32 * u, x + 9 * u, y - 2, '#33475b', 7 * u);
  c.fillStyle = color || COL.force;
  c.beginPath(); c.roundRect(x - 9 * u, y - 60 * u, 18 * u, 32 * u, 6 * u); c.fill();
  line(v, x, shoulder, x + ax * u, shoulder + ay * u, '#e0ac86', 5 * u);
  circle(v, x, y - 70 * u, 9 * u, '#e0ac86');
  c.fillStyle = '#5d3c1e'; c.beginPath(); c.arc(x, y - 72 * u, 9 * u, Math.PI, 0); c.fill();
}

// cyclist riding to the right, (x, y) = middle of the bike on the road, turn = angle of the wheels
function cyclist(v, x, y, turn){
  const c = v.ctx, frame = '#e0662b', skin = '#e0ac86', pedal = turn * 0.4;
  wheel(v, x - 36, y - 23, 22, turn); wheel(v, x + 36, y - 23, 22, turn);
  const crankX = x - 4, crankY = y - 24, seatX = x - 14, seatY = y - 62, barX = x + 26, barY = y - 62;
  line(v, x - 36, y - 23, crankX, crankY, frame, 4);
  line(v, crankX, crankY, seatX, seatY, frame, 4);
  line(v, x - 36, y - 23, x - 12, y - 54, frame, 4);
  line(v, crankX, crankY, x + 27, y - 54, frame, 4);
  line(v, x - 12, y - 54, x + 27, y - 54, frame, 4);
  line(v, x + 36, y - 23, barX, barY, frame, 4);
  line(v, x - 22, y - 63, x - 6, y - 63, '#26323c', 5);
  for (const side of [Math.PI, 0]){                    // legs: hip, knee and foot on the pedal
    const footX = crankX + Math.cos(pedal + side) * 9, footY = crankY + Math.sin(pedal + side) * 9;
    const kneeX = (seatX + footX) / 2 + 13, kneeY = (seatY + footY) / 2 - 3;
    line(v, seatX, seatY - 4, kneeX, kneeY, side ? '#c98f68' : skin, 7);
    line(v, kneeX, kneeY, footX, footY, side ? '#c98f68' : skin, 6);
  }
  line(v, seatX, seatY - 5, x + 10, y - 92, '#f2b705', 14);
  line(v, x + 10, y - 90, barX, barY, skin, 5);
  circle(v, x + 20, y - 102, 9, skin);
  c.fillStyle = '#1f6fd1'; c.beginPath(); c.arc(x + 19, y - 104, 11, Math.PI * 0.95, Math.PI * 1.98); c.fill();
}

// ============================================================================================================================
