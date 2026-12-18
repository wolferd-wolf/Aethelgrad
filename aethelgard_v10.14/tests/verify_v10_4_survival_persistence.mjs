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
    const THREE = {
        Vector3: Vec3,
        Color: class { constructor(hex = 0) { this.hex = hex; } clone() { return this; } lerp() { return this; } },
        MathUtils: {
            clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
            lerp: (a, b, t) => a + (b - a) * t
        }
    };
    const sandbox = {
        window: { AE: {} },
        THREE,
        localStorage,
        console,
        Math,
        Date,
        Set,
        Map,
        Array,
        Object,
        Number,
        String,
        Boolean,
        JSON,
        Promise
    };
    sandbox.globalThis = sandbox;
    sandbox.window.AE.soundEngine = { playTone: () => {}, playBlockPlace: () => {} };
    sandbox.window.AE.isLiquidBlock = () => false;
    sandbox.window.AE.getVoxel = () => 0;
    sandbox.window.AE.advanceWorldTime = () => {};
    sandbox.window.AE.setBerryFruitVisibility = () => {};
    sandbox.window.AE.SEASONS = [{ name: 'Spring' }];
    sandbox.window.AE.BLOCK = { CRAFTING_TABLE: 90, FURNACE: 91, MAGMA_ROCK: 92 };
    vm.createContext(sandbox);
    const load = (rel) => vm.runInContext(fs.readFileSync(rel, 'utf8'), sandbox, { filename: rel });
    load('src/config/constants.js');
    load('src/systems/ecologyV10.js');
    load('src/systems/metallurgy.js');
    load('src/systems/mechPower.js');
    load('src/systems/persistence.js');
    load('src/entities/player.js');
    load('src/systems/crafting.js');
    load('src/systems/interaction.js');
    return sandbox;
}

const sb = makeSandbox();
const AE = sb.window.AE;

// 1. Persistence v10 full state round-trip & mesh sanitization
{
    const player = AE.createPlayerState(new sb.THREE.Vector3(12, 36, 18));
    player.fatigue = 42.5;
    player.clothingCondition = 0.62;
    player.nutrition = { protein: 80, veg: 70, grain: 65, fruit: 60, dairy: 50 };
    const world = {
        seed: 777, day: 5, timeOfDay: 14.5, seasonIndex: 0, dayInSeason: 2, lastRestHour: 10,
        weather: { name: 'Clear Skies' },
        exploredChunks: new Set(['0,0']),
        harvestedTiles: new Set(['1,2']),
        voxelEdits: new Map([['1,35,2', 4]]),
        codex: { biomes: new Set(['Meadow']), species: new Set(['wolf']), craftedTier2: true, reachedWinter: false },
        structures: [],
        pois: new Map(),
        pitKilns: [{ id: 'pk_1', wx: 10, wy: 36, wz: 12, state: 'firing', mesh: { isObject3D: true } }],
        charcoalPits: [{ id: 'cp_1', wx: 14, wy: 36, wz: 12, state: 'burning' }],
        farmlandPlots: [{ id: 'fp_1', wx: 8, wz: 8, n: 65, p: 50, k: 50 }],
        beeSkeps: [{ id: 'bs_1', wx: 9, wz: 9, state: 'populated' }],
        compostBarrels: [{ id: 'cb_1', wx: 11, wy: 36, wz: 12, state: 'ready' }],
        bloomeryBatches: [{ id: 'bb_1', wx: 12, wy: 36, wz: 14, state: 'ready', blooms: 4, outputTempC: 900 }],
        cementationFurnaces: [{ id: 'cf_1', wx: 15, wy: 36, wz: 15, state: 'paused_no_fuel', fuelRemainingHours: 0 }],
        mechPowerNetworks: [{ id: 'mp_1', torque: 12 }],
        chiselBlocks: [{ id: 'ch_1', wx: 1, wy: 36, wz: 1 }]
    };

    assert.equal(AE.saveExpedition(player, world), true);
    const loaded = AE.loadExpedition();
    assert.ok(loaded, 'v10 save must load cleanly (not return null)');
    assert.equal(loaded.version, 10);
    assert.equal(loaded.player.fatigue, 42.5);
    assert.equal(loaded.player.clothingCondition, 0.62);
    assert.equal(loaded.world.pitKilns.length, 1);
    assert.equal(loaded.world.pitKilns[0].mesh, undefined, 'Three.js mesh ref must be stripped');
    assert.equal(loaded.world.farmlandPlots.length, 1);
    assert.equal(loaded.world.beeSkeps.length, 1);
    assert.equal(loaded.world.compostBarrels.length, 1);
    assert.equal(loaded.world.bloomeryBatches.length, 1);
    assert.equal(loaded.world.cementationFurnaces.length, 1);
    assert.equal(loaded.world.mechPowerNetworks.length, 1);
    assert.equal(loaded.world.chiselBlocks.length, 1);
    console.log('1. Persistence v10 round-trip & sanitization PASSED');
}

