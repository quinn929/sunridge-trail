import * as THREE from 'three';
import {
  LANDMARKS,
  RELICS,
  AQUEDUCT_Z,
  AQUEDUCT_X_MIN,
  AQUEDUCT_X_MAX,
  AQUEDUCT_DECK_Y,
  AQUEDUCT_HALF_W,
  FORD_CAUSEWAY,
  WATER_LEVEL,
  WINDSAIL_START,
  WINDSAIL_END,
} from './config.js';
import { getTerrainHeight } from './terrain.js';

function createBeaconAssembly(bx, bz, colorHex) {
  const by = getTerrainHeight(bx, bz);
  const group = new THREE.Group();
  group.position.set(bx, by, bz);

  const baseMat = new THREE.MeshStandardMaterial({ color: 0xe7dac0, roughness: 0.78 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xc27647, roughness: 0.52, metalness: 0.35 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xd99b44, roughness: 0.35, metalness: 0.65 });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3.1, 1.3, 8), baseMat);
  plinth.position.y = 0.65;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.2, 0.55, 8), trimMat);
  ring.position.y = 1.55;
  group.add(ring);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 0.85, 0.9, 10), bronzeMat);
  bowl.position.y = 2.15;
  bowl.castShadow = true;
  group.add(bowl);

  // Subtle unlit crystal vs blazing lit core
  const coreMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.2,
  });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), coreMat);
  core.position.y = 3.25;
  group.add(core);

  // Tighter, crisper glowing sky pillar so nearby beacons never wash out framing.
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffd56a,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 1.15, 130, 14, 1, true), beamMat);
  beam.position.y = 67;
  group.add(beam);

  const haloMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const halo = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.6, 24), haloMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.12;
  group.add(halo);

  return { group, core, coreMat, beam, beamMat, halo, haloMat, x: bx, y: by, z: bz, lit: false };
}

function createBanner(height, colorHex, width = 1.6, length = 3.4) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.11, height, 6),
    new THREE.MeshStandardMaterial({ color: 0x6b4d35, roughness: 0.85 }),
  );
  pole.position.y = height * 0.5;
  pole.castShadow = true;
  g.add(pole);

  const fin = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 6, 6),
    new THREE.MeshStandardMaterial({ color: 0xdca446, metalness: 0.6, roughness: 0.3 }),
  );
  fin.position.y = height;
  g.add(fin);

  const geo = new THREE.PlaneGeometry(length, width, 6, 1);
  geo.translate(length * 0.5, 0, 0);
  const cloth = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.72, side: THREE.DoubleSide }),
  );
  cloth.position.set(0.06, height - width * 0.68, 0);
  cloth.castShadow = true;
  g.add(cloth);

  return { group: g, cloth, basePositions: Float32Array.from(geo.attributes.position.array) };
}

