import { getSurfaceHeight } from './terrain.js';

export function applyShotPreset(shotName, ctx) {
  const { character, vehicle, quests, cameraRig, hud, effects, landmarksApi } = ctx;

  if (!shotName || shotName === 'title') {
    if (shotName === 'title') {
      hud.setTitleVisible(true);
      hud.setMapVisible(false);
    }
    return { mode: shotName === 'title' ? 'title' : 'playing', freeze: shotName === 'title' };
  }

  hud.setTitleVisible(false);

  if (shotName === 'explore') {
    // Cover shot: Side-by-side Explorer + Solar Rover on trail overlooking Aqueduct, River, Windmills, and Observatory
    quests.discovered.add('outpost');
    quests.discovered.add('aqueduct');
    quests.discovered.add('lighthouse');
    quests.discovered.add('monolith');
    quests.lightBeacon('aqueduct', true);
    quests.lightBeacon('lighthouse', true);
    quests.relicCount = 3;
    quests.setActiveTarget('windmill');

    character.setPose(-108, 92, 2.22);
    vehicle.setOccupied(false);
    vehicle.setPose(-103.5, 95.5, 2.12);
    quests.computeRoute(-108, 92, 'windmill');

    const cy = getSurfaceHeight(-118, 103) + 5.2;
    cameraRig.setShotFraming([-118, cy, 103], [85, 37, -45], 54);
    landmarksApi.update(1.4, 'windmill');
    effects.update(0.016, 1.4, quests.routePoints);
    return { mode: 'playing', freeze: true };
  }

  if (shotName === 'rover') {
    // Driving Solar Rover across Sunspire Aqueduct toward Windmill Plateau
    quests.discovered.add('outpost');
    quests.discovered.add('aqueduct');
    quests.discovered.add('lighthouse');
    quests.lightBeacon('lighthouse', true);
    quests.relicCount = 4;
    quests.setActiveTarget('windmill');

    vehicle.setOccupied(true);
    vehicle.setPose(38, 20, 1.56);
    vehicle.speed = 34.5;
    vehicle.boosting = true;
    character.visible = false;
    character.mesh.visible = false;
    quests.computeRoute(38, 20, 'windmill');

    // Closer dramatic 3/4 canyon bridge framing showing larger Rover, sandstone arches, turquoise river, and Windmills
    cameraRig.setShotFraming([10, 49.6, 36.5], [75, 46, -22], 56);
    for (let i = 0; i < 20; i++) {
      effects.spawnDust(36 - i * 0.9, 44.3, 20 + (i % 2 === 0 ? -0.85 : 0.85), 1.35);
    }
    effects.update(0.08, 2.2, quests.routePoints);
    landmarksApi.update(2.2, 'windmill');
    return { mode: 'playing', freeze: true };
  }

  if (shotName === 'map') {
    quests.discovered.add('outpost');
    quests.discovered.add('aqueduct');
    quests.discovered.add('lighthouse');
    quests.lightBeacon('aqueduct', true);
    quests.lightBeacon('lighthouse', true);
    quests.relicCount = 4;
    quests.setActiveTarget('windmill');

    character.setPose(-195, 165, 2.2);
    vehicle.setOccupied(false);
    vehicle.setPose(-205, 173, 2.2);
    quests.computeRoute(-195, 165, 'windmill');
    cameraRig.setShotFraming([-215, 76, 195], [80, 26, -30], 54);
    hud.setMapVisible(true);
    landmarksApi.update(3.1, 'windmill');
    effects.update(0.016, 3.1, quests.routePoints);
    return { mode: 'map', freeze: true };
  }

  if (shotName === 'beacon') {
    // Explorer on foot at Windmill Plateau lighting the 3rd Beacon
    quests.discovered.add('outpost');
    quests.discovered.add('aqueduct');
    quests.discovered.add('lighthouse');
    quests.lightBeacon('aqueduct', true);
    quests.lightBeacon('lighthouse', true);
    quests.relicCount = 5;

    const bx = 326;
    const bz = -282;
    character.setPose(318, -276, 2.38);
    vehicle.setOccupied(false);
    vehicle.setPose(298, -252, 2.4);
    quests.lightBeacon('windmill', false);
    quests.showBanner('BEACON LIT', 'WINDMILL PLATEAU', '3 / 5 Ancient Beacons Restored', 9.0);
    quests.setActiveTarget('observatory');
    quests.computeRoute(318, -276, 'observatory');

    const camY = getSurfaceHeight(292, -252) + 5.2;
    cameraRig.setShotFraming([292, camY, -252], [332, getSurfaceHeight(bx, bz) + 12.5, -276], 58);
    effects.spawnBurst(bx, getSurfaceHeight(bx, bz) + 3.5, bz, 0xffcf67, 36);
    effects.update(0.06, 4.0, quests.routePoints);
    landmarksApi.update(4.0, 'observatory');
    return { mode: 'playing', freeze: true };
  }

  return { mode: 'playing', freeze: false };
}
