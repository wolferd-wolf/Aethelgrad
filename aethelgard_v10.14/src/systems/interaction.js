// Module: src/systems/interaction.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v2.0 — Dedicated Workstation Interaction, 8 Biome POIs,
// River Copper Panning, Metal Spear Combat & Realistic Foley
// ============================================================================

const { SEASONS, ITEMS, BLOCK, getVoxel, isSolidBlock } = window.AE;
const { soundEngine } = window.AE;
const { sampleTerrainAt } = window.AE;
const { hidePropInstances, setBerryFruitVisibility } = window.AE;
const { disposeObject3D } = window.AE;
const { hasItem, addItem, consumeItem, deductToolDurability } = window.AE;
const { advanceWorldTime } = window.AE;

const _kb = new THREE.Vector3();


function removePlacedTorch(s, player, world, engine, particles, onInventoryChange, showToast) {
    if (!s || s.type !== 'torch_post') return false;
    if (s.mesh && engine && engine.scene) {
        engine.scene.remove(s.mesh);
        if (disposeObject3D) disposeObject3D(s.mesh);
    }
    const idx = world.structures.indexOf(s);
    if (idx !== -1) world.structures.splice(idx, 1);
    world.structureMap.delete(`${s.wx},${s.wz}`);
    addItem(player, 'torch', 1, onInventoryChange);
    if (window.AE.remeshChunkAndNeighbors && engine) {
        const cx = Math.floor(s.wx / 16);
        const cz = Math.floor(s.wz / 16);
        const lx = ((s.wx % 16) + 16) % 16;
        const lz = ((s.wz % 16) + 16) % 16;
        window.AE.remeshChunkAndNeighbors(cx, cz, lx, lz, world, engine);
    }
    if (particles && s.pos) particles.spawnBurst(s.pos, 0xfb923c, 6);
    if (soundEngine && soundEngine.playMiningHit) soundEngine.playMiningHit('wood');
    if (showToast) showToast('Picked up Charcoal Torch (+1).');
    return true;
}

function getBestMeleeWeapon(player) {
    const sel = player.inventory[player.selectedSlot];
    if (sel && ITEMS[sel.id] && ITEMS[sel.id].damage) {
        if (window.AE.getWeaponCombatProfile) return window.AE.getWeaponCombatProfile(player, sel);
        return { id: sel.id, damage: ITEMS[sel.id].damage, reach: ITEMS[sel.id].reach || 3.1 };
    }
    let bestId = null;
    let bestDmg = 0;
    for (let i = 0; i < (player.inventory || []).length; i++) {
        const it = player.inventory[i];
        if (!it || !it.id) continue;
        const def = ITEMS[it.id];
        if (def && def.damage && def.weaponClass !== 'crossbow' && def.damage > bestDmg) {
            bestDmg = def.damage;
            bestId = it;
        }
    }
    if (bestId) {
        if (window.AE.getWeaponCombatProfile) return window.AE.getWeaponCombatProfile(player, bestId);
        return { id: bestId.id, damage: bestDmg, reach: ITEMS[bestId.id].reach || 3.1 };
    }
    return { id: null, damage: 14, reach: 2.1 };
}

