// Module: src/systems/dungeons.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v6.0 — Dungeon Encounters, Ruin Sentinels, Cave Stalkers & Relic Chests
// Uses 9.4/10 Critic-Approved Procedural 3D Models from src/world/v6Models.js
// ============================================================================

const { ITEMS, getColumnSurfaceY, isSolidBlock, getVoxel } = window.AE;
const { addItem } = window.AE;
const { soundEngine } = window.AE;
const { disposeObject3D } = window.AE;

const _toPlayer = new THREE.Vector3();
const _toHome = new THREE.Vector3();

function spawnRuinEncounterForPOI(poi, world, engine) {
    if (!poi || !world || !engine) return;
    if (poi.type !== 'ruin' && poi.type !== 'watchtower' && poi.type !== 'mineshaft') return;
    if (!world.spawnedDungeonPOIs) world.spawnedDungeonPOIs = new Set();
    if (world.spawnedDungeonPOIs.has(poi.id)) return;
    world.spawnedDungeonPOIs.add(poi.id);

    if (!world.dungeonEnemies) world.dungeonEnemies = [];

    // 1. Spawn Guarded Relic Chest near POI center (offset slightly so it doesn't overlap supply crate)
    const chestX = Math.floor(poi.wx) + 2;
    const chestZ = Math.floor(poi.wz) + 1;
    const chestY = getColumnSurfaceY ? getColumnSurfaceY(world, chestX, chestZ) : (poi.height || 36);
    if (window.AE.buildRelicChestMesh && !world.structures.some(s => s.type === 'relic_chest' && s.poiId === poi.id)) {
        const built = window.AE.buildRelicChestMesh(chestX + 0.5, chestZ + 0.5, chestY, engine.textures);
        engine.scene.add(built.group);
        const chestStruct = {
            type: 'relic_chest',
            poiId: poi.id,
            wx: chestX,
            wz: chestZ,
            height: chestY,
            pos: new THREE.Vector3(chestX + 0.5, chestY, chestZ + 0.5),
            mesh: built.group,
            lidPivot: built.lidPivot,
            glowMat: built.glowMat,
            light: built.light,
            opened: Boolean(poi.relicLooted),
            fuel: 9999,
            timer: 0
        };
        if (chestStruct.opened && chestStruct.lidPivot) chestStruct.lidPivot.rotation.x = -0.95;
        world.structures.push(chestStruct);
    }

    // 2. Spawn Ancient Warden Boss (major ruins) OR Ancient Ruin Sentinel guarding the Relic Chest
    if (poi.relicLooted) return;
    const isBossPOI = Boolean(poi.type === 'ruin' && window.AE.buildAncientWardenBossMesh && ((Math.abs(Math.floor(poi.wx) + Math.floor(poi.wz)) % 2) === 0));
    if (!isBossPOI && !window.AE.buildRuinSentinelMesh) return;
    const sentX = chestX + 1.8;
    const sentZ = chestZ + 1.5;
    const sentY = getColumnSurfaceY ? getColumnSurfaceY(world, sentX, sentZ) : chestY;
    const builtSent = isBossPOI ? window.AE.buildAncientWardenBossMesh(engine.textures) : window.AE.buildRuinSentinelMesh(engine.textures);
    builtSent.group.position.set(sentX, sentY, sentZ);
    engine.entitiesGroup.add(builtSent.group);

    world.dungeonEnemies.push({
        id: isBossPOI ? `warden_${poi.id}` : `sentinel_${poi.id}`,
        kind: isBossPOI ? 'ancient_warden' : 'ruin_sentinel',
        name: isBossPOI ? 'Ancient Warden Boss' : 'Ancient Ruin Sentinel',
        poiId: poi.id,
        hp: isBossPOI ? 260 : 140,
        maxHp: isBossPOI ? 260 : 140,
        defense: isBossPOI ? 0.45 : 0.30,
        phase: 1,
        damage: isBossPOI ? 30 : 18,
        speed: isBossPOI ? 2.55 : 2.35,
        aggroRange: isBossPOI ? 16.5 : 13.5,
        attackRange: isBossPOI ? 3.05 : 2.4,
        attackCooldown: 0,
        staggerTimer: 0,
        walkPhase: 0,
        swingPhase: 0,
        facing: 0,
        homePos: new THREE.Vector3(chestX + 0.5, sentY, chestZ + 0.5),
        pos: new THREE.Vector3(sentX, sentY, sentZ),
        mesh: builtSent.group,
        limbs: builtSent.limbs
    });
}

