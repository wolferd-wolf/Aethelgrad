// Module: src/systems/professions.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.0 — Condition-Unlocked Professions (20 Base + 6 Fused Unique)
// 5 Active Slots: 2 Combat + 2 Support + 1 Auxiliary (Out-of-Combat Swapping)
// ============================================================================

const SLOT_LIMITS = { combat: 2, support: 2, auxiliary: 1 };

const PROFESSIONS = {
    // --- 8 COMBAT PROFESSIONS ---
    swordsman: {
        id: 'swordsman', name: 'Swordsman', category: 'combat', color: '#60a5fa',
        conditionText: 'Defeat 6 foes with Swords',
        checkUnlock: (s) => (s.killsSword || 0) >= 6,
        progress: (s) => `${Math.min(6, s.killsSword || 0)}/6 Sword kills`,
        effectText: '+18% Sword damage, +15% Parry counter window',
        mods: { swordDmgBonus: 0.18, parryWindowBonus: 0.15 }
    },
    cutthroat: {
        id: 'cutthroat', name: 'Cutthroat', category: 'combat', color: '#a855f7',
        conditionText: 'Land 5 stealth crits or Dagger kills',
        checkUnlock: (s) => ((s.stealthCrits || 0) + (s.killsDagger || 0)) >= 5,
        progress: (s) => `${Math.min(5, (s.stealthCrits || 0) + (s.killsDagger || 0))}/5 Stealth/Dagger`,
        effectText: '+25% Dagger & stealth crit damage, +35% Bleed duration',
        mods: { daggerDmgBonus: 0.25, stealthCritBonus: 0.25, bleedDurationMult: 1.35 }
    },
    shieldbearer: {
        id: 'shieldbearer', name: 'Shieldbearer', category: 'combat', color: '#94a3b8',
        conditionText: 'Perform 8 Shield blocks or 3 Parries',
        checkUnlock: (s) => (s.blocks || 0) >= 8 || (s.parries || 0) >= 3,
        progress: (s) => `${Math.min(8, s.blocks || 0)}/8 blocks · ${Math.min(3, s.parries || 0)}/3 parries`,
        effectText: '-20% Shield block stamina cost, +10% Armor mitigation',
        mods: { blockStamMult: 0.80, armorMitBonus: 0.10 }
    },
    berserker: {
        id: 'berserker', name: 'Berserker', category: 'combat', color: '#ef4444',
        conditionText: 'Defeat 6 foes with Battleaxes',
        checkUnlock: (s) => (s.killsAxe || 0) >= 6,
        progress: (s) => `${Math.min(6, s.killsAxe || 0)}/6 Battleaxe kills`,
        effectText: '+20% Battleaxe damage & cleave, +12% melee damage below 50% HP',
        mods: { axeDmgBonus: 0.20, lowHpDmgBonus: 0.12 }
    },
    crusher: {
        id: 'crusher', name: 'Ironbreaker', category: 'combat', color: '#f59e0b',
        conditionText: 'Defeat 6 foes with Maces/Warhammers',
        checkUnlock: (s) => (s.killsMace || 0) >= 6,
        progress: (s) => `${Math.min(6, s.killsMace || 0)}/6 Mace kills`,
        effectText: '+25% Stagger duration, +20% Armor-Pierce vs plated/boss foes',
        mods: { staggerMult: 1.25, armorPierceBonus: 0.20 }
    },
    lancer: {
        id: 'lancer', name: 'Pikeman', category: 'combat', color: '#38bdf8',
        conditionText: 'Defeat 8 foes with Spears or Halberds',
        checkUnlock: (s) => ((s.killsSpear || 0) + (s.killsHalberd || 0)) >= 8,
        progress: (s) => `${Math.min(8, (s.killsSpear || 0) + (s.killsHalberd || 0))}/8 Polearm kills`,
        effectText: '+0.6m Spear/Halberd reach, +20% Knockback',
        mods: { polearmReachBonus: 0.6, knockbackMult: 1.20 }
    },
    marksman: {
        id: 'marksman', name: 'Marksman', category: 'combat', color: '#22c55e',
        conditionText: 'Defeat 8 foes with Bows or Crossbows',
        checkUnlock: (s) => (s.killsRanged || 0) >= 8,
        progress: (s) => `${Math.min(8, s.killsRanged || 0)}/8 Ranged kills`,
        effectText: '+20% Arrow/Bolt speed & damage, +20% draw/reload speed',
        mods: { rangedDmgBonus: 0.20, rangedSpeedBonus: 0.20, drawRateMult: 1.20 }
    },
    skirmisher: {
        id: 'skirmisher', name: 'Skirmisher', category: 'combat', color: '#eab308',
        conditionText: 'Perform 15 dodge rolls & defeat 5 foes',
        checkUnlock: (s) => (s.dodges || 0) >= 15 && (s.totalKills || 0) >= 5,
        progress: (s) => `${Math.min(15, s.dodges || 0)}/15 dodges · ${Math.min(5, s.totalKills || 0)}/5 kills`,
        effectText: '-25% Dodge stamina cost, +15% move speed for 2s after dodge',
        mods: { dodgeCostMult: 0.75, postDodgeSpeedBonus: 0.15 }
    },

    // --- 8 SUPPORT PROFESSIONS ---
    blacksmith: {
        id: 'blacksmith', name: 'Blacksmith', category: 'support', color: '#fb923c',
        conditionText: 'Smelt 10 ingots & forge 3 Anvil items',
        checkUnlock: (s) => (s.ingotsSmelted || 0) >= 10 && (s.gearForged || 0) >= 3,
        progress: (s) => `${Math.min(10, s.ingotsSmelted || 0)}/10 ingots · ${Math.min(3, s.gearForged || 0)}/3 forged`,
        effectText: '+25% max tool/weapon/armor durability, +12% weapon dmg above 80% durability',
        mods: { durabilityMult: 1.25, pristineDmgBonus: 0.12 }
    },
    armorer: {
        id: 'armorer', name: 'Armorer', category: 'support', color: '#cbd5e1',
        conditionText: 'Craft 2 Armor or Shield pieces',
        checkUnlock: (s) => (s.armorCrafted || 0) >= 2,
        progress: (s) => `${Math.min(2, s.armorCrafted || 0)}/2 armor/shields`,
        effectText: '+10% total Armor mitigation, +25% Shield durability',
        mods: { armorMitBonus: 0.10, shieldDurMult: 1.25 }
    },
    runecrafter: {
        id: 'runecrafter', name: 'Runecrafter', category: 'support', color: '#2dd4bf',
        conditionText: 'Perform 2 Runeforge infusions',
        checkUnlock: (s) => (s.infusionsDone || 0) >= 2,
        progress: (s) => `${Math.min(2, s.infusionsDone || 0)}/2 infusions`,
        effectText: '+30% Runeforge elemental effect strength & duration',
        mods: { infusionPowerMult: 1.30 }
    },
    miner: {
        id: 'miner', name: 'Deep Miner', category: 'support', color: '#9ca3af',
        conditionText: 'Mine 40 stone or ore blocks',
        checkUnlock: (s) => (s.oresMined || 0) >= 40,
        progress: (s) => `${Math.min(40, s.oresMined || 0)}/40 blocks mined`,
        effectText: '+20% Mining speed, 20% chance for +1 bonus ore nugget',
        mods: { miningSpeedMult: 1.20, bonusOreChance: 0.20 }
    },
    woodsman: {
        id: 'woodsman', name: 'Forester', category: 'support', color: '#84cc16',
        conditionText: 'Chop down 15 trees',
        checkUnlock: (s) => (s.treesChopped || 0) >= 15,
        progress: (s) => `${Math.min(15, s.treesChopped || 0)}/15 trees`,
        effectText: '+35% Tree chop power, +1 bonus stick/log chance',
        mods: { chopPowerMult: 1.35, bonusWoodChance: 0.35 }
    },
    herbalist: {
        id: 'herbalist', name: 'Herbalist', category: 'support', color: '#4ade80',
        conditionText: 'Gather 12 Yarrow/Berries & craft 3 Poultices/Teas',
        checkUnlock: (s) => (s.herbsGathered || 0) >= 12 && (s.medsCrafted || 0) >= 3,
        progress: (s) => `${Math.min(12, s.herbsGathered || 0)}/12 herbs · ${Math.min(3, s.medsCrafted || 0)}/3 meds`,
        effectText: '+30% Poultice/Tea healing, 50% shorter Bleed/Sickness/Infection',
        mods: { healMult: 1.30, statusResistMult: 0.50 }
    },
    provisioner: {
        id: 'provisioner', name: 'Provisioner', category: 'support', color: '#f59e0b',
        conditionText: 'Cook 8 meals at Campfire or Furnace',
        checkUnlock: (s) => (s.mealsCooked || 0) >= 8,
        progress: (s) => `${Math.min(8, s.mealsCooked || 0)}/8 meals`,
        effectText: '+25% Hunger/Hydration from cooked food, -30% meat spoilage',
        mods: { foodRestoreMult: 1.25, spoilRateMult: 0.70 }
    },
    beastmaster: {
        id: 'beastmaster', name: 'Beastmaster', category: 'support', color: '#d97706',
        conditionText: 'Bond with a Tamed Wolf Companion',
        checkUnlock: (s) => (s.wolfBonded || 0) >= 1,
        progress: (s) => `${Math.min(1, s.wolfBonded || 0)}/1 wolf tamed`,
        effectText: '+40% Tamed Wolf HP & damage, passive stamina regen near wolf',
        mods: { wolfPowerMult: 1.40, wolfStamRegen: 3.5 }
    },

    // --- 4 AUXILIARY PROFESSIONS ---
    pathfinder: {
        id: 'pathfinder', name: 'Pathfinder', category: 'auxiliary', color: '#34d399',
        conditionText: 'Travel 1,500m across the wild',
        checkUnlock: (s) => (s.distanceTraveled || 0) >= 1500,
        progress: (s) => `${Math.min(1500, Math.floor(s.distanceTraveled || 0))}/1500m`,
        effectText: '+10% base walk/sprint speed, -20% sprint stamina drain',
        mods: { moveSpeedBonus: 0.10, sprintDrainMult: 0.80 }
    },
    cartographer: {
        id: 'cartographer', name: 'Cartographer', category: 'auxiliary', color: '#60a5fa',
        conditionText: 'Visit 5 Biomes & attune 2 Waystones',
        checkUnlock: (s) => (s.biomesVisited || 0) >= 5 && (s.waystonesAttuned || 0) >= 2,
        progress: (s) => `${Math.min(5, s.biomesVisited || 0)}/5 biomes · ${Math.min(2, s.waystonesAttuned || 0)}/2 waystones`,
        effectText: '+35% map reveal radius, +40% Propick range, +15% moving stamina regen',
        mods: { mapRevealMult: 1.35, propickRangeMult: 1.40, moveStamRegenBonus: 0.15 }
    },
    scavenger: {
        id: 'scavenger', name: 'Scavenger', category: 'auxiliary', color: '#facc15',
        conditionText: 'Butcher 10 carcasses or loot 4 Landmarks/Chests',
        checkUnlock: (s) => (s.carcassesButchered || 0) >= 10 || (s.chestsLooted || 0) >= 4,
        progress: (s) => `${Math.min(10, s.carcassesButchered || 0)}/10 butcher · ${Math.min(4, s.chestsLooted || 0)}/4 chests`,
        effectText: '+1 bonus Meat/Hide/Ore drop from carcasses & chests',
        mods: { bonusLootCount: 1 }
    },
    warden_survivor: {
        id: 'warden_survivor', name: 'Frostwarden', category: 'auxiliary', color: '#7dd3fc',
        conditionText: 'Survive 4 Days or endure freezing cold (<35.8°C)',
        checkUnlock: (s) => (s.daysSurvived || 1) >= 4 || Boolean(s.enduredFreeze),
        progress: (s) => `Day ${Math.min(4, s.daysSurvived || 1)}/4${s.enduredFreeze ? ' · Freeze endured' : ''}`,
        effectText: '+4°C passive warmth, -30% wetness & hypothermia drain',
        mods: { warmthBonus: 4, coldDrainMult: 0.70 }
    }
};

