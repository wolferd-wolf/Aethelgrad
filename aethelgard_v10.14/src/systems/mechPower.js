// Module: src/systems/mechPower.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.0 Phase 4 — Mechanical Power (Windmills, 5.5x Gears,
// Quern/Helve/Pulverizer), 16x16x16 Micro-Block Chiseling & Clothing Wear
// ============================================================================

const MECH_RESISTANCE = {
    axle: 0.0005,
    angled_gear: 0.0005,
    transmission: 0.0005,
    large_gear: 0.004,
    pulverizer: 0.085,
    quern: 0.10,
    helve_hammer: 0.125
};

const PULVERIZER_TIERS = {
    2: ['quartz', 'bauxite', 'alum', 'cassiterite', 'sphalerite'],
    3: ['quartz', 'bauxite', 'alum', 'cassiterite', 'sphalerite', 'olivine', 'hematite', 'magnetite'],
    4: ['quartz', 'bauxite', 'alum', 'cassiterite', 'sphalerite', 'olivine', 'hematite', 'magnetite', 'ilmenite', 'chromite']
};

// ============================================================================
// 1. WINDMILL HEIGHT SCALING & MECHANICAL POWER NETWORK
// ============================================================================
function computeWindmillPower(yPos, sailSets = 5, isLarge = false, baseWindFrac = 0.65, turbulent = false) {
    const seaY = window.AE.WATER_Y || 32;
    const maxSets = isLarge ? 10 : 5;
    const sets = Math.max(1, Math.min(maxSets, Math.floor(sailSets)));
    const knPerSet = isLarge ? 25 : 20;

    // Height scaling: +1%/block above seaY+10; sharp drop below seaY
    let heightMult = 1.0;
    const aboveSea = yPos - seaY;
    if (aboveSea > 10) {
        heightMult = 1.0 + (aboveSea - 10) * 0.01;
    } else if (aboveSea < 0) {
        const depth = -aboveSea;
        if (depth >= 16) heightMult = Math.max(0.035, 0.20 - (depth - 16) * 0.01);
        else if (depth >= 4) heightMult = 0.50 - ((depth - 4) / 12) * 0.30;
        else heightMult = 1.0 - (depth / 4) * 0.50;
    }

    const effWind = Math.max(0, baseWindFrac * heightMult);
    const turbMult = turbulent ? 0.5 : 1.0;
    const torqueKN = Math.round(sets * knPerSet * effWind * turbMult * 10) / 10;
    return {
        sailSets: sets,
        heightMult: Math.round(heightMult * 100) / 100,
        effWindPct: Math.round(effWind * 100),
        turbulent,
        torqueKN
    };
}

function solveMechanicalNetwork(net) {
    // net: { windmills: [...], axles, angledGears, largeGearMode: 'none'|'torque'|'speed', machines: ['quern','helve_hammer','pulverizer'] }
    let totalTorque = 0;
    let maxWindPct = 0;
    for (const wm of (net.windmills || [])) {
        const res = computeWindmillPower(wm.y, wm.sailSets, wm.isLarge, wm.windFrac ?? 0.65, wm.turbulent);
        totalTorque += res.torqueKN;
        if (res.effWindPct > maxWindPct) maxWindPct = res.effWindPct;
    }

    let speedMult = 1.0;
    let torqueMult = 1.0;
    let totalRes = (net.axles || 0) * MECH_RESISTANCE.axle + (net.angledGears || 0) * MECH_RESISTANCE.angled_gear;

    if (net.largeGearMode === 'torque') {
        // Rim input -> Shaft output: 5.5x torque, 1/5.5 speed
        torqueMult = 5.5;
        speedMult = 1 / 5.5;
        totalRes += MECH_RESISTANCE.large_gear;
    } else if (net.largeGearMode === 'speed') {
        // Shaft input -> Rim output: 5.5x speed, 1/5.5 torque
        speedMult = 5.5;
        torqueMult = 1 / 5.5;
        totalRes += MECH_RESISTANCE.large_gear;
    }

    const machines = net.machines || [];
    for (const m of machines) {
        totalRes += MECH_RESISTANCE[m] || 0.05;
    }

    const effectiveTorque = Math.round(totalTorque * torqueMult * 10) / 10;
    const netPower = Math.max(0, effectiveTorque - totalRes * 100);
    const activeMachines = machines.map(m => {
        const minWind = m === 'helve_hammer' ? 30 : (m === 'quern' ? 25 : 20);
        const running = netPower > 0 && maxWindPct >= minWind;
        return { type: m, running, rpm: running ? Math.round(24 * speedMult * (maxWindPct / 100) * 10) / 10 : 0 };
    });

    return {
        rawTorqueKN: Math.round(totalTorque * 10) / 10,
        effectiveTorqueKN: effectiveTorque,
        speedMult: Math.round(speedMult * 100) / 100,
        totalResistance: Math.round(totalRes * 10000) / 10000,
        maxWindPct,
        activeMachines
    };
}

