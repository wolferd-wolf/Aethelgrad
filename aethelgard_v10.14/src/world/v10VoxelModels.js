// Module: src/world/v10VoxelModels.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.5 — True Voxel 3D Model Builders (Vintage Story Aesthetic)
// Strictly layered pixel-textured voxel boxes (MT.boxGeo / THREE.BoxGeometry)
// Models: Barrel, Cooking Pot, Sealed Crock, Domed Clay Oven, Ground Storage
//         Piles, Rotating Quern, 4-Sail Windmill, Reciprocating Helve Hammer
// ============================================================================

function disposeGroup(group) {
    if (!group) return;
    group.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
            if (Array.isArray(o.material)) o.material.forEach(m => m && m.dispose && m.dispose());
            else if (o.material.dispose) o.material.dispose();
        }
    });
}

function voxMat(color, rough = 0.85, texType = null, opts = {}) {
    const MT = window.AE.MT;
    const params = {
        color,
        roughness: rough,
        metalness: opts.metalness || 0.04,
        emissive: opts.emissive || 0x000000,
        emissiveIntensity: opts.emissive ? (opts.emissiveIntensity || 0.7) : 0,
        transparent: Boolean(opts.transparent),
        opacity: opts.opacity !== undefined ? opts.opacity : 1.0
    };
    if (MT) {
        if (texType === 'wood' && MT.woodTex) params.map = MT.woodTex(color);
        else if (texType === 'bark' && MT.barkTex) params.map = MT.barkTex(color);
        else if (texType === 'stone' && MT.stoneTex) params.map = MT.stoneTex(color);
        else if (texType === 'metal' && MT.metalTex) params.map = MT.metalTex(color);
        else if (texType === 'fabric' && MT.fabricTex) params.map = MT.fabricTex(color);
    }
    return new THREE.MeshStandardMaterial(params);
}

function voxBox(w, h, d, mat, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    const MT = window.AE.MT;
    const geo = (MT && MT.boxGeo) ? MT.boxGeo(w, h, d, 2.0) : new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
}

// ============================================================================
// 1. VOXEL WOODEN BARREL (staves, iron hoops, liquid level, hide/log, lid)
// ============================================================================
const LIQUID_COLORS = {
    water: 0x3b82b6,
    limewater: 0xdce4e8,
    weak_tannin: 0x8f5628,
    strong_tannin: 0x472310
};

