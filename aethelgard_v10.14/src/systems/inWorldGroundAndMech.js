// Module: src/systems/inWorldGroundAndMech.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.5 — Vintage Story In-World Ground Storage & Physical
// Mechanical Power (4-Sail Rotating Windmill, Manual/Wind-Driven Stone Quern,
// & Reciprocating Helve Hammer) — 100% 3D In-World (Zero 2D Modal UI!)
// ============================================================================

const GROUND_STACKABLE = {
    firewood:         { max: 16, label: 'Firewood Pile' },
    copper_ingot:     { max: 16, label: 'Copper Ingot Stack' },
    bronze_ingot:     { max: 16, label: 'Bronze Ingot Stack' },
    tin_bronze_ingot: { max: 16, label: 'Tin Bronze Stack' },
    iron_ingot:       { max: 16, label: 'Iron Ingot Stack' },
    steel_ingot:      { max: 16, label: 'Steel Ingot Stack' },
    clay_crock:       { max: 4,  label: 'Clay Crock Cluster' },
    crock:            { max: 4,  label: 'Clay Crock Cluster' },
    filled_crock:     { max: 4,  label: 'Filled Crock Cluster' },
    clay_bowl:        { max: 4,  label: 'Clay Bowl Cluster' }
};

const QUERN_RECIPES = {
    limestone: { outId: 'lime',  outQty: 2, workRequired: 5 },
    grain:     { outId: 'flour', outQty: 2, workRequired: 4 }
};

const HELVE_RECIPES = {
    iron_bloom:    { outId: 'iron_ingot',  outQty: 1, strikesRequired: 8 },
    blister_steel: { outId: 'steel_ingot', outQty: 1, strikesRequired: 10 }
};

// ----------------------------------------------------------------------------
// MESH REBUILDERS
// ----------------------------------------------------------------------------
function rebuildGroundPileMesh(pile, engine) {
    if (!pile || !engine || !engine.propsGroup || typeof THREE === 'undefined') return;
    if (pile.mesh) {
        engine.propsGroup.remove(pile.mesh);
        if (window.AE.disposeVoxelGroup) window.AE.disposeVoxelGroup(pile.mesh);
    }
    if (!window.AE.buildVoxelGroundPileMesh) return;
    const m = window.AE.buildVoxelGroundPileMesh(pile);
    m.position.set(pile.wx + 0.5, pile.wy, pile.wz + 0.5);
    engine.propsGroup.add(m);
    pile.mesh = m;
}

function rebuildQuernMesh(quern, engine) {
    if (!quern || !engine || !engine.propsGroup || typeof THREE === 'undefined') return;
    if (quern.mesh) {
        engine.propsGroup.remove(quern.mesh);
        if (window.AE.disposeVoxelGroup) window.AE.disposeVoxelGroup(quern.mesh);
    }
    if (!window.AE.buildVoxelQuernMesh) return;
    const m = window.AE.buildVoxelQuernMesh(quern);
    m.position.set(quern.wx + 0.5, quern.wy, quern.wz + 0.5);
    engine.propsGroup.add(m);
    quern.mesh = m;
}

function rebuildWindmillMesh(windmill, engine) {
    if (!windmill || !engine || !engine.propsGroup || typeof THREE === 'undefined') return;
    if (windmill.mesh) {
        engine.propsGroup.remove(windmill.mesh);
        if (window.AE.disposeVoxelGroup) window.AE.disposeVoxelGroup(windmill.mesh);
    }
    if (!window.AE.buildVoxelWindmillMesh) return;
    const m = window.AE.buildVoxelWindmillMesh(windmill);
    m.position.set(windmill.wx + 0.5, windmill.wy, windmill.wz + 0.5);
    engine.propsGroup.add(m);
    windmill.mesh = m;
}

function rebuildHelveHammerMesh(helve, engine) {
    if (!helve || !engine || !engine.propsGroup || typeof THREE === 'undefined') return;
    if (helve.mesh) {
        engine.propsGroup.remove(helve.mesh);
        if (window.AE.disposeVoxelGroup) window.AE.disposeVoxelGroup(helve.mesh);
    }
    if (!window.AE.buildVoxelHelveHammerMesh) return;
    const m = window.AE.buildVoxelHelveHammerMesh(helve);
    m.position.set(helve.wx + 0.5, helve.wy, helve.wz + 0.5);
    engine.propsGroup.add(m);
    helve.mesh = m;
}

