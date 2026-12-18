// Module: src/world/structures.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v2.0 — World Structure Architect
// Terrain-Adaptive POIs, Deployable Camp & Metallurgy Structures, Clean Disposal
// ============================================================================

const _motePos = new THREE.Vector3();

function disposeObject3D(root) {
    if (!root) return;
    const geometries = new Set();
    const materials = new Set();
    root.traverse(child => {
        if (child.isMesh || child.isLine || child.isPoints) {
            if (child.geometry) geometries.add(child.geometry);
            if (child.material) {
                if (Array.isArray(child.material)) {
                    for (let i = 0; i < child.material.length; i++) {
                        if (child.material[i]) materials.add(child.material[i]);
                    }
                } else {
                    materials.add(child.material);
                }
            }
        }
    });
    geometries.forEach(g => g.dispose());
    materials.forEach(m => m.dispose());
}

// ----------------------------------------------------------------------------
// Shared Architectural Helpers
// ----------------------------------------------------------------------------

function addRectFoundationPlinth(group, width, depth, mat, skirtMat) {
    // Deep foundation plinth spanning y = -4.0 up to y = 0.0 so structures never float on slopes
    const main = new THREE.Mesh(new THREE.BoxGeometry(width, 4.0, depth), mat);
    main.position.y = -2.0;
    main.receiveShadow = true;
    main.castShadow = true;
    group.add(main);

    // Slightly battered lower earth/stone footing for grounded silhouette on steep ridges
    const footing = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.55, 2.6, depth + 0.55),
        skirtMat || mat
    );
    footing.position.y = -2.7;
    footing.receiveShadow = true;
    group.add(footing);
}

function addRadialFoundationPlinth(group, radius, segments, mat, skirtMat) {
    // Deep radial stone/earth plinth spanning y = -4.0 up to y = 0.0
    const main = new THREE.Mesh(
        new THREE.BoxGeometry((Math.max(radius, radius + 0.35) * 1.72), 4.0, (Math.max(radius, radius + 0.35) * 1.72)),
        mat
    );
    main.position.y = -2.0;
    main.receiveShadow = true;
    main.castShadow = true;
    group.add(main);

    const collar = new THREE.Mesh(
        new THREE.BoxGeometry((Math.max(radius + 0.14, radius + 0.5) * 1.72), 2.5, (Math.max(radius + 0.14, radius + 0.5) * 1.72)),
        skirtMat || mat
    );
    collar.position.y = -2.75;
    collar.receiveShadow = true;
    group.add(collar);
}

function buildSupplyCrate(textures) {
    const tex = textures || {};
    const crateGroup = new THREE.Group();
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x7c532e, map: (window.AE.MT ? window.AE.MT.woodTex(0x7c5432, 'plank') : tex.bark) });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0x52351c, map: (window.AE.MT ? window.AE.MT.woodTex(0x7c5432, 'plank') : tex.bark) });
    const ironMat = new THREE.MeshLambertMaterial({ color: 0x3b424d });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.68), woodMat);
    body.position.y = 0.28;
    body.castShadow = true;
    body.receiveShadow = true;
    crateGroup.add(body);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.08, 0.74), trimMat);
    lid.position.y = 0.58;
    lid.castShadow = true;
    crateGroup.add(lid);

    // Corner bracing rails
    for (let sx = -1; sx <= 1; sx += 2) {
        for (let sz = -1; sz <= 1; sz += 2) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.08), trimMat);
            post.position.set(sx * 0.32, 0.29, sz * 0.32);
            crateGroup.add(post);
        }
    }

    // Iron straps and front clasp
    const strapA = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.08), ironMat);
    strapA.position.set(0, 0.61, 0.20);
    const strapB = strapA.clone();
    strapB.position.z = -0.20;
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.05), ironMat);
    clasp.position.set(0, 0.48, 0.35);
    crateGroup.add(strapA, strapB, clasp);

    return crateGroup;
}

function buildHangingLantern(x, y, z, colorHex, lightIntensity, lightDistance) {
    const lanternGroup = new THREE.Group();
    lanternGroup.position.set(x, y, z);

    const ironMat = new THREE.MeshLambertMaterial({ color: 0x2c323b });
    const glowMat = new THREE.MeshBasicMaterial({ color: colorHex || 0xffb347 });

    const chain = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.04), ironMat);
    chain.position.y = 0.18;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.24), ironMat);
    cap.position.y = 0.04;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.22), ironMat);
    base.position.y = -0.24;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.24, 0.15), glowMat);
    glass.position.y = -0.10;

    lanternGroup.add(chain, cap, base, glass);

    for (let sx = -1; sx <= 1; sx += 2) {
        for (let sz = -1; sz <= 1; sz += 2) {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.24, 0.025), ironMat);
            bar.position.set(sx * 0.09, -0.10, sz * 0.09);
            lanternGroup.add(bar);
        }
    }

    const light = new THREE.PointLight(colorHex || 0xffa03a, lightIntensity || 1.35, lightDistance || 11);
    light.position.set(0, -0.12, 0);
    lanternGroup.add(light);

    return { lanternGroup, light, glowMat };
}

// ----------------------------------------------------------------------------
// Open-World Biome-Specific POI Spawner
// ----------------------------------------------------------------------------