function buildWaystation(scene, banners) {
  const wx = -48;
  const wz = 86;
  const wy = getTerrainHeight(wx, wz);
  const group = new THREE.Group();
  group.position.set(wx, wy, wz);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe6d4b2, roughness: 0.8 });
  const warmPadMat = new THREE.MeshStandardMaterial({ color: 0xdcc59b, roughness: 0.88 });
  const terraMat = new THREE.MeshStandardMaterial({ color: 0xc96b42, roughness: 0.74 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x825a3c, roughness: 0.84 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe49c,
    emissive: 0xffb347,
    emissiveIntensity: 1.5,
    roughness: 0.3,
  });

  // Compact warm sandstone cobblestone terrace revealing lush cliff grass & wildflowers around the rim.
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 9.2, 1.0, 14), warmPadMat);
  pad.position.set(1.2, -0.44, -2.5);
  pad.receiveShadow = true;
  group.add(pad);

  // Low limestone curb stones flanking the cliff edge (leaving the vista fully open).
  for (const [cx, cz, ry] of [
    [-2.5, -9.8, 0.25],
    [1.4, -10.5, 0.08],
    [5.8, -9.2, -0.42],
    [8.6, -5.8, -0.82],
  ]) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.68, 0.72), stoneMat);
    seg.position.set(cx, 0.32, cz);
    seg.rotation.y = ry;
    seg.castShadow = true;
    seg.receiveShadow = true;
    group.add(seg);
  }

  // Timber & stone Wind-Gate Archway placed cleanly on the west trailhead (never blocking cover camera!).
  const archGroup = new THREE.Group();
  archGroup.position.set(-10.8, 0, 3.8);
  archGroup.rotation.y = 0.78;
  for (const side of [-1, 1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.15, 5.2, 1.15), stoneMat);
    pier.position.set(side * 3.1, 2.5, 0);
    pier.castShadow = true;
    archGroup.add(pier);

    const beamCol = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.8, 0.42), woodMat);
    beamCol.position.set(side * 3.1, 5.7, 0);
    archGroup.add(beamCol);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.65, 1.25), woodMat);
  lintel.position.set(0, 5.5, 0);
  lintel.castShadow = true;
  archGroup.add(lintel);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.45, 2.1), terraMat);
  roof.position.set(0, 6.2, 0);
  roof.castShadow = true;
  archGroup.add(roof);

  // Hanging lantern under the gate.
  const gateLantern = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.65, 0.46), lanternMat);
  gateLantern.position.set(0, 4.7, 0);
  archGroup.add(gateLantern);
  group.add(archGroup);

  // Fluttering saffron & teal wind banners placed cleanly off D1/D0 sightlines.
  const b1 = createBanner(6.2, 0xf29f38, 1.25, 3.2);
  b1.group.position.set(5.4, 0, -8.5);
  b1.group.rotation.y = 0.45;
  group.add(b1.group);
  banners.push(b1);

  const b2 = createBanner(5.2, 0x26b6c2, 1.05, 2.7);
  b2.group.position.set(-4.6, 0, -10.8);
  b2.group.rotation.y = 0.35;
  group.add(b2.group);
  banners.push(b2);

  // Weathered wooden trail signpost placed slightly left so it never crosses Explorer's head/hat in cover shot.
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.8, 6), woodMat);
  post.position.set(-0.2, 1.35, -8.8);
  post.castShadow = true;
  group.add(post);

  const sign1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.42, 0.12), terraMat);
  sign1.position.set(0.5, 2.35, -8.8);
  sign1.rotation.y = 0.65;
  group.add(sign1);

  const sign2 = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.38, 0.12), stoneMat);
  sign2.position.set(0.4, 1.85, -8.8);
  sign2.rotation.y = -0.15;
  group.add(sign2);

  // Waystation shelter hut / ranger supplies on far west corner.
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.1), woodMat);
  crate.position.set(-8.6, 0.45, -1.6);
  crate.rotation.y = 0.3;
  crate.castShadow = true;
  group.add(crate);

  const lanternPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 3.1, 6), woodMat);
  lanternPost.position.set(1, 1.5, 4);
  group.add(lanternPost);
  const lpLight = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), lanternMat);
  lpLight.position.set(1, 3.15, 4);
  group.add(lpLight);

  scene.add(group);
  return group;
}

