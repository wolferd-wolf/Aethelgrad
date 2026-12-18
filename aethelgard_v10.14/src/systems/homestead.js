// Module: src/systems/homestead.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v3.0 — Tactile Handcrafted Homestead Systems
// Progressive Block Cracking, Pooled Footprints & Blood Trails,
// Underground Masonry Food Cellars, Deployable Homestead Meshes & Farming
// ============================================================================

const TRACK_POOL_SIZE = 70;
const TRACK_LIFETIME_SEC = 26.0;
const CROP_GROWTH_SECONDS = 90.0;

// ----------------------------------------------------------------------------
// 1. Progressive Block Cracking (4-Stage Procedural Crack Overlay + Wireframe)
// ----------------------------------------------------------------------------

function getBlockHardness(blockId, pickTier) {
    const BLOCK = window.AE.BLOCK || {};
    const BLOCK_DEFS = window.AE.BLOCK_DEFS || {};
    const tier = Math.max(0, Number(pickTier) || 0);
    const reduction = Math.max(0, tier - 1);

    let base = 2;

    if (blockId === BLOCK.OBSIDIAN) {
        base = 5;
    } else if (
        blockId === BLOCK.BASALT ||
        blockId === BLOCK.BASALT_BRICKS ||
        blockId === BLOCK.IRON_ORE ||
        blockId === BLOCK.COPPER_ORE ||
        blockId === BLOCK.TIN_ORE ||
        blockId === BLOCK.ZINC_ORE ||
        blockId === BLOCK.BISMUTH_ORE ||
        blockId === BLOCK.GOLD_SILVER_ORE ||
        blockId === BLOCK.SURFACE_COPPER ||
        blockId === BLOCK.COAL_ORE ||
        blockId === BLOCK.BITUMINOUS_ORE ||
        blockId === BLOCK.QUARTZ_ORE ||
        blockId === BLOCK.CRYSTAL_CLUSTER ||
        blockId === BLOCK.MAGMA_ROCK
    ) {
        base = 4;
    } else if (
        blockId === BLOCK.STONE ||
        blockId === BLOCK.COBBLE ||
        blockId === BLOCK.STONE_BRICKS ||
        blockId === BLOCK.MOSSY_BRICKS ||
        blockId === BLOCK.LIMESTONE ||
        blockId === BLOCK.LIMESTONE_BRICKS ||
        blockId === BLOCK.SLATE ||
        blockId === BLOCK.SHALE ||
        blockId === BLOCK.SLATE_BRICKS ||
        blockId === BLOCK.SANDSTONE ||
        blockId === BLOCK.SANDSTONE_BRICKS ||
        blockId === BLOCK.MUDBRICKS ||
        blockId === BLOCK.TERRACOTTA ||
        blockId === BLOCK.REDROCK ||
        blockId === BLOCK.DRIPSTONE ||
        blockId === BLOCK.FLINT_ROCK ||
        blockId === BLOCK.FURNACE ||
        blockId === BLOCK.ICE ||
        blockId === BLOCK.SALT_CRUST
    ) {
        base = 3;
    } else if (
        blockId === BLOCK.DIRT ||
        blockId === BLOCK.GRASS ||
        blockId === BLOCK.SAND ||
        blockId === BLOCK.GRAVEL ||
        blockId === BLOCK.SNOW ||
        blockId === BLOCK.MOSS ||
        blockId === BLOCK.HEATHER ||
        blockId === BLOCK.BIRCH_GRASS ||
        blockId === BLOCK.SAVANNA_GRASS ||
        blockId === BLOCK.JUNGLE_TURF ||
        blockId === BLOCK.MUD ||
        blockId === BLOCK.PEAT ||
        blockId === BLOCK.ASH ||
        blockId === BLOCK.PLANKS ||
        blockId === BLOCK.OAK_LOG ||
        blockId === BLOCK.PINE_LOG ||
        blockId === BLOCK.BIRCH_LOG ||
        blockId === BLOCK.ANCIENT_LOG ||
        blockId === BLOCK.OAK_PLANKS ||
        blockId === BLOCK.PINE_PLANKS ||
        blockId === BLOCK.BIRCH_PLANKS ||
        blockId === BLOCK.ANCIENT_PLANKS ||
        blockId === BLOCK.CRAFTING_TABLE ||
        blockId === BLOCK.GLOW_SHROOM
    ) {
        base = 2;
    } else if (BLOCK_DEFS[blockId]) {
        const def = BLOCK_DEFS[blockId];
        if (def.isOre) base = 4;
        else if (def.footstep === 'stone') base = 3;
        else base = 2;
    }

    return Math.max(1, Math.min(5, base - reduction));
}

const _crackState = {
    x: null,
    y: null,
    z: null,
    blockId: null,
    hits: 0,
    overlayGroup: null,
    overlayBoxMesh: null,
    overlayWireMesh: null,
    stageTextures: null
};

