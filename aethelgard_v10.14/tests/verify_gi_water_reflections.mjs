import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

// Minimal THREE stub for headless Node verification of lighting + mesher + worker parity
class Vec3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
}
class Color {
    constructor(hex = 0xffffff) { this.r = 1; this.g = 1; this.b = 1; if (typeof hex === 'number') this.setHex(hex); }
    setHex(hex) { this.r = ((hex >> 16) & 255) / 255; this.g = ((hex >> 8) & 255) / 255; this.b = (hex & 255) / 255; return this; }
    lerp(c, a) { this.r += (c.r - this.r) * a; this.g += (c.g - this.g) * a; this.b += (c.b - this.b) * a; return this; }
    offsetHSL(dh, ds, dl) { this.r = Math.max(0, Math.min(1, this.r + dl)); this.g = Math.max(0, Math.min(1, this.g + dl)); this.b = Math.max(0, Math.min(1, this.b + dl)); return this; }
}
class BufferAttribute {
    constructor(array, itemSize) { this.array = array; this.itemSize = itemSize; this.count = array.length / itemSize; }
}
class Float32BufferAttribute extends BufferAttribute {
    constructor(arr, itemSize) { super(new Float32Array(arr), itemSize); }
}
class BufferGeometry {
    constructor() { this.attributes = {}; this.index = null; }
    setAttribute(name, attr) { this.attributes[name] = attr; }
    setIndex(idx) { this.index = idx; }
    computeBoundingSphere() {}
}

const sandbox = {
    window: { AE: {} },
    THREE: { Color, Vector3: Vec3, BufferGeometry, BufferAttribute, Float32BufferAttribute },
    Math, Int16Array, Int32Array, Uint8Array, Uint16Array, Uint32Array, Float32Array, Int8Array, Set, Map, console
};
vm.createContext(sandbox);

for (const file of [
    'src/config/constants.js',
    'src/world/voxels.js',
    'src/world/lighting.js',
    'src/world/mesher.js',
    'src/world/meshWorkerPool.js'
]) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file });
}

const AE = sandbox.window.AE;
const {
    CHUNK_SIZE, CHUNK_HEIGHT, BLOCK, BLOCK_DEFS, voxelIdx,
    computeChunkLighting, getVoxelLightLevel, lightBorderIdx,
    buildChunkGeometry, makeBufferGeoFromTyped,
    packLight16, unpackLightR, unpackLightG, unpackLightB, unpackLightS,
    getBlockLightEmissionRGB, _buildMeshWorkerSource
} = AE;

// 1. Test 16-bit light packing/unpacking
{
    const packed = packLight16(15, 10, 4, 13);
    assert.equal(unpackLightR(packed), 15);
    assert.equal(unpackLightG(packed), 10);
    assert.equal(unpackLightB(packed), 4);
    assert.equal(unpackLightS(packed), 13);
    console.log('1. 16-bit (R,G,B,S) packing/unpacking PASSED');
}

// Helper to create flat chunk with solid stone floor at y=0..20
function makeFlatChunk(cx, cz, floorY = 20) {
    const voxels = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
    for (let y = 0; y <= floorY; y++) {
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
            for (let lx = 0; lx < CHUNK_SIZE; lx++) {
                voxels[voxelIdx(lx, y, lz)] = y === floorY ? BLOCK.GRASS : BLOCK.STONE;
            }
        }
    }
    return { cx, cz, voxels, colInfos: null };
}

