// sim.js - the open appendectomy simulator: three free cuts (skin over McBurney's point, the external oblique
// aponeurosis, division of the appendix), each scored on accuracy, with retries and a summary.
// Input: mouse/touch drag on desktop, controller ray + trigger (or hand pinch) in a headset, gaze dwell on buttons.
// Test hooks on window.__sim (see tools/e2e.py).
import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { GroundedSkybox } from 'three/addons/objects/GroundedSkybox.js';
import { MCB, ASIS, UMB, DIR_GRIDIRON, DIR_LANZ, DIR_EO, skinH, TABLE_TOP } from './scene/anatomy.js';
import { createTissue, createMark, createGuide, createBlood } from './scene/tissue.js';
import { createAppendix } from './scene/appendix.js';
import { createLens } from './scene/lens.js';
import { createRoom, makeDrapes, makeEtherScreen } from './scene/room.js';
import { makeScalpel, makeRetractor } from './scene/instruments.js';
import { scoreSkin, scoreFascia, scoreDivide, chord, MIN_STROKE } from './scene/score.js';
import { loadFonts, makePanel, makeButton, makeLabel } from './scene/ui.js';
import { T } from './scene/texts.js';
import { drawQuadrant, drawFibres, drawAppendix } from './scene/diagrams.js';
import { loadTextures, TX } from './scene/textures.js';
import { createPost, UI_LAYER } from './scene/post.js';

const params = new URLSearchParams(location.search);
let lang = params.get('lang') === 'en' ? 'en' : 'he';
const L = () => T[lang];

// ---------- renderer, scene, camera ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.max(1.5, Math.min(devicePixelRatio, 2)));   // never below 1.5: thin edges and text stay sharp
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.85;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
document.body.appendChild(renderer.domElement);
const vrButton = VRButton.createButton(renderer);
document.getElementById('vr-slot').appendChild(vrButton);
vrButton.style.position = 'static'; vrButton.style.transform = 'none';
if (!navigator.xr) vrButton.style.display = 'none';
else navigator.xr.isSessionSupported('immersive-vr').then(ok => { if (!ok) vrButton.style.display = 'none'; });

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a2224);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.02, 40);
scene.add(camera);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// ---------- room, patient, light ----------
await loadTextures(renderer);
// the operating room: a photographic 360 panorama on a sphere with a flat floor at y = 0 (eye height 1.65 m),
// and the same room as the reflection source for the steel and the wet tissue
const sky = new GroundedSkybox(TX.or_pano, 1.65, 9, 128);
sky.position.y = 1.65 - 0.01; scene.add(sky);
sky.rotation.y = 2.6;   // anaesthesia machine towards the head end, surgical lights ahead
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromEquirectangular(TX.or_env).texture;
scene.environmentIntensity = 0.22;   // the room fills softly; the surgical lamp carries the field
const room = createRoom(); scene.add(room.group);
const patient = new THREE.Group(); patient.name = 'patient';
const FIELD_Y = 1.0;
patient.position.set(-MCB[0], FIELD_Y, -0.40 - MCB[1]);
scene.add(patient);
const table = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 0.56), new THREE.MeshStandardMaterial({ color: 0x30383b, roughness: 0.6 }));
table.position.set(0.25, TABLE_TOP - 0.03, 0); table.receiveShadow = true; patient.add(table);
patient.add(makeDrapes(new Float32Array(await (await fetch('tex/drape.bin')).arrayBuffer())), makeEtherScreen());
const tissue = createTissue(); patient.add(tissue.group);
const mark = createMark(); patient.add(mark.mesh);
const blood = createBlood(); patient.add(blood.mesh);
const lens = createLens(tissue); patient.add(lens.group);
let lensOn = false;
const lensAllowed = () => ['intro', 'quiz1', 'quizfb1', 'eval1'].includes(state);   // never during a cut: it would give the answer away
const guide = createGuide(); patient.add(guide.group); guide.hide();
const scalpel = makeScalpel(); scalpel.visible = false; patient.add(scalpel);
const retractors = [makeRetractor(), makeRetractor()]; retractors.forEach(r => { r.visible = false; patient.add(r); });
let appendix = null;

scene.add(new THREE.HemisphereLight(0xdfe9ea, 0x3a3430, 0.12));
const spot = new THREE.SpotLight(0xfff3e4, 6.5, 0, 0.3, 0.7, 2);
spot.position.copy(room.lampHead.position);
spot.target.position.set(0, FIELD_Y, -0.42);
spot.castShadow = true; spot.shadow.mapSize.set(4096, 4096); spot.shadow.radius = 3; spot.shadow.bias = -0.0002; spot.shadow.normalBias = 0.003;
spot.shadow.camera.near = 0.5; spot.shadow.camera.far = 3;
scene.add(spot, spot.target);
const fill = new THREE.PointLight(0xe8f0f2, 1.0, 0, 2); fill.position.set(0.6, 2.6, 0.9); scene.add(fill);

