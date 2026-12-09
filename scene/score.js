// score.js - scoring of the three free cuts. Pure functions of the stroke, in field coordinates (metres).
// Thresholds are teaching defaults (draft for clinical review), not validated standards.
import { MCB, DIR_GRIDIRON, DIR_LANZ, DIR_EO } from './anatomy.js';

const deg = (r) => r * 180 / Math.PI;
// undirected angle between two 2D unit directions, 0..90 degrees
const lineAngle = (a, b) => deg(Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1]))));
const ramp = (v, good, zero) => v <= good ? 100 : v >= zero ? 0 : 100 * (zero - v) / (zero - good);

/** fit a stroke (array of [x,z]) to its chord; returns centre, direction, length, max deviation from straight */
export function chord(pts) {
  const a = pts[0], b = pts[pts.length - 1];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dir = len > 0 ? [(b[0] - a[0]) / len, (b[1] - a[1]) / len] : [1, 0];
  let dev = 0;
  for (const p of pts) dev = Math.max(dev, Math.abs((p[0] - a[0]) * dir[1] - (p[1] - a[1]) * dir[0]));
  return { a, b, c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dir, len, dev };
}

export const MIN_STROKE = 0.012;                          // shorter strokes are ignored (a click, not a cut)

/** cut 1: skin incision over McBurney's point (gridiron or Lanz) */
export function scoreSkin(pts) {
  const ch = chord(pts);
  const off = [ch.c[0] - MCB[0], ch.c[1] - MCB[1]];
  const dist = Math.hypot(off[0], off[1]);
  const aG = lineAngle(ch.dir, DIR_GRIDIRON), aL = lineAngle(ch.dir, DIR_LANZ);
  const style = aG <= aL ? 'gridiron' : 'lanz';
  const ang = Math.min(aG, aL);
  const lenScore = ch.len < 0.04 ? ramp(0.04 - ch.len, 0, 0.025) : ch.len > 0.07 ? ramp(ch.len - 0.07, 0, 0.04) : 100;
  // gridiron and Lanz lie ~65 degrees apart: a line 25 degrees off both is neither (e.g. a vertical incision)
  const pos = ramp(dist, 0.01, 0.035), angS = ramp(ang, 10, 25);
  let total = 0.4 * pos + 0.4 * angS + 0.2 * lenScore;
  const wobbly = ch.dev > 0.004;
  if (wobbly) total -= 10;
  // where the centre lies relative to McBurney, in anatomical words (the larger component)
  let where = null;
  if (dist > 0.01) where = Math.abs(off[0]) > Math.abs(off[1]) ? (off[0] > 0 ? 'caudal' : 'cranial') : (off[1] > 0 ? 'lateral' : 'medial');
  return { ...ch, dist, ang, style, where, wobbly, parts: { pos, ang: angS, len: lenScore }, total: Math.max(0, Math.round(total)) };
}

/** cut 2: external oblique aponeurosis, along its fibres, across the length of the wound */
// maxLen = the longest cut along the fibres that fits in this wound (a Lanz wound allows a shorter one)
export function scoreFascia(pts, skinLen, maxLen) {
  const ch = chord(pts);
  const ang = lineAngle(ch.dir, DIR_EO);
  const angS = ramp(ang, 10, 45);
  const cover = Math.min(1, ch.len / Math.min(0.6 * skinLen, 0.85 * maxLen));
  const lenScore = 100 * cover;
  const total = Math.round(0.7 * angS + 0.3 * lenScore);
  return { ...ch, ang, short: cover < 1, parts: { ang: angS, len: lenScore }, total };
}

// positions along the appendix measured from its base on the caecum (metres)
export const TIE_A = 0.006, CLAMP_A0 = 0.015, CLAMP_A1 = 0.019;

/** cut 3: dividing the appendix. a = axial position of the cut, crossAng = angle to the appendix axis (90 = square) */
export function scoreDivide(a, crossAng) {
  const mm = a * 1000;
  let pos, zone;
  if (mm < 6.6) { pos = 0; zone = 'belowTie'; }
  else if (mm < 8) { pos = 60; zone = 'nearTie'; }
  else if (mm <= 13.5) { pos = 100; zone = 'good'; }
  else if (mm < CLAMP_A0 * 1000) { pos = 60; zone = 'nearClamp'; }
  else if (mm <= CLAMP_A1 * 1000) { pos = 10; zone = 'clamp'; }
  else { pos = 20; zone = 'distal'; }
  const skew = Math.abs(90 - crossAng);
  const total = Math.max(0, Math.round(pos - (skew > 30 ? 10 : 0)));
  return { a, mm, zone, skew, total };
}