// 2. Test Skylight vertical -Y preservation (stays 15) vs horizontal/cave falloff (-1 per step)
{
    const ch = makeFlatChunk(0, 0, 20);
    // Build a stone roof at y=30 over lx=4..12, lz=4..12 (leaving cave air at y=21..29)
    for (let lx = 4; lx <= 12; lx++) {
        for (let lz = 4; lz <= 12; lz++) {
            ch.voxels[voxelIdx(lx, 30, lz)] = BLOCK.STONE;
        }
    }
    const world = { chunks: new Map([['0,0', ch]]), structures: [], seasonIndex: 0 };
    computeChunkLighting(ch, world);

    // Open sky column at (1, y, 1) must stay 15 straight down to y=21
    assert.equal(unpackLightS(ch.lightGrid[voxelIdx(1, 60, 1)]), 15);
    assert.equal(unpackLightS(ch.lightGrid[voxelIdx(1, 21, 1)]), 15);

    // Under overhang at lx=4 (1 step inside from lx=3 where sky=15) -> must be 14
    assert.equal(unpackLightS(ch.lightGrid[voxelIdx(4, 25, 8)]), 14);
    // 2 steps inside (lx=5) -> 13; center of 9x9 overhang (lx=8, 5 steps from edge) -> 10
    assert.equal(unpackLightS(ch.lightGrid[voxelIdx(5, 25, 8)]), 13);
    assert.equal(unpackLightS(ch.lightGrid[voxelIdx(8, 25, 8)]), 10);

    // Unlit foliage / wood must NOT emit any light
    assert.deepEqual(Array.from(getBlockLightEmissionRGB(BLOCK.OAK_LOG)), [0, 0, 0]);
    assert.deepEqual(Array.from(getBlockLightEmissionRGB(BLOCK.GRASS)), [0, 0, 0]);
    assert.equal(unpackLightR(ch.lightGrid[voxelIdx(8, 25, 8)]), 0);
    console.log('2. Skylight -Y preservation, overhang falloff & zero foliage glow PASSED');
}