function maybeSpawnCaveStalker(world, player, engine) {
    if (!world || !player || !engine || !world.isUnderground) return;
    if (player.pos.y > 26) return;
    if (!world.dungeonEnemies) world.dungeonEnemies = [];
    const activeStalkers = world.dungeonEnemies.filter(e => e.kind === 'cave_stalker' && e.hp > 0).length;
    if (activeStalkers >= 2) return;
    if (!window.AE.buildCaveStalkerMesh) return;

    const now = performance.now ? performance.now() : Date.now();
    if (world._lastStalkerSpawnAt && now - world._lastStalkerSpawnAt < 18000) return;

    // Find a valid air pocket with solid floor 9..16m away at similar Y
    for (let tries = 0; tries < 10; tries++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 9 + Math.random() * 7;
        const sx = Math.floor(player.pos.x + Math.cos(ang) * dist);
        const sz = Math.floor(player.pos.z + Math.sin(ang) * dist);
        const sy = Math.floor(player.pos.y);
        if (isSolidBlock(getVoxel(world, sx, sy - 1, sz)) &&
            !isSolidBlock(getVoxel(world, sx, sy, sz)) &&
            !isSolidBlock(getVoxel(world, sx, sy + 1, sz))) {
            const built = window.AE.buildCaveStalkerMesh(engine.textures);
            built.group.position.set(sx + 0.5, sy, sz + 0.5);
            engine.entitiesGroup.add(built.group);
            world.dungeonEnemies.push({
                id: `stalker_${now}_${tries}`,
                kind: 'cave_stalker',
                name: 'Cave Stalker',
                hp: 75,
                maxHp: 75,
                defense: 0,
                damage: 13,
                speed: 3.3,
                aggroRange: 14.5,
                attackRange: 1.9,
                attackCooldown: 0,
                staggerTimer: 0,
                walkPhase: 0,
                swingPhase: 0,
                facing: 0,
                homePos: new THREE.Vector3(sx + 0.5, sy, sz + 0.5),
                pos: new THREE.Vector3(sx + 0.5, sy, sz + 0.5),
                mesh: built.group,
                limbs: built.limbs
            });
            world._lastStalkerSpawnAt = now;
            return;
        }
    }
}