// landmark labels (palpated and marked by the team)
const labels = {
  asis: makeLabel(''), umb: makeLabel(''), mcb: makeLabel(''),
};
const lmPos = { asis: ASIS, umb: UMB, mcb: MCB };
const leaderMat = new THREE.LineBasicMaterial({ color: 0xeaf3f4, transparent: true, opacity: 0.7, depthTest: false });
for (const [k, m] of Object.entries(labels)) {
  const [x, z] = lmPos[k], y = skinH(x, z);
  // labels stand beside their point (the McBurney label well clear of the incision), a leader line down to it
  m.position.set(x + (k === 'mcb' ? 0.045 : 0), y + 0.035, z + (k === 'umb' ? -0.02 : k === 'mcb' ? 0.04 : 0.015));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, y + 0.001, z), m.position.clone().add(new THREE.Vector3(0, -0.006, 0))]), leaderMat);
  line.renderOrder = 14; m.userData.line = line;
  patient.add(m, line);
}
let showMarks = true;
function refreshLabels() {
  labels.asis.userData.set(L().asis); labels.umb.userData.set(L().umb); labels.mcb.userData.set(L().mcb);
  for (const k of ['asis', 'umb']) { labels[k].visible = labels[k].userData.line.visible = showMarks && ['intro', 'cut1', 'eval1'].includes(state); }
  labels.mcb.visible = labels.mcb.userData.line.visible = state === 'eval1';
}

// ---------- in-world UI ----------
const hud = new THREE.Group(); scene.add(hud);
const HUD_WORLD = new THREE.Vector3(0, 1.47, -0.8);
const SHIFT = 0.16;            // desktop: the view's centre moves right by this fraction of the width (field left of the panel)
function placeHud(xr) {
  if (xr) { camera.clearViewOffset(); scene.add(hud); hud.position.copy(HUD_WORLD); hud.rotation.set(0, 0, 0); hud.lookAt(0, 1.62, 0.05); hud.scale.setScalar(1.35); return; }   // larger in the headset: readable at ~1 m
  camera.add(hud);
  const d = 0.62, halfH = d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), halfW = halfH * camera.aspect;
  const wide = camera.aspect > 1.2;
  if (wide) camera.setViewOffset(innerWidth, innerHeight, innerWidth * SHIFT, 0, innerWidth, innerHeight); else camera.clearViewOffset();
  // camera-attached: the projection offset moves it left with the scene, so add the shift back
  hud.position.set(Math.max(0, halfW - 0.3) + (wide ? 2 * halfW * SHIFT : 0), halfH - 0.03 - 0.03, -d); hud.rotation.set(0, 0, 0);
  hud.scale.setScalar(Math.min(1, (2 * halfW - 0.02) / 0.58));
}
const XRVIEW = params.has('xrview');
placeHud(XRVIEW);
addEventListener('resize', () => { if (!renderer.xr.isPresenting) placeHud(XRVIEW); });
const panel = makePanel(0.56); hud.add(panel);
const btn = { primary: makeButton(0.15), retry: makeButton(0.15), lang: makeButton(0.085), marks: makeButton(0.085), up: makeButton(0.085), down: makeButton(0.085) };
btn.primary.position.set(-0.085, -0.17, 0); btn.retry.position.set(0.085, -0.17, 0);
[btn.lang, btn.marks, btn.up, btn.down].forEach((b, i) => b.position.set(-0.138 + i * 0.092, -0.225, 0));
Object.values(btn).forEach(b => hud.add(b));
btn.demo = makeButton(0.15); btn.demo.userData.action = 'demo'; hud.add(btn.demo);
const ans = [0, 1, 2].map(i => { const b = makeButton(0.52, 1700); b.userData.action = 'ans' + i; b.visible = false; hud.add(b); return b; });
hud.traverse(o => o.layers.set(UI_LAYER));     // drawn after the post-processing, untouched
btn.lens = makeButton(0.085); btn.lens.userData.action = 'lens'; hud.add(btn.lens); btn.lens.layers.set(UI_LAYER);
btn.lang.userData.action = 'lang'; btn.marks.userData.action = 'marks'; btn.up.userData.action = 'up'; btn.down.userData.action = 'down';
const buttons = [...Object.values(btn), ...ans];

// fade (camera-attached, works in XR too)
const fader = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
fader.position.z = -0.1; fader.renderOrder = 100; camera.add(fader);