// 3. Test 3-Channel RGB Emission Propagation (Magma warm vs Crystal cool) & Zero Chunk-Border Seams
{
    const ch0 = makeFlatChunk(0, 0, 20);
    const ch1 = makeFlatChunk(1, 0, 20);
    // Seal both chunks with a cave roof at y=30 so skylight is 0 inside
    for (const ch of [ch0, ch1]) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
            for (let lz = 0; lz < CHUNK_SIZE; lz++) {
                ch.voxels[voxelIdx(lx, 30, lz)] = BLOCK.STONE;
            }
        }
    }
    // Place a Magma Rock ([15, 7, 2]) at (15, 21, 8) right on the border of chunk (0,0)
    ch0.voxels[voxelIdx(15, 21, 8)] = BLOCK.MAGMA_ROCK;
    // Place a Crystal Cluster ([8, 12, 14]) inside chunk (1,0) at (5, 21, 8)
    ch1.voxels[voxelIdx(5, 21, 8)] = BLOCK.CRYSTAL_CLUSTER;
    // Place a Torch structure ([15, 10, 4]) right at world x=16, z=3 (chunk 1 border)
    const torch = { type: 'torch_post', wx: 16, wz: 3, pos: { x: 16.5, y: 21, z: 3.5 }, fuel: 300 };

    const world = {
        chunks: new Map([['0,0', ch0], ['1,0', ch1]]),
        structures: [torch],
        seasonIndex: 0
    };

    computeChunkLighting(ch0, world);
    computeChunkLighting(ch1, world);

    // Verify magma color propagation across border into chunk (1,0) at lx=0 (1 step east of 15)
    const atBorderEast = ch1.lightGrid[voxelIdx(0, 21, 8)];
    assert.equal(unpackLightR(atBorderEast), 14, 'Magma R should be 14 at +1X across chunk border');
    assert.equal(unpackLightG(atBorderEast), 7, 'Crystal G=12 at dist 5 -> 7, Magma G=7 at dist 1 -> 6, max=7');
    assert.equal(unpackLightB(atBorderEast), 9, 'Crystal B=14 at dist 5 -> 9');

    // Verify ZERO chunk-border seam: ch0.lightBorder(16, y, lz) === ch1.lightGrid(0, y, lz) for all y, lz
    for (let y = 20; y <= 31; y++) {
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
            const b0 = ch0.lightBorder[lightBorderIdx(16, y, lz)];
            const g1 = ch1.lightGrid[voxelIdx(0, y, lz)];
            assert.equal(b0, g1, `Seam mismatch at (16,${y},${lz}): ch0.border=${b0} vs ch1.grid=${g1}`);

            const b1 = ch1.lightBorder[lightBorderIdx(-1, y, lz)];
            const g0 = ch0.lightGrid[voxelIdx(15, y, lz)];
            assert.equal(b1, g0, `Seam mismatch at (-1,${y},${lz}): ch1.border=${b1} vs ch0.grid=${g0}`);
        }
    }
    console.log('3. 3-Channel RGB Emission & Zero Chunk-Border Seams PASSED');

    // 4. Verify Web Worker CA + Mesher runs cleanly and produces BIT-IDENTICAL lightGrid to lighting.js
    const workerSrc = _buildMeshWorkerSource();
    let postedResult = null;
    const workerScope = {
        self: {
            postMessage(res) { postedResult = res; }
        },
        Math, Int16Array, Int32Array, Uint8Array, Uint16Array, Uint32Array, Float32Array, Int8Array, Set, Map, console
    };
    vm.createContext(workerScope);
    vm.runInContext(workerSrc, workerScope, { filename: 'meshWorker.inline.js' });

    // Initialize worker tables
    const OPAQUE = new Uint8Array(256), LIQUID = new Uint8Array(256), LIGHT_EM = new Uint8Array(256);
    const LIGHT_RGB = new Uint8Array(256 * 3), IS_ORE = new Uint8Array(256), HAS_SIDE = new Uint8Array(256);
    const COLOR_RGB = new Float32Array(256 * 3), SIDE_RGB = new Float32Array(256 * 3);
    const ORE_TILE_U = new Int8Array(256).fill(-1), ORE_TILE_V = new Int8Array(256).fill(-1);
    for (const k in BLOCK_DEFS) {
        const id = Number(k), d = BLOCK_DEFS[id];
        if (!d) continue;
        if (d.opaque) OPAQUE[id] = 1;
        if (d.liquid) LIQUID[id] = 1;
        if (d.light > 0) LIGHT_EM[id] = d.light;
        const rgb = getBlockLightEmissionRGB(id);
        LIGHT_RGB[id*3] = rgb[0]; LIGHT_RGB[id*3+1] = rgb[1]; LIGHT_RGB[id*3+2] = rgb[2];
        const c = d.color || 0;
        COLOR_RGB[id*3] = ((c>>16)&255)/255; COLOR_RGB[id*3+1] = ((c>>8)&255)/255; COLOR_RGB[id*3+2] = (c&255)/255;
    }
    workerScope.self.onmessage({
        data: {
            type: 'init', CHUNK_SIZE, CHUNK_HEIGHT, BLOCK,
            OPAQUE, LIQUID, LIGHT_EM, LIGHT_RGB, IS_ORE, COLOR_RGB, SIDE_RGB, HAS_SIDE, ORE_TILE_U, ORE_TILE_V
        }
    });

    // Build 48x128x48 padVox for chunk (0,0) matching enqueueChunk
    const PAD = 16, PW = 48, P_STRIDE_Y = PW * PW, SIZE_XZ = 256;
    const padVox = new Uint8Array(P_STRIDE_Y * CHUNK_HEIGHT);
    for (let dcz = -1; dcz <= 1; dcz++) {
        for (let dcx = -1; dcx <= 1; dcx++) {
            const nch = world.chunks.get(`${dcx},${dcz}`);
            const ox = (dcx + 1) * 16, oz = (dcz + 1) * 16;
            for (let y = 0; y < CHUNK_HEIGHT; y++) {
                for (let lz = 0; lz < 16; lz++) {
                    for (let lx = 0; lx < 16; lx++) {
                        const clx = nch ? lx : (dcx < 0 ? 0 : (dcx > 0 ? 15 : lx));
                        const clz = nch ? lz : (dcz < 0 ? 0 : (dcz > 0 ? 15 : lz));
                        padVox[y * P_STRIDE_Y + (oz + lz) * PW + (ox + lx)] = (nch || ch0).voxels[voxelIdx(clx, y, clz)];
                    }
                }
            }
        }
    }
    // Torch at wx=16, wz=3 -> px = 16 - (-16) = 32, pz = 3 - (-16) = 19, ly=21,22
    const tRgb = AE.getStructureLightRGB(torch);
    const dynamicLights = new Int16Array([32, 21, 19, tRgb[0], tRgb[1], tRgb[2], 32, 22, 19, tRgb[0], tRgb[1], tRgb[2]]);
    workerScope.self.onmessage({
        data: {
            type: 'mesh', jobId: 1, cx: 0, cz: 0, meshVersion: 1,
            padVox, maxSolidY: 30, colTMC: null, seasonTint: [0.45, 0.58, 0.32], dynamicLights
        }
    });

    assert.ok(postedResult, 'Worker must post result');
    assert.equal(postedResult.lightGrid.length, ch0.lightGrid.length);
    for (let i = 0; i < ch0.lightGrid.length; i++) {
        assert.equal(postedResult.lightGrid[i], ch0.lightGrid[i], `Worker vs main-thread lightGrid mismatch at idx ${i}`);
    }
    assert.ok(postedResult.solid && postedResult.solid.em && postedResult.solid.sky, 'Worker solid bucket must include aEmissionRGB (em) and aSkylight (sky)');
    console.log('4. Web Worker CA GI & Main-Thread Bit-Exact Parity PASSED');

    // 5. Verify Greedy Meshing + Smooth 4-Corner Vertex Light Attributes
    const builtLit = buildChunkGeometry(ch0, world);
    const sGeo = builtLit.solidGeo;
    assert.ok(sGeo.attributes.aEmissionRGB, 'solidGeo must have aEmissionRGB attribute');
    assert.ok(sGeo.attributes.aSkylight, 'solidGeo must have aSkylight attribute');
    assert.equal(sGeo.attributes.aEmissionRGB.itemSize, 3);
    assert.equal(sGeo.attributes.aSkylight.itemSize, 1);

    // Check that a smooth light gradient exists (vertices with intermediate values between 0 and 1)
    let hasSmoothIntermediate = false;
    const emArr = sGeo.attributes.aEmissionRGB.array;
    for (let i = 0; i < emArr.length; i++) {
        if (emArr[i] > 0.05 && emArr[i] < 0.95) { hasSmoothIntermediate = true; break; }
    }
    assert.ok(hasSmoothIntermediate, 'Cave floor near magma/torch must have smooth intermediate vertex emission gradients');

    // Compare quad count on a flat sunlit uniform chunk (aggressive greedy merging) vs lit gradient cave
    const flatOpen = makeFlatChunk(5, 5, 20);
    const openWorld = { chunks: new Map([['5,5', flatOpen]]), structures: [], seasonIndex: 0 };
    computeChunkLighting(flatOpen, openWorld);
    const builtOpen = buildChunkGeometry(flatOpen, openWorld);
    const openQuads = builtOpen.solidGeo.index.length / 6;
    const litQuads = sGeo.index.length / 6;
    assert.ok(openQuads < 200, `Flat sunlit chunk should greedy-merge aggressively (got ${openQuads} quads)`);
    assert.ok(litQuads > openQuads, `Light-gradient cave should split quads to preserve crisp gradients (${litQuads} > ${openQuads})`);
    console.log(`5. Greedy Meshing & Smooth 4-Corner Vertex Lighting PASSED (flat sunlit: ${openQuads} quads, lit cave: ${litQuads} quads)`);
}

