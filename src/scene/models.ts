import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SceneTextures } from './textures';

export interface SirenTowerHandle {
  group: THREE.Group;
  beaconMesh: THREE.Mesh;
  beaconLight: THREE.PointLight;
}

export interface UtilityPoleHandle {
  group: THREE.Group;
  sparkMeshA: THREE.Mesh;
  sparkMeshB: THREE.Mesh;
  sparkLight: THREE.PointLight;
}

export interface PosPantauRoomHandle {
  group: THREE.Group;
  screenMat: THREE.MeshStandardMaterial;
  ewsButton: THREE.Mesh;
  alarmLight: THREE.PointLight;
  darmaRightArm: THREE.Group;
  darmaHead: THREE.Group;
}

export interface PalmSwayUniforms {
  uTime: { value: number };
  uSwayAmp: { value: number };
}

export interface FirstPersonHandsRig {
  group: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  flashlightProp: THREE.Group;
  flashlightSpot: THREE.SpotLight;
  radioProp: THREE.Group;
  signalClothProp: THREE.Mesh;
  p3kBandageProp: THREE.Mesh;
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

export interface NamedCharacterHandle {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
  foilBlanket?: THREE.Mesh;
  bandageWrap?: THREE.Mesh;
  toddlerGroup?: THREE.Group;
}

export interface CoastalVehicleActor {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  laneX: number;
  startZ: number;
  stallZ: number;
  speed: number;
  isRedCar?: boolean;
}

export interface CurlingWaveCrestHandle {
  mesh: THREE.Mesh;
  foamTexture: THREE.CanvasTexture;
}

export interface SarHelicopterHandle {
  group: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  searchLight: THREE.SpotLight;
}

export interface SarRubberBoatHandle {
  group: THREE.Group;
  propeller: THREE.Mesh;
  bagasRightArm: THREE.Group;
}

export interface SurvivalDeckPropsHandle {
  group: THREE.Group;
  p3kBox: THREE.Group;
  waterBottles: THREE.Group;
  biscuitPack: THREE.Group;
  foilBlanketSheet: THREE.Mesh;
}

export function createContactShadowDisc(
  texture: THREE.CanvasTexture,
  radiusX: number,
  radiusZ: number
): THREE.Mesh {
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
 * Utility pole with crossarm, insulators, power wire, and sparking points for Babak 1 earthquake.
 */
export function createUtilityPole(textures: SceneTextures): UtilityPoleHandle {
  const group = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    roughness: 0.88,
    bumpMap: textures.concreteBump,
    bumpScale: 0.02,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.7 });
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.4 });
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 7.6, 10), concreteMat);
  pole.position.y = 3.8;
  pole.castShadow = true;
  group.add(pole);

  const crossarm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.14), steelMat);
  crossarm.position.y = 7.1;
  group.add(crossarm);

  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 14, 6), wireMat);
  wire.rotation.x = Math.PI / 2;
  wire.position.set(0.8, 7.18, 0);
  group.add(wire);

  const sparkMeshA = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), sparkMat);
  sparkMeshA.position.set(-0.78, 7.2, 0);
  sparkMeshA.visible = false;
  group.add(sparkMeshA);

  const sparkMeshB = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  sparkMeshB.position.set(0.78, 7.2, 0);
  sparkMeshB.visible = false;
  group.add(sparkMeshB);

  const sparkLight = new THREE.PointLight(0x38bdf8, 0, 14, 2);
  sparkLight.position.set(0, 7.2, 0.2);
  group.add(sparkLight);

  group.add(createContactShadowDisc(textures.contactShadow, 0.7, 0.7));
  return { group, sparkMeshA, sparkMeshB, sparkLight };
}

/**
 * Isolated coastal monitoring post (Pos Pantau) interior room for Babak 1 cutscene (Pak Darma).
 */
