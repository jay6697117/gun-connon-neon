import { BASE_UPGRADE_SPECS, BIOMES, getBaseUpgradeCost } from './config';
import { BaseUpgradeKey, BiomeId, LeaderboardEntry, PlayerProfile, RunRecord } from './types';

const STORAGE_KEY = 'gatefront_commander_profile_v2';
const LEGACY_KEYS = ['gatefront_commander_profile_v1'];
const MAX_HISTORY = 30;
const MAX_HALL_OF_FAME = 20;

export function createDefaultProfile(): PlayerProfile {
  return {
    callsign: '',
    credits: 0,
    totalCreditsEarned: 0,
    runsCompleted: 0,
    personalBest: 0,
    baseUpgrades: {
      startingShots: 0,
      captainHp: 0,
      basePower: 0,
      startingArmor: 0,
      supportEnergy: 0,
    },
    history: [],
    hallOfFame: [],
    settings: {
      language: 'zh',
      muted: false,
      volume: 0.75,
      screenShake: true,
      startingBiome: 'meadow',
    },
  };
}

function normalizeBiome(biome: unknown): BiomeId {
  if (typeof biome === 'string' && BIOMES.some((b) => b.id === biome)) {
    return biome as BiomeId;
  }
  if (biome === 'foundry') return 'mountain';
  return 'meadow';
}

function runToHallEntry(run: RunRecord, fallbackName: string): LeaderboardEntry {
  return {
    id: run.id,
    name: fallbackName,
    score: Math.max(0, Math.round(Number(run.score) || 0)),
    bosses: Math.max(0, Math.round(Number(run.bosses) || 0)),
    distance: Math.max(0, Math.round(Number(run.distance) || 0)),
    biome: normalizeBiome(run.biome),
    weaponId: run.weaponId,
    timestamp: run.timestamp,
    isPlayer: true,
  };
}

/**
 * Merges dedicated hallOfFame + every recorded history entry into a deduplicated,
 * score-descending Hall of Fame so it is impossible for a run in History to be missing from Rankings.
 */
export function reconcileHallOfFame(
  existingHall: LeaderboardEntry[] | undefined,
  history: RunRecord[],
  callsign: string,
  personalBest: number,
): LeaderboardEntry[] {
  const byId = new Map<string, LeaderboardEntry>();
  const displayName = callsign.trim();

  if (Array.isArray(existingHall)) {
    for (const e of existingHall) {
      if (!e || typeof e.id !== 'string') continue;
      byId.set(e.id, {
        ...e,
        name: displayName || e.name || '',
        score: Math.max(0, Math.round(Number(e.score) || 0)),
        bosses: Math.max(0, Math.round(Number(e.bosses) || 0)),
        distance: Math.max(0, Math.round(Number(e.distance) || 0)),
        biome: e.biome ? normalizeBiome(e.biome) : undefined,
        isPlayer: true,
      });
    }
  }

  for (const run of history) {
    if (!run || typeof run.id !== 'string') continue;
    const prev = byId.get(run.id);
    const entry = runToHallEntry(run, displayName || prev?.name || '');
    if (!prev || entry.score >= prev.score) {
      byId.set(run.id, entry);
    }
  }

  // Fallback safeguard if a migrated profile had personalBest > 0 with empty arrays
  if (byId.size === 0 && personalBest > 0) {
    byId.set('legacy_personal_best', {
      id: 'legacy_personal_best',
      name: displayName,
      score: Math.round(personalBest),
      bosses: 0,
      distance: 0,
      biome: 'meadow',
      isPlayer: true,
    });
  }

  return Array.from(byId.values())
    .sort((a, b) => b.score - a.score || b.distance - a.distance || (b.timestamp ?? 0) - (a.timestamp ?? 0))
    .slice(0, MAX_HALL_OF_FAME);
}

