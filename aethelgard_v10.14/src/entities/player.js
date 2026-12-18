// Module: src/entities/player.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v2.0 — Survivor Avatar, True 3D AABB Voxel Collision, Autonomous
// Dig/Pillar/Bridge Cave-Escape Pathfinding & Hardcore Survival Physiology
// ============================================================================

const { soundEngine } = window.AE;
const { getVoxel, isSolidBlock, isLiquidBlock, BLOCK_DEFS } = window.AE;

const _moveVec = new THREE.Vector3();
const _camFwd  = new THREE.Vector3();
const _camRgt  = new THREE.Vector3();
const _toTgt   = new THREE.Vector3();
const _breath  = new THREE.Vector3();

const PLAYER_RADIUS = 0.28;

const PLAYER_MASKS = [
    { id: 'none',          name: 'Uncovered',      desc: 'Bare weathered face under the Pathfinder cowl.',         accent: '#d8b490' },
    { id: 'iron_visor',    name: 'Iron Visor',     desc: 'Forged dark-iron half-mask with bronze cheek rivets.',   accent: '#7c8a99' },
    { id: 'wolf_mask',     name: 'Carved Wolf',    desc: 'Pale Nordic bone-wood wolf mask with crimson markings.', accent: '#d9d2c5' },
    { id: 'cowl_wrap',     name: 'Shadow Wrap',    desc: 'Deep pine-charcoal woven cloth wrap across the nose.',   accent: '#2d5e54' },
    { id: 'sentinel_mask', name: 'Gilded Sentinel',desc: 'Ancient bronze ruin faceplate with amber eye slits.',    accent: '#d19c45' }
];

function applyPlayerMask(player, maskId) {
    const valid = PLAYER_MASKS.some(m => m.id === maskId) ? maskId : 'none';
    player.selectedMask = valid;
    if (player.limbs && player.limbs.maskMeshes) {
        for (const [k, mesh] of Object.entries(player.limbs.maskMeshes)) {
            if (mesh) mesh.visible = (k === valid);
        }
    }
    return valid;
}

function createPlayerState(spawnPos) {
    return {
        alive: true,
        pos: spawnPos.clone(),
        startPos: spawnPos.clone(),
        targetPos: null,
        path: [],
        facing: 0,
        walkPhase: 0,
        stepAccum: 0,
        velY: 0,
        isGrounded: true,
        coyoteTimer: 0,
        jumpBuffer: 0,
        fallStartY: spawnPos.y,
        swingTimer: 0,
        isSprinting: false,
        isCrouching: false,
        isSwimming: false,
        swimPhase: 0,
        swimRippleAccum: 0,
        swimTilt: 0,
        dodgeTimer: 0,
        dodgeCooldown: 0,
        dodgeDir: new THREE.Vector3(),
        bowCharging: false,
        bowCharge: 0,
        crossbowCooldown: 0,
        postDodgeBoostTimer: 0,
        trackerTimer: 0,
        waterskinCharges: 3,
        hp: 100,
        maxHp: 100,
        baseMaxHp: 100,
        stamina: 100,
        maxStamina: 100,
        oxygen: 100,
        maxOxygen: 100,
        headUnderwater: false,
        bubbleTimer: 0,
        drownToastTimer: 0,
        isBlocking: false,
        blockAge: 0,
        parryCooldown: 0,
        selectedMask: 'none',
        equippedHelmet: null,
        equippedChest: null,
        equippedBoots: null,
        equippedCloak: null,
        profStats: window.AE.createProfStats ? window.AE.createProfStats() : {},
        professions: window.AE.createProfessionState ? window.AE.createProfessionState() : { unlocked: [], slots: { combat: [null, null], support: [null, null], auxiliary: [null] }, fused: [] },
        sickness: 0,
        fracture: 0,
        infection: 0,
        buffs: { vigor: 0, calm: 0 },
        fishing: null,
        hunger: 88,
        thirst: 92,
        bodyTemp: 37.0,
        wetness: 0,
        bleeding: 0,
        spoilTimer: 0,
        fatigue: 0,
        clothingCondition: 1.0,
        distanceTraveled: 0,
        actionCooldown: 0,
        autoClimbTimer: 0,
        stallTimer: 0,
        selectedSlot: 0,
        offhand: null,
        inventory: [
            { id: 'stick', count: 3 },
            { id: 'flint', count: 2 },
            { id: 'fiber', count: 2 },
            { id: 'berries', count: 3 }
        ],
        mesh: null,
        limbs: {},
        fpRig: null,
        fpLimbs: {},
        torchLight: null
    };
}