// 6. Verify Shader Calibration, Water Planar Reflections & Underwater Depth Fog wiring
{
    const chunksSrc = fs.readFileSync('src/world/chunks.js', 'utf8');
    const rendererSrc = fs.readFileSync('src/engine/renderer.js', 'utf8');
    const mainSrc = fs.readFileSync('src/main.js', 'utf8');

    assert.ok(chunksSrc.includes('attribute vec3 aEmissionRGB;'), 'Terrain shader declares aEmissionRGB');
    assert.ok(chunksSrc.includes('attribute float aSkylight;'), 'Terrain shader declares aSkylight');
    assert.ok(chunksSrc.includes('pow(skyRaw, 1.8)'), 'Terrain shader uses non-linear 1.8 curve');
    assert.ok(chunksSrc.includes('max(skyCurve * uwAtten, 0.06)'), 'Terrain shader keeps 0.06 ambient floor');
    assert.ok(chunksSrc.includes('uWaterReflMap') && chunksSrc.includes('uWaterReflMatrix'), 'Water shader samples planar reflection map');
    assert.ok(chunksSrc.includes('pow(1.0 - max(dot(N, V), 0.0), 3.0)'), 'Water shader uses Fresnel pow(..., 3.0)');

    assert.ok(rendererSrc.includes('window.innerWidth * 0.5'), 'Half-resolution water reflection render target');
    assert.ok(rendererSrc.includes('waterReflClipPlane'), 'Clipping plane prevents submerged geometry leaking into reflections');
    assert.ok(rendererSrc.includes('renderWaterReflection(world)'), 'Engine exposes renderWaterReflection');
    assert.ok(rendererSrc.includes('uUnderwaterDepth'), 'Underwater depth uniform attenuates skylight');
    assert.ok(mainSrc.includes('engine.renderWaterReflection(world)'), 'Main loop invokes renderWaterReflection before render');
    console.log('6. Shader Calibration, Planar Water Reflections & Underwater Depth Fog Wiring PASSED');
}

console.log('ALL 3-Channel Integer CA GI + Water Reflections tests PASSED!');
