// Module: src/systems/voxelCraft.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.0 — Vintage Story Manual Voxel Crafting, Pit Kilns &
// Charcoal Pits (Phase 1: 10x10 Knapping, 16x16x16 Clay Forming, Kilns, Pits)
// ============================================================================

const KNAPPABLE_STONES = new Set(['flint', 'obsidian', 'stone', 'basalt']);
const SOFT_STONES = new Set(['limestone', 'sandstone', 'slate', 'shale', 'halite']);

// 10x10 Stone Knapping blueprints (1 = required voxel, 0 = excess to chip off)
const KNAP_RECIPES = {
    flint_axe_head: {
        name: 'Axe Head',
        output: 'flint_axe_head',
        flintOnly: false,
        grid: [
            '0001111000',
            '0011111100',
            '0111111110',
            '0111111110',
            '0011111100',
            '0001111000',
            '0001111000',
            '0000110000',
            '0000110000',
            '0000000000'
        ]
    },
    flint_knife_head: {
        name: 'Knife Blade',
        output: 'flint_knife_head',
        flintOnly: false,
        grid: [
            '0000100000',
            '0001110000',
            '0001110000',
            '0001110000',
            '0001110000',
            '0001110000',
            '0000110000',
            '0000110000',
            '0000100000',
            '0000000000'
        ]
    },
    flint_spear_head: {
        name: 'Spear Head',
        output: 'flint_spear_head',
        flintOnly: false,
        grid: [
            '0000110000',
            '0001111000',
            '0011111100',
            '0011111100',
            '0001111000',
            '0001111000',
            '0000110000',
            '0000110000',
            '0000110000',
            '0000000000'
        ]
    },
    flint_shovel_head: {
        name: 'Shovel Head',
        output: 'flint_shovel_head',
        flintOnly: false,
        grid: [
            '0011111100',
            '0111111110',
            '0111111110',
            '0111111110',
            '0111111110',
            '0011111100',
            '0001111000',
            '0000110000',
            '0000110000',
            '0000000000'
        ]
    },
    flint_hoe_head: {
        name: 'Hoe Blade',
        output: 'flint_hoe_head',
        flintOnly: false,
        grid: [
            '0000000000',
            '0111111100',
            '0111111110',
            '0000001110',
            '0000001100',
            '0000001100',
            '0000001000',
            '0000000000',
            '0000000000',
            '0000000000'
        ]
    },
    flint_arrowheads: {
        name: 'Flint Arrowheads (x4)',
        output: 'flint_arrowheads',
        count: 4,
        flintOnly: true,
        grid: [
            '0010000100',
            '0111001110',
            '0010000100',
            '0000000000',
            '0000000000',
            '0010000100',
            '0111001110',
            '0010000100',
            '0000000000',
            '0000000000'
        ]
    }
};

// Helper to generate 16x16 layer rings/discs for Clay Forming
function makeDiscLayer(radius, hollowRadius = 0) {
    const rows = [];
    for (let z = 0; z < 16; z++) {
        let row = '';
        for (let x = 0; x < 16; x++) {
            const d = Math.hypot(x - 7.5, z - 7.5);
            row += (d <= radius && d >= hollowRadius) ? '1' : '0';
        }
        rows.push(row);
    }
    return rows;
}

function makeRectLayer(x0, z0, x1, z1, hollow = false) {
    const rows = [];
    for (let z = 0; z < 16; z++) {
        let row = '';
        for (let x = 0; x < 16; x++) {
            const inside = x >= x0 && x <= x1 && z >= z0 && z <= z1;
            const edge = x === x0 || x === x1 || z === z0 || z === z1;
            row += (inside && (!hollow || edge)) ? '1' : '0';
        }
        rows.push(row);
    }
    return rows;
}

const CLAY_RECIPES = {
    raw_crucible: {
        name: 'Clay Crucible',
        output: 'raw_crucible',
        fireClayOnly: false,
        firedOutput: 'crucible',
        pitCapacity: 4,
        layers: [
            makeDiscLayer(4.2, 0),
            makeDiscLayer(4.8, 3.1),
            makeDiscLayer(5.2, 3.5),
            makeDiscLayer(5.2, 3.5),
            makeDiscLayer(4.8, 3.3)
        ]
    },
    raw_ingot_mold: {
        name: 'Ingot Mold',
        output: 'raw_ingot_mold',
        fireClayOnly: false,
        firedOutput: 'ingot_mold',
        pitCapacity: 2,
        layers: [
            makeRectLayer(3, 4, 12, 11, false),
            makeRectLayer(3, 4, 12, 11, true)
        ]
    },
    raw_pick_mold: {
        name: 'Pickaxe Mold',
        output: 'raw_pick_mold',
        fireClayOnly: false,
        firedOutput: 'pick_mold',
        pitCapacity: 1,
        layers: [
            makeRectLayer(2, 3, 13, 12, false),
            makeRectLayer(2, 3, 13, 12, true)
        ]
    },
    raw_crock: {
        name: 'Storage Crock',
        output: 'raw_crock',
        fireClayOnly: false,
        firedOutput: 'crock',
        pitCapacity: 4,
        layers: [
            makeDiscLayer(4.5, 0),
            makeDiscLayer(5.3, 3.6),
            makeDiscLayer(5.6, 3.9),
            makeDiscLayer(5.3, 3.6),
            makeDiscLayer(4.5, 3.0)
        ]
    },
    raw_cooking_pot: {
        name: 'Cooking Pot',
        output: 'raw_cooking_pot',
        fireClayOnly: false,
        firedOutput: 'cooking_pot',
        pitCapacity: 4,
        layers: [
            makeDiscLayer(5.2, 0),
            makeDiscLayer(6.0, 4.3),
            makeDiscLayer(6.2, 4.5),
            makeDiscLayer(6.0, 4.3),
            makeDiscLayer(5.4, 3.8)
        ]
    },
    raw_vessel: {
        name: 'Storage Vessel',
        output: 'raw_vessel',
        fireClayOnly: false,
        firedOutput: 'storage_vessel',
        pitCapacity: 1,
        fuelNeeded: 8,
        layers: [
            makeDiscLayer(5.4, 0),
            makeDiscLayer(6.4, 4.7),
            makeDiscLayer(7.0, 5.3),
            makeDiscLayer(7.0, 5.3),
            makeDiscLayer(6.2, 4.5),
            makeDiscLayer(5.0, 3.4)
        ]
    },
    raw_fireclay_brick: {
        name: 'Fireclay Bricks (x4)',
        output: 'raw_fireclay_brick',
        count: 4,
        fireClayOnly: true,
        firedOutput: 'fireclay_brick',
        pitCapacity: 12,
        layers: [
            makeRectLayer(2, 3, 13, 12, false),
            makeRectLayer(2, 3, 13, 12, false)
        ]
    }
};

// Pit Kiln fuel burn durations (in-game hours, Vintage Story exact values)
const PIT_KILN_FUELS = {
    oak_log:  { name: 'Firewood',   hours: 20 },
    pine_log: { name: 'Firewood',   hours: 20 },
    peat:     { name: 'Peat Brick', hours: 16 },
    coal:     { name: 'Brown Coal', hours: 14 },
    charcoal: { name: 'Charcoal',   hours: 10 },
    coke:     { name: 'Coke',       hours: 10 }
};

// ============================================================================
// PURE LOGIC ENGINE (Testable in Node & used by Interactive UI)
// ============================================================================
function createKnapSession(stoneId, recipeKey) {
    if (!KNAPPABLE_STONES.has(stoneId)) {
        return { error: SOFT_STONES.has(stoneId) ? `${stoneId} is too soft to knap.` : `${stoneId} cannot be knapped.` };
    }
    const rec = KNAP_RECIPES[recipeKey];
    if (!rec) return { error: 'Unknown knapping recipe.' };
    if (rec.flintOnly && stoneId !== 'flint') {
        return { error: `${rec.name} can only be knapped from Flint.` };
    }
    const target = new Uint8Array(100);
    const voxels = new Uint8Array(100).fill(1);
    for (let z = 0; z < 10; z++) {
        for (let x = 0; x < 10; x++) {
            target[z * 10 + x] = rec.grid[z][x] === '1' ? 1 : 0;
        }
    }
    return {
        mode: 'knap',
        stoneId,
        recipeKey,
        recipe: rec,
        size: 10,
        target,
        voxels,
        completed: false
    };
}