function buildVoxelBarrelMesh(barrel) {
    const g = new THREE.Group();
    const staveMat = voxMat(0x7c5432, 0.88, 'wood');
    const darkWood = voxMat(0x57381f, 0.90, 'wood');
    const hoopMat = voxMat(0x3a3e44, 0.42, 'metal', { metalness: 0.65 });

    // Bottom floor slab
    g.add(voxBox(0.68, 0.08, 0.68, darkWood, 0, 0.04, 0));

    // 8 voxel staves arranged around octagonal rim (hollow inside!)
    const staveOffsets = [
        [0, 0.34, 0.72, 0.10, 0],
        [0, -0.34, 0.72, 0.10, 0],
        [0.34, 0, 0.10, 0.72, 0],
        [-0.34, 0, 0.10, 0.72, 0],
        [0.26, 0.26, 0.20, 0.10, Math.PI / 4],
        [-0.26, 0.26, 0.20, 0.10, -Math.PI / 4],
        [0.26, -0.26, 0.20, 0.10, -Math.PI / 4],
        [-0.26, -0.26, 0.20, 0.10, Math.PI / 4]
    ];
    for (const [sx, sz, sw, sd, sry] of staveOffsets) {
        g.add(voxBox(sw, 0.84, sd, staveMat, sx, 0.46, sz, sry));
    }

    // Two forged iron hoops (lower & upper)
    for (const hy of [0.22, 0.70]) {
        g.add(voxBox(0.82, 0.06, 0.05, hoopMat, 0, hy, 0.38));
        g.add(voxBox(0.82, 0.06, 0.05, hoopMat, 0, hy, -0.38));
        g.add(voxBox(0.05, 0.06, 0.82, hoopMat, 0.38, hy, 0));
        g.add(voxBox(0.05, 0.06, 0.82, hoopMat, -0.38, hy, 0));
    }

    // Dynamic liquid level inside barrel
    if (barrel && barrel.liquidType && barrel.liters > 0 && !barrel.sealed) {
        const fill = Math.max(0.08, Math.min(1.0, barrel.liters / 50));
        const lCol = LIQUID_COLORS[barrel.liquidType] || 0x3b82b6;
        const lMat = voxMat(lCol, 0.22, null, { transparent: true, opacity: barrel.liquidType === 'water' ? 0.76 : 0.92 });
        const lH = 0.06 + fill * 0.64;
        g.add(voxBox(0.58, lH, 0.58, lMat, 0, 0.08 + lH * 0.5, 0));
    }

    // Visible floating item inside open barrel (hide, oak log, or compost rot)
    if (barrel && barrel.itemId && barrel.itemCount > 0 && !barrel.sealed) {
        let iCol = 0x8d6342;
        if (barrel.itemId === 'soaked_hide' || barrel.itemId === 'scraped_hide') iCol = 0xd6cab8;
        else if (barrel.itemId === 'prepared_hide') iCol = 0xa06438;
        else if (barrel.itemId === 'leather') iCol = 0x5c2f14;
        else if (barrel.itemId === 'rot' || barrel.itemId === 'compost') iCol = 0x38281c;
        else if (barrel.itemId === 'oak_log') iCol = 0x6b4728;
        const topY = barrel.liters > 0 ? (0.14 + Math.min(1, barrel.liters / 50) * 0.60) : 0.24;
        g.add(voxBox(0.42, 0.10, 0.34, voxMat(iCol, 0.9), 0, topY, 0, 0.35));
    }

    // Sealed wooden lid cap + iron handle bar
    if (barrel && barrel.sealed) {
        g.add(voxBox(0.74, 0.07, 0.74, darkWood, 0, 0.88, 0));
        g.add(voxBox(0.28, 0.05, 0.07, hoopMat, 0, 0.93, 0));
    }

    return g;
}

// ============================================================================
// 2. VOXEL COOKING POT (terracotta body, handles, bubbling stew, lid)
// ============================================================================
function buildVoxelCookingPotMesh(pot) {
    const g = new THREE.Group();
    const clayMat = voxMat(0x8e4a32, 0.82, 'stone');
    const rimMat = voxMat(0x6e3522, 0.85, 'stone');

    // Squat voxel pot base & walls
    g.add(voxBox(0.44, 0.08, 0.44, rimMat, 0, 0.04, 0));
    g.add(voxBox(0.50, 0.30, 0.07, clayMat, 0, 0.20, 0.22));
    g.add(voxBox(0.50, 0.30, 0.07, clayMat, 0, 0.20, -0.22));
    g.add(voxBox(0.07, 0.30, 0.50, clayMat, 0.22, 0.20, 0));
    g.add(voxBox(0.07, 0.30, 0.50, clayMat, -0.22, 0.20, 0));
    // Side lug handles
    g.add(voxBox(0.08, 0.08, 0.14, rimMat, 0.28, 0.26, 0));
    g.add(voxBox(0.08, 0.08, 0.14, rimMat, -0.28, 0.26, 0));

    // Stew / broth contents
    const hasContent = pot && ((pot.ingredients && pot.ingredients.length > 0) || (pot.portions || 0) > 0);
    if (hasContent) {
        let stewCol = 0x9c4221;
        if (pot.mealType === 'porridge') stewCol = 0xd4a957;
        else if (pot.mealType === 'soup') stewCol = 0x5c7c32;
        else if (pot.mealType === 'berry_compote') stewCol = 0x7c2040;
        const fillY = pot.portions > 0 ? (0.12 + (pot.portions / 4) * 0.18) : (0.12 + Math.min(4, pot.ingredients.length) * 0.04);
        const stewMat = voxMat(stewCol, 0.35, null, { emissive: pot.state === 'cooking' ? 0x3b1206 : 0x000000, emissiveIntensity: 0.35 });
        g.add(voxBox(0.36, fillY, 0.36, stewMat, 0, 0.08 + fillY * 0.5, 0));
    }

    // Terracotta lid while actively simmering
    if (pot && pot.state === 'cooking') {
        g.add(voxBox(0.46, 0.06, 0.46, rimMat, 0, 0.37, 0));
        g.add(voxBox(0.10, 0.06, 0.10, clayMat, 0, 0.42, 0));
    }

    return g;
}

