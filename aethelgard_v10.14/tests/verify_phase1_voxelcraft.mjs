import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ctx = {
    window: { AE: {} },
    THREE: { Vector3: class { constructor(x,y,z){this.x=x;this.y=y;this.z=z;} }, Color: class {}, MathUtils: { clamp: (v,a,b)=>Math.max(a,Math.min(b,v)) } },
    console, Math, Date
};
ctx.window.window = ctx.window;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('src/systems/voxelCraft.js', 'utf8'), ctx);

const {
    createKnapSession, knapRemoveVoxel,
    createClaySession, clayApplyBrush,
    createPitKiln, advancePitKilnLoad, ignitePitKiln,
    createCharcoalPit, sealCharcoalPit, updateVoxelCraftWorld
} = ctx.window.AE;

// 1. Stone Knapping: soft stone rejected, flint-only arrowheads enforced
assert.ok(createKnapSession('limestone', 'flint_axe_head').error, 'Limestone should be rejected');
assert.ok(createKnapSession('granite', 'flint_arrowheads').error, 'Non-flint arrowheads rejected');
const knap = createKnapSession('flint', 'flint_knife_head');
assert.equal(knap.size, 10);
// Protected voxel cannot be removed
const prot = knapRemoveVoxel(knap, 4, 0);
assert.equal(prot.changed, false);
assert.equal(prot.protected, true);
// Chip all excess voxels -> completes cleanly
for (let z = 0; z < 10; z++) {
    for (let x = 0; x < 10; x++) {
        if (!knap.completed && knap.target[z * 10 + x] === 0 && knap.voxels[z * 10 + x] === 1) {
            knapRemoveVoxel(knap, x, z);
        }
    }
}
assert.equal(knap.completed, true, 'Knapping should complete when all excess voxels are removed');

// 2. Clay Forming: Fire clay restriction & multi-layer completion
assert.ok(createClaySession('red_clay', 'raw_fireclay_brick').error, 'Fireclay brick requires fire_clay');
const clay = createClaySession('fire_clay', 'raw_fireclay_brick');
assert.equal(clay.layerCount, 2);
clay.brush = '3x3';
for (let layer = 0; layer < 2; layer++) {
    for (let z = 0; z < 16; z++) {
        for (let x = 0; x < 16; x++) {
            if (!clay.completed && clay.targets[clay.layerIndex][z * 16 + x] === 1) {
                clayApplyBrush(clay, x, z, 'add');
            }
        }
    }
}
assert.equal(clay.completed, true, 'Clay forming should complete across all layers');

// 3. Pit Kiln: rain resets uncovered kiln; roofed kiln completes after duration
const world = { localWeatherMode: 'rain', pitKilns: [], charcoalPits: [] };
const kiln = createPitKiln(world, 10, 33, 10, 'raw_crucible', 'charcoal');
assert.equal(kiln.durationHours, 10);
advancePitKilnLoad(kiln, 'all');
assert.equal(ignitePitKiln(kiln), true);
updateVoxelCraftWorld(100, world, null, null); // rain extinguishes uncovered kiln
assert.equal(kiln.state, 'ready', 'Uncovered kiln should extinguish in rain');
assert.equal(kiln.elapsedHours, 0, 'Rain should reset kiln progress to 0');

kiln.roofed = true;
ignitePitKiln(kiln);
updateVoxelCraftWorld(700, world, null, null); // 700 * 0.016 = 11.2h > 10h
assert.equal(kiln.state, 'fired', 'Roofed kiln should finish firing');

// 4. Charcoal Pit: unsealed burns to ash after 30s; sealed yields 4-7 charcoal per stack after 18h
const pitFail = createCharcoalPit(world, 0, 33, 0, 1);
updateVoxelCraftWorld(31, world, null, null);
assert.equal(pitFail.state, 'ash', 'Unsealed charcoal pit must burn to ash after 30s');

const pitOk = createCharcoalPit(world, 4, 33, 4, 3);
assert.equal(sealCharcoalPit(pitOk), true);
updateVoxelCraftWorld(1200, world, null, null); // 1200 * 0.016 = 19.2h > 18h
assert.equal(pitOk.state, 'complete');
assert.ok(pitOk.yieldCharcoal >= 12 && pitOk.yieldCharcoal <= 21, '3 stacks yield 12-21 charcoal');

console.log('Phase 1 Voxel Craft, Pit Kiln & Charcoal Pit tests PASSED');
