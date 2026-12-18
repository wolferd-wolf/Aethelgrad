// Module: src/systems/v7Hardcore.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v7.0 — Hardcore Survival & Realism Systems
// 1. Equippable Armor Sets (Visual + Stats: Hide / Copper / Bronze / Iron + Cloak)
// 2. Tameable Wolf Companion (Feed Roasted Venison, Follow/Sit, Threat Bark, Combat)
// 3. Interactive Fishing Minigame (Bobber Tension Bar, Splash Rings, Trout/Salmon/Pike)
// 4. Water Purification & Sickness, Fall Fractures & Splints, Wound Infection, Timed Buffs
// 5. Tool/Weapon Wear & Edge Dullness + Whetstone & Anvil Repair
// 6. Bellows Smelting Heat, Hot-Ingot Water Quenching, Charcoal Pits, Clay Crocks,
//    Berry Planters, Wall Sconces, Weapon Racks, Armor Stands & Fire/Fuel Timers
// ============================================================================

const ARMOR_TIERS = ['hide_armor', 'copper_armor', 'bronze_armor', 'obsidian_armor', 'iron_armor', 'steel_armor'];

// ============================================================================
// 1. EQUIPPABLE ARMOR SETS (VISUAL + STATS + HELMET/CHEST/BOOTS OBJECT SLOTS)
// ============================================================================
function getPlayerArmorStats(player) {
    if (window.AE.getCombinedArmorStats) {
        return window.AE.getCombinedArmorStats(player);
    }
    return { helmId: null, chestId: null, bootId: null, cloakOn: false, armorPct: 0, dungeonArmorPct: 0, warmthBonus: 3 };
}

function syncPlayerArmorVisuals(player) {
    if (!player || !player.limbs) return;
    const chestId = player.equippedChest ? (typeof player.equippedChest === 'string' ? player.equippedChest : player.equippedChest.id) : null;
    const helmId = player.equippedHelmet ? (typeof player.equippedHelmet === 'string' ? player.equippedHelmet : player.equippedHelmet.id) : null;
    const bootId = player.equippedBoots ? (typeof player.equippedBoots === 'string' ? player.equippedBoots : player.equippedBoots.id) : null;
    if (player.limbs.armorMeshes) {
        for (const [k, grp] of Object.entries(player.limbs.armorMeshes)) {
            if (grp) grp.visible = (k === chestId);
        }
    }
    if (player.limbs.baldricGroup) {
        player.limbs.baldricGroup.visible = !chestId;
    }
    if (player.limbs.helmetMeshes) {
        for (const [k, grp] of Object.entries(player.limbs.helmetMeshes)) {
            if (grp) grp.visible = (k === helmId);
        }
    }
    if (player.limbs.hoodCowlGroup) {
        player.limbs.hoodCowlGroup.visible = !helmId;
    }
    if (player.limbs.plume) {
        player.limbs.plume.visible = !helmId;
    }
    if (player.limbs.hairTuftsGroup) {
        player.limbs.hairTuftsGroup.visible = !helmId;
    }
    const heavyChest = Boolean(chestId && chestId !== 'hide_armor');
    if (player.limbs.scarfPivot) {
        player.limbs.scarfPivot.visible = !heavyChest;
    }
    if (player.limbs.bootMeshes) {
        for (const [k, pair] of Object.entries(player.limbs.bootMeshes)) {
            if (pair && pair.l) pair.l.visible = (k === bootId);
            if (pair && pair.r) pair.r.visible = (k === bootId);
        }
    }
    const cloakOn = Boolean(player.equippedCloak);
    if (player.limbs.cloakMesh) player.limbs.cloakMesh.visible = cloakOn;
    if (player.limbs.packGroup) player.limbs.packGroup.visible = !cloakOn;
}

const ARMOR_FIELD_BY_SLOT = {
    helmet: 'equippedHelmet',
    chest:  'equippedChest',
    boots:  'equippedBoots'
};

function equipArmorSlot(player, slotType, itemOrId, onInventoryChange, showToast, invIndex = -1) {
    if (!player) return false;
    const ITEMS = window.AE.ITEMS || {};
    if (slotType === 'cloak') {
        const hasCloak = Boolean(player.inventory && player.inventory.some(i => i && i.id === 'cloak' && i.count > 0));
        if (!hasCloak && itemOrId) {
            if (showToast) showToast('Craft a Wolf-Pelt Cloak at a Crafting Table first.');
            return false;
        }
        player.equippedCloak = itemOrId ? 'cloak' : null;
        syncPlayerArmorVisuals(player);
        if (onInventoryChange) onInventoryChange();
        if (showToast) showToast(player.equippedCloak ? 'Equipped Wolf-Pelt Cloak (+14°C warmth).' : 'Unequipped Wolf-Pelt Cloak.');
        return true;
    }
    const field = ARMOR_FIELD_BY_SLOT[slotType];
    if (!field) return false;

    const current = player[field] || null;
    if (!itemOrId) {
        if (!current) return true;
        const curObj = typeof current === 'string' ? { id: current, count: 1, durability: ITEMS[current] && ITEMS[current].maxDurability } : current;
        if (window.AE.addItem) {
            window.AE.addItem(player, curObj.id, 1, null, { durability: curObj.durability, infusion: curObj.infusion });
        } else {
            player.inventory.push(curObj);
        }
        player[field] = null;
        syncPlayerArmorVisuals(player);
        if (onInventoryChange) onInventoryChange();
        if (showToast) showToast(`Unequipped ${slotType} armor.`);
        return true;
    }

    const reqId = typeof itemOrId === 'string' ? itemOrId : itemOrId.id;
    let idx = invIndex >= 0 ? invIndex : (player.inventory ? player.inventory.findIndex(i => i && i.id === reqId && i.count > 0) : -1);
    if (idx === -1 || !player.inventory[idx]) {
        if (showToast) showToast(`Craft this ${slotType} piece at a Crafting Table or Anvil first.`);
        return false;
    }
    const src = player.inventory[idx];
    const def = ITEMS[src.id];
    if (!def || def.armorSlot !== slotType) return false;

    const equippedObj = {
        id: src.id,
        count: 1,
        durability: src.durability !== undefined ? src.durability : (def.maxDurability || 100),
        infusion: src.infusion || null
    };
    if (src.count > 1) {
        src.count -= 1;
    } else {
        (idx < 8 ? (player.inventory[idx] = null) : player.inventory.splice(idx, 1));
    }

    if (current) {
        const curObj = typeof current === 'string' ? { id: current, count: 1, durability: ITEMS[current] && ITEMS[current].maxDurability } : current;
        if (window.AE.addItem) {
            window.AE.addItem(player, curObj.id, 1, null, { durability: curObj.durability, infusion: curObj.infusion });
        } else {
            player.inventory.push(curObj);
        }
    }

    player[field] = equippedObj;
    syncPlayerArmorVisuals(player);
    if (window.AE.evaluateProfessionUnlocks) window.AE.evaluateProfessionUnlocks(player, showToast);
    if (onInventoryChange) onInventoryChange();
    if (showToast) showToast(`Equipped ${def.name} (-${Math.round((def.armorPct || 0) * 100)}% dmg).`);
    return true;
}

