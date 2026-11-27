import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SceneTextures } from './textures';

export interface SirenTowerHandle {
  group: THREE.Group;
  beaconMesh: THREE.Mesh;
  beaconLight: THREE.PointLight;
}

export interface PalmSwayUniforms {
  uTime: { value: number };
  uSwayAmp: { value: number };
}

export interface FirstPersonHandsRig {
  group: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
}

export interface CoastalVillagerActor {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  laneX: number;
  startZ: number;
  speed: number;
  phase: number;
}

export interface CoastalVehicleActor {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  laneX: number;
  startZ: number;
  stallZ: number;
  speed: number;
}

export interface CurlingWaveCrestHandle {
  mesh: THREE.Mesh;
  foamTexture: THREE.CanvasTexture;
}

export function createContactShadowDisc(texture: THREE.CanvasTexture, radiusX: number, radiusZ: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    opacity: 0.45,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.025;
  return mesh;
}

/**
 * Composite Indonesian coastal house / warung (9 parts, bottom-center pivot at y=0).
 */
export function createCoastalWarung(
  textures: SceneTextures,
  wallColorHex = 0xe8dfd1,
  trimColorHex = 0x1d4ed8
): THREE.Group {
  const group = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x8f949a,
    roughness: 0.88,
    metalness: 0.05,
    bumpMap: textures.concreteBump,
    bumpScale: 0.03,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: wallColorHex,
    roughness: 0.82,
    metalness: 0.02,
    bumpMap: textures.concreteBump,
    bumpScale: 0.015,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3d28,
    roughness: 0.72,
    metalness: 0.05,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColorHex,
    roughness: 0.45,
    metalness: 0.12,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.roofTilesAlbedo,
    roughness: 0.65,
    metalness: 0.08,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a5f,
    roughness: 0.15,
    metalness: 0.6,
  });

  // 1. Plinth foundation
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.35, 5.4), concreteMat);
  plinth.position.y = 0.175;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Main stucco body
  const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.8, 4.2), wallMat);
  body.position.set(0, 0.35 + 1.4, -0.3);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // 3. Beveled pitched gable roof (ExtrudeGeometry)
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-3.4, 0);
  roofShape.lineTo(0, 1.55);
  roofShape.lineTo(3.4, 0);
  roofShape.lineTo(3.15, -0.14);
  roofShape.lineTo(0, 1.25);
  roofShape.lineTo(-3.15, -0.14);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 5.5,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -2.75);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.set(0, 3.1, -0.1);
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // 4. Front veranda awning & painted fascia trim
  const awning = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.12, 1.4), trimMat);
  awning.position.set(0, 2.45, 2.25);
  awning.rotation.x = 0.18;
  awning.castShadow = true;
  group.add(awning);

  // 5-6. Veranda timber support pillars
  const pillarGeo = new THREE.CylinderGeometry(0.09, 0.11, 2.25, 10);
  for (const px of [-2.7, 2.7]) {
    const pillar = new THREE.Mesh(pillarGeo, woodMat);
    pillar.position.set(px, 0.35 + 1.125, 2.35);
    pillar.castShadow = true;
    group.add(pillar);
  }

  // 7. Front door jamb + recessed door (clean Z separation from wall face at z=1.80)
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.1, 0.12), woodMat);
  doorFrame.position.set(-1.1, 0.35 + 1.05, 1.87);
  group.add(doorFrame);

  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.95, 0.08), trimMat);
  doorPanel.position.set(-1.1, 0.35 + 0.98, 1.9);
  group.add(doorPanel);

  // 8. Window frame + reflective glass pane
  const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.05, 0.12), woodMat);
  winFrame.position.set(1.25, 1.85, 1.87);
  group.add(winFrame);

  const winPane = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.85, 0.08), glassMat);
  winPane.position.set(1.25, 1.85, 1.9);
  group.add(winPane);

  // 9. Wooden warung bench
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.42, 0.52), woodMat);
  bench.position.set(1.3, 0.35 + 0.21, 2.28);
  bench.castShadow = true;
  group.add(bench);

  group.add(createContactShadowDisc(textures.contactShadow, 4.0, 3.2));
  return group;
}

/**
 * Traditional Indonesian Fishing Boat (Perahu Jukung with outriggers / cadik).
 */