function buildAqueduct(scene, banners) {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xebdcca, roughness: 0.78 });
  const terraMat = new THREE.MeshStandardMaterial({ color: 0xc96b42, roughness: 0.72 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xe3d3b4, roughness: 0.86 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xb15532, roughness: 0.76 });

  const spanLen = AQUEDUCT_X_MAX - AQUEDUCT_X_MIN; // 108m
  const numArches = 5;
  const archStep = spanLen / numArches; // 21.6m
  const deckW = AQUEDUCT_HALF_W * 2; // 9.8m

  // Continuous clean deck surface along z = AQUEDUCT_Z.
  const deck = new THREE.Mesh(new THREE.BoxGeometry(spanLen + 4, 1.0, deckW), deckMat);
  deck.position.set((AQUEDUCT_X_MIN + AQUEDUCT_X_MAX) * 0.5, AQUEDUCT_DECK_Y - 0.5, AQUEDUCT_Z);
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  // Subtle terracotta frieze trim along both deck edges.
  for (const side of [-1, 1]) {
    const frieze = new THREE.Mesh(new THREE.BoxGeometry(spanLen + 4, 0.55, 0.52), terraMat);
    frieze.position.set((AQUEDUCT_X_MIN + AQUEDUCT_X_MAX) * 0.5, AQUEDUCT_DECK_Y - 0.9, AQUEDUCT_Z + side * (AQUEDUCT_HALF_W - 0.1));
    group.add(frieze);

    // Low stone parapet curb so vehicles never clip off yet river remains completely visible!
    const curb = new THREE.Mesh(new THREE.BoxGeometry(spanLen + 2, 0.65, 0.48), stoneMat);
    curb.position.set((AQUEDUCT_X_MIN + AQUEDUCT_X_MAX) * 0.5, AQUEDUCT_DECK_Y + 0.32, AQUEDUCT_Z + side * (AQUEDUCT_HALF_W - 0.25));
    curb.castShadow = true;
    group.add(curb);
  }

  // Tall piers and semicircular terracotta arches rising from riverbed to just beneath the deck.
  const pierYBottom = -3.0;
  const pierH = AQUEDUCT_DECK_Y - 0.95 - pierYBottom;
  for (let i = 0; i <= numArches; i++) {
    const px = AQUEDUCT_X_MIN + i * archStep;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(3.2, pierH, deckW + 0.5), stoneMat);
    pier.position.set(px, pierYBottom + pierH * 0.5, AQUEDUCT_Z);
    pier.castShadow = true;
    pier.receiveShadow = true;
    group.add(pier);

    // Cutwater buttresses pointing upstream/downstream.
    for (const side of [-1, 1]) {
      const cut = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 6.2, 4), trimMat);
      cut.position.set(px, WATER_LEVEL + 0.8, AQUEDUCT_Z + side * (AQUEDUCT_HALF_W + 0.65));
      cut.rotation.y = Math.PI * 0.25;
      group.add(cut);
    }

    // Banner posts on outer parapet above piers (skip pier i=1 so hero Rover Wind Ring shot stays clean!).
    if (i > 1 && i < numArches) {
      const b = createBanner(4.4, i % 2 === 0 ? 0xf2a33c : 0x26b6c2, 0.95, 2.3);
      b.group.position.set(px, AQUEDUCT_DECK_Y + 0.62, AQUEDUCT_Z + AQUEDUCT_HALF_W - 0.25);
      b.group.rotation.y = 0.2;
      group.add(b.group);
      banners.push(b);
    }
  }

  // Full semicircular arch rings connecting every adjacent pair of piers.
  const archR = archStep * 0.5 - 1.45;
  for (let i = 0; i < numArches; i++) {
    const ax = AQUEDUCT_X_MIN + (i + 0.5) * archStep;
    const archY = AQUEDUCT_DECK_Y - 1.15 - archR * 0.92;
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(archR, 1.35, 8, 22, Math.PI),
      terraMat,
    );
    torus.position.set(ax, archY + 0.35, AQUEDUCT_Z);
    torus.scale.set(1, 0.88, 2.85);
    torus.castShadow = true;
    torus.receiveShadow = true;
    group.add(torus);

    // Lower secondary stone arch trim for classic Roman/Mediterranean silhouette.
    const innerArch = new THREE.Mesh(
      new THREE.TorusGeometry(archR - 0.9, 0.5, 6, 20, Math.PI),
      stoneMat,
    );
    innerArch.position.set(ax, archY + 0.35, AQUEDUCT_Z + AQUEDUCT_HALF_W - 0.35);
    innerArch.scale.set(1, 0.88, 1);
    group.add(innerArch);

    const innerArchB = innerArch.clone();
    innerArchB.position.z = AQUEDUCT_Z - AQUEDUCT_HALF_W + 0.35;
    group.add(innerArchB);
  }

  scene.add(group);
  return group;
}

