import * as THREE from 'three';
import { mats } from '../materials.js';
import { usbAEnd, typeCEnd } from './connectors.js';

/*
 * "Charge & transfert de données" cable, USB-A to Type-C, white.
 * The jacket is a tube swept along a sculpted 3D spline; both moulded ends
 * are aligned to the spline tangents so the cable flows out of the boots.
 */
export function createCable() {
  const group = new THREE.Group();
  group.name = 'cable';

  const curve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-34, 22, 0),
      new THREE.Vector3(-22, 18, 2),
      new THREE.Vector3(-6, 8, 8),
      new THREE.Vector3(14, -6, 12),
      new THREE.Vector3(30, -20, 4),
      new THREE.Vector3(30, -34, -14),
      new THREE.Vector3(12, -40, -26),
      new THREE.Vector3(-10, -34, -24),
      new THREE.Vector3(-18, -20, -16),
      new THREE.Vector3(-8, -6, -13),
      new THREE.Vector3(10, 4, -9),
      new THREE.Vector3(26, 14, -4),
      new THREE.Vector3(36, 26, 0),
    ],
    false,
    'centripetal'
  );

  const jacket = new THREE.Mesh(new THREE.TubeGeometry(curve, 700, 1.7, 20, false), mats.cableJacket);
  group.add(jacket);

  const a = usbAEnd();
  a.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), curve.getTangentAt(0).negate());
  a.position.copy(curve.getPointAt(0));
  group.add(a);

  const c = typeCEnd();
  c.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), curve.getTangentAt(1));
  c.position.copy(curve.getPointAt(1));
  group.add(c);

  group.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return group;
}
