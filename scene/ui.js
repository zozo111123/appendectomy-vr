// ui.js - the in-world interface, canvas-drawn so it stays crisp in a headset: one instruction/score panel and
// pill buttons that fill while you look at them (gaze dwell) or light up under the mouse / controller ray.
// Text direction follows the language (Hebrew RTL, English LTR). Adapted from the vr-sim engine's ui.js.
import * as THREE from 'three';

const FONT = '"Heebo", "Segoe UI", "Noto Sans Hebrew", sans-serif';
export async function loadFonts() {
  await Promise.all(['500 48px Heebo', '700 64px Heebo', '400 36px Heebo'].map(f => document.fonts.load(f, 'אבג abc')));
}
const HEB = /[֐-׿]/;                          // a Hebrew text is laid out right to left (mixed with Latin terms like ASIS)
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function wrap(g, text, maxW) {
  const out = [];
  for (const para of text.split('\n')) {
    const words = para.split(' '); let line = '';
    for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
    out.push(line);
  }
  return out;
}
function canvasMesh(W, H, widthM, order) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(widthM, widthM * H / W),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  mesh.renderOrder = order;
  return { mesh, g: c.getContext('2d'), tex };
}

/** the coach panel. set({rtl, stepNo 0..3, steps:[3 labels], title, body, diagram(g, box), score:{total, label, parts:[{label, value 0..100, text}]},
 * tip:{head, text}, rows:[{label, value, ok}] (summary), foot}. Height follows the content. */
