import * as THREE from 'three';
import { COLORS, LANDMARKS } from './config.js';
import { AQUEDUCT_DECK_Y, AQUEDUCT_X0, AQUEDUCT_X1, AQUEDUCT_Z, getSurfaceHeight } from './terrain.js';

function addBox(parent, w, h, d, x, y, z, mat, cast = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCyl(parent, rt, rb, h, seg, x, y, z, mat, cast = true) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function createBeaconPedestal(x, y, z, id) {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6cab6, roughness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x3b3d42, roughness: 0.7, metalness: 0.3 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: COLORS.beaconGold,
    emissive: 0xff9a2e,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });

  addCyl(group, 3.6, 4.4, 2.6, 8, 0, -0.6, 0, stoneMat);
  addCyl(group, 2.2, 2.7, 0.8, 8, 0, 1.05, 0, stoneMat);
  addCyl(group, 1.15, 1.45, 2.1, 8, 0, 2.35, 0, stoneMat);
  addCyl(group, 1.75, 1.2, 0.9, 8, 0, 3.7, 0, darkMat);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), glowMat);
  core.position.set(0, 4.45, 0);
  group.add(core);

  const beamGeo = new THREE.CylinderGeometry(0.75, 2.2, 260, 12, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: COLORS.beaconGold,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.set(0, 134, 0);
  beam.visible = false;
  group.add(beam);

  const haloGeo = new THREE.CylinderGeometry(0.18, 0.55, 85, 10, 1, true);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0x70efe0,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const guideHalo = new THREE.Mesh(haloGeo, haloMat);
  guideHalo.position.set(0, 46, 0);
  group.add(guideHalo);

  return { id, group, x, y, z, core, glowMat, beam, beamMat, guideHalo, lit: false };
}

function buildOutpost(scene, lm) {
  const g = new THREE.Group();
  const baseY = getSurfaceHeight(lm.x, lm.z);
  g.position.set(lm.x, baseY, lm.z);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6f4b32, roughness: 0.85 });
  const timberDark = new THREE.MeshStandardMaterial({ color: 0x453023, roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xa64d36, roughness: 0.78 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9c8f7f, roughness: 0.9 });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: 0xffa83b,
    emissiveIntensity: 1.35,
  });

  // Stone foundation & ranger lodge
  addBox(g, 16, 1.2, 12, -8, 0.6, -6, stoneMat);
  addBox(g, 12, 5.2, 9, -8, 3.8, -6, woodMat);
  // Roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(8.8, 4.2, 4), roofMat);
  roof.position.set(-8, 8.4, -6);
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);

  // Warm glowing windows
  addBox(g, 2.2, 1.6, 0.25, -5.2, 4.2, -1.45, winMat, false);
  addBox(g, 2.2, 1.6, 0.25, -10.8, 4.2, -1.45, winMat, false);
  addBox(g, 0.25, 1.6, 2.2, -1.95, 4.2, -6, winMat, false);

  // Watchtower beside lodge
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(g, 0.6, 14, 0.6, 4 + sx * 2.1, 7, -10 + sz * 2.1, timberDark);
    }
  }
  addBox(g, 5.6, 0.6, 5.6, 4, 13.8, -10, woodMat);
  addBox(g, 4.4, 3.2, 4.4, 4, 15.7, -10, woodMat);
  addBox(g, 3.2, 1.3, 4.55, 4, 15.9, -10, winMat, false);
  const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.6, 4), roofMat);
  towerRoof.position.set(4, 18.6, -10);
  towerRoof.rotation.y = Math.PI / 4;
  towerRoof.castShadow = true;
  g.add(towerRoof);

  // Flagpole & pennant
  addCyl(g, 0.1, 0.12, 6, 6, 4, 21.5, -10, timberDark);
  const pennant = addBox(g, 2.6, 1.1, 0.08, 5.3, 23.6, -10, roofMat, false);

  // Trail signpost & glowing brazier
  addCyl(g, 0.2, 0.24, 3.4, 6, 10, 1.7, 6, timberDark);
  addBox(g, 2.8, 0.55, 0.2, 11.1, 2.9, 6, woodMat);
  addBox(g, 2.5, 0.55, 0.2, 9.2, 2.2, 6.2, woodMat);

  addCyl(g, 1.4, 1.7, 0.8, 8, 2, 0.4, 3, stoneMat);
  const embers = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), winMat);
  embers.position.set(2, 1.0, 3);
  g.add(embers);

  scene.add(g);
  return { pennant, embers };
}

