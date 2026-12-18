// Module: src/world/lighting.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.11 — 3-Channel Integer Cellular Automata Global Illumination
// Pure integer 3D ping-pong CA flood-fill inspired by Xima Sandbox:
//   - Emission RGB (R, G, B: 4 bits each, 0..15)
//   - Skylight (S: 4 bits, 0..15; unobstructed -Y stays 15, horizontal/up/shaded -1)
//   - Packed into Uint16Array: (R) | (G << 4) | (B << 8) | (S << 12)
//   - Full +1 chunk (16-voxel) neighbor padding eliminates chunk-border seams.
// ============================================================================

const { CHUNK_SIZE } = window.AE;
const {
    CHUNK_HEIGHT, BLOCK, voxelIdx,
    isOpaqueBlock, isLiquidBlock,
    getBlockLightEmissionRGB, getStructureLightRGB,
    packLight16, unpackLightR, unpackLightG, unpackLightB, unpackLightS
} = window.AE;

const SIZE_XZ = CHUNK_SIZE * CHUNK_SIZE;
const VOL = SIZE_XZ * CHUNK_HEIGHT;

const PAD = CHUNK_SIZE; // +1 full chunk neighbor padding (16 voxels on each side)
const PW = CHUNK_SIZE + PAD * 2; // 48
const P_STRIDE_Y = PW * PW;      // 2304
const P_VOL = P_STRIDE_Y * CHUNK_HEIGHT; // 294,912

const B_W = CHUNK_SIZE + 2; // 18 (1-voxel border around chunk for smooth 4-corner vertex sampling)
const B_STRIDE_Y = B_W * B_W; // 324
const B_VOL = B_STRIDE_Y * CHUNK_HEIGHT;

// Reusable scratch buffers (zero GC churn on repeated chunk lighting updates)
const padVox = new Uint8Array(P_VOL);
const skyBufA = new Uint8Array(P_VOL);
const skyBufB = new Uint8Array(P_VOL);
const rBufA = new Uint8Array(P_VOL);
const rBufB = new Uint8Array(P_VOL);
const gBufA = new Uint8Array(P_VOL);
const gBufB = new Uint8Array(P_VOL);
const bBufA = new Uint8Array(P_VOL);
const bBufB = new Uint8Array(P_VOL);
const rSelf = new Uint8Array(P_VOL);
const gSelf = new Uint8Array(P_VOL);
const bSelf = new Uint8Array(P_VOL);

function lightBorderIdx(lx, y, lz) {
    return y * B_STRIDE_Y + (lz + 1) * B_W + (lx + 1);
}

/**
 * Compute 3-channel RGB emission + Skylight using pure integer ping-pong
 * Cellular Automata across a +1-chunk padded 3x3 neighborhood.
 */
