// tissue.js - the operative field: prepped skin that really splits along the trainee's incision, the wound walls
// coloured layer by layer from the true depth (epidermis, dermis, lobulated fat), the floor (fat, then the external
// oblique aponeurosis with its fibres) and the muscle seen through the aponeurosis once it is opened.
// All geometry is in FIELD coordinates (see anatomy.js). Topology is rebuilt per incision; open/depth animate in place.
import * as THREE from 'three';
import { skinH, ASIS, DIR_EO, WIN } from './anatomy.js';
import { TX, IMG } from './textures.js';

const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p *= 2.03; a *= .5; } return s; }
float cellEdge(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); vec2 o = vec2(h21(i + g), h21(i + g + 17.3));
    vec2 r = g + o - f; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return sqrt(d2) - sqrt(d1); }
vec3 fatCol(vec2 p, out float rough){ float e = cellEdge(p); float v = vn(p * 0.7);
  vec3 c = vec3(0.93, 0.74, 0.33) * (0.86 + 0.22 * v); c = mix(vec3(0.86, 0.55, 0.42), c, smoothstep(0.03, 0.11, e));
  rough = mix(0.5, 0.26, smoothstep(0.05, 0.2, e)); return c; }
`;
const BLOOD = 'vec3(0.36, 0.025, 0.03)';
const TXF = `vec3 tx(sampler2D s, vec2 uv){ return pow(texture2D(s, uv).rgb, vec3(0.4545)); }   // photo, back to sRGB-like values`;

// attach custom colour code to a physical material; frag sets `col` and `rgh`
function tissue(params, attrs, frag, uniforms = {}, srgb = true) {
  const m = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...params });
  m.userData.u = uniforms;
  m.customProgramCacheKey = () => 'tissue:' + frag;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    const decl = attrs.map(([t, n]) => `attribute ${t} ${n}; varying ${t} v_${n};`).join('\n');
    const vdecl = attrs.map(([t, n]) => `varying ${t} v_${n};`).join('\n');
    sh.vertexShader = decl + '\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + attrs.map(([, n]) => `v_${n} = ${n};`).join('\n'));
    const udecl = Object.entries(uniforms).map(([k, v]) => `uniform ${typeof v.value === 'number' ? 'float' : v.value.isTexture ? 'sampler2D' : v.value.isVector2 ? 'vec2' : 'vec3'} ${k};`).join('\n');
    sh.fragmentShader = vdecl + '\n' + udecl + '\n' + NOISE + TXF + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n vec3 col = diffuseColor.rgb; float rgh = roughness; bool srgb = ${srgb};\n${frag}\n diffuseColor.rgb = srgb ? pow(col, vec3(2.2)) : col;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = rgh;');
  };
  return m;
}

// ---------- the prepped skin texture (painted once, in rest coordinates) ----------
export const TEX = { x0: -0.13, z0: -0.12, size: 0.32 };
function skinTextures() {
  // the skin photo (Gemini, iodine prep) at 4096 px over 32 cm = 12.8 px/mm, plus the surgical-marker cross on the ASIS
  const N = 4096, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d');
  const px = (x) => (x - TEX.x0) / TEX.size * N, pz = (z) => (z - TEX.z0) / TEX.size * N;
  const T3 = N / 3;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    g.save(); g.translate(i * T3 + (i % 2 ? T3 : 0), j * T3 + (j % 2 ? T3 : 0)); g.scale(i % 2 ? -1 : 1, j % 2 ? -1 : 1);
    g.drawImage(IMG.skin, 0, 0, T3, T3); g.restore();
  }
  g.strokeStyle = 'rgba(70,30,110,0.8)'; g.lineWidth = 11; g.lineCap = 'round';
  const ax = px(ASIS[0]), az = pz(ASIS[1]), k = 42;
  g.beginPath(); g.moveTo(ax - k, az - k); g.lineTo(ax + k, az + k); g.moveTo(ax + k, az - k); g.lineTo(ax - k, az + k); g.stroke();
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = TX.skin.anisotropy;
  const bump = TX.skin_bump.clone(); bump.repeat.set(3, 3); bump.needsUpdate = true;   // mirrored, like the colour tiles
  return { map, bump };
}