// ============================================================================
// 3. VOXEL CLAY CROCK (glazed vessel + visible golden wax/fat seal cap)
// ============================================================================
function buildVoxelCrockMesh(crock) {
    const g = new THREE.Group();
    const glazeMat = voxMat(0x9b5a3c, 0.72, 'stone');
    const bandMat = voxMat(0x523124, 0.78, 'stone');

    g.add(voxBox(0.34, 0.36, 0.34, glazeMat, 0, 0.18, 0));
    g.add(voxBox(0.37, 0.06, 0.37, bandMat, 0, 0.28, 0));
    g.add(voxBox(0.30, 0.07, 0.30, glazeMat, 0, 0.38, 0));

    if (crock && crock.sealed) {
        const sealCol = crock.sealType === 'beeswax' ? 0xeab308 : 0xf3e5ab;
        const sealMat = voxMat(sealCol, 0.45);
        g.add(voxBox(0.32, 0.07, 0.32, sealMat, 0, 0.43, 0));
        g.add(voxBox(0.14, 0.04, 0.14, sealMat, 0, 0.47, 0));
    } else if (crock && (crock.portions || 0) > 0) {
        g.add(voxBox(0.24, 0.04, 0.24, voxMat(0x8a3c1e, 0.4), 0, 0.40, 0));
    }

    return g;
}

// ============================================================================
// 4. VOXEL DOMED CLAY OVEN (hearth base, stepped voxel dome, embers, bread/pie)
// ============================================================================
function buildVoxelClayOvenMesh(oven) {
    const g = new THREE.Group();
    const stoneMat = voxMat(0x6b6e72, 0.90, 'stone');
    const clayMat = voxMat(0xa86c48, 0.88, 'stone');
    const sootMat = voxMat(0x2a2420, 0.95);

    // Hearth stone plinth
    g.add(voxBox(1.04, 0.24, 1.04, stoneMat, 0, 0.12, 0));
    // Floor slab inside oven
    g.add(voxBox(0.76, 0.06, 0.76, sootMat, 0, 0.26, 0));

    // Left, right, back voxel dome walls (open front mouth at +Z)
    g.add(voxBox(0.18, 0.56, 0.96, clayMat, -0.42, 0.52, 0));
    g.add(voxBox(0.18, 0.56, 0.96, clayMat, 0.42, 0.52, 0));
    g.add(voxBox(0.96, 0.56, 0.18, clayMat, 0, 0.52, -0.42));
    // Arch lintel over mouth
    g.add(voxBox(0.96, 0.18, 0.16, clayMat, 0, 0.72, 0.42));
    // Stepped voxel dome crown & chimney vent
    g.add(voxBox(0.84, 0.16, 0.84, clayMat, 0, 0.86, 0));
    g.add(voxBox(0.56, 0.14, 0.56, clayMat, 0, 0.98, 0));
    g.add(voxBox(0.24, 0.22, 0.24, stoneMat, 0, 1.12, -0.18));

    // Firewood or glowing ember bed
    if (oven) {
        if (oven.state === 'preheating' || (oven.tempC || 0) >= 150) {
            const glowInt = oven.state === 'preheating' ? 1.15 : 0.65;
            const emberMat = voxMat(0xff5a1f, 0.5, null, { emissive: 0xff4500, emissiveIntensity: glowInt });
            g.add(voxBox(0.58, 0.08, 0.58, emberMat, 0, 0.31, -0.02));
        } else if ((oven.fuelCount || 0) > 0) {
            const logMat = voxMat(0x5c3d24, 0.9, 'bark');
            for (let i = 0; i < Math.min(4, oven.fuelCount); i++) {
                g.add(voxBox(0.52, 0.09, 0.10, logMat, 0, 0.33, -0.18 + i * 0.12));
            }
        }

        // Physical bread loaf or pie visibly baking inside the oven!
        if (oven.bakingItem) {
            const progress = Math.max(0, Math.min(1, (oven.bakeTimer || 0) / Math.max(1, oven.bakeDuration || 18)));
            const isPie = oven.bakingItem === 'meat_pie' || oven.bakingItem === 'berry_pie';
            // Raw pale dough -> golden-brown baked crust
            const crustCol = progress > 0.85 ? 0xc27a34 : (progress > 0.4 ? 0xd9a760 : 0xe8dec3);
            const bakeMat = voxMat(crustCol, 0.78);
            if (isPie) {
                g.add(voxBox(0.42, 0.14, 0.42, bakeMat, 0, 0.40, 0.05));
                const fillCol = oven.bakingItem === 'berry_pie' ? 0x7e2246 : 0x7a3418;
                g.add(voxBox(0.32, 0.03, 0.32, voxMat(fillCol, 0.6), 0, 0.48, 0.05));
            } else {
                g.add(voxBox(0.44, 0.16, 0.26, bakeMat, 0, 0.40, 0.05));
                g.add(voxBox(0.36, 0.06, 0.20, bakeMat, 0, 0.50, 0.05));
            }
        }
    }

    return g;
}

