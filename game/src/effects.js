import * as THREE from 'three';
import { COLORS } from './config.js';
import { getSurfaceHeight } from './terrain.js';

export function createEffects(scene) {
  // 1. Pooled Dust / Spark Particles
  const poolSize = 180;
  const particleGeo = new THREE.SphereGeometry(0.45, 6, 6);
  const particles = [];
  for (let i = 0; i < poolSize; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe6c8a4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(particleGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    particles.push({
      mesh,
      mat,
      vel: new THREE.Vector3(),
      life: 0,
      maxLife: 1,
      startScale: 1,
      endScale: 2,
    });
  }

  let cursor = 0;
  function spawnParticle(x, y, z, vx, vy, vz, colorHex, startScale, endScale, life) {
    const p = particles[cursor];
    cursor = (cursor + 1) % poolSize;
    p.mesh.position.set(x, y, z);
    p.mesh.visible = true;
    p.mesh.scale.setScalar(startScale);
    p.mat.color.setHex(colorHex);
    p.mat.opacity = 0.72;
    p.vel.set(vx, vy, vz);
    p.life = life;
    p.maxLife = life;
    p.startScale = startScale;
    p.endScale = endScale;
  }

  // 2. 3D Glowing Route Guide Motes
  const maxRouteMotes = 110;
  const moteGeo = new THREE.OctahedronGeometry(0.55, 0);
  const moteMat = new THREE.MeshBasicMaterial({
    color: COLORS.routeTeal,
    transparent: true,
    opacity: 0.85,
  });
  const moteMesh = new THREE.InstancedMesh(moteGeo, moteMat, maxRouteMotes);
  moteMesh.frustumCulled = false;
  scene.add(moteMesh);
  const dummy = new THREE.Object3D();

  return {
    spawnDust(x, y, z, intensity = 1) {
      spawnParticle(
        x + (Math.random() - 0.5) * 0.8,
        y + 0.3,
        z + (Math.random() - 0.5) * 0.8,
        (Math.random() - 0.5) * 2.2,
        1.2 + Math.random() * 1.4 * intensity,
        (Math.random() - 0.5) * 2.2,
        0xe5c49b,
        0.55 * intensity,
        2.1 * intensity,
        0.65 + Math.random() * 0.35
      );
    },

    spawnBurst(x, y, z, colorHex = COLORS.beaconGold, count = 28) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 4 + Math.random() * 8;
        spawnParticle(
          x,
          y + 2,
          z,
          Math.cos(a) * spd,
          6 + Math.random() * 10,
          Math.sin(a) * spd,
          colorHex,
          0.6,
          0.1,
          0.9 + Math.random() * 0.6
        );
      }
    },

    update(dt, time, routePoints) {
      for (let i = 0; i < poolSize; i++) {
        const p = particles[i];
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
          continue;
        }
        const t = 1 - p.life / p.maxLife;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.vel.y += 0.6 * dt;
        const sc = p.startScale + (p.endScale - p.startScale) * t;
        p.mesh.scale.setScalar(sc);
        p.mat.opacity = 0.72 * (1 - t);
      }

      if (routePoints && routePoints.length > 1) {
        const stride = Math.max(1, Math.ceil(routePoints.length / maxRouteMotes));
        let count = 0;
        for (let i = 1; i < routePoints.length && count < maxRouteMotes; i += stride) {
          const [rx, rz] = routePoints[i];
          const ry = getSurfaceHeight(rx, rz) + 1.15 + Math.sin(time * 3 + i * 0.4) * 0.22;
          dummy.position.set(rx, ry, rz);
          const pulse = 0.78 + Math.sin(time * 4 - i * 0.35) * 0.22;
          dummy.scale.set(pulse, pulse * 1.25, pulse);
          dummy.rotation.y = time * 1.5 + i * 0.2;
          dummy.updateMatrix();
          moteMesh.setMatrixAt(count++, dummy.matrix);
        }
        moteMesh.count = count;
        moteMesh.instanceMatrix.needsUpdate = true;
      } else {
        moteMesh.count = 0;
      }
    },
  };
}
