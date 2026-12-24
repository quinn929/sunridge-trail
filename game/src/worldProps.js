import * as THREE from 'three';
import { COLORS, LANDMARKS, ROAD_SEGMENTS, WATER_LEVEL, WORLD_HALF } from './config.js';
import { createRng } from './rng.js';
import { getSurfaceHeight, riverDistance, roadDistance, terrainHeight } from './terrain.js';

export function buildWorldProps(scene, seed = 1) {
  const rng = createRng(seed * 7919 + 42);

  // 1. Stylized Mediterranean Pines (InstancedMesh)
  const treeCount = 780;
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.48, 3.6, 6);
  trunkGeo.translate(0, 1.8, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e2a, roughness: 0.92 });

  const crownLowerGeo = new THREE.ConeGeometry(2.6, 5.4, 7);
  crownLowerGeo.translate(0, 5.4, 0);
  const crownUpperGeo = new THREE.ConeGeometry(1.9, 4.4, 7);
  crownUpperGeo.translate(0, 8.2, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x3b6339, roughness: 0.86 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crownsLow = new THREE.InstancedMesh(crownLowerGeo, crownMat, treeCount);
  const crownsHigh = new THREE.InstancedMesh(crownUpperGeo, crownMat, treeCount);
  trunks.castShadow = true;
  crownsLow.castShadow = true;
  crownsHigh.castShadow = true;
  crownsLow.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();
  let placedTrees = 0;
  let attempts = 0;

  while (placedTrees < treeCount && attempts < 9000) {
    attempts++;
    const x = (rng() * 2 - 1) * (WORLD_HALF - 110);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 110);
    const y = terrainHeight(x, z);
    if (y < WATER_LEVEL + 3.2 || y > 125) continue;
    if (riverDistance(x, z) < 10) continue;
    if (roadDistance(x, z) < 11) continue;

    let nearLandmark = false;
    for (const lm of LANDMARKS) {
      if (Math.hypot(x - lm.x, z - lm.z) < lm.radius + 8) {
        nearLandmark = true;
        break;
      }
    }
    if (nearLandmark) continue;

    const scale = 0.82 + rng() * 0.72;
    dummy.position.set(x, y - 0.2, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, (rng() - 0.5) * 0.06);
    dummy.scale.set(scale, scale * (0.92 + rng() * 0.25), scale);
    dummy.updateMatrix();

    trunks.setMatrixAt(placedTrees, dummy.matrix);
    crownsLow.setMatrixAt(placedTrees, dummy.matrix);
    crownsHigh.setMatrixAt(placedTrees, dummy.matrix);

    colorTmp.setHSL(0.28 + (rng() - 0.5) * 0.05, 0.34, 0.25 + rng() * 0.11);
    crownsLow.setColorAt(placedTrees, colorTmp);
    crownsHigh.setColorAt(placedTrees, colorTmp.clone().offsetHSL(0, 0, 0.04));
    placedTrees++;
  }
  trunks.count = placedTrees;
  crownsLow.count = placedTrees;
  crownsHigh.count = placedTrees;
  scene.add(trunks, crownsLow, crownsHigh);

  // 2. Boulders, Shrubs & Cliff Outcrops
  const rockCount = 420;
  const rockGeo = new THREE.DodecahedronGeometry(1.7, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: COLORS.terracotta, roughness: 0.92 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rocks.castShadow = true;
  rocks.receiveShadow = true;

  let placedRocks = 0;
  for (let i = 0; i < 3000 && placedRocks < rockCount; i++) {
    const x = (rng() * 2 - 1) * (WORLD_HALF - 90);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 90);
    const y = terrainHeight(x, z);
    if (y < WATER_LEVEL + 0.5) continue;
    if (roadDistance(x, z) < 9.5) continue;

    let nearLm = false;
    for (const lm of LANDMARKS) {
      if (Math.hypot(x - lm.x, z - lm.z) < lm.radius) {
        nearLm = true;
        break;
      }
    }
    if (nearLm) continue;

    const sx = 0.8 + rng() * 2.2;
    const sy = 0.6 + rng() * 1.4;
    const sz = 0.8 + rng() * 2.1;
    dummy.position.set(x, y - 0.3, z);
    dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rocks.setMatrixAt(placedRocks, dummy.matrix);
    colorTmp.setHex(y > 85 ? COLORS.limestone : COLORS.terracotta).offsetHSL(0, 0, (rng() - 0.5) * 0.08);
    rocks.setColorAt(placedRocks, colorTmp);
    placedRocks++;
  }
  rocks.count = placedRocks;
  scene.add(rocks);

  // 3. Road Trailhead Posts & Warm Lanterns along roads
  const postGroup = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x5f422e, roughness: 0.9 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a8,
    emissive: 0xffaa3d,
    emissiveIntensity: 1.5,
  });
  const postGeo = new THREE.CylinderGeometry(0.14, 0.17, 1.9, 6);
  const bulbGeo = new THREE.SphereGeometry(0.24, 6, 6);

  for (const [, , pts] of ROAD_SEGMENTS) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(1, Math.floor(len / 75));
      const nx = -(bz - az) / (len || 1);
      const nz = (bx - ax) / (len || 1);

      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const side = s % 2 === 0 ? 5.6 : -5.6;
        const px = ax + (bx - ax) * t + nx * side;
        const pz = az + (bz - az) * t + nz * side;
        const py = getSurfaceHeight(px, pz);
        if (py <= WATER_LEVEL + 0.8) continue;

        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(px, py + 0.95, pz);
        postGroup.add(post);

        const bulb = new THREE.Mesh(bulbGeo, glowMat);
        bulb.position.set(px, py + 2.0, pz);
        postGroup.add(bulb);
      }
    }
  }
  scene.add(postGroup);

  // 4. Stylized Golden-Hour Cloud Banks
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffdec4,
    emissive: 0xd17e58,
    emissiveIntensity: 0.25,
    roughness: 1,
    transparent: true,
    opacity: 0.86,
  });
  const clouds = [];
  for (let i = 0; i < 18; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(26 + rng() * 18, 1), cloudMat);
      puff.position.set((p - puffs * 0.5) * 28, (rng() - 0.5) * 10, (rng() - 0.5) * 18);
      puff.scale.set(1.5, 0.52, 1.0);
      cg.add(puff);
    }
    const cx = (rng() * 2 - 1) * 1350;
    const cy = 330 + rng() * 95;
    const cz = (rng() * 2 - 1) * 1350;
    cg.position.set(cx, cy, cz);
    cloudGroup.add(cg);
    clouds.push({ group: cg, speed: 3 + rng() * 3.5 });
  }
  scene.add(cloudGroup);

  // 4b. Low Mediterranean Scrub & Terracotta Tuft Bushes
  const shrubCount = 900;
  const shrubGeo = new THREE.DodecahedronGeometry(0.95, 0);
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0x738443, roughness: 0.92 });
  const shrubs = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubCount);
  shrubs.receiveShadow = true;
  let placedShrubs = 0;
  for (let i = 0; i < 4500 && placedShrubs < shrubCount; i++) {
    const x = (rng() * 2 - 1) * (WORLD_HALF - 100);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 100);
    const y = terrainHeight(x, z);
    if (y < WATER_LEVEL + 2.2 || y > 115) continue;
    if (riverDistance(x, z) < 8 || roadDistance(x, z) < 7.8) continue;
    const sc = 0.6 + rng() * 1.1;
    dummy.position.set(x, y + 0.25, z);
    dummy.rotation.set(0, rng() * 6, 0);
    dummy.scale.set(sc * 1.35, sc * 0.65, sc * 1.35);
    dummy.updateMatrix();
    shrubs.setMatrixAt(placedShrubs, dummy.matrix);
    colorTmp.setHSL(0.22 + (rng() - 0.5) * 0.08, 0.36, 0.28 + rng() * 0.14);
    shrubs.setColorAt(placedShrubs, colorTmp);
    placedShrubs++;
  }
  shrubs.count = placedShrubs;
  scene.add(shrubs);

  // 5. Soaring Valley Birds
  const birds = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x262630, side: THREE.DoubleSide });
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        0, 0, 0.6, -1.6, 0.2, -0.3, 0, 0, -0.5,
        0, 0, 0.6, 0, 0, -0.5, 1.6, 0.2, -0.3,
      ]),
      3
    )
  );
  for (let i = 0; i < 16; i++) {
    const bird = new THREE.Mesh(wingGeo, birdMat);
    const orbitX = (rng() * 2 - 1) * 520;
    const orbitZ = (rng() * 2 - 1) * 520;
    const radius = 35 + rng() * 65;
    const alt = 80 + rng() * 60;
    const speed = 0.25 + rng() * 0.22;
    const phase = rng() * Math.PI * 2;
    scene.add(bird);
    birds.push({ mesh: bird, orbitX, orbitZ, radius, alt, speed, phase });
  }

  return {
    update(time) {
      for (const c of clouds) {
        c.group.position.x += c.speed * 0.016;
        if (c.group.position.x > 1450) c.group.position.x = -1450;
      }
      for (const b of birds) {
        const a = time * b.speed + b.phase;
        const x = b.orbitX + Math.cos(a) * b.radius;
        const z = b.orbitZ + Math.sin(a) * b.radius;
        const y = b.alt + Math.sin(time * 1.8 + b.phase) * 3.5;
        b.mesh.position.set(x, y, z);
        b.mesh.rotation.y = -a;
        b.mesh.scale.y = 0.6 + Math.sin(time * 9 + b.phase) * 0.7;
      }
    },
  };
}
