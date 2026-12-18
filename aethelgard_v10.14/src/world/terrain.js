// Module: src/world/terrain.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v2.0 — 128-Height World Generator:
// 27 Smooth-Transition Surface Biomes, 80m Jagged Mountains, 5 Deep Cave Biomes,
// Rock Strata (Limestone/Slate/Granite/Basalt), Vintage Story Ore Veins & Prospecting!
// ============================================================================

const { BIOMES, SEASONS, CHUNK_SIZE } = window.AE;
const { CHUNK_HEIGHT, WATER_Y, BLOCK, voxelIdx } = window.AE;
const { elevNoise, riverNoise, moistNoise, tempNoise, detailNoise, hash2D, getWorldSeed } = window.AE;

function smoothstep(edge0, edge1, x) {
    const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
}

function evalSpline(x, pts) {
    if (x <= pts[0][0]) return pts[0][1];
    const last = pts.length - 1;
    if (x >= pts[last][0]) return pts[last][1];
    for (let i = 0; i < last; i++) {
        const x0 = pts[i][0], x1 = pts[i + 1][0];
        if (x >= x0 && x <= x1) {
            const t = (x - x0) / (x1 - x0);
            const s = t * t * (3 - 2 * t);
            return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * s;
        }
    }
    return pts[last][1];
}

// Spline 1: Continentalness [0..1] on 128-height scale (WATER_Y = 32, mountains up to y=114!)
const CONT_SPLINE = [
    [0.00, 14.0],  // Abyssal Ocean floor (18 blocks deep!)
    [0.18, 22.0],  // Deep Ocean shelf
    [0.27, 31.2],  // Coastline / beaches (WATER_Y = 32)
    [0.36, 35.0],  // Coastal lowlands, swamps & plains
    [0.52, 39.0],  // Broad continental plains & valleys
    [0.66, 48.0],  // Mountain foothills
    [0.80, 62.0],  // High mountain range massif
    [1.00, 76.0]   // Towering alpine spine base
];

const EROSION_AMP_SPLINE = [
    [0.00, 1.65],
    [0.26, 1.15],
    [0.50, 0.55],
    [0.72, 0.22],
    [1.00, 0.12]
];

function ridgedMultifractal(x, z) {
    let sum = 0;
    let weight = 1.0;
    let amp = 0.55;
    let freq = 1.0;
    for (let i = 0; i < 3; i++) {
        const n = detailNoise.fbm(x * freq, z * freq, 1);
        let signal = 1.0 - Math.abs(n * 2.0 - 1.0);
        signal = signal * signal * weight;
        weight = THREE.MathUtils.clamp(signal * 1.85, 0.15, 1.0);
        sum += signal * amp;
        freq *= 2.18;
        amp *= 0.48;
    }
    return THREE.MathUtils.clamp(sum * 1.15, 0, 1);
}

function hash3D(ix, iy, iz) {
    let n = (ix * 374761393 + iy * 668265263 + iz * 1274126177 + (getWorldSeed() | 0)) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    n = n ^ (n >>> 16);
    return (n >>> 0) * 2.3283064365386963e-10;
}

function noise3D(x, y, z) {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const fx = x - ix, fy = y - iy, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const uz = fz * fz * (3 - 2 * fz);

    const c000 = hash3D(ix, iy, iz),     c100 = hash3D(ix + 1, iy, iz);
    const c010 = hash3D(ix, iy + 1, iz), c110 = hash3D(ix + 1, iy + 1, iz);
    const c001 = hash3D(ix, iy, iz + 1), c101 = hash3D(ix + 1, iy, iz + 1);
    const c011 = hash3D(ix, iy + 1, iz + 1), c111 = hash3D(ix + 1, iy + 1, iz + 1);

    const x00 = c000 + (c100 - c000) * ux;
    const x10 = c010 + (c110 - c010) * ux;
    const x01 = c001 + (c101 - c001) * ux;
    const x11 = c011 + (c111 - c011) * ux;
    const y0 = x00 + (x10 - x00) * uy;
    const y1 = x01 + (x11 - x01) * uy;
    return y0 + (y1 - y0) * uz;
}

// 4x4x4 coarse cave lattice for CHUNK_HEIGHT = 128 (5 x 33 x 5 = 825 points/chunk)
const GX = 5, GY = 33, GZ = 5;
const caveGrid1 = new Float32Array(GX * GY * GZ);
const caveGrid2 = new Float32Array(GX * GY * GZ);


// Regional Geological Provinces (Rock Biomes spanning ~250-500 blocks, independent of surface climate)
function getRockProvinceAt(wx, wz) {
    const s = 0.00145;
    const wxW = wx + (detailNoise.fbm(wx * 0.0022, wz * 0.0022, 2) - 0.5) * 42;
    const wzW = wz + (detailNoise.fbm(wx * 0.0022 + 57.1, wz * 0.0022 - 33.4, 2) - 0.5) * 42;
    const g1 = elevNoise.fbm(wxW * s - 91.3, wzW * s + 147.2, 3);
    const g2 = tempNoise.fbm(wxW * s + 213.7, wzW * s - 88.5, 2);

    if (g1 < 0.38) {
        return g2 < 0.50
            ? { id: 'LIMESTONE_KARST', name: 'Limestone Karst', primary: BLOCK.LIMESTONE, deep: BLOCK.SLATE }
            : { id: 'SHALE_BASIN',     name: 'Shale Basin',     primary: BLOCK.SHALE,     deep: BLOCK.STONE };
    }
    if (g1 < 0.52) {
        return g2 < 0.44
            ? { id: 'SANDSTONE_MESA',  name: 'Sandstone Basin', primary: BLOCK.SANDSTONE, deep: BLOCK.LIMESTONE }
            : { id: 'SLATE_HIGHLAND',  name: 'Slate Highland',  primary: BLOCK.SLATE,     deep: BLOCK.STONE };
    }
    if (g1 < 0.65) {
        return { id: 'GRANITE_SHIELD', name: 'Granite Shield',  primary: BLOCK.STONE,     deep: BLOCK.BASALT };
    }
    return { id: 'BASALT_PROVINCE',    name: 'Basalt Province', primary: BLOCK.BASALT,    deep: BLOCK.BASALT };
}

// Vintage Story + TFC Regional Ore Density Map (queried by Prospecting Pick & Disc Vein Generator)
function getRegionalOreDensities(wx, wz) {
    const s = 0.0032;
    return {
        copper:     THREE.MathUtils.clamp((elevNoise.fbm(wx * s + 19.1, wz * s - 41.3, 2) - 0.28) * 2.0, 0, 1),
        coal:       THREE.MathUtils.clamp((moistNoise.fbm(wx * s + 53.7, wz * s + 118.2, 2) - 0.40) * 2.1, 0, 1),
        tin:        THREE.MathUtils.clamp((moistNoise.fbm(wx * s - 77.4, wz * s + 63.2, 2) - 0.40) * 2.2, 0, 1),
        zinc:       THREE.MathUtils.clamp((tempNoise.fbm(wx * s + 112.5, wz * s + 28.9, 2) - 0.42) * 2.2, 0, 1),
        bismuth:    THREE.MathUtils.clamp((riverNoise.fbm(wx * s - 143.2, wz * s - 91.7, 2) - 0.12) * 2.3, 0, 1),
        iron:       THREE.MathUtils.clamp((detailNoise.fbm(wx * s + 211.8, wz * s - 134.5, 2) - 0.42) * 2.2, 0, 1),
        quartz:     THREE.MathUtils.clamp((tempNoise.fbm(wx * s - 175.3, wz * s - 219.6, 2) - 0.28) * 2.2, 0, 1),
        goldSilver: THREE.MathUtils.clamp((elevNoise.fbm(wx * s - 289.1, wz * s + 197.4, 2) - 0.46) * 2.4, 0, 1),
        galena:     THREE.MathUtils.clamp((riverNoise.fbm(wx * s + 312.4, wz * s - 165.8, 2) - 0.36) * 2.2, 0, 1),
        halite:     THREE.MathUtils.clamp((moistNoise.fbm(wx * s - 241.9, wz * s - 291.3, 2) - 0.38) * 2.3, 0, 1),
        sulfur:     THREE.MathUtils.clamp((tempNoise.fbm(wx * s + 388.2, wz * s + 144.6, 2) - 0.38) * 2.3, 0, 1),
        gold:       THREE.MathUtils.clamp((elevNoise.fbm(wx * s + 441.5, wz * s - 318.2, 2) - 0.48) * 2.5, 0, 1),
        silver:     THREE.MathUtils.clamp((detailNoise.fbm(wx * s - 372.1, wz * s + 266.9, 2) - 0.46) * 2.4, 0, 1),
        gems:       THREE.MathUtils.clamp((riverNoise.fbm(wx * s + 519.7, wz * s + 412.1, 2) - 0.50) * 2.6, 0, 1)
    };
}

