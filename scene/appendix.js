// appendix.js - the delivered caecum and the inflamed appendix held up by a Babcock, the base crushed and tied
// (violet tie) and an artery clamp above it. divide(a) splits the appendix at axial position a (metres from the
// base): the stump keeps the tie, the distal part leaves in the clamp. Field coordinates (anatomy.js).
import * as THREE from 'three';
import { skinH } from './anatomy.js';
import { TIE_A, CLAMP_A0, CLAMP_A1 } from './score.js';
import { makeClamp, makeBabcock } from './instruments.js';
import { TX } from './textures.js';

const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p *= 2.03; a *= .5; } return s; }
`;
function organMat(frag, extra = {}, uniforms = {}) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.18, sheen: 0.3, sheenColor: new THREE.Color(1, 0.8, 0.75), ...extra });
  m.customProgramCacheKey = () => 'organ:' + frag;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = 'attribute vec3 aT; varying vec3 vT; varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = aT; vWp = position;');
    const ud = Object.entries(uniforms).map(([k, v]) => `uniform ${v.value.isTexture ? 'sampler2D' : 'vec4'} ${k};`).join('\n');
    sh.fragmentShader = 'varying vec3 vT; varying vec3 vWp;\n' + ud + '\n' + NOISE + `vec3 tx(sampler2D s, vec2 uv){ return pow(texture2D(s, uv).rgb, vec3(0.4545)); }   // photo, back to sRGB-like values` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 col; float rgh = roughness; float a = vT.x, th = vT.y, cap = vT.z;\n${frag}\ndiffuseColor.rgb = pow(col, vec3(2.2));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rgh;');
  };
  return m;
}

