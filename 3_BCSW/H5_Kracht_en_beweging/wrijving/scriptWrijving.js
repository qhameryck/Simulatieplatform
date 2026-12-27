// Demo for the teacher (shown on the projector): pulling harder and harder on a block.
// Left: the block with the forces P and Fw. Right: the P-Fw graph with a live dot that shows where we are.
// At rest Fw = P (static friction, red). Above Fw,max the block slides and Fw drops to Fw,dyn (dynamic friction, blue).

// constants =====================================================================================================================
const G = 9.81;            // m/s², gravitational field strength
const SURFACES = {         // friction coefficients: static (mu_s) and dynamic (mu_d) + images of the block and the ground
  wood:   { muS: 0.50, muK: 0.30, block: 'blockWood',   ground: 'groundWood' },
  rubber: { muS: 1.00, muK: 0.80, block: 'blockRubber', ground: 'groundConcrete' },
  ice:    { muS: 0.10, muK: 0.05, block: 'blockSteel',  ground: 'groundIce' }
};
const P_RANGE = 1.6;       // slider maximum = P_RANGE * Fw,max
const Y_RANGE = 1.3;       // graph y-axis maximum = Y_RANGE * Fw,max
const RAMP_TIME = 8;       // s, time for "P langzaam opdrijven" to go from 0 to Fw,max
const DROP_TAU = 0.25;     // s, how fast Fw drops from Fw,max to Fw,dyn once the block breaks loose (curved part of the graph)
const PX_PER_M = 140;      // px per metre for the ground markings (at k = 1)
const TRAIL_MAX = 4000;    // max number of points in the graph trail
const LAYER_CLOUDS = 0.1;  // background speed compared to the ground (parallax): clouds far away move slowly
const LAYER_HILLS = 0.3;
const LAYER_TREES = 0.7;

// ============================================================================================================================


// Helper functions ===============================================================================================================

// read a CSS variable from :root
function cssVar(name){
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// give a canvas a sharp pixel buffer and return its context
function sharpCanvas(canvas){
  const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  return ctx;
}

// number with a decimal comma (Dutch notation)
function fmt(x, dec){
  return x.toFixed(dec).replace('.', ',');
}

// horizontal or vertical arrow from (x0,y0) to (x1,y1)
function arrow(ctx, x0, y0, x1, y1, color, width){
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 2) return;
  const ux = (x1 - x0) / len, uy = (y1 - y0) / len, head = Math.min(14, len * 0.6) * width / 3;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - ux * head * 0.8, y1 - uy * head * 0.8); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - ux * head - uy * head * 0.55, y1 - uy * head + ux * head * 0.55);
  ctx.lineTo(x1 - ux * head + uy * head * 0.55, y1 - uy * head - ux * head * 0.55);
  ctx.closePath(); ctx.fill();
}

// text with a white edge, readable on top of the landscape (uses the current fillStyle)
function haloText(ctx, text, x, y){
  ctx.save();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.restore();
  ctx.fillText(text, x, y);
}

// ============================================================================================================================


// Images for the landscape (in the folder img/) ================================================================================

const IMG = {
  tree: 'img/boom.svg', pine: 'img/den.svg', cloud: 'img/wolk.svg', hills: 'img/heuvels.svg',
  blockWood: 'img/blok_hout.svg', blockRubber: 'img/blok_rubber.svg', blockSteel: 'img/blok_staal.svg',
  groundWood: 'img/grond_hout.svg', groundConcrete: 'img/grond_beton.svg', groundIce: 'img/grond_ijs.svg'
};
let imgReady = false;
(function loadImages(){
  let left = Object.keys(IMG).length;
  for (const key in IMG){
    const im = new Image();
    im.onload = () => { if (--left === 0) imgReady = true; };
    im.src = IMG[key];
    IMG[key] = im;
  }
})();

// ============================================================================================================================


// Friction simulation ============================================================================================================

const blockCanvas = document.querySelector('canvas.friction-block');
const graphCanvas = document.querySelector('canvas.friction-graph');
if (blockCanvas && graphCanvas) startFriction();