// ---------- grid helpers ----------
function sValues(h) {
  const S = 0.2, out = [];
  if (h > 0) {
    const n = Math.ceil((2 * h) / 0.0012);
    for (let i = 0; i <= n; i++) out.push(-h + 2 * h * i / n);
    let s = h, st = 0.0012; while (s < S) { st = Math.min(st * 1.12, 0.003); s += st; out.push(s); out.unshift(-s); }
  } else { for (let s = -S; s <= S + 1e-9; s += 0.003) out.push(s); }
  return out;
}
function tValues() { const out = [0]; let t = 0, st = 0.00025; while (t < 0.2) { t += st; st = Math.min(st * 1.14, 0.003); out.push(t); } return out; }
const DEPTH_F = [0, 0.012, 0.03, 0.06, 0.1, 0.13, 0.18, 0.26, 0.36, 0.48, 0.62, 0.78, 0.9, 1];

export function createTissue() {
  const group = new THREE.Group(); group.name = 'tissue';
  const { map, bump } = skinTextures();
  const U = { uBleed: { value: 0 } }, LENS = { value: new THREE.Vector3() };
  const skinMat = tissue({ map, bumpMap: bump, bumpScale: 0.3, roughness: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.45, sheen: 0.25, sheenColor: new THREE.Color(0.9, 0.6, 0.5), side: THREE.FrontSide },
    [['float', 'aEdge'], ['vec2', 'aRest']], /* glsl */`
    if (uLens.z > 0. && distance(v_aRest, uLens.xy) < uLens.z) discard;      // the anatomy lens
    if (v_aRest.x < ${(WIN.x0 - 0.012).toFixed(3)} || v_aRest.x > ${(WIN.x1 + 0.012).toFixed(3)} || v_aRest.y < ${(WIN.z0 - 0.012).toFixed(3)} || v_aRest.y > ${(WIN.z1 + 0.012).toFixed(3)}) discard;
    col *= vec3(0.86, 0.82, 0.8);                                            // the iodine film darkens and warms the skin a little
    col = mix(col, pow(${BLOOD}, vec3(2.2)), clamp(v_aEdge * uBleed, 0., 1.) * 0.9);`, { ...U, uLens: LENS }, false);
  const wallMat = tissue({ roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.25 }, [['float', 'aDepth'], ['vec2', 'aLoc']], /* glsl */`
    float dmm = v_aDepth * 1000.; vec2 p = vec2(v_aLoc.x * 900., v_aDepth * 900.);
    if (dmm < 0.35) { col = vec3(0.5, 0.27, 0.13); rgh = 0.5; }
    else if (dmm < 2.1) { col = mix(vec3(0.93, 0.81, 0.75), vec3(0.86, 0.5, 0.47), 0.6 * fbm(p * 2.)); rgh = 0.45;
      if (h21(floor(p * 3.)) > 0.975) col = vec3(0.55, 0.06, 0.06); }
    else { col = tx(tFat, vec2(v_aLoc.x, v_aDepth) / 0.022 + v_aLoc.y * 0.37); float l = dot(col, vec3(0.33)); rgh = mix(0.55, 0.22, smoothstep(0.45, 0.8, l)); }
    float streak = smoothstep(0.8, 0.9, vn(vec2(v_aLoc.x * 700. + v_aLoc.y * 37., 0.5))) * smoothstep(0.011, 0.002, v_aDepth) * smoothstep(0.0012, 0.0024, v_aDepth);
    float rim = smoothstep(2.6, 1.6, dmm) * smoothstep(0.2, 0.6, dmm) * 0.55;
    col = mix(col, ${BLOOD}, clamp((streak * 0.85 + rim) * uBleed, 0., 1.));`, { ...U, tFat: { value: TX.fat } });
  const floorU = { uD: { value: 0.003 }, uSlitA: { value: new THREE.Vector2() }, uSlitB: { value: new THREE.Vector2() }, uSlitOpen: { value: 0 }, uSlitOn: { value: 0 }, uFib: { value: new THREE.Vector2(DIR_EO[0], DIR_EO[1]) }, uC: { value: new THREE.Vector2() } };
  const floorMat = tissue({ roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 }, [['vec2', 'aLoc']], /* glsl */`
    vec2 L = v_aLoc;
    vec2 fp = vec2(dot(L - uC, uFib), dot(L - uC, vec2(-uFib.y, uFib.x)));   // along / across the fibres, from the wound centre
    vec2 fuv = (fp.x * vec2(0.7071, -0.7071) + fp.y * vec2(0.7071, 0.7071)) / 0.07 + 0.5;  // the photo's fibres run corner to corner
    vec3 fascia = tx(tFascia, fuv) * 1.06;
    vec3 fat = tx(tFat, L / 0.022); float r2 = mix(0.55, 0.22, smoothstep(0.45, 0.8, dot(fat, vec3(0.33))));
    float t = smoothstep(0.0135, 0.0165, uD);
    col = mix(fat, fascia, t); rgh = mix(r2, 0.24, t);
    col = mix(col, ${BLOOD}, 0.25 * uBleed * smoothstep(0.75, 0.95, vn(L * 500.)));
    if (uSlitOn > 0.5) {
      vec2 ab = uSlitB - uSlitA; float k = clamp(dot(L - uSlitA, ab) / dot(ab, ab), 0., 1.);
      float d = length(L - (uSlitA + ab * k)); float hw = uSlitOpen * pow(max(0., 1. - pow(2. * k - 1., 2.)), 0.6);
      if (d < hw) discard;
      if (uSlitOpen > 0.0004 && d < hw + 0.0005) { col = vec3(0.97, 0.94, 0.9); rgh = 0.25; }
      else if (uSlitOpen <= 0.0004 && d < 0.00035) col = vec3(0.45, 0.08, 0.06);
    }`, { ...floorU, ...U, tFat: { value: TX.fat }, tFascia: { value: TX.fascia } });
  const muscleMat = tissue({ roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25 }, [['vec2', 'aLoc']], /* glsl */`
    vec2 L = v_aLoc; vec2 d = normalize(vec2(-1., -0.8));                    // internal oblique fibres
    col = tx(tMuscle, vec2(dot(L, d), dot(L, vec2(-d.y, d.x))) / 0.035); rgh = mix(0.5, 0.25, smoothstep(0.3, 0.6, dot(col, vec3(0.33))));`, { tMuscle: { value: TX.muscle } });

  const skin = new THREE.Mesh(new THREE.BufferGeometry(), skinMat); skin.name = 'skin'; skin.receiveShadow = true;
  const walls = new THREE.Mesh(new THREE.BufferGeometry(), wallMat); walls.name = 'walls'; walls.receiveShadow = true;
  const floor = new THREE.Mesh(new THREE.BufferGeometry(), floorMat); floor.name = 'floor'; floor.receiveShadow = true;
  const muscle = new THREE.Mesh(new THREE.BufferGeometry(), muscleMat); muscle.name = 'muscle';
  group.add(skin, walls, floor, muscle);

  let cut = null;           // {c:[x,z], u:[x,z], n:[x,z], h}
  let S = [], Tv = [], open = 0, D = 0.003, seamPairs = [];
  const st = { open: 0, D: 0.003 };

  const w = (s) => cut && cut.h > 0 && Math.abs(s) < cut.h ? Math.pow(1 - (s / cut.h) ** 2, 0.6) : 0;

  function build(c) {
    cut = c;
    S = sValues(c ? c.h : 0); Tv = tValues();
    const cs = c || { c: [0.02, 0.04], u: [1, 0], n: [0, 1], h: 0 };
    cut = cs;
    // skin: two grids (side -1 / +1), each with its own t = 0 row
    const nS = S.length, nT = Tv.length, nv = 2 * nS * nT;
    const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), rest = new Float32Array(nv * 2), edge = new Float32Array(nv), idx = [];
    for (let side = 0; side < 2; side++) for (let j = 0; j < nT; j++) for (let i = 0; i < nS; i++) {
      const k = (side * nT + j) * nS + i;
      const sg = side ? 1 : -1, s = S[i], t = Tv[j];
      const rx = cs.c[0] + cs.u[0] * s + cs.n[0] * t * sg, rz = cs.c[1] + cs.u[1] * s + cs.n[1] * t * sg;
      rest[2 * k] = rx; rest[2 * k + 1] = rz; uv[2 * k] = (rx - TEX.x0) / TEX.size; uv[2 * k + 1] = 1 - (rz - TEX.z0) / TEX.size;
      edge[k] = w(s) > 0 ? Math.exp(-t / 0.0009) * Math.min(1, w(s) * 4) : 0;
      if (i < nS - 1 && j < nT - 1) {
        const a = k, b = k + 1, d = k + nS, e = k + nS + 1;
        if (side) idx.push(a, d, b, b, d, e); else idx.push(a, b, d, b, e, d);
      }
    }
    seamPairs = [];
    for (let i = 0; i < nS; i++) if (w(S[i]) === 0) seamPairs.push([i, nT * nS + i]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aEdge', new THREE.BufferAttribute(edge, 1)); g.setAttribute('aRest', new THREE.BufferAttribute(rest, 2)); g.setIndex(idx);
    skin.geometry.dispose(); skin.geometry = g;
    // walls + floor + muscle over the columns inside the incision
    const cols = []; for (let i = 0; i < nS; i++) if (Math.abs(S[i]) <= cs.h + 1e-9 && cs.h > 0) cols.push(i);
    const nC = cols.length, nD = DEPTH_F.length, K = 10;
    const wp = new Float32Array(Math.max(1, 2 * nC * nD) * 3), wd = new Float32Array(Math.max(1, 2 * nC * nD)), wl = new Float32Array(Math.max(1, 2 * nC * nD) * 2), wi = [];
    for (let side = 0; side < 2; side++) for (let j = 0; j < nD; j++) for (let q = 0; q < nC; q++) {
      const k = (side * nD + j) * nC + q;
      wl[2 * k] = S[cols[q]]; wl[2 * k + 1] = side ? 1 : -1;
      if (q < nC - 1 && j < nD - 1) { const a = k, b = k + 1, d = k + nC, e = k + nC + 1; wi.push(a, b, d, b, e, d); }
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('aDepth', new THREE.BufferAttribute(wd, 1));
    wg.setAttribute('aLoc', new THREE.BufferAttribute(wl, 2)); wg.setIndex(wi);
    walls.geometry.dispose(); walls.geometry = wg;
    const mk = () => {
      const fp = new Float32Array(Math.max(1, nC * (K + 1)) * 3), fl = new Float32Array(Math.max(1, nC * (K + 1)) * 2), fi = [];
      for (let j = 0; j <= K; j++) for (let q = 0; q < nC; q++) { const k = j * nC + q; if (q < nC - 1 && j < K) fi.push(k, k + 1, k + nC, k + 1, k + nC + 1, k + nC); }
      const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('aLoc', new THREE.BufferAttribute(fl, 2)); fg.setIndex(fi);
      return fg;
    };
    floor.geometry.dispose(); floor.geometry = mk(); muscle.geometry.dispose(); muscle.geometry = mk();
    cut.cols = cols; cut.K = K;
    walls.visible = floor.visible = muscle.visible = nC > 1;
    update(st.open, st.D);
  }

  // edge position of the skin at column s on side sg, for the current opening
  function edgeXZ(s, sg, lat) { return [cut.c[0] + cut.u[0] * s + cut.n[0] * lat * sg, cut.c[1] + cut.u[1] * s + cut.n[1] * lat * sg]; }

  function update(o, depth) {
    st.open = o; st.D = depth; floorU.uD.value = depth;
    const cs = cut, nS = S.length, nT = Tv.length;
    const p = skin.geometry.attributes.position.array;
    for (let side = 0; side < 2; side++) for (let j = 0; j < nT; j++) for (let i = 0; i < nS; i++) {
      const k = (side * nT + j) * nS + i, sg = side ? 1 : -1, s = S[i], t = Tv[j];
      const ws = w(s), gape = o * ws;
      const lat = t + gape * Math.exp(-t / 0.03);
      const [x, z] = edgeXZ(s, sg, lat);
      p[3 * k] = x; p[3 * k + 1] = skinH(x, z) - 0.0007 * ws * Math.min(1, o / 0.004) * Math.exp(-t / 0.0015); p[3 * k + 2] = z;
    }
    skin.geometry.attributes.position.needsUpdate = true;
    skin.geometry.computeVertexNormals();
    const nr = skin.geometry.attributes.normal.array;
    for (const [a, b] of seamPairs) for (let c = 0; c < 3; c++) { const v = (nr[3 * a + c] + nr[3 * b + c]) / 2; nr[3 * a + c] = nr[3 * b + c] = v; }
    skin.geometry.attributes.normal.needsUpdate = true;
    skin.geometry.computeBoundingSphere();
    if (!cs.cols || cs.cols.length < 2) return;
    const cols = cs.cols, nC = cols.length, nD = DEPTH_F.length, K = cs.K;
    const wp = walls.geometry.attributes.position.array, wd = walls.geometry.attributes.aDepth.array;
    const bot = [[], []];
    for (let side = 0; side < 2; side++) for (let q = 0; q < nC; q++) {
      const s = S[cols[q]], ws = w(s), gape = o * ws, sg = side ? 1 : -1;
      const [ex, ez] = edgeXZ(s, sg, gape);
      const yTop = skinH(ex, ez) - 0.0007 * ws * Math.min(1, o / 0.004);
      const Deff = depth * Math.pow(ws, 0.35);
      for (let j = 0; j < nD; j++) {
        const f = DEPTH_F[j], k = (side * nD + j) * nC + q;
        const [x, z] = edgeXZ(s, sg, gape * (1 - 0.28 * f));
        wp[3 * k] = x; wp[3 * k + 1] = yTop - f * Deff; wp[3 * k + 2] = z; wd[k] = f * Deff;
      }
      const [bx, bz] = edgeXZ(s, sg, gape * 0.72);
      bot[side][q] = [bx, yTop - Deff, bz];
    }
    walls.geometry.attributes.position.needsUpdate = true; walls.geometry.attributes.aDepth.needsUpdate = true;
    walls.geometry.computeVertexNormals(); walls.geometry.computeBoundingSphere();
    for (const [mesh, drop, widen] of [[floor, 0, 1], [muscle, 0.0016, 1.15]]) {
      const fp = mesh.geometry.attributes.position.array, fl = mesh.geometry.attributes.aLoc.array;
      for (let j = 0; j <= K; j++) for (let q = 0; q < nC; q++) {
        const k = j * nC + q, f = j / K;
        const L = bot[0][q], R = bot[1][q];
        const mx = (L[0] + R[0]) / 2, mz = (L[2] + R[2]) / 2;
        const x = mx + (L[0] - mx) * widen * (1 - 2 * f), z = mz + (L[2] - mz) * widen * (1 - 2 * f);
        const y = L[1] + (R[1] - L[1]) * f - drop - 0.0008 * Math.sin(Math.PI * f);
        fp[3 * k] = x; fp[3 * k + 1] = y; fp[3 * k + 2] = z; fl[2 * k] = x; fl[2 * k + 1] = z;
      }
      mesh.geometry.attributes.position.needsUpdate = true; mesh.geometry.attributes.aLoc.needsUpdate = true;
      mesh.geometry.computeVertexNormals(); mesh.geometry.computeBoundingSphere();
    }
  }

  build(null);
  return {
    group, skin, floor, walls, muscle,
    get cut() { return cut; }, get open() { return st.open; }, get depth() { return st.D; },
    incise(c, u, len) { const h = len / 2; floorU.uC.value.set(c[0], c[1]); build({ c, u, n: [-u[1], u[0]], h }); },
    reset() { st.open = 0; st.D = 0.003; U.uBleed.value = 0; floorU.uSlitOn.value = 0; floorU.uSlitOpen.value = 0; build(null); },
    set(o, depth) { update(o, depth); },
    bleed(v) { U.uBleed.value = v; },
    lens(x, z, r) { LENS.value.set(x, z, r); },
    slit(a, b) { floorU.uSlitA.value.set(a[0], a[1]); floorU.uSlitB.value.set(b[0], b[1]); floorU.uSlitOn.value = 1; floorU.uSlitOpen.value = 0; },
    slitOpen(v) { floorU.uSlitOpen.value = v; },
    noSlit() { floorU.uSlitOn.value = 0; floorU.uSlitOpen.value = 0; },
    // is a field point inside the open wound (for accepting cut-2 points)?
    inWound(x, z) {
      if (!cut || cut.h <= 0) return false;
      const dx = x - cut.c[0], dz = z - cut.c[1], s = dx * cut.u[0] + dz * cut.u[1], t = dx * cut.n[0] + dz * cut.n[1];
      return Math.abs(t) < st.open * w(s) * 0.72;
    },
    // floor point under a field (x, z) inside the wound (test hook / cut-2 limits)
    floorAt(x, z) {
      const dx = x - cut.c[0], dz = z - cut.c[1], s = dx * cut.u[0] + dz * cut.u[1], ws = w(s);
      const [ex, ez] = edgeXZ(s, 1, st.open * ws);
      return [x, skinH(ex, ez) - st.D * Math.pow(ws, 0.35), z];
    },
  };
}

// thin dark-red incision line drawn while the blade moves (field points with y)
export function createMark() {
  const MAX = 600;
  const pos = new Float32Array(MAX * 2 * 3), idx = [];
  for (let i = 0; i < MAX - 1; i++) { const a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const nrm = new Float32Array(MAX * 2 * 3); for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;   // facing up (without normals the lighting is NaN)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setIndex(idx); g.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0x5a0708, roughness: 0.25, clearcoat: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  mesh.frustumCulled = false;
  const pts = [];
  return {
    mesh,
    clear() { pts.length = 0; g.setDrawRange(0, 0); },
    add(p, width = 0.0006) {
      if (pts.length >= MAX) return;
      const last = pts[pts.length - 1];
      if (last && Math.hypot(p[0] - last[0], p[2] - last[2]) < 0.0007) return;
      pts.push(p);
      const n = pts.length;
      for (let i = Math.max(0, n - 2); i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        let dx = b[0] - a[0], dz = b[2] - a[2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const q = pts[i], o = i * 6;
        pos[o] = q[0] - dz * width; pos[o + 1] = q[1] + 0.0002; pos[o + 2] = q[2] + dx * width;
        pos[o + 3] = q[0] + dz * width; pos[o + 4] = q[1] + 0.0002; pos[o + 5] = q[2] - dx * width;
      }
      g.attributes.position.needsUpdate = true; g.setDrawRange(0, Math.max(0, (n - 1) * 6)); g.computeBoundingSphere();
    },
  };
}

// dashed guide line on the skin (the recommended incision, shown after scoring)
export function createGuide() {
  const grp = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0x6fe39a, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false });
  const dot = new THREE.Mesh(new THREE.RingGeometry(0.0022, 0.0032, 32), mat);
  dot.rotation.x = -Math.PI / 2;
  return {
    group: grp,
    show(center, dir, len, withDot = true) {
      grp.clear();
      const n = 16;
      for (let i = 0; i < n; i += 2) {
        const s0 = -len / 2 + len * i / n, s1 = -len / 2 + len * (i + 1) / n;
        const pts = [];
        for (const s of [s0, s1]) { const x = center[0] + dir[0] * s, z = center[1] + dir[1] * s; pts.push(new THREE.Vector3(x, skinH(x, z) + 0.0012, z)); }
        const seg = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(pts[0], pts[1]), 1, 0.0005, 6), mat);
        grp.add(seg);
      }
      if (withDot) { const d = dot.clone(); d.position.set(center[0], skinH(center[0], center[1]) + 0.0012, center[1]); grp.add(d); }
      grp.visible = true;
    },
    hide() { grp.visible = false; },
  };
}

