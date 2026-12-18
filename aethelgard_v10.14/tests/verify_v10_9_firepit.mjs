import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function makeSandbox() {
    const store = new Map();
    const localStorage = {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k)
    };
    class Vec3 {
        constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; this.isVector3 = true; }
        clone() { return new Vec3(this.x, this.y, this.z); }
        set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
        distanceTo(o) { return Math.hypot(this.x - o.x, this.y - o.y, this.z - o.z); }
    }
    class MockObj {
        constructor() { this.children = []; this.position = new Vec3(); this.scale = new Vec3(1,1,1); this.rotation = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } }; this.userData = {}; this.isObject3D = true; }
        add(...objs) { this.children.push(...objs); }
        remove(o) { const i = this.children.indexOf(o); if (i >= 0) this.children.splice(i, 1); }
        traverse(fn) { fn(this); this.children.forEach(c => c.traverse && c.traverse(fn)); }
    }
    const THREE = {
        Vector3: Vec3,
        Color: class { constructor(h=0){this.h=h;} clone(){return this;} lerp(){return this;} },
        Group: MockObj,
        Mesh: class extends MockObj { constructor(g, m) { super(); this.geometry = g; this.material = m; } },
        PointLight: class extends MockObj { constructor(c, i, d, dec) { super(); this.color = c; this.intensity = i; } },
        BoxGeometry: class { constructor(w,h,d){this.w=w;this.h=h;this.d=d;} dispose(){} },
        MeshStandardMaterial: class { constructor(p){Object.assign(this,p);} dispose(){} },
        MathUtils: { clamp: (v,a,b)=>Math.max(a,Math.min(b,v)), lerp: (a,b,t)=>a+(b-a)*t }
    };
    const sandbox = {
        window: { AE: {} },
        THREE, localStorage, console, Math, Date, Set, Map, Array, Object, Number, String, Boolean, JSON, Promise
    };
    sandbox.globalThis = sandbox;
    sandbox.window.AE.soundEngine = { playTone: () => {}, playBlockPlace: () => {} };
    sandbox.window.AE.isLiquidBlock = () => false;
    sandbox.window.AE.isSolidBlock = (id) => id === 2;
    sandbox.window.AE.getVoxel = (w, x, y, z) => (w._roof && y === Math.floor(w._roofY)) ? 2 : 0;
    sandbox.window.AE.advanceWorldTime = () => {};
    sandbox.window.AE.setBerryFruitVisibility = () => {};
    sandbox.window.AE.SEASONS = [{ name: 'Spring' }];
    vm.createContext(sandbox);
    const load = (p) => vm.runInContext(fs.readFileSync(p, 'utf8'), sandbox, { filename: p });
    load('src/config/constants.js');
    load('src/world/voxels.js');
    sandbox.window.AE.isSolidBlock = (id) => id === 2;
    sandbox.window.AE.getVoxel = (w, x, y, z) => (w._roof && y === Math.floor(w._roofY)) ? 2 : 0;
    load('src/systems/ecologyV10.js');
    load('src/systems/metallurgy.js');
    load('src/systems/mechPower.js');
    load('src/world/v10VoxelModels.js');
    load('src/systems/inWorldCooking.js');
    load('src/systems/inWorldFirepit.js');
    load('src/systems/persistence.js');
    load('src/entities/player.js');
    load('src/systems/crafting.js');
    load('src/systems/interaction.js');
    return sandbox;
}

const sb = makeSandbox();
const AE = sb.window.AE;
const engine = { propsGroup: new sb.THREE.Group() };
const particles = { spawnBurst: () => {}, spawnAmbientMote: () => {} };

// 1. Old instant-spawn campfire recipe removed & Bow-Drill Firestarter craftable
{
    assert.equal(AE.RECIPES.some(r => r.id === 'campfire'), false, 'Old instant-spawn campfire recipe must be removed');
    assert.ok(AE.ITEMS.firestarter && AE.ITEMS.peat, 'firestarter & peat items must exist');
    assert.equal(AE.BLOCK_DEFS[AE.BLOCK.PEAT].drop, 'peat', 'Peat block must drop peat bricks');
    console.log('1. Firestarter, Peat & removal of instant campfire PASSED');
}

