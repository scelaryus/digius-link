import * as THREE from 'three';
import { mats, decalMaterial } from '../materials.js';
import { canvasTexture, drawCE, drawBin } from '../textures.js';

/*
 * USB wall charger, modelled in millimetres from the Digius Link product photo:
 *  - glossy white body with a diamond (pyramid) quilted pattern
 *  - tapered shoulder into a smooth neck
 *  - Europlug face with 2 nickel pins + insulated sleeves and printed markings
 *  - dual USB-A outputs on the base
 *
 * The shell is one watertight parametric surface: every row is a superellipse
 * re-sampled at constant arc length, so the quilt can be displaced along the
 * true surface normal with perfectly regular diamonds that wrap around seamlessly.
 */

const H = 56; // shell height
const FB = 3.2; // bottom fillet radius
const FT = 2.4; // top fillet radius
const QUILT_CELLS = 16; // diamonds around the perimeter
const QUILT_AMP = 1.35; // pyramid height (mm)

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const tri = (x) => 1 - 2 * Math.abs(x - Math.floor(x) - 0.5);

function sectionParams(y) {
  const t = smooth(38.5, 47.5, y);
  let a = lerp(19, 15, t);
  let b = lerp(14, 11, t);
  const n = lerp(5.2, 4.2, t);
  if (y < FB) {
    const k = FB - Math.sqrt(Math.max(0, FB * FB - (FB - y) ** 2));
    a -= k;
    b -= k;
  }
  if (y > H - FT) {
    const d = y - (H - FT);
    const k = FT - Math.sqrt(Math.max(0, FT * FT - d * d));
    a -= k;
    b -= k;
  }
  return { a, b, n };
}

const DENSE = 2048;
const _px = new Float64Array(DENSE + 1);
const _pz = new Float64Array(DENSE + 1);
const _cum = new Float64Array(DENSE + 1);

/** Superellipse resampled to N points at constant arc length (+ outward normals). */
function sampleSection(a, b, n, N) {
  const e = 2 / n;
  for (let i = 0; i <= DENSE; i++) {
    const th = (i / DENSE) * Math.PI * 2;
    const c = Math.cos(th);
    const s = Math.sin(th);
    _px[i] = a * Math.sign(c) * Math.abs(c) ** e;
    _pz[i] = b * Math.sign(s) * Math.abs(s) ** e;
    _cum[i] = i === 0 ? 0 : _cum[i - 1] + Math.hypot(_px[i] - _px[i - 1], _pz[i] - _pz[i - 1]);
  }
  const per = _cum[DENSE];
  const xs = new Float64Array(N);
  const zs = new Float64Array(N);
  let k = 0;
  for (let j = 0; j < N; j++) {
    const target = (j / N) * per;
    while (k < DENSE - 1 && _cum[k + 1] < target) k++;
    const f = (target - _cum[k]) / Math.max(1e-9, _cum[k + 1] - _cum[k]);
    xs[j] = lerp(_px[k], _px[k + 1], f);
    zs[j] = lerp(_pz[k], _pz[k + 1], f);
  }
  const nx = new Float64Array(N);
  const nz = new Float64Array(N);
  for (let j = 0; j < N; j++) {
    const p = (j - 1 + N) % N;
    const q = (j + 1) % N;
    const tx = xs[q] - xs[p];
    const tz = zs[q] - zs[p];
    const l = Math.hypot(tx, tz) || 1;
    nx[j] = tz / l;
    nz[j] = -tx / l;
  }
  return { xs, zs, nx, nz, per };
}

function buildRows() {
  const ys = [];
  const nb = 26;
  for (let i = 0; i < nb; i++) ys.push(FB * (1 - Math.cos(((i / nb) * Math.PI) / 2)));
  const step = 0.13;
  for (let y = FB; y < H - FT; y += step) ys.push(y);
  const nt = 22;
  for (let i = 0; i <= nt; i++) ys.push(H - FT + FT * Math.sin(((i / nt) * Math.PI) / 2));
  return ys;
}

function buildShell() {
  const N = 540;
  const ys = buildRows();
  const R = ys.length;
  const pos = new Float32Array(R * N * 3);
  const refPer = sampleSection(19, 14, 5.2, N).per;
  const cell = refPer / QUILT_CELLS;
  const qy0 = FB + 1.2;

  let o = 0;
  for (let i = 0; i < R; i++) {
    const y = ys[i];
    const { a, b, n } = sectionParams(y);
    const sec = sampleSection(a, b, n, N);
    const mask = smooth(FB + 0.2, FB + 2.2, y) * (1 - smooth(35.5, 39.2, y));
    const q = (y - qy0) / cell;
    for (let j = 0; j < N; j++) {
      let d = 0;
      if (mask > 0) {
        const p = (j / N) * QUILT_CELLS + 0.5;
        const h = Math.min(tri(p + q), tri(p - q));
        d = QUILT_AMP * Math.pow(h, 0.92) * mask;
      }
      pos[o++] = sec.xs[j] + sec.nx[j] * d;
      pos[o++] = y;
      pos[o++] = sec.zs[j] + sec.nz[j] * d;
    }
  }

  const idx = new Uint32Array((R - 1) * N * 6);
  o = 0;
  for (let i = 0; i < R - 1; i++) {
    for (let j = 0; j < N; j++) {
      const a = i * N + j;
      const b = i * N + ((j + 1) % N);
      const c = (i + 1) * N + j;
      const d = (i + 1) * N + ((j + 1) % N);
      idx[o++] = a; idx[o++] = c; idx[o++] = b;
      idx[o++] = b; idx[o++] = c; idx[o++] = d;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  return g;
}

function capShape(y, flipZ, holes = []) {
  const { a, b, n } = sectionParams(y);
  const sec = sampleSection(a, b, n, 256);
  const shape = new THREE.Shape();
  for (let j = 0; j < 256; j++) {
    const x = sec.xs[j];
    const z = flipZ ? -sec.zs[j] : sec.zs[j];
    if (j === 0) shape.moveTo(x, z);
    else shape.lineTo(x, z);
  }
  shape.closePath();
  for (const h of holes) shape.holes.push(h);
  return shape;
}

function roundedRectPath(cx, cy, w, h, r, path = new THREE.Path()) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r);
  path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h);
  path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r);
  path.quadraticCurveTo(x, y, x + r, y);
  return path;
}

