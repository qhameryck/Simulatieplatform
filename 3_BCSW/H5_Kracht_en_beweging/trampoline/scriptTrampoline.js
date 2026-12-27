// Change of the sense of the velocity (Genie 3.2, H5 §2.4): Amber on a trampoline.
// At the lowest point v = 0, but the trampoline pushes hardest there: the sense of v changes. Air resistance is neglected.

// constants =====================================================================================================================
const STIFFNESS = 6000;    // N/m, trampoline
const TIME_SCALE = 0.6;    // a little slower than in real life
const TIME_WINDOW = 4;     // s, width of the graph
const SUBSTEPS = 20;       // small steps: the bounce is fast
const UNITS_PER_M = 62;
const UNITS_PER_N = 0.032;
const UNITS_PER_V = 13;    // units per m/s
const PERSON = 78;         // units, height of Amber

// ============================================================================================================================


// Simulation =====================================================================================================================

let t, y, vel, m, Fz, Fv, history;                  // y = height of the feet above the mat (m), vel > 0 = up

const height = slider('hSlider', 1, 'm', () => reset());
const massSel = choice('massSel', () => reset());
const showForces = toggle('forcesBtn', true);
const showV = toggle('vBtn', true);
const showRes = toggle('resBtn', false);
const stopLow = toggle('stopBtn', false);

function reset(){
  t = 0; y = height.value; vel = 0; m = parseFloat(massSel.value); Fz = m * G; Fv = 0; history = [];
}

function step(dt){
  dt *= TIME_SCALE / SUBSTEPS;
  if (!dt) return;
  for (let i = 0; i < SUBSTEPS; i++){
    const before = vel;
    vel += (Math.max(0, -y) * STIFFNESS / m - G) * dt;
    y += vel * dt; t += dt;
    if (before < 0 && vel >= 0 && y < 0 && stopLow.on){ vel = 0; sim.setPaused(true); break; }
  }
  Fv = Math.max(0, -y) * STIFFNESS;
  history.push([t, vel]);
  while (history.length && history[0][0] < t - TIME_WINDOW - 1) history.shift();
}

function show(){
  const F = Fv - Fz;
  tile('rV', fmt(Math.abs(vel), 1) + ' m/s' + (vel > 0.05 ? ' ↑' : vel < -0.05 ? ' ↓' : ''));
  tile('rFz', fmt(Fz, 0) + ' N');
  tile('rFv', fmt(Fv, 0) + ' N');
  tile('rFres', fmt(Math.abs(F), 0) + ' N' + (F > 0 ? ' ↑' : ' ↓'));
  if (Math.abs(vel) < 0.15 && y < 0) stateTile('keerpunt: v = 0, Fres omhoog', false);
  else if (vel < 0) stateTile(F > 0 ? 'daalt en vertraagt' : 'daalt en versnelt', false);
  else stateTile(F > 0 ? 'stijgt en versnelt' : 'stijgt en vertraagt', false);
}

// ============================================================================================================================


// Drawing ========================================================================================================================

function draw(){
  drawScene(); drawGraph();
}

function drawScene(){
  const v = scene, c = v.ctx, cx = v.w / 2, y0 = v.h - 28, mat = y0 - 62, feet = mat - y * UNITS_PER_M;
  landscape(v, y0, 0, '#a9cf8f');
  for (const s of [-1, 1]){ line(v, cx + s * 130, mat, cx + s * 112, y0, '#5b6b78', 6); line(v, cx + s * 130, mat, cx + s * 142, y0, '#5b6b78', 4); }
  const dip = Math.max(0, -y) * UNITS_PER_M;                            // the mat follows the feet
  c.strokeStyle = '#26323c'; c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
  c.moveTo(cx - 130, mat); c.lineTo(cx - 14, mat + dip); c.lineTo(cx + 14, mat + dip); c.lineTo(cx + 130, mat); c.stroke();
  for (const s of [-1, 1]) circle(v, cx + s * 130, mat, 6, COL.speed);
  person(v, cx, feet - 2, PERSON, 20, vel < 0 ? -18 : 14, '#4a8fd0');
  person(v, cx, feet - 2, PERSON, -20, vel < 0 ? -18 : 14, '#4a8fd0');

  const k = UNITS_PER_N, body = feet - PERSON * 0.55;
  if (showForces.on){
    vector(v, cx - 5, body, 0, Fz * k * 1, COL.fz, '');
    label(v, 'Fz', cx - 18, body + Fz * k + 8, COL.fz, 'right');
    vector(v, cx + 5, feet, 0, -Fv * k, COL.force, '');
    if (Fv > 60) label(v, 'Fveer', cx + 18, feet - Fv * k + 10, COL.force);
  }
  if (showRes.on){ vector(v, cx + 84, body, 0, -(Fv - Fz) * k, COL.fg, 'Fres', 5); circle(v, cx + 84, body, 3, COL.fg); }
  if (showV.on){ vector(v, cx - 84, body, 0, -vel * UNITS_PER_V, COL.speed, 'v'); circle(v, cx - 84, body, 3, COL.speed); }
}

function drawGraph(){
  const start = Math.max(0, t - TIME_WINDOW), top = Math.sqrt(2 * G * height.max) * 1.15, v = graph;
  const g = axes(v, { x0: start, x1: start + TIME_WINDOW, y0: -top, y1: top, xLabel: 't (s)', yLabel: 'v (m/s)' });
  label(v, 'omhoog', g.R, g.T + 10, COL.muted, 'right', 13);
  label(v, 'omlaag', g.R, g.B - 6, COL.muted, 'right', 13);
  plot(v, g, history, COL.speed, 3);
  dot(v, g, Math.max(t, start), vel);
}

// ============================================================================================================================

const sim = startSim({ reset, step, show, draw });
