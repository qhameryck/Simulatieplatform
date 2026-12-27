// Normal force (Genie 3.2, H4 §1.1): the surface pushes back, perpendicular to the surface.
// Extra force F: positive = push onto the surface, negative = pull away from it. Fn = Fz + F on a horizontal surface.

// constants =====================================================================================================================
const SURFACES = {                                  // angle in degrees, max = largest Fn the surface can give (N)
  table: { angle: 0,  max: Infinity },
  slope: { angle: 20, max: Infinity },
  ice:   { angle: 0,  max: 60 }
};
const F_MAX = 60;          // N, range of the slider
const RAMP = 10;           // N/s, for "F langzaam veranderen"
const UNITS_PER_N = 1.5;   // length of the force arrows
const BOX_W = 104, BOX_H = 70;

// ============================================================================================================================


// Simulation =====================================================================================================================

let m, surface, Fz, Fpress, Fn;                     // Fpress = part of Fz perpendicular to the surface
let broken = false, sink = 0;                       // thin ice: the box falls through (sink in units)
let ramping = false, trail = [];

const force = slider('fSlider', 0, 'N', () => { ramping = false; });
const massSel = choice('massSel', () => reset());
const surfSel = choice('surfSel', () => reset());
const showForces = toggle('forcesBtn', true);
const showComp = toggle('bendBtn', false);
const rampBtn = button('rampBtn', () => { if (force.value >= force.max) reset(); ramping = !ramping; });

function reset(){
  m = parseFloat(massSel.value); surface = SURFACES[surfSel.value];
  Fz = m * G; Fpress = Fz * Math.cos(surface.angle * Math.PI / 180);
  broken = false; sink = 0; ramping = false; trail = [];
  force.range(-Math.floor(Fpress), F_MAX, 1, 0);    // pulling harder than this lifts the box off the surface
  step(0);
}

function step(dt){
  if (ramping){
    force.set(Math.min(F_MAX, force.value + RAMP * dt));
    if (force.value >= F_MAX) ramping = false;
  }
  Fn = broken ? 0 : Fpress + force.value;
  if (Fn > surface.max){ broken = true; ramping = false; Fn = 0; }
  if (broken) sink = Math.min(150, sink + 160 * dt);
  else trail.push([force.value, Fn]);
  if (trail.length > 3000) trail.shift();
}

function show(){
  tile('rFz', fmt(Fz, 1) + ' N');
  tile('rF', fmt(Math.abs(force.value), 0) + ' N');
  tile('rDir', force.value > 0 ? 'duwen' : force.value < 0 ? 'trekken' : 'geen');
  tile('rFn', fmt(Fn, 1) + ' N');
  rampBtn.textContent = ramping ? 'Stop' : 'F langzaam opdrijven';
  if (broken) stateTile('ijs breekt: geen normaalkracht', false);
  else if (Fn < 1) stateTile('komt bijna los: Fn ≈ 0', false);
  else stateTile('rust: het oppervlak ondersteunt', true);
}

// ============================================================================================================================


// Drawing ========================================================================================================================

function draw(){
  drawScene(); drawGraph();
}

