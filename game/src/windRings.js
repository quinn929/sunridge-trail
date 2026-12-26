import * as THREE from 'three';
import { WIND_RINGS, AQUEDUCT_DECK_Y, AQUEDUCT_X_MIN, AQUEDUCT_X_MAX, AQUEDUCT_Z } from './config.js';
import { getTerrainHeight } from './terrain.js';

function getRingBaseY(def) {
  const onAqueduct = Math.abs(def.z - AQUEDUCT_Z) <= 5.5 && def.x >= AQUEDUCT_X_MIN && def.x <= AQUEDUCT_X_MAX;
  return onAqueduct ? AQUEDUCT_DECK_Y : getTerrainHeight(def.x, def.z);
}

export function createWindRings(scene) {
  const group = new THREE.Group();
  const rings = [];

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe6d8bd, roughness: 0.78, metalness: 0.05 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xc28749, roughness: 0.42, metalness: 0.55 });
  const pylonMat = new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.85 });

  for (const def of WIND_RINGS) {
    const baseY = getRingBaseY(def);
    const holder = new THREE.Group();
    holder.position.set(def.x, baseY, def.z);
    holder.rotation.y = def.yaw;

    // Grounded stone plinth pads on left & right so the ring NEVER floats.
    const padGeo = new THREE.BoxGeometry(1.4, 0.9, 1.8);
    const postGeo = new THREE.CylinderGeometry(0.24, 0.34, def.yOffset + 0.6, 8);
    for (const side of [-1, 1]) {
      const pad = new THREE.Mesh(padGeo, stoneMat);
      pad.position.set(side * 4.5, 0.35, 0);
      pad.castShadow = true;
      pad.receiveShadow = true;
      holder.add(pad);

      const post = new THREE.Mesh(postGeo, pylonMat);
      post.position.set(side * 4.5, (def.yOffset + 0.6) * 0.5, 0);
      post.castShadow = true;
      holder.add(post);

      // Decorative pennant fin atop each support
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), bronzeMat);
      cap.position.set(side * 4.5, def.yOffset + 0.8, 0);
      holder.add(cap);
    }

    const ringPivot = new THREE.Group();
    ringPivot.position.set(0, def.yOffset + 1.0, 0);
    holder.add(ringPivot);

    // Outer bronze framing arch ring
    const frameRing = new THREE.Mesh(new THREE.TorusGeometry(4.45, 0.22, 10, 32), bronzeMat);
    frameRing.castShadow = true;
    ringPivot.add(frameRing);

    // Inner bright energy wind current ring
    const energyMat = new THREE.MeshBasicMaterial({
      color: 0x3ef2ff,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const energyRing = new THREE.Mesh(new THREE.TorusGeometry(3.92, 0.19, 10, 32), energyMat);
    ringPivot.add(energyRing);

    // Secondary golden ribbon halo spinning counter-phase
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xffd764,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(4.18, 0.09, 8, 32), haloMat);
    ringPivot.add(haloRing);

    // Rotating translucent wind vanes inside the rim for clear directionality
    const vaneGroup = new THREE.Group();
    const vaneMat = new THREE.MeshBasicMaterial({
      color: 0xaef9ff,
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const vane = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 4), vaneMat);
      vane.position.set(Math.cos(a) * 3.55, Math.sin(a) * 3.55, 0);
      vane.rotation.z = a + Math.PI / 2;
      vane.rotation.x = Math.PI * 0.18;
      vaneGroup.add(vane);
    }
    ringPivot.add(vaneGroup);

    group.add(holder);

    rings.push({
      id: def.id,
      label: def.label,
      x: def.x,
      y: baseY + def.yOffset + 1.0,
      baseY,
      z: def.z,
      yaw: def.yaw,
      boostSpeed: def.boostSpeed,
      maxCooldown: def.maxCooldown,
      cooldown: 0,
      pulse: 0,
      wasInside: false,
      triggerCount: 0,
      energyMat,
      haloMat,
      vaneGroup,
      ringPivot,
    });
  }

  scene.add(group);

  const readyColor = new THREE.Color(0x3ef2ff);
  const readyHalo = new THREE.Color(0xffd764);
  const flashColor = new THREE.Color(0x96ffff);
  const flashHalo = new THREE.Color(0xffe67a);
  const coolColor = new THREE.Color(0x7c8fa3);
  const coolHalo = new THREE.Color(0x4a5e78);

  // Shared crossing trigger used identically by BOTH live gameplay and ?shot=rover.
  function fireRing(r, onTrigger) {
    r.cooldown = r.maxCooldown;
    r.pulse = 1.0;
    r.wasInside = true;
    r.triggerCount += 1;
    r.energyMat.color.copy(flashColor);
    r.energyMat.opacity = 1.0;
    r.haloMat.color.copy(flashHalo);
    r.haloMat.opacity = 0.96;
    if (onTrigger) onTrigger(r);
  }

  return {
    update(dt, time, actorPos, onTrigger) {
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        if (r.cooldown > 0) r.cooldown = Math.max(0, r.cooldown - dt);
        if (r.pulse > 0) r.pulse = Math.max(0, r.pulse - dt * 1.15);

        const readyRatio = r.cooldown <= 0 ? 1 : 1 - r.cooldown / r.maxCooldown;
        const spinSpeed = r.pulse > 0.1 ? 4.2 : r.cooldown > 0 ? 0.5 : 2.1;
        r.vaneGroup.rotation.z = time * spinSpeed + i * 1.1;

        if (r.pulse > 0.05) {
          // Bright flash window immediately after triggering a crossing!
          r.energyMat.color.copy(readyColor).lerp(flashColor, r.pulse);
          r.energyMat.opacity = 0.88 + r.pulse * 0.12;
          r.haloMat.color.copy(readyHalo).lerp(flashHalo, r.pulse);
          r.haloMat.opacity = 0.72 + r.pulse * 0.24;
        } else if (r.cooldown <= 0) {
          r.energyMat.color.copy(readyColor);
          r.energyMat.opacity = 0.84 + Math.sin(time * 4.5 + i) * 0.12;
          r.haloMat.color.copy(readyHalo);
          r.haloMat.opacity = 0.6 + Math.sin(time * 3.8 + i) * 0.16;
        } else {
          r.energyMat.color.copy(coolColor).lerp(readyColor, readyRatio * 0.45);
          r.energyMat.opacity = 0.34 + readyRatio * 0.25;
          r.haloMat.color.copy(coolHalo).lerp(readyHalo, readyRatio * 0.3);
          r.haloMat.opacity = 0.18 + readyRatio * 0.18;
        }

        const scaleBoost = 1 + r.pulse * 0.16;
        r.ringPivot.scale.set(scaleBoost, scaleBoost, 1);

        if (actorPos) {
          const distXZ = Math.hypot(actorPos.x - r.x, actorPos.z - r.z);
          const dy = Math.abs((actorPos.y + 1.2) - r.y);
          const isInside = distXZ < 4.9 && dy < 4.6;
          const isOutside = distXZ > 6.4 || dy > 5.4;

          // Edge-triggered: only fire on a FRESH entry into the ring; never recharge while parked inside!
          if (isInside && !r.wasInside && r.cooldown <= 0) {
            fireRing(r, onTrigger);
          }
          if (isInside) r.wasInside = true;
          else if (isOutside) r.wasInside = false;
        }
      }
    },

    // Unified crossing animation/callback path used by both live gameplay and the ?shot=rover frame.
    triggerCrossing(ringId, onTrigger) {
      const r = rings.find((item) => item.id === ringId);
      if (!r) return null;
      fireRing(r, onTrigger);
      return r;
    },

    resetAll() {
      for (const r of rings) {
        r.cooldown = 0;
        r.pulse = 0;
        r.wasInside = false;
        r.triggerCount = 0;
      }
    },

    getStates() {
      return rings.map((r) => ({
        id: r.id,
        label: r.label,
        x: r.x,
        y: Number(r.y.toFixed(2)),
        z: r.z,
        cooldown: Number(r.cooldown.toFixed(2)),
        maxCooldown: r.maxCooldown,
        wasInside: r.wasInside,
        triggerCount: r.triggerCount,
      }));
    },
  };
}
