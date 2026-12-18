// Module: src/entities/projectiles.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD — Ballistic Fletched Arrows (3D Voxel Collision, Wind Drift, Crits)
// ============================================================================

const { getVoxel, isSolidBlock } = window.AE;
const { soundEngine } = window.AE;

const _lookTmp = new THREE.Vector3();
const _prevPos = new THREE.Vector3();
const _segDir = new THREE.Vector3();

function createArrowMesh() {
    const MT = window.AE && window.AE.MT;
    const g = new THREE.Group();
    const shaftMat  = MT ? MT.mat('wood', 0xb8844c, { style: 'handle' }) : new THREE.MeshLambertMaterial({ color: 0xb8844c });
    const steelMat  = MT ? MT.mat('metal', 0xb6c4d4, { style: 'steel', shininess: 95 }) : new THREE.MeshPhongMaterial({ color: 0xb6c4d4, shininess: 85 });
    const collarMat = MT ? MT.mat('metal', 0x3a404a, { style: 'iron' }) : new THREE.MeshLambertMaterial({ color: 0x3a404a });
    const fletchRed = MT ? MT.mat('feathers', 0xc93b2b, { accent: 0xe66550, style: 'wing', side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ color: 0xc93b2b, side: THREE.DoubleSide });
    const fletchWht = MT ? MT.mat('feathers', 0xede8dc, { style: 'wing', side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ color: 0xede8dc, side: THREE.DoubleSide });

    // Tapered cylindrical ash shaft along Z
    const shaft = new THREE.Mesh(MT ? MT.cylGeo(0.015, 0.013, 0.62, 8, 2.5) : new THREE.BoxGeometry((Math.max(0.015, 0.013) * 1.72), 0.62, (Math.max(0.015, 0.013) * 1.72)), shaftMat);
    shaft.rotation.x = Math.PI * 0.5;
    g.add(shaft);

    // Iron binding collar + broadhead steel tip
    const collar = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.019, 0.017) * 1.72), 0.04, (Math.max(0.019, 0.017) * 1.72)), collarMat);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.z = 0.29;
    g.add(collar);

    const tip = new THREE.Mesh(new THREE.BoxGeometry(((0.036) * 1.55), 0.13, ((0.036) * 1.55)), steelMat);
    tip.rotation.x = Math.PI * 0.5;
    tip.scale.set(1.15, 1.0, 0.48);
    tip.position.z = 0.36;
    g.add(tip);

    // Sinew wrap + 3 angled radial fletching vanes
    const wrap = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.017, 0.017) * 1.72), 0.035, (Math.max(0.017, 0.017) * 1.72)), collarMat);
    wrap.rotation.x = Math.PI * 0.5;
    wrap.position.z = -0.29;
    g.add(wrap);

    const vaneGeo = MT ? MT.boxGeo(0.008, 0.055, 0.13, 2.5) : new THREE.BoxGeometry(0.008, 0.055, 0.13);
    for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const vPivot = new THREE.Group();
        vPivot.rotation.z = ang;
        const vane = new THREE.Mesh(vaneGeo, i === 0 ? fletchRed : fletchWht);
        vane.position.set(0, 0.034, -0.23);
        vPivot.add(vane);
        g.add(vPivot);
    }
    return g;
}

function createBoltMesh() {
    const MT = window.AE && window.AE.MT;
    const g = new THREE.Group();
    const shaftMat = MT ? MT.mat('wood', 0x5c3a1e, { style: 'handle' }) : new THREE.MeshLambertMaterial({ color: 0x5c3a1e });
    const steelMat = MT ? MT.mat('metal', 0xd5dde8, { style: 'steel', shininess: 95 }) : new THREE.MeshPhongMaterial({ color: 0xd5dde8, shininess: 90 });
    const shaft = new THREE.Mesh(MT ? MT.cylGeo(0.017, 0.015, 0.42, 8, 2.0) : new THREE.BoxGeometry((Math.max(0.017, 0.015) * 1.72), 0.42, (Math.max(0.017, 0.015) * 1.72)), shaftMat);
    shaft.rotation.x = Math.PI * 0.5;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(((0.038) * 1.55), 0.14, ((0.038) * 1.55)), steelMat);
    tip.rotation.x = Math.PI * 0.5;
    tip.position.z = 0.25;
    g.add(shaft, tip);
    return g;
}

