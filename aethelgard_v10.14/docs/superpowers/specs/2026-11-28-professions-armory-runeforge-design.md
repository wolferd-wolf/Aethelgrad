# Design Specification: Professions, Medieval Armory & Runeforge Infusion

**Date:** 2026-11-28  
**Project:** Aethelgard v9.0 (`c:\FAIZAN\aethelgard_v9.0_upgraded\aethelgard_v9.0`)  
**Status:** Ready for Approval (Builder Check Completed)

---

## 1. Intent & Why

Expand Aethelgard's survival sandbox with a deeper medieval RPG progression loop:
1. A **condition-driven Professions system** (20 base professions + combo-fused Hidden/Unique professions across 5 active slots) that rewards how the player actually plays and fights.
2. A **Medieval Weapons & Multi-Slot Armor** arsenal across Aethelgard's material tiers (`Flint`, `Copper`, `Bronze`, `Obsidian`, `Iron`, `Steel`), unifying wildlife and dungeon combat under one stat & status-effect pipeline.
3. A **Runeforge / Infusion workstation** (`workstations.js`) where forged weapons, armor pieces, and shields are enhanced separately by socketing elemental/material catalysts (`Sulfur`, `Geode Crystal`, `Silver`, `Electrum`).

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **20 Base Professions** (8 Combat, 8 Support, 4 Auxiliary) unlocked permanently per expedition when in-game conditions are met, swappable out of combat across `2 Combat + 2 Support + 1 Auxiliary` slots.
- **Hidden / Unique Professions** unlocked and activated via **fuse/replace** whenever both required base professions are unlocked.
- **6 Medieval Weapon Classes** (`Dagger`, `Sword`, `Battleaxe`, `Mace/Warhammer`, `Halberd`, `Crossbow` + `Crossbow Bolts`) alongside existing `Spears`, `Bows`, and `Flint Hatchet`, with distinct swing speed, reach, cleave, stagger, armor-pierce, and 3D 1st/3rd-person meshes.
- **Expanded Armor & Shields:** Keep `Chest + Cloak + Off-Hand Shield` and add dedicated `Helmet` and `Boots/Greaves` slots with 3D avatar meshes, per-piece effects, durability/repair, and full-set bonuses across `Hide`, `Copper`, `Bronze`, `Obsidian`, `Iron`, and `Steel`.
- **Runeforge Workstation:** Placeable `Runeforge` structure with a dedicated UI in `workstations.js` to socket `Sulfur` (Burn), `Geode Crystal` (Chill/Frost), `Silver` (Dungeon Bane + Drain), or `Electrum/Gold` (Vigor/Stamina + Warmth) onto forged gear.
- **Clean Save Migration:** Upgrade `persistence.js` to v9 while cleanly migrating existing v8 saves without losing inventory or world progress.

### Non-Goals
- Replacing Aethelgard's existing 6 crafting stations (`Hand`, `Campfire`, `Table`, `Furnace`, `Bloomery`, `Anvil`).
- Adding multiplayer, NPC towns, or modifying procedural terrain/biome generation.
- Removing or breaking existing `Spears`, `Bows`, `Flint Arrows`, `Wolf-Pelt Cloak`, or cosmetic `Masks`.

### Anti-Goals
- **No split combat damage logic:** Do not keep `mining.js` keyword-based damage (`selId.includes('steel')`) separate from `interaction.js` `ITEMS[id].damage`.
- **No silent save loss:** Old v8 saves must migrate equipped chest armor, inventory, and new fields cleanly.
- **No stack corruption on infused/damaged gear:** Weapons, armor, and shields carry individual `{ id, count: 1, durability, infusion }` metadata when equipped or infused so socketing or wearing one piece never mutates or merges other copies.

---

## 3. Technical Constraints

- **Module Architecture:** Native browser IIFE modules attaching exports to `window.AE`, loaded sequentially via `<script>` tags in `index.html` (no bundler, no ES `import`/`export`).
- **Rendering:** Three.js r128 global (`THREE`), procedural materials/geometries matching `player.js` and `v6Models.js`/`v7Models.js`.
- **Keybindings Already Taken:** `U`, `Tab`, `?`, `V`, `M`, `I`, `B`, `C`, `F`, `P`, `Q`, `F5`, `Space`, `K`, `E`, `G`, `X`, `R`, `1–8`. New **Professions Panel** uses **`J`** (plus a HUD/Settings entry).

