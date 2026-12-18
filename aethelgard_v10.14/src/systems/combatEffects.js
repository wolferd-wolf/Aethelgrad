// Module: src/systems/combatEffects.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.0 — Unified Combat, Weapon Stats, Armor Mitigation,
// Runeforge Catalyst Infusions & Entity Status Effects
// ============================================================================

const INFUSION_DEFS = {
    sulfur: {
        id: 'sulfur', name: 'Ember Rune', catalyst: 'sulfur', count: 2, color: 0xf97316, hex: '#f97316',
        weaponDesc: 'Ignites foes (Burn 10 dmg/s for 4s).',
        armorDesc: '+35% Cold resistance & reflects minor Burn on hit.'
    },
    crystal: {
        id: 'crystal', name: 'Frost Rune', catalyst: 'crystal_shard', count: 2, color: 0x38bdf8, hex: '#38bdf8',
        weaponDesc: 'Chills foes (40% slow for 4s) & +10% reach/velocity.',
        armorDesc: '+12% Move/Dodge speed & chills melee attackers.'
    },
    silver: {
        id: 'silver', name: 'Lunar Rune', catalyst: 'silver_ingot', count: 1, color: 0xe2e8f0, hex: '#e2e8f0',
        weaponDesc: '+35% dmg vs Dungeon/Cave foes & +4 HP drain on hit.',
        armorDesc: '-16% Dungeon/Cave damage taken & faster Bleed recovery.'
    },
    electrum: {
        id: 'electrum', name: 'Solar Rune', catalyst: 'gold_ingot', count: 1, color: 0xfbbf24, hex: '#fbbf24',
        weaponDesc: 'Restores +10 Stamina on hit & +15% critical chance.',
        armorDesc: '+20% Stamina regen & +3°C passive warmth.'
    }
};

const ARMOR_SET_BONUSES = {
    hide:     { name: 'Ranger Hide Set',    stamRegenBonus: 0.15, warmthBonus: 4 },
    copper:   { name: 'Prospector Set',     miningSpeedBonus: 0.12 },
    bronze:   { name: 'Vanguard Bronze Set',blockBonus: 0.20, staggerBonus: 0.15 },
    obsidian: { name: 'Volcanic Scale Set', critDmgBonus: 0.20, thornsDmg: 6 },
    iron:     { name: 'Bulwark Iron Set',   armorMitBonus: 0.08, bleedResist: 0.35 },
    steel:    { name: 'Knight Steel Set',   armorMitBonus: 0.12, parryDmgBonus: 0.25 }
};

function getEquippedArmorId(slotVal) {
    if (!slotVal) return null;
    return typeof slotVal === 'string' ? slotVal : slotVal.id;
}

function getActiveDefensiveRunes(player) {
    const counts = { sulfur: 0, crystal: 0, silver: 0, electrum: 0 };
    if (!player) return { counts, mults: { sulfur: 0, crystal: 0, silver: 0, electrum: 0 } };
    const worn = [player.equippedHelmet, player.equippedChest, player.equippedBoots, player.offhand];
    for (const piece of worn) {
        if (piece && typeof piece === 'object' && piece.infusion && counts[piece.infusion] !== undefined) {
            counts[piece.infusion]++;
        }
    }
    const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
    const runePow = (profMods && profMods.infusionPowerMult) ? profMods.infusionPowerMult : 1.0;
    const mults = {};
    for (const k of Object.keys(counts)) {
        // Capped at 2 active stacks: 1st = 1.0, 2nd = +0.5 -> 1.5 max
        const raw = counts[k] <= 0 ? 0 : (counts[k] === 1 ? 1.0 : 1.5);
        mults[k] = raw * runePow;
    }
    return { counts, mults };
}

