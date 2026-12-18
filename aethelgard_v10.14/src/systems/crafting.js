// Module: src/systems/crafting.js
(function () {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.0 — Strict Station-Exclusive Crafting (Hand / Table / Furnace /
// Campfire / Bloomery / Anvil / Runeforge), Tool Durability, Multi-Slot Armor &
// Full Medieval Armory with Blacksmith Profession Integration
// ============================================================================

    const { ITEMS, RECIPES, BIOMES, BLOCK, CHUNK_SIZE, getVoxel, isSolidBlock } = window.AE;
    const { soundEngine } = window.AE;
    const { buildStructureMesh } = window.AE;

    const SNARE_BIOMES = new Set([BIOMES.MEADOW, BIOMES.SUNLIT_PLAINS, BIOMES.SAVANNA, BIOMES.WOODLAND, BIOMES.AUTUMN_BIRCH, BIOMES.ANCIENT_GROVE, BIOMES.HEATHER_MOOR, BIOMES.TAIGA]);


    const PLANK_TAG_IDS = ['planks', 'pine_planks', 'birch_planks', 'ancient_planks', 'redwood_planks', 'jungle_planks', 'swamp_planks', 'acacia_planks'];
    const STONE_TAG_IDS = ['stone', 'limestone', 'slate', 'sandstone', 'cobble'];
    const LOG_TAG_IDS = ['oak_log', 'pine_log', 'birch_log', 'ancient_log', 'redwood_log', 'jungle_log', 'swamp_log', 'acacia_log'];
    const CLAY_TAG_IDS = ['clay', 'red_clay', 'blue_clay', 'fire_clay'];

    function matchesMaterialTag(itemId, reqId) {
        if (itemId === reqId) return true;
        if (reqId === 'planks') return PLANK_TAG_IDS.includes(itemId);
        if (reqId === 'stone') return STONE_TAG_IDS.includes(itemId);
        if (reqId === 'log') return LOG_TAG_IDS.includes(itemId);
        if (reqId === 'clay') return CLAY_TAG_IDS.includes(itemId);
        return false;
    }

    function countMaterialInInv(player, reqId) {
        let total = 0;
        for (let i = 0; i < player.inventory.length; i++) {
            if (player.inventory[i] && matchesMaterialTag(player.inventory[i].id, reqId)) {
                total += player.inventory[i].count;
            }
        }
        return total;
    }

    function consumeMaterialFromInv(player, reqId, count, onInventoryChange) {
        if (countMaterialInInv(player, reqId) < count) return false;
        let rem = count;
        // Prefer exact match first, then tag matches
        for (let pass = 0; pass < 2 && rem > 0; pass++) {
            for (let i = player.inventory.length - 1; i >= 0 && rem > 0; i--) {
                const it = player.inventory[i];
                if (!it || !it.id) continue;
                const ok = pass === 0 ? (it.id === reqId) : matchesMaterialTag(it.id, reqId);
                if (!ok) continue;
                const take = Math.min(rem, it.count);
                it.count -= take;
                rem -= take;
                if (it.count <= 0) { if (i < 8) player.inventory[i] = null; else player.inventory.splice(i, 1); }
            }
        }
        syncEquippedVisuals(player);
        if (onInventoryChange) onInventoryChange();
        return true;
    }

    function hasItem(player, id, count = 1) {
        const slot = player.inventory.find(i => i && i.id === id);
        return Boolean(slot && slot.count >= count);
    }

    function addItem(player, id, count = 1, onInventoryChange, meta = null) {
        const def = ITEMS[id];
        const effMax = (window.AE.getEffectiveMaxDurability && window.AE.getEffectiveMaxDurability(player, id)) || (def && def.maxDurability) || null;
        const isEquipable = Boolean(def && (def.maxDurability || def.armorSlot || def.weaponClass || def.blockPct));
        const hasCustomMeta = Boolean(meta && (meta.infusion || (meta.durability !== undefined && effMax && meta.durability !== effMax)));
        if (isEquipable && hasCustomMeta) {
            for (let n = 0; n < count; n++) {
                const entry = { id, count: 1 };
                if (effMax) entry.durability = meta.durability !== undefined ? meta.durability : effMax;
                if (meta.infusion) entry.infusion = meta.infusion;
                const emptyIdx = player.inventory.indexOf(null);
                if (emptyIdx >= 0) player.inventory[emptyIdx] = entry;
                else player.inventory.push(entry);
            }
        } else {
            const incomingMeal = (meta && meta.mealName) ? meta.mealName : null;
            const existing = player.inventory.find(i =>
                i && i.id === id && !i.infusion &&
                (!effMax || i.durability === undefined || i.durability >= effMax) &&
                ((i.mealName || null) === incomingMeal)
            );
            const shelfSec = window.AE.getItemShelfLifeSec ? window.AE.getItemShelfLifeSec(id) : 0;
            const incomingFresh = (meta && typeof meta.freshness === 'number') ? meta.freshness : 100;
            if (existing) {
                if (shelfSec > 0) {
                    const prevFresh = typeof existing.freshness === 'number' ? existing.freshness : 100;
                    existing.freshness = Math.round(((prevFresh * existing.count) + (incomingFresh * count)) / (existing.count + count));
                }
                existing.count += count;
                if (effMax) existing.durability = effMax;
            } else {
                const entry = { id, count };
                if (effMax) entry.durability = (meta && meta.durability !== undefined) ? meta.durability : effMax;
                if (shelfSec > 0) entry.freshness = incomingFresh;
                if (meta && meta.mealName) entry.mealName = meta.mealName;
                if (meta && typeof meta.satPerPortion === 'number') entry.satPerPortion = meta.satPerPortion;
                if (meta && meta.nutritionPerPortion) entry.nutritionPerPortion = meta.nutritionPerPortion;
                const emptyIdx = player.inventory.indexOf(null);
                if (emptyIdx >= 0) player.inventory[emptyIdx] = entry;
                else player.inventory.push(entry);
            }
        }
        if (id === 'waterskin') player.waterskinCharges = 3;
        syncEquippedVisuals(player);
        if (onInventoryChange) onInventoryChange();
    }

    function consumeItem(player, id, count = 1, onInventoryChange) {
        let rem = count;
        for (let i = player.inventory.length - 1; i >= 0 && rem > 0; i--) {
            if (!player.inventory[i] || player.inventory[i].id !== id) continue;
            const take = Math.min(rem, player.inventory[i].count);
            player.inventory[i].count -= take;
            rem -= take;
            if (player.inventory[i].count <= 0) {
                if (i < 8) player.inventory[i] = null;
                else player.inventory.splice(i, 1);
            }
        }
        if (rem > 0) return false;
        syncEquippedVisuals(player);
        if (onInventoryChange) onInventoryChange();
        return true;
    }

    function deductToolDurability(player, idOrSlot, onInventoryChange, showToast, amount = 1) {
        const isSlotObj = Boolean(idOrSlot && typeof idOrSlot === 'object');
        const id = isSlotObj ? idOrSlot.id : idOrSlot;
        const def = ITEMS[id];
        if (!def || !def.maxDurability) return;
        const slot = isSlotObj ? idOrSlot : player.inventory.find(i => i && i.id === id);
        if (!slot) return;
        const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
        const bonusMult = (profMods && profMods.durabilityMult) ? profMods.durabilityMult : 1.0;
        const effectiveMax = Math.round(def.maxDurability * bonusMult);
        if (slot.durability === undefined) slot.durability = effectiveMax;
        const wasSharp = (slot.durability / effectiveMax) >= 0.35;
        slot.durability -= amount;
        if (slot.durability <= 0) {
            if (isSlotObj) {
                const idx = player.inventory.indexOf(slot);
                if (idx !== -1) {
                    slot.count -= 1;
                    if (slot.count <= 0) {
                        if (idx < 8) player.inventory[idx] = null;
                        else player.inventory.splice(idx, 1);
                    } else {
                        slot.durability = effectiveMax;
                    }
                } else {
                    slot.durability = 0;
                }
            } else {
                consumeItem(player, id, 1, onInventoryChange);
                if (slot.count > 0) slot.durability = effectiveMax;
            }
            syncEquippedVisuals(player);
            if (onInventoryChange) onInventoryChange();
            if (soundEngine.playWoodChop) soundEngine.playWoodChop();
            if (showToast) showToast(`Your ${def.name} broke!`);
        } else {
            if (wasSharp && (slot.durability / effectiveMax) < 0.35 && showToast) {
                showToast(`${def.name} is getting dull (72% power)! Hone with a Whetstone or repair at an Anvil.`);
            }
            if (onInventoryChange) onInventoryChange();
        }
    }


    function swapOffhand(player, onInventoryChange, showToast) {
        const idx = player.selectedSlot;
        const mainItem = player.inventory[idx] || null;
        const offItem = player.offhand || null;
        if (!mainItem && !offItem) return;
        if (mainItem && offItem) {
            player.inventory[idx] = { ...offItem };
            player.offhand = { ...mainItem };
        } else if (mainItem && !offItem) {
            player.offhand = { ...mainItem };
            if (idx < 8) player.inventory[idx] = null;
            else player.inventory.splice(idx, 1);
        } else if (!mainItem && offItem) {
            while (player.inventory.length <= idx) player.inventory.push(null);
            player.inventory[idx] = { ...offItem };
            player.offhand = null;
        }
        syncEquippedVisuals(player);
        if (window.AE.evaluateProfessionUnlocks) window.AE.evaluateProfessionUnlocks(player, showToast);
        if (soundEngine && soundEngine.playUiClick) soundEngine.playUiClick();
        if (onInventoryChange) onInventoryChange();
        if (showToast) {
            const name = player.offhand && ITEMS[player.offhand.id] ? ITEMS[player.offhand.id].name : 'Empty';
            showToast(`Off-Hand: ${name}`);
        }
    }

    function pinItemToHotbar(index, player, onInventoryChange) {
        if (index < 0 || index >= player.inventory.length || !player.inventory[index]) return;
        while (player.inventory.length < 8) player.inventory.push(null);
        const target = (player.selectedSlot >= 0 && player.selectedSlot < 8) ? player.selectedSlot : 0;
        if (index === target) return;
        const prev = player.inventory[target] || null;
        player.inventory[target] = player.inventory[index];
        if (index < 8) player.inventory[index] = prev;
        else if (prev) player.inventory[index] = prev;
        else player.inventory.splice(index, 1);
        syncEquippedVisuals(player);
        if (onInventoryChange) onInventoryChange();
    }

    function clearHotbarSlot(slotIdx, player, onInventoryChange, showToast) {
        if (slotIdx < 0 || slotIdx >= 8 || !player.inventory[slotIdx]) return;
        const item = player.inventory[slotIdx];
        while (player.inventory.length < 8) player.inventory.push(null);
        player.inventory[slotIdx] = null;
        player.inventory.push(item);
        syncEquippedVisuals(player);
        if (onInventoryChange) onInventoryChange();
        const def = ITEMS[item.id];
        if (showToast && def) showToast(`Moved ${def.name} to backpack (slot ${slotIdx + 1} left empty).`);
    }

    function dropItemFromSatchel(index, player, onInventoryChange, showToast) {
        if (index < 0 || index >= player.inventory.length || !player.inventory[index]) return;
        const item = player.inventory[index];
        const def = ITEMS[item.id];
        if (index < 8) player.inventory[index] = null;
        else player.inventory.splice(index, 1);
        syncEquippedVisuals(player);
        if (onInventoryChange) onInventoryChange();
        if (showToast && def) showToast(`Dropped ${def.name}.`);
    }

    const PICK_COLORS = {
        pickaxe: 0x94a3b8,
        prospect_pick: 0x38bdf8,
        mining_hammer: 0xb0802e,
        copper_pick: 0xc86b35,
        obsidian_pick: 0x7c3aed,
        bronze_pick: 0xb0802e,
        iron_pick: 0xb4bcc4,
        steel_pick: 0x475569
    };

    const SPEAR_COLORS = {
        spear: 0xa3b1c2,
        bronze_spear: 0xb0802e,
        obsidian_spear: 0x7c3aed,
        iron_spear: 0xcbd5e1,
        steel_spear: 0x60a5fa
    };

    const INFUSION_GLOW = {
        sulfur: 0xf97316,
        crystal: 0x38bdf8,
        silver: 0xe2e8f0,
        electrum: 0xfbbf24
    };

    function tintWeaponGroup(grp, colorHex, infusion) {
        if (!grp) return;
        const mats = (grp.userData && grp.userData.tintMats) ? grp.userData.tintMats : [];
        const runeMats = (grp.userData && grp.userData.runeMats) ? grp.userData.runeMats : [];
        const emHex = infusion && INFUSION_GLOW[infusion] ? INFUSION_GLOW[infusion] : 0x000000;
        for (const m of mats) {
            if (!m) continue;
            if (m.color && colorHex) m.color.setHex(colorHex);
            if (m.emissive) {
                m.emissive.setHex(emHex);
                m.emissiveIntensity = infusion ? (runeMats.length > 0 ? 0.08 : 0.18) : 0;
            }
        }
        for (const rm of runeMats) {
            if (!rm) continue;
            if (rm.color) rm.color.setHex(infusion && INFUSION_GLOW[infusion] ? emHex : 0x3b424d);
            if (rm.emissive) {
                rm.emissive.setHex(emHex);
                rm.emissiveIntensity = infusion ? 0.85 : 0;
            }
        }
    }

    function syncEquippedVisuals(player) {
        if (!player.limbs || !player.limbs.cloakMesh) return;
        const cloak = hasItem(player, 'cloak');

        const sel = player.inventory[player.selectedSlot];
        const selId = sel ? sel.id : null;
        const selDef = selId ? ITEMS[selId] : null;
        const wCls = selDef && selDef.weaponClass ? selDef.weaponClass : null;

        const showTorch = selId === 'torch';
        const showPick = Boolean(PICK_COLORS[selId]);
        const showBow = selId === 'bow' || selId === 'recurve_bow';
        const showSpear = Boolean(SPEAR_COLORS[selId]);
        const showAxe = selId === 'axe' || /_axe$/.test(selId || '');
        const showDagger = wCls === 'dagger';
        const showSword = wCls === 'sword';
        const showBattleaxe = wCls === 'battleaxe';
        const showMace = wCls === 'mace';
        const showHalberd = wCls === 'halberd';
        const showCrossbow = wCls === 'crossbow';
        const showBlock = Boolean(selDef && selDef.placeBlock);
        const showSpecial = showTorch || showPick || showBow || showSpear || showAxe || showDagger || showSword || showBattleaxe || showMace || showHalberd || showCrossbow || showBlock;
        const showProp = Boolean(selDef && !showSpecial);

        if (cloak && player.equippedCloak === undefined) player.equippedCloak = 'cloak';
        if (window.AE.syncPlayerArmorVisuals) {
            window.AE.syncPlayerArmorVisuals(player);
        } else {
            player.limbs.cloakMesh.visible = cloak;
            if (player.limbs.packGroup) player.limbs.packGroup.visible = !cloak;
        }
        const offId = player.offhand ? player.offhand.id : null;
        const twoHandedRanged = showBow || showCrossbow;
        const showOffTorch = (offId === 'torch' || offId === 'iron_lantern');
        player.limbs.torchMesh.visible = showTorch;
        if (player.limbs.offhandTorchMesh) player.limbs.offhandTorchMesh.visible = showOffTorch;
        if (player.limbs.shieldMeshes) {
            for (const [k, m] of Object.entries(player.limbs.shieldMeshes)) {
                if (m) m.visible = (!twoHandedRanged && offId === k);
            }
        } else {
            if (player.limbs.woodShieldMesh) player.limbs.woodShieldMesh.visible = (!twoHandedRanged && offId === 'wood_shield');
            if (player.limbs.ironShieldMesh) player.limbs.ironShieldMesh.visible = (!twoHandedRanged && offId === 'iron_shield');
        }
        player.limbs.bowMesh.visible = showBow;
        player.limbs.spearMesh.visible = showSpear;
        player.limbs.axeMesh.visible = showAxe;
        if (player.limbs.daggerMesh) player.limbs.daggerMesh.visible = showDagger;
        if (player.limbs.swordMesh) player.limbs.swordMesh.visible = showSword;
        if (player.limbs.battleaxeMesh) player.limbs.battleaxeMesh.visible = showBattleaxe;
        if (player.limbs.maceMesh) player.limbs.maceMesh.visible = showMace;
        if (player.limbs.halberdMesh) player.limbs.halberdMesh.visible = showHalberd;
        if (player.limbs.crossbowMesh) player.limbs.crossbowMesh.visible = showCrossbow;

        const pickHex = PICK_COLORS[selId] || 0x94a3b8;
        const spearHex = SPEAR_COLORS[selId] || 0xa3b1c2;
        const bowHex = selId === 'recurve_bow' ? 0xd49642 : 0x694121;
        const matHex = (selDef && selDef.handColor) || 0x94a3b8;
        const inf = sel && sel.infusion ? sel.infusion : null;

        if (player.limbs.pickMesh) {
            player.limbs.pickMesh.visible = showPick;
            if (player.limbs.pickMesh.children[1]) player.limbs.pickMesh.children[1].material.color.setHex(pickHex);
        }
        if (player.limbs.heldBlockMesh) {
            player.limbs.heldBlockMesh.visible = showBlock;
            if (showBlock && selDef.handColor) player.limbs.heldBlockMesh.material.color.setHex(selDef.handColor);
        }
        if (player.limbs.heldItemMesh) {
            player.limbs.heldItemMesh.visible = showProp;
            if (showProp) player.limbs.heldItemMesh.material.color.setHex(selDef.handColor || 0xb8844c);
        }
        if (player.limbs.handTorchLight) {
            player.limbs.handTorchLight.intensity = showTorch ? 2.15 : 0.0;
        }

        const tintSpear = (grp) => {
            if (grp && grp.children[1] && grp.children[1].material) grp.children[1].material.color.setHex(spearHex);
        };
        const tintBow = (grp) => {
            if (grp && grp.children[0] && grp.children[0].material) grp.children[0].material.color.setHex(bowHex);
        };
        tintSpear(player.limbs.spearMesh);
        tintBow(player.limbs.bowMesh);
        tintWeaponGroup(player.limbs.daggerMesh, matHex, inf);
        tintWeaponGroup(player.limbs.swordMesh, matHex, inf);
        tintWeaponGroup(player.limbs.battleaxeMesh, matHex, inf);
        tintWeaponGroup(player.limbs.maceMesh, matHex, inf);
        tintWeaponGroup(player.limbs.halberdMesh, matHex, inf);
        tintWeaponGroup(player.limbs.crossbowMesh, matHex, inf);

        if (player.fpLimbs && player.fpLimbs.fpSpear) {
            player.fpLimbs.fpTorch.visible = showTorch;
            if (player.fpLimbs.fpOffhandTorch) player.fpLimbs.fpOffhandTorch.visible = showOffTorch;
            if (player.fpLimbs.fpShieldMeshes) {
                for (const [k, m] of Object.entries(player.fpLimbs.fpShieldMeshes)) {
                    if (m) m.visible = (!twoHandedRanged && offId === k);
                }
            } else {
                if (player.fpLimbs.fpWoodShield) player.fpLimbs.fpWoodShield.visible = (!twoHandedRanged && offId === 'wood_shield');
                if (player.fpLimbs.fpIronShield) player.fpLimbs.fpIronShield.visible = (!twoHandedRanged && offId === 'iron_shield');
            }
            player.fpLimbs.fpBow.visible = showBow;
            player.fpLimbs.fpSpear.visible = showSpear;
            player.fpLimbs.fpAxe.visible = showAxe;
            if (player.fpLimbs.fpDagger) player.fpLimbs.fpDagger.visible = showDagger;
            if (player.fpLimbs.fpSword) player.fpLimbs.fpSword.visible = showSword;
            if (player.fpLimbs.fpBattleaxe) player.fpLimbs.fpBattleaxe.visible = showBattleaxe;
            if (player.fpLimbs.fpMace) player.fpLimbs.fpMace.visible = showMace;
            if (player.fpLimbs.fpHalberd) player.fpLimbs.fpHalberd.visible = showHalberd;
            if (player.fpLimbs.fpCrossbow) player.fpLimbs.fpCrossbow.visible = showCrossbow;
            if (player.fpLimbs.fpPick) {
                player.fpLimbs.fpPick.visible = showPick;
                if (player.fpLimbs.fpPick.children[1]) player.fpLimbs.fpPick.children[1].material.color.setHex(pickHex);
            }
            if (player.fpLimbs.fpHeldBlock) {
                player.fpLimbs.fpHeldBlock.visible = showBlock;
                if (showBlock && selDef.handColor) player.fpLimbs.fpHeldBlock.material.color.setHex(selDef.handColor);
            }
            if (player.fpLimbs.fpHeldItem) {
                player.fpLimbs.fpHeldItem.visible = showProp;
                if (showProp) player.fpLimbs.fpHeldItem.material.color.setHex(selDef.handColor || 0xb8844c);
            }
            tintSpear(player.fpLimbs.fpSpear);
            tintBow(player.fpLimbs.fpBow);
            tintWeaponGroup(player.fpLimbs.fpDagger, matHex, inf);
            tintWeaponGroup(player.fpLimbs.fpSword, matHex, inf);
            tintWeaponGroup(player.fpLimbs.fpBattleaxe, matHex, inf);
            tintWeaponGroup(player.fpLimbs.fpMace, matHex, inf);
            tintWeaponGroup(player.fpLimbs.fpHalberd, matHex, inf);
            tintWeaponGroup(player.fpLimbs.fpCrossbow, matHex, inf);
        }
    }

    function useSelectedSlot(index, player, onInventoryChange, showToast) {
        if (index < 8) player.selectedSlot = index;
        syncEquippedVisuals(player);
        if (onInventoryChange) onInventoryChange();

        const slot = player.inventory[index];
        if (!slot) return;
        const itemDef = ITEMS[slot.id];
        if (!itemDef) return;

        if (slot.id === 'waterskin') {
            if (player.waterskinCharges <= 0) {
                showToast('Waterskin is empty — drink at a river or lake to refill.');
                return;
            }
            player.waterskinCharges--;
            player.thirst = THREE.MathUtils.clamp(player.thirst + itemDef.thirst, 0, 100);
            player.hp = THREE.MathUtils.clamp(player.hp + (itemDef.hp || 0), 0, player.maxHp);
            soundEngine.playTone(430, 0.14, 'sine');
            showToast(`Drank from Waterskin (${player.waterskinCharges}/3 left).`);
            if (onInventoryChange) onInventoryChange();
            return;
        }

        if (window.AE.useV7ConsumableOrTool && window.AE.useV7ConsumableOrTool(slot, player, onInventoryChange, showToast)) {
            return;
        }
        if (slot.id === 'hot_meal_bowl') {
            const satGain = slot.satPerPortion || 54;
            const nutMap = slot.nutritionPerPortion || { protein: 32, veg: 24, grain: 20 };
            const mName = slot.mealName || 'Hearty Meal';
            consumeItem(player, 'hot_meal_bowl', 1, onInventoryChange);
            addItem(player, 'clay_bowl', 1, onInventoryChange);
            const prevH = player.hunger;
            player.hunger = THREE.MathUtils.clamp(player.hunger + satGain, 0, 100);
            player.hp = THREE.MathUtils.clamp(player.hp + 12, 0, player.maxHp);
            player.buffs = player.buffs || {};
            player.buffs.satiated = Math.max(player.buffs.satiated || 0, 60);
            if (window.AE.applyFoodNutrition) {
                window.AE.applyFoodNutrition(player, nutMap, Math.max(12, player.hunger - prevH));
                if (window.AE.syncNutritionMaxHp) window.AE.syncNutritionMaxHp(player);
            }
            if (soundEngine && soundEngine.playTone) soundEngine.playTone(410, 0.16, 'sine', 0.06);
            if (showToast) showToast(`Ate ${mName} (+${satGain} Satiety, 60s Hunger Pause, Clay Bowl returned).`);
            return;
        }
        if ((slot.id === 'fiber' || slot.id === 'pelt' || slot.id === 'leather' || slot.id === 'linen' || slot.id === 'sewing_kit') && typeof player.clothingCondition === 'number' && player.clothingCondition < 0.98 && window.AE.repairClothingCondition) {
            const repairKey = (slot.id === 'sewing_kit' || slot.id === 'leather') ? 'sewing_kit' : ((slot.id === 'linen' || slot.id === 'pelt') ? 'linen' : 'fiber');
            const prevCond = player.clothingCondition;
            player.clothingCondition = window.AE.repairClothingCondition(prevCond, repairKey);
            consumeItem(player, slot.id, 1, onInventoryChange);
            if (soundEngine && soundEngine.playTone) soundEngine.playTone(440, 0.12, 'triangle', 0.05);
            if (showToast) showToast(`Patched clothing (${Math.round(prevCond * 100)}% -> ${Math.round(player.clothingCondition * 100)}% insulation).`);
            return;
        }
        if (itemDef.category === 'food' || itemDef.category === 'med' || itemDef.category === 'drink') {
            consumeItem(player, slot.id, 1, onInventoryChange);
            const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
            const foodMult = (itemDef.category === 'food' && profMods && profMods.foodRestoreMult) ? profMods.foodRestoreMult : 1.0;
            const healMult = (profMods && profMods.healMult) ? profMods.healMult : 1.0;
            const rawHunger = itemDef.hunger || 0;
            const rawThirst = itemDef.thirst || 0;
            const rawHp = itemDef.hp || 0;
            const addHunger = rawHunger > 0 ? Math.round(rawHunger * foodMult) : rawHunger;
            const addThirst = rawThirst > 0 ? Math.round(rawThirst * foodMult) : rawThirst;
            const addHp = rawHp > 0 ? Math.round(rawHp * healMult) : rawHp;
            const prevHunger = player.hunger;
            player.hunger = THREE.MathUtils.clamp(player.hunger + addHunger, 0, 100);
            const actualSatietyGain = Math.max(0, player.hunger - prevHunger);
            if (actualSatietyGain > 0 && window.AE.applyFoodNutrition) {
                let nMap = itemDef.nutrition || null;
                if (!nMap) {
                    const idL = String(slot.id || '').toLowerCase();
                    if (/meat|venison|fish|trout|salmon|pike|steak|roast|jerky|egg/.test(idL)) nMap = { protein: 35 };
                    else if (/berry|berries|apple|fruit|honey/.test(idL)) nMap = { fruit: 30 };
                    else if (/bread|grain|rye|porridge|pie|flour/.test(idL)) nMap = { grain: 35 };
                    else if (/milk|cheese|dairy/.test(idL)) nMap = { dairy: 40 };
                    else if (/kelp|mushroom|turnip|carrot|onion|veg|stew|soup/.test(idL)) nMap = { veg: 30 };
                }
                if (nMap) {
                    window.AE.applyFoodNutrition(player, nMap, actualSatietyGain);
                    if (window.AE.syncNutritionMaxHp) window.AE.syncNutritionMaxHp(player);
                }
            }
            player.thirst = THREE.MathUtils.clamp(player.thirst + addThirst, 0, 100);
            player.hp = THREE.MathUtils.clamp(player.hp + addHp, 0, player.maxHp);
            let extra = '';
            if (itemDef.curesBleed && player.bleeding > 0) {
                player.bleeding = 0;
                extra = ' — Bleeding stopped!';
            }
            soundEngine.playTone(390, 0.14, 'sine');
            if (showToast) showToast(`Used ${itemDef.name}${extra}`);
        }
    }

    function getNearbyStations(player, world) {
        const hasFire = world.structures.some(s => s.type === 'campfire' && player.pos.distanceTo(s.pos) < 5.5);
        const hasBloomery = world.structures.some(s => s.type === 'bloomery' && player.pos.distanceTo(s.pos) < 5.5);
        const hasAnvil = world.structures.some(s => s.type === 'anvil' && player.pos.distanceTo(s.pos) < 5.5);
        const hasTable = Boolean(window.AE.findNearbyStationBlock && window.AE.findNearbyStationBlock(world, player.pos, BLOCK.CRAFTING_TABLE, 5.5));
        const hasFurnace = Boolean(window.AE.findNearbyStationBlock && window.AE.findNearbyStationBlock(world, player.pos, BLOCK.FURNACE, 5.5));
        return { hand: true, campfire: hasFire, table: hasTable, furnace: hasFurnace, bloomery: hasBloomery, anvil: hasAnvil };
    }

    function craftRecipe(recipeId, player, world, engine, getTileAt, onInventoryChange, showToast) {
        const rec = RECIPES.find(r => r.id === recipeId);
        if (!rec) return;

        if (rec.unique && rec.output && hasItem(player, rec.output.item, 1)) {
            showToast(`You already carry ${rec.name}.`);
            return;
        }

        const stations = getNearbyStations(player, world);
        const stationNames = {
            table: 'placed Crafting Table (press E on it)',
            furnace: 'placed Stone Furnace (press E on it)',
            campfire: 'lit Campfire (press E on it)',
            bloomery: 'placed Clay Bloomery (press E on it)',
            anvil: 'placed Bronze Anvil (press E on it)'
        };
        if (rec.station !== 'hand' && !stations[rec.station]) {
            showToast(`Stand beside a ${stationNames[rec.station] || rec.station} to craft this.`);
            return;
        }

        for (const [matId, qty] of Object.entries(rec.cost)) {
            if (countMaterialInInv(player, matId) < qty) {
                showToast(`Missing materials for ${rec.name}.`);
                return;
            }
        }

        if (rec.deployable) {
            const ok = deployStructure(rec.deployable, player, world, engine, getTileAt, showToast);
            if (!ok) return;
        }

        for (const [matId, qty] of Object.entries(rec.cost)) {
            consumeMaterialFromInv(player, matId, qty, onInventoryChange);
        }

        if (rec.station === 'anvil' && soundEngine.playAnvilStrike) {
            soundEngine.playAnvilStrike();
        } else if (rec.station === 'furnace' || rec.station === 'bloomery') {
            soundEngine.playTone(280, 0.18, 'triangle', 0.08);
        } else {
            soundEngine.playTone(520, 0.14, 'triangle', 0.06);
        }

        if (rec.output) {
            addItem(player, rec.output.item, rec.output.count, onInventoryChange);
            const it = rec.output.item;
            const outDef = ITEMS[it];
            if (outDef && ((outDef.tier && outDef.tier >= 3) || outDef.armorSet === 'bronze' || outDef.armorSet === 'obsidian' || outDef.armorSet === 'iron' || outDef.armorSet === 'steel' || it === 'recurve_bow')) {
                world.codex.craftedTier2 = true;
            }
            if (window.AE.recordProfEvent) {
                if (rec.station === 'furnace' || rec.station === 'bloomery') {
                    if (it.includes('ingot') || it === 'iron_bloom') window.AE.recordProfEvent(player, 'ingotsSmelted', rec.output.count || 1, showToast);
                }
                if (rec.station === 'campfire' && outDef && outDef.category === 'food') {
                    window.AE.recordProfEvent(player, 'mealsCooked', 1, showToast);
                }
                if (rec.station === 'anvil' && outDef && (outDef.weaponClass || outDef.armorSlot || outDef.blockPct)) {
                    window.AE.recordProfEvent(player, 'gearForged', 1, showToast);
                }
                if (outDef && (outDef.armorSlot || outDef.blockPct)) {
                    window.AE.recordProfEvent(player, 'armorCrafted', 1, showToast);
                }
                if (it === 'poultice' || it === 'yarrow_tea') {
                    window.AE.recordProfEvent(player, 'medsCrafted', 1, showToast);
                }
            }
            showToast(`Crafted ${rec.name}.`);
        }
    }

    function canIgniteInWeather(player, world, showToast) {
        if (world && !world.isUnderground && world.localWeatherMode === 'rain' && (world.precipIntensity || 0) > 0.35) {
            const hasStriker = hasItem(player, 'fire_striker', 1);
            if (!hasStriker && Math.random() < 0.55) {
                if (showToast) showToast('Too wet to spark a fire in heavy rain! Craft a Flint & Steel Striker or find shelter.');
                return false;
            }
        }
        return true;
    }

    function deployStructure(type, player, world, engine, getTileAt, showToast, savedData = null) {
        if (!savedData && (type === 'campfire' || type === 'charcoal_pit' || type === 'torch_post')) {
            if (!canIgniteInWeather(player, world, showToast)) return false;
        }
        const wx = savedData ? savedData.wx : Math.floor(player.pos.x);
        const wz = savedData ? savedData.wz : Math.floor(player.pos.z);
        const tile = getTileAt(wx, wz);

        if (!savedData) {
            if (!tile || tile.biome.liquid || tile.structure) {
                showToast('Choose open dry ground to build here.');
                return false;
            }
            if (type === 'snare' && !SNARE_BIOMES.has(tile.biome)) {
                showToast('Place Snare Traps in meadows, plains, woodlands, or taiga.');
                return false;
            }
        }

        let height = savedData ? savedData.height : Math.floor(player.pos.y);
        if (!savedData) {
            if (!isSolidBlock(getVoxel(world, wx, height - 1, wz)) || isSolidBlock(getVoxel(world, wx, height, wz))) {
                showToast('Stand on flat solid ground to build here.');
                return false;
            }
        }
        const cx = wx + 0.5;
        const cz = wz + 0.5;
        const HOMESTEAD_TYPES = new Set(['wooden_door', 'glass_window', 'storage_chest', 'crop_plot', 'timber_raft', 'iron_lantern', 'roof_slope', 'fence_gate', 'camp_bed', 'wall_sconce', 'weapon_rack', 'armor_stand', 'clay_crock', 'charcoal_pit', 'berry_planter', 'leather_bellows', 'runeforge']);
        const built = (HOMESTEAD_TYPES.has(type) && window.AE.buildHomesteadMesh)
            ? window.AE.buildHomesteadMesh(type, cx, cz, height, engine.textures)
            : buildStructureMesh(type, cx, cz, height, engine.textures);

        const defaultFuel = (type === 'iron_lantern' || type === 'wall_sconce') ? 600 : ((type === 'campfire' || type === 'torch_post') ? 360 : 240);
        const defaultTimer = type === 'charcoal_pit' ? 60 : 0;
        const structObj = {
            type, wx, wz, height, tile,
            pos: new THREE.Vector3(cx, height, cz),
            mesh: built.group,
            fuel: savedData && savedData.fuel !== undefined ? savedData.fuel : defaultFuel,
            timer: savedData && savedData.timer !== undefined ? savedData.timer : defaultTimer,
            hasFruit: savedData && savedData.hasFruit !== undefined ? savedData.hasFruit : (type === 'berry_planter' ? true : undefined),
            stage: savedData && savedData.stage !== undefined ? savedData.stage : 0,
            growthTimer: savedData && savedData.growthTimer !== undefined ? savedData.growthTimer : 0,
            cropStage: savedData && savedData.stage !== undefined ? savedData.stage : 0,
            cropTimer: savedData && savedData.growthTimer !== undefined ? savedData.growthTimer : 0,
            triggered: Boolean(savedData && savedData.triggered),
            isOpen: false,
            doorPivot: built.doorPivot || null,
            lidPivot: built.lidPivot || null,
            stages: built.stages || null,
            chestItems: (savedData && Array.isArray(savedData.chestItems)) ? savedData.chestItems : [],
            baitMesh: built.baitMesh || null,
            light: built.light || null,
            flameMesh: built.flameMesh || null,
            glowMesh: built.glowMesh || null
        };
        if (structObj.triggered && structObj.baitMesh) structObj.baitMesh.visible = true;

        engine.scene.add(built.group);
        if (tile) tile.structure = structObj;
        world.structureMap.set(`${wx},${wz}`, structObj);
        world.structures.push(structObj);

        // Remesh chunk lighting if structure emits light (campfire, bloomery, torch_post, wall_sconce)
        if (!savedData && (type === 'campfire' || type === 'bloomery' || type === 'torch_post' || type === 'wall_sconce') && window.AE.remeshChunkAndNeighbors) {
            const chx = Math.floor(wx / CHUNK_SIZE);
            const chz = Math.floor(wz / CHUNK_SIZE);
            const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
            const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
            window.AE.remeshChunkAndNeighbors(chx, chz, lx, lz, world, engine);
        }

        if (!savedData) {
            const names = { campfire: 'Stone Campfire', shelter: 'Lean-To Shelter', snare: 'Snare Trap', torch_post: 'Charcoal Torch', bloomery: 'Clay Bloomery', anvil: 'Bronze Anvil' };
            const dispName = names[type] || (ITEMS[type] && ITEMS[type].name) || type;
            showToast(`Built ${dispName}. Press E nearby to use it.`);
        }
        return true;
    }

    Object.assign(window.AE, {
        PLANK_TAG_IDS, STONE_TAG_IDS, LOG_TAG_IDS, matchesMaterialTag, countMaterialInInv, consumeMaterialFromInv, hasItem, addItem, consumeItem, deductToolDurability,
        swapOffhand, pinItemToHotbar, clearHotbarSlot, dropItemFromSatchel, syncEquippedVisuals,
        useSelectedSlot, getNearbyStations, craftRecipe, canIgniteInWeather, deployStructure
    });
})();
