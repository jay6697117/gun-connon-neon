import { BASE_UPGRADE_SPECS, getBaseUpgradeCost } from './config';
import { BaseUpgradeKey, LeaderboardEntry, PlayerProfile, RunRecord } from './types';

const STORAGE_KEY = 'gatefront_commander_profile_v2';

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
    settings: {
      language: 'zh',
      muted: false,
      volume: 0.75,
      screenShake: true,
    },
  };
}

export function loadProfile(): PlayerProfile {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultProfile();
  }
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem('gatefront_commander_profile_v1');
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const def = createDefaultProfile();
    const up = { ...def.baseUpgrades, ...(parsed.baseUpgrades ?? {}) };
    // Clamp upgrades to current spec maximums safely
    for (const spec of BASE_UPGRADE_SPECS) {
      up[spec.key] = Math.min(spec.maxLevel, Math.max(0, up[spec.key] ?? 0));
    }
    return {
      ...def,
      ...parsed,
      baseUpgrades: up,
      settings: { ...def.settings, ...(parsed.settings ?? {}) },
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 30) : [],
    };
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
  const updated: PlayerProfile = {
    ...profile,
    credits: profile.credits + run.creditsEarned,
    totalCreditsEarned: profile.totalCreditsEarned + run.creditsEarned,
    runsCompleted: profile.runsCompleted + 1,
    personalBest: Math.max(profile.personalBest, run.score),
    history: [run, ...profile.history].slice(0, 25),
  };
  saveProfile(updated);
  return updated;
}

/**
 * Builds the real Hall of Fame strictly from recorded runs on this device (zero fake/mock entries).
 */
export function buildLocalRankings(profile: PlayerProfile, defaultName: string): LeaderboardEntry[] {
  const name = profile.callsign.trim() || defaultName;
  return [...profile.history]
    .sort((a, b) => b.score - a.score)
    .slice(0, 15)
    .map((run) => ({
      id: run.id,
      name,
      score: run.score,
      bosses: run.bosses,
      distance: run.distance,
      isPlayer: true,
    }));
}