function buildAqueduct(scene) {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xdec8a7, roughness: 0.86 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xb98b5f, roughness: 0.82 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: 0xffa83b,
    emissiveIntensity: 1.6,
  });

  const spanLen = AQUEDUCT_X1 - AQUEDUCT_X0;
  const centerX = (AQUEDUCT_X0 + AQUEDUCT_X1) * 0.5;

  // Main roadway deck
  addBox(g, spanLen, 2.4, 14.4, centerX, AQUEDUCT_DECK_Y - 1.2, AQUEDUCT_Z, stoneMat);
  // Parapet walls
  addBox(g, spanLen, 1.15, 0.8, centerX, AQUEDUCT_DECK_Y + 0.55, AQUEDUCT_Z - 6.8, trimMat);
  addBox(g, spanLen, 1.15, 0.8, centerX, AQUEDUCT_DECK_Y + 0.55, AQUEDUCT_Z + 6.8, trimMat);

  // 6 Stone Piers + 5 Grand Arches down into canyon river
  const numArches = 5;
  const archSpan = spanLen / numArches;
  for (let i = 0; i <= numArches; i++) {
    const px = AQUEDUCT_X0 + i * archSpan;
    addBox(g, 5.2, 54, 15.2, px, AQUEDUCT_DECK_Y - 29.4, AQUEDUCT_Z, stoneMat);
    addBox(g, 6.2, 2.0, 16.0, px, AQUEDUCT_DECK_Y - 2.6, AQUEDUCT_Z, trimMat);
    // Gate towers on both bridge ends
    if (i === 0 || i === numArches) {
      for (const sz of [-6.8, 6.8]) {
        addBox(g, 2.4, 4.8, 2.4, px, AQUEDUCT_DECK_Y + 2.4, AQUEDUCT_Z + sz, stoneMat);
        addBox(g, 1.0, 1.1, 1.0, px, AQUEDUCT_DECK_Y + 5.2, AQUEDUCT_Z + sz, lanternMat, false);
      }
    } else {
      addBox(g, 0.9, 1.8, 0.9, px, AQUEDUCT_DECK_Y + 1.8, AQUEDUCT_Z - 6.8, stoneMat);
      addBox(g, 0.6, 0.7, 0.6, px, AQUEDUCT_DECK_Y + 3.0, AQUEDUCT_Z - 6.8, lanternMat, false);
      addBox(g, 0.9, 1.8, 0.9, px, AQUEDUCT_DECK_Y + 1.8, AQUEDUCT_Z + 6.8, stoneMat);
      addBox(g, 0.6, 0.7, 0.6, px, AQUEDUCT_DECK_Y + 3.0, AQUEDUCT_Z + 6.8, lanternMat, false);
    }
  }

  // Arch rings strictly below the bridge deck, anchored cleanly inside the stone piers
  for (let i = 0; i < numArches; i++) {
    const ax = AQUEDUCT_X0 + (i + 0.5) * archSpan;
    const archGeo = new THREE.TorusGeometry(archSpan * 0.44, 1.65, 8, 18, Math.PI);
    const archNorth = new THREE.Mesh(archGeo, trimMat);
    archNorth.position.set(ax, AQUEDUCT_DECK_Y - 19.0, AQUEDUCT_Z - 5.8);
    archNorth.castShadow = true;
    g.add(archNorth);

    const archSouth = archNorth.clone();
    archSouth.position.z = AQUEDUCT_Z + 5.8;
    g.add(archSouth);
  }

  // Tall western & eastern sandstone portal arches framing the bridge silhouette + hanging banners
  const bannerMat = new THREE.MeshStandardMaterial({ color: 0xc94e38, roughness: 0.7, side: THREE.DoubleSide });
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xc8f4f8, transparent: true, opacity: 0.55 });
  for (const gx of [AQUEDUCT_X0 + 3, AQUEDUCT_X1 - 3]) {
    addBox(g, 2.8, 11.5, 2.6, gx, AQUEDUCT_DECK_Y + 5.75, AQUEDUCT_Z - 6.8, stoneMat);
    addBox(g, 2.8, 11.5, 2.6, gx, AQUEDUCT_DECK_Y + 5.75, AQUEDUCT_Z + 6.8, stoneMat);
    addBox(g, 3.2, 2.2, 16.8, gx, AQUEDUCT_DECK_Y + 12.2, AQUEDUCT_Z, trimMat);
    addBox(g, 0.15, 4.2, 1.5, gx, AQUEDUCT_DECK_Y + 8.6, AQUEDUCT_Z - 6.8, bannerMat, false);
    addBox(g, 0.15, 4.2, 1.5, gx, AQUEDUCT_DECK_Y + 8.6, AQUEDUCT_Z + 6.8, bannerMat, false);
  }
  for (let i = 1; i < numArches; i++) {
    const px = AQUEDUCT_X0 + i * archSpan;
    const foam = new THREE.Mesh(new THREE.RingGeometry(3.2, 5.4, 14), foamMat);
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(px, 0.16, AQUEDUCT_Z);
    g.add(foam);
  }

  // Side bastion platform for Aqueduct Beacon
  addBox(g, 11, 48, 10, 104, AQUEDUCT_DECK_Y - 24, AQUEDUCT_Z - 11, stoneMat);
  scene.add(g);

  return createBeaconPedestal(104, AQUEDUCT_DECK_Y, AQUEDUCT_Z - 11, 'aqueduct');
}