// --- 6 HIDDEN / UNIQUE COMBO PROFESSIONS (Fuse / Replace) ---
const UNIQUE_PROFESSIONS = {
    runeblade: {
        id: 'runeblade', name: 'Runeblade', color: '#38bdf8',
        requires: ['swordsman', 'runecrafter'],
        extraText: 'Infuse any Sword at a Runeforge',
        checkExtra: (s) => (s.infusedSword || 0) >= 1,
        effectText: 'Fuses Swordsman + Runecrafter: +25% Sword damage & parry window, Sword hits trigger +40% stronger elemental bursts.',
        mods: { swordDmgBonus: 0.25, parryWindowBonus: 0.25, infusionPowerMult: 1.40, swordElementalBurst: true }
    },
    juggernaut: {
        id: 'juggernaut', name: 'Iron Juggernaut', color: '#cbd5e1',
        requires: ['shieldbearer', 'armorer'],
        extraText: 'Equip Metal Helmet, Chest, Boots + Shield',
        checkExtra: (s, p) => {
            if (!p || !window.AE.ITEMS) return false;
            const ITEMS = window.AE.ITEMS;
            const getSet = (slot) => {
                const id = slot ? (typeof slot === 'string' ? slot : slot.id) : null;
                return id && ITEMS[id] ? ITEMS[id].armorSet : null;
            };
            const isMetalSet = (st) => st === 'copper' || st === 'bronze' || st === 'iron' || st === 'steel';
            return isMetalSet(getSet(p.equippedHelmet))
                && isMetalSet(getSet(p.equippedChest))
                && isMetalSet(getSet(p.equippedBoots))
                && Boolean(p.offhand && ITEMS[p.offhand.id] && ITEMS[p.offhand.id].blockPct);
        },
        effectText: 'Fuses Shieldbearer + Armorer: +18% Armor mitigation, +30% Shield durability, Parries reflect 25 damage & heal +6 HP.',
        mods: { armorMitBonus: 0.18, shieldDurMult: 1.30, parryReflectDmg: 25, parryHeal: 6 }
    },
    shadowstalker: {
        id: 'shadowstalker', name: 'Shadowstalker', color: '#c084fc',
        requires: ['cutthroat', 'pathfinder'],
        extraText: 'Land 5 crouch stealth kills',
        checkExtra: (s) => (s.stealthKills || 0) >= 5,
        effectText: 'Fuses Cutthroat + Pathfinder: +35% crouch speed, Stealth crits deal 2.4× & heavy Bleed, -25% dodge stamina.',
        mods: { crouchSpeedBonus: 0.35, stealthCritBonus: 0.55, bleedDurationMult: 1.60, dodgeCostMult: 0.75, moveSpeedBonus: 0.10 }
    },
    siegebreaker: {
        id: 'siegebreaker', name: 'Siegebreaker', color: '#f59e0b',
        requires: ['crusher', 'blacksmith'],
        extraText: 'Defeat an Ancient Ruin Sentinel or Warden Boss',
        checkExtra: (s) => (s.bossOrSentinelKills || 0) >= 1,
        effectText: 'Fuses Ironbreaker + Blacksmith: Mace & Halberd hits pierce 50% plating, +50% Stagger duration, +30% gear durability.',
        mods: { armorPierceBonus: 0.50, staggerMult: 1.50, durabilityMult: 1.30, pristineDmgBonus: 0.15 }
    },
    witchhunter: {
        id: 'witchhunter', name: 'Silver Vanguard', color: '#e2e8f0',
        requires: ['marksman', 'herbalist'],
        extraText: 'Defeat 5 Dungeon/Cave enemies',
        checkExtra: (s) => (s.killsDungeon || 0) >= 5,
        effectText: 'Fuses Marksman + Herbalist: +35% Ranged/Silver damage vs Dungeon foes, +30% healing & cures Bleed/Infection on kill.',
        mods: { rangedDmgBonus: 0.25, dungeonDmgBonus: 0.35, healMult: 1.30, statusResistMult: 0.50, cureOnKill: true }
    },
    archon_warden: {
        id: 'archon_warden', name: 'Aethelgard Warden', color: '#fbbf24',
        requires: ['berserker', 'warden_survivor'],
        extraText: 'Slay the Ancient Warden Boss',
        checkExtra: (s) => (s.wardenBossKills || 0) >= 1,
        effectText: 'Fuses Berserker + Frostwarden: +25 Max HP, Cold & Burn immunity, below 50% HP gain +30% melee damage & +4 HP on hit.',
        mods: { maxHpBonus: 25, coldImmune: true, burnImmune: true, lowHpDmgBonus: 0.30, lowHpLifeOnHit: 4, axeDmgBonus: 0.25 }
    }
};

