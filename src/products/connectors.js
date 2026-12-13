import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mats } from '../materials.js';

/*
 * Connector parts shared by the flash drive, the cable and the mouse.
 * Convention: the plug points along +X, the cable leaves the boot at the origin along -X.
 */

function plateWithHoles(len, width) {
  const s = new THREE.Shape();
  s.moveTo(0, -width / 2);
  s.lineTo(len, -width / 2);
  s.lineTo(len, width / 2);
  s.lineTo(0, width / 2);
  s.closePath();
  for (const z of [-3.1, 3.1]) {
    const h = new THREE.Path();
    const x0 = len - 5.2;
    h.moveTo(x0, z - 1.25);
    h.lineTo(x0, z + 1.25);
    h.lineTo(x0 + 2.4, z + 1.25);
    h.lineTo(x0 + 2.4, z - 1.25);
    h.closePath();
    s.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.32, bevelEnabled: false });
  g.rotateX(Math.PI / 2); // shape Y -> world Z, extrusion -> world -Y
  return g;
}

/** Metal USB-A plug (12 x 4.5 x 12.5 mm) with tongue + gold contacts, starting at x = 0. */
export function usbAPlug({ tongue = mats.blueTongue } = {}) {
  const g = new THREE.Group();
  const L = 12.5, W = 12, T = 4.5;
  const plate = plateWithHoles(L, W);
  const top = new THREE.Mesh(plate, mats.metal);
  top.position.y = T / 2;
  const bottom = new THREE.Mesh(plate, mats.metal);
  bottom.position.y = -T / 2 + 0.32;
  g.add(top, bottom);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(L, T, 0.32), mats.metal);
    side.position.set(L / 2, 0, s * (W / 2 - 0.16));
    g.add(side);
  }
  const t = new THREE.Mesh(new THREE.BoxGeometry(L - 1.2, 1.85, W - 1.4), tongue);
  t.position.set((L - 1.2) / 2, -T / 2 + 0.32 + 0.95, 0);
  g.add(t);
  for (let k = 0; k < 4; k++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 1.1), mats.gold);
    c.position.set(L - 3.4, t.position.y + 0.96, -3.9 + k * 2.6);
    g.add(c);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.4, T - 0.5, W - 0.5), mats.cavity);
  back.position.x = 0.4;
  g.add(back);
  return g;
}

function strainRelief(len, r0, r1, segs = 6) {
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const r = THREE.MathUtils.lerp(r0, r1, t * t);
    pts.push(new THREE.Vector2(r, t * len));
  }
  pts.unshift(new THREE.Vector2(0.001, 0));
  pts.push(new THREE.Vector2(0.001, len));
  const geo = new THREE.LatheGeometry(pts, 40);
  geo.rotateZ(-Math.PI / 2); // lathe axis Y -> +X
  const m = new THREE.Mesh(geo, mats.cableJacket);
  // ribs
  const g = new THREE.Group();
  g.add(m);
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const r = THREE.MathUtils.lerp(r0, r1, t * t);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.18, 8, 40), mats.cableJacket);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = t * len;
    g.add(ring);
  }
  return g;
}

/** USB-A cable end: strain relief + moulded boot + plug. */
export function usbAEnd({ bootMat = mats.whitePlastic } = {}) {
  const g = new THREE.Group();
  const relief = strainRelief(7, 1.7, 3.4);
  g.add(relief);
  const boot = new THREE.Mesh(new RoundedBoxGeometry(19, 7.6, 15.6, 5, 2.4), bootMat);
  boot.position.x = 6.5 + 9.5;
  g.add(boot);
  const plug = usbAPlug({ tongue: mats.darkPlastic });
  plug.position.x = 6.5 + 19 - 0.6;
  g.add(plug);
  return g;
}

function stadium(w, h, path = new THREE.Shape()) {
  const r = h / 2;
  path.moveTo(-w / 2 + r, -r);
  path.lineTo(w / 2 - r, -r);
  path.absarc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
  path.lineTo(-w / 2 + r, r);
  path.absarc(-w / 2 + r, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  return path;
}

/** USB Type-C cable end. */
export function typeCEnd({ bootMat = mats.whitePlastic } = {}) {
  const g = new THREE.Group();
  g.add(strainRelief(6, 1.7, 3.0));
  const boot = new THREE.Mesh(new RoundedBoxGeometry(14, 6.4, 11.2, 5, 2.6), bootMat);
  boot.position.x = 6 + 7;
  g.add(boot);

  const outer = stadium(8.4, 2.6);
  outer.holes.push(stadium(7.7, 1.9, new THREE.Path()));
  const shellGeo = new THREE.ExtrudeGeometry(outer, {
    depth: 6.6,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 3,
    curveSegments: 24,
  });
  shellGeo.rotateY(Math.PI / 2); // extrusion -> +X, shape X -> -Z
  const shell = new THREE.Mesh(shellGeo, mats.metal);
  shell.position.x = 6 + 14 - 0.5;
  g.add(shell);

  const inner = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.9, 7.7), mats.cavity);
  inner.position.x = shell.position.x + 0.8;
  g.add(inner);
  const tongue = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.7, 6.4), mats.darkPlastic);
  tongue.position.x = shell.position.x + 1.6 + 2.6;
  g.add(tongue);
  return g;
}

export { RoundedBoxGeometry };