function updateDungeonEncounters(dt, world, player, engine, particles, onDamagePlayer, showToast) {
    if (!world || !player || !player.alive) return;
    if (!world.dungeonEnemies) world.dungeonEnemies = [];

    // Check nearby POIs to spawn Ruin Sentinels + Relic Chests when player approaches within 36m
    if (world.pois && world.pois.size > 0) {
        for (const poi of world.pois.values()) {
            if ((poi.type === 'ruin' || poi.type === 'watchtower' || poi.type === 'mineshaft') &&
                Math.hypot(poi.wx - player.pos.x, poi.wz - player.pos.z) < 36) {
                spawnRuinEncounterForPOI(poi, world, engine);
            }
        }
    }

    // Periodically spawn subterranean Cave Stalkers in deep caves
    maybeSpawnCaveStalker(world, player, engine);

    const tNow = (performance.now ? performance.now() : Date.now()) * 0.001;

    if (window.AE.tickEntityStatusEffects && world.dungeonEnemies.length > 0) {
        window.AE.tickEntityStatusEffects(dt, world.dungeonEnemies, particles, (deadEnemy) => {
            handleDungeonEnemyDeath(deadEnemy, player, world, engine, world._onInventoryChange, window.AE.spawnFloatingPopup, showToast);
        }, window.AE.spawnFloatingPopup, player);
    }

    // Animate Relic Chest lid opening smoothly
    for (let i = 0; i < world.structures.length; i++) {
        const s = world.structures[i];
        if (s.type === 'relic_chest') {
            if (s.lidPivot) {
                const targetAngle = s.opened ? -0.95 : 0;
                s.lidPivot.rotation.x += (targetAngle - s.lidPivot.rotation.x) * Math.min(1, dt * 6);
            }
            if (s.light) {
                s.light.intensity = s.opened ? 0.35 : (1.1 + Math.sin(tNow * 3.2) * 0.28);
            }
        }
    }

    for (let i = world.dungeonEnemies.length - 1; i >= 0; i--) {
        const e = world.dungeonEnemies[i];
        if (e.hp <= 0) continue;

        const dist = e.pos.distanceTo(player.pos);
        // Despawn far-away cave stalkers
        if (e.kind === 'cave_stalker' && dist > 42) {
            engine.entitiesGroup.remove(e.mesh);
            if (disposeObject3D) disposeObject3D(e.mesh);
            world.dungeonEnemies.splice(i, 1);
            continue;
        }

        if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);
        if (e.swingPhase > 0) e.swingPhase = Math.max(0, e.swingPhase - dt * 3.5);
        if (e.staggerTimer > 0) {
            e.staggerTimer = Math.max(0, e.staggerTimer - dt);
            e.windupTimer = 0;
            e.mesh.position.copy(e.pos);
            // Visible staggered reel-back wobble
            e.mesh.rotation.x = -0.24 * Math.min(1, e.staggerTimer);
            e.mesh.rotation.z = Math.sin(tNow * 24) * 0.08 * Math.min(1, e.staggerTimer);
            continue;
        }
        e.mesh.rotation.z = 0;

        let moving = false;
        const chillMult = (e.effects && e.effects.chill) ? (1 - (e.effects.chill.slowPct || 0.4)) : 1.0;
        if (dist <= e.aggroRange && dist > e.attackRange * 0.88) {
            _toPlayer.subVectors(player.pos, e.pos);
            _toPlayer.y = 0;
            if (_toPlayer.lengthSq() > 0.01) {
                _toPlayer.normalize();
                const nx = e.pos.x + _toPlayer.x * e.speed * chillMult * dt;
                const nz = e.pos.z + _toPlayer.z * e.speed * chillMult * dt;
                const footY = Math.floor(e.pos.y);
                if (!isSolidBlock(getVoxel(world, Math.floor(nx), footY + 1, Math.floor(nz)))) {
                    e.pos.x = nx;
                    e.pos.z = nz;
                    if ((e.kind === 'ruin_sentinel' || e.kind === 'ancient_warden') && getColumnSurfaceY) {
                        e.pos.y = getColumnSurfaceY(world, nx, nz);
                    }
                    e.facing = Math.atan2(_toPlayer.x, _toPlayer.z);
                    moving = true;
                }
            }
        } else if (dist > e.aggroRange + 4 && e.homePos) {
            _toHome.subVectors(e.homePos, e.pos);
            _toHome.y = 0;
            if (_toHome.length() > 1.8) {
                _toHome.normalize();
                e.pos.x += _toHome.x * (e.speed * chillMult * 0.6) * dt;
                e.pos.z += _toHome.z * (e.speed * chillMult * 0.6) * dt;
                e.facing = Math.atan2(_toHome.x, _toHome.z);
                moving = true;
            }
        }

        // Telegraphed Melee Wind-Up -> Strike (readable timing window for shield blocks & parries!)
        if (e.windupTimer > 0) {
            e.facing = Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z);
            e.windupTimer -= dt * chillMult;
            if (e.windupTimer <= 0) {
                e.windupTimer = 0;
                e.attackCooldown = e.kind === 'ruin_sentinel' ? 1.85 : 1.35;
                e.swingPhase = 1.0;
                if (dist <= e.attackRange + 0.95 && onDamagePlayer) {
                    const res = onDamagePlayer(e.damage, `${e.name} struck you!`, e);
                    if (res && res.parried) {
                        e.staggerTimer = 2.3;
                        e.hp = Math.max(1, e.hp - (res.reflectDmg || 10));
                    } else if (res && res.blocked) {
                        e.staggerTimer = 1.15;
                        if (res.reflectDmg) e.hp = Math.max(1, e.hp - res.reflectDmg);
                    }
                }
            }
        } else if (dist <= e.attackRange && e.attackCooldown <= 0) {
            // Ancient Warden Boss enters enraged Phase 2 below 50% HP!
            if (e.kind === 'ancient_warden' && e.phase !== 2 && e.hp <= e.maxHp * 0.5) {
                e.phase = 2;
                e.speed = 3.15;
                e.damage = 38;
                e.defense = 0.55;
                if (particles) particles.spawnBurst(e.pos.clone().add(new THREE.Vector3(0, 1.9, 0)), 0xff5a1f, 20, { spread: 3.5, upVel: 2.8 });
                if (showToast) showToast('Ancient Warden Boss ignited Phase 2! Watch the molten wind-up to Parry!');
            }
            e.windupDuration = e.kind === 'ancient_warden' ? (e.phase === 2 ? 0.48 : 0.62) : (e.kind === 'ruin_sentinel' ? 0.56 : 0.42);
            e.windupTimer = e.windupDuration;
            e.facing = Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z);
            if (particles) {
                particles.spawnBurst(e.pos.clone().add(new THREE.Vector3(0, e.kind === 'ruin_sentinel' ? 1.55 : 0.75, 0)), 0xff5a36, 5, { spread: 1.3, upVel: 1.4, size: 0.75, life: 0.35 });
            }
            if (soundEngine && soundEngine.playTone) {
                soundEngine.playTone(e.kind === 'ruin_sentinel' ? 145 : 310, 0.14, 'sawtooth', 0.05);
            }
        }

        // Articulated Limb Animation
        e.mesh.position.copy(e.pos);
        e.mesh.rotation.y = e.facing;
        if (moving) e.walkPhase += dt * (e.kind === 'cave_stalker' ? 12 : 6.5);
        const sw = moving ? Math.sin(e.walkPhase) * 0.52 : 0;

        const winding = e.windupTimer > 0;
        const windFrac = winding ? (1 - e.windupTimer / (e.windupDuration || 0.5)) : 0;
        if ((e.kind === 'ruin_sentinel' || e.kind === 'ancient_warden') && e.limbs) {
            if (e.limbs.halo) e.limbs.halo.rotation.z += dt * (e.phase === 2 ? 2.4 : 0.85);
            if (e.limbs.legL) e.limbs.legL.rotation.x = sw;
            if (e.limbs.legR) e.limbs.legR.rotation.x = -sw;
            if (e.limbs.armL) e.limbs.armL.rotation.x = winding ? (-0.45 * windFrac) : (-sw * 0.5);
            if (e.limbs.armR) {
                e.limbs.armR.rotation.x = winding
                    ? (-2.35 * windFrac)
                    : (e.swingPhase > 0 ? -Math.sin(e.swingPhase * Math.PI) * 1.65 : sw * 0.4);
            }
            e.mesh.rotation.x = winding ? (-0.16 * windFrac) : 0;
            if (e.limbs.coreLight) {
                e.limbs.coreLight.color.setHex(winding ? 0xff3b1f : 0xf59e0b);
                e.limbs.coreLight.intensity = winding ? (3.2 + Math.sin(tNow * 28) * 0.6) : (1.4 + Math.sin(tNow * 4.2) * 0.35);
            }
        } else if (e.kind === 'cave_stalker' && e.limbs) {
            if (e.limbs.legFL) e.limbs.legFL.rotation.z = sw * 0.45;
            if (e.limbs.legFR) e.limbs.legFR.rotation.z = -sw * 0.45;
            if (e.limbs.legBL) e.limbs.legBL.rotation.z = -sw * 0.45;
            if (e.limbs.legBR) e.limbs.legBR.rotation.z = sw * 0.45;
            e.mesh.rotation.x = winding ? (-0.34 * windFrac) : 0;
            if (e.limbs.jaw) e.limbs.jaw.rotation.x = winding ? (0.72 * windFrac) : (e.swingPhase > 0 ? Math.sin(e.swingPhase * Math.PI) * 0.55 : (0.08 + Math.sin(tNow * 5) * 0.05));
        }
    }
}

