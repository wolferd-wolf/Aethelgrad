// Module: src/world/chunks.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD — 3D Voxel Chunk Streaming, Dual-Channel Lighting, Custom Station
// Meshes & Instanced Flora (128-Height World)
// ============================================================================

const { CHUNK_SIZE, VIEW_CHUNK_RADIUS, UNLOAD_CHUNK_RADIUS, BIOMES, SEASONS } = window.AE;
const { CHUNK_HEIGHT, WATER_Y, BLOCK, voxelIdx, isSolidBlock } = window.AE;
const { fillChunkVoxels, getChunkPOI } = window.AE;
const { computeChunkLighting } = window.AE;
const { buildChunkGeometry } = window.AE;
const { hash2D } = window.AE;
const { spawnPOIMesh, disposeObject3D } = window.AE;

const sharedBoxGeo = new THREE.BoxGeometry(1, 1, 1);

// ============================================================================
// MINECRAFT-STYLE `tinted_cross` FOLIAGE MODEL (Two 45° Intersecting Planes)
// Explicit front-facing triangles on both sides + upward (0,1,0) normals so
// grass never renders pitch-black backfaces and matches terrain lighting cleanly!
// ============================================================================
function createMinecraftCrossGeo(width = 0.88, height = 1.0) {
    const g = new THREE.BufferGeometry();
    const pos = [];
    const nrm = [];
    const uvs = [];
    const r = width * 0.353553;

    const pushDoubleQuad = (ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz) => {
        pos.push(ax, ay, az,  bx, by, bz,  cx, cy, cz);
        pos.push(ax, ay, az,  cx, cy, cz,  dx, dy, dz);
        uvs.push(0, 0,  1, 0,  1, 1);
        uvs.push(0, 0,  1, 1,  0, 1);
        pos.push(ax, ay, az,  cx, cy, cz,  bx, by, bz);
        pos.push(ax, ay, az,  dx, dy, dz,  cx, cy, cz);
        uvs.push(0, 0,  1, 1,  1, 0);
        uvs.push(0, 0,  0, 1,  1, 1);
        for (let i = 0; i < 12; i++) nrm.push(0, 1, 0);
    };

    pushDoubleQuad(-r, 0, -r,   r, 0,  r,   r, height,  r,  -r, height, -r);
    pushDoubleQuad(-r, 0,  r,   r, 0, -r,   r, height, -r,  -r, height,  r);

    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
    return g;
}

const sharedGrass3DGeo     = createMinecraftCrossGeo(0.88, 0.85);
const sharedTallGrass3DGeo = createMinecraftCrossGeo(0.94, 1.55);
const sharedFern3DGeo      = createMinecraftCrossGeo(0.88, 0.85);
const sharedFlower3DGeo    = createMinecraftCrossGeo(0.76, 0.78);
const sharedReed3DGeo      = createMinecraftCrossGeo(0.90, 1.65);

