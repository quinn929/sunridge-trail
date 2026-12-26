import * as THREE from 'three';
import { WORLD_RADIUS, WATER_LEVEL, AQUEDUCT_X_MIN, AQUEDUCT_X_MAX, AQUEDUCT_Z, AQUEDUCT_HALF_W } from './config.js';
import { getSurfaceHeight } from './terrain.js';

function createSolarPanelTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0c2542';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#3b82b5';
  ctx.lineWidth = 3;
  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  for (let y = 0; y <= 128; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#b8c6d0';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 122);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRoverModel() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const terraMat = new THREE.MeshStandardMaterial({ color: 0xe06d38, roughness: 0.42, metalness: 0.16 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf4ead4, roughness: 0.56, metalness: 0.08 });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x1d5f72, roughness: 0.48, metalness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.78, metalness: 0.2 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1f2226, roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xdca54b, roughness: 0.35, metalness: 0.65 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff0b2 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff5a42 });
  const solarMat = new THREE.MeshStandardMaterial({
    map: createSolarPanelTexture(),
    roughness: 0.64,
    metalness: 0.18,
  });

  // Lower armored chassis skid
  const skid = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.42, 4.45), darkMat);
  skid.position.set(0, 0.68, 0);
  skid.castShadow = true;
  body.add(skid);

  // Main painted terracotta body tub
  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.72, 4.3), terraMat);
  lowerHull.position.set(0, 1.08, 0.05);
  lowerHull.castShadow = true;
  lowerHull.receiveShadow = true;
  body.add(lowerHull);

  // Cream side trim panels for crisp silhouette read in rear-3/4 & side shots!
  for (const s of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 3.6), creamMat);
    stripe.position.set(s * 1.22, 1.12, 0.0);
    body.add(stripe);

    const fenderF = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 1.25), tealMat);
    fenderF.position.set(s * 1.26, 1.24, 1.45);
    body.add(fenderF);

    const fenderR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 1.25), tealMat);
    fenderR.position.set(s * 1.26, 1.24, -1.42);
    body.add(fenderR);
  }

  // Hood slope & front grille bumper
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.34, 1.45), creamMat);
  hood.position.set(0, 1.48, 1.38);
  hood.rotation.x = 0.09;
  hood.castShadow = true;
  body.add(hood);

  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.28, 0.36), darkMat);
  bumperF.position.set(0, 0.85, 2.28);
  body.add(bumperF);

  const bumperR = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.26, 0.32), darkMat);
  bumperR.position.set(0, 0.88, -2.22);
  body.add(bumperR);

  // Open-top cockpit seats & windshield frame
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 0.32), darkMat);
  seatBack.position.set(0, 1.72, -0.35);
  body.add(seatBack);
  const rearCargo = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.42, 1.1), tealMat);
  rearCargo.position.set(0, 1.54, -1.42);
  body.add(rearCargo);

  // Rollbar cage supporting photovoltaic solar canopy roof
  const pillarGeo = new THREE.CylinderGeometry(0.065, 0.075, 1.28, 8);
  for (const [px, pz, tilt] of [
    [-0.92, 0.65, -0.18],
    [0.92, 0.65, -0.18],
    [-0.92, -0.95, 0.08],
    [0.92, -0.95, 0.08],
  ]) {
    const p = new THREE.Mesh(pillarGeo, darkMat);
    p.position.set(px, 2.02, pz);
    p.rotation.x = tilt;
    p.castShadow = true;
    body.add(p);
  }

  // Signature tilted Solar Canopy Roof
  const roofFrame = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.12, 2.15), creamMat);
  roofFrame.position.set(0, 2.66, -0.12);
  roofFrame.castShadow = true;
  const solarPanel = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.08, 1.92), solarMat);
  solarPanel.position.set(0, 2.74, -0.12);
  body.add(roofFrame, solarPanel);

  // Spare tire mounted cleanly on rear-right rack (gives distinctive rear-3/4 silhouette!)
  const spare = new THREE.Group();
  spare.position.set(0.0, 1.48, -2.28);
  spare.rotation.x = Math.PI / 2;
  const spTire = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.19, 10, 18), tireMat);
  const spRim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10), rimMat);
  spRim.rotation.x = Math.PI / 2;
  spare.add(spTire, spRim);
  body.add(spare);

  // Headlights & crisp rear tail bars
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.1), headMat);
    hl.position.set(s * 0.78, 1.25, 2.24);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.1), tailMat);
    tl.position.set(s * 0.82, 1.24, -2.14);
    body.add(hl, tl);
  }

  // Four chunky articulated wheels
  const wheels = [];
  const wheelPivots = [];
  const wheelDefs = [
    { x: -1.32, z: 1.45, front: true },
    { x: 1.32, z: 1.45, front: true },
    { x: -1.32, z: -1.42, front: false },
    { x: 1.32, z: -1.42, front: false },
  ];
  for (const wd of wheelDefs) {
    const pivot = new THREE.Group();
    pivot.position.set(wd.x, 0.62, wd.z);
    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.52, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.55, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    spinGroup.add(tire, rim);
    pivot.add(spinGroup);
    root.add(pivot);
    wheels.push(spinGroup);
    if (wd.front) wheelPivots.push(pivot);
  }

  // Soft radial contact shadow decal beneath chassis & tires for solid grounding!
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128; shCanvas.height = 128;
  const shCtx = shCanvas.getContext('2d');
  const grad = shCtx.createRadialGradient(64, 64, 12, 64, 64, 60);
  grad.addColorStop(0, 'rgba(16, 22, 16, 0.6)');
  grad.addColorStop(0.65, 'rgba(16, 22, 16, 0.28)');
  grad.addColorStop(1, 'rgba(16, 22, 16, 0.0)');
  shCtx.fillStyle = grad; shCtx.fillRect(0, 0, 128, 128);
  const shTex = new THREE.CanvasTexture(shCanvas);
  const shMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 5.8),
    new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  shMesh.rotation.x = -Math.PI / 2;
  shMesh.position.y = 0.04;
  root.add(shMesh);

  return { root, body, wheels, wheelPivots };
}