function buildWindmills(scene, lm) {
  const g = new THREE.Group();
  const baseY = getSurfaceHeight(lm.x, lm.z);
  g.position.set(lm.x, baseY, lm.z);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf0e7d6, roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xb95a3d, roughness: 0.78 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b472f, roughness: 0.85 });
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xfaf2e1, roughness: 0.7, side: THREE.DoubleSide });
  const winMat = new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffa83b, emissiveIntensity: 1.2 });

  const mills = [
    { ox: 0, oz: -8, scale: 1.55, phase: 0.2 },
    { ox: 34, oz: 14, scale: 1.28, phase: 1.4 },
    { ox: -30, oz: 18, scale: 1.18, phase: 2.6 },
  ];
  const rotors = [];

  for (const m of mills) {
    const mg = new THREE.Group();
    mg.position.set(m.ox, 0, m.oz);
    mg.scale.setScalar(m.scale);

    addCyl(mg, 3.2, 4.4, 17, 12, 0, 8.5, 0, wallMat);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(4.0, 4.6, 12), roofMat);
    cap.position.set(0, 19.2, 0);
    cap.castShadow = true;
    mg.add(cap);

    addBox(mg, 1.5, 2.2, 0.4, 0, 1.1, 4.2, woodMat);
    addBox(mg, 1.2, 1.4, 0.4, 0, 10.5, 3.5, winMat, false);

    const hub = new THREE.Group();
    hub.position.set(0, 15.8, 3.7);
    addCyl(hub, 0.7, 0.7, 1.6, 8, 0, 0, 0, woodMat).rotation.x = Math.PI / 2;

    for (let b = 0; b < 4; b++) {
      const armGroup = new THREE.Group();
      armGroup.rotation.z = (b * Math.PI) / 2;
      addBox(armGroup, 0.35, 11.5, 0.35, 0, 5.75, 0.3, woodMat);
      addBox(armGroup, 2.4, 9.2, 0.08, 1.35, 6.2, 0.35, sailMat);
      hub.add(armGroup);
    }

    mg.add(hub);
    g.add(mg);
    rotors.push({ hub, phase: m.phase });
  }

  // Miller stone barn + terrace lanterns
  addBox(g, 11, 5, 8, 12, 2.5, -18, wallMat);
  const barnRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 3.4, 4), roofMat);
  barnRoof.position.set(12, 6.6, -18);
  barnRoof.rotation.y = Math.PI / 4;
  g.add(barnRoof);

  for (const [tx, tz] of [[-18, -14], [-8, -26], [10, -26]]) {
    addCyl(g, 0.35, 0.45, 2.6, 6, tx, 1.3, tz, woodMat);
    addBox(g, 0.7, 0.7, 0.7, tx, 2.8, tz, winMat, false);
  }

  scene.add(g);
  const bx = lm.x - 14;
  const bz = lm.z - 22;
  const beacon = createBeaconPedestal(bx, getSurfaceHeight(bx, bz), bz, 'windmill');
  return { rotors, beacon };
}

