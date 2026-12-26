import * as THREE from 'three';
import { WORLD_RADIUS, WATER_LEVEL, AQUEDUCT_X_MIN, AQUEDUCT_X_MAX, AQUEDUCT_Z, AQUEDUCT_HALF_W } from './config.js';
import { getSurfaceHeight } from './terrain.js';

function buildExplorerModel() {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2caa4, roughness: 0.72 });
  const tunicMat = new THREE.MeshStandardMaterial({ color: 0xf7efe0, roughness: 0.76 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x24557a, roughness: 0.7 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x3b4958, roughness: 0.82 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x5c3822, roughness: 0.82 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0xa66336, roughness: 0.8 });
  const bedrollMat = new THREE.MeshStandardMaterial({ color: 0x4ca69a, roughness: 0.78 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0xe3c284, roughness: 0.8 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xe64538, roughness: 0.62 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe0a642, metalness: 0.72, roughness: 0.25 });
  const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe48c });

  // Legs
  const legL = new THREE.Group();
  legL.position.set(-0.2, 0.92, 0);
  const legLM = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.74, 0.26), pantsMat);
  legLM.position.y = -0.34;
  legLM.castShadow = true;
  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.36), bootMat);
  bootL.position.set(0, -0.78, 0.05);
  bootL.castShadow = true;
  legL.add(legLM, bootL);

  const legR = legL.clone();
  legR.position.set(0.2, 0.92, 0);
  root.add(legL, legR);

  // Torso (slightly bolder heroic silhouette for crisp 768px cover readability)
  const torso = new THREE.Group();
  torso.position.y = 1.24;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.78, 0.4), tunicMat);
  chest.castShadow = true;
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.69, 0.56, 0.42), vestMat);
  vest.position.y = 0.08;
  vest.castShadow = true;
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.44), bootMat);
  belt.position.y = -0.26;
  torso.add(chest, vest, belt);

  // Prominent Expedition Backpack + rolled blanket + brass compass stud
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.72, 0.38), packMat);
  pack.position.set(0, 0.08, -0.36);
  pack.castShadow = true;
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.68, 10), bedrollMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.5, -0.36);
  bedroll.castShadow = true;
  const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 10), brassMat);
  stud.rotation.x = Math.PI / 2;
  stud.position.set(0, 0.14, -0.57);
  torso.add(pack, bedroll, stud);
  root.add(torso);

  // Head + wide-brim explorer sun hat
  const head = new THREE.Group();
  head.position.y = 1.84;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), skinMat);
  skull.castShadow = true;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.055, 16), hatMat);
  brim.position.y = 0.16;
  brim.castShadow = true;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.27, 0.22, 14), hatMat);
  crown.position.y = 0.28;
  crown.castShadow = true;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.055, 14), scarfMat);
  band.position.y = 0.21;
  head.add(skull, brim, crown, band);
  root.add(head);

  // Articulated 3-segment flowing Red Scarf streaming visibly in the cliffside wind!
  const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.075, 8, 16), scarfMat);
  scarfCollar.rotation.x = Math.PI / 2;
  scarfCollar.position.y = 1.62;
  root.add(scarfCollar);

  const scarfSegs = [];
  let parentScarf = root;
  for (let i = 0; i < 3; i++) {
    const segGroup = new THREE.Group();
    if (i === 0) segGroup.position.set(0.08, 1.6, -0.22);
    else segGroup.position.set(0, -0.02, -0.44);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.24 - i * 0.03, 0.055, 0.48), scarfMat);
    cloth.position.z = -0.22;
    cloth.castShadow = true;
    segGroup.add(cloth);
    parentScarf.add(segGroup);
    scarfSegs.push(segGroup);
    parentScarf = segGroup;
  }

  // Arms (right arm holds a glowing Brass Sun-Lantern that raises high for beacon lighting!)
  const armL = new THREE.Group();
  armL.position.set(-0.44, 1.5, 0);
  const armLM = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.62, 0.2), tunicMat);
  armLM.position.y = -0.26;
  armLM.castShadow = true;
  armL.add(armLM);
  root.add(armL);

  const armR = new THREE.Group();
  armR.position.set(0.44, 1.5, 0);
  const armRM = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.62, 0.2), tunicMat);
  armRM.position.y = -0.26;
  armRM.castShadow = true;
  armR.add(armRM);

  // Brass Sun-Lantern attached cleanly to the right hand.
  const lantern = new THREE.Group();
  lantern.position.set(0.04, -0.62, 0.14);
  const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.12, 6), brassMat);
  lCap.position.y = 0.18;
  const lGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.26, 6), lanternGlowMat);
  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.06, 6), brassMat);
  lBase.position.y = -0.14;
  lantern.add(lCap, lGlass, lBase);

  const lanternHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffd564,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lanternHalo = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), lanternHaloMat);
  lantern.add(lanternHalo);
  armR.add(lantern);
  root.add(armR);

  // Slightly bolder heroic scale (~2.15m tall) so Explorer stands out sharply at 768px contact sheet.
  root.scale.setScalar(1.06);

  // Soft radial contact shadow decal beneath Explorer boots for crisp grounding!
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 64; shCanvas.height = 64;
  const shCtx = shCanvas.getContext('2d');
  const grad = shCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(18, 26, 18, 0.55)');
  grad.addColorStop(1, 'rgba(18, 26, 18, 0.0)');
  shCtx.fillStyle = grad; shCtx.fillRect(0, 0, 64, 64);
  const shTex = new THREE.CanvasTexture(shCanvas);
  const shMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  shMesh.rotation.x = -Math.PI / 2;
  shMesh.position.y = 0.04;
  root.add(shMesh);

  return { root, legL, legR, armL, armR, scarfSegs, lanternHaloMat, lantern };
}

