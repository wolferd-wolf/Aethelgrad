// Module: src/systems/climate.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD — Slow Diurnal Cycle, Biome-Aware Weather (No Desert Rain!),
// Altitude-Coupled Wind Physics, Cave Silence & Realistic Thunder Foley
// ============================================================================

const { BIOMES, SEASONS, WEATHER_TYPES } = window.AE;
const { WATER_Y, CHUNK_HEIGHT } = window.AE;
const { soundEngine } = window.AE;
const { sampleTerrainAt } = window.AE;
const { setBerryFruitVisibility } = window.AE;

const cDayTop     = new THREE.Color(0x5b86d6);
const cDayMid     = new THREE.Color(0x9db4ea);
const cDayHor     = new THREE.Color(0xd9cde8);
const cDuskTop    = new THREE.Color(0x47619f);
const cDuskMid    = new THREE.Color(0xa98fc0);
const cDuskHor    = new THREE.Color(0xf2b8a8);
const cNightTop   = new THREE.Color(0x060a13);
const cNightMid   = new THREE.Color(0x0c1524);
const cNightHor   = new THREE.Color(0x152030);
const cStormHor   = new THREE.Color(0x44525e);
const cSandHor    = new THREE.Color(0xb09064);
const cWhite      = new THREE.Color(0xd2dce4);
const cGroundDay  = new THREE.Color(0x6b6a48);
const cGroundDusk = new THREE.Color(0x4a3d35);
const cGroundNight = new THREE.Color(0x283240);
const cTmpTop     = new THREE.Color();
const cTmpMid     = new THREE.Color();
const cTmpHor     = new THREE.Color();
const cTmpGround  = new THREE.Color();
const _sunDir     = new THREE.Vector3();
const _firefly    = new THREE.Vector3();

const ARID_BIOMES = new Set([BIOMES.SAND_DESERT, BIOMES.SALT_FLATS, BIOMES.CANYON_MESA]);
const COLD_BIOMES = new Set([BIOMES.SNOW_PEAK, BIOMES.GLACIAL_ICE_PEAKS, BIOMES.SNOWY_TUNDRA]);

let berryTickAccum = 0;
let lightningCooldown = 12;

function advanceWorldTime(hours, world, engine, paintMapTile, showToast) {
    world.timeOfDay += hours;
    while (world.timeOfDay >= 24.0) {
        world.timeOfDay -= 24.0;
        world.day++;
        world.dayInSeason++;
        if (world.dayInSeason > 3) {
            world.dayInSeason = 1;
            world.seasonIndex = (world.seasonIndex + 1) % SEASONS.length;
            applySeasonTransition(world, engine, paintMapTile, showToast);
        }
    }
}