export function createFishingBoat(textures: SceneTextures, accentColor = 0x0284c7): THREE.Group {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.48,
    metalness: 0.08,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.35,
    metalness: 0.15,
  });
  const bambooMat = new THREE.MeshStandardMaterial({
    color: 0xc29b61,
    roughness: 0.78,
    metalness: 0.02,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.75,
    metalness: 0.05,
  });

  // 1. Tapered boat hull using ExtrudeGeometry
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, -2.6);
  hullShape.quadraticCurveTo(0.85, -1.2, 0.78, 0.8);
  hullShape.quadraticCurveTo(0.65, 2.2, 0, 2.8);
  hullShape.quadraticCurveTo(-0.65, 2.2, -0.78, 0.8);
  hullShape.quadraticCurveTo(-0.85, -1.2, 0, -2.6);

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.72,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 0.78;
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // 2. Painted gunwale trim
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.14, 3.4), stripeMat);
  trim.position.set(0, 0.65, 0.1);
  group.add(trim);

  // 3-4. Outrigger crossbeams (cadik)
  const beamGeo = new THREE.CylinderGeometry(0.045, 0.045, 4.2, 8);
  beamGeo.rotateZ(Math.PI / 2);
  for (const bz of [-0.9, 1.0]) {
    const beam = new THREE.Mesh(beamGeo, bambooMat);
    beam.position.set(0, 0.62, bz);
    group.add(beam);
  }

  // 5-6. Twin bamboo outrigger floats
  const floatGeo = new THREE.CylinderGeometry(0.09, 0.09, 4.4, 10);
  floatGeo.rotateX(Math.PI / 2);
  for (const fx of [-2.05, 2.05]) {
    const fl = new THREE.Mesh(floatGeo, bambooMat);
    fl.position.set(fx, 0.18, 0.05);
    fl.castShadow = true;
    group.add(fl);
  }

  // 7. Small sun canopy + mast
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 1.6), roofMat);
  canopy.position.set(0, 1.65, -0.3);
  canopy.castShadow = true;
  group.add(canopy);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.2, 8), bambooMat);
  mast.position.set(0, 1.85, 0.8);
  group.add(mast);

  // 8. Red-white Indonesian coastal pennant
  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.28, 0.52),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 })
  );
  flag.position.set(0, 2.75, 0.55);
  group.add(flag);

  group.add(createContactShadowDisc(textures.contactShadow, 2.3, 3.0));
  return group;
}

/**
 * BMKG Early Warning Siren Tower (Menara Sirine Peringatan Dini Tsunami).
 */
export function createSirenTower(textures: SceneTextures): SirenTowerHandle {
  const group = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    roughness: 0.85,
    metalness: 0.06,
    bumpMap: textures.concreteBump,
    bumpScale: 0.03,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.38,
    metalness: 0.72,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.65,
  });
  const solarMat = new THREE.MeshStandardMaterial({
    color: 0x0f2b5c,
    roughness: 0.18,
    metalness: 0.82,
  });

  // 1. Concrete foundation block
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.7, 1.6), concreteMat);
  base.position.y = 0.35;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // 2. Tapered main steel mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 10.5, 12), steelMat);
  mast.position.y = 0.7 + 5.25;
  mast.castShadow = true;
  group.add(mast);

  // 3. Equipment cabinet
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.1, 0.55), darkMetalMat);
  cabinet.position.set(0, 2.2, 0.35);
  cabinet.castShadow = true;
  group.add(cabinet);

  // 4. Solar panel mounted mid-mast
  const solar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 1.1), solarMat);
  solar.position.set(0, 7.6, 0.45);
  solar.rotation.x = 0.45;
  solar.castShadow = true;
  group.add(solar);

  // 5. Top platform collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.48, 0.25, 16), darkMetalMat);
  collar.position.y = 11.2;
  group.add(collar);

  // 6-9. Four directional LatheGeometry siren horns
  const hornPoints = [
    new THREE.Vector2(0.06, 0),
    new THREE.Vector2(0.09, 0.25),
    new THREE.Vector2(0.28, 0.62),
    new THREE.Vector2(0.26, 0.65),
  ];
  const hornGeo = new THREE.LatheGeometry(hornPoints, 16);
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const horn = new THREE.Mesh(hornGeo, darkMetalMat);
    horn.position.set(Math.sin(angle) * 0.45, 10.7, Math.cos(angle) * 0.45);
    horn.rotation.order = 'YXZ';
    horn.rotation.y = angle;
    horn.rotation.x = Math.PI / 2 + 0.15;
    group.add(horn);
  }

  // 10. Warning beacon dome + point light
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff3b1f,
    emissive: 0xff2200,
    emissiveIntensity: 0.2,
    roughness: 0.2,
    metalness: 0.1,
  });
  const beaconMesh = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), beaconMat);
  beaconMesh.position.y = 11.58;
  group.add(beaconMesh);

  const beaconLight = new THREE.PointLight(0xff3311, 0, 26, 1.8);
  beaconLight.position.y = 11.7;
  group.add(beaconLight);

  group.add(createContactShadowDisc(textures.contactShadow, 1.3, 1.3));
  return { group, beaconMesh, beaconLight };
}