export function createPosPantauRoom(textures: SceneTextures): PosPantauRoomHandle {
  const group = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2ea,
    roughness: 0.85,
    bumpMap: textures.concreteBump,
    bumpScale: 0.015,
  });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
  const deskMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.2 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.65 });

  // Floor & walls
  const floor = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.25, 6.4), floorMat);
  floor.position.y = -0.125;
  group.add(floor);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.6, 0.25), wallMat);
  backWall.position.set(0, 1.8, -2.5);
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.6, 6.4), wallMat);
  leftWall.position.set(-3.5, 1.8, 0);
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.6, 6.4), wallMat);
  rightWall.position.set(3.5, 1.8, 0);
  group.add(rightWall);

  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.25, 6.4), floorMat);
  ceiling.position.y = 3.55;
  group.add(ceiling);

  // Operator desk
  const desk = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.88, 1.15), deskMat);
  desk.position.set(0, 0.44, -1.25);
  group.add(desk);

  // Large Seismograph Alert Monitor
  const monitorBack = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.12, 0.14), frameMat);
  monitorBack.position.set(-0.88, 1.56, -1.55);
  group.add(monitorBack);

  const screenMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.seismographAlert,
    emissive: 0xef4444,
    emissiveMap: textures.seismographAlert,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 0.96), screenMat);
  screen.position.set(-0.88, 1.56, -1.47);
  group.add(screen);

  // Red EWS Push Button console box
  const buttonBase = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.42), frameMat);
  buttonBase.position.set(1.08, 0.94, -1.06);
  group.add(buttonBase);

  const ewsButton = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.13, 0.1, 16),
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    })
  );
  ewsButton.position.set(1.08, 1.04, -1.06);
  group.add(ewsButton);

  // Gooseneck PA Megaphone Microphone
  const micStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.42, 8), frameMat);
  micStem.position.set(0.32, 1.08, -1.0);
  micStem.rotation.x = 0.35;
  group.add(micStem);

  // Pak Darma (Operator behind desk facing camera +Z, cleanly framed beside monitor)
  const darma = createNamedCharacter(textures, {
    shirtColor: 0x1e3a8a,
    pantsColor: 0x0f172a,
    hairColor: 0x1f2937,
    hasCap: true,
    capColor: 0xea580c,
  });
  darma.group.position.set(0.78, 0, -1.72);
  darma.group.rotation.y = -0.18; // angled subtly toward desk & camera
  group.add(darma.group);

  // Interior overhead cool light + pulsing red alarm light
  const roomLight = new THREE.PointLight(0xe2e8f0, 3.8, 14, 1.4);
  roomLight.position.set(0, 3.1, 0.5);
  group.add(roomLight);

  const alarmLight = new THREE.PointLight(0xef4444, 2.5, 12, 1.6);
  alarmLight.position.set(-1.8, 2.9, -1.2);
  group.add(alarmLight);

  return {
    group,
    screenMat,
    ewsButton,
    alarmLight,
    darmaRightArm: darma.rightArm,
    darmaHead: darma.headGroup,
  };
}

/**
 * Stranded coastal fish exposed on receding seabed during Babak 2.
 */
