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
    sandbox.window.AE.soundEngine = { playTone: () => {}, playBlockPlace: () => {}, playWoodChop: () => {}, playMiningHit: () => {} };
    sandbox.window.AE.isLiquidBlock = () => false;
    sandbox.window.AE.getVoxel = () => 0;
    sandbox.window.AE.advanceWorldTime = () => {};
    sandbox.window.AE.setBerryFruitVisibility = () => {};
    sandbox.window.AE.SEASONS = [{ name: 'Spring' }];
    vm.createContext(sandbox);
    const load = (rel) => vm.runInContext(fs.readFileSync(rel, 'utf8'), sandbox, { filename: rel });
    load('src/config/constants.js');
    load('src/world/voxels.js');
    load('src/systems/ecologyV10.js');
    load('src/systems/metallurgy.js');
    load('src/systems/mechPower.js');
    load('src/systems/persistence.js');
    load('src/entities/player.js');
    load('src/systems/v7Hardcore.js');
    load('src/systems/combatEffects.js');
    load('src/systems/crafting.js');
    load('src/systems/mining.js');
    load('src/systems/interaction.js');
    return sandbox;
}

const sb = makeSandbox();
const AE = sb.window.AE;
const engine = { propsGroup: new sb.THREE.Group(), addShake: () => {} };
const particles = { spawnBurst: () => {}, spawnAmbientMote: () => {} };

// 1. Block tier & axe gating rules in BLOCK_DEFS + held-tool-only getPlayerBestPickaxe
{
    const B = AE.BLOCK;
    const D = AE.BLOCK_DEFS;
    assert.equal(D[B.DIRT].minTier, 0, 'Dirt must remain minTier 0 (breakable with anything in hand)');
    assert.equal(D[B.GRASS].minTier, 0, 'Grass must remain minTier 0');
    assert.equal(D[B.STONE].minTier, 1, 'Stone must require Tier-1 Pickaxe in hand');
    assert.equal(D[B.LIMESTONE].minTier, 1, 'Limestone must require Tier-1 Pickaxe in hand');
    assert.equal(D[B.BASALT].minTier, 1, 'Basalt must require Tier-1 Pickaxe in hand');
    assert.equal(D[B.STONE_BRICKS].minTier, 1, 'Stone Bricks must require Tier-1 Pickaxe in hand');
    assert.equal(D[B.OAK_LOG].requiresAxe, true, 'Oak Log block must require an Axe in hand');
    assert.equal(D[B.JUNGLE_LOG].requiresAxe, true, 'Jungle Log block must require an Axe in hand');
    assert.equal(D[B.OAK_PLANKS].requiresAxe, true, 'Oak Planks must require an Axe in hand');

    // Held-tool-only check: pickaxe in slot 1 does NOT count while holding slot 0 (stick)!
    const p = AE.createPlayerState(new sb.THREE.Vector3(0, 36, 0));
    p.inventory = [{ id: 'stick', count: 4 }, { id: 'iron_pick', count: 1, durability: 300 }];
    p.selectedSlot = 0;
    assert.equal(AE.getPlayerBestPickaxe(p).tier, 0, 'Pickaxe in another slot must NOT count when holding a stick');
    p.selectedSlot = 1;
    assert.equal(AE.getPlayerBestPickaxe(p).tier, 4, 'Held Iron Pickaxe in active slot must report tier 4');
    console.log('1. Held-tool-only gating for Stone/Logs/Soft Blocks PASSED');
}

// 2. Fixed Sparse Hotbar (no auto-shifting, empty slots preserved)
{
    const p = AE.createPlayerState(new sb.THREE.Vector3(0, 36, 0));
    p.inventory = [
        { id: 'stick', count: 1 },
        { id: 'berries', count: 5 },
        { id: 'dirt', count: 10 },
        null, null, null, null, null
    ];
    p.selectedSlot = 0;

    // Consuming slot 0 leaves slot 0 === null and does NOT shift slot 1 (berries) into slot 0!
    AE.consumeItem(p, 'stick', 1);
    assert.equal(p.inventory[0], null, 'Emptied hotbar slot 0 must stay null (no auto-shift)');
    assert.equal(p.inventory[1].id, 'berries', 'Slot 1 must stay in slot 1');
    assert.equal(p.selectedSlot, 0, 'selectedSlot must not auto-change');

    // clearHotbarSlot moves slot 2 (dirt) to backpack (>= 8) leaving slot 2 empty!
    AE.clearHotbarSlot(2, p);
    assert.equal(p.inventory[2], null, 'Cleared hotbar slot 2 must be null');
    assert.equal(p.inventory[8].id, 'dirt', 'Cleared item must move safely to backpack slot >= 8');
    console.log('2. Fixed Sparse Hotbar (empty slots & zero auto-shifting) PASSED');
}

