import { Mesh, MeshPhysicalMaterial, OrthographicCamera, Vector3 } from 'three';
import type { Object3D, Scene, WebGLRenderer } from 'three';
import { gelSurface } from '../../lib/buddy/gel';

// Keep the same front-facing lens and depth-based reflections as the product
// hero, but frame the portrait to the right of its title.
export function slimePortraitCamera() {
  const camera = new OrthographicCamera(-2.25, 2.25, 1.35, -1.35, .1, 25);
  camera.position.set(-.52, 1.05, 8);
  camera.lookAt(-.63, .96, 0);
  camera.updateMatrixWorld();
  return camera;
}

export function introJelly(root: Object3D) {
  const meshes: Mesh[] = [];
  root.traverse(node => {
    if (node instanceof Mesh && node.material instanceof MeshPhysicalMaterial && node.material.name === 'Jelly') meshes.push(node);
  });
  if (!meshes.length) throw new Error('Missing Slime portrait surface');
  const skin = meshes[0];
  const original = skin.material as MeshPhysicalMaterial;
  const optical = original.clone();
  optical.map = null;
  const center = new Vector3();
  skin.geometry.computeBoundingBox();
  const localCenter = skin.geometry.boundingBox!.getCenter(new Vector3());
  const gel = gelSurface(optical, [], 6.8, [], center);
  for (const mesh of meshes) mesh.layers.enable(4);
  return {
    usePortrait(active: boolean) {
      for (const mesh of meshes) mesh.material = active ? optical : original;
    },
    drawDepth(renderer: WebGLRenderer, scene: Scene, camera: OrthographicCamera) {
      skin.updateWorldMatrix(true, false);
      center.copy(localCenter).applyMatrix4(skin.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      gel.beforeDraw(renderer, scene, camera);
    },
    dispose() { for (const mesh of meshes) mesh.material = original; gel.dispose(); optical.dispose(); },
  };
}
