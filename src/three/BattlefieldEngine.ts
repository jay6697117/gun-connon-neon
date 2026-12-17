import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BIOMES,
  MAX_VISIBLE_SQUAD,
  PLAYER_Z,
  ROAD_HALF_WIDTH,
  WEAPONS,
} from '../game/config';
import { getDict } from '../game/i18n';
import { ROAD_CURVE_PROFILES, sampleRoadTransform } from '../game/roadCurve';
import {
  BiomeId,
  BossEntity,
  EnemyEntity,
  EnemyHazard,
  GameSimulation,
  GateEntity,
  Language,
  PickupEntity,
  SimEvent,
  WeaponId,
} from '../game/types';
import { BossRig, CaptainRig, SculptAssetRegistry, SquadRig } from './modelSculptor';
import {
  BiomeTexturePack,
  createBiomeTexturePacks,
  SceneryPropSlot,
  ScenerySculptor,
} from './scenerySculptor';

// Reusable module-scope math scratch objects (Zero GC inside render loop)
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _color = new THREE.Color();
const _projVec = new THREE.Vector3();

interface FloatingPopSlot {
  el: HTMLDivElement;
  active: boolean;
  wx: number;
  wy: number;
  wz: number;
  life: number;
  maxLife: number;
  scaleBase: number;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

interface ShockwaveSlot {
  mesh: THREE.Mesh;
  active: boolean;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface GateVisual {
  group: THREE.Group;
  screenMat: THREE.MeshBasicMaterial;
  screenTex: THREE.CanvasTexture;
  screenGeo: THREE.BufferGeometry;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  pillarMat: THREE.MeshStandardMaterial;
  lastKey: string;
}

interface HazardVisual {
  group: THREE.Group;
  kind: 'mortar' | 'orb';
  ringMat?: THREE.MeshBasicMaterial;
  fillMesh?: THREE.Mesh;
  fillMat?: THREE.MeshBasicMaterial;
  shellMesh?: THREE.Mesh;
  orbRing?: THREE.Mesh;
}

interface PuffSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

const MAX_PROJECTILES = 240;
const MAX_PARTICLES = 260;
const MAX_PUFFS = 110;
const MAX_SHOCKWAVES = 20;
const MAX_AMBIENT_MOTES = 72;
const MAX_FLOAT_POPS = 14;
const ROAD_SEGMENTS = 50;
const ROAD_Z_NEAR = 16;
const ROAD_Z_FAR = -138;

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(5, 13, 34, 0.62)');
  g.addColorStop(0.65, 'rgba(5, 13, 34, 0.22)');
  g.addColorStop(1, 'rgba(5, 13, 34, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function createMeBadgeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 112;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 160, 112);

  // Soft radiant halo behind the royal crown
  const halo = ctx.createRadialGradient(80, 44, 8, 80, 44, 56);
  halo.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
  halo.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 160, 112);

  // Sleek Clash Royale 3-Point Golden Crown
  const crownGrad = ctx.createLinearGradient(0, 12, 0, 66);
  crownGrad.addColorStop(0, '#fef9c3');
  crownGrad.addColorStop(0.45, '#facc15');
  crownGrad.addColorStop(1, '#d97706');
  ctx.fillStyle = crownGrad;
  ctx.strokeStyle = '#07122b';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(32, 62);
  ctx.lineTo(24, 22);
  ctx.lineTo(54, 42);
  ctx.lineTo(80, 10);
  ctx.lineTo(106, 42);
  ctx.lineTo(136, 22);
  ctx.lineTo(128, 62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Royal crown base band
  ctx.fillStyle = '#b45309';
  ctx.beginPath();
  ctx.roundRect(30, 56, 100, 14, 6);
  ctx.fill();
  ctx.stroke();

  // Glossy center sapphire jewel
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(80, 46, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(77, 43, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Crisp golden downward pointer chevron
  ctx.fillStyle = '#facc15';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(62, 76);
  ctx.lineTo(98, 76);
  ctx.lineTo(80, 102);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class BattlefieldEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAniso: number;

  // Lighting & environment
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private biomeTextures: Record<BiomeId, BiomeTexturePack>;
  private roadTex: THREE.CanvasTexture;
  private railTex: THREE.CanvasTexture;
  private terrainTex: THREE.CanvasTexture;
  private shadowTex: THREE.CanvasTexture;
  private meBadgeTex: THREE.CanvasTexture;
  private sculptor: SculptAssetRegistry;
  private scenerySculptor: ScenerySculptor;
  private roadMat: THREE.MeshStandardMaterial;
  private curbMat: THREE.MeshStandardMaterial;
  private terrainMat: THREE.MeshStandardMaterial;
  private railAccentMat: THREE.MeshStandardMaterial;
  private currentBiome: BiomeId = 'meadow';
  private sectorArches: THREE.Group[] = [];
  private biomeScenery: Record<BiomeId, SceneryPropSlot[]>;
  private lastCurveDist = -9999;
  private lastCurveBiome: BiomeId | '' = '';

  // Dynamic Curved Ribbon Meshes
  private roadRibbonGeo!: THREE.BufferGeometry;
  private leftCurbGeo!: THREE.BufferGeometry;
  private rightCurbGeo!: THREE.BufferGeometry;
  private leftSkirtGeo!: THREE.BufferGeometry;
  private rightSkirtGeo!: THREE.BufferGeometry;
  private leftSkirtMesh!: THREE.Mesh;
  private rightSkirtMesh!: THREE.Mesh;
  private boulderGeo: THREE.BufferGeometry;
  private boulderMat: THREE.MeshStandardMaterial;

  // Ambient Drifting Biome Motes (Petals, Pollen, Mountain Mist, Starlight)
  private ambientInstanced: THREE.InstancedMesh;
  private ambientSeeds: { x: number; y: number; z: number; phase: number; speed: number }[] = [];

  // Hero Captain
  private captainRig: CaptainRig;
  private captainGroup: THREE.Group;
  private activeWeapon: WeaponId = 'blue_falcon';
  private muzzleTimer = 0;
  private lastFootstepHalf = -1;

  // Squad Pool
  private squadPool: SquadRig[] = [];

  // Dynamic Entity Maps
  private gateVisuals = new Map<number, GateVisual>();
  private enemyVisuals = new Map<number, THREE.Group>();
  private hazardVisuals = new Map<number, HazardVisual>();
  private pickupVisuals = new Map<number, THREE.Group>();
  private bossVisual: BossRig | null = null;
  private activeBossId = -1;

  // Shared Hazard Geometries & Materials (Zero allocation churn)
  private mortarRingGeo: THREE.BufferGeometry;
  private mortarFillGeo: THREE.BufferGeometry;
  private mortarShellGeo: THREE.BufferGeometry;
  private mortarShellMat: THREE.MeshBasicMaterial;
  private orbCoreGeo: THREE.BufferGeometry;
  private orbRingGeo: THREE.BufferGeometry;
  private orbCoreMat: THREE.MeshBasicMaterial;
  private orbRingMat: THREE.MeshBasicMaterial;

  // Support Airstrike Jet & Counter-Barrage Safe Lane Overlay
  private jetGroup: THREE.Group;
  private breachPlaneLeft: THREE.Mesh;
  private breachPlaneRight: THREE.Mesh;
  private breachMatLeft: THREE.MeshBasicMaterial;
  private breachMatRight: THREE.MeshBasicMaterial;

  // Instanced Projectiles, Pooled Sparks & Stylized Cartoon Smoke/Dust Puffs
  private projInstanced: THREE.InstancedMesh;
  private particleInstanced: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private puffInstanced: THREE.InstancedMesh;
  private puffs: PuffSlot[] = [];
  private puffCursor = 0;
  private shockwaves: ShockwaveSlot[] = [];

  // Zero-GC World-Space Projected 3D Floating Combat Popups
  private popLayer: HTMLDivElement;
  private floatPops: FloatingPopSlot[] = [];
  private floatPopCursor = 0;
  private viewW = 1;
  private viewH = 1;

  // Shared Geometries & Materials
  private sharedGeos: THREE.BufferGeometry[] = [];
  private sharedMats: THREE.Material[] = [];

  // Loop management
  private frameId = 0;
  private disposed = false;
  private lastNow = 0;
  private language: Language = 'zh';
  private screenShakeEnabled = true;

  private onStep: (dt: number) => GameSimulation | null;
  private onCameraParallax?: (normX: number) => void;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    onStep: (dt: number) => GameSimulation | null,
    onCameraParallax?: (normX: number) => void,
  ) {
    this.container = container;
    this.onStep = onStep;
    this.onCameraParallax = onCameraParallax;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0x000000, 0);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.viewW = w;
    this.viewH = h;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    // Pre-allocated DOM pool for zero-GC world-space projected floating combat popups
    this.popLayer = document.createElement('div');
    this.popLayer.style.position = 'absolute';
    this.popLayer.style.inset = '0';
    this.popLayer.style.pointerEvents = 'none';
    this.popLayer.style.overflow = 'hidden';
    this.popLayer.style.zIndex = '4';
    for (let i = 0; i < MAX_FLOAT_POPS; i++) {
      const el = document.createElement('div');
      el.className = 'combat-float-pop';
      el.style.opacity = '0';
      el.style.transform = 'translate3d(-9999px, -9999px, 0)';
      this.popLayer.appendChild(el);
      this.floatPops.push({
        el,
        active: false,
        wx: 0,
        wy: 0,
        wz: 0,
        life: 0,
        maxLife: 0.72,
        scaleBase: 1,
      });
    }
    container.appendChild(this.popLayer);

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Scene & PMREM Studio Environment
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x93c5fd, 68, 142);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.3, 185);
    this.camera.position.set(0, 7.65, 12.6);
    this.camera.lookAt(0, 1.25, -15.5);

    // 3-Point Warm/Cool Sunlit Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e3a5f, 1.08);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5d6, 2.25);
    this.sunLight.position.set(16, 28, 14);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 80;
    this.sunLight.shadow.camera.left = -16;
    this.sunLight.shadow.camera.right = 16;
    this.sunLight.shadow.camera.top = 24;
    this.sunLight.shadow.camera.bottom = -36;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 1.25);
    this.rimLight.position.set(-14, 12, -26);
    this.scene.add(this.rimLight);

    // Procedural Textures & 3D Model Sculptor Registries
    this.biomeTextures = createBiomeTexturePacks(this.maxAniso);
    this.roadTex = this.biomeTextures.meadow.road;
    this.railTex = this.biomeTextures.meadow.curb;
    this.terrainTex = this.biomeTextures.meadow.terrain;
    this.shadowTex = createContactShadowTexture();
    this.meBadgeTex = createMeBadgeTexture();
    this.sculptor = new SculptAssetRegistry(this.shadowTex);
    this.scenerySculptor = new ScenerySculptor();