function createProceduralCanvas(size, drawFn) {
    if (typeof document === 'undefined' || !document.createElement) {
        return null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext && canvas.getContext('2d');
    if (ctx && drawFn) {
        drawFn(ctx, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
}

function buildCrackStageTextures() {
    if (_crackState.stageTextures) return _crackState.stageTextures;
    const textures = [];

    for (let stage = 0; stage < 4; stage++) {
        const tex = createProceduralCanvas(64, (ctx, s) => {
            ctx.clearRect(0, 0, s, s);
            const cx = s * 0.5;
            const cy = s * 0.5;

            // Subtle dark stress tint around fractures
            const stressAlpha = 0.08 + stage * 0.08;
            ctx.fillStyle = `rgba(18, 16, 14, ${stressAlpha.toFixed(2)})`;
            ctx.fillRect(0, 0, s, s);

            // Deterministic jagged crack branches expanding across stages 0..3
            const branchCount = 3 + stage * 3;
            const maxReach = 12 + stage * 8;
            ctx.lineCap = 'square';

            for (let b = 0; b < branchCount; b++) {
                const angle = (b / branchCount) * Math.PI * 2 + (stage * 0.37) + ((b % 2) * 0.19);
                let px = cx + Math.cos(angle) * 2;
                let py = cy + Math.sin(angle) * 2;

                // Dark fracture core
                ctx.strokeStyle = `rgba(14, 12, 10, ${(0.58 + stage * 0.12).toFixed(2)})`;
                ctx.lineWidth = stage >= 2 ? 2.4 : 1.7;
                ctx.beginPath();
                ctx.moveTo(px, py);

                const segs = 3 + stage;
                for (let k = 1; k <= segs; k++) {
                    const frac = k / segs;
                    const jitter = Math.sin(b * 13.7 + k * 5.3 + stage * 2.1) * (3.2 + stage * 1.2);
                    const r = maxReach * frac;
                    const nx = cx + Math.cos(angle) * r - Math.sin(angle) * jitter;
                    const ny = cy + Math.sin(angle) * r + Math.cos(angle) * jitter;
                    ctx.lineTo(nx, ny);

                    // Secondary hairline forks on later stages
                    if (stage >= 1 && k === Math.floor(segs * 0.6)) {
                        const forkAng = angle + (b % 2 === 0 ? 0.65 : -0.65);
                        ctx.moveTo(nx, ny);
                        ctx.lineTo(nx + Math.cos(forkAng) * (5 + stage * 3), ny + Math.sin(forkAng) * (5 + stage * 3));
                        ctx.moveTo(nx, ny);
                    }
                    px = nx;
                    py = ny;
                }
                ctx.stroke();

                // Pale chipped mineral edge highlight
                ctx.strokeStyle = `rgba(235, 228, 214, ${(0.18 + stage * 0.06).toFixed(2)})`;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(cx + 1, cy + 1);
                ctx.lineTo(px + 1, py + 1);
                ctx.stroke();
            }

            // Central chipped pit on stages 2 and 3
            if (stage >= 2) {
                ctx.fillStyle = 'rgba(10, 9, 8, 0.72)';
                const pitSize = stage === 2 ? 6 : 11;
                ctx.fillRect(cx - pitSize * 0.5, cy - pitSize * 0.5, pitSize, pitSize);
            }
        });
        textures.push(tex);
    }

    _crackState.stageTextures = textures;
    return textures;
}

function ensureCrackOverlay(engine) {
    if (_crackState.overlayGroup) {
        if (engine && engine.scene && !_crackState.overlayGroup.parent) {
            engine.scene.add(_crackState.overlayGroup);
        }
        return _crackState.overlayGroup;
    }

    const group = new THREE.Group();
    group.name = 'ae_block_crack_overlay';
    group.visible = false;

    const textures = buildCrackStageTextures();
    const boxGeo = new THREE.BoxGeometry(1.008, 1.008, 1.008);
    const boxMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: textures[0] || null,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
    });
    const boxMesh = new THREE.Mesh(boxGeo, boxMat);
    boxMesh.renderOrder = 4;

    const edgesGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.016, 1.016, 1.016));
    const wireMat = new THREE.LineBasicMaterial({
        color: 0x2b241d,
        transparent: true,
        opacity: 0.65
    });
    const wireMesh = new THREE.LineSegments(edgesGeo, wireMat);
    wireMesh.renderOrder = 5;

    group.add(boxMesh, wireMesh);

    _crackState.overlayGroup = group;
    _crackState.overlayBoxMesh = boxMesh;
    _crackState.overlayWireMesh = wireMesh;

    if (engine && engine.scene) {
        engine.scene.add(group);
    }
    return group;
}

function clearCrackOverlay() {
    _crackState.x = null;
    _crackState.y = null;
    _crackState.z = null;
    _crackState.blockId = null;
    _crackState.hits = 0;
    if (_crackState.overlayGroup) {
        _crackState.overlayGroup.visible = false;
    }
}

function hitBlockProgressive(hit, pickTier, engine, efficiency = 1.0) {
    if (!hit || hit.x === undefined || hit.y === undefined || hit.z === undefined) {
        clearCrackOverlay();
        return { broken: false, stage: 0, progress: 0 };
    }

    const isSameBlock = (
        _crackState.x === hit.x &&
        _crackState.y === hit.y &&
        _crackState.z === hit.z &&
        _crackState.blockId === hit.blockId
    );

    if (!isSameBlock) {
        _crackState.x = hit.x;
        _crackState.y = hit.y;
        _crackState.z = hit.z;
        _crackState.blockId = hit.blockId;
        _crackState.hits = 0;
    }

    _crackState.hits += (typeof efficiency === 'number' && efficiency > 0 ? efficiency : 1.0);
    const hardness = getBlockHardness(hit.blockId, pickTier);
    const progress = Math.min(1, _crackState.hits / hardness);
    const broken = _crackState.hits >= hardness;
    const stage = Math.min(3, Math.floor(progress * 3.999));

    const overlay = ensureCrackOverlay(engine);
    if (broken) {
        clearCrackOverlay();
        return { broken: true, stage: 3, progress: 1 };
    }

    const textures = buildCrackStageTextures();
    overlay.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    overlay.visible = true;

    if (_crackState.overlayBoxMesh && _crackState.overlayBoxMesh.material) {
        _crackState.overlayBoxMesh.material.map = textures[stage] || null;
        _crackState.overlayBoxMesh.material.opacity = 0.72 + stage * 0.08;
        _crackState.overlayBoxMesh.material.needsUpdate = true;
    }
    if (_crackState.overlayWireMesh && _crackState.overlayWireMesh.material) {
        _crackState.overlayWireMesh.material.opacity = 0.45 + stage * 0.14;
    }

    return { broken: false, stage, progress };
}

// ----------------------------------------------------------------------------
// 2. Pooled Footprints & Wounded Animal Blood Trails (70 Meshes, Zero GC)
// ----------------------------------------------------------------------------

const _trackPool = {
    initialized: false,
    cursor: 0,
    slots: [],
    textures: null,
    sharedGeo: null
};

