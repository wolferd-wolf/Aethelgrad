// Module: src/systems/ecologyV10.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.0 Phase 3 — Vintage Story Cellars, Greenhouses,
// 5-Group Nutrition (+12.5 Max HP), N-P-K Farming, Husbandry & Beekeeping
// ============================================================================

const SOIL_TIERS = {
    barren:      { name: 'Barren Soil',      maxFert: 5 },
    low:         { name: 'Low Fertility',    maxFert: 25 },
    medium:      { name: 'Medium Fertility', maxFert: 50 },
    high:        { name: 'High Fertility',   maxFert: 65 },
    terra_preta: { name: 'Terra Preta',      maxFert: 80 }
};

const CROP_DEFS = {
    flax:   { name: 'Flax',   nutrient: 'k', consumeTotal: 50, stages: 9, minTempC: -5, maxTempC: 40, baseYield: 4 },
    rye:    { name: 'Rye',    nutrient: 'n', consumeTotal: 40, stages: 9, minTempC: -12, maxTempC: 27, baseYield: 5, hardyFrostYield: 0.75 },
    turnip: { name: 'Turnip', nutrient: 'n', consumeTotal: 30, stages: 5, minTempC: -5, maxTempC: 27, baseYield: 4 },
    carrot: { name: 'Carrot', nutrient: 'k', consumeTotal: 40, stages: 7, minTempC: -10, maxTempC: 32, baseYield: 4, hardyFrostYield: 0.75 },
    spelt:  { name: 'Spelt',  nutrient: 'n', consumeTotal: 40, stages: 9, minTempC: -5, maxTempC: 40, baseYield: 5 },
    onion:  { name: 'Onion',  nutrient: 'p', consumeTotal: 35, stages: 7, minTempC: -5, maxTempC: 36, baseYield: 4 }
};

const FERTILIZER_DEFS = {
    potash:    { name: 'Potash',    n: 0,  p: 0,  k: 60, permMaxK: 15 },
    saltpeter: { name: 'Saltpeter', n: 13, p: 0,  k: 44, permMaxK: 0 },
    bonemeal:  { name: 'Bonemeal',  n: 3,  p: 30, k: 0,  permMaxK: 0 },
    compost:   { name: 'Compost',   n: 40, p: 8,  k: 8,  permMaxK: 0 }
};

// ============================================================================
// 1. ROOM BFS FLOOD-FILL (7x7x7 CELLAR & 14x14x14 GREENHOUSE)
// ============================================================================
function isCoolingBlockId(id) {
    const B = window.AE.BLOCK || {};
    const cooling = new Set([
        B.STONE, B.COBBLE, B.DIRT, B.LIMESTONE, B.SLATE, B.BASALT, B.SANDSTONE,
        B.SHALE, B.STONE_BRICKS, B.MOSSY_BRICKS, B.LIMESTONE_BRICKS, B.SLATE_BRICKS,
        B.SANDSTONE_BRICKS, B.BASALT_BRICKS, B.MUDBRICKS, B.RED_CLAY, B.BLUE_CLAY,
        B.FIRE_CLAY, B.REFRACTORY_BRICK
    ]);
    return cooling.has(id);
}

