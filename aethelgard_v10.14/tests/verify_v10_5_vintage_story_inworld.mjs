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
        constructor() { this.children = []; this.position = new Vec3(); this.rotation = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } }; this.userData = {}; this.isObject3D = true; }
        add(...objs) { this.children.push(...objs); }
        remove(o) { const i = this.children.indexOf(o); if (i >= 0) this.children.splice(i, 1); }
        traverse(fn) { fn(this); this.children.forEach(c => c.traverse && c.traverse(fn)); }
    }
    const THREE = {
        Vector3: Vec3,
        Color: class { constructor(hex = 0) { this.hex = hex; } clone() { return this; } lerp() { return this; } },
        Group: MockObj,
        Mesh: class extends MockObj { constructor(g, m) { super(); this.geometry = g; this.material = m; } },
        BoxGeometry: class { constructor(w, h, d) { this.w = w; this.h = h; this.d = d; } dispose() {} },
        MeshStandardMaterial: class { constructor(p) { Object.assign(this, p); } dispose() {} },
        MathUtils: { clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)), lerp: (a, b, t) => a + (b - a) * t }
    };
    const sandbox = {
        window: { AE: {} },
        THREE, localStorage, console, Math, Date, Set, Map, Array, Object, Number, String, Boolean, JSON, Promise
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
    load('src/world/v10VoxelModels.js');
    load('src/systems/inWorldBarrels.js');
    load('src/systems/inWorldCooking.js');
    load('src/systems/inWorldGroundAndMech.js');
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

// 1. #2 Full Vintage Story In-World Barrel Leatherworking Chain
{
    const player = AE.createPlayerState(new sb.THREE.Vector3(10, 36, 10));
    player.inventory = [];
    player.waterskinCharges = 3;
    const world = { ambientTemp: 18, windSpeed: 12, structures: [], animals: [], pois: new Map(), berryBushes: [], carcasses: [] };

    AE.addItem(player, 'wooden_barrel', 1);
    assert.equal(AE.placeInWorldBarrel(player, world, engine, () => {}, () => {}), true);
    assert.equal(world.barrels.length, 1);
    const b = world.barrels[0];
    assert.ok(b.mesh && b.mesh.children.length >= 10, 'Barrel must have true multi-voxel stave & hoop geometry');

    // Move player next to barrel
    player.pos.set(b.wx + 0.5, b.wy, b.wz + 1.2);

    // Pour 10L Water + add Lime -> Limewater
    AE.addItem(player, 'waterskin', 1);
    player.selectedSlot = 0;
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    assert.equal(b.liquidType, 'water');
    assert.equal(b.liters, 10);

    AE.addItem(player, 'lime', 1);
    player.selectedSlot = player.inventory.findIndex(i => i && i.id === 'lime');
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    assert.equal(b.liquidType, 'limewater');

    // Soak Raw Hide (pelt) -> Seal 20h -> Soaked Hide
    AE.addItem(player, 'pelt', 1);
    player.selectedSlot = player.inventory.findIndex(i => i && i.id === 'pelt');
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    player.selectedSlot = 99; // empty hand to seal
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    assert.equal(b.sealed, true);
    assert.equal(b.recipeKind, 'soak_hide');

    // Advance time to finish 20h soak
    AE.updateInWorldBarrels(800, world, engine, () => {});
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    assert.equal(b.sealed, false);
    assert.equal(b.itemId, 'soaked_hide');

    // Scrape Soaked Hide with Flint Axe -> Scraped Hide
    AE.addItem(player, 'flint_axe', 1);
    player.selectedSlot = player.inventory.findIndex(i => i && i.id === 'flint_axe');
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    assert.ok(AE.hasItem(player, 'scraped_hide', 1), 'Scraping must yield scraped_hide');

    // Make Weak Tannin -> Soak Scraped Hide -> Prepared Hide -> Strong Tannin -> Leather
    b.liquidType = 'water'; b.liters = 20;
    AE.addItem(player, 'oak_log', 2);
    player.selectedSlot = player.inventory.findIndex(i => i && i.id === 'oak_log');
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    player.selectedSlot = 99;
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    AE.updateInWorldBarrels(1000, world, engine, () => {});
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    assert.equal(b.liquidType, 'weak_tannin');

    player.selectedSlot = player.inventory.findIndex(i => i && i.id === 'scraped_hide');
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    player.selectedSlot = 99;
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    AE.updateInWorldBarrels(3000, world, engine, () => {});
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    assert.equal(b.itemId, 'prepared_hide');
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {}); // collect prepared_hide

    // Upgrade Weak Tannin -> Strong Tannin -> Leather
    b.liters = 20;
    player.selectedSlot = player.inventory.findIndex(i => i && i.id === 'oak_log');
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    player.selectedSlot = 99;
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    AE.updateInWorldBarrels(1000, world, engine, () => {});
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    assert.equal(b.liquidType, 'strong_tannin');

    player.selectedSlot = player.inventory.findIndex(i => i && i.id === 'prepared_hide');
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    player.selectedSlot = 99;
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    AE.updateInWorldBarrels(4500, world, engine, () => {});
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    assert.equal(b.itemId, 'leather');
    AE.interactInWorldBarrel(b, player, world, engine, particles, () => {}, () => {});
    assert.ok(AE.hasItem(player, 'leather', 1), 'Full barrel leatherworking chain must produce Tanned Leather');
    console.log('1. In-World Barrel Leatherworking chain PASSED');
}