function cycleArmorSlot(player, slotType, onInventoryChange, showToast) {
    if (!player || !player.inventory) return false;
    const ITEMS = window.AE.ITEMS || {};
    const field = ARMOR_FIELD_BY_SLOT[slotType];
    if (!field) return false;
    const matchIdx = player.inventory.findIndex(i => i && ITEMS[i.id] && ITEMS[i.id].armorSlot === slotType && i.count > 0);
    if (matchIdx === -1) {
        if (player[field]) return equipArmorSlot(player, slotType, null, onInventoryChange, showToast);
        if (showToast) showToast(`No ${slotType} armor in your satchel yet.`);
        return false;
    }
    return equipArmorSlot(player, slotType, player.inventory[matchIdx].id, onInventoryChange, showToast, matchIdx);
}

function cycleArmorChest(player, onInventoryChange, showToast) {
    return cycleArmorSlot(player, 'chest', onInventoryChange, showToast);
}

function degradeEquippedArmor(player, onInventoryChange, showToast) {
    if (!player) return;
    const ITEMS = window.AE.ITEMS || {};
    let changed = false;
    for (const [slotType, field] of Object.entries(ARMOR_FIELD_BY_SLOT)) {
        const piece = player[field];
        if (!piece || typeof piece !== 'object') continue;
        const def = ITEMS[piece.id];
        if (!def || !def.maxDurability) continue;
        const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
        const cap = Math.round(def.maxDurability * (profMods && profMods.durabilityMult ? profMods.durabilityMult : 1.0));
        if (piece.durability === undefined) piece.durability = cap;
        const wasOk = (piece.durability / cap) >= 0.30;
        piece.durability -= 1;
        changed = true;
        if (piece.durability <= 0) {
            player[field] = null;
            syncPlayerArmorVisuals(player);
            if (showToast) showToast(`Your ${def.name} broke!`);
        } else if (wasOk && (piece.durability / cap) < 0.30 && showToast) {
            showToast(`${def.name} is battered — repair at a Bronze Anvil or with a Whetstone!`);
        }
    }
    if (changed && onInventoryChange) onInventoryChange();
}

// ============================================================================
// 2. TAMEABLE WOLF COMPANION (Bond, Sit/Follow, Threat Bark, Combat Assist)
// ============================================================================
function attachWolfCollar(animal) {
    if (!animal || !animal.mesh || typeof THREE === 'undefined' || animal._collarAdded) return;
    animal._collarAdded = true;
    const collar = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.08, 0.28),
        new THREE.MeshLambertMaterial({ color: 0x9c2f27 })
    );
    collar.position.set(0, 0.56, 0.36);
    const tag = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.09, 0.04),
        new THREE.MeshLambertMaterial({ color: 0xd9a13b })
    );
    tag.position.set(0, 0.50, 0.51);
    animal.mesh.add(collar, tag);
}

function tryTameOrCommandWolf(animal, player, world, particles, soundEngine, onInventoryChange, spawnPopup, showToast) {
    if (!animal || !player || !world) return false;
    const isWolf = (animal.species === 'wolf' || animal.species === 'arctic_wolf');
    if (!isWolf || animal.hp <= 0) return false;

    // Already tamed -> toggle Sit / Follow
    if (animal.isTamed) {
        animal.companionMode = (animal.companionMode === 'sit') ? 'follow' : 'sit';
        if (soundEngine && soundEngine.playAnimalCall) soundEngine.playAnimalCall('bark');
        if (spawnPopup) spawnPopup(animal.pos, animal.companionMode === 'sit' ? 'Wolf: Staying' : 'Wolf: Following', 'loot');
        if (showToast) showToast(animal.companionMode === 'sit' ? 'Your wolf companion sits and guards this spot.' : 'Your wolf companion follows at your side.');
        return true;
    }

    // Wild wolf -> feed Roasted Venison (cooked_meat) to tame!
    const hasMeat = window.AE.hasItem ? window.AE.hasItem(player, 'cooked_meat', 1) : false;
    if (!hasMeat) return false;
    if (window.AE.consumeItem) window.AE.consumeItem(player, 'cooked_meat', 1, onInventoryChange);

    animal.isTamed = true;
    animal.companionMode = 'follow';
    animal.diet = 'companion';
    animal.aggroTimer = 0;
    animal.targetEntity = null;
    const tameProf = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
    const wolfHpMult = (tameProf && tameProf.wolfPowerMult) ? tameProf.wolfPowerMult : 1.0;
    animal.maxHp = Math.round(Math.max(animal.maxHp || 90, 110) * wolfHpMult);
    animal.hp = animal.maxHp;
    animal.title = animal.species === 'arctic_wolf' ? 'Tamed Arctic Wolf' : 'Tamed Timber Wolf';
    animal.warnCooldown = 0;
    world.tamedWolf = animal;

    attachWolfCollar(animal);
    if (window.AE.recordProfEvent) window.AE.recordProfEvent(player, 'wolfBonded', 1, showToast);

    if (particles) particles.spawnBurst(animal.pos.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xfacc15, 14);
    if (soundEngine && soundEngine.playAnimalCall) soundEngine.playAnimalCall('howl');
    if (spawnPopup) spawnPopup(animal.pos, 'Wolf Bonded!', 'crit');
    if (showToast) showToast('You fed Roasted Venison and bonded with a Wolf Companion! Press E on it or K to toggle Follow/Stay.');
    return true;
}