function formatOreGrade(d) {
    if (d > 0.72) return 'Bountiful';
    if (d > 0.52) return 'High';
    if (d > 0.34) return 'Medium';
    if (d > 0.18) return 'Poor';
    return 'Trace';
}

function prospectChunkOresData(wx, wz) {
    const d = getRegionalOreDensities(wx, wz);
    const prov = getRockProvinceAt(wx, wz);
    const isLimestone = prov.primary === BLOCK.LIMESTONE;
    const list = [
        { name: isLimestone ? 'Malachite Copper' : 'Native Copper', code: 'Cu', color: isLimestone ? '#22c55e' : '#e07b39', val: d.copper, maxPpt: 28.0 },
        { name: 'Coal Seam',         code: 'C',  color: '#64748b', val: d.coal,    maxPpt: 32.0 },
        { name: 'Cassiterite (Tin)', code: 'Sn', color: '#94a3b8', val: d.tin,     maxPpt: 16.5 },
        { name: 'Sphalerite (Zinc)', code: 'Zn', color: '#a3be8c', val: d.zinc,    maxPpt: 18.0 },
        { name: 'Bismuthinite',      code: 'Bi', color: '#2dd4bf', val: d.bismuth, maxPpt: 14.0 },
        { name: 'Hematite (Iron)',   code: 'Fe', color: '#d97757', val: d.iron,    maxPpt: 22.0 },
        { name: 'Galena (Lead)',     code: 'Pb', color: '#818cf8', val: d.galena,  maxPpt: 16.0 },
        { name: 'Halite (Salt)',     code: 'Na', color: '#f5d0c5', val: d.halite,  maxPpt: 24.0 },
        { name: 'Brimstone Sulfur',  code: 'S',  color: '#facc15', val: d.sulfur,  maxPpt: 19.0 },
        { name: 'Native Gold',       code: 'Au', color: '#fbbf24', val: Math.max(d.gold, d.goldSilver * 0.85), maxPpt: 11.5 },
        { name: 'Native Silver',     code: 'Ag', color: '#e2e8f0', val: d.silver,  maxPpt: 12.5 },
        { name: 'Deep Gemstones',    code: 'Gm', color: '#f43f5e', val: d.gems,    maxPpt: 8.5 }
    ].filter(x => x.val > 0.15).sort((a, b) => b.val - a.val);

    if (list.length === 0) {
        return {
            province: prov.name,
            topOre: 'Barren Strata',
            topCode: '—',
            topColor: '#6b7280',
            topGrade: 'Trace',
            topPpt: '0.0',
            text: `[${prov.name}] No significant ore traces detected.`
        };
    }
    const top = list[0];
    const topPpt = (top.val * top.maxPpt).toFixed(1);
    const text = `[${prov.name}] ` + list.slice(0, 3).map(x => `${x.name}: ${formatOreGrade(x.val)} (${(x.val * x.maxPpt).toFixed(1)}‰)`).join(' · ');
    return {
        province: prov.name,
        topOre: top.name,
        topCode: top.code,
        topColor: top.color,
        topGrade: formatOreGrade(top.val),
        topPpt,
        text
    };
}

function prospectChunkOres(wx, wz) {
    return prospectChunkOresData(wx, wz).text;
}

// Vintage Story + TFC Tilted Ore Disc & Vein Cell Generator (32x32 vein cells, seamless across chunks)
const VEIN_CELL = 32;
function buildChunkOreDiscs(cx, cz) {
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;
    const minVx = Math.floor((startX - 14) / VEIN_CELL);
    const maxVx = Math.floor((startX + CHUNK_SIZE + 14) / VEIN_CELL);
    const minVz = Math.floor((startZ - 14) / VEIN_CELL);
    const maxVz = Math.floor((startZ + CHUNK_SIZE + 14) / VEIN_CELL);
    const discs = [];

    for (let vx = minVx; vx <= maxVx; vx++) {
        for (let vz = minVz; vz <= maxVz; vz++) {
            const cellCx = vx * VEIN_CELL + 16;
            const cellCz = vz * VEIN_CELL + 16;
            const d = getRegionalOreDensities(cellCx, cellCz);
            const candidates = [
                { ore: BLOCK.COPPER_ORE,     dens: d.copper,     yMin: 14, yMax: 42, rad: 5.5, thick: 1.6, salt: 11 },
                { ore: BLOCK.COAL_ORE,       dens: d.coal,       yMin: 18, yMax: 44, rad: 7.0, thick: 2.0, salt: 23 },
                { ore: BLOCK.FIRE_CLAY,      dens: 0.65,         yMin: 18, yMax: 46, rad: 6.5, thick: 1.8, salt: 37 },
                { ore: BLOCK.BITUMINOUS_ORE, dens: d.coal,       yMin: 8,  yMax: 24, rad: 6.5, thick: 1.8, salt: 37 },
                { ore: BLOCK.TIN_ORE,        dens: d.tin,        yMin: 9,  yMax: 28, rad: 4.5, thick: 1.4, salt: 41 },
                { ore: BLOCK.ZINC_ORE,       dens: d.zinc,       yMin: 8,  yMax: 25, rad: 4.5, thick: 1.4, salt: 53 },
                { ore: BLOCK.BISMUTH_ORE,    dens: d.bismuth,    yMin: 12, yMax: 30, rad: 4.8, thick: 1.5, salt: 67 },
                { ore: BLOCK.IRON_ORE,       dens: d.iron,       yMin: 3,  yMax: 22, rad: 8.5, thick: 1.8, salt: 79 },
                { ore: BLOCK.QUARTZ_ORE,     dens: d.quartz,     yMin: 4,  yMax: 28, rad: 7.5, thick: 1.5, salt: 97 },
                { ore: BLOCK.MALACHITE_ORE,  dens: d.copper,     yMin: 16, yMax: 42, rad: 5.2, thick: 1.5, salt: 113 },
                { ore: BLOCK.GALENA_ORE,     dens: d.galena,     yMin: 8,  yMax: 26, rad: 5.0, thick: 1.5, salt: 127 },
                { ore: BLOCK.HALITE_ORE,     dens: d.halite,     yMin: 16, yMax: 38, rad: 6.2, thick: 1.9, salt: 139 },
                { ore: BLOCK.SULFUR_ORE,     dens: d.sulfur,     yMin: 5,  yMax: 22, rad: 5.2, thick: 1.6, salt: 151 },
                { ore: BLOCK.GOLD_ORE,       dens: d.gold,       yMin: 3,  yMax: 18, rad: 4.5, thick: 1.3, salt: 167 },
                { ore: BLOCK.SILVER_ORE,     dens: d.silver,     yMin: 5,  yMax: 22, rad: 4.8, thick: 1.3, salt: 181 },
                { ore: BLOCK.GEM_ORE,        dens: d.gems,       yMin: 2,  yMax: 13, rad: 4.0, thick: 1.2, salt: 199 }
            ];
            for (let i = 0; i < candidates.length; i++) {
                const c = candidates[i];
                if (c.dens < 0.16) continue;
                const hSpawn = hash2D(vx, vz, c.salt);
                if (hSpawn > 0.16 + c.dens * 0.52) continue;
                const ox = vx * VEIN_CELL + 6 + hash2D(vx, vz, c.salt + 1) * 20;
                const oz = vz * VEIN_CELL + 6 + hash2D(vx, vz, c.salt + 2) * 20;
                const oy = Math.round(c.yMin + hash2D(vx, vz, c.salt + 3) * (c.yMax - c.yMin));
                const r = c.rad * (0.78 + c.dens * 0.52);
                // Quick AABB check against this 16x16 chunk
                if (ox + r < startX || ox - r > startX + CHUNK_SIZE || oz + r < startZ || oz - r > startZ + CHUNK_SIZE) continue;
                discs.push({
                    ore: c.ore,
                    ox, oy, oz,
                    rSq: r * r,
                    halfThick: c.thick * 0.5,
                    tiltX: (hash2D(vx, vz, c.salt + 4) - 0.5) * 0.42,
                    tiltZ: (hash2D(vx, vz, c.salt + 5) - 0.5) * 0.42,
                    hasGold: (c.ore === BLOCK.QUARTZ_ORE && (d.goldSilver > 0.30 || hash2D(vx, vz, 131) < 0.35))
                });
            }
        }
    }
    return discs;
}

