/* VolleyLive Coach Live Court configuration.
 * This file contains configurable rules only. Match/player values always come from the loaded match JSON.
 * Spec: docs/specs/UI-COACH-LIVE.md, DOM-THRESHOLDS. */
(function (root) {
  'use strict';
  root.VolleyCoachConfig = {
    rollingWindow: 5,
    // Trend of a skill (js/shared-player-model.js): the 5 latest actions against the mean of at least 3 before; an
    // arrow only past the noise (factor × standard error, the spread never under the floor, in points).
    trendMinBefore: 3,
    trendNoiseFactor: 1,
    trendNoiseFloor: 30,
    timelineLength: 12,
    minimumSample: 3,
    // Match MVP suggestions (docs/specs/UI-COACH-MVP.md): least actions before a player is ranked in a group.
    mvp: { attacks: 5, defences: 5, setterAttacks: 10 },
    status: {
      difficulty: {
        errorStreak: 3,
        efficiencyBelow: 15,
        efficiencyMinimumAttempts: 6,
        errors: 4,
        errorsEfficiencyBelow: 25,
        rollingDrop: 30,
      },
      watch: {
        errorStreak: 2,
        efficiencyBelow: 30,
        efficiencyMinimumAttempts: 5,
        receptionPoorRate: 40,
        rollingDrop: 15,
      },
      trendDelta: 10,
      recoveryPositiveActions: 2,
    },
    // Performance thresholds by position, preset « NAIA MEN — DEFAULT » (REQ6, DOM-THRESHOLDS): VolleyLive coaching
    // benchmarks, not official NAIA classifications. Each rule is [green from, orange from]: green when the value is
    // >= the first, orange when >= the second, red below; null = not applicable to the position (N/A, never red).
    // Values: attack efficiency (✓ − ✕) / total in %, blocks per set, perfect reception ✓ / total in %, controlled
    // defence ✓ / total in %. Positions: setter, oh, mb, opp, libero.
    performanceThresholds: {
      preset: 'NAIA MEN — DEFAULT',
      sample: { insufficientMaximum: 4, lowSampleMaximum: 9 },
      blockSets: { insufficientMaximum: 1, lowSampleMaximum: 2 },
      attack: { mb: [35, 25], opp: [30, 20], oh: [27.5, 17.5], setter: [25, 15], libero: null },
      block: { mb: [0.9, 0.6], opp: [0.65, 0.4], oh: [0.45, 0.25], setter: [0.4, 0.2], libero: null },
      // A middle blocker is evaluated in reception only when he records receptions, with the setter benchmark.
      reception: {
        libero: [55, 40],
        oh: [50, 35],
        opp: [45, 30],
        setter: [45, 30],
        mb: null,
        mbWhenReceiving: [45, 30],
      },
      receptionError: { greenMaximum: 5, orangeMaximum: 10 },
      defense: { libero: [60, 45], oh: [50, 35], setter: [50, 35], opp: [45, 30], mb: [40, 25] },
      // Service (product owner, 2026-12-10): (aces − errors) / serves in %; the libero does not serve.
      service: { setter: [40, 25], oh: [40, 25], mb: [40, 25], opp: [40, 25], libero: null },
      // Secondary block efficiency (the curve of the BLOC panel): >= 20 % green, >= 10 % orange.
      blockEfficiencyCurve: [20, 10],
    },
    outcome: {
      point: 'positive',
      kill: 'positive',
      ace: 'positive',
      positive: 'positive',
      perfect: 'positive',
      neutral: 'neutral',
      continue: 'neutral',
      playable: 'neutral',
      error: 'negative',
      fault: 'negative',
      blocked: 'negative',
      negative: 'negative',
    },
    roleOrder: ['setter', 'oh', 'mb', 'opp', 'libero'],
    skillOrder: ['attack', 'block', 'reception', 'defense', 'service', 'set', 'freeball'],
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