    // Shared Hazard Assets (Mortar Rings, Tumbling Cliff Boulders & Enemy Plasma Orbs)
    this.mortarRingGeo = new THREE.RingGeometry(0.84, 1.0, 28).rotateX(-Math.PI / 2);
    this.mortarFillGeo = new THREE.CircleGeometry(1.0, 24).rotateX(-Math.PI / 2);
    this.mortarShellGeo = new THREE.SphereGeometry(0.32, 10, 10);
    this.mortarShellMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    this.boulderGeo = new THREE.DodecahedronGeometry(0.76, 0);
    this.boulderMat = new THREE.MeshStandardMaterial({
      color: 0x78716c,
      roughness: 0.9,
      metalness: 0.08,
    });
    this.orbCoreGeo = new THREE.OctahedronGeometry(0.38, 1);
    this.orbRingGeo = new THREE.TorusGeometry(0.56, 0.06, 6, 16);
    this.orbCoreMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    this.orbRingMat = new THREE.MeshBasicMaterial({ color: 0xf0abfc });
    this.sharedGeos.push(
      this.mortarRingGeo,
      this.mortarFillGeo,
      this.mortarShellGeo,
      this.boulderGeo,
      this.orbCoreGeo,
      this.orbRingGeo,
    );
    this.sharedMats.push(this.mortarShellMat, this.boulderMat, this.orbCoreMat, this.orbRingMat);

