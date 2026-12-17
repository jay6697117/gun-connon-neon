import {
  BASE_FORWARD_SPEED,
  BIOMES,
  BOSS_ORDER,
  DESPAWN_Z,
  KILLS_PER_CLEAR,
  MAX_VISIBLE_SQUAD,
  PLAYER_CLAMP_X,
  PLAYER_Z,
  PRESSURE_LIMIT,
  SPAWN_Z,
  WEAPON_LIST,
  WEAPONS,
} from './config';
import {
  BossEntity,
  DraftCard,
  EnemyArchetype,
  EnemyEntity,
  GameSimulation,
  GateEntity,
  GateKind,
  HudSnapshot,
  InputState,
  PlayerProfile,
  ProjectileEntity,
  WeaponId,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function nextRand(sim: GameSimulation): number {
  // Mulberry32 deterministic PRNG step
  let t = (sim.rngState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function randRange(sim: GameSimulation, min: number, max: number): number {
  return min + nextRand(sim) * (max - min);
}

function randChoice<T>(sim: GameSimulation, arr: T[]): T {
  return arr[Math.min(arr.length - 1, Math.floor(nextRand(sim) * arr.length))];
}

export function getComboMultiplier(combo: number): number {
  if (combo >= 45) return 4;
  if (combo >= 22) return 3;
  if (combo >= 8) return 2;
  return 1;
}

export function computeThreatLevel(bossesDefeated: number, distance: number): number {
  return 1 + bossesDefeated + Math.floor(distance / 320);
}

export function getEffectiveShotsPerSec(sim: GameSimulation): number {
  const spec = WEAPONS[sim.primaryWeapon];
  const odBoost = sim.overdriveTimer > 0 ? 1.26 : 1;
  return spec.fireRateBase * sim.fireRateMult * odBoost;
}

/**
 * Multi-stream efficiency curve: +1 shot always expands lane coverage & burst,
 * while preventing 4-stream builds from multiplying single-target boss melt linearly.
 */
export function getStreamEfficiency(shotsCount: number): number {
  return 1 / (1 + Math.max(0, shotsCount - 1) * 0.14);
}

export function getSquadFireBonus(sim: GameSimulation): number {
  // Sub-linear squad scaling + capped rank bonus (max ~2.62x at 24 squad + Rank 5)
  const countBonus = 1 + Math.pow(sim.squadCount, 0.68) * 0.11 + (sim.squadRank - 1) * 0.16;
  const soloBonus = !sim.everRecruited ? 1.22 : 1;
  return countBonus * soloBonus;
}

export function applyDiminishedPower(current: number, rawDelta: number): number {
  if (rawDelta <= 0) return Math.max(0.55, current + rawDelta);
  const damp = 1 + Math.max(0, current - 1.35) * 0.92;
  return clamp(current + rawDelta / damp, 0.55, 3.4);
}

export function applyDiminishedFireRate(current: number, rawDelta: number): number {
  if (rawDelta <= 0) return Math.max(0.6, current + rawDelta);
  const damp = 1 + Math.max(0, current - 1.28) * 1.1;
  return clamp(current + rawDelta / damp, 0.6, 2.35);
}

export function getWeaponLevelBonus(weaponLevel: number): number {
  if (weaponLevel <= 1) return 0;
  return Math.min(14, Math.log2(weaponLevel) * 5.2);
}

export function estimatePlayerDps(sim: GameSimulation): number {
  const spec = WEAPONS[sim.primaryWeapon];
  const weaponBonus = getWeaponLevelBonus(sim.weaponLevel);
  const streamEff = getStreamEfficiency(sim.shotsCount);
  const perShot = (12 + weaponBonus) * spec.damageMult * sim.powerMult * getSquadFireBonus(sim) * streamEff;
  const primaryDps = perShot * sim.shotsCount * (spec.fireRateBase * sim.fireRateMult);
  const fusedFactor = sim.fusedWeapons.length > 0 ? 1.24 : 1;
  // Factor in effective cleave from pierce & bounce for wave scaling
  const cleaveFactor = 1 + Math.min(0.65, (sim.pierceCount + sim.bounceCount) * 0.14);
  return primaryDps * fusedFactor * cleaveFactor;
}

export function createInitialSimulation(
  profile: PlayerProfile,
  seed = 1337,
  forcedBiome?: GameSimulation['biome'],
): GameSimulation {
  const up = profile.baseUpgrades;
  const baseMaxHp = 100 + up.captainHp * 10;
  const startArmor = up.startingArmor;
  const startEnergy = clamp(15 + up.supportEnergy * 10, 0, 100);

  const requestedBiome = forcedBiome ?? profile.settings.startingBiome ?? BIOMES[0].id;
  const foundIdx = BIOMES.findIndex((b) => b.id === requestedBiome);
  const startBiomeIndex = foundIdx >= 0 ? foundIdx : 0;

  const sim: GameSimulation = {
    phase: 'playing',
    time: 0,
    distance: 0,
    biomeIndex: startBiomeIndex,
    biome: BIOMES[startBiomeIndex].id,
    threatLevel: 1,
    playerX: 0,
    playerVx: 0,
    hp: baseMaxHp,
    maxHp: baseMaxHp,
    baseMaxHp,
    armor: startArmor,
    maxArmor: Math.max(4, startArmor + 2),
    squadCount: 0,
    totalRecruited: 0,
    squadRank: 1,
    everRecruited: false,
    primaryWeapon: 'blue_falcon',
    weaponLevel: 1,
    fusedWeapons: [],
    shotsCount: Math.min(4, 1 + up.startingShots),
    powerMult: 1 + up.basePower * 0.06,
    fireRateMult: 1,
    rangeMeters: 22,
    pierceCount: 0,
    bounceCount: 0,
    critCoreBonus: 0,
    overdriveHealLevel: 0,
    overdriveHealCooldown: 0,
    fireCooldown: 0.05,
    fusionCycleIndex: 0,
    supportEnergy: startEnergy,
    supportCooldown: 0,
    supportMaxCooldown: 18,
    supportLevel: 1,
    supportJetTimer: 0,
    autoAirRaidLevel: 0,
    autoAirRaidTimer: 10,
    overdriveTimer: 0,
    invulnTimer: 0,
    hitstopTimer: 0,
    cameraTrauma: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    peakSquad: 0,
    perfectGates: 0,
    gatesPassed: 0,
    killsInCycle: 0,
    totalKills: 0,
    creditsEarned: 0,
    starCores: 0,
    freeRerolls: 0,
    leftPressure: 0,
    rightPressure: 0,
    breachSide: null,
    breachTimer: 0,
    breachHoldSec: 0,
    breachKills: 0,
    counterWarnSide: null,
    counterWarnTimer: 0,
    startBiomeIndex,
    stageHazardTimer: 6.5,
    bossesDefeated: 0,
    nextBossDistance: 210,
    bossWarningTimer: 0,
    gateSpawnTimer: 1.5,
    waveSpawnTimer: 0.7,
    nextEntityId: 1,
    nextPairId: 1,
    gates: [],
    enemies: [],
    enemyHazards: [],
    boss: null,
    projectiles: [],
    pickups: [],
    draftCards: [],
    rerollCost: 25,
    upgradeCounts: {},
    events: [],
    runStats: null,
    rngState: seed >>> 0 || 1337,
  };

  // Immediate joyful opening scene: first choice gate pair at z=-27 plus vanguard drones in front
  spawnOpeningPair(sim, -27);
  spawnGatePair(sim, -52);
  spawnOpeningWave(sim);

  return sim;
}

function spawnOpeningPair(sim: GameSimulation, z: number): void {
  const pairId = sim.nextPairId++;
  sim.gates.push(
    {
      id: sim.nextEntityId++,
      pairId,
      lane: 'left',
      x: -2.45,
      z,
      width: 4.5,
      kind: 'squad',
      value: 5,
      baseValue: 5,
      isMultiplier: false,
      shootProgress: 0,
      hitsRequiredPerStep: 5,
      passed: false,
      hitFlash: 0,
      movingAmp: 0,
      movingPhase: 0,
    },
    {
      id: sim.nextEntityId++,
      pairId,
      lane: 'right',
      x: 2.45,
      z,
      width: 4.5,
      kind: 'shots',
      value: 1,
      baseValue: 1,
      isMultiplier: false,
      shootProgress: 0,
      hitsRequiredPerStep: 9,
      passed: false,
      hitFlash: 0,
      movingAmp: 0,
      movingPhase: 0,
    },
  );
}

function spawnOpeningWave(sim: GameSimulation): void {
  const positions = [
    { x: 0.0, z: -15.5 },
    { x: -1.7, z: -18.5 },
    { x: 1.8, z: -19.5 },
    { x: -1.2, z: -36 },
    { x: 1.5, z: -39 },
  ];
  for (const p of positions) {
    const enemy = createEnemy(sim, 'swarmer', p.x, p.z, false);
    if (p.z > -22) {
      enemy.hp = 12;
      enemy.maxHp = 12;
      enemy.vz = 4.8;
    }
    sim.enemies.push(enemy);
  }
}

export function spawnGatePair(sim: GameSimulation, z = SPAWN_Z): void {
  const pairId = sim.nextPairId++;
  const stage = sim.bossesDefeated;
  const early = sim.gatesPassed < 3;

  const offerWeapon = sim.gatesPassed > 0 && sim.gatesPassed % 4 === 2;
  const makeGate = (
    lane: 'left' | 'right',
    forcePositive: boolean,
    isWeaponSlot: boolean,
    corruptChance = 0,
  ): GateEntity => {
    const x = lane === 'left' ? -2.45 : 2.45;
    if (isWeaponSlot) {
      const candidates = WEAPON_LIST.filter((w) => w !== sim.primaryWeapon);
      const weaponId = randChoice(sim, candidates);
      return {
        id: sim.nextEntityId++,
        pairId,
        lane,
        x,
        z,
        width: 4.5,
        kind: 'weapon',
        value: 1,
        baseValue: 1,
        isMultiplier: false,
        weaponId,
        shootProgress: 0,
        hitsRequiredPerStep: 12,
        passed: false,
        hitFlash: 0,
        movingAmp: 0,
        movingPhase: 0,
      };
    }

    const roll = nextRand(sim);
    let kind: GateKind = 'squad';
    let value = 4;
    let isMultiplier = false;
    let isCorrupted = false;
    let hitsRequired = 5;

    if (forcePositive) {
      // Late-game corrupted overclock gates: big reward, but sap 1 armor or 12% HP on entry!
      if (stage >= 2 && nextRand(sim) < corruptChance) {
        isCorrupted = true;
        if (roll < 0.45) {
          kind = 'power';
          value = 22;
        } else if (roll < 0.8) {
          kind = 'squad';
          value = 7;
        } else {
          kind = 'firerate';
          value = 18;
        }
        hitsRequired = 10;
      } else if (roll < 0.30) {
        kind = 'squad';
        value = Math.min(6, Math.round(3 + stage * 0.4 + nextRand(sim) * 2.5));
        hitsRequired = 6;
      } else if (roll < 0.50) {
        kind = 'power';
        value = Math.min(16, Math.round(8 + stage * 1.1 + nextRand(sim) * 6));
        hitsRequired = 6;
      } else if (roll < 0.68) {
        kind = 'firerate';
        value = Math.min(14, Math.round(7 + nextRand(sim) * 6));
        hitsRequired = 7;
      } else if (roll < 0.77 && sim.shotsCount < 4) {
        kind = 'shots';
        value = 1;
        hitsRequired = 13;
      } else if (roll < 0.88) {
        kind = 'hp';
        value = Math.round(16 + stage * 4);
        hitsRequired = 6;
      } else if (roll < 0.94) {
        kind = 'armor';
        value = 1;
        hitsRequired = 12;
      } else {
        kind = nextRand(sim) < 0.5 ? 'pierce' : 'bounce';
        value = 1;
        hitsRequired = 12;
      }
    } else {
      // Shootable red penalty gate requiring deliberate focus fire to flip!
      if (roll < 0.36) {
        kind = 'squad';
        value = -Math.min(14, Math.round(4 + nextRand(sim) * 4 + stage * 1.8));
        hitsRequired = 5;
      } else if (roll < 0.66) {
        kind = 'power';
        value = -Math.min(30, Math.round(12 + nextRand(sim) * 10 + stage * 2.5));
        hitsRequired = 5;
      } else if (roll < 0.84) {
        kind = 'firerate';
        value = -Math.min(26, Math.round(10 + nextRand(sim) * 9 + stage * 2.0));
        hitsRequired = 5;
      } else {
        kind = 'squad';
        value = -2; // ÷2 multiplier gate that flips into ×2
        isMultiplier = true;
        hitsRequired = 11;
      }
    }

    // Gate shot durability scales smoothly with fireRate + stage so late builds must truly commit!
    const rateScale = Math.max(1, (getEffectiveShotsPerSec(sim) * Math.sqrt(sim.shotsCount)) / 5.0);
    const stageDurability = 1 + stage * 0.24;
    const scaledHitsRequired = Math.max(
      hitsRequired,
      Math.round(hitsRequired * Math.pow(rateScale, 0.85) * stageDurability),
    );
    const movingChance = early ? 0 : Math.min(0.58, 0.18 + stage * 0.11);
    const movingAmp = stage >= 1 && nextRand(sim) < movingChance ? 0.9 + Math.min(0.45, stage * 0.1) : 0;

    return {
      id: sim.nextEntityId++,
      pairId,
      lane,
      x,
      z,
      width: 4.5,
      kind,
      value,
      baseValue: value,
      isMultiplier,
      isCorrupted,
      shootProgress: 0,
      hitsRequiredPerStep: scaledHitsRequired,
      passed: false,
      hitFlash: 0,
      movingAmp,
      movingPhase: nextRand(sim) * Math.PI * 2,
    };
  };

  if (offerWeapon) {
    const weaponOnLeft = nextRand(sim) < 0.5;
    sim.gates.push(
      makeGate('left', !weaponOnLeft, weaponOnLeft),
      makeGate('right', weaponOnLeft, !weaponOnLeft),
    );
  } else {
    const redOnLeft = nextRand(sim) < 0.5;
    // Stage 2+ escalates dual-red gauntlets up to 44% so you must focus-fire a chosen lane!
    const dualRed = stage >= 2 && nextRand(sim) < Math.min(0.44, 0.18 + (stage - 2) * 0.09);
    const bothPositive = !dualRed && early && nextRand(sim) < 0.45;
    const corruptChance = stage >= 2 ? Math.min(0.32, 0.12 + (stage - 2) * 0.06) : 0;
    sim.gates.push(
      makeGate('left', !dualRed && (bothPositive || !redOnLeft), false, corruptChance),
      makeGate('right', !dualRed && (bothPositive || redOnLeft), false, corruptChance),
    );
  }
}

export function createEnemy(
  sim: GameSimulation,
  archetype: EnemyArchetype,
  x: number,
  z: number,
  isElite: boolean,
): EnemyEntity {
  const stage = sim.bossesDefeated;
  const expStage = Math.pow(1.74, stage);
  const distFactor = 1 + sim.distance / 360;
  // Adaptive tension floor starts at Stage 1+ so strong builds face thrilling, meaty waves!
  const baselineDps = 130 * Math.pow(1.48, Math.max(0, stage));
  const adaptiveFactor =
    stage >= 1
      ? Math.max(1, Math.pow(estimatePlayerDps(sim) / baselineDps, 0.52))
      : 1;
  const stageScale = expStage * distFactor * adaptiveFactor;
  const speedScale = 1 + Math.min(0.76, stage * 0.12 + sim.distance / 2800);
  const eliteMult = isElite ? 2.5 + stage * 0.22 : 1;

  let baseHp = 22;
  let vz = 6.2;
  let radius = 0.68;

  switch (archetype) {
    case 'swarmer':
      baseHp = 19;
      vz = 7.5;
      radius = 0.62;
      break;
    case 'shield':
      baseHp = 74;
      vz = 4.6;
      radius = 0.94;
      break;
    case 'repair':
      baseHp = 42;
      vz = 5.0;
      radius = 0.72;
      break;
    case 'relay':
      baseHp = 64;
      vz = 3.9;
      radius = 0.88;
      break;
    case 'charger':
      baseHp = 46;
      vz = 6.3;
      radius = 0.78;
      break;
    case 'artillery':
      baseHp = 68;
      vz = 3.2;
      radius = 0.92;
      break;
    case 'barrel':
      baseHp = 20;
      vz = BASE_FORWARD_SPEED * 0.72;
      radius = 0.78;
      break;
  }

  const maxHp =
    archetype === 'barrel'
      ? Math.round(baseHp * Math.min(5.0, 1 + stage * 0.5))
      : Math.round(baseHp * stageScale * eliteMult);
  const finalVz = archetype === 'barrel' ? vz : vz * speedScale;
  const armorPlated =
    archetype !== 'barrel' &&
    ((isElite && stage >= 1) || (archetype === 'shield' && stage >= 2) || (archetype === 'artillery' && stage >= 3));

  return {
    id: sim.nextEntityId++,
    archetype,
    x: clamp(x, -PLAYER_CLAMP_X + 0.3, PLAYER_CLAMP_X - 0.3),
    z,
    vx: 0,
    vz: finalVz,
    hp: maxHp,
    maxHp,
    radius,
    lane: x < 0 ? 'left' : 'right',
    hitFlash: 0,
    dead: false,
    koTimer: 0,
    koVx: 0,
    koVz: 0,
    actionTimer: archetype === 'artillery' ? randRange(sim, 1.35, 2.0) : randRange(sim, 1.4, 2.5),
    telegraphTimer: 0,
    charging: false,
    isElite,
    armorPlated,
  };
}

function spawnWave(sim: GameSimulation): void {
  const stage = sim.bossesDefeated;
  const budget = Math.min(16, Math.round(3 + sim.distance / 92 + stage * 2.0));
  const laneSign = nextRand(sim) < 0.5 ? -1 : 1;
  const clusterX = laneSign * randRange(sim, 0.8, 3.2);
  // Stage 1+ introduces pincer formations, scaling up in Stage 2+ so both lanes demand active control!
  const isPincer = stage >= 1 && nextRand(sim) < Math.min(0.68, 0.22 + stage * 0.14);

  if (nextRand(sim) < 0.26) {
    sim.enemies.push(createEnemy(sim, 'barrel', clusterX, SPAWN_Z + 5, false));
  }

  let artilleryInWave = 0;
  const maxArtillery = stage >= 3 ? 2 : 1;

  for (let i = 0; i < budget; i++) {
    const roll = nextRand(sim);
    let arch: EnemyArchetype = 'swarmer';
    const specialistBoost = Math.min(0.24, stage * 0.055);
    if (
      (sim.distance > 140 || stage >= 1) &&
      artilleryInWave < maxArtillery &&
      roll > 0.91 - Math.min(0.08, stage * 0.025)
    ) {
      arch = 'artillery';
      artilleryInWave++;
    } else if (sim.distance > 42 && roll > 0.84 - specialistBoost * 0.65) {
      arch = 'charger';
    } else if (sim.distance > 75 && roll > 0.74 - specialistBoost * 0.8) {
      arch = 'repair';
    } else if (sim.distance > 105 && roll > 0.66 - specialistBoost) {
      arch = 'relay';
    } else if (sim.distance > 28 && roll > 0.52 - specialistBoost * 0.8) {
      arch = 'shield';
    }

    const waveCenter = isPincer && i % 2 === 1 ? -clusterX : clusterX;
    const spreadX = waveCenter + randRange(sim, -2.0, 2.0);
    const spreadZ = SPAWN_Z - i * 1.65 + randRange(sim, -1.1, 1.1);
    const eliteChance = Math.min(0.75, 0.24 + stage * 0.11);
    const isElite =
      (i === 0 || (stage >= 2 && i === 3) || (stage >= 4 && i === 6)) &&
      sim.distance > 60 &&
      nextRand(sim) < eliteChance;
    sim.enemies.push(createEnemy(sim, arch, spreadX, spreadZ, isElite));
  }
}

export function spawnBoss(sim: GameSimulation): void {
  const tier = sim.bossesDefeated + 1;
  const archetype = BOSS_ORDER[(tier - 1) % BOSS_ORDER.length];
  const baseHp = Math.round(920 * Math.pow(2.05, tier - 1) * (1 + (tier - 1) * 0.22));
  const estDps = estimatePlayerDps(sim);
  // Adaptive combat floor guarantees every Boss delivers a tense multi-phase 8.5s–16s showdown
  const targetFightSec = 8.5 + Math.min(8.0, (tier - 1) * 1.5);
  const maxHp = Math.round(Math.max(baseHp, estDps * targetFightSec));

  const boss: BossEntity = {
    id: sim.nextEntityId++,
    archetype,
    tier,
    x: 0,
    targetX: 0,
    z: -48,
    hp: maxHp,
    maxHp,
    phase2: false,
    enrageFlash: 0,
    coreOpen: false,
    coreTimer: 2.8,
    attackTimer: Math.max(1.45, 2.4 - tier * 0.14),
    hitFlash: 0,
    coreHitFlash: 0,
    dpsWindowAccum: 0,
    dpsWindowTimer: 1.0,
    dead: false,
    koTimer: 0,
    dangerZones: [],
  };
  sim.boss = boss;
  sim.bossWarningTimer = 2.4;
  sim.events.push({ type: 'boss_spawn', x: 0, z: -26, value: tier, heavy: true });
}

export function generateDraftCards(sim: GameSimulation): DraftCard[] {
  const pool: DraftCard[] = [];

  const unfused = WEAPON_LIST.filter((w) => w !== sim.primaryWeapon && !sim.fusedWeapons.includes(w));
  const weaponPick = unfused.length > 0 ? randChoice(sim, unfused) : randChoice(sim, WEAPON_LIST);
  pool.push({
    id: `card-${sim.nextEntityId++}`,
    kind: 'weapon_fusion',
    weaponId: weaponPick,
    rarity: 'epic',
    value: 1,
  });

  if (sim.supportMaxCooldown > 11) {
    pool.push({
      id: `card-${sim.nextEntityId++}`,
      kind: 'support_cd',
      rarity: 'rare',
      value: 2,
    });
  }

  pool.push(
    { id: `card-${sim.nextEntityId++}`, kind: 'auto_airraid', rarity: 'epic', value: 1 },
    { id: `card-${sim.nextEntityId++}`, kind: 'pierce', rarity: 'rare', value: 1 },
    { id: `card-${sim.nextEntityId++}`, kind: 'bounce', rarity: 'rare', value: 1 },
    { id: `card-${sim.nextEntityId++}`, kind: 'armor_pack', rarity: 'common', value: 2 },
    { id: `card-${sim.nextEntityId++}`, kind: 'overdrive_heal', rarity: 'rare', value: 1 },
    { id: `card-${sim.nextEntityId++}`, kind: 'crit_core', rarity: 'rare', value: 25 },
    { id: `card-${sim.nextEntityId++}`, kind: 'squad_drop', rarity: 'common', value: Math.min(8, 5 + sim.bossesDefeated) },
    { id: `card-${sim.nextEntityId++}`, kind: 'power_surge', rarity: 'common', value: 20 },
    { id: `card-${sim.nextEntityId++}`, kind: 'rapid_core', rarity: 'common', value: 15 },
  );

  const chosen: DraftCard[] = [];
  const available = [...pool];
  while (chosen.length < 3 && available.length > 0) {
    const idx = Math.floor(nextRand(sim) * available.length);
    chosen.push(available.splice(idx, 1)[0]);
  }
  return chosen;
}

export function applyDraftCard(sim: GameSimulation, cardIndex: number): boolean {
  if (sim.phase !== 'draft') return false;
  const card = sim.draftCards[cardIndex];
  if (!card) return false;

  const track = (key: string) => {
    sim.upgradeCounts[key] = (sim.upgradeCounts[key] ?? 0) + 1;
  };

  switch (card.kind) {
    case 'weapon_fusion': {
      const wid = card.weaponId ?? 'ion_beam';
      if (wid !== sim.primaryWeapon && !sim.fusedWeapons.includes(wid)) {
        sim.fusedWeapons.push(wid);
      }
      sim.weaponLevel += 1;
      sim.powerMult = applyDiminishedPower(sim.powerMult, 0.08);
      track(`weapon_${wid}`);
      break;
    }
    case 'support_cd':
      sim.supportMaxCooldown = Math.max(10, sim.supportMaxCooldown - card.value);
      sim.supportLevel += 1;
      sim.supportEnergy = clamp(sim.supportEnergy + 28, 0, 100);
      track('support_cd');
      break;
    case 'auto_airraid':
      sim.autoAirRaidLevel = Math.min(3, sim.autoAirRaidLevel + 1);
      sim.autoAirRaidTimer = Math.min(sim.autoAirRaidTimer, 3.0);
      track('auto_airraid');
      break;
    case 'pierce':
      sim.pierceCount = Math.min(2, sim.pierceCount + card.value);
      track('pierce');
      break;
    case 'bounce':
      sim.bounceCount = Math.min(2, sim.bounceCount + card.value);
      track('bounce');
      break;
    case 'armor_pack':
      sim.armor = Math.min(sim.maxArmor, sim.armor + card.value);
      sim.hp = Math.min(sim.maxHp, Math.round(sim.hp + sim.maxHp * 0.2));
      track('armor_pack');
      break;
    case 'overdrive_heal':
      sim.overdriveHealLevel = Math.min(3, sim.overdriveHealLevel + 1);
      sim.hp = Math.min(sim.maxHp, Math.round(sim.hp + sim.maxHp * 0.14));
      track('overdrive_heal');
      break;
    case 'crit_core':
      sim.critCoreBonus = Math.min(0.65, sim.critCoreBonus + card.value / 100);
      track('crit_core');
      break;
    case 'squad_drop':
      recruitSquad(sim, Math.min(8, card.value));
      track('squad_drop');
      break;
    case 'power_surge':
      sim.powerMult = applyDiminishedPower(sim.powerMult, card.value / 100);
      track('power_surge');
      break;
    case 'rapid_core':
      sim.fireRateMult = applyDiminishedFireRate(sim.fireRateMult, card.value / 100);
      sim.rangeMeters = Math.min(36, sim.rangeMeters + 2);
      track('rapid_core');
      break;
  }

  sim.biomeIndex = (sim.startBiomeIndex + sim.bossesDefeated) % BIOMES.length;
  sim.biome = BIOMES[sim.biomeIndex].id;
  sim.stageHazardTimer = 5.0;
  sim.threatLevel = computeThreatLevel(sim.bossesDefeated, sim.distance);
  sim.draftCards = [];
  sim.phase = 'playing';
  sim.overdriveTimer = Math.max(sim.overdriveTimer, 1.8);
  sim.events.push({ type: 'overdrive', x: sim.playerX, z: PLAYER_Z, label: 'EVOLVED!' });
  return true;
}

export function rerollDraft(
  sim: GameSimulation,
  availableCredits: number,
): { rerolled: boolean; costPaid: number } {
  if (sim.phase !== 'draft') return { rerolled: false, costPaid: 0 };
  if (sim.freeRerolls > 0) {
    sim.freeRerolls -= 1;
    sim.draftCards = generateDraftCards(sim);
    return { rerolled: true, costPaid: 0 };
  }
  if (availableCredits < sim.rerollCost) {
    return { rerolled: false, costPaid: 0 };
  }
  const cost = sim.rerollCost;
  sim.rerollCost += 15;
  sim.draftCards = generateDraftCards(sim);
  return { rerolled: true, costPaid: cost };
}

function recruitSquad(sim: GameSimulation, delta: number): void {
  if (delta > 0) {
    sim.everRecruited = true;
    sim.totalRecruited += delta;
    sim.squadCount = clamp(sim.squadCount + delta, 0, MAX_VISIBLE_SQUAD);
    sim.squadRank = Math.min(5, 1 + Math.floor(sim.totalRecruited / 18));
    sim.peakSquad = Math.max(sim.peakSquad, sim.squadCount);
  } else if (delta < 0) {
    const lost = Math.min(sim.squadCount, Math.abs(delta));
    sim.squadCount = Math.max(0, sim.squadCount - lost);
    if (lost > 0) {
      sim.events.push({ type: 'squad_loss', x: sim.playerX, z: PLAYER_Z + 1.1, value: lost });
    }
  }
}

export function shootGate(sim: GameSimulation, gate: GateEntity, power: number): void {
  gate.hitFlash = 0.1;
  if (gate.kind === 'weapon') return;

  const wasNegative = gate.value < 0;
  // Positive gates & corrupted gates require heavier sustained focus fire to upgrade further
  const progressFactor = gate.isCorrupted ? 0.5 : wasNegative ? 1 : 0.55;
  gate.shootProgress += (power * progressFactor) / gate.hitsRequiredPerStep;

  if (gate.shootProgress >= 1) {
    const steps = Math.floor(gate.shootProgress);
    gate.shootProgress -= steps;

    if (gate.isMultiplier) {
      if (gate.value < 0) {
        gate.value = 2; // Flipped from ÷2 to ×2!
      } else {
        gate.value = Math.min(2, gate.value);
      }
    } else {
      const stepAmt =
        gate.kind === 'power' || gate.kind === 'firerate'
          ? 2
          : gate.kind === 'hp'
            ? 4
            : 1;
      gate.value += steps * stepAmt;
      if (gate.value === 0) gate.value = stepAmt;
      const cap =
        gate.kind === 'shots' || gate.kind === 'armor' || gate.kind === 'pierce' || gate.kind === 'bounce'
          ? 2
          : gate.kind === 'squad'
            ? 8
            : 24;
      gate.value = Math.min(cap, gate.value);
    }

    if (wasNegative && gate.value > 0) {
      sim.events.push({
        type: 'gate_flip',
        x: gate.x,
        z: gate.z,
        value: gate.value,
        label: 'FLIP!',
        heavy: true,
      });
      sim.score += 250 * getComboMultiplier(sim.combo);
      sim.cameraTrauma = Math.min(1, sim.cameraTrauma + 0.18);
    } else {
      sim.events.push({ type: 'gate_hit', x: gate.x, z: gate.z, value: gate.value });
    }
  } else {
    sim.events.push({ type: 'gate_hit', x: gate.x, z: gate.z });
  }
}

export function applyGatePass(sim: GameSimulation, gate: GateEntity): void {
  gate.passed = true;
  for (const other of sim.gates) {
    if (other.pairId === gate.pairId) {
      other.passed = true;
    }
  }

  sim.gatesPassed += 1;
  const isPositive = gate.kind === 'weapon' || gate.value > 0;
  const wasFlipped = gate.baseValue < 0 && gate.value > 0;

  if (isPositive) {
    sim.combo += wasFlipped ? 3 : 1;
    sim.maxCombo = Math.max(sim.maxCombo, sim.combo);
    sim.perfectGates += 1;
    const scoreBiomeMult =
      sim.biome === 'orbital' ? 1.25 : sim.biome === 'mountain' ? 1.2 : 1.0;
    const creditBonus = sim.biome === 'mountain' ? 1 : 0;
    sim.creditsEarned += (wasFlipped ? 4 : 2) + creditBonus;
    sim.score += Math.round((wasFlipped ? 600 : 250) * getComboMultiplier(sim.combo) * scoreBiomeMult);
    const chargeScale = Math.max(0.55, 1 - sim.bossesDefeated * 0.08);
    const villageBonus = sim.biome === 'village' && wasFlipped ? 12 : 0;
    sim.supportEnergy = clamp(
      sim.supportEnergy + (wasFlipped ? 11 : 5) * chargeScale + villageBonus,
      0,
      100,
    );
    if (sim.biome === 'village' && wasFlipped) {
      sim.hp = Math.min(sim.maxHp, sim.hp + 6);
    }

    if (sim.gatesPassed <= 3 || wasFlipped) {
      triggerOverdrive(sim, wasFlipped ? 2.1 : 1.4);
    }

    // Corrupted overclock gate tradeoff: massive bonus, drains 1 armor or 12% HP!
    if (gate.isCorrupted) {
      if (sim.armor > 0) {
        sim.armor -= 1;
        sim.events.push({ type: 'armor_break', x: sim.playerX, z: PLAYER_Z, heavy: true });
      } else {
        const drain = Math.max(8, Math.round(sim.maxHp * 0.12));
        sim.hp = Math.max(1, sim.hp - drain);
        sim.events.push({ type: 'player_hurt', x: sim.playerX, z: PLAYER_Z, value: drain });
      }
    }

    if (!sim.everRecruited && sim.perfectGates % 7 === 0) {
      sim.armor = Math.min(sim.maxArmor, sim.armor + 1);
    }
  } else {
    sim.combo = 0;
  }

  let label = '';
  switch (gate.kind) {
    case 'squad': {
      if (gate.isMultiplier) {
        if (gate.value > 0) {
          const added = Math.min(8, Math.max(2, Math.round(sim.squadCount * 0.55)));
          recruitSquad(sim, added);
          label = `×${gate.value} SQUAD`;
        } else {
          const loss = Math.ceil(sim.squadCount / 2);
          recruitSquad(sim, -loss);
          label = `÷2 SQUAD`;
        }
      } else {
        recruitSquad(sim, gate.value);
        label = `${gate.value > 0 ? '+' : ''}${gate.value} SQUAD`;
      }
      break;
    }
    case 'shots':
      sim.shotsCount = clamp(sim.shotsCount + gate.value, 1, 4);
      label = `${gate.value > 0 ? '+' : ''}${gate.value} SHOTS`;
      break;
    case 'power':
      sim.powerMult = applyDiminishedPower(sim.powerMult, gate.value / 100);
      label = `${gate.value > 0 ? '+' : ''}${gate.value}% PWR`;
      break;
    case 'firerate':
      sim.fireRateMult = applyDiminishedFireRate(sim.fireRateMult, gate.value / 100);
      label = `${gate.value > 0 ? '+' : ''}${gate.value}% RATE`;
      break;
    case 'range':
      sim.rangeMeters = clamp(sim.rangeMeters + gate.value, 14, 36);
      label = `+${gate.value}m RNG`;
      break;
    case 'hp':
      if (gate.value > 0) {
        const hpCap = Math.round(sim.baseMaxHp * 2.2);
        sim.maxHp = Math.min(hpCap, sim.maxHp + Math.round(gate.value * 0.28));
        sim.hp = Math.min(sim.maxHp, sim.hp + gate.value);
      } else {
        applyPlayerDamage(sim, Math.abs(gate.value), false);
      }
      label = `${gate.value > 0 ? '+' : ''}${gate.value} HP`;
      break;
    case 'armor':
      sim.armor = clamp(sim.armor + gate.value, 0, sim.maxArmor);
      label = `+${gate.value} ARMOR`;
      break;
    case 'pierce':
      sim.pierceCount = Math.min(2, sim.pierceCount + gate.value);
      label = `+${gate.value} PIERCE`;
      break;
    case 'bounce':
      sim.bounceCount = Math.min(2, sim.bounceCount + gate.value);
      label = `+${gate.value} BOUNCE`;
      break;
    case 'weapon': {
      const wid = gate.weaponId ?? 'nova_shotgun';
      if (sim.primaryWeapon === 'blue_falcon' && sim.weaponLevel === 1) {
        sim.primaryWeapon = wid;
      } else if (wid !== sim.primaryWeapon && !sim.fusedWeapons.includes(wid)) {
        sim.fusedWeapons.push(wid);
      }
      sim.weaponLevel += 1;
      sim.powerMult = applyDiminishedPower(sim.powerMult, 0.06);
      label = wid.toUpperCase();
      break;
    }
  }

  sim.events.push({
    type: 'gate_pass',
    x: gate.x,
    z: PLAYER_Z,
    value: gate.value,
    label,
    color: gate.isCorrupted ? '#f59e0b' : isPositive ? '#38bdf8' : '#ef4444',
    heavy: wasFlipped || gate.kind === 'weapon' || Boolean(gate.isCorrupted),
  });
}

function triggerOverdrive(sim: GameSimulation, duration: number): void {
  const extra = sim.overdriveHealLevel * 0.3 + (sim.biome === 'harbor' ? 0.5 : 0);
  sim.overdriveTimer = Math.max(sim.overdriveTimer, duration + extra);
  if (sim.overdriveHealLevel > 0 && sim.overdriveHealCooldown <= 0) {
    sim.overdriveHealCooldown = 3.2;
    sim.hp = Math.min(sim.maxHp, Math.round(sim.hp + (sim.maxHp - sim.hp) * 0.04 * sim.overdriveHealLevel));
  }
  sim.events.push({ type: 'overdrive', x: sim.playerX, z: PLAYER_Z });
}

export function triggerSupportStrike(sim: GameSimulation): boolean {
  if (sim.phase !== 'playing') return false;
  if (sim.supportEnergy < 100 || sim.supportCooldown > 0) return false;

  sim.supportEnergy = 0;
  sim.supportCooldown = sim.supportMaxCooldown;
  sim.supportJetTimer = 1.8;
  sim.hitstopTimer = 0.055;
  sim.cameraTrauma = Math.min(1, sim.cameraTrauma + 0.65);

  const strikeDmg = Math.round(
    (125 + sim.bossesDefeated * 75) * Math.min(2.6, sim.powerMult) * (1 + sim.supportLevel * 0.16),
  );
  for (const e of sim.enemies) {
    if (!e.dead && e.z > SPAWN_Z && e.z < PLAYER_Z + 4) {
      damageEnemy(sim, e, strikeDmg, true);
    }
  }
  // Clear incoming enemy orbs on strike, while boss damage is capped at 14% maxHp so bosses stay dramatic
  sim.enemyHazards = sim.enemyHazards.filter((h) => h.kind !== 'orb');

  if (sim.boss && !sim.boss.dead) {
    const bossStrike = Math.min(strikeDmg * 1.25, sim.boss.maxHp * 0.14);
    damageBoss(sim, bossStrike, true, true);
  }
  sim.supportEnergy = 0;
  sim.leftPressure = Math.max(0, sim.leftPressure - 4);
  sim.rightPressure = Math.max(0, sim.rightPressure - 4);
  if (sim.breachSide) {
    sim.breachSide = null;
    sim.breachTimer = 0;
  }

  sim.events.push({
    type: 'support_strike',
    x: 0,
    z: -16,
    value: strikeDmg,
    heavy: true,
  });
  return true;
}

export function applyPlayerDamage(
  sim: GameSimulation,
  rawAmount: number,
  isHeavyDanger: boolean,
  previousBest = 0,
): void {
  if (sim.phase !== 'playing' || sim.invulnTimer > 0) return;

  // Armor absorbs hits first, with Stage 2+ heavy-danger chip bleed & Tier 4+ double-shatter!
  const armorCost = isHeavyDanger && sim.bossesDefeated >= 3 ? 2 : 1;
  if (sim.armor > 0) {
    sim.armor = Math.max(0, sim.armor - armorCost);
    sim.invulnTimer = 0.48;
    sim.hitstopTimer = 0.04;
    sim.cameraTrauma = Math.min(1, sim.cameraTrauma + 0.45);
    sim.events.push({ type: 'armor_break', x: sim.playerX, z: PLAYER_Z, heavy: true });

    // Heavy strikes in Stage 2+ bleed 22% chip damage + 1 squad casualty even through Armor
    if (isHeavyDanger && sim.bossesDefeated >= 2) {
      const chip = Math.max(5, Math.round(rawAmount * 0.22));
      sim.hp = Math.max(0, sim.hp - chip);
      if (sim.squadCount > 0) recruitSquad(sim, -1);
      if (sim.hp <= 0) finalizeGameOver(sim, previousBest);
    }
    return;
  }

  // Squad shares a modest portion of incoming damage (max 30% mitigation), while suffering attrition on heavy hits
  const squadMitigation = sim.squadCount > 0 ? Math.max(0.7, 1 - sim.squadCount * 0.015) : 1;
  let finalDmg = Math.max(5, Math.round(rawAmount * squadMitigation));
  if (!sim.everRecruited && !isHeavyDanger) {
    finalDmg = Math.min(finalDmg, Math.ceil(sim.maxHp * 0.78));
  }

  sim.hp = Math.max(0, sim.hp - finalDmg);
  sim.combo = Math.floor(sim.combo * 0.5);
  sim.invulnTimer = 0.42;
  sim.hitstopTimer = 0.045;
  sim.cameraTrauma = Math.min(1, sim.cameraTrauma + 0.55);

  // Squad attrition: heavy danger knocks out 1-2 troopers, keeping recruitment meaningful late-game
  if (sim.squadCount > 0 && rawAmount >= 14) {
    const squadLoss = isHeavyDanger && sim.bossesDefeated >= 2 ? 2 : 1;
    recruitSquad(sim, -squadLoss);
  }

  sim.events.push({
    type: 'player_hurt',
    x: sim.playerX,
    z: PLAYER_Z,
    value: finalDmg,
    heavy: true,
  });

  if (sim.hp <= 0) {
    finalizeGameOver(sim, previousBest);
  }
}

export function finalizeGameOver(sim: GameSimulation, previousBest: number): void {
  sim.phase = 'gameover';
  const finalCredits = Math.max(
    10,
    sim.creditsEarned + Math.floor(sim.totalKills / 6) + sim.bossesDefeated * 28,
  );
  sim.creditsEarned = finalCredits;
  sim.runStats = {
    score: Math.round(sim.score),
    bestScore: Math.max(previousBest, Math.round(sim.score)),
    isNewBest: Math.round(sim.score) > previousBest,
    distance: Math.round(sim.distance),
    bossesDefeated: sim.bossesDefeated,
    threatLevel: sim.threatLevel,
    totalKills: sim.totalKills,
    perfectGates: sim.perfectGates,
    creditsEarned: finalCredits,
    weaponId: sim.primaryWeapon,
    biome: sim.biome,
    maxCombo: sim.maxCombo,
    peakSquad: sim.peakSquad,
  };
}

function fireVolley(sim: GameSimulation): void {
  const activeWeapons: WeaponId[] = [sim.primaryWeapon];
  if (sim.fusedWeapons.length > 0) {
    const fused = sim.fusedWeapons[sim.fusionCycleIndex % sim.fusedWeapons.length];
    activeWeapons.push(fused);
    sim.fusionCycleIndex += 1;
  }

  const squadMult = getSquadFireBonus(sim);
  const odDamage = sim.overdriveTimer > 0 ? 1.18 : 1;
  const earlyPierce = sim.gatesPassed < 3 ? 1 : 0;
  const streamEff = getStreamEfficiency(sim.shotsCount);

  for (let wi = 0; wi < activeWeapons.length; wi++) {
    const wid = activeWeapons[wi];
    const spec = WEAPONS[wid];
    const isSecondary = wi > 0;
    const totalStreams = isSecondary ? Math.max(1, Math.floor(sim.shotsCount * 0.45)) : sim.shotsCount;
    const weaponLevelBonus = getWeaponLevelBonus(sim.weaponLevel);
    const perShotDamage =
      (12 + weaponLevelBonus) *
      spec.damageMult *
      sim.powerMult *
      squadMult *
      odDamage *
      streamEff *
      (isSecondary ? 0.5 : 1);

    for (let s = 0; s < totalStreams; s++) {
      const lateralOffset = totalStreams === 1 ? 0 : (s - (totalStreams - 1) / 2) * 0.36;
      for (let p = 0; p < spec.pellets; p++) {
        const pelletAngle =
          spec.pellets === 1
            ? (nextRand(sim) - 0.5) * spec.spreadRad
            : ((p / (spec.pellets - 1)) - 0.5) * spec.spreadRad;

        const projSpeed = spec.projectileSpeed * (sim.biome === 'meadow' ? 1.2 : 1.0);
        const proj: ProjectileEntity = {
          id: sim.nextEntityId++,
          x: clamp(sim.playerX + lateralOffset, -PLAYER_CLAMP_X, PLAYER_CLAMP_X),
          y: 0.95,
          z: PLAYER_Z - 1.1,
          vx: Math.sin(pelletAngle) * projSpeed,
          vz: -Math.cos(pelletAngle) * projSpeed,
          damage: perShotDamage / spec.pellets,
          weaponId: wid,
          pierceLeft: spec.basePierce + sim.pierceCount + earlyPierce,
          bounceLeft: spec.baseBounce + sim.bounceCount,
          life: 1.5,
          maxRangeZ: sim.rangeMeters + 12,
          originZ: PLAYER_Z - 1.1,
          homing: Boolean(spec.homing),
          hitIds: [],
        };
        sim.projectiles.push(proj);
      }
    }
  }

  sim.events.push({
    type: 'shot',
    x: sim.playerX,
    z: PLAYER_Z - 1.0,
    weaponId: sim.primaryWeapon,
  });
}

function damageEnemy(
  sim: GameSimulation,
  enemy: EnemyEntity,
  rawDmg: number,
  ignoreShield = false,
  isPiercing = false,
): void {
  if (enemy.dead) return;
  let dmg = rawDmg;
  if (enemy.archetype === 'shield' && !ignoreShield) {
    const shieldResist = sim.bossesDefeated >= 3 ? 0.42 : 0.52;
    dmg *= shieldResist;
  }
  if (enemy.armorPlated && !ignoreShield && !isPiercing) {
    dmg *= 0.68;
  }
  enemy.hp -= dmg;
  enemy.hitFlash = 0.08;

  if (enemy.hp <= 0) {
    enemy.dead = true;
    enemy.koTimer = 0.34;
    enemy.koVx = (enemy.x - sim.playerX) * 1.4 + (nextRand(sim) - 0.5) * 3.5;
    enemy.koVz = -7.5;

    if (enemy.archetype === 'barrel') {
      detonateBarrel(sim, enemy);
      return;
    }

    sim.totalKills += 1;
    sim.killsInCycle += 1;
    sim.combo += 1;
    sim.maxCombo = Math.max(sim.maxCombo, sim.combo);
    const mult = getComboMultiplier(sim.combo);
    const basePts = enemy.isElite
      ? 350
      : enemy.archetype === 'artillery' || enemy.archetype === 'shield' || enemy.archetype === 'relay'
        ? 210
        : 100;
    const biomeScoreMult =
      sim.biome === 'orbital' ? 1.25 : sim.biome === 'mountain' ? 1.2 : 1.0;
    sim.score += Math.round(basePts * mult * biomeScoreMult);
    const energyGain = (enemy.isElite ? 5.2 : 1.9) * Math.max(0.55, 1 - sim.bossesDefeated * 0.08);
    sim.supportEnergy = clamp(sim.supportEnergy + energyGain, 0, 100);

    const relief = enemy.isElite ? 3 : 1;
    if (enemy.lane === 'left') {
      sim.leftPressure = Math.max(0, sim.leftPressure - relief);
    } else {
      sim.rightPressure = Math.max(0, sim.rightPressure - relief);
    }

    if (sim.breachSide === enemy.lane) {
      sim.breachKills += enemy.isElite ? 3 : 1;
      if (sim.breachKills >= 3) {
        clearBreach(sim);
      }
    }

    if (sim.killsInCycle >= KILLS_PER_CLEAR) {
      sim.killsInCycle -= KILLS_PER_CLEAR;
      sim.creditsEarned += 4;
      triggerOverdrive(sim, 1.65);
      sim.events.push({ type: 'field_clear', x: sim.playerX, z: PLAYER_Z - 4, heavy: true });
    }

    if (enemy.isElite && nextRand(sim) < 0.36) {
      sim.pickups.push({
        id: sim.nextEntityId++,
        kind: 'star_core',
        x: enemy.x,
        z: enemy.z,
        collected: false,
      });
    }

    sim.events.push({
      type: 'enemy_kill',
      x: enemy.x,
      z: enemy.z,
      value: basePts * mult,
      heavy: enemy.isElite || enemy.archetype === 'artillery',
    });
  } else {
    sim.events.push({ type: 'enemy_hit', x: enemy.x, z: enemy.z, value: Math.round(dmg) });
  }
}

function detonateBarrel(sim: GameSimulation, barrel: EnemyEntity): void {
  const blastRadius = 5.4;
  const blastDmg = Math.round((85 + sim.bossesDefeated * 45) * Math.min(2.6, sim.powerMult));
  sim.hitstopTimer = Math.max(sim.hitstopTimer, 0.035);
  sim.cameraTrauma = Math.min(1, sim.cameraTrauma + 0.38);
  sim.events.push({
    type: 'barrel_explode',
    x: barrel.x,
    z: barrel.z,
    value: blastDmg,
    heavy: true,
  });

  for (const other of sim.enemies) {
    if (other.dead || other.id === barrel.id) continue;
    const dx = other.x - barrel.x;
    const dz = other.z - barrel.z;
    if (dx * dx + dz * dz <= blastRadius * blastRadius) {
      damageEnemy(sim, other, blastDmg, true);
    }
  }
  if (sim.boss && !sim.boss.dead) {
    const dx = sim.boss.x - barrel.x;
    const dz = sim.boss.z - barrel.z;
    if (dx * dx + dz * dz <= (blastRadius + 3) * (blastRadius + 3)) {
      damageBoss(sim, blastDmg, false);
    }
  }
}

function damageBoss(
  sim: GameSimulation,
  rawDmg: number,
  hitCore: boolean,
  bypassDampener = false,
): void {
  const boss = sim.boss;
  if (!boss || boss.dead) return;
  const critMult = hitCore && boss.coreOpen ? 1.65 + sim.critCoreBonus : 1.0;
  let dmg = rawDmg * critMult;

  // Anti-Melt Adaptive Armor Membrane: caps single-second burst to keep Boss fights tactical & dramatic!
  // Core Exposed raises the ceiling significantly (+55%) to reward active weakpoint tracking!
  if (!bypassDampener) {
    const softCapPerSec = boss.maxHp * (boss.coreOpen && hitCore ? 0.20 : 0.13);
    if (boss.dpsWindowAccum >= softCapPerSec) {
      dmg *= 0.22;
    } else if (boss.dpsWindowAccum + dmg > softCapPerSec) {
      const under = softCapPerSec - boss.dpsWindowAccum;
      const over = dmg - under;
      dmg = under + over * 0.22;
    }
    boss.dpsWindowAccum += dmg;
  }

  boss.hp -= dmg;
  boss.hitFlash = 0.07;
  if (hitCore && boss.coreOpen) {
    boss.coreHitFlash = 0.12;
    sim.events.push({ type: 'boss_crit', x: boss.x, z: boss.z, value: Math.round(dmg) });
  } else {
    sim.events.push({ type: 'enemy_hit', x: boss.x, z: boss.z, value: Math.round(dmg) });
  }

  // Trigger dramatic Phase 2 Enrage at <= 50% HP!
  if (!boss.phase2 && boss.hp > 0 && boss.hp <= boss.maxHp * 0.5) {
    boss.phase2 = true;
    boss.enrageFlash = 0.6;
    boss.attackTimer = Math.min(boss.attackTimer, 0.9);
    sim.cameraTrauma = Math.min(1, sim.cameraTrauma + 0.65);
    sim.hitstopTimer = Math.max(sim.hitstopTimer, 0.06);
    sim.events.push({
      type: 'boss_enrage',
      x: boss.x,
      z: boss.z,
      value: boss.tier,
      heavy: true,
    });
  }

  sim.supportEnergy = clamp(sim.supportEnergy + 0.28, 0, 100);

  if (boss.hp <= 0) {
    boss.hp = 0;
    boss.dead = true;
    boss.koTimer = 1.0;
    boss.dangerZones = [];

    sim.bossesDefeated += 1;
    sim.threatLevel = computeThreatLevel(sim.bossesDefeated, sim.distance);
    sim.creditsEarned += 22 + sim.bossesDefeated * 7;
    sim.score += (3500 + sim.bossesDefeated * 2000) * getComboMultiplier(sim.combo);
    sim.nextBossDistance = sim.distance + 235 + sim.bossesDefeated * 38;
    sim.hitstopTimer = 0.075;
    sim.cameraTrauma = 0.9;

    sim.hp = Math.min(sim.maxHp, Math.round(sim.hp + sim.maxHp * 0.15));
    sim.supportEnergy = Math.max(sim.supportEnergy, 70);
    sim.supportCooldown = Math.min(sim.supportCooldown, 4);

    sim.pickups.push({
      id: sim.nextEntityId++,
      kind: 'boss_chest',
      x: clamp(boss.x, -2.5, 2.5),
      z: Math.max(-22, boss.z),
      collected: false,
    });

    sim.events.push({
      type: 'boss_kill',
      x: boss.x,
      z: boss.z,
      value: sim.bossesDefeated,
      heavy: true,
    });
  }
}

function clearBreach(sim: GameSimulation): void {
  if (sim.breachSide === 'left') sim.leftPressure = 0;
  if (sim.breachSide === 'right') sim.rightPressure = 0;
  sim.breachSide = null;
  sim.breachTimer = 0;
  sim.breachHoldSec = 0;
  sim.breachKills = 0;
  sim.events.push({ type: 'breach_clear', x: sim.playerX, z: PLAYER_Z });
}

function spawnBossSignatureAttack(sim: GameSimulation, b: BossEntity): void {
  const windup = Math.max(0.68, 1.05 - (b.tier - 1) * 0.06 - (b.phase2 ? 0.1 : 0));
  const laserX = clamp(sim.playerX + randRange(sim, -0.45, 0.45), -3.2, 3.2);

  // Primary archetype signature pattern
  if (b.archetype === 'aegis' || (b.archetype === 'hyperion' && b.phase2)) {
    // Sweeping Orbital Rail-Beam (sweeps smoothly across the bridge!)
    const startLeft = sim.playerX >= 0;
    const startX = startLeft ? -3.6 : 3.6;
    const sweepSpeed = (startLeft ? 1 : -1) * (4.4 + b.tier * 0.4);
    b.dangerZones.push({
      id: sim.nextEntityId++,
      x: startX,
      vx: sweepSpeed,
      width: 2.25,
      zStart: b.z + 2,
      zEnd: PLAYER_Z + 3,
      windup: windup + 0.1,
      maxWindup: windup + 0.1,
      activeTimer: 1.35,
      triggered: false,
      hitPlayer: false,
      kind: 'sweep',
    });
  } else {
    b.dangerZones.push({
      id: sim.nextEntityId++,
      x: laserX,
      vx: 0,
      width: Math.min(3.45, 2.95 + (b.tier - 1) * 0.12),
      zStart: b.z + 2,
      zEnd: PLAYER_Z + 3,
      windup,
      maxWindup: windup,
      activeTimer: 0.36,
      triggered: false,
      hitPlayer: false,
      kind: nextRand(sim) < 0.65 ? 'laser' : 'missile',
    });
  }

  // Tier 2+ OR Phase 2 Enrage: add offset secondary hazard leaving a skill-based safe corridor!
  if (b.tier >= 2 || b.phase2) {
    const secondX = laserX >= 0 ? -2.95 : 2.95;
    b.dangerZones.push({
      id: sim.nextEntityId++,
      x: secondX,
      vx: 0,
      width: 2.35,
      zStart: b.z + 2,
      zEnd: PLAYER_Z + 3,
      windup: windup + 0.2,
      maxWindup: windup + 0.2,
      activeTimer: 0.36,
      triggered: false,
      hitPlayer: false,
      kind: 'missile',
    });
  }

  // Pyro / Hyperion / Phase-2 Bosses drop staggered Plasma Mortar rings onto the player's lane!
  if (b.archetype === 'pyro' || b.archetype === 'hyperion' || b.phase2) {
    const mortarCount = b.phase2 ? 2 : 1;
    for (let m = 0; m < mortarCount; m++) {
      const mx = clamp(sim.playerX + (m === 0 ? 0 : (sim.playerX > 0 ? -2.8 : 2.8)), -3.7, 3.7);
      sim.enemyHazards.push({
        id: sim.nextEntityId++,
        kind: 'mortar',
        x: mx,
        z: PLAYER_Z + (m * 0.4 - 0.2),
        vx: 0,
        vz: 0,
        radius: 1.55,
        windup: 1.05 + m * 0.28,
        maxWindup: 1.05 + m * 0.28,
        activeTimer: 0.28,
        triggered: false,
        damage: 20 + b.tier * 5,
      });
    }
  }
}

export function stepSimulation(
  sim: GameSimulation,
  input: InputState,
  rawDt: number,
  previousBest = 0,
): void {
  sim.events.length = 0;
  if (sim.phase !== 'playing') return;

  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  if (dt <= 0) return;

  sim.cameraTrauma = Math.max(0, sim.cameraTrauma - dt * 1.9);

  if (sim.hitstopTimer > 0) {
    sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
    return;
  }

  sim.time += dt;
  const forwardSpeed = BASE_FORWARD_SPEED * (sim.overdriveTimer > 0 ? 1.14 : 1);
  if (!sim.boss || sim.boss.dead) {
    sim.distance += forwardSpeed * dt;
  } else {
    sim.distance += forwardSpeed * 0.25 * dt;
  }
  sim.threatLevel = computeThreatLevel(sim.bossesDefeated, sim.distance);

  // Decay timers
  if (sim.overdriveTimer > 0) sim.overdriveTimer = Math.max(0, sim.overdriveTimer - dt);
  if (sim.overdriveHealCooldown > 0) sim.overdriveHealCooldown = Math.max(0, sim.overdriveHealCooldown - dt);
  if (sim.invulnTimer > 0) sim.invulnTimer = Math.max(0, sim.invulnTimer - dt);
  if (sim.supportCooldown > 0) sim.supportCooldown = Math.max(0, sim.supportCooldown - dt);
  if (sim.supportJetTimer > 0) sim.supportJetTimer = Math.max(0, sim.supportJetTimer - dt);
  if (sim.bossWarningTimer > 0) sim.bossWarningTimer = Math.max(0, sim.bossWarningTimer - dt);

  sim.supportEnergy = clamp(sim.supportEnergy + dt * 1.15, 0, 100);

  if (input.triggerSupport) {
    triggerSupportStrike(sim);
  }

  // Auto Air-Raid Bomber perk (crowd suppression without erasing bosses)
  if (sim.autoAirRaidLevel > 0) {
    sim.autoAirRaidTimer -= dt;
    if (sim.autoAirRaidTimer <= 0) {
      sim.autoAirRaidTimer = Math.max(6.4, 10.8 - sim.autoAirRaidLevel * 1.1);
      sim.supportJetTimer = Math.max(sim.supportJetTimer, 1.3);
      const raidDmg = Math.round(
        (65 + sim.bossesDefeated * 36) * Math.min(2.5, sim.powerMult) * (0.85 + sim.autoAirRaidLevel * 0.4),
      );
      for (const e of sim.enemies) {
        if (!e.dead && e.z > -44 && e.z < -4) {
          damageEnemy(sim, e, raidDmg, true);
        }
      }
      if (sim.boss && !sim.boss.dead) {
        damageBoss(sim, Math.min(raidDmg * 0.5, sim.boss.maxHp * 0.055), false, true);
      }
      sim.events.push({ type: 'airraid_strike', x: 0, z: -20, value: raidDmg, heavy: true });
    }
  }

  // Player horizontal movement
  if (input.pointerTargetX !== null) {
    const targetX = clamp(input.pointerTargetX, -PLAYER_CLAMP_X, PLAYER_CLAMP_X);
    const prevX = sim.playerX;
    const alpha = 1 - Math.exp(-16 * dt);
    sim.playerX += (targetX - sim.playerX) * alpha;
    sim.playerVx = (sim.playerX - prevX) / dt;
  } else {
    const targetVx = clamp(input.moveAxis, -1, 1) * 11.4;
    const alpha = 1 - Math.exp(-18 * dt);
    sim.playerVx += (targetVx - sim.playerVx) * alpha;
    sim.playerX = clamp(sim.playerX + sim.playerVx * dt, -PLAYER_CLAMP_X, PLAYER_CLAMP_X);
  }

  // Auto-fire weapon volley
  sim.fireCooldown -= dt;
  if (sim.fireCooldown <= 0) {
    const rate = getEffectiveShotsPerSec(sim);
    sim.fireCooldown = 1 / Math.max(1.2, rate);
    fireVolley(sim);
  }

  // Boss Spawning Check
  if (!sim.boss && sim.distance >= sim.nextBossDistance) {
    spawnBoss(sim);
  }

  // Gate & Wave Spawners
  if (!sim.boss) {
    sim.gateSpawnTimer -= dt;
    if (sim.gateSpawnTimer <= 0) {
      sim.gateSpawnTimer = Math.max(3.9, 5.2 - sim.bossesDefeated * 0.12);
      spawnGatePair(sim, SPAWN_Z);
    }

    sim.waveSpawnTimer -= dt;
    if (sim.waveSpawnTimer <= 0) {
      sim.waveSpawnTimer = Math.max(1.08, 2.85 - sim.bossesDefeated * 0.25);
      spawnWave(sim);
    }

    // Cloudpeak Mountain Stage Signature Hazard: Telegraphed Cliffside Rockfall Boulders!
    if (sim.biome === 'mountain' && sim.distance > 30) {
      sim.stageHazardTimer -= dt;
      if (sim.stageHazardTimer <= 0 && sim.enemyHazards.length < 6) {
        sim.stageHazardTimer = Math.max(4.6, 7.2 - sim.bossesDefeated * 0.45);
        const rx = clamp(sim.playerX + randRange(sim, -1.6, 1.6), -3.8, 3.8);
        sim.enemyHazards.push({
          id: sim.nextEntityId++,
          kind: 'mortar',
          style: 'boulder',
          x: rx,
          z: PLAYER_Z,
          vx: 0,
          vz: 0,
          radius: 1.55,
          windup: 1.18,
          maxWindup: 1.18,
          activeTimer: 0.3,
          triggered: false,
          damage: 16 + sim.bossesDefeated * 4,
        });
      }
    }
  }

  // Update Gates
  for (let i = sim.gates.length - 1; i >= 0; i--) {
    const g = sim.gates[i];
    if (g.hitFlash > 0) g.hitFlash = Math.max(0, g.hitFlash - dt);
    g.z += forwardSpeed * 0.78 * dt;
    if (g.movingAmp > 0) {
      g.movingPhase += dt * (1.85 + Math.min(1.0, sim.bossesDefeated * 0.2));
      const base = g.lane === 'left' ? -2.45 : 2.45;
      g.x = base + Math.sin(g.movingPhase) * g.movingAmp;
    }

    if (!g.passed && g.z >= PLAYER_Z - 0.65 && g.z <= PLAYER_Z + 1.1) {
      if (Math.abs(sim.playerX - g.x) <= g.width * 0.52) {
        applyGatePass(sim, g);
      }
    }
    if (g.z > DESPAWN_Z || g.passed) {
      sim.gates.splice(i, 1);
    }
  }

  // Update Projectiles & Hit Detection
  for (let i = sim.projectiles.length - 1; i >= 0; i--) {
    const p = sim.projectiles[i];
    p.life -= dt;

    if (p.homing) {
      let nearestX: number | null = null;
      let bestDistSq = 180;
      for (const e of sim.enemies) {
        if (e.dead || p.hitIds.includes(e.id) || e.z > p.z) continue;
        const dx = e.x - p.x;
        const dz = e.z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          nearestX = e.x;
        }
      }
      if (nearestX === null && sim.boss && !sim.boss.dead) {
        nearestX = sim.boss.x;
      }
      if (nearestX !== null) {
        p.vx += clamp((nearestX - p.x) * 28, -32, 32) * dt;
      }
    }

    p.x += p.vx * dt;
    p.z += p.vz * dt;

    const traveled = Math.abs(p.z - p.originZ);
    if (p.life <= 0 || traveled > p.maxRangeZ || p.z < SPAWN_Z - 6 || Math.abs(p.x) > 7.5) {
      sim.projectiles.splice(i, 1);
      continue;
    }

    let consumed = false;

    // 1. Check Shootable Gates (normalized per-pellet energy so shotguns/multi-stream don't insta-flip!)
    for (const g of sim.gates) {
      if (g.passed || g.kind === 'weapon') continue;
      if (Math.abs(p.z - g.z) < 1.15 && Math.abs(p.x - g.x) <= g.width * 0.48) {
        const spec = WEAPONS[p.weaponId];
        const normalizedPower = Math.max(0.28, 1 / Math.sqrt(spec.pellets * sim.shotsCount));
        shootGate(sim, g, normalizedPower);
        consumed = true;
        break;
      }
    }
    if (consumed) {
      sim.projectiles.splice(i, 1);
      continue;
    }

    // 2. Check Boss Hit
    if (sim.boss && !sim.boss.dead) {
      const b = sim.boss;
      if (Math.abs(p.z - b.z) < 2.6 && Math.abs(p.x - b.x) < 3.4) {
        const hitCore = Math.abs(p.x - b.x) < 1.25;
        damageBoss(sim, p.damage, hitCore);
        sim.projectiles.splice(i, 1);
        continue;
      }
    }

    // 3. Check Enemy Hits
    for (const e of sim.enemies) {
      if (e.dead || p.hitIds.includes(e.id)) continue;
      const dx = p.x - e.x;
      const dz = p.z - e.z;
      const hitR = e.radius + 0.34;
      if (dx * dx + dz * dz <= hitR * hitR) {
        p.hitIds.push(e.id);
        const isPiercing = p.pierceLeft > 0 || p.weaponId === 'ion_beam';
        damageEnemy(sim, e, p.damage, false, isPiercing);

        if (p.pierceLeft > 0) {
          p.pierceLeft -= 1;
          p.damage *= 0.62;
        } else if (p.bounceLeft > 0) {
          p.bounceLeft -= 1;
          p.damage *= 0.65;
          let target: EnemyEntity | null = null;
          let bestD2 = 144;
          for (const cand of sim.enemies) {
            if (cand.dead || p.hitIds.includes(cand.id)) continue;
            const d2 = (cand.x - p.x) ** 2 + (cand.z - p.z) ** 2;
            if (d2 < bestD2) {
              bestD2 = d2;
              target = cand;
            }
          }
          if (target) {
            const dx2 = target.x - p.x;
            const dz2 = target.z - p.z;
            const len = Math.hypot(dx2, dz2) || 1;
            const spd = Math.hypot(p.vx, p.vz) || 48;
            p.vx = (dx2 / len) * spd;
            p.vz = (dz2 / len) * spd;
          } else {
            consumed = true;
            break;
          }
        } else {
          consumed = true;
          break;
        }
      }
    }
    if (consumed) {
      sim.projectiles.splice(i, 1);
    }
  }

  // Update Enemies (7 distinct archetype behaviors!)
  for (let i = sim.enemies.length - 1; i >= 0; i--) {
    const e = sim.enemies[i];
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

    if (e.dead) {
      e.koTimer -= dt;
      e.x += e.koVx * dt;
      e.z += e.koVz * dt;
      if (e.koTimer <= 0) {
        sim.enemies.splice(i, 1);
      }
      continue;
    }

    switch (e.archetype) {
      case 'swarmer': {
        if (e.z > -20) {
          const desiredVx = clamp((sim.playerX - e.x) * 0.95, -2.2, 2.2);
          e.vx += (desiredVx - e.vx) * Math.min(1, dt * 3);
        }
        e.x = clamp(e.x + e.vx * dt, -PLAYER_CLAMP_X, PLAYER_CLAMP_X);
        e.z += e.vz * dt;
        break;
      }
      case 'shield': {
        e.z += e.vz * dt;
        break;
      }
      case 'repair': {
        e.x = clamp(e.x + Math.sin(sim.time * 2.4 + e.id) * 2.0 * dt, -PLAYER_CLAMP_X, PLAYER_CLAMP_X);
        e.z += e.vz * dt;
        e.actionTimer -= dt;
        if (e.actionTimer <= 0) {
          e.actionTimer = 2.5;
          for (const ally of sim.enemies) {
            if (ally.dead || ally.id === e.id || ally.archetype === 'barrel') continue;
            const d2 = (ally.x - e.x) ** 2 + (ally.z - e.z) ** 2;
            if (d2 < 64) {
              ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * 0.15);
            }
          }
        }
        break;
      }
      case 'relay': {
        e.z += e.vz * dt;
        e.actionTimer -= dt;
        if (e.actionTimer <= 0 && e.z > -48 && e.z < -12) {
          e.actionTimer = Math.max(2.6, 3.6 - sim.bossesDefeated * 0.2);
          if (sim.enemies.length < 38) {
            sim.enemies.push(createEnemy(sim, 'swarmer', e.x + randRange(sim, -1.2, 1.2), e.z + 1.8, false));
          }
          // Stage 2+ Relays also launch a dodgeable crimson-violet plasma orb down the highway!
          if (sim.bossesDefeated >= 2 && sim.enemyHazards.length < 8) {
            sim.enemyHazards.push({
              id: sim.nextEntityId++,
              kind: 'orb',
              x: e.x,
              z: e.z + 1.0,
              vx: clamp((sim.playerX - e.x) * 0.28, -2.5, 2.5),
              vz: 15.5 + sim.bossesDefeated * 1.1,
              radius: 0.72,
              windup: 0,
              maxWindup: 0,
              activeTimer: 4.0,
              triggered: true,
              damage: 14 + sim.bossesDefeated * 3,
            });
          }
        }
        break;
      }
      case 'charger': {
        if (!e.charging && e.telegraphTimer <= 0 && e.z > -38 && e.z < -15) {
          e.telegraphTimer = Math.max(0.48, 0.65 - sim.bossesDefeated * 0.04);
          e.vx = 0;
        }
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          e.z += e.vz * 0.22 * dt;
          if (e.telegraphTimer <= 0) {
            e.charging = true;
          }
        } else if (e.charging) {
          e.z += e.vz * 3.25 * dt;
        } else {
          e.z += e.vz * dt;
        }
        break;
      }
      case 'artillery': {
        // Creeps into mid-far firing posture (z = -40..-18) and shells the player with telegraphed Mortar Rings!
        const slowDown = e.z > -42 && e.z < -16 ? 0.42 : 1.0;
        e.z += e.vz * slowDown * dt;
        e.actionTimer -= dt;
        if (e.telegraphTimer > 0) {
          e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
        }
        if (e.actionTimer <= 0 && e.z > -48 && e.z < -12 && sim.enemyHazards.length < 8) {
          e.actionTimer = Math.max(2.1, 3.2 - sim.bossesDefeated * 0.18);
          e.telegraphTimer = 0.55;
          const targetX = clamp(sim.playerX + randRange(sim, -0.5, 0.5), -3.8, 3.8);
          const windup = Math.max(0.85, 1.18 - sim.bossesDefeated * 0.05);
          sim.enemyHazards.push({
            id: sim.nextEntityId++,
            kind: 'mortar',
            x: targetX,
            z: PLAYER_Z,
            vx: 0,
            vz: 0,
            radius: 1.45,
            windup,
            maxWindup: windup,
            activeTimer: 0.28,
            triggered: false,
            damage: 16 + sim.bossesDefeated * 4,
          });
        }
        break;
      }
      case 'barrel': {
        e.z += e.vz * dt;
        break;
      }
    }

    // Stage 3+ Elites periodically fire warning plasma orbs while advancing
    if (
      e.isElite &&
      sim.bossesDefeated >= 3 &&
      e.archetype !== 'barrel' &&
      e.archetype !== 'artillery' &&
      e.archetype !== 'relay' &&
      e.z > -40 &&
      e.z < -14
    ) {
      e.actionTimer -= dt;
      if (e.actionTimer <= 0 && sim.enemyHazards.length < 8) {
        e.actionTimer = 3.2;
        sim.enemyHazards.push({
          id: sim.nextEntityId++,
          kind: 'orb',
          x: e.x,
          z: e.z + 1.0,
          vx: clamp((sim.playerX - e.x) * 0.22, -2.2, 2.2),
          vz: 16.5 + sim.bossesDefeated * 1.0,
          radius: 0.68,
          windup: 0,
          maxWindup: 0,
          activeTimer: 4.0,
          triggered: true,
          damage: 14 + sim.bossesDefeated * 3,
        });
      }
    }

    e.lane = e.x < 0 ? 'left' : 'right';

    // Collision with Captain/Squad
    if (e.z >= PLAYER_Z - 0.85 && e.z <= PLAYER_Z + 1.25) {
      const squadHalfW = 0.72 + Math.min(1.4, sim.squadCount * 0.055);
      if (Math.abs(e.x - sim.playerX) <= e.radius + squadHalfW) {
        if (e.archetype === 'barrel') {
          detonateBarrel(sim, e);
          e.dead = true;
          e.koTimer = 0.05;
        } else {
          const baseHitDmg = e.archetype === 'charger' ? 24 : e.isElite ? 22 : 12;
          const hitDmg = Math.round(baseHitDmg * (1 + sim.bossesDefeated * 0.24));
          applyPlayerDamage(
            sim,
            hitDmg,
            e.archetype === 'charger' || (e.isElite && sim.bossesDefeated >= 2),
            previousBest,
          );
          e.dead = true;
          e.koTimer = 0.2;
          e.koVx = (e.x - sim.playerX) * 3;
          e.koVz = -4;
        }
        continue;
      }
    }

    // Enemy leaked past player -> build two-lane defense pressure!
    if (e.z > PLAYER_Z + 2.4) {
      if (e.archetype !== 'barrel') {
        const pressureGain = e.isElite || e.archetype === 'artillery' ? 3 : 1;
        if (e.lane === 'left') {
          sim.leftPressure = Math.min(PRESSURE_LIMIT, sim.leftPressure + pressureGain);
          if (sim.leftPressure >= PRESSURE_LIMIT && !sim.breachSide) {
            sim.breachSide = 'left';
            sim.breachTimer = 4.5;
            sim.breachHoldSec = 0;
            sim.breachKills = 0;
            sim.events.push({ type: 'breach_warn', x: -2.4, z: PLAYER_Z, heavy: true });
          }
        } else {
          sim.rightPressure = Math.min(PRESSURE_LIMIT, sim.rightPressure + pressureGain);
          if (sim.rightPressure >= PRESSURE_LIMIT && !sim.breachSide) {
            sim.breachSide = 'right';
            sim.breachTimer = 4.5;
            sim.breachHoldSec = 0;
            sim.breachKills = 0;
            sim.events.push({ type: 'breach_warn', x: 2.4, z: PLAYER_Z, heavy: true });
          }
        }
      }
      sim.enemies.splice(i, 1);
    }
  }

  // Update Enemy Hazards (Artillery Plasma Mortars & Counter-Fire Orbs!)
  for (let i = sim.enemyHazards.length - 1; i >= 0; i--) {
    const hz = sim.enemyHazards[i];
    if (hz.kind === 'mortar') {
      if (hz.windup > 0) {
        hz.windup -= dt;
      } else {
        if (!hz.triggered) {
          hz.triggered = true;
          sim.cameraTrauma = Math.min(1, sim.cameraTrauma + 0.3);
          sim.events.push({ type: 'mortar_blast', x: hz.x, z: hz.z, value: hz.damage, heavy: true });
          if (Math.abs(sim.playerX - hz.x) <= hz.radius + 0.45) {
            applyPlayerDamage(sim, hz.damage, true, previousBest);
          }
        }
        hz.activeTimer -= dt;
        if (hz.activeTimer <= 0) {
          sim.enemyHazards.splice(i, 1);
        }
      }
    } else {
      // Flying Plasma Orb
      hz.x += hz.vx * dt;
      hz.z += hz.vz * dt;
      hz.activeTimer -= dt;
      if (Math.abs(hz.z - PLAYER_Z) <= 0.9 && Math.abs(hz.x - sim.playerX) <= hz.radius + 0.65) {
        applyPlayerDamage(sim, hz.damage, false, previousBest);
        sim.enemyHazards.splice(i, 1);
        continue;
      }
      if (hz.z > DESPAWN_Z || hz.activeTimer <= 0) {
        sim.enemyHazards.splice(i, 1);
      }
    }
  }

  // Two-lane Breach Rescue & Counter Barrage
  if (sim.breachSide) {
    sim.breachTimer -= dt;
    const onBreachLane =
      (sim.breachSide === 'left' && sim.playerX < -0.2) ||
      (sim.breachSide === 'right' && sim.playerX > 0.2);
    if (onBreachLane) {
      sim.breachHoldSec += dt;
      if (sim.breachHoldSec >= 1.1) {
        clearBreach(sim);
      }
    }
    if (sim.breachSide && sim.breachTimer <= 0) {
      sim.counterWarnSide = sim.breachSide;
      sim.counterWarnTimer = 1.8;
      if (sim.breachSide === 'left') sim.leftPressure = Math.floor(PRESSURE_LIMIT / 2);
      if (sim.breachSide === 'right') sim.rightPressure = Math.floor(PRESSURE_LIMIT / 2);
      sim.breachSide = null;
      sim.breachTimer = 0;
      sim.events.push({ type: 'counter_barrage', x: 0, z: PLAYER_Z, heavy: true });
    }
  }

  if (sim.counterWarnSide) {
    sim.counterWarnTimer -= dt;
    if (sim.counterWarnTimer <= 0) {
      const inSafeGreenLane =
        (sim.counterWarnSide === 'left' && sim.playerX < 0) ||
        (sim.counterWarnSide === 'right' && sim.playerX > 0);
      if (!inSafeGreenLane) {
        applyPlayerDamage(sim, 24 + sim.bossesDefeated * 4, true, previousBest);
      } else if (sim.overdriveHealLevel > 0 && sim.overdriveHealCooldown <= 0) {
        sim.overdriveHealCooldown = 3.2;
        sim.hp = Math.min(sim.maxHp, Math.round(sim.hp + (sim.maxHp - sim.hp) * 0.05));
      }
      sim.counterWarnSide = null;
    }
  }

  // Update Boss Encounter
  if (sim.boss) {
    const b = sim.boss;
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
    if (b.coreHitFlash > 0) b.coreHitFlash = Math.max(0, b.coreHitFlash - dt);
    if (b.enrageFlash > 0) b.enrageFlash = Math.max(0, b.enrageFlash - dt);

    // Rolling 1.0s DPS dampener window reset
    b.dpsWindowTimer -= dt;
    if (b.dpsWindowTimer <= 0) {
      b.dpsWindowTimer = 1.0;
      b.dpsWindowAccum = 0;
    }

    if (b.dead) {
      b.koTimer -= dt;
      if (b.koTimer <= 0) {
        sim.boss = null;
      }
    } else {
      if (b.z < -22) {
        b.z = Math.min(-22, b.z + 11 * dt);
      } else {
        const patrolFreq = 0.76 + Math.min(0.55, (b.tier - 1) * 0.1) + (b.phase2 ? 0.25 : 0);
        b.targetX = Math.sin(sim.time * patrolFreq) * 2.85;
        b.x += (b.targetX - b.x) * (1 - Math.exp(-4.0 * dt));

        b.coreTimer -= dt;
        if (b.coreTimer <= 0) {
          b.coreOpen = !b.coreOpen;
          b.coreTimer = b.coreOpen ? Math.max(2.7, 3.9 - (b.tier - 1) * 0.2) : b.phase2 ? 2.8 : 3.2;
        }

        b.attackTimer -= dt;
        if (b.attackTimer <= 0) {
          b.attackTimer = Math.max(1.35, 2.95 - b.tier * 0.22 - (b.phase2 ? 0.35 : 0));
          spawnBossSignatureAttack(sim, b);

          if (sim.enemies.length < 10 && nextRand(sim) < 0.52 + Math.min(0.28, b.tier * 0.06)) {
            const escortArch: EnemyArchetype =
              b.phase2 && b.tier >= 2
                ? 'charger'
                : b.archetype === 'aegis'
                  ? 'shield'
                  : 'swarmer';
            sim.enemies.push(
              createEnemy(sim, escortArch, clamp(b.x - 2.3, -4, 4), b.z + 3, false),
              createEnemy(sim, 'swarmer', clamp(b.x + 2.3, -4, 4), b.z + 3, b.tier >= 3 || b.phase2),
            );
          }
        }

        for (let di = b.dangerZones.length - 1; di >= 0; di--) {
          const dz = b.dangerZones[di];
          if (dz.windup > 0) {
            dz.windup -= dt;
          } else {
            if (!dz.triggered) {
              dz.triggered = true;
              sim.cameraTrauma = Math.min(1, sim.cameraTrauma + 0.35);
            }
            if (dz.vx !== 0) {
              dz.x = clamp(dz.x + dz.vx * dt, -PLAYER_CLAMP_X, PLAYER_CLAMP_X);
            }
            if (!dz.hitPlayer && Math.abs(sim.playerX - dz.x) <= dz.width * 0.5) {
              dz.hitPlayer = true;
              applyPlayerDamage(sim, 22 + b.tier * 5 + (b.phase2 ? 6 : 0), true, previousBest);
            }
            dz.activeTimer -= dt;
            if (dz.activeTimer <= 0) {
              if (!dz.hitPlayer && sim.overdriveHealLevel > 0 && sim.overdriveHealCooldown <= 0) {
                sim.overdriveHealCooldown = 3.2;
                sim.hp = Math.min(sim.maxHp, Math.round(sim.hp + (sim.maxHp - sim.hp) * 0.04));
              }
              b.dangerZones.splice(di, 1);
            }
          }
        }
      }
    }
  }

  // Update Pickups
  for (let i = sim.pickups.length - 1; i >= 0; i--) {
    const pk = sim.pickups[i];
    pk.z += forwardSpeed * 0.72 * dt;

    if (!pk.collected && pk.z >= PLAYER_Z - 1.3 && pk.z <= PLAYER_Z + 1.6) {
      const catchWidth = pk.kind === 'boss_chest' ? 3.2 : 1.75;
      if (Math.abs(pk.x - sim.playerX) <= catchWidth || pk.kind === 'boss_chest') {
        pk.collected = true;
        if (pk.kind === 'boss_chest') {
          sim.draftCards = generateDraftCards(sim);
          sim.phase = 'draft';
          sim.events.push({ type: 'chest_open', x: pk.x, z: PLAYER_Z, heavy: true });
        } else {
          sim.starCores += 1;
          sim.creditsEarned += 8;
          triggerOverdrive(sim, 1.9);
          if (sim.starCores >= 2) {
            sim.starCores -= 2;
            sim.freeRerolls += 1;
          }
          sim.events.push({ type: 'star_core', x: pk.x, z: PLAYER_Z, heavy: true });
        }
      }
    }
    if (pk.collected || pk.z > DESPAWN_Z) {
      sim.pickups.splice(i, 1);
    }
  }

  const currentPhase: string = sim.phase;
  if (sim.hp <= 0 && currentPhase !== 'gameover') {
    finalizeGameOver(sim, previousBest);
  }
}