// ============================================================================
// 2. 16x16x16 MULTI-MATERIAL MICRO-BLOCK CHISELING
// ============================================================================
function createChiselBlock(baseMaterialId = 'stone_bricks') {
    const voxels = new Uint8Array(16 * 16 * 16).fill(1); // 1 = base material slot
    return {
        baseMaterialId,
        materials: [baseMaterialId],
        voxels,
        filledCount: 4096
    };
}

function addChiselMaterial(block, materialId) {
    if (!block || !materialId) return -1;
    const existing = block.materials.indexOf(materialId);
    if (existing >= 0) return existing + 1;
    block.materials.push(materialId);
    return block.materials.length;
}

function chiselEditVoxel(block, x, y, z, value = 0, brush = 1) {
    if (!block || !block.voxels) return false;
    let changed = false;
    for (let dy = 0; dy < brush; dy++) {
        for (let dz = 0; dz < brush; dz++) {
            for (let dx = 0; dx < brush; dx++) {
                const vx = x + dx, vy = y + dy, vz = z + dz;
                if (vx < 0 || vx >= 16 || vy < 0 || vy >= 16 || vz < 0 || vz >= 16) continue;
                const idx = (vy * 16 + vz) * 16 + vx;
                if (block.voxels[idx] !== value) {
                    if (block.voxels[idx] === 0 && value > 0) block.filledCount++;
                    else if (block.voxels[idx] > 0 && value === 0) block.filledCount--;
                    block.voxels[idx] = value;
                    changed = true;
                }
            }
        }
    }
    return changed;
}

function checkChiselRoomInsulation(block) {
    if (!block || !block.voxels) return { insulates: false, volumePct: 0, bestFaceMissing: 256 };
    const volumePct = Math.round((block.filledCount / 4096) * 1000) / 10;
    if (block.filledCount < 2048) {
        return { insulates: false, volumePct, bestFaceMissing: 256 };
    }
    // Check 6 outer faces: at least one face must have <= 32 missing voxels (>= 224 solid)
    let minMissing = 256;
    const faces = [
        (u, v) => (v * 16 + u) * 16 + 0,      // -X
        (u, v) => (v * 16 + u) * 16 + 15,     // +X
        (u, v) => (0 * 16 + v) * 16 + u,      // -Y
        (u, v) => (15 * 16 + v) * 16 + u,     // +Y
        (u, v) => (v * 16 + 0) * 16 + u,      // -Z
        (u, v) => (v * 16 + 15) * 16 + u      // +Z
    ];
    for (const fn of faces) {
        let missing = 0;
        for (let v = 0; v < 16; v++) {
            for (let u = 0; u < 16; u++) {
                if (block.voxels[fn(u, v)] === 0) missing++;
            }
        }
        if (missing < minMissing) minMissing = missing;
    }
    return {
        insulates: minMissing <= 32,
        volumePct,
        bestFaceMissing: minMissing
    };
}

// ============================================================================
// 3. CLOTHING CONDITION DECAY & WETNESS CHILL (-13.5°C MAX)
// ============================================================================
function getEffectiveClothingWarmth(maxWarmthC, condition = 1.0) {
    const c = Math.max(0, Math.min(1, condition));
    return Math.round(Math.min(maxWarmthC, c * 2 * maxWarmthC) * 10) / 10;
}

function computeWetnessChillC(wetness = 0) {
    const w = Math.max(0, Math.min(1, wetness));
    return Math.round(-13.5 * w * 10) / 10;
}

function repairClothingCondition(currentCond, itemType) {
    const boost = itemType === 'sewing_kit' ? 0.75 : (itemType === 'linen' ? 0.50 : 0.10);
    return Math.min(1.0, Math.max(0, currentCond) + boost);
}

    Object.assign(window.AE, {
        MECH_RESISTANCE, PULVERIZER_TIERS,
        computeWindmillPower, solveMechanicalNetwork,
        createChiselBlock, addChiselMaterial, chiselEditVoxel, checkChiselRoomInsulation,
        getEffectiveClothingWarmth, computeWetnessChillC, repairClothingCondition
    });
})();