export function createCharacter(scene, startX, startZ) {
  const model = buildExplorerModel();
  const y0 = getSurfaceHeight(startX, startZ);
  model.root.position.set(startX, y0, startZ);
  scene.add(model.root);

  const state = {
    mesh: model.root,
    pos: new THREE.Vector3(startX, y0, startZ),
    lastSafePos: new THREE.Vector3(startX, y0, startZ),
    vel: new THREE.Vector3(),
    yaw: 2.2,
    onGround: true,
    stamina: 100,
    maxStamina: 100,
    staminaRegen: 26,
    speed: 0,
    walkPhase: 0,
    windBoostTimer: 0,
    lanternRaise: 0,
    active: true,

    setVisible(v) {
      model.root.visible = v;
      state.active = v;
    },

    setPosition(x, z, yaw = state.yaw, unlockedPassages = {}) {
      const y = getSurfaceHeight(x, z, unlockedPassages);
      state.pos.set(x, y, z);
      if (y >= WATER_LEVEL + 0.25) state.lastSafePos.set(x, y, z);
      state.vel.set(0, 0, 0);
      state.yaw = yaw;
      state.onGround = true;
      model.root.position.copy(state.pos);
      model.root.rotation.y = yaw;
    },

    applyWindBoost() {
      state.windBoostTimer = 2.4;
      state.stamina = state.maxStamina;
    },

    update(dt, time, input, cameraYaw, capacityMultiplier = 1.0, unlockedPassages = {}) {
      // Relic +12% capacity & regen scaling actually applied to physics!
      const prevMax = state.maxStamina;
      state.maxStamina = Math.round(100 * capacityMultiplier);
      state.staminaRegen = 26 * capacityMultiplier;
      if (state.maxStamina > prevMax) {
        state.stamina = Math.min(state.maxStamina, state.stamina + (state.maxStamina - prevMax));
      }

      if (state.windBoostTimer > 0) state.windBoostTimer = Math.max(0, state.windBoostTimer - dt);

      if (!state.active) return;

      let moveF = 0;
      let moveR = 0;
      if (input.isDown('KeyW') || input.isDown('ArrowUp')) moveF += 1;
      if (input.isDown('KeyS') || input.isDown('ArrowDown')) moveF -= 1;
      // FIXED A/D DIRECTION: right = fwd × up = (-cos(yaw), sin(yaw)) points screen-right.
      if (input.isDown('KeyD') || input.isDown('ArrowRight')) moveR += 1;
      if (input.isDown('KeyA') || input.isDown('ArrowLeft')) moveR -= 1;

      const moving = moveF !== 0 || moveR !== 0;
      const wantsSprint = (input.isDown('ShiftLeft') || input.isDown('ShiftRight')) && moving && state.stamina > 2;
      if (wantsSprint) {
        state.stamina = Math.max(0, state.stamina - 24 * dt);
      } else {
        state.stamina = Math.min(state.maxStamina, state.stamina + state.staminaRegen * dt);
      }

      const boostMult = state.windBoostTimer > 0 ? 1.48 : 1.0;
      const baseSpeed = (wantsSprint ? 15.6 : 9.4) * boostMult;

      if (moving) {
        const fx = Math.sin(cameraYaw);
        const fz = Math.cos(cameraYaw);
        const rx = -Math.cos(cameraYaw);
        const rz = Math.sin(cameraYaw);
        let dx = fx * moveF + rx * moveR;
        let dz = fz * moveF + rz * moveR;
        const len = Math.hypot(dx, dz) || 1;
        dx /= len;
        dz /= len;

        const targetVelX = dx * baseSpeed;
        const targetVelZ = dz * baseSpeed;
        const accel = state.onGround ? 14 : 6;
        state.vel.x += (targetVelX - state.vel.x) * Math.min(1, accel * dt);
        state.vel.z += (targetVelZ - state.vel.z) * Math.min(1, accel * dt);

        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - state.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        state.yaw += diff * Math.min(1, 12 * dt);
      } else {
        const damp = Math.exp(-(state.onGround ? 13 : 2) * dt);
        state.vel.x *= damp;
        state.vel.z *= damp;
      }

      if (input.consumePress('Space') && state.onGround) {
        state.vel.y = 11.4;
        state.onGround = false;
      }
      state.vel.y -= 28.0 * dt;

      let nx = state.pos.x + state.vel.x * dt;
      let nz = state.pos.z + state.vel.z * dt;

      // Clamp world radius.
      const rad = Math.hypot(nx, nz);
      if (rad > WORLD_RADIUS - 12) {
        const s = (WORLD_RADIUS - 12) / rad;
        nx *= s;
        nz *= s;
      }

      // Gentle parapet containment while walking on Aqueduct deck so player never slips into canyon.
      const onAqueductNow =
        state.pos.x >= AQUEDUCT_X_MIN - 1 &&
        state.pos.x <= AQUEDUCT_X_MAX + 1 &&
        Math.abs(state.pos.z - AQUEDUCT_Z) <= AQUEDUCT_HALF_W + 0.2;
      if (onAqueductNow && nx >= AQUEDUCT_X_MIN - 1 && nx <= AQUEDUCT_X_MAX + 1) {
        nz = Math.max(AQUEDUCT_Z - AQUEDUCT_HALF_W + 0.65, Math.min(AQUEDUCT_Z + AQUEDUCT_HALF_W - 0.65, nz));
      }

      // Block wading into deep river water while allowing Tidal Ford stepping causeway cleanly!
      const nextGround = getSurfaceHeight(nx, nz, unlockedPassages);
      if (nextGround < WATER_LEVEL - 0.35 && state.pos.y <= WATER_LEVEL + 0.6) {
        nx = state.pos.x;
        nz = state.pos.z;
        state.vel.x *= 0.2;
        state.vel.z *= 0.2;
      }

      const groundY = getSurfaceHeight(nx, nz, unlockedPassages);
      state.pos.x = nx;
      state.pos.z = nz;
      state.pos.y += state.vel.y * dt;

      let rescued = false;
      if (state.pos.y <= groundY) {
        if (groundY < WATER_LEVEL - 0.15) {
          // Rescued cleanly back to last safe bank so jumping off Tidal Ford NEVER traps player underwater!
          state.pos.copy(state.lastSafePos);
          state.vel.set(0, 0, 0);
          state.onGround = true;
          rescued = true;
        } else {
          state.pos.y = groundY;
          state.vel.y = 0;
          state.onGround = true;
          if (groundY >= WATER_LEVEL + 0.25) state.lastSafePos.copy(state.pos);
        }
      } else if (state.pos.y < WATER_LEVEL - 0.15) {
        state.pos.copy(state.lastSafePos);
        state.vel.set(0, 0, 0);
        state.onGround = true;
        rescued = true;
      }

      state.speed = Math.hypot(state.vel.x, state.vel.z);
      model.root.position.copy(state.pos);
      model.root.rotation.y = state.yaw;

      state.animatePose(time, dt);
      return rescued;
    },

    animatePose(time, dt = 0.016) {
      // Limb swing & breathing animation
      const speedNorm = Math.min(1, state.speed / 12);
      if (state.speed > 0.6 && state.onGround) {
        state.walkPhase += dt * (4.8 + state.speed * 0.55);
      }
      const swing = Math.sin(state.walkPhase) * 0.62 * speedNorm;
      model.legL.rotation.x = swing;
      model.legR.rotation.x = -swing;
      model.armL.rotation.x = -swing * 0.85;

      // Raise right lantern arm cleanly when celebrating/lighting a beacon!
      if (state.lanternRaise > 0.01) {
        const targetRaise = -2.35 * state.lanternRaise;
        model.armR.rotation.x = targetRaise;
        model.armR.rotation.z = -0.22 * state.lanternRaise;
        model.lantern.rotation.x = 2.1 * state.lanternRaise;
        model.lanternHaloMat.opacity = (0.48 + Math.sin(time * 5.0) * 0.14) * state.lanternRaise;
      } else {
        model.armR.rotation.x = swing * 0.72;
        model.armR.rotation.z = 0;
        model.lantern.rotation.x = 0;
        model.lanternHaloMat.opacity = 0;
      }

      // Dynamic wind-swept red scarf streaming clearly across the explorer's silhouette!
      const windStr = 0.42 + speedNorm * 0.36;
      for (let i = 0; i < model.scarfSegs.length; i++) {
        const seg = model.scarfSegs[i];
        seg.rotation.y = (i === 0 ? 0.55 : 0.08) + Math.sin(time * 5.6 - i * 0.9) * 0.24 * windStr;
        seg.rotation.x = -0.1 + Math.cos(time * 4.4 - i * 1.1) * 0.14 * windStr;
      }
    },
  };

  return state;
}
