import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Product models exported from CAD/Blender, then run through gltf-transform
// (helper cube removed, meshes welded + simplified, meshopt-compressed, WebP textures):
// see public/models.
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

/**
 * Loads a product GLB and returns a factory-compatible Object3D.
 * `rotation` re-orients the model (Euler, radians) before main.js fits and centres it.
 */
export async function loadProduct(url, { rotation = [0, 0, 0] } = {}) {
  const gltf = await loader.loadAsync(url);
  const model = gltf.scene;
  model.rotation.set(...rotation);
  model.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      // sharper printed labels at the grazing angles of the turntable
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
        if (m[k]) m[k].anisotropy = 4;
      }
    }
  });
  const group = new THREE.Group();
  group.add(model);
  return group;
}