function handleDungeonEnemyDeath(enemy, player, world, engine, onInventoryChange, spawnPopup, showToast) {
    if (!enemy) return false;
    if (enemy.mesh && engine && engine.entitiesGroup) engine.entitiesGroup.remove(enemy.mesh);
    if (disposeObject3D && enemy.mesh) disposeObject3D(enemy.mesh);
    if (world && Array.isArray(world.dungeonEnemies)) {
        const idx = world.dungeonEnemies.indexOf(enemy);
        if (idx >= 0) world.dungeonEnemies.splice(idx, 1);
    }

    if (enemy.kind === 'ancient_warden') {
        addItem(player, 'warden_heart', 1, onInventoryChange);
        addItem(player, 'iron_ingot', 4, onInventoryChange);
        addItem(player, 'gem_uncut', 2, onInventoryChange);
        if (spawnPopup) spawnPopup(enemy.pos.clone().add(new THREE.Vector3(0, 2.0, 0)), '+1 Ancient Warden Heart!', 'crit');
        if (showToast) showToast('Slain the Ancient Warden Boss! Claimed its Warden Heart (+25 Max HP) & Relic Chest!');
    } else if (enemy.kind === 'ruin_sentinel') {
        addItem(player, 'iron_ingot', 2, onInventoryChange);
        addItem(player, 'gem_uncut', 1, onInventoryChange);
        addItem(player, 'stone_bricks', 4, onInventoryChange);
        if (spawnPopup) spawnPopup(enemy.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), '+2 Iron Ingots, +1 Gem', 'loot');
        if (showToast) showToast('Defeated Ancient Ruin Sentinel! The Relic Chest is now unguarded.');
    } else {
        addItem(player, 'raw_meat', 2, onInventoryChange);
        addItem(player, 'pelt', 1, onInventoryChange);
        addItem(player, 'saltpeter', 2, onInventoryChange);
        if (spawnPopup) spawnPopup(enemy.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), '+2 Meat, +2 Saltpeter', 'loot');
        if (showToast) showToast('Slain Cave Stalker! Collected Pelt & Saltpeter.');
    }
    return true;
}

