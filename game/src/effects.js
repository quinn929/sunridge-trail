import * as THREE from 'three';
import { getSurfaceHeight } from './terrain.js';

export function createEffects(scene) {
  // 1. Broad, tasteful glowing ground Navigation Ribbon + directional Chevron Arrows.
  const ribbonGroup = new THREE.Group();
  scene.add(ribbonGroup);

  const ribbonMat = new THREE.MeshBasicMaterial({
    color: 0xffd566,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ribbonCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const chevronMat = new THREE.MeshBasicMaterial({
    color: 0xffe488,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  let ribbonMesh = null;
  let coreMesh = null;
  const chevrons = [];
  let cachedRouteSig = '';

  function clearRibbon() {
    if (ribbonMesh) {
      ribbonGroup.remove(ribbonMesh);
      ribbonMesh.geometry.dispose();
      ribbonMesh = null;
    }
    if (coreMesh) {
      ribbonGroup.remove(coreMesh);
      coreMesh.geometry.dispose();
      coreMesh = null;
    }
    for (const c of chevrons) {
      ribbonGroup.remove(c.mesh);
    }
    chevrons.length = 0;
  }

  function buildRibbonMesh(points, width, yLift, unlockedPassages) {
    const pos = [];
    const idx = [];
    const hw = width * 0.5;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(points.length - 1, i + 1)];
      const tx = next.x - prev.x;
      const tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len;
      const nz = tx / len;
      const y = getSurfaceHeight(p.x, p.z, unlockedPassages) + yLift;
      pos.push(p.x - nx * hw, y, p.z - nz * hw);
      pos.push(p.x + nx * hw, y, p.z + nz * hw);
      if (i < points.length - 1) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2);
        idx.push(a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    return geo;
  }

  const chevGeo = new THREE.ConeGeometry(1.05, 2.2, 3);
  chevGeo.rotateX(Math.PI / 2);
  chevGeo.scale(1.1, 0.25, 1.0);

  function rebuildRouteRibbon(route, unlockedPassages) {
    clearRibbon();
    const rawPts = route?.active?.points;
    if (!rawPts || rawPts.length < 2) return;
    // Start ribbon slightly ahead of the player so it never draws a blunt stub between the Explorer's boots!
    const pts = rawPts.length > 3 ? rawPts.slice(1) : rawPts;

    const isFord = route.activeMode === 'ford';
    ribbonMat.color.setHex(isFord ? 0xff9b45 : 0x3ce4f0);
    chevronMat.color.setHex(isFord ? 0xffe07d : 0xffe785);

    ribbonMesh = new THREE.Mesh(buildRibbonMesh(pts, 1.85, 0.24, unlockedPassages), ribbonMat);
    coreMesh = new THREE.Mesh(buildRibbonMesh(pts, 0.52, 0.29, unlockedPassages), ribbonCoreMat);
    ribbonGroup.add(ribbonMesh, coreMesh);

    const step = Math.max(2, Math.floor(pts.length / 18));
    for (let i = 1; i < pts.length - 1; i += step) {
      const p = pts[i];
      const n = pts[Math.min(pts.length - 1, i + 1)];
      const yaw = Math.atan2(n.x - p.x, n.z - p.z);
      const mesh = new THREE.Mesh(chevGeo, chevronMat);
      mesh.position.set(p.x, getSurfaceHeight(p.x, p.z, unlockedPassages) + 0.56, p.z);
      mesh.rotation.y = yaw;
      ribbonGroup.add(mesh);
      chevrons.push({ mesh, idx: i });
    }
  }

  // 2. Dust puffs & wind-current speed streaks behind Rover.
  const dustPool = [];
  const dustGeo = new THREE.DodecahedronGeometry(0.45, 0);
  const dustMat = new THREE.MeshBasicMaterial({ color: 0xf2dfc0, transparent: true, opacity: 0.45, depthWrite: false });
  for (let i = 0; i < 36; i++) {
    const m = new THREE.Mesh(dustGeo, dustMat.clone());
    m.visible = false;
    scene.add(m);
    dustPool.push({ mesh: m, life: 0, maxLife: 1, vel: new THREE.Vector3() });
  }
  let dustCursor = 0;
  let dustAccum = 0;

  const windStreaks = [];
  const streakGeo = new THREE.BoxGeometry(0.11, 0.11, 4.6);
  const streakMat = new THREE.MeshBasicMaterial({
    color: 0x9cf8ff,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(streakGeo, streakMat.clone());
    m.visible = false;
    scene.add(m);
    windStreaks.push({ mesh: m, offset: new THREE.Vector3((Math.random() - 0.5) * 6.5, 1.0 + Math.random() * 2.8, (Math.random() - 0.5) * 6), phase: Math.random() * Math.PI * 2 });
  }

  // 3. Golden Beacon Light-Tide wave & embers!
  const waveMat = new THREE.MeshBasicMaterial({
    color: 0xffd564,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const waveMesh = new THREE.Mesh(new THREE.RingGeometry(1.0, 2.5, 40), waveMat);
  waveMesh.rotation.x = -Math.PI / 2;
  waveMesh.visible = false;
  scene.add(waveMesh);
  let waveLife = 0;

  const embers = [];
  const emberGeo = new THREE.OctahedronGeometry(0.28, 0);
  const emberMat = new THREE.MeshBasicMaterial({
    color: 0xffe488,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let i = 0; i < 42; i++) {
    const m = new THREE.Mesh(emberGeo, emberMat);
    m.visible = false;
    scene.add(m);
    embers.push({ mesh: m, angle: (i / 42) * Math.PI * 2, radius: 1.5 + (i % 7) * 1.1, speed: 2.5 + (i % 5) * 1.1, height: (i * 0.7) % 24 });
  }
  let emberOrigin = null;

  function spawnDust(x, y, z, vx = 0, vz = 0, color = 0xf2dfc0, size = 1.0) {
    const p = dustPool[dustCursor++ % dustPool.length];
    p.mesh.visible = true;
    p.mesh.position.set(x, y + 0.35, z);
    p.mesh.scale.setScalar(size);
    p.mesh.material.color.setHex(color);
    p.mesh.material.opacity = 0.52;
    p.vel.set(vx, 1.1 + Math.random() * 1.2, vz);
    p.life = 0;
    p.maxLife = 0.65 + Math.random() * 0.45;
  }

  return {
    setRoute(route, unlockedPassages) {
      const sig = `${route?.targetId}|${route?.activeMode}|${unlockedPassages?.windSail}|${unlockedPassages?.fordPylons}|${route?.active?.points?.length || 0}`;
      if (sig === cachedRouteSig) return;
      cachedRouteSig = sig;
      rebuildRouteRibbon(route, unlockedPassages);
    },

    triggerBeaconSurge(x, y, z, holdEmbers = false) {
      waveMesh.visible = true;
      waveMesh.position.set(x, y + 0.45, z);
      waveLife = holdEmbers ? 0.55 : 1.0;
      emberOrigin = { x, y, z, hold: holdEmbers };
      for (const e of embers) e.mesh.visible = true;
    },

    triggerWindRingBurst(x, y, z) {
      // Crisp, delicate cyan-gold energy sparks (never giant opaque spheres blocking the Rover!).
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        spawnDust(x + Math.cos(a) * 3.8, y + Math.sin(a) * 2.4 - 0.6, z, Math.cos(a) * 2.2, Math.sin(a) * 1.4, i % 2 === 0 ? 0x6af6ff : 0xffdf75, 0.34);
      }
    },

    update(dt, time, rover, isDriving, windBoostActive = false) {
      // Animate ribbon pulse & chevrons
      ribbonMat.opacity = 0.54 + Math.sin(time * 3.0) * 0.14;
      for (let i = 0; i < chevrons.length; i++) {
        const c = chevrons[i];
        const pulse = 0.85 + Math.sin(time * 4.5 - i * 0.65) * 0.28;
        c.mesh.scale.set(1.0 * pulse, 0.28, 1.0 * pulse);
      }

      // Rover dust plumes
      if (isDriving && Math.abs(rover.speed) > 6) {
        dustAccum += dt * (Math.abs(rover.speed) > 22 ? 22 : 11);
        while (dustAccum >= 1) {
          dustAccum -= 1;
          const fx = Math.sin(rover.yaw);
          const fz = Math.cos(rover.yaw);
          const rx = -Math.cos(rover.yaw);
          const rz = Math.sin(rover.yaw);
          const side = Math.random() > 0.5 ? 1.1 : -1.1;
          spawnDust(
            rover.pos.x - fx * 1.9 + rx * side,
            rover.pos.y,
            rover.pos.z - fz * 1.9 + rz * side,
            -fx * 2.2 + (Math.random() - 0.5) * 1.8,
            -fz * 2.2 + (Math.random() - 0.5) * 1.8,
            0xedd8b8,
            0.9 + Math.random() * 0.7,
          );
        }
      }

      // Update dust pool
      for (const p of dustPool) {
        if (p.life < p.maxLife && p.mesh.visible) {
          p.life += dt;
          const t = p.life / p.maxLife;
          p.mesh.position.addScaledVector(p.vel, dt);
          p.mesh.scale.multiplyScalar(1 + dt * 1.3);
          p.mesh.material.opacity = (1 - t) * 0.5;
          if (p.life >= p.maxLife) p.mesh.visible = false;
        }
      }

      // Wind-current speed streaks around Rover during Wind Ring / Boost!
      const showStreaks = isDriving && (windBoostActive || rover.windBoostTimer > 0 || rover.speed > 34);
      for (let i = 0; i < windStreaks.length; i++) {
        const s = windStreaks[i];
        s.mesh.visible = showStreaks;
        if (!showStreaks) continue;
        const cycle = ((time * 4.2 + s.phase) % 2.0) - 1.0;
        const fx = Math.sin(rover.yaw);
        const fz = Math.cos(rover.yaw);
        const rx = -Math.cos(rover.yaw);
        const rz = Math.sin(rover.yaw);
        s.mesh.position.set(
          rover.pos.x + rx * s.offset.x + fx * (cycle * 5.2 - 1.5),
          rover.pos.y + s.offset.y,
          rover.pos.z + rz * s.offset.x + fz * (cycle * 5.2 - 1.5),
        );
        s.mesh.rotation.y = rover.yaw;
        s.mesh.material.opacity = (1 - Math.abs(cycle)) * 0.75;
      }

      // Beacon golden light-tide ring wave & swirling embers
      if (waveMesh.visible) {
        if (!emberOrigin?.hold) waveLife -= dt * 0.48;
        const spread = emberOrigin?.hold ? 8 + ((time * 6) % 10) : (1 - waveLife) * 26 + 2;
        waveMesh.scale.setScalar(spread);
        waveMat.opacity = Math.max(0, emberOrigin?.hold ? 0.52 - ((time * 0.35) % 0.32) : waveLife * 0.68);
        if (!emberOrigin?.hold && waveLife <= 0) waveMesh.visible = false;
      }

      if (emberOrigin) {
        for (const e of embers) {
          e.angle += dt * (1.2 + e.speed * 0.14);
          e.height = (e.height + dt * e.speed * 1.8) % 26;
          e.mesh.position.set(
            emberOrigin.x + Math.cos(e.angle) * e.radius,
            emberOrigin.y + 1.5 + e.height,
            emberOrigin.z + Math.sin(e.angle) * e.radius,
          );
          e.mesh.rotation.y = time * 3;
        }
      }
    },
  };
}