function usbPort(x) {
  const g = new THREE.Group();
  const W = 12.6, T = 5.2, DEPTH = 11;
  const shell = new THREE.Mesh(new THREE.BoxGeometry(W, DEPTH, T), mats.metalInterior);
  shell.position.set(x, DEPTH / 2, 0);
  g.add(shell);
  const tongue = new THREE.Mesh(new THREE.BoxGeometry(11.2, 8.4, 1.9), mats.darkPlastic);
  tongue.position.set(x, DEPTH - 4.2, 1.15);
  g.add(tongue);
  for (let k = 0; k < 4; k++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.5, 0.12), mats.gold);
    c.position.set(x - 3.9 + k * 2.6, DEPTH - 6.2, 1.15 - 0.98);
    g.add(c);
  }
  // spring tabs on the shell
  for (const sx of [-1, 1]) {
    const tab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3, 0.3), mats.brushedMetal);
    tab.position.set(x + sx * 3.2, 2.5, -T / 2 + 0.25);
    g.add(tab);
  }
  return g;
}

function prong(x) {
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(0.001, -1),
    new THREE.Vector2(2.0, -1),
    new THREE.Vector2(2.0, 17.1),
    new THREE.Vector2(1.93, 17.9),
    new THREE.Vector2(1.7, 18.5),
    new THREE.Vector2(1.25, 18.95),
    new THREE.Vector2(0.001, 19.1),
  ];
  const pin = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), mats.metal);
  g.add(pin);
  const sleevePts = [
    new THREE.Vector2(2.75, -0.5),
    new THREE.Vector2(2.75, 0.2),
    new THREE.Vector2(2.08, 1.2),
    new THREE.Vector2(2.08, 10),
    new THREE.Vector2(2.02, 10.08),
    new THREE.Vector2(2.0, 10.1),
  ];
  const sleeve = new THREE.Mesh(new THREE.LatheGeometry(sleevePts, 48), mats.whitePlastic);
  g.add(sleeve);
  g.position.set(x, H, 0);
  // Europlug pins converge very slightly
  g.rotation.z = -Math.sign(x) * 0.012;
  return g;
}

function plugFaceTexture() {
  // decal is 30 x 22 mm, 34 px / mm
  return canvasTexture(1024, 752, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const ink = '#17161b';
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.font = '600 30px Arial, sans-serif';
    ctx.fillText('USB CHARGER  ·  2 × USB-A', w / 2, 300);
    ctx.font = '500 24px Arial, sans-serif';
    ctx.fillText('DIGIUS LINK ALGERIA', w / 2, 400);
    ctx.fillText('Fabriqué en Algérie', w / 2, 436);
    drawCE(ctx, w / 2 - 70, 530, 46, ink);
    drawBin(ctx, w / 2 + 60, 530, 50, ink);
  });
}

export function createCharger() {
  const group = new THREE.Group();
  group.name = 'charger';

  const shell = new THREE.Mesh(buildShell(), mats.whitePlastic);
  group.add(shell);

  // base with two USB-A openings
  const holes = [
    roundedRectPath(-8.2, 0, 12.6, 5.2, 0.5),
    roundedRectPath(8.2, 0, 12.6, 5.2, 0.5),
  ];
  const bottom = new THREE.Mesh(new THREE.ShapeGeometry(capShape(0, false, holes), 1), mats.whitePlastic);
  bottom.rotation.x = Math.PI / 2;
  group.add(bottom);
  group.add(usbPort(-8.2), usbPort(8.2));
  // hidden back wall so nothing shows through the ports
  const plug = new THREE.Mesh(new THREE.BoxGeometry(30, 0.5, 9), mats.cavity);
  plug.position.y = 11.3;
  group.add(plug);

  // Europlug face
  const top = new THREE.Mesh(new THREE.ShapeGeometry(capShape(H, true)), mats.whitePlastic);
  top.rotation.x = -Math.PI / 2;
  top.position.y = H;
  group.add(top);

  const decal = new THREE.Mesh(new THREE.PlaneGeometry(30, 22), decalMaterial(plugFaceTexture()));
  decal.rotation.x = -Math.PI / 2;
  decal.position.y = H + 0.03;
  group.add(decal);

  group.add(prong(-9.5), prong(9.5));

  group.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return group;
}