function evaluateEnclosedRoom(world, sx, sy, sz, mode = 'cellar') {
    const maxDim = mode === 'greenhouse' ? 14 : 7;
    const maxVol = mode === 'greenhouse' ? 2744 : 150;
    const getVox = world && typeof world.getVoxel === 'function' ? world.getVoxel.bind(world) : window.AE.getVoxel;
    const isSolid = window.AE.isSolidBlock || (id => id > 0);
    const B = window.AE.BLOCK || {};

    if (!getVox) return { enclosed: false, reason: 'No voxel accessor' };

    const ix = Math.floor(sx), iy = Math.floor(sy), iz = Math.floor(sz);
    const visited = new Set();
    const boundary = new Map();
    const queue = [[ix, iy, iz]];
    visited.add(`${ix},${iy},${iz}`);

    let minX = ix, maxX = ix, minY = iy, maxY = iy, minZ = iz, maxZ = iz;
    const dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];

    let head = 0;
    while (head < queue.length) {
        const [x, y, z] = queue[head++];
        if (visited.size > maxVol) return { enclosed: false, reason: `Exceeds max volume (${maxVol})` };
        for (const [dx, dy, dz] of dirs) {
            const nx = x + dx, ny = y + dy, nz = z + dz;
            const key = `${nx},${ny},${nz}`;
            const b = getVox(world, nx, ny, nz);
            if (isSolid(b)) {
                boundary.set(key, { id: b, isRoof: dy === 1 });
            } else if (!visited.has(key)) {
                const nMinX = Math.min(minX, nx), nMaxX = Math.max(maxX, nx);
                const nMinY = Math.min(minY, ny), nMaxY = Math.max(maxY, ny);
                const nMinZ = Math.min(minZ, nz), nMaxZ = Math.max(maxZ, nz);
                const spanX = nMaxX - nMinX + 1, spanY = nMaxY - nMinY + 1, spanZ = nMaxZ - nMinZ + 1;
                const spans = [spanX, spanY, spanZ].sort((a, b2) => b2 - a);
                const dimOk = mode === 'cellar'
                    ? (spans[0] <= 9 && spans[1] <= 7 && spans[2] <= 7)
                    : (spans[0] <= maxDim && spans[1] <= maxDim && spans[2] <= maxDim);
                if (!dimOk) return { enclosed: false, reason: 'Room dimensions exceed limit' };
                minX = nMinX; maxX = nMaxX; minY = nMinY; maxY = nMaxY; minZ = nMinZ; maxZ = nMaxZ;
                visited.add(key);
                queue.push([nx, ny, nz]);
            }
        }
    }

    let coolingCount = 0, nonCoolingCount = 0, roofCount = 0, glassRoofCount = 0;
    for (const info of boundary.values()) {
        if (isCoolingBlockId(info.id)) coolingCount++;
        else nonCoolingCount++;
        if (info.isRoof) {
            roofCount++;
            if (info.id === B.GLASS_BLOCK) glassRoofCount++;
        }
    }
    const totalWall = Math.max(1, coolingCount + nonCoolingCount);
    const nonCoolingFrac = nonCoolingCount / totalWall;
    const skylightFrac = roofCount > 0 ? (glassRoofCount / roofCount) : 0;

    if (mode === 'greenhouse') {
        const isGreenhouse = skylightFrac >= 0.50;
        return {
            enclosed: true,
            isGreenhouse,
            volume: visited.size,
            skylightFrac,
            tempBonusC: isGreenhouse ? 5.0 : 0
        };
    }

    const cellarScore = Math.max(0.10, Math.min(1.0, 1.0 - 0.40 * skylightFrac - 0.50 * nonCoolingFrac));
    return {
        enclosed: true,
        isCellar: true,
        volume: visited.size,
        coolingCount,
        nonCoolingCount,
        skylightFrac,
        cellarScore
    };
}

function computeCellarPerishRate(outsideTempC, cellarScore = 1.0, containerMult = 1.0) {
    const tCellar = outsideTempC > 5
        ? 5 + (outsideTempC - 5) * (1 - cellarScore)
        : outsideTempC;
    const rawRate = Math.pow(3, tCellar / 19 - 1.2) - 0.1;
    const baseRate = Math.max(0.1, Math.min(2.4, rawRate));
    return {
        tCellar: Math.round(tCellar * 10) / 10,
        baseRate: Math.round(baseRate * 1000) / 1000,
        finalRate: Math.round(baseRate * containerMult * 1000) / 1000
    };
}

// ============================================================================
// 2. 5-GROUP NUTRITION (+12.5 MAX HP) & COMPOST BARRELS
// ============================================================================
function initPlayerNutrition(player) {
    if (!player) return null;
    if (!player.nutrition) {
        player.nutrition = { protein: 50, veg: 45, grain: 45, fruit: 40, dairy: 20 };
    }
    return player.nutrition;
}

function applyFoodNutrition(player, nutritionMap, satietyAdded = 25) {
    const nut = initPlayerNutrition(player);
    if (!nut || !nutritionMap || satietyAdded <= 0) return nut;
    // Every 100 satiety actually added grants 40 nutrition of that group
    const scale = (satietyAdded / 100) * 0.40;
    for (const grp of ['protein', 'veg', 'grain', 'fruit', 'dairy']) {
        if (nutritionMap[grp] > 0) {
            nut[grp] = Math.min(100, nut[grp] + nutritionMap[grp] * scale);
        }
    }
    syncNutritionMaxHp(player);
    return nut;
}

function getNutritionMaxHpBonus(player) {
    const nut = initPlayerNutrition(player);
    if (!nut) return 0;
    // Each full 100% bar adds +2.5 max HP (up to +12.5 HP across 5 groups)
    let bonus = 0;
    for (const grp of ['protein', 'veg', 'grain', 'fruit', 'dairy']) {
        bonus += ((nut[grp] || 0) / 100) * 2.5;
    }
    return Math.round(bonus * 10) / 10;
}

function syncNutritionMaxHp(player) {
    if (!player) return 0;
    const bonus = getNutritionMaxHpBonus(player);
    const prev = player.nutritionHpBonus || 0;
    player.nutritionHpBonus = bonus;
    if (typeof player.maxHp === 'number') {
        player.maxHp = Math.max(15, player.maxHp - prev + bonus);
    }
    return bonus;
}

