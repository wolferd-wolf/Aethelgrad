import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const sb = {
    window: { AE: {} },
    THREE: {
        Color: class { constructor(h=0){this.h=h;} clone(){return this;} lerp(){return this;} },
        Vector3: class { constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;} clone(){return new this.constructor(this.x,this.y,this.z);} distanceTo(o){return Math.hypot(this.x-o.x,this.y-o.y,this.z-o.z);} },
        MathUtils: { clamp: (v,a,b)=>Math.max(a,Math.min(b,v)), lerp: (a,b,t)=>a+(b-a)*t }
    },
    console, Math, Date, Set, Map, Array, Object, Number, String, Boolean, JSON
};
sb.globalThis = sb;
vm.createContext(sb);
const load = (p) => vm.runInContext(fs.readFileSync(p, 'utf8'), sb, { filename: p });
load('src/engine/noise.js');
load('src/config/constants.js');
load('src/world/voxels.js');
load('src/world/terrain.js');
load('src/systems/v7Hardcore.js');

const AE = sb.window.AE;

// 1. Weight capacity upgraded to 125 kg base
{
    const w = AE.computeCarryWeight({ inventory: [{ id: 'oak_log', count: 20 }] });
    assert.equal(w.maxKg, 125, 'Base carry capacity must be 125 kg');
    const enc = AE.getEncumbranceState({ inventory: [{ id: 'oak_log', count: 20 }] });
    assert.equal(enc.tier, 'light', 'Carrying 20 logs should no longer slow down the player immediately');
    console.log('1. Carry Weight Capacity (125 kg base) PASSED');
}

// 2. Zero missing ITEMS or SVG_ICONS across ALL recipes and items!
{
    const { ITEMS, RECIPES, SVG_ICONS } = AE;
    const missingItems = [];
    const missingIcons = [];
    for (const r of RECIPES) {
        const out = r.output && r.output.item;
        if (out && !ITEMS[out]) missingItems.push(`${r.id}->${out}`);
        if (r.iconKey && !SVG_ICONS[r.iconKey]) missingIcons.push(`recipe:${r.id}->${r.iconKey}`);
    }
    for (const [id, def] of Object.entries(ITEMS)) {
        if (def.iconKey && !SVG_ICONS[def.iconKey]) missingIcons.push(`item:${id}->${def.iconKey}`);
    }
    assert.equal(missingItems.length, 0, `Missing ITEMS found: ${missingItems.join(', ')}`);
    assert.equal(missingIcons.length, 0, `Missing SVG_ICONS found: ${missingIcons.join(', ')}`);
    assert.equal(ITEMS.storage_chest.placeStructure, 'storage_chest');
    assert.equal(ITEMS.wooden_door.placeStructure, 'wooden_door');
    assert.equal(ITEMS.timber_raft.placeStructure, 'timber_raft');
    console.log('2. Zero Missing ITEMS / SVG_ICONS & Placeable Chest/Structures PASSED');
}

// 3. Surface RED_CLAY & BLUE_CLAY actually spawn in the world!
{
    let redCount = 0, blueCount = 0;
    for (let x = -400; x <= 400; x += 8) {
        for (let z = -400; z <= 400; z += 8) {
            const col = AE.sampleColumnInfo(x, z, 0);
            if (col.surfaceBlock === AE.BLOCK.RED_CLAY) redCount++;
            if (col.surfaceBlock === AE.BLOCK.BLUE_CLAY) blueCount++;
        }
    }
    assert.ok(redCount > 0, `Surface RED_CLAY must spawn (found ${redCount})`);
    assert.ok(blueCount > 0, `Surface BLUE_CLAY must spawn (found ${blueCount})`);
    console.log(`3. Surface Clay Spawning PASSED (found ${redCount} Red Clay & ${blueCount} Blue Clay sample deposits!)`);
}

console.log('ALL v10.8 Upgrade Verification tests PASSED');
