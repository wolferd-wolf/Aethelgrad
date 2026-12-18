# Professions, Medieval Armory & Runeforge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or subagent-driven-development) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the condition-driven 20+6 Professions system, 6 Medieval Weapon classes + Crossbow/Bolts across material tiers, Multi-Slot Armor (`Helmet`, `Chest`, `Boots`, `Cloak`, `Shield`) with durability and set bonuses, unified combat/status effects, Runeforge Infusion workstation, 3D player/viewmodel visuals, UI panels, and v9 save migration in Aethelgard.

**Architecture:** Build two focused core systems (`src/systems/professions.js` and `src/systems/combatEffects.js`) loaded before `interaction.js`, `mining.js`, `workstations.js`, `hud.js`, and `main.js`. Centralize melee, ranged, armor mitigation, durability, and status effects (`Bleed`, `Burn`, `Chill`, `Stagger`, `Bane`, `Vigor`), extend `player.js` + `v6Models.js`/`homestead.js` for 3D weapons/helmets/boots/shields/Runeforge altar, extend `workstations.js` for the Runeforge modal and expanded Character & Inventory equipment strip, and add the Professions modal (`J`).

**Tech Stack:** Vanilla JS IIFE modules (`window.AE`), Three.js r128, HTML/CSS, Web Audio API, Node v26 test harness + Python Playwright browser verification.

**Spec:** `docs/superpowers/specs/2026-11-28-professions-armory-runeforge-design.md`

## Global Constraints

- Native browser IIFE pattern attaching public APIs to `window.AE` (zero ES `import`/`export`, zero bundler).
- Preserve all existing keybindings (`U, Tab, ?, V, M, I, B, C, F, P, Q, F5, Space, K, E, G, X, R, 1–8`); Professions opens on `J`.
- Preserve existing `Spears`, `Bows`, `Flint Arrows`, `Flint Hatchet`, `Wolf-Pelt Cloak`, `Cosmetic Masks`, and 6 crafting stations (`Hand`, `Campfire`, `Table`, `Furnace`, `Bloomery`, `Anvil`).
- Infused or worn gear items use per-instance objects `{ id, count: 1, durability, infusion }` so they never stack-merge or mutate uninfused copies.
- Clean migration from `aethelgard_expedition_v8` saves to `version: 9` (`aethelgard_expedition_v9`).

## Review Focus

- **Unique Profession Fusing & Eviction:** Fusing a Hidden/Unique profession when base slots hold other professions must displace the occupied slots cleanly and allow `Unfuse` out of combat without leaving dangling references or locked slots.
- **Infused/Damaged Gear Inventory Integrity:** Moving equipment between `player.inventory`, `equippedHelmet/Chest/Boots`, `offhand`, `storage_chest`, and `Runeforge` slots must preserve `durability` and `infusion` without collapsing into `addItem` stacks.
- **v8 Save Migration:** Loading an old v8 save with string `equippedChest: 'iron_armor'` must extract 1 matching item from `inventory` into an object `{ id, count: 1, durability, infusion: null }` (and handle missing inventory match gracefully).
- **Defensive Rune Stacking & Mitigation Cap:** Equipping 4 `Silver`/`Crystal`/`Sulfur`/`Electrum` infused pieces must cap each rune type at 2 stacks (`100% + 50%`) and clamp total armor mitigation at `82%`.
- **Crossbow Input vs. Shield Block:** Holding a Crossbow in main hand must fire via single Right-Click (`1.2s` reload cooldown) without triggering shield block or block placement, while switching to a melee slot restores Off-Hand Shield Right-Click / `F` blocking.

---

### Task 1: Item, Material, Armor, Shield & Recipe Definitions (`constants.js` + `crafting.js`)

