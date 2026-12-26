import { LANDMARKS, RELICS, RELIC_BONUS, getLandmarkById, getLandmarkTargetPos } from './config.js';
import { computeRouteComparison } from './routes.js';

const VALID_LANDMARK_IDS = new Set(LANDMARKS.map((l) => l.id));
const VALID_BEACON_IDS = new Set(LANDMARKS.filter((l) => l.hasBeacon).map((l) => l.id));
const VALID_RELIC_IDS = new Set(RELICS.map((r) => r.id));

export function createQuestSystem() {
  const discovered = new Set(['waystation']);
  const beaconsLit = new Set();
  const relicsCollected = new Set();

  const state = {
    discovered,
    beaconsLit,
    relicsCollected,
    activeTargetId: 'aqueduct',
    activeRouteMode: 'bridge',
    unlockedPassages: {
      fordPylons: false,
      windSail: false,
    },
    finaleTriggered: false,
    finaleDismissed: false,
    toast: null,
    toastTimer: 0,

    getCapacityMultiplier() {
      return Number((1 + relicsCollected.size * RELIC_BONUS).toFixed(2));
    },

    getCapacityBonusPct() {
      return Math.round(relicsCollected.size * RELIC_BONUS * 100);
    },

    getSkyDuskFactor() {
      const n = beaconsLit.size;
      if (n <= 2) return 0.0;
      if (n === 3) return 0.85;
      if (n === 4) return 0.92;
      return 0.42; // Radiant dawn after 5/5!
    },

    setTarget(id) {
      if (LANDMARKS.some((l) => l.id === id)) {
        state.activeTargetId = id;
      }
    },

    cycleTarget() {
      const candidates = LANDMARKS.filter((l) => l.hasBeacon && !beaconsLit.has(l.id));
      const pool = candidates.length > 0 ? candidates : LANDMARKS;
      const idx = pool.findIndex((l) => l.id === state.activeTargetId);
      state.activeTargetId = pool[(idx + 1) % pool.length].id;
      return getLandmarkById(state.activeTargetId);
    },

    setRouteMode(mode) {
      state.activeRouteMode = mode === 'ford' ? 'ford' : 'bridge';
      return state.activeRouteMode;
    },

    toggleRouteMode() {
      state.activeRouteMode = state.activeRouteMode === 'bridge' ? 'ford' : 'bridge';
      return state.activeRouteMode;
    },

    showToast(title, subtitle, duration = 3.8) {
      state.toast = { title, subtitle };
      state.toastTimer = duration;
    },

    refreshUnlocks() {
      const newlyUnlocked = [];
      if (beaconsLit.size >= 1 && !state.unlockedPassages.fordPylons) {
        state.unlockedPassages.fordPylons = true;
        newlyUnlocked.push('Tidal Ford Lantern Causeway Raised');
      }
      if ((beaconsLit.has('windmills') || beaconsLit.size >= 3) && !state.unlockedPassages.windSail) {
        state.unlockedPassages.windSail = true;
        newlyUnlocked.push('Wind-Sail Sky-Bridge Unlocked');
      }
      return newlyUnlocked;
    },

    lightBeacon(id) {
      const lm = getLandmarkById(id);
      if (!lm || !lm.hasBeacon || beaconsLit.has(id)) return { lit: false, newlyUnlocked: [] };
      beaconsLit.add(id);
      discovered.add(id);
      const newlyUnlocked = state.refreshUnlocks();

      if (beaconsLit.size >= 5) {
        state.finaleTriggered = true;
        state.showToast('ALL 5 BEACONS LIT', 'Sunwake Valley Restored · Explore Freely', 5.0);
      } else {
        const sub = newlyUnlocked.length > 0 ? newlyUnlocked[0] : (lm.unlockText || `${beaconsLit.size}/5 Beacons Relit`);
        state.showToast(`BEACON LIT (${beaconsLit.size}/5)`, `${lm.shortName} · ${sub}`, 4.5);
        // Advance active objective to next unlit beacon automatically.
        const next = LANDMARKS.find((l) => l.hasBeacon && !beaconsLit.has(l.id));
        if (next) state.activeTargetId = next.id;
      }
      return { lit: true, newlyUnlocked, landmark: lm };
    },

    collectRelic(id) {
      if (relicsCollected.has(id)) return false;
      const r = RELICS.find((item) => item.id === id);
      if (!r) return false;
      relicsCollected.add(id);
      const pct = state.getCapacityBonusPct();
      state.showToast(`RELIC FOUND (${relicsCollected.size}/8)`, `${r.name} · +12% Stamina & Solar (Total +${pct}%)`, 3.6);
      return true;
    },

    checkProximity(x, z, onDiscover, onRelic) {
      // Landmark discovery
      for (const lm of LANDMARKS) {
        if (discovered.has(lm.id)) continue;
        const tgt = getLandmarkTargetPos(lm);
        const dCenter = Math.hypot(x - lm.x, z - lm.z);
        const dBeacon = Math.hypot(x - tgt.x, z - tgt.z);
        if (dCenter < lm.radius || dBeacon < 14) {
          discovered.add(lm.id);
          state.showToast(`DISCOVERED (${discovered.size}/6)`, lm.name, 3.2);
          if (onDiscover) onDiscover(lm);
        }
      }
      // Relic collection
      for (const r of RELICS) {
        if (relicsCollected.has(r.id)) continue;
        if (Math.hypot(x - r.x, z - r.z) < 4.5) {
          if (state.collectRelic(r.id) && onRelic) onRelic(r);
        }
      }
    },

    getNearbyUnlitBeacon(x, z, maxDist = 11.5) {
      for (const lm of LANDMARKS) {
        if (!lm.hasBeacon || beaconsLit.has(lm.id)) continue;
        const tgt = getLandmarkTargetPos(lm);
        const d = Math.hypot(x - tgt.x, z - tgt.z);
        if (d <= maxDist) return { landmark: lm, dist: d, x: tgt.x, z: tgt.z };
      }
      return null;
    },

    getActiveRoute(x, z) {
      return computeRouteComparison(x, z, state.activeTargetId, state.activeRouteMode, state.unlockedPassages, relicsCollected);
    },

    getActiveTargetPos() {
      return getLandmarkTargetPos(getLandmarkById(state.activeTargetId));
    },

    updateToast(dt) {
      if (state.toastTimer > 0) {
        state.toastTimer -= dt;
        if (state.toastTimer <= 0) state.toast = null;
      }
    },

    serialize(playerPos, roverPos, roverYaw) {
      return {
        discovered: Array.from(discovered),
        beaconsLit: Array.from(beaconsLit),
        relicsCollected: Array.from(relicsCollected),
        activeTargetId: state.activeTargetId,
        activeRouteMode: state.activeRouteMode,
        unlockedPassages: { ...state.unlockedPassages },
        finaleTriggered: state.finaleTriggered,
        finaleDismissed: state.finaleDismissed,
        playerPos: playerPos ? [playerPos.x, playerPos.z] : null,
        roverPos: roverPos ? [roverPos.x, roverPos.z, roverYaw] : null,
      };
    },

    hydrate(data) {
      if (!data || typeof data !== 'object') return;
      discovered.clear();
      discovered.add('waystation');
      if (Array.isArray(data.discovered)) {
        for (const id of data.discovered) {
          if (typeof id === 'string' && VALID_LANDMARK_IDS.has(id)) discovered.add(id);
        }
      }
      beaconsLit.clear();
      if (Array.isArray(data.beaconsLit)) {
        for (const id of data.beaconsLit) {
          if (typeof id === 'string' && VALID_BEACON_IDS.has(id)) {
            beaconsLit.add(id);
            discovered.add(id);
          }
        }
      }
      relicsCollected.clear();
      if (Array.isArray(data.relicsCollected)) {
        for (const id of data.relicsCollected) {
          if (typeof id === 'string' && VALID_RELIC_IDS.has(id)) relicsCollected.add(id);
        }
      }
      if (typeof data.activeTargetId === 'string' && VALID_LANDMARK_IDS.has(data.activeTargetId)) {
        state.activeTargetId = data.activeTargetId;
      } else {
        const next = LANDMARKS.find((l) => l.hasBeacon && !beaconsLit.has(l.id));
        state.activeTargetId = next ? next.id : 'aqueduct';
      }
      if (data.activeRouteMode === 'ford' || data.activeRouteMode === 'bridge') {
        state.activeRouteMode = data.activeRouteMode;
      }
      // Always derive passage unlocks & finale strictly from validated beacon count (never trust forged flags!).
      state.unlockedPassages.fordPylons = beaconsLit.size >= 1;
      state.unlockedPassages.windSail = beaconsLit.has('windmills') || beaconsLit.size >= 3;
      state.finaleTriggered = beaconsLit.size >= 5;
      state.finaleDismissed = data.finaleDismissed === true && state.finaleTriggered;
    },
  };

  return state;
}
