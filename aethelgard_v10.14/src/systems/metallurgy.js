// Module: src/systems/metallurgy.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.0 Phase 2 — Vintage Story Metallurgy & Steelmaking
// 1. Crucible Alloy Ratios (Tin / Bismuth / Black Bronze) & Mold Pouring
// 2. 16x16x6 Anvil Voxel Smithing (Forging Temp >=50%, Hit / Upset / Split Slag)
// 3. 12-Brick Iron Bloomery (20 ore + 1 fuel -> 1 bloom, 10h)
// 4. 5x5x6 Refractory Cementation Steel Furnace (16 iron + 40 charcoal -> 160h)
// ============================================================================

const METAL_DATA = {
    copper:         { name: 'Copper',         meltC: 1084, workC: 542, tier: 1, color: '#d97742', ingot: 'copper_ingot' },
    tin:            { name: 'Tin',            meltC: 232,  workC: 116, tier: 1, color: '#94a3b8', ingot: 'tin_ingot' },
    zinc:           { name: 'Zinc',           meltC: 419,  workC: 210, tier: 1, color: '#a3be8c', ingot: 'zinc_ingot' },
    bismuth:        { name: 'Bismuth',        meltC: 271,  workC: 136, tier: 1, color: '#2dd4bf', ingot: 'bismuth_ingot' },
    gold:           { name: 'Gold',           meltC: 1063, workC: 532, tier: 1, color: '#fbbf24', ingot: 'gold_ingot' },
    silver:         { name: 'Silver',         meltC: 961,  workC: 481, tier: 1, color: '#e2e8f0', ingot: 'silver_ingot' },
    lead:           { name: 'Lead',           meltC: 327,  workC: 0,   tier: 1, color: '#64748b', ingot: 'lead_ingot' },
    tin_bronze:     { name: 'Tin Bronze',     meltC: 950,  workC: 475, tier: 2, color: '#c98a4b', ingot: 'tin_bronze_ingot' },
    bismuth_bronze: { name: 'Bismuth Bronze', meltC: 850,  workC: 425, tier: 2, color: '#6c8c6e', ingot: 'bismuth_bronze_ingot' },
    black_bronze:   { name: 'Black Bronze',   meltC: 1020, workC: 510, tier: 2, color: '#5c4d66', ingot: 'black_bronze_ingot' },
    iron_bloom:     { name: 'Iron Bloom',     meltC: 1482, workC: 700, tier: 2, color: '#8f96a0', ingot: 'iron_ingot' },
    iron:           { name: 'Wrought Iron',   meltC: 1482, workC: 741, tier: 3, color: '#9ca3af', ingot: 'iron_ingot' },
    blister_steel:  { name: 'Blister Steel',  meltC: 1502, workC: 801, tier: 3, color: '#52525b', ingot: 'steel_ingot' },
    steel:          { name: 'Steel',          meltC: 1502, workC: 751, tier: 4, color: '#cbd5e1', ingot: 'steel_ingot' }
};

const MOLD_CAPACITIES = {
    ingot_mold: 100,        // 20 nuggets
    pick_mold: 100,         // 20 nuggets
    axe_mold: 100,          // 20 nuggets
    helve_hammer_mold: 200, // 40 nuggets
    anvil_mold: 900         // 180 nuggets (9 ingots)
};