// live blood: small glossy droplets that bead up behind the blade and along the wound edges, then slowly run.
// add(p, delay) places one (field frame); edges(tissue) seeds the opened wound's edges; update(dt) animates.
export function createBlood() {
  const MAX = 160, geo = new THREE.SphereGeometry(1, 14, 10);
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x4a0204, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, sheen: 0.2, sheenColor: new THREE.Color(0.6, 0.05, 0.05) });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = false;
  const D = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const api = {
    mesh,
    clear() { D.length = 0; mesh.count = 0; },
    add(p, delay = 0, r = 0.0004 + rnd() * 0.0005, run = null) {
      if (D.length >= MAX) return;
      D.push({ p: [p[0], p[1], p[2]], r, t: -delay, run });       // run: [dx, dy, dz] metres per second while it trickles
    },
    // beads on both skin edges of the opened incision; a few run down the walls
    edges(t, n = 26) {
      const c = t.cut; if (!c || c.h <= 0) return;
      for (let i = 0; i < n; i++) {
        const s = (rnd() * 2 - 1) * c.h * 0.85, sg = rnd() > 0.5 ? 1 : -1;
        const w = Math.pow(1 - (s / c.h) ** 2, 0.6), lat = t.open * w * (0.92 + rnd() * 0.06);
        const x = c.c[0] + c.u[0] * s + c.n[0] * lat * sg, z = c.c[1] + c.u[1] * s + c.n[1] * lat * sg;
        const run = rnd() > 0.7 ? [-c.n[0] * sg * 0.0006, -0.0016, -c.n[1] * sg * 0.0006] : null;
        api.add([x, skinH(x, z) - 0.0006, z], rnd() * 1.2, 0.00035 + rnd() * 0.0004, run);
      }
    },
    update(dt) {
      let k = 0;
      for (const d of D) {
        d.t += dt;
        if (d.t <= 0.03) continue;                         // never a zero-size instance: its normal matrix is NaN, and bloom smears NaN
        const grow = Math.min(1, d.t / 0.9), e = Math.max(0.05, 1 - (1 - grow) ** 3);
        if (d.run && d.t < 4) { d.p[0] += d.run[0] * dt; d.p[1] += d.run[1] * dt; d.p[2] += d.run[2] * dt; }
        v.set(d.p[0], d.p[1], d.p[2]); sc.set(d.r * e, d.r * e * 0.55, d.r * e * (d.run ? 1.6 : 1));
        m4.compose(v, q, sc); mesh.setMatrixAt(k++, m4);
      }
      mesh.count = k; mesh.instanceMatrix.needsUpdate = true;
    },
  };
  return api;
}
