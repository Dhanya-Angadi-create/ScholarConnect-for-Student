import * as THREE from 'three';
import type { SanctuaryMoodPreset } from '../lib/firestoreSync';
import type { ScholarshipItem } from '../types/scholarship';

export interface MoodPalette {
  id: SanctuaryMoodPreset;
  label: string;
  skyHex: number;
  fogDensity: number;
  keyColor: number;
  keyIntensity: number;
  keyPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  lanternEmissive: number;
  lanternIntensity: number;
}

export const MOOD_PALETTES: Record<SanctuaryMoodPreset, MoodPalette> = {
  golden_campus: {
    id: 'golden_campus',
    label: 'Golden Campus',
    skyHex: 0xdfe9f5,
    fogDensity: 0.014,
    keyColor: 0xfff0d4,
    keyIntensity: 2.3,
    keyPos: [18, 26, 16],
    hemiSky: 0x9ac2ff,
    hemiGround: 0x5c4f3d,
    hemiIntensity: 0.85,
    rimColor: 0x89b4ff,
    lanternEmissive: 0xffb347,
    lanternIntensity: 0.45,
  },
  evening_observatory: {
    id: 'evening_observatory',
    label: 'Evening Observatory',
    skyHex: 0x0f182b,
    fogDensity: 0.018,
    keyColor: 0xc2d7ff,
    keyIntensity: 1.55,
    keyPos: [-16, 24, 14],
    hemiSky: 0x3b5998,
    hemiGround: 0x1a1d28,
    hemiIntensity: 0.75,
    rimColor: 0x7c8cff,
    lanternEmissive: 0xffb84d,
    lanternIntensity: 1.9,
  },
  dawn_courtyard: {
    id: 'dawn_courtyard',
    label: 'Dawn Courtyard',
    skyHex: 0xf4dfd7,
    fogDensity: 0.015,
    keyColor: 0xffd7ba,
    keyIntensity: 2.0,
    keyPos: [22, 16, -12],
    hemiSky: 0xb7c9f2,
    hemiGround: 0x4d413b,
    hemiIntensity: 0.9,
    rimColor: 0xffb5a7,
    lanternEmissive: 0xffca7a,
    lanternIntensity: 0.8,
  },
};