**Files:**
- Modify: `src/config/constants.js` (`SVG_ICONS`, `ITEMS`, `RECIPES`)
- Modify: `src/systems/crafting.js` (`addItem`, `consumeItem`, `deductToolDurability`, `syncEquippedVisuals`, `craftRecipe`)
- Test: `tests/verify_armory_systems.mjs`

**Interfaces:**
- Produces: `ITEMS[id]` with weapon metadata (`weaponClass`, `tier`, `damage`, `reach`, `cooldown`, `cleaveArc`, `staggerPower`, `armorPierce`, `critMult`, `innateBleed`, `maxDurability`), armor metadata (`armorSlot: 'helmet'|'chest'|'boots'`, `armorSet`, `armorPct`, `warmthBonus`, `speedBonus`, `dodgeBonus`, `fallResist`, `fractureResist`, `critBonus`, `maxDurability`), shield metadata (`blockPct`, `parryBonus`, `maxDurability`), `bolt` ammo, `runeforge` deployable, and `SVG_ICONS` entries.
- Produces in `crafting.js`: `addItem(player, id, count, onInventoryChange, meta)` keeping non-stackable `gear`/`tool` instances with `infusion` or custom `durability` separate.

- [ ] **Step 1:** Write failing Node test assertions checking `ITEMS` has all 6 new weapon classes across `Flint/Copper/Bronze/Obsidian/Iron/Steel`, all Helmet/Chest/Boots sets, 3 new shields, `bolt`, `runeforge`, and non-merging infused items in `addItem`.
- [ ] **Step 2:** Run `node tests/verify_armory_systems.mjs` and confirm it fails as expected.
- [ ] **Step 3:** Add crisp `SVG_ICONS`, `ITEMS`, and `RECIPES` (`Table` and `Anvil` recipes, plus `runeforge`) in `src/config/constants.js`, and update `crafting.js` stack/instance handling (`addItem`, `deductToolDurability`, `craftRecipe` profession/codex hooks).
- [ ] **Step 4:** Re-run `node tests/verify_armory_systems.mjs` to confirm Task 1 assertions pass.

---

### Task 2: Professions System (`src/systems/professions.js`)

**Files:**
- Create: `src/systems/professions.js`
- Test: `tests/verify_armory_systems.mjs`

**Interfaces:**
- Produces on `window.AE`: `PROFESSIONS`, `UNIQUE_PROFESSIONS`, `createProfessionState()`, `createProfStats()`, `recordProfEvent(player, statKey, amount, showToast)`, `canSwapProfession(player, world)`, `equipProfession(player, profId, slotIndex, world, showToast)`, `unequipProfession(player, category, slotIndex, world, showToast)`, `canFuseProfession(player, uniqueId)`, `fuseUniqueProfession(player, uniqueId, world, showToast)`, `unfuseUniqueProfession(player, uniqueId, world, showToast)`, `getProfessionModifiers(player)`.

- [ ] **Step 1:** Add failing tests in `tests/verify_armory_systems.mjs` for all 20 base professions unlocking via conditions, `2 Combat + 2 Support + 1 Auxiliary` slot rules, out-of-combat lock, and `Fuse & Equip` displacement + `Unfuse` restoration for all 6 Hidden/Unique professions (verifying Unique replaces base passives).
- [ ] **Step 2:** Run test and verify failure.
- [ ] **Step 3:** Implement `src/systems/professions.js` with all 20 base professions, 6 Hidden/Unique combo professions, `recordProfEvent`, slot/fuse logic, and aggregated `getProfessionModifiers(player)`.
- [ ] **Step 4:** Run test and verify PASS.

---

### Task 3: Unified Combat, Armor Mitigation, Status Effects & Armor/Shield Slots (`combatEffects.js` + `v7Hardcore.js`)

**Files:**
- Create: `src/systems/combatEffects.js`
- Modify: `src/systems/v7Hardcore.js` (`getPlayerArmorStats`, `syncPlayerArmorVisuals`, `equipArmorSlot`, `cycleArmorChest`, `repairAllToolsAtAnvil`, `useV7ConsumableOrTool`, `WEARABLE_TOOLS`)
- Test: `tests/verify_armory_systems.mjs`

