// Module: src/world/v6Models.js
(function() {
    window.AE = window.AE || {};

// ============================================================================
// AETHELGARD v6.0 — Handcrafted Procedural 3D Models (Three.js r128)
// Modular Architecture, Camp & Dungeon Props, Shields, and Articulated Mobs
// ============================================================================

const _UP = new THREE.Vector3(0, 1, 0);
const _vDir = new THREE.Vector3();
const _vMid = new THREE.Vector3();

function inferProceduralMap(color, map, isPhong, hint) {
    const MT = window.AE && window.AE.MT;
    if (!MT) return { color: color, map: map || null };
    if (hint) {
        const [kind, style] = hint.split(':');
        if (kind === 'wood') return { color: 0xffffff, map: MT.woodTex(color, style || 'plank') };
        if (kind === 'stone') return { color: 0xffffff, map: MT.stoneTex(color, null, style || 'runestone') };
        if (kind === 'metal') return { color: 0xffffff, map: MT.metalTex(color, style || 'iron') };
        if (kind === 'fabric') return { color: 0xffffff, map: MT.fabricTex(color, null, style || 'wool') };
        if (kind === 'hide') return { color: 0xffffff, map: MT.hideTex(color, style || 'leather') };
    }
    const r = (color >> 16) & 255, g = (color >> 8) & 255, b = color & 255;
    if (isPhong) {
        const isGold = r > 150 && g > 105 && b < 95;
        return { color: 0xffffff, map: MT.metalTex(color, isGold ? 'brass' : (r > 130 ? 'steel' : 'iron')) };
    }
    if (map) {
        // Replace stretched block/terrain/bark textures with crisp UV-tiled procedural wood/stone/fabric
        if (r > g + 14 && g > b + 6) return { color: 0xffffff, map: MT.woodTex(color, 'plank') };
        if (g > r + 10 && g > b + 10) return { color: 0xffffff, map: MT.stoneTex(color, null, 'moss_stone') };
        return { color: 0xffffff, map: MT.stoneTex(color, null, 'runestone') };
    }
    // Untextured matte materials: warm reds/creams -> fabric, browns -> leather/wood, grays -> stone
    if (r > 160 && g > 140 && b > 100) return { color: 0xffffff, map: MT.fabricTex(color, null, 'linen') };
    if (r > 140 && g < 110 && b < 110) return { color: 0xffffff, map: MT.fabricTex(color, null, 'quilt') };
    if (r > g + 15 && g > b + 8) return { color: 0xffffff, map: MT.hideTex(color, 'leather') };
    return { color: 0xffffff, map: MT.stoneTex(color, null, 'cobble') };
}

function matLambert(color, map, extra) {
    const res = inferProceduralMap(color, map, false, extra && extra._hint);
    const opts = Object.assign({ color: res.color }, extra || {});
    delete opts._hint;
    if (res.map) opts.map = res.map;
    return new THREE.MeshLambertMaterial(opts);
}

function matPhong(color, shininess, map, extra) {
    const res = inferProceduralMap(color, map, true, extra && extra._hint);
    const opts = Object.assign({ color: res.color, shininess: shininess || 55 }, extra || {});
    delete opts._hint;
    if (res.map) opts.map = res.map;
    return new THREE.MeshPhongMaterial(opts);
}

function addBox(parent, w, h, d, mat, x, y, z, rx, ry, rz, cast, recv) {
    const MT = window.AE && window.AE.MT;
    const geo = MT ? MT.boxGeo(w, h, d, 1.8) : new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x || 0, y || 0, z || 0);
    if (rx || ry || rz) mesh.rotation.set(rx || 0, ry || 0, rz || 0);
    mesh.castShadow = (cast !== undefined) ? cast : true;
    mesh.receiveShadow = (recv !== undefined) ? recv : true;
    parent.add(mesh);
    return mesh;
}

function addCyl(parent, rTop, rBot, h, segs, mat, x, y, z, rx, ry, rz, cast, recv) {
    const MT = window.AE && window.AE.MT;
    const geo = MT ? MT.cylGeo(rTop, rBot, h, segs || 10, 1.8) : new THREE.BoxGeometry((Math.max(rTop, rBot) * 1.72), h, (Math.max(rTop, rBot) * 1.72));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x || 0, y || 0, z || 0);
    if (rx || ry || rz) mesh.rotation.set(rx || 0, ry || 0, rz || 0);
    mesh.castShadow = (cast !== undefined) ? cast : true;
    mesh.receiveShadow = (recv !== undefined) ? recv : true;
    parent.add(mesh);
    return mesh;
}

function addCone(parent, r, h, segs, mat, x, y, z, rx, ry, rz, cast, recv) {
    const MT = window.AE && window.AE.MT;
    const geo = MT ? MT.coneGeo(r, h, segs || 8, 1.8) : new THREE.BoxGeometry(((r) * 1.55), h, ((r) * 1.55));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x || 0, y || 0, z || 0);
    if (rx || ry || rz) mesh.rotation.set(rx || 0, ry || 0, rz || 0);
    mesh.castShadow = (cast !== undefined) ? cast : true;
    mesh.receiveShadow = (recv !== undefined) ? recv : true;
    parent.add(mesh);
    return mesh;
}