function updateWolfCompanion(dt, world, player, engine, particles, soundEngine, spawnPopup, showToast) {
    const wolf = world && world.tamedWolf;
    if (!wolf || wolf.hp <= 0 || !player || !player.alive) {
        if (world && wolf && wolf.hp <= 0) world.tamedWolf = null;
        return;
    }

    if (wolf.attackCooldown > 0) wolf.attackCooldown = Math.max(0, wolf.attackCooldown - dt);
    if (wolf.warnCooldown > 0) wolf.warnCooldown = Math.max(0, wolf.warnCooldown - dt);

    // 1. Threat detection: warn player about nearby Cave Stalkers, Ruin Sentinels, Warden Boss, or aggro predators
    let threat = null;
    let bestD = 15.0;
    if (world.dungeonEnemies) {
        for (let i = 0; i < world.dungeonEnemies.length; i++) {
            const e = world.dungeonEnemies[i];
            if (e.hp <= 0) continue;
            const d = e.pos.distanceTo(player.pos);
            if (d < bestD) { bestD = d; threat = { kind: 'dungeon', obj: e }; }
        }
    }
    if (!threat && world.animals) {
        for (let i = 0; i < world.animals.length; i++) {
            const a = world.animals[i];
            if (a === wolf || a.isTamed || a.hp <= 0) continue;
            if (a.targetEntity === 'player' || a.aggroTimer > 0) {
                const d = a.pos.distanceTo(player.pos);
                if (d < bestD) { bestD = d; threat = { kind: 'animal', obj: a }; }
            }
        }
    }

    if (threat && wolf.warnCooldown <= 0) {
        wolf.warnCooldown = 12.0;
        if (soundEngine && soundEngine.playAnimalCall) soundEngine.playAnimalCall('bark');
        if (showToast) showToast(`Your wolf growls — ${threat.obj.name || threat.obj.title || 'danger'} nearby!`);
    }

    // 2. Sit vs Follow / Assist
    const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
    const distToPlayer = wolf.pos.distanceTo(player.pos);
    if (profMods && profMods.wolfStamRegen && distToPlayer <= 16 && player.isGrounded) {
        player.stamina = Math.min(player.maxStamina || 100, player.stamina + profMods.wolfStamRegen * dt);
    }
    if (wolf.companionMode === 'sit') {
        wolf.aiState = 'Guarding';
        if (wolf.mesh) {
            wolf.mesh.position.set(wolf.pos.x, wolf.pos.y - 0.08, wolf.pos.z);
        }
        return;
    }

    // Teleport catch-up if player fast-traveled or got > 36m away
    if (distToPlayer > 36) {
        wolf.pos.set(player.pos.x + 1.8, player.pos.y, player.pos.z + 1.8);
    }

    const goalPos = (threat && bestD < 13.5) ? threat.obj.pos : player.pos;
    const stopDist = threat ? 1.55 : 2.6;
    const dx = goalPos.x - wolf.pos.x;
    const dz = goalPos.z - wolf.pos.z;
    const hDist = Math.hypot(dx, dz);

    if (hDist > stopDist) {
        const spd = threat ? 5.6 : (distToPlayer > 8 ? 5.4 : 4.1);
        const nx = wolf.pos.x + (dx / hDist) * spd * dt;
        const nz = wolf.pos.z + (dz / hDist) * spd * dt;
        wolf.pos.x = nx;
        wolf.pos.z = nz;
        if (window.AE.getColumnSurfaceY && !world.isUnderground) {
            wolf.pos.y = window.AE.getColumnSurfaceY(world, nx, nz);
        } else {
            wolf.pos.y = player.pos.y;
        }
        wolf.facing = Math.atan2(dx, dz);
        wolf.walkPhase = (wolf.walkPhase || 0) + dt * 11;
        wolf.aiState = threat ? 'Defending' : 'Following';
    } else {
        wolf.aiState = threat ? 'Attacking' : 'At Heel';
    }

    // 3. Autonomous Combat Bite on nearby threat
    if (threat && hDist <= 1.95 && wolf.attackCooldown <= 0) {
        wolf.attackCooldown = 1.35;
        const dmg = Math.round(16 * (profMods && profMods.wolfPowerMult ? profMods.wolfPowerMult : 1.0));
        if (threat.kind === 'dungeon' && window.AE.damageDungeonEnemy) {
            window.AE.damageDungeonEnemy(threat.obj, dmg, player, world, engine, particles, world._onInventoryChange, spawnPopup, showToast);
        } else if (threat.kind === 'animal') {
            threat.obj.hp -= dmg;
            threat.obj.flashTimer = 0.16;
            if (spawnPopup) spawnPopup(threat.obj.pos, `Wolf -${dmg}`, 'crit');
            if (threat.obj.hp <= 0 && window.AE.killAnimal) {
                window.AE.killAnimal(threat.obj, world, engine, particles, () => {});
            }
        }
        if (soundEngine && soundEngine.playAnimalCall) soundEngine.playAnimalCall('bark');
    }

    if (wolf.mesh) {
        wolf.mesh.position.copy(wolf.pos);
        wolf.mesh.rotation.y = wolf.facing || 0;
    }
}

// ============================================================================
// 3. INTERACTIVE FISHING MINIGAME (Bobber Tension Bar & Splash Rings)
// ============================================================================
function startFishingMinigame(player, world, particles, soundEngine, showToast) {
    if (!player) return false;
    const catchRoll = Math.random();
    const species = catchRoll < 0.45 ? 'Brook Trout' : (catchRoll < 0.80 ? 'River Salmon' : 'Northern Pike');
    const yieldCount = species === 'Northern Pike' ? 2 : 1;
    player.fishing = {
        active: true,
        species,
        yieldCount,
        castPos: player.pos ? player.pos.clone() : null,
        cursor: 0.15,
        dir: 1,
        speed: species === 'Northern Pike' ? 1.45 : (species === 'River Salmon' ? 1.22 : 1.0),
        zoneStart: 0.38 + Math.random() * 0.24,
        zoneWidth: species === 'Northern Pike' ? 0.17 : 0.22,
        timer: 6.5,
        rippleAccum: 0
    };
    const hud = typeof document !== 'undefined' ? document.getElementById('fishing-hud') : null;
    if (hud) hud.classList.remove('hidden');
    if (particles && particles.spawnRainRipple) {
        particles.spawnRainRipple(player.pos.x + Math.sin(player.facing) * 1.4, player.pos.y + 0.15, player.pos.z + Math.cos(player.facing) * 1.4, true);
    }
    if (soundEngine && soundEngine.playTone) soundEngine.playTone(460, 0.12, 'sine', 0.06);
    if (showToast) showToast(`Hooked a ${species}! Press Space or E when the bobber enters the green zone!`);
    return true;
}

function cancelFishingMinigame(player, showToast, reason = null) {
    if (!player || !player.fishing || !player.fishing.active) return false;
    player.fishing.active = false;
    const hud = typeof document !== 'undefined' ? document.getElementById('fishing-hud') : null;
    if (hud) hud.classList.add('hidden');
    if (reason && showToast) showToast(reason);
    return true;
}

function updateFishingMinigame(dt, player, particles, showToast) {
    if (!player || !player.fishing || !player.fishing.active) return;
    const f = player.fishing;
    if (!player.alive) {
        cancelFishingMinigame(player, null);
        return;
    }
    if (f.castPos && player.pos && player.pos.distanceTo(f.castPos) > 3.5) {
        cancelFishingMinigame(player, showToast, 'You stepped away from the water — fishing line reeled in.');
        return;
    }
    f.timer -= dt;
    f.cursor += f.dir * f.speed * dt;
    if (f.cursor >= 0.98) { f.cursor = 0.98; f.dir = -1; }
    if (f.cursor <= 0.02) { f.cursor = 0.02; f.dir = 1; }

    f.rippleAccum += dt;
    if (f.rippleAccum >= 0.42 && particles && particles.spawnRainRipple) {
        f.rippleAccum = 0;
        const bx = player.pos.x + Math.sin(player.facing || 0) * 1.6;
        const bz = player.pos.z + Math.cos(player.facing || 0) * 1.6;
        particles.spawnRainRipple(bx, player.pos.y + 0.12, bz, true);
    }

    if (typeof document !== 'undefined') {
        const zEl = document.getElementById('fish-zone');
        const cEl = document.getElementById('fish-cursor');
        const lEl = document.getElementById('fish-label');
        if (zEl) {
            zEl.style.left = `${(f.zoneStart * 100).toFixed(1)}%`;
            zEl.style.width = `${(f.zoneWidth * 100).toFixed(1)}%`;
        }
        if (cEl) cEl.style.left = `${(f.cursor * 100).toFixed(1)}%`;
        if (lEl) lEl.textContent = `${f.species} · Press SPACE / E in Zone`;
    }

    if (f.timer <= 0) {
        f.active = false;
        const hud = typeof document !== 'undefined' ? document.getElementById('fishing-hud') : null;
        if (hud) hud.classList.add('hidden');
        if (showToast) showToast(`The ${f.species} slipped off the line!`);
    }
}