function knapRemoveVoxel(session, x, z) {
    if (!session || session.mode !== 'knap' || session.completed) return { changed: false };
    if (x < 0 || x >= 10 || z < 0 || z >= 10) return { changed: false };
    const idx = z * 10 + x;
    if (session.voxels[idx] === 0) return { changed: false };
    // Protect required target voxels just like Vintage Story
    if (session.target[idx] === 1) return { changed: false, protected: true };

    session.voxels[idx] = 0;
    let removed = 1;

    // BFS from all target voxels to cull disconnected excess voxel islands!
    const visited = new Uint8Array(100);
    const q = [];
    for (let i = 0; i < 100; i++) {
        if (session.target[i] === 1 && session.voxels[i] === 1) {
            visited[i] = 1;
            q.push(i);
        }
    }
    let head = 0;
    while (head < q.length) {
        const cur = q[head++];
        const cx = cur % 10;
        const cz = (cur / 10) | 0;
        const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
        for (let d = 0; d < 4; d++) {
            const nx = cx + dirs[d][0];
            const nz = cz + dirs[d][1];
            if (nx < 0 || nx >= 10 || nz < 0 || nz >= 10) continue;
            const nIdx = nz * 10 + nx;
            if (!visited[nIdx] && session.voxels[nIdx] === 1) {
                visited[nIdx] = 1;
                q.push(nIdx);
            }
        }
    }
    for (let i = 0; i < 100; i++) {
        if (session.voxels[i] === 1 && !visited[i]) {
            session.voxels[i] = 0;
            removed++;
        }
    }

    let remainingExcess = 0;
    for (let i = 0; i < 100; i++) {
        if (session.voxels[i] === 1 && session.target[i] === 0) remainingExcess++;
    }
    if (remainingExcess === 0) session.completed = true;
    return { changed: true, removed, remainingExcess, completed: session.completed };
}

function createClaySession(clayId, recipeKey) {
    if (clayId !== 'red_clay' && clayId !== 'blue_clay' && clayId !== 'fire_clay') {
        return { error: 'Requires Red, Blue, or Fire Clay.' };
    }
    const rec = CLAY_RECIPES[recipeKey];
    if (!rec) return { error: 'Unknown clay recipe.' };
    if (rec.fireClayOnly && clayId !== 'fire_clay') {
        return { error: `${rec.name} requires Fire Clay.` };
    }
    const layerCount = rec.layers.length;
    const targets = rec.layers.map(rows => {
        const arr = new Uint8Array(256);
        for (let z = 0; z < 16; z++) {
            for (let x = 0; x < 16; x++) {
                arr[z * 16 + x] = rows[z][x] === '1' ? 1 : 0;
            }
        }
        return arr;
    });
    const layers = Array.from({ length: layerCount }, () => new Uint8Array(256));
    return {
        mode: 'clay',
        clayId,
        recipeKey,
        recipe: rec,
        size: 16,
        layerIndex: 0,
        layerCount,
        brush: '1x1', // '1x1' | '2x2' | '3x3' | 'copy'
        targets,
        layers,
        completed: false
    };
}

function clayApplyBrush(session, cx, cz, action = 'add') {
    if (!session || session.mode !== 'clay' || session.completed) return { changed: false };
    const L = session.layerIndex;
    const cur = session.layers[L];
    const tgt = session.targets[L];
    let changed = false;

    if (session.brush === 'copy' && L > 0) {
        const prev = session.layers[L - 1];
        for (let i = 0; i < 256; i++) {
            if (prev[i] === 1 && tgt[i] === 1 && cur[i] === 0) {
                cur[i] = 1;
                changed = true;
            }
        }
    } else {
        const span = session.brush === '3x3' ? 1 : (session.brush === '2x2' ? 1 : 0);
        const minOff = session.brush === '2x2' ? 0 : -span;
        const maxOff = span;
        for (let dz = minOff; dz <= maxOff; dz++) {
            for (let dx = minOff; dx <= maxOff; dx++) {
                const x = cx + dx;
                const z = cz + dz;
                if (x < 0 || x >= 16 || z < 0 || z >= 16) continue;
                const idx = z * 16 + x;
                if (action === 'add' && tgt[idx] === 1 && cur[idx] === 0) {
                    cur[idx] = 1;
                    changed = true;
                } else if (action === 'remove' && cur[idx] === 1 && tgt[idx] === 0) {
                    cur[idx] = 0;
                    changed = true;
                }
            }
        }
    }

    // Check if current layer matches target
    let layerDone = true;
    for (let i = 0; i < 256; i++) {
        if (cur[i] !== tgt[i]) { layerDone = false; break; }
    }
    if (layerDone) {
        if (session.layerIndex + 1 < session.layerCount) {
            session.layerIndex++;
        } else {
            session.completed = true;
        }
    }
    return { changed, layerDone, layerIndex: session.layerIndex, completed: session.completed };
}

// ============================================================================
// PIT KILN & CHARCOAL PIT SIMULATION (World-Ticked)
// ============================================================================
function createPitKiln(world, wx, wy, wz, rawItemId, fuelId = 'oak_log') {
    const rec = CLAY_RECIPES[rawItemId];
    if (!rec) return { error: 'Not a raw clay item.' };
    const fuelDef = PIT_KILN_FUELS[fuelId] || PIT_KILN_FUELS.oak_log;
    if (!world.pitKilns) world.pitKilns = [];
    const kiln = {
        id: `kiln_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        wx: Math.floor(wx), wy: Math.floor(wy), wz: Math.floor(wz),
        rawItemId,
        firedOutput: rec.firedOutput,
        itemCount: rec.pitCapacity || 1,
        grassAdded: 0, grassNeeded: 10,
        sticksAdded: 0, sticksNeeded: 8,
        fuelAdded: 0, fuelNeeded: rec.fuelNeeded || 4,
        fuelId,
        durationHours: fuelDef.hours,
        elapsedHours: 0,
        state: 'loading', // 'loading' | 'ready' | 'lit' | 'fired'
        roofed: false
    };
    world.pitKilns.push(kiln);
    return kiln;
}

function advancePitKilnLoad(kiln, stage = 'all') {
    if (!kiln || kiln.state === 'lit' || kiln.state === 'fired') return false;
    if (stage === 'grass' || stage === 'all') kiln.grassAdded = Math.min(kiln.grassNeeded, kiln.grassAdded + (stage === 'all' ? 10 : 2));
    if ((stage === 'sticks' || stage === 'all') && kiln.grassAdded >= kiln.grassNeeded) kiln.sticksAdded = Math.min(kiln.sticksNeeded, kiln.sticksAdded + (stage === 'all' ? 8 : 4));
    if ((stage === 'fuel' || stage === 'all') && kiln.sticksAdded >= kiln.sticksNeeded) kiln.fuelAdded = Math.min(kiln.fuelNeeded, kiln.fuelAdded + (stage === 'all' ? kiln.fuelNeeded : 1));
    if (kiln.grassAdded >= kiln.grassNeeded && kiln.sticksAdded >= kiln.sticksNeeded && kiln.fuelAdded >= kiln.fuelNeeded) {
        kiln.state = 'ready';
    }
    return true;
}

function ignitePitKiln(kiln) {
    if (!kiln || kiln.state !== 'ready') return false;
    kiln.state = 'lit';
    kiln.elapsedHours = 0;
    return true;
}

function createCharcoalPit(world, wx, wy, wz, firewoodStacks = 1) {
    if (!world.charcoalPits) world.charcoalPits = [];
    const pit = {
        id: `cpit_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        wx: Math.floor(wx), wy: Math.floor(wy), wz: Math.floor(wz),
        stacks: Math.max(1, Math.min(27, firewoodStacks)),
        sealTimer: 30.0, // 30 seconds to seal airtight shell
        burnHours: 0,
        requiredHours: 18.0,
        state: 'ignited_unsealed', // 'ignited_unsealed' | 'smoldering' | 'complete' | 'ash'
        yieldCharcoal: 0
    };
    world.charcoalPits.push(pit);
    return pit;
}

function sealCharcoalPit(pit) {
    if (!pit || pit.state !== 'ignited_unsealed') return false;
    pit.state = 'smoldering';
    pit.burnHours = 0;
    return true;
}

