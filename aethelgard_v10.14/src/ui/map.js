// Module: src/ui/map.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD — Expansive Cartography World Map with Shaded Relief, Zoom &
// Automatic Non-Overlapping Biome Name Labels directly on the map!
// ============================================================================

const { CHUNK_SIZE } = window.AE;
const { sampleTerrainAt } = window.AE;
const { soundEngine } = window.AE;

const chunkCanvases = new Map();
let mapSpan = 260; // Default 520x520 block regional overview! (Zoomable 110..480)

// Cached regional cartography canvas to keep 60fps smooth while map dialog is open
let cachedMapKey = '';
let cachedMapCanvas = null;
let cachedLabels = [];
let cachedOriginX = 0;
let cachedOriginZ = 0;
let cachedOriginSpan = 160;

function clearMapCache() {
    chunkCanvases.clear();
    cachedMapKey = '';
    cachedLabels = [];
}

function paintChunkMap(cx, cz, hexGrid) {
    const key = `${cx},${cz}`;
    let c = chunkCanvases.get(key);
    if (!c) {
        c = document.createElement('canvas');
        c.width = CHUNK_SIZE;
        c.height = CHUNK_SIZE;
        chunkCanvases.set(key, c);
    }
    const ctx = c.getContext('2d');
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
            ctx.fillStyle = hexGrid[lx * CHUNK_SIZE + lz];
            ctx.fillRect(lx, lz, 1, 1);
        }
    }
}

function paintMapTile(wx, wz, hex) {
    const cx = Math.floor(wx / CHUNK_SIZE);
    const cz = Math.floor(wz / CHUNK_SIZE);
    const lx = wx - cx * CHUNK_SIZE;
    const lz = wz - cz * CHUNK_SIZE;
    const key = `${cx},${cz}`;
    let c = chunkCanvases.get(key);
    if (!c) {
        c = document.createElement('canvas');
        c.width = CHUNK_SIZE;
        c.height = CHUNK_SIZE;
        chunkCanvases.set(key, c);
    }
    const ctx = c.getContext('2d');
    ctx.fillStyle = hex;
    ctx.fillRect(lx, lz, 1, 1);
}

function hydrateSavedChunksOnMap(chunkKeys, seasonIndex) {
    for (let i = 0; i < chunkKeys.length; i++) {
        const [cx, cz] = chunkKeys[i].split(',').map(Number);
        if (chunkCanvases.has(chunkKeys[i])) continue;
        const hexes = new Array(CHUNK_SIZE * CHUNK_SIZE);
        const sx = cx * CHUNK_SIZE;
        const sz = cz * CHUNK_SIZE;
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
            for (let lz = 0; lz < CHUNK_SIZE; lz++) {
                const s = sampleTerrainAt(sx + lx, sz + lz, seasonIndex);
                hexes[lx * CHUNK_SIZE + lz] = s.mapHex;
            }
        }
        paintChunkMap(cx, cz, hexes);
    }
}

function blitVisibleChunks(ctx, px, pz, span, size) {
    const scale = size / (span * 2);
    const minCx = Math.floor((px - span) / CHUNK_SIZE);
    const maxCx = Math.floor((px + span) / CHUNK_SIZE);
    const minCz = Math.floor((pz - span) / CHUNK_SIZE);
    const maxCz = Math.floor((pz + span) / CHUNK_SIZE);

    ctx.imageSmoothingEnabled = false;
    const chunkPx = CHUNK_SIZE * scale;
    for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
            const c = chunkCanvases.get(`${cx},${cz}`);
            if (!c) continue;
            const dx = (cx * CHUNK_SIZE - px + span) * scale;
            const dz = (cz * CHUNK_SIZE - pz + span) * scale;
            ctx.drawImage(c, dx, dz, chunkPx + 0.5, chunkPx + 0.5);
        }
    }
}

