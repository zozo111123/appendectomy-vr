// room.js - the operating room around the field: floor, walls, the table, surgical drapes moulded over the body
// with the prepped window left open, the anaesthesia screen, a surgical light, a Mayo tray and a vital-signs monitor.
// World units are metres; the patient group is placed by sim.js. update(t) animates the monitor.
import * as THREE from 'three';
import { WIN } from './anatomy.js';
import { GRID } from './cloth.js';
import { steel, makeScalpel, makeClamp, makeRetractor } from './instruments.js';
import { TX } from './textures.js';

/** surgical-blue non-woven fabric (the photo) for a w x h metre surface with ordinary uvs */
function fabric(w, h) {
  const map = TX.drape.clone(); map.repeat.set(w / 0.06, h / 0.06); map.needsUpdate = true;
  return new THREE.MeshPhysicalMaterial({ map, color: new THREE.Color(0.42, 0.5, 0.58), roughness: 0.95, sheen: 0.35, sheenRoughness: 0.9, sheenColor: new THREE.Color(0.35, 0.55, 0.7), side: THREE.DoubleSide });
}

/** the drapes: the baked cloth simulation (scene/cloth.js -> tex/drape.bin), field frame, window cut out in the
 * shader from the sheet's own (rest) coordinates. Returns a Mesh to add to the patient group. */
export function makeDrapes(pos) {
  const { x0, x1, z0, z1, nx, nz } = GRID, W = nx + 1;
  if (pos.length !== W * (nz + 1) * 3) throw new Error('tex/drape.bin does not match cloth.js GRID: re-run tools/bake_drape.py');
  const uv = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    uv.push(x0 + (x1 - x0) * i / nx, z0 + (z1 - z0) * j / nz);
    if (i < nx && j < nz) { const k = j * W + i; idx.push(k, k + W, k + 1, k + 1, k + W, k + W + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshPhysicalMaterial({ color: 0x1f4a66, roughness: 0.95, sheen: 0.35, sheenRoughness: 0.9, sheenColor: new THREE.Color(0.35, 0.55, 0.7), side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec4 uWin; uniform sampler2D tDrape;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = vW;
        float dx = max(max(uWin.x - q.x, 0.), q.x - uWin.y), dz = max(max(uWin.z - q.y, 0.), q.y - uWin.w);
        if (dx == 0. && dz == 0.) discard;
        float d = length(vec2(dx, dz));
        diffuseColor.rgb = texture2D(tDrape, q / 0.06).rgb * vec3(0.42, 0.5, 0.58) * (d < 0.004 ? 0.8 : 1.0);   // the non-woven fabric photo, surgical blue`);
    sh.uniforms.uWin = { value: new THREE.Vector4(WIN.x0, WIN.x1, WIN.z0, WIN.z1) }; sh.uniforms.tDrape = { value: TX.drape };
    sh.vertexShader = 'attribute vec2 aW; varying vec2 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = aW;');
    sh.fragmentShader = 'varying vec2 vW;\n' + sh.fragmentShader;
  };
  const mesh = new THREE.Mesh(g, m); mesh.name = 'drapes'; mesh.receiveShadow = true; mesh.castShadow = true;
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  dm.onBeforeCompile = (sh) => {
    sh.uniforms.uWin = { value: new THREE.Vector4(WIN.x0, WIN.x1, WIN.z0, WIN.z1) };
    sh.vertexShader = 'attribute vec2 aW; varying vec2 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = aW;');
    sh.fragmentShader = 'varying vec2 vW; uniform vec4 uWin;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\n if (vW.x > uWin.x && vW.x < uWin.y && vW.y > uWin.z && vW.y < uWin.w) discard;');
  };
  mesh.customDepthMaterial = dm;
  return mesh;
}