function updateVoxelCraftWorld(dt, world, particles, showToast) {
    if (!world) return;
    const hoursDelta = dt * 0.016; // Matches climate.js advanceWorldTime
    const isWet = world.localWeatherMode === 'rain' || world.localWeatherMode === 'snow';

    // Update Pit Kilns
    if (Array.isArray(world.pitKilns)) {
        for (let i = 0; i < world.pitKilns.length; i++) {
            const k = world.pitKilns[i];
            if (k.state !== 'lit') continue;
            // Check overhead non-flammable roof if raining
            let hasRoof = Boolean(k.roofed);
            if (!hasRoof && window.AE.getVoxel && window.AE.isOpaqueBlock) {
                for (let dy = 2; dy <= 8; dy++) {
                    const b = window.AE.getVoxel(world, k.wx, k.wy + dy, k.wz);
                    if (window.AE.isOpaqueBlock(b)) { hasRoof = true; break; }
                }
            }
            if (isWet && !hasRoof) {
                k.state = 'ready';
                k.elapsedHours = 0;
                if (showToast) showToast('Rain extinguished an uncovered Pit Kiln — firing progress reset!');
                continue;
            }
            k.elapsedHours += hoursDelta;
            if (particles && Math.random() < dt * 2.5) {
                particles.spawnBurst(new THREE.Vector3(k.wx + 0.5, k.wy + 0.8, k.wz + 0.5), 0xf97316, 1, { gravity: -0.6, upVel: 1.3, spread: 0.4 });
            }
            if (k.elapsedHours >= k.durationHours) {
                k.state = 'fired';
                if (showToast) showToast(`Pit Kiln finished firing ${k.itemCount}× ${k.firedOutput.replace(/_/g, ' ')}!`);
            }
        }
    }

    // Update Charcoal Pits
    if (Array.isArray(world.charcoalPits)) {
        for (let i = 0; i < world.charcoalPits.length; i++) {
            const p = world.charcoalPits[i];
            if (p.state === 'ignited_unsealed') {
                p.sealTimer -= dt;
                if (p.sealTimer <= 0) {
                    p.state = 'ash';
                    if (showToast) showToast('Unsealed Charcoal Pit burned to ash! Seal within 30s of ignition.');
                }
            } else if (p.state === 'smoldering') {
                p.burnHours += hoursDelta;
                if (particles && Math.random() < dt * 1.8) {
                    particles.spawnBurst(new THREE.Vector3(p.wx + 0.5, p.wy + 1.4, p.wz + 0.5), 0x475569, 1, { gravity: -0.35, upVel: 0.9, spread: 0.35 });
                }
                if (p.burnHours >= p.requiredHours) {
                    p.state = 'complete';
                    // 4-7 charcoal per 32-firewood stack (average 5.5)
                    let total = 0;
                    for (let s = 0; s < p.stacks; s++) total += 4 + Math.floor(Math.random() * 4);
                    p.yieldCharcoal = total;
                    if (showToast) showToast(`Charcoal Pit finished! Ready to harvest ${total} Charcoal.`);
                }
            }
        }
    }
}

// ============================================================================
// INTERACTIVE VOXEL CRAFTING MODAL UI (KeyG)
// ============================================================================
let activeUI = null;

