// Change of the magnitude of the velocity (Genie 3.2, H5 §2.2): a curling stone on ice.
// Fres in the sense of v: speeds up. Fres against v: slows down. Fres = 0: the velocity does not change.

// constants =====================================================================================================================
const MASS = 20;           // kg, curling stone
const V_START = 3;         // m/s
const V_MAX = 8;           // m/s, top of the graph
const TIME_WINDOW = 12;    // s, width of the graph
const UNITS_PER_N = 5;
const UNITS_PER_V = 26;    // units per m/s
const UNITS_PER_M = 70;
const GHOST_TIME = 1;      // s, every second we leave a copy of the velocity arrow

// ============================================================================================================================


// Simulation =====================================================================================================================

let t, x, vel, history, ghosts;

const force = slider('fSlider', 0, 'N');
const showGhosts = toggle('ghostBtn', true);
const showF = toggle('forcesBtn', true);
for (const [id, F] of [['forwardBtn', 10], ['zeroBtn', 0], ['backBtn', -10]]) button(id, () => force.set(F));

function reset(){
  t = 0; x = 0; vel = V_START; history = []; ghosts = [];
  force.set(0); step(0);
}

function step(dt){
  vel += force.value / MASS * dt;
  if (vel <= 0 && force.value < 0){ vel = 0; force.set(0); }            // braking stops when the stone stands still
  if (vel >= V_MAX){ vel = V_MAX; if (force.value > 0) force.set(0); }  // the stone leaves our hand
  x += vel * dt; t += dt;
  if (dt) history.push([t, vel]);
  while (history.length && history[0][0] < t - TIME_WINDOW - 1) history.shift();
  if (t >= ghosts.length * GHOST_TIME) ghosts.push({ x, v: vel });
}

function show(){
  const F = force.value;
  tile('rF', fmt(Math.abs(F), 0) + ' N');
  tile('rZin', F === 0 ? 'geen' : F > 0 ? 'zelfde als v' : 'tegengesteld');
  tile('rV', fmt(vel, 2) + ' m/s');
  tile('rT', fmt(t, 1) + ' s');
  if (F === 0) stateTile(vel === 0 ? 'rust' : 'snelheid blijft constant', true);
  else stateTile(F > 0 ? 'versnelt' : 'vertraagt', false);
}

// ============================================================================================================================


// Drawing ========================================================================================================================

function draw(){
  drawScene(); drawGraph();
}

function drawScene(){
  const v = scene, c = v.ctx, y0 = v.h * 0.6, cx = v.w * 0.4, X = m => cx + (m - x) * UNITS_PER_M;
  landscape(v, y0 - 34, x * UNITS_PER_M, '#e4f3fb');
  line(v, 0, y0 + 4, v.w, y0 + 4, '#a9d2e8', 2);
  metreMarks(v, X, y0 + 2, x - cx / UNITS_PER_M, x + (v.w - cx) / UNITS_PER_M, 1);
  if (showGhosts.on){                                                   // velocity arrow after every second
    ghosts.forEach((g, i) => {
      if (X(g.x) < -150 || X(g.x) > v.w) return;
      const Y = y0 + 52 + (i % 3) * 24;                                 // three rows, so the arrows do not overlap
      circle(v, X(g.x), Y, 3, COL.speed);
      c.globalAlpha = 0.6; arrow(v, X(g.x), Y, g.v * UNITS_PER_V, 0, COL.speed, 3); c.globalAlpha = 1;
    });
    label(v, 'v na elke seconde', 10, v.h - 10, COL.muted, 'left', 13);
  }
  c.fillStyle = '#8d99a3'; c.beginPath(); c.roundRect(cx - 38, y0 - 26, 76, 28, 13); c.fill();       // stone
  rect(v, cx - 38, y0 - 15, 76, 5, '#d9e0e5');
  c.fillStyle = '#d2483b'; c.beginPath(); c.roundRect(cx - 24, y0 - 34, 48, 9, 4); c.fill();
  line(v, cx - 14, y0 - 34, cx - 14, y0 - 46, '#d2483b', 6); line(v, cx - 14, y0 - 46, cx + 16, y0 - 46, '#d2483b', 6);

  vector(v, cx, y0 - 64, vel * UNITS_PER_V, 0, COL.speed, 'v = ' + fmt(vel, 1) + ' m/s');
  if (showF.on) vector(v, cx + 40 * Math.sign(force.value), y0 - 12, force.value * UNITS_PER_N, 0, COL.force, 'Fres = ' + fmt(Math.abs(force.value), 0) + ' N', 5);
}

function drawGraph(){
  const start = Math.max(0, t - TIME_WINDOW);
  const g = axes(graph, { x0: start, x1: start + TIME_WINDOW, y1: V_MAX * 1.05, xLabel: 't (s)', yLabel: 'v (m/s)' });
  plot(graph, g, history, COL.speed, 3);
  dot(graph, g, Math.max(t, start), vel);
}

// ============================================================================================================================

startSim({ reset, step, show, draw });
