import * as THREE from 'three';

// Physically based materials shared by every product.
// Colours were matched against Digius Link's own product photography.
export const mats = {
  // glossy injection-moulded ABS/PC (charger, flash drive, cable boots)
  whitePlastic: new THREE.MeshPhysicalMaterial({
    color: 0xf1f0f5,
    roughness: 0.3,
    metalness: 0,
    clearcoat: 0.85,
    clearcoatRoughness: 0.09,
    ior: 1.5,
    specularIntensity: 0.7,
    sheen: 0.15,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0xd9ccff),
  }),
  // soft-touch white for the cable jacket (TPE)
  cableJacket: new THREE.MeshPhysicalMaterial({
    color: 0xeeedf2,
    roughness: 0.48,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
    sheen: 0.4,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0xe6dcff),
  }),
  // nickel plated pins / connector shells
  metal: new THREE.MeshPhysicalMaterial({ color: 0xe4e5ea, metalness: 1, roughness: 0.2 }),
  brushedMetal: new THREE.MeshPhysicalMaterial({ color: 0xc9cbd2, metalness: 1, roughness: 0.28 }),
  metalInterior: new THREE.MeshStandardMaterial({ color: 0x8d8f96, metalness: 1, roughness: 0.38, side: THREE.BackSide }),
  darkPlastic: new THREE.MeshStandardMaterial({ color: 0x0f0f12, roughness: 0.55 }),
  cavity: new THREE.MeshBasicMaterial({ color: 0x050407 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xe0b45a, metalness: 1, roughness: 0.22 }),
  // accent blue (USB 3.0 tongue + flash drive end cap)
  blue: new THREE.MeshPhysicalMaterial({ color: 0x1f4fd6, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.12 }),
  blueTongue: new THREE.MeshStandardMaterial({ color: 0x1c46c4, roughness: 0.45 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x1b1b1f, roughness: 0.82 }),
  blackGloss: new THREE.MeshPhysicalMaterial({ color: 0x0c0c0f, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 }),
};

export function decalMaterial(map) {
  return new THREE.MeshStandardMaterial({
    map,
    transparent: true,
    roughness: 0.65,
    metalness: 0,
    envMapIntensity: 0.35,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });
}
