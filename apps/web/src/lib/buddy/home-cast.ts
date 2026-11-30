import { Mesh, type BufferGeometry, type Material, Texture } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

const library = new Map<string, Promise<GLTF>>();

export function loadHomeModel(id: string, onProgress?: (fraction: number) => void) {
  let cached = library.get(id);
  if (!cached) {
    const url = '/home/club/' + id + '-cast.glb';
    cached = new Promise<ArrayBuffer>((resolve, reject) => {
      const req = new XMLHttpRequest();
      req.open('GET', url);
      req.responseType = 'arraybuffer';
      req.onprogress = e => { if (e.lengthComputable && e.total) onProgress?.(.88 * e.loaded / e.total); };
      req.onerror = () => reject(new Error('Could not load ' + id));
      req.onload = () => req.status === 200 ? resolve(req.response) : reject(new Error('Missing ' + id));
      req.send();
    }).then(buffer => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buffer, '/home/club/'))
      .catch(error => { library.delete(id); throw error; });
    library.set(id, cached);
  }
  return cached.then(template => { onProgress?.(1); return template; });
}

// Each player animates and disposes its own skeleton and GPU resources. The decoded
// source and image pixels stay cached across entrances, lineup and product swaps.
export async function homeModelInstance(id: string, progress?: (fraction: number) => void) {
  const template = await loadHomeModel(id, progress);
  const scene = clone(template.scene);
  const geometries = new Map<BufferGeometry, BufferGeometry>();
  const materials = new Map<Material, Material>();
  const textures = new Map<Texture, Texture>();
  function copyMaterial(source: Material) {
    const existing = materials.get(source);
    if (existing) return existing;
    const copy = source.clone();
    for (const [key, value] of Object.entries(copy)) {
      if (!(value instanceof Texture)) continue;
      if (!textures.has(value)) textures.set(value, value.clone());
      Reflect.set(copy, key, textures.get(value));
    }
    materials.set(source, copy);
    return copy;
  }
  scene.traverse(node => {
    if (!(node instanceof Mesh)) return;
    if (!geometries.has(node.geometry)) geometries.set(node.geometry, node.geometry.clone());
    node.geometry = geometries.get(node.geometry)!;
    node.material = Array.isArray(node.material) ? node.material.map(copyMaterial) : copyMaterial(node.material);
  });
  return {scene, animations: template.animations};
}