export function buildHudSnapshot(sim: GameSimulation): HudSnapshot {
  const upgradeLog = Object.entries(sim.upgradeCounts).map(([label, level]) => ({
    label,
    level,
  }));

  return {
    phase: sim.phase,
    hp: Math.round(sim.hp),
    maxHp: Math.round(sim.maxHp),
    armor: sim.armor,
    maxArmor: sim.maxArmor,
    squadCount: sim.squadCount,
    squadRank: sim.squadRank,
    isSolo: !sim.everRecruited,
    score: Math.round(sim.score),
    distance: Math.round(sim.distance),
    biome: sim.biome,
    threatLevel: sim.threatLevel,
    bossesDefeated: sim.bossesDefeated,
    leftPressure: sim.leftPressure,
    rightPressure: sim.rightPressure,
    pressureLimit: PRESSURE_LIMIT,
    breachSide: sim.breachSide,
    breachTimer: sim.breachTimer,
    counterWarnSide: sim.counterWarnSide,
    counterWarnTimer: sim.counterWarnTimer,
    killsInCycle: sim.killsInCycle,
    killsPerClear: KILLS_PER_CLEAR,
    totalKills: sim.totalKills,
    combo: sim.combo,
    comboMult: getComboMultiplier(sim.combo),
    overdriveTimer: sim.overdriveTimer,
    powerPct: Math.round(sim.powerMult * 100),
    fireRatePct: Math.round(sim.fireRateMult * 100),
    shotsPerSec: Number(getEffectiveShotsPerSec(sim).toFixed(1)),
    rangeMeters: Math.round(sim.rangeMeters),
    shotsCount: sim.shotsCount,
    pierceCount: sim.pierceCount,
    bounceCount: sim.bounceCount,
    primaryWeapon: sim.primaryWeapon,
    weaponLevel: sim.weaponLevel,
    fusedWeapons: [...sim.fusedWeapons],
    supportEnergy: Math.round(sim.supportEnergy),
    supportCooldown: Number(sim.supportCooldown.toFixed(1)),
    supportMaxCooldown: sim.supportMaxCooldown,
    autoAirRaidLevel: sim.autoAirRaidLevel,
    starCores: sim.starCores,
    freeRerolls: sim.freeRerolls,
    creditsEarned: sim.creditsEarned,
    perfectGates: sim.perfectGates,
    boss: sim.boss
      ? {
          archetype: sim.boss.archetype,
          tier: sim.boss.tier,
          hp: Math.round(sim.boss.hp),
          maxHp: Math.round(sim.boss.maxHp),
          coreOpen: sim.boss.coreOpen,
          phase2: sim.boss.phase2,
        }
      : null,
    bossWarningTimer: sim.bossWarningTimer,
    draftCards: sim.draftCards,
    rerollCost: sim.rerollCost,
    upgradeLog,
    runStats: sim.runStats,
  };
}