/**
 * Indonesian Evacuation Route Signpost (Rambu Jalur Evakuasi Tsunami).
 */
export function createEvacuationSign(
  textures: SceneTextures,
  variant: 'right' | 'up' = 'right'
): THREE.Group {
  const group = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.78 });
  const boardBackMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.35 });
  const faceMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: variant === 'up' ? textures.evacuationSignUp : textures.evacuationSignRight,
    roughness: 0.38,
    metalness: 0.08,
  });

  // 1. Concrete footing
  const footing = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.28, 12), concreteMat);
  footing.position.y = 0.14;
  group.add(footing);

  // 2. Galvanized steel post
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 3.1, 10), poleMat);
  post.position.y = 1.55;
  post.castShadow = true;
  group.add(post);

  // 3. Sign backing frame
  const backing = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.96, 0.06), boardBackMat);
  backing.position.set(0, 2.72, 0);
  backing.castShadow = true;
  group.add(backing);

  // 4. Sign face plane (offset to prevent Z-fighting)
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 0.92), faceMat);
  face.position.set(0, 2.72, -0.036);
  face.rotation.y = Math.PI;
  group.add(face);

  // Opposite face so visible from both angles
  const faceBack = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 0.92), faceMat);
  faceBack.position.set(0, 2.72, 0.036);
  group.add(faceBack);

  group.add(createContactShadowDisc(textures.contactShadow, 0.5, 0.5));
  return group;
}

/**
 * Emergency Go-Bag (Tas Siaga Bencana) placed along the evacuation path.
 */
export function createGoBag(textures: SceneTextures): THREE.Group {
  const group = new THREE.Group();

  const packMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.72, metalness: 0.04 });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8, metalness: 0.08 });
  const crossMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.25,
    roughness: 0.4,
  });
  const bottleMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.1 });

  // 1. Main backpack body
  const main = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.32), packMat);
  main.position.y = 0.36;
  main.castShadow = true;
  group.add(main);

  // 2. Front utility pocket
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.34, 0.12), strapMat);
  pocket.position.set(0, 0.24, -0.2);
  group.add(pocket);

  // 3. Top carry handle
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 16, Math.PI), strapMat);
  handle.position.set(0, 0.71, 0);
  group.add(handle);

  // 4-5. Medical cross emblem on pocket
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.02), crossMat);
  crossH.position.set(0, 0.26, -0.265);
  group.add(crossH);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.02), crossMat);
  crossV.position.set(0, 0.26, -0.265);
  group.add(crossV);

  // 6. Side water bottle
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.28, 10), bottleMat);
  bottle.position.set(0.32, 0.24, 0);
  group.add(bottle);

  group.add(createContactShadowDisc(textures.contactShadow, 0.55, 0.55));
  return group;
}

/**
 * Multi-part Reinforced Concrete Tsunami Evacuation Shelter (TES) at +18m hilltop.
 */