// ---------- sound (synthesised, no files) ----------
let actx = null;
function audio() { if (!actx) actx = new AudioContext(); if (actx.state === 'suspended') actx.resume(); return actx; }
function tone(freq, dur, gain) {
  if (!actx) return;
  const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = freq; o.type = 'sine';
  g.gain.setValueAtTime(gain, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
  o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + dur);
}
function hiss(dur, gain, freq = 3000) {
  if (!actx) return;
  const n = actx.sampleRate * dur, b = actx.createBuffer(1, n, actx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8; g.gain.value = gain;
  s.connect(f).connect(g).connect(actx.destination); s.start();
}

// ---------- tweens ----------
const tweens = [];
let run = 0;
function anim(dur, fn) { const r = run; return new Promise((res) => tweens.push({ t: 0, dur, fn, res, r })); }   // a stale run's tween is dropped, its await never resumes
const wait = (s) => anim(s, () => {});

// ---------- state ----------
let state = 'idle';
const results = [null, null, null].map(() => ({ first: null, last: null, attempts: 0, detail: null }));
let skinScore = null;
let panelSpec = null;
function setPanel(spec) { panelSpec = spec; drawPanel(); }
// one coach-panel layout for every step: progress, title, text or score, the step's figure, a clinical pearl
const DIAG = [null, drawQuadrant, drawFibres, drawAppendix];
function stepPanel(n, { body = '', s = null, vals = null, rows = null, fig = {}, tip = true } = {}) {
  return () => {
    const t = L(), c = [null, t.cut1, t.cut2, t.cut3][n];
    const out = { stepNo: n, steps: t.steps, title: c.title, body, diagram: (g, box) => DIAG[n](g, box, { names: t.dn, ...fig }) };
    if (s) out.score = { total: s.total, label: t.scoreLabel, parts: rows.map((r, i) => ({ label: r.label, value: Math.round(vals[i]), value_text: r.value, text: r.note })) };
    if (tip) out.tip = { head: t.tipHead, text: t.tips[n - 1] };
    return out;
  };
}
function drawPanel() {
  if (!panelSpec) return;
  ans.forEach((a, i) => { if (a.visible && quiz) a.userData.setLabel(L().quiz[quiz.n - 1].opts[i], false); });
  const s = typeof panelSpec === 'function' ? panelSpec() : panelSpec;
  if (s.title !== panel.userData.title) { panel.userData.title = s.title; panel.material.opacity = 0; panel.position.z = -0.02; }   // a new card slides in
  panel.userData.set({ rtl: L().rtl, ...s });
  let y = panel.userData.bottom - 0.035;                  // buttons hang under the panel's used height
  if (ans[0].visible) { ans.forEach((a, i) => { a.position.set(0, y - i * 0.06, 0); }); y -= 0.18; }
  btn.primary.position.y = btn.retry.position.y = btn.demo.position.y = y;
  const tools = [btn.lens, btn.lang, btn.marks, btn.up, btn.down].filter(b => b.visible);
  tools.forEach((x, i) => { x.position.set((L().rtl ? -1 : 1) * (i - (tools.length - 1) / 2) * 0.092, y - 0.055, 0); });
}
function setButtons(primary, retry, demo = false) {
  btn.primary.userData.action = primary; btn.retry.userData.action = retry;
  if (primary) btn.primary.userData.setLabel(L()[primary], true);
  if (retry) btn.retry.userData.setLabel(L()[retry], false);
  btn.demo.userData.setLabel(L().demo, false);
  btn.primary.visible = !!primary; btn.retry.visible = !!retry; btn.demo.visible = demo;
  // reading order: primary first (right in Hebrew, left in English)
  const row = [btn.primary, btn.retry, btn.demo].filter(b => b.visible), sgn = L().rtl ? -1 : 1, gap = 0.165;
  row.forEach((b, i) => { b.position.x = sgn * (i - (row.length - 1) / 2) * gap; });
  btn.lens.visible = lensAllowed(); if (!btn.lens.visible && lensOn) { lensOn = false; lens.hide(); }
  btn.lens.userData.setLabel(L().lens, lensOn); lens.setNames({ rtl: L().rtl, ...L().dn });
  btn.lang.userData.setLabel(L().lang); btn.marks.userData.setLabel(L().marks); btn.up.userData.setLabel(L().up); btn.down.userData.setLabel(L().down);
  drawPanel();                                            // places the buttons under the panel
}
function record(i, total, detail) {
  const r = results[i]; r.attempts++; if (r.first == null) r.first = total; r.last = total; r.detail = detail;
}

// ---------- a question before each cut ----------
let quiz = null;                                          // {n, then, chosen}
const quizResults = [null, null, null];
function goQuiz(n, then) {
  quiz = { n, then, chosen: null }; state = 'quiz' + n;
  ans.forEach(a => { a.visible = true; });
  setPanel(() => ({ stepNo: n, steps: L().steps, title: L().quizTitle, body: L().quiz[n - 1].q }));
  setButtons(null, null);
}
function answer(i) {
  const n = quiz.n, Q = L().quiz[n - 1], ok = i === Q.correct;
  quiz.chosen = i; if (quizResults[n - 1] == null) quizResults[n - 1] = ok;
  ans.forEach(a => { a.visible = false; });
  state = 'quizfb' + n;
  setPanel(() => { const q = L().quiz[n - 1]; return { stepNo: n, steps: L().steps, title: L().quizTitle,
    body: `${q.q}\n${q.opts[q.correct]}\n${i === q.correct ? L().right : L().wrongAns} ${q.why}` }; });
  setButtons('next', null);
  tone(ok ? 1320 : 520, 0.18, 0.05);
}

function goIntro() {
  state = 'intro';
  setPanel(() => ({ steps: L().steps, title: L().intro.title, body: L().intro.body, foot: L().intro.foot, diagram: (g, box) => drawQuadrant(g, box, { names: L().dn }) }));
  setButtons('begin', null); refreshLabels();
}

function resetField() {
  run++;
  tweens.length = 0;
  tissue.reset(); mark.clear(); blood.clear(); ghost.clear(); guide.hide(); retractors.forEach(r => r.visible = false);
  if (appendix) { patient.remove(appendix.group); appendix = null; }
  tissue.muscle.visible = tissue.floor.visible = tissue.walls.visible = false;
}

function goCut1() {
  resetField();
  view.el = VIEW_HOME.el; view.r = VIEW_HOME.r; view.target.copy(VIEW_HOME.target);
  state = 'cut1';
  setPanel(stepPanel(1, { body: L().cut1.body }));
  setButtons(null, null); refreshLabels();
}

async function finishCut1(pts) {
  const s = scoreSkin(pts);
  if (s.len < MIN_STROKE) { mark.clear(); setPanel(stepPanel(1, { body: L().tooShort })); return; }
  state = 'eval1'; skinScore = s; record(0, s.total, s); scalpel.visible = false;
  setButtons(null, null);
  tissue.incise(s.c, s.dir, s.len);
  mark.clear();
  blood.clear();
  await anim(1.4, e => { tissue.set(0.0055 * e, 0.003 + 0.0015 * e); tissue.bleed(Math.min(1, e * 1.4)); });
  blood.edges(tissue);
  guide.show(MCB, s.style === 'lanz' ? DIR_LANZ : DIR_GRIDIRON, 0.05);
  refreshLabels();
  setPanel(stepPanel(1, { s, vals: [s.parts.pos, s.parts.ang, s.parts.len], rows: L().r1(s), fig: { cut: s, ideal: s.style === 'lanz' ? DIR_LANZ : DIR_GRIDIRON }, tip: false }));
  setButtons('next', 'retry', true);
}

function placeRetractors() {
  const c = tissue.cut; if (!c || c.h <= 0) return;
  retractors.forEach((r, i) => {
    const sg = i ? 1 : -1, gape = tissue.open;
    const x = c.c[0] + c.n[0] * gape * sg, z = c.c[1] + c.n[1] * gape * sg;
    r.position.set(x, skinH(x, z) - Math.min(0.016, tissue.depth * 0.85), z);
    r.rotation.set(0, Math.atan2(-c.n[1] * sg, c.n[0] * sg), 0);
    r.visible = true;
  });
}

async function goCut2() {
  state = 'deepen'; guide.hide(); refreshLabels(); blood.clear();
  setButtons(null, null);
  setPanel(stepPanel(2, { body: L().deepen, tip: false }));
  hiss(2.0, 0.025, 1800);
  const o0 = tissue.open;
  viewTo(68, 0.21, woundWorld(-0.01), 2.2);
  await anim(2.2, e => { tissue.set(o0 + (0.0125 - o0) * e, 0.0045 + (0.018 - 0.0045) * e); placeRetractors(); });
  blood.edges(tissue, 18);
  goQuiz(2, enterCut2);
}
function enterCut2() {
  ghost.clear();
  state = 'cut2'; tissue.noSlit(); mark.clear();
  setPanel(stepPanel(2, { body: L().cut2.body, fig: { wound: tissue.cut } }));
  setButtons(null, null);
}
async function finishCut2(pts) {
  const c = tissue.cut; let maxLen = 0;
  for (const sg of [-1, 1]) { let t = 0; while (tissue.inWound(c.c[0] + DIR_EO[0] * t * sg, c.c[1] + DIR_EO[1] * t * sg)) t += 0.0005; maxLen += t; }
  const s = scoreFascia(pts, skinScore.len, maxLen);
  if (s.len < 0.008) { mark.clear(); setPanel(stepPanel(2, { body: L().tooShort, fig: { wound: tissue.cut } })); return; }
  state = 'eval2'; record(1, s.total, s); scalpel.visible = false;
  setButtons(null, null);
  tissue.slit(s.a, s.b); mark.clear();
  await anim(1.0, e => tissue.slitOpen(0.0045 * e));
  setPanel(stepPanel(2, { s, vals: [s.parts.ang, s.parts.len], rows: L().r2(s), fig: { cut: s, wound: tissue.cut }, tip: false }));
  setButtons('next', 'retry', true);
}

async function fade(to, dur) { const f0 = fader.material.opacity; await anim(dur, e => { fader.material.opacity = f0 + (to - f0) * e; }); }

async function goCut3() {
  state = 'deliver'; setButtons(null, null);
  setPanel(stepPanel(3, { body: L().deliver, tip: false }));
  await fade(1, 0.6);
  tissue.slitOpen(0.02); tissue.set(0.016, 0.018); placeRetractors();
  buildAppendix(); blood.clear();
  view.el = 55; view.r = 0.2; view.target.copy(woundWorld(0.014)).add(new THREE.Vector3(0.018, 0, 0));   // the appendix lies towards the feet
  await wait(0.4);
  await fade(0, 0.8);
  goQuiz(3, enterCut3);
}
function buildAppendix() { if (appendix) patient.remove(appendix.group); appendix = createAppendix(tissue.cut); patient.add(appendix.group); }
function enterCut3() {
  ghost.clear();
  state = 'cut3'; refreshLabels();
  setPanel(stepPanel(3, { body: L().cut3.body }));
  setButtons(null, null);
}
async function finishCut3(res) {
  if (!res) { setPanel(stepPanel(3, { body: L().missed })); return; }
  const s = scoreDivide(res.a, res.ang);
  state = 'eval3'; record(2, s.total, s); setButtons(null, null); scalpel.visible = false;
  appendix.divide(Math.max(-0.002, Math.min(appendix.L - 0.004, res.a)));
  hiss(0.25, 0.05, 2500);
  await wait(1.7);
  setPanel(stepPanel(3, { s, vals: [s.total], rows: L().r3(s), fig: { a: s.a }, tip: false }));
  setButtons('next', 'retry', true);
}

function goEnd() {
  state = 'end';
  setPanel(() => {
    const rows = results.map((r, i) => ({ label: L().endRows[i], value: `${L().first} ${r.first ?? '-'} · ${L().best} ${r.last ?? '-'}`, ok: (r.first ?? 0) >= 70 }));
    const tot = Math.round(results.reduce((a, r) => a + (r.first ?? 0), 0) / 3);
    const qn = quizResults.filter(Boolean).length;
    rows.push({ label: L().quizRow, value: `${qn} / 3`, ok: qn === 3 });
    return { stepNo: 4, steps: L().steps, title: L().endTitle, body: L().grade(tot), score: { total: tot, label: L().scoreLabel, parts: [] }, rows, tip: { head: L().tipHead, text: L().endFoot } };
  });
  setButtons('restart', null); refreshLabels();
}

function act(action) {
  tone(1200, 0.06, 0.04);
  if (action === 'lang') { lang = lang === 'he' ? 'en' : 'he'; drawPanel(); setButtons(btn.primary.userData.action, btn.retry.userData.action); refreshLabels(); return; }
  if (action === 'marks') { showMarks = !showMarks; refreshLabels(); return; }
  if (action === 'lens') { lensOn = !lensOn; if (lensOn) lens.show(MCB[0] - 0.01, MCB[1] - 0.01); else lens.hide(); btn.lens.userData.setLabel(L().lens, lensOn); return; }
  if (action === 'up' || action === 'down') { const d = action === 'up' ? 0.05 : -0.05; patient.position.y += d; hud.position.y += d; spot.target.position.y += d; return; }
  if (action === 'begin') return goQuiz(1, goCut1);
  if (action.startsWith('ans')) return answer(+action.slice(3));
  if (action === 'demo') return runDemo();
  if (action === 'restart') { results.forEach(r => { r.first = r.last = null; r.attempts = 0; }); quizResults.fill(null); return goQuiz(1, goCut1); }
  if (action === 'next' && state.startsWith('quizfb')) { const f = quiz.then; quiz = null; return f(); }
  if (action === 'next') return state === 'eval1' ? goCut2() : state === 'eval2' ? goCut3() : state === 'eval3' ? goEnd() : null;
  if (action === 'retry') {
    if (state === 'eval1') return goCut1();
    if (state === 'eval2') return enterCut2();
    if (state === 'eval3') { buildAppendix(); return enterCut3(); }
  }
}

// ---------- demo: the recommended cut, drawn by the scalpel with a green trail ----------
const ghost = createMark(); ghost.mesh.material = new THREE.MeshBasicMaterial({ color: 0x6fe39a, transparent: true, opacity: 0.9, toneMapped: false, side: THREE.DoubleSide }); patient.add(ghost.mesh);
let demoing = false;
async function runDemo() {
  const st = state, camLocal = () => toLocal(camera.position);
  let path;                                                // field points [x, y, z]
  if (st === 'eval1') { const d = skinScore.style === 'lanz' ? DIR_LANZ : DIR_GRIDIRON; path = (e) => { const s = (e - 0.5) * 0.05, x = MCB[0] + d[0] * s, z = MCB[1] + d[1] * s; return [x, skinH(x, z) + 0.0004, z]; }; }
  else if (st === 'eval2') { const c = tissue.cut.c; let L2 = 0; while (tissue.inWound(c[0] + DIR_EO[0] * L2, c[1] + DIR_EO[1] * L2) && tissue.inWound(c[0] - DIR_EO[0] * L2, c[1] - DIR_EO[1] * L2)) L2 += 0.0005;
    path = (e) => { const s = (e - 0.5) * 2 * L2 * 0.9, x = c[0] + DIR_EO[0] * s, z = c[1] + DIR_EO[1] * s; return [...tissue.floorAt(x, z)].map((v, i) => i === 1 ? v + 0.0006 : v); }; }
  else if (st === 'eval3') { const pl = appPlane(camLocal()); path = (e) => pl.p0.clone().addScaledVector(pl.ax, 0.0107).addScaledVector(pl.side, (e - 0.5) * 0.026).toArray(); }
  else return;
  ghost.clear(); scalpel.visible = true; demoing = true;
  await anim(1.8, (e) => { const p = path(e); if (st !== 'eval3') ghost.add(p, 0.0005); placeScalpel({ tissue: new THREE.Vector3(...p) }, camLocal()); scalpel.visible = true; });
  await wait(1.2); scalpel.visible = false; demoing = false;
}
// ---------- strokes ----------
const ray = new THREE.Raycaster(); ray.layers.enableAll();
let stroke = null;           // {pts:[], src, plane?}
const toLocal = (v) => patient.worldToLocal(v.clone());

function cutTarget() { return state === 'cut1' ? tissue.skin : state === 'cut2' ? tissue.floor : null; }

// cut 3: a plane through the appendix axis facing the viewer; stroke points as (a along the axis, q across)
function appPlane(originLocal) {
  const { p0, p1 } = appendix.axis();
  const ax = p1.clone().sub(p0).normalize();
  const view = originLocal.clone().sub(p0); const nrm = view.addScaledVector(ax, -view.dot(ax)).normalize();
  const side = new THREE.Vector3().crossVectors(ax, nrm).normalize();
  return { p0, ax, nrm, side };
}
function hitAppPlane(pl, o, d) {
  const den = d.dot(pl.nrm); if (Math.abs(den) < 1e-6) return null;
  const t = pl.p0.clone().sub(o).dot(pl.nrm) / den; if (t < 0) return null;
  const q = o.clone().addScaledVector(d, t);
  return { p: q, a: q.clone().sub(pl.p0).dot(pl.ax), q: q.clone().sub(pl.p0).dot(pl.side) };
}
function evalCut3(pts) {
  for (let i = 1; i < pts.length; i++) {
    const A = pts[i - 1], B = pts[i];
    if ((A.q <= 0) === (B.q <= 0)) continue;
    const k = A.q / (A.q - B.q), a = A.a + (B.a - A.a) * k;
    if (a < -0.004 || a > appendix.L) continue;
    const rr = appendix.r(Math.max(0, a));
    const maxQ = Math.max(...pts.map(p => p.q)), minQ = Math.min(...pts.map(p => p.q));
    if (maxQ < rr * 0.8 || minQ > -rr * 0.8) return null;
    const f = pts[0], l = pts[pts.length - 1];
    const ang = Math.atan2(Math.abs(l.q - f.q), Math.abs(l.a - f.a)) * 180 / Math.PI;
    return { a, ang };
  }
  return null;
}

// one ray (world) -> what it hits now
function probe(origin, dir) {
  ray.set(origin, dir);
  const vis = buttons.filter(b => b.visible);
  const hb = ray.intersectObjects(vis, false)[0];
  if (hb) return { button: hb.object };
  const tgt = cutTarget();
  if (tgt) {
    const h = ray.intersectObject(tgt, false)[0];
    if (h) { const p = toLocal(h.point); if (state !== 'cut2' || tissue.inWound(p.x, p.z)) return { tissue: p }; }
  }
  if (state === 'cut3' && appendix) {
    const o = toLocal(origin), d = dir.clone();
    const pl = stroke && stroke.plane ? stroke.plane : appPlane(o);
    const h = hitAppPlane(pl, o, d);
    if (h && Math.abs(h.q) < 0.03 && h.a > -0.015 && h.a < appendix.L + 0.01) return { app: h, plane: pl };
  }
  return {};
}

function strokeStart(origin, dir, src) {
  const h = probe(origin, dir);
  if (h.button) { act(h.button.userData.action); return 'button'; }
  if (h.tissue) { stroke = { pts: [], src }; strokeAdd(h); hiss(0.12, 0.03, 4000); return 'cut'; }
  if (h.app) { stroke = { pts: [], src, plane: h.plane }; strokeAdd(h); return 'cut'; }
  return null;
}
function strokeAdd(h) {
  if (h.tissue) {
    const p = h.tissue, last = stroke.pts[stroke.pts.length - 1];
    if (!last || Math.hypot(p.x - last[0], p.z - last[1]) > 0.0006) {
      stroke.pts.push([p.x, p.z]); mark.add([p.x, p.y, p.z]);
      if (state === 'cut1' && Math.random() < 0.3) blood.add([p.x, p.y + 0.0002, p.z], 0.25 + Math.random() * 0.5);   // dermal bleeding beads up behind the blade
    }
  } else if (h.app) stroke.pts.push(h.app);
}
function strokeEnd() {
  const s = stroke; stroke = null; if (!s) return;
  if (state === 'cut1') { if (s.pts.length < 2) { mark.clear(); return; } finishCut1(s.pts); }
  else if (state === 'cut2') { if (s.pts.length < 2) { mark.clear(); return; } finishCut2(s.pts); }
  else if (state === 'cut3') finishCut3(s.pts.length > 1 ? evalCut3(s.pts) : null);
}
function lensFollow(o, d) {
  ray.set(o, d); const hit = ray.intersectObject(tissue.skin, false)[0];
  if (hit) { const p = toLocal(hit.point); lens.show(p.x, p.z); }
}
function placeScalpel(h, camLocal) {
  let p = h.tissue || (h.app && h.app.p);
  if (!state.startsWith('cut') && !demoing) p = null;
  if (!p) { if (!stroke) scalpel.visible = false; return; }
  scalpel.visible = true; scalpel.position.copy(p);
  const v = camLocal.clone().sub(p);
  scalpel.rotation.set(0, Math.atan2(-v.z, v.x) - 1.0, 0);
}

// ---------- desktop pointer ----------
const view = { az: 0, el: 62, r: 0.36, target: new THREE.Vector3(0.0, 1.0, -0.41) };
const VIEW_HOME = { el: 62, r: 0.36, target: new THREE.Vector3(0.0, 1.0, -0.41) };
function viewTo(el, r, target, dur = 1.2) {
  const e0 = view.el, r0 = view.r, t0 = view.target.clone();
  return anim(dur, e => { view.el = e0 + (el - e0) * e; view.r = r0 + (r - r0) * e; view.target.lerpVectors(t0, target, e); });
}
function woundWorld(dy = 0) { const c = tissue.cut.c; return patient.localToWorld(new THREE.Vector3(c[0], skinH(c[0], c[1]) + dy, c[1])); }
let drag = null;
const ndc = new THREE.Vector2();
function mouseRay(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return [ray.ray.origin.clone(), ray.ray.direction.clone()];
}
let hoverBtn = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (state === 'idle') return;
  renderer.domElement.setPointerCapture(e.pointerId);
  const [o, d] = mouseRay(e);
  const r = e.button === 0 ? strokeStart(o, d, 'mouse') : null;
  if (!r) drag = { x: e.clientX, y: e.clientY };
});
renderer.domElement.addEventListener('pointermove', (e) => {
  const [o, d] = mouseRay(e);
  const h = probe(o, d);
  hoverBtn = h.button || null;
  if (lensOn) lensFollow(o, d);
  if (stroke && stroke.src === 'mouse' && (h.tissue || h.app)) strokeAdd(h);
  placeScalpel(h, toLocal(camera.position));
  if (drag) {
    view.az -= (e.clientX - drag.x) * 0.25; view.el = THREE.MathUtils.clamp(view.el + (e.clientY - drag.y) * 0.25, 15, 85);
    drag.x = e.clientX; drag.y = e.clientY;
  }
});
addEventListener('pointerup', () => { drag = null; if (stroke && stroke.src === 'mouse') strokeEnd(); });
renderer.domElement.addEventListener('wheel', (e) => { view.r = THREE.MathUtils.clamp(view.r * (1 + Math.sign(e.deltaY) * 0.08), 0.28, 1.4); e.preventDefault(); }, { passive: false });
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => { if (e.key === 'Enter' && btn.primary.visible) act(btn.primary.userData.action); });