function buildTrackDecalTextures() {
    if (_trackPool.textures) return _trackPool.textures;

    const footprintSnow = createProceduralCanvas(64, (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        // Boot sole indentation in snow (cool steel-blue shadow + crisp rim)
        ctx.fillStyle = 'rgba(72, 92, 114, 0.72)';
        ctx.beginPath();
        ctx.ellipse(s * 0.5, s * 0.36, 10, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(s * 0.5, s * 0.74, 8, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(232, 242, 250, 0.48)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(s * 0.5, s * 0.36, 11, 16, 0, 0, Math.PI * 2);
        ctx.stroke();
    });

    const footprintMud = createProceduralCanvas(64, (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        // Dark wet mud boot impression + small mud flecks
        ctx.fillStyle = 'rgba(42, 31, 22, 0.82)';
        ctx.beginPath();
        ctx.ellipse(s * 0.5, s * 0.35, 10, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(s * 0.5, s * 0.73, 8, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(62, 46, 33, 0.65)';
        ctx.beginPath();
        ctx.arc(16, 20, 3, 0, Math.PI * 2);
        ctx.arc(48, 38, 2.5, 0, Math.PI * 2);
        ctx.arc(19, 50, 2, 0, Math.PI * 2);
        ctx.fill();
    });

    const bloodDrop = createProceduralCanvas(64, (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        // Deep arterial crimson droplet + trailing spatter beads
        ctx.fillStyle = 'rgba(138, 18, 22, 0.90)';
        ctx.beginPath();
        ctx.ellipse(s * 0.5, s * 0.5, 13, 10, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(92, 10, 14, 0.88)';
        ctx.beginPath();
        ctx.arc(s * 0.48, s * 0.49, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(155, 24, 28, 0.78)';
        ctx.beginPath();
        ctx.arc(s * 0.28, s * 0.32, 3.8, 0, Math.PI * 2);
        ctx.arc(s * 0.74, s * 0.66, 3.2, 0, Math.PI * 2);
        ctx.arc(s * 0.68, s * 0.28, 2.2, 0, Math.PI * 2);
        ctx.fill();
    });

    _trackPool.textures = {
        footprint_snow: footprintSnow,
        footprint_mud: footprintMud,
        blood_drop: bloodDrop
    };
    return _trackPool.textures;
}

function ensureTrackPool(engine) {
    if (_trackPool.initialized) {
        if (engine && engine.scene) {
            for (let i = 0; i < _trackPool.slots.length; i++) {
                const m = _trackPool.slots[i].mesh;
                if (m && !m.parent) engine.scene.add(m);
            }
        }
        return _trackPool;
    }

    const textures = buildTrackDecalTextures();
    _trackPool.sharedGeo = new THREE.PlaneGeometry(0.46, 0.46);
    _trackPool.slots = new Array(TRACK_POOL_SIZE);

    for (let i = 0; i < TRACK_POOL_SIZE; i++) {
        const mat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            map: textures.footprint_mud || null,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1
        });
        const mesh = new THREE.Mesh(_trackPool.sharedGeo, mat);
        mesh.rotation.order = 'YXZ';
        mesh.rotation.x = -Math.PI * 0.5;
        mesh.visible = false;
        mesh.renderOrder = 2;
        if (engine && engine.scene) {
            engine.scene.add(mesh);
        }
        _trackPool.slots[i] = {
            mesh,
            active: false,
            age: 0,
            maxAge: TRACK_LIFETIME_SEC,
            baseOpacity: 0.65,
            kind: 'footprint_mud'
        };
    }

    _trackPool.initialized = true;
    return _trackPool;
}

function spawnTrackDecal(pos, kind, rotY, engine) {
    if (!pos) return null;
    const pool = ensureTrackPool(engine);
    const textures = buildTrackDecalTextures();
    const resolvedKind = (kind === 'footprint_snow' || kind === 'footprint_mud' || kind === 'blood_drop')
        ? kind
        : 'footprint_mud';

    const slot = pool.slots[pool.cursor];
    pool.cursor = (pool.cursor + 1) % TRACK_POOL_SIZE;

    slot.active = true;
    slot.age = 0;
    slot.maxAge = TRACK_LIFETIME_SEC;
    slot.kind = resolvedKind;

    let baseOpacity = 0.62;
    let scaleX = 0.92;
    let scaleY = 1.05;
    let tint = 0xffffff;

    if (resolvedKind === 'footprint_snow') {
        baseOpacity = 0.58;
        scaleX = 0.90;
        scaleY = 1.08;
        tint = 0xdbeafe;
    } else if (resolvedKind === 'blood_drop') {
        baseOpacity = 0.84;
        const sizeJitter = 0.78 + ((pool.cursor * 37) % 10) * 0.045;
        scaleX = sizeJitter;
        scaleY = sizeJitter;
        tint = 0xb91c1c;
    } else {
        baseOpacity = 0.68;
        scaleX = 0.92;
        scaleY = 1.06;
        tint = 0x5c4330;
    }

    slot.baseOpacity = baseOpacity;
    const mesh = slot.mesh;
    mesh.position.set(pos.x, pos.y + 0.03, pos.z);
    mesh.rotation.set(-Math.PI * 0.5, rotY || 0, 0);
    mesh.scale.set(scaleX, scaleY, 1);

    const mat = mesh.material;
    if (mat) {
        mat.map = textures[resolvedKind] || null;
        if (mat.color && typeof mat.color.setHex === 'function') {
            mat.color.setHex(textures[resolvedKind] ? 0xffffff : tint);
        }
        mat.opacity = baseOpacity;
        mat.needsUpdate = true;
    }
    mesh.visible = true;
    return slot;
}

function updateTrackDecals(dt) {
    if (!_trackPool.initialized || !dt || dt <= 0) return;
    const slots = _trackPool.slots;
    for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        if (!slot.active) continue;
        slot.age += dt;
        if (slot.age >= slot.maxAge) {
            slot.active = false;
            slot.mesh.visible = false;
            if (slot.mesh.material) slot.mesh.material.opacity = 0;
        } else {
            const remaining = Math.max(0, 1 - (slot.age / slot.maxAge));
            if (slot.mesh.material) {
                slot.mesh.material.opacity = slot.baseOpacity * remaining;
            }
        }
    }
}

// ----------------------------------------------------------------------------
// 3. Underground Food Cellar Detection (5x Slower Raw Meat Spoilage!)
// ----------------------------------------------------------------------------

function isMasonryBlock(blockId) {
    const BLOCK = window.AE.BLOCK || {};
    return (
        blockId === BLOCK.STONE ||
        blockId === BLOCK.COBBLE ||
        blockId === BLOCK.LIMESTONE ||
        blockId === BLOCK.SLATE ||
        blockId === BLOCK.SANDSTONE ||
        blockId === BLOCK.BASALT ||
        blockId === BLOCK.STONE_BRICKS ||
        blockId === BLOCK.MOSSY_BRICKS ||
        blockId === BLOCK.LIMESTONE_BRICKS ||
        blockId === BLOCK.SLATE_BRICKS ||
        blockId === BLOCK.SANDSTONE_BRICKS ||
        blockId === BLOCK.BASALT_BRICKS ||
        blockId === BLOCK.MUDBRICKS
    );
}

function isInFoodCellar(player, world) {
    if (!player || !player.pos || !world) return false;

    const px = Math.floor(player.pos.x);
    const py = Math.floor(player.pos.y);
    const pz = Math.floor(player.pos.z);
    if (window.AE.evaluateEnclosedRoom) {
        const room = window.AE.evaluateEnclosedRoom(world, px, py, pz, 'cellar');
        if (room && room.enclosed && room.isCellar) return true;
    }

    let underground = Boolean(world.isUnderground);
    if (!underground) {
        const getLight = window.AE.getVoxelLightLevel || (typeof world.getVoxelLightLevel === 'function' ? world.getVoxelLightLevel.bind(world) : null);
        if (getLight) {
            const ll = getLight(world, px, py + 1, pz);
            if (ll && typeof ll.sky === 'number' && ll.sky <= 2) {
                underground = true;
            }
        }
    }
    if (!underground) return false;

    const getVox = window.AE.getVoxel || (typeof world.getVoxel === 'function' ? world.getVoxel.bind(world) : null);
    if (!getVox) return false;

    let masonrySides = 0;

    // Floor check within 3 blocks below player
    for (let dy = 1; dy <= 3; dy++) {
        if (isMasonryBlock(getVox(world, px, py - dy, pz))) {
            masonrySides += 1;
            break;
        }
    }

    // Four surrounding cardinal walls within 3 blocks (checked at leg & chest height)
    const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
    ];
    for (let i = 0; i < dirs.length; i++) {
        const dx = dirs[i][0];
        const dz = dirs[i][1];
        let foundWall = false;
        for (let dist = 1; dist <= 3 && !foundWall; dist++) {
            const bLow = getVox(world, px + dx * dist, py, pz + dz * dist);
            const bMid = getVox(world, px + dx * dist, py + 1, pz + dz * dist);
            if (isMasonryBlock(bLow) || isMasonryBlock(bMid)) {
                foundWall = true;
            }
        }
        if (foundWall) masonrySides += 1;
    }

    return masonrySides >= 3;
}

// ----------------------------------------------------------------------------
// 4. Architectural & Homestead Deployable Meshes + Logic
// ----------------------------------------------------------------------------

const V7_PROP_TYPES = new Set(['wall_sconce', 'weapon_rack', 'armor_stand', 'clay_crock', 'charcoal_pit', 'berry_planter', 'leather_bellows']);

function buildHomesteadMesh(type, cx, cz, height, textures) {
    if (V7_PROP_TYPES.has(type) && window.AE && typeof window.AE.buildV7PropMesh === 'function') {
        const built = window.AE.buildV7PropMesh(type, textures || {});
        if (built && built.group) {
            built.group.position.set(cx || 0, height || 0, cz || 0);
            return built;
        }
    }
    const tex = textures || {};
    const group = new THREE.Group();
    group.position.set(cx || 0, height || 0, cz || 0);
    const meta = { homesteadType: type };

    const MT = window.AE && window.AE.MT;
    const oakMat = MT ? MT.mat('wood', 0x876038, { style: 'plank' }) : new THREE.MeshLambertMaterial({ color: 0x876038 });
    const darkOakMat = MT ? MT.mat('wood', 0x573b20, { style: 'timber' }) : new THREE.MeshLambertMaterial({ color: 0x573b20 });
    const paleTimberMat = MT ? MT.mat('wood', 0xa67c4e, { style: 'plank' }) : new THREE.MeshLambertMaterial({ color: 0xa67c4e });
    const ironMat = MT ? MT.mat('metal', 0x343b45, { style: 'iron', shininess: 68 }) : new THREE.MeshLambertMaterial({ color: 0x343b45 });
    const ashlarMat = MT ? MT.mat('stone', 0x7c828a, { style: 'runestone' }) : new THREE.MeshLambertMaterial({ color: 0x7c828a });
    const mortarMat = MT ? MT.mat('stone', 0x545960, { style: 'cobble' }) : new THREE.MeshLambertMaterial({ color: 0x545960 });

    if (type === 'runeforge') {
        const basaltMat = MT ? MT.mat('stone', 0x262b33, { style: 'cobble' }) : new THREE.MeshLambertMaterial({ color: 0x262b33 });
        const runeGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
        const amberGlowMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
        const box = (w, h, d) => MT ? MT.boxGeo(w, h, d, 1.6) : new THREE.BoxGeometry(w, h, d);
        const cone = (r, h, s) => MT ? MT.coneGeo(r, h, s, 1.6) : new THREE.BoxGeometry(((r) * 1.55), h, ((r) * 1.55));
        const baseStep = new THREE.Mesh(box(1.18, 0.16, 1.18), basaltMat);
        baseStep.position.y = 0.08;
        const plinth = new THREE.Mesh(box(0.84, 0.62, 0.84), ashlarMat);
        plinth.position.y = 0.47;
        const slab = new THREE.Mesh(box(0.98, 0.12, 0.98), basaltMat);
        slab.position.y = 0.84;
        const runeBand = new THREE.Mesh(box(0.855, 0.055, 0.855), runeGlowMat);
        runeBand.position.y = 0.72;
        for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
                const post = new THREE.Mesh(box(0.14, 0.78, 0.14), basaltMat);
                post.position.set(sx * 0.44, 0.48, sz * 0.44);
                post.castShadow = true;
                post.receiveShadow = true;
                group.add(post);
            }
        }
        const cradle = new THREE.Mesh(box(0.42, 0.12, 0.34), ironMat);
        cradle.position.y = 0.96;
        const crystal = new THREE.Mesh(cone(0.11, 0.32, 5), runeGlowMat);
        crystal.position.set(0, 1.24, -0.26);
        const emberCore = new THREE.Mesh(box(0.14, 0.06, 0.14), amberGlowMat);
        emberCore.position.set(0, 1.03, 0.05);
        const rLight = new THREE.PointLight(0x38bdf8, 1.35, 8.5, 1.6);
        rLight.position.set(0, 1.32, 0);
        [baseStep, plinth, slab, cradle, crystal].forEach(m => { m.castShadow = true; m.receiveShadow = true; });
        group.add(baseStep, plinth, slab, runeBand, cradle, crystal, emberCore, rLight);
        meta.light = rLight;
        meta.crystal = crystal;
        return { group, ...meta };
    }
    if (type === 'roof_slope' && window.AE.buildSlopedRoofMesh) {
        return window.AE.buildSlopedRoofMesh(cx, cz, height, textures);
    }
    if (type === 'fence_gate' && window.AE.buildFenceGateMesh) {
        return window.AE.buildFenceGateMesh(cx, cz, height, textures);
    }
    if (type === 'camp_bed' && window.AE.buildCampBedMesh) {
        return window.AE.buildCampBedMesh(cx, cz, height, textures);
    }
    if (type === 'relic_chest' && window.AE.buildRelicChestMesh) {
        return window.AE.buildRelicChestMesh(cx, cz, height, textures);
    }
    if (type === 'wooden_door') {
        // Framed timber doorway (1.0m wide x 2.0m tall) with hinged door leaf on doorPivot
        const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.0, 0.16), darkOakMat);
        leftJamb.position.set(-0.46, 1.0, 0);
        leftJamb.castShadow = true;
        leftJamb.receiveShadow = true;

        const rightJamb = leftJamb.clone();
        rightJamb.position.x = 0.46;

        const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.14, 0.18), darkOakMat);
        lintel.position.set(0, 1.98, 0);
        lintel.castShadow = true;

        const threshold = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.06, 0.18), darkOakMat);
        threshold.position.set(0, 0.03, 0);
        threshold.receiveShadow = true;

        group.add(leftJamb, rightJamb, lintel, threshold);

        // Pivot anchored at left jamb hinge axis
        const doorPivot = new THREE.Group();
        doorPivot.name = 'door_pivot';
        doorPivot.position.set(-0.405, 0.06, 0);

        const leafPanel = new THREE.Mesh(new THREE.BoxGeometry(0.81, 1.86, 0.075), oakMat);
        leafPanel.position.set(0.405, 0.93, 0);
        leafPanel.castShadow = true;
        leafPanel.receiveShadow = true;
        doorPivot.add(leafPanel);

        // Plank seam battens & diagonal Z-brace
        const topBatten = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.13, 0.105), darkOakMat);
        topBatten.position.set(0.405, 1.54, 0);
        const lowBatten = topBatten.clone();
        lowBatten.position.y = 0.34;

        const diagBrace = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.18, 0.095), darkOakMat);
        diagBrace.position.set(0.405, 0.94, 0);
        diagBrace.rotation.z = -0.46;
        doorPivot.add(topBatten, lowBatten, diagBrace);

        // Forged iron strap hinges
        const hingeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.12), ironMat);
        hingeUpper.position.set(0.15, 1.54, 0);
        const hingeLower = hingeUpper.clone();
        hingeLower.position.y = 0.34;
        doorPivot.add(hingeUpper, hingeLower);

        // Iron latch plate & thumb-handle on both sides
        const latchPlate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.115), ironMat);
        latchPlate.position.set(0.71, 0.92, 0);
        const latchHandleF = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.05), ironMat);
        latchHandleF.position.set(0.69, 0.92, 0.075);
        const latchHandleB = latchHandleF.clone();
        latchHandleB.position.z = -0.075;
        doorPivot.add(latchPlate, latchHandleF, latchHandleB);

        group.add(doorPivot);
        meta.doorPivot = doorPivot;
        meta.isOpen = false;
        meta.targetDoorAngle = 0;

    } else if (type === 'wood_stairs') {
        // 3-step timber staircase block with treads, risers & side stringers
        const stepDepth = 1.0 / 3;
        const stepHeight = 1.0 / 3;
        for (let s = 0; s < 3; s++) {
            const h = stepHeight * (s + 1);
            const riser = new THREE.Mesh(new THREE.BoxGeometry(0.92, h, stepDepth - 0.01), darkOakMat);
            riser.position.set(0, h * 0.5, -0.5 + stepDepth * (s + 0.5));
            riser.castShadow = true;
            riser.receiveShadow = true;

            const tread = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.06, stepDepth + 0.025), paleTimberMat);
            tread.position.set(0, h - 0.02, -0.5 + stepDepth * (s + 0.5) - 0.01);
            tread.castShadow = true;
            tread.receiveShadow = true;

            group.add(riser, tread);
        }
        // Side timber stringers
        for (let sx = -1; sx <= 1; sx += 2) {
            const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 1.04), darkOakMat);
            stringer.position.set(sx * 0.48, 0.44, 0);
            stringer.rotation.x = -0.785;
            stringer.castShadow = true;
            group.add(stringer);
        }

    } else if (type === 'stone_stairs') {
        // 3-step dressed stone ashlar staircase block with overhanging nosing slabs
        const stepDepth = 1.0 / 3;
        const stepHeight = 1.0 / 3;
        for (let s = 0; s < 3; s++) {
            const h = stepHeight * (s + 1);
            const core = new THREE.Mesh(new THREE.BoxGeometry(0.96, h - 0.06, stepDepth), mortarMat);
            core.position.set(0, (h - 0.06) * 0.5, -0.5 + stepDepth * (s + 0.5));
            core.castShadow = true;
            core.receiveShadow = true;

            const slab = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.09, stepDepth + 0.02), ashlarMat);
            slab.position.set(0, h - 0.045, -0.5 + stepDepth * (s + 0.5) - 0.008);
            slab.castShadow = true;
            slab.receiveShadow = true;

            group.add(core, slab);
        }

    } else if (type === 'wood_fence') {
        // Rustic timber post & double rail fence
        for (let sx = -1; sx <= 1; sx += 2) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.12, 0.16), darkOakMat);
            post.position.set(sx * 0.42, 0.56, 0);
            post.castShadow = true;
            post.receiveShadow = true;

            const cap = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.06, 0.19), paleTimberMat);
            cap.position.set(sx * 0.42, 1.14, 0);
            group.add(post, cap);
        }
        const upperRail = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.11, 0.08), oakMat);
        upperRail.position.set(0, 0.88, 0);
        upperRail.castShadow = true;

        const lowerRail = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.11, 0.08), oakMat);
        lowerRail.position.set(0, 0.44, 0);
        lowerRail.castShadow = true;

        // Iron nails where rails meet posts
        for (let sx = -1; sx <= 1; sx += 2) {
            for (const ry of [0.88, 0.44]) {
                const nail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.11), ironMat);
                nail.position.set(sx * 0.42, ry, 0);
                group.add(nail);
            }
        }
        group.add(upperRail, lowerRail);

    } else if (type === 'glass_pane') {
        // Timber-framed translucent greenish-blue blown glass window
        const glassMat = new THREE.MeshPhongMaterial({
            color: 0x7ec4c0,
            emissive: 0x10282a,
            specular: 0xdff7f5,
            shininess: 85,
            transparent: true,
            opacity: 0.44,
            side: THREE.DoubleSide
        });

        const sill = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.10, 0.16), darkOakMat);
        sill.position.set(0, 0.05, 0);
        sill.receiveShadow = true;
        const head = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.09, 0.14), darkOakMat);
        head.position.set(0, 0.955, 0);
        const stileL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.92, 0.13), darkOakMat);
        stileL.position.set(-0.455, 0.50, 0);
        const stileR = stileL.clone();
        stileR.position.x = 0.455;

        // Interior muntin crossbars
        const muntinV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.84, 0.06), oakMat);
        muntinV.position.set(0, 0.50, 0);
        const muntinH = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.04, 0.06), oakMat);
        muntinH.position.set(0, 0.50, 0);

        const pane = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.84, 0.025), glassMat);
        pane.position.set(0, 0.50, 0);

        group.add(sill, head, stileL, stileR, muntinV, muntinH, pane);

    } else if (type === 'iron_lantern') {
        // Wrought-iron bracket with warm flickering amber lantern & PointLight(0xffb454, 1.85, 13, 1.5)
        const wallPlate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 0.05), ironMat);
        wallPlate.position.set(0, 1.18, -0.36);

        const postStand = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.38, 0.07), ironMat);
        postStand.position.set(0, 0.69, -0.34);
        postStand.castShadow = true;

        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.42), ironMat);
        arm.position.set(0, 1.36, -0.15);
        arm.castShadow = true;

        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.04), ironMat);
        brace.position.set(0, 1.22, -0.22);
        brace.rotation.x = 0.72;

        const chain = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.03), ironMat);
        chain.position.set(0, 1.26, 0.02);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(((0.18) * 1.55), 0.14, ((0.18) * 1.55)), ironMat);
        cap.rotation.y = Math.PI * 0.25;
        cap.position.set(0, 1.15, 0.02);

        const base = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.22), ironMat);
        base.position.set(0, 0.80, 0.02);

        const amberMat = new THREE.MeshBasicMaterial({ color: 0xffc466 });
        const glowCore = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.16), amberMat);
        glowCore.position.set(0, 0.96, 0.02);

        group.add(wallPlate, postStand, arm, brace, chain, cap, base, glowCore);

        for (let sx = -1; sx <= 1; sx += 2) {
            for (let sz = -1; sz <= 1; sz += 2) {
                const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.29, 0.024), ironMat);
                mullion.position.set(sx * 0.095, 0.96, 0.02 + sz * 0.095);
                group.add(mullion);
            }
        }

        const light = new THREE.PointLight(0xffb454, 1.10, 9.5, 1.8);
        light.position.set(0, 0.96, 0.02);
        group.add(light);

        meta.light = light;
        meta.baseIntensity = 1.85;
        meta.glowMesh = glowCore;
        meta.flickerPhase = ((cx || 0) * 1.7 + (cz || 0) * 2.3) % (Math.PI * 2);

    } else if (type === 'storage_chest') {
        // Iron-banded oak storage chest with hinged lidPivot
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.42, 0.54), oakMat);
        body.position.set(0, 0.21, 0);
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);

        // Lower & upper horizontal iron trim bands on body
        const bandBot = new THREE.Mesh(new THREE.BoxGeometry(0.91, 0.06, 0.57), ironMat);
        bandBot.position.set(0, 0.05, 0);
        const bandMid = new THREE.Mesh(new THREE.BoxGeometry(0.91, 0.05, 0.57), ironMat);
        bandMid.position.set(0, 0.39, 0);
        group.add(bandBot, bandMid);

        // Vertical corner iron brackets
        for (let sx = -1; sx <= 1; sx += 2) {
            for (let sz = -1; sz <= 1; sz += 2) {
                const corner = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.43, 0.07), ironMat);
                corner.position.set(sx * 0.425, 0.215, sz * 0.255);
                group.add(corner);
            }
        }

        // Front lockplate
        const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.04), ironMat);
        lockPlate.position.set(0, 0.34, 0.28);
        group.add(lockPlate);

        // Hinged lid pivot at rear top edge
        const lidPivot = new THREE.Group();
        lidPivot.name = 'lid_pivot';
        lidPivot.position.set(0, 0.42, -0.27);

        const lidMain = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.14, 0.56), darkOakMat);
        lidMain.position.set(0, 0.07, 0.27);
        lidMain.castShadow = true;

        const lidCrown = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.07, 0.40), oakMat);
        lidCrown.position.set(0, 0.16, 0.27);
        lidCrown.castShadow = true;

        // Twin iron lid straps & front clasp
        for (let sx = -1; sx <= 1; sx += 2) {
            const strap = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.58), ironMat);
            strap.position.set(sx * 0.28, 0.10, 0.27);
            lidPivot.add(strap);
        }
        const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.05), ironMat);
        clasp.position.set(0, 0.01, 0.56);

        lidPivot.add(lidMain, lidCrown, clasp);
        group.add(lidPivot);

        meta.lidPivot = lidPivot;
        meta.isOpen = false;

    } else if (type === 'timber_raft') {
        // Lashed 2.2m x 1.6m log raft with central mast & cloth sail for ocean sailing
        const ropeMat = new THREE.MeshLambertMaterial({ color: 0xb89c6c });
        const sailMat = new THREE.MeshLambertMaterial({
            color: 0xe8dfd0,
            side: THREE.DoubleSide
        });

        const logCount = 7;
        const raftLength = 2.2;
        const raftWidth = 1.6;
        const spacing = raftWidth / logCount;

        for (let i = 0; i < logCount; i++) {
            const lx = -raftWidth * 0.5 + spacing * (i + 0.5);
            const logMesh = new THREE.Mesh(
                new THREE.BoxGeometry((Math.max(0.11, 0.115) * 1.72), raftLength, (Math.max(0.11, 0.115) * 1.72)),
                i % 2 === 0 ? oakMat : darkOakMat
            );
            logMesh.rotation.x = Math.PI * 0.5;
            logMesh.position.set(lx, 0.11, 0);
            logMesh.castShadow = true;
            logMesh.receiveShadow = true;
            group.add(logMesh);
        }

        // Fore & aft transverse crossbeams with hemp lashings
        for (const bz of [-0.74, 0.74]) {
            const beam = new THREE.Mesh(new THREE.BoxGeometry(raftWidth + 0.04, 0.10, 0.14), darkOakMat);
            beam.position.set(0, 0.24, bz);
            beam.castShadow = true;
            group.add(beam);

            for (const rx of [-0.66, 0, 0.66]) {
                const lashing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.18), ropeMat);
                lashing.position.set(rx, 0.21, bz);
                group.add(lashing);
            }
        }

        // Mast step block, tall timber mast, yardarm & billowing cloth sail
        const mastGroup = new THREE.Group();
        const mastBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.34), darkOakMat);
        mastBase.position.set(0, 0.27, -0.10);

        const mast = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.055, 0.075) * 1.72), 2.35, (Math.max(0.055, 0.075) * 1.72)), paleTimberMat);
        mast.position.set(0, 1.42, -0.10);
        mast.castShadow = true;

        const yardarm = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.035, 0.035) * 1.72), 1.56, (Math.max(0.035, 0.035) * 1.72)), paleTimberMat);
        yardarm.rotation.z = Math.PI * 0.5;
        yardarm.position.set(0, 2.28, -0.02);

        const boom = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.032, 0.032) * 1.72), 1.48, (Math.max(0.032, 0.032) * 1.72)), paleTimberMat);
        boom.rotation.z = Math.PI * 0.5;
        boom.position.set(0, 0.92, 0.04);

        const sailMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 1.32, 4, 4), sailMat);
        sailMesh.position.set(0, 1.60, 0.06);
        sailMesh.castShadow = true;

        // Stern steering oar
        const oarShaft = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.026, 0.03) * 1.72), 1.35, (Math.max(0.026, 0.03) * 1.72)), paleTimberMat);
        oarShaft.position.set(0.32, 0.36, 1.02);
        oarShaft.rotation.x = 0.68;

        mastGroup.add(mastBase, mast, yardarm, boom, sailMesh, oarShaft);
        group.add(mastGroup);

        meta.mastGroup = mastGroup;
        meta.sailMesh = sailMesh;
        meta.isVehicle = true;
        meta.dimensions = { length: raftLength, width: raftWidth };

    } else if (type === 'crop_plot') {
        // Raised tilled soil mound with 3 growth stage meshes (stages: [s0, s1, s2])
        const soilMat = new THREE.MeshLambertMaterial({ color: 0x453222, map: tex.terrain || null });
        const sproutMat = new THREE.MeshLambertMaterial({ color: 0x6ea84f });
        const stalkMat = new THREE.MeshLambertMaterial({ color: 0x558c3e });
        const wheatGoldMat = new THREE.MeshLambertMaterial({ color: 0xd9b24c });
        const yarrowBloomMat = new THREE.MeshLambertMaterial({ color: 0xf4ecd8 });

        // Timber frame & furrowed tilled soil mound
        const borderN = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.16, 0.08), darkOakMat);
        borderN.position.set(0, 0.08, -0.45);
        const borderS = borderN.clone();
        borderS.position.z = 0.45;
        const borderW = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.84), darkOakMat);
        borderW.position.set(-0.45, 0.08, 0);
        const borderE = borderW.clone();
        borderE.position.x = 0.45;

        const soilBed = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.86), soilMat);
        soilBed.position.set(0, 0.08, 0);
        soilBed.receiveShadow = true;

        group.add(borderN, borderS, borderW, borderE, soilBed);

        for (let r = -1; r <= 1; r++) {
            const furrow = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.06, 0.18), soilMat);
            furrow.position.set(0, 0.16, r * 0.26);
            furrow.receiveShadow = true;
            group.add(furrow);
        }

        // Stage 0: Tender green seedlings
        const s0 = new THREE.Group();
        s0.name = 'crop_stage_0';
        for (let r = -1; r <= 1; r++) {
            for (let c = -1; c <= 1; c++) {
                const shoot = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.14, 0.045), sproutMat);
                shoot.position.set(c * 0.24, 0.24, r * 0.26);
                shoot.rotation.y = (r + c) * 0.4;
                s0.add(shoot);
            }
        }
        s0.visible = true;

        // Stage 1: Mid-growth leafy wheat & yarrow stems
        const s1 = new THREE.Group();
        s1.name = 'crop_stage_1';
        for (let r = -1; r <= 1; r++) {
            for (let c = -1; c <= 1; c++) {
                const stem = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.42, 0.055), stalkMat);
                stem.position.set(c * 0.24, 0.37, r * 0.26);
                stem.rotation.z = ((r + c) % 2 === 0 ? 0.08 : -0.08);
                stem.castShadow = true;
                s1.add(stem);
            }
        }
        s1.visible = false;

        // Stage 2: Mature golden wheat ears & yarrow flower umbels ready for harvest
        const s2 = new THREE.Group();
        s2.name = 'crop_stage_2';
        for (let r = -1; r <= 1; r++) {
            for (let c = -1; c <= 1; c++) {
                const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.66, 0.05), stalkMat);
                stalk.position.set(c * 0.24, 0.48, r * 0.26);
                stalk.castShadow = true;

                const isYarrow = ((r + c) & 1) === 1;
                const head = new THREE.Mesh(
                    isYarrow ? new THREE.BoxGeometry((Math.max(0.09, 0.05) * 1.72), 0.08, (Math.max(0.09, 0.05) * 1.72)) : new THREE.BoxGeometry(0.085, 0.24, 0.085),
                    isYarrow ? yarrowBloomMat : wheatGoldMat
                );
                head.position.set(c * 0.24, isYarrow ? 0.82 : 0.78, r * 0.26);
                if (!isYarrow) head.rotation.z = 0.14;
                head.castShadow = true;

                s2.add(stalk, head);
            }
        }
        s2.visible = false;

        group.add(s0, s1, s2);
        meta.stages = [s0, s1, s2];
        meta.stage = 0;
        meta.growthTimer = 0;
        meta.growthDuration = CROP_GROWTH_SECONDS;
        meta.readyToHarvest = false;
    }

    return { group, ...meta };
}

