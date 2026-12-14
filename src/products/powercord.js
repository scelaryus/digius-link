import * as THREE from 'three';
import { mats } from '../materials.js';
import { canvasTexture } from '../textures.js';

/*
 * ASA power cable, "dénudé" version: the black angled Schuko (CEE 7/7) plug and loosely
 * coiled black cord of ASA's "Câble d'alimentation PC 1.2 m", with the other end cut open
 * to show the brown / blue / green-yellow conductors and bare copper, as in the site's
 * "Câbles d'alimentation dénudés" product photo (/images/cut/006.webp).
 * Units are millimetres, like the other products.
 */

// satin black moulded PVC for the housings and the cord jacket (neutral, as in ASA's photos)
const housing = new THREE.MeshPhysicalMaterial({
  color: 0x1a1a1c,
  roughness: 0.36,
  clearcoat: 0.5,
  clearcoatRoughness: 0.22,
});
const jacket = new THREE.MeshPhysicalMaterial({
  color: 0x18181a,
  roughness: 0.4,
  clearcoat: 0.4,
  clearcoatRoughness: 0.25,
});

/** Front-view outline of the angled plug's back: round on top, tapering down to the neck. */
function teardrop(Rb, neckW, neckY) {
  const s = new THREE.Shape();
  const a = -0.42;
  s.moveTo(neckW, neckY);
  s.lineTo(Math.cos(a) * Rb, Math.sin(a) * Rb);
  s.absarc(0, 0, Rb, a, Math.PI - a, false);
  s.lineTo(-neckW, neckY);
  s.absarc(0, neckY, neckW, Math.PI, 2 * Math.PI, false);
  return s;
}

/**
 * Angled Schuko plug as on ASA's cable: a round face with two pins and an earthing clip
 * in a notch at the top and bottom of the rim; behind it the housing flows down into a
 * tail that turns the cord through 90 degrees. Pins point along +X; the cord leaves the
 * bottom of the tail along -Y.
 */
function schukoPlug() {
  const g = new THREE.Group();
  const R = 18.5;

  // round front body (lathe along +X), softly rounded front rim
  const prof = [new THREE.Vector2(0.001, -18), new THREE.Vector2(R, -18)];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    prof.push(new THREE.Vector2(R - 2.5 + Math.cos(a) * 2.5, -2.5 + Math.sin(a) * 2.5));
  }
  prof.push(new THREE.Vector2(0.001, 0));
  const bodyGeo = new THREE.LatheGeometry(prof, 64);
  bodyGeo.rotateZ(-Math.PI / 2); // lathe axis Y -> +X
  g.add(new THREE.Mesh(bodyGeo, housing));

  // earthing clips: a dark notch let into the rim, a nickel clip lying in it
  for (const s of [-1, 1]) {
    const notch = new THREE.Mesh(new THREE.BoxGeometry(11, 3, 7), mats.cavity);
    notch.position.set(-8.4, s * (R - 1.9), 0);
    const clip = new THREE.Mesh(new THREE.BoxGeometry(10, 0.8, 5.4), mats.metal);
    clip.position.set(-8.4, s * (R - 1.0), 0);
    g.add(notch, clip);
    // seen from the front: a square recess in the face, the clip's bent tab inside it
    const recess = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5, 7), mats.cavity);
    recess.position.set(0.1, s * (R - 4.2), 0);
    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.6, 4.6), mats.metal);
    tab.position.set(0.2, s * (R - 4.1), 0);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.4, 1.6), mats.cavity);
    eye.position.set(0.32, s * (R - 4.2), 0);
    g.add(recess, tab, eye);
  }

  // two round pins (4.8 mm, 19 mm long, 19 mm apart) with domed tips
  for (const z of [-9.5, 9.5]) {
    const pin = new THREE.Mesh(new THREE.CapsuleGeometry(2.4, 16.6, 6, 24), mats.metal);
    pin.rotation.z = -Math.PI / 2;
    pin.position.set(9.5, 0, z);
    g.add(pin);
  }

  // rear housing: the teardrop outline extruded backwards with a soft bevel
  const backGeo = new THREE.ExtrudeGeometry(teardrop(15.5, 7, -28), {
    depth: 10,
    bevelEnabled: true,
    bevelThickness: 4,
    bevelSize: 3,
    bevelSegments: 6,
    curveSegments: 40,
  });
  backGeo.rotateY(Math.PI / 2); // extrusion -> +X, shape X -> -Z
  const back = new THREE.Mesh(backGeo, housing);
  back.position.x = -31; // spans x = -35 .. -17, overlapping the round body
  g.add(back);
  // fine grip ridges down both flanks of the tail
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(10, 0.8, 0.8), housing);
      rib.position.set(-26, -18 - i * 2.4, s * 10.4);
      g.add(rib);
    }
  }

  // moulded strain relief: one smooth piece with integral ribs, flaring into the tail
  const relief = new THREE.Mesh(ribbedRelief(17.5, 3.75, 7.2, 6, 0.42), housing);
  relief.position.set(-26, -54.5, 0); // lathe runs along +Y, up into the tail (y = -37)
  g.add(relief);

  g.userData.cordStart = new THREE.Vector3(-26, -53, 0);
  return g;
}