// ============================================================================
// 5. VOXEL GROUND STORAGE PILES (firewood stacks, ingot bars, 2x2 crocks/bowls)
// ============================================================================
const INGOT_COLORS = {
    copper_ingot: 0xc86d44,
    bronze_ingot: 0xb88248,
    tin_bronze_ingot: 0xc98a4b,
    iron_ingot: 0x8b95a0,
    steel_ingot: 0x5c6670
};

function buildVoxelGroundPileMesh(pile) {
    const g = new THREE.Group();
    if (!pile || !pile.itemId || (pile.count || 0) <= 0) return g;
    const count = Math.min(16, pile.count);

    if (pile.itemId === 'firewood') {
        const logMat = voxMat(0x6b4728, 0.90, 'bark');
        for (let i = 0; i < count; i++) {
            const layer = Math.floor(i / 4);
            const col = i % 4;
            const rotY = (layer % 2) * (Math.PI / 2);
            const offset = -0.30 + col * 0.20;
            const lx = (layer % 2) ? 0 : offset;
            const lz = (layer % 2) ? offset : 0;
            g.add(voxBox(0.16, 0.15, 0.78, logMat, lx, 0.08 + layer * 0.15, lz, rotY));
        }
    } else if (INGOT_COLORS[pile.itemId]) {
        const mat = voxMat(INGOT_COLORS[pile.itemId], 0.35, 'metal', { metalness: 0.75 });
        for (let i = 0; i < count; i++) {
            const layer = Math.floor(i / 4);
            const col = i % 4;
            const rotY = (layer % 2) * (Math.PI / 2);
            const offset = -0.24 + col * 0.16;
            const lx = (layer % 2) ? 0 : offset;
            const lz = (layer % 2) ? offset : 0;
            g.add(voxBox(0.12, 0.08, 0.44, mat, lx, 0.04 + layer * 0.085, lz, rotY));
        }
    } else if (pile.itemId === 'clay_crock' || pile.itemId === 'filled_crock') {
        const offsets = [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]];
        for (let i = 0; i < Math.min(4, count); i++) {
            const sub = buildVoxelCrockMesh({ portions: pile.itemId === 'filled_crock' ? 4 : 0, sealed: Boolean(pile.sealed) });
            sub.position.set(offsets[i][0], 0, offsets[i][1]);
            g.add(sub);
        }
    } else {
        // Generic stacked clay bowls / small items in 2x2 grid
        const bowlMat = voxMat(0x9a5c3c, 0.8, 'stone');
        const offsets = [[-0.20, -0.20], [0.20, -0.20], [-0.20, 0.20], [0.20, 0.20]];
        for (let i = 0; i < Math.min(4, count); i++) {
            g.add(voxBox(0.28, 0.12, 0.28, bowlMat, offsets[i][0], 0.06, offsets[i][1]));
        }
    }
    return g;
}

