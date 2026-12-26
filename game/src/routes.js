import {
  BRIDGE_ROAD_PATHS,
  FORD_TRAIL_PATHS,
  WINDSAIL_PATH,
  LANDMARKS,
  WIND_RINGS,
  RELICS,
  WATER_LEVEL,
  AQUEDUCT_X_MIN,
  AQUEDUCT_X_MAX,
  AQUEDUCT_Z,
  AQUEDUCT_HALF_W,
  getLandmarkById,
  getLandmarkTargetPos,
} from './config.js';
import { getSurfaceHeight } from './terrain.js';

function keyOf(x, z) {
  return `${Math.round(x)},${Math.round(z)}`;
}

function buildGraph(unlockedPassages = {}) {
  const nodes = new Map();
  const adj = new Map();

  function addNode(x, z) {
    const k = keyOf(x, z);
    if (!nodes.has(k)) {
      nodes.set(k, { key: k, x, z });
      adj.set(k, []);
    }
    return k;
  }

  function addPath(path) {
    const pts = path.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const ka = addNode(ax, az);
      const kb = addNode(bx, bz);
      const len = Math.hypot(bx - ax, bz - az);
      adj.get(ka).push({ to: kb, len, kind: path.kind });
      adj.get(kb).push({ to: ka, len, kind: path.kind });
    }
  }

  for (const p of BRIDGE_ROAD_PATHS) addPath(p);
  for (const p of FORD_TRAIL_PATHS) addPath(p);
  if (unlockedPassages.windSail) addPath(WINDSAIL_PATH);

  // Anchor landmark & interactive beacon nodes only if NOT already wired into the road graph,
  // avoiding forced diagonal edges (e.g. (98,10)->(40,20)) cutting off the Aqueduct side!
  for (const lm of LANDMARKS) {
    const kl = addNode(lm.x, lm.z);
    if (lm.hasBeacon && lm.beaconX !== undefined && lm.beaconZ !== undefined) {
      const kb = addNode(lm.beaconX, lm.beaconZ);
      if (kb !== kl && adj.get(kb).length === 0 && adj.get(kl).length === 0) {
        const len = Math.hypot(lm.x - lm.beaconX, lm.z - lm.beaconZ);
        adj.get(kb).push({ to: kl, len, kind: 'bridge' });
        adj.get(kl).push({ to: kb, len, kind: 'bridge' });
      }
    }
  }
  return { nodes, adj };
}

function segmentCrossesAqueductParapet(ax, az, bx, bz) {
  const zMin = AQUEDUCT_Z - AQUEDUCT_HALF_W;
  const zMax = AQUEDUCT_Z + AQUEDUCT_HALF_W;
  const xMin = AQUEDUCT_X_MIN + 1.0;
  const xMax = AQUEDUCT_X_MAX - 1.0;
  const dz = bz - az;
  if (Math.abs(dz) < 1e-5) return false;
  for (const zp of [zMin, zMax]) {
    if ((az - zp) * (bz - zp) < 0) {
      const t = (zp - az) / dz;
      const ix = ax + (bx - ax) * t;
      if (ix > xMin && ix < xMax) return true;
    }
  }
  return false;
}

function segmentCrossesDeepWater(ax, az, bx, bz, unlockedPassages) {
  if (segmentCrossesAqueductParapet(ax, az, bx, bz)) return true;
  const dist = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(4, Math.ceil(dist / 4.5));
  let prevY = getSurfaceHeight(ax, az, unlockedPassages);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = ax + (bx - ax) * t;
    const z = az + (bz - az) * t;
    const y = getSurfaceHeight(x, z, unlockedPassages);
    if (y < WATER_LEVEL - 0.15 || Math.abs(y - prevY) > 4.2) return true;
    prevY = y;
  }
  return false;
}

function nearestReachableNodeKey(graph, x, z, allowedKinds, unlockedPassages) {
  let bestDry = null;
  let bestDryD = Infinity;
  let bestAny = null;
  let bestAnyD = Infinity;

  for (const [k, n] of graph.nodes.entries()) {
    const edges = graph.adj.get(k) || [];
    if (!edges.some((e) => allowedKinds.has(e.kind))) continue;
    const d = Math.hypot(n.x - x, n.z - z);
    if (d < bestAnyD) {
      bestAnyD = d;
      bestAny = k;
    }
    if (d < bestDryD && !segmentCrossesDeepWater(x, z, n.x, n.z, unlockedPassages)) {
      bestDryD = d;
      bestDry = k;
    }
  }
  return bestDry || bestAny;
}

