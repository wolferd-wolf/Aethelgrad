// Module: src/systems/inWorldKilnsAndPits.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.2 — Authentic Vintage Story In-World 1x1 Dig-and-Layer
// Pit Kilns (Pottery -> Dry Grass -> Sticks -> Fuel -> Ignite -> Harvest)
// & In-World Buried Charcoal Pits (Stack Firewood -> Ignite -> 30s Seal -> Mine)
// ============================================================================

const LOG_IDS = ['oak_log', 'pine_log', 'birch_log', 'ancient_log', 'redwood_log', 'jungle_log', 'swamp_log', 'acacia_log'];

function isFlammableBlockId(id) {
    const B = window.AE.BLOCK || {};
    return id === B.PEAT || id === B.PLANKS || id === B.OAK_LOG || id === B.PINE_LOG ||
           id === B.BIRCH_LOG || id === B.ANCIENT_LOG || id === B.OAK_PLANKS || id === B.PINE_PLANKS ||
           id === B.BIRCH_PLANKS || id === B.ANCIENT_PLANKS || id === B.FIREWOOD_PILE;
}

function invQty(player, id) {
    if (!player || !Array.isArray(player.inventory)) return 0;
    return player.inventory.reduce((s, it) => s + (it && it.id === id ? (it.count || 0) : 0), 0);
}

function takeOneOf(player, ids, qty, onInventoryChange) {
    for (const id of ids) {
        if (invQty(player, id) >= qty) {
            if (window.AE.consumeItem) window.AE.consumeItem(player, id, qty, onInventoryChange);
            return id;
        }
    }
    return null;
}

function rebuildPitKilnMesh(kiln, engine) {
    if (!kiln || !engine || !engine.propsGroup || typeof THREE === 'undefined') return;
    if (kiln.mesh) {
        engine.propsGroup.remove(kiln.mesh);
        kiln.mesh.traverse(o => {
            if (o.geometry) o.geometry.dispose();
            if (o.material) o.material.dispose();
        });
    }
    const g = new THREE.Group();
    const mat = (c, rough = 0.85, em = 0x000000, emInt = 0.7) =>
        new THREE.MeshStandardMaterial({ color: c, roughness: rough, emissive: em, emissiveIntensity: em ? emInt : 0 });

    // 1. Raw or Fired Pottery sitting at the bottom of the 1x1 pit
    const potColor = kiln.state === 'fired' ? 0x5c3629 : 0xa85a40;
    const pot = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.24, 0.19) * 1.72), 0.36, (Math.max(0.24, 0.19) * 1.72)), mat(potColor, 0.8));
    pot.position.set(0, 0.19, 0);
    pot.castShadow = true;
    g.add(pot);

    // 2. Dry Grass / Straw Layer (grows vertically 0..10)
    if (kiln.grassAdded > 0 && kiln.state !== 'fired') {
        const h = 0.08 + (kiln.grassAdded / kiln.grassNeeded) * 0.28;
        const grass = new THREE.Mesh(new THREE.BoxGeometry(0.92, h, 0.92), mat(0xc2a95b, 0.95));
        grass.position.set(0, h * 0.5 + 0.02, 0);
        g.add(grass);
    }

    // 3. Crisscrossed Sticks Layer (0..8)
    if (kiln.sticksAdded > 0 && kiln.state !== 'fired') {
        const stickMat = mat(0x6b4a2b, 0.9);
        const count = Math.min(4, Math.ceil(kiln.sticksAdded / 2));
        for (let i = 0; i < count; i++) {
            const st = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.08), stickMat);
            st.position.set(0, 0.42 + (i % 2) * 0.06, -0.28 + i * 0.18);
            st.rotation.y = (i % 2) * 1.45;
            g.add(st);
        }
    }

    // 4. Fuel Layer (Firewood logs / Charcoal / Peat) on top
    if (kiln.fuelAdded > 0 && kiln.state !== 'fired') {
        const isDark = kiln.fuelId === 'charcoal' || kiln.fuelId === 'coal';
        const fColor = isDark ? 0x22252a : (kiln.fuelId === 'peat' ? 0x4a3b2c : 0x5c3d24);
        const fMat = mat(fColor, 0.9);
        const rows = Math.min(4, kiln.fuelAdded);
        for (let i = 0; i < rows; i++) {
            const log = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.16, 0.18), fMat);
            log.position.set(0, 0.62, -0.32 + i * 0.21);
            g.add(log);
        }
    }

    // 5. Lit Roaring Fire & Glowing Embers!
    if (kiln.state === 'lit') {
        const glow = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.22, 0.86), mat(0xea580c, 0.4, 0xf97316, 1.1));
        glow.position.set(0, 0.72, 0);
        const flame = new THREE.Mesh(new THREE.BoxGeometry(((0.36) * 1.55), 0.68, ((0.36) * 1.55)), mat(0xfacc15, 0.2, 0xf59e0b, 1.3));
        flame.position.set(0, 1.05, 0);
        g.add(glow, flame);
    }

    g.position.set(kiln.wx + 0.5, kiln.wy, kiln.wz + 0.5);
    engine.propsGroup.add(g);
    kiln.mesh = g;
}