function createCompostBarrel(world, wx, wy, wz, rotCount = 64) {
    if (rotCount < 64) return { error: 'Requires 64 Rot to seal a Compost Barrel.' };
    if (!world.compostBarrels) world.compostBarrels = [];
    const barrel = {
        id: `cmp_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        wx: Math.floor(wx), wy: Math.floor(wy), wz: Math.floor(wz),
        rotCount: 64,
        elapsedDays: 0,
        requiredDays: 20,
        yieldCompost: 16,
        state: 'sealing' // 'sealing' | 'ready'
    };
    world.compostBarrels.push(barrel);
    return barrel;
}

// ============================================================================
// 3. N-P-K SOIL FARMING & FERTILIZERS
// ============================================================================
function createFarmlandPlot(world, wx, wy, wz, soilTier = 'medium', cropKey = 'rye', moisture = 75) {
    const tier = SOIL_TIERS[soilTier] || SOIL_TIERS.medium;
    const crop = CROP_DEFS[cropKey] || null;
    if (!world.farmlandPlots) world.farmlandPlots = [];
    const plot = {
        id: `farm_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        wx: Math.floor(wx), wy: Math.floor(wy), wz: Math.floor(wz),
        soilTier,
        n: tier.maxFert, p: tier.maxFert, k: tier.maxFert,
        maxN: tier.maxFert, maxP: tier.maxFert, maxK: tier.maxFert,
        potashApplied: false,
        moisture,
        cropKey: crop ? cropKey : null,
        stage: 0,
        growthAccumHours: 0,
        frostStunted: false,
        inGreenhouse: false
    };
    world.farmlandPlots.push(plot);
    return plot;
}

function applyFertilizer(plot, fertKey) {
    const f = FERTILIZER_DEFS[fertKey];
    if (!plot || !f) return false;
    if (f.permMaxK > 0 && !plot.potashApplied) {
        plot.maxK = Math.min(100, plot.maxK + f.permMaxK);
        plot.potashApplied = true;
    }
    plot.n = Math.min(100, plot.n + f.n);
    plot.p = Math.min(100, plot.p + f.p);
    plot.k = Math.min(100, plot.k + f.k);
    return true;
}

function tickFarmlandPlots(hoursDelta, world, ambientTempC = 14) {
    if (!world || !Array.isArray(world.farmlandPlots)) return;
    for (const plot of world.farmlandPlots) {
        const effTemp = ambientTempC + (plot.inGreenhouse ? 5.0 : 0);
        const crop = plot.cropKey ? CROP_DEFS[plot.cropKey] : null;

        // Frost / heat stunting check
        if (crop && (effTemp < crop.minTempC || effTemp > crop.maxTempC)) {
            plot.frostStunted = true;
        }

        // Nutrient replenishment (+0.25% per 3.5h when fallow; paused <= 0C)
        if (effTemp > 0) {
            const ticks = hoursDelta / 3.5;
            const coldScale = effTemp < 10 ? Math.max(0, 1 - (10 - effTemp) * 0.10) : 1.0;
            const isRipe = crop && plot.stage >= crop.stages;
            if (!isRipe) {
                for (const key of ['n', 'p', 'k']) {
                    const maxVal = key === 'n' ? plot.maxN : (key === 'p' ? plot.maxP : plot.maxK);
                    if (crop && crop.nutrient === key) continue; // Consumed nutrient does not regen while growing
                    const rate = crop ? 0.083 : 0.25;
                    plot[key] = Math.min(maxVal, plot[key] + rate * coldScale * ticks);
                }
            }
        }

        // Crop stage growth (requires >=10% moisture and >0C)
        if (crop && plot.stage < crop.stages && plot.moisture >= 10 && effTemp > 0) {
            const moistMult = plot.moisture >= 75 ? 1.0 : (plot.moisture >= 50 ? 0.82 : (plot.moisture >= 25 ? 0.58 : 0.20));
            const nutVal = plot[crop.nutrient];
            const nutMult = nutVal >= 75 ? 1.1 : (nutVal >= 50 ? 1.0 : (nutVal >= 35 ? 0.9 : (nutVal >= 20 ? 0.6 : (nutVal >= 5 ? 0.3 : 0.1))));
            const tempMult = effTemp < 10 ? Math.max(0, 1 - (10 - effTemp) * 0.10) : 1.0;
            plot.growthAccumHours += hoursDelta * moistMult * nutMult * tempMult;
            const hoursPerStage = 12.0;
            while (plot.growthAccumHours >= hoursPerStage && plot.stage < crop.stages) {
                plot.growthAccumHours -= hoursPerStage;
                plot.stage++;
                const drain = crop.consumeTotal / crop.stages;
                plot[crop.nutrient] = Math.max(0, plot[crop.nutrient] - drain);
            }
        }
    }
}

