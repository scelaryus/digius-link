import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { STUDIO_BG, buildEnvironment, buildBackdrop, buildFloor, buildStage, blobShadowTexture } from './scene.js';
import { loadProduct } from './products/glb.js';
import { createCable } from './products/cable.js';
import { createPowerCord } from './products/powercord.js';

const PRODUCTS = [
  {
    make: () => loadProduct('/models/charger-18w.glb'),
    cat: 'Manufacturation',
    name: 'Chargeurs USB',
    size: 1.95,
    pose: [0.1, 0, -0.16],
    spin: 0.55,
  },
  {
    make: () => loadProduct('/models/flashdrive-3-0.glb'),
    cat: 'Manufacturation',
    name: 'Clés USB',
    size: 2.0,
    pose: [0.35, 0, 0.2],
    spin: 0.45,
  },
  {
    make: () => loadProduct('/models/mouse-a1-wired.glb'),
    cat: 'Manufacturation',
    name: 'Souris',
    size: 2.05,
    pose: [0.42, 0, 0.08],
    spin: 0.4,
  },
  {
    // the faceted "mosaic" charger: modelled standing up, pins on top
    make: () => loadProduct('/models/charger-12w.glb'),
    cat: 'Manufacturation',
    name: 'Chargeurs USB',
    size: 1.75,
    pose: [0.12, 0, 0.06],
    spin: 0.5,
  },
  {
    make: createCable,
    cat: 'Manufacturation',
    name: 'Câbles USB',
    size: 2.1,
    pose: [0.2, 0, 0.1],
    spin: 0.4,
  },
  {
    make: createPowerCord,
    cat: 'Manufacturation',
    name: 'Câbles d’alimentation',
    size: 2.2,
    pose: [0.15, 0, 0.05],
    spin: 0.4,
  },
];

const hero = document.querySelector('.hero');
const shaft = document.getElementById('shaft');
const canvas = document.getElementById('stage');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// Phones and tablets get a lighter pipeline: no bloom/post-processing chain, a capped
// pixel ratio and a low-resolution floor reflection.
const LITE = window.matchMedia('(max-width: 900px), (pointer: coarse)').matches;