// 2. Per-stack food spoilage + cellar/crock preservation + rot/spoiled_meat conversion
{
    const player = AE.createPlayerState(new sb.THREE.Vector3(0, 36, 0));
    player.inventory = [];
    AE.addItem(player, 'raw_meat', 2);
    AE.addItem(player, 'berries', 1);
    AE.addItem(player, 'cooked_meat', 1);

    const rawSlot = player.inventory.find(s => s.id === 'raw_meat');
    const berrySlot = player.inventory.find(s => s.id === 'berries');
    const cookedSlot = player.inventory.find(s => s.id === 'cooked_meat');
    assert.equal(rawSlot.freshness, 100);
    assert.equal(berrySlot.freshness, 100);
    assert.equal(cookedSlot.freshness, 100);

    // Stacking blends freshness
    rawSlot.freshness = 50;
    AE.addItem(player, 'raw_meat', 2); // 2@50 + 2@100 => 75
    assert.equal(rawSlot.freshness, 75);

    // Warm air spoils faster than near a clay crock
    const warmWorld = { ambientTemp: 28, structures: [] };
    const crockWorld = { ambientTemp: 28, structures: [{ type: 'clay_crock', pos: new sb.THREE.Vector3(1, 36, 0) }] };

    const pWarm = AE.createPlayerState(new sb.THREE.Vector3(0, 36, 0));
    pWarm.inventory = [{ id: 'berries', count: 1, freshness: 100 }];
    const pCrock = AE.createPlayerState(new sb.THREE.Vector3(0, 36, 0));
    pCrock.inventory = [{ id: 'berries', count: 1, freshness: 100 }];

    AE.updateInventorySpoilage(60, pWarm, warmWorld, null);
    AE.updateInventorySpoilage(60, pCrock, crockWorld, null);
    assert.ok(pCrock.inventory[0].freshness > pWarm.inventory[0].freshness, 'Clay crock must slow spoilage');

    // Spoiling to 0 converts berries -> rot and raw_meat -> spoiled_meat
    pWarm.inventory = [{ id: 'berries', count: 1, freshness: 1 }, { id: 'raw_meat', count: 1, freshness: 1 }];
    AE.updateInventorySpoilage(30, pWarm, warmWorld, null);
    assert.ok(pWarm.inventory.some(s => s.id === 'rot'), 'Spoiled berries should turn into rot');
    assert.ok(pWarm.inventory.some(s => s.id === 'spoiled_meat'), 'Spoiled raw meat should turn into spoiled_meat');
    console.log('2. Per-stack food spoilage & preservation PASSED');
}