// 2. #3 In-World Cooking Pot, Sealed Crock (Fat/Beeswax), & Domed Clay Oven
{
    const player = AE.createPlayerState(new sb.THREE.Vector3(20, 36, 20));
    player.inventory = [];
    const campfire = { type: 'campfire', pos: new sb.THREE.Vector3(20, 36, 21), fuel: 150 };
    const world = { ambientTemp: 24, windSpeed: 8, structures: [campfire], animals: [], pois: new Map(), berryBushes: [], carcasses: [] };

    // Place cooking pot on campfire, add 2 raw_meat + 1 berries -> simmer -> scoop bowl & fill crock
    AE.addItem(player, 'cooking_pot', 1);
    player.selectedSlot = 0;
    const ctxPotPlace = AE.getNearbyCookingPrompt(player, world);
    assert.equal(ctxPotPlace.type, 'v10_place_pot');
    AE.interactInWorldCooking(ctxPotPlace, player, world, engine, particles, () => {}, () => {});
    assert.equal(world.cookingPots.length, 1);

    AE.addItem(player, 'raw_meat', 2);
    AE.addItem(player, 'berries', 1);
    player.selectedSlot = player.inventory.findIndex(i => i && i.id === 'raw_meat');
    AE.interactInWorldCooking({ type: 'v10_cooking_pot', obj: world.cookingPots[0] }, player, world, engine, particles, () => {}, () => {});
    AE.interactInWorldCooking({ type: 'v10_cooking_pot', obj: world.cookingPots[0] }, player, world, engine, particles, () => {}, () => {});
    player.selectedSlot = player.inventory.findIndex(i => i && i.id === 'berries');
    AE.interactInWorldCooking({ type: 'v10_cooking_pot', obj: world.cookingPots[0] }, player, world, engine, particles, () => {}, () => {});
    player.selectedSlot = 99;
    AE.interactInWorldCooking({ type: 'v10_cooking_pot', obj: world.cookingPots[0] }, player, world, engine, particles, () => {}, () => {});
    assert.equal(world.cookingPots[0].state, 'cooking');

    AE.updateInWorldCooking(20, world, engine, particles, () => {});
    assert.equal(world.cookingPots[0].state, 'ready');
    assert.equal(world.cookingPots[0].portions, 4);

    // Scoop into Clay Bowl and eat -> 60s satiated hunger pause + bowl returned
    AE.addItem(player, 'clay_bowl', 1);
    player.selectedSlot = player.inventory.findIndex(i => i && i.id === 'clay_bowl');
    AE.interactInWorldCooking({ type: 'v10_cooking_pot', obj: world.cookingPots[0] }, player, world, engine, particles, () => {}, () => {});
    const bowlIdx = player.inventory.findIndex(i => i && i.id === 'hot_meal_bowl');
    assert.ok(bowlIdx >= 0);
    player.hunger = 30;
    AE.useSelectedSlot(bowlIdx, player, () => {}, () => {});
    assert.ok(player.buffs.satiated >= 59, 'Eating cooked pot meal must grant 60s hunger pause');
    assert.ok(AE.hasItem(player, 'clay_bowl', 1), 'Clay bowl must be returned after eating');

    // Fill Clay Crock, place on ground, seal with Animal Fat
    AE.addItem(player, 'clay_crock', 1);
    player.selectedSlot = player.inventory.findIndex(i => i && i.id === 'clay_crock');
    AE.interactInWorldCooking({ type: 'v10_cooking_pot', obj: world.cookingPots[0] }, player, world, engine, particles, () => {}, () => {});
    const filledSlot = player.inventory.find(i => i && i.id === 'filled_crock');
    assert.ok(filledSlot);
    AE.placeInWorldCrock(player, world, engine, () => {}, () => {}, filledSlot);
    assert.equal(world.worldCrocks.length, 1);
    const crock = world.worldCrocks[0];
    AE.addItem(player, 'animal_fat', 1);
    player.selectedSlot = player.inventory.findIndex(i => i && i.id === 'animal_fat');
    AE.interactInWorldCooking({ type: 'v10_world_crock', obj: crock }, player, world, engine, particles, () => {}, () => {});
    assert.equal(crock.sealed, true);
    assert.equal(crock.sealType, 'animal_fat');

    // Place Clay Oven, load Firewood, ignite -> preheat -> bake Meat Pie
    AE.addItem(player, 'clay_oven', 1);
    AE.placeInWorldClayOven(player, world, engine, () => {}, () => {});
    const oven = world.clayOvens[0];
    AE.addItem(player, 'firewood', 2);
    player.selectedSlot = player.inventory.findIndex(i => i && i.id === 'firewood');
    AE.interactInWorldCooking({ type: 'v10_clay_oven', obj: oven }, player, world, engine, particles, () => {}, () => {});
    player.selectedSlot = 99;
    AE.interactInWorldCooking({ type: 'v10_clay_oven', obj: oven }, player, world, engine, particles, () => {}, () => {});
    assert.equal(oven.state, 'preheating');
    AE.updateInWorldCooking(15, world, engine, particles, () => {});
    assert.equal(oven.state, 'hot');

    AE.addItem(player, 'dough', 1);
    AE.addItem(player, 'raw_meat', 1);
    player.selectedSlot = player.inventory.findIndex(i => i && i.id === 'dough');
    AE.interactInWorldCooking({ type: 'v10_clay_oven', obj: oven }, player, world, engine, particles, () => {}, () => {});
    assert.equal(oven.bakingItem, 'meat_pie');
    AE.updateInWorldCooking(20, world, engine, particles, () => {});
    assert.equal(oven.state, 'baked');
    player.selectedSlot = 99;
    AE.interactInWorldCooking({ type: 'v10_clay_oven', obj: oven }, player, world, engine, particles, () => {}, () => {});
    assert.ok(AE.hasItem(player, 'meat_pie', 1), 'Baked Meat Pie must be harvested from Clay Oven');
    console.log('2. In-World Cooking Pot, Sealed Crock & Clay Oven PASSED');
}