// ---------------------------------------------------------------- renderer
let renderer;
try {
  // desktop antialiases in the composer's MSAA target; the lite path renders straight to
  // the screen, so it asks for MSAA on the canvas instead (cheap on mobile tiled GPUs)
  renderer = new THREE.WebGLRenderer({ canvas, antialias: LITE, powerPreference: 'high-performance' });
} catch (e) {
  document.getElementById('loader').classList.add('done');
  document.body.classList.add('ready');
  throw e;
}
let DPR = Math.min(window.devicePixelRatio, LITE ? 1.5 : 2);
const MIRROR_RES = LITE ? 0.3 : 0.6;
renderer.setPixelRatio(DPR);
renderer.setSize(hero.clientWidth, hero.clientHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(STUDIO_BG, 0.045);
scene.environment = buildEnvironment(renderer);
scene.environmentIntensity = 1.15;

const camera = new THREE.PerspectiveCamera(30, hero.clientWidth / hero.clientHeight, 0.1, 200);

const backdrop = buildBackdrop();
scene.add(backdrop);
const floor = buildFloor(renderer, { lite: LITE });
scene.add(floor);

// ---------------------------------------------------------------- lights
const key = new THREE.DirectionalLight(0xfbf8ff, 1.7);
key.position.set(-6, 5.5, 3);
scene.add(key, key.target);

const rimViolet = new THREE.SpotLight(0xa855f7, 40, 0, 0.7, 1.0, 2);
rimViolet.position.set(-4.5, 1.5, -3.5);
scene.add(rimViolet, rimViolet.target);

const rimMagenta = new THREE.SpotLight(0xe879f9, 18, 0, 0.7, 1.0, 2);
rimMagenta.position.set(4.6, 1.3, -3.2);
scene.add(rimMagenta, rimMagenta.target);

const under = new THREE.PointLight(0x8b5cf6, 1.2, 6, 2);
const fill = new THREE.DirectionalLight(0xd6ecff, 0.75);
fill.position.set(6, 3, 6);
scene.add(fill);
scene.add(under);

scene.add(new THREE.HemisphereLight(0xb9a8f0, 0x1a0f2e, 0.7));

// ---------------------------------------------------------------- carousel
const carousel = new THREE.Group();
scene.add(carousel);
const stage = buildStage();
scene.add(stage);
stage.visible = false; // no pedestal: the products float on their own
const beam = stage.userData.beam;
stage.remove(beam);
scene.add(beam);
beam.visible = false; // no visible light cone: studio lighting, not a stage spot
const BEAM_LEN = beam.geometry.parameters.height;
const beamSrc = new THREE.Vector3();
const beamDst = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _p = new THREE.Vector3();

const shadowTex = blobShadowTexture();
const N = PRODUCTS.length;
// the product models are GLB files: fetch them all in parallel before building the carousel
const objects = await Promise.all(PRODUCTS.map((def) => def.make()));
const items = PRODUCTS.map((def, i) => {
  const obj = objects[i];
  const slot = new THREE.Group();
  const spinner = new THREE.Group();
  const pose = new THREE.Group();
  pose.rotation.set(...def.pose);

  // fit + centre the model on its own pivot
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj.userData.fitTarget || obj);
  const sz = box.getSize(new THREE.Vector3());
  const ctr = box.getCenter(new THREE.Vector3());
  const s = def.size / Math.max(sz.x, sz.y, sz.z);
  obj.scale.setScalar(s);
  obj.position.copy(ctr).multiplyScalar(-s);

  // slot (position, wobble) -> pose (fixed hero tilt) -> spinner (turntable) -> model
  spinner.add(obj);
  pose.add(spinner);
  slot.add(pose);
  carousel.add(slot);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = 2;
  scene.add(shadow);

  return { def, obj, slot, spinner, shadow, phase: i * 1.7, spinAngle: i * 0.9 };
});

// ---------------------------------------------------------------- carousel path
// Coverflow-style 3D arc: featured product in front, previous one receding left,
// next one receding right, the rest shrinking away behind. Offsets from the
// featured slot, keyed at k = -2..2 and interpolated with a Catmull-Rom spline.
// Hero product composition: one large featured model in front, the previous and next
// ones smaller and set back on either side, the fourth hidden behind (k = -2 and +2 are
// the same spot so the loop never jumps).
const KEYS = [
  { x: 0, z: -5.5, y: 1.9, s: 0 },
  { x: -2.75, z: -2.4, y: 1.55, s: 0.52 },
  { x: 0, z: 0.7, y: 1.3, s: 1.12 },
  { x: 2.75, z: -2.4, y: 1.25, s: 0.52 },
  { x: 0, z: -5.5, y: 1.9, s: 0 },
];
const KEYS_MOBILE = [
  { x: 0, z: -5, y: 1.9, s: 0 },
  { x: -1.6, z: -2.6, y: 2.0, s: 0.45 },
  { x: 0, z: 0.5, y: 1.3, s: 1.15 },
  { x: 1.6, z: -2.6, y: 1.8, s: 0.45 },
  { x: 0, z: -5, y: 1.9, s: 0 },
];
const _cr = (p0, p1, p2, p3, f) =>
  0.5 * (2 * p1 + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f);
const _out = { x: 0, y: 0, z: 0, s: 0 };
function sampleKeys(keys, k) {
  const u = THREE.MathUtils.clamp(k + 2, 0, 4);
  const seg = Math.min(3, Math.floor(u));
  const f = u - seg;
  const a = keys[Math.max(0, seg - 1)], b = keys[seg], c = keys[seg + 1], d = keys[Math.min(4, seg + 2)];
  for (const key of ['x', 'y', 'z', 's']) _out[key] = _cr(a[key], b[key], c[key], d[key], f);
  _out.s = Math.max(0, _out.s);
  return _out;
}

