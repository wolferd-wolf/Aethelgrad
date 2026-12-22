// Module: src/world/meshWorkerPool.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.11 — Offline-Safe Multi-Threaded Web Worker Pool
// Offloads 3-Channel Pure-Integer Ping-Pong Cellular Automata GI (R,G,B + S)
// over +1-chunk padded 3x3 neighborhoods AND Light-Aware Greedy Voxel Meshing
// onto background CPU threads using Blob URL Workers + zero-copy Transferables.
// ============================================================================

const { CHUNK_SIZE, CHUNK_HEIGHT, BLOCK, BLOCK_DEFS, SEASONS, voxelIdx, getBlockLightEmissionRGB, getStructureLightRGB } = window.AE;

function buildWorkerSource() {
    return `'use strict';
let CHUNK_SIZE = 16;
let CHUNK_HEIGHT = 128;
let SIZE_XZ = 256;
let VOL = 32768;
let PAD = 16;
let PW = 48;
let P_STRIDE_Y = 2304;
let P_VOL = 294912;
let B_W = 18;
let B_STRIDE_Y = 324;
let B_VOL = 41472;

let BLOCK = {};
let OPAQUE = new Uint8Array(256);
let LIQUID = new Uint8Array(256);
let LIGHT_EM = new Uint8Array(256);
let LIGHT_RGB = new Uint8Array(256 * 3);
let IS_ORE = new Uint8Array(256);
let COLOR_RGB = new Float32Array(256 * 3);
let SIDE_RGB = new Float32Array(256 * 3);
let HAS_SIDE = new Uint8Array(256);
let ORE_TILE_U = new Int8Array(256);
let ORE_TILE_V = new Int8Array(256);

// Reusable ping-pong CA scratch buffers inside worker
let skyBufA = null, skyBufB = null;
let rBufA = null, rBufB = null;
let gBufA = null, gBufB = null;
let bBufA = null, bBufB = null;
let rSelf = null, gSelf = null, bSelf = null;

const AO_CURVE = [0.64, 0.78, 0.89, 1.0];
const ORE_ATLAS_COLS = 4;
const ORE_ATLAS_ROWS = 5;

const BUCKET_SOLID     = 1;
const BUCKET_TURF_SIDE = 2;
const BUCKET_SNOW_SIDE = 3;
const BUCKET_SNOW_TOP  = 4;
const BUCKET_WATER     = 5;
const BUCKET_LOG_SIDE  = 6;
const BUCKET_LOG_TOP   = 7;
const BUCKET_PLANKS    = 8;
const LOG_BLOCK_SET = new Set([42, 43, 44, 45, 57, 58, 59, 60]);
const PLANK_BLOCK_SET = new Set([27, 46, 47, 48, 49, 61, 62, 63, 64]);

const FACES = [
    { dir: [0, 1, 0], shade: 1.00, isTop: true, corners: [
        { pos: [0, 1, 1], uv: [0, 0], s1: [-1, 1, 0], s2: [0, 1, 1],  c: [-1, 1, 1] },
        { pos: [1, 1, 1], uv: [1, 0], s1: [1, 1, 0],  s2: [0, 1, 1],  c: [1, 1, 1] },
        { pos: [1, 1, 0], uv: [1, 1], s1: [1, 1, 0],  s2: [0, 1, -1], c: [1, 1, -1] },
        { pos: [0, 1, 0], uv: [0, 1], s1: [-1, 1, 0], s2: [0, 1, -1], c: [-1, 1, -1] }
    ]},
    { dir: [0, -1, 0], shade: 0.68, isTop: false, corners: [
        { pos: [0, 0, 0], uv: [0, 0], s1: [-1, -1, 0], s2: [0, -1, -1], c: [-1, -1, -1] },
        { pos: [1, 0, 0], uv: [1, 0], s1: [1, -1, 0],  s2: [0, -1, -1], c: [1, -1, -1] },
        { pos: [1, 0, 1], uv: [1, 1], s1: [1, -1, 0],  s2: [0, -1, 1],  c: [1, -1, 1] },
        { pos: [0, 0, 1], uv: [0, 1], s1: [-1, -1, 0], s2: [0, -1, 1],  c: [-1, -1, 1] }
    ]},
    { dir: [1, 0, 0], shade: 0.82, isTop: false, corners: [
        { pos: [1, 0, 1], uv: [0, 0], s1: [1, -1, 0], s2: [1, 0, 1],  c: [1, -1, 1] },
        { pos: [1, 0, 0], uv: [1, 0], s1: [1, -1, 0], s2: [1, 0, -1], c: [1, -1, -1] },
        { pos: [1, 1, 0], uv: [1, 1], s1: [1, 1, 0],  s2: [1, 0, -1], c: [1, 1, -1] },
        { pos: [1, 1, 1], uv: [0, 1], s1: [1, 1, 0],  s2: [1, 0, 1],  c: [1, 1, 1] }
    ]},
    { dir: [-1, 0, 0], shade: 0.86, isTop: false, corners: [
        { pos: [0, 0, 0], uv: [0, 0], s1: [-1, -1, 0], s2: [-1, 0, -1], c: [-1, -1, -1] },
        { pos: [0, 0, 1], uv: [1, 0], s1: [-1, -1, 0], s2: [-1, 0, 1],  c: [-1, -1, 1] },
        { pos: [0, 1, 1], uv: [1, 1], s1: [-1, 1, 0],  s2: [-1, 0, 1],  c: [-1, 1, 1] },
        { pos: [0, 1, 0], uv: [0, 1], s1: [-1, 1, 0],  s2: [-1, 0, -1], c: [-1, 1, -1] }
    ]},
    { dir: [0, 0, 1], shade: 0.82, isTop: false, corners: [
        { pos: [0, 0, 1], uv: [0, 0], s1: [-1, 0, 1], s2: [0, -1, 1], c: [-1, -1, 1] },
        { pos: [1, 0, 1], uv: [1, 0], s1: [1, 0, 1],  s2: [0, -1, 1], c: [1, -1, 1] },
        { pos: [1, 1, 1], uv: [1, 1], s1: [1, 0, 1],  s2: [0, 1, 1],  c: [1, 1, 1] },
        { pos: [0, 1, 1], uv: [0, 1], s1: [-1, 0, 1], s2: [0, 1, 1],  c: [-1, 1, 1] }
    ]},
    { dir: [0, 0, -1], shade: 0.79, isTop: false, corners: [
        { pos: [1, 0, 0], uv: [0, 0], s1: [1, 0, -1],  s2: [0, -1, -1], c: [1, -1, -1] },
        { pos: [0, 0, 0], uv: [1, 0], s1: [-1, 0, -1], s2: [0, -1, -1], c: [-1, -1, -1] },
        { pos: [0, 1, 0], uv: [1, 1], s1: [-1, 0, -1], s2: [0, 1, -1],  c: [-1, 1, -1] },
        { pos: [1, 1, 0], uv: [0, 1], s1: [1, 0, -1],  s2: [0, 1, -1],  c: [1, 1, -1] }
    ]}
];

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

function offsetHSL(r, g, b, dh, ds, dl) {
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0, l = (max + min) * 0.5;
    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
        else if (max === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
        h /= 6;
    }
    h = (h + dh) % 1; if (h < 0) h += 1;
    s = Math.max(0, Math.min(1, s + ds));
    l = Math.max(0, Math.min(1, l + dl));
    if (s === 0) return [l, l, l];
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const h2r = (t) => {
        if (t < 0) t += 1; if (t > 1) t -= 1;
        if (t < 1/6) return p + (q - p) * 6 * t;
        if (t < 1/2) return q;
        if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
        return p;
    };
    return [h2r(h + 1/3), h2r(h), h2r(h - 1/3)];
}

function computeLightingCA(padVox, maxSolidY, dynamicLights) {
    const activeTopY = Math.min(CHUNK_HEIGHT - 1, Math.max(1, maxSolidY) + 2);
    let skyNeedsCA = false;
    let hasEmission = false;
    let eMinX = PW - 1, eMaxX = 0, eMinY = CHUNK_HEIGHT - 1, eMaxY = 0, eMinZ = PW - 1, eMaxZ = 0;

    rBufA.fill(0); gBufA.fill(0); bBufA.fill(0);
    rSelf.fill(0); gSelf.fill(0); bSelf.fill(0);

    // 1. Top-down direct skylight column pass + emissive block seeding
    for (let z = 0; z < PW; z++) {
        for (let x = 0; x < PW; x++) {
            const xzOff = z * PW + x;
            for (let y = CHUNK_HEIGHT - 1; y > activeTopY; y--) {
                skyBufA[y * P_STRIDE_Y + xzOff] = 15;
            }
            let sun = 15;
            for (let y = activeTopY; y >= 0; y--) {
                const idx = y * P_STRIDE_Y + xzOff;
                const id = padVox[idx];
                if (OPAQUE[id]) {
                    sun = 0;
                    skyBufA[idx] = 0;
                } else {
                    if (LIQUID[id] && sun > 0) sun = sun > 1 ? sun - 1 : 0;
                    skyBufA[idx] = sun;
                    if (sun < 15) skyNeedsCA = true;
                }
                const r0 = LIGHT_RGB[id * 3], g0 = LIGHT_RGB[id * 3 + 1], b0 = LIGHT_RGB[id * 3 + 2];
                if (r0 > 0 || g0 > 0 || b0 > 0) {
                    rSelf[idx] = r0; gSelf[idx] = g0; bSelf[idx] = b0;
                    rBufA[idx] = r0; gBufA[idx] = g0; bBufA[idx] = b0;
                    hasEmission = true;
                    if (x < eMinX) eMinX = x; if (x > eMaxX) eMaxX = x;
                    if (y < eMinY) eMinY = y; if (y > eMaxY) eMaxY = y;
                    if (z < eMinZ) eMinZ = z; if (z > eMaxZ) eMaxZ = z;
                }
            }
        }
    }

    // Seed dynamic structure lights across 3x3 padded region: [px, ly, pz, r, g, b]
    if (dynamicLights && dynamicLights.length > 0) {
        for (let i = 0; i < dynamicLights.length; i += 6) {
            const px = dynamicLights[i], ly = dynamicLights[i+1], pz = dynamicLights[i+2];
            const er = dynamicLights[i+3], eg = dynamicLights[i+4], eb = dynamicLights[i+5];
            if (px < 0 || px >= PW || pz < 0 || pz >= PW || ly < 1 || ly >= CHUNK_HEIGHT - 1) continue;
            const idx = ly * P_STRIDE_Y + pz * PW + px;
            if (er > rSelf[idx]) { rSelf[idx] = er; rBufA[idx] = er; }
            if (eg > gSelf[idx]) { gSelf[idx] = eg; gBufA[idx] = eg; }
            if (eb > bSelf[idx]) { bSelf[idx] = eb; bBufA[idx] = eb; }
            hasEmission = true;
            if (px < eMinX) eMinX = px; if (px > eMaxX) eMaxX = px;
            if (ly < eMinY) eMinY = ly; if (ly > eMaxY) eMaxY = ly;
            if (pz < eMinZ) eMinZ = pz; if (pz > eMaxZ) eMaxZ = pz;
        }
    }

    // 2. Ping-pong Cellular Automata for Skylight
    let skyRead = skyBufA, skyWrite = skyBufB;
    if (skyNeedsCA) {
        const skyMaxY = Math.min(CHUNK_HEIGHT - 2, activeTopY);
        skyWrite.set(skyRead);
        for (let iter = 0; iter < 15; iter++) {
            let changed = 0;
            for (let y = 1; y <= skyMaxY; y++) {
                const yOff = y * P_STRIDE_Y;
                for (let z = 1; z < PW - 1; z++) {
                    const rowOff = yOff + z * PW;
                    for (let x = 1; x < PW - 1; x++) {
                        const i = rowOff + x;
                        const id = padVox[i];
                        if (OPAQUE[id]) { skyWrite[i] = 0; continue; }
                        const cur = skyRead[i];
                        if (cur === 15) { skyWrite[i] = 15; continue; }
                        const up = skyRead[i + P_STRIDE_Y];
                        const fromUp = (up === 15 && !LIQUID[id]) ? 15 : (up > 0 ? up - 1 : 0);
                        let best = cur;
                        if (fromUp > best) best = fromUp;
                        let n = skyRead[i - P_STRIDE_Y] - 1; if (n > best) best = n;
                        n = skyRead[i + 1] - 1;              if (n > best) best = n;
                        n = skyRead[i - 1] - 1;              if (n > best) best = n;
                        n = skyRead[i + PW] - 1;             if (n > best) best = n;
                        n = skyRead[i - PW] - 1;             if (n > best) best = n;
                        skyWrite[i] = best;
                        if (best !== cur) changed = 1;
                    }
                }
            }
            const tmp = skyRead; skyRead = skyWrite; skyWrite = tmp;
            if (!changed) break;
        }
    }

    // 3. Ping-pong Cellular Automata for 3-Channel Emission RGB
    let rRead = rBufA, rWrite = rBufB;
    let gRead = gBufA, gWrite = gBufB;
    let bRead = bBufA, bWrite = bBufB;
    if (hasEmission) {
        rWrite.fill(0); gWrite.fill(0); bWrite.fill(0);
        for (let iter = 0; iter < 15; iter++) {
            eMinX = Math.max(1, eMinX - 1); eMaxX = Math.min(PW - 2, eMaxX + 1);
            eMinY = Math.max(1, eMinY - 1); eMaxY = Math.min(CHUNK_HEIGHT - 2, eMaxY + 1);
            eMinZ = Math.max(1, eMinZ - 1); eMaxZ = Math.min(PW - 2, eMaxZ + 1);
            let changed = 0;
            for (let y = eMinY; y <= eMaxY; y++) {
                const yOff = y * P_STRIDE_Y;
                for (let z = eMinZ; z <= eMaxZ; z++) {
                    const rowOff = yOff + z * PW;
                    for (let x = eMinX; x <= eMaxX; x++) {
                        const i = rowOff + x;
                        const id = padVox[i];
                        if (OPAQUE[id]) {
                            rWrite[i] = rSelf[i]; gWrite[i] = gSelf[i]; bWrite[i] = bSelf[i];
                            continue;
                        }
                        let nr = rSelf[i];
                        let t = rRead[i + 1] - 1;          if (t > nr) nr = t;
                        t = rRead[i - 1] - 1;              if (t > nr) nr = t;
                        t = rRead[i + P_STRIDE_Y] - 1;     if (t > nr) nr = t;
                        t = rRead[i - P_STRIDE_Y] - 1;     if (t > nr) nr = t;
                        t = rRead[i + PW] - 1;             if (t > nr) nr = t;
                        t = rRead[i - PW] - 1;             if (t > nr) nr = t;

                        let ng = gSelf[i];
                        t = gRead[i + 1] - 1;              if (t > ng) ng = t;
                        t = gRead[i - 1] - 1;              if (t > ng) ng = t;
                        t = gRead[i + P_STRIDE_Y] - 1;     if (t > ng) ng = t;
                        t = gRead[i - P_STRIDE_Y] - 1;     if (t > ng) ng = t;
                        t = gRead[i + PW] - 1;             if (t > ng) ng = t;
                        t = gRead[i - PW] - 1;             if (t > ng) ng = t;

                        let nb = bSelf[i];
                        t = bRead[i + 1] - 1;              if (t > nb) nb = t;
                        t = bRead[i - 1] - 1;              if (t > nb) nb = t;
                        t = bRead[i + P_STRIDE_Y] - 1;     if (t > nb) nb = t;
                        t = bRead[i - P_STRIDE_Y] - 1;     if (t > nb) nb = t;
                        t = bRead[i + PW] - 1;             if (t > nb) nb = t;
                        t = bRead[i - PW] - 1;             if (t > nb) nb = t;

                        rWrite[i] = nr; gWrite[i] = ng; bWrite[i] = nb;
                        if (nr !== rRead[i] || ng !== gRead[i] || nb !== bRead[i]) changed = 1;
                    }
                }
            }
            let tmp = rRead; rRead = rWrite; rWrite = tmp;
            tmp = gRead; gRead = gWrite; gWrite = tmp;
            tmp = bRead; bRead = bWrite; bWrite = tmp;
            if (!changed) break;
        }
    }

    // 4. Pack center chunk lightGrid (Uint16Array), 1-voxel padded lightBorder, and legacy sky/blk
    const lightGrid = new Uint16Array(VOL);
    const lightBorder = new Uint16Array(B_VOL);
    const sky = new Uint8Array(VOL);
    const blk = new Uint8Array(VOL);

    for (let y = 0; y < CHUNK_HEIGHT; y++) {
        const pyOff = y * P_STRIDE_Y;
        const byOff = y * B_STRIDE_Y;
        const cyOff = y * SIZE_XZ;
        for (let bz = -1; bz <= CHUNK_SIZE; bz++) {
            const pRow = pyOff + (PAD + bz) * PW;
            const bRow = byOff + (bz + 1) * B_W;
            const inZ = bz >= 0 && bz < CHUNK_SIZE;
            for (let bx = -1; bx <= CHUNK_SIZE; bx++) {
                const pi = pRow + (PAD + bx);
                const r = rRead[pi], g = gRead[pi], b = bRead[pi], s = skyRead[pi];
                const packed = (r & 15) | ((g & 15) << 4) | ((b & 15) << 8) | ((s & 15) << 12);
                lightBorder[bRow + (bx + 1)] = packed;
                if (inZ && bx >= 0 && bx < CHUNK_SIZE) {
                    const ci = cyOff + bz * CHUNK_SIZE + bx;
                    lightGrid[ci] = packed;
                    sky[ci] = s;
                    blk[ci] = r >= g ? (r >= b ? r : b) : (g >= b ? g : b);
                }
            }
        }
    }
    return { lightGrid, lightBorder, sky, blk };
}

function packBucket(b) {
    if (!b.pos.length) return null;
    return {
        pos:  new Float32Array(b.pos),
        norm: new Float32Array(b.norm),
        uv:   new Float32Array(b.uv),
        col:  new Float32Array(b.col),
        em:   new Float32Array(b.em),
        sky:  new Float32Array(b.sky),
        idx:  new Uint32Array(b.idx)
    };
}

function runMeshJob(msg) {
    const { cx, cz, padVox, maxSolidY, colTMC, seasonTint, dynamicLights } = msg;
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;
    const { lightGrid, lightBorder, sky, blk } = computeLightingCA(padVox, maxSolidY, dynamicLights);

    const getVox = (lx, y, lz) => {
        if (y < 0) return BLOCK.BEDROCK;
        if (y >= CHUNK_HEIGHT) return BLOCK.AIR;
        return padVox[y * P_STRIDE_Y + (PAD + lz) * PW + (PAD + lx)];
    };

    const isLoadedSolid = (lx, y, lz) => {
        if (y < 0 || y >= CHUNK_HEIGHT) return false;
        return OPAQUE[padVox[y * P_STRIDE_Y + (PAD + lz) * PW + (PAD + lx)]] === 1;
    };

    const getPackedLightAt = (lx, y, lz) => {
        if (y >= CHUNK_HEIGHT) return 0xF000;
        if (y < 0) return 0;
        return lightBorder[y * B_STRIDE_Y + (lz + 1) * B_W + (lx + 1)];
    };

    const _cAO = [3, 3, 3, 3];
    const _cR  = [0, 0, 0, 0];
    const _cG  = [0, 0, 0, 0];
    const _cB  = [0, 0, 0, 0];
    const _cS  = [0, 0, 0, 0];
    const _cQ  = [0, 0, 0, 0];

    const sampleFaceCorners = (lx, y, lz, f, selfId) => {
        const face = FACES[f];
        const nx = lx + face.dir[0], ny = y + face.dir[1], nz = lz + face.dir[2];
        const p0 = getPackedLightAt(nx, ny, nz);
        const r0 = p0 & 15, g0 = (p0 >> 4) & 15, b0 = (p0 >> 8) & 15, s0 = (p0 >> 12) & 15;
        const sr = selfId >= 0 ? LIGHT_RGB[selfId * 3] : 0;
        const sg = selfId >= 0 ? LIGHT_RGB[selfId * 3 + 1] : 0;
        const sb = selfId >= 0 ? LIGHT_RGB[selfId * 3 + 2] : 0;

        for (let c = 0; c < 4; c++) {
            const cn = face.corners[c];
            const s1x = lx + cn.s1[0], s1y = y + cn.s1[1], s1z = lz + cn.s1[2];
            const s2x = lx + cn.s2[0], s2y = y + cn.s2[1], s2z = lz + cn.s2[2];
            const crx = lx + cn.c[0],  cry = y + cn.c[1],  crz = lz + cn.c[2];

            const o1 = OPAQUE[getVox(s1x, s1y, s1z)];
            const o2 = OPAQUE[getVox(s2x, s2y, s2z)];
            const oc = OPAQUE[getVox(crx, cry, crz)];
            _cAO[c] = (o1 && o2) ? 0 : (3 - (o1 + o2 + oc));

            let sumR = r0, sumG = g0, sumB = b0, sumS = s0, cnt = 1;
            if (!o1) {
                const p1 = getPackedLightAt(s1x, s1y, s1z);
                sumR += (p1 & 15); sumG += ((p1 >> 4) & 15); sumB += ((p1 >> 8) & 15); sumS += ((p1 >> 12) & 15);
                cnt++;
            }
            if (!o2) {
                const p2 = getPackedLightAt(s2x, s2y, s2z);
                sumR += (p2 & 15); sumG += ((p2 >> 4) & 15); sumB += ((p2 >> 8) & 15); sumS += ((p2 >> 12) & 15);
                cnt++;
            }
            if (!oc && !(o1 && o2)) {
                const pc = getPackedLightAt(crx, cry, crz);
                sumR += (pc & 15); sumG += ((pc >> 4) & 15); sumB += ((pc >> 8) & 15); sumS += ((pc >> 12) & 15);
                cnt++;
            }

            let avgR = sumR / cnt, avgG = sumG / cnt, avgB = sumB / cnt;
            const avgS = sumS / cnt;
            if (sr > avgR) avgR = sr;
            if (sg > avgG) avgG = sg;
            if (sb > avgB) avgB = sb;

            _cR[c] = avgR / 15.0;
            _cG[c] = avgG / 15.0;
            _cB[c] = avgB / 15.0;
            _cS[c] = avgS / 15.0;

            const qr = Math.round(avgR * 4) & 63;
            const qg = Math.round(avgG * 4) & 63;
            const qb = Math.round(avgB * 4) & 63;
            const qs = Math.round(avgS * 4) & 63;
            _cQ[c] = (qs << 18) | (qr << 12) | (qg << 6) | qb;
        }
    };

    const mkB = () => ({ pos: [], norm: [], uv: [], col: [], em: [], sky: [], idx: [] });
    const buckets = {
        [BUCKET_SOLID]:     mkB(),
        [BUCKET_TURF_SIDE]: mkB(),
        [BUCKET_SNOW_SIDE]: mkB(),
        [BUCKET_SNOW_TOP]:  mkB(),
        [BUCKET_WATER]:     mkB(),
        [BUCKET_LOG_SIDE]:  mkB(),
        [BUCKET_LOG_TOP]:   mkB(),
        [BUCKET_PLANKS]:    mkB()
    };
    const oreB = mkB();
    const stationBlocks = [];
    let rawQuads = 0, greedyQuads = 0;

    let minY = CHUNK_HEIGHT - 1, maxY = 0;
    for (let y = 0; y < CHUNK_HEIGHT; y++) {
        let any = false;
        const yOff = y * P_STRIDE_Y;
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
            const rOff = yOff + (PAD + lz) * PW + PAD;
            for (let lx = 0; lx < CHUNK_SIZE; lx++) {
                const id = padVox[rOff + lx];
                if (id === 0) continue;
                any = true;
                if (id === BLOCK.CRAFTING_TABLE || id === BLOCK.FURNACE) {
                    stationBlocks.push({ id, type: id === BLOCK.CRAFTING_TABLE ? 'table' : 'furnace', wx: startX + lx, wy: y, wz: startZ + lz });
                }
            }
        }
        if (any) { if (y < minY) minY = y; if (y > maxY) maxY = y; }
    }

    const computeSolidCell = (lx, y, lz, f, id) => {
        const face = FACES[f];
        const wx = startX + lx, wz = startZ + lz;
        const ci = (lx * CHUNK_SIZE + lz) * 3;
        const cT = colTMC ? colTMC[ci] : 0.5;
        const cM = colTMC ? colTMC[ci + 1] : 0.5;

        const organicPatch = (_organicFbm(wx, wz) - 0.5);
        const microVar = organicPatch * 0.055;
        const hueVar = organicPatch * 0.024;

        const useSide = (!face.isTop && HAS_SIDE[id]);
        let r = useSide ? SIDE_RGB[id*3] : COLOR_RGB[id*3];
        let g = useSide ? SIDE_RGB[id*3+1] : COLOR_RGB[id*3+1];
        let b = useSide ? SIDE_RGB[id*3+2] : COLOR_RGB[id*3+2];

        if (face.isTop && (id === BLOCK.GRASS || id === BLOCK.MOSS || id === BLOCK.BIRCH_GRASS || id === BLOCK.SAVANNA_GRASS || id === BLOCK.JUNGLE_TURF)) {
            const coldDryShift = (cT - 0.5) * 0.05;
            const moistDarken  = (cM - 0.5) * -0.045;
            [r, g, b] = offsetHSL(r, g, b, coldDryShift * 0.4, -0.04, moistDarken);
            r = r * 0.65 + seasonTint[0] * 0.35;
            g = g * 0.65 + seasonTint[1] * 0.35;
            b = b * 0.65 + seasonTint[2] * 0.35;
        }
        [r, g, b] = offsetHSL(r, g, b, hueVar, organicPatch * 0.04, microVar);

        sampleFaceCorners(lx, y, lz, f, LIGHT_EM[id] > 0 ? id : -1);

        const isTurfBlock = (id === BLOCK.GRASS || id === BLOCK.MOSS || id === BLOCK.BIRCH_GRASS || id === BLOCK.SAVANNA_GRASS || id === BLOCK.JUNGLE_TURF || id === BLOCK.HEATHER);
        const isTurfSide = (!face.isTop && face.dir[1] === 0 && isTurfBlock);
        const isSnowSide = (!face.isTop && face.dir[1] === 0 && id === BLOCK.SNOW);
        const isSnowTop  = (face.isTop && id === BLOCK.SNOW);

        let br, bg, bb, topR = 0, topG = 0, topB = 0;
        if (isTurfSide) {
            br = face.shade; bg = face.shade; bb = face.shade;
            const tr = COLOR_RGB[id*3] * 0.65 + seasonTint[0] * 0.35;
            const tg = COLOR_RGB[id*3+1] * 0.65 + seasonTint[1] * 0.35;
            const tb = COLOR_RGB[id*3+2] * 0.65 + seasonTint[2] * 0.35;
            topR = tr * br; topG = tg * bg; topB = tb * bb;
        } else if (isSnowSide || isSnowTop) {
            br = face.shade; bg = face.shade; bb = face.shade;
        } else {
            br = r * face.shade;
            bg = g * face.shade;
            bb = b * face.shade;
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

        const horizUniform = (ao0 === ao1 && ao2 === ao3 && q0 === q1 && q2 === q3);
        const allUniform   = (horizUniform && ao0 === ao2 && q0 === q2);
        const key = allUniform
            ? (bucket + '|' + id + '|' + aoPack + '|' + qr + '|' + qg + '|' + qb + '|U' + q0)
            : (horizUniform
                ? (bucket + '|' + id + '|' + aoPack + '|' + qr + '|' + qg + '|' + qb + '|H' + q0 + '_' + q2)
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

    const emitOreQuad = (lx, y, lz, f, id) => {
        const face = FACES[f];
        const wx = startX + lx, wz = startZ + lz;
        sampleFaceCorners(lx, y, lz, f, -1);

        const base = oreB.pos.length / 3;
        const uMin = ORE_TILE_U[id] / ORE_ATLAS_COLS + 0.004;
        const uSpan = 1 / ORE_ATLAS_COLS - 0.008;
        const vMax = 1 - ORE_TILE_V[id] / ORE_ATLAS_ROWS - 0.004;
        const vSpan = 1 / ORE_ATLAS_ROWS - 0.008;
        for (let c = 0; c < 4; c++) {
            const cn = face.corners[c];
            const shade = face.shade * AO_CURVE[_cAO[c]];
            oreB.pos.push(wx + cn.pos[0], y + cn.pos[1], wz + cn.pos[2]);
            oreB.norm.push(face.dir[0], face.dir[1], face.dir[2]);
            oreB.uv.push(uMin + cn.uv[0] * uSpan, vMax - (1 - cn.uv[1]) * vSpan);
            oreB.col.push(shade, shade, shade);
            oreB.em.push(_cR[c], _cG[c], _cB[c]);
            oreB.sky.push(_cS[c]);
        }
        const diagA = _cAO[0] + _cAO[2] + (_cS[0] + _cS[2]) * 0.5;
        const diagB = _cAO[1] + _cAO[3] + (_cS[1] + _cS[3]) * 0.5;
        if (diagA > diagB) oreB.idx.push(base, base+1, base+2, base, base+2, base+3);
        else oreB.idx.push(base+1, base+2, base+3, base+1, base+3, base);
        rawQuads++; greedyQuads++;
    };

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
            const x0 = startX + u0, x1 = x0 + w, z0 = startZ + v0, z1 = z0 + h;
            p0 = [x0, yTop, z1]; p1 = [x1, yTop, z1]; p2 = [x1, yTop, z0]; p3 = [x0, yTop, z0];
        } else if (f === 1) {
            const x0 = startX + u0, x1 = x0 + w, z0 = startZ + v0, z1 = z0 + h;
            p0 = [x0, d, z0]; p1 = [x1, d, z0]; p2 = [x1, d, z1]; p3 = [x0, d, z1];
        } else if (f === 2) {
            const xF = startX + d + 1, z0 = startZ + u0, z1 = z0 + w, y0 = v0, y1 = v0 + h;
            p0 = [xF, y0, z1]; p1 = [xF, y0, z0]; p2 = [xF, y1, z0]; p3 = [xF, y1, z1];
        } else if (f === 3) {
            const xF = startX + d, z0 = startZ + u0, z1 = z0 + w, y0 = v0, y1 = v0 + h;
            p0 = [xF, y0, z0]; p1 = [xF, y0, z1]; p2 = [xF, y1, z1]; p3 = [xF, y1, z0];
        } else if (f === 4) {
            const zF = startZ + d + 1, x0 = startX + u0, x1 = x0 + w, y0 = v0, y1 = v0 + h;
            p0 = [x0, y0, zF]; p1 = [x1, y0, zF]; p2 = [x1, y1, zF]; p3 = [x0, y1, zF];
        } else {
            const zF = startZ + d, x0 = startX + u0, x1 = x0 + w, y0 = v0, y1 = v0 + h;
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
            if (isTurfSide && c >= 2) b.col.push(Math.min(1.2, cell.topR * ao), Math.min(1.2, cell.topG * ao), Math.min(1.2, cell.topB * ao));
            else b.col.push(Math.min(1.2, cell.br * ao), Math.min(1.2, cell.bg * ao), Math.min(1.2, cell.bb * ao));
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
        if (diagA > diagB) b.idx.push(base, base+1, base+2, base, base+2, base+3);
        else b.idx.push(base+1, base+2, base+3, base+1, base+3, base);
        greedyQuads++;
    };

    const greedySweepXZ = (f, d, mask) => {
        for (let v = 0; v < CHUNK_SIZE; v++) {
            for (let u = 0; u < CHUNK_SIZE; u++) {
                const cell = mask[v * CHUNK_SIZE + u];
                if (!cell) continue;
                let w = 1, h = 1;
                if (cell.horizAO) {
                    while (u + w < CHUNK_SIZE) {
                        const nxt = mask[v * CHUNK_SIZE + (u + w)];
                        if (!nxt || !nxt.horizAO || nxt.key !== cell.key) break;
                        w++;
                    }
                    if (cell.uniformAO) outerH: while (v + h < CHUNK_SIZE) {
                        for (let k = 0; k < w; k++) {
                            const nxt = mask[(v + h) * CHUNK_SIZE + (u + k)];
                            if (!nxt || !nxt.uniformAO || nxt.key !== cell.key) break outerH;
                        }
                        h++;
                    }
                }
                emitGreedyQuad(f, d, u, v, w, h, cell);
                for (let dv = 0; dv < h; dv++) for (let du = 0; du < w; du++) mask[(v + dv) * CHUNK_SIZE + (u + du)] = null;
            }
        }
    };

    const maskXZ = new Array(CHUNK_SIZE * CHUNK_SIZE);
    for (let y = minY; y <= maxY; y++) {
        maskXZ.fill(null);
        let anyTop = false;
        const yOff = y * P_STRIDE_Y;
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
            const rOff = yOff + (PAD + lz) * PW + PAD;
            for (let lx = 0; lx < CHUNK_SIZE; lx++) {
                const id = padVox[rOff + lx];
                if (id === 0 || id === BLOCK.CRAFTING_TABLE || id === BLOCK.FURNACE) continue;
                if (LIQUID[id]) {
                    if (getVox(lx, y + 1, lz) !== 0) continue;
                    const isShallow = OPAQUE[getVox(lx, y - 1, lz)] === 1;
                    const isShore = isLoadedSolid(lx + 1, y, lz) || isLoadedSolid(lx - 1, y, lz) || isLoadedSolid(lx, y, lz + 1) || isLoadedSolid(lx, y, lz - 1);
                    const ci = (lx * CHUNK_SIZE + lz) * 3;
                    const isSwamp = colTMC ? (colTMC[ci+2] >= 0.27 && colTMC[ci+1] >= 0.62 && colTMC[ci] >= 0.22 && colTMC[ci] < 0.68) : false;
                    const wHex = isSwamp ? (isShore ? 0x456b4d : 0x2f4d36) : (isShore ? 0x6ba6b8 : (isShallow ? 0x3c768c : 0x1d435c));
                    const wr = ((wHex >> 16) & 255) / 255, wg = ((wHex >> 8) & 255) / 255, wb = (wHex & 255) / 255;
                    sampleFaceCorners(lx, y, lz, 0, -1);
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
                        br: wr, bg: wg, bb: wb, topR: 0, topG: 0, topB: 0,
                        key: unifW ? ('W|' + wHex + '|U' + q0) : (horizW ? ('W|' + wHex + '|H' + q0 + '_' + q2) : '')
                    };
                    anyTop = true; rawQuads++;
                    continue;
                }
                if (!OPAQUE[id]) continue;
                const nb = getVox(lx, y + 1, lz);
                if (OPAQUE[nb] && nb !== BLOCK.CRAFTING_TABLE && nb !== BLOCK.FURNACE) continue;
                if (IS_ORE[id] && ORE_TILE_U[id] >= 0) { emitOreQuad(lx, y, lz, 0, id); continue; }
                maskXZ[lz * CHUNK_SIZE + lx] = computeSolidCell(lx, y, lz, 0, id);
                anyTop = true; rawQuads++;
            }
        }
        if (anyTop) greedySweepXZ(0, y, maskXZ);

        maskXZ.fill(null);
        let anyBot = false;
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
            const rOff = yOff + (PAD + lz) * PW + PAD;
            for (let lx = 0; lx < CHUNK_SIZE; lx++) {
                const id = padVox[rOff + lx];
                if (id === 0 || id === BLOCK.CRAFTING_TABLE || id === BLOCK.FURNACE || !OPAQUE[id]) continue;
                const nb = getVox(lx, y - 1, lz);
                if (OPAQUE[nb] && nb !== BLOCK.CRAFTING_TABLE && nb !== BLOCK.FURNACE) continue;
                if (IS_ORE[id] && ORE_TILE_U[id] >= 0) { emitOreQuad(lx, y, lz, 1, id); continue; }
                maskXZ[lz * CHUNK_SIZE + lx] = computeSolidCell(lx, y, lz, 1, id);
                anyBot = true; rawQuads++;
            }
        }
        if (anyBot) greedySweepXZ(1, y, maskXZ);
    }

    const maskVert = new Array(CHUNK_SIZE * CHUNK_HEIGHT);
    const waterB = buckets[BUCKET_WATER];
    for (let f = 2; f < 6; f++) {
        const face = FACES[f];
        const isX = (f === 2 || f === 3);
        for (let d = 0; d < CHUNK_SIZE; d++) {
            let anyV = false;
            for (let y = minY; y <= maxY; y++) {
                const rowOff = y * CHUNK_SIZE;
                const yOff = y * P_STRIDE_Y;
                for (let u = 0; u < CHUNK_SIZE; u++) {
                    maskVert[rowOff + u] = null;
                    const lx = isX ? d : u, lz = isX ? u : d;
                    const id = padVox[yOff + (PAD + lz) * PW + (PAD + lx)];
                    if (id === 0 || id === BLOCK.CRAFTING_TABLE || id === BLOCK.FURNACE) continue;
                    if (LIQUID[id]) {
                        if (getVox(lx + face.dir[0], y, lz + face.dir[2]) === 0) {
                            const topY = getVox(lx, y + 1, lz) === 0 ? (y + 0.86) : (y + 1.0);
                            sampleFaceCorners(lx, y, lz, f, -1);
                            const sh = face.shade * 0.90;
                            const base = waterB.pos.length / 3;
                            const wx = startX + lx, wz = startZ + lz;
                            for (let c = 0; c < 4; c++) {
                                const cn = face.corners[c];
                                waterB.pos.push(wx + cn.pos[0], cn.pos[1] === 1 ? topY : y, wz + cn.pos[2]);
                                waterB.norm.push(face.dir[0], face.dir[1], face.dir[2]);
                                waterB.uv.push(cn.uv[0], cn.uv[1]);
                                waterB.col.push(0.235 * sh, 0.463 * sh, 0.549 * sh);
                                waterB.em.push(_cR[c], _cG[c], _cB[c]);
                                waterB.sky.push(_cS[c]);
                            }
                            waterB.idx.push(base, base+1, base+2, base, base+2, base+3);
                            rawQuads++; greedyQuads++;
                        }
                        continue;
                    }
                    if (!OPAQUE[id]) continue;
                    const nb = getVox(lx + face.dir[0], y, lz + face.dir[2]);
                    if (OPAQUE[nb] && nb !== BLOCK.CRAFTING_TABLE && nb !== BLOCK.FURNACE) continue;
                    if (IS_ORE[id] && ORE_TILE_U[id] >= 0) { emitOreQuad(lx, y, lz, f, id); continue; }
                    maskVert[rowOff + u] = computeSolidCell(lx, y, lz, f, id);
                    anyV = true; rawQuads++;
                }
            }
            if (anyV) {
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
                            if (cell.uniformAO && cell.bucket !== BUCKET_TURF_SIDE && cell.bucket !== BUCKET_SNOW_SIDE) {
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
                        for (let dv = 0; dv < h; dv++) for (let du = 0; du < w; du++) maskVert[(y + dv) * CHUNK_SIZE + (u + du)] = null;
                    }
                }
            }
        }
    }

    const res = {
        type: 'result',
        jobId: msg.jobId,
        cx, cz,
        meshVersion: msg.meshVersion,
        lightGrid, lightBorder, sky, blk,
        solid:    packBucket(buckets[BUCKET_SOLID]),
        ore:      packBucket(oreB),
        turfSide: packBucket(buckets[BUCKET_TURF_SIDE]),
        snowSide: packBucket(buckets[BUCKET_SNOW_SIDE]),
        snowTop:  packBucket(buckets[BUCKET_SNOW_TOP]),
        water:    packBucket(buckets[BUCKET_WATER]),
        logSide:  packBucket(buckets[BUCKET_LOG_SIDE]),
        logTop:   packBucket(buckets[BUCKET_LOG_TOP]),
        planks:   packBucket(buckets[BUCKET_PLANKS]),
        stationBlocks,
        rawQuads,
        greedyQuads
    };

    const xfer = [lightGrid.buffer, lightBorder.buffer, sky.buffer, blk.buffer];
    for (const k of ['solid', 'ore', 'turfSide', 'snowSide', 'snowTop', 'water', 'logSide', 'logTop', 'planks']) {
        const bk = res[k];
        if (bk) xfer.push(bk.pos.buffer, bk.norm.buffer, bk.uv.buffer, bk.col.buffer, bk.em.buffer, bk.sky.buffer, bk.idx.buffer);
    }
    self.postMessage(res, xfer);
}

self.onmessage = function(e) {
    const msg = e.data;
    if (msg.type === 'init') {
        CHUNK_SIZE = msg.CHUNK_SIZE;
        CHUNK_HEIGHT = msg.CHUNK_HEIGHT;
        SIZE_XZ = CHUNK_SIZE * CHUNK_SIZE;
        VOL = SIZE_XZ * CHUNK_HEIGHT;
        PAD = CHUNK_SIZE;
        PW = CHUNK_SIZE + PAD * 2;
        P_STRIDE_Y = PW * PW;
        P_VOL = P_STRIDE_Y * CHUNK_HEIGHT;
        B_W = CHUNK_SIZE + 2;
        B_STRIDE_Y = B_W * B_W;
        B_VOL = B_STRIDE_Y * CHUNK_HEIGHT;

        BLOCK = msg.BLOCK;
        OPAQUE = msg.OPAQUE;
        LIQUID = msg.LIQUID;
        LIGHT_EM = msg.LIGHT_EM;
        LIGHT_RGB = msg.LIGHT_RGB;
        IS_ORE = msg.IS_ORE;
        COLOR_RGB = msg.COLOR_RGB;
        SIDE_RGB = msg.SIDE_RGB;
        HAS_SIDE = msg.HAS_SIDE;
        ORE_TILE_U = msg.ORE_TILE_U;
        ORE_TILE_V = msg.ORE_TILE_V;

        skyBufA = new Uint8Array(P_VOL); skyBufB = new Uint8Array(P_VOL);
        rBufA = new Uint8Array(P_VOL);   rBufB = new Uint8Array(P_VOL);
        gBufA = new Uint8Array(P_VOL);   gBufB = new Uint8Array(P_VOL);
        bBufA = new Uint8Array(P_VOL);   bBufB = new Uint8Array(P_VOL);
        rSelf = new Uint8Array(P_VOL);   gSelf = new Uint8Array(P_VOL); bSelf = new Uint8Array(P_VOL);
    } else if (msg.type === 'mesh') {
        runMeshJob(msg);
    }
};`;
}