// ============================================================================
// 6. VOXEL STONE QUERN (static netherstone + rotating runner stone + crank)
// ============================================================================
function buildVoxelQuernMesh(quern) {
    const g = new THREE.Group();
    const baseStone = voxMat(0x6e7175, 0.92, 'stone');
    const runnerStone = voxMat(0x888c92, 0.88, 'stone');
    const handleMat = voxMat(0x6b4728, 0.85, 'wood');

    // Heavy square-beveled lower bedstone
    g.add(voxBox(0.86, 0.26, 0.86, baseStone, 0, 0.13, 0));
    g.add(voxBox(0.74, 0.06, 0.74, baseStone, 0, 0.29, 0));

    // Rotating upper runner stone group
    const runner = new THREE.Group();
    runner.name = 'quern_runner';
    runner.position.set(0, 0.32, 0);
    runner.add(voxBox(0.72, 0.20, 0.72, runnerStone, 0, 0.10, 0));
    runner.add(voxBox(0.18, 0.06, 0.18, voxMat(0x3a3c40, 0.9), 0, 0.22, 0)); // center hopper hole
    runner.add(voxBox(0.08, 0.28, 0.08, handleMat, 0.26, 0.30, 0)); // turning wooden crank peg
    g.add(runner);
    g.userData.runner = runner;

    // Flour / lime powder mound at side when output ready
    if (quern && (quern.outputCount || 0) > 0) {
        const dustCol = quern.outputId === 'lime' ? 0xe5e7eb : 0xf3e8c8;
        g.add(voxBox(0.28, 0.10, 0.24, voxMat(dustCol, 0.95), 0.52, 0.05, 0.18));
    }

    return g;
}

// ============================================================================
// 7. VOXEL 4-SAIL WINDMILL (timber tower + rotating rotor hub + linen sails)
// ============================================================================
function buildVoxelWindmillMesh(windmill) {
    const g = new THREE.Group();
    const timberMat = voxMat(0x694528, 0.90, 'wood');
    const braceMat = voxMat(0x4c311b, 0.92, 'wood');
    const ironMat = voxMat(0x3a3f46, 0.45, 'metal', { metalness: 0.65 });
    const sailMat = voxMat(0xe8dec8, 0.88, 'fabric');

    // Sturdy timber post & cross-braced plinth
    g.add(voxBox(1.10, 0.28, 1.10, braceMat, 0, 0.14, 0));
    g.add(voxBox(0.46, 4.20, 0.46, timberMat, 0, 2.24, 0));
    g.add(voxBox(0.86, 0.22, 0.86, braceMat, 0, 4.24, 0));

    // Rotating rotor hub + 4 voxel sail arms
    const rotor = new THREE.Group();
    rotor.name = 'windmill_rotor';
    rotor.position.set(0, 4.24, 0.52);
    rotor.add(voxBox(0.38, 0.38, 0.54, ironMat, 0, 0, -0.10));

    const sailSets = Math.max(1, Math.min(5, (windmill && windmill.sailSets) || 4));
    const armLen = 1.6 + sailSets * 0.42;
    for (let i = 0; i < 4; i++) {
        const arm = new THREE.Group();
        arm.rotation.z = (i * Math.PI) / 2;
        // Main wooden spar
        arm.add(voxBox(0.12, armLen, 0.10, timberMat, 0, armLen * 0.5, 0.12));
        // Woven linen voxel sailcloth panel offset slightly to one side of spar
        arm.add(voxBox(0.56, armLen * 0.78, 0.04, sailMat, 0.30, armLen * 0.56, 0.14));
        // Cross ribs
        for (let r = 0; r < 3; r++) {
            arm.add(voxBox(0.62, 0.06, 0.07, braceMat, 0.28, armLen * (0.28 + r * 0.28), 0.12));
        }
        rotor.add(arm);
    }
    g.add(rotor);
    g.userData.rotor = rotor;
    return g;
}

