# Aethelgard — Open-World Voxel Ecology & Hardcore Survival

A modular, optimized 3D open-world survival game built with Three.js and native ES modules.

## Quick Start

Because the game uses clean ES modules (`import`/`export`), serve the folder over a local HTTP server:

```bash
python3 serve.py
```

Then open `http://localhost:8080/index.html` in any modern desktop or mobile browser.

## Project Architecture

```
aethelgard/
├── index.html                 # Semantic shell, HUD layout, and dialogs
├── serve.py                   # Zero-dependency local HTTP launcher
├── styles/
│   └── main.css               # Wilderness instrument HUD & atmospheric vignettes
└── src/
    ├── main.js                # Entry point, input controller, and main game loop
    ├── config/
    │   └── constants.js       # Biomes, seasons, weather, items, recipes, SVG icons
    ├── engine/
    │   ├── noise.js           # Deterministic seeded 2D integer-hash noise & FBM
    │   ├── textures.js        # Procedural CanvasTextures (terrain, bark, foliage, water, stone)
    │   ├── renderer.js        # ACES tone mapping, GLSL sky dome, starfield, clouds, Iso/FP cameras
    │   ├── particles.js       # Pooled single-InstancedMesh particle system & weather precipitation
    │   └── audio.js           # Procedural Web Audio soundscape (wind, footsteps, bow, wolf howls, birds)
    ├── world/
    │   ├── terrain.js         # Multi-biome smooth blending, river carving, deterministic POIs
    │   ├── chunks.js          # 7x7 chunk streaming, shared asset cache, clean GPU disposal
    │   └── structures.js      # Waystones, Ruins, Thermal Springs, Campfires, Shelters, Snares, Torches
    ├── entities/
    │   ├── player.js          # Survivor avatar, FP viewmodels, sprint/crouch/dodge, physiology
    │   ├── wildlife.js        # Wolves, Stags, Hares, Grizzly Bears, Soaring Eagles
    │   └── projectiles.js     # Ballistic arrows with gravity, wind drift, and stealth criticals
    ├── systems/
    │   ├── climate.js         # Diurnal lighting, shadow snapping, weather fronts, winter freeze
    │   ├── crafting.js        # Inventory, equipment visuals, crafting, structure placement
    │   ├── interaction.js     # O(1) spatial prop lookup, Waystones, looting, resting, fishing, melee
    │   └── persistence.js     # LocalStorage expedition save & restore
    └── ui/
        ├── hud.js             # Compass ribbon, vitals, vignettes, hotbar, crafting drawer, inspector
        └── map.js             # Live radar minimap & interactive Cartography Map with fast travel
```

## Controls

- **Move:** `WASD` / Arrow keys or Click terrain (`Shift` Sprint, `C` Crouch Stealth, `F` Dodge Roll)
- **Perspective:** `V` toggles Isometric Tactical & First-Person views (`+` / `-` or scroll to zoom)
- **Interact / Harvest / Melee / Rest:** `E` or `Space`
- **Hunting Bow:** Hold & release **Right-Click** to draw and loose arrows (`C` crouch for stealth criticals)
- **Tracker Sense:** `Q` highlights nearby wildlife
- **Bushcraft:** `B` | **Cartography Map & Fast Travel:** `M` | **Hotbar:** `1`–`8` | **Save:** `F5`
