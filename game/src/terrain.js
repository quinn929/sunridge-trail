import * as THREE from 'three';
import { COLORS, LANDMARKS, ROAD_SEGMENTS, WATER_LEVEL, WORLD_HALF, WORLD_SIZE } from './config.js';
import { createRng, fbm2D, smoothstep } from './rng.js';

export const AQUEDUCT_Z = 20;
export const AQUEDUCT_X0 = -48;
export const AQUEDUCT_X1 = 128;
export const AQUEDUCT_HALF_W = 7.2;
export const AQUEDUCT_DECK_Y = 44;

const LANDMARK_ELEV = {
  outpost: 58,
  aqueduct: 44,
  windmill: 92,
  lighthouse: 42,
  observatory: 184,
  monolith: 20,
};

function flattenRoadSegments() {
  const segs = [];
  for (const [, , pts] of ROAD_SEGMENTS) {
    for (let i = 0; i < pts.length - 1; i++) {
      segs.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]]);
    }
  }
  return segs;
}

export const ROAD_EDGE_LIST = flattenRoadSegments();

function distToSegment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 0 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq)) : 0;
  const dx = px - (ax + t * vx);
  const dz = pz - (az + t * vz);
  return Math.hypot(dx, dz);
}

export function riverCenterX(z) {
  return 40 + 95 * Math.sin((z - 20) * 0.0038);
}

export function riverHalfWidth(z) {
  const mouth = smoothstep(260, 700, z) * 48;
  const head = (1 - smoothstep(-620, -450, z)) * 12;
  return 28 + mouth + head;
}

export function coastFactor(x, z) {
  const bayCurve = 580 + 135 * Math.sin(x * 0.0028) - 0.1 * Math.abs(x - 80);
  const lighthouseProm = Math.exp(-((x - 680) ** 2 + (z - 500) ** 2) / (165 * 165));
  const monolithProm = Math.exp(-((x + 640) ** 2 + (z - 700) ** 2) / (170 * 170));
  const sea = smoothstep(bayCurve - 75, bayCurve + 95, z);
  return Math.max(0, sea * (1 - 0.92 * Math.max(lighthouseProm, monolithProm)));
}

export function roadDistance(x, z) {
  let minD = 9999;
  for (let i = 0; i < ROAD_EDGE_LIST.length; i++) {
    const [ax, az, bx, bz] = ROAD_EDGE_LIST[i];
    const d = distToSegment(x, z, ax, az, bx, bz);
    if (d < minD) minD = d;
  }
  return minD;
}

export function riverDistance(x, z) {
  if (z < -630) return 999;
  const cx = riverCenterX(z);
  const hw = riverHalfWidth(z);
  return Math.abs(x - cx) - hw;
}

