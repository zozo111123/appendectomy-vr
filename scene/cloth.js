// cloth.js - drapes the surgical sheet with a real cloth simulation (position-based dynamics): a 2.47 x 1.32 m
// non-woven sheet (it ends ~40 cm above the floor) falls under gravity onto the body (anatomy.bodyH) and the table, its border hangs over the table
// edges and folds where it has too much cloth. Around the prepped window it is stuck to the skin (adhesive edge).
// Run once offline (tools/bake_drape.py, ~10 s); the page loads the result from tex/drape.bin (sim.js / room.js).
import { bodyH, skinH, WIN, TABLE_TOP } from './anatomy.js';

export const GRID = { x0: -0.85, x1: 1.62, z0: -0.66, z1: 0.66, nx: 200, nz: 107 };
const TH = 0.28, TX0 = -0.8, TX1 = 1.3;                // table top half-width and ends (field frame)

export function simulate({ steps = 700, iters = 18 } = {}) {
  const { x0, x1, z0, z1, nx, nz } = GRID, W = nx + 1, H = nz + 1, N = W * H;
  const dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
  const p = new Float32Array(N * 3), q = new Float32Array(N * 3), pin = new Uint8Array(N);
  const surf = (x, z) => Math.max(bodyH(x, z), TABLE_TOP) + 0.004;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, x = x0 + i * dx, z = z0 + j * dz;
    const inTable = Math.abs(z) <= TH && x >= TX0 && x <= TX1;
    p[3 * k] = x; p[3 * k + 2] = z;
    p[3 * k + 1] = inTable ? surf(x, z) + 0.01 : TABLE_TOP + 0.02;   // starts lying on the body, flat beyond the table
    // the adhesive band around the window is stuck to the skin
    const ox = Math.max(WIN.x0 - x, 0, x - WIN.x1), oz = Math.max(WIN.z0 - z, 0, z - WIN.z1);
    if (Math.hypot(ox, oz) < 0.05) { pin[k] = 1; p[3 * k + 1] = skinH(x, z) + 0.003; }
  }
  q.set(p);
  // constraints: [a, b, rest, stiffness, stretchOnly]
  const C = [];
  const add = (a, b, s, so) => { const r = Math.hypot(p[3 * a] - p[3 * b], p[3 * a + 2] - p[3 * b + 2]); C.push(a, b, r, s, so); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i;
    if (i + 1 < W) add(k, k + 1, 1, 1);
    if (j + 1 < H) add(k, k + W, 1, 1);
    if (i + 1 < W && j + 1 < H) { add(k, k + W + 1, 0.7, 1); add(k + 1, k + W, 0.7, 1); }
    if (i + 2 < W) add(k, k + 2, 0.06, 0);          // a little bending stiffness: soft folds, not crumpled paper
    if (j + 2 < H) add(k, k + 2 * W, 0.06, 0);
  }
  const Ca = Float32Array.from(C), NC = C.length / 5;
  const dt = 1 / 120, g = -9.8 * dt * dt, damp = 0.985;
  for (let s = 0; s < steps; s++) {
    for (let k = 0; k < N; k++) {
      if (pin[k]) continue;
      for (let c = 0; c < 3; c++) { const o = 3 * k + c, v = (p[o] - q[o]) * damp; q[o] = p[o]; p[o] += v; }
      p[3 * k + 1] += g;
    }
    for (let it = 0; it < iters; it++) {
      for (let c = 0; c < NC; c++) {
        const a = Ca[5 * c], b = Ca[5 * c + 1], r = Ca[5 * c + 2], st = Ca[5 * c + 3], so = Ca[5 * c + 4];
        const ex = p[3 * b] - p[3 * a], ey = p[3 * b + 1] - p[3 * a + 1], ez = p[3 * b + 2] - p[3 * a + 2];
        const l = Math.sqrt(ex * ex + ey * ey + ez * ez);
        if (l < 1e-9 || (so && l <= r)) continue;
        const wa = pin[a] ? 0 : 1, wb = pin[b] ? 0 : 1; if (!wa && !wb) continue;
        const f = st * (l - r) / l / (wa + wb);
        p[3 * a] += ex * f * wa; p[3 * a + 1] += ey * f * wa; p[3 * a + 2] += ez * f * wa;
        p[3 * b] -= ex * f * wb; p[3 * b + 1] -= ey * f * wb; p[3 * b + 2] -= ez * f * wb;
      }
      collide(p, q, pin, N, surf);
    }
  }
  return p;
}

function collide(p, q, pin, N, surf) {
  const BOT = TABLE_TOP - 0.066;                         // underside of the 6 cm mattress
  for (let k = 0; k < N; k++) {
    if (pin[k]) continue;
    const x = p[3 * k], y = p[3 * k + 1], z = p[3 * k + 2], az = Math.abs(z);
    if (az > TH + 0.006 || x < TX0 || x > TX1 + 0.006) continue;          // free air
    if (y < BOT) {                                       // below the mattress: the table's sides and end are a wall
      const dS = TH + 0.006 - az, dE = TX1 + 0.006 - x;
      if (dS <= dE) p[3 * k + 2] = Math.sign(z) * (TH + 0.006); else p[3 * k] = TX1 + 0.006;
      continue;
    }
    const s = surf(x, z);
    if (y >= s) continue;
    // inside the body or the mattress: leave by the nearest face (top, side, foot end)
    const dTop = s - y, dSide = TH + 0.006 - az, dEnd = TX1 + 0.006 - x;
    if (dTop <= dSide && dTop <= dEnd) {
      p[3 * k + 1] = s;                                  // resting on top: friction
      q[3 * k] += (x - q[3 * k]) * 0.92; q[3 * k + 2] += (z - q[3 * k + 2]) * 0.92;   // non-woven barely slides
    } else if (dSide <= dEnd) p[3 * k + 2] = Math.sign(z) * (TH + 0.006);
    else p[3 * k] = TX1 + 0.006;
  }
}
