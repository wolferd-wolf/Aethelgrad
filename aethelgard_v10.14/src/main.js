// Module: src/main.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD — Main Entry Point, Controls, Pointer-Lock FPS & Main Loop
// ============================================================================

const { BIOMES, SEASONS, WEATHER_TYPES, ITEMS } = window.AE;
const { createRendererEngine } = window.AE;
const { createParticleSystem } = window.AE;
const { soundEngine } = window.AE;
const { setWorldSeed, getWorldSeed, generateRandomSeed } = window.AE;
const { findSafeSpawnLocation, sampleTerrainAt } = window.AE;
const { updateLoadedChunks, unloadChunk } = window.AE;
const { updateStructuresAndPOIs, disposeObject3D } = window.AE;
const { indexVoxelEdit, getColumnSurfaceY } = window.AE;
const { createPlayerState, buildPlayerMeshes, canStandUp, triggerJump, triggerDodgeRoll, updatePlayerMovement, updatePlayerPhysiology } = window.AE;
const { updateBlockHighlight, performTerrainMine, placeSelectedBlock } = window.AE;
const { spawnWildlifeNear, updateWildlifeAI, killAnimal } = window.AE;
const { fireArrow, updateProjectiles } = window.AE;
const { updateClimateAndAtmosphere } = window.AE;
const { hasItem, consumeItem, syncEquippedVisuals, useSelectedSlot, craftRecipe, deployStructure, pinItemToHotbar, dropItemFromSatchel } = window.AE;
const { getNearbyContextTarget, performContextAction } = window.AE;
const { saveExpedition, loadExpedition, loadExpeditionAsync, clearSavedExpedition } = window.AE;
const { showToast, renderHotbar, renderCodexSummary, syncHUD, selectEntityForInspection, clearEntitySelection, spawnFloatingPopup, updateFloatingPopups, clearFloatingPopups } = window.AE;
const { clearMapCache, paintChunkMap, paintMapTile, hydrateSavedChunksOnMap, renderMinimap, renderFullWorldMap, bindWorldMapClicks } = window.AE;

const canvas = document.getElementById('game-canvas');
const engine = createRendererEngine(canvas);
const particles = createParticleSystem(engine.scene);

const preSaved = loadExpedition();
const initialSeed = (preSaved && preSaved.world && preSaved.world.seed) ? setWorldSeed(preSaved.world.seed) : setWorldSeed(generateRandomSeed());
const spawnPos = findSafeSpawnLocation(0, !preSaved);
const player = createPlayerState(spawnPos);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const cursorPos = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
const keysPressed = {};
const _aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _aimTarget = new THREE.Vector3();

const world = {
    seed: initialSeed,
    spawnPos: spawnPos.clone(),
    chunks: new Map(),
    tiles: new Map(),
    propGrid: new Map(),
    structureMap: new Map(),
    berryBushes: [],
    harvestedTiles: new Set(),
    voxelEdits: new Map(),
    voxelEditsByChunk: new Map(),
    seasonRebuildQueue: [],
    _particles: particles,
    _raycaster: raycaster,
    _pointer: pointer,
    exploredChunks: new Set(),
    pois: new Map(),
    prospectPins: [],
    structures: [],
    animals: [],
    birds: [],
    carcasses: [],
    projectiles: [],
    codex: { biomes: new Set(), species: new Set(), craftedTier2: false, reachedWinter: false },
    selectedAnimal: null,
    waypoint: null,
    timeScale: 1,
    day: 1,
    timeOfDay: 8.0,
    seasonIndex: 0,
    dayInSeason: 1,
    lastRestHour: -10,
    weather: WEATHER_TYPES.CLEAR,
    weatherTimer: 90,
    ambientTemp: 14,
    windAngle: Math.PI * 0.25,
    windSpeed: 9,
    waterFrozen: false
};
world._playerRef = player;
window.AE._worldRef = world;

// --- SPATIAL HELPERS (Integer 1x1x1 Voxel Grid: [x, x+1) x [z, z+1)) ---
function getTileAt(wx, wz) {
    return world.tiles.get(`${Math.floor(wx)},${Math.floor(wz)}`) || null;
}

function isWalkable(tile) {
    if (!tile) return false;
    if (tile.prop && tile.prop.blocking) return false;
    if (tile.biome === BIOMES.DEEP_WATER || tile.biome === BIOMES.DEEP_OCEAN || tile.biome === BIOMES.OCEAN) return world.waterFrozen;
    return tile.biome.walkable;
}

function findNearestWaterTile(originPos, maxRadius) {
    let best = null;
    let bestDist = maxRadius;
    const ox = Math.floor(originPos.x);
    const oz = Math.floor(originPos.z);
    for (let dx = -maxRadius; dx <= maxRadius; dx++) {
        for (let dz = -maxRadius; dz <= maxRadius; dz++) {
            const t = getTileAt(ox + dx, oz + dz);
            if (t && t.biome === BIOMES.SHALLOW_WATER) {
                const d = Math.hypot(dx, dz);
                if (d < bestDist) { bestDist = d; best = t; }
            }
        }
    }
    return best;
}

function findNearestAdjacentWalkable(wx, wz) {
    let best = null;
    let bestDist = Infinity;
    for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
            if (dx === 0 && dz === 0) continue;
            const t = getTileAt(wx + dx, wz + dz);
            if (t && isWalkable(t)) {
                const d = Math.hypot(player.pos.x - (t.wx + 0.5), player.pos.z - (t.wz + 0.5));
                if (d < bestDist) { bestDist = d; best = t; }
            }
        }
    }
    return best;
}

function tryPlaceBlock() {
    if (!player.alive || player.actionCooldown > 0) return;
    const sel = player.inventory && player.inventory[player.selectedSlot];
    let ok = false;
    if (sel) {
        if ((sel.id === 'dry_grass' || sel.id === 'fiber') && window.AE.placeFirepitTinder) ok = window.AE.placeFirepitTinder(player, world, engine, onInventoryChange, showToast);
        else if (sel.id === 'wooden_barrel' && window.AE.placeInWorldBarrel) ok = window.AE.placeInWorldBarrel(player, world, engine, onInventoryChange, showToast);
        else if (sel.id === 'clay_oven' && window.AE.placeInWorldClayOven) ok = window.AE.placeInWorldClayOven(player, world, engine, onInventoryChange, showToast);
        else if (sel.id === 'quern' && window.AE.placeInWorldQuern) ok = window.AE.placeInWorldQuern(player, world, engine, onInventoryChange, showToast);
        else if (sel.id === 'windmill_rotor' && window.AE.placeInWorldWindmill) ok = window.AE.placeInWorldWindmill(player, world, engine, onInventoryChange, showToast);
        else if (sel.id === 'helve_hammer' && window.AE.placeInWorldHelveHammer) ok = window.AE.placeInWorldHelveHammer(player, world, engine, onInventoryChange, showToast);
        else if ((sel.id === 'clay_crock' || sel.id === 'crock' || sel.id === 'filled_crock') && window.AE.placeInWorldCrock) ok = window.AE.placeInWorldCrock(player, world, engine, onInventoryChange, showToast, sel);
        else if (window.AE.GROUND_STACKABLE && window.AE.GROUND_STACKABLE[sel.id] && (sel.id !== 'firewood' || keysPressed['ShiftLeft'] || keysPressed['ShiftRight']) && window.AE.placeGroundStorageItem) ok = window.AE.placeGroundStorageItem(player, world, engine, onInventoryChange, showToast);
    }
    if (!ok) ok = placeSelectedBlock(player, world, engine, particles, raycaster, pointer, onInventoryChange, showToast);
    if (ok) {
        player.actionCooldown = 0.24;
        player.swingTimer = 0.20;
    }
}

// --- INVENTORY & ACTION CALLBACKS ---
window.AE._debugState = { player, world, engine };
function onInventoryChange() {
    renderHotbar(player, onSelectSlot);
}

function onSelectSlot(idx) {
    useSelectedSlot(idx, player, onInventoryChange, showToast);
}

function onCraftRecipe(recipeId) {
    craftRecipe(recipeId, player, world, engine, getTileAt, onInventoryChange, showToast);
}

function onKillAnimal(animal) {
    killAnimal(animal, world, engine, particles, () => clearEntitySelection(world, engine));
}