/**
 * Lathe profile of a moulded strain relief along +Y: radius grows from r0 to r1 with
 * `ribs` soft raised bands, a rounded lip where the cord enters, and no hard seams.
 */
function ribbedRelief(len, r0, r1, ribs, amp) {
  const pts = [new THREE.Vector2(r0 - 0.55, 0)];
  // rounded entry lip
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(new THREE.Vector2(r0 - 0.55 + Math.sin(a) * 0.55, 0.55 - Math.cos(a) * 0.55));
  }
  const n = 160;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const y = 0.55 + t * (len - 0.55);
    const base = r0 + (r1 - r0) * Math.pow(t, 1.8);
    const band = t < 0.78 ? amp * Math.pow(0.5 - 0.5 * Math.cos(2 * Math.PI * ribs * (t / 0.78)), 0.6) : 0;
    pts.push(new THREE.Vector2(base + band, y));
  }
  return new THREE.LatheGeometry(pts, 48);
}

// conductor insulation: glossy PVC in brown (phase), blue (neutral), green/yellow (earth)
const wireMat = (o) =>
  new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.15, ...o });
const brown = wireMat({ color: 0x7a4322 });
const blue = wireMat({ color: 0x1f5ad6 });
// earth: long yellow bands wrapped helically over green, as on real H05VV-F conductors
const earthMap = canvasTexture(256, 64, (ctx, w, h) => {
  ctx.fillStyle = '#1e9440';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#efcc1c';
  for (const x0 of [-w, 0, w]) {
    ctx.beginPath();
    ctx.moveTo(x0 + 20, 0);
    ctx.lineTo(x0 + 150, 0);
    ctx.lineTo(x0 + 150 + 70, h);
    ctx.lineTo(x0 + 20 + 70, h);
    ctx.closePath();
    ctx.fill();
  }
});
earthMap.wrapS = earthMap.wrapT = THREE.RepeatWrapping;
const earth = wireMat({ map: earthMap });
const copper = new THREE.MeshPhysicalMaterial({ color: 0xe3925e, metalness: 1, roughness: 0.24 });
const filler = new THREE.MeshStandardMaterial({ color: 0x9c9aa0, roughness: 0.9 });

/**
 * Bare conductor along +X: 7 twisted copper strands (one straight core, six laid
 * helically around it) that splay a little at the cut tip.
 */
function strands(len) {
  const g = new THREE.Group();
  const sr = 0.27;
  const core = new THREE.CylinderGeometry(sr, sr, len - 0.3, 8);
  core.rotateZ(-Math.PI / 2);
  core.translate((len - 0.3) / 2, 0, 0);
  g.add(new THREE.Mesh(core, copper));
  for (let k = 0; k < 6; k++) {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const a = (k / 6) * Math.PI * 2 + t * len * 0.55; // lay length ~11 mm
      const rr = 0.54 + 0.35 * Math.pow(t, 4); // splay at the tip
      pts.push(new THREE.Vector3(t * (len - (k % 3) * 0.35), Math.cos(a) * rr, Math.sin(a) * rr));
    }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, sr, 6, false);
    g.add(new THREE.Mesh(geo, copper));
  }
  return g;
}

/** Rounded cut edge of a tube end: a small torus sitting on the rim. */
function cutEdge(rOuter, rInner, mat) {
  const lipR = (rOuter - rInner) / 2;
  return new THREE.Mesh(new THREE.TorusGeometry(rOuter - lipR, lipR, 10, 40), mat);
}

/**
 * Stripped ("dénudé") end: the outer jacket is cut back with a rounded edge, a little
 * grey filler shows inside, and the three insulated conductors fan out, each with its
 * insulation cut cleanly and twisted bare copper beyond. `end` / `T` are the jacket's
 * end point and tangent; R is the jacket radius.
 */
