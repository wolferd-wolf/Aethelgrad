import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function createSandbox() {
    const store = new Map();
    const vec3 = (x = 0, y = 0, z = 0) => ({
        x, y, z,
        set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
        copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; },
        clone() { return vec3(this.x, this.y, this.z); },
        add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; },
        subVectors(a, b) { this.x = a.x - b.x; this.y = a.y - b.y; this.z = a.z - b.z; return this; },
        setY(ny) { this.y = ny; return this; },
        normalize() {
            const l = Math.hypot(this.x, this.y, this.z) || 1;
            this.x /= l; this.y /= l; this.z /= l;
            return this;
        },
        lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; },
        length() { return Math.hypot(this.x, this.y, this.z); },
        distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); },
        addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; },
        multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; },
        applyQuaternion() { return this; }
    });
    const makeObj = () => ({
        position: vec3(),
        rotation: vec3(),
        scale: vec3(1, 1, 1),
        visible: true,
        children: [],
        userData: {},
        material: { color: { setHex() {} }, emissive: { setHex() {} }, emissiveIntensity: 0 },
        add(...items) { this.children.push(...items); },
        remove() {},
        clone() { return makeObj(); },
        lookAt() {}
    });

    const sandbox = {
        console,
        Math,
        Set,
        Map,
        Date,
        JSON,
        Number,
        String,
        Boolean,
        Array,
        Object,
        parseInt,
        parseFloat,
        performance: { now: () => Date.now() },
        localStorage: {
            getItem: (k) => (store.has(k) ? store.get(k) : null),
            setItem: (k, v) => store.set(k, String(v)),
            removeItem: (k) => store.delete(k)
        },
        THREE: {
            Color: function(hex = 0) { return { hex, setHex(h) { this.hex = h; } }; },
            Vector3: function(x, y, z) { return vec3(x, y, z); },
            Vector2: function(x = 0, y = 0) { return { x, y }; },
            Group: function() { return makeObj(); },
            Mesh: function() { return makeObj(); },
            BoxGeometry: function() { return {}; },
            CylinderGeometry: function() { return {}; },
            ConeGeometry: function() { return {}; },
            MeshLambertMaterial: function(o = {}) { return { ...o, color: { setHex() {} }, clone() { return { ...this, color: { setHex() {} } }; } }; },
            MeshPhongMaterial: function(o = {}) { return { ...o, color: { setHex() {} }, emissive: { setHex() {} }, clone() { return { ...this, color: { setHex() {} } }; } }; },
            MeshBasicMaterial: function(o = {}) { return { ...o, color: { setHex() {} } }; },
            PointLight: function() { return { position: vec3(), color: { setHex() {} }, intensity: 0 }; },
            DoubleSide: 2,
            MathUtils: { clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)), lerp: (a, b, t) => a + (b - a) * t }
        },
        document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] },
        window: null
    };
    sandbox.window = sandbox;
    sandbox.AE = {
        BIOMES: { MEADOW: { id: 'MEADOW' }, SUNLIT_PLAINS: { id: 'SUNLIT_PLAINS' }, SAVANNA: { id: 'SAVANNA' }, WOODLAND: { id: 'WOODLAND' }, AUTUMN_BIRCH: { id: 'AUTUMN_BIRCH' }, ANCIENT_GROVE: { id: 'ANCIENT_GROVE' }, HEATHER_MOOR: { id: 'HEATHER_MOOR' }, TAIGA: { id: 'TAIGA' } },
        BLOCK: { CRAFTING_TABLE: 10, FURNACE: 11 },
        CHUNK_SIZE: 16,
        getVoxel: () => 0,
        isSolidBlock: () => false,
        getColumnSurfaceY: () => 36,
        disposeObject3D: () => {},
        buildStructureMesh: () => ({ group: makeObj() }),
        soundEngine: {
            playTone() {}, playUiClick() {}, playWoodChop() {}, playMiningHit() {},
            playAnvilStrike() {}, playBowLoose() {}, playWaystoneChime() {}
        }
    };
    return sandbox;
}

export function loadModules(sandbox, relPaths) {
    for (const rel of relPaths) {
        const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
        vm.runInNewContext(code, sandbox, { filename: rel });
    }
}