function onDamagePlayer(amount, reason, attacker = null) {
    const offId = player.offhand ? player.offhand.id : null;
    const shieldDef = (offId && ITEMS[offId] && ITEMS[offId].blockPct) ? ITEMS[offId] : null;
    const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : {};
    if (profMods.burnImmune && reason && /burn|fire|magma|flame/i.test(reason)) return { blocked: false, parried: false, damageTaken: 0 };
    const armorStats = window.AE.getPlayerArmorStats ? window.AE.getPlayerArmorStats(player) : { armorPct: 0, dungeonArmorPct: 0, thornsDmg: 0, runes: { mults: {} }, setBonus: {} };
    player._lastCombatHitAt = performance.now ? performance.now() : Date.now();
    const blockStamCost = Math.max(4, Math.round(10 * (profMods.blockStamMult || 1.0)));
    const parryWindow = 0.30 + (shieldDef && shieldDef.parryBonus ? shieldDef.parryBonus : 0) + (profMods.parryWindowBonus || 0);

    if (player.isBlocking && shieldDef && player.stamina >= 6) {
        const isParry = (player.parryCooldown || 0) <= 0 && (player.blockAge || 0) <= parryWindow;
        if (isParry) {
            player.parryCooldown = 0.55;
            player.stamina = Math.min(player.maxStamina, player.stamina + 8);
            engine.addShake(0.16);
            particles.spawnBurst(player.pos.clone().add(new THREE.Vector3(0, 1.28, 0)), 0xfef08a, 16, { spread: 3.4, upVel: 2.8, size: 1.15 });
            if (soundEngine && soundEngine.playMiningHit) soundEngine.playMiningHit('metal');
            if (soundEngine && soundEngine.playTone) soundEngine.playTone(940, 0.16, 'triangle', 0.09);
            if (profMods.parryHeal) player.hp = Math.min(player.maxHp, player.hp + profMods.parryHeal);
            const reflectDmg = 10 + (profMods.parryReflectDmg || 0) + Math.round(10 * (armorStats.setBonus && armorStats.setBonus.parryDmgBonus ? armorStats.setBonus.parryDmgBonus : 0));
            if (window.AE.recordProfEvent) window.AE.recordProfEvent(player, 'parries', 1, showToast);
            spawnFloatingPopup(player.pos.clone().add(new THREE.Vector3(0, 1.75, 0)), 'PARRY!', 'crit');
            showToast('Perfect Parry! Counter-attack while staggered!');
            return { blocked: true, parried: true, damageTaken: 0, reflectDmg };
        }
        const rawBlock = shieldDef.blockPct + (armorStats.setBonus && armorStats.setBonus.blockBonus ? armorStats.setBonus.blockBonus : 0);
        const blockPct = Math.min(0.95, rawBlock);
        const reduced = Math.max(0, Math.round(amount * (1 - blockPct)));
        player.stamina = Math.max(0, player.stamina - blockStamCost);
        player.hp = Math.max(0, player.hp - reduced);
        const shieldMax = Math.round((shieldDef.maxDurability || 100) * (profMods.shieldDurMult || 1.0));
        if (player.offhand.durability === undefined) player.offhand.durability = shieldMax;
        player.offhand.durability -= 1;
        if (player.offhand.durability <= 0) {
            player.offhand = null;
            syncEquippedVisuals(player);
            showToast(`Your ${shieldDef.name} shattered!`);
        }
        if (window.AE.recordProfEvent) window.AE.recordProfEvent(player, 'blocks', 1, showToast);
        const thorns = (shieldDef.thornsDmg || 0) + (armorStats.thornsDmg || 0);
        if (attacker && attacker.hp > 0 && window.AE.applyStatusEffect) {
            if (armorStats.runes && armorStats.runes.mults && armorStats.runes.mults.sulfur > 0) window.AE.applyStatusEffect(attacker, 'burn', { timer: 3.0, dps: 6 });
            if (armorStats.runes && armorStats.runes.mults && armorStats.runes.mults.crystal > 0) window.AE.applyStatusEffect(attacker, 'chill', { timer: 3.0, slowPct: 0.35 });
        }
        engine.addShake(0.11);
        particles.spawnBurst(player.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), offId === 'wood_shield' ? 0xb07c48 : 0xfacc15, 9);
        if (soundEngine && soundEngine.playMiningHit) soundEngine.playMiningHit(offId === 'wood_shield' ? 'wood' : 'metal');
        spawnFloatingPopup(player.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), reduced > 0 ? `Blocked! -${reduced}` : 'Blocked!', 'crit');
        onInventoryChange();
        if (player.hp <= 0) triggerPlayerDeath(reason);
        return { blocked: true, parried: false, damageTaken: reduced, reflectDmg: thorns };
    }

    const isDungeonAttacker = Boolean(attacker && (attacker.kind === 'ruin_sentinel' || attacker.kind === 'ancient_warden' || attacker.kind === 'cave_stalker'));
    const armorPct = isDungeonAttacker ? (armorStats.dungeonArmorPct || armorStats.armorPct || 0) : (armorStats.armorPct || 0);
    const finalDmg = Math.max(1, Math.round(amount * (1 - armorPct)));
    player.hp = Math.max(0, player.hp - finalDmg);
    if (window.AE.degradeEquippedArmor) window.AE.degradeEquippedArmor(player, onInventoryChange, showToast);
    if (attacker && attacker.hp > 0) {
        if (armorStats.thornsDmg > 0) attacker.hp = Math.max(1, attacker.hp - armorStats.thornsDmg);
        if (window.AE.applyStatusEffect && armorStats.runes && armorStats.runes.mults) {
            if (armorStats.runes.mults.sulfur > 0) window.AE.applyStatusEffect(attacker, 'burn', { timer: 3.0, dps: 6 });
            if (armorStats.runes.mults.crystal > 0) window.AE.applyStatusEffect(attacker, 'chill', { timer: 3.0, slowPct: 0.35 });
        }
    }
    if (window.AE.cancelFishingMinigame && player.fishing && player.fishing.active) {
        window.AE.cancelFishingMinigame(player, showToast, 'Fishing line snapped when you took damage!');
    }
    engine.addShake(0.22 * Math.max(0.25, 1 - (armorStats.staggerResist || 0)));
    spawnFloatingPopup(player.pos, armorPct > 0 ? `-${finalDmg} (Armor)` : `-${finalDmg}`, 'dmg');
    showToast(reason);
    if (player.hp <= 0) triggerPlayerDeath(reason);
    return { blocked: false, parried: false, damageTaken: finalDmg };
}

function triggerPlayerDeath(customReason) {
    if (!player.alive) return;
    player.alive = false;
    player.bowCharging = false;
    player.bowCharge = 0;
    player.isBlocking = false;
    player._rmbBlocking = false;
    if (window.AE.cancelFishingMinigame) window.AE.cancelFishingMinigame(player, null);
    if (window.AE.closeWorkstationUI) window.AE.closeWorkstationUI();
    if (document.pointerLockElement) document.exitPointerLock();
    clearEntitySelection(world, engine);
    if (!world.respawnPos) clearSavedExpedition();

    let reason = customReason || 'Succumbed to the harsh elements of Aethelgard.';
    if (!customReason) {
        if (player.oxygen <= 0) reason = 'Drowned beneath the cold waters of Aethelgard.';
        else if (player.bleeding > 0) reason = 'Unchecked bleeding from predator wounds claimed your life.';
        else if (player.bodyTemp < 34.5) reason = 'Hypothermia claimed your strength in the biting cold.';
        else if (player.thirst <= 0) reason = 'Severe dehydration overwhelmed your body.';
        else if (player.hunger <= 0) reason = 'Starvation exhausted your final reserves.';
    }

    let discoveredWs = 0;
    for (const p of world.pois.values()) if (p.type === 'waystone' && p.discovered) discoveredWs++;
    document.getElementById('death-cause').textContent = reason;
    document.getElementById('stat-days').textContent = world.day;
    document.getElementById('stat-dist').textContent = `${Math.round(player.distanceTraveled)}m`;
    document.getElementById('stat-waystones').textContent = discoveredWs;
    document.getElementById('death-dialog').showModal();
}

// Complete Permadeath Reset (clears projectiles, popups, stance, structures, POIs, chart, codex)
function respawnExpedition() {
    document.getElementById('death-dialog').close();
    if (world.respawnPos) {
        player.alive = true;
        player.hp = player.maxHp;
        player.stamina = player.maxStamina;
        player.hunger = Math.max(65, player.hunger);
        player.thirst = Math.max(65, player.thirst);
        player.bodyTemp = 37.0;
        player.bleeding = 0;
        player.fatigue = 0;
        player.clothingCondition = Math.max(player.clothingCondition || 1.0, 0.75);
        player.sickness = 0;
        player.fracture = 0;
        player.infection = 0;
        player._bleedDur = 0;
        player.hotIngots = 0;
        player.buffs = { vigor: 0, calm: 0 };
        if (window.AE.cancelFishingMinigame) window.AE.cancelFishingMinigame(player, null);
        player.oxygen = player.maxOxygen || 100;
        player.headUnderwater = false;
        player.isBlocking = false;
        player._rmbBlocking = false;
        player.pos.set(world.respawnPos.x, world.respawnPos.y, world.respawnPos.z);
        player.velY = 0;
        updateLoadedChunks(player.pos, world, engine, spawnWildlifeCb, paintChunkMap, true);
        showToast('Awoke at your Wilderness Camp Bed!');
        return;
    }

    for (const s of world.structures) { engine.scene.remove(s.mesh); disposeObject3D(s.mesh); }
    world.structures.length = 0;
    world.structureMap.clear();
    for (const c of world.carcasses) { engine.entitiesGroup.remove(c.mesh); disposeObject3D(c.mesh); }
    world.carcasses.length = 0;
    for (const a of world.animals) { engine.entitiesGroup.remove(a.mesh); disposeObject3D(a.mesh); }
    world.animals.length = 0;
    if (world.dungeonEnemies) {
        for (const de of world.dungeonEnemies) { if (de.mesh) { engine.entitiesGroup.remove(de.mesh); disposeObject3D(de.mesh); } }
        world.dungeonEnemies.length = 0;
    }
    if (world.spawnedDungeonPOIs && world.spawnedDungeonPOIs.clear) world.spawnedDungeonPOIs.clear();
    player.offhand = null;
    player.oxygen = player.maxOxygen || 100;
    player.headUnderwater = false;
    player.isBlocking = false;
    player._rmbBlocking = false;
    world._lastWildlifeSpawnAt = 0;
    for (const p of world.projectiles) engine.fxGroup.remove(p.mesh);
    world.projectiles.length = 0;
    for (const key of Array.from(world.chunks.keys())) unloadChunk(key, world, engine);
    clearFloatingPopups();

    world.day = 1;
    world.timeOfDay = 8.0;
    world.seasonIndex = 0;
    world.dayInSeason = 1;
    world.lastRestHour = -10;
    world.waterFrozen = false;
    world.weather = WEATHER_TYPES.CLEAR;
    world.waypoint = null;
    engine.waypointBeacon.visible = false;
    world.harvestedTiles.clear();
    world.voxelEdits.clear();
    world.voxelEditsByChunk.clear();
    world.seasonRebuildQueue.length = 0;
    world.exploredChunks.clear();
    world.pois.clear();
    world.prospectPins = [];
    world.charcoalPits = [];
    world._engineRef = engine;
    world.codex = { biomes: new Set(), species: new Set(), craftedTier2: false, reachedWinter: false };
    clearMapCache();

    clearSavedExpedition();
    world.seed = setWorldSeed(generateRandomSeed());
    const safe = findSafeSpawnLocation(0, true);
    world.spawnPos.copy(safe);
    player.pos.copy(safe);
    engine.camState.fpSmoothY = null;
    player.maxHp = 100;
    player.maxStamina = 100;
    player.hp = 100;
    player.stamina = 100;
    player.hunger = 88;
    player.thirst = 92;
    player.bodyTemp = 37.0;
    player.wetness = 0;
    player.bleeding = 0;
    player.sickness = 0;
    player.fracture = 0;
    player.infection = 0;
    player._bleedDur = 0;
    player.hotIngots = 0;
    player.buffs = { vigor: 0, calm: 0 };
    player.equippedHelmet = null;
    player.equippedChest = null;
    player.equippedBoots = null;
    player.equippedCloak = null;
    player.baseMaxHp = 100;
    player.maxHp = 100;
    player.hp = 100;
    player.profStats = window.AE.createProfStats ? window.AE.createProfStats() : {};
    player.professions = window.AE.createProfessionState ? window.AE.createProfessionState() : { unlocked: [], slots: { combat: [null, null], support: [null, null], auxiliary: [null] }, fused: [] };
    world.tamedWolf = null;
    if (window.AE.cancelFishingMinigame) window.AE.cancelFishingMinigame(player, null);
    if (window.AE.syncPlayerArmorVisuals) window.AE.syncPlayerArmorVisuals(player);
    player.spoilTimer = 0;
    player.stallTimer = 0;
    player.waterskinCharges = 3;
    player.distanceTraveled = 0;
    player.targetPos = null;
    if (player.path) player.path.length = 0;
    player.isCrouching = false;
    player.velY = 0;
    player.isGrounded = true;
    player.coyoteTimer = 0;
    player.jumpBuffer = 0;
    player.fallStartY = safe.y;
    player.isSprinting = false;
    player.dodgeTimer = 0;
    player.dodgeCooldown = 0;
    player.swingTimer = 0;
    player.trackerTimer = 0;
    player.bowCharging = false;
    player.bowCharge = 0;
    player.selectedSlot = 0;
    player.inventory = [
        { id: 'stick', count: 3 },
        { id: 'flint', count: 2 },
        { id: 'fiber', count: 2 },
        { id: 'berries', count: 3 }
    ];
    player.alive = true;

    syncEquippedVisuals(player);
    world._onInventoryChange = onInventoryChange;
    onInventoryChange();
    updateLoadedChunks(player.pos, world, engine, spawnWildlifeCb, paintChunkMap, true);
for (const s of world.structures) { const t = getTileAt(s.wx, s.wz); if (t) { s.tile = t; t.structure = s; } }
    spawnWildlifeNear(player.pos.x, player.pos.z, true, world, engine, player.pos, getTileAt, isWalkable);
    showToast('A new expedition begins in the open valley.');
}