// ============================================================================
// 1. CRUCIBLE ALLOY VALIDATION & MOLD POURING
// ============================================================================
function computeCrucibleAlloy(nuggets) {
    // nuggets: { copper: 18, tin: 2, ... } (1 nugget = 5 metal units; max 512 nuggets)
    let totalNuggets = 0;
    const present = [];
    for (const [k, v] of Object.entries(nuggets || {})) {
        const n = Math.max(0, Math.floor(v || 0));
        if (n > 0) {
            totalNuggets += n;
            present.push([k, n]);
        }
    }
    if (totalNuggets === 0) return { valid: false, error: 'Crucible is empty.' };
    if (totalNuggets > 512) return { valid: false, error: 'Exceeds 512 nugget crucible capacity.' };

    const units = totalNuggets * 5;
    const pct = (k) => ((nuggets[k] || 0) / totalNuggets) * 100;

    // Single pure metal
    if (present.length === 1) {
        const key = present[0][0];
        const m = METAL_DATA[key];
        if (!m) return { valid: false, error: `Unknown metal: ${key}` };
        return {
            valid: true,
            metal: key,
            name: m.name,
            units,
            nuggets: totalNuggets,
            smeltTempC: m.meltC,
            smeltTimeSec: (totalNuggets / 20) * 30
        };
    }

    const keys = new Set(present.map(p => p[0]));
    // Tin Bronze: 88-92% Cu, 8-12% Sn
    if (keys.size === 2 && keys.has('copper') && keys.has('tin')) {
        const cu = pct('copper'), sn = pct('tin');
        if (cu >= 88 && cu <= 92 && sn >= 8 && sn <= 12) {
            return {
                valid: true, metal: 'tin_bronze', name: 'Tin Bronze', units, nuggets: totalNuggets,
                smeltTempC: 1084, alloyMeltC: 950, smeltTimeSec: (totalNuggets / 20) * 30
            };
        }
        return { valid: false, error: `Invalid Tin Bronze ratio (${cu.toFixed(1)}% Cu / ${sn.toFixed(1)}% Sn; need 88–92% Cu, 8–12% Sn).` };
    }

    // Bismuth Bronze: 50-70% Cu, 20-30% Zn, 10-20% Bi
    if (keys.size === 3 && keys.has('copper') && keys.has('zinc') && keys.has('bismuth')) {
        const cu = pct('copper'), zn = pct('zinc'), bi = pct('bismuth');
        if (cu >= 50 && cu <= 70 && zn >= 20 && zn <= 30 && bi >= 10 && bi <= 20) {
            return {
                valid: true, metal: 'bismuth_bronze', name: 'Bismuth Bronze', units, nuggets: totalNuggets,
                smeltTempC: 1084, alloyMeltC: 850, smeltTimeSec: (totalNuggets / 20) * 30
            };
        }
        return { valid: false, error: `Invalid Bismuth Bronze ratio (${cu.toFixed(1)}% Cu / ${zn.toFixed(1)}% Zn / ${bi.toFixed(1)}% Bi).` };
    }

    // Black Bronze: 68-84% Cu, 8-16% Au, 8-16% Ag
    if (keys.size === 3 && keys.has('copper') && keys.has('gold') && keys.has('silver')) {
        const cu = pct('copper'), au = pct('gold'), ag = pct('silver');
        if (cu >= 68 && cu <= 84 && au >= 8 && au <= 16 && ag >= 8 && ag <= 16) {
            return {
                valid: true, metal: 'black_bronze', name: 'Black Bronze', units, nuggets: totalNuggets,
                smeltTempC: 1084, alloyMeltC: 1020, smeltTimeSec: (totalNuggets / 20) * 30
            };
        }
        return { valid: false, error: `Invalid Black Bronze ratio (${cu.toFixed(1)}% Cu / ${au.toFixed(1)}% Au / ${ag.toFixed(1)}% Ag).` };
    }

    return { valid: false, error: 'Incompatible metal mixture — cannot form a valid alloy.' };
}