function updateCamera() {
  const el = THREE.MathUtils.degToRad(view.el), az = THREE.MathUtils.degToRad(view.az);
  camera.position.set(view.target.x + view.r * Math.cos(el) * Math.sin(az), view.target.y + view.r * Math.sin(el), view.target.z + view.r * Math.cos(el) * Math.cos(az));
  camera.lookAt(view.target);
}

// ---------- XR controllers + gaze ----------
const ctrls = [0, 1].map(i => {
  const c = renderer.xr.getController(i);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xbfefff, transparent: true, opacity: 0.6 }));
  line.scale.z = 1.5; c.add(line);
  c.userData.line = line;
  c.addEventListener('selectstart', () => { const [o, d] = ctrlRay(c); strokeStart(o, d, c); });
  c.addEventListener('selectend', () => { if (stroke && stroke.src === c) strokeEnd(); });
  scene.add(c);
  return c;
});
const tmpM = new THREE.Matrix4();
function ctrlRay(c) {
  tmpM.identity().extractRotation(c.matrixWorld);
  return [new THREE.Vector3().setFromMatrixPosition(c.matrixWorld), new THREE.Vector3(0, 0, -1).applyMatrix4(tmpM).normalize()];
}
const DWELL = 1.5;
renderer.xr.addEventListener('sessionend', () => { camera.layers.disable(UI_LAYER); placeHud(XRVIEW); });
renderer.xr.addEventListener('sessionstart', () => { camera.layers.enable(UI_LAYER); placeHud(true); document.getElementById('start').style.display = 'none'; audio(); if (state === 'idle') goIntro(); });