---

## 4. Chosen Approach

**Approach 1 (Unified Combat & Professions Core) + Runeforge Workstation:**
- Centralize melee damage, enemy defense/plating, weapon stats, armor mitigation, and status effects (`Bleed`, `Burn`, `Chill`, `Stagger`, `Armor-Pierce`, `Bane/Drain`, `Vigor`) in `src/systems/combatEffects.js` so wildlife (`interaction.js` / `wildlife.js`), dungeon enemies (`mining.js` / `dungeons.js`), and projectiles (`projectiles.js`) evaluate one shared pipeline.
- Add distinct 3D weapon-class meshes and 3D `Helmet` / `Boots` meshes in `player.js`, driven by `syncEquippedVisuals` in `crafting.js` and `syncPlayerArmorVisuals` in `v7Hardcore.js`.
- Add `Runeforge` as a dedicated workstation in `workstations.js` and extend the existing `'inventory'` modal (`I` / `Tab`, `.inv-armor-strip`) rather than the hidden `#satchel-drawer`.

---

## 5. System Specifications

### A. Professions System (`src/systems/professions.js` + `hud.js` / `index.html`)

#### Slot & Unlock Model
- Player has `professions` state:
  - `unlocked`: array of unlocked profession IDs.
  - `slots`: `{ combat: [null, null], support: [null, null], auxiliary: null }` (max 5 base slots: `2 Combat + 2 Support + 1 Auxiliary`).
  - `fused`: array of active fused Hidden/Unique entries `{ id, consumedSlots: [{ category, index, previousId }] }`.
- **Condition Tracking (`player.profStats`):** Increment counters at real gameplay events:
  - `killsSword`, `killsDagger`, `killsAxe`, `killsMace`, `killsSpear`, `killsHalberd`, `killsRanged`, `killsDungeon`, `parries`, `blocks`, `stealthCrits`, `bleedsApplied`
  - `ingotsSmelted`, `gearForged`, `infusionsDone`, `oresMined`, `treesChopped`, `herbsGathered`, `mealsCooked`, `wolfBonded`, `healingUsed`
  - `distanceTraveled`, `biomesVisited`, `waystonesAttuned`, `chestsLooted`, `daysSurvived`, `fishCaught`
- Whenever a counter increments, evaluate locked base professions; on unlock, show a toast (`Profession Unlocked: <Name> — Press J to equip`).
- **Out-of-Combat Switching:** Swapping or fusing/unfusing requires no hostile animal (`aggroTimer > 0`) or active dungeon enemy within `10m` and `>= 4s` since last damage taken.

#### The 20 Base Professions (8 Combat, 8 Support, 4 Auxiliary)