function sampleColumnInfo(wx, wz, seasonIndex = 0) {
    const warpX = wx + (detailNoise.fbm(wx * 0.0018, wz * 0.0018, 2) - 0.5) * 26;
    const warpZ = wz + (detailNoise.fbm(wx * 0.0018 + 31.7, wz * 0.0018 + 17.3, 2) - 0.5) * 26;

    const contRaw = elevNoise.fbm(warpX * 0.0017, warpZ * 0.0017, 4);
    const erosRaw = riverNoise.fbm(warpX * 0.0021 + 113.2, warpZ * 0.0021 - 71.4, 3);
    const C = THREE.MathUtils.clamp((contRaw - 0.5) * 1.58 + 0.5, 0, 1);
    const E = THREE.MathUtils.clamp((erosRaw - 0.5) * 1.55 + 0.5, 0, 1);

    const mRaw = moistNoise.fbm(warpX * 0.0010, warpZ * 0.0010, 2);
    const tRaw = tempNoise.fbm(warpX * 0.0009 + 73.1, warpZ * 0.0009 - 41.9, 2);
    // Smooth micro-feathered biome border dither (+/- 0.025) so transitions feather organically!
    const edgeFeather = (hash2D(wx, wz, 521) - 0.5) * 0.04;
    const M_macro = THREE.MathUtils.clamp((mRaw - 0.5) * 1.80 + 0.5 + edgeFeather, 0, 1);
    const T_macro = THREE.MathUtils.clamp((tRaw - 0.5) * 1.80 + 0.5 + edgeFeather, 0, 1);

    const volcRaw = elevNoise.fbm(wx * 0.0012 - 211.4, wz * 0.0012 + 163.8, 2);
    const V = THREE.MathUtils.clamp((volcRaw - 0.5) * 1.65 + 0.5, 0, 1);

    // Towering 80m+ Jagged Ridged Multifractal Mountains!
    const baseH = evalSpline(C, CONT_SPLINE);
    const amp   = evalSpline(E, EROSION_AMP_SPLINE);
    const ridge = ridgedMultifractal(warpX * 0.0062, warpZ * 0.0062);
    const crag  = ridgedMultifractal(wx * 0.018 + 41.2, wz * 0.018 - 27.5);

    const mtnMask = smoothstep(0.48, 0.80, C) * smoothstep(0.64, 0.12, E);
    const ridgeLift = Math.pow(ridge, 1.50) * (6.5 * amp + 38.0 * mtnMask) + Math.pow(crag, 1.95) * (14.0 * mtnMask);
    const valleyRelief = (detailNoise.fbm(wx * 0.012, wz * 0.012, 2) - 0.5) * (3.2 * amp);

    let rawH = baseH + ridgeLift + valleyRelief;

    // Archipelago Islands in Open Ocean
    let isIsland = false;
    if (C < 0.28) {
        const islN = detailNoise.fbm(wx * 0.014 - 88.3, wz * 0.014 + 52.1, 3);
        if (islN > 0.65) {
            const islLift = smoothstep(0.65, 0.82, islN) * 15.5;
            rawH = Math.max(rawH, WATER_Y - 1.5 + islLift);
            if (rawH > WATER_Y + 0.3) isIsland = true;
        }
    }

    // Deep, Wide Winding Inland Rivers
    const riverDist = Math.abs(riverNoise.fbm(warpX * 0.0036, warpZ * 0.0036, 3) - 0.5);
    const riverWidth = 0.042 + smoothstep(0.58, 0.28, C) * 0.024;
    const riverProximity = smoothstep(riverWidth * 1.9, 0.0, riverDist);
    if (!isIsland && C >= 0.27 && riverDist < riverWidth && rawH > WATER_Y - 2 && rawH < WATER_Y + 20) {
        const carve = (riverWidth - riverDist) / riverWidth;
        const sm = carve * carve * (3 - 2 * carve);
        const bedDepth = WATER_Y - (2.6 + smoothstep(0.55, 0.28, C) * 2.6);
        rawH = THREE.MathUtils.lerp(rawH, bedDepth, sm * 0.96);
    }

    // Real-World Sahara Erg Dunes + Rare Desert Oasis Depressions
    const isDesertClimate = T_macro > 0.66 && M_macro < 0.28;
    if (isDesertClimate && rawH > WATER_Y + 1 && rawH < WATER_Y + 22) {
        const duneMask = smoothstep(0.64, 0.74, T_macro) * smoothstep(0.30, 0.18, M_macro);
        const duneWave = Math.sin(wx * 0.055 + wz * 0.038 + detailNoise.fbm(wx * 0.015, wz * 0.015, 2) * 5.5);
        // Asymmetric windward/leeward Sahara erg ridge profile (2.8m tall sweeping dunes!)
        const ergRidge = (duneWave + 0.35 * Math.sin(duneWave * Math.PI)) * 2.6;
        rawH += ergRidge * duneMask;
        // Occasional lush Sahara oasis depression carved down to shallow water!
        const oasisN = moistNoise.fbm(wx * 0.011 + 19.2, wz * 0.011 - 44.7, 2);
        if (oasisN > 0.76 && rawH < WATER_Y + 10) {
            const oCut = smoothstep(0.76, 0.84, oasisN);
            rawH = THREE.MathUtils.lerp(rawH, WATER_Y - 1.2, oCut);
        }
    }

    // Minecraft-style Swamp Flats: carve shallow murky pools & flat boggy islands in warm-wet lowlands
    if (!isIsland && C >= 0.28 && T_macro >= 0.44 && T_macro < 0.68 && M_macro >= 0.62 && rawH > WATER_Y - 1 && rawH < WATER_Y + 6) {
        const swPool = detailNoise.fbm(wx * 0.052 + 73.1, wz * 0.052 - 31.4, 2);
        const swMask = smoothstep(0.60, 0.70, M_macro) * smoothstep(WATER_Y + 6, WATER_Y + 2, rawH);
        const targetSwY = swPool < 0.44 ? (WATER_Y - 1.0) : (WATER_Y + 1.0);
        rawH = THREE.MathUtils.lerp(rawH, targetSwY, swMask * 0.85);
    }

    const mesaBlend = smoothstep(0.58, 0.68, T_macro) * smoothstep(0.40, 0.28, M_macro)
                    * smoothstep(WATER_Y + 4, WATER_Y + 9, rawH) * smoothstep(WATER_Y + 26, WATER_Y + 20, rawH);
    if (mesaBlend > 0.01) {
        const terracedH = Math.round(rawH / 3) * 3;
        rawH = THREE.MathUtils.lerp(rawH, terracedH, mesaBlend * 0.85);
    }

    // Inland Glacial & Freshwater Lake Basins (so ALPINE_LAKE & DEEP_WATER form naturally)
    if (!isIsland && C >= 0.30 && !isDesertClimate && riverProximity <= 0.35 && rawH < WATER_Y + 12) {
        const lakeN = moistNoise.fbm(wx * 0.0085 - 53.1, wz * 0.0085 + 88.4, 2);
        if (lakeN > 0.72) {
            const lCut = smoothstep(0.72, 0.82, lakeN);
            rawH = THREE.MathUtils.lerp(rawH, WATER_Y - 5.2, lCut);
        }
    }

    const surfaceY = Math.max(12, Math.min(CHUNK_HEIGHT - 10, Math.round(rawH)));

    // Altitude Lapse Rate (coupled cleanly to height above sea level!)
    const altAboveSea = Math.max(0, surfaceY - WATER_Y);
    const T = THREE.MathUtils.clamp(T_macro - Math.max(0, altAboveSea - 6) * 0.012, 0, 1);
    const M = THREE.MathUtils.clamp(M_macro + riverProximity * 0.14 - Math.max(0, altAboveSea - 14) * 0.006, 0, 1);

    let biome = BIOMES.MEADOW;
    let surfaceBlock = BLOCK.GRASS;
    let subsoilBlock = BLOCK.DIRT;
    let rockBlock = BLOCK.STONE;

    if (surfaceY < WATER_Y) {
        const depth = WATER_Y - surfaceY;
        const reefNoise = detailNoise.fbm(wx * 0.018 + 211.7, wz * 0.018 - 94.3, 2);
        if (C < 0.27) {
            // OCEANIC ZONES
            if (depth >= 12 || C < 0.13) {
                biome = BIOMES.ABYSSAL_TRENCH; surfaceBlock = BLOCK.BASALT; subsoilBlock = BLOCK.GRAVEL;
            } else if (T_macro < 0.28) {
                biome = BIOMES.POLAR_SEA; surfaceBlock = BLOCK.GRAVEL; subsoilBlock = BLOCK.GRAVEL;
            } else if (C < 0.19) {
                biome = BIOMES.DEEP_OCEAN; surfaceBlock = BLOCK.GRAVEL; subsoilBlock = BLOCK.GRAVEL;
            } else if (depth <= 5 && T_macro >= 0.50 && reefNoise > 0.48) {
                biome = BIOMES.CORAL_REEF; surfaceBlock = BLOCK.SAND; subsoilBlock = BLOCK.SAND;
            } else if (depth >= 3 && depth <= 9 && T_macro >= 0.28 && T_macro < 0.60 && reefNoise > 0.44) {
                biome = BIOMES.KELP_FOREST; surfaceBlock = BLOCK.GRAVEL; subsoilBlock = BLOCK.SAND;
            } else if (depth <= 3 && reefNoise > 0.38) {
                biome = BIOMES.SEAGRASS_MEADOW; surfaceBlock = BLOCK.SAND; subsoilBlock = BLOCK.SAND;
            } else {
                biome = BIOMES.OCEAN; surfaceBlock = BLOCK.SAND; subsoilBlock = BLOCK.GRAVEL;
            }
        } else {
            // INLAND FRESHWATER ZONES (Rivers, Lakes, Ponds, Bayous, Oases, Hot Springs)
            if (V > 0.68 && T_macro > 0.42) {
                biome = BIOMES.THERMAL_SPRING; surfaceBlock = BLOCK.GRAVEL; subsoilBlock = BLOCK.BASALT;
            } else if (isDesertClimate) {
                biome = BIOMES.OASIS_POOL; surfaceBlock = BLOCK.SAND; subsoilBlock = BLOCK.SAND;
            } else if (M_macro >= 0.62 && T_macro >= 0.44) {
                biome = BIOMES.BAYOU_POOL; surfaceBlock = BLOCK.MUD; subsoilBlock = BLOCK.MUD;
            } else if (riverProximity > 0.35) {
                biome = BIOMES.RIVER; surfaceBlock = depth >= 2 ? BLOCK.GRAVEL : BLOCK.SAND; subsoilBlock = BLOCK.GRAVEL;
            } else if (depth >= 3 && T_macro < 0.42) {
                biome = BIOMES.ALPINE_LAKE; surfaceBlock = BLOCK.GRAVEL; subsoilBlock = BLOCK.GRAVEL;
            } else if (depth >= 3) {
                biome = BIOMES.DEEP_WATER; surfaceBlock = BLOCK.GRAVEL; subsoilBlock = BLOCK.GRAVEL;
            } else if (M_macro >= 0.42 && depth <= 2) {
                biome = BIOMES.LILY_POND; surfaceBlock = BLOCK.DIRT; subsoilBlock = BLOCK.GRAVEL;
            } else {
                biome = BIOMES.SHALLOW_WATER; surfaceBlock = BLOCK.SAND; subsoilBlock = BLOCK.GRAVEL;
            }
        }
    } else if (isIsland) {
        biome = BIOMES.ISLAND_SHORE;
        surfaceBlock = surfaceY <= WATER_Y + 2 ? BLOCK.SAND : BLOCK.GRASS;
        subsoilBlock = BLOCK.SAND;
    } else if (surfaceY === WATER_Y + 1 && M < 0.62) {
        biome = BIOMES.SAND; surfaceBlock = BLOCK.SAND; subsoilBlock = BLOCK.SAND;
    } else if (surfaceY <= WATER_Y + 2 && M >= 0.62) {
        if (T >= 0.44) {
            biome = BIOMES.CYPRESS_SWAMP; surfaceBlock = BLOCK.MUD; subsoilBlock = BLOCK.MUD;
        } else {
            biome = BIOMES.PEAT_BOG; surfaceBlock = BLOCK.PEAT; subsoilBlock = BLOCK.DIRT;
        }
    } else if (V > 0.82 && altAboveSea >= 18) {
        biome = BIOMES.VOLCANIC_CALDERA; surfaceBlock = BLOCK.ASH; subsoilBlock = BLOCK.BASALT; rockBlock = BLOCK.BASALT;
    } else if (V > 0.74 && altAboveSea >= 12) {
        biome = BIOMES.BASALT_SCREE; surfaceBlock = BLOCK.BASALT; subsoilBlock = BLOCK.BASALT; rockBlock = BLOCK.BASALT;
    } else if (altAboveSea >= 54) {
        biome = BIOMES.GLACIAL_ICE_PEAKS; surfaceBlock = BLOCK.ICE; subsoilBlock = BLOCK.SNOW;
    } else if (altAboveSea >= 38 || (altAboveSea >= 28 && T < 0.22)) {
        biome = BIOMES.SNOW_PEAK; surfaceBlock = BLOCK.SNOW; subsoilBlock = BLOCK.STONE;
    } else if (altAboveSea >= 28) {
        biome = BIOMES.ALPINE; surfaceBlock = BLOCK.STONE; subsoilBlock = BLOCK.STONE;
    } else if (altAboveSea >= 19) {
        biome = BIOMES.MOUNTAINS; surfaceBlock = (altAboveSea < 23 && M > 0.38) ? BLOCK.GRASS : BLOCK.STONE; subsoilBlock = BLOCK.STONE;
    } else if (altAboveSea >= 14 && T >= 0.26 && M >= 0.36 && mesaBlend <= 0.45) {
        biome = BIOMES.ALPINE_MEADOW; surfaceBlock = BLOCK.GRASS; subsoilBlock = BLOCK.DIRT;
    } else if (mesaBlend > 0.45) {
        biome = BIOMES.CANYON_MESA; surfaceBlock = BLOCK.TERRACOTTA; subsoilBlock = BLOCK.REDROCK; rockBlock = BLOCK.REDROCK;
    } else if (T < 0.22) {
        biome = BIOMES.SNOWY_TUNDRA; surfaceBlock = BLOCK.SNOW; subsoilBlock = BLOCK.DIRT;
    } else if (T < 0.38) {
        if (M < 0.40) { biome = BIOMES.HEATHER_MOOR; surfaceBlock = BLOCK.HEATHER; }
        else if (M >= 0.66) { biome = BIOMES.REDWOOD_FOREST; surfaceBlock = BLOCK.MOSS; }
        else { biome = BIOMES.TAIGA; surfaceBlock = BLOCK.MOSS; }
    } else if (T < 0.64) {
        if (M < 0.32) { biome = BIOMES.SUNLIT_PLAINS; surfaceBlock = BLOCK.GRASS; }
        else if (M < 0.46) { biome = BIOMES.MEADOW; surfaceBlock = BLOCK.GRASS; }
        else if (M < 0.64) { biome = BIOMES.WOODLAND; surfaceBlock = BLOCK.GRASS; }
        else if (M < 0.78) { biome = BIOMES.REDWOOD_FOREST; surfaceBlock = BLOCK.MOSS; }
        else { biome = BIOMES.ANCIENT_GROVE; surfaceBlock = BLOCK.MOSS; }
    } else {
        if (M < 0.22) {
            if (altAboveSea <= 4 && E > 0.65) {
                biome = BIOMES.SALT_FLATS; surfaceBlock = BLOCK.SALT_CRUST; subsoilBlock = BLOCK.SANDSTONE; rockBlock = BLOCK.SANDSTONE;
            } else {
                biome = BIOMES.SAND_DESERT; surfaceBlock = BLOCK.SAND; subsoilBlock = BLOCK.SANDSTONE; rockBlock = BLOCK.SANDSTONE;
            }
        } else if (M < 0.42) {
            biome = BIOMES.SAVANNA; surfaceBlock = BLOCK.SAVANNA_GRASS;
        } else if (M < 0.64) {
            biome = BIOMES.AUTUMN_BIRCH; surfaceBlock = BLOCK.BIRCH_GRASS;
        } else {
            biome = BIOMES.TROPICAL_JUNGLE; surfaceBlock = BLOCK.JUNGLE_TURF;
        }
    }

    // 5 Underground Cave Biomes keyed by deep regional noise
    const caveN = moistNoise.fbm(wx * 0.008 - 41.2, wz * 0.008 + 88.6, 2);
    const caveBiome = caveN < 0.32 ? 'dripstone' : (caveN < 0.52 ? 'fungal' : (caveN < 0.72 ? 'crystal' : 'karst'));

    const season = SEASONS[seasonIndex] || SEASONS[0];
    let mapHex = biome.hex;
    if (season.name === 'Winter' && !biome.liquid && biome !== BIOMES.VOLCANIC_CALDERA && biome !== BIOMES.CANYON_MESA && biome !== BIOMES.SAND_DESERT && biome !== BIOMES.SALT_FLATS && biome !== BIOMES.TROPICAL_JUNGLE) {
        mapHex = '#bcc7d1';
    }

    // Authentic Vintage Story Surface Clay Deposits (Blue Clay near rivers/shores, Red Clay in meadows/forests)
    if (!biome.liquid && surfaceY >= WATER_Y && surfaceY <= WATER_Y + 20) {
        const clayN = moistNoise.fbm(wx * 0.055 + 412.7, wz * 0.055 - 289.3, 2);
        if (surfaceY <= WATER_Y + 4 && clayN > 0.66 && (surfaceBlock === BLOCK.SAND || surfaceBlock === BLOCK.MUD || surfaceBlock === BLOCK.GRASS || surfaceBlock === BLOCK.PEAT)) {
            surfaceBlock = BLOCK.BLUE_CLAY;
            subsoilBlock = BLOCK.BLUE_CLAY;
        } else if (surfaceY > WATER_Y + 2 && clayN > 0.70 && (surfaceBlock === BLOCK.GRASS || surfaceBlock === BLOCK.MOSS || surfaceBlock === BLOCK.BIRCH_GRASS || surfaceBlock === BLOCK.HEATHER)) {
            surfaceBlock = BLOCK.RED_CLAY;
            subsoilBlock = BLOCK.RED_CLAY;
        }
    }

    return {
        biome, caveBiome, surfaceY, height: surfaceY + 1,
        surfaceBlock, subsoilBlock, rockBlock, rockProvince: getRockProvinceAt(wx, wz), mapHex, C, E, M, T, riverProximity
    };
}