function ensureVoxelCraftModal() {
    let modal = document.getElementById('voxel-craft-modal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'voxel-craft-modal';
    modal.className = 'vc-modal hidden';
    modal.innerHTML = `
        <div class="vc-panel">
            <div class="vc-header">
                <div>
                    <div id="vc-title" class="vc-title">Manual Voxel Workbench</div>
                    <div id="vc-subtitle" class="vc-subtitle">Knapping · Clay &amp; Kilns · Smithing · Crucible &amp; Steel · Ecology · Power &amp; Chisel</div>
                </div>
                <button type="button" id="vc-close" class="vc-close" title="Close (Esc / N)">✕</button>
            </div>
            <div class="vc-tabs" id="vc-tabs">
                <button type="button" class="vc-tab active" data-vc-tab="knap">Knapping</button>
                <button type="button" class="vc-tab" data-vc-tab="clay">Clay</button>
                <button type="button" class="vc-tab" data-vc-tab="kiln">Kilns &amp; Pits</button>
                <button type="button" class="vc-tab" data-vc-tab="smith">Anvil</button>
                <button type="button" class="vc-tab" data-vc-tab="steel">Crucible &amp; Steel</button>
                <button type="button" class="vc-tab" data-vc-tab="eco">Ecology</button>
                <button type="button" class="vc-tab" data-vc-tab="power">Power &amp; Chisel</button>
            </div>
            <div class="vc-body">
                <div class="vc-sidebar">
                    <div class="vc-sec-label">Material &amp; Blueprint</div>
                    <select id="vc-mat-select" class="vc-select"></select>
                    <select id="vc-recipe-select" class="vc-select"></select>
                    <div id="vc-brush-row" class="vc-brush-row hidden">
                        <button type="button" class="vc-brush active" data-brush="1x1">1×1</button>
                        <button type="button" class="vc-brush" data-brush="2x2">2×2</button>
                        <button type="button" class="vc-brush" data-brush="3x3">3×3</button>
                        <button type="button" class="vc-brush" data-brush="copy">Copy</button>
                    </div>
                    <div id="vc-status" class="vc-status">Click excess voxels outside the orange outline to chip them off.</div>
                    <div id="vc-actions" class="vc-actions"></div>
                </div>
                <div class="vc-stage">
                    <canvas id="vc-canvas" width="384" height="384"></canvas>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    return modal;
}

function renderVoxelCanvas() {
    if (!activeUI || !activeUI.canvas) return;
    const ctx = activeUI.canvas.getContext('2d');
    const W = activeUI.canvas.width;
    const H = activeUI.canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#14171c';
    ctx.fillRect(0, 0, W, H);

    const s = activeUI.session;
    if (!s || s.error) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(s && s.error ? s.error : 'Select a blueprint to begin', W / 2, H / 2);
        return;
    }

    const n = s.size;
    const pad = 24;
    const cell = (W - pad * 2) / n;

    if (s.mode === 'knap') {
        for (let z = 0; z < n; z++) {
            for (let x = 0; x < n; x++) {
                const idx = z * n + x;
                const px = pad + x * cell;
                const py = pad + z * cell;
                const hasV = s.voxels[idx] === 1;
                const isT = s.target[idx] === 1;
                if (hasV) {
                    ctx.fillStyle = s.stoneId === 'obsidian' ? '#3b2954' : (s.stoneId === 'flint' ? '#525b68' : '#73787d');
                    ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
                    ctx.fillStyle = 'rgba(255,255,255,0.12)';
                    ctx.fillRect(px + 1, py + 1, cell - 2, 4);
                } else {
                    ctx.fillStyle = '#1d2229';
                    ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
                }
                if (isT) {
                    ctx.strokeStyle = '#f59e0b';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(px + 2, py + 2, cell - 4, cell - 4);
                }
            }
        }
    } else if (s.mode === 'clay') {
        const cur = s.layers[s.layerIndex];
        const tgt = s.targets[s.layerIndex];
        const prev = s.layerIndex > 0 ? s.layers[s.layerIndex - 1] : null;
        const clayColor = s.clayId === 'blue_clay' ? '#627380' : (s.clayId === 'fire_clay' ? '#8c8373' : '#a85a40');
        for (let z = 0; z < n; z++) {
            for (let x = 0; x < n; x++) {
                const idx = z * n + x;
                const px = pad + x * cell;
                const py = pad + z * cell;
                ctx.fillStyle = '#1b1f26';
                ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
                if (prev && prev[idx] === 1) {
                    ctx.fillStyle = 'rgba(255,255,255,0.07)';
                    ctx.fillRect(px + 2, py + 2, cell - 4, cell - 4);
                }
                if (cur[idx] === 1) {
                    ctx.fillStyle = clayColor;
                    ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
                    ctx.fillStyle = 'rgba(255,255,255,0.16)';
                    ctx.fillRect(px + 1, py + 1, cell - 2, 3);
                }
                if (tgt[idx] === 1 && cur[idx] === 0) {
                    ctx.strokeStyle = '#22c55e';
                    ctx.lineWidth = 1.5;
                    ctx.strokeRect(px + 2, py + 2, cell - 4, cell - 4);
                } else if (tgt[idx] === 0 && cur[idx] === 1) {
                    ctx.strokeStyle = '#f97316';
                    ctx.lineWidth = 1.5;
                    ctx.strokeRect(px + 2, py + 2, cell - 4, cell - 4);
                }
            }
        }
    } else if (s.mode === 'smith') {
        const size = 16;
        const idx3 = (vx, vy, vz) => (vy * size + vz) * size + vx;
        for (let z = 0; z < 16; z++) {
            for (let x = 0; x < 16; x++) {
                const px = pad + x * cell;
                const py = pad + z * cell;
                ctx.fillStyle = '#181c22';
                ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
                let topY = -1, topVal = 0;
                for (let y = 5; y >= 0; y--) {
                    const v = s.voxels[idx3(x, y, z)];
                    if (v > 0) { topY = y; topVal = v; break; }
                }
                if (topVal === 2) {
                    ctx.fillStyle = '#2e2927'; // dark slag
                    ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
                    ctx.strokeStyle = '#a855f7';
                    ctx.lineWidth = 1.5;
                    ctx.strokeRect(px + 2, py + 2, cell - 4, cell - 4);
                } else if (topVal === 1) {
                    // Hot metal glow gradient by height
                    ctx.fillStyle = topY > 0 ? '#fb923c' : '#ea580c';
                    ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
                    ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
                    ctx.fillRect(px + 1, py + 1, cell - 2, 3);
                }
                if (s.target[idx3(x, 0, z)] === 1 && topVal !== 1) {
                    ctx.strokeStyle = '#22c55e';
                    ctx.lineWidth = 1.5;
                    ctx.strokeRect(px + 2, py + 2, cell - 4, cell - 4);
                }
            }
        }
    } else if (s.mode === 'steel_view') {
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Crucible Alloy Ratios (Vintage Story)', 24, 34);
        ctx.font = '11px monospace';
        ctx.fillStyle = '#fcd34d';
        ctx.fillText('Tin Bronze:    88-92% Cu + 8-12% Sn (950°C)', 16, 60);
        ctx.fillStyle = '#86efac';
        ctx.fillText('Bismuth Brz:   50-70% Cu + 20-30% Zn + 10-20% Bi', 16, 82);
        ctx.fillStyle = '#c4b5fd';
        ctx.fillText('Black Bronze:  68-84% Cu + 8-16% Au + 8-16% Ag', 16, 104);

        const blooms = (activeUI.world && activeUI.world.bloomeryBatches) || [];
        const cems = (activeUI.world && activeUI.world.cementationFurnaces) || [];
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.fillText(`Iron Bloomeries (${blooms.length})`, 24, 150);
        let y = 176;
        blooms.slice(-4).forEach(b => {
            const pct = Math.min(100, Math.round((b.elapsedHours / b.durationHours) * 100));
            ctx.fillStyle = b.state === 'ready' ? '#4ade80' : '#fb923c';
            ctx.font = '13px monospace';
            ctx.fillText(`${b.blooms}× Iron Bloom [${b.state.toUpperCase()}] ${pct}% (10h)`, 24, y);
            y += 24;
        });
        y = Math.max(y + 18, 250);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.fillText(`Cementation Steel Furnaces (${cems.length})`, 24, y);
        y += 26;
        cems.slice(-4).forEach(f => {
            const pct = Math.min(100, Math.round((f.elapsedHours / f.requiredHours) * 100));
            ctx.fillStyle = f.state === 'ready' ? '#4ade80' : '#93c5fd';
            ctx.font = '13px monospace';
            ctx.fillText(`T${f.refractoryTier} Coffin · 16× Blister Steel [${f.state.toUpperCase()}] ${pct}%`, 24, y);
            y += 24;
        });
    } else if (s.mode === 'eco_view') {
        const nut = window.AE.initPlayerNutrition ? window.AE.initPlayerNutrition(activeUI.player) : { protein: 50, veg: 45, grain: 45, fruit: 40, dairy: 20 };
        const hpBonus = window.AE.getNutritionMaxHpBonus ? window.AE.getNutritionMaxHpBonus(activeUI.player) : 0;
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`5-Group Nutrition (+${hpBonus.toFixed(1)} / 12.5 Max HP)`, 20, 32);
        const groups = [
            ['Protein', nut.protein, '#ef4444'],
            ['Vegetable', nut.veg, '#22c55e'],
            ['Grain', nut.grain, '#eab308'],
            ['Fruit', nut.fruit, '#a855f7'],
            ['Dairy', nut.dairy, '#e2e8f0']
        ];
        let y = 50;
        for (const [label, val, col] of groups) {
            ctx.fillStyle = '#cbd5e1';
            ctx.font = '12px monospace';
            ctx.fillText(label.padEnd(10), 20, y + 11);
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(102, y, 210, 13);
            ctx.fillStyle = col;
            ctx.fillRect(102, y, Math.round(210 * Math.min(100, val) / 100), 13);
            ctx.fillStyle = '#f8fafc';
            ctx.fillText(`${Math.round(val)}%`, 320, y + 11);
            y += 22;
        }
        const plots = (activeUI.world && activeUI.world.farmlandPlots) || [];
        const skeps = (activeUI.world && activeUI.world.beeSkeps) || [];
        const cellar = window.AE.computeCellarPerishRate ? window.AE.computeCellarPerishRate(activeUI.world.ambientTemp || 18, 1.0, 0.1) : { tCellar: 5, baseRate: 0.26, finalRate: 0.026 };
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.fillText(`Cellar & Sealed Crock (${cellar.tCellar}°C → ${cellar.finalRate}x rot)`, 20, 184);
        ctx.fillStyle = '#93c5fd';
        ctx.font = '12px monospace';
        ctx.fillText(`N-P-K Farmland Plots: ${plots.length}   Bee Skeps: ${skeps.length}`, 20, 208);
        let py = 234;
        plots.slice(-3).forEach(pl => {
            ctx.fillStyle = '#86efac';
            ctx.fillText(`${pl.cropKey || 'fallow'} (${pl.soilTier}) N:${Math.round(pl.n)} P:${Math.round(pl.p)} K:${Math.round(pl.k)} Stg ${pl.stage}`, 20, py);
            py += 20;
        });
        skeps.slice(-2).forEach(sk => {
            ctx.fillStyle = '#fcd34d';
            ctx.fillText(`Skep (${sk.flowerCount} flowers) [${sk.state.toUpperCase()}] ${sk.daysToSwarm.toFixed(1)}d`, 20, py);
            py += 20;
        });
    } else if (s.mode === 'chisel_power') {
        // Top half: Windmill & Power Train readout
        const net = s.netResult;
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 13.5px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Windmill Train: ${net.effectiveTorqueKN} kN · ${net.speedMult}x Speed · ${net.maxWindPct}% Wind`, 18, 28);
        ctx.font = '11px monospace';
        ctx.fillStyle = '#93c5fd';
        const mNames = { quern: 'Quern', helve_hammer: 'Helve', pulverizer: 'Pulv' };
        const machStr = net.activeMachines.map(m => `${mNames[m.type] || m.type}: ${m.running ? m.rpm + ' rpm' : 'IDLE'}`).join(' · ');
        ctx.fillText(machStr || 'No machines attached', 18, 48);

        // Bottom area: 16x16 front-face Chisel slice (z=0)
        const blk = s.chiselBlock;
        const ins = window.AE.checkChiselRoomInsulation ? window.AE.checkChiselRoomInsulation(blk) : { insulates: true, volumePct: 100 };
        ctx.fillStyle = ins.insulates ? '#4ade80' : '#f87171';
        ctx.font = '12px monospace';
        ctx.fillText(`16³ Chisel Block: ${ins.volumePct}% vol · ${ins.insulates ? 'INSULATING' : 'NON-INSULATING'}`, 18, 72);

        const cPadX = 56, cPadY = 86, cSize = 272;
        const step = cSize / 16;
        for (let y = 0; y < 16; y++) {
            for (let x = 0; x < 16; x++) {
                const idx = ((15 - y) * 16 + 0) * 16 + x;
                const val = blk.voxels[idx];
                const px = cPadX + x * step;
                const py = cPadY + y * step;
                if (val > 0) {
                    ctx.fillStyle = val === 2 ? '#9a6b43' : '#7a828c';
                    ctx.fillRect(px + 1, py + 1, step - 1.5, step - 1.5);
                } else {
                    ctx.fillStyle = '#1b2028';
                    ctx.fillRect(px + 1, py + 1, step - 1.5, step - 1.5);
                }
            }
        }
    } else if (s.mode === 'kiln_view') {
        // Draw active Pit Kilns & Charcoal Pits schematic
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.textAlign = 'left';
        const kilns = (activeUI.world && activeUI.world.pitKilns) || [];
        const pits = (activeUI.world && activeUI.world.charcoalPits) || [];
        ctx.fillText(`Active Pit Kilns (${kilns.length})`, 24, 38);
        let y = 64;
        kilns.slice(-5).forEach(k => {
            const pct = Math.min(100, Math.round((k.elapsedHours / k.durationHours) * 100));
            ctx.fillStyle = k.state === 'fired' ? '#4ade80' : (k.state === 'lit' ? '#fb923c' : '#cbd5e1');
            ctx.font = '13px monospace';
            ctx.fillText(`${k.firedOutput} [${k.state.toUpperCase()}] ${pct}% (${k.fuelId})`, 24, y);
            y += 24;
        });
        y = Math.max(y + 18, 200);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.fillText(`Active Charcoal Pits (${pits.length})`, 24, y);
        y += 26;
        pits.slice(-4).forEach(p => {
            const pct = Math.min(100, Math.round((p.burnHours / p.requiredHours) * 100));
            ctx.fillStyle = p.state === 'complete' ? '#4ade80' : (p.state === 'ash' ? '#f87171' : '#fbbf24');
            ctx.font = '13px monospace';
            const extra = p.state === 'ignited_unsealed' ? `SEAL IN ${Math.ceil(p.sealTimer)}s!` : `${pct}%`;
            ctx.fillText(`${p.stacks} stack(s) [${p.state.toUpperCase()}] ${extra}`, 24, y);
            y += 24;
        });
    }
}