| # | ID | Name | Category | Unlock Condition | Gameplay Effect |
|---|---|---|---|---|---|
| 1 | `swordsman` | **Swordsman** | Combat | 6 kills with Swords | +18% Sword damage, +15% Parry counter window |
| 2 | `cutthroat` | **Cutthroat** | Combat | 5 stealth crits or Dagger kills | +25% Dagger/Stealth crit damage, +35% Bleed duration |
| 3 | `shieldbearer` | **Shieldbearer** | Combat | 8 Shield blocks or 3 Parries | +20% Shield block stamina efficiency, +10% Armor mitigation |
| 4 | `berserker` | **Berserker** | Combat | 6 kills with Battleaxes | +20% Battleaxe damage & cleave, +12% melee damage below 50% HP |
| 5 | `crusher` | **Ironbreaker** | Combat | 6 kills with Maces/Warhammers | +25% Stagger duration & +20% Armor-Pierce vs plated/boss foes |
| 6 | `lancer` | **Pikeman** | Combat | 8 kills with Spears or Halberds | +0.6m Spear/Halberd reach, +20% Knockback |
| 7 | `marksman` | **Marksman** | Combat | 8 Bow/Crossbow kills | +20% Arrow/Bolt velocity & damage, -20% bow draw / reload time |
| 8 | `skirmisher` | **Skirmisher** | Combat | 15 dodge rolls + 5 kills | -25% Dodge stamina cost, +15% move speed for 2s after dodge |
| 9 | `blacksmith` | **Blacksmith** | Support | Smelt 10 ingots + forge 3 Anvil items | +25% Forged tool/weapon/armor max durability; +12% damage/defense on gear >80% durability *(Call: replaces "free repair" since Anvil repair is already free)* |
| 10 | `armorer` | **Armorer** | Support | Craft 2 Armor/Shield pieces | +10% total Armor defense, +25% Shield durability |
| 11 | `runecrafter` | **Runecrafter** | Support | Perform 2 Runeforge infusions | +30% Runeforge elemental effect strength & duration |
| 12 | `miner` | **Deep Miner** | Support | Mine 40 stone/ore blocks | +20% Mining speed, 20% chance for +1 bonus ore nugget |
| 13 | `woodsman` | **Forester** | Support | Chop 15 trees | +35% Tree chop speed, +1 bonus Stick/Log chance |
| 14 | `herbalist` | **Herbalist** | Support | Gather 12 Yarrow/Berries + craft 3 Poultices/Teas | +30% Poultice/Tea healing; 50% shorter Bleed, Sickness & Infection durations *(Call)* |
| 15 | `provisioner` | **Provisioner** | Support | Cook 8 meals at Campfire/Furnace | +25% Hunger/Hydration restored from cooked food, -30% meat spoilage |
| 16 | `beastmaster` | **Beastmaster** | Support | Tame a Wolf Companion | +40% Tamed Wolf HP & attack damage, passive stamina regen near wolf |
| 17 | `pathfinder` | **Pathfinder** | Auxiliary | Travel 1,500m | +10% base walk/sprint speed, -20% sprint stamina drain |
| 18 | `cartographer` | **Cartographer** | Auxiliary | Visit 5 Biomes & attune 2 Waystones | +35% map reveal radius, +40% Propick scan range, +15% stamina regen while moving *(Call: keeps Waystones free)* |
| 19 | `scavenger` | **Scavenger** | Auxiliary | Butcher 10 carcasses or loot 4 Landmarks/Chests | +1 bonus Meat/Hide/Ore drop from carcasses & chests |
| 20 | `warden_survivor` | **Frostwarden** | Auxiliary | Survive 4 Days or endure cold below 35.8°C | +4°C passive warmth, -30% wetness/hypothermia drain |

#### Hidden / Unique Combo Professions (Fuse / Replace)
- **User-Confirmed Rule:** `Fuse & Equip` works **anytime both required base professions are unlocked** (plus any extra milestone), **automatically replacing/evicting** whatever currently occupies the required base slot categories (`consumedSlots`) and locking those slots under the fused Unique profession card.
- **Effect Rule *(Designer Call)*:** The Unique profession's **Combined Unique Effect replaces** the two base passives with its stronger unified bonus (rather than stacking both base passives on top). Clicking **Unfuse** out of combat restores the slots so the player can switch freely.

| ID | Name | Required Combo | Extra Condition | Slots Fused | Combined Unique Effect |
|---|---|---|---|---|---|
| `runeblade` | **Runeblade** | `swordsman` + `runecrafter` | Infuse a Sword at Runeforge | 1 Combat + 1 Support | Sword strikes trigger an extra elemental burst (+40% infusion strength); +25% Sword damage & parry window |
| `juggernaut` | **Iron Juggernaut** | `shieldbearer` + `armorer` | Equip full Metal Armor + Shield | 1 Combat + 1 Support | +18% Damage Reduction, +30% Shield durability, Parries reflect 25 damage & heal +6 HP |
| `shadowstalker` | **Shadowstalker** | `cutthroat` + `pathfinder` | 5 crouch stealth kills | 1 Combat + 1 Aux | +35% Crouch move speed, Stealth crits deal 2.4× & apply severe Bleed, -25% dodge cost |
| `siegebreaker` | **Siegebreaker** | `crusher` + `blacksmith` | Defeat 1 Ruin Sentinel or Warden | 1 Combat + 1 Support | Mace/Hammer & Halberd hits pierce 50% enemy plating, +50% Stagger duration, +30% gear durability |
| `witchhunter` | **Silver Vanguard** | `marksman` + `herbalist` | Defeat 5 Cave Stalkers/Sentinels | 1 Combat + 1 Support | Ranged & Silver-infused attacks deal +35% vs Dungeon foes, +30% healing & cures Bleed/Infection on kill |
| `archon_warden` | **Aethelgard Warden** | `berserker` + `warden_survivor` | Defeat Ancient Warden Boss | 1 Combat + 1 Aux | +25 Max HP, Cold & Burn immunity, below 40% HP gain +30% melee damage & +4 HP on hit |

---

