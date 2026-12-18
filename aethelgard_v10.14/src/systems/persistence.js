// Module: src/systems/persistence.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.4 — Complete Open-World Expedition Save & Load (v10 + IndexedDB)
// ============================================================================

const SAVE_KEY = 'aethelgard_expedition_v10';
const LEGACY_SAVE_KEY_V9 = 'aethelgard_expedition_v9';
const LEGACY_SAVE_KEY_V8 = 'aethelgard_expedition_v8';

const IDB_NAME = 'aethelgard_saves_db';
const IDB_STORE = 'expeditions';
const IDB_KEY = 'active_v10';

function openSaveDB() {
    return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
            reject(new Error('IndexedDB unavailable'));
            return;
        }
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(IDB_STORE)) {
                db.createObjectStore(IDB_STORE);
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
    });
}

function saveToIDB(data) {
    return openSaveDB().then(db => new Promise((resolve, reject) => {
        try {
            const tx = db.transaction(IDB_STORE, 'readwrite');
            tx.objectStore(IDB_STORE).put(data, IDB_KEY);
            tx.oncomplete = () => { db.close(); resolve(true); };
            tx.onerror = () => { db.close(); reject(tx.error); };
        } catch (err) {
            db.close();
            reject(err);
        }
    })).catch(() => false);
}

function loadFromIDB() {
    return openSaveDB().then(db => new Promise((resolve, reject) => {
        try {
            const tx = db.transaction(IDB_STORE, 'readonly');
            const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
            req.onsuccess = () => { db.close(); resolve(req.result || null); };
            req.onerror = () => { db.close(); reject(req.error); };
        } catch (err) {
            db.close();
            reject(err);
        }
    })).catch(() => null);
}

function clearIDB() {
    return openSaveDB().then(db => new Promise((resolve) => {
        try {
            const tx = db.transaction(IDB_STORE, 'readwrite');
            tx.objectStore(IDB_STORE).delete(IDB_KEY);
            tx.oncomplete = () => { db.close(); resolve(true); };
            tx.onerror = () => { db.close(); resolve(false); };
        } catch {
            db.close();
            resolve(false);
        }
    })).catch(() => false);
}

function sanitizePlainArray(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.map(item => {
        if (!item || typeof item !== 'object') return item;
        const out = {};
        for (const [k, v] of Object.entries(item)) {
            if (k === 'mesh' || k === 'group' || k === 'light' || k === '_mesh' || k === 'stages') continue;
            if (v && typeof v === 'object' && typeof v.isVector3 === 'boolean' && v.isVector3) {
                out[k] = [v.x, v.y, v.z];
            } else if (v && typeof v === 'object' && v.isObject3D) {
                continue;
            } else {
                out[k] = v;
            }
        }
        return out;
    });
}