// 3. #5 In-World Ground Storage + Physical Windmill powering Quern & Helve Hammer + Persistence
{
    const player = AE.createPlayerState(new sb.THREE.Vector3(30, 36, 30));
    player.inventory = [];
    const world = {
        seed: 555, day: 3, timeOfDay: 12, seasonIndex: 0, dayInSeason: 2, lastRestHour: 0,
        ambientTemp: 15, windSpeed: 16, weather: { name: 'Breezy' },
        exploredChunks: new Set(), harvestedTiles: new Set(), voxelEdits: new Map(),
        codex: { biomes: new Set(), species: new Set(), craftedTier2: false, reachedWinter: false },
        structures: [], animals: [], pois: new Map(), berryBushes: [], carcasses: []
    };

    // Ground Storage firewood stack
    AE.addItem(player, 'firewood', 3);
    player.selectedSlot = 0;
    AE.placeGroundStorageItem(player, world, engine, () => {}, () => {});
    AE.placeGroundStorageItem(player, world, engine, () => {}, () => {});
    assert.equal(world.groundPiles.length, 1);
    assert.equal(world.groundPiles[0].count, 2);

    // Place Windmill + Quern + Helve Hammer
    AE.addItem(player, 'windmill_rotor', 1);
    AE.placeInWorldWindmill(player, world, engine, () => {}, () => {});
    AE.addItem(player, 'quern', 1);
    AE.placeInWorldQuern(player, world, engine, () => {}, () => {});
    AE.addItem(player, 'helve_hammer', 1);
    AE.placeInWorldHelveHammer(player, world, engine, () => {}, () => {});

    // Load Limestone into Quern & Iron Bloom into Helve Hammer
    AE.addItem(player, 'limestone', 1);
    player.selectedSlot = player.inventory.findIndex(i => i && i.id === 'limestone');
    AE.interactGroundOrMech({ type: 'v10_quern', obj: world.querns[0] }, player, world, engine, particles, () => {}, () => {});
    AE.addItem(player, 'iron_bloom', 1);
    player.selectedSlot = player.inventory.findIndex(i => i && i.id === 'iron_bloom');
    AE.interactGroundOrMech({ type: 'v10_helve', obj: world.helveHammers[0] }, player, world, engine, particles, () => {}, () => {});

    // Tick mechanical power -> Windmill spins & automatically drives Quern + Helve Hammer!
    for (let i = 0; i < 40; i++) {
        AE.updateInWorldMechPower(0.5, world, engine, particles, () => {});
    }
    assert.ok(world.windmills[0].currentPowerKN > 0, 'Windmill must generate positive kN power');
    assert.equal(world.querns[0].outputId, 'lime', 'Wind-powered Quern must grind Limestone -> Lime');
    assert.equal(world.helveHammers[0].outputId, 'iron_ingot', 'Wind-powered Helve Hammer must forge Iron Bloom -> Iron Ingot');

    // Full v10.5 persistence round-trip
    assert.equal(AE.saveExpedition(player, world), true);
    const loaded = AE.loadExpedition();
    assert.equal(loaded.world.groundPiles.length, 1);
    assert.equal(loaded.world.windmills.length, 1);
    assert.equal(loaded.world.querns.length, 1);
    assert.equal(loaded.world.helveHammers.length, 1);
    assert.equal(loaded.world.windmills[0].mesh, undefined, 'Mesh must be stripped on save');
    console.log('3. Ground Storage, Physical Windmill/Quern/Helve Hammer & Persistence PASSED');
}