function dijkstra(graph, startKey, endKey, allowedKinds, biasFord = false) {
  if (!startKey || !endKey) return null;
  if (startKey === endKey) {
    const n = graph.nodes.get(endKey);
    return { points: [{ x: n.x, z: n.z }], meters: 0, usesFord: false, usesWindSail: false };
  }

  const dist = new Map();
  const realDist = new Map();
  const prev = new Map();
  const unvisited = new Set(graph.nodes.keys());

  dist.set(startKey, 0);
  realDist.set(startKey, 0);

  while (unvisited.size > 0) {
    let cur = null;
    let best = Infinity;
    for (const k of unvisited) {
      const d = dist.get(k);
      if (d !== undefined && d < best) {
        best = d;
        cur = k;
      }
    }
    if (cur === null || cur === endKey) break;
    unvisited.delete(cur);

    for (const edge of graph.adj.get(cur) || []) {
      if (!allowedKinds.has(edge.kind)) continue;
      const weightMult = biasFord && (edge.kind === 'ford' || edge.kind === 'windsail') ? 0.85 : 1.0;
      const altCost = dist.get(cur) + edge.len * weightMult;
      if (altCost < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, altCost);
        realDist.set(edge.to, realDist.get(cur) + edge.len);
        prev.set(edge.to, { from: cur, kind: edge.kind });
      }
    }
  }

  if (!prev.has(endKey)) return null;

  const pts = [];
  let usesFord = false;
  let usesWindSail = false;
  let cur = endKey;
  while (cur) {
    const n = graph.nodes.get(cur);
    pts.push({ x: n.x, z: n.z });
    const p = prev.get(cur);
    if (!p) break;
    if (p.kind === 'ford') usesFord = true;
    if (p.kind === 'windsail') usesWindSail = true;
    cur = p.from;
  }
  pts.reverse();
  return {
    points: pts,
    meters: Math.round(realDist.get(endKey) || 0),
    usesFord,
    usesWindSail,
  };
}

function densifyPolyline(points, spacing = 6.5) {
  if (points.length <= 1) return points.slice();
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(d / spacing));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    }
  }
  out.push({ ...points[points.length - 1] });
  return out;
}

function computePathMeters(pts) {
  let sum = 0;
  for (let i = 1; i < pts.length; i++) {
    sum += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  }
  return Math.round(sum);
}

function countNearRoute(pts, items, radius = 14) {
  let count = 0;
  for (const item of items) {
    let hit = false;
    for (const p of pts) {
      if (Math.hypot(p.x - item.x, p.z - item.z) <= radius) {
        hit = true;
        break;
      }
    }
    if (hit) count++;
  }
  return count;
}

/**
 * Single source of truth for navigation, distance readouts, 3D route ribbon, and world map.
 * Never emits straight-line water crossings; reward hints reflect live wind rings & remaining relics.
 */