function buildSavePayload(player, world) {
    return {
        version: 10,
        savedAt: Date.now(),
        player: {
            pos: [player.pos.x, player.pos.y, player.pos.z],
            hp: player.hp,
            stamina: player.stamina,
            oxygen: player.oxygen !== undefined ? player.oxygen : 100,
            hunger: player.hunger,
            thirst: player.thirst,
            fatigue: player.fatigue !== undefined ? player.fatigue : 0,
            clothingCondition: player.clothingCondition !== undefined ? player.clothingCondition : 1.0,
            bodyTemp: player.bodyTemp,
            wetness: player.wetness,
            bleeding: player.bleeding || 0,
            spoilTimer: player.spoilTimer || 0,
            waterskinCharges: player.waterskinCharges,
            selectedSlot: player.selectedSlot,
            distanceTraveled: player.distanceTraveled,
            inventory: player.inventory,
            offhand: player.offhand || null,
            selectedMask: player.selectedMask || 'none',
            equippedHelmet: player.equippedHelmet || null,
            equippedChest: player.equippedChest || null,
            equippedBoots: player.equippedBoots || null,
            equippedCloak: player.equippedCloak || null,
            baseMaxHp: player.baseMaxHp || 100,
            maxHp: player.maxHp || 100,
            maxStamina: player.maxStamina || 100,
            nutritionHpBonus: player.nutritionHpBonus || 0,
            sickness: player.sickness || 0,
            fracture: player.fracture || 0,
            infection: player.infection || 0,
            buffs: player.buffs || { vigor: 0, calm: 0 },
            profStats: player.profStats || null,
            professions: player.professions || null,
            nutrition: player.nutrition || null
        },
        world: {
            seed: world.seed,
            day: world.day,
            timeOfDay: world.timeOfDay,
            seasonIndex: world.seasonIndex,
            dayInSeason: world.dayInSeason,
            lastRestHour: world.lastRestHour,
            weatherName: world.weather ? world.weather.name : 'Clear Skies',
            exploredChunks: Array.from(world.exploredChunks || []),
            harvestedTiles: Array.from(world.harvestedTiles || []),
            voxelEdits: Array.from((world.voxelEdits && world.voxelEdits.entries) ? world.voxelEdits.entries() : []),
            codex: {
                biomes: Array.from((world.codex && world.codex.biomes) ? world.codex.biomes : []),
                species: Array.from((world.codex && world.codex.species) ? world.codex.species : []),
                craftedTier2: Boolean(world.codex && world.codex.craftedTier2),
                reachedWinter: Boolean(world.codex && world.codex.reachedWinter)
            },
            respawnPos: world.respawnPos || null,
            tamedWolf: (world.tamedWolf && world.tamedWolf.hp > 0) ? {
                species: world.tamedWolf.species || 'wolf',
                pos: [world.tamedWolf.pos.x, world.tamedWolf.pos.y, world.tamedWolf.pos.z],
                hp: world.tamedWolf.hp,
                maxHp: world.tamedWolf.maxHp || 110,
                companionMode: world.tamedWolf.companionMode || 'follow',
                title: world.tamedWolf.title || null
            } : null,
            structures: (world.structures || []).filter(s => s.type !== 'relic_chest' && s.type !== 'blasting_bomb').map(s => ({
                type: s.type, wx: s.wx, wz: s.wz, height: s.height,
                fuel: s.fuel, timer: s.timer, triggered: s.triggered,
                hasFruit: s.hasFruit, stage: s.stage, growthTimer: s.growthTimer,
                chestItems: s.chestItems || undefined
            })),
            pois: Array.from((world.pois && world.pois.values) ? world.pois.values() : []).filter(p => p.discovered || p.looted || p.relicLooted).map(p => ({
                id: p.id, type: p.type, name: p.name, wx: p.wx, wz: p.wz, height: p.height,
                discovered: p.discovered, looted: p.looted, relicLooted: Boolean(p.relicLooted)
            })),
            prospectPins: world.prospectPins || [],
            charcoalPits: sanitizePlainArray(world.charcoalPits),
            pitKilns: sanitizePlainArray(world.pitKilns),
            farmlandPlots: sanitizePlainArray(world.farmlandPlots),
            beeSkeps: sanitizePlainArray(world.beeSkeps),
            compostBarrels: sanitizePlainArray(world.compostBarrels),
            bloomeryBatches: sanitizePlainArray(world.bloomeryBatches),
            cementationFurnaces: sanitizePlainArray(world.cementationFurnaces),
            mechPowerNetworks: sanitizePlainArray(world.mechPowerNetworks),
            chiselBlocks: sanitizePlainArray(world.chiselBlocks),
            barrels: sanitizePlainArray(world.barrels),
            cookingPots: sanitizePlainArray(world.cookingPots),
            worldCrocks: sanitizePlainArray(world.worldCrocks),
            clayOvens: sanitizePlainArray(world.clayOvens),
            groundPiles: sanitizePlainArray(world.groundPiles),
            querns: sanitizePlainArray(world.querns),
            windmills: sanitizePlainArray(world.windmills),
            helveHammers: sanitizePlainArray(world.helveHammers),
            firepits: sanitizePlainArray(world.firepits)
        }
    };
}

function saveExpedition(player, world) {
    try {
        const data = buildSavePayload(player, world);
        let lsOk = false;
        try {
            localStorage.setItem(SAVE_KEY, JSON.stringify(data));
            lsOk = true;
        } catch {
            // LocalStorage quota exceeded (e.g., large voxelEdits) — rely on IndexedDB mirror
            lsOk = false;
        }
        // Always mirror asynchronously to IndexedDB for large-world durability
        if (typeof indexedDB !== 'undefined') {
            saveToIDB(data);
            return true;
        }
        return lsOk;
    } catch {
        return false;
    }
}

async function saveExpeditionAsync(player, world) {
    try {
        const data = buildSavePayload(player, world);
        let lsOk = false;
        try {
            localStorage.setItem(SAVE_KEY, JSON.stringify(data));
            lsOk = true;
        } catch {
            lsOk = false;
        }
        const idbOk = await saveToIDB(data);
        return lsOk || idbOk;
    } catch {
        return false;
    }
}