// ---------- frame ----------
const post = createPost(renderer, scene, camera);
const clock = new THREE.Clock();
let monT = 0, lastBeat = false;
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta());
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    if (tw.r !== run) { tweens.splice(i, 1); continue; }
    tw.t += dt; const e = Math.min(1, tw.t / tw.dur); tw.fn(e * e * (3 - 2 * e));
    if (e >= 1) { tweens.splice(i, 1); tw.res(); }
  }
  if (appendix) appendix.update(dt);
  blood.update(dt);
  panel.material.opacity += (1 - panel.material.opacity) * Math.min(1, dt * 7); panel.position.z += (0 - panel.position.z) * Math.min(1, dt * 7);
  monT += dt;
  if (monT > 1 / 24) { const beat = room.update(monT, 92); if (beat && !lastBeat) tone(940, 0.07, 0.012); lastBeat = beat; monT = 0; }

  const xr = renderer.xr.isPresenting;
  if (!xr && XRVIEW) { camera.fov = 90; camera.updateProjectionMatrix(); camera.position.set(0, 1.65, 0.02); camera.lookAt(0, 1.0, -0.5); }
  else if (!xr) updateCamera();
  const xrCam = xr ? renderer.xr.getCamera() : camera;
  const camLocal = toLocal(new THREE.Vector3().setFromMatrixPosition(xrCam.matrixWorld));
  const hovered = new Set();
  if (hoverBtn && !xr) hovered.add(hoverBtn);
  if (xr) {
    for (const c of ctrls) {
      const [o, d] = ctrlRay(c); const h = probe(o, d);
      if (h.button) hovered.add(h.button);
      if (stroke && stroke.src === c && (h.tissue || h.app)) strokeAdd(h);
      if (lensOn) lensFollow(o, d);
      if (h.tissue || h.app) placeScalpel(h, camLocal);
    }
    // gaze dwell on buttons (head ray)
    const o = new THREE.Vector3().setFromMatrixPosition(xrCam.matrixWorld), d = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(xrCam.matrixWorld));
    ray.set(o, d); const g = ray.intersectObjects(buttons.filter(b => b.visible), false)[0];
    for (const b of buttons) {
      if (g && g.object === b) { b.userData.dwell += dt; if (b.userData.dwell > DWELL) { b.userData.dwell = -1e9; act(b.userData.action); } }
      else b.userData.dwell = 0;
    }
  }
  for (const b of buttons) {
    if (!b.visible) continue;
    const hv = hovered.has(b) ? 1 : 0, dw = Math.max(0, Math.min(1, (b.userData.dwell - 0.3) / (DWELL - 0.3)));
    const key = `${hv}|${dw.toFixed(2)}|${b.userData.label}`;
    if (b.userData.key !== key) { b.userData.key = key; b.userData.draw(dw, hv); }
  }
  const q = xrCam.getWorldQuaternion(new THREE.Quaternion());
  for (const m of Object.values(labels)) m.quaternion.copy(q);
  if (xr) renderer.render(scene, camera); else post.render(dt);
});