function pourCrucibleToMold(crucibleResult, moldType = 'ingot_mold') {
    if (!crucibleResult || !crucibleResult.valid) return { error: 'Crucible has no valid molten metal.' };
    const reqUnits = MOLD_CAPACITIES[moldType] || 100;
    if (crucibleResult.units < reqUnits) {
        return { error: `Need ${reqUnits} units (${reqUnits / 5} nuggets) to fill ${moldType}; have ${crucibleResult.units}.` };
    }
    const m = METAL_DATA[crucibleResult.metal];
    const outputItem = moldType === 'ingot_mold' ? (m ? m.ingot : 'copper_ingot') : `${crucibleResult.metal}_${moldType.replace('_mold', '')}`;
    return {
        ok: true,
        moldType,
        metal: crucibleResult.metal,
        outputItem,
        remainingUnits: crucibleResult.units - reqUnits,
        tempC: crucibleResult.smeltTempC,
        coolState: 'liquid' // liquid -> soft -> hardened -> cold
    };
}

// ============================================================================
// 2. 16x16x6 ANVIL VOXEL SMITHING (Heavy Hit, Upset 4-dir, Split 3x3 Slag)
// ============================================================================
// Voxel states: 0 = empty, 1 = metal, 2 = dark slag (on iron_bloom / blister_steel)
function createSmithingSession(metalKey, recipeKey, tempC, anvilTier = 2) {
    const m = METAL_DATA[metalKey];
    if (!m) return { error: 'Unknown metal.' };
    // Anvils work their own tier, +1 tier higher, and all lower tiers
    if (anvilTier + 1 < m.tier) {
        return { error: `Anvil Tier ${anvilTier} cannot work ${m.name} (requires Tier ${m.tier - 1}+ anvil).` };
    }
    if (tempC < m.workC) {
        return { error: `${m.name} is too cold (${tempC}°C < ${m.workC}°C forging threshold). Reheat in Forge!` };
    }
    const size = 16;
    const height = 6;
    const voxels = new Uint8Array(size * size * height);
    const target = new Uint8Array(size * size * height);
    const idx3 = (x, y, z) => (y * size + z) * size + x;

    // Target blueprint: clean 7x2x1 ingot or 8x4x1 pickaxe head on bottom layer (y=0)
    const isRefining = metalKey === 'iron_bloom' || metalKey === 'blister_steel' || recipeKey === 'refine_ingot';
    if (isRefining) {
        for (let z = 6; z <= 9; z++) {
            for (let x = 4; x <= 11; x++) {
                target[idx3(x, 0, z)] = 1;
                voxels[idx3(x, 0, z)] = 1;
            }
        }
        // Scatter dark slag voxels (value 2) on top & edges
        for (let z = 5; z <= 10; z++) {
            for (let x = 3; x <= 12; x++) {
                if (voxels[idx3(x, 0, z)] === 0 && ((x + z) % 2 === 0)) {
                    voxels[idx3(x, 0, z)] = 2; // slag
                }
            }
        }
    } else {
        // Tool head target (pickaxe / blade)
        for (let x = 3; x <= 12; x++) {
            target[idx3(x, 0, 7)] = 1;
            target[idx3(x, 0, 8)] = 1;
        }
        // Start with 2-layer ingot stock (needs flattening + shaping)
        for (let y = 0; y < 2; y++) {
            for (let z = 6; z <= 9; z++) {
                for (let x = 5; x <= 10; x++) {
                    voxels[idx3(x, y, z)] = 1;
                }
            }
        }
    }

    return {
        mode: 'smith',
        metalKey,
        metal: m,
        recipeKey: isRefining ? 'refine_ingot' : (recipeKey || 'pickaxe_head'),
        output: isRefining ? m.ingot : `${metalKey}_pick`,
        anvilTier,
        tempC,
        size,
        height,
        hammerMode: isRefining ? 'split' : 'hit', // 'hit' | 'upset_n' | 'upset_s' | 'upset_e' | 'upset_w' | 'split'
        voxels,
        target,
        completed: false
    };
}