function computeChunkLighting(chunk, world) {
    if (!chunk.lightGrid) chunk.lightGrid = new Uint16Array(VOL);
    if (!chunk.lightBorder) chunk.lightBorder = new Uint16Array(B_VOL);
    if (!chunk.skyLight) chunk.skyLight = new Uint8Array(VOL);
    if (!chunk.blockLight) chunk.blockLight = new Uint8Array(VOL);

    const { cx, cz, voxels } = chunk;
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;

    // 1. Assemble 3x3 padded voxel grid (48 x 128 x 48)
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
                            if (id !== BLOCK.AIR && y > maxSolidY) maxSolidY = y;
                        }
                    }
                }
            } else {
                // Clamp edge column from center chunk when neighbor is not yet loaded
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
                            if (id !== BLOCK.AIR && y > maxSolidY) maxSolidY = y;
                        }
                    }
                }
            }
        }
    }

    const activeTopY = Math.min(CHUNK_HEIGHT - 1, maxSolidY + 2);

    // 2. Top-down direct skylight column pass + emissive block seeding
    let skyNeedsCA = false;
    let hasEmission = false;
    let eMinX = PW - 1, eMaxX = 0, eMinY = CHUNK_HEIGHT - 1, eMaxY = 0, eMinZ = PW - 1, eMaxZ = 0;

    rBufA.fill(0);
    gBufA.fill(0);
    bBufA.fill(0);
    rSelf.fill(0);
    gSelf.fill(0);
    bSelf.fill(0);

    for (let z = 0; z < PW; z++) {
        for (let x = 0; x < PW; x++) {
            const xzOff = z * PW + x;
            // Open air above activeTopY is guaranteed skylight = 15
            for (let y = CHUNK_HEIGHT - 1; y > activeTopY; y--) {
                skyBufA[y * P_STRIDE_Y + xzOff] = 15;
            }
            let sun = 15;
            for (let y = activeTopY; y >= 0; y--) {
                const idx = y * P_STRIDE_Y + xzOff;
                const id = padVox[idx];
                if (isOpaqueBlock(id)) {
                    sun = 0;
                    skyBufA[idx] = 0;
                } else {
                    if (isLiquidBlock(id) && sun > 0) sun = sun > 1 ? sun - 1 : 0;
                    skyBufA[idx] = sun;
                    if (sun < 15) skyNeedsCA = true;
                }
                const rgb = getBlockLightEmissionRGB(id);
                if (rgb[0] > 0 || rgb[1] > 0 || rgb[2] > 0) {
                    rSelf[idx] = rgb[0]; gSelf[idx] = rgb[1]; bSelf[idx] = rgb[2];
                    rBufA[idx] = rgb[0]; gBufA[idx] = rgb[1]; bBufA[idx] = rgb[2];
                    hasEmission = true;
                    if (x < eMinX) eMinX = x; if (x > eMaxX) eMaxX = x;
                    if (y < eMinY) eMinY = y; if (y > eMaxY) eMaxY = y;
                    if (z < eMinZ) eMinZ = z; if (z > eMaxZ) eMaxZ = z;
                }
            }
        }
    }

    // Seed dynamic structure lights (torches, campfires, lanterns, bloomeries, lit firepits) across 3x3 region
    if (world && world.structures) {
        const minWX = startX - PAD;
        const maxWX = startX + CHUNK_SIZE + PAD - 1;
        const minWZ = startZ - PAD;
        const maxWZ = startZ + CHUNK_SIZE + PAD - 1;
        for (let i = 0; i < world.structures.length; i++) {
            const st = world.structures[i];
            const rgb = getStructureLightRGB(st);
            if (!rgb) continue;
            const sx = Math.floor(st.wx !== undefined ? st.wx : (st.pos ? st.pos.x : 0));
            const sz = Math.floor(st.wz !== undefined ? st.wz : (st.pos ? st.pos.z : 0));
            if (sx < minWX || sx > maxWX || sz < minWZ || sz > maxWZ) continue;
            const px = sx - minWX;
            const pz = sz - minWZ;
            const baseY = st.pos ? Math.floor(st.pos.y) : Math.floor(st.height || 34);
            const ly0 = Math.max(1, Math.min(CHUNK_HEIGHT - 2, baseY));
            const ly1 = Math.min(CHUNK_HEIGHT - 2, ly0 + 1);
            for (let y = ly0; y <= ly1; y++) {
                const idx = y * P_STRIDE_Y + pz * PW + px;
                if (rgb[0] > rSelf[idx]) { rSelf[idx] = rgb[0]; rBufA[idx] = rgb[0]; }
                if (rgb[1] > gSelf[idx]) { gSelf[idx] = rgb[1]; gBufA[idx] = rgb[1]; }
                if (rgb[2] > bSelf[idx]) { bSelf[idx] = rgb[2]; bBufA[idx] = rgb[2]; }
                hasEmission = true;
                if (px < eMinX) eMinX = px; if (px > eMaxX) eMaxX = px;
                if (y < eMinY) eMinY = y;   if (y > eMaxY) eMaxY = y;
                if (pz < eMinZ) eMinZ = pz; if (pz > eMaxZ) eMaxZ = pz;
            }
        }
    }

    // 3. Ping-Pong Cellular Automata for Skylight (up to 15 passes, early-exit on convergence)
    let skyRead = skyBufA;
    let skyWrite = skyBufB;
    if (skyNeedsCA) {
        const skyMaxY = Math.min(CHUNK_HEIGHT - 2, activeTopY);
        // Copy boundary shell once so reads at edges are valid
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
                        if (isOpaqueBlock(id)) {
                            skyWrite[i] = 0;
                            continue;
                        }
                        const cur = skyRead[i];
                        if (cur === 15) {
                            skyWrite[i] = 15;
                            continue;
                        }
                        const up = skyRead[i + P_STRIDE_Y];
                        // Straight downward (-Y) from 15 stays 15 through air/transparent; shaded or liquid subtracts 1
                        const fromUp = (up === 15 && !isLiquidBlock(id)) ? 15 : (up > 0 ? up - 1 : 0);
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

    // 4. Ping-Pong Cellular Automata for 3-Channel Emission RGB (tight expanding bbox, up to 15 passes)
    let rRead = rBufA, rWrite = rBufB;
    let gRead = gBufA, gWrite = gBufB;
    let bRead = bBufA, bWrite = bBufB;
    if (hasEmission) {
        rWrite.fill(0);
        gWrite.fill(0);
        bWrite.fill(0);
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
                        if (isOpaqueBlock(id)) {
                            rWrite[i] = rSelf[i];
                            gWrite[i] = gSelf[i];
                            bWrite[i] = bSelf[i];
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

    // 5. Pack center chunk into Uint16Array lightGrid + 1-voxel padded lightBorder + legacy skyLight/blockLight
    const lightGrid = chunk.lightGrid;
    const lightBorder = chunk.lightBorder;
    const skyOut = chunk.skyLight;
    const blkOut = chunk.blockLight;

    for (let y = 0; y < CHUNK_HEIGHT; y++) {
        const pyOff = y * P_STRIDE_Y;
        const byOff = y * B_STRIDE_Y;
        const cyOff = y * SIZE_XZ;
        for (let bz = -1; bz <= CHUNK_SIZE; bz++) {
            const pz = PAD + bz;
            const pRow = pyOff + pz * PW;
            const bRow = byOff + (bz + 1) * B_W;
            const inZ = bz >= 0 && bz < CHUNK_SIZE;
            for (let bx = -1; bx <= CHUNK_SIZE; bx++) {
                const pi = pRow + (PAD + bx);
                const r = rRead[pi];
                const g = gRead[pi];
                const b = bRead[pi];
                const s = skyRead[pi];
                const packed = packLight16(r, g, b, s);
                lightBorder[bRow + (bx + 1)] = packed;
                if (inZ && bx >= 0 && bx < CHUNK_SIZE) {
                    const ci = cyOff + bz * CHUNK_SIZE + bx;
                    lightGrid[ci] = packed;
                    skyOut[ci] = s;
                    blkOut[ci] = r >= g ? (r >= b ? r : b) : (g >= b ? g : b);
                }
            }
        }
    }
}

function getVoxelLightLevel(world, wx, wy, wz) {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const iz = Math.floor(wz);
    if (iy >= CHUNK_HEIGHT) return { sky: 15, block: 0, r: 0, g: 0, b: 0 };
    if (iy < 0) return { sky: 0, block: 0, r: 0, g: 0, b: 0 };
    const cx = Math.floor(ix / CHUNK_SIZE);
    const cz = Math.floor(iz / CHUNK_SIZE);
    const ch = world.chunks.get(`${cx},${cz}`);
    if (!ch) return { sky: 15, block: 0, r: 0, g: 0, b: 0 };
    const idx = voxelIdx(ix - cx * CHUNK_SIZE, iy, iz - cz * CHUNK_SIZE);
    if (ch.lightGrid) {
        const v = ch.lightGrid[idx];
        const r = unpackLightR(v);
        const g = unpackLightG(v);
        const b = unpackLightB(v);
        const s = unpackLightS(v);
        return { sky: s, block: Math.max(r, g, b), r, g, b };
    }
    if (!ch.skyLight) return { sky: 15, block: 0, r: 0, g: 0, b: 0 };
    const blk = ch.blockLight ? ch.blockLight[idx] : 0;
    return { sky: ch.skyLight[idx], block: blk, r: blk, g: Math.round(blk * 0.72), b: Math.round(blk * 0.35) };
}

    Object.assign(window.AE, { computeChunkLighting, getVoxelLightLevel, lightBorderIdx });
})();
