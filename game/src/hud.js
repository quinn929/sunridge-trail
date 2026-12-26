import { LANDMARKS, PLAYER_PHYSICS, ROVER_PHYSICS } from './config.js';

export function createHud(quests, worldMap) {
  const el = {
    compassCanvas: document.getElementById('compass-canvas'),
    compassSub: document.getElementById('compass-sub'),
    questTitle: document.getElementById('quest-title'),
    questDesc: document.getElementById('quest-desc'),
    statBeacons: document.getElementById('stat-beacons'),
    statLandmarks: document.getElementById('stat-landmarks'),
    statRelics: document.getElementById('stat-relics'),
    modeLabel: document.getElementById('mode-label'),
    speedVal: document.getElementById('speed-val'),
    barFill: document.getElementById('bar-fill'),
    controlsHint: document.getElementById('controls-hint'),
    minimapCanvas: document.getElementById('minimap-canvas'),
    interactPrompt: document.getElementById('interact-prompt'),
    banner: document.getElementById('banner'),
    bannerKicker: document.getElementById('banner-kicker'),
    bannerTitle: document.getElementById('banner-title'),
    bannerSub: document.getElementById('banner-sub'),
    mapOverlay: document.getElementById('map-overlay'),
    worldmapCanvas: document.getElementById('worldmap-canvas'),
    journalList: document.getElementById('journal-list'),
    journalSummary: document.getElementById('journal-summary'),
    titleOverlay: document.getElementById('title-overlay'),
    startBtn: document.getElementById('start-btn'),
    status: document.getElementById('status'),
    hudRoot: document.getElementById('hud'),
  };

  let showHints = true;

  function renderCompass(px, pz, camYaw) {
    const ctx = el.compassCanvas.getContext('2d');
    const w = el.compassCanvas.width;
    const h = el.compassCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Three.js camera looks along +sin(yaw), +cos(yaw)
    // Heading angle clockwise from North (-Z): atan2(sin(yaw), -cos(yaw))
    const heading = Math.atan2(Math.sin(camYaw), -Math.cos(camYaw));
    const fovRad = Math.PI * 0.95;

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(10, h - 8);
    ctx.lineTo(w - 10, h - 8);
    ctx.stroke();

    const cardinals = [
      ['N', 0],
      ['NE', Math.PI * 0.25],
      ['E', Math.PI * 0.5],
      ['SE', Math.PI * 0.75],
      ['S', Math.PI],
      ['SW', -Math.PI * 0.75],
      ['W', -Math.PI * 0.5],
      ['NW', -Math.PI * 0.25],
    ];

    ctx.font = '700 10px sans-serif';
    ctx.textAlign = 'center';
    for (const [label, ang] of cardinals) {
      let diff = ang - heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > fovRad * 0.5) continue;
      const x = w * 0.5 + (diff / (fovRad * 0.5)) * (w * 0.45);
      ctx.fillStyle = label === 'N' ? '#f4c672' : '#cbbba0';
      ctx.fillText(label, x, 12);
    }

    // Landmark pins on compass
    for (const lm of LANDMARKS) {
      const ang = Math.atan2(lm.x - px, -(lm.z - pz));
      let diff = ang - heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > fovRad * 0.5) continue;
      const x = w * 0.5 + (diff / (fovRad * 0.5)) * (w * 0.45);
      const isTarget = lm.id === quests.activeTargetId;
      const isLit = quests.litBeacons.has(lm.id);
      ctx.fillStyle = isTarget ? '#4ee8d8' : isLit ? '#f4c672' : '#e6dac5';
      ctx.beginPath();
      ctx.arc(x, h - 8, isTarget ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center tick
    ctx.fillStyle = '#f4c672';
    ctx.fillRect(w * 0.5 - 1, h - 13, 2, 10);

    const target = quests.getTargetLandmark();
    const dist = Math.round(Math.hypot(target.x - px, target.z - pz));
    const bearDeg = Math.round(((Math.atan2(target.x - px, -(target.z - pz)) * 180) / Math.PI + 360) % 360);
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const dirLabel = dirs[Math.round(bearDeg / 45) % 8];
    el.compassSub.textContent = `${target.name.toUpperCase()} · ${dist}M ${dirLabel}`;
  }

  function refreshJournal(px, pz) {
    el.journalList.innerHTML = '';
    for (const lm of LANDMARKS) {
      const dist = Math.round(Math.hypot(lm.x - px, lm.z - pz));
      const isTarget = lm.id === quests.activeTargetId;
      const isLit = quests.litBeacons.has(lm.id);
      const isDisc = quests.discovered.has(lm.id);

      const row = document.createElement('div');
      row.className = `landmark-row${isTarget ? ' active' : ''}`;
      row.innerHTML = `
        <div>
          <div class="landmark-name">${lm.name}</div>
          <div class="landmark-meta">${lm.kind} · ${dist}m</div>
        </div>
        <span class="tag ${isLit ? 'tag-lit' : 'tag-open'}">${
          lm.hasBeacon ? (isLit ? 'LIT' : 'BEACON') : isDisc ? 'BASE' : 'UNSEEN'
        }</span>
      `;
      row.addEventListener('click', () => {
        quests.setActiveTarget(lm.id);
        quests.computeRoute(px, pz, lm.id);
      });
      el.journalList.appendChild(row);
    }

    el.journalSummary.innerHTML = `
      <span class="stat-pill">BEACONS <b>${quests.litBeacons.size}/5</b></span>
      <span class="stat-pill">LANDMARKS <b>${quests.discovered.size}/6</b></span>
      <span class="stat-pill">RELICS <b>${quests.relicCount}/8</b></span>
    `;
  }

  return {
    el,
    toggleHints() {
      showHints = !showHints;
      el.controlsHint.style.display = showHints ? 'block' : 'none';
    },
    setTitleVisible(visible) {
      el.titleOverlay.style.display = visible ? 'flex' : 'none';
      el.hudRoot.style.display = visible ? 'none' : 'block';
    },
    setMapVisible(visible) {
      el.mapOverlay.style.display = visible ? 'flex' : 'none';
    },
    announce(msg) {
      el.status.textContent = msg;
    },
    update(px, pz, pyaw, camYaw, onFoot, speedMeters, stamina, boost, roverPos, nearRover, nearBeacon, mapOpen) {
      renderCompass(px, pz, camYaw);

      const target = quests.getTargetLandmark();
      const targetDist = Math.round(Math.hypot(target.x - px, target.z - pz));
      if (quests.litBeacons.size >= 5) {
        el.questTitle.textContent = 'All 5 Beacons Restored!';
        el.questDesc.textContent = 'Explore Beacon Valley freely or collect remaining relics.';
      } else {
        el.questTitle.textContent = `Relight ${target.name}`;
        el.questDesc.textContent = `Road ${quests.roadMeters}m (Rover) · Shortcut ${quests.shortcutMeters}m (Foot)`;
      }

      el.statBeacons.textContent = `${quests.litBeacons.size}/5`;
      el.statLandmarks.textContent = `${quests.discovered.size}/6`;
      el.statRelics.textContent = `${quests.relicCount}/8 (+${quests.relicCount * 12}%)`;

      const kmh = Math.round(Math.abs(speedMeters) * 1.85);
      el.modeLabel.textContent = onFoot ? 'ON FOOT' : 'SOLAR ROVER';
      el.modeLabel.style.color = onFoot ? '#49d1c5' : '#f4c672';
      el.speedVal.textContent = String(kmh);
      const pct = onFoot
        ? (stamina / PLAYER_PHYSICS.maxStamina) * 100
        : (boost / ROVER_PHYSICS.maxBoost) * 100;
      el.barFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;

      if (nearBeacon) {
        el.interactPrompt.textContent = '[F] RELIGHT ANCIENT BEACON';
        el.interactPrompt.style.display = 'block';
      } else if (onFoot && nearRover) {
        el.interactPrompt.textContent = '[E] DRIVE SOLAR ROVER';
        el.interactPrompt.style.display = 'block';
      } else if (!onFoot) {
        el.interactPrompt.textContent = '[E] STEP OUT ON FOOT · [SHIFT] BOOST';
        el.interactPrompt.style.display = showHints ? 'block' : 'none';
        el.interactPrompt.style.background = 'rgba(20, 24, 30, 0.72)';
        el.interactPrompt.style.color = '#cbbba0';
      } else {
        el.interactPrompt.style.display = 'none';
      }

      if (nearBeacon || (onFoot && nearRover)) {
        el.interactPrompt.style.background = 'rgba(244, 198, 114, 0.96)';
        el.interactPrompt.style.color = '#161a20';
      }

      if (quests.bannerTimer > 0) {
        el.bannerKicker.textContent = quests.bannerKicker;
        el.bannerTitle.textContent = quests.bannerTitle;
        el.bannerSub.textContent = quests.bannerSub;
        el.banner.style.display = 'block';
      } else {
        el.banner.style.display = 'none';
      }

      worldMap.renderMinimap(el.minimapCanvas, px, pz, pyaw, roverPos);

      if (mapOpen) {
        worldMap.renderWorldMap(el.worldmapCanvas, px, pz, pyaw, roverPos);
        refreshJournal(px, pz);
      }
    },
  };
}