function smithHammerStrike(session, x, z) {
    if (!session || session.mode !== 'smith' || session.completed) return { changed: false };
    if (session.tempC < session.metal.workC) return { changed: false, error: 'Too cold to smith! Reheat in Forge.' };
    if (x < 0 || x >= 16 || z < 0 || z >= 16) return { changed: false };

    const size = 16;
    const idx3 = (vx, vy, vz) => (vy * size + vz) * size + vx;
    // Find top occupied y at (x, z)
    let topY = -1;
    for (let y = 5; y >= 0; y--) {
        if (session.voxels[idx3(x, y, z)] > 0) { topY = y; break; }
    }
    if (topY < 0) return { changed: false };

    let changed = false;
    const val = session.voxels[idx3(x, topY, z)];

    if (session.hammerMode === 'split') {
        if (val === 2) {
            // Vintage Story rule: Split clears up to 3x3 dark slag voxels on the same layer without touching metal!
            for (let dz = -1; dz <= 1; dz++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const nx = x + dx, nz = z + dz;
                    if (nx >= 0 && nx < 16 && nz >= 0 && nz < 16 && session.voxels[idx3(nx, topY, nz)] === 2) {
                        session.voxels[idx3(nx, topY, nz)] = 0;
                        changed = true;
                    }
                }
            }
        } else {
            session.voxels[idx3(x, topY, z)] = 0;
            changed = true;
        }
    } else if (session.hammerMode === 'hit') {
        // Heavy Hit: flattens upper layer outward into empty target/adjacent cells on y-1
        if (topY > 0) {
            const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
            for (const [dx, dz] of dirs) {
                const nx = x + dx, nz = z + dz;
                if (nx >= 0 && nx < 16 && nz >= 0 && nz < 16 && session.voxels[idx3(nx, topY - 1, nz)] === 0) {
                    session.voxels[idx3(x, topY, z)] = 0;
                    session.voxels[idx3(nx, topY - 1, nz)] = 1;
                    changed = true;
                    break;
                }
            }
        }
    } else if (session.hammerMode.startsWith('upset_')) {
        const dMap = { upset_n: [0,-1], upset_s: [0,1], upset_e: [1,0], upset_w: [-1,0] };
        const [dx, dz] = dMap[session.hammerMode] || [1, 0];
        const nx = x + dx, nz = z + dz;
        if (nx >= 0 && nx < 16 && nz >= 0 && nz < 16 && session.voxels[idx3(nx, topY, nz)] === 0) {
            session.voxels[idx3(x, topY, z)] = 0;
            session.voxels[idx3(nx, topY, nz)] = val;
            changed = true;
        }
    }

    // Check completion: zero slag + all target voxels filled + zero excess metal
    let missing = 0, excess = 0, slag = 0;
    for (let i = 0; i < session.voxels.length; i++) {
        const v = session.voxels[i];
        const t = session.target[i];
        if (v === 2) slag++;
        else if (t === 1 && v !== 1) missing++;
        else if (t === 0 && v === 1) excess++;
    }
    if (missing === 0 && excess === 0 && slag === 0) session.completed = true;
    return { changed, missing, excess, slag, completed: session.completed };
}