function buildPlayerMeshes(player, engine) {
    const group = new THREE.Group();
    const tex = engine.textures;

    // ========================================================================
    // AETHELGARD PATHFINDER / NORTHERN WARDEN (v2 — AAA Stylized Pass)
    // Heroic V-taper silhouette, athletic stance, sculpted 3-tier draped hood
    // with full cowl fur trim & curved ranger plume, expressive face, clean
    // stitched leather jerkin, crimson focal scarf, arm-parented metallic
    // pauldron, non-clipping hip/back gear, and clean cloaked silhouette.
    // ========================================================================
    const MT = window.AE && window.AE.MT;
    const coatMat      = MT ? MT.mat('fabric', 0x2d5e54, { style: 'wool' }) : new THREE.MeshLambertMaterial({ color: 0x2d5e54 });
    const coatDarkMat  = MT ? MT.mat('fabric', 0x1e423b, { style: 'wool' }) : new THREE.MeshLambertMaterial({ color: 0x1e423b });
    const linenMat     = MT ? MT.mat('fabric', 0x9c907b, { style: 'linen' }) : new THREE.MeshLambertMaterial({ color: 0x9c907b });
    const scarfMat     = MT ? MT.mat('fabric', 0x9c2f27, { style: 'wool' }) : new THREE.MeshLambertMaterial({ color: 0x9c2f27 });
    const scarfTrimMat = MT ? MT.mat('fabric', 0xd19c3e, { style: 'wool' }) : new THREE.MeshLambertMaterial({ color: 0xd19c3e });
    const leatherMat   = MT ? MT.mat('hide', 0x6b3e22, { style: 'leather' }) : new THREE.MeshLambertMaterial({ color: 0x6b3e22 });
    const leatherDkMat = MT ? MT.mat('hide', 0x3d2314, { style: 'dark_leather' }) : new THREE.MeshLambertMaterial({ color: 0x3d2314 });
    const trouserMat   = MT ? MT.mat('fabric', 0x2f363d, { style: 'wool' }) : new THREE.MeshLambertMaterial({ color: 0x2f363d });
    const bootMat      = MT ? MT.mat('hide', 0x2b1d15, { style: 'dark_leather' }) : new THREE.MeshLambertMaterial({ color: 0x2b1d15 });
    const soleMat      = MT ? MT.mat('hide', 0x171310, { style: 'dark_leather' }) : new THREE.MeshLambertMaterial({ color: 0x171310 });
    const furCowlMat   = MT ? MT.mat('fur', 0xa89b8a, { style: 'shaggy' }) : new THREE.MeshLambertMaterial({ color: 0xa89b8a });
    const bootFurMat   = MT ? MT.mat('fur', 0x6e645a, { style: 'shaggy' }) : new THREE.MeshLambertMaterial({ color: 0x6e645a });
    const furDarkMat   = MT ? MT.mat('fur', 0x524940, { style: 'shaggy' }) : new THREE.MeshLambertMaterial({ color: 0x524940 });
    const ironPlateMat = MT ? MT.mat('metal', 0x606c78, { style: 'iron', shininess: 62 }) : new THREE.MeshPhongMaterial({ color: 0x606c78, shininess: 55 });
    const steelMat     = MT ? MT.mat('metal', 0xb2bfd0, { style: 'steel', shininess: 92 }) : new THREE.MeshPhongMaterial({ color: 0xb2bfd0, shininess: 85 });
    const bronzeMat    = MT ? MT.mat('metal', 0xd19c45, { style: 'brass', shininess: 78 }) : new THREE.MeshPhongMaterial({ color: 0xd19c45, shininess: 70 });
    const skinMat      = new THREE.MeshLambertMaterial({ color: 0xe0b28e });
    const skinShadeMat = new THREE.MeshLambertMaterial({ color: 0xc6916d });
    const cheekMat     = new THREE.MeshLambertMaterial({ color: 0xd69b78 });
    const mouthMat     = new THREE.MeshLambertMaterial({ color: 0x99654e });
    const hairMat      = new THREE.MeshLambertMaterial({ color: 0x422918 });
    const eyeDarkMat   = new THREE.MeshLambertMaterial({ color: 0x1b1614 });
    const eyeIrisMat   = new THREE.MeshLambertMaterial({ color: 0xd1902e });
    const eyeGlintMat  = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const vialMat      = new THREE.MeshPhongMaterial({ color: 0x1f8564, specular: 0x7be0be, shininess: 65, emissive: 0x0a3828, emissiveIntensity: 0.14 });
    const ropeMat      = MT ? MT.mat('fabric', 0xb59b6e, { style: 'straw' }) : new THREE.MeshLambertMaterial({ color: 0xb59b6e });
    const quillMat     = new THREE.MeshLambertMaterial({ color: 0x2b221c });
    const featherMat   = new THREE.MeshLambertMaterial({ color: 0xc93f2a });
    const featherTipMat= new THREE.MeshLambertMaterial({ color: 0xf2c455 });

    const addPart = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z);
        if (rx || ry || rz) m.rotation.set(rx, ry, rz);
        m.castShadow = cast;
        m.receiveShadow = true;
        parent.add(m);
        return m;
    };

    // --- 1. ARTICULATED LEGS & LACED RANGER BOOTS (Hip Pivot at y = 0.56, subtle athletic stance) ---
    const makeLeg = (xOff, isLeft) => {
        const pivot = new THREE.Group();
        pivot.position.set(xOff, 0.56, 0);
        pivot.rotation.y = isLeft ? 0.065 : -0.065;
        // Tapered trouser thigh
        addPart(pivot, new THREE.BoxGeometry(0.155, 0.25, 0.165), trouserMat, 0, -0.125, 0);
        // Boiled leather knee guard + bronze rivet
        addPart(pivot, new THREE.BoxGeometry(0.166, 0.095, 0.052), leatherMat, 0, -0.23, 0.068, 0.08, 0, 0);
        addPart(pivot, new THREE.BoxGeometry(0.026, 0.026, 0.018), bronzeMat, 0, -0.23, 0.096, 0, 0, 0, false);
        // Muted taupe fur-lined boot cuff (no distracting bright band)
        addPart(pivot, new THREE.BoxGeometry(0.174, 0.055, 0.180), bootFurMat, 0, -0.292, 0.005);
        // Boot shin shaft
        addPart(pivot, new THREE.BoxGeometry(0.160, 0.19, 0.170), bootMat, 0, -0.405, 0.005);
        // Ankle cinch strap + buckle
        addPart(pivot, new THREE.BoxGeometry(0.170, 0.034, 0.180), leatherDkMat, 0, -0.46, 0.008);
        addPart(pivot, new THREE.BoxGeometry(0.024, 0.030, 0.034), bronzeMat, isLeft ? 0.085 : -0.085, -0.46, 0.02, 0, 0, 0, false);
        // Sculpted foot & reinforced toe cap + grounded sole (bottom cleanly at y = -0.56 -> world y = 0.00)
        addPart(pivot, new THREE.BoxGeometry(0.166, 0.075, 0.235), bootMat, 0, -0.502, 0.035);
        addPart(pivot, new THREE.BoxGeometry(0.154, 0.058, 0.082), leatherDkMat, 0, -0.508, 0.135);
        addPart(pivot, new THREE.BoxGeometry(0.174, 0.032, 0.264), soleMat, 0, -0.544, 0.042);
        return pivot;
    };
    const legL = makeLeg(0.112, true);
    const legR = makeLeg(-0.112, false);

    // --- 2. HEROIC V-TAPER TORSO, CLEAN STITCHED JERKIN, FLARED COAT-TAILS & BELT GEAR ---
    const torsoGroup = new THREE.Group();
    // Tapered waist (0.33 wide) flaring up to athletic chest/shoulders (0.45 wide)
    addPart(torsoGroup, new THREE.BoxGeometry(0.33, 0.18, 0.215), coatMat, 0, 0.65, 0);
    addPart(torsoGroup, new THREE.BoxGeometry(0.45, 0.33, 0.255), coatMat, 0, 0.885, 0);

    // Flared split ranger coat-tails (wide hip clearance so knees never clip during walks!)
    addPart(torsoGroup, new THREE.BoxGeometry(0.15, 0.22, 0.048), coatMat,  0.115, 0.49, 0.118, -0.20,  0.08, -0.08);
    addPart(torsoGroup, new THREE.BoxGeometry(0.15, 0.22, 0.048), coatMat, -0.115, 0.49, 0.118, -0.20, -0.08,  0.08);
    addPart(torsoGroup, new THREE.BoxGeometry(0.154, 0.024, 0.052), scarfTrimMat,  0.122, 0.39, 0.140, -0.20,  0.08, -0.08, false);
    addPart(torsoGroup, new THREE.BoxGeometry(0.154, 0.024, 0.052), scarfTrimMat, -0.122, 0.39, 0.140, -0.20, -0.08,  0.08, false);
    addPart(torsoGroup, new THREE.BoxGeometry(0.38, 0.26, 0.052), coatDarkMat, 0, 0.47, -0.122, 0.20, 0, 0);
    addPart(torsoGroup, new THREE.BoxGeometry(0.386, 0.026, 0.056), scarfTrimMat, 0, 0.35, -0.148, 0.20, 0, 0, false);

    // Clean 2-Panel Stitched Leather Ranger Jerkin (de-cluttered focal hierarchy!)
    addPart(torsoGroup, new THREE.BoxGeometry(0.185, 0.30, 0.272), leatherMat,  0.102, 0.84, 0.004);
    addPart(torsoGroup, new THREE.BoxGeometry(0.185, 0.30, 0.272), leatherMat, -0.102, 0.84, 0.004);
    // Crisp dark vertical seam + 2 clean bronze chest toggles
    addPart(torsoGroup, new THREE.BoxGeometry(0.028, 0.30, 0.024), leatherDkMat, 0, 0.84, 0.136, 0, 0, 0, false);
    addPart(torsoGroup, new THREE.BoxGeometry(0.085, 0.024, 0.022), bronzeMat, 0, 0.90, 0.146, 0, 0, 0, false);
    addPart(torsoGroup, new THREE.BoxGeometry(0.085, 0.024, 0.022), bronzeMat, 0, 0.78, 0.146, 0, 0, 0, false);

    // Clean Diagonal Leather Baldric Strap + Forged Collarbone Clasp (hidden cleanly when wearing chest armor)
    const baldricGroup = new THREE.Group();
    addPart(baldricGroup, new THREE.BoxGeometry(0.068, 0.47, 0.028), leatherDkMat, 0.0, 0.835, 0.148, 0, 0, -0.60);
    addPart(baldricGroup, new THREE.BoxGeometry(0.054, 0.058, 0.034), bronzeMat, 0.095, 0.945, 0.156, 0, 0, -0.60, false);
    torsoGroup.add(baldricGroup);

    // v7.0 / v10.0 Equippable Visual 3D Chest Armor Overlays (Distinct Silhouettes per Tier)
    const armorMeshes = {};
    const makeArmorOverlay = (plateCol, trimCol, shininess, tierKey) => {
        const g = new THREE.Group();
        const pMat = new THREE.MeshPhongMaterial({ color: plateCol, specular: 0xcbd5e1, shininess });
        const tMat = new THREE.MeshPhongMaterial({ color: trimCol, specular: 0xf7da94, shininess: 65 });
        // Sculpted breastplate + backplate + layered waist fauld + sternum trim
        addPart(g, new THREE.BoxGeometry(0.42, 0.31, 0.295), pMat, 0, 0.845, 0.004);
        addPart(g, new THREE.BoxGeometry(0.36, 0.08, 0.305), tMat, 0, 0.975, 0.005, 0, 0, 0, false);
        addPart(g, new THREE.BoxGeometry(0.38, 0.05, 0.302), tMat, 0, 0.70, 0.005, 0, 0, 0, false);
        addPart(g, new THREE.BoxGeometry(0.30, 0.12, 0.045), pMat, 0, 0.56, 0.145, -0.14, 0, 0, false);
        addPart(g, new THREE.BoxGeometry(0.042, 0.24, 0.028), tMat, 0, 0.845, 0.158, 0, 0, 0, false);
        if (tierKey === 'bronze' || tierKey === 'obsidian' || tierKey === 'iron' || tierKey === 'steel') {
            for (const sx of [-1, 1]) {
                addPart(g, new THREE.BoxGeometry(0.155, 0.10, 0.27), pMat, sx * 0.275, 1.02, 0.0, 0, 0, -sx * 0.24);
                addPart(g, new THREE.BoxGeometry(0.165, 0.032, 0.28), tMat, sx * 0.285, 0.985, 0.0, 0, 0, -sx * 0.24, false);
                if (tierKey === 'obsidian') {
                    addPart(g, new THREE.BoxGeometry(((0.032) * 1.55), 0.14, ((0.032) * 1.55)), tMat, sx * 0.32, 1.11, 0.0, 0, 0, -sx * 0.38, false);
                } else if (tierKey === 'steel') {
                    addPart(g, new THREE.BoxGeometry(0.11, 0.085, 0.24), pMat, sx * 0.245, 1.075, 0.0, 0, 0, -sx * 0.12);
                    addPart(g, new THREE.BoxGeometry(0.14, 0.06, 0.04), tMat, sx * 0.13, 0.90, 0.155, 0, 0, sx * 0.25, false);
                }
            }
        }
        g.visible = false;
        torsoGroup.add(g);
        return g;
    };
    armorMeshes.hide_armor     = makeArmorOverlay(0x734927, 0xb8aa98, 18, 'hide');
    armorMeshes.copper_armor   = makeArmorOverlay(0xb86438, 0xe8a872, 55, 'copper');
    armorMeshes.bronze_armor   = makeArmorOverlay(0xb88b3a, 0xf2cf7e, 72, 'bronze');
    armorMeshes.obsidian_armor = makeArmorOverlay(0x3b1f63, 0xc4b5fd, 96, 'obsidian');
    armorMeshes.iron_armor     = makeArmorOverlay(0x5a6573, 0xcbd5e1, 88, 'iron');
    armorMeshes.steel_armor    = makeArmorOverlay(0x2f3b4c, 0x93c5fd, 108, 'steel');

    // v10.0 Equippable Visual 3D Boots / Greaves on both leg pivots
    const bootMeshes = {};
    const ARMOR_PALETTES = {
        hide:     { plate: 0x734927, trim: 0xb8aa98, shine: 18 },
        copper:   { plate: 0xb86438, trim: 0xe8a872, shine: 55 },
        bronze:   { plate: 0xb88b3a, trim: 0xf2cf7e, shine: 72 },
        obsidian: { plate: 0x3b1f63, trim: 0xc4b5fd, shine: 96 },
        iron:     { plate: 0x5a6573, trim: 0xcbd5e1, shine: 88 },
        steel:    { plate: 0x2f3b4c, trim: 0x93c5fd, shine: 108 }
    };
    const makeBootOverlay = (pal) => {
        const pMat = new THREE.MeshPhongMaterial({ color: pal.plate, specular: 0xcbd5e1, shininess: pal.shine });
        const tMat = new THREE.MeshPhongMaterial({ color: pal.trim, specular: 0xf7da94, shininess: 68 });
        const buildOne = () => {
            const g = new THREE.Group();
            addPart(g, new THREE.BoxGeometry(0.184, 0.088, 0.068), pMat, 0, -0.23, 0.074, 0.08, 0, 0, false);
            addPart(g, new THREE.BoxGeometry(0.178, 0.21, 0.186), pMat, 0, -0.39, 0.008, 0, 0, 0, false);
            addPart(g, new THREE.BoxGeometry(0.184, 0.032, 0.194), tMat, 0, -0.30, 0.008, 0, 0, 0, false);
            addPart(g, new THREE.BoxGeometry(0.182, 0.086, 0.258), pMat, 0, -0.502, 0.042, 0, 0, 0, false);
            addPart(g, new THREE.BoxGeometry(0.174, 0.056, 0.068), tMat, 0, -0.512, 0.146, 0, 0, 0, false);
            g.visible = false;
            return g;
        };
        const l = buildOne();
        const r = buildOne();
        legL.add(l);
        legR.add(r);
        return { l, r };
    };
    for (const [k, pal] of Object.entries(ARMOR_PALETTES)) {
        bootMeshes[`${k}_boots`] = makeBootOverlay(pal);
    }

    // Heavy Cinch Waist Belt + Subtle Forged Bronze Buckle (no loud white diamond at crotch)
    addPart(torsoGroup, new THREE.BoxGeometry(0.375, 0.082, 0.255), leatherDkMat, 0, 0.59, 0.0);
    addPart(torsoGroup, new THREE.BoxGeometry(0.095, 0.086, 0.038), bronzeMat, 0, 0.59, 0.132);
    addPart(torsoGroup, new THREE.BoxGeometry(0.048, 0.048, 0.042), leatherDkMat, 0, 0.59, 0.136, 0, 0, 0, false);
    // Right hip satchel pouch (set cleanly rearward at z = -0.065 so armR clears it completely!)
    addPart(torsoGroup, new THREE.BoxGeometry(0.088, 0.135, 0.12), leatherMat, -0.195, 0.54, -0.065, 0, 0, -0.08);
    addPart(torsoGroup, new THREE.BoxGeometry(0.094, 0.052, 0.126), leatherDkMat, -0.198, 0.59, -0.065, 0, 0, -0.08);
    addPart(torsoGroup, new THREE.BoxGeometry(0.022, 0.026, 0.022), bronzeMat, -0.242, 0.56, -0.065, 0, 0, 0, false);
    // Left hip coiled hemp rope + grounded dark-emerald herb flask (rearward at z = -0.065 so armL clears it!)
    addPart(torsoGroup, new THREE.BoxGeometry((Math.max(0.066, 0.066) * 1.72), 0.048, (Math.max(0.066, 0.066) * 1.72)), ropeMat, 0.195, 0.54, -0.075, 0, 0, Math.PI / 2);
    addPart(torsoGroup, new THREE.BoxGeometry((Math.max(0.028, 0.032) * 1.72), 0.092, (Math.max(0.028, 0.032) * 1.72)), vialMat, 0.205, 0.53, 0.015, 0, 0, 0.08, false);
    addPart(torsoGroup, new THREE.BoxGeometry((Math.max(0.022, 0.024) * 1.72), 0.024, (Math.max(0.022, 0.024) * 1.72)), bronzeMat, 0.201, 0.582, 0.015, 0, 0, 0.08, false);

    // --- 3. WARM CRIMSON FOCAL SCARF (Sits cleanly at y = 1.055 for clear neck separation!) ---
    addPart(torsoGroup, new THREE.BoxGeometry(0.37, 0.095, 0.285), scarfMat, 0, 1.055, 0.01);
    addPart(torsoGroup, new THREE.BoxGeometry(0.38, 0.022, 0.292), scarfTrimMat, 0, 1.016, 0.01, 0, 0, 0, false);
    // Cascading crimson scarf tail mounted on animated pivot for wind & stride sway
    const scarfPivot = new THREE.Group();
    scarfPivot.position.set(-0.142, 1.045, 0.155);
    addPart(scarfPivot, new THREE.BoxGeometry(0.105, 0.23, 0.042), scarfMat, -0.004, -0.11, 0.007, -0.06, 0, 0.06);
    addPart(scarfPivot, new THREE.BoxGeometry(0.109, 0.024, 0.045), scarfTrimMat, -0.011, -0.215, 0.014, -0.06, 0, 0.06, false);
    torsoGroup.add(scarfPivot);

    // --- 4. EXPEDITION RUCKSACK, BEDROLL, STRAPPED CAMP MUG & SIDE-MOUNTED QUIVER ---
    const packGroup = new THREE.Group();
    packGroup.position.set(0, 0.81, -0.205);
    // Main leather pack body + timber frame rails
    addPart(packGroup, new THREE.BoxGeometry(0.30, 0.35, 0.155), leatherMat, 0, 0, 0);
    addPart(packGroup, new THREE.BoxGeometry(0.32, 0.115, 0.17), leatherDkMat, 0, 0.125, 0.005);
    addPart(packGroup, new THREE.BoxGeometry(0.032, 0.39, 0.032), bootMat, -0.145, 0.0, 0.072);
    addPart(packGroup, new THREE.BoxGeometry(0.032, 0.39, 0.032), bootMat,  0.145, 0.0, 0.072);
    // Twin vertical leather straps + forged brass buckles
    addPart(packGroup, new THREE.BoxGeometry(0.040, 0.33, 0.024), leatherDkMat, -0.08, 0.0, -0.080);
    addPart(packGroup, new THREE.BoxGeometry(0.040, 0.33, 0.024), leatherDkMat,  0.08, 0.0, -0.080);
    addPart(packGroup, new THREE.BoxGeometry(0.050, 0.046, 0.030), bronzeMat, -0.08, 0.04, -0.084, 0, 0, 0, false);
    addPart(packGroup, new THREE.BoxGeometry(0.050, 0.046, 0.030), bronzeMat,  0.08, 0.04, -0.084, 0, 0, 0, false);
    // Rolled woolen bedroll on top of pack
    addPart(packGroup, new THREE.BoxGeometry((Math.max(0.072, 0.072) * 1.72), 0.35, (Math.max(0.072, 0.072) * 1.72)), furCowlMat, 0, 0.225, -0.01, 0, 0, Math.PI / 2);
    addPart(packGroup, new THREE.BoxGeometry((Math.max(0.076, 0.076) * 1.72), 0.032, (Math.max(0.076, 0.076) * 1.72)), scarfMat, -0.095, 0.225, -0.01, 0, 0, Math.PI / 2, false);
    addPart(packGroup, new THREE.BoxGeometry((Math.max(0.076, 0.076) * 1.72), 0.032, (Math.max(0.076, 0.076) * 1.72)), scarfMat,  0.095, 0.225, -0.01, 0, 0, Math.PI / 2, false);
    // Camp mug attached cleanly to left pack corner via dark leather hanging strap (zero floating!)
    addPart(packGroup, new THREE.BoxGeometry(0.022, 0.075, 0.022), leatherDkMat, 0.168, -0.08, -0.045, 0, 0, 0.12, false);
    addPart(packGroup, new THREE.BoxGeometry((Math.max(0.036, 0.032) * 1.72), 0.066, (Math.max(0.036, 0.032) * 1.72)), bronzeMat, 0.174, -0.135, -0.045, 0, 0, 0.12, false);
    // Side-mounted angled arrow quiver resting cleanly OUTSIDE the right frame rail (zero pack clipping!)
    const quiver = new THREE.Group();
    quiver.position.set(-0.205, 0.07, 0.01);
    quiver.rotation.set(0.06, 0, 0.22);
    addPart(quiver, new THREE.BoxGeometry((Math.max(0.048, 0.036) * 1.72), 0.35, (Math.max(0.048, 0.036) * 1.72)), leatherDkMat, 0, 0, 0);
    addPart(quiver, new THREE.BoxGeometry((Math.max(0.052, 0.052) * 1.72), 0.032, (Math.max(0.052, 0.052) * 1.72)), bronzeMat, 0, 0.155, 0, 0, 0, 0, false);
    // Leather mounting straps binding quiver to pack rail
    addPart(quiver, new THREE.BoxGeometry(0.06, 0.028, 0.06), leatherMat, 0.032,  0.07, 0.01, 0, 0, 0, false);
    addPart(quiver, new THREE.BoxGeometry(0.06, 0.028, 0.06), leatherMat, 0.028, -0.08, 0.01, 0, 0, 0, false);
    for (let ai = -1; ai <= 1; ai++) {
        addPart(quiver, new THREE.BoxGeometry((Math.max(0.007, 0.007) * 1.72), 0.17, (Math.max(0.007, 0.007) * 1.72)), ropeMat, ai * 0.016, 0.225, (ai === 0 ? 0.012 : -0.01), 0, 0, ai * 0.06, false);
        addPart(quiver, new THREE.BoxGeometry(0.026, 0.048, 0.008), ai === 0 ? featherTipMat : featherMat, ai * 0.020, 0.295, (ai === 0 ? 0.012 : -0.01), 0, 0.5, ai * 0.06, false);
    }
    packGroup.add(quiver);

    // --- 5. UPGRADED NORDIC WOLF-PELT CLOAK (Zero Z-fighting with scarf, pauldron, or quiver!) ---
    const cloakMesh = new THREE.Group();
    // Fur mantle sits cleanly BEHIND the crimson scarf collar (front edge at z = +0.08 vs scarf front +0.15)
    // and drapes across the back/upper shoulders without colliding with the arm-mounted pauldron
    addPart(cloakMesh, new THREE.BoxGeometry(0.50, 0.13, 0.24), furDarkMat, 0, 1.075, -0.05);
    addPart(cloakMesh, new THREE.BoxGeometry(0.46, 0.095, 0.22), furCowlMat, 0, 1.115, -0.045);
    // Forged bronze cloak pins & chain tucked cleanly inside the scarf tail
    addPart(cloakMesh, new THREE.BoxGeometry(0.140, 0.020, 0.020), bronzeMat, 0, 1.072, 0.162, 0, 0, 0, false);
    addPart(cloakMesh, new THREE.BoxGeometry((Math.max(0.026, 0.026) * 1.72), 0.020, (Math.max(0.026, 0.026) * 1.72)), bronzeMat, -0.070, 1.072, 0.165, Math.PI / 2, 0, 0, false);
    addPart(cloakMesh, new THREE.BoxGeometry((Math.max(0.026, 0.026) * 1.72), 0.020, (Math.max(0.026, 0.026) * 1.72)), bronzeMat,  0.070, 1.072, 0.165, Math.PI / 2, 0, 0, false);
    // Flowing tapered 3-tier cape on an animated pivot so it billows naturally in wind & sprints
    const cloakLowerPivot = new THREE.Group();
    cloakLowerPivot.position.set(0, 1.04, -0.17);
    addPart(cloakLowerPivot, new THREE.BoxGeometry(0.46, 0.16, 0.05), furDarkMat, 0, -0.04, -0.01, 0.32, 0, 0);
    addPart(cloakLowerPivot, new THREE.BoxGeometry(0.48, 0.36, 0.05), coatDarkMat, 0, -0.26, -0.06, 0.15, 0, 0);
    addPart(cloakLowerPivot, new THREE.BoxGeometry(0.54, 0.40, 0.048), coatDarkMat, 0, -0.59, -0.11, 0.12, 0, 0);
    addPart(cloakLowerPivot, new THREE.BoxGeometry(0.56, 0.055, 0.052), furCowlMat, 0, -0.79, -0.135, 0.12, 0, 0);
    cloakMesh.add(cloakLowerPivot);
    cloakMesh.visible = false;

    // --- 6. ARTICULATED ARMS WITH ARM-PARENTED PAULDRON, STRAPPED BRACERS & GLOVES ---
    const makeArm = (xOff, isLeft) => {
        const pivot = new THREE.Group();
        pivot.position.set(xOff, 0.99, 0);
        // Natural athletic outward splay with seated shoulders (zero armpit gap, zero hip clipping)
        pivot.rotation.z = isLeft ? 0.082 : -0.082;

        if (isLeft) {
            // Left Shoulder: Arm-parented Layered Iron & Leather Ranger Pauldron + Wolf-Pelt Trim
            addPart(pivot, new THREE.BoxGeometry(0.20, 0.075, 0.27), furCowlMat, -0.02, 0.045, 0.0, 0, 0, -0.18);
            addPart(pivot, new THREE.BoxGeometry(0.205, 0.072, 0.245), ironPlateMat, 0.005, 0.082, 0.0, 0, 0, -0.26);
            addPart(pivot, new THREE.BoxGeometry(0.175, 0.052, 0.21), leatherMat, 0.04, 0.015, 0.0, 0, 0, -0.44);
            addPart(pivot, new THREE.BoxGeometry(0.028, 0.028, 0.028), bronzeMat, 0.035, 0.112,  0.082, 0, 0, 0, false);
            addPart(pivot, new THREE.BoxGeometry(0.028, 0.028, 0.028), bronzeMat, 0.035, 0.112, -0.082, 0, 0, 0, false);
        } else {
            // Right Shoulder: Arm-parented Boiled Leather Archer's Shoulder Cap with brass stud
            addPart(pivot, new THREE.BoxGeometry(0.18, 0.068, 0.235), leatherMat, 0.015, 0.052, 0.0, 0, 0, 0.22);
            addPart(pivot, new THREE.BoxGeometry(0.026, 0.026, 0.026), bronzeMat, -0.02, 0.082, 0.0, 0, 0, 0, false);
        }

        // Upper pine sleeve seated cleanly into shoulder + muted oatmeal elbow cuff
        addPart(pivot, new THREE.BoxGeometry(0.156, 0.22, 0.154), coatMat, isLeft ? -0.008 : 0.008, -0.095, 0);
        addPart(pivot, new THREE.BoxGeometry(0.148, 0.040, 0.158), linenMat, 0, -0.21, 0);
        // Strapped chestnut archery bracer with twin straps & bronze stud
        addPart(pivot, new THREE.BoxGeometry(0.134, 0.17, 0.142), leatherMat, 0, -0.305, 0);
        addPart(pivot, new THREE.BoxGeometry(0.142, 0.024, 0.150), leatherDkMat, 0, -0.26, 0);
        addPart(pivot, new THREE.BoxGeometry(0.142, 0.024, 0.150), leatherDkMat, 0, -0.345, 0);
        addPart(pivot, new THREE.BoxGeometry(0.020, 0.020, 0.020), bronzeMat, isLeft ? 0.070 : -0.070, -0.305, 0.028, 0, 0, 0, false);
        // Fingerless leather glove + exposed fingers + thumb
        addPart(pivot, new THREE.BoxGeometry(0.116, 0.064, 0.116), leatherDkMat, 0, -0.415, 0);
        addPart(pivot, new THREE.BoxGeometry(0.104, 0.054, 0.104), skinMat, 0, -0.464, 0.005);
        addPart(pivot, new THREE.BoxGeometry(0.034, 0.052, 0.044), skinMat, isLeft ? -0.054 : 0.054, -0.444, 0.044, 0.25, 0, 0, false);
        return pivot;
    };
    const armL = makeArm(0.295, true);
    const armR = makeArm(-0.295, false);

    // Handcrafted multi-part tool materials (preserved 100% for crafting.js tinting!)
    const woodHaftMat  = new THREE.MeshLambertMaterial({ color: 0x7a5130 });
    const gripWrapMat  = new THREE.MeshLambertMaterial({ color: 0x3b2618 });
    const darkIronMat  = new THREE.MeshLambertMaterial({ color: 0x3d444d });
    const brassCapMat  = new THREE.MeshLambertMaterial({ color: 0xc29848 });
    const edgeSteelMat = new THREE.MeshLambertMaterial({ color: 0xd5dde8 });
    const torchPitchMat = new THREE.MeshLambertMaterial({ color: 0x261c17 });
    const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    const flameCoreMat  = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    const buildDetailedTorch = (scaleLen = 1.0, addLight = false) => {
        const g = new THREE.Group();
        const stick = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.46 * scaleLen, 0.044), woodHaftMat);
        const grip  = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.12 * scaleLen, 0.052), gripWrapMat);
        grip.position.y = -0.10 * scaleLen;
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.028, 0.082), darkIronMat);
        guard.position.y = 0.17 * scaleLen;
        const head  = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.085, 0.068), torchPitchMat);
        head.position.y = 0.22 * scaleLen;
        const flameOut = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.155, 0.105), flameOuterMat);
        flameOut.position.y = 0.30 * scaleLen;
        flameOut.rotation.y = Math.PI / 4;
        const flameIn = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.10, 0.06), flameCoreMat);
        flameIn.position.y = 0.29 * scaleLen;
        const ember = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.032), flameCoreMat);
        ember.position.set(0.03, 0.41 * scaleLen, -0.02);
        g.add(stick, flameOut, grip, guard, head, flameIn, ember);
        if (addLight) {
            const tLight = new THREE.PointLight(0xff9233, 0.0, 16.0, 1.4);
            tLight.position.y = 0.38 * scaleLen;
            g.add(tLight);
            g.userData.pointLight = tLight;
        }
        return g;
    };

    const offhandTorchMesh = buildDetailedTorch(0.88, false);
    offhandTorchMesh.position.set(0, -0.45, 0.18);
    offhandTorchMesh.rotation.x = 0.45;
    offhandTorchMesh.visible = false;
    armL.add(offhandTorchMesh);

    const woodShieldMesh = window.AE.buildShieldMesh ? window.AE.buildShieldMesh('wood', tex) : new THREE.Group();
    woodShieldMesh.position.set(0.09, -0.38, 0.24);
    woodShieldMesh.rotation.y = 0.25;
    woodShieldMesh.visible = false;
    armL.add(woodShieldMesh);

    const ironShieldMesh = window.AE.buildShieldMesh ? window.AE.buildShieldMesh('iron', tex) : new THREE.Group();
    ironShieldMesh.position.set(0.09, -0.38, 0.24);
    ironShieldMesh.rotation.y = 0.25;
    ironShieldMesh.visible = false;
    armL.add(ironShieldMesh);

    const shieldMeshes = { wood_shield: woodShieldMesh, iron_shield: ironShieldMesh };
    for (const [shId, shTier] of [['bronze_shield', 'bronze'], ['obsidian_shield', 'obsidian'], ['steel_shield', 'steel']]) {
        const sm = window.AE.buildShieldMesh ? window.AE.buildShieldMesh(shTier, tex) : new THREE.Group();
        sm.position.set(0.09, -0.38, 0.24);
        sm.rotation.y = 0.25;
        sm.visible = false;
        armL.add(sm);
        shieldMeshes[shId] = sm;
    }

    const spearMesh = new THREE.Group();
    const spearHeadMat = steelMat.clone();
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.042, 1.54, 0.042), woodHaftMat);
    const tipBase = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.18, 0.030), spearHeadMat);
    tipBase.position.y = 0.80;
    const tipPoint = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.16, 0.024), spearHeadMat);
    tipPoint.position.y = 0.94;
    const spearGuard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.032, 0.06), brassCapMat);
    spearGuard.position.y = 0.70;
    const spearGripA = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.18, 0.052), gripWrapMat);
    spearGripA.position.y = 0.02;
    const spearGripB = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.12, 0.050), gripWrapMat);
    spearGripB.position.y = 0.56;
    const spearButt = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.055, 0.052), darkIronMat);
    spearButt.position.y = -0.77;
    spearMesh.add(shaft, tipBase, tipPoint, spearGuard, spearGripA, spearGripB, spearButt);
    spearMesh.position.set(0, -0.45, 0.22);
    spearMesh.rotation.x = Math.PI / 2.3;
    spearMesh.visible = false;
    armR.add(spearMesh);

    const bowMesh = new THREE.Group();
    const bowWoodMat = leatherMat.clone();
    const bowRiser = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.26, 0.068), bowWoodMat);
    const bowGrip = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.14, 0.076), gripWrapMat);
    const limbUp = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.34, 0.054), bowWoodMat);
    limbUp.position.set(0, 0.26, -0.055); limbUp.rotation.x = 0.30;
    const limbDn = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.34, 0.054), bowWoodMat);
    limbDn.position.set(0, -0.26, -0.055); limbDn.rotation.x = -0.30;
    const tipUp = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.16, 0.044), bowWoodMat);
    tipUp.position.set(0, 0.45, -0.085); tipUp.rotation.x = -0.22;
    const tipDn = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.16, 0.044), bowWoodMat);
    tipDn.position.set(0, -0.45, -0.085); tipDn.rotation.x = 0.22;
    const bowString = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.96, 0.012), furCowlMat);
    bowString.position.z = -0.145;
    const arrowShaft = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.54), woodHaftMat);
    arrowShaft.position.set(0.035, 0.04, 0.06);
    const arrowTip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.022, 0.07), edgeSteelMat);
    arrowTip.position.set(0.035, 0.04, 0.35);
    bowMesh.add(bowRiser, bowString, bowGrip, limbUp, limbDn, tipUp, tipDn, arrowShaft, arrowTip);
    bowMesh.position.set(0, -0.43, 0.18);
    bowMesh.visible = false;
    armR.add(bowMesh);

    const axeMesh = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.62, 0.056), woodHaftMat);
    const axeGrip = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.16, 0.064), gripWrapMat);
    axeGrip.position.y = -0.14;
    const axePommel = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.038, 0.072), brassCapMat);
    axePommel.position.y = -0.31;
    const axeCollar = new THREE.Mesh(new THREE.BoxGeometry(0.070, 0.11, 0.092), darkIronMat);
    axeCollar.position.set(0, 0.23, 0.0);
    const axePoll = new THREE.Mesh(new THREE.BoxGeometry(0.060, 0.085, 0.065), darkIronMat);
    axePoll.position.set(0, 0.23, -0.065);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.17, 0.15), steelMat);
    blade.position.set(0, 0.22, 0.10);
    const bladeEdge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.22, 0.065), edgeSteelMat);
    bladeEdge.position.set(0, 0.21, 0.185);
    axeMesh.add(handle, blade, axeGrip, axePommel, axeCollar, axePoll, bladeEdge);
    axeMesh.position.set(0, -0.45, 0.16);
    axeMesh.rotation.x = Math.PI / 2.2;
    axeMesh.visible = false;
    armR.add(axeMesh);

    const pickMesh = new THREE.Group();
    const pickHeadMat = steelMat.clone();
    const pHandle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.66, 0.048), woodHaftMat);
    const pBoss = new THREE.Mesh(new THREE.BoxGeometry(0.070, 0.095, 0.135), pickHeadMat);
    pBoss.position.set(0, 0.27, 0);
    const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.17, 0.058), gripWrapMat);
    pGrip.position.y = -0.15;
    const pPommel = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.036, 0.060), brassCapMat);
    pPommel.position.y = -0.33;
    const pFerrule = new THREE.Mesh(new THREE.BoxGeometry(0.060, 0.065, 0.066), darkIronMat);
    pFerrule.position.y = 0.20;
    const tineF1 = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.068, 0.13), pickHeadMat);
    tineF1.position.set(0, 0.255, 0.115); tineF1.rotation.x = 0.24;
    const tineF2 = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.044, 0.12), pickHeadMat);
    tineF2.position.set(0, 0.212, 0.215); tineF2.rotation.x = 0.46;
    const tineB1 = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.068, 0.13), pickHeadMat);
    tineB1.position.set(0, 0.255, -0.115); tineB1.rotation.x = -0.24;
    const tineB2 = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.044, 0.11), pickHeadMat);
    tineB2.position.set(0, 0.215, -0.21); tineB2.rotation.x = -0.44;
    pickMesh.add(pHandle, pBoss, pGrip, pPommel, pFerrule, tineF1, tineF2, tineB1, tineB2);
    pickMesh.position.set(0, -0.45, 0.18);
    pickMesh.rotation.x = Math.PI / 2.2;
    pickMesh.visible = false;
    armR.add(pickMesh);

    const torchMesh = buildDetailedTorch(1.0, true);
    torchMesh.position.set(0, -0.45, 0.18);
    torchMesh.rotation.x = 0.45;
    torchMesh.visible = false;
    armR.add(torchMesh);
    const tLight = torchMesh.userData.pointLight;
    player.torchLight = tLight;

    const heldBlockMesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), new THREE.MeshLambertMaterial({ color: 0x737a82, map: tex.terrain }));
    heldBlockMesh.position.set(0, -0.39, 0.20);
    heldBlockMesh.visible = false;
    armR.add(heldBlockMesh);

    const heldItemMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.18), new THREE.MeshLambertMaterial({ color: 0xb8844c }));
    heldItemMesh.position.set(0, -0.39, 0.18);
    heldItemMesh.visible = false;
    armR.add(heldItemMesh);

    // v10.0 Medieval Weapon Class 3D Models (Dagger, Sword, Battleaxe, Mace, Halberd, Crossbow)
    const buildSwordModel = (isDagger = false) => {
        const g = new THREE.Group();
        const bMat = steelMat.clone();
        const gMat = brassCapMat.clone();
        const rMat = new THREE.MeshPhongMaterial({ color: 0x3b424d, specular: 0xffffff, shininess: 90, emissive: 0x000000, emissiveIntensity: 0 });
        const len = isDagger ? 0.34 : 0.72;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(isDagger ? 0.044 : 0.058, len, 0.018), bMat);
        blade.position.y = len * 0.5 + 0.08;
        const tip = new THREE.Mesh(new THREE.BoxGeometry(((isDagger ? 0.028 : 0.036) * 1.55), isDagger ? 0.10 : 0.14, ((isDagger ? 0.028 : 0.036) * 1.55)), bMat);
        tip.scale.set(1.0, 1.0, 0.45);
        tip.position.y = len + 0.08 + (isDagger ? 0.05 : 0.07);
        const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.016, len * 0.72, 0.024), darkIronMat);
        fuller.position.y = len * 0.45 + 0.08;
        const runeGem = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.044, 0.032), rMat);
        runeGem.position.y = 0.095;
        const guard = new THREE.Mesh(new THREE.BoxGeometry(isDagger ? 0.13 : 0.22, 0.028, 0.044), gMat);
        guard.position.y = 0.07;
        const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, isDagger ? 0.12 : 0.16, 0.042), gripWrapMat);
        grip.position.y = -0.02;
        const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.045, 0.052), gMat);
        pommel.position.y = isDagger ? -0.10 : -0.12;
        g.add(blade, tip, fuller, runeGem, guard, grip, pommel);
        g.userData.tintMats = [bMat];
        g.userData.runeMats = [rMat];
        g.position.set(0, -0.45, 0.12);
        g.rotation.set(Math.PI / 2.4, 0, -0.08);
        g.visible = false;
        return g;
    };
    const daggerMesh = buildSwordModel(true);
    const swordMesh = buildSwordModel(false);
    armR.add(daggerMesh, swordMesh);

    const battleaxeMesh = new THREE.Group();
    const baMat = steelMat.clone();
    const baRuneMat = new THREE.MeshPhongMaterial({ color: 0x3b424d, specular: 0xffffff, shininess: 90, emissive: 0x000000, emissiveIntensity: 0 });
    const baHaft = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.92, 0.052), woodHaftMat);
    const baGrip = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.22, 0.062), gripWrapMat);
    baGrip.position.y = -0.18;
    const baCollar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.13, 0.085), darkIronMat);
    baCollar.position.y = 0.34;
    const baRune = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.05, 0.044), baRuneMat);
    baRune.position.y = 0.34;
    const baWingF = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.28, 0.20), baMat);
    baWingF.position.set(0, 0.34, 0.12);
    const baWingB = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.18, 0.11), baMat);
    baWingB.position.set(0, 0.36, -0.085);
    const baSpike = new THREE.Mesh(new THREE.BoxGeometry(((0.028) * 1.55), 0.14, ((0.028) * 1.55)), baMat);
    baSpike.position.y = 0.50;
    battleaxeMesh.add(baHaft, baGrip, baCollar, baRune, baWingF, baWingB, baSpike);
    battleaxeMesh.userData.tintMats = [baMat];
    battleaxeMesh.userData.runeMats = [baRuneMat];
    battleaxeMesh.position.set(0, -0.45, 0.14);
    battleaxeMesh.rotation.x = Math.PI / 2.25;
    battleaxeMesh.visible = false;
    armR.add(battleaxeMesh);

    const maceMesh = new THREE.Group();
    const mMat = steelMat.clone();
    const mRuneMat = new THREE.MeshPhongMaterial({ color: 0x3b424d, specular: 0xffffff, shininess: 90, emissive: 0x000000, emissiveIntensity: 0 });
    const mHaft = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.72, 0.048), woodHaftMat);
    const mGrip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.18, 0.058), gripWrapMat);
    mGrip.position.y = -0.16;
    const mCore = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.11), mMat);
    mCore.position.y = 0.28;
    const mRune = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.042, 0.12), mRuneMat);
    mRune.position.y = 0.20;
    const mFlange1 = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.14, 0.036), mMat);
    mFlange1.position.y = 0.28;
    const mFlange2 = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.14, 0.19), mMat);
    mFlange2.position.y = 0.28;
    const mSpike = new THREE.Mesh(new THREE.BoxGeometry(((0.032) * 1.55), 0.11, ((0.032) * 1.55)), brassCapMat);
    mSpike.position.y = 0.41;
    maceMesh.add(mHaft, mGrip, mCore, mRune, mFlange1, mFlange2, mSpike);
    maceMesh.userData.tintMats = [mMat];
    maceMesh.userData.runeMats = [mRuneMat];
    maceMesh.position.set(0, -0.45, 0.15);
    maceMesh.rotation.x = Math.PI / 2.25;
    maceMesh.visible = false;
    armR.add(maceMesh);

    const halberdMesh = new THREE.Group();
    const hMat = steelMat.clone();
    const hRuneMat = new THREE.MeshPhongMaterial({ color: 0x3b424d, specular: 0xffffff, shininess: 90, emissive: 0x000000, emissiveIntensity: 0 });
    const hShaft = new THREE.Mesh(new THREE.BoxGeometry(0.046, 1.62, 0.046), woodHaftMat);
    const hGrip = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.26, 0.056), gripWrapMat);
    hGrip.position.y = -0.18;
    const hSpear = new THREE.Mesh(new THREE.BoxGeometry(((0.042) * 1.55), 0.26, ((0.042) * 1.55)), hMat);
    hSpear.position.y = 0.90;
    const hBlade = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.25, 0.18), hMat);
    hBlade.position.set(0, 0.66, 0.11);
    const hBeak = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.065, 0.13), hMat);
    hBeak.position.set(0, 0.68, -0.085);
    hBeak.rotation.x = -0.25;
    const hRune = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.06, 0.055), hRuneMat);
    hRune.position.y = 0.52;
    halberdMesh.add(hShaft, hGrip, hSpear, hBlade, hBeak, hRune);
    halberdMesh.userData.tintMats = [hMat];
    halberdMesh.userData.runeMats = [hRuneMat];
    halberdMesh.position.set(0, -0.45, 0.22);
    halberdMesh.rotation.x = Math.PI / 2.3;
    halberdMesh.visible = false;
    armR.add(halberdMesh);

    const crossbowMesh = new THREE.Group();
    const xbMat = steelMat.clone();
    const xbRuneMat = new THREE.MeshPhongMaterial({ color: 0x3b424d, specular: 0xffffff, shininess: 90, emissive: 0x000000, emissiveIntensity: 0 });
    const xbStock = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.085, 0.56), woodHaftMat);
    const xbProd = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.036, 0.048), xbMat);
    xbProd.position.set(0, 0.02, 0.24);
    const xbString = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.012, 0.012), furCowlMat);
    xbString.position.set(0, 0.025, 0.10);
    const xbBolt = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.020, 0.38), edgeSteelMat);
    xbBolt.position.set(0, 0.045, 0.18);
    const xbRune = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.028, 0.06), xbRuneMat);
    xbRune.position.set(0, 0.042, 0.24);
    crossbowMesh.add(xbStock, xbProd, xbString, xbBolt, xbRune);
    crossbowMesh.userData.tintMats = [xbMat];
    crossbowMesh.userData.runeMats = [xbRuneMat];
    crossbowMesh.position.set(0, -0.43, 0.22);
    crossbowMesh.visible = false;
    armR.add(crossbowMesh);

    // --- 7. SCULPTED HEAD, EXPRESSIVE FACE & 3-TIER DRAPED PATHFINDER HOOD ---
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.285, 0);
    // Anchored shaded neck (crisp jaw shadow in front, covered by hood drape in back)
    addPart(headGroup, new THREE.BoxGeometry((Math.max(0.074, 0.086) * 1.72), 0.11, (Math.max(0.074, 0.086) * 1.72)), skinShadeMat, 0, -0.15, 0);
    addPart(headGroup, new THREE.BoxGeometry(0.24, 0.085, 0.11), coatDarkMat, 0, -0.14, -0.10);
    // Sculpted head + clean chin/jaw shadow
    addPart(headGroup, new THREE.BoxGeometry(0.285, 0.285, 0.285), skinMat, 0, 0.015, 0);
    addPart(headGroup, new THREE.BoxGeometry(0.245, 0.052, 0.255), skinShadeMat, 0, -0.125, 0.004);
    // Refined subtle nose bridge, warm cheeks, confident smirk & expressive brows
    addPart(headGroup, new THREE.BoxGeometry(0.030, 0.048, 0.024), skinShadeMat, 0, -0.008, 0.148, 0, 0, 0, false);
    addPart(headGroup, new THREE.BoxGeometry(0.054, 0.012, 0.012), mouthMat, 0.006, -0.068, 0.143, 0, 0, 0.06, false);
    addPart(headGroup, new THREE.BoxGeometry(0.044, 0.024, 0.010), cheekMat,  0.076, -0.028, 0.141, 0, 0, 0, false);
    addPart(headGroup, new THREE.BoxGeometry(0.044, 0.024, 0.010), cheekMat, -0.076, -0.028, 0.141, 0, 0, 0, false);
    // Grounded, realistic Nordic ranger eyes & determined brows (compact, non-anime proportions)
    addPart(headGroup, new THREE.BoxGeometry(0.056, 0.015, 0.018), hairMat,  0.062, 0.048, 0.146, 0, 0, -0.06, false);
    addPart(headGroup, new THREE.BoxGeometry(0.056, 0.015, 0.018), hairMat, -0.062, 0.048, 0.146, 0, 0,  0.06, false);
    const eyeHazelMat = new THREE.MeshLambertMaterial({ color: 0x4d3522 });
    const eyeSubtleGlint = new THREE.MeshBasicMaterial({ color: 0xd8e2ec });
    for (const sx of [1, -1]) {
        addPart(headGroup, new THREE.BoxGeometry(0.040, 0.022, 0.012), eyeDarkMat, sx * 0.062, 0.022, 0.143, 0, 0, 0, false);
        addPart(headGroup, new THREE.BoxGeometry(0.022, 0.018, 0.014), eyeHazelMat, sx * 0.060, 0.021, 0.145, 0, 0, 0, false);
        addPart(headGroup, new THREE.BoxGeometry(0.007, 0.007, 0.016), eyeSubtleGlint, sx * 0.066, 0.025, 0.147, 0, 0, 0, false);
    }

    // Switchable Cosmetic Masks (non-craftable, freely swapped in Inventory!)
    const maskMeshes = {};
    // 1. Iron Visor Half-Mask
    const ironVisorMask = new THREE.Group();
    addPart(ironVisorMask, new THREE.BoxGeometry(0.275, 0.115, 0.055), ironPlateMat, 0, -0.058, 0.142, 0.06, 0, 0, false);
    addPart(ironVisorMask, new THREE.BoxGeometry(0.095, 0.085, 0.045), ironPlateMat, 0, -0.028, 0.158, 0.12, 0, 0, false);
    addPart(ironVisorMask, new THREE.BoxGeometry(0.022, 0.022, 0.020), bronzeMat,  0.105, -0.045, 0.165, 0, 0, 0, false);
    addPart(ironVisorMask, new THREE.BoxGeometry(0.022, 0.022, 0.020), bronzeMat, -0.105, -0.045, 0.165, 0, 0, 0, false);
    addPart(ironVisorMask, new THREE.BoxGeometry(0.085, 0.012, 0.020), eyeDarkMat, 0, -0.072, 0.172, 0, 0, 0, false);
    ironVisorMask.visible = false;
    headGroup.add(ironVisorMask);
    maskMeshes.iron_visor = ironVisorMask;

    // 2. Carved Nordic Wolf Mask
    const wolfBoneMat = MT ? MT.mat('hide', 0xd9d2c5, { style: 'ivory' }) : new THREE.MeshLambertMaterial({ color: 0xd9d2c5 });
    const wolfMask = new THREE.Group();
    addPart(wolfMask, new THREE.BoxGeometry(0.285, 0.235, 0.042), wolfBoneMat, 0, 0.012, 0.148, 0, 0, 0, false);
    addPart(wolfMask, new THREE.BoxGeometry(0.11, 0.078, 0.082), wolfBoneMat, 0, -0.048, 0.185, 0.08, 0, 0, false);
    addPart(wolfMask, new THREE.BoxGeometry(0.042, 0.028, 0.028), eyeDarkMat, 0, -0.032, 0.228, 0, 0, 0, false);
    addPart(wolfMask, new THREE.BoxGeometry(0.055, 0.022, 0.018), eyeDarkMat,  0.065, 0.024, 0.168, 0, 0,  0.14, false);
    addPart(wolfMask, new THREE.BoxGeometry(0.055, 0.022, 0.018), eyeDarkMat, -0.065, 0.024, 0.168, 0, 0, -0.14, false);
    addPart(wolfMask, new THREE.BoxGeometry(0.022, 0.095, 0.014), scarfMat,  0.095, -0.032, 0.169, 0, 0, -0.12, false);
    addPart(wolfMask, new THREE.BoxGeometry(0.022, 0.095, 0.014), scarfMat, -0.095, -0.032, 0.169, 0, 0,  0.12, false);
    wolfMask.visible = false;
    headGroup.add(wolfMask);
    maskMeshes.wolf_mask = wolfMask;

    // 3. Shadow Cowl Face Wrap
    const cowlWrapMask = new THREE.Group();
    addPart(cowlWrapMask, new THREE.BoxGeometry(0.285, 0.125, 0.056), coatDarkMat, 0, -0.058, 0.140, 0, 0, 0, false);
    addPart(cowlWrapMask, new THREE.BoxGeometry(0.292, 0.024, 0.060), coatMat, 0, -0.005, 0.143, 0, 0, 0, false);
    addPart(cowlWrapMask, new THREE.BoxGeometry(0.115, 0.018, 0.018), scarfTrimMat, 0, -0.005, 0.170, 0, 0, 0, false);
    cowlWrapMask.visible = false;
    headGroup.add(cowlWrapMask);
    maskMeshes.cowl_wrap = cowlWrapMask;

    // 4. Gilded Ruin Sentinel Faceplate
    const sentinelGlowMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const sentinelMask = new THREE.Group();
    addPart(sentinelMask, new THREE.BoxGeometry(0.278, 0.255, 0.044), bronzeMat, 0, 0.008, 0.149, 0, 0, 0, false);
    addPart(sentinelMask, new THREE.BoxGeometry(0.044, 0.14, 0.022), ironPlateMat, 0, 0.035, 0.168, 0, 0, 0, false);
    addPart(sentinelMask, new THREE.BoxGeometry(0.056, 0.018, 0.018), eyeDarkMat,  0.064, 0.022, 0.170, 0, 0, 0, false);
    addPart(sentinelMask, new THREE.BoxGeometry(0.056, 0.018, 0.018), eyeDarkMat, -0.064, 0.022, 0.170, 0, 0, 0, false);
    addPart(sentinelMask, new THREE.BoxGeometry(0.034, 0.010, 0.020), sentinelGlowMat,  0.064, 0.022, 0.172, 0, 0, 0, false);
    addPart(sentinelMask, new THREE.BoxGeometry(0.034, 0.010, 0.020), sentinelGlowMat, -0.064, 0.022, 0.172, 0, 0, 0, false);
    sentinelMask.visible = false;
    headGroup.add(sentinelMask);
    maskMeshes.sentinel_mask = sentinelMask;
    // 3 small sculpted chestnut hair locks tucked cleanly under the fur cowl rim
    const hairTuftsGroup = new THREE.Group();
    addPart(hairTuftsGroup, new THREE.BoxGeometry(0.11, 0.048, 0.036), hairMat, -0.075, 0.118, 0.136, 0, 0,  0.14, false);
    addPart(hairTuftsGroup, new THREE.BoxGeometry(0.095, 0.044, 0.036), hairMat,  0.015, 0.122, 0.138, 0, 0, -0.08, false);
    addPart(hairTuftsGroup, new THREE.BoxGeometry(0.078, 0.052, 0.036), hairMat,  0.092, 0.112, 0.135, 0, 0, -0.22, false);
    headGroup.add(hairTuftsGroup);

    // Sculpted 3-Tier Stepped & Tapered Pathfinder Hood-Cowl (hidden when wearing a Helmet!)
    const hoodCowlGroup = new THREE.Group();
    // Tier 1: Front cowl arch + angled cheek drapes hugging the jawline
    addPart(hoodCowlGroup, new THREE.BoxGeometry(0.35, 0.095, 0.34), coatMat, 0, 0.155, -0.01, -0.08, 0, 0);
    addPart(hoodCowlGroup, new THREE.BoxGeometry(0.068, 0.29, 0.31), coatMat,  0.162, 0.005, -0.015, 0, 0,  0.09);
    addPart(hoodCowlGroup, new THREE.BoxGeometry(0.068, 0.29, 0.31), coatMat, -0.162, 0.005, -0.015, 0, 0, -0.09);
    addPart(hoodCowlGroup, new THREE.BoxGeometry(0.34, 0.29, 0.105), coatDarkMat, 0, 0.01, -0.155);
    // Tier 2: Stepped sloping mid-crown
    addPart(hoodCowlGroup, new THREE.BoxGeometry(0.285, 0.075, 0.26), coatDarkMat, 0, 0.205, -0.065, -0.20, 0, 0);
    // Tier 3: Soft 2-segment drooping fabric hood tail
    addPart(hoodCowlGroup, new THREE.BoxGeometry(0.21, 0.105, 0.16), coatMat, 0, 0.165, -0.195, -0.38, 0, 0);
    addPart(hoodCowlGroup, new THREE.BoxGeometry(0.125, 0.072, 0.135), coatDarkMat, 0, 0.105, -0.275, -0.58, 0, 0);

    // Tailored Cowl Fur Lining hugging the face opening cleanly (slim side lining, no earmuffs)
    addPart(hoodCowlGroup, new THREE.BoxGeometry(0.345, 0.042, 0.050), furCowlMat, 0, 0.152, 0.154, 0.10, 0, 0);
    addPart(hoodCowlGroup, new THREE.BoxGeometry(0.032, 0.242, 0.040), furCowlMat,  0.154, 0.012, 0.140, 0, 0,  0.09, false);
    addPart(hoodCowlGroup, new THREE.BoxGeometry(0.032, 0.242, 0.040), furCowlMat, -0.154, 0.012, 0.140, 0, 0, -0.09, false);
    addPart(hoodCowlGroup, new THREE.BoxGeometry(0.348, 0.016, 0.052), scarfTrimMat, 0, 0.176, 0.149, 0.10, 0, 0, false);
    addPart(hoodCowlGroup, new THREE.BoxGeometry((Math.max(0.025, 0.025) * 1.72), 0.022, (Math.max(0.025, 0.025) * 1.72)), bronzeMat, 0.186, 0.135, 0.085, 0, 0, Math.PI / 2, false);
    headGroup.add(hoodCowlGroup);

    // Sculpted 3-Segment Curved Ranger Plume Feather
    const plume = new THREE.Group();
    plume.position.set(0.196, 0.145, 0.075);
    plume.rotation.set(-0.62, 0.16, -0.22);
    // Thin dark quill stem -> broad crimson vane -> notched tapered gold tip
    addPart(plume, new THREE.BoxGeometry((Math.max(0.008, 0.006) * 1.72), 0.11, (Math.max(0.008, 0.006) * 1.72)), quillMat, 0, 0.045, 0, 0, 0, 0, false);
    addPart(plume, new THREE.BoxGeometry(0.016, 0.125, 0.068), featherMat, 0, 0.13, -0.005, -0.12, 0, 0, false);
    addPart(plume, new THREE.BoxGeometry(0.014, 0.085, 0.052), featherMat, 0, 0.205, -0.022, -0.24, 0, 0, false);
    addPart(plume, new THREE.BoxGeometry(0.012, 0.072, 0.036), featherTipMat, 0, 0.265, -0.046, -0.34, 0, 0, false);
    headGroup.add(plume);

    // v10.0 Equippable Visual 3D Helmets on headGroup (Distinct Silhouettes)
    const helmetMeshes = {};
    for (const [k, pal] of Object.entries(ARMOR_PALETTES)) {
        const hg = new THREE.Group();
        const hMat = new THREE.MeshPhongMaterial({ color: pal.plate, specular: 0xcbd5e1, shininess: pal.shine });
        const tMat = new THREE.MeshPhongMaterial({ color: pal.trim, specular: 0xf7da94, shininess: 72 });
        addPart(hg, new THREE.BoxGeometry(0.355, 0.105, 0.345), hMat, 0, 0.155, -0.006);
        addPart(hg, new THREE.BoxGeometry(0.335, 0.075, 0.325), hMat, 0, 0.215, -0.008);
        addPart(hg, new THREE.BoxGeometry(0.056, 0.22, 0.325), hMat,  0.166, 0.025, -0.012);
        addPart(hg, new THREE.BoxGeometry(0.056, 0.22, 0.325), hMat, -0.166, 0.025, -0.012);
        addPart(hg, new THREE.BoxGeometry(0.355, 0.24, 0.075), hMat, 0, 0.02, -0.162);
        addPart(hg, new THREE.BoxGeometry(0.365, 0.032, 0.052), tMat, 0, 0.115, 0.155, 0, 0, 0, false);
        if (k === 'copper' || k === 'bronze') {
            addPart(hg, new THREE.BoxGeometry(0.044, 0.13, 0.032), tMat, 0, 0.055, 0.165, 0, 0, 0, false);
            addPart(hg, new THREE.BoxGeometry(0.052, 0.068, 0.315), tMat, 0, 0.255, -0.008, 0, 0, 0, false);
        } else if (k === 'obsidian') {
            addPart(hg, new THREE.BoxGeometry(((0.035) * 1.55), 0.18, ((0.035) * 1.55)), tMat,  0.16, 0.26, 0.02, -0.18, 0, -0.35, false);
            addPart(hg, new THREE.BoxGeometry(((0.035) * 1.55), 0.18, ((0.035) * 1.55)), tMat, -0.16, 0.26, 0.02, -0.18, 0,  0.35, false);
            addPart(hg, new THREE.BoxGeometry(0.046, 0.12, 0.032), tMat, 0, 0.05, 0.165, 0, 0, 0, false);
        } else if (k === 'iron') {
            addPart(hg, new THREE.BoxGeometry(0.43, 0.028, 0.42), hMat, 0, 0.105, -0.005);
            addPart(hg, new THREE.BoxGeometry(0.044, 0.11, 0.032), tMat, 0, 0.055, 0.165, 0, 0, 0, false);
        } else if (k === 'steel') {
            addPart(hg, new THREE.BoxGeometry(0.325, 0.145, 0.034), hMat, 0, -0.045, 0.158, 0, 0, 0, false);
            addPart(hg, new THREE.BoxGeometry(0.048, 0.18, 0.040), tMat, 0, 0.035, 0.166, 0, 0, 0, false);
            addPart(hg, new THREE.BoxGeometry(0.042, 0.115, 0.34), featherMat, 0, 0.285, -0.015, 0, 0, 0, false);
            addPart(hg, new THREE.BoxGeometry(0.056, 0.035, 0.32), tMat, 0, 0.242, -0.010, 0, 0, 0, false);
        }
        hg.visible = false;
        headGroup.add(hg);
        helmetMeshes[`${k}_helmet`] = hg;
    }

    group.add(legL, legR, torsoGroup, packGroup, cloakMesh, armL, armR, headGroup);
    group.position.copy(player.pos);
    engine.scene.add(group);

    // --- 8. UPGRADED FIRST-PERSON VIEWMODEL RIG (Matching Pine Sleeve, Leather Bracer & Gloves!) ---
    const fpRig = new THREE.Group();
    const fpRightArm = new THREE.Group();
    fpRightArm.position.set(0.36, -0.35, -0.46);
    fpRightArm.rotation.set(0.06, -0.12, 0.05);
    const fpSleeveR = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.115, 0.26), coatMat);
    fpSleeveR.position.z = 0.17;
    const fpCuffR = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.122, 0.038), linenMat);
    fpCuffR.position.z = 0.03;
    const fpBracerR = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.112, 0.135), leatherMat);
    fpBracerR.position.z = -0.055;
    const fpStrapR = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.118, 0.024), leatherDkMat);
    fpStrapR.position.z = -0.075;
    const fpGloveR = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.104, 0.068), leatherDkMat);
    fpGloveR.position.z = -0.14;
    const fpHandR = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.094, 0.056), skinMat);
    fpHandR.position.z = -0.188;

    const fpSpear = spearMesh.clone();
    fpSpear.position.set(0, 0.04, -0.26); fpSpear.rotation.set(-Math.PI / 2.2, 0, 0); fpSpear.visible = false;
    const fpBow = bowMesh.clone();
    fpBow.position.set(-0.14, 0.06, -0.22); fpBow.rotation.set(0, 0.25, 0.12); fpBow.visible = false;
    const fpAxe = axeMesh.clone();
    fpAxe.position.set(0, 0.06, -0.18); fpAxe.rotation.set(-0.35, 0, 0); fpAxe.visible = false;
    const fpPick = pickMesh.clone();
    fpPick.position.set(0, 0.06, -0.20); fpPick.rotation.set(-0.35, 0, 0); fpPick.visible = false;
    const fpHeldBlock = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshLambertMaterial({ color: 0x737a82, map: tex.terrain }));
    fpHeldBlock.position.set(0, 0.04, -0.22);
    fpHeldBlock.rotation.set(0.15, 0.35, 0);
    fpHeldBlock.visible = false;

    const fpHeldItem = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.056, 0.135), new THREE.MeshLambertMaterial({ color: 0x9c6e41 }));
    fpHeldItem.position.set(-0.01, 0.025, -0.21);
    fpHeldItem.rotation.set(0.18, 0.38, -0.12);
    fpHeldItem.visible = false;

    const cloneWeaponFP = (src, px, py, pz, rx, ry, rz) => {
        const c = src.clone();
        const mats = [];
        const runes = [];
        c.traverse(n => {
            if (!n.isMesh || !n.material) return;
            if (src.userData && src.userData.tintMats && src.userData.tintMats.includes(n.material)) {
                n.material = n.material.clone();
                mats.push(n.material);
            } else if (src.userData && src.userData.runeMats && src.userData.runeMats.includes(n.material)) {
                n.material = n.material.clone();
                runes.push(n.material);
            }
        });
        c.userData.tintMats = mats;
        c.userData.runeMats = runes;
        c.position.set(px, py, pz);
        c.rotation.set(rx, ry, rz);
        c.visible = false;
        return c;
    };
    const fpDagger = cloneWeaponFP(daggerMesh, -0.01, 0.02, -0.17, -0.62, 0.10, 0.06);
    const fpSword = cloneWeaponFP(swordMesh, -0.02, 0.03, -0.17, -0.68, 0.14, 0.08);
    const fpBattleaxe = cloneWeaponFP(battleaxeMesh, -0.01, 0.04, -0.17, -0.52, 0.10, 0.04);
    const fpMace = cloneWeaponFP(maceMesh, -0.01, 0.04, -0.17, -0.52, 0.10, 0.04);
    const fpHalberd = cloneWeaponFP(halberdMesh, 0.02, -0.02, -0.24, -0.85, 0.10, 0);
    const fpCrossbow = cloneWeaponFP(crossbowMesh, -0.06, 0.05, -0.22, 0, Math.PI, 0);

    fpRightArm.add(fpSleeveR, fpCuffR, fpBracerR, fpStrapR, fpGloveR, fpHandR, fpSpear, fpBow, fpAxe, fpPick, fpHeldBlock, fpHeldItem, fpDagger, fpSword, fpBattleaxe, fpMace, fpHalberd, fpCrossbow);

    const fpLeftArm = new THREE.Group();
    fpLeftArm.position.set(-0.40, -0.38, -0.48);
    const fpSleeveL = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.115, 0.26), coatMat);
    fpSleeveL.position.z = 0.17;
    const fpCuffL = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.122, 0.038), linenMat);
    fpCuffL.position.z = 0.03;
    const fpBracerL = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.112, 0.135), leatherMat);
    fpBracerL.position.z = -0.055;
    const fpStrapL = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.118, 0.024), leatherDkMat);
    fpStrapL.position.z = -0.075;
    const fpGloveL = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.104, 0.068), leatherDkMat);
    fpGloveL.position.z = -0.14;
    const fpHandL = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.094, 0.056), skinMat);
    fpHandL.position.z = -0.184;
    const fpTorch = buildDetailedTorch(0.88, false);
    fpTorch.position.set(0, 0.08, -0.15); fpTorch.rotation.x = -0.25; fpTorch.visible = false;
    fpRightArm.add(fpTorch);
    const fpOffhandTorch = buildDetailedTorch(0.80, false);
    fpOffhandTorch.position.set(0.02, 0.06, -0.22);
    fpOffhandTorch.rotation.x = -0.22;
    fpOffhandTorch.visible = false;
    const fpWoodShield = window.AE.buildShieldMesh ? window.AE.buildShieldMesh('wood', tex) : new THREE.Group();
    fpWoodShield.position.set(0.09, -0.02, -0.25);
    fpWoodShield.rotation.set(0.06, 0.42, 0);
    fpWoodShield.scale.set(0.82, 0.82, 0.82);
    fpWoodShield.visible = false;
    const fpIronShield = window.AE.buildShieldMesh ? window.AE.buildShieldMesh('iron', tex) : new THREE.Group();
    fpIronShield.position.set(0.09, -0.02, -0.25);
    fpIronShield.rotation.set(0.06, 0.42, 0);
    fpIronShield.scale.set(0.82, 0.82, 0.82);
    fpIronShield.visible = false;
    const fpShieldMeshes = { wood_shield: fpWoodShield, iron_shield: fpIronShield };
    for (const [shId, shTier] of [['bronze_shield', 'bronze'], ['obsidian_shield', 'obsidian'], ['steel_shield', 'steel']]) {
        const sm = window.AE.buildShieldMesh ? window.AE.buildShieldMesh(shTier, tex) : new THREE.Group();
        sm.position.set(0.09, -0.02, -0.25);
        sm.rotation.set(0.06, 0.42, 0);
        sm.scale.set(0.82, 0.82, 0.82);
        sm.visible = false;
        fpLeftArm.add(sm);
        fpShieldMeshes[shId] = sm;
    }
    fpLeftArm.add(fpSleeveL, fpCuffL, fpBracerL, fpStrapL, fpGloveL, fpHandL, fpOffhandTorch, fpWoodShield, fpIronShield);

    fpRig.add(fpRightArm, fpLeftArm);
    fpRig.visible = false;
    engine.fpCamera.add(fpRig);

    player.mesh = group;
    player.limbs = {
        legL, legR, armL, armR, torsoGroup, baldricGroup, headGroup, scarfPivot, hoodCowlGroup, plume, cloakLowerPivot,
        maskMeshes, armorMeshes, helmetMeshes, bootMeshes, hairTuftsGroup, packGroup, cloakMesh,
        spearMesh, bowMesh, axeMesh, pickMesh, daggerMesh, swordMesh, battleaxeMesh, maceMesh, halberdMesh, crossbowMesh,
        torchMesh, offhandTorchMesh, woodShieldMesh, ironShieldMesh, shieldMeshes,
        handTorchLight: tLight, heldBlockMesh, heldItemMesh
    };
    applyPlayerMask(player, player.selectedMask || 'none');
    if (MT) { MT.fixGroupUVs(group, 2.2); MT.fixGroupUVs(fpRig, 2.2); }
    player.fpRig = fpRig;
    player.fpLimbs = {
        fpRightArm, fpLeftArm, fpSpear, fpBow, fpAxe, fpPick,
        fpDagger, fpSword, fpBattleaxe, fpMace, fpHalberd, fpCrossbow,
        fpTorch, fpOffhandTorch, fpWoodShield, fpIronShield, fpShieldMeshes, fpHeldBlock, fpHeldItem
    };
    engine.camState.targetFocus.copy(player.pos);
}

