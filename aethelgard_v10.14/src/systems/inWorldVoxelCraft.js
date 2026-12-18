// Module: src/systems/inWorldVoxelCraft.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.1 — Authentic Vintage Story In-World 3D Ground Knapping
// (10x10 physical voxels + excess wireframes + island break-off) &
// In-World 3D Layer-by-Layer Clay Forming (16x16xN rising 3D pottery!)
// ============================================================================

let activeSurface = null;
let isPainting = false;
let hoverCellKey = '';

function ensureFloatingHUD() {
    let bar = document.getElementById('vs-ground-hud');
    if (!bar) {
        bar = document.createElement('div');
        bar.id = 'vs-ground-hud';
        bar.className = 'vs-ground-hud hidden';
        document.body.appendChild(bar);
    }
    let picker = document.getElementById('vs-recipe-picker');
    if (!picker) {
        picker = document.createElement('div');
        picker.id = 'vs-recipe-picker';
        picker.className = 'vs-recipe-picker hidden';
        document.body.appendChild(picker);
    }
    return { bar, picker };
}

function getGroundPlacementPos(player, world, engine, raycaster, pointer) {
    const px = Math.floor(player.pos.x);
    const pz = Math.floor(player.pos.z);
    // Prefer targeted solid block top ONLY if it is NOT the player's own tile and within 4.5 blocks
    if (window.AE.getTargetedBlock && raycaster && pointer && engine) {
        const hit = window.AE.getTargetedBlock(player, world, engine, raycaster, pointer);
        if (hit && !(hit.x === px && hit.z === pz) && Math.hypot(hit.x + 0.5 - player.pos.x, hit.z + 0.5 - player.pos.z) <= 4.8) {
            return { wx: hit.x, wy: hit.y + 1, wz: hit.z };
        }
    }
    // Place cleanly 1-2 blocks in front/beside the player on a clear ground tile
    const yaw = typeof player.facing === 'number' ? player.facing : 0;
    let wx = Math.floor(player.pos.x + Math.sin(yaw) * 1.6);
    let wz = Math.floor(player.pos.z + Math.cos(yaw) * 1.6);
    if (wx === px && wz === pz) { wx = px + 1; wz = pz + 1; }
    let wy = Math.floor(player.pos.y);
    if (window.AE.getColumnSurfaceY) {
        const sy = window.AE.getColumnSurfaceY(world, wx, wz);
        if (typeof sy === 'number' && Math.abs(sy - wy) <= 3) wy = sy;
    }
    return { wx, wy, wz };
}

function clearInWorldCraft(engine) {
    isPainting = false;
    hoverCellKey = '';
    if (activeSurface && activeSurface.group && engine && engine.propsGroup) {
        engine.propsGroup.remove(activeSurface.group);
        activeSurface.group.traverse(obj => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
                if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
                else obj.material.dispose();
            }
        });
    }
    if (activeSurface && activeSurface.prevZoom && engine && engine.camState) {
        engine.camState.maxZoom = activeSurface.prevMaxZoom || 2.25;
        engine.camState.targetZoom = activeSurface.prevZoom;
        engine.camState.zoom = activeSurface.prevZoom;
        if (engine.applyFrustum) engine.applyFrustum();
    }
    activeSurface = null;
    const bar = document.getElementById('vs-ground-hud');
    const picker = document.getElementById('vs-recipe-picker');
    if (bar) bar.classList.add('hidden');
    if (picker) picker.classList.add('hidden');
}