export function createStrandedFishGroup(): THREE.Group {
  const group = new THREE.Group();
  const fishMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.25,
    metalness: 0.45,
  });
  const coords = [
    [-4.2, -16.5, 0.4],
    [3.8, -19.0, -0.7],
    [-1.4, -22.5, 1.1],
    [6.1, -15.0, -0.3],
    [-6.5, -20.5, 0.8],
    [1.6, -13.8, -1.2],
    [-2.9, -12.0, 0.2],
    [4.8, -24.2, 0.6],
  ];
  coords.forEach(([x, z, rot], i) => {
    const fish = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.36, 4, 8), fishMat);
    body.rotation.z = Math.PI / 2;
    fish.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.22, 4), fishMat);
    tail.rotation.z = -Math.PI / 2;
    tail.position.x = -0.28;
    fish.add(tail);
    fish.position.set(x, -0.25 + (i % 3) * 0.08, z);
    fish.rotation.y = rot;
    group.add(fish);
  });
  return group;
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
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.72, metalness: 0.05 });
  const trimMat = new THREE.MeshStandardMaterial({ color: trimColorHex, roughness: 0.45, metalness: 0.12 });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.roofTilesAlbedo,
    roughness: 0.65,
    metalness: 0.08,
  });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.15, metalness: 0.6 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.35, 5.4), concreteMat);
  plinth.position.y = 0.175;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.8, 4.2), wallMat);
  body.position.set(0, 0.35 + 1.4, -0.3);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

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

  const awning = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.12, 1.4), trimMat);
  awning.position.set(0, 2.45, 2.25);
  awning.rotation.x = 0.18;
  awning.castShadow = true;
  group.add(awning);

  const pillarGeo = new THREE.CylinderGeometry(0.09, 0.11, 2.25, 10);
  for (const px of [-2.7, 2.7]) {
    const pillar = new THREE.Mesh(pillarGeo, woodMat);
    pillar.position.set(px, 0.35 + 1.125, 2.35);
    pillar.castShadow = true;
    group.add(pillar);
  }

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.1, 0.12), woodMat);
  doorFrame.position.set(-1.1, 0.35 + 1.05, 1.87);
  group.add(doorFrame);

  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.95, 0.08), trimMat);
  doorPanel.position.set(-1.1, 0.35 + 0.98, 1.9);
  group.add(doorPanel);

  const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.05, 0.12), woodMat);
  winFrame.position.set(1.25, 1.85, 1.87);
  group.add(winFrame);

  const winPane = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.85, 0.08), glassMat);
  winPane.position.set(1.25, 1.85, 1.9);
  group.add(winPane);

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

  const hullMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.48, metalness: 0.08 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.35, metalness: 0.15 });
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0xc29b61, roughness: 0.78, metalness: 0.02 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75, metalness: 0.05 });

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

  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.14, 3.4), stripeMat);
  trim.position.set(0, 0.65, 0.1);
  group.add(trim);

  const beamGeo = new THREE.CylinderGeometry(0.045, 0.045, 4.2, 8);
  beamGeo.rotateZ(Math.PI / 2);
  for (const bz of [-0.9, 1.0]) {
    const beam = new THREE.Mesh(beamGeo, bambooMat);
    beam.position.set(0, 0.62, bz);
    group.add(beam);
  }

  const floatGeo = new THREE.CylinderGeometry(0.09, 0.09, 4.4, 10);
  floatGeo.rotateX(Math.PI / 2);
  for (const fx of [-2.05, 2.05]) {
    const fl = new THREE.Mesh(floatGeo, bambooMat);
    fl.position.set(fx, 0.18, 0.05);
    fl.castShadow = true;
    group.add(fl);
  }

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 1.6), roofMat);
  canopy.position.set(0, 1.65, -0.3);
  canopy.castShadow = true;
  group.add(canopy);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.2, 8), bambooMat);
  mast.position.set(0, 1.85, 0.8);
  group.add(mast);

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
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.38, metalness: 0.72 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.65 });
  const solarMat = new THREE.MeshStandardMaterial({ color: 0x0f2b5c, roughness: 0.18, metalness: 0.82 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.7, 1.6), concreteMat);
  base.position.y = 0.35;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 10.5, 12), steelMat);
  mast.position.y = 0.7 + 5.25;
  mast.castShadow = true;
  group.add(mast);

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.1, 0.55), darkMetalMat);
  cabinet.position.set(0, 2.2, 0.35);
  cabinet.castShadow = true;
  group.add(cabinet);

  const solar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 1.1), solarMat);
  solar.position.set(0, 7.6, 0.45);
  solar.rotation.x = 0.45;
  solar.castShadow = true;
  group.add(solar);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.48, 0.25, 16), darkMetalMat);
  collar.position.y = 11.2;
  group.add(collar);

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

  const footing = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.28, 12), concreteMat);
  footing.position.y = 0.14;
  group.add(footing);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 3.1, 10), poleMat);
  post.position.y = 1.55;
  post.castShadow = true;
  group.add(post);

  const backing = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.96, 0.06), boardBackMat);
  backing.position.set(0, 2.72, 0);
  backing.castShadow = true;
  group.add(backing);

  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 0.92), faceMat);
  face.position.set(0, 2.72, -0.036);
  face.rotation.y = Math.PI;
  group.add(face);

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

  const main = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.32), packMat);
  main.position.y = 0.36;
  main.castShadow = true;
  group.add(main);

  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.34, 0.12), strapMat);
  pocket.position.set(0, 0.24, -0.2);
  group.add(pocket);

  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 16, Math.PI), strapMat);
  handle.position.set(0, 0.71, 0);
  group.add(handle);

  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.02), crossMat);
  crossH.position.set(0, 0.26, -0.265);
  group.add(crossH);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.02), crossMat);
  crossV.position.set(0, 0.26, -0.265);
  group.add(crossV);

  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.28, 10), bottleMat);
  bottle.position.set(0.32, 0.24, 0);
  group.add(bottle);

  group.add(createContactShadowDisc(textures.contactShadow, 0.55, 0.55));
  return group;
}