function collidesVoxels3D(world, x, y, z, height, epsY = 0) {
    const minX = Math.floor(x - PLAYER_RADIUS);
    const maxX = Math.floor(x + PLAYER_RADIUS);
    const minY = Math.floor(y + epsY);
    const maxY = Math.floor(y + height - 0.02);
    const minZ = Math.floor(z - PLAYER_RADIUS);
    const maxZ = Math.floor(z + PLAYER_RADIUS);

    for (let bx = minX; bx <= maxX; bx++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
            for (let by = minY; by <= maxY; by++) {
                if (isSolidBlock(getVoxel(world, bx, by, bz))) return true;
            }
        }
    }
    return false;
}

function collides3D(world, x, y, z, height) {
    if (collidesVoxels3D(world, x, y, z, height, 0.02)) return true;
    const minX = Math.floor(x - PLAYER_RADIUS);
    const maxX = Math.floor(x + PLAYER_RADIUS);
    const minZ = Math.floor(z - PLAYER_RADIUS);
    const maxZ = Math.floor(z + PLAYER_RADIUS);
    for (let bx = minX; bx <= maxX; bx++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
            const prop = world.propGrid.get(`${bx},${bz}`);
            if (prop && prop.blocking && y >= prop.pos.y - 0.5 && y < prop.pos.y + 2.0) return true;
        }
    }
    return false;
}