export function createEvacuationShelter(textures: SceneTextures): THREE.Group {
  const group = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.85,
    metalness: 0.05,
    bumpMap: textures.concreteBump,
    bumpScale: 0.03,
  });
  const darkConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.88,
    metalness: 0.06,
    bumpMap: textures.concreteBump,
    bumpScale: 0.03,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.35,
    metalness: 0.65,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    roughness: 0.52,
    metalness: 0.22,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.shelterBanner,
    roughness: 0.42,
    metalness: 0.05,
  });

  // 1. Lower concrete terrace slab
  const slab1 = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.6, 12.0), darkConcreteMat);
  slab1.position.y = 0.3;
  slab1.receiveShadow = true;
  group.add(slab1);

  // 2-7. Six structural reinforced concrete columns
  const colGeo = new THREE.BoxGeometry(0.75, 4.2, 0.75);
  for (const cx of [-6.8, 0, 6.8]) {
    for (const cz of [-4.8, 4.8]) {
      const col = new THREE.Mesh(colGeo, concreteMat);
      col.position.set(cx, 0.6 + 2.1, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      group.add(col);
    }
  }

  // 8. Upper observation deck slab (+20.4m effective viewing)
  const slab2 = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.55, 12.6), concreteMat);
  slab2.position.y = 4.9;
  slab2.castShadow = true;
  slab2.receiveShadow = true;
  group.add(slab2);

  // 9. Shelter roof canopy
  const roof = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.35, 10.4), canopyMat);
  roof.position.set(0, 8.6, 1.2);
  roof.castShadow = true;
  group.add(roof);

  // Roof support posts
  const postGeo = new THREE.CylinderGeometry(0.14, 0.14, 3.6, 10);
  for (const px of [-6.5, 6.5]) {
    for (const pz of [-2.8, 5.2]) {
      const p = new THREE.Mesh(postGeo, darkConcreteMat);
      p.position.set(px, 5.15 + 1.8, pz);
      group.add(p);
    }
  }

  // 10. Front safety balustrade / railing on upper observation deck (waist height, below eye level)
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.08, 0.08), railMat);
  topRail.position.set(0, 5.18 + 0.92, -6.15);
  group.add(topRail);

  const midRail = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.06, 0.06), railMat);
  midRail.position.set(0, 5.18 + 0.52, -6.15);
  group.add(midRail);

  for (let rx = -7.5; rx <= 7.5; rx += 2.5) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.96, 0.08), railMat);
    post.position.set(rx, 5.18 + 0.48, -6.15);
    group.add(post);
  }

  // 11. Front TES Indonesian Banner
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 2.75), bannerMat);
  banner.position.set(0, 6.95, -6.35);
  banner.rotation.y = Math.PI;
  group.add(banner);

  // 12. Concrete access ramp steps leading onto lower terrace
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.6, 3.2), darkConcreteMat);
  ramp.position.set(0, 0.12, -7.2);
  ramp.rotation.x = 0.18;
  ramp.receiveShadow = true;
  group.add(ramp);

  return group;
}