function fireArrow(player, world, engine, dirVec, chargeRatio, isRecurve = false, isBolt = false, weaponSlot = null) {
    const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
    const infusion = weaponSlot && weaponSlot.infusion ? weaponSlot.infusion : null;
    const weaponDef = weaponSlot && window.AE.ITEMS && window.AE.ITEMS[weaponSlot.id] ? window.AE.ITEMS[weaponSlot.id] : null;
    const speedMult = (isBolt ? 1.45 : (isRecurve ? 1.35 : 1.0)) * (profMods && profMods.rangedSpeedBonus ? (1 + profMods.rangedSpeedBonus) : 1.0) * (infusion === 'crystal' ? 1.10 : 1.0);
    const speed = (isBolt ? 32 : (18 + chargeRatio * 20)) * speedMult;
    const spawnPos = new THREE.Vector3(
        player.pos.x,
        player.pos.y + (player.isCrouching ? 0.78 : 1.12),
        player.pos.z
    );

    const mesh = isBolt ? createBoltMesh() : createArrowMesh();
    mesh.position.copy(spawnPos);
    _lookTmp.copy(spawnPos).add(dirVec);
    mesh.lookAt(_lookTmp);
    engine.fxGroup.add(mesh);

    const vel = dirVec.clone().normalize().multiplyScalar(speed);
    vel.y += isBolt ? 0.14 : (0.45 + chargeRatio * 0.65);

    const baseDmg = isBolt
        ? ((weaponDef && weaponDef.damage ? weaponDef.damage : 42) * 1.15)
        : ((24 + chargeRatio * 34) * (isRecurve ? 1.35 : 1.0));
    const stealthMult = player.isCrouching ? (1.85 + (profMods ? (profMods.stealthCritBonus || 0) : 0)) : 1.0;
    const rangedBonus = 1 + (profMods ? (profMods.rangedDmgBonus || 0) : 0);

    world.projectiles.push({
        mesh,
        pos: spawnPos,
        vel,
        gravity: isBolt ? 4.2 : 11.5,
        isBolt,
        infusion,
        armorPierce: isBolt ? (weaponDef && weaponDef.armorPierce ? weaponDef.armorPierce : 0.45) : 0.08,
        damage: Math.round(baseDmg * stealthMult * rangedBonus),
        isStealth: player.isCrouching,
        playerRef: player,
        stuck: false,
        life: 3.6
    });

    if (isBolt && soundEngine.playCrossbowLoose) soundEngine.playCrossbowLoose();
    else soundEngine.playBowLoose();
}

function applyProjectileHit(p, target, isDungeon, world, engine, particles, killAnimalCb, spawnPopupCb, showToast) {
    const player = p.playerRef || null;
    const profMods = (player && window.AE.getProfessionModifiers) ? window.AE.getProfessionModifiers(player) : {};
    const runePow = profMods.infusionPowerMult || 1.0;
    let dmg = p.damage;
    if (isDungeon && (p.infusion === 'silver' || profMods.dungeonDmgBonus)) {
        const silverBonus = p.infusion === 'silver' ? (0.35 * runePow) : 0;
        dmg *= (1 + silverBonus + (profMods.dungeonDmgBonus || 0));
    }
    const rawDef = target.defense || 0;
    const effDef = rawDef * Math.max(0, 1 - (p.armorPierce || 0));
    const finalDmg = Math.max(1, Math.round(dmg * (1 - effDef)));

    target.hp -= finalDmg;
    target.flashTimer = 0.16;
    if (!isDungeon) target.fear = 100;

    if (window.AE.applyStatusEffect) {
        if (p.infusion === 'sulfur') window.AE.applyStatusEffect(target, 'burn', { timer: 4.0 * runePow, dps: Math.round(10 * runePow) });
        if (p.infusion === 'crystal') window.AE.applyStatusEffect(target, 'chill', { timer: 4.0 * runePow, slowPct: 0.40 });
    }
    if (p.infusion === 'silver' && isDungeon && player) {
        player.hp = Math.min(player.maxHp || 100, player.hp + Math.round(4 * runePow));
    }
    if (p.infusion === 'electrum' && player) {
        player.stamina = Math.min(player.maxStamina || 100, player.stamina + Math.round(10 * runePow));
    }

    particles.spawnBurst(target.pos.clone ? target.pos.clone().add(new THREE.Vector3(0, 0.7, 0)) : target.pos, p.isBolt ? 0xf59e0b : 0xb83838, 9);
    soundEngine.playTone(155, 0.14, 'sawtooth', 0.1);
    engine.addShake(0.14);

    if (spawnPopupCb) {
        const popPos = target.pos.clone ? target.pos.clone().add(new THREE.Vector3(0, isDungeon ? 1.5 : 0.7, 0)) : target.pos;
        spawnPopupCb(popPos, p.isStealth ? `CRIT -${finalDmg}` : `-${finalDmg}`, p.isStealth ? 'crit' : 'dmg');
    }

    if (!isDungeon && target.diet === 'carnivore' && window.AE.aggroAnimalAndPack) {
        window.AE.aggroAnimalAndPack(target, world, null);
    }
    if (p.isStealth && player && window.AE.recordProfEvent) {
        window.AE.recordProfEvent(player, 'stealthCrits', 1, showToast);
    }

    if (target.hp <= 0) {
        if (isDungeon) {
            if (window.AE.handleDungeonEnemyDeath) {
                window.AE.handleDungeonEnemyDeath(target, player, world, engine, world._onInventoryChange, spawnPopupCb, showToast);
            } else {
                if (target.mesh) engine.entitiesGroup.remove(target.mesh);
                const idx = world.dungeonEnemies.indexOf(target);
                if (idx >= 0) world.dungeonEnemies.splice(idx, 1);
            }
        } else if (killAnimalCb) {
            killAnimalCb(target);
            if (showToast) showToast(`${p.isStealth ? 'Stealth kill — ' : ''}Felled ${target.title}.`);
        }
        if (profMods.cureOnKill && player) {
            player.bleeding = 0;
            player.infection = 0;
        }
        if (player && window.AE.recordProfEvent) {
            window.AE.recordProfEvent(player, 'totalKills', 1, showToast);
            window.AE.recordProfEvent(player, 'killsRanged', 1, showToast);
            if (p.isStealth) window.AE.recordProfEvent(player, 'stealthKills', 1, showToast);
            if (isDungeon) {
                window.AE.recordProfEvent(player, 'killsDungeon', 1, showToast);
                if (target.kind === 'ruin_sentinel' || target.kind === 'ancient_warden') window.AE.recordProfEvent(player, 'bossOrSentinelKills', 1, showToast);
                if (target.kind === 'ancient_warden') window.AE.recordProfEvent(player, 'wardenBossKills', 1, showToast);
            }
        }
    }
}

