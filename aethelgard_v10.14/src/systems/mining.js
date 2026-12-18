// Module: src/systems/mining.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v4.2 — Vintage Story & TerraFirmaCraft Mining System
// 3D DDA Voxel Raycasting, 2-Mode Prospecting Pick (Density ‰ + 6m Node),
// Rock-Strata Graded Ores (Poor/Normal/Rich), Mining Hammer Bonus Drops,
// TFC Cave-In Physics & 9×5×9 Wooden Support Beam Bracing
// ============================================================================

const { ITEMS, BLOCK, BLOCK_DEFS, CHUNK_SIZE, CHUNK_HEIGHT, getVoxel, setVoxel, isSolidBlock, isLiquidBlock, getColumnSurfaceY, getOreGradeAt } = window.AE;
const { remeshChunkAndNeighbors } = window.AE;
const { soundEngine } = window.AE;
const { hasItem, addItem, consumeItem } = window.AE;

let highlightMesh = null;
let prospectorMode = 'density'; // 'density' (regional ‰) | 'node' (6-block exact scan)

const TIER_NAMES = [
    'Bare Hands',
    'Flint Pickaxe (Tier 1)',
    'Copper Pickaxe (Tier 2)',
    'Bronze/Obsidian Pickaxe (Tier 3)',
    'Iron Pickaxe (Tier 4)',
    'Steel Pickaxe (Tier 5)'
];

const ORE_BLOCK_SET = new Set([
    BLOCK.SURFACE_COPPER, BLOCK.COPPER_ORE, BLOCK.TIN_ORE, BLOCK.ZINC_ORE,
    BLOCK.BISMUTH_ORE, BLOCK.GOLD_SILVER_ORE, BLOCK.IRON_ORE,
    BLOCK.COAL_ORE, BLOCK.BITUMINOUS_ORE, BLOCK.QUARTZ_ORE,
    BLOCK.MALACHITE_ORE, BLOCK.GALENA_ORE, BLOCK.HALITE_ORE, BLOCK.SULFUR_ORE,
    BLOCK.SALTPETER_ORE, BLOCK.GOLD_ORE, BLOCK.SILVER_ORE, BLOCK.GEM_ORE
]);

const COLLAPSIBLE_ROCK_SET = new Set([
    BLOCK.STONE, BLOCK.LIMESTONE, BLOCK.SLATE, BLOCK.SHALE, BLOCK.BASALT,
    BLOCK.SANDSTONE, BLOCK.REDROCK, BLOCK.TERRACOTTA, BLOCK.DRIPSTONE,
    BLOCK.COBBLE, BLOCK.GRAVEL, BLOCK.RUBBLE,
    BLOCK.COPPER_ORE, BLOCK.TIN_ORE, BLOCK.ZINC_ORE, BLOCK.BISMUTH_ORE,
    BLOCK.GOLD_SILVER_ORE, BLOCK.IRON_ORE, BLOCK.COAL_ORE, BLOCK.BITUMINOUS_ORE,
    BLOCK.QUARTZ_ORE, BLOCK.FLINT_ROCK,
    BLOCK.MALACHITE_ORE, BLOCK.GALENA_ORE, BLOCK.HALITE_ORE, BLOCK.SULFUR_ORE,
    BLOCK.SALTPETER_ORE, BLOCK.GOLD_ORE, BLOCK.SILVER_ORE, BLOCK.GEM_ORE
]);

function getProspectorMode() {
    return prospectorMode;
}

function toggleProspectorMode(showToast) {
    prospectorMode = (prospectorMode === 'density') ? 'node' : 'density';
    const label = prospectorMode === 'density'
        ? 'Density Search (Regional ‰ Strata Probability — 1 wear)'
        : 'Node Search (Exact 6-Block Radius Vein Scanner — 2 wear)';
    if (soundEngine && soundEngine.playUiClick) soundEngine.playUiClick();
    if (showToast) showToast(`Prospector's Pick Mode: ${label}`);
    return prospectorMode;
}

function ensureBlockHighlight(engine) {
    if (highlightMesh) return highlightMesh;
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.008, 1.008, 1.008));
    const mat = new THREE.LineBasicMaterial({ color: 0x1c2026, transparent: true, opacity: 0.72 });
    highlightMesh = new THREE.LineSegments(edges, mat);
    highlightMesh.visible = false;
    engine.scene.add(highlightMesh);
    return highlightMesh;
}

function getHeldAxe(player) {
    const sel = player && player.inventory ? player.inventory[player.selectedSlot] : null;
    const def = sel && ITEMS[sel.id];
    if (sel && def && (sel.id === 'axe' || /_axe$/.test(sel.id) || def.weaponClass === 'axe' || def.weaponClass === 'battleaxe')) {
        return { slot: sel, id: sel.id, tier: def.tier || 1, logsPerSwing: def.logsPerSwing || (def.weaponClass === 'battleaxe' ? 2 : 1) };
    }
    return null;
}

const PICKAXE_IDS = new Set(['pickaxe', 'copper_pick', 'obsidian_pick', 'bronze_pick', 'iron_pick', 'steel_pick', 'prospect_pick', 'mining_hammer']);

function getPlayerBestPickaxe(player) {
    // Realistic Vintage Story rule: ONLY a Pickaxe/Mining Hammer currently held in your active hand counts!
    const sel = player && player.inventory ? player.inventory[player.selectedSlot] : null;
    const def = sel && ITEMS[sel.id];
    const isPick = Boolean(sel && def && PICKAXE_IDS.has(sel.id));
    if (isPick) {
        return {
            slot: sel,
            id: sel.id,
            tier: def.tier,
            isProspector: Boolean(def.isProspector),
            isHammer: Boolean(def.isHammer)
        };
    }
    return { slot: null, id: null, tier: 0, isProspector: false, isHammer: false };
}