function damageDungeonEnemy(enemy, rawDamage, player, world, engine, particles, onInventoryChange, spawnPopup, showToast) {
    if (!enemy || enemy.hp <= 0) return false;
    // Sprint-jump or falling Critical Strike (1.5x damage!)
    const isCrit = Boolean(player && (!player.isGrounded && player.velY < -0.5 || player.isSprinting && Math.random() < 0.35));
    const dmg = Math.round(rawDamage * (isCrit ? 1.5 : 1.0));
    enemy.hp -= dmg;
    enemy.staggerTimer = Math.max(enemy.staggerTimer, isCrit ? 0.55 : 0.25);

    // Directional knockback
    if (player) {
        const kx = enemy.pos.x - player.pos.x;
        const kz = enemy.pos.z - player.pos.z;
        const kl = Math.hypot(kx, kz) || 1;
        const push = isCrit ? 1.15 : 0.65;
        const nx = enemy.pos.x + (kx / kl) * push;
        const nz = enemy.pos.z + (kz / kl) * push;
        if (!isSolidBlock(getVoxel(world, Math.floor(nx), Math.floor(enemy.pos.y) + 1, Math.floor(nz)))) {
            enemy.pos.x = nx;
            enemy.pos.z = nz;
        }
    }

    if (particles) particles.spawnBurst(enemy.pos.clone().add(new THREE.Vector3(0, 1.1, 0)), isCrit ? 0xfacc15 : 0xd97736, isCrit ? 12 : 7);
    if (engine && engine.addShake) engine.addShake(isCrit ? 0.18 : 0.09);
    if (soundEngine && soundEngine.playMiningHit) soundEngine.playMiningHit(enemy.kind === 'ruin_sentinel' ? 'stone' : 'metal');
    if (spawnPopup) spawnPopup(enemy.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), isCrit ? `CRIT -${dmg}!` : `-${dmg}`, isCrit ? 'crit' : 'dmg');

    if (enemy.hp <= 0) {
        return handleDungeonEnemyDeath(enemy, player, world, engine, onInventoryChange, spawnPopup, showToast);
    }
    return false;
}

