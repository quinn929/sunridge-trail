import { LANDMARKS, ROAD_SEGMENTS, WATER_LEVEL, WORLD_HALF, WORLD_SIZE } from './config.js';
import { AQUEDUCT_X0, AQUEDUCT_X1, AQUEDUCT_Z, riverDistance, roadDistance, terrainHeight } from './terrain.js';

export function createWorldMap(quests) {
  const bakeSize = 520;
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = bakeSize;
  baseCanvas.height = bakeSize;
  const bctx = baseCanvas.getContext('2d');

  function worldToMap(wx, wz, size = bakeSize) {
    return [
      ((wx + WORLD_HALF) / WORLD_SIZE) * size,
      ((wz + WORLD_HALF) / WORLD_SIZE) * size,
    ];
  }

  function mapToWorld(mx, my, size = bakeSize) {
    return [
      (mx / size) * WORLD_SIZE - WORLD_HALF,
      (my / size) * WORLD_SIZE - WORLD_HALF,
    ];
  }

  // Bake elevation + contour lines + river + sea from real terrain.js
  function bakeTopography() {
    const img = bctx.createImageData(bakeSize, bakeSize);
    const data = img.data;
    const heights = new Float32Array(bakeSize * bakeSize);

    for (let py = 0; py < bakeSize; py++) {
      const wz = (py / bakeSize) * WORLD_SIZE - WORLD_HALF;
      for (let px = 0; px < bakeSize; px++) {
        const wx = (px / bakeSize) * WORLD_SIZE - WORLD_HALF;
        const h = terrainHeight(wx, wz);
        heights[py * bakeSize + px] = h;
        const idx = (py * bakeSize + px) * 4;

        if (h < WATER_LEVEL) {
          const depth = Math.min(1, (-h) / 10);
          data[idx] = Math.round(36 - depth * 12);
          data[idx + 1] = Math.round(128 - depth * 35);
          data[idx + 2] = Math.round(148 - depth * 28);
          data[idx + 3] = 255;
        } else if (h < 3.0) {
          data[idx] = 212;
          data[idx + 1] = 186;
          data[idx + 2] = 136;
          data[idx + 3] = 255;
        } else {
          const t = Math.min(1, h / 145);
          // Hypsometric valley green -> warm ochre -> pale limestone peak
          let r, g, bl;
          if (t < 0.45) {
            const k = t / 0.45;
            r = 98 + k * 68;
            g = 122 + k * 14;
            bl = 76 + k * 6;
          } else {
            const k = (t - 0.45) / 0.55;
            r = 166 + k * 54;
            g = 136 + k * 64;
            bl = 82 + k * 90;
          }
          data[idx] = Math.round(r);
          data[idx + 1] = Math.round(g);
          data[idx + 2] = Math.round(bl);
          data[idx + 3] = 255;
        }
      }
    }

    // Add elevation contour lines every 16m + subtle hillshade
    const step = 16;
    for (let py = 1; py < bakeSize - 1; py++) {
      for (let px = 1; px < bakeSize - 1; px++) {
        const h = heights[py * bakeSize + px];
        const idx = (py * bakeSize + px) * 4;
        if (h <= WATER_LEVEL) continue;
        const hR = heights[py * bakeSize + px + 1];
        const hD = heights[(py + 1) * bakeSize + px];
        const shade = (hR - h) * 0.7 + (hD - h) * 0.5;
        const shadeBias = Math.max(-22, Math.min(22, -shade * 3.2));
        data[idx] = Math.max(0, Math.min(255, data[idx] + shadeBias));
        data[idx + 1] = Math.max(0, Math.min(255, data[idx + 1] + shadeBias));
        data[idx + 2] = Math.max(0, Math.min(255, data[idx + 2] + shadeBias));

        const band = Math.floor(h / step);
        if (Math.floor(hR / step) !== band || Math.floor(hD / step) !== band) {
          data[idx] = Math.round(data[idx] * 0.72);
          data[idx + 1] = Math.round(data[idx + 1] * 0.72);
          data[idx + 2] = Math.round(data[idx + 2] * 0.72);
        }
      }
    }
    bctx.putImageData(img, 0, 0);

    // Draw road network splines cleanly on top
    bctx.lineCap = 'round';
    bctx.lineJoin = 'round';
    bctx.strokeStyle = 'rgba(54, 38, 26, 0.7)';
    bctx.lineWidth = 5.5;
    for (const [, , pts] of ROAD_SEGMENTS) {
      bctx.beginPath();
      pts.forEach(([x, z], i) => {
        const [mx, my] = worldToMap(x, z);
        if (i === 0) bctx.moveTo(mx, my);
        else bctx.lineTo(mx, my);
      });
      bctx.stroke();
    }

    bctx.strokeStyle = '#ecd5ad';
    bctx.lineWidth = 2.8;
    for (const [, , pts] of ROAD_SEGMENTS) {
      bctx.beginPath();
      pts.forEach(([x, z], i) => {
        const [mx, my] = worldToMap(x, z);
        if (i === 0) bctx.moveTo(mx, my);
        else bctx.lineTo(mx, my);
      });
      bctx.stroke();
    }

    // Highlight Sunspire Aqueduct bridge span
    const [bx0, by0] = worldToMap(AQUEDUCT_X0, AQUEDUCT_Z);
    const [bx1, by1] = worldToMap(AQUEDUCT_X1, AQUEDUCT_Z);
    bctx.strokeStyle = '#fff0cb';
    bctx.lineWidth = 4.5;
    bctx.beginPath();
    bctx.moveTo(bx0, by0);
    bctx.lineTo(bx1, by1);
    bctx.stroke();
  }

  bakeTopography();

  function drawOverlayMarkers(ctx, px, pz, pyaw, roverPos, toCanvasCoords, showLabels) {
    // Direct Foot Shortcut line (when full map is open)
    if (showLabels && quests.routePoints && quests.routePoints.length > 1) {
      const target = quests.getTargetLandmark();
      const [sx, sy] = toCanvasCoords(px, pz);
      const [tx, ty] = toCanvasCoords(target.x, target.z);
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 198, 114, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();
    }

    // Active planned road route
    if (quests.routePoints && quests.routePoints.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#4ee8d8';
      ctx.lineWidth = showLabels ? 3.5 : 2.6;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      quests.routePoints.forEach(([rx, rz], idx) => {
        const [cx, cy] = toCanvasCoords(rx, rz);
        if (idx === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Tidal Sandbar Ford crossing indicator
    const [fx, fy] = toCanvasCoords(125, 360);
    ctx.strokeStyle = 'rgba(236, 213, 173, 0.85)';
    ctx.lineWidth = showLabels ? 2.5 : 1.8;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(fx - 14, fy);
    ctx.lineTo(fx + 14, fy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Landmarks with distinctive vector silhouettes
    for (const lm of LANDMARKS) {
      const [lx, ly] = toCanvasCoords(lm.x, lm.z);
      const isTarget = lm.id === quests.activeTargetId;
      const isLit = quests.litBeacons.has(lm.id);
      const isDiscovered = quests.discovered.has(lm.id);

      if (isTarget) {
        ctx.beginPath();
        ctx.arc(lx, ly, showLabels ? 12 : 8, 0, Math.PI * 2);
        ctx.strokeStyle = '#4ee8d8';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(lx, ly, showLabels ? 6.5 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = isLit ? '#ffcf67' : isDiscovered ? '#ffffff' : '#8b95a5';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#181c22';
      ctx.stroke();

      // Tiny inner glyph per landmark type
      ctx.strokeStyle = '#181c22';
      ctx.lineWidth = 1.3;
      if (lm.id === 'windmill') {
        ctx.beginPath();
        ctx.moveTo(lx - 3, ly - 3);
        ctx.lineTo(lx + 3, ly + 3);
        ctx.moveTo(lx + 3, ly - 3);
        ctx.lineTo(lx - 3, ly + 3);
        ctx.stroke();
      } else if (lm.id === 'aqueduct') {
        ctx.fillStyle = '#181c22';
        ctx.fillRect(lx - 3.5, ly - 1.5, 7, 3);
      } else if (lm.id === 'observatory') {
        ctx.beginPath();
        ctx.arc(lx, ly + 1, 3, Math.PI, 0);
        ctx.stroke();
      }

      if (showLabels) {
        ctx.font = '700 11px sans-serif';
        ctx.textAlign = 'center';
        const label = lm.short;
        const w = ctx.measureText(label).width + 10;
        ctx.fillStyle = 'rgba(18, 22, 28, 0.82)';
        ctx.fillRect(lx - w / 2, ly - 22, w, 14);
        ctx.fillStyle = isTarget ? '#4ee8d8' : isLit ? '#ffcf67' : '#f7f1e3';
        ctx.fillText(label, lx, ly - 11);
      }
    }

    // Parked Rover Marker
    if (roverPos) {
      const [vx, vy] = toCanvasCoords(roverPos.x, roverPos.z);
      ctx.fillStyle = '#ee7b54';
      ctx.strokeStyle = '#14171c';
      ctx.lineWidth = 1.5;
      ctx.fillRect(vx - 4.5, vy - 4.5, 9, 9);
      ctx.strokeRect(vx - 4.5, vy - 4.5, 9, 9);
    }

    // Player Direction Arrow (Three.js yaw: forward = (sin(yaw), cos(yaw)))
    const [ux, uy] = toCanvasCoords(px, pz);
    const dirX = Math.sin(pyaw);
    const dirY = Math.cos(pyaw);
    const perpX = -dirY;
    const perpY = dirX;
    const tip = showLabels ? 9.5 : 8;
    const tail = showLabels ? 5.5 : 4.5;

    ctx.beginPath();
    ctx.moveTo(ux + dirX * tip, uy + dirY * tip);
    ctx.lineTo(ux - dirX * tail + perpX * 5.2, uy - dirY * tail + perpY * 5.2);
    ctx.lineTo(ux - dirX * 2, uy - dirY * 2);
    ctx.lineTo(ux - dirX * tail - perpX * 5.2, uy - dirY * tail - perpY * 5.2);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#14171c';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  return {
    baseCanvas,
    renderMinimap(canvas, px, pz, pyaw, roverPos) {
      const ctx = canvas.getContext('2d');
      const s = canvas.width;
      ctx.clearRect(0, 0, s, s);

      // Zoomed local view centered near player, clamped to full map bounds
      const zoomSpan = 1750;
      const halfSpan = zoomSpan * 0.5;
      const cx = Math.max(-WORLD_HALF + halfSpan, Math.min(WORLD_HALF - halfSpan, px));
      const cz = Math.max(-WORLD_HALF + halfSpan, Math.min(WORLD_HALF - halfSpan, pz));

      const sx = ((cx - halfSpan + WORLD_HALF) / WORLD_SIZE) * bakeSize;
      const sy = ((cz - halfSpan + WORLD_HALF) / WORLD_SIZE) * bakeSize;
      const sw = (zoomSpan / WORLD_SIZE) * bakeSize;

      ctx.drawImage(baseCanvas, sx, sy, sw, sw, 0, 0, s, s);

      const toMini = (wx, wz) => [
        ((wx - (cx - halfSpan)) / zoomSpan) * s,
        ((wz - (cz - halfSpan)) / zoomSpan) * s,
      ];
      drawOverlayMarkers(ctx, px, pz, pyaw, roverPos, toMini, true);
    },

    renderWorldMap(canvas, px, pz, pyaw, roverPos) {
      const ctx = canvas.getContext('2d');
      const s = canvas.width;
      ctx.clearRect(0, 0, s, s);
      ctx.drawImage(baseCanvas, 0, 0, s, s);

      // Subtle coordinate grid lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const g = (s / 4) * i;
        ctx.beginPath();
        ctx.moveTo(g, 0);
        ctx.lineTo(g, s);
        ctx.moveTo(0, g);
        ctx.lineTo(s, g);
        ctx.stroke();
      }

      drawOverlayMarkers(ctx, px, pz, pyaw, roverPos, (wx, wz) => worldToMap(wx, wz, s), true);

      // Legend & Route Choice comparison in bottom-left of full map
      ctx.fillStyle = 'rgba(18, 22, 28, 0.88)';
      ctx.fillRect(10, s - 74, 248, 64);
      ctx.font = '700 10px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#4ee8d8';
      ctx.fillText(`--- ROAD ROUTE: ${quests.roadMeters}M (ROVER FASTEST)`, 18, s - 56);
      ctx.fillStyle = '#f4c672';
      ctx.fillText(`··· RIDGE SHORTCUT: ${quests.shortcutMeters}M (ON FOOT)`, 18, s - 39);
      ctx.fillStyle = '#f7f1e3';
      ctx.fillText('● LIT BEACON   ■ SOLAR ROVER', 18, s - 21);
    },

    pickLandmarkAt(canvasX, canvasY, canvasSize) {
      const [wx, wz] = mapToWorld(canvasX, canvasY, canvasSize);
      let best = null;
      let bestDist = 180;
      for (const lm of LANDMARKS) {
        const d = Math.hypot(lm.x - wx, lm.z - wz);
        if (d < bestDist) {
          bestDist = d;
          best = lm;
        }
      }
      return best;
    },
  };
}