// ============================================================================
// 8. VOXEL HELVE HAMMER (timber frame, anvil block, pivoting hammer arm)
// ============================================================================
function buildVoxelHelveHammerMesh(helve) {
    const g = new THREE.Group();
    const timberMat = voxMat(0x634024, 0.90, 'wood');
    const stoneMat = voxMat(0x5c6066, 0.92, 'stone');
    const ironMat = voxMat(0x3a3f46, 0.38, 'metal', { metalness: 0.72 });

    // Timber upright frame & cam axle base
    g.add(voxBox(0.24, 0.95, 0.24, timberMat, -0.55, 0.48, -0.26));
    g.add(voxBox(0.24, 0.95, 0.24, timberMat, -0.55, 0.48, 0.26));
    g.add(voxBox(0.22, 0.22, 0.80, ironMat, -0.55, 0.72, 0));

    // Heavy stone plinth + iron anvil under hammer strike zone
    g.add(voxBox(0.62, 0.34, 0.54, stoneMat, 0.62, 0.17, 0));
    g.add(voxBox(0.54, 0.24, 0.36, ironMat, 0.62, 0.46, 0));

    // Glowing iron bloom sitting on the anvil when loaded
    if (helve && helve.inputItem) {
        const bloomMat = voxMat(0xff6b2b, 0.45, 'metal', { emissive: 0xff4500, emissiveIntensity: 0.95 });
        g.add(voxBox(0.28, 0.12, 0.22, bloomMat, 0.62, 0.64, 0));
    }

    // Pivoting timber hammer arm + iron hammerhead
    const armPivot = new THREE.Group();
    armPivot.name = 'helve_arm';
    armPivot.position.set(-0.55, 0.72, 0);
    armPivot.add(voxBox(1.38, 0.16, 0.16, timberMat, 0.55, 0, 0));
    armPivot.add(voxBox(0.32, 0.30, 0.26, ironMat, 1.17, -0.06, 0));
    g.add(armPivot);
    g.userData.armPivot = armPivot;

    return g;
}