function getCombinedArmorStats(player) {
    const ITEMS = window.AE.ITEMS || {};
    const helmId = getEquippedArmorId(player && player.equippedHelmet);
    const chestId = getEquippedArmorId(player && player.equippedChest);
    const bootId = getEquippedArmorId(player && player.equippedBoots);
    const cloakOn = Boolean(player && player.equippedCloak);

    const helmDef = helmId && ITEMS[helmId] ? ITEMS[helmId] : null;
    const chestDef = chestId && ITEMS[chestId] ? ITEMS[chestId] : null;
    const bootDef = bootId && ITEMS[bootId] ? ITEMS[bootId] : null;

    const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
    const runes = getActiveDefensiveRunes(player);

    let armorPct = (helmDef ? (helmDef.armorPct || 0) : 0)
        + (chestDef ? (chestDef.armorPct || 0) : 0)
        + (bootDef ? (bootDef.armorPct || 0) : 0);

    let activeSet = null;
    if (helmDef && chestDef && bootDef && helmDef.armorSet && helmDef.armorSet === chestDef.armorSet && chestDef.armorSet === bootDef.armorSet) {
        activeSet = helmDef.armorSet;
    }
    const setBonus = activeSet ? (ARMOR_SET_BONUSES[activeSet] || {}) : {};

    let warmthBonus = (helmDef ? (helmDef.warmthBonus || 0) : 0)
        + (chestDef ? (chestDef.warmthBonus || 0) : 0)
        + (bootDef ? (bootDef.warmthBonus || 0) : 0)
        + (cloakOn ? 14 : 3)
        + (setBonus.warmthBonus || 0)
        + (profMods ? (profMods.warmthBonus || 0) : 0)
        + Math.round(3 * (runes.mults.electrum || 0));

    armorPct += (profMods ? (profMods.armorMitBonus || 0) : 0) + (setBonus.armorMitBonus || 0);
    const rawArmorPct = Math.min(0.82, armorPct);
    const dungeonMitBonus = Math.min(0.36, 0.16 * (runes.mults.silver || 0));
    const totalDungeonMit = Math.min(0.82, rawArmorPct + dungeonMitBonus);

    return {
        helmId, chestId, bootId, cloakOn, activeSet, setBonus,
        armorPct: rawArmorPct,
        dungeonArmorPct: totalDungeonMit,
        warmthBonus,
        speedBonus: (bootDef ? (bootDef.speedBonus || 0) : 0) + 0.12 * (runes.mults.crystal || 0),
        dodgeBonus: (bootDef ? (bootDef.dodgeBonus || 0) : 0) + 0.08 * (runes.mults.crystal || 0),
        fallResist: bootDef ? (bootDef.fallResist || 0) : 0,
        fractureResist: bootDef ? (bootDef.fractureResist || 0) : 0,
        staggerResist: helmDef ? (helmDef.staggerResist || 0) : 0,
        bleedResist: Math.min(0.75, (setBonus.bleedResist || 0) + 0.25 * (runes.mults.silver || 0)),
        critBonus: (helmDef ? (helmDef.critBonus || 0) : 0) + (chestDef ? (chestDef.critBonus || 0) : 0),
        critDmgBonus: setBonus.critDmgBonus || 0,
        thornsDmg: (chestDef ? (chestDef.thornsDmg || 0) : 0) + (setBonus.thornsDmg || 0),
        coldResist: Math.min(0.75, 0.35 * (runes.mults.sulfur || 0)),
        stamRegenBonus: (setBonus.stamRegenBonus || 0) + 0.20 * (runes.mults.electrum || 0),
        runes
    };
}

function getEffectiveMaxDurability(player, itemOrId) {
    const ITEMS = window.AE.ITEMS || {};
    const id = (itemOrId && typeof itemOrId === 'object') ? itemOrId.id : itemOrId;
    const def = id && ITEMS[id] ? ITEMS[id] : null;
    if (!def || !def.maxDurability) return null;
    let maxDur = def.maxDurability;
    const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
    if (profMods) {
        if (def.blockPct && profMods.shieldDurMult) maxDur = Math.round(maxDur * profMods.shieldDurMult);
        else if (profMods.durabilityMult) maxDur = Math.round(maxDur * profMods.durabilityMult);
    }
    return maxDur;
}

