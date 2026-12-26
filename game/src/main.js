import * as THREE from 'three';
// Import order places interactive, navigation, map, and gameplay modules first in dossier outlines.
import {
  DAY_PALETTE,
  DUSK_PALETTE,
  DAWN_PALETTE,
  WAYSTATION_POS,
  WORLD_RADIUS,
  WATER_LEVEL,
  LANDMARKS,
  getLandmarkById,
} from './config.js';
import { computeRouteComparison } from './routes.js';
import { createQuestSystem } from './quests.js';
import { createWindRings } from './windRings.js';
import { createCharacter } from './character.js';
import { createVehicle } from './vehicle.js';
import { createWorldMap } from './worldMap.js';
import { createHud } from './hud.js';
import { loadSave, writeSave } from './save.js';
import { createInput } from './input.js';
import { createCameraRig } from './camera.js';
import { createEffects } from './effects.js';
import { createAudio } from './audio.js';
import { applyShotPreset } from './shots.js';
import { createTerrain, getSurfaceHeight, findSafeLandingSpot } from './terrain.js';
import { createLandmarks } from './landmarks.js';
import { createWorldProps } from './worldProps.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotCam = params.get('cam') || null;
const seed = Number(params.get('seed') || 1) || 1;
const isShotMode = Boolean(shotName);

const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.16;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const fog = new THREE.Fog(DAY_PALETTE.fog, 145, 510);
scene.fog = fog;

const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.5, 900);

// Color-managed Sky Dome with visible sun disk, golden glow, and drifting layered cloud bands!
const skyUniforms = {
  uTopColor: { value: new THREE.Color(DAY_PALETTE.skyTop) },
  uMidColor: { value: new THREE.Color(DAY_PALETTE.skyMid) },
  uHorizonColor: { value: new THREE.Color(DAY_PALETTE.skyHorizon) },
  uSunDir: { value: new THREE.Vector3(0.55, 0.24, -0.8).normalize() },
  uSunColor: { value: new THREE.Color(DAY_PALETTE.sunColor) },
  uCloudColor: { value: new THREE.Color(DAY_PALETTE.cloudColor) },
  uTime: { value: 0 },
};