// ---------- start ----------
await loadFonts();
setButtons(null, null);
document.getElementById('loading').style.display = 'none';
const goBtn = document.getElementById('go');
const langBtn = document.getElementById('lang');
function startTexts() {
  document.documentElement.lang = lang; document.documentElement.dir = L().rtl ? 'rtl' : 'ltr';
  for (const el of document.querySelectorAll('[data-he]')) el.textContent = el.dataset[lang];
}
startTexts();
langBtn.addEventListener('click', () => { lang = lang === 'he' ? 'en' : 'he'; startTexts(); });
goBtn.disabled = false;
goBtn.addEventListener('click', () => { document.getElementById('start').style.display = 'none'; audio(); goIntro(); });
if (params.has('autostart')) { document.getElementById('start').style.display = 'none'; goIntro(); }

// ---------- test hooks ----------
function toScreen(vLocal) {
  const v = patient.localToWorld(vLocal.clone()).project(camera), r = renderer.domElement.getBoundingClientRect();
  return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
}
window.__sim = {
  get state() { return state; }, get lang() { return lang; }, results,
  get wound() { return tissue.cut && { c: tissue.cut.c, u: tissue.cut.u, h: tissue.cut.h }; },
  MCB, DIR_GRIDIRON, DIR_LANZ,
  skinScreen(x, z) { return toScreen(new THREE.Vector3(x, skinH(x, z), z)); },
  floorScreen(x, z) { return toScreen(new THREE.Vector3(...tissue.floorAt(x, z))); },
  inWound(x, z) { return tissue.inWound(x, z); },
  DIR_EO,
  appScreen(a, q) {
    const pl = appPlane(toLocal(camera.position));
    return toScreen(pl.p0.clone().addScaledVector(pl.ax, a).addScaledVector(pl.side, q));
  },
  buttonScreen(action) {
    const b = buttons.find(x => x.visible && x.userData.action === action); if (!b) return null;
    const v = b.getWorldPosition(new THREE.Vector3()).project(camera), r = renderer.domElement.getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  },
  act, chord, view, quizResults, get lensOn() { return lensOn; },
  quizCorrect() { return quiz ? L().quiz[quiz.n - 1].correct : null; },
};
