// Module: src/world/mesher.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.11 — Greedy 3D Voxel Chunk Mesher with 3-Channel Smooth CA GI
// Merges coplanar faces sharing block/AO/light/color into large tiled quads
// while preserving 4-Corner Smooth AO, 4-Corner Smooth (R,G,B,S) GI & Props.
// ============================================================================

const { CHUNK_SIZE, SEASONS } = window.AE;
const {
    CHUNK_HEIGHT, BLOCK, BLOCK_DEFS, voxelIdx,
    isOpaqueBlock, isLiquidBlock,
    getBlockLightEmissionRGB,
    packLight16, unpackLightR, unpackLightG, unpackLightB, unpackLightS,
    lightBorderIdx
} = window.AE;

const _col = new THREE.Color();

// Live performance stats exposed on window.AE._meshStats
const _meshStats = {
    chunksMeshed: 0,
    workerChunks: 0,
    syncChunks: 0,
    rawQuads: 0,
    greedyQuads: 0
};
window.AE._meshStats = _meshStats;

// True integer-hash 2D value noise (ZERO sine-wave striping!)
function _hash2i(ix, iz) {
    let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function _smoothNoise2(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = _hash2i(ix, iz), b = _hash2i(ix + 1, iz);
    const c = _hash2i(ix, iz + 1), d = _hash2i(ix + 1, iz + 1);
    return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz;
}
function _organicFbm(x, z) {
    return _smoothNoise2(x * 0.08, z * 0.08) * 0.55
         + _smoothNoise2(x * 0.21 + 31.7, z * 0.21 - 19.3) * 0.30
         + _smoothNoise2(x * 0.48 - 11.2, z * 0.48 + 47.9) * 0.15;
}

const FACES = [
    { // 0: +Y (Top) — u = +X, v = -Z (from z+1 to z)
        dir: [0, 1, 0], shade: 1.00, isTop: true,
        corners: [
            { pos: [0, 1, 1], uv: [0, 0], s1: [-1, 1, 0], s2: [0, 1, 1],  c: [-1, 1, 1] },
            { pos: [1, 1, 1], uv: [1, 0], s1: [1, 1, 0],  s2: [0, 1, 1],  c: [1, 1, 1] },
            { pos: [1, 1, 0], uv: [1, 1], s1: [1, 1, 0],  s2: [0, 1, -1], c: [1, 1, -1] },
            { pos: [0, 1, 0], uv: [0, 1], s1: [-1, 1, 0], s2: [0, 1, -1], c: [-1, 1, -1] }
        ]
    },
    { // 1: -Y (Bottom / Cave Ceilings) — u = +X, v = +Z
        dir: [0, -1, 0], shade: 0.68, isTop: false,
        corners: [
            { pos: [0, 0, 0], uv: [0, 0], s1: [-1, -1, 0], s2: [0, -1, -1], c: [-1, -1, -1] },
            { pos: [1, 0, 0], uv: [1, 0], s1: [1, -1, 0],  s2: [0, -1, -1], c: [1, -1, -1] },
            { pos: [1, 0, 1], uv: [1, 1], s1: [1, -1, 0],  s2: [0, -1, 1],  c: [1, -1, 1] },
            { pos: [0, 0, 1], uv: [0, 1], s1: [-1, -1, 0], s2: [0, -1, 1],  c: [-1, -1, 1] }
        ]
    },
    { // 2: +X (East) — u = -Z, v = +Y
        dir: [1, 0, 0], shade: 0.82, isTop: false,
        corners: [
            { pos: [1, 0, 1], uv: [0, 0], s1: [1, -1, 0], s2: [1, 0, 1],  c: [1, -1, 1] },
            { pos: [1, 0, 0], uv: [1, 0], s1: [1, -1, 0], s2: [1, 0, -1], c: [1, -1, -1] },
            { pos: [1, 1, 0], uv: [1, 1], s1: [1, 1, 0],  s2: [1, 0, -1], c: [1, 1, -1] },
            { pos: [1, 1, 1], uv: [0, 1], s1: [1, 1, 0],  s2: [1, 0, 1],  c: [1, 1, 1] }
        ]
    },
    { // 3: -X (West) — u = +Z, v = +Y
        dir: [-1, 0, 0], shade: 0.86, isTop: false,
        corners: [
            { pos: [0, 0, 0], uv: [0, 0], s1: [-1, -1, 0], s2: [-1, 0, -1], c: [-1, -1, -1] },
            { pos: [0, 0, 1], uv: [1, 0], s1: [-1, -1, 0], s2: [-1, 0, 1],  c: [-1, -1, 1] },
            { pos: [0, 1, 1], uv: [1, 1], s1: [-1, 1, 0],  s2: [-1, 0, 1],  c: [-1, 1, 1] },
            { pos: [0, 1, 0], uv: [0, 1], s1: [-1, 1, 0],  s2: [-1, 0, -1], c: [-1, 1, -1] }
        ]
    },
    { // 4: +Z (South) — u = +X, v = +Y
        dir: [0, 0, 1], shade: 0.82, isTop: false,
        corners: [
            { pos: [0, 0, 1], uv: [0, 0], s1: [-1, 0, 1], s2: [0, -1, 1], c: [-1, -1, 1] },
            { pos: [1, 0, 1], uv: [1, 0], s1: [1, 0, 1],  s2: [0, -1, 1], c: [1, -1, 1] },
            { pos: [1, 1, 1], uv: [1, 1], s1: [1, 0, 1],  s2: [0, 1, 1],  c: [1, 1, 1] },
            { pos: [0, 1, 1], uv: [0, 1], s1: [-1, 0, 1], s2: [0, 1, 1],  c: [-1, 1, 1] }
        ]
    },
    { // 5: -Z (North) — u = -X, v = +Y
        dir: [0, 0, -1], shade: 0.79, isTop: false,
        corners: [
            { pos: [1, 0, 0], uv: [0, 0], s1: [1, 0, -1],  s2: [0, -1, -1], c: [1, -1, -1] },
            { pos: [0, 0, 0], uv: [1, 0], s1: [-1, 0, -1], s2: [0, -1, -1], c: [-1, -1, -1] },
            { pos: [0, 1, 0], uv: [1, 1], s1: [-1, 0, -1], s2: [0, 1, -1],  c: [-1, 1, -1] },
            { pos: [1, 1, 0], uv: [0, 1], s1: [1, 0, -1],  s2: [0, 1, -1],  c: [1, 1, -1] }
        ]
    }
];

const ORE_ATLAS_COLS = 4;
const ORE_ATLAS_ROWS = 5;
const ORE_TILE_INDEX = {
    [BLOCK.COPPER_ORE]:      [0, 0],
    [BLOCK.SURFACE_COPPER]:  [0, 0],
    [BLOCK.IRON_ORE]:        [1, 0],
    [BLOCK.TIN_ORE]:         [2, 0],
    [BLOCK.ZINC_ORE]:        [3, 0],
    [BLOCK.BISMUTH_ORE]:     [0, 1],
    [BLOCK.GOLD_SILVER_ORE]: [1, 1],
    [BLOCK.COAL_ORE]:        [2, 1],
    [BLOCK.BITUMINOUS_ORE]:  [3, 1],
    [BLOCK.QUARTZ_ORE]:      [0, 2],
    [BLOCK.OBSIDIAN]:        [1, 2],
    [BLOCK.FLINT_ROCK]:      [2, 2],
    [BLOCK.MALACHITE_ORE]:   [3, 2],
    [BLOCK.GALENA_ORE]:      [0, 3],
    [BLOCK.HALITE_ORE]:      [1, 3],
    [BLOCK.SULFUR_ORE]:      [2, 3],
    [BLOCK.SALTPETER_ORE]:   [3, 3],
    [BLOCK.GOLD_ORE]:        [0, 4],
    [BLOCK.SILVER_ORE]:      [1, 4],
    [BLOCK.GEM_ORE]:         [2, 4]
};

const AO_CURVE = [0.64, 0.78, 0.89, 1.0];

// Bucket IDs for greedy merging
const BUCKET_SOLID     = 1;
const BUCKET_TURF_SIDE = 2;
const BUCKET_SNOW_SIDE = 3;
const BUCKET_SNOW_TOP  = 4;
const BUCKET_WATER     = 5;
const BUCKET_LOG_SIDE  = 6;
const BUCKET_LOG_TOP   = 7;
const BUCKET_PLANKS    = 8;

const LOG_BLOCK_SET = new Set([
    BLOCK.OAK_LOG, BLOCK.PINE_LOG, BLOCK.BIRCH_LOG, BLOCK.ANCIENT_LOG,
    BLOCK.REDWOOD_LOG, BLOCK.JUNGLE_LOG, BLOCK.SWAMP_LOG, BLOCK.ACACIA_LOG
]);
const PLANK_BLOCK_SET = new Set([
    BLOCK.PLANKS, BLOCK.OAK_PLANKS, BLOCK.PINE_PLANKS, BLOCK.BIRCH_PLANKS, BLOCK.ANCIENT_PLANKS,
    BLOCK.REDWOOD_PLANKS, BLOCK.JUNGLE_PLANKS, BLOCK.SWAMP_PLANKS, BLOCK.ACACIA_PLANKS
]);

function makeBufferGeoFromArrays(pos, norm, uv, col, em, sky, idx) {
    if (!pos || pos.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',     new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal',       new THREE.Float32BufferAttribute(norm, 3));
    g.setAttribute('uv',           new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color',        new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aEmissionRGB', new THREE.Float32BufferAttribute(em, 3));
    g.setAttribute('aSkylight',    new THREE.Float32BufferAttribute(sky, 1));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
}

function makeBufferGeoFromTyped(obj) {
    if (!obj || !obj.pos || obj.pos.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(obj.pos, 3));
    g.setAttribute('normal',   new THREE.BufferAttribute(obj.norm, 3));
    g.setAttribute('uv',       new THREE.BufferAttribute(obj.uv, 2));
    g.setAttribute('color',    new THREE.BufferAttribute(obj.col, 3));
    if (obj.em)  g.setAttribute('aEmissionRGB', new THREE.BufferAttribute(obj.em, 3));
    if (obj.sky) g.setAttribute('aSkylight',    new THREE.BufferAttribute(obj.sky, 1));
    g.setIndex(new THREE.BufferAttribute(obj.idx, 1));
    g.computeBoundingSphere();
    return g;
}

function buildChunkGeometry(chunk, world) {
    const { cx, cz, voxels, colInfos, lightBorder, lightGrid, skyLight, blockLight } = chunk;
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;
    const season = SEASONS[world.seasonIndex] || SEASONS[0];

    const chPX = world.chunks.get(`${cx + 1},${cz}`);
    const chNX = world.chunks.get(`${cx - 1},${cz}`);
    const chPZ = world.chunks.get(`${cx},${cz + 1}`);
    const chNZ = world.chunks.get(`${cx},${cz - 1}`);

    const getLocalOrNeighbor = (lx, y, lz) => {
        if (y < 0) return BLOCK.BEDROCK;
        if (y >= CHUNK_HEIGHT) return BLOCK.AIR;
        if (lx >= 0 && lx < CHUNK_SIZE && lz >= 0 && lz < CHUNK_SIZE) return voxels[voxelIdx(lx, y, lz)];
        if (lx >= CHUNK_SIZE && lz >= 0 && lz < CHUNK_SIZE) return chPX ? chPX.voxels[voxelIdx(lx - CHUNK_SIZE, y, lz)] : BLOCK.STONE;
        if (lx < 0 && lz >= 0 && lz < CHUNK_SIZE) return chNX ? chNX.voxels[voxelIdx(lx + CHUNK_SIZE, y, lz)] : BLOCK.STONE;
        if (lz >= CHUNK_SIZE && lx >= 0 && lx < CHUNK_SIZE) return chPZ ? chPZ.voxels[voxelIdx(lx, y, lz - CHUNK_SIZE)] : BLOCK.STONE;
        if (lz < 0 && lx >= 0 && lx < CHUNK_SIZE) return chNZ ? chNZ.voxels[voxelIdx(lx, y, lz + CHUNK_SIZE)] : BLOCK.STONE;
        const ncx = cx + (lx < 0 ? -1 : (lx >= CHUNK_SIZE ? 1 : 0));
        const ncz = cz + (lz < 0 ? -1 : (lz >= CHUNK_SIZE ? 1 : 0));
        const nch = world.chunks.get(`${ncx},${ncz}`);
        if (!nch) return BLOCK.STONE;
        return nch.voxels[voxelIdx(((lx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE, y, ((lz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE)];
    };

    const isLoadedSolid = (nx, ny, nz) => {
        if (ny < 0 || ny >= CHUNK_HEIGHT) return false;
        if (nx >= 0 && nx < CHUNK_SIZE && nz >= 0 && nz < CHUNK_SIZE) return isOpaqueBlock(voxels[voxelIdx(nx, ny, nz)]);
        if (nx >= CHUNK_SIZE && nz >= 0 && nz < CHUNK_SIZE) return chPX ? isOpaqueBlock(chPX.voxels[voxelIdx(nx - CHUNK_SIZE, ny, nz)]) : false;
        if (nx < 0 && nz >= 0 && nz < CHUNK_SIZE) return chNX ? isOpaqueBlock(chNX.voxels[voxelIdx(nx + CHUNK_SIZE, ny, nz)]) : false;
        if (nz >= CHUNK_SIZE && nx >= 0 && nx < CHUNK_SIZE) return chPZ ? isOpaqueBlock(chPZ.voxels[voxelIdx(nx, ny, nz - CHUNK_SIZE)]) : false;
        if (nz < 0 && nx >= 0 && nx < CHUNK_SIZE) return chNZ ? isOpaqueBlock(chNZ.voxels[voxelIdx(nx, ny, nz + CHUNK_SIZE)]) : false;
        return false;
    };

    // Fast packed 16-bit light lookup supporting [-1..CHUNK_SIZE] seamlessly via lightBorder
    const getPackedLightAt = (lx, y, lz) => {
        if (y >= CHUNK_HEIGHT) return 0xF000; // S=15, RGB=0
        if (y < 0) return 0;
        if (lightBorder && lx >= -1 && lx <= CHUNK_SIZE && lz >= -1 && lz <= CHUNK_SIZE) {
            return lightBorder[lightBorderIdx(lx, y, lz)];
        }
        if (lx >= 0 && lx < CHUNK_SIZE && lz >= 0 && lz < CHUNK_SIZE) {
            const idx = voxelIdx(lx, y, lz);
            if (lightGrid) return lightGrid[idx];
            const s = skyLight ? skyLight[idx] : 15;
            const b = blockLight ? blockLight[idx] : 0;
            return packLight16(b, Math.round(b * 0.72), Math.round(b * 0.35), s);
        }
        const ncx = cx + (lx < 0 ? -1 : (lx >= CHUNK_SIZE ? 1 : 0));
        const ncz = cz + (lz < 0 ? -1 : (lz >= CHUNK_SIZE ? 1 : 0));
        const nch = world.chunks.get(`${ncx},${ncz}`);
        if (!nch) return 0xF000;
        const idx = voxelIdx(((lx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE, y, ((lz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE);
        if (nch.lightGrid) return nch.lightGrid[idx];
        const s = nch.skyLight ? nch.skyLight[idx] : 15;
        const b = nch.blockLight ? nch.blockLight[idx] : 0;
        return packLight16(b, Math.round(b * 0.72), Math.round(b * 0.35), s);
    };

    // Sample 4-corner smooth (R,G,B,S) & AO for a face at (lx, y, lz)
    // Averages the 4 air/transparent voxels touching each vertex corner, matching AO sampling.
    const _cAO = [3, 3, 3, 3];
    const _cR  = [0, 0, 0, 0];
    const _cG  = [0, 0, 0, 0];
    const _cB  = [0, 0, 0, 0];
    const _cS  = [0, 0, 0, 0];
    const _cQ  = [0, 0, 0, 0]; // quantized per-corner light key (24-bit integer)

    const sampleFaceCorners = (lx, y, lz, f, selfRGB) => {
        const face = FACES[f];
        const nx = lx + face.dir[0], ny = y + face.dir[1], nz = lz + face.dir[2];
        const p0 = getPackedLightAt(nx, ny, nz);
        const r0 = unpackLightR(p0), g0 = unpackLightG(p0), b0 = unpackLightB(p0), s0 = unpackLightS(p0);
        const sr = selfRGB ? selfRGB[0] : 0;
        const sg = selfRGB ? selfRGB[1] : 0;
        const sb = selfRGB ? selfRGB[2] : 0;

        for (let c = 0; c < 4; c++) {
            const cn = face.corners[c];
            const s1x = lx + cn.s1[0], s1y = y + cn.s1[1], s1z = lz + cn.s1[2];
            const s2x = lx + cn.s2[0], s2y = y + cn.s2[1], s2z = lz + cn.s2[2];
            const crx = lx + cn.c[0],  cry = y + cn.c[1],  crz = lz + cn.c[2];

            const o1 = isOpaqueBlock(getLocalOrNeighbor(s1x, s1y, s1z)) ? 1 : 0;
            const o2 = isOpaqueBlock(getLocalOrNeighbor(s2x, s2y, s2z)) ? 1 : 0;
            const oc = isOpaqueBlock(getLocalOrNeighbor(crx, cry, crz)) ? 1 : 0;
            _cAO[c] = (o1 && o2) ? 0 : (3 - (o1 + o2 + oc));

            let sumR = r0, sumG = g0, sumB = b0, sumS = s0, cnt = 1;
            if (!o1) {
                const p1 = getPackedLightAt(s1x, s1y, s1z);
                sumR += unpackLightR(p1); sumG += unpackLightG(p1); sumB += unpackLightB(p1); sumS += unpackLightS(p1);
                cnt++;
            }
            if (!o2) {
                const p2 = getPackedLightAt(s2x, s2y, s2z);
                sumR += unpackLightR(p2); sumG += unpackLightG(p2); sumB += unpackLightB(p2); sumS += unpackLightS(p2);
                cnt++;
            }
            if (!oc && !(o1 && o2)) {
                const pc = getPackedLightAt(crx, cry, crz);
                sumR += unpackLightR(pc); sumG += unpackLightG(pc); sumB += unpackLightB(pc); sumS += unpackLightS(pc);
                cnt++;
            }

            let avgR = sumR / cnt;
            let avgG = sumG / cnt;
            let avgB = sumB / cnt;
            const avgS = sumS / cnt;
            if (sr > avgR) avgR = sr;
            if (sg > avgG) avgG = sg;
            if (sb > avgB) avgB = sb;

            _cR[c] = avgR / 15.0;
            _cG[c] = avgG / 15.0;
            _cB[c] = avgB / 15.0;
            _cS[c] = avgS / 15.0;

            // Quantize to 0.25-step integer (0..60, 6 bits each -> 24-bit exact key)
            const qr = Math.round(avgR * 4) & 63;
            const qg = Math.round(avgG * 4) & 63;
            const qb = Math.round(avgB * 4) & 63;
            const qs = Math.round(avgS * 4) & 63;
            _cQ[c] = (qs << 18) | (qr << 12) | (qg << 6) | qb;
        }
    };

    const mkBucket = () => ({ pos: [], norm: [], uv: [], col: [], em: [], sky: [], idx: [] });
    const buckets = {
        [BUCKET_SOLID]:     mkBucket(),
        [BUCKET_TURF_SIDE]: mkBucket(),
        [BUCKET_SNOW_SIDE]: mkBucket(),
        [BUCKET_SNOW_TOP]:  mkBucket(),
        [BUCKET_WATER]:     mkBucket(),
        [BUCKET_LOG_SIDE]:  mkBucket(),
        [BUCKET_LOG_TOP]:   mkBucket(),
        [BUCKET_PLANKS]:    mkBucket()
    };
    const oPos = [], oNorm = [], oUv = [], oCol = [], oEm = [], oSky = [], oIdx = [];
    const stationBlocks = [];
    let rawQuads = 0;
    let greedyQuads = 0;

    // Collect station blocks & track Y bounds to skip empty air/bedrock slices fast
    let minY = CHUNK_HEIGHT - 1, maxY = 0;
    for (let y = 0; y < CHUNK_HEIGHT; y++) {
        let rowHasAny = false;
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
            for (let lx = 0; lx < CHUNK_SIZE; lx++) {
                const id = voxels[voxelIdx(lx, y, lz)];
                if (id === BLOCK.AIR) continue;
                rowHasAny = true;
                if (id === BLOCK.CRAFTING_TABLE || id === BLOCK.FURNACE) {
                    stationBlocks.push({ id, type: id === BLOCK.CRAFTING_TABLE ? 'table' : 'furnace', wx: startX + lx, wy: y, wz: startZ + lz });
                }
            }
        }
        if (rowHasAny) {
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
        }
    }

    // Helper: compute albedo + 4-corner AO + 4-corner smooth (R,G,B,S) for a single exposed solid face
    const computeSolidFaceCell = (lx, y, lz, f, id) => {
        const face = FACES[f];
        const def = BLOCK_DEFS[id];
        const wx = startX + lx;
        const wz = startZ + lz;

        const colInfo = colInfos ? colInfos[lx * CHUNK_SIZE + lz] : null;
        const organicPatch = (_organicFbm(wx, wz) - 0.5);
        const microVar = organicPatch * 0.055;
        const hueVar = organicPatch * 0.024;
        const selfRGB = def.light > 0 ? getBlockLightEmissionRGB(id) : null;

        const hex = (!face.isTop && def.sideColor) ? def.sideColor : def.color;
        _col.setHex(hex);
        if (face.isTop && (id === BLOCK.GRASS || id === BLOCK.MOSS || id === BLOCK.BIRCH_GRASS || id === BLOCK.SAVANNA_GRASS || id === BLOCK.JUNGLE_TURF)) {
            if (colInfo) {
                const coldDryShift = (colInfo.T - 0.5) * 0.05;
                const moistDarken  = (colInfo.M - 0.5) * -0.045;
                _col.offsetHSL(coldDryShift * 0.4, -0.04, moistDarken);
            }
            _col.lerp(season.grassTint, 0.35);
        }
        _col.offsetHSL(hueVar, organicPatch * 0.04, microVar);

        sampleFaceCorners(lx, y, lz, f, selfRGB);

        const isTurfBlock = (id === BLOCK.GRASS || id === BLOCK.MOSS || id === BLOCK.BIRCH_GRASS || id === BLOCK.SAVANNA_GRASS || id === BLOCK.JUNGLE_TURF || id === BLOCK.HEATHER);
        const isTurfSide = (!face.isTop && face.dir[1] === 0 && isTurfBlock);
        const isSnowSide = (!face.isTop && face.dir[1] === 0 && id === BLOCK.SNOW);
        const isSnowTop  = (face.isTop && id === BLOCK.SNOW);

        // Vertex color holds pure albedo * directional faceShade (AO multiplied per-corner; GI applied in shader)
        let br, bg, bb, topR = 0, topG = 0, topB = 0;
        if (isTurfSide) {
            br = face.shade; bg = face.shade; bb = face.shade;
            _col.setHex(def.color);
            _col.lerp(season.grassTint, 0.35);
            topR = _col.r * br; topG = _col.g * bg; topB = _col.b * bb;
        } else if (isSnowSide || isSnowTop) {
            br = face.shade; bg = face.shade; bb = face.shade;
        } else {
            br = _col.r * face.shade;
            bg = _col.g * face.shade;
            bb = _col.b * face.shade;
        }

        const isLog = LOG_BLOCK_SET.has(id);
        const isPlank = PLANK_BLOCK_SET.has(id);
        const bucket = isLog ? ((f === 0 || f === 1) ? BUCKET_LOG_TOP : BUCKET_LOG_SIDE) : (isPlank ? BUCKET_PLANKS : (isTurfSide ? BUCKET_TURF_SIDE : (isSnowSide ? BUCKET_SNOW_SIDE : (isSnowTop ? BUCKET_SNOW_TOP : BUCKET_SOLID))));

        const qr = Math.min(31, Math.max(0, Math.round(br * 14)));
        const qg = Math.min(31, Math.max(0, Math.round(bg * 14)));
        const qb = Math.min(31, Math.max(0, Math.round(bb * 14)));
        const ao0 = _cAO[0], ao1 = _cAO[1], ao2 = _cAO[2], ao3 = _cAO[3];
        const aoPack = (ao0 << 6) | (ao1 << 4) | (ao2 << 2) | ao3;
        const q0 = _cQ[0], q1 = _cQ[1], q2 = _cQ[2], q3 = _cQ[3];

        // Greedy merge requires both AO AND sampled vertex light (R,G,B,S) to match across merge edges
        const horizUniform = (ao0 === ao1 && ao2 === ao3 && q0 === q1 && q2 === q3);
        const allUniform   = (horizUniform && ao0 === ao2 && q0 === q2);
        const key = allUniform
            ? `${bucket}|${id}|${aoPack}|${qr}|${qg}|${qb}|U${q0}`
            : (horizUniform
                ? `${bucket}|${id}|${aoPack}|${qr}|${qg}|${qb}|H${q0}_${q2}`
                : '');

        return {
            bucket, id, ao0, ao1, ao2, ao3,
            emR0: _cR[0], emG0: _cG[0], emB0: _cB[0], sky0: _cS[0],
            emR1: _cR[1], emG1: _cG[1], emB1: _cB[1], sky1: _cS[1],
            emR2: _cR[2], emG2: _cG[2], emB2: _cB[2], sky2: _cS[2],
            emR3: _cR[3], emG3: _cG[3], emB3: _cB[3], sky3: _cS[3],
            uniformAO: allUniform, horizAO: horizUniform,
            br, bg, bb, topR, topG, topB, key
        };
    };

    // Emit a single non-merged Ore quad (uses 4x5 sub-tile UV atlas)
    const emitOreQuad = (lx, y, lz, f, id) => {
        const face = FACES[f];
        const oreTile = ORE_TILE_INDEX[id];
        const wx = startX + lx, wz = startZ + lz;
        sampleFaceCorners(lx, y, lz, f, null);

        const base = oPos.length / 3;
        const uMin = oreTile[0] / ORE_ATLAS_COLS + 0.004;
        const uSpan = 1 / ORE_ATLAS_COLS - 0.008;
        const vMax = 1 - oreTile[1] / ORE_ATLAS_ROWS - 0.004;
        const vSpan = 1 / ORE_ATLAS_ROWS - 0.008;
        for (let c = 0; c < 4; c++) {
            const cn = face.corners[c];
            const shade = face.shade * AO_CURVE[_cAO[c]];
            oPos.push(wx + cn.pos[0], y + cn.pos[1], wz + cn.pos[2]);
            oNorm.push(face.dir[0], face.dir[1], face.dir[2]);
            oUv.push(uMin + cn.uv[0] * uSpan, vMax - (1 - cn.uv[1]) * vSpan);
            oCol.push(shade, shade, shade);
            oEm.push(_cR[c], _cG[c], _cB[c]);
            oSky.push(_cS[c]);
        }
        const diagA = _cAO[0] + _cAO[2] + (_cS[0] + _cS[2]) * 0.5;
        const diagB = _cAO[1] + _cAO[3] + (_cS[1] + _cS[3]) * 0.5;
        if (diagA > diagB) oIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        else oIdx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
        rawQuads++;
        greedyQuads++;
    };

    // Emit a merged quad of size (w × h) on face f
    // 0 grass, 1 soil, 2 sand, 3 rock, 4 pebbles
    const surfaceMaterial = (id, isTop) => {
        if (id === BLOCK.GRASS || id === BLOCK.MOSS || id === BLOCK.BIRCH_GRASS || id === BLOCK.SAVANNA_GRASS || id === BLOCK.JUNGLE_TURF || id === BLOCK.HEATHER) return isTop ? 0 : 1;
        if (id === BLOCK.DIRT || id === BLOCK.PEAT || id === BLOCK.MUD || id === BLOCK.ASH) return 1;
        if (id === BLOCK.SAND || id === BLOCK.SALT_CRUST || id === BLOCK.SANDSTONE) return 2;
        if (id === BLOCK.GRAVEL || id === BLOCK.COBBLE || id === BLOCK.RUBBLE) return 4;
        return 3;
    };

    const emitGreedyQuad = (f, d, u0, v0, w, h, cell) => {
        const b = buckets[cell.bucket];
        const face = FACES[f];
        const base = b.pos.length / 3;
        const a0 = AO_CURVE[cell.ao0], a1 = AO_CURVE[cell.ao1], a2 = AO_CURVE[cell.ao2], a3 = AO_CURVE[cell.ao3];
        const isTurfSide = (cell.bucket === BUCKET_TURF_SIDE);
        const isWaterTop = (cell.bucket === BUCKET_WATER && f === 0);

        let p0, p1, p2, p3;
        if (f === 0) {
            const yTop = isWaterTop ? (d + 0.86) : (d + 1);
            const x0 = startX + u0, x1 = x0 + w;
            const z0 = startZ + v0, z1 = z0 + h;
            p0 = [x0, yTop, z1]; p1 = [x1, yTop, z1]; p2 = [x1, yTop, z0]; p3 = [x0, yTop, z0];
        } else if (f === 1) {
            const x0 = startX + u0, x1 = x0 + w;
            const z0 = startZ + v0, z1 = z0 + h;
            p0 = [x0, d, z0]; p1 = [x1, d, z0]; p2 = [x1, d, z1]; p3 = [x0, d, z1];
        } else if (f === 2) {
            const xF = startX + d + 1;
            const z0 = startZ + u0, z1 = z0 + w;
            const y0 = v0, y1 = v0 + h;
            p0 = [xF, y0, z1]; p1 = [xF, y0, z0]; p2 = [xF, y1, z0]; p3 = [xF, y1, z1];
        } else if (f === 3) {
            const xF = startX + d;
            const z0 = startZ + u0, z1 = z0 + w;
            const y0 = v0, y1 = v0 + h;
            p0 = [xF, y0, z0]; p1 = [xF, y0, z1]; p2 = [xF, y1, z1]; p3 = [xF, y1, z0];
        } else if (f === 4) {
            const zF = startZ + d + 1;
            const x0 = startX + u0, x1 = x0 + w;
            const y0 = v0, y1 = v0 + h;
            p0 = [x0, y0, zF]; p1 = [x1, y0, zF]; p2 = [x1, y1, zF]; p3 = [x0, y1, zF];
        } else {
            const zF = startZ + d;
            const x0 = startX + u0, x1 = x0 + w;
            const y0 = v0, y1 = v0 + h;
            p0 = [x1, y0, zF]; p1 = [x0, y0, zF]; p2 = [x0, y1, zF]; p3 = [x1, y1, zF];
        }

        b.pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]);
        const nx = face.dir[0], ny = face.dir[1], nz = face.dir[2];
        b.norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
        // material tag for the ground shader: u shifted by 32 per material (textures repeat)
        const mu = cell.bucket === BUCKET_SOLID ? 32 * surfaceMaterial(cell.id, f === 0) : 0;
        b.uv.push(mu, 0, mu + w, 0, mu + w, h, mu, h);

        const aos = [a0, a1, a2, a3];
        for (let c = 0; c < 4; c++) {
            const ao = aos[c];
            if (isTurfSide && c >= 2) {
                b.col.push(Math.min(1.2, cell.topR * ao), Math.min(1.2, cell.topG * ao), Math.min(1.2, cell.topB * ao));
            } else {
                b.col.push(Math.min(1.2, cell.br * ao), Math.min(1.2, cell.bg * ao), Math.min(1.2, cell.bb * ao));
            }
        }
        b.em.push(
            cell.emR0, cell.emG0, cell.emB0,
            cell.emR1, cell.emG1, cell.emB1,
            cell.emR2, cell.emG2, cell.emB2,
            cell.emR3, cell.emG3, cell.emB3
        );
        b.sky.push(cell.sky0, cell.sky1, cell.sky2, cell.sky3);

        const diagA = cell.ao0 + cell.ao2 + (cell.sky0 + cell.sky2 + cell.emR0 + cell.emR2) * 0.25;
        const diagB = cell.ao1 + cell.ao3 + (cell.sky1 + cell.sky3 + cell.emR1 + cell.emR3) * 0.25;
        if (diagA > diagB) {
            b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        } else {
            b.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
        }
        greedyQuads++;
    };

    // 2D Greedy Sweep helper over a (dimU × dimV) mask array
    const greedySweep = (f, d, dimU, dimV, mask) => {
        for (let v = 0; v < dimV; v++) {
            for (let u = 0; u < dimU; u++) {
                const cell = mask[v * dimU + u];
                if (!cell) continue;
                let w = 1;
                let h = 1;
                if (cell.horizAO) {
                    while (u + w < dimU) {
                        const nxt = mask[v * dimU + (u + w)];
                        if (!nxt || !nxt.horizAO || nxt.key !== cell.key) break;
                        w++;
                    }
                    const allowVert = cell.uniformAO && (cell.bucket !== BUCKET_TURF_SIDE && cell.bucket !== BUCKET_SNOW_SIDE);
                    if (allowVert) {
                        outerH: while (v + h < dimV) {
                            for (let k = 0; k < w; k++) {
                                const nxt = mask[(v + h) * dimU + (u + k)];
                                if (!nxt || !nxt.uniformAO || nxt.key !== cell.key) break outerH;
                            }
                            h++;
                        }
                    }
                }
                emitGreedyQuad(f, d, u, v, w, h, cell);
                for (let dv = 0; dv < h; dv++) {
                    for (let du = 0; du < w; du++) {
                        mask[(v + dv) * dimU + (u + du)] = null;
                    }
                }
            }
        }
    };

    // --- 1. Sweep +Y (f=0) and -Y (f=1) horizontal slices ---
    const maskXZ = new Array(CHUNK_SIZE * CHUNK_SIZE);
    for (let y = minY; y <= maxY; y++) {
        // +Y (Top)
        maskXZ.fill(null);
        let anyTop = false;
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
            for (let lx = 0; lx < CHUNK_SIZE; lx++) {
                const id = voxels[voxelIdx(lx, y, lz)];
                if (id === BLOCK.AIR || id === BLOCK.CRAFTING_TABLE || id === BLOCK.FURNACE) continue;
                if (isLiquidBlock(id)) {
                    if (getLocalOrNeighbor(lx, y + 1, lz) !== BLOCK.AIR) continue;
                    const isShallow = isOpaqueBlock(getLocalOrNeighbor(lx, y - 1, lz));
                    const isShore = isLoadedSolid(lx + 1, y, lz) || isLoadedSolid(lx - 1, y, lz)
                                 || isLoadedSolid(lx, y, lz + 1) || isLoadedSolid(lx, y, lz - 1);
                    const wColInfo = colInfos ? colInfos[lx * CHUNK_SIZE + lz] : null;
                    const isSwamp = Boolean(wColInfo && wColInfo.C >= 0.27 && wColInfo.M >= 0.62 && wColInfo.T >= 0.22 && wColInfo.T < 0.68);
                    const wHex = isSwamp ? (isShore ? 0x456b4d : 0x2f4d36) : (isShore ? 0x6ba6b8 : (isShallow ? 0x3c768c : 0x1d435c));
                    _col.setHex(wHex);
                    sampleFaceCorners(lx, y, lz, 0, null);
                    const q0 = _cQ[0], q1 = _cQ[1], q2 = _cQ[2], q3 = _cQ[3];
                    const horizW = (q0 === q1 && q2 === q3);
                    const unifW  = (horizW && q0 === q2);
                    maskXZ[lz * CHUNK_SIZE + lx] = {
                        bucket: BUCKET_WATER, id, ao0: 3, ao1: 3, ao2: 3, ao3: 3,
                        emR0: _cR[0], emG0: _cG[0], emB0: _cB[0], sky0: _cS[0],
                        emR1: _cR[1], emG1: _cG[1], emB1: _cB[1], sky1: _cS[1],
                        emR2: _cR[2], emG2: _cG[2], emB2: _cB[2], sky2: _cS[2],
                        emR3: _cR[3], emG3: _cG[3], emB3: _cB[3], sky3: _cS[3],
                        uniformAO: unifW, horizAO: horizW,
                        br: _col.r, bg: _col.g, bb: _col.b, topR: 0, topG: 0, topB: 0,
                        key: unifW ? `W|${wHex}|U${q0}` : (horizW ? `W|${wHex}|H${q0}_${q2}` : '')
                    };
                    anyTop = true;
                    rawQuads++;
                    continue;
                }
                const def = BLOCK_DEFS[id];
                if (!def || !def.opaque) continue;
                const nb = getLocalOrNeighbor(lx, y + 1, lz);
                if (isOpaqueBlock(nb) && nb !== BLOCK.CRAFTING_TABLE && nb !== BLOCK.FURNACE) continue;
                if (def.isOre && ORE_TILE_INDEX[id]) {
                    emitOreQuad(lx, y, lz, 0, id);
                    continue;
                }
                maskXZ[lz * CHUNK_SIZE + lx] = computeSolidFaceCell(lx, y, lz, 0, id);
                anyTop = true;
                rawQuads++;
            }
        }
        if (anyTop) greedySweep(0, y, CHUNK_SIZE, CHUNK_SIZE, maskXZ);

        // -Y (Bottom)
        maskXZ.fill(null);
        let anyBot = false;
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
            for (let lx = 0; lx < CHUNK_SIZE; lx++) {
                const id = voxels[voxelIdx(lx, y, lz)];
                if (id === BLOCK.AIR || id === BLOCK.CRAFTING_TABLE || id === BLOCK.FURNACE) continue;
                const def = BLOCK_DEFS[id];
                if (!def || !def.opaque) continue;
                const nb = getLocalOrNeighbor(lx, y - 1, lz);
                if (isOpaqueBlock(nb) && nb !== BLOCK.CRAFTING_TABLE && nb !== BLOCK.FURNACE) continue;
                if (def.isOre && ORE_TILE_INDEX[id]) {
                    emitOreQuad(lx, y, lz, 1, id);
                    continue;
                }
                maskXZ[lz * CHUNK_SIZE + lx] = computeSolidFaceCell(lx, y, lz, 1, id);
                anyBot = true;
                rawQuads++;
            }
        }
        if (anyBot) greedySweep(1, y, CHUNK_SIZE, CHUNK_SIZE, maskXZ);
    }

    // --- 2. Sweep +X (f=2), -X (f=3), +Z (f=4), -Z (f=5) vertical slices ---
    const ySpan = Math.max(0, maxY - minY + 1);
    const maskVert = new Array(CHUNK_SIZE * CHUNK_HEIGHT);
    const waterBucket = buckets[BUCKET_WATER];

    for (let f = 2; f < 6; f++) {
        const face = FACES[f];
        const isX = (f === 2 || f === 3);
        for (let d = 0; d < CHUNK_SIZE; d++) {
            let anyV = false;
            for (let y = minY; y <= maxY; y++) {
                const rowOff = y * CHUNK_SIZE;
                for (let u = 0; u < CHUNK_SIZE; u++) {
                    maskVert[rowOff + u] = null;
                    const lx = isX ? d : u;
                    const lz = isX ? u : d;
                    const id = voxels[voxelIdx(lx, y, lz)];
                    if (id === BLOCK.AIR || id === BLOCK.CRAFTING_TABLE || id === BLOCK.FURNACE) continue;

                    if (isLiquidBlock(id)) {
                        const nb = getLocalOrNeighbor(lx + face.dir[0], y, lz + face.dir[2]);
                        if (nb === BLOCK.AIR) {
                            const topIsAir = getLocalOrNeighbor(lx, y + 1, lz) === BLOCK.AIR;
                            const topY = topIsAir ? (y + 0.86) : (y + 1.0);
                            sampleFaceCorners(lx, y, lz, f, null);
                            const sh = face.shade * 0.90;
                            _col.setHex(0x3c768c);
                            const base = waterBucket.pos.length / 3;
                            const wx = startX + lx, wz = startZ + lz;
                            for (let c = 0; c < 4; c++) {
                                const cn = face.corners[c];
                                const vy = cn.pos[1] === 1 ? topY : y;
                                waterBucket.pos.push(wx + cn.pos[0], vy, wz + cn.pos[2]);
                                waterBucket.norm.push(face.dir[0], face.dir[1], face.dir[2]);
                                waterBucket.uv.push(cn.uv[0], cn.uv[1]);
                                waterBucket.col.push(_col.r * sh, _col.g * sh, _col.b * sh);
                                waterBucket.em.push(_cR[c], _cG[c], _cB[c]);
                                waterBucket.sky.push(_cS[c]);
                            }
                            waterBucket.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
                            rawQuads++;
                            greedyQuads++;
                        }
                        continue;
                    }

                    const def = BLOCK_DEFS[id];
                    if (!def || !def.opaque) continue;
                    const nb = getLocalOrNeighbor(lx + face.dir[0], y, lz + face.dir[2]);
                    if (isOpaqueBlock(nb) && nb !== BLOCK.CRAFTING_TABLE && nb !== BLOCK.FURNACE) continue;
                    if (def.isOre && ORE_TILE_INDEX[id]) {
                        emitOreQuad(lx, y, lz, f, id);
                        continue;
                    }
                    maskVert[rowOff + u] = computeSolidFaceCell(lx, y, lz, f, id);
                    anyV = true;
                    rawQuads++;
                }
            }
            if (anyV && ySpan > 0) {
                for (let y = minY; y <= maxY; y++) {
                    for (let u = 0; u < CHUNK_SIZE; u++) {
                        const cell = maskVert[y * CHUNK_SIZE + u];
                        if (!cell) continue;
                        let w = 1, h = 1;
                        if (cell.horizAO) {
                            while (u + w < CHUNK_SIZE) {
                                const nxt = maskVert[y * CHUNK_SIZE + (u + w)];
                                if (!nxt || !nxt.horizAO || nxt.key !== cell.key) break;
                                w++;
                            }
                            const allowVert = cell.uniformAO && (cell.bucket !== BUCKET_TURF_SIDE && cell.bucket !== BUCKET_SNOW_SIDE);
                            if (allowVert) {
                                outerVH: while (y + h <= maxY) {
                                    for (let k = 0; k < w; k++) {
                                        const nxt = maskVert[(y + h) * CHUNK_SIZE + (u + k)];
                                        if (!nxt || !nxt.uniformAO || nxt.key !== cell.key) break outerVH;
                                    }
                                    h++;
                                }
                            }
                        }
                        emitGreedyQuad(f, d, u, y, w, h, cell);
                        for (let dv = 0; dv < h; dv++) {
                            for (let du = 0; du < w; du++) {
                                maskVert[(y + dv) * CHUNK_SIZE + (u + du)] = null;
                            }
                        }
                    }
                }
            }
        }
    }

    _meshStats.chunksMeshed++;
    _meshStats.syncChunks++;
    _meshStats.rawQuads += rawQuads;
    _meshStats.greedyQuads += greedyQuads;

    const toGeo = (b) => makeBufferGeoFromArrays(b.pos, b.norm, b.uv, b.col, b.em, b.sky, b.idx);
    const solidGeo    = toGeo(buckets[BUCKET_SOLID]) || new THREE.BufferGeometry();
    const oreGeo      = makeBufferGeoFromArrays(oPos, oNorm, oUv, oCol, oEm, oSky, oIdx);
    const turfSideGeo = toGeo(buckets[BUCKET_TURF_SIDE]);
    const snowSideGeo = toGeo(buckets[BUCKET_SNOW_SIDE]);
    const snowTopGeo  = toGeo(buckets[BUCKET_SNOW_TOP]);
    const waterGeo    = toGeo(buckets[BUCKET_WATER]);
    const logSideGeo  = toGeo(buckets[BUCKET_LOG_SIDE]);
    const logTopGeo   = toGeo(buckets[BUCKET_LOG_TOP]);
    const planksGeo   = toGeo(buckets[BUCKET_PLANKS]);

    return { solidGeo, oreGeo, turfSideGeo, snowSideGeo, snowTopGeo, waterGeo, logSideGeo, logTopGeo, planksGeo, stationBlocks };
}

    Object.assign(window.AE, { buildChunkGeometry, makeBufferGeoFromTyped });
})();
