import {
  WORLD_RADIUS,
  WATER_LEVEL,
  LANDMARKS,
  RELICS,
  WIND_RINGS,
  BRIDGE_ROAD_PATHS,
  FORD_TRAIL_PATHS,
  WINDSAIL_START,
  WINDSAIL_END,
  AQUEDUCT_X_MIN,
  AQUEDUCT_X_MAX,
  AQUEDUCT_Z,
  getLandmarkTargetPos,
} from './config.js';
import { getTerrainHeight, getRiverInfo } from './terrain.js';

const MAP_EXTENT = 215; // World half-span shown on full topographic map

function worldToUv(wx, wz, size) {
  return {
    x: ((wx + MAP_EXTENT) / (MAP_EXTENT * 2)) * size,
    y: ((wz + MAP_EXTENT) / (MAP_EXTENT * 2)) * size,
  };
}

function bakeBaseMap(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let py = 0; py < size; py++) {
    const wz = (py / size) * MAP_EXTENT * 2 - MAP_EXTENT;
    for (let px = 0; px < size; px++) {
      const wx = (px / size) * MAP_EXTENT * 2 - MAP_EXTENT;
      const h = getTerrainHeight(wx, wz);
      const river = getRiverInfo(wx, wz);

      // Sunlit topographic cartography palette with crisp elevation shading.
      const hE = getTerrainHeight(wx + 4, wz);
      const hS = getTerrainHeight(wx, wz + 4);
      const shade = Math.max(0.76, Math.min(1.18, 1.0 + ((h - hE) + (h - hS)) * 0.045));

      let r;
      let g;
      let b;
      if (h < WATER_LEVEL - 0.1 || (river.inRiver && h < WATER_LEVEL + 0.5)) {
        const depth = Math.max(0, Math.min(1, (WATER_LEVEL - h) / 3.5));
        r = 34 - depth * 12;
        g = 152 - depth * 26;
        b = 178 - depth * 14;
      } else if (h < WATER_LEVEL + 1.2) {
        r = 224; g = 204; b = 158;
      } else if (h < 14) {
        r = 128; g = 172; b = 104;
      } else if (h < 22) {
        r = 154; g = 186; b = 112;
      } else if (h < 30) {
        r = 198; g = 184; b = 136;
      } else {
        r = 216; g = 206; b = 188;
      }

      // Subtle topographic contour rings every 5m
      const contour = Math.abs(((h + 100) % 5) - 2.5);
      if (h > WATER_LEVEL + 0.6 && contour < 0.22) {
        r *= 0.86; g *= 0.86; b *= 0.86;
      }

      const idx = (py * size + px) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round(r * shade)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(g * shade)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(b * shade)));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Underlay drivable roads in subtle warm parchment so real topology reads immediately.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const path of BRIDGE_ROAD_PATHS) {
    ctx.beginPath();
    path.points.forEach(([wx, wz], i) => {
      const p = worldToUv(wx, wz, size);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = 'rgba(72,56,40,0.45)';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(248,236,204,0.85)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // Foot trail / Tidal Ford underlay
  ctx.setLineDash([7, 6]);
  for (const path of FORD_TRAIL_PATHS) {
    ctx.beginPath();
    path.points.forEach(([wx, wz], i) => {
      const p = worldToUv(wx, wz, size);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = 'rgba(230,152,82,0.82)';
    ctx.lineWidth = 3.2;
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Solid Aqueduct bridge deck bar on base map
  const a1 = worldToUv(AQUEDUCT_X_MIN, AQUEDUCT_Z, size);
  const a2 = worldToUv(AQUEDUCT_X_MAX, AQUEDUCT_Z, size);
  ctx.strokeStyle = '#a84b2c';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(a1.x, a1.y);
  ctx.lineTo(a2.x, a2.y);
  ctx.stroke();
  ctx.strokeStyle = '#f5e6c8';
  ctx.lineWidth = 5;
  ctx.stroke();

  return canvas;
}

export function createWorldMap(minimapCanvas, fullMapCanvas, onSelectLandmark) {
  const baseCanvas = bakeBaseMap(512);
  const miniCtx = minimapCanvas.getContext('2d');
  const fullCtx = fullMapCanvas.getContext('2d');

  // Click on full map selects nearest landmark objective.
  fullMapCanvas.addEventListener('click', (e) => {
    const rect = fullMapCanvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * fullMapCanvas.width;
    const py = ((e.clientY - rect.top) / rect.height) * fullMapCanvas.height;
    const w = fullMapCanvas.width;
    const h = fullMapCanvas.height;
    // Map canvas fits square MAP_EXTENT*2 inside aspect rect (cover crop horizontally centered).
    const viewScale = Math.min(w, h) / (MAP_EXTENT * 2);
    const ox = w * 0.5;
    const oz = h * 0.5;
    const wx = (px - ox) / viewScale;
    const wz = (py - oz) / viewScale;

    let best = null;
    let bestD = 32;
    for (const lm of LANDMARKS) {
      const tgt = getLandmarkTargetPos(lm);
      const d = Math.min(Math.hypot(wx - lm.x, wz - lm.z), Math.hypot(wx - tgt.x, wz - tgt.z));
      if (d < bestD) {
        bestD = d;
        best = lm;
      }
    }
    if (best && onSelectLandmark) onSelectLandmark(best.id);
  });

  function drawPolyline(ctx, pts, toScreen, color, width, dash = [], glow = false) {
    if (!pts || pts.length < 2) return;
    ctx.save();
    ctx.beginPath();
    pts.forEach((p, i) => {
      const s = toScreen(p.x, p.z);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    });
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash(dash);
    if (glow) {
      ctx.strokeStyle = 'rgba(12, 22, 34, 0.72)';
      ctx.lineWidth = width + 4.5;
      ctx.stroke();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.restore();
  }

  function drawPlayerArrow(ctx, x, y, yaw, size = 9, color = '#fff5cc') {
    ctx.save();
    ctx.translate(x, y);
    // In canvas (x=+E, y=+S), yaw=0 points +Z (down/+S), so rotate accordingly.
    ctx.rotate(-yaw);
    ctx.beginPath();
    ctx.moveTo(0, size * 1.25);
    ctx.lineTo(-size * 0.78, -size * 0.78);
    ctx.lineTo(0, -size * 0.35);
    ctx.lineTo(size * 0.78, -size * 0.78);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#14202b';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  return {
    drawMinimap(playerPos, playerYaw, roverPos, route, quests) {
      const w = minimapCanvas.width;
      const h = minimapCanvas.height;
      miniCtx.clearRect(0, 0, w, h);
      const zoom = 148; // meters radius shown around player
      const scale = w / (zoom * 2);

      miniCtx.save();
      miniCtx.fillStyle = '#207f99';
      miniCtx.fillRect(0, 0, w, h);

      // Draw zoomed crop of baked topographic base canvas.
      const basePerM = baseCanvas.width / (MAP_EXTENT * 2);
      const sx = (playerPos.x - zoom + MAP_EXTENT) * basePerM;
      const sy = (playerPos.z - zoom + MAP_EXTENT) * basePerM;
      const sw = zoom * 2 * basePerM;
      miniCtx.drawImage(baseCanvas, sx, sy, sw, sw, 0, 0, w, h);

      const toMini = (wx, wz) => ({
        x: (wx - playerPos.x) * scale + w * 0.5,
        y: (wz - playerPos.z) * scale + h * 0.5,
      });

      // Wind-Sail Sky-Bridge indicator
      const wsA = toMini(WINDSAIL_START.x, WINDSAIL_START.z);
      const wsB = toMini(WINDSAIL_END.x, WINDSAIL_END.z);
      miniCtx.save();
      miniCtx.beginPath();
      miniCtx.moveTo(wsA.x, wsA.y);
      miniCtx.lineTo(wsB.x, wsB.y);
      miniCtx.strokeStyle = quests.unlockedPassages.windSail ? '#48f2ff' : 'rgba(255,212,102,0.55)';
      miniCtx.lineWidth = quests.unlockedPassages.windSail ? 4 : 2.5;
      if (!quests.unlockedPassages.windSail) miniCtx.setLineDash([4, 4]);
      miniCtx.stroke();
      miniCtx.restore();

      // Alternate route (dimmer dashed) + Active route (bold bright)
      if (route) {
        drawPolyline(miniCtx, route.alternate?.points, toMini, route.alternate?.mode === 'ford' ? 'rgba(255,150,66,0.55)' : 'rgba(52,216,232,0.55)', 2.5, [5, 4]);
        drawPolyline(miniCtx, route.active?.points, toMini, route.active?.color || '#34d8e8', 4.2, route.activeMode === 'ford' ? [8, 4] : [], true);
      }

      // Uncollected relics
      for (const r of RELICS) {
        if (quests.relicsCollected.has(r.id)) continue;
        const p = toMini(r.x, r.z);
        if (p.x < -8 || p.x > w + 8 || p.y < -8 || p.y > h + 8) continue;
        miniCtx.fillStyle = '#ffd564';
        miniCtx.beginPath();
        miniCtx.moveTo(p.x, p.y - 4);
        miniCtx.lineTo(p.x + 4, p.y);
        miniCtx.lineTo(p.x, p.y + 4);
        miniCtx.lineTo(p.x - 4, p.y);
        miniCtx.closePath();
        miniCtx.fill();
      }

      // Landmark beacon pins (using exact interactive target pos!)
      for (const lm of LANDMARKS) {
        const tgt = getLandmarkTargetPos(lm);
        const p = toMini(tgt.x, tgt.z);
        const lit = quests.beaconsLit.has(lm.id);
        const isTarget = quests.activeTargetId === lm.id;
        miniCtx.beginPath();
        miniCtx.arc(p.x, p.y, isTarget ? 6 : 4.2, 0, Math.PI * 2);
        miniCtx.fillStyle = lit ? '#ffd564' : isTarget ? '#ff5c42' : lm.color;
        miniCtx.fill();
        miniCtx.strokeStyle = '#111b24';
        miniCtx.lineWidth = 1.6;
        miniCtx.stroke();
      }

      // Rover marker
      const rp = toMini(roverPos.x, roverPos.z);
      miniCtx.fillStyle = '#e86f38';
      miniCtx.strokeStyle = '#fff5e0';
      miniCtx.lineWidth = 1.5;
      miniCtx.fillRect(rp.x - 4.5, rp.y - 3.5, 9, 7);
      miniCtx.strokeRect(rp.x - 4.5, rp.y - 3.5, 9, 7);

      // Player directional arrow
      drawPlayerArrow(miniCtx, w * 0.5, h * 0.5, playerYaw, 8.5, '#fff8d4');

      miniCtx.restore();
    },

    drawFullMap(playerPos, playerYaw, roverPos, route, quests) {
      const w = fullMapCanvas.width;
      const h = fullMapCanvas.height;
      fullCtx.clearRect(0, 0, w, h);

      // Rich coastal backdrop outside the baked square
      fullCtx.fillStyle = '#1d7690';
      fullCtx.fillRect(0, 0, w, h);

      // Fit full map centered inside the canvas with slight generous padding
      const span = 188;
      const scale = Math.min(w, h) / (span * 2);
      const cx = w * 0.5;
      const cz = h * 0.5;
      const toScreen = (wx, wz) => ({
        x: (wx - 16) * scale + cx,
        y: (wz - 8) * scale + cz,
      });

      const basePerM = baseCanvas.width / (MAP_EXTENT * 2);
      const drawW = MAP_EXTENT * 2 * scale;
      const topLeft = toScreen(-MAP_EXTENT, -MAP_EXTENT);
      fullCtx.drawImage(baseCanvas, 0, 0, baseCanvas.width, baseCanvas.height, topLeft.x, topLeft.y, drawW, drawW);

      // Compass grid overlay (subtle cartographic framing)
      fullCtx.strokeStyle = 'rgba(255,248,225,0.14)';
      fullCtx.lineWidth = 1;
      for (let g = -150; g <= 150; g += 75) {
        const p1 = toScreen(g, -200);
        const p2 = toScreen(g, 200);
        fullCtx.beginPath(); fullCtx.moveTo(p1.x, p1.y); fullCtx.lineTo(p2.x, p2.y); fullCtx.stroke();
        const q1 = toScreen(-200, g);
        const q2 = toScreen(200, g);
        fullCtx.beginPath(); fullCtx.moveTo(q1.x, q1.y); fullCtx.lineTo(q2.x, q2.y); fullCtx.stroke();
      }

      // Wind-Sail Sky-Bridge span marker
      const wsA = toScreen(WINDSAIL_START.x, WINDSAIL_START.z);
      const wsB = toScreen(WINDSAIL_END.x, WINDSAIL_END.z);
      fullCtx.save();
      fullCtx.beginPath();
      fullCtx.moveTo(wsA.x, wsA.y);
      fullCtx.lineTo(wsB.x, wsB.y);
      fullCtx.strokeStyle = quests.unlockedPassages.windSail ? '#4ef4ff' : 'rgba(255,214,102,0.75)';
      fullCtx.lineWidth = quests.unlockedPassages.windSail ? 6 : 4;
      if (!quests.unlockedPassages.windSail) fullCtx.setLineDash([8, 6]);
      fullCtx.stroke();
      fullCtx.restore();

      // Wind Ring markers along Bridge Road
      for (const wr of WIND_RINGS) {
        const p = toScreen(wr.x, wr.z);
        fullCtx.beginPath();
        fullCtx.arc(p.x, p.y, 6, 0, Math.PI * 2);
        fullCtx.strokeStyle = '#6cf7ff';
        fullCtx.lineWidth = 2.5;
        fullCtx.stroke();
      }

      // THICK, HIGH-CONTRAST DUAL ROUTE COMPARISON (always both visible!)
      if (route) {
        const isBridgeActive = route.activeMode === 'bridge';
        // Draw inactive route underneath, active route bold & glowing on top!
        if (isBridgeActive) {
          drawPolyline(fullCtx, route.ford?.points, toScreen, '#ff9642', 6.5, [12, 7], true);
          drawPolyline(fullCtx, route.bridge?.points, toScreen, '#2ee8f5', 9.0, [], true);
        } else {
          drawPolyline(fullCtx, route.bridge?.points, toScreen, '#2ee8f5', 6.5, [], true);
          drawPolyline(fullCtx, route.ford?.points, toScreen, '#ff9642', 9.0, [14, 7], true);
        }

        // Mid-route bold callout pills right on the map!
        const drawCallout = (pts, text, bg, border) => {
          if (!pts || pts.length < 3) return;
          const mid = pts[Math.floor(pts.length * 0.48)];
          const s = toScreen(mid.x, mid.z);
          fullCtx.save();
          fullCtx.font = '700 13px system-ui, -apple-system, sans-serif';
          const tw = fullCtx.measureText(text).width + 16;
          fullCtx.fillStyle = bg;
          fullCtx.strokeStyle = border;
          fullCtx.lineWidth = 2;
          fullCtx.beginPath();
          fullCtx.roundRect(s.x - tw * 0.5, s.y - 26, tw, 24, 6);
          fullCtx.fill();
          fullCtx.stroke();
          fullCtx.fillStyle = '#ffffff';
          fullCtx.textAlign = 'center';
          fullCtx.textBaseline = 'middle';
          fullCtx.fillText(text, s.x, s.y - 14);
          fullCtx.restore();
        };

        drawCallout(route.bridge.points, `BRIDGE · ${route.bridge.meters}m`, 'rgba(13,48,66,0.9)', '#2ee8f5');
        drawCallout(route.ford.points, `FORD · ${route.ford.meters}m`, 'rgba(72,36,14,0.9)', '#ff9642');
      }

      // Relic diamonds
      for (const r of RELICS) {
        const p = toScreen(r.x, r.z);
        const got = quests.relicsCollected.has(r.id);
        fullCtx.save();
        fullCtx.beginPath();
        fullCtx.moveTo(p.x, p.y - 6.5);
        fullCtx.lineTo(p.x + 6.5, p.y);
        fullCtx.lineTo(p.x, p.y + 6.5);
        fullCtx.lineTo(p.x - 6.5, p.y);
        fullCtx.closePath();
        fullCtx.fillStyle = got ? 'rgba(255,213,100,0.28)' : '#ffd564';
        fullCtx.fill();
        fullCtx.strokeStyle = '#1b1d24';
        fullCtx.lineWidth = 1.6;
        fullCtx.stroke();
        fullCtx.restore();
      }

      // Landmark beacon pins & crisp large labels (using interactive target pos!)
      fullCtx.font = '800 13px system-ui, -apple-system, sans-serif';
      fullCtx.textAlign = 'center';
      for (const lm of LANDMARKS) {
        const tgt = getLandmarkTargetPos(lm);
        const p = toScreen(tgt.x, tgt.z);
        const lit = quests.beaconsLit.has(lm.id);
        const isTarget = quests.activeTargetId === lm.id;

        if (isTarget) {
          fullCtx.beginPath();
          fullCtx.arc(p.x, p.y, 17, 0, Math.PI * 2);
          fullCtx.strokeStyle = '#ffe066';
          fullCtx.lineWidth = 3;
          fullCtx.stroke();
        }

        fullCtx.beginPath();
        fullCtx.arc(p.x, p.y, isTarget ? 10 : 8, 0, Math.PI * 2);
        fullCtx.fillStyle = lit ? '#ffd564' : isTarget ? '#ff5c42' : lm.color;
        fullCtx.fill();
        fullCtx.strokeStyle = '#141f29';
        fullCtx.lineWidth = 2.4;
        fullCtx.stroke();

        const label = lit ? `★ ${lm.shortName.toUpperCase()}` : lm.shortName.toUpperCase();
        const lw = fullCtx.measureText(label).width + 12;
        const ly = p.y + 22;
        fullCtx.fillStyle = 'rgba(14, 24, 34, 0.84)';
        fullCtx.beginPath();
        fullCtx.roundRect(p.x - lw * 0.5, ly - 10, lw, 20, 5);
        fullCtx.fill();
        fullCtx.fillStyle = lit ? '#ffe07d' : '#fff7e6';
        fullCtx.fillText(label, p.x, ly + 4);
      }

      // Solar Rover marker
      const rp = toScreen(roverPos.x, roverPos.z);
      fullCtx.fillStyle = '#e86f38';
      fullCtx.strokeStyle = '#fff7e6';
      fullCtx.lineWidth = 2;
      fullCtx.fillRect(rp.x - 8, rp.y - 6, 16, 12);
      fullCtx.strokeRect(rp.x - 8, rp.y - 6, 16, 12);

      // Explorer directional arrow
      const pp = toScreen(playerPos.x, playerPos.z);
      drawPlayerArrow(fullCtx, pp.x, pp.y, playerYaw, 11, '#fff6c8');

      // Subtle scale compass badge bottom-left of map
      fullCtx.fillStyle = 'rgba(14,24,34,0.82)';
      fullCtx.beginPath();
      fullCtx.roundRect(14, h - 42, 78, 28, 6);
      fullCtx.fill();
      fullCtx.fillStyle = '#f5ecd6';
      fullCtx.font = '800 12px system-ui, -apple-system, sans-serif';
      fullCtx.textAlign = 'center';
      fullCtx.fillText('N ↑ · 100m', 53, h - 24);
    },
  };
}
