// Module: src/systems/inWorldCooking.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.5 — Vintage Story In-World Cooking Pots, Sealed Crocks &
// Domed Clay Ovens (100% 3D In-World Hand Interaction — Zero 2D Modal UI!)
// ============================================================================

const COOKABLE_FOODS = {
    raw_meat:    { cat: 'meat',  sat: 26, nut: { protein: 32 } },
    cooked_meat: { cat: 'meat',  sat: 28, nut: { protein: 34 } },
    fish:        { cat: 'meat',  sat: 22, nut: { protein: 28 } },
    cooked_fish: { cat: 'meat',  sat: 26, nut: { protein: 32 } },
    raw_fish:    { cat: 'meat',  sat: 22, nut: { protein: 28 } },
    grain:       { cat: 'grain', sat: 20, nut: { grain: 32 } },
    berries:     { cat: 'fruit', sat: 14, nut: { fruit: 24 } },
    honeycomb:   { cat: 'fruit', sat: 18, nut: { fruit: 28 } },
    herb:        { cat: 'veg',   sat: 12, nut: { veg: 22 } },
    animal_fat:  { cat: 'meat',  sat: 20, nut: { protein: 18 } }
};

// ----------------------------------------------------------------------------
// MESH REBUILDERS
// ----------------------------------------------------------------------------
function rebuildCookingPotMesh(pot, engine) {
    if (!pot || !engine || !engine.propsGroup || typeof THREE === 'undefined') return;
    if (pot.mesh) {
        engine.propsGroup.remove(pot.mesh);
        if (window.AE.disposeVoxelGroup) window.AE.disposeVoxelGroup(pot.mesh);
    }
    if (!window.AE.buildVoxelCookingPotMesh) return;
    const m = window.AE.buildVoxelCookingPotMesh(pot);
    m.position.set(pot.wx, pot.wy + 0.14, pot.wz);
    engine.propsGroup.add(m);
    pot.mesh = m;
}

function rebuildCrockMesh(crock, engine) {
    if (!crock || !engine || !engine.propsGroup || typeof THREE === 'undefined') return;
    if (crock.mesh) {
        engine.propsGroup.remove(crock.mesh);
        if (window.AE.disposeVoxelGroup) window.AE.disposeVoxelGroup(crock.mesh);
    }
    if (!window.AE.buildVoxelCrockMesh) return;
    const m = window.AE.buildVoxelCrockMesh(crock);
    m.position.set(crock.wx + 0.5, crock.wy, crock.wz + 0.5);
    engine.propsGroup.add(m);
    crock.mesh = m;
}

function rebuildClayOvenMesh(oven, engine) {
    if (!oven || !engine || !engine.propsGroup || typeof THREE === 'undefined') return;
    if (oven.mesh) {
        engine.propsGroup.remove(oven.mesh);
        if (window.AE.disposeVoxelGroup) window.AE.disposeVoxelGroup(oven.mesh);
    }
    if (!window.AE.buildVoxelClayOvenMesh) return;
    const m = window.AE.buildVoxelClayOvenMesh(oven);
    m.position.set(oven.wx + 0.5, oven.wy, oven.wz + 0.5);
    engine.propsGroup.add(m);
    oven.mesh = m;
}