// ---------------------------------------------------------------- layout
const layout = { mobile: false, cx: 1.75, frontZ: 0.6, camPos: new THREE.Vector3(), look: new THREE.Vector3() };
let lastW = 0, lastH = 0;
function applyLayout(force) {
  const w = hero.clientWidth;
  const h = hero.clientHeight;
  // Mobile browsers fire "resize" whenever the address bar slides in or out while
  // scrolling. The hero is 100svh, so its size does not change: skip the (expensive)
  // reallocation of every render target unless it really did.
  if (force !== true && w === lastW && h === lastH) return;
  lastW = w;
  lastH = h;
  const mobile = w < 900;
  camera.aspect = w / h;
  camera.fov = mobile ? 38 : 30;
  layout.mobile = mobile;
  layout.cx = 0; // centred, Apple-style: the product sits under the headline
  layout.camPos.set(0, mobile ? 2.0 : 1.9, mobile ? 12 : 10.6);
  layout.look.set(0, 1.4, 0);
  // straight-on view; the image is shifted up so the product owns the upper part of the
  // screen and the copy sits below it
  camera.setViewOffset(w, h, 0, h * (mobile ? 0.09 : 0.18), w, h);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(DPR);
  renderer.setSize(w, h, false);
  if (composer) {
    composer.setSize(w, h);
    bloom.setSize(w, h);
  }
  const mirror = floor.userData.mirror;
  mirror.getRenderTarget().setSize(Math.round(w * DPR * MIRROR_RES), Math.round(h * DPR * MIRROR_RES));
}

// ---------------------------------------------------------------- post
// The bloom is very subtle (strength 0.06) but costs a dozen full-screen passes: desktop only.
let composer = null, bloom = null;
if (!LITE) {
  const rt = new THREE.WebGLRenderTarget(hero.clientWidth * DPR, hero.clientHeight * DPR, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(DPR);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(hero.clientWidth, hero.clientHeight), 0.06, 0.3, 1.6);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
}
applyLayout(true);
window.addEventListener('resize', applyLayout);

let target = 0; // continuous carousel index
let current = target; // eased index
let shown = -1;

const AUTOPLAY = 6000;
let autoT = 0;
let hovering = false;
function go(step) {
  target = Math.round(target) + step;
  autoT = 0;
}
window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') go(1);
  if (e.key === 'ArrowLeft') go(-1);
});

