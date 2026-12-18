// Module: src/systems/inWorldFirepit.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.9 — Complete Vintage Story In-World Firepit (Campfire) System
// 100% 3D In-World Hand Interaction (Zero 2D Modal UI!)
// 1. Place Dry Grass Tinder (R) -> Stack 4× Firewood (E) -> Ignite w/ Firestarter/Torch (E)
// 2. Fuel Tiers & Real Temperatures: Stick 600°C, Firewood 700°C, Peat 900°C, Coal 1100°C, Charcoal 1300°C
// 3. Permanent Reusable Pit (Lit -> Embers -> Cold), Rain Extinguishes Unroofed Pits
// 4. Direct Roasting (Meat/Fish/Kelp/Dough/Tea), Cooking Pot Mounting, Crucible Smelting (>=1084°C),
//    Torch Lighting, Warmth (+24°C), Drying, Light & Predator Deterrence
// ============================================================================

const FIREPIT_FUELS = {
    stick:    { name: 'Dry Branches',   maxTempC: 600,  burnSec: 18 },
    firewood: { name: 'Split Firewood', maxTempC: 700,  burnSec: 36 },
    peat:     { name: 'Peat Brick',     maxTempC: 900,  burnSec: 52 },
    coal:     { name: 'Mineral Coal',   maxTempC: 1100, burnSec: 75 },
    charcoal: { name: 'Charcoal',       maxTempC: 1300, burnSec: 95 }
};

const FIREPIT_ROASTS = {
    raw_meat: { outId: 'cooked_meat',  outQty: 1, minTempC: 200, cookSec: 8,  label: 'Roasted Venison' },
    fish:     { outId: 'cooked_fish',  outQty: 1, minTempC: 200, cookSec: 7,  label: 'Smoked River Trout' },
    kelp:     { outId: 'dried_kelp',   outQty: 1, minTempC: 180, cookSec: 6,  label: 'Roasted Kelp Strip' },
    dough:    { outId: 'bread_loaf',   outQty: 1, minTempC: 220, cookSec: 11, label: 'Charred Hearth Bread' },
    herb:     { outId: 'yarrow_tea',   outQty: 1, minTempC: 180, cookSec: 6,  label: 'Yarrow Herbal Tea' }
};

const CRUCIBLE_NUGGET_METAL = {
    copper_nugget:  'copper',
    tin_nugget:     'tin',
    zinc_nugget:    'zinc',
    bismuth_nugget: 'bismuth',
    silver_gold:    'gold'
};

const IGNITER_IDS = new Set(['firestarter', 'fire_striker', 'torch']);

function isFirepitSheltered(world, fp) {
    if (!world || !fp) return false;
    if (world.isUnderground) return true;
    if (!window.AE.getVoxel || !window.AE.isSolidBlock) return false;
    const bx = Math.floor(fp.wx);
    const bz = Math.floor(fp.wz);
    const by = Math.floor(fp.wy);
    for (let dy = 1; dy <= 10; dy++) {
        const blk = window.AE.getVoxel(world, bx, by + dy, bz);
        if (window.AE.isSolidBlock(blk)) return true;
    }
    return false;
}

function rebuildFirepitMesh(fp, engine) {
    if (!fp || !engine || !engine.propsGroup || typeof THREE === 'undefined') return;
    if (fp.mesh) {
        engine.propsGroup.remove(fp.mesh);
        if (window.AE.disposeVoxelGroup) window.AE.disposeVoxelGroup(fp.mesh);
        fp.mesh = null;
        fp.light = null;
    }
    if (!window.AE.buildVoxelFirepitMesh) return;
    const m = window.AE.buildVoxelFirepitMesh(fp);
    m.position.set(fp.wx + 0.5, fp.wy, fp.wz + 0.5);
    engine.propsGroup.add(m);
    fp.mesh = m;
    fp.light = m.userData ? m.userData.light : null;
}