function getWeaponCombatProfile(player, itemOrId) {
    const ITEMS = window.AE.ITEMS || {};
    const slotObj = (itemOrId && typeof itemOrId === 'object') ? itemOrId : null;
    const id = slotObj ? slotObj.id : itemOrId;
    const def = id && ITEMS[id] ? ITEMS[id] : null;
    if (!def) {
        return {
            id: null, def: null, weaponClass: 'unarmed', damage: 14, reach: 2.1,
            cooldown: 0.28, cleaveArc: 0, staggerPower: 0.1, armorPierce: 0,
            critMult: 1.4, innateBleed: 0, knockback: 0.45, infusion: null
        };
    }

    const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
    const armorStats = getCombinedArmorStats(player);
    const cls = def.weaponClass || (id.includes('spear') ? 'spear' : (id === 'axe' ? 'axe' : 'tool'));
    const infusion = slotObj && slotObj.infusion ? slotObj.infusion : null;

    let dmg = def.damage || 16;
    const eff = (window.AE.getToolEfficiency && id) ? window.AE.getToolEfficiency(player, slotObj || id) : 1.0;
    dmg *= eff;

    if (profMods) {
        if (cls === 'sword') dmg *= (1 + (profMods.swordDmgBonus || 0));
        if (cls === 'dagger') dmg *= (1 + (profMods.daggerDmgBonus || 0));
        if (cls === 'battleaxe' || cls === 'axe') dmg *= (1 + (profMods.axeDmgBonus || 0));
        if ((cls === 'bow' || cls === 'crossbow') && profMods.rangedDmgBonus) dmg *= (1 + profMods.rangedDmgBonus);
        if (profMods.pristineDmgBonus && def.maxDurability) {
            const curD = slotObj && slotObj.durability !== undefined ? slotObj.durability : def.maxDurability;
            if (curD >= def.maxDurability * 0.8) dmg *= (1 + profMods.pristineDmgBonus);
        }
        if (profMods.lowHpDmgBonus && player && player.hp <= (player.maxHp || 100) * 0.5) {
            dmg *= (1 + profMods.lowHpDmgBonus);
        }
    }

    let reach = def.reach || 2.8;
    if ((cls === 'spear' || cls === 'halberd') && profMods && profMods.polearmReachBonus) {
        reach += profMods.polearmReachBonus;
    }
    if (infusion === 'crystal') reach *= 1.10;

    let armorPierce = def.armorPierce || 0;
    if ((cls === 'mace' || cls === 'halberd') && profMods && profMods.armorPierceBonus) {
        armorPierce = Math.min(0.90, armorPierce + profMods.armorPierceBonus);
    }

    let staggerPower = (def.staggerPower || 0.20) + (armorStats.setBonus && armorStats.setBonus.staggerBonus ? armorStats.setBonus.staggerBonus : 0);
    if (profMods && profMods.staggerMult) staggerPower *= profMods.staggerMult;

    let knockback = (def.knockback || (cls === 'halberd' ? 1.40 : (cls === 'mace' ? 0.95 : 0.60)));
    if ((cls === 'spear' || cls === 'halberd') && profMods && profMods.knockbackMult) {
        knockback *= profMods.knockbackMult;
    }

    let critMult = (def.critMult || 1.50) + (armorStats.critDmgBonus || 0);
    if (profMods && profMods.stealthCritBonus && player && player.isCrouching) {
        critMult += profMods.stealthCritBonus;
    }

    return {
        id, def, weaponClass: cls,
        damage: Math.max(1, Math.round(dmg)),
        reach,
        cooldown: def.cooldown || 0.30,
        cleaveArc: def.cleaveArc || 0,
        staggerPower,
        armorPierce,
        critMult,
        innateBleed: def.innateBleed || 0,
        knockback,
        infusion
    };
}

function applyStatusEffect(target, type, data) {
    if (!target) return;
    if (!target.effects) target.effects = {};
    const cur = target.effects[type];
    if (cur) {
        cur.timer = Math.max(cur.timer, data.timer);
        if (data.dps !== undefined) cur.dps = Math.max(cur.dps || 0, data.dps);
        if (data.slowPct !== undefined) cur.slowPct = Math.max(cur.slowPct || 0, data.slowPct);
    } else {
        target.effects[type] = { ...data, tickAccum: 0 };
    }
}