export function createVehicle(scene, startX, startZ, startYaw = 2.0) {
  const model = buildRoverModel();
  const y0 = getSurfaceHeight(startX, startZ);
  model.root.position.set(startX, y0, startZ);
  model.root.rotation.y = startYaw;
  scene.add(model.root);

  const state = {
    mesh: model.root,
    pos: new THREE.Vector3(startX, y0, startZ),
    lastSafePos: new THREE.Vector3(startX, y0, startZ),
    yaw: startYaw,
    speed: 0,
    steer: 0,
    boost: 100,
    maxBoost: 100,
    boostRegen: 22,
    windBoostTimer: 0,
    driving: false,

    setTransform(x, z, yaw = state.yaw, unlockedPassages = {}) {
      const y = getSurfaceHeight(x, z, unlockedPassages);
      state.pos.set(x, y, z);
      if (y >= WATER_LEVEL + 0.25) state.lastSafePos.set(x, y, z);
      state.yaw = yaw;
      state.speed = 0;
      model.root.position.copy(state.pos);
      model.root.rotation.y = yaw;
      state.alignToTerrain(unlockedPassages);
    },

    applyWindBoost(boostSpeed = 18) {
      state.windBoostTimer = 2.4;
      state.boost = state.maxBoost;
      state.speed = Math.max(state.speed + boostSpeed * 0.55, 36);
    },

    alignToTerrain(unlockedPassages = {}) {
      const fx = Math.sin(state.yaw);
      const fz = Math.cos(state.yaw);
      const rx = -Math.cos(state.yaw);
      const rz = Math.sin(state.yaw);
      const hF = getSurfaceHeight(state.pos.x + fx * 1.6, state.pos.z + fz * 1.6, unlockedPassages);
      const hB = getSurfaceHeight(state.pos.x - fx * 1.6, state.pos.z - fz * 1.6, unlockedPassages);
      const hR = getSurfaceHeight(state.pos.x + rx * 1.2, state.pos.z + rz * 1.2, unlockedPassages);
      const hL = getSurfaceHeight(state.pos.x - rx * 1.2, state.pos.z - rz * 1.2, unlockedPassages);
      const pitch = Math.atan2(hB - hF, 3.2);
      const roll = Math.atan2(hL - hR, 2.4);
      model.body.rotation.x = Math.max(-0.35, Math.min(0.35, pitch));
      model.body.rotation.z = Math.max(-0.3, Math.min(0.3, roll));
    },

    update(dt, input, capacityMultiplier = 1.0, unlockedPassages = {}) {
      // Relic +12% capacity & regen scaling wired into Solar Rover boost!
      const prevMax = state.maxBoost;
      state.maxBoost = Math.round(100 * capacityMultiplier);
      state.boostRegen = 22 * capacityMultiplier;
      if (state.maxBoost > prevMax) {
        state.boost = Math.min(state.maxBoost, state.boost + (state.maxBoost - prevMax));
      }

      if (state.windBoostTimer > 0) state.windBoostTimer = Math.max(0, state.windBoostTimer - dt);

      if (!state.driving) {
        state.speed *= Math.exp(-6 * dt);
        state.boost = Math.min(state.maxBoost, state.boost + state.boostRegen * dt);
        model.root.position.copy(state.pos);
        model.root.rotation.y = state.yaw;
        return;
      }

      const throttle = (input.isDown('KeyW') || input.isDown('ArrowUp') ? 1 : 0)
        - (input.isDown('KeyS') || input.isDown('ArrowDown') ? 1 : 0);
      // Left (A) = +steer (CCW yaw), Right (D) = -steer (CW yaw).
      const steerInput = (input.isDown('KeyA') || input.isDown('ArrowLeft') ? 1 : 0)
        - (input.isDown('KeyD') || input.isDown('ArrowRight') ? 1 : 0);
      const handbrake = input.isDown('Space');
      const wantsBoost = (input.isDown('ShiftLeft') || input.isDown('ShiftRight')) && throttle > 0 && state.boost > 2;

      if (wantsBoost) {
        state.boost = Math.max(0, state.boost - 32 * dt);
      } else {
        state.boost = Math.min(state.maxBoost, state.boost + state.boostRegen * dt);
      }

      const windBonus = state.windBoostTimer > 0 ? 14 : 0;
      const maxSpeed = (wantsBoost ? 46 : 32) + windBonus;
      if (handbrake) {
        state.speed *= Math.exp(-7.5 * dt);
      } else if (throttle > 0) {
        state.speed += (wantsBoost ? 38 : 26) * dt;
      } else if (throttle < 0) {
        state.speed -= 28 * dt;
      } else {
        state.speed *= Math.exp(-2.6 * dt);
      }
      state.speed = Math.max(-14, Math.min(maxSpeed, state.speed));

      state.steer += (steerInput - state.steer) * Math.min(1, 10 * dt);
      const speedFactor = Math.min(1, Math.abs(state.speed) / 8);
      const dirSign = state.speed >= -0.1 ? 1 : -1;
      state.yaw += state.steer * 1.65 * speedFactor * dirSign * dt;

      let nx = state.pos.x + Math.sin(state.yaw) * state.speed * dt;
      let nz = state.pos.z + Math.cos(state.yaw) * state.speed * dt;

      const rad = Math.hypot(nx, nz);
      if (rad > WORLD_RADIUS - 12) {
        const s = (WORLD_RADIUS - 12) / rad;
        nx *= s;
        nz *= s;
        state.speed *= 0.4;
      }

      // Gentle parapet guardrail on Aqueduct deck so high-speed driving stays on bridge!
      const onAqueductNow =
        state.pos.x >= AQUEDUCT_X_MIN - 1.5 &&
        state.pos.x <= AQUEDUCT_X_MAX + 1.5 &&
        Math.abs(state.pos.z - AQUEDUCT_Z) <= AQUEDUCT_HALF_W + 0.3;
      if (onAqueductNow && nx >= AQUEDUCT_X_MIN - 1 && nx <= AQUEDUCT_X_MAX + 1) {
        nz = Math.max(AQUEDUCT_Z - AQUEDUCT_HALF_W + 1.05, Math.min(AQUEDUCT_Z + AQUEDUCT_HALF_W - 1.05, nz));
      }

      // Prevent driving into deep river water.
      const nextY = getSurfaceHeight(nx, nz, unlockedPassages);
      if (nextY < WATER_LEVEL - 0.3) {
        nx = state.pos.x;
        nz = state.pos.z;
        state.speed *= -0.25;
      }

      state.pos.x = nx;
      state.pos.z = nz;
      state.pos.y = getSurfaceHeight(nx, nz, unlockedPassages);
      if (state.pos.y < WATER_LEVEL - 0.15) {
        state.pos.copy(state.lastSafePos);
        state.speed = 0;
      } else if (state.pos.y >= WATER_LEVEL + 0.25) {
        state.lastSafePos.copy(state.pos);
      }

      model.root.position.copy(state.pos);
      model.root.rotation.y = state.yaw;
      state.alignToTerrain(unlockedPassages);

      // Suspension bounce & wheel articulation
      model.body.position.y = Math.sin(state.speed * 0.4) * Math.min(0.05, Math.abs(state.speed) * 0.002);
      for (const wp of model.wheelPivots) wp.rotation.y = state.steer * 0.45;
      for (const w of model.wheels) w.rotation.x += state.speed * dt * 1.45;
    },
  };

  return state;
}