function spawnPOIMesh(poi, engine) {
    const group = new THREE.Group();
    const tex = engine.textures;
    const baseY = poi.height;
    group.position.set(poi.wx, baseY, poi.wz);

    // The 7 architectural POIs are now REAL EXPLORABLE VOXEL STRUCTURES stamped into chunk.voxels!
    // Here we only place their lightweight interactive interior fixtures (Waystone Crystal / Supply Crate / Lantern)
    // so players can walk inside, climb stairs, and mine/remodel every block freely.
    if (poi.type === 'waystone') {
        const MT = window.AE && window.AE.MT;
        const runeCol = poi.discovered ? 0x56c2f0 : 0x4ca8d8;
        const runeMat = new THREE.MeshPhongMaterial({ color: runeCol, emissive: runeCol, emissiveIntensity: 0.65, shininess: 110 });
        const stoneMat = MT ? MT.mat('stone', 0x646c78, { accent: 0x56c2f0, style: 'runestone' }) : new THREE.MeshLambertMaterial({ color: 0x646b75 });
        const darkStone = MT ? MT.mat('stone', 0x3d4450, { style: 'basalt' }) : new THREE.MeshLambertMaterial({ color: 0x3d4450 });
        const bronzeMat = MT ? MT.mat('metal', 0xc9943e, { style: 'brass', shininess: 85 }) : new THREE.MeshPhongMaterial({ color: 0xc9943e });
        const base = new THREE.Mesh(MT ? MT.boxGeo(1.18, 0.26, 1.18, 1.8) : new THREE.BoxGeometry(1.18, 0.26, 1.18), darkStone);
        base.position.y = 0.13; base.castShadow = true; base.receiveShadow = true;
        const plinth = new THREE.Mesh(MT ? MT.boxGeo(0.86, 0.88, 0.86, 1.8) : new THREE.BoxGeometry(0.86, 0.88, 0.86), stoneMat);
        plinth.position.y = 0.70; plinth.castShadow = true; plinth.receiveShadow = true;
        const cap = new THREE.Mesh(MT ? MT.boxGeo(0.98, 0.14, 0.98, 1.8) : new THREE.BoxGeometry(0.98, 0.14, 0.98), bronzeMat);
        cap.position.y = 1.18; cap.castShadow = true;
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
            const pil = new THREE.Mesh(MT ? MT.boxGeo(0.16, 1.38, 0.16, 1.8) : new THREE.BoxGeometry(0.16, 1.38, 0.16), darkStone);
            pil.position.set(sx * 0.42, 0.78, sz * 0.42); pil.castShadow = true;
            group.add(pil);
        }
        const crystal = new THREE.Mesh(new THREE.BoxGeometry(((0.32) * 1.72), ((0.32) * 1.72), ((0.32) * 1.72)), runeMat);
        crystal.scale.set(0.85, 1.45, 0.85);
        crystal.position.y = 1.85;
        const light = new THREE.PointLight(0x56c2f0, poi.discovered ? 1.8 : 0.55, 11.0, 1.5);
        light.position.y = 1.95;
        group.add(base, plinth, cap, crystal, light);
        poi.visuals = { runeMat, light, crystal };
    } else if (poi.type === 'ruin' || poi.type === 'watchtower' || poi.type === 'desert_shrine' ||
               poi.type === 'jungle_temple' || poi.type === 'mineshaft' || poi.type === 'nomad_camp') {
        const crate = buildSupplyCrate(tex);
        // Place crate cleanly inside the hollow interior floor of the block-built voxel structure
        const crateY = poi.type === 'desert_shrine' ? 1.0 : (poi.type === 'jungle_temple' ? 0.0 : 0.0);
        crate.position.set(0, crateY, 0);
        crate.visible = !poi.looted;
        const lanternLight = new THREE.PointLight(0xffa64d, 0.82, 8.5, 1.8);
        lanternLight.position.set(0, crateY + 2.1, 0);
        const lanternMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.22, 0.28, 0.22),
            new THREE.MeshBasicMaterial({ color: 0xffc86b })
        );
        lanternMesh.position.set(0, crateY + 2.1, 0);
        group.add(crate, lanternLight, lanternMesh);
        poi.visuals = { crate, lanternLight };
    } else if (poi.type === 'thermal_spring') {
        // Ancient Thermal Bath Ruin: terraced mossy stone basin, glowing turquoise pool, carved benches, broken aqueduct spout
        const plinthMat = new THREE.MeshLambertMaterial({ color: 0x4b535e, map: (window.AE.MT ? window.AE.MT.stoneTex(0x727880, null, 'cobble') : tex.terrain) });
        const stoneMat = new THREE.MeshLambertMaterial({ color: 0x626b75, map: (window.AE.MT ? window.AE.MT.stoneTex(0x7a828c, 0x62d4e8, 'runestone') : tex.carvedStone) });
        const darkStoneMat = new THREE.MeshLambertMaterial({ color: 0x4b525c, map: (window.AE.MT ? window.AE.MT.stoneTex(0x7a828c, 0x62d4e8, 'runestone') : tex.carvedStone) });
        const mossMat = new THREE.MeshLambertMaterial({ color: 0x466d42, map: tex.foliage });
        const poolMat = new THREE.MeshPhongMaterial({
            color: 0x4cc9d8,
            map: tex.water,
            emissive: 0x165e73,
            emissiveIntensity: 0.52,
            shininess: 95,
            transparent: true,
            opacity: 0.88
        });

        addRadialFoundationPlinth(group, 3.45, 10, plinthMat, darkStoneMat);

        // Terraced mossy stone outer platform
        const terrace = new THREE.Mesh(new THREE.BoxGeometry((Math.max(3.35, 3.48) * 1.72), 0.24, (Math.max(3.35, 3.48) * 1.72)), darkStoneMat);
        terrace.position.y = 0.12;
        terrace.receiveShadow = true;
        group.add(terrace);

        // Steaming glowing turquoise pool
        const pool = new THREE.Mesh(new THREE.BoxGeometry((Math.max(1.85, 1.85) * 1.72), 0.26, (Math.max(1.85, 1.85) * 1.72)), poolMat);
        pool.position.y = 0.24;
        group.add(pool);

        // Carved mossy basin coping stones around the pool
        for (let i = 0; i < 10; i++) {
            const ang = (i / 10) * Math.PI * 2;
            const coping = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.40, 0.48), stoneMat);
            coping.position.set(Math.cos(ang) * 2.02, 0.34, Math.sin(ang) * 2.02);
            coping.rotation.y = -ang + Math.PI / 2;
            coping.castShadow = true;
            coping.receiveShadow = true;
            group.add(coping);

            if (i % 2 === 0) {
                const moss = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.44), mossMat);
                moss.position.set(Math.cos(ang) * 2.04, 0.56, Math.sin(ang) * 2.04);
                moss.rotation.y = -ang + Math.PI / 2;
                group.add(moss);
            }
        }

        // 2 carved stone bath benches on opposite sides of the terrace
        for (let b = -1; b <= 1; b += 2) {
            const benchGroup = new THREE.Group();
            benchGroup.position.set(b * 2.75, 0.24, 0.35);
            benchGroup.rotation.y = b > 0 ? -Math.PI / 2 : Math.PI / 2;
            const seat = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.14, 0.46), stoneMat);
            seat.position.y = 0.44;
            seat.castShadow = true;
            const legL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.38), darkStoneMat);
            legL.position.set(-0.46, 0.19, 0);
            const legR = legL.clone();
            legR.position.x = 0.46;
            benchGroup.add(seat, legL, legR);
            group.add(benchGroup);
        }

        // Broken stone aqueduct spout pouring warm water into the pool
        const aqPillar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.95, 0.76), stoneMat);
        aqPillar.position.set(0, 1.12, -2.55);
        aqPillar.castShadow = true;
        const aqCap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 0.92), darkStoneMat);
        aqCap.position.set(0, 2.15, -2.55);
        const aqSpout = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 1.45), stoneMat);
        aqSpout.position.set(0, 1.72, -1.92);
        aqSpout.castShadow = true;
        const waterStream = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.42, 0.22), poolMat);
        waterStream.position.set(0, 1.02, -1.24);
        group.add(aqPillar, aqCap, aqSpout, waterStream);

        const glow = new THREE.PointLight(0x52d1e0, 1.15, 9.5);
        glow.position.y = 0.85;
        group.add(glow);

        poi.visuals = { glow, poolMat };
    }

    group.traverse(c => { if (c.isMesh) c.userData = { type: 'poi', poi }; });
    engine.propsGroup.add(group);
    return group;
}