export function loadProfile(): PlayerProfile {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultProfile();
  }
  try {
    let raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      for (const k of LEGACY_KEYS) {
        const legacy = window.localStorage.getItem(k);
        if (legacy) {
          raw = legacy;
          break;
        }
      }
    }
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const def = createDefaultProfile();
    const up = { ...def.baseUpgrades, ...(parsed.baseUpgrades ?? {}) };
    for (const spec of BASE_UPGRADE_SPECS) {
      up[spec.key] = Math.min(spec.maxLevel, Math.max(0, up[spec.key] ?? 0));
    }
    const history: RunRecord[] = Array.isArray(parsed.history)
      ? parsed.history.slice(0, MAX_HISTORY).map((r) => ({
          ...r,
          score: Math.max(0, Math.round(Number(r.score) || 0)),
          distance: Math.max(0, Math.round(Number(r.distance) || 0)),
          bosses: Math.max(0, Math.round(Number(r.bosses) || 0)),
          kills: Math.max(0, Math.round(Number(r.kills) || 0)),
          creditsEarned: Math.max(0, Math.round(Number(r.creditsEarned) || 0)),
          biome: normalizeBiome(r.biome),
        }))
      : [];

    const bestFromHistory = history.reduce((m, r) => Math.max(m, r.score), 0);
    const personalBest = Math.max(Number(parsed.personalBest) || 0, bestFromHistory);
    const callsign = typeof parsed.callsign === 'string' ? parsed.callsign : '';
    const hallOfFame = reconcileHallOfFame(parsed.hallOfFame, history, callsign, personalBest);

    const settings = {
      ...def.settings,
      ...(parsed.settings ?? {}),
      startingBiome: normalizeBiome(parsed.settings?.startingBiome ?? def.settings.startingBiome),
    };

    const hydrated: PlayerProfile = {
      ...def,
      ...parsed,
      callsign,
      personalBest: Math.max(personalBest, hallOfFame[0]?.score ?? 0),
      runsCompleted: Math.max(Number(parsed.runsCompleted) || 0, history.length),
      baseUpgrades: up,
      settings,
      history,
      hallOfFame,
    };
    return hydrated;
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function purchaseBaseUpgrade(
  profile: PlayerProfile,
  key: BaseUpgradeKey,
): { profile: PlayerProfile; purchased: boolean } {
  const spec = BASE_UPGRADE_SPECS.find((s) => s.key === key);
  if (!spec) return { profile, purchased: false };
  const currentLevel = profile.baseUpgrades[key];
  if (currentLevel >= spec.maxLevel) return { profile, purchased: false };
  const cost = getBaseUpgradeCost(key, currentLevel);
  if (profile.credits < cost) return { profile, purchased: false };

  const updated: PlayerProfile = {
    ...profile,
    credits: profile.credits - cost,
    baseUpgrades: {
      ...profile.baseUpgrades,
      [key]: currentLevel + 1,
    },
  };
  saveProfile(updated);
  return { profile: updated, purchased: true };
}

export function recordCompletedRun(profile: PlayerProfile, run: RunRecord): PlayerProfile {
  const normalizedRun: RunRecord = {
    ...run,
    score: Math.max(0, Math.round(Number(run.score) || 0)),
    distance: Math.max(0, Math.round(Number(run.distance) || 0)),
    bosses: Math.max(0, Math.round(Number(run.bosses) || 0)),
    kills: Math.max(0, Math.round(Number(run.kills) || 0)),
    creditsEarned: Math.max(0, Math.round(Number(run.creditsEarned) || 0)),
    biome: normalizeBiome(run.biome),
  };

  const nextHistory = [normalizedRun, ...profile.history].slice(0, MAX_HISTORY);
  const nextBest = Math.max(profile.personalBest, normalizedRun.score);
  const nextHall = reconcileHallOfFame(profile.hallOfFame, nextHistory, profile.callsign, nextBest);

  const updated: PlayerProfile = {
    ...profile,
    credits: profile.credits + normalizedRun.creditsEarned,
    totalCreditsEarned: profile.totalCreditsEarned + normalizedRun.creditsEarned,
    runsCompleted: profile.runsCompleted + 1,
    personalBest: nextBest,
    history: nextHistory,
    hallOfFame: nextHall,
  };
  saveProfile(updated);
  return updated;
}

/**
 * Builds the real Hall of Fame strictly from recorded runs on this device (zero fake entries).
 * Reconciles hallOfFame + history so every completed run is guaranteed to appear immediately.
 */
export function buildLocalRankings(profile: PlayerProfile, defaultName: string): LeaderboardEntry[] {
  const reconciled = reconcileHallOfFame(
    profile.hallOfFame,
    profile.history,
    profile.callsign,
    profile.personalBest,
  );
  const resolvedName = profile.callsign.trim() || defaultName;
  return reconciled.slice(0, 15).map((entry) => ({
    ...entry,
    name: resolvedName,
    isPlayer: true,
  }));
}

export function findHallRankForScore(profile: PlayerProfile, runId: string, score: number): number {
  const rankings = buildLocalRankings(profile, 'Commander');
  const byId = rankings.findIndex((e) => e.id === runId);
  if (byId >= 0) return byId + 1;
  const byScore = rankings.findIndex((e) => e.score <= score);
  return byScore >= 0 ? byScore + 1 : rankings.length + 1;
}