function runTask1Tests() {
    const sb = createSandbox();
    loadModules(sb, ['src/config/constants.js', 'src/systems/crafting.js']);
    const { ITEMS, RECIPES, SVG_ICONS, addItem } = sb.AE;

    // 1. All 6 new medieval weapon classes across materials
    const expectedWeapons = [
        ['flint_dagger', 'dagger'], ['copper_dagger', 'dagger'], ['bronze_dagger', 'dagger'], ['obsidian_dagger', 'dagger'], ['iron_dagger', 'dagger'], ['steel_dagger', 'dagger'],
        ['flint_sword', 'sword'], ['copper_sword', 'sword'], ['bronze_sword', 'sword'], ['obsidian_sword', 'sword'], ['iron_sword', 'sword'], ['steel_sword', 'sword'],
        ['copper_battleaxe', 'battleaxe'], ['bronze_battleaxe', 'battleaxe'], ['obsidian_battleaxe', 'battleaxe'], ['iron_battleaxe', 'battleaxe'], ['steel_battleaxe', 'battleaxe'],
        ['flint_mace', 'mace'], ['copper_mace', 'mace'], ['bronze_mace', 'mace'], ['iron_mace', 'mace'], ['steel_mace', 'mace'],
        ['bronze_halberd', 'halberd'], ['iron_halberd', 'halberd'], ['steel_halberd', 'halberd'],
        ['bronze_crossbow', 'crossbow'], ['iron_crossbow', 'crossbow'], ['steel_crossbow', 'crossbow']
    ];
    for (const [id, cls] of expectedWeapons) {
        assert.ok(ITEMS[id], `Missing weapon item ${id}`);
        assert.equal(ITEMS[id].weaponClass, cls, `${id} weaponClass mismatch`);
        assert.ok(ITEMS[id].damage >= 18 && ITEMS[id].damage <= 65, `${id} damage ${ITEMS[id].damage} out of calibrated range`);
        assert.ok(ITEMS[id].maxDurability > 0, `${id} missing maxDurability`);
        assert.ok(SVG_ICONS[ITEMS[id].iconKey], `${id} missing SVG icon ${ITEMS[id].iconKey}`);
    }
    assert.ok(ITEMS.bolt && ITEMS.bolt.category === 'ammo', 'Missing shared Crossbow Bolts item');
    assert.ok(ITEMS.runeforge && ITEMS.runeforge.placeStructure === 'runeforge', 'Missing runeforge item');

    // 2. Multi-slot armor & shields
    for (const set of ['hide', 'copper', 'bronze', 'obsidian', 'iron', 'steel']) {
        for (const slot of ['helmet', 'armor', 'boots']) {
            const id = `${set}_${slot}`;
            assert.ok(ITEMS[id], `Missing armor piece ${id}`);
            assert.ok(ITEMS[id].maxDurability >= 90, `${id} missing armor maxDurability`);
            assert.ok(SVG_ICONS[ITEMS[id].iconKey], `${id} missing SVG icon`);
        }
    }
    for (const sh of ['wood_shield', 'bronze_shield', 'obsidian_shield', 'iron_shield', 'steel_shield']) {
        assert.ok(ITEMS[sh] && ITEMS[sh].blockPct > 0.5, `Missing/invalid shield ${sh}`);
        assert.ok(SVG_ICONS[ITEMS[sh].iconKey], `${sh} missing SVG icon`);
    }

    // 3. Recipes exist for new gear & runeforge
    assert.ok(RECIPES.some(r => r.output && r.output.item === 'steel_sword' && r.station === 'anvil'), 'Missing steel_sword anvil recipe');
    assert.ok(RECIPES.some(r => r.output && r.output.item === 'bolt'), 'Missing bolt recipe');
    assert.ok(RECIPES.some(r => r.output && r.output.item === 'runeforge'), 'Missing runeforge recipe');

    // 4. Instance separation: infused items must NOT merge with uninfused items
    const player = { inventory: [], selectedSlot: 0, limbs: null };
    addItem(player, 'iron_sword', 1);
    addItem(player, 'iron_sword', 1, null, { infusion: 'sulfur' });
    assert.equal(player.inventory.length, 2, 'Infused gear must stay separate from uninfused gear');
    assert.equal(player.inventory[1].infusion, 'sulfur');
    console.log('Task 1 tests PASSED');
}