// ----------------------------------------------------------------------------
// Deployable Camp & Metallurgy Structures
// ----------------------------------------------------------------------------

function buildStructureMesh(type, wx, wz, height, textures) {
    const V7_PROPS = ['wall_sconce', 'weapon_rack', 'armor_stand', 'clay_crock', 'charcoal_pit', 'berry_planter', 'leather_bellows'];
    if (V7_PROPS.includes(type) && window.AE.buildV7PropMesh) {
        const built = window.AE.buildV7PropMesh(type, textures);
        if (built && built.group) {
            built.group.position.set(wx, height, wz);
            return { group: built.group, light: built.light || null, baitMesh: null, flameMesh: null };
        }
    }
    const group = new THREE.Group();
    group.position.set(wx, height, wz);
    const tex = textures || {};
    const meta = { light: null, baitMesh: null, flameMesh: null };

    const MT = window.AE && window.AE.MT;
    if (type === 'campfire') {
        const stoneMat = MT ? MT.mat('stone', 0x6b7280, { style: 'cobble' }) : new THREE.MeshLambertMaterial({ color: 0x6b7280 });
        const stoneDk  = MT ? MT.mat('stone', 0x4d5460, { style: 'basalt' }) : new THREE.MeshLambertMaterial({ color: 0x4d5460 });
        const ashMat   = MT ? MT.mat('stone', 0x262629, { style: 'basalt' }) : new THREE.MeshLambertMaterial({ color: 0x262629 });
        const logMat   = MT ? MT.mat('wood', 0x4f2c14, { style: 'charred' }) : new THREE.MeshLambertMaterial({ color: 0x451a03 });
        const poleMat  = MT ? MT.mat('wood', 0x6e4726, { style: 'timber' }) : new THREE.MeshLambertMaterial({ color: 0x6e4726 });
        const emberMat = new THREE.MeshBasicMaterial({ color: 0xff6a14 });

        const ashBed = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.36, 0.42) * 1.72), 0.06, (Math.max(0.36, 0.42) * 1.72)), ashMat);
        ashBed.position.y = 0.03; ashBed.receiveShadow = true;
        group.add(ashBed);

        // Ring of 9 rounded sculpted river boulders
        for (let i = 0; i < 9; i++) {
            const ang = (i / 9) * Math.PI * 2;
            const st = new THREE.Mesh(new THREE.BoxGeometry(((0.115 + (i % 2) * 0.018) * 1.72), ((0.115 + (i % 2) * 0.018) * 1.72), ((0.115 + (i % 2) * 0.018) * 1.72)), i % 2 === 0 ? stoneMat : stoneDk);
            st.scale.set(1.15, 0.72, 0.95);
            st.position.set(Math.cos(ang) * 0.41, 0.075, Math.sin(ang) * 0.41);
            st.rotation.set((i % 3) * 0.25, ang + 0.4, 0.15);
            st.castShadow = true; st.receiveShadow = true;
            group.add(st);
        }

        // Crossed cylindrical charred firewood logs & glowing coal mound
        for (let l = 0; l < 4; l++) {
            const ang = (l / 4) * Math.PI + 0.2;
            const log = new THREE.Mesh(MT ? MT.cylGeo(0.048, 0.056, 0.62, 8, 2.0) : new THREE.BoxGeometry((Math.max(0.048, 0.056) * 1.72), 0.62, (Math.max(0.048, 0.056) * 1.72)), logMat);
            log.position.set(Math.cos(ang) * 0.04, 0.095, Math.sin(ang) * 0.04);
            log.rotation.set(Math.PI * 0.46, ang, 0.18);
            log.castShadow = true;
            group.add(log);
        }
        for (let c = 0; c < 6; c++) {
            const ca = (c / 6) * Math.PI * 2;
            const coal = new THREE.Mesh(new THREE.BoxGeometry(((0.055) * 1.72), ((0.055) * 1.72), ((0.055) * 1.72)), emberMat);
            coal.position.set(Math.cos(ca) * 0.11, 0.09, Math.sin(ca) * 0.11);
            group.add(coal);
        }

        // Sculpted multi-tongue tapered flames
        const flameGroup = new THREE.Group();
        const fMain = new THREE.Mesh(new THREE.BoxGeometry(((0.13) * 1.55), 0.46, ((0.13) * 1.55)), new THREE.MeshBasicMaterial({ color: 0xff8c1a, transparent: true, opacity: 0.92 }));
        fMain.position.y = 0.28;
        const fCore = new THREE.Mesh(new THREE.BoxGeometry(((0.08) * 1.55), 0.34, ((0.08) * 1.55)), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
        fCore.position.y = 0.23;
        const fSide1 = new THREE.Mesh(new THREE.BoxGeometry(((0.085) * 1.55), 0.30, ((0.085) * 1.55)), new THREE.MeshBasicMaterial({ color: 0xea3818, transparent: true, opacity: 0.82 }));
        fSide1.position.set(0.09, 0.21, 0.05); fSide1.rotation.z = -0.22;
        const fSide2 = new THREE.Mesh(new THREE.BoxGeometry(((0.075) * 1.55), 0.26, ((0.075) * 1.55)), new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.84 }));
        fSide2.position.set(-0.08, 0.19, -0.06); fSide2.rotation.z = 0.20;
        flameGroup.add(fMain, fCore, fSide1, fSide2);

        // Rustic woodland tripod spit frame
        for (let p = 0; p < 3; p++) {
            const a = (p / 3) * Math.PI * 2 + 0.5;
            const pole = new THREE.Mesh(MT ? MT.cylGeo(0.022, 0.028, 1.05, 7, 2.0) : new THREE.BoxGeometry((Math.max(0.022, 0.028) * 1.72), 1.05, (Math.max(0.022, 0.028) * 1.72)), poleMat);
            pole.position.set(Math.cos(a) * 0.26, 0.46, Math.sin(a) * 0.26);
            pole.rotation.set(-Math.sin(a) * 0.34, 0, Math.cos(a) * 0.34);
            pole.castShadow = true;
            group.add(pole);
        }

        const light = new THREE.PointLight(0xff8424, 1.25, 10.5, 1.7);
        light.position.y = 0.85;
        group.add(flameGroup, light);
        meta.light = light;
        meta.flameMesh = flameGroup;

    } else if (type === 'shelter') {
        const poleMat = (MT ? MT.mat('wood', 0x4a3121, { style: 'timber' }) : new THREE.MeshLambertMaterial({ color: 0x4a3121 }));
        const thatchMat = (MT ? MT.mat('fabric', 0x8a6534, { style: 'straw' }) : new THREE.MeshLambertMaterial({ color: 0x78552b }));
        const boughMat = (MT ? MT.mat('foliage', 0x526b36, { style: 'needle' }) : new THREE.MeshLambertMaterial({ color: 0x526b36 }));
        const hideMat = (MT ? MT.mat('hide', 0x8f6b47, { style: 'leather' }) : new THREE.MeshLambertMaterial({ color: 0x8f6b47 }));

        // Front upright poles & ridge pole
        const poleL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.15, 0.11), poleMat);
        poleL.position.set(0.62, 0.57, 0.50);
        poleL.castShadow = true;
        const poleR = poleL.clone();
        poleR.position.x = -0.62;
        const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.10, 0.10), poleMat);
        ridge.position.set(0, 1.10, 0.50);
        ridge.castShadow = true;

        // Angled rafters & layered thatch roof
        for (let r = -0.52; r <= 0.53; r += 0.52) {
            const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.48), poleMat);
            rafter.position.set(r, 0.64, -0.05);
            rafter.rotation.x = 0.56;
            group.add(rafter);
        }
        const roof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.12, 1.46), thatchMat);
        roof.position.set(0, 0.72, -0.06);
        roof.rotation.x = 0.56;
        roof.castShadow = true;
        roof.receiveShadow = true;
        const boughTrim = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.08, 0.68), boughMat);
        boughTrim.position.set(0, 0.92, 0.18);
        boughTrim.rotation.x = 0.56;

        // Bedroll tucked beneath the lean-to
        const bedroll = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.62), hideMat);
        bedroll.position.set(0, 0.04, 0.08);
        const pillow = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.08, 0.08) * 1.72), 0.56, (Math.max(0.08, 0.08) * 1.72)), hideMat);
        pillow.rotation.z = Math.PI / 2;
        pillow.position.set(0, 0.11, -0.16);

        group.add(poleL, poleR, ridge, roof, boughTrim, bedroll, pillow);

    } else if (type === 'snare') {
        const woodMat = new THREE.MeshLambertMaterial({ color: 0x6b4423, map: (window.AE.MT ? window.AE.MT.woodTex(0x7c5432, 'plank') : tex.bark) });
        const cordMat = new THREE.MeshBasicMaterial({ color: 0xd4b242, side: THREE.DoubleSide });
        const furMat = new THREE.MeshLambertMaterial({ color: 0x9c8e7e });
        const earMat = new THREE.MeshLambertMaterial({ color: 0x7d7063 });

        const stake = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.08), woodMat);
        stake.position.set(0.24, 0.22, 0);
        stake.castShadow = true;
        const springPole = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.05), woodMat);
        springPole.position.set(0.32, 0.30, -0.06);
        springPole.rotation.z = 0.34;
        const cord = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.38, 0.02), cordMat);
        cord.position.set(0.14, 0.24, -0.02);
        cord.rotation.z = -0.32;

        const loop = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.18, 16), cordMat);
        loop.rotation.x = -Math.PI / 2;
        loop.position.y = 0.03;

        // Caught hare group (hidden until triggered)
        const caughtHare = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.34), furMat);
        body.position.y = 0.11;
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, 0.15), furMat);
        head.position.set(0, 0.17, 0.20);
        const earL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.04), earMat);
        earL.position.set(-0.04, 0.28, 0.18);
        earL.rotation.x = -0.25;
        const earR = earL.clone();
        earR.position.x = 0.04;
        caughtHare.add(body, head, earL, earR);
        caughtHare.visible = false;

        group.add(stake, springPole, cord, loop, caughtHare);
        meta.baitMesh = caughtHare;

    } else if (type === 'torch_post') {
        // Detailed timber post, iron collar, timber bracket, charred head, layered flickering flame & warm PointLight
        const timberMat = new THREE.MeshLambertMaterial({ color: 0x4f3320, map: (window.AE.MT ? window.AE.MT.woodTex(0x7c5432, 'plank') : tex.bark) });
        const ironMat = new THREE.MeshLambertMaterial({ color: 0x3b424d });
        const charMat = new THREE.MeshLambertMaterial({ color: 0x221c18 });

        const collar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.24), ironMat);
        collar.position.y = 0.07;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.78, 0.14), timberMat);
        post.position.y = 0.89;
        post.castShadow = true;

        // Angled timber bracket & crossbar
        const bracketArm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.36), timberMat);
        bracketArm.position.set(0, 1.68, 0.12);
        const bracketBrace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.08), timberMat);
        bracketBrace.position.set(0, 1.54, 0.14);
        bracketBrace.rotation.x = 0.72;

        // Iron sconce basket & charred pitch-soaked torch head
        const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.26), ironMat);
        sconce.position.set(0, 1.78, 0.22);
        const charHead = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.18), charMat);
        charHead.position.set(0, 1.90, 0.22);

        // Layered flickering flame
        const flameGroup = new THREE.Group();
        flameGroup.position.set(0, 2.02, 0.22);
        const flameCore = new THREE.Mesh(
            new THREE.BoxGeometry(0.11, 0.26, 0.11),
            new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        flameCore.position.y = 0.12;
        const flameOuter = new THREE.Mesh(
            new THREE.BoxGeometry(0.20, 0.22, 0.20),
            new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 })
        );
        flameOuter.position.y = 0.09;
        flameOuter.rotation.y = Math.PI / 4;
        flameGroup.add(flameCore, flameOuter);

        const light = new THREE.PointLight(0xffa03b, 1.35, 11.0, 1.8);
        light.position.set(0, 1.48, 0.0);

        group.add(collar, post, bracketArm, bracketBrace, sconce, charHead, flameGroup, light);
        meta.light = light;
        meta.flameMesh = flameGroup;

    } else if (type === 'bloomery') {
        // Vintage Story-style 2-block-tall clay-brick smelting chimney with glowing slag vent, embers & warm PointLight
        const stoneBaseMat = new THREE.MeshLambertMaterial({ color: 0x52575e, map: (window.AE.MT ? window.AE.MT.stoneTex(0x7a828c, 0x62d4e8, 'runestone') : tex.carvedStone) });
        const clayBrickMat = new THREE.MeshLambertMaterial({ color: 0x9c5536, map: (window.AE.MT ? window.AE.MT.stoneTex(0x7a828c, 0x62d4e8, 'runestone') : tex.carvedStone) });
        const darkClayMat = new THREE.MeshLambertMaterial({ color: 0x783e26, map: (window.AE.MT ? window.AE.MT.stoneTex(0x727880, null, 'cobble') : tex.terrain) });
        const ironBandMat = new THREE.MeshLambertMaterial({ color: 0x353b45 });
        const ventVoidMat = new THREE.MeshBasicMaterial({ color: 0x1c0d07 });
        const slagGlowMat = new THREE.MeshBasicMaterial({ color: 0xff6b1a });
        const hotCoreMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

        // Broad stone hearth base (y = 0 to 0.24)
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.24, 1.02), stoneBaseMat);
        base.position.y = 0.12;
        base.castShadow = true;
        base.receiveShadow = true;

        // Lower clay-brick smelting chamber (y = 0.24 to 1.12)
        const chamber = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.88, 0.88), clayBrickMat);
        chamber.position.y = 0.68;
        chamber.castShadow = true;
        chamber.receiveShadow = true;

        // Iron reinforcement band around chamber
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.92), ironBandMat);
        band.position.y = 1.04;

        // Tapered upper clay-brick chimney stack (y = 1.12 to 2.02)
        const stackMid = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 0.68), darkClayMat);
        stackMid.position.y = 1.36;
        stackMid.castShadow = true;
        const stackTop = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.44, 0.54), clayBrickMat);
        stackTop.position.y = 1.80;
        stackTop.castShadow = true;
        const chimneyRim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.10, 0.62), darkClayMat);
        chimneyRim.position.y = 2.04;
        const flueGlow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.32), slagGlowMat);
        flueGlow.position.y = 2.08;

        // Front tuyere / glowing slag vent arch
        const ventHood = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.16), darkClayMat);
        ventHood.position.set(0, 0.66, 0.44);
        const ventBack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.10), ventVoidMat);
        ventBack.position.set(0, 0.44, 0.42);
        const slagPool = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.22), slagGlowMat);
        slagPool.position.set(0, 0.28, 0.48);

        // Flickering embers & smelting flame group
        const flameGroup = new THREE.Group();
        flameGroup.position.set(0, 0.36, 0.45);
        const emberCore = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.14), hotCoreMat);
        emberCore.position.y = 0.08;
        const emberOuter = new THREE.Mesh(
            new THREE.BoxGeometry(0.30, 0.26, 0.12),
            new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 })
        );
        emberOuter.position.y = 0.06;
        flameGroup.add(emberCore, emberOuter);

        const light = new THREE.PointLight(0xff6f1f, 1.15, 9.5, 1.7);
        light.position.set(0, 0.72, 0.72);

        group.add(
            base, chamber, band, stackMid, stackTop, chimneyRim, flueGlow,
            ventHood, ventBack, slagPool, flameGroup, light
        );
        meta.light = light;
        meta.flameMesh = flameGroup;

    } else if (type === 'anvil') {
        // Heavy forged metal horned anvil mounted on a stout oak tree-stump block with iron bands
        const barkMat = new THREE.MeshLambertMaterial({ color: 0x5c3c22, map: (window.AE.MT ? window.AE.MT.woodTex(0x7c5432, 'plank') : tex.bark) });
        const heartwoodMat = new THREE.MeshLambertMaterial({ color: 0x9c744c, map: (window.AE.MT ? window.AE.MT.stoneTex(0x727880, null, 'cobble') : tex.terrain) });
        const ironBandMat = new THREE.MeshLambertMaterial({ color: 0x333942 });
        const steelMat = new THREE.MeshPhongMaterial({
            color: 0x3b424d,
            specular: 0x8d99ae,
            shininess: 75
        });
        const faceSteelMat = new THREE.MeshPhongMaterial({
            color: 0x586270,
            specular: 0xb8c4d4,
            shininess: 95
        });

        // Stout oak tree-stump pedestal (y = 0 to 0.66)
        const stump = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.34, 0.39) * 1.72), 0.66, (Math.max(0.34, 0.39) * 1.72)), barkMat);
        stump.position.y = 0.33;
        stump.castShadow = true;
        stump.receiveShadow = true;
        const stumpTop = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.32, 0.32) * 1.72), 0.03, (Math.max(0.32, 0.32) * 1.72)), heartwoodMat);
        stumpTop.position.y = 0.66;

        // Dual forged iron reinforcement bands around stump
        const bandLow = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.382, 0.39) * 1.72), 0.07, (Math.max(0.382, 0.39) * 1.72)), ironBandMat);
        bandLow.position.y = 0.16;
        const bandHigh = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.352, 0.358) * 1.72), 0.07, (Math.max(0.352, 0.358) * 1.72)), ironBandMat);
        bandHigh.position.y = 0.54;

        // Forged metal horned anvil mounted on stump (y = 0.67 to 1.18)
        const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.32), steelMat);
        anvilBase.position.y = 0.73;
        anvilBase.castShadow = true;

        const anvilWaist = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.20, 0.22), steelMat);
        anvilWaist.position.y = 0.89;
        anvilWaist.castShadow = true;

        const anvilBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.28), steelMat);
        anvilBody.position.set(-0.02, 1.07, 0);
        anvilBody.castShadow = true;

        const anvilFace = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.30), faceSteelMat);
        anvilFace.position.set(-0.02, 1.16, 0);

        // Tapered conical bick / horn extending toward +X
        const horn = new THREE.Mesh(new THREE.BoxGeometry(((0.11) * 1.55), 0.38, ((0.11) * 1.55)), faceSteelMat);
        horn.rotation.z = -Math.PI / 2;
        horn.position.set(0.42, 1.09, 0);
        horn.castShadow = true;

        // Square hardy heel extending toward -X
        const heel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.22), steelMat);
        heel.position.set(-0.36, 1.10, 0);
        heel.castShadow = true;

        group.add(
            stump, stumpTop, bandLow, bandHigh,
            anvilBase, anvilWaist, anvilBody, anvilFace, horn, heel
        );
    } else if (type === 'mine_ladder') {
        const railMat = new THREE.MeshLambertMaterial({ color: 0x7c532e, map: (window.AE.MT ? window.AE.MT.woodTex(0x7c5432, 'plank') : tex.bark) });
        const rungMat = new THREE.MeshLambertMaterial({ color: 0x9c7448, map: (window.AE.MT ? window.AE.MT.stoneTex(0x727880, null, 'cobble') : tex.terrain) });
        const nailMat = new THREE.MeshLambertMaterial({ color: 0x333942 });
        const railL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.08), railMat);
        railL.position.set(-0.30, 0.50, 0);
        const railR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.08), railMat);
        railR.position.set(0.30, 0.50, 0);
        group.add(railL, railR);
        for (let r = 0; r < 4; r++) {
            const ry = 0.14 + r * 0.24;
            const rung = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.065), rungMat);
            rung.position.set(0, ry, 0.02);
            const nailL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.09), nailMat);
            nailL.position.set(-0.30, ry, 0.02);
            const nailR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.09), nailMat);
            nailR.position.set(0.30, ry, 0.02);
            group.add(rung, nailL, nailR);
        }
    } else if (type === 'blasting_bomb') {
        const kegMat  = MT ? MT.mat('wood', 0x3b2618, { style: 'plank' }) : new THREE.MeshLambertMaterial({ color: 0x3b2618 });
        const ironMat = MT ? MT.mat('metal', 0x2a2e36, { style: 'iron', shininess: 65 }) : new THREE.MeshLambertMaterial({ color: 0x2a2e36 });
        const bandMat = MT ? MT.mat('fabric', 0xb82420, { style: 'wool' }) : new THREE.MeshLambertMaterial({ color: 0xb82420 });
        const fuseMat = MT ? MT.mat('fabric', 0xc8a46e, { style: 'straw' }) : new THREE.MeshLambertMaterial({ color: 0xc8a46e });
        const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
        const body = new THREE.Mesh(MT ? MT.cylGeo(0.23, 0.25, 0.48, 12, 2.0) : new THREE.BoxGeometry((Math.max(0.23, 0.25) * 1.72), 0.48, (Math.max(0.23, 0.25) * 1.72)), kegMat);
        body.position.y = 0.24; body.castShadow = true;
        const hoopBot = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.262, 0.265) * 1.72), 0.055, (Math.max(0.262, 0.265) * 1.72)), ironMat);
        hoopBot.position.y = 0.09;
        const hoopTop = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.245, 0.250) * 1.72), 0.055, (Math.max(0.245, 0.250) * 1.72)), ironMat);
        hoopTop.position.y = 0.40;
        const bandMid = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.258, 0.262) * 1.72), 0.11, (Math.max(0.258, 0.262) * 1.72)), bandMat);
        bandMid.position.y = 0.24;
        const bung = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.06, 0.065) * 1.72), 0.05, (Math.max(0.06, 0.065) * 1.72)), ironMat);
        bung.position.y = 0.49;
        const fuse1 = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.018, 0.020) * 1.72), 0.14, (Math.max(0.018, 0.020) * 1.72)), fuseMat);
        fuse1.position.set(0.02, 0.56, 0); fuse1.rotation.z = -0.22;
        const fuse2 = new THREE.Mesh(new THREE.BoxGeometry((Math.max(0.015, 0.018) * 1.72), 0.10, (Math.max(0.015, 0.018) * 1.72)), fuseMat);
        fuse2.position.set(0.07, 0.62, 0); fuse2.rotation.z = -0.82;
        const spark = new THREE.Mesh(new THREE.BoxGeometry(((0.065) * 1.72), ((0.065) * 1.72), ((0.065) * 1.72)), sparkMat);
        spark.position.set(0.11, 0.65, 0);
        group.add(hoopBot, hoopTop, bandMid, bung, fuse1, fuse2);
        const light = new THREE.PointLight(0xff7b24, 1.05, 8.0, 1.8);
        light.position.set(0, 0.62, 0);
        group.add(body, spark, light);
        meta.light = light;
        meta.flameMesh = spark;
    }

    if (window.AE.MT) window.AE.MT.fixGroupUVs(group, 1.8);
    return { group, ...meta };
}

