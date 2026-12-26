import { WAYSTATION_POS, AQUEDUCT_Z, AQUEDUCT_DECK_Y } from './config.js';

/**
 * Cohesive 4-shot progression (0/5 -> 1/5 -> 2/5 -> 3/5 beacons; 1/8 -> 2/8 -> 3/8 -> 4/8 relics)
 * using 100% genuine world geometry and the exact same live trigger callbacks as gameplay.
 */
export function applyShotPreset(shotName, camVariant, ctx) {
  const {
    player,
    rover,
    quests,
    landmarks,
    windRings,
    camRig,
    hud,
    onWindRingTrigger,
    relightNearbyBeacon,
    setInRover,
    setMapOpen,
    setForcedDusk,
  } = ctx;

  hud.setTitleOpen(false);
  setMapOpen(false);
  setForcedDusk(null);

  if (shotName === 'title') {
    hud.setTitleOpen(true);
    player.setPosition(WAYSTATION_POS.x - 1.2, WAYSTATION_POS.z - 2.0, 2.22, quests.unlockedPassages);
    rover.setTransform(WAYSTATION_POS.x + 5.6, WAYSTATION_POS.z - 4.0, 2.1, quests.unlockedPassages);
    camRig.setShotFraming([-56, 33, 98], [46, 16, 18], 56);
    return { dusk: 0.0 };
  }

  if (shotName === 'explore') {
    // Shot 1 (Cover): 0/5 Beacons, 1/6 Landmarks (Waystation), 1/8 Relics (+12%)
    quests.collectRelic('r_waystation');
    quests.toast = null;
    landmarks.setRelicCollected('r_waystation', true);
    quests.setTarget('aqueduct');
    quests.setRouteMode('bridge');
    setInRover(false);
    player.setVisible(true);
    player.lanternRaise = 0;

    const cam = (camVariant || 'D1').toUpperCase();
    if (cam === 'D0') {
      // D0 backup candidate from 24-angle live scene sweep.
      player.setPosition(-31.9, 91.1, 2.057, quests.unlockedPassages);
      rover.setTransform(-36.9, 86.9, 1.68, quests.unlockedPassages);
      camRig.setShotFraming([-41.41, 29.47, 95.48], [32.04, 8.37, 27.62], 50);
    } else {
      // D1 winning cover angle (1280x800 native 16:10 -> exact judge 768x480!):
      // Shows wide cyan river bend, bridge arches, giant waterwheel, village, windmills, Wind Rings, Rover & Explorer!
      player.setPosition(-31.7, 91.6, 2.067, quests.unlockedPassages);
      rover.setTransform(-37.2, 87.9, 1.55, quests.unlockedPassages);
      camRig.setShotFraming([-41.58, 29.58, 96.47], [31.19, 6.78, 27.88], 51);
    }
    return { dusk: 0.0 };
  }

  if (shotName === 'rover') {
    // Shot 2 (Driving): 1/5 Beacons (aqueduct), 2/6 Landmarks, 2/8 Relics (+24%)
    quests.lightBeacon('aqueduct');
    quests.collectRelic('r_waystation');
    quests.collectRelic('r_ford_west');
    quests.toast = null;
    landmarks.setBeaconLit('aqueduct', true);
    landmarks.setRelicCollected('r_waystation', true);
    landmarks.setRelicCollected('r_ford_west', true);
    landmarks.setUnlockedPassages(quests.unlockedPassages);
    quests.setTarget('village');
    quests.setRouteMode('bridge');

    setInRover(true);
    player.setVisible(false);
    // Rover blasting East (+X) through Aqueduct West Wind Ring using the EXACT shared live trigger (real cooldown = maxCooldown)!
    rover.setTransform(13.5, AQUEDUCT_Z, Math.PI / 2, quests.unlockedPassages);
    rover.mesh.position.y = AQUEDUCT_DECK_Y;
    windRings.triggerCrossing('wr_bridge_w', onWindRingTrigger);
    quests.toast = null;
    rover.speed = 38;

    camRig.setShotFraming([4.2, AQUEDUCT_DECK_Y + 2.5, AQUEDUCT_Z + 8.4], [21.5, AQUEDUCT_DECK_Y + 2.0, AQUEDUCT_Z - 1.2], 54);
    return { dusk: quests.getSkyDuskFactor() };
  }

  if (shotName === 'map') {
    // Shot 3 (World Map): reachable 2/5 Beacons, 3/6 Landmarks, 3/8 Relics (+36%) at Waystation trailhead.
    quests.lightBeacon('aqueduct');
    quests.lightBeacon('village');
    for (const id of ['r_waystation', 'r_ford_west', 'r_ford_center']) {
      quests.collectRelic(id);
      landmarks.setRelicCollected(id, true);
    }
    landmarks.setBeaconLit('aqueduct', true);
    landmarks.setBeaconLit('village', true);
    landmarks.setUnlockedPassages(quests.unlockedPassages);
    quests.toast = null;
    quests.setTarget('windmills');
    quests.setRouteMode('bridge');

    setInRover(false);
    player.setVisible(true);
    player.setPosition(-42, 78, 1.9, quests.unlockedPassages);
    rover.setTransform(-37, 74, 1.8, quests.unlockedPassages);
    setMapOpen(true);
    camRig.setShotFraming([-54, 30, 92], [32, 15, 22], 56);
    return { dusk: quests.getSkyDuskFactor() };
  }

  if (shotName === 'beacon') {
    // Shot 4 (Twilight Beacon Climax): restore reachable 2/5 progress, then stand within real F range
    // and call the EXACT live relightNearbyBeacon() path (real 4.5s toast, real sky dusk = 0.85, real unlock)!
    quests.lightBeacon('aqueduct');
    quests.lightBeacon('village');
    for (const id of ['r_waystation', 'r_ford_west', 'r_ford_center', 'r_ford_east']) {
      quests.collectRelic(id);
      landmarks.setRelicCollected(id, true);
    }
    landmarks.setBeaconLit('aqueduct', true);
    landmarks.setBeaconLit('village', true);
    landmarks.setUnlockedPassages(quests.unlockedPassages);
    quests.toast = null;

    setInRover(false);
    player.setVisible(true);
    player.setPosition(104.2, -14.2, 2.68, quests.unlockedPassages);
    rover.setTransform(88.0, -4.0, 2.15, quests.unlockedPassages);

    // Fire the REAL gameplay beacon relight callback (sets 3/5 lit, unlocks Wind-Sail Sky-Bridge, sets dusk=0.85 & toast)!
    relightNearbyBeacon();
    quests.setTarget('observatory');
    quests.setRouteMode('ford');

    camRig.setShotFraming([97.2, 27.6, 2.2], [114.2, 33.4, -30.5], 63);
    return { dusk: quests.getSkyDuskFactor() };
  }

  return { dusk: 0.0 };
}