function updateClimateAndAtmosphere(dt, world, player, engine, particles, paintMapTile, showToast) {
    // Relaxed survival pace: ~25 real minutes per full 24h day at 1x speed
    advanceWorldTime(dt * 0.016, world, engine, paintMapTile, showToast);

    const season = SEASONS[world.seasonIndex];

    world.weatherTimer -= dt;
    if (world.weatherTimer <= 0) {
        world.weatherTimer = 110 + Math.random() * 120;
        transitionWeather(season, world, showToast);
    }

    const px = Math.floor(player.pos.x);
    const py = Math.floor(player.pos.y);
    const pz = Math.floor(player.pos.z);

    // Detect enclosed cave/shelter using solid roof check + voxel skylight
    let isUnderground = false;
    const surfEst = sampleTerrainAt ? sampleTerrainAt(px, pz, world.seasonIndex).surfaceY : (WATER_Y || 32);
    if (py < surfEst - 2) {
        if (window.AE.getVoxelLightLevel) {
            const ll = window.AE.getVoxelLightLevel(world, px, py + 1, pz);
            if (ll.sky <= 2) isUnderground = true;
        }
        if (!isUnderground && window.AE.isSolidBlock && window.AE.getVoxel) {
            const maxH = CHUNK_HEIGHT || 128;
            for (let y = py + 2; y < maxH; y++) {
                if (window.AE.isSolidBlock(window.AE.getVoxel(world, px, y, pz))) {
                    isUnderground = true;
                    break;
                }
            }
        }
    }
    world.isUnderground = isUnderground;
    world.inIndoorShelter = (!isUnderground && window.AE.checkIndoorShelter) ? window.AE.checkIndoorShelter(world, player) : false;
    const isSheltered = isUnderground || world.inIndoorShelter;

    // Biome-aware local weather: NEVER rains in Deserts/Salt Flats/Mesas, snows on icy peaks!
    const pTile = world.tiles.get(`${px},${pz}`);
    const curBiome = pTile ? pTile.biome : sampleTerrainAt(px, pz, world.seasonIndex).biome;
    const isArid = ARID_BIOMES.has(curBiome);
    const isColdBiome = COLD_BIOMES.has(curBiome) || (player.pos.y >= (WATER_Y || 32) + 46);

    let localMode = 'clear';
    if (world.weather.precip > 0) {
        if (isArid) {
            localMode = (world.weather === WEATHER_TYPES.STORM || world.weather === WEATHER_TYPES.BLIZZARD) ? 'sandstorm' : 'dust';
        } else if (isColdBiome || world.weather.precip >= 3) {
            localMode = 'snow';
        } else {
            localMode = 'rain';
        }
    }
    // Gradual Rain / Snow Ramp-In & Ramp-Out (builds up & tapers off smoothly over ~16s instead of popping!)
    const targetPrecip = localMode === 'clear' ? 0.0 : (world.weather.precip >= 2 ? 1.0 : 0.72);
    if (localMode !== 'clear') world._lastPrecipMode = localMode;
    const prevInt = world.precipIntensity || 0.0;
    const rampRate = dt / 16.0;
    if (targetPrecip > prevInt) world.precipIntensity = Math.min(targetPrecip, prevInt + rampRate);
    else world.precipIntensity = Math.max(targetPrecip, prevInt - rampRate);
    world.localWeatherMode = world.precipIntensity > 0.015 ? (world._lastPrecipMode || localMode) : 'clear';

    // Realistic Altitude-Coupled Wind Physics:
    // Dead calm (0.0x) inside caves, gentle surface breeze (0.95x), howling alpine gales (2.5x) on high peaks!
    const seaY = WATER_Y || 32;
    const altAboveSea = Math.max(0, player.pos.y - seaY);
    // Sheltered low valleys (0.55x) -> open plains (0.95x) -> alpine ridges & peaks (up to 2.6x)
    const altWindFactor = isUnderground
        ? 0.0
        : (world.inIndoorShelter ? 0.20 : THREE.MathUtils.clamp(0.55 + (altAboveSea / 44) * 1.85, 0.55, 2.6));

    world.altitudeWindFactor = altWindFactor;
    world.windAngle = Math.sin(world.timeOfDay * 0.42) * 0.75 + Math.cos(world.timeOfDay * 0.17) * 0.45;
    const baseWind = world.weather.windBase + Math.sin(world.timeOfDay * 0.7) * 4;
    world.windSpeed = Math.max(0, baseWind * altWindFactor);
    soundEngine.updateWind(world.windSpeed, world.timeOfDay, dt, altWindFactor, isUnderground);

    // Realistic temperature: season + biome + diurnal + altitude lapse rate (-0.14°C/m above sea) + windchill
    const diurnal = -Math.cos(((world.timeOfDay - 3) / 24) * Math.PI * 2);
    const biomeTempOff = isArid ? 9 : (isColdBiome ? -10 : 0);
    const altitudeDrop = isUnderground ? 0 : -(altAboveSea * 0.14);
    const windchillDrop = isSheltered ? 0 : -(Math.max(0, world.windSpeed - 14) * 0.18);
    if (isUnderground) {
        const deepHeat = player.pos.y < 14 ? (14 - player.pos.y) * 1.6 : 0;
        world.ambientTemp = 9 + deepHeat;
    } else {
        const shelterWarmth = world.inIndoorShelter ? 4.8 : 0;
        const wetChill = (window.AE.computeWetnessChillC && !isSheltered) ? window.AE.computeWetnessChillC(player.wetness || 0) : 0;
        world.ambientTemp = season.baseTemp + biomeTempOff + diurnal * 6.5 + world.weather.tempMod + altitudeDrop + windchillDrop + shelterWarmth + wetChill;
    }
    if (world.inIndoorShelter && player.wetness > 0) {
        player.wetness = Math.max(0, player.wetness - dt * 0.14);
    }

    // Storm Lightning & Realistic Thunder Foley (only during wet surface storms)
    if (world.lightningFlash > 0) {
        world.lightningFlash = Math.max(0, world.lightningFlash - dt * 3.8);
    }
    if (localMode === 'rain' && world.weather === WEATHER_TYPES.STORM) {
        lightningCooldown -= dt;
        if (lightningCooldown <= 0) {
            lightningCooldown = 10 + Math.random() * 14;
            world.lightningFlash = 1.0;
            if (soundEngine.playThunder) soundEngine.playThunder();
            else soundEngine.playTone(46, 0.85, 'triangle', 0.07);
        }
    }

    const sunAngle = ((world.timeOfDay - 6) / 24) * Math.PI * 2;
    const sunHeight = Math.sin(sunAngle);
    _sunDir.set(Math.cos(sunAngle) * 0.85, sunHeight, 0.38).normalize();

    const snapStep = 2.0;
    const snapX = Math.round(player.pos.x / snapStep) * snapStep;
    const snapY = Math.round(player.pos.y / snapStep) * snapStep;
    const snapZ = Math.round(player.pos.z / snapStep) * snapStep;
    engine.dirLight.position.set(
        snapX + _sunDir.x * 56,
        snapY + Math.max(18, Math.abs(sunHeight) * 56),
        snapZ + _sunDir.z * 56
    );
    engine.dirLight.target.position.set(snapX, snapY, snapZ);
    engine.dirLight.target.updateMatrixWorld();

    const daylight = THREE.MathUtils.clamp((sunHeight + 0.18) / 0.62, 0.0, 1.0);
    const nightFactor = 1.0 - daylight;
    const golden = Math.exp(-Math.pow((sunHeight - 0.08) / 0.22, 2));
    const overcastLevel = (world.weather === WEATHER_TYPES.STORM || world.weather === WEATHER_TYPES.BLIZZARD)
        ? 0.92
        : (world.weather.precip > 0 ? 0.68 : (world.weather === WEATHER_TYPES.OVERCAST ? 0.38 : 0.0));
    const weatherDim = (world.weather === WEATHER_TYPES.STORM || world.weather === WEATHER_TYPES.BLIZZARD)
        ? 0.56
        : (world.weather.precip > 0 ? 0.76 : (world.weather === WEATHER_TYPES.OVERCAST ? 0.88 : 1.0));
    const flashBoost = (world.lightningFlash || 0) * 1.4;

    if (sunHeight > -0.1) {
        engine.dirLight.color.setHex(world.lightningFlash > 0.2 ? 0xd4e6ff : (golden > 0.32 ? 0xff9e4a : 0xffe8bc));
        engine.dirLight.intensity = (0.75 + daylight * 3.4) * weatherDim + flashBoost * 2.4;
    } else {
        engine.dirLight.color.setHex(world.lightningFlash > 0.2 ? 0xd4e6ff : 0x6f98cc);
        engine.dirLight.intensity = 0.65 * weatherDim + flashBoost * 2.0;
    }

    // Gentle rain darkening (~16% dimmer in heavy rain: moody without getting too dark)
    const rainDim = 1.0 - (world.precipIntensity || 0) * 0.16;

    // Unified cave-style lighting across both overworld and caves: soft, even, readable without harsh glare
    if (isUnderground) {
        engine.hemiLight.intensity = 0.26 + flashBoost * 0.08;
        engine.hemiLight.color.setHex(0x465c78);
        cTmpGround.setHex(0x222933);
    } else {
        engine.hemiLight.intensity = (0.34 + daylight * 0.52) * rainDim + flashBoost * 0.35;
        engine.hemiLight.color.setHex(nightFactor > 0.6 ? 0x3b5882 : (golden > 0.38 ? 0xb9a0d0 : 0x9db9e6));
        cTmpGround.copy(cGroundNight).lerp(cGroundDay, daylight).lerp(cGroundDusk, golden * 0.55);
        cTmpGround.multiplyScalar(0.72);
    }
    engine.hemiLight.groundColor.copy(cTmpGround);

    cTmpTop.copy(cNightTop).lerp(cDayTop, daylight).lerp(cDuskTop, golden * 0.55);
    cTmpMid.copy(cNightMid).lerp(cDayMid, daylight).lerp(cDuskMid, golden * 0.62);
    cTmpHor.copy(cNightHor).lerp(cDayHor, daylight).lerp(cDuskHor, golden * 0.72);

    if (localMode === 'sandstorm' || localMode === 'dust') {
        const sMix = localMode === 'sandstorm' ? 0.72 : 0.38;
        cTmpHor.lerp(cSandHor, sMix * Math.max(0.35, daylight));
        cTmpMid.lerp(cSandHor, sMix * 0.62 * Math.max(0.35, daylight));
        cTmpTop.lerp(cSandHor, sMix * 0.48 * Math.max(0.35, daylight));
    } else if (overcastLevel > 0.01) {
        cTmpHor.lerp(cStormHor, overcastLevel * 0.56 * Math.max(0.25, daylight));
        cTmpMid.lerp(cStormHor, overcastLevel * 0.50 * Math.max(0.25, daylight));
        cTmpTop.lerp(cStormHor, overcastLevel * 0.44 * Math.max(0.25, daylight));
    }
    if (world.lightningFlash > 0.05) {
        cTmpHor.lerp(cWhite, world.lightningFlash * 0.45);
        cTmpMid.lerp(cWhite, world.lightningFlash * 0.40);
        cTmpTop.lerp(cWhite, world.lightningFlash * 0.35);
    }

    engine.skyUniforms.uTopColor.value.copy(cTmpTop);
    if (engine.skyUniforms.uMidColor) engine.skyUniforms.uMidColor.value.copy(cTmpMid);
    engine.skyUniforms.uHorizonColor.value.copy(cTmpHor);
    engine.skyUniforms.uSunDir.value.copy(_sunDir);
    engine.skyUniforms.uSunColor.value.setHex(golden > 0.35 ? 0xf5ab6c : 0xfff0d4);
    engine.skyUniforms.uNightFactor.value = nightFactor;
    if (engine.skyUniforms.uGoldenFactor) engine.skyUniforms.uGoldenFactor.value = golden;
    if (engine.skyUniforms.uOvercast) engine.skyUniforms.uOvercast.value = overcastLevel;

    if (engine.envUniforms && engine.envUniforms.uSkyHorizon) {
        engine.envUniforms.uSkyHorizon.value.copy(cTmpHor);
    }
    if (engine.envUniforms && engine.envUniforms.uSkyTint) {
        engine.envUniforms.uSkyTint.value.copy(cTmpMid).lerp(cTmpHor, 0.45);
    }
    if (engine.envUniforms && engine.envUniforms.uSunDir) {
        engine.envUniforms.uSunDir.value.copy(_sunDir);
    }
    if (engine.envUniforms && engine.envUniforms.uCloudCover) {
        const targetCover = isUnderground ? 0.0 : (overcastLevel > 0.05 ? (0.55 + overcastLevel * 0.40) : 0.38);
        engine.envUniforms.uCloudCover.value = THREE.MathUtils.lerp(engine.envUniforms.uCloudCover.value, targetCover, Math.min(1, dt * 1.2));
    }
    if (engine.envUniforms && engine.envUniforms.uCloudOffset) {
        const driftSpd = Math.max(0.015, (world.windSpeed || 8) * 0.0038) * dt;
        engine.envUniforms.uCloudOffset.value.x -= Math.cos(world.windAngle || 0) * driftSpd;
        engine.envUniforms.uCloudOffset.value.y -= Math.sin(world.windAngle || 0) * driftSpd;
    }
    if (engine.envUniforms && engine.envUniforms.uDaylight) {
        engine.envUniforms.uDaylight.value = isUnderground ? 0.0 : daylight;
    }
    if (engine.updateSkyIBL) {
        engine.updateSkyIBL(_sunDir, daylight, nightFactor, golden, overcastLevel, isUnderground);
    }
    if (engine.envUniforms && engine.envUniforms.uCaveAmbient) {
        const targetCaveAmb = isUnderground ? 0.72 : ((nightFactor * 0.12) * rainDim);
        engine.envUniforms.uCaveAmbient.value = THREE.MathUtils.lerp(
            engine.envUniforms.uCaveAmbient.value,
            targetCaveAmb,
            Math.min(1, dt * 4.5)
        );
    }
    // Smooth outdoor surface wetness (darkens & adds rain sheen during showers, dries slowly after)
    if (engine.envUniforms && engine.envUniforms.uWetness) {
        const rainingNow = (world.localWeatherMode === 'rain' && (world.precipIntensity || 0) > 0.05);
        const targetWet = (isUnderground || world.inIndoorShelter) ? 0.0 : (rainingNow ? Math.min(1.0, (world.precipIntensity || 0) * 1.1) : 0.0);
        const wetRate = targetWet > engine.envUniforms.uWetness.value ? 0.12 : 0.045;
        engine.envUniforms.uWetness.value = THREE.MathUtils.lerp(engine.envUniforms.uWetness.value, targetWet, Math.min(1, dt * wetRate));
    }

    engine.starMat.opacity = Math.max(0, (nightFactor - 0.32) * 1.45) * (1.0 - overcastLevel * 0.85);
    engine.cloudMat.color.copy(cTmpHor).lerp(cWhite, 0.8 * daylight * (1.0 - overcastLevel * 0.35));
    engine.cloudMat.emissiveIntensity = daylight * (1.0 - overcastLevel * 0.6);
    engine.cloudMat.opacity = THREE.MathUtils.clamp(0.90 - nightFactor * 0.5, 0.4, 0.92);

    if (isUnderground) {
        engine.scene.background.setHex(0x141922);
        engine.scene.fog.color.setHex(0x141922);
        engine.scene.fog.density = 0.016;
    } else {
        engine.scene.background.copy(cTmpHor);
        engine.scene.fog.color.copy(cTmpHor);
        const baseFog = localMode === 'sandstorm' ? 0.022 : (localMode === 'dust' ? 0.014 : world.weather.fogDensity);
        const qualityFogScale = engine.qualityFogScale || 1.0;
        // Subtle morning/twilight haze & humid/mountain atmosphere (keeps foreground crystal clear)
        const isDawnMist = world.timeOfDay >= 4.5 && world.timeOfDay <= 8.0;
        const timeMistBoost = isDawnMist ? 1.12 : (golden > 0.35 ? 1.08 : 1.0);
        const biomeMistBoost = (curBiome === BIOMES.CYPRESS_SWAMP || curBiome === BIOMES.PEAT_BOG || curBiome === BIOMES.TROPICAL_JUNGLE || curBiome === BIOMES.ANCIENT_GROVE)
            ? 1.12
            : ((curBiome === BIOMES.ALPINE || curBiome === BIOMES.SNOW_PEAK || curBiome === BIOMES.GLACIAL_ICE_PEAKS) ? 1.08 : 1.0);
        const isoFogScale = (engine.camState && engine.camState.mode === 'iso') ? 0.52 : 1.0;
        engine.scene.fog.density = Math.min(0.030, 0.72 * baseFog * qualityFogScale * timeMistBoost * biomeMistBoost * isoFogScale);
    }

    // Wire organic rain ambience with smooth cave-depth fade (audible near cave mouths, fades to silence deep underground)
    if (soundEngine.updateRain) {
        const rawRain = (world.localWeatherMode === 'rain') ? (world.precipIntensity || 0) : 0.0;
        let rainScale = 1.0;
        let rainMuffle = 1.0;
        if (isUnderground) {
            const skyL = window.AE.getVoxelLightLevel ? window.AE.getVoxelLightLevel(world, px, py + 1, pz).sky : 0;
            // Skylight decays -1 per block into caves: audible near entrance, smoothly silent past ~12-15 blocks deep
            rainScale = skyL > 1 ? Math.pow((skyL - 1) / 14, 1.4) * 0.82 : 0.0;
            rainMuffle = 0.32 + (skyL / 15) * 0.58;
        } else if (world.inIndoorShelter) {
            rainScale = 0.40;
            rainMuffle = 0.55;
        }
        soundEngine.updateRain(rawRain * rainScale, dt, false, rainMuffle);
    }
    if (soundEngine.updateCampfire && world.structures) {
        let nearestFire = 999;
        for (let i = 0; i < world.structures.length; i++) {
            const st = world.structures[i];
            if (st.type === 'campfire' || st.type === 'bloomery') {
                const d = st.pos.distanceTo(player.pos);
                if (d < nearestFire) nearestFire = d;
            }
        }
        soundEngine.updateCampfire(nearestFire < 18 ? Math.max(0, 1 - nearestFire / 18) : 0, dt);
        // Atmospheric Steam FX: wet player drying by fire OR rain hitting hot campfires/bloomeries
        if (particles && particles.spawnAmbientMote) {
            if (nearestFire < 5.5 && (player.wetness || 0) > 0.15 && Math.random() < dt * 4.5) {
                _firefly.set(player.pos.x + (Math.random() - 0.5) * 0.45, player.pos.y + 0.85 + Math.random() * 0.4, player.pos.z + (Math.random() - 0.5) * 0.45);
                particles.spawnAmbientMote(_firefly, 0xdbe9f4, 0.72, 1.55, 0.95);
            }
            if (world.localWeatherMode === 'rain' && (world.precipIntensity || 0) > 0.15 && Math.random() < dt * 5.0) {
                for (let i = 0; i < world.structures.length; i++) {
                    const st = world.structures[i];
                    if ((st.type === 'campfire' || st.type === 'bloomery') && st.pos.distanceTo(player.pos) < 22) {
                        _firefly.set(st.pos.x + (Math.random() - 0.5) * 0.6, st.pos.y + 0.75, st.pos.z + (Math.random() - 0.5) * 0.6);
                        particles.spawnAmbientMote(_firefly, 0xe2eef8, 0.92, 1.85, 1.15);
                        break;
                    }
                }
            }
        }
    }

    if (soundEngine.updateRiver) {
        let riverProx = 0;
        if (!isUnderground && pTile) {
            if (pTile.biome && pTile.biome.liquid) riverProx = 1.0;
            else if (pTile.riverProximity) riverProx = Math.min(1, pTile.riverProximity * 1.15);
        }
        soundEngine.updateRiver(riverProx, dt);
    }

    // Falling leaves & redwood needles drifting down from large/wide trees!
    if (!isUnderground && particles && particles.spawnFallingLeaf && Math.random() < (season.name === 'Autumn' ? 0.24 : 0.12)) {
        const px0 = Math.floor(player.pos.x);
        const pz0 = Math.floor(player.pos.z);
        for (let tries = 0; tries < 4; tries++) {
            const tx = px0 + Math.floor((Math.random() - 0.5) * 28);
            const tz = pz0 + Math.floor((Math.random() - 0.5) * 28);
            const prop = world.propGrid && world.propGrid.get(`${tx},${tz}`);
            if (prop && prop.hasFallingLeaves) {
                const leafCol = prop.type === 'redwood_tree' ? 0x2a5732
                    : (prop.type === 'birch_tree' || season.name === 'Autumn' ? 0xd99b26
                    : (prop.type === 'jungle_tree' ? 0x2c7834 : (season.leafTint ? season.leafTint.getHex() : 0x456b38)));
                const crownH = prop.canopyHeight || prop.canopyY || (prop.type === 'redwood_tree' ? 15 : (prop.type === 'jungle_tree' ? 12 : 5.2));
                _firefly.set(
                    prop.pos.x + (Math.random() - 0.5) * 3.8,
                    prop.pos.y + crownH + (Math.random() - 0.5) * 1.4,
                    prop.pos.z + (Math.random() - 0.5) * 3.8
                );
                particles.spawnFallingLeaf(_firefly, leafCol);
                break;
            }
        }
    }

    // Dusk & Night Fireflies (not underground, not in arid deserts or winter)
    if (!isUnderground && nightFactor > 0.45 && !isArid && season.name !== 'Winter' && world.weather.precip === 0 && Math.random() < 0.18) {
        _firefly.set(
            player.pos.x + (Math.random() - 0.5) * 20,
            player.pos.y + 0.6 + Math.random() * 1.4,
            player.pos.z + (Math.random() - 0.5) * 20
        );
        particles.spawnAmbientMote(_firefly, 0xcbd993, 0.12, 2.2, 0.65);
    }

    berryTickAccum += dt;
    if (berryTickAccum >= 1.0) {
        const step = berryTickAccum * season.floraRate;
        berryTickAccum = 0;
        for (let i = 0; i < world.berryBushes.length; i++) {
            const p = world.berryBushes[i];
            if (!p.hasFruit) {
                p.regrowTimer += step;
                if (p.regrowTimer >= 42 && season.name !== 'Winter') {
                    p.hasFruit = true;
                    p.regrowTimer = 0;
                    setBerryFruitVisibility(p, true);
                }
            }
        }
    }
}

