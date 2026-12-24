import * as THREE from 'three';
import { COLORS, LANDMARKS, ROAD_SEGMENTS, WATER_LEVEL, WORLD_HALF, WORLD_SIZE } from './config.js';
import { fbm2D, smoothstep } from './rng.js';

export const AQUEDUCT_Z = 20;
export const AQUEDUCT_X0 = -48;
export const AQUEDUCT_X1 = 128;
export const AQUEDUCT_HALF_W = 7.2;
export const AQUEDUCT_DECK_Y = 44;

const LANDMARK_ELEV = {
  outpost: 54,
  aqueduct: 44,
  windmill: 88,
  lighthouse: 38,
  observatory: 175,
  monolith: 18,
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
  const mouth = smoothstep(320, 720, z) * 42;
  const head = (1 - smoothstep(-620, -450, z)) * 12;
  return 24 + mouth + head;
}

export function coastFactor(x, z) {
  const bayCurve = 635 + 140 * Math.sin(x * 0.0028) - 0.12 * Math.abs(x - 80);
  const lighthouseProm = Math.exp(-((x - 680) ** 2 + (z - 500) ** 2) / (155 * 155));
  const monolithProm = Math.exp(-((x + 640) ** 2 + (z - 700) ** 2) / (165 * 165));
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

  const northSlope = smoothstep(380, -1080, z) * 108;
  const westRim = smoothstep(-120, -1050, x) * 44;
  const eastMesa = smoothstep(220, 1050, x) * 32 * (1 - smoothstep(420, 880, z));

  let h = 8 + macro * 38 + (1 - ridge) * 24 + (detail - 0.5) * 5 + northSlope + westRim + eastMesa;

  // Open sunny central valley basin around Aqueduct & Crossroads so bridge approaches flow cleanly
  const valleyBasin = Math.exp(-((x - 75) ** 2 + (z - 10) ** 2) / (240 * 240));
  h = h * (1 - valleyBasin * 0.72) + 43 * (valleyBasin * 0.72);

  // Sculpt prominent peaks & plateaus around the 6 landmarks
  for (const lm of LANDMARKS) {
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (lm.id === 'aqueduct') {
      // Smooth approaches on both riverbanks, leave river channel carved underneath
      const approachL = Math.exp(-((x - (AQUEDUCT_X0 - 28)) ** 2 + (z - AQUEDUCT_Z) ** 2) / (72 * 72));
      const approachR = Math.exp(-((x - (AQUEDUCT_X1 + 28)) ** 2 + (z - AQUEDUCT_Z) ** 2) / (72 * 72));
      const blend = Math.min(1, approachL + approachR);
      h = h * (1 - blend) + AQUEDUCT_DECK_Y * blend;
    } else {
      const target = LANDMARK_ELEV[lm.id];
      const pad = Math.exp(-(d * d) / ((lm.radius * 1.65) ** 2));
      const flat = 1 - smoothstep(lm.radius * 0.55, lm.radius * 1.55, d);
      const weight = Math.max(pad * 0.85, flat);
      h = h * (1 - weight) + target * weight;
    }
  }

  // Carve canyon river
  if (z > -640) {
    const headFade = smoothstep(-640, -490, z);
    const rd = riverDistance(x, z);
    const carve = (1 - smoothstep(-6, 30, rd)) * headFade;
    h = h * (1 - carve) + (-7.5) * carve;
  }

  // Carve southern sea bay
  const cf = coastFactor(x, z);
  h = h * (1 - cf) + (-10) * cf;

  // Slightly level roads outside the river span
  const onBridgeSpan = x > AQUEDUCT_X0 - 8 && x < AQUEDUCT_X1 + 8 && Math.abs(z - AQUEDUCT_Z) < 14;
  if (!onBridgeSpan) {
    const rDist = roadDistance(x, z);
    if (rDist < 12) {
      const smoothSample =
        (fbm2D(x * 0.0014 + 3.1, z * 0.0014 - 1.7, 3, 101) * 38 + 12 + northSlope * 0.96);
      const roadFlatten = (1 - smoothstep(4, 12, rDist)) * 0.25;
      h = h * (1 - roadFlatten) + Math.max(3.5, h * 0.82 + smoothSample * 0.18) * roadFlatten;
    }
  }

  // Keep valley center gently traversable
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

export function buildTerrain(scene) {
  const segments = 220;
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
  const cRiverBed = new THREE.Color(0x5d574c);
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

    if (y < WATER_LEVEL + 2.8) {
      tmp.copy(rivDist < 12 ? cRiverBed : cSand);
    } else if (slope > 0.58) {
      tmp.copy(y > 95 ? cLime : cTerra);
    } else if (y > 105) {
      tmp.copy(cLime).lerp(cScrub, 0.28);
    } else if (y > 60) {
      tmp.copy(cScrub).lerp(cTerra, 0.32);
    } else {
      const grassMix = fbm2D(x * 0.012, z * 0.012, 2, 777);
      tmp.copy(cGrass).lerp(cScrub, grassMix);
    }

    const onBridge = x > AQUEDUCT_X0 + 4 && x < AQUEDUCT_X1 - 4 && Math.abs(z - AQUEDUCT_Z) < 12;
    if (rDist < 7.5 && !onBridge && y > WATER_LEVEL + 1.2) {
      const roadBlend = 1 - smoothstep(3.2, 7.5, rDist);
      tmp.lerp(cRoad, roadBlend * 0.9);
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // Water plane covering sea bay and carved canyon river
  const waterGeo = new THREE.PlaneGeometry(WORLD_SIZE + 800, WORLD_SIZE + 800, 48, 48);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: COLORS.waterRiver,
    roughness: 0.16,
    metalness: 0.35,
    transparent: true,
    opacity: 0.86,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  return { terrainMesh, waterMesh };
}
