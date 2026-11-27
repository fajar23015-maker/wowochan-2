import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import {
  TOTAL_DURATION,
  clamp,
  computeHandRigPose,
  computePovPose,
  getSimulationSnapshot,
  groundHeightAt,
  lerp,
  smoothstep,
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
  createPalmTreeInstances,
  createRockInstances,
  createSirenTower,
  type CoastalVehicleActor,
  type CoastalVillagerActor,
  type CurlingWaveCrestHandle,
  type FirstPersonHandsRig,
  type PalmSwayUniforms,
  type SirenTowerHandle,
} from './models';

// Pre-allocated scratch helpers (zero GC inside render tick)
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _currentLook = new THREE.Vector3(0, 3, -30);
const _dummy = new THREE.Object3D();
const _foamColor = new THREE.Color();
const _skyFogColor = new THREE.Color(0x8bb8d6);
const _stormFogColor = new THREE.Color(0x4b6275);
const _sunsetFogColor = new THREE.Color(0xc9936e);
const _fogTempColor = new THREE.Color();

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
  private boats: { group: THREE.Group; baseX: number; baseY: number; baseZ: number; phase: number }[] = [];
  private goBag!: THREE.Group;
  private warungs: { group: THREE.Group; baseY: number; baseRotZ: number }[] = [];

  // Pooled spray particle ring buffer
  private readonly sprayCount = 160;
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

  constructor(container: HTMLElement, callbacks: TsunamiStageCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.initScene();
    this.attachEvents();
    this.startLoop();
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
    this.scene.fog = new THREE.FogExp2(_skyFogColor.getHex(), 0.0026);

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.15, 550);
    this.camera.position.set(-3.2, 6.2, 22);
    _currentLook.set(2.5, 3.2, -16);
    this.scene.add(this.camera);

    // First-person POV hands rig attached to camera local space
    this.handsRig = createFirstPersonHandsRig();
    this.handsRig.group.visible = false;
    this.camera.add(this.handsRig.group);

    // Mandatory RoomEnvironment + PMREMGenerator on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Procedural Daylight Sky
    this.sky = new Sky();
    this.sky.scale.setScalar(900);
    this.scene.add(this.sky);
    const skyUniforms = this.sky.material.uniforms;
    skyUniforms['turbidity'].value = 4.2;
    skyUniforms['rayleigh'].value = 1.65;
    skyUniforms['mieCoefficient'].value = 0.004;
    skyUniforms['mieDirectionalG'].value = 0.78;
    this.updateSkyElevation(26, 118);

    // Balanced Warm Key Light + Cool Hemisphere Fill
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

    // Generate procedural CanvasTextures
    this.textures = createSceneTextures(this.renderer);

    this.buildTerrainAndRoad();
    this.buildOceanSurface();
    this.buildCoastalVillageAndLandmarks();
    this.buildSprayPool();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private updateSkyElevation(elevationDeg: number, azimuthDeg: number): void {
    const phi = THREE.MathUtils.degToRad(90 - elevationDeg);
    const theta = THREE.MathUtils.degToRad(azimuthDeg);
    const sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
    this.sky.material.uniforms['sunPosition'].value.copy(sunDir);
  }

  private buildTerrainAndRoad(): void {
    // 1. Continuous terrain from deep seabed (-140) to safe hills (+145)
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
      const z = pos.getZ(i) + 5; // center shifted slightly inland
      pos.setZ(i, z);

      // Add subtle flanking headlands at |x| > 32 so outdoor coast feels naturally framed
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

    // 2. Paved Coastal Evacuation Road & Uphill Concrete Ramp (offset +0.05m above ground to avoid Z-fighting)
    const roadSegs = 48;
    const roadGeo = new THREE.PlaneGeometry(6.8, 66, 4, roadSegs);
    roadGeo.rotateX(-Math.PI / 2);
    const rPos = roadGeo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const rx = rPos.getX(i);
      const rz = rPos.getZ(i) + 39; // spans z = 6 to z = 72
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

    // 3. Slatted Wooden Coastal Boardwalk Pier extending toward ocean
    const pierGroup = new THREE.Group();
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x84593c, roughness: 0.82 });
    const stringerMat = new THREE.MeshStandardMaterial({ color: 0x573a27, roughness: 0.86 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x452d1e, roughness: 0.88 });

    // Side timber stringers
    for (const sx of [-4.1, -0.3]) {
      const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 16.2), stringerMat);
      stringer.position.set(sx, 1.98, -2.5);
      stringer.castShadow = true;
      pierGroup.add(stringer);
    }

    // Individual slatted planks
    const plankGeo = new THREE.BoxGeometry(4.2, 0.08, 0.44);
    for (let pz = -10.2; pz <= 5.2; pz += 0.5) {
      const plank = new THREE.Mesh(plankGeo, deckMat);
      plank.position.set(-2.2, 2.12, pz);
      plank.castShadow = true;
      plank.receiveShadow = true;
      pierGroup.add(plank);
    }

    // Support pilings & mooring bollards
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
    // Ocean covers z in [-180, +52], x in [-135, +135]
    this.oceanGeo = new THREE.PlaneGeometry(270, 232, 74, 88);
    this.oceanGeo.rotateX(-Math.PI / 2);

    const pos = this.oceanGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setZ(i, pos.getZ(i) - 64); // spans -180 to +52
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
      opacity: 0.93,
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
          float foamBlend = clamp(streak * (0.26 + uSurgeFoam * 0.64), 0.0, 0.82);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.98, 1.0), foamBlend);`
        );
    };
    oceanMat.customProgramCacheKey = () => 'tsunami-ocean-shader-v1';

    this.oceanMesh = new THREE.Mesh(this.oceanGeo, oceanMat);
    this.oceanMesh.receiveShadow = true;
    this.scene.add(this.oceanMesh);

    // Overhanging curling tsunami crest lip
    this.curlingCrest = createCurlingWaveCrest(this.textures.foamStreakMap);
    this.scene.add(this.curlingCrest.mesh);

    // Floating timber & roof debris pool inside wave bore
    const debrisCount = 56;
    this.debrisPool = createDebrisPool(debrisCount);
    for (let i = 0; i < debrisCount; i++) {
      this.debrisSeeds.push({
        x: (Math.random() - 0.5) * 68,
        zOff: (Math.random() - 0.5) * 10,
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
    // 1. Coastal Village Warungs & Houses (grounded at y = groundHeightAt(x, z))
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

    // 2. Traditional Indonesian Fishing Boats (Perahu Jukung)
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

    // 3. BMKG Early Warning Siren Tower (prominent coastal landmark on the right)
    this.sirenTower = createSirenTower(this.textures);
    const sx = 8.4;
    const sz = 6.5;
    this.sirenTower.group.position.set(sx, groundHeightAt(sx, sz), sz);
    this.scene.add(this.sirenTower.group);

    // 4. Indonesian Tsunami Evacuation Signs along the road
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

    // 5. Emergency Go-Bag (Tas Siaga Bencana) near roadside at z = 23
    this.goBag = createGoBag(this.textures);
    const gx = 2.6;
    const gz = 23.0;
    this.goBag.position.set(gx, groundHeightAt(gx, gz), gz);
    this.goBag.rotation.y = 0.4;
    this.scene.add(this.goBag);

    // 6. Reinforced Concrete Tsunami Evacuation Shelter (+18m hilltop at z = 76)
    const shelter = createEvacuationShelter(this.textures);
    shelter.position.set(0, groundHeightAt(0, 76), 76);
    this.scene.add(shelter);

    // 7. Instanced Coconut Palm Trees lining the coast & hillside (with wind & seismic sway)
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

    // 8. Instanced Coastal Rocks & Headland Boulders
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

    // 9. Fleeing coastal villagers running uphill along road & shoulder (clear of POV path)
    const villagerConfigs = [
      { laneX: -2.9, startZ: 12.0, speed: 2.4, shirt: 0xef4444, pants: 0x1e293b, phase: 0.2 },
      { laneX: 2.8, startZ: 15.5, speed: 2.65, shirt: 0x38bdf8, pants: 0x334155, phase: 1.1 },
      { laneX: -2.4, startZ: 19.0, speed: 2.8, shirt: 0xfacc15, pants: 0x1e293b, phase: 2.3 },
      { laneX: 2.6, startZ: 22.0, speed: 2.5, shirt: 0x10b981, pants: 0x0f172a, phase: 3.4 },
      { laneX: -1.3, startZ: 26.5, speed: 2.75, shirt: 0xf97316, pants: 0x1e293b, phase: 4.1 },
      { laneX: 2.9, startZ: 29.0, speed: 2.45, shirt: 0xa855f7, pants: 0x334155, phase: 0.9 },
      { laneX: -2.8, startZ: 34.0, speed: 2.35, shirt: 0xe2e8f0, pants: 0x1e3a8a, phase: 2.8 },
      { laneX: 2.3, startZ: 38.0, speed: 2.25, shirt: 0xec4899, pants: 0x1e293b, phase: 5.0 },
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

    // 10. Evacuation road vehicles stalling in traffic congestion (left lane, clear of POV corridor)
    const vehicleConfigs = [
      { laneX: -1.75, startZ: 14.0, stallZ: 28.0, speed: 1.7, color: 0xe11d48 },
      { laneX: -1.75, startZ: 20.0, stallZ: 33.5, speed: 1.6, color: 0x94a3b8 },
      { laneX: -1.75, startZ: 27.0, stallZ: 39.0, speed: 1.5, color: 0x2563eb },
    ];
    vehicleConfigs.forEach((c) => {
      const car = createCoastalVehicle(
        this.textures,
        c.color,
        c.laneX,
        c.startZ,
        c.stallZ,
        c.speed
      );
      car.group.position.set(c.laneX, groundHeightAt(c.laneX, c.startZ), c.startZ);
      this.scene.add(car.group);
      this.vehicles.push(car);
    });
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
    const cMuddy = { r: 0.11, g: 0.23, b: 0.26 };
    const cFoam = { r: 0.94, g: 0.97, b: 1.0 };

    for (let i = 0; i < pos.count; i++) {
      const bx = this.oceanBasePos[i * 3];
      const bz = this.oceanBasePos[i * 3 + 2];

      // Ambient ocean swell
      const swell =
        Math.sin(bx * 0.09 + realTime * 1.6) * 0.25 * (0.6 + turbulence) +
        Math.cos(bz * 0.12 - realTime * 2.1) * 0.22 * (0.6 + turbulence);

      // Tsunami wave wall profile centered around waveFrontZ
      const distFromCrest = bz - waveFrontZ;
      let wall = 0;
      let foam = 0;

      if (surgeProgress > 0.02) {
        if (distFromCrest > 0) {
          // Steep leading cliff ahead of crest
          const frontDecay = Math.exp(-(distFromCrest * distFromCrest) / 48);
          wall = waveWallHeight * frontDecay;
          foam = Math.exp(-(distFromCrest * distFromCrest) / 18) * 0.95;
        } else {
          // Elevated rushing water plateau behind the crest
          const behind = Math.abs(distFromCrest);
          const crestPeak = Math.exp(-(behind * behind) / 140);
          const boreShelf = smoothstep(82, 0, behind) * 0.62;
          wall = waveWallHeight * Math.max(crestPeak, boreShelf);
          foam = Math.exp(-(behind * behind) / 36) * 0.85;
        }
      }

      // Drawdown pulls shoreline back smoothly
      const drawdownDip = bz > -35 ? -recedeFactor * 1.6 * smoothstep(-35, 10, bz) : 0;

      const waterY = baseSeaLevel + swell + wall + drawdownDip;
      pos.setY(i, waterY);

      const shoreFoam =
        Math.abs(waterY - groundHeightAt(bx, bz)) < 0.5 && bz > -20 ? 0.62 : 0;
      const totalFoam = clamp(foam + shoreFoam, 0, 1);

      const muddyMix = clamp(surgeProgress * 0.88, 0, 1);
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

    // Update ocean normal & foam shader uniforms
    this.oceanUniforms.uOceanTime.value = realTime;
    this.oceanUniforms.uSurgeFoam.value = clamp(surgeProgress * 0.85 + turbulence * 0.45, 0, 1);
    this.textures.waterNormalMap.offset.set(
      Math.sin(realTime * 0.22) * 0.14,
      -realTime * (0.09 + surgeProgress * 0.18)
    );

    // Update curling overhanging tsunami wave crest lip aligned with leading edge
    const crestVisible = surgeProgress > 0.08 && waveWallHeight > 2.2 && snapshot.time < 67.5;
    this.curlingCrest.mesh.visible = crestVisible;
    if (crestVisible) {
      this.curlingCrest.mesh.position.set(0, baseSeaLevel, waveFrontZ + 1.2);
      this.curlingCrest.mesh.scale.set(1, waveWallHeight * 0.98, 1.15 + surgeProgress * 0.4);
      this.curlingCrest.foamTexture.offset.set(
        realTime * 0.04,
        -realTime * (0.65 + surgeProgress * 0.55)
      );
      const crestMat = this.curlingCrest.mesh.material as THREE.MeshStandardMaterial;
      crestMat.opacity = clamp(
        smoothstep(0.08, 0.25, surgeProgress) * (1 - smoothstep(56.0, 67.5, snapshot.time)),
        0,
        0.94
      );
    }

    // Update floating timber & roof debris tumbling inside wave bore
    const debrisActive = surgeProgress > 0.22;
    for (let i = 0; i < this.debrisSeeds.length; i++) {
      const s = this.debrisSeeds[i];
      if (!debrisActive) {
        _dummy.position.set(0, -60, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.debrisPool.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const dz = waveFrontZ - 3.5 + s.zOff + Math.sin(realTime * 1.8 + i) * 2.2;
      const dx = s.x + Math.cos(realTime * 1.1 + i * 0.7) * 2.5;
      const waterSurface = baseSeaLevel + waveWallHeight * s.yFrac;
      const dy = Math.max(groundHeightAt(dx, dz) + 0.25, waterSurface);

      _dummy.position.set(dx, dy, dz);
      _dummy.rotation.set(
        s.rx + realTime * s.spinX,
        s.ry + realTime * s.spinY,
        s.rz + realTime * s.spinZ
      );
      _dummy.scale.set(s.sx, s.sy, s.sz);
      _dummy.updateMatrix();
      this.debrisPool.setMatrixAt(i, _dummy.matrix);
    }
    this.debrisPool.instanceMatrix.needsUpdate = true;
  }

  private updateSprayParticles(dt: number, snapshot: SimulationSnapshot): void {
    const { waveFrontZ, waveWallHeight, surgeProgress } = snapshot.ocean;
    if (this.phase === 'playing' && surgeProgress > 0.25 && waveWallHeight > 4.5 && Math.random() < 0.65) {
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
    // 1. Dynamic sky & fog mood across disaster phases
    const stormFactor = clamp(
      smoothstep(12, 30, snapshot.time) - smoothstep(66, 79, snapshot.time) * 0.85,
      0,
      1
    );
    const sunsetFactor = smoothstep(66, 80, snapshot.time);
    const fogColor = _fogTempColor
      .copy(_skyFogColor)
      .lerp(_stormFogColor, stormFactor * 0.8)
      .lerp(_sunsetFogColor, sunsetFactor * 0.65);

    (this.scene.fog as THREE.FogExp2).color.copy(fogColor);
    (this.scene.fog as THREE.FogExp2).density = lerp(0.0024, 0.0038, stormFactor);
    this.sunLight.intensity = lerp(2.25, 1.45, stormFactor);
    this.updateSkyElevation(lerp(26, 15, sunsetFactor), 118);

    // 1b. Coconut palm wind & earthquake sway shader uniforms
    this.palmSwayUniforms.uTime.value = this.elapsedReal;
    this.palmSwayUniforms.uSwayAmp.value =
      0.22 + snapshot.quakeIntensity * 0.95 + smoothstep(32, 54, snapshot.time) * 0.78;

    // 2. Siren tower flashing amber/red beacon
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

    // 3. Fishing boats bobbing, stranding during drawdown, and sweeping during surge
    const { baseSeaLevel, waveFrontZ, surgeProgress, waveWallHeight } = snapshot.ocean;
    this.boats.forEach((b) => {
      const hitByWave = waveFrontZ > b.baseZ - 6 && surgeProgress > 0.35;
      const targetZ = hitByWave ? lerp(b.baseZ, Math.min(26, b.baseZ + 38), surgeProgress) : b.baseZ;
      const seabedY = groundHeightAt(b.baseX, targetZ);
      const waterSurface = baseSeaLevel + (hitByWave ? waveWallHeight * 0.48 : 0);
      const floatY = Math.max(seabedY + 0.05, waterSurface);

      b.group.position.z = THREE.MathUtils.damp(b.group.position.z, targetZ, 3.5, dt);
      b.group.position.y = THREE.MathUtils.damp(
        b.group.position.y,
        floatY + Math.sin(this.elapsedReal * 2.2 + b.phase) * 0.12,
        4.5,
        dt
      );
      b.group.rotation.z = Math.sin(this.elapsedReal * 1.9 + b.phase) * (hitByWave ? 0.28 : 0.06);
      b.group.rotation.x = hitByWave ? -0.22 : Math.cos(this.elapsedReal * 1.5 + b.phase) * 0.04;
    });

    // 4. Coastal Warung earthquake rattle & flood submergence
    const q = snapshot.quakeIntensity;
    this.warungs.forEach((w, idx) => {
      const rattle = q > 0 ? Math.sin(this.elapsedReal * 28 + idx * 1.7) * 0.025 * q : 0;
      w.group.rotation.z = rattle;
    });

    // 4b. Fleeing coastal villagers sprinting uphill toward shelter (+18m)
    const runWindow = Math.max(0, snapshot.time - 19.0);
    this.villagers.forEach((v, idx) => {
      const targetZ = Math.min(72.4, v.startZ + runWindow * v.speed);
      const reachedShelter = targetZ >= 72.2;
      const gy = groundHeightAt(v.laneX, targetZ);
      const nextGy = groundHeightAt(v.laneX, Math.min(73.0, targetZ + 0.8));
      const slopePitch = Math.atan2(nextGy - gy, 0.8);

      v.group.position.set(v.laneX, gy, targetZ);
      if (reachedShelter) {
        // Stand calmly facing outward toward ocean on shelter lower deck/terrace
        v.group.rotation.y = Math.PI;
        v.group.rotation.x = 0;
        v.leftLeg.rotation.x = 0;
        v.rightLeg.rotation.x = 0;
        v.leftArm.rotation.x = 0.08;
        v.rightArm.rotation.x = -0.08;
      } else if (runWindow > 0.2) {
        const stride = this.elapsedReal * (8.2 + (idx % 3) * 0.9) + v.phase;
        const swing = Math.sin(stride);
        v.group.rotation.y = 0;
        v.group.rotation.x = -slopePitch * 0.35 + 0.14; // forward lean uphill
        v.group.position.y = gy + Math.abs(swing) * 0.07;
        v.leftLeg.rotation.x = swing * 0.72;
        v.rightLeg.rotation.x = -swing * 0.72;
        v.leftArm.rotation.x = -swing * 0.65;
        v.rightArm.rotation.x = swing * 0.65;
      } else {
        // Anxious coastal idle before fleeing
        const idle = Math.sin(this.elapsedReal * 2.2 + v.phase) * 0.06;
        v.group.rotation.y = Math.PI + Math.sin(this.elapsedReal * 0.9 + v.phase) * 0.35;
        v.group.rotation.x = 0;
        v.leftLeg.rotation.x = 0;
        v.rightLeg.rotation.x = 0;
        v.leftArm.rotation.x = idle;
        v.rightArm.rotation.x = -idle;
      }
    });

    // 4c. Vehicles crawling into traffic jam and stalling before Chapter 3 midpoint
    const driveTime = Math.max(0, snapshot.time - 24.0);
    this.vehicles.forEach((car) => {
      const z = Math.min(car.stallZ, car.startZ + driveTime * car.speed);
      const isMoving = z < car.stallZ - 0.05 && driveTime > 0 && this.phase === 'playing';
      const gy = groundHeightAt(car.laneX, z);
      const gyAhead = groundHeightAt(car.laneX, z + 1.5);
      const pitch = -Math.atan2(gyAhead - gy, 1.5);

      car.group.position.set(car.laneX, gy, z);
      car.group.rotation.x = pitch;
      if (isMoving) {
        car.wheels.forEach((w) => {
          w.rotation.x += dt * 4.5;
        });
      }
    });

    // 5. Go-Bag visibility & pickup event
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

    if (snapshot.chapter.id === 5 && !this.safeZoneTriggered && this.phase === 'playing') {
      this.safeZoneTriggered = true;
      this.callbacks.onSafeZoneReached();
    }
  }

  private updateCamera(snapshot: SimulationSnapshot, dt: number): void {
    // Keyboard look offset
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
      // Live coastal camera tour centered over the evacuation road corridor (clear of warung roofs)
      const tour = this.elapsedReal * 0.18;
      _camTargetPos.set(-3.2 + Math.sin(tour) * 3.0, 6.2 + Math.cos(tour * 0.8) * 0.5, 20.5 + Math.cos(tour) * 2.5);
      _camTargetLook.set(2.5, 3.2, -16);
      this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-3.5 * dt));
      _currentLook.lerp(_camTargetLook, 1 - Math.exp(-3.5 * dt));
      this.camera.lookAt(_currentLook);
      return;
    }

    this.handsRig.group.visible = true;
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

    const pose = computePovPose(snapshot.time);
    const bobY = Math.sin(this.elapsedReal * pose.headBobFreq) * pose.headBobAmp;
    const bobX = Math.cos(this.elapsedReal * pose.headBobFreq * 0.5) * pose.headBobAmp * 0.45;

    _camTargetPos.set(pose.posX + bobX, pose.posY + bobY, pose.posZ);
    _camTargetLook.set(pose.lookX, pose.lookY, pose.lookZ);

    const dampLambda = 6.5;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, dampLambda, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, dampLambda, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, dampLambda, dt);

    _currentLook.x = THREE.MathUtils.damp(_currentLook.x, _camTargetLook.x, dampLambda, dt);
    _currentLook.y = THREE.MathUtils.damp(_currentLook.y, _camTargetLook.y, dampLambda, dt);
    _currentLook.z = THREE.MathUtils.damp(_currentLook.z, _camTargetLook.z, dampLambda, dt);

    this.camera.lookAt(_currentLook);

    // Apply user free-look offset + trauma^2 seismic/impact shake
    const targetTrauma = Math.max(
      snapshot.quakeIntensity * 0.85,
      snapshot.chapter.id === 4 && snapshot.time < 56 ? 0.35 : 0
    );
    this.shakeTrauma = THREE.MathUtils.damp(this.shakeTrauma, targetTrauma, 7, dt);
    const shakeSq = this.shakeTrauma * this.shakeTrauma;
    const shakeYaw = (Math.sin(this.elapsedReal * 37) + Math.cos(this.elapsedReal * 23)) * 0.028 * shakeSq;
    const shakePitch = Math.sin(this.elapsedReal * 43) * 0.022 * shakeSq;
    const shakeRoll = Math.cos(this.elapsedReal * 31) * 0.032 * shakeSq;

    this.camera.rotateY(this.lookYaw + shakeYaw);
    this.camera.rotateX(this.lookPitch + shakePitch);
    this.camera.rotateZ(shakeRoll);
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
      if (this.disposed || !this.renderer) return;

      const now = performance.now();
      const rawDt = (now - this.lastTickMs) / 1000;
      this.lastTickMs = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      this.elapsedReal += dt;

      if (this.phase === 'playing') {
        this.simTime = Math.min(TOTAL_DURATION, this.simTime + dt * this.playbackSpeed);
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

      // Throttle React HUD state updates to <= 12Hz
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
    this.goBagTriggered = this.simTime >= 36.2;
    this.safeZoneTriggered = this.simTime >= 68.0;
    this.targetLookYaw = 0;
    this.targetLookPitch = 0;
    this.lookYaw = 0;
    this.lookPitch = 0;
    const pose = computePovPose(this.simTime);
    if (this.camera) {
      this.camera.position.set(pose.posX, pose.posY, pose.posZ);
      _currentLook.set(pose.lookX, pose.lookY, pose.lookZ);
      this.camera.lookAt(_currentLook);
    }
    const snapshot = getSimulationSnapshot(this.simTime);
    this.callbacks.onSnapshot(snapshot);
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
    this.callbacks.onSnapshot(getSimulationSnapshot(0));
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
