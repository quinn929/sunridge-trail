import * as THREE from 'three';
import {
  WORLD_RADIUS,
  WATER_LEVEL,
  ROAD_SEGMENTS,
  FORD_SEGMENTS,
  FORD_CAUSEWAY,
  AQUEDUCT_Z,
  AQUEDUCT_X_MIN,
  AQUEDUCT_X_MAX,
  AQUEDUCT_DECK_Y,
  AQUEDUCT_HALF_W,
  WINDSAIL_START,
  WINDSAIL_END,
} from './config.js';
import { fbm2D, smoothstep } from './rng.js';

export function getRiverCenterX(z) {
  return 40 - Math.sin((z - 20) * 0.019) * 36;
}

export function getRiverHalfWidth(z) {
  const bayOpen = smoothstep(92, 165, z) * 68;
  const canyon = Math.sin((z + 18) * 0.032) * 2.5;
  return 16.5 + canyon + bayOpen;
}

export function getRiverInfo(x, z) {
  const cx = getRiverCenterX(z);
  const hw = getRiverHalfWidth(z);
  const dist = Math.abs(x - cx);
  return { cx, hw, dist, inRiver: dist < hw };
}

export function distToSegment(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const apx = px - ax;
  const apz = pz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-6) return { dist: Math.hypot(apx, apz), t: 0 };
  const t = Math.max(0, Math.min(1, (apx * abx + apz * abz) / lenSq));
  return { dist: Math.hypot(px - (ax + abx * t), pz - (az + abz * t)), t };
}

export function getRoadDistance(x, z) {
  let minD = Infinity;
  for (const poly of ROAD_SEGMENTS) {
    for (let i = 0; i < poly.length - 1; i++) {
      const { dist } = distToSegment(x, z, poly[i][0], poly[i][1], poly[i + 1][0], poly[i + 1][1]);
      if (dist < minD) minD = dist;
    }
  }
  return minD;
}

export function getFordTrailDistance(x, z) {
  let minD = Infinity;
  for (const poly of FORD_SEGMENTS) {
    for (let i = 0; i < poly.length - 1; i++) {
      const { dist } = distToSegment(x, z, poly[i][0], poly[i][1], poly[i + 1][0], poly[i + 1][1]);
      if (dist < minD) minD = dist;
    }
  }
  return minD;
}

export function getFordCausewayInfo(x, z) {
  let minD = Infinity;
  let bestT = 0;
  for (let i = 0; i < FORD_CAUSEWAY.length - 1; i++) {
    const res = distToSegment(x, z, FORD_CAUSEWAY[i][0], FORD_CAUSEWAY[i][1], FORD_CAUSEWAY[i + 1][0], FORD_CAUSEWAY[i + 1][1]);
    if (res.dist < minD) {
      minD = res.dist;
      bestT = (i + res.t) / (FORD_CAUSEWAY.length - 1);
    }
  }
  return { dist: minD, t: bestT, onCauseway: minD < 3.6 };
}

export function getWindSailBridgeInfo(x, z) {
  const res = distToSegment(x, z, WINDSAIL_START.x, WINDSAIL_START.z, WINDSAIL_END.x, WINDSAIL_END.z);
  return {
    dist: res.dist,
    t: res.t,
    onSpan: res.dist < 3.6 && res.t >= 0 && res.t <= 1,
    deckY: 22.8 + Math.sin(res.t * Math.PI) * 5.2 + res.t * 3.8,
  };
}

function plateauBlend(x, z, cx, cz, innerR, outerR, targetH, currentH) {
  const d = Math.hypot(x - cx, z - cz);
  const w = 1 - smoothstep(innerR, outerR, d);
  return currentH + (targetH - currentH) * w;
}

