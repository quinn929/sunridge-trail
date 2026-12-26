import * as THREE from 'three';
import { COLORS, LANDMARKS, ROAD_SEGMENTS, WATER_LEVEL, WORLD_HALF } from './config.js';
import { createRng } from './rng.js';
import { getSurfaceHeight, riverDistance, roadDistance, terrainHeight } from './terrain.js';

export function buildWorldProps(scene, seed = 1) {
  const rng = createRng(seed * 7919 + 42);

  // 1. Mediterranean Umbrella Pines (broad flat-topped double canopies + warm trunks)
  const pineCount = 620;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.46, 5.2, 6);
  trunkGeo.translate(0, 2.6, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6d4730, roughness: 0.9 });

  const domeLowGeo = new THREE.SphereGeometry(2.6, 8, 6);
  domeLowGeo.scale(1.25, 0.48, 1.25);
  domeLowGeo.translate(0, 5.5, 0);

  const domeHighGeo = new THREE.SphereGeometry(1.9, 8, 6);
  domeHighGeo.scale(1.18, 0.46, 1.18);
  domeHighGeo.translate(0.5, 6.6, 0.2);

  const crownMat = new THREE.MeshStandardMaterial({ color: 0x45743e, roughness: 0.84 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pineCount);
  const crownsLow = new THREE.InstancedMesh(domeLowGeo, crownMat, pineCount);
  const crownsHigh = new THREE.InstancedMesh(domeHighGeo, crownMat, pineCount);
  trunks.castShadow = true;
  crownsLow.castShadow = true;
  crownsHigh.castShadow = true;
  crownsLow.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();
  let placedPines = 0;
  let attempts = 0;

  while (placedPines < pineCount && attempts < 9000) {
    attempts++;
    const x = (rng() * 2 - 1) * (WORLD_HALF - 110);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 110);
    const y = terrainHeight(x, z);
    if (y < WATER_LEVEL + 3.2 || y > 135) continue;
    if (riverDistance(x, z) < 11) continue;
    if (roadDistance(x, z) < 11.5) continue;

    let nearLandmark = false;
    for (const lm of LANDMARKS) {
      if (Math.hypot(x - lm.x, z - lm.z) < lm.radius + 9) {
        nearLandmark = true;
        break;
      }
    }
    if (nearLandmark) continue;

    const scale = 0.85 + rng() * 0.72;
    dummy.position.set(x, y - 0.2, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, (rng() - 0.5) * 0.08);
    dummy.scale.set(scale, scale * (0.9 + rng() * 0.28), scale);
    dummy.updateMatrix();

    trunks.setMatrixAt(placedPines, dummy.matrix);
    crownsLow.setMatrixAt(placedPines, dummy.matrix);
    crownsHigh.setMatrixAt(placedPines, dummy.matrix);

    colorTmp.setHSL(0.27 + (rng() - 0.5) * 0.06, 0.38, 0.27 + rng() * 0.12);
    crownsLow.setColorAt(placedPines, colorTmp);
    crownsHigh.setColorAt(placedPines, colorTmp.clone().offsetHSL(-0.02, 0.03, 0.06));
    placedPines++;
  }
  trunks.count = placedPines;
  crownsLow.count = placedPines;
  crownsHigh.count = placedPines;
  scene.add(trunks, crownsLow, crownsHigh);

  // 1b. Slender Mediterranean Cypress Trees near roads & overlooks
  const cypressCount = 240;
  const cypGeo = new THREE.ConeGeometry(1.15, 9.2, 7);
  cypGeo.translate(0, 5.2, 0);
  const cypMat = new THREE.MeshStandardMaterial({ color: 0x2f5a38, roughness: 0.85 });
  const cypresses = new THREE.InstancedMesh(cypGeo, cypMat, cypressCount);
  cypresses.castShadow = true;
  let placedCyp = 0;

  for (let i = 0; i < 4000 && placedCyp < cypressCount; i++) {
    const x = (rng() * 2 - 1) * (WORLD_HALF - 120);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 120);
    const y = terrainHeight(x, z);
    const rd = roadDistance(x, z);
    if (y < WATER_LEVEL + 4 || y > 125) continue;
    if (rd < 9 || rd > 32) continue;
    if (riverDistance(x, z) < 12) continue;
    const sc = 0.8 + rng() * 0.55;
    dummy.position.set(x, y - 0.2, z);
    dummy.rotation.set(0, rng() * 6, 0);
    dummy.scale.set(sc, sc * (0.95 + rng() * 0.35), sc);
    dummy.updateMatrix();
    cypresses.setMatrixAt(placedCyp, dummy.matrix);
    colorTmp.setHSL(0.32 + (rng() - 0.5) * 0.04, 0.36, 0.22 + rng() * 0.08);
    cypresses.setColorAt(placedCyp, colorTmp);
    placedCyp++;
  }
  cypresses.count = placedCyp;
  scene.add(cypresses);

  // 2. Boulders & Cliff Outcrops
  const rockCount = 440;
  const rockGeo = new THREE.DodecahedronGeometry(1.75, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: COLORS.terracotta, roughness: 0.92 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rocks.castShadow = true;
  rocks.receiveShadow = true;

  let placedRocks = 0;
  for (let i = 0; i < 3200 && placedRocks < rockCount; i++) {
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

  // 2b. Low Mediterranean Scrub Bushes
  const shrubCount = 950;
  const shrubGeo = new THREE.DodecahedronGeometry(0.95, 0);
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0x738443, roughness: 0.92 });
  const shrubs = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubCount);
  shrubs.receiveShadow = true;
  let placedShrubs = 0;
  for (let i = 0; i < 4500 && placedShrubs < shrubCount; i++) {
    const x = (rng() * 2 - 1) * (WORLD_HALF - 100);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 100);
    const y = terrainHeight(x, z);
    if (y < WATER_LEVEL + 2.2 || y > 120) continue;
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

  // 2c. Sunlit Mediterranean Wildflowers dotting grass meadows
  const flowerCount = 1350;
  const flowerGeo = new THREE.DodecahedronGeometry(0.32, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xf4c672, roughness: 0.7 });
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  let placedFlowers = 0;
  for (let i = 0; i < 4200 && placedFlowers < flowerCount; i++) {
    const x = (rng() * 2 - 1) * (WORLD_HALF - 110);
    const z = (rng() * 2 - 1) * (WORLD_HALF - 110);
    const y = terrainHeight(x, z);
    if (y < WATER_LEVEL + 3 || y > 92) continue;
    if (riverDistance(x, z) < 9 || roadDistance(x, z) < 6.2) continue;
    const sc = 0.7 + rng() * 0.9;
    dummy.position.set(x, y + 0.16, z);
    dummy.rotation.set(0, rng() * 6, 0);
    dummy.scale.set(sc * 1.4, sc * 0.8, sc * 1.4);
    dummy.updateMatrix();
    flowers.setMatrixAt(placedFlowers, dummy.matrix);
    colorTmp.setHex(rng() > 0.35 ? 0xf6ca6b : 0xe8836b);
    flowers.setColorAt(placedFlowers, colorTmp);
    placedFlowers++;
  }
  flowers.count = placedFlowers;
  scene.add(flowers);

  // 3. Road Trailhead Posts, Lanterns & Waypoint Camps
  const postGroup = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x5f422e, roughness: 0.9 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a8,
    emissive: 0xffaa3d,
    emissiveIntensity: 1.6,
  });
  const postGeo = new THREE.CylinderGeometry(0.14, 0.17, 2.0, 6);
  const bulbGeo = new THREE.SphereGeometry(0.26, 6, 6);

  for (const [, , pts] of ROAD_SEGMENTS) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(1, Math.floor(len / 70));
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
        post.position.set(px, py + 1.0, pz);
        postGroup.add(post);

        const bulb = new THREE.Mesh(bulbGeo, glowMat);
        bulb.position.set(px, py + 2.1, pz);
        postGroup.add(bulb);
      }
    }
  }

  // Crossroads Trail Pavilion (210, -50), Trailhead Overlook Camp (-134, 108), & Tidal Ford Stepping Stones (z=360)
  for (const [cx, cz] of [
    [210, -50],
    [-115, 110],
  ]) {
    const cy = getSurfaceHeight(cx, cz);
    const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 3.6, 6), postMat);
    signPole.position.set(cx + 7.5, cy + 1.8, cz + 4);
    postGroup.add(signPole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.2), glowMat);
    arm.position.set(cx + 8.5, cy + 3.0, cz + 4);
    postGroup.add(arm);
  }

  // Trailhead Overlook Waystation Shelter (-135, 107) framing the ridge overlooking Aqueduct
  const campG = new THREE.Group();
  const campY = getSurfaceHeight(-135, 107);
  campG.position.set(-135, campY, 107);
  campG.rotation.y = 0.65;
  const roofTimber = new THREE.MeshStandardMaterial({ color: 0xb2543a, roughness: 0.8 });
  for (const [px, pz] of [[-2.4, -1.8], [2.4, -1.8], [-2.4, 1.8], [2.4, 1.8]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.4, 6), postMat);
    p.position.set(px, 1.7, pz);
    p.castShadow = true;
    campG.add(p);
  }
  const shelterRoof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 1.8, 4), roofTimber);
  shelterRoof.position.set(0, 4.1, 0);
  shelterRoof.rotation.y = Math.PI / 4;
  shelterRoof.castShadow = true;
  campG.add(shelterRoof);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.1), postMat);
  crate.position.set(1.2, 0.45, 0.4);
  campG.add(crate);
  const lanternBulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), glowMat);
  lanternBulb.position.set(-1.9, 2.7, 1.9);
  campG.add(lanternBulb);
  postGroup.add(campG);

  // Glowing Trail Wind-Current Boost Rings along main valley routes
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x56f0e0,
    emissive: 0x26c7b7,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  for (const [rx, rz, ryaw] of [
    [-68, 66, 0.72],
    [165, -28, 1.2],
    [275, -145, 0.55],
  ]) {
    const ry = getSurfaceHeight(rx, rz);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.24, 8, 22, Math.PI * 1.15), ringMat);
    ring.position.set(rx, ry + 1.1, rz);
    ring.rotation.y = ryaw;
    postGroup.add(ring);
  }

  // Tidal Ford Stepping-Stone Pillars across river at z = 360
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcabaa1, roughness: 0.9 });
  for (let fx = 86; fx <= 162; fx += 9.5) {
    const fy = getSurfaceHeight(fx, 360);
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.5, 1.8, 7), stoneMat);
    pil.position.set(fx, Math.max(-0.2, fy + 0.3), 360 + Math.sin(fx) * 2.5);
    pil.receiveShadow = true;
    postGroup.add(pil);
  }

  // 3 Friendly Trail Ranger NPCs (at Outpost, Trailhead Overlook, and Windmill Plateau)
  const npcs = [];
  const npcCoords = [
    [-350, 292, 2.0],
    [-131, 108, 2.3],
    [332, -264, 3.8],
  ];
  const npcCoat = new THREE.MeshStandardMaterial({ color: 0xd97d42, roughness: 0.75 });
  const npcHat = new THREE.MeshStandardMaterial({ color: 0xf2e3c2, roughness: 0.8 });
  for (const [nx, nz, nyaw] of npcCoords) {
    const ng = new THREE.Group();
    const ny = getSurfaceHeight(nx, nz);
    ng.position.set(nx, ny, nz);
    ng.rotation.y = nyaw;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 1.35, 7), npcCoat);
    body.position.y = 0.75;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), npcHat);
    head.position.y = 1.6;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 0.16), npcCoat);
    arm.position.set(0.36, 1.25, 0);
    arm.rotation.z = -0.5;
    ng.add(body, head, arm);
    postGroup.add(ng);
    npcs.push({ group: ng, arm, baseY: ny });
  }

  // Wild Valley Ibex / Deer grazing in sunlit meadows
  const deerList = [];
  const deerMat = new THREE.MeshStandardMaterial({ color: 0xc28f5d, roughness: 0.85 });
  for (let i = 0; i < 14; i++) {
    const dx = -240 + rng() * 620;
    const dz = -340 + rng() * 620;
    const dy = terrainHeight(dx, dz);
    if (dy < WATER_LEVEL + 4 || riverDistance(dx, dz) < 14 || roadDistance(dx, dz) < 14) continue;
    const dg = new THREE.Group();
    dg.position.set(dx, dy, dz);
    dg.rotation.y = rng() * Math.PI * 2;
    const dBody = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.65, 1.4), deerMat);
    dBody.position.y = 0.85;
    dBody.castShadow = true;
    const dNeck = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.65, 0.32), deerMat);
    dNeck.position.set(0, 1.25, 0.62);
    dNeck.rotation.x = 0.3;
    dg.add(dBody, dNeck);
    postGroup.add(dg);
    deerList.push({ group: dg, phase: rng() * 6.28, originX: dx, originZ: dz });
  }

  scene.add(postGroup);

  // 4. Warm Lit Sunset Cumulus Cloud Banks
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffe9d4,
    emissive: 0xf4a57c,
    emissiveIntensity: 0.42,
    roughness: 1,
    transparent: true,
    opacity: 0.9,
  });
  const clouds = [];
  for (let i = 0; i < 16; i++) {
    const cg = new THREE.Group();
    const puffs = 4 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(22 + rng() * 14, 10, 8), cloudMat);
      puff.position.set((p - puffs * 0.5) * 24, (rng() - 0.3) * 8, (rng() - 0.5) * 16);
      puff.scale.set(1.6, 0.45, 1.0);
      cg.add(puff);
    }
    const cx = (rng() * 2 - 1) * 1350;
    const cy = 320 + rng() * 90;
    const cz = (rng() * 2 - 1) * 1350;
    cg.position.set(cx, cy, cz);
    cloudGroup.add(cg);
    clouds.push({ group: cg, speed: 3 + rng() * 3.5 });
  }
  scene.add(cloudGroup);

  // 5. Soaring Valley Hawks & Seabirds
  const birds = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x262630, side: THREE.DoubleSide });
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([
        0, 0, 0.7, -1.9, 0.25, -0.35, 0, 0, -0.55,
        0, 0, 0.7, 0, 0, -0.55, 1.9, 0.25, -0.35,
      ]),
      3
    )
  );
  for (let i = 0; i < 20; i++) {
    const bird = new THREE.Mesh(wingGeo, birdMat);
    const orbitX = (rng() * 2 - 1) * 520;
    const orbitZ = (rng() * 2 - 1) * 520;
    const radius = 35 + rng() * 70;
    const alt = 75 + rng() * 55;
    const speed = 0.26 + rng() * 0.22;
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
      for (const n of npcs) {
        n.arm.rotation.z = -0.5 + Math.sin(time * 2.8) * 0.25;
      }
      for (const d of deerList) {
        d.group.position.y = getSurfaceHeight(d.group.position.x, d.group.position.z);
        d.group.rotation.y += Math.sin(time * 0.4 + d.phase) * 0.004;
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
