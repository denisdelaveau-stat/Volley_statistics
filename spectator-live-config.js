/* VolleyLive spectator Live configuration. Match values never belong in this file.
   Spec: docs/specs/UI-SPECTATOR-SCORE.md, DOM-STATS. */
(function (root) {
  'use strict';
  root.VolleySpectatorConfig = {
    momentum: { windowSize: 8, minPoints: 4, advantageThreshold: 0.7 },
    // What Matters Now (docs/specs/UI-SPECTATOR-NOW.md): defaults to tune on recorded matches; any value left out
    // keeps the default of js/spectator-wmn.js.
    insights: {
      threshold: 70,
      minLifetimeMs: 12000,
      maxLifetimeMs: 30000,
      cooldownMs: 360000,
      replacementMargin: 15,
      momentumShift: { enabled: true, windowSize: 8, entryThreshold: 0.7, exitThreshold: 0.6, maxLeadAtStart: 4 },
      serviceRun: { enabled: true, minRun: 4, maxLeadAtStart: 4 },
      comeback: { enabled: true, minDeficit: 5 },
      leadChange: { enabled: true },
      criticalScore: { enabled: true, flowWindow: 5 },
      rotationToWatch: { enabled: true, minSample: 6, minDifferential: 4 },
      playerHotStretch: { enabled: true, minStreak: 3 },
      performanceChange: { enabled: true, minSample: 10, minChange: 15 },
    },
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