function resolveFishingStrike(player, particles, soundEngine, onInventoryChange, spawnPopup, showToast) {
    if (!player || !player.fishing || !player.fishing.active) return false;
    const f = player.fishing;
    f.active = false;
    const hud = typeof document !== 'undefined' ? document.getElementById('fishing-hud') : null;
    if (hud) hud.classList.add('hidden');

    const hit = f.cursor >= f.zoneStart && f.cursor <= (f.zoneStart + f.zoneWidth);
    player.swingTimer = 0.24;
    if (hit) {
        if (window.AE.addItem) window.AE.addItem(player, 'fish', f.yieldCount, onInventoryChange);
        if (particles) particles.spawnBurst(player.pos.clone().add(new THREE.Vector3(0, 0.6, 0)), 0x38bdf8, 12);
        if (soundEngine && soundEngine.playTone) soundEngine.playTone(680, 0.16, 'triangle', 0.08);
        if (spawnPopup) spawnPopup(player.pos, `+${f.yieldCount} ${f.species}!`, 'crit');
        if (showToast) showToast(`Landed a fresh ${f.species} (+${f.yieldCount} Fish)! Smoke it at a Campfire.`);
    } else {
        if (particles) particles.spawnBurst(player.pos.clone().add(new THREE.Vector3(0, 0.4, 0)), 0x94a3b8, 6);
        if (soundEngine && soundEngine.playTone) soundEngine.playTone(210, 0.14, 'sawtooth', 0.06);
        if (showToast) showToast(`Missed the timing — the ${f.species} darted away!`);
    }
    return true;
}

// ============================================================================
// 4. WATER SICKNESS, FALL FRACTURES, INFECTION & TIMED COOKING BUFFS
// ============================================================================
function drinkRawWater(player, showToast) {
    if (!player) return;
    player.thirst = Math.min(100, player.thirst + 34);
    if (Math.random() < 0.35 && !(player.buffs && player.buffs.calm > 0)) {
        player.sickness = Math.max(player.sickness || 0, 75);
        if (showToast) showToast('Raw river water gave you Water Sickness! Boil water or brew Yarrow Herbal Tea.');
    } else {
        if (showToast) showToast('Drank raw river water (boil water at a campfire to avoid sickness).');
    }
}

function applyFallInjuryCheck(player, fallDist, showToast) {
    if (!player || fallDist < 5.8) return false;
    const armorStats = getPlayerArmorStats(player);
    if (armorStats && armorStats.fractureResist && Math.random() < armorStats.fractureResist) {
        if (showToast) showToast('Armored greaves braced your landing — prevented leg fracture!');
        return false;
    }
    player.fracture = Math.max(player.fracture || 0, 120);
    if (showToast) showToast('Fractured Leg from hard fall! Craft & use a Timber & Fiber Splint.');
    return true;
}

function updateHardcorePhysiology(dt, player, world, showToast) {
    if (!player || !player.alive) return;
    if (!player.buffs) player.buffs = { vigor: 0, calm: 0 };
    const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
    const statusRecoveryRate = 1 / Math.max(0.35, (profMods && profMods.statusResistMult) ? profMods.statusResistMult : 1.0);

    if (player.buffs.vigor > 0) player.buffs.vigor = Math.max(0, player.buffs.vigor - dt);
    if (player.buffs.calm > 0) player.buffs.calm = Math.max(0, player.buffs.calm - dt);

    // Water Sickness: drains thirst & stamina faster until cured by Yarrow Tea
    if ((player.sickness || 0) > 0) {
        player.sickness = Math.max(0, player.sickness - dt * statusRecoveryRate);
        const sickDrain = profMods && profMods.statusResistMult ? profMods.statusResistMult : 1.0;
        player.thirst = Math.max(0, player.thirst - 0.42 * sickDrain * dt);
        player.stamina = Math.max(0, player.stamina - 1.8 * sickDrain * dt);
    }

    // Fall Fracture: heals slowly over time if unsplinted
    if ((player.fracture || 0) > 0) {
        player.fracture = Math.max(0, player.fracture - dt * statusRecoveryRate);
    }

    // Untreated bleeding escalation -> mild infection
    if ((player.bleeding || 0) > 0) {
        player._bleedDur = (player._bleedDur || 0) + dt;
        const infectThreshold = 25 * statusRecoveryRate;
        if (player._bleedDur > infectThreshold && !(player.infection > 0)) {
            player.infection = 90;
            if (showToast) showToast('Untreated wound became Infected! Apply a Poultice or Yarrow Tea.');
        }
    } else {
        player._bleedDur = 0;
    }
    if ((player.infection || 0) > 0) {
        player.infection = Math.max(0, player.infection - dt * statusRecoveryRate);
        const infDrain = profMods && profMods.statusResistMult ? profMods.statusResistMult : 1.0;
        player.hp = Math.max(0, player.hp - 0.65 * infDrain * dt);
    }

    // Vigor buff: accelerated stamina recovery
    if (player.buffs.vigor > 0 && player.isGrounded) {
        player.stamina = Math.min(player.maxStamina, player.stamina + 6.0 * dt);
    }

}

function useV7ConsumableOrTool(slot, player, onInventoryChange, showToast) {
    if (!slot || !player) return false;
    const ITEMS = window.AE.ITEMS || {};
    const def = ITEMS[slot.id];
    if (!def) return false;

    // Equippable armor (helmet / chest / boots) -> equip directly on click/use!
    if (def.armorSlot === 'helmet' || def.armorSlot === 'chest' || def.armorSlot === 'boots') {
        const idx = player.inventory ? player.inventory.indexOf(slot) : -1;
        return equipArmorSlot(player, def.armorSlot, slot.id, onInventoryChange, showToast, idx);
    }
    if (slot.id === 'cloak') {
        return equipArmorSlot(player, 'cloak', player.equippedCloak ? null : 'cloak', onInventoryChange, showToast);
    }
    // Fine Whetstone -> sharpen all dull tools, weapons, armor & shields
    if (slot.id === 'whetstone') {
        const sharpened = repairGearCollection(player, false);
        if (sharpened === 0) {
            if (showToast) showToast('All your tools, weapons, and armor are already razor-sharp.');
            return true;
        }
        if (window.AE.consumeItem) window.AE.consumeItem(player, 'whetstone', 1, onInventoryChange);
        if (window.AE.soundEngine && window.AE.soundEngine.playMiningHit) window.AE.soundEngine.playMiningHit('metal');
        if (showToast) showToast(`Honed ${sharpened} gear item(s) with Fine Whetstone — 100% durability restored!`);
        return true;
    }
    // Timber & Fiber Splint -> cures Fall Fracture
    if (slot.id === 'timber_splint') {
        if ((player.fracture || 0) <= 0) {
            if (showToast) showToast('Your legs are uninjured — save the splint for a fall fracture.');
            return true;
        }
        player.fracture = 0;
        player.hp = Math.min(player.maxHp, player.hp + 15);
        if (window.AE.consumeItem) window.AE.consumeItem(player, 'timber_splint', 1, onInventoryChange);
        if (showToast) showToast('Applied Timber & Fiber Splint — full movement & sprint restored!');
        return true;
    }
    // Ancient Warden Heart -> permanent Max HP & Stamina upgrade!
    if (slot.id === 'warden_heart') {
        player.baseMaxHp = (player.baseMaxHp || player.maxHp || 100) + 25;
        if (window.AE.syncProfessionVitals) {
            window.AE.syncProfessionVitals(player);
        } else {
            player.maxHp = player.baseMaxHp;
        }
        player.hp = player.maxHp;
        player.maxStamina = (player.maxStamina || 100) + 15;
        player.stamina = player.maxStamina;
        if (window.AE.consumeItem) window.AE.consumeItem(player, 'warden_heart', 1, onInventoryChange);
        if (showToast) showToast('Consumed Ancient Warden Heart! Permanently gained +25 Max HP & +15 Max Stamina!');
        return true;
    }
    // Apply v7 buffs & cures on food/drink/med
    if (def.buff || def.curesSickness || def.curesBleed) {
        if (!player.buffs) player.buffs = { vigor: 0, calm: 0 };
        if (def.buff === 'vigor') player.buffs.vigor = 180;
        if (def.buff === 'calm') player.buffs.calm = 180;
        if (def.curesSickness) { player.sickness = 0; player.infection = 0; }
        if (def.curesBleed) { player.infection = 0; }
    }
    return false; // Let standard useSelectedSlot finish hunger/thirst/hp consumption
}