function buildLighthouse(scene, lm) {
  const g = new THREE.Group();
  const baseY = getSurfaceHeight(lm.x, lm.z);
  g.position.set(lm.x, baseY, lm.z);

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.75 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xc24838, roughness: 0.75 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2c323b, roughness: 0.6 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xfff1b8,
    emissive: 0xffcc62,
    emissiveIntensity: 1.8,
  });

  // Striped tower segments (taller coastal silhouette)
  addCyl(g, 5.8, 6.8, 3.6, 10, 0, 1.8, 0, darkMat);
  addCyl(g, 5.0, 5.6, 9.0, 10, 0, 8.1, 0, whiteMat);
  addCyl(g, 4.4, 5.0, 9.0, 10, 0, 17.1, 0, redMat);
  addCyl(g, 3.8, 4.4, 9.0, 10, 0, 26.1, 0, whiteMat);
  addCyl(g, 3.3, 3.8, 7.0, 10, 0, 34.1, 0, redMat);

  // Gallery + Lantern Room + Dome
  addCyl(g, 4.6, 4.6, 1.1, 12, 0, 38.2, 0, darkMat);
  addCyl(g, 2.8, 2.8, 4.8, 10, 0, 41.2, 0, glassMat, false);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(3.6, 3.8, 10), redMat);
  cap.position.set(0, 45.5, 0);
  g.add(cap);

  // Rotating volumetric light beam
  const beamRig = new THREE.Group();
  beamRig.position.set(0, 41.2, 0);
  const coneGeo = new THREE.ConeGeometry(18, 155, 16, 1, true);
  coneGeo.translate(0, -77.5, 0);
  coneGeo.rotateX(Math.PI / 2);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffe49c,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beamCone = new THREE.Mesh(coneGeo, coneMat);
  beamRig.add(beamCone);
  g.add(beamRig);

  // Keeper's cottage
  addBox(g, 11, 4.6, 8, -12, 2.3, 4, whiteMat);
  const cRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 3.4, 4), redMat);
  cRoof.position.set(-12, 6.2, 4);
  cRoof.rotation.y = Math.PI / 4;
  g.add(cRoof);

  scene.add(g);

  // Harbor Pier & 2 Sailboats down in the bay
  const pierG = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x735138, roughness: 0.88 });
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xf9f3e8, roughness: 0.65, side: THREE.DoubleSide });
  pierG.position.set(540, 0.8, 630);
  addBox(pierG, 26, 0.6, 4.8, 0, 0.6, 0, woodMat);
  for (let px = -10; px <= 10; px += 5) {
    addCyl(pierG, 0.25, 0.25, 4, 6, px, -1, -2.0, woodMat);
    addCyl(pierG, 0.25, 0.25, 4, 6, px, -1, 2.0, woodMat);
  }
  const boat = new THREE.Group();
  boat.position.set(-16, 0.2, 8);
  boat.rotation.y = 0.5;
  addBox(boat, 9.5, 1.8, 3.4, 0, 0, 0, whiteMat);
  addCyl(boat, 0.14, 0.18, 12, 6, 0, 6.2, 0, woodMat);
  const sailGeo = new THREE.ConeGeometry(3.8, 10, 3);
  const sail = new THREE.Mesh(sailGeo, sailMat);
  sail.position.set(0, 6.5, 0.6);
  sail.scale.set(0.15, 1, 1);
  boat.add(sail);
  pierG.add(boat);

  const boat2 = boat.clone();
  boat2.position.set(34, 0.2, 26);
  boat2.rotation.y = -0.7;
  pierG.add(boat2);
  scene.add(pierG);

  const bx = lm.x - 18;
  const bz = lm.z - 16;
  const beacon = createBeaconPedestal(bx, getSurfaceHeight(bx, bz), bz, 'lighthouse');
  return { beamRig, boat, beacon };
}