// pointer: parallax + drag to rotate
const pointer = new THREE.Vector2();
const pointerEased = new THREE.Vector2();
let drag = null;
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
  if (drag) {
    const dx = e.clientX - drag.x;
    target = drag.start - dx / 260;
    autoT = 0;
  }
});
canvas.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, start: target };
  canvas.setPointerCapture(e.pointerId);
  canvas.classList.add('dragging');
});
const endDrag = () => {
  if (!drag) return;
  drag = null;
  target = Math.round(target);
  canvas.classList.remove('dragging');
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
hero.addEventListener('pointerenter', () => (hovering = true));
hero.addEventListener('pointerleave', () => {
  hovering = false;
  pointer.set(0, 0);
});

// ---------------------------------------------------------------- loop
const timer = new THREE.Timer();
let intro = 0;
const tmp = new THREE.Vector3();
let visible = true;
new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(hero);

// Freeze the 3D as soon as the page starts scrolling: rendering the scene while the first
// sheet slides over it saturates the GPU and both stutter. The canvas keeps showing its
// last frame, and the animation resumes where it stopped once back at the top.
const PAUSE_AT = 0.02; // hero progress (0 = top, 1 = fully covered), ~18px of scroll
let clock = 0; // animation time: only advances while rendering

function frame(now) {
  requestAnimationFrame(frame);
  timer.update(now);
  if (!visible || (window.__heroProgress || 0) > PAUSE_AT) {
    return;
  }
  const rawDt = timer.getDelta();
  watchPerf(rawDt);
  draw(Math.min(rawDt, 1 / 20));
}

/** Advances the scene by dt seconds and renders it. dt = 0 draws the current state. */
function draw(dt) {
  clock += dt;
  const t = clock;
  intro = Math.min(1, t / 2.6);
  const introE = 1 - Math.pow(1 - intro, 4);

  // autoplay
  if (!drag && !reduceMotion) {
    autoT += dt * 1000 * (hovering ? 0.35 : 1);
    if (autoT > AUTOPLAY) go(1);
  }

  // ease carousel
  current += (target - current) * (1 - Math.exp(-dt * (drag ? 14 : 3.6)));

  const front = tmp.set(layout.cx, 0, layout.frontZ);
  stage.position.copy(front);
  under.position.set(front.x, 0.35, front.z);
  rimViolet.target.position.set(front.x, 1.2, front.z);
  rimMagenta.target.position.set(front.x, 1.2, front.z);

  const keys = layout.mobile ? KEYS_MOBILE : KEYS;
  items.forEach((it, i) => {
    // signed offset from the featured slot, wrapped to (-N/2, N/2]
    let k = (((i - current) % N) + N) % N;
    if (k > N / 2) k -= N;
    const p = sampleKeys(keys, k);
    const fr = Math.max(0, 1 - Math.abs(k)); // 1 when featured
    const bob = Math.sin(t * 1.1 + it.phase) * 0.06 * (0.5 + fr);
    const rise = (1 - introE) * (1.6 + i * 0.35);
    const x = front.x + p.x;
    const z = front.z + p.z;
    it.slot.position.set(x, p.y + bob - rise, z);
    const sc = p.s * (0.55 + 0.45 * introE);
    it.slot.scale.setScalar(Math.max(sc, 1e-4));
    it.slot.visible = sc > 0.01;
    it.slot.rotation.x = Math.sin(t * 0.7 + it.phase) * 0.05;
    it.slot.rotation.z = Math.cos(t * 0.55 + it.phase) * 0.04;

    it.spinAngle += dt * it.def.spin * (reduceMotion ? 0 : 1) * (0.6 + 0.4 * fr);
    it.spinner.rotation.y = it.spinAngle + k * 0.6;

    it.shadow.visible = it.slot.visible;
    it.shadow.position.set(x, 0.008, z);
    it.shadow.scale.setScalar(sc * (1.2 - (p.y - 1) * 0.3));
    it.shadow.material.opacity = Math.min(1, p.s * 1.4) * (0.35 + 0.4 * fr) * introE;
  });

  // stage glow pulses
  const s = stage.userData;
  s.ring.material.color.setRGB(0.75, 0.45, 1.5);
  s.ring.scale.setScalar(0.92 + 0.08 * introE);
  s.ring2.rotation.z = t * 0.2;
  s.pool.material.opacity = introE * 0.35;
  beam.material.uniforms.uTime.value = t;
  beam.material.uniforms.uIntensity.value = introE;
  backdrop.material.uniforms.uTime.value = t;

  // camera: intro dolly + pointer parallax
  pointerEased.lerp(pointer, 1 - Math.exp(-dt * 3));
  const cp = layout.camPos;
  camera.position.set(
    cp.x + pointerEased.x * 0.55,
    cp.y + pointerEased.y * 0.3 + (1 - introE) * 0.6,
    cp.z + (1 - introE) * 3.5
  );
  camera.lookAt(layout.look.x + pointerEased.x * 0.12, layout.look.y, layout.look.z);
  backdrop.position.copy(camera.position);
  backdrop.material.uniforms.uGlowDir.value
    .set(front.x - 1.4, 2.2, front.z - 6)
    .sub(camera.position)
    .normalize();

  // raking light: from upper-left, across the headline, onto the featured product
  const mobile = layout.cx === 0;
  beamSrc.set(front.x + (mobile ? -3.2 : -7.2), mobile ? 7.4 : 4.9, front.z + (mobile ? -1.5 : -2.2));
  beamDst.set(front.x, 0.05, front.z);
  _dir.subVectors(beamSrc, beamDst);
  const len = _dir.length();
  beam.position.addVectors(beamSrc, beamDst).multiplyScalar(0.5);
  beam.quaternion.setFromUnitVectors(_up, _dir.normalize());
  beam.scale.set(1, len / BEAM_LEN, 1);
  key.position.set(front.x - 4, 6.5, front.z + 7);
  key.target.position.set(front.x, 1.1, front.z);

  if (composer) composer.render(dt);
  else renderer.render(scene, camera);

  // project the beam to screen so the CSS shaft lights the title in the same direction
  // (the shaft is currently hidden in CSS: skip the per-frame style writes entirely)
  if (!shaftOn) return;
  const w = hero.clientWidth, h = hero.clientHeight;
  _p.copy(beamSrc).project(camera);
  const sx = ((_p.x + 1) / 2) * w, sy = ((1 - _p.y) / 2) * h;
  _p.copy(beamDst).setY(1.1).project(camera);
  const tx = ((_p.x + 1) / 2) * w, ty = ((1 - _p.y) / 2) * h;
  shaft.style.setProperty('--sx', sx.toFixed(1) + 'px');
  shaft.style.setProperty('--sy', sy.toFixed(1) + 'px');
  shaft.style.setProperty('--ang', Math.atan2(ty - sy, tx - sx).toFixed(4) + 'rad');
  shaft.style.setProperty('--len', Math.hypot(tx - sx, ty - sy).toFixed(1) + 'px');
  shaft.style.setProperty('--wid', (h * (mobile ? 0.5 : 0.78)).toFixed(1) + 'px');
}

// Adaptive quality: if a device still cannot hold ~40 fps, step down once (drop the
// floor reflection and render at 1x), then stop measuring.
const shaftOn = getComputedStyle(shaft).display !== 'none';
const perf = { frames: 0, time: 0, done: false };
function watchPerf(rawDt) {
  if (perf.done || rawDt > 0.25) return; // ignore tab switches / long pauses
  perf.frames++;
  perf.time += rawDt;
  if (perf.frames < 90) return;
  perf.done = true;
  if (perf.time / perf.frames > 1 / 40) {
    floor.userData.mirror.visible = false;
    DPR = 1;
    applyLayout(true);
  }
}

// ---------------------------------------------------------------- go
// compile every shader and upload every model texture before revealing, so the intro
// animation does not stutter on its first frames
scene.traverse((o) => {
  if (!o.isMesh) return;
  for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
    for (const v of Object.values(m)) if (v && v.isTexture) renderer.initTexture(v);
  }
});
await renderer.compileAsync(scene, camera);
// The post-processing passes draw full-screen quads with their own shaders, which the
// scene compile above never sees: compile those too, off the main thread where supported.
if (composer) {
  const passScene = new THREE.Scene();
  const quad = new THREE.PlaneGeometry(2, 2);
  const addMat = (m) => m && m.isMaterial && passScene.add(new THREE.Mesh(quad, m));
  for (const pass of [...composer.passes, composer.copyPass]) {
    for (const v of Object.values(pass)) {
      if (Array.isArray(v)) v.forEach(addMat);
      else addMat(v);
    }
  }
  await renderer.compileAsync(passScene, camera);
}
// One full frame behind the loader, laid out exactly like the first frame of the intro
// (not the raw scene, where every product still sits at the origin): anything still
// unprepared is paid for here, and the fading loader uncovers a correct picture.
draw(0);
requestAnimationFrame(() => {
  document.getElementById('loader').classList.add('done');
  document.body.classList.add('ready');
  timer.reset();
  requestAnimationFrame(frame);
});