export function computeRouteComparison(
  fromX,
  fromZ,
  targetId,
  activeMode = 'bridge',
  unlockedPassages = {},
  relicsCollected = new Set(),
) {
  const lm = getLandmarkById(targetId);
  const tgt = getLandmarkTargetPos(lm);
  const tx = tgt.x;
  const tz = tgt.z;
  const directDist = Math.hypot(tx - fromX, tz - fromZ);
  const arrived = directDist <= 6.5;

  const graph = buildGraph(unlockedPassages);
  const bridgeKinds = new Set(['bridge']);
  const fordKinds = unlockedPassages.windSail ? new Set(['bridge', 'ford', 'windsail']) : new Set(['bridge', 'ford']);

  const endBridgeKey = nearestReachableNodeKey(graph, tx, tz, bridgeKinds, unlockedPassages);
  const endFordKey = nearestReachableNodeKey(graph, tx, tz, fordKinds, unlockedPassages);
  const startBridgeKey = nearestReachableNodeKey(graph, fromX, fromZ, bridgeKinds, unlockedPassages);
  const startFordKey = nearestReachableNodeKey(graph, fromX, fromZ, fordKinds, unlockedPassages);

  const finalizeRoute = (raw) => {
    if (arrived || !raw) {
      return {
        points: [{ x: fromX, z: fromZ }, { x: tx, z: tz }],
        coarsePoints: [{ x: fromX, z: fromZ }, { x: tx, z: tz }],
        meters: arrived ? 0 : Math.round(directDist),
        arrived,
        usesFord: false,
        usesWindSail: false,
      };
    }

    const pts = raw.points.slice();
    // Avoid backward hooks: if player is already ahead of p0 along p0->p1 on dry ground, start at p1.
    if (pts.length >= 2) {
      const p0 = pts[0];
      const p1 = pts[1];
      const segDx = p1.x - p0.x;
      const segDz = p1.z - p0.z;
      const ahead = (fromX - p0.x) * segDx + (fromZ - p0.z) * segDz > 0;
      if (ahead && !segmentCrossesDeepWater(fromX, fromZ, p1.x, p1.z, unlockedPassages)) {
        pts[0] = { x: fromX, z: fromZ };
      } else if (Math.hypot(fromX - p0.x, fromZ - p0.z) > 2.5 && !segmentCrossesDeepWater(fromX, fromZ, p0.x, p0.z, unlockedPassages)) {
        pts.unshift({ x: fromX, z: fromZ });
      }
    } else if (pts.length === 1 && Math.hypot(fromX - pts[0].x, fromZ - pts[0].z) > 2.5 && !segmentCrossesDeepWater(fromX, fromZ, pts[0].x, pts[0].z, unlockedPassages)) {
      pts.unshift({ x: fromX, z: fromZ });
    }
    const last = pts[pts.length - 1];
    if (last && Math.hypot(tx - last.x, tz - last.z) > 0.25) {
      pts.push({ x: tx, z: tz });
    } else if (last) {
      pts[pts.length - 1] = { x: tx, z: tz };
    }

    const dense = densifyPolyline(pts, 6.5);
    return {
      points: dense,
      coarsePoints: pts,
      meters: computePathMeters(dense),
      arrived: false,
      usesFord: raw.usesFord,
      usesWindSail: raw.usesWindSail,
    };
  };

  let bridgeRaw = dijkstra(graph, startBridgeKey, endBridgeKey, bridgeKinds, false);
  let fordRaw = dijkstra(graph, startFordKey, endFordKey, fordKinds, true);

  // If the player is stranded mid-ford (e.g. (14,68)) with no direct dry bridge node,
  // exit along the dry ford causeway to the nearest connected bridge hub first, then take bridge edges.
  if (startBridgeKey && segmentCrossesDeepWater(fromX, fromZ, graph.nodes.get(startBridgeKey).x, graph.nodes.get(startBridgeKey).z, unlockedPassages)) {
    const exitToHub = dijkstra(graph, startFordKey, endBridgeKey, fordKinds, false);
    if (exitToHub) {
      // Prefer shortest dry ford exit to any bridge junction node, then continue solely along bridge edges.
      let bestCombined = null;
      for (const [k, n] of graph.nodes.entries()) {
        const edges = graph.adj.get(k) || [];
        if (!edges.some((e) => e.kind === 'bridge')) continue;
        const leg1 = dijkstra(graph, startFordKey, k, new Set(['ford']), false);
        if (!leg1) continue;
        const leg2 = dijkstra(graph, k, endBridgeKey, bridgeKinds, false);
        if (!leg2) continue;
        const tot = leg1.meters + leg2.meters;
        if (!bestCombined || tot < bestCombined.meters) {
          bestCombined = {
            points: [...leg1.points, ...leg2.points.slice(1)],
            meters: tot,
            usesFord: true,
            usesWindSail: leg2.usesWindSail,
          };
        }
        void n;
      }
      if (bestCombined) bridgeRaw = bestCombined;
    }
  }

  // If disconnected, try connecting via Waystation (dry hub) using allowed graph edges only.
  if (!bridgeRaw) {
    const hub = keyOf(-48, 86);
    bridgeRaw = dijkstra(graph, hub, endBridgeKey, bridgeKinds, false);
  }
  if (!fordRaw) {
    fordRaw = bridgeRaw;
  }

  const b = finalizeRoute(bridgeRaw);
  const f = finalizeRoute(fordRaw);

  const windRingsCount = arrived ? 0 : countNearRoute(b.points, WIND_RINGS, 14);
  const uncollectedRelics = RELICS.filter((r) => !relicsCollected.has(r.id));
  const fordRelicsCount = arrived ? 0 : countNearRoute(f.points, uncollectedRelics, 14);
  const savedMeters = Math.max(0, b.meters - f.meters);

  const bridgeHint = arrived
    ? 'Arrived at beacon'
    : windRingsCount > 0
      ? `${windRingsCount} Wind Ring${windRingsCount > 1 ? 's' : ''} · Recharge`
      : 'Drivable Rover Road';

  const fordBits = [];
  if (!arrived && savedMeters >= 10) fordBits.push(`-${savedMeters}m`);
  if (!arrived && fordRelicsCount > 0) fordBits.push(`${fordRelicsCount} Relic${fordRelicsCount > 1 ? 's' : ''} (+${fordRelicsCount * 12}%)`);
  if (!arrived && f.usesWindSail) fordBits.push('Sky-Bridge');
  const fordHint = arrived ? 'Arrived at beacon' : fordBits.length > 0 ? fordBits.join(' · ') : 'Foot Trail';

  const bridge = {
    mode: 'bridge',
    label: 'Bridge Road',
    shortLabel: 'BRIDGE',
    tag: windRingsCount > 0 ? 'ROVER · WIND RINGS' : 'ROVER ROAD',
    rewardHint: bridgeHint,
    windRingsCount,
    color: '#34d8e8',
    ...b,
    usesWindRings: windRingsCount > 0,
  };

  const ford = {
    mode: 'ford',
    label: f.usesWindSail ? 'Ford & Sky-Bridge' : 'Tidal Ford Trail',
    shortLabel: f.usesWindSail ? 'FORD+SAIL' : 'FORD',
    tag: fordRelicsCount > 0 ? `FOOT · ${fordRelicsCount} RELICS` : 'FOOT TRAIL',
    rewardHint: fordHint,
    relicsCount: fordRelicsCount,
    color: '#ff9642',
    ...f,
    usesWindRings: false,
  };

  const active = activeMode === 'ford' ? ford : bridge;
  const alternate = activeMode === 'ford' ? bridge : ford;

  return {
    targetId: lm.id,
    targetName: lm.name,
    targetShortName: lm.shortName,
    targetX: tx,
    targetZ: tz,
    arrived,
    activeMode: active.mode,
    active,
    alternate,
    bridge,
    ford,
    savedMeters,
  };
}