// a tube along curve(a) (a in metres of arc length) with radius r(a); aT = (a, theta, cap)
function tube(curve, L, r, a0, a1, capStart, capEnd, segA = 90, segT = 36) {
  const frames = [], N = segA;
  let prevT = null, nrm = null;
  for (let i = 0; i <= N; i++) {
    const a = a0 + (a1 - a0) * i / N, u = THREE.MathUtils.clamp(a / L, 0, 1);
    const p = curve.getPointAt(u), t = curve.getTangentAt(u).normalize();
    if (a < 0) p.addScaledVector(t, a);                 // continue straight into the caecum
    if (!nrm) { nrm = new THREE.Vector3(0, 0, 1).cross(t).normalize(); if (nrm.lengthSq() < 0.1) nrm = new THREE.Vector3(1, 0, 0); }
    else { const q = new THREE.Quaternion().setFromUnitVectors(prevT, t); nrm.applyQuaternion(q).normalize(); }
    prevT = t.clone();
    frames.push({ a, p, t, n: nrm.clone(), b: new THREE.Vector3().crossVectors(t, nrm).normalize() });
  }
  const pos = [], at = [], idx = [];
  for (const f of frames) for (let j = 0; j <= segT; j++) {
    const th = j / segT * Math.PI * 2, rr = r(f.a);
    const d = f.n.clone().multiplyScalar(Math.cos(th)).addScaledVector(f.b, Math.sin(th));
    pos.push(f.p.x + d.x * rr, f.p.y + d.y * rr, f.p.z + d.z * rr); at.push(f.a, th, 0);
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < segT; j++) {
    const k = i * (segT + 1) + j, k2 = k + segT + 1;
    idx.push(k, k + 1, k2, k + 1, k2 + 1, k2);           // outward-facing
  }
  const capAt = (f, flip) => {                           // a cut face: serosa rim, muscle, mucosa, lumen
    const base = pos.length / 3; const R = 6;
    for (let ring = 0; ring <= R; ring++) for (let j = 0; j <= segT; j++) {
      const th = j / segT * Math.PI * 2, rr = r(f.a) * ring / R;
      const d = f.n.clone().multiplyScalar(Math.cos(th)).addScaledVector(f.b, Math.sin(th));
      pos.push(f.p.x + d.x * rr, f.p.y + d.y * rr, f.p.z + d.z * rr); at.push(f.a, th, 1 + ring / R);
    }
    for (let ring = 0; ring < R; ring++) for (let j = 0; j < segT; j++) {
      const k = base + ring * (segT + 1) + j, k2 = k + segT + 1;
      if (flip) idx.push(k, k2, k + 1, k + 1, k2, k2 + 1); else idx.push(k, k + 1, k2, k + 1, k2 + 1, k2);
    }
  };
  if (capStart) capAt(frames[0], false);
  if (capEnd) capAt(frames[N], true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export function createAppendix(cut) {
  const group = new THREE.Group(); group.name = 'appendix';
  const c = cut.c, u = cut.u;
  const yTop = skinH(c[0], c[1]);
  // caecum: along the wound, its top bulging just above the skin in the opening
  const R = 0.024, yC = yTop - R + 0.004;
  const cPts = [-0.075, -0.04, 0, 0.04, 0.075].map(s => new THREE.Vector3(c[0] + u[0] * s, yC - 0.9 * (s * s) * 2.2, c[1] + u[1] * s));
  const cCurve = new THREE.CatmullRomCurve3(cPts), cL = cCurve.getLength();
  const uWound = { value: new THREE.Vector4(c[0], c[1], cut.h, 0.016) }, uDir = { value: new THREE.Vector4(u[0], u[1], 0, 0) };
  const caecum = new THREE.Mesh(tube(cCurve, cL, (a) => R * (1 + 0.07 * Math.sin(a * Math.PI * 2 / 0.021)) * Math.min(1, 0.4 + a / 0.02, 0.4 + (cL - a) / 0.02), 0, cL, false, false, 80, 48),
    organMat(/* glsl */`
      { vec2 d = vWp.xz - uWound.xy; float s = dot(d, uDir.xy), t = dot(d, vec2(-uDir.y, uDir.x));
        float hw = uWound.w * pow(max(0., 1. - pow(s / uWound.z, 2.)), 0.6); if (abs(t) > hw) discard; }
      col = tx(tCae, vec2(a / 0.045, th * 0.55));
      float tb = abs(atan(sin(th - 1.5708), cos(th - 1.5708)));
      col = mix(vec3(0.92, 0.78, 0.72), col, smoothstep(0.09, 0.16, tb));
`, {}, { uWound: uWound, uDir: uDir, tCae: { value: TX.caecum } }));
  caecum.name = 'caecum'; caecum.receiveShadow = true; caecum.castShadow = true;
  group.add(caecum);

  // appendix: rises from the caecum where the taeniae meet, towards the viewer's right, held up by the Babcock
  const B = new THREE.Vector3(c[0] + u[0] * 0.012, yC + R * 0.92, c[1] + u[1] * 0.012);
  const d0 = new THREE.Vector3(0.55, 0.5, 0.67).normalize();   // up and towards the surgeon (clear of the side panel)
  const P = [B, B.clone().addScaledVector(d0, 0.018), B.clone().addScaledVector(d0, 0.036),
    B.clone().addScaledVector(d0, 0.054).add(new THREE.Vector3(0.002, 0.004, 0.006)),
    B.clone().addScaledVector(d0, 0.066).add(new THREE.Vector3(0.0, 0.006, 0.02))];
  const curve = new THREE.CatmullRomCurve3(P, false, 'centripetal'), L = curve.getLength();
  const mid = (CLAMP_A0 + CLAMP_A1) / 2;
  const r = (a) => {
    let rr = 0.0042 + 0.0026 * THREE.MathUtils.smoothstep(a, 0.01, L) + 0.0022 * Math.exp(-Math.max(0, a) / 0.003);
    rr *= 1 - 0.38 * Math.exp(-(((a - TIE_A) / 0.0011) ** 2));                          // crushed under the tie
    rr *= 1 - 0.42 * Math.exp(-(((a - mid) / 0.0018) ** 4));                            // flattened in the clamp
    const rt = 0.0065; if (a > L - rt) rr *= Math.sqrt(Math.max(0, 1 - ((a - (L - rt)) / rt) ** 2));
    return rr;
  };
  const appMat = organMat(/* glsl */`
    if (cap > 0.5) {
      float rf = cap - 1.;
      col = rf < 0.32 ? vec3(0.28, 0.13, 0.06) : rf < 0.7 ? vec3(0.8, 0.36, 0.36) : rf < 0.9 ? vec3(0.9, 0.78, 0.72) : vec3(0.62, 0.2, 0.18);
      rgh = 0.35;
    } else {
      float inf = smoothstep(0.0, 0.07, a);
      col = tx(tApp, vec2(a / 0.03, th * 0.25));                              // the inflamed serosa photo
      col = mix(col * vec3(1.15, 1.0, 1.0), col * 0.82, pow(inf, 0.8));          // dusky towards the tip
      float l = dot(col, vec3(0.33)); rgh = mix(0.42, 0.2, smoothstep(0.35, 0.7, l));
      col = mix(col, vec3(0.86, 0.72, 0.68), 0.5 * exp(-pow((a - ${TIE_A.toFixed(4)}) / 0.0016, 2.)));
    }`, {}, { tApp: { value: TX.appendix } });
  const proximal = new THREE.Mesh(new THREE.BufferGeometry(), appMat); proximal.name = 'appendix-stump'; proximal.castShadow = true;
  const distalGrp = new THREE.Group();
  const distal = new THREE.Mesh(new THREE.BufferGeometry(), appMat); distal.name = 'appendix'; distal.castShadow = true;
  distalGrp.add(distal);
  group.add(proximal, distalGrp);

  // frame helper at axial position a
  const frameAt = (a) => { const s = THREE.MathUtils.clamp(a / L, 0, 1); return { p: curve.getPointAt(s), t: curve.getTangentAt(s).normalize() }; };
  // tie: violet braided suture around the crushed base, with two cut ears
  const tie = new THREE.Group();
  { const { p, t } = frameAt(TIE_A); const rr = r(TIE_A);
    const vic = new THREE.MeshPhysicalMaterial({ color: 0x5b2a86, roughness: 0.55, sheen: 0.4 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr + 0.0002, 0.00042, 8, 40), vic);
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), t); ring.position.copy(p); tie.add(ring);
    const side = new THREE.Vector3(0, 0, 1).cross(t).normalize();
    for (const k of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.0003, 0.0003, 0.006, 6), vic);
      ear.position.copy(p).addScaledVector(side, rr + 0.0025).addScaledVector(t, k * 0.0012);
      ear.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), side.clone().addScaledVector(t, k * 0.5).normalize());
      tie.add(ear);
    }
  }
  group.add(tie);
  // clamp across the appendix, handles to the viewer's right
  const clamp = makeClamp();
  { const { p, t } = frameAt(mid);
    let X = new THREE.Vector3().crossVectors(t, new THREE.Vector3(0, 0.55, 0.85)).normalize(); if (X.z < 0) X.negate();
    const Z = t.clone(), Y = new THREE.Vector3().crossVectors(Z, X).normalize();
    clamp.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); clamp.position.copy(p); }
  distalGrp.add(clamp);
  const bab = makeBabcock(r(L - 0.016) + 0.0006);
  { const a = L - 0.016, { p, t } = frameAt(a);
    const V = new THREE.Vector3(0.6, 0.8, 0.5); const Y = V.addScaledVector(t, -V.dot(t)).normalize();
    const Z = t.clone(), X = new THREE.Vector3().crossVectors(Y, Z).normalize();
    bab.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); bab.position.copy(p); }
  distalGrp.add(bab);

  let cutA = null, fly = 0;
  function build() {
    proximal.geometry.dispose(); distal.geometry.dispose();
    if (cutA == null) { proximal.geometry = new THREE.BufferGeometry(); distal.geometry = tube(curve, L, r, -0.006, L, false, false, 140, 40); }
    else {
      proximal.geometry = tube(curve, L, r, -0.006, cutA, false, true, Math.max(8, Math.round(cutA / L * 140)), 40);
      distal.geometry = tube(curve, L, r, cutA + 0.0004, L, true, false, 120, 40);
    }
  }
  build();
  const home = distalGrp.position.clone();
  return {
    group, L, r, mid,
    frameAt,
    // straight proximal axis used for the cut test (the first 3 cm are straight)
    axis() { return { p0: frameAt(0).p.clone(), p1: frameAt(0.03).p.clone() }; },
    divide(a) { cutA = a; build(); fly = 0.0001; },
    get divided() { return cutA != null; },
    update(dt) {
      if (fly > 0 && fly < 1) {
        fly = Math.min(1, fly + dt / 1.6);
        const e = fly * fly * (3 - 2 * fly);
        distalGrp.position.copy(home).add(new THREE.Vector3(0.05 * e, 0.09 * e, -0.03 * e));
        distalGrp.rotation.z = -0.4 * e;
        if (fly >= 1) distalGrp.visible = false;
      }
    },
  };
}