export function getTerrainHeight(x, z) {
  const r = Math.hypot(x, z);
  const n1 = fbm2D(x * 0.009 + 7.2, z * 0.009 + 3.1, 4, 17);
  const n2 = fbm2D(x * 0.025 + 19.0, z * 0.025 + 11.3, 3, 53);

  // Rolling Mediterranean valley heightfield rising toward north and outer rim.
  let h = 8.2 + (n1 - 0.45) * 14.5 + (n2 - 0.5) * 3.6;
  h += smoothstep(40, -180, z) * 18.5; // northern highlands
  h += smoothstep(140, 265, r) * 30.0; // natural valley bowl rim

  // Open southern coastal harbor bay.
  const southCoast = smoothstep(106, 178, z);
  h = h * (1 - southCoast) + (-2.4 + n2 * 1.4) * southCoast;

  // Sculpt river canyon carving through the valley, fading smoothly into a dry northern highland springhead.
  const river = getRiverInfo(x, z);
  const northSpringFade = 1 - smoothstep(-92, -124, z);
  const riverMask = (1 - smoothstep(river.hw * 0.42, river.hw + 22, river.dist)) * northSpringFade;
  const bedY = -1.6 + Math.max(0, (river.dist / river.hw) * 1.6);
  h = h * (1 - riverMask) + bedY * riverMask;

  // Raised sandbar bed under the Tidal Ford so stepping stones look natural and grounded.
  const ford = getFordCausewayInfo(x, z);
  if (ford.dist < 8.5) {
    const sandBlend = 1 - smoothstep(2.2, 8.5, ford.dist);
    h = h + (1.72 - h) * sandBlend * 0.92;
  }
  // Ensure west approach bank to the Tidal Ford stays dry (no dip at (-16.6, 69.7)).
  h = plateauBlend(x, z, -16, 71, 5, 13, 3.0, h);

  // Distinct Landmarks & Overlooks (sculpted cleanly to frame vistas).
  // Cliffside Wind Waystation overlook terrace — dramatic drop down to the river bend.
  h = plateauBlend(x, z, -48, 86, 16, 36, 24.5, h);
  // Extra dramatic east-facing cliff drop toward the river bend (smoothly faded away from ALL ford trail paths!).
  if (x > -34 && x < 2 && z > 66 && z < 104) {
    const dropT = smoothstep(-34, -8, x) * (1 - smoothstep(92, 108, z));
    const dFordAll = getFordTrailDistance(x, z);
    const trailSafe = smoothstep(3.5, 9.5, Math.min(ford.dist, dFordAll));
    h -= dropT * 5.2 * trailSafe;
  }

  // Aqueduct west & east bridgeheads blend smoothly to deck height (14.5m).
  h = plateauBlend(x, z, -24, 20, 10, 26, AQUEDUCT_DECK_Y - 0.1, h);
  h = plateauBlend(x, z, 100, 16, 12, 28, AQUEDUCT_DECK_Y - 0.15, h);
  h = plateauBlend(x, z, 98, 10, 9, 22, AQUEDUCT_DECK_Y - 0.25, h);
  h = plateauBlend(x, z, 108, 14, 10, 24, 13.8, h);

  // Smooth east/west straight bridge approach ramps along z=20 so Rover drives cleanly on/off deck.
  if (Math.abs(z - AQUEDUCT_Z) < 10.5) {
    const zw = 1 - smoothstep(4.5, 10.5, Math.abs(z - AQUEDUCT_Z));
    if (x >= -34 && x <= AQUEDUCT_X_MIN + 1) {
      const xw = smoothstep(-34, -18, x);
      h = h + (AQUEDUCT_DECK_Y - h) * zw * xw;
    } else if (x >= AQUEDUCT_X_MAX - 1 && x <= 112) {
      const xw = 1 - smoothstep(98, 112, x);
      h = h + (AQUEDUCT_DECK_Y - h) * zw * xw;
    }
  }

  // Sunwake Village terraced riverside hillside above the turquoise bend.
  h = plateauBlend(x, z, 98, 54, 18, 34, 9.8, h);

  // Windmill Plateau elevated prominently so 3 tall windmills crown the horizon.
  h = plateauBlend(x, z, 122, -34, 20, 42, 23.0, h);
  h = plateauBlend(x, z, 108, -20, 10, 22, 22.8, h);
  h = plateauBlend(x, z, 96, -50, 9, 20, 22.8, h);

  // Copper Observatory northern summit peak & continuous dry North Rim Switchback road.
  h = plateauBlend(x, z, 14, -126, 20, 46, 32.0, h);
  h = plateauBlend(x, z, 14, -112, 10, 22, 31.6, h);
  h = plateauBlend(x, z, 44, -92, 9, 22, 26.6, h);
  h = plateauBlend(x, z, 38, -96, 8, 18, 26.8, h);
  {
    const rimPts = [
      [122, -34, 23.0],
      [138, -66, 24.5],
      [136, -102, 26.0],
      [116, -134, 28.0],
      [84, -150, 29.8],
      [48, -146, 30.8],
      [26, -130, 31.5],
      [14, -112, 31.6],
    ];
    for (let i = 0; i < rimPts.length - 1; i++) {
      const [ax, az, ay] = rimPts[i];
      const [bx, bz, by] = rimPts[i + 1];
      const seg = distToSegment(x, z, ax, az, bx, bz);
      if (seg.dist < 14) {
        const roadY = ay * (1 - seg.t) + by * seg.t;
        const rw = 1 - smoothstep(4.5, 14, seg.dist);
        h = h + (roadY - h) * rw * 0.92;
      }
    }
  }

  // Harbor Lighthouse rocky coastal headland & continuous dry southern coastal causeway road.
  h = plateauBlend(x, z, -96, 146, 16, 36, 12.2, h);
  h = plateauBlend(x, z, -84, 138, 10, 24, 12.4, h);
  {
    const southSeg = distToSegment(x, z, -48, 86, -96, 146);
    if (southSeg.dist < 16) {
      const roadH = 24.5 * (1 - southSeg.t) + 12.2 * southSeg.t;
      const sw = 1 - smoothstep(4.5, 16, southSeg.dist);
      h = Math.max(h, WATER_LEVEL + 4.0 * sw) + (roadH - Math.max(h, WATER_LEVEL + 4.0 * sw)) * sw * 0.9;
    }
  }

  // Smooth grading along the drivable bridge road switchbacks so the Rover climbs cleanly.
  const dRoad = getRoadDistance(x, z);
  const onAqueductSpan = x >= AQUEDUCT_X_MIN - 2 && x <= AQUEDUCT_X_MAX + 2 && Math.abs(z - AQUEDUCT_Z) < 12;
  if (!onAqueductSpan && dRoad < 12) {
    // Interpolate smooth road heights via key anchor blend so cliff switchbacks remain gentle.
    if (x < -16 && z > 18 && z < 88) {
      const t = smoothstep(20, 86, z);
      const target = 14.3 + t * (24.5 - 14.3);
      const rw = 1 - smoothstep(4.2, 11.5, dRoad);
      h = h + (target - h) * rw * 0.85;
    }
    if (x > 96 && z > -36 && z < 56) {
      const t = smoothstep(54, -34, z);
      const target = 9.8 + t * (23.0 - 9.8);
      const rw = 1 - smoothstep(4.0, 10.5, dRoad);
      h = h + (target - h) * rw * 0.72;
    }
  }

  // Smooth continuous ramp along waystation_to_ford (-34,81) -> (-20,76) -> (-12,72) into the Tidal Ford,
  // keeping center and +/-1m laterally strictly dry (>=2.45m) with zero ford.dist=5 discontinuity!
  {
    const rampPts = [
      [-34, 81, 24.4],
      [-27, 78.5, 16.0],
      [-20, 76, 8.2],
      [-12, 72, 2.55],
    ];
    let minD = Infinity;
    let bestY = h;
    for (let i = 0; i < rampPts.length - 1; i++) {
      const [ax, az, ay] = rampPts[i];
      const [bx, bz, by] = rampPts[i + 1];
      const seg = distToSegment(x, z, ax, az, bx, bz);
      if (seg.dist < minD) {
        minD = seg.dist;
        bestY = ay * (1 - seg.t) + by * seg.t;
      }
    }
    if (minD < 8.5) {
      const fw = 1 - smoothstep(2.4, 7.8, minD);
      h = h + (bestY - h) * fw;
      if (minD < 3.4) {
        h = Math.max(h, Math.max(2.45, bestY - 0.1));
      }
    }
  }
  // Smooth dry junction pad at west Tidal Ford entry (-12, 72).
  h = plateauBlend(x, z, -12, 72, 4.5, 10.5, 2.55, h);

  return h;
}

