// Module: src/world/voxels.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v2.0 — 16×128×16 Volumetric Voxel Registry
// Rock Strata, 5 Cave Biomes, Vintage Story Tiered Ores & Light-Emitting Blocks
// ============================================================================

const { CHUNK_SIZE } = window.AE;

const CHUNK_HEIGHT = 128;
const WATER_Y = 32; // 32 blocks deep earth/caves below sea level, 96 blocks soaring mountains above!

const BLOCK = {
    AIR:             0,
    BEDROCK:         1,
    STONE:           2,  // Igneous Granite
    DIRT:            3,
    GRASS:           4,
    SAND:            5,
    GRAVEL:          6,
    SNOW:            7,
    WATER:           8,
    ICE:             9,
    MOSS:            10,
    HEATHER:         11,
    BIRCH_GRASS:     12,
    TERRACOTTA:      13,
    REDROCK:         14,
    BASALT:          15,
    ASH:             16,
    PEAT:            17,
    IRON_ORE:        18, // Tier 3 (Bronze Pickaxe required!) — Hematite / Magnetite
    OBSIDIAN:        19, // Tier 2
    FLINT_ROCK:      20, // Tier 1
    COBBLE:          21,
    SANDSTONE:       22,
    SALT_CRUST:      23,
    SAVANNA_GRASS:   24,
    JUNGLE_TURF:     25,
    MUD:             26,
    PLANKS:          27,
    CRAFTING_TABLE:  28,
    FURNACE:         29,
    // v2.0 Rock Strata, Cave Biomes & Vintage Story Ores
    LIMESTONE:       30, // Sedimentary upper rock stratum
    SLATE:           31, // Metamorphic mid rock stratum
    DRIPSTONE:       32, // Limestone cavern speleothem
    GLOW_SHROOM:     33, // Bioluminescent Fungal Grotto light block (emits 11)
    CRYSTAL_CLUSTER: 34, // Crystal Geode glowing quartz/amethyst (emits 13)
    MAGMA_ROCK:      35, // Deep Mantle magma crust (emits 14)
    SURFACE_COPPER:  36, // Tier 1 — Loose surface copper-bearing stone!
    COPPER_ORE:      37, // Tier 2 — Native Copper / Malachite vein
    TIN_ORE:         38, // Tier 2 — Cassiterite (Tin Bronze alloy)
    ZINC_ORE:        39, // Tier 2 — Sphalerite (Bismuth Bronze alloy)
    BISMUTH_ORE:     40, // Tier 2 — Bismuthinite (Bismuth Bronze alloy)
    GOLD_SILVER_ORE: 41, // Tier 2 — Gold/Silver (Black Bronze alloy)
    // v2.1 Wood Logs, Species Planks & Vintage Story Stone Masonry Blocks
    OAK_LOG:         42,
    PINE_LOG:        43,
    BIRCH_LOG:       44,
    ANCIENT_LOG:     45,
    OAK_PLANKS:      46,
    PINE_PLANKS:     47,
    BIRCH_PLANKS:    48,
    ANCIENT_PLANKS:  49,
    STONE_BRICKS:    50,
    MOSSY_BRICKS:    51,
    LIMESTONE_BRICKS:52,
    SLATE_BRICKS:    53,
    SANDSTONE_BRICKS:54,
    BASALT_BRICKS:   55,
    MUDBRICKS:       56,
    REDWOOD_LOG:     57,
    JUNGLE_LOG:      58,
    SWAMP_LOG:       59,
    ACACIA_LOG:      60,
    REDWOOD_PLANKS:  61,
    JUNGLE_PLANKS:   62,
    SWAMP_PLANKS:    63,
    ACACIA_PLANKS:   64,
    // v4.2 Vintage Story & TFC Mining System
    COAL_ORE:        65, // Tier 1 — Lignite / Brown Coal seam
    BITUMINOUS_ORE:  66, // Tier 2 — High-grade Bituminous Coal
    QUARTZ_ORE:      67, // Tier 2 — Milky Quartz vein (hosts child Gold/Silver)
    SUPPORT_BEAM:    68, // Wooden Mine Support Beam (prevents 9x5x9 cave-ins)
    SHALE:           69, // Sedimentary Shale stratum
    RUBBLE:          70, // Collapsed cave-in rubble
    // v5.3 Expanded Ores & Industrial Minerals
    MALACHITE_ORE:   71, // Tier 2 — Emerald-green Copper Carbonate (Limestone)
    GALENA_ORE:      72, // Tier 2 — Cubic Silver-Lead Ore (Galena)
    HALITE_ORE:      73, // Tier 1 — Crystalline Rock Salt (Food Preservation)
    SULFUR_ORE:      74, // Tier 1 — Volcanic Brimstone Sulfur (Blasting Bombs)
    SALTPETER_ORE:   75, // Tier 1 — Cave-Wall Nitrate Crust (Blasting Bombs)
    GOLD_ORE:        76, // Tier 3 — Pure Native Gold Vein
    SILVER_ORE:      77, // Tier 3 — Pure Native Silver Vein
    GEM_ORE:         78, // Tier 3 — Deep Ruby/Sapphire/Emerald Seam
    // v9.1 Realistic Vintage-Story Charcoal Pit Blocks
    FIREWOOD_PILE:   79, // Stacked split firewood logs for charcoal pit
    CHARCOAL_PILE:   80, // Completed carbonized charcoal block (drops 4x charcoal)
    // v10.0 Vintage Story Clays, Refractory & Greenhouse Glass
    RED_CLAY:        81, // Temperate soil clay deposit
    BLUE_CLAY:       82, // Riverbank / sea-level blue clay
    FIRE_CLAY:       83, // High-temp clay under coal seams (bloomery & steel)
    REFRACTORY_BRICK:84, // Cementation steel furnace refractory masonry
    GLASS_BLOCK:     85  // Greenhouse skylight glass block
};

