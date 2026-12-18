// Module: src/systems/workstations.js
(function () {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.0 — Minecraft-Style Visual Workstation UI Windows
// Separate visual windows for Furnace / Bloomery / Campfire (Input + Fuel +
// Animated Flame & Arrow + Output), Crafting Table / Anvil (3×3 Grid +
// Auto-Fill Recipe Book + Mouse Click/Drag Item Movement) & Runeforge Altar
// (4 Catalyst Types: Ember / Frost / Lunar / Solar, Socket Infusion UI)
// ============================================================================

    const { ITEMS, RECIPES, SVG_ICONS } = window.AE;

    function wsMatchesMat(itemId, reqId) {
        return window.AE.matchesMaterialTag ? window.AE.matchesMaterialTag(itemId, reqId) : (itemId === reqId);
    }
    function wsCountMat(player, reqId) {
        return window.AE.countMaterialInInv
            ? window.AE.countMaterialInInv(player, reqId)
            : (player.inventory || []).reduce((s, it) => s + (it && wsMatchesMat(it.id, reqId) ? it.count : 0), 0);
    }
    function wsTakeMat(player, reqId, need, onInvChange) {
        const takenList = [];
        let rem = need;
        for (let pass = 0; pass < 2 && rem > 0; pass++) {
            for (let i = player.inventory.length - 1; i >= 0 && rem > 0; i--) {
                const it = player.inventory[i];
                if (!it || !it.id) continue;
                const ok = pass === 0 ? (it.id === reqId) : wsMatchesMat(it.id, reqId);
                if (!ok) continue;
                const take = Math.min(rem, it.count);
                it.count -= take;
                rem -= take;
                takenList.push({ id: it.id, count: take });
                if (it.count <= 0) (i < 8 ? (player.inventory[i] = null) : player.inventory.splice(i, 1));
            }
        }
        if (onInvChange) onInvChange();
        return takenList;
    }


    const FUEL_VALUES = {
        coal: 76, charcoal: 56, stick: 12, oak_log: 28, pine_log: 28, birch_log: 26, ancient_log: 36,
        redwood_log: 34, jungle_log: 30, swamp_log: 28, acacia_log: 28,
        planks: 16, pine_planks: 16, birch_planks: 16,
        ancient_planks: 20, redwood_planks: 18, jungle_planks: 16, swamp_planks: 16, acacia_planks: 16,
        fiber: 6
    };

    const SMELT_MAP = {
        raw_meat: { out: 'cooked_meat', count: 1, time: 3.5, stations: ['campfire', 'furnace', 'bloomery'] },
        fish: { out: 'cooked_fish', count: 1, time: 3.2, stations: ['campfire', 'furnace'] },
        oak_log: { out: 'charcoal', count: 2, time: 3.5, stations: ['furnace', 'campfire'] },
        pine_log: { out: 'charcoal', count: 2, time: 3.5, stations: ['furnace', 'campfire'] },
        birch_log: { out: 'charcoal', count: 2, time: 3.5, stations: ['furnace', 'campfire'] },
        redwood_log: { out: 'charcoal', count: 3, time: 4.0, stations: ['furnace', 'campfire'] },
        copper_nugget: { out: 'copper_ingot', req: 4, count: 1, time: 4.5, stations: ['furnace', 'bloomery'] },
        lead_nugget: { out: 'lead_ingot', req: 2, count: 1, time: 4.0, stations: ['furnace', 'bloomery'] },
        gold_nugget: { out: 'gold_ingot', req: 2, count: 1, time: 4.5, stations: ['furnace', 'bloomery'] },
        silver_nugget: { out: 'silver_ingot', req: 2, count: 1, time: 4.5, stations: ['furnace', 'bloomery'] },
        iron_ore: { out: 'iron_bloom', req: 4, count: 2, time: 6.0, stations: ['bloomery'] },
        sand: { out: 'glass_pane', count: 1, time: 4.0, stations: ['furnace'] },
        dirt: { out: 'mudbricks', count: 2, time: 3.5, stations: ['furnace', 'campfire'] }
    };

    let craftableOnlyFilter = false;


    let activeRecipeCat = 'all';
    const RECIPE_CATS = [
        { id: 'all', label: 'All' },
        { id: 'tools', label: 'Tools' },
        { id: 'wood', label: 'Wood' },
        { id: 'stone', label: 'Stone' },
        { id: 'metals', label: 'Metals' },
        { id: 'survival', label: 'Survival' }
    ];
    function getRecipeCategory(r) {
        const id = (r.id || '').toLowerCase();
        const out = (r.output && r.output.item ? r.output.item : '').toLowerCase();
        if (/pick|axe|hammer|spear|bow|arrow|pan/.test(id) || /pick|axe|hammer|spear|bow|arrow|pan/.test(out)) return 'tools';
        if (/ingot|bloom|anvil|lantern|bronze|steel|copper/.test(id) || /ingot|bloom|anvil|lantern/.test(out)) return 'metals';
        if (/furnace|bloomery|brick|stone|mortar|glass/.test(id) || /furnace|brick|stone|mortar|glass/.test(out)) return 'stone';
        if (/plank|workbench|support|door|stair|chest|raft|shelter|snare|log/.test(id) || /plank|workbench|support|door|stair|chest|raft/.test(out)) return 'wood';
        return 'survival';
    }
    function formatRecipeCostShort(cost) {
        return Object.entries(cost || {}).map(([k, v]) => {
            const nm = k === 'planks' ? 'Planks' : (k === 'stone' ? 'Stone' : ((ITEMS[k] && ITEMS[k].name) || k));
            return `${v} ${nm}`;
        }).join(' · ');
    }

    let activeStation = null; // { type: 'furnace'|'table'|'campfire'|'bloomery'|'anvil', key, state }
    let heldCursorItem = null; // { id, count } when moving item with mouse click
    let heldSourceInvIdx = -1; // preserves hotbar 1-8 spatial order when swapping
    const stationStates = new Map();

    function getOrCreateFurnaceState(key, stationType = 'furnace') {
        if (!stationStates.has(key)) {
            stationStates.set(key, {
                stationType,
                input: null,  // { id, count }
                fuel: null,   // { id, count }
                output: null, // { id, count }
                burnTime: 0,
                maxBurnTime: 1,
                smeltProgress: 0,
                smeltDuration: 4.5
            });
        }
        return stationStates.get(key);
    }

    function getOrCreateTableState(key) {
        if (!stationStates.has(key)) {
            stationStates.set(key, {
                grid: new Array(9).fill(null),
                selectedRecipeId: null,
                rfTarget: null,
                rfCatalyst: null
            });
        }
        return stationStates.get(key);
    }

    function iconMarkup(itemId) {
        const def = ITEMS[itemId];
        if (!def) return '';
        return SVG_ICONS[def.iconKey] || '';
    }

    function addToPlayerInv(player, id, count, onInvChange, meta = null) {
        if (window.AE.addItem) {
            window.AE.addItem(player, id, count, onInvChange, meta);
        } else {
            const hasDur = Boolean((ITEMS[id] && ITEMS[id].maxDurability) || (meta && meta.durability !== undefined));
            const ex = (!hasDur && !(meta && meta.infusion)) ? player.inventory.find(i => i && i.id === id && !i.infusion && i.durability === undefined) : null;
            if (ex) ex.count += count;
            else player.inventory.push({ id, count, ...(meta || {}) });
            if (onInvChange) onInvChange();
        }
    }

    function recordStationCraftEvents(player, stationType, itemId, count, showToast) {
        if (!player || !itemId) return;
        const outDef = ITEMS[itemId];
        const wRef = window.AE._worldRef;
        if (wRef && wRef.codex && outDef && ((outDef.tier && outDef.tier >= 3) || outDef.armorSet === 'bronze' || outDef.armorSet === 'obsidian' || outDef.armorSet === 'iron' || outDef.armorSet === 'steel' || itemId === 'recurve_bow')) {
            wRef.codex.craftedTier2 = true;
        }
        if (!window.AE.recordProfEvent) return;
        if (stationType === 'furnace' || stationType === 'bloomery') {
            if (itemId.includes('ingot') || itemId === 'iron_bloom') window.AE.recordProfEvent(player, 'ingotsSmelted', count || 1, showToast);
        }
        if (stationType === 'campfire' && outDef && outDef.category === 'food') {
            window.AE.recordProfEvent(player, 'mealsCooked', 1, showToast);
        }
        if (stationType === 'anvil' && outDef && (outDef.weaponClass || outDef.armorSlot || outDef.blockPct)) {
            window.AE.recordProfEvent(player, 'gearForged', 1, showToast);
        }
        if (outDef && (outDef.armorSlot || outDef.blockPct)) {
            window.AE.recordProfEvent(player, 'armorCrafted', 1, showToast);
        }
        if (itemId === 'poultice' || itemId === 'yarrow_tea') {
            window.AE.recordProfEvent(player, 'medsCrafted', 1, showToast);
        }
    }

    function takeFromPlayerInv(player, id, count, onInvChange) {
        const idx = player.inventory.findIndex(i => i && i.id === id);
        if (idx === -1) return 0;
        const take = Math.min(count, player.inventory[idx].count);
        player.inventory[idx].count -= take;
        if (player.inventory[idx].count <= 0) (idx < 8 ? (player.inventory[idx] = null) : player.inventory.splice(idx, 1));
        if (onInvChange) onInvChange();
        return take;
    }

    function returnHeldToPlayer(player, onInvChange) {
        if (heldCursorItem) {
            if (heldSourceInvIdx < 0) {
                addToPlayerInv(player, heldCursorItem.id, heldCursorItem.count, onInvChange, {
                    durability: heldCursorItem.durability,
                    infusion: heldCursorItem.infusion
                });
            }
            heldCursorItem = null;
            heldSourceInvIdx = -1;
        }
    }

    function openWorkstationUI(stationType, stationKey, player, onInvChange, showToast, extraObj = null) {
        if (activeStation && activeStation.type !== stationType) {
            returnGridItemsToPlayer(activeStation);
            stopInvPreview();
        }
        if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
        const isSmelter = (stationType === 'furnace' || stationType === 'bloomery' || stationType === 'campfire');
        const isChest = (stationType === 'chest');
        const state = isChest
            ? (extraObj || { chestItems: [] })
            : (isSmelter ? getOrCreateFurnaceState(stationKey, stationType) : getOrCreateTableState(stationKey));
        if (isChest && !Array.isArray(state.chestItems)) state.chestItems = [];
        if (isChest) state.isOpen = true;
        activeStation = { type: stationType, key: stationKey, isSmelter, isChest, state, player, onInvChange, showToast };

        const modal = document.getElementById('workstation-modal');
        if (!modal) return;
        modal.classList.remove('hidden');
        if (window.AE.soundEngine && window.AE.soundEngine.playUiClick) window.AE.soundEngine.playUiClick();
        renderWorkstationUI();
    }

    let invPreviewCanvas = null;
    let invPreviewRenderer = null;
    let invPreviewScene = null;
    let invPreviewCam = null;
    let invPreviewRoot = null;
    let invPreviewRaf = 0;
    let invPreviewYaw = 0.42;
    let invPreviewDragging = false;
    let invPreviewLastX = 0;
    let invPreviewEventsBound = false;

    function stopInvPreview() {
        if (invPreviewRaf) { cancelAnimationFrame(invPreviewRaf); invPreviewRaf = 0; }
        invPreviewDragging = false;
    }

    function returnGridItemsToPlayer(st) {
        if (!st || !st.state || !st.state.grid || !st.player) return;
        let returned = false;
        for (let i = 0; i < st.state.grid.length; i++) {
            const g = st.state.grid[i];
            if (g && g.count > 0) {
                addToPlayerInv(st.player, g.id, g.count, null);
                st.state.grid[i] = null;
                returned = true;
            }
        }
        if (returned && st.onInvChange) st.onInvChange();
    }

    function mountInvCharacterPreview(stageEl, player) {
        stopInvPreview();
        if (!stageEl || !player || !player.mesh || typeof THREE === 'undefined' || typeof document === 'undefined') return;
        try {
            // Reuse ONE persistent canvas & WebGLRenderer across all re-renders (zero WebGL context leaks!)
            if (!invPreviewCanvas) {
                invPreviewCanvas = document.createElement('canvas');
                invPreviewCanvas.id = 'inv-char-preview';
                invPreviewCanvas.width = 210;
                invPreviewCanvas.height = 215;
                invPreviewCanvas.onpointerdown = (ev) => { invPreviewDragging = true; invPreviewLastX = ev.clientX; };
                invPreviewCanvas.onpointermove = (ev) => {
                    if (!invPreviewDragging) return;
                    invPreviewYaw += (ev.clientX - invPreviewLastX) * 0.015;
                    invPreviewLastX = ev.clientX;
                };
            }
            if (!invPreviewEventsBound && typeof window !== 'undefined' && window.addEventListener) {
                invPreviewEventsBound = true;
                window.addEventListener('pointerup', () => { invPreviewDragging = false; }, { passive: true });
            }
            stageEl.insertBefore(invPreviewCanvas, stageEl.firstChild);

            if (!invPreviewRenderer) {
                invPreviewRenderer = new THREE.WebGLRenderer({ canvas: invPreviewCanvas, alpha: true, antialias: true });
                invPreviewRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
                invPreviewRenderer.setSize(210, 215, false);
                invPreviewScene = new THREE.Scene();
                invPreviewCam = new THREE.PerspectiveCamera(34, 210 / 215, 0.1, 20);
                invPreviewCam.position.set(0, 0.92, 3.05);
                invPreviewCam.lookAt(0, 0.84, 0);
                invPreviewScene.add(new THREE.HemisphereLight(0xaec6de, 0x3b444f, 0.92));
                const keyL = new THREE.DirectionalLight(0xfff1d6, 0.95);
                keyL.position.set(2.2, 3.5, 2.8);
                invPreviewScene.add(keyL);
                const rimL = new THREE.DirectionalLight(0x6aa0c8, 0.45);
                rimL.position.set(-2.5, 2.0, -2.2);
                invPreviewScene.add(rimL);
            }

            if (invPreviewRoot) invPreviewScene.remove(invPreviewRoot);
            invPreviewRoot = new THREE.Group();
            const clone = player.mesh.clone(true);
            clone.visible = true;
            clone.position.set(0, 0, 0);
            clone.rotation.set(0, 0, 0);
            clone.scale.set(1, 1, 1);
            // Normalize live swimming/blocking/crouching limb poses + keep heroic arm stance clear of torso
            if (clone.children && clone.children.length >= 7) {
                for (let ci = 0; ci < clone.children.length; ci++) {
                    const ch = clone.children[ci];
                    if (ch && ch.rotation) ch.rotation.x = 0;
                    if (ch && ch.scale) ch.scale.set(1, 1, 1);
                }
                if (clone.children[5] && clone.children[5].rotation) clone.children[5].rotation.z = 0.14;
                if (clone.children[6] && clone.children[6].rotation) {
                    clone.children[6].rotation.z = -0.22;
                    clone.children[6].rotation.x = -0.14;
                }
            }
            const stripLights = (node) => {
                if (!node) return;
                if (node.isPointLight || (node.intensity !== undefined && !node.geometry)) node.intensity = 0;
                if (node.children) for (let i = 0; i < node.children.length; i++) stripLights(node.children[i]);
            };
            stripLights(clone);
            invPreviewRoot.add(clone);
            invPreviewScene.add(invPreviewRoot);

            const tick = () => {
                if (!activeStation || activeStation.type !== 'inventory') { stopInvPreview(); return; }
                if (!invPreviewDragging) invPreviewYaw += 0.006;
                if (invPreviewRoot) invPreviewRoot.rotation.y = invPreviewYaw;
                invPreviewRenderer.render(invPreviewScene, invPreviewCam);
                invPreviewRaf = requestAnimationFrame(tick);
            };
            tick();
        } catch (_err) {
            // Gracefully skip WebGL preview if context unavailable
        }
    }

    function getActiveWorkstationType() { return activeStation ? activeStation.type : null; }

    function closeWorkstationUI() {
        stopInvPreview();
        if (!activeStation) return;
        const { player, onInvChange, isSmelter, state } = activeStation;
        returnHeldToPlayer(player, onInvChange);
        // Return items left in 3x3 crafting grid or Runeforge slots back to player inventory on close
        if (!isSmelter && state) {
            if (state.grid) {
                for (let i = 0; i < 9; i++) {
                    if (state.grid[i]) {
                        addToPlayerInv(player, state.grid[i].id, state.grid[i].count, onInvChange, {
                            durability: state.grid[i].durability,
                            infusion: state.grid[i].infusion
                        });
                        state.grid[i] = null;
                    }
                }
            }
            if (state.rfTarget) {
                addToPlayerInv(player, state.rfTarget.id, state.rfTarget.count || 1, onInvChange, {
                    durability: state.rfTarget.durability,
                    infusion: state.rfTarget.infusion
                });
                state.rfTarget = null;
            }
            if (state.rfCatalyst) {
                addToPlayerInv(player, state.rfCatalyst.id, state.rfCatalyst.count || 1, onInvChange);
                state.rfCatalyst = null;
            }
        }
        if (activeStation.isChest && state) state.isOpen = false;
        activeStation = null;
        const modal = document.getElementById('workstation-modal');
        if (modal) modal.classList.add('hidden');
        updateCursorGhost(null);
    }

    function isWorkstationOpen() {
        return activeStation !== null;
    }

    function updateCursorGhost(ev) {
        const ghost = document.getElementById('ws-cursor-ghost');
        if (!ghost) return;
        if (!heldCursorItem) {
            ghost.classList.add('hidden');
            return;
        }
        ghost.classList.remove('hidden');
        ghost.innerHTML = `${iconMarkup(heldCursorItem.id)}<span class="ws-slot-qty">${heldCursorItem.count}</span>`;
        if (ev) {
            ghost.style.left = `${ev.clientX + 10}px`;
            ghost.style.top = `${ev.clientY + 10}px`;
        }
    }

    function matchesExactGridRecipe(r, grid, gridLen) {
        const keys = Object.keys(r.cost || {});
        if (keys.length === 0) return false;
        // Every non-empty item in the grid MUST belong to this recipe's cost keys (prevents subset hijacking!)
        for (let i = 0; i < gridLen; i++) {
            if (!grid[i]) continue;
            let belongs = false;
            for (let j = 0; j < keys.length; j++) {
                if (wsMatchesMat(grid[i].id, keys[j])) { belongs = true; break; }
            }
            if (!belongs) return false;
        }
        for (let j = 0; j < keys.length; j++) {
            const k = keys[j];
            let have = 0;
            for (let i = 0; i < gridLen; i++) {
                if (grid[i] && wsMatchesMat(grid[i].id, k)) have += grid[i].count;
            }
            if (have < r.cost[k]) return false;
        }
        return true;
    }

    function findMatchingRecipeForGrid(grid, stationType, selectedRecipeId = null) {
        const allowedStations = stationType === 'anvil'
            ? ['anvil']
            : (stationType === 'inventory' || stationType === 'hand' ? ['hand'] : ['hand', 'table', 'workbench']);
        const gridLen = (stationType === 'inventory' || stationType === 'hand') ? 4 : 9;
        // Check user-clicked recipe first if it matches!
        if (selectedRecipeId) {
            const selRec = RECIPES.find(r => r.id === selectedRecipeId);
            if (selRec && selRec.output && selRec.output.item && allowedStations.includes(selRec.station) && matchesExactGridRecipe(selRec, grid, gridLen)) {
                return selRec;
            }
        }
        for (const r of RECIPES) {
            if (!r.output || !r.output.item) continue;
            if (!allowedStations.includes(r.station)) continue;
            if (matchesExactGridRecipe(r, grid, gridLen)) return r;
        }
        return null;
    }

    function renderSlotHTML(item, placeholder = '', player = null, hideQtyOne = false) {
        if (!item) return `<span class="ws-slot-ph">${placeholder}</span>`;
        const def = ITEMS[item.id];
        const infDefs = window.AE.INFUSION_DEFS || {};
        const infDef = item.infusion && infDefs[item.infusion] ? infDefs[item.infusion] : null;
        const title = def ? `${def.name}${infDef ? ` [${infDef.name}]` : ''}` : item.id;
        const qtyLabel = (item.id === 'waterskin' && player && player.waterskinCharges !== undefined)
            ? `${player.waterskinCharges}/3`
            : item.count;
        let durBar = '';
        if (def && def.maxDurability) {
            const effMax = (window.AE.getEffectiveMaxDurability && window.AE.getEffectiveMaxDurability(player, item)) || def.maxDurability;
            const curDur = item.durability !== undefined ? item.durability : effMax;
            const pct = Math.max(0, Math.min(100, (curDur / effMax) * 100));
            const dCol = pct > 50 ? '#6aa86e' : (pct > 20 ? '#d98b48' : '#d9534f');
            durBar = `<span class="ws-dur-track"><span class="ws-dur-fill" style="width:${pct.toFixed(0)}%;background:${dCol};"></span></span>`;
        }
        const infPip = infDef ? `<span class="infusion-pip" style="background:${infDef.hex};box-shadow:0 0 6px ${infDef.hex};" title="${infDef.name}"></span>` : '';
        const showQty = !(((def && def.maxDurability) || hideQtyOne) && item.count === 1);
        return `<div class="ws-slot-item" title="${title}">${iconMarkup(item.id)}${infPip}${showQty ? `<span class="ws-slot-qty">${qtyLabel}</span>` : ''}${durBar}</div>`;
    }

    function renderWorkstationUI() {
        if (!activeStation) return;
        const { type, isSmelter, state, player, onInvChange, showToast } = activeStation;
        const titleEl = document.getElementById('ws-title');
        const bodyEl = document.getElementById('ws-body');
        const invEl = document.getElementById('ws-player-inv');
        if (!titleEl || !bodyEl || !invEl) return;

        const titles = {
            furnace: 'Stone Furnace',
            bloomery: 'Iron Bloomery',
            campfire: 'Campfire Hearth',
            table: 'Crafting Table',
            anvil: 'Forging Anvil',
            runeforge: 'Runeforge Altar',
            inventory: 'Character & Inventory',
            hand: 'Hand Crafting',
            chest: 'Storage Chest'
        };
        const winEl = (typeof document.querySelector === 'function') ? document.querySelector('#workstation-modal .ws-window') : null;
        if (winEl) {
            winEl.classList.remove('ws-theme-table', 'ws-theme-furnace', 'ws-theme-bloomery', 'ws-theme-anvil', 'ws-theme-runeforge', 'ws-theme-campfire', 'ws-theme-inventory', 'ws-theme-hand', 'ws-theme-chest');
            winEl.classList.add(`ws-theme-${type}`);
        }
        titleEl.textContent = titles[type] || 'Workstation';

        const subEl = document.getElementById('ws-subtitle');
        const embEl = document.getElementById('ws-emblem');
        const SUB_MAP = {
            inventory: 'Equipment, Helmet/Chest/Boots Armor Slots, Masks & Satchel (I)',
            hand: 'Dedicated 2×2 Field Bushcraft & Hand Crafting (B)',
            table: '3×3 Joinery Workbench · Tools, Weapons, Masonry & Explosives',
            furnace: '1084°C Stone Hearth · Charcoal, Ingots & Bronze Alloys',
            bloomery: '1350°C Clay Shaft Furnace · Iron Blooms & Steel',
            campfire: 'Open Hearth Fire · Roast Meat & Smoke Fish',
            anvil: 'Forged Bronze Anvil · Heavy Weapons, Armor & Repairs',
            runeforge: 'Arcane Runeforge · Socket Sulfur, Geode Crystal, Silver or Gold onto Gear',
            chest: 'Iron-Banded Timber Chest · Click items to stash or withdraw'
        };
        const EMB_MAP = {
            inventory: `<svg viewBox="0 0 24 24" fill="none" stroke="#d49642" stroke-width="1.8"><rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 6V4a4 4 0 0 1 8 0v2"/><line x1="4" y1="12" x2="20" y2="12"/></svg>`,
            hand: `<svg viewBox="0 0 24 24" fill="none" stroke="#d49642" stroke-width="1.8"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`,
            table: `<svg viewBox="0 0 24 24" fill="none" stroke="#d49642" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="9" y1="4" x2="9" y2="20"/><line x1="15" y1="4" x2="15" y2="20"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="3" y1="15" x2="21" y2="15"/></svg>`,
            furnace: `<svg viewBox="0 0 24 24" fill="none" stroke="#f97316" stroke-width="1.8"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 21v-5a3 3 0 0 1 6 0v5"/><path d="M12 10c1.4-1.6 1.2-3.4 0-4.5-1.2 1.1-1.4 2.9 0 4.5z" fill="#f97316"/></svg>`,
            bloomery: `<svg viewBox="0 0 24 24" fill="none" stroke="#fb923c" stroke-width="1.8"><path d="M7 20l2-15h6l2 15z"/><path d="M10 20v-4a2 2 0 0 1 4 0v4"/></svg>`,
            campfire: `<svg viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="1.8"><path d="M12 3c2.5 3.5 4 6 4 9a4 4 0 1 1-8 0c0-3 1.5-5.5 4-9z" fill="rgba(249,115,22,0.35)"/><line x1="5" y1="20" x2="19" y2="17"/><line x1="5" y1="17" x2="19" y2="20"/></svg>`,
            anvil: `<svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.8"><path d="M3 8h18l-2 4h-3l2 6H6l2-6H5z"/></svg>`,
            runeforge: `<svg viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="1.8"><polygon points="6,20 8,10 16,10 18,20" fill="#1e293b"/><polygon points="12,3 16,8 12,11 8,8" fill="#38bdf8"/></svg>`,
            chest: `<svg viewBox="0 0 24 24" fill="none" stroke="#d49642" stroke-width="1.8"><rect x="3" y="6" width="18" height="14" rx="2"/><line x1="3" y1="11" x2="21" y2="11"/><rect x="10" y="9" width="4" height="4" rx="0.8" fill="#fbbf24" stroke="#92400e"/></svg>`
        };
        if (subEl) subEl.textContent = SUB_MAP[type] || 'Workstation';
        if (embEl) embEl.innerHTML = EMB_MAP[type] || EMB_MAP.inventory;

        const buildCostPills = (cost) => Object.entries(cost || {}).map(([k, v]) => {
            const have = wsCountMat(player, k);
            const ok = have >= v;
            const nm = k === 'planks' ? 'Planks' : (k === 'stone' ? 'Stone' : ((ITEMS[k] && ITEMS[k].name) || k));
            return `<span class="ws-pill ${ok ? 'ok' : 'short'}">${nm} ${have}/${v}</span>`;
        }).join('');

        const switchBar = (type === 'inventory' || type === 'hand') ? `
        <div class="ws-mode-switch">
            <button type="button" class="ws-mode-btn ${type === 'inventory' ? 'active' : ''}" data-ws-switch-tab="inventory">Character &amp; Inventory <span class="key-hint">I</span></button>
            <button type="button" class="ws-mode-btn ${type === 'hand' ? 'active' : ''}" data-ws-switch-tab="hand">Hand Crafting <span class="key-hint">B</span></button>
        </div>` : '';

        if (type === 'inventory') {
            const masks = window.AE.PLAYER_MASKS || [];
            const curMask = player.selectedMask || 'none';
            const armorStats = window.AE.getPlayerArmorStats ? window.AE.getPlayerArmorStats(player) : { helmId: null, chestId: null, bootId: null, cloakOn: false, armorPct: 0, warmthBonus: 3 };
            const heldMain = player.inventory[player.selectedSlot] || null;
            const offId = player.offhand ? player.offhand.id : null;
            const offDef = offId && ITEMS[offId] ? ITEMS[offId] : null;
            const blockPct = (offDef && offDef.blockPct) ? `${Math.round(offDef.blockPct * 100)}%` : '0%';
            const armorPctStr = `${Math.round((armorStats.armorPct || 0) * 100)}%`;
            const warmthVal = `+${armorStats.warmthBonus || 3}°C`;
            const setInfo = (armorStats.activeSet && window.AE.ARMOR_SET_BONUSES && window.AE.ARMOR_SET_BONUSES[armorStats.activeSet])
                ? `<div class="inv-set-badge">Active Set: <strong>${window.AE.ARMOR_SET_BONUSES[armorStats.activeSet].name}</strong></div>` : '';
            const helmObj = (player.equippedHelmet && typeof player.equippedHelmet === 'object') ? player.equippedHelmet : (armorStats.helmId ? { id: armorStats.helmId, count: 1 } : null);
            const chestObj = (player.equippedChest && typeof player.equippedChest === 'object') ? player.equippedChest : (armorStats.chestId ? { id: armorStats.chestId, count: 1 } : null);
            const bootObj = (player.equippedBoots && typeof player.equippedBoots === 'object') ? player.equippedBoots : (armorStats.bootId ? { id: armorStats.bootId, count: 1 } : null);
            const maskCardsHtml = masks.map(m => `
            <button type="button" class="inv-mask-card ${curMask === m.id ? 'active' : ''}" data-ws-mask="${m.id}" title="${m.desc}">
                <span class="inv-mask-swatch" style="background:${m.accent}"></span>
                <span class="inv-mask-info">
                    <span class="inv-mask-name">${m.name}</span>
                    <span class="inv-mask-desc">${m.desc}</span>
                </span>
                ${curMask === m.id ? '<span class="inv-mask-badge">Worn</span>' : ''}
            </button>
        `).join('');
            bodyEl.innerHTML = `
            ${switchBar}
            <div class="inv-char-layout">
                <div class="inv-paperdoll-col">
                    <div class="inv-armor-strip">
                        <div class="inv-eq-slot" title="Helmet Armor — Click or drop a crafted Helmet to equip">
                            <span class="inv-eq-label">Helm</span>
                            <div class="ws-slot ws-armor-btn" data-ws-equip-slot="helmet">${renderSlotHTML(helmObj, 'Helm', player, true)}</div>
                        </div>
                        <div class="inv-eq-slot" title="Chest Armor — Click or drop a crafted Cuirass to equip">
                            <span class="inv-eq-label">Chest</span>
                            <div class="ws-slot ws-armor-btn" data-ws-equip-slot="chest">${renderSlotHTML(chestObj, 'Chest', player, true)}</div>
                        </div>
                        <div class="inv-eq-slot" title="Boots / Greaves — Click or drop crafted Boots to equip">
                            <span class="inv-eq-label">Boots</span>
                            <div class="ws-slot ws-armor-btn" data-ws-equip-slot="boots">${renderSlotHTML(bootObj, 'Boots', player, true)}</div>
                        </div>
                        <div class="inv-eq-slot" title="Cloak Slot — Click to equip/unequip Wolf-Pelt Cloak (+14°C)">
                            <span class="inv-eq-label">Cloak</span>
                            <div class="ws-slot ws-armor-btn" data-ws-equip-cloak="1">${armorStats.cloakOn ? renderSlotHTML({ id: 'cloak', count: 1 }, 'Cloak', player, true) : '<span class="ws-slot-ph">Cloak</span>'}</div>
                        </div>
                        <div class="inv-eq-slot" title="Off-Hand Slot — Equip Shield, Torch or Lantern (Press X to swap)">
                            <span class="inv-eq-label">Off</span>
                            <div class="ws-slot ws-offhand-slot" data-ws-offhand="1">${renderSlotHTML(player.offhand, 'Off', player, true)}</div>
                        </div>
                        <div class="inv-eq-slot" title="Active Main-Hand Slot">
                            <span class="inv-eq-label">Main</span>
                            <div class="ws-slot inv-static-slot">${renderSlotHTML(heldMain, 'Hand', player, true)}</div>
                        </div>
                    </div>
                    <div id="inv-preview-stage" class="inv-preview-stage">
                        <span class="inv-preview-hint">Drag to rotate 360° · Shift+Click gear below to equip</span>
                    </div>
                    <div class="inv-stats-row mono-num">
                        <span>Armor: <strong>${armorPctStr}</strong></span>
                        <span>Block: <strong>${blockPct}</strong></span>
                        <span>Warmth: <strong>${warmthVal}</strong></span>
                    </div>
                    ${setInfo}
                </div>
                <div class="inv-wardrobe-col">
                    <div class="ws-book-head">
                        <span class="ws-hint-title">Pathfinder Masks</span>
                        <span class="ws-book-count mono-num">Cosmetic · Free Swap</span>
                    </div>
                    <div class="inv-mask-list">${maskCardsHtml}</div>
                </div>
            </div>
        `;
            const pvStage = document.getElementById('inv-preview-stage');
            if (pvStage) mountInvCharacterPreview(pvStage, player);
        } else if (type === 'runeforge') {
            const infDefs = window.AE.INFUSION_DEFS || {};
            const catMap = {};
            for (const [k, d] of Object.entries(infDefs)) catMap[d.catalyst] = { key: k, def: d };
            const tItem = state.rfTarget || null;
            const cItem = state.rfCatalyst || null;
            const tDef = tItem && ITEMS[tItem.id] ? ITEMS[tItem.id] : null;
            const catInfo = cItem && catMap[cItem.id] ? catMap[cItem.id] : null;
            const isWeapon = Boolean(tDef && (tDef.weaponClass || tDef.damage));
            const isDefense = Boolean(tDef && (tDef.armorSlot || tDef.blockPct));
            const canInfuse = Boolean(tItem && cItem && catInfo && (isWeapon || isDefense) && cItem.count >= catInfo.def.count);
            const existingInf = (tItem && tItem.infusion && infDefs[tItem.infusion])
                ? `<div style="margin-top:4px;font-size:10px;color:${infDefs[tItem.infusion].hex};">Currently socketed: <strong>${infDefs[tItem.infusion].name}</strong> (new catalyst will replace it).</div>`
                : '';
            const previewText = canInfuse
                ? `<strong style="color:${catInfo.def.hex}">${catInfo.def.name}</strong> → ${isWeapon ? catInfo.def.weaponDesc : catInfo.def.armorDesc}${existingInf}`
                : ((tItem && !isWeapon && !isDefense ? 'Target slot accepts forged Weapons, Bows, Shields, Helmets, Chests, or Boots.' : 'Place a forged Weapon/Armor/Shield and Catalyst (Sulfur ×2, Geode Crystal ×2, Silver Ingot ×1, or Gold Ingot ×1).') + existingInf);
            const catalystList = Object.values(infDefs).map(d => {
                const catName = (ITEMS[d.catalyst] && ITEMS[d.catalyst].name) || d.catalyst;
                return `<div class="rf-guide-row"><span class="rf-dot" style="background:${d.hex}"></span><div><strong>${d.name}</strong> (${d.count}× ${catName})<div class="rf-sub">Weapon: ${d.weaponDesc}<br>Armor/Shield: ${d.armorDesc}</div></div></div>`;
            }).join('');
            bodyEl.innerHTML = `
            <div class="ws-runeforge-layout">
                <div class="ws-rf-altar">
                    <div class="ws-rf-slots">
                        <div class="ws-rf-col">
                            <span class="ws-slot-label">Forged Gear</span>
                            <div class="ws-slot ws-slot-lg" data-ws-rf="target">${renderSlotHTML(tItem, 'Gear', player)}</div>
                        </div>
                        <div class="ws-rf-plus">+</div>
                        <div class="ws-rf-col">
                            <span class="ws-slot-label">Catalyst</span>
                            <div class="ws-slot ws-slot-lg" data-ws-rf="catalyst">${renderSlotHTML(cItem, 'Rune', player)}</div>
                        </div>
                    </div>
                    <div class="ws-rf-preview">${previewText}</div>
                    <button type="button" class="btn-primary ${canInfuse ? '' : 'disabled'}" data-ws-rf-infuse="1" ${canInfuse ? '' : 'disabled'}>Socket Elemental Rune</button>
                </div>
                <div class="ws-rf-guide">
                    <div class="ws-hint-title">Runeforge Catalysts</div>
                    ${catalystList}
                    <div class="ws-hint-tip" style="margin-top:8px;">Tip: Shift+Click gear or catalysts in your satchel below to load them directly.</div>
                </div>
            </div>
        `;
        } else if (activeStation.isChest) {
            const chestArr = state.chestItems || [];
            const chestSlots = [];
            for (let ci = 0; ci < 16; ci++) {
                const cIt = chestArr[ci] || null;
                chestSlots.push(`<div class="ws-slot ws-chest-slot" data-ws-chest="${ci}">${renderSlotHTML(cIt, '', player)}</div>`);
            }
            bodyEl.innerHTML = `
            <div class="ws-chest-panel">
                <div class="ws-inv-header">
                    <span class="ws-inv-label">Chest Storage (${chestArr.length}/16)</span>
                    <span class="ws-inv-hint">Click chest item to take · Click satchel item below to store</span>
                </div>
                <div class="ws-inv-grid">${chestSlots.join('')}</div>
            </div>
        `;
        } else if (isSmelter) {
            const burnPct = state.maxBurnTime > 0 ? Math.min(100, Math.round((state.burnTime / state.maxBurnTime) * 100)) : 0;
            const progPct = state.smeltDuration > 0 ? Math.min(100, Math.round((state.smeltProgress / state.smeltDuration) * 100)) : 0;
            const isLit = burnPct > 0;
            const smeltRecipes = RECIPES.filter(r => r.station === type && r.output && r.output.item).sort((a, b) => {
                const ca = Object.entries(a.cost).every(([k, v]) => wsCountMat(player, k) >= v) ? 1 : 0;
                const cb = Object.entries(b.cost).every(([k, v]) => wsCountMat(player, k) >= v) ? 1 : 0;
                return cb - ca;
            });
            bodyEl.innerHTML = `
            <div class="ws-furnace-layout">
                <div class="ws-furnace-chamber ${isLit ? 'is-lit' : ''}">
                    <div class="ws-hearth-badge mono-num">${isLit ? (type === 'bloomery' ? `${state.bellowsBoost > 0 ? 1580 : 1350}°C · LIT` : `${state.bellowsBoost > 0 ? 1320 : 1084}°C · LIT`) : 'COLD HEARTH'}</div>
                    ${(type === 'furnace' || type === 'bloomery') ? `<button type="button" class="ws-bellows-btn" data-ws-pump-bellows="1" title="Pump Leather Bellows to superheat smelting speed (+2.2x)">Pump Bellows ${state.bellowsBoost > 0 ? '(' + Math.ceil(state.bellowsBoost) + 's)' : ''}</button>` : ''}
                    <div class="ws-furnace-row">
                        <div class="ws-furnace-col">
                            <span class="ws-col-cap">Ore / Raw</span>
                            <div class="ws-slot ws-drop-slot" data-ws-slot="input" title="Input (Ore, Raw Meat, Sand, Logs)">${renderSlotHTML(state.input, 'In')}</div>
                            <div class="ws-flame-svg-wrap" title="Fuel Burn: ${burnPct}%">
                                <svg class="ws-flame-svg" viewBox="0 0 32 32">
                                    <path d="M16 4c4 5.5 7 9.5 7 14.5a7 7 0 0 1-14 0C9 13.5 12 9.5 16 4z" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.16)" stroke-width="1.2"/>
                                    <clipPath id="wsFlameClip"><rect x="0" y="${(32 - (burnPct * 0.28)).toFixed(1)}" width="32" height="32"/></clipPath>
                                    <g clip-path="url(#wsFlameClip)">
                                        <path d="M16 4c4 5.5 7 9.5 7 14.5a7 7 0 0 1-14 0C9 13.5 12 9.5 16 4z" fill="#ea580c"/>
                                        <path d="M16 11c2.2 3 3.6 5.2 3.6 7.8a3.6 3.6 0 0 1-7.2 0c0-2.6 1.4-4.8 3.6-7.8z" fill="#fde047"/>
                                    </g>
                                </svg>
                                <span class="ws-burn-pct mono-num">${burnPct}%</span>
                            </div>
                            <div class="ws-slot ws-drop-slot" data-ws-slot="fuel" title="Fuel (Coal, Charcoal, Logs, Planks)">${renderSlotHTML(state.fuel, 'Fuel')}</div>
                            <span class="ws-col-cap">Fuel</span>
                        </div>
                        <div class="ws-progress-col">
                            <div class="ws-arrow-track"><div class="ws-arrow-fill" style="width:${progPct}%"></div></div>
                            <span class="ws-prog-pct mono-num">${progPct}%</span>
                        </div>
                        <div class="ws-furnace-col">
                            <span class="ws-col-cap">Smelted</span>
                            <div class="ws-slot ws-output-slot ${state.output ? 'ready' : ''}" data-ws-slot="output" title="Click to collect smelted output">${renderSlotHTML(state.output, 'Out')}</div>
                        </div>
                    </div>
                </div>
                <div class="ws-recipe-book ws-smelt-book">
                    <div class="ws-book-head">
                        <span class="ws-hint-title">${type === 'bloomery' ? 'Bloomery Metallurgy' : (type === 'furnace' ? 'Crucible & Alloys' : 'Hearth Cooking')}</span>
                        <span class="ws-book-count mono-num">${smeltRecipes.length} recipes</span>
                    </div>
                    <div class="ws-recipe-scroll">
                        ${smeltRecipes.map(r => {
                const canAfford = Object.entries(r.cost).every(([k, v]) => wsCountMat(player, k) >= v);
                return `<button type="button" class="ws-recipe-card ${canAfford ? 'can-craft' : ''}" data-ws-smelt-rec="${r.id}" data-hover-desc="${r.name}: ${r.desc}">
                                <span class="ws-rec-ico">${iconMarkup(r.output.item)}</span>
                                <span class="ws-rec-meta">
                                    <span class="ws-rec-top">
                                        <span class="ws-rec-name">${r.name}</span>
                                        ${canAfford ? '<span class="ws-ready-tag">Ready</span>' : ''}
                                    </span>
                                    <span class="ws-pill-row">${buildCostPills(r.cost)}</span>
                                </span>
                            </button>`;
            }).join('')}
                    </div>
                </div>
            </div>
        `;
        } else {
            const isHandInv = (type === 'inventory' || type === 'hand');
            const gridLen = isHandInv ? 4 : 9;
            const matched = findMatchingRecipeForGrid(state.grid, type, state.selectedRecipeId);
            const allowedStations = type === 'anvil' ? ['anvil'] : (isHandInv ? ['hand'] : ['hand', 'table']);
            const allRecipes = RECIPES.filter(r => allowedStations.includes(r.station) && r.output && r.output.item);
            const availableCats = new Set(allRecipes.map(getRecipeCategory));
            if (activeRecipeCat !== 'all' && !availableCats.has(activeRecipeCat)) activeRecipeCat = 'all';
            const filteredRecipes = allRecipes
                .filter(r => (activeRecipeCat === 'all' || getRecipeCategory(r) === activeRecipeCat)
                    && (!craftableOnlyFilter || Object.entries(r.cost).every(([k, v]) => wsCountMat(player, k) >= v)))
                .sort((a, b) => {
                    const ca = Object.entries(a.cost).every(([k, v]) => wsCountMat(player, k) >= v) ? 1 : 0;
                    const cb = Object.entries(b.cost).every(([k, v]) => wsCountMat(player, k) >= v) ? 1 : 0;
                    return cb - ca;
                });
            const catTabsHtml = RECIPE_CATS
                .filter(c => c.id === 'all' || availableCats.has(c.id))
                .map(c => {
                    const cnt = allRecipes.filter(r => (c.id === 'all' || getRecipeCategory(r) === c.id) && Object.entries(r.cost).every(([k, v]) => wsCountMat(player, k) >= v)).length;
                    return `<button type="button" class="ws-cat-tab ${activeRecipeCat === c.id ? 'active' : ''}" data-ws-cat="${c.id}">${c.label}${cnt > 0 ? ` <em class="mono-num">${cnt}</em>` : ''}</button>`;
                }).join('') + `<button type="button" class="ws-cat-tab ws-craftable-toggle ${craftableOnlyFilter ? 'active' : ''}" data-ws-craftable-only="1" title="Show only craftable recipes">Ready</button>`;
            const gridHtml = state.grid.slice(0, gridLen).map((it, idx) =>
                `<div class="ws-slot ws-grid-slot" data-ws-grid="${idx}">${renderSlotHTML(it, '')}</div>`
            ).join('');
            const recipeListHtml = filteredRecipes.map(r => {
                const canAfford = Object.entries(r.cost).every(([k, v]) => wsCountMat(player, k) >= v);
                return `<button type="button" class="ws-recipe-card ${canAfford ? 'can-craft' : ''}" data-ws-recipe="${r.id}" data-hover-desc="${r.name}: ${r.desc}">
                <span class="ws-rec-ico">${iconMarkup(r.output.item)}</span>
                <span class="ws-rec-meta">
                    <span class="ws-rec-top">
                        <span class="ws-rec-name">${r.name}</span>
                        ${canAfford ? '<span class="ws-ready-tag">Craftable</span>' : ''}
                    </span>
                    <span class="ws-pill-row">${buildCostPills(r.cost)}</span>
                </span>
            </button>`;
            }).join('');

            bodyEl.innerHTML = `
            ${switchBar}
            <div class="ws-table-layout">
                <div class="ws-table-stage">
                    <div class="ws-stage-row">
                        ${isHandInv ? `
                        <div class="ws-offhand-panel">
                            <span class="ws-col-cap">Off-Hand (X)</span>
                            <div class="ws-slot ws-offhand-slot" data-ws-offhand="1" title="Off-Hand Slot — Hold Torch or Lantern while mining (Press X to swap)">${renderSlotHTML(player.offhand, 'Off')}</div>
                        </div>` : ''}
                        <div class="ws-bench-col">
                            <span class="ws-col-cap">${isHandInv ? '2×2 Hand Grid' : (type === 'anvil' ? '3×3 Smithing Grid' : '3×3 Workbench')}</span>
                            <div class="ws-bench-plate">
                                <div class="${isHandInv ? 'ws-craft-grid-2x2' : 'ws-craft-grid'}">${gridHtml}</div>
                            </div>
                        </div>
                        <div class="ws-craft-arrow">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="4" y1="12" x2="18" y2="12"/><polyline points="13 7 18 12 13 17"/></svg>
                        </div>
                        <div class="ws-output-col">
                            <span class="ws-col-cap">Result</span>
                            <div class="ws-slot ws-output-slot ${matched ? 'ready' : ''}" data-ws-slot="craft-out" title="${matched ? 'Click to Craft ' + matched.name : 'Place ingredients or pick a recipe'}">
                                ${matched ? renderSlotHTML({ id: matched.output.item, count: matched.output.count }) : '<span class="ws-slot-ph">Out</span>'}
                            </div>
                            <button type="button" class="ws-craft-cta ${matched ? 'ready' : ''}" data-ws-slot="craft-out" ${matched ? '' : 'disabled'}>Craft</button>
                            ${type === 'anvil' ? `<button type="button" class="ws-bellows-btn" data-ws-anvil-repair="1" title="Reforge & sharpen all dull tools/weapons/shields">Repair Tools</button>` : ''}
                        </div>
                    </div>
                    <div class="ws-stage-note">${matched ? `Ready to craft <strong>${matched.name}</strong> (×${matched.output.count})` : 'Click any recipe on the right to auto-load ingredients'}</div>
                </div>
                <div class="ws-recipe-book">
                    <div class="ws-cat-tabs">${catTabsHtml}</div>
                    <div class="ws-recipe-scroll">${recipeListHtml || '<div class="ws-hint-tip">No recipes in this category.</div>'}</div>
                </div>
            </div>
        `;
        }

        // Player inventory grid (24+ dynamic slots so unstacked gear never overflows out of sight!)
        const totalInvSlots = Math.max(24, Math.ceil((player.inventory ? player.inventory.length : 0) / 8) * 8);
        const invSlots = [];
        for (let i = 0; i < totalInvSlots; i++) {
            const item = player.inventory[i] || null;
            const hbCls = (i < 8 ? ' is-hotbar' : '') + (heldSourceInvIdx === i ? ' is-lifted' : '');
            const hbNum = i < 8 ? `<span class="ws-hb-num">${i + 1}</span>` : '';
            invSlots.push(`<div class="ws-slot ws-inv-slot${hbCls}" data-ws-inv="${i}">${hbNum}${renderSlotHTML(item, '', player)}</div>`);
        }
        invEl.innerHTML = invSlots.join('');
        const hoverBar = document.getElementById('ws-hover-bar');
        if (hoverBar) {
            const setHover = (txt) => { hoverBar.textContent = txt || 'Hover any item or recipe to inspect details'; };
            invEl.querySelectorAll('[data-ws-inv]').forEach(el => {
                el.addEventListener('mouseenter', () => {
                    const it = player.inventory[Number(el.dataset.wsInv)];
                    const def = it && ITEMS[it.id];
                    if (!def) { setHover(''); return; }
                    const effMaxDur = (window.AE.getEffectiveMaxDurability && window.AE.getEffectiveMaxDurability(player, it)) || def.maxDurability;
                    const dur = effMaxDur ? ` · Durability ${it.durability !== undefined ? it.durability : effMaxDur}/${effMaxDur}` : '';
                    const infDefs = window.AE.INFUSION_DEFS || {};
                    const infLbl = it.infusion && infDefs[it.infusion] ? ` [${infDefs[it.infusion].name}]` : '';
                    setHover(`${def.name}${infLbl} (×${it.count})${dur} — ${def.desc}`);
                });
                el.addEventListener('contextmenu', (ev) => {
                    ev.preventDefault();
                    const idx = Number(el.dataset.wsInv);
                    const it = player.inventory[idx];
                    if (!it) return;
                    const def = ITEMS[it.id];
                    if (def && (def.category === 'food' || def.category === 'med' || def.category === 'drink' || it.id === 'waterskin') && window.AE.useSelectedSlot) {
                        window.AE.useSelectedSlot(idx, player, onInvChange, showToast);
                        renderWorkstationUI();
                    }
                });
            });
            bodyEl.querySelectorAll('[data-hover-desc]').forEach(el => {
                el.addEventListener('mouseenter', () => setHover(el.dataset.hoverDesc));
            });
        }

        if (activeStation.isChest) {
            bodyEl.querySelectorAll('[data-ws-chest]').forEach(el => {
                el.addEventListener('click', () => {
                    const ci = Number(el.dataset.wsChest);
                    const cIt = state.chestItems[ci];
                    if (!cIt) return;
                    addToPlayerInv(player, cIt.id, cIt.count, onInvChange, {
                        durability: cIt.durability,
                        infusion: cIt.infusion || null
                    });
                    state.chestItems.splice(ci, 1);
                    if (window.AE.soundEngine && window.AE.soundEngine.playUiClick) window.AE.soundEngine.playUiClick();
                    renderWorkstationUI();
                });
            });
        }

        // Bind click interactions for mouse item movement!
        bodyEl.querySelectorAll('[data-ws-slot]').forEach(el => {
            el.addEventListener('click', (ev) => {
                const slotName = el.dataset.wsSlot;
                if (slotName === 'craft-out') {
                    const matched = findMatchingRecipeForGrid(state.grid, type, state.selectedRecipeId);
                    if (!matched) return;
                    // Consume cost from grid
                    for (const [k, need] of Object.entries(matched.cost)) {
                        let rem = need;
                        for (let g = 0; g < 9 && rem > 0; g++) {
                            if (state.grid[g] && wsMatchesMat(state.grid[g].id, k)) {
                                const take = Math.min(rem, state.grid[g].count);
                                state.grid[g].count -= take;
                                rem -= take;
                                if (state.grid[g].count <= 0) state.grid[g] = null;
                            }
                        }
                    }
                    addToPlayerInv(player, matched.output.item, matched.output.count, onInvChange);
                    recordStationCraftEvents(player, type, matched.output.item, matched.output.count, showToast);
                    if (window.AE.soundEngine && window.AE.soundEngine.playAnvilStrike) {
                        if (type === 'anvil') window.AE.soundEngine.playAnvilStrike();
                        else if (window.AE.soundEngine.playUiClick) window.AE.soundEngine.playUiClick();
                    }
                    if (showToast) showToast(`Crafted ${matched.name}`);
                    renderWorkstationUI();
                    return;
                }
                if (slotName === 'output') {
                    if (state.output) {
                        const outId = state.output.id;
                        const outCnt = state.output.count || 1;
                        addToPlayerInv(player, outId, outCnt, onInvChange);
                        recordStationCraftEvents(player, type, outId, outCnt, showToast);
                        if (outId && (outId.endsWith('_ingot') || outId === 'iron_bloom')) {
                            player.hotIngots = (player.hotIngots || 0) + outCnt;
                            if (showToast) showToast(`Collected glowing hot ${outId.replace('_', ' ')}! Press E at water to quench & temper.`);
                        }
                        state.output = null;
                        if (window.AE.soundEngine && window.AE.soundEngine.playUiClick) window.AE.soundEngine.playUiClick();
                        renderWorkstationUI();
                    }
                    return;
                }
                // Input / Fuel furnace slots
                const cur = state[slotName];
                if (heldCursorItem) {
                    if (slotName === 'fuel' && !FUEL_VALUES[heldCursorItem.id]) {
                        if (showToast) showToast('Place wood logs, planks, or sticks in the Fuel slot.');
                        return;
                    }
                    if (slotName === 'input' && (!SMELT_MAP[heldCursorItem.id] || !SMELT_MAP[heldCursorItem.id].stations.includes(type))) {
                        if (showToast) showToast('Place raw meat, ore, sand, or dirt in the Input slot.');
                        return;
                    }
                    const consumeLiftedSource = () => {
                        if (heldSourceInvIdx >= 0) {
                            (heldSourceInvIdx < 8 ? (player.inventory[heldSourceInvIdx] = null) : player.inventory.splice(heldSourceInvIdx, 1));
                            heldSourceInvIdx = -1;
                            if (onInvChange) onInvChange();
                        }
                    };
                    if (!cur) {
                        state[slotName] = { id: heldCursorItem.id, count: heldCursorItem.count };
                        consumeLiftedSource();
                        heldCursorItem = null;
                    } else if (cur.id === heldCursorItem.id) {
                        cur.count += heldCursorItem.count;
                        consumeLiftedSource();
                        heldCursorItem = null;
                    } else {
                        const tmp = { ...cur };
                        state[slotName] = { ...heldCursorItem };
                        if (heldSourceInvIdx >= 0) {
                            player.inventory[heldSourceInvIdx] = tmp;
                            heldSourceInvIdx = -1;
                            heldCursorItem = null;
                            if (onInvChange) onInvChange();
                        } else {
                            heldCursorItem = tmp;
                        }
                    }
                } else if (cur) {
                    heldCursorItem = { ...cur };
                    state[slotName] = null;
                }
                updateCursorGhost(ev);
                renderWorkstationUI();
            });
            el.addEventListener('contextmenu', (ev) => {
                ev.preventDefault();
                const slotName = el.dataset.wsSlot;
                if (slotName !== 'input' && slotName !== 'fuel') return;
                if (!heldCursorItem) return;
                if (slotName === 'fuel' && !FUEL_VALUES[heldCursorItem.id]) return;
                if (slotName === 'input' && (!SMELT_MAP[heldCursorItem.id] || !SMELT_MAP[heldCursorItem.id].stations.includes(type))) return;
                const cur = state[slotName];
                if (!cur) state[slotName] = { id: heldCursorItem.id, count: 1 };
                else if (cur.id === heldCursorItem.id) cur.count += 1;
                else return;
                heldCursorItem.count -= 1;
                if (heldSourceInvIdx >= 0 && player.inventory[heldSourceInvIdx]) {
                    player.inventory[heldSourceInvIdx].count -= 1;
                    if (player.inventory[heldSourceInvIdx].count <= 0) {
                        (heldSourceInvIdx < 8 ? (player.inventory[heldSourceInvIdx] = null) : player.inventory.splice(heldSourceInvIdx, 1));
                        heldSourceInvIdx = -1;
                    }
                    if (onInvChange) onInvChange();
                }
                if (heldCursorItem.count <= 0) { heldCursorItem = null; heldSourceInvIdx = -1; }
                updateCursorGhost(ev);
                renderWorkstationUI();
            });
        });

        bodyEl.querySelectorAll('[data-ws-switch-tab]').forEach(btn => {
            btn.addEventListener('click', () => {
                const target = btn.dataset.wsSwitchTab;
                if (target && target !== activeStation.type) {
                    openWorkstationUI(target, target === 'hand' ? 'player_hand' : 'player_inv', player, activeStation.onInvChange, activeStation.showToast);
                }
            });
        });
        bodyEl.querySelectorAll('[data-ws-mask]').forEach(btn => {
            btn.addEventListener('click', () => {
                const mId = btn.dataset.wsMask;
                if (window.AE.applyPlayerMask) {
                    window.AE.applyPlayerMask(player, mId);
                    if (window.AE.soundEngine && window.AE.soundEngine.playUiClick) window.AE.soundEngine.playUiClick();
                    renderWorkstationUI();
                }
            });
        });
        bodyEl.querySelectorAll('[data-ws-equip-slot]').forEach(el => {
            el.addEventListener('click', (ev) => {
                const slotType = el.dataset.wsEquipSlot;
                const fieldMap = { helmet: 'equippedHelmet', chest: 'equippedChest', boots: 'equippedBoots' };
                const field = fieldMap[slotType];
                if (!field) return;
                if (heldCursorItem) {
                    const def = ITEMS[heldCursorItem.id];
                    if (!def || def.armorSlot !== slotType) {
                        if (activeStation.showToast) activeStation.showToast(`Only ${slotType} armor fits in this slot.`);
                        return;
                    }
                    const prev = player[field] || null;
                    player[field] = {
                        id: heldCursorItem.id,
                        count: 1,
                        durability: heldCursorItem.durability !== undefined ? heldCursorItem.durability : (def.maxDurability || 100),
                        infusion: heldCursorItem.infusion || null
                    };
                    if (heldSourceInvIdx >= 0) {
                        const src = player.inventory[heldSourceInvIdx];
                        if (src && src.count > 1) src.count -= 1;
                        else if (src) (heldSourceInvIdx < 8 ? (player.inventory[heldSourceInvIdx] = null) : player.inventory.splice(heldSourceInvIdx, 1));
                        heldSourceInvIdx = -1;
                    }
                    heldCursorItem = prev ? { ...prev, count: 1 } : null;
                    if (prev && heldCursorItem) {
                        addToPlayerInv(player, heldCursorItem.id, 1, null, { durability: heldCursorItem.durability, infusion: heldCursorItem.infusion });
                        heldCursorItem = null;
                    }
                    if (window.AE.syncPlayerArmorVisuals) window.AE.syncPlayerArmorVisuals(player);
                    if (window.AE.evaluateProfessionUnlocks) window.AE.evaluateProfessionUnlocks(player, activeStation.showToast);
                    if (onInvChange) onInvChange();
                    updateCursorGhost(ev);
                    renderWorkstationUI();
                    return;
                }
                if (window.AE.cycleArmorSlot) {
                    window.AE.cycleArmorSlot(player, slotType, activeStation.onInvChange, activeStation.showToast);
                    renderWorkstationUI();
                }
            });
        });
        bodyEl.querySelectorAll('[data-ws-rf]').forEach(el => {
            el.addEventListener('click', (ev) => {
                const which = el.dataset.wsRf === 'catalyst' ? 'rfCatalyst' : 'rfTarget';
                const cur = state[which] || null;
                if (heldCursorItem) {
                    const infDefs = window.AE.INFUSION_DEFS || {};
                    const isCat = Object.values(infDefs).some(d => d.catalyst === heldCursorItem.id);
                    const def = ITEMS[heldCursorItem.id];
                    const isGear = Boolean(def && (def.weaponClass || def.damage || def.armorSlot || def.blockPct));
                    if (which === 'rfCatalyst' && !isCat) {
                        if (showToast) showToast('Catalyst slot accepts Sulfur, Geode Crystal, Silver Ingot, or Gold Ingot.');
                        return;
                    }
                    if (which === 'rfTarget' && !isGear) {
                        if (showToast) showToast('Target slot accepts forged Weapons, Bows, Shields, or Armor.');
                        return;
                    }
                    const moveCount = (which === 'rfTarget') ? 1 : heldCursorItem.count;
                    const nextVal = {
                        id: heldCursorItem.id,
                        count: moveCount,
                        durability: heldCursorItem.durability,
                        infusion: heldCursorItem.infusion || null
                    };
                    if (heldSourceInvIdx >= 0 && player.inventory[heldSourceInvIdx]) {
                        const src = player.inventory[heldSourceInvIdx];
                        if (which === 'rfTarget' && src.count > 1) src.count -= 1;
                        else (heldSourceInvIdx < 8 ? (player.inventory[heldSourceInvIdx] = null) : player.inventory.splice(heldSourceInvIdx, 1));
                        heldSourceInvIdx = -1;
                        if (onInvChange) onInvChange();
                    }
                    state[which] = nextVal;
                    heldCursorItem = cur ? { ...cur } : null;
                    if (heldCursorItem) {
                        addToPlayerInv(player, heldCursorItem.id, heldCursorItem.count || 1, onInvChange, { durability: heldCursorItem.durability, infusion: heldCursorItem.infusion });
                        heldCursorItem = null;
                    }
                } else if (cur) {
                    heldCursorItem = { ...cur };
                    state[which] = null;
                }
                updateCursorGhost(ev);
                renderWorkstationUI();
            });
        });
        bodyEl.querySelectorAll('[data-ws-rf-infuse]').forEach(btn => {
            btn.addEventListener('click', () => {
                const tItem = state.rfTarget;
                const cItem = state.rfCatalyst;
                const infDefs = window.AE.INFUSION_DEFS || {};
                const entry = cItem ? Object.entries(infDefs).find(([, d]) => d.catalyst === cItem.id) : null;
                if (!tItem || !cItem || !entry) return;
                const [infKey, infDef] = entry;
                if (cItem.count < infDef.count) {
                    if (showToast) showToast(`Need ${infDef.count}× ${ITEMS[infDef.catalyst]?.name || infDef.catalyst}.`);
                    return;
                }
                cItem.count -= infDef.count;
                if (cItem.count <= 0) state.rfCatalyst = null;
                const tDef = ITEMS[tItem.id];
                tItem.infusion = infKey;
                addToPlayerInv(player, tItem.id, 1, onInvChange, {
                    durability: tItem.durability !== undefined ? tItem.durability : (tDef && tDef.maxDurability),
                    infusion: infKey
                });
                state.rfTarget = null;
                if (window.AE.recordProfEvent) {
                    window.AE.recordProfEvent(player, 'infusionsDone', 1, showToast);
                    if (tDef && tDef.weaponClass === 'sword') window.AE.recordProfEvent(player, 'infusedSword', 1, showToast);
                }
                if (window.AE.soundEngine && window.AE.soundEngine.playRuneforgeChime) window.AE.soundEngine.playRuneforgeChime();
                if (showToast) showToast(`Socketed ${infDef.name} into ${tDef ? tDef.name : tItem.id}!`);
                renderWorkstationUI();
            });
        });
        bodyEl.querySelectorAll('[data-ws-equip-cloak]').forEach(el => {
            el.addEventListener('click', () => {
                if (window.AE.equipArmorSlot) {
                    window.AE.equipArmorSlot(player, 'cloak', player.equippedCloak ? null : 'cloak', activeStation.onInvChange, activeStation.showToast);
                    renderWorkstationUI();
                }
            });
        });
        bodyEl.querySelectorAll('[data-ws-pump-bellows]').forEach(el => {
            el.addEventListener('click', () => {
                const hasB = player.inventory && player.inventory.some(i => i && i.id === 'leather_bellows' && i.count > 0);
                if (!hasB) {
                    if (activeStation.showToast) activeStation.showToast('Craft Leather Forge Bellows at a Crafting Table to superheat smelting!');
                    return;
                }
                state.bellowsBoost = 25;
                if (window.AE.soundEngine && window.AE.soundEngine.playTone) window.AE.soundEngine.playTone(135, 0.22, 'triangle', 0.08);
                if (activeStation.showToast) activeStation.showToast('Pumped Leather Bellows — Forge superheated (+2.2× smelting speed for 25s)!');
                renderWorkstationUI();
            });
        });
        bodyEl.querySelectorAll('[data-ws-anvil-repair]').forEach(el => {
            el.addEventListener('click', () => {
                if (window.AE.repairAllToolsAtAnvil) {
                    window.AE.repairAllToolsAtAnvil(player, activeStation.onInvChange, activeStation.showToast);
                    renderWorkstationUI();
                }
            });
        });
        bodyEl.querySelectorAll('[data-ws-offhand]').forEach(el => {
            el.addEventListener('click', (ev) => {
                const cur = player.offhand || null;
                if (heldCursorItem) {
                    if (!cur) {
                        player.offhand = { ...heldCursorItem };
                        if (heldSourceInvIdx >= 0) { (heldSourceInvIdx < 8 ? (player.inventory[heldSourceInvIdx] = null) : player.inventory.splice(heldSourceInvIdx, 1)); heldSourceInvIdx = -1; }
                        heldCursorItem = null;
                    } else if (cur.id === heldCursorItem.id && !cur.infusion && !heldCursorItem.infusion && !(ITEMS[cur.id] && ITEMS[cur.id].maxDurability)) {
                        cur.count += heldCursorItem.count;
                        if (heldSourceInvIdx >= 0) { (heldSourceInvIdx < 8 ? (player.inventory[heldSourceInvIdx] = null) : player.inventory.splice(heldSourceInvIdx, 1)); heldSourceInvIdx = -1; }
                        heldCursorItem = null;
                    } else {
                        const tmp = { ...cur };
                        player.offhand = { ...heldCursorItem };
                        if (heldSourceInvIdx >= 0) { player.inventory[heldSourceInvIdx] = tmp; heldSourceInvIdx = -1; heldCursorItem = null; }
                        else heldCursorItem = tmp;
                    }
                } else if (cur) {
                    heldCursorItem = { ...cur };
                    player.offhand = null;
                }
                if (window.AE.syncEquippedVisuals) window.AE.syncEquippedVisuals(player);
                if (window.AE.evaluateProfessionUnlocks) window.AE.evaluateProfessionUnlocks(player, showToast);
                if (onInvChange) onInvChange();
                updateCursorGhost(ev);
                renderWorkstationUI();
            });
        });

        bodyEl.querySelectorAll('[data-ws-grid]').forEach(el => {
            el.addEventListener('click', (ev) => {
                const idx = Number(el.dataset.wsGrid);
                const cur = state.grid[idx];
                if (heldCursorItem) {
                    if (!cur) {
                        state.grid[idx] = { id: heldCursorItem.id, count: heldCursorItem.count };
                        if (heldSourceInvIdx >= 0) { (heldSourceInvIdx < 8 ? (player.inventory[heldSourceInvIdx] = null) : player.inventory.splice(heldSourceInvIdx, 1)); heldSourceInvIdx = -1; if (onInvChange) onInvChange(); }
                        heldCursorItem = null;
                    } else if (cur.id === heldCursorItem.id) {
                        cur.count += heldCursorItem.count;
                        if (heldSourceInvIdx >= 0) { (heldSourceInvIdx < 8 ? (player.inventory[heldSourceInvIdx] = null) : player.inventory.splice(heldSourceInvIdx, 1)); heldSourceInvIdx = -1; if (onInvChange) onInvChange(); }
                        heldCursorItem = null;
                    } else {
                        const tmp = { ...cur };
                        state.grid[idx] = { ...heldCursorItem };
                        if (heldSourceInvIdx >= 0) { player.inventory[heldSourceInvIdx] = tmp; heldSourceInvIdx = -1; heldCursorItem = null; if (onInvChange) onInvChange(); }
                        else heldCursorItem = tmp;
                    }
                } else if (cur) {
                    heldCursorItem = { ...cur };
                    state.grid[idx] = null;
                }
                updateCursorGhost(ev);
                renderWorkstationUI();
            });
            el.addEventListener('contextmenu', (ev) => {
                ev.preventDefault();
                const idx = Number(el.dataset.wsGrid);
                if (!heldCursorItem) return;
                const cur = state.grid[idx];
                if (!cur) state.grid[idx] = { id: heldCursorItem.id, count: 1 };
                else if (cur.id === heldCursorItem.id) cur.count += 1;
                else return;
                heldCursorItem.count -= 1;
                if (heldSourceInvIdx >= 0 && player.inventory[heldSourceInvIdx]) {
                    player.inventory[heldSourceInvIdx].count -= 1;
                    if (player.inventory[heldSourceInvIdx].count <= 0) {
                        (heldSourceInvIdx < 8 ? (player.inventory[heldSourceInvIdx] = null) : player.inventory.splice(heldSourceInvIdx, 1));
                        heldSourceInvIdx = -1;
                    }
                    if (onInvChange) onInvChange();
                }
                if (heldCursorItem.count <= 0) { heldCursorItem = null; heldSourceInvIdx = -1; }
                updateCursorGhost(ev);
                renderWorkstationUI();
            });
        });

        // Recipe book auto-fill into 3x3 grid!
        bodyEl.querySelectorAll('[data-ws-smelt-rec]').forEach(btn => {
            btn.addEventListener('click', () => {
                const rec = RECIPES.find(r => r.id === btn.dataset.wsSmeltRec);
                if (!rec) return;
                const canAfford = Object.entries(rec.cost).every(([k, v]) => wsCountMat(player, k) >= v);
                if (!canAfford) {
                    if (showToast) showToast('Missing required ores or fuel for ' + rec.name + '.');
                    return;
                }
                // If this recipe maps to a single smeltable input + fuel in SMELT_MAP, load the physical hearth slots!
                const costKeys = Object.keys(rec.cost);
                const smeltInputKey = costKeys.find(k => SMELT_MAP[k] && SMELT_MAP[k].stations.includes(type) && SMELT_MAP[k].out === rec.output.item);
                const fuelKey = costKeys.find(k => k !== smeltInputKey && FUEL_VALUES[k]);
                if (smeltInputKey && costKeys.length <= 2 && (!state.input || state.input.id === smeltInputKey) && (!fuelKey || !state.fuel || state.fuel.id === fuelKey)) {
                    const needIn = rec.cost[smeltInputKey];
                    wsTakeMat(player, smeltInputKey, needIn, onInvChange);
                    if (!state.input) state.input = { id: smeltInputKey, count: needIn };
                    else state.input.count += needIn;
                    if (fuelKey) {
                        const needF = rec.cost[fuelKey];
                        wsTakeMat(player, fuelKey, needF, onInvChange);
                        if (!state.fuel) state.fuel = { id: fuelKey, count: needF };
                        else state.fuel.count += needF;
                    }
                    if (window.AE.soundEngine && window.AE.soundEngine.playUiClick) window.AE.soundEngine.playUiClick();
                    if (showToast) showToast(`Loaded ${rec.name} into hearth!`);
                    renderWorkstationUI();
                    return;
                }
                // Multi-metal alloy crucible recipes (e.g. Tin/Bismuth/Black Bronze)
                for (const [k, need] of Object.entries(rec.cost)) wsTakeMat(player, k, need, onInvChange);
                addToPlayerInv(player, rec.output.item, rec.output.count, onInvChange);
                recordStationCraftEvents(player, type, rec.output.item, rec.output.count, showToast);
                if (window.AE.soundEngine && window.AE.soundEngine.playCraftSuccess) window.AE.soundEngine.playCraftSuccess();
                if (showToast) showToast(`Cast ${rec.name}!`);
                renderWorkstationUI();
            });
        });

        bodyEl.querySelectorAll('[data-ws-cat]').forEach(tab => {
            tab.addEventListener('click', () => {
                activeRecipeCat = tab.dataset.wsCat || 'all';
                if (window.AE.soundEngine && window.AE.soundEngine.playUiClick) window.AE.soundEngine.playUiClick();
                renderWorkstationUI();
            });
        });

        bodyEl.querySelectorAll('[data-ws-craftable-only]').forEach(btn => {
            btn.addEventListener('click', () => {
                craftableOnlyFilter = !craftableOnlyFilter;
                if (window.AE.soundEngine && window.AE.soundEngine.playUiClick) window.AE.soundEngine.playUiClick();
                renderWorkstationUI();
            });
        });

        bodyEl.querySelectorAll('[data-ws-recipe]').forEach(btn => {
            btn.addEventListener('click', () => {
                const rec = RECIPES.find(r => r.id === btn.dataset.wsRecipe);
                if (!rec) return;
                state.selectedRecipeId = rec.id;
                // Return any existing grid items first
                for (let g = 0; g < 9; g++) {
                    if (state.grid[g]) {
                        addToPlayerInv(player, state.grid[g].id, state.grid[g].count, onInvChange);
                        state.grid[g] = null;
                    }
                }
                // Check affordability (supports any plank / any stone tags!) & load into grid
                for (const [k, need] of Object.entries(rec.cost)) {
                    if (wsCountMat(player, k) < need) {
                        const matLbl = k === 'planks' ? 'Any Planks' : (k === 'stone' ? 'Any Stone' : (ITEMS[k]?.name || k));
                        if (showToast) showToast(`Need ${need}× ${matLbl}`);
                        renderWorkstationUI();
                        return;
                    }
                }
                const gridCap = (type === 'inventory' || type === 'hand') ? 4 : 9;
                let slotIdx = 0;
                for (const [k, need] of Object.entries(rec.cost)) {
                    const takenChunks = wsTakeMat(player, k, need, onInvChange);
                    for (const ch of takenChunks) {
                        if (slotIdx < gridCap) {
                            state.grid[slotIdx++] = { id: ch.id, count: ch.count };
                        } else {
                            // Stack into matching tag slot if mixed stacks exceeded 2x2 cells
                            const targetSlot = state.grid.find(s => s && wsMatchesMat(s.id, k));
                            if (targetSlot) targetSlot.count += ch.count;
                            else addToPlayerInv(player, ch.id, ch.count, onInvChange);
                        }
                    }
                }
                renderWorkstationUI();
            });
        });

        invEl.querySelectorAll('[data-ws-inv]').forEach(el => {
            el.addEventListener('click', (ev) => {
                const idx = Number(el.dataset.wsInv);
                if (activeStation.isChest && player.inventory[idx]) {
                    if (state.chestItems.length >= 16) {
                        if (showToast) showToast('Storage Chest is full (16/16).');
                        return;
                    }
                    const stashed = player.inventory[idx];
                    const ex = state.chestItems.find(x => x.id === stashed.id && !(ITEMS[x.id] && ITEMS[x.id].maxDurability));
                    if (ex) ex.count += stashed.count;
                    else state.chestItems.push({ ...stashed });
                    (idx < 8 ? (player.inventory[idx] = null) : player.inventory.splice(idx, 1));
                    if (window.AE.syncEquippedVisuals) window.AE.syncEquippedVisuals(player);
                    if (onInvChange) onInvChange();
                    if (window.AE.soundEngine && window.AE.soundEngine.playUiClick) window.AE.soundEngine.playUiClick();
                    renderWorkstationUI();
                    return;
                }
                if (ev.shiftKey && player.inventory[idx]) {
                    const it = player.inventory[idx];
                    const itDef = ITEMS[it.id];
                    if (type === 'inventory' && itDef && itDef.armorSlot && window.AE.equipArmorSlot) {
                        window.AE.equipArmorSlot(player, itDef.armorSlot, it.id, onInvChange, showToast, idx);
                        renderWorkstationUI(); return;
                    }
                    if (type === 'runeforge') {
                        const infDefs = window.AE.INFUSION_DEFS || {};
                        const isCat = Object.values(infDefs).some(d => d.catalyst === it.id);
                        const isGear = Boolean(itDef && (itDef.weaponClass || itDef.damage || itDef.armorSlot || itDef.blockPct));
                        if (isGear && !state.rfTarget) {
                            state.rfTarget = { id: it.id, count: 1, durability: it.durability, infusion: it.infusion || null };
                            if (it.count > 1) it.count -= 1; else (idx < 8 ? (player.inventory[idx] = null) : player.inventory.splice(idx, 1));
                            if (onInvChange) onInvChange();
                            renderWorkstationUI(); return;
                        }
                        if (isCat && (!state.rfCatalyst || state.rfCatalyst.id === it.id)) {
                            const taken = takeFromPlayerInv(player, it.id, it.count, onInvChange);
                            if (!state.rfCatalyst) state.rfCatalyst = { id: it.id, count: taken };
                            else state.rfCatalyst.count += taken;
                            renderWorkstationUI(); return;
                        }
                    }
                    if (isSmelter) {
                        const sm = SMELT_MAP[it.id];
                        if (sm && sm.stations.includes(type) && (!state.input || state.input.id === it.id)) {
                            const taken = takeFromPlayerInv(player, it.id, it.count, onInvChange);
                            if (!state.input) state.input = { id: it.id, count: taken };
                            else state.input.count += taken;
                            renderWorkstationUI(); return;
                        } else if (FUEL_VALUES[it.id] && (!state.fuel || state.fuel.id === it.id)) {
                            const taken = takeFromPlayerInv(player, it.id, it.count, onInvChange);
                            if (!state.fuel) state.fuel = { id: it.id, count: taken };
                            else state.fuel.count += taken;
                            renderWorkstationUI(); return;
                        }
                    }
                }
                const invItem = player.inventory[idx];
                if (heldCursorItem) {
                    if (heldSourceInvIdx >= 0 && idx === heldSourceInvIdx) {
                        // Cancel lift back into exact original slot
                        heldCursorItem = null;
                        heldSourceInvIdx = -1;
                    } else if (heldSourceInvIdx >= 0 && invItem) {
                        // True in-place swap: zero shifting of adjacent hotbar 1-8 slots!
                        if (invItem.id === heldCursorItem.id && !invItem.infusion && !heldCursorItem.infusion && !(ITEMS[invItem.id] && ITEMS[invItem.id].maxDurability)) {
                            invItem.count += heldCursorItem.count;
                            (heldSourceInvIdx < 8 ? (player.inventory[heldSourceInvIdx] = null) : player.inventory.splice(heldSourceInvIdx, 1));
                        } else {
                            const tmp = { ...invItem };
                            player.inventory[idx] = { ...heldCursorItem };
                            player.inventory[heldSourceInvIdx] = tmp;
                        }
                        heldCursorItem = null;
                        heldSourceInvIdx = -1;
                    } else if (heldSourceInvIdx >= 0 && !invItem) {
                        // Move directly into clicked empty slot idx without shifting other slots!
                        const moved = player.inventory[heldSourceInvIdx] ? { ...player.inventory[heldSourceInvIdx] } : { ...heldCursorItem };
                        if (heldSourceInvIdx < 8) player.inventory[heldSourceInvIdx] = null;
                        else player.inventory[heldSourceInvIdx] = null;
                        while (player.inventory.length <= idx) player.inventory.push(null);
                        player.inventory[idx] = moved;
                        heldCursorItem = null;
                        heldSourceInvIdx = -1;
                    } else if (!invItem) {
                        while (player.inventory.length <= idx) player.inventory.push(null);
                        player.inventory[idx] = { ...heldCursorItem };
                        heldCursorItem = null;
                    } else if (invItem.id === heldCursorItem.id && !invItem.infusion && !heldCursorItem.infusion && !(ITEMS[invItem.id] && ITEMS[invItem.id].maxDurability)) {
                        invItem.count += heldCursorItem.count;
                        heldCursorItem = null;
                    } else {
                        const tmp = { ...invItem };
                        player.inventory[idx] = { ...heldCursorItem };
                        heldCursorItem = tmp;
                    }
                    if (window.AE.syncEquippedVisuals) window.AE.syncEquippedVisuals(player);
                    if (onInvChange) onInvChange();
                } else if (invItem) {
                    heldCursorItem = { ...invItem };
                    heldSourceInvIdx = idx;
                }
                updateCursorGhost(ev);
                renderWorkstationUI();
            });
        });
    }

    // Real-time furnace smelting tick (called every frame from main.js)
    let uiRefreshAccum = 0;
    function updateWorkstations(dt) {
        let anyActive = false;
        for (const st of stationStates.values()) {
            if (st.grid) continue; // Crafting table
            if (st.burnTime > 0) {
                st.burnTime = Math.max(0, st.burnTime - dt);
                anyActive = true;
            }
            const rawRec = st.input ? SMELT_MAP[st.input.id] : null;
            const recipe = (rawRec && (!st.stationType || rawRec.stations.includes(st.stationType))) ? rawRec : null;
            const reqCount = (recipe && recipe.req) ? recipe.req : 1;
            const canOutput = recipe && st.input.count >= reqCount && (!st.output || st.output.id === recipe.out);
            if (recipe && canOutput) {
                st.smeltDuration = recipe.time;
                if (st.burnTime <= 0 && st.fuel && FUEL_VALUES[st.fuel.id]) {
                    st.maxBurnTime = FUEL_VALUES[st.fuel.id];
                    st.burnTime = st.maxBurnTime;
                    st.fuel.count -= 1;
                    if (st.fuel.count <= 0) st.fuel = null;
                    if (window.AE.soundEngine && window.AE.soundEngine.playCampfireStoke) window.AE.soundEngine.playCampfireStoke();
                }
                if (st.burnTime > 0) {
                    if ((st.bellowsBoost || 0) > 0) st.bellowsBoost = Math.max(0, st.bellowsBoost - dt);
                    const smeltMult = (st.bellowsBoost || 0) > 0 ? 2.2 : 1.0;
                    st.smeltProgress += dt * smeltMult;
                    anyActive = true;
                    if (st.smeltProgress >= st.smeltDuration) {
                        st.smeltProgress = 0;
                        st.input.count -= reqCount;
                        if (st.input.count <= 0) st.input = null;
                        if (!st.output) st.output = { id: recipe.out, count: recipe.count };
                        else st.output.count += recipe.count;
                    }
                }
            } else {
                st.smeltProgress = 0;
            }
        }
        if (activeStation && activeStation.isSmelter && anyActive) {
            uiRefreshAccum += dt;
            if (uiRefreshAccum >= 0.12) {
                uiRefreshAccum = 0;
                const st = activeStation.state;
                const sig = `${st.input ? st.input.id + ':' + st.input.count : ''}|${st.fuel ? st.fuel.id + ':' + st.fuel.count : ''}|${st.output ? st.output.id + ':' + st.output.count : ''}`;
                if (sig !== activeStation._lastSmeltSig) {
                    activeStation._lastSmeltSig = sig;
                    renderWorkstationUI();
                } else {
                    const burnPct = st.maxBurnTime > 0 ? Math.min(100, Math.round((st.burnTime / st.maxBurnTime) * 100)) : 0;
                    const progPct = st.smeltDuration > 0 ? Math.min(100, Math.round((st.smeltProgress / st.smeltDuration) * 100)) : 0;
                    const clipRect = document.querySelector('#wsFlameClip rect');
                    if (clipRect) clipRect.setAttribute('y', (32 - (burnPct * 0.28)).toFixed(1));
                    const bEl = document.querySelector('.ws-burn-pct');
                    if (bEl) bEl.textContent = `${burnPct}%`;
                    const aFill = document.querySelector('.ws-arrow-fill');
                    if (aFill) aFill.style.width = `${progPct}%`;
                    const pEl = document.querySelector('.ws-prog-pct');
                    if (pEl) pEl.textContent = `${progPct}%`;
                    const ch = document.querySelector('.ws-furnace-chamber');
                    if (ch) ch.classList.toggle('is-lit', burnPct > 0);
                    const hBadge = document.querySelector('.ws-hearth-badge');
                    if (hBadge) {
                        const boosted = (st.bellowsBoost || 0) > 0;
                        const tempStr = activeStation.type === 'bloomery' ? (boosted ? '1580°C' : '1350°C') : (boosted ? '1320°C' : '1084°C');
                        hBadge.textContent = burnPct > 0 ? `${tempStr} · LIT` : 'COLD HEARTH';
                    }
                }
            }
        }
    }

    function boostNearbySmelters(duration = 25) {
        let boosted = 0;
        for (const [key, st] of stationStates.entries()) {
            if (key.startsWith('furnace_') || key.startsWith('bloomery_')) {
                st.bellowsBoost = Math.max(st.bellowsBoost || 0, duration);
                boosted++;
            }
        }
        return boosted;
    }

    // Track mouse position for floating held item icon
    if (typeof window !== 'undefined') {
        window.addEventListener('mousemove', (ev) => {
            if (heldCursorItem) updateCursorGhost(ev);
        });
    }

    Object.assign(window.AE, {
        openWorkstationUI,
        closeWorkstationUI,
        getActiveWorkstationType,
        isWorkstationOpen,
        boostNearbySmelters,
        updateWorkstations
    });
})();
