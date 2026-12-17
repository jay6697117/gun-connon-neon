import { BiomeId } from './types';

export interface RoadCurveProfile {
  /** Maximum horizontal sweep at z = -62m (meters) */
  maxSweepX: number;
  /** Visible S-curve snake wave amplitude along the road ahead (meters) */
  sCurveAmp: number;
  /** Spatial frequency of primary bends along distance */
  bendFreq: number;
  /** Spatial frequency of secondary organic bends */
  secondaryFreq: number;
  /** Vertical rolling hill / bridge crest amplitude (meters) */
  hillAmp: number;
  /** Vertical hill spatial frequency */
  hillFreq: number;
  /** Subtle camera banking angle on curves (radians) */
  bankMax: number;
  /** Surface visual category */
  surface: 'meadow' | 'village' | 'mountain' | 'harbor' | 'orbital';
}

export const ROAD_CURVE_PROFILES: Record<BiomeId, RoadCurveProfile> = {
  meadow: {
    maxSweepX: 8.8,
    sCurveAmp: 3.1,
    bendFreq: 0.022,
    secondaryFreq: 0.047,
    hillAmp: 1.55,
    hillFreq: 0.032,
    bankMax: 0.032,
    surface: 'meadow',
  },
  village: {
    maxSweepX: 10.6,
    sCurveAmp: 3.8,
    bendFreq: 0.028,
    secondaryFreq: 0.061,
    hillAmp: 1.85,
    hillFreq: 0.041,
    bankMax: 0.038,
    surface: 'village',
  },
  mountain: {
    maxSweepX: 15.2,
    sCurveAmp: 5.2,
    bendFreq: 0.034,
    secondaryFreq: 0.072,
    hillAmp: 2.35,
    hillFreq: 0.038,
    bankMax: 0.056,
    surface: 'mountain',
  },
  harbor: {
    maxSweepX: 5.2,
    sCurveAmp: 1.7,
    bendFreq: 0.018,
    secondaryFreq: 0.039,
    hillAmp: 0.95,
    hillFreq: 0.026,
    bankMax: 0.022,
    surface: 'harbor',
  },
  foundry: {
    maxSweepX: 9.4,
    sCurveAmp: 3.4,
    bendFreq: 0.027,
    secondaryFreq: 0.056,
    hillAmp: 1.4,
    hillFreq: 0.034,
    bankMax: 0.036,
    surface: 'mountain',
  },
  orbital: {
    maxSweepX: 11.4,
    sCurveAmp: 4.1,
    bendFreq: 0.03,
    secondaryFreq: 0.064,
    hillAmp: 1.9,
    hillFreq: 0.035,
    bankMax: 0.044,
    surface: 'orbital',
  },
};

export interface RoadSample {
  offsetX: number;
  offsetY: number;
  /** Tangent yaw in radians so objects face along the curving road */
  yaw: number;
  /** Pitch angle in radians matching road slope */
  pitch: number;
  /** Current turn intensity (-1..1) for camera banking & lean */
  turnSignal: number;
}

function evalOffsetRaw(
  z: number,
  distance: number,
  p: RoadCurveProfile,
): { x: number; y: number; turnSignal: number } {
  // u > 0 is forward down the road (-Z); u = 0 is directly under the player
  const u = -z;
  const absU = Math.abs(u);
  if (absU < 1e-5) {
    const turn0 =
      Math.sin(distance * p.bendFreq + 0.85) * 0.7 +
      Math.cos(distance * p.secondaryFreq + 0.3) * 0.3;
    return { x: 0, y: 0, turnSignal: turn0 };
  }

  // Smooth fade-in factor near u = 0 so road directly at player is C1 smooth
  const uNorm = u / 62;
  const quad = uNorm * Math.abs(uNorm);
  const fade = Math.min(1, (absU * absU) / (18 * 18));

  // Instantaneous bend direction + look-ahead bend direction
  const turn0 =
    Math.sin(distance * p.bendFreq + 0.85) * 0.7 +
    Math.cos(distance * p.secondaryFreq + 0.3) * 0.3;
  const aheadDist = distance + u * 0.65;
  const turnAhead =
    Math.sin(aheadDist * p.bendFreq + 0.85) * 0.7 +
    Math.cos(aheadDist * p.secondaryFreq + 0.3) * 0.3;
  const blendedTurn = turn0 * 0.42 + turnAhead * 0.58;

  // Visible S-curve ribbon ahead (guaranteed 0 at u=0)
  const sWave =
    (Math.sin(distance * p.bendFreq * 1.4 + u * 0.062) -
      Math.sin(distance * p.bendFreq * 1.4)) *
    p.sCurveAmp *
    fade *
    Math.min(1.5, Math.abs(uNorm) * 1.35 + 0.25);

  // Clamp far-behind (u < 0) so camera behind player stays calm
  const rearScale = u < 0 ? 0.35 : 1.0;
  const offsetX = (blendedTurn * quad * p.maxSweepX + sWave) * rearScale;

  // Gentle rolling hill & stone-bridge arch elevation (kept strictly readable so enemies never hide)
  const hillRaw =
    Math.sin((distance + u) * p.hillFreq + 0.5) - Math.sin(distance * p.hillFreq + 0.5);
  const hillEnvelope = Math.min(1.15, absU / 32);
  // Subtle upward valley vista lift far ahead (-z > 25) so curving roads look epic in perspective
  const vistaLift = u > 0 ? Math.min(1.8, quad * p.hillAmp * 0.48) : 0;
  const offsetY = (hillRaw * p.hillAmp * 0.62 * hillEnvelope + vistaLift) * rearScale;

  return { x: offsetX, y: offsetY, turnSignal: turn0 };
}

/**
 * Samples the 3D curved road transform at world-relative Z for the given distance and biome.
 * Guaranteed invariant: at z = 0 (player station), offsetX === 0 and offsetY === 0.
 */
export function sampleRoadTransform(z: number, distance: number, biome: BiomeId): RoadSample {
  const p = ROAD_CURVE_PROFILES[biome] ?? ROAD_CURVE_PROFILES.meadow;
  const cur = evalOffsetRaw(z, distance, p);
  const eps = 0.6;
  const fwd = evalOffsetRaw(z - eps, distance, p);
  const dx = fwd.x - cur.x;
  const dy = fwd.y - cur.y;
  // Forward direction is -Z, so yaw around Y is atan2(-dx, eps)
  const yaw = Math.atan2(-dx, eps);
  const pitch = Math.atan2(dy, eps);
  return {
    offsetX: cur.x,
    offsetY: cur.y,
    yaw,
    pitch,
    turnSignal: cur.turnSignal,
  };
}
