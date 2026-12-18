// Module: src/entities/wildlife.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v2.1 — Natural Sparse Wildlife Ecosystem, Strict Aquatic/Land
// Boundaries (No Sharks on Land!), Wind-Driven Bird Flight & Upgraded AI/Anim
// ============================================================================

const { BIOMES, SEASONS, WEATHER_TYPES, CHUNK_SIZE, UNLOAD_CHUNK_RADIUS, WATER_Y, getColumnSurfaceY, getVoxel, isLiquidBlock } = window.AE;
const { FAUNA_SPECIES, BIOME_FAUNA_MAP, buildArticulatedAnimalMesh } = window.AE;
const { soundEngine } = window.AE;
const { disposeObject3D } = window.AE;

const _windVec = new THREE.Vector2();
const _toOther = new THREE.Vector2();
const _toTgt   = new THREE.Vector3();
const _away    = new THREE.Vector3();
const _motePos = new THREE.Vector3();

const STRICT_AQUATIC = new Set([
    'shark', 'sea_turtle', 'brook_trout', 'river_salmon', 'northern_pike',
    'clownfish', 'blue_tang', 'parrotfish', 'lionfish', 'seahorse',
    'manta_ray', 'dolphin', 'orca', 'hammerhead_shark', 'anglerfish',
    'giant_squid', 'jellyfish', 'octopus', 'narwhal', 'koi_carp', 'catfish'
]);
const AMPHIBIOUS_SPECIES = new Set([
    'crocodile', 'hippo', 'otter', 'river_otter', 'seal', 'walrus',
    'penguin', 'flamingo', 'duck', 'frog', 'beaver', 'snapping_turtle', 'crab'
]);
const DEFENSIVE_GIANTS = new Set(['elephant', 'bison', 'buffalo', 'rhino', 'hippo', 'moose', 'yak', 'boar', 'walrus', 'orca']);
const HEAVY_HIDE_SPECIES = new Set(['bear', 'grizzly', 'polar_bear', 'boar', 'bison', 'buffalo', 'rhino', 'hippo', 'elephant', 'walrus']);
const DEEP_WATER_BIOMES = new Set([
    BIOMES.ABYSSAL_TRENCH, BIOMES.DEEP_OCEAN, BIOMES.OCEAN, BIOMES.POLAR_SEA,
    BIOMES.KELP_FOREST, BIOMES.CORAL_REEF, BIOMES.SEAGRASS_MEADOW,
    BIOMES.ALPINE_LAKE, BIOMES.DEEP_WATER, BIOMES.RIVER, BIOMES.LILY_POND,
    BIOMES.BAYOU_POOL, BIOMES.OASIS_POOL, BIOMES.THERMAL_SPRING, BIOMES.SHALLOW_WATER
]);
const MAX_ACTIVE_AQUATIC = 18;

let flankCounter = 0;

function getMovementMode(speciesId, spec) {
    if (spec && spec.flying) return 'flying';
    if (STRICT_AQUATIC.has(speciesId)) return 'aquatic';
    if (AMPHIBIOUS_SPECIES.has(speciesId) || (spec && spec.aquatic)) return 'amphibious';
    return 'ground';
}

function pickSpeciesForBiome(biomeId, preferPredator = null, isDeepWater = false) {
    const pool = (BIOME_FAUNA_MAP && BIOME_FAUNA_MAP[biomeId]) || (BIOME_FAUNA_MAP && BIOME_FAUNA_MAP.MEADOW) || ['stag', 'hare', 'wolf'];
    let candidates = pool.filter(id => FAUNA_SPECIES && FAUNA_SPECIES[id]);
    if (candidates.length === 0) candidates = ['stag', 'wolf', 'hare'];

    // Never spawn strictly aquatic species on land/shallows, and never spawn land animals in deep ocean!
    if (isDeepWater) {
        const aq = candidates.filter(id => STRICT_AQUATIC.has(id) || AMPHIBIOUS_SPECIES.has(id) || FAUNA_SPECIES[id].aquatic);
        if (aq.length > 0) candidates = aq;
        else return null;
    } else {
        candidates = candidates.filter(id => !STRICT_AQUATIC.has(id));
        if (candidates.length === 0) return null;
    }

    if (preferPredator === true) {
        const preds = candidates.filter(id => FAUNA_SPECIES[id].diet === 'carnivore');
        if (preds.length > 0) candidates = preds;
    } else if (preferPredator === false) {
        const herbs = candidates.filter(id => FAUNA_SPECIES[id].diet !== 'carnivore');
        if (herbs.length > 0) candidates = herbs;
    }
    // Modest weight boost for pastoral & small-game species (cows, rabbits/hares, sheep, chickens) so meadows feel alive
    const FARM_RE = /chicken|pheasant|grouse|quail|sheep|ram|cow|aurochs|bison|buffalo|hare|rabbit/;
    const HERD_RE = /goat|ibex|yak|deer|stag|doe|elk|reindeer|caribou|gazelle/;
    const weighted = [];
    for (let i = 0; i < candidates.length; i++) {
        weighted.push(candidates[i]);
        if (FARM_RE.test(candidates[i])) {
            weighted.push(candidates[i], candidates[i]); // 3x relative chance in native biome
        } else if (HERD_RE.test(candidates[i])) {
            weighted.push(candidates[i]); // 2x relative chance
        }
    }
    return weighted[Math.floor(Math.random() * weighted.length)];
}

const MAX_ACTIVE_WILDLIFE = 22;
const MIN_WILDLIFE_GROUP_SPACING = 22;
const MIN_SPAWN_INTERVAL_MS = 4200;
const PLAYER_NEARBY_RADIUS = 42;
const MAX_NEARBY_PLAYER_ANIMALS = 6;

function isAreaCrowded(wx, wz, world, minSpacing = MIN_WILDLIFE_GROUP_SPACING) {
    for (let i = 0; i < world.animals.length; i++) {
        const a = world.animals[i];
        if (a.hp > 0 && Math.hypot(a.pos.x - wx, a.pos.z - wz) < minSpacing) return true;
    }
    return false;
}

function countAnimalsNear(wx, wz, world, radius) {
    let count = 0;
    for (let i = 0; i < world.animals.length; i++) {
        const a = world.animals[i];
        if (a.hp > 0 && Math.hypot(a.pos.x - wx, a.pos.z - wz) < radius) count++;
    }
    return count;
}

function rollRealisticGroupSize(spec, isPred, isInitial = false) {
    const basePack = spec ? (spec.packSize || 1) : 1;
    if (basePack <= 1) return 1;
    if (isInitial) {
        // Keep initial wilderness sightings calm: solitary or a quiet pair
        return Math.random() < 0.55 ? 1 : 2;
    }
    if (isPred) {
        // Predators mostly roam alone or in pairs rather than crowded packs
        return Math.random() < 0.55 ? 1 : 2;
    }
    if (basePack === 2) {
        return Math.random() < 0.5 ? 1 : 2;
    }
    const r = Math.random();
    if (r < 0.35) return 1;
    if (r < 0.80) return 2;
    return 3;
}