function buildObservatory(scene, lm) {
  const g = new THREE.Group();
  const baseY = getSurfaceHeight(lm.x, lm.z);
  g.position.set(lm.x, baseY, lm.z);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe6dac5, roughness: 0.8 });
  const copperMat = new THREE.MeshStandardMaterial({ color: COLORS.copper, roughness: 0.42, metalness: 0.5 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc99c4c, roughness: 0.35, metalness: 0.72 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffa83b, emissiveIntensity: 1.4 });

  addCyl(g, 21, 23, 3.0, 16, 0, 1.5, 0, stoneMat);
  addCyl(g, 16.5, 17.5, 15, 16, 0, 10.5, 0, stoneMat);

  // Glowing drum windows
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI * 2) / 8;
    const wx = Math.cos(ang) * 17.0;
    const wz = Math.sin(ang) * 17.0;
    const w = addBox(g, 2.6, 4.4, 0.7, wx, 11.2, wz, winMat, false);
    w.rotation.y = -ang + Math.PI / 2;
  }

  // Verdigris-copper dome + golden equatorial collar
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(16.8, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    copperMat
  );
  dome.position.set(0, 18.0, 0);
  dome.castShadow = true;
  g.add(dome);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(16.9, 0.45, 8, 24), brassMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 18.1, 0);
  g.add(collar);

  // Brass telescope barrel jutting skyward
  const scope = new THREE.Group();
  scope.position.set(0, 22.5, 0);
  scope.rotation.y = -0.7;
  scope.rotation.x = -0.58;
  addCyl(scope, 1.9, 2.3, 21, 12, 0, 7.5, 0, brassMat);
  g.add(scope);

  scene.add(g);

  const bx = lm.x + 16;
  const bz = lm.z + 18;
  const beacon = createBeaconPedestal(bx, getSurfaceHeight(bx, bz), bz, 'observatory');
  return { scope, beacon };
}

function buildMonolith(scene, lm) {
  const g = new THREE.Group();
  const baseY = getSurfaceHeight(lm.x, lm.z);
  g.position.set(lm.x, baseY, lm.z);

  const basaltMat = new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.85 });
  const runeMat = new THREE.MeshStandardMaterial({
    color: 0x5df2e2,
    emissive: 0x2ec7b7,
    emissiveIntensity: 1.4,
  });

  // Twin towering arch pillars & lintel
  addBox(g, 4.8, 22, 4.8, -7.5, 11, 0, basaltMat).rotation.z = -0.09;
  addBox(g, 4.8, 22, 4.8, 7.5, 11, 0, basaltMat).rotation.z = 0.09;
  addBox(g, 20, 3.8, 5.2, 0, 21.8, 0, basaltMat);
  addBox(g, 16, 0.7, 5.5, 0, 21.8, 0, runeMat, false);

  // Ring of standing stones
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6 + 0.35;
    const rx = Math.cos(a) * 18;
    const rz = Math.sin(a) * 18;
    addBox(g, 2.2, 7 + (i % 3) * 2.2, 1.8, rx, 3.5, rz, basaltMat).rotation.y = -a;
    addBox(g, 2.35, 0.45, 1.95, rx, 4.6, rz, runeMat, false).rotation.y = -a;
  }

  scene.add(g);

  const bx = lm.x;
  const bz = lm.z - 12;
  const beacon = createBeaconPedestal(bx, getSurfaceHeight(bx, bz), bz, 'monolith');
  return { runeMat, beacon };
}