/**
 * Fill 16×128×16 chunk with Rock Strata, 5 Deep Cave Biomes, Vintage Story Ore Veins & Surface Copper!
 */

const SURFACE_ORE_PEBBLE_META = {
    [BLOCK.COPPER_ORE]:      { name: 'Native Copper',   drop: 'copper_nugget',  oreColor: 0xd97736, rockColor: 0x6b7075 },
    [BLOCK.TIN_ORE]:         { name: 'Cassiterite Tin', drop: 'tin_nugget',     oreColor: 0x94a3b8, rockColor: 0x5c636e },
    [BLOCK.ZINC_ORE]:        { name: 'Sphalerite Zinc', drop: 'zinc_nugget',    oreColor: 0xa3b899, rockColor: 0x5b615a },
    [BLOCK.BISMUTH_ORE]:     { name: 'Bismuthinite',    drop: 'bismuth_nugget', oreColor: 0x2dd4bf, rockColor: 0x4f5661 },
    [BLOCK.IRON_ORE]:        { name: 'Hematite Iron',   drop: 'iron_ore',       oreColor: 0xa6462b, rockColor: 0x595350 },
    [BLOCK.GOLD_SILVER_ORE]: { name: 'Gold/Silver',     drop: 'silver_gold',    oreColor: 0xfacc15, rockColor: 0x73706a },
    [BLOCK.COAL_ORE]:        { name: 'Lignite Coal',    drop: 'coal',           oreColor: 0x1e293b, rockColor: 0x52575e },
    [BLOCK.MALACHITE_ORE]:   { name: 'Malachite',       drop: 'copper_nugget',  oreColor: 0x22c55e, rockColor: 0x8c8a7e },
    [BLOCK.GALENA_ORE]:      { name: 'Galena Lead',     drop: 'lead_nugget',    oreColor: 0x94a3b8, rockColor: 0x4b5360 },
    [BLOCK.HALITE_ORE]:      { name: 'Rock Salt',       drop: 'rock_salt',      oreColor: 0xf5d0c5, rockColor: 0x8f857e },
    [BLOCK.SULFUR_ORE]:      { name: 'Brimstone',       drop: 'sulfur',         oreColor: 0xfacc15, rockColor: 0x45484f },
    [BLOCK.GOLD_ORE]:        { name: 'Native Gold',     drop: 'gold_nugget',    oreColor: 0xfbbf24, rockColor: 0x5a5e66 },
    [BLOCK.SILVER_ORE]:      { name: 'Native Silver',   drop: 'silver_nugget',  oreColor: 0xe2e8f0, rockColor: 0x525864 }
};