function buildVillageAndWaterwheel(scene, banners) {
  const vx = 98;
  const vz = 54;
  const group = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf7efe0, roughness: 0.82 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xefe0c2, roughness: 0.84 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xd46039, roughness: 0.72 });
  const roofAltMat = new THREE.MeshStandardMaterial({ color: 0xc25432, roughness: 0.75 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a5234, roughness: 0.86 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x3b5978, roughness: 0.35, metalness: 0.25 });
  const warmWinMat = new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffa642, emissiveIntensity: 0.8 });

  // Tiered whitewashed houses with bright terracotta pitched roofs.
  const houses = [
    { x: 86, z: 60, w: 6.8, d: 5.8, h: 4.8, ry: 0.25 },
    { x: 96, z: 62, w: 8.2, d: 6.4, h: 5.8, ry: -0.1 },
    { x: 106, z: 58, w: 7.4, d: 6.0, h: 5.4, ry: 0.18 },
    { x: 112, z: 48, w: 6.6, d: 5.6, h: 6.2, ry: -0.35 },
    { x: 88, z: 48, w: 6.4, d: 5.2, h: 4.6, ry: 0.42 },
    { x: 102, z: 42, w: 7.0, d: 5.8, h: 5.0, ry: -0.22 },
    { x: 93, z: 71, w: 6.2, d: 5.4, h: 4.4, ry: 0.12 },
    { x: 108, z: 69, w: 7.6, d: 5.6, h: 5.2, ry: -0.28 },
    { x: 78, z: 56, w: 5.8, d: 5.0, h: 4.3, ry: 0.52 },
  ];

  houses.forEach((hd, idx) => {
    const y = getTerrainHeight(hd.x, hd.z);
    const hGroup = new THREE.Group();
    hGroup.position.set(hd.x, y - 0.6, hd.z);
    hGroup.rotation.y = hd.ry;

    // Grounded stone foundation skirt extending downward so zero houses float on slopes.
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(hd.w + 0.5, 2.8, hd.d + 0.5), creamMat);
    skirt.position.y = -0.8;
    skirt.receiveShadow = true;
    hGroup.add(skirt);

    const body = new THREE.Mesh(new THREE.BoxGeometry(hd.w, hd.h, hd.d), idx % 2 === 0 ? wallMat : creamMat);
    body.position.y = hd.h * 0.5 + 0.3;
    body.castShadow = true;
    body.receiveShadow = true;
    hGroup.add(body);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(hd.w, hd.d) * 0.78, 2.8, 4), idx % 2 === 0 ? roofMat : roofAltMat);
    roof.position.y = hd.h + 1.65;
    roof.rotation.y = Math.PI * 0.25;
    roof.scale.set(hd.w / Math.max(hd.w, hd.d), 1, hd.d / Math.max(hd.w, hd.d));
    roof.castShadow = true;
    hGroup.add(roof);

    // Windows on front & side facing valley.
    const wm = idx % 3 === 0 ? warmWinMat : winMat;
    for (const s of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 0.2), wm);
      win.position.set(s * (hd.w * 0.24), hd.h * 0.62, -hd.d * 0.5 - 0.04);
      hGroup.add(win);
    }
    group.add(hGroup);
  });

  // Prominent 25m Sunwake Belltower rising above the red-roof settlement.
  const btX = 100;
  const btZ = 54;
  const btY = getTerrainHeight(btX, btZ);
  const bellTower = new THREE.Group();
  bellTower.position.set(btX, btY - 0.5, btZ);

  const shaft = new THREE.Mesh(new THREE.BoxGeometry(5.6, 17.5, 5.6), wallMat);
  shaft.position.y = 8.75;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  bellTower.add(shaft);

  const belfry = new THREE.Mesh(new THREE.BoxGeometry(5.9, 4.2, 5.9), creamMat);
  belfry.position.y = 19.3;
  belfry.castShadow = true;
  bellTower.add(belfry);

  const bell = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.8, 10), new THREE.MeshStandardMaterial({ color: 0xd9a043, metalness: 0.72, roughness: 0.28 }));
  bell.position.y = 19.2;
  bellTower.add(bell);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(4.4, 5.6, 4), roofMat);
  spire.position.y = 24.1;
  spire.rotation.y = Math.PI * 0.25;
  spire.castShadow = true;
  bellTower.add(spire);
  group.add(bellTower);

  // Market pennant in village square
  const vb = createBanner(5.5, 0xf59d3d, 1.1, 2.8);
  vb.group.position.set(92, getTerrainHeight(92, 50), 50);
  group.add(vb.group);
  banners.push(vb);

  // Giant Rotating Timber Waterwheel set directly into the turquoise river bend edge!
  const wwX = 28;
  const wwZ = 54;
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(wwX, WATER_LEVEL + 3.4, wwZ);
  wheelGroup.rotation.y = 0.25;

  const millHouse = new THREE.Mesh(new THREE.BoxGeometry(6.8, 7.6, 7.2), wallMat);
  millHouse.position.set(4.8, 1.2, 0);
  millHouse.castShadow = true;
  wheelGroup.add(millHouse);
  // Solid stone support piers reaching down into the riverbed so millhouse never floats!
  for (const sx of [2.4, 7.2]) {
    for (const sz of [-2.6, 2.6]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.5, 9.0, 1.5), creamMat);
      pier.position.set(sx, -5.6, sz);
      wheelGroup.add(pier);
    }
  }
  const millRoof = new THREE.Mesh(new THREE.ConeGeometry(5.8, 3.2, 4), roofMat);
  millRoof.position.set(4.8, 6.5, 0);
  millRoof.rotation.y = Math.PI * 0.25;
  wheelGroup.add(millRoof);

  const wheelRotor = new THREE.Group();
  const rimOuter = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.34, 8, 24), woodMat);
  wheelRotor.add(rimOuter);
  const rimInner = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.24, 6, 20), woodMat);
  wheelRotor.add(rimInner);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.28, 10.6, 0.28), woodMat);
    spoke.rotation.z = a;
    wheelRotor.add(spoke);
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.9, 1.85), woodMat);
    paddle.position.set(Math.cos(a) * 5.2, Math.sin(a) * 5.2, 0);
    paddle.rotation.z = a;
    wheelRotor.add(paddle);
  }
  wheelGroup.rotation.y = Math.PI * 0.5 + 0.15;
  wheelGroup.add(wheelRotor);
  group.add(wheelGroup);

  scene.add(group);
  return { group, wheelRotor };
}