export function terrainHeight(x, z) {
  const macro = fbm2D(x * 0.0014 + 3.1, z * 0.0014 - 1.7, 4, 101);
  const ridge = Math.abs(fbm2D(x * 0.0022 - 4.2, z * 0.0022 + 2.5, 3, 202) - 0.5) * 2;
  const detail = fbm2D(x * 0.0085, z * 0.0085, 2, 303);

  const northSlope = smoothstep(380, -1080, z) * 116;
  const westRim = smoothstep(-150, -1050, x) * 46;
  const eastMesa = smoothstep(260, 1080, x) * 34 * (1 - smoothstep(420, 880, z));

  let h = 10 + macro * 36 + (1 - ridge) * 22 + (detail - 0.5) * 5 + northSlope + westRim + eastMesa;

  // Open central valley & canyon overlook so river gorge + bridge + windmills stay dramatic
  const valleyBasin = Math.exp(-((x - 75) ** 2 + (z - 15) ** 2) / (270 * 270));
  h = h * (1 - valleyBasin * 0.72) + 43 * (valleyBasin * 0.72);

  // Gentle south-west overlook terrace from Outpost toward Aqueduct
  const overlookBlend = Math.exp(-((x + 150) ** 2 + (z - 135) ** 2) / (115 * 115));
  h = h * (1 - overlookBlend * 0.55) + 54 * (overlookBlend * 0.55);

  // Sculpt prominent peaks & plateaus around the 6 landmarks
  for (const lm of LANDMARKS) {
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (lm.id === 'aqueduct') {
      const approachL = Math.exp(-((x - (AQUEDUCT_X0 - 30)) ** 2 + (z - AQUEDUCT_Z) ** 2) / (76 * 76));
      const approachR = Math.exp(-((x - (AQUEDUCT_X1 + 30)) ** 2 + (z - AQUEDUCT_Z) ** 2) / (76 * 76));
      const blend = Math.min(1, approachL + approachR);
      h = h * (1 - blend) + AQUEDUCT_DECK_Y * blend;
    } else if (lm.id === 'observatory') {
      const target = LANDMARK_ELEV[lm.id];
      const pad = Math.exp(-(d * d) / ((lm.radius * 3.4) ** 2));
      const flat = 1 - smoothstep(lm.radius * 0.65, lm.radius * 2.8, d);
      const weight = Math.max(pad * 0.88, flat);
      h = h * (1 - weight) + target * weight;
    } else {
      const target = LANDMARK_ELEV[lm.id];
      const pad = Math.exp(-(d * d) / ((lm.radius * 1.7) ** 2));
      const flat = 1 - smoothstep(lm.radius * 0.6, lm.radius * 1.6, d);
      const weight = Math.max(pad * 0.85, flat);
      h = h * (1 - weight) + target * weight;
    }
  }

  // Carve canyon river gorge cleanly (with shallow Tidal Sandbar Ford at z=360)
  if (z > -640) {
    const headFade = smoothstep(-640, -490, z);
    const rd = riverDistance(x, z);
    const carve = (1 - smoothstep(-6, 36, rd)) * headFade;
    const fordRaise = Math.exp(-((z - 360) ** 2) / (26 * 26)) * 8.1;
    h = h * (1 - carve) + (-8.5 + fordRaise) * carve;
  }

  // Open sightline notch on west canyon lip so turquoise river shines from Trailhead Overlook
  const sightNotch = Math.exp(-((x + 68) ** 2 + (z - 52) ** 2) / (68 * 68));
  h = h * (1 - sightNotch * 0.45) + 34 * (sightNotch * 0.45);

  // Carve southern sea bay
  const cf = coastFactor(x, z);
  h = h * (1 - cf) + (-10) * cf;

  // Slightly level roads outside the river bridge span
  const onBridgeSpan = x > AQUEDUCT_X0 - 8 && x < AQUEDUCT_X1 + 8 && Math.abs(z - AQUEDUCT_Z) < 14;
  if (!onBridgeSpan) {
    const rDist = roadDistance(x, z);
    if (rDist < 12) {
      const smoothSample =
        fbm2D(x * 0.0014 + 3.1, z * 0.0014 - 1.7, 3, 101) * 36 + 14 + northSlope * 0.94;
      const roadFlatten = (1 - smoothstep(4, 12, rDist)) * 0.25;
      h = h * (1 - roadFlatten) + Math.max(3.8, h * 0.82 + smoothSample * 0.18) * roadFlatten;
    }
  }

  const outerWall = smoothstep(WORLD_HALF - 180, WORLD_HALF + 20, Math.max(Math.abs(x), Math.abs(z)));
  h += outerWall * 55 * (1 - cf);

  return h;
}

export function bridgeDeckHeight(x, z) {
  if (x >= AQUEDUCT_X0 && x <= AQUEDUCT_X1 && Math.abs(z - AQUEDUCT_Z) <= AQUEDUCT_HALF_W) {
    return AQUEDUCT_DECK_Y;
  }
  return -999;
}

export function getSurfaceHeight(x, z) {
  const deck = bridgeDeckHeight(x, z);
  const ground = terrainHeight(x, z);
  return deck > ground ? deck : ground;
}

