// anatomy.js - the patient's body surface and the surgical landmarks, in FIELD coordinates (metres).
// Field frame: origin = umbilicus; +x = caudal (towards the feet, viewer's right); -x = cranial;
// +z = the patient's RIGHT side (towards the surgeon, who stands on the patient's right); y = up.
// Real adult proportions: spino-umbilical line ~13 cm, McBurney's point 1/3 of the way from the ASIS.

export const UMB = [0, 0];
export const ASIS = [0.055, 0.12];                       // right anterior superior iliac spine (x caudal, z lateral)
const SU = [ASIS[0] - UMB[0], ASIS[1] - UMB[1]];          // umbilicus -> ASIS
export const SU_LEN = Math.hypot(SU[0], SU[1]);
export const MCB = [UMB[0] + SU[0] * 2 / 3, UMB[1] + SU[1] * 2 / 3];   // McBurney: 1/3 from the ASIS, 2/3 from the umbilicus
const n = (v) => { const l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l]; };
export const DIR_SU = n(SU);
export const DIR_GRIDIRON = n([SU[1], -SU[0]]);          // perpendicular to the spino-umbilical line
export const DIR_LANZ = [0, 1];                          // transverse, along the skin crease (Langer's lines)
export const DIR_EO = n([1, -1]);                        // external oblique fibres: infero-medial ("hands in pockets")

// the drape window (prepped skin left uncovered)
export const WIN = { x0: -0.085, x1: 0.135, z0: -0.075, z1: 0.158 };

const TORSO_HALF = 0.215, TORSO_H = 0.21, P = 2.3;
const g2 = (x, z, cx, cz, sx, sz) => Math.exp(-(((x - cx) / sx) ** 2) - (((z - cz) / sz) ** 2));
function profile(z, half, h) {
  const a = Math.min(1, Math.abs(z) / half);
  return h * Math.pow(1 - Math.pow(a, P), 1 / P);
}
const BASE = profile(0, TORSO_HALF, TORSO_H);

/** height of the abdominal skin above the umbilicus plane (y=0 at the umbilicus rim). */
export function skinH(x, z) {
  let y = profile(z, TORSO_HALF, TORSO_H) - BASE;
  y -= 0.35 * x * x;                                     // gentle cranio-caudal dome
  y -= 0.012 * Math.max(0, x - 0.08) ** 1.5 * 8;         // falls away towards the pubis
  y += 0.0065 * g2(x, z, ASIS[0], ASIS[1], 0.016, 0.012); // the bony point under the skin
  y += 0.0025 * g2(x, z, ASIS[0] - 0.02, ASIS[1] + 0.014, 0.035, 0.012);  // the iliac crest running back from it
  y -= 0.0004 * Math.exp(-((z / 0.012) ** 2)) * (x < 0 ? 1 : Math.exp(-((x / 0.03) ** 2)));  // linea alba groove
  const r = Math.hypot(x, z);
  y += 0.0016 * Math.exp(-(((r - 0.0105) / 0.004) ** 2)); // umbilical rim
  y -= 0.0085 * Math.exp(-((r / 0.0062) ** 2));          // umbilical pit
  return y;
}

// a smooth maximum (log-sum-exp): blends two body parts with a soft crease instead of a hard edge
const smax = (a, b, k = 0.008) => { const m = Math.max(a, b); return m + k * Math.log(Math.exp((a - m) / k) + Math.exp((b - m) / k)); };
const sstep = (e0, e1, v) => { const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
// a limb lying along x: a rounded tube of radius r(x) centred at (zc, table + r) between x0 and x1 (rounded ends)
function limb(x, z, x0, x1, zc, r0, r1) {
  const t = Math.min(1, Math.max(0, (x - x0) / (x1 - x0))), r = r0 + (r1 - r0) * t;
  const dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0, d2 = dx * dx + (z - zc) ** 2;
  return d2 < r * r ? -BASE + r + Math.sqrt(r * r - d2) * 0.92 : -1;
}

/** the whole supine body under the drapes, same frame: chest and shoulders, arms tucked at the sides,
 * abdomen (exactly skinH around the prepped window), pelvis, thighs, knees, shins, feet pointing up. */
export function bodyH(x, z) {
  let y = skinH(x, z);
  // chest: rises over the ribs above the abdomen, broader, then falls at the shoulders into the neck
  const tc = sstep(-0.16, -0.36, x);
  const chest = profile(z, TORSO_HALF + 0.03, TORSO_H + 0.03) - BASE - 0.006 - 0.05 * sstep(-0.5, -0.6, x) - 0.12 * sstep(-0.6, -0.66, x);
  y = y * (1 - tc) + chest * tc;
  // pelvis -> thighs: the abdomen gives way to two legs
  const tl = sstep(0.17, 0.34, x);
  const legs = Math.max(limb(x, z, 0.24, 1.12, 0.1, 0.085, 0.05), limb(x, z, 0.24, 1.12, -0.1, 0.085, 0.05));
  const knees = 0.012 * Math.exp(-(((x - 0.74) / 0.045) ** 2)) * Math.exp(-(((Math.abs(z) - 0.1) / 0.05) ** 2));
  y = y * (1 - tl) + Math.max(legs + knees, -BASE) * tl;
  // feet: pointing up at the foot end
  for (const zc of [0.1, -0.1]) y = smax(y, -BASE + 0.16 * Math.exp(-(((x - 1.16) / 0.035) ** 2)) * Math.exp(-(((z - zc) / 0.045) ** 2)) - 0.01);
  // arms tucked along the sides, hands at the hips
  for (const zc of [0.245, -0.245]) y = smax(y, limb(x, z, -0.52, 0.18, zc, 0.046, 0.034));
  return y;
}
export const TABLE_TOP = -BASE + 0.0;                    // the table top under the patient, field frame