function renderMinimap(player, world) {
    const canvas = document.getElementById('minimap-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const radius = Math.floor(w / 2);

    ctx.fillStyle = '#0b0e12';
    ctx.fillRect(0, 0, w, w);

    const px = Math.floor(player.pos.x);
    const pz = Math.floor(player.pos.z);

    blitVisibleChunks(ctx, px, pz, radius, w);

    for (const poi of world.pois.values()) {
        const sx = poi.wx - px + radius;
        const sz = poi.wz - pz + radius;
        if (sx >= 0 && sx < w && sz >= 0 && sz < w) {
            ctx.fillStyle = poi.type === 'waystone' ? '#56c2f0' : '#c4b59d';
            ctx.fillRect(sx - 1, sz - 1, 3, 3);
        }
    }

    ctx.fillStyle = '#e07b39';
    for (let i = 0; i < world.structures.length; i++) {
        const s = world.structures[i];
        const sx = s.wx - px + radius;
        const sz = s.wz - pz + radius;
        if (sx >= 0 && sx < w && sz >= 0 && sz < w) ctx.fillRect(sx - 1, sz - 1, 2, 2);
    }

    for (let i = 0; i < world.animals.length; i++) {
        const a = world.animals[i];
        const ax = Math.floor(a.pos.x) - px + radius;
        const az = Math.floor(a.pos.z) - pz + radius;
        if (ax >= 0 && ax < w && az >= 0 && az < w) {
            ctx.fillStyle = a.diet === 'carnivore' ? '#d6554e' : '#64b878';
            ctx.fillRect(ax, az, 1.5, 1.5);
        }
    }

    ctx.fillStyle = '#d49642';
    ctx.fillRect(radius - 1, radius - 1, 3, 3);
}

// Build shaded topographic biome atlas & flood-fill biome centroid labels
function buildCartographyOverview(px, pz, span, world) {
    const gridN = 144;
    if (!cachedMapCanvas) {
        cachedMapCanvas = document.createElement('canvas');
        cachedMapCanvas.width = gridN;
        cachedMapCanvas.height = gridN;
    }
    const octx = cachedMapCanvas.getContext('2d');
    const img = octx.createImageData(gridN, gridN);
    const data = img.data;

    const step = (span * 2) / gridN;
    const heights = new Uint8Array(gridN * gridN);
    const biomeIds = new Array(gridN * gridN);
    const biomeObjs = new Array(gridN * gridN);

    // 1. Sample regional terrain & biomes
    for (let gy = 0; gy < gridN; gy++) {
        const wz = Math.floor(pz - span + (gy + 0.5) * step);
        for (let gx = 0; gx < gridN; gx++) {
            const wx = Math.floor(px - span + (gx + 0.5) * step);
            const s = sampleTerrainAt(wx, wz, world.seasonIndex);
            const idx = gy * gridN + gx;
            heights[idx] = s.surfaceY;
            biomeIds[idx] = s.biome.id;
            biomeObjs[idx] = s.biome;
        }
    }

    // 2. Render topographic shaded relief (explored chunks crisp, uncharted softly muted)
    for (let gy = 0; gy < gridN; gy++) {
        const wz = Math.floor(pz - span + (gy + 0.5) * step);
        const cz = Math.floor(wz / CHUNK_SIZE);
        for (let gx = 0; gx < gridN; gx++) {
            const wx = Math.floor(px - span + (gx + 0.5) * step);
            const cx = Math.floor(wx / CHUNK_SIZE);
            const idx = gy * gridN + gx;
            const b = biomeObjs[idx];
            const h = heights[idx];
            const hL = gx > 0 ? heights[idx - 1] : h;
            const hU = gy > 0 ? heights[idx - gridN] : h;
            const slopeShade = 1.0 + Math.max(-0.24, Math.min(0.24, ((h - hL) + (h - hU)) * 0.045));
            const explored = world.exploredChunks.has(`${cx},${cz}`);
            const vis = explored ? 1.0 : 0.72;

            const hex = b.color;
            const r = Math.min(255, Math.max(0, Math.round(((hex >> 16) & 255) * slopeShade * vis)));
            const g = Math.min(255, Math.max(0, Math.round(((hex >> 8) & 255) * slopeShade * vis)));
            const bl = Math.min(255, Math.max(0, Math.round((hex & 255) * slopeShade * vis)));

            const p4 = idx * 4;
            data[p4] = r;
            data[p4 + 1] = g;
            data[p4 + 2] = bl;
            data[p4 + 3] = 255;
        }
    }
    octx.putImageData(img, 0, 0);

    // 3. Flood-fill contiguous biome clusters on a 36x36 downsampled grid for crisp biome name labels
    const cN = 36;
    const stride = gridN / cN;
    const visited = new Uint8Array(cN * cN);
    const clusters = [];

    for (let cy = 0; cy < cN; cy++) {
        for (let cx = 0; cx < cN; cx++) {
            const cIdx = cy * cN + cx;
            if (visited[cIdx]) continue;
            const gIdx = (cy * stride) * gridN + (cx * stride);
            const targetId = biomeIds[gIdx];
            const targetBiome = biomeObjs[gIdx];

            const queue = [cIdx];
            visited[cIdx] = 1;
            let sumX = 0, sumY = 0, count = 0;

            while (queue.length > 0) {
                const cur = queue.pop();
                const ux = cur % cN;
                const uy = (cur / cN) | 0;
                sumX += ux + 0.5;
                sumY += uy + 0.5;
                count++;

                const nbs = [[ux + 1, uy], [ux - 1, uy], [ux, uy + 1], [ux, uy - 1]];
                for (let k = 0; k < 4; k++) {
                    const nx = nbs[k][0], ny = nbs[k][1];
                    if (nx < 0 || nx >= cN || ny < 0 || ny >= cN) continue;
                    const nIdx = ny * cN + nx;
                    if (visited[nIdx]) continue;
                    if (biomeIds[(ny * stride) * gridN + (nx * stride)] === targetId) {
                        visited[nIdx] = 1;
                        queue.push(nIdx);
                    }
                }
            }

            if (count >= 4) {
                clusters.push({
                    label: targetBiome.short || targetBiome.name,
                    nx: (sumX / count) / cN,
                    ny: (sumY / count) / cN,
                    size: count
                });
            }
        }
    }

    // Sort largest regions first & greedily accept non-overlapping labels
    clusters.sort((a, b) => b.size - a.size);
    const placed = [];
    for (let i = 0; i < clusters.length && placed.length < 18; i++) {
        const cl = clusters[i];
        if (cl.nx < 0.08 || cl.nx > 0.92 || cl.ny < 0.06 || cl.ny > 0.94) continue;
        let overlaps = false;
        for (let j = 0; j < placed.length; j++) {
            if (Math.abs(cl.nx - placed[j].nx) < 0.16 && Math.abs(cl.ny - placed[j].ny) < 0.065) {
                overlaps = true;
                break;
            }
        }
        if (!overlaps) placed.push(cl);
    }
    cachedLabels = placed;
}

function renderFullWorldMap(player, world) {
    const canvas = document.getElementById('world-map-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    ctx.fillStyle = '#0a0d12';
    ctx.fillRect(0, 0, size, size);

    const px = Math.floor(player.pos.x);
    const pz = Math.floor(player.pos.z);
    const span = mapSpan;
    const scale = size / (span * 2);

    // Recompute shaded regional cartography when player moves >= 12m, zoom changes, or season/seed changes
    const qx = Math.round(px / 12);
    const qz = Math.round(pz / 12);
    const key = `${world.seed}:${world.seasonIndex}:${span}:${qx},${qz}:${world.exploredChunks.size}`;
    if (key !== cachedMapKey) {
        cachedMapKey = key;
        cachedOriginX = px;
        cachedOriginZ = pz;
        cachedOriginSpan = span;
        buildCartographyOverview(px, pz, span, world);
    }

    const cacheOffX = (cachedOriginX - px) * scale;
    const cacheOffZ = (cachedOriginZ - pz) * scale;
    if (cachedMapCanvas) {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(cachedMapCanvas, cacheOffX, cacheOffZ, size, size);
    }

    // Subtle cartography graticule grid
    ctx.strokeStyle = 'rgba(235,229,216,0.07)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
        const p = (size / 4) * i;
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
    }

    // Draw non-overlapping cartographic Biome Name Labels directly on the map!
    ctx.font = '600 12px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < cachedLabels.length; i++) {
        const lb = cachedLabels[i];
        const lx = lb.nx * size + cacheOffX;
        const ly = lb.ny * size + cacheOffZ;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(8, 11, 16, 0.85)';
        ctx.strokeText(lb.label, lx, ly);
        ctx.fillStyle = '#f1ece2';
        ctx.fillText(lb.label, lx, ly);
    }

    // Scale readout in bottom-left corner of map
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(241, 236, 226, 0.82)';
    ctx.fillText(`Span: ${span * 2}m × ${span * 2}m`, 12, size - 14);

    // POIs, Structures, Wildlife, Waypoint & Player marker
    for (const poi of world.pois.values()) {
        const sx = (poi.wx - px + span) * scale;
        const sz = (poi.wz - pz + span) * scale;
        if (sx < 0 || sx > size || sz < 0 || sz > size) continue;
        if (poi.type === 'waystone') {
            ctx.fillStyle = poi.discovered ? '#56c2f0' : '#4b6578';
            ctx.beginPath(); ctx.arc(sx, sz, 6, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#0a0d12'; ctx.lineWidth = 1.5; ctx.stroke();
        } else if (poi.type === 'ruin') {
            ctx.fillStyle = poi.looted ? '#57534e' : '#c4b59d';
            ctx.fillRect(sx - 4, sz - 4, 8, 8);
        } else if (poi.type === 'thermal_spring') {
            ctx.fillStyle = '#4cc9d8';
            ctx.beginPath(); ctx.arc(sx, sz, 4.5, 0, Math.PI * 2); ctx.fill();
        } else {
            ctx.fillStyle = poi.looted ? '#57534e' : '#d49642';
            ctx.fillRect(sx - 4, sz - 4, 8, 8);
            ctx.strokeStyle = '#0a0d12'; ctx.lineWidth = 1.2; ctx.strokeRect(sx - 4, sz - 4, 8, 8);
        }
    }

    for (let i = 0; i < world.structures.length; i++) {
        const s = world.structures[i];
        const sx = (s.wx - px + span) * scale;
        const sz = (s.wz - pz + span) * scale;
        if (sx < 0 || sx > size || sz < 0 || sz > size) continue;
        ctx.fillStyle = '#e07b39';
        ctx.fillRect(sx - 3.5, sz - 3.5, 7, 7);
    }

    for (let i = 0; i < world.animals.length; i++) {
        const a = world.animals[i];
        const ax = (a.pos.x - px + span) * scale;
        const az = (a.pos.z - pz + span) * scale;
        if (ax < 0 || ax > size || az < 0 || az > size) continue;
        ctx.fillStyle = a.diet === 'carnivore' ? '#d6554e' : '#64b878';
        ctx.beginPath(); ctx.arc(ax, az, 3, 0, Math.PI * 2); ctx.fill();
    }

    // Prospecting Map Pins (auto-saved from Prospector's Pick Density Search ‰)
    if (world.prospectPins && world.prospectPins.length > 0) {
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        for (let i = 0; i < world.prospectPins.length; i++) {
            const pin = world.prospectPins[i];
            const pxS = (pin.wx - px + span) * scale;
            const pzS = (pin.wz - pz + span) * scale;
            if (pxS < 6 || pxS > size - 6 || pzS < 6 || pzS > size - 6) continue;
            // Diamond mineral pin
            ctx.fillStyle = pin.topColor || '#38bdf8';
            ctx.beginPath();
            ctx.moveTo(pxS, pzS - 6.5);
            ctx.lineTo(pxS + 5.5, pzS);
            ctx.lineTo(pxS, pzS + 6.5);
            ctx.lineTo(pxS - 5.5, pzS);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#0a0d12';
            ctx.lineWidth = 1.6;
            ctx.stroke();
            const tag = pin.topCode && pin.topCode !== '—' ? `${pin.topCode} ${pin.topPpt}‰` : '—';
            ctx.lineWidth = 3;
            ctx.strokeStyle = 'rgba(8, 11, 16, 0.90)';
            ctx.strokeText(tag, pxS, pzS - 8);
            ctx.fillStyle = pin.topColor || '#f1ece2';
            ctx.fillText(tag, pxS, pzS - 8);
        }
    }

    if (world.waypoint) {
        const wx = (world.waypoint.x - px + span) * scale;
        const wz = (world.waypoint.z - pz + span) * scale;
        ctx.strokeStyle = '#d49642'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(wx, wz, 7.5, 0, Math.PI * 2); ctx.stroke();
    }

    const cx = span * scale, cz = span * scale;
    ctx.fillStyle = '#d49642';
    ctx.beginPath(); ctx.arc(cx, cz, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0a0d12'; ctx.lineWidth = 1.8; ctx.stroke();
}

function adjustMapZoom(deltaSpan, player, world) {
    mapSpan = Math.max(110, Math.min(480, mapSpan + deltaSpan));
    cachedMapKey = '';
    renderFullWorldMap(player, world);
}

function bindWorldMapClicks(player, world, engine, onFastTravel, showToast) {
    const canvas = document.getElementById('world-map-canvas');
    if (!canvas) return;

    const btnIn = document.getElementById('btn-map-zoom-in');
    const btnOut = document.getElementById('btn-map-zoom-out');
    const btnClr = document.getElementById('btn-map-clear-wp');
    if (btnIn) btnIn.addEventListener('click', () => adjustMapZoom(-65, player, world));
    if (btnOut) btnOut.addEventListener('click', () => adjustMapZoom(65, player, world));
    if (btnClr) {
        btnClr.addEventListener('click', () => {
            world.waypoint = null;
            player.targetPos = null;
            if (engine && engine.waypointBeacon) engine.waypointBeacon.visible = false;
            if (engine && engine.targetMarker) engine.targetMarker.visible = false;
            renderFullWorldMap(player, world);
            showToast('Cleared active waypoint.');
        });
    }

    canvas.addEventListener('mousemove', e => {
        const hoverBar = document.getElementById('map-hover-bar');
        if (!hoverBar) return;
        const rect = canvas.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width;
        const ny = (e.clientY - rect.top) / rect.height;
        const span = mapSpan;
        const hx = Math.floor(player.pos.x + (nx * 2 - 1) * span);
        const hz = Math.floor(player.pos.z + (ny * 2 - 1) * span);
        const hitRad = Math.max(7, span * 0.042);

        // 1. Check Waystones & Landmarks (POIs)
        for (const poi of world.pois.values()) {
            if (Math.hypot(poi.wx - hx, poi.wz - hz) < hitRad) {
                canvas.style.cursor = (poi.type === 'waystone' && poi.discovered) ? 'pointer' : 'help';
                const extra = poi.type === 'waystone'
                    ? (poi.discovered ? ' — Click to Fast-Travel' : ' (Undiscovered)')
                    : (poi.looted ? ' (Explored)' : ' (Unexplored Landmark)');
                hoverBar.textContent = `${poi.name || poi.type} [${poi.wx}, ${poi.wz}]${extra}`;
                return;
            }
        }
        // 2. Check Prospecting Map Pins
        if (world.prospectPins && world.prospectPins.length > 0) {
            const hitPin = world.prospectPins.find(p => Math.hypot(p.wx - hx, p.wz - hz) < hitRad);
            if (hitPin) {
                canvas.style.cursor = 'pointer';
                hoverBar.textContent = `Prospect Pin [${hitPin.wx}, ${hitPin.wz}] — ${hitPin.summary}`;
                return;
            }
        }
        // 3. Check Player Camps & Structures
        const hitStruct = world.structures.find(st => Math.hypot(st.wx - hx, st.wz - hz) < hitRad * 0.85);
        if (hitStruct) {
            canvas.style.cursor = 'crosshair';
            hoverBar.textContent = `Camp Structure: ${hitStruct.type.replace(/_/g, ' ')} [${hitStruct.wx}, ${hitStruct.wz}]`;
            return;
        }
        canvas.style.cursor = 'crosshair';
        const s = sampleTerrainAt(hx, hz, world.seasonIndex);
        const prov = window.AE.getRockProvinceAt ? window.AE.getRockProvinceAt(hx, hz).name : '';
        hoverBar.textContent = `Cursor [${hx}, ${hz}] · ${s.biome.name}${prov ? ' · Strata: ' + prov : ''} · Elev Y=${s.surfaceY}`;
    });
    canvas.addEventListener('mouseleave', () => {
        const hoverBar = document.getElementById('map-hover-bar');
        if (hoverBar) hoverBar.textContent = 'Move cursor over map to inspect coordinates, landmarks, and Prospecting Pins';
    });

    canvas.addEventListener('wheel', e => {
        e.preventDefault();
        adjustMapZoom(e.deltaY > 0 ? 50 : -50, player, world);
    }, { passive: false });

    canvas.addEventListener('click', e => {
        const rect = canvas.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width;
        const ny = (e.clientY - rect.top) / rect.height;
        const span = mapSpan;
        const targetX = Math.floor(player.pos.x + (nx * 2 - 1) * span);
        const targetZ = Math.floor(player.pos.z + (ny * 2 - 1) * span);

        for (const poi of world.pois.values()) {
            const hitRad = Math.max(8, span * 0.045);
            if (poi.type === 'waystone' && poi.discovered && Math.hypot(poi.wx - targetX, poi.wz - targetZ) < hitRad) {
                const inCombat = world.animals.some(a => a.diet === 'carnivore' && a.targetEntity === 'player' && a.pos.distanceTo(player.pos) < 18);
                if (inCombat) {
                    showToast('Cannot fast-travel while pursued by predators.');
                    return;
                }
                document.getElementById('map-dialog').close();
                soundEngine.playWaystoneChime();
                onFastTravel(poi);
                return;
            }
        }

        // Clicking a Prospecting Map Pin shows its full geological strata reading!
        if (world.prospectPins && world.prospectPins.length > 0) {
            const pinRad = Math.max(7, span * 0.038);
            const hitPin = world.prospectPins.find(p => Math.hypot(p.wx - targetX, p.wz - targetZ) < pinRad);
            if (hitPin) {
                showToast(`Prospect Pin [${hitPin.wx}, ${hitPin.wz}]: ${hitPin.summary}`);
                return;
            }
        }

        const sample = sampleTerrainAt(targetX, targetZ, world.seasonIndex);
        if (!sample.biome.walkable && !world.waterFrozen) {
            showToast(`Cannot plot waypoint in ${sample.biome.name}.`);
            return;
        }

        world.waypoint = new THREE.Vector3(targetX + 0.5, sample.height, targetZ + 0.5);
        player.targetPos = world.waypoint.clone();
        engine.waypointBeacon.position.set(targetX + 0.5, sample.height + 4.0, targetZ + 0.5);
        engine.waypointBeacon.visible = true;
        engine.targetMarker.position.set(targetX + 0.5, sample.height + 0.05, targetZ + 0.5);
        engine.targetMarker.visible = true;

        document.getElementById('map-dialog').close();
        showToast(`Waypoint plotted in ${sample.biome.name} [${targetX}, ${targetZ}].`);
    });
}

    Object.assign(window.AE, { clearMapCache, paintChunkMap, paintMapTile, hydrateSavedChunksOnMap, renderMinimap, renderFullWorldMap, bindWorldMapClicks });
})();