function createProfStats() {
    return {
        killsSword: 0, killsDagger: 0, killsAxe: 0, killsMace: 0, killsSpear: 0, killsHalberd: 0, killsRanged: 0,
        killsDungeon: 0, bossOrSentinelKills: 0, wardenBossKills: 0, totalKills: 0,
        stealthCrits: 0, stealthKills: 0, parries: 0, blocks: 0, dodges: 0,
        ingotsSmelted: 0, gearForged: 0, armorCrafted: 0, infusionsDone: 0, infusedSword: 0,
        oresMined: 0, treesChopped: 0, herbsGathered: 0, medsCrafted: 0, mealsCooked: 0, wolfBonded: 0,
        distanceTraveled: 0, biomesVisited: 1, waystonesAttuned: 0, carcassesButchered: 0, chestsLooted: 0,
        daysSurvived: 1, enduredFreeze: false
    };
}

function createProfessionState() {
    return {
        unlocked: [],
        slots: { combat: [null, null], support: [null, null], auxiliary: [null] },
        fused: []
    };
}

function ensureProfessionState(player) {
    if (!player.profStats) player.profStats = createProfStats();
    if (!player.professions) player.professions = createProfessionState();
    const p = player.professions;
    if (!Array.isArray(p.unlocked)) p.unlocked = [];
    if (!p.slots) p.slots = { combat: [null, null], support: [null, null], auxiliary: [null] };
    if (!Array.isArray(p.slots.combat)) p.slots.combat = [null, null];
    if (!Array.isArray(p.slots.support)) p.slots.support = [null, null];
    if (!Array.isArray(p.slots.auxiliary)) p.slots.auxiliary = [p.slots.auxiliary || null];
    if (!Array.isArray(p.fused)) p.fused = [];
    return p;
}