// ============================================================================
// 5. TOOL/WEAPON WEAR & EDGE DULLNESS + ANVIL REPAIR
// ============================================================================
const TOOL_MAX_DURABILITY = {};
const WEARABLE_TOOLS = new Set();

function getToolMaxDurability(itemId) {
    if (!itemId) return null;
    const def = window.AE && window.AE.ITEMS && window.AE.ITEMS[itemId];
    if (def && def.maxDurability) return def.maxDurability;
    return TOOL_MAX_DURABILITY[itemId] || null;
}

function getToolEfficiency(player, itemOrId) {
    if (!player || !itemOrId) return 1.0;
    const slot = (typeof itemOrId === 'object') ? itemOrId : (player.inventory && player.inventory.find(i => i && i.id === itemOrId));
    const itemId = slot ? slot.id : itemOrId;
    const maxD = getToolMaxDurability(itemId);
    if (!maxD && !WEARABLE_TOOLS.has(itemId)) return 1.0;
    if (!slot) return 1.0;
    const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
    const cap = Math.round((maxD || 100) * (profMods && profMods.durabilityMult ? profMods.durabilityMult : 1.0));
    if (slot.durability === undefined) slot.durability = cap;
    const pct = slot.durability / cap;
    return pct < 0.35 ? 0.72 : 1.0;
}

function degradeToolEdge(player, itemId, amount = 1, showToast = null) {
    if (!player || !itemId) return;
    const maxD = getToolMaxDurability(itemId);
    if (!maxD && !WEARABLE_TOOLS.has(itemId)) return;
    const slot = player.inventory && player.inventory.find(i => i && i.id === itemId);
    if (!slot) return;
    const cap = maxD || 100;
    if (slot.durability === undefined) slot.durability = cap;
    const wasSharp = (slot.durability / cap) >= 0.35;
    slot.durability = Math.max(1, slot.durability - amount);
    if (wasSharp && (slot.durability / cap) < 0.35 && showToast) {
        const nm = (window.AE.ITEMS && window.AE.ITEMS[itemId] && window.AE.ITEMS[itemId].name) || itemId;
        showToast(`${nm} is getting dull (72% power)! Hone with a Whetstone or repair at an Anvil.`);
    }
}

function repairGearCollection(player) {
    if (!player) return 0;
    const ITEMS = window.AE.ITEMS || {};
    const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
    const durMult = (profMods && profMods.durabilityMult) ? profMods.durabilityMult : 1.0;
    const shieldMult = (profMods && profMods.shieldDurMult) ? profMods.shieldDurMult : 1.0;
    let count = 0;
    const checkList = [...(player.inventory || [])];
    for (const extra of [player.offhand, player.equippedHelmet, player.equippedChest, player.equippedBoots]) {
        if (extra && typeof extra === 'object') checkList.push(extra);
    }
    for (let i = 0; i < checkList.length; i++) {
        const it = checkList[i];
        if (!it || !it.id) continue;
        const def = ITEMS[it.id];
        const baseMax = getToolMaxDurability(it.id);
        if (!baseMax) continue;
        const mult = (def && def.blockPct) ? shieldMult : durMult;
        const cap = Math.round(baseMax * mult);
        if (it.durability !== undefined && it.durability < cap) {
            it.durability = cap;
            count++;
        }
    }
    return count;
}

function repairAllToolsAtAnvil(player, onInventoryChange, showToast) {
    if (!player || !player.inventory) return 0;
    const count = repairGearCollection(player);
    if (count > 0) {
        if (onInventoryChange) onInventoryChange();
        if (window.AE.soundEngine && window.AE.soundEngine.playMiningHit) window.AE.soundEngine.playMiningHit('metal');
        if (showToast) showToast(`Reforged and sharpened ${count} tool(s), armor, and shield(s) at the Anvil!`);
    } else if (showToast) {
        showToast('All tools, armor, and shields are already at full durability.');
    }
    return count;
}

// ============================================================================
// 6. HOMESTEAD & HARDCORE STRUCTURE UPDATES (Charcoal Pits, Berry Planters,
//    Burn Timers, Wall Sconces, Lantern Refueling & Fire-Starting)
// ============================================================================

// ============================================================================
// 5B. REALISTIC VINTAGE-STORY CHARCOAL PIT (Underground Firewood + Airtight Seal)
// ============================================================================
const COMBUSTIBLE_WOOD_BLOCKS = new Set();
function isCharcoalShellValid(world, bx, by, bz) {
    const BLOCK = window.AE.BLOCK;
    const BLOCK_DEF = window.AE.BLOCK_DEFS || window.AE.BLOCK_DEF;
    const bId = window.AE.getVoxel ? window.AE.getVoxel(world, bx, by, bz) : 0;
    if (!bId || bId === BLOCK.AIR || bId === BLOCK.WATER) return false;
    const def = BLOCK_DEF && BLOCK_DEF[bId];
    if (!def || !def.solid || !def.opaque) return false;
    if (def.footstep === 'wood' || bId === BLOCK.FIREWOOD_PILE || bId === BLOCK.CHARCOAL_PILE) return false;
    return true;
}

function collectConnectedFirewood(world, sx, sy, sz, maxBlocks = 256) {
    const BLOCK = window.AE.BLOCK;
    if (!BLOCK || !BLOCK.FIREWOOD_PILE || !window.AE.getVoxel) return [];
    const startId = window.AE.getVoxel(world, sx, sy, sz);
    if (startId !== BLOCK.FIREWOOD_PILE) return [];
    const visited = new Set();
    const queue = [[sx, sy, sz]];
    const result = [];
    visited.add(`${sx},${sy},${sz}`);
    const dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
    while (queue.length > 0 && result.length < maxBlocks) {
        const [cx, cy, cz] = queue.shift();
        result.push([cx, cy, cz]);
        for (const [dx, dy, dz] of dirs) {
            const nx = cx + dx, ny = cy + dy, nz = cz + dz;
            const k = `${nx},${ny},${nz}`;
            if (visited.has(k)) continue;
            visited.add(k);
            if (window.AE.getVoxel(world, nx, ny, nz) === BLOCK.FIREWOOD_PILE) {
                queue.push([nx, ny, nz]);
            }
        }
    }
    return result;
}