// ----------------------------------------------------------------------------
// PLACEMENT HELPERS
// ----------------------------------------------------------------------------
function placeGroundStorageItem(player, world, engine, onInventoryChange, showToast) {
    if (!player || !world) return false;
    const sel = player.inventory && player.inventory[player.selectedSlot];
    if (!sel || !GROUND_STACKABLE[sel.id]) {
        if (showToast) showToast('Hold Firewood, Metal Ingots, Clay Crocks, or Bowls to stack on the ground.');
        return false;
    }
    if (!Array.isArray(world.groundPiles)) world.groundPiles = [];
    const cfg = GROUND_STACKABLE[sel.id];
    const fwdX = Math.sin(player.facing || 0);
    const fwdZ = Math.cos(player.facing || 0);
    const wx = Math.floor(player.pos.x + fwdX * 1.4);
    const wz = Math.floor(player.pos.z + fwdZ * 1.4);
    const wy = Math.floor(player.pos.y);

    // Stack onto existing pile of same item if right there
    const existing = world.groundPiles.find(p => p.wx === wx && p.wz === wz && Math.abs(p.wy - wy) <= 1 && p.itemId === sel.id && p.count < cfg.max);
    if (existing) {
        if (window.AE.consumeItem) window.AE.consumeItem(player, sel.id, 1, onInventoryChange);
        existing.count += 1;
        rebuildGroundPileMesh(existing, engine);
        if (showToast) showToast(`Stacked ${cfg.label} (${existing.count}/${cfg.max}).`);
        return true;
    }

    if (window.AE.consumeItem) window.AE.consumeItem(player, sel.id, 1, onInventoryChange);
    const pile = {
        id: `gp_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        wx, wy, wz,
        itemId: sel.id,
        count: 1,
        mesh: null
    };
    world.groundPiles.push(pile);
    rebuildGroundPileMesh(pile, engine);
    if (window.AE.soundEngine && window.AE.soundEngine.playBlockPlace) window.AE.soundEngine.playBlockPlace('wood');
    if (showToast) showToast(`Placed ${cfg.label} on ground (1/${cfg.max}). Press E to add or take.`);
    return true;
}

function placeInWorldQuern(player, world, engine, onInventoryChange, showToast) {
    if (!player || !world) return false;
    if (!Array.isArray(world.querns)) world.querns = [];
    const fwdX = Math.sin(player.facing || 0);
    const fwdZ = Math.cos(player.facing || 0);
    const wx = Math.floor(player.pos.x + fwdX * 1.5);
    const wz = Math.floor(player.pos.z + fwdZ * 1.5);
    const wy = Math.floor(player.pos.y);

    if (window.AE.consumeItem) window.AE.consumeItem(player, 'quern', 1, onInventoryChange);
    const quern = {
        id: `qrn_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        wx, wy, wz,
        inputId: null,
        inputCount: 0,
        progress: 0,
        outputId: null,
        outputCount: 0,
        angle: 0,
        mesh: null
    };
    world.querns.push(quern);
    rebuildQuernMesh(quern, engine);
    if (window.AE.soundEngine && window.AE.soundEngine.playBlockPlace) window.AE.soundEngine.playBlockPlace('stone');
    if (showToast) showToast('Placed Stone Quern! Load Limestone (-> Lime) or Grain (-> Flour), then crank with E or power via Windmill.');
    return true;
}