function renderGroundHUD() {
    const { bar } = ensureFloatingHUD();
    if (!activeSurface || !activeSurface.session) {
        bar.classList.add('hidden');
        return;
    }
    bar.classList.remove('hidden');
    const s = activeSurface.session;
    if (s.mode === 'knap') {
        let excess = 0;
        for (let i = 0; i < 100; i++) if (s.voxels[i] === 1 && s.target[i] === 0) excess++;
        bar.innerHTML = `
            <div class="vs-gh-title">Knapping surface · Output: <strong>${s.recipe.name}</strong></div>
            <div class="vs-gh-sub">Left-Click &amp; drag amber-outlined excess voxels to chip (${excess} left) · <button type="button" id="vs-gh-cancel" class="vs-gh-btn">Cancel (Esc)</button></div>
        `;
    } else if (s.mode === 'clay') {
        bar.innerHTML = `
            <div class="vs-gh-title">Clay forming · Layer <strong>${s.layerIndex + 1}/${s.layerCount}</strong> · Output: <strong>${s.recipe.name}</strong></div>
            <div class="vs-gh-sub">
                Click/drag green 3D guides to sculpt · Brush (F):
                <button type="button" class="vs-gh-btn ${s.brush === '1x1' ? 'active' : ''}" data-vs-brush="1x1">1×1</button>
                <button type="button" class="vs-gh-btn ${s.brush === '2x2' ? 'active' : ''}" data-vs-brush="2x2">2×2</button>
                <button type="button" class="vs-gh-btn ${s.brush === '3x3' ? 'active' : ''}" data-vs-brush="3x3">3×3</button>
                <button type="button" class="vs-gh-btn ${s.brush === 'copy' ? 'active' : ''}" data-vs-brush="copy">Copy Layer</button>
                <button type="button" id="vs-gh-cancel" class="vs-gh-btn">Cancel (Esc)</button>
            </div>
        `;
        bar.querySelectorAll('[data-vs-brush]').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                s.brush = btn.dataset.vsBrush;
                if (s.brush === 'copy' && window.AE.clayApplyBrush) {
                    const res = window.AE.clayApplyBrush(s, 0, 0, 'add');
                    rebuildSurfaceMeshes();
                    if (res.completed) finishActiveCraft();
                }
                renderGroundHUD();
            };
        });
    }
    const cancelBtn = bar.querySelector('#vs-gh-cancel');
    if (cancelBtn) {
        cancelBtn.onclick = (e) => {
            e.stopPropagation();
            clearInWorldCraft(activeSurface.engine);
        };
    }
}