function raycastVoxel(world, origin, dir, maxDist = 6.2) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);

    const stepX = dir.x > 0 ? 1 : (dir.x < 0 ? -1 : 0);
    const stepY = dir.y > 0 ? 1 : (dir.y < 0 ? -1 : 0);
    const stepZ = dir.z > 0 ? 1 : (dir.z < 0 ? -1 : 0);

    const tDeltaX = stepX !== 0 ? Math.abs(1 / dir.x) : Infinity;
    const tDeltaY = stepY !== 0 ? Math.abs(1 / dir.y) : Infinity;
    const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dir.z) : Infinity;

    let tMaxX = stepX > 0 ? (x + 1 - origin.x) * tDeltaX : (stepX < 0 ? (origin.x - x) * tDeltaX : Infinity);
    let tMaxY = stepY > 0 ? (y + 1 - origin.y) * tDeltaY : (stepY < 0 ? (origin.y - y) * tDeltaY : Infinity);
    let tMaxZ = stepZ > 0 ? (z + 1 - origin.z) * tDeltaZ : (stepZ < 0 ? (origin.z - z) * tDeltaZ : Infinity);

    let nx = 0, ny = 0, nz = 0;
    let dist = 0;
    const maxSteps = Math.max(48, Math.ceil(maxDist * 2.5));

    for (let i = 0; i < maxSteps && dist <= maxDist; i++) {
        const b = getVoxel(world, x, y, z);
        if (isSolidBlock(b)) {
            return { x, y, z, nx, ny, nz, blockId: b, dist };
        }
        if (tMaxX < tMaxY) {
            if (tMaxX < tMaxZ) {
                dist = tMaxX; tMaxX += tDeltaX; x += stepX; nx = -stepX; ny = 0; nz = 0;
            } else {
                dist = tMaxZ; tMaxZ += tDeltaZ; z += stepZ; nx = 0; ny = 0; nz = -stepZ;
            }
        } else {
            if (tMaxY < tMaxZ) {
                dist = tMaxY; tMaxY += tDeltaY; y += stepY; nx = 0; ny = -stepY; nz = 0;
            } else {
                dist = tMaxZ; tMaxZ += tDeltaZ; z += stepZ; nx = 0; ny = 0; nz = -stepZ;
            }
        }
    }
    return null;
}

const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

function getTargetedBlock(player, world, engine, raycaster, pointer) {
    if (engine.camState.mode === 'fp') {
        _rayOrigin.copy(engine.fpCamera.position);
        _rayDir.set(0, 0, -1).applyQuaternion(engine.fpCamera.quaternion).normalize();
        return raycastVoxel(world, _rayOrigin, _rayDir, 6.0);
    }
    raycaster.setFromCamera(pointer, engine.isoCamera);
    const isoMaxD = (engine.isoCamera ? Math.abs(engine.isoCamera.near) : 160) + 220;
    const hit = raycastVoxel(world, raycaster.ray.origin, raycaster.ray.direction, isoMaxD);
    if (hit && Math.hypot(hit.x + 0.5 - player.pos.x, hit.y + 0.5 - (player.pos.y + 0.9), hit.z + 0.5 - player.pos.z) <= 6.8) {
        return hit;
    }
    _rayOrigin.set(player.pos.x, player.pos.y + 1.0, player.pos.z);
    _rayDir.set(Math.sin(player.facing), -0.35, Math.cos(player.facing)).normalize();
    return raycastVoxel(world, _rayOrigin, _rayDir, 3.2);
}

// TFC Support Check: solid non-collapsible block underneath OR a Support Beam within 9x5x9!
function isBlockSupported(world, x, y, z) {
    if (y <= 1) return true;
    const below = getVoxel(world, x, y - 1, z);
    if (isSolidBlock(below) && !COLLAPSIBLE_ROCK_SET.has(below)) {
        return true;
    }
    if (isSolidBlock(below)) {
        // Supported if it rests on a column of solid rock/ground
        const below2 = getVoxel(world, x, y - 2, z);
        if (isSolidBlock(below2)) return true;
    }
    // Check 9x5x9 Support Beam protection volume (dx <= 4, dy <= 2, dz <= 4)
    for (let dx = -4; dx <= 4; dx++) {
        for (let dy = -3; dy <= 3; dy++) {
            const sy = y + dy;
            if (sy < 1 || sy >= CHUNK_HEIGHT) continue;
            for (let dz = -4; dz <= 4; dz++) {
                if (getVoxel(world, x + dx, sy, z + dz) === BLOCK.SUPPORT_BEAM) {
                    return true;
                }
            }
        }
    }
    return false;
}

function getTargetBlockStatus(player, world, engine, raycaster, pointer) {
    const hit = getTargetedBlock(player, world, engine, raycaster, pointer);
    if (!hit || !BLOCK_DEFS[hit.blockId]) return null;
    const def = BLOCK_DEFS[hit.blockId];
    const supported = isBlockSupported(world, hit.x, hit.y, hit.z);
    const gradeInfo = ORE_BLOCK_SET.has(hit.blockId) && getOreGradeAt
        ? getOreGradeAt(hit.x, hit.y, hit.z, hit.blockId)
        : null;
    return {
        hit,
        name: def.name,
        minTier: def.minTier || 0,
        isOre: Boolean(def.isOre),
        grade: gradeInfo ? gradeInfo.grade : null,
        supported
    };
}

function updateBlockHighlight(player, world, engine, raycaster, pointer) {
    const hl = ensureBlockHighlight(engine);
    if (!player.alive || (engine.camState.isDragging && engine.camState.hasMoved)) {
        hl.visible = false;
        return null;
    }
    const hit = getTargetedBlock(player, world, engine, raycaster, pointer);
    if (hit && BLOCK_DEFS[hit.blockId] && BLOCK_DEFS[hit.blockId].mineable) {
        hl.visible = true;
        hl.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
        // Tint highlight amber-red if unsupported collapsible underground rock
        const isHanging = COLLAPSIBLE_ROCK_SET.has(hit.blockId) && !isBlockSupported(world, hit.x, hit.y, hit.z);
        hl.material.color.setHex(isHanging ? 0xf59e0b : 0xede7dc);
        return hit;
    }
    hl.visible = false;
    return null;
}