function isSlotLockedByFusion(profState, category, index) {
    for (const f of profState.fused) {
        if (f.consumedSlots && f.consumedSlots.some(cs => cs.category === category && cs.index === index)) {
            return f.id;
        }
    }
    return null;
}

function evaluateProfessionUnlocks(player, showToast) {
    const p = ensureProfessionState(player);
    const s = player.profStats;
    const newlyUnlocked = [];
    for (const prof of Object.values(PROFESSIONS)) {
        if (!p.unlocked.includes(prof.id) && prof.checkUnlock(s, player)) {
            p.unlocked.push(prof.id);
            newlyUnlocked.push(prof);
            if (showToast) showToast(`Profession Unlocked: ${prof.name} (${prof.category}) — Press J to equip!`);
        }
    }
    for (const uniq of Object.values(UNIQUE_PROFESSIONS)) {
        const hasBase = uniq.requires.every(id => p.unlocked.includes(id));
        if (hasBase && !p.unlocked.includes(uniq.id) && uniq.checkExtra(s, player)) {
            p.unlocked.push(uniq.id);
            newlyUnlocked.push(uniq);
            if (showToast) showToast(`Hidden Profession Discovered: ${uniq.name}! Press J to Fuse & Equip!`);
        }
    }
    if (newlyUnlocked.length > 0 && typeof window !== 'undefined' && window.AE && window.AE.soundEngine && window.AE.soundEngine.playProfessionUnlock) {
        window.AE.soundEngine.playProfessionUnlock();
    }
    return newlyUnlocked;
}