export function buildLandmarks(scene) {
  const outpostLm = LANDMARKS.find((l) => l.id === 'outpost');
  const windmillLm = LANDMARKS.find((l) => l.id === 'windmill');
  const lighthouseLm = LANDMARKS.find((l) => l.id === 'lighthouse');
  const observatoryLm = LANDMARKS.find((l) => l.id === 'observatory');
  const monolithLm = LANDMARKS.find((l) => l.id === 'monolith');

  const outpost = buildOutpost(scene, outpostLm);
  const aqueductBeacon = buildAqueduct(scene);
  const windmill = buildWindmills(scene, windmillLm);
  const lighthouse = buildLighthouse(scene, lighthouseLm);
  const observatory = buildObservatory(scene, observatoryLm);
  const monolith = buildMonolith(scene, monolithLm);

  const beacons = [
    aqueductBeacon,
    windmill.beacon,
    lighthouse.beacon,
    observatory.beacon,
    monolith.beacon,
  ];

  // Add beacons to scene + Golden Sky-Relay Arcs linking lit beacons
  for (const b of beacons) {
    scene.add(b.group);
  }

  const relayGroup = new THREE.Group();
  scene.add(relayGroup);
  const relayMat = new THREE.MeshBasicMaterial({
    color: 0xffd778,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const relayArcs = [];

  function rebuildRelays() {
    while (relayGroup.children.length > 0) {
      relayGroup.remove(relayGroup.children[0]);
    }
    relayArcs.length = 0;
    const litList = beacons.filter((b) => b.lit);
    if (litList.length < 2) return;
    for (let i = 0; i < litList.length - 1; i++) {
      const a = litList[i];
      const b = litList[i + 1];
      const midX = (a.x + b.x) * 0.5;
      const midZ = (a.z + b.z) * 0.5;
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      const midY = Math.max(a.y, b.y) + 95 + dist * 0.12;
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(a.x, a.y + 42, a.z),
        new THREE.Vector3(midX, midY, midZ),
        new THREE.Vector3(b.x, b.y + 42, b.z)
      );
      const arcMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.75, 6, false), relayMat);
      relayGroup.add(arcMesh);
      relayArcs.push(arcMesh);
    }
  }

  return {
    beacons,
    setBeaconLit(id, lit) {
      const b = beacons.find((item) => item.id === id);
      if (!b) return;
      b.lit = lit;
      b.beam.visible = lit;
      b.beamMat.opacity = lit ? 0.36 : 0;
      b.guideHalo.visible = !lit;
      b.glowMat.emissiveIntensity = lit ? 2.8 : 0.45;
      rebuildRelays();
    },
    update(time, activeTargetId) {
      for (const r of windmill.rotors) {
        r.hub.rotation.z = time * 0.55 + r.phase;
      }
      lighthouse.beamRig.rotation.y = time * 0.62;
      lighthouse.boat.position.y = 0.18 + Math.sin(time * 1.4) * 0.22;
      lighthouse.boat.rotation.z = Math.sin(time * 1.1) * 0.04;
      outpost.pennant.rotation.y = Math.sin(time * 4.2) * 0.18;
      outpost.embers.scale.setScalar(0.92 + Math.sin(time * 7.5) * 0.1);
      monolith.runeMat.emissiveIntensity = 1.1 + Math.sin(time * 2.2) * 0.4;

      for (const b of beacons) {
        b.core.rotation.y = time * 1.3;
        b.core.position.y = 4.45 + Math.sin(time * 2.4) * 0.16;
        if (b.lit) {
          b.beam.rotation.y = time * 0.4;
          b.beamMat.opacity = 0.28 + Math.sin(time * 3.1) * 0.06;
        } else {
          b.guideHalo.visible = b.id === activeTargetId;
        }
      }
    },
  };
}
