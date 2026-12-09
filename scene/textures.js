// textures.js - the photographic tissue textures (made in Zohar's Gemini app, processed by tools/textures.py):
// loaded once before the scene is built, with maximum anisotropic filtering and mipmaps so they stay sharp at
// grazing angles and up close. TX.<name> = colour texture (sRGB), TX.<name>_bump = relief (linear), IMG.skin = the
// skin photo as an image (it is painted into a canvas together with the surgical-marker cross).
import * as THREE from 'three';

export const TX = {}, IMG = {};
const NAMES = ['skin', 'drape', 'fat', 'fascia', 'muscle', 'appendix', 'caecum'];

export async function loadTextures(renderer) {
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const loader = new THREE.TextureLoader();
  await Promise.all(NAMES.flatMap(n => [n, n + '_bump']).map(async (k) => {
    const t = await loader.loadAsync(`tex/${k}.jpg`);
    t.colorSpace = k.endsWith('_bump') ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
    t.anisotropy = aniso;
    TX[k] = t;
  }));
  for (const k of ['or_pano', 'or_env']) {               // the 360 operating room (Gemini panorama, x4 upscaled)
    const t = await loader.loadAsync(`tex/${k}.jpg`);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
    if (k === 'or_env') t.mapping = THREE.EquirectangularReflectionMapping;
    TX[k] = t;
  }
  IMG.skin = TX.skin.image;
}