function startInWorldPitKiln(rawItemId, player, world, engine, raycaster, pointer, onInventoryChange, showToast) {
    if (!window.AE.CLAY_RECIPES || !window.AE.CLAY_RECIPES[rawItemId]) return false;
    if (invQty(player, rawItemId) < 1) {
        if (showToast) showToast(`You need at least 1× ${rawItemId.replace(/_/g, ' ')} to place in a Pit Kiln.`);
        return false;
    }

    const B = window.AE.BLOCK || {};
    const px = Math.floor(player.pos.x);
    const pz = Math.floor(player.pos.z);
    let wx = px + Math.round(Math.sin(player.facing || 0) * 1.5);
    let wz = pz + Math.round(Math.cos(player.facing || 0) * 1.5);
    if (wx === px && wz === pz) { wx = px + 1; wz = pz; }

    // If player targeted a dug 1x1 hole or ground block, use it (not player's own tile)
    if (window.AE.getTargetedBlock && raycaster && pointer && engine) {
        const hit = window.AE.getTargetedBlock(player, world, engine, raycaster, pointer);
        if (hit && !(hit.x === px && hit.z === pz) && Math.hypot(hit.x + 0.5 - player.pos.x, hit.z + 0.5 - player.pos.z) <= 4.5) {
            wx = hit.x;
            wz = hit.z;
        }
    }

    let surfY = Math.floor(player.pos.y);
    if (window.AE.getColumnSurfaceY) {
        const sy = window.AE.getColumnSurfaceY(world, wx, wz);
        if (typeof sy === 'number') surfY = sy;
    }
    // Dig a true 1x1 recessed pit at (wx, surfY - 1, wz) if not already dug!
    const pitY = surfY - 1;
    if (window.AE.getVoxel && window.AE.setVoxel) {
        const curBlock = window.AE.getVoxel(world, wx, pitY, wz);
        if (curBlock !== B.AIR && curBlock !== B.BEDROCK) {
            window.AE.setVoxel(world, wx, pitY, wz, B.AIR);
            if (window.AE.remeshChunkAndNeighbors) {
                const _cx = Math.floor(wx / 16), _cz = Math.floor(wz / 16); window.AE.remeshChunkAndNeighbors(_cx, _cz, wx - _cx * 16, wz - _cz * 16, world, engine);
            }
        }
        // Validate 4 side walls are non-flammable (warn & replace peat wall with packed dirt if dug into soil)
        const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
        for (const [dx, dz] of dirs) {
            const nb = window.AE.getVoxel(world, wx + dx, pitY, wz + dz);
            if (isFlammableBlockId(nb)) {
                window.AE.setVoxel(world, wx + dx, pitY, wz + dz, B.DIRT);
            }
        }
    }

    if (window.AE.consumeItem) window.AE.consumeItem(player, rawItemId, 1, onInventoryChange);
    const kiln = window.AE.createPitKiln(world, wx, pitY, wz, rawItemId, 'oak_log');
    kiln.inWorld = true;
    rebuildPitKilnMesh(kiln, engine);
    if (showToast) showToast(`Placed ${rawItemId.replace(/_/g, ' ')} in 1×1 Pit Kiln! Press E to layer Dry Grass/Fiber (0/10).`);
    return true;
}

function getNearbyPitKilnPrompt(player, world) {
    if (!player || !world || !Array.isArray(world.pitKilns)) return null;
    for (const k of world.pitKilns) {
        if (k.state === 'harvested') continue;
        const d = Math.hypot((k.wx + 0.5) - player.pos.x, (k.wz + 0.5) - player.pos.z);
        if (d < 3.0) {
            if (k.state === 'loading') {
                if (k.grassAdded < k.grassNeeded) return { type: 'pit_kiln_step', obj: k, label: `Add Dry Grass/Fiber to Pit Kiln (${k.grassAdded}/${k.grassNeeded})` };
                if (k.sticksAdded < k.sticksNeeded) return { type: 'pit_kiln_step', obj: k, label: `Add Sticks to Pit Kiln (${k.sticksAdded}/${k.sticksNeeded})` };
                if (k.fuelAdded < k.fuelNeeded) return { type: 'pit_kiln_step', obj: k, label: `Add Fuel (Logs/Coal/Charcoal) to Pit Kiln (${k.fuelAdded}/${k.fuelNeeded})` };
            }
            if (k.state === 'ready') return { type: 'pit_kiln_step', obj: k, label: `Ignite 1×1 Pit Kiln (${k.durationHours}h ${k.fuelId})` };
            if (k.state === 'lit') {
                const pct = Math.min(99, Math.round((k.elapsedHours / k.durationHours) * 100));
                return { type: 'pit_kiln_step', obj: k, label: `Pit Kiln Firing ${k.firedOutput.replace(/_/g, ' ')} (${pct}%)` };
            }
            if (k.state === 'fired') return { type: 'pit_kiln_step', obj: k, label: `Harvest Fired ${k.firedOutput.replace(/_/g, ' ')}!` };
        }
    }
    return null;
}