function getSurfaceOreMarkerAt(wx, wz, topY, chunkDiscs = null) {
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const discs = chunkDiscs || buildChunkOreDiscs(cx, cz);
    for (let i = 0; i < discs.length; i++) {
        const disc = discs[i];
        const dx = wx - disc.ox;
        const dz = wz - disc.oz;
        if (dx * dx + dz * dz > disc.rSq) continue;
        const planeY = disc.oy + dx * disc.tiltX + dz * disc.tiltZ;
        const depth = topY - planeY;
        // TFC / Vintage Story rule: surface ore pebbles ONLY spawn directly above shallow underground veins!
        if (depth >= 2 && depth <= 18) {
            const oreId = (disc.ore === BLOCK.QUARTZ_ORE && disc.hasGold) ? BLOCK.GOLD_SILVER_ORE : disc.ore;
            const meta = SURFACE_ORE_PEBBLE_META[oreId];
            if (meta) return { oreId, ...meta };
        }
    }
    return null;
}

function fillChunkVoxels(cx, cz, voxels, world, seasonIndex, poi) {
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;
    const colInfos = new Array(CHUNK_SIZE * CHUNK_SIZE);
    const isWinter = (SEASONS[seasonIndex] || SEASONS[0]).name === 'Winter';
    const oreDens = getRegionalOreDensities(startX + 8, startZ + 8);
    const oreDiscs = buildChunkOreDiscs(cx, cz);

    let maxColTop = WATER_Y;
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
            const info = sampleColumnInfo(startX + lx, startZ + lz, seasonIndex);
            colInfos[lx * CHUNK_SIZE + lz] = info;
            if (info.surfaceY > maxColTop) maxColTop = info.surfaceY;
        }
    }

    const maxGy = Math.min(GY - 1, Math.ceil(maxColTop / 4));
    for (let gy = 0; gy <= maxGy; gy++) {
        const wy = gy * 4;
        const yOff = gy * GX * GZ;
        for (let gz = 0; gz < GZ; gz++) {
            const wz = startZ + gz * 4;
            const zOff = yOff + gz * GX;
            for (let gx = 0; gx < GX; gx++) {
                const wx = startX + gx * 4;
                caveGrid1[zOff + gx] = noise3D(wx * 0.058, wy * 0.095, wz * 0.058);
                caveGrid2[zOff + gx] = noise3D(wx * 0.058 + 47.3, wy * 0.095 + 19.1, wz * 0.058 - 29.7);
            }
        }
    }

    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const gx0 = lx >> 2;
        const tx = (lx & 3) * 0.25;
        const wx = startX + lx;

        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
            const gz0 = lz >> 2;
            const tz = (lz & 3) * 0.25;
            const wz = startZ + lz;
            const info = colInfos[lx * CHUNK_SIZE + lz];

            const topY = info.surfaceY;
            const nearPoi = poi && Math.hypot(wx - poi.wx, wz - poi.wz) < 5.5;
            const nearSpawn = world && world.spawnPos && Math.hypot(wx - world.spawnPos.x, wz - world.spawnPos.z) < 6.5;
            const canCarve = !nearPoi && !nearSpawn && topY > WATER_Y + 2;
            const maxYFill = Math.max(topY, WATER_Y);

            voxels[voxelIdx(lx, 0, lz)] = BLOCK.BEDROCK;

            for (let y = 1; y <= maxYFill; y++) {
                let b = BLOCK.AIR;

                if (y <= topY) {
                    let carved = false;
                    if (canCarve && y >= 2) {
                        const gy0 = y >> 2;
                        const ty = (y & 3) * 0.25;
                        const i000 = (gy0 * GZ + gz0) * GX + gx0;
                        const i100 = i000 + 1;
                        const i001 = i000 + GX;
                        const i101 = i001 + 1;
                        const i010 = i000 + GX * GZ;
                        const i110 = i010 + 1;
                        const i011 = i010 + GX;
                        const i111 = i011 + 1;

                        const c1a = (caveGrid1[i000] + (caveGrid1[i100] - caveGrid1[i000]) * tx) * (1 - tz)
                                  + (caveGrid1[i001] + (caveGrid1[i101] - caveGrid1[i001]) * tx) * tz;
                        const c1b = (caveGrid1[i010] + (caveGrid1[i110] - caveGrid1[i010]) * tx) * (1 - tz)
                                  + (caveGrid1[i011] + (caveGrid1[i111] - caveGrid1[i011]) * tx) * tz;
                        const c1 = c1a + (c1b - c1a) * ty;

                        const c2a = (caveGrid2[i000] + (caveGrid2[i100] - caveGrid2[i000]) * tx) * (1 - tz)
                                  + (caveGrid2[i001] + (caveGrid2[i101] - caveGrid2[i001]) * tx) * tz;
                        const c2b = (caveGrid2[i010] + (caveGrid2[i110] - caveGrid2[i010]) * tx) * (1 - tz)
                                  + (caveGrid2[i011] + (caveGrid2[i111] - caveGrid2[i011]) * tx) * tz;
                        const c2 = c2a + (c2b - c2a) * ty;

                        // Larger deep cavern chambers below y=26, plus hillside cave mouths!
                        const isSurfaceBreach = (y >= topY - 1);
                        if (!isSurfaceBreach) {
                            const w1 = y < 24 ? 0.098 : 0.078;
                            const w2 = y < 24 ? 0.108 : 0.088;
                            if (Math.abs(c1 - 0.5) < w1 && Math.abs(c2 - 0.5) < w2) carved = true;
                        } else if (topY > WATER_Y + 5) {
                            if (Math.abs(c1 - 0.5) < 0.046 && Math.abs(c2 - 0.5) < 0.052) carved = true;
                        }
                    }

                    if (carved) {
                        // Flooded Karst River cave biome fills low caverns y <= 9 with underground water!
                        if (info.caveBiome === 'karst' && y <= 9 && y >= 3) b = BLOCK.WATER;
                    } else {
                        if (y === topY) {
                            b = (isWinter && (info.surfaceBlock === BLOCK.GRASS || info.surfaceBlock === BLOCK.MOSS || info.surfaceBlock === BLOCK.BIRCH_GRASS)) ? BLOCK.SNOW : info.surfaceBlock;
                        } else if (y >= topY - 3) {
                            b = info.subsoilBlock;
                        } else {
                            // Regional Geological Province (Rock Biomes — NOT a global horizontal sandwich!)
                            let hostRock = info.rockBlock;
                            if (hostRock === BLOCK.STONE) {
                                const prov = info.rockProvince || getRockProvinceAt(wx, wz);
                                // Deep basement transition only near mantle (y < 5)
                                hostRock = (y < 5 && ((wx ^ wz) & 3) !== 0) ? prov.deep : prov.primary;
                            }
                            b = hostRock;

                            // Tilted Disc-Shaped Ore Veins gated by Host Rock Stratum!
                            const oreN = noise3D(wx * 0.16, y * 0.34, wz * 0.16);
                            let veinBlock = 0;
                            for (let di = 0; di < oreDiscs.length; di++) {
                                const disc = oreDiscs[di];
                                const dx = wx - disc.ox;
                                const dz = wz - disc.oz;
                                const distSq = dx * dx + dz * dz;
                                if (distSq > disc.rSq) continue;
                                const planeY = disc.oy + dx * disc.tiltX + dz * disc.tiltZ;
                                if (Math.abs(y - planeY) > disc.halfThick) continue;
                                // Host-rock gating (VS/TFC style)
                                const ore = disc.ore;
                                const isSed = (hostRock === BLOCK.LIMESTONE || hostRock === BLOCK.SHALE || hostRock === BLOCK.SANDSTONE || hostRock === BLOCK.REDROCK);
                                const isMeta = (hostRock === BLOCK.SLATE);
                                const isIgn = (hostRock === BLOCK.STONE || hostRock === BLOCK.BASALT);
                                if (ore === BLOCK.COAL_ORE && !isSed) continue;
                                if (ore === BLOCK.BITUMINOUS_ORE && !(isSed || isMeta)) continue;
                                if (ore === BLOCK.TIN_ORE && !(isMeta || hostRock === BLOCK.STONE)) continue;
                                if (ore === BLOCK.ZINC_ORE && !(isMeta || isSed || hostRock === BLOCK.STONE)) continue;
                                if (ore === BLOCK.BISMUTH_ORE && !(isSed || isMeta || hostRock === BLOCK.STONE)) continue;
                                if (ore === BLOCK.QUARTZ_ORE && disc.hasGold && oreN > 0.62) {
                                    veinBlock = BLOCK.GOLD_SILVER_ORE; // Child Gold/Silver inside Quartz!
                                } else {
                                    veinBlock = ore;
                                }
                                break;
                            }

                            if (y <= 5 && oreN > 0.80) {
                                b = BLOCK.MAGMA_ROCK; // Deep Mantle Magma Fissure!
                            } else if (veinBlock) {
                                b = veinBlock;
                            } else if ((hostRock === BLOCK.BASALT || y <= 7) && oreN < 0.14) {
                                b = BLOCK.OBSIDIAN;
                            } else if (y >= 16 && (hostRock === BLOCK.LIMESTONE || hostRock === BLOCK.SHALE) && oreN < 0.13) {
                                b = BLOCK.FLINT_ROCK;
                            }
                        }
                    }
                } else if (y <= WATER_Y) {
                    b = (isWinter && y === WATER_Y) ? BLOCK.ICE : BLOCK.WATER;
                }

                voxels[voxelIdx(lx, y, lz)] = b;
            }

            // Natural Cave-Wall Ore Seams (ores spawn directly along exposed cave walls everywhere, not only under surface pebbles!)
            if (canCarve && lx > 0 && lx < CHUNK_SIZE - 1 && lz > 0 && lz < CHUNK_SIZE - 1) {
                for (let y = 3; y < Math.min(topY - 4, 42); y++) {
                    const cur = voxels[voxelIdx(lx, y, lz)];
                    if (cur !== BLOCK.STONE && cur !== BLOCK.LIMESTONE && cur !== BLOCK.SHALE && cur !== BLOCK.SLATE && cur !== BLOCK.BASALT && cur !== BLOCK.SANDSTONE) continue;
                    const exposed = (
                        voxels[voxelIdx(lx + 1, y, lz)] === BLOCK.AIR ||
                        voxels[voxelIdx(lx - 1, y, lz)] === BLOCK.AIR ||
                        voxels[voxelIdx(lx, y, lz + 1)] === BLOCK.AIR ||
                        voxels[voxelIdx(lx, y, lz - 1)] === BLOCK.AIR ||
                        voxels[voxelIdx(lx, y + 1, lz)] === BLOCK.AIR ||
                        voxels[voxelIdx(lx, y - 1, lz)] === BLOCK.AIR
                    );
                    if (!exposed) continue;
                    const cOreN = noise3D(wx * 0.21 + 37.1, y * 0.26 - 19.4, wz * 0.21 + 71.3);
                    if (cOreN > 0.75) {
                        const pickH = hash3D(wx, y, wz);
                        if (y >= 20) {
                            if (cur === BLOCK.LIMESTONE || cur === BLOCK.SHALE || cur === BLOCK.SANDSTONE) {
                                voxels[voxelIdx(lx, y, lz)] = pickH < 0.28 ? BLOCK.COAL_ORE
                                    : (pickH < 0.52 ? BLOCK.MALACHITE_ORE
                                    : (pickH < 0.76 ? BLOCK.SALTPETER_ORE : BLOCK.HALITE_ORE));
                            } else {
                                voxels[voxelIdx(lx, y, lz)] = pickH < 0.45 ? BLOCK.COPPER_ORE
                                    : (pickH < 0.75 ? BLOCK.TIN_ORE : BLOCK.SALTPETER_ORE);
                            }
                        } else if (y >= 11) {
                            voxels[voxelIdx(lx, y, lz)] = pickH < 0.20 ? BLOCK.BITUMINOUS_ORE
                                : (pickH < 0.38 ? BLOCK.TIN_ORE
                                : (pickH < 0.54 ? BLOCK.ZINC_ORE
                                : (pickH < 0.68 ? BLOCK.GALENA_ORE
                                : (pickH < 0.84 ? BLOCK.SULFUR_ORE : BLOCK.BISMUTH_ORE))));
                        } else {
                            voxels[voxelIdx(lx, y, lz)] = pickH < 0.36 ? BLOCK.IRON_ORE
                                : (pickH < 0.54 ? BLOCK.SULFUR_ORE
                                : (pickH < 0.70 ? BLOCK.GOLD_ORE
                                : (pickH < 0.86 ? BLOCK.SILVER_ORE : BLOCK.GEM_ORE)));
                        }
                    }
                }
            }

            // 5 Cave Biome Surface Decorations (Dripstone, Bioluminescent Glow Shrooms, Crystal Geodes)
            if (canCarve) {
                for (let y = 3; y < Math.min(topY - 3, 28); y++) {
                    const cur = voxels[voxelIdx(lx, y, lz)];
                    if (cur !== BLOCK.AIR) continue;
                    const below = voxels[voxelIdx(lx, y - 1, lz)];
                    const above = voxels[voxelIdx(lx, y + 1, lz)];
                    const decH = hash3D(wx, y, wz);

                    if (below !== BLOCK.AIR && below !== BLOCK.WATER) {
                        if (info.caveBiome === 'fungal' && decH < 0.045) voxels[voxelIdx(lx, y, lz)] = BLOCK.GLOW_SHROOM;
                        else if (info.caveBiome === 'crystal' && decH < 0.032) voxels[voxelIdx(lx, y, lz)] = BLOCK.CRYSTAL_CLUSTER;
                        else if (info.caveBiome === 'dripstone' && decH < 0.055) voxels[voxelIdx(lx, y, lz)] = BLOCK.DRIPSTONE;
                    } else if (above !== BLOCK.AIR && above !== BLOCK.WATER) {
                        if (info.caveBiome === 'dripstone' && decH < 0.06) voxels[voxelIdx(lx, y, lz)] = BLOCK.DRIPSTONE;
                        else if (info.caveBiome === 'crystal' && decH < 0.025) voxels[voxelIdx(lx, y, lz)] = BLOCK.CRYSTAL_CLUSTER;
                    }
                }
            }
        }
    }

    if (world.voxelEditsByChunk) {
            // Stamp explorable block-built voxel structures for POIs (before player edits so players can mine/remodel!)
    if (poi && poi.type !== 'thermal_spring' && window.AE.stampVoxelPOI) {
        window.AE.stampVoxelPOI(cx, cz, voxels, poi, (wx, wz) => sampleColumnInfo(wx, wz, seasonIndex).height);
    }

    const cEdits = world.voxelEditsByChunk.get(`${cx},${cz}`);
        if (cEdits) {
            for (const [idx, blockId] of cEdits.entries()) {
                voxels[idx] = blockId;
            }
        }
    }

    return colInfos;
}