function placeInWorldWindmill(player, world, engine, onInventoryChange, showToast) {
    if (!player || !world) return false;
    if (!Array.isArray(world.windmills)) world.windmills = [];
    const fwdX = Math.sin(player.facing || 0);
    const fwdZ = Math.cos(player.facing || 0);
    const wx = Math.floor(player.pos.x + fwdX * 2.2);
    const wz = Math.floor(player.pos.z + fwdZ * 2.2);
    const wy = Math.floor(player.pos.y);

    if (window.AE.consumeItem) window.AE.consumeItem(player, 'windmill_rotor', 1, onInventoryChange);
    const wm = {
        id: `wm_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        wx, wy, wz,
        sailSets: 4,
        angle: 0,
        currentPowerKN: 0,
        mesh: null
    };
    world.windmills.push(wm);
    rebuildWindmillMesh(wm, engine);
    if (window.AE.soundEngine && window.AE.soundEngine.playBlockPlace) window.AE.soundEngine.playBlockPlace('wood');
    if (showToast) showToast('Built 4-Sail Windmill! Automatically powers Querns & Helve Hammers within 12 blocks.');
    return true;
}

function placeInWorldHelveHammer(player, world, engine, onInventoryChange, showToast) {
    if (!player || !world) return false;
    if (!Array.isArray(world.helveHammers)) world.helveHammers = [];
    const fwdX = Math.sin(player.facing || 0);
    const fwdZ = Math.cos(player.facing || 0);
    const wx = Math.floor(player.pos.x + fwdX * 1.8);
    const wz = Math.floor(player.pos.z + fwdZ * 1.8);
    const wy = Math.floor(player.pos.y);

    if (window.AE.consumeItem) window.AE.consumeItem(player, 'helve_hammer', 1, onInventoryChange);
    const hh = {
        id: `hh_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        wx, wy, wz,
        inputItem: null,
        strikes: 0,
        strikesRequired: 8,
        outputId: null,
        outputCount: 0,
        phase: 0,
        mesh: null
    };
    world.helveHammers.push(hh);
    rebuildHelveHammerMesh(hh, engine);
    if (window.AE.soundEngine && window.AE.soundEngine.playBlockPlace) window.AE.soundEngine.playBlockPlace('wood');
    if (showToast) showToast('Placed Mechanical Helve Hammer! Load Iron Blooms or Blister Steel near a Windmill to auto-forge.');
    return true;
}

// ----------------------------------------------------------------------------
// MECHANICAL POWER COUPLING (uses mechPower.js computeWindmillPower!)
// ----------------------------------------------------------------------------
function getNearbyWindmillPower(world, wx, wz, radius = 12.5) {
    if (!world || !Array.isArray(world.windmills)) return 0;
    let total = 0;
    for (const wm of world.windmills) {
        if (Math.hypot(wm.wx - wx, wm.wz - wz) <= radius) {
            total += wm.currentPowerKN || 0;
        }
    }
    return total;
}