function startFriction(){
  const pSlider = document.getElementById('pSlider');
  const pOut = document.getElementById('pOut');
  const rampBtn = document.getElementById('rampBtn');
  const resetBtn = document.getElementById('resetBtn');
  const forcesBtn = document.getElementById('forcesBtn');
  const theoryBtn = document.getElementById('theoryBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const valuesBtn = document.getElementById('valuesBtn');
  const readout = document.getElementById('readout');
  const slowBtn = document.getElementById('slowBtn');
  const massSel = document.getElementById('massSel');
  const surfSel = document.getElementById('surfSel');
  const rP = document.getElementById('rP'), rFw = document.getElementById('rFw');
  const rFres = document.getElementById('rFres'), rV = document.getElementById('rV');
  const rState = document.getElementById('rState');
  const muInfo = document.getElementById('muInfo');

  // setup (changed with the select boxes)
  let m = 2, muS = 0.5, muK = 0.3, surface = SURFACES.wood;
  let fwMax = 0, fwDyn = 0, pMax = 0;

  // state of the block
  let P = 0;                 // N, pulling force
  let Fw = 0;                // N, friction force (always to the left)
  let v = 0;                 // m/s
  let x = 0;                 // m, position (only used for the ground markings)
  let sliding = false;       // false = rest (static friction), true = sliding (dynamic friction)
  let ramping = false;       // true = P goes up by itself
  let showVertical = false;  // also show Fz and Fn
  let showTheory = false;    // show the typical course of the graph in the background (hidden at the start: let the class predict)
  let paused = false;        // simulation stopped
  let speed = 1;             // playback speed: 1 or 0.5 (slow motion)
  let trail = [];            // points {P, Fw, sliding} the live dot has visited

  let bctx = sharpCanvas(blockCanvas), gctx = sharpCanvas(graphCanvas);
  window.addEventListener('resize', () => { bctx = sharpCanvas(blockCanvas); gctx = sharpCanvas(graphCanvas); draw(); });


  // ---------- setup and reset ----------

  function applySetup(){
    m = parseFloat(massSel.value);
    const s = SURFACES[surfSel.value];
    surface = s;
    muS = s.muS; muK = s.muK;
    muInfo.innerHTML = 'μ<sub>s</sub> = ' + fmt(muS, 2) + ' &nbsp;&nbsp; μ<sub>d</sub> = ' + fmt(muK, 2);   // static and dynamic coefficient
    const Fn = m * G;
    fwMax = muS * Fn; fwDyn = muK * Fn;
    pMax = Math.ceil(P_RANGE * fwMax);
    pSlider.max = pMax;
    pSlider.step = pMax > 10 ? 0.1 : 0.02;
    reset();
  }

  function reset(){
    P = 0; Fw = 0; v = 0; x = 0; sliding = false;
    setRamp(false);
    pSlider.value = 0;
    trail = [{ P: 0, Fw: 0, sliding: false }];
    updateReadout(); draw();
  }

  function setRamp(on){
    ramping = on;
    rampBtn.textContent = on ? 'Stop opdrijven' : 'P langzaam opdrijven';
  }


  // ---------- physics ----------

  function step(dt){
    if (ramping){
      P = Math.min(pMax, P + fwMax / RAMP_TIME * dt);
      pSlider.value = P;
      if (P >= pMax) setRamp(false);
    }

    if (!sliding){
      // static friction: just as large as P, up to Fw,max
      if (P <= fwMax){ Fw = P; v = 0; }
      else { sliding = true; Fw = fwMax; }        // breaks loose: friction starts at Fw,max and drops
    }

    if (sliding){
      // dynamic friction: drops quickly (but smoothly) from Fw,max to Fw,dyn
      Fw = fwDyn + (Fw - fwDyn) * Math.exp(-dt / DROP_TAU);
      v += (P - Fw) / m * dt;                     // Newton's 2nd law: a = Fres / m
      if (v <= 0){                                // block stops: back to static friction
        v = 0; sliding = false;
        Fw = Math.min(P, fwMax);
      }
    }
    x += v * dt;

    // remember where the live dot has been
    const last = trail[trail.length - 1];
    if (Math.abs(last.P - P) > 1e-4 || Math.abs(last.Fw - Fw) > 1e-4){
      trail.push({ P, Fw, sliding });
      if (trail.length > TRAIL_MAX) trail.shift();
    }
  }

  function updateReadout(){
    pOut.textContent = fmt(P, 1) + ' N';
    rP.textContent = fmt(P, 1) + ' N';
    rFw.textContent = fmt(Fw, 1) + ' N';
    rFw.style.color = sliding ? 'var(--trace)' : 'var(--bad)';       // same colour as the Fw arrow
    rFres.textContent = fmt(Math.max(0, P - Fw), 1) + ' N';
    rV.textContent = fmt(v, 2) + ' m/s';
    rState.textContent = sliding ? 'schuift: dynamische wrijving' : 'rust: statische wrijving';
    rState.className = 'state ' + (sliding ? 'slide' : 'rest');
  }


  // ---------- drawing: block with forces ----------

  function drawBlock(){
    const ctx = bctx, W = blockCanvas.clientWidth, H = blockCanvas.clientHeight;
    if (W === 0 || H === 0) return;
    ctx.clearRect(0,0,W,H);
    const body = cssVar('--body'), muted = cssVar('--muted'), fg = cssVar('--fg');
    const colP = cssVar('--mass'), colStat = cssVar('--bad'), colDyn = cssVar('--trace');
    const colFw = sliding ? colDyn : colStat;

    const k = H / 320;                                    // scale factor: everything grows with the canvas
    const groundY = H * 0.66;
    const bw = 110*k, bh = 74*k;
    const bx = W * 0.36 - bw/2, by = groundY - bh;        // block stays on its place, the ground moves under it
    const cx = bx + bw/2, cy = by + bh/2;
    // px per N for P and Fw (same scale: compare the arrows!), both arrows have to fit in the canvas
    const scale = Math.min((W - bx - bw - 16*k) / pMax, (cx - 16*k) / fwMax);

    // background landscape: sky, clouds, hills and trees scroll by (parallax), so the class clearly sees the block slide
    const ppm = PX_PER_M * k, shift = (x * ppm);
    drawLandscape(ctx, W, groundY, shift, k);

    // ground: texture of the chosen surface (wood, concrete, ice), it moves along: the block slides
    const gh = H - groundY;
    if (imgReady){
      const tw = 200 * gh / 100, off = ((shift % tw) + tw) % tw;   // tile keeps its proportions (200 x 100)
      for (let X = -off; X < W; X += tw) ctx.drawImage(IMG[surface.ground], X, groundY, tw + 1, gh);
    } else {
      ctx.fillStyle = '#efe7de'; ctx.fillRect(0, groundY, W, gh);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2*k;
    ctx.beginPath(); ctx.moveTo(0, groundY); ctx.lineTo(W, groundY); ctx.stroke();

    // a mark every metre, with the number
    ctx.fillStyle = fg; ctx.strokeStyle = fg; ctx.lineWidth = 1.5*k;
    ctx.font = '700 ' + Math.round(12*k) + 'px ' + body; ctx.textAlign = 'center';
    const first = Math.floor((shift - cx) / ppm) - 1, lastM = Math.ceil((shift + W - cx) / ppm) + 1;
    for (let i = first; i <= lastM; i++){
      const X = cx + i * ppm - shift;
      ctx.beginPath(); ctx.moveTo(X, groundY + 22*k); ctx.lineTo(X, groundY + 32*k); ctx.stroke();
      haloText(ctx, i + ' m', X, groundY + 46*k);
    }

    // block
    // block: picture of the chosen material (wooden crate, rubber block, steel block)
    if (imgReady) ctx.drawImage(IMG[surface.block], bx, by, bw, bh);
    else { ctx.fillStyle = '#f9e1d5'; ctx.fillRect(bx, by, bw, bh); }
    ctx.fillStyle = fg; ctx.font = '700 ' + Math.round(17*k) + 'px ' + body;
    haloText(ctx, fmt(m, 0) + ' kg', bx + bw*0.3, cy + 6*k);

    // rope + pulling force P (from the right side of the block)
    ctx.font = '700 ' + Math.round(16*k) + 'px ' + body;
    if (P > 0.001){
      const len = P * scale;
      arrow(ctx, bx + bw, cy, bx + bw + len, cy, colP, 4*k);
      ctx.fillStyle = colP; ctx.textAlign = 'center';
      haloText(ctx, 'P = ' + fmt(P, 1) + ' N', bx + bw + Math.max(len, 60*k)/2, cy - 14*k);
    }

    // friction force Fw (at the contact surface, to the left)
    if (Fw > 0.001){
      const len = Fw * scale, yF = groundY - 6*k;
      arrow(ctx, cx, yF, cx - len, yF, colFw, 4*k);
      ctx.fillStyle = colFw; ctx.textAlign = 'center';
      haloText(ctx, 'Fw = ' + fmt(Fw, 1) + ' N', Math.max(cx - len/2, 60*k), groundY + 66*k);
    }

    // optional: gravity and normal force (not on the same scale: only to show they cancel out)
    if (showVertical){
      const lv = 80*k, xv = bx + bw*0.72, colFz = cssVar('--fz'), colFn = cssVar('--fn');
      arrow(ctx, xv, cy, xv, cy + lv, colFz, 3*k);
      arrow(ctx, xv, cy, xv, cy - lv, colFn, 3*k);
      ctx.font = '700 ' + Math.round(14*k) + 'px ' + body; ctx.textAlign = 'left';
      const fzText = 'Fz = ' + fmt(m * G, 1) + ' N', tw = ctx.measureText(fzText).width;
      ctx.fillStyle = '#efe7de'; ctx.fillRect(xv + 4*k, cy + lv - 17*k, tw + 8*k, 22*k);    // background: readable over the metre marks
      ctx.fillStyle = colFz; haloText(ctx, fzText, xv + 8*k, cy + lv - 2*k);
      ctx.fillStyle = colFn; haloText(ctx, 'Fn = ' + fmt(m * G, 1) + ' N', xv + 8*k, cy - lv + 12*k);
      ctx.font = Math.round(12*k) + 'px ' + body; ctx.fillStyle = muted; ctx.textAlign = 'left';
      ctx.fillText('Fz en Fn niet op schaal', 10*k, H - 10*k);
    }

    // speed indicator
    ctx.textAlign = 'left'; ctx.fillStyle = muted; ctx.font = '700 ' + Math.round(14*k) + 'px ' + body;
    haloText(ctx, sliding ? 'Het blokje schuift' : 'Het blokje ligt stil', 10*k, 22*k);
  }


  // ---------- drawing: P-Fw graph ----------

  function drawGraph(){
    const ctx = gctx, W = graphCanvas.clientWidth, H = graphCanvas.clientHeight;
    if (W === 0 || H === 0) return;
    ctx.clearRect(0,0,W,H);
    const body = cssVar('--body'), mono = cssVar('--mono'), muted = cssVar('--muted'), fg = cssVar('--fg');
    const colStat = cssVar('--bad'), colDyn = cssVar('--trace'), grid = cssVar('--grid'), eq = cssVar('--eq');

    const k = H / 320;
    const L = 58*k, R = W - 16*k, T = 26*k, B = H - 44*k;
    const yMax = Y_RANGE * fwMax;
    const gx = p => L + p / pMax * (R - L);
    const gy = f => B - f / yMax * (B - T);

    // grid
    ctx.strokeStyle = grid; ctx.lineWidth = 1;
    const stepN = niceStep(pMax / 6);
    for (let p = stepN; p <= pMax + 1e-9; p += stepN){ ctx.beginPath(); ctx.moveTo(gx(p), T); ctx.lineTo(gx(p), B); ctx.stroke(); }
    for (let f = stepN; f <= yMax + 1e-9; f += stepN){ ctx.beginPath(); ctx.moveTo(L, gy(f)); ctx.lineTo(R, gy(f)); ctx.stroke(); }

    // axes
    ctx.strokeStyle = fg; ctx.fillStyle = fg; ctx.lineWidth = 1.8*k;
    arrow(ctx, L, B, R, B, fg, 1.8*k);
    arrow(ctx, L, B, L, T - 14*k, fg, 1.8*k);
    ctx.font = '700 ' + Math.round(15*k) + 'px ' + body;
    ctx.textAlign = 'right'; ctx.fillText('P (N)', R, B + 34*k);
    ctx.textAlign = 'left'; ctx.fillText('Fw (N)', L + 8*k, T - 6*k);
    ctx.font = Math.round(12*k) + 'px ' + mono; ctx.fillStyle = muted;
    ctx.textAlign = 'center';
    for (let p = 0; p <= pMax + 1e-9; p += stepN) ctx.fillText(fmt(p, stepN < 1 ? 1 : 0), gx(p), B + 16*k);

    // Fw,max and Fw,dyn: dashed help lines + labels on the y-axis
    ctx.setLineDash([5,5]); ctx.lineWidth = 1.2*k;
    ctx.strokeStyle = colStat; ctx.beginPath(); ctx.moveTo(L, gy(fwMax)); ctx.lineTo(gx(fwMax), gy(fwMax)); ctx.stroke();
    ctx.strokeStyle = colDyn; ctx.beginPath(); ctx.moveTo(L, gy(fwDyn)); ctx.lineTo(R, gy(fwDyn)); ctx.stroke();
    ctx.setLineDash([2,4]); ctx.strokeStyle = eq;
    ctx.beginPath(); ctx.moveTo(gx(fwMax), T); ctx.lineTo(gx(fwMax), B); ctx.stroke();       // border between rest and sliding
    ctx.setLineDash([]);
    ctx.font = '700 ' + Math.round(13*k) + 'px ' + body; ctx.textAlign = 'right';
    ctx.fillStyle = colStat; ctx.fillText('Fw,max', L - 6*k, gy(fwMax) + 4*k);
    ctx.fillStyle = colDyn; ctx.fillText('Fw,dyn', L - 6*k, gy(fwDyn) + 4*k);

    // region labels: 1 = rest (static), 2 = sliding (dynamic)
    regionLabel(ctx, '1', 'rust: Fw = P', gx(fwMax * 0.62), gy(fwMax * 0.25), colStat, k, body);
    regionLabel(ctx, '2', 'schuift: Fw = Fw,dyn', (gx(fwMax) + R) / 2 - 6*k, gy(fwMax * 0.25), colDyn, k, body);

    // typical course in the background (the teacher can hide it to let the class predict)
    if (showTheory){
      ctx.globalAlpha = 0.28; ctx.lineWidth = 6*k; ctx.lineCap = 'round';
      ctx.strokeStyle = colStat; ctx.beginPath(); ctx.moveTo(gx(0), gy(0)); ctx.lineTo(gx(fwMax), gy(fwMax)); ctx.stroke();
      ctx.strokeStyle = colDyn; ctx.beginPath();
      for (let p = fwMax; p <= pMax; p += pMax / 300){
        const f = fwDyn + (fwMax - fwDyn) * Math.exp(-(p - fwMax) / (fwMax / RAMP_TIME * DROP_TAU));
        p === fwMax ? ctx.moveTo(gx(p), gy(f)) : ctx.lineTo(gx(p), gy(f));
      }
      ctx.stroke(); ctx.globalAlpha = 1;
    }

    // trail of the live dot: red while at rest, blue while sliding
    ctx.lineWidth = 3*k; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 1; i < trail.length; i++){
      const a = trail[i-1], b = trail[i];
      ctx.strokeStyle = b.sliding ? colDyn : colStat;
      ctx.beginPath(); ctx.moveTo(gx(a.P), gy(a.Fw)); ctx.lineTo(gx(b.P), gy(b.Fw)); ctx.stroke();
    }

    // live dot: where are we now?
    const X = gx(P), Y = gy(Fw);
    ctx.setLineDash([3,4]); ctx.strokeStyle = muted; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(X, B); ctx.lineTo(X, Y); ctx.lineTo(L, Y); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = cssVar('--mass'); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5*k;
    ctx.beginPath(); ctx.arc(X, Y, 8*k, 0, Math.PI*2); ctx.fill(); ctx.stroke();
  }

  // ---------- drawing: landscape behind the block ----------

  // pseudo-random number between 0 and 1, always the same for the same i (trees and clouds stay on their place)
  function rnd(i){
    const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
    return v - Math.floor(v);
  }

  function drawLandscape(ctx, W, groundY, shift, k){
    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#cfe9f8'); sky.addColorStop(1, '#f3fafe');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, groundY);
    if (!imgReady) return;                               // images not loaded yet: only the sky

    // clouds: far away, they move slowly
    const cGap = 260*k, cShift = shift * LAYER_CLOUDS, cw = 110*k, ch = cw * 56/120;
    for (let i = Math.floor(cShift / cGap) - 1; i <= Math.floor((cShift + W) / cGap) + 1; i++){
      const X = i * cGap - cShift + rnd(i) * 120*k, Y = (14 + rnd(i + 99) * 60) * k, sc = 0.7 + rnd(i + 7) * 0.5;
      ctx.drawImage(IMG.cloud, X, Y, cw * sc, ch * sc);
    }

    // hills: in between (the image is tileable, so we repeat it)
    const hw = 800*k, hh = 80*k, hShift = ((shift * LAYER_HILLS) % hw + hw) % hw;
    for (let X = -hShift; X < W; X += hw) ctx.drawImage(IMG.hills, X, groundY - hh, hw, hh);

    // trees: close by, they move almost as fast as the ground
    const tGap = 120*k, tShift = shift * LAYER_TREES;
    for (let i = Math.floor(tShift / tGap) - 1; i <= Math.floor((tShift + W) / tGap) + 1; i++){
      if (rnd(i + 3) < 0.25) continue;                   // a gap now and then: looks more natural
      const pine = rnd(i + 13) < 0.4, img = pine ? IMG.pine : IMG.tree;
      const h = (70 + rnd(i + 5) * 40) * k, w = h * (pine ? 70/130 : 80/120);
      const X = i * tGap - tShift + rnd(i) * 60*k;
      ctx.drawImage(img, X - w/2, groundY - h, w, h);
    }
  }

  // numbered circle + short text, like (1) and (2) in the textbook graph
  function regionLabel(ctx, nr, text, x, y, color, k, body){
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.6*k;
    ctx.beginPath(); ctx.arc(x, y, 11*k, 0, Math.PI*2); ctx.stroke();
    ctx.font = '700 ' + Math.round(13*k) + 'px ' + body; ctx.textAlign = 'center';
    ctx.fillText(nr, x, y + 4.5*k);
    ctx.font = Math.round(13*k) + 'px ' + body;
    ctx.fillText(text, x, y + 30*k);
  }

  // round step for the grid: 1, 2 or 5 times a power of ten
  function niceStep(raw){
    const p = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / p;
    return (r < 1.5 ? 1 : r < 3.5 ? 2 : 5) * p;
  }

  function draw(){
    drawBlock(); drawGraph();
  }


  // ---------- controls ----------

  pSlider.addEventListener('input', () => { setRamp(false); P = parseFloat(pSlider.value); });
  rampBtn.addEventListener('click', () => {
    if (!ramping && P >= pMax) reset();                 // already at the end: start again from 0
    setRamp(!ramping);
  });
  resetBtn.addEventListener('click', reset);
  forcesBtn.addEventListener('click', () => {
    showVertical = !showVertical;
    forcesBtn.classList.toggle('active', showVertical);
  });
  theoryBtn.addEventListener('click', () => {
    showTheory = !showTheory;
    theoryBtn.classList.toggle('active', showTheory);
  });
  valuesBtn.addEventListener('click', () => {            // show or hide the tiles with live values
    readout.hidden = !readout.hidden;
    valuesBtn.classList.toggle('active', !readout.hidden);
  });
  pauseBtn.addEventListener('click', () => {
    paused = !paused;
    pauseBtn.textContent = paused ? 'Verder' : 'Pauze';
    pauseBtn.classList.toggle('active', paused);
  });
  slowBtn.addEventListener('click', () => {
    speed = speed === 1 ? 0.5 : 1;
    slowBtn.classList.toggle('active', speed !== 1);
  });
  massSel.addEventListener('change', applySetup);
  surfSel.addEventListener('change', applySetup);


  // ---------- animation loop ----------

  let prev = performance.now();
  function loop(now){
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    if (!paused) step(dt * speed);
    updateReadout(); draw();
    requestAnimationFrame(loop);
  }

  applySetup();
  requestAnimationFrame(loop);
}

// ============================================================================================================================