function spawnWildlifeCb(cx, cz, isInit) {
    spawnWildlifeNear(cx, cz, isInit, world, engine, player.pos, getTileAt, isWalkable);
}

// --- PERSPECTIVE & CAMERA CONTROLS (Fixed 180° ISO -> FP Orientation!) ---
function toggleCameraPerspective() {
    engine.camState.mode = engine.camState.mode === 'iso' ? 'fp' : 'iso';
    const isFp = engine.camState.mode === 'fp';
    engine.activeCamera = isFp ? engine.fpCamera : engine.isoCamera;

    document.getElementById('view-mode-label').textContent = isFp ? '1ST' : 'ISO';

    if (isFp) {
        engine.camState.fpYaw = player.facing + Math.PI;
        engine.camState.fpPitch = -0.05;
        engine.camState.fpSmoothY = null;
        if (player.mesh) player.mesh.visible = false;
        if (player.fpRig) player.fpRig.visible = true;
        showToast('First-Person View (Click canvas for pointer-lock look, Esc to release).');
    } else {
        if (document.pointerLockElement) document.exitPointerLock();
        engine.camState.angle = engine.camState.fpYaw;
        engine.camState.targetAngle = engine.camState.fpYaw;
        if (player.mesh) player.mesh.visible = true;
        if (player.fpRig) player.fpRig.visible = false;
        showToast('Isometric Tactical View restored.');
    }
    syncEquippedVisuals(player);
}

function adjustZoom(delta) {
    if (engine.camState.mode === 'fp') {
        engine.camState.baseFpFov = THREE.MathUtils.clamp(engine.camState.baseFpFov - delta * 20, 46, 82);
        engine.fpCamera.fov = engine.camState.baseFpFov;
        engine.fpCamera.updateProjectionMatrix();
        return;
    }
    engine.camState.targetZoom = THREE.MathUtils.clamp(
        engine.camState.targetZoom + delta,
        engine.camState.minZoom,
        engine.camState.maxZoom
    );
}

function setTimeScale(scale) {
    world.timeScale = scale;
    document.querySelectorAll('.speed-btn').forEach(b => {
        b.classList.toggle('active', Number(b.dataset.speed) === scale);
    });
}

// --- BOW AIMING & SHOOTING ---
function getAimDirection() {
    if (engine.camState.mode === 'fp') {
        return new THREE.Vector3(0, 0, -1).applyQuaternion(engine.fpCamera.quaternion).normalize();
    }
    raycaster.setFromCamera(pointer, engine.activeCamera);

    const nearTerrain = engine.terrainGroup.children.filter(c => c.userData.type === 'terrainChunk' && Math.abs(c.userData.cx * 16 - player.pos.x) < 52 && Math.abs(c.userData.cz * 16 - player.pos.z) < 52);
    const tHits = raycaster.intersectObjects(nearTerrain, false);
    if (tHits.length > 0) {
        const d = tHits[0].point.clone().sub(player.pos);
        d.y = (tHits[0].point.y + 0.55) - (player.pos.y + 1.1);
        return d.normalize();
    }

    _aimPlane.constant = -player.pos.y;
    const hit = raycaster.ray.intersectPlane(_aimPlane, _aimTarget);
    if (hit) {
        const d = _aimTarget.clone().sub(player.pos);
        d.y = 0.02;
        return d.normalize();
    }
    return new THREE.Vector3(Math.sin(player.facing), 0.02, Math.cos(player.facing)).normalize();
}

function releaseBowShot() {
    if (!player.bowCharging) return;
    const charge = player.bowCharge;
    player.bowCharging = false;
    player.bowCharge = 0;

    if (charge < 0.16) return;
    const heldSlot = player.inventory[player.selectedSlot];
    const hasRecurve = (heldSlot && heldSlot.id === 'recurve_bow') || hasItem(player, 'recurve_bow');
    const bowSlot = (heldSlot && (heldSlot.id === 'bow' || heldSlot.id === 'recurve_bow'))
        ? heldSlot
        : (player.inventory.find(i => i && (i.id === 'recurve_bow' || i.id === 'bow')) || null);
    if (!bowSlot || !hasItem(player, 'arrow', 1)) {
        showToast('Need a Bow and Flint Arrows.');
        return;
    }
    consumeItem(player, 'arrow', 1, onInventoryChange);
    if (window.AE.deductToolDurability) window.AE.deductToolDurability(player, bowSlot, onInventoryChange, showToast);
    fireArrow(player, world, engine, getAimDirection(), charge, hasRecurve, false, bowSlot);
}

function fireCrossbowShot(xbowSlot) {
    if (!xbowSlot || (player.crossbowCooldown || 0) > 0) return;
    if (!hasItem(player, 'bolt', 1)) {
        showToast('Craft Crossbow Bolts to fire your Crossbow.');
        return;
    }
    const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
    const reloadScale = (profMods && profMods.drawRateMult) ? profMods.drawRateMult : 1.0;
    player.crossbowCooldown = 1.20 / reloadScale;
    player.swingTimer = 0.16;
    consumeItem(player, 'bolt', 1, onInventoryChange);
    if (window.AE.deductToolDurability) window.AE.deductToolDurability(player, xbowSlot, onInventoryChange, showToast);
    fireArrow(player, world, engine, getAimDirection(), 1.0, false, true, xbowSlot);
}

// --- FAST CLICK HANDLER (Nearby Animals + Carcasses + 3D Voxel Terrain) ---
function updatePointer(e) {
    cursorPos.x = e.clientX;
    cursorPos.y = e.clientY;
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
}

function handleWorldClick() {
    raycaster.setFromCamera(pointer, engine.activeCamera);

    // 1. Check nearby animals AND carcasses
    const nearbyMeshes = [];
    for (let i = 0; i < world.animals.length; i++) {
        if (world.animals[i].pos.distanceTo(player.pos) < 30) nearbyMeshes.push(world.animals[i].mesh);
    }
    for (let i = 0; i < world.carcasses.length; i++) {
        if (world.carcasses[i].pos.distanceTo(player.pos) < 30) nearbyMeshes.push(world.carcasses[i].mesh);
    }

    if (nearbyMeshes.length > 0) {
        const hits = raycaster.intersectObjects(nearbyMeshes, true);
        if (hits.length > 0 && hits[0].object.userData) {
            const ud = hits[0].object.userData;
            if (ud.animal) {
                selectEntityForInspection(ud.animal, world);
                if (player.pos.distanceTo(ud.animal.pos) < 3.1) {
                    performContextAction(player, world, engine, particles, getTileAt, findNearestWaterTile, onKillAnimal, onInventoryChange, paintMapTile, paintChunkMap, spawnFloatingPopup, showToast);
                }
                return;
            }
            if (ud.carcass) {
                clearEntitySelection(world, engine);
                if (player.pos.distanceTo(ud.carcass.pos) < 2.4) {
                    performContextAction(player, world, engine, particles, getTileAt, findNearestWaterTile, onKillAnimal, onInventoryChange, paintMapTile, paintChunkMap, spawnFloatingPopup, showToast);
                } else {
                    player.targetPos = ud.carcass.pos.clone();
                    engine.targetMarker.position.set(ud.carcass.pos.x, ud.carcass.pos.y + 0.04, ud.carcass.pos.z);
                    engine.targetMarker.visible = true;
                }
                return;
            }
        }
    }

    clearEntitySelection(world, engine);

    // Break ambient grass/ferns/flowers/cattails in ISO mode if clicking within reach!
    const isoAim = window.AE.getTargetedBlock ? window.AE.getTargetedBlock(player, world, engine, raycaster, pointer) : null;
    if (isoAim && Math.hypot(isoAim.x + 0.5 - player.pos.x, isoAim.z + 0.5 - player.pos.z) <= 5.2 && window.AE.breakAmbientFoliageAt && window.AE.breakAmbientFoliageAt(world, isoAim.x, isoAim.z, particles, player, onInventoryChange, false)) {
        return;
    }

    // 2. Raycast against face-culled 3D voxel terrain chunk meshes
    const nearTerrain = engine.terrainGroup.children.filter(c => c.userData.type === 'terrainChunk' && Math.abs(c.userData.cx * 16 - player.pos.x) < 52 && Math.abs(c.userData.cz * 16 - player.pos.z) < 52);
    const terrainHits = raycaster.intersectObjects(nearTerrain, false);
    if (terrainHits.length > 0) {
        const hit = terrainHits[0];
        const fn = hit.face ? hit.face.normal : { x: 0, y: 1, z: 0 };
        const bx = Math.floor(hit.point.x - fn.x * 0.02);
        const bz = Math.floor(hit.point.z - fn.z * 0.02);
        const tile = getTileAt(bx, bz);
        if (!tile) return;

        if (tile.prop) {
            if (player.pos.distanceTo(tile.prop.pos) < 3.25) {
                performContextAction(player, world, engine, particles, getTileAt, findNearestWaterTile, onKillAnimal, onInventoryChange, paintMapTile, paintChunkMap, spawnFloatingPopup, showToast, tile.prop);
                return;
            }
            if (tile.prop.blocking) {
                const adj = findNearestAdjacentWalkable(tile.wx, tile.wz);
                if (adj) {
                    player.targetPos = new THREE.Vector3(adj.wx + 0.5, adj.height, adj.wz + 0.5);
                    engine.targetMarker.position.set(adj.wx + 0.5, adj.height + 0.04, adj.wz + 0.5);
                    engine.targetMarker.visible = true;
                }
                return;
            }
        }

        if (isWalkable(tile)) {
            const targetY = Math.floor(hit.point.y + fn.y * 0.02);
            player.targetPos = new THREE.Vector3(tile.wx + 0.5, targetY, tile.wz + 0.5);
            if (player.path) player.path.length = 0;
            engine.targetMarker.position.set(tile.wx + 0.5, targetY + 0.04, tile.wz + 0.5);
            engine.targetMarker.visible = true;
        }
    }
}