/**
 * 3-Story Reinforced Concrete Tsunami Evacuation Shelter (TES) at +18m hilltop
 * featuring Floor 2 boat docking balcony and right-side exterior rescue staircase.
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
  const railMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.65 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.52, metalness: 0.22 });
  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.shelterBanner,
    roughness: 0.42,
    metalness: 0.05,
  });

  // 1. Floor 1 slab (base)
  const slab1 = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.5, 12.0), darkConcreteMat);
  slab1.position.y = 0.25;
  slab1.receiveShadow = true;
  group.add(slab1);

  // 2. Floor 2 slab (y = 2.6m) extending forward as boat rescue landing balcony
  const slab2 = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.42, 13.0), concreteMat);
  slab2.position.set(0, 2.55, -0.3);
  slab2.castShadow = true;
  slab2.receiveShadow = true;
  group.add(slab2);

  // Floor 2 front safety railing (left half open on center-left for SAR boat boarding)
  const f2Rail = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.07, 0.07), railMat);
  f2Rail.position.set(3.8, 2.76 + 0.85, -6.7);
  group.add(f2Rail);

  // 3. Structural columns spanning full 5.1m height
  const colGeo = new THREE.BoxGeometry(0.75, 5.1, 0.75);
  for (const cx of [-6.8, 0, 6.8]) {
    for (const cz of [-4.8, 4.8]) {
      const col = new THREE.Mesh(colGeo, concreteMat);
      col.position.set(cx, 2.6, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      group.add(col);
    }
  }

  // 4. Floor 3 observation & survival deck slab (y = 5.18m floor surface)
  const slab3 = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.52, 12.6), concreteMat);
  slab3.position.y = 4.92;
  slab3.castShadow = true;
  slab3.receiveShadow = true;
  group.add(slab3);

  // 5. Shelter roof canopy
  const roof = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.35, 10.4), canopyMat);
  roof.position.set(0, 8.6, 1.2);
  roof.castShadow = true;
  group.add(roof);

  const postGeo = new THREE.CylinderGeometry(0.14, 0.14, 3.6, 10);
  for (const px of [-6.5, 6.5]) {
    for (const pz of [-2.8, 5.2]) {
      const p = new THREE.Mesh(postGeo, darkConcreteMat);
      p.position.set(px, 5.15 + 1.8, pz);
      group.add(p);
    }
  }

  // 6. Floor 3 front railing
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

  // 7. Right-side Exterior Staircase (for Bima's dramatic climb in Babak 4 at x ~ +7.5..+8.8, z ~ -6..-2)
  const stairGroup = new THREE.Group();
  const stepMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72, metalness: 0.35 });
  const numSteps = 12;
  for (let s = 0; s < numSteps; s++) {
    const frac = (s + 0.5) / numSteps;
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.46), stepMat);
    step.position.set(8.8, frac * 5.0, lerp(-8.8, -4.4, frac));
    step.castShadow = true;
    stairGroup.add(step);
  }
  const stairRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 6.8), railMat);
  stairRail.position.set(9.5, 3.3, -6.6);
  stairRail.rotation.x = -0.78;
  stairGroup.add(stairRail);
  group.add(stairGroup);

  // 8. Front TES Banner
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 2.75), bannerMat);
  banner.position.set(0, 6.95, -6.35);
  banner.rotation.y = Math.PI;
  group.add(banner);

  // 9. Front access ramp
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.5, 3.2), darkConcreteMat);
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

export function createPalmTreeInstances(
  positions: { x: number; y: number; z: number }[],
  textures: SceneTextures,
  swayUniforms: PalmSwayUniforms
): THREE.Group {
  const group = new THREE.Group();
  const count = positions.length;

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.35, 2.4, 0.15),
    new THREE.Vector3(0.7, 5.0, -0.1),
    new THREE.Vector3(0.85, 7.4, 0.05),
  ]);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 12, 0.22, 8, false);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5c43, roughness: 0.9, metalness: 0.02 });
  applyPalmSwayShader(trunkMat, swayUniforms);

  const frondGeos: THREE.BufferGeometry[] = [];
  const frondCount = 7;
  for (let f = 0; f < frondCount; f++) {
    const angle = (f / frondCount) * Math.PI * 2;
    const frond = new THREE.PlaneGeometry(1.05, 3.3, 2, 6);
    const pos = frond.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const px = pos.getX(v);
      const py = Math.max(0, pos.getY(v) + 1.65);
      const t = Math.min(1, Math.max(0, py / 3.3));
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
    const s = 0.85 + Math.random() * 0.3;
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
 * First-person POV hands rig with attached flashlight, portable radio, orange signal cloth, and P3K bandage.
 */