function getNearbyContextTarget(player, world, getTileAt, findWater) {
    if (window.AE.getNearbyPitKilnPrompt) {
        const pk = window.AE.getNearbyPitKilnPrompt(player, world);
        if (pk) return pk;
    }
    for (const poi of world.pois.values()) {
        const d = Math.hypot(player.pos.x - poi.wx, player.pos.z - poi.wz);
        if (d < 3.6) {
            if (poi.type === 'waystone' && !poi.discovered) {
                return { type: 'waystone', obj: poi, label: `Attune ${poi.name}` };
            }
            if (poi.type === 'thermal_spring') {
                return { type: 'thermal_spring', obj: poi, label: 'Warm at Geothermal Spring' };
            }
            if (poi.type !== 'waystone' && !poi.looted) {
                return { type: 'poi_loot', obj: poi, label: `Search ${poi.name}` };
            }
        }
    }

    for (const c of world.carcasses) {
        if (player.pos.distanceTo(c.pos) < 2.4) {
            return { type: 'carcass', obj: c, label: `Butcher ${c.title}` };
        }
    }

    const weap = getBestMeleeWeapon(player);
    for (const a of world.animals) {
        if (a.hp > 0 && !a.isTamed && player.pos.distanceTo(a.pos) <= weap.reach) {
            return { type: 'animal', obj: a, label: `Strike ${a.title}` };
        }
    }

    // Dedicated Workstation Blocks (Press E to open that station's exclusive UI!)
    if (window.AE.findNearbyStationBlock) {
        const nearTable = window.AE.findNearbyStationBlock(world, player.pos, BLOCK.CRAFTING_TABLE, 3.3);
        if (nearTable) return { type: 'station', station: 'table', label: 'Open Crafting Table' };
        const nearFurn = window.AE.findNearbyStationBlock(world, player.pos, BLOCK.FURNACE, 3.3);
        if (nearFurn) return { type: 'station', station: 'furnace', label: 'Open Stone Furnace' };
    }

    // Firewood Pile (Vintage Story Charcoal Pit ignition)
    if (BLOCK.FIREWOOD_PILE && window.AE.getVoxel) {
        const ppx = Math.floor(player.pos.x), ppy = Math.floor(player.pos.y), ppz = Math.floor(player.pos.z);
        for (let dy = -1; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
                for (let dz = -2; dz <= 2; dz++) {
                    const bx = ppx + dx, by = ppy + dy, bz = ppz + dz;
                    if (window.AE.getVoxel(world, bx, by, bz) === BLOCK.FIREWOOD_PILE) {
                        const sel = player.inventory && player.inventory[player.selectedSlot];
                        const hasLighter = sel && (sel.id === 'torch' || sel.id === 'fire_striker');
                        return {
                            type: 'ignite_firewood',
                            bx, by, bz,
                            label: hasLighter ? 'Ignite Firewood Pit (Torch)' : 'Firewood Pile (Hold Torch + E to Ignite)'
                        };
                    }
                }
            }
        }
    }

    // v10.9 Vintage Story In-World Firepits (Campfires)
    if (window.AE.getNearbyFirepitPrompt) {
        const fpp = window.AE.getNearbyFirepitPrompt(player, world);
        if (fpp) return fpp;
    }

    // v10.5 Vintage Story In-World Barrels, Cooking Pots/Crocks/Ovens, Ground Storage & Mech Power
    if (window.AE.getNearbyBarrelPrompt) {
        const bp = window.AE.getNearbyBarrelPrompt(player, world);
        if (bp) return bp;
    }
    if (window.AE.getNearbyCookingPrompt) {
        const cp = window.AE.getNearbyCookingPrompt(player, world);
        if (cp) return cp;
    }
    if (window.AE.getNearbyGroundOrMechPrompt) {
        const gp = window.AE.getNearbyGroundOrMechPrompt(player, world);
        if (gp) return gp;
    }

    // v10 World Metallurgy & Compost Barrels
    if (Array.isArray(world.bloomeryBatches)) {
        for (const b of world.bloomeryBatches) {
            if (b && b.state === 'ready' && Math.hypot(player.pos.x - b.wx, player.pos.z - b.wz) < 3.4) {
                return { type: 'v10_bloomery_harvest', obj: b, label: `Harvest Iron Bloomery (${b.blooms}× Bloom)` };
            }
        }
    }
    if (Array.isArray(world.cementationFurnaces)) {
        for (const f of world.cementationFurnaces) {
            if (f && (f.state === 'paused_no_fuel' || (f.state === 'firing' && (f.fuelRemainingHours || 0) < 12)) && Math.hypot(player.pos.x - f.wx, player.pos.z - f.wz) < 3.4) {
                return { type: 'v10_cementation_refuel', obj: f, label: 'Refuel Cementation Furnace (Charcoal)' };
            }
        }
    }
    if (Array.isArray(world.beeSkeps)) {
        for (const sk of world.beeSkeps) {
            if (sk && sk.state === 'harvestable' && Math.hypot(player.pos.x - sk.wx, player.pos.z - sk.wz) < 3.0) {
                return { type: 'v10_skep_harvest', obj: sk, label: 'Harvest Honeycomb & Beeswax from Skep' };
            }
        }
    }
    if (Array.isArray(world.compostBarrels)) {
        for (const cb of world.compostBarrels) {
            if (cb && cb.state === 'ready' && Math.hypot(player.pos.x - cb.wx, player.pos.z - cb.wz) < 3.0) {
                return { type: 'v10_compost_harvest', obj: cb, label: 'Harvest Rich Compost' };
            }
        }
    }

    // Deployed Workstations & Structures
    for (const s of world.structures) {
        const d = player.pos.distanceTo(s.pos);
        if ((s.type === 'wooden_door' || s.type === 'fence_gate') && d < 2.8) {
            const nm = s.type === 'fence_gate' ? 'Fence Gate' : 'Wooden Door';
            return { type: s.type, obj: s, label: s.isOpen ? `Close ${nm}` : `Open ${nm}` };
        }
        if (s.type === 'storage_chest' && d < 2.8) {
            const cnt = (s.chestItems || []).length;
            return { type: 'storage_chest', obj: s, label: `Open Storage Chest (${cnt}/16)` };
        }
        if (s.type === 'camp_bed' && d < 2.8) {
            return { type: 'camp_bed', obj: s, label: 'Sleep Until Dawn & Set Respawn' };
        }
        if (s.type === 'relic_chest' && d < 2.9 && !s.opened) {
            return { type: 'relic_chest', obj: s, label: 'Open Ancient Relic Chest' };
        }
        if (s.type === 'crop_plot' && d < 2.6 && (s.stage >= 2 || s.cropStage >= 2)) {
            return { type: 'crop_harvest', obj: s, label: 'Harvest Mature Crops' };
        }
        if (s.type === 'timber_raft' && d < 3.4) {
            return { type: 'timber_raft', obj: s, label: player.onRaft === s ? 'Disembark Raft' : 'Board Sailing Raft' };
        }
        if (s.type === 'bloomery' && d < 3.2) {
            return { type: 'station', station: 'bloomery', label: 'Open Clay Bloomery' };
        }
        if (s.type === 'anvil' && d < 3.2) {
            return { type: 'station', station: 'anvil', label: 'Open Bronze Anvil' };
        }
        if (s.type === 'runeforge' && d < 3.2) {
            return { type: 'station', station: 'runeforge', label: 'Open Runeforge Altar' };
        }
        if (s.type === 'snare' && s.triggered && d < 2.4) {
            return { type: 'snare', obj: s, label: 'Collect Trapped Hare' };
        }
        if (s.type === 'campfire' && d < 2.8) {
            const sel = player.inventory[player.selectedSlot];
            if (sel && sel.id === 'stick' && s.fuel < 210) {
                return { type: 'campfire_stoke', obj: s, label: 'Stoke Campfire (+Wood)' };
            }
            return { type: 'station', station: 'campfire', label: 'Cook at Campfire' };
        }
        if (s.type === 'shelter' && d < 2.8) {
            return { type: 'shelter', obj: s, label: 'Rest at Shelter (+6 Hours)' };
        }
        if (s.type === 'torch_post' && d < 2.9) {
            return { type: 'torch_pickup', obj: s, label: 'Pick Up Charcoal Torch' };
        }
        if (['charcoal_pit', 'berry_planter', 'wall_sconce', 'clay_crock', 'armor_stand', 'weapon_rack', 'leather_bellows'].includes(s.type) && d < 3.0) {
            const lblMap = { charcoal_pit: 'Inspect / Harvest Charcoal Pit', berry_planter: 'Harvest Berry Planter', wall_sconce: 'Refuel Wall Sconce', clay_crock: 'Inspect Clay Crock', armor_stand: 'Inspect Armor Stand', weapon_rack: 'Inspect Weapon Rack', leather_bellows: 'Pump Leather Bellows' };
            return { type: 'v7_struct', obj: s, label: lblMap[s.type] || 'Interact' };
        }
    }

    const curTile = getTileAt(player.pos.x, player.pos.z);
    const adjWater = findWater(player.pos, 2.2);
    if (((curTile && curTile.biome.liquid) || adjWater) && !world.waterFrozen) {
        if (weap.id && player.thirst > 72 && (!hasItem(player, 'waterskin') || player.waterskinCharges >= 3)) {
            return { type: 'fish', label: 'Spear-Fish River Trout' };
        }
        // River Panning requires BOTH a crafted Wooden Pan AND nearby Sand/Gravel riverbed!
        if (hasItem(player, 'wooden_pan') && player.thirst > 78 && (!hasItem(player, 'waterskin') || player.waterskinCharges >= 3)) {
            let hasGravelOrSand = false;
            const ppx = Math.floor(player.pos.x), ppy = Math.floor(player.pos.y), ppz = Math.floor(player.pos.z);
            for (let dx = -2; dx <= 2 && !hasGravelOrSand; dx++) {
                for (let dz = -2; dz <= 2 && !hasGravelOrSand; dz++) {
                    for (let dy = -2; dy <= 0 && !hasGravelOrSand; dy++) {
                        const vb = getVoxel(world, ppx + dx, ppy + dy, ppz + dz);
                        if (vb === BLOCK.SAND || vb === BLOCK.GRAVEL) hasGravelOrSand = true;
                    }
                }
            }
            if (hasGravelOrSand) {
                return { type: 'pan_copper', label: 'Pan River Gravel (Wooden Pan)' };
            }
        }
        return { type: 'water', label: hasItem(player, 'waterskin') && player.waterskinCharges < 3 ? 'Drink & Refill Waterskin' : 'Drink Fresh Water' };
    }

    const px = Math.floor(player.pos.x);
    const pz = Math.floor(player.pos.z);
    const aimX = (world._aimDir && Number.isFinite(world._aimDir.x)) ? world._aimDir.x : Math.sin(player.facing || 0);
    const aimZ = (world._aimDir && Number.isFinite(world._aimDir.z)) ? world._aimDir.z : Math.cos(player.facing || 0);
    const aimLen = Math.hypot(aimX, aimZ) || 1;
    const ndx = aimX / aimLen;
    const ndz = aimZ / aimLen;

    let bestProp = null;
    let bestScore = -Infinity;
    for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -3; dz <= 3; dz++) {
            const p = world.propGrid.get(`${px + dx},${pz + dz}`);
            if (!p) continue;
            const toX = p.pos.x - player.pos.x;
            const toZ = p.pos.z - player.pos.z;
            const hDist = Math.hypot(toX, toZ);
            const d = player.pos.distanceTo(p.pos);
            const maxReach = p.blocking ? 3.25 : 2.65;
            if (d > maxReach) continue;
            const align = hDist > 0.08 ? ((toX * ndx + toZ * ndz) / hDist) : 0.85;
            // Strongly prefer what the player is actually aiming/looking at over a closer side bush!
            const score = align * 2.6 - d * 0.42 + (align > 0.72 && p.blocking ? 0.35 : 0);
            if (score > bestScore) { bestScore = score; bestProp = p; }
        }
    }
    if (bestProp) {
        if (bestProp.type === 'berry_bush') {
            return { type: 'prop', obj: bestProp, label: bestProp.hasFruit ? 'Forage Wild Berries' : 'Berry Bush (Unripe)' };
        }
        if (bestProp.type === 'ore_pebble') {
            return { type: 'prop', obj: bestProp, label: `Pick Up ${bestProp.label}` };
        }
        return { type: 'prop', obj: bestProp, label: `Harvest ${bestProp.label}` };
    }

    return null;
}