function buildWindmills(scene) {
  const group = new THREE.Group();
  const rotors = [];
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf6efe2, roughness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xcc5f38, roughness: 0.68 });
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xfff3d4, roughness: 0.85, side: THREE.DoubleSide });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x734b2f, roughness: 0.86 });

  const defs = [
    { x: 122, z: -34, scale: 1.15, yaw: -0.62 }, // Hero Windmill facing SW so 4-sail X silhouette reads clearly!
    { x: 140, z: -20, scale: 0.92, yaw: -0.78 },
    { x: 136, z: -52, scale: 0.88, yaw: -0.5 },
  ];

  defs.forEach((d, idx) => {
    const y = getTerrainHeight(d.x, d.z);
    const m = new THREE.Group();
    m.position.set(d.x, y - 0.5, d.z);
    m.rotation.y = d.yaw;
    m.scale.setScalar(d.scale);

    // Stone plinth
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.2, 2.2, 12), new THREE.MeshStandardMaterial({ color: 0xdccbb0, roughness: 0.82 }));
    plinth.position.y = 1.1;
    plinth.receiveShadow = true;
    m.add(plinth);

    // Whitewashed tapered tower (14.5m tall)
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 4.1, 14.2, 14), wallMat);
    tower.position.y = 8.4;
    tower.castShadow = true;
    tower.receiveShadow = true;
    m.add(tower);

    // Terracotta conical cap
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.25, 4.4, 14), roofMat);
    cap.position.y = 17.5;
    cap.castShadow = true;
    m.add(cap);

    // Large, readable 4-blade Mediterranean lattice sails (radius 8.8m)
    const rotor = new THREE.Group();
    rotor.position.set(0, 14.2, 3.0);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 1.3, 10), frameMat);
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);

    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Group();
      blade.rotation.z = (i * Math.PI) / 2 + 0.35;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 8.8, 0.24), frameMat);
      spar.position.y = 4.5;
      spar.castShadow = true;
      blade.add(spar);

      const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 7.1), sailMat);
      sail.position.set(0.88, 5.2, 0.08);
      sail.rotation.y = 0.14;
      sail.castShadow = true;
      blade.add(sail);
      rotor.add(blade);
    }
    m.add(rotor);
    rotors.push({ rotor, speed: 0.45 + idx * 0.1 });
    group.add(m);
  });

  scene.add(group);
  return { group, rotors };
}