// 3. Realistic Progressive Tree Chopping, Large Jungle Tree Yield, & Flint Axe Breakage Mid-Tree
{
    const p = AE.createPlayerState(new sb.THREE.Vector3(10, 36, 10));
    p.inventory = [
        { id: 'stick', count: 2 },
        { id: 'axe', count: 1, durability: 18 },
        { id: 'iron_axe', count: 1, durability: 180 },
        null, null, null, null, null
    ];
    const world = { props: [], propGrid: new Map(), harvestedTiles: new Set() };
    const jungleTree = {
        type: 'jungle_tree',
        pos: new sb.THREE.Vector3(10, 36, 11),
        hp: 10,
        scale: 1.0,
        tileKey: '10,11',
        mesh: new sb.THREE.Group()
    };
    world.props.push(jungleTree);
    world.propGrid.set('10,11', jungleTree);

    // Bare/stick hand CANNOT chop tree!
    p.selectedSlot = 0;
    let lastToast = '';
    AE.harvestProp(jungleTree, p, world, engine, particles, () => {}, () => {}, (m) => { lastToast = m; });
    assert.ok(lastToast.includes('Axe'), 'Trying to chop tree without an Axe must be blocked');
    assert.equal(jungleTree.logsRemaining, undefined, 'Tree must take zero wood loss without an Axe');

    // Switch to Flint Hatchet (18 durability, 1 log/swing) -> chop 18 times -> Flint Hatchet BREAKS, tree STILL STANDING!
    p.selectedSlot = 1;
    for (let i = 0; i < 18; i++) {
        AE.harvestProp(jungleTree, p, world, engine, particles, () => {}, () => {}, (m) => { lastToast = m; });
    }
    assert.equal(p.inventory[1], null, 'Flint Hatchet must shatter after 18 swings leaving slot 1 empty');
    const logsAfterFlint = p.inventory.filter(s => s && s.id === 'jungle_log').reduce((a, b) => a + b.count, 0);
    assert.equal(logsAfterFlint, 18, 'Flint Hatchet must harvest 18 logs before breaking');
    assert.ok(jungleTree.logsRemaining >= 14, `Large Jungle Tree must STILL BE STANDING with remaining logs (got ${jungleTree.logsRemaining})`);
    assert.ok(world.props.includes(jungleTree), 'Large Jungle Tree must still exist in world.props');

    // Switch to Iron Axe (4 logs/swing) -> finishes felling the tree!
    p.selectedSlot = 2;
    let safety = 30;
    while (jungleTree.logsRemaining > 0 && safety-- > 0) {
        AE.harvestProp(jungleTree, p, world, engine, particles, () => {}, () => {}, (m) => { lastToast = m; });
    }
    assert.equal(jungleTree.logsRemaining, 0, 'Iron Axe must finish felling the tree');
    assert.equal(world.props.includes(jungleTree), false, 'Felled tree must be removed from world.props');
    const totalLogs = p.inventory.filter(s => s && s.id === 'jungle_log').reduce((a, b) => a + b.count, 0);
    assert.ok(totalLogs >= 32 && totalLogs <= 44, `Large Jungle Tree must yield 32–44 logs total (got ${totalLogs})`);
    console.log(`3. Progressive Tree Chopping & Flint Hatchet Breakage PASSED (Jungle Tree yielded ${totalLogs} logs!)`);
}


// 4. Critic Regression Checks (TOOL_MAX_DURABILITY, null hotbar safety, weapons != pickaxes, swapOffhand, felled tree cleanup)
{
    const p = AE.createPlayerState(new sb.THREE.Vector3(5, 36, 5));
    p.inventory = [null, { id: 'stick', count: 3 }, { id: 'iron_sword', count: 1, durability: 200 }, { id: 'bow', count: 1, durability: 75 }, null, null, null, null];
    p.selectedSlot = 1;
    assert.equal(AE.getToolEfficiency(p, p.inventory[1]), 1.0, 'Non-durability item efficiency must return 1.0 without ReferenceError');

    assert.equal(AE.countMaterialInInv(p, 'stick'), 3);
    AE.useV7ConsumableOrTool({ id: 'whetstone', count: 1 }, p, () => {}, () => {});
    AE.getNearbyContextTarget(p, { structures: [], animals: [], pois: new Map(), berryBushes: [], carcasses: [], propGrid: new Map(), chunks: new Map() }, () => null, () => null);

    p.offhand = { id: 'torch', count: 1 };
    p.selectedSlot = 0;
    AE.swapOffhand(p);
    assert.equal(p.inventory[0].id, 'torch');
    assert.equal(p.inventory[1].id, 'stick', 'swapOffhand must NOT shift slot 1 to slot 2');
    assert.equal(p.inventory.length, 8);

    p.selectedSlot = 2;
    assert.equal(AE.getPlayerBestPickaxe(p).tier, 0, 'iron_sword must NOT act as a pickaxe');
    p.selectedSlot = 3;
    assert.equal(AE.getPlayerBestPickaxe(p).tier, 0, 'bow must NOT act as a pickaxe');

    const w = { props: [], propGrid: new Map(), harvestedTiles: new Set() };
    const tile = { wx: 7, wz: 9 };
    const tree = { type: 'birch_tree', pos: new sb.THREE.Vector3(7, 36, 9), hp: 5, totalLogs: 2, logsRemaining: 2, tile };
    tile.prop = tree;
    w.propGrid.set('7,9', tree);
    p.inventory[4] = { id: 'iron_axe', count: 1, durability: 180 };
    p.selectedSlot = 4;
    AE.harvestProp(tree, p, w, engine, particles, () => {}, () => {}, () => {});
    assert.equal(w.propGrid.has('7,9'), false, 'Felled tree must be deleted from world.propGrid');
    assert.equal(w.harvestedTiles.has('7,9'), true, 'Felled tree must be recorded in world.harvestedTiles');
    assert.equal(tile.prop, null, 'tile.prop must be cleared');
    console.log('4. All 6 v10.6 Critic Regression Checks PASSED');
}

console.log('ALL v10.6 Tool-Gating, Sparse Hotbar & Tree-Chopping tests PASSED');