function canStandUp(player, world) {
    return !collidesVoxels3D(world, player.pos.x, player.pos.y, player.pos.z, 1.66, 0.02);
}

function findStepFloorY(world, bx, curY, bz) {
    const prop = world.propGrid && world.propGrid.get(`${bx},${bz}`);
    if (prop && prop.blocking) return null;
    const tile = world.tiles && world.tiles.get(`${bx},${bz}`);
    if (tile && tile.biome && !tile.biome.walkable && !world.waterFrozen) return null;

    const startY = Math.min((window.AE.CHUNK_HEIGHT || 128) - 3, Math.floor(curY) + 1);
    const minY = Math.max(1, Math.floor(curY) - 2);
    for (let y = startY; y >= minY; y--) {
        if (isSolidBlock(getVoxel(world, bx, y - 1, bz)) &&
            !isSolidBlock(getVoxel(world, bx, y, bz)) &&
            !isSolidBlock(getVoxel(world, bx, y + 1, bz))) {
            return y;
        }
    }
    return null;
}

function computePath3D(world, startPos, goalPos, maxExpansions = 480) {
    const sx = Math.floor(startPos.x);
    const sy = Math.floor(startPos.y);
    const sz = Math.floor(startPos.z);
    const gx = Math.floor(goalPos.x);
    const gz = Math.floor(goalPos.z);

    if (sx === gx && sz === gz) return [];

    const keyOf = (x, y, z) => `${x},${y},${z}`;
    const startKey = keyOf(sx, sy, sz);
    const open = [{ x: sx, y: sy, z: sz, g: 0, f: Math.hypot(gx - sx, gz - sz), key: startKey }];
    const gScore = new Map([[startKey, 0]]);
    const cameFrom = new Map();
    const closed = new Set();

    let bestNode = open[0];
    let bestH = Math.hypot(gx - sx, gz - sz);

    const DIRS = [
        [1, 0, 1.0], [-1, 0, 1.0], [0, 1, 1.0], [0, -1, 1.0],
        [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]
    ];

    let expansions = 0;
    while (open.length > 0 && expansions < maxExpansions) {
        let bestIdx = 0;
        for (let i = 1; i < open.length; i++) {
            if (open[i].f < open[bestIdx].f) bestIdx = i;
        }
        const cur = open.splice(bestIdx, 1)[0];
        if (closed.has(cur.key)) continue;
        closed.add(cur.key);
        expansions++;

        const hCur = Math.hypot(gx - cur.x, gz - cur.z);
        if (hCur < bestH) { bestH = hCur; bestNode = cur; }
        if (cur.x === gx && cur.z === gz) { bestNode = cur; break; }

        for (let d = 0; d < DIRS.length; d++) {
            const dx = DIRS[d][0], dz = DIRS[d][1], baseCost = DIRS[d][2];
            const nx = cur.x + dx;
            const nz = cur.z + dz;
            const ny = findStepFloorY(world, nx, cur.y, nz);
            if (ny === null) continue;

            if (dx !== 0 && dz !== 0) {
                if (findStepFloorY(world, cur.x + dx, cur.y, cur.z) === null ||
                    findStepFloorY(world, cur.x, cur.y, cur.z + dz) === null) continue;
            }

            const nKey = keyOf(nx, ny, nz);
            if (closed.has(nKey)) continue;

            const isWet = isLiquidBlock(getVoxel(world, nx, ny, nz));
            const stepCost = baseCost + (ny > cur.y ? 0.35 : 0) + (isWet ? 1.2 : 0);
            const tentG = cur.g + stepCost;
            if (tentG < (gScore.get(nKey) ?? Infinity)) {
                gScore.set(nKey, tentG);
                cameFrom.set(nKey, cur);
                open.push({ x: nx, y: ny, z: nz, g: tentG, f: tentG + Math.hypot(gx - nx, gz - nz) * 1.15, key: nKey });
            }
        }
    }

    const path = [];
    let node = bestNode;
    while (node && node.key !== startKey) {
        path.push(new THREE.Vector3(node.x + 0.5, node.y, node.z + 0.5));
        node = cameFrom.get(node.key);
    }
    path.reverse();
    return path;
}

