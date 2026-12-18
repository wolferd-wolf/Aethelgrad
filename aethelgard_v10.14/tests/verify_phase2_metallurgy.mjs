import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ctx = { window: { AE: {} }, console, Math, Date };
ctx.window.window = ctx.window;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('src/systems/metallurgy.js', 'utf8'), ctx);

const {
    computeCrucibleAlloy, pourCrucibleToMold,
    createSmithingSession, smithHammerStrike,
    createBloomeryBatch, harvestBloomeryBatch,
    createCementationFurnace, refuelCementationFurnace, updateMetallurgyWorld
} = ctx.window.AE;

// 1. Crucible Bronze Alloys
const tinB = computeCrucibleAlloy({ copper: 18, tin: 2 }); // 90% Cu, 10% Sn
assert.equal(tinB.valid, true);
assert.equal(tinB.metal, 'tin_bronze');
assert.equal(tinB.alloyMeltC, 950);
assert.equal(tinB.units, 100);

const badTin = computeCrucibleAlloy({ copper: 15, tin: 5 }); // 75/25 invalid
assert.equal(badTin.valid, false);

const bisB = computeCrucibleAlloy({ copper: 12, zinc: 5, bismuth: 3 }); // 60/25/15
assert.equal(bisB.valid, true);
assert.equal(bisB.metal, 'bismuth_bronze');
assert.equal(bisB.alloyMeltC, 850);

const blkB = computeCrucibleAlloy({ copper: 16, gold: 2, silver: 2 }); // 80/10/10
assert.equal(blkB.valid, true);
assert.equal(blkB.metal, 'black_bronze');
assert.equal(blkB.alloyMeltC, 1020);

const poured = pourCrucibleToMold(tinB, 'ingot_mold');
assert.equal(poured.ok, true);
assert.equal(poured.outputItem, 'tin_bronze_ingot');
assert.equal(poured.remainingUnits, 0);

// 2. Anvil Voxel Smithing: cold rejection, tier gating, 3x3 slag split
assert.ok(createSmithingSession('iron_bloom', 'refine_ingot', 600, 2).error, 'Cold bloom <700C must fail');
assert.ok(createSmithingSession('steel', 'refine_ingot', 900, 2).error, 'Tier 2 anvil cannot work Tier 4 steel');
const smith = createSmithingSession('iron_bloom', 'refine_ingot', 850, 2);
assert.equal(smith.mode, 'smith');
assert.equal(smith.hammerMode, 'split');
// Clear all slag voxels using Split mode
for (let z = 0; z < 16; z++) {
    for (let x = 0; x < 16; x++) {
        if (!smith.completed && smith.voxels[z * 16 + x] === 2) smithHammerStrike(smith, x, z);
    }
}
assert.equal(smith.completed, true, 'Splitting all slag completes iron bloom refinement');

// 3. Iron Bloomery (12 bricks, 20 ore + 1 fuel -> 1 bloom, 10h)
const world = { bloomeryBatches: [], cementationFurnaces: [] };
const b = createBloomeryBatch(world, 0, 33, 0, 120, 6);
assert.equal(b.blooms, 6);
assert.equal(b.bricksUsed, 12);
updateMetallurgyWorld(700, world, null); // 11.2h > 10h
assert.equal(b.state, 'ready');
const harv = harvestBloomeryBatch(b);
assert.equal(harv.blooms, 6);
assert.ok(harv.salvagedBricks >= 6 && harv.salvagedBricks <= 12);

// 4. Cementation Steel Furnace (160h, pauses on no fuel, resumes on refuel)
const cem = createCementationFurnace(world, 5, 33, 5, 2);
updateMetallurgyWorld(4500, world, null); // 72h > 64h initial fuel -> pauses safely
assert.equal(cem.state, 'paused_no_fuel');
assert.equal(cem.elapsedHours, 64);
refuelCementationFurnace(cem, 60); // +120h fuel
updateMetallurgyWorld(6500, world, null); // +104h -> reaches 160h
assert.equal(cem.state, 'ready');

console.log('Phase 2 Metallurgy & Steelmaking tests PASSED');