function runTask2Tests() {
    const sb = createSandbox();
    loadModules(sb, ['src/config/constants.js', 'src/systems/crafting.js', 'src/systems/professions.js']);
    const {
        PROFESSIONS, UNIQUE_PROFESSIONS, createProfStats, createProfessionState,
        recordProfEvent, equipProfession, unequipProfession, fuseUniqueProfession,
        unfuseUniqueProfession, getProfessionModifiers
    } = sb.AE;

    assert.equal(Object.keys(PROFESSIONS).length, 20, 'Must have 20 base professions');
    assert.equal(Object.keys(UNIQUE_PROFESSIONS).length, 6, 'Must have 6 unique professions');

    const player = {
        pos: new sb.THREE.Vector3(0, 36, 0),
        profStats: createProfStats(),
        professions: createProfessionState()
    };
    const world = { animals: [], dungeonEnemies: [] };

    // Unlock Swordsman, Cutthroat, Berserker, Runecrafter, Pathfinder
    recordProfEvent(player, 'killsSword', 6);
    assert.ok(player.professions.unlocked.includes('swordsman'));
    recordProfEvent(player, 'killsDagger', 5);
    recordProfEvent(player, 'killsAxe', 6);
    recordProfEvent(player, 'infusionsDone', 2);
    recordProfEvent(player, 'infusedSword', 1);
    recordProfEvent(player, 'distanceTraveled', 1600);
    assert.ok(player.professions.unlocked.includes('runeblade'), 'Runeblade should unlock when combo conditions met');

    // Equip 2 combat slots; 3rd combat should replace/displace or respect 2 slots
    assert.ok(equipProfession(player, 'swordsman', 0, world));
    assert.ok(equipProfession(player, 'cutthroat', 1, world));
    assert.ok(equipProfession(player, 'pathfinder', 0, world));
    assert.equal(getProfessionModifiers(player).swordDmgBonus, 0.18);

    // Out-of-combat lock blocks swapping when hostile enemy within 10m
    world.dungeonEnemies.push({ hp: 50, pos: new sb.THREE.Vector3(3, 36, 0) });
    assert.equal(equipProfession(player, 'berserker', 1, world), false, 'Must block swap near dungeon enemy');
    world.dungeonEnemies.length = 0;

    // Fuse Runeblade (uses Swordsman + Runecrafter): replaces base Swordsman passive rather than stacking!
    assert.ok(fuseUniqueProfession(player, 'runeblade', world), 'Should fuse Runeblade even if Runecrafter was unslotted');
    const mods = getProfessionModifiers(player);
    assert.equal(mods.swordDmgBonus, 0.25, 'Runeblade replaces base Swordsman +18% with +25%');
    assert.equal(mods.swordElementalBurst, true);

    // Unfuse restores Swordsman and frees slots
    assert.ok(unfuseUniqueProfession(player, 'runeblade', world));
    assert.equal(getProfessionModifiers(player).swordDmgBonus, 0.18);
    assert.ok(unequipProfession(player, 'combat', 0, world));
    console.log('Task 2 tests PASSED');
}