// ============================================================================
// 9. VOXEL VINTAGE STORY FIREPIT (tinder -> 1..4 firewood -> lit flames/embers -> pot/crucible)
// ============================================================================
function buildVoxelFirepitMesh(fp) {
    const g = new THREE.Group();
    const stoneMat = voxMat(0x6c7076, 0.92, 'stone');
    const grassMat = voxMat(0xc2a95b, 0.95);
    const woodMat  = voxMat(0x6b4423, 0.90, 'bark');
    const ashMat   = voxMat(0x363432, 0.96);

    if (!fp || fp.state === 'tinder') {
        // Woven dry grass tinder bed + partial stacked firewood (0..3)
        g.add(voxBox(0.56, 0.08, 0.56, grassMat, 0, 0.04, 0));
        g.add(voxBox(0.42, 0.06, 0.42, grassMat, 0, 0.09, 0, 0.45));
        const wc = fp ? Math.min(4, fp.woodCount || 0) : 0;
        for (let i = 0; i < wc; i++) {
            const ang = (i * Math.PI) / 2 + 0.35;
            g.add(voxBox(0.58, 0.11, 0.12, woodMat, Math.cos(ang) * 0.06, 0.14 + (i >= 2 ? 0.09 : 0), Math.sin(ang) * 0.06, ang));
        }
        return g;
    }

    // Ring of 8 fieldstones around hearth
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.add(voxBox(0.20, 0.14, 0.18, stoneMat, Math.cos(a) * 0.40, 0.07, Math.sin(a) * 0.40, -a));
    }

    // Ash / glowing ember base
    const isLit = fp.state === 'lit';
    const isEmbers = fp.state === 'embers';
    const bedMat = isLit
        ? voxMat(0xff5a1f, 0.55, null, { emissive: 0xff4500, emissiveIntensity: 1.15 })
        : (isEmbers ? voxMat(0x7c2d12, 0.75, null, { emissive: 0xd9380b, emissiveIntensity: 0.55 }) : ashMat);
    g.add(voxBox(0.54, 0.07, 0.54, bedMat, 0, 0.04, 0));

    // Criss-crossed firewood logs (or charred charcoal bed if high-temp fuel)
    const fuelCol = (fp.activeFuelMaxTempC || 700) >= 1100 ? 0x22252a : 0x5c381c;
    const fMat = voxMat(fuelCol, 0.90, 'bark', isLit ? { emissive: 0x7c2008, emissiveIntensity: 0.45 } : {});
    for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 4;
        g.add(voxBox(0.56, 0.10, 0.11, fMat, 0, 0.11 + (i % 2) * 0.07, 0, ang));
    }

    // Multi-layer flickering voxel flame + warm PointLight when lit
    if (isLit) {
        const flameGrp = new THREE.Group();
        flameGrp.position.set(0, 0.18, 0);
        const outerFlame = voxMat(0xf97316, 0.35, null, { emissive: 0xff5a1f, emissiveIntensity: 1.4, transparent: true, opacity: 0.88 });
        const innerFlame = voxMat(0xfef08a, 0.25, null, { emissive: 0xfacc15, emissiveIntensity: 1.6 });
        flameGrp.add(voxBox(0.28, 0.34, 0.28, outerFlame, 0, 0.17, 0, 0.4));
        flameGrp.add(voxBox(0.16, 0.46, 0.16, innerFlame, 0, 0.23, 0, 0.9));
        g.add(flameGrp);
        g.userData.flame = flameGrp;

        if (typeof THREE.PointLight === 'function') {
            const light = new THREE.PointLight(0xff8c38, 2.2, 13, 1.8);
            light.position.set(0, 0.65, 0);
            g.add(light);
            g.userData.light = light;
        }
    }

    // Mounted Clay Crucible (with glowing molten metal if melted!)
    if (fp.hasCrucible) {
        const clayMat = voxMat(0x6b3e2e, 0.82, 'stone');
        g.add(voxBox(0.32, 0.26, 0.32, clayMat, 0, 0.32, 0));
        if (fp.crucibleMolten) {
            const moltenMat = voxMat(0xff9a2e, 0.25, null, { emissive: 0xff6b00, emissiveIntensity: 1.5 });
            g.add(voxBox(0.24, 0.06, 0.24, moltenMat, 0, 0.45, 0));
        } else if (fp.crucibleTotal > 0) {
            g.add(voxBox(0.22, 0.05, 0.22, voxMat(0xb86d42, 0.5, 'metal'), 0, 0.44, 0));
        }
    } else if (fp.inputItem || fp.outputItem) {
        // Roasting food sitting on hearth stone over fire
        const col = fp.outputItem ? 0x8b4513 : 0xb84a39;
        g.add(voxBox(0.28, 0.08, 0.22, voxMat(col, 0.72), 0, 0.30, 0, 0.3));
    }

    return g;
}

    Object.assign(window.AE, {
        disposeVoxelGroup: disposeGroup,
        buildVoxelBarrelMesh,
        buildVoxelCookingPotMesh,
        buildVoxelCrockMesh,
        buildVoxelClayOvenMesh,
        buildVoxelGroundPileMesh,
        buildVoxelQuernMesh,
        buildVoxelWindmillMesh,
        buildVoxelHelveHammerMesh,
        buildVoxelFirepitMesh
    });
})();