export function makePanel(widthM = 0.64) {
  const W = 1600, H = 2000;
  const { mesh, g, tex } = canvasMesh(W, H, widthM, 20);
  const ACC = '#5fc7d2', GOOD = '#7fe0a0', WARN = '#f3b05e', BAD = '#ff7a6b';
  const tone = (v) => v >= 80 ? GOOD : v >= 50 ? WARN : BAD;
  mesh.userData.set = ({ rtl, stepNo = 0, steps = [], title = '', body = '', diagram = null, score = null, tip = null, rows = [], foot = '' }) => {
    g.clearRect(0, 0, W, H);
    const grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, 'rgba(14,24,30,0.93)'); grd.addColorStop(1, 'rgba(8,13,17,0.93)');
    g.fillStyle = grd; rrect(g, 0, 0, W, H, 40); g.fill();
    g.direction = rtl ? 'rtl' : 'ltr'; g.textBaseline = 'middle';
    const M = 70, X = rtl ? W - M : M, R = (v) => rtl ? W - v : v;     // R(): mirror an x measured from the reading start
    g.textAlign = rtl ? 'right' : 'left';
    let y = 64;
    // progress: three steps, the current one lit, the done ones ticked
    if (steps.length) {
      const cw = (W - 2 * M - 40) / steps.length;
      steps.forEach((t, i) => {
        const x0 = R(M + i * (cw + 20)), on = i + 1 === stepNo, done = i + 1 < stepNo;
        const bx = rtl ? x0 - cw : x0;
        g.fillStyle = on ? ACC : done ? 'rgba(95,199,210,0.28)' : 'rgba(255,255,255,0.07)'; rrect(g, bx, y - 30, cw, 60, 30); g.fill();
        g.fillStyle = on ? '#062026' : done ? '#cdeff3' : '#8ea3a8'; g.font = `${on ? 700 : 500} 30px ${FONT}`; g.textAlign = 'center';
        g.fillText(`${done ? '✓' : i + 1}  ${t}`, bx + cw / 2, y + 2);
      });
      g.textAlign = rtl ? 'right' : 'left'; y += 78;
    }
    g.fillStyle = '#ffffff'; g.font = `700 64px ${FONT}`;
    for (const l of wrap(g, title, W - 2 * M)) { g.fillText(l, X, y + 10); y += 76; }
    y += 6;
    // diagram beside the text (diagram on the far side from the reading start)
    const DW = 600, DH = 450, hasD = !!diagram;
    const textW = hasD ? W - 2 * M - DW - 40 : W - 2 * M;
    const yTop = y;
    const ringOnly = score && !score.parts.length;            // summary: the sentence stands beside the ring
    if (body && !ringOnly) { g.font = `400 40px ${FONT}`; g.fillStyle = '#dbe6e9'; for (const l of wrap(g, body, textW)) { g.fillText(l, X, y + 22); y += 54; } }
    if (ringOnly && body) { g.font = `400 40px ${FONT}`; g.fillStyle = '#dbe6e9'; let by = y + 70; for (const l of wrap(g, body, textW - 260)) { g.fillText(l, R(M + 240), by); by += 54; } }
    if (score) {
      y += 30;
      // the ring: total score
      const cx = R(M + 95), cy = y + 95;
      g.lineWidth = 22; g.strokeStyle = 'rgba(255,255,255,0.1)'; g.beginPath(); g.arc(cx, cy, 80, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = tone(score.total); g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy, 80, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * score.total / 100); g.stroke(); g.lineCap = 'butt';
      g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = `700 64px ${FONT}`; g.fillText(String(score.total), cx, cy - 6);
      g.font = `400 26px ${FONT}`; g.fillStyle = '#9fb3b8'; g.fillText(score.label, cx, cy + 44);
      g.textAlign = rtl ? 'right' : 'left';
      // the parts: a bar each, with the measurement and one line of why
      const bx = M + 230, bw = textW - 230 + (hasD ? 0 : 0);
      let py = y + 6;
      for (const p of score.parts) {
        g.font = `700 36px ${FONT}`; g.fillStyle = tone(p.value); g.fillText(p.label, R(bx), py + 16);
        const lw = g.measureText(p.label).width; g.font = `500 32px ${FONT}`; g.fillStyle = '#e8eef0';
        if (lw + g.measureText(p.value_text).width + 40 > bw) { py += 44; g.fillText(p.value_text, R(bx), py + 16); }
        else { g.textAlign = rtl ? 'left' : 'right'; g.fillText(p.value_text, R(bx + bw), py + 16); g.textAlign = rtl ? 'right' : 'left'; }
        g.fillStyle = 'rgba(255,255,255,0.1)'; rrect(g, rtl ? W - bx - bw : bx, py + 42, bw, 12, 6); g.fill();
        g.fillStyle = tone(p.value); rrect(g, rtl ? W - bx - bw * p.value / 100 : bx, py + 42, Math.max(12, bw * p.value / 100), 12, 6); g.fill();
        py += 70;
        if (p.text) { g.font = `400 30px ${FONT}`; g.fillStyle = '#b5c6ca'; for (const l of wrap(g, p.text, bw)) { g.fillText(l, R(bx), py); py += 38; } py += 14; }
      }
      y = Math.max(y + 200, py);
    }
    if (hasD) { const dx = rtl ? M : W - M - DW; diagram(g, { x: dx, y: yTop, w: DW, h: DH }); y = Math.max(y, yTop + DH); }
    if (rows.length) {
      y += 20;
      for (const r of rows) {
        g.fillStyle = 'rgba(255,255,255,0.05)'; rrect(g, M, y, W - 2 * M, 76, 20); g.fill();
        g.font = `700 38px ${FONT}`; g.fillStyle = r.ok === true ? GOOD : r.ok === false ? WARN : '#e8eef0'; g.fillText(r.label, R(M + 30), y + 39);
        g.textAlign = rtl ? 'left' : 'right'; g.font = `500 36px ${FONT}`; g.fillStyle = '#e8eef0'; g.fillText(r.value, R(W - M - 30), y + 39); g.textAlign = rtl ? 'right' : 'left';
        y += 92;
      }
    }
    if (tip) {
      y += 26;
      g.font = `400 34px ${FONT}`; const tl = wrap(g, tip.text, W - 2 * M - 70), th = 70 + tl.length * 44;
      g.fillStyle = 'rgba(95,199,210,0.12)'; rrect(g, M, y, W - 2 * M, th, 22); g.fill();
      g.fillStyle = ACC; g.fillRect(rtl ? W - M - 10 : M, y + 14, 10, th - 28);
      g.font = `700 32px ${FONT}`; g.fillStyle = ACC; g.fillText(tip.head, R(M + 40), y + 38);
      g.font = `400 34px ${FONT}`; g.fillStyle = '#e3eef0'; tl.forEach((l, i) => g.fillText(l, R(M + 40), y + 84 + i * 44));
      y += th;
    }
    if (foot) { y += 22; g.font = `400 28px ${FONT}`; g.fillStyle = '#8ea3a8'; for (const l of wrap(g, foot, W - 2 * M)) { g.fillText(l, X, y + 14); y += 38; } }
    // show only the used height: crop the texture and the plane from the bottom, keep the top edge in place
    const used = Math.min(H, y + 44), k = used / H;
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#000'; rrect(g, 0, 0, W, used, 40); g.fill(); g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(140,210,220,0.35)'; g.lineWidth = 3; rrect(g, 2, 2, W - 4, used - 4, 38); g.stroke();
    tex.repeat.set(1, k); tex.offset.set(0, 1 - k);
    mesh.scale.y = k; mesh.position.y = mesh.userData.top - widthM * H / W * k / 2;
    mesh.userData.bottom = mesh.userData.top - widthM * H / W * k;
    tex.needsUpdate = true;
  };
  mesh.userData.top = 0;
  return mesh;
}