function migrateSaveToV9(parsed) {
    if (!parsed || (parsed.version !== 8 && parsed.version !== 9 && parsed.version !== 10)) return null;
    const p = parsed.player || {};
    p.inventory = Array.isArray(p.inventory) ? p.inventory : [];
    // Migrate legacy string equippedChest ('iron_armor') out of inventory into a full object
    if (typeof p.equippedChest === 'string') {
        const chestId = p.equippedChest;
        const ITEMS = (typeof window !== 'undefined' && window.AE && window.AE.ITEMS) ? window.AE.ITEMS : {};
        const def = ITEMS[chestId];
        const idx = p.inventory.findIndex(it => it && it.id === chestId && it.count > 0);
        if (idx >= 0) {
            const src = p.inventory[idx];
            if (src.count > 1) src.count -= 1;
            else p.inventory.splice(idx, 1);
            p.equippedChest = {
                id: chestId,
                count: 1,
                durability: src.durability !== undefined ? src.durability : (def && def.maxDurability ? def.maxDurability : 150),
                infusion: src.infusion || null
            };
        } else {
            p.equippedChest = {
                id: chestId,
                count: 1,
                durability: def && def.maxDurability ? def.maxDurability : 150,
                infusion: null
            };
        }
    }
    if (p.equippedHelmet === undefined) p.equippedHelmet = null;
    if (p.equippedBoots === undefined) p.equippedBoots = null;
    if (!p.profStats && typeof window !== 'undefined' && window.AE && window.AE.createProfStats) {
        p.profStats = window.AE.createProfStats();
        p.profStats.distanceTraveled = Math.max(0, Math.round(p.distanceTraveled || 0));
        if (parsed.world) {
            p.profStats.daysSurvived = Math.max(1, parsed.world.day || 1);
            if (parsed.world.codex && Array.isArray(parsed.world.codex.biomes)) {
                p.profStats.biomesVisited = Math.max(1, parsed.world.codex.biomes.length);
            }
        }
    }
    if (!p.professions && typeof window !== 'undefined' && window.AE && window.AE.createProfessionState) {
        p.professions = window.AE.createProfessionState();
    }
    if (typeof window !== 'undefined' && window.AE && window.AE.evaluateProfessionUnlocks) {
        window.AE.evaluateProfessionUnlocks(p, null);
    }
    parsed.player = p;
    parsed.version = Math.max(parsed.version || 9, 9);
    return parsed;
}

function migrateSaveToV10(raw) {
    const base = migrateSaveToV9 ? migrateSaveToV9(raw) : raw;
    if (!base || typeof base !== 'object') return base;
    if (base.player) {
        if (!base.player.nutrition) {
            base.player.nutrition = { protein: 50, veg: 45, grain: 45, fruit: 40, dairy: 20 };
        }
        if (typeof base.player.fatigue !== 'number') base.player.fatigue = 0;
        if (typeof base.player.clothingCondition !== 'number') base.player.clothingCondition = 1.0;
        if (typeof base.player.nutritionHpBonus !== 'number') base.player.nutritionHpBonus = 0;
    }
    if (base.world) {
        if (!Array.isArray(base.world.pitKilns)) base.world.pitKilns = [];
        if (!Array.isArray(base.world.charcoalPits)) base.world.charcoalPits = [];
        if (!Array.isArray(base.world.farmlandPlots)) base.world.farmlandPlots = [];
        if (!Array.isArray(base.world.beeSkeps)) base.world.beeSkeps = [];
        if (!Array.isArray(base.world.compostBarrels)) base.world.compostBarrels = [];
        if (!Array.isArray(base.world.bloomeryBatches)) base.world.bloomeryBatches = [];
        if (!Array.isArray(base.world.cementationFurnaces)) base.world.cementationFurnaces = [];
        if (!Array.isArray(base.world.mechPowerNetworks)) base.world.mechPowerNetworks = [];
        if (!Array.isArray(base.world.chiselBlocks)) base.world.chiselBlocks = [];
        if (!Array.isArray(base.world.barrels)) base.world.barrels = [];
        if (!Array.isArray(base.world.cookingPots)) base.world.cookingPots = [];
        if (!Array.isArray(base.world.worldCrocks)) base.world.worldCrocks = [];
        if (!Array.isArray(base.world.clayOvens)) base.world.clayOvens = [];
        if (!Array.isArray(base.world.groundPiles)) base.world.groundPiles = [];
        if (!Array.isArray(base.world.querns)) base.world.querns = [];
        if (!Array.isArray(base.world.windmills)) base.world.windmills = [];
        if (!Array.isArray(base.world.helveHammers)) base.world.helveHammers = [];
        if (!Array.isArray(base.world.firepits)) base.world.firepits = [];
    }
    base.version = Math.max(base.version || 9, 10);
    return base;
}

function loadExpedition() {
    try {
        const rawV10 = localStorage.getItem(SAVE_KEY);
        if (rawV10) return migrateSaveToV10(JSON.parse(rawV10));
        const rawV9 = localStorage.getItem(LEGACY_SAVE_KEY_V9);
        if (rawV9) return migrateSaveToV10(JSON.parse(rawV9));
        const rawV8 = localStorage.getItem(LEGACY_SAVE_KEY_V8);
        if (rawV8) return migrateSaveToV10(JSON.parse(rawV8));
        return null;
    } catch {
        return null;
    }
}

async function loadExpeditionAsync() {
    const syncSave = loadExpedition();
    const idbRaw = await loadFromIDB();
    if (idbRaw) {
        const idbSave = migrateSaveToV10(idbRaw);
        if (!syncSave) return idbSave;
        if ((idbSave.savedAt || 0) > (syncSave.savedAt || 0)) return idbSave;
    }
    return syncSave;
}

function clearSavedExpedition() {
    try {
        localStorage.removeItem(SAVE_KEY);
        localStorage.removeItem(LEGACY_SAVE_KEY_V9);
        localStorage.removeItem(LEGACY_SAVE_KEY_V8);
    } catch { /* ignore */ }
    clearIDB();
}

    Object.assign(window.AE, {
        saveExpedition, saveExpeditionAsync,
        loadExpedition, loadExpeditionAsync,
        clearSavedExpedition,
        migrateSaveToV9, migrateSaveToV10
    });
})();