function buildObservatory(scene) {
  const ox = 14;
  const oz = -126;
  const oy = getTerrainHeight(ox, oz);
  const group = new THREE.Group();
  group.position.set(ox, oy - 0.5, oz);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4ece0, roughness: 0.78 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0x3ea89b, roughness: 0.36, metalness: 0.62 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xdba046, roughness: 0.32, metalness: 0.72 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 13.5, 5.5, 18), wallMat);
  base.position.y = 2.75;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 10.2, 8.2, 18), wallMat);
  body.position.y = 9.0;
  body.castShadow = true;
  group.add(body);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(9.7, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), copperMat);
  dome.position.y = 13.0;
  dome.castShadow = true;
  group.add(dome);

  const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 12.5, 10), brassMat);
  tube.position.set(2.0, 19.0, 4.2);
  tube.rotation.x = Math.PI * 0.32;
  group.add(tube);

  const armillary = new THREE.Group();
  armillary.position.y = 26.5;
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.25, 8, 28), brassMat);
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.2, 8, 24), brassMat);
  r2.rotation.x = Math.PI * 0.42;
  armillary.add(r1, r2);
  group.add(armillary);

  scene.add(group);
  return { group, armillary };
}

function buildLighthouse(scene) {
  const lx = -96;
  const lz = 146;
  const ly = getTerrainHeight(lx, lz);
  const group = new THREE.Group();
  group.position.set(lx, ly - 0.5, lz);

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfaf6ee, roughness: 0.78 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xd0533c, roughness: 0.72 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xfff0aa, emissive: 0xffc857, emissiveIntensity: 1.8 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.8, 3.0, 12), new THREE.MeshStandardMaterial({ color: 0xdccbb0, roughness: 0.85 }));
  base.position.y = 1.5;
  group.add(base);

  for (let i = 0; i < 5; i++) {
    const rTop = 3.9 - i * 0.34;
    const rBot = 4.24 - i * 0.34;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 4.4, 14), i % 2 === 0 ? whiteMat : redMat);
    seg.position.y = 5.2 + i * 4.4;
    seg.castShadow = true;
    group.add(seg);
  }

  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 3.0, 12), glassMat);
  lantern.position.y = 26.4;
  group.add(lantern);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.8, 3.2, 12), redMat);
  cap.position.y = 29.4;
  group.add(cap);

  const beamPivot = new THREE.Group();
  beamPivot.position.y = 26.4;
  const lightConeMat = new THREE.MeshBasicMaterial({
    color: 0xffe49c,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(6.5, 48, 12, 1, true), lightConeMat);
  cone.rotation.z = Math.PI / 2;
  cone.position.x = 24;
  beamPivot.add(cone);
  group.add(beamPivot);

  scene.add(group);
  return { group, beamPivot };
}

function buildFordCauseway(scene) {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe6d6b8, roughness: 0.8 });
  const warmMat = new THREE.MeshStandardMaterial({ color: 0xd99e44, roughness: 0.5, metalness: 0.3 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffd764, transparent: true, opacity: 0.85 });

  // Always-present physical stepping flagstones along the Tidal Ford causeway so it's walkable on frame 1!
  for (let i = 0; i < FORD_CAUSEWAY.length - 1; i++) {
    const [ax, az] = FORD_CAUSEWAY[i];
    const [bx, bz] = FORD_CAUSEWAY[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(3, Math.ceil(len / 3.8));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const sx = ax + (bx - ax) * t;
      const sz = az + (bz - az) * t;
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.35, 0.85, 7), stoneMat);
      slab.position.set(sx, WATER_LEVEL + 0.02, sz);
      slab.receiveShadow = true;
      slab.castShadow = true;
      group.add(slab);
    }
  }

  // Unlockable lantern pylons raised when the 1st beacon is lit!
  const pylonGroup = new THREE.Group();
  pylonGroup.visible = false;
  for (let i = 0; i < FORD_CAUSEWAY.length; i++) {
    const [px, pz] = FORD_CAUSEWAY[i];
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 3.2, 6), warmMat);
      col.position.set(px, WATER_LEVEL + 1.6, pz + side * 2.45);
      col.castShadow = true;
      pylonGroup.add(col);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 8), glowMat);
      orb.position.set(px, WATER_LEVEL + 3.45, pz + side * 2.45);
      pylonGroup.add(orb);
    }
  }
  group.add(pylonGroup);

  scene.add(group);
  return { group, pylonGroup };
}