function runTask3Tests() {
    const sb = createSandbox();
    loadModules(sb, [
        'src/config/constants.js',
        'src/systems/crafting.js',
        'src/systems/professions.js',
        'src/systems/combatEffects.js',
        'src/systems/v7Hardcore.js'
    ]);
    const {
        addItem, equipArmorSlot, degradeEquippedArmor, repairAllToolsAtAnvil,
        getCombinedArmorStats, resolveMeleeStrike, tickEntityStatusEffects,
        createProfStats, createProfessionState
    } = sb.AE;

    const player = {
        pos: new sb.THREE.Vector3(0, 36, 0),
        facing: 0,
        hp: 80, maxHp: 100, stamina: 50, maxStamina: 100,
        isGrounded: true, velY: 0, isCrouching: false, isSprinting: false,
        inventory: [], selectedSlot: 0,
        offhand: null, equippedHelmet: null, equippedChest: null, equippedBoots: null, equippedCloak: null,
        profStats: createProfStats(), professions: createProfessionState()
    };

    // 1. Equipped armor moves out of inventory as full object & preserves infusion
    addItem(player, 'steel_helmet', 1, null, { infusion: 'silver' });
    addItem(player, 'steel_armor', 1, null, { infusion: 'silver' });
    addItem(player, 'steel_boots', 1, null, { infusion: 'silver' });
    addItem(player, 'steel_shield', 1, null, { infusion: 'silver' });
    assert.equal(player.inventory.length, 4);
    assert.ok(equipArmorSlot(player, 'helmet', 'steel_helmet'));
    assert.ok(equipArmorSlot(player, 'chest', 'steel_armor'));
    assert.ok(equipArmorSlot(player, 'boots', 'steel_boots'));
    player.offhand = player.inventory.pop(); // equip steel_shield in offhand
    assert.equal(player.inventory.filter(Boolean).length, 0, 'All equipped armor/shield moved out of inventory');
    assert.equal(player.equippedChest.infusion, 'silver');

    // 2. Total mitigation cap (82%) & 2-stack defensive rune cap
    const stats = getCombinedArmorStats(player);
    assert.equal(stats.activeSet, 'steel');
    assert.equal(stats.runes.counts.silver, 4);
    assert.equal(stats.runes.mults.silver, 1.5, 'Defensive runes cap at 2 stacks (1.5x)');
    assert.ok(stats.armorPct <= 0.82 && stats.dungeonArmorPct <= 0.82, 'Total mitigation capped at 82%');

    // 3. Armor durability degrades & Anvil repairs equipped armor
    const maxD = player.equippedChest.durability;
    degradeEquippedArmor(player);
    assert.equal(player.equippedChest.durability, maxD - 1);
    const repaired = repairAllToolsAtAnvil(player);
    assert.equal(repaired, 3);
    assert.equal(player.equippedChest.durability, maxD);

    // 4. Unified melee strike: armorPierce vs plated sentinel, Sulfur burn, Silver drain, Electrum vigor
    addItem(player, 'steel_mace', 1, null, { infusion: 'sulfur' });
    player.selectedSlot = 0;
    const sentinel = {
        id: 'sent1', kind: 'ruin_sentinel', name: 'Ancient Ruin Sentinel',
        hp: 140, maxHp: 140, defense: 0.30, staggerTimer: 0,
        pos: new sb.THREE.Vector3(0, 36, 1.5)
    };
    const world = { animals: [], dungeonEnemies: [sentinel] };
    resolveMeleeStrike(player, sentinel, true, world, null, null, {});
    assert.ok(sentinel.hp < 140, 'Sentinel took damage');
    assert.ok(sentinel.staggerTimer >= 0.8, 'Steel Mace applied heavy stagger');
    assert.ok(sentinel.effects && sentinel.effects.burn, 'Sulfur infusion applied Burn');

    const hpBeforeTick = sentinel.hp;
    tickEntityStatusEffects(1.0, world.dungeonEnemies, null, null, null);
    assert.ok(sentinel.hp < hpBeforeTick, 'Burn DoT ticked on enemy');
    console.log('Task 3 tests PASSED');
}

function runTask4Tests() {
    const sb = createSandbox();
    sb.AE.spawnFloatingPopup = () => {};
    sb.AE.raycastVoxel = () => null;
    loadModules(sb, [
        'src/config/constants.js',
        'src/systems/crafting.js',
        'src/systems/professions.js',
        'src/systems/combatEffects.js',
        'src/systems/v7Hardcore.js',
        'src/systems/dungeons.js',
        'src/entities/projectiles.js'
    ]);
    const { fireArrow, updateProjectiles, addItem } = sb.AE;
    const player = {
        pos: new sb.THREE.Vector3(0, 36, 0),
        facing: 0, hp: 90, maxHp: 100, stamina: 40, maxStamina: 100,
        isCrouching: false, isGrounded: true, velY: 0,
        inventory: [], selectedSlot: 0,
        profStats: sb.AE.createProfStats(),
        professions: sb.AE.createProfessionState()
    };
    addItem(player, 'iron_crossbow', 1, null, { infusion: 'electrum' });
    const xbowSlot = player.inventory[0];

    const warden = {
        id: 'w1', kind: 'ancient_warden', name: 'Ancient Warden Boss',
        hp: 260, maxHp: 260, defense: 0.45,
        pos: new sb.THREE.Vector3(0, 37, 2.0),
        mesh: { position: new sb.THREE.Vector3(), rotation: new sb.THREE.Vector3() }
    };
    const world = {
        windAngle: 0, windSpeed: 0, projectiles: [], animals: [], dungeonEnemies: [warden]
    };
    const engine = {
        fxGroup: { add() {}, remove() {} },
        entitiesGroup: { add() {}, remove() {} },
        addShake() {}
    };
    const particles = { spawnBurst() {} };

    fireArrow(player, world, engine, new sb.THREE.Vector3(0, 0, 1), 1.0, false, true, xbowSlot);
    assert.equal(world.projectiles.length, 1);
    assert.equal(world.projectiles[0].isBolt, true);
    assert.ok(world.projectiles[0].armorPierce >= 0.45);

    // Step projectile until it hits warden at z=2.0
    for (let k = 0; k < 10 && world.projectiles.length > 0; k++) {
        updateProjectiles(0.02, world, engine, particles, () => null, () => {}, () => {}, () => {});
    }
    assert.ok(warden.hp < 260, 'Crossbow bolt hit Ancient Warden Boss');
    assert.ok(player.stamina > 40, 'Electrum infusion on Crossbow restored Stamina on bolt hit');
    console.log('Task 4 tests PASSED');
}

