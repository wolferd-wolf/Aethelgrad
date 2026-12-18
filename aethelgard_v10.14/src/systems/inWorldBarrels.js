// Module: src/systems/inWorldBarrels.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.5 — Vintage Story In-World Sealed Barrel Leatherworking
// 100% 3D In-World Hand Interaction (Zero 2D Modal UI!)
// Chain: Water + Lime -> Limewater -> Seal Raw Hide (20h) -> Soaked Hide
//        Scrape w/ Blade -> Scraped Hide -> Seal Weak Tannin (72h) -> Prepared
//        Seal Strong Tannin (108h) -> Tanned Leather | 16 Rot -> Compost
const TANNIN_LOG_IDS = ['oak_log', 'acacia_log', 'pine_log', 'birch_log', 'ancient_log'];
// ============================================================================

const BARREL_CAPACITY_L = 50;
const BLADE_RE = /knife|sword|dagger|axe|cleaver|spear|blade/;

function rebuildBarrelMesh(barrel, engine) {
    if (!barrel || !engine || !engine.propsGroup || typeof THREE === 'undefined') return;
    if (barrel.mesh) {
        engine.propsGroup.remove(barrel.mesh);
        if (window.AE.disposeVoxelGroup) window.AE.disposeVoxelGroup(barrel.mesh);
    }
    if (!window.AE.buildVoxelBarrelMesh) return;
    const m = window.AE.buildVoxelBarrelMesh(barrel);
    m.position.set(barrel.wx + 0.5, barrel.wy, barrel.wz + 0.5);
    engine.propsGroup.add(m);
    barrel.mesh = m;
}