// minTier: 0 = hand/anything, 1 = Flint/Stone Pick, 2 = Copper Pick, 3 = Bronze Pick
const BLOCK_DEFS = {
    [BLOCK.AIR]:             { name: 'Air',               solid: false, opaque: false, mineable: false, light: 0,  color: 0x000000 },
    [BLOCK.BEDROCK]:         { name: 'Mantle Bedrock',    solid: true,  opaque: true,  mineable: false, light: 0,  color: 0x16181e, footstep: 'stone' },
    [BLOCK.STONE]:           { name: 'Granite Stone',     solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 0, color: 0x6b7075, drop: 'stone',          footstep: 'stone' },
    [BLOCK.DIRT]:            { name: 'Earth Block',       solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x63503e, drop: 'dirt',           footstep: 'dirt' },
    [BLOCK.GRASS]:           { name: 'Meadow Turf',       solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x5b6e49, sideColor: 0x63503e, drop: 'dirt', footstep: 'grass' },
    [BLOCK.SAND]:            { name: 'Sand Block',        solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0xb59f76, drop: 'sand',           footstep: 'sand' },
    [BLOCK.GRAVEL]:          { name: 'Alluvial Gravel',   solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x787670, drop: 'gravel',         footstep: 'gravel' },
    [BLOCK.SNOW]:            { name: 'Glacial Snow',      solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0xf7fafc, sideColor: 0x6b5c4d, drop: 'dirt', footstep: 'snow' },
    [BLOCK.WATER]:           { name: 'Water',             solid: false, opaque: false, mineable: false, light: 0,  liquid: true, color: 0x3b6778, footstep: 'water' },
    [BLOCK.ICE]:             { name: 'Glacial Ice',       solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x9cb8c9, drop: 'stone',          footstep: 'ice' },
    [BLOCK.MOSS]:            { name: 'Mossy Turf',        solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x354d3c, sideColor: 0x4d4135, drop: 'dirt', footstep: 'grass' },
    [BLOCK.HEATHER]:         { name: 'Heather Turf',      solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x665863, sideColor: 0x54483e, drop: 'dirt', footstep: 'grass' },
    [BLOCK.BIRCH_GRASS]:     { name: 'Golden Turf',       solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x78764c, sideColor: 0x63523f, drop: 'dirt', footstep: 'grass' },
    [BLOCK.TERRACOTTA]:      { name: 'Terracotta',        solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x8f5b44, sideColor: 0x784a36, drop: 'stone', footstep: 'stone' },
    [BLOCK.REDROCK]:         { name: 'Red Sandstone',     solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 0, color: 0x734432, drop: 'stone',          footstep: 'stone' },
    [BLOCK.BASALT]:          { name: 'Dark Basalt',       solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 0, color: 0x3d414a, drop: 'stone',          footstep: 'stone' },
    [BLOCK.ASH]:             { name: 'Volcanic Ash',      solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x333036, sideColor: 0x262229, drop: 'stone', footstep: 'gravel' },
    [BLOCK.PEAT]:            { name: 'Peatland Moss',     solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x414d3c, sideColor: 0x3b332b, drop: 'peat', dropCount: 2, footstep: 'mud' },
    [BLOCK.IRON_ORE]:        { name: 'Hematite Iron Ore', solid: true,  opaque: true,  mineable: true,  minTier: 3, isOre: true, light: 0, color: 0x8a513e, drop: 'iron_ore', footstep: 'ore' },
    [BLOCK.OBSIDIAN]:        { name: 'Obsidian Vein',     solid: true,  opaque: true,  mineable: true,  minTier: 2, isOre: true, light: 0, color: 0x3f2d59, drop: 'obsidian',    footstep: 'crystal' },
    [BLOCK.FLINT_ROCK]:      { name: 'Flint Seam',        solid: true,  opaque: true,  mineable: true,  minTier: 1, isOre: true, light: 0, color: 0x4b535e, drop: 'flint',       footstep: 'stone' },
    [BLOCK.COBBLE]:          { name: 'Stone Block',       solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 0, color: 0x737a82, drop: 'stone',          footstep: 'stone' },
    [BLOCK.SANDSTONE]:       { name: 'Sandstone',         solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 0, color: 0x9c8865, drop: 'sandstone',      footstep: 'stone' },
    [BLOCK.SALT_CRUST]:      { name: 'Alkali Salt',       solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0xc2beb2, drop: 'sand',           footstep: 'gravel' },
    [BLOCK.SAVANNA_GRASS]:   { name: 'Savanna Turf',      solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x857b4e, sideColor: 0x6b563c, drop: 'dirt', footstep: 'grass' },
    [BLOCK.JUNGLE_TURF]:     { name: 'Jungle Loam',       solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x2e5235, sideColor: 0x473828, drop: 'dirt', footstep: 'grass' },
    [BLOCK.MUD]:             { name: 'Swamp Mud',         solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x3b352c, sideColor: 0x2e2922, drop: 'dirt', footstep: 'mud' },
    [BLOCK.PLANKS]:          { name: 'Oak Timber Planks', solid: true,  opaque: true,  mineable: true,  minTier: 0, requiresAxe: true, light: 0, color: 0x9c7448, sideColor: 0x87623a, drop: 'planks', footstep: 'wood' },
    [BLOCK.CRAFTING_TABLE]:  { name: 'Crafting Table',    solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, customStation: 'table',   color: 0xb3824c, sideColor: 0x6b4728, drop: 'workbench', footstep: 'wood' },
    [BLOCK.FURNACE]:         { name: 'Stone Furnace',     solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 12, lightRGB: [12, 8, 3], customStation: 'furnace', color: 0x5c626b, sideColor: 0x42474f, drop: 'furnace',   footstep: 'stone' },
    [BLOCK.LIMESTONE]:       { name: 'Limestone',         solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 0, color: 0x8c8a7e, drop: 'limestone',          footstep: 'stone' },
    [BLOCK.SLATE]:           { name: 'Metamorphic Slate', solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 0, color: 0x4f5661, drop: 'slate',          footstep: 'stone' },
    [BLOCK.DRIPSTONE]:       { name: 'Cavern Dripstone',  solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 0, color: 0x7c7062, drop: 'stone',          footstep: 'stone' },
    [BLOCK.GLOW_SHROOM]:     { name: 'Luminous Fungus',   solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 11, lightRGB: [4, 11, 10], color: 0x48a89c, drop: 'glow_shroom',          footstep: 'mud' },
    [BLOCK.CRYSTAL_CLUSTER]: { name: 'Quartz Crystal',    solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 13, lightRGB: [8, 12, 14], color: 0x7cb8d4, drop: 'crystal_shard',         footstep: 'crystal' },
    [BLOCK.MAGMA_ROCK]:      { name: 'Magma Fissure',     solid: true,  opaque: true,  mineable: true,  minTier: 2, light: 14, lightRGB: [15, 7, 2], color: 0xc95224, drop: 'obsidian',      footstep: 'stone' },
    [BLOCK.SURFACE_COPPER]:  { name: 'Surface Copper',    solid: true,  opaque: true,  mineable: true,  minTier: 0, isOre: true, light: 0, color: 0x9c6d4e, drop: 'copper_nugget', footstep: 'ore' },
    [BLOCK.COPPER_ORE]:      { name: 'Native Copper Vein',solid: true,  opaque: true,  mineable: true,  minTier: 2, isOre: true, light: 0, color: 0xb86d42, drop: 'copper_nugget', footstep: 'ore' },
    [BLOCK.TIN_ORE]:         { name: 'Cassiterite (Tin)', solid: true,  opaque: true,  mineable: true,  minTier: 2, isOre: true, light: 0, color: 0x767f8a, drop: 'tin_nugget',    footstep: 'ore' },
    [BLOCK.ZINC_ORE]:        { name: 'Sphalerite (Zinc)', solid: true,  opaque: true,  mineable: true,  minTier: 2, isOre: true, light: 0, color: 0x868c74, drop: 'zinc_nugget',   footstep: 'ore' },
    [BLOCK.BISMUTH_ORE]:     { name: 'Bismuthinite Ore',  solid: true,  opaque: true,  mineable: true,  minTier: 2, isOre: true, light: 0, color: 0x5c7d78, drop: 'bismuth_nugget',footstep: 'ore' },
    [BLOCK.GOLD_SILVER_ORE]: { name: 'Electrum Vein',     solid: true,  opaque: true,  mineable: true,  minTier: 2, isOre: true, light: 0, color: 0xc4a44d, drop: 'silver_gold', footstep: 'ore' },
    [BLOCK.OAK_LOG]:         { name: 'Oak Log',           solid: true,  opaque: true,  mineable: true,  minTier: 0, requiresAxe: true, light: 0, color: 0x7a5c3c, sideColor: 0x4e3423, drop: 'oak_log',         footstep: 'wood' },
    [BLOCK.PINE_LOG]:        { name: 'Pine Log',          solid: true,  opaque: true,  mineable: true,  minTier: 0, requiresAxe: true, light: 0, color: 0x6b4c30, sideColor: 0x3f281b, drop: 'pine_log',        footstep: 'wood' },
    [BLOCK.BIRCH_LOG]:       { name: 'Birch Log',         solid: true,  opaque: true,  mineable: true,  minTier: 0, requiresAxe: true, light: 0, color: 0xbfb69f, sideColor: 0xd9d4c9, drop: 'birch_log',       footstep: 'wood' },
    [BLOCK.ANCIENT_LOG]:     { name: 'Ancient Log',       solid: true,  opaque: true,  mineable: true,  minTier: 0, requiresAxe: true, light: 0, color: 0x523929, sideColor: 0x3b2316, drop: 'ancient_log',     footstep: 'wood' },
    [BLOCK.OAK_PLANKS]:      { name: 'Oak Planks',        solid: true,  opaque: true,  mineable: true,  minTier: 0, requiresAxe: true, light: 0, color: 0x9c7448, sideColor: 0x87623a, drop: 'planks',          footstep: 'wood' },
    [BLOCK.PINE_PLANKS]:     { name: 'Pine Planks',       solid: true,  opaque: true,  mineable: true,  minTier: 0, requiresAxe: true, light: 0, color: 0x7d5836, sideColor: 0x694729, drop: 'pine_planks',     footstep: 'wood' },
    [BLOCK.BIRCH_PLANKS]:    { name: 'Birch Planks',      solid: true,  opaque: true,  mineable: true,  minTier: 0, requiresAxe: true, light: 0, color: 0xc9bc9b, sideColor: 0xb5a682, drop: 'birch_planks',    footstep: 'wood' },
    [BLOCK.ANCIENT_PLANKS]:  { name: 'Ancient Planks',    solid: true,  opaque: true,  mineable: true,  minTier: 0, requiresAxe: true, light: 0, color: 0x5c402c, sideColor: 0x472f1f, drop: 'ancient_planks',  footstep: 'wood' },
    [BLOCK.STONE_BRICKS]:    { name: 'Stone Ashlar',      solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 0, color: 0x7a8087, sideColor: 0x6a7078, drop: 'stone_bricks',    footstep: 'stone' },
    [BLOCK.MOSSY_BRICKS]:    { name: 'Mossy Stone Bricks',solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 0, color: 0x5c7058, sideColor: 0x50634d, drop: 'mossy_bricks',    footstep: 'stone' },
    [BLOCK.LIMESTONE_BRICKS]:{ name: 'Limestone Ashlar',  solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 0, color: 0xa6a192, sideColor: 0x948e7e, drop: 'limestone_bricks',footstep: 'stone' },
    [BLOCK.SLATE_BRICKS]:    { name: 'Slate Shingles',    solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 0, color: 0x444c57, sideColor: 0x383f4a, drop: 'slate_bricks',    footstep: 'stone' },
    [BLOCK.SANDSTONE_BRICKS]:{ name: 'Sandstone Ashlar',  solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 0, color: 0xb8a074, sideColor: 0xa38c62, drop: 'sandstone_bricks',footstep: 'stone' },
    [BLOCK.BASALT_BRICKS]:   { name: 'Basalt Ashlar',     solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 0, color: 0x363942, sideColor: 0x2b2e36, drop: 'basalt_bricks',   footstep: 'stone' },
    [BLOCK.MUDBRICKS]:       { name: 'Sun-Dried Mudbrick',solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 0, color: 0x7d654d, sideColor: 0x6b543e, drop: 'mudbricks',       footstep: 'stone' },
    [BLOCK.REDWOOD_LOG]:     { name: 'Redwood Log',       solid: true,  opaque: true,  mineable: true,  minTier: 0, requiresAxe: true, light: 0, color: 0x8c4430, sideColor: 0x6e3222, drop: 'redwood_log',     footstep: 'wood' },
    [BLOCK.JUNGLE_LOG]:      { name: 'Jungle Log',        solid: true,  opaque: true,  mineable: true,  minTier: 0, requiresAxe: true, light: 0, color: 0x7a5c38, sideColor: 0x594228, drop: 'jungle_log',      footstep: 'wood' },
    [BLOCK.SWAMP_LOG]:       { name: 'Swamp Oak Log',     solid: true,  opaque: true,  mineable: true,  minTier: 0, requiresAxe: true, light: 0, color: 0x59523e, sideColor: 0x3f3b2c, drop: 'swamp_log',       footstep: 'wood' },
    [BLOCK.ACACIA_LOG]:      { name: 'Acacia Log',        solid: true,  opaque: true,  mineable: true,  minTier: 0, requiresAxe: true, light: 0, color: 0x996942, sideColor: 0x6e5f4e, drop: 'acacia_log',      footstep: 'wood' },
    [BLOCK.REDWOOD_PLANKS]:  { name: 'Redwood Planks',    solid: true,  opaque: true,  mineable: true,  minTier: 0, requiresAxe: true, light: 0, color: 0x8a432e, sideColor: 0x753725, drop: 'redwood_planks',  footstep: 'wood' },
    [BLOCK.JUNGLE_PLANKS]:   { name: 'Jungle Planks',     solid: true,  opaque: true,  mineable: true,  minTier: 0, requiresAxe: true, light: 0, color: 0x916742, sideColor: 0x7a5535, drop: 'jungle_planks',   footstep: 'wood' },
    [BLOCK.SWAMP_PLANKS]:    { name: 'Swamp Planks',      solid: true,  opaque: true,  mineable: true,  minTier: 0, requiresAxe: true, light: 0, color: 0x5d5742, sideColor: 0x4c4735, drop: 'swamp_planks',    footstep: 'wood' },
    [BLOCK.ACACIA_PLANKS]:   { name: 'Acacia Planks',     solid: true,  opaque: true,  mineable: true,  minTier: 0, requiresAxe: true, light: 0, color: 0xb06d3c, sideColor: 0x965b30, drop: 'acacia_planks',   footstep: 'wood' },
    [BLOCK.COAL_ORE]:        { name: 'Lignite Coal Seam', solid: true,  opaque: true,  mineable: true,  minTier: 1, isOre: true, light: 0, color: 0x3b3835, drop: 'coal',          footstep: 'stone' },
    [BLOCK.BITUMINOUS_ORE]:  { name: 'Bituminous Coal',   solid: true,  opaque: true,  mineable: true,  minTier: 2, isOre: true, light: 0, color: 0x252830, drop: 'coal',          footstep: 'stone' },
    [BLOCK.QUARTZ_ORE]:      { name: 'Quartz Vein',       solid: true,  opaque: true,  mineable: true,  minTier: 2, isOre: true, light: 0, color: 0xd9d4c7, drop: 'crystal_shard', footstep: 'stone' },
    [BLOCK.SUPPORT_BEAM]:    { name: 'Support Beam',      solid: true,  opaque: true,  mineable: true,  minTier: 0, isSupport: true, light: 0, color: 0x7a5430, sideColor: 0x5c3d20, drop: 'support_beam', footstep: 'wood' },
    [BLOCK.SHALE]:           { name: 'Sedimentary Shale', solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 0, color: 0x595e66, drop: 'stone',         footstep: 'stone' },
    [BLOCK.RUBBLE]:          { name: 'Collapsed Rubble',  solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x62656b, drop: 'stone',         footstep: 'gravel' },
    [BLOCK.MALACHITE_ORE]:   { name: 'Malachite Copper',  solid: true,  opaque: true,  mineable: true,  minTier: 2, isOre: true, light: 0, color: 0x22a86e, drop: 'copper_nugget', footstep: 'ore' },
    [BLOCK.GALENA_ORE]:      { name: 'Galena (Lead Ore)', solid: true,  opaque: true,  mineable: true,  minTier: 2, isOre: true, light: 0, color: 0x7a8799, drop: 'lead_nugget',   footstep: 'ore' },
    [BLOCK.HALITE_ORE]:      { name: 'Halite (Rock Salt)',solid: true,  opaque: true,  mineable: true,  minTier: 1, isOre: true, light: 0, color: 0xe8d5ce, drop: 'rock_salt',     footstep: 'crystal' },
    [BLOCK.SULFUR_ORE]:      { name: 'Brimstone Sulfur',  solid: true,  opaque: true,  mineable: true,  minTier: 1, isOre: true, light: 0, color: 0xd9c216, drop: 'sulfur',        footstep: 'ore' },
    [BLOCK.SALTPETER_ORE]:   { name: 'Saltpeter Crust',   solid: true,  opaque: true,  mineable: true,  minTier: 1, isOre: true, light: 0, color: 0xd8d5cb, drop: 'saltpeter',     footstep: 'gravel' },
    [BLOCK.GOLD_ORE]:        { name: 'Native Gold Vein',  solid: true,  opaque: true,  mineable: true,  minTier: 3, isOre: true, light: 0, color: 0xeab308, drop: 'gold_nugget',   footstep: 'ore' },
    [BLOCK.SILVER_ORE]:      { name: 'Native Silver Vein',solid: true,  opaque: true,  mineable: true,  minTier: 3, isOre: true, light: 0, color: 0xcbd5e1, drop: 'silver_nugget', footstep: 'ore' },
    [BLOCK.GEM_ORE]:         { name: 'Deep Gemstone Seam',solid: true,  opaque: true,  mineable: true,  minTier: 3, isOre: true, light: 0, color: 0xe11d48, drop: 'gem_uncut',     footstep: 'crystal' },
    [BLOCK.FIREWOOD_PILE]:   { name: 'Firewood Pile',     solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x8a5c32, sideColor: 0x5e3c20, drop: 'firewood', footstep: 'wood' },
    [BLOCK.CHARCOAL_PILE]:   { name: 'Charcoal Pile',     solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x1e2229, sideColor: 0x14171c, drop: 'charcoal', dropCount: 4, footstep: 'gravel' },
    [BLOCK.RED_CLAY]:        { name: 'Red Clay Deposit',  solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x9e543c, sideColor: 0x82422e, drop: 'red_clay',      dropCount: 4, footstep: 'mud' },
    [BLOCK.BLUE_CLAY]:       { name: 'Blue Clay Deposit', solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x627380, sideColor: 0x4f5f6b, drop: 'blue_clay',     dropCount: 4, footstep: 'mud' },
    [BLOCK.FIRE_CLAY]:       { name: 'Fire Clay Deposit', solid: true,  opaque: true,  mineable: true,  minTier: 0, light: 0, color: 0x7d7668, sideColor: 0x666054, drop: 'fire_clay',     dropCount: 4, footstep: 'mud' },
    [BLOCK.REFRACTORY_BRICK]:{ name: 'Refractory Brick',  solid: true,  opaque: true,  mineable: true,  minTier: 1, light: 0, color: 0xc2b299, sideColor: 0xa6947c, drop: 'refractory_brick', footstep: 'stone' },
    [BLOCK.GLASS_BLOCK]:     { name: 'Greenhouse Glass',  solid: true,  opaque: false, mineable: true,  minTier: 0, light: 0, color: 0xd9f2f7, sideColor: 0xbce6f0, drop: 'glass_block',   footstep: 'crystal' }
};

