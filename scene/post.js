// post.js - the desktop image pipeline: ambient occlusion in every crease (GTAO), a soft bloom on wet highlights,
// tone mapping, SMAA edge smoothing, then the coach panel drawn on top untouched (it lives on layer 1).
// A headset session renders the scene directly (post-processing does not run inside WebXR).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';

export const UI_LAYER = 1;

// the last pass: puts the finished image on the screen, then draws the UI layer over it without any effect
class UIPass extends Pass {
  constructor(scene, camera) {
    super();
    this.scene = scene; this.camera = camera; this.needsSwap = false;
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms), vertexShader: CopyShader.vertexShader, fragmentShader: CopyShader.fragmentShader, depthTest: false, depthWrite: false }));
  }
  render(renderer, writeBuffer, readBuffer) {
    this.quad.material.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(null); this.quad.render(renderer);
    const auto = renderer.autoClear, mask = this.camera.layers.mask;
    renderer.autoClear = false; renderer.clearDepth();
    const bg = this.scene.background; this.scene.background = null;   // a colour background would clear the finished image
    this.camera.layers.set(UI_LAYER); renderer.render(this.scene, this.camera);
    this.camera.layers.mask = mask; this.scene.background = bg; renderer.autoClear = auto;
  }
}

export function createPost(renderer, scene, camera) {
  const size = () => [innerWidth, innerHeight];
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(...size());
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, ...size());
  ao.updateGtaoMaterial({ radius: 0.012, distanceExponent: 1.5, thickness: 0.01, scale: 1.2, samples: 16, distanceFallOff: 1 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
  ao.blendIntensity = 0.85;
  composer.addPass(ao);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(...size()), 0.16, 0.3, 1.1));
  composer.addPass(new OutputPass());
  composer.addPass(new SMAAPass());
  composer.addPass(new UIPass(scene, camera));
  addEventListener('resize', () => composer.setSize(...size()));
  return composer;
}