function placeInWorldBarrel(player, world, engine, onInventoryChange, showToast) {
    if (!player || !world) return false;
    if (!Array.isArray(world.barrels)) world.barrels = [];
    const fwdX = Math.sin(player.facing || 0);
    const fwdZ = Math.cos(player.facing || 0);
    const wx = Math.floor(player.pos.x + fwdX * 1.6);
    const wz = Math.floor(player.pos.z + fwdZ * 1.6);
    const wy = Math.floor(player.pos.y);

    if (world.barrels.some(b => b.wx === wx && b.wz === wz && Math.abs(b.wy - wy) <= 1)) {
        if (showToast) showToast('A Wooden Barrel is already placed right there.');
        return false;
    }

    if (window.AE.consumeItem) window.AE.consumeItem(player, 'wooden_barrel', 1, onInventoryChange);
    const barrel = {
        id: `brl_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        wx, wy, wz,
        liquidType: null,     // null | 'water' | 'limewater' | 'weak_tannin' | 'strong_tannin'
        liters: 0,
        itemId: null,         // 'oak_log' | 'pelt' | 'soaked_hide' | 'scraped_hide' | 'prepared_hide' | 'leather' | 'rot' | 'compost'
        itemCount: 0,
        sealed: false,
        elapsedHours: 0,
        requiredHours: 0,
        recipeKind: null,     // 'weak_tannin' | 'strong_tannin' | 'soak_hide' | 'weak_tan_hide' | 'strong_tan_hide' | 'compost'
        mesh: null
    };
    world.barrels.push(barrel);
    rebuildBarrelMesh(barrel, engine);
    if (window.AE.soundEngine && window.AE.soundEngine.playBlockPlace) window.AE.soundEngine.playBlockPlace('wood');
    if (showToast) showToast('Placed Wooden Barrel! Pour water with a Waterskin, then add Lime or Oak Logs.');
    return true;
}

function resolveBarrelRecipe(barrel) {
    if (!barrel) return null;
    if (barrel.liquidType === 'water' && barrel.liters >= 10 && TANNIN_LOG_IDS.includes(barrel.itemId) && barrel.itemCount >= 1) {
        return { kind: 'weak_tannin', hours: 24, label: 'Seal for Weak Tannin (24h)' };
    }
    if (barrel.liquidType === 'weak_tannin' && barrel.liters >= 10 && TANNIN_LOG_IDS.includes(barrel.itemId) && barrel.itemCount >= 1) {
        return { kind: 'strong_tannin', hours: 24, label: 'Seal for Strong Tannin (24h)' };
    }
    if (barrel.liquidType === 'limewater' && barrel.liters >= 4 && barrel.itemId === 'pelt' && barrel.itemCount >= 1) {
        return { kind: 'soak_hide', hours: 20, label: 'Seal Hide in Limewater (20h)' };
    }
    if (barrel.liquidType === 'weak_tannin' && barrel.liters >= 4 && barrel.itemId === 'scraped_hide' && barrel.itemCount >= 1) {
        return { kind: 'weak_tan_hide', hours: 72, label: 'Seal Scraped Hide in Weak Tannin (72h)' };
    }
    if (barrel.liquidType === 'strong_tannin' && barrel.liters >= 4 && barrel.itemId === 'prepared_hide' && barrel.itemCount >= 1) {
        return { kind: 'strong_tan_hide', hours: 108, label: 'Seal Prepared Hide in Strong Tannin (108h)' };
    }
    if (!barrel.liquidType && barrel.itemId === 'rot' && barrel.itemCount >= 16) {
        return { kind: 'compost', hours: 48, label: 'Seal Rot into Rich Compost (48h)' };
    }
    return null;
}

function getNearbyBarrelPrompt(player, world) {
    if (!player || !world || !Array.isArray(world.barrels)) return null;
    const sel = player.inventory && player.inventory[player.selectedSlot];
    const heldId = sel ? sel.id : null;

    for (const b of world.barrels) {
        const dist = Math.hypot(player.pos.x - (b.wx + 0.5), player.pos.z - (b.wz + 0.5));
        if (dist > 3.0 || Math.abs(player.pos.y - b.wy) > 2.2) continue;

        if (b.sealed) {
            if (b.elapsedHours >= b.requiredHours && b.requiredHours > 0) {
                return { type: 'v10_barrel', obj: b, label: 'Unseal Barrel (Ready!)' };
            }
            const rem = Math.max(0.1, b.requiredHours - b.elapsedHours).toFixed(1);
            return { type: 'v10_barrel', obj: b, label: `Sealed Barrel (${rem}h left — E to inspect)` };
        }

        const liqName = b.liquidType ? `${b.liters}L ${b.liquidType.replace('_', ' ')}` : 'Empty';
        if (heldId === 'waterskin' && (!b.liquidType || b.liquidType === 'water') && b.liters < BARREL_CAPACITY_L) {
            return { type: 'v10_barrel', obj: b, label: `Pour 10L Water into Barrel (${liqName})` };
        }
        if (heldId === 'lime' && b.liquidType === 'water' && b.liters >= 5) {
            return { type: 'v10_barrel', obj: b, label: `Mix Lime into Water -> Limewater (${b.liters}L)` };
        }
        if (TANNIN_LOG_IDS.includes(heldId) && (b.liquidType === 'water' || b.liquidType === 'weak_tannin') && b.liters >= 10 && (!b.itemId || b.itemId === heldId)) {
            return { type: 'v10_barrel', obj: b, label: `Add Oak Log for Tannin (${liqName})` };
        }
        if (heldId === 'pelt' && b.liquidType === 'limewater' && b.liters >= 4 && (!b.itemId || b.itemId === 'pelt')) {
            return { type: 'v10_barrel', obj: b, label: `Soak Raw Hide in Limewater (${b.liters}L)` };
        }
        if (heldId && BLADE_RE.test(heldId) && b.itemId === 'soaked_hide' && b.itemCount > 0) {
            return { type: 'v10_barrel', obj: b, label: `Scrape Soaked Hide -> Scraped Hide (${b.itemCount}×)` };
        }
        if (heldId === 'scraped_hide' && b.liquidType === 'weak_tannin' && b.liters >= 4 && (!b.itemId || b.itemId === 'scraped_hide')) {
            return { type: 'v10_barrel', obj: b, label: `Add Scraped Hide to Weak Tannin (${b.liters}L)` };
        }
        if (heldId === 'prepared_hide' && b.liquidType === 'strong_tannin' && b.liters >= 4 && (!b.itemId || b.itemId === 'prepared_hide')) {
            return { type: 'v10_barrel', obj: b, label: `Add Prepared Hide to Strong Tannin (${b.liters}L)` };
        }
        if (heldId === 'rot' && !b.liquidType && (!b.itemId || b.itemId === 'rot')) {
            return { type: 'v10_barrel', obj: b, label: `Add Rot to Compost Barrel (${b.itemCount}/16)` };
        }

        const rec = resolveBarrelRecipe(b);
        if (rec) {
            return { type: 'v10_barrel', obj: b, label: rec.label };
        }
        if (b.itemId && b.itemCount > 0) {
            return { type: 'v10_barrel', obj: b, label: `Take ${b.itemCount}× ${b.itemId.replace('_', ' ')} from Barrel (${liqName})` };
        }
        return { type: 'v10_barrel', obj: b, label: `Wooden Barrel (${liqName}) — Hold Waterskin, Lime, Oak Log or Hide` };
    }
    return null;
}

function interactInWorldBarrel(barrel, player, world, engine, particles, onInventoryChange, showToast) {
    if (!barrel || !player) return false;
    const sel = player.inventory && player.inventory[player.selectedSlot];
    const heldId = sel ? sel.id : null;

    // 1. Sealed barrel handling
    if (barrel.sealed) {
        if (barrel.elapsedHours < barrel.requiredHours) {
            const rem = Math.max(0.1, barrel.requiredHours - barrel.elapsedHours).toFixed(1);
            if (showToast) showToast(`Barrel is sealed (${rem} game hours remaining).`);
            return true;
        }
        // Complete recipe and unseal!
        barrel.sealed = false;
        const kind = barrel.recipeKind;
        barrel.recipeKind = null;
        barrel.elapsedHours = 0;
        barrel.requiredHours = 0;

        if (kind === 'weak_tannin') {
            barrel.liquidType = 'weak_tannin';
            barrel.itemId = null;
            barrel.itemCount = 0;
            if (showToast) showToast(`Unsealed Barrel: ${barrel.liters}L Weak Tannin ready!`);
        } else if (kind === 'strong_tannin') {
            barrel.liquidType = 'strong_tannin';
            barrel.itemId = null;
            barrel.itemCount = 0;
            if (showToast) showToast(`Unsealed Barrel: ${barrel.liters}L Strong Tannin ready!`);
        } else if (kind === 'soak_hide') {
            const qty = barrel.itemCount;
            barrel.liters = Math.max(0, barrel.liters - qty * 4);
            if (barrel.liters === 0) barrel.liquidType = null;
            barrel.itemId = 'soaked_hide';
            if (showToast) showToast(`Unsealed Barrel: ${qty}× Lime-Soaked Hide! Scrape it with a Knife/Axe.`);
        } else if (kind === 'weak_tan_hide') {
            const qty = barrel.itemCount;
            barrel.liters = Math.max(0, barrel.liters - qty * 4);
            if (barrel.liters === 0) barrel.liquidType = null;
            barrel.itemId = 'prepared_hide';
            if (showToast) showToast(`Unsealed Barrel: ${qty}× Prepared Hide ready for Strong Tannin!`);
        } else if (kind === 'strong_tan_hide') {
            const qty = barrel.itemCount;
            barrel.liters = Math.max(0, barrel.liters - qty * 4);
            if (barrel.liters === 0) barrel.liquidType = null;
            barrel.itemId = 'leather';
            if (showToast) showToast(`Unsealed Barrel: ${qty}× Tanned Leather complete!`);
        } else if (kind === 'compost') {
            barrel.itemId = 'compost';
            barrel.itemCount = Math.max(2, Math.floor(barrel.itemCount / 4));
            if (showToast) showToast(`Unsealed Barrel: ${barrel.itemCount}× Rich Compost ready!`);
        }
        rebuildBarrelMesh(barrel, engine);
        if (window.AE.soundEngine && window.AE.soundEngine.playTone) window.AE.soundEngine.playTone(310, 0.16, 'triangle', 0.06);
        return true;
    }

    // 2. Pour water from Waterskin
    if (heldId === 'waterskin' && (!barrel.liquidType || barrel.liquidType === 'water') && barrel.liters < BARREL_CAPACITY_L) {
        if ((player.waterskinCharges || 0) <= 0) {
            if (showToast) showToast('Waterskin is empty — refill it at a river or lake first.');
            return true;
        }
        player.waterskinCharges -= 1;
        barrel.liquidType = 'water';
        barrel.liters = Math.min(BARREL_CAPACITY_L, barrel.liters + 10);
        rebuildBarrelMesh(barrel, engine);
        if (onInventoryChange) onInventoryChange();
        if (showToast) showToast(`Poured 10L Water into Barrel (${barrel.liters}/${BARREL_CAPACITY_L}L).`);
        return true;
    }

    // 3. Mix Lime into Water -> Limewater (instant chemical dissolution)
    if (heldId === 'lime' && barrel.liquidType === 'water' && barrel.liters >= 5) {
        if (window.AE.consumeItem) window.AE.consumeItem(player, 'lime', 1, onInventoryChange);
        barrel.liquidType = 'limewater';
        rebuildBarrelMesh(barrel, engine);
        if (showToast) showToast(`Mixed Powdered Lime into ${barrel.liters}L Limewater! Add Raw Hide (Pelt) to soak.`);
        return true;
    }

    // 4. Scrape Soaked Hide right on the barrel using any blade/axe/knife
    if (heldId && BLADE_RE.test(heldId) && barrel.itemId === 'soaked_hide' && barrel.itemCount > 0) {
        const qty = barrel.itemCount;
        barrel.itemId = null;
        barrel.itemCount = 0;
        if (window.AE.addItem) window.AE.addItem(player, 'scraped_hide', qty, onInventoryChange);
        if (particles && particles.spawnBurst) {
            particles.spawnBurst(new THREE.Vector3(barrel.wx + 0.5, barrel.wy + 0.85, barrel.wz + 0.5), 0xd6cab8, 8);
        }
        rebuildBarrelMesh(barrel, engine);
        if (showToast) showToast(`Scraped ${qty}× Soaked Hide -> Scraped Hide! Soak next in Weak Tannin.`);
        return true;
    }

    // 5. Load Oak Log / Pelt / Scraped Hide / Prepared Hide / Rot into Barrel
    const loadable =
        (TANNIN_LOG_IDS.includes(heldId) && (barrel.liquidType === 'water' || barrel.liquidType === 'weak_tannin') && barrel.liters >= 10) ||
        (heldId === 'pelt' && barrel.liquidType === 'limewater' && barrel.liters >= 4) ||
        (heldId === 'scraped_hide' && barrel.liquidType === 'weak_tannin' && barrel.liters >= 4) ||
        (heldId === 'prepared_hide' && barrel.liquidType === 'strong_tannin' && barrel.liters >= 4) ||
        (heldId === 'rot' && !barrel.liquidType);

    if (loadable && (!barrel.itemId || barrel.itemId === heldId)) {
        const addQty = heldId === 'rot' ? Math.min(sel.count, 16 - barrel.itemCount) : 1;
        if (addQty > 0) {
            if (window.AE.consumeItem) window.AE.consumeItem(player, heldId, addQty, onInventoryChange);
            barrel.itemId = heldId;
            barrel.itemCount += addQty;
            rebuildBarrelMesh(barrel, engine);
            const rec = resolveBarrelRecipe(barrel);
            if (showToast) {
                showToast(rec
                    ? `Loaded ${heldId.replace('_', ' ')} — press E with empty hand to ${rec.label}.`
                    : `Loaded ${addQty}× ${heldId.replace('_', ' ')} (${barrel.itemCount} in barrel).`);
            }
            return true;
        }
    }

    // 6. Seal barrel if a valid recipe is loaded
    const rec = resolveBarrelRecipe(barrel);
    if (rec) {
        barrel.sealed = true;
        barrel.recipeKind = rec.kind;
        barrel.elapsedHours = 0;
        barrel.requiredHours = rec.hours;
        rebuildBarrelMesh(barrel, engine);
        if (window.AE.soundEngine && window.AE.soundEngine.playBlockPlace) window.AE.soundEngine.playBlockPlace('wood');
        if (showToast) showToast(`Sealed Barrel: ${rec.label}!`);
        return true;
    }

    // 7. Take finished / loose items out of open barrel
    if (barrel.itemId && barrel.itemCount > 0) {
        const outId = barrel.itemId;
        const outQty = barrel.itemCount;
        barrel.itemId = null;
        barrel.itemCount = 0;
        if (window.AE.addItem) window.AE.addItem(player, outId, outQty, onInventoryChange);
        rebuildBarrelMesh(barrel, engine);
        if (showToast) showToast(`Collected ${outQty}× ${outId.replace('_', ' ')} from Barrel.`);
        return true;
    }

    if (showToast) showToast('Barrel ready: pour Water (Waterskin), then add Lime or Oak Logs.');
    return true;
}

function updateInWorldBarrels(dt, world, engine, showToast) {
    if (!world || !Array.isArray(world.barrels)) return;
    // Scale game hours cleanly (~1.6 game hours per minute of real time, matching ecologyV10/metallurgy)
    const hoursDelta = dt * 0.028;
    for (const b of world.barrels) {
        if (!b || !b.sealed || b.requiredHours <= 0) continue;
        const wasReady = b.elapsedHours >= b.requiredHours;
        b.elapsedHours = Math.min(b.requiredHours, b.elapsedHours + hoursDelta);
        if (!wasReady && b.elapsedHours >= b.requiredHours) {
            if (showToast) showToast('A Sealed Barrel has finished curing — press E to unseal!');
        }
    }
}

    Object.assign(window.AE, {
        rebuildBarrelMesh,
        placeInWorldBarrel,
        resolveBarrelRecipe,
        getNearbyBarrelPrompt,
        interactInWorldBarrel,
        updateInWorldBarrels
    });
})();