function isFirewoodPitSealed(world, blocks) {
    if (!blocks || blocks.length === 0) return false;
    const set = new Set(blocks.map(([x, y, z]) => `${x},${y},${z}`));
    const dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
    for (const [bx, by, bz] of blocks) {
        for (const [dx, dy, dz] of dirs) {
            const nx = bx + dx, ny = by + dy, nz = bz + dz;
            if (set.has(`${nx},${ny},${nz}`)) continue;
            if (!isCharcoalShellValid(world, nx, ny, nz)) return false;
        }
    }
    return true;
}

function igniteFirewoodPit(wx, wy, wz, player, world, particles, soundEngine, showToast) {
    if (!world || !player) return false;
    const sel = player.inventory && player.inventory[player.selectedSlot];
    const selId = sel ? sel.id : null;
    if (selId !== 'torch' && selId !== 'fire_striker') {
        if (showToast) showToast('Hold a Charcoal Torch or Flint & Steel Striker and press E to ignite the Firewood!');
        return false;
    }
    if (window.AE.canIgniteInWeather && !window.AE.canIgniteInWeather(player, world, showToast)) return false;
    const blocks = collectConnectedFirewood(world, wx, wy, wz, 256);
    if (blocks.length === 0) return false;
    if (!world.charcoalPits) world.charcoalPits = [];
    const blockKeys = new Set(blocks.map(([x, y, z]) => `${x},${y},${z}`));
    const already = world.charcoalPits.find(p => p.blocks.some(([x, y, z]) => blockKeys.has(`${x},${y},${z}`)));
    if (already) {
        if (showToast) {
            if (already.sealed) showToast(`Charcoal pit is carbonizing (${Math.ceil(already.burnTimer)}s remaining). Keep it sealed!`);
            else showToast(`Pit is burning! Seal ALL openings with solid blocks within ${Math.ceil(already.sealTimer)}s!`);
        }
        return true;
    }
    const sealed = isFirewoodPitSealed(world, blocks);
    world.charcoalPits.push({
        blocks,
        sealTimer: 30,
        burnTimer: 45,
        sealed
    });
    if (particles) particles.spawnBurst(new THREE.Vector3(wx + 0.5, wy + 0.8, wz + 0.5), 0xf97316, 12);
    if (soundEngine && soundEngine.playTone) soundEngine.playTone(190, 0.22, 'sawtooth', 0.08);
    if (showToast) {
        if (sealed) showToast(`Charcoal pit ignited & sealed (${blocks.length} piles)! Smoke rising — 45s to carbonize.`);
        else showToast(`Firewood ignited (${blocks.length} piles)! Cover ALL openings with solid blocks within 30s!`);
    }
    return true;
}

function updateCharcoalPits(dt, world, player, particles, showToast) {
    if (!world || !world.charcoalPits || world.charcoalPits.length === 0) return;
    const BLOCK = window.AE.BLOCK;
    const engine = world._engineRef || window.AE._engineRef || null;
    for (let i = world.charcoalPits.length - 1; i >= 0; i--) {
        const pit = world.charcoalPits[i];
        if (!Array.isArray(pit.blocks)) continue;
        pit.blocks = pit.blocks.filter(([x, y, z]) => window.AE.getVoxel && window.AE.getVoxel(world, x, y, z) === BLOCK.FIREWOOD_PILE);
        if (pit.blocks.length === 0) {
            world.charcoalPits.splice(i, 1);
            continue;
        }
        const sealed = isFirewoodPitSealed(world, pit.blocks);
        if (sealed) {
            if (!pit.sealed) {
                pit.sealed = true;
                if (showToast) showToast('Charcoal pit sealed airtight! Dark smoke is rising — wait 45s for conversion.');
            }
            pit.burnTimer -= dt;
            if (particles && particles.spawnAmbientMote && Math.random() < dt * 2.2) {
                const sample = pit.blocks[Math.floor(Math.random() * pit.blocks.length)];
                if (player && player.pos && Math.hypot(sample[0] - player.pos.x, sample[2] - player.pos.z) < 32) {
                    particles.spawnAmbientMote(new THREE.Vector3(sample[0] + 0.5, sample[1] + 1.5, sample[2] + 0.5), 0x6b7280, 1.1, 2.2, 1.1);
                }
            }
            if (pit.burnTimer <= 0) {
                for (const [bx, by, bz] of pit.blocks) {
                    if (window.AE.setVoxel) {
                        const res = window.AE.setVoxel(world, bx, by, bz, BLOCK.CHARCOAL_PILE);
                        if (res && engine && window.AE.remeshChunkAndNeighbors) {
                            window.AE.remeshChunkAndNeighbors(res.cx, res.cz, res.lx, res.lz, world, engine);
                        }
                    }
                }
                world.charcoalPits.splice(i, 1);
                if (showToast) showToast('Charcoal pit complete! Dig away the cover and mine the Charcoal Piles.');
            }
        } else {
            if (pit.sealed) {
                pit.sealed = false;
                pit.sealTimer = Math.min(12, Math.max(pit.sealTimer || 0, 8));
                if (showToast) showToast(`Charcoal pit has an air opening! Seal it within ${Math.ceil(pit.sealTimer)}s or it will burn to ash!`);
            }
            pit.sealTimer -= dt;
            if (particles && particles.spawnAmbientMote && Math.random() < dt * 3.0) {
                const sample = pit.blocks[Math.floor(Math.random() * pit.blocks.length)];
                particles.spawnAmbientMote(new THREE.Vector3(sample[0] + 0.5, sample[1] + 1.0, sample[2] + 0.5), 0xf97316, 0.9, 1.2, 0.7);
            }
            if (pit.sealTimer <= 0) {
                for (const [bx, by, bz] of pit.blocks) {
                    if (window.AE.setVoxel) {
                        const res = window.AE.setVoxel(world, bx, by, bz, BLOCK.AIR);
                        if (res && engine && window.AE.remeshChunkAndNeighbors) {
                            window.AE.remeshChunkAndNeighbors(res.cx, res.cz, res.lx, res.lz, world, engine);
                        }
                    }
                }
                world.charcoalPits.splice(i, 1);
                if (showToast) showToast('Charcoal pit had an air opening — the firewood burned away to ash!');
            }
        }
    }
}

function updateV7Structures(dt, world, player, particles, showToast) {
    updateCharcoalPits(dt, world, player, particles, showToast);
    if (!world || !world.structures) return;
    const season = (window.AE.SEASONS && window.AE.SEASONS[world.seasonIndex]) || { name: 'Spring' };
    const isWinter = season.name === 'Winter';
    const isRaining = (world.localWeatherMode === 'rain' && (world.precipIntensity || 0) > 0.25);

    for (let i = 0; i < world.structures.length; i++) {
        const s = world.structures[i];
        // Charcoal Pit: smolders for 60s -> ready to harvest 6x Charcoal
        if (s.type === 'charcoal_pit') {
            if (s.timer === undefined) s.timer = 60;
            if (s.timer > 0) {
                s.timer = Math.max(0, s.timer - dt);
                if (particles && particles.spawnAmbientMote && Math.random() < dt * 1.4 && player && s.pos && s.pos.distanceTo(player.pos) < 26) {
                    particles.spawnAmbientMote(new THREE.Vector3(s.pos.x, s.pos.y + 0.78, s.pos.z), 0x8a8e94, 0.85, 1.8, 0.9);
                }
            }
        }
        // Berry Planter: regrows fresh berries in Spring-Autumn (pauses in Winter)
        if (s.type === 'berry_planter') {
            if (s.hasFruit === undefined) s.hasFruit = true;
            if (!s.hasFruit && !isWinter) {
                s.timer = (s.timer || 0) + dt;
                if (s.timer >= 55) {
                    s.hasFruit = true;
                    s.timer = 0;
                }
            }
        }
        // Realistic Burn Timers on placed Torches, Campfires, Lanterns & Wall Sconces
        if (s.type === 'torch_post' || s.type === 'campfire' || s.type === 'iron_lantern' || s.type === 'wall_sconce') {
            const maxFuel = (s.type === 'iron_lantern' || s.type === 'wall_sconce') ? 600 : 360;
            if (s.fuel === undefined) s.fuel = maxFuel;
            const drainRate = (isRaining && !world.isUnderground && (s.type === 'torch_post' || s.type === 'campfire')) ? 1.8 : 1.0;
            s.fuel = Math.max(0, s.fuel - dt * drainRate);
            const lit = s.fuel > 0;
            if (s.light) s.light.intensity = lit ? (s.type === 'campfire' ? 2.4 : 1.8) : 0.0;
            if (s.flameMesh) s.flameMesh.visible = lit;
        }
    }
}