/** a pill button; .userData.draw(dwell 0..1, hover 0..1) */
export function makeButton(widthM = 0.2, W = 640) {
  const H = 160;
  const { mesh, g, tex } = canvasMesh(W, H, widthM, 21);
  const draw = (p = 0, hover = 0) => {
    const { label, primary } = mesh.userData;
    g.clearRect(0, 0, W, H);
    rrect(g, 12, 16, W - 24, H - 32, 64);
    g.fillStyle = primary ? `rgba(${40 + 40 * hover},${120 + 50 * hover},${130 + 50 * hover},0.92)` : `rgba(${30 + 40 * hover},${40 + 40 * hover},${46 + 40 * hover},0.88)`; g.fill();
    g.lineWidth = 4 + 3 * hover; g.strokeStyle = `rgba(200,240,245,${0.5 + 0.5 * hover})`; g.stroke();
    if (p > 0) { g.save(); rrect(g, 12, 16, W - 24, H - 32, 64); g.clip(); g.fillStyle = 'rgba(220,255,255,0.28)'; g.fillRect(12, 16, (W - 24) * p, H - 32); g.restore(); }
    g.fillStyle = '#f4fbfc'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = HEB.test(label) ? 'rtl' : 'ltr';
    let fs = 54; g.font = `500 ${fs}px ${FONT}`;
    while (fs > 30 && g.measureText(label).width > W - 80) { fs -= 2; g.font = `500 ${fs}px ${FONT}`; }
    g.fillText(label, W / 2, H / 2 + 2);
    tex.needsUpdate = true;
  };
  mesh.userData = { label: '', primary: false, draw, dwell: 0, hover: 0, action: null, shown: false };
  mesh.userData.setLabel = (label, primary = false) => { mesh.userData.label = label; mesh.userData.primary = primary; draw(0, 0); };
  return mesh;
}

/** a small floating label with a leader line down to a point (for the palpated landmarks) */
export function makeLabel(text) {
  const W = 520, H = 120;
  const { mesh, g, tex } = canvasMesh(W, H, 0.06, 15);
  mesh.userData.set = (t) => {
    g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(10,16,20,0.78)'; rrect(g, 6, 10, W - 12, H - 20, 46); g.fill();
    g.fillStyle = '#eaf3f4'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = HEB.test(t) ? 'rtl' : 'ltr';
    let fs = 50; g.font = `500 ${fs}px ${FONT}`; while (fs > 26 && g.measureText(t).width > W - 50) { fs -= 2; g.font = `500 ${fs}px ${FONT}`; }
    g.fillText(t, W / 2, H / 2 + 2); tex.needsUpdate = true;
  };
  mesh.userData.set(text);
  return mesh;
}