function bindUIAndControls() {
    document.querySelectorAll('.speed-btn').forEach(b => {
        b.addEventListener('click', () => setTimeScale(Number(b.dataset.speed)));
    });
    const openAtlasMap = () => {
        if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
        document.body.style.cursor = 'default';
        document.getElementById('map-dialog').showModal();
        renderFullWorldMap(player, world);
    };
    document.getElementById('btn-open-map').addEventListener('click', openAtlasMap);
    const watchBtn = document.getElementById('watch-case-btn');
    if (watchBtn) {
        const flipWatch = () => {
            const w = document.getElementById('wrist-watch');
            if (!w) return;
            const isM2 = w.classList.contains('mode-2');
            w.classList.toggle('mode-2', !isM2);
            w.classList.toggle('mode-1', isM2);
            if (window.AE.soundEngine && window.AE.soundEngine.playUiClick) window.AE.soundEngine.playUiClick();
            showToast(isM2 ? 'Field Watch: Compact Dial' : 'Field Watch: Chronometer Telemetry');
        };
        watchBtn.addEventListener('click', flipWatch);
        watchBtn.addEventListener('keydown', e => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flipWatch(); }
        });
    }
    const wsBackdrop = document.getElementById('workstation-modal');
    if (wsBackdrop) {
        wsBackdrop.addEventListener('click', e => {
            if (e.target === wsBackdrop && window.AE.closeWorkstationUI) window.AE.closeWorkstationUI();
        });
    }
    document.getElementById('btn-close-map').addEventListener('click', () => document.getElementById('map-dialog').close());
    const qOrder = ['low', 'med', 'high'];
    let qIdx = 1;
    const qBtn = document.getElementById('btn-quality');
    const qLbl = document.getElementById('quality-label');
    if (qBtn && engine.setQualityPreset) {
        engine.setQualityPreset('med');
        qBtn.addEventListener('click', () => {
            qIdx = (qIdx + 1) % qOrder.length;
            const p = qOrder[qIdx];
            engine.setQualityPreset(p);
            if (qLbl) qLbl.textContent = p.toUpperCase();
            const gpu = engine.gpuInfo ? engine.gpuInfo.renderer : 'WebGL GPU';
            showToast(`Graphics: ${p.toUpperCase()} · GPU: ${gpu.slice(0, 42)}`);
        });
    }
    document.getElementById('btn-view-mode').addEventListener('click', toggleCameraPerspective);
    document.getElementById('btn-zoom-in').addEventListener('click', () => adjustZoom(0.24));
    document.getElementById('btn-zoom-out').addEventListener('click', () => adjustZoom(-0.24));
    const vcBtn = document.getElementById('btn-voxel-craft');
    if (vcBtn) vcBtn.addEventListener('click', () => {
        if (window.AE.openVoxelCraftUI) window.AE.openVoxelCraftUI('knap', player, world, onInventoryChange, showToast, engine, '');
        const pop = document.getElementById('settings-popover');
        if (pop) pop.classList.add('hidden');
    });
    document.getElementById('btn-tracker').addEventListener('click', () => {
        player.trackerTimer = 8.0;
        soundEngine.playTone(620, 0.2, 'sine', 0.05);
        showToast('Tracker Sense active — highlighting nearby wildlife.');
    });
    const unlockAudioOnFirstGesture = () => {
        if (soundEngine && soundEngine.enabled) {
            if (soundEngine.init) soundEngine.init();
            if (soundEngine.ctx && soundEngine.ctx.state === 'suspended') soundEngine.ctx.resume().catch(() => {});
        }
        window.removeEventListener('pointerdown', unlockAudioOnFirstGesture);
        window.removeEventListener('keydown', unlockAudioOnFirstGesture);
    };
    window.addEventListener('pointerdown', unlockAudioOnFirstGesture);
    window.addEventListener('keydown', unlockAudioOnFirstGesture);

    document.getElementById('btn-audio').addEventListener('click', () => {
        const on = soundEngine.toggle();
        document.getElementById('audio-icon-off').classList.toggle('hidden', on);
        document.getElementById('audio-icon-on').classList.toggle('hidden', !on);
    });
    document.getElementById('btn-save').addEventListener('click', () => {
        showToast(saveExpedition(player, world) ? 'Expedition saved.' : 'Could not save expedition.');
    });
    document.getElementById('btn-new-world').addEventListener('click', () => {
        world.respawnPos = null;
        respawnExpedition();
    });
    const gearBtn = document.getElementById('btn-settings-gear');
    const gearPop = document.getElementById('settings-popover');
    if (gearBtn && gearPop) {
        gearBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            gearPop.classList.toggle('hidden');
        });
        document.addEventListener('click', (ev) => {
            if (!gearPop.classList.contains('hidden') && !gearPop.contains(ev.target) && ev.target !== gearBtn) {
                gearPop.classList.add('hidden');
            }
        });
    }
    const wsCloseBtn = document.getElementById('btn-close-ws');
    if (wsCloseBtn) wsCloseBtn.addEventListener('click', () => { if (window.AE.closeWorkstationUI) window.AE.closeWorkstationUI(); });
    document.getElementById('btn-guide').addEventListener('click', () => {
        renderCodexSummary(world);
        document.getElementById('guide-dialog').showModal();
    });
    document.getElementById('btn-close-guide').addEventListener('click', () => document.getElementById('guide-dialog').close());
    document.getElementById('btn-close-inspector').addEventListener('click', () => clearEntitySelection(world, engine));
    document.getElementById('btn-respawn').addEventListener('click', respawnExpedition);

    document.getElementById('btn-action').addEventListener('click', () => {
        performContextAction(player, world, engine, particles, getTileAt, findNearestWaterTile, onKillAnimal, onInventoryChange, paintMapTile, paintChunkMap, spawnFloatingPopup, showToast);
    });
    document.getElementById('btn-mine').addEventListener('click', () => {
        const hitB = window.AE.getTargetedBlock ? window.AE.getTargetedBlock(player, world, engine, raycaster, pointer) : null;
        if (hitB && window.AE.breakAmbientFoliageAt && window.AE.breakAmbientFoliageAt(world, hitB.x, hitB.z, particles, player, onInventoryChange, false)) return;
        performTerrainMine(player, world, engine, particles, raycaster, pointer, onInventoryChange, spawnFloatingPopup, showToast);
    });
    document.getElementById('btn-place').addEventListener('click', tryPlaceBlock);
    document.getElementById('btn-dodge').addEventListener('click', () => triggerDodgeRoll(player, world, keysPressed, engine.camState, particles));

    window.AE.openCraftingStation = (station, stationKey) => {
        const wsStations = ['furnace', 'table', 'campfire', 'bloomery', 'anvil', 'runeforge'];
        const targetType = wsStations.includes(station) ? station : 'hand';
        if (window.AE.openWorkstationUI) {
            const key = stationKey || (targetType === 'hand' ? 'player_hand' : `${targetType}_${Math.floor(player.pos.x / 4)}_${Math.floor(player.pos.z / 4)}`);
            window.AE.openWorkstationUI(targetType, key, player, onInventoryChange, showToast);
        }
    };
    function toggleInventoryWindow(mode = 'inventory') {
        if (window.AE.isWorkstationOpen && window.AE.isWorkstationOpen()) {
            const curType = window.AE.getActiveWorkstationType ? window.AE.getActiveWorkstationType() : null;
            if (curType === mode) {
                window.AE.closeWorkstationUI();
            } else if (window.AE.openWorkstationUI) {
                window.AE.openWorkstationUI(mode, mode === 'hand' ? 'player_hand' : 'player_inv', player, onInventoryChange, showToast);
            }
        } else if (window.AE.openWorkstationUI) {
            window.AE.openWorkstationUI(mode, mode === 'hand' ? 'player_hand' : 'player_inv', player, onInventoryChange, showToast);
        }
    }
    document.getElementById('btn-craft-toggle').addEventListener('click', () => toggleInventoryWindow('hand'));
    document.getElementById('btn-satchel-toggle').addEventListener('click', () => toggleInventoryWindow('inventory'));
    const profBtn = document.getElementById('btn-professions');
    if (profBtn) profBtn.addEventListener('click', () => {
        const gp = document.getElementById('settings-popover');
        if (gp) gp.classList.add('hidden');
        if (window.AE.toggleProfessionsModal) window.AE.toggleProfessionsModal(player, world, onInventoryChange, showToast);
    });
    const closeProfBtn = document.getElementById('btn-close-prof');
    if (closeProfBtn) closeProfBtn.addEventListener('click', () => {
        if (window.AE.toggleProfessionsModal) window.AE.toggleProfessionsModal(player, world, onInventoryChange, showToast, true);
    });

    bindWorldMapClicks(player, world, engine, (poi) => {
        const landX = Math.floor(poi.wx) + 2.5;
        const landZ = Math.floor(poi.wz) + 0.5;
        const estH = sampleTerrainAt(Math.floor(landX), Math.floor(landZ), world.seasonIndex).height;
        player.pos.set(landX, estH, landZ);
        updateLoadedChunks(player.pos, world, engine, spawnWildlifeCb, paintChunkMap, true);
        const landH = getColumnSurfaceY(world, landX, landZ);
        player.pos.set(landX, landH, landZ);
        engine.camState.fpSmoothY = null;
        player.velY = 0;
        player.isGrounded = true;
        player.fallStartY = landH;
        player.targetPos = null;
        engine.targetMarker.visible = false;
        showToast(`Fast-traveled to ${poi.name}.`);
    }, showToast);

    window.addEventListener('keydown', e => {
        if (e.code === 'Escape' && window.AE.isInWorldCraftActive && window.AE.isInWorldCraftActive()) { window.AE.clearInWorldCraft(engine); return; }
        if (e.code === 'Escape' && window.AE.isVoxelCraftOpen && window.AE.isVoxelCraftOpen()) { window.AE.closeVoxelCraftUI(); return; }
        if (e.code === 'Escape') {
            const profModal = document.getElementById('professions-modal');
            if (profModal && !profModal.classList.contains('hidden')) {
                profModal.classList.add('hidden');
                return;
            }
            if (window.AE.isWorkstationOpen && window.AE.isWorkstationOpen()) { window.AE.closeWorkstationUI(); return; }
            const gp = document.getElementById('settings-popover');
            if (gp && !gp.classList.contains('hidden')) { gp.classList.add('hidden'); return; }
        }
        if (e.code === 'KeyU' || e.code === 'Quote' || e.key === "'") {
            const w = document.getElementById('wrist-watch');
            if (w) {
                const isM2 = w.classList.contains('mode-2');
                w.classList.toggle('mode-2', !isM2);
                w.classList.toggle('mode-1', isM2);
                if (window.AE.soundEngine && window.AE.soundEngine.playUiClick) window.AE.soundEngine.playUiClick();
                showToast(isM2 ? 'Field Watch: Compact Dial' : 'Field Watch: Chronometer Telemetry');
            }
            return;
        }
        if (e.code === 'Tab') {
            e.preventDefault();
            if (window.AE.isWorkstationOpen && window.AE.isWorkstationOpen()) { window.AE.closeWorkstationUI(); return; }
            document.getElementById('btn-satchel-toggle').click();
            return;
        }
        if (e.key === '?' || (e.code === 'Slash' && e.shiftKey)) {
            const gd = document.getElementById('guide-dialog');
            if (gd) { if (gd.open) gd.close(); else gd.showModal(); }
            return;
        }
        if ((window.AE.isWorkstationOpen && window.AE.isWorkstationOpen()) || document.querySelector('dialog[open]') || !player.alive) {
            if (e.code === 'KeyI' && window.AE.isWorkstationOpen && window.AE.isWorkstationOpen()) { toggleInventoryWindow('inventory'); return; }
            if (e.code === 'KeyB' && window.AE.isWorkstationOpen && window.AE.isWorkstationOpen()) { toggleInventoryWindow('hand'); return; }
            if (e.code !== 'KeyM' && e.code !== 'Escape') return;
        }
        keysPressed[e.code] = true;
        if (e.code === 'Escape') {
            clearEntitySelection(world, engine);
            if (window.AE.isWorkstationOpen && window.AE.isWorkstationOpen()) window.AE.closeWorkstationUI();
        }
        if (e.code === 'KeyV') toggleCameraPerspective();
        if (e.code === 'KeyM') {
            const dlg = document.getElementById('map-dialog');
            if (dlg.open) dlg.close();
            else {
                if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
                document.body.style.cursor = 'default';
                dlg.showModal();
                renderFullWorldMap(player, world);
            }
        }
        if (e.code === 'KeyI' || e.code === 'Tab') {
            if (e.code === 'Tab') e.preventDefault();
            toggleInventoryWindow('inventory');
        }
        if (e.code === 'KeyN') {
            e.preventDefault();
            if (window.AE.isVoxelCraftOpen && window.AE.isVoxelCraftOpen()) {
                window.AE.closeVoxelCraftUI();
            } else if (window.AE.openVoxelCraftUI) {
                const held = player.inventory[player.selectedSlot];
                const hid = held ? held.id : '';
                if (window.AE.startInWorldGroundCraft) {
                    if (hid === 'flint' || hid === 'obsidian' || hid === 'stone' || hid === 'basalt') {
                        window.AE.startInWorldGroundCraft('knap', hid, player, world, engine, particles, raycaster, pointer, onInventoryChange, showToast, spawnFloatingPopup);
                        return;
                    }
                    if (hid === 'red_clay' || hid === 'blue_clay' || hid === 'fire_clay') {
                        window.AE.startInWorldGroundCraft('clay', hid, player, world, engine, particles, raycaster, pointer, onInventoryChange, showToast, spawnFloatingPopup);
                        return;
                    }
                    if (/^raw_/.test(hid) && window.AE.startInWorldPitKiln) {
                        window.AE.startInWorldPitKiln(hid, player, world, engine, raycaster, pointer, onInventoryChange, showToast);
                        return;
                    }
                }
                let autoTab = 'kiln';
                if (/red_clay|blue_clay|fire_clay/.test(hid)) autoTab = 'clay';
                else if (/^raw_|oak_log|pine_log|birch_log/.test(hid)) autoTab = 'kiln';
                else if (/iron_bloom|blister_steel|ingot$/.test(hid)) autoTab = 'smith';
                else if (/crucible|nugget|_ore/.test(hid)) autoTab = 'steel';
                else if (/crock|potash|compost|honeycomb|milk|berries|cooked_meat/.test(hid)) autoTab = 'eco';
                else if (/chisel|windmill|helve|quern|pulverizer/.test(hid)) autoTab = 'power';
                window.AE.openVoxelCraftUI(autoTab, player, world, onInventoryChange, showToast, engine, hid);
            }
            return;
        }
        if (e.code === 'KeyB') {
            toggleInventoryWindow('hand');
        }
        if (e.code === 'KeyJ') {
            if (window.AE.toggleProfessionsModal) window.AE.toggleProfessionsModal(player, world, onInventoryChange, showToast);
        }
        if (e.code === 'KeyC' && !e.repeat && !player.isSwimming) {
            if (player.isCrouching && !canStandUp(player, world)) {
                showToast('Not enough headroom to stand.');
            } else {
                player.isCrouching = !player.isCrouching;
                showToast(player.isCrouching ? 'Crouch stealth engaged.' : 'Standing posture.');
            }
        }
        if (e.code === 'KeyF' && window.AE.cycleInWorldClayBrush && window.AE.cycleInWorldClayBrush()) return;
        if (e.code === 'KeyF' && !(player.offhand && ITEMS[player.offhand.id] && ITEMS[player.offhand.id].blockPct)) triggerDodgeRoll(player, world, keysPressed, engine.camState, particles);
        if (e.code === 'KeyP') {
            const held = player.inventory[player.selectedSlot];
            if (held && held.id === 'prospect_pick' && window.AE.toggleProspectorMode) {
                window.AE.toggleProspectorMode(showToast);
            }
        }
        if (e.code === 'KeyQ') {
            player.trackerTimer = 8.0;
            soundEngine.playTone(620, 0.2, 'sine', 0.05);
            showToast('Tracker Sense active.');
        }
        if (e.code === 'F5') {
            e.preventDefault();
            showToast(saveExpedition(player, world) ? 'Expedition saved.' : 'Save failed.');
        }
        if (e.code === 'Space') {
            e.preventDefault();
            if (player.fishing && player.fishing.active && window.AE.resolveFishingStrike) {
                window.AE.resolveFishingStrike(player, particles, soundEngine, onInventoryChange, spawnFloatingPopup, showToast);
            } else {
                triggerJump(player);
            }
        }
        if (e.code === 'KeyK') {
            if (world.tamedWolf && window.AE.tryTameOrCommandWolf) {
                window.AE.tryTameOrCommandWolf(world.tamedWolf, player, world, particles, soundEngine, onInventoryChange, spawnFloatingPopup, showToast);
            } else {
                showToast('Feed Roasted Venison (E) to a nearby Timber/Arctic Wolf to tame a companion.');
            }
        }
        if (e.code === 'KeyE') {
            if (player.fishing && player.fishing.active && window.AE.resolveFishingStrike) {
                window.AE.resolveFishingStrike(player, particles, soundEngine, onInventoryChange, spawnFloatingPopup, showToast);
                return;
            }
            if (window.AE.tryTameOrCommandWolf && world.animals) {
                const nearWolf = world.animals.find(a => (a.species === 'wolf' || a.species === 'arctic_wolf') && a.hp > 0 && a.pos.distanceTo(player.pos) < 3.4 && (a.isTamed || hasItem(player, 'cooked_meat', 1)));
                if (nearWolf && window.AE.tryTameOrCommandWolf(nearWolf, player, world, particles, soundEngine, onInventoryChange, spawnFloatingPopup, showToast)) return;
            }
            performContextAction(player, world, engine, particles, getTileAt, findNearestWaterTile, onKillAnimal, onInventoryChange, paintMapTile, paintChunkMap, spawnFloatingPopup, showToast);
        }
        if (e.code === 'KeyG') {
            const aimB = window.AE.getTargetedBlock ? window.AE.getTargetedBlock(player, world, engine, raycaster, pointer) : null;
            if (aimB && window.AE.breakAmbientFoliageAt && window.AE.breakAmbientFoliageAt(world, aimB.x, aimB.z, particles, player, onInventoryChange, false)) return;
            performTerrainMine(player, world, engine, particles, raycaster, pointer, onInventoryChange, spawnFloatingPopup, showToast);
        }
        if (e.code === 'KeyX') {
            if (window.AE.swapOffhand) window.AE.swapOffhand(player, onInventoryChange, showToast);
        }
        if (e.code === 'KeyR') {
            tryPlaceBlock();
        }
        if (e.code === 'Equal' || e.code === 'NumpadAdd') adjustZoom(0.24);
        if (e.code === 'Minus' || e.code === 'NumpadSubtract') adjustZoom(-0.24);
        if (e.code.startsWith('Digit')) {
            const num = parseInt(e.code.replace('Digit', ''), 10) - 1;
            if (num >= 0 && num < 8) onSelectSlot(num);
        }
    });
    window.addEventListener('keyup', e => { keysPressed[e.code] = false; });

    document.addEventListener('mousemove', e => {
        if (document.pointerLockElement === canvas && engine.camState.mode === 'fp') {
            const mx = Math.max(-80, Math.min(80, e.movementX));
            const my = Math.max(-80, Math.min(80, e.movementY));
            engine.camState.fpYaw -= mx * 0.0025;
            engine.camState.fpPitch = THREE.MathUtils.clamp(engine.camState.fpPitch - my * 0.0022, -1.15, 1.15);
        }
    });

    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => {
        updatePointer(e);
        if (window.AE.handleInWorldCraftPointer && window.AE.handleInWorldCraftPointer('down', e, engine, raycaster, pointer)) {
            return;
        }
        if (e.button === 2) {
            const heldItemSh = player.inventory[player.selectedSlot];
            if ((e.shiftKey || keysPressed['ShiftLeft'] || keysPressed['ShiftRight']) && heldItemSh && window.AE.startInWorldGroundCraft) {
                const hid = heldItemSh.id;
                if (hid === 'flint' || hid === 'obsidian' || hid === 'stone' || hid === 'basalt') {
                    window.AE.startInWorldGroundCraft('knap', hid, player, world, engine, particles, raycaster, pointer, onInventoryChange, showToast, spawnFloatingPopup);
                    return;
                }
                if (hid === 'red_clay' || hid === 'blue_clay' || hid === 'fire_clay') {
                    window.AE.startInWorldGroundCraft('clay', hid, player, world, engine, particles, raycaster, pointer, onInventoryChange, showToast, spawnFloatingPopup);
                    return;
                }
                if (/^raw_/.test(hid) && window.AE.startInWorldPitKiln) {
                    window.AE.startInWorldPitKiln(hid, player, world, engine, raycaster, pointer, onInventoryChange, showToast);
                    return;
                }
                if (/_log$/.test(hid) && window.AE.stackInWorldFirewoodPit) {
                    window.AE.stackInWorldFirewoodPit(hid, player, world, engine, raycaster, pointer, onInventoryChange, showToast);
                    return;
                }
            }
            const heldItem = player.inventory[player.selectedSlot];
            if (heldItem && heldItem.id === 'prospect_pick' && window.AE.toggleProspectorMode) {
                window.AE.toggleProspectorMode(showToast);
                return;
            }
            const heldDef = heldItem && ITEMS[heldItem.id];
            const holdingBow = Boolean(heldItem && (heldItem.id === 'bow' || heldItem.id === 'recurve_bow'));
            const holdingCrossbow = Boolean(heldDef && heldDef.weaponClass === 'crossbow');
            const hasOffShield = Boolean(player.offhand && ITEMS[player.offhand.id] && ITEMS[player.offhand.id].blockPct);
            if (holdingCrossbow) {
                if ((player.crossbowCooldown || 0) <= 0) {
                    fireCrossbowShot(heldItem);
                } else {
                    showToast(`Reloading Crossbow (${player.crossbowCooldown.toFixed(1)}s)...`);
                }
            } else if (holdingBow) {
                if (hasItem(player, 'arrow', 1)) {
                    player.bowCharging = true;
                    player.bowCharge = 0;
                } else {
                    showToast('Craft Flint Arrows to draw your Bow.');
                }
            } else if (hasOffShield && !(heldDef && (heldDef.placeBlock || heldDef.placeStructure))) {
                player._rmbBlocking = true;
            }
            return;
        }
        if (engine.camState.mode === 'fp' && document.pointerLockElement !== canvas && canvas.requestPointerLock) {
            try { canvas.requestPointerLock(); } catch { /* fallback to drag */ }
        }
        if (e.button !== 0) return;
        engine.camState.isDragging = true;
        engine.camState.hasMoved = false;
        engine.camState.dragOrigin = { x: e.clientX, y: e.clientY };
        engine.camState.dragStart = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('pointerup', e => {
        if (window.AE.handleInWorldCraftPointer) window.AE.handleInWorldCraftPointer('up', e, engine, raycaster, pointer);
    });
    window.addEventListener('pointermove', e => {
        updatePointer(e);
        if (window.AE.handleInWorldCraftPointer && window.AE.handleInWorldCraftPointer('move', e, engine, raycaster, pointer)) {
            return;
        }
        if (!engine.camState.isDragging || document.pointerLockElement === canvas) return;
        if (e.buttons === 0) {
            engine.camState.isDragging = false;
            document.body.style.cursor = '';
            return;
        }
        if (!engine.camState.hasMoved) {
            if (Math.hypot(e.clientX - engine.camState.dragOrigin.x, e.clientY - engine.camState.dragOrigin.y) > 5) {
                engine.camState.hasMoved = true;
                engine.camState.dragStart = { x: e.clientX, y: e.clientY };
                document.body.style.cursor = 'grabbing';
            }
            return;
        }
        const dx = Math.max(-60, Math.min(60, e.clientX - engine.camState.dragStart.x));
        const dy = Math.max(-60, Math.min(60, e.clientY - engine.camState.dragStart.y));
        engine.camState.dragStart = { x: e.clientX, y: e.clientY };

        if (engine.camState.mode === 'fp') {
            engine.camState.fpYaw -= dx * 0.0045;
            engine.camState.fpPitch = THREE.MathUtils.clamp(engine.camState.fpPitch - dy * 0.0038, -1.15, 1.15);
        } else {
            engine.camState.targetAngle -= dx * 0.0062;
            engine.camState.targetPitch = THREE.MathUtils.clamp(engine.camState.targetPitch + dy * 0.0022, 0.52, 1.15);
        }
    });

    window.addEventListener('pointerup', e => {
        if (e.button === 2) {
            const wasRmbBlock = Boolean(player._rmbBlocking);
            player._rmbBlocking = false;
            if (!player.alive || (window.AE.isWorkstationOpen && window.AE.isWorkstationOpen())) return;
            const heldItem = player.inventory[player.selectedSlot];
            const heldDefUp = heldItem && ITEMS[heldItem.id];
            if (heldItem && (heldItem.id === 'prospect_pick' || (heldDefUp && heldDefUp.weaponClass === 'crossbow'))) return;
            if (player.bowCharging) {
                releaseBowShot();
            } else if (!wasRmbBlock && !player.isBlocking && !engine.camState.hasMoved && (engine.camState.mode === 'fp' || e.target === canvas)) {
                tryPlaceBlock(true);
            }
            return;
        }
        const wasDragging = engine.camState.isDragging;
        const hadMoved = engine.camState.hasMoved;
        engine.camState.isDragging = false;
        engine.camState.hasMoved = false;
        document.body.style.cursor = '';
        if (e.button === 0 && engine.camState.mode === 'fp' && (document.pointerLockElement === canvas || (wasDragging && e.target === canvas && !hadMoved))) {
            const hitBlock = window.AE.getTargetedBlock ? window.AE.getTargetedBlock(player, world, engine, raycaster, pointer) : null;
            if (hitBlock && window.AE.breakAmbientFoliageAt && window.AE.breakAmbientFoliageAt(world, hitBlock.x, hitBlock.z, particles, player, onInventoryChange, false)) {
                // Broke grass!
            } else {
                const ctxTgt = getNearbyContextTarget(player, world, getTileAt, findNearestWaterTile);
                const nearestAnimal = (world.animals || []).find(a => a.hp > 0 && !a.isTamed && a.pos.distanceTo(player.pos) <= 3.6);
                if (ctxTgt && (ctxTgt.type === 'animal' || ctxTgt.type === 'prop')) {
                    performContextAction(player, world, engine, particles, getTileAt, findNearestWaterTile, onKillAnimal, onInventoryChange, paintMapTile, paintChunkMap, spawnFloatingPopup, showToast);
                } else if (nearestAnimal && window.AE.resolveMeleeStrike) {
                    window.AE.resolveMeleeStrike(player, nearestAnimal, false, world, engine, particles, { onInventoryChange, onKillAnimal, spawnPopup: spawnFloatingPopup, showToast });
                } else {
                    performTerrainMine(player, world, engine, particles, raycaster, pointer, onInventoryChange, spawnFloatingPopup, showToast);
                }
            }

        } else if (wasDragging && e.button === 0 && e.target === canvas && !hadMoved && engine.camState.pinchStartDist === 0 && document.pointerLockElement !== canvas) {
            updatePointer(e);
            handleWorldClick();
        }
    });
    window.addEventListener('blur', () => {
        player.bowCharging = false;
        player.bowCharge = 0;
        player.isBlocking = false;
        player._rmbBlocking = false;
        engine.camState.isDragging = false;
        document.body.style.cursor = '';
        for (const k in keysPressed) keysPressed[k] = false;
    });

    canvas.addEventListener('wheel', e => {
        e.preventDefault();
        if (engine.camState.mode === 'fp') {
            const dir = e.deltaY > 0 ? 1 : -1;
            player.selectedSlot = (player.selectedSlot + dir + 8) % 8;
            syncEquippedVisuals(player);
            renderHotbar(player, idx => useSelectedSlot(idx, player, onInventoryChange, showToast));
            if (window.AE.soundEngine && window.AE.soundEngine.playUiClick) window.AE.soundEngine.playUiClick();
        } else {
            adjustZoom(e.deltaY < 0 ? 0.16 : -0.16);
        }
    }, { passive: false });

    canvas.addEventListener('touchstart', e => {
        if (e.touches.length === 2) {
            engine.camState.pinchStartDist = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            engine.camState.pinchStartZoom = engine.camState.targetZoom;
        }
    }, { passive: true });
    canvas.addEventListener('touchmove', e => {
        if (e.touches.length === 2 && engine.camState.pinchStartDist > 0) {
            const d = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            engine.camState.targetZoom = THREE.MathUtils.clamp(
                engine.camState.pinchStartZoom * (d / engine.camState.pinchStartDist),
                engine.camState.minZoom,
                engine.camState.maxZoom
            );
        }
    }, { passive: true });
    canvas.addEventListener('touchend', () => { engine.camState.pinchStartDist = 0; });
}