export function terrainNormal(x, z) {
  const eps = 2.0;
  const hL = getSurfaceHeight(x - eps, z);
  const hR = getSurfaceHeight(x + eps, z);
  const hD = getSurfaceHeight(x, z - eps);
  const hU = getSurfaceHeight(x, z + eps);
  return new THREE.Vector3(hL - hR, 2 * eps, hD - hU).normalize();
}

function createTerrainDetailTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createRng(9091);

  ctx.fillStyle = '#efefef';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1 + rng() * 3.5;
    const v = 212 + Math.floor(rng() * 42);
    ctx.fillStyle = `rgb(${v},${v},${Math.min(255, v - 4)})`;
    ctx.fillRect(x, y, r, r * 0.7);
  }
  ctx.strokeStyle = 'rgba(180, 165, 145, 0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 48; i++) {
    const y = rng() * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + (rng() - 0.5) * 14);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(64, 64);
  return tex;
}

function createWaterTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createRng(4049);

  ctx.fillStyle = '#2b93a6';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 180; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 18 + rng() * 38;
    ctx.strokeStyle = rng() > 0.45 ? 'rgba(148, 234, 240, 0.24)' : 'rgba(20, 74, 96, 0.24)';
    ctx.lineWidth = 1.5 + rng() * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.5, y + (rng() - 0.5) * 6, x + len, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(54, 54);
  return tex;
}

export function buildTerrain(scene) {
  const segments = 240;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cSand = new THREE.Color(COLORS.sand);
  const cRoad = new THREE.Color(COLORS.road);
  const cGrass = new THREE.Color(COLORS.grass);
  const cScrub = new THREE.Color(COLORS.scrub);
  const cTerra = new THREE.Color(COLORS.terracotta);
  const cLime = new THREE.Color(COLORS.limestone);
  const cRiverBed = new THREE.Color(0x526466);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = terrainHeight(x, z);
    pos.setY(i, y);

    const hR = terrainHeight(x + 6, z);
    const hF = terrainHeight(x, z + 6);
    const slope = Math.hypot(hR - y, hF - y) / 6;

    const rDist = roadDistance(x, z);
    const rivDist = riverDistance(x, z);

    const grassMix = fbm2D(x * 0.012, z * 0.012, 2, 777);
    tmp.copy(cGrass).lerp(cScrub, grassMix);

    const elevHigh = smoothstep(72, 158, y);
    tmp.lerp(cLime, elevHigh * 0.72);

    const cliffBlend = smoothstep(0.36, 0.74, slope);
    const cliffColor = new THREE.Color().copy(cTerra).lerp(cLime, smoothstep(95, 148, y));
    tmp.lerp(cliffColor, cliffBlend * 0.88);

    if (y < WATER_LEVEL + 3.4) {
      const shoreT = 1 - smoothstep(WATER_LEVEL + 0.4, WATER_LEVEL + 3.4, y);
      const shoreCol = rivDist < 12 ? cRiverBed : cSand;
      tmp.lerp(shoreCol, shoreT);
    }

    const onBridge = x > AQUEDUCT_X0 + 4 && x < AQUEDUCT_X1 - 4 && Math.abs(z - AQUEDUCT_Z) < 12;
    if (rDist < 7.5 && !onBridge && y > WATER_LEVEL + 1.2) {
      const roadBlend = 1 - smoothstep(3.0, 7.5, rDist);
      tmp.lerp(cRoad, roadBlend * 0.92);
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const detailTex = createTerrainDetailTexture();
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: detailTex,
    roughness: 0.88,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // Shimmering turquoise water plane
  const waterTex = createWaterTexture();
  const waterGeo = new THREE.PlaneGeometry(WORLD_SIZE + 800, WORLD_SIZE + 800, 48, 48);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    map: waterTex,
    color: 0x62d2de,
    roughness: 0.14,
    metalness: 0.42,
    transparent: true,
    opacity: 0.88,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  return {
    terrainMesh,
    waterMesh,
    update(dt) {
      waterTex.offset.y += dt * 0.08;
      waterTex.offset.x += dt * 0.025;
    },
  };
}