// Smooth 2D world-space value noise & 2-octave FBM for natural organic foliage meadows/patches
function smoothFoliageNoise(x, z, seed) {
    const xi = Math.floor(x);
    const zi = Math.floor(z);
    const xf = x - xi;
    const zf = z - zi;
    const u = xf * xf * (3 - 2 * xf);
    const v = zf * zf * (3 - 2 * zf);
    const a = hash2D(xi, zi, seed);
    const b = hash2D(xi + 1, zi, seed);
    const c = hash2D(xi, zi + 1, seed);
    const d = hash2D(xi + 1, zi + 1, seed);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function foliagePatchFBM(wx, wz, scale, seed) {
    const n1 = smoothFoliageNoise(wx * scale, wz * scale, seed);
    const n2 = smoothFoliageNoise(wx * scale * 2.3 + 17.3, wz * scale * 2.3 - 11.7, seed + 37);
    return n1 * 0.68 + n2 * 0.32;
}
const dummyObj = new THREE.Object3D();
const _tmpCol = new THREE.Color();
const _ancLeafTint = new THREE.Color(0x2b4536);

let sharedMats = null;

function getSharedChunkMaterials(engine) {
    if (sharedMats) return sharedMats;
    const { textures, envUniforms } = engine;

    const clipPlanes = engine.caveClipPlane ? [engine.caveClipPlane] : [];
    const solidTerrainMat = new THREE.MeshStandardMaterial({
        map: textures.terrain,
        vertexColors: true,
        roughness: 0.90,
        metalness: 0.02,
        clippingPlanes: clipPlanes
    });
    const GI_VERT_DECL = `
                attribute vec3 aEmissionRGB;
                attribute float aSkylight;
                varying vec3 vEmissionRGB;
                varying float vSkylight;
    `;
    const GI_VERT_ASSIGN = `
                vEmissionRGB = aEmissionRGB;
                vSkylight = aSkylight;
    `;
    const GI_FRAG_DECL = `
                uniform vec3 uSkyTint;
                uniform float uUnderwaterDepth;
                varying vec3 vEmissionRGB;
                varying float vSkylight;
    `;
    const GI_LIGHTS_END = `
                #include <aomap_fragment>
                {
                    // PBR + PMREM IBL + 3-Channel Integer CA GI (balanced outdoors, dark caves, bloom-ready emissives)
                    float skyRaw = clamp(vSkylight, 0.0, 1.0);
                    float skyCurve = pow(skyRaw, 1.15);
                    float uwAtten = mix(1.0, 0.48, clamp(uUnderwaterDepth / 10.0, 0.0, 1.0));
                    float skyFloored = max(skyCurve * uwAtten, 0.06);
                    float sunGate = smoothstep(0.12, 0.58, skyRaw);
                    vec3 emCurve = pow(clamp(vEmissionRGB, 0.0, 1.0), vec3(1.45));
                    vec3 emissionColor = vec3(1.65, 1.48, 1.28);

                    reflectedLight.directDiffuse *= sunGate;
                    reflectedLight.directSpecular *= sunGate;
                    // Painterly cool-blue skylight bounce in shadowed faces
                    vec3 coolSkyBounce = mix(uSkyTint, vec3(0.42, 0.64, 0.94), 0.35);
                    reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * skyFloored
                        + diffuseColor.rgb * (skyFloored * 0.03 * mix(0.22, 1.0, clamp(uDaylight, 0.0, 1.0))) * coolSkyBounce;
                    reflectedLight.indirectSpecular *= skyFloored;
                    totalEmissiveRadiance += diffuseColor.rgb * (emCurve * emissionColor);
                }
    `;

    solidTerrainMat.onBeforeCompile = (shader) => {
        shader.uniforms.gGrass = { value: textures.gGrass };
        shader.uniforms.gSoil = { value: textures.gSoil };
        shader.uniforms.gSand = { value: textures.gSand };
        shader.uniforms.gRock = { value: textures.gRock };
        shader.uniforms.gCobble = { value: textures.gCobble };
        shader.uniforms.uTime = envUniforms.uTime;
        shader.uniforms.uWindDir = envUniforms.uWindDir;
        shader.uniforms.uCloudCover = envUniforms.uCloudCover || { value: 0.42 };
        shader.uniforms.uCloudOffset = envUniforms.uCloudOffset || { value: new THREE.Vector2(0, 0) };
        shader.uniforms.uDaylight = envUniforms.uDaylight || { value: 1.0 };
        shader.uniforms.uSunDir = envUniforms.uSunDir || { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() };
        shader.uniforms.uHeldLightPos = envUniforms.uHeldLightPos || { value: new THREE.Vector3(0, -999, 0) };
        shader.uniforms.uHeldLightIntensity = envUniforms.uHeldLightIntensity || { value: 0.0 };
        shader.uniforms.uCaveAmbient = envUniforms.uCaveAmbient || { value: 0.0 };
        shader.uniforms.uWetness = envUniforms.uWetness || { value: 0.0 };
        shader.uniforms.uSkyTint = envUniforms.uSkyTint || { value: new THREE.Color(0.85, 0.92, 1.0) };
        shader.uniforms.uSunDir = envUniforms.uSunDir || { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() };
        shader.uniforms.uUnderwaterDepth = envUniforms.uUnderwaterDepth || { value: 0.0 };
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `
                #include <common>
                ${GI_VERT_DECL}
                varying vec3 vTerrainWorldPos;
                varying vec3 vTerrainWorldNorm;
            `)
            .replace('#include <begin_vertex>', `
                #include <begin_vertex>
                ${GI_VERT_ASSIGN}
                vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
                vTerrainWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
            `);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `
                #include <common>
                ${GI_FRAG_DECL}
                uniform float uTime;
                uniform vec2 uWindDir;
                uniform float uCloudCover;
                uniform vec2 uCloudOffset;
                uniform float uDaylight;
                uniform vec3 uSunDir;
                uniform vec3 uHeldLightPos;
                uniform float uHeldLightIntensity;
                uniform sampler2D gGrass;
                uniform sampler2D gSoil;
                uniform sampler2D gSand;
                uniform sampler2D gRock;
                uniform sampler2D gCobble;
                uniform float uCaveAmbient;
                uniform float uWetness;
                varying vec3 vTerrainWorldPos;
                varying vec3 vTerrainWorldNorm;
                float terrainHash21(vec2 p) {
                    p = fract(p * vec2(123.34, 456.21));
                    p += dot(p, p + 45.32);
                    return fract(p.x * p.y);
                }
                float terrainVNoise(vec2 p) {
                    vec2 i = floor(p);
                    vec2 f = fract(p);
                    vec2 u = f * f * (3.0 - 2.0 * f);
                    return mix(
                        mix(terrainHash21(i), terrainHash21(i + vec2(1.0, 0.0)), u.x),
                        mix(terrainHash21(i + vec2(0.0, 1.0)), terrainHash21(i + vec2(1.0, 1.0)), u.x),
                        u.y
                    );
                }
            `)
            .replace('#include <map_fragment>', `
                #ifdef USE_MAP
                    vec3 an = abs(vTerrainWorldNorm);
                    vec2 worldPlane = an.y > 0.5
                        ? vTerrainWorldPos.xz
                        : (an.x > 0.5 ? vTerrainWorldPos.zy : vTerrainWorldPos.xy);

                    // Non-grid-aligned rotated coordinates for macro & medium organic variation
                    mat2 rotA = mat2(0.7986, -0.6018, 0.6018, 0.7986);
                    mat2 rotB = mat2(0.3907,  0.9205, -0.9205, 0.3907);
                    vec2 uvMacro = (rotA * worldPlane) * 0.13;
                    vec2 uvMid   = (rotB * worldPlane) * 0.37;

                    // sample every surface (keeps mip derivatives valid), then pick by tag
                    float surf = floor((vMapUv.x + 0.01) / 32.0);
                    vec2 artUv = worldPlane * 1.5; // world-anchored, so the tile never seams at block edges
                    // Anti-repeat: wobbly patches (crisp on the pixel grid) each use a shifted,
                    // turned or mirrored copy of the tile. Explicit gradients avoid mip seams.
                    vec2 px = floor(artUv * 32.0) / 32.0;
                    vec2 warp = vec2(terrainVNoise(px * 3.1), terrainVNoise(px * 3.1 + 7.7)) - 0.5;
                    vec2 patchId = floor(px * 1.3 + warp * 1.1);
                    float r1 = terrainHash21(patchId), r2 = terrainHash21(patchId + 19.19), r3 = terrainHash21(patchId + 41.7);
                    vec2 shift = floor(vec2(r1, r2) * 32.0) / 32.0;
                    vec2 gx = dFdx(artUv), gy = dFdy(artUv);
                    // sand ripples have a direction, so they are only shifted and mirrored
                    vec2 flip = vec2(r3 > 0.5 ? -1.0 : 1.0, 1.0);
                    vec4 sSand = textureGrad(gSand, artUv * flip + shift, gx * flip, gy * flip);
                    bool turn = fract(r3 * 7.0) > 0.5 && an.y > 0.5;  // never turn wall textures
                    vec2 tUv = (turn ? artUv.yx : artUv) * flip + shift;
                    vec2 tgx = (turn ? gx.yx : gx) * flip, tgy = (turn ? gy.yx : gy) * flip;
                    vec4 sGrass = textureGrad(gGrass, tUv, tgx, tgy), sSoil = textureGrad(gSoil, tUv, tgx, tgy);
                    vec4 sRock = textureGrad(gRock, tUv, tgx, tgy), sCobble = textureGrad(gCobble, tUv, tgx, tgy);
                    // grass side of a soil block and every wall use their own pattern
                    vec4 fineTex = surf < 0.5 ? sGrass : (surf < 1.5 ? sSoil : (surf < 2.5 ? sSand : (surf < 3.5 ? sRock : sCobble)));
                    vec4 midTex   = fineTex;
                    vec4 macroTex = texture2D(map, uvMacro);

                    float nMacro = terrainVNoise(worldPlane * 0.09);
                    float nMed   = terrainVNoise((rotA * worldPlane) * 0.27 + vec2(19.4, 7.1));
                    float nTuft  = terrainVNoise((rotB * worldPlane) * 0.85 + vec2(43.2, 29.8));
                    float organic = nMacro * 0.48 + nMed * 0.34 + nTuft * 0.18;

                    // Keep 32x32 pixel texture crisp while softly breaking macro tiling
                    vec3 texBlend = mix(fineTex.rgb, midTex.rgb, 0.32);
                    float macroMod = 0.88 + (macroTex.g - 0.5) * 0.20 + (organic - 0.5) * 0.22;

                    vec3 patchTint = mix(vec3(0.95, 1.02, 0.96), vec3(1.05, 1.00, 0.92), nMacro);
                    vec2 cloudDrift = vTerrainWorldPos.xz * 0.015 + uCloudOffset;
                    float c1 = terrainVNoise(cloudDrift);
                    float c2 = terrainVNoise(cloudDrift * 2.15 + vec2(13.7, -9.4));
                    float cloudDensity = c1 * 0.65 + c2 * 0.35;
                    float cloudThreshold = 1.0 - clamp(uCloudCover, 0.0, 0.95) * 0.68;
                    float cloudShadow = smoothstep(cloudThreshold, cloudThreshold + 0.24, cloudDensity);
                    float upMask = smoothstep(0.15, 0.72, vTerrainWorldNorm.y);
                    float sunExposure = 1.0 - cloudShadow * 0.20 * clamp(uDaylight, 0.0, 1.0) * upMask * step(0.1, uCloudCover);
                    float wetUp = smoothstep(0.30, 0.85, vTerrainWorldNorm.y) * clamp(uWetness, 0.0, 1.0);
                    float wetDarken = 1.0 - wetUp * 0.14;
                    diffuseColor.rgb *= texBlend * macroMod * patchTint * sunExposure * wetDarken;
                #endif
            `)
            .replace('#include <aomap_fragment>', GI_LIGHTS_END)
            .replace('#include <emissivemap_fragment>', `
                #include <emissivemap_fragment>
                {
                    // Dynamic held torch light (static placed torches/lava/crystals handled by 3-channel CA GI)
                    float darkWeight = clamp(1.0 - uDaylight * 0.82 * clamp(vSkylight, 0.0, 1.0) + uCaveAmbient * 1.2, 0.12, 1.0);
                    if (uHeldLightIntensity > 0.01) {
                        vec3 toL = uHeldLightPos - vTerrainWorldPos;
                        float dL = length(toL);
                        float att = clamp(1.0 - dL / 13.5, 0.0, 1.0);
                        float ndotl = 0.28 + 0.72 * max(0.0, dot(vTerrainWorldNorm, toL / max(dL, 0.001)));
                        vec3 warmTint = vec3(1.05, 0.68, 0.34);
                        vec3 heldTorch = warmTint * (att * att * att * uHeldLightIntensity * ndotl * 0.62 * darkWeight);
                        totalEmissiveRadiance += heldTorch * diffuseColor.rgb;
                    }
                    // Subtle subterranean eye-adaptation fill so unlit cave walls stay readable in FP mode
                    if (uCaveAmbient > 0.005) {
                        float dirShade = 0.68 + 0.22 * vTerrainWorldNorm.y + 0.10 * abs(vTerrainWorldNorm.x);
                        totalEmissiveRadiance += diffuseColor.rgb * (0.28 * uCaveAmbient * dirShade);
                    }
                    // Subtle wet rain-sheen specular glint on rain-soaked outdoor surfaces
                    if (uWetness > 0.02 && vTerrainWorldNorm.y > 0.35 && vSkylight > 0.65) {
                        vec3 viewW = normalize(cameraPosition - vTerrainWorldPos);
                        vec3 halfW = normalize(viewW + normalize(vec3(0.32, 0.88, 0.34)));
                        float wetSpec = pow(max(0.0, dot(vTerrainWorldNorm, halfW)), 16.0);
                        float wetMask = smoothstep(0.35, 0.85, vTerrainWorldNorm.y) * clamp(uWetness, 0.0, 1.0);
                        totalEmissiveRadiance += vec3(0.68, 0.80, 0.92) * (wetSpec * wetMask * 0.24);
                    }
                }
            `)
            .replace('#include <fog_fragment>', `
                #ifdef USE_FOG
                    vec3 vViewDirFog = normalize(vTerrainWorldPos - cameraPosition);
                    float sunScatter = pow(max(dot(vViewDirFog, normalize(uSunDir)), 0.0), 5.0);
                    vec3 sunHazeCol = mix(fogColor, vec3(1.0, 0.84, 0.60), clamp(sunScatter * 0.58 * uDaylight, 0.0, 0.65));
                    float fogDist = length(vTerrainWorldPos - cameraPosition);
                    float fogAmt = 1.0 - exp(-fogDensity * fogDensity * fogDist * fogDist);
                    // Keep nearby foreground ultra-crisp, gently mist distant ridges
                    fogAmt = smoothstep(0.06, 1.0, fogAmt);
                    gl_FragColor.rgb = mix(gl_FragColor.rgb, sunHazeCol, clamp(fogAmt, 0.0, 0.92));
                #endif
            `);
    };

    const oreMat = new THREE.MeshStandardMaterial({
        map: textures.oreAtlas || textures.terrain,
        vertexColors: true,
        roughness: 0.86,
        metalness: 0.06,
        clippingPlanes: clipPlanes
    });
    oreMat.onBeforeCompile = (shader) => {
        shader.uniforms.uDaylight = envUniforms.uDaylight || { value: 1.0 };
        shader.uniforms.uHeldLightPos = envUniforms.uHeldLightPos || { value: new THREE.Vector3(0, -999, 0) };
        shader.uniforms.uHeldLightIntensity = envUniforms.uHeldLightIntensity || { value: 0.0 };
        shader.uniforms.uCaveAmbient = envUniforms.uCaveAmbient || { value: 0.0 };
        shader.uniforms.uWetness = envUniforms.uWetness || { value: 0.0 };
        shader.uniforms.uSkyTint = envUniforms.uSkyTint || { value: new THREE.Color(0.85, 0.92, 1.0) };
        shader.uniforms.uUnderwaterDepth = envUniforms.uUnderwaterDepth || { value: 0.0 };
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `
                #include <common>
                ${GI_VERT_DECL}
                varying vec3 vOreWorldPos;
                varying vec3 vOreWorldNorm;
            `)
            .replace('#include <begin_vertex>', `
                #include <begin_vertex>
                ${GI_VERT_ASSIGN}
                vOreWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
                vOreWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
            `);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `
                #include <common>
                ${GI_FRAG_DECL}
                uniform float uDaylight;
                uniform vec3 uHeldLightPos;
                uniform float uHeldLightIntensity;
                uniform float uCaveAmbient;
                uniform float uWetness;
                varying vec3 vOreWorldPos;
                varying vec3 vOreWorldNorm;
            `)
            .replace('#include <aomap_fragment>', GI_LIGHTS_END)
            .replace('#include <emissivemap_fragment>', `
                #include <emissivemap_fragment>
                {
                    float darkWeight = clamp(1.0 - uDaylight * 0.82 * clamp(vSkylight, 0.0, 1.0) + uCaveAmbient * 1.2, 0.14, 1.0);
                    if (uHeldLightIntensity > 0.01) {
                        vec3 toL = uHeldLightPos - vOreWorldPos;
                        float dL = length(toL);
                        float att = clamp(1.0 - dL / 13.5, 0.0, 1.0);
                        float ndotl = 0.28 + 0.72 * max(0.0, dot(vOreWorldNorm, toL / max(dL, 0.001)));
                        vec3 warmTint = vec3(1.05, 0.68, 0.34);
                        totalEmissiveRadiance += warmTint * (att * att * att * uHeldLightIntensity * ndotl * 0.64 * darkWeight) * diffuseColor.rgb;
                    }
                    if (uCaveAmbient > 0.005) {
                        float dirShadeO = 0.68 + 0.22 * vOreWorldNorm.y + 0.10 * abs(vOreWorldNorm.x);
                        totalEmissiveRadiance += diffuseColor.rgb * (0.28 * uCaveAmbient * dirShadeO);
                    }
                    if (uWetness > 0.02 && vOreWorldNorm.y > 0.35 && vSkylight > 0.65) {
                        vec3 viewO = normalize(cameraPosition - vOreWorldPos);
                        vec3 halfO = normalize(viewO + normalize(vec3(0.32, 0.88, 0.34)));
                        float wetSpecO = pow(max(0.0, dot(vOreWorldNorm, halfO)), 16.0);
                        totalEmissiveRadiance += vec3(0.68, 0.80, 0.92) * (wetSpecO * smoothstep(0.35, 0.85, vOreWorldNorm.y) * clamp(uWetness, 0.0, 1.0) * 0.24);
                    }
                }
            `);
    };

    const makeTorchlitMat = (texMap) => {
        const m = new THREE.MeshStandardMaterial({ map: texMap || textures.terrain, vertexColors: true, roughness: 0.90, metalness: 0.02, clippingPlanes: clipPlanes });
        m.onBeforeCompile = oreMat.onBeforeCompile;
        return m;
    };
    const turfSideMat = makeTorchlitMat(textures.turfSide);
    const snowSideMat = makeTorchlitMat(textures.snowSide);
    const snowTopMat  = makeTorchlitMat(textures.snowTop);
    const logSideMat  = makeTorchlitMat(textures.bark);
    const logTopMat   = makeTorchlitMat(textures.logTop || textures.bark);
    const planksMat   = makeTorchlitMat(textures.planks || textures.bark);

    const barkMat = new THREE.MeshStandardMaterial({ map: textures.bark, roughness: 0.94, metalness: 0.0, clippingPlanes: clipPlanes });
    barkMat.onBeforeCompile = (shader) => {
        shader.uniforms.uDaylight = envUniforms.uDaylight || { value: 1.0 };
        shader.uniforms.uSunDir = envUniforms.uSunDir || { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() };
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `
                #include <common>
                varying vec3 vBarkWorldNorm;
            `)
            .replace('#include <beginnormal_vertex>', `
                #include <beginnormal_vertex>
                #ifdef USE_INSTANCING
                    vBarkWorldNorm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
                #else
                    vBarkWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
                #endif
            `);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `
                #include <common>
                uniform float uDaylight;
                uniform vec3 uSunDir;
                varying vec3 vBarkWorldNorm;
            `)
            .replace('#include <emissivemap_fragment>', `
                #include <emissivemap_fragment>
                // Lift ONLY shadow-facing trunk sides (0.0 effect on sunlit faces!)
                float bSun = clamp(dot(normalize(vBarkWorldNorm), normalize(uSunDir)), 0.0, 1.0);
                float bShadowOnly = 1.0 - smoothstep(0.0, 0.35, bSun);
                totalEmissiveRadiance += diffuseColor.rgb * (bShadowOnly * 0.20 * uDaylight);
            `);
    };
    const clutterMat = new THREE.MeshStandardMaterial({ map: textures.terrain, roughness: 0.90, metalness: 0.02, clippingPlanes: clipPlanes });
    const berryFruitMat = new THREE.MeshBasicMaterial({ color: 0xe0485e, clippingPlanes: clipPlanes });

    // Custom multi-face workstation materials (Crafting Table & Stone Furnace)
    const tableSideMat = new THREE.MeshLambertMaterial({ map: textures.tableSide || textures.bark, emissive: 0x241910, clippingPlanes: clipPlanes });
    const tableTopMat  = new THREE.MeshLambertMaterial({ map: textures.tableTop  || textures.bark, emissive: 0x261b12, clippingPlanes: clipPlanes });
    const tableMats = [tableSideMat, tableSideMat, tableTopMat, tableSideMat, tableSideMat, tableSideMat];

    const furnaceSideMat  = new THREE.MeshLambertMaterial({ map: textures.furnaceSide  || textures.terrain, emissive: 0x1c1714, clippingPlanes: clipPlanes });
    const furnaceFrontMat = new THREE.MeshLambertMaterial({ map: textures.furnaceFront || textures.terrain, emissive: 0x3a1405, emissiveIntensity: 0.45, clippingPlanes: clipPlanes });
    const furnaceMats = [furnaceSideMat, furnaceSideMat, furnaceSideMat, furnaceSideMat, furnaceFrontMat, furnaceSideMat];

    const foliageMat = new THREE.MeshStandardMaterial({ map: textures.foliage, roughness: 0.86, metalness: 0.0, clippingPlanes: clipPlanes });
    foliageMat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = envUniforms.uTime;
        shader.uniforms.uWindStrength = envUniforms.uWindStrength;
        shader.uniforms.uWindDir = envUniforms.uWindDir;
        shader.uniforms.uDaylight = envUniforms.uDaylight || { value: 1.0 };
        shader.uniforms.uSunDir = envUniforms.uSunDir || { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() };
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `
                #include <common>
                uniform float uDaylight;
                uniform vec3 uSunDir;
                varying vec3 vFolWorldNorm;
                varying vec3 vFolWorldPos;
            `)
            .replace('#include <emissivemap_fragment>', `
                #include <emissivemap_fragment>
                // Backlit sun subsurface translucency + subtle cool sky shadow fill on canopy undersides
                vec3 fNorm = normalize(vFolWorldNorm);
                vec3 fSunDir = normalize(uSunDir);
                float fSun = clamp(dot(fNorm, fSunDir), 0.0, 1.0);
                float fShadowOnly = 1.0 - smoothstep(0.0, 0.38, fSun);
                vec3 fView = normalize(cameraPosition - vFolWorldPos);
                float sss = pow(clamp(dot(fView, -fSunDir), 0.0, 1.0), 3.0) * 0.42;
                vec3 warmLeafGlow = diffuseColor.rgb * vec3(1.25, 1.18, 0.62) * (sss * uDaylight);
                vec3 coolCanopyFill = diffuseColor.rgb * vec3(0.68, 0.84, 1.0) * (fShadowOnly * 0.16 * uDaylight);
                totalEmissiveRadiance += warmLeafGlow + coolCanopyFill;
            `);
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `
                #include <common>
                varying vec3 vFolWorldNorm;
                varying vec3 vFolWorldPos;
                uniform float uTime;
                uniform float uWindStrength;
                uniform vec2 uWindDir;
            `)
            .replace('#include <project_vertex>', `
                vec4 mvPosition = vec4( transformed, 1.0 );
                #ifdef USE_INSTANCING
                    mvPosition = instanceMatrix * mvPosition;
                    float sway = sin(uTime * 2.5 + mvPosition.x * 0.75 + mvPosition.z * 0.55) * 0.08 * uWindStrength;
                    float tipFactor = clamp(position.y + 0.5, 0.0, 1.0);
                    mvPosition.x += sway * uWindDir.x * tipFactor;
                    mvPosition.z += sway * uWindDir.y * tipFactor;
                #endif
                #if defined(USE_INSTANCING) && defined(USE_MAP)
                    vec3 leafScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
                    vec3 an = abs(objectNormal);
                    vec2 face = an.x > 0.5 ? leafScale.zy : (an.y > 0.5 ? leafScale.xz : leafScale.xy);
                    vMapUv = uv * face * 1.125;
                #endif
                #ifdef USE_INSTANCING
                    vFolWorldNorm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
                #else
                    vFolWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
                #endif
                vFolWorldPos = (modelMatrix * mvPosition).xyz;
                mvPosition = modelViewMatrix * mvPosition;
                gl_Position = projectionMatrix * mvPosition;
            `);
    };

    const waterMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: textures.water,
        transparent: true,
        opacity: 0.66,
        roughness: 0.14,
        metalness: 0.08
    });
    waterMat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = envUniforms.uTime;
        shader.uniforms.uSkyHorizon = envUniforms.uSkyHorizon;
        shader.uniforms.uSkyTint = envUniforms.uSkyTint || { value: new THREE.Color(0.85, 0.92, 1.0) };
        shader.uniforms.uDaylight = envUniforms.uDaylight || { value: 1.0 };
        shader.uniforms.uWaterReflMap = envUniforms.uWaterReflMap || { value: null };
        shader.uniforms.uWaterReflMatrix = envUniforms.uWaterReflMatrix || { value: new THREE.Matrix4() };
        shader.uniforms.uWaterReflEnabled = envUniforms.uWaterReflEnabled || { value: 0.0 };
        shader.uniforms.uUnderwaterDepth = envUniforms.uUnderwaterDepth || { value: 0.0 };
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `
                #include <common>
                attribute vec3 aEmissionRGB;
                attribute float aSkylight;
                uniform float uTime;
                varying vec3 vWaterWorldPos;
                varying vec3 vWaterWorldNorm;
                varying vec3 vWaterEmission;
                varying float vWaterSkylight;
            `)
            .replace('#include <begin_vertex>', `
                #include <begin_vertex>
                float wWave = sin(uTime * 2.1 + position.x * 0.62 + position.z * 0.44) * 0.045
                            + cos(uTime * 1.4 - position.x * 0.35 + position.z * 0.72) * 0.025;
                transformed.y += wWave;
                vWaterWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
                vWaterWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
                vWaterEmission = aEmissionRGB;
                vWaterSkylight = aSkylight;
            `);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `
                #include <common>
                uniform float uTime;
                uniform vec3 uSkyHorizon;
                uniform vec3 uSkyTint;
                uniform float uDaylight;
                uniform vec3 uSunDir;
                uniform sampler2D uWaterReflMap;
                uniform mat4 uWaterReflMatrix;
                uniform float uWaterReflEnabled;
                uniform float uUnderwaterDepth;
                varying vec3 vWaterWorldPos;
                varying vec3 vWaterWorldNorm;
                varying vec3 vWaterEmission;
                varying float vWaterSkylight;
            `)
            .replace('#include <map_fragment>', `
                #ifdef USE_MAP
                    vec2 wUv1 = vMapUv + vec2(uTime * 0.045, uTime * 0.022);
                    vec2 wUv2 = vMapUv * 1.35 + vec2(-uTime * 0.032, uTime * 0.038);
                    vec4 texelColor = mix(texture2D(map, wUv1), texture2D(map, wUv2), 0.45);
                    diffuseColor *= texelColor;
                #endif
            `)
            .replace('#include <aomap_fragment>', `
                #include <aomap_fragment>
                {
                    float wSkyRaw = clamp(vWaterSkylight, 0.0, 1.0);
                    float wSkyCurve = pow(wSkyRaw, 1.15);
                    float wSkyFloor = max(wSkyCurve, 0.08);
                    vec3 wEmCurve = pow(clamp(vWaterEmission, 0.0, 1.0), vec3(1.45));
                    float wSunGate = smoothstep(0.12, 0.58, wSkyRaw);
                    reflectedLight.directDiffuse *= wSunGate;
                    reflectedLight.directSpecular *= wSunGate;
                    reflectedLight.indirectDiffuse *= wSkyFloor;
                    reflectedLight.indirectSpecular *= wSkyFloor;
                    totalEmissiveRadiance += diffuseColor.rgb * (wEmCurve * vec3(1.55, 1.40, 1.25));
                }
            `)
            .replace('#include <dithering_fragment>', `
                {
                    // Animated subtle ripple normal for planar reflection distortion & Fresnel
                    float rx = cos(vWaterWorldPos.x * 1.45 + uTime * 2.2) * 0.045
                             + sin(vWaterWorldPos.z * 2.10 - uTime * 1.7) * 0.030;
                    float rz = sin(vWaterWorldPos.z * 1.55 + uTime * 1.9) * 0.045
                             - cos(vWaterWorldPos.x * 1.85 + uTime * 1.5) * 0.030;
                    vec3 N = normalize(vWaterWorldNorm + vec3(rx, 0.0, rz));
                    vec3 V = normalize(cameraPosition - vWaterWorldPos);
                    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

                    float wSkyCurve = pow(clamp(vWaterSkylight, 0.0, 1.0), 1.8);
                    vec3 wEmCurve = pow(clamp(vWaterEmission, 0.0, 1.0), vec3(1.8));
                    // Local light modulation: cave water reflects glowing torches/crystals; daylight stays crisp
                    float reflWeight = clamp(0.14 + fresnel * 0.62, 0.0, 0.78) * step(0.5, vWaterWorldNorm.y);

                    // Analytical 1-pass crystal water: Fresnel sky reflection + golden sun sparkle + cave glow (zero flicker!)
                    vec3 sunDirW = normalize(uSunDir);
                    vec3 R = reflect(-V, N);
                    float skyGrad = clamp(R.y * 0.7 + 0.3, 0.0, 1.0);
                    vec3 skyTopW = mix(uSkyHorizon, uSkyTint * 1.15, skyGrad);
                    vec3 skyRefl = skyTopW * max(wSkyCurve, 0.10) * mix(0.24, 1.05, clamp(uDaylight, 0.0, 1.0));
                    // Sparkling sun specular glint on water ripples
                    vec3 H = normalize(V + sunDirW);
                    float sunSpec = pow(max(dot(N, H), 0.0), 96.0) * 1.65 * clamp(uDaylight, 0.0, 1.0) * step(0.4, wSkyCurve);
                    float sunBroad = pow(max(dot(N, H), 0.0), 16.0) * 0.25 * clamp(uDaylight, 0.0, 1.0) * step(0.4, wSkyCurve);
                    vec3 sunColW = vec3(1.0, 0.91, 0.72);
                    // Deepen water tint at steep viewing angles, reflect sky/sun at grazing Fresnel angles
                    vec3 deepTint = gl_FragColor.rgb * mix(vec3(0.82, 0.98, 1.08), vec3(0.62, 0.86, 1.05), 1.0 - fresnel);
                    float ca = sin(vWaterWorldPos.x * 2.3 + sin(vWaterWorldPos.z * 1.7 + uTime * 0.9));
                    float cb = sin(vWaterWorldPos.z * 2.6 + sin(vWaterWorldPos.x * 1.9 - uTime * 0.7));
                    float caustic = pow(1.0 - abs(ca + cb) * 0.5, 9.0);
                    deepTint += vec3(0.09, 0.15, 0.18) * caustic * clamp(uDaylight, 0.0, 1.0) * wSkyCurve * step(0.5, vWaterWorldNorm.y);
                    vec3 reflCol = skyRefl + sunColW * (sunSpec + sunBroad) + wEmCurve * vec3(0.85, 0.65, 0.45) * (0.45 + fresnel * 0.55);
                    gl_FragColor.rgb = mix(deepTint, reflCol, clamp(0.18 + fresnel * 0.68, 0.0, 0.82) * step(0.5, vWaterWorldNorm.y));
                }
                #include <dithering_fragment>
            `);
    };

    // Minecraft-style crisp alpha-cutout crossed-quad foliage materials with subtle wind sway
    function makeMcFoliageMat(mapTex, swayScale = 1.0) {
        const mat = new THREE.MeshStandardMaterial({
            map: mapTex || textures.foliage,
            alphaTest: 0.55,
            roughness: 0.88,
            metalness: 0.0,
            side: THREE.FrontSide,
            clippingPlanes: clipPlanes
        });
        mat.onBeforeCompile = (shader) => {
            shader.uniforms.uTime = envUniforms.uTime;
            shader.uniforms.uWindStrength = envUniforms.uWindStrength;
            shader.uniforms.uWindDir = envUniforms.uWindDir;
            shader.vertexShader = shader.vertexShader
                .replace('#include <common>', `
                    #include <common>
                    uniform float uTime;
                    uniform float uWindStrength;
                    uniform vec2 uWindDir;
                `)
                .replace('#include <project_vertex>', `
                    vec4 mvPosition = vec4( transformed, 1.0 );
                    #ifdef USE_INSTANCING
                        mvPosition = instanceMatrix * mvPosition;
                        float bend = clamp(position.y / 1.4, 0.0, 1.0);
                        bend = bend * bend;
                        float gust = sin(uTime * 1.4 + mvPosition.x * 0.18 + mvPosition.z * 0.14) * 0.11;
                        float flutter = sin(uTime * 3.0 + mvPosition.x * 0.8 + mvPosition.z * 0.7) * 0.035;
                        float sway = (gust + flutter) * uWindStrength * ${swayScale.toFixed(2)};
                        mvPosition.x += sway * uWindDir.x * bend;
                        mvPosition.z += sway * uWindDir.y * bend;
                    #endif
                    mvPosition = modelViewMatrix * mvPosition;
                    gl_Position = projectionMatrix * mvPosition;
                `);
        };
        return mat;
    }

    const grassTuftMat  = makeMcFoliageMat(textures.mcShortGrass, 0.90);
    const tallGrassMat  = makeMcFoliageMat(textures.mcTallGrass, 1.25);
    const fernCardMat   = makeMcFoliageMat(textures.mcFern, 0.65);
    const flowerCardMat = makeMcFoliageMat(textures.mcFlower, 0.80);
    const reedCardMat   = makeMcFoliageMat(textures.mcReeds, 1.15);
    const kelpCardMat     = makeMcFoliageMat(textures.mcKelp || textures.mcTallGrass, 1.35);
    const seagrassCardMat = makeMcFoliageMat(textures.mcSeagrass || textures.mcShortGrass, 0.95);
    const coralCardMat    = makeMcFoliageMat(textures.mcCoral || textures.mcFern, 0.22);

    sharedMats = {
        solidTerrainMat, oreMat, turfSideMat, snowSideMat, snowTopMat, logSideMat, logTopMat, planksMat, barkMat, foliageMat, clutterMat, berryFruitMat, waterMat, tableMats, furnaceMats,
        grassTuftMat, tallGrassMat, fernCardMat, flowerCardMat, reedCardMat,
        kelpCardMat, seagrassCardMat, coralCardMat
    };
    return sharedMats;
}