    // Build Dynamic Curving 3D Road, Curbs, Terraced Pastoral Terrain & Biome Landmarks
    this.roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.roadTex,
      roughness: 0.62,
      metalness: 0.12,
    });
    this.curbMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.railTex,
      roughness: 0.64,
      metalness: 0.14,
    });
    this.terrainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.terrainTex,
      roughness: 0.86,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    this.railAccentMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.78,
      roughness: 0.24,
      metalness: 0.56,
    });
    this.buildCurvedWorld();
    this.biomeScenery = this.scenerySculptor.buildAllBiomeScenery(ROAD_HALF_WIDTH);
    for (const biomeKey of Object.keys(this.biomeScenery) as BiomeId[]) {
      for (const slot of this.biomeScenery[biomeKey]) {
        slot.group.visible = biomeKey === this.currentBiome;
        this.scene.add(slot.group);
      }
    }

    // Ambient Drifting Biome Motes (Delicate Petals, Golden Pollen, Alpine Mist, Starlight)
    const moteGeo = new THREE.CircleGeometry(0.12, 5);
    const moteMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.sharedGeos.push(moteGeo);
    this.sharedMats.push(moteMat);
    this.ambientInstanced = new THREE.InstancedMesh(moteGeo, moteMat, MAX_AMBIENT_MOTES);
    this.ambientInstanced.frustumCulled = false;
    for (let i = 0; i < MAX_AMBIENT_MOTES; i++) {
      this.ambientSeeds.push({
        x: (Math.random() - 0.5) * 20,
        y: 0.8 + Math.random() * 6.5,
        z: -4 - Math.random() * 68,
        phase: Math.random() * Math.PI * 2,
        speed: 0.7 + Math.random() * 0.9,
      });
    }
    this.scene.add(this.ambientInstanced);
    this.applyBiomeTheme('meadow', true);
    this.updateCurvedWorldGeometry(0, 'meadow');

    // Lane Breach / Counter-Barrage Deck Overlays
    const laneGeo = new THREE.PlaneGeometry(ROAD_HALF_WIDTH - 0.3, 64);
    laneGeo.rotateX(-Math.PI / 2);
    this.sharedGeos.push(laneGeo);
    this.breachMatLeft = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.breachMatRight = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.breachPlaneLeft = new THREE.Mesh(laneGeo, this.breachMatLeft);
    this.breachPlaneLeft.position.set(-ROAD_HALF_WIDTH * 0.5, 0.03, -24);
    this.breachPlaneRight = new THREE.Mesh(laneGeo, this.breachMatRight);
    this.breachPlaneRight.position.set(ROAD_HALF_WIDTH * 0.5, 0.03, -24);
    this.scene.add(this.breachPlaneLeft, this.breachPlaneRight);

    // Build Sculpted Hero Captain & Pooled Trooper Squad
    this.captainRig = this.sculptor.createCaptainModel(this.meBadgeTex);
    this.captainGroup = this.captainRig.group;
    this.scene.add(this.captainGroup);
    this.initSquadPool();

    // Build Sculpted Orbital Support Starfighter
    this.jetGroup = this.sculptor.createSupportJetModel();
    this.jetGroup.visible = false;
    this.scene.add(this.jetGroup);

    // Instanced Tapered Plasma Bolt Projectiles (Zero GC)
    const projMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.sharedMats.push(projMat);
    this.projInstanced = new THREE.InstancedMesh(this.sculptor.getProjectileGeo(), projMat, MAX_PROJECTILES);
    this.projInstanced.frustumCulled = false;
    this.projInstanced.count = 0;
    this.scene.add(this.projInstanced);

    // Instanced Sparks/Debris Particles (Zero GC Ring Buffer)
    const partGeo = new THREE.OctahedronGeometry(0.19, 0);
    const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.sharedGeos.push(partGeo);
    this.sharedMats.push(partMat);
    this.particleInstanced = new THREE.InstancedMesh(partGeo, partMat, MAX_PARTICLES);
    this.particleInstanced.frustumCulled = false;
    this.particleInstanced.count = MAX_PARTICLES;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 0,
        color: new THREE.Color(0xffffff),
      });
      _mat4.makeScale(0, 0, 0);
      this.particleInstanced.setMatrixAt(i, _mat4);
      this.particleInstanced.setColorAt(i, _color.setHex(0xffffff));
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleInstanced);

    // Instanced Stylized Cartoon Smoke & Sprint Dust Puffs (Clash Royale pop-and-shrink clouds!)
    const puffGeo = new THREE.IcosahedronGeometry(0.34, 1);
    const puffMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.0,
    });
    this.sharedGeos.push(puffGeo);
    this.sharedMats.push(puffMat);
    this.puffInstanced = new THREE.InstancedMesh(puffGeo, puffMat, MAX_PUFFS);
    this.puffInstanced.frustumCulled = false;
    this.puffInstanced.count = MAX_PUFFS;
    for (let i = 0; i < MAX_PUFFS; i++) {
      this.puffs.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        size: 0,
        color: new THREE.Color(0xffffff),
      });
      _mat4.makeScale(0, 0, 0);
      this.puffInstanced.setMatrixAt(i, _mat4);
      this.puffInstanced.setColorAt(i, _color.setHex(0xffffff));
    }
    this.puffInstanced.instanceMatrix.needsUpdate = true;
    this.scene.add(this.puffInstanced);

    // Pooled Shockwave Rings
    const ringGeo = new THREE.RingGeometry(0.65, 1.0, 24);
    ringGeo.rotateX(-Math.PI / 2);
    this.sharedGeos.push(ringGeo);
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shockwaves.push({ mesh, active: false, life: 0, maxLife: 0.4, maxScale: 4 });
    }

    // ResizeObserver for crisp responsive framing
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.handleResize();
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Render initial frame immediately so first paint is never blank on software WebGL
    this.renderer.render(this.scene, this.camera);
    this.lastNow = performance.now();
    this.scheduleNextFrame();
  }

  public renderImmediate(sim: GameSimulation): void {
    if (this.disposed) return;
    this.syncScene(sim, 0.016);
    this.renderer.render(this.scene, this.camera);
  }

  public setPreferences(language: Language, screenShake: boolean): void {
    this.language = language;
    this.screenShakeEnabled = screenShake;
  }

  public screenXToWorldX(clientX: number): number {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const norm = ((clientX - rect.left) / rect.width) * 2 - 1;
    return THREE.MathUtils.clamp(norm * 6.4, -4.45, 4.45);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.viewW = w;
    this.viewH = h;
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.72 ? 68 : aspect < 1.0 ? 58 : 46;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private createRibbonBuffer(zSegs: number, xCols: number): THREE.BufferGeometry {
    const vertsPerRow = xCols + 1;
    const vertCount = (zSegs + 1) * vertsPerRow;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices: number[] = [];

    for (let iz = 0; iz <= zSegs; iz++) {
      const v = iz / zSegs;
      for (let ix = 0; ix <= xCols; ix++) {
        const u = ix / xCols;
        const idx = iz * vertsPerRow + ix;
        uvs[idx * 2] = u;
        uvs[idx * 2 + 1] = 1 - v;
      }
    }
    for (let iz = 0; iz < zSegs; iz++) {
      for (let ix = 0; ix < xCols; ix++) {
        const a = iz * vertsPerRow + ix;
        const b = a + 1;
        const c = a + vertsPerRow;
        const d = c + 1;
        // Counter-clockwise when viewed from +Y so front-face normals point straight UP (+Y)
        indices.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  private buildCurvedWorld(): void {
    // 1. Dynamic Curving Main Road Deck
    this.roadRibbonGeo = this.createRibbonBuffer(ROAD_SEGMENTS, 2);
    const roadMesh = new THREE.Mesh(this.roadRibbonGeo, this.roadMat);
    roadMesh.receiveShadow = true;
    roadMesh.frustumCulled = false;
    this.scene.add(roadMesh);

    // 2. Dynamic Curving Left & Right Curbs / Fences / Parapets
    this.leftCurbGeo = this.createRibbonBuffer(ROAD_SEGMENTS, 2);
    this.rightCurbGeo = this.createRibbonBuffer(ROAD_SEGMENTS, 2);
    const leftCurb = new THREE.Mesh(this.leftCurbGeo, this.curbMat);
    const rightCurb = new THREE.Mesh(this.rightCurbGeo, this.curbMat);
    leftCurb.frustumCulled = false;
    rightCurb.frustumCulled = false;
    this.scene.add(leftCurb, rightCurb);

    // 3. Expansive Terraced Valley & Mountain Slope Skirts (Meadow / Village / Mountain)
    this.leftSkirtGeo = this.createRibbonBuffer(ROAD_SEGMENTS, 5);
    this.rightSkirtGeo = this.createRibbonBuffer(ROAD_SEGMENTS, 5);
    this.leftSkirtMesh = new THREE.Mesh(this.leftSkirtGeo, this.terrainMat);
    this.rightSkirtMesh = new THREE.Mesh(this.rightSkirtGeo, this.terrainMat);
    this.leftSkirtMesh.frustumCulled = false;
    this.rightSkirtMesh.frustumCulled = false;
    this.scene.add(this.leftSkirtMesh, this.rightSkirtMesh);

    // 4. Sculpted Royal-Tech Flanking Rib Towers (shown specifically in Sky Citadel 'harbor')
    this.sectorArches = this.sculptor.createSectorArches(ROAD_HALF_WIDTH, this.railAccentMat);
    for (let i = 0; i < this.sectorArches.length; i++) {
      this.sectorArches[i].position.z = -18 - i * 34;
      this.sectorArches[i].visible = false;
      this.scene.add(this.sectorArches[i]);
    }

    this.sharedGeos.push(
      this.roadRibbonGeo,
      this.leftCurbGeo,
      this.rightCurbGeo,
      this.leftSkirtGeo,
      this.rightSkirtGeo,
    );
  }

  private updateCurvedWorldGeometry(distance: number, biome: BiomeId): void {
    if (Math.abs(distance - this.lastCurveDist) < 0.02 && biome === this.lastCurveBiome) {
      return;
    }
    this.lastCurveDist = distance;
    this.lastCurveBiome = biome;

    const roadPos = this.roadRibbonGeo.attributes.position as THREE.BufferAttribute;
    const lcPos = this.leftCurbGeo.attributes.position as THREE.BufferAttribute;
    const rcPos = this.rightCurbGeo.attributes.position as THREE.BufferAttribute;
    const lsPos = this.leftSkirtGeo.attributes.position as THREE.BufferAttribute;
    const rsPos = this.rightSkirtGeo.attributes.position as THREE.BufferAttribute;

    const showSkirt = biome === 'meadow' || biome === 'village' || biome === 'mountain' || biome === 'foundry';
    this.leftSkirtMesh.visible = showSkirt;
    this.rightSkirtMesh.visible = showSkirt;

    const curbH = biome === 'meadow' ? 0.42 : biome === 'village' ? 0.48 : 0.62;
    const curbW = 0.56;

    for (let iz = 0; iz <= ROAD_SEGMENTS; iz++) {
      const t = iz / ROAD_SEGMENTS;
      const z = ROAD_Z_NEAR + (ROAD_Z_FAR - ROAD_Z_NEAR) * t;
      const sample = sampleRoadTransform(z, distance, biome);
      const cx = sample.offsetX;
      const cy = sample.offsetY;
      const worldS = distance - z;

      // Main Road Deck (3 vertices across: left, center, right)
      const rBase = iz * 3;
      roadPos.setXYZ(rBase + 0, cx - ROAD_HALF_WIDTH, cy, z);
      roadPos.setXYZ(rBase + 1, cx, cy + 0.02, z);
      roadPos.setXYZ(rBase + 2, cx + ROAD_HALF_WIDTH, cy, z);

      // Left Curb (outer -> top cap -> inner road lip, left-to-right so normals face +Y)
      lcPos.setXYZ(rBase + 0, cx - ROAD_HALF_WIDTH - curbW, cy - 0.14, z);
      lcPos.setXYZ(rBase + 1, cx - ROAD_HALF_WIDTH - curbW * 0.45, cy + curbH, z);
      lcPos.setXYZ(rBase + 2, cx - ROAD_HALF_WIDTH, cy + 0.04, z);

      // Right Curb (inner road lip -> top cap -> outer)
      rcPos.setXYZ(rBase + 0, cx + ROAD_HALF_WIDTH, cy + 0.04, z);
      rcPos.setXYZ(rBase + 1, cx + ROAD_HALF_WIDTH + curbW * 0.45, cy + curbH, z);
      rcPos.setXYZ(rBase + 2, cx + ROAD_HALF_WIDTH + curbW, cy - 0.14, z);

      // Sculpted Roadside Embankment Skirts (ordered left-to-right so normals always point UP toward sun,
      // tapering down cleanly at outer edges so the panoramic mountain/pastoral vista shines behind!)
      if (showSkirt) {
        const sBase = iz * 6;
        const skirtOffsets = [0, 2.2, 5.2, 9.2, 13.8, 19.2];
        for (let k = 0; k < 6; k++) {
          // Left skirt ordered outer->inner (k=0 is furthest left, k=5 meets left curb)
          const lIdx = 5 - k;
          const distOutL = skirtOffsets[lIdx];
          const fracL = lIdx / 5;
          const waveL = Math.sin(worldS * 0.06 + lIdx * 0.75) * 0.42;

          // Right skirt ordered inner->outer (k=0 meets right curb, k=5 is furthest right)
          const distOutR = skirtOffsets[k];
          const fracR = k / 5;
          const waveR = Math.cos(worldS * 0.055 + k * 0.8) * 0.42;

          let ly = cy - 0.12;
          let ry = cy - 0.12;
          if (biome === 'meadow') {
            // Sunlit pastoral shoulder rising gently then rolling softly into the distant golden valley
            const profileL = [0, 0.32, 0.65, 0.45, -0.75, -2.8][lIdx];
            const profileR = [0, 0.30, 0.58, 0.38, -0.82, -2.9][k];
            ly += profileL + waveL * fracL;
            ry += profileR + waveR * fracR;
          } else if (biome === 'village') {
            // Cozy cobbled-garden terrace on both banks sloping gently down toward the scenic river valley
            const profileL = [0, 0.25, 0.45, 0.20, -0.95, -2.9][lIdx];
            const profileR = [0, 0.18, 0.28, -0.15, -1.25, -3.1][k];
            ly += profileL + waveL * 0.6 * fracL;
            ry += profileR + waveR * 0.6 * fracR;
          } else {
            // Mountain Switchback: Left forms a rugged terraced granite cliff shelf; Right plunges into the cloud gorge!
            const profileL = [0, 0.75, 1.95, 3.15, 2.25, -1.2][lIdx];
            const profileR = [0, -0.45, -2.3, -5.6, -9.8, -14.5][k];
            ly += profileL + Math.abs(waveL) * 0.9 * fracL;
            ry += profileR + waveR * 0.5 * fracR;
          }

          lsPos.setXYZ(sBase + k, cx - ROAD_HALF_WIDTH - curbW - distOutL, ly, z);
          rsPos.setXYZ(sBase + k, cx + ROAD_HALF_WIDTH + curbW + distOutR, ry, z);
        }
      }
    }

    roadPos.needsUpdate = true;
    lcPos.needsUpdate = true;
    rcPos.needsUpdate = true;
    this.roadRibbonGeo.computeVertexNormals();
    this.leftCurbGeo.computeVertexNormals();
    this.rightCurbGeo.computeVertexNormals();
    if (showSkirt) {
      lsPos.needsUpdate = true;
      rsPos.needsUpdate = true;
      this.leftSkirtGeo.computeVertexNormals();
      this.rightSkirtGeo.computeVertexNormals();
    }
  }

  private initSquadPool(): void {
    for (let i = 0; i < MAX_VISIBLE_SQUAD; i++) {
      const rig = this.sculptor.createSquadUnitModel();
      rig.group.visible = false;
      this.scene.add(rig.group);
      this.squadPool.push(rig);
    }
  }

  private createGateVisual(gate: GateEntity): GateVisual {
    const group = new THREE.Group();
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.22,
      metalness: 0.45,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.15,
    });

    this.sculptor.buildGateArchFrame(group, gate.width, pillarMat);

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 320;
    const ctx = canvas.getContext('2d')!;
    const screenTex = new THREE.CanvasTexture(canvas);
    screenTex.colorSpace = THREE.SRGBColorSpace;
    screenTex.anisotropy = this.maxAniso;

    const screenGeo = new THREE.PlaneGeometry(gate.width - 0.34, 2.86);
    const screenMat = new THREE.MeshBasicMaterial({
      map: screenTex,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const screen = new THREE.Mesh(screenGeo, screenMat);
    screen.position.set(0, 1.66, 0);
    group.add(screen);

    this.scene.add(group);
    const vis: GateVisual = {
      group,
      screenMat,
      screenTex,
      screenGeo,
      canvas,
      ctx,
      pillarMat,
      lastKey: '',
    };
    this.redrawGateCanvas(vis, gate);
    return vis;
  }

  private redrawGateCanvas(vis: GateVisual, gate: GateEntity): void {
    const progBucket = Math.floor(gate.shootProgress * 8);
    const key = `${this.language}|${gate.kind}|${gate.value}|${gate.weaponId ?? ''}|${gate.isCorrupted ? '1' : '0'}|${progBucket}`;
    if (vis.lastKey === key) return;
    vis.lastKey = key;

    const { ctx, canvas } = vis;
    const dict = getDict(this.language);
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const isWeapon = gate.kind === 'weapon';
    const isCorrupted = Boolean(gate.isCorrupted);
    const isPositive = isWeapon || gate.value > 0;
    const isEmerald =
      isPositive &&
      (gate.kind === 'shots' ||
        gate.kind === 'firerate' ||
        gate.kind === 'power' ||
        gate.kind === 'pierce' ||
        gate.kind === 'bounce');

    let bgTop = '#0e5d94';
    let bgBot = '#073463';
    let border = '#38bdf8';
    let accentHex = 0x38bdf8;

    if (isCorrupted) {
      bgTop = '#7c2d12';
      bgBot = '#431407';
      border = '#facc15';
      accentHex = 0xf59e0b;
    } else if (isWeapon) {
      bgTop = '#b45309';
      bgBot = '#78350f';
      border = '#fde047';
      accentHex = 0xfbbf24;
    } else if (!isPositive) {
      bgTop = '#b91c1c';
      bgBot = '#69121a';
      border = '#fb7185';
      accentHex = 0xef4444;
    } else if (isEmerald) {
      bgTop = '#059669';
      bgBot = '#064e3b';
      border = '#34d399';
      accentHex = 0x10b981;
    }

    vis.pillarMat.color.setHex(accentHex);
    vis.pillarMat.emissive.setHex(accentHex);

    // Rich Clash Royale Battle Card body with beveled shield framing
    const grad = ctx.createLinearGradient(0, 12, 0, h - 12);
    grad.addColorStop(0, bgTop + 'f5');
    grad.addColorStop(0.55, bgBot + 'eb');
    grad.addColorStop(1, '#07142b' + 'ee');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(14, 14, w - 28, h - 28, 30);
    ctx.fill();

    // Subtle radial energy crest behind numeral
    const radial = ctx.createRadialGradient(w / 2, 162, 14, w / 2, 162, 165);
    radial.addColorStop(0, border + '55');
    radial.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = radial;
    ctx.beginPath();
    ctx.roundRect(22, 22, w - 44, h - 44, 24);
    ctx.fill();

    // Subtle Clash Royale emblem watermark behind center numeral
    ctx.save();
    ctx.translate(w / 2, 162);
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    if (isWeapon || gate.kind === 'squad') {
      // Royal shield crest watermark
      ctx.beginPath();
      ctx.moveTo(0, -68);
      ctx.lineTo(54, -46);
      ctx.lineTo(44, 24);
      ctx.lineTo(0, 68);
      ctx.lineTo(-44, 24);
      ctx.lineTo(-54, -46);
      ctx.closePath();
      ctx.fill();
    } else {
      // Radiant energy star watermark
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 74 : 34;
        if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Glossy arched Clash Royale top sky-highlight bar
    const gloss = ctx.createLinearGradient(0, 22, 0, 82);
    gloss.addColorStop(0, 'rgba(255,255,255,0.34)');
    gloss.addColorStop(1, 'rgba(255,255,255,0.03)');
    ctx.fillStyle = gloss;
    ctx.beginPath();
    ctx.roundRect(28, 24, w - 56, 56, 20);
    ctx.fill();

    // Diagonal tactical stripes (subtle on normal, bold hazard on corrupted)
    ctx.strokeStyle = isCorrupted ? 'rgba(250, 204, 21, 0.22)' : 'rgba(255,255,255,0.08)';
    ctx.lineWidth = isCorrupted ? 8 : 4;
    for (let x = -h; x < w + h; x += 54) {
      ctx.beginPath();
      ctx.moveTo(x, 16);
      ctx.lineTo(x + 76, h - 16);
      ctx.stroke();
    }

    // Thick cartoon ink outer outline + metallic gold/faction bevel rim
    ctx.strokeStyle = '#07122b';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.roundRect(14, 14, w - 28, h - 28, 30);
    ctx.stroke();

    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(18, 18, w - 36, h - 36, 24);
    ctx.stroke();

    // 4 Corner Rivets for tactile Supercell battle-card craft
    const rivets: [number, number][] = [
      [38, 38],
      [w - 38, 38],
      [38, h - 38],
      [w - 38, h - 38],
    ];
    for (const [rx, ry] of rivets) {
      ctx.fillStyle = '#07122b';
      ctx.beginPath();
      ctx.arc(rx, ry, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(rx - 1, ry - 1, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Category header ribbon pill
    ctx.fillStyle = 'rgba(7, 18, 43, 0.72)';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 122, 34, 244, 48, 14);
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = isCorrupted ? '#fde047' : '#f0f9ff';
    ctx.font = '900 32px "Noto Sans SC", "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(dict.gateLabels[gate.kind], w / 2, 59);

    // Giant crisp center value with 3D extruded cartoon shadow
    let mainText = '';
    if (isWeapon && gate.weaponId) {
      mainText = dict.weapons[gate.weaponId].name;
    } else if (gate.isMultiplier) {
      mainText = gate.value < 0 ? `÷${Math.abs(gate.value)}` : `×${gate.value}`;
    } else if (gate.kind === 'power' || gate.kind === 'firerate') {
      mainText = `${gate.value > 0 ? '+' : ''}${gate.value}%`;
    } else {
      mainText = `${gate.value > 0 ? '+' : ''}${gate.value}`;
    }

    ctx.font = isWeapon
      ? '900 58px "Noto Sans SC", "Chakra Petch", sans-serif'
      : '900 108px "Chakra Petch", "JetBrains Mono", sans-serif';
    ctx.lineJoin = 'round';
    // Extruded shadow layer
    ctx.lineWidth = 16;
    ctx.strokeStyle = '#07122b';
    ctx.strokeText(mainText, w / 2, 170);
    ctx.fillStyle = '#07122b';
    ctx.fillText(mainText, w / 2, 170);
    // Bright crisp foreground numeral
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#07122b';
    ctx.strokeText(mainText, w / 2, 162);
    const numGrad = ctx.createLinearGradient(0, 114, 0, 206);
    numGrad.addColorStop(0, '#ffffff');
    numGrad.addColorStop(1, isWeapon ? '#fef08a' : '#e0f2fe');
    ctx.fillStyle = numGrad;
    ctx.fillText(mainText, w / 2, 162);

    // Flanking directional chevrons
    ctx.fillStyle = border;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(42, 162);
    ctx.lineTo(66, 140);
    ctx.lineTo(66, 184);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w - 42, 162);
    ctx.lineTo(w - 66, 140);
    ctx.lineTo(w - 66, 184);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Glossy 8-segment golden charge bar inside dark recessed trough
    const segs = 8;
    const barW = 280;
    const startX = (w - barW) / 2;
    ctx.fillStyle = 'rgba(7, 18, 43, 0.85)';
    ctx.beginPath();
    ctx.roundRect(startX - 8, 252, barW + 16, 30, 10);
    ctx.fill();
    const segW = barW / segs - 5;
    for (let i = 0; i < segs; i++) {
      const lit = i < progBucket;
      ctx.fillStyle = lit ? '#facc15' : 'rgba(30, 58, 110, 0.65)';
      ctx.beginPath();
      ctx.roundRect(startX + i * (segW + 5), 258, segW, 18, 5);
      ctx.fill();
      if (lit) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(startX + i * (segW + 5) + 2, 260, segW - 4, 5);
      }
    }

    if (isCorrupted) {
      ctx.fillStyle = '#fde047';
      ctx.font = '900 24px "Noto Sans SC", "Chakra Petch", sans-serif';
      ctx.fillText(`⚠ ${dict.corruptedGateTag}`, w / 2, 234);
    } else if (!isPositive) {
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 23px "Noto Sans SC", "Chakra Petch", sans-serif';
      ctx.fillText(this.language === 'zh' ? '射击逆转' : 'SHOOT TO FLIP', w / 2, 234);
    }

    vis.screenTex.needsUpdate = true;
  }

  private createHazardVisual(h: EnemyHazard): HazardVisual {
    const group = new THREE.Group();
    if (h.kind === 'mortar') {
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const fillMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(this.mortarRingGeo, ringMat);
      ring.scale.setScalar(h.radius);
      ring.position.y = 0.065;
      const fillMesh = new THREE.Mesh(this.mortarFillGeo, fillMat);
      fillMesh.position.y = 0.055;
      fillMesh.scale.setScalar(0.1);
      const shellMesh = new THREE.Mesh(
        h.style === 'boulder' ? this.boulderGeo : this.mortarShellGeo,
        h.style === 'boulder' ? this.boulderMat : this.mortarShellMat,
      );
      shellMesh.position.y = 14;
      group.add(ring, fillMesh, shellMesh);
      this.scene.add(group);
      return { group, kind: 'mortar', ringMat, fillMesh, fillMat, shellMesh };
    } else {
      const core = new THREE.Mesh(this.orbCoreGeo, this.orbCoreMat);
      core.position.y = 1.15;
      const orbRing = new THREE.Mesh(this.orbRingGeo, this.orbRingMat);
      orbRing.position.y = 1.15;
      group.add(core, orbRing);
      this.scene.add(group);
      return { group, kind: 'orb', orbRing };
    }
  }

  private createEnemyVisual(enemy: EnemyEntity): THREE.Group {
    const g = this.sculptor.createEnemyModel(enemy);
    this.scene.add(g);
    return g;
  }

  private createBossVisual(boss: BossEntity): BossRig {
    const rig = this.sculptor.createBossModel(boss);
    this.scene.add(rig.group);
    return rig;
  }

  private createPickupVisual(pk: PickupEntity): THREE.Group {
    const g = this.sculptor.createPickupModel(pk);
    this.scene.add(g);
    return g;
  }

  private spawnParticles(x: number, y: number, z: number, count: number, colorHex: number, speed = 8): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      p.vx = Math.cos(ang) * spd;
      p.vy = speed * (0.45 + Math.random() * 0.75);
      p.vz = Math.sin(ang) * spd;
      p.maxLife = 0.28 + Math.random() * 0.34;
      p.life = p.maxLife;
      p.size = 0.65 + Math.random() * 0.95;
      p.color.setHex(colorHex);
    }
  }

  private spawnPuffs(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    spread = 2.4,
    baseSize = 1.0,
    baseVz = 5.5,
    baseVy = 1.8,
    maxLife = 0.48,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.puffs[this.puffCursor];
      this.puffCursor = (this.puffCursor + 1) % MAX_PUFFS;
      p.active = true;
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * 0.25;
      p.x = x + Math.cos(ang) * rad;
      p.y = y + Math.random() * 0.16;
      p.z = z + Math.sin(ang) * rad;
      p.vx = Math.cos(ang) * spread * (0.4 + Math.random() * 0.7);
      p.vy = baseVy * (0.6 + Math.random() * 0.7);
      p.vz = baseVz + (Math.random() - 0.5) * spread * 0.8;
      p.maxLife = maxLife * (0.8 + Math.random() * 0.4);
      p.life = p.maxLife;
      p.size = baseSize * (0.75 + Math.random() * 0.55);
      p.color.setHex(colorHex);
    }
  }

  private spawnShockwave(x: number, z: number, colorHex: number, maxScale = 4.5, yOffset = 0): void {
    const slot = this.shockwaves.find((s) => !s.active) ?? this.shockwaves[0];
    slot.active = true;
    slot.maxLife = 0.38;
    slot.life = slot.maxLife;
    slot.maxScale = maxScale;
    slot.mesh.position.set(x, 0.08 + yOffset, z);
    slot.mesh.scale.setScalar(0.3);
    (slot.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    (slot.mesh.material as THREE.MeshBasicMaterial).opacity = 0.92;
    slot.mesh.visible = true;
  }

  private spawnFloatingPop(
    wx: number,
    wy: number,
    wz: number,
    text: string,
    color: string,
    scaleBase = 1.0,
  ): void {
    const slot = this.floatPops[this.floatPopCursor];
    this.floatPopCursor = (this.floatPopCursor + 1) % MAX_FLOAT_POPS;
    slot.active = true;
    slot.wx = wx + (Math.random() - 0.5) * 0.45;
    slot.wy = wy;
    slot.wz = wz;
    slot.maxLife = 0.78;
    slot.life = slot.maxLife;
    slot.scaleBase = scaleBase;
    slot.el.textContent = text;
    slot.el.style.color = color;
  }

  private applyBiomeTheme(biomeId: BiomeId, force = false): void {
    if (!force && this.currentBiome === biomeId) return;
    this.currentBiome = biomeId;
    const cfg = BIOMES.find((b) => b.id === biomeId) ?? BIOMES[0];
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.setHex(cfg.fogColor);
    }
    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = cfg.sunIntensity;
    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.railAccentMat.color.setHex(cfg.railAccent);
    this.railAccentMat.emissive.setHex(cfg.railAccent);

    const pack = this.biomeTextures[biomeId] ?? this.biomeTextures.meadow;
    this.roadTex = pack.road;
    this.railTex = pack.curb;
    this.terrainTex = pack.terrain;
    this.roadMat.map = this.roadTex;
    this.roadMat.roughness = biomeId === 'harbor' || biomeId === 'orbital' ? 0.45 : 0.72;
    this.roadMat.metalness = biomeId === 'harbor' || biomeId === 'orbital' ? 0.24 : 0.05;
    this.roadMat.needsUpdate = true;

    this.curbMat.map = this.railTex;
    this.curbMat.needsUpdate = true;
    this.terrainMat.map = this.terrainTex;
    this.terrainMat.needsUpdate = true;

    // Toggle biome-specific 3D roadside landmark sets
    for (const key of Object.keys(this.biomeScenery) as BiomeId[]) {
      const visible = key === biomeId;
      for (const slot of this.biomeScenery[key]) {
        slot.group.visible = visible;
      }
    }
    const showRoyalArches = biomeId === 'harbor';
    for (const arch of this.sectorArches) {
      arch.visible = showRoyalArches;
    }

    // Tint ambient drifting motes (golden pollen / pink cherry petals / alpine mist / cyan starlight)
    const moteColor =
      biomeId === 'meadow'
        ? 0xfef08a
        : biomeId === 'village'
          ? 0xf9a8d4
          : biomeId === 'mountain'
            ? 0xf1f5f9
            : biomeId === 'orbital'
              ? 0xc084fc
              : 0x38bdf8;
    for (let i = 0; i < MAX_AMBIENT_MOTES; i++) {
      this.ambientInstanced.setColorAt(i, _color.setHex(moteColor));
    }
    if (this.ambientInstanced.instanceColor) {
      this.ambientInstanced.instanceColor.needsUpdate = true;
    }
  }

  private consumeEvents(events: SimEvent[], distance: number, biome: BiomeId): void {
    const project = (x: number, z: number) => {
      const rs = sampleRoadTransform(z, distance, biome);
      return { wx: rs.offsetX + x, wy: rs.offsetY };
    };
    for (const ev of events) {
      const { wx, wy } = project(ev.x, ev.z);
      switch (ev.type) {
        case 'shot':
          this.muzzleTimer = 0.055;
          break;
        case 'gate_hit':
          this.spawnParticles(wx, wy + 1.5, ev.z, 3, 0xfacc15, 5);
          break;
        case 'gate_flip':
          this.spawnParticles(wx, wy + 1.8, ev.z, 18, 0x38bdf8, 10);
          this.spawnParticles(wx, wy + 1.9, ev.z, 10, 0xfef08a, 11);
          this.spawnPuffs(wx, wy + 1.5, ev.z, 6, 0xe0f2fe, 3.2, 1.35, 3.0, 2.2, 0.52);
          this.spawnShockwave(wx, ev.z, 0x38bdf8, 4.8, wy);
          this.spawnFloatingPop(wx, wy + 2.5, ev.z, this.language === 'zh' ? '逆转!' : 'FLIP!', '#38bdf8', 1.24);
          break;
        case 'gate_pass':
          this.spawnParticles(wx, wy + 1.2, ev.z, 14, (ev.value ?? 1) > 0 ? 0x34d399 : 0xef4444, 8);
          this.spawnPuffs(wx, wy + 1.0, ev.z, 5, (ev.value ?? 1) > 0 ? 0xd1fae5 : 0xfecaca, 2.8, 1.1, 4.5, 2.0, 0.45);
          this.spawnShockwave(wx, ev.z, (ev.value ?? 1) > 0 ? 0x34d399 : 0xef4444, 3.6, wy);
          if (ev.label) {
            this.spawnFloatingPop(
              wx,
              wy + 2.3,
              ev.z,
              ev.label,
              (ev.value ?? 1) > 0 ? '#6ee7b7' : '#fda4af',
              1.18,
            );
          }
          break;
        case 'enemy_hit':
          this.spawnParticles(wx, wy + 0.9, ev.z, 5, 0xfef08a, 6.5);
          break;
        case 'enemy_kill':
          this.spawnParticles(wx, wy + 0.9, ev.z, ev.heavy ? 24 : 13, ev.heavy ? 0xf59e0b : 0xf97316, 10.5);
          this.spawnParticles(wx, wy + 1.1, ev.z, ev.heavy ? 10 : 5, 0xfef08a, 9.5);
          this.spawnPuffs(wx, wy + 0.85, ev.z, ev.heavy ? 8 : 4, 0xfef3c7, 3.6, ev.heavy ? 1.55 : 1.15, 3.8, 2.5, 0.56);
          this.spawnPuffs(wx, wy + 0.65, ev.z, ev.heavy ? 5 : 2, 0xfdba74, 2.2, ev.heavy ? 1.25 : 0.95, 3.0, 1.8, 0.42);
          if (ev.heavy) this.spawnShockwave(wx, ev.z, 0xf59e0b, 3.8, wy);
          this.spawnFloatingPop(
            wx,
            wy + 1.75,
            ev.z,
            ev.heavy ? (this.language === 'zh' ? '重破!' : 'CRUSH!') : '+100',
            ev.heavy ? '#fde047' : '#fff7ed',
            ev.heavy ? 1.18 : 0.92,
          );
          break;
        case 'barrel_explode':
          this.spawnParticles(wx, wy + 1.0, ev.z, 32, 0xf97316, 14);
          this.spawnParticles(wx, wy + 1.2, ev.z, 14, 0xfef08a, 13);
          this.spawnPuffs(wx, wy + 1.1, ev.z, 10, 0xfef08a, 5.2, 1.85, 2.5, 3.2, 0.62);
          this.spawnPuffs(wx, wy + 0.9, ev.z, 7, 0xfb923c, 3.8, 1.6, 2.0, 2.4, 0.52);
          this.spawnShockwave(wx, ev.z, 0xf97316, 6.2, wy);
          this.spawnFloatingPop(wx, wy + 2.2, ev.z, this.language === 'zh' ? '爆破!' : 'BOOM!', '#fdba74', 1.32);
          break;
        case 'mortar_blast':
          this.spawnParticles(wx, wy + 0.5, ev.z, 18, 0xf97316, 11);
          this.spawnPuffs(wx, wy + 0.6, ev.z, 8, 0xe7e5e4, 4.4, 1.6, 3.2, 2.8, 0.58);
          this.spawnShockwave(wx, ev.z, 0xef4444, 4.4, wy);
          break;
        case 'boss_enrage':
          this.spawnParticles(wx, wy + 3.5, ev.z, 36, 0xef4444, 15);
          this.spawnPuffs(wx, wy + 2.8, ev.z, 12, 0xfecaca, 6.2, 2.2, 1.8, 3.4, 0.68);
          this.spawnShockwave(wx, ev.z, 0xef4444, 9.2, wy);
          this.spawnShockwave(wx, ev.z, 0xfacc15, 6.8, wy);
          break;
        case 'boss_crit':
          this.spawnParticles(wx, wy + 3.2, ev.z + 1.2, 8, 0xfacc15, 9);
          this.spawnFloatingPop(wx, wy + 3.6, ev.z + 1.2, this.language === 'zh' ? '暴击!' : 'CRIT!', '#fde047', 1.16);
          break;
        case 'boss_kill':
          this.spawnParticles(wx, wy + 3.0, ev.z, 48, 0xfacc15, 16);
          this.spawnPuffs(wx, wy + 2.6, ev.z, 14, 0xfef08a, 6.8, 2.4, 2.0, 3.6, 0.75);
          this.spawnShockwave(wx, ev.z, 0xfacc15, 9.5, wy);
          this.spawnFloatingPop(
            wx,
            wy + 3.4,
            ev.z,
            this.language === 'zh' ? 'BOSS 击破!' : 'BOSS DOWN!',
            '#fef08a',
            1.42,
          );
          break;
        case 'support_strike':
        case 'airraid_strike': {
          const p1 = project(0, -16);
          const p2 = project(-2.4, -24);
          const p3 = project(2.4, -10);
          this.spawnParticles(p1.wx, p1.wy + 1.2, -16, 32, 0x38bdf8, 15);
          this.spawnPuffs(p1.wx, p1.wy + 1.2, -16, 10, 0xe0f2fe, 5.5, 2.0, 2.5, 3.2, 0.65);
          this.spawnShockwave(p1.wx, -16, 0x38bdf8, 9.0, p1.wy);
          this.spawnShockwave(p2.wx, -24, 0xf59e0b, 6.5, p2.wy);
          this.spawnShockwave(p3.wx, -10, 0xf59e0b, 6.5, p3.wy);
          break;
        }
        case 'player_hurt':
        case 'armor_break':
          this.spawnParticles(wx, wy + 1.0, ev.z, 16, ev.type === 'armor_break' ? 0x38bdf8 : 0xef4444, 9);
          this.spawnPuffs(wx, wy + 0.9, ev.z, 5, ev.type === 'armor_break' ? 0xbae6fd : 0xfecaca, 3.0, 1.2, 4.0, 1.8, 0.45);
          this.spawnShockwave(wx, ev.z, ev.type === 'armor_break' ? 0x38bdf8 : 0xef4444, 3.4, wy);
          break;
        case 'squad_loss':
          this.spawnParticles(wx, wy + 0.9, ev.z, 10, 0x60a5fa, 7);
          this.spawnPuffs(wx, wy + 0.7, ev.z, 3, 0xdbeafe, 2.2, 0.95, 4.5, 1.6, 0.42);
          break;
        case 'overdrive':
        case 'field_clear':
          this.spawnPuffs(wx, wy + 0.9, ev.z, 6, 0xfef08a, 3.8, 1.3, 3.5, 2.2, 0.48);
          this.spawnShockwave(wx, ev.z, 0xfacc15, 4.6, wy);
          if (ev.type === 'overdrive') {
            this.spawnFloatingPop(
              wx,
              wy + 2.4,
              ev.z,
              this.language === 'zh' ? '超频火力!' : 'OVERDRIVE!',
              '#fde047',
              1.25,
            );
          }
          break;
      }
    }
  }

  private syncScene(sim: GameSimulation, dt: number): void {
    this.applyBiomeTheme(sim.biome);
    this.consumeEvents(sim.events, sim.distance, sim.biome);

    // Scroll curving road, curbs & terraced skirts TOWARD camera (+Z) at 1:1 physical distance lock!
    // Road spans 154m: road repeat=11 (14.0m/tile), curb repeat=24 (6.417m/tile), terrain repeat=8 (19.25m/tile)
    this.updateCurvedWorldGeometry(sim.distance, sim.biome);
    this.roadTex.offset.y = -((sim.distance / 14.0) % 1);
    this.railTex.offset.y = -((sim.distance / 6.4167) % 1);
    this.terrainTex.offset.y = -((sim.distance / 19.25) % 1);

    // Scroll biome-specific 3D roadside landmarks TOWARD camera (-126 -> +16) at 1:1 lock with terrain!
    const activeSlots = this.biomeScenery[sim.biome] ?? [];
    for (let i = 0; i < activeSlots.length; i++) {
      const slot = activeSlots[i];
      const z = -126 + (((sim.distance + slot.zSeed) % 142 + 142) % 142);
      const rs = sampleRoadTransform(z, sim.distance, sim.biome);
      slot.group.position.set(
        rs.offsetX + slot.side * slot.lateralOffset,
        rs.offsetY + slot.baseYOffset,
        z,
      );
      if (slot.spinPart) {
        slot.spinPart.rotation.z -= dt * (sim.biome === 'meadow' ? 1.35 : 2.1);
      }
      if (slot.swayPart) {
        slot.swayPart.rotation.z = Math.sin(sim.time * 4.4 + i * 1.3) * 0.16;
        slot.swayPart.rotation.x = Math.cos(sim.time * 3.2 + i * 0.9) * 0.11;
      }
      if (slot.waterfallTex) {
        slot.waterfallTex.offset.y = -((sim.time * 1.1) % 1);
      }
    }

    if (sim.biome === 'harbor') {
      for (let i = 0; i < this.sectorArches.length; i++) {
        const z = -124 + (((sim.distance + i * 35) % 140 + 140) % 140);
        const rs = sampleRoadTransform(z, sim.distance, sim.biome);
        this.sectorArches[i].position.set(rs.offsetX, rs.offsetY, z);
        this.sectorArches[i].rotation.y = rs.yaw;
      }
    }

    // Update Ambient Drifting Petals / Pollen / Mist Sparkles rushing gently past camera
    const moteScale = sim.biome === 'mountain' ? 0.95 : sim.biome === 'village' ? 1.05 : 0.85;
    for (let i = 0; i < MAX_AMBIENT_MOTES; i++) {
      const m = this.ambientSeeds[i];
      const mz = -62 + (((sim.distance * 0.92 + Math.abs(m.z) + sim.time * 2.1 * m.speed) % 74 + 74) % 74);
      const rs = sampleRoadTransform(mz, sim.distance, sim.biome);
      const mx = rs.offsetX + m.x + Math.sin(sim.time * 1.6 * m.speed + m.phase) * 1.6;
      const my =
        rs.offsetY +
        0.5 +
        ((m.y - sim.time * (sim.biome === 'village' ? 0.75 : 0.35) * m.speed) % 6.5 + 6.5) % 6.5;
      _pos.set(mx, my, mz);
      _euler.set(sim.time * 1.8 + m.phase, sim.time * 2.2 + m.phase, sim.time + m.phase);
      _quat.setFromEuler(_euler);
      _scale.setScalar(moteScale);
      _mat4.compose(_pos, _quat, _scale);
      this.ambientInstanced.setMatrixAt(i, _mat4);
    }
    this.ambientInstanced.instanceMatrix.needsUpdate = true;

    // Live 3D Weapon Morphing on Captain!
    if (this.activeWeapon !== sim.primaryWeapon) {
      this.activeWeapon = sim.primaryWeapon;
      (Object.keys(this.captainRig.weaponMeshes) as WeaponId[]).forEach((wid) => {
        this.captainRig.weaponMeshes[wid].visible = wid === sim.primaryWeapon;
      });
      this.captainRig.muzzleOuterMat.color.setHex(WEAPONS[sim.primaryWeapon].hex);
    }
    if (sim.primaryWeapon === 'vulcan_gatling') {
      this.captainRig.gatlingBarrels.rotation.z += dt * 26;
    }

    // Distance-Locked Articulated Sprinting, Knee Flexion, Counter-Pumping Arm & Flowing Cloth Cape!
    const gait = sim.distance * 1.28;
    const sinG = Math.sin(gait);
    const cosG = Math.cos(gait);
    this.captainGroup.position.set(sim.playerX, Math.abs(cosG) * 0.13, PLAYER_Z);
    const leanTarget = -THREE.MathUtils.clamp(sim.playerVx * 0.036, -0.36, 0.36);
    this.captainGroup.rotation.z = THREE.MathUtils.damp(this.captainGroup.rotation.z, leanTarget, 14, dt);

    // Biomechanical Hip + Knee Flexion (straight on foot-plant, crisp knee bend on toe-off & recovery!)
    this.captainRig.leftLeg.rotation.x = sinG * 0.72;
    this.captainRig.rightLeg.rotation.x = -sinG * 0.72;
    this.captainRig.leftShin.rotation.x = Math.max(0, 0.45 * sinG - 0.85 * cosG) * 0.95;
    this.captainRig.rightShin.rotation.x = Math.max(0, -0.45 * sinG + 0.85 * cosG) * 0.95;

    // Forward athletic charge pitch + natural shoulder stride twist + pumping off-hand arm!
    this.captainRig.upperBody.rotation.x = -0.15 + Math.abs(sinG) * 0.04;
    this.captainRig.upperBody.rotation.y =
      sinG * 0.11 - THREE.MathUtils.clamp(sim.playerVx * 0.02, -0.18, 0.18);
    this.captainRig.leftArm.rotation.x = -sinG * 0.72 - 0.12;

    // Emit crisp stylized boot-strike dust/petal puffs on every footstep!
    const stepHalf = Math.floor(gait / Math.PI);
    if (sim.distance > 0.4 && stepHalf !== this.lastFootstepHalf) {
      this.lastFootstepHalf = stepHalf;
      const bootSide = stepHalf % 2 === 0 ? -0.27 : 0.27;
      const dustColor =
        sim.overdriveTimer > 0
          ? 0xfde047
          : sim.biome === 'meadow'
            ? 0xfef3c7
            : sim.biome === 'village'
              ? 0xfbcfe8
              : sim.biome === 'mountain'
                ? 0xe2e8f0
                : 0xbae6fd;
      this.spawnPuffs(
        sim.playerX + bootSide,
        0.14,
        PLAYER_Z + 0.34,
        sim.overdriveTimer > 0 ? 3 : 2,
        dustColor,
        1.45,
        sim.overdriveTimer > 0 ? 0.82 : 0.68,
        9.8,
        1.45,
        0.38,
      );
      if (sim.overdriveTimer > 0) {
        this.spawnParticles(sim.playerX + bootSide, 0.28, PLAYER_Z + 0.36, 2, 0xfef08a, 5.5);
      }
    }

    const flamePulse = 0.84 + Math.sin(sim.time * 34) * 0.22 + (sim.overdriveTimer > 0 ? 0.42 : 0);
    for (let fi = 0; fi < this.captainRig.thrusterFlames.length; fi++) {
      this.captainRig.thrusterFlames[fi].scale.set(1, flamePulse, 1);
    }

    this.captainRig.overdriveWings.visible = sim.overdriveTimer > 0;
    if (sim.overdriveTimer > 0) {
      const wingScale = 0.96 + Math.sin(sim.time * 22) * 0.08;
      this.captainRig.overdriveWings.scale.set(wingScale, wingScale, 1);
    }

    // Smooth Traveling-Wave Vertex Cloth Simulation for the Embroidered Royal Cape!
    const cPos = this.captainRig.capeGeo.attributes.position as THREE.BufferAttribute;
    const base = this.captainRig.capeBasePos;
    const whipX = THREE.MathUtils.clamp(-sim.playerVx * 0.042, -0.45, 0.45);
    const speedLift = Math.min(0.18, Math.abs(sim.playerVx) * 0.015);
    for (let i = 0; i < cPos.count; i++) {
      const bx = base[i * 3 + 0];
      const by = base[i * 3 + 1];
      const bz = base[i * 3 + 2];
      const v = Math.min(1, Math.max(0, -by / 0.94));
      const v2 = v * v;
      const w1 = Math.sin(sim.time * 13.5 - v * 5.4 + bx * 2.6);
      const w2 = Math.cos(sim.time * 19.0 - v * 7.6);
      cPos.setXYZ(
        i,
        bx + whipX * v2 + w2 * 0.028 * v,
        by + w1 * 0.068 * v2 + speedLift * v2,
        bz + w1 * 0.11 * v2 + speedLift * 0.65 * v,
      );
    }
    cPos.needsUpdate = true;
    this.captainRig.capeGeo.computeVertexNormals();

    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      this.captainRig.muzzle.visible = true;
      this.captainRig.muzzle.rotation.z = sim.time * 48;
      const mScale = 0.85 + Math.random() * 0.35;
      this.captainRig.muzzle.scale.setScalar(mScale);
      this.captainRig.gunGroup.position.z = -0.32;
      this.captainRig.gunGroup.rotation.x = 0.1;
    } else {
      this.captainRig.muzzle.visible = false;
      this.captainRig.gunGroup.position.z = THREE.MathUtils.damp(this.captainRig.gunGroup.position.z, -0.46, 20, dt);
      this.captainRig.gunGroup.rotation.x = THREE.MathUtils.damp(this.captainRig.gunGroup.rotation.x, 0, 18, dt);
    }
    this.captainRig.shieldHalo.visible = sim.armor > 0;
    if (sim.armor > 0) {
      this.captainRig.shieldHalo.rotation.z = sim.time * 2.2;
    }

    // Update Squad Formation (Distance-Locked Forward Sprint + 4-Tier Visual Evolution!)
    const visibleSquad = Math.min(MAX_VISIBLE_SQUAD, sim.squadCount);
    for (let i = 0; i < MAX_VISIBLE_SQUAD; i++) {
      const sv = this.squadPool[i];
      if (i < visibleSquad) {
        sv.group.visible = true;
        const row = Math.floor(i / 4) + 1;
        const col = i % 4;
        const side = col % 2 === 0 ? -1 : 1;
        const pair = Math.floor(col / 2) + 1;
        const offX = side * (0.82 * pair + (row % 2) * 0.25);
        const offZ = row * 1.02 + pair * 0.22;
        const tx = THREE.MathUtils.clamp(sim.playerX + offX, -ROAD_HALF_WIDTH + 0.65, ROAD_HALF_WIDTH - 0.65);
        const sg = gait + i * 0.85;
        sv.group.position.set(tx, Math.abs(Math.cos(sg)) * 0.11, PLAYER_Z + offZ);
        sv.group.rotation.z = this.captainGroup.rotation.z * 0.85;
        sv.leftLeg.rotation.x = Math.sin(sg) * 0.68;
        sv.rightLeg.rotation.x = -Math.sin(sg) * 0.68;
        sv.upperBody.rotation.x = -0.13 + Math.abs(Math.sin(sg)) * 0.04;
        sv.upperBody.rotation.y = Math.sin(sg) * 0.1;
        sv.rank2Fins.visible = sim.squadRank >= 2;
        sv.rank3Barrel.visible = sim.squadRank >= 3;
        sv.rank4Halo.visible = sim.squadRank >= 4;
        if (sv.rank4Halo.visible && sv.rank4Halo.children[0]) {
          sv.rank4Halo.children[0].rotation.z = sim.time * 3.4 + i;
        }
      } else {
        sv.group.visible = false;
      }
    }

    // Sync Gates (curved along the winding road!)
    const liveGateIds = new Set<number>();
    for (const g of sim.gates) {
      liveGateIds.add(g.id);
      let vis = this.gateVisuals.get(g.id);
      if (!vis) {
        vis = this.createGateVisual(g);
        this.gateVisuals.set(g.id, vis);
      }
      const grs = sampleRoadTransform(g.z, sim.distance, sim.biome);
      vis.group.position.set(grs.offsetX + g.x, grs.offsetY, g.z);
      vis.group.rotation.y = grs.yaw;
      const pulse = g.hitFlash > 0 ? 1 + g.hitFlash * 0.65 : 1;
      vis.group.scale.set(pulse, pulse, 1);
      this.redrawGateCanvas(vis, g);
    }
    for (const [id, vis] of this.gateVisuals.entries()) {
      if (!liveGateIds.has(id)) {
        this.scene.remove(vis.group);
        vis.screenTex.dispose();
        vis.screenGeo.dispose();
        vis.screenMat.dispose();
        vis.pillarMat.dispose();
        this.gateVisuals.delete(id);
      }
    }

    // Sync Enemies + Squash-and-Stretch Hit Flinch + Energetic Charge Stride!
    const liveEnemyIds = new Set<number>();
    for (const e of sim.enemies) {
      liveEnemyIds.add(e.id);
      let mesh = this.enemyVisuals.get(e.id);
      if (!mesh) {
        mesh = this.createEnemyVisual(e);
        this.enemyVisuals.set(e.id, mesh);
      }
      const ers = sampleRoadTransform(e.z, sim.distance, sim.biome);
      if (e.dead) {
        const frac = Math.max(0, e.koTimer / 0.34);
        const elapsed = 1 - frac;
        const koHop = Math.sin(elapsed * Math.PI) * 1.45;
        mesh.position.set(ers.offsetX + e.x, ers.offsetY + koHop, e.z - elapsed * 0.85);
        mesh.rotation.y = ers.yaw + elapsed * 5.4;
        mesh.rotation.x = -elapsed * 1.65;
        mesh.scale.setScalar(Math.max(0.08, frac * 1.15));
      } else if (e.hitFlash > 0) {
        // Juicy Clash Royale cartoon squash-and-stretch knock flinch!
        mesh.position.set(ers.offsetX + e.x, ers.offsetY, e.z);
        mesh.rotation.y = ers.yaw;
        mesh.rotation.x = -0.22;
        mesh.scale.set(1.22, 0.82, 1.22);
      } else {
        mesh.position.set(ers.offsetX + e.x, ers.offsetY, e.z);
        mesh.rotation.y = ers.yaw;
        mesh.rotation.x = 0;
        mesh.scale.set(1, 1, 1);
      }

      const body = mesh.getObjectByName('body');
      if (body) {
        const hitFlashMesh = body.getObjectByName('hitFlash');
        if (hitFlashMesh) {
          hitFlashMesh.visible = !e.dead && e.hitFlash > 0;
        }
        const spin = body.getObjectByName('spin');
        if (spin) spin.rotation.y = sim.time * 4.2;
        const spin2 = body.getObjectByName('spin2');
        if (spin2) spin2.rotation.z = -sim.time * 5.1;
        const armorHalo = body.getObjectByName('armorHalo');
        if (armorHalo) armorHalo.rotation.z = sim.time * 2.6;
        const cannonPivot = body.getObjectByName('cannonPivot');
        if (cannonPivot) {
          cannonPivot.rotation.x = e.telegraphTimer > 0 ? 0.42 + Math.sin(sim.time * 32) * 0.08 : 0.62;
        }
        const eLeft = body.getObjectByName('leftLeg');
        const eRight = body.getObjectByName('rightLeg');
        if (eLeft && eRight) {
          const eg = sim.time * (e.archetype === 'shield' ? 8.2 : 12.6) + e.id * 1.7;
          eLeft.rotation.x = Math.sin(eg) * (e.archetype === 'shield' ? 0.42 : 0.68);
          eRight.rotation.x = -Math.sin(eg) * (e.archetype === 'shield' ? 0.42 : 0.68);
          body.position.y = Math.abs(Math.cos(eg)) * (e.archetype === 'shield' ? 0.07 : 0.13);
          body.rotation.x = e.archetype === 'shield' ? 0.05 : 0.13;
          body.rotation.z = Math.sin(eg) * 0.07;

          const eArmL = body.getObjectByName('leftArm');
          const eArmR = body.getObjectByName('rightArm');
          if (eArmL) eArmL.rotation.x = -Math.sin(eg) * 0.58;
          if (eArmR) eArmR.rotation.x = Math.sin(eg) * 0.68 - 0.18;
        }
        const telegraph = body.getObjectByName('telegraph');
        if (telegraph) {
          telegraph.visible = e.telegraphTimer > 0;
        }
      }

      const hpBar = mesh.getObjectByName('hpBar');
      if (hpBar) {
        const damaged = !e.dead && e.hp > 0 && e.hp < e.maxHp;
        hpBar.visible = damaged;
        if (damaged) {
          const fill = hpBar.getObjectByName('hpFill');
          if (fill) {
            const pct = Math.max(0.02, e.hp / e.maxHp);
            fill.scale.x = pct;
            fill.position.x = -(1 - pct) * 0.56;
          }
        }
      }
    }
    for (const [id, mesh] of this.enemyVisuals.entries()) {
      if (!liveEnemyIds.has(id)) {
        this.scene.remove(mesh);
        this.enemyVisuals.delete(id);
      }
    }

    // Sync Enemy Hazards (Artillery Mortar Target Rings + Plasma Orbs!)
    const liveHazardIds = new Set<number>();
    for (const h of sim.enemyHazards) {
      liveHazardIds.add(h.id);
      let hv = this.hazardVisuals.get(h.id);
      if (!hv) {
        hv = this.createHazardVisual(h);
        this.hazardVisuals.set(h.id, hv);
      }
      const hrs = sampleRoadTransform(h.z, sim.distance, sim.biome);
      hv.group.position.set(hrs.offsetX + h.x, hrs.offsetY, h.z);
      if (h.kind === 'mortar') {
        const prog = h.triggered ? 1 : 1 - Math.max(0, h.windup) / Math.max(0.01, h.maxWindup);
        if (hv.fillMesh && hv.fillMat && hv.ringMat && hv.shellMesh) {
          hv.fillMesh.scale.setScalar(Math.max(0.08, prog * h.radius));
          if (h.triggered) {
            hv.ringMat.color.setHex(0xfef08a);
            hv.fillMat.color.setHex(0xfef08a);
            hv.fillMat.opacity = 0.72;
            hv.shellMesh.visible = false;
          } else {
            hv.ringMat.color.setHex(h.style === 'boulder' ? 0xf59e0b : 0xef4444);
            hv.ringMat.opacity = 0.65 + Math.sin(sim.time * 26) * 0.25;
            hv.fillMat.opacity = 0.16 + prog * 0.36;
            hv.shellMesh.visible = true;
            // Arcing descending mortar shell or tumbling alpine cliff boulder!
            hv.shellMesh.position.y = Math.max(0.25, (1 - prog) * (1 - prog) * 16 + 0.25);
            if (h.style === 'boulder') {
              hv.shellMesh.rotation.x = sim.time * 8.5;
              hv.shellMesh.rotation.z = sim.time * 6.2;
            }
          }
        }
      } else if (hv.orbRing) {
        hv.orbRing.rotation.x = sim.time * 7;
        hv.orbRing.rotation.y = sim.time * 5.5;
      }
    }
    for (const [id, hv] of this.hazardVisuals.entries()) {
      if (!liveHazardIds.has(id)) {
        this.scene.remove(hv.group);
        hv.ringMat?.dispose();
        hv.fillMat?.dispose();
        this.hazardVisuals.delete(id);
      }
    }

    // Sync Multi-Phase Boss & Sweeping Beam Curtains
    if (sim.boss) {
      if (this.activeBossId !== sim.boss.id) {
        this.clearBossVisual();
        this.bossVisual = this.createBossVisual(sim.boss);
        this.activeBossId = sim.boss.id;
      }
      if (this.bossVisual) {
        const b = sim.boss;
        const bv = this.bossVisual;
        const brs = sampleRoadTransform(b.z, sim.distance, sim.biome);
        bv.group.position.set(
          brs.offsetX + b.x,
          brs.offsetY +
            (b.dead ? -((1 - b.koTimer) * 2.5) : Math.sin(sim.time * (b.phase2 ? 4.2 : 2.6)) * 0.16),
          b.z,
        );
        bv.group.rotation.y = brs.yaw;
        bv.group.rotation.x = b.dead ? -(1 - b.koTimer) * 1.1 : 0;

        // Physically slide chest armor shutters open when Core is Exposed!
        const targetShutterX = b.coreOpen ? 1.38 : 0.56;
        bv.shutterLeft.position.x = THREE.MathUtils.damp(bv.shutterLeft.position.x, -targetShutterX, 11, dt);
        bv.shutterRight.position.x = THREE.MathUtils.damp(bv.shutterRight.position.x, targetShutterX, 11, dt);

        bv.coreMesh.rotation.y = sim.time * (b.coreOpen ? 6.2 : 1.5);
        bv.coreMesh.scale.setScalar(b.coreOpen ? 1.28 + Math.sin(sim.time * 16) * 0.14 : 0.72);
        bv.coreRing.rotation.z = -sim.time * (b.coreOpen ? 3.8 : 0.9);
        const spinBoost = b.phase2 ? 2.1 : 1.0;
        if (bv.crownSpin) {
          bv.crownSpin.rotation.z = sim.time * 1.5 * spinBoost;
        }
        if (bv.crownSpin2) {
          bv.crownSpin2.rotation.z = -sim.time * 2.3 * spinBoost;
        }

        // Phase 2 Enrage Overload Visuals
        bv.enrageAura.visible = b.phase2 && !b.dead;
        if (bv.enrageAura.visible) {
          bv.enrageMat.opacity = 0.55 + Math.sin(sim.time * 18) * 0.25;
          bv.enrageAura.children[1].rotation.z = sim.time * 2.8;
        }

        bv.coreMat.emissiveIntensity = b.coreHitFlash > 0 ? 3.4 : b.coreOpen ? 2.3 : 0.35;
        if (b.hitFlash > 0) {
          bv.bodyMat.emissive.setHex(0xffffff);
          bv.bodyMat.emissiveIntensity = 0.58;
        } else if (b.enrageFlash > 0) {
          bv.bodyMat.emissive.setHex(0xfacc15);
          bv.bodyMat.emissiveIntensity = 0.85;
        } else if (b.phase2) {
          bv.bodyMat.emissive.setHex(0xdc2626);
          bv.bodyMat.emissiveIntensity = 0.22 + Math.sin(sim.time * 12) * 0.1;
        } else {
          bv.bodyMat.emissive.setHex(0x000000);
          bv.bodyMat.emissiveIntensity = 0;
        }

        bv.leftArm.rotation.x = Math.sin(sim.time * (b.phase2 ? 4.8 : 3.1)) * 0.22;
        bv.rightArm.rotation.x = -Math.sin(sim.time * (b.phase2 ? 4.8 : 3.1)) * 0.22;

        // Render Boss Telegraph Danger Lanes + Vertical Laser Curtains on Fire!
        const liveDzIds = new Set<number>();
        for (const dz of b.dangerZones) {
          liveDzIds.add(dz.id);
          let dg = bv.dangerMeshes.get(dz.id);
          if (!dg) {
            dg = new THREE.Group();
            const len = Math.abs(dz.zEnd - dz.zStart);
            const groundGeo = new THREE.PlaneGeometry(dz.width, len).rotateX(-Math.PI / 2);
            const groundMat = new THREE.MeshBasicMaterial({
              color: dz.kind === 'sweep' ? 0x38bdf8 : 0xef4444,
              transparent: true,
              opacity: 0.35,
              depthWrite: false,
            });
            const groundMesh = new THREE.Mesh(groundGeo, groundMat);
            groundMesh.name = 'ground';

            // Vertical luminous laser curtain shown when beam ignites!
            const beamGeo = new THREE.BoxGeometry(dz.width * 0.62, 2.8, len);
            const beamMat = new THREE.MeshBasicMaterial({
              color: dz.kind === 'sweep' ? 0x38bdf8 : 0xfef08a,
              transparent: true,
              opacity: 0.72,
              depthWrite: false,
            });
            const beamMesh = new THREE.Mesh(beamGeo, beamMat);
            beamMesh.position.y = 1.45;
            beamMesh.visible = false;
            beamMesh.name = 'beam';

            dg.add(groundMesh, beamMesh);
            this.scene.add(dg);
            bv.dangerMeshes.set(dz.id, dg);
          }
          const dzZ = (dz.zStart + dz.zEnd) * 0.5;
          const dzrs = sampleRoadTransform(dzZ, sim.distance, sim.biome);
          dg.position.set(dzrs.offsetX + dz.x, dzrs.offsetY + 0.055, dzZ);
          dg.rotation.y = dzrs.yaw;
          const groundMesh = dg.getObjectByName('ground') as THREE.Mesh;
          const beamMesh = dg.getObjectByName('beam') as THREE.Mesh;
          const gMat = groundMesh.material as THREE.MeshBasicMaterial;
          if (dz.triggered) {
            gMat.color.setHex(dz.kind === 'sweep' ? 0x38bdf8 : 0xfef08a);
            gMat.opacity = 0.88;
            beamMesh.visible = true;
          } else {
            const urgency = 1 - dz.windup / Math.max(0.01, dz.maxWindup);
            gMat.color.setHex(dz.kind === 'sweep' ? 0x0ea5e9 : 0xef4444);
            gMat.opacity = 0.22 + urgency * 0.52 + Math.sin(sim.time * 24) * 0.08;
            beamMesh.visible = false;
          }
        }
        for (const [id, dg] of bv.dangerMeshes.entries()) {
          if (!liveDzIds.has(id)) {
            this.disposeGroupChildren(dg);
            this.scene.remove(dg);
            bv.dangerMeshes.delete(id);
          }
        }
      }
    } else if (this.bossVisual) {
      this.clearBossVisual();
    }

    // Sync Pickups
    const livePkIds = new Set<number>();
    for (const pk of sim.pickups) {
      livePkIds.add(pk.id);
      let mesh = this.pickupVisuals.get(pk.id);
      if (!mesh) {
        mesh = this.createPickupVisual(pk);
        this.pickupVisuals.set(pk.id, mesh);
      }
      const pkrs = sampleRoadTransform(pk.z, sim.distance, sim.biome);
      mesh.position.set(pkrs.offsetX + pk.x, pkrs.offsetY + Math.sin(sim.time * 4.5 + pk.id) * 0.16, pk.z);
      mesh.rotation.y = sim.time * (pk.kind === 'boss_chest' ? 1.5 : 2.2);
      const s1 = mesh.getObjectByName('spin');
      if (s1) s1.rotation.z = sim.time * 3.8;
      const s2 = mesh.getObjectByName('spin2');
      if (s2) s2.rotation.x = -sim.time * 4.4;
    }
    for (const [id, mesh] of this.pickupVisuals.entries()) {
      if (!livePkIds.has(id)) {
        this.scene.remove(mesh);
        this.pickupVisuals.delete(id);
      }
    }

    // Sync Support Jet Flyover
    if (sim.supportJetTimer > 0) {
      this.jetGroup.visible = true;
      const t = 1 - sim.supportJetTimer / 1.8;
      this.jetGroup.position.set(Math.sin(t * Math.PI) * 1.8, 6.2, 16 - t * 88);
      this.jetGroup.rotation.z = Math.cos(t * Math.PI) * 0.25;
    } else {
      this.jetGroup.visible = false;
    }

    // Sync Breach & Counter-Barrage Deck Tint
    if (sim.counterWarnSide) {
      const pulse = 0.26 + Math.sin(sim.time * 18) * 0.12;
      this.breachMatLeft.color.setHex(sim.counterWarnSide === 'left' ? 0x22c55e : 0xef4444);
      this.breachMatRight.color.setHex(sim.counterWarnSide === 'right' ? 0x22c55e : 0xef4444);
      this.breachMatLeft.opacity = pulse;
      this.breachMatRight.opacity = pulse;
    } else if (sim.breachSide) {
      const pulse = 0.22 + Math.sin(sim.time * 14) * 0.1;
      this.breachMatLeft.color.setHex(0xef4444);
      this.breachMatRight.color.setHex(0xef4444);
      this.breachMatLeft.opacity = sim.breachSide === 'left' ? pulse : 0;
      this.breachMatRight.opacity = sim.breachSide === 'right' ? pulse : 0;
    } else {
      this.breachMatLeft.opacity = 0;
      this.breachMatRight.opacity = 0;
    }

    // Sync Instanced Projectiles (Zero GC)
    const pCount = Math.min(MAX_PROJECTILES, sim.projectiles.length);
    this.projInstanced.count = pCount;
    for (let i = 0; i < pCount; i++) {
      const p = sim.projectiles[i];
      const prs = sampleRoadTransform(p.z, sim.distance, sim.biome);
      _pos.set(prs.offsetX + p.x, prs.offsetY + p.y, p.z);
      _euler.set(0, Math.atan2(p.vx, p.vz) + prs.yaw, 0);
      _quat.setFromEuler(_euler);
      const isIon = p.weaponId === 'ion_beam';
      const isHoming = p.weaponId === 'homing_pod';
      _scale.set(
        isIon ? 1.95 : isHoming ? 1.65 : 1.44,
        isIon ? 1.85 : isHoming ? 1.65 : 1.44,
        isIon ? 3.45 : isHoming ? 2.25 : 1.94,
      );
      _mat4.compose(_pos, _quat, _scale);
      this.projInstanced.setMatrixAt(i, _mat4);
      _color.setHex(WEAPONS[p.weaponId].hex);
      this.projInstanced.setColorAt(i, _color);
    }
    this.projInstanced.instanceMatrix.needsUpdate = true;
    if (this.projInstanced.instanceColor) this.projInstanced.instanceColor.needsUpdate = true;

    // Update Pooled 3D Sparks/Debris Particles
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleInstanced.setMatrixAt(i, _mat4);
      } else {
        p.vy -= 22 * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.05, p.y + p.vy * dt);
        p.z += p.vz * dt;
        const frac = p.life / p.maxLife;
        _pos.set(p.x, p.y, p.z);
        _euler.set(p.life * 9, p.life * 7, 0);
        _quat.setFromEuler(_euler);
        _scale.setScalar(p.size * frac);
        _mat4.compose(_pos, _quat, _scale);
        this.particleInstanced.setMatrixAt(i, _mat4);
        this.particleInstanced.setColorAt(i, p.color);
      }
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    if (this.particleInstanced.instanceColor) this.particleInstanced.instanceColor.needsUpdate = true;

    // Update Stylized Cartoon Smoke & Footstep Dust Puffs (Plump Pop-In & Smooth Drift!)
    for (let i = 0; i < MAX_PUFFS; i++) {
      const p = this.puffs[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.puffInstanced.setMatrixAt(i, _mat4);
      } else {
        const t = 1 - p.life / p.maxLife; // 0 -> 1
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vx *= 1 - Math.min(0.9, dt * 2.5);
        p.vy *= 1 - Math.min(0.9, dt * 1.8);
        // Cartoon pop curve: expands fast to full plump volume, then shrinks cleanly to zero
        const sc = p.size * (t < 0.25 ? 0.45 + (t / 0.25) * 0.85 : 1.3 * (1 - (t - 0.25) / 0.75));
        _pos.set(p.x, p.y, p.z);
        _euler.set(t * 2.4 + i, t * 1.8, i * 0.5);
        _quat.setFromEuler(_euler);
        _scale.setScalar(Math.max(0.01, sc));
        _mat4.compose(_pos, _quat, _scale);
        this.puffInstanced.setMatrixAt(i, _mat4);
        this.puffInstanced.setColorAt(i, p.color);
      }
    }
    this.puffInstanced.instanceMatrix.needsUpdate = true;
    if (this.puffInstanced.instanceColor) this.puffInstanced.instanceColor.needsUpdate = true;

    // Update Pooled Shockwaves
    for (const sw of this.shockwaves) {
      if (!sw.active) continue;
      sw.life -= dt;
      if (sw.life <= 0) {
        sw.active = false;
        sw.mesh.visible = false;
      } else {
        const t = 1 - sw.life / sw.maxLife;
        sw.mesh.scale.setScalar(0.35 + t * sw.maxScale);
        (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      }
    }

    // Dynamic Curved-Road Camera Follow, Scenic Turn Look-Ahead, Banking & Trauma-Squared Shake
    const isPortrait = this.camera.aspect < 0.72;
    const isNarrow = this.camera.aspect < 1.0;
    const aheadRoad = sampleRoadTransform(-18.5, sim.distance, sim.biome);
    const curveProfile = ROAD_CURVE_PROFILES[sim.biome] ?? ROAD_CURVE_PROFILES.meadow;
    const camTargetX = sim.playerX * (isPortrait ? 0.55 : 0.34) + aheadRoad.offsetX * 0.14;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, camTargetX, 7.2, dt);
    const shake = this.screenShakeEnabled ? sim.cameraTrauma * sim.cameraTrauma : 0;
    const sx = (Math.random() - 0.5) * shake * 0.75;
    const sy = (Math.random() - 0.5) * shake * 0.55;
    this.camera.position.y = (isPortrait ? 8.95 : 7.68) + sy;
    this.camera.position.z = isPortrait ? 14.0 : 12.6;
    this.camera.lookAt(
      this.camera.position.x * 0.52 + aheadRoad.offsetX * 0.36 + sx,
      1.35 + aheadRoad.offsetY * 0.38 + sy * 0.5,
      -17.5,
    );
    const turnBank = -aheadRoad.turnSignal * curveProfile.bankMax;
    this.camera.rotation.z +=
      -THREE.MathUtils.clamp(sim.playerVx * 0.004, -0.04, 0.04) + turnBank;

    const baseFov = isPortrait ? 68 : isNarrow ? 58 : 46;
    const desiredFov = baseFov + (sim.overdriveTimer > 0 ? 4.4 : 0);
    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, desiredFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    if (this.onCameraParallax) {
      this.onCameraParallax((this.camera.position.x + aheadRoad.offsetX * 0.35) / 5.2);
    }

    // Project & animate pooled 3D world-space floating combat popups (zero GC, zero React overhead!)
    this.camera.updateMatrixWorld();
    for (let i = 0; i < MAX_FLOAT_POPS; i++) {
      const slot = this.floatPops[i];
      if (!slot.active) continue;
      slot.life -= dt;
      if (slot.life <= 0) {
        slot.active = false;
        slot.el.style.opacity = '0';
        slot.el.style.transform = 'translate3d(-9999px, -9999px, 0)';
        continue;
      }
      slot.wy += dt * 1.95;
      _projVec.set(slot.wx, slot.wy, slot.wz).project(this.camera);
      if (_projVec.z < -1 || _projVec.z > 1) {
        slot.el.style.opacity = '0';
        continue;
      }
      const px = (_projVec.x * 0.5 + 0.5) * this.viewW;
      const py = (-_projVec.y * 0.5 + 0.5) * this.viewH;
      const t = 1 - slot.life / slot.maxLife;
      const popScale =
        slot.scaleBase * (t < 0.18 ? 0.55 + (t / 0.18) * 0.68 : 1.23 - ((t - 0.18) / 0.82) * 0.28);
      const alpha = t > 0.65 ? Math.max(0, (1 - t) / 0.35) : 1;
      slot.el.style.opacity = alpha.toFixed(2);
      slot.el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%) scale(${popScale.toFixed(2)})`;
    }
  }

  private disposeGroupChildren(group: THREE.Group): void {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m?.dispose();
      }
    });
  }

  private clearBossVisual(): void {
    if (!this.bossVisual) return;
    this.scene.remove(this.bossVisual.group);
    this.sculptor.disposeBossRig(this.bossVisual);
    for (const dg of this.bossVisual.dangerMeshes.values()) {
      this.disposeGroupChildren(dg);
      this.scene.remove(dg);
    }
    this.bossVisual.dangerMeshes.clear();
    this.bossVisual = null;
    this.activeBossId = -1;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000));
    this.lastNow = now;

    const sim = this.onStep(rawDt);
    if (sim) {
      this.syncScene(sim, rawDt);
    }
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.clearBossVisual();
    for (const vis of this.gateVisuals.values()) {
      vis.screenTex.dispose();
      vis.screenGeo.dispose();
      vis.screenMat.dispose();
      vis.pillarMat.dispose();
    }
    this.gateVisuals.clear();

    for (const hv of this.hazardVisuals.values()) {
      hv.ringMat?.dispose();
      hv.fillMat?.dispose();
    }
    this.hazardVisuals.clear();

    this.sculptor.dispose();
    this.scenerySculptor.dispose();
    const disposedTex = new Set<THREE.Texture>();
    for (const pack of Object.values(this.biomeTextures)) {
      for (const t of [pack.road, pack.curb, pack.terrain]) {
        if (!disposedTex.has(t)) {
          disposedTex.add(t);
          t.dispose();
        }
      }
    }
    this.shadowTex.dispose();
    this.meBadgeTex.dispose();
    this.roadMat.dispose();
    this.curbMat.dispose();
    this.terrainMat.dispose();
    this.railAccentMat.dispose();
    this.breachMatLeft.dispose();
    this.breachMatRight.dispose();
    for (const g of this.sharedGeos) g.dispose();
    for (const m of this.sharedMats) m.dispose();
    for (const sw of this.shockwaves) (sw.mesh.material as THREE.Material).dispose();

    this.renderer.dispose();
    if (this.popLayer.parentNode === this.container) {
      this.container.removeChild(this.popLayer);
    }
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
