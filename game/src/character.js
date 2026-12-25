import * as THREE from 'three';
import { PLAYER_PHYSICS, WATER_LEVEL, WORLD_HALF } from './config.js';
import { getSurfaceHeight } from './terrain.js';

export function createCharacter(scene) {
  const root = new THREE.Group();

  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x2f8c8a, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x3b3835, roughness: 0.85 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x4d3121, roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe2b38c, roughness: 0.75 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0xe6d3ae, roughness: 0.8 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xdf6e46, roughness: 0.75 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0xb8844c, roughness: 0.82 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe49c,
    emissive: 0xffab3d,
    emissiveIntensity: 1.5,
  });

  // Legs
  const legGeo = new THREE.BoxGeometry(0.24, 0.72, 0.24);
  legGeo.translate(0, -0.36, 0);
  const legL = new THREE.Mesh(legGeo, pantsMat);
  legL.position.set(-0.16, 0.82, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(legGeo, pantsMat);
  legR.position.set(0.16, 0.82, 0);
  legR.castShadow = true;

  const bootGeo = new THREE.BoxGeometry(0.26, 0.22, 0.34);
  const bootL = new THREE.Mesh(bootGeo, bootMat);
  bootL.position.set(0, -0.71, 0.05);
  legL.add(bootL);
  const bootR = new THREE.Mesh(bootGeo, bootMat);
  bootR.position.set(0, -0.71, 0.05);
  legR.add(bootR);

  // Torso & Backpack
  const torso = new THREE.Group();
  torso.position.set(0, 0.84, 0);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.76, 0.36), jacketMat);
  chest.position.set(0, 0.38, 0);
  chest.castShadow = true;
  torso.add(chest);

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.58, 0.26), packMat);
  pack.position.set(0, 0.42, -0.28);
  pack.castShadow = true;
  torso.add(pack);

  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.52, 8), scarfMat);
  roll.rotation.z = Math.PI / 2;
  roll.position.set(0, 0.74, -0.28);
  torso.add(roll);

  const packLantern = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), lanternMat);
  packLantern.position.set(0.22, 0.2, -0.36);
  torso.add(packLantern);

  // Scarf / Explorer Cape
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.06), scarfMat);
  scarfTail.position.set(0, 0.44, -0.24);
  scarfTail.rotation.x = 0.28;
  torso.add(scarfTail);

  const shoulderL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), jacketMat);
  shoulderL.position.set(-0.36, 0.68, 0);
  const shoulderR = shoulderL.clone();
  shoulderR.position.x = 0.36;
  torso.add(shoulderL, shoulderR);

  // Arms
  const armGeo = new THREE.BoxGeometry(0.2, 0.64, 0.2);
  armGeo.translate(0, -0.28, 0);
  const armL = new THREE.Mesh(armGeo, jacketMat);
  armL.position.set(-0.42, 0.68, 0);
  armL.castShadow = true;
  const armR = new THREE.Mesh(armGeo, jacketMat);
  armR.position.set(0.42, 0.68, 0);
  armR.castShadow = true;
  torso.add(armL, armR);

  // Head & Explorer Hat
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.88, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), skinMat);
  head.position.set(0, 0.16, 0);
  head.castShadow = true;
  headGroup.add(head);

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.06, 12), hatMat);
  brim.position.set(0, 0.34, 0);
  brim.castShadow = true;
  headGroup.add(brim);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.22, 10), hatMat);
  crown.position.set(0, 0.46, 0);
  crown.castShadow = true;
  headGroup.add(crown);
  torso.add(headGroup);

  root.add(legL, legR, torso);
  scene.add(root);

  const state = {
    mesh: root,
    pos: new THREE.Vector3(-354, getSurfaceHeight(-354, 294), 294),
    vel: new THREE.Vector3(),
    yaw: 2.15,
    onGround: true,
    stamina: PLAYER_PHYSICS.maxStamina,
    speed: 0,
    sprinting: false,
    gaitPhase: 0,
    visible: true,

    setPose(x, z, yaw) {
      const y = getSurfaceHeight(x, z);
      state.pos.set(x, y, z);
      state.vel.set(0, 0, 0);
      state.yaw = yaw;
      state.onGround = true;
      root.position.copy(state.pos);
      root.rotation.y = yaw;
    },

    update(dt, input, cameraYaw, roverPos) {
      if (!state.visible) return;

      let moveF = 0;
      let moveR = 0;
      if (input.isDown('KeyW') || input.isDown('ArrowUp')) moveF += 1;
      if (input.isDown('KeyS') || input.isDown('ArrowDown')) moveF -= 1;
      if (input.isDown('KeyD') || input.isDown('ArrowRight')) moveR -= 1;
      if (input.isDown('KeyA') || input.isDown('ArrowLeft')) moveR += 1;

      const moving = moveF !== 0 || moveR !== 0;
      const wantSprint = (input.isDown('ShiftLeft') || input.isDown('ShiftRight')) && moving && state.stamina > 4;
      state.sprinting = wantSprint;

      if (wantSprint) {
        state.stamina = Math.max(0, state.stamina - PLAYER_PHYSICS.staminaDrain * dt);
      } else {
        state.stamina = Math.min(PLAYER_PHYSICS.maxStamina, state.stamina + PLAYER_PHYSICS.staminaRegen * dt);
      }

      const maxSpd = wantSprint ? PLAYER_PHYSICS.sprintSpeed : PLAYER_PHYSICS.walkSpeed;
      const fwdX = Math.sin(cameraYaw);
      const fwdZ = Math.cos(cameraYaw);
      const rightX = -Math.cos(cameraYaw);
      const rightZ = Math.sin(cameraYaw);

      let dirX = fwdX * moveF + rightX * moveR;
      let dirZ = fwdZ * moveF + rightZ * moveR;
      const len = Math.hypot(dirX, dirZ);
      if (len > 0.001) {
        dirX /= len;
        dirZ /= len;
        const targetYaw = Math.atan2(dirX, dirZ);
        let diff = targetYaw - state.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        state.yaw += diff * Math.min(1, dt * 11);
      }

      const targetVx = len > 0.001 ? dirX * maxSpd : 0;
      const targetVz = len > 0.001 ? dirZ * maxSpd : 0;
      const accel = state.onGround ? 14 : 5;
      state.vel.x += (targetVx - state.vel.x) * Math.min(1, dt * accel);
      state.vel.z += (targetVz - state.vel.z) * Math.min(1, dt * accel);

      if (state.onGround && input.consumePress('Space')) {
        state.vel.y = PLAYER_PHYSICS.jumpSpeed;
        state.onGround = false;
      }

      state.vel.y -= PLAYER_PHYSICS.gravity * dt;

      const nextX = Math.max(-WORLD_HALF + 60, Math.min(WORLD_HALF - 60, state.pos.x + state.vel.x * dt));
      const nextZ = Math.max(-WORLD_HALF + 60, Math.min(WORLD_HALF - 60, state.pos.z + state.vel.z * dt));

      // Keep explorer out of deep ocean/river water
      const surf = getSurfaceHeight(nextX, nextZ);
      if (surf < WATER_LEVEL - 1.4) {
        state.vel.x *= -0.2;
        state.vel.z *= -0.2;
      } else {
        state.pos.x = nextX;
        state.pos.z = nextZ;
      }

      // Soft push around parked rover
      if (roverPos) {
        const dx = state.pos.x - roverPos.x;
        const dz = state.pos.z - roverPos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.001 && d < 2.2) {
          state.pos.x = roverPos.x + (dx / d) * 2.2;
          state.pos.z = roverPos.z + (dz / d) * 2.2;
        }
      }

      state.pos.y += state.vel.y * dt;
      const groundY = getSurfaceHeight(state.pos.x, state.pos.z);
      if (state.pos.y <= groundY) {
        state.pos.y = groundY;
        state.vel.y = 0;
        state.onGround = true;
      } else {
        state.onGround = false;
      }

      state.speed = Math.hypot(state.vel.x, state.vel.z);
      root.position.copy(state.pos);
      root.rotation.y = state.yaw;

      // Procedural gait animation
      if (state.speed > 0.6 && state.onGround) {
        state.gaitPhase += dt * (state.sprinting ? 14 : 9.5);
        const swing = Math.sin(state.gaitPhase) * (state.sprinting ? 0.72 : 0.48);
        legL.rotation.x = swing;
        legR.rotation.x = -swing;
        armL.rotation.x = -swing * 0.85;
        armR.rotation.x = swing * 0.85;
        torso.position.y = 0.84 + Math.abs(Math.cos(state.gaitPhase)) * 0.06;
        scarfTail.rotation.x = 0.35 + (state.sprinting ? 0.5 : 0.2) + Math.sin(state.gaitPhase * 2) * 0.1;
      } else if (!state.onGround) {
        legL.rotation.x = -0.35;
        legR.rotation.x = 0.25;
        armL.rotation.x = -0.6;
        armR.rotation.x = -0.6;
        scarfTail.rotation.x = 0.75;
      } else {
        legL.rotation.x *= 0.8;
        legR.rotation.x *= 0.8;
        armL.rotation.x *= 0.8;
        armR.rotation.x *= 0.8;
        torso.position.y = 0.84;
        scarfTail.rotation.x = 0.22;
      }
    },
  };

  root.position.copy(state.pos);
  root.rotation.y = state.yaw;
  return state;
}