### B. Medieval Weapons, Materials, Enemy Plating & Unified Combat (`constants.js`, `combatEffects.js`, `player.js`, `interaction.js`, `mining.js`, `dungeons.js`, `wildlife.js`, `projectiles.js`)

#### Weapon Damage & Enemy Defense Calibration *(Designer Call)*
To match Aethelgard's existing enemy HP pools (`Cave Stalker 75 HP`, `Ruin Sentinel 140 HP`, `Ancient Warden Boss 260 HP`, wildlife `25–150 HP`):
- **Enemy Defense/Plating:**
  - `Ruin Sentinel`: `defense: 0.30` (30% stone-metal plating)
  - `Ancient Warden Boss`: `defense: 0.45` (`0.55` in Phase 2)
  - Heavy hide wildlife (`bear`, `polar_bear`, `grizzly`, `boar`, `bison`, `buffalo`, `rhino`, `walrus`): `defense: 0.15`
  - Unarmored wildlife & `Cave Stalker`: `defense: 0`
- **`armorPierce` Math:** `effectiveDefense = enemyDefense * Math.max(0, 1 - armorPierce)`. Strictly negates plating/hide defense (does not deal bonus damage to unarmored targets).

#### Weapon Classes & Archetypes (Base Damage Range: `18–62`)
Each melee weapon defines `{ weaponClass, tier, damage, reach, cooldown, cleaveArc, staggerPower, armorPierce, critMult, innateBleed, maxDurability, iconKey, handColor }`:
- **Dagger (`dagger`):** Fast (`cooldown: 0.20s`), reach `2.4m`, damage `18–40`, crouch/stealth crit `2.4×`, `45%` Bleed chance.
- **Sword (`sword`):** Balanced (`cooldown: 0.28s`), reach `2.9m`, damage `24–52`, `cleaveArc: 1.1 rad` (up to 2 targets in front), `+25%` damage vs staggered enemies.
- **Battleaxe (`battleaxe`):** Heavy (`cooldown: 0.42s`), reach `2.9m`, damage `28–60`, `cleaveArc: 1.4 rad`, `55%` Bleed chance, chops trees at `2.5×` speed.
- **Warhammer / Mace (`mace`):** Crushing (`cooldown: 0.40s`), reach `2.8m`, damage `25–54`, heavy `staggerPower` (`0.75–1.35s`), `armorPierce: 0.35–0.55`.
- **Halberd (`halberd`):** Polearm (`cooldown: 0.44s`), longest reach `3.8m`, damage `34–62`, wide sweep + `1.4m` knockback.
- **Crossbow (`crossbow`) + Crossbow Bolts (`bolt`) *(Designer Call)*:**
  - **Input & Shield Rule:** Single **Right-Click** fires immediately with a **`~1.2s` reload cooldown** (shown on the reticle ring); treated as **two-handed while held** in main hand (switching to another slot keeps Off-Hand Shield active on `F` / Right-Click).
  - **Ammo:** 1 shared `Crossbow Bolts` item (`bolt`, craftable at Crafting Table / Anvil from Metal + Sticks) to keep inventory clean alongside `Flint Arrows`. Fires flat-trajectory, high-speed bolts (`damage 42–58` by tier, `armorPierce: 0.45`).

#### Material Tiers for Weapons (Crafted at Table / Anvil)
- **Tier 1 — Flint (`flint_*`):** `dagger`, `sword`, `mace` (Table, `damage 18–25`, durability `45–60`).
- **Tier 2 — Copper (`copper_*`):** `dagger`, `sword`, `battleaxe`, `mace` (Table, `damage 23–34`, durability `95–125`).
- **Tier 3 — Bronze (`bronze_*`) & Obsidian (`obsidian_*`):**
  - Bronze (`dagger`, `sword`, `battleaxe`, `mace`, `halberd`, `crossbow` at Anvil/Table, `damage 30–46`, durability `140–185`, bonus stagger).
  - Obsidian (`obsidian_dagger`, `obsidian_sword`, `obsidian_battleaxe` at Table, `damage 32–44`, durability `105–125`, high crit + strong Bleed).
- **Tier 4 — Iron (`iron_*`):** `dagger`, `sword`, `battleaxe`, `mace`, `halberd`, `crossbow` (Anvil, `damage 35–54`, durability `220–280`).
- **Tier 5 — Steel (`steel_*`):** `dagger`, `sword`, `battleaxe`, `mace`, `halberd`, `crossbow` (Anvil, `damage 40–62`, durability `340–440`).

