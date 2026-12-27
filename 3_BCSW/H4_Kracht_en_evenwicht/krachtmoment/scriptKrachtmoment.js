// Moment of a force (Genie 3.2, H4 §2.1): M = F · r · sin(theta), positive = counterclockwise.
// Two situations seen from above: a door that turns around its hinge and a spanner that has to loosen a bolt.

// constants =====================================================================================================================
const SETUPS = {           // rMax in m, F in N, need = moment that is needed before it turns (N·m)
  door:    { rMax: 0.90, r: 0.80, F: 20, fMax: 50,  need: 0, dec: 2 },
  spanner: { rMax: 0.20, r: 0.10, F: 30, fMax: 100, need: 5, dec: 2 }
};
const DOOR_SPEED = 0.03;   // rad/s per N·m
const BOLT_SPEED = 0.1;    // rad/s per N·m, once the bolt comes loose
const TURN_LIMIT = 0.9;    // rad, the door or spanner stops here
const ARROW_MAX = 100;     // units, arrow at the largest force

// ============================================================================================================================


// Simulation =====================================================================================================================

let setup, phi, pushing, M;                         // phi = angle of the door or spanner, rad (counterclockwise is positive)

const F = slider('fSlider', 0, 'N');
const r = slider('rSlider', 2, 'm');
const theta = slider('aSlider', 0, '°');
const setupSel = choice('setupSel', () => { load(); reset(); });
const signSel = choice('signSel', () => { phi = 0; });
const graphSel = choice('graphSel', () => {});
const showComp = toggle('compBtn', false);
const pushBtn = button('pushBtn', () => {
  if (Math.abs(phi) >= TURN_LIMIT) phi = 0;         // already at the end: start again
  pushing = !pushing;
});

function load(){
  setup = SETUPS[setupSel.value];
  F.range(0, setup.fMax, 1, setup.F);
  r.range(0, setup.rMax, 0.01, setup.r);
}

function reset(){
  phi = 0; pushing = false; theta.set(90);
  F.set(setup.F); r.set(setup.r);
  step(0);
}

const sign = () => parseFloat(signSel.value);
const moment = (f, arm, deg) => sign() * f * arm * Math.sin(deg * Math.PI / 180);

function step(dt){
  M = moment(F.value, r.value, theta.value);
  if (!pushing || Math.abs(M) < setup.need - 1e-9) return;
  phi += M * (setup.need ? BOLT_SPEED : DOOR_SPEED) * dt;
  if (Math.abs(phi) > TURN_LIMIT){ phi = clamp(phi, -TURN_LIMIT, TURN_LIMIT); pushing = false; }
}

function show(){
  tile('rF', fmt(F.value, 0) + ' N');
  tile('rR', fmt(r.value, 2) + ' m');
  tile('rFl', fmt(F.value * Math.sin(theta.value * Math.PI / 180), 1) + ' N');
  tile('rM', fmt(M, 2) + ' N·m');
  pushBtn.textContent = pushing ? 'Stop met duwen' : 'Duwen';
  const zin = M > 0 ? 'tegenwijzerzin (+)' : 'wijzerzin (−)';
  if (Math.abs(M) < 0.005) stateTile('geen draai-effect', true);
  else if (Math.abs(M) < setup.need - 1e-9) stateTile('bout zit vast: minstens 5,0 N·m', true);
  else stateTile(zin, false);
}

// ============================================================================================================================


// Drawing ========================================================================================================================

function draw(){
  drawScene(); drawGraph();
}