// ----------------------------------------------------------------------------
// CONTEXT PROMPTS & INTERACTIONS
// ----------------------------------------------------------------------------
function getNearbyGroundOrMechPrompt(player, world) {
    if (!player || !world) return null;
    const sel = player.inventory && player.inventory[player.selectedSlot];
    const heldId = sel ? sel.id : null;

    // 1. Stone Querns
    if (Array.isArray(world.querns)) {
        for (const q of world.querns) {
            if (Math.hypot(player.pos.x - (q.wx + 0.5), player.pos.z - (q.wz + 0.5)) > 3.0) continue;
            const wmPow = getNearbyWindmillPower(world, q.wx, q.wz);
            const powTag = wmPow > 0 ? ` [Wind ${wmPow.toFixed(0)}kN]` : ' [Manual]';
            if (q.outputCount > 0) {
                return { type: 'v10_quern', obj: q, label: `Collect ${q.outputCount}× ${q.outputId}${powTag}` };
            }
            if (heldId && QUERN_RECIPES[heldId] && (!q.inputId || q.inputId === heldId)) {
                return { type: 'v10_quern', obj: q, label: `Load ${heldId} into Quern (${q.inputCount} queued)${powTag}` };
            }
            if (q.inputCount > 0) {
                return { type: 'v10_quern', obj: q, label: `Turn Stone Quern (${q.inputCount}× ${q.inputId})${powTag}` };
            }
            return { type: 'v10_quern', obj: q, label: `Stone Quern${powTag} — Hold Limestone or Grain` };
        }
    }

    // 2. Mechanical Helve Hammers
    if (Array.isArray(world.helveHammers)) {
        for (const h of world.helveHammers) {
            if (Math.hypot(player.pos.x - (h.wx + 0.5), player.pos.z - (h.wz + 0.5)) > 3.2) continue;
            const wmPow = getNearbyWindmillPower(world, h.wx, h.wz);
            if (h.outputCount > 0) {
                return { type: 'v10_helve', obj: h, label: `Collect Forged ${h.outputCount}× ${h.outputId.replace('_', ' ')}` };
            }
            if (heldId && HELVE_RECIPES[heldId] && !h.inputItem) {
                return { type: 'v10_helve', obj: h, label: `Load ${heldId.replace('_', ' ')} onto Helve Anvil` };
            }
            if (h.inputItem) {
                const status = wmPow > 0 ? `Auto-Forging (${h.strikes}/${h.strikesRequired}, ${wmPow.toFixed(0)}kN)` : 'Needs Windmill within 12m!';
                return { type: 'v10_helve', obj: h, label: `Helve Hammer: ${status}` };
            }
            return { type: 'v10_helve', obj: h, label: `Helve Hammer (${wmPow > 0 ? wmPow.toFixed(0) + 'kN Wind' : 'No Windmill'}) — Load Iron Bloom` };
        }
    }

    // 3. Windmills (inspect status)
    if (Array.isArray(world.windmills)) {
        for (const wm of world.windmills) {
            if (Math.hypot(player.pos.x - (wm.wx + 0.5), player.pos.z - (wm.wz + 0.5)) > 3.2) continue;
            return { type: 'v10_windmill', obj: wm, label: `Windmill (${wm.sailSets} Sails · ${(wm.currentPowerKN || 0).toFixed(1)} kN Power)` };
        }
    }

    // 4. Ground Storage Piles
    if (Array.isArray(world.groundPiles)) {
        for (const p of world.groundPiles) {
            if (Math.hypot(player.pos.x - (p.wx + 0.5), player.pos.z - (p.wz + 0.5)) > 2.6) continue;
            const cfg = GROUND_STACKABLE[p.itemId] || { max: 16, label: p.itemId };
            if (heldId === p.itemId && p.count < cfg.max) {
                return { type: 'v10_ground_pile', obj: p, label: `Add to ${cfg.label} (${p.count}/${cfg.max})` };
            }
            return { type: 'v10_ground_pile', obj: p, label: `Take from ${cfg.label} (${p.count}/${cfg.max})` };
        }
    }
    return null;
}