// ----------------------------------------------------------------------------
// PLACEMENT HELPERS
// ----------------------------------------------------------------------------
function placeCookingPotOnCampfire(campfire, player, world, engine, onInventoryChange, showToast) {
    if (!campfire || !player || !world) return false;
    if (!Array.isArray(world.cookingPots)) world.cookingPots = [];
    const wx = campfire.pos ? campfire.pos.x : campfire.wx;
    const wy = campfire.pos ? campfire.pos.y : (campfire.height || player.pos.y);
    const wz = campfire.pos ? campfire.pos.z : campfire.wz;

    if (world.cookingPots.some(p => Math.hypot(p.wx - wx, p.wz - wz) < 1.2)) {
        if (showToast) showToast('A Cooking Pot is already sitting on this Campfire.');
        return false;
    }
    if (window.AE.consumeItem) window.AE.consumeItem(player, 'cooking_pot', 1, onInventoryChange);
    const pot = {
        id: `pot_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        firepitId: campfire.firepitId || null,
        wx, wy, wz,
        ingredients: [],
        state: 'open',      // 'open' | 'cooking' | 'ready'
        cookTimer: 0,
        cookDuration: 16,
        mealType: 'stew',
        mealName: 'Hearty Stew',
        portions: 0,
        satPerPortion: 45,
        nutritionPerPortion: { protein: 35, veg: 15 },
        mesh: null
    };
    world.cookingPots.push(pot);
    rebuildCookingPotMesh(pot, engine);
    if (showToast) showToast('Placed Clay Cooking Pot on Campfire! Add 2–4 ingredients by hand (E).');
    return true;
}

function placeInWorldCrock(player, world, engine, onInventoryChange, showToast, filledSlot = null) {
    if (!player || !world) return false;
    if (!Array.isArray(world.worldCrocks)) world.worldCrocks = [];
    const fwdX = Math.sin(player.facing || 0);
    const fwdZ = Math.cos(player.facing || 0);
    const wx = Math.floor(player.pos.x + fwdX * 1.4);
    const wz = Math.floor(player.pos.z + fwdZ * 1.4);
    const wy = Math.floor(player.pos.y);

    const itemId = filledSlot ? filledSlot.id : 'clay_crock';
    if (window.AE.consumeItem) window.AE.consumeItem(player, itemId, 1, onInventoryChange);

    const crock = {
        id: `crk_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        wx, wy, wz,
        portions: itemId === 'filled_crock' ? 4 : 0,
        mealName: (filledSlot && filledSlot.mealName) ? filledSlot.mealName : 'Hearty Stew',
        satPerPortion: (filledSlot && filledSlot.satPerPortion) ? filledSlot.satPerPortion : 52,
        nutritionPerPortion: (filledSlot && filledSlot.nutritionPerPortion) ? filledSlot.nutritionPerPortion : { protein: 38, veg: 20 },
        sealed: false,
        sealType: null,     // 'animal_fat' | 'beeswax'
        freshness: (filledSlot && typeof filledSlot.freshness === 'number') ? filledSlot.freshness : 100,
        mesh: null
    };
    world.worldCrocks.push(crock);
    rebuildCrockMesh(crock, engine);
    if (showToast) {
        showToast(crock.portions > 0
            ? 'Placed Filled Clay Crock! Hold Animal Fat or Beeswax and press E to seal for winter.'
            : 'Placed Clay Crock! Fill it from a Cooking Pot, or seal filled crocks with Fat/Beeswax.');
    }
    return true;
}