// Autonomous Dig / Staircase / Pillar / Bridge Execution when A* hits a cave wall, pit, or cliff!
function attemptAutoDigOrBridge(player, world, engine, particles) {
    if (!player.targetPos || player.autoClimbTimer > 0) return false;
    if (!window.AE.setVoxel || !window.AE.remeshChunkAndNeighbors) return false;
    player.autoClimbTimer = 0.36;

    const px = Math.floor(player.pos.x);
    const py = Math.floor(player.pos.y);
    const pz = Math.floor(player.pos.z);

    const dxRaw = player.targetPos.x - player.pos.x;
    const dzRaw = player.targetPos.z - player.pos.z;
    const distH = Math.hypot(dxRaw, dzRaw);
    const needUp = (player.targetPos.y > player.pos.y + 0.65);

    // Choose the immediate cardinal voxel cell in front of the player toward targetPos
    let stepX = 0, stepZ = 0;
    if (distH > 0.25) {
        if (Math.abs(dxRaw) >= Math.abs(dzRaw)) stepX = dxRaw > 0 ? 1 : -1;
        else stepZ = dzRaw > 0 ? 1 : -1;
    }
    const fx = px + stepX;
    const fz = pz + stepZ;

    const findBlockSlot = () => player.inventory.find(s => s &&
        s.count > 0 && window.AE.ITEMS && window.AE.ITEMS[s.id] && window.AE.ITEMS[s.id].placeBlock &&
        s.id !== 'workbench' && s.id !== 'furnace'
    );

    const mineVoxel = (mx, my, mz) => {
        if (my <= 0 || my >= (window.AE.CHUNK_HEIGHT || 128) - 2) return false;
        const b = getVoxel(world, mx, my, mz);
        const def = BLOCK_DEFS[b];
        if (!isSolidBlock(b) || !def || !def.mineable) return false;
        if (window.AE.isProtectedVoxel && window.AE.isProtectedVoxel(mx, my, mz, world)) return false;
        const pickTier = window.AE.getPlayerBestPickaxe ? window.AE.getPlayerBestPickaxe(player).tier : 1;
        if ((def.minTier || 0) > pickTier) return false;
        const res = window.AE.setVoxel(world, mx, my, mz, window.AE.BLOCK.AIR);
        if (!res) return false;
        window.AE.remeshChunkAndNeighbors(res.cx, res.cz, res.lx, res.lz, world, engine);
        if (def.drop && window.AE.addItem) window.AE.addItem(player, def.drop, 1, world._onInventoryChange);
        player.swingTimer = 0.22;
        if (particles) particles.spawnBurst(new THREE.Vector3(mx + 0.5, my + 0.5, mz + 0.5), def.color, 6);
        if (soundEngine.playMiningHit) soundEngine.playMiningHit(def.footstep === 'stone' ? 'stone' : 'dirt');
        else soundEngine.playTone(280, 0.1, 'triangle', 0.06);
        return true;
    };

    const placeVoxel = (bx, by, bz, slot) => {
        const bId = window.AE.BLOCK[window.AE.ITEMS[slot.id].placeBlock];
        if (!bId || by < 1 || by >= (window.AE.CHUNK_HEIGHT || 128) - 3) return false;
        const res = window.AE.setVoxel(world, bx, by, bz, bId);
        if (!res) return false;
        window.AE.remeshChunkAndNeighbors(res.cx, res.cz, res.lx, res.lz, world, engine);
        if (window.AE.consumeItem) window.AE.consumeItem(player, slot.id, 1, world._onInventoryChange);
        player.swingTimer = 0.22;
        if (particles) particles.spawnBurst(new THREE.Vector3(bx + 0.5, by + 0.5, bz + 0.5), 0x78818f, 5);
        if (soundEngine.playMiningHit) soundEngine.playMiningHit('stone');
        else soundEngine.playTone(340, 0.1, 'triangle', 0.06);
        return true;
    };

    const wallAtFeet = isSolidBlock(getVoxel(world, fx, py, fz));
    const wallAtHead = isSolidBlock(getVoxel(world, fx, py + 1, fz));
    const wallAbove  = isSolidBlock(getVoxel(world, fx, py + 2, fz));
    const ceilAbove  = isSolidBlock(getVoxel(world, px, py + 2, pz));

    // 1. If there is a pit or water gap directly ahead at (fx, py - 1, fz), bridge across it!
    if ((stepX !== 0 || stepZ !== 0) && !wallAtFeet && !wallAtHead && !isSolidBlock(getVoxel(world, fx, py - 1, fz))) {
        const slot = findBlockSlot();
        if (slot && placeVoxel(fx, py - 1, fz, slot)) return true;
    }

    // 2. If target is higher or wall is >= 2 blocks tall: carve upward staircase OR pillar-jump!
    if (needUp || (wallAtFeet && wallAtHead)) {
        // First clear ceiling above our head if needed for jumping/stair-climbing
        if (ceilAbove && mineVoxel(px, py + 2, pz)) return true;

        // If we want to climb straight up (e.g. trapped in a vertical shaft/hole) and have blocks, pillar-jump!
        const slot = findBlockSlot();
        if (slot && player.isGrounded && !ceilAbove && (needUp || (wallAtFeet && wallAtHead && !wallAbove))) {
            if (placeVoxel(px, py, pz, slot)) {
                player.pos.y = py + 1.05;
                player.velY = 3.2;
                player.isGrounded = false;
                return true;
            }
        }

        // Otherwise dig an upward staircase forward: clear (fx, py+2, fz) then (fx, py+1, fz)
        if (needUp) {
            if (wallAbove && mineVoxel(fx, py + 2, fz)) return true;
            if (wallAtHead && mineVoxel(fx, py + 1, fz)) return true;
            // If step-up block at (fx, py, fz) is solid, we can now step onto it! Otherwise mine horizontally.
            if (wallAtFeet && !isSolidBlock(getVoxel(world, fx, py + 1, fz)) && !isSolidBlock(getVoxel(world, fx, py + 2, fz))) {
                return true; // Ready to step up!
            }
        }
    }

    // 3. Carve a 2-block-high horizontal tunnel through obstructing blocks ahead
    if (wallAtHead && mineVoxel(fx, py + 1, fz)) return true;
    if (wallAtFeet && mineVoxel(fx, py, fz)) return true;
    if (ceilAbove && needUp && mineVoxel(px, py + 2, pz)) return true;

    return false;
}