function rebuildSurfaceMeshes() {
    if (!activeSurface || !activeSurface.group || !activeSurface.session) return;
    const grp = activeSurface.group;
    while (grp.children.length > 0) {
        const ch = grp.children.pop();
        if (ch.geometry) ch.geometry.dispose();
        if (ch.material) {
            if (Array.isArray(ch.material)) ch.material.forEach(m => m.dispose());
            else ch.material.dispose();
        }
    }
    activeSurface.hitMeshes = [];

    const s = activeSurface.session;
    const pad = 0.05;
    const span = 1.0 - pad * 2;
    const cell = span / s.size;
    const voxH = s.mode === 'knap' ? 0.075 : 0.0625;

    if (s.mode === 'knap') {
        const baseColor = s.stoneId === 'obsidian' ? 0x2d2140 : (s.stoneId === 'flint' ? 0x4b535e : (s.stoneId === 'basalt' ? 0x3b3f47 : 0x73787d));
        const voxelGeo = new THREE.BoxGeometry(cell * 0.96, voxH, cell * 0.96);
        const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(cell * 0.99, voxH * 1.05, cell * 0.99));
        const solidMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.78, metalness: 0.08 });
        const excessMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.85, metalness: 0.04 });
        const outlineMat = new THREE.LineBasicMaterial({ color: 0xe5c07b });

        for (let z = 0; z < 10; z++) {
            for (let x = 0; x < 10; x++) {
                const idx = z * 10 + x;
                if (s.voxels[idx] !== 1) continue;
                const isTarget = s.target[idx] === 1;
                const px = pad + (x + 0.5) * cell;
                const pz = pad + (z + 0.5) * cell;
                const mesh = new THREE.Mesh(voxelGeo, isTarget ? solidMat : excessMat);
                mesh.position.set(px, voxH * 0.5 + 0.008, pz);
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                mesh.userData = { gx: x, gz: z, isTarget };
                grp.add(mesh);
                activeSurface.hitMeshes.push(mesh);

                // Vintage Story style: crisp amber/tan wireframe ONLY on excess voxels to cut away!
                if (!isTarget) {
                    const wire = new THREE.LineSegments(edgeGeo, outlineMat);
                    wire.position.copy(mesh.position);
                    grp.add(wire);
                }
            }
        }
    } else if (s.mode === 'clay') {
        const clayColor = s.clayId === 'blue_clay' ? 0x627380 : (s.clayId === 'fire_clay' ? 0x8c8373 : 0xa85a40);
        const voxelGeo = new THREE.BoxGeometry(cell * 0.96, voxH, cell * 0.96);
        const guideGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(cell * 0.94, voxH * 0.94, cell * 0.94));
        const clayMat = new THREE.MeshStandardMaterial({ color: clayColor, roughness: 0.82, metalness: 0.02 });
        const greenLineMat = new THREE.LineBasicMaterial({ color: 0x22c55e });
        const hitPlaneMat = new THREE.MeshBasicMaterial({ visible: false });

        // Render all placed 3D clay voxels across layers 0..layerIndex (pot grows physically upward!)
        for (let L = 0; L <= s.layerIndex; L++) {
            const arr = s.layers[L];
            const py = L * voxH + voxH * 0.5 + 0.006;
            for (let z = 0; z < 16; z++) {
                for (let x = 0; x < 16; x++) {
                    if (arr[z * 16 + x] === 1) {
                        const m = new THREE.Mesh(voxelGeo, clayMat);
                        m.position.set(pad + (x + 0.5) * cell, py, pad + (z + 0.5) * cell);
                        m.castShadow = true;
                        m.receiveShadow = true;
                        grp.add(m);
                    }
                }
            }
        }

        // Render bright green 3D wireframe guides & raycast targets on the current active layer
        const curL = s.layerIndex;
        const curArr = s.layers[curL];
        const tgtArr = s.targets[curL];
        const curPy = curL * voxH + voxH * 0.5 + 0.008;
        for (let z = 0; z < 16; z++) {
            for (let x = 0; x < 16; x++) {
                const idx = z * 16 + x;
                if (tgtArr[idx] === 1 && curArr[idx] === 0) {
                    const px = pad + (x + 0.5) * cell;
                    const pz = pad + (z + 0.5) * cell;
                    const wire = new THREE.LineSegments(guideGeo, greenLineMat);
                    wire.position.set(px, curPy, pz);
                    grp.add(wire);

                    const hitBox = new THREE.Mesh(voxelGeo, hitPlaneMat);
                    hitBox.position.set(px, curPy, pz);
                    hitBox.userData = { gx: x, gz: z, isTarget: true };
                    grp.add(hitBox);
                    activeSurface.hitMeshes.push(hitBox);
                }
            }
        }
    }

    // Hover highlight wireframe box
    const hoverGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(cell * 1.06, voxH * 1.15, cell * 1.06));
    const hoverBox = new THREE.LineSegments(hoverGeo, new THREE.LineBasicMaterial({ color: 0xffffff }));
    hoverBox.visible = false;
    grp.add(hoverBox);
    activeSurface.hoverBox = hoverBox;
}

function finishActiveCraft() {
    if (!activeSurface || !activeSurface.session) return;
    const { session, player, engine, particles, onInventoryChange, showToast, spawnFloatingPopup, pos } = activeSurface;
    const costId = session.mode === 'knap' ? session.stoneId : session.clayId;
    const costQty = session.mode === 'knap' ? 1 : 2;
    if (window.AE.consumeItem) window.AE.consumeItem(player, costId, costQty, onInventoryChange);
    if (window.AE.addItem) window.AE.addItem(player, session.recipe.output, session.recipe.count || 1, onInventoryChange);
    if (particles) {
        const col = session.mode === 'knap' ? 0x94a3b8 : 0xb45309;
        particles.spawnBurst(new THREE.Vector3(pos.wx + 0.5, pos.wy + 0.25, pos.wz + 0.5), col, 14, { gravity: 6, upVel: 2.0, spread: 1.5 });
    }
    if (window.AE.soundEngine && window.AE.soundEngine.playTone) window.AE.soundEngine.playTone(620, 0.14, 'triangle', 0.08);
    if (spawnFloatingPopup) spawnFloatingPopup(new THREE.Vector3(pos.wx + 0.5, pos.wy + 0.6, pos.wz + 0.5), `+${session.recipe.count || 1} ${session.recipe.name}`, 'loot');
    if (showToast) {
        showToast(session.mode === 'knap'
            ? `Knapped ${session.recipe.name}! Open Hand Crafting (B) to bind with a stick.`
            : `Formed ${session.recipe.name}! Fire it in a Pit Kiln (N → Kilns & Pits).`);
    }
    clearInWorldCraft(engine);
}