export function getTerrainSlope(x, z) {
  const e = 1.6;
  const hx = getTerrainHeight(x + e, z) - getTerrainHeight(x - e, z);
  const hz = getTerrainHeight(x, z + e) - getTerrainHeight(x, z - e);
  return Math.hypot(hx, hz) / (2 * e);
}

export function getSurfaceHeight(x, z, unlockedPassages = {}) {
  let h = getTerrainHeight(x, z);

  // Sunspire Aqueduct straight deck along z = 20.
  if (x >= AQUEDUCT_X_MIN - 1.5 && x <= AQUEDUCT_X_MAX + 1.5 && Math.abs(z - AQUEDUCT_Z) <= AQUEDUCT_HALF_W) {
    h = Math.max(h, AQUEDUCT_DECK_Y);
  }

  // Tidal Ford stepping-stone causeway (dry walkable path above water level).
  const ford = getFordCausewayInfo(x, z);
  if (ford.onCauseway) {
    const bonus = unlockedPassages.fordPylons ? 0.14 : 0;
    h = Math.max(h, WATER_LEVEL + 0.36 + bonus);
  }

  // Unlockable Wind-Sail Sky-Bridge spanning the northern gorge.
  if (unlockedPassages.windSail) {
    const ws = getWindSailBridgeInfo(x, z);
    if (ws.onSpan) {
      h = Math.max(h, ws.deckY);
    }
  }

  return h;
}