function isProtectedVoxel(x, y, z, world) {
    if (y <= 0) return 'Unbreakable bedrock.';
    const tile = world.tiles.get(`${x},${z}`);
    if (tile && tile.structure && Math.abs(y - tile.structure.height) <= 1) {
        return 'Cannot alter blocks at a deployed structure.';
    }
    if (tile && tile.prop && Math.abs(y - (tile.prop.pos.y - 1)) <= 1) {
        return 'Harvest the surface object (E) first.';
    }
    for (const poi of world.pois.values()) {
        if (Math.hypot(x + 0.5 - poi.wx, z + 0.5 - poi.wz) < 1.2) {
            return 'Protected landmark relic core.';
        }
    }
    return null;
}

function findNearbyStationBlock(world, pos, blockId, radius = 5.5) {
    const px = Math.floor(pos.x);
    const py = Math.floor(pos.y);
    const pz = Math.floor(pos.z);
    const r = Math.ceil(radius);
    for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
            for (let dy = -2; dy <= 3; dy++) {
                if (dx * dx + dz * dz + dy * dy > radius * radius) continue;
                if (getVoxel(world, px + dx, py + dy, pz + dz) === blockId) {
                    return { x: px + dx, y: py + dy, z: pz + dz };
                }
            }
        }
    }
    return null;
}

function toHexColor(num) {
    return '#' + num.toString(16).padStart(6, '0');
}

function getMiningMaterialType(blockId, def) {
    if (ORE_BLOCK_SET.has(blockId)) return 'metal';
    if (blockId === BLOCK.GRAVEL || blockId === BLOCK.RUBBLE) return 'gravel';
    if (blockId === BLOCK.PLANKS || blockId === BLOCK.CRAFTING_TABLE || blockId === BLOCK.SUPPORT_BEAM) return 'wood';
    if (def && (def.footstep === 'stone' || blockId === BLOCK.OBSIDIAN || blockId === BLOCK.LIMESTONE || blockId === BLOCK.SLATE || blockId === BLOCK.SHALE)) return 'stone';
    return 'dirt';
}

// Vintage Story Mode 2: Exact 6-Block Radius Node Search
function scanOreNodesRadius(world, cx, cy, cz, radius = 6) {
    const counts = new Map();
    for (let dx = -radius; dx <= radius; dx++) {
        for (let dy = -radius; dy <= radius; dy++) {
            const y = cy + dy;
            if (y < 1 || y >= CHUNK_HEIGHT) continue;
            for (let dz = -radius; dz <= radius; dz++) {
                const b = getVoxel(world, cx + dx, y, cz + dz);
                if (ORE_BLOCK_SET.has(b)) {
                    counts.set(b, (counts.get(b) || 0) + 1);
                }
            }
        }
    }
    if (counts.size === 0) return 'No ore nodes detected within 6 blocks.';
    const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    return sorted.slice(0, 3).map(([bId, cnt]) => {
        const name = (BLOCK_DEFS[bId] && BLOCK_DEFS[bId].name) || 'Ore';
        const amt = cnt >= 18 ? 'Large' : (cnt >= 7 ? 'Medium' : 'Small');
        return `${amt} ${name} (${cnt} blocks)`;
    }).join(' · ');
}

// TFC-style Cave-In Physics (9x5x9 unsupported ceiling scan)
function triggerCaveInCheck(world, mx, my, mz, player, engine, particles, spawnPopup, showToast) {
    const topY = getColumnSurfaceY(world, mx, mz) - 1;
    if (my >= topY - 2) return false; // Surface mining is safe

    const unsupported = [];
    for (let dx = -4; dx <= 4; dx++) {
        for (let dy = 0; dy <= 2; dy++) {
            const y = my + dy;
            if (y < 2 || y >= CHUNK_HEIGHT - 2) continue;
            for (let dz = -4; dz <= 4; dz++) {
                const x = mx + dx;
                const z = mz + dz;
                const b = getVoxel(world, x, y, z);
                if (!COLLAPSIBLE_ROCK_SET.has(b)) continue;
                const below = getVoxel(world, x, y - 1, z);
                if (below === BLOCK.AIR && !isBlockSupported(world, x, y, z)) {
                    unsupported.push({ x, y, z, b });
                }
            }
        }
    }

    if (unsupported.length < 2) return false;
    // 12% chance when mining near unsupported hanging rock
    if (Math.random() > 0.12) return false;

    unsupported.sort((a, b) => Math.hypot(a.x - mx, a.z - mz) - Math.hypot(b.x - mx, b.z - mz));
    const toDrop = unsupported.slice(0, Math.min(8, unsupported.length));
    const remeshSet = new Set();
    let hitPlayer = false;

    for (let i = 0; i < toDrop.length; i++) {
        const cell = toDrop[i];
        const resClear = setVoxel(world, cell.x, cell.y, cell.z, BLOCK.AIR);
        if (resClear) remeshSet.add(`${resClear.cx},${resClear.cz}`);

        // Find floor below
        let floorY = cell.y - 1;
        while (floorY > 1 && !isSolidBlock(getVoxel(world, cell.x, floorY - 1, cell.z))) {
            floorY--;
        }
        const rubbleBlock = ORE_BLOCK_SET.has(cell.b) ? BLOCK.RUBBLE : BLOCK.GRAVEL;
        const resPlace = setVoxel(world, cell.x, floorY, cell.z, rubbleBlock);
        if (resPlace) remeshSet.add(`${resPlace.cx},${resPlace.cz}`);

        if (particles) {
            particles.spawnBurst(new THREE.Vector3(cell.x + 0.5, cell.y + 0.5, cell.z + 0.5), 0x62656b, 6, { gravity: 11.0, spread: 2.2 });
        }
        if (player && Math.hypot(cell.x + 0.5 - player.pos.x, cell.z + 0.5 - player.pos.z) < 1.6 && player.pos.y <= cell.y) {
            hitPlayer = true;
        }
    }

    for (const key of remeshSet) {
        const [cx, cz] = key.split(',').map(Number);
        if (window.AE.remeshChunkOnly) {
            window.AE.remeshChunkOnly(cx, cz, world, engine);
        } else {
            remeshChunkAndNeighbors(cx, cz, 8, 8, world, engine);
        }
    }

    if (engine && engine.addShake) engine.addShake(0.28);
    if (soundEngine && soundEngine.playMiningHit) soundEngine.playMiningHit('stone');
    if (hitPlayer && player) {
        player.hp = Math.max(0, player.hp - 14);
        if (spawnPopup) spawnPopup(player.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), '-14 Cave-In!', 'dmg');
        if (showToast) showToast('Cave-in! Falling rock crushed you — brace ceilings with Support Beams!');
    } else if (showToast) {
        showToast('Cave-in! Unsupported ceiling collapsed — craft Support Beams (R) to brace mines.');
    }
    return true;
}