function applyBuiltChunkGeometries(chunk, engine, mats, built) {
    if (chunk.solidMesh) {
        engine.terrainGroup.remove(chunk.solidMesh);
        chunk.solidMesh.geometry.dispose();
        chunk.solidMesh = null;
    }
    if (chunk.oreMesh) {
        engine.terrainGroup.remove(chunk.oreMesh);
        chunk.oreMesh.geometry.dispose();
        chunk.oreMesh = null;
    }
    for (const k of ['turfSideMesh', 'snowSideMesh', 'snowTopMesh', 'logSideMesh', 'logTopMesh', 'planksMesh']) {
        if (chunk[k]) { engine.terrainGroup.remove(chunk[k]); chunk[k].geometry.dispose(); chunk[k] = null; }
    }
    if (chunk.waterMesh) {
        engine.terrainGroup.remove(chunk.waterMesh);
        chunk.waterMesh.geometry.dispose();
        chunk.waterMesh = null;
    }
    if (chunk.stationGroup) {
        engine.terrainGroup.remove(chunk.stationGroup);
        chunk.stationGroup = null;
    }

    const { solidGeo, oreGeo, turfSideGeo, snowSideGeo, snowTopGeo, waterGeo, logSideGeo, logTopGeo, planksGeo, stationBlocks } = built;
    const solidMesh = new THREE.Mesh(solidGeo || new THREE.BufferGeometry(), mats.solidTerrainMat);
    solidMesh.receiveShadow = true;
    solidMesh.castShadow = Boolean(engine.renderer && engine.renderer.shadowMap && engine.renderer.shadowMap.enabled);
    solidMesh.userData = { type: 'terrainChunk', cx: chunk.cx, cz: chunk.cz };
    engine.terrainGroup.add(solidMesh);
    chunk.solidMesh = solidMesh;

    if (oreGeo) {
        const oreMesh = new THREE.Mesh(oreGeo, mats.oreMat);
        oreMesh.receiveShadow = true;
        oreMesh.castShadow = solidMesh.castShadow;
        oreMesh.userData = { type: 'terrainChunk', cx: chunk.cx, cz: chunk.cz };
        engine.terrainGroup.add(oreMesh);
        chunk.oreMesh = oreMesh;
    }
    const attachSub = (geo, mat, prop) => {
        if (!geo) return;
        const m = new THREE.Mesh(geo, mat);
        m.receiveShadow = true;
        m.castShadow = solidMesh.castShadow;
        m.userData = { type: 'terrainChunk', cx: chunk.cx, cz: chunk.cz };
        engine.terrainGroup.add(m);
        chunk[prop] = m;
    };
    attachSub(turfSideGeo, mats.turfSideMat, 'turfSideMesh');
    attachSub(snowSideGeo, mats.snowSideMat, 'snowSideMesh');
    attachSub(snowTopGeo,  mats.snowTopMat,  'snowTopMesh');
    attachSub(logSideGeo,  mats.logSideMat,  'logSideMesh');
    attachSub(logTopGeo,   mats.logTopMat,   'logTopMesh');
    attachSub(planksGeo,   mats.planksMat,   'planksMesh');

    if (waterGeo) {
        const waterMesh = new THREE.Mesh(waterGeo, mats.waterMat);
        waterMesh.receiveShadow = true;
        waterMesh.userData = { type: 'waterChunk', cx: chunk.cx, cz: chunk.cz };
        engine.terrainGroup.add(waterMesh);
        chunk.waterMesh = waterMesh;
    }

    chunk._furnaceLights = [];
    if (stationBlocks && stationBlocks.length > 0) {
        for (let si = 0; si < stationBlocks.length; si++) {
            const sb = stationBlocks[si];
            if (sb.type === 'furnace') chunk._furnaceLights.push({ x: sb.wx + 0.5, y: sb.wy + 0.85, z: sb.wz + 0.5 });
        }
        const sg = new THREE.Group();
        for (let i = 0; i < stationBlocks.length; i++) {
            const sb = stationBlocks[i];
            const mesh = new THREE.Mesh(sharedBoxGeo, sb.type === 'table' ? mats.tableMats : mats.furnaceMats);
            mesh.position.set(sb.wx + 0.5, sb.wy + 0.5, sb.wz + 0.5);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.userData = { type: 'terrainChunk', cx: chunk.cx, cz: chunk.cz, stationType: sb.type };
            sg.add(mesh);
        }
        engine.terrainGroup.add(sg);
        chunk.stationGroup = sg;
    }
}

function attachChunkMeshes(chunk, world, engine, useWorker = true) {
    const mats = getSharedChunkMaterials(engine);
    const pool = useWorker && window.AE.getMeshWorkerPool ? window.AE.getMeshWorkerPool() : null;
    if (pool && pool.ready) {
        const key = `${chunk.cx},${chunk.cz}`;
        const ok = pool.enqueueChunk(chunk, world, (res) => {
            if (world.chunks.get(key) !== chunk) return;
            if (res.meshVersion !== chunk._meshVersion) return;
            chunk.lightGrid = res.lightGrid;
            chunk.lightBorder = res.lightBorder;
            chunk.skyLight = res.sky;
            chunk.blockLight = res.blk;
            if (window.AE._meshStats) {
                window.AE._meshStats.chunksMeshed++;
                window.AE._meshStats.workerChunks++;
                window.AE._meshStats.rawQuads += res.rawQuads || 0;
                window.AE._meshStats.greedyQuads += res.greedyQuads || 0;
            }
            const mk = window.AE.makeBufferGeoFromTyped;
            applyBuiltChunkGeometries(chunk, engine, mats, {
                solidGeo:    mk(res.solid) || new THREE.BufferGeometry(),
                oreGeo:      mk(res.ore),
                turfSideGeo: mk(res.turfSide),
                snowSideGeo: mk(res.snowSide),
                snowTopGeo:  mk(res.snowTop),
                waterGeo:    mk(res.water),
                logSideGeo:  mk(res.logSide),
                logTopGeo:   mk(res.logTop),
                planksGeo:   mk(res.planks),
                stationBlocks: res.stationBlocks
            });
            if (engine.renderer && engine.renderer.shadowMap) engine.renderer.shadowMap.needsUpdate = true;
        });
        if (ok) return;
    }

    // Synchronous greedy path (used for instant player block mining/placing or fallback)
    chunk._meshVersion = (chunk._meshVersion || 0) + 1;
    if (computeChunkLighting) {
        computeChunkLighting(chunk, world);
    }
    const built = buildChunkGeometry(chunk, world);
    applyBuiltChunkGeometries(chunk, engine, mats, built);
}

