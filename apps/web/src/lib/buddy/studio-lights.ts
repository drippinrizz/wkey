import { DirectionalLight, Group, HemisphereLight } from 'three';

export function buddyStudioLights(studio = true) {
  const lights = new Group();
  const key = new DirectionalLight(0xfff2df, studio ? 1.36 : 2);
  const rim = new DirectionalLight(0xc2dcff, 1.65);
  key.position.set(-3, 5, 4);
  rim.position.set(2, 3, -3);
  lights.add(new HemisphereLight(0xfff9ed, 0xb6c8ee, studio ? .46 : 2), key, rim);
  return { lights, key };
}