export function createFirstPersonHandsRig(): FirstPersonHandsRig {
  const group = new THREE.Group();

  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.86, metalness: 0.04 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78, metalness: 0.08 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc68b63, roughness: 0.62, metalness: 0.02 });
  const watchMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35, metalness: 0.25 });

  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.14, 10), sleeveMat);
    sleeve.rotation.x = Math.PI / 2;
    sleeve.position.set(0, 0, 0.085);
    arm.add(sleeve);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.038, 0.028, 10), cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, 0, 0.015);
    arm.add(cuff);

    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.034, 0.08, 10), skinMat);
    wrist.rotation.x = Math.PI / 2;
    wrist.position.set(0, 0, -0.03);
    arm.add(wrist);

    if (side === -1) {
      const watch = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 12), watchMat);
      watch.position.set(0, 0, -0.005);
      arm.add(watch);
    }

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.026, 0.082), skinMat);
    palm.position.set(0, 0, -0.095);
    arm.add(palm);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.036, 4, 8), skinMat);
    thumb.rotation.x = Math.PI / 2;
    thumb.rotation.z = side * 0.45;
    thumb.position.set(-side * 0.038, 0.006, -0.092);
    arm.add(thumb);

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

  // Flashlight held in right hand during Babak 6 night
  const flashlightProp = new THREE.Group();
  const torchBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.02, 0.16, 10),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4, metalness: 0.3 })
  );
  torchBody.rotation.x = Math.PI / 2;
  flashlightProp.add(torchBody);
  const torchLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.022, 0.03, 10),
    new THREE.MeshBasicMaterial({ color: 0xfef9c3 })
  );
  torchLens.rotation.x = Math.PI / 2;
  torchLens.position.z = -0.085;
  flashlightProp.add(torchLens);
  flashlightProp.position.set(0, 0.015, -0.11);
  flashlightProp.visible = false;
  rightArm.add(flashlightProp);

  const flashlightSpot = new THREE.SpotLight(0xfffbeb, 0, 14, Math.PI * 0.24, 0.45, 1.4);
  flashlightSpot.position.set(0, 0.02, -0.14);
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(-0.1, -0.25, -3.5);
  rightArm.add(spotTarget);
  flashlightSpot.target = spotTarget;
  rightArm.add(flashlightSpot);

  // Portable battery radio held in left hand during Babak 7
  const radioProp = new THREE.Group();
  const radioBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.085, 0.13, 0.045),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.3 })
  );
  radioProp.add(radioBody);
  const antenna = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.005, 0.16, 6),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8 })
  );
  antenna.position.set(0.03, 0.12, 0);
  radioProp.add(antenna);
  const radioLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.009, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x22c55e })
  );
  radioLed.position.set(-0.025, 0.04, 0.024);
  radioProp.add(radioLed);
  radioProp.position.set(0, 0.035, -0.11);
  radioProp.visible = false;
  leftArm.add(radioProp);

  // Bright orange signal cloth/jacket waved in right hand in Babak 7
  const signalClothProp = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.36, 4, 4),
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.7,
    })
  );
  signalClothProp.position.set(0.04, 0.14, -0.14);
  signalClothProp.visible = false;
  rightArm.add(signalClothProp);

  // First-aid bandage roll held in right hand in Babak 5
  const p3kBandageProp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.065, 10),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 })
  );
  p3kBandageProp.position.set(0, 0.015, -0.12);
  p3kBandageProp.visible = false;
  rightArm.add(p3kBandageProp);

  group.add(leftArm, rightArm);
  return {
    group,
    leftArm,
    rightArm,
    flashlightProp,
    flashlightSpot,
    radioProp,
    signalClothProp,
    p3kBandageProp,
  };
}

/**
 * Named articulated character builder for Pak Darma, Bima, Bu Sari + Balita, Nenek Tini, Kapten Bagas.
 */
