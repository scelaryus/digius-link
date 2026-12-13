import * as THREE from 'three';
import { mats, decalMaterial } from '../materials.js';
import { canvasTexture } from '../textures.js';
import { usbAPlug, RoundedBoxGeometry } from './connectors.js';

/*
 * "High Speed Drive" USB flash drive (from the Manhattan pack shot):
 * glossy white body, blue end cap, USB-A 3.0 plug with blue tongue, detachable white cap.
 */

function topPrint() {
  // 38 x 14 mm
  return canvasTexture(1024, 378, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const ink = '#15151c';
    ctx.fillStyle = ink;
    ctx.font = '700 56px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('HIGH SPEED DRIVE', 110, h / 2 + 10);
    // capacity badge, rotated like on the product
    ctx.save();
    ctx.translate(880, h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.font = '800 92px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('32', -30, 0);
    ctx.lineWidth = 5;
    ctx.strokeStyle = ink;
    ctx.strokeRect(46, -26, 70, 52);
    ctx.font = '800 34px Arial, sans-serif';
    ctx.fillText('GB', 81, 2);
    ctx.restore();
    // "3.0" badge
    ctx.beginPath();
    ctx.roundRect(616, h / 2 + 52, 74, 44, 10);
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.font = '700 28px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('3.0', 653, h / 2 + 84);
  });
}

export function createFlashDrive() {
  const group = new THREE.Group();
  group.name = 'flash';

  const body = new THREE.Mesh(new RoundedBoxGeometry(46, 8.6, 18.4, 6, 2.8), mats.whitePlastic);
  group.add(body);

  const end = new THREE.Mesh(new RoundedBoxGeometry(9, 9.4, 19.4, 6, 3.4), mats.blue);
  end.position.x = -23.5 + 1.5;
  group.add(end);

  const plug = usbAPlug({ tongue: mats.blueTongue });
  plug.position.x = 23 - 0.8;
  group.add(plug);

  const print = new THREE.Mesh(new THREE.PlaneGeometry(36, 13.3), decalMaterial(topPrint()));
  print.rotation.x = -Math.PI / 2;
  print.position.set(2.5, 4.31, 0);
  group.add(print);

  // detachable cap, floating just off the plug for an exploded pack-shot look
  const cap = new THREE.Group();
  const capBody = new THREE.Mesh(new RoundedBoxGeometry(15, 7.4, 15.4, 6, 2.6), mats.whitePlastic);
  capBody.position.x = 7.5;
  cap.add(capBody);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.8, 12.4), mats.cavity);
  mouth.position.x = -0.02;
  cap.add(mouth);
  cap.position.set(46, 1.5, -6);
  cap.rotation.set(0.25, -0.55, 0.18);
  cap.userData.base = { pos: cap.position.clone(), rot: cap.rotation.clone() };
  group.add(cap);
  group.userData.cap = cap;

  group.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return group;
}