// ============================================================================
// REAL 3D IN-WORLD STRUCTURE MESHES FOR v10.0 STRUCTURES
// ============================================================================
function spawnV10WorldMesh(type, wx, wy, wz, engine) {
    if (!engine || !engine.propsGroup || typeof THREE === 'undefined') return null;
    const g = new THREE.Group();
    const mat = (c, rough = 0.85, em = 0x000000) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, emissive: em, emissiveIntensity: em ? 0.6 : 0 });

    if (type === 'pit_kiln') {
        const rim = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 1.1), mat(0x5c4a38));
        rim.position.y = 0.125;
        const ember = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.18, 0.82), mat(0xea580c, 0.6, 0xf97316));
        ember.position.y = 0.24;
        const pot = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.2, 0.16) * 1.72), 0.34, (Math.max(0.2, 0.16) * 1.72)), mat(0x9e543c));
        pot.position.y = 0.38;
        g.add(rim, ember, pot);
    } else if (type === 'charcoal_pit') {
        const mound = new THREE.Mesh(new THREE.BoxGeometry(((0.95) * 1.55), 0.9, ((0.95) * 1.55)), mat(0x3f3328));
        mound.position.y = 0.45;
        const logs = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.35, 0.85), mat(0x4e3423));
        logs.position.y = 0.18;
        g.add(logs, mound);
    } else if (type === 'bloomery') {
        const base = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.58, 0.68) * 1.72), 0.85, (Math.max(0.58, 0.68) * 1.72)), mat(0xa6947c));
        base.position.y = 0.425;
        const chim = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.36, 0.52) * 1.72), 0.95, (Math.max(0.36, 0.52) * 1.72)), mat(0x8c7b65));
        chim.position.y = 1.3;
        const glow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.32), mat(0xfb923c, 0.4, 0xf97316));
        glow.position.set(0, 0.28, 0.48);
        g.add(base, chim, glow);
    } else if (type === 'cementation') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 2.2), mat(0xc2b299));
        body.position.y = 1.2;
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.1, 0.12), mat(0x3f4550, 0.4));
        door.position.set(0, 0.75, 1.12);
        g.add(body, door);
    } else if (type === 'farmland') {
        const soil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 1.1), mat(0x3b2c1e));
        soil.position.y = 0.09;
        const sprout = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.28, 0.7), mat(0x4d7c0f));
        sprout.position.y = 0.28;
        g.add(soil, sprout);
    } else if (type === 'bee_skep') {
        const skep = new THREE.Mesh(new THREE.BoxGeometry(((0.38) * 1.55), 0.62, ((0.38) * 1.55)), mat(0xd4a359));
        skep.position.y = 0.35;
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.65), mat(0x785634));
        base.position.y = 0.06;
        g.add(base, skep);
    } else if (type === 'windmill') {
        const tower = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.45, 0.75) * 1.72), 4.2, (Math.max(0.45, 0.75) * 1.72)), mat(0x785634));
        tower.position.y = 2.1;
        const hub = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.5), mat(0x4a3520));
        hub.position.set(0, 3.8, 0.55);
        const sail1 = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.36, 0.08), mat(0xe2e8f0));
        sail1.position.set(0, 3.8, 0.72);
        const sail2 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 3.6, 0.08), mat(0xe2e8f0));
        sail2.position.set(0, 3.8, 0.72);
        g.add(tower, hub, sail1, sail2);
    }

    g.position.set(Math.floor(wx) + 0.5, Math.floor(wy), Math.floor(wz) + 0.5);
    engine.propsGroup.add(g);
    return g;
}

function getPlacementPos(player) {
    const yaw = (player && typeof player.facing === 'number') ? player.facing : 0;
    const wx = (player && player.pos ? player.pos.x : 0) + Math.sin(yaw) * 1.8;
    const wz = (player && player.pos ? player.pos.z : 0) + Math.cos(yaw) * 1.8;
    const wy = player && player.pos ? player.pos.y : 32;
    return { wx, wy, wz };
}

function invCount(player, id) {
    if (!player || !Array.isArray(player.inventory)) return 0;
    return player.inventory.reduce((sum, s) => sum + (s && s.id === id ? (s.count || 0) : 0), 0);
}

function invTake(player, id, count, onInventoryChange) {
    if (invCount(player, id) < count) return false;
    if (window.AE.consumeItem) return window.AE.consumeItem(player, id, count, onInventoryChange);
    let left = count;
    for (let i = player.inventory.length - 1; i >= 0 && left > 0; i--) {
        const s = player.inventory[i];
        if (s && s.id === id) {
            const take = Math.min(left, s.count);
            s.count -= take;
            left -= take;
            if (s.count <= 0) player.inventory.splice(i, 1);
        }
    }
    if (onInventoryChange) onInventoryChange();
    return true;
}

