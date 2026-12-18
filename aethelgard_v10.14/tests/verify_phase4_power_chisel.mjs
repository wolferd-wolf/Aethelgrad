import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ctx = { window: { AE: { WATER_Y: 32 } }, console, Math };
ctx.window.window = ctx.window;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('src/systems/mechPower.js', 'utf8'), ctx);

const {
    computeWindmillPower, solveMechanicalNetwork,
    createChiselBlock, addChiselMaterial, chiselEditVoxel, checkChiselRoomInsulation,
    getEffectiveClothingWarmth, computeWetnessChillC, repairClothingCondition
} = ctx.window.AE;

// 1. Windmill height scaling & turbulence
const wmSea = computeWindmillPower(32, 5, false, 1.0, false);
assert.equal(wmSea.torqueKN, 100);
const wmHigh = computeWindmillPower(62, 5, false, 1.0, false); // +20 above sea+10 -> 1.20x
assert.equal(wmHigh.heightMult, 1.2);
assert.equal(wmHigh.torqueKN, 120);
const wmTurb = computeWindmillPower(32, 5, false, 1.0, true);
assert.equal(wmTurb.torqueKN, 50);

// 2. Mechanical network with 5.5x large gear
const netTorque = solveMechanicalNetwork({
    windmills: [{ y: 52, sailSets: 5, isLarge: false, windFrac: 0.7 }],
    axles: 4, angledGears: 2, largeGearMode: 'torque',
    machines: ['quern', 'helve_hammer', 'pulverizer']
});
assert.ok(netTorque.effectiveTorqueKN > netTorque.rawTorqueKN * 5.0);
assert.equal(netTorque.activeMachines.every(m => m.running), true);

// 3. 16x16x16 Multi-material chiseling & room insulation rule
const blk = createChiselBlock('stone_bricks');
assert.equal(blk.filledCount, 4096);
const slot2 = addChiselMaterial(blk, 'oak_planks');
assert.equal(slot2, 2);
// Carve 30 voxels on front face -> still >=50% vol and <=32 missing face voxels -> INSULATES
for (let x = 0; x < 10; x++) for (let y = 0; y < 3; y++) chiselEditVoxel(blk, x, y, 0, 0, 1);
const insOk = checkChiselRoomInsulation(blk);
assert.equal(insOk.insulates, true);
// Carve >50% of block volume -> fails room insulation
for (let z = 0; z < 9; z++) for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) chiselEditVoxel(blk, x, y, z, 0, 1);
const insFail = checkChiselRoomInsulation(blk);
assert.equal(insFail.insulates, false);

// 4. Clothing warmth scaling & wetness chill (-13.5C max)
assert.equal(getEffectiveClothingWarmth(14, 1.0), 14);
assert.equal(getEffectiveClothingWarmth(14, 0.5), 14); // 100% warmth down to 50% condition
assert.equal(getEffectiveClothingWarmth(14, 0.25), 7); // linear below 50%
assert.equal(computeWetnessChillC(1.0), -13.5);
assert.equal(repairClothingCondition(0.2, 'sewing_kit'), 0.95);

console.log('Phase 4 Mechanical Power, 16x16x16 Chiseling & Clothing Wear tests PASSED');
