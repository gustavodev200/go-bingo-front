import * as THREE from 'three';
import { MARE_ITEMS } from '@/contracts';
import { isGunModel, itemGeometry } from './items';
import { solidMaterial } from './kit';

const PX = 112;
let made: Record<string, string> | null = null;

/** Pictures of the tools and weapons, taken from their own models; other items keep their emoji. */
export function itemPictures(renderer: THREE.WebGLRenderer): Record<string, string> {
  if (made) return made;
  made = {};
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.position.set(-1, 2, 3);
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.9));
  const camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.1, 10);
  camera.position.z = 5;
  const target = new THREE.WebGLRenderTarget(PX, PX, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  const mesh = new THREE.Mesh(undefined, solidMaterial);
  const pivot = new THREE.Group().add(mesh);
  scene.add(pivot);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PX;
  const c = canvas.getContext('2d')!;
  const pixels = new Uint8Array(PX * PX * 4);
  const box = new THREE.Box3();
  const clear = renderer.getClearAlpha();
  renderer.setClearAlpha(0);
  for (const [id, def] of Object.entries(MARE_ITEMS)) {
    if (!def.melee && !def.gun && !def.explosive && id !== 'hammer' && id !== 'torch') continue;
    const geometry = itemGeometry(id);
    if (!geometry) continue;
    mesh.geometry = geometry;
    // Side view on the diagonal of the square.
    mesh.rotation.y = isGunModel(id) ? Math.PI / 2 - 0.3 : id === 'keg' || id === 'charge' ? 0.4 : Math.PI / 2 - 0.35;
    pivot.rotation.z = isGunModel(id) ? -0.5 : id === 'keg' || id === 'charge' || id === 'shard' ? -0.15 : -0.75;
    pivot.scale.setScalar(1);
    pivot.position.set(0, 0, 0);
    pivot.updateMatrixWorld(true);
    box.setFromObject(pivot, true);
    const size = box.getSize(new THREE.Vector3());
    const k = 0.94 / Math.max(size.x, size.y);
    const middle = box.getCenter(new THREE.Vector3());
    pivot.scale.setScalar(k);
    pivot.position.set(-middle.x * k, -middle.y * k, 0);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, PX, PX, pixels);
    const image = c.createImageData(PX, PX);
    for (let y = 0; y < PX; y++) image.data.set(pixels.subarray((PX - 1 - y) * PX * 4, (PX - y) * PX * 4), y * PX * 4);
    c.putImageData(image, 0, 0);
    made[id] = canvas.toDataURL();
  }
  renderer.setRenderTarget(null);
  renderer.setClearAlpha(clear);
  target.dispose();
  return made;
}