function remeshChunkAndNeighbors(cx, cz, lx, lz, world, engine) {
    // Offload edited chunk + affected neighbors to the Web Worker pool for smooth zero-stutter CA GI updates
    // (automatically falls back to synchronous computeChunkLighting when workers are unavailable)
    const remesh = (nx, nz, asyncWorker) => {
        const n = world.chunks.get(`${nx},${nz}`);
        if (n) attachChunkMeshes(n, world, engine, asyncWorker);
    };
    const pool = window.AE.getMeshWorkerPool ? window.AE.getMeshWorkerPool() : null;
    const useAsync = Boolean(pool && pool.ready);
    remesh(cx, cz, useAsync);
    // Light propagates up to 15 voxels, so cardinal neighbors can always receive light bleed across borders
    remesh(cx + 1, cz, true);
    remesh(cx - 1, cz, true);
    remesh(cx, cz + 1, true);
    remesh(cx, cz - 1, true);
    const dx = lx <= 7 ? -1 : 1;
    const dz = lz <= 7 ? -1 : 1;
    remesh(cx + dx, cz + dz, true);
}

function generateChunk(cx, cz, world, engine, spawnWildlifeCb, paintChunkMap, allowWildlife = true) {
    const key = `${cx},${cz}`;
    if (world.chunks.has(key)) return;

    const seasonIdx = world.seasonIndex;
    const season = SEASONS[seasonIdx];
    const mats = getSharedChunkMaterials(engine);

    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;
    const voxels = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
    const poi = getChunkPOI(cx, cz);

    const colInfos = fillChunkVoxels(cx, cz, voxels, world, seasonIdx, poi);

    const chunk = {
        cx, cz,
        voxels,
        colInfos,
        lightGrid: null,
        lightBorder: null,
        skyLight: null,
        blockLight: null,
        solidMesh: null,
        waterMesh: null,
        stationGroup: null,
        barkInst: null,
        foliageInst: null,
        clutterInst: null,
        berryInst: null,
        grassInst: null,
        tallGrassInst: null,
        fernInst: null,
        flowerInst: null,
        reedInst: null,
        kelpInst: null,
        seagrassInst: null,
        coralInst: null,
        groundInst: null,
        props: [],
        underwaterGroup: null,
        underwaterSway: [],
        foliageByTile: new Map(),
        meshDirty: false,
        poiId: null,
        poiMesh: null
    };

    world.chunks.set(key, chunk);
    attachChunkMeshes(chunk, world, engine);
    // Mark loaded cardinal neighbors dirty for budgeted async remesh (avoids 5x sync stalls!)
    const nbCoords = [[cx + 1, cz], [cx - 1, cz], [cx, cz + 1], [cx, cz - 1]];
    for (let i = 0; i < 4; i++) {
        const nb = world.chunks.get(`${nbCoords[i][0]},${nbCoords[i][1]}`);
        if (nb) nb.meshDirty = true;
    }

    const barkBoxes = [];
    const foliageBoxes = [];
    const clutterBoxes = [];
    const berryBoxes = [];
    const grassCards = [];
    const tallGrassCards = [];
    const fernCards = [];
    const flowerCards = [];
    const reedCards = [];
    const kelpCards = [];
    const seagrassCards = [];
    const coralCards = [];
    const groundBoxes = [];
    const chunkHexes = new Array(CHUNK_SIZE * CHUNK_SIZE);

    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
            const wx = startX + lx;
            const wz = startZ + lz;
            const info = colInfos[lx * CHUNK_SIZE + lz];
            chunkHexes[lx * CHUNK_SIZE + lz] = info.mapHex;

            // Find true current top solid Y (accounting for edits)
            let topY = 0;
            for (let y = CHUNK_HEIGHT - 1; y >= 0; y--) {
                if (isSolidBlock(voxels[voxelIdx(lx, y, lz)])) { topY = y + 1; break; }
            }

            const tileKey = `${wx},${wz}`;
            const structRef = world.structureMap.get(tileKey) || null;
            const tileData = {
                wx, wz,
                height: topY,
                bedHeight: topY,
                biome: info.biome,
                riverProximity: info.riverProximity || 0,
                chunk,
                prop: null,
                structure: structRef
            };
            if (structRef) structRef.tile = tileData;
            world.tiles.set(tileKey, tileData);

            const nearPoi = poi && Math.hypot(wx - poi.wx, wz - poi.wz) < 5.5;
            const isUnderwater = voxels[voxelIdx(lx, Math.min(CHUNK_HEIGHT - 1, topY), lz)] === BLOCK.WATER;
            const nearSpawn = Math.hypot(wx - world.spawnPos.x, wz - world.spawnPos.z) <= 2.8;
            if (!nearPoi && !isUnderwater && !world.harvestedTiles.has(tileKey) && !nearSpawn) {
                populateInstancedProp(tileData, chunk, world, season, barkBoxes, foliageBoxes, clutterBoxes, berryBoxes);
            }
            if (!nearPoi && !structRef && !world.harvestedTiles.has(tileKey)) {
                populateAmbientFoliage(tileData, isUnderwater, topY, voxels, lx, lz, season, grassCards, tallGrassCards, fernCards, flowerCards, reedCards, groundBoxes, chunk.foliageByTile);
                if (isUnderwater) {
                    populateUnderwaterFlora(tileData, chunk, world, topY, kelpCards, seagrassCards, coralCards, clutterBoxes);
                }
            }
        }
    }

    world.exploredChunks.add(key);
    if (paintChunkMap) paintChunkMap(cx, cz, chunkHexes);

    chunk.barkInst    = buildBatchMesh(barkBoxes, mats.barkMat, true, engine.propsGroup);
    chunk.foliageInst = buildBatchMesh(foliageBoxes, mats.foliageMat, true, engine.propsGroup);
    chunk.clutterInst = buildBatchMesh(clutterBoxes, mats.clutterMat, false, engine.propsGroup);
    chunk.berryInst   = buildBatchMesh(berryBoxes, mats.berryFruitMat, false, engine.propsGroup);
    chunk.grassInst     = buildBatchMesh(grassCards, mats.grassTuftMat, false, engine.propsGroup, sharedGrass3DGeo);
    chunk.tallGrassInst = buildBatchMesh(tallGrassCards, mats.tallGrassMat, false, engine.propsGroup, sharedTallGrass3DGeo);
    chunk.fernInst      = buildBatchMesh(fernCards, mats.fernCardMat, false, engine.propsGroup, sharedFern3DGeo);
    chunk.flowerInst    = buildBatchMesh(flowerCards, mats.flowerCardMat, false, engine.propsGroup, sharedFlower3DGeo);
    chunk.reedInst      = buildBatchMesh(reedCards, mats.reedCardMat, false, engine.propsGroup, sharedReed3DGeo);
    chunk.kelpInst      = buildBatchMesh(kelpCards, mats.kelpCardMat, false, engine.propsGroup, sharedTallGrass3DGeo);
    chunk.seagrassInst  = buildBatchMesh(seagrassCards, mats.seagrassCardMat, false, engine.propsGroup, sharedGrass3DGeo);
    chunk.coralInst     = buildBatchMesh(coralCards, mats.coralCardMat, false, engine.propsGroup, sharedFern3DGeo);
    chunk.groundInst    = buildBatchMesh(groundBoxes, mats.clutterMat, false, engine.propsGroup);

    if (poi) {
        let existingPoi = world.pois.get(poi.id);
        if (!existingPoi) {
            existingPoi = { ...poi, discovered: false, looted: false };
            world.pois.set(poi.id, existingPoi);
        }
        chunk.poiId = existingPoi.id;
        chunk.poiMesh = spawnPOIMesh(existingPoi, engine);
    }

    const maxWildlife = window.AE.MAX_ACTIVE_WILDLIFE || 9;
    if (allowWildlife && spawnWildlifeCb && Math.random() < 0.045 && world.animals.length < maxWildlife) {
        spawnWildlifeCb(startX + CHUNK_SIZE / 2, startZ + CHUNK_SIZE / 2, false);
    }
}

function buildBatchMesh(boxes, material, castShadow, parentGroup, geo = sharedBoxGeo) {
    if (boxes.length === 0) return null;
    const inst = new THREE.InstancedMesh(geo, material, boxes.length);
    inst.castShadow = castShadow;
    inst.receiveShadow = true;
    for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        dummyObj.position.set(b.x, b.y, b.z);
        dummyObj.rotation.set(b.rx || 0, b.ry || 0, b.rz || 0);
        if (b.hidden) dummyObj.scale.set(0, 0, 0);
        else dummyObj.scale.set(b.sx, b.sy, b.sz);
        dummyObj.updateMatrix();
        inst.setMatrixAt(i, dummyObj.matrix);
        _tmpCol.setHex(b.col);
        inst.setColorAt(i, _tmpCol);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    parentGroup.add(inst);
    return inst;
}


// Plant a real interactive tree prop from a Sapling item on dirt/grass!
function plantTreeAtTile(tile, treeType, world, engine) {
    if (!tile || !tile.chunk || tile.prop || tile.structure) return false;
    const season = SEASONS[world.seasonIndex] || SEASONS[0];
    const wx = tile.wx + 0.5, wy = tile.height, wz = tile.wz + 0.5;
    let group = null;
    if (window.AE.buildPlantedTreeGroup) {
        const res = window.AE.buildPlantedTreeGroup(treeType, wx, wy, wz, season, engine);
        if (res && res.group) group = res.group;
    }
    if (!group) {
        group = new THREE.Group();
        const leafMat = new THREE.MeshLambertMaterial({ color: season.leafTint.getHex(), map: engine.textures.foliage });
        const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4e3423, map: engine.textures.bark });
        const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.46, 3.4, 0.46), trunkMat);
        trunk.position.set(wx, wy + 1.7, wz); trunk.castShadow = true;
        const crown = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 2.4), leafMat);
        crown.position.set(wx, wy + 3.9, wz); crown.castShadow = true;
        group.add(trunk, crown);
    }
    engine.propsGroup.add(group);
    const propObj = {
        type: treeType,
        label: treeType.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()),
        tile, chunk: tile.chunk,
        pos: new THREE.Vector3(wx, wy, wz),
        barkIdx: [], foliageIdx: [], clutterIdx: [], berryIdx: [],
        plantedMesh: group,
        hasFruit: false, regrowTimer: 0, hp: treeType === 'ancient_tree' ? 5 : 4, blocking: true
    };
    tile.prop = propObj;
    tile.chunk.props.push(propObj);
    world.propGrid.set(`${tile.wx},${tile.wz}`, propObj);
    world.harvestedTiles.delete(`${tile.wx},${tile.wz}`);
    return true;
}

function hidePropInstances(prop) {
    if (prop.meshRef) { prop.meshRef.visible = false; if (prop.meshRef.parent) prop.meshRef.parent.remove(prop.meshRef); return; }
    if (prop.plantedMesh) { prop.plantedMesh.visible = false; if (prop.plantedMesh.parent) prop.plantedMesh.parent.remove(prop.plantedMesh); return; }
    const ch = prop.chunk;
    if (!ch) return;
    dummyObj.position.set(0, -100, 0);
    dummyObj.scale.set(0, 0, 0);
    dummyObj.updateMatrix();
    const apply = (inst, list) => {
        if (!inst || !list || list.length === 0) return;
        for (let i = 0; i < list.length; i++) inst.setMatrixAt(list[i], dummyObj.matrix);
        inst.instanceMatrix.needsUpdate = true;
    };
    apply(ch.barkInst, prop.barkIdx);
    apply(ch.foliageInst, prop.foliageIdx);
    apply(ch.clutterInst, prop.clutterIdx);
    apply(ch.berryInst, prop.berryIdx);
    apply(ch.kelpInst, prop.kelpIdx);
    apply(ch.coralInst, prop.coralIdx);
}

function setBerryFruitVisibility(prop, visible) {
    const ch = prop.chunk;
    if (!ch || !ch.berryInst || !prop.berryMeta) return;
    for (let i = 0; i < prop.berryMeta.length; i++) {
        const m = prop.berryMeta[i];
        dummyObj.position.set(m.x, m.y, m.z);
        dummyObj.rotation.set(0, 0, 0);
        dummyObj.scale.set(visible ? 0.11 : 0, visible ? 0.11 : 0, visible ? 0.11 : 0);
        dummyObj.updateMatrix();
        ch.berryInst.setMatrixAt(m.idx, dummyObj.matrix);
    }
    ch.berryInst.instanceMatrix.needsUpdate = true;
}

function populateUnderwaterFlora(tile, chunk, world, topY, kelpCards, seagrassCards, coralCards, clutterBoxes) {
    if (tile.prop) return;
    const ab = tile.biome;
    const surfY = WATER_Y || 32;
    const waterDepth = surfY - topY;
    if (waterDepth < 1) return;
    const h1 = hash2D(tile.wx, tile.wz, 709);
    const h2 = hash2D(tile.wx, tile.wz, 757);
    const h3 = hash2D(tile.wx, tile.wz, 809);
    const wx = tile.wx + 0.5 + (h2 - 0.5) * 0.28;
    const wz = tile.wz + 0.5 + (h3 - 0.5) * 0.28;
    const bedY = topY - 0.02;

    let uwType = null;
    if (ab === BIOMES.CORAL_REEF) {
        if (h1 < 0.11) uwType = 'staghorn_coral';
        else if (h1 < 0.17) uwType = 'brain_coral';
        else if (h1 < 0.22) uwType = 'tube_coral';
        else if (h1 < 0.245) uwType = 'giant_clam';
        else if (h1 < 0.44) uwType = 'seagrass_tuft';
    } else if (ab === BIOMES.KELP_FOREST) {
        if (h1 < 0.20 && waterDepth >= 2) uwType = 'kelp_stalk';
        else if (h1 < 0.40) uwType = 'seagrass_tuft';
        else if (h1 < 0.42) uwType = 'giant_clam';
    } else if (ab === BIOMES.SEAGRASS_MEADOW) {
        if (h1 < 0.42) uwType = 'seagrass_tuft';
        else if (h1 < 0.445) uwType = 'giant_clam';
    } else if (ab === BIOMES.ABYSSAL_TRENCH) {
        if (h1 < 0.03) uwType = 'hydrothermal_vent';
        else if (h1 < 0.08) uwType = 'tube_coral';
    } else if (ab === BIOMES.OCEAN || ab === BIOMES.DEEP_OCEAN || ab === BIOMES.POLAR_SEA) {
        if (h1 < 0.075 && waterDepth >= 2) uwType = 'kelp_stalk';
        else if (h1 < 0.18) uwType = 'seagrass_tuft';
    } else if (ab && ab.liquid) {
        if (h1 < 0.24) uwType = 'seagrass_tuft';
        else if (h1 < 0.28 && waterDepth >= 2) uwType = 'kelp_stalk';
    }
    if (!uwType) return;

    const kelpIdx = [];
    const coralIdx = [];
    const clutterIdx = [];

    if (uwType === 'seagrass_tuft') {
        const sgCols = [0x3d8f5c, 0x2f7d52, 0x4ca36a];
        seagrassCards.push({
            x: wx, y: bedY, z: wz,
            sx: 0.92 + h2 * 0.24, sy: 0.72 + h3 * 0.34, sz: 0.92 + h2 * 0.24,
            col: sgCols[Math.floor(h3 * 3) % 3], ry: h1 * Math.PI * 2
        });
        return;
    }

    if (uwType === 'kelp_stalk') {
        const segs = Math.min(4, Math.max(1, Math.floor(waterDepth - 0.4)));
        const kCols = [0x266e46, 0x2f7d4e, 0x388c58];
        for (let s = 0; s < segs; s++) {
            kelpIdx.push(kelpCards.length);
            kelpCards.push({
                x: wx, y: bedY + s * 0.92, z: wz,
                sx: 0.90 + h2 * 0.18, sy: 0.98, sz: 0.90 + h2 * 0.18,
                col: kCols[s % kCols.length], ry: h1 * Math.PI * 2 + s * 0.4
            });
        }
    } else if (uwType === 'staghorn_coral' || uwType === 'brain_coral' || uwType === 'tube_coral') {
        const cCols = uwType === 'staghorn_coral' ? [0xf06578, 0xe87948, 0xf29f4b]
            : (uwType === 'brain_coral' ? [0xd6a542, 0x45b09c] : [0x9c6ade, 0x38bdf8, 0xe85d9c]);
        coralIdx.push(coralCards.length);
        coralCards.push({
            x: wx, y: bedY, z: wz,
            sx: 0.95 + h2 * 0.30, sy: 0.85 + h3 * 0.35, sz: 0.95 + h2 * 0.30,
            col: cCols[Math.floor(h2 * cCols.length) % cCols.length], ry: h1 * Math.PI * 2
        });
    } else if (uwType === 'giant_clam') {
        clutterIdx.push(clutterBoxes.length);
        clutterBoxes.push({ x: wx, y: topY + 0.14, z: wz, sx: 0.56, sy: 0.24, sz: 0.46, col: 0x9aa4b2, ry: h1 * 6.28 });
        clutterIdx.push(clutterBoxes.length);
        clutterBoxes.push({ x: wx, y: topY + 0.22, z: wz, sx: 0.16, sy: 0.14, sz: 0.16, col: 0xe2eef8, ry: h1 * 6.28 });
    } else if (uwType === 'hydrothermal_vent') {
        clutterBoxes.push({ x: wx, y: topY + 0.55, z: wz, sx: 0.72, sy: 1.10, sz: 0.72, col: 0x2a2d33, ry: h1 * 6.28 });
        clutterBoxes.push({ x: wx, y: topY + 1.15, z: wz, sx: 0.46, sy: 0.45, sz: 0.46, col: 0x353942, ry: h1 * 6.28 });
        clutterBoxes.push({ x: wx, y: topY + 1.38, z: wz, sx: 0.24, sy: 0.12, sz: 0.24, col: 0xf97316, ry: 0 });
        return;
    }

    const HARVESTABLE_UW = {
        kelp_stalk: 'Fresh Sea Kelp',
        staghorn_coral: 'Staghorn Coral',
        brain_coral: 'Brain Coral',
        tube_coral: 'Tube Coral',
        giant_clam: 'Giant Clam'
    };
    if (HARVESTABLE_UW[uwType]) {
        const propObj = {
            type: uwType,
            label: HARVESTABLE_UW[uwType],
            tile,
            chunk,
            pos: new THREE.Vector3(wx, topY, wz),
            hp: 1,
            blocking: false,
            barkIdx: [], foliageIdx: [], clutterIdx, berryIdx: [], kelpIdx, coralIdx
        };
        tile.prop = propObj;
        chunk.props.push(propObj);
        world.propGrid.set(`${tile.wx},${tile.wz}`, propObj);
    }
}

