// diagrams.js - the teaching figures drawn in the side panel (canvas 2D), seen the way the surgeon sees the field:
// caudal to the right, the patient's right side (towards the surgeon) at the bottom. Each draws into box {x, y, w, h}.
import { UMB, ASIS, MCB, DIR_GRIDIRON, DIR_LANZ, DIR_EO } from './anatomy.js';
import { TIE_A, CLAMP_A0, CLAMP_A1 } from './score.js';

const C = { bg: '#1b2a30', skin: '#d9a77c', skinEdge: '#b98257', ink: '#f2f6f7', mute: '#9fb3b8', good: '#7fe0a0', cut: '#ff5a4e', violet: '#9c6ad6', steel: '#c3cbd0' };
function frame(g, b) { g.save(); g.fillStyle = C.bg; rr(g, b.x, b.y, b.w, b.h, 22); g.fill(); g.clip(); }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function label(g, t, x, y, col = C.ink, size = 28, align = 'center') { g.font = `500 ${size}px Heebo, sans-serif`; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'middle'; g.direction = 'ltr'; g.fillText(t, x, y); }
function dashed(g, a, b, col, w = 4, dash = [14, 10]) { g.save(); g.setLineDash(dash); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.restore(); }
function line(g, a, b, col, w) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }

/** step 1: the right lower quadrant with the landmarks; after the cut: the trainee's incision against the ideal */
export function drawQuadrant(g, b, { names, cut = null, ideal = null }) {
  frame(g, b);
  // field window x -0.06..0.13 (caudal right), z -0.04..0.16 (patient's right down)
  const X0 = -0.05, X1 = 0.13, Z0 = -0.035, Z1 = 0.16, s = Math.min(b.w / (X1 - X0), b.h / (Z1 - Z0));
  const ox = b.x + (b.w - (X1 - X0) * s) / 2, oz = b.y + (b.h - (Z1 - Z0) * s) / 2;
  const P = (x, z) => [ox + (x - X0) * s, oz + (z - Z0) * s];
  g.fillStyle = C.skin; rr(g, ox, oz, (X1 - X0) * s, (Z1 - Z0) * s, 18); g.fill();
  // umbilicus, ASIS (marker cross), spino-umbilical line
  const u = P(...UMB), a = P(...ASIS), m = P(...MCB);
  g.fillStyle = '#7a4a2c'; g.beginPath(); g.ellipse(u[0], u[1], 14, 11, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#5a2f86'; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(a[0] - 14, a[1] - 14); g.lineTo(a[0] + 14, a[1] + 14); g.moveTo(a[0] + 14, a[1] - 14); g.lineTo(a[0] - 14, a[1] + 14); g.stroke();
  dashed(g, u, a, 'rgba(40,30,30,0.55)', 3, [10, 8]);
  label(g, names.umb, u[0], u[1] - 34, '#2b1a10', 26);
  label(g, 'ASIS', a[0] + 6, a[1] + 34, '#2b1a10', 26);
  if (ideal) {
    for (const d of [DIR_GRIDIRON, DIR_LANZ]) {
      const L = 0.05 / 2, p0 = P(MCB[0] - d[0] * L, MCB[1] - d[1] * L), p1 = P(MCB[0] + d[0] * L, MCB[1] + d[1] * L);
      dashed(g, p0, p1, d === ideal ? C.good : 'rgba(127,224,160,0.45)', d === ideal ? 6 : 4);
    }
    g.fillStyle = C.good; g.beginPath(); g.arc(m[0], m[1], 9, 0, Math.PI * 2); g.fill();
    label(g, names.mcb, m[0] - 10, m[1] - 34, '#0f3a22', 24);
  }
  if (cut) { line(g, P(...cut.a), P(...cut.b), C.cut, 7); g.fillStyle = C.cut; const c = P(...cut.c); g.beginPath(); g.arc(c[0], c[1], 6, 0, Math.PI * 2); g.fill(); }
  g.restore();
}

/** step 2: the wound with the aponeurosis fibres running infero-medially; the trainee's cut against the fibres */
export function drawFibres(g, b, { names, cut = null, wound = null }) {
  frame(g, b);
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, R = Math.min(b.w, b.h) * 0.42;
  // the wound opening (an ellipse along the incision), white fascia with fibres
  const ang = wound ? Math.atan2(wound.u[1], wound.u[0]) : 0.43;
  g.save(); g.translate(cx, cy); g.rotate(ang); g.beginPath(); g.ellipse(0, 0, R * 1.15, R * 0.62, 0, 0, Math.PI * 2); g.restore();
  g.fillStyle = '#e7ecee'; g.fill(); g.save(); g.clip();
  g.strokeStyle = 'rgba(120,140,150,0.6)'; g.lineWidth = 2;
  const f = DIR_EO, n = [-f[1], f[0]];
  for (let k = -12; k <= 12; k++) { const o = k * 14; line(g, [cx + n[0] * o - f[0] * 400, cy + n[1] * o - f[1] * 400], [cx + n[0] * o + f[0] * 400, cy + n[1] * o + f[1] * 400], 'rgba(120,140,150,0.55)', 2); }
  // the ideal opening along the fibres
  dashed(g, [cx - f[0] * R, cy - f[1] * R], [cx + f[0] * R, cy + f[1] * R], C.good, 6);
  if (cut && wound) {
    const sc = R / (wound.h * 1.15);
    const P = (p) => [cx + (p[0] - wound.c[0]) * sc, cy + (p[1] - wound.c[1]) * sc];
    line(g, P(cut.a), P(cut.b), C.cut, 7);
  }
  g.restore();
  // arrow: fibre direction, "hands in pockets"
  const ax = b.x + 70, ay = b.y + 60;
  line(g, [ax - f[0] * 40, ay - f[1] * 40], [ax + f[0] * 40, ay + f[1] * 40], C.ink, 4);
  label(g, names.fibres, ax + 70, ay, C.mute, 24, 'left');
  g.restore();
}

/** step 3: the appendix laid out from its base: tie, clamp, the safe zone, and the trainee's cut */
export function drawAppendix(g, b, { names, a = null }) {
  frame(g, b);
  const x0 = b.x + 110, x1 = b.x + b.w - 40, cy = b.y + b.h * 0.52, mm = (x1 - x0) / 40;   // 0..40 mm
  const X = (m) => x0 + m * mm;
  // caecum
  g.fillStyle = '#d89a8e'; g.beginPath(); g.ellipse(b.x + 30, cy, 95, b.h * 0.42, 0, -Math.PI / 2, Math.PI / 2); g.fill();
  // appendix
  g.fillStyle = '#b04a44'; rr(g, X(0), cy - 26, X(40) - X(0), 52, 26); g.fill();
  // safe zone, tie, clamp
  g.fillStyle = 'rgba(127,224,160,0.35)'; g.fillRect(X(8), cy - 60, X(13.5) - X(8), 120);
  g.fillStyle = C.violet; g.fillRect(X(TIE_A * 1000) - 4, cy - 32, 8, 64);
  g.fillStyle = C.steel; g.fillRect(X(CLAMP_A0 * 1000), cy - 40, X(CLAMP_A1 * 1000) - X(CLAMP_A0 * 1000), 80);
  label(g, names.tie, X(TIE_A * 1000), cy + 66, C.mute, 22);
  label(g, names.clamp, X((CLAMP_A0 + CLAMP_A1) * 500), cy - 62, C.mute, 22);
  label(g, names.zone, X(10.75), cy + 88, C.good, 22);
  // millimetre scale
  for (let m = 0; m <= 40; m += 5) { line(g, [X(m), b.y + b.h - 34], [X(m), b.y + b.h - (m % 10 ? 26 : 20)], C.mute, 2); if (m % 10 === 0) label(g, `${m}`, X(m), b.y + b.h - 50, C.mute, 18); }
  label(g, 'mm', X(40) - 8, b.y + b.h - 50, C.mute, 18, 'right');
  if (a != null) { const x = X(Math.max(-2, Math.min(42, a * 1000))); line(g, [x, cy - 70], [x, cy + 70], C.cut, 6); }
  g.restore();
}
