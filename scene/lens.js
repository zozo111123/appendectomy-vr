// lens.js - the anatomy lens: a round window through the skin that follows the pointer and shows what lies under
// it: the subcutaneous fat in its rim, the external oblique aponeurosis with its fibres, and (projected, as on an
// anatomy plate) the caecum and the appendix with its base under McBurney's point. A teaching view, not surgery.
// The skin shader cuts the hole (tissue.lens(x, z, r)); this file builds the layer beneath and the rim.
import * as THREE from 'three';
import { skinH, MCB, ASIS, DIR_EO } from './anatomy.js';
import { TEX } from './tissue.js';
import { TX } from './textures.js';

const DEPTH = 0.014;                                      // skin + fat over the aponeurosis

function plate(names) {
  const N = 2048, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d');
  const P = (x, z) => [(x - TEX.x0) / TEX.size * N, (z - TEX.z0) / TEX.size * N], S = N / TEX.size;
  // the aponeurosis photo, turned so its fibres run infero-medially
  g.save(); g.translate(N / 2, N / 2); g.rotate(Math.atan2(DIR_EO[1], DIR_EO[0]) - Math.PI / 4);
  const T = 0.07 * S;
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) g.drawImage(TX.fascia.image, i * T, j * T, T + 1, T + 1);
  g.restore();
  // the caecum and the appendix beneath it, as a translucent projection
  const base = P(MCB[0], MCB[1]);
  g.save(); g.globalAlpha = 0.55;
  const cc = P(MCB[0] + 0.012, MCB[1] + 0.012), grd = g.createRadialGradient(cc[0], cc[1], 10, cc[0], cc[1], 0.035 * S);
  grd.addColorStop(0, 'rgba(226,140,130,1)'); grd.addColorStop(1, 'rgba(226,140,130,0)');
  g.fillStyle = grd; g.beginPath(); g.ellipse(cc[0], cc[1], 0.034 * S, 0.028 * S, 0.5, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(170,40,40,1)'; g.lineCap = 'round'; g.lineWidth = 0.009 * S;
  const tip = P(MCB[0] + 0.05, MCB[1] - 0.025), mid = P(MCB[0] + 0.03, MCB[1] + 0.004);
  g.beginPath(); g.moveTo(base[0], base[1]); g.quadraticCurveTo(mid[0], mid[1], tip[0], tip[1]); g.stroke();
  g.restore();
  // McBurney's point and the spino-umbilical line, as drawn on a plate
  const a = P(...ASIS), u = P(0, 0);
  g.setLineDash([24, 18]); g.strokeStyle = 'rgba(30,60,90,0.8)'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(u[0], u[1]); g.lineTo(a[0], a[1]); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#1d7a4a'; g.beginPath(); g.arc(base[0], base[1], 14, 0, Math.PI * 2); g.fill();
  g.font = '600 46px Heebo, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(15,35,50,0.9)';
  g.direction = names.rtl ? 'rtl' : 'ltr';
  g.fillText(names.mcb, base[0], base[1] - 34);
  g.fillText(names.caecum, cc[0] + 30, cc[1] + 0.03 * S);
  g.fillText(names.appendix, tip[0] + 40, tip[1] - 30);
  g.fillText(names.fascia, P(MCB[0] - 0.05, MCB[1] - 0.05)[0], P(MCB[0] - 0.05, MCB[1] - 0.05)[1]);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = TX.fascia.anisotropy;
  return t;
}

export function createLens(tissue) {
  const group = new THREE.Group(); group.name = 'lens'; group.visible = false;
  // the deep layer: a sheet DEPTH under the skin over the whole window (only seen through the hole)
  const geo = new THREE.PlaneGeometry(TEX.size, TEX.size, 120, 120); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + TEX.x0 + TEX.size / 2, z = p.getZ(i) + TEX.z0 + TEX.size / 2;
    p.setXYZ(i, x, skinH(x, z) - DEPTH, z); uv.setXY(i, (x - TEX.x0) / TEX.size, 1 - (z - TEX.z0) / TEX.size);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 0.5 });
  const deep = new THREE.Mesh(geo, mat); group.add(deep);
  // the rim: the cut wall of skin and fat around the hole, following the skin above
  const SEG = 64, rim = new THREE.CylinderGeometry(1, 1, 1, SEG, 1, true);
  const fat = TX.fat.clone(); fat.repeat.set(6, 1); fat.needsUpdate = true;
  const rimMesh = new THREE.Mesh(rim, new THREE.MeshPhysicalMaterial({ map: fat, roughness: 0.3, clearcoat: 0.6, side: THREE.BackSide }));
  group.add(rimMesh);
  let names = null, R = 0.032;
  return {
    group,
    setNames(n) { if (names && names.rtl === n.rtl && names.mcb === n.mcb) return; names = n; if (mat.map) mat.map.dispose(); mat.map = plate(n); mat.needsUpdate = true; },
    show(x, z, r = R) {
      R = r; group.visible = true; tissue.lens(x, z, r);
      const rp = rimMesh.geometry.attributes.position;
      for (let i = 0; i < rp.count; i++) {
        const top = i < SEG + 1, k = i % (SEG + 1), a = k / SEG * Math.PI * 2;   // row 0 = top ring
        const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r, y = skinH(px, pz);
        rp.setXYZ(i, px, top ? y - 0.0003 : y - DEPTH, pz);
      }
      rp.needsUpdate = true; rimMesh.geometry.computeVertexNormals(); rimMesh.geometry.computeBoundingSphere();
    },
    hide() { group.visible = false; tissue.lens(0, 0, 0); },
  };
}