*(Existing `spear` tiers, `bow`, `recurve_bow`, `arrow`, and `axe` keep their stats and gain `weaponClass` metadata.)*

#### Unified Combat & Status Effects (`src/systems/combatEffects.js`)
- Replace split melee checks in `interaction.js` and `mining.js` with `resolveMeleeStrike(player, primaryTarget, world, engine, particles, callbacks)`.
- Add `staggerTimer` support to `wildlife.js` animals (`updateWildlifeAI` skips movement/attack while `staggerTimer > 0`) so Maces, Parries, and Bronze Set stun both beasts and dungeon foes consistently.
- **Status Effects on Enemies (`animal.effects` / `dungeonEnemy.effects`):**
  - `bleed`: `{ timer, dps }` — ticks every `0.75s` with crimson particles.
  - `burn` *(Sulfur infusion)*: `{ timer, dps }` — ticks every `0.65s` with flame motes.
  - `chill` *(Geode Crystal infusion)*: `{ timer, slowPct: 0.40 }` — slows enemy movement & windup speed by `40%`.
  - `bane` *(Silver infusion)*: `+35%` damage vs `Cave Stalker`, `Ruin Sentinel`, `Ancient Warden Boss` + `+4 HP` heal on hit.
  - `vigor` *(Electrum/Gold infusion)*: `+10 Stamina` on hit + `+15%` crit chance.
- **3D Weapon Meshes (`player.js` + `crafting.js`):** Add `daggerMesh`, `swordMesh`, `battleaxeMesh`, `maceMesh`, `halberdMesh`, `crossbowMesh` (3rd-person `armR` and 1st-person `fpRightArm`) with material tinting and subtle emissive glow when infused.

---

### C. Multi-Slot Armor & Shields (`constants.js`, `v7Hardcore.js`, `player.js`, `workstations.js`, `persistence.js`)

#### Equipped Storage & Durability *(User-Confirmed + Migration Call)*
- Equipped `Helmet`, `Chest`, and `Boots` are stored **outside `player.inventory`** as full item objects `{ id, count: 1, durability, infusion }` on `player.equippedHelmet`, `player.equippedChest`, and `player.equippedBoots` (matching `player.offhand`), with `player.equippedCloak` kept cleanly.
- **v8 Migration:** If a loaded v8 save has `equippedChest: 'iron_armor'` as a string ID, extract 1 matching item from `saved.player.inventory` into `{ id: 'iron_armor', count: 1, durability: maxDurability, infusion: null }` (and clear legacy string reference).
- **Armor Durability:** All Helmets, Chestplates, and Boots have `maxDurability` (`Hide: 90–120`, `Copper: 130–160`, `Bronze: 180–220`, `Obsidian: 150–180`, `Iron: 250–300`, `Steel: 380–450`), lose `1` durability per incoming hit, warn when dull/damaged, and are repairable at the `Bronze Anvil` or with `Fine Whetstone`.

#### Armor Pieces, Effects & Set Bonuses
- **Material Sets (`Hide`, `Copper`, `Bronze`, `Obsidian`, `Iron`, `Steel`):**
  - **Helmets (`*_helmet`):** Mitigation `6%–18%` + perks (`Obsidian`: +10% stealth crit; `Steel`: +25% stagger/fracture resist).
  - **Chestplates (`*_armor`):** Mitigation `18%–60%` + warmth (`Hide +6°C`, `Copper +3°C`, `Bronze +2°C`, `Obsidian +2°C`, `Iron +1°C`, `Steel +2°C`).
  - **Boots / Greaves (`*_boots`):** Mitigation `6%–16%` + mobility perks (`Hide`: +8% move speed; `Copper/Bronze`: -25% fall damage; `Obsidian`: +10% dodge distance; `Iron/Steel`: -50% fall fracture risk & knockback resist).
  - **Matching 3-Piece Set Bonus:**
    - `Hide Set`: +15% Stamina regen & +4°C extra warmth.
    - `Copper Set`: +12% Mining & gathering speed.
    - `Bronze Set`: +20% Shield block efficiency & +15% Stagger dealt.
    - `Obsidian Set`: +20% Crit damage & attackers suffer minor Bleed (Thorns).
    - `Iron Set`: +8% extra damage reduction & Bleed resistance.
    - `Steel Set`: +12% extra damage reduction & +25% Parry counter damage.
  - **Shields:** Existing `wood_shield`, `iron_shield` + new `bronze_shield`, `obsidian_shield`, `steel_shield`.