function monitorCanvas() {
  const W = 640, H = 400, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const trace = new Float32Array(W).fill(0); let x = 0, phase = 0;
  const ecg = (p) => { p = p % 1; return p < 0.08 ? 0.08 * Math.sin(p / 0.08 * Math.PI) : p < 0.16 ? 0 : p < 0.18 ? -0.12 : p < 0.21 ? 1 : p < 0.24 ? -0.25 : p < 0.36 ? 0 : p < 0.5 ? 0.2 * Math.sin((p - 0.36) / 0.14 * Math.PI) : 0; };
  return {
    tex,
    step(dt, hr) {
      const px = Math.round(dt * 110);
      for (let i = 0; i < px; i++) { phase += hr / 60 / 110; trace[x] = ecg(phase); x = (x + 1) % W; }
      g.fillStyle = '#05090b'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#3df07a'; g.lineWidth = 3; g.beginPath();
      for (let i = 0; i < W - 150; i++) { const k = (x + i + 150) % W, y = 120 - trace[k] * 80; i ? g.lineTo(i + 10, y) : g.moveTo(10, y); }
      g.stroke();
      g.fillStyle = '#3df07a'; g.font = '700 64px Heebo, sans-serif'; g.textAlign = 'right'; g.fillText(String(Math.round(hr)), W - 20, 110);
      g.font = '400 22px Heebo, sans-serif'; g.fillText('HR', W - 20, 40);
      g.fillStyle = '#f2f2f2'; g.font = '700 50px Heebo, sans-serif'; g.fillText('124/78', W - 20, 230); g.font = '400 22px Heebo'; g.fillText('NIBP', W - 20, 175);
      g.fillStyle = '#4ad8f0'; g.font = '700 54px Heebo, sans-serif'; g.fillText('99', W - 20, 330); g.font = '400 22px Heebo'; g.fillText('SpO2 %', W - 20, 275);
      g.fillStyle = '#f0e04a'; g.textAlign = 'left'; g.font = '700 44px Heebo, sans-serif'; g.fillText('36', 30, 330); g.font = '400 22px Heebo'; g.fillText('EtCO2', 30, 275);
      g.fillStyle = '#f2a04a'; g.font = '700 44px Heebo, sans-serif'; g.fillText('37.9°', 200, 330); g.font = '400 22px Heebo'; g.fillText('TEMP', 200, 275);
      tex.needsUpdate = true;
      return trace[(x + W - 1) % W] > 0.9;                // true at the R wave (for the beep)
    },
  };
}

export function createRoom() {
  const group = new THREE.Group(); group.name = 'room';
  // the room itself is the 360 photo (sim.js); here only the things near the table, in true 3D
  // monitor on an arm, above the patient's head end, facing the surgeon
  const mon = monitorCanvas();
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.275), new THREE.MeshBasicMaterial({ map: mon.tex, toneMapped: false }));
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.31, 0.04), new THREE.MeshStandardMaterial({ color: 0x1d2224, roughness: 0.5 }));
  const mg = new THREE.Group(); mg.add(bezel, screen); screen.position.z = 0.021;
  mg.position.set(-0.95, 1.62, -0.95); mg.lookAt(0, 1.6, 0.1); group.add(mg);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 12), steel); pole.position.set(-0.95, 0.85, -1.0); group.add(pole);

  // the surgical light is in the photo; this marks where its beam comes from
  const head = new THREE.Object3D(); head.position.set(-0.25, 2.05, -0.35); group.add(head);

  // table base
  const tb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.35), new THREE.MeshStandardMaterial({ color: 0x9aa4a8, metalness: 0.6, roughness: 0.35 }));
  tb.position.set(0.15, 0.35, -0.5); group.add(tb);

  // Mayo tray over the legs with instruments
  const tray = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.012, 0.32), fabric(0.48, 0.32));
  tray.add(top);
  const sc = makeScalpel(); sc.position.set(-0.12, 0.012, -0.08); sc.rotation.set(-Math.PI / 2, 0, 0.1); tray.add(sc);
  const cl = makeClamp(); cl.position.set(-0.15, 0.01, 0.02); cl.rotation.set(0, 0.05, 0); tray.add(cl);
  const cl2 = makeClamp(); cl2.position.set(-0.15, 0.01, 0.07); cl2.rotation.set(0, -0.04, 0); tray.add(cl2);
  const rt = makeRetractor(); rt.position.set(-0.17, 0.008, 0.12); rt.rotation.set(Math.PI / 2, 0, 0); tray.add(rt);
  for (let i = 0; i < 4; i++) {
    const gauze = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.006, 0.08), new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 1 }));
    gauze.position.set(0.15, 0.009 + i * 0.006, -0.06); gauze.rotation.y = i * 0.1; tray.add(gauze);
  }
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.1, 10), steel); leg.position.set(0.18, -0.55, 0.14); tray.add(leg);
  tray.position.set(0.72, 1.12, -0.3); tray.rotation.y = 0.15;
  tray.traverse(o => { if (o.isMesh) o.castShadow = true; });
  group.add(tray);

  return {
    group, lampHead: head,
    update(dt, hr) { return mon.step(dt, hr); },
  };
}

/** anaesthesia screen (drape over a bar) at the head end; field frame */
export function makeEtherScreen() {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.9, 10), steel);
  bar.rotation.x = Math.PI / 2; bar.position.set(-0.42, 0.32, 0); g.add(bar);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.42, 40, 20), fabric(0.95, 0.42));
  const p = cloth.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.01 * Math.sin(p.getX(i) * 30) * (0.3 - p.getY(i)));
  cloth.geometry.computeVertexNormals();
  cloth.rotation.y = Math.PI / 2; cloth.position.set(-0.42, 0.11, 0); g.add(cloth);
  return g;
}
