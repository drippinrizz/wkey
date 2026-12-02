import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Blender metres, with the exported Y-up scene translated to put the desk under the puppet. */
export async function loadAfterHours(scale: number, translucentBody: boolean, signal: AbortSignal) {
  const res = await fetch('/buddies/after-hours.glb', { signal });
  if (!res.ok) throw new Error('After Hours set unavailable');
  const { scene } = await new GLTFLoader().parseAsync(await res.arrayBuffer(), '');
  scene.scale.setScalar(scale);
  scene.position.set(0, -1.48 * scale, -.38 * scale);
  scene.traverse(part => {
    if (part instanceof THREE.Mesh) {
      part.receiveShadow = true;
      part.castShadow = true;
    }
  });
  const bulb = new THREE.PointLight(0xffbb78, 4 * scale * scale, 4 * scale, 2);
  bulb.position.set(1.29, 2.28, -.24);
  scene.add(bulb);
  if (translucentBody) {
    // The gel transmits light. A soft patch models contact with the desktop without
    // sending its opaque silhouette through the room's directional shadow map.
    const footprint = new THREE.CircleGeometry(.52, 32);
    const colors = new Float32Array(footprint.attributes.position.count * 4);
    colors[3] = .34;
    footprint.setAttribute('color', new THREE.BufferAttribute(colors, 4));
    const contact = new THREE.Mesh(footprint, new THREE.MeshBasicMaterial({ vertexColors:true, transparent:true, depthWrite:false }));
    contact.rotation.x = -Math.PI / 2;
    contact.scale.y = .73;
    contact.position.set(0, 1.486, .38);
    scene.add(contact);
  }
  return scene;
}

export function frameAfterHours(camera: THREE.OrthographicCamera, scale: number, aspect: number, orbit: number) {
  const azimuth = THREE.MathUtils.degToRad(24 + orbit);
  const targetY = .75 * scale;
  const targetZ = -.44 * scale;
  const radius = 12 * scale;
  camera.position.set(Math.sin(azimuth) * radius, targetY + 5.8 * scale, targetZ + Math.cos(azimuth) * radius);
  camera.lookAt(0, targetY, targetZ);
  // Landscape reveals the open sides of the miniature. A phone crops in around the occupant.
  const halfHeight = scale * (aspect < 1 ? 2.48 : 3.15);
  camera.top = halfHeight;
  camera.bottom = -halfHeight;
  camera.right = halfHeight * aspect;
  camera.left = -camera.right;
  camera.far = radius * 2.6;
  camera.updateProjectionMatrix();
}
