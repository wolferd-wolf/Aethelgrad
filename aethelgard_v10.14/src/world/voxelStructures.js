// Module: src/world/voxelStructures.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD — Explorable 3D Voxel World Structures
// Stamps hollow, enterable block-built POIs directly into 16×128×16 chunk voxels
// ============================================================================

const CHUNK_SIZE = window.AE.CHUNK_SIZE || 16;
const CHUNK_HEIGHT = window.AE.CHUNK_HEIGHT || 128;

// Fast deterministic integer hash [0..255] — zero allocations
function hashInt(x, y, z) {
    let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) & 255;
}

// Bounds-safe single-voxel write: lx,lz in [0..CHUNK_SIZE-1], y in [1..CHUNK_HEIGHT-2]
function setB(voxels, lx, y, lz, blockId) {
    if (lx < 0 || lx >= CHUNK_SIZE || lz < 0 || lz >= CHUNK_SIZE || y < 1 || y >= CHUNK_HEIGHT - 1) return;
    voxels[(y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx] = blockId;
}

// Bounds-safe axis-aligned box fill — pure integer loops, zero allocations
function fillBox(voxels, x0, y0, z0, x1, y1, z1, blockId) {
    const minX = x0 < 0 ? 0 : x0;
    const maxX = x1 >= CHUNK_SIZE ? CHUNK_SIZE - 1 : x1;
    const minY = y0 < 1 ? 1 : y0;
    const maxY = y1 >= CHUNK_HEIGHT - 1 ? CHUNK_HEIGHT - 2 : y1;
    const minZ = z0 < 0 ? 0 : z0;
    const maxZ = z1 >= CHUNK_SIZE ? CHUNK_SIZE - 1 : z1;
    if (minX > maxX || minY > maxY || minZ > maxZ) return;

    for (let y = minY; y <= maxY; y++) {
        const yOff = y * CHUNK_SIZE;
        for (let lz = minZ; lz <= maxZ; lz++) {
            const rowOff = (yOff + lz) * CHUNK_SIZE;
            for (let lx = minX; lx <= maxX; lx++) {
                voxels[rowOff + lx] = blockId;
            }
        }
    }
}

/**
 * Stamp an explorable, hollow 3D voxel POI structure directly into chunk voxels.
 *
 * @param {number} cx - Chunk X coordinate
 * @param {number} cz - Chunk Z coordinate
 * @param {Uint8Array} voxels - Chunk voxel buffer (16 * 128 * 16)
 * @param {object} poi - POI descriptor { id, type, name, wx, wz, height }
 * @param {function} [getBaseHeight] - Optional (wx, wz) => walkable surface Y
 * @returns {boolean} True if a structure was stamped
 */
function stampVoxelPOI(cx, cz, voxels, poi, getBaseHeight) {
    if (!voxels || !poi || !poi.type) return false;

    const ox = Math.floor(poi.wx) - cx * CHUNK_SIZE;
    const oz = Math.floor(poi.wz) - cz * CHUNK_SIZE;
    if (ox < 0 || ox >= CHUNK_SIZE || oz < 0 || oz >= CHUNK_SIZE) return false;

    const rawBaseY = typeof getBaseHeight === 'function'
        ? getBaseHeight(poi.wx, poi.wz)
        : poi.height;
    if (!Number.isFinite(rawBaseY)) return false;

    const baseY = Math.floor(rawBaseY);
    if (baseY < 2 || baseY >= CHUNK_HEIGHT - 2) return false;

    // Resolve building block IDs dynamically with safe fallbacks
    const B = window.AE.BLOCK || {};
    const AIR              = B.AIR              !== undefined ? B.AIR              : 0;
    const COBBLE           = B.COBBLE           !== undefined ? B.COBBLE           : 21;
    const PLANKS           = B.PLANKS           !== undefined ? B.PLANKS           : 27;

    const OAK_LOG          = B.OAK_LOG          !== undefined ? B.OAK_LOG          : PLANKS;
    const PINE_LOG         = B.PINE_LOG         !== undefined ? B.PINE_LOG         : PLANKS;
    const BIRCH_LOG        = B.BIRCH_LOG        !== undefined ? B.BIRCH_LOG        : PLANKS;
    const ANCIENT_LOG      = B.ANCIENT_LOG      !== undefined ? B.ANCIENT_LOG      : PLANKS;

    const OAK_PLANKS       = B.OAK_PLANKS       !== undefined ? B.OAK_PLANKS       : PLANKS;
    const PINE_PLANKS      = B.PINE_PLANKS      !== undefined ? B.PINE_PLANKS      : PLANKS;
    const BIRCH_PLANKS     = B.BIRCH_PLANKS     !== undefined ? B.BIRCH_PLANKS     : PLANKS;
    const ANCIENT_PLANKS   = B.ANCIENT_PLANKS   !== undefined ? B.ANCIENT_PLANKS   : PLANKS;

    const STONE_BRICKS     = B.STONE_BRICKS     !== undefined ? B.STONE_BRICKS     : COBBLE;
    const MOSSY_BRICKS     = B.MOSSY_BRICKS     !== undefined ? B.MOSSY_BRICKS     : COBBLE;
    const LIMESTONE_BRICKS = B.LIMESTONE_BRICKS !== undefined ? B.LIMESTONE_BRICKS : COBBLE;
    const SLATE_BRICKS     = B.SLATE_BRICKS     !== undefined ? B.SLATE_BRICKS     : COBBLE;
    const SANDSTONE        = B.SANDSTONE        !== undefined ? B.SANDSTONE        : COBBLE;
    const SANDSTONE_BRICKS = B.SANDSTONE_BRICKS !== undefined ? B.SANDSTONE_BRICKS : SANDSTONE;
    const BASALT_BRICKS    = B.BASALT_BRICKS    !== undefined ? B.BASALT_BRICKS    : COBBLE;

    const CRAFTING_TABLE   = B.CRAFTING_TABLE   !== undefined ? B.CRAFTING_TABLE   : PLANKS;
    const FURNACE          = B.FURNACE          !== undefined ? B.FURNACE          : COBBLE;
    const GLOW_SHROOM      = B.GLOW_SHROOM      !== undefined ? B.GLOW_SHROOM      : COBBLE;
    const CRYSTAL_CLUSTER  = B.CRYSTAL_CLUSTER  !== undefined ? B.CRYSTAL_CLUSTER  : COBBLE;

    const type = poi.type;

    // ------------------------------------------------------------------------
    // 1. WATCHTOWER — 7×7 Cobblestone & Oak Log medieval tower (11 blocks tall)
    //    Hollow interior, open doorway, spiral Pine Plank stairs to battlements
    // ------------------------------------------------------------------------
    if (type === 'watchtower') {
        // Deep solid foundation plinth
        fillBox(voxels, ox - 3, baseY - 5, oz - 3, ox + 3, baseY - 2, oz + 3, COBBLE);
        fillBox(voxels, ox - 3, baseY - 1, oz - 3, ox + 3, baseY - 1, oz + 3, STONE_BRICKS);

        // Clear tower shaft and front approach
        fillBox(voxels, ox - 3, baseY, oz - 3, ox + 3, baseY + 11, oz + 3, AIR);
        fillBox(voxels, ox - 1, baseY, oz + 4, ox + 1, baseY + 3, oz + 5, AIR);
        fillBox(voxels, ox - 1, baseY - 1, oz + 4, ox + 1, baseY - 1, oz + 4, COBBLE);

        // Perimeter walls y = baseY .. baseY + 8
        for (let dy = 0; dy <= 8; dy++) {
            const y = baseY + dy;
            const isBelt = (dy === 4 || dy === 8);
            for (let dx = -3; dx <= 3; dx++) {
                for (let dz = -3; dz <= 3; dz++) {
                    const onEdge = (dx === -3 || dx === 3 || dz === -3 || dz === 3);
                    if (!onEdge) continue;
                    const isCorner = (dx === -3 || dx === 3) && (dz === -3 || dz === 3);
                    let blk;
                    if (isCorner || isBelt) {
                        blk = OAK_LOG;
                    } else if (dy === 0) {
                        blk = STONE_BRICKS;
                    } else if (dy < 4) {
                        blk = COBBLE;
                    } else {
                        blk = ((dx === 0 || dz === 0) ? COBBLE : OAK_PLANKS);
                    }
                    setB(voxels, ox + dx, y, oz + dz, blk);
                }
            }
        }

        // Open front doorway on South wall (dz = +3, 1-wide arch + jambs, 3-high clearance)
        fillBox(voxels, ox - 1, baseY, oz + 3, ox + 1, baseY + 1, oz + 3, AIR);
        setB(voxels, ox, baseY + 2, oz + 3, AIR);
        setB(voxels, ox - 2, baseY, oz + 3, OAK_LOG);
        setB(voxels, ox - 2, baseY + 1, oz + 3, OAK_LOG);
        setB(voxels, ox + 2, baseY, oz + 3, OAK_LOG);
        setB(voxels, ox + 2, baseY + 1, oz + 3, OAK_LOG);

        // Arrow-slit windows on lower and upper levels
        setB(voxels, ox - 3, baseY + 2, oz, AIR);
        setB(voxels, ox + 3, baseY + 2, oz, AIR);
        setB(voxels, ox, baseY + 2, oz - 3, AIR);
        setB(voxels, ox - 3, baseY + 6, oz, AIR);
        setB(voxels, ox + 3, baseY + 6, oz, AIR);
        setB(voxels, ox, baseY + 6, oz - 3, AIR);
        setB(voxels, ox, baseY + 6, oz + 3, AIR);

        // Lookout deck floor at y = baseY + 8 (with stairwell opening on NE/E side)
        fillBox(voxels, ox - 2, baseY + 8, oz - 2, ox + 2, baseY + 8, oz + 2, OAK_PLANKS);
        setB(voxels, ox + 1, baseY + 8, oz - 2, AIR);
        setB(voxels, ox + 2, baseY + 8, oz - 2, AIR);
        setB(voxels, ox + 2, baseY + 8, oz - 1, AIR);
        setB(voxels, ox + 2, baseY + 8, oz,     AIR);

        // Spiral interior Pine Plank stairs climbing baseY -> baseY + 8
        setB(voxels, ox - 2, baseY + 0, oz + 1, PINE_PLANKS);
        setB(voxels, ox - 2, baseY + 1, oz + 0, PINE_PLANKS);
        setB(voxels, ox - 2, baseY + 2, oz - 1, PINE_PLANKS);
        setB(voxels, ox - 2, baseY + 3, oz - 2, PINE_PLANKS);
        setB(voxels, ox - 1, baseY + 3, oz - 2, PINE_PLANKS);
        setB(voxels, ox + 0, baseY + 4, oz - 2, PINE_PLANKS);
        setB(voxels, ox + 1, baseY + 5, oz - 2, PINE_PLANKS);
        setB(voxels, ox + 2, baseY + 6, oz - 2, PINE_PLANKS);
        setB(voxels, ox + 2, baseY + 6, oz - 1, PINE_PLANKS);
        setB(voxels, ox + 2, baseY + 7, oz + 0, PINE_PLANKS);
        setB(voxels, ox + 2, baseY + 8, oz + 1, PINE_PLANKS);

        // Ground-floor ranger furnishings
        setB(voxels, ox + 2, baseY, oz + 2, CRAFTING_TABLE);
        setB(voxels, ox - 2, baseY, oz + 2, FURNACE);

        // Battlement parapet (y = baseY + 9) & Stone Brick crenelations (y = baseY + 10)
        for (let dx = -3; dx <= 3; dx++) {
            for (let dz = -3; dz <= 3; dz++) {
                if (dx !== -3 && dx !== 3 && dz !== -3 && dz !== 3) continue;
                setB(voxels, ox + dx, baseY + 9, oz + dz, STONE_BRICKS);
                if (((dx + dz) & 1) === 0) {
                    setB(voxels, ox + dx, baseY + 10, oz + dz, STONE_BRICKS);
                }
            }
        }
        return true;
    }

    // ------------------------------------------------------------------------
    // 2. RUIN — 8×8 weathered Stone Brick & Mossy Brick ruined hall
    //    Collapsed wall gaps, mossy floor tiles, stone archway, sheltered alcove
    // ------------------------------------------------------------------------
    if (type === 'ruin') {
        // Footprint: dx = -4..+3, dz = -4..+3 (8×8)
        fillBox(voxels, ox - 4, baseY - 5, oz - 4, ox + 3, baseY - 2, oz + 3, COBBLE);
        fillBox(voxels, ox - 4, baseY, oz - 4, ox + 3, baseY + 7, oz + 3, AIR);

        // Front approach clearance + threshold
        fillBox(voxels, ox - 2, baseY, oz + 4, ox + 1, baseY + 3, oz + 5, AIR);
        fillBox(voxels, ox - 1, baseY - 1, oz + 4, ox, baseY - 1, oz + 4, MOSSY_BRICKS);

        // Weathered mossy stone floor
        for (let dx = -4; dx <= 3; dx++) {
            for (let dz = -4; dz <= 3; dz++) {
                const h = hashInt(ox + dx, baseY, oz + dz);
                const blk = h < 110 ? MOSSY_BRICKS : (h < 225 ? STONE_BRICKS : COBBLE);
                setB(voxels, ox + dx, baseY - 1, oz + dz, blk);
            }
        }

        // Weathered perimeter walls with collapsed gaps
        for (let dx = -4; dx <= 3; dx++) {
            for (let dz = -4; dz <= 3; dz++) {
                const onEdge = (dx === -4 || dx === 3 || dz === -4 || dz === 3);
                if (!onEdge) continue;
                const isCorner = (dx === -4 || dx === 3) && (dz === -4 || dz === 3);

                // Collapsed breach on East wall (dx = +3, dz = -1..0) and West gap (dx = -4, dz = +1)
                let wallH;
                if (isCorner) {
                    wallH = 5;
                } else if (dz === -4 || (dz <= -2 && (dx === -4 || dx === 3))) {
                    // Intact North sheltered alcove walls
                    wallH = 4;
                } else if (dx === 3 && (dz === -1 || dz === 0)) {
                    wallH = 1; // Collapsed rubble gap
                } else if (dx === -4 && dz === 1) {
                    wallH = 2; // Weathered breach
                } else {
                    const h = hashInt(ox + dx, 17, oz + dz);
                    wallH = 2 + (h % 3); // 2..4 blocks tall
                }

                for (let dy = 0; dy < wallH; dy++) {
                    const h = hashInt(ox + dx, baseY + dy, oz + dz);
                    const blk = h < 105 ? MOSSY_BRICKS : STONE_BRICKS;
                    setB(voxels, ox + dx, baseY + dy, oz + dz, blk);
                }
            }
        }

        // South stone archway (dz = +3, open 2-wide × 3-high at dx = -1..0)
        fillBox(voxels, ox - 1, baseY, oz + 3, ox, baseY + 2, oz + 3, AIR);
        for (let dy = 0; dy <= 3; dy++) {
            setB(voxels, ox - 2, baseY + dy, oz + 3, dy === 1 ? MOSSY_BRICKS : STONE_BRICKS);
            setB(voxels, ox + 1, baseY + dy, oz + 3, dy === 2 ? MOSSY_BRICKS : STONE_BRICKS);
        }
        fillBox(voxels, ox - 2, baseY + 3, oz + 3, ox + 1, baseY + 3, oz + 3, STONE_BRICKS);
        setB(voxels, ox - 1, baseY + 4, oz + 3, MOSSY_BRICKS);
        setB(voxels, ox,     baseY + 4, oz + 3, STONE_BRICKS);

        // Sheltered North alcove (dz = -4..-2) with columns and partial stone roof
        for (let dy = 0; dy <= 3; dy++) {
            setB(voxels, ox - 2, baseY + dy, oz - 2, dy === 0 ? MOSSY_BRICKS : STONE_BRICKS);
            setB(voxels, ox + 1, baseY + dy, oz - 2, dy === 2 ? MOSSY_BRICKS : STONE_BRICKS);
        }
        for (let dx = -4; dx <= 3; dx++) {
            for (let dz = -4; dz <= -2; dz++) {
                // Leave a weathered hole in the SE corner of the alcove roof
                if (dx === 2 && dz === -2) continue;
                const h = hashInt(ox + dx, baseY + 4, oz + dz);
                setB(voxels, ox + dx, baseY + 4, oz + dz, h < 120 ? MOSSY_BRICKS : STONE_BRICKS);
            }
        }

        // Sheltered alcove hearth & weathered workbench
        setB(voxels, ox - 3, baseY, oz - 3, FURNACE);
        setB(voxels, ox + 2, baseY, oz - 3, CRAFTING_TABLE);
        return true;
    }

    // ------------------------------------------------------------------------
    // 3. DESERT SHRINE — 9×9 stepped Sandstone & Sandstone Brick pyramid temple
    //    2-wide pillared entrance, hollow sanctum chamber, central altar plinth
    // ------------------------------------------------------------------------
    if (type === 'desert_shrine') {
        // Deep foundation plinth
        fillBox(voxels, ox - 4, baseY - 5, oz - 4, ox + 4, baseY - 2, oz + 4, SANDSTONE);
        fillBox(voxels, ox - 4, baseY - 1, oz - 4, ox + 4, baseY - 1, oz + 4, SANDSTONE_BRICKS);

        // Clear envelope
        fillBox(voxels, ox - 4, baseY, oz - 4, ox + 4, baseY + 8, oz + 4, AIR);
        fillBox(voxels, ox - 2, baseY, oz + 5, ox + 1, baseY + 3, oz + 5, AIR);
        fillBox(voxels, ox - 1, baseY - 1, oz + 5, ox, baseY - 1, oz + 5, SANDSTONE_BRICKS);

        // Stepped pyramid tiers
        fillBox(voxels, ox - 4, baseY,     oz - 4, ox + 4, baseY + 1, oz + 4, SANDSTONE);
        fillBox(voxels, ox - 4, baseY + 2, oz - 4, ox + 4, baseY + 2, oz + 4, SANDSTONE_BRICKS);
        fillBox(voxels, ox - 3, baseY + 3, oz - 3, ox + 3, baseY + 4, oz + 3, SANDSTONE_BRICKS);
        fillBox(voxels, ox - 2, baseY + 5, oz - 2, ox + 2, baseY + 5, oz + 2, SANDSTONE);
        fillBox(voxels, ox - 1, baseY + 6, oz - 1, ox + 1, baseY + 6, oz + 1, SANDSTONE_BRICKS);
        setB(voxels, ox, baseY + 7, oz, SANDSTONE_BRICKS);

        // Corner brick quoins on lower tier
        for (let dy = 0; dy <= 2; dy++) {
            setB(voxels, ox - 4, baseY + dy, oz - 4, SANDSTONE_BRICKS);
            setB(voxels, ox + 4, baseY + dy, oz - 4, SANDSTONE_BRICKS);
            setB(voxels, ox - 4, baseY + dy, oz + 4, SANDSTONE_BRICKS);
            setB(voxels, ox + 4, baseY + dy, oz + 4, SANDSTONE_BRICKS);
        }

        // Hollow vaulted interior sanctum (5×5×4 + upper 3×3×1 vault)
        fillBox(voxels, ox - 2, baseY, oz - 2, ox + 2, baseY + 3, oz + 2, AIR);
        fillBox(voxels, ox - 1, baseY + 4, oz - 1, ox + 1, baseY + 4, oz + 1, AIR);

        // 2-wide pillared entrance corridor on South face (dx = -1..0, dz = +3..+4)
        fillBox(voxels, ox - 1, baseY, oz + 3, ox, baseY + 2, oz + 4, AIR);
        for (let dy = 0; dy <= 3; dy++) {
            setB(voxels, ox - 2, baseY + dy, oz + 4, SANDSTONE_BRICKS);
            setB(voxels, ox + 1, baseY + dy, oz + 4, SANDSTONE_BRICKS);
        }
        fillBox(voxels, ox - 2, baseY + 3, oz + 4, ox + 1, baseY + 3, oz + 4, SANDSTONE_BRICKS);

        // Central sanctum altar plinth with glowing crystal finial
        setB(voxels, ox, baseY,     oz, SANDSTONE_BRICKS);
        setB(voxels, ox, baseY + 1, oz, CRYSTAL_CLUSTER);
        return true;
    }

    // ------------------------------------------------------------------------
    // 4. JUNGLE TEMPLE — 9×9 overgrown Mossy Brick & Ancient Log stepped shrine
    //    Vine-draped columns, open archway, sunken interior relic chamber
    // ------------------------------------------------------------------------
    if (type === 'jungle_temple') {
        // Deep foundation enclosing the sunken relic chamber
        fillBox(voxels, ox - 4, baseY - 5, oz - 4, ox + 4, baseY - 1, oz + 4, MOSSY_BRICKS);
        fillBox(voxels, ox - 4, baseY, oz - 4, ox + 4, baseY + 7, oz + 4, AIR);
        fillBox(voxels, ox - 1, baseY, oz + 5, ox + 1, baseY + 3, oz + 5, AIR);
        fillBox(voxels, ox - 1, baseY - 1, oz + 5, ox + 1, baseY - 1, oz + 5, MOSSY_BRICKS);

        // Lower shrine perimeter walls (y = baseY .. baseY + 3)
        for (let dy = 0; dy <= 3; dy++) {
            for (let dx = -4; dx <= 4; dx++) {
                for (let dz = -4; dz <= 4; dz++) {
                    if (dx !== -4 && dx !== 4 && dz !== -4 && dz !== 4) continue;
                    const h = hashInt(ox + dx, baseY + dy, oz + dz);
                    setB(voxels, ox + dx, baseY + dy, oz + dz, h < 190 ? MOSSY_BRICKS : STONE_BRICKS);
                }
            }
        }

        // Stepped overgrown roof tiers
        fillBox(voxels, ox - 3, baseY + 4, oz - 3, ox + 3, baseY + 4, oz + 3, MOSSY_BRICKS);
        fillBox(voxels, ox - 2, baseY + 5, oz - 2, ox + 2, baseY + 5, oz + 2, MOSSY_BRICKS);
        fillBox(voxels, ox - 1, baseY + 6, oz - 1, ox + 1, baseY + 6, oz + 1, ANCIENT_LOG);
        // Hollow roof underside for airy sanctum
        fillBox(voxels, ox - 2, baseY + 4, oz - 2, ox + 2, baseY + 4, oz + 2, AIR);

        // Ancient Log corner columns & vine-draped accents
        for (let dy = -1; dy <= 4; dy++) {
            setB(voxels, ox - 4, baseY + dy, oz - 4, ANCIENT_LOG);
            setB(voxels, ox + 4, baseY + dy, oz - 4, ANCIENT_LOG);
            setB(voxels, ox - 4, baseY + dy, oz + 4, ANCIENT_LOG);
            setB(voxels, ox + 4, baseY + dy, oz + 4, ANCIENT_LOG);
        }
        // Draped mossy overhang accents around upper columns
        setB(voxels, ox - 4, baseY + 3, oz + 3, MOSSY_BRICKS);
        setB(voxels, ox + 4, baseY + 3, oz + 3, MOSSY_BRICKS);
        setB(voxels, ox - 3, baseY + 4, oz + 4, MOSSY_BRICKS);
        setB(voxels, ox + 3, baseY + 4, oz + 4, MOSSY_BRICKS);

        // Open 3-wide × 3-high South archway flanked by Ancient Log columns
        fillBox(voxels, ox - 1, baseY, oz + 4, ox + 1, baseY + 2, oz + 4, AIR);
        for (let dy = 0; dy <= 3; dy++) {
            setB(voxels, ox - 2, baseY + dy, oz + 4, ANCIENT_LOG);
            setB(voxels, ox + 2, baseY + dy, oz + 4, ANCIENT_LOG);
        }
        fillBox(voxels, ox - 2, baseY + 3, oz + 4, ox + 2, baseY + 3, oz + 4, ANCIENT_PLANKS);

        // Sunken interior relic chamber (floor at y = baseY - 3, 2 blocks sunken)
        fillBox(voxels, ox - 2, baseY - 2, oz - 2, ox + 2, baseY - 1, oz + 1, AIR);
        // Walkable carved entry steps descending from South archway into sunken chamber
        fillBox(voxels, ox - 1, baseY - 1, oz + 2, ox + 1, baseY - 1, oz + 2, ANCIENT_PLANKS);
        fillBox(voxels, ox - 1, baseY - 2, oz + 1, ox + 1, baseY - 2, oz + 1, MOSSY_BRICKS);

        // Central relic pedestal & bioluminescent sconces
        setB(voxels, ox,     baseY - 2, oz - 1, ANCIENT_LOG);
        setB(voxels, ox,     baseY - 1, oz - 1, CRYSTAL_CLUSTER);
        setB(voxels, ox - 2, baseY - 2, oz - 2, GLOW_SHROOM);
        setB(voxels, ox + 2, baseY - 2, oz - 2, GLOW_SHROOM);
        return true;
    }

    // ------------------------------------------------------------------------
    // 5. MINESHAFT — 7×7 Pine Log & Pine Plank minehead frame + reinforced
    //    timber tunnel portal descending 6 blocks underground into a lit gallery
    // ------------------------------------------------------------------------
    if (type === 'mineshaft') {
        // Surface foundation plinth
        fillBox(voxels, ox - 3, baseY - 5, oz - 3, ox + 3, baseY - 1, oz + 3, COBBLE);
        fillBox(voxels, ox - 3, baseY, oz - 3, ox + 3, baseY + 5, oz + 4, AIR);
        fillBox(voxels, ox - 1, baseY - 1, oz + 3, ox + 1, baseY - 1, oz + 4, PINE_PLANKS);

        // Surface minehead timber posts (Pine Logs) & canopy roof (Pine Planks)
        for (let dy = 0; dy <= 3; dy++) {
            setB(voxels, ox - 3, baseY + dy, oz - 3, PINE_LOG);
            setB(voxels, ox + 3, baseY + dy, oz - 3, PINE_LOG);
            setB(voxels, ox - 3, baseY + dy, oz + 3, PINE_LOG);
            setB(voxels, ox + 3, baseY + dy, oz + 3, PINE_LOG);
        }
        // Horizontal crossbeams
        fillBox(voxels, ox - 3, baseY + 3, oz - 3, ox + 3, baseY + 3, oz - 3, PINE_LOG);
        fillBox(voxels, ox - 3, baseY + 3, oz + 3, ox + 3, baseY + 3, oz + 3, PINE_LOG);
        fillBox(voxels, ox - 3, baseY + 3, oz - 3, ox - 3, baseY + 3, oz + 3, PINE_LOG);
        fillBox(voxels, ox + 3, baseY + 3, oz - 3, ox + 3, baseY + 3, oz + 3, PINE_LOG);
        // Canopy roof
        fillBox(voxels, ox - 3, baseY + 4, oz - 3, ox + 3, baseY + 4, oz + 3, PINE_PLANKS);

        // Surface utility stations
        setB(voxels, ox - 3, baseY, oz + 1, CRAFTING_TABLE);
        setB(voxels, ox + 3, baseY, oz + 1, FURNACE);

        // Underground lit gallery at y = baseY - 6 (floor at baseY - 7, 3-high interior)
        // Enclose with solid masonry shell first so caves/water never breach it
        fillBox(voxels, ox - 4, baseY - 7, oz - 6, ox + 4, baseY - 3, oz - 2, SLATE_BRICKS);
        fillBox(voxels, ox - 3, baseY - 7, oz - 5, ox + 3, baseY - 7, oz - 3, BASALT_BRICKS);
        fillBox(voxels, ox - 3, baseY - 6, oz - 5, ox + 3, baseY - 4, oz - 3, AIR);

        // Gallery timber support arches
        for (let dy = -6; dy <= -4; dy++) {
            setB(voxels, ox - 2, baseY + dy, oz - 4, PINE_LOG);
            setB(voxels, ox + 2, baseY + dy, oz - 4, PINE_LOG);
        }
        fillBox(voxels, ox - 2, baseY - 4, oz - 4, ox + 2, baseY - 4, oz - 4, PINE_PLANKS);

        // Lit gallery accents (glowing crystal, shrooms & smelter furnace)
        setB(voxels, ox - 3, baseY - 5, oz - 5, GLOW_SHROOM);
        setB(voxels, ox + 3, baseY - 5, oz - 5, CRYSTAL_CLUSTER);
        setB(voxels, ox,     baseY - 6, oz - 5, FURNACE);

        // Descending 3-wide carved stone staircase: 6 steps from dz = +2 (baseY - 1) down to dz = -3 (baseY - 6)
        for (let step = 1; step <= 6; step++) {
            const dz = 3 - step;           // +2, +1, 0, -1, -2, -3
            const floorY = baseY - step - 1;
            const headY = baseY - step;    // player feet at baseY - step

            // Solid stone enclosure around step shaft
            fillBox(voxels, ox - 2, floorY, oz + dz, ox + 2, headY + 3, oz + dz, COBBLE);
            // Carved stone step tread (3-wide)
            fillBox(voxels, ox - 1, floorY, oz + dz, ox + 1, floorY, oz + dz, STONE_BRICKS);
            // Clear 3-high walkable air headroom above step
            fillBox(voxels, ox - 1, headY, oz + dz, ox + 1, headY + 2, oz + dz, AIR);

            // Reinforced timber portal frames every 2 steps
            if ((step & 1) === 1) {
                setB(voxels, ox - 2, headY,     oz + dz, PINE_LOG);
                setB(voxels, ox - 2, headY + 1, oz + dz, PINE_LOG);
                setB(voxels, ox - 2, headY + 2, oz + dz, PINE_LOG);
                setB(voxels, ox + 2, headY,     oz + dz, PINE_LOG);
                setB(voxels, ox + 2, headY + 1, oz + dz, PINE_LOG);
                setB(voxels, ox + 2, headY + 2, oz + dz, PINE_LOG);
                fillBox(voxels, ox - 2, headY + 3, oz + dz, ox + 2, headY + 3, oz + dz, PINE_PLANKS);
            }
        }
        // Clear transition into gallery at dz = -3 so player walks smoothly into gallery
        fillBox(voxels, ox - 1, baseY - 6, oz - 3, ox + 1, baseY - 4, oz - 3, AIR);
        return true;
    }

    // ------------------------------------------------------------------------
    // 6. NOMAD CAMP — 7×7 Birch Log & Birch Plank timber lean-to lodge
    //    Open front, stone hearth floor, angled shelter roof
    // ------------------------------------------------------------------------
    if (type === 'nomad_camp') {
        // Deep foundation plinth & stone hearth floor
        fillBox(voxels, ox - 3, baseY - 5, oz - 3, ox + 3, baseY - 2, oz + 3, COBBLE);
        fillBox(voxels, ox - 3, baseY - 1, oz - 3, ox + 3, baseY - 1, oz + 3, STONE_BRICKS);
        // Dark stone hearth pad in center-back
        fillBox(voxels, ox - 1, baseY - 1, oz - 2, ox + 1, baseY - 1, oz, SLATE_BRICKS);

        // Clear lodge interior and open front approach
        fillBox(voxels, ox - 3, baseY, oz - 3, ox + 3, baseY + 6, oz + 4, AIR);
        fillBox(voxels, ox - 2, baseY - 1, oz + 4, ox + 2, baseY - 1, oz + 4, COBBLE);

        // Back wall (North, dz = -3, y = baseY .. baseY + 2)
        fillBox(voxels, ox - 2, baseY, oz - 3, ox + 2, baseY + 2, oz - 3, BIRCH_PLANKS);
        for (let dy = 0; dy <= 2; dy++) {
            setB(voxels, ox - 3, baseY + dy, oz - 3, BIRCH_LOG);
            setB(voxels, ox + 3, baseY + dy, oz - 3, BIRCH_LOG);
        }

        // Tapered side walls (West dx = -3, East dx = +3) rising toward the open front
        for (let dz = -2; dz <= 2; dz++) {
            const topDy = dz <= -2 ? 2 : (dz <= 1 ? 3 : 4);
            for (let dy = 0; dy < topDy; dy++) {
                const blk = dz === 2 ? BIRCH_LOG : BIRCH_PLANKS;
                setB(voxels, ox - 3, baseY + dy, oz + dz, blk);
                setB(voxels, ox + 3, baseY + dy, oz + dz, blk);
            }
        }

        // Angled Birch Plank lean-to shelter roof (sloping up from North to South)
        fillBox(voxels, ox - 3, baseY + 3, oz - 3, ox + 3, baseY + 3, oz - 2, BIRCH_PLANKS);
        fillBox(voxels, ox - 3, baseY + 4, oz - 1, ox + 3, baseY + 4, oz + 1, BIRCH_PLANKS);
        fillBox(voxels, ox - 3, baseY + 5, oz + 2, ox + 3, baseY + 5, oz + 3, BIRCH_PLANKS);
        // Front eave timber beam
        fillBox(voxels, ox - 3, baseY + 5, oz + 3, ox + 3, baseY + 5, oz + 3, BIRCH_LOG);

        // Stone hearth & camp furnishings (open front stays completely walkable)
        setB(voxels, ox,     baseY, oz - 2, FURNACE);
        setB(voxels, ox - 1, baseY, oz - 2, COBBLE);
        setB(voxels, ox + 1, baseY, oz - 2, COBBLE);
        setB(voxels, ox - 2, baseY, oz,     CRAFTING_TABLE);
        setB(voxels, ox + 2, baseY, oz - 1, BIRCH_PLANKS);
        setB(voxels, ox + 2, baseY, oz,     BIRCH_PLANKS);
        return true;
    }

    // ------------------------------------------------------------------------
    // 7. WAYSTONE — 7×7 circular Limestone Brick & Slate Brick ceremonial terrace
    //    4 carved standing monolith pillars; center (poi.wx, baseY, poi.wz) kept clear!
    // ------------------------------------------------------------------------
    if (type === 'waystone') {
        // Clear air above the entire 7×7 plaza
        fillBox(voxels, ox - 3, baseY, oz - 3, ox + 3, baseY + 7, oz + 3, AIR);

        // Circular stone terrace (dx^2 + dz^2 <= 13 excludes the 4 outer corners)
        for (let dx = -3; dx <= 3; dx++) {
            for (let dz = -3; dz <= 3; dz++) {
                const distSq = dx * dx + dz * dz;
                if (distSq > 13) continue;

                // Deep foundation plinth
                for (let dy = -5; dy <= -2; dy++) {
                    setB(voxels, ox + dx, baseY + dy, oz + dz, SLATE_BRICKS);
                }

                // Ceremonial terrace floor pattern at y = baseY - 1
                let floorBlk;
                if (distSq >= 9) {
                    floorBlk = SLATE_BRICKS;
                } else if (dx === 0 && dz === 0) {
                    floorBlk = LIMESTONE_BRICKS;
                } else if (dx === 0 || dz === 0) {
                    floorBlk = SLATE_BRICKS;
                } else {
                    floorBlk = LIMESTONE_BRICKS;
                }
                setB(voxels, ox + dx, baseY - 1, oz + dz, floorBlk);
            }
        }

        // 4 carved standing monolith pillars around the open central plaza at (±2, ±2)
        for (let sx = -1; sx <= 1; sx += 2) {
            for (let sz = -1; sz <= 1; sz += 2) {
                const px = ox + sx * 2;
                const pz = oz + sz * 2;
                setB(voxels, px, baseY + 0, pz, SLATE_BRICKS);
                setB(voxels, px, baseY + 1, pz, LIMESTONE_BRICKS);
                setB(voxels, px, baseY + 2, pz, SLATE_BRICKS);
                setB(voxels, px, baseY + 3, pz, LIMESTONE_BRICKS);
                setB(voxels, px, baseY + 4, pz, SLATE_BRICKS);
                setB(voxels, px, baseY + 5, pz, CRYSTAL_CLUSTER);
            }
        }
        return true;
    }

    return false;
}

    Object.assign(window.AE, { stampVoxelPOI });
})();
