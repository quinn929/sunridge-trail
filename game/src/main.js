import * as THREE from 'three';
import { COLORS, LANDMARKS } from './config.js';
import { createInput } from './input.js';
import { buildTerrain, getSurfaceHeight } from './terrain.js';
import { buildLandmarks } from './landmarks.js';
import { buildWorldProps } from './worldProps.js';
import { createCharacter } from './character.js';
import { createVehicle } from './vehicle.js';
import { createQuestSystem } from './quests.js';
import { createWorldMap } from './worldMap.js';
import { createCameraRig } from './camera.js';
import { createHud } from './hud.js';
import { createEffects } from './effects.js';
import { createAudio } from './audio.js';
import { applyShotPreset } from './shots.js';

function createSkyDome(scene) {
  const skyGeo = new THREE.SphereGeometry(2200, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(COLORS.skyTop) },
      midColor: { value: new THREE.Color(COLORS.skyMid) },
      horizonColor: { value: new THREE.Color(COLORS.skyHorizon) },
      sunDir: { value: new THREE.Vector3(-0.62, 0.27, -0.74).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      varying vec3 vWorldPos;
      void main() {
        vec3 d = normalize(vWorldPos);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
        col = mix(col, topColor, smoothstep(0.24, 0.78, h));
        float sunDot = max(dot(d, sunDir), 0.0);
        col += vec3(1.0, 0.85, 0.56) * pow(sunDot, 22.0) * 0.55;
        col += vec3(1.0, 0.96, 0.84) * smoothstep(0.997, 0.9994, sunDot) * 1.1;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);
  return sky;
}

function initGame() {
  const params = new URLSearchParams(window.location.search);
  const shotName = params.get('shot');
  const seed = Number(params.get('seed')) || 1;

  const canvas = document.getElementById('game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(COLORS.fog, 0.00034);

  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.5, 3200);
  createSkyDome(scene);

  // Golden-hour 3/4 side sunlight + cool sky hemisphere fill
  const hemi = new THREE.HemisphereLight(COLORS.hemiSky, COLORS.hemiGround, 1.05);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(COLORS.sunLight, 2.45);
  sun.position.set(-620, 290, -740);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 60;
  sun.shadow.camera.far = 2100;
  sun.shadow.camera.left = -750;
  sun.shadow.camera.right = 750;
  sun.shadow.camera.top = 750;
  sun.shadow.camera.bottom = -750;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const rim = new THREE.DirectionalLight(0x9bc5f0, 0.78);
  rim.position.set(420, 220, 560);
  scene.add(rim);

  const terrainApi = buildTerrain(scene);
  const landmarksApi = buildLandmarks(scene);
  const propsApi = buildWorldProps(scene, seed);
  const character = createCharacter(scene);
  const vehicle = createVehicle(scene);
  const quests = createQuestSystem(scene, landmarksApi);
  const worldMap = createWorldMap(quests);
  const cameraRig = createCameraRig(camera);
  const hud = createHud(quests, worldMap);
  const effects = createEffects(scene);
  const audio = createAudio();
  const input = createInput(canvas);

  let mode = 'title';
  let frozen = false;
  let elapsed = 0;
  let dustTimer = 0;

  hud.setTitleVisible(true);
  hud.setMapVisible(false);

  // Interactive world map click-to-route
  hud.el.worldmapCanvas.addEventListener('click', (e) => {
    const rect = hud.el.worldmapCanvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * hud.el.worldmapCanvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * hud.el.worldmapCanvas.height;
    const lm = worldMap.pickLandmarkAt(cx, cy, hud.el.worldmapCanvas.width);
    if (lm) {
      quests.setActiveTarget(lm.id);
      const activePos = vehicle.occupied ? vehicle.pos : character.pos;
      quests.computeRoute(activePos.x, activePos.z, lm.id);
      audio.playChime();
    }
  });

  function startPlaying() {
    audio.unlock();
    mode = 'playing';
    frozen = false;
    cameraRig.overrideShot = false;
    hud.setTitleVisible(false);
    hud.setMapVisible(false);
    hud.announce('Expedition started. Explore Sunridge Trail on foot or press E to drive the Solar Rover.');
  }

  hud.el.startBtn.addEventListener('click', startPlaying);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Initial pose
  character.setPose(-354, 294, 2.15);
  vehicle.setPose(-344, 302, 2.15);
  quests.computeRoute(character.pos.x, character.pos.z, quests.activeTargetId);
  cameraRig.snapToTarget(character.pos);

  if (shotName) {
    const preset = applyShotPreset(shotName, {
      character,
      vehicle,
      quests,
      cameraRig,
      hud,
      effects,
      landmarksApi,
    });
    mode = preset.mode;
    frozen = preset.freeze;
  }

  let lastTs = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;

    if (!frozen) {
      elapsed += dt;
    }

    if (mode === 'title') {
      if (!frozen) {
        const orbitYaw = 2.1 + Math.sin(elapsed * 0.12) * 0.25;
        cameraRig.setAngles(orbitYaw, 0.22, 18);
        cameraRig.snapToTarget(character.pos);
      }
      if (input.consumePress('Enter') || input.consumePress('Space')) {
        startPlaying();
      }
    } else if (!frozen) {
      if (input.consumePress('KeyM')) {
        mode = mode === 'map' ? 'playing' : 'map';
        hud.setMapVisible(mode === 'map');
        hud.announce(mode === 'map' ? 'World map opened.' : 'World map closed.');
      }
      if (input.consumePress('Escape') || input.consumePress('KeyP')) {
        if (mode === 'map') {
          mode = 'playing';
          hud.setMapVisible(false);
        } else {
          mode = 'title';
          hud.setTitleVisible(true);
        }
      }
      if (input.consumePress('KeyH')) hud.toggleHints();
      if (input.consumePress('KeyN')) audio.toggleMute();
      if (input.consumePress('Tab')) {
        quests.cycleTarget();
        audio.playChime();
      }

      if (mode === 'playing') {
        // Recall Rover nearby with V (run before E so recall + enter works cleanly)
        if (!vehicle.occupied && input.consumePress('KeyV')) {
          const rx = character.pos.x + Math.sin(character.yaw + 0.6) * 4.5;
          const rz = character.pos.z + Math.cos(character.yaw + 0.6) * 4.5;
          vehicle.setPose(rx, rz, character.yaw);
          audio.playSwitch();
          hud.announce('Solar Rover recalled nearby.');
        }

        const roverDistNow = Math.hypot(character.pos.x - vehicle.pos.x, character.pos.z - vehicle.pos.z);

        // Toggle on-foot <-> Solar Rover with E
        if (input.consumePress('KeyE')) {
          audio.unlock();
          if (vehicle.occupied) {
            vehicle.setOccupied(false);
            const exitX = vehicle.pos.x - Math.cos(vehicle.yaw) * 2.5;
            const exitZ = vehicle.pos.z + Math.sin(vehicle.yaw) * 2.5;
            character.setPose(exitX, exitZ, vehicle.yaw);
            character.visible = true;
            character.mesh.visible = true;
            audio.playSwitch();
            hud.announce('Stepped out on foot.');
          } else if (roverDistNow < 6.5) {
            vehicle.setOccupied(true);
            character.visible = false;
            character.mesh.visible = false;
            audio.playSwitch();
            hud.announce('Entered Solar Rover.');
          }
        }

        // Unstuck reset with R
        if (input.consumePress('KeyR')) {
          const outLm = LANDMARKS[0];
          character.setPose(outLm.x + 8, outLm.z - 6, 2.15);
          vehicle.setPose(outLm.x + 16, outLm.z + 2, 2.15);
          vehicle.setOccupied(false);
          character.visible = true;
          character.mesh.visible = true;
          hud.announce('Returned to Ranger Outpost.');
        }

        character.update(dt, input, cameraRig.yaw, vehicle.pos);
        vehicle.update(dt, input);

        const posNow = vehicle.occupied ? vehicle.pos : character.pos;
        const yawNow = vehicle.occupied ? vehicle.yaw : character.yaw;

        // Dust trails
        dustTimer += dt;
        if (vehicle.occupied && Math.abs(vehicle.speed) > 9 && dustTimer > 0.045) {
          dustTimer = 0;
          const rx = vehicle.pos.x - Math.sin(vehicle.yaw) * 1.6;
          const rz = vehicle.pos.z - Math.cos(vehicle.yaw) * 1.6;
          effects.spawnDust(rx, getSurfaceHeight(rx, rz), rz, vehicle.boosting ? 1.4 : 0.9);
        } else if (!vehicle.occupied && character.sprinting && character.onGround && dustTimer > 0.14) {
          dustTimer = 0;
          effects.spawnDust(character.pos.x, character.pos.y, character.pos.z, 0.55);
        }

        const qRes = quests.update(dt, elapsed, posNow.x, posNow.z, !vehicle.occupied, input, audio);
        if (qRes.event === 'beacon_lit') {
          effects.spawnBurst(qRes.beacon.x, qRes.beacon.y + 3.2, qRes.beacon.z, COLORS.beaconGold, 36);
          hud.announce(`Lit beacon at ${qRes.beacon.id}! ${quests.litBeacons.size} of 5 restored.`);
        }

        cameraRig.update(dt, input, posNow, yawNow, vehicle.occupied, vehicle.speed);
        audio.update(dt, !vehicle.occupied, vehicle.occupied ? vehicle.speed : character.speed, character.onGround);

        const nearRover = !vehicle.occupied && Math.hypot(character.pos.x - vehicle.pos.x, character.pos.z - vehicle.pos.z) < 6.5;
        hud.update(
          posNow.x,
          posNow.z,
          yawNow,
          cameraRig.yaw,
          !vehicle.occupied,
          vehicle.occupied ? vehicle.speed : character.speed,
          character.stamina,
          vehicle.boost,
          vehicle.pos,
          nearRover,
          Boolean(qRes.nearBeacon),
          false
        );
      } else if (mode === 'map') {
        const posNow = vehicle.occupied ? vehicle.pos : character.pos;
        const yawNow = vehicle.occupied ? vehicle.yaw : character.yaw;
        hud.update(
          posNow.x,
          posNow.z,
          yawNow,
          cameraRig.yaw,
          !vehicle.occupied,
          0,
          character.stamina,
          vehicle.boost,
          vehicle.pos,
          false,
          false,
          true
        );
      }
    } else {
      // Frozen deterministic screenshot frame: keep HUD synced
      const posNow = vehicle.occupied ? vehicle.pos : character.pos;
      const yawNow = vehicle.occupied ? vehicle.yaw : character.yaw;
      const nearRover = !vehicle.occupied && Math.hypot(character.pos.x - vehicle.pos.x, character.pos.z - vehicle.pos.z) < 6.5;
      const nearBeacon = !vehicle.occupied && Boolean(quests.findNearestBeacon(posNow.x, posNow.z));
      hud.update(
        posNow.x,
        posNow.z,
        yawNow,
        cameraRig.yaw,
        !vehicle.occupied,
        vehicle.occupied ? vehicle.speed : character.speed,
        character.stamina,
        vehicle.boost,
        vehicle.pos,
        nearRover,
        nearBeacon,
        mode === 'map'
      );
    }

    if (!frozen) {
      terrainApi.update(dt);
      landmarksApi.update(elapsed, quests.activeTargetId);
      propsApi.update(elapsed);
      effects.update(dt, elapsed, quests.routePoints);
    }

    renderer.render(scene, camera);
    input.endFrame();
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

initGame();