/**
 * Validates safe candidate landing positions for Rover dismount (E) and Rover recall (V),
 * preventing drops off bridge parapets into the riverbed or spawns across rivers/cliffs.
 */
export function findSafeLandingSpot(originX, originY, originZ, yaw, unlockedPassages = {}, mode = 'dismount') {
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  // fwd = (sinY, cosY), right = (-cosY, sinY)
  const fx = sinY;
  const fz = cosY;
  const rx = -cosY;
  const rz = sinY;

  const isDismount = mode === 'dismount';
  const offsets = isDismount
    ? [
        // Left, right, rear, front, diagonals, then bridge centerline fallback.
        { dx: -rx * 2.55, dz: -rz * 2.55 },
        { dx: rx * 2.55, dz: rz * 2.55 },
        { dx: -fx * 3.1, dz: -fz * 3.1 },
        { dx: fx * 3.1, dz: fz * 3.1 },
        { dx: -rx * 2.2 - fx * 2.2, dz: -rz * 2.2 - fz * 2.2 },
        { dx: rx * 2.2 - fx * 2.2, dz: rz * 2.2 - fz * 2.2 },
        { dx: -rx * 1.6, dz: -rz * 1.6 },
      ]
    : [
        { dx: rx * 4.8 + fx * 2.0, dz: rz * 4.8 + fz * 2.0 },
        { dx: -rx * 4.8 + fx * 2.0, dz: -rz * 4.8 + fz * 2.0 },
        { dx: fx * 5.2, dz: fz * 5.2 },
        { dx: -fx * 5.0, dz: -fz * 5.0 },
        { dx: rx * 4.2, dz: rz * 4.2 },
        { dx: -rx * 4.2, dz: -rz * 4.2 },
        { dx: 0, dz: 0 },
      ];

  const maxDeltaY = isDismount ? 1.6 : 2.5;
  const minWaterClear = isDismount ? 0.25 : 0.35;

  for (const off of offsets) {
    let cx = originX + off.dx;
    let cz = originZ + off.dz;
    // Clamp gently within Aqueduct deck if origin is on the bridge.
    const originOnAqueduct =
      originX >= AQUEDUCT_X_MIN - 1.5 && originX <= AQUEDUCT_X_MAX + 1.5 && Math.abs(originZ - AQUEDUCT_Z) <= AQUEDUCT_HALF_W + 0.4;
    if (originOnAqueduct) {
      cz = Math.max(AQUEDUCT_Z - AQUEDUCT_HALF_W + 1.15, Math.min(AQUEDUCT_Z + AQUEDUCT_HALF_W - 1.15, cz));
    }
    if (Math.hypot(cx, cz) > WORLD_RADIUS - 14) continue;

    const cy = getSurfaceHeight(cx, cz, unlockedPassages);
    if (cy < WATER_LEVEL + minWaterClear) continue;
    if (Math.abs(cy - originY) > maxDeltaY) continue;
    if (!isDismount && !originOnAqueduct && getTerrainSlope(cx, cz) > 0.6) continue;

    // Sample intermediate line points so we never teleport across deep water or over a dropoff.
    let clearPath = true;
    const steps = isDismount ? 2 : 4;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const mx = originX + (cx - originX) * t;
      const mz = originZ + (cz - originZ) * t;
      const my = getSurfaceHeight(mx, mz, unlockedPassages);
      if (my < WATER_LEVEL + 0.1 || Math.abs(my - originY) > maxDeltaY + 0.8) {
        clearPath = false;
        break;
      }
    }
    if (!clearPath) continue;

    return { x: cx, y: cy, z: cz, safe: true };
  }

  // Ultimate safe fallback: exact origin clamped onto deck centerline if on bridge.
  const fx2 = originX;
  const onAq = originX >= AQUEDUCT_X_MIN - 1.5 && originX <= AQUEDUCT_X_MAX + 1.5 && Math.abs(originZ - AQUEDUCT_Z) <= AQUEDUCT_HALF_W + 0.4;
  const fz2 = onAq ? AQUEDUCT_Z : originZ;
  return { x: fx2, y: getSurfaceHeight(fx2, fz2, unlockedPassages), z: fz2, safe: true };
}

function createDetailTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f2f2ee';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = (i * 73) % 256;
    const y = (i * 197 + ((i >> 4) * 31)) % 256;
    const s = 1 + (i % 3);
    const v = 224 + (i % 28);
    ctx.fillStyle = `rgb(${v},${v},${v - 4})`;
    ctx.fillRect(x, y, s, s);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 36);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWaterTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1f9fac';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    const y = (i * 17) % 256;
    const x = (i * 53) % 256;
    const w = 26 + (i % 44);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(180,250,248,0.28)' : 'rgba(105,222,226,0.22)';
    ctx.fillRect(x, y, w, 2 + (i % 2));
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildDistantMountainRing(scene) {
  const group = new THREE.Group();
  const layers = [
    { rInner: 268, rOuter: 345, amp: 68, base: 20, color: 0x5c8ab5, seed: 101 },
    { rInner: 332, rOuter: 425, amp: 98, base: 28, color: 0x76a2ca, seed: 207 },
    { rInner: 408, rOuter: 520, amp: 138, base: 36, color: 0x94b9db, seed: 313 },
  ];

  for (const layer of layers) {
    const segs = 128;
    const positions = [];
    const indices = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const n = fbm2D(ca * 2.8 + 10, sa * 2.8 + 10, 4, layer.seed);
      const ridge = Math.pow(n, 1.35);
      // Keep southern harbor horizon slightly lower so ocean gleams brightly.
      const southOpen = 1 - smoothstep(0.35, 0.95, sa) * 0.58;
      const peakY = layer.base + ridge * layer.amp * southOpen;

      positions.push(ca * layer.rInner, -8, sa * layer.rInner);
      positions.push(ca * layer.rOuter, peakY, sa * layer.rOuter);
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2;
      // Inward- and upward-facing triangle winding so distant mountain rings render from inside the valley!
      indices.push(a, a + 2, a + 1);
      indices.push(a + 1, a + 2, a + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      color: layer.color,
      roughness: 0.92,
      metalness: 0.0,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = false;
    group.add(mesh);
  }

  scene.add(group);
  return group;
}

export function createTerrain(scene) {
  const size = WORLD_RADIUS * 2.15;
  const segs = 176;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cDeepSand = new THREE.Color(0xcaa978);
  const cBeachSand = new THREE.Color(0xe9d3a3);
  const cLushGrass = new THREE.Color(0x6da64c);
  const cSunMeadow = new THREE.Color(0x94bf61);
  const cDryGrass = new THREE.Color(0xcab46c);
  const cLimestone = new THREE.Color(0xe3d2b1);
  const cTerracotta = new THREE.Color(0xcf7c4f);
  const cHighRock = new THREE.Color(0xd2c4aa);
  const cRoad = new THREE.Color(0xefe0be);
  const cRoadEdge = new THREE.Color(0xd6bc8c);
  const cFordTrail = new THREE.Color(0xe5c194);
  const cTmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    const slope = getTerrainSlope(x, z);
    const n = fbm2D(x * 0.035, z * 0.035, 3, 211);
    const strata = Math.sin(y * 0.65 + n * 2.2) * 0.5 + 0.5;

    if (y < WATER_LEVEL - 0.5) {
      cTmp.copy(cDeepSand);
    } else if (y < WATER_LEVEL + 1.4) {
      cTmp.copy(cDeepSand).lerp(cBeachSand, smoothstep(WATER_LEVEL - 0.5, WATER_LEVEL + 1.4, y));
    } else {
      cTmp.copy(cLushGrass).lerp(cSunMeadow, smoothstep(0.28, 0.72, n));
      if (y > 20) cTmp.lerp(cDryGrass, smoothstep(20, 31, y) * 0.52);
      if (y > 30) cTmp.lerp(cHighRock, smoothstep(30, 44, y) * 0.58);
    }

    // Crisp sunlit limestone & terracotta cliff strata on steep slopes.
    const cliffBlend = smoothstep(0.42, 0.96, slope);
    if (cliffBlend > 0.01) {
      const rockColor = strata > 0.58 ? cTerracotta : cLimestone;
      cTmp.lerp(rockColor, cliffBlend * 0.92);
    }

    // Main drivable road painting.
    const dRoad = getRoadDistance(x, z);
    const onAqueductSpan = x >= AQUEDUCT_X_MIN && x <= AQUEDUCT_X_MAX && Math.abs(z - AQUEDUCT_Z) < 10;
    if (!onAqueductSpan && dRoad < 6.8) {
      cTmp.lerp(cRoadEdge, (1 - smoothstep(3.8, 6.8, dRoad)) * 0.65);
      cTmp.lerp(cRoad, (1 - smoothstep(2.2, 4.4, dRoad)) * 0.92);
    }

    // Foot trail painting along Tidal Ford.
    const dFord = getFordTrailDistance(x, z);
    if (dFord < 4.2 && y > WATER_LEVEL - 0.4) {
      cTmp.lerp(cFordTrail, (1 - smoothstep(1.4, 4.2, dFord)) * 0.85);
    }

    // Sunlit stone terrace plaza under Waystation & Windmills & Observatory.
    const dWay = Math.hypot(x - (-48), z - 86);
    if (dWay < 14) cTmp.lerp(cRoad, (1 - smoothstep(9, 14, dWay)) * 0.62);

    const dMill = Math.hypot(x - 108, z - (-20));
    if (dMill < 9) cTmp.lerp(cLimestone, (1 - smoothstep(5, 9, dMill)) * 0.72);

    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const detailTex = createDetailTexture();
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: detailTex,
    roughness: 0.88,
    metalness: 0.02,
  });

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  scene.add(terrainMesh);

  // Shimmering turquoise river & southern harbor bay.
  const waterTex = createWaterTexture();
  const waterGeo = new THREE.PlaneGeometry(WORLD_RADIUS * 3.8, WORLD_RADIUS * 3.8, 1, 1);
  waterGeo.rotateX(-Math.PI / 2);
  // Bright, clean cyan-blue river water without harsh white specular glare!
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x1fb2c4,
    emissive: 0x108296,
    emissiveIntensity: 0.5,
    map: waterTex,
    roughness: 0.37,
    metalness: 0.12,
    transparent: true,
    opacity: 0.9,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  const mountains = buildDistantMountainRing(scene);

  return {
    mesh: terrainMesh,
    waterMesh,
    waterTex,
    mountains,
    getHeight: getTerrainHeight,
    getSurfaceHeight,
    update(time, duskFactor = 0) {
      waterTex.offset.x = time * 0.018;
      waterTex.offset.y = time * 0.01;
      // Reflect warm sunset tint in water at dusk while keeping turquoise identity.
      const dayWater = new THREE.Color(0x24b4c2);
      const duskWater = new THREE.Color(0x2c6d8e);
      waterMat.color.copy(dayWater).lerp(duskWater, duskFactor * 0.72);
      waterMat.emissiveIntensity = 0.5 - duskFactor * 0.12;
      waterMesh.position.y = WATER_LEVEL + Math.sin(time * 0.9) * 0.05;
    },
  };
}