export function createNamedCharacter(
  textures: SceneTextures,
  opts: {
    shirtColor: number;
    pantsColor: number;
    hairColor: number;
    hasHijabOrBun?: boolean;
    hasCap?: boolean;
    capColor?: number;
    hasToddler?: boolean;
    hasWoundedLeg?: boolean;
    hasReflectiveVest?: boolean;
    hasFoilBlanket?: boolean;
  }
): NamedCharacterHandle {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc68b63, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: opts.hairColor, roughness: 0.85 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: opts.shirtColor, roughness: 0.8 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: opts.pantsColor, roughness: 0.85 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), shirtMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  group.add(torso);

  if (opts.hasReflectiveVest) {
    const vest = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.42, 0.26),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xeab308,
        emissiveIntensity: 0.25,
        roughness: 0.5,
      })
    );
    vest.position.y = 1.12;
    group.add(vest);
  }

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.52;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat
  );
  hair.position.y = 0.02;
  headGroup.add(hair);

  if (opts.hasHijabOrBun) {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), hairMat);
    bun.position.set(0, 0.03, -0.14);
    headGroup.add(bun);
  }

  if (opts.hasCap) {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshStandardMaterial({ color: opts.capColor ?? 0xea580c, roughness: 0.55 })
    );
    cap.position.y = 0.04;
    headGroup.add(cap);
  }
  group.add(headGroup);

  const legGeo = new THREE.CylinderGeometry(0.075, 0.06, 0.78, 8);
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.11, 0.82, 0);
  const leftLegMesh = new THREE.Mesh(legGeo, pantsMat);
  leftLegMesh.position.y = -0.39;
  leftLegMesh.castShadow = true;
  leftLeg.add(leftLegMesh);

  let bandageWrap: THREE.Mesh | undefined;
  if (opts.hasWoundedLeg) {
    bandageWrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.078, 0.072, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.8 })
    );
    bandageWrap.position.y = -0.52;
    bandageWrap.visible = false;
    leftLeg.add(bandageWrap);
  }
  group.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.11, 0.82, 0);
  const rightLegMesh = new THREE.Mesh(legGeo, pantsMat);
  rightLegMesh.position.y = -0.39;
  rightLegMesh.castShadow = true;
  rightLeg.add(rightLegMesh);
  group.add(rightLeg);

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

  let toddlerGroup: THREE.Group | undefined;
  if (opts.hasToddler) {
    toddlerGroup = new THREE.Group();
    const kidBody = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.1, 0.24, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.8 })
    );
    toddlerGroup.add(kidBody);
    const kidHead = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), skinMat);
    kidHead.position.y = 0.2;
    toddlerGroup.add(kidHead);
    toddlerGroup.position.set(0.12, 1.1, 0.22);
    toddlerGroup.rotation.z = -0.35;
    group.add(toddlerGroup);
  }

  let foilBlanket: THREE.Mesh | undefined;
  if (opts.hasFoilBlanket) {
    foilBlanket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.34, 0.65, 10, 1, false, 0, Math.PI * 1.45),
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.92,
        roughness: 0.18,
        side: THREE.DoubleSide,
      })
    );
    foilBlanket.position.set(0, 1.05, 0);
    foilBlanket.rotation.y = Math.PI * 0.75;
    foilBlanket.visible = false;
    group.add(foilBlanket);
  }

  group.add(createContactShadowDisc(textures.contactShadow, 0.45, 0.45));

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    headGroup,
    foilBlanket,
    bandageWrap,
    toddlerGroup,
  };
}

/**
 * Survival deck supplies (Kotak P3K, 2 Water Bottles, Biscuits, Metallic Foil Blanket) shown in Babak 5 & 6.
 */
export function createSurvivalDeckProps(textures: SceneTextures): SurvivalDeckPropsHandle {
  const group = new THREE.Group();

  // Low emergency supply crate/tray so bottles, biscuits & P3K sit clearly above bottom HUD dock
  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.22, 0.72),
    new THREE.MeshStandardMaterial({ map: textures.aidCrateAlbedo, roughness: 0.7 })
  );
  tray.position.set(0.55, 0.11, 74.15);
  group.add(tray);

  // 1. Kotak P3K
  const p3kBox = new THREE.Group();
  const kitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.24, 0.3),
    new THREE.MeshStandardMaterial({ map: textures.p3kKitAlbedo, roughness: 0.5 })
  );
  kitMesh.position.y = 0.12;
  p3kBox.add(kitMesh);
  p3kBox.position.set(1.75, 0, 74.1);
  group.add(p3kBox);

  // 2. Two Mineral Water Bottles on tray
  const waterBottles = new THREE.Group();
  const bottleMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.15,
    metalness: 0.05,
    transparent: true,
    opacity: 0.88,
  });
  for (const bx of [-0.1, 0.1]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 10), bottleMat);
    b.position.set(bx, 0.15, 0);
    waterBottles.add(b);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.03, 8),
      new THREE.MeshStandardMaterial({ color: 0x0284c7 })
    );
    cap.position.set(bx, 0.315, 0);
    waterBottles.add(cap);
  }
  waterBottles.position.set(0.32, 0.22, 74.12);
  group.add(waterBottles);

  // 3. Biscuit Energy Pack on tray
  const biscuitPack = new THREE.Group();
  const packMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.1, 0.2),
    new THREE.MeshStandardMaterial({ map: textures.biscuitAlbedo, roughness: 0.45 })
  );
  packMesh.position.y = 0.05;
  biscuitPack.add(packMesh);
  biscuitPack.position.set(0.75, 0.22, 74.18);
  group.add(biscuitPack);

  // 4. Metallic foil emergency blanket spread near Bima
  const foilBlanketSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.72),
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      metalness: 0.92,
      roughness: 0.18,
      side: THREE.DoubleSide,
    })
  );
  foilBlanketSheet.rotation.x = -Math.PI / 2;
  foilBlanketSheet.position.set(2.4, 0.02, 74.4);
  group.add(foilBlanketSheet);

  return { group, p3kBox, waterBottles, biscuitPack, foilBlanketSheet };
}