function startInWorldGroundCraft(mode, materialId, player, world, engine, particles, raycaster, pointer, onInventoryChange, showToast, spawnFloatingPopup) {
    if (!engine || !engine.propsGroup) return false;
    const needQty = mode === 'knap' ? 1 : 2;
    const have = (player.inventory || []).reduce((s, it) => s + (it && it.id === materialId ? it.count : 0), 0);
    if (have < needQty) {
        if (showToast) showToast(`Need at least ${needQty}× ${materialId.replace(/_/g, ' ')} to start ${mode === 'knap' ? 'knapping' : 'clay forming'}.`);
        return false;
    }

    clearInWorldCraft(engine);
    if (typeof document !== 'undefined') {
        if (document.pointerLockElement && document.exitPointerLock) {
            try { document.exitPointerLock(); } catch {}
        }
        if (document.body) document.body.style.cursor = 'default';
    }
    const pos = getGroundPlacementPos(player, world, engine, raycaster, pointer);
    const group = new THREE.Group();
    group.position.set(pos.wx, pos.wy, pos.wz);
    engine.propsGroup.add(group);

    // Show initial raw stone slab / clay lump on the ground while picking recipe
    const slabCol = mode === 'knap' ? (materialId === 'obsidian' ? 0x2d2140 : 0x4b535e) : (materialId === 'blue_clay' ? 0x627380 : (materialId === 'fire_clay' ? 0x8c8373 : 0xa85a40));
    const slab = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.08, 0.9),
        new THREE.MeshStandardMaterial({ color: slabCol, roughness: 0.82 })
    );
    slab.position.set(0.5, 0.045, 0.5);
    group.add(slab);

    let prevZoom = null, prevMaxZoom = null;
    if (engine && engine.camState && engine.camState.mode === 'iso') {
        prevZoom = engine.camState.zoom;
        prevMaxZoom = engine.camState.maxZoom;
        engine.camState.maxZoom = 7.0;
        engine.camState.targetZoom = 6.2;
        engine.camState.zoom = 6.2;
        if (engine.applyFrustum) engine.applyFrustum();
    }
    activeSurface = {
        mode, materialId, pos, group, hitMeshes: [], hoverBox: null, session: null,
        prevZoom, prevMaxZoom,
        player, world, engine, particles, onInventoryChange, showToast, spawnFloatingPopup
    };

    // Open compact Vintage Story floating Select Recipe picker
    const { picker } = ensureFloatingHUD();
    const recipes = mode === 'knap' ? (window.AE.KNAP_RECIPES || {}) : (window.AE.CLAY_RECIPES || {});
    const entries = Object.entries(recipes).filter(([, r]) => {
        if (mode === 'knap' && r.flintOnly && materialId !== 'flint') return false;
        if (mode === 'clay' && r.fireClayOnly && materialId !== 'fire_clay') return false;
        return true;
    });

    picker.innerHTML = `
        <div class="vs-rp-head">
            <span>Select ${mode === 'knap' ? 'Knapping' : 'Clay Forming'} Recipe</span>
            <button type="button" id="vs-rp-close" class="vs-gh-btn">✕</button>
        </div>
        <div class="vs-rp-grid">
            ${entries.map(([key, r]) => `<button type="button" class="vs-rp-item" data-vs-rec="${key}">${r.name}</button>`).join('')}
        </div>
    `;
    picker.classList.remove('hidden');

    picker.querySelector('#vs-rp-close').onclick = (e) => {
        e.stopPropagation();
        clearInWorldCraft(engine);
    };
    picker.querySelectorAll('[data-vs-rec]').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            const key = btn.dataset.vsRec;
            const sess = mode === 'knap'
                ? window.AE.createKnapSession(materialId, key)
                : window.AE.createClaySession(materialId, key);
            if (!sess || sess.error) {
                if (showToast) showToast(sess ? sess.error : 'Cannot start recipe.');
                return;
            }
            activeSurface.session = sess;
            picker.classList.add('hidden');
            rebuildSurfaceMeshes();
            renderGroundHUD();
        };
    });
    return true;
}