// 4. Critic Regression Checks (clay tag, windmill altitude/wind power, meal metadata, fish/crock, beeswax)
{
    const player = AE.createPlayerState(new sb.THREE.Vector3(5, 36, 5));
    player.inventory = [];
    const world = { ambientTemp: 15, windSpeed: 12, structures: [], animals: [], pois: new Map(), berryBushes: [], carcasses: [], beeSkeps: [{ id: 'sk_1', wx: 5, wy: 36, wz: 6, state: 'harvestable', elapsedDays: 10 }] };

    // Bug #1: red_clay / blue_clay / fire_clay crafts Clay Bowl, Cooking Pot & Clay Oven
    AE.addItem(player, 'red_clay', 12);
    AE.addItem(player, 'firewood', 2);
    AE.addItem(player, 'stone', 4);
    AE.craftRecipe('v105_clay_bowl', player, world, engine, () => null, () => {}, () => {});
    AE.craftRecipe('v105_cooking_pot', player, world, engine, () => null, () => {}, () => {});
    AE.craftRecipe('v105_clay_oven', player, world, engine, () => null, () => {}, () => {});
    assert.ok(AE.hasItem(player, 'clay_bowl', 2), 'red_clay must craft Clay Bowl');
    assert.ok(AE.hasItem(player, 'cooking_pot', 1), 'red_clay must craft Cooking Pot');
    assert.ok(AE.hasItem(player, 'clay_oven', 1), 'red_clay must craft Clay Oven');

    // Bug #2: computeWindmillPower scales with altitude (not hardcoded 40)
    const wmLow = { id: 'wl', wx: 0, wy: 36, wz: 0, sailSets: 4, angle: 0, currentPowerKN: 0 };
    const wmHigh = { id: 'wh', wx: 20, wy: 80, wz: 0, sailSets: 4, angle: 0, currentPowerKN: 0 };
    world.windmills = [wmLow, wmHigh];
    AE.updateInWorldMechPower(0.1, world, engine, particles, () => {});
    assert.ok(wmHigh.currentPowerKN > wmLow.currentPowerKN, 'Higher altitude windmill must generate more torqueKN');

    // Bug #3: hot_meal_bowl preserves mealName, satPerPortion, nutritionPerPortion
    AE.addItem(player, 'hot_meal_bowl', 1, () => {}, { freshness: 100, mealName: 'Rich Venison Stew', satPerPortion: 62, nutritionPerPortion: { protein: 45 } });
    const mb = player.inventory.find(i => i && i.id === 'hot_meal_bowl');
    assert.equal(mb.mealName, 'Rich Venison Stew');
    assert.equal(mb.satPerPortion, 62);

    // Bug #5: fish in COOKABLE_FOODS + Bee Skep yields honeycomb & beeswax
    assert.ok(AE.COOKABLE_FOODS.fish, 'fish (Raw River Trout) must be cookable in Cooking Pot');
    const ctxSkep = AE.getNearbyContextTarget(player, world, () => null, () => null);
    assert.equal(ctxSkep.type, 'v10_skep_harvest');
    player.actionCooldown = 0;
    AE.performContextAction(player, world, engine, particles, () => null, () => null, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, null);
    assert.ok(AE.hasItem(player, 'beeswax', 2) && AE.hasItem(player, 'honeycomb', 3), 'Harvestable Bee Skep must yield honeycomb & beeswax');
    console.log('4. All 5 Critic Regression Checks PASSED');
}

console.log('ALL v10.5 Vintage Story In-World tests PASSED');
