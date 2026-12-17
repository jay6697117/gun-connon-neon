import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDiminishedFireRate,
  applyDiminishedPower,
  applyDraftCard,
  applyGatePass,
  applyPlayerDamage,
  createEnemy,
  createInitialSimulation,
  estimatePlayerDps,
  getSquadFireBonus,
  rerollDraft,
  shootGate,
  spawnBoss,
  spawnGatePair,
  stepSimulation,
  triggerSupportStrike,
} from './rules';
import { createDefaultProfile, purchaseBaseUpgrade } from './storage';
import { GateEntity, InputState } from './types';

const IDLE_INPUT: InputState = {
  moveAxis: 0,
  pointerTargetX: null,
  triggerSupport: false,
};

test('Base upgrades scale costs and apply to initial simulation stats', () => {
  const profile = createDefaultProfile();
  profile.credits = 600;

  const r1 = purchaseBaseUpgrade(profile, 'startingShots');
  assert.equal(r1.purchased, true);
  assert.equal(r1.profile.baseUpgrades.startingShots, 1);

  const r2 = purchaseBaseUpgrade(r1.profile, 'captainHp');
  assert.equal(r2.purchased, true);
  assert.equal(r2.profile.baseUpgrades.captainHp, 1);

  const r3 = purchaseBaseUpgrade(r2.profile, 'startingArmor');
  assert.equal(r3.purchased, true);

  const sim = createInitialSimulation(r3.profile, 42);
  assert.equal(sim.shotsCount, 2);
  assert.equal(sim.maxHp, 110);
  assert.equal(sim.armor, 1);
});

test('Opening seconds survive cleanly with zero input and active auto-fire', () => {
  const sim = createInitialSimulation(createDefaultProfile(), 101);
  let shotsFired = 0;
  for (let i = 0; i < 180; i++) {
    stepSimulation(sim, IDLE_INPUT, 1 / 60);
    if (sim.events.some((e) => e.type === 'shot')) shotsFired++;
  }
  assert.equal(sim.phase, 'playing');
  assert.equal(sim.hp > 0, true);
  assert.equal(shotsFired > 5, true);
  assert.equal(sim.distance > 25, true);
});

test('Shooting a red negative gate reverses it into a positive bonus gate', () => {
  const sim = createInitialSimulation(createDefaultProfile(), 202);
  const redGate: GateEntity = {
    id: 999,
    pairId: 99,
    lane: 'left',
    x: -2.45,
    z: -20,
    width: 4.5,
    kind: 'squad',
    value: -4,
    baseValue: -4,
    isMultiplier: false,
    shootProgress: 0,
    hitsRequiredPerStep: 2,
    passed: false,
    hitFlash: 0,
    movingAmp: 0,
    movingPhase: 0,
  };

  let flipped = false;
  for (let i = 0; i < 14; i++) {
    sim.events.length = 0;
    shootGate(sim, redGate, 1);
    if (sim.events.some((e) => e.type === 'gate_flip')) flipped = true;
  }

  assert.equal(redGate.value > 0, true);
  assert.equal(flipped, true);

  applyGatePass(sim, redGate);
  assert.equal(sim.squadCount, redGate.value);
  assert.equal(sim.combo >= 3, true);
  assert.equal(sim.overdriveTimer > 0, true);
});

test('Armor absorbs early hits, but Stage 3+ heavy hits bleed chip damage and HP 0 freezes gameover stats', () => {
  const profile = createDefaultProfile();
  profile.baseUpgrades.startingArmor = 2;
  const sim = createInitialSimulation(profile, 303);

  assert.equal(sim.armor, 2);
  applyPlayerDamage(sim, 30, false);
  assert.equal(sim.armor, 1);
  assert.equal(sim.hp, sim.maxHp);

  // Stage 3+ heavy hit shatters armor AND bleeds chip damage (no immortality)
  sim.bossesDefeated = 3;
  sim.invulnTimer = 0;
  applyPlayerDamage(sim, 40, true);
  assert.equal(sim.armor, 0);
  assert.equal(sim.hp < sim.maxHp, true);

  // Lethal damage triggers gameover with frozen stats
  sim.invulnTimer = 0;
  applyPlayerDamage(sim, 500, true);
  assert.equal(sim.hp, 0);
  assert.equal(sim.phase, 'gameover');
  assert.notEqual(sim.runStats, null);
  assert.equal((sim.runStats?.creditsEarned ?? 0) >= 10, true);
});