// ============================================================================
// 3. IRON BLOOMERY (12 Fireclay Bricks) & 5x5x6 CEMENTATION STEEL FURNACE
// ============================================================================
function createBloomeryBatch(world, wx, wy, wz, oreNuggets = 120, fuelCount = 6) {
    const blooms = Math.min(6, Math.floor(oreNuggets / 20), Math.floor(fuelCount));
    if (blooms <= 0) return { error: 'Need at least 20 iron ore nuggets + 1 high-temp fuel per bloom.' };
    if (!world.bloomeryBatches) world.bloomeryBatches = [];
    const batch = {
        id: `blm_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        wx: Math.floor(wx), wy: Math.floor(wy), wz: Math.floor(wz),
        bricksUsed: 12,
        blooms,
        elapsedHours: 0,
        durationHours: 10.0,
        outputTempC: 900,
        state: 'firing' // 'firing' | 'ready' | 'harvested'
    };
    world.bloomeryBatches.push(batch);
    return batch;
}

function harvestBloomeryBatch(batch) {
    if (!batch || batch.state !== 'ready') return null;
    batch.state = 'harvested';
    // Drops 6-12 fireclay bricks (average 9)
    const salvagedBricks = 6 + Math.floor(Math.random() * 7);
    return { blooms: batch.blooms, tempC: batch.outputTempC, salvagedBricks };
}

const REFRACTORY_TIERS = {
    1: { name: 'Tier 1 Refractory', breakChance: 0.10 },
    2: { name: 'Tier 2 Refractory', breakChance: 0.05 },
    3: { name: 'Tier 3 Refractory', breakChance: 0.001 }
};

function createCementationFurnace(world, wx, wy, wz, refractoryTier = 1) {
    if (!world.cementationFurnaces) world.cementationFurnaces = [];
    const tierCfg = REFRACTORY_TIERS[refractoryTier] || REFRACTORY_TIERS[1];
    const furnace = {
        id: `cem_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        wx: Math.floor(wx), wy: Math.floor(wy), wz: Math.floor(wz),
        refractoryTier,
        breakChance: tierCfg.breakChance,
        ironIngots: 16,
        coffinCarbon: 40,       // 40 charcoal/coke inside coffin (8 consumed, 32-36 returned)
        fuelRemainingHours: 64, // 2 piles x 32 fuel x 2h = 128h max; replenished to 160h total
        elapsedHours: 0,
        requiredHours: 160.0,   // 6.67 in-game days
        state: 'firing'         // 'firing' | 'paused_no_fuel' | 'ready' | 'harvested'
    };
    world.cementationFurnaces.push(furnace);
    return furnace;
}

function refuelCementationFurnace(furnace, fuelPieces = 48) {
    if (!furnace || furnace.state === 'ready' || furnace.state === 'harvested') return false;
    furnace.fuelRemainingHours += fuelPieces * 2;
    if (furnace.state === 'paused_no_fuel') furnace.state = 'firing';
    return true;
}

function updateMetallurgyWorld(dt, world, showToast) {
    if (!world) return;
    const hoursDelta = dt * 0.016;

    if (Array.isArray(world.bloomeryBatches)) {
        for (const b of world.bloomeryBatches) {
            if (b.state !== 'firing') continue;
            b.elapsedHours += hoursDelta;
            if (b.elapsedHours >= b.durationHours) {
                b.state = 'ready';
                if (showToast) showToast(`Iron Bloomery finished (${b.blooms}× 900°C Iron Blooms ready)!`);
            }
        }
    }

    if (Array.isArray(world.cementationFurnaces)) {
        for (const f of world.cementationFurnaces) {
            if (f.state !== 'firing') continue;
            if (f.fuelRemainingHours <= 0) {
                f.state = 'paused_no_fuel';
                if (showToast) showToast('Cementation Furnace out of fuel — progress paused safely until refueled.');
                continue;
            }
            const step = Math.min(hoursDelta, f.fuelRemainingHours);
            f.fuelRemainingHours -= step;
            f.elapsedHours += step;
            if (f.elapsedHours >= f.requiredHours) {
                f.state = 'ready';
                if (showToast) showToast('Cementation Steel Coffin complete! Break coffin for 16× Blister Steel.');
            } else if (f.fuelRemainingHours <= 0) {
                f.state = 'paused_no_fuel';
                if (showToast) showToast('Cementation Furnace out of fuel — progress paused safely until refueled.');
            }
        }
    }
}

    Object.assign(window.AE, {
        METAL_DATA, MOLD_CAPACITIES, REFRACTORY_TIERS,
        computeCrucibleAlloy, pourCrucibleToMold,
        createSmithingSession, smithHammerStrike,
        createBloomeryBatch, harvestBloomeryBatch,
        createCementationFurnace, refuelCementationFurnace,
        updateMetallurgyWorld
    });
})();
