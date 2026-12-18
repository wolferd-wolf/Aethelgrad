import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ctx = { window: { AE: {} }, console, Math, Date };
ctx.window.window = ctx.window;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('src/world/voxels.js', 'utf8'), ctx);
vm.runInContext(fs.readFileSync('src/systems/ecologyV10.js', 'utf8'), ctx);

const {
    BLOCK,
    evaluateEnclosedRoom, computeCellarPerishRate,
    initPlayerNutrition, applyFoodNutrition, getNutritionMaxHpBonus,
    createCompostBarrel, createFarmlandPlot, applyFertilizer, tickFarmlandPlots,
    breedLivestock, getLivestockBehavior, createBeeSkep, tickEcologyV10
} = ctx.window.AE;

// 1. Room BFS Flood-Fill: 3x3x3 enclosed stone cellar -> score 1.0, perish ~0.257x at 20C
const mockStoneCellar = {
    getVoxel(_w, x, y, z) {
        if (x >= 1 && x <= 3 && y >= 1 && y <= 3 && z >= 1 && z <= 3) return BLOCK.AIR;
        return BLOCK.STONE_BRICKS;
    }
};
const cellarRes = evaluateEnclosedRoom(mockStoneCellar, 2, 2, 2, 'cellar');
assert.equal(cellarRes.enclosed, true);
assert.equal(cellarRes.volume, 27);
assert.equal(cellarRes.cellarScore, 1.0);
const perish = computeCellarPerishRate(20, cellarRes.cellarScore, 0.1); // Sealed crock inside 100% cellar
assert.equal(perish.tCellar, 5);
assert.ok(perish.baseRate > 0.25 && perish.baseRate < 0.27);
assert.ok(perish.finalRate > 0.024 && perish.finalRate < 0.028);

// 2. Greenhouse BFS: 3x3x3 enclosed with glass roof -> +5C bonus
const mockGreenhouse = {
    getVoxel(_w, x, y, z) {
        if (x >= 1 && x <= 3 && y >= 1 && y <= 3 && z >= 1 && z <= 3) return BLOCK.AIR;
        if (y === 4) return BLOCK.GLASS_BLOCK;
        return BLOCK.STONE_BRICKS;
    }
};
const ghRes = evaluateEnclosedRoom(mockGreenhouse, 2, 2, 2, 'greenhouse');
assert.equal(ghRes.enclosed, true);
assert.equal(ghRes.isGreenhouse, true);
assert.equal(ghRes.tempBonusC, 5.0);

// 3. 5-Group Nutrition -> max +12.5 HP when all 5 bars are 100%
const p = { maxHp: 100 };
initPlayerNutrition(p);
p.nutrition = { protein: 100, veg: 100, grain: 100, fruit: 100, dairy: 100 };
assert.equal(getNutritionMaxHpBonus(p), 12.5);
p.nutrition = { protein: 0, veg: 0, grain: 0, fruit: 0, dairy: 0 };
applyFoodNutrition(p, { protein: 100, dairy: 100 }, 100);
assert.equal(p.nutrition.protein, 40);
assert.equal(p.nutrition.dairy, 40);

// 4. N-P-K Farmland & Potash permanent +15% max K
const world = { farmlandPlots: [], beeSkeps: [], compostBarrels: [], ambientTemp: 15 };
const plot = createFarmlandPlot(world, 0, 32, 0, 'medium', 'rye', 75);
assert.equal(plot.maxK, 50);
applyFertilizer(plot, 'potash');
assert.equal(plot.maxK, 65);
tickFarmlandPlots(24, world, 15);
assert.ok(plot.stage >= 1, 'Rye should advance stage');
assert.ok(plot.n < 50, 'Rye should consume N nutrient');

// 5. Generational Husbandry & Beekeeping
const lamb = breedLivestock({ species: 'sheep', generation: 2 }, { species: 'sheep', generation: 0 });
assert.equal(lamb.generation, 3);
assert.equal(getLivestockBehavior(lamb.generation).milkRejectChance, 0);

const skep = createBeeSkep(world, 5, 32, 5, 26, 0);
assert.equal(skep.daysToSwarm, 0);
tickEcologyV10(100, world, p);
assert.equal(skep.state, 'harvestable');

// 6. Compost barrel
const bar = createCompostBarrel(world, 2, 32, 2, 64);
assert.equal(bar.yieldCompost, 16);

console.log('Phase 3 Cellars, Nutrition, N-P-K Farming, Husbandry & Beekeeping tests PASSED');
