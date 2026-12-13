import * as THREE from 'three';
import { mats } from '../materials.js';
import { canvasTexture } from '../textures.js';
import { usbAEnd } from './connectors.js';

/*
 * wired optical mouse (black). The shell is a lofted parametric surface:
 * plan-view superellipse width, palm hump height profile, and cross-sections
 * that are domed on top with a rounded base edge. Button split lines and the
 * wheel well are carved into the geometry, then darkened with vertex colours.
 * Matte top / glossy flanks come from a roughness map on the surface UVs.
 */

const L = 112;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function profile(u) {
  const e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * u - 1), 2.4)), 1 / 2.4);
  const w = 31 * e * (1 - 0.1 * u) - 2.0 * Math.exp(-(((u - 0.52) / 0.15) ** 2)) * e;
  const bump = Math.exp(-(((u - 0.36) / 0.36) ** 2));
  const h = 36 * Math.pow(e, 0.42) * (0.7 + 0.3 * bump);
  return { w, h };
}

const WHEEL_U = 0.665;

function surface(u, v, out) {
  const { w, h } = profile(u);
  const phi = v * Math.PI * 2;
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  const lat = w * Math.sign(c) * Math.abs(c) ** (2 / 3.4);
  let y;
  if (s >= 0) y = 2.5 + h * Math.abs(s) ** (2 / 3.1);
  else y = 2.5 * (1 - Math.abs(s) ** 0.32);
  out.x = -L / 2 + u * L;
  out.y = y;
  out.z = lat;
  out.w = w;
  out.s = s;
  return out;
}

function buildShell() {
  const NU = 380;
  const NV = 320;
  const pos = new Float32Array((NU + 1) * NV * 3);
  const col = new Float32Array((NU + 1) * NV * 3);
  const uv = new Float32Array((NU + 1) * NV * 2);
  const p = {};
  let o = 0, oc = 0, ou = 0;
  for (let i = 0; i <= NU; i++) {
    const t = i / NU;
    const u = 0.5 - 0.5 * Math.cos(Math.PI * t);
    for (let j = 0; j < NV; j++) {
      const v = j / NV;
      surface(u, v, p);
      const ln = p.w > 0.01 ? p.z / p.w : 0; // -1..1 across
      const top = smooth(0.25, 0.6, p.s);

      // button split lines
      const uB = 0.555 - 0.05 * ln * ln;
      const front = smooth(uB - 0.004, uB + 0.004, u);
      const gCenter = u > uB ? Math.exp(-((p.z / 0.5) ** 2)) : 0;
      const gRear = Math.abs(ln) < 0.84 ? Math.exp(-((((u - uB) * L) / 0.5) ** 2)) : 0;
      const gSide = front * Math.exp(-((((Math.abs(ln) - 0.86) * p.w) / 0.5) ** 2));
      let d = 0.65 * Math.max(gCenter, gRear, gSide) * top;

      // wheel well
      const du = (u - WHEEL_U) * L;
      const well = (1 - smooth(4.2, 5.2, Math.abs(p.z))) * (1 - smooth(7.5, 8.6, Math.abs(du))) * top;
      d += 5 * well;

      const y = p.y - d;
      pos[o++] = p.x;
      pos[o++] = y;
      pos[o++] = p.z;

      const shade = 1 - Math.min(1, d / 0.65) * 0.85;
      const base = 0.045;
      const c = base * shade;
      col[oc++] = c;
      col[oc++] = c;
      col[oc++] = c * 1.08;

      uv[ou++] = u;
      uv[ou++] = v;
    }
  }
  const idx = [];
  for (let i = 0; i < NU; i++) {
    for (let j = 0; j < NV; j++) {
      const a = i * NV + j;
      const b = i * NV + ((j + 1) % NV);
      const c = (i + 1) * NV + j;
      const d = (i + 1) * NV + ((j + 1) % NV);
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function roughnessMap() {
  // v (around the section) on Y: top is soft-touch matte, flanks + base glossy
  return canvasTexture(
    4,
    512,
    (ctx, w, h) => {
      for (let y = 0; y < h; y++) {
        const v = 1 - y / h; // canvas is flipped vs uv
        const s = Math.sin(v * Math.PI * 2);
        const m = smooth(0.42, 0.72, s);
        const r = 0.2 + 0.42 * m;
        const c = Math.round(r * 255);
        ctx.fillStyle = `rgb(${c},${c},${c})`;
        ctx.fillRect(0, y, w, 1);
      }
    },
    { srgb: false }
  );
}

function wheel() {
  const g = new THREE.Group();
  const R = 7.6, W = 5.2;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.4, R - 0.4, W, 64), mats.rubber);
  core.rotation.x = Math.PI / 2;
  g.add(core);
  const n = 34;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, W - 0.6), mats.rubber);
    rib.position.set(Math.cos(a) * (R - 0.15), Math.sin(a) * (R - 0.15), 0);
    rib.rotation.z = a + Math.PI / 2;
    g.add(rib);
  }
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R - 0.45, 0.35, 10, 64), mats.blackGloss);
    rim.position.z = s * (W / 2 - 0.15);
    g.add(rim);
  }
  return g;
}

export function createMouse() {
  const group = new THREE.Group();
  group.name = 'mouse';

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 1,
    roughnessMap: roughnessMap(),
    clearcoat: 0.45,
    clearcoatRoughness: 0.32,
    specularIntensity: 0.9,
  });
  const shell = new THREE.Mesh(buildShell(), shellMat);
  group.add(shell);

  // scroll wheel seated in the carved well
  const top = surface(WHEEL_U, 0.25, {});
  const wh = wheel();
  wh.position.set(top.x, top.y - 7.6 + 2.6, 0);
  wh.rotation.z = 0.0;
  group.add(wh);
  group.userData.wheel = wh;

  // cable leaving the nose, ending in a USB-A plug
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(L / 2 - 1.5, 7, 0),
    new THREE.Vector3(L / 2 + 8, 6.4, 0),
    new THREE.Vector3(L / 2 + 20, 4.5, -6),
    new THREE.Vector3(L / 2 + 22, 3.5, -24),
    new THREE.Vector3(L / 2 + 8, 3.5, -40),
    new THREE.Vector3(L / 2 - 14, 4, -44),
  ]);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 240, 1.7, 16), mats.rubber);
  group.add(cable);
  const end = usbAEnd({ bootMat: mats.blackGloss });
  const tEnd = curve.getTangentAt(1);
  end.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), tEnd);
  end.position.copy(curve.getPointAt(1));
  group.add(end);
  group.userData.fitTarget = shell;

  group.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return group;
}