function sampleTerrainAt(wx, wz, seasonIndex = 0) {
    return sampleColumnInfo(wx, wz, seasonIndex);
}

function rgbToHex(r, g, b) {
    const ri = Math.max(0, Math.min(255, Math.round(r * 255)));
    const gi = Math.max(0, Math.min(255, Math.round(g * 255)));
    const bi = Math.max(0, Math.min(255, Math.round(b * 255)));
    return '#' + ((1 << 24) + (ri << 16) + (gi << 8) + bi).toString(16).slice(1);
}

// Biome-matched 8-POI World Architecture Spawner (Large Region Spacing + Uncommon/Rare Tiers)
const POI_REGION_CHUNKS = 10; // 10×10 chunks (160×160 blocks) per potential landmark region
const POI_EDGE_MARGIN = 2;    // Keeps >= 5 chunks (80+ blocks) minimum separation between any two structures
const POI_RARITY_CONFIG = {
    // Uncommon frontier & travel landmarks
    nomad_camp:     { tier: 'uncommon', chance: 0.58 },
    waystone:       { tier: 'uncommon', chance: 0.52 },
    watchtower:     { tier: 'uncommon', chance: 0.50 },
    mineshaft:      { tier: 'uncommon', chance: 0.45 },
    // Rare ancient monuments, keeps & geothermal sanctuaries
    ruin:           { tier: 'rare',     chance: 0.30 },
    thermal_spring: { tier: 'rare',     chance: 0.26 },
    desert_shrine:  { tier: 'rare',     chance: 0.24 },
    jungle_temple:  { tier: 'rare',     chance: 0.22 }
};