/**
 * Multi-part Orange-White Basarnas SAR Rescue Helicopter for Babak 8.
 */
export function createSarHelicopter(): SarHelicopterHandle {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.38, metalness: 0.25 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.15 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.78 });
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.6 });

  const cabin = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 2.8, 6, 12), bodyMat);
  cabin.rotation.x = Math.PI / 2;
  group.add(cabin);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.08, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), glassMat);
  canopy.position.set(0, 0.18, 1.45);
  canopy.rotation.x = Math.PI * 0.42;
  group.add(canopy);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.28, 2.2), stripeMat);
  stripe.position.set(0, -0.05, 0);
  group.add(stripe);

  const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 4.4, 10), bodyMat);
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 0.25, -3.5);
  group.add(tailBoom);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.65), stripeMat);
  fin.position.set(0, 0.75, -5.5);
  group.add(fin);

  // Landing skids
  for (const sx of [-1.05, 1.05]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.8, 8), rotorMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, -1.25, 0.1);
    group.add(skid);
  }

  // Spinning Main Rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.38, 0.1);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.45, 8), rotorMat);
  mainRotor.add(mast);
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 6.2), rotorMat);
    blade.rotation.y = (b * Math.PI) / 2;
    blade.position.y = 0.22;
    mainRotor.add(blade);
  }
  group.add(mainRotor);

  // Tail Rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.18, 0.85, -5.55);
  for (let b = 0; b < 2; b++) {
    const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.1, 0.14), stripeMat);
    tBlade.rotation.x = (b * Math.PI) / 2;
    tailRotor.add(tBlade);
  }
  group.add(tailRotor);

  const searchLight = new THREE.SpotLight(0xfef9c3, 4.5, 48, Math.PI * 0.22, 0.5, 1.2);
  searchLight.position.set(0, -1.1, 1.2);
  const target = new THREE.Object3D();
  target.position.set(0, -18, 4);
  group.add(target);
  searchLight.target = target;
  group.add(searchLight);

  return { group, mainRotor, tailRotor, searchLight };
}

/**
 * Multi-part Orange SAR Inflatable Rubber Boat with outboard motor, aid crates, stretcher & Kapten Bagas.
 */
export function createSarRubberBoat(textures: SceneTextures): SarRubberBoatHandle {
  const group = new THREE.Group();

  const tubeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45, metalness: 0.08 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 });
  const motorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.72 });
  const crateMat = new THREE.MeshStandardMaterial({ map: textures.aidCrateAlbedo, roughness: 0.6 });

  const floor = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 4.4), floorMat);
  floor.position.y = 0.2;
  group.add(floor);

  for (const sx of [-1.08, 1.08]) {
    const sideTube = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 3.8, 6, 10), tubeMat);
    sideTube.rotation.x = Math.PI / 2;
    sideTube.position.set(sx, 0.42, -0.1);
    group.add(sideTube);
  }

  const bowTube = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.32, 8, 16, Math.PI), tubeMat);
  bowTube.rotation.x = Math.PI / 2;
  bowTube.position.set(0, 0.44, 1.8);
  group.add(bowTube);

  const motor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.48), motorMat);
  motor.position.set(0, 0.56, -2.35);
  group.add(motor);

  const propeller = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.06), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85 }));
  propeller.position.set(0, 0.12, -2.42);
  group.add(propeller);

  // Two aid crates & folding stretcher
  const crateA = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.54), crateMat);
  crateA.position.set(-0.45, 0.5, 0.9);
  group.add(crateA);

  const crateB = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.42, 0.52), crateMat);
  crateB.position.set(0.45, 0.48, 0.95);
  group.add(crateB);

  const stretcher = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.08, 1.9),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 })
  );
  stretcher.position.set(0.35, 0.36, -0.4);
  group.add(stretcher);

  // Kapten Bagas & second SAR rescuer aboard the boat
  const bagas = createNamedCharacter(textures, {
    shirtColor: 0xea580c,
    pantsColor: 0x1e293b,
    hairColor: 0x1e1b18,
    hasCap: true,
    capColor: 0xf8fafc,
    hasReflectiveVest: true,
  });
  bagas.group.position.set(-0.35, 0.28, 0.1);
  group.add(bagas.group);

  return { group, propeller, bagasRightArm: bagas.rightArm };
}