function applyPalmSwayShader(
  mat: THREE.MeshStandardMaterial,
  swayUniforms: PalmSwayUniforms
): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = swayUniforms.uTime;
    shader.uniforms.uSwayAmp = swayUniforms.uSwayAmp;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uSwayAmp;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float palmPhase = instanceMatrix[3][0] * 0.37 + instanceMatrix[3][2] * 0.23;
        #else
          float palmPhase = 0.0;
        #endif
        float heightNorm = clamp(max(0.0, position.y) / 8.0, 0.0, 1.35);
        float bendFactor = heightNorm * heightNorm;
        float gust = sin(uTime * 2.5 + palmPhase) * 0.72 + cos(uTime * 4.3 + palmPhase * 1.4) * 0.28;
        transformed.x += gust * uSwayAmp * bendFactor;
        transformed.z += cos(uTime * 2.1 + palmPhase * 0.8) * uSwayAmp * 0.55 * bendFactor;`
      );
  };
  mat.customProgramCacheKey = () => 'palm-wind-sway-v1';
}

/**
 * Instanced coastal coconut palms (trunk + frond crown) with ±15% scale, color tint, frond texture, and wind sway.
 */
export function createPalmTreeInstances(
  positions: { x: number; y: number; z: number }[],
  textures: SceneTextures,
  swayUniforms: PalmSwayUniforms
): THREE.Group {
  const group = new THREE.Group();
  const count = positions.length;

  // Curved trunk geometry
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.35, 2.4, 0.15),
    new THREE.Vector3(0.7, 5.0, -0.1),
    new THREE.Vector3(0.85, 7.4, 0.05),
  ]);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 12, 0.22, 8, false);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x7a5c43,
    roughness: 0.9,
    metalness: 0.02,
  });
  applyPalmSwayShader(trunkMat, swayUniforms);

  // Multi-frond arched coconut palm crown (7 curved frond blades radiating from crown tip)
  const frondGeos: THREE.BufferGeometry[] = [];
  const frondCount = 7;
  for (let f = 0; f < frondCount; f++) {
    const angle = (f / frondCount) * Math.PI * 2;
    const frond = new THREE.PlaneGeometry(1.05, 3.3, 2, 6);
    const pos = frond.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const px = pos.getX(v);
      const py = Math.max(0, pos.getY(v) + 1.65); // 0..3.3 along frond length
      const t = Math.min(1, Math.max(0, py / 3.3));
      // Taper width toward tip & arch downward gracefully
      const taper = Math.sin(Math.pow(t, 0.6) * Math.PI);
      const archY = Math.sin(t * Math.PI * 0.75) * 0.95 - t * t * 1.18;
      pos.setXYZ(v, px * (0.28 + taper * 0.9), archY, py);
    }
    frond.computeVertexNormals();
    frond.rotateY(angle);
    frond.translate(0.85, 7.45, 0.05);
    frondGeos.push(frond);
  }
  const crownGeo = mergeGeometries(frondGeos);
  frondGeos.forEach((g) => g.dispose());

  const crownMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.palmFrondAlbedo,
    roughness: 0.68,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  applyPalmSwayShader(crownMat, swayUniforms);

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;

  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, count);
  crownInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  positions.forEach((p, idx) => {
    const s = 0.85 + Math.random() * 0.3; // ±15%
    dummy.position.set(p.x, p.y - 0.1, p.z);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.08);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
    crownInst.setMatrixAt(idx, dummy.matrix);

    tint.setHSL(0.28 + (Math.random() - 0.5) * 0.04, 0.35, 0.82 + (Math.random() - 0.5) * 0.14);
    crownInst.setColorAt(idx, tint);
  });

  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();

  group.add(trunkInst, crownInst);
  return group;
}

/**
 * Instanced coastal boulders with scale & color variation.
 */
export function createRockInstances(
  positions: { x: number; y: number; z: number; scale?: number }[]
): THREE.InstancedMesh {
  const geo = new THREE.DodecahedronGeometry(1, 1);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.05,
    flatShading: true,
  });
  const inst = new THREE.InstancedMesh(geo, mat, positions.length);
  inst.castShadow = true;
  inst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  positions.forEach((p, i) => {
    const baseScale = (p.scale ?? 1) * (0.85 + Math.random() * 0.3);
    dummy.position.set(p.x, p.y + baseScale * 0.35, p.z);
    dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    dummy.scale.set(baseScale * 1.25, baseScale * 0.78, baseScale * 1.1);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);

    const g = 0.38 + Math.random() * 0.16;
    color.setRGB(g, g * 0.97, g * 0.92);
    inst.setColorAt(i, color);
  });

  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  return inst;
}

/**
 * First-person POV arms & hands attached to camera local space.
 * Supports crouch head-shield, alert idle, sprint pumping, Go-Bag reach, and balcony rail brace.
 */
export function createFirstPersonHandsRig(): FirstPersonHandsRig {
  const group = new THREE.Group();

  const sleeveMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a5f,
    roughness: 0.86,
    metalness: 0.04,
  });
  const cuffMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.78,
    metalness: 0.08,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc68b63,
    roughness: 0.62,
    metalness: 0.02,
  });
  const watchMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.35,
    metalness: 0.25,
  });

  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();

    // Jacket sleeve extending toward shoulder behind camera
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 0.24, 10), sleeveMat);
    sleeve.rotation.x = Math.PI / 2;
    sleeve.position.set(0, 0, 0.14);
    arm.add(sleeve);

    // Sleeve cuff ring
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.038, 0.03, 10), cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, 0, 0.025);
    arm.add(cuff);

    // Forearm wrist
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.034, 0.09, 10), skinMat);
    wrist.rotation.x = Math.PI / 2;
    wrist.position.set(0, 0, -0.025);
    arm.add(wrist);

    if (side === -1) {
      const watch = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 12), watchMat);
      watch.position.set(0, 0, -0.005);
      arm.add(watch);
    }

    // Palm block
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.026, 0.082), skinMat);
    palm.position.set(0, 0, -0.095);
    arm.add(palm);

    // Thumb angled inward
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.036, 4, 8), skinMat);
    thumb.rotation.x = Math.PI / 2;
    thumb.rotation.z = side * 0.45;
    thumb.position.set(-side * 0.038, 0.006, -0.092);
    arm.add(thumb);

    // Curled fingers cluster
    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.038, 4, 6), skinMat);
      finger.rotation.x = Math.PI / 2 + 0.32;
      finger.position.set(-0.022 + f * 0.015, -0.008, -0.145);
      arm.add(finger);
    }

    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  group.add(leftArm, rightArm);

  return { group, leftArm, rightArm };
}

/**
 * Composite coastal villager fleeing inland toward the evacuation shelter (8 articulated parts, grounded at y=0).
 */
export function createCoastalVillager(
  textures: SceneTextures,
  shirtColor: number,
  pantsColor: number,
  laneX: number,
  startZ: number,
  speed: number,
  phase: number
): CoastalVillagerActor {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc68b63, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.88 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.82 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.86 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.78 });

  // Torso & head
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), shirtMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), skinMat);
  head.position.y = 1.52;
  head.castShadow = true;
  group.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hair.position.y = 1.54;
  group.add(hair);

  // Small shoulder bag
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.14), packMat);
  bag.position.set(0, 1.08, -0.17);
  group.add(bag);

  // Articulated legs pivoted at hip (y = 0.82)
  const legGeo = new THREE.CylinderGeometry(0.075, 0.06, 0.78, 8);
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.11, 0.82, 0);
  const leftLegMesh = new THREE.Mesh(legGeo, pantsMat);
  leftLegMesh.position.y = -0.39;
  leftLegMesh.castShadow = true;
  leftLeg.add(leftLegMesh);
  group.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.11, 0.82, 0);
  const rightLegMesh = new THREE.Mesh(legGeo, pantsMat);
  rightLegMesh.position.y = -0.39;
  rightLegMesh.castShadow = true;
  rightLeg.add(rightLegMesh);
  group.add(rightLeg);

  // Articulated arms pivoted at shoulder (y = 1.3)
  const armGeo = new THREE.CylinderGeometry(0.055, 0.048, 0.54, 8);
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.27, 1.3, 0);
  const leftArmMesh = new THREE.Mesh(armGeo, shirtMat);
  leftArmMesh.position.y = -0.24;
  leftArm.add(leftArmMesh);
  group.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.27, 1.3, 0);
  const rightArmMesh = new THREE.Mesh(armGeo, shirtMat);
  rightArmMesh.position.y = -0.24;
  rightArm.add(rightArmMesh);
  group.add(rightArm);

  group.add(createContactShadowDisc(textures.contactShadow, 0.45, 0.45));

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    laneX,
    startZ,
    speed,
    phase,
  };
}

/**
 * Composite compact Indonesian coastal car that slows and stalls in evacuation traffic congestion.
 */
export function createCoastalVehicle(
  textures: SceneTextures,
  bodyColor: number,
  laneX: number,
  startZ: number,
  stallZ: number,
  speed: number
): CoastalVehicleActor {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.32,
    metalness: 0.55,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.14,
    metalness: 0.72,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.88,
    metalness: 0.06,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.3,
    metalness: 0.8,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.8,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.2,
  });

  // 1. Lower chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.58, 3.85), bodyMat);
  chassis.position.y = 0.52;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // 2. Cabin roof
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, 2.05), bodyMat);
  cabin.position.set(0, 1.06, -0.18);
  cabin.castShadow = true;
  group.add(cabin);

  // 3. Windshield & rear/side glass band
  const glassBand = new THREE.Mesh(new THREE.BoxGeometry(1.59, 0.42, 1.88), glassMat);
  glassBand.position.set(0, 1.05, -0.18);
  group.add(glassBand);

  // 4-5. Front headlights (+Z facing uphill) & rear brake taillights (-Z facing POV behind)
  for (const lx of [-0.62, 0.62]) {
    const headL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.06), headlightMat);
    headL.position.set(lx, 0.56, 1.92);
    group.add(headL);

    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), taillightMat);
    tailL.position.set(lx, 0.58, -1.92);
    group.add(tailL);
  }

  // 6-9. Four wheels grounded at y = 0 (radius = 0.31)
  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.22, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.23, 10);
  rimGeo.rotateZ(Math.PI / 2);

  for (const [wx, wz] of [
    [-0.86, 1.18],
    [0.86, 1.18],
    [-0.86, -1.18],
    [0.86, -1.18],
  ] as const) {
    const wheel = new THREE.Mesh(wheelGeo, tireMat);
    wheel.position.set(wx, 0.31, wz);
    wheel.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wheel.add(rim);
    group.add(wheel);
    wheels.push(wheel);
  }

  group.add(createContactShadowDisc(textures.contactShadow, 1.3, 2.3));

  return {
    group,
    wheels,
    laneX,
    startZ,
    stallZ,
    speed,
  };
}

/**
 * Custom overhanging curling tsunami wave crest mesh spanning the bay width.
 */
export function createCurlingWaveCrest(foamTexture: THREE.CanvasTexture): CurlingWaveCrestHandle {
  const width = 236;
  const segX = 76;
  const segArc = 20;

  const geo = new THREE.PlaneGeometry(width, 1, segX, segArc);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const colors = new Float32Array(pos.count * 3);
  const cBack = new THREE.Color(0x1e4a58);
  const cCrest = new THREE.Color(0xf1f8fc);
  const cTemp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    // Original plane Y in [-0.5, +0.5] -> s in [0, 1] from rear water shoulder to plunging tip
    const s = clamp01(pos.getY(i) + 0.5);

    let localZ: number;
    let localY: number;
    if (s < 0.35) {
      // Smooth rear ramp merging from the water plateau into the rising crest
      const r = s / 0.35;
      localZ = lerp(-12.5, -1.8, r);
      localY = lerp(0.56, 0.96, r * r * (3 - 2 * r));
    } else {
      // Plunging overhanging curl lip from s=0.35..1.0
      const c = (s - 0.35) / 0.65;
      const theta = lerp(-Math.PI * 0.25, Math.PI * 0.88, c);
      localZ = -1.8 + Math.sin(theta) * 3.4 + c * 2.2;
      localY = 0.66 + Math.cos(theta) * 0.36 + Math.sin(c * Math.PI) * 0.12;
    }

    // Subtle organic wave crest undulation along bay width
    const crestRipple = Math.sin(x * 0.085) * 0.055 + Math.cos(x * 0.19) * 0.03;

    pos.setXYZ(i, x, localY + crestRipple, localZ);
    uv.setXY(i, (x + width * 0.5) / 24, s * 2.4);

    // Blend dark muddy sea color behind into bright frothy crest along the curling lip
    const foamMix = clamp01((s - 0.22) / 0.52);
    cTemp.copy(cBack).lerp(cCrest, foamMix);
    colors[i * 3] = cTemp.r;
    colors[i * 3 + 1] = cTemp.g;
    colors[i * 3 + 2] = cTemp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const crestFoam = foamTexture.clone();
  crestFoam.needsUpdate = true;
  crestFoam.repeat.set(1, 1);

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    map: crestFoam,
    emissive: 0x648ca0,
    emissiveIntensity: 0.28,
    roughness: 0.38,
    metalness: 0.06,
    transparent: true,
    opacity: 0.94,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;

  return { mesh, foamTexture: crestFoam };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

/**
 * Instanced timber & corrugated debris planks tumbling inside the tsunami wave bore.
 */
export function createDebrisPool(count = 56): THREE.InstancedMesh {
  const geo = new THREE.BoxGeometry(1.75, 0.26, 0.72);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.06,
  });

  const inst = new THREE.InstancedMesh(geo, mat, count);
  inst.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const palette = [0x6b4c35, 0x8b6244, 0x475569, 0x92400e, 0x57534e];

  for (let i = 0; i < count; i++) {
    dummy.position.set(0, -60, 0);
    dummy.scale.setScalar(0.001);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    col.setHex(palette[i % palette.length]);
    inst.setColorAt(i, col);
  }

  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  return inst;
}
