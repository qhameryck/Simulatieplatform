// Conditions for equilibrium (Genie 3.2, H4 §2.2): a seesaw with two masses.
// Translation: Fn = Fz1 + Fz2. Rotation: F1 · r1 = F2 · r2. The mass of the plank itself is neglected.

// constants =====================================================================================================================
const HALF = 2.0;          // m, half of the plank
const LIMIT = 0.24;        // rad, the plank touches the ground
const DAMPING = 0.6;       // 1/s, so the plank does not hit the ground too hard
const M_BAR = 400;         // N·m, range of the bars (grows when needed)

// ============================================================================================================================


// Simulation =====================================================================================================================

let phi, omega, held, F1, F2, M1, M2, Mres;         // phi > 0 = counterclockwise = left side goes down

const hold = () => { phi = 0; omega = 0; held = true; };   // after every change the plank is held again: let the class predict
const m1 = slider('m1Slider', 0, 'kg', hold);
const r1 = slider('r1Slider', 1, 'm', hold);
const m2 = slider('m2Slider', 0, 'kg', hold);
const r2 = slider('r2Slider', 1, 'm', hold);
const showForces = toggle('forcesBtn', true);
const showArms = toggle('armsBtn', true);
const releaseBtn = button('releaseBtn', () => { if (held) held = false; else hold(); });

function reset(){
  m1.set(30); r1.set(1.0); m2.set(20); r2.set(1.0);
  hold(); step(0);
}

function step(dt){
  F1 = m1.value * G; F2 = m2.value * G;
  M1 = F1 * r1.value; M2 = -F2 * r2.value;
  Mres = M1 + M2;
  if (Math.abs(Mres) < 0.01) Mres = 0;
  if (held) return;
  const inertia = m1.value * r1.value ** 2 + m2.value * r2.value ** 2 + 20;   // + 20: the plank does not turn too fast
  omega += (Mres * Math.cos(phi) / inertia - DAMPING * omega) * dt;
  phi += omega * dt;
  if (Math.abs(phi) > LIMIT){ phi = Math.sign(phi) * LIMIT; omega = 0; }
}

function show(){
  tile('rM1', fmt(M1, 0) + ' N·m');
  tile('rM2', fmt(M2, 0) + ' N·m');
  tile('rMres', fmt(Mres, 0) + ' N·m');
  tile('rFn', fmt(F1 + F2, 0) + ' N');
  releaseBtn.textContent = held ? 'Loslaten' : 'Terug vasthouden';
  if (held) stateTile('wordt vastgehouden', true);
  else if (Mres === 0) stateTile('evenwicht: draait niet', true);
  else stateTile(Mres > 0 ? 'kantelt in tegenwijzerzin (+)' : 'kantelt in wijzerzin (−)', false);
}

// ============================================================================================================================


// Drawing ========================================================================================================================

function draw(){
  drawScene();
  const top = Math.max(M_BAR, Math.abs(M1), Math.abs(M2)) * 1.15;
  bars(graph, [
    { name: 'M1 = F1 · r1', value: M1, color: COL.fn, unit: 'N·m' },
    { name: 'M2 = −F2 · r2', value: M2, color: COL.friction, unit: 'N·m' },
    { name: 'Mres', value: Mres, color: COL.fg, unit: 'N·m' }
  ], -top, top, 'Krachtmoment', 0);
}

function drawScene(){
  const v = scene, c = v.ctx, cx = v.w / 2, y0 = v.h - 62, py = y0 - 62;
  const s = (v.w / 2 - 36) / HALF, side = m => 22 + Math.sqrt(m) * 3.6;                 // scale, size of a block
  landscape(v, y0, 0, '#a9cf8f');
  c.fillStyle = '#e8875a'; c.beginPath(); c.moveTo(cx, py + 5); c.lineTo(cx - 30, y0); c.lineTo(cx + 30, y0); c.closePath(); c.fill();
  if (held) for (const x of [-1, 1]) rect(v, cx + x * (HALF * s - 12) - 5, py + 5, 10, y0 - py - 5, '#7a8a96');   // supports

  c.save(); c.translate(cx, py); c.rotate(-phi);
  rect(v, -HALF * s, -5, 2 * HALF * s, 10, '#c8915a', '#8a5a2e', 1.5);
  for (let i = -4; i <= 4; i++) line(v, i * s / 2, -5, i * s / 2, 5, '#8a5a2e', 1.5);
  for (const [m, d, col] of [[m1.value, -r1.value, '#7fc4a0'], [m2.value, r2.value, '#e9a08d']]){
    const a = side(m);
    if (m > 0) rect(v, d * s - a / 2, -5 - a, a, a, col, 'rgba(0,0,0,0.45)', 1.5);
  }
  c.restore();

  const at = (d, n) => [cx + d * s * Math.cos(phi) - n * Math.sin(phi), py - d * s * Math.sin(phi) - n * Math.cos(phi)];
  const kF = 62 / Math.max(500, F1, F2);                                                // units per N
  [[m1.value, -r1.value, F1, 'F1', COL.fn], [m2.value, r2.value, F2, 'F2', COL.friction]].forEach(([m, d, F, name, col]) => {
    if (!m) return;
    label(v, fmt(m, 0) + ' kg', at(d, 0)[0], at(d, side(m) + 12)[1], COL.fg, 'center', 14);
    if (showForces.on) vector(v, ...at(d, -5), 0, F * kF, col, name);
  });
  if (showForces.on) vector(v, cx, py, 0, -Math.min(110, (F1 + F2) * kF), COL.fz, 'Fn');
  if (showArms.on) [[-r1.value, 'r1 = ', r1.value], [r2.value, 'r2 = ', r2.value]].forEach(([d, name, val]) => {
    const X = cx + d * s, Y = v.h - 34;
    line(v, cx, Y, X, Y, COL.fg, 1.5); line(v, X, Y - 6, X, Y + 6, COL.fg, 1.5); line(v, cx, Y - 6, cx, Y + 6, COL.fg, 1.5);
    label(v, name + fmt(val, 1) + ' m', (cx + X) / 2, Y + 20, COL.fg, 'center', 14);
  });
}

// ============================================================================================================================

startSim({ reset, step, show, draw });