function toggleDoorStructure(structObj, soundEngine) {
    if (!structObj) return false;
    structObj.isOpen = !structObj.isOpen;
    structObj.targetDoorAngle = structObj.isOpen ? Math.PI * 0.5 : 0;

    if (structObj.doorPivot && structObj.doorPivot.rotation) {
        const cur = structObj.doorPivot.rotation.y || 0;
        const diff = structObj.targetDoorAngle - cur;
        // Immediate tactile nudge; updateHomesteadSystems completes the smooth swing
        structObj.doorPivot.rotation.y = cur + diff * 0.25;
    }

    if (soundEngine && typeof soundEngine.playDoorToggle === 'function') {
        soundEngine.playDoorToggle(structObj.isOpen);
    }
    return structObj.isOpen;
}

function isNearWaterSource(world, wx, wy, wz) {
    const BLOCK = window.AE.BLOCK || {};
    const getVox = window.AE.getVoxel || (world && typeof world.getVoxel === 'function' ? world.getVoxel.bind(world) : null);
    if (getVox && BLOCK.WATER !== undefined && (world.chunks || typeof world.getVoxel === 'function')) {
        const ix = Math.floor(wx);
        const iy = Math.floor(wy);
        const iz = Math.floor(wz);
        for (let dx = -3; dx <= 3; dx++) {
            for (let dz = -3; dz <= 3; dz++) {
                for (let dy = -2; dy <= 1; dy++) {
                    if (getVox(world, ix + dx, iy + dy, iz + dz) === BLOCK.WATER) {
                        return true;
                    }
                }
            }
        }
    }
    if (world && world.tiles && typeof world.tiles.get === 'function') {
        const ix = Math.floor(wx);
        const iz = Math.floor(wz);
        for (let dx = -3; dx <= 3; dx += 2) {
            for (let dz = -3; dz <= 3; dz += 2) {
                const tile = world.tiles.get(`${ix + dx},${iz + dz}`);
                if (tile && tile.biome && tile.biome.liquid) return true;
            }
        }
    }
    return false;
}

