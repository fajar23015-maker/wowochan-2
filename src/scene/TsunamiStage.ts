import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import {
  POS_PANTAU_ORIGIN,
  TOTAL_DURATION,
  clamp,
  computeHandRigPose,
  computePovPose,
  getSimulationSnapshot,
  groundHeightAt,
  lerp,
  smoothstep,
  type CameraMode,
  type SimulationPhase,
  type SimulationSnapshot,
} from '../simulation/timeline';
import { createSceneTextures, type SceneTextures } from './textures';
import {
  createCoastalVehicle,
  createCoastalVillager,
  createCoastalWarung,
  createCurlingWaveCrest,
  createDebrisPool,
  createEvacuationShelter,
  createEvacuationSign,
  createFirstPersonHandsRig,
  createFishingBoat,
  createGoBag,
  createNamedCharacter,
  createPalmTreeInstances,
  createPosPantauRoom,
  createRockInstances,
  createSarHelicopter,
  createSarRubberBoat,
  createSirenTower,
  createStrandedFishGroup,
  createSurvivalDeckProps,
  createUtilityPole,
  type CoastalVehicleActor,
  type CoastalVillagerActor,
  type CurlingWaveCrestHandle,
  type FirstPersonHandsRig,
  type NamedCharacterHandle,
  type PalmSwayUniforms,
  type PosPantauRoomHandle,
  type SarHelicopterHandle,
  type SarRubberBoatHandle,
  type SirenTowerHandle,
  type SurvivalDeckPropsHandle,
  type UtilityPoleHandle,
} from './models';

// Pre-allocated scratch helpers (zero GC inside render tick)
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _currentLook = new THREE.Vector3(0, 3, -30);
const _dummy = new THREE.Object3D();
const _foamColor = new THREE.Color();
const _dayFogColor = new THREE.Color(0x8bb8d6);
const _stormFogColor = new THREE.Color(0x425769);
const _duskFogColor = new THREE.Color(0x8a5c4a);
const _nightFogColor = new THREE.Color(0x060d1c);
const _dawnFogColor = new THREE.Color(0x8fa3b4);
const _morningFogColor = new THREE.Color(0x9fd0ee);
const _fogTempColor = new THREE.Color();
const _hemiSkyDay = new THREE.Color(0x9bd1f5);
const _hemiSkyNight = new THREE.Color(0x162447);
const _hemiSkyDusk = new THREE.Color(0xb87b64);
const _hemiTemp = new THREE.Color();

interface DebrisSeed {
  x: number;
  zOff: number;
  yFrac: number;
  rx: number;
  ry: number;
  rz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  sx: number;
  sy: number;
  sz: number;
}

interface SprayParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
}