function buildWindSailSkyBridge(scene) {
  const group = new THREE.Group();
  const dx = WINDSAIL_END.x - WINDSAIL_START.x;
  const dz = WINDSAIL_END.z - WINDSAIL_START.z;
  const totalLen = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);

  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x45e8e8,
    emissive: 0x24b4c6,
    emissiveIntensity: 0.72,
    roughness: 0.25,
    metalness: 0.35,
    transparent: true,
    opacity: 0.88,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c5334, roughness: 0.8 });
  const sailMat = new THREE.MeshStandardMaterial({
    color: 0xffefc9,
    emissive: 0xf4a53a,
    emissiveIntensity: 0.38,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });

  // Twin flanking stone gate pillars bridged by a high overhead arch lintel (centerline 100% CLEAR!).
  const perpX = -dz / totalLen;
  const perpZ = dx / totalLen;
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe6d6b8, roughness: 0.78 });
  const anchors = new THREE.Group();
  for (const pt of [WINDSAIL_START, WINDSAIL_END]) {
    const py = getTerrainHeight(pt.x, pt.z);
    for (const side of [-1, 1]) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 8.6, 8), pillarMat);
      tower.position.set(pt.x + perpX * side * 3.85, py + 4.1, pt.z + perpZ * side * 3.85);
      tower.castShadow = true;
      anchors.add(tower);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.75, 1.15), woodMat);
    lintel.position.set(pt.x, py + 8.1, pt.z);
    lintel.rotation.y = yaw;
    lintel.castShadow = true;
    anchors.add(lintel);
  }
  scene.add(anchors);

  // Illuminated arched deck planks + flanking wind-sail masts outside the deck centerline (0 obstruction!).
  const activeSpan = new THREE.Group();
  activeSpan.visible = false;
  const planks = 18;
  for (let i = 0; i <= planks; i++) {
    const t = i / planks;
    const px = WINDSAIL_START.x + dx * t;
    const pz = WINDSAIL_START.z + dz * t;
    const py = 22.8 + Math.sin(t * Math.PI) * 5.2 + t * 3.8;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.55, totalLen / planks + 0.55), deckMat);
    plank.position.set(px, py - 0.25, pz);
    plank.rotation.y = yaw;
    activeSpan.add(plank);

    if (i > 0 && i < planks && i % 4 === 0) {
      const side = (i / 4) % 2 === 0 ? 1 : -1;
      const mx = px + perpX * side * 3.5;
      const mz = pz + perpZ * side * 3.5;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 14.0, 8), woodMat);
      mast.position.set(mx, py + 6.5, mz);
      activeSpan.add(mast);

      const sailGeo = new THREE.PlaneGeometry(5.6, 10.2, 4, 4);
      const sp = sailGeo.attributes.position;
      for (let k = 0; k < sp.count; k++) {
        sp.setZ(k, Math.sin(((sp.getY(k) + 5.1) / 10.2) * Math.PI) * 1.25);
      }
      sailGeo.computeVertexNormals();
      const sail = new THREE.Mesh(sailGeo, sailMat);
      // Push billowing sail outward away from the walking centerline so deck stays unobstructed!
      sail.position.set(mx + perpX * side * 2.5, py + 7.2, mz + perpZ * side * 2.5);
      sail.rotation.y = yaw + side * 0.42;
      activeSpan.add(sail);
    }
  }
  group.add(activeSpan);
  scene.add(group);
  return { group, activeSpan, anchors };
}