function handleInWorldCraftPointer(type, e, engine, raycaster, pointer) {
    if (!activeSurface || !activeSurface.session || !activeSurface.hitMeshes.length) return false;
    const cam = engine.activeCamera;
    if (!cam) return false;

    const rayPt = (engine.camState && engine.camState.mode === 'fp' && document.pointerLockElement)
        ? new THREE.Vector2(0, 0)
        : pointer;
    raycaster.setFromCamera(rayPt, cam);
    const hits = raycaster.intersectObjects(activeSurface.hitMeshes, false);

    if (type === 'move') {
        if (hits.length > 0) {
            const h = hits[0].object;
            if (activeSurface.hoverBox) {
                activeSurface.hoverBox.position.copy(h.position);
                activeSurface.hoverBox.visible = true;
            }
            if (isPainting) {
                const key = `${h.userData.gx},${h.userData.gz}`;
                if (key !== hoverCellKey) {
                    hoverCellKey = key;
                    applyStrikeAt(h.userData.gx, h.userData.gz, hits[0].point);
                }
                return true;
            }
            return false;
        }
        if (activeSurface.hoverBox) activeSurface.hoverBox.visible = false;
        return isPainting;
    }

    if (type === 'down') {
        if (hits.length > 0) {
            isPainting = true;
            const h = hits[0].object;
            hoverCellKey = `${h.userData.gx},${h.userData.gz}`;
            applyStrikeAt(h.userData.gx, h.userData.gz, hits[0].point);
            return true;
        }
        return false;
    }

    if (type === 'up') {
        const was = isPainting;
        isPainting = false;
        hoverCellKey = '';
        return was;
    }
    return false;
}

function applyStrikeAt(gx, gz, worldPt) {
    if (!activeSurface || !activeSurface.session) return;
    const s = activeSurface.session;
    if (s.mode === 'knap') {
        const res = window.AE.knapRemoveVoxel(s, gx, gz);
        if (res.changed) {
            if (window.AE.soundEngine && window.AE.soundEngine.playTone) {
                window.AE.soundEngine.playTone(res.removed > 1 ? 420 : 580 + Math.random() * 140, 0.07, 'triangle', 0.08);
            }
            if (activeSurface.particles && worldPt) {
                activeSurface.particles.spawnBurst(worldPt, 0x94a3b8, Math.min(18, 3 + res.removed * 2), { gravity: 7, upVel: 1.6, spread: 1.1 });
            }
            if (res.completed) {
                finishActiveCraft();
                return;
            }
            rebuildSurfaceMeshes();
            renderGroundHUD();
        }
    } else if (s.mode === 'clay') {
        const res = window.AE.clayApplyBrush(s, gx, gz, 'add');
        if (res.changed) {
            if (window.AE.soundEngine && window.AE.soundEngine.playTone) {
                window.AE.soundEngine.playTone(210 + s.layerIndex * 22, 0.06, 'sine', 0.06);
            }
            if (activeSurface.particles && worldPt) {
                activeSurface.particles.spawnBurst(worldPt, 0xa85a40, 3, { gravity: 5, upVel: 0.8, spread: 0.6 });
            }
            if (res.completed) {
                finishActiveCraft();
                return;
            }
            rebuildSurfaceMeshes();
            renderGroundHUD();
        }
    }
}

function cycleInWorldClayBrush() {
    if (!activeSurface || !activeSurface.session || activeSurface.session.mode !== 'clay') return false;
    const order = ['1x1', '2x2', '3x3', 'copy'];
    const idx = order.indexOf(activeSurface.session.brush);
    activeSurface.session.brush = order[(idx + 1) % order.length];
    if (activeSurface.session.brush === 'copy' && window.AE.clayApplyBrush) {
        const res = window.AE.clayApplyBrush(activeSurface.session, 0, 0, 'add');
        rebuildSurfaceMeshes();
        if (res.completed) { finishActiveCraft(); return true; }
    }
    renderGroundHUD();
    return true;
}

function isInWorldCraftActive() {
    return Boolean(activeSurface);
}

    Object.assign(window.AE, {
        startInWorldGroundCraft,
        clearInWorldCraft,
        handleInWorldCraftPointer,
        cycleInWorldClayBrush,
        isInWorldCraftActive,
        getActiveInWorldCraft: () => activeSurface
    });
})();
