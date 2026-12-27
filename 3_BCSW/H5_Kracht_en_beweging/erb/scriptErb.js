// Resulting force and uniform motion (Genie 3.2, H5 §1.2): a cyclist who pushes against friction and air resistance.
// Constant velocity <=> resulting force = 0. More wind: the cyclist has to push harder for the same velocity.
// The numbers follow the book: at 45 km/h the resistance is 600 N, with strong headwind 800 N.

// constants =====================================================================================================================
const MASS = 75;           // kg
const F_ROLL = 100;        // N, friction with the road
const AIR = 3.2;           // N per (m/s)², air resistance
const WIND = 200;          // N, extra resistance with strong headwind
const V_START = 12.5;      // m/s = 45 km/h
const TIME_WINDOW = 20;    // s, width of the graph
const UNITS_PER_N = 0.12;
const UNITS_PER_M = 22;

// ============================================================================================================================


// Simulation =====================================================================================================================

let t, x, vel, Fw, history;

const force = slider('fSlider', 0, 'N');
const wind = toggle('windBtn', false);
const showY = toggle('forcesBtn', false);
const showV = toggle('vBtn', true);
button('balanceBtn', () => force.set(Math.round(resistance())));
const resistance = () => F_ROLL + AIR * vel * vel + (wind.on ? WIND : 0);

function reset(){
  t = 0; x = 0; vel = V_START; history = [];
  force.set(Math.round(resistance()));
  step(0);
}

function step(dt){
  Fw = resistance();
  if (vel < 0.02 && force.value <= Fw){ vel = 0; Fw = force.value; }    // standing still: friction is as large as the push
  vel = Math.max(0, vel + (force.value - Fw) / MASS * dt);
  x += vel * dt; t += dt;
  if (dt) history.push([t, vel * 3.6]);
  while (history.length && history[0][0] < t - TIME_WINDOW - 1) history.shift();
}

// the slider moves in steps of 1 N, so differences below 1 N count as equal
const Fres = () => Math.abs(force.value - Fw) < 1 ? 0 : force.value - Fw;

function show(){
  tile('rF', fmt(force.value, 0) + ' N');
  tile('rFw', fmt(Fw, 0) + ' N');
  tile('rFres', fmt(Math.abs(Fres()), 0) + ' N' + (Fres() > 0 ? ' →' : Fres() < 0 ? ' ←' : ''));
  tile('rV', fmt(vel * 3.6, 1) + ' km/h');
  if (Fres() === 0) stateTile(vel === 0 ? 'rust' : 'ERB: constante snelheid', true);
  else stateTile(Fres() > 0 ? 'versnelt' : 'vertraagt', false);
}

// ============================================================================================================================


// Drawing ========================================================================================================================

function draw(){
  drawScene(); drawGraph();
}

function drawScene(){
  const v = scene, y0 = v.h * 0.72, cx = v.w / 2, k = UNITS_PER_N, cy = y0 - 62;
  landscape(v, y0, x * UNITS_PER_M, '#b7bfc6');
  for (let i = -((x * UNITS_PER_M) % 80); i < v.w; i += 80) line(v, i, y0 + 34, i + 40, y0 + 34, '#fff', 4);
  if (wind.on) for (let i = 0; i < 9; i++){                             // wind lines blow to the left
    const wx = v.w + 60 - ((t * 260 + i * 97) % (v.w + 120)), wy = 60 + rnd(i) * (y0 - 100);
    line(v, wx, wy, wx + 34, wy, '#ffffff', 3); line(v, wx, wy, wx + 34, wy, '#7fa6c4', 1.5);
  }
  cyclist(v, cx, y0, x * UNITS_PER_M / 22);
  if (showY.on){
    vector(v, cx - 6, cy, 0, 78, COL.fz, 'Fz');
    vector(v, cx + 8, y0, 0, -78, COL.fn, 'Fn');
  }
  vector(v, cx + 44, cy, force.value * k, 0, COL.force, 'F = ' + fmt(force.value, 0) + ' N');
  vector(v, cx - 44, cy, -Fw * k, 0, COL.friction, 'Fw = ' + fmt(Fw, 0) + ' N');
  if (showV.on && vel > 0) vector(v, cx - 30, y0 - 128, vel * 7, 0, COL.speed, 'v');
}

function drawGraph(){
  const start = Math.max(0, t - TIME_WINDOW);
  const g = axes(graph, { x0: start, x1: start + TIME_WINDOW, y1: 80, xLabel: 't (s)', yLabel: 'v (km/h)' });
  plot(graph, g, history, COL.speed, 3);
  dot(graph, g, Math.max(t, start), Math.min(80, vel * 3.6));
}

// ============================================================================================================================

startSim({ reset, step, show, draw });
