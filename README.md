# SUNRIDGE TRAIL · The Sunwake Crossing

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/quinn929/sunridge-trail/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/quinn929/sunridge-trail/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

An original 3D open-world exploration game built from scratch with Three.js (zero build step, zero external network requests) for make.fun's **Make the best open world game** (`best-open-world-game-20261224-0000`).

## Explore The Sunwake Crossing

Start at the high **Cliffside Wind Waystation** overlooking the turquoise river canyon, the five-arch **Sunspire Aqueduct**, **Sunwake Village & Belltower**, the giant rotating **Waterwheel**, three soaring **Windmills**, the **Copper Observatory**, and the coastal **Harbor Lighthouse** framed by layered lake-blue mountain ridges.

### Key Features (V5)
- **Meaningful Dual-Route Choice (`C` / Map)**: One unified route graph (`routes.js`) drives the 3D ground ribbon, compass, distance readouts, minimap, and full World Map—always terminating at the actual interactive beacon pedestal. Choose between the **Bridge Road** (Solar Rover + functional Wind Rings) and the **Tidal Ford Trail** (on-foot stepping-stone causeway + exclusive Relics).
- **Functional Wind Rings (`windRings.js`)**: Edge-triggered pass-through Wind-Current Boost Rings along the Aqueduct Bridge Road and North Rim Pass with speed surges, stamina/solar refills, 6s cooldowns, burst sparks, and audio feedback.
- **Real Relic Progression & World Unlocks**: Each of the **8 dry Field Relics** grants **+12%** max stamina, stamina regen, max solar boost, and boost regen (up to **+96%**), reflected live in both physics and HUD bars. Relighting beacons raises the **Tidal Ford Lantern Causeway** (1/5), unlocks the **Wind-Sail Sky-Bridge** with flanking sails and clear centerline (Windmills / 3/5), shifts the sky into **Sunwake Twilight**, and triggers the **5/5 Sunwake Restored** finale with free-roam continuation.
- **Safe Traversal & Persistence (`save.js`)**: Fixed screen-aligned on-foot `A`/`D` strafing, validated safe dismount (`E`) and recall (`V`) landing spots (never drops off bridge parapets or across rivers), automatic deep-water rescue to last safe ground, soft contact shadows, and validated `localStorage` autosave/restore (bypassed during `?shot=` captures).
- **Pure WebAudio Soundscape**: Procedural coastal wind, footsteps, electric rover hum, discovery chords, wind-ring chimes, and beacon fanfare.

### Controls
- `W A S D` / Arrow Keys: Move / Drive
- `Mouse Drag`: Orbit camera (`Scroll` zoom)
- `Shift`: Sprint (on foot) / Solar Boost (Rover)
- `Space`: Jump (on foot) / Handbrake (Rover)
- `E`: Enter / Exit Solar Rover (safe landing validated)
- `V`: Recall Solar Rover nearby (safe landing validated)
- `F`: Relight Ancient Beacon (within pedestal range)
- `C`: Switch Active Route (`Bridge Road` ↔ `Tidal Ford`)
- `M`: Toggle Full World Map & Route Comparison
- `Tab`: Cycle active unlit beacon
- `N`: Mute / Unmute audio · `H`: Toggle control hints · `R`: Return to Waystation

### Local Run & Deterministic Submission
```bash
node serve.ts --port 8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Deterministic screenshot queries (`shots.json`): `?shot=explore|rover|map|beacon|title&seed=1` (cover supports `&cam=A|B|C`).
