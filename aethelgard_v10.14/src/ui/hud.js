// Module: src/ui/hud.js
(function () {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v10.0 — HUD, Strictly Separated Station UI (Hand vs Table vs Furnace
// vs Campfire vs Bloomery vs Anvil vs Runeforge), Durability Bars, Professions
// Modal, Multi-Slot Armor Strip & Hardcore Status Pills
// ============================================================================

    const { SEASONS, ITEMS, RECIPES, SVG_ICONS } = window.AE;

    let toastTimeout = null;
    let lastWeatherKey = '';

    const compassPool = [];
    const CARDINALS = [
        { label: 'N', deg: 0, cls: 'cardinal' },
        { label: 'NE', deg: 45, cls: '' },
        { label: 'E', deg: 90, cls: 'cardinal' },
        { label: 'SE', deg: 135, cls: '' },
        { label: 'S', deg: 180, cls: 'cardinal' },
        { label: 'SW', deg: 225, cls: '' },
        { label: 'W', deg: 270, cls: 'cardinal' },
        { label: 'NW', deg: 315, cls: '' }
    ];

    const POPUP_POOL_SIZE = 16;
    const popupPool = [];
    let popupCursor = 0;
    const _projVec = new THREE.Vector3();

    function ensurePopupPool() {
        if (popupPool.length > 0) return;
        const layer = document.getElementById('floating-layer');
        if (!layer) return;
        for (let i = 0; i < POPUP_POOL_SIZE; i++) {
            const el = document.createElement('div');
            el.className = 'float-pop';
            el.style.left = '0px';
            el.style.top = '0px';
            el.style.opacity = '0';
            layer.appendChild(el);
            popupPool.push({ el, active: false, pos: new THREE.Vector3(), life: 0, maxLife: 1.0 });
        }
    }

    function clearFloatingPopups() {
        for (let i = 0; i < popupPool.length; i++) {
            popupPool[i].active = false;
            popupPool[i].el.style.opacity = '0';
        }
    }

    function spawnFloatingPopup(worldPos, text, kind = 'loot') {
        ensurePopupPool();
        if (popupPool.length === 0) return;
        const p = popupPool[popupCursor];
        popupCursor = (popupCursor + 1) % POPUP_POOL_SIZE;
        p.active = true;
        p.pos.set(worldPos.x, worldPos.y + 1.1, worldPos.z);
        p.life = 1.05;
        p.maxLife = 1.05;
        p.el.className = `float-pop ${kind}`;
        p.el.textContent = text;
    }

    function updateFloatingPopups(dt, camera) {
        const w = window.innerWidth;
        const h = window.innerHeight;
        for (let i = 0; i < popupPool.length; i++) {
            const p = popupPool[i];
            if (!p.active) continue;
            p.life -= dt;
            if (p.life <= 0) {
                p.active = false;
                p.el.style.opacity = '0';
                continue;
            }
            p.pos.y += dt * 0.9;
            _projVec.copy(p.pos).project(camera);
            if (_projVec.z > 1) {
                p.el.style.opacity = '0';
                continue;
            }
            const sx = (_projVec.x * 0.5 + 0.5) * w;
            const sy = (-_projVec.y * 0.5 + 0.5) * h;
            p.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
            p.el.style.opacity = Math.min(1, (p.life / p.maxLife) * 1.6).toFixed(2);
        }
    }

    function showToast(text) {
        const wrap = document.getElementById('event-toast');
        const inner = document.getElementById('event-toast-inner');
        if (!wrap || !inner) return;
        inner.textContent = text;
        wrap.classList.remove('hidden');
        clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => wrap.classList.add('hidden'), 3400);
    }

    function renderHotbar(player, onSelectSlot) {
        const container = document.getElementById('hotbar-container');
        if (!container) return;
        let html = '';
        const infDefs = window.AE.INFUSION_DEFS || {};
        const offSlot = player.offhand;
        if (offSlot && ITEMS[offSlot.id]) {
            const oItem = ITEMS[offSlot.id];
            const oInf = offSlot.infusion && infDefs[offSlot.infusion] ? infDefs[offSlot.infusion] : null;
            const oPip = oInf ? `<span class="infusion-pip" style="background:${oInf.hex};box-shadow:0 0 6px ${oInf.hex};"></span>` : '';
            html += `<button type="button" data-offhand="1" class="hotbar-slot offhand-slot" title="Off-Hand: ${oItem.name}${oInf ? ` [${oInf.name}]` : ''} (Press X to swap)">
            <span class="slot-key">X</span>
            <span class="slot-icon">${SVG_ICONS[oItem.iconKey] || ''}</span>
            ${oPip}
            <span class="slot-count">${offSlot.count}</span>
        </button>`;
        } else {
            html += `<button type="button" data-offhand="1" class="hotbar-slot offhand-slot" title="Off-Hand Slot (Press X to swap)">
            <span class="slot-key">X</span>
        </button>`;
        }
        for (let i = 0; i < 8; i++) {
            const slot = player.inventory[i];
            const sel = player.selectedSlot === i ? 'selected' : '';
            if (slot && ITEMS[slot.id]) {
                const item = ITEMS[slot.id];
                const countLabel = slot.id === 'waterskin' ? `${player.waterskinCharges}/3` : slot.count;
                const sInf = slot.infusion && infDefs[slot.infusion] ? infDefs[slot.infusion] : null;
                const sPip = sInf ? `<span class="infusion-pip" style="background:${sInf.hex};box-shadow:0 0 6px ${sInf.hex};"></span>` : '';
                let durBar = '';
                let freshTitle = '';
                if (item.maxDurability) {
                    const curDur = slot.durability !== undefined ? slot.durability : item.maxDurability;
                    const pct = Math.max(0, Math.min(100, (curDur / item.maxDurability) * 100));
                    const dCol = pct > 50 ? '#6aa86e' : (pct > 20 ? '#d98b48' : '#d9534f');
                    durBar = `<span style="position:absolute;bottom:2px;left:4px;right:4px;height:3px;background:rgba(0,0,0,0.55);border-radius:2px;overflow:hidden;"><span style="display:block;height:100%;width:${pct.toFixed(0)}%;background:${dCol};"></span></span>`;
                } else if (typeof slot.freshness === 'number') {
                    const fPct = Math.max(0, Math.min(100, slot.freshness));
                    const fCol = fPct > 55 ? '#65a30d' : (fPct > 25 ? '#eab308' : '#dc2626');
                    durBar = `<span style="position:absolute;bottom:2px;left:4px;right:4px;height:3px;background:rgba(0,0,0,0.55);border-radius:2px;overflow:hidden;"><span style="display:block;height:100%;width:${fPct.toFixed(0)}%;background:${fCol};"></span></span>`;
                    freshTitle = ` [Freshness ${Math.round(fPct)}%]`;
                }
                html += `
                <button type="button" data-slot="${i}" class="hotbar-slot ${sel}" title="${item.name}${sInf ? ` [${sInf.name}]` : ''}${freshTitle}: ${item.desc}">
                    <span class="slot-key">${i + 1}</span>
                    <span class="slot-icon">${SVG_ICONS[item.iconKey] || ''}</span>
                    ${sPip}
                    <span class="slot-count">${countLabel}</span>
                    ${durBar}
                </button>`;
            } else {
                html += `
                <button type="button" data-slot="${i}" class="hotbar-slot ${sel}">
                    <span class="slot-key">${i + 1}</span>
                </button>`;
            }
        }
        container.innerHTML = html;
        container.querySelectorAll('.hotbar-slot').forEach(btn => {
            if (btn.dataset.offhand) {
                btn.addEventListener('click', () => {
                    if (window.AE.swapOffhand) window.AE.swapOffhand(player, () => renderHotbar(player, onSelectSlot), window.AE.showToast);
                });
            } else {
                btn.addEventListener('click', () => onSelectSlot(Number(btn.dataset.slot)));
                btn.addEventListener('contextmenu', (ev) => {
                    ev.preventDefault();
                    if (window.AE.clearHotbarSlot) {
                        window.AE.clearHotbarSlot(Number(btn.dataset.slot), player, () => renderHotbar(player, onSelectSlot), window.AE.showToast);
                    }
                });
            }
        });

        const heldLabel = document.getElementById('held-item-label');
        if (heldLabel) {
            const activeSlot = player.inventory[player.selectedSlot];
            const activeDef = activeSlot && ITEMS[activeSlot.id];
            if (activeDef) {
                const infDefs = window.AE.INFUSION_DEFS || {};
                const infTag = activeSlot.infusion && infDefs[activeSlot.infusion] ? ` [${infDefs[activeSlot.infusion].name}]` : '';
                const hid = activeSlot.id;
                const hint = activeDef.isProspector ? ' · G to Prospect Veins'
                    : (hid === 'flint' || hid === 'obsidian' || hid === 'stone' || hid === 'basalt') ? ' · Shift+RMB or N to Knap on Ground'
                    : (hid === 'red_clay' || hid === 'blue_clay' || hid === 'fire_clay') ? ' · Shift+RMB or N to Form Clay on Ground'
                    : (/^raw_/.test(hid)) ? ' · Shift+RMB or N to Place in 1×1 Pit Kiln'
                    : (hid === 'iron_bloom' || hid === 'blister_steel') ? ' · N to Smith on Anvil'
                    : (hid === 'crucible' || hid === 'ingot_mold') ? ' · N for Crucible & Steel'
                    : (hid === 'chisel' || hid === 'windmill_rotor') ? ' · N for Power & 16³ Chisel'
                    : (/_log$/.test(hid)) ? ' · R to Place · Shift+RMB to Stack Charcoal Pit'
                    : (activeDef.placeBlock || activeDef.placeStructure) ? ' · R to Place'
                        : (activeDef.category === 'food' || activeDef.category === 'drink' || activeDef.category === 'med' ? ' · Click to Use' : '');
                heldLabel.textContent = `${activeDef.name}${infTag}${hint}`;
                heldLabel.classList.remove('hidden');
            } else {
                heldLabel.textContent = 'Empty Hand';
                heldLabel.classList.add('hidden');
            }
        }
    }

    function renderCodexSummary(world) {
        const bar = document.getElementById('codex-summary');
        const ms = document.getElementById('milestones-list');
        if (!bar) return;

        let wsCount = 0;
        for (const p of world.pois.values()) if (p.type === 'waystone' && p.discovered) wsCount++;
        const totalSpecies = window.AE.FAUNA_SPECIES ? Object.keys(window.AE.FAUNA_SPECIES).length : 52;

        bar.innerHTML = `
        <span>Biomes charted: <strong>${world.codex.biomes.size} / ${Object.keys(window.AE.BIOMES || {}).length || 29}</strong></span>
        <span>Species studied: <strong>${world.codex.species.size} / ${totalSpecies}</strong></span>
        <span>Waystones attuned: <strong>${wsCount} / 3</strong></span>
    `;

        if (ms) {
            ms.innerHTML = `
            <li class="${wsCount >= 3 ? 'done' : ''}">Attune 3 Ancient Waystones (${wsCount}/3)</li>
            <li class="${world.codex.craftedTier2 ? 'done' : ''}">Forge Bronze, Iron, or Steel Gear</li>
            <li class="${world.codex.reachedWinter ? 'done' : ''}">Survive to Winter</li>
        `;
        }
    }

    function syncHUD(player, world, engine, getTileAt, ctxTarget, cursorPos) {
        const season = SEASONS[world.seasonIndex];
        const hrs = Math.floor(world.timeOfDay).toString().padStart(2, '0');
        const mins = Math.floor((world.timeOfDay % 1) * 60).toString().padStart(2, '0');

        const sBadge = document.getElementById('season-badge');
        sBadge.textContent = season.name;
        sBadge.className = `season-tag ${season.cls} hidden`;

        document.getElementById('day-clock').textContent = `${hrs}:${mins}`;
        const altY = Math.round(player.pos.y);
        document.getElementById('coords-readout').textContent = `${Math.round(player.pos.x)}, ${Math.round(player.pos.z)} · Y${altY}`;

        const wKey = world.localWeatherMode === 'sandstorm' || world.localWeatherMode === 'dust' ? 'cloud' : (world.localWeatherMode === 'snow' ? 'snow' : world.weather.iconKey);
        if (lastWeatherKey !== wKey) {
            lastWeatherKey = wKey;
            document.getElementById('weather-svg').innerHTML = SVG_ICONS[wKey] || '';
        }

        const tempEl = document.getElementById('temp-display');
        const windKm = Math.round(world.windSpeed || 0);
        tempEl.textContent = `${Math.round(world.ambientTemp)}°`;
        tempEl.classList.toggle('cold', world.ambientTemp <= 2);

        const camYaw = engine.camState.mode === 'fp' ? engine.camState.fpYaw : engine.camState.angle;
        const windBearingDeg = (Math.atan2(Math.cos(world.windAngle), -Math.sin(world.windAngle)) * 180) / Math.PI;
        const camHeadingDeg = (((-camYaw * 180) / Math.PI) % 360 + 360) % 360;
        document.getElementById('wind-arrow').style.transform = `rotate(${(windBearingDeg - camHeadingDeg).toFixed(1)}deg)`;

        const curTile = getTileAt(player.pos.x, player.pos.z);
        if (world.isUnderground) {
            const caveName = window.AE.getCaveBiomeAt ? window.AE.getCaveBiomeAt(Math.floor(player.pos.x), Math.floor(player.pos.y), Math.floor(player.pos.z)).name : 'Deep Cavern';
            document.getElementById('biome-readout').textContent = `Underground · ${caveName}`;
        } else if (curTile) {
            document.getElementById('biome-readout').textContent = curTile.biome.name;
        }

        document.getElementById('stance-readout').classList.add('hidden');

        const track = document.getElementById('compass-track');
        if (track) {
            if (compassPool.length === 0) {
                for (const c of CARDINALS) {
                    const span = document.createElement('span');
                    span.className = `compass-mark ${c.cls}`;
                    span.textContent = c.label;
                    track.appendChild(span);
                    compassPool.push({ el: span, deg: c.deg });
                }
            }
            const trackW = track.clientWidth || 240;
            for (let i = 0; i < compassPool.length; i++) {
                const item = compassPool[i];
                let diff = ((item.deg - camHeadingDeg + 540) % 360) - 180;
                if (Math.abs(diff) > 105) {
                    item.el.style.opacity = '0';
                    continue;
                }
                const x = trackW * 0.5 + (diff / 95) * (trackW * 0.5);
                item.el.style.transform = `translate3d(${x.toFixed(1)}px, -50%, 0) translateX(-50%)`;
                item.el.style.opacity = Math.max(0.15, 1 - Math.abs(diff) / 100).toFixed(2);
            }
        }

        const hpPct = Math.max(0, Math.min(100, (player.hp / (player.maxHp || 100)) * 100));
        const stamPct = Math.max(0, Math.min(100, (player.stamina / (player.maxStamina || 100)) * 100));
        document.getElementById('bar-hp').style.width = `${hpPct.toFixed(1)}%`;
        document.getElementById('bar-stam').style.width = `${stamPct.toFixed(1)}%`;
        document.getElementById('bar-hunger').style.width = `${player.hunger}%`;
        document.getElementById('bar-thirst').style.width = `${player.thirst}%`;
        document.getElementById('hud-temp').textContent = `${Math.round(player.bodyTemp)}°`;
        const oxyMeter = document.getElementById('oxygen-meter');
        if (oxyMeter) {
            const oxyPct = Math.max(0, Math.min(100, player.oxygen ?? 100));
            const showOxy = Boolean(player.headUnderwater || oxyPct < 99.5);
            oxyMeter.classList.toggle('hidden', !showOxy);
            oxyMeter.classList.toggle('low', oxyPct <= 28);
            const oxyFill = document.getElementById('oxy-fill');
            const oxyVal = document.getElementById('oxy-val');
            if (oxyFill) oxyFill.style.width = `${oxyPct.toFixed(1)}%`;
            if (oxyVal) oxyVal.textContent = `${Math.round(oxyPct)}%`;
        }
        const affEl = document.getElementById('affliction-hud');
        if (affEl) {
            const badges = [];
            if ((player.sickness || 0) > 0) {
                badges.push(`<div class="affliction-badge sev-sick" title="Water Sickness (${Math.ceil(player.sickness)}s) — Drink Yarrow Tea to cure"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 2.5C12 2.5 6 10 6 14.5a6 6 0 0 0 12 0C18 10 12 2.5 12 2.5z" fill="rgba(74,222,128,0.22)"/><circle cx="10" cy="14" r="1.2" fill="currentColor"/><circle cx="14" cy="12.5" r="1" fill="currentColor"/><path d="M9.5 17.5c1.5-1 3.5-1 5 0" stroke-linecap="round"/></svg><span class="affliction-timer mono-num">${Math.ceil(player.sickness)}s</span></div>`);
            }
            if ((player.infection || 0) > 0) {
                badges.push(`<div class="affliction-badge sev-infect" title="Wound Infection (${Math.ceil(player.infection)}s) — Apply Poultice or Yarrow Tea"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="5" fill="rgba(192,132,252,0.22)"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" stroke-linecap="round"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg><span class="affliction-timer mono-num">${Math.ceil(player.infection)}s</span></div>`);
            }
            if ((player.fracture || 0) > 0) {
                badges.push(`<div class="affliction-badge sev-fracture" title="Leg Fracture (${Math.ceil(player.fracture)}s) — Apply Timber & Fiber Splint"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M7 5c-1.5 0-2.5 1.2-2 2.6.5 1.3 2 1.4 2.5 2.4l2 2M17 19c1.5 0 2.5-1.2 2-2.6-.5-1.3-2-1.4-2.5-2.4l-2-2"/><path d="M10.5 13.5l3-3M9.5 10.5l5 3" stroke="#ef4444" stroke-width="2"/></svg><span class="affliction-timer mono-num">${Math.ceil(player.fracture)}s</span></div>`);
            }
            if ((player.bleeding || 0) > 0) {
                badges.push(`<div class="affliction-badge sev-bleed" title="Bleeding (${Math.ceil(player.bleeding)}s) — Bandage with Herbal Poultice"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3c0 0-5.5 7-5.5 11.2a5.5 5.5 0 0 0 11 0C17.5 10 12 3 12 3z" fill="rgba(239,68,68,0.38)"/><path d="M10 14.5a2 2 0 0 0 2 2" stroke-linecap="round"/></svg><span class="affliction-timer mono-num">${Math.ceil(player.bleeding)}s</span></div>`);
            }
            const bt = player.bodyTemp ?? 37;
            if (bt < 35.3) {
                badges.push(`<div class="affliction-badge sev-cold" title="Hypothermia (${bt.toFixed(1)}°C) — Warm up by a Campfire"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2v20M4.5 7l15 10M19.5 7l-15 10M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/></svg><span class="affliction-timer mono-num">${Math.round(bt)}°</span></div>`);
            } else if (bt > 38.6) {
                badges.push(`<div class="affliction-badge sev-heat" title="Heatstroke (${bt.toFixed(1)}°C) — Seek shade or cool water"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4" fill="rgba(249,115,22,0.3)"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2.2 2.2M16.8 16.8L19 19M19 5l-2.2 2.2M7.2 16.8L5 19"/></svg><span class="affliction-timer mono-num">${Math.round(bt)}°</span></div>`);
            }
            if ((player.oxygen ?? 100) < 40) {
                badges.push(`<div class="affliction-badge sev-oxy" title="Low Oxygen (${Math.round(player.oxygen)}%) — Swim up for air!"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="15" r="4" fill="rgba(96,165,250,0.28)"/><circle cx="16" cy="9" r="3" fill="rgba(96,165,250,0.28)"/><circle cx="12" cy="5.5" r="1.6"/></svg><span class="affliction-timer mono-num">${Math.round(player.oxygen)}%</span></div>`);
            }
            const enc = player.encumbrance || (window.AE.getEncumbranceState ? window.AE.getEncumbranceState(player) : null);
            if (enc && enc.tier !== 'light') {
                const wTitle = `${enc.label} (${enc.totalKg.toFixed(1)}/${enc.maxKg} kg) — Stash heavy ores/logs or unequip heavy plate before swimming`;
                badges.push(`<div class="affliction-badge sev-weight" title="${wTitle}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9h12l1.5 11h-15L6 9z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></svg><span class="affliction-timer mono-num">${Math.round(enc.totalKg)}kg</span></div>`);
            }
            const fatPct = Math.round(player.fatigue || 0);
            if (fatPct >= 65) {
                const fatLbl = fatPct >= 85 ? 'Exhausted' : 'Drowsy';
                badges.push(`<div class="affliction-badge sev-fatigue" title="${fatLbl} (${fatPct}% Fatigue) — Stamina regen reduced; sleep in a Shelter or Camp Bed"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg><span class="affliction-timer mono-num">${fatPct}%</span></div>`);
            }
            if (typeof player.clothingCondition === 'number' && player.clothingCondition < 0.5) {
                const cPct = Math.round(player.clothingCondition * 100);
                badges.push(`<div class="affliction-badge sev-wear" title="Worn Clothing (${cPct}% Condition) — Insulation reduced! Use Fiber or Pelt to patch"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg><span class="affliction-timer mono-num">${cPct}%</span></div>`);
            }
            const aHtml = badges.join('');
            if (affEl._lastHtml !== aHtml) { affEl._lastHtml = aHtml; affEl.innerHTML = aHtml; }
        }

        const pillsEl = document.getElementById('status-pills');
        if (pillsEl) {
            const pills = [];
            if (player.buffs && player.buffs.vigor > 0) pills.push(`<span class="stat-pill good">Warmth &amp; Vigor ${Math.ceil(player.buffs.vigor)}s</span>`);
            if (player.buffs && player.buffs.calm > 0) pills.push(`<span class="stat-pill good">Deep Breath ${Math.ceil(player.buffs.calm)}s</span>`);
            if (world && world.tamedWolf && world.tamedWolf.hp > 0) pills.push(`<span class="stat-pill wolf">Wolf: ${world.tamedWolf.companionMode === 'sit' ? 'Guarding' : 'Following'}</span>`);
            const html = pills.join('');
            if (pillsEl._lastHtml !== html) { pillsEl._lastHtml = html; pillsEl.innerHTML = html; }
        }

        // Drive Rounded Field Watch SVG Radial Arcs via clean dasharray shrinking (zero stray dot at 0%)
        const setArc = (id, pct, maxLen, circ) => {
            const el = document.getElementById(id);
            if (!el) return;
            const clamped = Math.max(0, Math.min(100, pct)) / 100;
            el.style.strokeDasharray = `${(maxLen * clamped).toFixed(2)} ${circ}`;
            el.style.opacity = clamped <= 0.005 ? '0' : '1';
        };
        setArc('arc-hp', hpPct, 82.03, 295.31);
        setArc('arc-hunger', player.hunger, 82.03, 295.31);
        setArc('arc-thirst', player.thirst, 82.03, 295.31);
        setArc('arc-stam', stamPct, 251.33, 251.33);

        const setTxt = (id, txt) => { const e = document.getElementById(id); if (e) e.textContent = txt; };
        setTxt('val-hp', Math.round(player.hp));
        setTxt('val-hunger', Math.round(player.hunger));
        setTxt('val-thirst', Math.round(player.thirst));
        setTxt('watch-wind-spd', `${Math.round(world.windSpeed || 0)} km/h`);
        setTxt('watch-elev', `Y ${Math.floor(player.pos.y)}`);
        const encWatch = player.encumbrance || (window.AE.getEncumbranceState ? window.AE.getEncumbranceState(player) : null);
        const wChip = document.getElementById('watch-weight');
        if (wChip && encWatch) {
            wChip.textContent = `${encWatch.totalKg.toFixed(1)}/${encWatch.maxKg} kg`;
            wChip.classList.toggle('burdened', encWatch.tier === 'burdened');
            wChip.classList.toggle('over', encWatch.tier === 'overencumbered');
            wChip.classList.toggle('crushed', encWatch.tier === 'crushed');
            wChip.title = `Carry Weight: ${encWatch.totalKg.toFixed(1)} / ${encWatch.maxKg} kg (${encWatch.label}) | Pack ${encWatch.packKg} kg, Worn ${encWatch.wornKg} kg`;
        }
        const curS = SEASONS[world.seasonIndex] || SEASONS[0];
        setTxt('watch-sub-tag', `D${world.day} · ${(curS.name || 'SPR').slice(0, 3).toUpperCase()}`);
        const bioShort = document.getElementById('biome-readout');
        if (bioShort) setTxt('watch-biome-short', bioShort.textContent.replace('Underground · ', 'Cave: '));

        // Analog watch hands for Mode 2
        const hrEl = document.getElementById('watch-hand-hr');
        const minEl = document.getElementById('watch-hand-min');
        if (hrEl && minEl) {
            const h12 = (world.timeOfDay % 12);
            const mins = (world.timeOfDay - Math.floor(world.timeOfDay)) * 60;
            hrEl.setAttribute('transform', `rotate(${(h12 * 30).toFixed(1)} 60 60)`);
            minEl.setAttribute('transform', `rotate(${(mins * 6).toFixed(1)} 60 60)`);
        }

        const badge = document.getElementById('affliction-badge');
        if (badge) {
            if (player.bleeding > 0) { badge.textContent = 'BLEED'; badge.title = 'Bleeding!'; badge.className = 'status-pill danger'; }
            else if (player.bodyTemp < 35.3) { badge.textContent = 'FREEZE'; badge.title = 'Hypothermia'; badge.className = 'status-pill danger'; }
            else if (player.wetness > 0.5) { badge.textContent = 'WET'; badge.title = 'Soaked'; badge.className = 'status-pill cold'; }
            else if (player.hunger < 20) { badge.textContent = 'HUNGRY'; badge.title = 'Starving'; badge.className = 'status-pill danger'; }
            else if (player.thirst < 20) { badge.textContent = 'THIRST'; badge.title = 'Dehydrated'; badge.className = 'status-pill warn'; }
            else if (player.bodyTemp < 36.2) { badge.textContent = 'CHILL'; badge.title = 'Chilled'; badge.className = 'status-pill cold'; }
            else if (world.inIndoorShelter) { badge.textContent = 'SHELTER'; badge.title = 'True Indoor Shelter (+Warmth, Dry)'; badge.className = 'status-pill stable'; }
            else if (world.inFoodCellar) { badge.textContent = 'CELLAR'; badge.title = 'Food Cellar 5×'; badge.className = 'status-pill stable'; }
            else if (world.altitudeWindFactor > 1.8) { badge.textContent = 'GALE'; badge.title = 'High Altitude Gale'; badge.className = 'status-pill warn'; }
            else { badge.textContent = 'OK'; badge.title = 'Stable'; badge.className = 'status-pill stable'; }
        }

        const frostOp = Math.min(0.85, Math.max(0, (36.0 - player.bodyTemp) * 0.45));
        const bloodOp = Math.min(0.85, Math.max(player.bleeding > 0 ? 0.35 : 0, (40 - player.hp) / 40));
        const stealthOp = player.isCrouching ? 0.55 : 0;
        let warmOp = 0;
        for (const s of world.structures) {
            if ((s.type === 'campfire' || s.type === 'bloomery') && player.pos.distanceTo(s.pos) < 4.8) warmOp = 0.55;
        }
        if (Array.isArray(world.firepits)) {
            for (const fp of world.firepits) {
                if (fp.state === 'lit' && Math.hypot(player.pos.x - (fp.wx + 0.5), player.pos.z - (fp.wz + 0.5)) < 5.0) warmOp = 0.55;
            }
        }
        document.getElementById('vignette-frost').style.opacity = frostOp.toFixed(2);
        document.getElementById('vignette-blood').style.opacity = bloodOp.toFixed(2);
        document.getElementById('vignette-warmth').style.opacity = warmOp.toFixed(2);
        document.getElementById('vignette-stealth').style.opacity = stealthOp.toFixed(2);
        const vigFat = document.getElementById('vignette-fatigue');
        if (vigFat) {
            const fatOp = Math.min(0.88, Math.max(0, ((player.fatigue || 0) - 60) / 42));
            vigFat.style.opacity = fatOp.toFixed(2);
        }

        const reticle = document.getElementById('fp-reticle');
        const ring = document.getElementById('bow-charge-ring');
        const isXbowReloading = (player.crossbowCooldown || 0) > 0;
        const showReticle = engine.camState.mode === 'fp' || player.bowCharging || isXbowReloading;
        reticle.classList.toggle('hidden', !showReticle);
        if (showReticle) {
            if (engine.camState.mode === 'fp') {
                reticle.style.left = '50%';
                reticle.style.top = '50%';
            } else if (cursorPos) {
                reticle.style.left = `${cursorPos.x}px`;
                reticle.style.top = `${cursorPos.y}px`;
            }
        }
        if (ring) {
            const circ = 2 * Math.PI * 14;
            ring.style.strokeDasharray = circ;
            const xbowReload = isXbowReloading ? Math.max(0, Math.min(1, 1 - (player.crossbowCooldown / 1.2))) : 0;
            const progress = player.bowCharging ? player.bowCharge : xbowReload;
            ring.style.strokeDashoffset = circ * (1 - progress);
            ring.style.opacity = (player.bowCharging || isXbowReloading) ? '1' : '0';
        }

        const prompt = document.getElementById('context-prompt');
        const promptTxt = document.getElementById('context-prompt-text');
        const actLbl = document.getElementById('action-label');
        if (ctxTarget) {
            prompt.classList.remove('hidden');
            promptTxt.textContent = ctxTarget.label;
            actLbl.textContent = ctxTarget.label.split(' ')[0];
        } else {
            prompt.classList.add('hidden');
            actLbl.textContent = 'Act';
        }

        if (world.selectedAnimal) {
            const a = world.selectedAnimal;
            document.getElementById('insp-drive').textContent = a.aiState;
            document.getElementById('insp-hp').textContent = `${Math.max(0, Math.round(a.hp))} / ${a.maxHp}`;
            document.getElementById('insp-stats').textContent = `${Math.round(a.hunger)}% / ${Math.round(a.fear)}%`;
        }
    }

    function selectEntityForInspection(animal, world) {
        world.selectedAnimal = animal;
        world.codex.species.add(animal.title);
        document.getElementById('entity-inspector').classList.remove('hidden');
        document.getElementById('insp-name').textContent = animal.title;
        document.getElementById('insp-rank').textContent = animal.rank;
        document.getElementById('insp-latin').textContent = animal.latin;
    }

    function clearEntitySelection(world, engine) {
        world.selectedAnimal = null;
        document.getElementById('entity-inspector').classList.add('hidden');
        if (engine && engine.selectionRing) engine.selectionRing.visible = false;
    }

    let activeProfCat = 'all';

    function renderProfessionsModal(player, world, onInventoryChange, showToastCb) {
        const bodyEl = document.getElementById('prof-body');
        const statusEl = document.getElementById('prof-combat-status');
        if (!bodyEl || !player || !window.AE.PROFESSIONS) return;
        const {
            PROFESSIONS, UNIQUE_PROFESSIONS, ensureProfessionState, isSlotLockedByFusion,
            isProfessionActive, canSwapProfession, equipProfession, unequipProfession,
            canFuseProfession, fuseUniqueProfession, unfuseUniqueProfession
        } = window.AE;
        const p = ensureProfessionState(player);
        const swapCheck = canSwapProfession(player, world);
        if (statusEl) {
            statusEl.textContent = swapCheck.ok ? 'Out of Combat — Ready to Swap / Fuse' : swapCheck.reason;
            statusEl.className = `prof-combat-pill ${swapCheck.ok ? 'ready' : 'locked'}`;
        }

        const shownPrimaryFusion = new Set();
        const renderSlotCard = (cat, idx, label) => {
            const fusedId = isSlotLockedByFusion(p, cat, idx);
            if (fusedId && UNIQUE_PROFESSIONS[fusedId]) {
                const u = UNIQUE_PROFESSIONS[fusedId];
                if (!shownPrimaryFusion.has(fusedId)) {
                    shownPrimaryFusion.add(fusedId);
                    return `<div class="prof-slot-card fused" style="border-color:${u.color}">
                    <span class="prof-slot-tag">${label} · FUSED</span>
                    <strong>${u.name}</strong>
                    <span class="prof-slot-eff">${u.effectText}</span>
                    <button type="button" class="mini-btn" data-prof-unfuse="${u.id}">Unfuse</button>
                </div>`;
                }
                return `<div class="prof-slot-card fused linked" style="border-color:${u.color}">
                <span class="prof-slot-tag">${label} · LINKED</span>
                <strong>${u.name}</strong>
                <span class="prof-slot-eff">Fused slot consumed by ${u.name}. Unfuse primary slot to reclaim.</span>
            </div>`;
            }
            const id = p.slots[cat][idx];
            const def = id ? PROFESSIONS[id] : null;
            if (!def) {
                return `<div class="prof-slot-card empty"><span class="prof-slot-tag">${label}</span><em>Empty Slot</em><span class="prof-slot-eff">Select an unlocked ${cat} profession below</span></div>`;
            }
            return `<div class="prof-slot-card active" style="border-color:${def.color}">
            <span class="prof-slot-tag">${label}</span>
            <strong>${def.name}</strong>
            <span class="prof-slot-eff">${def.effectText}</span>
            <button type="button" class="mini-btn" data-prof-unequip="${cat}:${idx}">Unequip</button>
        </div>`;
        };

        const slotsHtml = `
        <div class="prof-slots-grid">
            ${renderSlotCard('combat', 0, 'Combat I')}
            ${renderSlotCard('combat', 1, 'Combat II')}
            ${renderSlotCard('support', 0, 'Support I')}
            ${renderSlotCard('support', 1, 'Support II')}
            ${renderSlotCard('auxiliary', 0, 'Auxiliary')}
        </div>
    `;

        const tabsHtml = ['all', 'combat', 'support', 'auxiliary', 'unique'].map(c => {
            const lbl = c === 'all' ? 'All (20)' : (c === 'unique' ? 'Hidden Combos (6)' : c[0].toUpperCase() + c.slice(1));
            return `<button type="button" class="craft-tab ${activeProfCat === c ? 'active' : ''}" data-prof-cat="${c}">${lbl}</button>`;
        }).join('');

        const baseCards = activeProfCat === 'unique' ? '' : Object.values(PROFESSIONS)
            .filter(pr => activeProfCat === 'all' || pr.category === activeProfCat)
            .map(pr => {
                const unlocked = p.unlocked.includes(pr.id);
                const active = isProfessionActive(player, pr.id);
                const fusedOwner = p.fused.find(f => UNIQUE_PROFESSIONS[f.id] && UNIQUE_PROFESSIONS[f.id].requires.includes(pr.id));
                const prog = pr.progress ? pr.progress(player.profStats || {}) : '';
                const actionEl = fusedOwner
                    ? `<span class="prof-active-tag">Fused → ${UNIQUE_PROFESSIONS[fusedOwner.id].name}</span>`
                    : (unlocked && !active ? `<button type="button" class="btn-secondary small" data-prof-equip="${pr.id}">Equip</button>` : (active ? `<span class="prof-active-tag">Equipped</span>` : ''));
                return `<div class="prof-card ${unlocked ? 'unlocked' : 'locked'} ${active || fusedOwner ? 'active' : ''}">
                <div class="prof-card-head">
                    <span class="prof-dot" style="background:${pr.color}"></span>
                    <strong>${pr.name}</strong>
                    <span class="prof-cat-pill">${pr.category}</span>
                </div>
                <div class="prof-card-eff">${pr.effectText}</div>
                <div class="prof-card-cond mono-num">${unlocked ? 'Unlocked' : `${pr.conditionText} (${prog})`}</div>
                ${actionEl}
            </div>`;
            }).join('');

        const uniqueCards = Object.values(UNIQUE_PROFESSIONS).map(u => {
            const hasBases = u.requires.every(r => p.unlocked.includes(r));
            const isFused = p.fused.some(f => f.id === u.id);
            const fuseCheck = canFuseProfession(player, u.id);
            const reqNames = u.requires.map(r => PROFESSIONS[r].name).join(' + ');
            if (!hasBases && !p.unlocked.includes(u.id)) {
                return `<div class="prof-card unique hidden-combo">
                <div class="prof-card-head"><strong>??? Hidden Combo</strong><span class="prof-cat-pill">Unique</span></div>
                <div class="prof-card-eff">Discovered by unlocking a specific Combat + Support/Auxiliary pair.</div>
            </div>`;
            }
            return `<div class="prof-card unique ${isFused ? 'active' : 'unlocked'}" style="border-color:${u.color}">
            <div class="prof-card-head"><span class="prof-dot" style="background:${u.color}"></span><strong>${u.name}</strong><span class="prof-cat-pill">Unique Fuse</span></div>
            <div class="prof-card-eff">${u.effectText}</div>
            <div class="prof-card-cond mono-num">Combo: ${reqNames} · ${u.extraText}</div>
            ${isFused ? `<button type="button" class="mini-btn" data-prof-unfuse="${u.id}">Unfuse</button>`
                    : (fuseCheck.ok ? `<button type="button" class="btn-primary small" data-prof-fuse="${u.id}">Fuse &amp; Equip</button>`
                        : `<span class="prof-active-tag">${fuseCheck.reason}</span>`)}
        </div>`;
        }).join('');

        const showBaseSection = activeProfCat !== 'unique';
        bodyEl.innerHTML = `
        <div class="prof-section-label">Active Loadout (2 Combat + 2 Support + 1 Auxiliary)</div>
        ${slotsHtml}
        <div class="prof-section-label" style="margin-top:12px;">Base Professions &amp; Combos <span class="prof-unlocked-count mono-num">${p.unlocked.filter(id => PROFESSIONS[id]).length}/20 Base · ${p.unlocked.filter(id => UNIQUE_PROFESSIONS[id]).length}/6 Unique</span></div>
        <div class="craft-tabs" style="margin:6px 0 8px;">${tabsHtml}</div>
        ${showBaseSection ? `<div class="prof-grid">${baseCards}</div>` : ''}
        <div class="prof-section-label" style="margin-top:14px;">Hidden / Unique Combo Professions (Fuse &amp; Replace)</div>
        <div class="prof-grid">${uniqueCards}</div>
    `;

        bodyEl.querySelectorAll('[data-prof-cat]').forEach(btn => btn.addEventListener('click', () => {
            activeProfCat = btn.dataset.profCat || 'all';
            renderProfessionsModal(player, world, onInventoryChange, showToastCb);
        }));
        bodyEl.querySelectorAll('[data-prof-equip]').forEach(btn => btn.addEventListener('click', () => {
            if (equipProfession(player, btn.dataset.profEquip, -1, world, showToastCb)) {
                if (onInventoryChange) onInventoryChange();
                renderProfessionsModal(player, world, onInventoryChange, showToastCb);
            }
        }));
        bodyEl.querySelectorAll('[data-prof-unequip]').forEach(btn => btn.addEventListener('click', () => {
            const [cat, idxStr] = btn.dataset.profUnequip.split(':');
            if (unequipProfession(player, cat, Number(idxStr), world, showToastCb)) {
                if (onInventoryChange) onInventoryChange();
                renderProfessionsModal(player, world, onInventoryChange, showToastCb);
            }
        }));
        bodyEl.querySelectorAll('[data-prof-fuse]').forEach(btn => btn.addEventListener('click', () => {
            if (fuseUniqueProfession(player, btn.dataset.profFuse, world, showToastCb)) {
                if (onInventoryChange) onInventoryChange();
                renderProfessionsModal(player, world, onInventoryChange, showToastCb);
            }
        }));
        bodyEl.querySelectorAll('[data-prof-unfuse]').forEach(btn => btn.addEventListener('click', () => {
            if (unfuseUniqueProfession(player, btn.dataset.profUnfuse, world, showToastCb)) {
                if (onInventoryChange) onInventoryChange();
                renderProfessionsModal(player, world, onInventoryChange, showToastCb);
            }
        }));
    }

    function toggleProfessionsModal(player, world, onInventoryChange, showToastCb, forceClose = false) {
        const modal = document.getElementById('professions-modal');
        if (!modal) return;
        const isHidden = modal.classList.contains('hidden');
        if (forceClose || !isHidden) {
            modal.classList.add('hidden');
            return;
        }
        if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
        modal.classList.remove('hidden');
        renderProfessionsModal(player, world, onInventoryChange, showToastCb);
    }

    Object.assign(window.AE, {
        showToast, renderHotbar, renderCodexSummary,
        syncHUD, selectEntityForInspection, clearEntitySelection,
        spawnFloatingPopup, updateFloatingPopups, clearFloatingPopups,
        renderProfessionsModal, toggleProfessionsModal
    });
})();