function runTask6Tests() {
    const sb = createSandbox();
    loadModules(sb, [
        'src/config/constants.js',
        'src/systems/professions.js',
        'src/systems/combatEffects.js',
        'src/systems/crafting.js',
        'src/systems/v7Hardcore.js',
        'src/systems/persistence.js'
    ]);
    const { saveExpedition, loadExpedition, clearSavedExpedition, migrateSaveToV9 } = sb.AE;

    // 1. Legacy v8 save migration extracts string equippedChest from inventory into full object
    const legacyV8 = {
        version: 8,
        player: {
            pos: [10, 36, 12], hp: 90, stamina: 85, hunger: 80, thirst: 75, bodyTemp: 37, wetness: 0,
            selectedSlot: 0, distanceTraveled: 400,
            equippedChest: 'iron_armor',
            equippedCloak: 'cloak',
            inventory: [
                { id: 'iron_armor', count: 1 },
                { id: 'cloak', count: 1 },
                { id: 'iron_sword', count: 1, durability: 200 }
            ]
        },
        world: { seed: 1, day: 2, timeOfDay: 10, seasonIndex: 0, dayInSeason: 1, weather: { name: 'Clear' }, exploredChunks: [], harvestedTiles: [], voxelEdits: [], codex: { biomes: [], species: [] }, structures: [], pois: [] }
    };
    sb.localStorage.setItem('aethelgard_expedition_v8', JSON.stringify(legacyV8));
    const migrated = loadExpedition();
    assert.ok(migrated.version >= 9, 'Migrated save version should be >= 9');
    assert.equal(typeof migrated.player.equippedChest, 'object');
    assert.equal(migrated.player.equippedChest.id, 'iron_armor');
    assert.equal(migrated.player.inventory.some(i => i.id === 'iron_armor'), false, 'Legacy chest moved out of inventory');
    assert.equal(migrated.player.equippedHelmet, null);
    assert.equal(migrated.player.equippedBoots, null);
    assert.ok(migrated.player.professions && Array.isArray(migrated.player.professions.unlocked));

    // 2. Roundtrip v9 save preserves infusion, helmet, boots, and professions
    clearSavedExpedition();
    const p9 = {
        pos: new sb.THREE.Vector3(5, 36, 8),
        hp: 115, maxHp: 125, baseMaxHp: 100, stamina: 100, maxStamina: 100,
        hunger: 90, thirst: 90, bodyTemp: 37, wetness: 0, selectedSlot: 0, distanceTraveled: 1600,
        inventory: [{ id: 'steel_sword', count: 1, durability: 390, infusion: 'sulfur' }],
        offhand: { id: 'steel_shield', count: 1, durability: 260, infusion: 'silver' },
        equippedHelmet: { id: 'steel_helmet', count: 1, durability: 360, infusion: 'crystal' },
        equippedChest: { id: 'steel_armor', count: 1, durability: 440, infusion: null },
        equippedBoots: { id: 'steel_boots', count: 1, durability: 340, infusion: 'electrum' },
        equippedCloak: 'cloak',
        profStats: sb.AE.createProfStats(),
        professions: { unlocked: ['swordsman'], slots: { combat: ['swordsman', null], support: [null, null], auxiliary: [null] }, fused: [] }
    };
    const w9 = {
        seed: 42, day: 3, timeOfDay: 14, seasonIndex: 0, dayInSeason: 3, lastRestHour: 0,
        weather: { name: 'Clear' }, exploredChunks: new Set(), harvestedTiles: new Set(), voxelEdits: new Map(),
        codex: { biomes: new Set(['Meadow']), species: new Set(), craftedTier2: true, reachedWinter: false },
        structures: [], pois: new Map()
    };
    assert.ok(saveExpedition(p9, w9));
    const loaded9 = loadExpedition();
    assert.equal(loaded9.player.inventory[0].infusion, 'sulfur');
    assert.equal(loaded9.player.equippedHelmet.infusion, 'crystal');
    assert.equal(loaded9.player.equippedBoots.infusion, 'electrum');
    assert.equal(loaded9.player.professions.slots.combat[0], 'swordsman');
    console.log('Task 6 persistence tests PASSED');
}