function placeInWorldClayOven(player, world, engine, onInventoryChange, showToast) {
    if (!player || !world) return false;
    if (!Array.isArray(world.clayOvens)) world.clayOvens = [];
    const fwdX = Math.sin(player.facing || 0);
    const fwdZ = Math.cos(player.facing || 0);
    const wx = Math.floor(player.pos.x + fwdX * 1.8);
    const wz = Math.floor(player.pos.z + fwdZ * 1.8);
    const wy = Math.floor(player.pos.y);

    if (world.clayOvens.some(o => o.wx === wx && o.wz === wz && Math.abs(o.wy - wy) <= 1)) {
        if (showToast) showToast('A Clay Oven is already placed right there.');
        return false;
    }
    if (window.AE.consumeItem) window.AE.consumeItem(player, 'clay_oven', 1, onInventoryChange);
    const oven = {
        id: `ovn_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        wx, wy, wz,
        fuelCount: 0,       // 0..4 firewood
        tempC: 20,          // preheats to 240°C
        state: 'cold',      // 'cold' | 'preheating' | 'hot' | 'baking' | 'baked'
        preheatTimer: 0,
        bakingItem: null,   // 'bread_loaf' | 'meat_pie' | 'berry_pie'
        bakeTimer: 0,
        bakeDuration: 18,
        mesh: null
    };
    world.clayOvens.push(oven);
    rebuildClayOvenMesh(oven, engine);
    if (window.AE.soundEngine && window.AE.soundEngine.playBlockPlace) window.AE.soundEngine.playBlockPlace('stone');
    if (showToast) showToast('Placed Domed Clay Oven! Load up to 4× Firewood, ignite to preheat, then slide in Dough.');
    return true;
}

// ----------------------------------------------------------------------------
// MEAL CLASSIFICATION (Vintage Story 4-slot stew/porridge/soup +50% satiety)
// ----------------------------------------------------------------------------
function classifyPotMeal(ingredients) {
    const counts = { meat: 0, grain: 0, veg: 0, fruit: 0 };
    let totalSat = 0;
    const totalNut = { protein: 0, veg: 0, grain: 0, fruit: 0, dairy: 0 };
    for (const id of ingredients) {
        const info = COOKABLE_FOODS[id] || { cat: 'veg', sat: 16, nut: { veg: 18 } };
        counts[info.cat] = (counts[info.cat] || 0) + 1;
        totalSat += info.sat;
        for (const [k, v] of Object.entries(info.nut)) {
            totalNut[k] = (totalNut[k] || 0) + v;
        }
    }
    let mealType = 'stew';
    let mealName = 'Hearty Stew';
    if (counts.grain >= 2) { mealType = 'porridge'; mealName = counts.fruit > 0 ? 'Sweet Grain Porridge' : 'Wild Grain Porridge'; }
    else if (counts.meat >= 2) { mealType = 'stew'; mealName = 'Rich Venison Stew'; }
    else if (counts.veg >= 2) { mealType = 'soup'; mealName = 'Forager Vegetable Soup'; }
    else if (counts.fruit >= 2) { mealType = 'berry_compote'; mealName = 'Simmered Berry Compote'; }
    // Vintage Story ~50% meal bonus split across 4 hearty portions
    const satPerPortion = Math.min(85, Math.round((totalSat * 1.5) / 2));
    const nutPerPortion = {};
    for (const [k, v] of Object.entries(totalNut)) {
        if (v > 0) nutPerPortion[k] = Math.round(v * 0.65);
    }
    return { mealType, mealName, satPerPortion, nutritionPerPortion: nutPerPortion };
}

// ----------------------------------------------------------------------------
// CONTEXT PROMPTS & INTERACTIONS
// ----------------------------------------------------------------------------
function getNearbyCookingPrompt(player, world) {
    if (!player || !world) return null;
    const sel = player.inventory && player.inventory[player.selectedSlot];
    const heldId = sel ? sel.id : null;

    // 1. Place Cooking Pot on nearby Campfire if holding cooking_pot
    if (heldId === 'cooking_pot' && Array.isArray(world.structures)) {
        for (const s of world.structures) {
            if (s.type === 'campfire' && s.pos && player.pos.distanceTo(s.pos) < 3.0) {
                const hasPot = Array.isArray(world.cookingPots) && world.cookingPots.some(p => Math.hypot(p.wx - s.pos.x, p.wz - s.pos.z) < 1.2);
                if (!hasPot) return { type: 'v10_place_pot', obj: s, label: 'Place Clay Cooking Pot on Campfire' };
            }
        }
    }

    // 2. Existing In-World Cooking Pots
    if (Array.isArray(world.cookingPots)) {
        for (const p of world.cookingPots) {
            if (Math.hypot(player.pos.x - p.wx, player.pos.z - p.wz) > 3.0) continue;
            if (p.state === 'cooking') {
                const rem = Math.max(1, Math.ceil(p.cookDuration - p.cookTimer));
                return { type: 'v10_cooking_pot', obj: p, label: `Simmering ${p.mealName} (${rem}s left)` };
            }
            if (p.state === 'ready' && p.portions > 0) {
                if (heldId === 'clay_bowl') return { type: 'v10_cooking_pot', obj: p, label: `Scoop ${p.mealName} into Clay Bowl (${p.portions} left)` };
                if (heldId === 'clay_crock' || heldId === 'crock') return { type: 'v10_cooking_pot', obj: p, label: `Fill Clay Crock with ${p.mealName} (${p.portions} portions)` };
                return { type: 'v10_cooking_pot', obj: p, label: `${p.mealName} Ready (${p.portions} portions) — Hold Bowl or Crock` };
            }
            if (heldId && COOKABLE_FOODS[heldId] && p.ingredients.length < 4) {
                return { type: 'v10_cooking_pot', obj: p, label: `Add ${heldId.replace('_', ' ')} to Cooking Pot (${p.ingredients.length}/4)` };
            }
            if (p.ingredients.length >= 2) {
                return { type: 'v10_cooking_pot', obj: p, label: `Simmer Cooking Pot (${p.ingredients.length} ingredients)` };
            }
            return { type: 'v10_cooking_pot', obj: p, label: `Cooking Pot (${p.ingredients.length}/4) — Hold Meat, Grain, Berries or Herbs` };
        }
    }

    // 3. Existing In-World Clay Crocks
    if (Array.isArray(world.worldCrocks)) {
        for (const c of world.worldCrocks) {
            if (Math.hypot(player.pos.x - (c.wx + 0.5), player.pos.z - (c.wz + 0.5)) > 2.8) continue;
            if (c.portions > 0 && !c.sealed && (heldId === 'animal_fat' || heldId === 'beeswax')) {
                return { type: 'v10_world_crock', obj: c, label: `Seal Clay Crock with ${heldId === 'beeswax' ? 'Beeswax' : 'Animal Fat'} (0.1× Spoilage)` };
            }
            if (c.portions > 0 && heldId === 'clay_bowl') {
                return { type: 'v10_world_crock', obj: c, label: `${c.sealed ? 'Unseal & ' : ''}Scoop ${c.mealName} into Bowl (${c.portions} left)` };
            }
            const status = c.portions > 0
                ? `${c.sealed ? 'Sealed ' : ''}${c.mealName} (${c.portions}/4, ${Math.round(c.freshness)}% fresh)`
                : 'Empty Clay Crock (E to pick up)';
            return { type: 'v10_world_crock', obj: c, label: status };
        }
    }

    // 4. Existing In-World Domed Clay Ovens
    if (Array.isArray(world.clayOvens)) {
        for (const o of world.clayOvens) {
            if (Math.hypot(player.pos.x - (o.wx + 0.5), player.pos.z - (o.wz + 0.5)) > 3.2) continue;
            if (o.state === 'baked' && o.bakingItem) {
                return { type: 'v10_clay_oven', obj: o, label: `Take Hot ${o.bakingItem.replace('_', ' ')} from Clay Oven` };
            }
            if (o.state === 'baking') {
                const rem = Math.max(1, Math.ceil(o.bakeDuration - o.bakeTimer));
                return { type: 'v10_clay_oven', obj: o, label: `Baking ${o.bakingItem.replace('_', ' ')} (${rem}s, ${Math.round(o.tempC)}°C)` };
            }
            if (o.state === 'preheating') {
                return { type: 'v10_clay_oven', obj: o, label: `Preheating Clay Oven (${Math.round(o.tempC)}°C / 240°C)` };
            }
            if (o.tempC >= 160 && heldId === 'dough') {
                const hasMeat = window.AE.hasItem && window.AE.hasItem(player, 'raw_meat', 1);
                const hasBerry = window.AE.hasItem && window.AE.hasItem(player, 'berries', 2);
                const bakeLbl = hasMeat ? 'Bake Meat Pie' : (hasBerry ? 'Bake Wild Berry Pie' : 'Bake Bread Loaf');
                return { type: 'v10_clay_oven', obj: o, label: `${bakeLbl} in Hot Clay Oven (${Math.round(o.tempC)}°C)` };
            }
            if (heldId === 'firewood' && o.fuelCount < 4) {
                return { type: 'v10_clay_oven', obj: o, label: `Load Firewood into Clay Oven (${o.fuelCount}/4)` };
            }
            if (o.fuelCount > 0 && o.state === 'cold') {
                return { type: 'v10_clay_oven', obj: o, label: `Ignite Clay Oven (${o.fuelCount}× Firewood)` };
            }
            return { type: 'v10_clay_oven', obj: o, label: `Clay Oven (${Math.round(o.tempC)}°C) — Load Firewood or Slide in Dough` };
        }
    }
    return null;
}

function interactInWorldCooking(ctx, player, world, engine, particles, onInventoryChange, showToast) {
    if (!ctx || !player) return false;
    const sel = player.inventory && player.inventory[player.selectedSlot];
    const heldId = sel ? sel.id : null;

    if (ctx.type === 'v10_place_pot') {
        return placeCookingPotOnCampfire(ctx.obj, player, world, engine, onInventoryChange, showToast);
    }

    if (ctx.type === 'v10_cooking_pot') {
        const p = ctx.obj;
        if (p.state === 'cooking') {
            if (showToast) showToast(`Simmering ${p.mealName} (${Math.ceil(p.cookDuration - p.cookTimer)}s left)...`);
            return true;
        }
        if (p.state === 'ready' && p.portions > 0) {
            if (heldId === 'clay_bowl') {
                if (window.AE.consumeItem) window.AE.consumeItem(player, 'clay_bowl', 1, onInventoryChange);
                p.portions -= 1;
                if (window.AE.addItem) {
                    window.AE.addItem(player, 'hot_meal_bowl', 1, onInventoryChange, {
                        freshness: 100, mealName: p.mealName, satPerPortion: p.satPerPortion, nutritionPerPortion: p.nutritionPerPortion
                    });
                }
                if (p.portions <= 0) { p.state = 'open'; p.ingredients = []; }
                rebuildCookingPotMesh(p, engine);
                if (showToast) showToast(`Scooped a hot bowl of ${p.mealName}! (+50% Satiety & Hunger Pause)`);
                return true;
            }
            if (heldId === 'clay_crock' || heldId === 'crock') {
                if (window.AE.consumeItem) window.AE.consumeItem(player, heldId, 1, onInventoryChange);
                const taken = Math.min(4, p.portions);
                p.portions -= taken;
                if (window.AE.addItem) {
                    window.AE.addItem(player, 'filled_crock', 1, onInventoryChange, {
                        freshness: 100, mealName: p.mealName, satPerPortion: p.satPerPortion, nutritionPerPortion: p.nutritionPerPortion
                    });
                }
                if (p.portions <= 0) { p.state = 'open'; p.ingredients = []; }
                rebuildCookingPotMesh(p, engine);
                if (showToast) showToast(`Filled Clay Crock with ${taken} portions of ${p.mealName}! Place it & seal with Fat/Beeswax.`);
                return true;
            }
            if (showToast) showToast(`Hold a Clay Bowl or Clay Crock to scoop ${p.mealName}.`);
            return true;
        }
        if (heldId && COOKABLE_FOODS[heldId] && p.ingredients.length < 4) {
            if (window.AE.consumeItem) window.AE.consumeItem(player, heldId, 1, onInventoryChange);
            p.ingredients.push(heldId);
            const info = classifyPotMeal(p.ingredients);
            p.mealType = info.mealType;
            p.mealName = info.mealName;
            p.satPerPortion = info.satPerPortion;
            p.nutritionPerPortion = info.nutritionPerPortion;
            if (p.ingredients.length >= 4) {
                p.state = 'cooking';
                p.cookTimer = 0;
            }
            rebuildCookingPotMesh(p, engine);
            if (showToast) showToast(p.state === 'cooking'
                ? `Cooking Pot full — simmering ${p.mealName}!`
                : `Added ${heldId.replace('_', ' ')} (${p.ingredients.length}/4). Press E with empty hand to start simmering.`);
            return true;
        }
        if (p.ingredients.length >= 2) {
            p.state = 'cooking';
            p.cookTimer = 0;
            rebuildCookingPotMesh(p, engine);
            if (showToast) showToast(`Started simmering ${p.mealName} on the Campfire!`);
            return true;
        }
        if (showToast) showToast('Add at least 2 food ingredients (meat, grain, berries, mushrooms, herbs) to simmer a meal.');
        return true;
    }

    if (ctx.type === 'v10_world_crock') {
        const c = ctx.obj;
        if (c.portions > 0 && !c.sealed && (heldId === 'animal_fat' || heldId === 'beeswax')) {
            if (window.AE.consumeItem) window.AE.consumeItem(player, heldId, 1, onInventoryChange);
            c.sealed = true;
            c.sealType = heldId;
            rebuildCrockMesh(c, engine);
            if (showToast) showToast(`Sealed Clay Crock with ${heldId === 'beeswax' ? 'Beeswax' : 'Animal Fat'} (0.1× winter perish rate)!`);
            return true;
        }
        if (c.portions > 0 && heldId === 'clay_bowl') {
            if (window.AE.consumeItem) window.AE.consumeItem(player, 'clay_bowl', 1, onInventoryChange);
            c.sealed = false;
            c.sealType = null;
            c.portions -= 1;
            if (window.AE.addItem) {
                window.AE.addItem(player, 'hot_meal_bowl', 1, onInventoryChange, {
                    freshness: Math.round(c.freshness), mealName: c.mealName, satPerPortion: c.satPerPortion, nutritionPerPortion: c.nutritionPerPortion
                });
            }
            rebuildCrockMesh(c, engine);
            if (showToast) showToast(`Scooped ${c.mealName} into Clay Bowl (${c.portions} portions left in Crock).`);
            return true;
        }
        if (c.portions <= 0) {
            if (c.mesh && engine && engine.propsGroup) {
                engine.propsGroup.remove(c.mesh);
                if (window.AE.disposeVoxelGroup) window.AE.disposeVoxelGroup(c.mesh);
            }
            const idx = world.worldCrocks.indexOf(c);
            if (idx >= 0) world.worldCrocks.splice(idx, 1);
            if (window.AE.addItem) window.AE.addItem(player, 'clay_crock', 1, onInventoryChange);
            if (showToast) showToast('Picked up empty Clay Crock.');
            return true;
        }
        if (showToast) showToast('Hold Animal Fat / Beeswax to seal, or a Clay Bowl to scoop a serving.');
        return true;
    }

    if (ctx.type === 'v10_clay_oven') {
        const o = ctx.obj;
        if (o.state === 'baked' && o.bakingItem) {
            const outId = o.bakingItem;
            o.bakingItem = null;
            o.bakeTimer = 0;
            o.state = o.tempC >= 160 ? 'hot' : 'cold';
            if (window.AE.addItem) window.AE.addItem(player, outId, 1, onInventoryChange, { freshness: 100 });
            rebuildClayOvenMesh(o, engine);
            if (showToast) showToast(`Pulled hot ${outId.replace('_', ' ')} out of the Clay Oven!`);
            return true;
        }
        if (o.state === 'baking' || o.state === 'preheating') {
            if (showToast) showToast(o.state === 'preheating'
                ? `Clay Oven preheating (${Math.round(o.tempC)}°C)...`
                : `Baking ${o.bakingItem.replace('_', ' ')} (${Math.ceil(o.bakeDuration - o.bakeTimer)}s left)...`);
            return true;
        }
        if (o.tempC >= 160 && heldId === 'dough') {
            if (window.AE.consumeItem) window.AE.consumeItem(player, 'dough', 1, onInventoryChange);
            let targetItem = 'bread_loaf';
            if (window.AE.hasItem && window.AE.hasItem(player, 'raw_meat', 1)) {
                window.AE.consumeItem(player, 'raw_meat', 1, onInventoryChange);
                targetItem = 'meat_pie';
            } else if (window.AE.hasItem && window.AE.hasItem(player, 'berries', 2)) {
                window.AE.consumeItem(player, 'berries', 2, onInventoryChange);
                targetItem = 'berry_pie';
            }
            o.bakingItem = targetItem;
            o.bakeTimer = 0;
            o.state = 'baking';
            rebuildClayOvenMesh(o, engine);
            if (showToast) showToast(`Slid ${targetItem.replace('_', ' ')} into the ${Math.round(o.tempC)}°C Clay Oven!`);
            return true;
        }
        if (heldId === 'firewood' && o.fuelCount < 4) {
            if (window.AE.consumeItem) window.AE.consumeItem(player, 'firewood', 1, onInventoryChange);
            o.fuelCount += 1;
            rebuildClayOvenMesh(o, engine);
            if (showToast) showToast(`Loaded Firewood into Clay Oven (${o.fuelCount}/4). Press E with empty hand to ignite.`);
            return true;
        }
        if (o.fuelCount > 0 && o.state === 'cold') {
            o.state = 'preheating';
            o.preheatTimer = 0;
            rebuildClayOvenMesh(o, engine);
            if (showToast) showToast('Ignited Clay Oven! Preheating dome to 240°C...');
            return true;
        }
        if (showToast) showToast('Load Split Firewood (1–4×) into the Clay Oven, ignite to preheat, then bake Dough.');
        return true;
    }

    return false;
}

// ----------------------------------------------------------------------------
// PER-FRAME TICK
// ----------------------------------------------------------------------------
function updateInWorldCooking(dt, world, engine, particles, showToast) {
    if (!world) return;
    const ambientTemp = typeof world.ambientTemp === 'number' ? world.ambientTemp : 14;

    if (Array.isArray(world.cookingPots)) {
        for (const p of world.cookingPots) {
            if (p.state !== 'cooking') continue;
            if (p.firepitId && Array.isArray(world.firepits)) {
                const fp = world.firepits.find(f => f.id === p.firepitId);
                if (fp && fp.tempC < 180) continue; // Needs lit firepit heat!
            }
            p.cookTimer += dt;
            if (particles && particles.spawnAmbientMote && Math.random() < dt * 3.0 && typeof THREE !== 'undefined') {
                particles.spawnAmbientMote(new THREE.Vector3(p.wx, p.wy + 0.55, p.wz), 0xe2e8f0, 0.16, 0.85, 0.75);
            }
            if (p.cookTimer >= p.cookDuration) {
                p.state = 'ready';
                p.portions = 4;
                rebuildCookingPotMesh(p, engine);
                if (showToast) showToast(`${p.mealName} finished simmering (4 portions)! Scoop with a Clay Bowl or Crock.`);
            }
        }
    }

    if (Array.isArray(world.worldCrocks)) {
        for (const c of world.worldCrocks) {
            if (c.portions <= 0) continue;
            const cMult = c.sealed ? 0.10 : 0.85;
            const cellarScore = world.inFoodCellar ? 1.0 : 0.25;
            const pRes = window.AE.computeCellarPerishRate
                ? window.AE.computeCellarPerishRate(ambientTemp, cellarScore, cMult)
                : { finalRate: cMult };
            const rate = (pRes && typeof pRes.finalRate === 'number') ? pRes.finalRate : cMult;
            c.freshness = Math.max(0, (c.freshness ?? 100) - (100 / 900) * dt * rate);
        }
    }

    if (Array.isArray(world.clayOvens)) {
        for (const o of world.clayOvens) {
            if (o.state === 'preheating') {
                o.tempC = Math.min(240, o.tempC + (22 + o.fuelCount * 6) * dt);
                if (particles && particles.spawnAmbientMote && Math.random() < dt * 2.5 && typeof THREE !== 'undefined') {
                    particles.spawnAmbientMote(new THREE.Vector3(o.wx + 0.5, o.wy + 1.25, o.wz + 0.35), 0x9ca3af, 0.2, 1.0, 0.7);
                }
                if (o.tempC >= 220) {
                    o.fuelCount = 0;
                    o.state = 'hot';
                    rebuildClayOvenMesh(o, engine);
                    if (showToast) showToast('Clay Oven preheated (220°C+)! Slide in Dough to bake Bread or Pies.');
                }
            } else if (o.state === 'baking') {
                o.bakeTimer += dt;
                o.tempC = Math.max(20, o.tempC - 0.8 * dt);
                if (o.bakeTimer >= o.bakeDuration) {
                    o.state = 'baked';
                    rebuildClayOvenMesh(o, engine);
                    if (showToast) showToast(`Hot ${o.bakingItem.replace('_', ' ')} finished baking in the Clay Oven!`);
                }
            } else if (o.tempC > ambientTemp) {
                o.tempC = Math.max(ambientTemp, o.tempC - 1.2 * dt);
                if (o.state === 'hot' && o.tempC < 150) {
                    o.state = 'cold';
                    rebuildClayOvenMesh(o, engine);
                }
            }
        }
    }
}

    Object.assign(window.AE, {
        COOKABLE_FOODS,
        rebuildCookingPotMesh, rebuildCrockMesh, rebuildClayOvenMesh,
        placeCookingPotOnCampfire, placeInWorldCrock, placeInWorldClayOven,
        classifyPotMeal, getNearbyCookingPrompt, interactInWorldCooking, updateInWorldCooking
    });
})();
