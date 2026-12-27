// Change of the direction of the velocity (Genie 3.2, H5 §2.3): hammer throw, seen from above.
// The rope pulls the ball towards the centre, so the direction of v changes all the time. After the release Fres = 0: the ball goes straight on.

// constants =====================================================================================================================
const TIME_SCALE = 0.35;   // the real throw is too fast to follow
const UNITS_PER_V = 6;     // units per m/s
const TRAIL_MAX = 500;

// ============================================================================================================================


// Simulation =====================================================================================================================

// the ball turns counterclockwise; x to the right and y up, in m, from the centre
let angle, x, y, vx, vy, free, trail;

const speed = slider('vSlider', 0, 'm/s', () => { if (free) reset(); });
const radius = slider('rSlider', 1, 'm', () => { if (free) reset(); });
const showV = toggle('vBtn', true);
const showF = toggle('forcesBtn', true);
const showTrail = toggle('trailBtn', true);
const releaseBtn = button('releaseBtn', () => { if (free) reset(); else free = true; });

function reset(){
  angle = 0; free = false; trail = [];
  step(0);
}

function step(dt){
  dt *= TIME_SCALE;
  if (!free){
    angle += speed.value / radius.value * dt;
    x = radius.value * Math.cos(angle); y = radius.value * Math.sin(angle);
    vx = -speed.value * Math.sin(angle); vy = speed.value * Math.cos(angle);
  } else { x += vx * dt; y += vy * dt; }
  trail.push([x, y]);
  if (trail.length > TRAIL_MAX) trail.shift();
}

function show(){
  tile('rV', fmt(speed.value, 0) + ' m/s');
  tile('rDir', free ? 'constant' : 'verandert');
  tile('rF', free ? 'geen' : 'naar binnen');
  tile('rBaan', free ? 'rechte lijn' : 'cirkel');
  releaseBtn.textContent = free ? 'Opnieuw slingeren' : 'Loslaten';
  if (free) stateTile('losgelaten: Fres = 0', true);
  else stateTile('v verandert van richting', false);
}

// ============================================================================================================================


// Drawing ========================================================================================================================

function draw(){
  drawScene(); drawVelocity();
}

function drawScene(){
  const v = scene, c = v.ctx, s = 42, cx = v.w / 2, cy = v.h / 2, X = m => cx + m * s, Y = m => cy - m * s;
  rect(v, 0, 0, v.w, v.h, '#b9dba0');
  circle(v, cx, cy, 36, '#d6dce0', '#ffffff', 3);
  circle(v, cx, cy, radius.value * s, null, 'rgba(20,32,43,0.35)', 1.5);
  if (showTrail.on){ c.strokeStyle = COL.force; c.lineWidth = 2.5; c.beginPath(); trail.forEach(p => c.lineTo(X(p[0]), Y(p[1]))); c.stroke(); }

  const hand = [cx + 20 * Math.cos(angle), cy - 20 * Math.sin(angle)];  // thrower from above: shoulders, arms and head
  if (!free) line(v, ...hand, X(x), Y(y), '#4b5963', 2);
  c.save(); c.translate(cx, cy); c.rotate(-angle);
  line(v, 0, -11, 20, 0, '#e0ac86', 5); line(v, 0, 11, 20, 0, '#e0ac86', 5);
  c.fillStyle = COL.speed; c.beginPath(); c.ellipse(0, 0, 8, 15, 0, 0, Math.PI * 2); c.fill();
  c.restore(); circle(v, cx, cy, 7, '#5d3c1e');

  circle(v, X(x), Y(y), 9, '#4b5963', '#26323c', 2);
  const k = UNITS_PER_V;
  if (showF.on && !free) vector(v, X(x), Y(y), -48 * Math.cos(angle), 48 * Math.sin(angle), COL.force, 'Fres', 5);
  if (showV.on) vector(v, X(x), Y(y), vx * k, -vy * k, COL.speed, 'v');
}

// right: only the velocity vector, always from the same point: the length stays, the direction changes
function drawVelocity(){
  const v = graph, c = v.ctx, cx = v.w / 2, cy = v.h / 2 + 8, k = Math.min(v.w, v.h) * 0.36 / 25, R = speed.value * k;
  label(v, 'Snelheidsvector: grootte en richting', 14, 24, COL.fg);
  line(v, cx - 150, cy, cx + 150, cy, COL.grid, 2); line(v, cx, cy - 130, cx, cy + 130, COL.grid, 2);
  circle(v, cx, cy, R, null, COL.eq, 1.2);
  for (let i = 5; i >= 0; i--){                                         // older velocity vectors, lighter
    const j = trail.length - 1 - i * 9, w = speed.value / radius.value * TIME_SCALE * 0.15 * i;
    if (free && i || j < 0) continue;
    const a = Math.atan2(vy, vx) - w;
    c.globalAlpha = i ? 0.35 - i * 0.05 : 1;
    arrow(v, cx, cy, R * Math.cos(a), -R * Math.sin(a), COL.speed, i ? 3 : 5);
  }
  c.globalAlpha = 1;
  const a = Math.atan2(vy, vx);
  label(v, 'v = ' + fmt(speed.value, 0) + ' m/s', cx + (R + 24) * Math.cos(a), cy - (R + 24) * Math.sin(a) + 5, COL.speed, 'center');
  label(v, free ? 'richting blijft gelijk' : 'grootte blijft gelijk, richting verandert', 14, v.h - 12, COL.muted, 'left', 14);
}

// ============================================================================================================================

startSim({ reset, step, show, draw });
