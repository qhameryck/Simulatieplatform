// Change of the direction of the velocity (Genie 3.2, H5 §2.3): a car in a bend, seen from above.
// Friction with the road pulls the car towards the centre of the bend. On ice this friction is too small: the car goes (almost) straight on.

// constants =====================================================================================================================
const MASS = 1000;         // kg
const RADIUS = 20;         // m, radius of the bend
const ROAD = 8;            // m, width of the road
const LEAD = 18;           // m, straight part before the bend
const MU = { dry: 0.9, wet: 0.5, ice: 0.1 };      // friction coefficient of rubber on the road
const COLORS = { dry: '#8c979f', wet: '#66788a', ice: '#cfe6f2' };
const SCALE = 6;           // units per m
const V_MAX = 70;          // km/h, end of the slider
const BRAKE = 6;           // m/s², on the grass the car slows down quickly

// ============================================================================================================================


// Simulation =====================================================================================================================

// place of the car in m: x to the right and y up, from the start of the bend; the centre of the bend is (RADIUS, 0)
let x, y, angle, vel, driving, off, path;           // angle: 0 = up, pi/2 = to the right
let needed, FwMax, Fw;

const speed = slider('vSlider', 0, 'km/h', () => reset());                 // new speed: back to the start
const roadSel = choice('roadSel', () => reset());
const showV = toggle('vBtn', true);
const showF = toggle('forcesBtn', true);
button('startBtn', () => { reset(); driving = true; });

const need = kmh => MASS * (kmh / 3.6) ** 2 / RADIUS;      // N, force needed to follow the bend

function reset(){
  x = 0; y = -LEAD; angle = 0; vel = speed.value / 3.6; driving = false; off = false; path = [];
  FwMax = MU[roadSel.value] * MASS * G; needed = need(speed.value); Fw = 0;
}

function step(dt){
  if (!driving) return;
  const bending = y >= 0 && angle < Math.PI / 2;
  Fw = bending ? Math.min(needed, FwMax) : 0;                           // sideways friction, never more than Fw,max
  if (off){ Fw = 0; vel = Math.max(0, vel - BRAKE * dt); }
  if (Fw) angle = Math.min(Math.PI / 2, angle + Fw / (MASS * vel) * dt);
  x += vel * Math.sin(angle) * dt; y += vel * Math.cos(angle) * dt;
  if (needed <= FwMax && angle === Math.PI / 2) y = RADIUS;             // removes the small rounding error after the bend
  path.push([x, y]);
  if (distance() > ROAD / 2 + 0.3) off = true;
  if (vel === 0 || x > 75 || y > 75) driving = false;
}

// distance to the middle of the road
function distance(){
  if (y < 0) return Math.abs(x);
  if (x > RADIUS) return Math.abs(y - RADIUS);
  return Math.abs(Math.hypot(x - RADIUS, y) - RADIUS);
}

function show(){
  tile('rV', fmt(vel * 3.6, 0) + ' km/h');
  tile('rNeed', fmt(needed / 1000, 2) + ' kN');
  tile('rMax', fmt(FwMax / 1000, 2) + ' kN');
  tile('rFw', off ? '–' : fmt(Fw / 1000, 2) + ' kN');
  if (off) stateTile('uit de bocht: wrijving te klein', false);
  else if (Fw) stateTile('richting van v verandert', false);
  else stateTile(driving ? 'rechtdoor: v verandert niet' : 'klaar om te vertrekken', true);
}

// ============================================================================================================================


// Drawing ========================================================================================================================

function draw(){
  drawScene(); drawGraph();
}

function drawScene(){
  const v = scene, c = v.ctx, ox = 105, oy = v.h - LEAD * SCALE - 24, s = SCALE;
  const X = m => ox + m * s, Y = m => oy - m * s, kind = roadSel.value;
  rect(v, 0, 0, v.w, v.h, kind === 'ice' ? '#edf5ef' : '#b9dba0');
  for (let i = 0; i < 14; i++){                                         // trees, not on the road
    const tx = rnd(i) * v.w, ty = rnd(i + 40) * v.h, mx = (tx - ox) / s, my = (oy - ty) / s;
    const d = my < 0 ? Math.abs(mx) : mx > RADIUS ? Math.abs(my - RADIUS) : Math.abs(Math.hypot(mx - RADIUS, my) - RADIUS);
    if (d > 8) circle(v, tx, ty, 9 + rnd(i + 9) * 6, '#7fb368', '#5f9450');
  }
  for (const [w, col, dash] of [[ROAD * s + 4, '#ffffff', []], [ROAD * s, COLORS[kind], []], [2, '#ffffff', [12, 12]]]){
    c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'butt'; c.setLineDash(dash);
    c.beginPath(); c.moveTo(X(0), v.h + 10); c.lineTo(X(0), Y(0)); c.arc(X(RADIUS), Y(0), RADIUS * s, Math.PI, Math.PI * 1.5); c.lineTo(v.w + 10, Y(RADIUS)); c.stroke();
  }
  c.setLineDash([]);
  circle(v, X(RADIUS), Y(0), 4, COL.fg); label(v, 'middelpunt', X(RADIUS) + 8, Y(0) + 5, COL.fg, 'left', 13);
  c.strokeStyle = COL.force; c.lineWidth = 2.5; c.beginPath(); path.forEach(p => c.lineTo(X(p[0]), Y(p[1]))); c.stroke();

  c.save(); c.translate(X(x), Y(y)); c.rotate(angle);                   // car seen from above, nose up
  c.fillStyle = '#d2483b'; c.beginPath(); c.roundRect(-7, -13, 14, 26, 4); c.fill();
  rect(v, -5, -6, 10, 4, '#dff1fa'); rect(v, -5, 6, 10, 3, '#dff1fa');
  c.restore();
  if (showV.on) vector(v, X(x), Y(y), vel * 3.5 * Math.sin(angle), -vel * 3.5 * Math.cos(angle), COL.speed, 'v');
  if (showF.on && Fw) vector(v, X(x), Y(y), Fw * 0.009 * Math.cos(angle), Fw * 0.009 * Math.sin(angle), COL.friction, 'Fw');
}

function drawGraph(){
  const yMax = need(V_MAX) / 1000, v = graph;
  const g = axes(v, { x1: V_MAX, y1: yMax, xLabel: 'v (km/h)', yLabel: 'kracht (kN)' });
  plot(v, g, curve(k => need(k) / 1000, 0, V_MAX), COL.speed, 3);
  line(v, g.L, g.Y(FwMax / 1000), g.R, g.Y(FwMax / 1000), COL.friction, 3);
  label(v, 'Fw,max: grootste wrijving', g.L + 8, g.Y(FwMax / 1000) - 8, COL.friction, 'left', 14);
  label(v, 'nodig voor de bocht', g.X(V_MAX * 0.79), g.Y(yMax * 0.72), COL.speed, 'right', 14);
  dot(v, g, speed.value, needed / 1000);
}

// ============================================================================================================================

startSim({ reset, step, show, draw });