function addLimbSegment(parent, ax, ay, az, bx, by, bz, rTop, rBot, segs, mat) {
    _vDir.set(bx - ax, by - ay, bz - az);
    const len = _vDir.length();
    if (len < 0.0001) return null;
    _vMid.set((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
    const MT = window.AE && window.AE.MT;
    const geo = MT ? MT.cylGeo(rTop, rBot, len, segs || 8, 1.8) : new THREE.BoxGeometry((Math.max(rTop, rBot) * 1.72), len, (Math.max(rTop, rBot) * 1.72));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(_vMid);
    mesh.quaternion.setFromUnitVectors(_UP, _vDir.normalize());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
}

// ============================================================================
// 1. SLOPED TIMBER ROOF MODULE (1.0m x 1.0m, 45° Pitch)
// ============================================================================
function buildSlopedRoofMesh(wx, wz, height, textures) {
    const tex = textures || {};
    const group = new THREE.Group();
    group.position.set(wx || 0, height || 0, wz || 0);

    const timberDarkMat  = matLambert(0x4a2f1a, tex.bark);
    const timberMidMat   = matLambert(0x6b4423, tex.bark);
    const soffitMat      = matLambert(0x362213, tex.bark);
    const ironMat        = matPhong(0x333942, 40);
    const shingleMats    = [
        matLambert(0x7c4c28, null, { _hint: 'wood:shingle' }),
        matLambert(0x6c4020, null, { _hint: 'wood:shingle' }),
        matLambert(0x88562f, null, { _hint: 'wood:shingle' }),
        matLambert(0x5e361a, null, { _hint: 'wood:shingle' })
    ];

    const slopeAngle = Math.PI / 4; // +45° around X: +Z is low eave (y=0), -Z is high ridge (y=1.0)

    // Wall-plate sill beam grounded cleanly at y = 0 along the front eave
    addBox(group, 1.00, 0.10, 0.12, timberDarkMat, 0, 0.05, 0.42);

    // Rear ridge purlin & lower ledger beam
    addBox(group, 1.02, 0.12, 0.12, timberDarkMat, 0, 0.94, -0.44);
    addBox(group, 0.98, 0.08, 0.08, timberMidMat, 0, 0.78, -0.45);

    // Three 45° sloped rafters on exact y + z = 0.50 centerline (min y = +0.019 >= 0)
    const rafterXs = [-0.42, 0.0, 0.42];
    for (let i = 0; i < rafterXs.length; i++) {
        const rx = rafterXs[i];
        // Main sloped rafter (y_min = +0.019, z_max = +0.410 -> clears fascia at z = 0.485)
        addBox(group, 0.085, 0.10, 1.26, timberMidMat, rx, 0.50, 0.00, slopeAngle, 0, 0);
        // Notched rafter tail tip aligned to exact same y + z = 0.50 centerline (y_min = +0.0055, z_max = 0.449)
        addBox(group, 0.080, 0.065, 0.075, timberDarkMat, rx, 0.055, 0.445, slopeAngle, 0, 0);
        // Rear knee strut brace under purlin on outer rafters
        if (i !== 1) {
            addBox(group, 0.075, 0.24, 0.075, timberDarkMat, rx, 0.80, -0.44);
        }
    }

    // Dark under-eave soffit & roof decking sheathing (y + z = 0.545, y_min = +0.057, z_max = 0.460)
    addBox(group, 1.00, 0.04, 1.34, soffitMat, 0, 0.545, 0.00, slopeAngle, 0, 0);
    // Front eave drip fascia board (z = 0.469..0.501, y = 0.01..0.11 -> zero collision with rafters)
    addBox(group, 1.02, 0.10, 0.032, timberDarkMat, 0, 0.06, 0.485);

    // 5 Stepped, staggered courses of overlapping wooden shingles on exact 45° plane (t * 1.00 for cy & cz)
    const courses = 5;
    for (let c = 0; c < courses; c++) {
        const t = (c + 0.5) / courses; // 0.10 -> 0.90 from eave to ridge
        const cz = 0.50 - t * 1.00;
        const cy = 0.075 + t * 1.00; // Exact 45° slope (cy + cz = 0.575, flush on soffit with zero eave wedge gap)
        const cols = (c % 2 === 0) ? 4 : 5;
        const wStep = 1.00 / cols;

        for (let k = 0; k < cols; k++) {
            const sx = -0.50 + (k + 0.5) * wStep;
            const sw = wStep - 0.012;
            const sMat = shingleMats[(c * 3 + k) % shingleMats.length];
            const jitterH = ((c + k) % 2 === 0) ? 0.003 : -0.002;
            // Slightly shallower pitch so bottom drip edge visibly steps out over course below
            addBox(
                group,
                sw,
                0.032,
                0.275,
                sMat,
                sx,
                cy + jitterH,
                cz,
                slopeAngle - 0.06,
                0,
                0
            );
        }
    }

    // Ridge cap timber beam & exposed forged iron rafter tie-straps (raised cleanly above/behind cap)
    addBox(group, 1.04, 0.09, 0.15, timberDarkMat, 0, 1.015, -0.45);
    addBox(group, 1.06, 0.045, 0.09, timberMidMat, 0, 1.065, -0.45);
    for (let sx = -1; sx <= 1; sx += 2) {
        // Top iron strap sits cleanly above ridge cap (y = 1.098 >= 1.0875)
        addBox(group, 0.06, 0.022, 0.17, ironMat, sx * 0.42, 1.098, -0.445, 0.10, 0, 0);
        // Rear vertical iron strap sits cleanly behind ridge cap (z = -0.538 <= -0.53)
        addBox(group, 0.055, 0.16, 0.022, ironMat, sx * 0.42, 0.99, -0.538);
    }

    return { group };
}

// ============================================================================
// 2. MORTISED FENCE GATE WITH HINGED LEAF (doorPivot at x = -0.38)
// ============================================================================
function buildFenceGateMesh(wx, wz, height, textures) {
    const tex = textures || {};
    const group = new THREE.Group();
    group.position.set(wx || 0, height || 0, wz || 0);

    const postWoodMat  = matLambert(0x6e4726, tex.bark);
    const gateWoodMat  = matLambert(0x825731, tex.bark);
    const braceWoodMat = matLambert(0x5a381d, tex.bark);
    const baseStoneMat = matLambert(0x5b6068, tex.carvedStone);
    const ironMat      = matPhong(0x2f353f, 55);
    const ironBright   = matPhong(0x4b5463, 70);

    // Two sturdy mortised timber posts at x = -0.44 and x = +0.44 (clear gap: -0.38 to +0.38)
    for (let sx = -1; sx <= 1; sx += 2) {
        const px = sx * 0.44;
        // Grounded stone/timber plinth collar at y = 0
        addBox(group, 0.15, 0.09, 0.15, baseStoneMat, px, 0.045, 0);
        // Main mortised post shaft
        addBox(group, 0.12, 1.04, 0.12, postWoodMat, px, 0.56, 0);
        // Forged iron cap band near top with corner rivets
        addBox(group, 0.136, 0.052, 0.136, ironMat, px, 0.98, 0);
        addBox(group, 0.144, 0.020, 0.024, ironBright, px, 0.98, 0.062);
        addBox(group, 0.144, 0.020, 0.024, ironBright, px, 0.98, -0.062);
        // Stepped pyramidal timber finial cap
        addBox(group, 0.145, 0.045, 0.145, braceWoodMat, px, 1.09, 0);
        addBox(group, 0.095, 0.040, 0.095, postWoodMat, px, 1.13, 0);
        addBox(group, 0.050, 0.030, 0.050, ironMat, px, 1.16, 0);
    }

    // Iron pintle hinge pins mounted on inner face of left post (aligned squarely with rails at y = 0.24 & 0.80)
    const hingeYs = [0.24, 0.80];
    for (let i = 0; i < hingeYs.length; i++) {
        addBox(group, 0.035, 0.055, 0.055, ironMat, -0.385, hingeYs[i], 0);
        addCyl(group, 0.014, 0.014, 0.075, 8, ironBright, -0.38, hingeYs[i], 0);
    }

    // Iron strike catch plate on inner face of right post (x = +0.38)
    addBox(group, 0.024, 0.12, 0.056, ironMat, 0.376, 0.62, 0);
    addBox(group, 0.032, 0.028, 0.068, ironBright, 0.374, 0.66, 0);

    // Hinged gate leaf pivot cleanly aligned at x = -0.38
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.38, 0, 0);
    group.add(doorPivot);

    // Gate leaf starts at local x = 0.066 (clears 0.06m post half-depth cleanly through full ±90° swing!)
    // Horizontal top & bottom rails (local x = 0.066..0.736 -> 0.67m wide, 0.024m latch clearance)
    addBox(doorPivot, 0.67, 0.075, 0.046, braceWoodMat, 0.401, 0.24, 0);
    addBox(doorPivot, 0.67, 0.075, 0.046, braceWoodMat, 0.401, 0.80, 0);

    // Vertical hinge stile (x = 0.066..0.114 -> full 90° swing clearance) & latch stile (x = 0.688..0.736)
    addBox(doorPivot, 0.048, 0.78, 0.048, postWoodMat, 0.090, 0.52, 0);
    addBox(doorPivot, 0.048, 0.78, 0.048, postWoodMat, 0.712, 0.52, 0);

    // 5 Arched vertical pickets with recessed-depth pointed finials (d = 0.024 vs 0.028 shaft -> zero z-fighting!)
    const picketXs = [0.175, 0.288, 0.401, 0.514, 0.627];
    const picketHs = [0.76, 0.82, 0.86, 0.82, 0.76];
    for (let i = 0; i < picketXs.length; i++) {
        const px = picketXs[i];
        const ph = picketHs[i];
        const baseY = 0.13;
        addBox(doorPivot, 0.080, ph, 0.028, gateWoodMat, px, baseY + ph * 0.5, 0.016);
        // Slightly thinner depth (0.024) eliminates coplanar z-fighting with 0.028 picket shaft
        addBox(doorPivot, 0.055, 0.055, 0.024, gateWoodMat, px, baseY + ph, 0.016, 0, 0, Math.PI / 4);
    }

    // Diagonal Z-brace on rear face (bottom-left stile to top-right stile)
    const dx = 0.58, dy = 0.50;
    const braceLen = Math.sqrt(dx * dx + dy * dy);
    const braceAngle = Math.atan2(dy, dx);
    addBox(doorPivot, braceLen, 0.062, 0.032, braceWoodMat, 0.401, 0.52, -0.024, 0, 0, braceAngle);

    // Forged iron strap hinges centered on y = 0.24 & 0.80 rails, bridging pintle at x = 0 to stile
    for (let i = 0; i < hingeYs.length; i++) {
        const hy = hingeYs[i];
        addCyl(doorPivot, 0.020, 0.020, 0.056, 8, ironMat, 0.0, hy, 0);
        // Slim iron pintle eye neck bridging x = 0..0.066 without post collision
        addBox(doorPivot, 0.075, 0.038, 0.026, ironMat, 0.035, hy, 0);
        // Broad iron strap plate gripping gate rail & stile
        addBox(doorPivot, 0.24, 0.042, 0.060, ironMat, 0.185, hy, 0);
        addBox(doorPivot, 0.022, 0.022, 0.068, ironBright, 0.125, hy, 0);
        addBox(doorPivot, 0.022, 0.022, 0.068, ironBright, 0.255, hy, 0);
    }

    // Forged iron latch handle, escutcheon plates, and latch bar
    addBox(doorPivot, 0.065, 0.15, 0.062, ironMat, 0.675, 0.62, 0);
    for (let sz = -1; sz <= 1; sz += 2) {
        addBox(doorPivot, 0.022, 0.022, 0.042, ironBright, 0.675, 0.665, sz * 0.045);
        addBox(doorPivot, 0.022, 0.022, 0.042, ironBright, 0.675, 0.575, sz * 0.045);
        addBox(doorPivot, 0.024, 0.112, 0.022, ironBright, 0.675, 0.62, sz * 0.065);
    }
    // Protruding iron latch bolt bar
    addBox(doorPivot, 0.080, 0.024, 0.024, ironBright, 0.732, 0.62, 0.026);

    return { group, doorPivot };
}

// ============================================================================
// 3. WILDERNESS CAMP BED (1.0m x 1.85m, Grounded at y = 0)
// ============================================================================
function buildCampBedMesh(wx, wz, height, textures) {
    const tex = textures || {};
    const group = new THREE.Group();
    group.position.set(wx || 0, height || 0, wz || 0);

    const oakMat        = matLambert(0x6f4725, tex.bark);
    const oakDarkMat    = matLambert(0x523319, tex.bark);
    const oakTrimMat    = matLambert(0x82562f, tex.bark);
    const ironMat       = matPhong(0x323842, 45);
    const strawMat      = matLambert(0xcab072, null, { _hint: 'fabric:straw' });
    const strawDarkMat  = matLambert(0xa68c4e);
    const quiltMat      = matLambert(0x8f2428);
    const quiltSeamMat  = matLambert(0x6b171b);
    const quiltCuffMat  = matLambert(0xdfd0b0);
    const furMat        = matLambert(0xf1e8d6);
    const furShadowMat  = matLambert(0xd9ccb2);

    // 4 Carved oak corner posts (Headboard at z = -0.87, Footboard at z = +0.87)
    const postSpecs = [
        { x: -0.45, z: -0.87, h: 0.86 },
        { x:  0.45, z: -0.87, h: 0.86 },
        { x: -0.45, z:  0.87, h: 0.62 },
        { x:  0.45, z:  0.87, h: 0.62 }
    ];
    for (let i = 0; i < postSpecs.length; i++) {
        const p = postSpecs[i];
        addBox(group, 0.105, 0.06, 0.105, oakDarkMat, p.x, 0.03, p.z);
        addBox(group, 0.088, p.h - 0.06, 0.088, oakMat, p.x, 0.06 + (p.h - 0.06) * 0.5, p.z);
        addBox(group, 0.102, 0.036, 0.102, oakTrimMat, p.x, p.h - 0.02, p.z);
        addBox(group, 0.098, 0.038, 0.098, ironMat, p.x, 0.25, p.z);
        addCyl(group, 0.028, 0.036, 0.04, 8, oakDarkMat, p.x, p.h + 0.02, p.z);
        const finial = new THREE.Mesh(new THREE.BoxGeometry(((0.044) * 1.72), ((0.044) * 1.72), ((0.044) * 1.72)), oakTrimMat);
        finial.position.set(p.x, p.h + 0.065, p.z);
        finial.castShadow = true;
        finial.receiveShadow = true;
        group.add(finial);
    }

    // Headboard (z = -0.87) with arched crest & vertical oak planks
    addBox(group, 0.82, 0.08, 0.055, oakDarkMat, 0, 0.25, -0.87);
    addBox(group, 0.82, 0.08, 0.055, oakDarkMat, 0, 0.76, -0.87);
    addBox(group, 0.52, 0.07, 0.058, oakTrimMat, 0, 0.825, -0.87);
    for (let k = -1; k <= 1; k++) {
        addBox(group, 0.24, 0.45, 0.036, oakMat, k * 0.26, 0.505, -0.87);
    }

    // Footboard (z = +0.87) with solid framed oak panel
    addBox(group, 0.82, 0.08, 0.055, oakDarkMat, 0, 0.25, 0.87);
    addBox(group, 0.82, 0.07, 0.055, oakDarkMat, 0, 0.54, 0.87);
    addBox(group, 0.78, 0.23, 0.034, oakMat, 0, 0.395, 0.87);

    // Timber side rails (x = ±0.45) with forged iron bolt heads
    for (let sx = -1; sx <= 1; sx += 2) {
        addBox(group, 0.055, 0.11, 1.66, oakMat, sx * 0.45, 0.25, 0);
        addBox(group, 0.028, 0.035, 1.64, oakDarkMat, sx * 0.415, 0.21, 0);
        for (let bz = -0.74; bz <= 0.75; bz += 0.74) {
            addBox(group, 0.068, 0.026, 0.026, ironMat, sx * 0.45, 0.25, bz);
        }
    }

    // Slatted wooden bed base (7 slats resting on inner cleats)
    for (let s = 0; s < 7; s++) {
        const sz = -0.72 + s * 0.24;
        addBox(group, 0.84, 0.026, 0.095, oakTrimMat, 0, 0.238, sz);
    }

    // Tufted straw mattress
    addBox(group, 0.84, 0.155, 1.62, strawMat, 0, 0.33, 0);
    addCyl(group, 0.065, 0.065, 1.60, 8, strawMat, -0.40, 0.335, 0, Math.PI / 2, 0, 0);
    addCyl(group, 0.065, 0.065, 1.60, 8, strawMat,  0.40, 0.335, 0, Math.PI / 2, 0, 0);
    for (let tx = -1; tx <= 1; tx += 2) {
        for (let tz = -0.48; tz <= -0.24; tz += 0.22) {
            addBox(group, 0.034, 0.016, 0.034, strawDarkMat, tx * 0.20, 0.408, tz);
        }
    }
    addBox(group, 0.09, 0.012, 0.016, strawDarkMat, -0.44, 0.29, -0.32, 0, 0.25, -0.18);
    addBox(group, 0.08, 0.012, 0.016, strawMat,      0.44, 0.29, -0.18, 0, -0.20, 0.15);

    // Folded crimson-wool quilt blanket draping over lower two-thirds
    addBox(group, 0.89, 0.065, 1.04, quiltMat, 0, 0.422, 0.28);
    addBox(group, 0.045, 0.145, 1.02, quiltMat, -0.455, 0.365, 0.28, 0, 0, 0.06);
    addBox(group, 0.045, 0.145, 1.02, quiltMat,  0.455, 0.365, 0.28, 0, 0, -0.06);
    addBox(group, 0.88, 0.10, 0.048, quiltMat, 0, 0.385, 0.815);
    // Turned-back folded cream wool cuff at the top of the quilt
    addBox(group, 0.90, 0.055, 0.18, quiltCuffMat, 0, 0.452, -0.17, -0.05, 0, 0);
    addBox(group, 0.048, 0.135, 0.17, quiltCuffMat, -0.458, 0.39, -0.17, 0, 0, 0.06);
    addBox(group, 0.048, 0.135, 0.17, quiltCuffMat,  0.458, 0.39, -0.17, 0, 0, -0.06);
    // Quilted stitching ridge lines offset by 0.0015m in Y (horizontal vs vertical -> zero coplanar crossings!)
    for (let qz = 0.02; qz <= 0.70; qz += 0.22) {
        addBox(group, 0.86, 0.012, 0.018, quiltSeamMat, 0, 0.456, qz);
    }
    for (let qx = -0.22; qx <= 0.22; qx += 0.22) {
        addBox(group, 0.018, 0.012, 0.84, quiltSeamMat, qx, 0.4575, 0.36);
    }

    // Cream fur pillow resting snugly against the headboard (z = -0.74, tilted back)
    const pillow = new THREE.Group();
    pillow.position.set(0, 0.47, -0.74);
    pillow.rotation.x = 0.24;
    addBox(pillow, 0.62, 0.115, 0.22, furMat, 0, 0, 0);
    addCyl(pillow, 0.052, 0.052, 0.60, 8, furMat, 0, 0, 0.10, 0, 0, Math.PI / 2);
    addCyl(pillow, 0.046, 0.046, 0.60, 8, furShadowMat, 0, 0, -0.085, 0, 0, Math.PI / 2);
    addCyl(pillow, 0.050, 0.050, 0.20, 8, furShadowMat, -0.31, 0, 0, Math.PI / 2, 0, 0);
    addCyl(pillow, 0.050, 0.050, 0.20, 8, furShadowMat,  0.31, 0, 0, Math.PI / 2, 0, 0);
    for (let fx = -0.24; fx <= 0.25; fx += 0.12) {
        addBox(pillow, 0.06, 0.036, 0.045, furShadowMat, fx, 0.048, 0.08, 0.15, 0.2, 0);
    }
    group.add(pillow);

    return { group };
}

// ============================================================================
// 4. ORNATE ANCIENT RELIC CHEST (lidPivot at back hinge, glowMat, PointLight)
// ============================================================================
function buildRelicChestMesh(wx, wz, height, textures) {
    const tex = textures || {};
    const group = new THREE.Group();
    group.position.set(wx || 0, height || 0, wz || 0);

    const agedOakMat    = matLambert(0x472d19, tex.bark);
    const darkWoodMat   = matLambert(0x311e10, tex.bark);
    const interiorMat   = matLambert(0x22140b);
    const ironMat       = matPhong(0x2d333d, 55);
    const brassMat      = matPhong(0xc99c3c, 85);
    const goldCoinMat   = matPhong(0xf2c144, 100);
    const gemMat        = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const glowMat       = new THREE.MeshBasicMaterial({ color: 0xffb833 });

    // 4 Forged iron claw/block feet grounded cleanly at y = 0
    for (let sx = -1; sx <= 1; sx += 2) {
        for (let sz = -1; sz <= 1; sz += 2) {
            addBox(group, 0.11, 0.05, 0.11, ironMat, sx * 0.42, 0.025, sz * 0.25);
        }
    }

    // Hollow aged-oak chest body (y = 0.04 to 0.44) so opening the lid reveals treasure!
    addBox(group, 0.90, 0.05, 0.56, darkWoodMat, 0, 0.065, 0);       // Bottom floor
    addBox(group, 0.90, 0.36, 0.055, agedOakMat, 0, 0.26,  0.252);   // Front wall
    addBox(group, 0.90, 0.36, 0.055, agedOakMat, 0, 0.26, -0.252);   // Back wall
    addBox(group, 0.055, 0.36, 0.46, agedOakMat, -0.422, 0.26, 0);   // Left wall
    addBox(group, 0.055, 0.36, 0.46, agedOakMat,  0.422, 0.26, 0);   // Right wall
    addBox(group, 0.80, 0.04, 0.46, interiorMat, 0, 0.24, 0);        // Inner velvet/dark bed

    // Interior treasure pile (gold ingots, coins & relic gems clearly visible when lid opens!)
    addBox(group, 0.68, 0.07, 0.34, goldCoinMat, 0, 0.28, 0);
    addBox(group, 0.22, 0.06, 0.12, goldCoinMat, -0.18, 0.33, 0.04, 0, 0.25, 0.12);
    addBox(group, 0.20, 0.06, 0.11, goldCoinMat,  0.16, 0.33, -0.03, 0, -0.30, -0.10);
    addBox(group, 0.07, 0.07, 0.07, gemMat, 0.02, 0.35, 0.05, 0.4, 0.6, 0.2, false, false);
    addBox(group, 0.06, 0.06, 0.06, glowMat, -0.08, 0.34, -0.06, 0.2, 0.5, 0.4, false, false);

    // Forged iron corner L-brackets & side carrying rings
    for (let sx = -1; sx <= 1; sx += 2) {
        for (let sz = -1; sz <= 1; sz += 2) {
            addBox(group, 0.075, 0.40, 0.075, ironMat, sx * 0.435, 0.245, sz * 0.265);
            addBox(group, 0.022, 0.022, 0.086, brassMat, sx * 0.435, 0.13, sz * 0.265);
            addBox(group, 0.022, 0.022, 0.086, brassMat, sx * 0.435, 0.36, sz * 0.265);
        }
        addBox(group, 0.035, 0.07, 0.07, ironMat, sx * 0.465, 0.26, 0);
        const ring = new THREE.Mesh(new THREE.BoxGeometry(((0.055) * 1.85), ((0.013) * 2.2), ((0.055) * 1.85)), brassMat);
        ring.position.set(sx * 0.485, 0.22, 0);
        ring.rotation.y = Math.PI / 2;
        ring.castShadow = true;
        group.add(ring);
    }

    // Lower base iron rim band & 4 separate upper perimeter iron rim strips (leaves interior 100% open!)
    addBox(group, 0.93, 0.045, 0.59, ironMat, 0, 0.065, 0);
    addBox(group, 0.93, 0.036, 0.072, ironMat, 0, 0.425,  0.258);    // Front perimeter rim
    addBox(group, 0.93, 0.036, 0.072, ironMat, 0, 0.425, -0.258);    // Back perimeter rim
    addBox(group, 0.072, 0.036, 0.445, ironMat, -0.429, 0.425, 0);   // Left perimeter rim
    addBox(group, 0.072, 0.036, 0.445, ironMat,  0.429, 0.425, 0);   // Right perimeter rim

    // Split exterior vertical brass straps (front & back only — nothing slices through hollow interior!)
    for (let sx = -1; sx <= 1; sx += 2) {
        addBox(group, 0.065, 0.38, 0.026, brassMat, sx * 0.25, 0.245,  0.285);
        addBox(group, 0.065, 0.38, 0.026, brassMat, sx * 0.25, 0.245, -0.285);
        // Back hinge knuckles at y = 0.44, z = -0.29
        addCyl(group, 0.024, 0.024, 0.095, 8, ironMat, sx * 0.25, 0.44, -0.29, 0, 0, Math.PI / 2);
    }

    // Glowing golden-amber rune lock clasp on front center
    addBox(group, 0.17, 0.17, 0.036, ironMat, 0, 0.36, 0.290);
    addBox(group, 0.14, 0.14, 0.040, brassMat, 0, 0.36, 0.294);
    addBox(group, 0.068, 0.068, 0.046, glowMat, 0, 0.36, 0.300, 0, 0, Math.PI / 4, false, false);
    addBox(group, 0.022, 0.11, 0.044, glowMat, 0, 0.36, 0.299, 0, 0, 0, false, false);

    // Subtle warm PointLight radiating from the rune clasp
    const light = new THREE.PointLight(0xffaa33, 0.42, 4.5, 1.8);
    light.position.set(0, 0.42, 0.42);
    group.add(light);

    // Domed arched lid mounted on lidPivot at back hinge (y = 0.44, z = -0.29)
    // Rotating lidPivot.rotation.x = -0.95 swings the front of the lid cleanly UP & BACK!
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.44, -0.29);
    group.add(lidPivot);

    // Lid rim frame collar (centered at local z = +0.29)
    addBox(lidPivot, 0.94, 0.052, 0.60, ironMat, 0, 0.026, 0.29);

    // Barrel-vaulted domed oak lid (horizontal half-cylinder)
    const domeGeo = new THREE.BoxGeometry((Math.max(0.28, 0.28) * 1.72), 0.89, (Math.max(0.28, 0.28) * 1.72));
    const domeMesh = new THREE.Mesh(domeGeo, agedOakMat);
    domeMesh.position.set(0, 0.04, 0.29);
    domeMesh.rotation.z = Math.PI / 2;
    domeMesh.scale.set(0.84, 1.0, 1.0);
    domeMesh.castShadow = true;
    domeMesh.receiveShadow = true;
    lidPivot.add(domeMesh);

    // Solid iron end-cap arch plates & twin arched brass straps following the dome curvature
    for (let sx = -1; sx <= 1; sx += 2) {
        const capGeo = new THREE.BoxGeometry((Math.max(0.292, 0.292) * 1.72), 0.045, (Math.max(0.292, 0.292) * 1.72));
        const capMesh = new THREE.Mesh(capGeo, ironMat);
        capMesh.position.set(sx * 0.445, 0.04, 0.29);
        capMesh.rotation.z = Math.PI / 2;
        capMesh.scale.set(0.85, 1.0, 1.0);
        capMesh.castShadow = true;
        lidPivot.add(capMesh);

        const strapGeo = new THREE.BoxGeometry((Math.max(0.295, 0.295) * 1.72), 0.068, (Math.max(0.295, 0.295) * 1.72));
        const strapMesh = new THREE.Mesh(strapGeo, brassMat);
        strapMesh.position.set(sx * 0.25, 0.04, 0.29);
        strapMesh.rotation.z = Math.PI / 2;
        strapMesh.scale.set(0.86, 1.0, 1.0);
        strapMesh.castShadow = true;
        lidPivot.add(strapMesh);
    }

    // Center crest brass ridge bar along the apex of the dome
    addBox(lidPivot, 0.90, 0.028, 0.052, brassMat, 0, 0.282, 0.29);

    // Front lid hasp tongue offset cleanly out to local z = 0.614 (world z = +0.324 -> clears lock plate!)
    addBox(lidPivot, 0.085, 0.11, 0.024, brassMat, 0, -0.01, 0.614);
    addBox(lidPivot, 0.042, 0.042, 0.016, glowMat, 0, -0.025, 0.629, 0, 0, Math.PI / 4, false, false);

    return { group, lidPivot, glowMat, light };
}