function recordProfEvent(player, statKey, amount = 1, showToast = null) {
    if (!player) return [];
    ensureProfessionState(player);
    if (typeof amount === 'boolean') player.profStats[statKey] = amount;
    else if (statKey === 'biomesVisited' || statKey === 'daysSurvived' || statKey === 'distanceTraveled') {
        player.profStats[statKey] = Math.max(player.profStats[statKey] || 0, amount);
    } else {
        player.profStats[statKey] = (player.profStats[statKey] || 0) + amount;
    }
    return evaluateProfessionUnlocks(player, showToast);
}

function canSwapProfession(player, world) {
    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (player && player._lastCombatHitAt && (now - player._lastCombatHitAt) < 4000) {
        return { ok: false, reason: 'Cannot swap professions while in recent combat (wait 4s).' };
    }
    if (world && player && player.pos) {
        const nearHostileAnimal = (world.animals || []).some(a => a.hp > 0 && a.aggroTimer > 0 && a.pos.distanceTo(player.pos) < 10);
        const nearDungeon = (world.dungeonEnemies || []).some(e => e.hp > 0 && e.pos.distanceTo(player.pos) < 10);
        if (nearHostileAnimal || nearDungeon) {
            return { ok: false, reason: 'Cannot change professions with active enemies within 10m!' };
        }
    }
    return { ok: true };
}