function strippedEnd(end, T, R) {
  const g = new THREE.Group();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), T);
  const wall = 0.75;

  const edge = cutEdge(R, R - wall, jacket);
  edge.quaternion.copy(q);
  edge.position.copy(end);
  g.add(edge);
  // inside of the jacket wall and the filler packed between the conductors
  const inner = new THREE.Mesh(
    new THREE.CylinderGeometry(R - wall, R - wall, 3, 32, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.8, side: THREE.BackSide })
  );
  inner.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), T);
  inner.position.copy(end).addScaledVector(T, -1.5);
  const fill = new THREE.Mesh(new THREE.CircleGeometry(R - wall, 32), filler);
  fill.quaternion.copy(q);
  fill.position.copy(end).addScaledVector(T, -0.8);
  g.add(inner, fill);

  const N = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
  const B = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
  const wr = 1.3; // 1 mm² conductor: ~2.6 mm over the insulation
  const wires = [
    { mat: brown, a: Math.PI / 2, len: 30, lift: 0.8, twist: 0.5 },
    { mat: blue, a: Math.PI / 2 + (2 * Math.PI) / 3, len: 27, lift: 0.2, twist: -0.4 },
    { mat: earth, a: Math.PI / 2 - (2 * Math.PI) / 3, len: 33, lift: -0.6, twist: 0.3 },
  ];
  for (const w of wires) {
    const off = new THREE.Vector3().addScaledVector(N, Math.sin(w.a)).addScaledVector(B, Math.cos(w.a));
    const side = new THREE.Vector3().crossVectors(T, off).normalize();
    const p = (along, spread, bend = 0, sway = 0) =>
      end
        .clone()
        .addScaledVector(T, along)
        .addScaledVector(off, spread)
        .addScaledVector(N, bend)
        .addScaledVector(side, sway);
    // conductors leave the jacket still lying together, then part with a gentle curve
    const wc = new THREE.CatmullRomCurve3([
      p(-2.5, 1.32),
      p(1.5, 1.4),
      p(7, 2.2, 0, w.twist),
      p(w.len * 0.6, 4.2, w.lift * 1.6, w.twist * 2),
      p(w.len, 6, w.lift * 3.2, w.twist * 2.4),
    ]);
    const geo = new THREE.TubeGeometry(wc, 96, wr, 20, false);
    if (w.mat === earth) {
      // stretch the band texture so each yellow band is ~9 mm long
      const uv = geo.attributes.uv;
      const reps = wc.getLength() / 9;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * reps);
    }
    g.add(new THREE.Mesh(geo, w.mat));

    // insulation cut: a rounded rim and the end face, copper coming out of the middle
    const tip = wc.getPointAt(1);
    const tt = wc.getTangentAt(1);
    const tq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), tt);
    const rim = cutEdge(wr, wr - 0.36, w.mat);
    rim.quaternion.copy(tq);
    rim.position.copy(tip);
    const face = new THREE.Mesh(new THREE.RingGeometry(0.75, wr - 0.3, 24), w.mat);
    face.quaternion.copy(tq);
    face.position.copy(tip).addScaledVector(tt, 0.05);
    g.add(rim, face);
    const cu = strands(8);
    cu.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), tt);
    cu.position.copy(tip).addScaledVector(tt, -0.6);
    g.add(cu);
  }
  return g;
}

export function createPowerCord() {
  const group = new THREE.Group();
  group.name = 'powercord';

  const plug = schukoPlug();
  group.add(plug);

  // cord: down from the plug, a 3.5-turn coil, then up to the stripped end
  const pts = [plug.userData.cordStart.clone(), new THREE.Vector3(-28, -72, 0), new THREE.Vector3(-44, -104, -4)];
  const cx = 8, cy = -142, rx = 60, ry = 44;
  const a0 = Math.PI, a1 = 8 * Math.PI;
  const steps = 64;
  for (let i = 1; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const u = i / steps;
    const k = 1 + 0.04 * Math.sin(a * 0.5 + 1.3) - 0.1 * u; // loops not quite identical
    pts.push(
      new THREE.Vector3(
        cx + Math.cos(a) * rx * k,
        cy + Math.sin(a) * ry * k + Math.cos(a * 1.5) * 1.5,
        -18 + 36 * u + Math.sin(a) * 5
      )
    );
  }
  pts.push(new THREE.Vector3(66, -120, 20), new THREE.Vector3(70, -98, 18), new THREE.Vector3(72, -80, 15));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 1400, 3.3, 16, false), jacket));

  group.add(strippedEnd(curve.getPointAt(1), curve.getTangentAt(1), 3.3));

  group.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return group;
}