function interactGroundOrMech(ctx, player, world, engine, particles, onInventoryChange, showToast) {
    if (!ctx || !player) return false;
    const sel = player.inventory && player.inventory[player.selectedSlot];
    const heldId = sel ? sel.id : null;

    if (ctx.type === 'v10_quern') {
        const q = ctx.obj;
        if (q.outputCount > 0 && q.outputId) {
            const outId = q.outputId;
            const outQty = q.outputCount;
            q.outputId = null;
            q.outputCount = 0;
            if (window.AE.addItem) window.AE.addItem(player, outId, outQty, onInventoryChange);
            rebuildQuernMesh(q, engine);
            if (showToast) showToast(`Collected ${outQty}× ${outId} from Stone Quern!`);
            return true;
        }
        if (heldId && QUERN_RECIPES[heldId] && (!q.inputId || q.inputId === heldId)) {
            if (window.AE.consumeItem) window.AE.consumeItem(player, heldId, 1, onInventoryChange);
            q.inputId = heldId;
            q.inputCount += 1;
            if (showToast) showToast(`Loaded ${heldId} into Quern (${q.inputCount} queued). Press E to crank or power with a Windmill.`);
            return true;
        }
        if (q.inputCount > 0 && q.inputId && QUERN_RECIPES[q.inputId]) {
            const rec = QUERN_RECIPES[q.inputId];
            q.progress += 1.5;
            q.angle += 0.95;
            if (q.mesh && q.mesh.userData && q.mesh.userData.runner) {
                q.mesh.userData.runner.rotation.y = q.angle;
            }
            if (particles && particles.spawnBurst && typeof THREE !== 'undefined') {
                particles.spawnBurst(new THREE.Vector3(q.wx + 0.5, q.wy + 0.45, q.wz + 0.5), q.inputId === 'limestone' ? 0xe5e7eb : 0xf3e8c8, 4);
            }
            if (window.AE.soundEngine && window.AE.soundEngine.playTone) window.AE.soundEngine.playTone(135, 0.12, 'sawtooth', 0.04);
            if (q.progress >= rec.workRequired) {
                q.progress = 0;
                q.inputCount -= 1;
                if (q.inputCount <= 0) q.inputId = null;
                q.outputId = rec.outId;
                q.outputCount = (q.outputCount || 0) + rec.outQty;
                rebuildQuernMesh(q, engine);
                if (showToast) showToast(`Ground ${rec.outQty}× ${rec.outId}! Press E to collect.`);
            }
            return true;
        }
        if (showToast) showToast('Hold Limestone (-> Lime) or Grain (-> Flour) to load the Stone Quern.');
        return true;
    }

    if (ctx.type === 'v10_helve') {
        const h = ctx.obj;
        if (h.outputCount > 0 && h.outputId) {
            const outId = h.outputId;
            const outQty = h.outputCount;
            h.outputId = null;
            h.outputCount = 0;
            if (window.AE.addItem) window.AE.addItem(player, outId, outQty, onInventoryChange);
            rebuildHelveHammerMesh(h, engine);
            if (showToast) showToast(`Collected ${outQty}× ${outId.replace('_', ' ')} from Helve Hammer!`);
            return true;
        }
        if (heldId && HELVE_RECIPES[heldId] && !h.inputItem) {
            if (window.AE.consumeItem) window.AE.consumeItem(player, heldId, 1, onInventoryChange);
            h.inputItem = heldId;
            h.strikes = 0;
            h.strikesRequired = HELVE_RECIPES[heldId].strikesRequired;
            rebuildHelveHammerMesh(h, engine);
            if (showToast) showToast(`Placed ${heldId.replace('_', ' ')} on Helve Hammer anvil!`);
            return true;
        }
        const wmPow = getNearbyWindmillPower(world, h.wx, h.wz);
        if (showToast) showToast(wmPow > 0 ? `Helve Hammer running at ${wmPow.toFixed(1)} kN wind power.` : 'Build a Windmill within 12 blocks to power this Helve Hammer!');
        return true;
    }

    if (ctx.type === 'v10_windmill') {
        const wm = ctx.obj;
        if (showToast) showToast(`Windmill (${wm.sailSets} sails): generating ${(wm.currentPowerKN || 0).toFixed(1)} kN mechanical torque.`);
        return true;
    }

    if (ctx.type === 'v10_ground_pile') {
        const p = ctx.obj;
        const cfg = GROUND_STACKABLE[p.itemId] || { max: 16, label: p.itemId };
        if (heldId === p.itemId && p.count < cfg.max) {
            if (window.AE.consumeItem) window.AE.consumeItem(player, heldId, 1, onInventoryChange);
            p.count += 1;
            rebuildGroundPileMesh(p, engine);
            if (showToast) showToast(`Added to ${cfg.label} (${p.count}/${cfg.max}).`);
            return true;
        }
        p.count -= 1;
        if (window.AE.addItem) window.AE.addItem(player, p.itemId, 1, onInventoryChange);
        if (p.count <= 0) {
            if (p.mesh && engine && engine.propsGroup) {
                engine.propsGroup.remove(p.mesh);
                if (window.AE.disposeVoxelGroup) window.AE.disposeVoxelGroup(p.mesh);
            }
            const idx = world.groundPiles.indexOf(p);
            if (idx >= 0) world.groundPiles.splice(idx, 1);
        } else {
            rebuildGroundPileMesh(p, engine);
        }
        if (showToast) showToast(`Picked up 1× ${p.itemId.replace('_', ' ')} from ground stack.`);
        return true;
    }

    return false;
}