function populateAmbientFoliage(tile, isUnderwater, topY, voxels, lx, lz, season, grassCards, tallGrassCards, fernCards, flowerCards, reedCards, groundBoxes, foliageByTile) {
    const ab = tile.biome;
    const wx = tile.wx + 0.5;
    const wz = tile.wz + 0.5;
    const h1 = hash2D(tile.wx, tile.wz, 601);
    const h2 = hash2D(tile.wx, tile.wz, 643);
    const h3 = hash2D(tile.wx, tile.wz, 691);
    const isWinter = season.name === 'Winter';
    const isAutumn = season.name === 'Autumn';
    const isSummer = season.name === 'Summer';

    // 1. Floating lily pads & lotus blossoms on calm shallow water / swamps
    if (isUnderwater) {
        if (ab === BIOMES.SHALLOW_WATER || ab === BIOMES.LILY_POND || ab === BIOMES.BAYOU_POOL || ab === BIOMES.OASIS_POOL || ab === BIOMES.RIVER || ab === BIOMES.CYPRESS_SWAMP || ab === BIOMES.PEAT_BOG) {
            const surfY = WATER_Y || 32;
            const atSurf = voxels[voxelIdx(lx, Math.min(CHUNK_HEIGHT - 1, surfY), lz)];
            const aboveSurf = voxels[voxelIdx(lx, Math.min(CHUNK_HEIGHT - 1, surfY + 1), lz)];
            if (atSurf === BLOCK.WATER && aboveSurf === BLOCK.AIR && !isWinter) {
                const padPatch = foliagePatchFBM(tile.wx, tile.wz, 0.14, 419);
                const padChance = (ab === BIOMES.CYPRESS_SWAMP || ab === BIOMES.PEAT_BOG) ? 0.24 : 0.08;
                if (padPatch > 0.50 && h1 < padChance) {
                    const padS = 0.42 + h2 * 0.26;
                    const ox = (h2 - 0.5) * 0.32;
                    const oz = (h3 - 0.5) * 0.32;
                    groundBoxes.push({
                        x: wx + ox, y: surfY + 0.04, z: wz + oz,
                        sx: padS, sy: 0.04, sz: padS,
                        col: h3 < 0.5 ? 0x3b7834 : 0x4b8f40, ry: h1 * Math.PI * 2
                    });
                    if (h3 < 0.28) {
                        groundBoxes.push({
                            x: wx + ox, y: surfY + 0.11, z: wz + oz,
                            sx: 0.15, sy: 0.10, sz: 0.15,
                            col: h2 < 0.55 ? 0xf4a6c2 : 0xfaf7e8, ry: h2 * 3.1
                        });
                    }
                }
            }
        }
        return;
    }

    if (!ab.walkable || ab.liquid) return;
    if (tile.prop && tile.prop.blocking) return;

    const wy = tile.height;

    // Smooth organic world-space patches (so grass grows in sweeping natural fields with clearings!)
    const grassPatch  = foliagePatchFBM(tile.wx, tile.wz, 0.085, 101);
    const fernPatch   = foliagePatchFBM(tile.wx, tile.wz, 0.115, 307);
    const flowerPatch = foliagePatchFBM(tile.wx, tile.wz, 0.135, 521);

    // Check ACTUAL adjacent water voxels within 2 blocks (so cattails never spawn on dry inland grass!)
    let adjacentWater = false;
    const wyWater = WATER_Y || 32;
    if (topY <= wyWater + 2) {
        for (let dx = -2; dx <= 2 && !adjacentWater; dx++) {
            for (let dz = -2; dz <= 2 && !adjacentWater; dz++) {
                const nlx = lx + dx, nlz = lz + dz;
                if (nlx >= 0 && nlx < CHUNK_SIZE && nlz >= 0 && nlz < CHUNK_SIZE) {
                    if (voxels[voxelIdx(nlx, wyWater, nlz)] === BLOCK.WATER) adjacentWater = true;
                }
            }
        }
    }

    const tileLocalKey = `${lx},${lz}`;
    const layerTag = (list) => (list === grassCards ? 'grassInst' : (list === tallGrassCards ? 'tallGrassInst' : (list === fernCards ? 'fernInst' : (list === flowerCards ? 'flowerInst' : 'reedInst'))));

    // Helper: place Minecraft-style crossed foliage & register in foliageByTile so grass is breakable!
    const pushCard = (list, width, height, colHex, jitter = 0.18, seedOff = 0) => {
        const j1 = seedOff ? hash2D(tile.wx + seedOff, tile.wz - seedOff, 733) : h2;
        const j2 = seedOff ? hash2D(tile.wx - seedOff, tile.wz + seedOff, 787) : h3;
        const idx = list.length;
        list.push({
            x: wx + (j1 - 0.5) * jitter * 2,
            y: wy - 0.01,
            z: wz + (j2 - 0.5) * jitter * 2,
            sx: Math.min(1.12, Math.max(0.82, width)),
            sy: Math.min(1.18, Math.max(0.78, height)),
            sz: Math.min(1.12, Math.max(0.82, width)),
            col: colHex,
            ry: 0
        });
        if (foliageByTile) {
            let arr = foliageByTile.get(tileLocalKey);
            if (!arr) { arr = []; foliageByTile.set(tileLocalKey, arr); }
            arr.push({ layer: layerTag(list), idx });
        }
    };

    const pickShade = (c1, c2, c3) => (h3 < 0.34 ? c1 : (h3 < 0.68 ? c2 : c3));

    const addGroundChips = (count, colA, colB, sxMin, sxMax, syVal) => {
        for (let i = 0; i < count; i++) {
            const k1 = hash2D(tile.wx + i * 7, tile.wz + i * 19, 811);
            const k2 = hash2D(tile.wx - i * 13, tile.wz - i * 5, 853);
            const s = sxMin + k1 * (sxMax - sxMin);
            groundBoxes.push({
                x: wx + (k1 - 0.5) * 0.68,
                y: wy + syVal * 0.5,
                z: wz + (k2 - 0.5) * 0.68,
                sx: s, sy: syVal, sz: s * (0.75 + k2 * 0.45),
                col: i % 2 === 0 ? colA : colB,
                ry: k2 * Math.PI
            });
        }
    };

    // Seasonal natural grass palettes (harmonized with terrain grass tints)
    const meadowCol = isWinter
        ? pickShade(0x9ea8a0, 0xb2bdb6, 0x8d9990)
        : (isAutumn
            ? pickShade(0x9a8f3d, 0xb2993d, 0x7e8236)
            : (isSummer
                ? pickShade(0x639932, 0x74ab3c, 0x52872a)
                : pickShade(0x4f912c, 0x62a636, 0x428026)));

    const forestCol = isWinter
        ? pickShade(0x839188, 0x99a89f, 0x74827a)
        : (isAutumn
            ? pickShade(0x7c7834, 0x948338, 0x696b2e)
            : pickShade(0x3a732b, 0x4b8734, 0x2f6324));

    const fernCol = isWinter
        ? pickShade(0x7f948a, 0x94a89e, 0x6f857b)
        : (isAutumn
            ? pickShade(0x6e7d30, 0x888a34, 0x5c6b29)
            : pickShade(0x2f7531, 0x428c3b, 0x26632a));

    const flowerTint = pickShade(0xffffff, 0xfff8eb, 0xf2f7ff);

    // 2. Swamp & Riverbank cattails (strictly adjacent to real water — lush in Swamps & Rivers, rare elsewhere!)
    if (adjacentWater && !isWinter && ab !== BIOMES.SAND_DESERT && ab !== BIOMES.SALT_FLATS && ab !== BIOMES.VOLCANIC_CALDERA) {
        const isSwamp = (ab === BIOMES.CYPRESS_SWAMP || ab === BIOMES.PEAT_BOG);
        const isTrueRiver = (tile.riverProximity || 0) > 0.35;
        const reedOdds = isSwamp ? 0.42 : (isTrueRiver ? 0.24 : 0.015);
        if (fernPatch > (isSwamp ? 0.36 : (isTrueRiver ? 0.46 : 0.72)) && h1 < reedOdds) {
            pushCard(reedCards, 0.92 + h2 * 0.25, 0.92 + h3 * 0.30, 0xf2f7ee, 0.18);
            return;
        }
    }

    // 3. Biome-specific layered grass fields (short + medium + tall swaying grass), ferns, wildflowers & floor detail
    if (ab === BIOMES.MEADOW || ab === BIOMES.SUNLIT_PLAINS) {
        if (grassPatch > 0.26) {
            const density = (grassPatch - 0.26) / 0.74;
            if (h1 < 0.40 + density * 0.56) {
                if (grassPatch > 0.68 && h2 < 0.24) {
                    // Large / Tall waving meadow grass (~1.30–1.72m)
                    pushCard(tallGrassCards, 0.94 + h2 * 0.30, 0.84 + h3 * 0.28, meadowCol, 0.24);
                } else if (grassPatch > 0.38 && h2 < 0.60) {
                    // Medium lush grass (~0.58–0.80m)
                    pushCard(grassCards, 0.88 + h2 * 0.28, 0.68 + h3 * 0.26, meadowCol, 0.26);
                } else {
                    // Low soft turf grass (~0.30–0.44m)
                    pushCard(grassCards, 0.82 + h2 * 0.24, 0.35 + h3 * 0.16, meadowCol, 0.28);
                }
            }
            if (!isWinter && flowerPatch > 0.62 && h1 < 0.44) {
                pushCard(flowerCards, 0.84 + h2 * 0.28, 0.54 + h3 * 0.26, flowerTint, 0.26, 31);
            }
        } else if (h1 < 0.08) {
            addGroundChips(2, 0x82878c, 0x6b7075, 0.09, 0.16, 0.05);
        }
    } else if (ab === BIOMES.ALPINE_MEADOW) {
        // Layered alpine meadow: short grass, tall swaying mountain grass, and blooming alpine wildflowers!
        if (grassPatch > 0.26 && h1 < 0.76) {
            if (grassPatch > 0.68 && h2 < 0.22) {
                pushCard(tallGrassCards, 0.92 + h2 * 0.30, 0.82 + h3 * 0.28, meadowCol, 0.24);
            } else if (grassPatch > 0.38 && h2 < 0.58) {
                pushCard(grassCards, 0.88 + h2 * 0.28, 0.66 + h3 * 0.24, meadowCol, 0.26);
            } else {
                pushCard(grassCards, 0.82 + h2 * 0.24, 0.34 + h3 * 0.16, meadowCol, 0.28);
            }
            if (!isWinter && flowerPatch > 0.56 && h3 < 0.46) {
                pushCard(flowerCards, 0.84 + h2 * 0.26, 0.54 + h1 * 0.24, flowerTint, 0.28, 23);
            }
        } else if (h1 < 0.10) {
            addGroundChips(2, 0x7c838a, 0x626870, 0.11, 0.20, 0.06);
        }
    } else if (ab === BIOMES.WOODLAND || ab === BIOMES.ANCIENT_GROVE || ab === BIOMES.REDWOOD_FOREST) {
        // Shaded woodland floor: lush fern pockets, layered tall/short grass glades, leaf litter & toadstools
        if (!isWinter && fernPatch > 0.48 && h1 < 0.54) {
            const fScale = ab === BIOMES.ANCIENT_GROVE ? 1.18 : 0.98;
            pushCard(fernCards, (0.92 + h2 * 0.34) * fScale, (0.62 + h3 * 0.32) * fScale, fernCol, 0.25);
        } else if (grassPatch > 0.30 && h1 < 0.68) {
            if (grassPatch > 0.70 && h2 < 0.20) {
                pushCard(tallGrassCards, 0.90 + h2 * 0.30, 0.80 + h3 * 0.28, forestCol, 0.25);
            } else if (grassPatch > 0.41 && h2 < 0.56) {
                pushCard(grassCards, 0.86 + h2 * 0.28, 0.66 + h3 * 0.24, forestCol, 0.27);
            } else {
                pushCard(grassCards, 0.82 + h2 * 0.24, 0.34 + h3 * 0.16, forestCol, 0.28);
            }
        } else if (h1 < 0.22) {
            addGroundChips(2, isAutumn ? 0xb86228 : 0x4b5e2e, isAutumn ? 0xd49635 : 0x634b35, 0.14, 0.24, 0.028);
        } else if (!isWinter && h1 > 0.965) {
            const ox = (h2 - 0.5) * 0.45, oz = (h3 - 0.5) * 0.45;
            groundBoxes.push({ x: wx + ox, y: wy + 0.07, z: wz + oz, sx: 0.06, sy: 0.14, sz: 0.06, col: 0xe6dcc8 });
            groundBoxes.push({ x: wx + ox, y: wy + 0.16, z: wz + oz, sx: 0.16, sy: 0.07, sz: 0.16, col: h2 < 0.5 ? 0xb54834 : 0x8f6642 });
        }
    } else if (ab === BIOMES.AUTUMN_BIRCH) {
        const birchGrassCol = isWinter ? pickShade(0xaeb8c2, 0xc0cad4, 0x9aa6b0) : pickShade(0xb58d32, 0xc99f3c, 0x9c7b2c);
        if (grassPatch > 0.30 && h1 < 0.68) {
            if (grassPatch > 0.70 && h2 < 0.18) {
                pushCard(tallGrassCards, 0.92 + h2 * 0.30, 0.86 + h3 * 0.34, birchGrassCol, 0.26);
            } else {
                pushCard(grassCards, 0.86 + h2 * 0.30, 0.42 + h3 * 0.26, birchGrassCol, 0.28);
            }
        } else if (!isWinter && fernPatch > 0.56 && h1 < 0.44) {
            pushCard(fernCards, 0.88 + h2 * 0.26, 0.56 + h3 * 0.24, 0x7c8232, 0.24);
        }
        if (h2 < 0.36) {
            addGroundChips(3, 0xd48e26, 0xc45a28, 0.13, 0.22, 0.025);
        }
    } else if (ab === BIOMES.TROPICAL_JUNGLE) {
        const jCol = pickShade(0x2d8234, 0x3f9c3e, 0x24702e);
        if (fernPatch > 0.32 && h1 < 0.68) {
            pushCard(fernCards, 1.08 + h2 * 0.36, 0.78 + h3 * 0.38, jCol, 0.26);
        } else if (grassPatch > 0.24 && h1 < 0.80) {
            if (grassPatch > 0.64 && h2 < 0.28) pushCard(tallGrassCards, 0.98 + h2 * 0.34, 0.92 + h3 * 0.44, jCol, 0.26);
            else pushCard(grassCards, 0.92 + h2 * 0.30, 0.56 + h3 * 0.26, jCol, 0.26);
        }
        if (flowerPatch > 0.64 && h3 < 0.36) {
            pushCard(flowerCards, 0.88 + h2 * 0.26, 0.58 + h1 * 0.24, 0xfff0f4, 0.28, 17);
        }
    } else if (ab === BIOMES.SAVANNA) {
        const savCol = isWinter ? pickShade(0xb5a87e, 0xc4b890, 0xa39770) : pickShade(0xc2a34a, 0xd4b659, 0xad9040);
        if (grassPatch > 0.28 && h1 < 0.76) {
            if (grassPatch > 0.68 && h2 < 0.28) {
                pushCard(tallGrassCards, 0.98 + h2 * 0.36, 0.96 + h3 * 0.44, savCol, 0.26);
            } else {
                pushCard(grassCards, 0.88 + h2 * 0.30, 0.48 + h3 * 0.26, savCol, 0.28);
            }
        } else if (h1 < 0.09) {
            addGroundChips(2, 0x9c8260, 0x826b4e, 0.11, 0.19, 0.055);
        }
    } else if (ab === BIOMES.TAIGA) {
        const tCol = isWinter ? pickShade(0x95a8a0, 0xb0c2ba, 0x82968e) : pickShade(0x366d46, 0x458052, 0x2c5e3d);
        if (!isWinter && fernPatch > 0.50 && h1 < 0.48) {
            pushCard(fernCards, 0.88 + h2 * 0.28, 0.58 + h3 * 0.26, tCol, 0.24);
        } else if (grassPatch > 0.36 && h1 < 0.58) {
            if (grassPatch > 0.72 && h2 < 0.16) {
                pushCard(tallGrassCards, 0.86 + h2 * 0.28, 0.78 + h3 * 0.30, tCol, 0.25);
            } else {
                pushCard(grassCards, 0.82 + h2 * 0.28, 0.38 + h3 * 0.22, tCol, 0.26);
            }
        } else if (h1 < 0.14) {
            addGroundChips(2, 0x5c4938, 0x6f757a, 0.11, 0.20, 0.04);
        }
    } else if (ab === BIOMES.HEATHER_MOOR) {
        const hCol = isWinter ? pickShade(0x9ca6b0, 0xb0bac4, 0x8b959e) : pickShade(0x8c4f7e, 0xa86496, 0x697540);
        if (grassPatch > 0.28 && h1 < 0.70) {
            if (grassPatch > 0.70 && h2 < 0.18) {
                pushCard(tallGrassCards, 0.90 + h2 * 0.30, 0.82 + h3 * 0.32, hCol, 0.26);
            } else {
                pushCard(grassCards, 0.86 + h2 * 0.32, 0.44 + h3 * 0.24, hCol, 0.28);
            }
        } else if (h1 < 0.10) {
            addGroundChips(2, 0x646c73, 0x4f565c, 0.11, 0.19, 0.055);
        }
    } else if (ab === BIOMES.CYPRESS_SWAMP || ab === BIOMES.PEAT_BOG) {
        const swCol = pickShade(0x4b752c, 0x5d8736, 0x3b6326);
        if (fernPatch > 0.42 && h1 < 0.52) {
            pushCard(reedCards, 0.94 + h2 * 0.34, 1.05 + h3 * 0.42, 0xe8f2e4, 0.24);
        } else if (grassPatch > 0.30 && h1 < 0.68) {
            if (grassPatch > 0.70 && h2 < 0.18) {
                pushCard(tallGrassCards, 0.92 + h2 * 0.30, 0.88 + h3 * 0.36, swCol, 0.26);
            } else {
                pushCard(grassCards, 0.88 + h2 * 0.30, 0.48 + h3 * 0.28, swCol, 0.26);
            }
        } else if (!isWinter && h1 < 0.26) {
            pushCard(fernCards, 0.90 + h2 * 0.26, 0.60 + h3 * 0.24, fernCol, 0.24);
        }
    } else if (ab === BIOMES.SAND || ab === BIOMES.ISLAND_SHORE) {
        if (grassPatch > 0.70 && h1 < 0.16) {
            pushCard(tallGrassCards, 0.86 + h2 * 0.28, 0.72 + h3 * 0.34, pickShade(0x95a852, 0xb0ba62, 0x839648), 0.24);
        } else if (h1 < 0.12) {
            addGroundChips(2, 0xc9c2b2, 0x9c9689, 0.08, 0.15, 0.045);
        }
    } else if (ab === BIOMES.SAND_DESERT || ab === BIOMES.CANYON_MESA) {
        if (grassPatch > 0.68 && h1 < 0.22) {
            pushCard(grassCards, 0.76 + h2 * 0.24, 0.38 + h3 * 0.20, pickShade(0x9c8b52, 0x857846, 0xb09d5e), 0.24);
        } else if (h1 < 0.12) {
            addGroundChips(2, ab === BIOMES.CANYON_MESA ? 0xa35436 : 0xc9a977, 0x8a6d49, 0.10, 0.18, 0.05);
        }
    } else if (ab === BIOMES.MOUNTAINS || ab === BIOMES.ALPINE || ab === BIOMES.BASALT_SCREE || ab === BIOMES.VOLCANIC_CALDERA) {
        if (ab === BIOMES.ALPINE && !isWinter && grassPatch > 0.60 && h1 < 0.30) {
            pushCard(grassCards, 0.74 + h2 * 0.22, 0.34 + h3 * 0.18, 0x5c7848, 0.24);
        } else if (h1 < 0.14) {
            const rA = (ab === BIOMES.ALPINE || ab === BIOMES.MOUNTAINS) ? 0x737a82 : 0x36343b;
            const rB = (ab === BIOMES.ALPINE || ab === BIOMES.MOUNTAINS) ? 0x5c636b : 0x4a4650;
            addGroundChips(2, rA, rB, 0.12, 0.22, 0.065);
        }
    } else if (ab === BIOMES.SNOWY_TUNDRA || ab === BIOMES.SNOW_PEAK) {
        if (ab === BIOMES.SNOWY_TUNDRA && grassPatch > 0.58 && h1 < 0.28) {
            pushCard(grassCards, 0.76 + h2 * 0.24, 0.34 + h3 * 0.18, pickShade(0x8e9e97, 0xa8b5ae, 0x7c8c85), 0.24);
        } else if (h1 < 0.12) {
            addGroundChips(2, 0x7e8a94, 0x9aa7b2, 0.09, 0.17, 0.05);
        }
    }
}