function updateProjectiles(dt, world, engine, particles, getTileAt, killAnimalCb, spawnPopupCb, showToast) {
    const windX = Math.cos(world.windAngle) * world.windSpeed * 0.05;
    const windZ = Math.sin(world.windAngle) * world.windSpeed * 0.05;

    for (let i = world.projectiles.length - 1; i >= 0; i--) {
        const p = world.projectiles[i];
        p.life -= dt;
        if (p.life <= 0) {
            engine.fxGroup.remove(p.mesh);
            world.projectiles.splice(i, 1);
            continue;
        }
        if (p.stuck) continue;

        _prevPos.copy(p.pos);
        p.vel.y -= (p.gravity !== undefined ? p.gravity : 11.5) * dt;
        p.vel.x += windX * (p.isBolt ? 0.35 : 1.0) * dt;
        p.vel.z += windZ * (p.isBolt ? 0.35 : 1.0) * dt;

        p.pos.addScaledVector(p.vel, dt);
        p.mesh.position.copy(p.pos);
        _lookTmp.copy(p.pos).add(p.vel);
        p.mesh.lookAt(_lookTmp);

        let hit = false;
        for (const a of world.animals) {
            if (a.hp <= 0) continue;
            const hitRadius = a.species === 'bear' ? 1.15 : (a.species === 'hare' ? 0.62 : 0.86);
            const dx = p.pos.x - a.pos.x;
            const dz = p.pos.z - a.pos.z;
            const dy = p.pos.y - (a.pos.y + 0.55);
            if (dx * dx + dz * dz < hitRadius * hitRadius && Math.abs(dy) < 0.92) {
                applyProjectileHit(p, a, false, world, engine, particles, killAnimalCb, spawnPopupCb, showToast);
                engine.fxGroup.remove(p.mesh);
                world.projectiles.splice(i, 1);
                hit = true;
                break;
            }
        }
        if (!hit && Array.isArray(world.dungeonEnemies)) {
            for (let j = world.dungeonEnemies.length - 1; j >= 0; j--) {
                const de = world.dungeonEnemies[j];
                if (!de || de.hp <= 0) continue;
                const hr = (de.kind === 'ruin_sentinel' || de.kind === 'ancient_warden') ? 1.15 : 0.85;
                const dx = p.pos.x - de.pos.x;
                const dz = p.pos.z - de.pos.z;
                const dy = p.pos.y - (de.pos.y + 0.95);
                if (dx * dx + dz * dz < hr * hr && Math.abs(dy) < 1.15) {
                    applyProjectileHit(p, de, true, world, engine, particles, killAnimalCb, spawnPopupCb, showToast);
                    engine.fxGroup.remove(p.mesh);
                    world.projectiles.splice(i, 1);
                    hit = true;
                    break;
                }
            }
        }
        if (hit) continue;

        // Continuous 3D segment DDA raycast — fast arrows NEVER tunnel through 1-block walls!
        const segLen = _prevPos.distanceTo(p.pos);
        let voxelHit = null;
        if (segLen > 0.001 && window.AE.raycastVoxel) {
            _segDir.subVectors(p.pos, _prevPos).divideScalar(segLen);
            voxelHit = window.AE.raycastVoxel(world, _prevPos, _segDir, segLen);
        }
        if (voxelHit || isSolidBlock(getVoxel(world, p.pos.x, p.pos.y, p.pos.z)) || p.pos.y <= 0.5) {
            if (voxelHit && voxelHit.dist !== undefined) {
                p.pos.copy(_prevPos).addScaledVector(_segDir, Math.max(0, voxelHit.dist - 0.04));
                p.mesh.position.copy(p.pos);
            }
            p.stuck = true;
            p.life = 1.6;
            particles.spawnBurst(p.pos, 0x9ca3af, 3);
        }
    }
}

    Object.assign(window.AE, { createArrowMesh, fireArrow, updateProjectiles });
})();