function triggerJump(player) {
    if (!player.alive) return false;
    player.jumpBuffer = 0.14;
    return true;
}

function triggerDodgeRoll(player, world, keysPressed, camState, particles) {
    const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
    const enc = window.AE.getEncumbranceState ? window.AE.getEncumbranceState(player) : null;
    if (enc && !enc.canDodge) return false;
    const cost = Math.round(18 * (profMods && profMods.dodgeCostMult ? profMods.dodgeCostMult : 1.0) * (enc ? enc.dodgeCostMult : 1.0));
    if (!player.alive || player.dodgeCooldown > 0 || player.stamina < cost) return false;
    player.stamina -= cost;
    player.dodgeTimer = 0.28;
    player.dodgeCooldown = 0.85;
    if (profMods && profMods.postDodgeSpeedBonus) player.postDodgeBoostTimer = 2.0;
    if (window.AE.recordProfEvent) window.AE.recordProfEvent(player, 'dodges', 1, window.AE.showToast);
    if (world && canStandUp(player, world)) player.isCrouching = false;

    const refYaw = camState.mode === 'fp' ? camState.fpYaw : camState.angle;
    let f = 0, r = 0;
    if (keysPressed['KeyW'] || keysPressed['ArrowUp']) f += 1;
    if (keysPressed['KeyS'] || keysPressed['ArrowDown']) f -= 1;
    if (keysPressed['KeyD'] || keysPressed['ArrowRight']) r += 1;
    if (keysPressed['KeyA'] || keysPressed['ArrowLeft']) r -= 1;

    if (f !== 0 || r !== 0) {
        _camFwd.set(-Math.sin(refYaw), 0, -Math.cos(refYaw));
        _camRgt.set(Math.cos(refYaw), 0, -Math.sin(refYaw));
        player.dodgeDir.set(0, 0, 0).addScaledVector(_camFwd, f).addScaledVector(_camRgt, r).normalize();
    } else {
        player.dodgeDir.set(Math.sin(player.facing), 0, Math.cos(player.facing)).normalize();
    }
    if (particles) particles.spawnBurst(player.pos, 0xa8a29e, 6, { gravity: 4.0, upVel: 1.0 });
    soundEngine.playTone(170, 0.14, 'triangle', 0.06);
    return true;
}