function restoreSavedState(overrideSaved = null) {
    const saved = overrideSaved || loadExpedition();
    if (!saved) return false;
    player.pos.set(...saved.player.pos);
    player.fallStartY = player.pos.y;
    player.velY = 0;
    player.isGrounded = true;
    player.hp = saved.player.hp;
    player.stamina = saved.player.stamina;
    player.hunger = saved.player.hunger;
    player.thirst = saved.player.thirst;
    player.bodyTemp = saved.player.bodyTemp;
    player.wetness = saved.player.wetness;
    player.bleeding = saved.player.bleeding || 0;
    player.spoilTimer = saved.player.spoilTimer || 0;
    player.waterskinCharges = saved.player.waterskinCharges !== undefined ? saved.player.waterskinCharges : 3;
    player.selectedSlot = saved.player.selectedSlot || 0;
    player.distanceTraveled = saved.player.distanceTraveled || 0;
    player.inventory = saved.player.inventory || player.inventory;
    player.offhand = saved.player.offhand || null;
    player.oxygen = saved.player.oxygen !== undefined ? saved.player.oxygen : 100;
    if (saved.player.selectedMask && window.AE.applyPlayerMask) {
        window.AE.applyPlayerMask(player, saved.player.selectedMask);
    }
    player.equippedHelmet = saved.player.equippedHelmet || null;
    player.equippedChest = saved.player.equippedChest || null;
    player.equippedBoots = saved.player.equippedBoots || null;
    player.equippedCloak = saved.player.equippedCloak || null;
    player.baseMaxHp = saved.player.baseMaxHp || saved.player.maxHp || 100;
    if (saved.player.maxHp) player.maxHp = saved.player.maxHp;
    if (saved.player.maxStamina) player.maxStamina = saved.player.maxStamina;
    if (saved.player.profStats) player.profStats = Object.assign(window.AE.createProfStats ? window.AE.createProfStats() : {}, saved.player.profStats);
    if (saved.player.professions) player.professions = saved.player.professions;
    if (window.AE.ensureProfessionState) window.AE.ensureProfessionState(player);
    if (window.AE.syncProfessionVitals) window.AE.syncProfessionVitals(player);
    player.sickness = saved.player.sickness || 0;
    player.fracture = saved.player.fracture || 0;
    player.infection = saved.player.infection || 0;
    player.buffs = saved.player.buffs || { vigor: 0, calm: 0 };
    player.fatigue = typeof saved.player.fatigue === 'number' ? saved.player.fatigue : 0;
    player.clothingCondition = typeof saved.player.clothingCondition === 'number' ? saved.player.clothingCondition : 1.0;
    if (saved.player.nutrition) player.nutrition = saved.player.nutrition;
    if (window.AE.syncNutritionMaxHp) window.AE.syncNutritionMaxHp(player);
    if (window.AE.syncPlayerArmorVisuals) window.AE.syncPlayerArmorVisuals(player);

    world.day = saved.world.day;
    world.timeOfDay = saved.world.timeOfDay;
    world.seasonIndex = saved.world.seasonIndex;
    world.dayInSeason = saved.world.dayInSeason;
    world.lastRestHour = saved.world.lastRestHour !== undefined ? saved.world.lastRestHour : -10;
    world.waterFrozen = SEASONS[world.seasonIndex].name === 'Winter';
    if (saved.world.weatherName) {
        const found = Object.values(WEATHER_TYPES).find(w => w.name === saved.world.weatherName);
        if (found) world.weather = found;
    }
    (saved.world.harvestedTiles || []).forEach(k => world.harvestedTiles.add(k));
    (saved.world.voxelEdits || []).forEach(([k, v]) => { const [ix, iy, iz] = k.split(',').map(Number); indexVoxelEdit(world, ix, iy, iz, v); });
    if (saved.world.exploredChunks) {
        saved.world.exploredChunks.forEach(k => world.exploredChunks.add(k));
        hydrateSavedChunksOnMap(saved.world.exploredChunks, world.seasonIndex);
    }
    if (saved.world.codex) {
        (saved.world.codex.biomes || []).forEach(b => world.codex.biomes.add(b));
        (saved.world.codex.species || []).forEach(s => world.codex.species.add(s));
        world.codex.craftedTier2 = Boolean(saved.world.codex.craftedTier2);
        world.codex.reachedWinter = Boolean(saved.world.codex.reachedWinter);
    }
    (saved.world.pois || []).forEach(p => world.pois.set(p.id, p));
    world.prospectPins = Array.isArray(saved.world.prospectPins) ? saved.world.prospectPins : [];
    world.charcoalPits = Array.isArray(saved.world.charcoalPits) ? saved.world.charcoalPits : [];
    world.pitKilns = Array.isArray(saved.world.pitKilns) ? saved.world.pitKilns : [];
    world.farmlandPlots = Array.isArray(saved.world.farmlandPlots) ? saved.world.farmlandPlots : [];
    world.beeSkeps = Array.isArray(saved.world.beeSkeps) ? saved.world.beeSkeps : [];
    world.compostBarrels = Array.isArray(saved.world.compostBarrels) ? saved.world.compostBarrels : [];
    world.bloomeryBatches = Array.isArray(saved.world.bloomeryBatches) ? saved.world.bloomeryBatches : [];
    world.cementationFurnaces = Array.isArray(saved.world.cementationFurnaces) ? saved.world.cementationFurnaces : [];
    world.mechPowerNetworks = Array.isArray(saved.world.mechPowerNetworks) ? saved.world.mechPowerNetworks : [];
    world.chiselBlocks = Array.isArray(saved.world.chiselBlocks) ? saved.world.chiselBlocks : [];
    if (window.AE.rebuildPitKilnMesh) {
        world.pitKilns.forEach(k => { try { window.AE.rebuildPitKilnMesh(k, engine); } catch {} });
    }
    world.barrels = Array.isArray(saved.world.barrels) ? saved.world.barrels : [];
    world.cookingPots = Array.isArray(saved.world.cookingPots) ? saved.world.cookingPots : [];
    world.worldCrocks = Array.isArray(saved.world.worldCrocks) ? saved.world.worldCrocks : [];
    world.clayOvens = Array.isArray(saved.world.clayOvens) ? saved.world.clayOvens : [];
    world.groundPiles = Array.isArray(saved.world.groundPiles) ? saved.world.groundPiles : [];
    world.querns = Array.isArray(saved.world.querns) ? saved.world.querns : [];
    world.windmills = Array.isArray(saved.world.windmills) ? saved.world.windmills : [];
    world.helveHammers = Array.isArray(saved.world.helveHammers) ? saved.world.helveHammers : [];
    if (window.AE.rebuildBarrelMesh) world.barrels.forEach(b => { try { window.AE.rebuildBarrelMesh(b, engine); } catch {} });
    if (window.AE.rebuildCookingPotMesh) world.cookingPots.forEach(p => { try { window.AE.rebuildCookingPotMesh(p, engine); } catch {} });
    if (window.AE.rebuildCrockMesh) world.worldCrocks.forEach(c => { try { window.AE.rebuildCrockMesh(c, engine); } catch {} });
    if (window.AE.rebuildClayOvenMesh) world.clayOvens.forEach(o => { try { window.AE.rebuildClayOvenMesh(o, engine); } catch {} });
    if (window.AE.rebuildGroundPileMesh) world.groundPiles.forEach(p => { try { window.AE.rebuildGroundPileMesh(p, engine); } catch {} });
    if (window.AE.rebuildQuernMesh) world.querns.forEach(q => { try { window.AE.rebuildQuernMesh(q, engine); } catch {} });
    if (window.AE.rebuildWindmillMesh) world.windmills.forEach(w => { try { window.AE.rebuildWindmillMesh(w, engine); } catch {} });
    if (window.AE.rebuildHelveHammerMesh) world.helveHammers.forEach(h => { try { window.AE.rebuildHelveHammerMesh(h, engine); } catch {} });
    world.firepits = Array.isArray(saved.world.firepits) ? saved.world.firepits : [];
    if (window.AE.rebuildFirepitMesh) world.firepits.forEach(f => { try { window.AE.rebuildFirepitMesh(f, engine); } catch {} });
    world._engineRef = engine;
    world.respawnPos = saved.world.respawnPos || null;
    (saved.world.structures || []).forEach(s => {
        deployStructure(s.type, player, world, engine, getTileAt, showToast, s);
    });
    if (saved.world.tamedWolf && window.AE.createAnimal) {
        const tw = saved.world.tamedWolf;
        const sp = tw.species || tw.speciesId || 'wolf';
        const wx = Array.isArray(tw.pos) ? tw.pos[0] : player.pos.x + 1.5;
        const wz = Array.isArray(tw.pos) ? tw.pos[2] : player.pos.z + 1.5;
        const w = window.AE.createAnimal(sp, 'Companion', `tamed-${sp}`, wx, wz, null, world, engine, getTileAt);
        if (w) {
            if (Array.isArray(tw.pos)) {
                w.pos.set(tw.pos[0], tw.pos[1], tw.pos[2]);
                if (w.mesh) w.mesh.position.copy(w.pos);
            }
            w.isTamed = true;
            w.diet = 'companion';
            w.companionMode = tw.companionMode || tw.wolfMode || 'follow';
            w.aggroTimer = 0;
            w.targetEntity = null;
            const wProf = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
            const wolfHpMult = (wProf && wProf.wolfPowerMult) ? wProf.wolfPowerMult : 1.0;
            w.maxHp = Math.round(Math.max(w.maxHp || 90, tw.maxHp || 110) * wolfHpMult);
            w.hp = Math.min(w.maxHp, tw.hp || w.maxHp);
            w.title = tw.title || (sp === 'arctic_wolf' ? 'Tamed Arctic Wolf' : 'Tamed Timber Wolf');
            w.warnCooldown = 0;
            if (window.AE.attachWolfCollar) window.AE.attachWolfCollar(w);
            world.tamedWolf = w;
        }
    }
    return true;
}