export function createCoastalVillager(
  textures: SceneTextures,
  shirtColor: number,
  pantsColor: number,
  laneX: number,
  startZ: number,
  speed: number,
  phase: number
): CoastalVillagerActor {
  const actor = createNamedCharacter(textures, {
    shirtColor,
    pantsColor,
    hairColor: 0x1e1b18,
  });
  const bag = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.34, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.78 })
  );
  bag.position.set(0, 1.08, -0.17);
  actor.group.add(bag);

  return {
    group: actor.group,
    leftLeg: actor.leftLeg,
    rightLeg: actor.rightLeg,
    leftArm: actor.leftArm,
    rightArm: actor.rightArm,
    laneX,
    startZ,
    speed,
    phase,
  };
}

export function createCoastalVehicle(
  textures: SceneTextures,
  bodyColor: number,
  laneX: number,
  startZ: number,
  stallZ: number,
  speed: number,
  isRedCar = false
): CoastalVehicleActor {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.32, metalness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.14, metalness: 0.72 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88, metalness: 0.06 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.8 });
  const headlightMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 0.8 });
  const taillightMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.2 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.58, 3.85), bodyMat);
  chassis.position.y = 0.52;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, 2.05), bodyMat);
  cabin.position.set(0, 1.06, -0.18);
  cabin.castShadow = true;
  group.add(cabin);

  const glassBand = new THREE.Mesh(new THREE.BoxGeometry(1.59, 0.42, 1.88), glassMat);
  glassBand.position.set(0, 1.05, -0.18);
  group.add(glassBand);

  for (const lx of [-0.62, 0.62]) {
    const headL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.06), headlightMat);
    headL.position.set(lx, 0.56, 1.92);
    group.add(headL);

    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), taillightMat);
    tailL.position.set(lx, 0.58, -1.92);
    group.add(tailL);
  }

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
  return { group, wheels, laneX, startZ, stallZ, speed, isRedCar };
}

export function createCurlingWaveCrest(foamTexture: THREE.CanvasTexture): CurlingWaveCrestHandle {
  const width = 236;
  const segX = 76;
  const segArc = 20;

  const geo = new THREE.PlaneGeometry(width, 1, segX, segArc);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const colors = new Float32Array(pos.count * 3);
  const cBack = new THREE.Color(0x162c38);
  const cCrest = new THREE.Color(0xeef6fb);
  const cTemp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const s = clamp01(pos.getY(i) + 0.5);

    let localZ: number;
    let localY: number;
    if (s < 0.35) {
      const r = s / 0.35;
      localZ = lerp(-12.5, -1.8, r);
      localY = lerp(0.56, 0.96, r * r * (3 - 2 * r));
    } else {
      const c = (s - 0.35) / 0.65;
      const theta = lerp(-Math.PI * 0.25, Math.PI * 0.88, c);
      localZ = -1.8 + Math.sin(theta) * 3.4 + c * 2.2;
      localY = 0.66 + Math.cos(theta) * 0.36 + Math.sin(c * Math.PI) * 0.12;
    }

    const crestRipple = Math.sin(x * 0.085) * 0.055 + Math.cos(x * 0.19) * 0.03;

    pos.setXYZ(i, x, localY + crestRipple, localZ);
    uv.setXY(i, (x + width * 0.5) / 24, s * 2.4);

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
    emissive: 0x4b6a7a,
    emissiveIntensity: 0.22,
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

export function createDebrisPool(count = 64): THREE.InstancedMesh {
  const geo = new THREE.BoxGeometry(1.75, 0.28, 0.72);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.06 });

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