function isProfessionActive(player, profId) {
    const p = ensureProfessionState(player);
    if (p.fused.some(f => f.id === profId)) return true;
    return p.slots.combat.includes(profId) || p.slots.support.includes(profId) || p.slots.auxiliary.includes(profId);
}

function equipProfession(player, profId, slotIndex = -1, world = null, showToast = null) {
    const p = ensureProfessionState(player);
    const prof = PROFESSIONS[profId];
    if (!prof || !p.unlocked.includes(profId)) {
        if (showToast) showToast('Unlock this profession by completing its condition first.');
        return false;
    }
    const fusedOwner = p.fused.find(f => UNIQUE_PROFESSIONS[f.id] && UNIQUE_PROFESSIONS[f.id].requires.includes(profId));
    if (fusedOwner) {
        const uName = UNIQUE_PROFESSIONS[fusedOwner.id].name;
        if (showToast) showToast(`${prof.name} is already fused inside ${uName}. Unfuse ${uName} first.`);
        return false;
    }
    const check = canSwapProfession(player, world);
    if (!check.ok) {
        if (showToast) showToast(check.reason);
        return false;
    }
    const cat = prof.category;
    const arr = p.slots[cat];
    // Already equipped? No-op
    if (arr.includes(profId)) return true;
    let targetIdx = slotIndex;
    if (targetIdx < 0 || targetIdx >= arr.length || isSlotLockedByFusion(p, cat, targetIdx)) {
        targetIdx = arr.findIndex((val, i) => val === null && !isSlotLockedByFusion(p, cat, i));
        if (targetIdx === -1) targetIdx = arr.findIndex((_, i) => !isSlotLockedByFusion(p, cat, i));
    }
    if (targetIdx === -1) {
        if (showToast) showToast(`All ${cat} slots are fused — unfuse a Unique profession first.`);
        return false;
    }
    arr[targetIdx] = profId;
    if (showToast) showToast(`Equipped profession: ${prof.name}.`);
    return true;
}