function tickEntityStatusEffects(dt, entities, particles, onKillCb, spawnPopup, player = null) {
    if (!Array.isArray(entities) || entities.length === 0) return;
    for (let i = entities.length - 1; i >= 0; i--) {
        const ent = entities[i];
        if (!ent || ent.hp <= 0 || !ent.effects) continue;
        for (const key of ['bleed', 'burn', 'chill']) {
            const ef = ent.effects[key];
            if (!ef) continue;
            ef.timer -= dt;
            if (key === 'chill') {
                ef.tickAccum = (ef.tickAccum || 0) + dt;
                if (ef.tickAccum >= 0.70) {
                    ef.tickAccum -= 0.70;
                    if (particles && ent.pos) {
                        const pPos = ent.pos.clone ? ent.pos.clone().add(new THREE.Vector3(0, 0.9, 0)) : ent.pos;
                        particles.spawnBurst(pPos, 0x38bdf8, 3);
                    }
                }
            } else if (key === 'bleed' || key === 'burn') {
                ef.tickAccum = (ef.tickAccum || 0) + dt;
                const interval = key === 'burn' ? 0.65 : 0.75;
                if (ef.tickAccum >= interval) {
                    ef.tickAccum -= interval;
                    const tickDmg = Math.max(1, Math.round((ef.dps || 6) * interval));
                    ent.hp -= tickDmg;
                    ent.flashTimer = 0.10;
                    if (particles) {
                        const pPos = ent.pos.clone ? ent.pos.clone().add(new THREE.Vector3(0, 0.85, 0)) : ent.pos;
                        particles.spawnBurst(pPos, key === 'burn' ? 0xf97316 : 0xb91c1c, 4);
                    }
                    if (spawnPopup) {
                        const popPos = ent.pos.clone ? ent.pos.clone().add(new THREE.Vector3(0, 1.35, 0)) : ent.pos;
                        spawnPopup(popPos, `${key === 'burn' ? 'Burn' : 'Bleed'} -${tickDmg}`, key === 'burn' ? 'crit' : 'dmg');
                    }
                    if (ent.hp <= 0) {
                        if (player) {
                            const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : null;
                            if (profMods && profMods.cureOnKill) {
                                player.bleeding = 0;
                                player.infection = 0;
                            }
                            if (window.AE.recordProfEvent) {
                                window.AE.recordProfEvent(player, 'totalKills', 1);
                                const isDungeon = Boolean(ent.kind === 'ruin_sentinel' || ent.kind === 'ancient_warden' || ent.kind === 'cave_stalker' || ent.kind === 'warden' || ent.poiId || ent.dungeonId);
                                if (isDungeon) {
                                    window.AE.recordProfEvent(player, 'killsDungeon', 1);
                                    if (ent.kind === 'ruin_sentinel' || ent.kind === 'ancient_warden') {
                                        window.AE.recordProfEvent(player, 'bossOrSentinelKills', 1);
                                    }
                                    if (ent.kind === 'ancient_warden') {
                                        window.AE.recordProfEvent(player, 'wardenBossKills', 1);
                                    }
                                }
                            }
                        }
                        if (onKillCb) onKillCb(ent);
                        break;
                    }
                }
            }
            if (ef.timer <= 0) delete ent.effects[key];
        }
    }
}