// --- MAIN LOOP ---
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        for (const k in keysPressed) keysPressed[k] = false;
        player.bowCharging = false;
        player.isBlocking = false;
        player._rmbBlocking = false;
        if (window.AE.soundEngine && window.AE.soundEngine.ctx && window.AE.soundEngine.ctx.state === 'running') {
            window.AE.soundEngine.ctx.suspend().catch(() => {});
        }
    } else {
        lastFrameTime = performance.now();
        if (window.AE.soundEngine && window.AE.soundEngine.ctx && window.AE.soundEngine.ctx.state === 'suspended') {
            window.AE.soundEngine.ctx.resume().catch(() => {});
        }
    }
});

let lastFrameTime = performance.now();
let chunkSyncTimer = 0;
let hudSyncTimer = 0;

function animate() {
    requestAnimationFrame(animate);
    const now = performance.now();
    const rawDt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    if (player.bowCharging) {
        const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
        const rate = (hasItem(player, 'recurve_bow') ? 1.55 : 1.15) * (profMods && profMods.drawRateMult ? profMods.drawRateMult : 1.0);
        player.bowCharge = Math.min(1.0, player.bowCharge + rawDt * rate);
        if (engine.camState.mode === 'iso') {
            raycaster.setFromCamera(pointer, engine.activeCamera);
            _aimPlane.constant = -player.pos.y;
            if (raycaster.ray.intersectPlane(_aimPlane, _aimTarget)) {
                player.facing = Math.atan2(_aimTarget.x - player.pos.x, _aimTarget.z - player.pos.z);
                if (player.mesh) player.mesh.rotation.y = player.facing;
            }
        }
    }

    if (player.alive && world.timeScale > 0) {
        const simDt = rawDt * world.timeScale;
        updateClimateAndAtmosphere(simDt, world, player, engine, particles, paintChunkMap, showToast);
        engine.updateCloudsAndSky(player.pos, world.windAngle, world.windSpeed, simDt, now * 0.001);
        updateStructuresAndPOIs(simDt, world, engine, particles, getTileAt, showToast, player, onInventoryChange, spawnFloatingPopup);
        updateWildlifeAI(
            simDt, world, player, engine, particles,
            (id) => hasItem(player, id),
            getTileAt, isWalkable, findNearestWaterTile,
            onDamagePlayer, onKillAnimal,
            () => clearEntitySelection(world, engine),
            showToast
        );
        updateProjectiles(rawDt, world, engine, particles, getTileAt, onKillAnimal, spawnFloatingPopup, showToast);
        if ((player.parryCooldown || 0) > 0) player.parryCooldown = Math.max(0, player.parryCooldown - simDt);
        const heldMain = player.inventory[player.selectedSlot];
        const holdingTwoHandedRanged = Boolean(heldMain && ITEMS[heldMain.id] && (ITEMS[heldMain.id].weaponClass === 'crossbow' || ITEMS[heldMain.id].weaponClass === 'bow' || heldMain.id === 'bow' || heldMain.id === 'recurve_bow'));
        const hasOffShield = Boolean(!holdingTwoHandedRanged && player.offhand && ITEMS[player.offhand.id] && ITEMS[player.offhand.id].blockPct);
        const wantBlock = Boolean(hasOffShield && (keysPressed['KeyF'] || player._rmbBlocking));
        if (wantBlock && !player.isBlocking) {
            player.blockAge = 0;
        } else if (!wantBlock && player.isBlocking) {
            // Short whiff cooldown prevents infinite tap-parry spam
            if ((player.blockAge || 0) < 0.35) player.parryCooldown = Math.max(player.parryCooldown || 0, 0.45);
            player.blockAge = 0;
        } else if (wantBlock) {
            player.blockAge = (player.blockAge || 0) + simDt;
        }
        player.isBlocking = wantBlock;
        if (player.fpLimbs && player.fpLimbs.fpLeftArm) {
            const targetX = player.isBlocking ? -0.18 : -0.40;
            const targetY = player.isBlocking ? -0.20 : -0.38;
            const targetRotY = player.isBlocking ? 0.35 : 0;
            player.fpLimbs.fpLeftArm.position.x += (targetX - player.fpLimbs.fpLeftArm.position.x) * Math.min(1, rawDt * 16);
            player.fpLimbs.fpLeftArm.position.y += (targetY - player.fpLimbs.fpLeftArm.position.y) * Math.min(1, rawDt * 16);
            player.fpLimbs.fpLeftArm.rotation.y += (targetRotY - player.fpLimbs.fpLeftArm.rotation.y) * Math.min(1, rawDt * 16);
        }
        if (window.AE.updateDungeonEncounters) {
            window.AE.updateDungeonEncounters(simDt, world, player, engine, particles, onDamagePlayer, showToast);
        }
        updatePlayerMovement(rawDt, player, world, engine, particles, keysPressed, getTileAt, isWalkable, onDamagePlayer, showToast);
        updatePlayerPhysiology(simDt, player, world, (id) => hasItem(player, id), triggerPlayerDeath);
        if (window.AE.updateHardcorePhysiology) window.AE.updateHardcorePhysiology(simDt, player, world, showToast);
        if (window.AE.updateWolfCompanion) window.AE.updateWolfCompanion(simDt, world, player, engine, particles, soundEngine, spawnFloatingPopup, showToast);
        if (window.AE.updateFishingMinigame) window.AE.updateFishingMinigame(rawDt, player, particles, showToast);
        if (window.AE.updateV7Structures) window.AE.updateV7Structures(simDt, world, player, particles, showToast);
        if (window.AE.updateVoxelCraftWorld) window.AE.updateVoxelCraftWorld(simDt, world, particles, showToast);
        if (window.AE.updateCharcoalPitStatusHUD) window.AE.updateCharcoalPitStatusHUD(world, player);
        if (window.AE.updateMetallurgyWorld) window.AE.updateMetallurgyWorld(simDt, world, showToast);
        if (window.AE.tickEcologyV10) window.AE.tickEcologyV10(simDt, world, player);
        if (window.AE.updateInWorldBarrels) window.AE.updateInWorldBarrels(simDt, world, engine, showToast);
        if (window.AE.updateInWorldFirepits) window.AE.updateInWorldFirepits(simDt, world, engine, particles, showToast);
        if (window.AE.updateInWorldCooking) window.AE.updateInWorldCooking(simDt, world, engine, particles, showToast);
        if (window.AE.updateInWorldMechPower) window.AE.updateInWorldMechPower(simDt, world, engine, particles, showToast);
        particles.update(rawDt, world, player.pos, engine);
        if (window.AE.updateWorkstations) window.AE.updateWorkstations(simDt);
        if (window.AE.updateHomesteadSystems) window.AE.updateHomesteadSystems(simDt, world, player);
        if (window.AE.updateUnderwaterFloraSway) window.AE.updateUnderwaterFloraSway(now * 0.001, world);
        if (window.AE.updateTrackDecals) window.AE.updateTrackDecals(rawDt);
        if (soundEngine.updateMusic) soundEngine.updateMusic(rawDt, world.timeOfDay, world.isUnderground, world.altitudeWindFactor || 1, '');
        if (soundEngine.updateHeartbeat) soundEngine.updateHeartbeat(rawDt, player.hp, player.maxHp, player.bleeding || 0);

        if (world.seasonRebuildQueue.length > 0) {
            for (let q = 0; q < 1 && world.seasonRebuildQueue.length > 0; q++) {
                const { cx, cz } = world.seasonRebuildQueue.shift();
                unloadChunk(`${cx},${cz}`, world, engine);
                window.AE.generateChunk(cx, cz, world, engine, null, paintChunkMap);
            }
        }
        chunkSyncTimer += rawDt;
        if (chunkSyncTimer >= 0.22) {
            chunkSyncTimer = 0;
            updateLoadedChunks(player.pos, world, engine, spawnWildlifeCb, paintChunkMap, false);
        }
    }

    engine.updateCamera(player, keysPressed, rawDt, world);
    if (!world._aimDir) world._aimDir = { x: 0, z: 1 };
    if (engine.camState.mode === 'fp') {
        world._aimDir.x = -Math.sin(engine.camState.fpYaw);
        world._aimDir.z = -Math.cos(engine.camState.fpYaw);
    } else {
        world._aimDir.x = Math.sin(player.facing || 0);
        world._aimDir.z = Math.cos(player.facing || 0);
    }
    updateBlockHighlight(player, world, engine, raycaster, pointer);
    const minePill = document.getElementById('mine-target-pill');
    if (minePill && window.AE.getTargetBlockStatus) {
        const held = player.inventory[player.selectedSlot];
        const st = window.AE.getTargetBlockStatus(player, world, engine, raycaster, pointer);
        if (held && held.id === 'prospect_pick' && window.AE.getProspectorMode) {
            const pMode = window.AE.getProspectorMode() === 'node' ? 'Node Search (6m)' : 'Density Search (‰)';
            minePill.textContent = `Propick: ${pMode} [P]`;
            minePill.style.color = '#7dd3fc';
            minePill.classList.remove('hidden');
        } else if (st && !st.supported) {
            minePill.textContent = `⚠ ${st.name} (Unsupported Ceiling)`;
            minePill.style.color = '#fbbf24';
            minePill.classList.remove('hidden');
        } else if (st && st.isOre) {
            const tierTxt = st.minTier > 0 ? ` · T${st.minTier}` : '';
            minePill.textContent = `${st.grade ? st.grade + ' ' : ''}${st.name}${tierTxt}`;
            minePill.style.color = '#e2e8f0';
            minePill.classList.remove('hidden');
        } else {
            minePill.classList.add('hidden');
        }
    }
    updateFloatingPopups(rawDt, engine.activeCamera);

    const reticleEl = document.getElementById('fp-reticle');
    if (reticleEl && engine.camState.mode === 'iso' && (player.bowCharging || (player.crossbowCooldown || 0) > 0)) {
        reticleEl.classList.remove('hidden');
        reticleEl.style.left = `${cursorPos.x}px`;
        reticleEl.style.top = `${cursorPos.y}px`;
    }

    if (world.selectedAnimal && world.selectedAnimal.hp > 0) {
        engine.selectionRing.visible = true;
        engine.selectionRing.position.set(world.selectedAnimal.pos.x, world.selectedAnimal.pos.y + 0.05, world.selectedAnimal.pos.z);
        if (world.selectedAnimal.pos.distanceTo(player.pos) > 26) clearEntitySelection(world, engine);
    } else {
        engine.selectionRing.visible = false;
    }

    if (engine.waypointBeacon.visible) engine.waypointBeacon.rotation.y += rawDt * 1.8;

    hudSyncTimer += rawDt;
    if (hudSyncTimer >= 0.12) {
        hudSyncTimer = 0;
        const ctx = getNearbyContextTarget(player, world, getTileAt, findNearestWaterTile);
        if (window.AE.recordProfEvent) {
            if (world.codex && world.codex.biomes) window.AE.recordProfEvent(player, 'biomesVisited', world.codex.biomes.size, showToast);
            if (world.day) window.AE.recordProfEvent(player, 'daysSurvived', world.day, showToast);
        }
        syncHUD(player, world, engine, getTileAt, ctx, cursorPos);
        renderMinimap(player, world);
        const mapDlg = document.getElementById('map-dialog');
        if (mapDlg && mapDlg.open) renderFullWorldMap(player, world);
    }

    if (engine.tickShadows) engine.tickShadows(rawDt);
    if (engine.renderFrame) {
        engine.renderFrame(world);
    } else {
        if (engine.renderWaterReflection) engine.renderWaterReflection(world);
        engine.renderer.render(engine.scene, engine.activeCamera);
    }
}

// --- BOOTSTRAP ---
const restored = restoreSavedState();
if (!restored && typeof loadExpeditionAsync === 'function') {
    loadExpeditionAsync().then(idbSaved => {
        if (idbSaved && restoreSavedState(idbSaved)) {
            if (showToast) showToast('Restored expedition from IndexedDB storage.');
        }
    }).catch(() => {});
}
buildPlayerMeshes(player, engine);
syncEquippedVisuals(player);
updateLoadedChunks(player.pos, world, engine, spawnWildlifeCb, paintChunkMap, true);
spawnWildlifeNear(player.pos.x, player.pos.z, true, world, engine, player.pos, getTileAt, isWalkable);
bindUIAndControls();
onInventoryChange();
syncHUD(player, world, engine, getTileAt, null, cursorPos);
renderMinimap(player, world);
showToast(restored ? 'Expedition restored. Welcome back to Aethelgard v10.0.' : 'Welcome to Aethelgard v10.0 — Master 20 Professions (J), Medieval Armory, Multi-Slot Armor & Runeforge Altars.');
animate();

})();