function populateInstancedProp(tile, chunk, world, season, barkBoxes, foliageBoxes, clutterBoxes, berryBoxes) {
    const h = hash2D(tile.wx, tile.wz, 211);
    const hVar = hash2D(tile.wx, tile.wz, 337);
    const ab = tile.biome;
    if (!ab.walkable || ab.liquid) return;

    const treeCell = (Math.abs(tile.wx) % 3 === 0) && (Math.abs(tile.wz) % 3 === 0);
    const rockCell = (Math.abs(tile.wx + 1) % 3 === 0) && (Math.abs(tile.wz + 1) % 3 === 0);

    let type = null;
    if (ab === BIOMES.REDWOOD_FOREST) {
        if (treeCell && h < 0.28) type = 'redwood_tree';
        else if (h < 0.032) type = 'fern';
        else if (h < 0.052) type = 'fallen_branch';
        else if (h < 0.068) type = 'mushroom_cluster';
        else if (rockCell && h < 0.11) type = 'moss_boulder';
    } else if (ab === BIOMES.MOUNTAINS) {
        if (treeCell && h < 0.14) type = 'pine_tree';
        else if (rockCell && h < 0.16) type = 'flint_node';
        else if (rockCell && h < 0.25) type = 'moss_boulder';
        else if (rockCell && h < 0.30) type = 'obsidian_node';
    } else if (ab === BIOMES.ANCIENT_GROVE) {
        if (treeCell && h < 0.26) type = 'ancient_tree';
        else if (h < 0.026) type = 'berry_bush';
        else if (h < 0.050) type = 'fern';
        else if (h < 0.068) type = 'fallen_branch';
        else if (h < 0.082) type = 'mushroom_cluster';
        else if (rockCell && h < 0.11) type = 'moss_boulder';
        else if (h < 0.094) type = 'yarrow_herb';
    } else if (ab === BIOMES.WOODLAND) {
        if (treeCell && h < 0.28) type = 'oak_tree';
        else if (h < 0.026) type = 'berry_bush';
        else if (h < 0.048) type = 'fern';
        else if (h < 0.054) type = 'shrub';
        else if (h < 0.080) type = 'fallen_branch';
        else if (h < 0.092) type = 'mushroom_cluster';
        else if (h < 0.104) type = 'yarrow_herb';
    } else if (ab === BIOMES.AUTUMN_BIRCH) {
        if (treeCell && h < 0.28) type = 'birch_tree';
        else if (h < 0.032) type = 'wildflower';
        else if (h < 0.052) type = 'fern';
        else if (h < 0.070) type = 'fallen_branch';
        else if (h < 0.084) type = 'yarrow_herb';
    } else if (ab === BIOMES.TAIGA) {
        if (treeCell && h < 0.30) type = 'pine_tree';
        else if (h < 0.026) type = 'fern';
        else if (h < 0.046) type = 'fallen_branch';
        else if (h < 0.051) type = 'shrub';
        else if (rockCell && h < 0.10) type = 'flint_node';
    } else if (ab === BIOMES.PEAT_BOG) {
        if (h < 0.025) type = 'fern';
        else if (h < 0.100) type = 'fallen_branch';
        else if (h < 0.116) type = 'mushroom_cluster';
        else if (h < 0.130) type = 'berry_bush';
    } else if (ab === BIOMES.HEATHER_MOOR) {
        if (h < 0.060) type = 'heather_shrub';
        else if (rockCell && h < 0.10) type = 'moss_boulder';
        else if (rockCell && h < 0.16) type = 'flint_node';
        else if (h < 0.076) type = 'yarrow_herb';
    } else if (ab === BIOMES.CANYON_MESA) {
        if (rockCell && h < 0.10) type = 'redrock_hoodoo';
        else if (rockCell && h < 0.17) type = 'flint_node';
        else if (h < 0.022) type = 'desert_cactus';
        else if (h < 0.038) type = 'heather_shrub';
    } else if (ab === BIOMES.VOLCANIC_CALDERA) {
        if (rockCell && h < 0.14) type = 'obsidian_node';
        else if (rockCell && h < 0.20) type = 'caldera_vent';
    } else if (ab === BIOMES.MEADOW) {
        if (treeCell && h < 0.055) type = 'plains_oak';
        else if (h < 0.024) type = 'berry_bush';
        else if (h < 0.030) type = 'shrub';
        else if (h < 0.054) type = 'tall_grass';
        else if (h < 0.106) type = 'wildflower';
        else if (h < 0.120) type = 'yarrow_herb';
    } else if (ab === BIOMES.BASALT_SCREE) {
        if (rockCell && h < 0.14) type = 'obsidian_node';
        else if (rockCell && h < 0.23) type = 'flint_node';
        else if (rockCell && h < 0.30) type = 'moss_boulder';
    } else if (ab === BIOMES.ALPINE) {
        if (rockCell && h < 0.08) type = 'obsidian_node';
        else if (rockCell && h < 0.17) type = 'flint_node';
        else if (rockCell && h < 0.24) type = 'moss_boulder';
        else if (treeCell && h < 0.09) type = 'pine_tree';
    } else if (ab === BIOMES.SNOW_PEAK) {
        if (rockCell && h < 0.042) type = 'ice_spire';
        else if (rockCell && h < 0.16) type = 'flint_node';
    } else if (ab === BIOMES.SAND || ab === BIOMES.ISLAND_SHORE) {
        if (ab === BIOMES.ISLAND_SHORE && treeCell && h < 0.16) type = 'oak_tree';
        else if (rockCell && h < 0.11) type = 'flint_node';
        else if (h < 0.012) type = 'fallen_branch';
    } else if (ab === BIOMES.SAND_DESERT) {
        if (rockCell && h < 0.04) type = 'redrock_hoodoo';
        else if (rockCell && h < 0.09) type = 'flint_node';
        else if (h < 0.014) type = 'shrub';
    } else if (ab === BIOMES.SALT_FLATS) {
        if (rockCell && h < 0.05) type = 'flint_node';
    } else if (ab === BIOMES.SUNLIT_PLAINS) {
        if (treeCell && h < 0.036) type = 'plains_oak';
        else if (h < 0.010) type = 'shrub';
        else if (h < 0.044) type = 'tall_grass';
        else if (h < 0.096) type = 'wildflower';
        else if (h < 0.110) type = 'yarrow_herb';
    } else if (ab === BIOMES.SAVANNA) {
        if (treeCell && h < 0.095) type = 'acacia_tree';
        else if (h < 0.010) type = 'shrub';
        else if (h < 0.042) type = 'tall_grass';
        else if (rockCell && h < 0.08) type = 'flint_node';
    } else if (ab === BIOMES.CYPRESS_SWAMP) {
        if (treeCell && h < 0.20) type = 'swamp_tree';
        else if (h < 0.030) type = 'fern';
        else if (h < 0.120) type = 'fern';
        else if (h < 0.140) type = 'fallen_branch';
        else if (h < 0.155) type = 'mushroom_cluster';
    } else if (ab === BIOMES.TROPICAL_JUNGLE) {
        if (treeCell && h < 0.30) type = 'jungle_tree';
        else if (h < 0.045) type = 'berry_bush';
        else if (h < 0.085) type = 'fern';
        else if (h < 0.115) type = 'tall_grass';
        else if (h < 0.135) type = 'fallen_branch';
    } else if (ab === BIOMES.SNOWY_TUNDRA) {
        if (treeCell && h < 0.075) type = 'pine_tree';
        else if (rockCell && h < 0.032) type = 'ice_spire';
        else if (rockCell && h < 0.12) type = 'flint_node';
    } else if (ab === BIOMES.ALPINE_MEADOW) {
        if (treeCell && h < 0.10) type = 'pine_tree';
        else if (h < 0.010) type = 'shrub';
        else if (h < 0.070) type = 'wildflower';
        else if (h < 0.095) type = 'yarrow_herb';
        else if (rockCell && h < 0.12) type = 'moss_boulder';
    } else if (ab === BIOMES.GLACIAL_ICE_PEAKS) {
        if (rockCell && h < 0.055) type = 'ice_spire';
    }
    let orePebbleMeta = null;
    if (!type && !tile.biome.liquid && window.AE.getSurfaceOreMarkerAt) {
        const pH = hash2D(tile.wx, tile.wz, 919);
        if (pH < 0.075) {
            const marker = window.AE.getSurfaceOreMarkerAt(tile.wx, tile.wz, tile.height - 1, chunk._oreDiscs || null);
            if (marker) {
                type = 'ore_pebble';
                orePebbleMeta = marker;
            }
        }
    }
    if (!type) return;

    const wx = tile.wx + 0.5, wy = tile.height, wz = tile.wz + 0.5;
    const leafHex = season.leafTint.getHex();
    const leafDarkHex = _tmpCol.copy(season.leafTint).offsetHSL(0, 0, -0.05).getHex();
    const leafAncHex = _tmpCol.copy(season.leafTint).lerp(_ancLeafTint, 0.45).getHex();
    const treeYaw = (hVar - 0.5) * 0.55;
    const hScale = 0.88 + hVar * 0.28;

    const propObj = {
        type,
        label: type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
        tile, chunk,
        pos: new THREE.Vector3(wx, wy, wz),
        barkIdx: [], foliageIdx: [], clutterIdx: [], berryIdx: [],
        berryMeta: null,
        hasFruit: season.name !== 'Winter',
        regrowTimer: 0, hp: 2, blocking: false
    };

    const addBark    = (ox, oy, oz, sx, sy, sz, col, ry = 0) => { propObj.barkIdx.push(barkBoxes.length); barkBoxes.push({ x: wx + ox, y: wy + oy, z: wz + oz, sx, sy, sz, col, ry }); };
    const addFoliage = (ox, oy, oz, sx, sy, sz, col, ry = 0, rx = 0, rz = 0) => { propObj.foliageIdx.push(foliageBoxes.length); foliageBoxes.push({ x: wx + ox, y: wy + oy, z: wz + oz, sx, sy, sz, col, ry, rx, rz }); };
    const addClutter = (ox, oy, oz, sx, sy, sz, col, ry = 0, rz = 0, rx = 0) => { propObj.clutterIdx.push(clutterBoxes.length); clutterBoxes.push({ x: wx + ox, y: wy + oy, z: wz + oz, sx, sy, sz, col, ry, rz, rx }); };

    if (window.AE.buildUpgradedTreeOrBushProp && (
        (window.AE.TREE_SPECS && window.AE.TREE_SPECS[type]) ||
        (window.AE.BUSH_SPECS && window.AE.BUSH_SPECS[type])
    )) {
        const built = window.AE.buildUpgradedTreeOrBushProp({
            type, wx, wy, wz, hVar, tile, season, biome: ab, propObj,
            barkBoxes, foliageBoxes, clutterBoxes, berryBoxes, world,
            leafHex, leafDarkHex, leafAncHex
        });
        if (built) {
            const tSpec = window.AE.TREE_SPECS && window.AE.TREE_SPECS[type];
            if (tSpec) {
                propObj.hasFallingLeaves = Boolean(tSpec.hasFallingLeaves);
                propObj.canopyY = propObj.canopyHeight || tSpec.canopyY || (type === 'redwood_tree' ? 15 : (type === 'jungle_tree' ? 12 : 5.2));
                propObj.woodDrop = tSpec.woodDrop || 'oak_log';
            }
            tile.prop = propObj;
            chunk.props.push(propObj);
            world.propGrid.set(`${tile.wx},${tile.wz}`, propObj);
            return;
        }
    }

    if (type === 'oak_tree') {
        propObj.blocking = true; propObj.hp = 4;
        addBark(0, 0.26, 0, 0.92, 0.52, 0.92, 0x4e3423, treeYaw);
        addBark(0, 1.95 * hScale, 0, 0.58, 3.60 * hScale, 0.58, 0x4e3423, treeYaw);
        addFoliage(0, 4.15 * hScale, 0, 3.10, 1.55, 3.10, leafHex, treeYaw);
        addFoliage(0.95, 3.75 * hScale, 0.75, 1.75, 1.25, 1.75, leafDarkHex, treeYaw);
        addFoliage(-0.88, 3.85 * hScale, -0.72, 1.70, 1.20, 1.70, leafDarkHex, treeYaw);
        addFoliage(0, 5.40 * hScale, 0, 2.05, 1.15, 2.05, leafHex, treeYaw + 0.3);
    } else if (type === 'ancient_tree') {
        propObj.blocking = true; propObj.hp = 6;
        addBark(0, 0.45, 0, 1.45, 0.90, 1.45, 0x3b2316, treeYaw);
        addBark(0, 3.40 * hScale, 0, 0.96, 6.40 * hScale, 0.96, 0x3b2316, treeYaw);
        addFoliage(0, 6.85 * hScale, 0, 4.50, 1.75, 4.50, leafAncHex, treeYaw);
        addFoliage(0.45, 8.35 * hScale, -0.35, 3.45, 1.55, 3.45, leafAncHex, treeYaw + 0.25);
        addFoliage(-0.35, 9.65 * hScale, 0.25, 2.35, 1.25, 2.35, leafAncHex, treeYaw);
        addFoliage(0, 10.65 * hScale, 0, 1.45, 0.95, 1.45, leafAncHex, treeYaw);
    } else if (type === 'pine_tree') {
        propObj.blocking = true; propObj.hp = 4;
        addBark(0, 1.65 * hScale, 0, 0.50, 3.30 * hScale, 0.50, 0x3f281b, treeYaw);
        addFoliage(0, 2.85 * hScale, 0, 3.10, 1.25, 3.10, 0x1d4931, treeYaw);
        addFoliage(0, 4.05 * hScale, 0, 2.50, 1.20, 2.50, 0x265c3e, treeYaw + 0.35);
        addFoliage(0, 5.20 * hScale, 0, 1.90, 1.15, 1.90, 0x1d4931, treeYaw);
        addFoliage(0, 6.30 * hScale, 0, 1.30, 1.10, 1.30, 0x265c3e, treeYaw + 0.35);
        addFoliage(0, 7.35 * hScale, 0, 0.72, 1.05, 0.72, 0x1d4931, treeYaw + 0.2);
    } else if (type === 'birch_tree') {
        propObj.blocking = true; propObj.hp = 4;
        addBark(0, 2.35 * hScale, 0, 0.42, 4.70 * hScale, 0.42, 0xe2dfd7, treeYaw);
        addBark(0, 1.15 * hScale, 0, 0.45, 0.22, 0.45, 0x3b3834, treeYaw);
        addBark(0, 2.65 * hScale, 0, 0.45, 0.18, 0.45, 0x3b3834, treeYaw);
        const birchCol = season.name === 'Winter' ? 0xcbd5e1 : 0xd99b26;
        const birchAlt = season.name === 'Winter' ? 0xb4c2d1 : 0xeab308;
        addFoliage(0, 5.15 * hScale, 0, 2.75, 1.45, 2.75, birchCol, treeYaw);
        addFoliage(0.75, 4.65 * hScale, -0.55, 1.55, 1.15, 1.55, birchAlt, treeYaw);
        addFoliage(0, 6.25 * hScale, 0, 1.65, 1.05, 1.65, birchAlt, treeYaw + 0.3);
    } else if (type === 'berry_bush') {
        propObj.hp = 1;
        addFoliage(0, 0.24, 0, 0.78, 0.48, 0.78, leafHex, hVar * 1.5);
        addFoliage(0.08, 0.52, -0.06, 0.54, 0.28, 0.54, leafDarkHex, hVar * 2.1);
        propObj.berryMeta = [];
        [[-0.28, 0.38, 0.39], [0.28, 0.34, -0.39], [0.39, 0.42, 0.18]].forEach(([ox, oy, oz]) => {
            const idx = berryBoxes.length;
            propObj.berryIdx.push(idx);
            propObj.berryMeta.push({ idx, x: wx + ox, y: wy + oy, z: wz + oz });
            berryBoxes.push({ x: wx + ox, y: wy + oy, z: wz + oz, sx: 0.11, sy: 0.11, sz: 0.11, col: 0xe0485e, hidden: !propObj.hasFruit });
        });
        world.berryBushes.push(propObj);
    } else if (type === 'shrub') {
        propObj.hp = 1;
        const sCol1 = ab === BIOMES.SAVANNA ? 0x7b8c3b : leafHex;
        const sCol2 = ab === BIOMES.SAVANNA ? 0x62732d : leafDarkHex;
        addBark(0, 0.16, 0, 0.16, 0.32, 0.16, 0x5c422c, hVar * 2);
        addFoliage(0, 0.38, 0, 0.86, 0.46, 0.86, sCol1, hVar * 1.8);
        addFoliage(0.24, 0.52, -0.18, 0.52, 0.34, 0.52, sCol2, hVar * 2.5);
        addFoliage(-0.22, 0.46, 0.20, 0.48, 0.30, 0.48, sCol1, hVar);
    } else if (type === 'fern') {
        propObj.hp = 1;
        const fCol1 = season.name === 'Winter' ? 0x8ea398 : 0x2f7532;
        const fCol2 = season.name === 'Winter' ? 0xa7b8af : 0x458f3d;
        for (let i = 0; i < 5; i++) {
            const ang = (i / 5) * Math.PI * 2 + hVar * 2.0;
            addFoliage(Math.cos(ang) * 0.18, 0.22, Math.sin(ang) * 0.18, 0.14, 0.52, 0.05, i % 2 === 0 ? fCol1 : fCol2, ang, Math.sin(ang) * 0.68, -Math.cos(ang) * 0.68);
        }
    } else if (type === 'mushroom_cluster') {
        propObj.hp = 1;
        const capA = (tile.wx + tile.wz) % 3 === 0 ? 0xc44536 : 0x9c6b43;
        const capB = (tile.wx + tile.wz) % 3 === 0 ? 0xd96648 : 0xb58559;
        [[-0.14, 0.18, 0.10, 0.20, capA], [0.16, 0.13, -0.08, 0.15, capB], [0.02, 0.10, 0.16, 0.12, capA]].forEach(([ox, sh, oz, cs, cc]) => {
            addClutter(ox, sh * 0.5, oz, 0.06, sh, 0.06, 0xe8dec8);
            addClutter(ox, sh + 0.04, oz, cs, 0.08, cs, cc, hVar * 2);
        });
    } else if (type === 'desert_cactus') {
        propObj.blocking = true; propObj.hp = 2;
        const cCol = 0x3f7a44;
        const cDark = 0x316336;
        addClutter(0, 0.78, 0, 0.34, 1.56, 0.34, cCol);
        addClutter(0.28, 0.88, 0, 0.24, 0.20, 0.22, cDark);
        addClutter(0.36, 1.14, 0, 0.20, 0.46, 0.20, cCol);
        if (hVar > 0.35) {
            addClutter(-0.28, 0.68, 0, 0.24, 0.20, 0.22, cDark);
            addClutter(-0.36, 0.92, 0, 0.20, 0.42, 0.20, cCol);
        }
    } else if (type === 'obsidian_node') {
        propObj.hp = 3;
        addClutter(0, 0.22, 0, 0.74, 0.44, 0.68, 0x262936, 0.3);
        addClutter(0.10, 0.42, -0.05, 0.32, 0.56, 0.28, 0x4c1d95, 0.6, -0.2);
    } else if (type === 'ore_pebble' && orePebbleMeta) {
        propObj.hp = 1;
        propObj.oreDrop = orePebbleMeta.drop;
        propObj.label = `${orePebbleMeta.name} Pebble`;
        // Cluster of 3 tiny angled surface pebbles tinted with host rock + bright ore mineral color!
        const rCol = orePebbleMeta.rockColor || 0x6b7075;
        const oCol = orePebbleMeta.oreColor || 0xd97736;
        addClutter(-0.12, 0.055,  0.08, 0.19, 0.11, 0.16, rCol, hVar * 2.1, 0.12);
        addClutter(-0.10, 0.095,  0.09, 0.10, 0.06, 0.09, oCol, hVar * 1.4);
        addClutter( 0.14, 0.045, -0.09, 0.15, 0.09, 0.13, rCol, hVar * 3.3, -0.15);
        addClutter( 0.15, 0.080, -0.08, 0.09, 0.05, 0.08, oCol, hVar * 0.9);
        addClutter( 0.02, 0.038,  0.18, 0.12, 0.075, 0.11, oCol, hVar * 4.2, 0.18);
    } else if (type === 'flint_node') {
        propObj.hp = 2;
        addClutter(0, 0.17, 0, 0.68, 0.34, 0.58, 0x525c6b, 0.2);
        addClutter(0.12, 0.24, -0.08, 0.36, 0.44, 0.32, 0x1e2733, 0.4, -0.2);
    } else if (type === 'moss_boulder') {
        propObj.blocking = true; propObj.hp = 3;
        addClutter(0, 0.29, 0, 0.84, 0.58, 0.78, 0x525c6b, hVar);
        addClutter(0, 0.62, 0, 0.76, 0.16, 0.70, season.name === 'Winter' ? 0xdbe6ef : 0x3f7a44, hVar);
    } else if (type === 'redrock_hoodoo') {
        propObj.blocking = true; propObj.hp = 4;
        addClutter(0, 1.10, 0, 0.95, 2.20, 0.95, 0xa85232);
        addClutter(0, 2.45, 0, 0.65, 0.85, 0.65, 0x8f3f24);
        addClutter(0, 3.15, 0, 1.25, 0.65, 1.25, 0xc26940);
    } else if (type === 'caldera_vent') {
        propObj.blocking = true; propObj.hp = 4;
        addClutter(0, 0.45, 0, 1.10, 0.90, 1.10, 0x262229);
        addClutter(0, 1.05, 0, 0.72, 0.50, 0.72, 0x1c181f);
        addClutter(0, 1.32, 0, 0.42, 0.14, 0.42, 0xea580c);
    } else if (type === 'ice_spire') {
        propObj.blocking = true; propObj.hp = 3;
        // Grounded frost-crusted alpine boulder with tapered glacial crystal shards
        addClutter(0, 0.28, 0, 1.18, 0.56, 1.08, 0x697682, hVar * 2.0);
        addClutter(-0.08, 0.82, 0.04, 0.52, 1.15, 0.48, 0x8ec4e8, 0.35, 0.10, -0.08);
        addClutter(-0.10, 1.45, 0.06, 0.28, 0.42, 0.26, 0xcce8fa, 0.35, 0.10, -0.08);
        addClutter(0.32, 0.62, -0.20, 0.36, 0.82, 0.34, 0xb5dcf5, 0.75, -0.14, 0.16);
        addClutter(-0.34, 0.48, -0.16, 0.30, 0.56, 0.30, 0x7cb3d9, 1.2, 0.16, 0.14);
    } else if (type === 'wildflower') {
        propObj.hp = 1;
        const petals = [0xf5c84c, 0xc084fc, 0x6ea8f5, 0xf2798f, 0xfaf7e8];
        const pCol1 = petals[Math.abs(tile.wx + tile.wz) % petals.length];
        const pCol2 = petals[Math.abs(tile.wx * 3 + tile.wz) % petals.length];
        [[-0.16, 0.30, 0.12, pCol1], [0.14, 0.36, -0.10, pCol2], [0.02, 0.26, -0.18, pCol1]].forEach(([ox, sh, oz, pc]) => {
            addFoliage(ox, sh * 0.5, oz, 0.055, sh, 0.055, 0x4d7c18, hVar, (ox) * 0.5);
            addFoliage(ox, sh + 0.04, oz, 0.16, 0.09, 0.16, pc, hVar * 2);
        });
    } else if (type === 'heather_shrub') {
        propObj.hp = 1;
        const hc = season.name === 'Winter' ? 0xcbd5e1 : 0x9c5e8c;
        const hc2 = season.name === 'Winter' ? 0xb4c2cf : 0xb874a6;
        addFoliage(0, 0.18, 0, 0.64, 0.30, 0.64, hc, hVar);
        addFoliage(0.14, 0.34, -0.10, 0.36, 0.22, 0.36, hc2, hVar + 0.6);
        addFoliage(-0.16, 0.28, 0.12, 0.32, 0.18, 0.32, 0x5c7540, hVar);
    } else if (type === 'fallen_branch') {
        propObj.hp = 1;
        addClutter(0, 0.08, 0, 0.90, 0.14, 0.16, 0x6b4c35, hVar * Math.PI);
        addClutter(0.18, 0.10, 0.12, 0.36, 0.09, 0.09, 0x593d29, hVar * Math.PI + 0.7);
    } else if (type === 'yarrow_herb') {
        propObj.hp = 1;
        [[-0.12, 0.34, 0.08], [0.10, 0.38, -0.06], [0.02, 0.28, 0.14]].forEach(([ox, sh, oz]) => {
            addFoliage(ox, sh * 0.5, oz, 0.055, sh, 0.055, 0x3f7a44);
            addFoliage(ox, sh + 0.04, oz, 0.17, 0.08, 0.17, 0xeee078, hVar * 2);
        });
    } else if (type === 'reeds') {
        propObj.hp = 1;
        [[-0.18, 0.76, -0.12], [0.16, 0.88, 0.10], [-0.04, 0.68, 0.18], [0.14, 0.72, -0.16]].forEach(([ox, sh, oz], idx) => {
            addFoliage(ox, sh * 0.5, oz, 0.065, sh, 0.065, idx % 2 === 0 ? 0x5c8f22 : 0x6fa12d, 0, ox * 0.4, oz * 0.4);
            if (idx < 2) {
                addFoliage(ox, sh - 0.10, oz, 0.10, 0.20, 0.10, 0x593922);
            }
        });
    } else if (type === 'tall_grass') {
        propObj.hp = 1;
        const gc1 = ab === BIOMES.SAVANNA ? 0xbda048 : (season.name === 'Winter' ? 0x9aa89e : 0x4b8524);
        const gc2 = ab === BIOMES.SAVANNA ? 0xd1b55c : (season.name === 'Winter' ? 0xb5c2b8 : 0x629e31);
        [[-0.18, 0.58, -0.14, 0.16, -0.14], [0.16, 0.68, 0.12, -0.14, 0.16], [-0.08, 0.62, 0.18, -0.18, -0.10], [0.18, 0.52, -0.14, 0.14, 0.18], [0.0, 0.72, 0.0, 0.05, -0.05]].forEach(([ox, sh, oz, rx, rz], idx) => {
            addFoliage(ox, sh * 0.5, oz, 0.07, sh, 0.07, idx % 2 === 0 ? gc1 : gc2, hVar + idx, rx, rz);
        });
    }

    tile.prop = propObj;
    chunk.props.push(propObj);
    world.propGrid.set(`${tile.wx},${tile.wz}`, propObj);
}

