import { BaseUpgradeKey, BiomeId, BossArchetype, WeaponId } from './types';

export const ROAD_HALF_WIDTH = 5.4;
export const PLAYER_CLAMP_X = 4.45;
export const PLAYER_Z = 0;
export const SPAWN_Z = -66;
export const DESPAWN_Z = 10;
export const BASE_FORWARD_SPEED = 11.5; // m/s visual & distance progression
export const KILLS_PER_CLEAR = 30;
export const PRESSURE_LIMIT = 10;
export const MAX_VISIBLE_SQUAD = 24;

export interface WeaponSpec {
  id: WeaponId;
  color: string;
  hex: number;
  damageMult: number;
  fireRateBase: number; // shots per second
  projectileSpeed: number;
  spreadRad: number;
  basePierce: number;
  baseBounce: number;
  pellets: number;
  homing?: boolean;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  blue_falcon: {
    id: 'blue_falcon',
    color: '#38bdf8',
    hex: 0x38bdf8,
    damageMult: 1.0,
    fireRateBase: 4.4,
    projectileSpeed: 54,
    spreadRad: 0.032,
    basePierce: 0,
    baseBounce: 0,
    pellets: 1,
  },
  nova_shotgun: {
    id: 'nova_shotgun',
    color: '#fb923c',
    hex: 0xfb923c,
    damageMult: 0.64,
    fireRateBase: 2.55,
    projectileSpeed: 48,
    spreadRad: 0.24,
    basePierce: 1,
    baseBounce: 0,
    pellets: 3,
  },
  ion_beam: {
    id: 'ion_beam',
    color: '#22d3ee',
    hex: 0x22d3ee,
    damageMult: 1.42,
    fireRateBase: 3.0,
    projectileSpeed: 74,
    spreadRad: 0.014,
    basePierce: 2,
    baseBounce: 0,
    pellets: 1,
  },
  vulcan_gatling: {
    id: 'vulcan_gatling',
    color: '#facc15',
    hex: 0xfacc15,
    damageMult: 0.68,
    fireRateBase: 7.2,
    projectileSpeed: 58,
    spreadRad: 0.085,
    basePierce: 0,
    baseBounce: 0,
    pellets: 1,
  },
  homing_pod: {
    id: 'homing_pod',
    color: '#c084fc',
    hex: 0xc084fc,
    damageMult: 1.28,
    fireRateBase: 2.75,
    projectileSpeed: 44,
    spreadRad: 0.16,
    basePierce: 0,
    baseBounce: 1,
    pellets: 2,
    homing: true,
  },
};

export const WEAPON_LIST: WeaponId[] = [
  'blue_falcon',
  'nova_shotgun',
  'ion_beam',
  'vulcan_gatling',
  'homing_pod',
];

export interface BiomeConfig {
  id: BiomeId;
  backdropUrl: string;
  skyTop: number;
  fogColor: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  roadTint: number;
  railAccent: number;
  terrainPrimary: number;
  terrainSecondary: number;
  accentHex: string;
}

export const BIOMES: BiomeConfig[] = [
  {
    id: 'meadow',
    backdropUrl: '/src/assets/images/pastoral_meadow_vista_1797505417344.jpg',
    skyTop: 0x38bdf8,
    fogColor: 0xbbe8ff,
    sunColor: 0xfff1c9,
    sunIntensity: 2.15,
    hemiSky: 0xa5ddfc,
    hemiGround: 0x3b6e12,
    roadTint: 0xd4b078,
    railAccent: 0xfacc15,
    terrainPrimary: 0x65a30d,
    terrainSecondary: 0xfacc15,
    accentHex: '#84cc16',
  },
  {
    id: 'village',
    backdropUrl: '/src/assets/images/blossom_village_vista_1797505417859.jpg',
    skyTop: 0xfde68a,
    fogColor: 0xfde8cd,
    sunColor: 0xffdfad,
    sunIntensity: 2.12,
    hemiSky: 0xfef3c7,
    hemiGround: 0x3a5f16,
    roadTint: 0x8d97a4,
    railAccent: 0xf43f5e,
    terrainPrimary: 0x5c8a36,
    terrainSecondary: 0xf9a8d4,
    accentHex: '#fb7185',
  },
  {
    id: 'mountain',
    backdropUrl: '/src/assets/images/cloudpeak_mountain_vista_1797505419543.jpg',
    skyTop: 0x0284c7,
    fogColor: 0xcbe8f8,
    sunColor: 0xffefc4,
    sunIntensity: 2.18,
    hemiSky: 0x93c5fd,
    hemiGround: 0x2d3a4f,
    roadTint: 0x64748b,
    railAccent: 0xf59e0b,
    terrainPrimary: 0x3f6b47,
    terrainSecondary: 0x64748b,
    accentHex: '#f59e0b',
  },
  {
    id: 'harbor',
    backdropUrl: '/src/assets/images/royal_biome_citadel_1797496891344.jpg',
    skyTop: 0x38bdf8,
    fogColor: 0x7dd3fc,
    sunColor: 0xfff3cf,
    sunIntensity: 2.02,
    hemiSky: 0x93c5fd,
    hemiGround: 0x1e3a8a,
    roadTint: 0x2a4576,
    railAccent: 0x22d3ee,
    terrainPrimary: 0x1e3a8a,
    terrainSecondary: 0x38bdf8,
    accentHex: '#38bdf8',
  },
  {
    id: 'orbital',
    backdropUrl: '/src/assets/images/royal_biome_nebula_1797496895016.jpg',
    skyTop: 0x2563eb,
    fogColor: 0x38bdf8,
    sunColor: 0xdbeafe,
    sunIntensity: 2.08,
    hemiSky: 0x818cf8,
    hemiGround: 0x0f172a,
    roadTint: 0x1e2e5c,
    railAccent: 0x38bdf8,
    terrainPrimary: 0x0f172a,
    terrainSecondary: 0x6366f1,
    accentHex: '#818cf8',
  },
];

export const TITLE_KEY_ART_URL = '/src/assets/images/royal_sci_fi_hero_art_1797496890893.jpg';

export interface BaseUpgradeSpec {
  key: BaseUpgradeKey;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  formatValue: (level: number) => string;
}

export const BASE_UPGRADE_SPECS: BaseUpgradeSpec[] = [
  {
    key: 'startingShots',
    maxLevel: 2,
    baseCost: 220,
    costStep: 320,
    formatValue: (lvl) => `${1 + lvl}`,
  },
  {
    key: 'captainHp',
    maxLevel: 8,
    baseCost: 60,
    costStep: 50,
    formatValue: (lvl) => `${100 + lvl * 10}`,
  },
  {
    key: 'basePower',
    maxLevel: 8,
    baseCost: 60,
    costStep: 55,
    formatValue: (lvl) => `${100 + lvl * 6}%`,
  },
  {
    key: 'startingArmor',
    maxLevel: 3,
    baseCost: 95,
    costStep: 115,
    formatValue: (lvl) => `${lvl}×`,
  },
  {
    key: 'supportEnergy',
    maxLevel: 5,
    baseCost: 60,
    costStep: 55,
    formatValue: (lvl) => `${15 + lvl * 10}%`,
  },
];

export function getBaseUpgradeCost(key: BaseUpgradeKey, currentLevel: number): number {
  const spec = BASE_UPGRADE_SPECS.find((s) => s.key === key)!;
  return spec.baseCost + currentLevel * spec.costStep;
}

export const BOSS_ORDER: BossArchetype[] = ['titan', 'pyro', 'aegis', 'hyperion'];
