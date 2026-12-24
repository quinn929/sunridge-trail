# SUNRIDGE TRAIL: The Beacon Valley

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/quinn929/sunridge-trail/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/quinn929/sunridge-trail/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

An original 3D open-world exploration game built from scratch with Three.js (zero build step, zero external network requests) for make.fun's **Make the best open world game** (`best-open-world-game-20261224-0000`).

## Explore Beacon Valley

Traverse a golden-hour Mediterranean canyon valley on foot or behind the wheel of your open-top **Solar Rover**. Follow winding valley trails across the five-arch **Sunspire Aqueduct**, climb **Windmill Plateau**, scale the northern peak to the **Observatory Dome**, visit the **Harbor Lighthouse**, and uncover the **Sunken Monolith Arch** along the bay.

### Key Features
- **Seamless On-Foot & Vehicle Traversal (`E`)**: Sprint, jump, and climb ridge shortcuts on foot, or hop into your Solar Rover with articulated steering, suspension tilt, boost, and dust plumes.
- **Unified Topographic Map (`M`)**: Minimap and interactive World Map baked directly from the live terrain heightfield, river canyon, road splines, and landmark coordinates—always matching the 3D world.
- **3D Route Guidance & Objectives**: Click any landmark on the map or press `Tab` to compute a road-graph trail route with 3D glowing guide motes, directional compass markers, 5 Ancient Beacons (`F`), 6 Landmarks, and 8 Field Relics.
- **Pure WebAudio Soundscape**: Procedural valley wind, footsteps, electric rover hum, discovery chords, and beacon chimes.

### Controls
- `W A S D` / Arrow Keys: Move / Drive
- `Mouse Drag`: Orbit camera (`Scroll` zoom)
- `Shift`: Sprint (on foot) / Boost (Solar Rover)
- `Space`: Jump (on foot) / Handbrake (Solar Rover)
- `E`: Enter / Exit Solar Rover
- `V`: Recall Solar Rover nearby
- `F`: Relight Ancient Beacon
- `M`: Toggle Full World Map & Field Journal
- `Tab`: Cycle active objective
- `N`: Mute / Unmute audio · `H`: Toggle control hints · `R`: Return to Ranger Outpost

### Local Run & Deterministic Submission
```bash
node serve.ts --port 8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Deterministic screenshot queries (`shots.json`): `?shot=explore|rover|map|beacon|title&seed=1`.
