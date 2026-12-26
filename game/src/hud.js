import { LANDMARKS, getLandmarkTargetPos } from './config.js';

export function createHud() {
  const el = {
    titleOverlay: document.getElementById('title-overlay'),
    mapOverlay: document.getElementById('map-overlay'),
    finaleOverlay: document.getElementById('finale-overlay'),
    hudRoot: document.getElementById('hud-root'),
    objName: document.getElementById('obj-name'),
    objDist: document.getElementById('obj-dist'),
    statBeacons: document.getElementById('stat-beacons'),
    statLandmarks: document.getElementById('stat-landmarks'),
    statRelics: document.getElementById('stat-relics'),
    routePill: document.getElementById('route-pill'),
    compassTape: document.getElementById('compass-tape'),
    modeLabel: document.getElementById('mode-label'),
    speedVal: document.getElementById('speed-val'),
    energyLabel: document.getElementById('energy-label'),
    energyVal: document.getElementById('energy-val'),
    energyFill: document.getElementById('energy-fill'),
    promptBar: document.getElementById('prompt-bar'),
    toast: document.getElementById('toast'),
    toastTitle: document.getElementById('toast-title'),
    toastSub: document.getElementById('toast-sub'),
    controlsHint: document.getElementById('controls-hint'),
    mapBeacons: document.getElementById('map-beacons'),
    mapRelics: document.getElementById('map-relics'),
    mapUnlock: document.getElementById('map-unlock'),
    routeCardBridge: document.getElementById('route-card-bridge'),
    routeCardFord: document.getElementById('route-card-ford'),
    routeBridgeMeta: document.getElementById('route-bridge-meta'),
    routeFordMeta: document.getElementById('route-ford-meta'),
    finaleStats: document.getElementById('finale-stats'),
    mapLandmarkList: document.getElementById('map-landmark-list'),
  };

  let lastCompassKey = '';
  let lastLandmarkListKey = '';

  function buildCompass(yaw, playerPos, quests) {
    const items = [];
    const cardinals = [
      { label: 'N', x: playerPos.x, z: playerPos.z - 200, color: '#fff3d4' },
      { label: 'E', x: playerPos.x + 200, z: playerPos.z, color: '#fff3d4' },
      { label: 'S', x: playerPos.x, z: playerPos.z + 200, color: '#fff3d4' },
      { label: 'W', x: playerPos.x - 200, z: playerPos.z, color: '#fff3d4' },
    ];
    for (const c of cardinals) {
      const ang = Math.atan2(c.x - playerPos.x, c.z - playerPos.z);
      items.push({ label: c.label, ang, color: c.color, isTarget: false });
    }
    for (const lm of LANDMARKS) {
      if (!lm.hasBeacon) continue;
      // Compass bearing points strictly to interactive Beacon pedestal!
      const tgt = getLandmarkTargetPos(lm);
      const ang = Math.atan2(tgt.x - playerPos.x, tgt.z - playerPos.z);
      const isTarget = lm.id === quests.activeTargetId;
      const lit = quests.beaconsLit.has(lm.id);
      items.push({
        label: isTarget ? `◆ ${lm.shortName.slice(0, 4).toUpperCase()}` : lit ? '★' : '●',
        ang,
        color: lit ? '#ffd564' : isTarget ? '#ff8b52' : lm.color,
        isTarget,
      });
    }

    const html = items
      .map((it) => {
        let diff = yaw - it.ang;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > 1.15) return '';
        const pct = 50 + (diff / 1.15) * 48;
        const cls = it.isTarget ? 'c-tick c-target' : 'c-tick';
        return `<span class="${cls}" style="left:${pct.toFixed(1)}%;color:${it.color}">${it.label}</span>`;
      })
      .join('');

    if (html !== lastCompassKey) {
      el.compassTape.innerHTML = html;
      lastCompassKey = html;
    }
  }

  return {
    setMapOpen(open) {
      el.mapOverlay.style.display = open ? 'flex' : 'none';
    },

    setTitleOpen(open) {
      el.titleOverlay.style.display = open ? 'flex' : 'none';
      el.hudRoot.style.display = open ? 'none' : 'block';
    },

    setHintsVisible(visible) {
      el.controlsHint.style.display = visible ? 'flex' : 'none';
    },

    setFinaleVisible(visible, quests) {
      el.finaleOverlay.style.display = visible ? 'flex' : 'none';
      if (visible && quests) {
        const capPct = quests.getCapacityBonusPct();
        el.finaleStats.textContent = `5/5 Beacons Relit · ${quests.discovered.size}/6 Landmarks · ${quests.relicsCollected.size}/8 Relics (+${capPct}% Capacity)`;
      }
    },

    bindRouteButtons(onSelectRoute, onSelectLandmark) {
      el.routeCardBridge.addEventListener('click', () => onSelectRoute('bridge'));
      el.routeCardFord.addEventListener('click', () => onSelectRoute('ford'));
      el.routePill.addEventListener('click', () => onSelectRoute(null));
      el.mapLandmarkList.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-lm]');
        if (btn && onSelectLandmark) onSelectLandmark(btn.dataset.lm);
      });
    },

    update(state) {
      const {
        playerPos,
        cameraYaw,
        inRover,
        speedKmh,
        stamina,
        maxStamina,
        boost,
        maxBoost,
        windBoostActive,
        quests,
        route,
        promptText,
        hidePromptForCover,
        mapOpen,
      } = state;

      // Distance strictly measured to the active interactive target coordinate (beacon pedestal!).
      const targetPos = quests.getActiveTargetPos();
      const targetDist = Math.round(Math.hypot(targetPos.x - playerPos.x, targetPos.z - playerPos.z));
      const isArrived = Boolean(route?.arrived || targetDist <= 6);

      el.objName.textContent = route?.targetName || 'Sunspire Aqueduct';
      el.objDist.textContent = isArrived ? 'ARRIVED' : `${targetDist}m`;
      el.statBeacons.textContent = `${quests.beaconsLit.size}/5`;
      el.statLandmarks.textContent = `${quests.discovered.size}/6`;
      const capPct = quests.getCapacityBonusPct();
      el.statRelics.textContent = capPct > 0 ? `${quests.relicsCollected.size}/8 (+${capPct}%)` : `${quests.relicsCollected.size}/8`;

      if (route) {
        const isFord = route.activeMode === 'ford';
        el.routePill.textContent = isArrived
          ? `[C] ${isFord ? 'FORD' : 'BRIDGE'} · ARRIVED`
          : isFord
            ? `[C] FORD · ${route.ford.meters}m`
            : `[C] BRIDGE · ${route.bridge.meters}m`;
        el.routePill.className = isFord ? 'route-pill route-ford' : 'route-pill route-bridge';
      }

      buildCompass(cameraYaw, playerPos, quests);

      el.modeLabel.textContent = inRover ? 'SOLAR ROVER' : 'ON FOOT';
      el.speedVal.textContent = `${Math.round(speedKmh)} km/h`;

      const curE = Math.round(inRover ? boost : stamina);
      const maxE = Math.round(inRover ? maxBoost : maxStamina);
      const pct = maxE > 0 ? Math.max(0, Math.min(100, (curE / maxE) * 100)) : 0;
      el.energyLabel.textContent = windBoostActive ? 'WIND SURGE' : inRover ? 'SOLAR BOOST' : 'STAMINA';
      el.energyVal.textContent = capPct > 0 ? `${curE}/${maxE} (+${capPct}%)` : `${curE}/${maxE}`;
      el.energyFill.style.width = `${pct.toFixed(1)}%`;
      el.energyFill.className = windBoostActive ? 'energy-fill energy-wind' : inRover ? 'energy-fill energy-solar' : 'energy-fill energy-stamina';

      // Non-overlapping contextual prompt placed cleanly near top center below compass.
      if (promptText && !hidePromptForCover && !mapOpen) {
        el.promptBar.textContent = promptText;
        el.promptBar.style.display = 'inline-flex';
      } else {
        el.promptBar.style.display = 'none';
      }

      if (quests.toast && !mapOpen) {
        el.toastTitle.textContent = quests.toast.title;
        el.toastSub.textContent = quests.toast.subtitle;
        el.toast.style.display = 'flex';
      } else {
        el.toast.style.display = 'none';
      }

      if (mapOpen && route) {
        el.mapBeacons.textContent = `${quests.beaconsLit.size}/5`;
        el.mapRelics.textContent = capPct > 0 ? `${quests.relicsCollected.size}/8 (+${capPct}%)` : `${quests.relicsCollected.size}/8`;
        const unlockBits = [];
        if (quests.unlockedPassages.fordPylons) unlockBits.push('Ford Causeway Lit');
        if (quests.unlockedPassages.windSail) unlockBits.push('Wind-Sail Sky-Bridge Open');
        el.mapUnlock.textContent = unlockBits.length > 0 ? unlockBits.join(' · ') : 'Light beacons to unlock crossings';

        el.routeCardBridge.classList.toggle('active', route.activeMode === 'bridge');
        el.routeCardFord.classList.toggle('active', route.activeMode === 'ford');
        el.routeBridgeMeta.textContent = route.bridge.arrived ? '0m · Arrived at beacon' : `${route.bridge.meters}m · ${route.bridge.rewardHint}`;
        el.routeFordMeta.textContent = route.ford.arrived ? '0m · Arrived at beacon' : `${route.ford.meters}m · ${route.ford.rewardHint}`;

        const listKey = `${quests.activeTargetId}|${Array.from(quests.beaconsLit).sort().join(',')}|${Array.from(quests.discovered).sort().join(',')}`;
        if (listKey !== lastLandmarkListKey) {
          lastLandmarkListKey = listKey;
          el.mapLandmarkList.innerHTML = LANDMARKS.map((lm) => {
            const lit = quests.beaconsLit.has(lm.id);
            const isT = lm.id === quests.activeTargetId;
            const badge = !lm.hasBeacon ? 'START' : lit ? 'LIT' : 'BEACON';
            return `<button class="lm-chip ${isT ? 'lm-active' : ''} ${lit ? 'lm-lit' : ''}" data-lm="${lm.id}"><span>${lm.shortName}</span><b>${badge}</b></button>`;
          }).join('');
        }
      }
    },
  };
}