function applySingleTargetHit(target, isDungeon, profile, player, world, engine, particles, callbacks) {
    if (!target || target.hp <= 0) return false;
    const { onInventoryChange, onKillAnimal, spawnPopup, showToast } = callbacks || {};
    const { getVoxel, isSolidBlock, soundEngine } = window.AE;
    const profMods = window.AE.getProfessionModifiers ? window.AE.getProfessionModifiers(player) : {};
    const runePow = profMods.infusionPowerMult || 1.0;

    // Crit check (crouch stealth, airborne plunge, sprint/electrum/obsidian luck)
    const armorStats = getCombinedArmorStats(player);
    const critChance = (armorStats.critBonus || 0) + (profile.infusion === 'electrum' ? 0.15 : 0) + (player && player.isSprinting ? 0.25 : 0);
    const isStealth = Boolean(player && player.isCrouching);
    const isPlunge = Boolean(player && !player.isGrounded && player.velY < -0.5);
    const isCrit = isStealth || isPlunge || (Math.random() < critChance);

    let dmg = profile.damage;
    if (isCrit) dmg *= profile.critMult;
    if (profile.weaponClass === 'sword' && (target.staggerTimer || 0) > 0) dmg *= 1.25;
    if (isDungeon && (profile.infusion === 'silver' || (profMods.dungeonDmgBonus && (profile.infusion === 'silver' || profile.weaponClass === 'bow' || profile.weaponClass === 'crossbow')))) {
        const silverBonus = profile.infusion === 'silver' ? (0.35 * runePow) : 0;
        const profDungeon = (profile.infusion === 'silver' || profile.weaponClass === 'bow' || profile.weaponClass === 'crossbow') ? (profMods.dungeonDmgBonus || 0) : 0;
        dmg *= (1 + silverBonus + profDungeon);
    }

    // Apply target plating/armor minus armorPierce
    const rawDef = target.defense || 0;
    const effDef = rawDef * Math.max(0, 1 - (profile.armorPierce || 0));
    let finalDmg = Math.max(1, Math.round(dmg * (1 - effDef)));

    const isRunebladeBurst = Boolean(profile.weaponClass === 'sword' && profMods.swordElementalBurst && profile.infusion);
    if (isRunebladeBurst) {
        finalDmg = Math.round(finalDmg * 1.18);
    }

    target.hp -= finalDmg;
    target.flashTimer = 0.14;
    if (!isDungeon) target.fear = 100;

    // Stagger & directional knockback
    if (profile.staggerPower > 0) {
        target.staggerTimer = Math.max(target.staggerTimer || 0, profile.staggerPower);
    }
    if (player && target.pos && player.pos) {
        const kx = target.pos.x - player.pos.x;
        const kz = target.pos.z - player.pos.z;
        const kl = Math.hypot(kx, kz) || 1;
        const push = profile.knockback * (isCrit ? 1.25 : 1.0);
        const nx = target.pos.x + (kx / kl) * push;
        const nz = target.pos.z + (kz / kl) * push;
        if (!isSolidBlock || !isSolidBlock(getVoxel(world, Math.floor(nx), Math.floor(target.pos.y) + 1, Math.floor(nz)))) {
            target.pos.x = nx;
            target.pos.z = nz;
        }
    }

    // Innate Bleed + Runeforge weapon infusions
    if (profile.innateBleed > 0 && Math.random() < profile.innateBleed) {
        applyStatusEffect(target, 'bleed', { timer: 4.0 * (profMods.bleedDurationMult || 1.0), dps: Math.max(4, Math.round(profile.damage * 0.16)) });
    }
    if (profile.infusion === 'sulfur') {
        applyStatusEffect(target, 'burn', { timer: 4.0 * runePow, dps: Math.round(10 * runePow) });
    } else if (profile.infusion === 'crystal') {
        applyStatusEffect(target, 'chill', { timer: 4.0 * runePow, slowPct: 0.40 });
    } else if (profile.infusion === 'silver' && isDungeon && player) {
        player.hp = Math.min(player.maxHp || 100, player.hp + Math.round(4 * runePow));
    } else if (profile.infusion === 'electrum' && player) {
        player.stamina = Math.min(player.maxStamina || 100, player.stamina + Math.round(10 * runePow));
    }

    if (profMods.lowHpLifeOnHit && player && player.hp <= (player.maxHp || 100) * 0.4) {
        player.hp = Math.min(player.maxHp || 100, player.hp + profMods.lowHpLifeOnHit);
    }

    if (particles && target.pos) {
        const burstCol = profile.infusion && INFUSION_DEFS[profile.infusion] ? INFUSION_DEFS[profile.infusion].color : (isCrit ? 0xfacc15 : 0xc84242);
        particles.spawnBurst(target.pos.clone ? target.pos.clone().add(new THREE.Vector3(0, 0.9, 0)) : target.pos, burstCol, isRunebladeBurst ? 16 : (isCrit ? 11 : 7));
    }
    if (isRunebladeBurst && spawnPopup && target.pos) {
        const burstPos = target.pos.clone ? target.pos.clone().add(new THREE.Vector3(0, isDungeon ? 2.1 : 1.4, 0)) : target.pos;
        const rName = INFUSION_DEFS[profile.infusion] ? INFUSION_DEFS[profile.infusion].name : 'Elemental';
        spawnPopup(burstPos, `${rName} Burst!`, 'crit');
    }
    if (engine && engine.addShake) engine.addShake(isCrit ? 0.17 : 0.10);
    if (soundEngine) {
        if (profile.weaponClass === 'mace' && soundEngine.playHeavyImpact) soundEngine.playHeavyImpact();
        else if (soundEngine.playWeaponSlash) soundEngine.playWeaponSlash(profile.weaponClass);
        else if (soundEngine.playTone) soundEngine.playTone(profile.weaponClass === 'mace' ? 115 : (profile.weaponClass === 'dagger' ? 250 : 165), 0.13, 'sawtooth', 0.08);
    }
    if (spawnPopup && target.pos) {
        const popPos = target.pos.clone ? target.pos.clone().add(new THREE.Vector3(0, isDungeon ? 1.7 : 1.0, 0)) : target.pos;
        spawnPopup(popPos, isCrit ? `CRIT -${finalDmg}!` : `-${finalDmg}`, isCrit ? 'crit' : 'dmg');
    }

    if (!isDungeon && target.diet === 'carnivore' && window.AE.aggroAnimalAndPack && player) {
        window.AE.aggroAnimalAndPack(target, world, player.pos);
    }

    if (window.AE.recordProfEvent && player) {
        if (isCrit && isStealth) window.AE.recordProfEvent(player, 'stealthCrits', 1, showToast);
    }

    const killed = target.hp <= 0;
    if (killed) {
        if (isDungeon && window.AE.handleDungeonEnemyDeath) {
            window.AE.handleDungeonEnemyDeath(target, player, world, engine, onInventoryChange, spawnPopup, showToast);
        } else if (!isDungeon && onKillAnimal) {
            onKillAnimal(target);
            if (showToast) showToast(`Felled ${target.title}. Press E again to butcher.`);
        }
        if (profMods.cureOnKill && player) {
            player.bleeding = 0;
            player.infection = 0;
        }
        if (window.AE.recordProfEvent && player) {
            window.AE.recordProfEvent(player, 'totalKills', 1, showToast);
            if (isStealth) window.AE.recordProfEvent(player, 'stealthKills', 1, showToast);
            const clsStat = {
                sword: 'killsSword', dagger: 'killsDagger', battleaxe: 'killsAxe', axe: 'killsAxe',
                mace: 'killsMace', spear: 'killsSpear', halberd: 'killsHalberd',
                bow: 'killsRanged', crossbow: 'killsRanged'
            }[profile.weaponClass];
            if (clsStat) window.AE.recordProfEvent(player, clsStat, 1, showToast);
            if (isDungeon) {
                window.AE.recordProfEvent(player, 'killsDungeon', 1, showToast);
                if (target.kind === 'ruin_sentinel' || target.kind === 'ancient_warden') {
                    window.AE.recordProfEvent(player, 'bossOrSentinelKills', 1, showToast);
                }
                if (target.kind === 'ancient_warden') {
                    window.AE.recordProfEvent(player, 'wardenBossKills', 1, showToast);
                }
            }
        }
    }
    return killed;
}