// 2. Full In-World Firepit Build (Dry Grass -> 4x Firewood -> Bow-Drill Firestarter -> Lit)
{
    const p = AE.createPlayerState(new sb.THREE.Vector3(10, 36, 10));
    p.inventory = [];
    const w = {
        seed: 42, day: 1, timeOfDay: 12, seasonIndex: 0, dayInSeason: 1, lastRestHour: 0,
        ambientTemp: 10, windSpeed: 5, weather: { name: 'Clear', precip: 0, wetnessRate: -0.05 },
        exploredChunks: new Set(), harvestedTiles: new Set(), voxelEdits: new Map(),
        codex: { biomes: new Set(), species: new Set(), craftedTier2: false, reachedWinter: false },
        structures: [], animals: [], pois: new Map(), berryBushes: [], carcasses: []
    };

    AE.addItem(p, 'dry_grass', 2);
    p.selectedSlot = 0;
    assert.equal(AE.placeFirepitTinder(p, w, engine, () => {}, () => {}), true);
    const fp = w.firepits[0];
    assert.equal(fp.state, 'tinder');

    // Add 4 Split Firewood
    AE.addItem(p, 'firewood', 4);
    p.selectedSlot = p.inventory.findIndex(i => i && i.id === 'firewood');
    for (let i = 0; i < 4; i++) {
        AE.interactInWorldFirepit(fp, p, w, engine, particles, () => {}, () => {});
    }
    assert.equal(fp.state, 'built');
    assert.equal(fp.woodCount, 4);

    // Ignite with Bow-Drill Firestarter (uses 1 durability)
    AE.addItem(p, 'firestarter', 1);
    const fsIdx = p.inventory.findIndex(i => i && i.id === 'firestarter');
    p.selectedSlot = fsIdx;
    AE.interactInWorldFirepit(fp, p, w, engine, particles, () => {}, () => {});
    assert.equal(fp.state, 'lit');
    assert.equal(p.inventory[fsIdx].durability, 7, 'Firestarter must lose 1 durability on ignition');
    assert.ok(fp.mesh && fp.mesh.userData.flame && fp.mesh.userData.light, 'Lit firepit must have 3D flame & PointLight');

    // 3. Direct Roasting (raw_meat -> cooked_meat) + Boiling Water
    AE.addItem(p, 'raw_meat', 1);
    p.selectedSlot = p.inventory.findIndex(i => i && i.id === 'raw_meat');
    AE.interactInWorldFirepit(fp, p, w, engine, particles, () => {}, () => {});
    assert.equal(fp.inputItem, 'raw_meat');
    for (let i = 0; i < 20; i++) AE.updateInWorldFirepits(0.5, w, engine, particles, () => {});
    assert.equal(fp.outputItem, 'cooked_meat');
    p.selectedSlot = 99;
    AE.interactInWorldFirepit(fp, p, w, engine, particles, () => {}, () => {});
    assert.ok(AE.hasItem(p, 'cooked_meat', 1), 'Must harvest Roasted Venison from Firepit');

    // 4. Crucible Metal Temperature Gating (Firewood 700C does NOT melt Copper; Charcoal 1300C DOES!)
    AE.addItem(p, 'crucible', 1);
    p.selectedSlot = p.inventory.findIndex(i => i && i.id === 'crucible');
    AE.interactInWorldFirepit(fp, p, w, engine, particles, () => {}, () => {});
    AE.addItem(p, 'copper_nugget', 20);
    p.selectedSlot = p.inventory.findIndex(i => i && i.id === 'copper_nugget');
    AE.interactInWorldFirepit(fp, p, w, engine, particles, () => {}, () => {});
    assert.equal(fp.crucibleTotal, 20);
    // Burn with Firewood (700°C cap) -> must NOT melt copper (1084°C)!
    for (let i = 0; i < 30; i++) AE.updateInWorldFirepits(0.5, w, engine, particles, () => {});
    assert.equal(fp.crucibleMolten, false, 'Firewood (700°C) must NOT melt Copper (1084°C)');
    // Add Charcoal (1300°C) -> heats past 1084°C and melts Copper!
    AE.addItem(p, 'charcoal', 2);
    p.selectedSlot = p.inventory.findIndex(i => i && i.id === 'charcoal');
    AE.interactInWorldFirepit(fp, p, w, engine, particles, () => {}, () => {});
    for (let i = 0; i < 60; i++) AE.updateInWorldFirepits(0.5, w, engine, particles, () => {});
    assert.equal(fp.crucibleMolten, true, 'Charcoal (1300°C) must melt Copper in Crucible');
    p.selectedSlot = 99;
    AE.interactInWorldFirepit(fp, p, w, engine, particles, () => {}, () => {});
    assert.ok(AE.hasItem(p, 'copper_ingot', 1), 'Pouring molten crucible must yield copper_ingot');

    // 5. Fuel Burnout -> Embers -> Auto-Reignite with Peat (900°C)
    fp.fuelSec = 0.2;
    AE.updateInWorldFirepits(0.5, w, engine, particles, () => {});
    assert.equal(fp.state, 'embers', 'Exhausted firepit must transition to glowing embers');
    AE.addItem(p, 'peat', 1);
    p.selectedSlot = p.inventory.findIndex(i => i && i.id === 'peat');
    AE.interactInWorldFirepit(fp, p, w, engine, particles, () => {}, () => {});
    assert.equal(fp.state, 'lit', 'Adding Peat onto embers must auto-reignite');
    assert.equal(fp.activeFuelMaxTempC, 900);

    // 6. Rain Extinguishes Unroofed Pit vs Roofed Pit Stays Lit
    w.weather = { name: 'Storm', precip: 2, wetnessRate: 0.1 };
    w._roof = true; w._roofY = fp.wy + 3;
    for (let i = 0; i < 10; i++) AE.updateInWorldFirepits(0.5, w, engine, particles, () => {});
    assert.equal(fp.state, 'lit', 'Roofed firepit must stay lit during rain');
    w._roof = false;
    for (let i = 0; i < 40; i++) AE.updateInWorldFirepits(0.5, w, engine, particles, () => {});
    assert.equal(fp.state, 'cold', 'Unroofed firepit must be extinguished by rain');

    // 7. Persistence Round-Trip
    assert.equal(AE.saveExpedition(p, w), true);
    const loaded = AE.loadExpedition();
    assert.equal(loaded.world.firepits.length, 1);
    assert.equal(loaded.world.firepits[0].mesh, undefined, 'Mesh must be stripped on save');
    assert.equal(loaded.world.firepits[0].light, undefined, 'Light must be stripped on save');
    console.log('2. Full Vintage Story Firepit Lifecycle, Roasting, Crucible, Rain & Persistence PASSED');
}

console.log('ALL v10.9 Vintage Story Firepit tests PASSED');