export function createRadialShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(10, 15, 28, 0.78)');
  grad.addColorStop(0.55, 'rgba(10, 15, 28, 0.34)');
  grad.addColorStop(1, 'rgba(10, 15, 28, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCourtyardStoneTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c8c0b4';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concentric paving rings and stone grain
  ctx.strokeStyle = 'rgba(72, 65, 58, 0.22)';
  ctx.lineWidth = 2;
  for (let r = 48; r <= 240; r += 48) {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * 48, 256 + Math.sin(a) * 48);
    ctx.lineTo(256 + Math.cos(a) * 250, 256 + Math.sin(a) * 250);
    ctx.stroke();
  }

  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(30,28,24,0.06)';
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createObservatoryPavilion(
  isSoftwareGl: boolean,
  shadowTex: THREE.CanvasTexture
): { group: THREE.Group; disposables: Array<{ dispose: () => void }> } {
  const disposables: Array<{ dispose: () => void }> = [];
  const group = new THREE.Group();
  group.name = 'ObservatoryPavilion';

  // Materials with clear roughness/metalness contrast (>= 0.25 delta)
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xe7e1d6,
    roughness: 0.84,
    metalness: 0.05,
  });
  const slateMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.65,
    metalness: 0.12,
  });
  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd4a853,
    metalness: 0.92,
    roughness: 0.18,
    anisotropy: 0.75,
  });
  const oculusGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbe4ff,
    metalness: 0.0,
    roughness: 0.08,
    transmission: isSoftwareGl ? 0 : 0.9,
    transparent: true,
    opacity: isSoftwareGl ? 0.38 : 1.0,
    ior: 1.52,
    thickness: 0.7,
    clearcoat: 1.0,
    depthWrite: false,
  });
  disposables.push(stoneMat, slateMat, brassMat, oculusGlassMat);

  // 1. Grounded radial contact shadow beneath pavilion
  const shadowGeo = new THREE.PlaneGeometry(16, 16);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  group.add(shadowPlane);
  disposables.push(shadowGeo, shadowMat);

  // 2. Stepped Octagonal Extruded Plinth Base (bottom flush at y=0)
  const octShape = new THREE.Shape();
  const radius = 5.4;
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) octShape.moveTo(x, y);
    else octShape.lineTo(x, y);
  }
  octShape.closePath();

  const lowerPlinthGeo = new THREE.ExtrudeGeometry(octShape, {
    depth: 0.38,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  lowerPlinthGeo.rotateX(-Math.PI / 2);
  lowerPlinthGeo.translate(0, 0.06, 0);
  const lowerPlinth = new THREE.Mesh(lowerPlinthGeo, slateMat);
  lowerPlinth.castShadow = true;
  lowerPlinth.receiveShadow = true;
  group.add(lowerPlinth);
  disposables.push(lowerPlinthGeo);

  const upperDeckGeo = new THREE.CylinderGeometry(4.65, 4.9, 0.28, 8);
  const upperDeck = new THREE.Mesh(upperDeckGeo, stoneMat);
  upperDeck.position.y = 0.56;
  upperDeck.castShadow = true;
  upperDeck.receiveShadow = true;
  group.add(upperDeck);
  disposables.push(upperDeckGeo);

  // 3. Eight Fluted Perimeter Columns + Bases + Brass Capitals
  const colShaftGeo = new THREE.CylinderGeometry(0.18, 0.22, 3.3, 12);
  const colBaseGeo = new THREE.CylinderGeometry(0.28, 0.32, 0.22, 8);
  const colCapGeo = new THREE.CylinderGeometry(0.32, 0.2, 0.2, 8);
  disposables.push(colShaftGeo, colBaseGeo, colCapGeo);

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const cx = Math.cos(angle) * 4.1;
    const cz = Math.sin(angle) * 4.1;

    const base = new THREE.Mesh(colBaseGeo, slateMat);
    base.position.set(cx, 0.81, cz);
    base.castShadow = true;
    group.add(base);

    const shaft = new THREE.Mesh(colShaftGeo, stoneMat);
    shaft.position.set(cx, 2.57, cz);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    group.add(shaft);

    const cap = new THREE.Mesh(colCapGeo, brassMat);
    cap.position.set(cx, 4.32, cz);
    cap.castShadow = true;
    group.add(cap);
  }

  // 4. Entablature Ring & Brushed Brass Cornice Trim
  const entablatureGeo = new THREE.TorusGeometry(4.1, 0.22, 12, 32);
  entablatureGeo.rotateX(Math.PI / 2);
  const entablature = new THREE.Mesh(entablatureGeo, stoneMat);
  entablature.position.y = 4.55;
  entablature.castShadow = true;
  group.add(entablature);

  const brassRingGeo = new THREE.TorusGeometry(4.32, 0.06, 12, 48);
  brassRingGeo.rotateX(Math.PI / 2);
  const brassRing = new THREE.Mesh(brassRingGeo, brassMat);
  brassRing.position.y = 4.64;
  group.add(brassRing);
  disposables.push(entablatureGeo, brassRingGeo);

  // 5. Ribbed Lathe Observatory Dome + Meridian Arches + Oculus Glass Crown
  const domePoints = [
    new THREE.Vector2(4.05, 0.0),
    new THREE.Vector2(3.85, 0.75),
    new THREE.Vector2(3.25, 1.55),
    new THREE.Vector2(2.25, 2.2),
    new THREE.Vector2(1.15, 2.55),
  ];
  const domeGeo = new THREE.LatheGeometry(domePoints, 32);
  const domeShellMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a5f,
    roughness: 0.42,
    metalness: 0.35,
    side: THREE.DoubleSide,
  });
  const domeMesh = new THREE.Mesh(domeGeo, domeShellMat);
  domeMesh.position.y = 4.65;
  domeMesh.castShadow = true;
  group.add(domeMesh);
  disposables.push(domeGeo, domeShellMat);

  // Brass meridian ribs on dome
  const ribCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(4.08, 4.65, 0),
    new THREE.Vector3(3.4, 6.1, 0),
    new THREE.Vector3(1.25, 7.22, 0),
  ]);
  const ribGeo = new THREE.TubeGeometry(ribCurve, 20, 0.055, 8, false);
  disposables.push(ribGeo);
  for (let i = 0; i < 8; i++) {
    const rib = new THREE.Mesh(ribGeo, brassMat);
    rib.rotation.y = (i / 8) * Math.PI * 2;
    group.add(rib);
  }

  // Oculus glass crown + finial ring
  const oculusGeo = new THREE.SphereGeometry(1.18, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.45);
  const oculus = new THREE.Mesh(oculusGeo, oculusGlassMat);
  oculus.position.y = 6.9;
  oculus.renderOrder = 2;
  group.add(oculus);

  const oculusRingGeo = new THREE.TorusGeometry(1.16, 0.06, 12, 32);
  oculusRingGeo.rotateX(Math.PI / 2);
  const oculusRing = new THREE.Mesh(oculusRingGeo, brassMat);
  oculusRing.position.y = 7.22;
  group.add(oculusRing);
  disposables.push(oculusGeo, oculusRingGeo);

  return { group, disposables };
}