export interface TsunamiStageCallbacks {
  onSnapshot: (snapshot: SimulationSnapshot) => void;
  onPhaseEnd: () => void;
  onGoBagPickup: () => void;
  onSafeZoneReached: () => void;
  onWebGlError?: (message: string) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class TsunamiStage {
  private container: HTMLElement;
  private callbacks: TsunamiStageCallbacks;
  private isSoftwareGl: boolean;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sky!: Sky;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private moonLight!: THREE.DirectionalLight;
  private textures!: SceneTextures;

  // Dynamic animated actors & water
  private oceanMesh!: THREE.Mesh;
  private oceanGeo!: THREE.PlaneGeometry;
  private oceanBasePos!: Float32Array;
  private oceanUniforms = {
    uOceanTime: { value: 0 },
    uSurgeFoam: { value: 0 },
  };
  private curlingCrest!: CurlingWaveCrestHandle;
  private debrisPool!: THREE.InstancedMesh;
  private debrisSeeds: DebrisSeed[] = [];
  private palmSwayUniforms: PalmSwayUniforms = {
    uTime: { value: 0 },
    uSwayAmp: { value: 0.25 },
  };
  private handsRig!: FirstPersonHandsRig;
  private villagers: CoastalVillagerActor[] = [];
  private vehicles: CoastalVehicleActor[] = [];
  private sirenTower!: SirenTowerHandle;
  private utilityPoles: UtilityPoleHandle[] = [];
  private posPantauRoom!: PosPantauRoomHandle;
  private strandedFish!: THREE.Group;
  private bimaActor!: NamedCharacterHandle;
  private buSariActor!: NamedCharacterHandle;
  private nenekTiniActor!: NamedCharacterHandle;
  private survivalProps!: SurvivalDeckPropsHandle;
  private sarHeli!: SarHelicopterHandle;
  private sarBoat!: SarRubberBoatHandle;
  private boats: { group: THREE.Group; baseX: number; baseY: number; baseZ: number; phase: number }[] = [];
  private goBag!: THREE.Group;
  private warungs: { group: THREE.Group; baseY: number; baseRotZ: number }[] = [];

  // Pooled spray particle ring buffer
  private readonly sprayCount = 140;
  private sprayMesh!: THREE.InstancedMesh;
  private sprayParticles: SprayParticle[] = [];
  private sprayCursor = 0;

  // Simulation playback state
  private phase: SimulationPhase = 'title';
  private simTime = 0;
  private playbackSpeed = 1.0;
  private elapsedReal = 0;
  private lastTickMs = 0;
  private lastHudEmitMs = 0;
  private frameId = 0;
  private disposed = false;
  private lastCameraMode: CameraMode = 'pov';

  // User interactive look-around offset (yaw/pitch)
  private lookYaw = 0;
  private lookPitch = 0;
  private targetLookYaw = 0;
  private targetLookPitch = 0;
  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private keysHeld = new Set<string>();

  // Milestone flags
  private goBagTriggered = false;
  private safeZoneTriggered = false;

  // Trauma camera shake
  private shakeTrauma = 0;

  // Deterministic MP4 export mode state
  private exporting = false;
  private savedExportState: {
    phase: SimulationPhase;
    simTime: number;
    elapsedReal: number;
    lookYaw: number;
    lookPitch: number;
    targetLookYaw: number;
    targetLookPitch: number;
    fov: number;
    shakeTrauma: number;
    goBagTriggered: boolean;
    safeZoneTriggered: boolean;
  } | null = null;

  constructor(container: HTMLElement, callbacks: TsunamiStageCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.initScene();
    this.attachEvents();
    this.startLoop();
  }

  public isSoftwareWebGL(): boolean {
    return this.isSoftwareGl;
  }

  private initScene(): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.callbacks.onWebGlError?.('Browser tidak mendukung WebGL2 untuk simulasi 3D.');
      return;
    }

    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(_dayFogColor.getHex(), 0.0026);

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.15, 620);
    this.camera.position.set(-3.2, 6.2, 22);
    _currentLook.set(2.5, 3.2, -16);
    this.scene.add(this.camera);

    // First-person POV hands rig attached to camera local space
    this.handsRig = createFirstPersonHandsRig();
    this.handsRig.group.visible = false;
    this.camera.add(this.handsRig.group);

    // Mandatory RoomEnvironment + PMREMGenerator
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Procedural Sky
    this.sky = new Sky();
    this.sky.scale.setScalar(1100);
    this.scene.add(this.sky);
    const skyUniforms = this.sky.material.uniforms;
    skyUniforms['turbidity'].value = 4.2;
    skyUniforms['rayleigh'].value = 1.65;
    skyUniforms['mieCoefficient'].value = 0.004;
    skyUniforms['mieDirectionalG'].value = 0.78;
    this.updateSkyElevation(26, 118);

    // Balanced Key Light + Hemisphere Fill + Subtle Night Moon Rim Light
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    this.sunLight.position.set(-38, 48, -28);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 180;
    const d = 62;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    this.hemiLight = new THREE.HemisphereLight(0x9bd1f5, 0x6b5a45, 0.95);
    this.scene.add(this.hemiLight);

    this.moonLight = new THREE.DirectionalLight(0x93c5fd, 0);
    this.moonLight.position.set(28, 52, -30);
    this.scene.add(this.moonLight);

    this.textures = createSceneTextures(this.renderer);

    this.buildTerrainAndRoad();
    this.buildOceanSurface();
    this.buildCoastalVillageAndLandmarks();
    this.buildScriptCutscenesAndCharacters();
    this.buildSprayPool();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    const initialSnap = getSimulationSnapshot(0);
    this.updateOceanMesh(initialSnap, 0);
    this.updateAtmosphereAndActors(initialSnap, 0.016);
    this.updateCamera(initialSnap, 0.016);
    this.renderer.render(this.scene, this.camera);
  }

  private updateSkyElevation(elevationDeg: number, azimuthDeg: number): void {
    const phi = THREE.MathUtils.degToRad(90 - elevationDeg);
    const theta = THREE.MathUtils.degToRad(azimuthDeg);
    const sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
    this.sky.material.uniforms['sunPosition'].value.copy(sunDir);
  }

  private buildTerrainAndRoad(): void {
    const width = 260;
    const depth = 290;
    const segW = 72;
    const segD = 96;
    const geo = new THREE.PlaneGeometry(width, depth, segW, segD);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cSand = new THREE.Color(0xcab286);
    const cWetSand = new THREE.Color(0x8e7959);
    const cGrass = new THREE.Color(0x4f773b);
    const cHill = new THREE.Color(0x3f6331);
    const tempC = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i) + 5;
      pos.setZ(i, z);

      const headland = smoothstep(30, 88, Math.abs(x)) * smoothstep(-10, 45, z) * 14;
      const y = groundHeightAt(x, z) + headland;
      pos.setY(i, y);

      if (z < -6) {
        tempC.copy(cWetSand);
      } else if (z < 6) {
        tempC.copy(cWetSand).lerp(cSand, smoothstep(-6, 4, z));
      } else if (z < 36) {
        tempC.copy(cSand).lerp(cGrass, smoothstep(6, 14, z));
      } else {
        tempC.copy(cGrass).lerp(cHill, smoothstep(36, 72, z));
      }

      colors[i * 3] = tempC.r;
      colors[i * 3 + 1] = tempC.g;
      colors[i * 3 + 2] = tempC.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: this.textures.sandAlbedo,
      bumpMap: this.textures.sandBump,
      bumpScale: 0.08,
      roughness: 0.9,
      metalness: 0.02,
    });
    const terrain = new THREE.Mesh(geo, terrainMat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    const roadSegs = 48;
    const roadGeo = new THREE.PlaneGeometry(6.8, 66, 4, roadSegs);
    roadGeo.rotateX(-Math.PI / 2);
    const rPos = roadGeo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const rx = rPos.getX(i);
      const rz = rPos.getZ(i) + 39;
      rPos.setZ(i, rz);
      rPos.setY(i, groundHeightAt(rx, rz) + 0.07);
    }
    roadGeo.computeVertexNormals();

    const roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.roadAlbedo,
      bumpMap: this.textures.roadBump,
      bumpScale: 0.04,
      roughness: 0.78,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.receiveShadow = true;
    this.scene.add(road);

    // Slatted Wooden Coastal Boardwalk Pier extending toward ocean
    const pierGroup = new THREE.Group();
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x84593c, roughness: 0.82 });
    const stringerMat = new THREE.MeshStandardMaterial({ color: 0x573a27, roughness: 0.86 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x452d1e, roughness: 0.88 });

    for (const sx of [-4.1, -0.3]) {
      const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 16.2), stringerMat);
      stringer.position.set(sx, 1.98, -2.5);
      stringer.castShadow = true;
      pierGroup.add(stringer);
    }

    const plankGeo = new THREE.BoxGeometry(4.2, 0.08, 0.44);
    for (let pz = -10.2; pz <= 5.2; pz += 0.5) {
      const plank = new THREE.Mesh(plankGeo, deckMat);
      plank.position.set(-2.2, 2.12, pz);
      plank.castShadow = true;
      plank.receiveShadow = true;
      pierGroup.add(plank);
    }

    for (const pz of [-9.5, -5, -0.5, 4]) {
      for (const px of [-4.0, -0.4]) {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 8), postMat);
        pile.position.set(px, 0.85, pz);
        pile.castShadow = true;
        pierGroup.add(pile);
      }
    }
    this.scene.add(pierGroup);
  }

  private buildOceanSurface(): void {
    this.oceanGeo = new THREE.PlaneGeometry(270, 250, 74, 92);
    this.oceanGeo.rotateX(-Math.PI / 2);

    const pos = this.oceanGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setZ(i, pos.getZ(i) - 55); // spans -180 to +70 (reaches Shelter base!)
    }
    this.oceanBasePos = new Float32Array(pos.array.length);
    this.oceanBasePos.set(pos.array);

    const colors = new Float32Array(pos.count * 3);
    this.oceanGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const oceanMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      vertexColors: true,
      normalMap: this.textures.waterNormalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 0.88,
      clearcoatRoughness: 0.12,
      transparent: true,
      opacity: 0.94,
    });

    oceanMat.onBeforeCompile = (shader) => {
      shader.uniforms.uFoamMap = { value: this.textures.foamStreakMap };
      shader.uniforms.uOceanTime = this.oceanUniforms.uOceanTime;
      shader.uniforms.uSurgeFoam = this.oceanUniforms.uSurgeFoam;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec2 vOceanWorldUv;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vOceanWorldUv = vec2(position.x * 0.048, position.z * 0.048);`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D uFoamMap;
          uniform float uOceanTime;
          uniform float uSurgeFoam;
          varying vec2 vOceanWorldUv;`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec2 foamUvA = vOceanWorldUv * vec2(1.0, 1.35) + vec2(sin(uOceanTime * 0.35) * 0.07, -uOceanTime * 0.26);
          vec2 foamUvB = vOceanWorldUv * vec2(1.8, 2.2) + vec2(-uOceanTime * 0.06, -uOceanTime * 0.19);
          float streak = texture2D(uFoamMap, foamUvA).r * 0.65 + texture2D(uFoamMap, foamUvB).r * 0.35;
          float foamBlend = clamp(streak * (0.24 + uSurgeFoam * 0.6), 0.0, 0.8);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.98, 1.0), foamBlend);`
        );
    };
    oceanMat.customProgramCacheKey = () => 'tsunami-ocean-shader-v1';

    this.oceanMesh = new THREE.Mesh(this.oceanGeo, oceanMat);
    this.oceanMesh.receiveShadow = true;
    this.scene.add(this.oceanMesh);

    this.curlingCrest = createCurlingWaveCrest(this.textures.foamStreakMap);
    this.scene.add(this.curlingCrest.mesh);

    const debrisCount = 64;
    this.debrisPool = createDebrisPool(debrisCount);
    for (let i = 0; i < debrisCount; i++) {
      this.debrisSeeds.push({
        x: (Math.random() - 0.5) * 68,
        zOff: (Math.random() - 0.5) * 14,
        yFrac: 0.35 + Math.random() * 0.62,
        rx: Math.random() * Math.PI,
        ry: Math.random() * Math.PI,
        rz: Math.random() * Math.PI,
        spinX: (Math.random() - 0.5) * 3.5,
        spinY: (Math.random() - 0.5) * 2.8,
        spinZ: (Math.random() - 0.5) * 3.5,
        sx: 0.8 + Math.random() * 1.4,
        sy: 0.8 + Math.random() * 1.2,
        sz: 0.8 + Math.random() * 1.3,
      });
    }
    this.scene.add(this.debrisPool);
  }

  private buildCoastalVillageAndLandmarks(): void {
    const warungPlacements = [
      { x: -9.5, z: 10.5, rotY: Math.PI * 0.45, wall: 0xefe5d6, trim: 0x0284c7 },
      { x: 9.2, z: 12.0, rotY: -Math.PI * 0.42, wall: 0xe2e8f0, trim: 0x15803d },
      { x: -10.8, z: 22.0, rotY: Math.PI * 0.48, wall: 0xfde68a, trim: 0xb45309 },
      { x: 10.5, z: 25.0, rotY: -Math.PI * 0.5, wall: 0xe8dfd1, trim: 0x1d4ed8 },
      { x: -16.5, z: 16.5, rotY: Math.PI * 0.1, wall: 0xdbeafe, trim: 0x0f766e },
      { x: 17.5, z: 19.0, rotY: -Math.PI * 0.12, wall: 0xf3e8ff, trim: 0x7c3aed },
    ];

    warungPlacements.forEach((w) => {
      const g = createCoastalWarung(this.textures, w.wall, w.trim);
      const gy = groundHeightAt(w.x, w.z);
      g.position.set(w.x, gy, w.z);
      g.rotation.y = w.rotY;
      this.scene.add(g);
      this.warungs.push({ group: g, baseY: gy, baseRotZ: 0 });
    });

    // Sparking Utility Poles along roadside (Babak 1)
    const poleCoords = [
      { x: -4.8, z: 10.2 },
      { x: 4.9, z: 19.5 },
      { x: -4.9, z: 28.0 },
    ];
    poleCoords.forEach((pc) => {
      const pole = createUtilityPole(this.textures);
      pole.group.position.set(pc.x, groundHeightAt(pc.x, pc.z), pc.z);
      this.scene.add(pole.group);
      this.utilityPoles.push(pole);
    });

    const boatConfigs = [
      { x: -11, z: -20, rotY: 0.25, color: 0x0284c7 },
      { x: 9, z: -26, rotY: -0.35, color: 0xdc2626 },
      { x: 18, z: -15, rotY: 0.15, color: 0x16a34a },
    ];
    boatConfigs.forEach((b, idx) => {
      const group = createFishingBoat(this.textures, b.color);
      group.position.set(b.x, 0.2, b.z);
      group.rotation.y = b.rotY;
      this.scene.add(group);
      this.boats.push({ group, baseX: b.x, baseY: 0.2, baseZ: b.z, phase: idx * 1.9 });
    });

    this.sirenTower = createSirenTower(this.textures);
    const sx = 8.4;
    const sz = 6.5;
    this.sirenTower.group.position.set(sx, groundHeightAt(sx, sz), sz);
    this.scene.add(this.sirenTower.group);

    const signPositions: { x: number; z: number; rotY: number; variant: 'right' | 'up' }[] = [
      { x: 4.5, z: 14.5, rotY: -0.25, variant: 'right' },
      { x: -4.6, z: 27.5, rotY: 0.2, variant: 'up' },
      { x: 4.6, z: 42.0, rotY: -0.15, variant: 'up' },
      { x: -4.8, z: 58.0, rotY: 0.12, variant: 'up' },
    ];
    signPositions.forEach((sp) => {
      const sign = createEvacuationSign(this.textures, sp.variant);
      sign.position.set(sp.x, groundHeightAt(sp.x, sp.z), sp.z);
      sign.rotation.y = sp.rotY;
      this.scene.add(sign);
    });

    // Emergency Go-Bag (Tas Siaga Bencana) along road at z = 23
    this.goBag = createGoBag(this.textures);
    const gx = 2.6;
    const gz = 23.0;
    this.goBag.position.set(gx, groundHeightAt(gx, gz), gz);
    this.goBag.rotation.y = 0.4;
    this.scene.add(this.goBag);

    // 3-Story Tsunami Evacuation Shelter (+18m hilltop at z = 76)
    const shelter = createEvacuationShelter(this.textures);
    shelter.position.set(0, groundHeightAt(0, 76), 76);
    this.scene.add(shelter);

    const palmCoords = [
      [-15, 4], [-22, 6], [-28, 11], [15, 4], [23, 7], [30, 12],
      [-18, 28], [-25, 34], [19, 30], [27, 36], [-14, 44], [14, 46],
      [-20, 56], [20, 58], [-15, 68], [16, 68], [-34, 18], [34, 22],
      [-28, 48], [29, 50], [-24, 72], [24, 74],
    ];
    const palmPositions = palmCoords.map(([x, z]) => ({
      x,
      y: groundHeightAt(x, z),
      z,
    }));
    this.scene.add(createPalmTreeInstances(palmPositions, this.textures, this.palmSwayUniforms));

    const rockCoords: { x: number; z: number; scale: number }[] = [
      { x: -26, z: -4, scale: 1.8 },
      { x: -32, z: -8, scale: 2.5 },
      { x: 24, z: -5, scale: 1.7 },
      { x: 31, z: -10, scale: 2.8 },
      { x: -38, z: 2, scale: 3.1 },
      { x: 39, z: 4, scale: 3.3 },
      { x: -14, z: 38, scale: 1.2 },
      { x: 13, z: 40, scale: 1.4 },
      { x: -16, z: 54, scale: 1.5 },
      { x: 15, z: 56, scale: 1.6 },
      { x: -19, z: 65, scale: 1.9 },
      { x: 18, z: 66, scale: 1.8 },
    ];
    this.scene.add(
      createRockInstances(
        rockCoords.map((r) => ({ x: r.x, y: groundHeightAt(r.x, r.z), z: r.z, scale: r.scale }))
      )
    );

    const villagerConfigs = [
      { laneX: -2.9, startZ: 12.0, speed: 2.0, shirt: 0xef4444, pants: 0x1e293b, phase: 0.2 },
      { laneX: 2.8, startZ: 15.5, speed: 2.15, shirt: 0x38bdf8, pants: 0x334155, phase: 1.1 },
      { laneX: -2.4, startZ: 19.0, speed: 2.25, shirt: 0xfacc15, pants: 0x1e293b, phase: 2.3 },
      { laneX: 2.6, startZ: 22.0, speed: 2.05, shirt: 0x10b981, pants: 0x0f172a, phase: 3.4 },
      { laneX: 2.9, startZ: 29.0, speed: 2.1, shirt: 0xa855f7, pants: 0x334155, phase: 0.9 },
      { laneX: -2.8, startZ: 34.0, speed: 2.0, shirt: 0xe2e8f0, pants: 0x1e3a8a, phase: 2.8 },
    ];
    villagerConfigs.forEach((v) => {
      const actor = createCoastalVillager(
        this.textures,
        v.shirt,
        v.pants,
        v.laneX,
        v.startZ,
        v.speed,
        v.phase
      );
      actor.group.position.set(v.laneX, groundHeightAt(v.laneX, v.startZ), v.startZ);
      this.scene.add(actor.group);
      this.villagers.push(actor);
    });

    // Gridlocked traffic vehicles (including Bima's red car!)
    const vehicleConfigs = [
      { laneX: -1.75, startZ: 14.0, stallZ: 27.5, speed: 1.4, color: 0xe11d48, isRedCar: true },
      { laneX: -1.75, startZ: 21.0, stallZ: 33.5, speed: 1.3, color: 0x94a3b8, isRedCar: false },
      { laneX: -1.75, startZ: 28.0, stallZ: 39.0, speed: 1.2, color: 0x2563eb, isRedCar: false },
    ];
    vehicleConfigs.forEach((c) => {
      const car = createCoastalVehicle(
        this.textures,
        c.color,
        c.laneX,
        c.startZ,
        c.stallZ,
        c.speed,
        c.isRedCar
      );
      car.group.position.set(c.laneX, groundHeightAt(c.laneX, c.startZ), c.startZ);
      this.scene.add(car.group);
      this.vehicles.push(car);
    });
  }

  private buildScriptCutscenesAndCharacters(): void {
    // 1. Isolated Pos Pantau Room (Babak 1 Cutscene at POS_PANTAU_ORIGIN)
    this.posPantauRoom = createPosPantauRoom(this.textures);
    this.posPantauRoom.group.position.set(
      POS_PANTAU_ORIGIN.x,
      POS_PANTAU_ORIGIN.y,
      POS_PANTAU_ORIGIN.z
    );
    this.scene.add(this.posPantauRoom.group);

    // 2. Stranded fish exposed during Babak 2 drawdown
    this.strandedFish = createStrandedFishGroup();
    this.strandedFish.visible = false;
    this.scene.add(this.strandedFish);

    // 3. Named Characters: Bima, Bu Sari + Balita, Nenek Tini
    this.bimaActor = createNamedCharacter(this.textures, {
      shirtColor: 0x334155,
      pantsColor: 0x1e293b,
      hairColor: 0x0f172a,
      hasWoundedLeg: true,
      hasFoilBlanket: true,
    });
    this.scene.add(this.bimaActor.group);

    this.buSariActor = createNamedCharacter(this.textures, {
      shirtColor: 0x0d9488,
      pantsColor: 0x334155,
      hairColor: 0x1c1917,
      hasHijabOrBun: true,
      hasToddler: true,
    });
    this.scene.add(this.buSariActor.group);

    this.nenekTiniActor = createNamedCharacter(this.textures, {
      shirtColor: 0xb45309,
      pantsColor: 0x451a03,
      hairColor: 0xcbd5e1,
      hasHijabOrBun: true,
    });
    this.scene.add(this.nenekTiniActor.group);

    // 4. Survival Supplies on Floor 3 Deck (y = 18.0 + 5.18 = 23.18)
    this.survivalProps = createSurvivalDeckProps(this.textures);
    this.survivalProps.group.position.set(0, 18.0 + 5.18, 0);
    this.survivalProps.group.visible = false;
    this.scene.add(this.survivalProps.group);

    // 5. SAR Helicopter & SAR Rubber Boat for Babak 8
    this.sarHeli = createSarHelicopter();
    this.sarHeli.group.visible = false;
    this.scene.add(this.sarHeli.group);

    this.sarBoat = createSarRubberBoat(this.textures);
    this.sarBoat.group.visible = false;
    this.scene.add(this.sarBoat.group);
  }

  private buildSprayPool(): void {
    const geo = new THREE.DodecahedronGeometry(0.35, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.55,
      metalness: 0.05,
      transparent: true,
      opacity: 0.88,
    });
    this.sprayMesh = new THREE.InstancedMesh(geo, mat, this.sprayCount);
    this.sprayMesh.frustumCulled = false;

    for (let i = 0; i < this.sprayCount; i++) {
      this.sprayParticles.push({
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.sprayMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.sprayMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.sprayMesh);
  }

  private spawnSprayBurst(x: number, y: number, z: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.sprayParticles[this.sprayCursor];
      this.sprayCursor = (this.sprayCursor + 1) % this.sprayCount;
      p.x = x + (Math.random() - 0.5) * 18;
      p.y = y + Math.random() * 1.5;
      p.z = z + (Math.random() - 0.5) * 3;
      p.vx = (Math.random() - 0.5) * 5;
      p.vy = 3.5 + Math.random() * 6.5;
      p.vz = 4 + Math.random() * 8;
      p.life = 0;
      p.maxLife = 0.8 + Math.random() * 0.9;
      p.scale = 0.6 + Math.random() * 1.4;
    }
  }

  private updateOceanMesh(snapshot: SimulationSnapshot, realTime: number): void {
    const pos = this.oceanGeo.attributes.position;
    const col = this.oceanGeo.attributes.color;
    const { baseSeaLevel, waveFrontZ, waveWallHeight, surgeProgress, turbulence, recedeFactor } =
      snapshot.ocean;

    const cDeep = { r: 0.02, g: 0.14, b: 0.28 };
    const cTurquoise = { r: 0.05, g: 0.36, b: 0.48 };
    const cMuddy = { r: 0.09, g: 0.15, b: 0.18 };
    const cFoam = { r: 0.94, g: 0.97, b: 1.0 };

    for (let i = 0; i < pos.count; i++) {
      const bx = this.oceanBasePos[i * 3];
      const bz = this.oceanBasePos[i * 3 + 2];

      const swell =
        Math.sin(bx * 0.09 + realTime * 1.6) * 0.22 * (0.5 + turbulence) +
        Math.cos(bz * 0.12 - realTime * 2.1) * 0.18 * (0.5 + turbulence);

      const distFromCrest = bz - waveFrontZ;
      let wall = 0;
      let foam = 0;

      if (surgeProgress > 0.02 && snapshot.time < 175) {
        if (distFromCrest > 0) {
          const frontDecay = Math.exp(-(distFromCrest * distFromCrest) / 48);
          wall = waveWallHeight * frontDecay;
          foam = Math.exp(-(distFromCrest * distFromCrest) / 18) * 0.95;
        } else {
          const behind = Math.abs(distFromCrest);
          const crestPeak = Math.exp(-(behind * behind) / 140);
          const boreShelf = smoothstep(82, 0, behind) * 0.62;
          wall = waveWallHeight * Math.max(crestPeak, boreShelf);
          foam = Math.exp(-(behind * behind) / 36) * 0.85;
        }
      }

      const drawdownDip = bz > -35 ? -recedeFactor * 1.8 * smoothstep(-35, 10, bz) : 0;
      const waterY = baseSeaLevel + swell + wall + drawdownDip;
      pos.setY(i, waterY);

      const shoreFoam =
        Math.abs(waterY - groundHeightAt(bx, bz)) < 0.5 && bz > -20 ? 0.55 : 0;
      const totalFoam = clamp(foam + shoreFoam, 0, 1);

      const muddyMix = clamp(surgeProgress * 0.92, 0, 1);
      const baseR = lerp(lerp(cDeep.r, cTurquoise.r, smoothstep(-100, 0, bz)), cMuddy.r, muddyMix);
      const baseG = lerp(lerp(cDeep.g, cTurquoise.g, smoothstep(-100, 0, bz)), cMuddy.g, muddyMix);
      const baseB = lerp(lerp(cDeep.b, cTurquoise.b, smoothstep(-100, 0, bz)), cMuddy.b, muddyMix);

      _foamColor.setRGB(
        lerp(baseR, cFoam.r, totalFoam),
        lerp(baseG, cFoam.g, totalFoam),
        lerp(baseB, cFoam.b, totalFoam)
      );
      col.setXYZ(i, _foamColor.r, _foamColor.g, _foamColor.b);
    }

    pos.needsUpdate = true;
    col.needsUpdate = true;
    this.oceanGeo.computeVertexNormals();

    this.oceanUniforms.uOceanTime.value = realTime;
    this.oceanUniforms.uSurgeFoam.value = clamp(surgeProgress * 0.8 + turbulence * 0.4, 0, 1);
    this.textures.waterNormalMap.offset.set(
      Math.sin(realTime * 0.22) * 0.14,
      -realTime * (0.09 + surgeProgress * 0.16)
    );

    const crestVisible =
      surgeProgress > 0.08 && waveWallHeight > 2.4 && snapshot.time >= 95 && snapshot.time < 156;
    this.curlingCrest.mesh.visible = crestVisible;
    if (crestVisible) {
      this.curlingCrest.mesh.position.set(0, baseSeaLevel, waveFrontZ + 1.2);
      this.curlingCrest.mesh.scale.set(1, waveWallHeight * 0.95, 1.15 + surgeProgress * 0.4);
      this.curlingCrest.foamTexture.offset.set(
        realTime * 0.04,
        -realTime * (0.65 + surgeProgress * 0.55)
      );
      const crestMat = this.curlingCrest.mesh.material as THREE.MeshStandardMaterial;
      crestMat.opacity = clamp(
        smoothstep(95, 110, snapshot.time) * (1 - smoothstep(144, 156, snapshot.time)),
        0,
        0.94
      );
    }

    // Floating debris planks in wave & post-flood murky waters
    const debrisActive = snapshot.time >= 106 && snapshot.time < 285;
    for (let i = 0; i < this.debrisSeeds.length; i++) {
      const s = this.debrisSeeds[i];
      if (!debrisActive) {
        _dummy.position.set(0, -60, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.debrisPool.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const dz =
        snapshot.time < 155
          ? waveFrontZ - 3.5 + s.zOff + Math.sin(realTime * 1.8 + i) * 2.2
          : 25 + (i % 12) * 3.8 + Math.sin(realTime * 0.4 + i) * 1.5;
      const dx = s.x + Math.cos(realTime * 0.9 + i * 0.7) * 2.0;
      const waterSurface =
        snapshot.time < 155
          ? baseSeaLevel + waveWallHeight * s.yFrac
          : baseSeaLevel + 0.08;
      const dy = Math.max(groundHeightAt(dx, dz) + 0.2, waterSurface);

      _dummy.position.set(dx, dy, dz);
      _dummy.rotation.set(
        s.rx + (snapshot.time < 155 ? realTime * s.spinX : 0.05),
        s.ry + realTime * (snapshot.time < 155 ? s.spinY : 0.08),
        s.rz + (snapshot.time < 155 ? realTime * s.spinZ : 0.05)
      );
      _dummy.scale.set(s.sx, s.sy, s.sz);
      _dummy.updateMatrix();
      this.debrisPool.setMatrixAt(i, _dummy.matrix);
    }
    this.debrisPool.instanceMatrix.needsUpdate = true;
  }

  private updateSprayParticles(dt: number, snapshot: SimulationSnapshot): void {
    const { waveFrontZ, waveWallHeight, surgeProgress } = snapshot.ocean;
    if (
      this.phase === 'playing' &&
      snapshot.time >= 108 &&
      snapshot.time <= 152 &&
      surgeProgress > 0.25 &&
      waveWallHeight > 4.5 &&
      Math.random() < 0.65
    ) {
      this.spawnSprayBurst(
        (Math.random() - 0.5) * 38,
        waveWallHeight * 0.65,
        waveFrontZ,
        this.isSoftwareGl ? 3 : 7
      );
    }

    for (let i = 0; i < this.sprayCount; i++) {
      const p = this.sprayParticles[i];
      if (p.scale <= 0.001) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.scale = 0;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.sprayMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= 14.0 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const fade = 1 - p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.setScalar(p.scale * fade);
      _dummy.updateMatrix();
      this.sprayMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.sprayMesh.instanceMatrix.needsUpdate = true;
  }

  private updateAtmosphereAndActors(snapshot: SimulationSnapshot, dt: number): void {
    const t = snapshot.time;

    // 1. Dynamic 8-Chapter Sky, Fog & Day-Dusk-Night-Dawn-Morning Cycle
    let skyElev = 26;
    let sunIntensity = 2.2;
    let hemiIntensity = 0.95;
    let moonIntensity = 0;
    let fogDensity = 0.0024;
    _fogTempColor.copy(_dayFogColor);
    _hemiTemp.copy(_hemiSkyDay);

    if (t < 35) {
      // Day
      skyElev = 26;
      sunIntensity = 2.2;
    } else if (t < 155) {
      // Storm overcast
      const stormIn = smoothstep(35, 65, t);
      skyElev = lerp(26, 16, stormIn);
      sunIntensity = lerp(2.2, 1.35, stormIn);
      _fogTempColor.lerp(_stormFogColor, stormIn * 0.85);
      fogDensity = lerp(0.0024, 0.0038, stormIn);
    } else if (t < 195) {
      // Dusk (Senja suram pasca-tsunami)
      const duskP = smoothstep(155, 175, t);
      skyElev = lerp(14, 2.5, duskP);
      sunIntensity = lerp(1.3, 0.45, duskP);
      hemiIntensity = lerp(0.85, 0.48, duskP);
      _fogTempColor.copy(_stormFogColor).lerp(_duskFogColor, duskP);
      _hemiTemp.lerp(_hemiSkyDusk, duskP);
      fogDensity = 0.0042;
    } else if (t < 245) {
      // Dark Night (Gelap gulita + senter darurat)
      const nightIn = smoothstep(195, 203, t);
      skyElev = lerp(2.0, -4.0, nightIn);
      sunIntensity = lerp(0.35, 0.04, nightIn);
      hemiIntensity = lerp(0.4, 0.22, nightIn);
      moonIntensity = lerp(0.1, 0.42, nightIn);
      _fogTempColor.copy(_duskFogColor).lerp(_nightFogColor, nightIn);
      _hemiTemp.copy(_hemiSkyDusk).lerp(_hemiSkyNight, nightIn);
      fogDensity = 0.0065;
    } else if (t < 275) {
      // Foggy Dawn (Fajar berkabut)
      const dawnP = smoothstep(245, 268, t);
      skyElev = lerp(-2.0, 9.0, dawnP);
      sunIntensity = lerp(0.1, 1.25, dawnP);
      hemiIntensity = lerp(0.28, 0.78, dawnP);
      moonIntensity = lerp(0.35, 0, dawnP);
      _fogTempColor.copy(_nightFogColor).lerp(_dawnFogColor, dawnP);
      _hemiTemp.copy(_hemiSkyNight).lerp(_hemiSkyDay, dawnP * 0.85);
      fogDensity = lerp(0.0065, 0.0048, dawnP);
    } else {
      // Morning (Pagi cerah penyelamatan Tim SAR)
      const mornP = smoothstep(275, 286, t);
      skyElev = lerp(9.0, 24.0, mornP);
      sunIntensity = lerp(1.3, 2.15, mornP);
      hemiIntensity = lerp(0.8, 0.98, mornP);
      _fogTempColor.copy(_dawnFogColor).lerp(_morningFogColor, mornP);
      fogDensity = lerp(0.0045, 0.0022, mornP);
    }

    (this.scene.fog as THREE.FogExp2).color.copy(_fogTempColor);
    (this.scene.fog as THREE.FogExp2).density = fogDensity;
    this.sunLight.intensity = sunIntensity;
    this.hemiLight.intensity = hemiIntensity;
    this.hemiLight.color.copy(_hemiTemp);
    this.moonLight.intensity = moonIntensity;
    this.sky.visible = snapshot.lightingMood !== 'night';
    this.scene.background = snapshot.lightingMood === 'night' ? _nightFogColor : null;
    this.updateSkyElevation(skyElev, 118);

    // Palms wind & quake sway
    this.palmSwayUniforms.uTime.value = this.elapsedReal;
    this.palmSwayUniforms.uSwayAmp.value =
      0.2 + snapshot.quakeIntensity * 0.95 + (t >= 90 && t <= 155 ? 0.75 : 0.1);

    // Electric Sparks on utility poles in Babak 1 (2..12.8s)
    const sparkBlink = snapshot.sparksActive && Math.sin(this.elapsedReal * 38) > 0.25;
    this.utilityPoles.forEach((pole, idx) => {
      pole.sparkMeshA.visible = sparkBlink && (idx % 2 === 0 || Math.cos(this.elapsedReal * 29) > 0);
      pole.sparkMeshB.visible = sparkBlink && Math.sin(this.elapsedReal * 43 + idx) > 0;
      pole.sparkLight.intensity = pole.sparkMeshA.visible ? 12 : 0;
    });

    // Pos Pantau cutscene animations (Pak Darma + blinking alert screen)
    const inPosPantau = snapshot.cameraMode === 'cutscene_pos_pantau';
    this.posPantauRoom.group.visible = inPosPantau;
    if (inPosPantau) {
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsedReal * 9.5);
      this.posPantauRoom.screenMat.emissiveIntensity = 0.45 + pulse * 0.85;
      this.posPantauRoom.alarmLight.intensity = 1.2 + pulse * 3.8;
      // Pak Darma reaches forward to press EWS red button & leans toward mic
      const pressPhase = smoothstep(14.0, 16.5, t);
      this.posPantauRoom.darmaRightArm.rotation.x = -0.85 * pressPhase;
      this.posPantauRoom.darmaHead.rotation.x = 0.12 * Math.sin(this.elapsedReal * 5);
    }

    // Stranded flopping fish during Babak 2 drawdown
    this.strandedFish.visible = snapshot.ocean.recedeFactor > 0.28 && t < 68;
    if (this.strandedFish.visible) {
      this.strandedFish.children.forEach((fish, i) => {
        fish.rotation.z = Math.sin(this.elapsedReal * 14 + i * 1.7) * 0.28;
        fish.position.y = -0.25 + Math.abs(Math.sin(this.elapsedReal * 11 + i)) * 0.16;
      });
    }

    // Siren tower flashing red/amber beacon
    if (snapshot.sirenActive && this.phase === 'playing') {
      const flash = 0.5 + 0.5 * Math.sin(this.elapsedReal * 10.5);
      const mat = this.sirenTower.beaconMesh.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.4 + flash * 3.8;
      this.sirenTower.beaconLight.intensity = flash * 16;
    } else {
      const mat = this.sirenTower.beaconMesh.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.2;
      this.sirenTower.beaconLight.intensity = 0;
    }

    // Boats bobbing, stranding on dry seafloor during drawdown, and sweeping inland during surge
    const { baseSeaLevel, waveFrontZ, surgeProgress, waveWallHeight } = snapshot.ocean;
    this.boats.forEach((b) => {
      const hitByWave = waveFrontZ > b.baseZ - 6 && surgeProgress > 0.35;
      const targetZ = hitByWave
        ? lerp(b.baseZ, Math.min(28, b.baseZ + 38), surgeProgress)
        : b.baseZ;
      const seabedY = groundHeightAt(b.baseX, targetZ);
      const waterSurface = baseSeaLevel + (hitByWave ? waveWallHeight * 0.42 : 0);
      const floatY = Math.max(seabedY + 0.05, waterSurface);

      b.group.position.z = THREE.MathUtils.damp(b.group.position.z, targetZ, 3.5, dt);
      b.group.position.y = THREE.MathUtils.damp(
        b.group.position.y,
        floatY + Math.sin(this.elapsedReal * 2.2 + b.phase) * (waterSurface > seabedY + 0.3 ? 0.12 : 0.01),
        4.5,
        dt
      );
      b.group.rotation.z =
        waterSurface <= seabedY + 0.25
          ? 0.38 // tilted sideways on dry sand during drawdown
          : Math.sin(this.elapsedReal * 1.9 + b.phase) * (hitByWave ? 0.25 : 0.06);
      b.group.rotation.x = hitByWave ? -0.18 : Math.cos(this.elapsedReal * 1.5 + b.phase) * 0.04;
    });

    // Coastal Warungs seismic rattle
    const q = snapshot.quakeIntensity;
    this.warungs.forEach((w, idx) => {
      const rattle = q > 0 ? Math.sin(this.elapsedReal * 28 + idx * 1.7) * 0.025 * q : 0;
      w.group.rotation.z = rattle;
    });

    // Villagers fleeing inland after Babak 2 warning (t >= 44s)
    const runWindow = Math.max(0, t - 44.0);
    this.villagers.forEach((v, idx) => {
      const targetZ = Math.min(72.4, v.startZ + runWindow * v.speed);
      const reachedShelter = targetZ >= 72.2;
      const gy = groundHeightAt(v.laneX, targetZ);
      v.group.position.set(v.laneX, gy, targetZ);
      if (reachedShelter) {
        v.group.rotation.y = Math.PI;
        v.group.rotation.x = 0;
        v.leftLeg.rotation.x = 0;
        v.rightLeg.rotation.x = 0;
      } else if (runWindow > 0.2) {
        const stride = this.elapsedReal * (8.2 + (idx % 3) * 0.8) + v.phase;
        const swing = Math.sin(stride);
        v.group.rotation.y = 0;
        v.group.position.y = gy + Math.abs(swing) * 0.06;
        v.leftLeg.rotation.x = swing * 0.7;
        v.rightLeg.rotation.x = -swing * 0.7;
        v.leftArm.rotation.x = -swing * 0.6;
        v.rightArm.rotation.x = swing * 0.6;
      } else {
        v.group.rotation.y = Math.PI + Math.sin(this.elapsedReal * 0.9 + v.phase) * 0.3;
      }
    });

    // Gridlocked vehicles in Babak 3 (t >= 60..112s) + washed/partially submerged after tsunami
    const driveTime = Math.max(0, t - 60.0);
    this.vehicles.forEach((car) => {
      const baseZ = Math.min(car.stallZ, car.startZ + driveTime * car.speed);
      const drift = t > 118 ? smoothstep(118, 146, t) * 14 : 0;
      const z = baseZ + drift;
      const gy = groundHeightAt(car.laneX, z);
      car.group.position.set(
        car.laneX + (t > 125 ? Math.sin(car.startZ) * 1.4 : 0),
        t > 125 ? Math.max(gy, baseSeaLevel - 0.8) : gy,
        z
      );
      car.group.rotation.z = t > 125 ? 0.22 : 0;
      if (baseZ < car.stallZ - 0.05 && driveTime > 0 && t < 110) {
        car.wheels.forEach((w) => {
          w.rotation.x += dt * 4.5;
        });
      }
    });

    // Named Characters: Bu Sari + Balita, Nenek Tini, and Bima across Babak 3..8!
    const deckFloorY = 18.0 + 5.18;
    const f2FloorY = 18.0 + 2.76;

    if (t < 65) {
      this.buSariActor.group.visible = false;
      this.nenekTiniActor.group.visible = false;
      this.bimaActor.group.visible = false;
    } else if (t < 110) {
      // Babak 3: Bu Sari & Nenek Tini climbing uphill ahead of Raka; Bima abandons red car & runs uphill!
      this.buSariActor.group.visible = true;
      this.nenekTiniActor.group.visible = true;
      this.bimaActor.group.visible = t >= 73;

      const climbP = smoothstep(72, 108, t);
      const nenekZ = lerp(34, 72.5, climbP);
      const sariZ = nenekZ + 1.8;
      this.nenekTiniActor.group.position.set(-1.35, groundHeightAt(-1.35, nenekZ), nenekZ);
      this.buSariActor.group.position.set(-2.35, groundHeightAt(-2.35, sariZ), sariZ);

      const walkSwing = Math.sin(this.elapsedReal * 6.5) * 0.55;
      this.nenekTiniActor.leftLeg.rotation.x = walkSwing;
      this.nenekTiniActor.rightLeg.rotation.x = -walkSwing;
      this.buSariActor.leftLeg.rotation.x = walkSwing;
      this.buSariActor.rightLeg.rotation.x = -walkSwing;

      // Bima sprints away from his jammed red car toward TES
      const bimaZ = lerp(27.5, 67.5, smoothstep(73, 109, t));
      this.bimaActor.group.position.set(1.85, groundHeightAt(1.85, bimaZ), bimaZ);
      this.bimaActor.leftLeg.rotation.x = Math.sin(this.elapsedReal * 9) * 0.7;
      this.bimaActor.rightLeg.rotation.x = -Math.sin(this.elapsedReal * 9) * 0.7;
    } else if (t < 155) {
      // Babak 4: Bu Sari & Nenek Tini safe on Floor 3; Bima scrambles up exterior stairs (x=8.8) & gets pulled onto Floor 3!
      this.buSariActor.group.visible = true;
      this.nenekTiniActor.group.visible = true;
      this.bimaActor.group.visible = true;

      this.buSariActor.group.position.set(-2.5, deckFloorY, 74.2);
      this.buSariActor.group.rotation.y = Math.PI;
      this.nenekTiniActor.group.position.set(-1.4, deckFloorY, 74.4);
      this.nenekTiniActor.group.rotation.y = Math.PI;

      if (t < 134) {
        const stairP = smoothstep(118, 133.5, t);
        const bx = lerp(8.85, 8.15, smoothstep(131.8, 134, t));
        const bz = lerp(67.2, 69.3, stairP);
        const by = 18.0 + lerp(1.0, 4.2, stairP);
        this.bimaActor.group.position.set(bx, by, bz);
        this.bimaActor.group.rotation.y = -0.65;
        this.bimaActor.leftArm.rotation.x = -1.35; // reaching up toward Raka
        this.bimaActor.rightArm.rotation.x = -1.35;
      } else {
        this.bimaActor.group.position.set(3.2, deckFloorY, 73.5);
        this.bimaActor.group.rotation.y = Math.PI;
        this.bimaActor.leftArm.rotation.x = 0;
        this.bimaActor.rightArm.rotation.x = 0;
      }
    } else if (t < 275) {
      // Babak 5, 6, 7: Seated/resting circle on Floor 3 deck with P3K, foil blanket, water, biscuits
      this.buSariActor.group.visible = true;
      this.nenekTiniActor.group.visible = true;
      this.bimaActor.group.visible = true;

      // Seated illusion (lower Y by 0.45 and bend knees forward slightly)
      this.bimaActor.group.position.set(2.6, deckFloorY - 0.42, 74.8);
      this.bimaActor.group.rotation.y = -0.45;
      this.bimaActor.leftLeg.rotation.x = -1.25;
      this.bimaActor.rightLeg.rotation.x = -1.25;
      if (this.bimaActor.bandageWrap) this.bimaActor.bandageWrap.visible = t >= 166;
      if (this.bimaActor.foilBlanket) this.bimaActor.foilBlanket.visible = t >= 169 && t < 245;

      this.buSariActor.group.position.set(-1.3, deckFloorY - 0.42, 75.2);
      this.buSariActor.group.rotation.y = 0.4;
      this.buSariActor.leftLeg.rotation.x = -1.25;
      this.buSariActor.rightLeg.rotation.x = -1.25;

      this.nenekTiniActor.group.position.set(0.2, deckFloorY - 0.42, 75.8);
      this.nenekTiniActor.group.rotation.y = 0;
      this.nenekTiniActor.leftLeg.rotation.x = -1.25;
      this.nenekTiniActor.rightLeg.rotation.x = -1.25;
    } else {
      // Babak 8: Survivors descend to Floor 2 balcony & board SAR Rubber Boat!
      const boardP = smoothstep(285, 297, t);
      this.nenekTiniActor.leftLeg.rotation.x = 0;
      this.nenekTiniActor.rightLeg.rotation.x = 0;
      this.buSariActor.leftLeg.rotation.x = 0;
      this.buSariActor.rightLeg.rotation.x = 0;
      this.bimaActor.leftLeg.rotation.x = 0;
      this.bimaActor.rightLeg.rotation.x = 0;

      this.nenekTiniActor.group.position.set(lerp(-1.2, -1.6, boardP), f2FloorY, lerp(70.5, 67.2, boardP));
      this.buSariActor.group.position.set(lerp(-2.2, -2.4, boardP), f2FloorY, lerp(71.0, 67.8, boardP));
      this.bimaActor.group.position.set(lerp(0.5, -0.4, boardP), f2FloorY, lerp(71.2, 68.5, boardP));
      if (this.bimaActor.foilBlanket) this.bimaActor.foilBlanket.visible = false;
    }

    // Survival Deck Supplies visibility (Babak 5 & 6)
    this.survivalProps.group.visible = t >= 155 && t < 248;
    this.survivalProps.waterBottles.visible = t >= 195 && t < 248;
    this.survivalProps.biscuitPack.visible = t >= 195 && t < 248;

    // SAR Helicopter & SAR Rubber Boat in Babak 8 (t >= 275s)
    const sarActive = t >= 274;
    this.sarHeli.group.visible = sarActive;
    this.sarBoat.group.visible = sarActive;
    if (sarActive) {
      const p = snapshot.sarProgress;
      // Helicopter circles & hovers ahead of TES roof
      this.sarHeli.group.position.set(
        lerp(-36, -6, smoothstep(0, 0.55, p)) + Math.sin(this.elapsedReal * 0.6) * 2.2,
        lerp(42, 31.5, smoothstep(0, 0.6, p)) + Math.cos(this.elapsedReal * 1.4) * 0.4,
        lerp(-18, 50, smoothstep(0, 0.65, p))
      );
      this.sarHeli.group.rotation.y = lerp(0.35, -0.25, p);
      this.sarHeli.mainRotor.rotation.y += dt * 26;
      this.sarHeli.tailRotor.rotation.x += dt * 32;

      // Rubber boat approaches Floor 2 landing balcony (z = 66.8) over calm morning floodwater
      const boatZ = lerp(22, 66.8, smoothstep(0.05, 0.58, p));
      const boatY = Math.max(groundHeightAt(-2.0, boatZ) + 0.1, baseSeaLevel);
      this.sarBoat.group.position.set(lerp(-8, -1.8, smoothstep(0, 0.55, p)), boatY, boatZ);
      this.sarBoat.group.rotation.y = lerp(0.2, 0.0, p);
      this.sarBoat.propeller.rotation.z += dt * 18;
      this.sarBoat.bagasRightArm.rotation.x = -0.8 + Math.sin(this.elapsedReal * 5) * 0.3;
    }

    // POV Hand Props visibility
    this.handsRig.flashlightProp.visible = snapshot.flashlightOn;
    this.handsRig.flashlightSpot.intensity = snapshot.flashlightOn ? 8.5 : 0;
    this.handsRig.radioProp.visible = t >= 245 && t < 275;
    this.handsRig.signalClothProp.visible = t >= 258 && t < 275;
    this.handsRig.p3kBandageProp.visible = t >= 158 && t < 194;
    if (this.handsRig.signalClothProp.visible) {
      this.handsRig.signalClothProp.rotation.z = Math.sin(this.elapsedReal * 9) * 0.25;
    }

    // Go-Bag visibility & milestone
    if (snapshot.goBagCollected) {
      this.goBag.visible = false;
      if (!this.goBagTriggered && this.phase === 'playing') {
        this.goBagTriggered = true;
        this.callbacks.onGoBagPickup();
      }
    } else {
      this.goBag.visible = true;
      this.goBag.position.y = groundHeightAt(2.6, 23.0) + Math.sin(this.elapsedReal * 3.0) * 0.06;
    }

    if (snapshot.chapter.id >= 4 && !this.safeZoneTriggered && this.phase === 'playing') {
      this.safeZoneTriggered = true;
      this.callbacks.onSafeZoneReached();
    }
  }

  private updateCamera(snapshot: SimulationSnapshot, dt: number): void {
    const lookSpeed = 1.45;
    if (this.keysHeld.has('ArrowLeft') || this.keysHeld.has('KeyA')) this.targetLookYaw += lookSpeed * dt;
    if (this.keysHeld.has('ArrowRight') || this.keysHeld.has('KeyD')) this.targetLookYaw -= lookSpeed * dt;
    if (this.keysHeld.has('ArrowUp') || this.keysHeld.has('KeyW')) this.targetLookPitch += lookSpeed * 0.7 * dt;
    if (this.keysHeld.has('ArrowDown') || this.keysHeld.has('KeyS')) this.targetLookPitch -= lookSpeed * 0.7 * dt;

    this.targetLookYaw = clamp(this.targetLookYaw, -1.35, 1.35);
    this.targetLookPitch = clamp(this.targetLookPitch, -0.55, 0.65);

    this.lookYaw = THREE.MathUtils.damp(this.lookYaw, this.targetLookYaw, 8, dt);
    this.lookPitch = THREE.MathUtils.damp(this.lookPitch, this.targetLookPitch, 8, dt);

    if (this.phase === 'title') {
      this.handsRig.group.visible = false;
      const tour = this.elapsedReal * 0.18;
      _camTargetPos.set(
        -3.2 + Math.sin(tour) * 3.0,
        6.2 + Math.cos(tour * 0.8) * 0.5,
        20.5 + Math.cos(tour) * 2.5
      );
      _camTargetLook.set(2.5, 3.2, -16);
      this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-3.5 * dt));
      _currentLook.lerp(_camTargetLook, 1 - Math.exp(-3.5 * dt));
      this.camera.lookAt(_currentLook);
      return;
    }

    // Hide POV hands during Pos Pantau / SAR cinematic cutscenes
    const isCutscene = snapshot.cameraMode !== 'pov';
    this.handsRig.group.visible = !isCutscene;

    if (!isCutscene) {
      const handPose = computeHandRigPose(snapshot.time, this.elapsedReal);
      const armDamp = 10.5;
      this.handsRig.leftArm.position.set(
        THREE.MathUtils.damp(this.handsRig.leftArm.position.x, handPose.leftPos[0], armDamp, dt),
        THREE.MathUtils.damp(this.handsRig.leftArm.position.y, handPose.leftPos[1], armDamp, dt),
        THREE.MathUtils.damp(this.handsRig.leftArm.position.z, handPose.leftPos[2], armDamp, dt)
      );
      this.handsRig.leftArm.rotation.set(
        THREE.MathUtils.damp(this.handsRig.leftArm.rotation.x, handPose.leftRot[0], armDamp, dt),
        THREE.MathUtils.damp(this.handsRig.leftArm.rotation.y, handPose.leftRot[1], armDamp, dt),
        THREE.MathUtils.damp(this.handsRig.leftArm.rotation.z, handPose.leftRot[2], armDamp, dt)
      );
      this.handsRig.rightArm.position.set(
        THREE.MathUtils.damp(this.handsRig.rightArm.position.x, handPose.rightPos[0], armDamp, dt),
        THREE.MathUtils.damp(this.handsRig.rightArm.position.y, handPose.rightPos[1], armDamp, dt),
        THREE.MathUtils.damp(this.handsRig.rightArm.position.z, handPose.rightPos[2], armDamp, dt)
      );
      this.handsRig.rightArm.rotation.set(
        THREE.MathUtils.damp(this.handsRig.rightArm.rotation.x, handPose.rightRot[0], armDamp, dt),
        THREE.MathUtils.damp(this.handsRig.rightArm.rotation.y, handPose.rightRot[1], armDamp, dt),
        THREE.MathUtils.damp(this.handsRig.rightArm.rotation.z, handPose.rightRot[2], armDamp, dt)
      );
    }

    // Subtle slow-motion dramatic FOV squeeze during Babak 4 rescue climax (130..134s)
    if (!this.exporting) {
      const targetFov = snapshot.slowMotionFactor < 1 ? 54 : 62;
      if (Math.abs(this.camera.fov - targetFov) > 0.1) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
        this.camera.updateProjectionMatrix();
      }
    }

    const pose = computePovPose(snapshot.time);
    const bobY = Math.sin(this.elapsedReal * pose.headBobFreq) * pose.headBobAmp;
    const bobX = Math.cos(this.elapsedReal * pose.headBobFreq * 0.5) * pose.headBobAmp * 0.45;

    _camTargetPos.set(pose.posX + bobX, pose.posY + bobY, pose.posZ);
    _camTargetLook.set(pose.lookX, pose.lookY, pose.lookZ);

    // Snap camera immediately on cutscene entry/exit so we never fly across terrain!
    if (this.lastCameraMode !== snapshot.cameraMode) {
      this.lastCameraMode = snapshot.cameraMode;
      this.camera.position.copy(_camTargetPos);
      _currentLook.copy(_camTargetLook);
    } else {
      const dampLambda = 6.5;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, dampLambda, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, dampLambda, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, dampLambda, dt);

      _currentLook.x = THREE.MathUtils.damp(_currentLook.x, _camTargetLook.x, dampLambda, dt);
      _currentLook.y = THREE.MathUtils.damp(_currentLook.y, _camTargetLook.y, dampLambda, dt);
      _currentLook.z = THREE.MathUtils.damp(_currentLook.z, _camTargetLook.z, dampLambda, dt);
    }

    this.camera.lookAt(_currentLook);

    const targetTrauma = Math.max(
      snapshot.quakeIntensity * 0.85,
      snapshot.chapter.id === 4 && snapshot.time < 142 ? 0.35 : 0
    );
    this.shakeTrauma = THREE.MathUtils.damp(this.shakeTrauma, targetTrauma, 7, dt);
    const shakeSq = this.shakeTrauma * this.shakeTrauma;
    const shakeYaw =
      (Math.sin(this.elapsedReal * 37) + Math.cos(this.elapsedReal * 23)) * 0.028 * shakeSq;
    const shakePitch = Math.sin(this.elapsedReal * 43) * 0.022 * shakeSq;
    const shakeRoll = Math.cos(this.elapsedReal * 31) * 0.032 * shakeSq;

    if (!isCutscene) {
      this.camera.rotateY(this.lookYaw + shakeYaw);
      this.camera.rotateX(this.lookPitch + shakePitch);
      this.camera.rotateZ(shakeRoll);
    } else {
      this.camera.rotateY(shakeYaw * 0.4);
      this.camera.rotateX(shakePitch * 0.4);
    }
  }

  private startLoop(): void {
    this.lastTickMs = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.disposed || !this.renderer || this.exporting) return;

      const now = performance.now();
      const rawDt = (now - this.lastTickMs) / 1000;
      this.lastTickMs = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      this.elapsedReal += dt;

      if (this.phase === 'playing') {
        const preSnap = getSimulationSnapshot(this.simTime);
        const speedMul = this.playbackSpeed * preSnap.slowMotionFactor;
        this.simTime = Math.min(TOTAL_DURATION, this.simTime + dt * speedMul);
        if (this.simTime >= TOTAL_DURATION) {
          this.phase = 'gameover';
          this.callbacks.onPhaseEnd();
        }
      }

      const snapshot = getSimulationSnapshot(this.simTime);
      this.updateOceanMesh(snapshot, this.elapsedReal);
      this.updateAtmosphereAndActors(snapshot, dt);
      this.updateSprayParticles(dt, snapshot);
      this.updateCamera(snapshot, dt);

      this.renderer.render(this.scene, this.camera);

      if (now - this.lastHudEmitMs > 85 || this.phase !== 'playing') {
        this.lastHudEmitMs = now;
        this.callbacks.onSnapshot(snapshot);
      }

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private onResize = (): void => {
    if (!this.renderer || !this.camera) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.dragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.targetLookYaw = clamp(this.targetLookYaw - dx * 0.004, -1.35, 1.35);
    this.targetLookPitch = clamp(this.targetLookPitch - dy * 0.003, -0.55, 0.65);
  };

  private onPointerUp = (): void => {
    this.dragging = false;
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.keysHeld.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onWindowBlur = (): void => {
    this.keysHeld.clear();
    this.dragging = false;
  };

  private attachEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    const canvas = this.renderer?.domElement;
    if (canvas) {
      canvas.addEventListener('pointerdown', this.onPointerDown);
      window.addEventListener('pointermove', this.onPointerMove);
      window.addEventListener('pointerup', this.onPointerUp);
    }
  }

  public setPhase(phase: SimulationPhase): void {
    const prevPhase = this.phase;
    this.phase = phase;
    if (phase === 'playing') {
      this.targetLookYaw = 0;
      this.targetLookPitch = 0;
      if (prevPhase === 'title' && this.simTime < 0.2 && this.camera) {
        this.lookYaw = 0;
        this.lookPitch = 0;
        const pose = computePovPose(this.simTime);
        this.camera.position.set(pose.posX, pose.posY, pose.posZ);
        _currentLook.set(pose.lookX, pose.lookY, pose.lookZ);
        this.camera.lookAt(_currentLook);
      }
    }
  }

  public seekTo(timeSeconds: number): void {
    this.simTime = clamp(timeSeconds, 0, TOTAL_DURATION);
    this.elapsedReal = this.simTime;
    this.goBagTriggered = this.simTime >= 76.5;
    this.safeZoneTriggered = this.simTime >= 112.0;
    this.targetLookYaw = 0;
    this.targetLookPitch = 0;
    this.lookYaw = 0;
    this.lookPitch = 0;
    const pose = computePovPose(this.simTime);
    const snap = getSimulationSnapshot(this.simTime);
    this.lastCameraMode = snap.cameraMode;
    if (this.camera && this.renderer) {
      this.camera.position.set(pose.posX, pose.posY, pose.posZ);
      _currentLook.set(pose.lookX, pose.lookY, pose.lookZ);
      this.camera.lookAt(_currentLook);
      this.updateOceanMesh(snap, this.elapsedReal);
      this.updateAtmosphereAndActors(snap, 0.016);
      this.updateCamera(snap, 0.016);
      this.renderer.render(this.scene, this.camera);
    }
    if (this.simTime >= TOTAL_DURATION && this.phase === 'playing') {
      this.phase = 'gameover';
      this.callbacks.onPhaseEnd();
    }
    this.callbacks.onSnapshot(snap);
  }

  public setPlaybackSpeed(speed: number): void {
    this.playbackSpeed = clamp(speed, 0.5, 2.0);
  }

  public resetSimulation(): void {
    this.simTime = 0;
    this.goBagTriggered = false;
    this.safeZoneTriggered = false;
    this.targetLookYaw = 0;
    this.targetLookPitch = 0;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.shakeTrauma = 0;
    this.lastCameraMode = 'pov';
    this.callbacks.onSnapshot(getSimulationSnapshot(0));
  }

  public beginExport(width: number, height: number, fov: number, startTime: number): void {
    if (this.disposed || !this.renderer || !this.camera) return;
    if (!this.savedExportState) {
      this.savedExportState = {
        phase: this.phase,
        simTime: this.simTime,
        elapsedReal: this.elapsedReal,
        lookYaw: this.lookYaw,
        lookPitch: this.lookPitch,
        targetLookYaw: this.targetLookYaw,
        targetLookPitch: this.targetLookPitch,
        fov: this.camera.fov,
        shakeTrauma: this.shakeTrauma,
        goBagTriggered: this.goBagTriggered,
        safeZoneTriggered: this.safeZoneTriggered,
      };
    }

    this.exporting = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.phase = 'playing';
    this.simTime = clamp(startTime, 0, TOTAL_DURATION);
    this.elapsedReal = this.simTime;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.targetLookYaw = 0;
    this.targetLookPitch = 0;
    this.shakeTrauma = 0;
    this.goBagTriggered = this.simTime >= 76.5;
    this.safeZoneTriggered = this.simTime >= 112.0;

    // Under CPU Software WebGL (SwiftShader), scale internal drawing buffer to 0.35x
    // so 3D frames render quickly while 2D compositor draws exact crisp full-res HUD/Subtitles!
    const internalScale = this.isSoftwareGl ? 0.35 : 1;
    const glWidth = Math.max(260, Math.round(width * internalScale));
    const glHeight = Math.max(260, Math.round(height * internalScale));

    this.renderer.setPixelRatio(1);
    this.renderer.setSize(glWidth, glHeight, false);
    this.camera.aspect = width / height;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();

    const pose = computePovPose(this.simTime);
    const initialSnap = getSimulationSnapshot(this.simTime);
    this.lastCameraMode = initialSnap.cameraMode;
    this.camera.position.set(pose.posX, pose.posY, pose.posZ);
    _currentLook.set(pose.lookX, pose.lookY, pose.lookZ);
    this.camera.lookAt(_currentLook);

    this.updateAtmosphereAndActors(initialSnap, 1.0);
  }

  public renderExportFrame(
    simTime: number,
    dt: number
  ): { canvas: HTMLCanvasElement; snapshot: SimulationSnapshot } {
    this.phase = 'playing';
    this.simTime = clamp(simTime, 0, TOTAL_DURATION);
    this.elapsedReal = this.simTime;

    const snapshot = getSimulationSnapshot(this.simTime);
    this.updateOceanMesh(snapshot, this.elapsedReal);
    this.updateAtmosphereAndActors(snapshot, dt);
    this.updateSprayParticles(dt, snapshot);
    this.updateCamera(snapshot, dt);
    this.renderer.render(this.scene, this.camera);

    return {
      canvas: this.renderer.domElement,
      snapshot,
    };
  }

  public endExport(): void {
    if (!this.exporting) return;
    this.exporting = false;
    const saved = this.savedExportState;
    this.savedExportState = null;

    if (saved && this.camera && this.renderer) {
      this.camera.fov = saved.fov;
      this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      this.onResize();

      this.phase = saved.phase;
      this.simTime = saved.simTime;
      this.elapsedReal = saved.elapsedReal;
      this.lookYaw = saved.lookYaw;
      this.lookPitch = saved.lookPitch;
      this.targetLookYaw = saved.targetLookYaw;
      this.targetLookPitch = saved.targetLookPitch;
      this.shakeTrauma = saved.shakeTrauma;
      this.goBagTriggered = saved.goBagTriggered;
      this.safeZoneTriggered = saved.safeZoneTriggered;

      const pose = computePovPose(this.simTime);
      const snap = getSimulationSnapshot(this.simTime);
      this.lastCameraMode = snap.cameraMode;
      this.camera.position.set(pose.posX, pose.posY, pose.posZ);
      _currentLook.set(pose.lookX, pose.lookY, pose.lookZ);
      this.camera.lookAt(_currentLook);
      this.callbacks.onSnapshot(snap);
    }

    if (!this.disposed) {
      this.startLoop();
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);

    const canvas = this.renderer?.domElement;
    if (canvas) {
      canvas.removeEventListener('pointerdown', this.onPointerDown);
      canvas.remove();
    }

    this.scene?.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.curlingCrest?.foamTexture.dispose();
    this.textures?.dispose();
    this.renderer?.dispose();
  }
}
