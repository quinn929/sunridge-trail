import * as THREE from 'three';
import { LANDMARKS, RELIC_COORDS, ROAD_SEGMENTS } from './config.js';
import { getSurfaceHeight } from './terrain.js';

function buildRoadGraph() {
  const nodes = [];
  const adj = new Map();

  function getOrAddNode(x, z) {
    for (let i = 0; i < nodes.length; i++) {
      if (Math.hypot(nodes[i].x - x, nodes[i].z - z) < 4) return i;
    }
    const idx = nodes.length;
    nodes.push({ x, z });
    adj.set(idx, []);
    return idx;
  }

  for (const [, , pts] of ROAD_SEGMENTS) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = getOrAddNode(pts[i][0], pts[i][1]);
      const b = getOrAddNode(pts[i + 1][0], pts[i + 1][1]);
      const dist = Math.hypot(nodes[b].x - nodes[a].x, nodes[b].z - nodes[a].z);
      adj.get(a).push({ to: b, dist });
      adj.get(b).push({ to: a, dist });
    }
  }

  return { nodes, adj };
}

export function createQuestSystem(scene, landmarksApi) {
  const graph = buildRoadGraph();

  // Build 3D Field Relic pickups
  const relicGroup = new THREE.Group();
  const relicGeo = new THREE.OctahedronGeometry(0.95, 0);
  const relicRingGeo = new THREE.TorusGeometry(1.35, 0.08, 8, 20);
  const relicMat = new THREE.MeshStandardMaterial({
    color: 0x62f4e3,
    emissive: 0x26bfa9,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const relics = RELIC_COORDS.map(([rx, rz], idx) => {
    const g = new THREE.Group();
    const ry = getSurfaceHeight(rx, rz) + 1.4;
    g.position.set(rx, ry, rz);
    const gem = new THREE.Mesh(relicGeo, relicMat);
    const ring = new THREE.Mesh(relicRingGeo, relicMat);
    ring.rotation.x = Math.PI / 2;
    g.add(gem, ring);
    relicGroup.add(g);
    return { id: idx, x: rx, y: ry, z: rz, collected: false, mesh: g, gem, ring };
  });
  scene.add(relicGroup);

  const discovered = new Set(['outpost']);
  const litBeacons = new Set();
  const state = {
    discovered,
    litBeacons,
    relics,
    relicCount: 0,
    activeTargetId: 'aqueduct',
    routePoints: [],
    roadMeters: 0,
    shortcutMeters: 0,
    lastRouteKey: '',
    supplyActive: true,
    supplyDone: false,
    supplyTargetId: 'lighthouse',
    bannerTimer: 0,
    bannerKicker: '',
    bannerTitle: '',
    bannerSub: '',

    getCapacityMultiplier() {
      return 1 + state.relicCount * 0.12;
    },

    getTargetLandmark() {
      return LANDMARKS.find((l) => l.id === state.activeTargetId) || LANDMARKS[1];
    },

    setActiveTarget(id) {
      if (LANDMARKS.some((l) => l.id === id)) {
        state.activeTargetId = id;
        state.lastRouteKey = '';
      }
    },

    cycleTarget() {
      const order = LANDMARKS.filter((l) => l.hasBeacon && !litBeacons.has(l.id));
      const pool = order.length > 0 ? order : LANDMARKS;
      const curIdx = pool.findIndex((l) => l.id === state.activeTargetId);
      const next = pool[(curIdx + 1) % pool.length];
      state.setActiveTarget(next.id);
    },

    showBanner(kicker, title, sub, duration = 4.2) {
      state.bannerKicker = kicker;
      state.bannerTitle = title;
      state.bannerSub = sub;
      state.bannerTimer = duration;
    },

    lightBeacon(id, silent = false) {
      if (litBeacons.has(id)) return false;
      litBeacons.add(id);
      discovered.add(id);
      landmarksApi.setBeaconLit(id, true);
      const lm = LANDMARKS.find((l) => l.id === id);
      if (!silent && lm) {
        state.showBanner(
          'BEACON LIT',
          lm.name.toUpperCase(),
          `${litBeacons.size} / 5 Ancient Beacons Restored`
        );
      }
      if (state.activeTargetId === id) {
        const nextUnlit = LANDMARKS.find((l) => l.hasBeacon && !litBeacons.has(l.id));
        if (nextUnlit) state.activeTargetId = nextUnlit.id;
      }
      state.lastRouteKey = '';
      return true;
    },

    computeRoute(fromX, fromZ, targetId = state.activeTargetId) {
      const target = LANDMARKS.find((l) => l.id === targetId);
      if (!target) return [];

      let startNode = 0;
      let startBest = Infinity;
      let endNode = 0;
      let endBest = Infinity;

      for (let i = 0; i < graph.nodes.length; i++) {
        const n = graph.nodes[i];
        const ds = Math.hypot(n.x - fromX, n.z - fromZ);
        if (ds < startBest) {
          startBest = ds;
          startNode = i;
        }
        const de = Math.hypot(n.x - target.x, n.z - target.z);
        if (de < endBest) {
          endBest = de;
          endNode = i;
        }
      }

      const dist = new Array(graph.nodes.length).fill(Infinity);
      const prev = new Array(graph.nodes.length).fill(-1);
      const visited = new Array(graph.nodes.length).fill(false);
      dist[startNode] = 0;

      for (let step = 0; step < graph.nodes.length; step++) {
        let u = -1;
        for (let i = 0; i < graph.nodes.length; i++) {
          if (!visited[i] && (u === -1 || dist[i] < dist[u])) u = i;
        }
        if (u === -1 || dist[u] === Infinity || u === endNode) break;
        visited[u] = true;
        for (const edge of graph.adj.get(u)) {
          const alt = dist[u] + edge.dist;
          if (alt < dist[edge.to]) {
            dist[edge.to] = alt;
            prev[edge.to] = u;
          }
        }
      }

      const pathNodes = [];
      let cur = endNode;
      while (cur !== -1) {
        pathNodes.push(graph.nodes[cur]);
        if (cur === startNode) break;
        cur = prev[cur];
      }
      pathNodes.reverse();

      const raw = [[fromX, fromZ], ...pathNodes.map((n) => [n.x, n.z]), [target.x, target.z]];
      let totalRoad = 0;
      for (let i = 0; i < raw.length - 1; i++) {
        totalRoad += Math.hypot(raw[i + 1][0] - raw[i][0], raw[i + 1][1] - raw[i][1]);
      }
      state.roadMeters = Math.round(totalRoad);
      state.shortcutMeters = Math.round(Math.hypot(target.x - fromX, target.z - fromZ));

      const dense = [];
      for (let i = 0; i < raw.length - 1; i++) {
        const [ax, az] = raw[i];
        const [bx, bz] = raw[i + 1];
        const segLen = Math.hypot(bx - ax, bz - az);
        if (segLen < 2) continue;
        const count = Math.max(1, Math.floor(segLen / 18));
        for (let s = 0; s < count; s++) {
          const t = s / count;
          dense.push([ax + (bx - ax) * t, az + (bz - az) * t]);
        }
      }
      dense.push([target.x, target.z]);
      state.routePoints = dense;
      return dense;
    },

    findNearestBeacon(px, pz) {
      for (const b of landmarksApi.beacons) {
        if (!b.lit && Math.hypot(px - b.x, pz - b.z) < 9.5) {
          return b;
        }
      }
      return null;
    },

    update(dt, time, px, pz, onFoot, input, audio) {
      if (state.bannerTimer > 0) {
        state.bannerTimer = Math.max(0, state.bannerTimer - dt);
      }

      for (const lm of LANDMARKS) {
        if (!discovered.has(lm.id) && Math.hypot(px - lm.x, pz - lm.z) < lm.radius + 18) {
          discovered.add(lm.id);
          audio?.playDiscover();
          if (state.supplyActive && !state.supplyDone && lm.id === state.supplyTargetId) {
            state.supplyDone = true;
            state.showBanner('SUPPLIES DELIVERED', lm.name.toUpperCase(), 'Harbor Beacon Resupplied · +Solar Cell');
          } else {
            state.showBanner('LANDMARK DISCOVERED', lm.name.toUpperCase(), lm.desc);
          }
        }
      }

      for (const r of relics) {
        if (r.collected) continue;
        r.gem.rotation.y = time * 1.8 + r.id;
        r.ring.rotation.z = time * 1.2;
        r.mesh.position.y = r.y + Math.sin(time * 2.5 + r.id) * 0.25;
        if (Math.hypot(px - r.x, pz - r.z) < 4.5) {
          r.collected = true;
          r.mesh.visible = false;
          state.relicCount++;
          audio?.playChime();
          state.showBanner(
            'RELIC COLLECTED',
            `VALLEY RELIC #${r.id + 1}`,
            `${state.relicCount} / 8 Found · +12% Stamina & Solar Boost`,
            3.0
          );
        }
      }

      const key = `${Math.round(px / 18)},${Math.round(pz / 18)}:${state.activeTargetId}`;
      if (key !== state.lastRouteKey) {
        state.lastRouteKey = key;
        state.computeRoute(px, pz, state.activeTargetId);
      }

      const nearBeacon = onFoot ? state.findNearestBeacon(px, pz) : null;
      if (nearBeacon && input.consumePress('KeyF')) {
        state.lightBeacon(nearBeacon.id);
        audio?.playBeaconLit();
        return { event: 'beacon_lit', beacon: nearBeacon };
      }

      return { event: null, nearBeacon };
    },
  };

  return state;
}