function spawnSpeciesGroup(speciesId, wx, wz, world, engine, getTileAt, isInitial = false, ignoreLandCap = false) {
    if (!speciesId || (!ignoreLandCap && world.animals.length >= MAX_ACTIVE_WILDLIFE)) return null;
    const spec = (FAUNA_SPECIES && FAUNA_SPECIES[speciesId]) || null;
    const isPred = Boolean(spec && spec.diet === 'carnivore');
    const packSize = rollRealisticGroupSize(spec, isPred, isInitial);
    const gid = packSize > 1 ? `${isPred ? 'Pack' : 'Herd'}-${Math.floor(Math.random() * 90 + 10)}` : 'Solitary';
    const leaderRank = packSize > 1 ? (isPred ? 'Alpha' : 'Lead') : (isPred ? 'Apex' : 'Forager');
    const leader = createAnimal(speciesId, leaderRank, gid, wx, wz, null, world, engine, getTileAt);

    const extra = Math.min(2, Math.max(0, packSize - 1));
    for (let i = 0; i < extra && (ignoreLandCap || world.animals.length < MAX_ACTIVE_WILDLIFE); i++) {
        const ang = (i / Math.max(1, extra)) * Math.PI * 2 + Math.random() * 0.5;
        const r = 2.0 + Math.random() * 1.8;
        const nx = wx + Math.cos(ang) * r;
        const nz = wz + Math.sin(ang) * r;
        const nt = getTileAt(nx, nz);
        if (!nt) continue;
        if (leader.movement === 'aquatic' && !nt.biome.liquid) continue;
        if (leader.movement === 'ground' && nt.biome.liquid) continue;
        createAnimal(speciesId, isPred ? 'Beta' : 'Herd', gid, nx, nz, leader, world, engine, getTileAt);
    }
    return leader;
}

function spawnWildlifeNear(centerX, centerZ, isInitial, world, engine, playerPos, getTileAt, isWalkable) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const spawnNearbyAquatic = (maxCount = 2) => {
        let aquaticCount = 0;
        for (let i = 0; i < world.animals.length; i++) {
            if (world.animals[i].hp > 0 && (world.animals[i].movement === 'aquatic' || STRICT_AQUATIC.has(world.animals[i].species))) aquaticCount++;
        }
        if (aquaticCount >= MAX_ACTIVE_AQUATIC) return;
        let spawnedAq = 0;
        for (let attempt = 0; attempt < 36 && spawnedAq < maxCount && aquaticCount < MAX_ACTIVE_AQUATIC; attempt++) {
            const wx = Math.floor(playerPos.x + (Math.random() - 0.5) * 64);
            const wz = Math.floor(playerPos.z + (Math.random() - 0.5) * 64);
            const dist = Math.hypot(wx + 0.5 - playerPos.x, wz + 0.5 - playerPos.z);
            if (dist < 6 || dist > 48) continue;
            if (isAreaCrowded(wx + 0.5, wz + 0.5, world, 10)) continue;
            const t = getTileAt(wx, wz);
            if (!t || !t.biome || !t.biome.liquid) continue;
            const sp = pickSpeciesForBiome(t.biome.id, null, true);
            if (sp) {
                const beforeLen = world.animals.length;
                const res = spawnSpeciesGroup(sp, wx + 0.5, wz + 0.5, world, engine, getTileAt, isInitial, true);
                if (res) {
                    spawnedAq++;
                    aquaticCount += Math.max(1, world.animals.length - beforeLen);
                }
            }
        }
    };

    if (!isInitial && !world.isUnderground && (!world._lastWildlifeSpawnAt || (now - world._lastWildlifeSpawnAt) >= MIN_SPAWN_INTERVAL_MS)) {
        spawnNearbyAquatic(1);
    }

    if (world.animals.length >= MAX_ACTIVE_WILDLIFE) return;

    const findSpot = (minDist, allowWater = false, spread = 24, spacing = MIN_WILDLIFE_GROUP_SPACING) => {
        for (let i = 0; i < 42; i++) {
            const wx = Math.floor(centerX + (Math.random() - 0.5) * spread);
            const wz = Math.floor(centerZ + (Math.random() - 0.5) * spread);
            if (Math.hypot(wx + 0.5 - playerPos.x, wz + 0.5 - playerPos.z) < minDist) continue;
            if (isAreaCrowded(wx + 0.5, wz + 0.5, world, spacing)) continue;
            const t = getTileAt(wx, wz);
            if (!t) continue;
            if (allowWater && DEEP_WATER_BIOMES.has(t.biome)) return t;
            if (!t.biome.liquid && isWalkable(t)) return t;
        }
        return null;
    };

    if (isInitial) {
        // Lively but grounded wilderness start: 2-3 peaceful grazing herds/flocks + nearby water life
        for (let sIdx = 0; sIdx < 3; sIdx++) {
            const spot = findSpot(20 + sIdx * 10, false, 70, 18);
            if (spot) {
                const sp = pickSpeciesForBiome(spot.biome.id, false, false);
                if (sp) spawnSpeciesGroup(sp, spot.wx + 0.5, spot.wz + 0.5, world, engine, getTileAt, true);
            }
        }
        spawnNearbyAquatic(3);
        world._lastWildlifeSpawnAt = now;
        if (world.birds.length === 0) {
            spawnAmbientEagle(playerPos.x + 24, playerPos.z + 20, world, engine);
        }
        return;
    }

    // Pace wilderness spawns so chunk streaming and traveling never flood the landscape
    if (world._lastWildlifeSpawnAt && (now - world._lastWildlifeSpawnAt) < MIN_SPAWN_INTERVAL_MS) return;



    // Never crowd the player's immediate surroundings from multiple directions
    if (countAnimalsNear(playerPos.x, playerPos.z, world, PLAYER_NEARBY_RADIUS) >= MAX_NEARBY_PLAYER_ANIMALS) return;

    // Underground cave fauna spawning (cave_bat) — sparse & atmospheric
    if (world.isUnderground) {
        if (Math.random() < 0.12) {
            const caveSp = pickSpeciesForBiome('CAVE', null, false);
            if (caveSp) {
                const cx = playerPos.x + (Math.random() - 0.5) * 26;
                const cz = playerPos.z + (Math.random() - 0.5) * 26;
                if (Math.hypot(cx - playerPos.x, cz - playerPos.z) >= 12 && !isAreaCrowded(cx, cz, world, 24)) {
                    const a = createAnimal(caveSp, 'Cavern', 'Solitary', cx, cz, null, world, engine, getTileAt);
                    a.pos.y = Math.max(4, playerPos.y + 1.8);
                    a.mesh.position.y = a.pos.y;
                    world._lastWildlifeSpawnAt = now;
                }
            }
        }
        return;
    }

    const spot = findSpot(36, true, 24, MIN_WILDLIFE_GROUP_SPACING);
    if (!spot) return;
    const isWaterSpot = DEEP_WATER_BIOMES.has(spot.biome);
    const wantPred = Math.random() < 0.16;
    const speciesId = pickSpeciesForBiome(spot.biome.id, wantPred, isWaterSpot);
    if (speciesId) {
        const spawned = spawnSpeciesGroup(speciesId, spot.wx + 0.5, spot.wz + 0.5, world, engine, getTileAt, false);
        if (spawned) world._lastWildlifeSpawnAt = now;
    }
}