function drawScene(){
  const v = scene, c = v.ctx, door = setup === SETUPS.door;
  const px = 110, py = sign() > 0 ? v.h - 62 : 62, L = Math.min(v.w - 210, v.h - 100), s = L / setup.rMax;       // pivot, length and scale (units per m)
  rect(v, 0, 0, v.w, v.h, '#f1f4f6');
  if (door){                                                            // walls on both sides of the doorway
    rect(v, 0, py - 11, px - 12, 22, '#b9c3cb'); rect(v, px + L + 10, py - 11, v.w, 22, '#b9c3cb');
    line(v, px, py, px + L, py, COL.eq, 1, [4, 5]);
  }
  c.save(); c.translate(px, py); c.rotate(-phi);                        // canvas angles go clockwise, so minus phi
  if (door){
    rect(v, 0, -7, L, 14, '#c8915a', '#8a5a2e', 2);
    circle(v, L - 24, -12, 5, '#7a8a96'); circle(v, L - 24, 12, 5, '#7a8a96');
  } else {
    c.fillStyle = '#9fabb5'; c.strokeStyle = '#5b6b78'; c.lineWidth = 2;
    c.beginPath(); c.roundRect(24, -11, L - 8, 22, 11); c.fill(); c.stroke();
    circle(v, 0, 0, 34, '#9fabb5', '#5b6b78', 2);
    c.fillStyle = '#d9a441'; c.beginPath();
    for (let i = 0; i < 6; i++) c.lineTo(20 * Math.cos(i * Math.PI / 3), 20 * Math.sin(i * Math.PI / 3));
    c.closePath(); c.fill(); c.stroke();
  }
  c.restore();

  const at = d => [px + d * s * Math.cos(phi), py - d * s * Math.sin(phi)];
  const [ax, ay] = at(r.value), len = F.value / setup.fMax * ARROW_MAX, dir = phi + sign() * theta.value * Math.PI / 180;
  const off = sign() * -26, ox = -Math.sin(phi) * off, oy = -Math.cos(phi) * off;    // r is drawn on the side without the force
  line(v, px + ox, py + oy, ax + ox, ay + oy, COL.fg, 1.5);
  for (const [x, y] of [[px, py], [ax, ay]]) line(v, x + ox * 0.75, y + oy * 0.75, x + ox * 1.25, y + oy * 1.25, COL.fg, 1.5);
  label(v, 'r = ' + fmt(r.value, 2) + ' m', (px + ax) / 2 + ox * 1.7, (py + ay) / 2 + oy * 1.7 + 5, COL.fg, 'center');

  if (showComp.on && len > 2){                                          // component perpendicular to the door
    const p = len * Math.sin(theta.value * Math.PI / 180) * sign();
    const dx = -Math.sin(phi) * p, dy = -Math.cos(phi) * p;
    vector(v, ax, ay, dx, dy, COL.fn, 'F⊥', 5);
    line(v, ax + dx, ay + dy, ax + len * Math.cos(dir), ay - len * Math.sin(dir), COL.eq, 1.5, [4, 4]);
  }
  if (len > 2){
    const dx = len * Math.cos(dir), dy = -len * Math.sin(dir);
    arrow(v, ax, ay, dx, dy, COL.force);
    label(v, 'F = ' + fmt(F.value, 0) + ' N', ax + dx, ay + dy + (dy < 0 ? -8 : 20), COL.force, 'center');
    if (theta.value % 180){                                             // angle between the door and the force
      const start = -phi, end = -dir;
      c.strokeStyle = COL.muted; c.lineWidth = 1.5; c.beginPath(); c.arc(ax, ay, 22, start, end, sign() > 0); c.stroke();
      const mid = (start + end) / 2;
      label(v, 'θ', ax + 34 * Math.cos(mid), ay + 34 * Math.sin(mid) + 5, COL.muted, 'center', 14);
    }
  }
  circle(v, px, py, 6, COL.fg);
  label(v, 'draaipunt', px - (door ? 14 : 40), py + 5, COL.fg, 'right', 13);
  if (Math.abs(M) > 0.005) turnArrow(v, px, py, 58, M > 0);
  label(v, door ? 'deur, bovenaanzicht' : 'steeksleutel op een bout', v.w - 10, sign() > 0 ? 22 : v.h - 12, COL.muted, 'right', 14);
}

// curved arrow around the pivot that shows the sense of rotation
function turnArrow(v, x, y, rad, counter){
  const c = v.ctx, a0 = counter ? -0.5 : 0.5, a1 = counter ? -1.35 : 1.35, col = counter ? COL.fn : COL.friction;
  c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(x, y, rad, a0, a1, counter); c.stroke();
  const ex = x + rad * Math.cos(a1), ey = y + rad * Math.sin(a1), t = counter ? a1 - Math.PI / 2 : a1 + Math.PI / 2;
  arrow(v, ex - 4 * Math.cos(t), ey - 4 * Math.sin(t), 14 * Math.cos(t), 14 * Math.sin(t), col, 3);
  label(v, counter ? '(+)' : '(−)', ex - 16, ey + (counter ? -4 : 14), col, 'center');
}

function drawGraph(){
  const top = setup.fMax * setup.rMax * 1.1, up = sign() > 0;
  const o = {
    r:     { x1: setup.rMax, f: x => moment(F.value, x, theta.value), x: r.value, xLabel: 'r (m)' },
    F:     { x1: setup.fMax, f: x => moment(x, r.value, theta.value), x: F.value, xLabel: 'F (N)' },
    theta: { x1: 180, f: x => moment(F.value, r.value, x), x: theta.value, xLabel: 'θ (°)' }
  }[graphSel.value];
  const g = axes(graph, { x1: o.x1, y0: up ? 0 : -top, y1: up ? top : 0, xLabel: o.xLabel, yLabel: 'M (N·m)' });
  if (setup.need){
    line(graph, g.L, g.Y(sign() * setup.need), g.R, g.Y(sign() * setup.need), COL.friction, 1.2, [5, 5]);
    label(graph, 'nodig voor de bout', g.R - 4, g.Y(sign() * setup.need) - 6, COL.friction, 'right', 13);
  }
  plot(graph, g, curve(o.f, 0, o.x1), COL.speed, 3);
  dot(graph, g, o.x, M);
}

// ============================================================================================================================

load();
startSim({ reset, step, show, draw });