**Interfaces:**
- Consumes: `ITEMS`, `getProfessionModifiers`, `deductToolDurability`, `recordProfEvent`.
- Produces on `window.AE`: `INFUSION_DEFS`, `ARMOR_SET_BONUSES`, `getPlayerArmorStats(player)`, `getActiveDefensiveRunes(player)`, `applyStatusEffect(target, type, data)`, `tickEntityStatusEffects(dt, entities, particles, onKillCb, spawnPopup)`, `resolveMeleeStrike(player, primaryTarget, targetKind, world, engine, particles, callbacks)`, `getWeaponCombatProfile(player, itemOrId)`.

- [ ] **Step 1:** Add failing tests covering `armorPierce` vs `Ruin Sentinel (0.30)` and `Ancient Warden (0.45/0.55)`, `Bleed`/`Burn`/`Chill`/`Bane`/`Vigor` status ticks, 3-piece Armor Set bonuses, `82%` mitigation cap, 2-stack defensive rune cap, and equipped object storage + durability wear on `Helmet/Chest/Boots`.
- [ ] **Step 2:** Run test and verify failure.
- [ ] **Step 3:** Implement `src/systems/combatEffects.js` and upgrade `src/systems/v7Hardcore.js` to store `equippedHelmet`, `equippedChest`, `equippedBoots` as full `{ id, count: 1, durability, infusion }` objects moved out of `player.inventory`, with `repairAllToolsAtAnvil` and Whetstone repairing equipped armor + shields + weapons.
- [ ] **Step 4:** Run test and verify PASS.

---

### Task 4: Combat, Wildlife, Dungeon Enemies & Projectiles Wiring

**Files:**
- Modify: `src/systems/interaction.js` (`getBestMeleeWeapon`, animal melee via `resolveMeleeStrike`, loot/butcher/harvest `recordProfEvent`)
- Modify: `src/systems/mining.js` (`performTerrainMine` dungeon enemy melee via `resolveMeleeStrike`, mining `recordProfEvent` + Deep Miner bonus nugget)
- Modify: `src/systems/dungeons.js` (add `defense` plating on Sentinel/Warden, `effects` & `tickEntityStatusEffects`, `chill` speed/windup scaling, kill `recordProfEvent`)
- Modify: `src/entities/wildlife.js` (add `defense: 0.15` on heavy hide fauna, `staggerTimer` & `effects` ticking in `updateWildlifeAI`)
- Modify: `src/entities/projectiles.js` (support `fireBolt` / crossbow projectiles, `armorPierce`, `infusion` effects on hit, `Marksman`/`Silver Vanguard` bonuses)
- Modify: `src/main.js` (Crossbow single Right-Click + `1.2s` reload cooldown, unified `onDamagePlayer` with Helmet/Chest/Boots durability + Sulfur/Crystal/Silver/Electrum armor/shield effects, `J` hotkey, `player` profession/armor/dodge/speed modifiers)

- [ ] **Step 1:** Update `dungeons.js` and `wildlife.js` enemy definitions and update loops for `defense`, `staggerTimer`, and `tickEntityStatusEffects`.
- [ ] **Step 2:** Wire `interaction.js` and `mining.js` to `resolveMeleeStrike` and profession stat tracking (`recordProfEvent`).
- [ ] **Step 3:** Wire `projectiles.js` and `main.js` for Crossbow + Bolts, `onDamagePlayer` multi-slot armor durability + runes, `J` shortcut, and movement/dodge/warmth modifiers.
- [ ] **Step 4:** Add integration tests in `tests/verify_armory_systems.mjs` simulating melee strikes, crossbow bolts, parry reflect, and status effects; run and verify PASS.

---

### Task 5: 3D Visuals — Weapons, Helmets, Boots, Shields & Runeforge Altar