function interactInWorldPitKiln(kiln, player, world, engine, particles, onInventoryChange, spawnPopup, showToast) {
    if (!kiln) return false;
    if (kiln.state === 'loading') {
        if (kiln.grassAdded < kiln.grassNeeded) {
            const used = takeOneOf(player, ['dry_grass', 'fiber'], 2, onInventoryChange) || takeOneOf(player, ['dry_grass', 'fiber'], 1, onInventoryChange);
            if (!used) {
                if (showToast) showToast('Need Dry Grass or Plant Fiber (2 per layer) to pack the Pit Kiln!');
                return false;
            }
            kiln.grassAdded = Math.min(kiln.grassNeeded, kiln.grassAdded + 2);
            rebuildPitKilnMesh(kiln, engine);
            if (showToast) showToast(`Packed Dry Grass layer (${kiln.grassAdded}/${kiln.grassNeeded}).`);
            return true;
        }
        if (kiln.sticksAdded < kiln.sticksNeeded) {
            const used = takeOneOf(player, ['stick'], 4, onInventoryChange) || takeOneOf(player, ['stick'], 1, onInventoryChange);
            if (!used) {
                if (showToast) showToast('Need Sticks (4 per layer, 8 total) on top of the grass!');
                return false;
            }
            kiln.sticksAdded = Math.min(kiln.sticksNeeded, kiln.sticksAdded + 4);
            rebuildPitKilnMesh(kiln, engine);
            if (showToast) showToast(`Layered Sticks (${kiln.sticksAdded}/${kiln.sticksNeeded}).`);
            return true;
        }
        if (kiln.fuelAdded < kiln.fuelNeeded) {
            const used = takeOneOf(player, ['charcoal', 'coal', 'peat', ...LOG_IDS], 1, onInventoryChange);
            if (!used) {
                if (showToast) showToast('Need Fuel (Charcoal 10h, Coal 14h, Peat 16h, or Logs 20h) to top the Pit Kiln!');
                return false;
            }
            kiln.fuelId = used;
            const fDef = (window.AE.PIT_KILN_FUELS && window.AE.PIT_KILN_FUELS[used]) || { hours: 20 };
            kiln.durationHours = fDef.hours;
            kiln.fuelAdded++;
            if (kiln.fuelAdded >= kiln.fuelNeeded) kiln.state = 'ready';
            rebuildPitKilnMesh(kiln, engine);
            if (showToast) showToast(kiln.state === 'ready' ? `Pit Kiln loaded (${fDef.hours}h)! Press E to Ignite.` : `Added ${used.replace(/_/g, ' ')} (${kiln.fuelAdded}/${kiln.fuelNeeded}).`);
            return true;
        }
    }
    if (kiln.state === 'ready') {
        window.AE.ignitePitKiln(kiln);
        rebuildPitKilnMesh(kiln, engine);
        if (particles) particles.spawnBurst(new THREE.Vector3(kiln.wx + 0.5, kiln.wy + 0.9, kiln.wz + 0.5), 0xf97316, 14, { gravity: -0.5, upVel: 1.8, spread: 0.7 });
        if (window.AE.soundEngine && window.AE.soundEngine.playTone) window.AE.soundEngine.playTone(180, 0.25, 'sawtooth', 0.08);
        if (showToast) showToast(`Pit Kiln ignited (${kiln.durationHours}h)! Keep covered with a roof ≥2 blocks above from rain.`);
        return true;
    }
    if (kiln.state === 'lit') {
        const pct = Math.min(99, Math.round((kiln.elapsedHours / kiln.durationHours) * 100));
        if (showToast) showToast(`Pit Kiln firing ${kiln.firedOutput.replace(/_/g, ' ')}: ${pct}% (${(kiln.durationHours - kiln.elapsedHours).toFixed(1)}h left).`);
        return true;
    }
    if (kiln.state === 'fired') {
        if (window.AE.addItem) window.AE.addItem(player, kiln.firedOutput, 1, onInventoryChange);
        if (spawnPopup) spawnPopup(new THREE.Vector3(kiln.wx + 0.5, kiln.wy + 1.0, kiln.wz + 0.5), `+1 ${kiln.firedOutput.replace(/_/g, ' ')}`, 'loot');
        if (kiln.mesh && engine && engine.propsGroup) engine.propsGroup.remove(kiln.mesh);
        kiln.state = 'harvested';
        const idx = world.pitKilns.indexOf(kiln);
        if (idx >= 0) world.pitKilns.splice(idx, 1);
        if (showToast) showToast(`Harvested fired ${kiln.firedOutput.replace(/_/g, ' ')} from the Pit Kiln!`);
        return true;
    }
    return false;
}