function updatePlayerMovement(dt, player, world, engine, particles, keysPressed, getTileAt, isWalkable, onDamagePlayerCb, showToast) {
    const enc = window.AE.getEncumbranceState ? window.AE.getEncumbranceState(player) : null;
    player.encumbrance = enc;
    if (player.dodgeCooldown > 0) player.dodgeCooldown -= dt;
    if (player.crossbowCooldown > 0) player.crossbowCooldown = Math.max(0, player.crossbowCooldown - dt);
    if (player.postDodgeBoostTimer > 0) player.postDodgeBoostTimer = Math.max(0, player.postDodgeBoostTimer - dt);
    if (player.actionCooldown > 0) player.actionCooldown -= dt;
    if (player.trackerTimer > 0) player.trackerTimer = Math.max(0, player.trackerTimer - dt);
    if (player.swingTimer > 0) player.swingTimer = Math.max(0, player.swingTimer - dt);
    if (player.autoClimbTimer > 0) player.autoClimbTimer = Math.max(0, player.autoClimbTimer - dt);

    const feetInWater  = isLiquidBlock(getVoxel(world, player.pos.x, player.pos.y + 0.25, player.pos.z));
    const chestInWater = isLiquidBlock(getVoxel(world, player.pos.x, player.pos.y + 0.82, player.pos.z));
    const headInWater  = isLiquidBlock(getVoxel(world, player.pos.x, player.pos.y + 1.32, player.pos.z));
    const inWater = feetInWater || chestInWater;
    player.isSwimming = !player.onRaft && (chestInWater || (feetInWater && !player.isGrounded));
    if (player.isSwimming) player.isCrouching = false;
    const nextUW = Boolean(headInWater && !player.onRaft);
    if (nextUW !== Boolean(player._wasHeadUnderwater) && window.AE.soundEngine && window.AE.soundEngine.playWaterPlunge) {
        window.AE.soundEngine.playWaterPlunge(nextUW);
    }
    player._wasHeadUnderwater = nextUW;
    player.headUnderwater = nextUW;
    if (window.AE.soundEngine && window.AE.soundEngine.updateWaterAudio) {
        const horizSpeed = Math.hypot(player.velX || 0, player.velZ || 0);
        window.AE.soundEngine.updateWaterAudio(dt, player.headUnderwater, player.isSwimming, horizSpeed > 0.4 || Boolean(keysPressed['KeyW'] || keysPressed['KeyA'] || keysPressed['KeyS'] || keysPressed['KeyD']));
    }
    // Underwater oxygen drain, rising breath bubbles & rapid recovery on surfacing (no sunken loot)
    if (player.headUnderwater) {
        const oxyRate = (player.buffs && player.buffs.calm > 0) ? 3.75 : 7.5;
        player.oxygen = Math.max(0, (player.oxygen ?? 100) - oxyRate * dt);
        player.bubbleTimer = (player.bubbleTimer || 0) - dt;
        if (player.bubbleTimer <= 0 && particles && particles.spawnAmbientMote) {
            player.bubbleTimer = 0.26 + Math.random() * 0.24;
            const bx = player.pos.x + Math.sin(player.facing) * 0.22 + (Math.random() - 0.5) * 0.16;
            const bz = player.pos.z + Math.cos(player.facing) * 0.22 + (Math.random() - 0.5) * 0.16;
            particles.spawnAmbientMote(new THREE.Vector3(bx, player.pos.y + 1.28, bz), 0xdcf4ff, 1.35, 1.15, 0.55);
        }
        if (player.oxygen <= 0) {
            player.hp = Math.max(0, player.hp - 7.0 * dt);
            player.drownToastTimer = (player.drownToastTimer || 0) - dt;
            if (player.drownToastTimer <= 0) {
                player.drownToastTimer = 1.6;
                if (showToast) showToast('Out of air! Press Space to surface.');
            }
        }
    } else {
        player.oxygen = Math.min(player.maxOxygen || 100, (player.oxygen ?? 100) + 38.0 * dt);
    }
    const pHeight = player.isSwimming ? 1.15 : (player.isCrouching ? 1.22 : 1.66);

    _moveVec.set(0, 0, 0);

    if (player.dodgeTimer > 0) {
        player.dodgeTimer = Math.max(0, player.dodgeTimer - dt);
        _moveVec.copy(player.dodgeDir);
    } else {
        let forward = 0, right = 0;
        if (keysPressed['KeyW'] || keysPressed['ArrowUp']) forward += 1;
        if (keysPressed['KeyS'] || keysPressed['ArrowDown']) forward -= 1;
        if (keysPressed['KeyD'] || keysPressed['ArrowRight']) right += 1;
        if (keysPressed['KeyA'] || keysPressed['ArrowLeft']) right -= 1;

        if (forward !== 0 || right !== 0) {
            player.targetPos = null;
            player.path.length = 0;
            player.stallTimer = 0;
            engine.targetMarker.visible = false;
            const refYaw = engine.camState.mode === 'fp' ? engine.camState.fpYaw : engine.camState.angle;
            _camFwd.set(-Math.sin(refYaw), 0, -Math.cos(refYaw)).normalize();
            _camRgt.set(Math.cos(refYaw), 0, -Math.sin(refYaw)).normalize();
            _moveVec.addScaledVector(_camFwd, forward).addScaledVector(_camRgt, right).normalize();
        } else if (player.path && player.path.length > 0) {
            const nextWp = player.path[0];
            _toTgt.subVectors(nextWp, player.pos);
            _toTgt.y = 0;
            if (_toTgt.length() > 0.28) {
                _moveVec.copy(_toTgt).normalize();
            } else {
                player.path.shift();
                if (player.path.length === 0 && player.targetPos) {
                    const remH = Math.hypot(player.targetPos.x - player.pos.x, player.targetPos.z - player.pos.z);
                    const remV = Math.abs(player.targetPos.y - player.pos.y);
                    if (remH > 1.35 || remV > 1.2) {
                        const nextSeg = computePath3D(world, player.pos, player.targetPos);
                        const lastPt = nextSeg.length > 0 ? nextSeg[nextSeg.length - 1] : null;
                        const madeProgress = lastPt && Math.hypot(lastPt.x - player.pos.x, lastPt.z - player.pos.z) > 0.85;
                        if (madeProgress) {
                            player.path = nextSeg;
                        } else {
                            // Partial-path wall stall! Actively dig tunnel / staircase or pillar/bridge out!
                            attemptAutoDigOrBridge(player, world, engine, particles);
                        }
                    } else {
                        player.targetPos = null;
                        engine.targetMarker.visible = false;
                    }
                }
            }
        } else if (player.targetPos) {
            const remH = Math.hypot(player.targetPos.x - player.pos.x, player.targetPos.z - player.pos.z);
            const remV = Math.abs(player.targetPos.y - player.pos.y);
            if (remH <= 1.15 && remV <= 1.2) {
                player.targetPos = null;
                engine.targetMarker.visible = false;
            } else {
                const computed = computePath3D(world, player.pos, player.targetPos);
                const lastPt = computed.length > 0 ? computed[computed.length - 1] : null;
                const madeProgress = lastPt && Math.hypot(lastPt.x - player.pos.x, lastPt.z - player.pos.z) > 0.85;
                if (madeProgress) {
                    player.path = computed;
                } else {
                    // Trapped in a cave, hole, or facing a wall/cliff! Actively dig/pillar/bridge!
                    _toTgt.subVectors(player.targetPos, player.pos);
                    _toTgt.y = 0;
                    if (_toTgt.length() > 0.35) _moveVec.copy(_toTgt).normalize();
                    attemptAutoDigOrBridge(player, world, engine, particles);
                }
            }
        }
    }

    // Jump & Swimming Buoyancy
    if (player.jumpBuffer > 0) player.jumpBuffer = Math.max(0, player.jumpBuffer - dt);
    if (player.isGrounded) player.coyoteTimer = 0.13;
    else player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);

    const swimUp = inWater && (keysPressed['Space'] || player.jumpBuffer > 0);
    const swimDown = player.isSwimming && (keysPressed['KeyC'] || keysPressed['ControlLeft']);
    if (swimUp) {
        // Give a crisp shore-exit boost when swimming up at the surface next to a bank
        player.velY = (!headInWater && feetInWater) ? 6.0 : 4.2;
        player.isGrounded = false;
        player.jumpBuffer = 0;
    } else if (swimDown) {
        player.velY = THREE.MathUtils.lerp(player.velY, -3.4, Math.min(1, dt * 8));
        player.isGrounded = false;
    } else if (player.jumpBuffer > 0 && player.coyoteTimer > 0 && player.stamina >= 8 && (!enc || enc.canJump)) {
        const jumpHeight = canStandUp(player, world) ? 1.66 : pHeight;
        if (!collidesVoxels3D(world, player.pos.x, player.pos.y + 0.35, player.pos.z, jumpHeight)) {
            player.velY = 8.8;
            player.isGrounded = false;
            player.coyoteTimer = 0;
            player.jumpBuffer = 0;
            if (canStandUp(player, world)) player.isCrouching = false;
            player.stamina = Math.max(0, player.stamina - 8);
            player.fallStartY = player.pos.y;
            soundEngine.playTone(230, 0.11, 'triangle', 0.05);
            particles.spawnBurst(player.pos, 0xa8a29e, 4, { gravity: 5, upVel: 0.9, spread: 1.4 });
        }
    }

    const wantsSprint = (keysPressed['ShiftLeft'] || keysPressed['ShiftRight']) && player.stamina > 5 && !player.isCrouching && !player.bowCharging && !(player.fracture > 0) && (!enc || enc.canSprint);
    player.isSprinting = wantsSprint && _moveVec.lengthSq() > 0.01 && player.dodgeTimer <= 0;

    if (_moveVec.lengthSq() > 0.01) {
        const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
        const armorStats = window.AE.getPlayerArmorStats ? window.AE.getPlayerArmorStats(player) : null;
        let speed = player.onRaft ? 6.4 : (player.isSwimming ? 3.2 : (inWater ? 3.0 : 4.4));
        if (player.dodgeTimer > 0) {
            speed = 9.2 * (1 + (armorStats && armorStats.dodgeBonus ? armorStats.dodgeBonus : 0));
        } else if (player.isSprinting) {
            speed = player.isSwimming ? 4.6 : (inWater ? 4.0 : 6.6);
        } else if (player.isCrouching || player.bowCharging) {
            speed = 2.3 * (1 + (profMods && profMods.crouchSpeedBonus ? profMods.crouchSpeedBonus : 0));
        }
        const moveBoost = 1 + (profMods ? (profMods.moveSpeedBonus || 0) : 0)
            + (player.postDodgeBoostTimer > 0 && profMods ? (profMods.postDodgeSpeedBonus || 0) : 0)
            + (armorStats ? (armorStats.speedBonus || 0) : 0);
        if (player.dodgeTimer <= 0 && !player.onRaft) speed *= moveBoost * (enc ? enc.moveMult : 1.0);
        if ((player.fracture || 0) > 0) speed *= 0.62;

        const stepDist = speed * dt;
        const dx = _moveVec.x * stepDist;
        const dz = _moveVec.z * stepDist;
        let moved = false;
        let steppedThisFrame = false;

        if (Math.abs(dx) > 1e-5) {
            if (!collides3D(world, player.pos.x + dx, player.pos.y, player.pos.z, pHeight)) {
                player.pos.x += dx;
                moved = true;
            } else if (player.isGrounded && !steppedThisFrame && !collides3D(world, player.pos.x + dx, player.pos.y + 1.01, player.pos.z, pHeight)) {
                player.pos.x += dx;
                player.pos.y = Math.floor(player.pos.y + 1.01);
                steppedThisFrame = true;
                moved = true;
            }
        }
        if (Math.abs(dz) > 1e-5) {
            if (!collides3D(world, player.pos.x, player.pos.y, player.pos.z + dz, pHeight)) {
                player.pos.z += dz;
                moved = true;
            } else if (player.isGrounded && !steppedThisFrame && !collides3D(world, player.pos.x, player.pos.y + 1.01, player.pos.z + dz, pHeight)) {
                player.pos.z += dz;
                player.pos.y = Math.floor(player.pos.y + 1.01);
                steppedThisFrame = true;
                moved = true;
            }
        }

        if (moved) {
            player.stallTimer = 0;
            player.distanceTraveled += stepDist;
            if (window.AE.recordProfEvent && Math.floor(player.distanceTraveled / 50) > Math.floor((player.distanceTraveled - stepDist) / 50)) {
                window.AE.recordProfEvent(player, 'distanceTraveled', player.distanceTraveled, showToast);
            }
            if (engine.camState.mode !== 'fp') {
                player.facing = Math.atan2(_moveVec.x, _moveVec.z);
                player.mesh.rotation.y = player.facing;
            }
            if (player.isGrounded && !player.isSwimming) {
                player.walkPhase += dt * (player.isSprinting ? 14 : (player.isCrouching ? 6 : 9.5));
                player.stepAccum += stepDist;
                const curT = getTileAt(player.pos.x, player.pos.z);
                if (curT) world.codex.biomes.add(curT.biome.name);
                if (player.stepAccum > (player.isCrouching ? 1.55 : 1.12)) {
                    player.stepAccum = 0;
                    const belowId = getVoxel(world, player.pos.x, player.pos.y - 0.15, player.pos.z);
                    const surf = inWater ? 'water' : ((BLOCK_DEFS[belowId] && BLOCK_DEFS[belowId].footstep) || 'grass');
                    soundEngine.playFootstep(surf);
                    if ((surf === 'snow' || surf === 'mud') && window.AE.spawnTrackDecal) {
                        window.AE.spawnTrackDecal(player.pos, surf === 'snow' ? 'footprint_snow' : 'footprint_mud', player.facing, engine);
                    }
                    if (inWater) particles.spawnBurst(player.pos, 0x8bc7e8, 3, { gravity: 5, upVel: 1.1, spread: 1.2 });
                }
            }
            if (player.isSwimming) {
                player.swimPhase += dt * (player.isSprinting ? 10.5 : 7.2);
                const sp = player.swimPhase;
                // Freestyle / breaststroke arm sweeps & flutter kick
                player.limbs.armL.rotation.x = -2.05 + Math.sin(sp) * 0.75;
                player.limbs.armR.rotation.x = -2.05 - Math.sin(sp) * 0.75;
                player.limbs.armL.rotation.z = 0.28 + Math.cos(sp) * 0.18;
                player.limbs.armR.rotation.z = -0.28 - Math.cos(sp) * 0.18;
                player.limbs.legL.rotation.x = Math.sin(sp * 1.6) * 0.52;
                player.limbs.legR.rotation.x = -Math.sin(sp * 1.6) * 0.52;
                // First-person underwater pitch steering when moving forward
                if (engine.camState && engine.camState.mode === 'fp' && !swimUp && !swimDown && headInWater) {
                    player.velY = THREE.MathUtils.lerp(player.velY, Math.sin(engine.camState.fpPitch) * 3.4, Math.min(1, dt * 6));
                }
            } else {
                const swing = player.isGrounded ? Math.sin(player.walkPhase) * (player.isCrouching ? 0.32 : 0.56) : 0.38;
                player.limbs.legL.rotation.x = swing;
                player.limbs.legR.rotation.x = -swing;
                player.limbs.armL.rotation.x = -swing * 0.7;
                player.limbs.armR.rotation.x = swing * 0.7;
                player.limbs.armL.rotation.z = 0.082;
                player.limbs.armR.rotation.z = -0.082;
            }
        } else if (player.targetPos) {
            player.stallTimer += dt;
            if (player.stallTimer > 0.25) {
                player.path.length = 0;
                attemptAutoDigOrBridge(player, world, engine, particles);
                player.stallTimer = 0;
            }
        }

        const mvProf = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
        const mvArmor = window.AE.getPlayerArmorStats ? window.AE.getPlayerArmorStats(player) : null;
        const fatVal = player.fatigue || 0;
        const fatRegenMult = fatVal >= 85 ? 0.45 : (fatVal >= 65 ? 0.72 : 1.0);
        const fatSprintMult = fatVal >= 85 ? 1.35 : (fatVal >= 65 ? 1.15 : 1.0);
        const sprintDrain = 14 * (mvProf && mvProf.sprintDrainMult ? mvProf.sprintDrainMult : 1.0) * (enc ? enc.sprintDrainMult : 1.0) * fatSprintMult;
        const stamBonus = (1 + (mvArmor ? (mvArmor.stamRegenBonus || 0) : 0) + (mvProf ? (mvProf.moveStamRegenBonus || 0) : 0)) * (enc ? enc.stamRegenMult : 1.0) * fatRegenMult;
        if (player.isSprinting) player.stamina = Math.max(0, player.stamina - sprintDrain * dt);
        else if (player.dodgeTimer <= 0 && player.isGrounded) player.stamina = Math.min(player.maxStamina, player.stamina + 6.5 * stamBonus * dt);
    } else {
        if (player.isSwimming) {
            // Gentle treading-water idle animation
            player.swimPhase += dt * 4.2;
            const tp = player.swimPhase;
            player.limbs.armL.rotation.x = -0.45 + Math.sin(tp) * 0.22;
            player.limbs.armR.rotation.x = -0.45 - Math.sin(tp) * 0.22;
            player.limbs.armL.rotation.z = 0.38 + Math.cos(tp) * 0.16;
            player.limbs.armR.rotation.z = -0.38 - Math.cos(tp) * 0.16;
            player.limbs.legL.rotation.x = Math.sin(tp * 1.3) * 0.28;
            player.limbs.legR.rotation.x = -Math.sin(tp * 1.3) * 0.28;
            player.stamina = Math.min(player.maxStamina, player.stamina + 5.0 * dt);
        } else {
            player.limbs.legL.rotation.x = 0;
            player.limbs.legR.rotation.x = 0;
            player.limbs.armL.rotation.x = 0;
            player.limbs.armR.rotation.x = 0;
            player.limbs.armL.rotation.z = 0.082;
            player.limbs.armR.rotation.z = -0.082;
            const idleArmor = window.AE.getPlayerArmorStats ? window.AE.getPlayerArmorStats(player) : null;
            const idleFatVal = player.fatigue || 0;
            const idleFatMult = idleFatVal >= 85 ? 0.45 : (idleFatVal >= 65 ? 0.72 : 1.0);
            const idleStamMult = (1 + (idleArmor ? (idleArmor.stamRegenBonus || 0) : 0)) * (enc ? enc.stamRegenMult : 1.0) * idleFatMult;
            if (player.isGrounded) player.stamina = Math.min(player.maxStamina, player.stamina + 13.5 * idleStamMult * dt);
        }
    }

    // Climbable Mine Ladder Check (W/Space climbs up, S/C descends safely, zero fall damage!)
    const onLadder = Boolean(world.structures && world.structures.some(s =>
        s.type === 'mine_ladder' &&
        Math.hypot(s.pos.x - player.pos.x, s.pos.z - player.pos.z) < 0.82 &&
        player.pos.y >= s.height - 0.35 && player.pos.y <= s.height + 1.18
    ));
    if (onLadder) {
        const climbUp = keysPressed['KeyW'] || keysPressed['ArrowUp'] || keysPressed['Space'];
        const climbDown = keysPressed['KeyS'] || keysPressed['ArrowDown'] || keysPressed['KeyC'] || keysPressed['ControlLeft'];
        if (climbUp) {
            player.velY = 4.6;
        } else if (climbDown) {
            player.velY = -3.8;
        } else {
            player.velY = 0;
        }
        player.fallStartY = player.pos.y;
        player.isGrounded = false;
        if ((climbUp || climbDown) && Math.random() < dt * 4.5 && soundEngine && soundEngine.playFootstep) {
            soundEngine.playFootstep('wood');
        }
    } else {
        // Sub-stepped Vertical 3D Voxel Gravity, Natural Swimming Buoyancy & Landing
        if (player.isSwimming) {
            if (!swimUp && !swimDown) {
                const sinkOff = enc ? (enc.buoyancyOffset + enc.armorSinkOffset) : 0;
                if (headInWater) {
                    // Mild natural buoyancy lifts you gently unless weighed down by pack/plate
                    player.velY = THREE.MathUtils.lerp(player.velY, 0.45 + sinkOff, Math.min(1, dt * 3.5));
                } else {
                    // Float at waterline or sink if heavily burdened / wearing metal armor
                    player.velY = THREE.MathUtils.lerp(player.velY, Math.sin(player.swimPhase * 0.9) * 0.25 + sinkOff, Math.min(1, dt * 6.0));
                }
            }
            player.velY = THREE.MathUtils.clamp(player.velY, -4.0, 6.4);
            player.fallStartY = player.pos.y;
            // Spawn expanding water ripples & droplets around swimming player
            player.swimRippleAccum = (player.swimRippleAccum || 0) + dt * (_moveVec.lengthSq() > 0.01 ? 3.2 : 1.1);
            if (player.swimRippleAccum >= 1.0 && particles) {
                player.swimRippleAccum = 0;
                const surfY = Math.floor(player.pos.y + 0.85) + 0.88;
                if (particles.spawnRainRipple) {
                    particles.spawnRainRipple(player.pos.x + (Math.random() - 0.5) * 0.45, surfY, player.pos.z + (Math.random() - 0.5) * 0.45, true);
                }
                if (_moveVec.lengthSq() > 0.01) {
                    particles.spawnBurst(new THREE.Vector3(player.pos.x, surfY, player.pos.z), 0x9ad3f0, 2, { gravity: 5.5, upVel: 0.9, spread: 1.1, size: 0.65 });
                }
            }
        } else {
            const grav = inWater ? -8.5 : -23.0;
            player.velY = Math.max(inWater ? -3.4 : -28.0, player.velY + grav * dt);
        }
    }
    const totalDy = player.velY * dt;
    const subSteps = Math.max(1, Math.ceil(Math.abs(totalDy) / 0.35));
    const stepDy = totalDy / subSteps;

    for (let s = 0; s < subSteps; s++) {
        const nextY = player.pos.y + stepDy;
        if (player.velY > 0) {
            if (collidesVoxels3D(world, player.pos.x, nextY, player.pos.z, pHeight)) {
                player.velY = 0;
                player.isGrounded = false;
                break;
            } else {
                player.pos.y = nextY;
                if (player.pos.y > player.fallStartY) player.fallStartY = player.pos.y;
                player.isGrounded = false;
            }
        } else {
            if (collidesVoxels3D(world, player.pos.x, nextY, player.pos.z, pHeight)) {
                const landedY = Math.floor(nextY) + 1;
                const fallDist = player.fallStartY - landedY;
                player.pos.y = landedY;
                player.velY = 0;
                if (!player.isGrounded && !inWater && fallDist > 5.2) {
                    const fallArmor = window.AE.getPlayerArmorStats ? window.AE.getPlayerArmorStats(player) : null;
                    const fallScale = Math.max(0.25, 1 - (fallArmor ? (fallArmor.fallResist || 0) : 0));
                    const fallDmg = Math.max(1, Math.round(Math.min(68, (fallDist - 4.5) * 9.0) * fallScale * (enc ? enc.fallDamageMult : 1.0)));
                    soundEngine.playTone(95, 0.18, 'sawtooth', 0.12);
                    if (window.AE.applyFallInjuryCheck) window.AE.applyFallInjuryCheck(player, fallDist, showToast);
                    if (onDamagePlayerCb) onDamagePlayerCb(fallDmg, `Hard landing (-${fallDmg} HP).`);
                }
                player.isGrounded = true;
                player.fallStartY = player.pos.y;
                break;
            } else {
                if (player.isGrounded) player.fallStartY = player.pos.y;
                player.pos.y = nextY;
                player.isGrounded = false;
            }
        }
    }

    if (player.pos.y < 1.0) { player.pos.y = 1.0; player.velY = 0; player.isGrounded = true; }

    if (player.onRaft) {
        const seaY = window.AE.WATER_Y || 32;
        // Wind-assisted ocean sailing!
        const windBoost = Math.min(2.2, (world.windSpeed || 6) * 0.06);
        const rx = player.pos.x + Math.cos(world.windAngle) * windBoost * dt * 0.25;
        const rz = player.pos.z + Math.sin(world.windAngle) * windBoost * dt * 0.25;
        if (isLiquidBlock(getVoxel(world, rx, seaY - 1, rz))) { player.pos.x = rx; player.pos.z = rz; }
        player.pos.y = seaY + 0.28;
        player.velY = 0;
        player.isGrounded = true;
        player.onRaft.pos.set(player.pos.x, seaY, player.pos.z);
        player.onRaft.mesh.position.set(player.pos.x, seaY, player.pos.z);
        player.onRaft.mesh.rotation.y = player.facing;
    }

    const walkBob = (player.isGrounded && _moveVec.lengthSq() > 0.01) ? Math.abs(Math.sin(player.walkPhase)) * 0.055 : 0;
    player.mesh.position.set(player.pos.x, player.pos.y + walkBob, player.pos.z);

    if (player.dodgeTimer > 0) {
        const p = 1 - (player.dodgeTimer / 0.28);
        player.mesh.rotation.x = Math.sin(p * Math.PI) * 0.85;
        player.mesh.scale.y = 0.72;
    } else {
        const targetSwimTilt = player.isSwimming ? (_moveVec.lengthSq() > 0.01 ? 0.92 : 0.22) : 0;
        player.swimTilt = THREE.MathUtils.lerp(player.swimTilt || 0, targetSwimTilt, Math.min(1, dt * 8.5));
        player.mesh.rotation.x = player.swimTilt;
        player.mesh.scale.y = player.isCrouching && !player.isSwimming ? 0.82 : 1.0;
    }

    if (player.fpLimbs && player.fpLimbs.fpLeftArm) {
        const anyShieldVis = player.fpLimbs.fpShieldMeshes
            ? Object.values(player.fpLimbs.fpShieldMeshes).some(m => m && m.visible)
            : Boolean((player.fpLimbs.fpWoodShield && player.fpLimbs.fpWoodShield.visible) || (player.fpLimbs.fpIronShield && player.fpLimbs.fpIronShield.visible));
        const hasOffhandVis = Boolean(
            (player.fpLimbs.fpOffhandTorch && player.fpLimbs.fpOffhandTorch.visible) ||
            anyShieldVis ||
            player.bowCharging
        );
        player.fpLimbs.fpLeftArm.visible = hasOffhandVis;
    }
    if (player.swingTimer > 0) {
        const s = Math.sin((player.swingTimer / 0.24) * Math.PI);
        player.limbs.armR.rotation.x = -1.65 * s;
        if (player.fpLimbs.fpRightArm) {
            player.fpLimbs.fpRightArm.rotation.x = 0.06 - 0.85 * s;
            player.fpLimbs.fpRightArm.position.z = -0.46 - 0.16 * s;
        }
    } else if (player.bowCharging) {
        player.limbs.armR.rotation.x = -1.35;
        if (player.fpLimbs.fpRightArm) {
            player.fpLimbs.fpRightArm.rotation.x = 0.06 + 0.12 * player.bowCharge;
            player.fpLimbs.fpRightArm.position.z = -0.46 + 0.14 * player.bowCharge;
        }
    } else if (player.fpLimbs.fpRightArm) {
        player.fpLimbs.fpRightArm.rotation.x = 0.06;
        player.fpLimbs.fpRightArm.position.z = -0.46;
        player.fpLimbs.fpRightArm.position.y = -0.35 + (player.isGrounded && _moveVec.lengthSq() > 0.01 ? Math.sin(player.walkPhase * 2) * 0.014 : 0);
        if (player.fpLimbs.fpLeftArm && !player.isBlocking) {
            player.fpLimbs.fpLeftArm.position.y = -0.38 - (player.isGrounded && _moveVec.lengthSq() > 0.01 ? Math.sin(player.walkPhase * 2) * 0.012 : 0);
        }
    }

    // Secondary Character Motion & Idle Life (breathing, head micro-turn, scarf/plume/cloak wind & stride sway)
    const secT = (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()) * 0.001;
    const isMovingNow = _moveVec.lengthSq() > 0.01;
    const windMag = Math.min(1.5, (world.windSpeed || 5) / 16);
    if (player.limbs.torsoGroup) {
        player.limbs.torsoGroup.scale.y = 1.0 + Math.sin(secT * (player.isSprinting ? 5.2 : 2.1)) * (isMovingNow ? 0.008 : 0.013);
    }
    if (player.limbs.headGroup) {
        player.limbs.headGroup.position.y = 1.285 + Math.sin(secT * 2.1) * 0.007;
        const targetHeadYaw = isMovingNow ? 0 : Math.sin(secT * 0.65) * 0.09;
        player.limbs.headGroup.rotation.y += (targetHeadYaw - player.limbs.headGroup.rotation.y) * Math.min(1, dt * 4.5);
    }
    if (player.limbs.scarfPivot) {
        const strideSway = isMovingNow ? Math.sin(player.walkPhase) * (player.isSprinting ? 0.22 : 0.12) : 0;
        const windFlutter = Math.sin(secT * (3.2 + windMag * 2.2)) * (0.06 + windMag * 0.12);
        player.limbs.scarfPivot.rotation.x = -(isMovingNow ? (player.isSprinting ? 0.24 : 0.11) : 0.02) + windFlutter * 0.5;
        player.limbs.scarfPivot.rotation.z = strideSway + windFlutter;
    }
    if (player.limbs.plume) {
        player.limbs.plume.rotation.z = -0.22 + Math.sin(secT * (3.8 + windMag * 2.5) + 0.8) * (0.05 + windMag * 0.09) + (isMovingNow ? Math.sin(player.walkPhase) * 0.07 : 0);
    }
    if (player.limbs.cloakLowerPivot && player.limbs.cloakMesh && player.limbs.cloakMesh.visible) {
        const billow = (isMovingNow ? (player.isSprinting ? 0.34 : 0.16) : 0.03) + windMag * 0.14;
        player.limbs.cloakLowerPivot.rotation.x = billow + Math.sin(secT * (2.8 + windMag * 2.0)) * (0.04 + windMag * 0.06);
    }
    // Third-person active Shield Block stance on armL
    if (player.isBlocking && player.limbs.armL) {
        player.limbs.armL.rotation.x = -1.12;
        player.limbs.armL.rotation.z = -0.32;
    }

    if (world.ambientTemp <= 2 && !player.headUnderwater && Math.random() < 0.06) {
        _breath.set(player.pos.x + Math.sin(player.facing) * 0.25, player.pos.y + 1.18, player.pos.z + Math.cos(player.facing) * 0.25);
        particles.spawnAmbientMote(_breath, 0xe6f2fa, 0.25, 0.9, 0.75);
    }

    if (world.waypoint && Math.hypot(player.pos.x - world.waypoint.x, player.pos.z - world.waypoint.z) < 2.0) {
        world.waypoint = null;
        engine.waypointBeacon.visible = false;
        showToast('Arrived at charted waypoint.');
    }
}