export function createArmillaryMonument(isSoftwareGl: boolean): {
  group: THREE.Group;
  rings: THREE.Mesh[];
  coreMesh: THREE.Mesh;
  disposables: Array<{ dispose: () => void }>;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const group = new THREE.Group();
  group.name = 'ArmillaryMonument';
  group.position.set(0, 0.7, 0);

  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xf1ece1,
    roughness: 0.72,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9ad56,
    metalness: 0.94,
    roughness: 0.16,
    anisotropy: 0.8,
  });
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b82f6,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.45,
    roughness: 0.1,
    metalness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.85,
    transparent: true,
    opacity: isSoftwareGl ? 0.82 : 1.0,
    ior: 1.75,
    thickness: 0.9,
    clearcoat: 1.0,
  });
  disposables.push(marbleMat, brassMat, crystalMat);

  // Turned pedestal (bottom-center flush at local y=0)
  const pedPoints = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.75, 0),
    new THREE.Vector2(0.75, 0.18),
    new THREE.Vector2(0.55, 0.35),
    new THREE.Vector2(0.45, 1.05),
    new THREE.Vector2(0.62, 1.22),
    new THREE.Vector2(0, 1.22),
  ];
  const pedGeo = new THREE.LatheGeometry(pedPoints, 24);
  const pedMesh = new THREE.Mesh(pedGeo, marbleMat);
  pedMesh.castShadow = true;
  pedMesh.receiveShadow = true;
  group.add(pedMesh);

  const cradleGeo = new THREE.TorusGeometry(0.68, 0.045, 10, 32, Math.PI);
  cradleGeo.rotateZ(Math.PI);
  const cradleMesh = new THREE.Mesh(cradleGeo, brassMat);
  cradleMesh.position.y = 2.05;
  group.add(cradleMesh);

  const rings: THREE.Mesh[] = [];
  const ringRadii = [1.05, 0.88, 0.7];
  ringRadii.forEach((r, idx) => {
    const rGeo = new THREE.TorusGeometry(r, 0.032, 12, 48);
    const rMesh = new THREE.Mesh(rGeo, brassMat);
    rMesh.position.y = 2.25;
    rMesh.rotation.set(idx * 0.55, idx * 0.7, idx * 0.35);
    rMesh.castShadow = true;
    group.add(rMesh);
    rings.push(rMesh);
    disposables.push(rGeo);
  });

  const coreGeo = new THREE.OctahedronGeometry(0.34, 0);
  const coreMesh = new THREE.Mesh(coreGeo, crystalMat);
  coreMesh.position.y = 2.25;
  group.add(coreMesh);
  disposables.push(pedGeo, cradleGeo, coreGeo);

  return { group, rings, coreMesh, disposables };
}

function getCategoryAccent(category: string): number {
  if (category === 'Need-Based') return 0x10b981;
  if (category === 'Government') return 0xf59e0b;
  if (category === 'Course-Specific') return 0x8b5cf6;
  return 0x2563eb;
}

export interface BeaconNode {
  group: THREE.Group;
  crystal: THREE.Mesh;
  halo: THREE.Mesh;
  hitProxy: THREE.Mesh;
  scholarship: ScholarshipItem;
  baseY: number;
  phase: number;
}