// ============================================================================
// IN-WORLD CHARCOAL PIT: Shift+RMB with Logs -> Stacks Real FIREWOOD_PILE Voxel
// ============================================================================
function stackInWorldFirewoodPit(logId, player, world, engine, raycaster, pointer, onInventoryChange, showToast) {
    if (invQty(player, logId) < 2) {
        if (showToast) showToast(`Need at least 2× ${logId.replace(/_/g, ' ')} to stack a Firewood Pile.`);
        return false;
    }
    const B = window.AE.BLOCK || {};
    const px = Math.floor(player.pos.x);
    const pz = Math.floor(player.pos.z);
    let wx = px + Math.round(Math.sin(player.facing || 0) * 1.6);
    let wz = pz + Math.round(Math.cos(player.facing || 0) * 1.6);
    if (wx === px && wz === pz) { wx = px + 1; wz = pz; }

    if (window.AE.getTargetedBlock && raycaster && pointer && engine) {
        const hit = window.AE.getTargetedBlock(player, world, engine, raycaster, pointer);
        if (hit && !(hit.x === px && hit.z === pz) && Math.hypot(hit.x + 0.5 - player.pos.x, hit.z + 0.5 - player.pos.z) <= 4.5) {
            wx = hit.x;
            wz = hit.z;
        }
    }
    let surfY = Math.floor(player.pos.y);
    if (window.AE.getColumnSurfaceY) {
        const sy = window.AE.getColumnSurfaceY(world, wx, wz);
        if (typeof sy === 'number') surfY = sy;
    }
    const pitY = surfY - 1;
    if (window.AE.setVoxel && B.FIREWOOD_PILE) {
        window.AE.consumeItem(player, logId, 2, onInventoryChange);
        window.AE.setVoxel(world, wx, pitY, wz, B.FIREWOOD_PILE);
        if (window.AE.remeshChunkAndNeighbors) {
            const _cx = Math.floor(wx / 16), _cz = Math.floor(wz / 16); window.AE.remeshChunkAndNeighbors(_cx, _cz, wx - _cx * 16, wz - _cz * 16, world, engine);
        }
        if (window.AE.soundEngine && window.AE.soundEngine.playBlockPlace) window.AE.soundEngine.playBlockPlace('wood');
        if (showToast) showToast('Stacked Firewood Pile in pit! Press E to ignite, then cover top with Dirt/Stone (R) within 30s!');
        return { ok: true, wx, wy: pitY, wz };
    }
    return false;
}

// Live Floating Charcoal Pit Countdown Banner (updates every frame when a voxel charcoal pit is active!)
function updateCharcoalPitStatusHUD(world, player) {
    let banner = document.getElementById('vs-cpit-hud');
    const active = world && Array.isArray(world.charcoalPits)
        ? world.charcoalPits.find(p => Array.isArray(p.blocks) && p.blocks.length > 0)
        : null;
    if (!active) {
        if (banner) banner.classList.add('hidden');
        return;
    }
    if (!banner) {
        banner = document.createElement('div');
        banner.id = 'vs-cpit-hud';
        banner.className = 'vs-cpit-hud';
        document.body.appendChild(banner);
    }
    banner.classList.remove('hidden');
    const isSealedNow = Boolean(active.sealed || (window.AE.isFirewoodPitSealed && window.AE.isFirewoodPitSealed(world, active.blocks)));
    if (isSealedNow) {
        banner.className = 'vs-cpit-hud sealed';
        banner.innerHTML = `<strong>Charcoal Pit SEALED</strong> (${active.blocks.length} pile${active.blocks.length > 1 ? 's' : ''}) · Dark smoke rising · ${Math.ceil(active.burnTimer || 0)}s left`;
    } else {
        banner.className = 'vs-cpit-hud unsealed';
        banner.innerHTML = `<strong>Charcoal Pit UNSEALED!</strong> Cover top opening with Dirt/Stone (R) in <strong>${Math.ceil(active.sealTimer || 0)}s</strong>!`;
    }
}

    Object.assign(window.AE, {
        startInWorldPitKiln,
        getNearbyPitKilnPrompt,
        interactInWorldPitKiln,
        rebuildPitKilnMesh,
        stackInWorldFirewoodPit,
        updateCharcoalPitStatusHUD
    });
})();
