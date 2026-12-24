import * as THREE from 'three';
import { getSurfaceHeight } from './terrain.js';

export function createCameraRig(camera) {
  const state = {
    yaw: 2.15,
    pitch: 0.24,
    distance: 11.5,
    currentPos: new THREE.Vector3(-365, 56, 305),
    currentLook: new THREE.Vector3(-350, 48, 290),
    overrideShot: false,

    setAngles(yaw, pitch, distance) {
      state.yaw = yaw;
      state.pitch = Math.max(-0.18, Math.min(1.05, pitch));
      state.distance = Math.max(5.5, Math.min(34, distance));
    },

    snapToTarget(targetPos) {
      const horiz = Math.cos(state.pitch) * state.distance;
      const vert = Math.sin(state.pitch) * state.distance;
      const cx = targetPos.x - Math.sin(state.yaw) * horiz;
      const cz = targetPos.z - Math.cos(state.yaw) * horiz;
      const minY = getSurfaceHeight(cx, cz) + 1.8;
      const cy = Math.max(minY, targetPos.y + 2.2 + vert);
      state.currentPos.set(cx, cy, cz);
      state.currentLook.set(targetPos.x, targetPos.y + 2.0, targetPos.z);
      camera.position.copy(state.currentPos);
      camera.lookAt(state.currentLook);
    },

    setShotFraming(camPos, lookAtPos, fov = 56) {
      state.overrideShot = true;
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.position.set(camPos[0], camPos[1], camPos[2]);
      camera.lookAt(lookAtPos[0], lookAtPos[1], lookAtPos[2]);
    },

    update(dt, input, targetPos, targetYaw, inRover, roverSpeed) {
      if (state.overrideShot) return;

      if (input.lookDeltaX !== 0 || input.lookDeltaY !== 0) {
        state.yaw -= input.lookDeltaX * 0.0045;
        state.pitch = Math.max(-0.15, Math.min(0.95, state.pitch + input.lookDeltaY * 0.0038));
      } else if (inRover && Math.abs(roverSpeed) > 3) {
        // Gentle trailing align behind rover when driving without manual drag
        let diff = targetYaw - state.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        state.yaw += diff * Math.min(1, dt * 1.9);
      }

      if (input.wheelDelta !== 0) {
        state.distance = Math.max(6, Math.min(30, state.distance + input.wheelDelta * 0.012));
      }

      const desiredDist = inRover ? Math.max(state.distance, 12.5) + Math.min(4.5, Math.abs(roverSpeed) * 0.08) : state.distance;
      const horiz = Math.cos(state.pitch) * desiredDist;
      const vert = Math.sin(state.pitch) * desiredDist;

      const idealX = targetPos.x - Math.sin(state.yaw) * horiz;
      const idealZ = targetPos.z - Math.cos(state.yaw) * horiz;
      const groundAtCam = getSurfaceHeight(idealX, idealZ) + 2.0;
      const idealY = Math.max(groundAtCam, targetPos.y + 2.1 + vert);

      const smooth = 1 - Math.exp(-8.5 * dt);
      state.currentPos.lerp(new THREE.Vector3(idealX, idealY, idealZ), smooth);

      const lookAhead = inRover ? 4.5 : 2.2;
      const idealLook = new THREE.Vector3(
        targetPos.x + Math.sin(state.yaw) * lookAhead,
        targetPos.y + (inRover ? 1.8 : 1.7),
        targetPos.z + Math.cos(state.yaw) * lookAhead
      );
      state.currentLook.lerp(idealLook, smooth);

      const targetFov = inRover ? 56 + Math.min(10, Math.abs(roverSpeed) * 0.22) : 54;
      if (Math.abs(camera.fov - targetFov) > 0.1) {
        camera.fov += (targetFov - camera.fov) * smooth;
        camera.updateProjectionMatrix();
      }

      camera.position.copy(state.currentPos);
      camera.lookAt(state.currentLook);
    },
  };

  return state;
}