- **Total Mitigation Cap:** Sum of Helmet + Chest + Boots + Set/Profession/Silver-Rune mitigation capped at **`82%`**.
- **3D Visuals & UI (`player.js`, `workstations.js`):**
  - Add `helmetMeshes` on `headGroup` and `bootMeshes` on `legL`/`legR`, plus new shield meshes on `armL`/`fpLeftArm`.
  - Extend `workstations.js` `'inventory'` modal (`Character & Inventory`, `.inv-armor-strip`) with **Helmet**, **Chest**, **Boots**, **Cloak**, and **Off-Hand** interactive equip/unequip slots directly linked to the 3D paperdoll preview.

---

### D. Runeforge / Infusion Workstation (`workstations.js`, `homestead.js` / `structures.js`, `constants.js`)

- **Structure & Recipe:** `runeforge` (**Runeforge Altar**), crafted at `Crafting Table` or `Bronze Anvil` (`stone_bricks: 6`, `bronze_ingot: 2`, `crystal_shard: 2`, `charcoal: 2`), placed with `R`, opened with `E` (`stationType = 'runeforge'`). Built as a carved basalt altar with glowing rune channels and a subtle cyan/amber `PointLight`.
- **Workstation UI (`workstations.js`):** `.ws-theme-runeforge` with 2 input slots (**Target Weapon/Armor/Shield** + **Catalyst**), a live **Effect Preview**, and an **Infuse** button (replaces any prior infusion cleanly).
- **Catalyst Effects & Defensive Stacking Cap *(Designer Call)*:**
  - Matching defensive runes across `Helmet + Chest + Boots + Shield` **cap at 2 active instances** (2nd matching rune grants **50%** bonus; 3rd/4th do not stack further) so multi-slot armor cannot reach extreme speed/immunity breakpoints:
  - **Sulfur (`sulfur` ×2, Ember Rune):** Weapons apply **Burn** (`8–14 dps`, `4s`); Armor/Shields grant **+35% Cold resistance** (`52.5%` at 2 runes) & reflect minor Burn on melee hits.
  - **Geode Crystal (`crystal_shard` ×2, Frost Rune):** Weapons apply **Chill** (`40%` slow, `4s`) + `+10%` reach/velocity; Armor/Shields grant **+12% Move/Dodge speed** (`18%` at 2 runes) & chill attackers.
  - **Silver (`silver_ingot` ×1, Lunar Rune):** Weapons deal **+35% vs Dungeon/Cave foes** + `+4 HP` on hit; Armor/Shields reduce Dungeon/Cave damage by **16%** (`24%` at 2 runes, inside the `82%` cap) & speed up Bleed recovery.
  - **Gold / Electrum (`gold_ingot` ×1, Solar Rune):** Weapons restore **+10 Stamina** on hit + `+15%` crit chance; Armor/Shields grant **+20% Stamina regen** (`30%` at 2 runes) & `+3°C` warmth.

---

### E. Persistence & Load Order (`src/systems/persistence.js` & `index.html`)

- Save schema bumped to `version: 9` (`aethelgard_expedition_v9` with automatic fallback & migration from `aethelgard_expedition_v8`).
- Persist `equippedHelmet`, `equippedChest`, `equippedBoots`, `equippedCloak`, `offhand`, `professions`, `profStats`, and item `durability` + `infusion` properties.
- `index.html` script order loads `src/systems/combatEffects.js` and `src/systems/professions.js` before `interaction.js`, `mining.js`, `workstations.js`, `hud.js`, and `main.js`.

---

## 6. Left to the Builder

- Exact CSS styles in `styles/main.css` matching the existing obsidian-slate & gold-parchment theme for the Professions (`J`) window, expanded `.inv-armor-strip` (`I`), and Runeforge (`E`) modal.
- Exact SVG icon path art in `SVG_ICONS` for all new weapons, bolts, armor pieces, shields, and infusion badges.
- Exact Web Audio synth pitches/envelopes in `audio.js` for slashes, heavy mace impacts, crossbow snaps, Runeforge chime, and profession unlocks.
- Exact 3D box/cylinder proportions in `player.js` and `structures.js` matching the existing avatar scale and zero-clipping offsets.