function getChunkPOI(cx, cz) {
    const rx = Math.floor(cx / POI_REGION_CHUNKS);
    const rz = Math.floor(cz / POI_REGION_CHUNKS);
    const span = POI_REGION_CHUNKS - POI_EDGE_MARGIN * 2;

    const targetCx = rx * POI_REGION_CHUNKS + POI_EDGE_MARGIN + Math.floor(hash2D(rx, rz, 929) * span);
    const targetCz = rz * POI_REGION_CHUNKS + POI_EDGE_MARGIN + Math.floor(hash2D(rx, rz, 947) * span);
    if (cx !== targetCx || cz !== targetCz) return null;

    const wx = cx * 16 + 8;
    const wz = cz * 16 + 8;
    const sample = sampleColumnInfo(wx, wz, 0);
    if (sample.biome.liquid || !sample.biome.walkable) return null;

    const h = hash2D(rx, rz, 911);
    const b = sample.biome;
    let type, name;

    if (h < 0.26) {
        const names = ['Elderglen', 'Frostspire', 'Mossvale', 'Windcrest', 'Ashhollow', 'Stonereach', 'Thornwatch', 'Mistford'];
        type = 'waystone';
        name = `${names[Math.floor(hash2D(rx, rz, 967) * names.length)]} Waystone`;
    } else if (b === BIOMES.SAND_DESERT || b === BIOMES.SALT_FLATS || b === BIOMES.CANYON_MESA) {
        type = 'desert_shrine';
        name = 'Sun-Bleached Sandstone Shrine';
    } else if (b === BIOMES.TROPICAL_JUNGLE || b === BIOMES.ANCIENT_GROVE) {
        type = 'jungle_temple';
        name = 'Overgrown Step-Temple';
    } else if (b === BIOMES.ALPINE || b === BIOMES.BASALT_SCREE || b === BIOMES.VOLCANIC_CALDERA) {
        if (h < 0.68) {
            type = 'mineshaft';
            name = 'Abandoned Hillside Mineshaft';
        } else {
            type = 'thermal_spring';
            name = 'Geothermal Bath Ruin';
        }
    } else if (b === BIOMES.SAVANNA || b === BIOMES.SUNLIT_PLAINS || b === BIOMES.MEADOW) {
        if (h < 0.65) {
            type = 'nomad_camp';
            name = 'Steppe Nomad Camp';
        } else {
            type = 'watchtower';
            name = 'Timber Ranger Watchtower';
        }
    } else if (h < 0.62) {
        type = 'ruin';
        name = 'Abandoned Stone Keep';
    } else if (h < 0.84) {
        type = 'watchtower';
        name = 'Timber Ranger Watchtower';
    } else {
        type = 'thermal_spring';
        name = 'Geothermal Bath Ruin';
    }

    // Apply structure-specific rarity roll so most regions remain untouched wilderness
    const rarityCfg = POI_RARITY_CONFIG[type] || { tier: 'rare', chance: 0.25 };
    const rarityRoll = hash2D(rx, rz, 983);
    if (rarityRoll > rarityCfg.chance) return null;

    const id = `poi_${rx}_${rz}`;
    return { id, type, rarity: rarityCfg.tier, name, wx, wz, height: sample.height };
}

