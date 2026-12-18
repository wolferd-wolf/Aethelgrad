import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ctx = {
    window: { AE: {} },
    THREE: { Vector3: class {}, Color: class { constructor(c) { this.c = c; } }, MathUtils: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)) } },
    console,
    Math
};
ctx.window.window = ctx.window;
vm.createContext(ctx);

// Load constants & v7Hardcore into VM
const constantsCode = fs.readFileSync('src/config/constants.js', 'utf8');
const v7Code = fs.readFileSync('src/systems/v7Hardcore.js', 'utf8');
vm.runInContext(constantsCode, ctx);
vm.runInContext(v7Code, ctx);

const { getItemWeight, computeCarryWeight, getEncumbranceState } = ctx.window.AE;
assert.equal(typeof getItemWeight, 'function', 'getItemWeight exported');
assert.equal(typeof computeCarryWeight, 'function', 'computeCarryWeight exported');
assert.equal(typeof getEncumbranceState, 'function', 'getEncumbranceState exported');

// 1. Light pack
const lightPlayer = {
    inventory: [
        { id: 'berries', count: 10 },
        { id: 'arrow', count: 60 }
    ],
    buffs: {}
};
const light = getEncumbranceState(lightPlayer);
assert.equal(light.tier, 'light');
assert.equal(light.moveMult, 1.0);
assert.equal(light.canSprint, true);
assert.equal(light.armorSinkOffset, 0);

// 2. Burdened pack (~36 kg / 45 kg = 0.80)
const burdenedPlayer = {
    inventory: [{ id: 'iron_ore', count: 60 }], // 20 * 1.8 = 36 kg
    buffs: {}
};
const burdened = getEncumbranceState(burdenedPlayer);
assert.equal(burdened.tier, 'burdened');
assert.ok(burdened.moveMult < 1.0 && burdened.moveMult > 0.78);
assert.equal(burdened.canSprint, true);
assert.ok(burdened.buoyancyOffset < 0);

// 3. Overencumbered pack (~50.4 kg / 45 kg)
const overPlayer = {
    inventory: [{ id: 'iron_ore', count: 80 }], // 50.4 kg
    buffs: {}
};
const over = getEncumbranceState(overPlayer);
assert.equal(over.tier, 'overencumbered');
assert.equal(over.canSprint, false);
assert.ok(over.moveMult < 0.6);
assert.ok(over.fallDamageMult > 1.2);

// 4. Crushed pack (>= 1.30x)
const crushedPlayer = {
    inventory: [{ id: 'gold_ore', count: 85 }], // 72 kg
    buffs: {}
};
const crushed = getEncumbranceState(crushedPlayer);
assert.equal(crushed.tier, 'crushed');
assert.equal(crushed.canJump, false);
assert.equal(crushed.canDodge, false);

// 5. Worn metal armor contributes 60% weight + swim sink offset
const armoredPlayer = {
    inventory: [],
    equippedChest: { id: 'steel_armor', count: 1 },
    equippedCloak: 'cloak',
    buffs: { vigor: 10 } // +4 cloak + 8 vigor = 155 kg max
};
const armored = getEncumbranceState(armoredPlayer);
assert.equal(armored.maxKg, 155);
assert.ok(armored.wornMetalKg > 0);
assert.ok(armored.armorSinkOffset < 0);

console.log('Weight & Encumbrance tests PASSED');