// ----------------------------------------------------------------------------
// PER-FRAME TICK (animates 3D Windmills, automated Querns & Helve Hammers)
// ----------------------------------------------------------------------------
function updateInWorldMechPower(dt, world, engine, particles, showToast) {
    if (!world) return;
    const windSpeed = typeof world.windSpeed === 'number' ? world.windSpeed : 8;
    const windNorm = Math.max(0.25, Math.min(1.5, windSpeed / 14));

    if (Array.isArray(world.windmills)) {
        for (const wm of world.windmills) {
            const pwr = window.AE.computeWindmillPower
                ? window.AE.computeWindmillPower(wm.wy || 36, wm.sailSets || 4, false, windNorm)
                : ((wm.sailSets || 4) * 18 * windNorm);
            wm.currentPowerKN = typeof pwr === 'number' ? pwr : ((pwr && typeof pwr.torqueKN === 'number') ? pwr.torqueKN : 40);
            wm.angle = (wm.angle || 0) + dt * (0.6 + wm.currentPowerKN * 0.025);
            if (wm.mesh && wm.mesh.userData && wm.mesh.userData.rotor) {
                wm.mesh.userData.rotor.rotation.z = -wm.angle;
            }
        }
    }

    if (Array.isArray(world.querns)) {
        for (const q of world.querns) {
            const wmPow = getNearbyWindmillPower(world, q.wx, q.wz);
            if (wmPow > 0 && q.inputCount > 0 && q.inputId && QUERN_RECIPES[q.inputId]) {
                const rec = QUERN_RECIPES[q.inputId];
                const speed = Math.max(0.4, Math.min(2.8, wmPow / 30));
                q.angle = (q.angle || 0) + dt * speed * 2.4;
                if (q.mesh && q.mesh.userData && q.mesh.userData.runner) {
                    q.mesh.userData.runner.rotation.y = q.angle;
                }
                q.progress += dt * speed;
                if (q.progress >= rec.workRequired) {
                    q.progress = 0;
                    q.inputCount -= 1;
                    if (q.inputCount <= 0) q.inputId = null;
                    q.outputId = rec.outId;
                    q.outputCount = (q.outputCount || 0) + rec.outQty;
                    rebuildQuernMesh(q, engine);
                    if (showToast) showToast(`Wind-powered Quern finished grinding ${rec.outQty}× ${rec.outId}!`);
                }
            }
        }
    }

    if (Array.isArray(world.helveHammers)) {
        for (const h of world.helveHammers) {
            const wmPow = getNearbyWindmillPower(world, h.wx, h.wz);
            if (wmPow > 0 && h.inputItem && HELVE_RECIPES[h.inputItem]) {
                const rec = HELVE_RECIPES[h.inputItem];
                const prevPhase = h.phase || 0;
                const cycleSpeed = Math.max(0.8, Math.min(3.0, wmPow / 28));
                h.phase = prevPhase + dt * cycleSpeed;
                // Animate reciprocating wooden hammer beam
                if (h.mesh && h.mesh.userData && h.mesh.userData.armPivot) {
                    const lift = Math.max(0, Math.sin(h.phase * Math.PI * 2));
                    h.mesh.userData.armPivot.rotation.z = lift * 0.42;
                }
                if (Math.floor(h.phase) > Math.floor(prevPhase)) {
                    h.strikes += 1;
                    if (particles && particles.spawnBurst && typeof THREE !== 'undefined') {
                        particles.spawnBurst(new THREE.Vector3(h.wx + 1.1, h.wy + 0.65, h.wz + 0.5), 0xf97316, 6);
                    }
                    if (h.strikes >= rec.strikesRequired) {
                        h.inputItem = null;
                        h.strikes = 0;
                        h.outputId = rec.outId;
                        h.outputCount = (h.outputCount || 0) + rec.outQty;
                        rebuildHelveHammerMesh(h, engine);
                        if (showToast) showToast(`Helve Hammer forged ${rec.outQty}× ${rec.outId.replace('_', ' ')}!`);
                    }
                }
            }
        }
    }
}

    Object.assign(window.AE, {
        GROUND_STACKABLE, QUERN_RECIPES, HELVE_RECIPES,
        rebuildGroundPileMesh, rebuildQuernMesh, rebuildWindmillMesh, rebuildHelveHammerMesh,
        placeGroundStorageItem, placeInWorldQuern, placeInWorldWindmill, placeInWorldHelveHammer,
        getNearbyWindmillPower, getNearbyGroundOrMechPrompt, interactGroundOrMech, updateInWorldMechPower
    });
})();