function openVoxelCraftUI(tab, player, world, onInventoryChange, showToast, engine = null, preferredMat = '') {
    const modal = ensureVoxelCraftModal();
    modal.classList.remove('hidden');

    const canvas = modal.querySelector('#vc-canvas');
    const matSel = modal.querySelector('#vc-mat-select');
    const recSel = modal.querySelector('#vc-recipe-select');
    const brushRow = modal.querySelector('#vc-brush-row');
    const statusEl = modal.querySelector('#vc-status');
    const actionsEl = modal.querySelector('#vc-actions');

    activeUI = { tab: tab || 'knap', player, world, onInventoryChange, showToast, engine, preferredMat, canvas, session: null };

    function rebuildTab(newTab) {
        activeUI.tab = newTab;
        modal.querySelectorAll('.vc-tab').forEach(b => b.classList.toggle('active', b.dataset.vcTab === newTab));
        actionsEl.replaceChildren();

        const secLbl = modal.querySelector('.vc-sec-label');
        if (newTab === 'knap') {
            if (secLbl) secLbl.textContent = 'Material & Blueprint';
            brushRow.classList.add('hidden');
            matSel.classList.remove('hidden');
            recSel.classList.remove('hidden');
            matSel.innerHTML = ['flint', 'obsidian', 'stone', 'basalt'].map(m => `<option value="${m}">${m.toUpperCase()} (${invCount(player, m)})</option>`).join('');
            if (activeUI.preferredMat && KNAPPABLE_STONES.has(activeUI.preferredMat)) matSel.value = activeUI.preferredMat;
            recSel.innerHTML = Object.entries(KNAP_RECIPES).map(([k, r]) => `<option value="${k}">${r.name}</option>`).join('');
            startSession();
        } else if (newTab === 'clay') {
            if (secLbl) secLbl.textContent = 'Clay Type & Pottery';
            brushRow.classList.remove('hidden');
            matSel.classList.remove('hidden');
            recSel.classList.remove('hidden');
            matSel.innerHTML = ['red_clay', 'blue_clay', 'fire_clay'].map(m => `<option value="${m}">${m.replace('_', ' ').toUpperCase()} (${invCount(player, m)})</option>`).join('');
            if (['red_clay','blue_clay','fire_clay'].includes(activeUI.preferredMat)) matSel.value = activeUI.preferredMat;
            recSel.innerHTML = Object.entries(CLAY_RECIPES).map(([k, r]) => `<option value="${k}">${r.name}</option>`).join('');
            startSession();
        } else if (newTab === 'smith') {
            if (secLbl) secLbl.textContent = 'Heated Metal & Anvil Work';
            brushRow.classList.add('hidden');
            matSel.classList.remove('hidden');
            recSel.classList.remove('hidden');
            matSel.innerHTML = ['iron_bloom', 'blister_steel', 'tin_bronze', 'copper', 'steel'].map(m => `<option value="${m}">${m.replace('_', ' ').toUpperCase()}</option>`).join('');
            recSel.innerHTML = `<option value="refine_ingot">Refine Bloom / Ingot</option><option value="pickaxe_head">Forge Pickaxe Head</option>`;
            actionsEl.innerHTML = `
                <div class="vc-brush-row" id="vc-hammer-row">
                    <button type="button" class="vc-brush active" data-hmode="split">Split</button>
                    <button type="button" class="vc-brush" data-hmode="hit">Hit</button>
                    <button type="button" class="vc-brush" data-hmode="upset_e">Right →</button>
                    <button type="button" class="vc-brush" data-hmode="upset_w">Left ←</button>
                </div>
            `;
            actionsEl.querySelectorAll('[data-hmode]').forEach(btn => {
                btn.onclick = () => {
                    if (activeUI.session && activeUI.session.mode === 'smith') {
                        activeUI.session.hammerMode = btn.dataset.hmode;
                        actionsEl.querySelectorAll('[data-hmode]').forEach(b => b.classList.toggle('active', b === btn));
                        statusEl.textContent = `Hammer mode: ${btn.textContent} (${activeUI.session.tempC}°C). Click purple slag or hot metal voxels.`;
                    }
                };
            });
            startSession();
        } else if (newTab === 'steel') {
            if (secLbl) secLbl.textContent = 'Crucible, Bloomery & Steel';
            brushRow.classList.add('hidden');
            matSel.classList.add('hidden');
            recSel.classList.add('hidden');
            activeUI.session = { mode: 'steel_view', size: 1 };
            statusEl.textContent = 'Smelt exact bronze alloys in a crucible, fire a 12-brick Iron Bloomery (10h), or start a 160h Cementation Steel Coffin.';
            actionsEl.innerHTML = `
                <button type="button" id="vc-btn-alloy" class="vc-action-btn">Cast Tin Bronze (18 Cu + 2 Sn)</button>
                <button type="button" id="vc-btn-bloom" class="vc-action-btn">Fire Bloomery (6× Blooms)</button>
                <button type="button" id="vc-btn-cement" class="vc-action-btn">Fire Steel Coffin (16× Steel)</button>
            `;
            actionsEl.querySelector('#vc-btn-alloy').onclick = () => {
                if (invCount(player, 'crucible') < 1 || invCount(player, 'ingot_mold') < 1) {
                    statusEl.textContent = 'Need a Fired Crucible + Clay Ingot Mold in inventory first!';
                    return;
                }
                const cuKey = invCount(player, 'copper_nugget') >= 18 ? 'copper_nugget' : (invCount(player, 'copper_ore') >= 2 ? 'copper_ore' : null);
                const snKey = invCount(player, 'tin_ore') >= 1 ? 'tin_ore' : (invCount(player, 'tin_nugget') >= 2 ? 'tin_nugget' : null);
                if (!cuKey || !snKey) {
                    statusEl.textContent = 'Need Copper (18× copper_nugget or 2× copper_ore) + Tin (1× tin_ore) to alloy Tin Bronze!';
                    return;
                }
                invTake(player, cuKey, cuKey === 'copper_nugget' ? 18 : 2, onInventoryChange);
                invTake(player, snKey, snKey === 'tin_nugget' ? 2 : 1, onInventoryChange);
                const mix = window.AE.computeCrucibleAlloy({ copper: 18, tin: 2 });
                const poured = window.AE.pourCrucibleToMold(mix, 'ingot_mold');
                if (poured.ok && window.AE.addItem) {
                    window.AE.addItem(player, poured.outputItem, 1, onInventoryChange);
                    statusEl.textContent = `Poured ${mix.name} (${mix.alloyMeltC}°C) → ${poured.outputItem}!`;
                }
                renderVoxelCanvas();
            };
            actionsEl.querySelector('#vc-btn-bloom').onclick = () => {
                if (invCount(player, 'iron_ore') < 4 || invCount(player, 'charcoal') < 1) {
                    statusEl.textContent = 'Need at least 4× Iron Ore + 1× Charcoal to fire an Iron Bloomery!';
                    return;
                }
                invTake(player, 'iron_ore', 4, onInventoryChange);
                invTake(player, 'charcoal', 1, onInventoryChange);
                const pos = getPlacementPos(player);
                const b = window.AE.createBloomeryBatch(world, pos.wx, pos.wy, pos.wz, 20, 1);
                b.mesh = spawnV10WorldMesh('bloomery', pos.wx, pos.wy, pos.wz, activeUI.engine);
                statusEl.textContent = `Built & lit 3D Iron Bloomery (${b.blooms}× Iron Bloom · 10h firing).`;
                renderVoxelCanvas();
            };
            actionsEl.querySelector('#vc-btn-cement').onclick = () => {
                if (invCount(player, 'iron_ingot') < 4 || invCount(player, 'charcoal') < 4) {
                    statusEl.textContent = 'Need at least 4× Iron Ingot + 4× Charcoal to fire a Cementation Steel Coffin!';
                    return;
                }
                invTake(player, 'iron_ingot', 4, onInventoryChange);
                invTake(player, 'charcoal', 4, onInventoryChange);
                const pos = getPlacementPos(player);
                const f = window.AE.createCementationFurnace(world, pos.wx, pos.wy, pos.wz, 2);
                f.mesh = spawnV10WorldMesh('cementation', pos.wx, pos.wy, pos.wz, activeUI.engine);
                statusEl.textContent = `Built & lit 3D Cementation Steel Furnace (Tier ${f.refractoryTier} · 160h).`;
                renderVoxelCanvas();
            };
            renderVoxelCanvas();
        } else if (newTab === 'eco') {
            if (secLbl) secLbl.textContent = 'Cellar, N-P-K & Apiary';
            brushRow.classList.add('hidden');
            matSel.classList.add('hidden');
            recSel.classList.add('hidden');
            activeUI.session = { mode: 'eco_view', size: 1 };
            statusEl.textContent = 'Track 5-group nutrition (+12.5 max HP), N-P-K soil plots, sealed crocks, and bee skeps.';
            actionsEl.innerHTML = `
                <button type="button" id="vc-btn-meal" class="vc-action-btn">Eat Balanced Stew (+Nutrition)</button>
                <button type="button" id="vc-btn-farm" class="vc-action-btn">Till N-P-K Rye Plot + Potash</button>
                <button type="button" id="vc-btn-skep" class="vc-action-btn">Place Populated Bee Skep</button>
            `;
            actionsEl.querySelector('#vc-btn-meal').onclick = () => {
                const foodKey = ['sealed_crock', 'cooked_meat', 'milk_bucket', 'honeycomb', 'berries'].find(fk => invCount(player, fk) >= 1);
                if (!foodKey) {
                    statusEl.textContent = 'Need food (Sealed Crock, Cooked Meat, Milk, Honeycomb, or Berries) in inventory!';
                    return;
                }
                invTake(player, foodKey, 1, onInventoryChange);
                const nutMap = foodKey === 'sealed_crock' ? { protein: 40, veg: 40, grain: 40, fruit: 30, dairy: 30 }
                    : foodKey === 'milk_bucket' ? { dairy: 50 }
                    : foodKey === 'cooked_meat' ? { protein: 50 }
                    : { fruit: 40 };
                if (window.AE.applyFoodNutrition) {
                    window.AE.applyFoodNutrition(player, nutMap, 100);
                    const b = window.AE.getNutritionMaxHpBonus(player);
                    statusEl.textContent = `Ate ${foodKey.replace('_', ' ')}! Nutrition Max HP bonus: +${b.toFixed(1)} HP.`;
                }
                renderVoxelCanvas();
            };
            actionsEl.querySelector('#vc-btn-farm').onclick = () => {
                if (invCount(player, 'dirt') < 2) {
                    statusEl.textContent = 'Need at least 2× Earth Block (dirt) in inventory to build an N-P-K Farmland Plot!';
                    return;
                }
                invTake(player, 'dirt', 2, onInventoryChange);
                const pos = getPlacementPos(player);
                const pl = window.AE.createFarmlandPlot(world, pos.wx, pos.wy, pos.wz, 'high', 'rye', 75);
                if (invCount(player, 'potash') >= 1) {
                    invTake(player, 'potash', 1, onInventoryChange);
                    window.AE.applyFertilizer(pl, 'potash');
                }
                pl.mesh = spawnV10WorldMesh('farmland', pos.wx, pos.wy, pos.wz, activeUI.engine);
                statusEl.textContent = `Built 3D N-P-K Rye Plot (${pl.soilTier}, Max K ${pl.maxK}%).`;
                renderVoxelCanvas();
            };
            actionsEl.querySelector('#vc-btn-skep').onclick = () => {
                const matKey = invCount(player, 'dry_grass') >= 2 ? 'dry_grass' : (invCount(player, 'fiber') >= 2 ? 'fiber' : null);
                if (!matKey) {
                    statusEl.textContent = 'Need 2× Dry Grass or Plant Fiber to weave and place a Bee Skep!';
                    return;
                }
                invTake(player, matKey, 2, onInventoryChange);
                const pos = getPlacementPos(player);
                const sk = window.AE.createBeeSkep(world, pos.wx, pos.wy, pos.wz, 18, 0);
                sk.mesh = spawnV10WorldMesh('bee_skep', pos.wx, pos.wy, pos.wz, activeUI.engine);
                statusEl.textContent = `Placed 3D Bee Skep (18 flowers → swarms in ${sk.daysToSwarm.toFixed(1)} days).`;
                renderVoxelCanvas();
            };
            renderVoxelCanvas();
        } else if (newTab === 'power') {
            if (secLbl) secLbl.textContent = 'Windmill Power & 16³ Chisel';
            brushRow.classList.add('hidden');
            matSel.classList.add('hidden');
            recSel.classList.add('hidden');
            const netCfg = {
                windmills: [{ y: 58, sailSets: 5, isLarge: false, windFrac: 0.72, turbulent: false }],
                axles: 6, angledGears: 2, largeGearMode: 'torque',
                machines: ['quern', 'helve_hammer', 'pulverizer']
            };
            const blk = window.AE.createChiselBlock ? window.AE.createChiselBlock('stone_bricks') : { voxels: new Uint8Array(4096).fill(1), filledCount: 4096, materials: ['stone_bricks'] };
            activeUI.session = {
                mode: 'chisel_power',
                size: 16,
                netCfg,
                netResult: window.AE.solveMechanicalNetwork ? window.AE.solveMechanicalNetwork(netCfg) : { effectiveTorqueKN: 0, speedMult: 1, maxWindPct: 0, activeMachines: [] },
                chiselBlock: blk,
                chiselBrush: 2
            };
            statusEl.textContent = 'Click the 16×16 block face to carve micro-voxels, or switch the 5.5× Large Gear ratio.';
            actionsEl.innerHTML = `
                <button type="button" id="vc-btn-gear" class="vc-action-btn">Toggle 5.5× Gear (Torque / Speed)</button>
                <button type="button" id="vc-btn-addwm" class="vc-action-btn">Upgrade Large Windmill (10 Sails)</button>
                <button type="button" id="vc-btn-carve" class="vc-action-btn">Carve Archway (Check Insulation)</button>
            `;
            actionsEl.querySelector('#vc-btn-gear').onclick = () => {
                activeUI.session.netCfg.largeGearMode = activeUI.session.netCfg.largeGearMode === 'torque' ? 'speed' : 'torque';
                activeUI.session.netResult = window.AE.solveMechanicalNetwork(activeUI.session.netCfg);
                statusEl.textContent = `Gear set to ${activeUI.session.netCfg.largeGearMode.toUpperCase()}: ${activeUI.session.netResult.effectiveTorqueKN} kN @ ${activeUI.session.netResult.speedMult}× speed.`;
                renderVoxelCanvas();
            };
            actionsEl.querySelector('#vc-btn-addwm').onclick = () => {
                if (invCount(player, 'windmill_rotor') < 1) {
                    statusEl.textContent = 'Need 1× Windmill Rotor in inventory (craft at Crafting Table) to erect Windmill!';
                    return;
                }
                invTake(player, 'windmill_rotor', 1, onInventoryChange);
                const pos = getPlacementPos(player);
                spawnV10WorldMesh('windmill', pos.wx, pos.wy, pos.wz, activeUI.engine);
                activeUI.session.netCfg.windmills[0] = { y: Math.max(58, Math.floor(pos.wy) + 12), sailSets: 10, isLarge: true, windFrac: 0.80, turbulent: false };
                activeUI.session.netResult = window.AE.solveMechanicalNetwork(activeUI.session.netCfg);
                statusEl.textContent = `Erected 3D Windmill Tower → ${activeUI.session.netResult.effectiveTorqueKN} kN!`;
                renderVoxelCanvas();
            };
            actionsEl.querySelector('#vc-btn-carve').onclick = () => {
                if (invCount(player, 'chisel') < 1) {
                    statusEl.textContent = 'Need an Iron Chisel in inventory to carve 16×16×16 micro-blocks!';
                    return;
                }
                if (window.AE.chiselEditVoxel) {
                    for (let y = 0; y < 8; y++) for (let x = 6; x < 10; x++) window.AE.chiselEditVoxel(activeUI.session.chiselBlock, x, y, 0, 0, 1);
                    const ins = window.AE.checkChiselRoomInsulation(activeUI.session.chiselBlock);
                    statusEl.textContent = `Carved archway with Chisel: ${ins.volumePct}% vol · Insulation: ${ins.insulates ? 'PASS' : 'FAIL'}.`;
                }
                renderVoxelCanvas();
            };
            renderVoxelCanvas();
        } else {
            if (secLbl) secLbl.textContent = 'Pit Kilns & Charcoal Pits';
            brushRow.classList.add('hidden');
            matSel.classList.add('hidden');
            recSel.classList.add('hidden');
            activeUI.session = { mode: 'kiln_view', size: 1 };
            statusEl.textContent = 'Build a 1×1 Pit Kiln (10 grass + 8 sticks + fuel) or Charcoal Pit (seal within 30s).';
            actionsEl.innerHTML = `
                <button type="button" id="vc-btn-kiln" class="vc-action-btn">Place &amp; Light Pit Kiln</button>
                <button type="button" id="vc-btn-cpit" class="vc-action-btn">Ignite Charcoal Pit</button>
                <button type="button" id="vc-btn-seal" class="vc-action-btn">Seal Active Charcoal Pit</button>
            `;
            actionsEl.querySelector('#vc-btn-kiln').onclick = () => {
                const rawKey = Object.keys(CLAY_RECIPES).find(rk => invCount(player, rk) >= 1);
                if (!rawKey) {
                    statusEl.textContent = 'Need a raw clay item (e.g. Raw Crucible / Mold / Crock) in inventory first!';
                    return;
                }
                const fuelKey = ['charcoal', 'coal', 'oak_log', 'pine_log'].find(fk => invCount(player, fk) >= 1);
                if (!fuelKey) {
                    statusEl.textContent = 'Need at least 1× fuel (Charcoal, Coal, or Log) to fire the Pit Kiln!';
                    return;
                }
                invTake(player, rawKey, 1, onInventoryChange);
                invTake(player, fuelKey, 1, onInventoryChange);
                const pos = getPlacementPos(player);
                const k = createPitKiln(world, pos.wx, pos.wy, pos.wz, rawKey, fuelKey);
                advancePitKilnLoad(k, 'all');
                ignitePitKiln(k);
                k.mesh = spawnV10WorldMesh('pit_kiln', pos.wx, pos.wy, pos.wz, activeUI.engine);
                statusEl.textContent = `Built & lit 3D Pit Kiln (${k.firedOutput} · ${k.durationHours}h ${fuelKey}). Keep roofed!`;
                if (showToast) showToast(`Lit 1×1 Pit Kiln for ${k.firedOutput}!`);
                renderVoxelCanvas();
            };
            actionsEl.querySelector('#vc-btn-cpit').onclick = () => {
                const logKey = ['oak_log', 'pine_log', 'birch_log', 'ancient_log', 'redwood_log', 'jungle_log', 'swamp_log', 'acacia_log'].find(lk => invCount(player, lk) >= 2);
                if (!logKey) {
                    statusEl.textContent = 'Need at least 2× Timber Logs in inventory to stack a Charcoal Pit!';
                    return;
                }
                invTake(player, logKey, 2, onInventoryChange);
                const pos = getPlacementPos(player);
                const pit = createCharcoalPit(world, pos.wx, pos.wy, pos.wz, 2);
                pit.mesh = spawnV10WorldMesh('charcoal_pit', pos.wx, pos.wy, pos.wz, activeUI.engine);
                statusEl.textContent = `Built 3D Charcoal Pit (${pit.stacks} stacks)! Seal within 30s or it burns to ash.`;
                if (showToast) showToast('Charcoal Pit ignited! Seal it within 30 seconds!');
                renderVoxelCanvas();
            };
            actionsEl.querySelector('#vc-btn-seal').onclick = () => {
                const pit = (world.charcoalPits || []).find(p => p.state === 'ignited_unsealed');
                if (pit && sealCharcoalPit(pit)) {
                    statusEl.textContent = `Charcoal Pit sealed airtight! Smoldering for 18h (yields ${pit.stacks * 4}–${pit.stacks * 7} charcoal).`;
                    if (showToast) showToast('Charcoal Pit sealed airtight! Smoldering for 18h.');
                } else {
                    statusEl.textContent = 'No unsealed Charcoal Pit active — ignite one first.';
                }
                renderVoxelCanvas();
            };
            renderVoxelCanvas();
        }
    }

    function startSession() {
        if (activeUI.tab === 'knap') {
            activeUI.session = createKnapSession(matSel.value, recSel.value);
            statusEl.textContent = activeUI.session.error || 'Click outside the orange outline to chip excess stone (disconnected islands break off).';
        } else if (activeUI.tab === 'clay') {
            activeUI.session = createClaySession(matSel.value, recSel.value);
            statusEl.textContent = activeUI.session.error || `Layer 1/${activeUI.session.layerCount}: Click green voxels to sculpt clay. Press F or use buttons for brush size.`;
        } else if (activeUI.tab === 'smith' && window.AE.createSmithingSession) {
            activeUI.session = window.AE.createSmithingSession(matSel.value, recSel.value, 920, 3);
            statusEl.textContent = activeUI.session.error || `Forging ${activeUI.session.metal.name} at 920°C (Tier 3 Anvil). Use Split on purple slag, Hit/Upset on hot metal.`;
        }
        renderVoxelCanvas();
    }

    matSel.onchange = startSession;
    recSel.onchange = startSession;

    modal.querySelectorAll('.vc-tab').forEach(btn => {
        btn.onclick = () => rebuildTab(btn.dataset.vcTab);
    });
    modal.querySelectorAll('.vc-brush').forEach(btn => {
        btn.onclick = () => {
            if (!activeUI.session || activeUI.session.mode !== 'clay') return;
            activeUI.session.brush = btn.dataset.brush;
            modal.querySelectorAll('.vc-brush').forEach(b => b.classList.toggle('active', b === btn));
            if (btn.dataset.brush === 'copy') {
                clayApplyBrush(activeUI.session, 0, 0, 'add');
                renderVoxelCanvas();
            }
        };
    });

    canvas.onclick = (e) => {
        const s = activeUI.session;
        if (!s || s.error || s.mode === 'kiln_view' || s.mode === 'steel_view' || s.mode === 'eco_view') return;
        const rect = canvas.getBoundingClientRect();
        const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
        const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
        const pad = 24;
        const cell = (canvas.width - pad * 2) / s.size;
        const gx = Math.floor((sx - pad) / cell);
        const gz = Math.floor((sy - pad) / cell);

        if (s.mode === 'knap') {
            if (invCount(player, s.stoneId) < 1) {
                statusEl.textContent = `Need at least 1× ${s.stoneId} in inventory to knap!`;
                return;
            }
            const res = knapRemoveVoxel(s, gx, gz);
            if (res.changed) {
                if (window.AE.soundEngine && window.AE.soundEngine.playTone) window.AE.soundEngine.playTone(540 + Math.random() * 120, 0.06, 'triangle', 0.06);
                statusEl.textContent = res.completed
                    ? `Knapped ${s.recipe.name}! Consumed 1× ${s.stoneId}. Haft with a stick (B).`
                    : `Chipped ${res.removed} voxel(s) · ${res.remainingExcess} excess left.`;
                if (res.completed && invTake(player, s.stoneId, 1, onInventoryChange) && window.AE.addItem) {
                    window.AE.addItem(player, s.recipe.output, s.recipe.count || 1, onInventoryChange);
                    if (showToast) showToast(`Knapped ${s.recipe.name}! Press B to haft with a stick.`);
                }
            }
        } else if (s.mode === 'clay') {
            if (invCount(player, s.clayId) < 2) {
                statusEl.textContent = `Need at least 2× ${s.clayId.replace('_', ' ')} in inventory to form clay!`;
                return;
            }
            const res = clayApplyBrush(s, gx, gz, 'add');
            if (res.changed) {
                if (window.AE.soundEngine && window.AE.soundEngine.playTone) window.AE.soundEngine.playTone(220, 0.05, 'sine', 0.05);
                statusEl.textContent = res.completed
                    ? `Formed ${s.recipe.name}! Consumed 2× ${s.clayId.replace('_', ' ')}. Fire in a Pit Kiln.`
                    : `Layer ${s.layerIndex + 1}/${s.layerCount} (${s.brush} brush)`;
                if (res.completed && invTake(player, s.clayId, 2, onInventoryChange) && window.AE.addItem) {
                    window.AE.addItem(player, s.recipe.output, s.recipe.count || 1, onInventoryChange);
                    if (showToast) showToast(`Formed ${s.recipe.name}! Fire it in a 1×1 Pit Kiln.`);
                }
            }
        } else if (s.mode === 'chisel_power' && window.AE.chiselEditVoxel) {
            const cPadX = 56, cPadY = 86, cSize = 272;
            const step = cSize / 16;
            const cx = Math.floor((sx - cPadX) / step);
            const cy = 15 - Math.floor((sy - cPadY) / step);
            if (cx >= 0 && cx < 16 && cy >= 0 && cy < 16) {
                window.AE.chiselEditVoxel(s.chiselBlock, cx, cy, 0, 0, s.chiselBrush || 2);
                const ins = window.AE.checkChiselRoomInsulation(s.chiselBlock);
                statusEl.textContent = `Chiseled (${cx},${cy}): ${ins.volumePct}% vol · ${ins.insulates ? 'INSULATING' : 'NON-INSULATING'}`;
            }
        } else if (s.mode === 'smith' && window.AE.smithHammerStrike) {
            const reqItem = s.metalKey === 'iron_bloom' ? 'iron_bloom' : (s.metalKey === 'blister_steel' ? 'blister_steel' : (s.metal && s.metal.ingot ? s.metal.ingot : 'copper_ingot'));
            if (invCount(player, reqItem) < 1) {
                statusEl.textContent = `Need 1× ${reqItem.replace(/_/g, ' ')} in inventory to smith on the Anvil!`;
                return;
            }
            const res = window.AE.smithHammerStrike(s, gx, gz);
            if (res.changed) {
                if (window.AE.soundEngine && window.AE.soundEngine.playAnvilStrike) window.AE.soundEngine.playAnvilStrike();
                statusEl.textContent = res.completed
                    ? `Forged ${s.output}! Consumed 1× ${reqItem.replace(/_/g, ' ')}.`
                    : `Anvil strike! Slag: ${res.slag} · Missing: ${res.missing} · Excess: ${res.excess}`;
                if (res.completed && invTake(player, reqItem, 1, onInventoryChange) && window.AE.addItem) {
                    window.AE.addItem(player, s.output, 1, onInventoryChange);
                    if (showToast) showToast(`Smithed ${s.output} on the Anvil!`);
                }
            }
        }
        renderVoxelCanvas();
    };

    modal.querySelector('#vc-close').onclick = closeVoxelCraftUI;
    rebuildTab(activeUI.tab);
}

function closeVoxelCraftUI() {
    const modal = document.getElementById('voxel-craft-modal');
    if (modal) modal.classList.add('hidden');
    activeUI = null;
}

function isVoxelCraftOpen() {
    const modal = document.getElementById('voxel-craft-modal');
    return Boolean(modal && !modal.classList.contains('hidden'));
}

    Object.assign(window.AE, {
        KNAPPABLE_STONES, KNAP_RECIPES, CLAY_RECIPES, PIT_KILN_FUELS,
        createKnapSession, knapRemoveVoxel,
        createClaySession, clayApplyBrush,
        createPitKiln, advancePitKilnLoad, ignitePitKiln,
        createCharcoalPit, sealCharcoalPit,
        updateVoxelCraftWorld,
        openVoxelCraftUI, closeVoxelCraftUI, isVoxelCraftOpen
    });
})();