function unequipProfession(player, category, slotIndex, world = null, showToast = null) {
    const p = ensureProfessionState(player);
    if (isSlotLockedByFusion(p, category, slotIndex)) {
        if (showToast) showToast('Slot is locked by an active Unique profession — unfuse it first.');
        return false;
    }
    const check = canSwapProfession(player, world);
    if (!check.ok) {
        if (showToast) showToast(check.reason);
        return false;
    }
    if (p.slots[category] && slotIndex >= 0 && slotIndex < p.slots[category].length) {
        p.slots[category][slotIndex] = null;
        return true;
    }
    return false;
}

function canFuseProfession(player, uniqueId) {
    const p = ensureProfessionState(player);
    const uniq = UNIQUE_PROFESSIONS[uniqueId];
    if (!uniq) return { ok: false, reason: 'Unknown unique profession.' };
    if (p.fused.some(f => f.id === uniqueId)) return { ok: false, reason: 'Already active.' };
    if (!uniq.requires.every(id => p.unlocked.includes(id))) {
        return { ok: false, reason: 'Unlock both required base professions first.' };
    }
    if (!p.unlocked.includes(uniqueId) && !uniq.checkExtra(player.profStats, player)) {
        return { ok: false, reason: `Requirement: ${uniq.extraText}` };
    }
    // Verify one available (unlocked by other fusion) slot exists for each required base category
    const picked = [];
    for (const reqId of uniq.requires) {
        const cat = PROFESSIONS[reqId].category;
        const arr = p.slots[cat];
        const alreadyPicked = (idx) => picked.some(pk => pk.category === cat && pk.index === idx);
        let idx = arr.findIndex((val, i) => val === reqId && !isSlotLockedByFusion(p, cat, i) && !alreadyPicked(i));
        if (idx === -1) idx = arr.findIndex((val, i) => val === null && !isSlotLockedByFusion(p, cat, i) && !alreadyPicked(i));
        if (idx === -1) idx = arr.findIndex((_, i) => !isSlotLockedByFusion(p, cat, i) && !alreadyPicked(i));
        if (idx === -1) {
            return { ok: false, reason: `No free ${cat} slot available (unfuse another Unique profession first).` };
        }
        picked.push({ category: cat, index: idx, previousId: arr[idx] });
    }
    return { ok: true, consumedSlots: picked };
}

function fuseUniqueProfession(player, uniqueId, world = null, showToast = null) {
    const checkSwap = canSwapProfession(player, world);
    if (!checkSwap.ok) {
        if (showToast) showToast(checkSwap.reason);
        return false;
    }
    const p = ensureProfessionState(player);
    const res = canFuseProfession(player, uniqueId);
    if (!res.ok) {
        if (showToast) showToast(res.reason);
        return false;
    }
    if (!p.unlocked.includes(uniqueId)) p.unlocked.push(uniqueId);
    for (const cs of res.consumedSlots) {
        p.slots[cs.category][cs.index] = null;
    }
    p.fused.push({ id: uniqueId, consumedSlots: res.consumedSlots });
    if (window.AE.syncProfessionVitals) window.AE.syncProfessionVitals(player);
    if (showToast) showToast(`Fused Hidden Profession: ${UNIQUE_PROFESSIONS[uniqueId].name}!`);
    return true;
}

function unfuseUniqueProfession(player, uniqueId, world = null, showToast = null) {
    const checkSwap = canSwapProfession(player, world);
    if (!checkSwap.ok) {
        if (showToast) showToast(checkSwap.reason);
        return false;
    }
    const p = ensureProfessionState(player);
    const idx = p.fused.findIndex(f => f.id === uniqueId);
    if (idx === -1) return false;
    const [removed] = p.fused.splice(idx, 1);
    for (const cs of (removed.consumedSlots || [])) {
        if (cs.previousId && p.unlocked.includes(cs.previousId) && !p.slots[cs.category].includes(cs.previousId)) {
            p.slots[cs.category][cs.index] = cs.previousId;
        }
    }
    if (window.AE.syncProfessionVitals) window.AE.syncProfessionVitals(player);
    if (showToast) showToast(`Unfused ${UNIQUE_PROFESSIONS[uniqueId].name}.`);
    return true;
}

