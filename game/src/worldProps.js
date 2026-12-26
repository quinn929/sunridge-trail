import * as THREE from 'three';
import { LANDMARKS, AQUEDUCT_Z, AQUEDUCT_X_MIN, AQUEDUCT_X_MAX, WATER_LEVEL } from './config.js';
import { createRng } from './rng.js';
import {
  getTerrainHeight,
  getTerrainSlope,
  getRoadDistance,
  getFordTrailDistance,
  getRiverInfo,
  getRiverCenterX,
} from './terrain.js';

function isNearLandmark(x, z, pad = 16) {
  for (const lm of LANDMARKS) {
    if (Math.hypot(x - lm.x, z - lm.z) < pad) return true;
  }
  return false;
}

function inCoverSightline(x, z) {
  // Keep a clean sightline corridor from Cliffside Wind Waystation (-48,86) toward river bend & aqueduct (40,20).
  const dx = x - (-48);
  const dz = z - 86;
  if (dx > -6 && dx < 98 && dz < 8 && dz > -76) {
    const t = Math.max(0, Math.min(1, (dx * 88 + dz * -66) / (88 * 88 + 66 * 66)));
    const cx = -48 + 88 * t;
    const cz = 86 - 66 * t;
    if (Math.hypot(x - cx, z - cz) < 22) return true;
  }
  return false;
}

function buildFences(scene) {
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a613f, roughness: 0.86 });
  const group = new THREE.Group();

  // Split-rail wooden fence edging the Waystation north descent switchback & cliff footpath (clear of D1/D0 camera & Rover!).
  const runs = [
    [[-37, 79], [-32, 66], [-28, 52], [-24, 38]],
    [[-33, 82], [-29, 80], [-19, 78]],
  ];

  for (const run of runs) {
    for (let i = 0; i < run.length - 1; i++) {
      const [ax, az] = run[i];
      const [bx, bz] = run[i + 1];
      const segs = 3;
      for (let s = 0; s < segs; s++) {
        const t0 = s / segs;
        const t1 = (s + 1) / segs;
        const x0 = ax + (bx - ax) * t0;
        const z0 = az + (bz - az) * t0;
        const x1 = ax + (bx - ax) * t1;
        const z1 = az + (bz - az) * t1;
        const y0 = getTerrainHeight(x0, z0);
        const y1 = getTerrainHeight(x1, z1);

        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.35, 6), woodMat);
        post.position.set(x0, y0 + 0.52, z0);
        post.castShadow = true;
        group.add(post);

        const len = Math.hypot(x1 - x0, z1 - z0);
        const yaw = Math.atan2(x1 - x0, z1 - z0);
        for (const rh of [0.55, 0.98]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, len + 0.15), woodMat);
          rail.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5 + rh, (z0 + z1) * 0.5);
          rail.rotation.y = yaw;
          group.add(rail);
        }
      }
    }
  }
  scene.add(group);
  return group;
}

function buildSailboats(scene) {
  const boats = [];
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x8f5634, roughness: 0.72 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xf4ead6, roughness: 0.8 });
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xfff6e5, roughness: 0.72, side: THREE.DoubleSide });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe36b3e, roughness: 0.72, side: THREE.DoubleSide });

  const defs = [
    { x: getRiverCenterX(118) + 4, z: 118, yaw: 0.5 },
    { x: getRiverCenterX(148) - 18, z: 148, yaw: -0.4 },
    { x: getRiverCenterX(162) + 22, z: 162, yaw: 1.1 },
    { x: getRiverCenterX(4) - 2, z: 4, yaw: 0.15 },
  ];

  defs.forEach((d, idx) => {
    const b = new THREE.Group();
    b.position.set(d.x, WATER_LEVEL + 0.08, d.z);
    b.rotation.y = d.yaw;

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 6.2), hullMat);
    hull.position.y = 0.25;
    hull.castShadow = true;
    b.add(hull);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.7, 2.2), deckMat);
    cabin.position.set(0, 0.9, -0.8);
    b.add(cabin);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.6, 6), hullMat);
    mast.position.set(0, 4.1, 0.2);
    b.add(mast);
    const sail = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5.8, 3), idx % 2 === 0 ? sailMat : stripeMat);
    sail.position.set(0, 4.3, -1.0);
    sail.rotation.y = Math.PI * 0.5;
    sail.scale.set(0.12, 1, 1);
    b.add(sail);

    scene.add(b);
    boats.push({ group: b, baseY: WATER_LEVEL + 0.08, phase: idx * 1.4 });
  });

  return boats;
}