function interactV7Structure(s, player, world, particles, soundEngine, onInventoryChange, spawnPopup, showToast) {
    if (!s || !player) return false;
    if (s.type === 'charcoal_pit') {
        if (s.timer < 0) {
            const haveLogs = window.AE.countMaterialInInv ? window.AE.countMaterialInInv(player, 'log') : 0;
            if (haveLogs < 4) {
                if (showToast) showToast(`Charcoal Pit is empty. Bring 4 Logs to reload & ignite (${haveLogs}/4).`);
                return true;
            }
            if (window.AE.canIgniteInWeather && !window.AE.canIgniteInWeather(player, world, showToast)) return true;
            if (window.AE.consumeMaterialFromInv) window.AE.consumeMaterialFromInv(player, 'log', 4, onInventoryChange);
            s.timer = 60;
            if (showToast) showToast('Loaded 4 Logs into the Earthen Charcoal Pit — smoldering for 60s!');
            return true;
        }
        if ((s.timer || 0) > 0) {
            if (showToast) showToast(`Charcoal Pit smoldering... ${Math.ceil(s.timer)}s remaining.`);
            return true;
        }
        if (window.AE.addItem) window.AE.addItem(player, 'charcoal', 6, onInventoryChange);
        s.timer = -1; // Empty — requires 4 logs on next interact to start a new 60s cycle
        if (particles) particles.spawnBurst(s.pos.clone().add(new THREE.Vector3(0, 0.6, 0)), 0x3b3632, 10);
        if (spawnPopup) spawnPopup(s.pos, '+6 Charcoal', 'loot');
        if (showToast) showToast('Harvested 6× Charcoal from the Earthen Charcoal Pit! Reload with 4 Logs to burn again.');
        return true;
    }
    if (s.type === 'berry_planter') {
        if (s.hasFruit === false) {
            if (showToast) showToast('Berry Planter is regrowing fresh berries...');
            return true;
        }
        s.hasFruit = false;
        s.timer = 0;
        if (window.AE.addItem) window.AE.addItem(player, 'berries', 3, onInventoryChange);
        if (window.AE.recordProfEvent) window.AE.recordProfEvent(player, 'herbsGathered', 1, showToast);
        if (spawnPopup) spawnPopup(s.pos, '+3 Berries', 'loot');
        if (showToast) showToast('Harvested 3 fresh berries from your Homestead Planter!');
        return true;
    }
    if (s.type === 'wall_sconce' || s.type === 'iron_lantern') {
        const hasOil = window.AE.hasItem && window.AE.hasItem(player, 'lantern_oil', 1);
        if ((s.fuel || 0) < 480 && hasOil) {
            window.AE.consumeItem(player, 'lantern_oil', 1, onInventoryChange);
            s.fuel = 600;
            if (showToast) showToast('Refueled lamp with Tallow Lantern Oil (100% fuel).');
            return true;
        }
        if (showToast) showToast(`Lamp fuel: ${Math.round(((s.fuel || 0) / 600) * 100)}% (refuel with Tallow Lantern Oil).`);
        return true;
    }
    if (s.type === 'clay_crock') {
        if (showToast) showToast('Clay Storage Crock: active preservation aura (-90% meat spoilage nearby).');
        return true;
    }
    if (s.type === 'armor_stand' || s.type === 'weapon_rack') {
        if (showToast) showToast(s.type === 'armor_stand' ? 'Homestead Armor Stand: press I to swap equipped Armor Sets & Masks.' : 'Oak Weapon Rack: keeps forged spears & axes ready at your base.');
        return true;
    }
    if (s.type === 'leather_bellows') {
        if (window.AE.boostNearbySmelters) window.AE.boostNearbySmelters(25);
        if (soundEngine && soundEngine.playTone) soundEngine.playTone(135, 0.25, 'triangle', 0.08);
        if (particles) particles.spawnBurst(s.pos.clone().add(new THREE.Vector3(0, 0.4, 0)), 0xf97316, 10);
        if (showToast) showToast('Pumped Leather Bellows — blast air boosts nearby Forge & Bloomery heat (+25s, 2.2× speed)!');
        return true;
    }
    return false;
}


// ============================================================================
// 7. REALISTIC CARRY WEIGHT, ENCUMBRANCE & SWIM BUOYANCY
// ============================================================================
const ITEM_WEIGHT_OVERRIDES = {
    // Heavy raw stones & ores
    stone: 1.2, limestone: 1.2, slate: 1.3, sandstone: 1.1, granite: 1.3, basalt: 1.4,
    cobble: 1.2, stone_bricks: 1.3, mossy_bricks: 1.3, limestone_bricks: 1.3,
    slate_bricks: 1.4, sandstone_bricks: 1.2, basalt_bricks: 1.5, mudbricks: 1.0,
    dirt: 0.9, sand: 1.0, gravel: 1.1, clay: 1.0, mortar: 0.9,
    iron_ore: 1.8, copper_ore: 1.6, surface_copper: 1.6, tin_ore: 1.6, zinc_ore: 1.6,
    bismuth_ore: 1.8, gold_ore: 2.4, silver_ore: 2.1, gold_silver_ore: 2.2,
    coal_ore: 1.1, bituminous_ore: 1.1, obsidian: 2.2, quartz_ore: 1.4,
    malachite_ore: 1.7, galena_ore: 2.1, halite_ore: 1.2, sulfur_ore: 1.1, saltpeter_ore: 1.0,
    gem_ore: 1.4, flint_rock: 0.9,
    // Smelted metals & ingots
    lead_ingot: 2.2, gold_ingot: 2.4, silver_ingot: 2.0, steel_ingot: 1.8,
    iron_ingot: 1.7, bronze_ingot: 1.6, copper_ingot: 1.5, tin_ingot: 1.4,
    zinc_ingot: 1.4, brass_ingot: 1.5, bismuth_ingot: 1.7,
    // Timber & planks
    oak_log: 1.5, pine_log: 1.3, birch_log: 1.4, ancient_log: 1.9,
    redwood_log: 1.7, jungle_log: 1.8, swamp_log: 1.6, acacia_log: 1.5,
    oak_planks: 0.6, pine_planks: 0.55, birch_planks: 0.55, ancient_planks: 0.75,
    redwood_planks: 0.65, jungle_planks: 0.7, swamp_planks: 0.65, acacia_planks: 0.6,
    // Light forage, ammo, & consumables
    arrow: 0.06, iron_arrow: 0.09, steel_arrow: 0.1, crossbow_bolt: 0.08,
    feather: 0.02, plant_fiber: 0.04, twine: 0.06, string: 0.04,
    berries: 0.08, yarrow: 0.06, chamomile: 0.06, mushroom: 0.08, glow_shroom: 0.1,
    herbal_poultice: 0.15, splint: 0.45, waterskin: 0.6, lantern_oil: 0.5,
    cloak: 1.8
};