// 3. Fatigue accumulation, clothing wear & repair, and nutrition MaxHP sync
{
    const player = AE.createPlayerState(new sb.THREE.Vector3(0, 36, 0));
    player.inventory = [];
    player.isSprinting = true;
    const world = {
        ambientTemp: 0, timeOfDay: 23.0, windSpeed: 10, isUnderground: false,
        weather: { precip: 2, wetnessRate: 0.1 },
        structures: [], pois: new Map()
    };
    AE.updatePlayerPhysiology(100, player, world, () => false, () => {});
    assert.ok(player.fatigue > 8, 'Fatigue must accumulate over time');
    assert.ok(player.clothingCondition < 1.0, 'Clothing condition must degrade in harsh weather');

    // Clothing repair via pelt
    player.clothingCondition = 0.3;
    AE.addItem(player, 'pelt', 1);
    player.selectedSlot = 0;
    AE.useSelectedSlot(0, player, () => {}, () => {});
    assert.ok(player.clothingCondition >= 0.79, 'Using pelt should patch clothing condition');

    // Nutrition MaxHP sync on eating
    player.hunger = 50;
    player.nutrition = { protein: 90, veg: 90, grain: 90, fruit: 90, dairy: 90 };
    player.maxHp = 100;
    player.nutritionHpBonus = 0;
    player.inventory = [{ id: 'cooked_meat', count: 1, freshness: 100 }];
    player.selectedSlot = 0;
    AE.useSelectedSlot(0, player, () => {}, () => {});
    assert.ok(player.maxHp > 100, 'Balanced nutrition should raise maxHp via syncNutritionMaxHp');
    console.log('3. Fatigue, clothing wear/repair & nutrition MaxHP sync PASSED');
}

// 4. Metallurgy & Compost world interaction + Camp Bed fatigue recovery
{
    const player = AE.createPlayerState(new sb.THREE.Vector3(10, 36, 10));
    player.inventory = [{ id: 'charcoal', count: 4 }];
    player.fatigue = 88;
    const world = {
        day: 2, timeOfDay: 22, seasonIndex: 0, lastRestHour: 0,
        structures: [], animals: [], pois: new Map(), berryBushes: [], carcasses: [],
        bloomeryBatches: [{ id: 'bb_1', wx: 10, wy: 36, wz: 11, state: 'ready', blooms: 3, outputTempC: 900 }],
        cementationFurnaces: [{ id: 'cf_1', wx: 20, wy: 36, wz: 20, state: 'paused_no_fuel', fuelRemainingHours: 0 }],
        compostBarrels: [{ id: 'cb_1', wx: 30, wy: 36, wz: 30, state: 'ready' }]
    };

    const ctxBloom = AE.getNearbyContextTarget(player, world, () => null, () => null);
    assert.equal(ctxBloom.type, 'v10_bloomery_harvest');
    player.actionCooldown = 0;
    AE.performContextAction(player, world, {}, { spawnBurst: () => {} }, () => null, () => null, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, null);
    assert.ok(player.inventory.some(s => s.id === 'iron_bloom' && s.count === 3));
    assert.ok(player.inventory.some(s => s.id === 'fireclay_brick' && s.count >= 6));

    // Refuel cementation furnace
    player.pos.set(20, 36, 20);
    const ctxCem = AE.getNearbyContextTarget(player, world, () => null, () => null);
    assert.equal(ctxCem.type, 'v10_cementation_refuel');
    player.actionCooldown = 0;
    AE.performContextAction(player, world, {}, { spawnBurst: () => {} }, () => null, () => null, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, null);
    assert.equal(world.cementationFurnaces[0].state, 'firing');

    // Harvest compost barrel
    player.pos.set(30, 36, 30);
    const ctxComp = AE.getNearbyContextTarget(player, world, () => null, () => null);
    assert.equal(ctxComp.type, 'v10_compost_harvest');
    player.actionCooldown = 0;
    AE.performContextAction(player, world, {}, { spawnBurst: () => {} }, () => null, () => null, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, null);
    assert.ok(player.inventory.some(s => s.id === 'compost' && s.count === 4));

    // Camp bed resets fatigue to 0
    world.structures.push({ type: 'camp_bed', pos: new sb.THREE.Vector3(30, 36, 31) });
    player.actionCooldown = 0;
    AE.performContextAction(player, world, {}, { spawnBurst: () => {} }, () => null, () => null, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, null);
    assert.equal(player.fatigue, 0, 'Sleeping in camp bed must reset fatigue to 0');
    console.log('4. Metallurgy, compost interaction & sleep recovery PASSED');
}

console.log('ALL v10.4 Hardcore Survival & Persistence tests PASSED');
