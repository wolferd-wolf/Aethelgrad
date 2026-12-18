// Module: src/entities/faunaModels.js
(function() {
    window.AE = window.AE || {};

    // ============================================================================
    // AETHELGARD v2.0 — Wildlife Model Architect & Articulated Fauna Registry
    // Classic IIFE browser module (no ES module import/export, works via file:///)
    // ============================================================================

    const FAUNA_SPECIES = {
        // ------------------------------------------------------------------------
        // SAVANNA (8)
        // ------------------------------------------------------------------------
        lion: {
            id: 'lion', title: 'Savanna Lion', latin: 'Panthera leo',
            diet: 'carnivore', hp: 135, speed: 3.55, scale: 1.18, dmg: 22, reach: 1.85,
            meatYield: 4, peltYield: 3, coatColor: 0xc99a52, aggroRange: 13.5, packSize: 3,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'roar',
            biomes: ['SAVANNA']
        },
        hyena: {
            id: 'hyena', title: 'Spotted Hyena', latin: 'Crocuta crocuta',
            diet: 'carnivore', hp: 82, speed: 3.45, scale: 0.96, dmg: 15, reach: 1.6,
            meatYield: 2, peltYield: 2, coatColor: 0xa68960, aggroRange: 11.0, packSize: 4,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'bark',
            biomes: ['SAVANNA', 'CANYON_MESA']
        },
        elephant: {
            id: 'elephant', title: 'Savanna Elephant', latin: 'Loxodonta africana',
            diet: 'herbivore', hp: 320, speed: 2.35, scale: 1.85, dmg: 38, reach: 2.6,
            meatYield: 9, peltYield: 5, coatColor: 0x7a7874, aggroRange: 7.5, packSize: 3,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'trumpet',
            biomes: ['SAVANNA']
        },
        cheetah: {
            id: 'cheetah', title: 'Savanna Cheetah', latin: 'Acinonyx jubatus',
            diet: 'carnivore', hp: 78, speed: 4.85, scale: 0.98, dmg: 16, reach: 1.65,
            meatYield: 2, peltYield: 2, coatColor: 0xd9ad5b, aggroRange: 12.0, packSize: 2,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'chirp',
            biomes: ['SAVANNA']
        },
        cape_buffalo: {
            id: 'cape_buffalo', title: 'Cape Buffalo', latin: 'Syncerus caffer',
            diet: 'herbivore', hp: 185, speed: 2.85, scale: 1.32, dmg: 24, reach: 1.95,
            meatYield: 6, peltYield: 4, coatColor: 0x2b2724, aggroRange: 8.5, packSize: 4,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['SAVANNA']
        },
        giraffe: {
            id: 'giraffe', title: 'Reticulated Giraffe', latin: 'Giraffa camelopardalis',
            diet: 'herbivore', hp: 160, speed: 3.15, scale: 1.48, dmg: 18, reach: 2.2,
            meatYield: 6, peltYield: 4, coatColor: 0xdcb464, aggroRange: 0, packSize: 3,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['SAVANNA']
        },
        gazelle: {
            id: 'gazelle', title: 'Plains Gazelle', latin: 'Eudorcas thomsonii',
            diet: 'herbivore', hp: 46, speed: 4.55, scale: 0.86, dmg: 6, reach: 1.3,
            meatYield: 2, peltYield: 2, coatColor: 0xc28f55, aggroRange: 0, packSize: 5,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'chirp',
            biomes: ['SAVANNA', 'SUNLIT_PLAINS']
        },
        ostrich: {
            id: 'ostrich', title: 'Savanna Ostrich', latin: 'Struthio camelus',
            diet: 'omnivore', hp: 64, speed: 4.35, scale: 1.12, dmg: 12, reach: 1.5,
            meatYield: 3, peltYield: 2, coatColor: 0x232226, aggroRange: 5.0, packSize: 3,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['SAVANNA', 'SAND_DESERT']
        },

        // ------------------------------------------------------------------------
        // JUNGLE (7)
        // ------------------------------------------------------------------------
        tiger: {
            id: 'tiger', title: 'Bengal Tiger', latin: 'Panthera tigris',
            diet: 'carnivore', hp: 150, speed: 3.65, scale: 1.22, dmg: 26, reach: 1.9,
            meatYield: 4, peltYield: 3, coatColor: 0xd97324, aggroRange: 14.0, packSize: 1,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'roar',
            biomes: ['TROPICAL_JUNGLE']
        },
        panther: {
            id: 'panther', title: 'Shadow Panther', latin: 'Panthera onca',
            diet: 'carnivore', hp: 118, speed: 3.95, scale: 1.06, dmg: 21, reach: 1.75,
            meatYield: 3, peltYield: 3, coatColor: 0x1a1a1f, aggroRange: 13.0, packSize: 1,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'roar',
            biomes: ['TROPICAL_JUNGLE', 'ANCIENT_GROVE']
        },
        leopard: {
            id: 'leopard', title: 'Jungle Leopard', latin: 'Panthera pardus',
            diet: 'carnivore', hp: 112, speed: 3.9, scale: 1.04, dmg: 20, reach: 1.75,
            meatYield: 3, peltYield: 3, coatColor: 0xd4a448, aggroRange: 12.5, packSize: 1,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'roar',
            biomes: ['TROPICAL_JUNGLE', 'SAVANNA']
        },
        monkey: {
            id: 'monkey', title: 'Canopy Macaque', latin: 'Macaca fascicularis',
            diet: 'omnivore', hp: 36, speed: 3.85, scale: 0.68, dmg: 7, reach: 1.25,
            meatYield: 1, peltYield: 1, coatColor: 0x7a593c, aggroRange: 4.5, packSize: 5,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'chirp',
            biomes: ['TROPICAL_JUNGLE']
        },
        tapir: {
            id: 'tapir', title: 'Malayan Tapir', latin: 'Tapirus indicus',
            diet: 'herbivore', hp: 92, speed: 2.75, scale: 0.98, dmg: 10, reach: 1.45,
            meatYield: 4, peltYield: 2, coatColor: 0x262426, aggroRange: 0, packSize: 2,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'chirp',
            biomes: ['TROPICAL_JUNGLE', 'CYPRESS_SWAMP']
        },
        wild_boar: {
            id: 'wild_boar', title: 'Tusked Boar', latin: 'Sus scrofa',
            diet: 'omnivore', hp: 88, speed: 3.35, scale: 0.92, dmg: 15, reach: 1.5,
            meatYield: 4, peltYield: 2, coatColor: 0x4a392d, aggroRange: 7.5, packSize: 3,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['TROPICAL_JUNGLE', 'WOODLAND', 'AUTUMN_BIRCH', 'ANCIENT_GROVE']
        },
        macaw: {
            id: 'macaw', title: 'Scarlet Macaw', latin: 'Ara macao',
            diet: 'herbivore', hp: 20, speed: 4.4, scale: 0.56, dmg: 4, reach: 1.1,
            meatYield: 1, peltYield: 1, coatColor: 0xd92626, aggroRange: 0, packSize: 4,
            aquatic: false, flying: true, caveOnly: false, soundGroup: 'chirp',
            biomes: ['TROPICAL_JUNGLE', 'ISLAND_SHORE']
        },

        // ------------------------------------------------------------------------
        // DESERT & MESA (6)
        // ------------------------------------------------------------------------
        camel: {
            id: 'camel', title: 'Dune Camel', latin: 'Camelus dromedarius',
            diet: 'herbivore', hp: 145, speed: 2.95, scale: 1.32, dmg: 14, reach: 1.85,
            meatYield: 5, peltYield: 3, coatColor: 0xc9a36b, aggroRange: 0, packSize: 3,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['SAND_DESERT', 'SALT_FLATS', 'CANYON_MESA']
        },
        cobra: {
            id: 'cobra', title: 'King Cobra', latin: 'Ophiophagus hannah',
            diet: 'carnivore', hp: 44, speed: 3.05, scale: 0.78, dmg: 18, reach: 1.45,
            meatYield: 1, peltYield: 1, coatColor: 0x6b5b37, aggroRange: 7.0, packSize: 1,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'hiss',
            biomes: ['SAND_DESERT', 'CANYON_MESA', 'TROPICAL_JUNGLE']
        },
        fennec_fox: {
            id: 'fennec_fox', title: 'Fennec Fox', latin: 'Vulpes zerda',
            diet: 'omnivore', hp: 28, speed: 4.05, scale: 0.62, dmg: 6, reach: 1.2,
            meatYield: 1, peltYield: 1, coatColor: 0xe3c898, aggroRange: 0, packSize: 2,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'bark',
            biomes: ['SAND_DESERT', 'SALT_FLATS']
        },
        scorpion: {
            id: 'scorpion', title: 'Emperor Scorpion', latin: 'Pandinus imperator',
            diet: 'carnivore', hp: 42, speed: 2.75, scale: 0.72, dmg: 16, reach: 1.35,
            meatYield: 1, peltYield: 1, coatColor: 0x2c221d, aggroRange: 6.5, packSize: 1,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'hiss',
            biomes: ['SAND_DESERT', 'SALT_FLATS', 'CANYON_MESA', 'BASALT_SCREE', 'VOLCANIC_CALDERA']
        },
        vulture: {
            id: 'vulture', title: 'Mesa Vulture', latin: 'Cathartes aura',
            diet: 'carnivore', hp: 45, speed: 4.3, scale: 0.88, dmg: 10, reach: 1.4,
            meatYield: 1, peltYield: 1, coatColor: 0x3b322d, aggroRange: 6.0, packSize: 3,
            aquatic: false, flying: true, caveOnly: false, soundGroup: 'chirp',
            biomes: ['SAND_DESERT', 'SALT_FLATS', 'CANYON_MESA', 'SAVANNA', 'VOLCANIC_CALDERA']
        },
        bighorn_sheep: {
            id: 'bighorn_sheep', title: 'Bighorn Ram', latin: 'Ovis canadensis',
            diet: 'herbivore', hp: 96, speed: 3.25, scale: 1.02, dmg: 16, reach: 1.55,
            meatYield: 4, peltYield: 3, coatColor: 0x8a755f, aggroRange: 5.5, packSize: 4,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['CANYON_MESA', 'BASALT_SCREE', 'ALPINE']
        },

        // ------------------------------------------------------------------------
        // PLAINS & MEADOW (7)
        // ------------------------------------------------------------------------
        bison: {
            id: 'bison', title: 'Plains Bison', latin: 'Bison bison',
            diet: 'herbivore', hp: 205, speed: 2.95, scale: 1.38, dmg: 26, reach: 2.0,
            meatYield: 7, peltYield: 4, coatColor: 0x4d3320, aggroRange: 7.5, packSize: 4,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['SUNLIT_PLAINS', 'MEADOW']
        },
        cow: {
            id: 'cow', title: 'Meadow Cattle', latin: 'Bos taurus',
            diet: 'herbivore', hp: 115, speed: 2.45, scale: 1.14, dmg: 10, reach: 1.6,
            meatYield: 5, peltYield: 3, coatColor: 0xf2efe9, aggroRange: 0, packSize: 4,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['MEADOW', 'SUNLIT_PLAINS']
        },
        chicken: {
            id: 'chicken', title: 'Wild Fowl', latin: 'Gallus gallus',
            diet: 'omnivore', hp: 16, speed: 2.85, scale: 0.48, dmg: 3, reach: 0.9,
            meatYield: 1, peltYield: 1, coatColor: 0xd49a52, aggroRange: 0, packSize: 4,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'chirp',
            biomes: ['MEADOW', 'SUNLIT_PLAINS', 'WOODLAND']
        },
        stag: {
            id: 'stag', title: 'Red Stag', latin: 'Cervus elaphus',
            diet: 'herbivore', hp: 85, speed: 3.65, scale: 1.04, dmg: 14, reach: 1.65,
            meatYield: 3, peltYield: 2, coatColor: 0x7a4a2b, aggroRange: 0, packSize: 4,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['MEADOW', 'SUNLIT_PLAINS', 'WOODLAND', 'AUTUMN_BIRCH', 'HEATHER_MOOR', 'ALPINE_MEADOW']
        },
        red_fox: {
            id: 'red_fox', title: 'Red Fox', latin: 'Vulpes vulpes',
            diet: 'omnivore', hp: 46, speed: 3.85, scale: 0.76, dmg: 9, reach: 1.35,
            meatYield: 1, peltYield: 2, coatColor: 0xc95a22, aggroRange: 5.5, packSize: 2,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'bark',
            biomes: ['MEADOW', 'WOODLAND', 'AUTUMN_BIRCH', 'HEATHER_MOOR']
        },
        hare: {
            id: 'hare', title: 'Alpine Hare', latin: 'Lepus timidus',
            diet: 'herbivore', hp: 22, speed: 3.95, scale: 0.62, dmg: 2, reach: 0.9,
            meatYield: 1, peltYield: 1, coatColor: 0x9c8e7e, aggroRange: 0, packSize: 2,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'chirp',
            biomes: ['MEADOW', 'SUNLIT_PLAINS', 'WOODLAND', 'AUTUMN_BIRCH', 'HEATHER_MOOR', 'ALPINE_MEADOW', 'SNOWY_TUNDRA']
        },
        wild_horse: {
            id: 'wild_horse', title: 'Wild Mustang', latin: 'Equus ferus',
            diet: 'herbivore', hp: 120, speed: 4.5, scale: 1.22, dmg: 14, reach: 1.75,
            meatYield: 4, peltYield: 3, coatColor: 0x6b4328, aggroRange: 0, packSize: 4,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['SUNLIT_PLAINS', 'MEADOW', 'HEATHER_MOOR']
        },

        // ------------------------------------------------------------------------
        // WOODLAND, BIRCH, ANCIENT GROVE & TAIGA (6)
        // ------------------------------------------------------------------------
        wolf: {
            id: 'wolf', title: 'Timber Wolf', latin: 'Canis lupus',
            diet: 'carnivore', hp: 85, speed: 3.35, scale: 1.04, dmg: 16, reach: 1.65,
            meatYield: 2, peltYield: 2, coatColor: 0x4b535e, aggroRange: 12.0, packSize: 3,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'howl',
            biomes: ['WOODLAND', 'AUTUMN_BIRCH', 'ANCIENT_GROVE', 'TAIGA', 'HEATHER_MOOR']
        },
        bear: {
            id: 'bear', title: 'Grizzly Bear', latin: 'Ursus arctos',
            diet: 'carnivore', hp: 175, speed: 3.1, scale: 1.34, dmg: 26, reach: 1.9,
            meatYield: 5, peltYield: 3, coatColor: 0x452d1d, aggroRange: 10.0, packSize: 1,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'roar',
            biomes: ['WOODLAND', 'ANCIENT_GROVE', 'TAIGA', 'ALPINE']
        },
        moose: {
            id: 'moose', title: 'Taiga Moose', latin: 'Alces alces',
            diet: 'herbivore', hp: 165, speed: 3.15, scale: 1.42, dmg: 22, reach: 2.0,
            meatYield: 6, peltYield: 4, coatColor: 0x3d2b1f, aggroRange: 6.5, packSize: 2,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['TAIGA', 'AUTUMN_BIRCH', 'PEAT_BOG']
        },
        lynx: {
            id: 'lynx', title: 'Boreal Lynx', latin: 'Lynx lynx',
            diet: 'carnivore', hp: 74, speed: 3.8, scale: 0.88, dmg: 15, reach: 1.55,
            meatYield: 2, peltYield: 2, coatColor: 0xa89176, aggroRange: 10.5, packSize: 1,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'hiss',
            biomes: ['TAIGA', 'AUTUMN_BIRCH', 'ANCIENT_GROVE']
        },
        badger: {
            id: 'badger', title: 'Woodland Badger', latin: 'Meles meles',
            diet: 'omnivore', hp: 58, speed: 2.65, scale: 0.72, dmg: 12, reach: 1.25,
            meatYield: 2, peltYield: 2, coatColor: 0x525257, aggroRange: 5.5, packSize: 1,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'hiss',
            biomes: ['WOODLAND', 'AUTUMN_BIRCH', 'HEATHER_MOOR']
        },
        owl: {
            id: 'owl', title: 'Great Horned Owl', latin: 'Bubo virginianus',
            diet: 'carnivore', hp: 32, speed: 4.2, scale: 0.64, dmg: 8, reach: 1.25,
            meatYield: 1, peltYield: 1, coatColor: 0x6b5642, aggroRange: 5.0, packSize: 1,
            aquatic: false, flying: true, caveOnly: false, soundGroup: 'chirp',
            biomes: ['WOODLAND', 'ANCIENT_GROVE', 'TAIGA', 'AUTUMN_BIRCH']
        },

        // ------------------------------------------------------------------------
        // SWAMP, PEAT BOG & COAST/OCEAN (7)
        // ------------------------------------------------------------------------
        crocodile: {
            id: 'crocodile', title: 'Marsh Crocodile', latin: 'Crocodylus palustris',
            diet: 'carnivore', hp: 145, speed: 2.85, scale: 1.24, dmg: 25, reach: 1.95,
            meatYield: 4, peltYield: 3, coatColor: 0x435436, aggroRange: 10.5, packSize: 1,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'hiss',
            biomes: ['CYPRESS_SWAMP', 'PEAT_BOG', 'SHALLOW_WATER']
        },
        heron: {
            id: 'heron', title: 'Great Blue Heron', latin: 'Ardea herodias',
            diet: 'carnivore', hp: 34, speed: 3.15, scale: 0.92, dmg: 7, reach: 1.4,
            meatYield: 1, peltYield: 1, coatColor: 0x7b8ea3, aggroRange: 0, packSize: 2,
            aquatic: false, flying: true, caveOnly: false, soundGroup: 'chirp',
            biomes: ['CYPRESS_SWAMP', 'PEAT_BOG', 'ISLAND_SHORE', 'SHALLOW_WATER']
        },
        beaver: {
            id: 'beaver', title: 'River Beaver', latin: 'Castor canadensis',
            diet: 'herbivore', hp: 48, speed: 2.45, scale: 0.72, dmg: 8, reach: 1.15,
            meatYield: 2, peltYield: 2, coatColor: 0x5c3c24, aggroRange: 0, packSize: 2,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'chirp',
            biomes: ['CYPRESS_SWAMP', 'PEAT_BOG', 'WOODLAND']
        },
        sea_turtle: {
            id: 'sea_turtle', title: 'Green Sea Turtle', latin: 'Chelonia mydas',
            diet: 'herbivore', hp: 88, speed: 2.15, scale: 0.92, dmg: 6, reach: 1.2,
            meatYield: 3, peltYield: 2, coatColor: 0x4c6e45, aggroRange: 0, packSize: 2,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'hiss',
            biomes: ['ISLAND_SHORE', 'SAND', 'SHALLOW_WATER', 'OCEAN']
        },
        seal: {
            id: 'seal', title: 'Harbor Seal', latin: 'Phoca vitulina',
            diet: 'carnivore', hp: 72, speed: 2.55, scale: 0.96, dmg: 9, reach: 1.35,
            meatYield: 3, peltYield: 3, coatColor: 0x6f7780, aggroRange: 0, packSize: 3,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'bark',
            biomes: ['ISLAND_SHORE', 'SAND', 'SHALLOW_WATER', 'OCEAN', 'SNOWY_TUNDRA']
        },
        crab: {
            id: 'crab', title: 'Shore Crab', latin: 'Carcinus maenas',
            diet: 'omnivore', hp: 24, speed: 2.35, scale: 0.54, dmg: 6, reach: 1.0,
            meatYield: 1, peltYield: 0, coatColor: 0xc74224, aggroRange: 3.5, packSize: 3,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'hiss',
            biomes: ['ISLAND_SHORE', 'SAND', 'SHALLOW_WATER']
        },
        shark: {
            id: 'shark', title: 'Reef Shark', latin: 'Carcharhinus amblyrhynchos',
            diet: 'carnivore', hp: 155, speed: 4.15, scale: 1.36, dmg: 28, reach: 2.1,
            meatYield: 5, peltYield: 2, coatColor: 0x526475, aggroRange: 14.5, packSize: 1,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'hiss',
            biomes: ['SHALLOW_WATER', 'OCEAN', 'DEEP_OCEAN']
        },

        // ------------------------------------------------------------------------
        // MOUNTAINS & TUNDRA (8)
        // ------------------------------------------------------------------------
        mountain_goat: {
            id: 'mountain_goat', title: 'Mountain Goat', latin: 'Oreamnos americanus',
            diet: 'herbivore', hp: 82, speed: 3.35, scale: 0.96, dmg: 13, reach: 1.5,
            meatYield: 3, peltYield: 3, coatColor: 0xebeae4, aggroRange: 4.5, packSize: 3,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['ALPINE', 'ALPINE_MEADOW', 'SNOW_PEAK', 'BASALT_SCREE']
        },
        snow_leopard: {
            id: 'snow_leopard', title: 'Snow Leopard', latin: 'Panthera uncia',
            diet: 'carnivore', hp: 118, speed: 3.9, scale: 1.06, dmg: 21, reach: 1.75,
            meatYield: 3, peltYield: 4, coatColor: 0xc9cdd1, aggroRange: 13.0, packSize: 1,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'roar',
            biomes: ['SNOW_PEAK', 'GLACIAL_ICE_PEAKS', 'ALPINE']
        },
        polar_bear: {
            id: 'polar_bear', title: 'Polar Bear', latin: 'Ursus maritimus',
            diet: 'carnivore', hp: 210, speed: 3.15, scale: 1.44, dmg: 30, reach: 2.05,
            meatYield: 6, peltYield: 4, coatColor: 0xe8edf2, aggroRange: 12.5, packSize: 1,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'roar',
            biomes: ['SNOWY_TUNDRA', 'GLACIAL_ICE_PEAKS', 'SNOW_PEAK']
        },
        arctic_wolf: {
            id: 'arctic_wolf', title: 'Arctic Wolf', latin: 'Canis lupus arctos',
            diet: 'carnivore', hp: 92, speed: 3.5, scale: 1.06, dmg: 17, reach: 1.65,
            meatYield: 2, peltYield: 3, coatColor: 0xe2e8f0, aggroRange: 12.5, packSize: 3,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'howl',
            biomes: ['SNOWY_TUNDRA', 'SNOW_PEAK', 'GLACIAL_ICE_PEAKS']
        },
        musk_ox: {
            id: 'musk_ox', title: 'Tundra Musk Ox', latin: 'Ovibos moschatus',
            diet: 'herbivore', hp: 175, speed: 2.65, scale: 1.24, dmg: 22, reach: 1.85,
            meatYield: 6, peltYield: 5, coatColor: 0x3b2c23, aggroRange: 7.0, packSize: 4,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['SNOWY_TUNDRA', 'GLACIAL_ICE_PEAKS']
        },
        yak: {
            id: 'yak', title: 'Highland Yak', latin: 'Bos grunniens',
            diet: 'herbivore', hp: 168, speed: 2.75, scale: 1.28, dmg: 20, reach: 1.85,
            meatYield: 6, peltYield: 4, coatColor: 0x2a2422, aggroRange: 6.0, packSize: 3,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['ALPINE', 'ALPINE_MEADOW', 'SNOW_PEAK']
        },
        reindeer: {
            id: 'reindeer', title: 'Tundra Reindeer', latin: 'Rangifer tarandus',
            diet: 'herbivore', hp: 92, speed: 3.7, scale: 1.08, dmg: 12, reach: 1.6,
            meatYield: 4, peltYield: 3, coatColor: 0x9e958a, aggroRange: 0, packSize: 5,
            aquatic: false, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['SNOWY_TUNDRA', 'TAIGA', 'ALPINE_MEADOW']
        },
        eagle: {
            id: 'eagle', title: 'Golden Eagle', latin: 'Aquila chrysaetos',
            diet: 'carnivore', hp: 48, speed: 4.8, scale: 0.92, dmg: 12, reach: 1.45,
            meatYield: 1, peltYield: 1, coatColor: 0x4a3322, aggroRange: 8.0, packSize: 1,
            aquatic: false, flying: true, caveOnly: false, soundGroup: 'chirp',
            biomes: ['ALPINE', 'ALPINE_MEADOW', 'SNOW_PEAK', 'GLACIAL_ICE_PEAKS', 'BASALT_SCREE', 'VOLCANIC_CALDERA']
        },

        // ------------------------------------------------------------------------
        // DEEP CAVES (3)
        // ------------------------------------------------------------------------
        cave_bat: {
            id: 'cave_bat', title: 'Cavern Bat', latin: 'Myotis lucifugus',
            diet: 'omnivore', hp: 24, speed: 4.35, scale: 0.56, dmg: 6, reach: 1.15,
            meatYield: 1, peltYield: 1, coatColor: 0x2b2429, aggroRange: 7.0, packSize: 4,
            aquatic: false, flying: true, caveOnly: true, soundGroup: 'chirp',
            biomes: ['CAVE']
        },
        cave_spider: {
            id: 'cave_spider', title: 'Deep Cave Spider', latin: 'Arachne spelunca',
            diet: 'carnivore', hp: 66, speed: 3.45, scale: 0.92, dmg: 18, reach: 1.5,
            meatYield: 1, peltYield: 1, coatColor: 0x201c24, aggroRange: 10.0, packSize: 2,
            aquatic: false, flying: false, caveOnly: true, soundGroup: 'hiss',
            biomes: ['CAVE', 'VOLCANIC_CALDERA']
        },
        cave_salamander: {
            id: 'cave_salamander', title: 'Glow Salamander', latin: 'Proteus luminis',
            diet: 'omnivore', hp: 44, speed: 2.75, scale: 0.76, dmg: 9, reach: 1.25,
            meatYield: 2, peltYield: 1, coatColor: 0x252d36, aggroRange: 4.5, packSize: 2,
            aquatic: true, flying: false, caveOnly: true, soundGroup: 'hiss',
            biomes: ['CAVE', 'PEAT_BOG']
        },

        // ------------------------------------------------------------------------
        // FRESHWATER RIVERS & LAKES (v7.0 Aquatic Fauna)
        // ------------------------------------------------------------------------
        brook_trout: {
            id: 'brook_trout', title: 'Brook Trout', latin: 'Salvelinus fontinalis',
            diet: 'omnivore', hp: 18, speed: 3.15, scale: 0.82, dmg: 0, reach: 0.8,
            meatYield: 2, peltYield: 0, coatColor: 0x8a913e, aggroRange: 0, packSize: 4,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'splash',
            biomes: ['SHALLOW_WATER', 'DEEP_WATER', 'CYPRESS_SWAMP', 'PEAT_BOG']
        },
        river_salmon: {
            id: 'river_salmon', title: 'River Salmon', latin: 'Salmo salar',
            diet: 'omnivore', hp: 28, speed: 3.65, scale: 0.94, dmg: 0, reach: 0.9,
            meatYield: 3, peltYield: 0, coatColor: 0xb8ccd4, aggroRange: 0, packSize: 4,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'splash',
            biomes: ['SHALLOW_WATER', 'DEEP_WATER', 'OCEAN', 'CYPRESS_SWAMP']
        },
        northern_pike: {
            id: 'northern_pike', title: 'Northern Pike', latin: 'Esox lucius',
            diet: 'carnivore', hp: 42, speed: 4.10, scale: 1.02, dmg: 10, reach: 1.2,
            meatYield: 4, peltYield: 0, coatColor: 0x476b36, aggroRange: 6.5, packSize: 1,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'splash',
            biomes: ['DEEP_WATER', 'SHALLOW_WATER', 'CYPRESS_SWAMP', 'PEAT_BOG']
        },
        river_otter: {
            id: 'river_otter', title: 'River Otter', latin: 'Lontra canadensis',
            diet: 'carnivore', hp: 48, speed: 3.45, scale: 0.90, dmg: 8, reach: 1.15,
            meatYield: 2, peltYield: 2, coatColor: 0x693f25, aggroRange: 0, packSize: 3,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'chirp',
            biomes: ['SHALLOW_WATER', 'WOODLAND', 'CYPRESS_SWAMP', 'TAIGA']
        }        ,
        // ------------------------------------------------------------------------
        // V8 AQUATIC FAUNA (18)
        // ------------------------------------------------------------------------
        clownfish: {
            id: 'clownfish', title: 'Reef Clownfish', latin: 'Amphiprion ocellaris',
            diet: 'omnivore', hp: 18, speed: 2.8, scale: 0.72, dmg: 2, reach: 0.9,
            meatYield: 1, peltYield: 0, coatColor: 0xf96a1b, aggroRange: 0, packSize: 4,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'chirp',
            biomes: ['SHALLOW_WATER', 'ISLAND_SHORE', 'OCEAN']
        },
        blue_tang: {
            id: 'blue_tang', title: 'Regal Blue Tang', latin: 'Paracanthurus hepatus',
            diet: 'herbivore', hp: 22, speed: 3.1, scale: 0.78, dmg: 3, reach: 0.95,
            meatYield: 1, peltYield: 0, coatColor: 0x1348b8, aggroRange: 0, packSize: 4,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'chirp',
            biomes: ['SHALLOW_WATER', 'OCEAN']
        },
        parrotfish: {
            id: 'parrotfish', title: 'Rainbow Parrotfish', latin: 'Scarus psittacus',
            diet: 'herbivore', hp: 34, speed: 3.0, scale: 0.92, dmg: 5, reach: 1.1,
            meatYield: 2, peltYield: 0, coatColor: 0x14b8a6, aggroRange: 0, packSize: 3,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'chirp',
            biomes: ['SHALLOW_WATER', 'OCEAN']
        },
        lionfish: {
            id: 'lionfish', title: 'Red Lionfish', latin: 'Pterois volitans',
            diet: 'carnivore', hp: 38, speed: 2.4, scale: 0.88, dmg: 14, reach: 1.2,
            meatYield: 2, peltYield: 0, coatColor: 0x7c1d26, aggroRange: 5.5, packSize: 2,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'hiss',
            biomes: ['SHALLOW_WATER', 'OCEAN', 'DEEP_WATER']
        },
        seahorse: {
            id: 'seahorse', title: 'Golden Seahorse', latin: 'Hippocampus kuda',
            diet: 'omnivore', hp: 14, speed: 1.6, scale: 0.68, dmg: 1, reach: 0.8,
            meatYield: 1, peltYield: 0, coatColor: 0xeab308, aggroRange: 0, packSize: 3,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'chirp',
            biomes: ['SHALLOW_WATER', 'ISLAND_SHORE']
        },
        manta_ray: {
            id: 'manta_ray', title: 'Giant Manta Ray', latin: 'Mobula birostris',
            diet: 'omnivore', hp: 145, speed: 3.4, scale: 1.45, dmg: 12, reach: 1.9,
            meatYield: 4, peltYield: 2, coatColor: 0x1e293b, aggroRange: 0, packSize: 2,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['OCEAN', 'DEEP_OCEAN', 'DEEP_WATER']
        },
        dolphin: {
            id: 'dolphin', title: 'Bottlenose Dolphin', latin: 'Tursiops truncatus',
            diet: 'carnivore', hp: 110, speed: 4.6, scale: 1.18, dmg: 14, reach: 1.65,
            meatYield: 4, peltYield: 1, coatColor: 0x527a99, aggroRange: 0, packSize: 4,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'chirp',
            biomes: ['OCEAN', 'DEEP_WATER', 'SHALLOW_WATER']
        },
        orca: {
            id: 'orca', title: 'Apex Orca', latin: 'Orcinus orca',
            diet: 'carnivore', hp: 280, speed: 4.4, scale: 1.72, dmg: 34, reach: 2.35,
            meatYield: 8, peltYield: 3, coatColor: 0x11141a, aggroRange: 14.0, packSize: 3,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'roar',
            biomes: ['OCEAN', 'DEEP_OCEAN', 'DEEP_WATER']
        },
        hammerhead_shark: {
            id: 'hammerhead_shark', title: 'Hammerhead Shark', latin: 'Sphyrna mokarran',
            diet: 'carnivore', hp: 195, speed: 4.2, scale: 1.42, dmg: 28, reach: 2.0,
            meatYield: 5, peltYield: 2, coatColor: 0x5b6776, aggroRange: 13.0, packSize: 2,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'hiss',
            biomes: ['OCEAN', 'DEEP_OCEAN', 'DEEP_WATER']
        },
        anglerfish: {
            id: 'anglerfish', title: 'Abyssal Anglerfish', latin: 'Melanocetus johnsonii',
            diet: 'carnivore', hp: 92, speed: 2.5, scale: 1.05, dmg: 22, reach: 1.5,
            meatYield: 2, peltYield: 0, coatColor: 0x28212b, aggroRange: 9.0, packSize: 1,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'hiss',
            biomes: ['DEEP_OCEAN']
        },
        giant_squid: {
            id: 'giant_squid', title: 'Giant Squid', latin: 'Architeuthis dux',
            diet: 'carnivore', hp: 210, speed: 3.7, scale: 1.55, dmg: 26, reach: 2.2,
            meatYield: 6, peltYield: 0, coatColor: 0xb93838, aggroRange: 11.5, packSize: 1,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'hiss',
            biomes: ['DEEP_OCEAN', 'OCEAN']
        },
        jellyfish: {
            id: 'jellyfish', title: 'Moon Jellyfish', latin: 'Aurelia aurita',
            diet: 'omnivore', hp: 26, speed: 1.5, scale: 0.92, dmg: 12, reach: 1.2,
            meatYield: 1, peltYield: 0, coatColor: 0x38bdf8, aggroRange: 4.5, packSize: 5,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'chirp',
            biomes: ['OCEAN', 'DEEP_OCEAN', 'SHALLOW_WATER', 'DEEP_WATER']
        },
        octopus: {
            id: 'octopus', title: 'Reef Octopus', latin: 'Octopus vulgaris',
            diet: 'carnivore', hp: 58, speed: 2.9, scale: 0.96, dmg: 12, reach: 1.4,
            meatYield: 3, peltYield: 0, coatColor: 0xc24135, aggroRange: 5.0, packSize: 1,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'hiss',
            biomes: ['SHALLOW_WATER', 'OCEAN', 'ISLAND_SHORE']
        },
        walrus: {
            id: 'walrus', title: 'Arctic Walrus', latin: 'Odobenus rosmarus',
            diet: 'carnivore', hp: 180, speed: 2.6, scale: 1.38, dmg: 24, reach: 1.85,
            meatYield: 6, peltYield: 4, coatColor: 0x6e4a38, aggroRange: 7.5, packSize: 3,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['SNOWY_TUNDRA', 'GLACIAL_ICE_PEAKS', 'OCEAN', 'SHALLOW_WATER']
        },
        narwhal: {
            id: 'narwhal', title: 'Arctic Narwhal', latin: 'Monodon monoceros',
            diet: 'carnivore', hp: 165, speed: 3.8, scale: 1.40, dmg: 22, reach: 2.1,
            meatYield: 5, peltYield: 2, coatColor: 0x475569, aggroRange: 6.5, packSize: 3,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['OCEAN', 'DEEP_OCEAN', 'SNOWY_TUNDRA']
        },
        koi_carp: {
            id: 'koi_carp', title: 'Calico Koi Carp', latin: 'Cyprinus rubrofuscus',
            diet: 'omnivore', hp: 24, speed: 2.7, scale: 0.84, dmg: 3, reach: 1.0,
            meatYield: 2, peltYield: 0, coatColor: 0xd9381e, aggroRange: 0, packSize: 4,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'chirp',
            biomes: ['SHALLOW_WATER']
        },
        catfish: {
            id: 'catfish', title: 'River Catfish', latin: 'Silurus glanis',
            diet: 'omnivore', hp: 54, speed: 2.5, scale: 1.02, dmg: 10, reach: 1.35,
            meatYield: 3, peltYield: 0, coatColor: 0x4b5336, aggroRange: 4.0, packSize: 2,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'bellow',
            biomes: ['SHALLOW_WATER', 'DEEP_WATER', 'CYPRESS_SWAMP', 'PEAT_BOG']
        },
        penguin: {
            id: 'penguin', title: 'Emperor Penguin', latin: 'Aptenodytes forsteri',
            diet: 'carnivore', hp: 38, speed: 2.35, scale: 0.88, dmg: 6, reach: 1.0,
            meatYield: 2, peltYield: 1, coatColor: 0x1e293b, aggroRange: 0, packSize: 4,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'chirp',
            biomes: ['POLAR_SEA', 'SNOWY_TUNDRA']
        },
        frog: {
            id: 'frog', title: 'Marsh Bullfrog', latin: 'Lithobates catesbeianus',
            diet: 'omnivore', hp: 12, speed: 2.2, scale: 0.55, dmg: 0, reach: 0.7,
            meatYield: 1, peltYield: 0, coatColor: 0x4d7c0f, aggroRange: 0, packSize: 3,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'aquatic',
            biomes: ['LILY_POND', 'BAYOU_POOL', 'OASIS_POOL', 'THERMAL_SPRING', 'SHALLOW_WATER']
        },
        duck: {
            id: 'duck', title: 'Mallard Duck', latin: 'Anas platyrhynchos',
            diet: 'herbivore', hp: 16, speed: 2.6, scale: 0.70, dmg: 0, reach: 0.8,
            meatYield: 1, peltYield: 1, coatColor: 0x166534, aggroRange: 0, packSize: 3,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'chirp',
            biomes: ['LILY_POND', 'THERMAL_SPRING', 'SHALLOW_WATER']
        },
        snapping_turtle: {
            id: 'snapping_turtle', title: 'Snapping Turtle', latin: 'Chelydra serpentina',
            diet: 'carnivore', hp: 85, speed: 2.1, scale: 0.98, dmg: 18, reach: 1.35,
            meatYield: 3, peltYield: 1, coatColor: 0x2f3b26, aggroRange: 6.5, packSize: 1,
            aquatic: true, flying: false, caveOnly: false, soundGroup: 'hiss',
            biomes: ['SHALLOW_WATER', 'CYPRESS_SWAMP', 'PEAT_BOG']
        }
    };

    // ============================================================================
    // BIOME -> SPECIES SPAWN MAP (all 27 biomes)
    // ============================================================================
    const BIOME_FAUNA_MAP = {
        SAVANNA:           ['lion', 'hyena', 'elephant', 'cheetah', 'cape_buffalo', 'giraffe', 'gazelle', 'ostrich', 'leopard', 'vulture'],
        TROPICAL_JUNGLE:   ['tiger', 'panther', 'leopard', 'monkey', 'tapir', 'wild_boar', 'macaw', 'cobra'],
        SAND_DESERT:       ['camel', 'cobra', 'fennec_fox', 'scorpion', 'vulture', 'ostrich'],
        SALT_FLATS:        ['camel', 'fennec_fox', 'scorpion', 'vulture'],
        CANYON_MESA:       ['bighorn_sheep', 'hyena', 'camel', 'cobra', 'scorpion', 'vulture'],
        SUNLIT_PLAINS:     ['bison', 'wild_horse', 'stag', 'gazelle', 'cow', 'chicken', 'hare'],
        MEADOW:            ['cow', 'stag', 'bison', 'wild_horse', 'red_fox', 'hare', 'chicken'],
        WOODLAND:          ['wolf', 'bear', 'stag', 'wild_boar', 'red_fox', 'badger', 'hare', 'owl', 'beaver', 'chicken'],
        AUTUMN_BIRCH:      ['stag', 'wolf', 'red_fox', 'lynx', 'wild_boar', 'badger', 'hare', 'moose', 'owl'],
        ANCIENT_GROVE:     ['bear', 'wolf', 'panther', 'lynx', 'wild_boar', 'owl'],
        REDWOOD_FOREST:    ['bear', 'stag', 'wolf', 'red_fox', 'owl', 'hare', 'beaver'],
        MOUNTAINS:         ['mountain_goat', 'bighorn_sheep', 'stag', 'wolf', 'bear', 'eagle'],
        TAIGA:             ['wolf', 'bear', 'moose', 'lynx', 'reindeer', 'owl'],
        HEATHER_MOOR:      ['stag', 'red_fox', 'hare', 'badger', 'wild_horse', 'wolf'],
        CYPRESS_SWAMP:     ['crocodile', 'heron', 'beaver', 'tapir'],
        PEAT_BOG:          ['crocodile', 'heron', 'beaver', 'moose', 'cave_salamander'],
        ALPINE_MEADOW:     ['stag', 'mountain_goat', 'yak', 'reindeer', 'hare', 'eagle'],
        ALPINE:            ['mountain_goat', 'bighorn_sheep', 'yak', 'bear', 'snow_leopard', 'eagle'],
        BASALT_SCREE:      ['bighorn_sheep', 'mountain_goat', 'scorpion', 'eagle'],
        VOLCANIC_CALDERA:  ['scorpion', 'vulture', 'eagle', 'cave_spider'],
        SNOW_PEAK:         ['snow_leopard', 'mountain_goat', 'yak', 'arctic_wolf', 'polar_bear', 'eagle'],
        GLACIAL_ICE_PEAKS: ['polar_bear', 'snow_leopard', 'arctic_wolf', 'musk_ox', 'eagle'],
        SNOWY_TUNDRA:      ['polar_bear', 'arctic_wolf', 'musk_ox', 'reindeer', 'hare', 'seal'],
        ISLAND_SHORE:      ['sea_turtle', 'seal', 'crab', 'heron', 'macaw'],
        SAND:              ['crab', 'sea_turtle', 'seal'],
        ABYSSAL_TRENCH:    ['anglerfish', 'giant_squid', 'jellyfish', 'octopus'],
        DEEP_OCEAN:        ['orca', 'hammerhead_shark', 'shark', 'manta_ray', 'dolphin', 'giant_squid', 'jellyfish'],
        OCEAN:             ['dolphin', 'manta_ray', 'hammerhead_shark', 'shark', 'sea_turtle', 'jellyfish', 'seal'],
        POLAR_SEA:         ['narwhal', 'walrus', 'orca', 'seal', 'penguin'],
        KELP_FOREST:       ['river_otter', 'seal', 'sea_turtle', 'octopus', 'parrotfish', 'blue_tang', 'jellyfish'],
        CORAL_REEF:        ['clownfish', 'blue_tang', 'parrotfish', 'lionfish', 'seahorse', 'sea_turtle', 'octopus', 'crab', 'jellyfish'],
        SEAGRASS_MEADOW:   ['seahorse', 'sea_turtle', 'clownfish', 'blue_tang', 'crab', 'manta_ray'],
        ALPINE_LAKE:       ['brook_trout', 'river_salmon', 'northern_pike', 'river_otter'],
        DEEP_WATER:        ['river_salmon', 'northern_pike', 'catfish', 'brook_trout', 'sea_turtle', 'seal'],
        RIVER:             ['river_salmon', 'brook_trout', 'catfish', 'northern_pike', 'river_otter', 'beaver'],
        LILY_POND:         ['koi_carp', 'frog', 'duck', 'snapping_turtle', 'beaver'],
        BAYOU_POOL:        ['catfish', 'snapping_turtle', 'crocodile', 'frog', 'heron'],
        OASIS_POOL:        ['koi_carp', 'clownfish', 'crab', 'frog'],
        THERMAL_SPRING:    ['koi_carp', 'frog', 'duck'],
        SHALLOW_WATER:     ['brook_trout', 'river_salmon', 'northern_pike', 'koi_carp', 'catfish', 'river_otter', 'crab', 'frog', 'duck'],
        CAVE:              ['cave_bat', 'cave_spider', 'cave_salamander']
    };

    // ============================================================================
    // PROCEDURAL COAT PATTERN CANVAS TEXTURES (cached)
    // ============================================================================
    const _patternCache = {};

    function hexToCss(hex) {
        return '#' + (hex & 0xffffff).toString(16).padStart(6, '0');
    }

    function getPatternTexture(patternKey, baseHex) {
        const cacheKey = `${patternKey}_${baseHex || 0}`;
        if (_patternCache[cacheKey]) return _patternCache[cacheKey];
        const MT = window.AE && window.AE.MT;
        if (MT) {
            const hex = baseHex != null ? baseHex : 0xffffff;
            let t = null;
            if (patternKey === 'tiger_stripes') t = MT.furTex(hex, 0x1c140e, 'tiger');
            else if (patternKey === 'leopard_spots') t = MT.furTex(0xcf9442, 0x24180e, 'rosette');
            else if (patternKey === 'snow_leopard_spots') t = MT.furTex(0xb8c0c8, 0x283038, 'rosette');
            else if (patternKey === 'cheetah_spots') t = MT.furTex(0xd49c46, 0x1a140e, 'cheetah');
            else if (patternKey === 'shaggy_coat') t = MT.furTex(hex, null, 'shaggy');
            else if (patternKey === 'cow_patches') t = MT.furTex(hex, 0x1e1a16, 'cow');
            else if (patternKey === 'giraffe_reticulated') t = MT.furTex(hex, 0x7c4a1e, 'giraffe');
            else if (patternKey === 'hyena_spots') t = MT.furTex(hex, 0x3a2c22, 'hyena');
            else if (patternKey === 'croc_scales') t = MT.scalesTex(hex, null, 'croc');
            else if (patternKey === 'cobra_scales') t = MT.scalesTex(hex, 0x2a2216, 'reptile');
            else if (patternKey === 'salamander_glow') t = MT.furTex(0x1f5c6e, 0x56f5e8, 'spotted');
            else if (patternKey === 'turtle_shell') t = MT.scalesTex(hex, 0x8ca664, 'shell');
            else t = MT.furTex(hex, null, 'short');
            if (t) { _patternCache[cacheKey] = t; return t; }
        }
        if (typeof document === 'undefined' || !document.createElement) return null;

        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        // Deterministic PRNG per pattern key
        let seed = 1337;
        for (let i = 0; i < cacheKey.length; i++) seed = ((seed * 31) + cacheKey.charCodeAt(i)) >>> 0;
        const rand = () => {
            seed = (seed * 1664525 + 1013904223) >>> 0;
            return seed / 4294967296;
        };

        ctx.fillStyle = hexToCss(baseHex != null ? baseHex : 0xffffff);
        ctx.fillRect(0, 0, 64, 64);

        // Subtle fur/grain noise across all coats
        for (let i = 0; i < 180; i++) {
            const x = Math.floor(rand() * 64);
            const y = Math.floor(rand() * 64);
            ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
            ctx.fillRect(x, y, 2, 2);
        }

        if (patternKey === 'tiger_stripes') {
            ctx.fillStyle = '#1b1410';
            for (let x = 4; x < 64; x += 9) {
                const w = 2 + Math.floor(rand() * 3);
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x + w, 0);
                ctx.lineTo(x + w - 2 + Math.floor(rand() * 5), 32);
                ctx.lineTo(x + w, 64);
                ctx.lineTo(x, 64);
                ctx.lineTo(x - 2 + Math.floor(rand() * 4), 32);
                ctx.closePath();
                ctx.fill();
            }
        } else if (patternKey === 'leopard_spots' || patternKey === 'snow_leopard_spots') {
            const ringCol = patternKey === 'snow_leopard_spots' ? '#3d424a' : '#241910';
            const innerCol = patternKey === 'snow_leopard_spots' ? '#a7aeb5' : '#b88332';
            for (let i = 0; i < 22; i++) {
                const cx = 4 + rand() * 56;
                const cy = 4 + rand() * 56;
                const r = 3.2 + rand() * 2.5;
                ctx.fillStyle = ringCol;
                ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = innerCol;
                ctx.beginPath(); ctx.arc(cx + 0.5, cy + 0.5, r * 0.48, 0, Math.PI * 2); ctx.fill();
            }
        } else if (patternKey === 'cheetah_spots') {
            ctx.fillStyle = '#1a1510';
            for (let i = 0; i < 42; i++) {
                const cx = 3 + rand() * 58;
                const cy = 3 + rand() * 58;
                const r = 1.6 + rand() * 1.4;
                ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
            }
        } else if (patternKey === 'hyena_spots') {
            ctx.fillStyle = '#3d2f22';
            for (let i = 0; i < 26; i++) {
                const cx = 3 + rand() * 58;
                const cy = 3 + rand() * 58;
                ctx.fillRect(cx, cy, 4 + rand() * 4, 3 + rand() * 4);
            }
        } else if (patternKey === 'giraffe_reticulated') {
            // Cream mortar with rich chestnut polygonal patches
            ctx.fillStyle = '#f2dfc0';
            ctx.fillRect(0, 0, 64, 64);
            ctx.fillStyle = '#8a4c21';
            const step = 16;
            for (let gx = 0; gx < 4; gx++) {
                for (let gy = 0; gy < 4; gy++) {
                    const px = gx * step + 2;
                    const py = gy * step + 2;
                    const pw = step - 3;
                    const ph = step - 3;
                    ctx.beginPath();
                    ctx.moveTo(px + rand() * 2, py + rand() * 2);
                    ctx.lineTo(px + pw - rand() * 2, py + rand() * 2);
                    ctx.lineTo(px + pw - rand() * 2, py + ph - rand() * 2);
                    ctx.lineTo(px + rand() * 2, py + ph - rand() * 2);
                    ctx.closePath();
                    ctx.fill();
                }
            }
        } else if (patternKey === 'cow_patches') {
            ctx.fillStyle = '#1e1d1c';
            const blobs = [
                [14, 16, 13, 10], [46, 20, 14, 12], [28, 46, 16, 11], [54, 52, 10, 9]
            ];
            for (let i = 0; i < blobs.length; i++) {
                const [bx, by, rx, ry] = blobs[i];
                ctx.beginPath();
                ctx.ellipse(bx, by, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
                ctx.fill();
            }
        } else if (patternKey === 'shaggy_coat') {
            for (let x = 0; x < 64; x += 2) {
                ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.08)';
                ctx.fillRect(x, 0, 1, 64);
                ctx.fillRect(x, Math.floor(rand() * 64), 2, 10 + Math.floor(rand() * 14));
            }
        } else if (patternKey === 'croc_scales') {
            ctx.strokeStyle = 'rgba(18, 24, 14, 0.55)';
            ctx.lineWidth = 1.5;
            for (let y = 0; y < 64; y += 8) {
                for (let x = 0; x < 64; x += 8) {
                    const ox = (y % 16 === 0) ? 0 : 4;
                    ctx.fillStyle = rand() > 0.45 ? 'rgba(0,0,0,0.12)' : 'rgba(180,200,120,0.08)';
                    ctx.fillRect((x + ox) % 64, y, 7, 7);
                    ctx.strokeRect((x + ox) % 64, y, 8, 8);
                }
            }
        } else if (patternKey === 'turtle_shell') {
            ctx.strokeStyle = '#c4a464';
            ctx.lineWidth = 2;
            for (let y = 0; y < 64; y += 16) {
                for (let x = 0; x < 64; x += 16) {
                    const ox = (y % 32 === 0) ? 0 : 8;
                    ctx.fillStyle = rand() > 0.5 ? '#3b5c34' : '#4a6b3e';
                    ctx.fillRect((x + ox) % 64 + 1, y + 1, 14, 14);
                    ctx.strokeRect((x + ox) % 64, y, 16, 16);
                }
            }
        } else if (patternKey === 'cobra_scales') {
            ctx.strokeStyle = 'rgba(20, 15, 8, 0.45)';
            ctx.lineWidth = 1.5;
            for (let y = 0; y < 64; y += 8) {
                for (let x = 0; x < 64; x += 8) {
                    ctx.beginPath();
                    ctx.moveTo(x + 4, y);
                    ctx.lineTo(x + 8, y + 4);
                    ctx.lineTo(x + 4, y + 8);
                    ctx.lineTo(x, y + 4);
                    ctx.closePath();
                    ctx.stroke();
                }
            }
        } else if (patternKey === 'owl_feathers' || patternKey === 'eagle_feathers') {
            const bar = patternKey === 'owl_feathers' ? '#e5d8c0' : '#2e1d12';
            ctx.fillStyle = bar;
            for (let y = 2; y < 64; y += 6) {
                for (let x = (y % 12 === 0 ? 0 : 4); x < 64; x += 10) {
                    ctx.fillRect(x, y, 5, 2);
                }
            }
        } else if (patternKey === 'macaw_plumage') {
            ctx.fillStyle = '#d92626'; ctx.fillRect(0, 0, 64, 26);
            ctx.fillStyle = '#eab308'; ctx.fillRect(0, 26, 64, 14);
            ctx.fillStyle = '#1d4ed8'; ctx.fillRect(0, 40, 64, 24);
        } else if (patternKey === 'salamander_glow') {
            ctx.fillStyle = '#38bdf8';
            for (let i = 0; i < 16; i++) {
                ctx.beginPath();
                ctx.arc(4 + rand() * 56, 4 + rand() * 56, 2 + rand() * 2, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        if (THREE.NearestFilter) {
            texture.magFilter = THREE.NearestFilter;
            texture.minFilter = THREE.LinearFilter;
        }
        texture.needsUpdate = true;
        _patternCache[cacheKey] = texture;
        return texture;
    }

    // ============================================================================
    // SHARED GEOMETRY & MATERIAL HELPERS
    // ============================================================================
    function makeBox(w, h, d, mat, x, y, z, rx, ry, rz, shadow) {
        const MT = window.AE && window.AE.MT;
        const geo = MT ? MT.boxGeo(w, h, d, 2.1) : new THREE.BoxGeometry(w, h, d);
        const mesh = new THREE.Mesh(geo, mat);
        if (x || y || z) mesh.position.set(x || 0, y || 0, z || 0);
        if (rx) mesh.rotation.x = rx;
        if (ry) mesh.rotation.y = ry;
        if (rz) mesh.rotation.z = rz;
        if (shadow !== false) mesh.castShadow = true;
        mesh.receiveShadow = true;
        return mesh;
    }

    function addQuadrupedLegs(group, limbs, opts) {
        const {
            frontX, backX, frontZ, backZ, hipY,
            legW, legH, legD,
            upperMat, lowerMat, pawMat,
            pawH, pawD, coatMeshes
        } = opts;
        const MT = window.AE && window.AE.MT;
        const pH = pawH || 0.07;
        const pD = pawD || (legD + 0.04);
        const rBase = Math.max(0.03, (legW + legD) * 0.28);
        const specs = [
            ['fl',  frontX, frontZ],
            ['fr', -frontX, frontZ],
            ['bl',  backX,  backZ],
            ['br', -backX,  backZ]
        ];
        for (let i = 0; i < specs.length; i++) {
            const [key, lx, lz] = specs[i];
            const pivot = new THREE.Group();
            pivot.position.set(lx, hipY, lz);
            const upperH = legH * 0.54;
            const lowerH = legH * 0.46;
            const upperGeo = MT ? MT.cylGeo(rBase * 1.12, rBase * 0.84, upperH, 10, 2.0) : new THREE.BoxGeometry((Math.max(rBase * 1.12, rBase * 0.84) * 1.72), upperH, (Math.max(rBase * 1.12, rBase * 0.84) * 1.72));
            const upper = new THREE.Mesh(upperGeo, upperMat);
            upper.position.set(0, -upperH * 0.5, 0);
            upper.scale.set(legW / (rBase * 2), 1, legD / (rBase * 2));
            upper.castShadow = true; upper.receiveShadow = true;

            const knee = new THREE.Mesh(new THREE.BoxGeometry(((rBase * 0.84) * 1.72), ((rBase * 0.84) * 1.72), ((rBase * 0.84) * 1.72)), lowerMat || upperMat);
            knee.position.set(0, -upperH, 0.01);
            knee.castShadow = true;

            const lowerGeo = MT ? MT.cylGeo(rBase * 0.80, rBase * 0.68, lowerH, 10, 2.0) : new THREE.BoxGeometry((Math.max(rBase * 0.80, rBase * 0.68) * 1.72), lowerH, (Math.max(rBase * 0.80, rBase * 0.68) * 1.72));
            const lower = new THREE.Mesh(lowerGeo, lowerMat || upperMat);
            lower.position.set(0, -upperH - lowerH * 0.5, -0.005);
            lower.scale.set(legW / (rBase * 2), 1, legD / (rBase * 2));
            lower.castShadow = true; lower.receiveShadow = true;

            const paw = makeBox(legW * 1.02, pH, pD, pawMat || lowerMat || upperMat, 0, -legH + pH * 0.35, 0.025);
            pivot.add(upper, knee, lower, paw);
            if (coatMeshes) {
                coatMeshes.push(upper);
                if (!lowerMat || lowerMat === upperMat) coatMeshes.push(lower);
            }
            group.add(pivot);
            limbs[key] = pivot;
        }
    }

    function addBipedLegs(group, limbs, opts) {
        const { legX, legZ, hipY, legW, legH, legD, legMat, footMat, footW, footD } = opts;
        const MT = window.AE && window.AE.MT;
        const rLeg = Math.max(0.018, (legW + legD) * 0.28);
        const fMat = footMat || legMat;
        const pairs = [['fl', legX], ['fr', -legX]];
        for (let i = 0; i < pairs.length; i++) {
            const [key, lx] = pairs[i];
            const pivot = new THREE.Group();
            pivot.position.set(lx, hipY, legZ || 0);
            const thighH = legH * 0.42;
            const shinH = legH * 0.58;
            const thigh = new THREE.Mesh(MT ? MT.cylGeo(rLeg * 1.35, rLeg * 0.88, thighH, 8, 2.0) : new THREE.BoxGeometry((Math.max(rLeg * 1.35, rLeg * 0.88) * 1.72), thighH, (Math.max(rLeg * 1.35, rLeg * 0.88) * 1.72)), legMat);
            thigh.position.set(0, -thighH * 0.5, 0);
            thigh.castShadow = true;
            const shin = new THREE.Mesh(MT ? MT.cylGeo(rLeg * 0.82, rLeg * 0.65, shinH, 8, 2.0) : new THREE.BoxGeometry((Math.max(rLeg * 0.82, rLeg * 0.65) * 1.72), shinH, (Math.max(rLeg * 0.82, rLeg * 0.65) * 1.72)), fMat);
            shin.position.set(0, -thighH - shinH * 0.5, 0);
            shin.castShadow = true;
            // Splayed 3-toe avian foot + rear dewclaw
            const fLen = footD || legD * 2.2;
            const toeW = Math.max(0.018, (footW || legW * 1.6) * 0.28);
            const toeC = makeBox(toeW, 0.032, fLen, fMat, 0, -legH + 0.018, fLen * 0.32);
            const toeL = makeBox(toeW, 0.030, fLen * 0.88, fMat, toeW * 1.2, -legH + 0.016, fLen * 0.28, 0, 0.38, 0);
            const toeR = makeBox(toeW, 0.030, fLen * 0.88, fMat, -toeW * 1.2, -legH + 0.016, fLen * 0.28, 0, -0.38, 0);
            const toeB = makeBox(toeW * 0.9, 0.028, fLen * 0.48, fMat, 0, -legH + 0.016, -fLen * 0.22);
            pivot.add(thigh, shin, toeC, toeL, toeR, toeB);
            group.add(pivot);
            limbs[key] = pivot;
        }
        limbs.bl = new THREE.Group();
        limbs.br = new THREE.Group();
    }

    function addEyes(parent, eyeMat, ex, ey, ez, size) {
        const s = (size || 0.045) * 0.68;
        const MT = window.AE && window.AE.MT;
        let irisHex = 0xd8a030;
        if (eyeMat && eyeMat.color) irisHex = eyeMat.color.getHex();
        const glossyEye = MT ? MT.mat('eye', irisHex === 0x111111 || irisHex === 0x141414 ? 0x3b2a1c : irisHex, { style: 'round', shininess: 120 }) : eyeMat;
        const geo = new THREE.BoxGeometry(((s) * 1.72), ((s) * 1.72), ((s) * 1.72));
        const eL = new THREE.Mesh(geo, glossyEye);
        eL.position.set(ex, ey, ez);
        eL.rotation.y = Math.PI * 0.25;
        const eR = new THREE.Mesh(geo, glossyEye);
        eR.position.set(-ex, ey, ez);
        eR.rotation.y = -Math.PI * 0.25;
        parent.add(eL, eR);
    }

    // ============================================================================
    // ARCHETYPE 1: BIG CATS (lion, tiger, leopard, cheetah, panther, snow_leopard, lynx)
    // ============================================================================
    function buildBigCat(ctx) {
        const { id, spec, rank, group, limbs, coatMeshes, regMat, terrainTex } = ctx;
        const isLion = id === 'lion';
        const isMaleLion = isLion && !(rank && /lioness|female/i.test(rank));
        const isCheetah = id === 'cheetah';
        const isSnow = id === 'snow_leopard';
        const isLynx = id === 'lynx';
        const isPanther = id === 'panther';
        const isTiger = id === 'tiger';
        const isLeopard = id === 'leopard';

        let coatMap = terrainTex;
        let baseColor = spec.coatColor;
        if (isTiger) { coatMap = getPatternTexture('tiger_stripes', baseColor); baseColor = 0xffffff; }
        else if (isLeopard) { coatMap = getPatternTexture('leopard_spots', baseColor); baseColor = 0xffffff; }
        else if (isSnow) { coatMap = getPatternTexture('snow_leopard_spots', baseColor); baseColor = 0xffffff; }
        else if (isCheetah) { coatMap = getPatternTexture('cheetah_spots', baseColor); baseColor = 0xffffff; }

        const coatMat = regMat(new THREE.MeshLambertMaterial({ color: baseColor, map: coatMap || null }));
        const bellyMat = regMat(new THREE.MeshLambertMaterial({ color: isPanther ? 0x26262e : (isSnow ? 0xeef2f6 : 0xe8d9be) }));
        const darkMat = new THREE.MeshLambertMaterial({ color: 0x181412 });
        const noseMat = new THREE.MeshLambertMaterial({ color: isPanther ? 0x2a2428 : 0x3b2626 });
        const eyeColor = isPanther ? 0x22c55e : (isSnow ? 0x7dd3fc : 0xfbbf24);
        const eyeMat = new THREE.MeshBasicMaterial({ color: eyeColor });

        const legH = isCheetah ? 0.56 : (isLynx ? 0.44 : 0.48);
        const bodyY = legH + 0.16;
        const chestW = isCheetah ? 0.34 : (isLynx ? 0.36 : 0.44);
        const chestH = isCheetah ? 0.34 : 0.40;
        const bodyLen = isLynx ? 0.68 : (isCheetah ? 0.96 : 0.92);

        // Muscular chest + taut hindquarters + pale belly
        const chest = makeBox(chestW, chestH, bodyLen * 0.52, coatMat, 0, bodyY + 0.02, bodyLen * 0.22);
        const hind = makeBox(chestW * 0.84, chestH * 0.86, bodyLen * 0.52, coatMat, 0, bodyY - 0.01, -bodyLen * 0.22);
        const belly = makeBox(chestW * 0.68, 0.10, bodyLen * 0.72, bellyMat, 0, bodyY - chestH * 0.42, 0, 0, 0, 0, false);
        group.add(chest, hind, belly);
        coatMeshes.push(chest, hind);

        // Articulated 4 legs with paws
        addQuadrupedLegs(group, limbs, {
            frontX: chestW * 0.36, backX: chestW * 0.34,
            frontZ: bodyLen * 0.34, backZ: -bodyLen * 0.34,
            hipY: legH, legW: isCheetah ? 0.11 : 0.14, legH: legH, legD: isCheetah ? 0.12 : 0.15,
            upperMat: coatMat, lowerMat: coatMat, pawMat: isPanther ? darkMat : bellyMat,
            pawH: 0.07, pawD: 0.18, coatMeshes
        });

        // Male Lion shaggy mane
        if (isMaleLion) {
            const maneMat = regMat(new THREE.MeshLambertMaterial({
                color: 0x5c3416,
                map: getPatternTexture('shaggy_coat', 0x5c3416)
            }));
            const maneOuter = makeBox(0.58, 0.54, 0.40, maneMat, 0, bodyY + 0.14, bodyLen * 0.46);
            const maneRuff = makeBox(0.50, 0.44, 0.24, maneMat, 0, bodyY + 0.06, bodyLen * 0.60);
            group.add(maneOuter, maneRuff);
        }

        // Sleek neck & articulated head pivot
        const neck = makeBox(chestW * 0.56, 0.24, 0.26, coatMat, 0, bodyY + 0.14, bodyLen * 0.46, -0.22);
        group.add(neck);
        coatMeshes.push(neck);

        const headPivot = new THREE.Group();
        headPivot.position.set(0, bodyY + 0.22, bodyLen * 0.56);
        const skull = makeBox(0.30, 0.26, 0.30, coatMat, 0, 0.02, 0.08);
        const muzzle = makeBox(0.18, 0.14, 0.18, isPanther ? coatMat : bellyMat, 0, -0.03, 0.26);
        const nose = makeBox(0.09, 0.06, 0.05, noseMat, 0, 0.01, 0.35, 0, 0, 0, false);
        const jaw = makeBox(0.14, 0.06, 0.15, bellyMat, 0, -0.10, 0.24, 0, 0, 0, false);
        headPivot.add(skull, muzzle, nose, jaw);
        coatMeshes.push(skull);

        // Ears (Lynx gets tall tufted ears + cheek ruffs)
        if (isLynx) {
            const earL = makeBox(0.07, 0.15, 0.05, coatMat, 0.11, 0.20, 0.04);
            const earR = makeBox(0.07, 0.15, 0.05, coatMat, -0.11, 0.20, 0.04);
            const tuftL = makeBox(0.03, 0.09, 0.03, darkMat, 0.11, 0.30, 0.04, 0, 0, 0, false);
            const tuftR = makeBox(0.03, 0.09, 0.03, darkMat, -0.11, 0.30, 0.04, 0, 0, 0, false);
            const ruffL = makeBox(0.08, 0.14, 0.12, bellyMat, 0.16, -0.05, 0.10);
            const ruffR = makeBox(0.08, 0.14, 0.12, bellyMat, -0.16, -0.05, 0.10);
            headPivot.add(earL, earR, tuftL, tuftR, ruffL, ruffR);
        } else {
            const earL = makeBox(0.08, 0.09, 0.05, coatMat, 0.12, 0.16, 0.04);
            const earR = makeBox(0.08, 0.09, 0.05, coatMat, -0.12, 0.16, 0.04);
            headPivot.add(earL, earR);
        }

        // Cheetah tear stripes
        if (isCheetah) {
            headPivot.add(
                makeBox(0.025, 0.09, 0.03, darkMat, 0.08, -0.01, 0.25, 0, 0, 0, false),
                makeBox(0.025, 0.09, 0.03, darkMat, -0.08, -0.01, 0.25, 0, 0, 0, false)
            );
        }

        addEyes(headPivot, eyeMat, 0.10, 0.05, 0.22, 0.048);
        group.add(headPivot);
        limbs.head = headPivot;

        // Articulated curving tail (short bobtail for lynx, extra-long fluffy for snow leopard, tufted for lion)
        const tailPivot = new THREE.Group();
        tailPivot.position.set(0, bodyY + 0.05, -bodyLen * 0.46);
        if (isLynx) {
            tailPivot.add(makeBox(0.09, 0.09, 0.18, darkMat, 0, -0.02, -0.09, -0.25));
        } else {
            const tThick = isSnow ? 0.11 : 0.075;
            const seg1 = makeBox(tThick, tThick, 0.38, coatMat, 0, -0.08, -0.18, -0.42);
            const seg2 = makeBox(tThick * 0.9, tThick * 0.9, isSnow ? 0.42 : 0.34, coatMat, 0, -0.18, -0.48, 0.18);
            tailPivot.add(seg1, seg2);
            if (isLion) {
                const tuftMat = new THREE.MeshLambertMaterial({ color: 0x3b2210 });
                tailPivot.add(makeBox(0.11, 0.11, 0.16, tuftMat, 0, -0.15, -0.68));
            }
        }
        group.add(tailPivot);
        limbs.tail = tailPivot;
    }

    // ============================================================================
    // ARCHETYPE 2: PACHYDERMS & MEGAFAUNA (elephant, bison, cape_buffalo, yak, musk_ox, cow, camel)
    // ============================================================================
    function buildMegafauna(ctx) {
        const { id, spec, group, limbs, coatMeshes, regMat, terrainTex } = ctx;
        const darkMat = new THREE.MeshLambertMaterial({ color: 0x1b1918 });
        const ivoryMat = new THREE.MeshLambertMaterial({ color: 0xf4ecd8 });
        const eyeMat = new THREE.MeshBasicMaterial({ color: 0x141210 });

        if (id === 'elephant') {
            const hideMat = regMat(new THREE.MeshLambertMaterial({ color: 0x767c84, map: terrainTex || null }));
            const earInnerMat = regMat(new THREE.MeshLambertMaterial({ color: 0x696460 }));

            // Massive barrel torso + sloped rump
            const torso = makeBox(0.92, 0.84, 1.24, hideMat, 0, 1.04, 0);
            const rump = makeBox(0.80, 0.72, 0.38, hideMat, 0, 0.96, -0.66);
            group.add(torso, rump);
            coatMeshes.push(torso, rump);

            // 4 thick pillar legs
            addQuadrupedLegs(group, limbs, {
                frontX: 0.32, backX: 0.30, frontZ: 0.42, backZ: -0.48,
                hipY: 0.68, legW: 0.28, legH: 0.68, legD: 0.28,
                upperMat: hideMat, lowerMat: hideMat, pawMat: ivoryMat,
                pawH: 0.08, pawD: 0.30, coatMeshes
            });

            // Domed head + flapping ears + multi-segment trunk + sweeping ivory tusks
            const headPivot = new THREE.Group();
            headPivot.position.set(0, 1.22, 0.66);
            const cranium = makeBox(0.64, 0.62, 0.56, hideMat, 0, 0.08, 0.16);
            const brow = makeBox(0.56, 0.24, 0.28, hideMat, 0, 0.32, 0.26);
            const earL = makeBox(0.08, 0.64, 0.52, earInnerMat, 0.42, 0.06, -0.02, 0, -0.42, 0.08);
            const earR = makeBox(0.08, 0.64, 0.52, earInnerMat, -0.42, 0.06, -0.02, 0, 0.42, -0.08);
            headPivot.add(cranium, brow, earL, earR);

            // Articulated 4-segment trunk
            const tr1 = makeBox(0.22, 0.34, 0.22, hideMat, 0, -0.18, 0.44, 0.18);
            const tr2 = makeBox(0.18, 0.34, 0.18, hideMat, 0, -0.48, 0.50, 0.10);
            const tr3 = makeBox(0.15, 0.30, 0.15, hideMat, 0, -0.74, 0.51, -0.14);
            const tr4 = makeBox(0.12, 0.18, 0.14, hideMat, 0, -0.92, 0.45, -0.45);
            headPivot.add(tr1, tr2, tr3, tr4);

            // Sweeping ivory tusks
            [-1, 1].forEach(side => {
                const tuskBase = makeBox(0.08, 0.08, 0.46, ivoryMat, side * 0.20, -0.16, 0.52, 0.36, side * 0.14);
                const tuskTip = makeBox(0.06, 0.06, 0.34, ivoryMat, side * 0.24, -0.18, 0.84, -0.28, side * 0.08);
                headPivot.add(tuskBase, tuskTip);
            });

            addEyes(headPivot, eyeMat, 0.28, 0.12, 0.36, 0.06);
            group.add(headPivot);
            limbs.head = headPivot;

            // Tufted tail
            const tailPivot = new THREE.Group();
            tailPivot.position.set(0, 0.92, -0.86);
            tailPivot.add(
                makeBox(0.07, 0.48, 0.07, hideMat, 0, -0.24, -0.04, 0.16),
                makeBox(0.11, 0.16, 0.11, darkMat, 0, -0.50, -0.08)
            );
            group.add(tailPivot);
            limbs.tail = tailPivot;
            return;
        }

        if (id === 'camel') {
            const coatMat = regMat(new THREE.MeshLambertMaterial({ color: spec.coatColor, map: terrainTex || null }));
            const humpMat = regMat(new THREE.MeshLambertMaterial({ color: 0xb08852, map: getPatternTexture('shaggy_coat', 0xb08852) }));

            const torso = makeBox(0.56, 0.54, 1.04, coatMat, 0, 1.08, 0);
            const hump = makeBox(0.42, 0.38, 0.50, humpMat, 0, 1.48, -0.04);
            const humpCap = makeBox(0.28, 0.16, 0.30, humpMat, 0, 1.70, -0.04);
            group.add(torso, hump, humpCap);
            coatMeshes.push(torso, hump);

            addQuadrupedLegs(group, limbs, {
                frontX: 0.20, backX: 0.20, frontZ: 0.38, backZ: -0.38,
                hipY: 0.86, legW: 0.14, legH: 0.86, legD: 0.15,
                upperMat: coatMat, lowerMat: coatMat, pawMat: darkMat,
                pawH: 0.07, pawD: 0.20, coatMeshes
            });

            // Long S-curved neck
            const neckLow = makeBox(0.24, 0.42, 0.26, coatMat, 0, 1.12, 0.62, 0.65);
            const neckHigh = makeBox(0.20, 0.48, 0.22, coatMat, 0, 1.48, 0.78, -0.14);
            group.add(neckLow, neckHigh);

            const headPivot = new THREE.Group();
            headPivot.position.set(0, 1.72, 0.80);
            const skull = makeBox(0.24, 0.22, 0.38, coatMat, 0, 0.02, 0.14);
            const snout = makeBox(0.18, 0.16, 0.20, coatMat, 0, -0.02, 0.38);
            const earL = makeBox(0.06, 0.08, 0.05, coatMat, 0.12, 0.14, 0.02);
            const earR = makeBox(0.06, 0.08, 0.05, coatMat, -0.12, 0.14, 0.02);
            headPivot.add(skull, snout, earL, earR);
            addEyes(headPivot, eyeMat, 0.11, 0.05, 0.20, 0.045);
            group.add(headPivot);
            limbs.head = headPivot;

            const tailPivot = new THREE.Group();
            tailPivot.position.set(0, 1.10, -0.54);
            tailPivot.add(makeBox(0.07, 0.36, 0.07, humpMat, 0, -0.18, -0.04, 0.18));
            group.add(tailPivot);
            limbs.tail = tailPivot;
            return;
        }

        // Bovines: bison, cape_buffalo, yak, musk_ox, cow
        const isCow = id === 'cow';
        const isBison = id === 'bison';
        const isBuffalo = id === 'cape_buffalo';
        const isYak = id === 'yak';
        const isMuskOx = id === 'musk_ox';

        const coatMap = isCow
            ? getPatternTexture('cow_patches', 0xf4f1ea)
            : getPatternTexture('shaggy_coat', spec.coatColor);
        const coatMat = regMat(new THREE.MeshLambertMaterial({ color: isCow ? 0xffffff : spec.coatColor, map: coatMap }));
        const shaggyMat = regMat(new THREE.MeshLambertMaterial({
            color: isBison ? 0x332013 : (isMuskOx ? 0x4d3c30 : 0x1f1b19),
            map: getPatternTexture('shaggy_coat', isBison ? 0x332013 : 0x26201c)
        }));
        const hornMat = new THREE.MeshLambertMaterial({ color: isCow ? 0xd9cdb4 : 0x2b2824 });
        const snoutMat = regMat(new THREE.MeshLambertMaterial({ color: isCow ? 0xdba6a0 : 0x2c2624 }));

        const legH = isMuskOx ? 0.44 : 0.56;
        const bodyY = legH + 0.28;

        // Barrel torso
        const torso = makeBox(0.68, 0.62, 1.12, coatMat, 0, bodyY, -0.04);
        group.add(torso);
        coatMeshes.push(torso);

        // Bison towering shoulder hump / Yak & Musk Ox shaggy skirts / Cow udder
        if (isBison) {
            const hump = makeBox(0.76, 0.72, 0.58, shaggyMat, 0, bodyY + 0.16, 0.28);
            const beard = makeBox(0.28, 0.30, 0.20, shaggyMat, 0, bodyY - 0.26, 0.56);
            group.add(hump, beard);
        } else if (isYak || isMuskOx) {
            const skirt = makeBox(0.74, 0.34, 1.08, shaggyMat, 0, bodyY - 0.30, -0.02);
            const shoulder = makeBox(0.70, 0.22, 0.46, shaggyMat, 0, bodyY + 0.34, 0.22);
            group.add(skirt, shoulder);
        } else if (isCow) {
            const udder = makeBox(0.24, 0.14, 0.26, snoutMat, 0, bodyY - 0.34, -0.26, 0, 0, 0, false);
            group.add(udder);
        }

        addQuadrupedLegs(group, limbs, {
            frontX: 0.24, backX: 0.23, frontZ: 0.38, backZ: -0.40,
            hipY: legH, legW: 0.17, legH: legH, legD: 0.18,
            upperMat: coatMat, lowerMat: coatMat, pawMat: darkMat,
            pawH: 0.08, pawD: 0.20, coatMeshes
        });

        // Head + curved bull horns
        const headPivot = new THREE.Group();
        headPivot.position.set(0, bodyY + (isBison ? 0.06 : 0.14), 0.58);
        const skull = makeBox(0.40, 0.38, 0.38, isBison ? shaggyMat : coatMat, 0, 0.02, 0.14);
        const muzzle = makeBox(0.28, 0.22, 0.20, snoutMat, 0, -0.06, 0.36);
        const earL = makeBox(0.14, 0.08, 0.06, coatMat, 0.25, 0.10, 0.06, 0, 0, 0.2);
        const earR = makeBox(0.14, 0.08, 0.06, coatMat, -0.25, 0.10, 0.06, 0, 0, -0.2);
        headPivot.add(skull, muzzle, earL, earR);

        // Species-specific horns
        if (isBuffalo || isMuskOx) {
            const boss = makeBox(0.46, 0.12, 0.16, hornMat, 0, 0.22, 0.14);
            headPivot.add(boss);
            [-1, 1].forEach(side => {
                const h1 = makeBox(0.24, 0.09, 0.09, hornMat, side * 0.28, 0.14, 0.14, 0, 0, -side * 0.45);
                const h2 = makeBox(0.08, 0.24, 0.08, hornMat, side * 0.38, 0.22, 0.16, 0.2, 0, side * 0.25);
                headPivot.add(h1, h2);
            });
        } else {
            const hornSpan = isYak ? 0.32 : (isCow ? 0.18 : 0.24);
            [-1, 1].forEach(side => {
                const hBase = makeBox(hornSpan, 0.075, 0.075, hornMat, side * (0.18 + hornSpan * 0.4), 0.18, 0.12, 0, 0, side * 0.25);
                const hTip = makeBox(0.065, isYak ? 0.28 : 0.20, 0.065, hornMat, side * (0.20 + hornSpan * 0.85), 0.28, 0.14, 0.25, 0, -side * 0.18);
                headPivot.add(hBase, hTip);
            });
        }

        addEyes(headPivot, eyeMat, 0.17, 0.06, 0.28, 0.048);
        group.add(headPivot);
        limbs.head = headPivot;

        const tailPivot = new THREE.Group();
        tailPivot.position.set(0, bodyY + 0.12, -0.60);
        tailPivot.add(
            makeBox(0.07, 0.38, 0.07, coatMat, 0, -0.19, -0.04, 0.16),
            makeBox(0.12, 0.18, 0.12, shaggyMat, 0, -0.40, -0.08)
        );
        group.add(tailPivot);
        limbs.tail = tailPivot;
    }

    // ============================================================================
    // ARCHETYPE 3: CERVIDS & UNGULATES
    // (stag, moose, reindeer, giraffe, gazelle, mountain_goat, bighorn_sheep, wild_horse, tapir, wild_boar)
    // ============================================================================
    function buildUngulate(ctx) {
        const { id, spec, rank, isWinter, group, limbs, coatMeshes, regMat, terrainTex } = ctx;
        const darkMat = new THREE.MeshLambertMaterial({ color: 0x1b1715 });
        const antlerMat = new THREE.MeshLambertMaterial({ color: 0xeae1cc });
        const hornMat = new THREE.MeshLambertMaterial({ color: 0x5c4c3a });
        const eyeMat = new THREE.MeshBasicMaterial({ color: 0x141210 });

        if (id === 'giraffe') {
            const girMat = regMat(new THREE.MeshLambertMaterial({
                color: 0xffffff,
                map: getPatternTexture('giraffe_reticulated', 0xdcb464)
            }));
            const maneMat = new THREE.MeshLambertMaterial({ color: 0x5c3416 });

            const torso = makeBox(0.56, 0.56, 0.98, girMat, 0, 1.38, 0, -0.18);
            group.add(torso);
            coatMeshes.push(torso);

            addQuadrupedLegs(group, limbs, {
                frontX: 0.19, backX: 0.19, frontZ: 0.36, backZ: -0.36,
                hipY: 1.18, legW: 0.12, legH: 1.18, legD: 0.13,
                upperMat: girMat, lowerMat: girMat, pawMat: darkMat,
                pawH: 0.08, pawD: 0.16, coatMeshes
            });

            // Extra-tall angled giraffe neck + short dorsal mane
            const neck1 = makeBox(0.24, 0.85, 0.26, girMat, 0, 1.88, 0.44, 0.24);
            const neck2 = makeBox(0.19, 0.85, 0.21, girMat, 0, 2.58, 0.62, 0.22);
            const mane = makeBox(0.05, 1.55, 0.08, maneMat, 0, 2.24, 0.40, 0.23);
            group.add(neck1, neck2, mane);

            const headPivot = new THREE.Group();
            headPivot.position.set(0, 2.98, 0.72);
            const skull = makeBox(0.22, 0.20, 0.38, girMat, 0, 0.02, 0.12);
            const earL = makeBox(0.10, 0.06, 0.05, girMat, 0.14, 0.10, 0.0);
            const earR = makeBox(0.10, 0.06, 0.05, girMat, -0.14, 0.10, 0.0);
            // Ossicones
            const osL = makeBox(0.04, 0.16, 0.04, maneMat, 0.06, 0.18, 0.04);
            const osR = makeBox(0.04, 0.16, 0.04, maneMat, -0.06, 0.18, 0.04);
            headPivot.add(skull, earL, earR, osL, osR);
            addEyes(headPivot, eyeMat, 0.10, 0.05, 0.16, 0.045);
            group.add(headPivot);
            limbs.head = headPivot;

            const tailPivot = new THREE.Group();
            tailPivot.position.set(0, 1.24, -0.48);
            tailPivot.add(
                makeBox(0.06, 0.44, 0.06, girMat, 0, -0.22, -0.04, 0.14),
                makeBox(0.10, 0.16, 0.10, maneMat, 0, -0.46, -0.08)
            );
            group.add(tailPivot);
            limbs.tail = tailPivot;
            return;
        }

        if (id === 'wild_boar' || id === 'tapir') {
            const isBoar = id === 'wild_boar';
            const bodyMat = regMat(new THREE.MeshLambertMaterial({
                color: spec.coatColor,
                map: isBoar ? getPatternTexture('shaggy_coat', spec.coatColor) : (terrainTex || null)
            }));
            const saddleMat = regMat(new THREE.MeshLambertMaterial({ color: 0xe6e4dc }));
            const tuskMat = new THREE.MeshLambertMaterial({ color: 0xf4ecd8 });

            const legH = isBoar ? 0.34 : 0.40;
            const bodyY = legH + 0.22;
            const torso = makeBox(0.46, 0.44, 0.84, bodyMat, 0, bodyY, 0);
            group.add(torso);
            coatMeshes.push(torso);

            if (!isBoar) {
                // Tapir signature pale saddle band
                const saddle = makeBox(0.48, 0.45, 0.40, saddleMat, 0, bodyY + 0.005, -0.08);
                group.add(saddle);
            } else {
                // Boar bristled dorsal crest
                const crest = makeBox(0.10, 0.12, 0.66, darkMat, 0, bodyY + 0.26, 0.06);
                group.add(crest);
            }

            addQuadrupedLegs(group, limbs, {
                frontX: 0.17, backX: 0.17, frontZ: 0.28, backZ: -0.28,
                hipY: legH, legW: 0.12, legH: legH, legD: 0.13,
                upperMat: bodyMat, lowerMat: bodyMat, pawMat: darkMat,
                pawH: 0.06, pawD: 0.15, coatMeshes
            });

            const headPivot = new THREE.Group();
            headPivot.position.set(0, bodyY + 0.06, 0.44);
            const skull = makeBox(0.32, 0.30, 0.34, bodyMat, 0, 0.0, 0.10);
            const earL = makeBox(0.08, 0.11, 0.05, isBoar ? bodyMat : saddleMat, 0.14, 0.16, 0.02);
            const earR = makeBox(0.08, 0.11, 0.05, isBoar ? bodyMat : saddleMat, -0.14, 0.16, 0.02);
            headPivot.add(skull, earL, earR);

            if (isBoar) {
                const snout = makeBox(0.20, 0.16, 0.22, darkMat, 0, -0.04, 0.30);
                const tuskL = makeBox(0.04, 0.16, 0.04, tuskMat, 0.12, 0.02, 0.34, 0.35, 0, -0.35);
                const tuskR = makeBox(0.04, 0.16, 0.04, tuskMat, -0.12, 0.02, 0.34, 0.35, 0, 0.35);
                headPivot.add(snout, tuskL, tuskR);
            } else {
                // Tapir elongated proboscis
                const prob1 = makeBox(0.16, 0.16, 0.18, bodyMat, 0, -0.04, 0.30, 0.25);
                const prob2 = makeBox(0.11, 0.12, 0.16, bodyMat, 0, -0.11, 0.42, 0.55);
                headPivot.add(prob1, prob2);
            }
            addEyes(headPivot, eyeMat, 0.14, 0.05, 0.18, 0.042);
            group.add(headPivot);
            limbs.head = headPivot;

            const tailPivot = new THREE.Group();
            tailPivot.position.set(0, bodyY + 0.06, -0.44);
            tailPivot.add(makeBox(0.05, 0.20, 0.05, darkMat, 0, -0.10, -0.04, 0.32));
            group.add(tailPivot);
            limbs.tail = tailPivot;
            return;
        }

        // Cervids, Horse, Gazelle, Goat, Bighorn Sheep
        const isStag = id === 'stag';
        const isMoose = id === 'moose';
        const isReindeer = id === 'reindeer';
        const isGazelle = id === 'gazelle';
        const isGoat = id === 'mountain_goat';
        const isSheep = id === 'bighorn_sheep';
        const isHorse = id === 'wild_horse';
        const isDoe = isStag && rank && /doe|female/i.test(rank);

        let coatColor = spec.coatColor;
        if (isReindeer && isWinter) coatColor = 0xdad5cc;
        if (isDoe) coatColor = 0x9c623b;

        const coatMat = regMat(new THREE.MeshLambertMaterial({ color: coatColor, map: terrainTex || null }));
        const ruffColor = isReindeer ? 0xeae5dc : (isHorse ? 0x291a10 : (isStag ? 0x4d2a14 : coatColor));
        const ruffMat = regMat(new THREE.MeshLambertMaterial({ color: ruffColor, map: terrainTex || null }));
        const bellyMat = regMat(new THREE.MeshLambertMaterial({ color: 0xe6dfd0 }));

        const legH = isMoose ? 0.82 : (isHorse ? 0.72 : (isGazelle ? 0.62 : (isGoat || isSheep ? 0.48 : 0.56)));
        const bodyY = legH + 0.22;
        const bodyW = isMoose ? 0.58 : (isGazelle ? 0.34 : 0.46);
        const bodyH = isMoose ? 0.56 : (isGazelle ? 0.36 : 0.46);
        const bodyLen = isHorse || isMoose ? 1.06 : (isGazelle ? 0.78 : 0.92);

        const chest = makeBox(bodyW, bodyH, bodyLen * 0.52, isReindeer || isStag ? ruffMat : coatMat, 0, bodyY + (isMoose ? 0.06 : 0), bodyLen * 0.22);
        const torso = makeBox(bodyW * 0.94, bodyH * 0.94, bodyLen * 0.52, coatMat, 0, bodyY, -bodyLen * 0.22);
        group.add(chest, torso);
        coatMeshes.push(chest, torso);

        if (isGazelle) {
            const stripe = makeBox(bodyW + 0.02, 0.08, bodyLen * 0.68, darkMat, 0, bodyY - 0.05, 0, 0, 0, 0, false);
            const belly = makeBox(bodyW * 0.82, 0.12, bodyLen * 0.76, bellyMat, 0, bodyY - 0.15, 0, 0, 0, 0, false);
            group.add(stripe, belly);
        }

        addQuadrupedLegs(group, limbs, {
            frontX: bodyW * 0.35, backX: bodyW * 0.35,
            frontZ: bodyLen * 0.36, backZ: -bodyLen * 0.36,
            hipY: legH, legW: isGazelle ? 0.09 : (isMoose ? 0.14 : 0.115), legH: legH, legD: isGazelle ? 0.10 : 0.12,
            upperMat: coatMat, lowerMat: coatMat, pawMat: darkMat,
            pawH: 0.07, pawD: 0.14, coatMeshes
        });

        // Neck
        const neckH = isHorse ? 0.56 : (isGazelle ? 0.44 : (isGoat || isSheep ? 0.32 : 0.48));
        const neck = makeBox(bodyW * 0.50, neckH, bodyW * 0.54, isReindeer || isStag ? ruffMat : coatMat, 0, bodyY + bodyH * 0.52, bodyLen * 0.44, 0.28);
        group.add(neck);
        coatMeshes.push(neck);

        if (isHorse) {
            const mane = makeBox(0.08, neckH * 1.05, 0.14, ruffMat, 0, bodyY + bodyH * 0.58, bodyLen * 0.33, 0.28);
            group.add(mane);
        }
        if (isMoose) {
            // Moose throat bell (dewlap)
            const bell = makeBox(0.10, 0.24, 0.12, coatMat, 0, bodyY + bodyH * 0.22, bodyLen * 0.54);
            group.add(bell);
        }

        // Head pivot
        const headPivot = new THREE.Group();
        headPivot.position.set(0, bodyY + bodyH * 0.52 + neckH * 0.52, bodyLen * 0.52);
        const headLen = isHorse || isMoose ? 0.44 : 0.34;
        const skull = makeBox(0.24, 0.22, headLen, coatMat, 0, 0.02, headLen * 0.32);
        const earL = makeBox(0.07, 0.13, 0.05, coatMat, 0.12, 0.15, 0.02, 0, 0, -0.25);
        const earR = makeBox(0.07, 0.13, 0.05, coatMat, -0.12, 0.15, 0.02, 0, 0, 0.25);
        headPivot.add(skull, earL, earR);
        coatMeshes.push(skull);

        if (isMoose) {
            // Bulbous overhanging muzzle + massive palmate antlers
            headPivot.add(makeBox(0.24, 0.18, 0.18, darkMat, 0, -0.04, headLen * 0.78));
            [-1, 1].forEach(side => {
                const beam = makeBox(0.26, 0.07, 0.07, antlerMat, side * 0.18, 0.18, 0.06, 0, 0, side * 0.35);
                const palm = makeBox(0.40, 0.26, 0.06, antlerMat, side * 0.40, 0.34, 0.04, 0.2, -side * 0.3, side * 0.22);
                const prong1 = makeBox(0.05, 0.18, 0.05, antlerMat, side * 0.32, 0.48, 0.08);
                const prong2 = makeBox(0.05, 0.20, 0.05, antlerMat, side * 0.52, 0.46, 0.02);
                headPivot.add(beam, palm, prong1, prong2);
            });
        } else if ((isStag && !isDoe) || isReindeer) {
            // Branched multi-tine antlers
            [-1, 1].forEach(side => {
                const mainBeam = makeBox(0.045, 0.56, 0.045, antlerMat, side * 0.16, 0.34, 0.04, isReindeer ? -0.18 : -0.10, 0, -side * 0.32);
                const browTine = makeBox(0.035, 0.22, 0.035, antlerMat, side * 0.16, 0.28, 0.16, 0.65);
                const upperTine = makeBox(0.035, 0.24, 0.035, antlerMat, side * 0.26, 0.50, 0.10, 0.35, 0, -side * 0.25);
                headPivot.add(mainBeam, browTine, upperTine);
            });
        } else if (isSheep) {
            // Heavy spiral-curled bighorn ram horns
            [-1, 1].forEach(side => {
                const h1 = makeBox(0.11, 0.12, 0.20, hornMat, side * 0.14, 0.16, 0.02, -0.35, side * 0.25);
                const h2 = makeBox(0.10, 0.20, 0.12, hornMat, side * 0.22, 0.08, -0.10, 0.25);
                const h3 = makeBox(0.09, 0.10, 0.20, hornMat, side * 0.24, -0.04, 0.02, 0.35);
                const h4 = makeBox(0.07, 0.10, 0.10, hornMat, side * 0.22, -0.02, 0.14);
                headPivot.add(h1, h2, h3, h4);
            });
        } else if (isGoat) {
            // Sharp black backward-swept horns + chin beard
            headPivot.add(makeBox(0.10, 0.18, 0.08, coatMat, 0, -0.14, 0.22));
            [-1, 1].forEach(side => {
                headPivot.add(makeBox(0.045, 0.26, 0.045, darkMat, side * 0.08, 0.22, 0.02, -0.42, 0, -side * 0.14));
            });
        } else if (isGazelle) {
            // Tall lyre-shaped ringed horns
            [-1, 1].forEach(side => {
                headPivot.add(makeBox(0.035, 0.34, 0.035, darkMat, side * 0.07, 0.26, 0.02, -0.22, 0, -side * 0.12));
            });
        }

        addEyes(headPivot, eyeMat, 0.11, 0.05, headLen * 0.42, 0.042);
        group.add(headPivot);
        limbs.head = headPivot;

        // Tail
        const tailPivot = new THREE.Group();
        tailPivot.position.set(0, bodyY + bodyH * 0.18, -bodyLen * 0.48);
        if (isHorse) {
            tailPivot.add(
                makeBox(0.12, 0.46, 0.12, ruffMat, 0, -0.22, -0.08, 0.22),
                makeBox(0.10, 0.28, 0.10, ruffMat, 0, -0.52, -0.14, 0.10)
            );
        } else {
            tailPivot.add(makeBox(0.10, 0.18, 0.09, bellyMat, 0, -0.06, -0.05, 0.25));
        }
        group.add(tailPivot);
        limbs.tail = tailPivot;
    }

    // ============================================================================
    // ARCHETYPE 4: CANIDS, BEARS & SMALL MAMMALS
    // (wolf, arctic_wolf, hyena, red_fox, fennec_fox, bear, polar_bear, badger, beaver, hare, monkey)
    // ============================================================================
    function buildCanidBearSmall(ctx) {
        const { id, spec, rank, isWinter, group, limbs, coatMeshes, regMat, terrainTex } = ctx;
        const darkMat = new THREE.MeshLambertMaterial({ color: 0x161414 });
        const whiteMat = regMat(new THREE.MeshLambertMaterial({ color: 0xf1f5f9 }));
        const eyeMat = new THREE.MeshBasicMaterial({
            color: (id === 'wolf' || id === 'arctic_wolf') ? 0xfbbf24 : (id === 'hyena' ? 0xf59e0b : 0x141210)
        });

        // BEARS (bear, polar_bear)
        if (id === 'bear' || id === 'polar_bear') {
            const isPolar = id === 'polar_bear';
            const furMat = regMat(new THREE.MeshLambertMaterial({
                color: spec.coatColor,
                map: getPatternTexture('shaggy_coat', spec.coatColor)
            }));
            const snoutMat = regMat(new THREE.MeshLambertMaterial({ color: isPolar ? 0xdbe3ea : 0x6b4b32 }));

            const torso = makeBox(0.68, 0.58, 1.02, furMat, 0, 0.66, 0);
            const hump = makeBox(0.62, 0.26, 0.44, furMat, 0, 0.96, 0.22);
            group.add(torso, hump);
            coatMeshes.push(torso, hump);

            addQuadrupedLegs(group, limbs, {
                frontX: 0.24, backX: 0.24, frontZ: 0.35, backZ: -0.35,
                hipY: 0.48, legW: 0.22, legH: 0.48, legD: 0.22,
                upperMat: furMat, lowerMat: furMat, pawMat: darkMat,
                pawH: 0.08, pawD: 0.26, coatMeshes
            });

            const headPivot = new THREE.Group();
            headPivot.position.set(0, 0.80, isPolar ? 0.60 : 0.54);
            if (isPolar) {
                const neck = makeBox(0.36, 0.30, 0.26, furMat, 0, -0.02, -0.06);
                headPivot.add(neck);
            }
            const skull = makeBox(0.42, 0.36, 0.40, furMat, 0, 0.02, 0.14);
            const muzzle = makeBox(0.24, 0.18, isPolar ? 0.28 : 0.22, snoutMat, 0, -0.04, 0.38);
            const nose = makeBox(0.11, 0.08, 0.06, darkMat, 0, 0.01, isPolar ? 0.52 : 0.49, 0, 0, 0, false);
            const earL = makeBox(0.11, 0.11, 0.07, furMat, 0.17, 0.22, 0.08);
            const earR = makeBox(0.11, 0.11, 0.07, furMat, -0.17, 0.22, 0.08);
            headPivot.add(skull, muzzle, nose, earL, earR);
            addEyes(headPivot, new THREE.MeshBasicMaterial({ color: 0x111111 }), 0.14, 0.08, 0.32, 0.05);
            group.add(headPivot);
            limbs.head = headPivot;

            const tailPivot = new THREE.Group();
            tailPivot.position.set(0, 0.72, -0.52);
            tailPivot.add(makeBox(0.14, 0.14, 0.14, furMat, 0, 0, -0.06));
            group.add(tailPivot);
            limbs.tail = tailPivot;
            return;
        }

        // MONKEY (agile canopy macaque with long curled tail)
        if (id === 'monkey') {
            const furMat = regMat(new THREE.MeshLambertMaterial({ color: spec.coatColor, map: terrainTex || null }));
            const faceMat = regMat(new THREE.MeshLambertMaterial({ color: 0xd4a688 }));

            const torso = makeBox(0.32, 0.42, 0.30, furMat, 0, 0.52, 0, 0.28);
            group.add(torso);
            coatMeshes.push(torso);

            addQuadrupedLegs(group, limbs, {
                frontX: 0.16, backX: 0.13, frontZ: 0.16, backZ: -0.12,
                hipY: 0.42, legW: 0.09, legH: 0.42, legD: 0.09,
                upperMat: furMat, lowerMat: furMat, pawMat: faceMat,
                pawH: 0.06, pawD: 0.13, coatMeshes
            });

            const headPivot = new THREE.Group();
            headPivot.position.set(0, 0.76, 0.12);
            const skull = makeBox(0.26, 0.26, 0.26, furMat, 0, 0.04, 0.02);
            const face = makeBox(0.20, 0.18, 0.10, faceMat, 0, 0.02, 0.14);
            const earL = makeBox(0.06, 0.10, 0.04, faceMat, 0.15, 0.06, 0.02);
            const earR = makeBox(0.06, 0.10, 0.04, faceMat, -0.15, 0.06, 0.02);
            headPivot.add(skull, face, earL, earR);
            addEyes(headPivot, new THREE.MeshBasicMaterial({ color: 0x181410 }), 0.06, 0.06, 0.19, 0.038);
            group.add(headPivot);
            limbs.head = headPivot;

            // Long curled prehensile tail
            const tailPivot = new THREE.Group();
            tailPivot.position.set(0, 0.44, -0.16);
            tailPivot.add(
                makeBox(0.06, 0.06, 0.36, furMat, 0, 0.06, -0.16, 0.35),
                makeBox(0.055, 0.28, 0.055, furMat, 0, 0.24, -0.32, -0.18),
                makeBox(0.05, 0.05, 0.18, furMat, 0, 0.36, -0.24, 0.30)
            );
            group.add(tailPivot);
            limbs.tail = tailPivot;
            return;
        }

        // HARE (compact hopper with tall ears & winter coat support)
        if (id === 'hare') {
            const hColor = isWinter ? 0xf1f5f9 : spec.coatColor;
            const hareMat = regMat(new THREE.MeshLambertMaterial({ color: hColor, map: terrainTex || null }));
            const body = makeBox(0.26, 0.22, 0.38, hareMat, 0, 0.20, 0);
            group.add(body);
            coatMeshes.push(body);

            addQuadrupedLegs(group, limbs, {
                frontX: 0.09, backX: 0.11, frontZ: 0.12, backZ: -0.12,
                hipY: 0.14, legW: 0.07, legH: 0.14, legD: 0.09,
                upperMat: hareMat, lowerMat: hareMat, pawMat: hareMat,
                pawH: 0.04, pawD: 0.14, coatMeshes
            });

            const headPivot = new THREE.Group();
            headPivot.position.set(0, 0.30, 0.20);
            const skull = makeBox(0.19, 0.18, 0.22, hareMat, 0, 0.0, 0.04);
            const earL = makeBox(0.05, 0.26, 0.06, hareMat, 0.06, 0.20, 0.0, -0.16);
            const earR = makeBox(0.05, 0.26, 0.06, hareMat, -0.06, 0.20, 0.0, -0.16);
            const tipL = makeBox(0.052, 0.06, 0.062, darkMat, 0.06, 0.31, -0.02, -0.16, 0, 0, false);
            const tipR = makeBox(0.052, 0.06, 0.062, darkMat, -0.06, 0.31, -0.02, -0.16, 0, 0, false);
            headPivot.add(skull, earL, earR, tipL, tipR);
            coatMeshes.push(skull, earL, earR);
            addEyes(headPivot, new THREE.MeshBasicMaterial({ color: 0x111111 }), 0.08, 0.03, 0.12, 0.032);
            group.add(headPivot);
            limbs.head = headPivot;

            const tailPivot = new THREE.Group();
            tailPivot.position.set(0, 0.18, -0.22);
            tailPivot.add(makeBox(0.11, 0.11, 0.11, whiteMat, 0, 0, -0.04));
            group.add(tailPivot);
            limbs.tail = tailPivot;
            return;
        }

        // BEAVER (plump body, buck teeth, flat paddle tail) & BADGER (low broad striped body)
        if (id === 'beaver' || id === 'badger') {
            const isBeaver = id === 'beaver';
            const bodyMat = regMat(new THREE.MeshLambertMaterial({ color: spec.coatColor, map: terrainTex || null }));
            const tailMat = regMat(new THREE.MeshLambertMaterial({ color: 0x292524 }));

            const torso = makeBox(0.42, 0.28, 0.66, bodyMat, 0, 0.26, 0);
            group.add(torso);
            coatMeshes.push(torso);

            if (!isBeaver) {
                // Badger dorsal white stripe
                group.add(makeBox(0.10, 0.04, 0.64, whiteMat, 0, 0.41, 0, 0, 0, 0, false));
            }

            addQuadrupedLegs(group, limbs, {
                frontX: 0.16, backX: 0.17, frontZ: 0.22, backZ: -0.22,
                hipY: 0.18, legW: 0.11, legH: 0.18, legD: 0.12,
                upperMat: isBeaver ? bodyMat : darkMat, lowerMat: darkMat, pawMat: darkMat,
                pawH: 0.05, pawD: 0.16, coatMeshes
            });

            const headPivot = new THREE.Group();
            headPivot.position.set(0, 0.28, 0.36);
            const skull = makeBox(0.28, 0.22, 0.28, isBeaver ? bodyMat : whiteMat, 0, 0.0, 0.08);
            const snout = makeBox(0.16, 0.12, 0.14, isBeaver ? bodyMat : darkMat, 0, -0.03, 0.24);
            headPivot.add(skull, snout);
            if (isBeaver) {
                const toothMat = new THREE.MeshLambertMaterial({ color: 0xe6a139 });
                headPivot.add(makeBox(0.07, 0.08, 0.03, toothMat, 0, -0.10, 0.28, 0, 0, 0, false));
            } else {
                // Badger black eye masks
                headPivot.add(
                    makeBox(0.08, 0.07, 0.26, darkMat, 0.09, 0.03, 0.10, 0, 0, 0, false),
                    makeBox(0.08, 0.07, 0.26, darkMat, -0.09, 0.03, 0.10, 0, 0, 0, false)
                );
            }
            addEyes(headPivot, new THREE.MeshBasicMaterial({ color: 0x111111 }), 0.10, 0.04, 0.20, 0.036);
            group.add(headPivot);
            limbs.head = headPivot;

            const tailPivot = new THREE.Group();
            tailPivot.position.set(0, 0.18, -0.34);
            if (isBeaver) {
                // Signature wide flat paddle tail
                tailPivot.add(makeBox(0.26, 0.05, 0.44, tailMat, 0, -0.04, -0.22, -0.14));
            } else {
                tailPivot.add(makeBox(0.10, 0.10, 0.18, whiteMat, 0, -0.02, -0.09));
            }
            group.add(tailPivot);
            limbs.tail = tailPivot;
            return;
        }

        // CANIDS & HYENA (wolf, arctic_wolf, hyena, red_fox, fennec_fox)
        const isHyena = id === 'hyena';
        const isRedFox = id === 'red_fox';
        const isFennec = id === 'fennec_fox';
        const isArctic = id === 'arctic_wolf';
        const isAlpha = rank === 'Alpha';

        let coatColor = spec.coatColor;
        if (id === 'wolf' && isAlpha) coatColor = 0x232830;
        const coatMap = isHyena ? getPatternTexture('hyena_spots', coatColor) : (terrainTex || null);
        const furMat = regMat(new THREE.MeshLambertMaterial({ color: isHyena ? 0xffffff : coatColor, map: coatMap }));
        const ruffMat = regMat(new THREE.MeshLambertMaterial({
            color: isRedFox ? 0xf3eee6 : (isArctic ? 0xf8fafc : (isHyena ? 0x3b2f24 : (isAlpha ? 0x3b4352 : 0x677180))),
            map: terrainTex || null
        }));

        const legH = isFennec ? 0.30 : (isRedFox ? 0.36 : 0.44);
        const chestY = legH + (isHyena ? 0.16 : 0.11);
        const hindY = legH + (isHyena ? 0.04 : 0.08);
        const chestW = isFennec ? 0.28 : (isRedFox ? 0.34 : 0.44);

        const chest = makeBox(chestW, 0.38, 0.44, isHyena ? furMat : ruffMat, 0, chestY, 0.22);
        const abdomen = makeBox(chestW * 0.82, 0.32, 0.44, furMat, 0, hindY, -0.20);
        group.add(chest, abdomen);
        coatMeshes.push(chest, abdomen);

        if (isHyena) {
            // Sloped-back hyena dorsal mane ridge
            group.add(makeBox(0.10, 0.14, 0.56, ruffMat, 0, chestY + 0.20, 0.12, -0.22));
        }

        addQuadrupedLegs(group, limbs, {
            frontX: chestW * 0.36, backX: chestW * 0.34, frontZ: 0.32, backZ: -0.32,
            hipY: legH, legW: isFennec ? 0.09 : 0.13, legH: legH, legD: isFennec ? 0.10 : 0.14,
            upperMat: furMat, lowerMat: isRedFox ? darkMat : furMat, pawMat: darkMat,
            pawH: 0.06, pawD: 0.16, coatMeshes
        });

        const headPivot = new THREE.Group();
        headPivot.position.set(0, chestY + 0.18, 0.46);
        const skull = makeBox(0.32, 0.26, 0.32, isFennec || isRedFox ? furMat : ruffMat, 0, 0.02, 0.08);
        const snout = makeBox(isHyena ? 0.22 : 0.16, isHyena ? 0.16 : 0.13, 0.24, furMat, 0, -0.03, 0.30);
        const nose = makeBox(0.08, 0.06, 0.05, darkMat, 0, 0.0, 0.42, 0, 0, 0, false);
        headPivot.add(skull, snout, nose);

        // Ears: oversized radar ears for Fennec Fox, rounded for Hyena, sharp pointed for Wolf/Fox
        if (isFennec) {
            const earInner = new THREE.MeshLambertMaterial({ color: 0xf7e6cc });
            headPivot.add(
                makeBox(0.14, 0.32, 0.05, furMat, 0.14, 0.24, 0.02, 0, 0, -0.24),
                makeBox(0.14, 0.32, 0.05, furMat, -0.14, 0.24, 0.02, 0, 0, 0.24),
                makeBox(0.08, 0.22, 0.03, earInner, 0.14, 0.23, 0.05, 0, 0, -0.24, false),
                makeBox(0.08, 0.22, 0.03, earInner, -0.14, 0.23, 0.05, 0, 0, 0.24, false)
            );
        } else if (isHyena) {
            headPivot.add(
                makeBox(0.10, 0.11, 0.05, ruffMat, 0.12, 0.18, 0.02),
                makeBox(0.10, 0.11, 0.05, ruffMat, -0.12, 0.18, 0.02)
            );
        } else {
            const earMat = isRedFox ? darkMat : (isArctic ? furMat : darkMat);
            headPivot.add(
                makeBox(0.09, 0.17, 0.06, earMat, 0.11, 0.20, 0.02),
                makeBox(0.09, 0.17, 0.06, earMat, -0.11, 0.20, 0.02)
            );
        }

        addEyes(headPivot, eyeMat, 0.11, 0.05, 0.22, 0.044);
        group.add(headPivot);
        limbs.head = headPivot;

        // Bushy tail (white-tipped for red fox)
        const tailPivot = new THREE.Group();
        tailPivot.position.set(0, hindY + 0.02, -0.40);
        const tLen = isRedFox || isFennec ? 0.50 : 0.42;
        const tThick = isRedFox ? 0.16 : 0.12;
        tailPivot.add(makeBox(tThick, tThick, tLen, furMat, 0, -0.08, -tLen * 0.5, -0.28));
        if (isRedFox) {
            tailPivot.add(makeBox(tThick * 0.85, tThick * 0.85, 0.16, whiteMat, 0, -0.15, -tLen - 0.04, -0.28));
        }
        group.add(tailPivot);
        limbs.tail = tailPivot;
    }

    // ============================================================================
    // ARCHETYPE 5: REPTILES, AQUATIC & ARACHNIDS
    // (crocodile, cobra, cave_salamander, sea_turtle, seal, crab, shark, cave_spider, scorpion)
    // ============================================================================
    function buildReptileAquaticArachnid(ctx) {
        const { id, spec, group, limbs, coatMeshes, regMat, terrainTex } = ctx;
        const darkMat = new THREE.MeshLambertMaterial({ color: 0x161414 });

        if (id === 'crocodile') {
            const scaleMat = regMat(new THREE.MeshLambertMaterial({
                color: 0xffffff,
                map: getPatternTexture('croc_scales', spec.coatColor)
            }));
            const bellyMat = regMat(new THREE.MeshLambertMaterial({ color: 0xb8b28a }));
            const toothMat = new THREE.MeshLambertMaterial({ color: 0xf4f0e0 });
            const eyeMat = new THREE.MeshBasicMaterial({ color: 0xd9f99d });

            const torso = makeBox(0.54, 0.26, 1.18, scaleMat, 0, 0.24, 0);
            const belly = makeBox(0.48, 0.08, 1.10, bellyMat, 0, 0.11, 0, 0, 0, 0, false);
            group.add(torso, belly);
            coatMeshes.push(torso);

            // Armored dorsal scutes
            for (let z = -0.46; z <= 0.46; z += 0.22) {
                group.add(
                    makeBox(0.08, 0.07, 0.12, darkMat, 0.12, 0.39, z, 0, 0, 0, false),
                    makeBox(0.08, 0.07, 0.12, darkMat, -0.12, 0.39, z, 0, 0, 0, false)
                );
            }

            addQuadrupedLegs(group, limbs, {
                frontX: 0.30, backX: 0.30, frontZ: 0.38, backZ: -0.38,
                hipY: 0.20, legW: 0.14, legH: 0.20, legD: 0.15,
                upperMat: scaleMat, lowerMat: scaleMat, pawMat: darkMat,
                pawH: 0.05, pawD: 0.20, coatMeshes
            });

            // Long toothed snout
            const headPivot = new THREE.Group();
            headPivot.position.set(0, 0.24, 0.58);
            const cranium = makeBox(0.42, 0.22, 0.34, scaleMat, 0, 0.02, 0.14);
            const upperJaw = makeBox(0.30, 0.11, 0.58, scaleMat, 0, 0.03, 0.54);
            const lowerJaw = makeBox(0.28, 0.08, 0.54, bellyMat, 0, -0.07, 0.52);
            headPivot.add(cranium, upperJaw, lowerJaw);
            for (let tz = 0.32; tz <= 0.74; tz += 0.14) {
                headPivot.add(
                    makeBox(0.03, 0.06, 0.03, toothMat, 0.13, -0.02, tz, 0, 0, 0, false),
                    makeBox(0.03, 0.06, 0.03, toothMat, -0.13, -0.02, tz, 0, 0, 0, false)
                );
            }
            addEyes(headPivot, eyeMat, 0.14, 0.14, 0.22, 0.055);
            group.add(headPivot);
            limbs.head = headPivot;

            // Long ridged tail
            const tailPivot = new THREE.Group();
            tailPivot.position.set(0, 0.22, -0.58);
            tailPivot.add(
                makeBox(0.36, 0.22, 0.56, scaleMat, 0, 0, -0.28),
                makeBox(0.22, 0.16, 0.54, scaleMat, 0, -0.02, -0.80),
                makeBox(0.08, 0.08, 0.96, darkMat, 0, 0.13, -0.50, 0, 0, 0, false)
            );
            group.add(tailPivot);
            limbs.tail = tailPivot;
            return;
        }

        if (id === 'cobra') {
            const snakeMat = regMat(new THREE.MeshLambertMaterial({
                color: 0xffffff,
                map: getPatternTexture('cobra_scales', spec.coatColor)
            }));
            const bellyMat = regMat(new THREE.MeshLambertMaterial({ color: 0xd9c698 }));
            const tongueMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
            const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

            // Coiled base body
            const coil1 = makeBox(0.24, 0.14, 0.54, snakeMat, 0, 0.07, 0.0);
            const coil2 = makeBox(0.22, 0.13, 0.42, snakeMat, 0.14, 0.07, -0.28, 0, 0.55);
            const neckRise = makeBox(0.16, 0.58, 0.14, snakeMat, 0, 0.36, 0.24, -0.18);
            // Flared iconic cobra hood
            const hood = makeBox(0.46, 0.40, 0.08, snakeMat, 0, 0.52, 0.22, -0.18);
            const hoodFront = makeBox(0.34, 0.34, 0.04, bellyMat, 0, 0.52, 0.26, -0.18, 0, 0, false);
            group.add(coil1, coil2, neckRise, hood, hoodFront);
            coatMeshes.push(coil1, hood);

            const headPivot = new THREE.Group();
            headPivot.position.set(0, 0.72, 0.28);
            const headBox = makeBox(0.20, 0.12, 0.26, snakeMat, 0, 0, 0.10);
            const tongue = makeBox(0.03, 0.02, 0.18, tongueMat, 0, -0.02, 0.30, 0, 0, 0, false);
            headPivot.add(headBox, tongue);
            addEyes(headPivot, eyeMat, 0.08, 0.04, 0.16, 0.04);
            group.add(headPivot);
            limbs.head = headPivot;

            const tailPivot = new THREE.Group();
            tailPivot.position.set(0.18, 0.07, -0.44);
            tailPivot.add(
                makeBox(0.15, 0.11, 0.46, snakeMat, -0.12, 0, -0.22, 0, -0.45),
                makeBox(0.09, 0.08, 0.38, snakeMat, -0.24, -0.01, -0.58, 0, 0.25)
            );
            group.add(tailPivot);
            limbs.tail = tailPivot;
            return;
        }

        if (id === 'cave_salamander') {
            const skinMat = regMat(new THREE.MeshLambertMaterial({
                color: 0xffffff,
                map: getPatternTexture('salamander_glow', spec.coatColor)
            }));
            const gillMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

            const torso = makeBox(0.28, 0.18, 0.76, skinMat, 0, 0.18, 0);
            group.add(torso);
            coatMeshes.push(torso);

            addQuadrupedLegs(group, limbs, {
                frontX: 0.18, backX: 0.18, frontZ: 0.24, backZ: -0.24,
                hipY: 0.14, legW: 0.08, legH: 0.14, legD: 0.09,
                upperMat: skinMat, lowerMat: skinMat, pawMat: gillMat,
                pawH: 0.04, pawD: 0.12, coatMeshes
            });

            const headPivot = new THREE.Group();
            headPivot.position.set(0, 0.18, 0.40);
            const skull = makeBox(0.26, 0.14, 0.26, skinMat, 0, 0, 0.10);
            // Feathery glowing external gills
            headPivot.add(
                skull,
                makeBox(0.14, 0.04, 0.05, gillMat, 0.18, 0.03, 0.0, 0, 0, 0.35, false),
                makeBox(0.14, 0.04, 0.05, gillMat, -0.18, 0.03, 0.0, 0, 0, -0.35, false),
                makeBox(0.12, 0.04, 0.05, gillMat, 0.17, -0.02, -0.02, 0, 0, -0.2, false),
                makeBox(0.12, 0.04, 0.05, gillMat, -0.17, -0.02, -0.02, 0, 0, 0.2, false)
            );
            addEyes(headPivot, gillMat, 0.09, 0.05, 0.18, 0.04);
            group.add(headPivot);
            limbs.head = headPivot;

            const tailPivot = new THREE.Group();
            tailPivot.position.set(0, 0.16, -0.38);
            tailPivot.add(
                makeBox(0.14, 0.14, 0.56, skinMat, 0, 0, -0.28),
                makeBox(0.04, 0.22, 0.54, gillMat, 0, 0.04, -0.30, 0, 0, 0, false)
            );
            group.add(tailPivot);
            limbs.tail = tailPivot;
            return;
        }

        if (id === 'sea_turtle') {
            const shellMat = regMat(new THREE.MeshLambertMaterial({
                color: 0xffffff,
                map: getPatternTexture('turtle_shell', spec.coatColor)
            }));
            const skinMat = regMat(new THREE.MeshLambertMaterial({ color: 0x6c8754, map: terrainTex || null }));
            const bellyMat = regMat(new THREE.MeshLambertMaterial({ color: 0xd9cfa8 }));

            // Domed shell + plastron
            const shellBase = makeBox(0.74, 0.22, 0.86, shellMat, 0, 0.22, 0);
            const shellDome = makeBox(0.56, 0.16, 0.66, shellMat, 0, 0.38, 0);
            const plastron = makeBox(0.64, 0.08, 0.76, bellyMat, 0, 0.09, 0, 0, 0, 0, false);
            group.add(shellBase, shellDome, plastron);
            coatMeshes.push(shellBase, shellDome);

            // 4 swimming flippers
            const flipSpecs = [
                ['fl',  0.40,  0.26, 0.44, 0.06, 0.20,  0.30],
                ['fr', -0.40,  0.26, 0.44, 0.06, 0.20, -0.30],
                ['bl',  0.30, -0.34, 0.28, 0.05, 0.16,  0.55],
                ['br', -0.30, -0.34, 0.28, 0.05, 0.16, -0.55]
            ];
            for (let i = 0; i < flipSpecs.length; i++) {
                const [k, lx, lz, fw, fh, fd, ry] = flipSpecs[i];
                const p = new THREE.Group();
                p.position.set(lx, 0.14, lz);
                p.add(makeBox(fw, fh, fd, skinMat, (lx > 0 ? fw * 0.4 : -fw * 0.4), -0.02, 0, 0, ry));
                group.add(p);
                limbs[k] = p;
            }

            const headPivot = new THREE.Group();
            headPivot.position.set(0, 0.20, 0.46);
            headPivot.add(makeBox(0.22, 0.18, 0.28, skinMat, 0, 0.02, 0.12));
            addEyes(headPivot, darkMat, 0.10, 0.06, 0.20, 0.042);
            group.add(headPivot);
            limbs.head = headPivot;

            const tailPivot = new THREE.Group();
            tailPivot.position.set(0, 0.14, -0.44);
            tailPivot.add(makeBox(0.10, 0.08, 0.16, skinMat, 0, 0, -0.08));
            group.add(tailPivot);
            limbs.tail = tailPivot;
            return;
        }

        if (id === 'seal') {
            const furMat = regMat(new THREE.MeshLambertMaterial({ color: spec.coatColor, map: terrainTex || null }));
            const bellyMat = regMat(new THREE.MeshLambertMaterial({ color: 0xaab2ba }));

            const torso = makeBox(0.46, 0.36, 0.88, furMat, 0, 0.22, 0.04);
            const rump = makeBox(0.32, 0.26, 0.42, furMat, 0, 0.17, -0.52);
            const belly = makeBox(0.40, 0.10, 0.78, bellyMat, 0, 0.06, 0.04, 0, 0, 0, false);
            group.add(torso, rump, belly);
            coatMeshes.push(torso, rump);

            // Front flippers (fl/fr) + dummy bl/br
            const fl = new THREE.Group(); fl.position.set(0.24, 0.12, 0.22);
            fl.add(makeBox(0.30, 0.06, 0.18, darkMat, 0.14, -0.02, -0.04, 0, 0.35));
            const fr = new THREE.Group(); fr.position.set(-0.24, 0.12, 0.22);
            fr.add(makeBox(0.30, 0.06, 0.18, darkMat, -0.14, -0.02, -0.04, 0, -0.35));
            group.add(fl, fr);
            limbs.fl = fl; limbs.fr = fr;
            limbs.bl = new THREE.Group(); limbs.br = new THREE.Group();

            const headPivot = new THREE.Group();
            headPivot.position.set(0, 0.34, 0.50);
            headPivot.add(
                makeBox(0.28, 0.24, 0.28, furMat, 0, 0.06, 0.06),
                makeBox(0.16, 0.12, 0.14, bellyMat, 0, 0.01, 0.22),
                makeBox(0.07, 0.05, 0.04, darkMat, 0, 0.04, 0.29, 0, 0, 0, false)
            );
            addEyes(headPivot, darkMat, 0.10, 0.10, 0.18, 0.046);
            group.add(headPivot);
            limbs.head = headPivot;

            // Rear flipper tail
            const tailPivot = new THREE.Group();
            tailPivot.position.set(0, 0.12, -0.72);
            tailPivot.add(
                makeBox(0.14, 0.06, 0.28, darkMat, 0.09, 0, -0.14, 0, 0.24),
                makeBox(0.14, 0.06, 0.28, darkMat, -0.09, 0, -0.14, 0, -0.24)
            );
            group.add(tailPivot);
            limbs.tail = tailPivot;
            return;
        }

        if (id === 'shark') {
            const skinMat = regMat(new THREE.MeshLambertMaterial({ color: spec.coatColor }));
            const bellyMat = regMat(new THREE.MeshLambertMaterial({ color: 0xdbe4ed }));
            const toothMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });

            // Streamlined fusiform body
            const body = makeBox(0.46, 0.42, 1.32, skinMat, 0, 0.36, 0);
            const belly = makeBox(0.42, 0.14, 1.20, bellyMat, 0, 0.16, 0.04, 0, 0, 0, false);
            const dorsalFin = makeBox(0.06, 0.38, 0.32, skinMat, 0, 0.72, -0.02, -0.35);
            group.add(body, belly, dorsalFin);
            coatMeshes.push(body);

            // Pectoral fins on wingL/wingR
            const wL = new THREE.Group(); wL.position.set(0.24, 0.26, 0.24);
            wL.add(makeBox(0.48, 0.06, 0.28, skinMat, 0.22, -0.04, -0.06, 0, 0.35, -0.18));
            const wR = new THREE.Group(); wR.position.set(-0.24, 0.26, 0.24);
            wR.add(makeBox(0.48, 0.06, 0.28, skinMat, -0.22, -0.04, -0.06, 0, -0.35, 0.18));
            group.add(wL, wR);
            limbs.wingL = wL; limbs.wingR = wR;

            // Pointed snout + underslung jaw with teeth
            const headPivot = new THREE.Group();
            headPivot.position.set(0, 0.36, 0.66);
            headPivot.add(
                makeBox(0.36, 0.24, 0.46, skinMat, 0, 0.05, 0.20),
                makeBox(0.26, 0.10, 0.30, bellyMat, 0, -0.10, 0.14),
                makeBox(0.22, 0.05, 0.04, toothMat, 0, -0.05, 0.28, 0, 0, 0, false)
            );
            addEyes(headPivot, darkMat, 0.17, 0.08, 0.16, 0.048);
            group.add(headPivot);
            limbs.head = headPivot;

            // Sweeping crescent caudal tail
            const tailPivot = new THREE.Group();
            tailPivot.position.set(0, 0.36, -0.66);
            tailPivot.add(
                makeBox(0.24, 0.24, 0.50, skinMat, 0, 0, -0.24),
                makeBox(0.06, 0.56, 0.24, skinMat, 0, 0.14, -0.56, -0.45),
                makeBox(0.06, 0.34, 0.20, skinMat, 0, -0.14, -0.54, 0.45)
            );
            group.add(tailPivot);
            limbs.tail = tailPivot;
            return;
        }

        if (id === 'crab') {
            const shellMat = regMat(new THREE.MeshLambertMaterial({ color: spec.coatColor }));
            const clawMat = regMat(new THREE.MeshLambertMaterial({ color: 0xe05834 }));

            const carapace = makeBox(0.62, 0.18, 0.46, shellMat, 0, 0.20, 0);
            group.add(carapace);
            coatMeshes.push(carapace);

            // 8 jointed legs grouped onto fl, fr, bl, br
            const pairs = [
                ['fl',  1,  0.14,  0.02],
                ['fr', -1,  0.14,  0.02],
                ['bl',  1, -0.06, -0.18],
                ['br', -1, -0.06, -0.18]
            ];
            for (let i = 0; i < pairs.length; i++) {
                const [k, side, z1, z2] = pairs[i];
                const p = new THREE.Group();
                p.position.set(side * 0.28, 0.18, (z1 + z2) * 0.5);
                [z1 - (z1 + z2) * 0.5, z2 - (z1 + z2) * 0.5].forEach(dz => {
                    p.add(
                        makeBox(0.22, 0.05, 0.05, shellMat, side * 0.10, 0.02, dz, 0, 0, -side * 0.22),
                        makeBox(0.05, 0.20, 0.05, shellMat, side * 0.20, -0.08, dz, 0, 0, side * 0.14)
                    );
                });
                group.add(p);
                limbs[k] = p;
            }

            // Twin stalked eyes + raised front pincers on head pivot
            const headPivot = new THREE.Group();
            headPivot.position.set(0, 0.24, 0.22);
            [-1, 1].forEach(side => {
                headPivot.add(
                    makeBox(0.04, 0.12, 0.04, shellMat, side * 0.14, 0.08, 0.02),
                    makeBox(0.05, 0.05, 0.05, darkMat, side * 0.14, 0.15, 0.03, 0, 0, 0, false),
                    makeBox(0.14, 0.12, 0.24, clawMat, side * 0.26, 0.0, 0.18, 0, -side * 0.35),
                    makeBox(0.08, 0.08, 0.14, clawMat, side * 0.20, 0.0, 0.32, 0, side * 0.2)
                );
            });
            group.add(headPivot);
            limbs.head = headPivot;
            return;
        }

        // ARACHNIDS: cave_spider & scorpion
        const isSpider = id === 'cave_spider';
        const chitinMat = regMat(new THREE.MeshLambertMaterial({ color: spec.coatColor }));
        const accentMat = new THREE.MeshBasicMaterial({ color: isSpider ? 0xef4444 : 0xd97706 });

        if (isSpider) {
            const thorax = makeBox(0.36, 0.24, 0.36, chitinMat, 0, 0.34, 0.16);
            const abdomen = makeBox(0.52, 0.42, 0.58, chitinMat, 0, 0.42, -0.30);
            const marking = makeBox(0.18, 0.05, 0.24, accentMat, 0, 0.64, -0.30, 0, 0, 0, false);
            group.add(thorax, abdomen, marking);
            coatMeshes.push(thorax, abdomen);

            // 8 tall arched jointed legs grouped onto fl, fr, bl, br
            const legGroups = [
                ['fl',  1, [0.26, 0.12]],
                ['fr', -1, [0.26, 0.12]],
                ['bl',  1, [-0.02, -0.16]],
                ['br', -1, [-0.02, -0.16]]
            ];
            for (let i = 0; i < legGroups.length; i++) {
                const [k, side, zs] = legGroups[i];
                const p = new THREE.Group();
                p.position.set(side * 0.18, 0.34, (zs[0] + zs[1]) * 0.5);
                for (let j = 0; j < zs.length; j++) {
                    const dz = zs[j] - (zs[0] + zs[1]) * 0.5;
                    p.add(
                        makeBox(0.36, 0.06, 0.06, chitinMat, side * 0.18, 0.14, dz, 0, 0, side * 0.65),
                        makeBox(0.06, 0.52, 0.06, chitinMat, side * 0.42, -0.08, dz, 0, 0, side * 0.28)
                    );
                }
                group.add(p);
                limbs[k] = p;
            }

            const headPivot = new THREE.Group();
            headPivot.position.set(0, 0.34, 0.34);
            // Cluster of 6 glowing crimson eyes + twin fangs
            [-0.10, -0.04, 0.04, 0.10].forEach(ex => {
                headPivot.add(makeBox(0.036, 0.036, 0.036, accentMat, ex, 0.05, 0.04, 0, 0, 0, false));
            });
            headPivot.add(
                makeBox(0.03, 0.03, 0.03, accentMat, -0.06, 0.10, 0.03, 0, 0, 0, false),
                makeBox(0.03, 0.03, 0.03, accentMat,  0.06, 0.10, 0.03, 0, 0, 0, false),
                makeBox(0.05, 0.14, 0.05, darkMat,  0.07, -0.08, 0.08, 0.3),
                makeBox(0.05, 0.14, 0.05, darkMat, -0.07, -0.08, 0.08, 0.3)
            );
            group.add(headPivot);
            limbs.head = headPivot;
            return;
        }

        // SCORPION (armored body, 8 legs, raised pincers, overhead curving stinger tail)
        const body = makeBox(0.38, 0.18, 0.66, chitinMat, 0, 0.22, 0);
        group.add(body);
        coatMeshes.push(body);

        const sLegGroups = [
            ['fl',  1, [0.22, 0.08]],
            ['fr', -1, [0.22, 0.08]],
            ['bl',  1, [-0.08, -0.22]],
            ['br', -1, [-0.08, -0.22]]
        ];
        for (let i = 0; i < sLegGroups.length; i++) {
            const [k, side, zs] = sLegGroups[i];
            const p = new THREE.Group();
            p.position.set(side * 0.18, 0.20, (zs[0] + zs[1]) * 0.5);
            for (let j = 0; j < zs.length; j++) {
                const dz = zs[j] - (zs[0] + zs[1]) * 0.5;
                p.add(
                    makeBox(0.24, 0.05, 0.05, chitinMat, side * 0.12, 0.02, dz, 0, 0, -side * 0.18),
                    makeBox(0.05, 0.22, 0.05, chitinMat, side * 0.24, -0.10, dz, 0, 0, side * 0.18)
                );
            }
            group.add(p);
            limbs[k] = p;
        }

        // Raised pincers on head pivot
        const headPivot = new THREE.Group();
        headPivot.position.set(0, 0.22, 0.34);
        [-1, 1].forEach(side => {
            headPivot.add(
                makeBox(0.08, 0.08, 0.30, chitinMat, side * 0.22, 0.04, 0.14, 0, -side * 0.32),
                makeBox(0.14, 0.12, 0.22, chitinMat, side * 0.26, 0.06, 0.34, 0, side * 0.28),
                makeBox(0.05, 0.08, 0.14, accentMat, side * 0.22, 0.06, 0.46, 0, side * 0.45)
            );
        });
        addEyes(headPivot, accentMat, 0.07, 0.07, 0.04, 0.032);
        group.add(headPivot);
        limbs.head = headPivot;

        // Segmented overhead-curving stinger tail
        const tailPivot = new THREE.Group();
        tailPivot.position.set(0, 0.26, -0.32);
        tailPivot.add(
            makeBox(0.16, 0.12, 0.22, chitinMat, 0, 0.08, -0.10, 0.55),
            makeBox(0.13, 0.24, 0.12, chitinMat, 0, 0.26, -0.18, 0.15),
            makeBox(0.11, 0.24, 0.11, chitinMat, 0, 0.48, -0.12, -0.55),
            makeBox(0.10, 0.10, 0.22, chitinMat, 0, 0.60, 0.04, 0.25),
            makeBox(0.06, 0.12, 0.06, accentMat, 0, 0.54, 0.18, 0.85, 0, 0, false)
        );
        group.add(tailPivot);
        limbs.tail = tailPivot;
    }

    // ============================================================================
    // ARCHETYPE 6: BIRDS & BATS
    // (chicken, ostrich, heron, vulture, owl, macaw, eagle, cave_bat)
    // ============================================================================
    function buildBirdBat(ctx) {
        const { id, spec, group, limbs, coatMeshes, regMat, terrainTex } = ctx;
        const darkMat = new THREE.MeshLambertMaterial({ color: 0x1a1716 });
        const beakMat = new THREE.MeshLambertMaterial({ color: id === 'heron' || id === 'eagle' || id === 'chicken' ? 0xeab308 : 0x4b4642 });
        const eyeMat = new THREE.MeshBasicMaterial({ color: id === 'owl' || id === 'eagle' ? 0xfbbf24 : (id === 'cave_bat' ? 0xef4444 : 0x111111) });

        // CAVE BAT
        if (id === 'cave_bat') {
            const batMat = regMat(new THREE.MeshLambertMaterial({ color: spec.coatColor }));
            const wingMat = regMat(new THREE.MeshLambertMaterial({ color: 0x3b3138 }));

            const body = makeBox(0.20, 0.22, 0.30, batMat, 0, 0.42, 0);
            group.add(body);
            coatMeshes.push(body);

            const wL = new THREE.Group(); wL.position.set(0.10, 0.46, 0.02);
            wL.add(
                makeBox(0.42, 0.03, 0.26, wingMat, 0.21, 0, -0.02),
                makeBox(0.30, 0.03, 0.18, wingMat, 0.52, -0.02, -0.06, 0, 0, -0.22)
            );
            const wR = new THREE.Group(); wR.position.set(-0.10, 0.46, 0.02);
            wR.add(
                makeBox(0.42, 0.03, 0.26, wingMat, -0.21, 0, -0.02),
                makeBox(0.30, 0.03, 0.18, wingMat, -0.52, -0.02, -0.06, 0, 0, 0.22)
            );
            group.add(wL, wR);
            limbs.wingL = wL; limbs.wingR = wR;

            const headPivot = new THREE.Group();
            headPivot.position.set(0, 0.46, 0.18);
            headPivot.add(
                makeBox(0.16, 0.15, 0.16, batMat, 0, 0, 0.04),
                makeBox(0.05, 0.14, 0.04, batMat, 0.06, 0.12, 0.02, 0, 0, -0.2),
                makeBox(0.05, 0.14, 0.04, batMat, -0.06, 0.12, 0.02, 0, 0, 0.2)
            );
            addEyes(headPivot, eyeMat, 0.05, 0.03, 0.12, 0.032);
            group.add(headPivot);
            limbs.head = headPivot;
            return;
        }

        // TALL WADING / RUNNING BIRDS: ostrich & heron
        if (id === 'ostrich' || id === 'heron') {
            const isOstrich = id === 'ostrich';
            const bodyMat = regMat(new THREE.MeshLambertMaterial({ color: spec.coatColor, map: terrainTex || null }));
            const neckMat = regMat(new THREE.MeshLambertMaterial({ color: isOstrich ? 0xd9a896 : 0xe2e8f0 }));
            const plumeMat = regMat(new THREE.MeshLambertMaterial({ color: isOstrich ? 0xf1f5f9 : 0x475569 }));

            const legH = isOstrich ? 0.92 : 0.72;
            const bodyY = legH + 0.18;
            const torso = makeBox(isOstrich ? 0.48 : 0.28, isOstrich ? 0.44 : 0.26, isOstrich ? 0.68 : 0.56, bodyMat, 0, bodyY, 0);
            group.add(torso);
            coatMeshes.push(torso);

            addBipedLegs(group, limbs, {
                legX: isOstrich ? 0.14 : 0.09, legZ: 0, hipY: legH,
                legW: isOstrich ? 0.08 : 0.045, legH: legH, legD: isOstrich ? 0.09 : 0.05,
                legMat: neckMat, footMat: darkMat, footW: isOstrich ? 0.14 : 0.10, footD: 0.20
            });

            // Articulated wings
            const wL = new THREE.Group(); wL.position.set(isOstrich ? 0.25 : 0.15, bodyY + 0.04, 0);
            wL.add(makeBox(isOstrich ? 0.10 : 0.42, isOstrich ? 0.30 : 0.05, 0.48, plumeMat, isOstrich ? 0.05 : 0.21, -0.02, -0.04));
            const wR = new THREE.Group(); wR.position.set(isOstrich ? -0.25 : -0.15, bodyY + 0.04, 0);
            wR.add(makeBox(isOstrich ? 0.10 : 0.42, isOstrich ? 0.30 : 0.05, 0.48, plumeMat, isOstrich ? -0.05 : -0.21, -0.02, -0.04));
            group.add(wL, wR);
            limbs.wingL = wL; limbs.wingR = wR;

            // Long vertical/S-curved neck
            const neckH = isOstrich ? 0.78 : 0.54;
            const neck = makeBox(0.10, neckH, 0.10, neckMat, 0, bodyY + 0.16 + neckH * 0.45, 0.30, 0.12);
            group.add(neck);

            const headPivot = new THREE.Group();
            headPivot.position.set(0, bodyY + 0.16 + neckH * 0.92, 0.34);
            headPivot.add(
                makeBox(0.14, 0.13, 0.18, neckMat, 0, 0.02, 0.04),
                makeBox(0.06, 0.05, isOstrich ? 0.16 : 0.30, beakMat, 0, 0.0, isOstrich ? 0.18 : 0.26)
            );
            if (!isOstrich) {
                // Heron head crest plume
                headPivot.add(makeBox(0.04, 0.05, 0.20, darkMat, 0, 0.07, -0.08, 0.15, 0, 0, false));
            }
            addEyes(headPivot, eyeMat, 0.07, 0.04, 0.09, 0.032);
            group.add(headPivot);
            limbs.head = headPivot;

            const tailPivot = new THREE.Group();
            tailPivot.position.set(0, bodyY + 0.06, -0.34);
            tailPivot.add(makeBox(0.24, 0.20, 0.24, plumeMat, 0, 0, -0.12, -0.25));
            group.add(tailPivot);
            limbs.tail = tailPivot;
            return;
        }

        // GROUND FOWL (chicken) & FLYING RAPTORS/PARROTS (eagle, vulture, owl, macaw)
        const isChicken = id === 'chicken';
        const isMacaw = id === 'macaw';
        const isOwl = id === 'owl';
        const isEagle = id === 'eagle';
        const isVulture = id === 'vulture';

        let bodyMap = terrainTex || null;
        let bodyCol = spec.coatColor;
        if (isMacaw) { bodyMap = getPatternTexture('macaw_plumage', 0xd92626); bodyCol = 0xffffff; }
        else if (isOwl) { bodyMap = getPatternTexture('owl_feathers', spec.coatColor); bodyCol = 0xffffff; }
        else if (isEagle) { bodyMap = getPatternTexture('eagle_feathers', spec.coatColor); bodyCol = 0xffffff; }

        const bodyMat = regMat(new THREE.MeshLambertMaterial({ color: bodyCol, map: bodyMap }));
        const headMat = regMat(new THREE.MeshLambertMaterial({
            color: isVulture ? 0xb84a42 : (isEagle ? 0x6b4c2e : (isMacaw ? 0xd92626 : spec.coatColor))
        }));
        const wingMat = regMat(new THREE.MeshLambertMaterial({
            color: isMacaw ? 0x1d4ed8 : (isChicken ? 0xb57c3a : bodyCol),
            map: isOwl || isEagle ? bodyMap : null
        }));

        const bodyY = isChicken ? 0.34 : 0.42;
        const torso = makeBox(isChicken ? 0.28 : 0.30, isOwl ? 0.40 : 0.26, isChicken ? 0.40 : 0.50, bodyMat, 0, bodyY, 0, isOwl ? -0.35 : 0);
        group.add(torso);
        coatMeshes.push(torso);

        if (isChicken) {
            addBipedLegs(group, limbs, {
                legX: 0.08, legZ: 0, hipY: 0.22,
                legW: 0.04, legH: 0.22, legD: 0.04,
                legMat: beakMat, footMat: beakMat, footW: 0.09, footD: 0.12
            });
        } else {
            // Perched talons
            group.add(
                makeBox(0.05, 0.16, 0.06, beakMat, 0.08, 0.18, 0.02),
                makeBox(0.05, 0.16, 0.06, beakMat, -0.08, 0.18, 0.02)
            );
        }

        // Articulated wings (wide wingspan for raptors/macaw, tucked for chicken)
        const wSpan = isChicken ? 0.18 : (isEagle || isVulture ? 0.78 : (isMacaw ? 0.56 : 0.58));
        const wL = new THREE.Group(); wL.position.set(0.15, bodyY + 0.05, 0.02);
        wL.add(makeBox(wSpan, 0.05, 0.28, wingMat, wSpan * 0.5, 0, -0.02));
        const wR = new THREE.Group(); wR.position.set(-0.15, bodyY + 0.05, 0.02);
        wR.add(makeBox(wSpan, 0.05, 0.28, wingMat, -wSpan * 0.5, 0, -0.02));
        group.add(wL, wR);
        limbs.wingL = wL; limbs.wingR = wR;

        // Head pivot + beak + species crest/tufts
        const headPivot = new THREE.Group();
        headPivot.position.set(0, bodyY + (isOwl ? 0.22 : 0.12), isOwl ? 0.14 : 0.26);
        headPivot.add(
            makeBox(isOwl ? 0.24 : 0.18, isOwl ? 0.22 : 0.18, 0.20, headMat, 0, 0.02, 0.04),
            makeBox(0.07, 0.07, isChicken ? 0.10 : 0.14, beakMat, 0, -0.01, 0.18, 0.28)
        );
        if (isChicken) {
            const combMat = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
            headPivot.add(
                makeBox(0.04, 0.10, 0.12, combMat, 0, 0.14, 0.04, 0, 0, 0, false),
                makeBox(0.04, 0.07, 0.05, combMat, 0, -0.07, 0.14, 0, 0, 0, false)
            );
        } else if (isOwl) {
            // Horned owl ear tufts + pale facial disc
            headPivot.add(
                makeBox(0.05, 0.10, 0.04, darkMat, 0.10, 0.14, 0.04, 0, 0, -0.3),
                makeBox(0.05, 0.10, 0.04, darkMat, -0.10, 0.14, 0.04, 0, 0, 0.3)
            );
        } else if (isVulture) {
            const ruffMat = new THREE.MeshLambertMaterial({ color: 0xe5e1d8 });
            headPivot.add(makeBox(0.24, 0.10, 0.22, ruffMat, 0, -0.09, -0.02));
        }
        addEyes(headPivot, eyeMat, isOwl ? 0.065 : 0.08, 0.04, isOwl ? 0.14 : 0.11, isOwl ? 0.052 : 0.036);
        group.add(headPivot);
        limbs.head = headPivot;

        // Tail feathers (extra-long vibrant tail for Macaw)
        const tailPivot = new THREE.Group();
        tailPivot.position.set(0, bodyY - 0.02, -0.24);
        const tLen = isMacaw ? 0.56 : 0.30;
        tailPivot.add(makeBox(0.18, 0.05, tLen, wingMat, 0, -0.04, -tLen * 0.5, -0.22));
        group.add(tailPivot);
        limbs.tail = tailPivot;
    }

    // ============================================================================
    // ARCHETYPE ROUTER & PUBLIC BUILDER
    // ============================================================================
    const BIG_CATS = new Set(['lion', 'tiger', 'leopard', 'cheetah', 'panther', 'snow_leopard', 'lynx']);
    const MEGAFAUNA = new Set(['elephant', 'bison', 'cape_buffalo', 'yak', 'musk_ox', 'cow', 'camel']);
    const UNGULATES = new Set(['stag', 'moose', 'reindeer', 'giraffe', 'gazelle', 'mountain_goat', 'bighorn_sheep', 'wild_horse', 'tapir', 'wild_boar']);
    const CANID_BEAR_SMALL = new Set(['wolf', 'arctic_wolf', 'hyena', 'red_fox', 'fennec_fox', 'bear', 'polar_bear', 'badger', 'beaver', 'hare', 'monkey']);
    const REPTILE_AQUATIC_ARACHNID = new Set(['crocodile', 'cobra', 'cave_salamander', 'sea_turtle', 'seal', 'crab', 'shark', 'cave_spider', 'scorpion']);
    const BIRDS_BATS = new Set(['chicken', 'ostrich', 'heron', 'vulture', 'owl', 'macaw', 'eagle', 'cave_bat']);

    const V7_AQUATIC = new Set(['brook_trout', 'river_salmon', 'northern_pike', 'river_otter']);
    const V8_AQUATIC = new Set([
        'clownfish', 'blue_tang', 'parrotfish', 'lionfish', 'seahorse',
        'manta_ray', 'dolphin', 'orca', 'hammerhead_shark', 'anglerfish',
        'giant_squid', 'jellyfish', 'octopus', 'walrus', 'narwhal',
        'koi_carp', 'catfish', 'snapping_turtle', 'penguin', 'frog', 'duck'
    ]);

    function buildArticulatedAnimalMesh(speciesId, rank, tex, isWinter) {
        const spec = FAUNA_SPECIES[speciesId] || FAUNA_SPECIES.stag;
        if (V8_AQUATIC.has(spec.id) && typeof window.AE.buildV8AquaticMesh === 'function') {
            const built = window.AE.buildV8AquaticMesh(spec.id, tex || {});
            let finalScale = spec.scale || 1.0;
            if (rank === 'Alpha' || rank === 'Apex' || rank === 'Lead Stag') {
                finalScale *= 1.08;
            }
            built.group.scale.setScalar(finalScale);
            built.spec = spec;
            return built;
        }
        if (V7_AQUATIC.has(spec.id) && typeof window.AE.buildAquaticMesh === 'function') {
            const built = window.AE.buildAquaticMesh(spec.id, tex || {});
            let finalScale = spec.scale || 1.0;
            if (rank === 'Alpha' || rank === 'Apex' || rank === 'Lead Stag') {
                finalScale *= 1.08;
            }
            built.group.scale.setScalar(finalScale);
            built.spec = spec;
            return built;
        }
        const group = new THREE.Group();
        const limbs = {};
        const coatMeshes = [];
        const flashMats = [];
        const regMat = (m) => { flashMats.push(m); return m; };
        const MT = window.AE && window.AE.MT;
        let terrainTex = null;
        if (MT) {
            const sid = spec.id;
            if (sid === 'elephant') terrainTex = MT.hideTex(0xffffff, 'elephant');
            else if (sid === 'bighorn_sheep' || sid === 'mountain_goat') terrainTex = MT.furTex(0xffffff, null, 'wool');
            else if (sid === 'bear' || sid === 'polar_bear' || sid === 'yak' || sid === 'musk_ox' || sid === 'bison' || sid === 'wild_boar') terrainTex = MT.furTex(0xffffff, null, 'shaggy');
            else if (BIRDS_BATS.has(sid) && sid !== 'cave_bat') terrainTex = MT.feathersTex(0xffffff, null, 'plumage');
            else if (sid === 'shark' || sid === 'seal') terrainTex = MT.marineSkinTex(0xffffff, 0xe2e8f0);
            else if (sid === 'cave_spider' || sid === 'scorpion' || sid === 'crab') terrainTex = MT.scalesTex(0xffffff, 0xc8c8c8, 'chitin');
            else if (sid === 'crocodile' || sid === 'cobra' || sid === 'sea_turtle') terrainTex = MT.scalesTex(0xffffff, null, 'reptile');
            else terrainTex = MT.furTex(0xffffff, null, 'short');
        } else {
            terrainTex = (tex && tex.terrain) ? tex.terrain : null;
        }

        const ctx = {
            id: spec.id,
            spec,
            rank: rank || '',
            tex: tex || {},
            terrainTex,
            isWinter: !!isWinter,
            group,
            limbs,
            coatMeshes,
            flashMats,
            regMat
        };

        if (BIG_CATS.has(spec.id)) {
            buildBigCat(ctx);
        } else if (MEGAFAUNA.has(spec.id)) {
            buildMegafauna(ctx);
        } else if (UNGULATES.has(spec.id)) {
            buildUngulate(ctx);
        } else if (CANID_BEAR_SMALL.has(spec.id)) {
            buildCanidBearSmall(ctx);
        } else if (REPTILE_AQUATIC_ARACHNID.has(spec.id)) {
            buildReptileAquaticArachnid(ctx);
        } else if (BIRDS_BATS.has(spec.id)) {
            buildBirdBat(ctx);
        } else {
            buildUngulate(ctx);
        }

        // Apply species scale (with slight Alpha/Apex/Lead bonus)
        let finalScale = spec.scale || 1.0;
        if (rank === 'Alpha' || rank === 'Apex' || rank === 'Lead Stag') {
            finalScale *= 1.08;
        }
        group.scale.setScalar(finalScale);

        return { group, limbs, coatMeshes, flashMats, spec };
    }

    const FAUNA_CATALOG = FAUNA_SPECIES;
    Object.assign(window.AE, { FAUNA_SPECIES, FAUNA_CATALOG, BIOME_FAUNA_MAP, buildArticulatedAnimalMesh });
})();
