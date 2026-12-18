// Module: intermediate/models_upgrade/tree_bush_spec.js
// ============================================================================
// AETHELGARD v3.1 — Upgraded Biome-Height-Custom Trees & Organic Bushes
// Classic IIFE browser module (Three.js r128 compatible, no external assets).
// Drop-in companion for src/world/chunks.js (`populateInstancedProp` & `plantTreeAtTile`).
// ============================================================================
(function() {
    if (typeof window !== 'undefined') {
        window.AE = window.AE || {};
    }
    const AE_ROOT = (typeof window !== 'undefined') ? window.AE : {};

    // ========================================================================
    // 1. TREE METADATA & WOOD DROP REGISTRY
    // ========================================================================
    const TREE_SPECS = {
        plains_oak: {
            id: 'plains_oak',
            label: 'Plains Oak',
            woodDrop: 'oak_log',
            woodYield: [2, 3],
            saplingDrop: 'oak_sapling',
            hp: 3,
            minHeight: 3.5,
            maxHeight: 4.5,
            canopyRadius: 1.55,
            hasFallingLeaves: false,
            leafParticleColor: 0x5c8a38,
            biomes: ['SUNLIT_PLAINS', 'MEADOW']
        },
        oak_tree: {
            id: 'oak_tree',
            label: 'Woodland Oak',
            woodDrop: 'oak_log',
            woodYield: [3, 5],
            saplingDrop: 'oak_sapling',
            hp: 4,
            minHeight: 5.5,
            maxHeight: 7.0,
            canopyRadius: 2.35,
            hasFallingLeaves: true,
            leafParticleColor: 0x4b7832,
            biomes: ['WOODLAND', 'ISLAND_SHORE']
        },
        birch_tree: {
            id: 'birch_tree',
            label: 'Silver Birch',
            woodDrop: 'birch_log',
            woodYield: [3, 5],
            saplingDrop: 'birch_sapling',
            hp: 4,
            minHeight: 6.0,
            maxHeight: 8.0,
            canopyRadius: 2.05,
            hasFallingLeaves: true,
            leafParticleColor: 0xd99b26,
            biomes: ['AUTUMN_BIRCH']
        },
        pine_tree: {
            id: 'pine_tree',
            label: 'Boreal Pine',
            woodDrop: 'pine_log',
            woodYield: [4, 6],
            saplingDrop: 'pine_sapling',
            hp: 4,
            minHeight: 7.0,
            maxHeight: 10.0,
            canopyRadius: 2.15,
            hasFallingLeaves: false,
            leafParticleColor: 0x1e4d33,
            biomes: ['TAIGA', 'ALPINE', 'ALPINE_MEADOW', 'SNOWY_TUNDRA']
        },
        redwood_tree: {
            id: 'redwood_tree',
            label: 'Colossal Redwood',
            woodDrop: 'redwood_log',
            woodYield: [9, 14],
            saplingDrop: 'redwood_sapling',
            hp: 9,
            minHeight: 15.0,
            maxHeight: 22.0,
            canopyRadius: 3.40,
            hasFallingLeaves: true,
            leafParticleColor: 0x16422d,
            biomes: ['TAIGA', 'ANCIENT_GROVE']
        },
        jungle_tree: {
            id: 'jungle_tree',
            label: 'Canopy Jungle Tree',
            woodDrop: 'jungle_log',
            woodYield: [6, 9],
            saplingDrop: 'jungle_sapling',
            hp: 7,
            minHeight: 12.0,
            maxHeight: 16.0,
            canopyRadius: 3.85,
            hasFallingLeaves: true,
            leafParticleColor: 0x266e30,
            biomes: ['TROPICAL_JUNGLE']
        },
        swamp_tree: {
            id: 'swamp_tree',
            label: 'Swamp Oak',
            woodDrop: 'swamp_log',
            woodYield: [3, 5],
            saplingDrop: 'swamp_sapling',
            hp: 4,
            minHeight: 5.0,
            maxHeight: 6.5,
            canopyRadius: 2.55,
            hasFallingLeaves: true,
            leafParticleColor: 0x3b592c,
            biomes: ['CYPRESS_SWAMP', 'PEAT_BOG']
        },
        acacia_tree: {
            id: 'acacia_tree',
            label: 'Savanna Acacia',
            woodDrop: 'acacia_log',
            woodYield: [3, 5],
            saplingDrop: 'acacia_sapling',
            hp: 4,
            minHeight: 5.0,
            maxHeight: 7.0,
            canopyRadius: 2.75,
            hasFallingLeaves: false,
            leafParticleColor: 0x6f8033,
            biomes: ['SAVANNA']
        },
        ancient_tree: {
            id: 'ancient_tree',
            label: 'Ancient Grove Tree',
            woodDrop: 'ancient_log',
            woodYield: [7, 11],
            saplingDrop: 'ancient_sapling',
            hp: 8,
            minHeight: 11.0,
            maxHeight: 15.0,
            canopyRadius: 3.60,
            hasFallingLeaves: true,
            leafParticleColor: 0x2b4d38,
            biomes: ['ANCIENT_GROVE']
        }
    };

    const BUSH_SPECS = {
        berry_bush:    { id: 'berry_bush',    label: 'Wild Berry Bush', hp: 1, blocking: false },
        shrub:         { id: 'shrub',         label: 'Woodland Shrub',  hp: 1, blocking: false },
        heather_shrub: { id: 'heather_shrub', label: 'Heather Shrub',   hp: 1, blocking: false }
    };

    // ========================================================================
    // 2. COLOR & GEOMETRY HELPERS
    // ========================================================================
    const _colA = (typeof THREE !== 'undefined') ? new THREE.Color() : null;
    const _colB = (typeof THREE !== 'undefined') ? new THREE.Color() : null;

    function shiftHex(hex, dh, ds, dl) {
        if (!_colA) return hex;
        _colA.setHex(hex).offsetHSL(dh || 0, ds || 0, dl || 0);
        return _colA.getHex();
    }

    function lerpHex(hexA, hexB, t) {
        if (!_colA || !_colB) return hexA;
        _colA.setHex(hexA).lerp(_colB.setHex(hexB), t);
        return _colA.getHex();
    }

    function rotXZ(ox, oz, yaw) {
        // Exact Three.js +Y right-handed rotation: (x, z) -> (x*cos + z*sin, -x*sin + z*cos)
        const c = Math.cos(yaw);
        const s = Math.sin(yaw);
        return [ox * c + oz * s, -ox * s + oz * c];
    }

    const _eLoc = (typeof THREE !== 'undefined') ? new THREE.Euler(0, 0, 0, 'XYZ') : null;
    const _eOut = (typeof THREE !== 'undefined') ? new THREE.Euler(0, 0, 0, 'XYZ') : null;
    const _qYaw = (typeof THREE !== 'undefined') ? new THREE.Quaternion() : null;
    const _qLoc = (typeof THREE !== 'undefined') ? new THREE.Quaternion() : null;
    const _yAxis = (typeof THREE !== 'undefined') ? new THREE.Vector3(0, 1, 0) : null;

    function composeTreeEuler(yaw, rx, ry, rz) {
        if (!rx && !rz) return [0, yaw + ry, 0];
        if (_qYaw && _qLoc && _eLoc && _eOut) {
            _qYaw.setFromAxisAngle(_yAxis, yaw);
            _eLoc.set(rx, ry, rz, 'XYZ');
            _qLoc.setFromEuler(_eLoc);
            _qYaw.multiply(_qLoc);
            _eOut.setFromQuaternion(_qYaw, 'XYZ');
            return [_eOut.x, _eOut.y, _eOut.z];
        }
        // Pure-JS fallback (when THREE is absent): exact when rx === 0
        return [rx, yaw + ry, rz];
    }

    function detHash(a, b, seed) {
        let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }

    // ========================================================================
    // 3. BIOME-TO-TREE SPAWN SELECTOR (drop-in for chunks.js)
    // ========================================================================
    function pickBiomeTreeType(biomeId, h, hVar, treeCell) {
        if (!treeCell) return null;
        if (biomeId === 'SUNLIT_PLAINS') return (h < 0.042) ? 'plains_oak' : null;
        if (biomeId === 'MEADOW')        return (h < 0.072) ? 'plains_oak' : null;
        if (biomeId === 'WOODLAND')      return (h < 0.28)  ? 'oak_tree'   : null;
        if (biomeId === 'ISLAND_SHORE')  return (h < 0.16)  ? 'oak_tree'   : null;
        if (biomeId === 'AUTUMN_BIRCH')  return (h < 0.28)  ? 'birch_tree' : null;
        if (biomeId === 'TAIGA') {
            if (h < 0.075 && hVar > 0.55) return 'redwood_tree';
            if (h < 0.30) return 'pine_tree';
            return null;
        }
        if (biomeId === 'ANCIENT_GROVE') {
            if (h < 0.10 && hVar > 0.62) return 'redwood_tree';
            if (h < 0.26) return 'ancient_tree';
            return null;
        }
        if (biomeId === 'TROPICAL_JUNGLE') return (h < 0.32) ? 'jungle_tree' : null;
        if (biomeId === 'CYPRESS_SWAMP')   return (h < 0.22) ? 'swamp_tree'  : null;
        if (biomeId === 'PEAT_BOG')        return (h < 0.08) ? 'swamp_tree'  : null;
        if (biomeId === 'SAVANNA')         return (h < 0.12) ? 'acacia_tree' : null;
        if (biomeId === 'ALPINE')          return (h < 0.09) ? 'pine_tree'   : null;
        if (biomeId === 'ALPINE_MEADOW')   return (h < 0.10) ? 'pine_tree'   : null;
        if (biomeId === 'SNOWY_TUNDRA')    return (h < 0.075)? 'pine_tree'   : null;
        return null;
    }

    // ========================================================================
    // 4. INSTANCED PROP BUILDER (Trees & Organic Bushes)
    // ========================================================================
    /**
     * Populates instanced bark/foliage/clutter/berry boxes for any upgraded tree or bush.
     * Note: `addBark` supports optional `(rx, rz)` rotations — `buildBatchMesh` in chunks.js
     * already applies `b.rx || 0, b.ry || 0, b.rz || 0` to every instanced box.
     *
     * @param {Object} params
     * @param {string} params.type
     * @param {Object} params.propObj
     * @param {Object} params.tile
     * @param {Object} params.world
     * @param {Object} params.season
     * @param {number} params.hVar       0..1 deterministic per-tile variation
     * @param {Array}  params.barkBoxes
     * @param {Array}  params.foliageBoxes
     * @param {Array}  params.clutterBoxes
     * @param {Array}  params.berryBoxes
     * @returns {boolean} true if handled by this upgraded builder
     */
    function buildUpgradedTreeOrBushProp(params) {
        const {
            type, propObj, tile, world, season, hVar,
            barkBoxes, foliageBoxes, clutterBoxes, berryBoxes
        } = params;

        const isTree = Object.prototype.hasOwnProperty.call(TREE_SPECS, type);
        const isBush = Object.prototype.hasOwnProperty.call(BUSH_SPECS, type);
        if (!isTree && !isBush) return false;

        const wx = tile.wx + 0.5;
        const wy = tile.height;
        const wz = tile.wz + 0.5;
        const ab = tile.biome || {};
        const seasonName = (season && season.name) ? season.name : 'Spring';
        const isWinter = seasonName === 'Winter';
        const isAutumn = seasonName === 'Autumn';

        const baseLeafHex = (season && season.leafTint && season.leafTint.getHex)
            ? season.leafTint.getHex()
            : 0x455c3c;
        const leafBrightHex = shiftHex(baseLeafHex, 0.01, 0.05, 0.06);
        const leafDarkHex   = shiftHex(baseLeafHex, -0.01, 0.02, -0.06);
        const leafDeepHex   = shiftHex(baseLeafHex, -0.015, 0.0, -0.10);

        const h2 = detHash(tile.wx, tile.wz, 919);
        const h3 = detHash(tile.wx, tile.wz, 1297);
        const yaw = hVar * Math.PI * 2;

        // Rotated-local instanced box helpers (exact rigid-body yaw composition)
        const addBark = (lx, ly, lz, sx, sy, sz, col, ry = 0, rx = 0, rz = 0) => {
            const [rxp, rzp] = rotXZ(lx, lz, yaw);
            const [erx, ery, erz] = composeTreeEuler(yaw, rx, ry, rz);
            propObj.barkIdx.push(barkBoxes.length);
            barkBoxes.push({ x: wx + rxp, y: wy + ly, z: wz + rzp, sx, sy, sz, col, rx: erx, ry: ery, rz: erz });
        };
        const addFoliage = (lx, ly, lz, sx, sy, sz, col, ry = 0, rx = 0, rz = 0) => {
            const [rxp, rzp] = rotXZ(lx, lz, yaw);
            const [erx, ery, erz] = composeTreeEuler(yaw, rx, ry, rz);
            propObj.foliageIdx.push(foliageBoxes.length);
            foliageBoxes.push({ x: wx + rxp, y: wy + ly, z: wz + rzp, sx, sy, sz, col, rx: erx, ry: ery, rz: erz });
        };
        const addClutter = (lx, ly, lz, sx, sy, sz, col, ry = 0, rx = 0, rz = 0) => {
            const [rxp, rzp] = rotXZ(lx, lz, yaw);
            const [erx, ery, erz] = composeTreeEuler(yaw, rx, ry, rz);
            propObj.clutterIdx.push(clutterBoxes.length);
            clutterBoxes.push({ x: wx + rxp, y: wy + ly, z: wz + rzp, sx, sy, sz, col, rx: erx, ry: ery, rz: erz });
        };

        // Attach standardized tree metadata (wood drop + falling leaves flag)
        if (isTree) {
            const spec = TREE_SPECS[type];
            propObj.blocking = true;
            propObj.hp = spec.hp;
            propObj.label = spec.label;
            propObj.woodDrop = spec.woodDrop;
            propObj.woodYield = spec.woodYield;
            propObj.saplingDrop = spec.saplingDrop;
            propObj.hasFallingLeaves = spec.hasFallingLeaves;
            propObj.leafParticleColor = isWinter ? 0xdbe6ef : spec.leafParticleColor;
            propObj.canopyRadius = spec.canopyRadius;
        }

        // --------------------------------------------------------------------
        // A. SMALL SPARSE PLAINS / MEADOW OAK (`plains_oak`, ~3.5–4.5m)
        // --------------------------------------------------------------------
        if (type === 'plains_oak') {
            const H = 3.5 + hVar * 1.0; // 3.5m to 4.5m total height
            const trunkH = H * 0.56;
            const barkMain = 0x5c3f29;
            const barkDark = 0x452e1d;

            // Subtle root flare + slightly leaning slender trunk
            addBark(0.20, 0.16, 0.08, 0.24, 0.34, 0.22, barkDark, 0.3, 0, -0.35);
            addBark(-0.18, 0.14, -0.12, 0.22, 0.30, 0.22, barkDark, -0.4, 0.25, 0.30);
            addBark(0, trunkH * 0.5, 0, 0.42, trunkH, 0.42, barkMain, 0, 0.04, (h2 - 0.5) * 0.08);

            // Forked upper boughs
            addBark(0.32, trunkH + 0.22, 0.14, 0.22, 0.72, 0.22, barkMain, 0.2, 0.15, -0.58);
            addBark(-0.28, trunkH + 0.16, -0.18, 0.20, 0.62, 0.20, barkDark, -0.3, -0.22, 0.52);

            // Airy, sunlit 4-lobe meadow canopy
            const cMain   = isWinter ? 0x9eb0ba : lerpHex(baseLeafHex, 0x5a8c32, 0.35);
            const cBright = isWinter ? 0xb8c8d1 : shiftHex(cMain, 0.015, 0.06, 0.07);
            const cShade  = isWinter ? 0x8295a0 : shiftHex(cMain, -0.01, 0.02, -0.06);

            addFoliage(0.05,  trunkH + 0.65,  0.04, 2.20, 0.92, 2.10, cMain, 0.12);
            addFoliage(0.72,  trunkH + 0.52,  0.42, 1.32, 0.78, 1.28, cShade, 0.45);
            addFoliage(-0.68, trunkH + 0.46, -0.44, 1.24, 0.74, 1.22, cShade, -0.35);
            addFoliage(0.04,  H - 0.38,      -0.05, 1.48, 0.76, 1.42, cBright, 0.32);

            propObj.canopyHeight = trunkH + 0.7;
            return true;
        }

        // --------------------------------------------------------------------
        // B. WOODLAND OAK (`oak_tree`, ~5.5–7.0m)
        //    Gnarled roots, sturdy branching trunk & layered multi-cluster canopy
        // --------------------------------------------------------------------
        if (type === 'oak_tree') {
            const H = 5.5 + hVar * 1.5; // 5.5m to 7.0m
            const trunkH = H * 0.54;
            const barkMain = 0x4e3423;
            const barkDark = 0x3b2618;
            const mossCol  = isWinter ? 0xcbd5e1 : 0x3c6934;

            // 4 gnarled surface roots + base collar
            const rootAngles = [0.2, 1.75, 3.3, 4.95];
            for (let i = 0; i < rootAngles.length; i++) {
                const ang = rootAngles[i] + (h2 - 0.5) * 0.3;
                const rxp = Math.cos(ang) * 0.46;
                const rzp = Math.sin(ang) * 0.46;
                addBark(rxp, 0.24, rzp, 0.34, 0.62, 0.28, i % 2 === 0 ? barkDark : barkMain, -ang, 0, 0.42);
            }
            addBark(0, 0.34, 0, 0.84, 0.68, 0.84, barkDark, 0.15);
            addClutter(0.32, 0.52, -0.24, 0.36, 0.14, 0.32, mossCol, 0.4);

            // Lower & upper tapered trunk segments
            addBark(0, trunkH * 0.34, 0, 0.64, trunkH * 0.62, 0.64, barkMain, 0.05);
            addBark(0.05, trunkH * 0.78, -0.04, 0.50, trunkH * 0.52, 0.50, barkMain, 0.12, 0.04, -0.05);

            // 3 primary outward limbs supporting canopy clusters
            addBark(0.58,  trunkH + 0.18,  0.34, 0.28, 1.15, 0.28, barkMain, 0.4,  0.30, -0.62);
            addBark(-0.56, trunkH + 0.10, -0.32, 0.26, 1.08, 0.26, barkDark, -0.5, -0.28,  0.58);
            addBark(-0.18, trunkH + 0.32,  0.54, 0.24, 0.96, 0.24, barkMain, 0.8,  0.54,  0.20);

            // Layered 7-cluster organic canopy
            addFoliage(0.0,   trunkH + 0.88,  0.0,  3.10, 1.38, 3.00, baseLeafHex,   0.08);
            addFoliage(1.18,  trunkH + 0.55,  0.72, 1.85, 1.12, 1.78, leafDarkHex,   0.38);
            addFoliage(-1.12, trunkH + 0.48, -0.68, 1.80, 1.08, 1.72, leafDarkHex,  -0.28);
            addFoliage(-0.42, trunkH + 0.62,  1.12, 1.65, 1.02, 1.60, baseLeafHex,   0.52);
            addFoliage(0.75,  trunkH + 0.72, -0.95, 1.58, 0.98, 1.55, leafDeepHex,  -0.44);
            addFoliage(0.18,  trunkH + 1.85, -0.10, 2.25, 1.06, 2.15, leafBrightHex, 0.26);
            addFoliage(-0.12, H - 0.44,       0.08, 1.38, 0.82, 1.34, leafBrightHex, 0.64);

            propObj.canopyHeight = trunkH + 1.1;
            return true;
        }

        // --------------------------------------------------------------------
        // C. SILVER BIRCH (`birch_tree`, ~6.0–8.0m)
        //    Peeling bark bands, slender pale trunk & airy golden canopy
        // --------------------------------------------------------------------
        if (type === 'birch_tree') {
            const H = 6.0 + hVar * 2.0; // 6.0m to 8.0m
            const trunkH = H * 0.64;
            const whiteBark = 0xe8e4dc;
            const creamBark = 0xd9d3c7;
            const bandDark  = 0x2f2c29;

            // Dark fissured root collar + slender 2-stage trunk with gentle lean
            addBark(0, 0.24, 0, 0.54, 0.48, 0.54, bandDark, 0.2);
            addBark(0, trunkH * 0.30, 0, 0.42, trunkH * 0.56, 0.42, whiteBark, 0.05);
            addBark(0.06, trunkH * 0.76, 0.03, 0.34, trunkH * 0.52, 0.34, creamBark, 0.12, 0.03, -0.05);

            // Peeling dark bark lenticel bands along trunk
            const bandHeights = [0.22, 0.42, 0.60, 0.78, 0.92];
            for (let i = 0; i < bandHeights.length; i++) {
                const by = trunkH * bandHeights[i];
                const bw = (i < 2 ? 0.45 : 0.37);
                addBark(i < 2 ? 0 : 0.05, by, i < 2 ? 0 : 0.02, bw, 0.14 + (i % 2) * 0.06, bw, bandDark, i * 0.4);
            }

            // Delicate upward birch twigs
            addBark(0.32, trunkH + 0.12, -0.18, 0.14, 0.88, 0.14, whiteBark, 0.3, -0.22, -0.46);
            addBark(-0.28, trunkH + 0.24, 0.22, 0.13, 0.82, 0.13, whiteBark, -0.4, 0.24, 0.42);

            // Airy golden-amber (or silver-frost in Winter) 6-cluster canopy
            const bGold   = isWinter ? 0xcbd5e1 : 0xd99b26;
            const bBright = isWinter ? 0xe2e8f0 : 0xf2c138;
            const bAmber  = isWinter ? 0xa9b8c7 : 0xc27c1d;

            addFoliage(0.05,  trunkH + 0.55,  0.0,  2.55, 1.18, 2.45, bGold,   0.18);
            addFoliage(0.95,  trunkH + 0.18, -0.58, 1.52, 0.96, 1.48, bBright, 0.48);
            addFoliage(-0.88, trunkH + 0.42,  0.64, 1.48, 0.94, 1.44, bAmber, -0.32);
            addFoliage(-0.46, trunkH + 0.86, -0.78, 1.38, 0.88, 1.34, bBright, 0.62);
            addFoliage(0.14,  trunkH + 1.58,  0.06, 1.82, 0.98, 1.76, bBright, 0.25);
            addFoliage(0.06,  H - 0.45,       0.02, 1.12, 0.82, 1.08, bGold,   0.55);

            propObj.canopyHeight = trunkH + 0.8;
            return true;
        }

        // --------------------------------------------------------------------
        // D. BOREAL PINE (`pine_tree`, ~7.0–10.0m)
        //    Tall tapered trunk & 6 tiers of layered drooping conifer boughs
        // --------------------------------------------------------------------
        if (type === 'pine_tree') {
            const H = 6.8 + hVar * 3.0; // 6.8m to 9.8m
            const barkMain = 0x4a3122;
            const barkDark = 0x362217;

            // Root flare + continuous tapered trunk reaching into the leader spire (prevents floating top!)
            addBark(0, 0.28, 0, 0.72, 0.56, 0.72, barkDark, 0.2);
            addBark(0, H * 0.35, 0, 0.52, H * 0.68, 0.52, barkMain, 0.05);
            addBark(0, H * 0.76, 0, 0.28, H * 0.36, 0.28, barkMain, 0.10);

            const bId = (ab && ab.id) ? ab.id : '';
            const hasSnowBiome = isWinter || bId === 'ALPINE' || bId === 'ALPINE_MEADOW' || bId === 'SNOWY_TUNDRA' || bId === 'GLACIER';
            const hueShift = (h2 - 0.5) * 0.035;
            const litShift = (hVar - 0.5) * 0.045;
            const pineDark  = shiftHex(hasSnowBiome ? 0x264e3e : 0x1e4a31, hueShift, 0, litShift);
            const pineMid   = shiftHex(hasSnowBiome ? 0x326450 : 0x296140, hueShift, 0, litShift);
            const pineLight = shiftHex(hasSnowBiome ? 0x447a63 : 0x36784f, hueShift, 0, litShift);
            const snowCap   = 0xe6eff7;

            // 7 lush overlapping whorls with drooping outer boughs
            const tiers = 7;
            const startY = H * 0.24;
            const spanY  = H * 0.66;
            for (let t = 0; t < tiers; t++) {
                const frac = t / (tiers - 1); // 0 bottom -> 1 near top
                const ty = startY + frac * spanY;
                const radius = (3.45 - frac * 2.52) * (0.93 + h2 * 0.14);
                const tierH  = 0.96 - frac * 0.20;
                const tierYaw = t * 0.785 + hVar * 0.5;
                const col = (t % 2 === 0) ? pineDark : pineMid;

                // Inner core tier
                addFoliage(0, ty + 0.10, 0, radius * 0.78, tierH, radius * 0.78, col, tierYaw);

                // 4 drooping diagonal bough fronds per lower/mid tier
                if (t < tiers - 1) {
                    const armLen = radius * 0.58;
                    const armW   = Math.max(0.56, radius * 0.40);
                    const armH   = Math.max(0.36, tierH * 0.58);
                    for (let a = 0; a < 4; a++) {
                        const ang = tierYaw + a * (Math.PI * 0.5);
                        const ax = Math.cos(ang) * (radius * 0.30);
                        const az = Math.sin(ang) * (radius * 0.30);
                        addFoliage(
                            ax, ty - 0.10, az,
                            armLen, armH, armW,
                            a % 2 === 0 ? pineMid : pineLight,
                            -ang,
                            0,
                            -0.20
                        );
                    }
                }
                if (hasSnowBiome && t >= 1) {
                    addFoliage(0, ty + tierH * 0.48 + 0.08, 0, radius * 0.68, 0.16, radius * 0.68, snowCap, tierYaw);
                }
            }

            // Anchored pine leader spire directly seated on the top whorl (zero air gap)
            const topWhorlY = startY + spanY + 0.10;
            addFoliage(0, topWhorlY + 0.42, 0, 0.62, 0.88, 0.62, pineLight, 0.4);
            if (hasSnowBiome) {
                addFoliage(0, topWhorlY + 0.88, 0, 0.40, 0.18, 0.40, snowCap, 0.4);
            }
            propObj.canopyHeight = startY + spanY * 0.45;
            return true;
        }

        // --------------------------------------------------------------------
        // E. COLOSSAL REDWOOD (`redwood_tree`, ~15.0–22.0m!)
        //    Wide buttressed reddish-brown trunk (2.2m base tapering up),
        //    high layered dark-emerald boughs
        // --------------------------------------------------------------------
        if (type === 'redwood_tree') {
            const H = 15.0 + hVar * 7.0; // 15.0m to 22.0m landmark!
            const redBarkMain  = 0x6b3022;
            const redBarkDeep  = 0x522116;
            const redBarkLight = 0x7d3b29;

            // 2.2m wide flared base + 4 massive buttress fins
            addBark(0, 0.95, 0, 2.20, 1.90, 2.20, redBarkDeep, 0.08);
            const buttressAngs = [0.15, 1.72, 3.28, 4.86];
            for (let i = 0; i < buttressAngs.length; i++) {
                const ang = buttressAngs[i];
                const bx = Math.cos(ang) * 1.18;
                const bz = Math.sin(ang) * 1.18;
                addBark(bx, 1.35, bz, 0.92, 2.85, 0.58, i % 2 === 0 ? redBarkMain : redBarkDeep, -ang, 0, 0.24);
            }

            // 4-stage tapering redwood column (1.90m -> 1.50m -> 1.10m -> 0.68m)
            const s1H = H * 0.24;
            const s2H = H * 0.26;
            const s3H = H * 0.24;
            const s4H = H * 0.18;
            addBark(0, 1.6 + s1H * 0.5,             0, 1.88, s1H, 1.88, redBarkMain,  0.04);
            addBark(0, 1.6 + s1H + s2H * 0.5,       0, 1.50, s2H, 1.50, redBarkLight, 0.10);
            addBark(0, 1.6 + s1H + s2H + s3H * 0.5, 0, 1.10, s3H, 1.10, redBarkMain,  0.02);
            addBark(0, 1.6 + s1H + s2H + s3H + s4H * 0.5, 0, 0.68, s4H, 0.68, redBarkDeep, 0.14);

            // Vertical bark ridge ribs along lower trunk for rich silhouette
            for (let r = 0; r < 4; r++) {
                const rang = r * (Math.PI * 0.5) + 0.78;
                addBark(Math.cos(rang) * 0.92, 1.6 + s1H * 0.65, Math.sin(rang) * 0.92, 0.28, s1H * 1.25, 0.28, redBarkDeep, rang);
            }

            // High layered dark-emerald boughs (starting ~52% up the trunk)
            const rwDark  = isWinter ? 0x1d4035 : 0x113624;
            const rwMid   = isWinter ? 0x265244 : 0x194a31;
            const rwLight = isWinter ? 0x356958 : 0x235e3e;

            const tiers = 6;
            const canopyStart = H * 0.52;
            const canopySpan  = H * 0.44;
            for (let t = 0; t < tiers; t++) {
                const frac = t / (tiers - 1);
                const ty = canopyStart + frac * canopySpan;
                const width = (6.4 - frac * 4.3) * (0.94 + h3 * 0.12);
                const boughH = 1.15 - frac * 0.22;
                const tYaw = t * 0.62;

                // Central bough shelf
                addFoliage(0, ty, 0, width * 0.78, boughH, width * 0.78, t % 2 === 0 ? rwDark : rwMid, tYaw);

                // Heavy cantilevered outer bough slabs + supporting woody limbs
                if (t < tiers - 1) {
                    const boughCount = (t < 3) ? 4 : 3;
                    for (let b = 0; b < boughCount; b++) {
                        const ang = tYaw + (b / boughCount) * Math.PI * 2;
                        const dist = width * 0.36;
                        const bx = Math.cos(ang) * dist;
                        const bz = Math.sin(ang) * dist;
                        if (t < 3) {
                            addBark(bx * 0.55, ty - 0.36, bz * 0.55, width * 0.36, 0.32, 0.30, redBarkDeep, -ang, 0, -0.10);
                        }
                        addFoliage(
                            bx, ty - 0.18, bz,
                            width * 0.44, boughH * 0.72, width * 0.38,
                            b % 2 === 0 ? rwMid : rwLight,
                            -ang,
                            0,
                            -0.14
                        );
                    }
                }
            }

            // Redwood cathedral spire top
            addFoliage(0, H - 0.55, 0, 1.35, 1.45, 1.35, rwLight, 0.35);
            propObj.canopyHeight = canopyStart + canopySpan * 0.35;
            return true;
        }

        // --------------------------------------------------------------------
        // F. AMAZON JUNGLE CANOPY TREE (`jungle_tree`, ~12.0–16.0m)
        //    Buttress roots, broad flat-topped emergent canopy, hanging vine strips
        // --------------------------------------------------------------------
        if (type === 'jungle_tree') {
            const H = 12.0 + hVar * 4.0; // 12.0m to 16.0m
            const trunkH = H * 0.76;
            const jBark     = 0x5c432c;
            const jBarkDark = 0x45311f;
            const jMoss     = 0x2f6b2f;

            // 4 wide plank buttress roots
            for (let i = 0; i < 4; i++) {
                const ang = i * (Math.PI * 0.5) + 0.35;
                addBark(Math.cos(ang) * 0.88, 1.05, Math.sin(ang) * 0.88, 0.86, 2.25, 0.34, i % 2 === 0 ? jBarkDark : jBark, -ang, 0, 0.32);
            }

            // Tall emergent trunk with moss bands
            addBark(0, trunkH * 0.34, 0, 1.14, trunkH * 0.64, 1.14, jBark, 0.05);
            addBark(0.06, trunkH * 0.78, -0.05, 0.88, trunkH * 0.48, 0.88, jBarkDark, 0.12, 0.03, -0.03);
            addClutter(0.56, trunkH * 0.32, 0.12, 0.16, 1.85, 0.48, jMoss, 0.1);
            addClutter(-0.48, trunkH * 0.58, -0.20, 0.16, 1.65, 0.42, jMoss, -0.2);

            // 3 wide spreading emergent limbs supporting the flat crown
            const limbAngs = [0.3, 2.4, 4.5];
            for (let i = 0; i < 3; i++) {
                const ang = limbAngs[i];
                addBark(Math.cos(ang) * 1.15, trunkH + 0.55, Math.sin(ang) * 1.15, 0.42, 2.45, 0.42, jBark, -ang, 0, -0.68);
            }

            // Broad flat-topped emergent canopy (7.5m wide, layered emerald pads)
            const jDark   = 0x1e5c29;
            const jMid    = 0x2a7a33;
            const jBright = 0x3b943e;
            const crownY  = trunkH + 1.55;

            addFoliage(0,    crownY,        0,    5.60, 1.30, 5.40, jDark,   0.10);
            addFoliage(2.15, crownY + 0.28, 0.85, 3.10, 1.05, 2.95, jMid,    0.35);
            addFoliage(-1.95,crownY + 0.22, 1.35, 3.00, 1.02, 2.85, jMid,   -0.25);
            addFoliage(-0.45,crownY + 0.32,-2.15, 3.20, 1.05, 2.90, jBright, 0.45);
            addFoliage(1.25, crownY + 0.45,-1.55, 2.45, 0.92, 2.40, jBright,-0.15);
            addFoliage(0.0,  H - 0.55,      0.0,  4.10, 0.88, 3.95, jBright, 0.22);

            // 9 hanging jungle vine strips draping from canopy perimeter
            const vineColA = 0x2d7330;
            const vineColB = 0x3d8a3b;
            for (let v = 0; v < 9; v++) {
                const ang = (v / 9) * Math.PI * 2 + h2 * 1.4;
                const rad = 2.15 + (v % 3) * 0.68;
                const vLen = 2.8 + detHash(tile.wx + v * 5, tile.wz - v * 3, 701) * 4.4;
                const vx = Math.cos(ang) * rad;
                const vz = Math.sin(ang) * rad;
                addFoliage(vx, crownY - 0.55 - vLen * 0.5, vz, 0.14, vLen, 0.14, v % 2 === 0 ? vineColA : vineColB, ang);
            }

            propObj.canopyHeight = crownY;
            return true;
        }

        // --------------------------------------------------------------------
        // G. MINECRAFT-STYLE SWAMP OAK (`swamp_tree`, ~5.0–6.5m)
        //    Mossy dark trunk, wide low drooping canopy, hanging swamp vines
        // --------------------------------------------------------------------
        if (type === 'swamp_tree') {
            const H = 5.0 + hVar * 1.5; // 5.0m to 6.5m
            const trunkH = H * 0.52;
            const swBark = 0x362b22;
            const swDark = 0x261e17;
            const swMoss = 0x3b5c2c;

            // Knee roots + stubby mossy dark trunk
            for (let i = 0; i < 4; i++) {
                const ang = i * (Math.PI * 0.5) + 0.4;
                addBark(Math.cos(ang) * 0.52, 0.28, Math.sin(ang) * 0.52, 0.36, 0.64, 0.32, swDark, -ang, 0, 0.38);
            }
            addBark(0, trunkH * 0.5, 0, 0.68, trunkH, 0.68, swBark, 0.08);
            addClutter(0.35, trunkH * 0.38, 0.0, 0.14, 0.95, 0.46, swMoss, 0.08);
            addClutter(-0.34, trunkH * 0.55, 0.12, 0.14, 0.82, 0.40, swMoss, -0.15);

            // Wide, low, drooping Minecraft-inspired swamp canopy
            const swLeafDark = isWinter ? 0x62736d : 0x344d26;
            const swLeafMid  = isWinter ? 0x73857e : 0x44632f;
            const swLeafTop  = isWinter ? 0x85968f : 0x527538;
            const crownY = trunkH + 0.55;

            addFoliage(0,    crownY,        0,    4.40, 1.15, 4.40, swLeafMid,  0.04);
            addFoliage(1.45, crownY - 0.25, 0.95, 1.85, 0.95, 1.85, swLeafDark, 0.22);
            addFoliage(-1.45,crownY - 0.22,-0.85, 1.85, 0.95, 1.85, swLeafDark,-0.18);
            addFoliage(-0.95,crownY - 0.20, 1.45, 1.75, 0.90, 1.75, swLeafMid,  0.14);
            addFoliage(0.95, crownY - 0.20,-1.45, 1.75, 0.90, 1.75, swLeafMid, -0.12);
            addFoliage(0,    crownY + 0.92, 0,    3.05, 0.96, 3.05, swLeafTop,  0.10);
            addFoliage(0,    H - 0.38,      0,    1.75, 0.68, 1.75, swLeafTop,  0.24);

            // 9 hanging swamp vine strips draping down from the wide canopy skirt
            const vineCol = isWinter ? 0x6e807a : 0x3d6329;
            for (let v = 0; v < 9; v++) {
                const ang = (v / 9) * Math.PI * 2 + h3;
                const rad = 1.75 + (v % 2) * 0.42;
                const vLen = 1.45 + detHash(tile.wx + v * 7, tile.wz + v * 11, 809) * 1.65;
                addFoliage(Math.cos(ang) * rad, crownY - 0.45 - vLen * 0.5, Math.sin(ang) * rad, 0.14, vLen, 0.14, vineCol, ang);
            }

            propObj.canopyHeight = crownY + 0.4;
            return true;
        }

        // --------------------------------------------------------------------
        // H. SAVANNA ACACIA (`acacia_tree`, ~5.0–7.0m)
        //    Angled/forked trunk and flat umbrella canopy
        // --------------------------------------------------------------------
        if (type === 'acacia_tree') {
            const H = 5.0 + hVar * 2.0; // 5.0m to 7.0m
            const acBark     = 0x6e6256;
            const acBarkDark = 0x544a40;

            // Root base + angled leaning lower trunk
            addBark(0, 0.22, 0, 0.62, 0.44, 0.62, acBarkDark, 0.15);
            const lowerH = H * 0.42;
            addBark(0.28, lowerH * 0.52, 0.08, 0.44, lowerH * 1.06, 0.44, acBark, 0.08, 0.08, -0.24);

            // Forked diverging limbs (main high limb + secondary lower limb)
            const forkY = lowerH * 0.96;
            const mainLimbH = H * 0.46;
            const subLimbH  = H * 0.34;
            addBark(1.02,  forkY + mainLimbH * 0.46,  0.30, 0.32, mainLimbH * 1.15, 0.32, acBark,     0.2,  0.14, -0.44);
            addBark(-0.74, forkY + subLimbH * 0.46,  -0.38, 0.28, subLimbH * 1.12,  0.28, acBarkDark,-0.3, -0.22,  0.54);
            addBark(0.32,  forkY + mainLimbH * 0.52, -0.62, 0.24, mainLimbH * 0.86, 0.24, acBarkDark, 0.4, -0.44, -0.10);

            // Flat wide umbrella canopy slabs
            const acOlive = isWinter ? 0x9aa38e : 0x6b7d31;
            const acSun   = isWinter ? 0xb0b8a4 : 0x85963c;
            const acShade = isWinter ? 0x7e8774 : 0x556625;

            const topY1 = H - 0.58;
            const topY2 = forkY + subLimbH + 0.18;
            // Main wide umbrella table
            addFoliage(1.42,  topY1,        0.42, 4.30, 0.62, 3.80, acOlive, 0.14);
            addFoliage(1.48,  topY1 + 0.44, 0.40, 3.05, 0.42, 2.70, acSun,   0.26);
            addFoliage(0.65,  topY1 - 0.18,-0.75, 2.35, 0.54, 2.15, acShade,-0.22);
            // Secondary offset umbrella shelf
            addFoliage(-1.30, topY2,       -0.62, 2.95, 0.56, 2.65, acOlive,-0.18);
            addFoliage(-1.34, topY2 + 0.38,-0.60, 1.95, 0.36, 1.80, acSun,   0.10);

            propObj.canopyHeight = topY1;
            return true;
        }

        // --------------------------------------------------------------------
        // I. ANCIENT GROVE TREE (`ancient_tree`, ~11.0–15.0m)
        //    Massive mossy roots & grand multi-tier crown
        // --------------------------------------------------------------------
        if (type === 'ancient_tree') {
            const H = 11.0 + hVar * 4.0; // 11.0m to 15.0m
            const trunkH = H * 0.56;
            const ancBark = 0x3b2316;
            const ancDark = 0x29180f;
            const ancMoss = isWinter ? 0xc2d0db : 0x346336;

            // 5 massive sprawling mossy roots
            for (let i = 0; i < 5; i++) {
                const ang = (i / 5) * Math.PI * 2 + 0.25;
                const rxp = Math.cos(ang) * 0.96;
                const rzp = Math.sin(ang) * 0.96;
                addBark(rxp, 0.58, rzp, 0.68, 1.48, 0.54, i % 2 === 0 ? ancDark : ancBark, -ang, 0, 0.48);
                addClutter(rxp * 1.04, 1.05, rzp * 1.04, 0.48, 0.16, 0.42, ancMoss, ang);
            }

            // Thick tapered ancient trunk + moss plates
            addBark(0, 0.72, 0, 1.62, 1.44, 1.62, ancDark, 0.10);
            addBark(0, trunkH * 0.36, 0, 1.24, trunkH * 0.60, 1.24, ancBark, 0.05);
            addBark(0.08, trunkH * 0.78, -0.06, 0.96, trunkH * 0.48, 0.96, ancBark, 0.14, 0.04, -0.04);
            addClutter(0.64, trunkH * 0.40, 0.10, 0.18, 1.70, 0.54, ancMoss, 0.1);
            addClutter(-0.56, trunkH * 0.64, -0.22, 0.18, 1.45, 0.48, ancMoss, -0.2);

            // 4 thick gnarly upper boughs
            for (let b = 0; b < 4; b++) {
                const ang = b * (Math.PI * 0.5) + 0.52;
                addBark(Math.cos(ang) * 1.05, trunkH + 0.42, Math.sin(ang) * 1.05, 0.44, 2.05, 0.44, ancBark, -ang, 0, -0.62);
            }

            // Multi-tier ancient emerald/mossy crown
            const cDeep = isWinter ? 0x526b75 : lerpHex(baseLeafHex, 0x1d3b2b, 0.55);
            const cMid  = isWinter ? 0x6b848f : lerpHex(baseLeafHex, 0x2b543b, 0.45);
            const cTop  = isWinter ? 0x8ea6b0 : shiftHex(cMid, 0.015, 0.05, 0.07);

            const y0 = trunkH + 1.05;
            addFoliage(0,     y0,        0,     5.20, 1.65, 5.10, cDeep, 0.08);
            addFoliage(1.95,  y0 - 0.15, 1.15,  2.85, 1.35, 2.75, cMid,  0.35);
            addFoliage(-1.85, y0 - 0.10,-1.25,  2.80, 1.32, 2.70, cMid, -0.30);
            addFoliage(-1.10, y0 + 0.15, 1.85,  2.55, 1.25, 2.50, cDeep, 0.50);
            addFoliage(0.45,  y0 + 1.55,-0.35,  4.10, 1.48, 3.95, cMid,  0.22);
            addFoliage(-0.35, y0 + 2.95, 0.25,  2.95, 1.26, 2.85, cTop, -0.18);
            addFoliage(0,     H - 0.58,  0,     1.85, 1.02, 1.80, cTop,  0.40);

            propObj.canopyHeight = y0 + 1.2;
            return true;
        }

        // --------------------------------------------------------------------
        // J. UPGRADED ORGANIC BUSHES (`berry_bush`, `shrub`, `heather_shrub`)
        //    Woody stems, varied asymmetric leaf clusters & visible berries/blossoms
        // --------------------------------------------------------------------
        if (type === 'berry_bush') {
            propObj.hp = 1;
            propObj.label = BUSH_SPECS.berry_bush.label;
            const stemCol = 0x523924;
            const cCore   = isWinter ? 0x73858e : leafDeepHex;
            const cMid    = isWinter ? 0x899ca6 : baseLeafHex;
            const cTop    = isWinter ? 0xa3b5bf : leafBrightHex;

            // Multi-stem woody base peeking beneath foliage
            addBark(0, 0.14, 0, 0.14, 0.28, 0.14, stemCol, 0.1);
            addBark(0.14, 0.18, 0.08, 0.08, 0.28, 0.08, stemCol, 0.4, 0.20, -0.45);
            addBark(-0.14, 0.17, -0.09, 0.08, 0.26, 0.08, stemCol, -0.3, -0.22, 0.42);

            // 5 asymmetric organic leaf clusters (no single plain cube)
            addFoliage(0.0,   0.32,  0.0,  0.66, 0.40, 0.62, cCore, 0.15);
            addFoliage(0.28,  0.34,  0.18, 0.48, 0.36, 0.46, cMid,  0.65, 0.10, -0.12);
            addFoliage(-0.26, 0.30, -0.18, 0.50, 0.34, 0.48, cMid, -0.45, -0.08, 0.12);
            addFoliage(-0.14, 0.42,  0.24, 0.42, 0.32, 0.40, cTop,  0.35);
            addFoliage(0.12,  0.54, -0.10, 0.44, 0.28, 0.42, cTop,  1.05);

            // 7 visible plump berries on outer cluster surfaces (compatible with setBerryFruitVisibility)
            propObj.berryMeta = [];
            const berryOffsets = [
                [ 0.46, 0.38,  0.24],
                [ 0.22, 0.56,  0.14],
                [-0.44, 0.34, -0.20],
                [-0.18, 0.48,  0.42],
                [ 0.18, 0.44, -0.38],
                [-0.28, 0.44,  0.12],
                [ 0.34, 0.58, -0.12]
            ];
            for (let i = 0; i < berryOffsets.length; i++) {
                const [bx, by, bz] = berryOffsets[i];
                const [rxp, rzp] = rotXZ(bx, bz, yaw);
                const idx = berryBoxes.length;
                const bCol = (i % 2 === 0) ? 0xe03a52 : 0xc72642;
                propObj.berryIdx.push(idx);
                propObj.berryMeta.push({ idx, x: wx + rxp, y: wy + by, z: wz + rzp });
                berryBoxes.push({
                    x: wx + rxp, y: wy + by, z: wz + rzp,
                    sx: 0.11, sy: 0.11, sz: 0.11,
                    col: bCol, hidden: !propObj.hasFruit
                });
            }
            if (world && Array.isArray(world.berryBushes)) {
                world.berryBushes.push(propObj);
            }
            return true;
        }

        if (type === 'shrub') {
            propObj.hp = 1;
            propObj.label = BUSH_SPECS.shrub.label;
            const stemCol = 0x5c422c;
            const isSav = ab.id === 'SAVANNA';
            const isTaiga = ab.id === 'TAIGA' || ab.id === 'ALPINE_MEADOW';
            const c1 = isWinter ? 0x8ea0a8 : (isSav ? 0x7b8c3b : (isTaiga ? 0x2a5c3d : baseLeafHex));
            const c2 = isWinter ? 0x778891 : (isSav ? 0x62732d : (isTaiga ? 0x1f472e : leafDarkHex));
            const c3 = isWinter ? 0xa5b6bf : (isSav ? 0x94a348 : (isTaiga ? 0x38734d : leafBrightHex));

            // Multi-stem crooked woody base
            addBark(0, 0.15, 0, 0.15, 0.30, 0.15, stemCol, 0.2);
            addBark(0.16, 0.20, -0.10, 0.08, 0.34, 0.08, stemCol, 0.6, -0.25, -0.48);
            addBark(-0.15, 0.18, 0.14, 0.08, 0.30, 0.08, stemCol, -0.4, 0.32, 0.44);

            // 5 asymmetric layered leaf cushions
            addFoliage(0.0,   0.36,  0.0,  0.72, 0.38, 0.68, c2, 0.22);
            addFoliage(0.32,  0.40, -0.20, 0.52, 0.36, 0.48, c1, 0.78, -0.10, -0.14);
            addFoliage(-0.30, 0.36,  0.22, 0.54, 0.34, 0.50, c1, -0.52, 0.12,  0.14);
            addFoliage(0.10,  0.42,  0.28, 0.42, 0.30, 0.40, c3, 0.36);
            addFoliage(-0.08, 0.56, -0.12, 0.48, 0.30, 0.44, c3, 1.12);
            return true;
        }

        if (type === 'heather_shrub') {
            propObj.hp = 1;
            propObj.label = BUSH_SPECS.heather_shrub.label;
            const stemCol  = 0x4d3a2c;
            const greenCol = isWinter ? 0x7c8f96 : 0x4e6b38;
            const greenDk  = isWinter ? 0x677980 : 0x3c542b;
            const bloomA   = isWinter ? 0xcbd5e1 : 0x9c5591;
            const bloomB   = isWinter ? 0xdbe6ef : 0xc072b0;
            const bloomC   = isWinter ? 0xb4c2cf : 0x7e4278;

            // Low gnarled woody heather stems
            addBark(0, 0.10, 0, 0.12, 0.20, 0.12, stemCol, 0.3);
            addBark(0.14, 0.12, -0.08, 0.07, 0.22, 0.07, stemCol, 0.5, -0.25, -0.50);
            addBark(-0.14, 0.11, 0.10, 0.07, 0.20, 0.07, stemCol, -0.4, 0.28, 0.46);

            // Asymmetric low olive-green foliage cushions
            addFoliage(0.0,   0.20,  0.0,  0.60, 0.26, 0.56, greenDk,  0.18);
            addFoliage(0.24,  0.22, -0.14, 0.42, 0.24, 0.38, greenCol, 0.64);
            addFoliage(-0.24, 0.20,  0.16, 0.44, 0.22, 0.40, greenCol,-0.48);

            // 5 distinct purple/lilac blossom spires & flower clusters
            addFoliage(0.18,  0.36, -0.12, 0.24, 0.22, 0.22, bloomA, 0.40, -0.10, -0.12);
            addFoliage(-0.18, 0.34,  0.14, 0.22, 0.20, 0.22, bloomB,-0.32,  0.12,  0.10);
            addFoliage(0.02,  0.40,  0.04, 0.26, 0.24, 0.24, bloomB, 0.85);
            addFoliage(-0.10, 0.30, -0.22, 0.18, 0.18, 0.18, bloomC, 0.20);
            addFoliage(0.24,  0.28,  0.18, 0.16, 0.16, 0.16, bloomA,-0.60);
            return true;
        }

        return false;
    }

    // ========================================================================
    // 5. STANDALONE MESH BUILDER FOR PLAYER-PLANTED SAPLINGS (`plantTreeAtTile`)
    // ========================================================================
    function buildPlantedTreeGroup(treeType, wx, wy, wz, season, engine) {
        const barkBoxes = [];
        const foliageBoxes = [];
        const clutterBoxes = [];
        const berryBoxes = [];
        const dummyProp = {
            type: treeType,
            barkIdx: [], foliageIdx: [], clutterIdx: [], berryIdx: []
        };
        const fakeTile = { wx: Math.floor(wx), wz: Math.floor(wz), height: wy, biome: { id: 'WOODLAND' } };
        buildUpgradedTreeOrBushProp({
            type: treeType,
            propObj: dummyProp,
            tile: fakeTile,
            world: null,
            season,
            hVar: 0.45,
            barkBoxes, foliageBoxes, clutterBoxes, berryBoxes
        });

        const group = new THREE.Group();
        const MT = window.AE && window.AE.MT;
        const barkSpecies = treeType.includes('birch') ? 'birch'
            : treeType.includes('pine') ? 'pine'
            : treeType.includes('redwood') ? 'redwood'
            : treeType.includes('swamp') ? 'swamp'
            : treeType.includes('ancient') ? 'ancient'
            : 'oak';
        const isNeedle = treeType.includes('pine') || treeType.includes('redwood');

        const addSculptedList = (list, kind, castShadow) => {
            const matCache = {};
            for (let i = 0; i < list.length; i++) {
                const b = list[i];
                const cKey = `${kind}_${b.col}`;
                if (!matCache[cKey]) {
                    if (MT) {
                        if (kind === 'bark') matCache[cKey] = MT.mat('bark', b.col, { style: barkSpecies });
                        else if (kind === 'berry') matCache[cKey] = new THREE.MeshPhongMaterial({ color: b.col || 0xe0485e, shininess: 90 });
                        else matCache[cKey] = MT.mat('foliage', b.col, { style: isNeedle ? 'needle' : 'broadleaf' });
                    } else {
                        matCache[cKey] = new THREE.MeshLambertMaterial({ color: b.col });
                    }
                }
                let geo;
                if (kind === 'berry') {
                    geo = new THREE.BoxGeometry(((Math.max(b.sx, b.sy, b.sz) * 0.55) * 1.72), ((Math.max(b.sx, b.sy, b.sz) * 0.55) * 1.72), ((Math.max(b.sx, b.sy, b.sz) * 0.55) * 1.72));
                } else if (kind === 'bark' && b.sy > b.sx * 1.4 && b.sy > b.sz * 1.4) {
                    const r = (b.sx + b.sz) * 0.28;
                    geo = MT ? MT.cylGeo(r * 0.86, r * 1.06, b.sy, 8, 1.5) : new THREE.BoxGeometry((Math.max(r * 0.86, r * 1.06) * 1.72), b.sy, (Math.max(r * 0.86, r * 1.06) * 1.72));
                } else {
                    geo = MT ? MT.boxGeo(b.sx, b.sy, b.sz, 1.4) : new THREE.BoxGeometry(b.sx, b.sy, b.sz);
                }
                const m = new THREE.Mesh(geo, matCache[cKey]);
                m.position.set(b.x, b.y, b.z);
                m.rotation.set(b.rx || 0, b.ry || 0, b.rz || 0);
                m.castShadow = castShadow;
                m.receiveShadow = true;
                group.add(m);
            }
        };

        addSculptedList(barkBoxes, 'bark', true);
        addSculptedList(foliageBoxes, 'foliage', true);
        addSculptedList(clutterBoxes, 'foliage', false);
        addSculptedList(berryBoxes, 'berry', false);

        return { group, meta: dummyProp };
    }

    Object.assign(AE_ROOT, {
        TREE_SPECS,
        BUSH_SPECS,
        pickBiomeTreeType,
        buildUpgradedTreeOrBushProp,
        buildPlantedTreeGroup
    });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            TREE_SPECS,
            BUSH_SPECS,
            pickBiomeTreeType,
            buildUpgradedTreeOrBushProp,
            buildPlantedTreeGroup
        };
    }
})();
