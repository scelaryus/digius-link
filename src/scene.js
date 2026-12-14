import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { radialTexture } from './textures.js';

/** HDR studio used only for reflections: softboxes in white, violet and magenta. */
export function buildEnvironment(renderer) {
  const env = new THREE.Scene();
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(24, 12, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.012, 0.006, 0.02), side: THREE.BackSide })
  );
  env.add(room);

  const panel = (w, h, rgb, k, pos, look) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(rgb[0] * k, rgb[1] * k, rgb[2] * k), side: THREE.DoubleSide })
    );
    m.position.set(...pos);
    m.lookAt(...look);
    env.add(m);
  };
  // overhead key softbox (neutral, slightly cool)
  panel(9, 4, [1, 0.97, 1], 2.4, [0, 5.8, 2], [0, 0, 0]);
  // tall violet strip, left
  panel(2.2, 9, [0.48, 0.22, 1], 7, [-11.5, 1, -1], [0, 0, 0]);
  // magenta strip, right/back
  panel(2.2, 9, [0.95, 0.25, 0.85], 5, [11.5, 1, -3], [0, 0, 0]);
  // thin rim strips behind (they draw crisp highlight lines along glossy edges)
  panel(14, 0.5, [0.75, 0.6, 1], 5, [0, 2.6, -11.5], [0, 0, 0]);
  panel(14, 0.25, [1, 1, 1], 4, [0, -0.6, -11.5], [0, 0, 0]);
  // soft front fill
  panel(10, 5, [0.55, 0.45, 0.85], 1.0, [0, 1.5, 11.5], [0, 0, 0]);
  // warm-violet floor bounce
  panel(16, 16, [0.25, 0.08, 0.5], 0.6, [0, -5.8, 0], [0, 0, 0]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(env, 0.035).texture;
  pmrem.dispose();
  return tex;
}

/** Gradient sky dome with a violet glow behind the products. */
// Studio backdrop colour: a violet-tinted black in the site's palette rather than pure black.
// Value is pre tone-mapping, tuned so the rendered pixels match the page's --bg (#0c0818).
export const STUDIO_BG = new THREE.Color(0x1a1527);

export function buildBackdrop() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uGlowDir: { value: new THREE.Vector3(0.2, 0.05, -1).normalize() },
      uTime: { value: 0 },
      uBg: { value: STUDIO_BG },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = normalize(wp.xyz - cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uGlowDir;
      uniform float uTime;
      uniform vec3 uBg;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec3 d = normalize(vDir);
        float g = max(dot(d, normalize(uGlowDir)), 0.0);
        // flat brand-tinted studio: no wash behind the products
        vec3 col = uBg;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 32), mat);
  mesh.renderOrder = -10;
  return mesh;
}

/** Mirror floor dimmed by a radial overlay so reflections fade out with distance. */
export function buildFloor(renderer, { lite = false } = {}) {
  const group = new THREE.Group();
  const dpr = Math.min(window.devicePixelRatio, 2);
  const mirror = new Reflector(new THREE.CircleGeometry(40, 96), {
    clipBias: 0.003,
    multisample: lite ? 0 : 4, // the low-res mobile reflection is soft anyway
    textureWidth: Math.round(window.innerWidth * dpr * 0.6),
    textureHeight: Math.round(window.innerHeight * dpr * 0.6),
    color: 0x8c8c90,
  });
  mirror.rotation.x = -Math.PI / 2;
  group.add(mirror);

  const alpha = radialTexture([
    [0, 'rgb(150,150,150)'],
    [0.18, 'rgb(175,175,175)'],
    [0.42, 'rgb(235,235,235)'],
    [0.62, 'rgb(255,255,255)'],
    [1, 'rgb(255,255,255)'],
  ]);
  const overlay = new THREE.Mesh(
    new THREE.CircleGeometry(40, 96),
    new THREE.MeshStandardMaterial({
      color: STUDIO_BG,
      roughness: 0.6,
      metalness: 0.1,
      transparent: true,
      alphaMap: alpha,
      depthWrite: false,
    })
  );
  overlay.rotation.x = -Math.PI / 2;
  overlay.position.y = 0.003;
  overlay.renderOrder = 1;
  group.add(overlay);
  group.userData.mirror = mirror;
  return group;
}

/** Glowing pedestal ring + soft light pool under the featured product. */
export function buildStage() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.88, 0.011, 16, 160),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.9, 5.5), toneMapped: false })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.02;
  g.add(ring);
  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(1.08, 0.005, 12, 160),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 0.5, 2.6), transparent: true, opacity: 0.6 })
  );
  ring2.rotation.x = Math.PI / 2;
  ring2.position.y = 0.02;
  g.add(ring2);

  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 4),
    new THREE.MeshBasicMaterial({
      map: radialTexture([
        [0, 'rgba(190,120,255,0.55)'],
        [0.35, 'rgba(140,70,255,0.22)'],
        [1, 'rgba(90,30,200,0)'],
      ], 256, true),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.012;
  pool.renderOrder = 2;
  g.add(pool);

  // volumetric light cone from above
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uIntensity: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uIntensity;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
        // even along the length, softened where it meets the floor and at the source
        float fall = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.7, vUv.y) * (0.75 + 0.25 * vUv.y);
        // slow volumetric striations drifting along the cone
        float streak = 0.85 + 0.15 * sin(vUv.x * 40.0 + uTime * 0.35) * sin(vUv.x * 17.0 - uTime * 0.22);
        vec3 c = mix(vec3(0.55, 0.3, 1.0), vec3(0.88, 0.8, 1.0), vUv.y);
        gl_FragColor = vec4(c * edge * fall * 0.075 * streak * uIntensity, 1.0);
      }`,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.35, 7, 64, 1, true), beamMat);
  beam.position.y = 3.5;
  beam.renderOrder = 3;
  g.add(beam);
  g.userData = { ring, ring2, pool, beam };
  return g;
}

export function blobShadowTexture() {
  return radialTexture([
    [0, 'rgba(0,0,0,0.85)'],
    [0.45, 'rgba(0,0,0,0.35)'],
    [1, 'rgba(0,0,0,0)'],
  ], 256, true);
}