function findSafeSpawnLocation(seasonIndex = 0, randomize = true) {
    const ox = randomize ? Math.floor((Math.random() - 0.5) * 640) : 0;
    const oz = randomize ? Math.floor((Math.random() - 0.5) * 640) : 0;
    const baseAngle = randomize ? Math.random() * Math.PI * 2 : 0;
    for (let radius = 0; radius < 260; radius += 3) {
        for (let a = 0; a < 12; a++) {
            const ang = baseAngle + (a / 12) * Math.PI * 2;
            const wx = ox + Math.round(Math.cos(ang) * radius);
            const wz = oz + Math.round(Math.sin(ang) * radius);
            const sample = sampleColumnInfo(wx, wz, seasonIndex);
            if (!sample.biome.liquid && sample.surfaceY >= WATER_Y + 2 && sample.surfaceY <= WATER_Y + 14) {
                const n1 = sampleColumnInfo(wx + 2, wz, seasonIndex).surfaceY;
                const n2 = sampleColumnInfo(wx - 2, wz, seasonIndex).surfaceY;
                const n3 = sampleColumnInfo(wx, wz + 2, seasonIndex).surfaceY;
                const n4 = sampleColumnInfo(wx, wz - 2, seasonIndex).surfaceY;
                if (Math.max(Math.abs(n1 - sample.surfaceY), Math.abs(n2 - sample.surfaceY), Math.abs(n3 - sample.surfaceY), Math.abs(n4 - sample.surfaceY)) <= 2) {
                    return new THREE.Vector3(wx + 0.5, sample.height, wz + 0.5);
                }
            }
        }
    }
    return new THREE.Vector3(ox + 0.5, WATER_Y + 4, oz + 0.5);
}

    
const CAVE_BIOME_LABELS = {
    dripstone: 'Limestone Dripstone Cavern',
    fungal:    'Bioluminescent Fungal Grotto',
    crystal:   'Subterranean Crystal Geode',
    karst:     'Flooded Karst River',
    magma:     'Deep Basalt Magma Tunnels'
};


function getCaveBiome(wx, wy, wz) {
    if (wy <= 7) return 'magma';
    const cb = moistNoise.fbm(wx * 0.008 - 41.2, wz * 0.008 + 88.6, 2);
    if (cb < 0.34) return 'dripstone';
    if (cb < 0.54) return 'fungal';
    if (cb < 0.74) return 'crystal';
    return 'karst';
}

function getCaveBiomeAt(wx, wy, wz) {
    const id = getCaveBiome(wx, wy, wz);
    return { id, name: CAVE_BIOME_LABELS[id] || 'Deep Cavern' };
}

    Object.assign(window.AE, { getCaveBiomeAt,  sampleTerrainAt, sampleColumnInfo, fillChunkVoxels, prospectChunkOres, prospectChunkOresData, getRockProvinceAt, buildChunkOreDiscs, getSurfaceOreMarkerAt, rgbToHex, getChunkPOI, findSafeSpawnLocation });
})();