export function createScholarshipBeacons(
  scholarships: ScholarshipItem[],
  shadowTex: THREE.CanvasTexture,
  isSoftwareGl: boolean
): {
  beacons: BeaconNode[];
  container: THREE.Group;
  disposables: Array<{ dispose: () => void }>;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const container = new THREE.Group();
  const beacons: BeaconNode[] = [];

  const subset = scholarships.slice(0, 8);
  const slateMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.72,
    metalness: 0.14,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a853,
    roughness: 0.22,
    metalness: 0.9,
  });
  const shadowGeo = new THREE.PlaneGeometry(2.2, 2.2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const pedGeo = new THREE.CylinderGeometry(0.46, 0.56, 1.05, 6);
  const collarGeo = new THREE.TorusGeometry(0.47, 0.04, 10, 24);
  collarGeo.rotateX(Math.PI / 2);
  const crystalGeo = new THREE.OctahedronGeometry(0.36, 0);
  const haloGeo = new THREE.TorusGeometry(0.56, 0.025, 10, 32);
  haloGeo.rotateX(Math.PI / 2);
  const hitGeo = new THREE.BoxGeometry(1.3, 2.5, 1.3);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  disposables.push(
    slateMat,
    brassMat,
    shadowGeo,
    shadowMat,
    pedGeo,
    collarGeo,
    crystalGeo,
    haloGeo,
    hitGeo,
    hitMat
  );

  subset.forEach((sch, index) => {
    const angle = (index / Math.max(subset.length, 1)) * Math.PI * 2 + Math.PI / 8;
    const dist = 9.2;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;

    const beaconGroup = new THREE.Group();
    beaconGroup.position.set(x, 0, z);

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    beaconGroup.add(shadow);

    const ped = new THREE.Mesh(pedGeo, slateMat);
    ped.position.y = 0.525;
    ped.castShadow = true;
    ped.receiveShadow = true;
    beaconGroup.add(ped);

    const collar = new THREE.Mesh(collarGeo, brassMat);
    collar.position.y = 1.06;
    beaconGroup.add(collar);

    const accent = getCategoryAccent(sch.category);
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.35,
      roughness: 0.14,
      metalness: 0.1,
      transmission: isSoftwareGl ? 0 : 0.65,
      transparent: true,
      opacity: isSoftwareGl ? 0.88 : 1.0,
      clearcoat: 1.0,
    });
    disposables.push(crystalMat);

    const baseY = 1.72;
    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    crystal.position.y = baseY;
    crystal.scale.set(1, 1.45, 1);
    beaconGroup.add(crystal);

    const halo = new THREE.Mesh(haloGeo, brassMat);
    halo.position.y = 1.72;
    beaconGroup.add(halo);

    // Layer 1 proxy collision mesh for fast raycasting
    const hitProxy = new THREE.Mesh(hitGeo, hitMat);
    hitProxy.position.y = 1.25;
    hitProxy.layers.set(1);
    hitProxy.userData.beaconIndex = index;
    beaconGroup.add(hitProxy);

    container.add(beaconGroup);
    beacons.push({
      group: beaconGroup,
      crystal,
      halo,
      hitProxy,
      scholarship: sch,
      baseY,
      phase: index * 0.85,
    });
  });

  return { beacons, container, disposables };
}