// ============================================================================
// 4. GENERATIONAL ANIMAL HUSBANDRY & BEEKEEPING
// ============================================================================
function breedLivestock(mother, father) {
    if (!mother || !father) return null;
    const gen = (mother.generation || 0) + 1; // Vintage Story: strictly mother.gen + 1
    return {
        species: mother.species,
        generation: gen,
        tameTier: getLivestockBehavior(gen).tier
    };
}

function getLivestockBehavior(generation = 0) {
    const g = Math.max(0, Math.floor(generation));
    if (g >= 10) return { tier: 'Domesticated', milkRejectChance: 0, aggressiveNearYoung: false, flightRange: 0, cleaverOneHit: true };
    if (g >= 3)  return { tier: 'Tame',         milkRejectChance: 0, aggressiveNearYoung: false, flightRange: Math.max(0, 10 - g), cleaverOneHit: true };
    if (g === 2) return { tier: 'Docile',       milkRejectChance: 0.33, aggressiveNearYoung: true, flightRange: 8, cleaverOneHit: false };
    if (g === 1) return { tier: 'Familiar',     milkRejectChance: 0.66, aggressiveNearYoung: true, flightRange: 9, cleaverOneHit: false };
    return { tier: 'Wild', milkRejectChance: 0.95, aggressiveNearYoung: true, flightRange: 10, cleaverOneHit: false };
}

function createBeeSkep(world, wx, wy, wz, flowerCount = 12, nearbyHives = 0) {
    if (!world.beeSkeps) world.beeSkeps = [];
    const minFlowers = 5 + 3 * nearbyHives;
    const clampedExtra = Math.max(0, Math.min(20, flowerCount - 6 - 3 * nearbyHives));
    const daysToSwarm = flowerCount >= minFlowers ? (10 - clampedExtra / 2) : Infinity;
    const skep = {
        id: `skep_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        wx: Math.floor(wx), wy: Math.floor(wy), wz: Math.floor(wz),
        flowerCount,
        nearbyHives,
        minFlowers,
        daysToSwarm,
        elapsedDays: 0,
        inGreenhouse: false,
        state: 'populated' // 'populated' | 'harvestable' | 'hibernating'
    };
    world.beeSkeps.push(skep);
    return skep;
}

function tickEcologyV10(dt, world, player) {
    if (!world) return;
    const hoursDelta = dt * 0.016;
    const daysDelta = hoursDelta / 24.0;
    const tempC = typeof world.ambientTemp === 'number' ? world.ambientTemp : 14;

    tickFarmlandPlots(hoursDelta, world, tempC);

    if (Array.isArray(world.compostBarrels)) {
        for (const b of world.compostBarrels) {
            if (b.state !== 'sealing') continue;
            b.elapsedDays += daysDelta;
            if (b.elapsedDays >= b.requiredDays) b.state = 'ready';
        }
    }

    if (Array.isArray(world.beeSkeps)) {
        for (const s of world.beeSkeps) {
            const effTemp = tempC + (s.inGreenhouse ? 5.0 : 0);
            if (effTemp <= -10) {
                s.elapsedDays = 0;
                s.state = 'hibernating';
                continue;
            }
            if (effTemp <= 0) {
                s.state = 'hibernating';
                continue;
            }
            if (s.state === 'hibernating') s.state = 'populated';
            if (s.state === 'populated' && Number.isFinite(s.daysToSwarm)) {
                s.elapsedDays += daysDelta;
                if (s.elapsedDays >= s.daysToSwarm) s.state = 'harvestable';
            }
        }
    }

    if (player && player.nutrition) {
        // Gentle passive nutrition decay over time
        const decay = daysDelta * 1.2;
        for (const grp of ['protein', 'veg', 'grain', 'fruit', 'dairy']) {
            player.nutrition[grp] = Math.max(0, (player.nutrition[grp] || 0) - decay);
        }
        syncNutritionMaxHp(player);
    }
}

    Object.assign(window.AE, {
        SOIL_TIERS, CROP_DEFS, FERTILIZER_DEFS,
        evaluateEnclosedRoom, computeCellarPerishRate,
        initPlayerNutrition, applyFoodNutrition, getNutritionMaxHpBonus, syncNutritionMaxHp,
        createCompostBarrel, createFarmlandPlot, applyFertilizer, tickFarmlandPlots,
        breedLivestock, getLivestockBehavior, createBeeSkep, tickEcologyV10
    });
})();