function getItemWeight(itemId) {
    if (!itemId) return 0;
    if (ITEM_WEIGHT_OVERRIDES[itemId] !== undefined) return ITEM_WEIGHT_OVERRIDES[itemId];
    const ITEMS = window.AE.ITEMS || {};
    const def = ITEMS[itemId];
    if (!def) return 0.4;
    if (typeof def.weight === 'number') return def.weight;

    // Armor pieces
    if (def.armorSlot) {
        const isHeavy = /iron|steel|obsidian/.test(itemId);
        const isMid = /copper|bronze/.test(itemId);
        const slotMult = def.armorSlot === 'chest' ? 1.0 : (def.armorSlot === 'boots' ? 0.55 : 0.45);
        const base = isHeavy ? 10.5 : (isMid ? 7.5 : 3.2);
        return Math.round(base * slotMult * 10) / 10;
    }

    switch (def.category) {
        case 'block': return 1.0;
        case 'mat':
            if (/ingot|ore|bar/.test(itemId)) return 1.6;
            if (/hide|pelt|leather/.test(itemId)) return 0.8;
            return 0.35;
        case 'tool':
        case 'weapon':
            if (/bow|crossbow/.test(itemId)) return 2.2;
            if (/steel|iron|obsidian/.test(itemId)) return 3.2;
            if (/bronze|copper/.test(itemId)) return 2.8;
            return 1.8;
        case 'food':
            if (/meat|venison|steak|trout|salmon|pike|stew|roast/.test(itemId)) return 0.55;
            return 0.18;
        case 'station':
        case 'structure':
            return 2.6;
        default:
            return 0.35;
    }
}

function computeCarryWeight(player) {
    if (!player) return { totalKg: 0, maxKg: 125, packKg: 0, wornKg: 0, wornMetalKg: 0, ratio: 0 };
    let packKg = 0;
    const inv = Array.isArray(player.inventory) ? player.inventory : [];
    for (let i = 0; i < inv.length; i++) {
        const slot = inv[i];
        if (!slot || !slot.id || !(slot.count > 0)) continue;
        packKg += getItemWeight(slot.id) * slot.count;
    }

    let wornKg = 0;
    let wornMetalKg = 0;
    const equippedFields = ['equippedHelmet', 'equippedChest', 'equippedBoots', 'equippedCloak'];
    for (let i = 0; i < equippedFields.length; i++) {
        const eq = player[equippedFields[i]];
        if (!eq) continue;
        const eqId = typeof eq === 'string' ? eq : eq.id;
        if (!eqId) continue;
        const w = getItemWeight(eqId);
        // Worn gear distributes weight across the body (60% encumbrance impact)
        wornKg += w * 0.6;
        if (/copper|bronze|iron|steel|obsidian/.test(eqId)) {
            wornMetalKg += w;
        }
    }

    const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
    const baseMax = 125;
    const cloakBonus = player.equippedCloak ? 12 : 0;
    const vigorBonus = (player.buffs && player.buffs.vigor > 0) ? 18 : 0;
    const profBonus = profMods && profMods.carryWeightBonus ? profMods.carryWeightBonus : 0;
    const maxKg = Math.max(25, baseMax + cloakBonus + vigorBonus + profBonus);

    const totalKg = Math.round((packKg + wornKg) * 10) / 10;
    const ratio = totalKg / maxKg;
    return {
        totalKg,
        maxKg,
        packKg: Math.round(packKg * 10) / 10,
        wornKg: Math.round(wornKg * 10) / 10,
        wornMetalKg: Math.round(wornMetalKg * 10) / 10,
        ratio
    };
}

function getEncumbranceState(player) {
    const w = computeCarryWeight(player);
    const r = w.ratio;
    // Heavy metal armor pulls you down in water even if pack is light
    const armorSinkOffset = w.wornMetalKg > 0 ? -Math.min(1.45, w.wornMetalKg * 0.075) : 0;

    if (r < 0.70) {
        return {
            ...w,
            tier: 'light',
            label: 'Light',
            moveMult: 1.0,
            sprintDrainMult: 1.0,
            stamRegenMult: 1.0,
            dodgeCostMult: 1.0,
            canSprint: true,
            canDodge: true,
            canJump: true,
            buoyancyOffset: 0,
            armorSinkOffset,
            fallDamageMult: 1.0
        };
    }
    if (r < 1.0) {
        const t = (r - 0.70) / 0.30;
        return {
            ...w,
            tier: 'burdened',
            label: 'Burdened',
            moveMult: 0.94 - t * 0.14,
            sprintDrainMult: 1.20 + t * 0.25,
            stamRegenMult: 0.85 - t * 0.15,
            dodgeCostMult: 1.25,
            canSprint: true,
            canDodge: true,
            canJump: true,
            buoyancyOffset: -0.35 - t * 0.35,
            armorSinkOffset,
            fallDamageMult: 1.15
        };
    }
    if (r < 1.30) {
        const t = (r - 1.0) / 0.30;
        return {
            ...w,
            tier: 'overencumbered',
            label: 'Overencumbered',
            moveMult: 0.58 - t * 0.16,
            sprintDrainMult: 1.6,
            stamRegenMult: 0.55,
            dodgeCostMult: 1.75,
            canSprint: false,
            canDodge: true,
            canJump: true,
            buoyancyOffset: -1.15 - t * 0.5,
            armorSinkOffset,
            fallDamageMult: 1.35
        };
    }
    return {
        ...w,
        tier: 'crushed',
        label: 'Crushed',
        moveMult: 0.22,
        sprintDrainMult: 2.0,
        stamRegenMult: 0.35,
        dodgeCostMult: 2.2,
        canSprint: false,
        canDodge: false,
        canJump: false,
        buoyancyOffset: -2.2,
        armorSinkOffset,
        fallDamageMult: 1.6
    };
}

    Object.assign(window.AE, {
        ARMOR_TIERS,
        getPlayerArmorStats, syncPlayerArmorVisuals, equipArmorSlot, cycleArmorSlot, cycleArmorChest, degradeEquippedArmor,
        attachWolfCollar, tryTameOrCommandWolf, updateWolfCompanion,
        startFishingMinigame, updateFishingMinigame, resolveFishingStrike, cancelFishingMinigame,
        drinkRawWater, applyFallInjuryCheck, updateHardcorePhysiology, useV7ConsumableOrTool,
        getToolEfficiency, degradeToolEdge, repairAllToolsAtAnvil,
        updateV7Structures, interactV7Structure, igniteFirewoodPit, isFirewoodPitSealed,
        getItemWeight, computeCarryWeight, getEncumbranceState
    });
})();