function ensureCampfireRoastVisual(campfireStruct) {
    if (campfireStruct.roastMesh) return campfireStruct.roastMesh;
    const roastGroup = new THREE.Group();
    roastGroup.name = 'campfire_roast_indicator';

    const twigMat = new THREE.MeshLambertMaterial({ color: 0x5c3e24 });
    const meatMat = new THREE.MeshLambertMaterial({ color: 0x9c2d28 });

    const stickL = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.02, 0.025) * 1.72), 0.62, (Math.max(0.02, 0.025) * 1.72)), twigMat);
    stickL.position.set(-0.36, 0.30, 0);
    const stickR = stickL.clone();
    stickR.position.x = 0.36;

    const spit = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.016, 0.016) * 1.72), 0.84, (Math.max(0.016, 0.016) * 1.72)), twigMat);
    spit.rotation.z = Math.PI * 0.5;
    spit.position.set(0, 0.52, 0);

    const meatSlab = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.16), meatMat);
    meatSlab.position.set(0, 0.52, 0);
    meatSlab.castShadow = true;

    roastGroup.add(stickL, stickR, spit, meatSlab);
    roastGroup.visible = false;

    campfireStruct.roastMesh = roastGroup;
    campfireStruct.roastMeatMesh = meatSlab;
    if (campfireStruct.mesh && typeof campfireStruct.mesh.add === 'function') {
        campfireStruct.mesh.add(roastGroup);
    }
    return roastGroup;
}