function spawnAmbientEagle(wx, wz, world, engine) {
    const MT = window.AE && window.AE.MT;
    const group = new THREE.Group();
    const bodyMat = MT ? MT.mat('feathers', 0x3f2a1d, { accent: 0x624432, style: 'plumage' }) : new THREE.MeshLambertMaterial({ color: 0x3b281c });
    const headMat = MT ? MT.mat('feathers', 0xf0ede6, { style: 'down' }) : new THREE.MeshLambertMaterial({ color: 0xf0ede6 });
    const wingMat = MT ? MT.mat('feathers', 0x2f1f14, { accent: 0x5c3e2a, style: 'wing' }) : bodyMat;
    const beakMat = MT ? MT.mat('hide', 0xe5a825, { style: 'horn' }) : new THREE.MeshLambertMaterial({ color: 0xe5a825 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(((0.14) * 1.72), ((0.14) * 1.72), ((0.14) * 1.72)), bodyMat);
    body.scale.set(0.85, 0.72, 1.95);
    const head = new THREE.Mesh(new THREE.BoxGeometry(((0.085) * 1.72), ((0.085) * 1.72), ((0.085) * 1.72)), headMat);
    head.position.set(0, 0.04, 0.28);
    const beak = new THREE.Mesh(new THREE.BoxGeometry(((0.032) * 1.55), 0.11, ((0.032) * 1.55)), beakMat);
    beak.rotation.x = Math.PI * 0.55; beak.position.set(0, 0.02, 0.39);
    const tail = new THREE.Mesh(MT ? MT.boxGeo(0.28, 0.028, 0.26, 2.0) : new THREE.BoxGeometry(0.28, 0.028, 0.26), headMat);
    tail.position.set(0, 0.01, -0.34);
    const wingL = new THREE.Group();
    const wLMesh = new THREE.Mesh(MT ? MT.boxGeo(0.84, 0.036, 0.26, 2.0) : new THREE.BoxGeometry(0.84, 0.036, 0.26), wingMat);
    wLMesh.position.set(0.42, 0, 0); wingL.add(wLMesh);
    const wingR = new THREE.Group();
    const wRMesh = new THREE.Mesh(MT ? MT.boxGeo(0.84, 0.036, 0.26, 2.0) : new THREE.BoxGeometry(0.84, 0.036, 0.26), wingMat);
    wRMesh.position.set(-0.42, 0, 0); wingR.add(wRMesh);
    group.add(body, head, beak, tail, wingL, wingR);
    group.position.set(wx, 68, wz);
    engine.entitiesGroup.add(group);
    world.birds.push({ mesh: group, wingL, wingR, angle: Math.random() * Math.PI * 2, radius: 22 + Math.random() * 14, alt: 58 + Math.random() * 18 });
}

function createAnimal(speciesId, rank, groupId, wx, wz, leaderRef, world, engine, getTileAt) {
    const tile = getTileAt(wx, wz);
    const seaY = WATER_Y || 32;
    const isWinter = SEASONS[world.seasonIndex] && SEASONS[world.seasonIndex].name === 'Winter';

    const alias = { deer: 'stag', rabbit: 'hare' };
    const canonicalId = (FAUNA_SPECIES && FAUNA_SPECIES[speciesId]) ? speciesId : (alias[speciesId] || 'stag');

    const built = buildArticulatedAnimalMesh(canonicalId, rank, engine.textures, isWinter);
    const spec = built.spec;
    const group = built.group;
    const movement = getMovementMode(canonicalId, spec);

    let groundY = tile ? tile.height : (seaY + 2);
    if (movement === 'aquatic') {
        const bedY = tile ? (tile.height + 0.7) : (seaY - 2.0);
        const swimDepth = (canonicalId === 'anglerfish' || canonicalId === 'giant_squid') ? 2.8 : ((canonicalId === 'manta_ray' || canonicalId === 'catfish') ? 1.8 : 0.75);
        groundY = Math.min(seaY - 0.35, Math.max(bedY, seaY - swimDepth));
    }
    else if (movement === 'flying') groundY = groundY + 5.5 + Math.random() * 3.5;

    group.position.set(wx, groundY, wz);

    const maxHp = Math.round((spec.hp || 60) * (rank === 'Alpha' || rank === 'Lead' ? 1.15 : 1.0));
    const speed = spec.speed || 3.0;
    const diet = spec.diet || 'herbivore';
    const damage = spec.dmg !== undefined ? spec.dmg : (diet === 'carnivore' ? 16 : 0);

    const HOSTILE_RE = /grizzly|polar_bear|dire_wolf|arctic_wolf|cougar|mountain_lion|panther|tiger|lion|hyena|croc|alligator|shark|jaguar|leopard|stalker/;
    const NEUTRAL_RE = /boar|bison|buffalo|aurochs|yak|ram|goat|ibex|moose|wolf|fox|black_bear|bear|elk|stag|mammoth|rhino/;
    const temperament = HOSTILE_RE.test(canonicalId)
        ? 'hostile'
        : ((diet === 'carnivore' || NEUTRAL_RE.test(canonicalId)) ? 'neutral' : 'passive');
    const animal = {
        id: `${canonicalId}-${Math.floor(Math.random() * 100000)}`,
        temperament,
        species: canonicalId,
        title: spec.title || canonicalId,
        latin: spec.latin || 'Fauna aethelgardis',
        rank, groupId, diet,
        coatColor: spec.coatColor || 0x7a5c40,
        soundGroup: spec.soundGroup || (diet === 'carnivore' ? 'canid' : 'ungulate'),
        movement,
        damage,
        bleedChance: spec.bleedChance !== undefined ? spec.bleedChance : (diet === 'carnivore' ? 0.40 : 0),
        meatYield: spec.meatYield !== undefined ? spec.meatYield : 2,
        peltYield: spec.peltYield !== undefined ? spec.peltYield : 1,
        leader: leaderRef,
        flankAngle: (flankCounter++ * 2.15) % (Math.PI * 2),
        hp: maxHp, maxHp, speed, scale: spec.scale || 1.0,
        defense: HEAVY_HIDE_SPECIES.has(speciesId) ? 0.15 : 0,
        staggerTimer: 0,
        pos: new THREE.Vector3(wx, groundY, wz),
        targetPos: new THREE.Vector3(),
        hasTarget: false,
        targetEntity: null,
        hunger: 30 + Math.random() * 25,
        thirst: 25 + Math.random() * 25,
        fear: 0,
        aiState: movement === 'flying' ? 'Soaring' : (movement === 'aquatic' ? 'Cruising' : 'Patrolling'),
        decisionTimer: Math.random() * 0.8,
        callTimer: 12 + Math.random() * 24,
        glideTimer: Math.random() * 4,
        restTimer: 0,
        heading: Math.random() * Math.PI * 2,
        bankAngle: 0,
        pitchAngle: 0,
        attackCooldown: 0,
        aggroTimer: 0,
        roarTimer: 0,
        hasRoared: false,
        flashTimer: 0,
        walkPhase: Math.random() * Math.PI * 2,
        mesh: group,
        limbs: built.limbs || {},
        coatMeshes: built.coatMeshes || [],
        flashMats: built.flashMats || []
    };

    group.traverse(c => { if (c.isMesh) c.userData = { type: 'animal', animal }; });
    engine.entitiesGroup.add(group);
    world.animals.push(animal);
    return animal;
}

function updateWildlifeAI(dt, world, player, engine, particles, hasItem, getTileAt, isWalkable, findWater, damagePlayerCb, killAnimalCb, clearSelectionCb, showToast) {
    _windVec.set(Math.cos(world.windAngle), Math.sin(world.windAngle));
    const t = performance.now() * 0.001;
    const seaY = WATER_Y || 32;

    // Ambient high-altitude soaring eagle (drifted gently by alpine wind!)
    for (const b of world.birds) {
        const altF = THREE.MathUtils.clamp(0.95 + (Math.max(0, b.alt - seaY) / 52) * 1.55, 0.95, 2.5);
        b.angle += dt * (0.28 + altF * 0.06);
        const anchor = world.carcasses.length > 0 ? world.carcasses[0].pos : player.pos;
        const windPushX = Math.cos(world.windAngle) * (world.weather ? world.weather.windBase : 8) * altF * 0.06;
        const windPushZ = Math.sin(world.windAngle) * (world.weather ? world.weather.windBase : 8) * altF * 0.06;
        const bx = anchor.x + Math.cos(b.angle) * b.radius + windPushX;
        const bz = anchor.z + Math.sin(b.angle) * b.radius + windPushZ;
        b.mesh.position.set(bx, Math.max(b.alt, anchor.y + 18) + Math.sin(t * 1.1 + b.angle) * 1.2, bz);
        b.mesh.rotation.y = -b.angle;
        b.mesh.rotation.z = 0.24; // Banking into thermal turn
        const glideCycle = Math.sin(t * 0.7 + b.angle) > 0.25;
        const flap = glideCycle ? 0.06 : Math.sin(t * 6.5 + b.angle) * 0.38;
        b.wingL.rotation.z = flap;
        b.wingR.rotation.z = -flap;
    }

    const curSeasonName = (window.AE.SEASONS && window.AE.SEASONS[world.seasonIndex] && window.AE.SEASONS[world.seasonIndex].name) || 'Spring';
    if (window.AE.tickEntityStatusEffects && world.animals.length > 0) {
        window.AE.tickEntityStatusEffects(dt, world.animals, particles, (dead) => {
            if (killAnimalCb) killAnimalCb(dead);
        }, window.AE.spawnFloatingPopup, player);
    }
    for (let i = world.animals.length - 1; i >= 0; i--) {
        const a = world.animals[i];
        if (a.hp <= 0 || a.isTamed) continue;
        if (curSeasonName === 'Winter' && a.species === 'bear' && a.pos.distanceTo(player.pos) > 5.2) {
            a.aiState = 'Hibernating';
            continue;
        }

        const unloadR = window.AE.UNLOAD_CHUNK_RADIUS || UNLOAD_CHUNK_RADIUS || 7;
        const despawnMax = a.movement === 'aquatic' ? Math.min(64, CHUNK_SIZE * unloadR) : (CHUNK_SIZE * unloadR);
        if (a.pos.distanceTo(player.pos) > despawnMax) {
            if (world.selectedAnimal === a) clearSelectionCb();
            engine.entitiesGroup.remove(a.mesh);
            disposeObject3D(a.mesh);
            world.animals.splice(i, 1);
            continue;
        }

        if (a.flashTimer > 0) {
            a.flashTimer = Math.max(0, a.flashTimer - dt);
            const em = a.flashTimer > 0 ? 0x992222 : 0x000000;
            for (let m = 0; m < a.flashMats.length; m++) {
                if (a.flashMats[m] && a.flashMats[m].emissive) a.flashMats[m].emissive.setHex(em);
            }
        }

        a.callTimer -= dt;
        if (a.callTimer <= 0) {
            a.callTimer = 18 + Math.random() * 28;
            if (a.pos.distanceTo(player.pos) < 22 && soundEngine.playAnimalCall) {
                soundEngine.playAnimalCall(a.soundGroup);
            }
        }

        if (a.roarTimer > 0) {
            a.roarTimer = Math.max(0, a.roarTimer - dt);
            a.mesh.rotation.x = -0.32 * Math.sin((a.roarTimer / 0.65) * Math.PI);
            continue;
        }
        if (a.staggerTimer > 0) {
            a.staggerTimer = Math.max(0, a.staggerTimer - dt);
            a.mesh.rotation.x = -0.22 * Math.min(1, a.staggerTimer);
            continue;
        }
        const chillMult = (a.effects && a.effects.chill) ? (1 - (a.effects.chill.slowPct || 0.4)) : 1.0;

        if (player.trackerTimer > 0 && Math.random() < 0.14 && a.pos.distanceTo(player.pos) < 34) {
            _motePos.set(a.pos.x, a.pos.y + 0.9, a.pos.z);
            particles.spawnAmbientMote(_motePos, a.diet === 'carnivore' ? 0xd6554e : 0x64b878, 0.7, 0.9, 1.1);
        }

        a.hunger = Math.min(100, a.hunger + dt * 0.28);
        a.thirst = Math.min(100, a.thirst + dt * 0.36);
        a.fear = Math.max(0, a.fear - dt * 4.0);
        if (a.attackCooldown > 0) a.attackCooldown -= dt;
        if (a.aggroTimer > 0) a.aggroTimer = Math.max(0, a.aggroTimer - dt);
        if (a.restTimer > 0) a.restTimer = Math.max(0, a.restTimer - dt);

        a.decisionTimer -= dt;
        if (a.decisionTimer <= 0) {
            a.decisionTimer = 0.65 + Math.random() * 0.55;
            evaluateAnimalDrives(a, world, player, hasItem, findWater, getTileAt, showToast);
        }

        let isMoving = false;
        const isStalking = a.aiState === 'Stalking';
        const isResting = a.aiState === 'Resting';

        // === 1. TRUE WIND-DRIVEN BIRD FLIGHT ===
        if (a.movement === 'flying') {
            a.glideTimer -= dt;
            if (a.glideTimer <= -3.5) a.glideTimer = 2.5 + Math.random() * 3.5;
            const isGliding = a.glideTimer > 0;

            if (!a.hasTarget) {
                const ang = a.heading + (Math.random() - 0.5) * 1.4;
                setTarget(a, a.pos.x + Math.sin(ang) * 14, a.pos.y, a.pos.z + Math.cos(ang) * 14);
            }
            _toTgt.subVectors(a.targetPos, a.pos);
            _toTgt.y = 0;
            const desiredAng = _toTgt.lengthSq() > 0.25 ? Math.atan2(_toTgt.x, _toTgt.z) : a.heading;
            let diffAng = ((desiredAng - a.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
            const turnRate = Math.min(1, dt * 2.4);
            a.heading += diffAng * turnRate;

            // Real altitude-coupled wind drift (0% in caves for cave_bat, up to 2.5x on high mountain peaks!)
            const inCave = a.species === 'cave_bat' || (window.AE.getVoxelLightLevel && window.AE.getVoxelLightLevel(world, a.pos.x, a.pos.y, a.pos.z).sky <= 2);
            const birdAltFactor = inCave ? 0.0 : THREE.MathUtils.clamp(0.95 + (Math.max(0, a.pos.y - seaY) / 52) * 1.55, 0.95, 2.5);
            const baseW = world.weather ? world.weather.windBase : 8;
            const windDriftX = Math.cos(world.windAngle) * baseW * birdAltFactor * 0.075 * dt;
            const windDriftZ = Math.sin(world.windAngle) * baseW * birdAltFactor * 0.075 * dt;

            const flySpeed = a.speed * (isGliding ? 1.15 : 1.35);
            a.pos.x += Math.sin(a.heading) * flySpeed * dt + windDriftX;
            a.pos.z += Math.cos(a.heading) * flySpeed * dt + windDriftZ;

            const surfY = getColumnSurfaceY(world, a.pos.x, a.pos.z) || seaY;
            const targetAlt = inCave ? Math.max(4, Math.min(surfY - 2, a.pos.y)) : (surfY + (isGliding ? 7.5 : 6.0) + Math.sin(t * 0.9 + a.flankAngle) * 1.4);
            const prevY = a.pos.y;
            a.pos.y = THREE.MathUtils.lerp(a.pos.y, targetAlt, Math.min(1, dt * 1.6));

            if (_toTgt.length() < 2.2) a.hasTarget = false;

            // Bank into turns & pitch with climb/descent — NO walking in air!
            const targetBank = THREE.MathUtils.clamp(-diffAng * 0.55, -0.48, 0.48);
            const targetPitch = THREE.MathUtils.clamp((prevY - a.pos.y) * 4.0, -0.32, 0.32);
            a.bankAngle = THREE.MathUtils.lerp(a.bankAngle, targetBank, Math.min(1, dt * 6));
            a.pitchAngle = THREE.MathUtils.lerp(a.pitchAngle, targetPitch, Math.min(1, dt * 6));
            a.mesh.rotation.set(a.pitchAngle, a.heading, a.bankAngle);

            // Tuck legs cleanly in flight!
            if (a.limbs.fl) a.limbs.fl.rotation.x = 0.85;
            if (a.limbs.fr) a.limbs.fr.rotation.x = 0.85;
            if (a.limbs.bl) a.limbs.bl.rotation.x = 0.85;
            if (a.limbs.br) a.limbs.br.rotation.x = 0.85;
            if (a.limbs.wingL && a.limbs.wingR) {
                const flap = isGliding ? (0.08 + Math.sin(t * 2.5) * 0.04) : Math.sin(t * 9.5 + a.flankAngle) * 0.72;
                a.limbs.wingL.rotation.z = flap;
                a.limbs.wingR.rotation.z = -flap;
            }
            a.mesh.position.copy(a.pos);
            continue;
        }

        // === 2. STRICT AQUATIC SWIMMING (SHARKS & SEA TURTLES NEVER LEAVE WATER!) ===
        if (a.movement === 'aquatic') {
            if (a.hasTarget) {
                _toTgt.subVectors(a.targetPos, a.pos);
                _toTgt.y = 0;
                if (_toTgt.length() > 0.35) {
                    _toTgt.normalize();
                    const swimSpeed = ((a.aiState.includes('Hunt') || a.aiState === 'Enraged') ? a.speed * 1.28 : a.speed * 0.72) * chillMult;
                    const step = swimSpeed * dt;
                    const baseAng = Math.atan2(_toTgt.x, _toTgt.z);
                    const tryOffsets = [0, 0.6, -0.6, 1.3, -1.3, 2.2];
                    let swam = false;
                    for (let o = 0; o < tryOffsets.length; o++) {
                        const ang = baseAng + tryOffsets[o];
                        const nx = a.pos.x + Math.sin(ang) * step;
                        const nz = a.pos.z + Math.cos(ang) * step;
                        const nt = getTileAt(nx, nz);
                        // STRICT WATER CHECK: must be liquid biome AND water voxel at sea level!
                        const hasWaterVox = isLiquidBlock(getVoxel(world, nx, seaY - 1, nz)) || (nt && DEEP_WATER_BIOMES.has(nt.biome));
                        if (nt && nt.biome.liquid && hasWaterVox) {
                            a.pos.x = nx;
                            a.pos.z = nz;
                            const tgtBedY = nt.height !== undefined ? (nt.height + 0.65) : (seaY - 2.5);
                            const tgtSwimY = Math.min(seaY - 0.35, Math.max(tgtBedY, seaY - ((a.species === 'anglerfish' || a.species === 'giant_squid') ? 2.6 : 0.75)));
                            a.pos.y = THREE.MathUtils.lerp(a.pos.y, tgtSwimY, 0.22);
                            a.heading = ang;
                            a.walkPhase += dt * swimSpeed * 4.5;
                            isMoving = true;
                            swam = true;
                            break;
                        }
                    }
                    if (!swam) a.hasTarget = false;
                } else {
                    a.hasTarget = false;
                }
            }
            // Sinuous swimming undulation (tail, manta wings, pectoral fins, tentacles, angler lure)
            const ph = a.walkPhase || (t * 3.0);
            a.mesh.rotation.set(0, a.heading + Math.sin(ph) * 0.08, 0);
            if (a.limbs.tail) a.limbs.tail.rotation.y = Math.sin(ph * 1.35) * 0.45;
            if (a.limbs.wingL) a.limbs.wingL.rotation.z = Math.sin(ph * 0.9) * 0.34;
            if (a.limbs.wingR) a.limbs.wingR.rotation.z = -Math.sin(ph * 0.9) * 0.34;
            if (a.limbs.finL) a.limbs.finL.rotation.y = Math.sin(ph * 1.2) * 0.28;
            if (a.limbs.finR) a.limbs.finR.rotation.y = -Math.sin(ph * 1.2) * 0.28;
            if (a.limbs.tentacles) {
                a.limbs.tentacles.rotation.x = Math.sin(ph * 0.85) * 0.16;
                if (a.limbs.tentacles.scale) a.limbs.tentacles.scale.y = 0.92 + Math.sin(ph * 1.1) * 0.08;
            }
            if (a.limbs.lure) a.limbs.lure.rotation.x = Math.sin(t * 2.8) * 0.18;
            a.mesh.position.set(a.pos.x, a.pos.y + Math.sin(t * 2.2 + a.flankAngle) * 0.06, a.pos.z);
        } else {
            // === 3. GROUND & AMPHIBIOUS LOCOMOTION ===
            if (a.hasTarget && !isResting) {
                _toTgt.subVectors(a.targetPos, a.pos);
                _toTgt.y = 0;
                if (_toTgt.length() > 0.28) {
                    _toTgt.normalize();
                    let mult = 0.65;
                    if (isStalking) mult = 0.52;
                    else if (a.aiState.includes('Flee') || a.aiState.includes('Hunt') || a.aiState.includes('Charg') || a.aiState === 'Enraged') mult = 1.38;
                    const moveSpeed = a.speed * mult * chillMult;
                    const step = moveSpeed * dt;

                    let moved = false;
                    const baseAng = Math.atan2(_toTgt.x, _toTgt.z);
                    const tryOffsets = [0, 0.55, -0.55, 1.15, -1.15];
                    for (let o = 0; o < tryOffsets.length; o++) {
                        const ang = baseAng + tryOffsets[o];
                        const nx = a.pos.x + Math.sin(ang) * step;
                        const nz = a.pos.z + Math.cos(ang) * step;
                        const nt = getTileAt(nx, nz);
                        const ny = getColumnSurfaceY(world, nx, nz);
                        const surfY = ny !== null ? ny : (nt ? nt.height : a.pos.y);
                        const canStep = nt && (isWalkable(nt) || (a.movement === 'amphibious' && nt.biome.liquid)) && Math.abs(surfY - a.pos.y) <= 1.35;
                        if (canStep) {
                            a.pos.x = nx;
                            a.pos.z = nz;
                            a.pos.y = THREE.MathUtils.lerp(a.pos.y, surfY, 0.30);
                            a.heading = ang;
                            a.mesh.rotation.y = ang;
                            a.walkPhase += dt * moveSpeed * (isStalking ? 3.2 : 4.4);
                            isMoving = true;
                            moved = true;
                            break;
                        }
                    }
                    if (!moved) a.hasTarget = false;
                } else {
                    if (a.aiState === 'Drinking') { a.thirst = Math.max(0, a.thirst - 55); a.aiState = 'Foraging'; }
                    else if (a.aiState === 'Grazing') { a.hunger = Math.max(0, a.hunger - 35); }
                    a.hasTarget = false;
                }
            }

            // Upgraded Species-Expressive Articulated Animations
            const targetScaleY = isResting ? a.scale * 0.78 : (isStalking ? a.scale * 0.86 : a.scale);
            a.mesh.scale.y = THREE.MathUtils.lerp(a.mesh.scale.y, targetScaleY, Math.min(1, dt * 6));
            a.mesh.rotation.x = THREE.MathUtils.lerp(a.mesh.rotation.x, 0, Math.min(1, dt * 6));

            if (a.limbs.fl) {
                const amp = isStalking ? 0.28 : (a.aiState.includes('Charg') || a.aiState.includes('Flee') ? 0.62 : 0.42);
                const swing = isMoving ? Math.sin(a.walkPhase) * amp : 0;
                a.limbs.fl.rotation.x = swing;
                if (a.limbs.br) a.limbs.br.rotation.x = swing;
                if (a.limbs.fr) a.limbs.fr.rotation.x = -swing;
                if (a.limbs.bl) a.limbs.bl.rotation.x = -swing;
            }
            if (a.limbs.tail) {
                const tailRate = isStalking ? 2.2 : 5.0;
                a.limbs.tail.rotation.y = Math.sin(t * tailRate + a.walkPhase) * (isStalking ? 0.12 : 0.24);
            }
            if (a.limbs.head) {
                if (a.aiState === 'Grazing' && !isMoving) {
                    a.limbs.head.rotation.x = 0.42 + Math.sin(t * 4.5) * 0.08;
                    a.limbs.head.rotation.y = Math.sin(t * 1.2) * 0.12;
                } else if (isStalking) {
                    a.limbs.head.rotation.x = 0.24;
                    a.limbs.head.rotation.y = 0;
                } else if (isResting) {
                    a.limbs.head.rotation.x = 0.30;
                    a.limbs.head.rotation.y = Math.sin(t * 0.6) * 0.08;
                } else {
                    a.limbs.head.rotation.x = THREE.MathUtils.lerp(a.limbs.head.rotation.x, 0, Math.min(1, dt * 5));
                    a.limbs.head.rotation.y = !isMoving ? Math.sin(t * 1.4 + a.flankAngle) * 0.18 : 0;
                }
            }

            a.mesh.position.x = a.pos.x;
            a.mesh.position.z = a.pos.z;
            if (isMoving && a.hp < a.maxHp * 0.6 && Math.random() < dt * 1.4 && window.AE.spawnTrackDecal) {
                window.AE.spawnTrackDecal(a.pos, 'blood_drop', a.heading, engine);
            }
            const hopY = (a.species === 'hare' || a.species === 'kangaroo') && isMoving
                ? Math.abs(Math.sin(a.walkPhase * 1.3)) * 0.22
                : (isMoving && (a.aiState.includes('Charg') || a.aiState.includes('Flee')) ? Math.abs(Math.sin(a.walkPhase)) * 0.08 : 0);
            a.mesh.position.y = a.pos.y + hopY;
            if (window.AE.updateFaunaIdleAnimation) window.AE.updateFaunaIdleAnimation(a, t, dt);
        }

        // Combat (Predators + Defensive Giant Herbivores)
        const canAttack = a.diet === 'carnivore' || (DEFENSIVE_GIANTS.has(a.species) && a.aggroTimer > 0);
        if (canAttack && a.targetEntity && a.attackCooldown <= 0) {
            const targetPos = a.targetEntity === 'player' ? player.pos : a.targetEntity.pos;
            const reach = Math.max(1.65, (a.scale || 1.0) * 1.45);
            const hDist = targetPos ? Math.hypot(a.pos.x - targetPos.x, a.pos.z - targetPos.z) : 999;
            const vDist = targetPos ? Math.abs(a.pos.y - targetPos.y) : 999;
            // Strict aquatic predators NEVER bite players standing on dry land!
            const playerInWater = isLiquidBlock(getVoxel(world, player.pos.x, player.pos.y + 0.2, player.pos.z));
            if (a.movement === 'aquatic' && a.targetEntity === 'player' && !playerInWater) {
                a.targetEntity = null;
                a.aggroTimer = 0;
                continue;
            }
            // Telegraphed wildlife lunge wind-up (0.40s crouch + warning spark so player can Parry!)
            if (a.targetEntity === 'player' && player.alive && a.windupTimer > 0) {
                a.windupTimer -= dt;
                if (a.mesh) a.mesh.rotation.x = -0.22;
                if (a.windupTimer <= 0) {
                    a.windupTimer = 0;
                    if (a.mesh) a.mesh.rotation.x = 0;
                    a.attackCooldown = a.maxHp >= 140 ? 2.0 : 1.55;
                    if (hDist < reach + 1.0 && vDist < 2.0 && player.dodgeTimer <= 0) {
                        const hitDmg = a.damage > 0 ? a.damage : 18;
                        const wantBleed = a.diet === 'carnivore' && Math.random() < (a.bleedChance || 0.4);
                        const msg = wantBleed
                            ? `Mauled by a ${a.title} — Bleeding! Use Herbal Poultice.`
                            : `Struck by a ${a.title} (-${hitDmg} HP).`;
                        const res = damagePlayerCb(hitDmg, msg, a);
                        if (res && res.parried) {
                            a.attackCooldown = Math.max(a.attackCooldown, 2.5);
                            a.flashTimer = 0.25;
                            if (res.reflectDmg) {
                                a.hp -= res.reflectDmg;
                                if (a.hp <= 0) killAnimalCb(a);
                            }
                        } else if (res && res.blocked && res.reflectDmg) {
                            a.hp -= res.reflectDmg;
                            a.flashTimer = 0.18;
                            if (a.hp <= 0) killAnimalCb(a);
                        } else if (wantBleed && (!res || res.damageTaken > 0)) {
                            const wArmor = window.AE.getPlayerArmorStats ? window.AE.getPlayerArmorStats(player) : null;
                            const wProf = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
                            const bScale = Math.max(0.25, (1 - (wArmor ? (wArmor.bleedResist || 0) : 0)) * (wProf && wProf.statusResistMult ? wProf.statusResistMult : 1.0));
                            player.bleeding = Math.max(player.bleeding || 0, 18.0 * bScale);
                        }
                    }
                }
            } else if (targetPos && hDist < reach && vDist < 1.8) {
                if (a.targetEntity === 'player' && player.alive) {
                    a.windupTimer = 0.40;
                    if (soundEngine.playAnimalCall) soundEngine.playAnimalCall(a.soundGroup);
                    else soundEngine.playTone(110, 0.2, 'sawtooth', 0.11);
                    if (particles) particles.spawnBurst(a.pos.clone().add(new THREE.Vector3(0, 0.85, 0)), 0xff5a36, 5, { spread: 1.1, upVel: 1.2, size: 0.7, life: 0.3 });
                } else if (a.targetEntity && a.targetEntity.hp > 0) {
                    a.attackCooldown = a.maxHp >= 140 ? 2.0 : 1.55;
                    const hitDmg = a.damage > 0 ? a.damage : 18;
                    a.targetEntity.hp -= Math.round(hitDmg * 1.6);
                    a.targetEntity.flashTimer = 0.14;
                    if (a.targetEntity.hp <= 0) {
                        killAnimalCb(a.targetEntity);
                        a.hunger = Math.max(0, a.hunger - 65);
                        a.targetEntity = null;
                        a.aiState = 'Feeding';
                    }
                }
            }
        }
    }
}

function setTarget(a, x, y, z) {
    a.targetPos.set(x, y, z);
    a.hasTarget = true;
}

function aggroAnimalAndPack(animal, world, playerPos) {
    if (!animal) return;
    if (animal.diet !== 'carnivore' && !DEFENSIVE_GIANTS.has(animal.species)) return;
    animal.aggroTimer = 22.0;
    animal.targetEntity = 'player';
    animal.aiState = 'Enraged';
    animal.decisionTimer = 0.1;
    if (soundEngine.playAnimalCall) soundEngine.playAnimalCall(animal.soundGroup);
    if (playerPos) setTarget(animal, playerPos.x, playerPos.y, playerPos.z);

    if (animal.groupId && animal.groupId !== 'Solitary') {
        for (let i = 0; i < world.animals.length; i++) {
            const mate = world.animals[i];
            if (mate !== animal && mate.hp > 0 && mate.groupId === animal.groupId && mate.pos.distanceTo(animal.pos) < 22) {
                mate.aggroTimer = 18.0;
                mate.targetEntity = 'player';
                mate.aiState = 'Enraged';
                mate.decisionTimer = 0.15;
                if (playerPos) setTarget(mate, playerPos.x, playerPos.y, playerPos.z);
            }
        }
    }
}

function evaluateAnimalDrives(a, world, player, hasItem, findWater, getTileAt, showToast) {
    // Flying animals patrol sky thermals freely
    if (a.movement === 'flying') {
        a.aiState = a.glideTimer > 0 ? 'Soaring' : 'Circling';
        if (!a.hasTarget) {
            const ang = a.heading + (Math.random() - 0.5) * 1.6;
            setTarget(a, a.pos.x + Math.sin(ang) * 16, a.pos.y, a.pos.z + Math.cos(ang) * 16);
        }
        return;
    }

    // Strict aquatic AI (Sharks & Sea Turtles ONLY hunt swimming players/aquatic prey — NEVER chase onto dry land!)
    if (a.movement === 'aquatic') {
        const playerInWater = player.alive && isLiquidBlock(getVoxel(world, player.pos.x, player.pos.y + 0.2, player.pos.z));
        if (a.diet === 'carnivore' && playerInWater && a.pos.distanceTo(player.pos) < 16.0) {
            a.targetEntity = 'player';
            a.aiState = 'Hunting Swimmer';
            setTarget(a, player.pos.x, a.pos.y, player.pos.z);
            return;
        }
        a.targetEntity = null;
        a.aggroTimer = 0;
        if (!a.hasTarget) {
            a.aiState = 'Cruising Deep Water';
            for (let tries = 0; tries < 8; tries++) {
                const ang = Math.random() * Math.PI * 2;
                const tx = a.pos.x + Math.sin(ang) * 10;
                const tz = a.pos.z + Math.cos(ang) * 10;
                const tt = getTileAt(tx, tz);
                if (tt && tt.biome.liquid) { setTarget(a, tx, a.pos.y, tz); break; }
            }
        }
        return;
    }

    // Enraged carnivores or defensive giants pursue player
    if ((a.diet === 'carnivore' || DEFENSIVE_GIANTS.has(a.species)) && a.aggroTimer > 0 && player.alive) {
        if (a.pos.distanceTo(player.pos) < 30.0) {
            a.targetEntity = 'player';
            a.aiState = 'Enraged';
            setTarget(a, player.pos.x, player.pos.y, player.pos.z);
            return;
        } else {
            a.aggroTimer = 0;
        }
    }

    // Wounded non-apex predator retreats!
    if (a.diet === 'carnivore' && a.rank !== 'Apex' && a.hp < a.maxHp * 0.25 && a.aggroTimer <= 0) {
        a.aiState = 'Wounded Retreat';
        a.targetEntity = null;
        _away.subVectors(a.pos, player.pos).normalize();
        setTarget(a, a.pos.x + _away.x * 12, a.pos.y, a.pos.z + _away.z * 12);
        return;
    }

    if ((a.species === 'hare' || a.species === 'chicken') && world.weather === WEATHER_TYPES.BLIZZARD) {
        a.aiState = 'Hunkered (Blizzard)';
        a.hasTarget = false;
        return;
    }

    if (a.diet === 'carnivore' && a.aiState !== 'Enraged' && a.hunger < 84) {
        if (Array.isArray(world.firepits)) {
            for (const fp of world.firepits) {
                if (fp.state === 'lit' && Math.hypot(a.pos.x - (fp.wx + 0.5), a.pos.z - (fp.wz + 0.5)) < 7.0) {
                    _away.set(a.pos.x - (fp.wx + 0.5), 0, a.pos.z - (fp.wz + 0.5)).normalize();
                    setTarget(a, a.pos.x + _away.x * 6, a.pos.y, a.pos.z + _away.z * 6);
                    a.aiState = 'Wary of Fire';
                    return;
                }
            }
        }
        for (const s of world.structures) {
            if (s.type === 'campfire' && a.pos.distanceTo(s.pos) < 6.8) {
                _away.subVectors(a.pos, s.pos).normalize();
                setTarget(a, a.pos.x + _away.x * 6, a.pos.y, a.pos.z + _away.z * 6);
                a.aiState = 'Wary of Fire';
                return;
            }
        }
        if (a.maxHp < 120 && hasItem('torch') && a.pos.distanceTo(player.pos) < 5.5) {
            _away.subVectors(a.pos, player.pos).normalize();
            setTarget(a, a.pos.x + _away.x * 5.5, a.pos.y, a.pos.z + _away.z * 5.5);
            a.aiState = 'Deterred by Torch';
            return;
        }
    }

    if (a.diet !== 'carnivore') {
        let threatPos = null;
        for (const other of world.animals) {
            if (other.diet === 'carnivore' && other.hp > 0) {
                const d = a.pos.distanceTo(other.pos);
                _toOther.set(a.pos.x - other.pos.x, a.pos.z - other.pos.z).normalize();
                const downwindBonus = _toOther.dot(_windVec) > 0.35 ? 4.5 : 0;
                if (d < 9.0 + downwindBonus) { threatPos = other.pos; break; }
            }
        }
        if (!threatPos && player.alive) {
            const dPlayer = a.pos.distanceTo(player.pos);
            if (a.temperament === 'neutral') {
                if (a.aggroTimer > 0 && dPlayer < 16.0) {
                    a.targetEntity = 'player';
                    a.aiState = 'Retaliating';
                    setTarget(a, player.pos.x, player.pos.y, player.pos.z);
                    return;
                }
            } else {
                const detectDist = player.isCrouching ? 2.4 : (player.isSprinting ? 8.0 : 4.8);
                if (dPlayer < detectDist) threatPos = player.pos;
            }
        }

        if (threatPos) {
            a.fear = 90;
            a.restTimer = 0;
            a.aiState = 'Fleeing Threat';
            _away.subVectors(a.pos, threatPos).normalize();
            setTarget(a, a.pos.x + _away.x * 10, a.pos.y, a.pos.z + _away.z * 10);
            return;
        }

        if (a.thirst > 65) {
            const waterTile = findWater(a.pos, 16);
            if (waterTile) {
                a.aiState = 'Drinking';
                setTarget(a, waterTile.wx + 0.5, waterTile.height, waterTile.wz + 0.5);
                return;
            }
        }

        if (a.leader && a.leader.hp > 0 && a.pos.distanceTo(a.leader.pos) > 5.0) {
            a.aiState = 'Following Herd';
            setTarget(a, a.leader.pos.x + (Math.random() - 0.5) * 3.2, a.leader.pos.y, a.leader.pos.z + (Math.random() - 0.5) * 3.2);
            return;
        }

        if (!a.hasTarget) {
            const isNight = world.timeOfDay < 5.5 || world.timeOfDay > 20.5;
            if ((isNight && Math.random() < 0.35) || Math.random() < 0.12) {
                a.aiState = 'Resting';
                a.restTimer = 6 + Math.random() * 8;
            } else if (a.hunger > 40) {
                a.aiState = 'Grazing';
                setTarget(a, a.pos.x + (Math.random() - 0.5) * 6, a.pos.y, a.pos.z + (Math.random() - 0.5) * 6);
            } else {
                a.aiState = 'Roaming';
                setTarget(a, a.pos.x + (Math.random() - 0.5) * 9, a.pos.y, a.pos.z + (Math.random() - 0.5) * 9);
            }
        }
        return;
    }

    // Hostile territorial predators (only genuinely hostile species aggro on sight!)
    if (a.temperament === 'hostile') {
        const dPlayer = a.pos.distanceTo(player.pos);
        if (player.alive && dPlayer < (player.isCrouching ? 4.5 : 8.5)) {
            if (dPlayer > 6.8) {
                a.targetEntity = 'player';
                a.aiState = 'Stalking';
                setTarget(a, player.pos.x, player.pos.y, player.pos.z);
                return;
            }
            if (!a.hasRoared) {
                a.hasRoared = true;
                a.roarTimer = 0.65;
                if (soundEngine.playAnimalCall) soundEngine.playAnimalCall(a.soundGroup);
                if (showToast) showToast(`A ${a.title} roars in warning! Ready Dodge (F).`);
            }
            a.targetEntity = 'player';
            a.aiState = 'Charging Intruder';
            setTarget(a, player.pos.x, player.pos.y, player.pos.z);
            return;
        }
        a.hasRoared = false;
        a.targetEntity = null;
        if (!a.hasTarget) {
            a.aiState = Math.random() < 0.18 ? 'Resting' : 'Patrolling Territory';
            if (a.aiState !== 'Resting') setTarget(a, a.pos.x + (Math.random() - 0.5) * 10, a.pos.y, a.pos.z + (Math.random() - 0.5) * 10);
        }
        return;
    }

    // Pack flankers
    if (a.rank === 'Beta' && a.leader && a.leader.hp > 0 && a.leader.targetEntity) {
        a.targetEntity = a.leader.targetEntity;
        const tPos = a.targetEntity === 'player' ? player.pos : a.targetEntity.pos;
        if (tPos) {
            a.aiState = 'Pack Flanking';
            setTarget(a, tPos.x + Math.cos(a.flankAngle) * 2.4, tPos.y, tPos.z + Math.sin(a.flankAngle) * 2.4);
            return;
        }
    }

    if (a.hunger > 40) {
        let bestPrey = null;
        let bestDist = 14.0;
        for (const other of world.animals) {
            if (other.diet !== 'carnivore' && other.movement === 'ground' && other.hp > 0) {
                const d = a.pos.distanceTo(other.pos);
                _toOther.set(a.pos.x - other.pos.x, a.pos.z - other.pos.z).normalize();
                const scentBonus = _toOther.dot(_windVec) > 0.3 ? 5.0 : 0;
                if (d < bestDist + scentBonus) { bestDist = d; bestPrey = other; }
            }
        }
        const isNightHunt = world.timeOfDay < 5.5 || world.timeOfDay > 20.5;
        if (!bestPrey && (a.aggroTimer > 0 || (a.temperament === 'hostile' && a.hunger > 55) || (a.temperament === 'neutral' && isNightHunt && a.hunger > 85)) && player.alive && a.pos.distanceTo(player.pos) < (player.isCrouching ? 5.0 : 10.0) && !hasItem('torch')) {
            bestPrey = 'player';
        }
        if (bestPrey) {
            a.targetEntity = bestPrey;
            const tp = bestPrey === 'player' ? player.pos : bestPrey.pos;
            const dPrey = a.pos.distanceTo(tp);
            a.aiState = dPrey > 6.5 ? 'Stalking' : 'Hunting Prey';
            setTarget(a, tp.x, tp.y, tp.z);
            return;
        }
    }

    a.targetEntity = null;
    if (a.leader && a.leader.hp > 0 && a.pos.distanceTo(a.leader.pos) > 4.2) {
        a.aiState = 'Following Alpha';
        setTarget(a, a.leader.pos.x, a.leader.pos.y, a.leader.pos.z);
    } else if (!a.hasTarget) {
        a.aiState = 'Patrolling Territory';
        setTarget(a, a.pos.x + (Math.random() - 0.5) * 10, a.pos.y, a.pos.z + (Math.random() - 0.5) * 10);
    }
}

function killAnimal(animal, world, engine, particles, clearSelectionCb) {
    animal.hp = 0;
    particles.spawnBurst(animal.pos, 0x991b1b, 10);
    if (world.selectedAnimal === animal) clearSelectionCb();
    if (world.tamedWolf === animal) world.tamedWolf = null;
    engine.entitiesGroup.remove(animal.mesh);
    disposeObject3D(animal.mesh);
    const idx = world.animals.indexOf(animal);
    if (idx !== -1) world.animals.splice(idx, 1);

    const cGroup = new THREE.Group();
    const s = Math.max(0.45, Math.min(1.6, animal.scale || 0.85));
    const MT = window.AE && window.AE.MT;
    const furMat = MT ? MT.mat('fur', animal.coatColor || 0x6b4c35, { style: 'short' }) : new THREE.MeshLambertMaterial({ color: animal.coatColor || 0x6b4c35 });
    const bellyMat = MT ? MT.mat('fur', 0xcbbba6, { style: 'short' }) : furMat;
    const body = new THREE.Mesh(new THREE.BoxGeometry(((0.38 * s) * 1.72), ((0.38 * s) * 1.72), ((0.38 * s) * 1.72)), furMat);
    body.scale.set(0.95, 0.42, 1.38); body.position.y = 0.14 * s; body.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(((0.17 * s) * 1.72), ((0.17 * s) * 1.72), ((0.17 * s) * 1.72)), furMat);
    head.scale.set(0.9, 0.72, 1.15); head.position.set(0.16 * s, 0.11 * s, 0.52 * s); head.castShadow = true;
    const leg1 = new THREE.Mesh(MT ? MT.cylGeo(0.055 * s, 0.04 * s, 0.42 * s, 8) : new THREE.BoxGeometry((Math.max(0.055 * s, 0.04 * s) * 1.72), 0.42 * s, (Math.max(0.055 * s, 0.04 * s) * 1.72)), bellyMat);
    leg1.rotation.z = Math.PI * 0.48; leg1.position.set(0.36 * s, 0.07 * s, 0.22 * s);
    const leg2 = leg1.clone(); leg2.position.set(0.34 * s, 0.07 * s, -0.24 * s);
    cGroup.add(body, head, leg1, leg2);
    cGroup.position.set(animal.pos.x, animal.pos.y, animal.pos.z);
    cGroup.rotation.y = animal.mesh.rotation.y;

    const carcass = {
        species: animal.species,
        title: `${animal.title} Carcass`,
        pos: animal.pos.clone(),
        mesh: cGroup,
        meatYield: animal.meatYield || 2,
        peltYield: animal.peltYield || 1
    };
    cGroup.traverse(c => { if (c.isMesh) c.userData = { type: 'carcass', carcass }; });
    engine.entitiesGroup.add(cGroup);
    world.carcasses.push(carcass);
}

    Object.assign(window.AE, { MAX_ACTIVE_WILDLIFE, spawnWildlifeNear, createAnimal, aggroAnimalAndPack, updateWildlifeAI, killAnimal });
})();