test('Boss spawn, Phase 2 Enrage at 50% HP, anti-melt pacing, Boss kill -> Draft & Reroll loop', () => {
  const sim = createInitialSimulation(createDefaultProfile(), 404);
  spawnBoss(sim);
  assert.notEqual(sim.boss, null);
  const initialMaxHp = sim.boss!.maxHp;

  // Support strike damage against Boss is capped at <= 14% maxHp (cannot one-shot Boss!)
  sim.supportEnergy = 100;
  sim.supportCooldown = 0;
  const struck = triggerSupportStrike(sim);
  assert.equal(struck, true);
  assert.equal(sim.boss!.hp >= initialMaxHp * 0.85, true);

  // Even with runaway build, anti-melt armor membrane ensures Boss enters Phase 2 & survives >= 4s!
  sim.powerMult = 3.4;
  sim.fireRateMult = 2.35;
  sim.shotsCount = 4;
  sim.squadCount = 24;
  sim.squadRank = 5;
  sim.hp = 9999; // keep player alive during pure boss survival test
  sim.maxHp = 9999;

  let sawPhase2 = false;
  let elapsed = 0;
  for (let i = 0; i < 1200 && sim.phase === 'playing'; i++) {
    stepSimulation(sim, IDLE_INPUT, 1 / 60);
    elapsed += 1 / 60;
    if (sim.boss?.phase2) sawPhase2 = true;
  }

  assert.equal(sawPhase2, true, 'Boss must trigger Phase 2 Enrage at <= 50% HP');
  assert.equal(elapsed >= 4.0, true, `Boss died too fast (${elapsed.toFixed(2)}s); anti-melt must hold >= 4s`);
  assert.equal(sim.bossesDefeated >= 1, true);
  assert.equal(sim.phase, 'draft');
  assert.equal(sim.draftCards.length, 3);

  const reroll = rerollDraft(sim, 100);
  assert.equal(reroll.rerolled, true);
  assert.equal(reroll.costPaid > 0, true);

  const applied = applyDraftCard(sim, 0);
  assert.equal(applied, true);
  assert.equal(sim.phase, 'playing');
  assert.equal(sim.biome, 'foundry');
});

test('Late-game anti-snowball: strict soft caps, Artillery mortar threat, and Tier 4 Boss tension', () => {
  const sim = createInitialSimulation(createDefaultProfile(), 505);

  // Simulate passing 40 positive power/firerate gates in a runaway build
  for (let i = 0; i < 40; i++) {
    sim.powerMult = applyDiminishedPower(sim.powerMult, 0.25);
    sim.fireRateMult = applyDiminishedFireRate(sim.fireRateMult, 0.2);
  }
  assert.equal(sim.powerMult <= 3.4, true);
  assert.equal(sim.fireRateMult <= 2.35, true);

  // Verify squadRank caps at 5 and squad fire bonus stays bounded
  for (let i = 0; i < 20; i++) {
    applyGatePass(sim, {
      id: 1000 + i,
      pairId: 500 + i,
      lane: 'left',
      x: -2.45,
      z: 0,
      width: 4.5,
      kind: 'squad',
      value: 8,
      baseValue: 8,
      isMultiplier: false,
      shootProgress: 0,
      hitsRequiredPerStep: 5,
      passed: false,
      hitFlash: 0,
      movingAmp: 0,
      movingPhase: 0,
    });
  }
  assert.equal(sim.squadRank, 5);
  assert.equal(getSquadFireBonus(sim) < 3.0, true);

  // Verify Artillery Dreadnought deploys telegraphed mortar strikes onto player lane
  sim.bossesDefeated = 3;
  sim.distance = 980;
  sim.enemies = [createEnemy(sim, 'artillery', 0, -30, true)];
  sim.enemies[0].actionTimer = 0.05;
  sim.enemyHazards = [];
  sim.gates = [];
  sim.waveSpawnTimer = 99;
  sim.gateSpawnTimer = 99;
  sim.nextBossDistance = 9999;
  stepSimulation(sim, IDLE_INPUT, 0.05);
  stepSimulation(sim, IDLE_INPUT, 0.05);
  assert.equal(sim.enemyHazards.some((h) => h.kind === 'mortar'), true, 'Artillery must fire telegraphed mortar ring');

  // Verify late-game gates scale durability with fireRate and stage
  sim.shotsCount = 4;
  sim.gates = [];
  spawnGatePair(sim, -40);
  assert.equal(sim.gates[0].hitsRequiredPerStep >= 14, true);

  // Verify Tier 4 Boss scales to >= 12s of estimated player DPS
  spawnBoss(sim);
  assert.notEqual(sim.boss, null);
  const estDps = estimatePlayerDps(sim);
  assert.equal((sim.boss?.maxHp ?? 0) >= estDps * 12, true);
});
