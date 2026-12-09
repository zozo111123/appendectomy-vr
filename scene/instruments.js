// instruments.js - stainless instruments built from geometry: scalpel (#3 handle, #10 blade), Langenbeck retractor,
// artery forceps (clamp) and Babcock forceps. Real sizes in metres. Each returns a Group whose origin is the
// working point (blade belly, retractor lip, jaw centre).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
// a box with rounded edges: radius = 45 % of the thinnest side
const RB = (x, y, z) => new RoundedBoxGeometry(x, y, z, 3, Math.min(x, y, z) * 0.45);

export const steel = new THREE.MeshPhysicalMaterial({ color: 0xc9ced2, metalness: 1, roughness: 0.16, envMapIntensity: 3.2 });
const satin = new THREE.MeshPhysicalMaterial({ color: 0xb4babe, metalness: 1, roughness: 0.38, envMapIntensity: 3.0 });
const blade = new THREE.MeshPhysicalMaterial({ color: 0xe8ebee, metalness: 1, roughness: 0.12 });

function cast(o) { o.traverse(m => { if (m.isMesh) { m.castShadow = true; } }); return o; }

/** scalpel: origin at the cutting belly of the blade; blade edge along -Y, handle rising along +X then up */
export function makeScalpel() {
  const g = new THREE.Group();
  const s = new THREE.Shape();                      // #10 blade outline in its plane (x along the blade, y up)
  s.moveTo(0.0, 0.0);
  s.quadraticCurveTo(0.012, -0.0045, 0.03, -0.0015);
  s.lineTo(0.04, 0.0);
  s.lineTo(0.04, 0.0055);
  s.quadraticCurveTo(0.018, 0.0062, 0.0, 0.0);
  const bg = new THREE.ExtrudeGeometry(s, { depth: 0.0004, bevelEnabled: false });
  bg.translate(-0.006, 0.0022, -0.0002);
  const bl = new THREE.Mesh(bg, blade);
  const handle = new THREE.Mesh(RB(0.125, 0.0085, 0.0022), satin);
  handle.position.set(0.034 + 0.0625, 0.0035, 0);
  const grip = new THREE.Mesh(RB(0.03, 0.0088, 0.0024), new THREE.MeshPhysicalMaterial({ color: 0x9aa1a6, metalness: 1, roughness: 0.6 }));
  grip.position.set(0.06, 0.0035, 0);
  const inner = new THREE.Group(); inner.add(bl, handle, grip);
  inner.rotation.z = THREE.MathUtils.degToRad(55);   // handle raised, like a scalpel held in the hand
  g.add(inner);
  return cast(g);
}

/** Langenbeck retractor: origin at the lip that hooks under the wound edge; the handle goes out along +X and up */
export function makeRetractor() {
  const g = new THREE.Group();
  const lip = new THREE.Mesh(RB(0.007, 0.0012, 0.014), steel); lip.position.set(0.0035, 0, 0);
  const bladeV = new THREE.Mesh(RB(0.0012, 0.026, 0.014), steel); bladeV.position.set(0, 0.013, 0);
  const shank = new THREE.Mesh(RB(0.03, 0.0016, 0.006), steel); shank.position.set(0.015, 0.026, 0);
  // (the assistant's hands are off the field: only the working end of the retractor is drawn)
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0036, 0.04, 16), satin);
  handle.position.set(0.03 + 0.014, 0.026 + 0.012, 0); handle.rotation.z = THREE.MathUtils.degToRad(42 - 90);
  g.add(lip, bladeV, shank, handle);
  return cast(g);
}

function ringHandles(len, open = 0.004) {
  const g = new THREE.Group();
  for (const sgn of [-1, 1]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0016, len, 10), steel);
    shaft.rotation.z = Math.PI / 2; shaft.position.set(len / 2, 0, sgn * open * 0.5);
    shaft.rotation.y = -sgn * Math.atan2(open, len) * 1.5;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0016, 10, 28), steel);
    ring.position.set(len + 0.009, 0, sgn * (open + 0.007)); ring.rotation.x = Math.PI / 2;
    g.add(shaft, ring);
  }
  const box = new THREE.Mesh(RB(0.006, 0.004, 0.006), steel); box.position.set(0.0, 0, 0);
  const rat = new THREE.Mesh(RB(0.012, 0.002, 0.003), satin); rat.position.set(len - 0.004, 0, 0);
  g.add(box, rat);
  return g;
}

/** straight artery forceps: origin at the middle of the closed jaws; jaws and handles along +X (one axis) */
export function makeClamp() {
  const g = new THREE.Group();
  const jaw = new THREE.Mesh(RB(0.024, 0.0022, 0.0035), steel);
  const serr = new THREE.Mesh(RB(0.024, 0.0026, 0.0012), satin);
  const h = ringHandles(0.085); h.position.x = 0.015;
  g.add(jaw, serr, h);
  return cast(g);
}

/** Babcock forceps: origin at the fenestrated, rounded jaws; handles along +Y */
export function makeBabcock(rad = 0.0045) {
  const g = new THREE.Group();
  for (const sgn of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.0009, 8, 20, Math.PI), steel);
    loop.position.set(0, 0, sgn * 0.0012); loop.rotation.z = Math.PI;
    g.add(loop);
  }
  const h = ringHandles(0.075, 0.0025); h.rotation.z = Math.PI / 2; h.position.y = 0.0; g.add(h);
  return cast(g);
}