class MeshWorkerPool {
    constructor() {
        this.workers = [];
        this.inFlight = [];
        this.callbacks = new Map();
        this.nextJobId = 1;
        this.ready = false;
        this._init();
    }

    _init() {
        if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') return;
        try {
            const ORE_TILE_INDEX = {
                [BLOCK.COPPER_ORE]: [0,0], [BLOCK.SURFACE_COPPER]: [0,0], [BLOCK.IRON_ORE]: [1,0], [BLOCK.TIN_ORE]: [2,0], [BLOCK.ZINC_ORE]: [3,0],
                [BLOCK.BISMUTH_ORE]: [0,1], [BLOCK.GOLD_SILVER_ORE]: [1,1], [BLOCK.COAL_ORE]: [2,1], [BLOCK.BITUMINOUS_ORE]: [3,1],
                [BLOCK.QUARTZ_ORE]: [0,2], [BLOCK.OBSIDIAN]: [1,2], [BLOCK.FLINT_ROCK]: [2,2], [BLOCK.MALACHITE_ORE]: [3,2],
                [BLOCK.GALENA_ORE]: [0,3], [BLOCK.HALITE_ORE]: [1,3], [BLOCK.SULFUR_ORE]: [2,3], [BLOCK.SALTPETER_ORE]: [3,3],
                [BLOCK.GOLD_ORE]: [0,4], [BLOCK.SILVER_ORE]: [1,4], [BLOCK.GEM_ORE]: [2,4]
            };
            const OPAQUE = new Uint8Array(256);
            const LIQUID = new Uint8Array(256);
            const LIGHT_EM = new Uint8Array(256);
            const LIGHT_RGB = new Uint8Array(256 * 3);
            const IS_ORE = new Uint8Array(256);
            const COLOR_RGB = new Float32Array(256 * 3);
            const SIDE_RGB = new Float32Array(256 * 3);
            const HAS_SIDE = new Uint8Array(256);
            const ORE_TILE_U = new Int8Array(256).fill(-1);
            const ORE_TILE_V = new Int8Array(256).fill(-1);

            for (const key in BLOCK_DEFS) {
                const id = Number(key);
                if (isNaN(id) || id < 0 || id >= 256) continue;
                const d = BLOCK_DEFS[id];
                if (!d) continue;
                if (d.opaque) OPAQUE[id] = 1;
                if (d.liquid) LIQUID[id] = 1;
                if (d.light > 0) LIGHT_EM[id] = d.light;
                const rgb = getBlockLightEmissionRGB(id);
                LIGHT_RGB[id * 3] = rgb[0];
                LIGHT_RGB[id * 3 + 1] = rgb[1];
                LIGHT_RGB[id * 3 + 2] = rgb[2];
                if (d.isOre) IS_ORE[id] = 1;
                const c = d.color || 0;
                COLOR_RGB[id*3] = ((c >> 16) & 255) / 255;
                COLOR_RGB[id*3+1] = ((c >> 8) & 255) / 255;
                COLOR_RGB[id*3+2] = (c & 255) / 255;
                if (d.sideColor !== undefined) {
                    HAS_SIDE[id] = 1;
                    const sc = d.sideColor;
                    SIDE_RGB[id*3] = ((sc >> 16) & 255) / 255;
                    SIDE_RGB[id*3+1] = ((sc >> 8) & 255) / 255;
                    SIDE_RGB[id*3+2] = (sc & 255) / 255;
                }
                if (ORE_TILE_INDEX[id]) {
                    ORE_TILE_U[id] = ORE_TILE_INDEX[id][0];
                    ORE_TILE_V[id] = ORE_TILE_INDEX[id][1];
                }
            }

            const blob = new Blob([buildWorkerSource()], { type: 'application/javascript' });
            const blobUrl = URL.createObjectURL(blob);
            const count = Math.min(4, Math.max(2, ((navigator && navigator.hardwareConcurrency) || 4) - 1));

            for (let i = 0; i < count; i++) {
                const w = new Worker(blobUrl);
                this.workers.push(w);
                this.inFlight.push(0);
                const wIdx = i;
                w.onmessage = (e) => {
                    const msg = e.data;
                    if (msg && msg.type === 'result') {
                        this.inFlight[wIdx] = Math.max(0, this.inFlight[wIdx] - 1);
                        const cb = this.callbacks.get(msg.jobId);
                        if (cb) {
                            this.callbacks.delete(msg.jobId);
                            cb(msg);
                        }
                    }
                };
                w.onerror = () => {
                    this.ready = false;
                };
                w.postMessage({
                    type: 'init',
                    CHUNK_SIZE, CHUNK_HEIGHT, BLOCK,
                    OPAQUE, LIQUID, LIGHT_EM, LIGHT_RGB, IS_ORE, COLOR_RGB, SIDE_RGB, HAS_SIDE, ORE_TILE_U, ORE_TILE_V
                });
            }
            this.ready = this.workers.length > 0;
        } catch (err) {
            this.ready = false;
        }
    }