function drawScene(){
  const v = scene, c = v.ctx, cx = v.w / 2, y0 = v.h * 0.72, a = surface.angle * Math.PI / 180;
  const icy = surfSel.value === 'ice';
  rect(v, 0, 0, v.w, v.h, '#eef4f8');
  if (icy) rect(v, 0, y0 + 10, v.w, v.h, '#8cc3e6');                    // water under the ice

  c.save(); c.translate(cx, y0); c.rotate(-a);                          // from here: x along the surface, y perpendicular
  if (icy) drawIce(v);
  else {
    const bend = showComp.on ? Fn * 0.12 : 0;                           // the plank bends a little, enlarged
    c.strokeStyle = '#a8743f'; c.lineWidth = 14; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-190, 7); c.quadraticCurveTo(0, 7 + 2 * bend, 190, 7); c.stroke();
    c.translate(0, bend);
  }
  picture(v, 'crate', -BOX_W / 2, -BOX_H + sink, BOX_W, BOX_H);
  if (icy) rect(v, -v.w, 60, v.w * 2, 200, 'rgba(140,195,230,0.55)');
  c.restore();
  if (!icy && !a) for (const x of [-170, 170]) rect(v, cx + x - 7, y0 + 14, 14, v.h, '#8a5a2e');

  const nx = -Math.sin(a), ny = -Math.cos(a), k = UNITS_PER_N;          // n = direction away from the surface
  const at = (s, n) => [cx + s * Math.cos(a) + n * nx, y0 - s * Math.sin(a) + n * ny + sink];
  label(v, fmt(m, 0) + ' kg', ...at(-32, 14), COL.fg, 'center');
  if (showForces.on){
    const [zx, zy] = at(0, BOX_H / 2);
    arrow(v, zx, zy, 0, Fz * k, COL.fz);
    label(v, 'Fz = ' + fmt(Fz, 1) + ' N', zx - 10, Math.max(zy + Fz * k + 6, zy + 62), COL.fz, 'right');
    if (!broken){
      arrow(v, ...at(22, 0), nx * Fn * k, ny * Fn * k, COL.fn);
      const [lx, ly] = at(BOX_W / 2 + 10, Math.max(Fn * k - 10, 12));     // next to the box
      label(v, 'Fn = ' + fmt(Fn, 1) + ' N', lx, ly, COL.fn);
    }
  }
  const F = force.value;                                                // push: the tip touches the box; pull: starts at the box
  if (Math.abs(F) >= 2 && !broken){
    const [x, y] = at(-30, BOX_H), len = Math.abs(F) * k;
    if (F > 0) arrow(v, x + nx * len, y + ny * len, -nx * len, -ny * len, COL.force);
    else arrow(v, x, y, nx * len, ny * len, COL.force);
    label(v, 'F = ' + fmt(Math.abs(F), 0) + ' N', x + nx * len - 8, y + ny * len + 6, COL.force, 'right');
  }
}

function drawIce(v){
  if (!broken){ rect(v, -v.w, 0, v.w * 2, 12, '#dff3fc', '#9ccbe4'); return; }
  rect(v, -v.w, 0, v.w - 75, 12, '#dff3fc', '#9ccbe4');
  rect(v, 75, 0, v.w, 12, '#dff3fc', '#9ccbe4');
  line(v, -75, 4, -60, 18, '#9ccbe4', 7); line(v, 75, 4, 58, 20, '#9ccbe4', 7);
}

function drawGraph(){
  const v = graph, lo = -Fpress, yMax = (Fpress + F_MAX) * 1.1;
  const g = axes(v, { x0: Math.floor(lo / 10) * 10, x1: F_MAX * 1.05, y0: 0, y1: yMax, xLabel: 'F (N)', yLabel: 'Fn (N)' });
  line(v, g.X(0), g.T, g.X(0), g.B, COL.eq, 1.2, [2, 4]);
  line(v, g.L, g.Y(Fpress), g.R, g.Y(Fpress), COL.fz, 1.2, [5, 5]);
  label(v, surface.angle ? 'deel van Fz loodrecht op de helling' : 'Fz', g.R - 6, g.Y(Fpress) + 17, COL.fz, 'right', 13);
  label(v, 'trekken', g.X(lo / 2), g.T + 12, COL.muted, 'center', 13);
  label(v, 'duwen', g.X(F_MAX / 2), g.T + 12, COL.muted, 'center', 13);
  if (surface.max < yMax){
    line(v, g.L, g.Y(surface.max), g.R, g.Y(surface.max), COL.friction, 1.2, [5, 5]);
    label(v, 'ijs breekt', g.L + 8, g.Y(surface.max) - 6, COL.friction, 'left', 13);
  }
  plot(v, g, trail, COL.fn, 3);
  if (!broken) dot(v, g, force.value, Fn);
}

// ============================================================================================================================

startSim({ reset, step, show, draw });