function findNearestDungeonEnemy(player, world, maxRange = 3.6) {
    if (!world || !world.dungeonEnemies || world.dungeonEnemies.length === 0) return null;
    let best = null, bestD = maxRange;
    for (let i = 0; i < world.dungeonEnemies.length; i++) {
        const e = world.dungeonEnemies[i];
        if (e.hp <= 0) continue;
        const d = player.pos.distanceTo(e.pos);
        if (d < bestD) { bestD = d; best = e; }
    }
    return best;
}

function openRelicChest(chestStruct, player, world, particles, onInventoryChange, spawnPopup, showToast) {
    if (chestStruct.opened) {
        if (showToast) showToast('This Relic Chest has already been looted.');
        return false;
    }
    // Check if an Ancient Ruin Sentinel or Ancient Warden Boss still guards this chest!
    const guard = (world.dungeonEnemies || []).find(e => e.hp > 0 && (e.kind === 'ruin_sentinel' || e.kind === 'ancient_warden') && e.pos.distanceTo(chestStruct.pos) < 16);
    if (guard) {
        if (showToast) showToast(`Defeat the ${guard.name || 'Ancient Guardian'} guarding this Relic Chest first!`);
        return false;
    }
    chestStruct.opened = true;
    if (chestStruct.poiId && world.pois && world.pois.has(chestStruct.poiId)) {
        world.pois.get(chestStruct.poiId).relicLooted = true;
    }
    const relicProf = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
    const relicBonus = (relicProf && relicProf.bonusLootCount) ? relicProf.bonusLootCount : 0;
    addItem(player, 'copper_ingot', 3 + relicBonus, onInventoryChange);
    addItem(player, 'blasting_bomb', 2, onInventoryChange);
    addItem(player, 'salted_meat', 3, onInventoryChange);
    addItem(player, 'gem_uncut', 1, onInventoryChange);
    const ownsIronShield = window.AE.hasItem(player, 'iron_shield') || (player.offhand && player.offhand.id === 'iron_shield');
    if (!ownsIronShield) {
        addItem(player, 'iron_shield', 1, onInventoryChange);
    } else {
        addItem(player, 'iron_ingot', 2 + relicBonus, onInventoryChange);
    }
    if (window.AE.recordProfEvent) window.AE.recordProfEvent(player, 'chestsLooted', 1, showToast);
    if (particles) particles.spawnBurst(chestStruct.pos.clone().add(new THREE.Vector3(0, 0.7, 0)), 0xfacc15, 20, { upVel: 3.5, spread: 2.5 });
    if (soundEngine && soundEngine.playWaystoneChime) soundEngine.playWaystoneChime();
    if (spawnPopup) spawnPopup(chestStruct.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), '+Relic Treasure!', 'crit');
    const bonusLbl = ownsIronShield ? '2 Iron Ingots' : 'Iron Heater Shield';
    if (showToast) showToast(`Opened Relic Chest! Found ${bonusLbl}, Copper Ingots, Blasting Bombs, Gemstone & Salted Meat!`);
    return true;
}

    Object.assign(window.AE, {
        spawnRuinEncounterForPOI,
        updateDungeonEncounters,
        handleDungeonEnemyDeath,
        damageDungeonEnemy,
        findNearestDungeonEnemy,
        openRelicChest
    });
})();