function updateHomesteadSystems(dt, world, player) {
    if (!world || !Array.isArray(world.structures) || !dt || dt <= 0) return;

    const nowSec = (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()) * 0.001;

    for (let i = 0; i < world.structures.length; i++) {
        const s = world.structures[i];
        if (!s) continue;

        if (s.type === 'crop_plot') {
            if (typeof s.growthTimer !== 'number') s.growthTimer = 0;
            if (typeof s.stage !== 'number') s.stage = 0;

            if (s.stage < 2) {
                const px = s.pos ? s.pos.x : (s.wx || 0);
                const py = s.pos ? s.pos.y : (s.wy || 0);
                const pz = s.pos ? s.pos.z : (s.wz || 0);
                const waterMult = isNearWaterSource(world, px, py, pz) ? 1.85 : 1.0;
                const duration = s.growthDuration || CROP_GROWTH_SECONDS;

                s.growthTimer = Math.min(duration, s.growthTimer + dt * waterMult);
                const nextStage = s.growthTimer >= duration ? 2 : (s.growthTimer >= duration * 0.5 ? 1 : 0);

                if (nextStage !== s.stage) {
                    s.stage = nextStage;
                }
                s.readyToHarvest = s.stage >= 2;
            }

            if (Array.isArray(s.stages)) {
                for (let k = 0; k < s.stages.length; k++) {
                    if (s.stages[k]) {
                        s.stages[k].visible = (k === s.stage);
                    }
                }
                if (s.stage === 2 && s.stages[2] && s.stages[2].rotation) {
                    s.stages[2].rotation.z = Math.sin(nowSec * 2.1 + i) * 0.045;
                }
            }

        } else if (s.type === 'iron_lantern') {
            const lit = (s.fuel === undefined ? 1 : s.fuel) > 0;
            const base = s.baseIntensity || 1.85;
            const phase = typeof s.flickerPhase === 'number' ? s.flickerPhase : (i * 1.37);
            const flicker = Math.sin(nowSec * 9.5 + phase) * 0.16 + Math.sin(nowSec * 22.3 + phase * 1.9) * 0.07;
            if (s.light) {
                s.light.intensity = lit ? Math.max(0.4, base + flicker) : 0;
            }
            if (s.glowMesh) {
                s.glowMesh.visible = lit;
                if (lit && s.glowMesh.scale) {
                    const pulse = 1.0 + flicker * 0.12;
                    s.glowMesh.scale.set(pulse, pulse, pulse);
                }
            }

        } else if (s.type === 'wooden_door' || s.type === 'fence_gate') {
            if (s.doorPivot && s.doorPivot.rotation && typeof s.targetDoorAngle === 'number') {
                const cur = s.doorPivot.rotation.y || 0;
                const diff = s.targetDoorAngle - cur;
                if (Math.abs(diff) > 0.002) {
                    s.doorPivot.rotation.y = cur + diff * Math.min(1, dt * 9.0);
                } else {
                    s.doorPivot.rotation.y = s.targetDoorAngle;
                }
            }

        } else if (s.type === 'storage_chest') {
            if (s.lidPivot && s.lidPivot.rotation) {
                const target = s.isOpen ? -Math.PI * 0.42 : 0;
                const cur = s.lidPivot.rotation.x || 0;
                const diff = target - cur;
                if (Math.abs(diff) > 0.002) {
                    s.lidPivot.rotation.x = cur + diff * Math.min(1, dt * 8.5);
                } else {
                    s.lidPivot.rotation.x = target;
                }
            }

        } else if (s.type === 'campfire') {
            const roast = s.roasting;
            if (roast && (roast.active !== false)) {
                const vis = ensureCampfireRoastVisual(s);
                vis.visible = true;

                const dur = roast.duration || 12.0;
                if (typeof roast.elapsed !== 'number') roast.elapsed = 0;
                roast.elapsed = Math.min(dur, roast.elapsed + dt);
                roast.progress = Math.min(1, roast.elapsed / dur);

                if (s.roastMeatMesh) {
                    s.roastMeatMesh.rotation.x = nowSec * 1.8;
                    const mat = s.roastMeatMesh.material;
                    if (mat && mat.color && typeof mat.color.setRGB === 'function') {
                        // Seamlessly sear from raw crimson (#9c2d28) to roasted golden-brown (#783f18)
                        const p = roast.progress;
                        const r = (0x9c + (0x78 - 0x9c) * p) / 255;
                        const g = (0x2d + (0x3f - 0x2d) * p) / 255;
                        const b = (0x28 + (0x18 - 0x28) * p) / 255;
                        mat.color.setRGB(r, g, b);
                    }
                }
                if (roast.progress >= 1) {
                    roast.done = true;
                }
            } else if (s.roastMesh) {
                s.roastMesh.visible = false;
            }
        }
    }
}

