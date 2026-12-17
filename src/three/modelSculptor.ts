import * as THREE from 'three';
import { BossEntity, EnemyArchetype, EnemyEntity, PickupEntity, WeaponId } from '../game/types';

export interface CaptainRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  scarfSegs: THREE.Mesh[];
  thrusterFlames: THREE.Mesh[];
  overdriveWings: THREE.Group;
  muzzle: THREE.Group;
  muzzleOuterMat: THREE.MeshBasicMaterial;
  shieldHalo: THREE.Mesh;
  gunGroup: THREE.Group;
  weaponMeshes: Record<WeaponId, THREE.Group>;
  gatlingBarrels: THREE.Group;
}

export interface SquadRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  goldTrim: THREE.Mesh;
  rank2Fins: THREE.Group;
  rank3Barrel: THREE.Group;
  rank4Halo: THREE.Group;
}

export interface BossRig {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coreRing: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  shutterLeft: THREE.Mesh;
  shutterRight: THREE.Mesh;
  enrageAura: THREE.Group;
  enrageMat: THREE.MeshBasicMaterial;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  crownSpin: THREE.Object3D | null;
  crownSpin2: THREE.Object3D | null;
  bodyMat: THREE.MeshPhysicalMaterial;
  trimMat: THREE.MeshPhysicalMaterial;
  dangerMeshes: Map<number, THREE.Group>;
}

function makeRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.85, hh * 0.85);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

function makeHexShape(rx: number, ry: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, ry);
  s.lineTo(rx, ry * 0.48);
  s.lineTo(rx * 0.88, -ry * 0.52);
  s.lineTo(0, -ry);
  s.lineTo(-rx * 0.88, -ry * 0.52);
  s.lineTo(-rx, ry * 0.48);
  s.closePath();
  return s;
}

function makeVTaperTorsoShape(topW: number, botW: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  const hh = h / 2;
  s.moveTo(-botW * 0.5, -hh);
  s.lineTo(botW * 0.5, -hh);
  s.lineTo(topW * 0.5, hh * 0.52);
  s.lineTo(topW * 0.34, hh);
  s.lineTo(-topW * 0.34, hh);
  s.lineTo(-topW * 0.5, hh * 0.52);
  s.closePath();
  return s;
}

function makeExtruded(
  shape: THREE.Shape,
  depth: number,
  bevelSize = 0.04,
  bevelThickness = 0.04,
  bevelSegments = 2,
): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments,
    steps: 1,
    bevelSize,
    bevelThickness,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}