function updatePlayerPhysiology(dt, player, world, hasItem, triggerDeath) {
    const coldStress = Math.max(0, 12 - world.ambientTemp) * 0.005;
    const exertion = player.isSprinting ? 1.55 : 1.0;

    if (player.buffs && player.buffs.satiated > 0) {
        player.buffs.satiated = Math.max(0, player.buffs.satiated - dt);
    } else {
        player.hunger = Math.max(0, player.hunger - (0.085 * exertion + coldStress) * dt);
    }
    player.thirst = Math.max(0, player.thirst - (0.125 * exertion) * dt);

    const physArmor = window.AE.getPlayerArmorStats ? window.AE.getPlayerArmorStats(player) : null;
    const physProf = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;

    // Hardcore Bleeding Wounds (stop with Yarrow Herbal Poultice!)
    if (player.bleeding > 0) {
        const bleedRecovery = 1 / Math.max(0.35, 1 - (physArmor ? (physArmor.bleedResist || 0) : 0));
        const bleedDmgScale = Math.max(0.35, (1 - (physArmor ? (physArmor.bleedResist || 0) : 0)) * (physProf && physProf.statusResistMult ? physProf.statusResistMult : 1.0));
        player.bleeding = Math.max(0, player.bleeding - dt * bleedRecovery);
        player.hp -= 2.3 * bleedDmgScale * dt;
        if (world._particles && Math.random() < dt * 2.5) {
            world._particles.spawnAmbientMote(player.pos, 0xb91c1c, 0.2, 0.7, 0.7);
        }
    }

    // Hardcore Per-Stack Food Spoilage (scaled by ambient temp, cellars & clay crocks)
    updateInventorySpoilage(dt, player, world, physProf);

    // Hardcore Fatigue / Sleep Deprivation (builds while awake; faster at night, cold, or sprinting)
    const isNight = world.timeOfDay < 5.5 || world.timeOfDay >= 21.0;
    const fatigueRate = 0.055 * (player.isSprinting ? 1.45 : 1.0) * (isNight ? 1.25 : 1.0) * (player.wetness > 0.5 || world.ambientTemp < 2 ? 1.2 : 1.0);
    player.fatigue = Math.min(100, (player.fatigue || 0) + fatigueRate * dt);
    if (player.fatigue >= 98) {
        player.stamina = Math.max(0, player.stamina - 4.0 * dt);
        player._exhaustWarnTimer = (player._exhaustWarnTimer || 0) - dt;
        if (player._exhaustWarnTimer <= 0) {
            player._exhaustWarnTimer = 25;
            if (window.AE.showToast) window.AE.showToast('Severely Exhausted! Sleep in a Shelter or Camp Bed to recover.');
        }
    }

    let nearFire = false, inShelter = false, nearThermal = false;
    for (const s of world.structures) {
        const d = player.pos.distanceTo(s.pos);
        if ((s.type === 'campfire' || s.type === 'bloomery') && d < 5.2) nearFire = true;
        if (s.type === 'shelter' && d < 3.8) inShelter = true;
    }
    if (Array.isArray(world.firepits)) {
        for (const fp of world.firepits) {
            if ((fp.state === 'lit' || fp.state === 'embers') && Math.hypot(player.pos.x - (fp.wx + 0.5), player.pos.z - (fp.wz + 0.5)) < 5.5) {
                nearFire = true;
                break;
            }
        }
    }
    for (const poi of world.pois.values()) {
        if (poi.type === 'thermal_spring' && Math.hypot(player.pos.x - poi.wx, player.pos.z - poi.wz) < 4.5) nearThermal = true;
    }

    const inWater = isLiquidBlock(getVoxel(world, player.pos.x, player.pos.y + 0.3, player.pos.z));
    if (inWater) player.wetness = Math.min(1, player.wetness + 0.35 * dt);
    else if (nearFire || nearThermal || hasItem('torch')) player.wetness = Math.max(0, player.wetness - 0.24 * dt);
    else if (!world.isUnderground && world.weather.precip > 0 && !inShelter) player.wetness = Math.min(1, player.wetness + world.weather.wetnessRate * dt);
    else player.wetness = Math.max(0, player.wetness + world.weather.wetnessRate * dt);

    const armorStats = window.AE.getPlayerArmorStats ? window.AE.getPlayerArmorStats(player) : null;
    const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
    // Gradual clothing condition wear in harsh weather / heavy exertion
    const wearRate = (world.weather && world.weather.precip > 0 && !inShelter ? 0.00055 : 0.00012) * (player.isSprinting ? 1.5 : 1.0);
    if (typeof player.clothingCondition !== 'number') player.clothingCondition = 1.0;
    player.clothingCondition = Math.max(0.05, player.clothingCondition - wearRate * dt);
    const rawArmorWarmth = armorStats ? armorStats.warmthBonus : (hasItem('cloak') ? 14 : 3);
    const armorWarmth = window.AE.getEffectiveClothingWarmth
        ? window.AE.getEffectiveClothingWarmth(rawArmorWarmth, player.clothingCondition)
        : rawArmorWarmth;
    const insulation = armorWarmth + (inShelter ? 6 : 0);
    const coldImmune = Boolean((player.buffs && player.buffs.vigor > 0) || (profMods && profMods.coldImmune));
    const coldResist = armorStats ? (armorStats.coldResist || 0) : 0;
    const coldMult = Math.max(0.25, (1 - coldResist) * (profMods && profMods.coldDrainMult ? profMods.coldDrainMult : 1.0));
    const windChill = (inShelter || world.isUnderground || coldImmune) ? 0 : (world.windSpeed * 0.15) * (1 + player.wetness * 1.4) * coldMult;
    const heatBonus = (nearFire ? 24 : 0) + (nearThermal ? 22 : 0) + (hasItem('torch') ? 9 : 0) + (coldImmune ? 20 : 0);

    const effectiveTemp = world.ambientTemp - windChill + insulation + heatBonus;
    const burnImmune = Boolean(profMods && profMods.burnImmune);
    let targetCoreTemp = coldImmune ? 37.0 : THREE.MathUtils.clamp(37.0 + (effectiveTemp - 18) * 0.13, 31.0, 41.0);
    if (burnImmune && targetCoreTemp > 37.5) targetCoreTemp = 37.5;
    player.bodyTemp = THREE.MathUtils.lerp(player.bodyTemp, targetCoreTemp, dt * 0.18);
    if (player.bodyTemp < 35.8 && window.AE.recordProfEvent) window.AE.recordProfEvent(player, 'enduredFreeze', true, window.AE.showToast);

    if (player.bodyTemp < 34.5) player.hp -= (34.5 - player.bodyTemp) * 1.35 * coldMult * dt;
    const footBlock = getVoxel(world, player.pos.x, player.pos.y - 0.15, player.pos.z);
    if (!burnImmune && window.AE.BLOCK && footBlock === window.AE.BLOCK.MAGMA_ROCK) {
        player.hp -= 4.5 * dt;
    }
    if (player.hunger <= 0) player.hp -= 1.8 * dt;
    if (player.thirst <= 0) player.hp -= 2.6 * dt;
    if (player.bleeding <= 0 && !(player.headUnderwater && player.oxygen <= 0) && player.bodyTemp >= 36.0 && player.hunger > 45 && player.thirst > 45 && player.hp < player.maxHp) {
        player.hp = Math.min(player.maxHp, player.hp + 1.4 * dt);
    }

    if (player.hp <= 0) triggerDeath();
}

function getItemShelfLifeSec(itemId) {
    if (!itemId) return 0;
    const id = String(itemId).toLowerCase();
    if (id === 'spoiled_meat' || id === 'rot' || id === 'water_flask' || id === 'waterskin') return 0;
    if (/jerky|pemmican|honey|dried|salted|hard_tack/.test(id)) return 1800;
    if (/raw_meat|raw_fish|raw_venison|trout|salmon|pike|raw_/.test(id)) return 180;
    if (/berries|berry|mushroom|apple|carrot|turnip|onion|milk|egg|kelp|fruit/.test(id)) return 360;
    if (/cooked|roast|stew|soup|bread|porridge|pie|cheese|steak|meat/.test(id)) return 600;
    const ITEMS = window.AE.ITEMS || {};
    const def = ITEMS[itemId];
    if (def && def.category === 'food' && (def.hunger || 0) > 0) return 480;
    return 0;
}

function updateInventorySpoilage(dt, player, world, physProf) {
    if (!player || !Array.isArray(player.inventory)) return;
    const inCellar = Boolean(window.AE.isInFoodCellar && window.AE.isInFoodCellar(player, world));
    world.inFoodCellar = inCellar;
    const nearCrock = Boolean(world.structures && world.structures.some(s => s.type === 'clay_crock' && s.pos && s.pos.distanceTo(player.pos) < 8.0));
    const ambientTemp = typeof world.ambientTemp === 'number' ? world.ambientTemp : 14;
    const perishRes = window.AE.computeCellarPerishRate
        ? window.AE.computeCellarPerishRate(ambientTemp, inCellar ? 1.0 : 0.0, nearCrock ? 0.15 : 1.0)
        : null;
    const perishBase = (perishRes && typeof perishRes.finalRate === 'number')
        ? perishRes.finalRate
        : (typeof perishRes === 'number' ? perishRes : (nearCrock ? 0.15 : (inCellar ? 0.25 : (ambientTemp > 22 ? 1.45 : (ambientTemp < 2 ? 0.45 : 1.0)))));
    const spoilProf = (physProf && physProf.spoilRateMult) ? physProf.spoilRateMult : 1.0;
    const rateMult = Math.max(0.05, perishBase * spoilProf);

    let hasRawMeat = false;
    const toConvert = [];
    for (let i = 0; i < player.inventory.length; i++) {
        const slot = player.inventory[i];
        if (!slot || !slot.id || slot.count <= 0) continue;
        const shelfSec = getItemShelfLifeSec(slot.id);
        if (shelfSec <= 0) continue;
        if (slot.id === 'raw_meat') hasRawMeat = true;
        if (typeof slot.freshness !== 'number') slot.freshness = 100;
        slot.freshness = Math.max(0, slot.freshness - (100 / shelfSec) * dt * rateMult);
        if (slot.freshness <= 0) {
            toConvert.push(slot);
        }
    }
    if (hasRawMeat) {
        player.spoilTimer = (player.spoilTimer || 0) + dt * rateMult;
    } else {
        player.spoilTimer = 0;
    }

    for (const slot of toConvert) {
        const isMeat = /meat|venison|fish|trout|salmon|pike|steak|roast/.test(String(slot.id).toLowerCase());
        const rotId = isMeat ? 'spoiled_meat' : 'rot';
        const itemName = (window.AE.ITEMS && window.AE.ITEMS[slot.id] && window.AE.ITEMS[slot.id].name) ? window.AE.ITEMS[slot.id].name : slot.id;
        slot.count -= 1;
        if (slot.count <= 0) {
            const idx = player.inventory.indexOf(slot);
            if (idx >= 0) { if (idx < 8) player.inventory[idx] = null; else player.inventory.splice(idx, 1); }
        } else {
            slot.freshness = 35;
        }
        if (window.AE.addItem) {
            window.AE.addItem(player, rotId, 1);
        }
        if (window.AE.showToast) {
            window.AE.showToast(`${itemName} spoiled into ${isMeat ? 'Spoiled Meat' : 'Rot'}! Store food in a Cellar or Clay Crock.`);
        }
    }
}

    Object.assign(window.AE, {
        PLAYER_MASKS, applyPlayerMask,
        createPlayerState, buildPlayerMeshes, canStandUp, computePath3D,
        attemptAutoDigOrBridge, triggerJump, triggerDodgeRoll,
        updatePlayerMovement, updatePlayerPhysiology,
        getItemShelfLifeSec, updateInventorySpoilage
    });
})();