function unloadChunk(key, world, engine) {
    const chunk = world.chunks.get(key);
    if (!chunk) return;

    if (chunk.solidMesh) { engine.terrainGroup.remove(chunk.solidMesh); chunk.solidMesh.geometry.dispose(); }
    if (chunk.oreMesh) { engine.terrainGroup.remove(chunk.oreMesh); chunk.oreMesh.geometry.dispose(); }
    if (chunk.turfSideMesh) { engine.terrainGroup.remove(chunk.turfSideMesh); chunk.turfSideMesh.geometry.dispose(); }
    if (chunk.snowSideMesh) { engine.terrainGroup.remove(chunk.snowSideMesh); chunk.snowSideMesh.geometry.dispose(); }
    if (chunk.snowTopMesh)  { engine.terrainGroup.remove(chunk.snowTopMesh);  chunk.snowTopMesh.geometry.dispose(); }
    if (chunk.logSideMesh)  { engine.terrainGroup.remove(chunk.logSideMesh);  chunk.logSideMesh.geometry.dispose(); }
    if (chunk.logTopMesh)   { engine.terrainGroup.remove(chunk.logTopMesh);   chunk.logTopMesh.geometry.dispose(); }
    if (chunk.planksMesh)   { engine.terrainGroup.remove(chunk.planksMesh);   chunk.planksMesh.geometry.dispose(); }
    if (chunk.waterMesh) { engine.terrainGroup.remove(chunk.waterMesh); chunk.waterMesh.geometry.dispose(); }
    if (chunk.stationGroup) { engine.terrainGroup.remove(chunk.stationGroup); chunk.stationGroup = null; }
    if (chunk.underwaterGroup) { engine.propsGroup.remove(chunk.underwaterGroup); disposeObject3D(chunk.underwaterGroup); chunk.underwaterGroup = null; }
    chunk.underwaterSway = [];

    const releaseInst = (group, inst) => { if (inst) { group.remove(inst); inst.dispose(); } };
    releaseInst(engine.propsGroup, chunk.barkInst);
    releaseInst(engine.propsGroup, chunk.foliageInst);
    releaseInst(engine.propsGroup, chunk.clutterInst);
    releaseInst(engine.propsGroup, chunk.berryInst);
    releaseInst(engine.propsGroup, chunk.grassInst);
    releaseInst(engine.propsGroup, chunk.tallGrassInst);
    releaseInst(engine.propsGroup, chunk.fernInst);
    releaseInst(engine.propsGroup, chunk.flowerInst);
    releaseInst(engine.propsGroup, chunk.reedInst);
    releaseInst(engine.propsGroup, chunk.kelpInst);
    releaseInst(engine.propsGroup, chunk.seagrassInst);
    releaseInst(engine.propsGroup, chunk.coralInst);
    releaseInst(engine.propsGroup, chunk.groundInst);

    if (chunk.poiMesh) {
        engine.propsGroup.remove(chunk.poiMesh);
        disposeObject3D(chunk.poiMesh);
        if (chunk.poiId) {
            const poi = world.pois.get(chunk.poiId);
            if (poi) poi.visuals = null;
        }
    }

    for (let i = 0; i < chunk.props.length; i++) {
        const p = chunk.props[i];
        world.propGrid.delete(`${p.tile.wx},${p.tile.wz}`);
        if (p.type === 'berry_bush') {
            const bi = world.berryBushes.indexOf(p);
            if (bi !== -1) world.berryBushes.splice(bi, 1);
        }
    }

    const startX = chunk.cx * CHUNK_SIZE;
    const startZ = chunk.cz * CHUNK_SIZE;
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
            world.tiles.delete(`${startX + lx},${startZ + lz}`);
        }
    }

    world.chunks.delete(key);
}