function transitionWeather(season, world, showToast) {
    const r = Math.random();
    let next = WEATHER_TYPES.CLEAR;
    if (season.name === 'Winter') {
        next = r < 0.35 ? WEATHER_TYPES.CLEAR : r < 0.60 ? WEATHER_TYPES.OVERCAST : r < 0.85 ? WEATHER_TYPES.SNOW : WEATHER_TYPES.BLIZZARD;
    } else if (season.name === 'Autumn' || season.name === 'Spring') {
        next = r < 0.48 ? WEATHER_TYPES.CLEAR : r < 0.72 ? WEATHER_TYPES.OVERCAST : r < 0.90 ? WEATHER_TYPES.RAIN : WEATHER_TYPES.STORM;
    } else {
        next = r < 0.65 ? WEATHER_TYPES.CLEAR : r < 0.85 ? WEATHER_TYPES.OVERCAST : WEATHER_TYPES.STORM;
    }
    if (next !== world.weather) {
        world.weather = next;
        showToast(`Weather front shifting: ${next.name}`);
    }
}

function applySeasonTransition(world, engine, paintMapTile, showToast) {
    const season = SEASONS[world.seasonIndex];
    const isWinter = season.name === 'Winter';
    world.waterFrozen = isWinter;
    if (isWinter) world.codex.reachedWinter = true;
    showToast(`${season.name} has arrived.${isWinter ? ' Lakes are freezing solid.' : ''}`);

    world.seasonRebuildQueue = Array.from(world.chunks.values()).map(c => ({ cx: c.cx, cz: c.cz }));

    world.animals.forEach(a => {
        if ((a.species === 'hare' || a.species === 'arctic_fox') && a.coatMeshes) {
            const hex = isWinter ? 0xe2e8f0 : 0x9c8e7e;
            a.coatColor = hex;
            a.coatMeshes.forEach(m => m.material.color.setHex(hex));
        }
    });
}

    Object.assign(window.AE, { advanceWorldTime, updateClimateAndAtmosphere, applySeasonTransition });
})();