function createBrushedMetalBump(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    const shade = 116 + ((y * 17) % 28);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 128, 1);
  }
  ctx.strokeStyle = '#5a5a5a';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 120, 120);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createCarbonWeaveBump(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#686868';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const alt = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = alt ? '#969696' : '#525252';
      ctx.fillRect(x + 1, y + 1, 6, 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/**
 * Shared procedural 3D sculpting factory & resource registry.
 * Builds high-contrast collectible sci-fi mecha models with beveled ExtrudeGeometry,
 * LatheGeometry, CapsuleGeometry, live weapon morphing, 4-tier squad evolution,
 * 7 enemy archetypes, and 4 multi-phase colossal Bosses — zero per-frame GC.
 */
export class SculptAssetRegistry {
  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];

  private brushedBump: THREE.CanvasTexture;
  private carbonBump: THREE.CanvasTexture;

  // Shared Royal-Tech Hero Armor Materials
  public readonly royalBlue: THREE.MeshPhysicalMaterial;
  public readonly cobaltArmor: THREE.MeshPhysicalMaterial;
  public readonly titaniumWhite: THREE.MeshPhysicalMaterial;
  public readonly royalGold: THREE.MeshPhysicalMaterial;
  public readonly gunmetalMatte: THREE.MeshStandardMaterial;
  public readonly obsidianDark: THREE.MeshStandardMaterial;
  public readonly crimsonCape: THREE.MeshStandardMaterial;
  public readonly cyanVisor: THREE.MeshStandardMaterial;
  public readonly cyanGlow: THREE.MeshBasicMaterial;
  public readonly amberCore: THREE.MeshStandardMaterial;
  public readonly flameCyan: THREE.MeshBasicMaterial;
  public readonly flameGold: THREE.MeshBasicMaterial;
  public readonly plasmaOrange: THREE.MeshStandardMaterial;
  public readonly plasmaViolet: THREE.MeshStandardMaterial;
  public readonly shadowMat: THREE.MeshBasicMaterial;

  // Shared Enemy Materials
  public readonly enemyCrimson: THREE.MeshPhysicalMaterial;
  public readonly enemyEliteGold: THREE.MeshPhysicalMaterial;
  public readonly enemyArmorSlate: THREE.MeshPhysicalMaterial;
  public readonly enemyShieldDark: THREE.MeshPhysicalMaterial;
  public readonly enemyShieldHolo: THREE.MeshBasicMaterial;
  public readonly enemyAmberEye: THREE.MeshStandardMaterial;
  public readonly enemyEmerald: THREE.MeshPhysicalMaterial;
  public readonly enemyEmeraldGlow: THREE.MeshStandardMaterial;
  public readonly enemyAmethyst: THREE.MeshPhysicalMaterial;
  public readonly enemyMagentaGlow: THREE.MeshStandardMaterial;
  public readonly enemyArtilleryObsidian: THREE.MeshPhysicalMaterial;
  public readonly enemyBarrelOrange: THREE.MeshPhysicalMaterial;
  public readonly warnLaneMat: THREE.MeshBasicMaterial;
  public readonly healBeamMat: THREE.MeshBasicMaterial;
  public readonly armorPlatingHaloMat: THREE.MeshBasicMaterial;

  // Shared 3D Floating HP Bar Resources
  private hpBarBgGeo: THREE.BufferGeometry;
  private hpBarFillGeo: THREE.BufferGeometry;
  private hpBarBgMat: THREE.MeshBasicMaterial;
  private hpBarFillMat: THREE.MeshBasicMaterial;
  private hpBarEliteFillMat: THREE.MeshBasicMaterial;

  // Shared Squad Geometries
  private sqShadowGeo: THREE.BufferGeometry;
  private sqLegGeo: THREE.BufferGeometry;
  private sqBootGeo: THREE.BufferGeometry;
  private sqTorsoGeo: THREE.BufferGeometry;
  private sqChestBadgeGeo: THREE.BufferGeometry;
  private sqHeadGeo: THREE.BufferGeometry;
  private sqCrestGeo: THREE.BufferGeometry;
  private sqVisorGeo: THREE.BufferGeometry;
  private sqEyeGeo: THREE.BufferGeometry;
  private sqGunGeo: THREE.BufferGeometry;
  private sqGunMuzzleGeo: THREE.BufferGeometry;
  private sqWingGeo: THREE.BufferGeometry;
  private sqCrownGeo: THREE.BufferGeometry;
  private sqHaloGeo: THREE.BufferGeometry;
  private sqBladeGeo: THREE.BufferGeometry;

  // Shared Enemy Geometries
  private enShadowGeo: THREE.BufferGeometry;
  private armorHaloGeo: THREE.BufferGeometry;
  private swCarapaceGeo: THREE.BufferGeometry;
  private swHeadGeo: THREE.BufferGeometry;
  private swHornGeo: THREE.BufferGeometry;
  private swLegGeo: THREE.BufferGeometry;
  private swShoulderGeo: THREE.BufferGeometry;
  private swClawGeo: THREE.BufferGeometry;
  private swBladeGeo: THREE.BufferGeometry;
  private shTorsoGeo: THREE.BufferGeometry;
  private shTowerShieldGeo: THREE.BufferGeometry;
  private shHoloShieldGeo: THREE.BufferGeometry;
  private shShieldCoreGeo: THREE.BufferGeometry;
  private shLegGeo: THREE.BufferGeometry;
  private repHullGeo: THREE.BufferGeometry;
  private repPodGeo: THREE.BufferGeometry;
  private repRingGeo: THREE.BufferGeometry;
  private repInnerRingGeo: THREE.BufferGeometry;
  private repBeamGeo: THREE.BufferGeometry;
  private relObeliskGeo: THREE.BufferGeometry;
  private relFinGeo: THREE.BufferGeometry;
  private relRingOuterGeo: THREE.BufferGeometry;
  private relRingInnerGeo: THREE.BufferGeometry;
  private chgHullGeo: THREE.BufferGeometry;
  private chgPlowGeo: THREE.BufferGeometry;
  private chgHornGeo: THREE.BufferGeometry;
  private chgTreadGeo: THREE.BufferGeometry;
  private chgNozzleGeo: THREE.BufferGeometry;
  private chgWarnGeo: THREE.BufferGeometry;
  private artHullGeo: THREE.BufferGeometry;
  private artDeckGeo: THREE.BufferGeometry;
  private artLegGeo: THREE.BufferGeometry;
  private artFootGeo: THREE.BufferGeometry;
  private artBarrelGeo: THREE.BufferGeometry;
  private artMuzzleGeo: THREE.BufferGeometry;
  private artRadarGeo: THREE.BufferGeometry;
  private barCanisterGeo: THREE.BufferGeometry;
  private barCoreGeo: THREE.BufferGeometry;
  private barCollarGeo: THREE.BufferGeometry;
  private barCageRibGeo: THREE.BufferGeometry;
  private barValveGeo: THREE.BufferGeometry;

  // Shared Pickup, Gate & Projectile Geometries
  private projBoltGeo: THREE.BufferGeometry;
  private chestBaseGeo: THREE.BufferGeometry;
  private chestLidGeo: THREE.BufferGeometry;
  private chestStrapGeo: THREE.BufferGeometry;
  private chestRimGeo: THREE.BufferGeometry;
  private chestLockGeo: THREE.BufferGeometry;
  private chestPillarGeo: THREE.BufferGeometry;
  private chestPillarMat: THREE.MeshBasicMaterial;
  private starCrystalGeo: THREE.BufferGeometry;
  private starRingGeo: THREE.BufferGeometry;
  private gateBaseGeo: THREE.BufferGeometry;
  private gateStanchionGeo: THREE.BufferGeometry;
  private gateCapGeo: THREE.BufferGeometry;
  private gateEmitterGeo: THREE.BufferGeometry;
  private gateCrownGeo: THREE.BufferGeometry;
  private gateTopBarCache = new Map<number, { bar: THREE.BufferGeometry; glow: THREE.BufferGeometry }>();

  constructor(shadowTex: THREE.Texture) {
    this.brushedBump = this.regTex(createBrushedMetalBump());
    this.carbonBump = this.regTex(createCarbonWeaveBump());

    this.royalBlue = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x1d56d8,
        roughness: 0.22,
        metalness: 0.44,
        clearcoat: 0.78,
        clearcoatRoughness: 0.14,
        bumpMap: this.brushedBump,
        bumpScale: 0.012,
      }),
    );
    this.cobaltArmor = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x2563eb,
        roughness: 0.24,
        metalness: 0.4,
        clearcoat: 0.72,
        clearcoatRoughness: 0.16,
        bumpMap: this.brushedBump,
        bumpScale: 0.01,
      }),
    );
    this.titaniumWhite = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        roughness: 0.24,
        metalness: 0.28,
        clearcoat: 0.65,
        clearcoatRoughness: 0.18,
      }),
    );
    this.royalGold = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xfbbf24,
        roughness: 0.18,
        metalness: 0.82,
        clearcoat: 0.75,
        clearcoatRoughness: 0.12,
        bumpMap: this.brushedBump,
        bumpScale: 0.008,
      }),
    );
    this.gunmetalMatte = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.58,
        metalness: 0.52,
        bumpMap: this.carbonBump,
        bumpScale: 0.02,
      }),
    );
    this.obsidianDark = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b1224,
        roughness: 0.65,
        metalness: 0.38,
        bumpMap: this.carbonBump,
        bumpScale: 0.018,
      }),
    );
    this.crimsonCape = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xe11d48,
        emissive: 0x881337,
        emissiveIntensity: 0.3,
        roughness: 0.72,
        metalness: 0.08,
      }),
    );
    this.cyanVisor = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.75,
        roughness: 0.1,
        metalness: 0.2,
      }),
    );
    this.cyanGlow = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.86,
      }),
    );
    this.amberCore = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.85,
        roughness: 0.14,
        metalness: 0.22,
      }),
    );
    this.plasmaOrange = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xfb923c,
        emissive: 0xea580c,
        emissiveIntensity: 1.65,
        roughness: 0.16,
        metalness: 0.24,
      }),
    );
    this.plasmaViolet = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xc084fc,
        emissive: 0xa855f7,
        emissiveIntensity: 1.7,
        roughness: 0.16,
        metalness: 0.22,
      }),
    );
    this.flameCyan = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.88,
      }),
    );
    this.flameGold = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.92,
      }),
    );
    this.shadowMat = this.regMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      }),
    );

    // Enemy shared PBR palette
    this.enemyCrimson = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xdc2626,
        roughness: 0.26,
        metalness: 0.48,
        clearcoat: 0.68,
        clearcoatRoughness: 0.16,
        bumpMap: this.brushedBump,
        bumpScale: 0.012,
      }),
    );
    this.enemyEliteGold = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xea580c,
        roughness: 0.22,
        metalness: 0.64,
        clearcoat: 0.76,
        clearcoatRoughness: 0.14,
        bumpMap: this.brushedBump,
        bumpScale: 0.012,
      }),
    );
    this.enemyArmorSlate = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x991b1b,
        roughness: 0.3,
        metalness: 0.58,
        clearcoat: 0.55,
        clearcoatRoughness: 0.2,
        bumpMap: this.carbonBump,
        bumpScale: 0.016,
      }),
    );
    this.enemyShieldDark = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x1e293b,
        roughness: 0.24,
        metalness: 0.82,
        clearcoat: 0.6,
        clearcoatRoughness: 0.16,
        bumpMap: this.brushedBump,
        bumpScale: 0.015,
      }),
    );
    this.enemyShieldHolo = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.enemyAmberEye = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf97316,
        emissiveIntensity: 1.85,
        roughness: 0.12,
        metalness: 0.1,
      }),
    );
    this.enemyEmerald = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x059669,
        roughness: 0.22,
        metalness: 0.45,
        clearcoat: 0.7,
        clearcoatRoughness: 0.15,
      }),
    );
    this.enemyEmeraldGlow = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0x6ee7b7,
        emissive: 0x10b981,
        emissiveIntensity: 1.6,
        roughness: 0.14,
        metalness: 0.2,
      }),
    );
    this.enemyAmethyst = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x6d28d9,
        roughness: 0.22,
        metalness: 0.58,
        clearcoat: 0.72,
        clearcoatRoughness: 0.14,
      }),
    );
    this.enemyMagentaGlow = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xf0abfc,
        emissive: 0xd946ef,
        emissiveIntensity: 1.75,
        roughness: 0.12,
        metalness: 0.18,
      }),
    );
    this.enemyArtilleryObsidian = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x312e81,
        roughness: 0.28,
        metalness: 0.68,
        clearcoat: 0.62,
        clearcoatRoughness: 0.16,
        bumpMap: this.carbonBump,
        bumpScale: 0.018,
      }),
    );
    this.enemyBarrelOrange = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xea580c,
        roughness: 0.32,
        metalness: 0.54,
        clearcoat: 0.5,
        clearcoatRoughness: 0.22,
      }),
    );
    this.warnLaneMat = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
      }),
    );
    this.healBeamMat = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.armorPlatingHaloMat = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      }),
    );

    // 3D Floating Enemy HP Bar shared assets
    this.hpBarBgGeo = this.regGeo(new THREE.PlaneGeometry(1.22, 0.18));
    this.hpBarFillGeo = this.regGeo(new THREE.PlaneGeometry(1.12, 0.11));
    this.hpBarBgMat = this.regMat(
      new THREE.MeshBasicMaterial({ color: 0x061026, side: THREE.DoubleSide }),
    );
    this.hpBarFillMat = this.regMat(
      new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide }),
    );
    this.hpBarEliteFillMat = this.regMat(
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }),
    );

    // --- Pre-build Shared Squad Geometries ---
    this.sqShadowGeo = this.regGeo(new THREE.CircleGeometry(0.64, 14).rotateX(-Math.PI / 2));
    this.sqLegGeo = this.regGeo(new THREE.CapsuleGeometry(0.095, 0.16, 4, 8));
    this.sqBootGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.22, 0.16, 0.06), 0.28, 0.025, 0.025, 1));
    const sqLathePts = [
      new THREE.Vector2(0.01, -0.26),
      new THREE.Vector2(0.24, -0.22),
      new THREE.Vector2(0.32, -0.02),
      new THREE.Vector2(0.28, 0.22),
      new THREE.Vector2(0.18, 0.28),
      new THREE.Vector2(0.01, 0.29),
    ];
    this.sqTorsoGeo = this.regGeo(new THREE.LatheGeometry(sqLathePts, 14));
    this.sqChestBadgeGeo = this.regGeo(makeExtruded(makeHexShape(0.16, 0.15), 0.08, 0.02, 0.02, 1));
    this.sqHeadGeo = this.regGeo(new THREE.SphereGeometry(0.33, 14, 12));
    const sqCrestShape = new THREE.Shape();
    sqCrestShape.moveTo(-0.24, 0);
    sqCrestShape.lineTo(0.22, 0);
    sqCrestShape.lineTo(0.3, 0.14);
    sqCrestShape.lineTo(-0.08, 0.18);
    sqCrestShape.closePath();
    this.sqCrestGeo = this.regGeo(makeExtruded(sqCrestShape, 0.08, 0.018, 0.018, 1).rotateY(Math.PI / 2));
    this.sqVisorGeo = this.regGeo(
      new THREE.CylinderGeometry(0.335, 0.335, 0.14, 12, 1, true, Math.PI * 0.72, Math.PI * 0.56),
    );
    this.sqEyeGeo = this.regGeo(new THREE.SphereGeometry(0.055, 8, 8));
    this.sqGunGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.14, 0.16, 0.04), 0.66, 0.02, 0.02, 1));
    this.sqGunMuzzleGeo = this.regGeo(new THREE.CylinderGeometry(0.06, 0.075, 0.14, 8).rotateX(Math.PI / 2));
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.06);
    wingShape.lineTo(0.48, 0.26);
    wingShape.lineTo(0.4, -0.06);
    wingShape.lineTo(0, -0.1);
    wingShape.closePath();
    this.sqWingGeo = this.regGeo(makeExtruded(wingShape, 0.05, 0.015, 0.015, 1));
    this.sqCrownGeo = this.regGeo(new THREE.CylinderGeometry(0.17, 0.11, 0.16, 6));
    this.sqHaloGeo = this.regGeo(new THREE.TorusGeometry(0.44, 0.038, 6, 18));
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, 0);
    bladeShape.lineTo(0.34, 0.38);
    bladeShape.lineTo(0.18, 0.42);
    bladeShape.lineTo(-0.04, 0.08);
    bladeShape.closePath();
    this.sqBladeGeo = this.regGeo(makeExtruded(bladeShape, 0.03, 0.01, 0.01, 1));

    // --- Pre-build Shared Enemy Geometries ---
    this.enShadowGeo = this.regGeo(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2));
    this.armorHaloGeo = this.regGeo(new THREE.TorusGeometry(0.95, 0.055, 6, 6).rotateX(Math.PI / 2));

    // 1. Swarmer (Crimson Assault Striker Mech)
    this.swCarapaceGeo = this.regGeo(makeExtruded(makeVTaperTorsoShape(0.8, 0.5, 0.66), 0.46, 0.06, 0.06, 2));
    this.swHeadGeo = this.regGeo(new THREE.SphereGeometry(0.32, 12, 10));
    this.swHornGeo = this.regGeo(new THREE.ConeGeometry(0.09, 0.38, 6));
    this.swLegGeo = this.regGeo(new THREE.CapsuleGeometry(0.1, 0.24, 4, 8));
    this.swShoulderGeo = this.regGeo(new THREE.OctahedronGeometry(0.24, 1));
    this.swClawGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.16, 0.16, 0.04), 0.62, 0.02, 0.02, 1));
    const swBladeShape = new THREE.Shape();
    swBladeShape.moveTo(0, -0.04);
    swBladeShape.lineTo(0.46, 0.02);
    swBladeShape.lineTo(0.06, 0.14);
    swBladeShape.closePath();
    this.swBladeGeo = this.regGeo(makeExtruded(swBladeShape, 0.04, 0.01, 0.01, 1).rotateY(-Math.PI / 2));

    // 2. Shield (Heavy Aegis Bulwark Golem)
    this.shTorsoGeo = this.regGeo(makeExtruded(makeVTaperTorsoShape(1.08, 0.74, 1.08), 0.66, 0.07, 0.07, 2));
    this.shTowerShieldGeo = this.regGeo(makeExtruded(makeHexShape(0.78, 0.94), 0.15, 0.045, 0.045, 2));
    this.shHoloShieldGeo = this.regGeo(makeExtruded(makeHexShape(0.94, 1.08), 0.04, 0.02, 0.02, 1));
    this.shShieldCoreGeo = this.regGeo(makeExtruded(makeHexShape(0.3, 0.36), 0.09, 0.025, 0.025, 1));
    this.shLegGeo = this.regGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.56, 10));

    // 3. Repair (Emerald Nanite Med-Drone)
    const repPts = [
      new THREE.Vector2(0.01, -0.36),
      new THREE.Vector2(0.24, -0.28),
      new THREE.Vector2(0.56, -0.04),
      new THREE.Vector2(0.5, 0.18),
      new THREE.Vector2(0.26, 0.36),
      new THREE.Vector2(0.01, 0.4),
    ];
    this.repHullGeo = this.regGeo(new THREE.LatheGeometry(repPts, 14));
    this.repPodGeo = this.regGeo(new THREE.OctahedronGeometry(0.15, 0));
    this.repRingGeo = this.regGeo(new THREE.TorusGeometry(0.84, 0.065, 8, 22));
    this.repInnerRingGeo = this.regGeo(new THREE.TorusGeometry(0.62, 0.045, 6, 16));
    this.repBeamGeo = this.regGeo(new THREE.ConeGeometry(0.78, 1.36, 14, 1, true));

    // 4. Relay (Amethyst Warp Spire)
    const relPts = [
      new THREE.Vector2(0.01, -0.94),
      new THREE.Vector2(0.48, -0.2),
      new THREE.Vector2(0.58, 0.2),
      new THREE.Vector2(0.3, 0.76),
      new THREE.Vector2(0.01, 1.15),
    ];
    this.relObeliskGeo = this.regGeo(new THREE.LatheGeometry(relPts, 6));
    const finShape = new THREE.Shape();
    finShape.moveTo(0, -0.46);
    finShape.lineTo(0.36, 0.06);
    finShape.lineTo(0.16, 0.58);
    finShape.lineTo(0, 0.36);
    finShape.closePath();
    this.relFinGeo = this.regGeo(makeExtruded(finShape, 0.065, 0.018, 0.018, 1));
    this.relRingOuterGeo = this.regGeo(new THREE.TorusGeometry(0.94, 0.065, 8, 20));
    this.relRingInnerGeo = this.regGeo(new THREE.TorusGeometry(0.68, 0.05, 8, 16));

    // 5. Charger (Crimson Ram-Bull Juggernaut)
    this.chgHullGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.88, 0.64, 0.16), 1.28, 0.06, 0.06, 2));
    const plowShape = new THREE.Shape();
    plowShape.moveTo(-0.78, -0.34);
    plowShape.lineTo(0.78, -0.34);
    plowShape.lineTo(0.6, 0.36);
    plowShape.lineTo(0, 0.52);
    plowShape.lineTo(-0.6, 0.36);
    plowShape.closePath();
    this.chgPlowGeo = this.regGeo(makeExtruded(plowShape, 0.26, 0.045, 0.045, 2));
    this.chgHornGeo = this.regGeo(new THREE.ConeGeometry(0.13, 0.94, 8).rotateX(Math.PI * 0.44));
    this.chgTreadGeo = this.regGeo(new THREE.CapsuleGeometry(0.19, 0.8, 4, 8).rotateX(Math.PI / 2));
    this.chgNozzleGeo = this.regGeo(new THREE.ConeGeometry(0.2, 0.58, 8).rotateX(-Math.PI / 2));
    this.chgWarnGeo = this.regGeo(new THREE.PlaneGeometry(1.5, 34).rotateX(-Math.PI / 2));

    // 6. Artillery (Obsidian Mortar Dreadnought — NEW 7th Archetype!)
    this.artHullGeo = this.regGeo(makeExtruded(makeHexShape(0.78, 0.72), 0.52, 0.06, 0.06, 2).rotateX(Math.PI / 2));
    this.artDeckGeo = this.regGeo(makeExtruded(makeRoundedRectShape(1.12, 0.42, 0.12), 1.06, 0.04, 0.04, 2));
    this.artLegGeo = this.regGeo(new THREE.CapsuleGeometry(0.11, 0.62, 4, 8));
    this.artFootGeo = this.regGeo(new THREE.CylinderGeometry(0.14, 0.22, 0.18, 6));
    this.artBarrelGeo = this.regGeo(new THREE.CylinderGeometry(0.24, 0.34, 1.32, 12));
    this.artMuzzleGeo = this.regGeo(new THREE.TorusGeometry(0.26, 0.065, 8, 16).rotateX(Math.PI / 2));
    this.artRadarGeo = this.regGeo(new THREE.ConeGeometry(0.32, 0.16, 10, 1, true));

    // 7. Barrel (Volatile Plasma Fuel Pod)
    const barPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.52, 0),
      new THREE.Vector2(0.58, 0.14),
      new THREE.Vector2(0.46, 0.24),
      new THREE.Vector2(0.46, 0.98),
      new THREE.Vector2(0.58, 1.08),
      new THREE.Vector2(0.52, 1.24),
      new THREE.Vector2(0.32, 1.32),
      new THREE.Vector2(0.01, 1.32),
    ];
    this.barCanisterGeo = this.regGeo(new THREE.LatheGeometry(barPts, 14));
    this.barCoreGeo = this.regGeo(new THREE.CylinderGeometry(0.485, 0.485, 0.68, 14));
    this.barCollarGeo = this.regGeo(new THREE.TorusGeometry(0.57, 0.065, 8, 16).rotateX(Math.PI / 2));
    this.barCageRibGeo = this.regGeo(new THREE.BoxGeometry(0.08, 0.86, 0.08));
    this.barValveGeo = this.regGeo(new THREE.TorusGeometry(0.22, 0.045, 6, 12).rotateX(Math.PI / 2));

    // Sleek Tapered Plasma Bolt Projectile
    const boltPts = [
      new THREE.Vector2(0.008, -0.78),
      new THREE.Vector2(0.095, -0.22),
      new THREE.Vector2(0.135, 0.22),
      new THREE.Vector2(0.085, 0.56),
      new THREE.Vector2(0.008, 0.76),
    ];
    this.projBoltGeo = this.regGeo(new THREE.LatheGeometry(boltPts, 8).rotateX(Math.PI / 2));

    // Pickups (Legendary Gold Boss Chest + Star Core)
    this.chestBaseGeo = this.regGeo(makeExtruded(makeRoundedRectShape(1.56, 0.76, 0.12), 1.08, 0.05, 0.05, 2));
    const lidShape = new THREE.Shape();
    lidShape.moveTo(-0.56, 0);
    lidShape.lineTo(0.56, 0);
    lidShape.quadraticCurveTo(0.54, 0.52, 0, 0.58);
    lidShape.quadraticCurveTo(-0.54, 0.52, -0.56, 0);
    lidShape.closePath();
    this.chestLidGeo = this.regGeo(makeExtruded(lidShape, 1.56, 0.05, 0.05, 2).rotateY(Math.PI / 2));
    this.chestStrapGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.22, 0.84, 0.04), 1.18, 0.025, 0.025, 1));
    this.chestRimGeo = this.regGeo(makeExtruded(makeRoundedRectShape(1.68, 0.16, 0.04), 1.2, 0.025, 0.025, 1));
    this.chestLockGeo = this.regGeo(makeExtruded(makeHexShape(0.22, 0.26), 0.12, 0.03, 0.03, 1));
    this.chestPillarGeo = this.regGeo(new THREE.CylinderGeometry(0.82, 1.15, 7.2, 14, 1, true));
    this.chestPillarMat = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.starCrystalGeo = this.regGeo(new THREE.OctahedronGeometry(0.56, 0));
    this.starRingGeo = this.regGeo(new THREE.TorusGeometry(0.84, 0.055, 8, 22));

    // Pre-cached Gate Portal Arch Geometries
    this.gateBaseGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.56, 0.36, 0.08), 0.64, 0.04, 0.04, 1));
    this.gateStanchionGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.32, 3.24, 0.06), 0.44, 0.04, 0.04, 1));
    this.gateCapGeo = this.regGeo(makeExtruded(makeHexShape(0.3, 0.25), 0.5, 0.04, 0.04, 1));
    this.gateEmitterGeo = this.regGeo(new THREE.CylinderGeometry(0.068, 0.068, 2.94, 8));
    this.gateCrownGeo = this.regGeo(makeExtruded(makeHexShape(0.45, 0.28), 0.38, 0.04, 0.04, 1));
  }

  private regGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private regMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  private regTex<T extends THREE.Texture>(t: T): T {
    this.textures.push(t);
    return t;
  }

  public getProjectileGeo(): THREE.BufferGeometry {
    return this.projBoltGeo;
  }

  // =========================================================================
  // 1. HERO CAPTAIN — Museum-Grade Royal-Tech Mecha + 5 Live-Morphing Weapons
  // =========================================================================
  public createCaptainModel(meBadgeTex: THREE.Texture): CaptainRig {
    const g = new THREE.Group();

    const shGeo = this.regGeo(new THREE.CircleGeometry(1.06, 22).rotateX(-Math.PI / 2));
    const shadow = new THREE.Mesh(shGeo, this.shadowMat);
    shadow.position.y = 0.02;
    g.add(shadow);

    const outerRingGeo = this.regGeo(new THREE.RingGeometry(0.8, 0.94, 30).rotateX(-Math.PI / 2));
    const innerRingGeo = this.regGeo(new THREE.RingGeometry(0.64, 0.7, 26).rotateX(-Math.PI / 2));
    const ringMat = this.regMat(
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.84, depthWrite: false }),
    );
    const outerRing = new THREE.Mesh(outerRingGeo, ringMat);
    outerRing.position.y = 0.035;
    const innerRing = new THREE.Mesh(innerRingGeo, this.cyanGlow);
    innerRing.position.y = 0.038;
    g.add(outerRing, innerRing);

    const thighGeo = this.regGeo(new THREE.CapsuleGeometry(0.135, 0.16, 4, 10));
    const kneeGeo = this.regGeo(makeExtruded(makeHexShape(0.15, 0.14), 0.1, 0.02, 0.02, 1));
    const greavePts = [
      new THREE.Vector2(0.155, 0),
      new THREE.Vector2(0.185, 0.14),
      new THREE.Vector2(0.145, 0.32),
      new THREE.Vector2(0.125, 0.36),
    ];
    const greaveGeo = this.regGeo(new THREE.LatheGeometry(greavePts, 10));
    const bootGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.31, 0.18, 0.07), 0.45, 0.03, 0.03, 2));
    const soleGeo = this.regGeo(new THREE.BoxGeometry(0.33, 0.07, 0.47));

    const buildLeg = (side: number): THREE.Group => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.25, 0.56, 0);

      const thigh = new THREE.Mesh(thighGeo, this.gunmetalMatte);
      thigh.position.set(0, -0.1, 0);

      const greave = new THREE.Mesh(greaveGeo, this.royalBlue);
      greave.position.set(0, -0.44, 0);
      greave.castShadow = true;

      const knee = new THREE.Mesh(kneeGeo, this.royalGold);
      knee.position.set(0, -0.18, -0.145);

      const boot = new THREE.Mesh(bootGeo, this.royalGold);
      boot.position.set(0, -0.46, -0.05);
      boot.castShadow = true;

      const sole = new THREE.Mesh(soleGeo, this.obsidianDark);
      sole.position.set(0, -0.53, -0.05);

      leg.add(thigh, greave, knee, boot, sole);
      return leg;
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);
    g.add(leftLeg, rightLeg);

    const torsoGeo = this.regGeo(makeExtruded(makeVTaperTorsoShape(0.9, 0.58, 0.7), 0.46, 0.06, 0.06, 2));
    const torso = new THREE.Mesh(torsoGeo, this.royalBlue);
    torso.position.set(0, 0.92, 0);
    torso.castShadow = true;

    const beltGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.7, 0.17, 0.05), 0.5, 0.03, 0.03, 1));
    const belt = new THREE.Mesh(beltGeo, this.gunmetalMatte);
    belt.position.set(0, 0.6, 0);
    const buckle = new THREE.Mesh(
      this.regGeo(makeExtruded(makeHexShape(0.15, 0.13), 0.1, 0.02, 0.02, 1)),
      this.royalGold,
    );
    buckle.position.set(0, 0.6, -0.25);

    const chestPlateGeo = this.regGeo(makeExtruded(makeVTaperTorsoShape(0.72, 0.44, 0.4), 0.16, 0.035, 0.035, 2));
    const chestFront = new THREE.Mesh(chestPlateGeo, this.royalGold);
    chestFront.position.set(0, 0.96, -0.25);
    const chestCore = new THREE.Mesh(
      this.regGeo(makeExtruded(makeHexShape(0.15, 0.16), 0.09, 0.02, 0.02, 1)),
      this.cyanVisor,
    );
    chestCore.position.set(0, 0.96, -0.33);

    // Sculpted Jetpack + Illuminated Spine Reactor + Overdrive Energy Wings
    const packGeo = this.regGeo(makeExtruded(makeVTaperTorsoShape(0.72, 0.5, 0.58), 0.28, 0.05, 0.05, 2));
    const pack = new THREE.Mesh(packGeo, this.gunmetalMatte);
    pack.position.set(0, 0.96, 0.35);

    const packShield = new THREE.Mesh(
      this.regGeo(makeExtruded(makeHexShape(0.26, 0.28), 0.09, 0.025, 0.025, 1)),
      this.royalGold,
    );
    packShield.position.set(0, 1.0, 0.5);

    const packCore = new THREE.Mesh(
      this.regGeo(new THREE.OctahedronGeometry(0.125, 0)),
      this.cyanVisor,
    );
    packCore.position.set(0, 1.0, 0.56);

    // Illuminated vertical spine conduits on jetpack
    const spineNodeGeo = this.regGeo(new THREE.BoxGeometry(0.08, 0.06, 0.06));
    for (let s = 0; s < 3; s++) {
      const node = new THREE.Mesh(spineNodeGeo, this.cyanVisor);
      node.position.set(0, 0.72 + s * 0.1, 0.49);
      g.add(node);
    }

    const packWingShape = new THREE.Shape();
    packWingShape.moveTo(0, 0.12);
    packWingShape.lineTo(0.4, 0.3);
    packWingShape.lineTo(0.32, -0.08);
    packWingShape.lineTo(0, -0.14);
    packWingShape.closePath();
    const packWingGeo = this.regGeo(makeExtruded(packWingShape, 0.055, 0.015, 0.015, 1));
    const packWingR = new THREE.Mesh(packWingGeo, this.royalGold);
    packWingR.position.set(0.36, 1.08, 0.36);
    packWingR.rotation.y = -0.3;
    const packWingL = new THREE.Mesh(packWingGeo, this.royalGold);
    packWingL.scale.x = -1;
    packWingL.position.set(-0.36, 1.08, 0.36);
    packWingL.rotation.y = 0.3;

    // Overdrive Golden-Cyan Energy Wings (flare dramatically during Overdrive!)
    const overdriveWings = new THREE.Group();
    overdriveWings.position.set(0, 1.12, 0.42);
    const odWingShape = new THREE.Shape();
    odWingShape.moveTo(0, 0.06);
    odWingShape.lineTo(1.25, 0.58);
    odWingShape.lineTo(0.95, 0.04);
    odWingShape.lineTo(1.12, -0.22);
    odWingShape.lineTo(0.18, -0.18);
    odWingShape.closePath();
    const odWingGeo = this.regGeo(makeExtruded(odWingShape, 0.03, 0.01, 0.01, 1));
    const odWingMat = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.72,
      }),
    );
    const odR = new THREE.Mesh(odWingGeo, odWingMat);
    odR.position.x = 0.25;
    odR.rotation.y = -0.32;
    const odL = new THREE.Mesh(odWingGeo, odWingMat);
    odL.scale.x = -1;
    odL.position.x = -0.25;
    odL.rotation.y = 0.32;
    overdriveWings.add(odL, odR);
    overdriveWings.visible = false;
    g.add(overdriveWings);

    // Dual Thruster Bells + Inner/Outer Plasma Plumes
    const bellPts = [
      new THREE.Vector2(0.08, 0.18),
      new THREE.Vector2(0.11, 0.08),
      new THREE.Vector2(0.155, -0.12),
      new THREE.Vector2(0.125, -0.14),
    ];
    const bellGeo = this.regGeo(new THREE.LatheGeometry(bellPts, 12));
    const glowRimGeo = this.regGeo(new THREE.TorusGeometry(0.135, 0.026, 6, 12).rotateX(Math.PI / 2));
    const flameGeo = this.regGeo(new THREE.ConeGeometry(0.115, 0.5, 10).rotateX(Math.PI));
    const innerFlameGeo = this.regGeo(new THREE.ConeGeometry(0.06, 0.32, 8).rotateX(Math.PI));
    const thrusterFlames: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const bell = new THREE.Mesh(bellGeo, this.obsidianDark);
      bell.position.set(side * 0.21, 0.72, 0.42);
      bell.rotation.x = 0.22;
      const glowRim = new THREE.Mesh(glowRimGeo, this.cyanVisor);
      glowRim.position.set(side * 0.21, 0.61, 0.45);
      glowRim.rotation.x = 0.22;
      const flame = new THREE.Mesh(flameGeo, this.flameCyan);
      flame.position.set(side * 0.21, 0.4, 0.49);
      flame.rotation.x = 0.22;
      const innerFlame = new THREE.Mesh(innerFlameGeo, this.flameGold);
      innerFlame.position.set(0, 0.06, 0);
      flame.add(innerFlame);
      thrusterFlames.push(flame);
      g.add(bell, glowRim, flame);
    }

    g.add(torso, belt, buckle, chestFront, chestCore, pack, packShield, packCore, packWingL, packWingR);

    // Articulated Pauldrons
    const pauldronDomeGeo = this.regGeo(new THREE.SphereGeometry(0.29, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.68));
    const pauldronRimGeo = this.regGeo(new THREE.TorusGeometry(0.27, 0.056, 8, 16).rotateX(Math.PI / 2));
    const trimStudGeo = this.regGeo(new THREE.BoxGeometry(0.12, 0.15, 0.38));
    const armGeo = this.regGeo(new THREE.CapsuleGeometry(0.115, 0.24, 4, 8));
    for (const side of [-1, 1]) {
      const pGroup = new THREE.Group();
      pGroup.position.set(side * 0.58, 1.12, 0);
      pGroup.rotation.z = -side * 0.34;
      const dome = new THREE.Mesh(pauldronDomeGeo, this.royalBlue);
      dome.scale.set(1.1, 1.02, 1.18);
      dome.castShadow = true;
      const rim = new THREE.Mesh(pauldronRimGeo, this.royalGold);
      rim.position.y = -0.04;
      const trimStud = new THREE.Mesh(trimStudGeo, this.royalGold);
      trimStud.position.set(0, 0.16, 0);
      const upperArm = new THREE.Mesh(armGeo, this.gunmetalMatte);
      upperArm.position.set(0, -0.22, -0.06);
      pGroup.add(dome, rim, trimStud, upperArm);
      g.add(pGroup);
    }

    // Heroic Royal Helmet
    const helmetGroup = new THREE.Group();
    helmetGroup.position.set(0, 1.63, 0);

    const helmDome = new THREE.Mesh(this.regGeo(new THREE.SphereGeometry(0.47, 20, 16)), this.royalBlue);
    helmDome.scale.set(1.02, 0.98, 1.07);
    helmDome.castShadow = true;

    const crestShape = new THREE.Shape();
    crestShape.moveTo(-0.38, -0.02);
    crestShape.lineTo(0.34, -0.02);
    crestShape.lineTo(0.48, 0.26);
    crestShape.lineTo(0.1, 0.32);
    crestShape.lineTo(-0.3, 0.18);
    crestShape.closePath();
    const crestGeo = this.regGeo(makeExtruded(crestShape, 0.14, 0.03, 0.03, 2).rotateY(Math.PI / 2));
    const crest = new THREE.Mesh(crestGeo, this.royalGold);
    crest.position.set(0, 0.39, 0.06);

    const chinGuard = new THREE.Mesh(
      this.regGeo(makeExtruded(makeRoundedRectShape(0.46, 0.22, 0.08), 0.24, 0.03, 0.03, 1)),
      this.royalGold,
    );
    chinGuard.position.set(0, -0.24, -0.34);

    const visorGeo = this.regGeo(
      new THREE.CylinderGeometry(0.486, 0.472, 0.22, 16, 1, true, Math.PI * 0.68, Math.PI * 0.64),
    );
    const visor = new THREE.Mesh(visorGeo, this.cyanVisor);
    visor.position.set(0, -0.02, 0);

    const earOuterGeo = this.regGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 12).rotateZ(Math.PI / 2));
    const earCoreGeo = this.regGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.16, 10).rotateZ(Math.PI / 2));
    const earCapGeo = this.regGeo(new THREE.CylinderGeometry(0.135, 0.135, 0.15, 10).rotateZ(Math.PI / 2));
    const antennaGeo = this.regGeo(new THREE.CylinderGeometry(0.018, 0.026, 0.38, 6));
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earOuterGeo, this.gunmetalMatte);
      ear.position.set(side * 0.46, -0.02, 0.02);
      const earRing = new THREE.Mesh(earCoreGeo, this.cyanVisor);
      earRing.position.set(side * 0.47, -0.02, 0.02);
      const earCap = new THREE.Mesh(earCapGeo, this.royalGold);
      earCap.position.set(side * 0.45, -0.02, 0.02);
      helmetGroup.add(ear, earCap, earRing);
    }
    const antenna = new THREE.Mesh(antennaGeo, this.royalGold);
    antenna.position.set(-0.47, 0.24, 0.08);
    antenna.rotation.x = 0.28;
    const antTip = new THREE.Mesh(this.sqEyeGeo, this.cyanVisor);
    antTip.position.set(-0.47, 0.42, 0.13);
    helmetGroup.add(helmDome, crest, chinGuard, visor, antenna, antTip);
    g.add(helmetGroup);

    // Sculpted Flowing Royal Mantle Cloak (smooth overlapping gold-trimmed plates)
    const collar = new THREE.Mesh(
      this.regGeo(new THREE.TorusGeometry(0.41, 0.1, 8, 18).rotateX(Math.PI / 2)),
      this.crimsonCape,
    );
    collar.position.set(0, 1.24, 0.04);
    g.add(collar);

    const scarfSegs: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const segW = 0.56 + i * 0.08;
      const segGeo = this.regGeo(makeExtruded(makeRoundedRectShape(segW, 0.048, 0.02), 0.28, 0.014, 0.014, 1));
      const seg = new THREE.Mesh(segGeo, this.crimsonCape);
      // Gold side hem trim on every cloak segment for crisp royal-tech silhouette
      const trimGeo = this.regGeo(new THREE.BoxGeometry(0.04, 0.056, 0.28));
      const trimL = new THREE.Mesh(trimGeo, this.royalGold);
      trimL.position.set(-segW * 0.49, 0, 0);
      const trimR = new THREE.Mesh(trimGeo, this.royalGold);
      trimR.position.set(segW * 0.49, 0, 0);
      seg.add(trimL, trimR);
      if (i === 3) {
        const botTrim = new THREE.Mesh(
          this.regGeo(new THREE.BoxGeometry(segW + 0.02, 0.055, 0.06)),
          this.royalGold,
        );
        botTrim.position.set(0, 0, 0.14);
        seg.add(botTrim);
      }
      seg.rotation.x = 0.72 - i * 0.12;
      seg.position.set(0, 1.06 - i * 0.17, 0.52 + i * 0.18);
      g.add(seg);
      scarfSegs.push(seg);
    }

    // =========================================================================
    // LIVE 3D WEAPON MORPHING SYSTEM (5 Distinct Sculpted Primary Weapons!)
    // =========================================================================
    const gunGroup = new THREE.Group();
    gunGroup.position.set(0.6, 0.9, -0.46);

    // 1) Blue Falcon — Sleek Royal-Tech Pulse Carbine
    const falconGroup = new THREE.Group();
    const receiver = new THREE.Mesh(
      this.regGeo(makeExtruded(makeRoundedRectShape(0.24, 0.28, 0.06), 1.08, 0.03, 0.03, 2)),
      this.royalBlue,
    );
    const topRail = new THREE.Mesh(
      this.regGeo(makeExtruded(makeRoundedRectShape(0.14, 0.09, 0.03), 0.96, 0.02, 0.02, 1)),
      this.royalGold,
    );
    topRail.position.set(0, 0.17, -0.04);
    const plasmaCoil = new THREE.Mesh(
      this.regGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.62, 10).rotateX(Math.PI / 2)),
      this.amberCore,
    );
    plasmaCoil.position.set(0, 0.02, -0.18);
    const ribGeo = this.regGeo(new THREE.BoxGeometry(0.3, 0.07, 0.06));
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(ribGeo, this.royalGold);
      rib.position.set(0, 0.02, -0.02 - r * 0.16);
      falconGroup.add(rib);
    }
    const mag = new THREE.Mesh(
      this.regGeo(makeExtruded(makeRoundedRectShape(0.14, 0.28, 0.03), 0.22, 0.02, 0.02, 1)),
      this.gunmetalMatte,
    );
    mag.position.set(0, -0.22, -0.08);
    mag.rotation.x = 0.22;
    const barrelShroud = new THREE.Mesh(
      this.regGeo(new THREE.CylinderGeometry(0.12, 0.14, 0.34, 10).rotateX(Math.PI / 2)),
      this.obsidianDark,
    );
    barrelShroud.position.set(0, 0.02, -0.68);
    const barrelRing = new THREE.Mesh(
      this.regGeo(new THREE.TorusGeometry(0.11, 0.024, 6, 12)),
      this.cyanVisor,
    );
    barrelRing.position.set(0, 0.02, -0.84);
    falconGroup.add(receiver, topRail, plasmaCoil, mag, barrelShroud, barrelRing);

    // 2) Nova Shotgun — Wide Triple-Bore Plasma Scattergun
    const shotgunGroup = new THREE.Group();
    const sgBody = new THREE.Mesh(
      this.regGeo(makeExtruded(makeRoundedRectShape(0.42, 0.32, 0.08), 0.96, 0.03, 0.03, 2)),
      this.gunmetalMatte,
    );
    const sgShield = new THREE.Mesh(
      this.regGeo(makeExtruded(makeRoundedRectShape(0.48, 0.14, 0.05), 0.72, 0.02, 0.02, 1)),
      this.royalGold,
    );
    sgShield.position.set(0, 0.18, -0.14);
    const sgBoreGeo = this.regGeo(new THREE.CylinderGeometry(0.085, 0.095, 0.56, 8).rotateX(Math.PI / 2));
    const sgMuzzleRingGeo = this.regGeo(new THREE.TorusGeometry(0.088, 0.022, 6, 10));
    for (const bx of [-0.14, 0, 0.14]) {
      const bore = new THREE.Mesh(sgBoreGeo, this.obsidianDark);
      bore.position.set(bx, 0.02, -0.64);
      const mr = new THREE.Mesh(sgMuzzleRingGeo, this.plasmaOrange);
      mr.position.set(bx, 0.02, -0.9);
      shotgunGroup.add(bore, mr);
    }
    const sgCellGeo = this.regGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.5, 8).rotateX(Math.PI / 2));
    for (const side of [-1, 1]) {
      const cell = new THREE.Mesh(sgCellGeo, this.plasmaOrange);
      cell.position.set(side * 0.24, -0.04, -0.1);
      shotgunGroup.add(cell);
    }
    shotgunGroup.add(sgBody, sgShield);
    shotgunGroup.visible = false;

    // 3) Ion Beam — Twin-Rail Magnetic Accelerator Lance
    const ionGroup = new THREE.Group();
    const ionCoreBody = new THREE.Mesh(
      this.regGeo(makeExtruded(makeRoundedRectShape(0.28, 0.3, 0.07), 0.86, 0.03, 0.03, 2)),
      this.titaniumWhite,
    );
    const railGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.07, 0.14, 0.02), 1.38, 0.015, 0.015, 1));
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(railGeo, this.royalGold);
      rail.position.set(side * 0.15, 0.03, -0.66);
      ionGroup.add(rail);
    }
    const ionChannel = new THREE.Mesh(
      this.regGeo(new THREE.CylinderGeometry(0.055, 0.055, 1.32, 8).rotateX(Math.PI / 2)),
      this.cyanVisor,
    );
    ionChannel.position.set(0, 0.03, -0.66);
    const ionRingGeo = this.regGeo(new THREE.TorusGeometry(0.18, 0.025, 6, 14));
    for (let ir = 0; ir < 3; ir++) {
      const ring = new THREE.Mesh(ionRingGeo, this.cyanVisor);
      ring.position.set(0, 0.03, -0.42 - ir * 0.34);
      ionGroup.add(ring);
    }
    ionGroup.add(ionCoreBody, ionChannel);
    ionGroup.visible = false;

    // 4) Vulcan Gatling — Spinning 6-Barrel Rotary Minigun!
    const gatlingGroup = new THREE.Group();
    const gatHousing = new THREE.Mesh(
      this.regGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.72, 12).rotateX(Math.PI / 2)),
      this.gunmetalMatte,
    );
    const gatDrum = new THREE.Mesh(
      this.regGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.44, 10)),
      this.royalGold,
    );
    gatDrum.position.set(0, -0.26, 0.04);
    const gatlingBarrels = new THREE.Group();
    gatlingBarrels.position.set(0, 0.02, -0.78);
    const singleBarrelGeo = this.regGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.96, 6).rotateX(Math.PI / 2));
    for (let b = 0; b < 6; b++) {
      const ang = (b * Math.PI * 2) / 6;
      const bar = new THREE.Mesh(singleBarrelGeo, this.obsidianDark);
      bar.position.set(Math.cos(ang) * 0.13, Math.sin(ang) * 0.13, 0);
      gatlingBarrels.add(bar);
    }
    const clampGeo = this.regGeo(new THREE.TorusGeometry(0.165, 0.028, 6, 14));
    const clampMid = new THREE.Mesh(clampGeo, this.royalGold);
    clampMid.position.z = -0.1;
    const clampFront = new THREE.Mesh(clampGeo, this.amberCore);
    clampFront.position.z = -0.42;
    gatlingBarrels.add(clampMid, clampFront);
    gatlingGroup.add(gatHousing, gatDrum, gatlingBarrels);
    gatlingGroup.visible = false;

    // 5) Homing Pod — Quad-Tube Tactical Missile Launcher
    const homingGroup = new THREE.Group();
    const podBox = new THREE.Mesh(
      this.regGeo(makeExtruded(makeRoundedRectShape(0.46, 0.44, 0.09), 0.98, 0.035, 0.035, 2)),
      this.royalBlue,
    );
    const podFrame = new THREE.Mesh(
      this.regGeo(makeExtruded(makeRoundedRectShape(0.5, 0.48, 0.09), 0.16, 0.025, 0.025, 1)),
      this.royalGold,
    );
    podFrame.position.z = -0.45;
    const warheadGeo = this.regGeo(new THREE.ConeGeometry(0.085, 0.24, 8).rotateX(-Math.PI / 2));
    for (const wx of [-0.12, 0.12]) {
      for (const wy of [-0.11, 0.11]) {
        const wh = new THREE.Mesh(warheadGeo, this.plasmaViolet);
        wh.position.set(wx, wy, -0.56);
        homingGroup.add(wh);
      }
    }
    const targeter = new THREE.Mesh(
      this.regGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.36, 10).rotateX(Math.PI / 2)),
      this.obsidianDark,
    );
    targeter.position.set(0.24, 0.24, -0.2);
    const lens = new THREE.Mesh(this.sqEyeGeo, this.cyanVisor);
    lens.position.set(0.24, 0.24, -0.39);
    homingGroup.add(podBox, podFrame, targeter, lens);
    homingGroup.visible = false;

    const weaponMeshes: Record<WeaponId, THREE.Group> = {
      blue_falcon: falconGroup,
      nova_shotgun: shotgunGroup,
      ion_beam: ionGroup,
      vulcan_gatling: gatlingGroup,
      homing_pod: homingGroup,
    };
    gunGroup.add(falconGroup, shotgunGroup, ionGroup, gatlingGroup, homingGroup);

    const muzzle = new THREE.Group();
    muzzle.position.set(0, 0.02, -1.12);
    const muzzleOuterMat = this.regMat(
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 }),
    );
    const flashOuter = new THREE.Mesh(
      this.regGeo(new THREE.ConeGeometry(0.28, 0.78, 6).rotateX(-Math.PI / 2)),
      muzzleOuterMat,
    );
    const flashInner = new THREE.Mesh(
      this.regGeo(new THREE.ConeGeometry(0.15, 0.5, 6).rotateX(-Math.PI / 2)),
      this.flameGold,
    );
    muzzle.add(flashOuter, flashInner);
    muzzle.visible = false;
    gunGroup.add(muzzle);
    g.add(gunGroup);

    const haloMat = this.regMat(
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 }),
    );
    const shieldHalo = new THREE.Mesh(
      this.regGeo(new THREE.TorusGeometry(1.04, 0.055, 8, 28).rotateX(Math.PI / 2)),
      haloMat,
    );
    shieldHalo.position.y = 0.94;
    shieldHalo.visible = false;
    g.add(shieldHalo);

    const meSpriteMat = this.regMat(new THREE.SpriteMaterial({ map: meBadgeTex, depthTest: false }));
    const meSprite = new THREE.Sprite(meSpriteMat);
    meSprite.scale.set(1.18, 0.72, 1);
    meSprite.position.set(0, 2.68, 0);
    g.add(meSprite);

    return {
      group: g,
      leftLeg,
      rightLeg,
      scarfSegs,
      thrusterFlames,
      overdriveWings,
      muzzle,
      muzzleOuterMat,
      shieldHalo,
      gunGroup,
      weaponMeshes,
      gatlingBarrels,
    };
  }

  // =========================================================================
  // 2. SQUAD TROOPER BOT — 4-Tier Progressive Royal Evolution (Shared Pool!)
  // =========================================================================
  public createSquadUnitModel(): SquadRig {
    const group = new THREE.Group();

    const shadow = new THREE.Mesh(this.sqShadowGeo, this.shadowMat);
    shadow.position.y = 0.018;
    group.add(shadow);

    const buildMiniLeg = (side: number): THREE.Group => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.16, 0.34, 0);
      const shin = new THREE.Mesh(this.sqLegGeo, this.cobaltArmor);
      shin.position.y = -0.1;
      const boot = new THREE.Mesh(this.sqBootGeo, this.royalGold);
      boot.position.set(0, -0.24, -0.04);
      leg.add(shin, boot);
      return leg;
    };
    const leftLeg = buildMiniLeg(-1);
    const rightLeg = buildMiniLeg(1);

    const torso = new THREE.Mesh(this.sqTorsoGeo, this.titaniumWhite);
    torso.position.set(0, 0.62, 0);
    const goldTrim = new THREE.Mesh(this.sqChestBadgeGeo, this.royalGold);
    goldTrim.position.set(0, 0.65, -0.26);

    const miniPack = new THREE.Mesh(this.sqChestBadgeGeo, this.cobaltArmor);
    miniPack.scale.set(1.25, 1.3, 1.8);
    miniPack.position.set(0, 0.66, 0.25);
    const miniCore = new THREE.Mesh(this.sqEyeGeo, this.cyanVisor);
    miniCore.position.set(0, 0.66, 0.34);

    const head = new THREE.Mesh(this.sqHeadGeo, this.cobaltArmor);
    head.position.set(0, 1.14, 0);
    const crest = new THREE.Mesh(this.sqCrestGeo, this.royalGold);
    crest.position.set(0, 1.44, 0.03);
    const visor = new THREE.Mesh(this.sqVisorGeo, this.cyanVisor);
    visor.position.set(0, 1.12, 0);
    const eyeL = new THREE.Mesh(this.sqEyeGeo, this.flameGold);
    eyeL.position.set(-0.1, 1.13, -0.3);
    const eyeR = new THREE.Mesh(this.sqEyeGeo, this.flameGold);
    eyeR.position.set(0.1, 1.13, -0.3);

    const gun = new THREE.Mesh(this.sqGunGeo, this.gunmetalMatte);
    gun.position.set(0.37, 0.64, -0.3);
    const gunTip = new THREE.Mesh(this.sqGunMuzzleGeo, this.cyanVisor);
    gunTip.position.set(0.37, 0.64, -0.66);

    // Rank 2: Swept Royal Jet-Wings
    const rank2Fins = new THREE.Group();
    rank2Fins.position.set(0, 0.84, 0.28);
    const wingR = new THREE.Mesh(this.sqWingGeo, this.royalGold);
    wingR.position.set(0.14, 0, 0);
    wingR.rotation.y = -0.25;
    const wingL = new THREE.Mesh(this.sqWingGeo, this.royalGold);
    wingL.scale.x = -1;
    wingL.position.set(-0.14, 0, 0);
    wingL.rotation.y = 0.25;
    rank2Fins.add(wingL, wingR);
    rank2Fins.visible = false;

    // Rank 3: Left Heavy Gold Cannon + Royal Crown
    const rank3Barrel = new THREE.Group();
    const leftCannon = new THREE.Mesh(this.sqGunGeo, this.royalGold);
    leftCannon.position.set(-0.37, 0.64, -0.3);
    const leftTip = new THREE.Mesh(this.sqGunMuzzleGeo, this.amberCore);
    leftTip.position.set(-0.37, 0.64, -0.66);
    const miniCrown = new THREE.Mesh(this.sqCrownGeo, this.royalGold);
    miniCrown.position.set(0, 1.58, 0);
    rank3Barrel.add(leftCannon, leftTip, miniCrown);
    rank3Barrel.visible = false;

    // Rank 4/5: Apex Floating Royal Halo + Twin Energy Shoulder Blades
    const rank4Halo = new THREE.Group();
    const haloRing = new THREE.Mesh(this.sqHaloGeo, this.cyanVisor);
    haloRing.position.set(0, 1.38, 0.28);
    const bladeR = new THREE.Mesh(this.sqBladeGeo, this.amberCore);
    bladeR.position.set(0.38, 0.92, 0.16);
    const bladeL = new THREE.Mesh(this.sqBladeGeo, this.amberCore);
    bladeL.scale.x = -1;
    bladeL.position.set(-0.38, 0.92, 0.16);
    rank4Halo.add(haloRing, bladeL, bladeR);
    rank4Halo.visible = false;

    group.add(
      leftLeg,
      rightLeg,
      torso,
      goldTrim,
      miniPack,
      miniCore,
      head,
      crest,
      visor,
      eyeL,
      eyeR,
      gun,
      gunTip,
      rank2Fins,
      rank3Barrel,
      rank4Halo,
    );

    return { group, leftLeg, rightLeg, goldTrim, rank2Fins, rank3Barrel, rank4Halo };
  }

  // =========================================================================
  // 3. ALL 7 ENEMY ARCHETYPES — Sculpted Silhouettes + Armor Halo + 3D HP Bar
  // =========================================================================
  public createEnemyModel(enemy: EnemyEntity): THREE.Group {
    const g = new THREE.Group();

    const sh = new THREE.Mesh(this.enShadowGeo, this.shadowMat);
    sh.scale.setScalar(enemy.radius * 1.24);
    sh.position.y = 0.02;
    g.add(sh);

    const scale = enemy.isElite ? 1.44 : enemy.archetype === 'swarmer' ? 1.15 : 1.06;
    const bodyGroup = new THREE.Group();
    bodyGroup.name = 'body';
    bodyGroup.scale.setScalar(scale);

    let hpBarY = 2.0;

    switch (enemy.archetype as EnemyArchetype) {
      case 'swarmer': {
        hpBarY = enemy.isElite ? 2.45 : 2.0;
        const primary = enemy.isElite ? this.enemyEliteGold : this.enemyCrimson;
        const trim = enemy.isElite ? this.royalGold : this.titaniumWhite;

        const carapace = new THREE.Mesh(this.swCarapaceGeo, primary);
        carapace.position.set(0, 0.82, 0);
        carapace.castShadow = true;

        // Bright beveled chest armor bib & glowing reactor core
        const chestFrame = new THREE.Mesh(this.sqChestBadgeGeo, this.royalGold);
        chestFrame.scale.set(1.45, 1.35, 0.9);
        chestFrame.position.set(0, 0.84, 0.24);
        const chestCore = new THREE.Mesh(this.sqChestBadgeGeo, this.enemyAmberEye);
        chestCore.scale.set(0.95, 0.95, 1.15);
        chestCore.position.set(0, 0.84, 0.27);

        // Armored Predator Helm with metallic brow crest & blazing visor
        const head = new THREE.Mesh(this.swHeadGeo, this.enemyArmorSlate);
        head.scale.set(1.06, 0.98, 1.06);
        head.position.set(0, 1.3, 0.05);
        const headCrest = new THREE.Mesh(this.sqCrestGeo, this.royalGold);
        headCrest.position.set(0, 1.56, 0.02);
        const visor = new THREE.Mesh(this.sqVisorGeo, this.enemyAmberEye);
        visor.scale.set(0.98, 1.0, 0.98);
        visor.rotation.y = Math.PI;
        visor.position.set(0, 1.3, 0.07);

        const hornL = new THREE.Mesh(this.swHornGeo, this.royalGold);
        hornL.position.set(-0.27, 1.56, 0.06);
        hornL.rotation.set(0.28, 0, 0.48);
        const hornR = new THREE.Mesh(this.swHornGeo, this.royalGold);
        hornR.position.set(0.27, 1.56, 0.06);
        hornR.rotation.set(0.28, 0, -0.48);

        // Swept angular shoulder pauldrons + glowing plasma blade
        const shL = new THREE.Mesh(this.swShoulderGeo, trim);
        shL.scale.set(1.15, 0.95, 1.15);
        shL.position.set(-0.52, 1.02, 0);
        const shR = new THREE.Mesh(this.swShoulderGeo, trim);
        shR.scale.set(1.15, 0.95, 1.15);
        shR.position.set(0.52, 1.02, 0);
        const claw = new THREE.Mesh(this.swClawGeo, this.enemyShieldDark);
        claw.position.set(-0.52, 0.72, 0.32);
        const clawTip = new THREE.Mesh(this.sqEyeGeo, this.enemyAmberEye);
        clawTip.scale.setScalar(1.3);
        clawTip.position.set(-0.52, 0.72, 0.66);
        const blade = new THREE.Mesh(this.swBladeGeo, this.enemyAmberEye);
        blade.scale.setScalar(1.32);
        blade.position.set(0.52, 0.74, 0.28);

        const leftLeg = new THREE.Mesh(this.swLegGeo, this.enemyArmorSlate);
        leftLeg.position.set(-0.23, 0.28, 0);
        leftLeg.name = 'leftLeg';
        const leftBoot = new THREE.Mesh(this.sqBootGeo, this.royalGold);
        leftBoot.position.set(0, -0.18, 0.04);
        leftLeg.add(leftBoot);

        const rightLeg = new THREE.Mesh(this.swLegGeo, this.enemyArmorSlate);
        rightLeg.position.set(0.23, 0.28, 0);
        rightLeg.name = 'rightLeg';
        const rightBoot = new THREE.Mesh(this.sqBootGeo, this.royalGold);
        rightBoot.position.set(0, -0.18, 0.04);
        rightLeg.add(rightBoot);

        bodyGroup.add(
          carapace,
          chestFrame,
          chestCore,
          head,
          headCrest,
          visor,
          hornL,
          hornR,
          shL,
          shR,
          claw,
          clawTip,
          blade,
          leftLeg,
          rightLeg,
        );
        break;
      }

      case 'shield': {
        hpBarY = 2.45;
        const torso = new THREE.Mesh(this.shTorsoGeo, this.enemyArmorSlate);
        torso.position.set(0, 0.94, -0.06);
        torso.castShadow = true;

        const head = new THREE.Mesh(this.swHeadGeo, this.obsidianDark);
        head.position.set(0, 1.54, 0.02);
        const visor = new THREE.Mesh(this.sqVisorGeo, this.enemyAmberEye);
        visor.rotation.y = Math.PI;
        visor.position.set(0, 1.54, 0.04);
        const crest = new THREE.Mesh(this.sqCrestGeo, this.royalGold);
        crest.position.set(0, 1.85, 0);

        const legL = new THREE.Mesh(this.shLegGeo, this.gunmetalMatte);
        legL.position.set(-0.28, 0.27, -0.05);
        const legR = new THREE.Mesh(this.shLegGeo, this.gunmetalMatte);
        legR.position.set(0.28, 0.27, -0.05);

        const pauldronL = new THREE.Mesh(this.swShoulderGeo, this.royalGold);
        pauldronL.scale.setScalar(1.38);
        pauldronL.position.set(-0.64, 1.24, -0.04);
        const pauldronR = new THREE.Mesh(this.swShoulderGeo, this.royalGold);
        pauldronR.scale.setScalar(1.38);
        pauldronR.position.set(0.64, 1.24, -0.04);

        const shieldPlate = new THREE.Mesh(this.shTowerShieldGeo, this.enemyShieldDark);
        shieldPlate.position.set(0, 0.96, 0.56);
        shieldPlate.castShadow = true;
        const shieldFrame = new THREE.Mesh(this.shTowerShieldGeo, this.royalGold);
        shieldFrame.scale.set(1.06, 1.05, 0.65);
        shieldFrame.position.set(0, 0.96, 0.51);
        const shieldHolo = new THREE.Mesh(this.shHoloShieldGeo, this.enemyShieldHolo);
        shieldHolo.position.set(0, 0.98, 0.68);
        const shieldCore = new THREE.Mesh(this.shShieldCoreGeo, this.enemyAmberEye);
        shieldCore.position.set(0, 0.98, 0.66);

        bodyGroup.add(
          torso,
          head,
          visor,
          crest,
          legL,
          legR,
          pauldronL,
          pauldronR,
          shieldFrame,
          shieldPlate,
          shieldHolo,
          shieldCore,
        );
        break;
      }

      case 'repair': {
        hpBarY = 2.35;
        const hull = new THREE.Mesh(this.repHullGeo, this.titaniumWhite);
        hull.position.y = 1.44;
        const coreBelt = new THREE.Mesh(this.repRingGeo, this.enemyEmerald);
        coreBelt.scale.setScalar(0.66);
        coreBelt.rotation.x = Math.PI / 2;
        coreBelt.position.y = 1.44;
        const eyeCore = new THREE.Mesh(this.swHeadGeo, this.enemyEmeraldGlow);
        eyeCore.scale.setScalar(0.76);
        eyeCore.position.set(0, 1.44, 0.25);

        const spinGroup = new THREE.Group();
        spinGroup.position.y = 1.44;
        spinGroup.name = 'spin';
        const ring = new THREE.Mesh(this.repRingGeo, this.enemyEmeraldGlow);
        ring.rotation.x = Math.PI / 2;
        spinGroup.add(ring);
        for (let i = 0; i < 3; i++) {
          const ang = (i * Math.PI * 2) / 3;
          const pod = new THREE.Mesh(this.repPodGeo, this.royalGold);
          pod.position.set(Math.cos(ang) * 0.88, 0, Math.sin(ang) * 0.88);
          spinGroup.add(pod);
        }

        const innerGyro = new THREE.Mesh(this.repInnerRingGeo, this.royalGold);
        innerGyro.position.y = 1.44;
        innerGyro.rotation.x = 0.6;
        innerGyro.name = 'spin2';

        const healBeam = new THREE.Mesh(this.repBeamGeo, this.healBeamMat);
        healBeam.position.y = 0.7;

        bodyGroup.add(hull, coreBelt, eyeCore, spinGroup, innerGyro, healBeam);
        break;
      }

      case 'relay': {
        hpBarY = 3.05;
        const obelisk = new THREE.Mesh(this.relObeliskGeo, this.enemyAmethyst);
        obelisk.position.y = 1.4;
        obelisk.castShadow = true;

        const spireCore = new THREE.Mesh(this.starCrystalGeo, this.enemyMagentaGlow);
        spireCore.scale.setScalar(0.58);
        spireCore.position.y = 2.62;

        for (let i = 0; i < 3; i++) {
          const ang = (i * Math.PI * 2) / 3;
          const fin = new THREE.Mesh(this.relFinGeo, this.royalGold);
          fin.position.set(Math.cos(ang) * 0.46, 1.34, Math.sin(ang) * 0.46);
          fin.rotation.y = -ang;
          bodyGroup.add(fin);
        }

        const spinOuter = new THREE.Group();
        spinOuter.position.y = 1.58;
        spinOuter.name = 'spin';
        const outerRing = new THREE.Mesh(this.relRingOuterGeo, this.enemyMagentaGlow);
        outerRing.rotation.x = 0.72;
        spinOuter.add(outerRing);
        for (let s = 0; s < 3; s++) {
          const ang = (s * Math.PI * 2) / 3;
          const shard = new THREE.Mesh(this.repPodGeo, this.cyanVisor);
          shard.position.set(Math.cos(ang) * 1.04, 0.15, Math.sin(ang) * 1.04);
          spinOuter.add(shard);
        }

        const spinInner = new THREE.Mesh(this.relRingInnerGeo, this.cyanVisor);
        spinInner.position.y = 1.58;
        spinInner.rotation.y = 0.95;
        spinInner.name = 'spin2';

        bodyGroup.add(obelisk, spireCore, spinOuter, spinInner);
        break;
      }

      case 'charger': {
        hpBarY = 2.05;
        const chassis = new THREE.Mesh(this.chgHullGeo, this.enemyCrimson);
        chassis.position.set(0, 0.72, -0.08);
        chassis.castShadow = true;

        const plow = new THREE.Mesh(this.chgPlowGeo, this.enemyShieldDark);
        plow.position.set(0, 0.64, 0.64);
        plow.rotation.x = -0.26;
        const plowTrim = new THREE.Mesh(this.chgPlowGeo, this.royalGold);
        plowTrim.scale.set(1.06, 0.25, 0.95);
        plowTrim.position.set(0, 0.96, 0.56);

        const hornL = new THREE.Mesh(this.chgHornGeo, this.royalGold);
        hornL.position.set(-0.58, 0.96, 0.54);
        hornL.rotation.z = 0.34;
        const hornR = new THREE.Mesh(this.chgHornGeo, this.royalGold);
        hornR.position.set(0.58, 0.96, 0.54);
        hornR.rotation.z = -0.34;

        const eyeL = new THREE.Mesh(this.sqEyeGeo, this.enemyAmberEye);
        eyeL.scale.setScalar(1.38);
        eyeL.position.set(-0.22, 0.86, 0.7);
        const eyeR = new THREE.Mesh(this.sqEyeGeo, this.enemyAmberEye);
        eyeR.scale.setScalar(1.38);
        eyeR.position.set(0.22, 0.86, 0.7);

        const treadL = new THREE.Mesh(this.chgTreadGeo, this.obsidianDark);
        treadL.position.set(-0.58, 0.32, -0.05);
        const treadR = new THREE.Mesh(this.chgTreadGeo, this.obsidianDark);
        treadR.position.set(0.58, 0.32, -0.05);

        const thrL = new THREE.Mesh(this.chgNozzleGeo, this.flameGold);
        thrL.position.set(-0.26, 0.72, -0.94);
        const thrR = new THREE.Mesh(this.chgNozzleGeo, this.flameGold);
        thrR.position.set(0.26, 0.72, -0.94);

        const warnLane = new THREE.Mesh(this.chgWarnGeo, this.warnLaneMat);
        warnLane.position.set(0, 0.05, 17);
        warnLane.visible = false;
        warnLane.name = 'telegraph';

        bodyGroup.add(chassis, plow, plowTrim, hornL, hornR, eyeL, eyeR, treadL, treadR, thrL, thrR, warnLane);
        break;
      }

      case 'artillery': {
        hpBarY = 2.65;
        // Heavy Quadruped Spider-Walker Siege Mortar Dreadnought!
        const lowerHull = new THREE.Mesh(this.artHullGeo, this.enemyArtilleryObsidian);
        lowerHull.position.set(0, 0.88, 0);
        lowerHull.castShadow = true;

        const deck = new THREE.Mesh(this.artDeckGeo, this.enemyShieldDark);
        deck.position.set(0, 1.24, -0.04);
        deck.castShadow = true;

        const frontVisor = new THREE.Mesh(this.sqChestBadgeGeo, this.enemyAmberEye);
        frontVisor.scale.set(1.5, 0.9, 1.0);
        frontVisor.position.set(0, 1.18, 0.56);

        // 4 Articulated Quadruped Legs
        for (const lx of [-1, 1]) {
          for (const lz of [-1, 1]) {
            const leg = new THREE.Mesh(this.artLegGeo, this.gunmetalMatte);
            leg.position.set(lx * 0.68, 0.5, lz * 0.56);
            leg.rotation.z = lx * 0.42;
            leg.rotation.x = -lz * 0.28;
            const foot = new THREE.Mesh(this.artFootGeo, this.royalGold);
            foot.position.set(lx * 0.88, 0.1, lz * 0.72);
            bodyGroup.add(leg, foot);
          }
        }

        // Elevating Heavy Siege Mortar Cannon
        const cannonPivot = new THREE.Group();
        cannonPivot.position.set(0, 1.54, -0.08);
        cannonPivot.rotation.x = 0.62; // Angled up toward the sky for high-arc mortar fire!
        cannonPivot.name = 'cannonPivot';

        const barrel = new THREE.Mesh(this.artBarrelGeo, this.obsidianDark);
        barrel.position.set(0, 0.55, 0);
        barrel.castShadow = true;
        const recoilCollar = new THREE.Mesh(this.artMuzzleGeo, this.royalGold);
        recoilCollar.position.set(0, 0.35, 0);
        const muzzleRing = new THREE.Mesh(this.artMuzzleGeo, this.enemyAmberEye);
        muzzleRing.position.set(0, 1.16, 0);
        cannonPivot.add(barrel, recoilCollar, muzzleRing);

        // Spinning Tactical Targeting Radar Dish
        const radarGroup = new THREE.Group();
        radarGroup.position.set(0.56, 1.58, -0.35);
        radarGroup.name = 'spin';
        const dish = new THREE.Mesh(this.artRadarGeo, this.royalGold);
        dish.rotation.x = Math.PI * 0.38;
        const dishNode = new THREE.Mesh(this.sqEyeGeo, this.enemyAmberEye);
        dishNode.position.set(0, 0.12, 0.12);
        radarGroup.add(dish, dishNode);

        bodyGroup.add(lowerHull, deck, frontVisor, cannonPivot, radarGroup);
        break;
      }

      case 'barrel': {
        hpBarY = 1.85;
        const canister = new THREE.Mesh(this.barCanisterGeo, this.enemyBarrelOrange);
        canister.castShadow = true;
        const innerCore = new THREE.Mesh(this.barCoreGeo, this.amberCore);
        innerCore.position.y = 0.62;
        const collarTop = new THREE.Mesh(this.barCollarGeo, this.obsidianDark);
        collarTop.position.y = 1.02;
        const collarBot = new THREE.Mesh(this.barCollarGeo, this.obsidianDark);
        collarBot.position.y = 0.22;
        for (let r = 0; r < 4; r++) {
          const ang = (r * Math.PI) / 2 + Math.PI / 4;
          const rib = new THREE.Mesh(this.barCageRibGeo, this.obsidianDark);
          rib.position.set(Math.cos(ang) * 0.52, 0.62, Math.sin(ang) * 0.52);
          bodyGroup.add(rib);
        }
        const valve = new THREE.Mesh(this.barValveGeo, this.royalGold);
        valve.position.y = 1.38;

        const dangerRing = new THREE.Mesh(this.enShadowGeo, this.warnLaneMat);
        dangerRing.scale.setScalar(0.96);
        dangerRing.position.y = 0.035;

        bodyGroup.add(canister, innerCore, collarTop, collarBot, valve, dangerRing);
        break;
      }
    }

    // Adaptive Energy Armor Halo for late-stage armor-plated Elites / Shields / Artillery
    if (enemy.armorPlated) {
      const armorHalo = new THREE.Mesh(this.armorHaloGeo, this.armorPlatingHaloMat);
      armorHalo.position.y = 0.96;
      armorHalo.name = 'armorHalo';
      bodyGroup.add(armorHalo);
    }

    g.add(bodyGroup);

    // Sleek 3D Floating HP Bar on tough enemies (shown dynamically when hp < maxHp)
    const showHpBar =
      enemy.isElite ||
      enemy.archetype === 'shield' ||
      enemy.archetype === 'artillery' ||
      enemy.archetype === 'relay' ||
      enemy.archetype === 'charger';
    if (showHpBar) {
      const hpBarGroup = new THREE.Group();
      hpBarGroup.name = 'hpBar';
      hpBarGroup.position.set(0, hpBarY * scale, 0);
      hpBarGroup.visible = false;
      const bg = new THREE.Mesh(this.hpBarBgGeo, this.hpBarBgMat);
      const fill = new THREE.Mesh(
        this.hpBarFillGeo,
        enemy.isElite ? this.hpBarEliteFillMat : this.hpBarFillMat,
      );
      fill.position.z = 0.015;
      fill.name = 'hpFill';
      hpBarGroup.add(bg, fill);
      g.add(hpBarGroup);
    }

    return g;
  }

  // =========================================================================
  // 4. ALL 4 COLOSSAL BOSSES — Multi-Phase Titans with Sliding Core Shutters
  // =========================================================================
  public createBossModel(boss: BossEntity): BossRig {
    const group = new THREE.Group();
    const palette: Record<BossEntity['archetype'], { primary: number; trim: number; core: number }> = {
      titan: { primary: 0xc81e1e, trim: 0xfbbf24, core: 0xfde047 },
      pyro: { primary: 0xc2410c, trim: 0xfacc15, core: 0xffedd5 },
      aegis: { primary: 0x1e40af, trim: 0x38bdf8, core: 0x22d3ee },
      hyperion: { primary: 0x6b21a8, trim: 0xfbbf24, core: 0xe879f9 },
    };
    const pal = palette[boss.archetype];

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: pal.primary,
      roughness: 0.25,
      metalness: 0.58,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16,
      bumpMap: this.brushedBump,
      bumpScale: 0.015,
    });
    const trimMat = new THREE.MeshPhysicalMaterial({
      color: pal.trim,
      roughness: 0.2,
      metalness: 0.82,
      clearcoat: 0.72,
      clearcoatRoughness: 0.14,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: pal.core,
      emissive: pal.core,
      emissiveIntensity: 0.85,
      roughness: 0.1,
      metalness: 0.2,
    });

    const sh = new THREE.Mesh(this.enShadowGeo, this.shadowMat);
    sh.scale.setScalar(4.4);
    sh.position.y = 0.03;
    group.add(sh);

    // Monumental Legs + Knee Pistons
    const legThighGeo = new THREE.CylinderGeometry(0.56, 0.48, 1.32, 10);
    const legGreaveGeo = makeExtruded(makeVTaperTorsoShape(1.22, 1.42, 1.24), 1.18, 0.1, 0.1, 2);
    const kneeGeo = makeExtruded(makeHexShape(0.5, 0.46), 0.26, 0.05, 0.05, 1);
    const footGeo = makeExtruded(makeRoundedRectShape(1.56, 0.54, 0.18), 1.9, 0.08, 0.08, 2);
    const toeCapGeo = makeExtruded(makeRoundedRectShape(1.24, 0.36, 0.12), 0.64, 0.05, 0.05, 1);
    for (const side of [-1, 1]) {
      const thigh = new THREE.Mesh(legThighGeo, this.gunmetalMatte);
      thigh.position.set(side * 1.42, 2.06, 0);
      const greave = new THREE.Mesh(legGreaveGeo, bodyMat);
      greave.position.set(side * 1.46, 1.08, 0);
      greave.castShadow = true;
      const knee = new THREE.Mesh(kneeGeo, trimMat);
      knee.position.set(side * 1.46, 1.66, 0.7);
      const foot = new THREE.Mesh(footGeo, this.obsidianDark);
      foot.position.set(side * 1.46, 0.3, 0.22);
      const toeCap = new THREE.Mesh(toeCapGeo, trimMat);
      toeCap.position.set(side * 1.46, 0.32, 0.98);
      group.add(thigh, greave, knee, foot, toeCap);
    }

    // Armored Pelvis & Massive Chest Citadel
    const pelvis = new THREE.Mesh(
      makeExtruded(makeVTaperTorsoShape(2.96, 1.94, 1.08), 1.8, 0.12, 0.12, 2),
      this.gunmetalMatte,
    );
    pelvis.position.set(0, 2.26, 0);

    const chest = new THREE.Mesh(
      makeExtruded(makeVTaperTorsoShape(4.8, 3.05, 2.84), 2.16, 0.18, 0.18, 2),
      bodyMat,
    );
    chest.position.set(0, 3.88, 0);
    chest.castShadow = true;

    const collarArc = new THREE.Mesh(
      makeExtruded(makeRoundedRectShape(3.7, 0.54, 0.18), 2.3, 0.08, 0.08, 2),
      trimMat,
    );
    collarArc.position.set(0, 5.2, 0.08);
    group.add(pelvis, chest, collarArc);

    // Sculpted Horned Sovereign Head
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 5.78, 0.26);
    const helm = new THREE.Mesh(
      makeExtruded(makeHexShape(0.95, 0.8), 1.28, 0.12, 0.12, 2),
      bodyMat,
    );
    const crownCrest = new THREE.Mesh(
      makeExtruded(makeHexShape(0.58, 0.46), 0.34, 0.05, 0.05, 1),
      trimMat,
    );
    crownCrest.position.set(0, 0.66, 0.44);
    const visor = new THREE.Mesh(
      makeExtruded(makeRoundedRectShape(1.46, 0.3, 0.09), 0.26, 0.03, 0.03, 1),
      coreMat,
    );
    visor.position.set(0, 0.06, 0.7);
    const jaw = new THREE.Mesh(
      makeExtruded(makeRoundedRectShape(1.08, 0.34, 0.08), 0.94, 0.06, 0.06, 1),
      this.obsidianDark,
    );
    jaw.position.set(0, -0.46, 0.16);
    headGroup.add(helm, crownCrest, visor, jaw);

    const hornGeo = new THREE.ConeGeometry(0.3, 1.65, 8);
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(hornGeo, trimMat);
      horn.position.set(side * 1.15, 0.68, 0.15);
      horn.rotation.set(0.22, 0, -side * 0.62);
      headGroup.add(horn);
    }
    group.add(headGroup);

    // Massive Shoulder Missile / Siege Pods
    const podGeo = makeExtruded(makeHexShape(1.06, 0.98), 1.68, 0.12, 0.12, 2);
    const podCapGeo = makeExtruded(makeRoundedRectShape(1.7, 0.4, 0.1), 1.84, 0.06, 0.06, 1);
    const warheadGeo = new THREE.SphereGeometry(0.17, 8, 8);
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(podGeo, bodyMat);
      pod.position.set(side * 3.02, 5.0, -0.1);
      pod.castShadow = true;
      const cap = new THREE.Mesh(podCapGeo, trimMat);
      cap.position.set(side * 3.02, 5.82, -0.1);
      group.add(pod, cap);

      for (let m = 0; m < 3; m++) {
        const tip = new THREE.Mesh(warheadGeo, coreMat);
        tip.position.set(side * (2.66 + m * 0.35), 5.1, 0.8);
        group.add(tip);
      }
    }

    // Archetype Signature Silhouette Sculptures
    let crownSpin: THREE.Object3D | null = null;
    let crownSpin2: THREE.Object3D | null = null;
    if (boss.archetype === 'titan') {
      // Twin 3-Barrel Dorsal Siege Rotary Pods
      const dorsalTurretGeo = new THREE.CylinderGeometry(0.42, 0.48, 1.45, 10).rotateX(Math.PI / 2);
      for (const side of [-1, 1]) {
        const tur = new THREE.Mesh(dorsalTurretGeo, this.obsidianDark);
        tur.position.set(side * 1.72, 6.22, -0.4);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 6, 12), trimMat);
        rim.position.set(side * 1.72, 6.22, 0.34);
        group.add(tur, rim);
      }
    } else if (boss.archetype === 'pyro') {
      // 4 Staggered Volcanic Exhaust Stacks + Molten Chest Ribs
      const stackGeo = new THREE.CylinderGeometry(0.34, 0.46, 1.95, 10);
      const ventGeo = new THREE.TorusGeometry(0.36, 0.09, 6, 12).rotateX(Math.PI / 2);
      for (const side of [-1, 1]) {
        for (let k = 0; k < 2; k++) {
          const stack = new THREE.Mesh(stackGeo, this.obsidianDark);
          stack.position.set(side * (1.3 + k * 0.72), 6.25 - k * 0.32, -0.78 - k * 0.25);
          stack.rotation.z = -side * (0.16 + k * 0.14);
          const vent = new THREE.Mesh(ventGeo, coreMat);
          vent.position.set(side * (1.46 + k * 0.88), 7.18 - k * 0.36, -0.78 - k * 0.25);
          group.add(stack, vent);
        }
      }
    } else if (boss.archetype === 'aegis') {
      // 4 Orbiting Hexagonal Orbital Rail-Shields + Seraph Wing Fins
      const orbitGroup = new THREE.Group();
      orbitGroup.position.set(0, 4.2, 0.65);
      const shieldGeo = makeExtruded(makeHexShape(0.86, 1.12), 0.14, 0.04, 0.04, 1);
      const shieldGlowGeo = makeExtruded(makeHexShape(0.42, 0.56), 0.16, 0.02, 0.02, 1);
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI * 2) / 4 + Math.PI / 4;
        const shPanel = new THREE.Mesh(shieldGeo, trimMat);
        shPanel.position.set(Math.cos(ang) * 4.25, Math.sin(ang) * 2.1, 0);
        const shGlow = new THREE.Mesh(shieldGlowGeo, coreMat);
        shGlow.position.z = 0.06;
        shPanel.add(shGlow);
        orbitGroup.add(shPanel);
      }
      group.add(orbitGroup);
      crownSpin = orbitGroup;
    } else if (boss.archetype === 'hyperion') {
      // Giant Contra-Rotating Twin Celestial Astrolabe Rings + 6 Prism Crystals
      const haloGroup = new THREE.Group();
      haloGroup.position.set(0, 5.75, -0.72);
      const haloRing = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.14, 8, 30), trimMat);
      haloGroup.add(haloRing);
      const shardGeo = new THREE.OctahedronGeometry(0.38, 0);
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI * 2) / 6;
        const shard = new THREE.Mesh(shardGeo, coreMat);
        shard.position.set(Math.cos(ang) * 2.75, Math.sin(ang) * 2.75, 0);
        haloGroup.add(shard);
      }
      group.add(haloGroup);
      crownSpin = haloGroup;

      const innerHalo = new THREE.Group();
      innerHalo.position.set(0, 5.75, -0.58);
      const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.1, 8, 24), coreMat);
      innerHalo.add(innerRing);
      group.add(innerHalo);
      crownSpin2 = innerHalo;
    }

    // Chest Fusion Reactor + Physical Sliding Armored Core Shutters!
    const reactorBezel = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.22, 8, 22), this.obsidianDark);
    reactorBezel.position.set(0, 3.65, 1.2);
    const coreRing = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.095, 8, 6), trimMat);
    coreRing.position.set(0, 3.65, 1.34);
    const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.96, 1), coreMat);
    coreMesh.position.set(0, 3.65, 1.42);

    const shutterGeo = makeExtruded(makeRoundedRectShape(1.08, 1.95, 0.12), 0.22, 0.04, 0.04, 1);
    const shutterLeft = new THREE.Mesh(shutterGeo, this.obsidianDark);
    shutterLeft.position.set(-0.56, 3.65, 1.62);
    const shutterRight = new THREE.Mesh(shutterGeo, this.obsidianDark);
    shutterRight.position.set(0.56, 3.65, 1.62);
    group.add(reactorBezel, coreRing, coreMesh, shutterLeft, shutterRight);

    // Phase-2 Enrage Overload Aura (ignites dramatically at <= 50% HP!)
    const enrageAura = new THREE.Group();
    const enrageMat = new THREE.MeshBasicMaterial({
      color: 0xff3b30,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const enrageGroundRing = new THREE.Mesh(
      new THREE.RingGeometry(3.8, 4.45, 32).rotateX(-Math.PI / 2),
      enrageMat,
    );
    enrageGroundRing.position.y = 0.07;
    const enrageBackHalo = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.12, 8, 28), enrageMat);
    enrageBackHalo.position.set(0, 4.3, -1.1);
    enrageAura.add(enrageGroundRing, enrageBackHalo);
    enrageAura.visible = false;
    group.add(enrageAura);

    // Heavy Sculpted Arm Cannons (Longer Railgun Lances on Aegis)
    const barrelLen = boss.archetype === 'aegis' ? 3.1 : 2.35;
    const bicepGeo = makeExtruded(makeRoundedRectShape(1.08, 1.78, 0.2), 1.1, 0.1, 0.1, 2);
    const cuffGeo = new THREE.CylinderGeometry(0.58, 0.64, 0.56, 10).rotateX(Math.PI / 2);
    const barrelGeo = new THREE.CylinderGeometry(0.18, 0.23, barrelLen, 10).rotateX(Math.PI / 2);
    const muzzleRingGeo = new THREE.TorusGeometry(0.2, 0.048, 6, 12);

    const buildArm = (side: number): THREE.Group => {
      const arm = new THREE.Group();
      arm.position.set(side * 3.22, 3.48, 0.36);
      const bicep = new THREE.Mesh(bicepGeo, bodyMat);
      const cuff = new THREE.Mesh(cuffGeo, trimMat);
      cuff.position.set(0, -0.55, 0.65);

      for (const offset of [-0.23, 0.23]) {
        const barrel = new THREE.Mesh(barrelGeo, this.obsidianDark);
        barrel.position.set(offset, -0.55, 0.65 + barrelLen * 0.45);
        const muzzleRing = new THREE.Mesh(muzzleRingGeo, coreMat);
        muzzleRing.position.set(offset, -0.55, 0.65 + barrelLen * 0.95);
        arm.add(barrel, muzzleRing);
      }

      arm.add(bicep, cuff);
      return arm;
    };
    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);
    group.add(leftArm, rightArm);

    return {
      group,
      coreMesh,
      coreRing,
      coreMat,
      shutterLeft,
      shutterRight,
      enrageAura,
      enrageMat,
      leftArm,
      rightArm,
      crownSpin,
      crownSpin2,
      bodyMat,
      trimMat,
      dangerMeshes: new Map(),
    };
  }

  // =========================================================================
  // 5. SUPPORT STARFIGHTER JET — Swept-Wing Royal-Tech Orbital Striker
  // =========================================================================
  public createSupportJetModel(): THREE.Group {
    const g = new THREE.Group();

    const fusePts = [
      new THREE.Vector2(0.01, -2.6),
      new THREE.Vector2(0.46, -1.25),
      new THREE.Vector2(0.78, 0.2),
      new THREE.Vector2(0.68, 1.9),
      new THREE.Vector2(0.44, 2.4),
      new THREE.Vector2(0.01, 2.45),
    ];
    const fuselage = new THREE.Mesh(
      this.regGeo(new THREE.LatheGeometry(fusePts, 14).rotateX(Math.PI / 2)),
      this.royalBlue,
    );

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, -0.85);
    wingShape.lineTo(4.05, 1.05);
    wingShape.lineTo(3.75, 1.9);
    wingShape.lineTo(0, 1.4);
    wingShape.lineTo(-3.75, 1.9);
    wingShape.lineTo(-4.05, 1.05);
    wingShape.closePath();
    const wings = new THREE.Mesh(
      this.regGeo(makeExtruded(wingShape, 0.16, 0.05, 0.05, 2).rotateX(Math.PI / 2)),
      this.royalGold,
    );
    wings.position.set(0, -0.05, 0.25);

    const tailShape = new THREE.Shape();
    tailShape.moveTo(0, 0);
    tailShape.lineTo(0.88, 1.15);
    tailShape.lineTo(0.26, 1.3);
    tailShape.lineTo(-0.46, 0);
    tailShape.closePath();
    const tailGeo = this.regGeo(makeExtruded(tailShape, 0.1, 0.025, 0.025, 1).rotateY(Math.PI / 2));
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(tailGeo, this.royalBlue);
      fin.position.set(side * 0.74, 0.44, 1.68);
      fin.rotation.z = -side * 0.35;
      g.add(fin);
    }

    const canopy = new THREE.Mesh(
      this.regGeo(new THREE.SphereGeometry(0.54, 14, 10)),
      this.cyanVisor,
    );
    canopy.scale.set(0.85, 0.65, 2.08);
    canopy.position.set(0, 0.46, -0.45);

    const nacGeo = this.regGeo(new THREE.CylinderGeometry(0.35, 0.39, 1.75, 10).rotateX(Math.PI / 2));
    const afterGeo = this.regGeo(new THREE.ConeGeometry(0.32, 1.55, 10).rotateX(Math.PI / 2));
    for (const side of [-1, 1]) {
      const nac = new THREE.Mesh(nacGeo, this.gunmetalMatte);
      nac.position.set(side * 0.94, -0.02, 1.15);
      const flame = new THREE.Mesh(afterGeo, this.flameCyan);
      flame.position.set(side * 0.94, -0.02, 2.7);
      g.add(nac, flame);
    }

    g.add(fuselage, wings, canopy);
    return g;
  }

  // =========================================================================
  // 6. HOLOGRAPHIC ROYAL PORTAL GATE FRAME
  // =========================================================================
  public buildGateArchFrame(
    group: THREE.Group,
    width: number,
    pillarMat: THREE.MeshStandardMaterial,
  ): void {
    const halfW = width * 0.48;

    for (const side of [-1, 1]) {
      const base = new THREE.Mesh(this.gateBaseGeo, this.gunmetalMatte);
      base.position.set(side * halfW, 0.17, 0);
      const stanchion = new THREE.Mesh(this.gateStanchionGeo, this.gunmetalMatte);
      stanchion.position.set(side * halfW, 1.72, 0);
      const cap = new THREE.Mesh(this.gateCapGeo, this.royalGold);
      cap.position.set(side * halfW, 3.36, 0);
      const emitter = new THREE.Mesh(this.gateEmitterGeo, pillarMat);
      emitter.position.set(side * (halfW - side * 0.17), 1.66, 0.04);
      group.add(base, stanchion, cap, emitter);
    }

    const widthKey = Math.round(width * 10);
    let cachedTop = this.gateTopBarCache.get(widthKey);
    if (!cachedTop) {
      cachedTop = {
        bar: this.regGeo(makeExtruded(makeRoundedRectShape(width + 0.28, 0.28, 0.07), 0.46, 0.04, 0.04, 1)),
        glow: this.regGeo(new THREE.BoxGeometry(width - 0.18, 0.1, 0.48)),
      };
      this.gateTopBarCache.set(widthKey, cachedTop);
    }

    const topBar = new THREE.Mesh(cachedTop.bar, this.gunmetalMatte);
    topBar.position.set(0, 3.34, 0);
    const topGlowStrip = new THREE.Mesh(cachedTop.glow, pillarMat);
    topGlowStrip.position.set(0, 3.34, 0.02);
    const crownCrest = new THREE.Mesh(this.gateCrownGeo, this.royalGold);
    crownCrest.position.set(0, 3.58, 0);

    group.add(topBar, topGlowStrip, crownCrest);
  }

  // =========================================================================
  // 7. PICKUPS — Legendary Gold Boss Chest & Star Core
  // =========================================================================
  public createPickupModel(pk: PickupEntity): THREE.Group {
    const g = new THREE.Group();

    const sh = new THREE.Mesh(this.enShadowGeo, this.shadowMat);
    sh.scale.setScalar(pk.kind === 'boss_chest' ? 1.55 : 0.95);
    sh.position.y = 0.02;
    g.add(sh);

    if (pk.kind === 'boss_chest') {
      const base = new THREE.Mesh(this.chestBaseGeo, this.royalBlue);
      base.position.y = 0.56;
      const lid = new THREE.Mesh(this.chestLidGeo, this.cobaltArmor);
      lid.position.y = 1.18;

      for (const sx of [-0.52, 0.52]) {
        const strap = new THREE.Mesh(this.chestStrapGeo, this.royalGold);
        strap.position.set(sx, 0.72, 0);
        g.add(strap);
      }
      const rimBand = new THREE.Mesh(this.chestRimGeo, this.royalGold);
      rimBand.position.y = 0.95;

      const lockF = new THREE.Mesh(this.chestLockGeo, this.cyanVisor);
      lockF.position.set(0, 0.95, 0.62);
      const lockB = new THREE.Mesh(this.chestLockGeo, this.cyanVisor);
      lockB.position.set(0, 0.95, -0.62);

      const pillar = new THREE.Mesh(this.chestPillarGeo, this.chestPillarMat);
      pillar.position.y = 3.6;

      const beaconRing = new THREE.Mesh(this.starRingGeo, this.amberCore);
      beaconRing.scale.setScalar(1.65);
      beaconRing.rotation.x = Math.PI / 2;
      beaconRing.position.y = 0.08;

      g.add(base, lid, rimBand, lockF, lockB, pillar, beaconRing);
    } else {
      const core = new THREE.Mesh(this.starCrystalGeo, this.amberCore);
      core.position.y = 1.18;
      const ringA = new THREE.Mesh(this.starRingGeo, this.cyanVisor);
      ringA.position.y = 1.18;
      ringA.rotation.x = 0.65;
      ringA.name = 'spin';
      const ringB = new THREE.Mesh(this.starRingGeo, this.royalGold);
      ringB.scale.setScalar(0.76);
      ringB.position.y = 1.18;
      ringB.rotation.y = 0.9;
      ringB.name = 'spin2';
      g.add(core, ringA, ringB);
    }

    return g;
  }

  public disposeBossRig(rig: BossRig): void {
    const sharedGeoSet = new Set(this.geos);
    const sharedMatSet = new Set(this.mats);
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();

    rig.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry && !sharedGeoSet.has(obj.geometry) && !disposedGeos.has(obj.geometry)) {
          obj.geometry.dispose();
          disposedGeos.add(obj.geometry);
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !sharedMatSet.has(m) && !disposedMats.has(m)) {
            m.dispose();
            disposedMats.add(m);
          }
        }
      }
    });
  }

  // =========================================================================
  // 8. SKY-ARENA BRIDGE PYLONS & OVERHEAD SECTOR ARCHES
  // =========================================================================
  public createBridgePylons(roadHalfWidth: number, railAccentMat: THREE.MeshStandardMaterial): THREE.Group {
    const group = new THREE.Group();

    const pylonShape = new THREE.Shape();
    pylonShape.moveTo(-0.28, 0);
    pylonShape.lineTo(0.32, 0);
    pylonShape.lineTo(0.46, 2.35);
    pylonShape.lineTo(0.18, 3.65);
    pylonShape.lineTo(-0.22, 3.45);
    pylonShape.lineTo(-0.34, 1.85);
    pylonShape.closePath();

    const pylonGeo = this.regGeo(makeExtruded(pylonShape, 0.56, 0.06, 0.06, 1));
    const goldBracketGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.62, 0.34, 0.08), 0.72, 0.04, 0.04, 1));
    const crystalGeo = this.regGeo(new THREE.OctahedronGeometry(0.35, 0));

    const count = 8;
    const spacing = 19;
    for (let i = 0; i < count; i++) {
      const z = 4 - i * spacing;
      for (const side of [-1, 1]) {
        const x = side * (roadHalfWidth + 0.95);
        const pylon = new THREE.Mesh(pylonGeo, this.cobaltArmor);
        pylon.position.set(x, 1.55, z);
        pylon.scale.x = side;

        const baseCap = new THREE.Mesh(goldBracketGeo, this.royalGold);
        baseCap.position.set(x, 0.45, z);

        const topCap = new THREE.Mesh(goldBracketGeo, this.royalGold);
        topCap.scale.set(0.85, 0.75, 0.85);
        topCap.position.set(x - side * 0.08, 3.42, z);

        const crystal = new THREE.Mesh(crystalGeo, railAccentMat);
        crystal.scale.set(0.85, 1.6, 0.85);
        crystal.position.set(x - side * 0.14, 4.2, z);
        crystal.name = 'pylonCrystal';

        group.add(pylon, baseCap, topCap, crystal);
      }
    }

    return group;
  }

  public createSectorArches(roadHalfWidth: number, railAccentMat: THREE.MeshStandardMaterial): THREE.Group[] {
    // Open-sky Winged Royal-Tech Flanking Rib Towers (zero overhead cross-beam to ever clip the camera!)
    const arches: THREE.Group[] = [];
    const ribShape = new THREE.Shape();
    ribShape.moveTo(0, 0);
    ribShape.lineTo(0.75, 0);
    ribShape.lineTo(0.95, 3.6);
    ribShape.lineTo(0.25, 6.2);
    ribShape.lineTo(-0.55, 6.65);
    ribShape.lineTo(-0.78, 6.15);
    ribShape.lineTo(0.08, 5.45);
    ribShape.lineTo(0.18, 3.2);
    ribShape.closePath();

    const ribGeo = this.regGeo(makeExtruded(ribShape, 0.62, 0.06, 0.06, 2));
    const capGeo = this.regGeo(makeExtruded(makeHexShape(0.44, 0.44), 0.76, 0.05, 0.05, 1));
    const stripGeo = this.regGeo(new THREE.BoxGeometry(0.16, 4.4, 0.7));

    const count = 4;
    for (let i = 0; i < count; i++) {
      const arch = new THREE.Group();
      for (const side of [-1, 1]) {
        const tower = new THREE.Group();
        tower.position.set(side * (roadHalfWidth + 1.45), 0, 0);
        tower.scale.x = side;
        const rib = new THREE.Mesh(ribGeo, this.cobaltArmor);
        rib.position.y = 3.3;
        const goldBase = new THREE.Mesh(capGeo, this.royalGold);
        goldBase.position.set(0.32, 0.55, 0);
        const goldTip = new THREE.Mesh(capGeo, this.royalGold);
        goldTip.scale.setScalar(0.85);
        goldTip.position.set(-0.58, 6.35, 0);
        const glowStrip = new THREE.Mesh(stripGeo, railAccentMat);
        glowStrip.position.set(0.12, 3.15, 0);
        tower.add(rib, goldBase, goldTip, glowStrip);
        arch.add(tower);
      }
      arches.push(arch);
    }
    return arches;
  }

  public dispose(): void {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    for (const t of this.textures) t.dispose();
    this.geos = [];
    this.mats = [];
    this.textures = [];
  }
}