// Breakable ambient grass, ferns, flowers & cattails!
function breakAmbientFoliageAt(world, wx, wz, particles, player, onInventoryChange, silent = false) {
    const ix = Math.floor(wx), iz = Math.floor(wz);
    const cx = Math.floor(ix / CHUNK_SIZE), cz = Math.floor(iz / CHUNK_SIZE);
    const ch = world.chunks.get(`${cx},${cz}`);
    if (!ch || !ch.foliageByTile) return false;
    const lx = ix - cx * CHUNK_SIZE, lz = iz - cz * CHUNK_SIZE;
    const key = `${lx},${lz}`;
    const list = ch.foliageByTile.get(key);
    if (!list || list.length === 0) return false;

    dummyObj.position.set(0, -100, 0);
    dummyObj.scale.set(0, 0, 0);
    dummyObj.updateMatrix();
    const touched = new Set();
    for (let i = 0; i < list.length; i++) {
        const inst = ch[list[i].layer];
        if (inst) {
            inst.setMatrixAt(list[i].idx, dummyObj.matrix);
            touched.add(inst);
        }
    }
    for (const inst of touched) inst.instanceMatrix.needsUpdate = true;
    ch.foliageByTile.delete(key);
    world.harvestedTiles.add(`${ix},${iz}`);

    if (!silent) {
        const tile = world.tiles.get(`${ix},${iz}`);
        const fy = tile ? tile.height + 0.3 : (player ? player.pos.y + 0.3 : 34);
        if (particles) particles.spawnBurst(new THREE.Vector3(ix + 0.5, fy, iz + 0.5), 0x5c9638, 6);
        if (window.AE.soundEngine && window.AE.soundEngine.playGrassHarvest) window.AE.soundEngine.playGrassHarvest();
        if (player && window.AE.addItem && Math.random() < 0.45) {
            window.AE.addItem(player, 'fiber', 1, onInventoryChange);
            if (window.AE.spawnFloatingPopup) window.AE.spawnFloatingPopup(new THREE.Vector3(ix + 0.5, fy + 0.4, iz + 0.5), '+1 Fiber', 'loot');
        }
    }
    return true;
}

function updateLoadedChunks(playerPos, world, engine, spawnWildlifeCb, paintChunkMap, forceImmediate = false) {
    const pcx = Math.floor(playerPos.x / CHUNK_SIZE);
    const pcz = Math.floor(playerPos.z / CHUNK_SIZE);
    const pModsMap = (world._playerRef && window.AE.getProfessionModifiers) ? window.AE.getProfessionModifiers(world._playerRef) : null;
    const mapBoostR = (pModsMap && pModsMap.mapRevealMult && pModsMap.mapRevealMult > 1.15) ? 1 : 0;
    const viewR = (window.AE.VIEW_CHUNK_RADIUS || VIEW_CHUNK_RADIUS || 6) + mapBoostR;
    const unloadR = (window.AE.UNLOAD_CHUNK_RADIUS || (viewR + 2)) + mapBoostR;

    let generatedThisTick = 0;
    for (let r = 0; r <= viewR; r++) {
        for (let dx = -r; dx <= r; dx++) {
            for (let dz = -r; dz <= r; dz++) {
                if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
                const key = `${pcx + dx},${pcz + dz}`;
                if (!world.chunks.has(key)) {
                    generateChunk(pcx + dx, pcz + dz, world, engine, spawnWildlifeCb, paintChunkMap, !forceImmediate);
                    generatedThisTick++;
                    if (forceImmediate && r > 2) return;
                    if (!forceImmediate && generatedThisTick >= 2) break;
                }
            }
            if (!forceImmediate && generatedThisTick >= 2) break;
        }
        if (!forceImmediate && generatedThisTick >= 2) break;
    }

    // Flush up to 2 dirty neighbor chunk remeshes per tick + distance-cull distant ambient foliage for high FPS!
    let remeshed = 0;
    for (const [key, chunk] of world.chunks.entries()) {
        const dcx = Math.abs(chunk.cx - pcx);
        const dcz = Math.abs(chunk.cz - pcz);
        if (dcx > unloadR || dcz > unloadR) {
            unloadChunk(key, world, engine);
            continue;
        }
        if (chunk.meshDirty && remeshed < 2) {
            chunk.meshDirty = false;
            attachChunkMeshes(chunk, world, engine);
            remeshed++;
        }
        // Hide tiny ambient grass beyond 4 chunks (64m) to save draw calls at high render distances!
        const showFoliage = Math.max(dcx, dcz) <= 4;
        if (chunk.grassInst) chunk.grassInst.visible = showFoliage;
        if (chunk.tallGrassInst) chunk.tallGrassInst.visible = showFoliage;
        if (chunk.fernInst) chunk.fernInst.visible = showFoliage;
        if (chunk.flowerInst) chunk.flowerInst.visible = showFoliage;
        if (chunk.reedInst) chunk.reedInst.visible = showFoliage;
        if (chunk.kelpInst) chunk.kelpInst.visible = showFoliage;
        if (chunk.seagrassInst) chunk.seagrassInst.visible = showFoliage;
        if (chunk.coralInst) chunk.coralInst.visible = showFoliage;
        if (chunk.groundInst) chunk.groundInst.visible = showFoliage;
    }
}

    
function remeshChunkOnly(cx, cz, world, engine) {
    const ch = world.chunks.get(`${cx},${cz}`);
    if (ch) {
        ch.meshDirty = false;
        ch._rainTopY = null;
        attachChunkMeshes(ch, world, engine);
    }
}

function updateUnderwaterFloraSway(timeSec, world) {
    if (!world || !world.chunks) return;
    for (const ch of world.chunks.values()) {
        if (!ch.underwaterSway || ch.underwaterSway.length === 0) continue;
        for (let i = 0; i < ch.underwaterSway.length; i++) {
            const item = ch.underwaterSway[i];
            const base = Math.sin(timeSec * 1.65 + item.phase);
            for (let j = 0; j < item.parts.length; j++) {
                const p = item.parts[j];
                if (p && p.rotation) {
                    p.rotation.z = base * (0.06 + j * 0.015);
                    p.rotation.x = Math.cos(timeSec * 1.2 + item.phase + j * 0.4) * 0.04;
                }
            }
        }
    }
}

    Object.assign(window.AE, { generateChunk, plantTreeAtTile, remeshChunkAndNeighbors, remeshChunkOnly, updateUnderwaterFloraSway, hidePropInstances, setBerryFruitVisibility, breakAmbientFoliageAt, unloadChunk, updateLoadedChunks });
})();