function performContextAction(player, world, engine, particles, getTileAt, findWater, killAnimalCb, onInventoryChange, paintMapTile, paintChunkMap, spawnPopup, showToast, explicitProp = null) {
    if (!player.alive || player.actionCooldown > 0) return;
    player.actionCooldown = 0.30;

    const ctx = explicitProp ? { type: 'prop', obj: explicitProp, label: explicitProp.label || 'Harvest' } : getNearbyContextTarget(player, world, getTileAt, findWater);
    if (!ctx) {
        showToast('Nothing within reach.');
        return;
    }

    if (ctx.type === 'station') {
        if (window.AE.openCraftingStation) window.AE.openCraftingStation(ctx.station);
        return;
    } else if (ctx.type === 'waystone') {
        const poi = ctx.obj;
        poi.discovered = true;
        if (poi.visuals) {
            if (poi.visuals.runeMat) poi.visuals.runeMat.color.setHex(0x56c2f0);
            if (poi.visuals.light) poi.visuals.light.intensity = 1.7;
        }
        const baseX = Math.floor(poi.wx);
        const baseZ = Math.floor(poi.wz);
        const wsMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
        const chartR = Math.round(28 * (wsMods && wsMods.mapRevealMult ? wsMods.mapRevealMult : 1.0));
        for (let dx = -chartR; dx <= chartR; dx++) {
            for (let dz = -chartR; dz <= chartR; dz++) {
                if (dx * dx + dz * dz > chartR * chartR) continue;
                const wx = baseX + dx;
                const wz = baseZ + dz;
                const s = sampleTerrainAt(wx, wz, world.seasonIndex);
                paintMapTile(wx, wz, s.mapHex);
                world.exploredChunks.add(`${Math.floor(wx / 16)},${Math.floor(wz / 16)}`);
            }
        }
        player.hp = Math.min(player.maxHp, player.hp + 25);
        particles.spawnBurst(new THREE.Vector3(poi.wx, poi.height + 2.5, poi.wz), 0x56c2f0, 18, { gravity: 1.5, spread: 4.0 });
        soundEngine.playWaystoneChime();
        spawnPopup(player.pos, '+Waystone Attuned', 'crit');
        if (window.AE.recordProfEvent) window.AE.recordProfEvent(player, 'waystonesAttuned', 1, showToast);
        showToast(`Attuned ${poi.name} — Map charted & Fast Travel unlocked.`);
    } else if (ctx.type === 'thermal_spring') {
        player.bodyTemp = Math.min(37.4, player.bodyTemp + 2.5);
        player.hp = Math.min(player.maxHp, player.hp + 15);
        player.wetness = Math.max(0, player.wetness - 0.5);
        particles.spawnBurst(player.pos, 0x7dd3fc, 10);
        if (soundEngine.playWaterDrink) soundEngine.playWaterDrink('splash'); else soundEngine.playTone(340, 0.2, 'sine', 0.06);
        showToast('Warmed by geothermal mineral waters (+15 Vitality, warmth restored).');
    } else if (ctx.type === 'poi_loot') {
        const poi = ctx.obj;
        poi.looted = true;
        if (poi.visuals && poi.visuals.crate) poi.visuals.crate.visible = false;
        const lootProf = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
        const lootBonus = (lootProf && lootProf.bonusLootCount) ? lootProf.bonusLootCount : 0;

        if (poi.type === 'mineshaft') {
            addItem(player, 'copper_nugget', 4 + lootBonus, onInventoryChange);
            addItem(player, 'tin_nugget', 2, onInventoryChange);
            addItem(player, 'charcoal', 3, onInventoryChange);
            showToast(`Looted ${poi.name}: ${4 + lootBonus} Copper, 2 Tin & 3 Charcoal.`);
        } else if (poi.type === 'desert_shrine' || poi.type === 'jungle_temple') {
            addItem(player, 'silver_gold', 2 + lootBonus, onInventoryChange);
            addItem(player, 'copper_nugget', 3, onInventoryChange);
            addItem(player, 'poultice', 1, onInventoryChange);
            showToast(`Looted ${poi.name}: ${2 + lootBonus} Gold/Silver Electrum, Copper & Poultice.`);
        } else if (poi.type === 'watchtower' || poi.type === 'nomad_camp') {
            addItem(player, 'arrow', 8 + lootBonus * 2, onInventoryChange);
            addItem(player, 'cooked_meat', 2, onInventoryChange);
            addItem(player, 'pelt', 2 + lootBonus, onInventoryChange);
            showToast(`Looted ${poi.name}: ${8 + lootBonus * 2} Arrows, 2 Roasted Venison & ${2 + lootBonus} Hides.`);
        } else {
            addItem(player, 'flint', 2, onInventoryChange);
            addItem(player, 'copper_nugget', 2 + lootBonus, onInventoryChange);
            addItem(player, 'cooked_meat', 1, onInventoryChange);
            showToast(`Looted ${poi.name}: Flint, ${2 + lootBonus} Copper Nuggets & Roasted Venison.`);
        }
        particles.spawnBurst(new THREE.Vector3(poi.wx, poi.height + 0.5, poi.wz), 0xd49642, 12);
        soundEngine.playTone(460, 0.16, 'triangle');
        spawnPopup(player.pos, '+Landmark Supplies', 'loot');
        if (window.AE.recordProfEvent) window.AE.recordProfEvent(player, 'chestsLooted', 1, showToast);
    } else if (ctx.type === 'wooden_door' || ctx.type === 'fence_gate') {
        if (window.AE.toggleDoorStructure) window.AE.toggleDoorStructure(ctx.obj, soundEngine);
        const nm = ctx.type === 'fence_gate' ? 'Fence Gate' : 'Wooden Door';
        showToast(ctx.obj.isOpen ? `Opened ${nm}.` : `Closed ${nm}.`);
    } else if (ctx.type === 'storage_chest') {
        const chest = ctx.obj;
        chest.chestItems = chest.chestItems || [];
        if (window.AE.openWorkstationUI) {
            window.AE.openWorkstationUI('chest', `chest_${chest.wx}_${chest.wz}`, player, onInventoryChange, showToast, chest);
        }
    } else if (ctx.type === 'v10_firepit' && window.AE.interactInWorldFirepit) {
        window.AE.interactInWorldFirepit(ctx.obj, player, world, engine, particles, onInventoryChange, showToast);
    } else if (ctx.type === 'v10_barrel' && window.AE.interactInWorldBarrel) {
        window.AE.interactInWorldBarrel(ctx.obj, player, world, engine, particles, onInventoryChange, showToast);
    } else if ((ctx.type === 'v10_place_pot' || ctx.type === 'v10_cooking_pot' || ctx.type === 'v10_world_crock' || ctx.type === 'v10_clay_oven') && window.AE.interactInWorldCooking) {
        window.AE.interactInWorldCooking(ctx, player, world, engine, particles, onInventoryChange, showToast);
    } else if ((ctx.type === 'v10_quern' || ctx.type === 'v10_helve' || ctx.type === 'v10_windmill' || ctx.type === 'v10_ground_pile') && window.AE.interactGroundOrMech) {
        window.AE.interactGroundOrMech(ctx, player, world, engine, particles, onInventoryChange, showToast);
    } else if (ctx.type === 'v10_bloomery_harvest' && window.AE.harvestBloomeryBatch) {
        const res = window.AE.harvestBloomeryBatch(ctx.obj);
        if (res) {
            addItem(player, 'iron_bloom', res.blooms || 1, onInventoryChange);
            if (res.salvagedBricks > 0) addItem(player, 'fireclay_brick', res.salvagedBricks, onInventoryChange);
            if (soundEngine && soundEngine.playTone) soundEngine.playTone(320, 0.16, 'triangle', 0.07);
            showToast(`Harvested ${res.blooms}× Iron Bloom & salvaged ${res.salvagedBricks}× Fireclay Brick!`);
        }
    } else if (ctx.type === 'v10_cementation_refuel' && window.AE.refuelCementationFurnace) {
        if (!hasItem(player, 'charcoal', 2)) {
            showToast('Requires 2× Charcoal to refuel the Cementation Furnace.');
            return;
        }
        consumeItem(player, 'charcoal', 2, onInventoryChange);
        window.AE.refuelCementationFurnace(ctx.obj, 24);
        if (soundEngine && soundEngine.playTone) soundEngine.playTone(240, 0.14, 'sine', 0.06);
        showToast('Refueled Cementation Furnace (+24h burn time).');
    } else if (ctx.type === 'v10_skep_harvest') {
        ctx.obj.state = 'populated';
        ctx.obj.elapsedDays = 0;
        addItem(player, 'honeycomb', 3, onInventoryChange);
        addItem(player, 'beeswax', 2, onInventoryChange);
        showToast('Harvested 3× Honeycomb & 2× Beeswax from Bee Skep!');
    } else if (ctx.type === 'v10_compost_harvest') {
        ctx.obj.state = 'harvested';
        addItem(player, 'compost', 4, onInventoryChange);
        const idx = world.compostBarrels.indexOf(ctx.obj);
        if (idx >= 0) world.compostBarrels.splice(idx, 1);
        showToast('Harvested 4× Rich Compost for N-P-K Farmland!');
    } else if (ctx.type === 'camp_bed') {
        world.respawnPos = { x: ctx.obj.pos.x, y: ctx.obj.pos.y + 0.5, z: ctx.obj.pos.z };
        const curH = world.timeOfDay;
        const hrsToDawn = curH >= 18.0 ? (24 - curH + 6.0) : (curH < 5.5 ? (6.0 - curH) : 6.0);
        advanceWorldTime(hrsToDawn, world, engine, paintChunkMap, showToast);
        player.hp = Math.min(player.maxHp, player.hp + 45);
        player.stamina = player.maxStamina;
        player.bodyTemp = 37.0;
        player.wetness = 0;
        player.fatigue = 0;
        if (soundEngine && soundEngine.playTone) soundEngine.playTone(280, 0.28, 'sine', 0.06);
        showToast(`Slept until ${hrsToDawn > 6.1 || curH >= 18 ? 'Dawn' : 'rested'} (+45 HP, Fully Rested, Respawn Set!).`);
    } else if (ctx.type === 'relic_chest') {
        if (window.AE.openRelicChest) {
            window.AE.openRelicChest(ctx.obj, player, world, particles, onInventoryChange, spawnPopup, showToast);
        }
    } else if (ctx.type === 'crop_harvest') {
        const plot = ctx.obj;
        plot.cropStage = 0;
        plot.cropTimer = 0;
        if (plot.stages) { plot.stages.forEach((m, idx) => { m.visible = idx === 0; }); }
        addItem(player, 'berries', 3, onInventoryChange);
        addItem(player, 'grain', 2, onInventoryChange);
        addItem(player, 'herb', 2, onInventoryChange);
        addItem(player, 'fiber', 2, onInventoryChange);
        particles.spawnBurst(plot.pos, 0x84cc16, 10);
        if (soundEngine.playBlockPlace) soundEngine.playBlockPlace('sapling');
        spawnPopup(plot.pos, '+3 Berries, +2 Grain, +2 Yarrow, +2 Fiber', 'loot');
        showToast('Harvested mature farm plot!');
    } else if (ctx.type === 'timber_raft') {
        if (player.onRaft === ctx.obj) {
            player.onRaft = null;
            showToast('Disembarked from Timber Raft.');
        } else {
            player.onRaft = ctx.obj;
            player.pos.set(ctx.obj.pos.x, ctx.obj.pos.y + 0.35, ctx.obj.pos.z);
            showToast('Boarded Sailing Raft — steer with WASD across oceans!');
        }
    } else if (ctx.type === 'shelter') {
        const curTotalHrs = world.day * 24 + world.timeOfDay;
        if (curTotalHrs - world.lastRestHour < 4.0 && (player.fatigue || 0) < 35) {
            showToast('You are already well rested.');
            return;
        }
        world.lastRestHour = curTotalHrs + 6.0;
        advanceWorldTime(6.0, world, engine, paintChunkMap, showToast);

    for (let i = 0; i < world.structures.length; i++) {
            const st = world.structures[i];
            if (st.type === 'campfire') st.fuel -= 60;
            else if (st.type === 'snare' && !st.triggered) st.timer += 36;
        }
        const season = SEASONS[world.seasonIndex];
        if (season.name !== 'Winter') {
            for (let i = 0; i < world.berryBushes.length; i++) {
                const b = world.berryBushes[i];
                if (!b.hasFruit) {
                    b.hasFruit = true;
                    b.regrowTimer = 0;
                    setBerryFruitVisibility(b, true);
                }
            }
        }

        player.hp = Math.min(player.maxHp, player.hp + 28);
        player.stamina = player.maxStamina;
        player.fatigue = Math.max(0, (player.fatigue || 0) - 75);
        player.bodyTemp = Math.max(player.bodyTemp, 36.8);
        player.hunger = Math.max(8, player.hunger - 14);
        player.thirst = Math.max(8, player.thirst - 16);
        soundEngine.playTone(300, 0.25, 'sine', 0.06);
        showToast('Rested 6 hours in shelter (+28 Vitality, fatigue & warmth restored).');
    } else if (ctx.type === 'carcass') {
        const c = ctx.obj;
        player.swingTimer = 0.24;
        const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
        const scavBonus = (profMods && profMods.bonusLootCount) ? profMods.bonusLootCount : 0;
        addItem(player, 'raw_meat', c.meatYield + scavBonus, onInventoryChange);
        addItem(player, 'pelt', c.peltYield + scavBonus, onInventoryChange);
        addItem(player, 'animal_fat', 1 + scavBonus, onInventoryChange);
        particles.spawnBurst(c.pos, 0x991b1b, 8);
        engine.entitiesGroup.remove(c.mesh);
        disposeObject3D(c.mesh);
        world.carcasses.splice(world.carcasses.indexOf(c), 1);
        soundEngine.playTone(220, 0.14);
        spawnPopup(c.pos, `+${c.meatYield + scavBonus} Venison, +${c.peltYield + scavBonus} Hide`, 'loot');
        if (window.AE.recordProfEvent) window.AE.recordProfEvent(player, 'carcassesButchered', 1, showToast);
    } else if (ctx.type === 'animal') {
        const a = ctx.obj;
        if (window.AE.resolveMeleeStrike) {
            window.AE.resolveMeleeStrike(player, a, false, world, engine, particles, {
                onInventoryChange, onKillAnimal: killAnimalCb, spawnPopup, showToast
            });
        }
    } else if (ctx.type === 'torch_pickup') {
        removePlacedTorch(ctx.obj, player, world, engine, particles, onInventoryChange, showToast);
    } else if (ctx.type === 'snare') {
        const s = ctx.obj;
        s.triggered = false;
        s.timer = 0;
        if (s.baitMesh) s.baitMesh.visible = false;
        addItem(player, 'raw_meat', 1, onInventoryChange);
        addItem(player, 'pelt', 1, onInventoryChange);
        soundEngine.playTone(320, 0.14);
        spawnPopup(s.pos, '+1 Venison, +1 Hide', 'loot');
    } else if (ctx.type === 'campfire_stoke') {
        consumeItem(player, 'stick', 1, onInventoryChange);
        ctx.obj.fuel = Math.min(260, ctx.obj.fuel + 85);
        particles.spawnBurst(ctx.obj.pos, 0xfacc15, 6);
        soundEngine.playTone(340, 0.15);
        showToast('Stoked campfire (+85s warmth).');
    } else if (ctx.type === 'pan_copper') {
        if (!hasItem(player, 'wooden_pan')) {
            showToast('Craft a Wooden Pan (B) to pan river sand & gravel.');
            return;
        }
        player.swingTimer = 0.28;
        deductToolDurability(player, 'wooden_pan', onInventoryChange, showToast);
        particles.spawnBurst(player.pos, 0x4fa3d9, 9);
        if (soundEngine.playPanSift) soundEngine.playPanSift();
        else if (soundEngine.playMiningHit) soundEngine.playMiningHit('dirt');
        const roll = Math.random();
        if (roll < 0.34) {
            addItem(player, 'copper_nugget', 1, onInventoryChange);
            spawnPopup(player.pos, '+1 Native Copper', 'loot');
            showToast('Panned river gravel — found a Native Copper nugget!');
        } else if (roll < 0.46) {
            addItem(player, 'tin_nugget', 1, onInventoryChange);
            spawnPopup(player.pos, '+1 Cassiterite Tin', 'crit');
            showToast('Panned a rare Cassiterite Tin grain!');
        } else if (roll < 0.52) {
            addItem(player, 'silver_gold', 1, onInventoryChange);
            spawnPopup(player.pos, '+1 Gold/Silver Flake', 'crit');
            showToast('Lucky pan! Found a gleaming Electrum flake.');
        } else if (roll < 0.56) {
            addItem(player, 'gem_uncut', 1, onInventoryChange);
            spawnPopup(player.pos, '+1 Uncut Gemstone', 'crit');
            showToast('Rare find! Uncovered an Uncut Gemstone in the river pan!');
        } else if (roll < 0.80) {
            addItem(player, 'flint', 1, onInventoryChange);
            spawnPopup(player.pos, '+1 Flint', 'loot');
        } else {
            showToast('Sifted river gravel — only silt washed out.');
        }
    } else if (ctx.type === 'pit_kiln_step') {
        if (window.AE.interactInWorldPitKiln) {
            window.AE.interactInWorldPitKiln(ctx.obj, player, world, engine, particles, onInventoryChange, spawnPopup, showToast);
        }
    } else if (ctx.type === 'ignite_firewood') {
        if (window.AE.igniteFirewoodPit) {
            window.AE.igniteFirewoodPit(ctx.bx, ctx.by, ctx.bz, player, world, particles, soundEngine, showToast);
        }
    } else if (ctx.type === 'v7_struct') {
        if (window.AE.interactV7Structure) {
            window.AE.interactV7Structure(ctx.obj, player, world, particles, soundEngine, onInventoryChange, spawnPopup, showToast);
        }
    } else if (ctx.type === 'fish') {
        if (player.fishing && player.fishing.active && window.AE.resolveFishingStrike) {
            window.AE.resolveFishingStrike(player, particles, soundEngine, onInventoryChange, spawnPopup, showToast);
        } else if (window.AE.startFishingMinigame) {
            window.AE.startFishingMinigame(player, world, particles, soundEngine, showToast);
        }
    } else if (ctx.type === 'water') {
        if ((player.hotIngots || 0) > 0) {
            const qCount = player.hotIngots;
            player.hotIngots = 0;
            for (let q = 0; q < 14; q++) {
                particles.spawnAmbientMote(
                    new THREE.Vector3(player.pos.x + (Math.random() - 0.5) * 0.8, player.pos.y + 0.35 + Math.random() * 0.4, player.pos.z + (Math.random() - 0.5) * 0.8),
                    0xe2e8f0, 1.3, 1.4, 1.15
                );
            }
            if (particles.spawnRainRipple) particles.spawnRainRipple(player.pos.x, player.pos.y + 0.1, player.pos.z, true);
            if (soundEngine && soundEngine.playTone) soundEngine.playTone(185, 0.28, 'sawtooth', 0.06);
            if (spawnPopup) spawnPopup(player.pos, `Quenched ${qCount}× Ingot`, 'loot');
            showToast(`Quenched ${qCount} glowing metal ingot(s) in cool water — hardened & cooled in a hiss of steam!`);
            return;
        }
        if (window.AE.drinkRawWater) {
            window.AE.drinkRawWater(player, showToast);
        } else {
            player.thirst = Math.min(100, player.thirst + 34);
        }
        if (hasItem(player, 'waterskin') && player.waterskinCharges < 3) {
            player.waterskinCharges = 3;
            onInventoryChange();
            showToast('Refilled Birch Waterskin (3/3) — boil water at a campfire for 0% sickness risk.');
        }
        particles.spawnBurst(player.pos, 0x4fa3d9, 6);
        soundEngine.playTone(440, 0.16, 'sine');
    } else if (ctx.type === 'prop') {
        harvestProp(ctx.obj, player, world, engine, particles, onInventoryChange, spawnPopup, showToast);
    }
}