function resolveMeleeStrike(player, primaryTarget, isDungeon, world, engine, particles, callbacks) {
    if (!player || !primaryTarget) return 0;
    const selSlot = player.inventory && player.inventory[player.selectedSlot];
    const profile = getWeaponCombatProfile(player, selSlot || null);
    player.actionCooldown = profile.cooldown;
    player.swingTimer = Math.min(0.28, profile.cooldown);
    player._lastCombatHitAt = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();

    let hits = 0;
    applySingleTargetHit(primaryTarget, isDungeon, profile, player, world, engine, particles, callbacks);
    hits++;

    // Cleave sweep for Swords, Battleaxes & Halberds (hits up to 1 extra nearby target in front)
    if (profile.cleaveArc > 0 && world) {
        const pool = isDungeon ? (world.dungeonEnemies || []) : (world.animals || []);
        const fwdX = Math.sin(player.facing || 0);
        const fwdZ = Math.cos(player.facing || 0);
        for (let i = 0; i < pool.length && hits < 2; i++) {
            const extra = pool[i];
            if (!extra || extra === primaryTarget || extra.hp <= 0 || extra.isTamed) continue;
            const d = player.pos.distanceTo(extra.pos);
            if (d > profile.reach + 0.35) continue;
            const dx = (extra.pos.x - player.pos.x) / (d || 1);
            const dz = (extra.pos.z - player.pos.z) / (d || 1);
            const dot = dx * fwdX + dz * fwdZ;
            if (dot >= Math.cos(profile.cleaveArc * 0.5)) {
                applySingleTargetHit(extra, isDungeon, profile, player, world, engine, particles, callbacks);
                hits++;
            }
        }
    }

    if (selSlot && profile.id && window.AE.deductToolDurability) {
        window.AE.deductToolDurability(player, selSlot, callbacks && callbacks.onInventoryChange, callbacks && callbacks.showToast);
    }
    return hits;
}

    Object.assign(window.AE, {
        INFUSION_DEFS, ARMOR_SET_BONUSES,
        getActiveDefensiveRunes, getCombinedArmorStats, getWeaponCombatProfile, getEffectiveMaxDurability,
        applyStatusEffect, tickEntityStatusEffects, resolveMeleeStrike
    });
})();
