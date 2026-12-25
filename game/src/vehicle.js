import * as THREE from 'three';
import { ROVER_PHYSICS, WATER_LEVEL, WORLD_HALF } from './config.js';
import { getSurfaceHeight, terrainNormal } from './terrain.js';

export function createVehicle(scene) {
  const root = new THREE.Group();
  const bodyRig = new THREE.Group();
  root.add(bodyRig);

  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xe26e44, roughness: 0.42, metalness: 0.18 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf2e8d4, roughness: 0.52 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2c323b, roughness: 0.6, metalness: 0.45 });

  // Photovoltaic solar-grid roof texture
  const solarCanvas = document.createElement('canvas');
  solarCanvas.width = 128;
  solarCanvas.height = 128;
  const sctx = solarCanvas.getContext('2d');
  sctx.fillStyle = '#184b86';
  sctx.fillRect(0, 0, 128, 128);
  sctx.strokeStyle = '#6fe3f2';
  sctx.lineWidth = 3;
  for (let g = 16; g < 128; g += 32) {
    sctx.beginPath();
    sctx.moveTo(g, 0);
    sctx.lineTo(g, 128);
    sctx.moveTo(0, g);
    sctx.lineTo(128, g);
    sctx.stroke();
  }
  sctx.strokeStyle = '#c8eef7';
  sctx.lineWidth = 4;
  sctx.strokeRect(4, 4, 120, 120);
  const solarTex = new THREE.CanvasTexture(solarCanvas);
  const solarMat = new THREE.MeshStandardMaterial({
    map: solarTex,
    roughness: 0.22,
    metalness: 0.55,
    emissive: 0x164a7a,
    emissiveIntensity: 0.35,
  });
  const cyanMat = new THREE.MeshStandardMaterial({
    color: 0x56f0e0,
    emissive: 0x27cbbd,
    emissiveIntensity: 1.5,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd0c6b4, roughness: 0.4, metalness: 0.5 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffd277, emissiveIntensity: 1.9 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff4c3b, emissive: 0xff3b29, emissiveIntensity: 1.4 });

  // Lower chassis tub & hood
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.56, 3.45), creamMat);
  chassis.position.set(0, 0.85, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyRig.add(chassis);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.44, 1.15), orangeMat);
  nose.position.set(0, 1.06, 1.12);
  nose.castShadow = true;
  bodyRig.add(nose);

  const sideStripeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 2.2), orangeMat);
  sideStripeL.position.set(-0.98, 0.96, -0.35);
  const sideStripeR = sideStripeL.clone();
  sideStripeR.position.x = 0.98;
  bodyRig.add(sideStripeL, sideStripeR);

  // Bumper & Headlights
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.24, 0.24), frameMat);
  bumper.position.set(0, 0.72, 1.8);
  bodyRig.add(bumper);

  for (const sx of [-0.68, 0.68]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 10), headMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(sx, 1.06, 1.72);
    bodyRig.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.1), tailMat);
    tl.position.set(sx, 1.02, -1.73);
    bodyRig.add(tl);
  }

  // Roll cage & Solar Canopy Roof
  const postPositions = [
    [-0.86, 1.56, 0.65],
    [0.86, 1.56, 0.65],
    [-0.86, 1.56, -1.1],
    [0.86, 1.56, -1.1],
  ];
  for (const [px, py, pz] of postPositions) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 6), frameMat);
    post.position.set(px, py, pz);
    post.castShadow = true;
    bodyRig.add(post);
  }
  const roofFrame = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.1, 1.95), frameMat);
  roofFrame.position.set(0, 2.12, -0.22);
  roofFrame.castShadow = true;
  bodyRig.add(roofFrame);

  const solarPanel = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.09, 1.8), solarMat);
  solarPanel.position.set(0, 2.19, -0.22);
  bodyRig.add(solarPanel);

  // Roof expedition light bar & rear dual cyan solar canisters
  for (const lx of [-0.55, 0, 0.55]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 8), headMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(lx, 2.26, 0.72);
    bodyRig.add(pod);
  }
  for (const cx of [-0.62, 0.62]) {
    const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.62, 8), cyanMat);
    cell.position.set(cx, 1.38, -1.56);
    bodyRig.add(cell);
  }

  // Seats & Steering Wheel
  const seatL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.66, 0.56), frameMat);
  seatL.position.set(-0.42, 1.32, -0.28);
  const seatR = seatL.clone();
  seatR.position.x = 0.42;
  bodyRig.add(seatL, seatR);

  // Driver figure visible only when occupied
  const driverGroup = new THREE.Group();
  driverGroup.position.set(-0.42, 1.28, -0.18);
  const drvBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.62, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x2f8c8a, roughness: 0.72 })
  );
  drvBody.position.set(0, 0.25, 0);
  const drvHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.34, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xe2b38c, roughness: 0.75 })
  );
  drvHead.position.set(0, 0.72, 0);
  const drvHat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.42, 0.06, 10),
    new THREE.MeshStandardMaterial({ color: 0xe6d3ae, roughness: 0.8 })
  );
  drvHat.position.set(0, 0.9, 0);
  driverGroup.add(drvBody, drvHead, drvHat);
  driverGroup.visible = false;
  bodyRig.add(driverGroup);

  // Rear spare tire
  const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.32, 12), tireMat);
  spare.rotation.x = Math.PI / 2;
  spare.position.set(0, 1.28, -1.78);
  bodyRig.add(spare);

  // 4 Articulated Wheels
  const wheelGeo = new THREE.CylinderGeometry(ROVER_PHYSICS.wheelRadius, ROVER_PHYSICS.wheelRadius, 0.38, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.42, 8);
  hubGeo.rotateZ(Math.PI / 2);

  function makeWheel(x, z) {
    const pivot = new THREE.Group();
    pivot.position.set(x, ROVER_PHYSICS.wheelRadius, z);
    const spin = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, rimMat);
    spin.add(tire, hub);
    pivot.add(spin);
    root.add(pivot);
    return { pivot, spin };
  }

  const wheelFL = makeWheel(-1.06, 1.15);
  const wheelFR = makeWheel(1.06, 1.15);
  const wheelRL = makeWheel(-1.06, -1.15);
  const wheelRR = makeWheel(1.06, -1.15);

  scene.add(root);

  const upVec = new THREE.Vector3(0, 1, 0);
  const targetQuat = new THREE.Quaternion();
  const yawQuat = new THREE.Quaternion();
  const slopeQuat = new THREE.Quaternion();

  const state = {
    mesh: root,
    pos: new THREE.Vector3(-348, getSurfaceHeight(-348, 304), 304),
    yaw: 2.15,
    speed: 0,
    steerAngle: 0,
    boost: ROVER_PHYSICS.maxBoost,
    boosting: false,
    occupied: false,
    wheelRoll: 0,

    setPose(x, z, yaw) {
      state.pos.set(x, getSurfaceHeight(x, z), z);
      state.yaw = yaw;
      state.speed = 0;
      state.steerAngle = 0;
      root.position.copy(state.pos);
      const n = terrainNormal(x, z);
      slopeQuat.setFromUnitVectors(upVec, n);
      yawQuat.setFromAxisAngle(upVec, yaw);
      root.quaternion.copy(slopeQuat).multiply(yawQuat);
    },

    setOccupied(val) {
      state.occupied = val;
      driverGroup.visible = val;
    },

    update(dt, input) {
      if (state.occupied) {
        let throttle = 0;
        let steer = 0;
        if (input.isDown('KeyW') || input.isDown('ArrowUp')) throttle += 1;
        if (input.isDown('KeyS') || input.isDown('ArrowDown')) throttle -= 1;
        if (input.isDown('KeyA') || input.isDown('ArrowLeft')) steer += 1;
        if (input.isDown('KeyD') || input.isDown('ArrowRight')) steer -= 1;

        const wantBoost = (input.isDown('ShiftLeft') || input.isDown('ShiftRight')) && throttle > 0 && state.boost > 5;
        state.boosting = wantBoost;
        if (wantBoost) {
          state.boost = Math.max(0, state.boost - ROVER_PHYSICS.boostDrain * dt);
        } else {
          state.boost = Math.min(ROVER_PHYSICS.maxBoost, state.boost + ROVER_PHYSICS.boostRegen * dt);
        }

        const topSpeed = wantBoost ? ROVER_PHYSICS.boostSpeed : ROVER_PHYSICS.maxSpeed;
        const handbrake = input.isDown('Space');

        if (handbrake) {
          state.speed *= Math.max(0, 1 - dt * 6);
        } else if (throttle > 0) {
          state.speed = Math.min(topSpeed, state.speed + ROVER_PHYSICS.accel * (wantBoost ? 1.55 : 1) * dt);
        } else if (throttle < 0) {
          if (state.speed > 0) {
            state.speed = Math.max(0, state.speed - ROVER_PHYSICS.brake * dt);
          } else {
            state.speed = Math.max(-ROVER_PHYSICS.reverseSpeed, state.speed - ROVER_PHYSICS.accel * 0.7 * dt);
          }
        } else {
          const drop = ROVER_PHYSICS.drag * dt;
          if (Math.abs(state.speed) <= drop) state.speed = 0;
          else state.speed -= Math.sign(state.speed) * drop;
        }

        const targetSteer = steer * 0.44;
        state.steerAngle += (targetSteer - state.steerAngle) * Math.min(1, dt * 10);

        const speedFactor = Math.min(1, Math.abs(state.speed) / 8);
        const dirSign = state.speed >= -0.2 ? 1 : -1;
        state.yaw += steer * ROVER_PHYSICS.steerRate * speedFactor * dirSign * dt * (handbrake ? 1.35 : 1);
      } else {
        state.boosting = false;
        state.boost = Math.min(ROVER_PHYSICS.maxBoost, state.boost + ROVER_PHYSICS.boostRegen * dt);
        state.speed *= Math.max(0, 1 - dt * 4.5);
        if (Math.abs(state.speed) < 0.05) state.speed = 0;
        state.steerAngle *= 0.9;
      }

      if (Math.abs(state.speed) > 0.02) {
        const fwdX = Math.sin(state.yaw);
        const fwdZ = Math.cos(state.yaw);
        const nextX = Math.max(-WORLD_HALF + 65, Math.min(WORLD_HALF - 65, state.pos.x + fwdX * state.speed * dt));
        const nextZ = Math.max(-WORLD_HALF + 65, Math.min(WORLD_HALF - 65, state.pos.z + fwdZ * state.speed * dt));
        const nextSurf = getSurfaceHeight(nextX, nextZ);

        if (nextSurf < WATER_LEVEL - 1.0) {
          state.speed *= -0.25;
        } else {
          state.pos.x = nextX;
          state.pos.z = nextZ;
        }
      }

      const surfY = getSurfaceHeight(state.pos.x, state.pos.z);
      state.pos.y += (surfY - state.pos.y) * Math.min(1, dt * 18);
      root.position.copy(state.pos);

      const n = terrainNormal(state.pos.x, state.pos.z);
      slopeQuat.setFromUnitVectors(upVec, n);
      yawQuat.setFromAxisAngle(upVec, state.yaw);
      targetQuat.copy(slopeQuat).multiply(yawQuat);
      root.quaternion.slerp(targetQuat, Math.min(1, dt * 10));

      // Suspension body lean & wheel spin
      bodyRig.rotation.z = -state.steerAngle * Math.min(1, Math.abs(state.speed) / 22) * 0.16;
      bodyRig.rotation.x = state.boosting ? -0.045 : 0;

      state.wheelRoll += (state.speed * dt) / ROVER_PHYSICS.wheelRadius;
      wheelFL.pivot.rotation.y = state.steerAngle;
      wheelFR.pivot.rotation.y = state.steerAngle;
      for (const w of [wheelFL, wheelFR, wheelRL, wheelRR]) {
        w.spin.rotation.x = state.wheelRoll;
      }
    },
  };

  state.setPose(state.pos.x, state.pos.z, state.yaw);
  return state;
}