function harvestProp(prop, player, world, engine, particles, onInventoryChange, spawnPopup, showToast) {
    player.swingTimer = 0.24;
    const selSlot = player.inventory[player.selectedSlot];
    const selDef = selSlot && ITEMS[selSlot.id];
    const hasBattleaxe = Boolean(selDef && selDef.weaponClass === 'battleaxe');
    const holdingAxe = Boolean(selSlot && selDef && (selSlot.id === 'axe' || /_axe$/.test(selSlot.id) || selDef.weaponClass === 'axe' || hasBattleaxe));
    const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
    const chopMult = (profMods && profMods.chopPowerMult) ? profMods.chopPowerMult : 1.0;
    const power = Math.max(1, Math.round((hasBattleaxe ? 2.5 : (holdingAxe ? 2 : 1)) * chopMult));
    const isTree = Boolean((window.AE.TREE_SPECS && window.AE.TREE_SPECS[prop.type]) || prop.type === 'ancient_tree' || prop.type === 'oak_tree' || prop.type === 'pine_tree' || prop.type === 'birch_tree' || prop.type === 'plains_oak' || prop.type === 'redwood_tree' || prop.type === 'jungle_tree' || prop.type === 'swamp_tree' || prop.type === 'acacia_tree');
    const isRock = prop.type === 'ore_pebble' || prop.type === 'flint_node' || prop.type === 'obsidian_node' || prop.type === 'moss_boulder' || prop.type === 'redrock_hoodoo' || prop.type === 'caldera_vent' || prop.type === 'ice_spire';

    // Realistic Vintage Story rule: trees REQUIRE an Axe held in your active hand!
    if (isTree && !holdingAxe) {
        if (soundEngine && soundEngine.playTone) soundEngine.playTone(150, 0.08, 'triangle', 0.04);
        if (showToast) showToast('Hold an Axe in your hand to chop trees (knap a Flint Hatchet first).');
        return;
    }

    if (isTree && soundEngine.playWoodChop) soundEngine.playWoodChop();
    else if (isRock && soundEngine.playMiningHit) soundEngine.playMiningHit('stone');
    else soundEngine.playTone(260, 0.09, 'triangle', 0.05);

    // Progressive Size-Based Tree Chopping (a Flint Hatchet gets partial wood & breaks on giant trees while the tree stays standing!)
    if (isTree) {
        const treeMap = {
            plains_oak:   { log: 'oak_log',     sap: 'oak_sapling',     name: 'Oak',       minLog: 8,  maxLog: 12, stickChance: 0.70, sapChance: 0.45 },
            oak_tree:     { log: 'oak_log',     sap: 'oak_sapling',     name: 'Oak',       minLog: 14, maxLog: 20, stickChance: 0.80, sapChance: 0.45 },
            pine_tree:    { log: 'pine_log',    sap: 'pine_sapling',    name: 'Pine',      minLog: 14, maxLog: 20, stickChance: 0.75, sapChance: 0.45 },
            birch_tree:   { log: 'birch_log',   sap: 'birch_sapling',   name: 'Birch',     minLog: 8,  maxLog: 12, stickChance: 0.80, sapChance: 0.50 },
            redwood_tree: { log: 'redwood_log', sap: 'redwood_sapling', name: 'Redwood',   minLog: 44, maxLog: 60, stickChance: 0.85, sapChance: 0.40 },
            jungle_tree:  { log: 'jungle_log',  sap: 'jungle_sapling',  name: 'Jungle',    minLog: 32, maxLog: 44, stickChance: 0.80, sapChance: 0.40 },
            swamp_tree:   { log: 'swamp_log',   sap: 'swamp_sapling',   name: 'Swamp Oak', minLog: 14, maxLog: 20, stickChance: 0.75, sapChance: 0.45 },
            acacia_tree:  { log: 'acacia_log',  sap: 'acacia_sapling',  name: 'Acacia',    minLog: 10, maxLog: 14, stickChance: 0.75, sapChance: 0.45 },
            ancient_tree: { log: 'ancient_log', sap: 'ancient_sapling', name: 'Ancient',   minLog: 26, maxLog: 36, stickChance: 0.85, sapChance: 0.40 }
        };
        const td = treeMap[prop.type] || treeMap.oak_tree;
        if (typeof prop.logsRemaining !== 'number') {
            const scaleMul = (typeof prop.scale === 'number' && prop.scale > 0.5) ? prop.scale : 1.0;
            const baseLogs = td.minLog + Math.floor(Math.random() * (td.maxLog - td.minLog + 1));
            prop.totalLogs = Math.max(td.minLog, Math.round(baseLogs * scaleMul));
            prop.logsRemaining = prop.totalLogs;
        }
        const basePerSwing = (selDef && selDef.logsPerSwing) ? selDef.logsPerSwing : (hasBattleaxe ? 2 : 1);
        const cutQty = Math.min(prop.logsRemaining, Math.max(1, Math.round(basePerSwing * chopMult)));
        prop.logsRemaining -= cutQty;
        addItem(player, td.log, cutQty, onInventoryChange);
        deductToolDurability(player, selSlot, onInventoryChange, showToast, 1);
        if (particles && particles.spawnBurst) particles.spawnBurst(prop.pos, 0x784826, 7);
        if (engine && engine.addShake) engine.addShake(0.05);
        if (spawnPopup) spawnPopup(prop.pos, `+${cutQty} ${td.name} Log (${prop.logsRemaining} left)`, 'loot');

        if (prop.logsRemaining > 0) {
            return; // Tree remains standing until all its logs are chopped!
        }
        // Tree finally fells!
        prop.hp = 0;
        if (particles && particles.spawnBurst) {
            particles.spawnBurst(new THREE.Vector3(prop.pos.x, prop.pos.y + 1.6, prop.pos.z), 0x4d8a36, 12, { gravity: 4.2, spread: 3.4, size: 1.4 });
            particles.spawnBurst(new THREE.Vector3(prop.pos.x, prop.pos.y + 0.6, prop.pos.z), 0x5c3c24, 10, { gravity: 6.5, spread: 2.8, size: 1.2 });
        }
        if (engine && engine.addShake) engine.addShake(0.14);
        const woodMult = (profMods && profMods.woodYieldMult) ? profMods.woodYieldMult : 1.0;
        const stickQty = Math.max(1, Math.round((2 + Math.floor(Math.random() * 3)) * woodMult));
        addItem(player, 'stick', stickQty, onInventoryChange);
        if (Math.random() < td.sapChance) addItem(player, td.sap, 1, onInventoryChange);
        if (window.AE.recordProfEvent) window.AE.recordProfEvent(player, 'treesChopped', 1, showToast);
        if (typeof hidePropInstances === 'function') hidePropInstances(prop);
        if (prop.plantedMesh && engine && engine.propsGroup) {
            engine.propsGroup.remove(prop.plantedMesh);
            if (window.AE.disposeObject3D) window.AE.disposeObject3D(prop.plantedMesh);
        }
        if (prop.mesh && engine && engine.propsGroup) {
            engine.propsGroup.remove(prop.mesh);
            if (window.AE.disposeObject3D) window.AE.disposeObject3D(prop.mesh);
        }
        if (world.props && world.props.indexOf(prop) >= 0) world.props.splice(world.props.indexOf(prop), 1);
        const key = prop.tile ? `${prop.tile.wx},${prop.tile.wz}` : prop.tileKey;
        if (key && world.propGrid) world.propGrid.delete(key);
        if (key && world.harvestedTiles) world.harvestedTiles.add(key);
        if (prop.tile) prop.tile.prop = null;
        if (showToast) showToast(`Felled ${td.name} Tree (${prop.totalLogs} total logs harvested)!`);
        return;
    }

    if (prop.type === 'berry_bush') {
        if (prop.hasFruit) {
            prop.hasFruit = false;
            setBerryFruitVisibility(prop, false);
            addItem(player, 'berries', 2, onInventoryChange);
            if (window.AE.recordProfEvent) window.AE.recordProfEvent(player, 'herbsGathered', 1, showToast);
            particles.spawnBurst(prop.pos, 0xd66575, 6);
            spawnPopup(prop.pos, '+2 Berries', 'loot');
        } else {
            showToast('No ripe berries on this shrub.');
        }
        return;
    }

    prop.hp -= power;
    if (isTree && hasBattleaxe && selSlot) deductToolDurability(player, selSlot, onInventoryChange, showToast);
    else if (isTree && hasAxe) deductToolDurability(player, 'axe', onInventoryChange, showToast);
    const isCoral = prop.type === 'staghorn_coral' || prop.type === 'brain_coral' || prop.type === 'tube_coral';
    const isAquaticProp = isCoral || prop.type === 'kelp_stalk' || prop.type === 'giant_clam';
    particles.spawnBurst(prop.pos, prop.type === 'obsidian_node' ? 0x7c3aed : (isCoral ? 0xfb7185 : (isAquaticProp ? 0x38bdf8 : (isRock ? 0x94a3b8 : 0x784826))), 6);
    engine.addShake(0.05);

    if (prop.hp <= 0) {
        let label = '';
        if (isTree) {
            particles.spawnBurst(new THREE.Vector3(prop.pos.x, prop.pos.y + 1.6, prop.pos.z), 0x4d8a36, 12, { gravity: 4.2, spread: 3.4, size: 1.4 });
            particles.spawnBurst(new THREE.Vector3(prop.pos.x, prop.pos.y + 0.6, prop.pos.z), 0x5c3c24, 10, { gravity: 6.5, spread: 2.8, size: 1.2 });
            engine.addShake(0.14);
        }

        if (isTree) {
            const treeMap = {
                plains_oak:   { log: 'oak_log',     sap: 'oak_sapling',     name: 'Oak',       minLog: 2, maxLog: 3, stickChance: 0.70, sapChance: 0.45 },
                oak_tree:     { log: 'oak_log',     sap: 'oak_sapling',     name: 'Oak',       minLog: 3, maxLog: 4, stickChance: 0.80, sapChance: 0.45 },
                pine_tree:    { log: 'pine_log',    sap: 'pine_sapling',    name: 'Pine',      minLog: 3, maxLog: 4, stickChance: 0.75, sapChance: 0.45 },
                birch_tree:   { log: 'birch_log',   sap: 'birch_sapling',   name: 'Birch',     minLog: 2, maxLog: 3, stickChance: 0.80, sapChance: 0.50 },
                redwood_tree: { log: 'redwood_log', sap: 'redwood_sapling', name: 'Redwood',   minLog: 6, maxLog: 9, stickChance: 0.85, sapChance: 0.40 },
                jungle_tree:  { log: 'jungle_log',  sap: 'jungle_sapling',  name: 'Jungle',    minLog: 4, maxLog: 6, stickChance: 0.80, sapChance: 0.40 },
                swamp_tree:   { log: 'swamp_log',   sap: 'swamp_sapling',   name: 'Swamp Oak', minLog: 3, maxLog: 4, stickChance: 0.75, sapChance: 0.45 },
                acacia_tree:  { log: 'acacia_log',  sap: 'acacia_sapling',  name: 'Acacia',    minLog: 2, maxLog: 4, stickChance: 0.75, sapChance: 0.45 },
                ancient_tree: { log: 'ancient_log', sap: 'ancient_sapling', name: 'Ancient',   minLog: 5, maxLog: 7, stickChance: 0.85, sapChance: 0.40 }
            };
            const td = treeMap[prop.type] || treeMap.oak_tree;
            const logQty = td.minLog + Math.floor(Math.random() * (Math.max(td.minLog, td.maxLog || td.minLog) - td.minLog + 1));
            addItem(player, td.log, logQty, onInventoryChange);
            const parts = [`+${logQty} ${td.name} Logs`];
            if (Math.random() < td.stickChance) {
                const stQty = 1 + Math.floor(Math.random() * 3);
                addItem(player, 'stick', stQty, onInventoryChange);
                parts.push(`+${stQty} Sticks`);
            }
            if (Math.random() < td.sapChance) {
                addItem(player, td.sap, 1, onInventoryChange);
                parts.push(`+1 ${td.name} Sapling`);
            }
            if (prop.type === 'ancient_tree') {
                addItem(player, 'fiber', 2, onInventoryChange);
                parts.push('+2 Fiber');
            }
            if (profMods && profMods.bonusWoodChance && Math.random() < profMods.bonusWoodChance) {
                addItem(player, 'stick', 1, onInventoryChange);
                parts.push('+1 Bonus Stick');
            }
            if (window.AE.recordProfEvent) window.AE.recordProfEvent(player, 'treesChopped', 1, showToast);
            label = parts.join(', ');
        }
        else if (prop.type === 'redrock_hoodoo') { addItem(player, 'stone', 3, onInventoryChange); addItem(player, 'copper_nugget', 1, onInventoryChange); label = '+3 Stone, +1 Copper'; }
        else if (prop.type === 'caldera_vent') { addItem(player, 'obsidian', 2, onInventoryChange); addItem(player, 'copper_nugget', 1, onInventoryChange); label = '+2 Obsidian, +1 Copper'; }
        else if (prop.type === 'ice_spire') { addItem(player, 'flint', 2, onInventoryChange); player.thirst = Math.min(100, player.thirst + 15); label = '+2 Flint, +15% Hydration'; }
        else if (prop.type === 'wildflower') { addItem(player, 'herb', 1, onInventoryChange); addItem(player, 'fiber', 1, onInventoryChange); label = '+1 Yarrow, +1 Fiber'; }
        else if (prop.type === 'fallen_branch') { addItem(player, 'stick', 2, onInventoryChange); label = '+2 Branches'; }
        else if (prop.type === 'obsidian_node') { addItem(player, 'obsidian', 2, onInventoryChange); addItem(player, 'flint', 1, onInventoryChange); label = '+2 Obsidian, +1 Flint'; }
        else if (prop.type === 'ore_pebble') {
            const dropId = prop.oreDrop || 'copper_nugget';
            const qty = Math.random() < 0.45 ? 2 : 1;
            addItem(player, dropId, qty, onInventoryChange);
            const dName = (ITEMS[dropId] && ITEMS[dropId].name) || 'Ore Nugget';
            label = `+${qty} ${dName}`;
            if (showToast) showToast(`Picked up ${prop.label} (+${qty}) — an ore vein lies underground here!`);
        }
        else if (prop.type === 'flint_node' || prop.type === 'moss_boulder') { addItem(player, 'flint', 2, onInventoryChange); label = '+2 Flint'; }
        else if (prop.type === 'yarrow_herb') { addItem(player, 'herb', 1, onInventoryChange); addItem(player, 'fiber', 1, onInventoryChange); label = '+1 Yarrow, +1 Fiber'; if (window.AE.recordProfEvent) window.AE.recordProfEvent(player, 'herbsGathered', 1, showToast); }
        else if (prop.type === 'reeds' || prop.type === 'tall_grass' || prop.type === 'heather_shrub' || prop.type === 'fern') { addItem(player, 'fiber', 2, onInventoryChange); addItem(player, 'dry_grass', 2, onInventoryChange); label = '+2 Fiber, +2 Dry Grass'; }
        else if (prop.type === 'shrub') { addItem(player, 'stick', 1, onInventoryChange); addItem(player, 'fiber', 1, onInventoryChange); label = '+1 Stick, +1 Fiber'; }
        else if (prop.type === 'mushroom_cluster') { addItem(player, 'herb', 1, onInventoryChange); addItem(player, 'berries', 1, onInventoryChange); label = '+1 Herb, +1 Forest Fungi'; }
        else if (prop.type === 'desert_cactus') { addItem(player, 'fiber', 1, onInventoryChange); player.thirst = Math.min(100, player.thirst + 10); label = '+1 Fiber, +10% Hydration'; }
        else if (prop.type === 'kelp_stalk') { const kq = 2 + Math.floor(Math.random() * 2); addItem(player, 'kelp', kq, onInventoryChange); label = `+${kq} Sea Kelp`; }
        else if (prop.type === 'staghorn_coral' || prop.type === 'brain_coral' || prop.type === 'tube_coral') { const cq = 1 + Math.floor(Math.random() * 2); addItem(player, 'coral_shard', cq, onInventoryChange); label = `+${cq} Coral Shard`; }
        else if (prop.type === 'giant_clam') { addItem(player, 'sea_pearl', 1, onInventoryChange); addItem(player, 'raw_meat', 1, onInventoryChange); label = '+1 Pearl, +1 Clam Meat'; }

        if (label) spawnPopup(prop.pos, label, 'loot');

        hidePropInstances(prop);
        const key = `${prop.tile.wx},${prop.tile.wz}`;
        world.harvestedTiles.add(key);
        if (prop.tile) prop.tile.prop = null;
        world.propGrid.delete(key);
    } else {
        spawnPopup(prop.pos, `${prop.hp} left`, 'dmg');
    }
}

    Object.assign(window.AE, { getNearbyContextTarget, performContextAction, harvestProp });
})();