function buildBirds(scene, rng) {
  const birds = [];
  const mat = new THREE.MeshBasicMaterial({ color: 0xfff9ee, side: THREE.DoubleSide });
  for (let i = 0; i < 16; i++) {
    const pivot = new THREE.Group();
    const lw = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.48), mat);
    lw.position.x = -0.65;
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.48), mat);
    rw.position.x = 0.65;
    pivot.add(lw, rw);
    scene.add(pivot);
    birds.push({
      pivot,
      lw,
      rw,
      cx: 15 + (rng() - 0.5) * 140,
      cz: 20 + (rng() - 0.5) * 150,
      r: 22 + rng() * 36,
      h: 40 + rng() * 28,
      speed: 0.28 + rng() * 0.24,
      phase: rng() * Math.PI * 2,
    });
  }
  return birds;
}

export function createWorldProps(scene, seed = 1) {
  const rng = createRng(seed * 9137 + 42);
  const dummy = new THREE.Object3D();

  // 1. Sunlit Mediterranean Umbrella Pines & Slender Cypresses (NO black/dark foliage!).
  const pinePositions = [];
  const cypressPositions = [];
  const rockPositions = [];
  const grassPositions = [];
  const flowerPositions = [];

  for (let attempt = 0; attempt < 950; attempt++) {
    const x = (rng() - 0.5) * 480;
    const z = (rng() - 0.5) * 460;
    if (Math.hypot(x, z) > 250) continue;
    const y = getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 1.8) continue;
    if (getRiverInfo(x, z).dist < getRiverInfo(x, z).hw + 5.5) continue;
    if (getRoadDistance(x, z) < 7.2) continue;
    if (getFordTrailDistance(x, z) < 5.2) continue;
    if (x >= AQUEDUCT_X_MIN - 6 && x <= AQUEDUCT_X_MAX + 6 && Math.abs(z - AQUEDUCT_Z) < 12) continue;
    if (isNearLandmark(x, z, 18)) continue;
    if (inCoverSightline(x, z)) continue;

    const slope = getTerrainSlope(x, z);
    if (slope > 0.72) {
      if (rockPositions.length < 140) rockPositions.push({ x, y, z, s: 1.0 + rng() * 2.4 });
      continue;
    }

    const r = rng();
    if (r < 0.45 && pinePositions.length < 175) {
      pinePositions.push({ x, y, z, s: 0.9 + rng() * 0.78 });
    } else if (r < 0.8 && cypressPositions.length < 130) {
      cypressPositions.push({ x, y, z, s: 0.95 + rng() * 0.75 });
    } else if (rockPositions.length < 140) {
      rockPositions.push({ x, y, z, s: 0.75 + rng() * 1.65 });
    }
  }

  // Lush foreground tufts & wildflowers specifically clustered around Waystation, trails, and village!
  for (let i = 0; i < 650; i++) {
    const cluster = i < 240 ? { cx: -48, cz: 86, rad: 34 } : i < 420 ? { cx: 92, cz: 56, rad: 36 } : { cx: 20, cz: 45, rad: 165 };
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * cluster.rad;
    const x = cluster.cx + Math.cos(a) * d;
    const z = cluster.cz + Math.sin(a) * d;
    const y = getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 1.1) continue;
    if (getRiverInfo(x, z).inRiver) continue;
    if (getRoadDistance(x, z) < 3.6) continue;
    // Don't stick grass through the stone Waystation overlook pad.
    if (Math.hypot(x - (-48), z - 86) < 11.2) continue;
    if (getTerrainSlope(x, z) > 0.78) continue;

    if (i % 3 === 0 && flowerPositions.length < 280) {
      flowerPositions.push({ x, y, z, s: 0.85 + rng() * 0.55 });
    } else if (grassPositions.length < 440) {
      grassPositions.push({ x, y, z, s: 0.8 + rng() * 0.7 });
    }
  }

  // Instanced Umbrella Pines — rich sunlit olive/emerald greens!
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8f5e39, roughness: 0.88 });
  const pineCanopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.52, 6.2, 7);
  const pineCapGeo = new THREE.SphereGeometry(3.7, 9, 7);
  pineCapGeo.scale(1.22, 0.48, 1.22);

  const pineTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pinePositions.length);
  const pineCaps = new THREE.InstancedMesh(pineCapGeo, pineCanopyMat, pinePositions.length);
  pineTrunks.castShadow = true;
  pineCaps.castShadow = true;
  pineCaps.receiveShadow = true;

  const col = new THREE.Color();
  pinePositions.forEach((p, i) => {
    dummy.position.set(p.x, p.y + 2.8 * p.s - 0.3, p.z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(p.s, p.s, p.s);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, p.y + 6.0 * p.s - 0.3, p.z);
    dummy.scale.set(p.s, p.s, p.s);
    dummy.updateMatrix();
    pineCaps.setMatrixAt(i, dummy.matrix);

    col.setHSL(0.28 + (rng() - 0.5) * 0.05, 0.42, 0.39 + rng() * 0.11);
    pineCaps.setColorAt(i, col);
  });
  scene.add(pineTrunks, pineCaps);

  // Instanced Cypresses — crisp vertical Mediterranean silhouettes in sunlit forest green!
  const cypressGeo = new THREE.ConeGeometry(1.45, 9.6, 8);
  const cypressMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  const cypressMesh = new THREE.InstancedMesh(cypressGeo, cypressMat, cypressPositions.length);
  cypressMesh.castShadow = true;
  cypressMesh.receiveShadow = true;
  cypressPositions.forEach((p, i) => {
    dummy.position.set(p.x, p.y + 4.4 * p.s - 0.35, p.z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(p.s, p.s, p.s);
    dummy.updateMatrix();
    cypressMesh.setMatrixAt(i, dummy.matrix);

    col.setHSL(0.32 + (rng() - 0.5) * 0.04, 0.38, 0.35 + rng() * 0.09);
    cypressMesh.setColorAt(i, col);
  });
  scene.add(cypressMesh);

  // Instanced Limestone Boulders
  const rockGeo = new THREE.DodecahedronGeometry(1.45, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xdecbb0, roughness: 0.9 });
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rockPositions.length);
  rockMesh.castShadow = true;
  rockMesh.receiveShadow = true;
  rockPositions.forEach((p, i) => {
    dummy.position.set(p.x, p.y + 0.3 * p.s, p.z);
    dummy.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4);
    dummy.scale.set(p.s * 1.25, p.s * 0.72, p.s);
    dummy.updateMatrix();
    rockMesh.setMatrixAt(i, dummy.matrix);
  });
  scene.add(rockMesh);

  // Small delicate natural wildflower clusters tucked near cliff overlook edges underfoot.
  const rimFlowers = [
    [-34.2, 92.6], [-33.6, 93.1], [-32.8, 92.9], [-30.4, 92.3], [-29.8, 91.5], [-30.8, 90.4],
    [-34.8, 90.6], [-35.6, 91.8], [-32.4, 90.0], [-29.2, 90.1], [-31.2, 89.2], [-34.0, 89.5],
    [-38.8, 91.2], [-38.1, 90.5], [-36.4, 92.4], [-35.2, 92.8], [-28.8, 88.8], [-30.0, 88.2],
  ];
  for (const [fx, fz] of rimFlowers) {
    flowerPositions.push({ x: fx, y: getTerrainHeight(fx, fz), z: fz, s: 0.72 + rng() * 0.35 });
  }

  // Instanced Delicate Grass Tufts (no oversized isolated cones!)
  const grassGeo = new THREE.ConeGeometry(0.18, 0.42, 4);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassPositions.length);
  grassPositions.forEach((p, i) => {
    dummy.position.set(p.x, p.y + 0.16 * p.s, p.z);
    dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
    dummy.scale.set(p.s, p.s * 0.9, p.s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);

    col.setHSL(0.24 + (rng() - 0.5) * 0.05, 0.46, 0.48 + rng() * 0.12);
    grassMesh.setColorAt(i, col);
  });
  scene.add(grassMesh);

  // Instanced Small Wildflower Clusters (poppy coral, marigold, lavender, cream daisy)
  const flowerGeo = new THREE.DodecahedronGeometry(0.17, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
  const flowerColors = [0xf2644e, 0xf9c83c, 0xa082e8, 0xfbf5e4];
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerPositions.length);
  flowerPositions.forEach((p, i) => {
    dummy.position.set(p.x, p.y + 0.18 * p.s, p.z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(p.s * 1.1, p.s * 0.72, p.s * 1.1);
    dummy.updateMatrix();
    flowerMesh.setMatrixAt(i, dummy.matrix);

    col.setHex(flowerColors[i % flowerColors.length]);
    flowerMesh.setColorAt(i, col);
  });
  scene.add(flowerMesh);

  buildFences(scene);
  const boats = buildSailboats(scene);
  const birds = buildBirds(scene, rng);

  return {
    update(time) {
      for (const b of boats) {
        b.group.position.y = b.baseY + Math.sin(time * 1.4 + b.phase) * 0.12;
        b.group.rotation.z = Math.sin(time * 1.1 + b.phase) * 0.04;
      }
      for (const bird of birds) {
        const a = time * bird.speed + bird.phase;
        bird.pivot.position.set(
          bird.cx + Math.cos(a) * bird.r,
          bird.h + Math.sin(a * 1.7) * 3.5,
          bird.cz + Math.sin(a) * bird.r,
        );
        bird.pivot.rotation.y = -a;
        const flap = Math.sin(time * 7.5 + bird.phase) * 0.48;
        bird.lw.rotation.z = flap;
        bird.rw.rotation.z = -flap;
      }
    },
  };
}