function checkIndoorShelter(world, player) {
    if (!world || !player || !player.pos) return false;
    const getVox = window.AE.getVoxel;
    const isSolid = window.AE.isSolidBlock;
    if (!getVox || !isSolid) return false;
    const px = Math.floor(player.pos.x);
    const py = Math.floor(player.pos.y);
    const pz = Math.floor(player.pos.z);

    // 1. Check overhead roof/ceiling within 4 blocks (either solid voxel ceiling OR placed roof_slope structure!)
    let hasRoof = false;
    for (let dy = 2; dy <= 5; dy++) {
        if (isSolid(getVox(world, px, py + dy, pz))) { hasRoof = true; break; }
    }
    if (!hasRoof && world.structures) {
        hasRoof = world.structures.some(s =>
            s.type === 'roof_slope' &&
            Math.hypot(s.pos.x - player.pos.x, s.pos.z - player.pos.z) < 2.2 &&
            s.height >= py + 1 && s.height <= py + 5
        );
    }
    if (!hasRoof) return false;

    // 2. Check enclosure: at least 2 cardinal directions have a solid wall or door/window within 4 blocks
    const dirs = [[1,0], [-1,0], [0,1], [0,-1]];
    let walls = 0;
    for (let d = 0; d < 4; d++) {
        const dx = dirs[d][0], dz = dirs[d][1];
        for (let step = 1; step <= 4; step++) {
            const tx = px + dx * step, tz = pz + dz * step;
            if (isSolid(getVox(world, tx, py + 1, tz)) ||
                (world.structureMap && world.structureMap.has(`${tx},${tz}`))) {
                walls++;
                break;
            }
        }
    }
    return walls >= 2;
}

    Object.assign(window.AE, {
        checkIndoorShelter,
        getBlockHardness,
        hitBlockProgressive,
        clearCrackOverlay,
        spawnTrackDecal,
        updateTrackDecals,
        isInFoodCellar,
        buildHomesteadMesh,
        toggleDoorStructure,
        updateHomesteadSystems
    });
})();