function performTerrainMine(player, world, engine, particles, raycaster, pointer, onInventoryChange, spawnPopup, showToast) {
    if (!player.alive || player.actionCooldown > 0) return;
    player.actionCooldown = 0.28;
    player.swingTimer = 0.24;

    // Melee combat against nearby Dungeon Enemies (Ancient Ruin Sentinel / Cave Stalker / Warden)
    if (window.AE.findNearestDungeonEnemy) {
        const selSlot = player.inventory[player.selectedSlot];
        const profile = window.AE.getWeaponCombatProfile ? window.AE.getWeaponCombatProfile(player, selSlot || null) : { reach: 3.6 };
        const dEnemy = window.AE.findNearestDungeonEnemy(player, world, Math.max(3.6, profile.reach || 3.6));
        if (dEnemy) {
            if (window.AE.resolveMeleeStrike) {
                window.AE.resolveMeleeStrike(player, dEnemy, true, world, engine, particles, {
                    onInventoryChange, spawnPopup, showToast
                });
            } else if (window.AE.damageDungeonEnemy) {
                window.AE.damageDungeonEnemy(dEnemy, profile.damage || 22, player, world, engine, particles, onInventoryChange, spawnPopup, showToast);
                if (selSlot && window.AE.deductToolDurability) window.AE.deductToolDurability(player, selSlot, onInventoryChange, showToast);
            }
            return;
        }
    }

    const hit = getTargetedBlock(player, world, engine, raycaster, pointer);
    // Allow breaking/picking up a placed torch directly with Left-Click or G!
    if (world && world.structures && window.AE.removePlacedTorch) {
        const checkPos = hit ? { x: hit.x + 0.5, y: hit.y + 1.0, z: hit.z + 0.5 } : player.pos;
        const nearTorch = world.structures.find(s =>
            s.type === 'torch_post' &&
            player.pos.distanceTo(s.pos) <= 3.2 &&
            Math.hypot(s.pos.x - checkPos.x, s.pos.z - checkPos.z) < 1.15 &&
            Math.abs(s.pos.y - checkPos.y) < 1.6
        );
        if (nearTorch) {
            window.AE.removePlacedTorch(nearTorch, player, world, engine, particles, onInventoryChange, showToast);
            return;
        }
        // Allow breaking & picking up a placed Mine Ladder
        const nearLadder = world.structures.find(s =>
            s.type === 'mine_ladder' &&
            player.pos.distanceTo(s.pos) <= 3.6 &&
            Math.hypot(s.pos.x - checkPos.x, s.pos.z - checkPos.z) < 0.95 &&
            Math.abs(s.height - (hit ? hit.y : Math.floor(player.pos.y))) <= 1.2
        );
        if (nearLadder) {
            engine.scene.remove(nearLadder.mesh);
            if (window.AE.disposeObject3D) window.AE.disposeObject3D(nearLadder.mesh);
            const lIdx = world.structures.indexOf(nearLadder);
            if (lIdx >= 0) world.structures.splice(lIdx, 1);
            addItem(player, 'mine_ladder', 1, onInventoryChange);
            if (soundEngine && soundEngine.playMiningHit) soundEngine.playMiningHit('wood');
            if (showToast) showToast('Recovered Mine Ladder.');
            return;
        }
    }
    if (!hit) {
        showToast('Aim at a solid block within reach to mine.');
        return;
    }

    const def = BLOCK_DEFS[hit.blockId];
    if (!def || !def.mineable) {
        if (soundEngine.playMiningHit) soundEngine.playMiningHit('metal');
        showToast('Hit unbreakable bedrock.');
        return;
    }

    const pick = getPlayerBestPickaxe(player);

    // Vintage Story 2-Mode Prospecting Pick (Density ‰ vs 6m Node Search)
    const selSlot = player.inventory[player.selectedSlot];
    if (selSlot && selSlot.id === 'prospect_pick') {
        if (soundEngine.playMiningHit) soundEngine.playMiningHit('stone');
        particles.spawnBurst(new THREE.Vector3(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5), 0x38bdf8, 8);

        if (prospectorMode === 'node') {
            const pMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
            const scanR = Math.round(6 * (pMods && pMods.propickRangeMult ? pMods.propickRangeMult : 1.0));
            const nodeStr = scanOreNodesRadius(world, hit.x, hit.y, hit.z, scanR);
            if (window.AE.deductToolDurability) {
                window.AE.deductToolDurability(player, 'prospect_pick', onInventoryChange, showToast);
                window.AE.deductToolDurability(player, 'prospect_pick', onInventoryChange, showToast);
            }
            showToast(`Node Search (${scanR}m): ${nodeStr}`);
            spawnPopup(new THREE.Vector3(hit.x + 0.5, hit.y + 1, hit.z + 0.5), nodeStr.includes('No ore') ? 'No Nodes' : 'Ore Node!', nodeStr.includes('No ore') ? 'dmg' : 'crit');
        } else {
            const pData = window.AE.prospectChunkOresData ? window.AE.prospectChunkOresData(hit.x, hit.z) : null;
            const readingStr = pData ? pData.text : (window.AE.prospectChunkOres ? window.AE.prospectChunkOres(hit.x, hit.z) : 'No significant ore traces detected.');
            if (window.AE.deductToolDurability) window.AE.deductToolDurability(player, 'prospect_pick', onInventoryChange, showToast);
            // Auto-save Prospecting Map Pin on the M World Map!
            if (world && pData) {
                if (!world.prospectPins) world.prospectPins = [];
                const pin = {
                    wx: hit.x, wz: hit.z,
                    province: pData.province,
                    topOre: pData.topOre,
                    topCode: pData.topCode,
                    topColor: pData.topColor,
                    topGrade: pData.topGrade,
                    topPpt: pData.topPpt,
                    summary: readingStr
                };
                const existingIdx = world.prospectPins.findIndex(p => Math.hypot(p.wx - hit.x, p.wz - hit.z) < 18);
                if (existingIdx >= 0) world.prospectPins[existingIdx] = pin;
                else {
                    world.prospectPins.push(pin);
                    if (world.prospectPins.length > 80) world.prospectPins.shift();
                }
            }
            showToast(`Density Search (Pinned to Map M): ${readingStr}`);
            const firstPart = readingStr.split(' · ')[0];
            spawnPopup(new THREE.Vector3(hit.x + 0.5, hit.y + 1, hit.z + 0.5), firstPart.slice(0, 26), readingStr.includes('No significant') ? 'dmg' : 'crit');
        }
        return;
    }

    // Enforce Vintage Story Held-Tool Gating (Timber requires Axe in hand; Stone & harder require Pickaxe in hand; Soft blocks break with anything!)
    const heldAxe = getHeldAxe(player);
    if (def.requiresAxe && !heldAxe) {
        if (soundEngine.playWoodChop) soundEngine.playWoodChop();
        showToast(`Hold an Axe in your hand to chop ${def.name}!`);
        return;
    }
    const reqTier = def.minTier || 0;
    if (reqTier > pick.tier) {
        if (soundEngine.playMiningHit) soundEngine.playMiningHit('metal');
        showToast(`Hold a ${TIER_NAMES[reqTier] || ('Tier-' + reqTier + ' Pickaxe')} in your hand to mine ${def.name}.`);
        return;
    }

    const blocked = isProtectedVoxel(hit.x, hit.y, hit.z, world);
    if (blocked) {
        showToast(blocked);
        return;
    }

    // Progressive Block Cracking (4-stage visual crack overlay)
    if (window.AE.hitBlockProgressive) {
        const eff = (pick.id && window.AE.getToolEfficiency) ? window.AE.getToolEfficiency(player, pick.id) : 1.0;
        const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
        const armorStats = window.AE.getPlayerArmorStats ? window.AE.getPlayerArmorStats(player) : null;
        const mineMult = (profMods && profMods.miningSpeedMult ? profMods.miningSpeedMult : 1.0)
            + (armorStats && armorStats.setBonus && armorStats.setBonus.miningSpeedBonus ? armorStats.setBonus.miningSpeedBonus : 0);
        const prog = window.AE.hitBlockProgressive(hit, pick.tier, engine, eff * mineMult);
        if (!prog.broken) {
            const burstPos = new THREE.Vector3(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
            particles.spawnBurst(burstPos, def.color, 4, { gravity: 6.5, spread: 1.8 });
            engine.addShake(0.04);
            const matType = getMiningMaterialType(hit.blockId, def);
            if (soundEngine.playMiningHit) soundEngine.playMiningHit(matType);
            return;
        }
    }

    const res = setVoxel(world, hit.x, hit.y, hit.z, BLOCK.AIR);
    if (!res) return;
    remeshChunkAndNeighbors(res.cx, res.cz, res.lx, res.lz, world, engine);

    if (window.AE.paintMapTile) {
        const topY = getColumnSurfaceY(world, hit.x, hit.z) - 1;
        const topId = getVoxel(world, hit.x, topY, hit.z);
        const topDef = BLOCK_DEFS[topId];
        if (topDef) window.AE.paintMapTile(hit.x, hit.z, toHexColor(topDef.color));
    }

    const burstPos = new THREE.Vector3(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    particles.spawnBurst(burstPos, def.color, 9, { gravity: 7.2, spread: 2.8 });
    engine.addShake(0.08);

    const matType = getMiningMaterialType(hit.blockId, def);
    if (soundEngine.playMiningHit) soundEngine.playMiningHit(matType);

    if (def.requiresAxe && heldAxe && heldAxe.slot && window.AE.deductToolDurability) {
        window.AE.deductToolDurability(player, heldAxe.slot, onInventoryChange, showToast);
    } else if (pick.slot && window.AE.deductToolDurability) {
        window.AE.deductToolDurability(player, pick.slot, onInventoryChange, showToast);
    }

    for (let i = 0; i < world.carcasses.length; i++) {
        const c = world.carcasses[i];
        if (Math.floor(c.pos.x) === hit.x && Math.floor(c.pos.z) === hit.z && Math.abs(c.pos.y - (hit.y + 1)) < 0.35) {
            const newFloor = getColumnSurfaceY(world, c.pos.x, c.pos.z, hit.y);
            c.pos.y = newFloor;
            c.mesh.position.y = newFloor;
        }
    }

    // Graded Ore & Tool Bonus Yields (Poor=1, Normal=2, Rich=3 + Hammer/High-Tier bonus)
    let mult = def.dropCount || 1;
    let gradeLabel = '';
    if (ORE_BLOCK_SET.has(hit.blockId) && getOreGradeAt) {
        const gInfo = getOreGradeAt(hit.x, hit.y, hit.z, hit.blockId);
        mult = gInfo.mult;
        gradeLabel = `${gInfo.grade} `;
    }
    if (pick.id === 'obsidian_pick' && hit.blockId === BLOCK.OBSIDIAN) mult = 2;
    if (ORE_BLOCK_SET.has(hit.blockId) && (pick.isHammer || (pick.tier >= 4 && Math.random() < 0.35))) {
        mult += 1;
    }
    const profModsMine = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
    if (ORE_BLOCK_SET.has(hit.blockId) && profModsMine && profModsMine.bonusOreChance && Math.random() < profModsMine.bonusOreChance) {
        mult += 1;
    }
    if (window.AE.recordProfEvent) window.AE.recordProfEvent(player, 'oresMined', 1, showToast);

    if (def.drop) {
        const chance = def.dropChance !== undefined ? def.dropChance : 1.0;
        if (Math.random() <= chance) {
            addItem(player, def.drop, mult, onInventoryChange);
            const dropName = (ITEMS[def.drop] && ITEMS[def.drop].name) || def.drop;
            spawnPopup(burstPos, `+${mult} ${gradeLabel}${dropName}`, 'loot');
        }
    }

    if (hit.blockId === BLOCK.GRAVEL && Math.random() < 0.28) {
        addItem(player, 'flint', 1, onInventoryChange);
        spawnPopup(burstPos, '+1 Flint', 'loot');
    }

    // Quartz veins have a chance to drop an Uncut Gemstone
    if (hit.blockId === BLOCK.QUARTZ_ORE && Math.random() < 0.22) {
        addItem(player, 'gem_uncut', 1, onInventoryChange);
        spawnPopup(burstPos, '+1 Uncut Gemstone', 'crit');
    }

    // TFC Cave-In Check on underground rock/ore excavation
    if (COLLAPSIBLE_ROCK_SET.has(hit.blockId)) {
        triggerCaveInCheck(world, hit.x, hit.y, hit.z, player, engine, particles, spawnPopup, showToast);
    }
}

function resolvePlaceableSlot(player) {
    const sel = player.inventory[player.selectedSlot];
    if (sel && sel.count > 0 && ITEMS[sel.id] && (ITEMS[sel.id].placeBlock || ITEMS[sel.id].placeStructure || ITEMS[sel.id].plantSapling)) {
        return sel;
    }
    return null;
}

function placeSelectedBlock(player, world, engine, particles, raycaster, pointer, onInventoryChange, showToast, silentIfEmpty = false) {
    const slot = resolvePlaceableSlot(player);
    if (!slot) {
        if (!silentIfEmpty && showToast) showToast('Hold a placeable block, torch, or workstation in your active slot to place.');
        return false;
    }
    const itemDef = ITEMS[slot.id];

    const hit = getTargetedBlock(player, world, engine, raycaster, pointer);
    if (!hit || (hit.nx === 0 && hit.ny === 0 && hit.nz === 0)) {
        showToast('Aim at a block face to place.');
        return false;
    }
    const px = hit.x + hit.nx;
    const py = hit.y + hit.ny;
    const pz = hit.z + hit.nz;

    if (py < 1 || py >= CHUNK_HEIGHT - 4) {
        showToast('Cannot place above the build limit (Y=124).');
        return false;
    }

    const existing = getVoxel(world, px, py, pz);
    if (isSolidBlock(existing)) {
        showToast('Space is already occupied.');
        return false;
    }
    if (isLiquidBlock(existing) && itemDef.placeStructure !== 'timber_raft') {
        showToast('Cannot place directly inside water.');
        return false;
    }

    // Plantable Tree Sapling on soil/grass!
    if (itemDef.plantSapling) {
        const below = getVoxel(world, px, py - 1, pz);
        if (below !== BLOCK.DIRT && below !== BLOCK.GRASS && below !== BLOCK.MOSS && below !== BLOCK.BIRCH_GRASS && below !== BLOCK.SAVANNA_GRASS && below !== BLOCK.JUNGLE_TURF && below !== BLOCK.PEAT) {
            showToast('Plant saplings on soil or grass turf.');
            return false;
        }
        const tTile = world.tiles.get(`${px},${pz}`);
        if (!tTile || tTile.prop || tTile.structure) {
            showToast('Space is blocked — choose clear ground to plant.');
            return false;
        }
        if (window.AE.plantTreeAtTile && window.AE.plantTreeAtTile(tTile, itemDef.plantSapling, world, engine)) {
            consumeItem(player, slot.id, 1, onInventoryChange);
            particles.spawnBurst(new THREE.Vector3(px + 0.5, py + 0.5, pz + 0.5), 0x4d8a36, 8);
            if (soundEngine.playBlockPlace) soundEngine.playBlockPlace('sapling');
            showToast(`Planted ${itemDef.name}.`);
            return true;
        }
        return false;
    }

    // Climbable Mine Ladder (stackable vertically in shafts!)
    if (itemDef.placeStructure === 'mine_ladder') {
        const lBlocked = isProtectedVoxel(px, py, pz, world);
        if (lBlocked) { showToast(lBlocked); return false; }
        const dup = world.structures.some(s => s.type === 'mine_ladder' && s.wx === px && s.wz === pz && s.height === py);
        if (dup) { showToast('A Mine Ladder is already placed here.'); return false; }
        const built = window.AE.buildStructureMesh('mine_ladder', px + 0.5, pz + 0.5, py, engine.textures);
        // Orient ladder flush against the clicked wall face
        if (hit.nx === 1) { built.group.rotation.y = Math.PI / 2; built.group.position.x -= 0.42; }
        else if (hit.nx === -1) { built.group.rotation.y = -Math.PI / 2; built.group.position.x += 0.42; }
        else if (hit.nz === 1) { built.group.rotation.y = 0; built.group.position.z -= 0.42; }
        else if (hit.nz === -1) { built.group.rotation.y = Math.PI; built.group.position.z += 0.42; }
        const structObj = {
            type: 'mine_ladder', wx: px, wz: pz, height: py,
            pos: new THREE.Vector3(px + 0.5, py, pz + 0.5),
            mesh: built.group, fuel: 9999, timer: 0, triggered: false
        };
        engine.scene.add(built.group);
        world.structures.push(structObj);
        consumeItem(player, slot.id, 1, onInventoryChange);
        particles.spawnBurst(structObj.pos, 0x9c7448, 5);
        if (soundEngine && soundEngine.playBlockPlace) soundEngine.playBlockPlace('wood');
        showToast('Placed Mine Ladder — hold W/Space to climb up, S/C to descend.');
        return true;
    }

    // Ore Blasting Bomb (3-second sizzling fuse -> 3-block blast radius!)
    if (itemDef.placeStructure === 'blasting_bomb') {
        const bBlocked = isProtectedVoxel(px, py, pz, world);
        if (bBlocked) { showToast(bBlocked); return false; }
        const built = window.AE.buildStructureMesh('blasting_bomb', px + 0.5, pz + 0.5, py, engine.textures);
        const structObj = {
            type: 'blasting_bomb', wx: px, wz: pz, height: py,
            pos: new THREE.Vector3(px + 0.5, py, pz + 0.5),
            mesh: built.group, fuel: 9999, timer: 3.0, triggered: false,
            light: built.light || null, flameMesh: built.flameMesh || null
        };
        engine.scene.add(built.group);
        world.structures.push(structObj);
        consumeItem(player, slot.id, 1, onInventoryChange);
        particles.spawnBurst(new THREE.Vector3(px + 0.5, py + 0.6, pz + 0.5), 0xfacc15, 8);
        if (soundEngine && soundEngine.playTone) soundEngine.playTone(540, 0.25, 'sawtooth', 0.08);
        showToast('Fuse lit! Stand back — Blasting Bomb detonates in 3 seconds!');
        return true;
    }

    // Homestead Deployables
    if (itemDef.placeStructure && itemDef.placeStructure !== 'torch_post') {
        const hType = itemDef.placeStructure;
        if (hType !== 'timber_raft') {
            const hBlocked = isProtectedVoxel(px, py, pz, world);
            if (hBlocked) { showToast(hBlocked); return false; }
        }
        if ((hType === 'charcoal_pit' || hType === 'campfire') && window.AE.canIgniteInWeather) {
            if (!window.AE.canIgniteInWeather(player, world, showToast)) return false;
        }
        const built = window.AE.buildHomesteadMesh
            ? window.AE.buildHomesteadMesh(hType, px + 0.5, pz + 0.5, hType === 'timber_raft' ? (window.AE.WATER_Y || 32) : py, engine.textures)
            : window.AE.buildStructureMesh(hType, px + 0.5, pz + 0.5, py, engine.textures);
        const initFuel = (hType === 'iron_lantern' || hType === 'wall_sconce') ? 600 : ((hType === 'campfire') ? 360 : 9999);
        const initTimer = hType === 'charcoal_pit' ? 60 : 0;
        const structObj = {
            type: hType, wx: px, wz: pz, height: hType === 'timber_raft' ? (window.AE.WATER_Y || 32) : py,
            tile: world.tiles.get(`${px},${pz}`) || null,
            pos: new THREE.Vector3(px + 0.5, hType === 'timber_raft' ? (window.AE.WATER_Y || 32) : py, pz + 0.5),
            mesh: built.group, fuel: initFuel, timer: initTimer, hasFruit: hType === 'berry_planter' ? true : undefined, triggered: false,
            isOpen: false, doorPivot: built.doorPivot || null, lidPivot: built.lidPivot || null,
            stages: built.stages || null, stage: 0, growthTimer: 0, cropStage: 0, cropTimer: 0, chestItems: [],
            light: built.light || null, flameMesh: built.flameMesh || null, glowMesh: built.glowMesh || null
        };
        engine.scene.add(built.group);
        world.structureMap.set(`${px},${pz}`, structObj);
        world.structures.push(structObj);
        consumeItem(player, slot.id, 1, onInventoryChange);
        if (hType === 'iron_lantern') {
            const cx = Math.floor(px / CHUNK_SIZE), cz = Math.floor(pz / CHUNK_SIZE);
            const lx = ((px % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE, lz = ((pz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
            remeshChunkAndNeighbors(cx, cz, lx, lz, world, engine);
        }
        particles.spawnBurst(structObj.pos, itemDef.handColor || 0x9c7448, 6);
        if (soundEngine.playBlockPlace) soundEngine.playBlockPlace(hType.includes('stone') ? 'stone' : (hType === 'crop_plot' ? 'sapling' : 'wood'));
        showToast(`Placed ${itemDef.name}.`);
        return true;
    }

    // Placeable Torch light structure
    if (itemDef.placeStructure === 'torch_post') {
        const tBlocked = isProtectedVoxel(px, py, pz, world);
        if (tBlocked) { showToast(tBlocked); return false; }
        if (window.AE.canIgniteInWeather && !window.AE.canIgniteInWeather(player, world, showToast)) return false;
        const built = window.AE.buildStructureMesh('torch_post', px + 0.5, pz + 0.5, py, engine.textures);
        const structObj = {
            type: 'torch_post', wx: px, wz: pz, height: py, tile: world.tiles.get(`${px},${pz}`) || null,
            pos: new THREE.Vector3(px + 0.5, py, pz + 0.5),
            mesh: built.group, fuel: 360, timer: 0, triggered: false,
            baitMesh: null, light: built.light, flameMesh: built.flameMesh
        };
        engine.scene.add(built.group);
        world.structureMap.set(`${px},${pz}`, structObj);
        world.structures.push(structObj);
        consumeItem(player, slot.id, 1, onInventoryChange);

        const cx = Math.floor(px / CHUNK_SIZE);
        const cz = Math.floor(pz / CHUNK_SIZE);
        const lx = ((px % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        const lz = ((pz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
        remeshChunkAndNeighbors(cx, cz, lx, lz, world, engine);

        particles.spawnBurst(new THREE.Vector3(px + 0.5, py + 0.7, pz + 0.5), 0xfacc15, 6);
        if (soundEngine.playMiningHit) soundEngine.playMiningHit('wood');
        showToast('Planted Torch — cave walls illuminated.');
        return true;
    }

    const blockId = BLOCK[itemDef.placeBlock];
    if (!blockId) return false;

    const blocked = isProtectedVoxel(px, py, pz, world);
    if (blocked) {
        showToast(blocked);
        return false;
    }
    const tile = world.tiles.get(`${px},${pz}`);
    if (tile && tile.prop && py >= tile.prop.pos.y && py <= tile.prop.pos.y + 4) {
        showToast('Cannot build inside a tree or boulder.');
        return false;
    }

    const pMinX = player.pos.x - 0.3, pMaxX = player.pos.x + 0.3;
    const pMinY = player.pos.y,       pMaxY = player.pos.y + 1.65;
    const pMinZ = player.pos.z - 0.3, pMaxZ = player.pos.z + 0.3;
    if (px + 1 > pMinX && px < pMaxX && py + 1 > pMinY && py < pMaxY && pz + 1 > pMinZ && pz < pMaxZ) {
        showToast('Step back before placing a block here.');
        return false;
    }

    for (let i = 0; i < world.animals.length; i++) {
        const a = world.animals[i];
        if (px + 1 > a.pos.x - 0.5 && px < a.pos.x + 0.5 && py + 1 > a.pos.y && py < a.pos.y + 1.4 && pz + 1 > a.pos.z - 0.5 && pz < a.pos.z + 0.5) {
            showToast('An animal is blocking that space.');
            return false;
        }
    }

    const res = setVoxel(world, px, py, pz, blockId);
    if (window.AE.breakAmbientFoliageAt) window.AE.breakAmbientFoliageAt(world, px, pz, particles, player, onInventoryChange, true);
    if (!res) return false;
    remeshChunkAndNeighbors(res.cx, res.cz, res.lx, res.lz, world, engine);
    const bDef = BLOCK_DEFS[blockId];
    if (window.AE.paintMapTile && bDef) window.AE.paintMapTile(px, pz, toHexColor(bDef.color));

    consumeItem(player, slot.id, 1, onInventoryChange);
    particles.spawnBurst(new THREE.Vector3(px + 0.5, py + 0.5, pz + 0.5), bDef ? bDef.color : 0x78818f, 6);
    if (soundEngine.playBlockPlace) soundEngine.playBlockPlace(getMiningMaterialType(blockId, bDef));
    if (blockId === BLOCK.SUPPORT_BEAM) {
        showToast('Placed Wooden Support Beam — 9×5×9 cave ceiling braced.');
    } else {
        showToast(`Placed ${itemDef.name}.`);
    }
    return true;
}

function detonateBlastingBomb(bombStruct, world, engine, particles, player, onInventoryChange, spawnPopup, showToast) {
    const bx = bombStruct.wx;
    const by = Math.floor(bombStruct.height);
    const bz = bombStruct.wz;
    const radius = 3;
    const rSq = 9.2;
    const remeshSet = new Set();
    let rockBroken = 0;
    const oreDrops = new Map();

    for (let dx = -radius; dx <= radius; dx++) {
        for (let dy = -radius; dy <= radius; dy++) {
            const y = by + dy;
            if (y < 1 || y >= CHUNK_HEIGHT - 2) continue;
            for (let dz = -radius; dz <= radius; dz++) {
                if (dx * dx + dy * dy + dz * dz > rSq) continue;
                const x = bx + dx;
                const z = bz + dz;
                const bId = getVoxel(world, x, y, z);
                if (bId === BLOCK.AIR || bId === BLOCK.BEDROCK || bId === BLOCK.WATER) continue;
                const def = BLOCK_DEFS[bId];
                if (!def || !def.mineable) continue;
                if (isProtectedVoxel(x, y, z, world)) continue;

                const res = setVoxel(world, x, y, z, BLOCK.AIR);
                if (res) remeshSet.add(`${res.cx},${res.cz}`);
                rockBroken++;

                if (ORE_BLOCK_SET.has(bId) && def.drop) {
                    const gInfo = getOreGradeAt ? getOreGradeAt(x, y, z, bId) : { mult: 2 };
                    const qty = gInfo.mult || 2;
                    oreDrops.set(def.drop, (oreDrops.get(def.drop) || 0) + qty);
                }
            }
        }
    }

    for (const key of remeshSet) {
        const [cx, cz] = key.split(',').map(Number);
        if (window.AE.remeshChunkOnly) window.AE.remeshChunkOnly(cx, cz, world, engine);
        else remeshChunkAndNeighbors(cx, cz, 8, 8, world, engine);
    }

    const blastPos = new THREE.Vector3(bx + 0.5, by + 0.5, bz + 0.5);
    if (particles) {
        particles.spawnBurst(blastPos, 0xf97316, 24, { gravity: 5.0, upVel: 4.5, spread: 5.5 });
        particles.spawnBurst(blastPos, 0x6b7075, 22, { gravity: 11.0, upVel: 3.5, spread: 6.2 });
    }
    if (engine && engine.addShake) engine.addShake(0.48);
    if (soundEngine) {
        if (soundEngine.playTone) soundEngine.playTone(54, 0.48, 'sawtooth', 0.24);
        if (soundEngine.playMiningHit) soundEngine.playMiningHit('stone');
    }

    // Hurt player slightly if standing right next to blast
    if (player && player.pos && player.pos.distanceTo(blastPos) < 3.4) {
        const dmg = Math.max(6, Math.round((3.4 - player.pos.distanceTo(blastPos)) * 9));
        player.hp = Math.max(1, player.hp - dmg);
        if (spawnPopup) spawnPopup(player.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), `-${dmg} Blast!`, 'dmg');
    }

    const lootSummary = [];
    if (player && oreDrops.size > 0) {
        for (const [itemId, qty] of oreDrops.entries()) {
            addItem(player, itemId, qty, onInventoryChange);
            const nm = (ITEMS[itemId] && ITEMS[itemId].name) || itemId;
            lootSummary.push(`+${qty} ${nm}`);
        }
    }
    if (spawnPopup) {
        spawnPopup(blastPos, lootSummary.length > 0 ? lootSummary[0] : `Blasted ${rockBroken} Rock!`, 'crit');
    }
    if (showToast) {
        const msg = lootSummary.length > 0
            ? `Blasting Bomb shattered ${rockBroken} blocks! Collected: ${lootSummary.join(', ')}`
            : `Blasting Bomb cleared ${rockBroken} rock blocks!`;
        showToast(msg);
    }
    return { rockBroken, oreDrops };
}

    Object.assign(window.AE, {
        raycastVoxel, getTargetedBlock, getTargetBlockStatus, updateBlockHighlight,
        isProtectedVoxel, isBlockSupported, scanOreNodesRadius, triggerCaveInCheck,
        getProspectorMode, toggleProspectorMode, detonateBlastingBomb,
        findNearbyStationBlock, getPlayerBestPickaxe, performTerrainMine,
        placeSelectedBlock, placeStoneBlock: placeSelectedBlock
    });
})();