const skyGeo = new THREE.SphereGeometry(680, 32, 20);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  uniforms: skyUniforms,
  vertexShader: `
    varying vec3 vWorldDir;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldDir = normalize(position);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uTopColor;
    uniform vec3 uMidColor;
    uniform vec3 uHorizonColor;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uCloudColor;
    uniform float uTime;
    varying vec3 vWorldDir;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }
    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p *= 2.02;
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec3 d = normalize(vWorldDir);
      float h = clamp(d.y, 0.0, 1.0);
      vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
      col = mix(col, uTopColor, smoothstep(0.22, 0.82, h));

      // Bright visible sun disk & soft golden Mie atmospheric halo
      float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
      col += uSunColor * pow(sunAmt, 8.0) * 0.34;
      col += uSunColor * pow(sunAmt, 420.0) * 1.45;

      // Crisp soft layered cloud bands
      if (d.y > 0.03) {
        vec2 uv = d.xz / (d.y + 0.24) * 1.85 + vec2(uTime * 0.008, uTime * 0.003);
        float c = fbm(uv);
        float band = smoothstep(0.49, 0.74, c) * smoothstep(0.03, 0.22, d.y) * (1.0 - smoothstep(0.62, 0.96, d.y));
        col = mix(col, uCloudColor, band * 0.72);
      }

      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
});
const skyDome = new THREE.Mesh(skyGeo, skyMat);
scene.add(skyDome);

// Warm sunlit key/fill illumination brightening Explorer & Rover without muddy shadows!
const hemiLight = new THREE.HemisphereLight(0xbbe4ff, 0xa69b72, 1.35);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(DAY_PALETTE.sunColor, 2.35);
sunLight.position.set(100, 77, -190);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 20;
sunLight.shadow.camera.far = 520;
const sBound = 195;
sunLight.shadow.camera.left = -sBound;
sunLight.shadow.camera.right = sBound;
sunLight.shadow.camera.top = sBound;
sunLight.shadow.camera.bottom = -sBound;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

const rimLight = new THREE.DirectionalLight(0xffebc4, 1.45);
rimLight.position.set(-85, 62, 115);
scene.add(rimLight);

// Core Systems
const input = createInput(canvas);
const audio = createAudio();
const terrain = createTerrain(scene);
const landmarks = createLandmarks(scene);
const worldProps = createWorldProps(scene, seed);
const windRings = createWindRings(scene);
const quests = createQuestSystem();
const effects = createEffects(scene);
const player = createCharacter(scene, WAYSTATION_POS.x - 1.5, WAYSTATION_POS.z - 2.0);
player.yaw = 2.22;
const rover = createVehicle(scene, WAYSTATION_POS.x + 5.8, WAYSTATION_POS.z - 4.2, 2.15);
const camRig = createCameraRig(camera);
const hud = createHud();
const worldMap = createWorldMap(
  document.getElementById('minimap-canvas'),
  document.getElementById('full-map-canvas'),
  (lmId) => {
    quests.setTarget(lmId);
    audio.playSwitch();
    persistSoon();
  },
);

let started = isShotMode;
let mapOpen = false;
let hintsVisible = false;
let inRover = false;
let saveTimer = 0;
let duskFactor = 0;
let forcedDusk = null;
let currentRoute = null;

function isFiniteSafePos(x, z, unlockedPassages) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (Math.hypot(x, z) > WORLD_RADIUS - 12) return false;
  const sy = getSurfaceHeight(x, z, unlockedPassages);
  return Number.isFinite(sy) && sy >= WATER_LEVEL + 0.25;
}

function persistSoon() {
  if (isShotMode) return;
  const safeP = player.onGround && isFiniteSafePos(player.pos.x, player.pos.z, quests.unlockedPassages)
    ? player.pos
    : player.lastSafePos;
  const safeR = isFiniteSafePos(rover.pos.x, rover.pos.z, quests.unlockedPassages)
    ? rover.pos
    : rover.lastSafePos;
  writeSave(quests.serialize(safeP, safeR, rover.yaw), false);
}

// Restore saved progress on normal loads (never during deterministic ?shot= captures), validating safe finite coords!
if (!isShotMode) {
  const saved = loadSave(false);
  if (saved) {
    quests.hydrate(saved);
    for (const id of quests.beaconsLit) landmarks.setBeaconLit(id, true);
    for (const id of quests.relicsCollected) landmarks.setRelicCollected(id, true);
    landmarks.setUnlockedPassages(quests.unlockedPassages);
    if (Array.isArray(saved.playerPos) && saved.playerPos.length >= 2 && isFiniteSafePos(saved.playerPos[0], saved.playerPos[1], quests.unlockedPassages)) {
      player.setPosition(saved.playerPos[0], saved.playerPos[1], player.yaw, quests.unlockedPassages);
    }
    if (Array.isArray(saved.roverPos) && saved.roverPos.length >= 3 && isFiniteSafePos(saved.roverPos[0], saved.roverPos[1], quests.unlockedPassages) && Number.isFinite(saved.roverPos[2])) {
      const fullTurn = Math.PI * 2;
      const roverYaw = ((saved.roverPos[2] % fullTurn) + fullTurn) % fullTurn;
      rover.setTransform(saved.roverPos[0], saved.roverPos[1], roverYaw, quests.unlockedPassages);
    }
  }
}

hud.bindRouteButtons(
  (mode) => {
    if (mode) quests.setRouteMode(mode);
    else quests.toggleRouteMode();
    audio.playSwitch();
    persistSoon();
  },
  (lmId) => {
    quests.setTarget(lmId);
    audio.playSwitch();
    persistSoon();
  },
);

document.getElementById('start-btn').addEventListener('click', () => {
  started = true;
  audio.unlock();
  hud.setTitleOpen(false);
  audio.playChime();
});

document.getElementById('btn-continue-finale').addEventListener('click', () => {
  quests.finaleDismissed = true;
  hud.setFinaleVisible(false);
  audio.playChime();
  persistSoon();
});

hud.setTitleOpen(!started);

function syncAtmosphere(targetDusk, dt = 0.016, snap = false) {
  const k = snap ? 1 : Math.min(1, dt * 1.4);
  duskFactor += (targetDusk - duskFactor) * k;

  const isDawn = quests.beaconsLit.size >= 5 && forcedDusk === null;
  const targetPal = isDawn ? DAWN_PALETTE : DUSK_PALETTE;
  const t = Math.max(0, Math.min(1, duskFactor));

  const cDayTop = new THREE.Color(DAY_PALETTE.skyTop);
  const cDayMid = new THREE.Color(DAY_PALETTE.skyMid);
  const cDayHor = new THREE.Color(DAY_PALETTE.skyHorizon);
  const cDayFog = new THREE.Color(DAY_PALETTE.fog);
  const cDaySun = new THREE.Color(DAY_PALETTE.sunColor);
  const cDayCloud = new THREE.Color(DAY_PALETTE.cloudColor);
  const cDayHemiSky = new THREE.Color(DAY_PALETTE.hemiSky);
  const cDayHemiGnd = new THREE.Color(DAY_PALETTE.hemiGround);

  skyUniforms.uTopColor.value.copy(cDayTop).lerp(new THREE.Color(targetPal.skyTop), t);
  skyUniforms.uMidColor.value.copy(cDayMid).lerp(new THREE.Color(targetPal.skyMid), t);
  skyUniforms.uHorizonColor.value.copy(cDayHor).lerp(new THREE.Color(targetPal.skyHorizon), t);
  skyUniforms.uSunColor.value.copy(cDaySun).lerp(new THREE.Color(targetPal.sunColor), t);
  skyUniforms.uCloudColor.value.copy(cDayCloud).lerp(new THREE.Color(targetPal.cloudColor), t);
  fog.color.copy(cDayFog).lerp(new THREE.Color(targetPal.fog), t);

  sunLight.color.copy(skyUniforms.uSunColor.value);
  sunLight.intensity = 2.35 - t * 0.35;
  hemiLight.color.copy(cDayHemiSky).lerp(new THREE.Color(targetPal.hemiSky), t);
  hemiLight.groundColor.copy(cDayHemiGnd).lerp(new THREE.Color(targetPal.hemiGround), t);
  hemiLight.intensity = 1.35 - t * 0.2;
  rimLight.intensity = 1.45 - t * 0.7;

  // Exact daytime sun vector (0.45, 0.35, -0.86) illuminating the canyon vista & layered blue mountains!
  const sunElev = 0.35 - t * 0.19;
  const sunDir = new THREE.Vector3(0.45, sunElev, -0.86).normalize();
  skyUniforms.uSunDir.value.copy(sunDir);
  sunLight.position.copy(sunDir).multiplyScalar(220);
}

function getActiveActorPos() {
  return inRover ? rover.pos : player.pos;
}

function onWindRingTrigger(ring) {
  if (inRover) rover.applyWindBoost(ring.boostSpeed);
  else player.applyWindBoost();
  effects.triggerWindRingBurst(ring.x, ring.y, ring.z);
  quests.showToast('WIND RING BOOST', `${ring.label} · Energy Refilled`, 2.0);
  audio.playChime();
}

function relightNearbyBeacon() {
  const actorPos = getActiveActorPos();
  const nearbyBeacon = quests.getNearbyUnlitBeacon(actorPos.x, actorPos.z, 11.5);
  if (!nearbyBeacon) return false;
  const res = quests.lightBeacon(nearbyBeacon.landmark.id);
  if (!res.lit) return false;
  landmarks.setBeaconLit(nearbyBeacon.landmark.id, true);
  landmarks.setUnlockedPassages(quests.unlockedPassages);
  const bp = landmarks.getBeaconWorldPos(nearbyBeacon.landmark.id);
  if (bp) effects.triggerBeaconSurge(bp.x, bp.y, bp.z, isShotMode);
  player.lanternRaise = 1.0;
  audio.playBeaconLit();
  persistSoon();
  return true;
}

function recallRoverSafely() {
  const spot = findSafeLandingSpot(player.pos.x, player.pos.y, player.pos.z, player.yaw, quests.unlockedPassages, 'recall');
  rover.setTransform(spot.x, spot.z, player.yaw, quests.unlockedPassages);
  audio.playSwitch();
  quests.showToast('ROVER RECALLED', 'Solar Rover parked safely nearby', 2.2);
}

function toggleRoverMode() {
  if (inRover) {
    // Safe dismount validates height, walkability, and parapet clearance so player NEVER drops into the riverbed!
    const spot = findSafeLandingSpot(rover.pos.x, rover.pos.y, rover.pos.z, rover.yaw, quests.unlockedPassages, 'dismount');
    inRover = false;
    rover.driving = false;
    player.setVisible(true);
    player.pos.set(spot.x, spot.y, spot.z);
    player.vel.set(0, 0, 0);
    player.yaw = rover.yaw;
    player.onGround = true;
    player.mesh.position.copy(player.pos);
    audio.playSwitch();
    camRig.snapToTarget(player.pos);
  } else {
    const dist = Math.hypot(player.pos.x - rover.pos.x, player.pos.z - rover.pos.z);
    if (dist <= 6.8) {
      inRover = true;
      rover.driving = true;
      player.setVisible(false);
      audio.playSwitch();
      camRig.snapToTarget(rover.pos);
    }
  }
}

// Apply deterministic ?shot= preset if requested using the exact same live trigger callbacks!
if (isShotMode) {
  const preset = applyShotPreset(shotName, shotCam, {
    player,
    rover,
    quests,
    landmarks,
    effects,
    windRings,
    camRig,
    hud,
    onWindRingTrigger,
    relightNearbyBeacon,
    setInRover: (v) => { inRover = v; },
    setMapOpen: (v) => { mapOpen = v; hud.setMapOpen(v); },
    setForcedDusk: (d) => { forcedDusk = d; },
  });
  const initDusk = preset?.dusk !== undefined ? preset.dusk : quests.getSkyDuskFactor();
  syncAtmosphere(initDusk, 0.016, true);
} else {
  camRig.setAngles(2.22, 0.24, 12.0);
  camRig.snapToTarget(player.pos);
  syncAtmosphere(quests.getSkyDuskFactor(), 0.016, true);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Read-only state telemetry & minimal automated test helper (never alters normal gameplay UI).
window.__SUNRIDGE_STATE__ = () => ({
  mode: inRover ? 'rover' : 'foot',
  playerPos: { x: Number(player.pos.x.toFixed(2)), y: Number(player.pos.y.toFixed(2)), z: Number(player.pos.z.toFixed(2)) },
  playerYaw: Number(player.yaw.toFixed(3)),
  cameraYaw: Number(camRig.yaw.toFixed(3)),
  cameraPos: { x: Number(camera.position.x.toFixed(2)), y: Number(camera.position.y.toFixed(2)), z: Number(camera.position.z.toFixed(2)) },
  roverPos: { x: Number(rover.pos.x.toFixed(2)), y: Number(rover.pos.y.toFixed(2)), z: Number(rover.pos.z.toFixed(2)) },
  roverYaw: Number(rover.yaw.toFixed(3)),
  roverSpeed: Number(rover.speed.toFixed(2)),
  stamina: Number(player.stamina.toFixed(1)),
  maxStamina: player.maxStamina,
  staminaRegen: Number(player.staminaRegen.toFixed(2)),
  boost: Number(rover.boost.toFixed(1)),
  maxBoost: rover.maxBoost,
  boostRegen: Number(rover.boostRegen.toFixed(2)),
  capacityMultiplier: quests.getCapacityMultiplier(),
  activeTargetId: quests.activeTargetId,
  activeTargetPos: quests.getActiveTargetPos(),
  activeRouteMode: quests.activeRouteMode,
  routeComparison: currentRoute,
  beaconsLit: Array.from(quests.beaconsLit),
  landmarksDiscovered: Array.from(quests.discovered),
  relicsCollected: Array.from(quests.relicsCollected),
  unlockedPassages: { ...quests.unlockedPassages },
  finaleTriggered: quests.finaleTriggered,
  finaleDismissed: quests.finaleDismissed,
  skyDuskFactor: Number(duskFactor.toFixed(2)),
  mapOpen,
  windRings: windRings.getStates(),
});

window.__SUNRIDGE_TEST__ = {
  teleport(x, z, yaw = null, vehicle = false) {
    if (vehicle) {
      rover.setTransform(x, z, yaw ?? rover.yaw, quests.unlockedPassages);
      if (inRover) camRig.snapToTarget(rover.pos);
    } else {
      player.setPosition(x, z, yaw ?? player.yaw, quests.unlockedPassages);
      if (!inRover) camRig.snapToTarget(player.pos);
    }
  },
  getSurfaceHeight: (x, z) => getSurfaceHeight(x, z, quests.unlockedPassages),
  setTarget: (id) => quests.setTarget(id),
  setCameraYaw: (y) => {
    camRig.yaw = y;
    camRig.snapToTarget(getActiveActorPos());
  },
  projectToScreen(wx, wy, wz) {
    const v = new THREE.Vector3(wx, wy, wz).project(camera);
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight, z: v.z };
  },
  getCameraRightXZ() {
    const r = new THREE.Vector3();
    camera.matrixWorld.extractBasis(r, new THREE.Vector3(), new THREE.Vector3());
    const len = Math.hypot(r.x, r.z) || 1;
    return { x: r.x / len, z: r.z / len };
  },
  raycastMountains() {
    const rc = new THREE.Raycaster();
    const origins = [[-48, 28, 86], [40, 18, 20], [98, 14, 54], [122, 27, -34]];
    let hits = 0;
    let total = 0;
    for (const [ox, oy, oz] of origins) {
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        rc.set(new THREE.Vector3(ox, oy, oz), new THREE.Vector3(Math.cos(a), 0.06, Math.sin(a)).normalize());
        total++;
        if (rc.intersectObject(terrain.mountains, true).length > 0) hits++;
      }
    }
    return { hits, total };
  },
  advanceTime(sec) {
    // Useful in SwiftShader tests to advance ring cooldown without waiting wall clock unnecessarily.
    const steps = Math.max(1, Math.ceil(sec / 0.1));
    for (let i = 0; i < steps; i++) {
      windRings.update(sec / steps, simTime, null, null);
    }
  },
};

let lastTs = performance.now();
let simTime = 0;

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;
  simTime += dt;
  skyUniforms.uTime.value = simTime;

  if (started && !isShotMode) {
    if (input.consumePress('KeyM')) {
      mapOpen = !mapOpen;
      hud.setMapOpen(mapOpen);
      audio.playSwitch();
    }
    if (input.consumePress('KeyH')) {
      hintsVisible = !hintsVisible;
      hud.setHintsVisible(hintsVisible);
    }
    if (input.consumePress('KeyC')) {
      quests.toggleRouteMode();
      audio.playSwitch();
      persistSoon();
    }
    if (input.consumePress('Tab')) {
      quests.cycleTarget();
      audio.playSwitch();
      persistSoon();
    }
    if (input.consumePress('KeyN')) {
      audio.toggleMute();
    }
    if (input.consumePress('KeyR')) {
      inRover = false;
      rover.driving = false;
      player.setVisible(true);
      player.setPosition(WAYSTATION_POS.x - 1.5, WAYSTATION_POS.z - 2.0, 2.22, quests.unlockedPassages);
      rover.setTransform(WAYSTATION_POS.x + 5.8, WAYSTATION_POS.z - 4.2, 2.15, quests.unlockedPassages);
      camRig.snapToTarget(player.pos);
    }

    if (!mapOpen) {
      // Handle recall (V) before toggle (E) so V->E never drops an event.
      if (input.consumePress('KeyV') && !inRover) {
        recallRoverSafely();
      }
      if (input.consumePress('KeyE')) {
        toggleRoverMode();
      }
    }
  }

  const actorPos = getActiveActorPos();
  const capMult = quests.getCapacityMultiplier();

  if (started && !mapOpen && !isShotMode) {
    const rescued = player.update(dt, simTime, input, camRig.yaw, capMult, quests.unlockedPassages);
    if (rescued) {
      quests.showToast('DEEP WATER', 'Returned safely to the nearest bank', 2.0);
    }
    rover.update(dt, input, capMult, quests.unlockedPassages);

    if (inRover) {
      player.pos.copy(rover.pos);
      player.yaw = rover.yaw;
    }

    quests.checkProximity(
      actorPos.x,
      actorPos.z,
      () => { audio.playDiscover(); persistSoon(); },
      (relic) => { landmarks.setRelicCollected(relic.id, true); audio.playChime(); persistSoon(); },
    );

    const nearbyBeacon = quests.getNearbyUnlitBeacon(actorPos.x, actorPos.z, 11.5);
    if (nearbyBeacon && input.consumePress('KeyF')) {
      relightNearbyBeacon();
    }
    if (player.lanternRaise > 0 && !isShotMode) {
      player.lanternRaise = Math.max(0, player.lanternRaise - dt * 0.45);
    }

    // Real functional Wind Ring traversal with cooldown & boost feedback!
    windRings.update(dt, simTime, actorPos, onWindRingTrigger);

    camRig.update(dt, input, actorPos, inRover ? rover.yaw : player.yaw, inRover, rover.speed);
    audio.update(dt, !inRover, inRover ? rover.speed : player.speed, player.onGround);
    quests.updateToast(dt);

    if (quests.finaleTriggered && !quests.finaleDismissed) {
      hud.setFinaleVisible(true, quests);
    }

    saveTimer += dt;
    if (saveTimer > 3.5) {
      saveTimer = 0;
      persistSoon();
    }
  } else {
    // Keep idle animation alive (scarf waving, waterwheel, windmills, birds, beacons).
    player.animatePose(simTime, dt);
    windRings.update(dt, simTime, null, null);
    if (isShotMode) {
      player.maxStamina = Math.round(100 * capMult);
      player.stamina = player.maxStamina;
      rover.maxBoost = Math.round(100 * capMult);
      rover.boost = rover.maxBoost;
    }
  }

  // Update route graph, glowing ground ribbon, terrain, landmarks, props, effects.
  currentRoute = quests.getActiveRoute(actorPos.x, actorPos.z);
  effects.setRoute(currentRoute, quests.unlockedPassages);
  effects.update(dt, simTime, rover, inRover || shotName === 'rover', rover.windBoostTimer > 0 || player.windBoostTimer > 0);
  landmarks.update(dt, simTime);
  worldProps.update(simTime);
  const targetDusk = forcedDusk !== null ? forcedDusk : quests.getSkyDuskFactor();
  syncAtmosphere(targetDusk, dt, isShotMode);
  terrain.update(simTime, duskFactor);

  // Build contextual non-overlapping prompt text.
  let promptText = '';
  if (started && !mapOpen && !isShotMode) {
    const nb = quests.getNearbyUnlitBeacon(actorPos.x, actorPos.z, 11.5);
    if (nb) promptText = `[F] Relight ${nb.landmark.shortName} Beacon`;
    else if (inRover) promptText = '[E] Exit Solar Rover';
    else if (Math.hypot(player.pos.x - rover.pos.x, player.pos.z - rover.pos.z) <= 6.8) {
      promptText = '[E] Board Solar Rover';
    }
  }

  hud.update({
    playerPos: actorPos,
    cameraYaw: inRover ? rover.yaw : (isShotMode ? Math.atan2(currentRoute.targetX - actorPos.x, currentRoute.targetZ - actorPos.z) : camRig.yaw),
    inRover,
    speedKmh: (inRover ? Math.abs(rover.speed) : player.speed) * 3.1,
    stamina: player.stamina,
    maxStamina: player.maxStamina,
    boost: rover.boost,
    maxBoost: rover.maxBoost,
    windBoostActive: (inRover ? rover.windBoostTimer : player.windBoostTimer) > 0,
    quests,
    route: currentRoute,
    promptText,
    hidePromptForCover: shotName === 'explore',
    mapOpen,
  });

  if (mapOpen) {
    worldMap.drawFullMap(actorPos, inRover ? rover.yaw : player.yaw, rover.pos, currentRoute, quests);
  } else {
    worldMap.drawMinimap(actorPos, inRover ? rover.yaw : player.yaw, rover.pos, currentRoute, quests);
  }

  renderer.render(scene, camera);
  input.endFrame();
}

// Keep reference used for lint clarity.
void LANDMARKS;
void getLandmarkById;
void computeRouteComparison;

requestAnimationFrame(tick);