    enqueueChunk(chunk, world, callback) {
        if (!this.ready || this.workers.length === 0) return false;
        const { cx, cz, voxels, colInfos } = chunk;
        const startX = cx * CHUNK_SIZE, startZ = cz * CHUNK_SIZE;
        const PAD = CHUNK_SIZE;
        const PW = CHUNK_SIZE + PAD * 2;
        const P_STRIDE_Y = PW * PW;
        const SIZE_XZ = CHUNK_SIZE * CHUNK_SIZE;

        // Pack 48x128x48 (+1 chunk neighbor padding) voxel volume for seam-free CA lighting & AO
        const padVox = new Uint8Array(P_STRIDE_Y * CHUNK_HEIGHT);
        let maxSolidY = 1;
        for (let dcz = -1; dcz <= 1; dcz++) {
            for (let dcx = -1; dcx <= 1; dcx++) {
                const nch = (dcx === 0 && dcz === 0)
                    ? chunk
                    : (world && world.chunks ? world.chunks.get(`${cx + dcx},${cz + dcz}`) : null);
                const ox = (dcx + 1) * CHUNK_SIZE;
                const oz = (dcz + 1) * CHUNK_SIZE;

                if (nch && nch.voxels) {
                    const nv = nch.voxels;
                    for (let y = 0; y < CHUNK_HEIGHT; y++) {
                        const pyOff = y * P_STRIDE_Y;
                        const nyOff = y * SIZE_XZ;
                        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
                            const pzOff = pyOff + (oz + lz) * PW + ox;
                            const nzOff = nyOff + lz * CHUNK_SIZE;
                            for (let lx = 0; lx < CHUNK_SIZE; lx++) {
                                const id = nv[nzOff + lx];
                                padVox[pzOff + lx] = id;
                                if (id !== 0 && y > maxSolidY) maxSolidY = y;
                            }
                        }
                    }
                } else {
                    for (let y = 0; y < CHUNK_HEIGHT; y++) {
                        const pyOff = y * P_STRIDE_Y;
                        const nyOff = y * SIZE_XZ;
                        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
                            const clz = dcz < 0 ? 0 : (dcz > 0 ? CHUNK_SIZE - 1 : lz);
                            const pzOff = pyOff + (oz + lz) * PW + ox;
                            for (let lx = 0; lx < CHUNK_SIZE; lx++) {
                                const clx = dcx < 0 ? 0 : (dcx > 0 ? CHUNK_SIZE - 1 : lx);
                                const id = voxels[nyOff + clz * CHUNK_SIZE + clx];
                                padVox[pzOff + lx] = id;
                                if (id !== 0 && y > maxSolidY) maxSolidY = y;
                            }
                        }
                    }
                }
            }
        }

        const xfer = [padVox.buffer];

        let colTMC = null;
        if (colInfos) {
            colTMC = new Float32Array(CHUNK_SIZE * CHUNK_SIZE * 3);
            for (let i = 0; i < colInfos.length; i++) {
                const c = colInfos[i];
                if (c) { colTMC[i*3] = c.T || 0.5; colTMC[i*3+1] = c.M || 0.5; colTMC[i*3+2] = c.C || 0; }
            }
            xfer.push(colTMC.buffer);
        }

        // Gather dynamic structure lights across the full 3x3 padded region: [px, ly, pz, r, g, b]
        const dynArr = [];
        if (world && world.structures) {
            const minWX = startX - PAD;
            const maxWX = startX + CHUNK_SIZE + PAD - 1;
            const minWZ = startZ - PAD;
            const maxWZ = startZ + CHUNK_SIZE + PAD - 1;
            for (let i = 0; i < world.structures.length; i++) {
                const s = world.structures[i];
                const rgb = getStructureLightRGB(s);
                if (!rgb) continue;
                const sx = Math.floor(s.wx !== undefined ? s.wx : (s.pos ? s.pos.x : 0));
                const sz = Math.floor(s.wz !== undefined ? s.wz : (s.pos ? s.pos.z : 0));
                if (sx < minWX || sx > maxWX || sz < minWZ || sz > maxWZ) continue;
                const px = sx - minWX;
                const pz = sz - minWZ;
                const baseY = s.pos ? Math.floor(s.pos.y) : Math.floor(s.height || 34);
                const ly0 = Math.max(1, Math.min(CHUNK_HEIGHT - 2, baseY));
                const ly1 = Math.min(CHUNK_HEIGHT - 2, ly0 + 1);
                dynArr.push(px, ly0, pz, rgb[0], rgb[1], rgb[2]);
                if (ly1 !== ly0) dynArr.push(px, ly1, pz, rgb[0], rgb[1], rgb[2]);
            }
        }
        const dynamicLights = dynArr.length ? new Int16Array(dynArr) : null;
        if (dynamicLights) xfer.push(dynamicLights.buffer);

        const season = SEASONS[world.seasonIndex] || SEASONS[0];
        const gt = season.grassTint || { r: 0.45, g: 0.58, b: 0.32 };
        const seasonTint = [gt.r, gt.g, gt.b];

        // Pick least-busy worker
        let bestW = 0;
        for (let i = 1; i < this.inFlight.length; i++) {
            if (this.inFlight[i] < this.inFlight[bestW]) bestW = i;
        }
        const jobId = this.nextJobId++;
        this.inFlight[bestW]++;
        this.callbacks.set(jobId, callback);
        chunk._meshVersion = (chunk._meshVersion || 0) + 1;

        this.workers[bestW].postMessage({
            type: 'mesh',
            jobId,
            cx, cz,
            meshVersion: chunk._meshVersion,
            padVox,
            maxSolidY,
            colTMC,
            seasonTint,
            dynamicLights
        }, xfer);
        return true;
    }
}

let _poolInstance = null;
function getMeshWorkerPool() {
    if (!_poolInstance) _poolInstance = new MeshWorkerPool();
    return _poolInstance;
}

    Object.assign(window.AE, { getMeshWorkerPool, _buildMeshWorkerSource: buildWorkerSource });
})();
