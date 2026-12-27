// Resulting force and rest (Genie 3.2, H4 §1.2): two children push against a hay bale.
// x-direction: F1 to the right and F2 to the left. y-direction: Fz and Fn. At rest the resulting force is 0 in both directions.
// Friction is neglected, just like in the book.

// constants =====================================================================================================================
const MASS = 250;          // kg, hay bale
const R = 66;              // units, radius of the bale
const UNITS_PER_N = 0.12;  // arrows in the x-direction (Fz and Fn are drawn on another scale)
const UNITS_PER_M = 60;
const V_MAX = 6;           // m/s, the children cannot run faster

// ============================================================================================================================


// Simulation =====================================================================================================================

let x, vel, Fx;                                     // position (m), velocity (m/s), resulting force in the x-direction (N)

const f1 = slider('f1Slider', 0, 'N');
const f2 = slider('f2Slider', 0, 'N');
const showY = toggle('forcesBtn', true);
const showRes = toggle('resBtn', true);
button('equalBtn', () => f2.set(f1.value));

function reset(){
  x = 0; vel = 0;
  f1.set(300); f2.set(300);
  step(0);
}

function step(dt){
  Fx = f1.value - f2.value;
  vel = clamp(vel + Fx / MASS * dt, -V_MAX, V_MAX);
  x += vel * dt;
}

function show(){
  tile('rF1', fmt(f1.value, 0) + ' N');
  tile('rF2', fmt(f2.value, 0) + ' N');
  tile('rFx', fmt(Math.abs(Fx), 0) + ' N' + (Fx > 0 ? ' →' : Fx < 0 ? ' ←' : ''));
  tile('rFy', '0 N');
  if (Fx !== 0) stateTile('snelheid verandert', false);
  else if (vel === 0) stateTile('rust: snelheid blijft 0', true);
  else stateTile('snelheid blijft constant', true);
}

// ============================================================================================================================


// Drawing ========================================================================================================================

function draw(){
  drawScene(); drawBalance();
}

function drawScene(){
  const v = scene, cx = v.w / 2, y0 = v.h * 0.76, cy = y0 - R;
  landscape(v, y0, x * UNITS_PER_M, '#d9c27a');
  const step = vel === 0 ? 0 : Math.sin(x * 6) * 4;
  person(v, cx - R - 34 + step / 4, y0, 88, 32, 4, '#c0392b');
  person(v, cx + R + 34 + step / 4, y0, 88, -32, 4, '#2f7d5b');
  label(v, 'Jonas', cx - R - 40, y0 - 96, '#c0392b', 'center', 13);
  label(v, 'Lukas', cx + R + 40, y0 - 96, '#2f7d5b', 'center', 13);

  circle(v, cx, cy, R, '#e2bd57', '#a9822c', 3);                        // bale: straw rolled up in a spiral
  const c = v.ctx; c.strokeStyle = '#b98f35'; c.lineWidth = 1.5; c.beginPath();
  for (let a = 0; a < 38; a += 0.15){ const r = a * 1.65; c.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
  c.stroke();

  if (showY.on){
    vector(v, cx - 8, cy, 0, 78, COL.fz, 'Fz');
    vector(v, cx + 8, y0, 0, -78, COL.fn, 'Fn');
  }
  const k = UNITS_PER_N, yF = cy - 14;
  arrow(v, cx - R, yF, f1.value * k, 0, '#c0392b');
  arrow(v, cx + R, yF, -f2.value * k, 0, '#2f7d5b');
  if (f1.value) label(v, 'F1', cx - R + 12, yF - 10, '#c0392b', 'center');
  if (f2.value) label(v, 'F2', cx + R - 12, yF - 10, '#2f7d5b', 'center');
  if (Math.abs(vel) > 0.01) vector(v, cx, cy - R - 16, vel * 25, 0, COL.speed, 'v');
}

// right: the forces per direction, drawn from one point, so the class sees whether they cancel out
function drawBalance(){
  const v = graph, cx = v.w / 2, k = Math.min(0.32, (v.w / 2 - 30) / 500);
  const yx = 78, yy = v.h * 0.68;
  label(v, 'x-richting', 14, 26, COL.fg);
  line(v, 14, yx, v.w - 14, yx, COL.grid, 2);
  vector(v, cx, yx, f1.value * k, 0, '#c0392b', 'F1 = ' + fmt(f1.value, 0) + ' N', 5);
  vector(v, cx, yx, -f2.value * k, 0, '#2f7d5b', 'F2 = ' + fmt(f2.value, 0) + ' N', 5);
  circle(v, cx, yx, 5, COL.fg);
  if (showRes.on){
    if (Fx !== 0) vector(v, cx, yx + 34, Fx * k, 0, COL.fg, '', 6);
    label(v, 'Fres,x = ' + fmt(Math.abs(Fx), 0) + ' N', cx, yx + 58, Fx === 0 ? COL.fn : COL.fg, 'center');
  }
  line(v, 14, yx + 74, v.w - 14, yx + 74, COL.line, 1);

  label(v, 'y-richting', 14, yx + 98, COL.fg);
  const y1 = yy + 10, len = Math.min(62, v.h - y1 - 34);
  vector(v, cx - 60, y1, 0, len, COL.fz, 'Fz = ' + fmt(MASS * G, 0) + ' N', 5);
  vector(v, cx - 60, y1, 0, -len, COL.fn, 'Fn = ' + fmt(MASS * G, 0) + ' N', 5);
  circle(v, cx - 60, y1, 5, COL.fg);
  if (showRes.on) label(v, 'Fres,y = 0 N', cx + 90, y1 + 5, COL.fn, 'left');
}

// ============================================================================================================================

startSim({ reset, step, show, draw });