function getProfessionModifiers(player) {
    const out = {
        swordDmgBonus: 0, daggerDmgBonus: 0, axeDmgBonus: 0, rangedDmgBonus: 0,
        dungeonDmgBonus: 0, stealthCritBonus: 0, lowHpDmgBonus: 0, pristineDmgBonus: 0,
        parryWindowBonus: 0, parryReflectDmg: 0, parryHeal: 0, lowHpLifeOnHit: 0,
        armorMitBonus: 0, armorPierceBonus: 0, polearmReachBonus: 0,
        moveSpeedBonus: 0, crouchSpeedBonus: 0, postDodgeSpeedBonus: 0,
        warmthBonus: 0, bonusLootCount: 0, bonusOreChance: 0, bonusWoodChance: 0,
        rangedSpeedBonus: 0, wolfStamRegen: 0, moveStamRegenBonus: 0, maxHpBonus: 0,
        blockStamMult: 1, dodgeCostMult: 1, sprintDrainMult: 1, bleedDurationMult: 1,
        staggerMult: 1, knockbackMult: 1, drawRateMult: 1, durabilityMult: 1,
        shieldDurMult: 1, infusionPowerMult: 1, miningSpeedMult: 1, chopPowerMult: 1,
        healMult: 1, statusResistMult: 1, foodRestoreMult: 1, spoilRateMult: 1,
        wolfPowerMult: 1, mapRevealMult: 1, propickRangeMult: 1, coldDrainMult: 1,
        swordElementalBurst: false, cureOnKill: false, coldImmune: false, burnImmune: false
    };
    if (!player) return out;
    const p = ensureProfessionState(player);
    const activeDefs = [];
    for (const cat of ['combat', 'support', 'auxiliary']) {
        for (let i = 0; i < p.slots[cat].length; i++) {
            if (isSlotLockedByFusion(p, cat, i)) continue;
            const id = p.slots[cat][i];
            if (id && PROFESSIONS[id]) activeDefs.push(PROFESSIONS[id]);
        }
    }
    for (const f of p.fused) {
        if (UNIQUE_PROFESSIONS[f.id]) activeDefs.push(UNIQUE_PROFESSIONS[f.id]);
    }
    for (const def of activeDefs) {
        for (const [k, v] of Object.entries(def.mods || {})) {
            if (typeof v === 'boolean') out[k] = out[k] || v;
            else if (k.endsWith('Mult')) out[k] *= v;
            else out[k] += v;
        }
    }
    return out;
}

function syncProfessionVitals(player) {
    if (!player) return;
    if (player.baseMaxHp === undefined) player.baseMaxHp = player.maxHp || 100;
    const mods = getProfessionModifiers(player);
    const targetMax = player.baseMaxHp + (mods.maxHpBonus || 0);
    if (targetMax !== player.maxHp) {
        const diff = targetMax - (player.maxHp || 100);
        player.maxHp = targetMax;
        player.hp = Math.min(player.maxHp, Math.max(1, (player.hp || 100) + Math.max(0, diff)));
    }
}

    Object.assign(window.AE, {
        SLOT_LIMITS, PROFESSIONS, UNIQUE_PROFESSIONS,
        createProfStats, createProfessionState, ensureProfessionState,
        isSlotLockedByFusion, evaluateProfessionUnlocks, recordProfEvent,
        canSwapProfession, isProfessionActive, equipProfession, unequipProfession,
        canFuseProfession, fuseUniqueProfession, unfuseUniqueProfession,
        getProfessionModifiers, syncProfessionVitals
    });
})();