function voxelIdx(lx, y, lz) {
    return (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
}

function indexVoxelEdit(world, ix, iy, iz, blockId) {
    if (!world.voxelEdits) world.voxelEdits = new Map();
    if (!world.voxelEditsByChunk) world.voxelEditsByChunk = new Map();
    world.voxelEdits.set(`${ix},${iy},${iz}`, blockId);
    const cx = Math.floor(ix / CHUNK_SIZE);
    const cz = Math.floor(iz / CHUNK_SIZE);
    const cKey = `${cx},${cz}`;
    let cMap = world.voxelEditsByChunk.get(cKey);
    if (!cMap) {
        cMap = new Map();
        world.voxelEditsByChunk.set(cKey, cMap);
    }
    const lx = ix - cx * CHUNK_SIZE;
    const lz = iz - cz * CHUNK_SIZE;
    cMap.set(voxelIdx(lx, iy, lz), blockId);
}

function getVoxel(world, wx, wy, wz) {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const iz = Math.floor(wz);
    if (iy < 0) return BLOCK.BEDROCK;
    if (iy >= CHUNK_HEIGHT) return BLOCK.AIR;
    const cx = Math.floor(ix / CHUNK_SIZE);
    const cz = Math.floor(iz / CHUNK_SIZE);
    const chunk = world.chunks.get(`${cx},${cz}`);
    if (!chunk || !chunk.voxels) return BLOCK.AIR;
    const lx = ix - cx * CHUNK_SIZE;
    const lz = iz - cz * CHUNK_SIZE;
    return chunk.voxels[voxelIdx(lx, iy, lz)];
}

function isSolidBlock(id) {
    const d = BLOCK_DEFS[id];
    return Boolean(d && d.solid);
}

function isOpaqueBlock(id) {
    const d = BLOCK_DEFS[id];
    return Boolean(d && d.opaque);
}

function isLiquidBlock(id) {
    return id === BLOCK.WATER;
}

const ZERO_RGB = [0, 0, 0];

function getBlockLightEmission(id) {
    const d = BLOCK_DEFS[id];
    return d ? (d.light || 0) : 0;
}

function getBlockLightEmissionRGB(id) {
    const d = BLOCK_DEFS[id];
    if (!d) return ZERO_RGB;
    if (d.lightRGB) return d.lightRGB;
    const l = d.light || 0;
    if (l > 0) return [l, Math.round(l * 0.72), Math.round(l * 0.35)];
    return ZERO_RGB;
}

function getStructureLightRGB(st) {
    if (!st) return null;
    if (st.type === 'campfire' || st.type === 'firepit') {
        if (st.fuel !== undefined && st.fuel <= 0) return null;
        if (st.lit === false) return null;
        return [15, 10, 4];
    }
    if (st.type === 'torch_post' || st.type === 'wall_sconce') return [15, 11, 5];
    if (st.type === 'iron_lantern') return [15, 13, 7];
    if (st.type === 'bloomery') {
        if (st.fuel !== undefined && st.fuel <= 0) return null;
        return [14, 7, 2];
    }
    return null;
}

function packLight16(r, g, b, s) {
    return (r & 15) | ((g & 15) << 4) | ((b & 15) << 8) | ((s & 15) << 12);
}
function unpackLightR(v) { return v & 15; }
function unpackLightG(v) { return (v >> 4) & 15; }
function unpackLightB(v) { return (v >> 8) & 15; }
function unpackLightS(v) { return (v >> 12) & 15; }

function setVoxel(world, wx, wy, wz, blockId) {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const iz = Math.floor(wz);
    if (iy < 1 || iy >= CHUNK_HEIGHT - 4) return null;
    const cx = Math.floor(ix / CHUNK_SIZE);
    const cz = Math.floor(iz / CHUNK_SIZE);
    const chunk = world.chunks.get(`${cx},${cz}`);
    if (!chunk || !chunk.voxels) return null;
    const lx = ix - cx * CHUNK_SIZE;
    const lz = iz - cz * CHUNK_SIZE;
    chunk.voxels[voxelIdx(lx, iy, lz)] = blockId;
    indexVoxelEdit(world, ix, iy, iz, blockId);

    const tile = world.tiles.get(`${ix},${iz}`);
    if (tile) {
        let topY = 0;
        for (let y = CHUNK_HEIGHT - 1; y >= 0; y--) {
            const b = chunk.voxels[voxelIdx(lx, y, lz)];
            if (isSolidBlock(b)) { topY = y + 1; break; }
        }
        tile.height = topY;
    }
    return { chunk, cx, cz, lx, lz };
}

function getColumnSurfaceY(world, wx, wz, maxY = CHUNK_HEIGHT - 1) {
    const ix = Math.floor(wx);
    const iz = Math.floor(wz);
    const cx = Math.floor(ix / CHUNK_SIZE);
    const cz = Math.floor(iz / CHUNK_SIZE);
    const chunk = world.chunks.get(`${cx},${cz}`);
    if (!chunk || !chunk.voxels) return WATER_Y + 1;
    const lx = ix - cx * CHUNK_SIZE;
    const lz = iz - cz * CHUNK_SIZE;
    for (let y = Math.min(CHUNK_HEIGHT - 1, Math.floor(maxY)); y >= 0; y--) {
        if (isSolidBlock(chunk.voxels[voxelIdx(lx, y, lz)])) return y + 1;
    }
    return 1;
}


function getOreGradeAt(wx, y, wz, hostRock) {
    const h = Math.abs(Math.sin(Math.floor(wx) * 12.9898 + Math.floor(y) * 78.233 + Math.floor(wz) * 37.719) * 43758.5453) % 1;
    const depthBonus = y < 14 ? 0.18 : (y < 22 ? 0.08 : 0);
    const rockBonus = (hostRock === BLOCK.BASALT || hostRock === BLOCK.SLATE) ? 0.08 : 0;
    const score = h + depthBonus + rockBonus;
    if (score >= 0.78) return { grade: 'Rich', mult: 3 };
    if (score >= 0.38) return { grade: 'Normal', mult: 2 };
    return { grade: 'Poor', mult: 1 };
}

    Object.assign(window.AE, {
        CHUNK_HEIGHT, WATER_Y, BLOCK, BLOCK_DEFS,
        voxelIdx, indexVoxelEdit, getVoxel, setVoxel, isSolidBlock, isOpaqueBlock, isLiquidBlock, getBlockLightEmission, getBlockLightEmissionRGB, getStructureLightRGB, packLight16, unpackLightR, unpackLightG, unpackLightB, unpackLightS, getColumnSurfaceY, getOreGradeAt
    });
})();