**Files:**
- Modify: `src/world/v6Models.js` (`buildShieldMesh` support for `'bronze'`, `'obsidian'`, `'steel'`)
- Modify: `src/entities/player.js` (3D meshes for `dagger`, `sword`, `battleaxe`, `mace`, `halberd`, `crossbow` in both `armR` and `fpRightArm`; `helmetMeshes` on `headGroup`; `bootMeshes` on `legL`/`legR`; new shields on `armL`/`fpLeftArm`; `updatePlayerMovement` swing/aim animation & FP arm visibility)
- Modify: `src/systems/crafting.js` (`syncEquippedVisuals` switching & material-tinting all weapon classes, shields, and Runeforge emissive glow)
- Modify: `src/systems/homestead.js` (add `runeforge` 3D altar model with glowing rune channels & `PointLight`)

- [ ] **Step 1:** Extend `v6Models.js` `buildShieldMesh` for `bronze`, `obsidian`, `steel` shields with distinct heraldic geometry/materials.
- [ ] **Step 2:** Add `helmetMeshes`, `bootMeshes`, and all 6 weapon-class 3D models (3rd-person + 1st-person viewmodels) in `player.js`, plus `syncEquippedVisuals` material tinting & infusion glow in `crafting.js`.
- [ ] **Step 3:** Add `runeforge` 3D basalt altar in `homestead.js` and register `'runeforge'` in `crafting.js` `HOMESTEAD_TYPES` and `interaction.js` `getNearbyContextTarget`.

---

### Task 6: Runeforge UI, Expanded Equipment Loadout, Professions Modal (`J`), Persistence & Audio

**Files:**
- Modify: `src/systems/workstations.js` (`runeforge` station UI + catalyst socketing, extended `.inv-armor-strip` with `Helmet` & `Boots` slots, click-to-equip armor/weapons, infusion badges in slots)
- Modify: `src/systems/persistence.js` (`version: 9` save/load + seamless v8 migration)
- Modify: `src/engine/audio.js` (weapon slash/crush/crossbow/Runeforge/profession audio helpers)
- Modify: `src/ui/hud.js` (Professions modal `renderProfessionsModal`, hotbar/satchel infusion badges & armor equip action, status HUD readout)
- Modify: `index.html` (Professions modal `<div id="professions-modal">`, HUD/settings button, `<script>` tags for `combatEffects.js` and `professions.js`)
- Modify: `styles/main.css` (styling for `.ws-theme-runeforge`, expanded `.inv-armor-strip`, `.prof-modal`, `.infusion-badge`)

- [ ] **Step 1:** Add `runeforge` workstation UI and extended `Helmet/Chest/Boots/Cloak/Off-Hand` equipment strip to `workstations.js` (preserving `durability` and `infusion` through cursor moves).
- [ ] **Step 2:** Implement `persistence.js` v9 save/load + v8 migration and test migration in `tests/verify_armory_systems.mjs`.
- [ ] **Step 3:** Add Professions modal (`J`) markup/styles/render logic in `index.html`, `styles/main.css`, and `hud.js`, plus audio cues in `audio.js`.
- [ ] **Step 4:** Run full `tests/verify_armory_systems.mjs` and a live Playwright smoke test serving `index.html` over local HTTP (`serve.py` / python `http.server`), checking zero console/page errors, opening `I`, `J`, equipping weapons/armor, and firing crossbow.

---

### Task 7: Brutal Critic Review & Remake Loop

- [ ] **Step 1:** Spawn a fresh critic subagent to brutally inspect and score **Visuals**, **Code Cleanness**, and **Implementation** (and run live Playwright screenshot inspection if needed), requiring every category **above 9.0 / 10**.
- [ ] **Step 2:** Fix/remake any item flagged below `> 9.0`, re-run verification tests and Playwright checks, and re-run the critic until all three scores exceed 9.