// ============================================================================
// 5. WEARABLE SURVIVAL SHIELD (tier = 'wood' | 'iron', ~0.42m x 0.50m x 0.06m)
// ============================================================================
function buildShieldMesh(tier, textures) {
    const tex = textures || {};
    const shieldTier = tier || 'wood';
    const group = new THREE.Group();

    const leatherMat     = matLambert(0x4a2c17);
    const leatherDarkMat = matLambert(0x2e1b0e);
    const ironDarkMat    = matPhong(0x363d47, 55);
    const ironRivMat     = matPhong(0x697485, 75);
    const brassMat       = matPhong(0xd2a442, 85);

    if (shieldTier === 'bronze') {
        const bronzeFace = matPhong(0xb0802e, 75);
        const bronzeRim  = matPhong(0xf2cf7e, 85);
        addCyl(group, 0.21, 0.21, 0.024, 14, bronzeFace, 0, 0, 0, Math.PI / 2, 0, 0);
        addCyl(group, 0.225, 0.225, 0.016, 14, bronzeRim, 0, 0, -0.004, Math.PI / 2, 0, 0);
        addCyl(group, 0.075, 0.045, 0.045, 10, bronzeRim, 0, 0, 0.025, Math.PI / 2, 0, 0);
        for (let r = 0; r < 8; r++) {
            const ang = (r / 8) * Math.PI * 2;
            addBox(group, 0.016, 0.016, 0.026, ironRivMat, Math.cos(ang) * 0.175, Math.sin(ang) * 0.175, 0.008);
        }
        addBox(group, 0.044, 0.16, 0.032, leatherMat, -0.06, 0.01, -0.024);
        addBox(group, 0.036, 0.14, 0.038, leatherDarkMat, 0.065, 0.01, -0.026);
        return group;
    }

    if (shieldTier === 'obsidian') {
        const obsFace = matPhong(0x2e1a4d, 95);
        const obsEdge = matPhong(0x6d28d9, 90);
        for (let sx = -1; sx <= 1; sx += 2) {
            addBox(group, 0.19, 0.26, 0.024, obsFace, sx * 0.09, 0.08, 0.008, 0, sx * 0.12, 0);
            addBox(group, 0.13, 0.18, 0.024, obsFace, sx * 0.05, -0.11, 0.006, 0, sx * 0.12, -sx * 0.34);
        }
        addBox(group, 0.055, 0.44, 0.032, obsEdge, 0, 0.0, 0.016);
        addBox(group, 0.09, 0.09, 0.032, brassMat, 0, 0.05, 0.028, 0, 0, Math.PI / 4);
        addBox(group, 0.048, 0.048, 0.040, obsEdge, 0, 0.05, 0.034, 0, 0, Math.PI / 4);
        addBox(group, 0.40, 0.030, 0.038, brassMat, 0, 0.215, 0.008);
        addBox(group, 0.044, 0.16, 0.032, leatherMat, -0.06, 0.02, -0.024);
        addBox(group, 0.036, 0.14, 0.038, leatherDarkMat, 0.065, 0.02, -0.026);
        return group;
    }

    if (shieldTier === 'iron' || shieldTier === 'steel') {
        // FORGED IRON / STEEL HEATER & TOWER SHIELD (~0.42m x 0.50m x 0.06m, convex around arm facing +Z)
        const isSteel = shieldTier === 'steel';
        const steelFaceMat = matPhong(isSteel ? 0x3b495e : 0x8894a4, isSteel ? 105 : 80);
        const steelMidMat  = matPhong(isSteel ? 0x263142 : 0x6b7788, isSteel ? 90 : 70);
        const steelRimMat  = matPhong(isSteel ? 0x93c5fd : 0x3b4452, isSteel ? 95 : 65);
        const emblemMat    = isSteel ? steelRimMat : brassMat;

        // Convex bowed heater shield halves (ry = +sx * 0.10 sweeps outer edges back toward -Z!)
        // Lower plates taper cleanly inward (rz = -sx * 0.20, -sx * 0.42) inside the rim
        for (let sx = -1; sx <= 1; sx += 2) {
            addBox(group, 0.20, 0.24, 0.026, steelFaceMat, sx * 0.095, 0.11, 0.008, 0, sx * 0.10, 0);
            addBox(group, 0.165, 0.14, 0.025, steelMidMat, sx * 0.078, -0.06, 0.006, 0, sx * 0.10, -sx * 0.20);
            addBox(group, 0.105, 0.13, 0.024, steelFaceMat, sx * 0.044, -0.17, 0.004, 0, sx * 0.10, -sx * 0.42);
        }
        // Central vertical spine ridge & pointed lower finial
        addBox(group, 0.055, 0.44, 0.030, steelFaceMat, 0, 0.01, 0.016);
        addBox(group, 0.070, 0.070, 0.028, steelRimMat, 0, -0.215, 0.012, 0, 0, Math.PI / 4);

        // Beveled forged-iron outer rim border following convex curve (ry = +sx * 0.10)
        addBox(group, 0.415, 0.034, 0.042, steelRimMat, 0, 0.232, 0.008);
        for (let sx = -1; sx <= 1; sx += 2) {
            addBox(group, 0.032, 0.245, 0.040, steelRimMat, sx * 0.198, 0.115, 0.000, 0, sx * 0.10, 0);
            addBox(group, 0.032, 0.155, 0.038, steelRimMat, sx * 0.165, -0.065, 0.002, 0, sx * 0.10, -sx * 0.34);
            addBox(group, 0.032, 0.155, 0.038, steelRimMat, sx * 0.078, -0.185, 0.006, 0, sx * 0.10, -sx * 0.62);
            // Edge rivets
            addBox(group, 0.016, 0.016, 0.048, ironRivMat, sx * 0.16, 0.232, 0.010);
            addBox(group, 0.016, 0.016, 0.048, ironRivMat, sx * 0.195, 0.04, 0.002);
            addBox(group, 0.016, 0.016, 0.048, ironRivMat, sx * 0.145, -0.10, 0.004);
        }

        // Embossed brushed-brass/steel heraldic cross & chevron emblem on +Z face
        addBox(group, 0.042, 0.36, 0.014, emblemMat, 0, 0.015, 0.032);
        addBox(group, 0.28, 0.042, 0.014, emblemMat, 0, 0.085, 0.028);
        for (let sx = -1; sx <= 1; sx += 2) {
            addBox(group, 0.12, 0.026, 0.013, emblemMat, sx * 0.055, -0.045, 0.028, 0, sx * 0.10, -sx * 0.52);
        }
        // Central diamond heraldic boss stud
        addBox(group, 0.068, 0.068, 0.026, emblemMat, 0, 0.085, 0.036, 0, 0, Math.PI / 4);
        addBox(group, 0.034, 0.034, 0.032, ironRivMat, 0, 0.085, 0.040, 0, 0, Math.PI / 4);

        // Dark leather backing & rear forearm/hand grip straps (-Z side)
        addBox(group, 0.32, 0.34, 0.018, leatherDarkMat, 0, 0.04, -0.014);
        addBox(group, 0.045, 0.16, 0.032, leatherMat, -0.06, 0.06, -0.032);
        addBox(group, 0.036, 0.14, 0.038, leatherMat,  0.07, 0.05, -0.034);
        addBox(group, 0.054, 0.022, 0.038, brassMat,  -0.06, 0.06, -0.036);
    } else {
        // PLANKED OAK ROUND/KITE SHIELD (~0.42m x 0.48m x 0.06m, centered at origin facing +Z)
        const plankMats = [
            matLambert(0x7c5029, tex.bark),
            matLambert(0x6c4320, tex.bark),
            matLambert(0x885a31, tex.bark)
        ];

        // 5 vertical oak planks trimmed cleanly INSIDE the curved iron rim (zero corner protrusion!)
        const plankHs = [0.16, 0.34, 0.44, 0.34, 0.16];
        const plankYs = [0.015, 0.005, 0.00, 0.005, 0.015];
        for (let i = 0; i < 5; i++) {
            const px = (i - 2) * 0.078;
            addBox(group, 0.074, plankHs[i], 0.026, plankMats[i % plankMats.length], px, plankYs[i], 0);
        }

        // Curved forged-iron octagonal rim segments wrapping the perimeter
        const rimPts = [
            [ 0.00,  0.235],
            [ 0.14,  0.205],
            [ 0.205, 0.085],
            [ 0.195,-0.065],
            [ 0.115,-0.185],
            [ 0.00, -0.238],
            [-0.115,-0.185],
            [-0.195,-0.065],
            [-0.205, 0.085],
            [-0.14,  0.205]
        ];
        for (let i = 0; i < rimPts.length; i++) {
            const a = rimPts[i];
            const b = rimPts[(i + 1) % rimPts.length];
            const dx = b[0] - a[0];
            const dy = b[1] - a[1];
            const segLen = Math.sqrt(dx * dx + dy * dy) + 0.018;
            const ang = Math.atan2(dy, dx);
            addBox(group, segLen, 0.032, 0.042, ironDarkMat, (a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, 0.002, 0, 0, ang);
            addBox(group, 0.018, 0.018, 0.048, ironRivMat, a[0] * 0.94, a[1] * 0.94, 0.004);
        }

        // Reinforcing iron cross-straps behind boss
        addBox(group, 0.36, 0.032, 0.010, ironDarkMat, 0, 0.01, 0.016);
        addBox(group, 0.032, 0.40, 0.010, ironDarkMat, 0, 0.00, 0.016);

        // Domed forged-iron central boss with flanged rivet ring
        addCyl(group, 0.082, 0.086, 0.016, 10, ironDarkMat, 0, 0.01, 0.018, Math.PI / 2, 0, 0);
        const bossGeo = new THREE.BoxGeometry(((0.064) * 1.72), ((0.064) * 1.72), ((0.064) * 1.72));
        const bossMesh = new THREE.Mesh(bossGeo, ironRivMat);
        bossMesh.position.set(0, 0.01, 0.022);
        bossMesh.rotation.x = Math.PI / 2;
        bossMesh.scale.set(1.0, 0.72, 1.0);
        bossMesh.castShadow = true;
        bossMesh.receiveShadow = true;
        group.add(bossMesh);
        for (let r = 0; r < 6; r++) {
            const ang = (r / 6) * Math.PI * 2;
            addBox(group, 0.014, 0.014, 0.016, brassMat, Math.cos(ang) * 0.072, 0.01 + Math.sin(ang) * 0.072, 0.024);
        }

        // Rear oak reinforcement battens & leather grip straps (-Z side)
        addBox(group, 0.30, 0.042, 0.018, plankMats[1], 0,  0.11, -0.018);
        addBox(group, 0.30, 0.042, 0.018, plankMats[1], 0, -0.09, -0.018);
        addBox(group, 0.044, 0.16, 0.032, leatherMat, -0.06, 0.01, -0.032);
        addBox(group, 0.036, 0.14, 0.038, leatherDarkMat, 0.065, 0.01, -0.034);
        addBox(group, 0.052, 0.022, 0.038, brassMat, -0.06, 0.01, -0.036);
    }

    return group;
}

// ============================================================================
// 6. ANCIENT RUIN SENTINEL (2.25m Tall Articulated Golem, Grounded at y = 0)
// ============================================================================
function buildRuinSentinelMesh(textures) {
    const tex = textures || {};
    const group = new THREE.Group();

    const graniteMat     = matLambert(0x6e7378, tex.carvedStone);
    const graniteDark    = matLambert(0x4b5057, tex.carvedStone);
    const graniteLight   = matLambert(0x8a9096, tex.carvedStone);
    const mossMat        = matLambert(0x4a693e, tex.terrain);
    const ironMat        = matPhong(0x2f353f, 60);
    const steelEdgeMat   = matPhong(0xaab4c2, 85);
    const brassMat       = matPhong(0xb88f3b, 75);
    const darkCavityMat  = matLambert(0x16191e);
    const coreMat        = new THREE.MeshBasicMaterial({ color: 0xffa822 });
    const coreCrystalMat = new THREE.MeshBasicMaterial({ color: 0xffa822, transparent: true, opacity: 0.55 });
    const coreInnerMat   = new THREE.MeshBasicMaterial({ color: 0xffe48a });

    // --- LEGS (Pivoting cleanly at hip y = 0.88, bottom of feet at y = -0.88 -> world y = 0) ---
    const buildSentinelLeg = (side) => {
        const leg = new THREE.Group();
        leg.position.set(side * 0.24, 0.88, 0);

        addBox(leg, 0.22, 0.14, 0.22, ironMat, 0, -0.06, 0);
        addBox(leg, 0.26, 0.34, 0.27, graniteMat, 0, -0.22, 0);
        addBox(leg, 0.28, 0.06, 0.29, graniteDark, 0, -0.14, 0);
        addBox(leg, 0.28, 0.16, 0.29, graniteLight, 0, -0.43, 0.02);
        addBox(leg, 0.16, 0.12, 0.06, ironMat, 0, -0.43, 0.16);
        if (side < 0) addBox(leg, 0.14, 0.10, 0.05, mossMat, -0.10, -0.41, 0.13);
        addBox(leg, 0.24, 0.32, 0.26, graniteMat, 0, -0.64, 0);
        addBox(leg, 0.04, 0.20, 0.03, coreMat, 0, -0.64, 0.132, 0, 0, 0, false, false);
        addBox(leg, 0.26, 0.055, 0.28, ironMat, 0, -0.75, 0);
        addBox(leg, 0.28, 0.12, 0.37, graniteDark, 0, -0.82, 0.055);
        addBox(leg, 0.22, 0.07, 0.11, ironMat, 0, -0.845, 0.22);

        group.add(leg);
        return leg;
    };
    const legL = buildSentinelLeg(-1);
    const legR = buildSentinelLeg(1);

    // --- TORSO (Pivoted at center y = 1.32) ---
    const torso = new THREE.Group();
    torso.position.set(0, 1.32, 0);
    group.add(torso);

    // Waist girdle & armored tasset skirts over hips
    addBox(torso, 0.56, 0.20, 0.36, graniteDark, 0, -0.34, 0);
    addBox(torso, 0.60, 0.07, 0.40, ironMat, 0, -0.28, 0);
    addBox(torso, 0.24, 0.24, 0.06, graniteMat, 0, -0.44, 0.19);
    addBox(torso, 0.10, 0.10, 0.07, brassMat, 0, -0.30, 0.20, 0, 0, Math.PI / 4);
    for (let sx = -1; sx <= 1; sx += 2) {
        addBox(torso, 0.07, 0.26, 0.32, graniteMat, sx * 0.33, -0.42, 0, 0, 0, -sx * 0.14);
    }

    // Massive chiseled granite chest block & layered pectoral plates
    addBox(torso, 0.78, 0.62, 0.44, graniteMat, 0, 0.06, 0);
    addBox(torso, 0.84, 0.14, 0.48, graniteLight, 0, 0.32, 0);
    for (let sx = -1; sx <= 1; sx += 2) {
        addBox(torso, 0.26, 0.38, 0.10, graniteLight, sx * 0.25, 0.10, 0.22, 0, -sx * 0.14, 0);
        addBox(torso, 0.16, 0.14, 0.08, mossMat, sx * 0.31, 0.26, 0.18);
        // Solid forged-iron shoulder axles & ball joints bridging x = ±0.38 to ±0.50 (zero air gap!)
        addCyl(torso, 0.092, 0.092, 0.16, 8, ironMat, sx * 0.44, 0.30, 0, 0, 0, Math.PI / 2);
        const sBall = new THREE.Mesh(new THREE.BoxGeometry(((0.115) * 1.72), ((0.115) * 1.72), ((0.115) * 1.72)), ironMat);
        sBall.position.set(sx * 0.49, 0.30, 0);
        sBall.castShadow = true;
        sBall.receiveShadow = true;
        torso.add(sBall);
    }

    // Recessed dark chest cavity + translucent amber outer crystal revealing hot bright inner core!
    addBox(torso, 0.26, 0.28, 0.08, darkCavityMat, 0, 0.09, 0.20);
    addBox(torso, 0.32, 0.055, 0.10, ironMat, 0,  0.24, 0.21);
    addBox(torso, 0.32, 0.055, 0.10, ironMat, 0, -0.06, 0.21);
    addBox(torso, 0.055, 0.30, 0.10, ironMat, -0.14, 0.09, 0.21);
    addBox(torso, 0.055, 0.30, 0.10, ironMat,  0.14, 0.09, 0.21);

    const coreInner = new THREE.Mesh(new THREE.BoxGeometry(((0.072) * 1.72), ((0.072) * 1.72), ((0.072) * 1.72)), coreInnerMat);
    coreInner.position.set(0, 0.09, 0.255);
    coreInner.scale.set(0.80, 1.12, 0.60);
    torso.add(coreInner);

    const coreCrystal = new THREE.Mesh(new THREE.BoxGeometry(((0.118) * 1.72), ((0.118) * 1.72), ((0.118) * 1.72)), coreCrystalMat);
    coreCrystal.position.set(0, 0.09, 0.238);
    coreCrystal.scale.set(0.86, 1.18, 0.68);
    torso.add(coreCrystal);

    const coreLight = new THREE.PointLight(0xff9d24, 0.58, 6.0, 1.8);
    coreLight.position.set(0, 0.09, 0.40);
    torso.add(coreLight);

    // Back dorsal granite monolith & glowing power vents
    addBox(torso, 0.48, 0.50, 0.14, graniteDark, 0, 0.10, -0.26);
    addBox(torso, 0.20, 0.36, 0.08, ironMat, 0, 0.12, -0.34);
    addBox(torso, 0.05, 0.26, 0.05, coreMat, 0, 0.12, -0.37, 0, 0, 0, false, false);
    addBox(torso, 0.42, 0.11, 0.38, graniteDark, 0, 0.41, 0);

    // --- HEAD (Pivoting cleanly at neck y = 1.76, crest/horns reaching y = 2.25m) ---
    const head = new THREE.Group();
    head.position.set(0, 1.76, 0);
    group.add(head);

    addBox(head, 0.34, 0.33, 0.34, graniteMat, 0, 0.18, 0);
    addBox(head, 0.38, 0.09, 0.38, graniteLight, 0, 0.30, 0.02);
    addBox(head, 0.30, 0.11, 0.35, graniteDark, 0, 0.06, 0.01);
    addBox(head, 0.28, 0.085, 0.06, darkCavityMat, 0, 0.19, 0.155);
    addBox(head, 0.085, 0.042, 0.04, coreMat, -0.075, 0.19, 0.175, 0, 0, -0.12, false, false);
    addBox(head, 0.085, 0.042, 0.04, coreMat,  0.075, 0.19, 0.175, 0, 0,  0.12, false, false);
    addBox(head, 0.042, 0.14, 0.05, ironMat, 0, 0.17, 0.182);
    addBox(head, 0.12, 0.08, 0.36, ironMat, 0, 0.37, -0.01);
    addBox(head, 0.14, 0.06, 0.18, mossMat, 0.08, 0.36, -0.08);
    for (let sx = -1; sx <= 1; sx += 2) {
        addBox(head, 0.09, 0.14, 0.09, graniteDark, sx * 0.20, 0.33, 0.02, 0.12, 0, -sx * 0.38);
        addBox(head, 0.065, 0.14, 0.065, ironMat,   sx * 0.24, 0.42, 0.05, 0.18, 0, -sx * 0.18);
        addCone(head, 0.036, 0.09, 6, graniteLight, sx * 0.25, 0.465, 0.065, 0.18, 0, -sx * 0.10);
    }

    // --- ARMS (Pivoting cleanly at shoulders x = ±0.50, y = 1.62 — seated solidly on iron shoulder balls) ---
    const buildSentinelArm = (side) => {
        const arm = new THREE.Group();
        arm.position.set(side * 0.50, 1.62, 0);

        // Articulated tiered stone & iron shoulder pauldron
        addBox(arm, 0.34, 0.20, 0.38, graniteLight, side * 0.05, 0.04, 0, 0, 0, -side * 0.18);
        addBox(arm, 0.38, 0.08, 0.40, ironMat,      side * 0.07, 0.12, 0, 0, 0, -side * 0.18);
        addBox(arm, 0.28, 0.12, 0.34, graniteDark,  side * 0.06, -0.06, 0, 0, 0, -side * 0.12);
        if (side > 0) addBox(arm, 0.16, 0.06, 0.22, mossMat, 0.09, 0.16, -0.04);

        // Upper stone arm & forged iron elbow ring
        addBox(arm, 0.20, 0.28, 0.22, graniteMat, side * 0.02, -0.24, 0);
        addBox(arm, 0.22, 0.09, 0.24, ironMat,    side * 0.02, -0.40, 0);

        // Heavy armored forearm vambrace with glowing rune slit
        addBox(arm, 0.24, 0.32, 0.26, graniteDark, side * 0.02, -0.58, 0.01);
        addBox(arm, 0.04, 0.18, 0.04, coreMat, side * 0.142, -0.58, 0.01, 0, 0, 0, false, false);
        addBox(arm, 0.26, 0.055, 0.28, brassMat, side * 0.02, -0.71, 0.01);

        // Massive gauntleted stone fist
        addBox(arm, 0.22, 0.18, 0.22, ironMat, side * 0.02, -0.82, 0.02);

        group.add(arm);
        return arm;
    };
    const armL = buildSentinelArm(-1);
    const armR = buildSentinelArm(1);

    // --- FORGED RUNIC HALBERD / MACE IN armR ---
    const halberd = new THREE.Group();
    halberd.position.set(0.04, -0.82, 0.08);
    halberd.rotation.x = Math.PI * 0.42;
    armR.add(halberd);

    addCyl(halberd, 0.028, 0.030, 1.85, 8, ironMat, 0, 0.36, 0);
    addCyl(halberd, 0.036, 0.036, 0.24, 8, brassMat, 0, 0.02, 0);
    addCone(halberd, 0.042, 0.14, 6, ironMat, 0, -0.60, 0, Math.PI, 0, 0);

    addBox(halberd, 0.10, 0.24, 0.12, ironMat, 0, 1.18, 0);
    addBox(halberd, 0.12, 0.055, 0.14, brassMat, 0, 1.05, 0);
    addBox(halberd, 0.12, 0.055, 0.14, brassMat, 0, 1.31, 0);
    addBox(halberd, 0.036, 0.38, 0.24, ironMat,      0, 1.16, 0.16);
    addBox(halberd, 0.018, 0.44, 0.10, steelEdgeMat, 0, 1.15, 0.30);
    addBox(halberd, 0.044, 0.16, 0.06, coreMat, 0, 1.17, 0.16, 0, 0, 0, false, false);
    addBox(halberd, 0.040, 0.085, 0.20, ironMat,      0, 1.21, -0.14, -0.24, 0, 0);
    addCone(halberd, 0.042, 0.14, 4, steelEdgeMat,    0, 1.17, -0.27, -Math.PI * 0.58, 0, 0);
    addCone(halberd, 0.052, 0.30, 4, steelEdgeMat,    0, 1.47, 0);

    return {
        group,
        limbs: { head, torso, armL, armR, legL, legR, coreLight, coreMat }
    };
}

// ============================================================================
// 7. SUBTERRANEAN CAVE STALKER (~1.05m Tall, ~1.35m Long, Grounded at y = 0)
// ============================================================================
function buildCaveStalkerMesh(textures) {
    const tex = textures || {};
    const group = new THREE.Group();

    const chitinDark   = matPhong(0x232933, 45, tex.carvedStone);
    const chitinMid    = matPhong(0x313a48, 55, tex.carvedStone);
    const chitinRidge  = matPhong(0x181d24, 70);
    const underbelly   = matLambert(0x4a5564);
    const fangMat      = matLambert(0xd6d2c4);
    const mineralMat   = matPhong(0x1f3644, 90);
    const eyeMat       = new THREE.MeshBasicMaterial({ color: 0x67f2ff });

    // --- HUNCHED SEGMENTED CARAPACE TORSO (centered at y = 0.56, z = -0.05) ---
    const torso = new THREE.Group();
    torso.position.set(0, 0.56, -0.05);
    group.add(torso);

    const segs = [
        { z:  0.26, y:  0.08, w: 0.56, h: 0.30, d: 0.34, rx:  0.14, mat: chitinDark },
        { z:  0.00, y:  0.11, w: 0.50, h: 0.28, d: 0.32, rx: -0.06, mat: chitinMid  },
        { z: -0.26, y:  0.04, w: 0.40, h: 0.24, d: 0.30, rx: -0.22, mat: chitinDark },
        { z: -0.50, y: -0.06, w: 0.28, h: 0.18, d: 0.26, rx: -0.32, mat: chitinMid  }
    ];
    for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        addBox(torso, s.w, s.h, s.d, s.mat, 0, s.y, s.z, s.rx, 0, 0);
        addBox(torso, s.w + 0.06, 0.07, s.d * 0.72, chitinRidge, 0, s.y + s.h * 0.36, s.z - 0.02, s.rx, 0, 0);
        addBox(torso, s.w * 0.74, 0.09, s.d * 0.85, underbelly, 0, s.y - s.h * 0.42, s.z, s.rx, 0, 0);
    }
    addCone(torso, 0.095, 0.28, 6, chitinRidge, 0, -0.12, -0.68, -Math.PI * 0.62, 0, 0);

    // Jagged dorsal mineral spines rising along the back ridge
    const spineSpecs = [
        { x:  0.00, y: 0.33, z:  0.24, r: 0.065, h: 0.26, rx: -0.28, rz:  0.00, glow: true  },
        { x: -0.14, y: 0.28, z:  0.18, r: 0.048, h: 0.20, rx: -0.22, rz:  0.34, glow: false },
        { x:  0.14, y: 0.28, z:  0.18, r: 0.048, h: 0.20, rx: -0.22, rz: -0.34, glow: false },
        { x:  0.00, y: 0.36, z:  0.00, r: 0.072, h: 0.30, rx: -0.35, rz:  0.00, glow: true  },
        { x:  0.00, y: 0.26, z: -0.24, r: 0.058, h: 0.24, rx: -0.45, rz:  0.00, glow: false },
        { x:  0.00, y: 0.12, z: -0.46, r: 0.045, h: 0.18, rx: -0.58, rz:  0.00, glow: false }
    ];
    for (let i = 0; i < spineSpecs.length; i++) {
        const sp = spineSpecs[i];
        addCone(torso, sp.r, sp.h, 5, mineralMat, sp.x, sp.y, sp.z, sp.rx, 0, sp.rz);
        if (sp.glow) {
            addCone(torso, sp.r * 0.42, sp.h * 0.62, 4, eyeMat, sp.x, sp.y - 0.01, sp.z + 0.02, sp.rx, 0, sp.rz, false, false);
        }
    }

    // --- PREDATORY HEAD & ARTICULATED SNAPPING LOWER JAW ---
    const head = new THREE.Group();
    head.position.set(0, 0.58, 0.34);
    group.add(head);

    addBox(head, 0.34, 0.19, 0.30, chitinDark,  0,  0.04, 0.12, 0.08, 0, 0);
    addBox(head, 0.26, 0.12, 0.22, chitinMid,   0,  0.02, 0.26, 0.14, 0, 0);
    addBox(head, 0.38, 0.07, 0.24, chitinRidge, 0,  0.13, 0.10, 0.16, 0, 0);
    for (let sx = -1; sx <= 1; sx += 2) {
        addCone(head, 0.045, 0.22, 5, chitinRidge, sx * 0.21, 0.09, 0.02, -0.85, sx * 0.35, -sx * 0.45);
    }
    for (let sx = -1; sx <= 1; sx += 2) {
        addBox(head, 0.068, 0.036, 0.038, eyeMat, sx * 0.095, 0.068, 0.275, 0, sx * 0.25, -sx * 0.22, false, false);
        addBox(head, 0.032, 0.024, 0.032, eyeMat, sx * 0.145, 0.088, 0.215, 0, sx * 0.40, 0, false, false);
        addBox(head, 0.026, 0.020, 0.028, eyeMat, sx * 0.045, 0.096, 0.265, 0, 0, 0, false, false);
    }
    for (let sx = -1; sx <= 1; sx += 2) {
        addCone(head, 0.018, 0.075, 4, fangMat, sx * 0.095, -0.055, 0.31, Math.PI, 0, 0);
        addCone(head, 0.014, 0.055, 4, fangMat, sx * 0.045, -0.050, 0.34, Math.PI, 0, 0);
    }

    const jaw = new THREE.Group();
    jaw.position.set(0, -0.055, 0.05);
    head.add(jaw);

    addBox(jaw, 0.24, 0.082, 0.28, chitinDark,  0, -0.025, 0.14);
    addBox(jaw, 0.18, 0.045, 0.12, chitinRidge, 0, -0.058, 0.24, -0.25, 0, 0);
    for (let sx = -1; sx <= 1; sx += 2) {
        addCone(jaw, 0.017, 0.070, 4, fangMat, sx * 0.082, 0.045, 0.24);
        addCone(jaw, 0.014, 0.052, 4, fangMat, sx * 0.038, 0.040, 0.27);
    }

    // --- 4 ARTICULATED MULTI-SEGMENT CRAWLER LEGS (Feet grounded cleanly at y = 0) ---
    const buildCrawlerLeg = (sx, socketX, socketY, socketZ, zReach, xReachBoost) => {
        const leg = new THREE.Group();
        leg.position.set(sx * socketX, socketY, socketZ);

        // Coxa body socket joint embedded solidly inside torso carapace
        addBox(leg, 0.12, 0.12, 0.14, chitinRidge, 0, 0, 0);

        const kx = sx * (0.25 + (xReachBoost || 0));
        const ky = 0.16;
        const kz = zReach * 0.10;

        const ax = sx * (0.38 + (xReachBoost || 0));
        const ay = -socketY + 0.08;
        const az = zReach * 0.18;

        addLimbSegment(leg, 0, 0, 0, kx, ky, kz, 0.048, 0.062, 6, chitinDark);
        addLimbSegment(leg, kx, ky, kz, ax, ay, az, 0.036, 0.050, 6, chitinMid);

        addBox(leg, 0.10, 0.10, 0.11, chitinRidge, kx, ky, kz);
        addCone(leg, 0.036, 0.13, 5, mineralMat, kx + sx * 0.02, ky + 0.08, kz, 0, 0, -sx * 0.32);

        const footY = -socketY;
        addLimbSegment(leg, ax, ay, az, ax + sx * 0.03, footY + 0.025, az + 0.03, 0.024, 0.034, 6, chitinRidge);
        addBox(leg, 0.032, 0.038, 0.11, chitinRidge, ax + sx * 0.01, footY + 0.019, az + 0.06, 0, sx * 0.20, 0);
        addBox(leg, 0.030, 0.036, 0.10, chitinRidge, ax + sx * 0.06, footY + 0.018, az + 0.05, 0, sx * -0.18, 0);
        addBox(leg, 0.026, 0.032, 0.07, fangMat,     ax + sx * 0.03, footY + 0.016, az - 0.02);

        group.add(leg);
        return leg;
    };

    const legFL = buildCrawlerLeg(-1, 0.25, 0.54,  0.22,  1.0, 0.00);
    const legFR = buildCrawlerLeg( 1, 0.25, 0.54,  0.22,  1.0, 0.00);
    // Rear leg pivots pulled inward to x = ±0.20 with +0.05 reach boost so sockets never detach
    const legBL = buildCrawlerLeg(-1, 0.20, 0.48, -0.30, -1.0, 0.05);
    const legBR = buildCrawlerLeg( 1, 0.20, 0.48, -0.30, -1.0, 0.05);

    return {
        group,
        limbs: { head, jaw, torso, legFL, legFR, legBL, legBR, eyeMat }
    };
}

// Export all 7 procedural model builders to window.AE
Object.assign(window.AE, {
    buildSlopedRoofMesh,
    buildFenceGateMesh,
    buildCampBedMesh,
    buildRelicChestMesh,
    buildShieldMesh,
    buildRuinSentinelMesh,
    buildCaveStalkerMesh
});

})();