export function createCourtyardInstancedScenery(): {
  group: THREE.Group;
  lanternHeadMat: THREE.MeshStandardMaterial;
  disposables: Array<{ dispose: () => void }>;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const group = new THREE.Group();

  // 1. 64 Instanced Courtyard Stone Pavers (y = 0.025, avoiding coplanar Z-fighting)
  const paverGeo = new THREE.BoxGeometry(1.15, 0.05, 0.62);
  const paverMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
  });
  const paverCount = 64;
  const paverInst = new THREE.InstancedMesh(paverGeo, paverMat, paverCount);
  paverInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < paverCount; i++) {
    const ring = i < 32 ? 6.8 : 11.4;
    const idxInRing = i < 32 ? i : i - 32;
    const angle = (idxInRing / 32) * Math.PI * 2;
    dummy.position.set(Math.cos(angle) * ring, 0.025, Math.sin(angle) * ring);
    dummy.rotation.set(0, -angle, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    paverInst.setMatrixAt(i, dummy.matrix);
    const tint = 0.72 + (i % 5) * 0.03;
    color.setRGB(tint, tint * 0.96, tint * 0.9);
    paverInst.setColorAt(i, color);
  }
  paverInst.instanceMatrix.needsUpdate = true;
  if (paverInst.instanceColor) paverInst.instanceColor.needsUpdate = true;
  paverInst.computeBoundingSphere();
  group.add(paverInst);
  disposables.push(paverGeo, paverMat);

  // 2. 28 Instanced Stylized Courtyard Trees around the natural perimeter
  const trunkPoints = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.28, 0),
    new THREE.Vector2(0.22, 1.4),
    new THREE.Vector2(0.14, 2.8),
    new THREE.Vector2(0, 2.8),
  ];
  const trunkGeo = new THREE.LatheGeometry(trunkPoints, 10);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x5c4633,
    roughness: 0.92,
    metalness: 0.02,
  });
  const crownGeo = new THREE.DodecahedronGeometry(1.45, 1);
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.0,
  });

  const treeCount = 28;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  const crownUpper = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  trunks.castShadow = true;
  crowns.castShadow = true;
  crowns.receiveShadow = true;

  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2 + (i % 2) * 0.08;
    const radius = 16.5 + (i % 3) * 2.8;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const s = 0.85 + ((i * 37) % 30) / 100; // +-15% scale variation

    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, 2.9 * s, z);
    dummy.scale.set(s * 1.1, s * 0.9, s * 1.1);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x + 0.35 * s, 3.8 * s, z - 0.25 * s);
    dummy.scale.set(s * 0.72, s * 0.72, s * 0.72);
    dummy.updateMatrix();
    crownUpper.setMatrixAt(i, dummy.matrix);

    const gShift = 0.42 + ((i * 19) % 16) / 100;
    color.setRGB(0.22, gShift, 0.24);
    crowns.setColorAt(i, color);
    color.setRGB(0.26, gShift + 0.05, 0.27);
    crownUpper.setColorAt(i, color);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  crownUpper.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  if (crownUpper.instanceColor) crownUpper.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  crownUpper.computeBoundingSphere();
  group.add(trunks, crowns, crownUpper);
  disposables.push(trunkGeo, trunkMat, crownGeo, crownMat);

  // 3. 24 Instanced Campus Stone Lantern Bollards
  const postGeo = new THREE.CylinderGeometry(0.11, 0.15, 1.05, 8);
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.72,
    metalness: 0.18,
  });
  const headGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.22, 8);
  const lanternHeadMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: 0xffb347,
    emissiveIntensity: 0.5,
    roughness: 0.2,
    metalness: 0.1,
  });

  const lanternCount = 24;
  const posts = new THREE.InstancedMesh(postGeo, postMat, lanternCount);
  const heads = new THREE.InstancedMesh(headGeo, lanternHeadMat, lanternCount);
  posts.castShadow = true;

  for (let i = 0; i < lanternCount; i++) {
    const angle = (i / lanternCount) * Math.PI * 2;
    const radius = 12.8;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    dummy.position.set(x, 0.525, z);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, 1.15, z);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
  }
  posts.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  posts.computeBoundingSphere();
  heads.computeBoundingSphere();
  group.add(posts, heads);
  disposables.push(postGeo, postMat, headGeo);

  // 4. Natural Outdoor Perimeter Rolling Hill Ring (avoids floating box walls)
  const hillGeo = new THREE.TorusGeometry(32, 4.2, 12, 48);
  hillGeo.rotateX(Math.PI / 2);
  const hillMat = new THREE.MeshStandardMaterial({
    color: 0x4b6043,
    roughness: 0.94,
    metalness: 0.0,
  });
  const hillMesh = new THREE.Mesh(hillGeo, hillMat);
  hillMesh.position.y = -1.6;
  hillMesh.receiveShadow = true;
  group.add(hillMesh);
  disposables.push(hillGeo, hillMat);

  return { group, lanternHeadMat, disposables };
}