function buildRelics(scene) {
  const relics = [];
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe3d3b4, roughness: 0.78 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd564,
    emissive: 0xffa82b,
    emissiveIntensity: 0.85,
    metalness: 0.7,
    roughness: 0.22,
  });

  for (const r of RELICS) {
    const onFord = r.routeTag === 'Tidal Ford' && r.x >= -12 && r.x <= 46;
    const by = onFord ? WATER_LEVEL + 0.36 : getTerrainHeight(r.x, r.z);

    const g = new THREE.Group();
    g.position.set(r.x, by, r.z);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.82, 0.7, 7), stoneMat);
    ped.position.y = 0.35;
    ped.castShadow = true;
    g.add(ped);

    const core = new THREE.Group();
    core.position.y = 1.95;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), goldMat);
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 6, 18), goldMat);
    core.add(gem, orbit);
    g.add(core);

    scene.add(g);
    relics.push({ ...r, group: g, core, y: by, collected: false });
  }
  return relics;
}

export function createLandmarks(scene) {
  const banners = [];
  const beacons = new Map();

  buildWaystation(scene, banners);
  buildAqueduct(scene, banners);
  const village = buildVillageAndWaterwheel(scene, banners);
  const windmills = buildWindmills(scene);
  const observatory = buildObservatory(scene);
  const lighthouse = buildLighthouse(scene);
  const fordCauseway = buildFordCauseway(scene);
  const windSail = buildWindSailSkyBridge(scene);
  const relics = buildRelics(scene);

  for (const lm of LANDMARKS) {
    if (!lm.hasBeacon) continue;
    const b = createBeaconAssembly(lm.beaconX, lm.beaconZ, new THREE.Color(lm.color).getHex());
    scene.add(b.group);
    beacons.set(lm.id, b);
  }

  return {
    beacons,
    relics,
    setBeaconLit(id, isLit) {
      const b = beacons.get(id);
      if (!b) return;
      b.lit = isLit;
      b.beamMat.opacity = isLit ? 0.28 : 0;
      b.coreMat.emissiveIntensity = isLit ? 2.4 : 0.35;
      b.haloMat.opacity = isLit ? 0.72 : 0.22;
    },
    setRelicCollected(id, collected) {
      const r = relics.find((item) => item.id === id);
      if (r) {
        r.collected = collected;
        r.group.visible = !collected;
      }
    },
    setUnlockedPassages(unlocked = {}) {
      fordCauseway.pylonGroup.visible = Boolean(unlocked.fordPylons);
      windSail.activeSpan.visible = Boolean(unlocked.windSail);
    },
    getBeaconWorldPos(id) {
      const b = beacons.get(id);
      return b ? { x: b.x, y: b.y, z: b.z } : null;
    },
    update(dt, time) {
      // Spin giant waterwheel in the river.
      village.wheelRotor.rotation.z = time * 0.62;
      // Rotate windmill sails.
      for (const m of windmills.rotors) {
        m.rotor.rotation.z += dt * m.speed;
      }
      // Rotate observatory armillary & lighthouse beam.
      observatory.armillary.rotation.y = time * 0.35;
      observatory.armillary.rotation.x = Math.sin(time * 0.22) * 0.3;
      lighthouse.beamPivot.rotation.y = time * 0.55;

      // Flutter cloth banners in the coastal wind.
      for (let bi = 0; bi < banners.length; bi++) {
        const b = banners[bi];
        const pos = b.cloth.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const bx = b.basePositions[i * 3];
          const wave = Math.sin(time * 5.2 - bx * 1.9 + bi) * 0.16 * (bx / 3.0);
          pos.setZ(i, wave);
        }
        pos.needsUpdate = true;
      }

      // Animate beacon crystals & pillars.
      for (const b of beacons.values()) {
        b.core.rotation.y = time * (b.lit ? 2.1 : 0.7);
        b.core.position.y = 3.25 + Math.sin(time * 2.4) * 0.2;
        if (b.lit) {
          b.beamMat.opacity = 0.24 + Math.sin(time * 3.1) * 0.06;
        }
      }

      // Animate floating relics.
      for (let i = 0; i < relics.length; i++) {
        const r = relics[i];
        if (!r.collected) {
          r.core.rotation.y = time * 1.5 + i;
          r.core.position.y = 1.95 + Math.sin(time * 2.8 + i) * 0.22;
        }
      }
    },
  };
}