function runTask5AndWiringTests() {
    const sb = createSandbox();
    loadModules(sb, [
        'src/config/constants.js',
        'src/systems/professions.js',
        'src/systems/combatEffects.js',
        'src/systems/crafting.js',
        'src/systems/v7Hardcore.js',
        'src/systems/persistence.js'
    ]);
    const {
        PROFESSIONS, equipProfession, fuseUniqueProfession, getProfessionModifiers,
        getCombinedArmorStats, getEffectiveMaxDurability, getWeaponCombatProfile,
        tickEntityStatusEffects, resolveMeleeStrike, useV7ConsumableOrTool,
        addItem, equipArmorSlot, recordProfEvent, createProfStats, createProfessionState,
        migrateSaveToV9
    } = sb.AE;

    const player = {
        pos: new sb.THREE.Vector3(0, 36, 0),
        facing: 0, hp: 90, maxHp: 100, baseMaxHp: 100, stamina: 50, maxStamina: 100,
        isGrounded: true, velY: 0, isCrouching: false, isSprinting: false,
        inventory: [], selectedSlot: 0,
        offhand: null, equippedHelmet: null, equippedChest: null, equippedBoots: null, equippedCloak: null,
        profStats: createProfStats(), professions: createProfessionState()
    };

    // 1. Iron Juggernaut requires Metal full set (not Hide) + Shield
    recordProfEvent(player, 'blocks', 12);
    recordProfEvent(player, 'parries', 4);
    recordProfEvent(player, 'armorCrafted', 3);
    addItem(player, 'hide_helmet', 1);
    addItem(player, 'hide_armor', 1);
    addItem(player, 'hide_boots', 1);
    addItem(player, 'iron_shield', 1);
    equipArmorSlot(player, 'helmet', 'hide_helmet');
    equipArmorSlot(player, 'chest', 'hide_armor');
    equipArmorSlot(player, 'boots', 'hide_boots');
    player.offhand = player.inventory.pop();
    assert.equal(fuseUniqueProfession(player, 'juggernaut'), false, 'Hide armor should not satisfy Metal Set for Iron Juggernaut');

    // Hide set warmthBonus works cleanly now
    const hideStats = getCombinedArmorStats(player);
    assert.equal(hideStats.activeSet, 'hide');
    assert.equal(hideStats.warmthBonus, 3 + 6 + 2 + 3 + 4, 'Hide full set includes +4°C set warmthBonus');

    // Equip metal set -> Iron Juggernaut succeeds & effective max durability reflects shieldDurMult
    addItem(player, 'iron_helmet', 1);
    addItem(player, 'iron_armor', 1);
    addItem(player, 'iron_boots', 1);
    equipArmorSlot(player, 'helmet', 'iron_helmet');
    equipArmorSlot(player, 'chest', 'iron_armor');
    equipArmorSlot(player, 'boots', 'iron_boots');
    assert.ok(fuseUniqueProfession(player, 'juggernaut'), 'Metal full set + shield fuses Iron Juggernaut');
    assert.equal(getEffectiveMaxDurability(player, player.offhand), Math.round(160 * 1.3), 'Effective max durability includes shieldDurMult');
    assert.equal(equipProfession(player, 'armorer'), false, 'Cannot equip base profession while fused inside Iron Juggernaut');

    // 2. Warden Heart updates baseMaxHp so syncProfessionVitals keeps +25 Max HP
    addItem(player, 'warden_heart', 1);
    assert.ok(useV7ConsumableOrTool(player.inventory[player.inventory.length - 1], player));
    assert.equal(player.baseMaxHp, 125);
    assert.equal(player.maxHp, 125);

    // 3. DoT kill in tickEntityStatusEffects attributes player kills & triggers cureOnKill
    recordProfEvent(player, 'killsRanged', 10);
    recordProfEvent(player, 'medsCrafted', 4);
    recordProfEvent(player, 'herbsGathered', 12);
    recordProfEvent(player, 'killsDungeon', 5);
    assert.ok(fuseUniqueProfession(player, 'witchhunter'));
    player.bleeding = 12;
    player.infection = 20;
    const stalker = {
        id: 'cs1', kind: 'cave_stalker', name: 'Cave Stalker',
        hp: 3, maxHp: 40, pos: new sb.THREE.Vector3(2, 36, 2),
        effects: { burn: { timer: 2.0, dps: 10, tickAccum: 0.6 } }
    };
    tickEntityStatusEffects(0.2, [stalker], null, null, null, player);
    assert.ok(stalker.hp <= 0);
    assert.equal(player.bleeding, 0, 'Silver Vanguard cureOnKill clears bleeding on DoT kill');
    assert.ok(player.profStats.killsDungeon >= 6, 'DoT kill increments killsDungeon');

    // 4. v8 -> v9 migration seeds profStats from legacy fields
    const mig = migrateSaveToV9({
        version: 8,
        player: { pos: [0, 36, 0], distanceTraveled: 1550, inventory: [] },
        world: { day: 4, codex: { biomes: ['Meadow', 'Taiga', 'Alpine'], species: [] } }
    });
    assert.equal(mig.player.profStats.distanceTraveled, 1550);
    assert.equal(mig.player.profStats.daysSurvived, 4);
    assert.equal(mig.player.profStats.biomesVisited, 3);
    assert.ok(mig.player.professions.unlocked.includes('pathfinder'), 'Migrated v8 explorer auto-unlocks Pathfinder');
    assert.ok(mig.player.professions.unlocked.includes('warden_survivor'), 'Migrated v8 day 4 survivor auto-unlocks Frostwarden');
    // 5. Critic rematch checks: Blacksmith durability init, Lunar bleedResist, negative HP healMult guard, Beastmaster wolf HP
    const { useSelectedSlot, tryTameOrCommandWolf } = sb.AE;
    player.professions.fused = [];
    recordProfEvent(player, 'ingotsSmelted', 10);
    recordProfEvent(player, 'gearForged', 3);
    assert.ok(equipProfession(player, 'blacksmith', 1, { animals: [], dungeonEnemies: [] }));
    addItem(player, 'steel_sword', 1);
    const bsSword = player.inventory[player.inventory.length - 1];
    assert.equal(bsSword.durability, Math.round(390 * 1.25), 'Freshly added gear starts at 100% Blacksmith max durability');

    const lunarStats = getCombinedArmorStats(player);
    assert.ok(lunarStats.bleedResist >= 0.35, 'Lunar silver rune grants bleedResist on armor/shield');

    addItem(player, 'spoiled_meat', 1);
    player.selectedSlot = player.inventory.length - 1;
    player.hp = 80;
    useSelectedSlot(player.selectedSlot, player);
    assert.equal(player.hp, 66, 'Herbalist healMult does not amplify negative HP damage from spoiled_meat');

    recordProfEvent(player, 'wolfBonded', 1);
    equipProfession(player, 'beastmaster', 0, { animals: [], dungeonEnemies: [] });
    addItem(player, 'cooked_meat', 1);
    const wildWolf = {
        species: 'wolf', title: 'Timber Wolf', hp: 80, maxHp: 80,
        pos: new sb.THREE.Vector3(1, 36, 1), isTamed: false
    };
    assert.ok(tryTameOrCommandWolf(wildWolf, player, { animals: [wildWolf] }, null, null, null));
    assert.equal(wildWolf.maxHp, Math.round(110 * 1.4), 'Beastmaster increases tamed wolf Max HP by +40%');

    console.log('Task 5 & Wiring tests PASSED');
}

runTask1Tests();
runTask2Tests();
runTask3Tests();
runTask4Tests();
runTask6Tests();
runTask5AndWiringTests();