function placeFirepitTinder(player, world, engine, onInventoryChange, showToast) {
    if (!player || !world) return false;
    const sel = player.inventory && player.inventory[player.selectedSlot];
    if (!sel || (sel.id !== 'dry_grass' && sel.id !== 'fiber')) return false;

    if (!Array.isArray(world.firepits)) world.firepits = [];
    const fwdX = Math.sin(player.facing || 0);
    const fwdZ = Math.cos(player.facing || 0);
    const wx = Math.floor(player.pos.x + fwdX * 1.5);
    const wz = Math.floor(player.pos.z + fwdZ * 1.5);
    const wy = Math.floor(player.pos.y);

    if (world.firepits.some(f => f.wx === wx && f.wz === wz && Math.abs(f.wy - wy) <= 1)) {
        if (showToast) showToast('A Firepit is already started right there.');
        return false;
    }

    if (window.AE.consumeItem) window.AE.consumeItem(player, sel.id, 1, onInventoryChange);
    const fp = {
        id: `fp_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        wx, wy, wz,
        state: 'tinder',        // 'tinder' | 'built' | 'lit' | 'embers' | 'cold'
        woodCount: 0,           // 0..4 initial firewood to build pit
        fuelSec: 0,             // remaining active burn seconds
        activeFuelMaxTempC: 700,
        tempC: typeof world.ambientTemp === 'number' ? world.ambientTemp : 16,
        // Direct roasting slot
        inputItem: null,
        cookTimer: 0,
        outputItem: null,
        outputQty: 0,
        // Crucible smelting attachment
        hasCrucible: false,
        crucibleNuggets: {},    // { copper: 20, tin: 0, ... }
        crucibleTotal: 0,
        crucibleMeltTimer: 0,
        crucibleMolten: false,
        crucibleOutId: null,
        crucibleOutQty: 0,
        mesh: null,
        light: null
    };
    world.firepits.push(fp);
    rebuildFirepitMesh(fp, engine);
    if (window.AE.soundEngine && window.AE.soundEngine.playBlockPlace) window.AE.soundEngine.playBlockPlace('grass');
    if (showToast) showToast('Placed Dry Grass Tinder Bed! Add 4× Split Firewood (E), then ignite with a Firestarter or Torch.');
    return true;
}

function getCrucibleMeltSpec(fp) {
    if (!fp || !fp.hasCrucible || fp.crucibleTotal < 20) return null;
    const units = {};
    for (const [m, cnt] of Object.entries(fp.crucibleNuggets || {})) {
        if (cnt > 0) units[m] = cnt * 5; // 20 nuggets = 100 units = 1 ingot
    }
    if (window.AE.computeCrucibleAlloy) {
        const res = window.AE.computeCrucibleAlloy(units);
        if (res && res.valid) {
            const metalToItem = {
                copper: 'copper_ingot',
                tin_bronze: 'tin_bronze_ingot',
                bismuth_bronze: 'bismuth_bronze_ingot',
                black_bronze: 'black_bronze_ingot',
                gold: 'copper_ingot'
            };
            return {
                outId: metalToItem[res.metal] || 'copper_ingot',
                outQty: Math.max(1, Math.floor(fp.crucibleTotal / 20)),
                meltTempC: res.meltC || 1084,
                label: res.name || 'Molten Copper'
            };
        }
    }
    return {
        outId: 'copper_ingot',
        outQty: Math.max(1, Math.floor(fp.crucibleTotal / 20)),
        meltTempC: 1084,
        label: 'Molten Copper'
    };
}

function getNearbyFirepitPrompt(player, world) {
    if (!player || !world || !Array.isArray(world.firepits)) return null;
    const sel = player.inventory && player.inventory[player.selectedSlot];
    const heldId = sel ? sel.id : null;

    for (const fp of world.firepits) {
        const dist = Math.hypot(player.pos.x - (fp.wx + 0.5), player.pos.z - (fp.wz + 0.5));
        if (dist > 3.1 || Math.abs(player.pos.y - fp.wy) > 2.2) continue;

        // Stage 1: Tinder bed needing 4 firewood
        if (fp.state === 'tinder') {
            if (heldId === 'firewood') {
                return { type: 'v10_firepit', obj: fp, label: `Add Split Firewood to Firepit (${fp.woodCount}/4)` };
            }
            return { type: 'v10_firepit', obj: fp, label: `Firepit Tinder (${fp.woodCount}/4 Firewood) — Hold Split Firewood (E)` };
        }

        // Stage 2: Built or cold/embers needing ignition
        if (fp.state === 'built' || fp.state === 'cold' || fp.state === 'embers') {
            if (heldId && FIREPIT_FUELS[heldId]) {
                return { type: 'v10_firepit', obj: fp, label: `Load ${FIREPIT_FUELS[heldId].name} (${FIREPIT_FUELS[heldId].maxTempC}°C) into Firepit` };
            }
            if (heldId && IGNITER_IDS.has(heldId) && (fp.fuelSec > 0 || fp.state === 'built')) {
                return { type: 'v10_firepit', obj: fp, label: `Ignite Firepit with ${heldId.replace('_', ' ')}` };
            }
            if (fp.outputItem) {
                return { type: 'v10_firepit', obj: fp, label: `Take ${fp.outputQty}× ${fp.outputItem.replace('_', ' ')} from Firepit` };
            }
            return {
                type: 'v10_firepit', obj: fp,
                label: fp.fuelSec > 0 || fp.state === 'built'
                    ? `Unlit Firepit (${Math.round(fp.tempC)}°C) — Hold Firestarter, Flint & Steel, or Torch (E)`
                    : `Cold Firepit — Add Firewood/Charcoal, then Ignite`
            };
        }

        // Stage 3: LIT FIREPIT
        const tStr = `${Math.round(fp.tempC)}°C · ${Math.ceil(fp.fuelSec)}s`;
        if (fp.crucibleMolten && fp.crucibleOutId) {
            return { type: 'v10_firepit', obj: fp, label: `Pour ${fp.crucibleOutQty}× ${fp.crucibleOutId.replace('_', ' ')} from Molten Crucible! (${tStr})` };
        }
        if (fp.outputItem) {
            return { type: 'v10_firepit', obj: fp, label: `Take ${fp.outputQty}× ${fp.outputItem.replace('_', ' ')} from Firepit (${tStr})` };
        }
        if (heldId === 'cooking_pot' && !fp.hasCrucible && !fp.inputItem) {
            return { type: 'v10_firepit', obj: fp, label: `Mount Clay Cooking Pot on Firepit (${tStr})` };
        }
        if (heldId === 'crucible' && !fp.hasCrucible && !fp.inputItem) {
            return { type: 'v10_firepit', obj: fp, label: `Mount Clay Crucible on Firepit (${tStr})` };
        }
        if (fp.hasCrucible && heldId && CRUCIBLE_NUGGET_METAL[heldId] && fp.crucibleTotal < 40) {
            return { type: 'v10_firepit', obj: fp, label: `Load ${heldId.replace('_', ' ')} into Crucible (${fp.crucibleTotal}/20+ nuggets)` };
        }
        if (heldId && FIREPIT_FUELS[heldId]) {
            return { type: 'v10_firepit', obj: fp, label: `Add ${FIREPIT_FUELS[heldId].name} (${FIREPIT_FUELS[heldId].maxTempC}°C) to Firepit (${tStr})` };
        }
        if (heldId && FIREPIT_ROASTS[heldId] && !fp.inputItem && !fp.hasCrucible) {
            return { type: 'v10_firepit', obj: fp, label: `Roast ${heldId.replace('_', ' ')} over Firepit (${tStr})` };
        }
        if (heldId === 'waterskin' && (player.waterskinCharges || 0) > 0) {
            return { type: 'v10_firepit', obj: fp, label: `Boil Safe Drinking Water at Firepit (${tStr})` };
        }
        if (fp.hasCrucible) {
            const spec = getCrucibleMeltSpec(fp);
            if (spec && fp.tempC < spec.meltTempC) {
                return { type: 'v10_firepit', obj: fp, label: `Crucible ${Math.round(fp.tempC)}°C / ${spec.meltTempC}°C needed — Add Charcoal!` };
            }
            if (spec) {
                return { type: 'v10_firepit', obj: fp, label: `Smelting ${spec.label} (${Math.round(fp.tempC)}°C, ${fp.crucibleTotal} nuggets)...` };
            }
            return { type: 'v10_firepit', obj: fp, label: `Crucible on Firepit (${fp.crucibleTotal}/20 nuggets) — Add Ore Nuggets` };
        }
        if (fp.inputItem) {
            return { type: 'v10_firepit', obj: fp, label: `Cooking ${fp.inputItem.replace('_', ' ')} (${tStr})...` };
        }
        return { type: 'v10_firepit', obj: fp, label: `Lit Firepit (${tStr}) — Hold Fuel, Food, Crucible, or Cooking Pot` };
    }
    return null;
}

function interactInWorldFirepit(fp, player, world, engine, particles, onInventoryChange, showToast) {
    if (!fp || !player) return false;
    const sel = player.inventory && player.inventory[player.selectedSlot];
    const heldId = sel ? sel.id : null;

    // 1. Building stage: stack 4 firewood onto tinder bed
    if (fp.state === 'tinder') {
        if (heldId !== 'firewood') {
            if (showToast) showToast(`Hold Split Firewood and press E to stack logs (${fp.woodCount}/4).`);
            return true;
        }
        if (window.AE.consumeItem) window.AE.consumeItem(player, 'firewood', 1, onInventoryChange);
        fp.woodCount += 1;
        if (fp.woodCount >= 4) {
            fp.state = 'built';
            fp.fuelSec = 40; // Initial 4 firewood give a starter burn
            fp.activeFuelMaxTempC = 700;
            if (showToast) showToast('Firepit constructed! Ignite with a Bow-Drill Firestarter, Flint & Steel, or Torch (E).');
        } else {
            if (showToast) showToast(`Stacked Firewood on Firepit (${fp.woodCount}/4).`);
        }
        rebuildFirepitMesh(fp, engine);
        if (window.AE.soundEngine && window.AE.soundEngine.playBlockPlace) window.AE.soundEngine.playBlockPlace('wood');
        return true;
    }

    // 2. Collect molten crucible ingot
    if (fp.crucibleMolten && fp.crucibleOutId) {
        const outId = fp.crucibleOutId;
        const outQty = fp.crucibleOutQty || 1;
        fp.crucibleMolten = false;
        fp.crucibleOutId = null;
        fp.crucibleOutQty = 0;
        fp.crucibleNuggets = {};
        fp.crucibleTotal = 0;
        fp.crucibleMeltTimer = 0;
        if (window.AE.addItem) window.AE.addItem(player, outId, outQty, onInventoryChange);
        rebuildFirepitMesh(fp, engine);
        if (window.AE.soundEngine && window.AE.soundEngine.playTone) window.AE.soundEngine.playTone(340, 0.18, 'triangle', 0.07);
        if (showToast) showToast(`Poured ${outQty}× ${outId.replace('_', ' ')} from molten Crucible!`);
        return true;
    }

    // 3. Collect roasted output
    if (fp.outputItem) {
        const outId = fp.outputItem;
        const outQty = fp.outputQty || 1;
        fp.outputItem = null;
        fp.outputQty = 0;
        if (window.AE.addItem) window.AE.addItem(player, outId, outQty, onInventoryChange, { freshness: 100 });
        rebuildFirepitMesh(fp, engine);
        if (showToast) showToast(`Collected ${outQty}× ${outId.replace('_', ' ')} from Firepit!`);
        return true;
    }

    // 4. Add fuel (works in built, cold, embers, or lit states)
    if (heldId && FIREPIT_FUELS[heldId]) {
        // Special case: holding stick on a LIT firepit while carrying dry_grass/fiber lights a Torch if fuel is already high (>120s)
        if (heldId === 'stick' && fp.state === 'lit' && fp.fuelSec > 120 && window.AE.hasItem && (window.AE.hasItem(player, 'dry_grass', 1) || window.AE.hasItem(player, 'fiber', 1))) {
            window.AE.consumeItem(player, 'stick', 1, onInventoryChange);
            window.AE.consumeItem(player, window.AE.hasItem(player, 'dry_grass', 1) ? 'dry_grass' : 'fiber', 1, onInventoryChange);
            window.AE.addItem(player, 'torch', 1, onInventoryChange);
            if (showToast) showToast('Lit a fresh Torch directly from the Firepit!');
            return true;
        }
        const fCfg = FIREPIT_FUELS[heldId];
        if (window.AE.consumeItem) window.AE.consumeItem(player, heldId, 1, onInventoryChange);
        fp.fuelSec = Math.min(260, (fp.fuelSec || 0) + fCfg.burnSec);
        fp.activeFuelMaxTempC = Math.max(fp.activeFuelMaxTempC || 600, fCfg.maxTempC);
        if (fp.state === 'embers') {
            // Adding fuel onto hot embers auto-reignites!
            fp.state = 'lit';
            if (showToast) showToast(`Re-ignited glowing embers with ${fCfg.name} (up to ${fCfg.maxTempC}°C)!`);
        } else {
            if (showToast) showToast(`Loaded ${fCfg.name} (+${fCfg.burnSec}s, max ${fCfg.maxTempC}°C).`);
        }
        rebuildFirepitMesh(fp, engine);
        return true;
    }

    // 5. Ignite built/cold/embers firepit with Firestarter, Flint & Steel, or Torch
    if (fp.state !== 'lit' && heldId && IGNITER_IDS.has(heldId)) {
        if ((fp.fuelSec || 0) <= 0 && fp.state !== 'built') {
            if (showToast) showToast('Firepit has no fuel — add Firewood, Peat, Coal, or Charcoal first.');
            return true;
        }
        const isRaining = Boolean(world && world.weather && world.weather.precip > 0);
        if (isRaining && !isFirepitSheltered(world, fp) && heldId !== 'fire_striker') {
            if (showToast) showToast('Rain is soaking the Firepit! Build a roof overhead or use Flint & Steel.');
            return true;
        }
        if (heldId === 'firestarter' && window.AE.deductToolDurability) {
            window.AE.deductToolDurability(player, sel, onInventoryChange, showToast, 1);
        }
        fp.state = 'lit';
        if (fp.fuelSec <= 0) fp.fuelSec = 40;
        fp.tempC = Math.max(fp.tempC, 220);
        rebuildFirepitMesh(fp, engine);
        if (particles && particles.spawnBurst && typeof THREE !== 'undefined') {
            particles.spawnBurst(new THREE.Vector3(fp.wx + 0.5, fp.wy + 0.3, fp.wz + 0.5), 0xf97316, 10);
        }
        if (window.AE.soundEngine && window.AE.soundEngine.playTone) window.AE.soundEngine.playTone(210, 0.22, 'sawtooth', 0.05);
        if (showToast) showToast(`Ignited Firepit! Heating up toward ${fp.activeFuelMaxTempC}°C.`);
        return true;
    }

    // 6. Mount Clay Cooking Pot onto Firepit
    if (heldId === 'cooking_pot' && !fp.hasCrucible && !fp.inputItem && window.AE.placeCookingPotOnCampfire) {
        return window.AE.placeCookingPotOnCampfire({ wx: fp.wx + 0.5, wy: fp.wy, wz: fp.wz + 0.5, firepitId: fp.id }, player, world, engine, onInventoryChange, showToast);
    }

    // 7. Mount Clay Crucible onto Firepit
    if (heldId === 'crucible' && !fp.hasCrucible && !fp.inputItem) {
        if (window.AE.consumeItem) window.AE.consumeItem(player, 'crucible', 1, onInventoryChange);
        fp.hasCrucible = true;
        fp.crucibleNuggets = {};
        fp.crucibleTotal = 0;
        fp.crucibleMeltTimer = 0;
        fp.crucibleMolten = false;
        rebuildFirepitMesh(fp, engine);
        if (showToast) showToast('Mounted Fired Crucible on Firepit! Load 20+ ore nuggets and fuel with Charcoal (1300°C).');
        return true;
    }

    // 8. Load Ore Nuggets into Mounted Crucible
    if (fp.hasCrucible && heldId && CRUCIBLE_NUGGET_METAL[heldId] && fp.crucibleTotal < 40) {
        const metal = CRUCIBLE_NUGGET_METAL[heldId];
        const canAdd = Math.min(sel.count, 40 - fp.crucibleTotal);
        if (canAdd > 0) {
            if (window.AE.consumeItem) window.AE.consumeItem(player, heldId, canAdd, onInventoryChange);
            fp.crucibleNuggets[metal] = (fp.crucibleNuggets[metal] || 0) + canAdd;
            fp.crucibleTotal += canAdd;
            rebuildFirepitMesh(fp, engine);
            if (showToast) showToast(`Loaded ${canAdd}× ${heldId.replace('_', ' ')} into Crucible (${fp.crucibleTotal} total).`);
            return true;
        }
    }

    // 9. Direct Roasting on Lit Firepit
    if (fp.state === 'lit' && heldId && FIREPIT_ROASTS[heldId] && !fp.inputItem && !fp.hasCrucible) {
        if (window.AE.consumeItem) window.AE.consumeItem(player, heldId, 1, onInventoryChange);
        fp.inputItem = heldId;
        fp.cookTimer = 0;
        rebuildFirepitMesh(fp, engine);
        if (showToast) showToast(`Placed ${heldId.replace('_', ' ')} over the Firepit to roast!`);
        return true;
    }

    // 10. Boil safe drinking water with Waterskin
    if (fp.state === 'lit' && heldId === 'waterskin' && (player.waterskinCharges || 0) > 0) {
        player.waterskinCharges -= 1;
        if (window.AE.addItem) window.AE.addItem(player, 'boiled_water', 1, onInventoryChange);
        if (onInventoryChange) onInventoryChange();
        if (showToast) showToast('Boiled safe drinking water over the Firepit (zero sickness risk)!');
        return true;
    }

    if (showToast) {
        showToast(fp.state === 'lit'
            ? `Firepit burning at ${Math.round(fp.tempC)}°C (${Math.ceil(fp.fuelSec)}s fuel left).`
            : 'Load fuel and ignite with a Bow-Drill Firestarter, Flint & Steel, or Torch.');
    }
    return true;
}

function updateInWorldFirepits(dt, world, engine, particles, showToast) {
    if (!world || !Array.isArray(world.firepits)) return;
    const ambientTemp = typeof world.ambientTemp === 'number' ? world.ambientTemp : 14;
    const isRaining = Boolean(world.weather && world.weather.precip > 0);
    const nowSec = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;

    for (const fp of world.firepits) {
        if (!fp) continue;
        if (fp.state === 'lit') {
            // Rain extinguishes unroofed firepits!
            if (isRaining && !isFirepitSheltered(world, fp)) {
                fp.tempC = Math.max(ambientTemp, fp.tempC - 95 * dt);
                fp.fuelSec = Math.max(0, fp.fuelSec - 4.0 * dt);
                if (particles && particles.spawnAmbientMote && Math.random() < dt * 4.0 && typeof THREE !== 'undefined') {
                    particles.spawnAmbientMote(new THREE.Vector3(fp.wx + 0.5, fp.wy + 0.35, fp.wz + 0.5), 0xdbeafe, 0.20, 0.9, 0.8);
                }
                if (fp.tempC < 120) {
                    fp.state = 'cold';
                    rebuildFirepitMesh(fp, engine);
                    if (showToast) showToast('Rain extinguished an unroofed Firepit! Build a roof overhead.');
                    continue;
                }
            }

            fp.fuelSec = Math.max(0, fp.fuelSec - dt);
            const targetT = fp.activeFuelMaxTempC || 700;
            fp.tempC = fp.tempC + (targetT - fp.tempC) * Math.min(1, dt * 0.22);

            // Flicker 3D flames & PointLight
            if (fp.mesh && fp.mesh.userData) {
                const fl = 0.88 + Math.sin(nowSec * 14 + fp.wx) * 0.14 + Math.cos(nowSec * 23 + fp.wz) * 0.08;
                if (fp.mesh.userData.flame) {
                    fp.mesh.userData.flame.scale.set(1.0, fl, 1.0);
                    fp.mesh.userData.flame.rotation.y = nowSec * 1.6;
                }
                if (fp.mesh.userData.light) {
                    fp.mesh.userData.light.intensity = 2.1 * fl;
                }
            }
            if (particles && particles.spawnAmbientMote && Math.random() < dt * 2.8 && typeof THREE !== 'undefined') {
                particles.spawnAmbientMote(new THREE.Vector3(fp.wx + 0.5, fp.wy + 0.55, fp.wz + 0.5), 0xf97316, 0.12, 1.1, 0.7);
            }

            // Direct roasting progress
            if (fp.inputItem && FIREPIT_ROASTS[fp.inputItem]) {
                const rec = FIREPIT_ROASTS[fp.inputItem];
                if (fp.tempC >= rec.minTempC) {
                    fp.cookTimer += dt;
                    if (fp.cookTimer >= rec.cookSec) {
                        fp.inputItem = null;
                        fp.cookTimer = 0;
                        fp.outputItem = rec.outId;
                        fp.outputQty = rec.outQty;
                        rebuildFirepitMesh(fp, engine);
                        if (showToast) showToast(`${rec.label} finished cooking on the Firepit!`);
                    }
                }
            }

            // Crucible metal melting progress (requires fuel temp >= meltTempC, e.g. Charcoal 1300°C for Copper 1084°C!)
            if (fp.hasCrucible && !fp.crucibleMolten) {
                const spec = getCrucibleMeltSpec(fp);
                if (spec && fp.tempC >= spec.meltTempC) {
                    fp.crucibleMeltTimer += dt;
                    if (fp.crucibleMeltTimer >= 12) {
                        fp.crucibleMolten = true;
                        fp.crucibleOutId = spec.outId;
                        fp.crucibleOutQty = spec.outQty;
                        rebuildFirepitMesh(fp, engine);
                        if (showToast) showToast(`${spec.label} melted in Crucible! Press E to pour ${spec.outQty}× ${spec.outId.replace('_', ' ')}.`);
                    }
                }
            }

            // Fuel exhausted -> transition to glowing embers
            if (fp.fuelSec <= 0) {
                fp.state = 'embers';
                fp.activeFuelMaxTempC = 600;
                rebuildFirepitMesh(fp, engine);
            }
        } else if (fp.state === 'embers') {
            const rainCool = (isRaining && !isFirepitSheltered(world, fp)) ? 95 : 14;
            fp.tempC = Math.max(ambientTemp, fp.tempC - rainCool * dt);
            if (fp.tempC <= ambientTemp + 40 || (isRaining && !isFirepitSheltered(world, fp) && fp.tempC < 180)) {
                fp.state = 'cold';
                rebuildFirepitMesh(fp, engine);
            }
        } else if (fp.tempC > ambientTemp) {
            fp.tempC = Math.max(ambientTemp, fp.tempC - 18 * dt);
        }
    }
}

    Object.assign(window.AE, {
        FIREPIT_FUELS, FIREPIT_ROASTS, CRUCIBLE_NUGGET_METAL,
        isFirepitSheltered, rebuildFirepitMesh, placeFirepitTinder,
        getCrucibleMeltSpec, getNearbyFirepitPrompt, interactInWorldFirepit, updateInWorldFirepits
    });
})();