// ----------------------------------------------------------------------------
// Per-Frame Structure & POI Animation Loop
// ----------------------------------------------------------------------------

function updateStructuresAndPOIs(dt, world, engine, particles, getTileAt, showToast, player = null, onInventoryChange = null, spawnPopup = null) {
    const t = performance.now() * 0.001;

    for (const poi of world.pois.values()) {
        if (!poi.visuals) continue;
        if (poi.type === 'waystone' && poi.visuals.crystal) {
            poi.visuals.crystal.rotation.y += dt * (poi.discovered ? 1.6 : 0.45);
            const baseY = poi.visuals.crystalBaseY || 4.65;
            poi.visuals.crystal.position.y = baseY + Math.sin(t * 2.2) * 0.14;
            if (poi.visuals.light) {
                const baseInt = poi.discovered ? 1.8 : 0.45;
                poi.visuals.light.intensity = baseInt + Math.sin(t * 3.1) * 0.16;
            }
        } else if (poi.type === 'thermal_spring') {
            if (poi.visuals.glow) {
                poi.visuals.glow.intensity = 1.1 + Math.sin(t * 2.4) * 0.18;
            }
            if (Math.random() < 0.26) {
                _motePos.set(
                    poi.wx + (Math.random() - 0.5) * 2.2,
                    poi.height + 0.35,
                    poi.wz + (Math.random() - 0.5) * 2.2
                );
                particles.spawnAmbientMote(_motePos, 0xdbf4ff, 0.75, 1.5, 1.15);
            }
        } else if ((poi.type === 'watchtower' || poi.type === 'mineshaft') && poi.visuals.lanternLight) {
            const baseInt = poi.type === 'watchtower' ? 0.85 : 0.80;
            poi.visuals.lanternLight.intensity = baseInt + Math.sin(t * 11.5 + poi.wx) * 0.12;
        }
    }

    for (let i = world.structures.length - 1; i >= 0; i--) {
        const s = world.structures[i];
        if (s.type === 'campfire') {
            if (!window.AE.updateV7Structures) s.fuel -= dt;
            if (s.light) s.light.intensity = s.fuel > 0 ? (1.2 + Math.sin(t * 14 + i) * 0.18) : 0;
            if (s.flameMesh) {
                s.flameMesh.visible = s.fuel > 0;
                if (s.fuel > 0) {
                    s.flameMesh.scale.y = 0.85 + Math.sin(t * 16 + i) * 0.22;
                    s.flameMesh.rotation.y = t * 1.4;
                }
            }
            if (s.fuel > 0 && Math.random() < 0.22) {
                _motePos.set(s.pos.x + (Math.random() - 0.5) * 0.24, s.pos.y + 0.35, s.pos.z + (Math.random() - 0.5) * 0.24);
                particles.spawnAmbientMote(_motePos, 0xf97316, 1.1, 0.85, 0.75);
            }
            if (s.fuel <= 0) {
                engine.scene.remove(s.mesh);
                disposeObject3D(s.mesh);
                world.structureMap.delete(`${s.wx},${s.wz}`);
                const liveTile = getTileAt(s.wx, s.wz);
                if (liveTile && liveTile.structure === s) liveTile.structure = null;
                world.structures.splice(i, 1);
                showToast('Your campfire burned down to cold ash.');
            }
        } else if (s.type === 'torch_post') {
            const lit = (s.fuel === undefined ? 1 : s.fuel) > 0;
            if (s.light) s.light.intensity = lit ? (1.30 + Math.sin(t * 12 + i) * 0.16) : 0;
            if (s.flameMesh) {
                s.flameMesh.visible = lit;
                if (lit) {
                    s.flameMesh.scale.y = 0.88 + Math.sin(t * 15 + i) * 0.18;
                    s.flameMesh.rotation.y = Math.sin(t * 4 + i) * 0.2;
                }
            }
            if (lit && Math.random() < 0.10) {
                _motePos.set(s.pos.x, s.pos.y + 2.18, s.pos.z + 0.22);
                particles.spawnAmbientMote(_motePos, 0xfb923c, 0.9, 0.65, 0.6);
            }
        } else if (s.type === 'bloomery') {
            if (s.light) s.light.intensity = 1.80 + Math.sin(t * 10 + i) * 0.28;
            if (s.flameMesh) {
                const pulse = 0.90 + Math.sin(t * 13 + i) * 0.16;
                s.flameMesh.scale.set(1.0, pulse, 1.0);
            }
            if (Math.random() < 0.18) {
                _motePos.set(
                    s.pos.x + (Math.random() - 0.5) * 0.20,
                    s.pos.y + 2.12,
                    s.pos.z + (Math.random() - 0.5) * 0.20
                );
                particles.spawnAmbientMote(_motePos, 0xff7b24, 1.25, 1.05, 0.85);
            }
        } else if (s.type === 'snare' && !s.triggered) {
            s.timer += dt;
            if (s.timer >= 36) {
                s.triggered = true;
                if (s.baitMesh) s.baitMesh.visible = true;
                showToast('A Snare Trap caught an Alpine Hare.');
            }
        } else if (s.type === 'blasting_bomb') {
            s.timer = (s.timer !== undefined ? s.timer : 3.0) - dt;
            const pulse = 1.0 + Math.sin(t * 28 + i) * 0.35;
            if (s.flameMesh) s.flameMesh.scale.setScalar(pulse);
            if (s.light) s.light.intensity = 1.6 + Math.sin(t * 24) * 0.8;
            if (particles && Math.random() < 0.65) {
                _motePos.set(s.pos.x + (Math.random() - 0.5) * 0.18, s.pos.y + 0.60, s.pos.z + (Math.random() - 0.5) * 0.18);
                particles.spawnAmbientMote(_motePos, Math.random() < 0.5 ? 0xfef08a : 0xf97316, 1.3, 0.45, 0.55);
            }
            if (s.timer <= 0) {
                engine.scene.remove(s.mesh);
                disposeObject3D(s.mesh);
                if (world.structureMap.get(`${s.wx},${s.wz}`) === s) world.structureMap.delete(`${s.wx},${s.wz}`);
                world.structures.splice(i, 1);
                if (window.AE.detonateBlastingBomb) {
                    window.AE.detonateBlastingBomb(s, world, engine, particles, player, onInventoryChange, spawnPopup, showToast);
                }
            }
        }
    }
}

    Object.assign(window.AE, { disposeObject3D, buildSupplyCrate, spawnPOIMesh, buildStructureMesh, updateStructuresAndPOIs });
})();
