// Module: src/world/v7Models.js
(function() {
    window.AE = window.AE || {};

// ============================================================================
// AETHELGARD v7.0 — Stylized Procedural 3D Models (Three.js r128)
// Aquatic Fauna (4), Overhauled Dungeon Enemies & Boss (3), Homestead Props (7)
// Sculpted Lathe/Extrude/Torus/Dodecahedron silhouettes, zero external textures.
// ============================================================================

const _UP = new THREE.Vector3(0, 1, 0);
const _vDir = new THREE.Vector3();
const _vMid = new THREE.Vector3();

function inferV7Map(color, map, isPhong, extra) {
    const MT = window.AE && window.AE.MT;
    if (!MT) return { color: color, map: map || null };
    if (extra && extra._hint) {
        const [kind, style] = extra._hint.split(':');
        if (kind === 'scales') return { color: 0xffffff, map: MT.scalesTex(color, null, style || 'fish') };
        if (kind === 'fur') return { color: 0xffffff, map: MT.furTex(color, null, style || 'short') };
        if (kind === 'stone') return { color: 0xffffff, map: MT.stoneTex(color, null, style || 'runestone') };
        if (kind === 'wood') return { color: 0xffffff, map: MT.woodTex(color, style || 'plank') };
        if (kind === 'metal') return { color: 0xffffff, map: MT.metalTex(color, style || 'iron') };
        if (kind === 'hide') return { color: 0xffffff, map: MT.hideTex(color, style || 'leather') };
    }
    if (extra && extra.transparent) return { color: color, map: null };
    const r = (color >> 16) & 255, g = (color >> 8) & 255, b = color & 255;
    if (map) {
        if (r > g + 14 && g > b + 6) return { color: 0xffffff, map: MT.woodTex(color, 'plank') };
        if (r < 68 && g < 76 && b < 95) return { color: 0xffffff, map: MT.stoneTex(color, 0x7ab8d4, 'basalt') };
        return { color: 0xffffff, map: MT.stoneTex(color, 0xd4a448, 'runestone') };
    }
    if (isPhong) {
        if (r < 32 && g < 36 && b < 42) return { color: color, map: null }; // glossy dark eyes/nose
        if (r > 155 && g > 105 && b < 95) return { color: 0xffffff, map: MT.metalTex(color, 'brass') };
        if (Math.abs(r - g) < 18 && Math.abs(g - b) < 22) return { color: 0xffffff, map: MT.metalTex(color, r > 120 ? 'steel' : 'iron') };
        return { color: 0xffffff, map: MT.scalesTex(color, null, 'fish') };
    }
    if (g > r + 10 && g > b + 8) return { color: 0xffffff, map: MT.foliageTex(color, null, 'broadleaf') };
    if (r > g + 18 && g > b + 8) return { color: 0xffffff, map: MT.hideTex(color, 'leather') };
    if (r > 180 && g > 170 && b > 140) return { color: 0xffffff, map: MT.hideTex(color, 'ivory') };
    return { color: 0xffffff, map: MT.stoneTex(color, null, 'clay') };
}

function matLambert(color, map, extra) {
    const res = inferV7Map(color, map, false, extra);
    const opts = Object.assign({ color: res.color }, extra || {});
    delete opts._hint;
    if (res.map) opts.map = res.map;
    return new THREE.MeshLambertMaterial(opts);
}

function matPhong(color, shininess, map, extra) {
    const res = inferV7Map(color, map, true, extra);
    const opts = Object.assign({ color: res.color, shininess: shininess || 55 }, extra || {});
    delete opts._hint;
    if (res.map) opts.map = res.map;
    return new THREE.MeshPhongMaterial(opts);
}

function matBasic(color, extra) {
    const opts = Object.assign({ color: color }, extra || {});
    return new THREE.MeshBasicMaterial(opts);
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

function addSphere(parent, r, ws, hs, mat, x, y, z, sx, sy, sz, cast, recv, phiStart, phiLen, thetaStart, thetaLen) {
    const geo = (phiStart !== undefined || thetaLen !== undefined)
        ? new THREE.BoxGeometry(((r) * 1.72), ((r) * 1.72), ((r) * 1.72))
        : new THREE.BoxGeometry(((r) * 1.72), ((r) * 1.72), ((r) * 1.72));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x || 0, y || 0, z || 0);
    if (sx || sy || sz) mesh.scale.set(sx || 1, sy || 1, sz || 1);
    mesh.castShadow = (cast !== undefined) ? cast : true;
    mesh.receiveShadow = (recv !== undefined) ? recv : true;
    parent.add(mesh);
    return mesh;
}

function addOcta(parent, r, mat, x, y, z, sx, sy, sz, rx, ry, rz, cast, recv) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(((r) * 1.72), ((r) * 1.72), ((r) * 1.72)), mat);
    mesh.position.set(x || 0, y || 0, z || 0);
    if (sx || sy || sz) mesh.scale.set(sx || 1, sy || 1, sz || 1);
    if (rx || ry || rz) mesh.rotation.set(rx || 0, ry || 0, rz || 0);
    mesh.castShadow = (cast !== undefined) ? cast : true;
    mesh.receiveShadow = (recv !== undefined) ? recv : true;
    parent.add(mesh);
    return mesh;
}

function addDodeca(parent, r, mat, x, y, z, sx, sy, sz, rx, ry, rz, cast, recv) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(((r) * 1.72), ((r) * 1.72), ((r) * 1.72)), mat);
    mesh.position.set(x || 0, y || 0, z || 0);
    if (sx || sy || sz) mesh.scale.set(sx || 1, sy || 1, sz || 1);
    if (rx || ry || rz) mesh.rotation.set(rx || 0, ry || 0, rz || 0);
    mesh.castShadow = (cast !== undefined) ? cast : true;
    mesh.receiveShadow = (recv !== undefined) ? recv : true;
    parent.add(mesh);
    return mesh;
}

function addTorus(parent, r, tube, rSeg, tSeg, arc, mat, x, y, z, rx, ry, rz, cast, recv) {
    const geo = new THREE.BoxGeometry(((r) * 1.85), ((tube) * 2.2), ((r) * 1.85));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x || 0, y || 0, z || 0);
    if (rx || ry || rz) mesh.rotation.set(rx || 0, ry || 0, rz || 0);
    mesh.castShadow = (cast !== undefined) ? cast : true;
    mesh.receiveShadow = (recv !== undefined) ? recv : true;
    parent.add(mesh);
    return mesh;
}

function addLathe(parent, profilePairs, segs, mat, x, y, z, rx, ry, rz, sx, sy, sz, cast, recv) {
    const pts = [];
    for (let i = 0; i < profilePairs.length; i++) {
        pts.push(new THREE.Vector2(profilePairs[i][0], profilePairs[i][1]));
    }
    const geo = new THREE.LatheGeometry(pts, segs || 14);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x || 0, y || 0, z || 0);
    if (rx || ry || rz) mesh.rotation.set(rx || 0, ry || 0, rz || 0);
    if (sx || sy || sz) mesh.scale.set(sx || 1, sy || 1, sz || 1);
    mesh.castShadow = (cast !== undefined) ? cast : true;
    mesh.receiveShadow = (recv !== undefined) ? recv : true;
    parent.add(mesh);
    return mesh;
}

// Extruded swept 2D fin (profile defined in local XY, extruded along Z, centered in Z)
function addSweptFin(parent, pts2D, thickness, mat, x, y, z, rx, ry, rz, cast, recv) {
    const shape = new THREE.Shape();
    shape.moveTo(pts2D[0][0], pts2D[0][1]);
    for (let i = 1; i < pts2D.length; i++) {
        shape.lineTo(pts2D[i][0], pts2D[i][1]);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
    if (typeof geo.translate === 'function') {
        geo.translate(0, 0, -thickness * 0.5);
    }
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
    const mesh = new THREE.Mesh(new THREE.BoxGeometry((Math.max(rTop, rBot) * 1.72), len, (Math.max(rTop, rBot) * 1.72)), mat);
    mesh.position.copy(_vMid);
    mesh.quaternion.setFromUnitVectors(_UP, _vDir.normalize());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
}

// ============================================================================
// 1. AQUATIC ANIMALS (4 SPECIES: brook_trout, river_salmon, northern_pike, river_otter)
// ============================================================================

function buildBrookTrout(textures) {
    const group = new THREE.Group();
    const flashMats = [];
    const coatMeshes = [];
    const reg = (m) => { flashMats.push(m); return m; };

    const dorsalMat  = reg(matPhong(0x3a542e, 70));
    const flankMat   = reg(matPhong(0x889140, 80));
    const bellyMat   = reg(matPhong(0xe6d79e, 50));
    const gillMat    = reg(matPhong(0xb49e50, 90));
    const spotRedMat = matBasic(0xd94330);
    const spotYelMat = matBasic(0xede48e);
    const finRedMat  = reg(matLambert(0xc94226));
    const finTrimMat = matLambert(0xf4f0e6);
    const dorsalFin  = reg(matLambert(0x4b6537));
    const eyeDarkMat = matPhong(0x101418, 120);
    const irisMat    = matBasic(0xe0bc4a);

    const cy = 0.24;
    const body = new THREE.Group();
    body.position.set(0, cy, 0);
    group.add(body);

    // Smooth LatheGeometry fusiform torso (y axis rotated to +Z, sleek oval cross-section)
    const troutProfile = [
        [0.002, -0.36],
        [0.036, -0.32],
        [0.058, -0.22],
        [0.098, -0.10],
        [0.128,  0.04],
        [0.124,  0.16],
        [0.098,  0.26],
        [0.002,  0.29]
    ];
    const mainBody = addLathe(body, troutProfile, 14, flankMat, 0, 0, 0, Math.PI * 0.5, 0, 0, 0.66, 1.0, 1.04);
    coatMeshes.push(mainBody);
    // Subtle dorsal ridge & belly keel (cleanly offset so zero z-fighting)
    addLathe(body, [[0.002,-0.32],[0.030,-0.22],[0.068,-0.06],[0.088,0.08],[0.072,0.22],[0.002,0.26]], 12, dorsalMat, 0, 0.066, 0, Math.PI * 0.5, 0, 0, 0.62, 1.0, 0.72);
    addLathe(body, [[0.002,-0.26],[0.036,-0.14],[0.066,0.02],[0.062,0.16],[0.002,0.24]], 10, bellyMat, 0, -0.068, 0, Math.PI * 0.5, 0, 0, 0.58, 1.0, 0.58);

    // Speckled flanks (crimson & pale golden spots hugging the lathe contour)
    const spotSpecs = [
        [ 0.14,  0.024, true],  [ 0.06,  0.038, false], [-0.03,  0.020, true],
        [-0.12,  0.030, false], [-0.20,  0.012, true],  [ 0.10, -0.014, false],
        [ 0.00, -0.018, true],  [-0.09, -0.010, false], [-0.17, -0.014, true],
        [ 0.02,  0.054, false], [-0.08,  0.048, true]
    ];
    for (let sx = -1; sx <= 1; sx += 2) {
        for (let i = 0; i < spotSpecs.length; i++) {
            const [sz, sy, isRed] = spotSpecs[i];
            const t = Math.min(1, Math.abs(sz - 0.04) / 0.36);
            const rLocal = 0.082 * Math.sqrt(Math.max(0.22, 1 - t * t * 0.80));
            addSphere(body, isRed ? 0.010 : 0.012, 6, 5, isRed ? spotRedMat : spotYelMat, sx * rLocal, sy, sz, 0.55, 0.85, 1.15, false, false);
        }
    }

    // Swept ExtrudeGeometry dorsal & adipose fins (defined in XY then rotated ry = -Math.PI/2 so +X -> +Z)
    addSweptFin(body, [[0.09, 0.0], [0.02, 0.135], [-0.11, 0.11], [-0.08, 0.0]], 0.012, dorsalFin, 0, 0.115, 0.01, 0, -Math.PI * 0.5, 0);
    addSweptFin(body, [[0.04, 0.0], [-0.01, 0.052], [-0.06, 0.025], [-0.03, 0.0]], 0.010, dorsalFin, 0, 0.062, -0.22, 0, -Math.PI * 0.5, 0);

    // Swept pelvic & anal fins (crimson with crisp white leading edge)
    for (let sx = -1; sx <= 1; sx += 2) {
        addSweptFin(body, [[0.04, 0.0], [0.01, -0.085], [-0.06, -0.068], [-0.03, 0.0]], 0.010, finRedMat,  sx * 0.038, -0.095, -0.01, 0, -Math.PI * 0.5, sx * 0.42);
        addSweptFin(body, [[0.044, 0.0], [0.014, -0.086], [-0.002, -0.082], [0.028, 0.0]], 0.012, finTrimMat, sx * 0.039, -0.095, -0.01, 0, -Math.PI * 0.5, sx * 0.42);
    }
    addSweptFin(body, [[0.05, 0.0], [0.01, -0.080], [-0.075, -0.055], [-0.05, 0.0]], 0.010, finRedMat,  0, -0.075, -0.19, 0, -Math.PI * 0.5, 0);
    addSweptFin(body, [[0.054, 0.0], [0.014, -0.081], [0.00, -0.076], [0.038, 0.0]], 0.012, finTrimMat, 0, -0.075, -0.19, 0, -Math.PI * 0.5, 0);

    // Articulated Head Pivot (at z = +0.23)
    const head = new THREE.Group();
    head.position.set(0, 0, 0.23);
    body.add(head);

    addLathe(head, [[0.002, -0.02], [0.098, 0.01], [0.086, 0.08], [0.056, 0.15], [0.022, 0.19], [0.002, 0.20]], 12, dorsalMat, 0, 0.005, 0, Math.PI * 0.5, 0, 0, 0.68, 1.0, 0.96);
    addSphere(head, 0.068, 10, 8, bellyMat, 0, -0.034, 0.06, 0.68, 0.52, 1.48);
    // Curved thin gill plates (opercula) & glossy dark eyes
    for (let sx = -1; sx <= 1; sx += 2) {
        addTorus(head, 0.062, 0.011, 6, 10, Math.PI * 0.85, gillMat, sx * 0.056, -0.004, 0.022, 0, sx * 0.35 + Math.PI * 0.5, -Math.PI * 0.42);
        addSphere(head, 0.020, 8, 6, irisMat,    sx * 0.052, 0.028, 0.108, 0.55, 1.0, 1.0, false, false);
        addSphere(head, 0.013, 8, 6, eyeDarkMat, sx * 0.059, 0.028, 0.112, 0.55, 1.0, 1.0, false, false);
    }

    // Articulated Swept Pectoral Fin Pivots (limbs.finL, limbs.finR)
    const buildPectoral = (side) => {
        const fin = new THREE.Group();
        fin.position.set(side * 0.072, -0.054, 0.16);
        addSweptFin(fin, [[0.03, 0.0], [-0.01, -0.105], [-0.075, -0.078], [-0.03, 0.0]], 0.010, finRedMat,  0, 0, 0, 0, -Math.PI * 0.5, side * 0.95);
        addSweptFin(fin, [[0.033, 0.0], [-0.006, -0.106], [-0.020, -0.100], [0.018, 0.0]], 0.012, finTrimMat, 0, 0, 0, 0, -Math.PI * 0.5, side * 0.95);
        body.add(fin);
        return fin;
    };
    const finL = buildPectoral(-1);
    const finR = buildPectoral(1);

    // Articulated Swept Forked Crescent Caudal Tail Pivot (limbs.tail)
    const tail = new THREE.Group();
    tail.position.set(0, 0, -0.33);
    body.add(tail);

    addSweptFin(tail, [
        [ 0.02,  0.032],
        [-0.14,  0.145],
        [-0.10,  0.000],
        [-0.14, -0.145],
        [ 0.02, -0.032]
    ], 0.012, finRedMat, 0, 0, 0, 0, -Math.PI * 0.5, 0);
    // Crisp white top/bottom tail edge trims
    addSweptFin(tail, [[0.02, 0.036], [-0.145, 0.150], [-0.135, 0.132], [0.015, 0.024]], 0.014, finTrimMat, 0, 0, 0, 0, -Math.PI * 0.5, 0);
    addSweptFin(tail, [[0.02, -0.036], [-0.145, -0.150], [-0.135, -0.132], [0.015, -0.024]], 0.014, finTrimMat, 0, 0, 0, 0, -Math.PI * 0.5, 0);

    return { group, limbs: { head, body, tail, finL, finR }, coatMeshes, flashMats };
}

function buildRiverSalmon(textures) {
    const group = new THREE.Group();
    const flashMats = [];
    const coatMeshes = [];
    const reg = (m) => { flashMats.push(m); return m; };

    const tealDorsal  = reg(matPhong(0x285c6b, 95));
    const silverFlank = reg(matPhong(0xbcd0d8, 115));
    const bellyWhite  = reg(matPhong(0xe4ecef, 80));
    const roseStripe  = reg(matPhong(0xc84654, 75));
    const jawSlate    = reg(matPhong(0x3a525c, 80));
    const kypeTipMat  = reg(matPhong(0x823d46, 75));
    const gillTeal    = reg(matPhong(0x3b7180, 100));
    const finSlate    = reg(matPhong(0x526d78, 60));
    const finRose     = reg(matLambert(0xa34b54));
    const spotDark    = matBasic(0x1b2e36);
    const eyeDark     = matPhong(0x0c1016, 130);
    const irisSilver  = matPhong(0xdce6ec, 120);

    const cy = 0.27;
    const body = new THREE.Group();
    body.position.set(0, cy, 0);
    group.add(body);

    // Smooth LatheGeometry muscular silver-teal fuselage
    const salmonProfile = [
        [0.002, -0.45],
        [0.040, -0.40],
        [0.068, -0.28],
        [0.122, -0.12],
        [0.158,  0.04],
        [0.152,  0.18],
        [0.118,  0.30],
        [0.002,  0.35]
    ];
    const mainBody = addLathe(body, salmonProfile, 16, silverFlank, 0, 0, 0, Math.PI * 0.5, 0, 0, 0.62, 1.0, 1.05);
    coatMeshes.push(mainBody);
    // Smooth dorsal teal crown & bright silver-white belly
    addLathe(body, [[0.002,-0.40],[0.036,-0.28],[0.088,-0.08],[0.108,0.08],[0.088,0.26],[0.002,0.32]], 12, tealDorsal, 0, 0.082, 0, Math.PI * 0.5, 0, 0, 0.58, 1.0, 0.68);
    addLathe(body, [[0.002,-0.32],[0.046,-0.16],[0.078,0.04],[0.072,0.20],[0.002,0.28]], 10, bellyWhite, 0, -0.086, 0, Math.PI * 0.5, 0, 0, 0.54, 1.0, 0.54);

    // Slim, flush rose-crimson lateral spawning stripe hugging the flank (no bulge!)
    for (let sx = -1; sx <= 1; sx += 2) {
        addSweptFin(body, [
            [ 0.24,  0.016],
            [ 0.04,  0.026],
            [-0.26,  0.018],
            [-0.36,  0.000],
            [-0.26, -0.018],
            [ 0.04, -0.026],
            [ 0.24, -0.016]
        ], 0.014, roseStripe, sx * 0.086, -0.006, 0, 0, -Math.PI * 0.5, 0);
        // Dark dorsal speckles
        for (let k = -3; k <= 3; k++) {
            const sz = k * 0.09;
            addSphere(body, 0.010, 5, 5, spotDark, sx * 0.068, 0.105 - Math.abs(k) * 0.009, sz, 0.6, 0.8, 1.2, false, false);
        }
    }

    // Swept dorsal & adipose fins
    addSweptFin(body, [[0.10, 0.0], [0.02, 0.165], [-0.13, 0.135], [-0.09, 0.0]], 0.014, finSlate, 0, 0.145, 0.01, 0, -Math.PI * 0.5, 0);
    addSweptFin(body, [[0.045, 0.0], [-0.01, 0.062], [-0.068, 0.030], [-0.035, 0.0]], 0.012, finSlate, 0, 0.080, -0.28, 0, -Math.PI * 0.5, 0);

    // Swept pelvic & anal fins
    for (let sx = -1; sx <= 1; sx += 2) {
        addSweptFin(body, [[0.045, 0.0], [0.00, -0.095], [-0.07, -0.072], [-0.035, 0.0]], 0.011, finRose, sx * 0.044, -0.118, -0.02, 0, -Math.PI * 0.5, sx * 0.44);
    }
    addSweptFin(body, [[0.06, 0.0], [0.01, -0.095], [-0.095, -0.062], [-0.06, 0.0]], 0.012, finRose, 0, -0.092, -0.25, 0, -Math.PI * 0.5, 0);

    // Articulated Head with Refined Dark-Slate Hooked Kype Jaw (at z = +0.28)
    const head = new THREE.Group();
    head.position.set(0, 0, 0.28);
    body.add(head);

    addLathe(head, [[0.002, -0.02], [0.118, 0.02], [0.104, 0.10], [0.068, 0.19], [0.026, 0.24], [0.002, 0.25]], 14, tealDorsal, 0, 0.010, 0, Math.PI * 0.5, 0, 0, 0.64, 1.0, 0.96);
    addSphere(head, 0.082, 10, 8, silverFlank, 0, -0.036, 0.07, 0.64, 0.52, 1.52);
    // Narrowed dark-slate lower jaw (0x3a525c, width 0.056) with muted crimson-grey kype hook (0x823d46)
    addBox(head, 0.056, 0.028, 0.145, jawSlate,   0, -0.042, 0.175, -0.08, 0, 0);
    addCone(head, 0.020, 0.056, 6,    kypeTipMat, 0, -0.018, 0.242,  0.26, 0, 0);
    // Curved gill plates & glossy silver-rimmed eyes
    for (let sx = -1; sx <= 1; sx += 2) {
        addTorus(head, 0.078, 0.013, 6, 10, Math.PI * 0.85, gillTeal, sx * 0.066, -0.002, 0.03, 0, sx * 0.34 + Math.PI * 0.5, -Math.PI * 0.42);
        addSphere(head, 0.022, 8, 6, irisSilver, sx * 0.060, 0.034, 0.135, 0.55, 1.0, 1.0, false, false);
        addSphere(head, 0.014, 8, 6, eyeDark,    sx * 0.068, 0.034, 0.139, 0.55, 1.0, 1.0, false, false);
    }

    // Articulated Swept Pectoral Fins (limbs.finL, limbs.finR)
    const buildPectoral = (side) => {
        const fin = new THREE.Group();
        fin.position.set(side * 0.086, -0.064, 0.20);
        addSweptFin(fin, [[0.035, 0.0], [-0.01, -0.135], [-0.095, -0.096], [-0.035, 0.0]], 0.012, finSlate, 0, 0, 0, 0, -Math.PI * 0.5, side * 0.96);
        body.add(fin);
        return fin;
    };
    const finL = buildPectoral(-1);
    const finR = buildPectoral(1);

    // Broad Swept Crescent-Forked Caudal Tail Pivot (limbs.tail)
    const tail = new THREE.Group();
    tail.position.set(0, 0, -0.42);
    body.add(tail);

    addSweptFin(tail, [
        [ 0.02,  0.042],
        [-0.18,  0.195],
        [-0.12,  0.000],
        [-0.18, -0.195],
        [ 0.02, -0.042]
    ], 0.015, finSlate, 0, 0, 0, 0, -Math.PI * 0.5, 0);

    return { group, limbs: { head, body, tail, finL, finR }, coatMeshes, flashMats };
}

function buildNorthernPike(textures) {
    const group = new THREE.Group();
    const flashMats = [];
    const coatMeshes = [];
    const reg = (m) => { flashMats.push(m); return m; };

    const emeraldDark = reg(matPhong(0x284727, 75));
    const oliveFlank  = reg(matPhong(0x4a6f38, 80));
    const bellyCream  = reg(matPhong(0xd2d9b8, 45));
    const barSpotMat  = matBasic(0xdde29c);
    const finRustMat  = reg(matLambert(0x945534));
    const finDarkBar  = matLambert(0x2a3622);
    const toothMat    = matBasic(0xf4f0e4);
    const eyeDark     = matPhong(0x101414, 120);
    const irisAmber   = matBasic(0xeab836);

    const cy = 0.24;
    const body = new THREE.Group();
    body.position.set(0, cy, 0);
    group.add(body);

    // Long, sleek LatheGeometry ambush-predator torpedo body
    const pikeProfile = [
        [0.002, -0.52],
        [0.034, -0.46],
        [0.064, -0.32],
        [0.098, -0.12],
        [0.106,  0.08],
        [0.102,  0.24],
        [0.086,  0.34],
        [0.002,  0.38]
    ];
    const mainBody = addLathe(body, pikeProfile, 14, oliveFlank, 0, 0, 0, Math.PI * 0.5, 0, 0, 0.68, 1.0, 0.94);
    coatMeshes.push(mainBody);
    addLathe(body, [[0.002,-0.46],[0.032,-0.32],[0.066,-0.08],[0.072,0.16],[0.062,0.32],[0.002,0.36]], 12, emeraldDark, 0, 0.048, 0, Math.PI * 0.5, 0, 0, 0.64, 1.0, 0.62);
    addLathe(body, [[0.002,-0.38],[0.038,-0.18],[0.058,0.06],[0.056,0.24],[0.002,0.32]], 10, bellyCream, 0, -0.052, 0, Math.PI * 0.5, 0, 0, 0.60, 1.0, 0.52);

    // Pale barred flank markings
    for (let sx = -1; sx <= 1; sx += 2) {
        for (let i = 0; i < 9; i++) {
            const sz = 0.28 - i * 0.082;
            const norm = sz / 0.50;
            const rCurve = Math.sqrt(Math.max(0.32, 1 - norm * norm * 0.72));
            const xPos = sx * 0.068 * rCurve;
            addBox(body, 0.012, 0.034, 0.026, barSpotMat, xPos,  0.014, sz, 0, 0, 0, false, false);
            addBox(body, 0.012, 0.026, 0.022, barSpotMat, xPos, -0.018, sz - 0.032, 0, 0, 0, false, false);
        }
    }

    // Characteristic far-aft swept-back dorsal & anal fins (ExtrudeGeometry)
    addSweptFin(body, [[0.09, 0.0], [-0.02, 0.135], [-0.14, 0.108], [-0.08, 0.0]], 0.012, finRustMat, 0,  0.078, -0.28, 0, -Math.PI * 0.5, 0);
    addSweptFin(body, [[0.08, 0.0], [-0.02, -0.125], [-0.13, -0.096], [-0.07, 0.0]], 0.012, finRustMat, 0, -0.074, -0.29, 0, -Math.PI * 0.5, 0);
    // Mid-belly swept pelvic fins
    for (let sx = -1; sx <= 1; sx += 2) {
        addSweptFin(body, [[0.04, 0.0], [0.00, -0.085], [-0.065, -0.064], [-0.03, 0.0]], 0.010, finRustMat, sx * 0.038, -0.080, -0.03, 0, -Math.PI * 0.5, sx * 0.46);
    }

    // Articulated Head: Tapered Ellipsoid Cranium + Chamfered Duckbill Snout + Open Serrated Maw (z = +0.32)
    const head = new THREE.Group();
    head.position.set(0, 0, 0.32);
    body.add(head);

    // Tapered ellipsoid cranium smoothly continuing body
    addSphere(head, 0.084, 12, 10, emeraldDark, 0, 0.008, 0.05, 0.78, 0.78, 1.48);
    // Chamfered flattened duckbill upper snout (tapered lathe/sphere + chamfered tip)
    addSphere(head, 0.058, 10, 8, emeraldDark, 0, 0.018, 0.21, 0.88, 0.38, 2.35);
    // Open lower jaw (rx = -0.14) with doubled serrated ivory teeth (r=0.010, h=0.036)
    addSphere(head, 0.052, 10, 8, bellyCream, 0, -0.042, 0.20, 0.84, 0.32, 2.25);
    const lowerJaw = new THREE.Group();
    lowerJaw.position.set(0, -0.026, 0.10);
    lowerJaw.rotation.x = -0.14;
    head.add(lowerJaw);
    addBox(lowerJaw, 0.082, 0.022, 0.21, bellyCream, 0, -0.010, 0.11);
    for (let sx = -1; sx <= 1; sx += 2) {
        for (let t = 0; t < 4; t++) {
            const tz = 0.15 + t * 0.045;
            // Upper predator fangs
            addCone(head, 0.010, 0.036, 4, toothMat, sx * 0.038, -0.006, tz, Math.PI, 0, 0, false, false);
            // Lower jaw upward fangs
            addCone(lowerJaw, 0.009, 0.032, 4, toothMat, sx * 0.034, 0.012, 0.06 + t * 0.044, 0, 0, 0, false, false);
        }
        // Curved gill plate & predatory amber eyes
        addTorus(head, 0.062, 0.010, 6, 10, Math.PI * 0.80, oliveFlank, sx * 0.058, -0.002, 0.02, 0, sx * 0.26 + Math.PI * 0.5, -Math.PI * 0.40);
        addSphere(head, 0.020, 8, 6, irisAmber, sx * 0.054, 0.036, 0.125, 0.55, 1.0, 1.0, false, false);
        addSphere(head, 0.012, 8, 6, eyeDark,   sx * 0.061, 0.036, 0.128, 0.55, 1.0, 1.0, false, false);
    }

    // Articulated Swept Pectoral Fins (limbs.finL, limbs.finR)
    const buildPectoral = (side) => {
        const fin = new THREE.Group();
        fin.position.set(side * 0.068, -0.048, 0.25);
        addSweptFin(fin, [[0.032, 0.0], [-0.01, -0.118], [-0.082, -0.084], [-0.032, 0.0]], 0.010, finRustMat, 0, 0, 0, 0, -Math.PI * 0.5, side * 0.96);
        body.add(fin);
        return fin;
    };
    const finL = buildPectoral(-1);
    const finR = buildPectoral(1);

    // Broad Forked Caudal Tail Pivot (limbs.tail)
    const tail = new THREE.Group();
    tail.position.set(0, 0, -0.49);
    body.add(tail);

    addSweptFin(tail, [
        [ 0.02,  0.036],
        [-0.16,  0.175],
        [-0.10,  0.000],
        [-0.16, -0.175],
        [ 0.02, -0.036]
    ], 0.013, finRustMat, 0, 0, 0, 0, -Math.PI * 0.5, 0);
    addSweptFin(tail, [[-0.04, 0.062], [-0.145, 0.145], [-0.13, 0.115], [-0.04, 0.042]], 0.015, finDarkBar, 0, 0, 0, 0, -Math.PI * 0.5, 0);
    addSweptFin(tail, [[-0.04, -0.062], [-0.145, -0.145], [-0.13, -0.115], [-0.04, -0.042]], 0.015, finDarkBar, 0, 0, 0, 0, -Math.PI * 0.5, 0);

    return { group, limbs: { head, body, tail, finL, finR }, coatMeshes, flashMats };
}

function buildRiverOtter(textures) {
    const group = new THREE.Group();
    const flashMats = [];
    const coatMeshes = [];
    const reg = (m) => { flashMats.push(m); return m; };

    const furDark     = reg(matPhong(0x4c2d1b, 38, null, { _hint: 'fur:short' }));
    const furMid      = reg(matPhong(0x6b4127, 45, null, { _hint: 'fur:short' }));
    const creamThroat = reg(matLambert(0xe2d2b5));
    const pawDark     = reg(matLambert(0x362014));
    const noseMat     = matPhong(0x161212, 95);
    const eyeMat      = matPhong(0x0c0e12, 125);
    const whiskerMat  = matBasic(0xede7da);

    // 3 Sequentially offset, non-competing torso ellipsoids (chest, waist, rump) — ZERO Z-fighting!
    const body = new THREE.Group();
    body.position.set(0, 0.25, 0);
    group.add(body);

    const chest = addSphere(body, 0.145, 12, 10, furMid, 0, 0.008,  0.19, 0.90, 0.84, 1.25);
    coatMeshes.push(chest);
    addSphere(body, 0.148, 12, 10, furMid,  0, 0.018, -0.02, 0.92, 0.82, 1.38);
    addSphere(body, 0.152, 12, 10, furDark, 0, 0.012, -0.22, 0.95, 0.86, 1.24);
    // Cleanly offset pale cream belly/throat underneath (y = -0.068)
    addSphere(body, 0.105, 10, 8, creamThroat, 0, -0.068, 0.12, 0.78, 0.42, 1.68);

    // Articulated Head Pivot (at y = 0.29, z = +0.34)
    const head = new THREE.Group();
    head.position.set(0, 0.29, 0.34);
    group.add(head);

    // Smooth supple neck & pale cream throat
    addSphere(head, 0.098, 10, 8, furMid,      0, -0.012, -0.01, 0.86, 0.82, 1.28);
    addSphere(head, 0.076, 10, 8, creamThroat, 0, -0.056,  0.04, 0.84, 0.56, 1.15);

    // Broad sleek otter skull & pale cream muzzle
    addSphere(head, 0.106, 12, 10, furDark,     0,  0.036, 0.095, 1.02, 0.78, 1.14);
    addSphere(head, 0.070, 10, 8,  creamThroat, 0, -0.008, 0.180, 1.04, 0.70, 0.92);
    addSphere(head, 0.027, 8, 6,   noseMat,     0,  0.012, 0.242, 1.15, 0.78, 0.82);

    // Rounded ears, glossy dark eyes & fanned whiskers
    for (let sx = -1; sx <= 1; sx += 2) {
        addSphere(head, 0.030, 8, 6, furDark, sx * 0.096, 0.072, 0.058, 0.65, 0.95, 0.85);
        addSphere(head, 0.018, 8, 6, eyeMat,  sx * 0.068, 0.044, 0.165, 0.85, 0.95, 0.85);
        for (let w = -1; w <= 1; w++) {
            addBox(head, 0.098, 0.005, 0.005, whiskerMat, sx * 0.108, -0.008 + w * 0.013, 0.190, 0, -sx * 0.18, sx * w * 0.16, false, false);
        }
    }

    // 4 Articulated Legs: rounded haunch + 2 angled segments (upper thigh back, shin forward) + webbed paw at y = 0
    const buildOtterLeg = (sx, pz) => {
        const leg = new THREE.Group();
        leg.position.set(sx * 0.122, 0.19, pz);
        // Rounded hip/shoulder haunch
        addSphere(leg, 0.056, 8, 6, furDark, 0, 0.01, 0, 0.82, 1.0, 1.08);
        // Upper thigh angled slightly back (-Z), lower shin angled forward (+Z)
        addLimbSegment(leg, 0, 0, 0, sx * 0.006, -0.088, -0.028, 0.038, 0.046, 8, furMid);
        addLimbSegment(leg, sx * 0.006, -0.088, -0.028, sx * 0.008, -0.168, 0.016, 0.030, 0.036, 8, furDark);
        // Broad webbed paw grounded solidly at y = 0 (local y = -0.19..-0.16)
        addBox(leg, 0.080, 0.030, 0.102, pawDark, sx * 0.008, -0.175, 0.034);
        addBox(leg, 0.022, 0.020, 0.046, pawDark, sx * 0.008 - 0.026, -0.180, 0.090, 0,  0.18, 0);
        addBox(leg, 0.022, 0.020, 0.050, pawDark, sx * 0.008,         -0.180, 0.094, 0,  0.00, 0);
        addBox(leg, 0.022, 0.020, 0.046, pawDark, sx * 0.008 + 0.026, -0.180, 0.090, 0, -0.18, 0);
        group.add(leg);
        return leg;
    };
    const legFL = buildOtterLeg(-1,  0.21);
    const legFR = buildOtterLeg( 1,  0.21);
    const legBL = buildOtterLeg(-1, -0.22);
    const legBR = buildOtterLeg( 1, -0.22);

    // Single Smooth LatheGeometry Tapered Rudder Tail in unified furDark (limbs.tail)
    const tail = new THREE.Group();
    tail.position.set(0, 0.22, -0.34);
    group.add(tail);

    const tailProfile = [
        [0.002,  0.02],
        [0.086,  0.00],
        [0.072, -0.12],
        [0.052, -0.26],
        [0.034, -0.40],
        [0.016, -0.52],
        [0.002, -0.58]
    ];
    addLathe(tail, tailProfile, 12, furDark, 0, -0.02, 0, Math.PI * 0.45, 0, 0, 1.0, 1.0, 0.76);

    return {
        group,
        limbs: {
            head, body, tail,
            legFL, legFR, legBL, legBR,
            fl: legFL, fr: legFR, bl: legBL, br: legBR
        },
        coatMeshes,
        flashMats
    };
}

function buildAquaticMesh(speciesId, textures) {
    switch (speciesId) {
        case 'brook_trout':   return buildBrookTrout(textures);
        case 'river_salmon':  return buildRiverSalmon(textures);
        case 'northern_pike': return buildNorthernPike(textures);
        case 'river_otter':   return buildRiverOtter(textures);
        default:              return buildBrookTrout(textures);
    }
}

// ============================================================================
// 2. OVERHAULED DUNGEON ENEMIES & ANCIENT WARDEN BOSS
// ============================================================================

// 2A. RUIN SENTINEL (2.2m Heroic V-Taper Nordic Runestone Golem, Grounded at y = 0)
function buildRuinSentinelMesh(textures) {
    const tex = textures || {};
    const group = new THREE.Group();

    const basaltDark   = matLambert(0x3a404a, tex.carvedStone);
    const graniteMid   = matLambert(0x5b6370, tex.carvedStone);
    const graniteLight = matLambert(0x7c8696, tex.carvedStone);
    const ironMat      = matPhong(0x2c333e, 68);
    const bronzeMat    = matPhong(0xc48f3e, 95);
    const bronzeDark   = matPhong(0x825b24, 72);
    const mossMat      = matLambert(0x48663a);
    const cavityMat    = matLambert(0x12151b);
    const coreBackMat  = matBasic(0xff8c1a);
    const coreMat      = matBasic(0xffae2b);
    const coreInnerMat = matBasic(0xfff4c2);
    const coreGlassMat = matPhong(0xff8c1a, 110, null, { emissive: 0xd9660a, emissiveIntensity: 0.90, transparent: true, opacity: 0.55 });

    // --- SPLAYED ATHLETIC LEGS (x = ±0.28, rz = -side*0.06, ry = side*0.10, grounded at y = 0) ---
    const buildLeg = (side) => {
        const leg = new THREE.Group();
        leg.position.set(side * 0.28, 0.859, 0);
        leg.rotation.set(0, side * 0.10, -side * 0.06);

        addSphere(leg, 0.115, 8, 6, ironMat, 0, 0.0, 0);
        // Tapered thigh block
        addBox(leg, 0.24, 0.30, 0.26, graniteMid,   0, -0.18, 0);
        addBox(leg, 0.26, 0.09, 0.28, basaltDark,   0, -0.09, 0.01);
        // Forged iron knee ring & bronze knee-cop plate
        addBox(leg, 0.22, 0.11, 0.23, ironMat,      0, -0.37, 0);
        addBox(leg, 0.19, 0.15, 0.08, bronzeMat,    0, -0.37, 0.128);
        // Heavy tiered granite greave
        addBox(leg, 0.27, 0.30, 0.29, basaltDark,   0, -0.57, 0.01);
        addBox(leg, 0.21, 0.24, 0.06, graniteLight, 0, -0.57, 0.150);
        addBox(leg, 0.29, 0.055, 0.31, bronzeDark,  0, -0.70, 0.01);
        // Flat basalt sabaton counter-tilted so sole rests dead-flat at y = 0
        const foot = new THREE.Group();
        foot.position.set(0, -0.79, 0.04);
        foot.rotation.z = side * 0.06;
        leg.add(foot);
        addBox(foot, 0.30, 0.14, 0.38, basaltDark, 0, 0, 0.01);
        addBox(foot, 0.26, 0.06, 0.10, ironMat,    0, -0.04, 0.17);

        group.add(leg);
        return leg;
    };
    const legL = buildLeg(-1);
    const legR = buildLeg(1);

    // --- HEROIC V-TAPER RUNESTONE TORSO (narrow pelvis 0.54 -> wide upper chest 0.98) ---
    const torso = new THREE.Group();
    torso.position.set(0, 1.33, 0);
    group.add(torso);

    // Narrow sculpted pelvis & bronze rune belt
    addBox(torso, 0.54, 0.18, 0.40, basaltDark, 0, -0.38, 0);
    addBox(torso, 0.58, 0.09, 0.44, ironMat,    0, -0.26, 0);
    addBox(torso, 0.18, 0.13, 0.08, bronzeMat,  0, -0.26, 0.228);
    addBox(torso, 0.07, 0.07, 0.04, coreMat,    0, -0.26, 0.258, 0, 0, Math.PI * 0.25, false, false);

    // Broad V-taper basalt & granite chestplates (0.66 -> 0.84 -> 0.98)
    addBox(torso, 0.66, 0.18, 0.44, basaltDark,   0, -0.12, 0.01);
    addBox(torso, 0.84, 0.34, 0.48, graniteMid,   0,  0.10, 0);
    addBox(torso, 0.98, 0.24, 0.50, graniteLight, 0,  0.28, 0.01);
    addBox(torso, 0.82, 0.06, 0.54, bronzeMat,    0,  0.37, 0.01);
    addBox(torso, 0.52, 0.12, 0.42, basaltDark,   0,  0.44, 0);
    addBox(torso, 0.22, 0.06, 0.24, mossMat, -0.30, 0.41, -0.06);

    // Recessed Iron-Caged Ribcage & Blazing Amber Rune Core
    addBox(torso, 0.34, 0.34, 0.10, cavityMat,   0, 0.09, 0.215);
    addBox(torso, 0.28, 0.28, 0.03, coreBackMat, 0, 0.09, 0.255, 0, 0, 0, false, false);
    // Iron cage frame & 2 flanking rib bars
    addBox(torso, 0.40, 0.055, 0.12, ironMat, 0,  0.27, 0.23);
    addBox(torso, 0.40, 0.055, 0.12, ironMat, 0, -0.09, 0.23);
    addBox(torso, 0.055, 0.38, 0.12, ironMat, -0.18, 0.09, 0.23);
    addBox(torso, 0.055, 0.38, 0.12, ironMat,  0.18, 0.09, 0.23);
    for (let bx = -1; bx <= 1; bx += 2) {
        addBox(torso, 0.026, 0.32, 0.032, bronzeDark, bx * 0.105, 0.09, 0.290);
    }
    // Enlarged blazing inner octahedron core (0.115 at z = 0.285) + amber crystal aura + PointLight
    addOcta(torso, 0.115, coreInnerMat, 0, 0.09, 0.285, 0.88, 1.18, 0.65, 0, 0, 0, false, false);
    addOcta(torso, 0.145, coreGlassMat, 0, 0.09, 0.272, 0.94, 1.24, 0.72, 0, 0, 0, false, false);
    const coreLight = new THREE.PointLight(0xff9d24, 0.65, 6.5, 1.8);
    coreLight.position.set(0, 0.09, 0.48);
    torso.add(coreLight);

    // Dorsal runestone monolith back & power vent
    addBox(torso, 0.56, 0.52, 0.16, basaltDark, 0, 0.10, -0.28);
    addBox(torso, 0.22, 0.38, 0.08, ironMat,    0, 0.12, -0.37);
    addBox(torso, 0.06, 0.28, 0.05, coreMat,    0, 0.12, -0.40, 0, 0, 0, false, false);

    // Shoulder joint sockets
    for (let sx = -1; sx <= 1; sx += 2) {
        addSphere(torso, 0.155, 8, 6, ironMat, sx * 0.52, 0.28, 0);
    }

    // --- HORNED STONE HELM WITH GLOWING VISOR SLIT (y = 1.78..2.26) ---
    const head = new THREE.Group();
    head.position.set(0, 1.78, 0);
    group.add(head);

    addBox(head, 0.34, 0.34, 0.34, graniteMid,   0, 0.18, 0);
    addBox(head, 0.38, 0.10, 0.38, graniteLight, 0, 0.31, 0.02);
    addBox(head, 0.36, 0.05, 0.38, bronzeMat,    0, 0.27, 0.03);
    addBox(head, 0.30, 0.11, 0.35, basaltDark,   0, 0.05, 0.01);
    addBox(head, 0.28, 0.08, 0.06, cavityMat,    0, 0.18, 0.155);
    addBox(head, 0.09, 0.042, 0.04, coreMat, -0.075, 0.18, 0.178, 0, 0, -0.10, false, false);
    addBox(head, 0.09, 0.042, 0.04, coreMat,  0.075, 0.18, 0.178, 0, 0,  0.10, false, false);
    addBox(head, 0.045, 0.16, 0.05, bronzeMat, 0, 0.16, 0.185);
    addBox(head, 0.11, 0.09, 0.38, ironMat, 0, 0.38, -0.01);
    for (let sx = -1; sx <= 1; sx += 2) {
        addBox(head, 0.095, 0.15, 0.095, basaltDark, sx * 0.21, 0.33, 0.02, 0.14, 0, -sx * 0.42);
        addBox(head, 0.068, 0.15, 0.068, bronzeMat,  sx * 0.26, 0.42, 0.05, 0.18, 0, -sx * 0.20);
        addCone(head, 0.038, 0.11, 6, graniteLight,  sx * 0.275, 0.48, 0.068, 0.18, 0, -sx * 0.08);
    }

    // --- ANGLED OUTWARD HEROIC ARMS WITH BRONZE FILIGREE PAULDRONS ---
    const buildArm = (side) => {
        const arm = new THREE.Group();
        arm.position.set(side * 0.56, 1.62, 0);

        addBox(arm, 0.38, 0.20, 0.42, basaltDark,   side * 0.05,  0.04, 0, 0, 0, -side * 0.20);
        addBox(arm, 0.42, 0.07, 0.44, bronzeMat,    side * 0.07,  0.13, 0, 0, 0, -side * 0.20);
        addBox(arm, 0.32, 0.05, 0.46, bronzeDark,   side * 0.06, -0.02, 0, 0, 0, -side * 0.18);
        addBox(arm, 0.28, 0.12, 0.34, graniteLight, side * 0.06, -0.08, 0, 0, 0, -side * 0.12);
        if (side > 0) addBox(arm, 0.18, 0.055, 0.24, mossMat, 0.10, 0.175, -0.04);

        addBox(arm, 0.20, 0.28, 0.22, graniteMid, side * 0.02, -0.24, 0);
        addBox(arm, 0.23, 0.09, 0.24, ironMat,    side * 0.02, -0.40, 0);
        addBox(arm, 0.24, 0.32, 0.26, basaltDark, side * 0.02, -0.58, 0.01);
        addBox(arm, 0.04, 0.18, 0.04, coreMat,    side * 0.145, -0.58, 0.01, 0, 0, 0, false, false);
        addBox(arm, 0.26, 0.06, 0.28, bronzeMat,  side * 0.02, -0.71, 0.01);
        addBox(arm, 0.22, 0.18, 0.22, ironMat,    side * 0.02, -0.82, 0.02);

        group.add(arm);
        return arm;
    };
    const armL = buildArm(-1);
    const armR = buildArm(1);
    armL.rotation.set(-0.20, 0,  0.14);
    armR.rotation.set(-0.26, 0, -0.14);

    // --- OFFHAND NORDIC RUNE SHIELD ON armL (angled forward-outward ry = 0.38) ---
    const shield = new THREE.Group();
    shield.position.set(-0.20, -0.58, 0.14);
    shield.rotation.y = 0.38;
    armL.add(shield);

    addBox(shield, 0.08, 0.88, 0.56, basaltDark, 0, 0, 0);
    addBox(shield, 0.09, 0.94, 0.07, bronzeMat,  0, 0,  0.28);
    addBox(shield, 0.09, 0.94, 0.07, bronzeMat,  0, 0, -0.28);
    addBox(shield, 0.09, 0.07, 0.62, bronzeMat,  0,  0.44, 0);
    addBox(shield, 0.09, 0.07, 0.62, bronzeMat,  0, -0.44, 0);
    // Outward-facing iron boss & blazing amber rune cross
    addCyl(shield, 0.09, 0.13, 0.08, 8, ironMat, -0.05, 0, 0, 0, 0, Math.PI * 0.5);
    addBox(shield, 0.045, 0.58, 0.06, coreMat, -0.048, 0, 0, 0, 0, 0, false, false);
    addBox(shield, 0.045, 0.06, 0.36, coreMat, -0.048, 0.06, 0, 0, 0, 0, false, false);

    // --- COLOSSAL RUNIC STONE WAR-MAUL IN armR (angled cleanly outward, zero knee clip!) ---
    const maul = new THREE.Group();
    maul.position.set(0.08, -0.82, 0.08);
    maul.rotation.set(0.32, 0.12, -0.34);
    armR.add(maul);

    addCyl(maul, 0.032, 0.034, 1.72, 8, ironMat,   0, 0.30, 0);
    addCyl(maul, 0.044, 0.044, 0.24, 8, bronzeMat, 0, 0.02, 0);
    addCone(maul, 0.048, 0.16, 6, ironMat, 0, -0.60, 0, Math.PI, 0, 0);

    addBox(maul, 0.30, 0.34, 0.54, basaltDark,   0, 1.12, 0);
    addBox(maul, 0.26, 0.28, 0.60, graniteLight, 0, 1.12, 0);
    addBox(maul, 0.33, 0.37, 0.08, ironMat,   0, 1.12,  0.14);
    addBox(maul, 0.33, 0.37, 0.08, ironMat,   0, 1.12, -0.14);
    addBox(maul, 0.34, 0.07, 0.56, bronzeMat, 0, 1.12,  0);
    addBox(maul, 0.32, 0.15, 0.055, coreMat,  0, 1.12,  0, 0, 0, 0, false, false);
    addCone(maul, 0.07, 0.24, 6, ironMat, 0, 1.40, 0);

    return {
        group,
        limbs: { head, torso, armL, armR, legL, legR, coreLight, coreMat }
    };
}

// 2B. CAVE STALKER (~1.15m Tall, ~1.55m Long, Lifted Iridescent Obsidian & Muscular Legs)
function buildCaveStalkerMesh(textures) {
    const tex = textures || {};
    const group = new THREE.Group();

    const obsidianDark  = matPhong(0x283242, 95, tex.carvedStone);
    const slateMid      = matPhong(0x3d4d63, 85, tex.carvedStone);
    const carapaceSheen = matPhong(0x2e586e, 115, null, { specular: 0x6ad8e8, _hint: 'scales:chitin' });
    const mandibleMat   = matPhong(0x3a5266, 95);
    const underbelly    = matLambert(0x5a6778);
    const boneRidge     = matLambert(0xd4cebe);
    const fangMat       = matLambert(0xebe6d8);
    const eyeMat        = matBasic(0x62f5ff);

    // --- SLEEK SEGMENTED CARAPACE TORSO (y = 0.60) ---
    const torso = new THREE.Group();
    torso.position.set(0, 0.60, -0.02);
    group.add(torso);

    const segs = [
        { z:  0.34, y:  0.10, w: 0.58, h: 0.30, d: 0.34, rx:  0.16, mat: obsidianDark },
        { z:  0.08, y:  0.13, w: 0.52, h: 0.28, d: 0.32, rx: -0.04, mat: slateMid },
        { z: -0.18, y:  0.07, w: 0.44, h: 0.24, d: 0.30, rx: -0.18, mat: obsidianDark },
        { z: -0.42, y: -0.02, w: 0.34, h: 0.20, d: 0.26, rx: -0.28, mat: slateMid },
        { z: -0.62, y: -0.09, w: 0.24, h: 0.16, d: 0.22, rx: -0.32, mat: obsidianDark }
    ];
    for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        addBox(torso, s.w, s.h, s.d, s.mat, 0, s.y, s.z, s.rx, 0, 0);
        addBox(torso, s.w + 0.06, 0.068, s.d * 0.78, carapaceSheen, 0, s.y + s.h * 0.38, s.z - 0.02, s.rx, 0, 0);
        addBox(torso, s.w * 0.72, 0.08, s.d * 0.84, underbelly, 0, s.y - s.h * 0.42, s.z, s.rx, 0, 0);
    }

    // Jagged Dorsal Bone Spines with Carapace Socket Collars
    const spines = [
        { x:  0.00, y: 0.36, z:  0.32, r: 0.064, h: 0.30, rx: -0.26, rz:  0.00, glow: true },
        { x: -0.15, y: 0.31, z:  0.24, r: 0.048, h: 0.22, rx: -0.20, rz:  0.36, glow: false },
        { x:  0.15, y: 0.31, z:  0.24, r: 0.048, h: 0.22, rx: -0.20, rz: -0.36, glow: false },
        { x:  0.00, y: 0.39, z:  0.06, r: 0.072, h: 0.34, rx: -0.34, rz:  0.00, glow: true },
        { x:  0.00, y: 0.30, z: -0.18, r: 0.058, h: 0.26, rx: -0.42, rz:  0.00, glow: false },
        { x:  0.00, y: 0.18, z: -0.42, r: 0.046, h: 0.20, rx: -0.52, rz:  0.00, glow: false }
    ];
    for (let i = 0; i < spines.length; i++) {
        const sp = spines[i];
        // Carapace socket collar at base of each spine
        addCyl(torso, sp.r * 1.18, sp.r * 1.48, 0.07, 6, carapaceSheen, sp.x, sp.y - sp.h * 0.38, sp.z, sp.rx, 0, sp.rz);
        addCone(torso, sp.r, sp.h, 5, boneRidge, sp.x, sp.y, sp.z, sp.rx, 0, sp.rz);
        if (sp.glow) {
            addCone(torso, sp.r * 0.44, sp.h * 0.62, 4, eyeMat, sp.x, sp.y - 0.01, sp.z + 0.022, sp.rx, 0, sp.rz, false, false);
        }
    }

    // --- SWEEPING BARBED TAIL (limbs.tail) ---
    const tail = new THREE.Group();
    tail.position.set(0, -0.10, -0.68);
    torso.add(tail);

    addBox(tail, 0.18, 0.13, 0.24, obsidianDark,  0, -0.02, -0.10,  0.12, 0, 0);
    addBox(tail, 0.14, 0.10, 0.24, carapaceSheen, 0,  0.04, -0.30,  0.34, 0, 0);
    addBox(tail, 0.09, 0.08, 0.22, obsidianDark,  0,  0.14, -0.46,  0.58, 0, 0);
    addCone(tail, 0.032, 0.13, 4, boneRidge, 0, 0.12, -0.26, -0.35, 0, 0);
    addCone(tail, 0.028, 0.12, 4, boneRidge, 0, 0.22, -0.42, -0.25, 0, 0);
    addCone(tail, 0.034, 0.19, 4, boneRidge, -0.035, 0.26, -0.58, 0.88, 0,  0.18);
    addCone(tail, 0.034, 0.19, 4, boneRidge,  0.035, 0.26, -0.58, 0.88, 0, -0.18);

    // --- PREDATORY HEAD WITH BIOLUMINESCENT EYES & FLARED SPLIT MANDIBLE JAW ---
    const head = new THREE.Group();
    head.position.set(0, 0.66, 0.44);
    group.add(head);

    addBox(head, 0.36, 0.20, 0.32, obsidianDark,  0, 0.04, 0.12, 0.08, 0, 0);
    addBox(head, 0.28, 0.12, 0.24, slateMid,      0, 0.02, 0.28, 0.14, 0, 0);
    addBox(head, 0.40, 0.075, 0.26, carapaceSheen, 0, 0.14, 0.10, 0.16, 0, 0);
    for (let sx = -1; sx <= 1; sx += 2) {
        addCone(head, 0.048, 0.24, 5, boneRidge, sx * 0.22, 0.10, 0.01, -0.82, sx * 0.36, -sx * 0.44);
        // 6 Bioluminescent Pale-Teal Eyes
        addBox(head, 0.076, 0.040, 0.042, eyeMat, sx * 0.100, 0.072, 0.295, 0, sx * 0.26, -sx * 0.20, false, false);
        addBox(head, 0.036, 0.028, 0.036, eyeMat, sx * 0.152, 0.094, 0.225, 0, sx * 0.42, 0, false, false);
        addBox(head, 0.030, 0.024, 0.032, eyeMat, sx * 0.046, 0.102, 0.282, 0, 0, 0, false, false);
        // Thickened Upper Fangs (r = 0.026..0.032)
        addCone(head, 0.028, 0.095, 4, fangMat, sx * 0.105, -0.062, 0.33, Math.PI, 0, 0);
        addCone(head, 0.024, 0.074, 4, fangMat, sx * 0.048, -0.056, 0.36, Math.PI, 0, 0);
    }

    // Flared Articulated Split Mandible Jaw (sx * 0.14, ry = -sx * 0.28 in 0x3a5266)
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.055, 0.06);
    head.add(jaw);

    addBox(jaw, 0.20, 0.065, 0.16, obsidianDark, 0, -0.025, 0.08);
    for (let sx = -1; sx <= 1; sx += 2) {
        addBox(jaw, 0.095, 0.075, 0.28, mandibleMat, sx * 0.14, -0.022, 0.19, 0, -sx * 0.28, 0);
        addCone(jaw, 0.036, 0.15, 4, fangMat, sx * 0.155, -0.010, 0.34, Math.PI * 0.44, -sx * 0.44, 0);
        addCone(jaw, 0.024, 0.075, 4, fangMat, sx * 0.105,  0.036, 0.23);
    }

    // --- 4 THICKENED MUSCULAR ARACHNID/REPTILIAN LEGS (Grounded cleanly at y = 0) ---
    const buildCrawlerLeg = (sx, socketX, socketY, socketZ, zReach, xReachBoost) => {
        const leg = new THREE.Group();
        leg.position.set(sx * socketX, socketY, socketZ);

        // Thick coxa socket embedded solidly in carapace
        addBox(leg, 0.16, 0.16, 0.16, carapaceSheen, 0, 0, 0);

        const kx = sx * (0.30 + (xReachBoost || 0));
        const ky = 0.21;
        const kz = zReach * 0.12;

        const ax = sx * (0.45 + (xReachBoost || 0));
        const ay = -socketY + 0.10;
        const az = zReach * 0.22;

        // ~1.7x thickened muscular segments
        addLimbSegment(leg, 0, 0, 0, kx, ky, kz, 0.082, 0.105, 8, obsidianDark);
        addLimbSegment(leg, kx, ky, kz, ax, ay, az, 0.062, 0.082, 8, slateMid);
        // Armored chitin femur plate on upper outer face
        addBox(leg, 0.14, 0.10, 0.18, carapaceSheen, kx * 0.55, ky * 0.55 + 0.06, kz * 0.55, 0, 0, sx * 0.42);

        // Armored knee joint & dorsal bone spur
        addBox(leg, 0.14, 0.14, 0.15, carapaceSheen, kx, ky, kz);
        addCone(leg, 0.044, 0.17, 5, boneRidge, kx + sx * 0.02, ky + 0.10, kz, 0, 0, -sx * 0.30);

        // Thick lower tarsus + curved cone talons planted cleanly at y = 0
        const footY = -socketY;
        addLimbSegment(leg, ax, ay, az, ax + sx * 0.025, footY + 0.036, az + 0.025, 0.045, 0.058, 8, obsidianDark);
        addBox(leg, 0.085, 0.048, 0.095, carapaceSheen, ax + sx * 0.025, footY + 0.024, az + 0.025);
        // 3 Curved cone talons
        addCone(leg, 0.024, 0.13, 4, fangMat, ax + sx * 0.005, footY + 0.024, az + 0.095, Math.PI * 0.48,  sx * 0.24, 0);
        addCone(leg, 0.022, 0.12, 4, fangMat, ax + sx * 0.065, footY + 0.022, az + 0.085, Math.PI * 0.48, -sx * 0.22, 0);
        addCone(leg, 0.020, 0.09, 4, fangMat, ax + sx * 0.025, footY + 0.020, az - 0.050, -Math.PI * 0.48, 0, 0);

        group.add(leg);
        return leg;
    };

    const legFL = buildCrawlerLeg(-1, 0.26, 0.58,  0.26,  1.0, 0.00);
    const legFR = buildCrawlerLeg( 1, 0.26, 0.58,  0.26,  1.0, 0.00);
    const legBL = buildCrawlerLeg(-1, 0.21, 0.52, -0.32, -1.0, 0.05);
    const legBR = buildCrawlerLeg( 1, 0.21, 0.52, -0.32, -1.0, 0.05);

    return {
        group,
        limbs: { head, jaw, torso, tail, legFL, legFR, legBL, legBR, eyeMat }
    };
}

// 2C. ANCIENT WARDEN BOSS (Towering 3.1m Sovereign Colossus — Distinct Silhouette!)
function buildAncientWardenBossMesh(textures) {
    const tex = textures || {};
    const group = new THREE.Group();

    const obsidianDark  = matPhong(0x262c3a, 90, tex.carvedStone);
    const obsidianMid   = matPhong(0x3a4356, 80, tex.carvedStone);
    const ironDark      = matPhong(0x2c3342, 65);
    const goldMat       = matPhong(0xe0ab45, 120);
    const goldDark      = matPhong(0xa37426, 85);
    const steelEdge     = matPhong(0xb8c4d4, 125);
    const cavityMat     = matLambert(0x10131a);
    const moltenBright  = matBasic(0xffe88c);
    const moltenAmber   = matBasic(0xff8c1a);
    const moltenGlass   = matPhong(0xff6b12, 110, null, { emissive: 0xe65300, emissiveIntensity: 0.95, transparent: true, opacity: 0.58 });

    // --- HEROIC WIDE ARMORED GREAVES (x = ±0.40, rz = -side*0.05, grounded at y = 0) ---
    const buildBossLeg = (side) => {
        const leg = new THREE.Group();
        leg.position.set(side * 0.40, 1.24, 0);
        leg.rotation.set(0, side * 0.08, -side * 0.05);

        addSphere(leg, 0.16, 8, 6, ironDark, 0, 0, 0);
        addBox(leg, 0.36, 0.44, 0.38, obsidianMid,  0, -0.26, 0);
        addBox(leg, 0.39, 0.12, 0.41, obsidianDark, 0, -0.14, 0.02);
        addBox(leg, 0.065, 0.38, 0.14, goldMat, side * 0.188, -0.26, 0.02);
        // Sculpted gilded-bronze knee guard
        addBox(leg, 0.32, 0.16, 0.32, ironDark, 0, -0.54, 0);
        addBox(leg, 0.25, 0.23, 0.12, goldMat,  0, -0.54, 0.175);
        addOcta(leg, 0.075, moltenAmber, 0, -0.54, 0.24, 0.7, 1.0, 0.5, 0, 0, 0, false, false);
        // Massive armored greave
        addBox(leg, 0.38, 0.44, 0.40, obsidianDark, 0, -0.82, 0.01);
        addBox(leg, 0.26, 0.38, 0.08, obsidianMid,  0, -0.82, 0.205);
        addBox(leg, 0.41, 0.07, 0.43, goldDark,     0, -0.99, 0.01);
        // Counter-tilted sabaton flat at y = 0
        const foot = new THREE.Group();
        foot.position.set(0, -1.14, 0.06);
        foot.rotation.z = side * 0.05;
        leg.add(foot);
        addBox(foot, 0.42, 0.20, 0.54, obsidianDark, 0, 0, 0.01);
        addBox(foot, 0.36, 0.09, 0.14, goldMat,      0, -0.05, 0.24);

        group.add(leg);
        return leg;
    };
    const legL = buildBossLeg(-1);
    const legR = buildBossLeg(1);

    // --- COLOSSAL SOVEREIGN TORSO + HIGH-COLLAR GORGET + 4 SEGMENTED WAR-SKIRT FAULDS ---
    const torso = new THREE.Group();
    torso.position.set(0, 1.88, 0);
    group.add(torso);

    // Narrower waist belt -> huge armored sovereign chest
    addBox(torso, 0.84, 0.24, 0.56, obsidianDark, 0, -0.52, 0);
    addBox(torso, 0.92, 0.12, 0.60, goldMat,      0, -0.38, 0);
    addBox(torso, 0.26, 0.18, 0.10, goldMat,      0, -0.38, 0.315);
    addBox(torso, 0.10, 0.10, 0.06, moltenAmber,  0, -0.38, 0.355, 0, 0, Math.PI * 0.25, false, false);

    // 4 Segmented Knee-Length Obsidian-and-Gold War-Skirt Faulds (front, back, left, right)
    const fauldSpecs = [
        [ 0.00, -0.78,  0.31, 0.34, 0.68, 0.07,  0.10, 0, 0],
        [ 0.00, -0.78, -0.31, 0.44, 0.72, 0.07, -0.10, 0, 0],
        [-0.48, -0.76,  0.00, 0.08, 0.66, 0.46,  0, 0, -0.14],
        [ 0.48, -0.76,  0.00, 0.08, 0.66, 0.46,  0, 0,  0.14]
    ];
    for (let i = 0; i < fauldSpecs.length; i++) {
        const [fx, fy, fz, fw, fh, fd, frx, fry, frz] = fauldSpecs[i];
        addBox(torso, fw, fh, fd, obsidianMid, fx, fy, fz, frx, fry, frz);
        addBox(torso, fw + 0.04, 0.07, fd + 0.04, goldMat, fx, fy - fh * 0.44, fz, frx, fry, frz);
        addBox(torso, fw + 0.03, 0.05, fd + 0.03, goldDark, fx, fy + fh * 0.02, fz, frx, fry, frz);
    }

    // Broad sculpted obsidian cuirass & gilded chevrons
    addBox(torso, 1.14, 0.78, 0.64, obsidianDark, 0,  0.10, 0);
    addBox(torso, 1.30, 0.32, 0.68, obsidianMid,  0,  0.34, 0.02);
    addBox(torso, 1.22, 0.085, 0.72, goldMat,     0,  0.49, 0.02);
    // Tall Armored High-Collar Gorget rising behind the helm!
    addBox(torso, 0.78, 0.34, 0.16, obsidianDark, 0,  0.66, -0.24, -0.16, 0, 0);
    addBox(torso, 0.84, 0.08, 0.18, goldMat,      0,  0.82, -0.26, -0.16, 0, 0);
    addBox(torso, 0.14, 0.28, 0.42, obsidianMid, -0.38, 0.62, -0.06, 0, 0,  0.18);
    addBox(torso, 0.14, 0.28, 0.42, obsidianMid,  0.38, 0.62, -0.06, 0, 0, -0.18);
    addBox(torso, 0.08, 0.52, 0.08, goldMat, -0.36, 0.16, 0.33, 0, 0,  0.24);
    addBox(torso, 0.08, 0.52, 0.08, goldMat,  0.36, 0.16, 0.33, 0, 0, -0.24);

    // Blazing Molten-Amber Chest Furnace (unlit moltenAmber backplate + enlarged 0.16 moltenBright core at z=0.38)
    addBox(torso, 0.46, 0.48, 0.14, cavityMat,   0, 0.12, 0.28);
    addBox(torso, 0.38, 0.40, 0.03, moltenAmber, 0, 0.12, 0.345, 0, 0, 0, false, false);
    addBox(torso, 0.54, 0.07, 0.16, goldMat, 0,  0.37, 0.305);
    addBox(torso, 0.54, 0.07, 0.16, goldMat, 0, -0.13, 0.305);
    addBox(torso, 0.07, 0.54, 0.16, goldMat, -0.25, 0.12, 0.305);
    addBox(torso, 0.07, 0.54, 0.16, goldMat,  0.25, 0.12, 0.305);
    for (let bx = -1; bx <= 1; bx += 2) {
        addBox(torso, 0.034, 0.46, 0.04, obsidianDark, bx * 0.14, 0.12, 0.39);
    }
    addOcta(torso, 0.16, moltenBright, 0, 0.12, 0.38, 0.90, 1.28, 0.68, 0, 0, 0, false, false);
    addOcta(torso, 0.21, moltenGlass,  0, 0.12, 0.36, 0.96, 1.34, 0.74, 0, 0, 0, false, false);
    const coreLight = new THREE.PointLight(0xff8c1a, 0.78, 7.0, 1.8);
    coreLight.position.set(0, 0.12, 0.62);
    torso.add(coreLight);

    // Dorsal obsidian carapace spine & molten vent
    addBox(torso, 0.74, 0.72, 0.20, obsidianDark, 0, 0.14, -0.36);
    addBox(torso, 0.11, 0.52, 0.08, moltenAmber,  0, 0.16, -0.46, 0, 0, 0, false, false);

    for (let sx = -1; sx <= 1; sx += 2) {
        addSphere(torso, 0.20, 8, 6, ironDark, sx * 0.70, 0.38, 0);
    }

    // --- BOLD FLOATING FRACTURED RUNE HALO (0.38x0.18x0.12 stone, 0.40x0.07 gold rims, 0.095 molten shards) ---
    const halo = new THREE.Group();
    halo.position.set(0, 2.74, -0.38);
    group.add(halo);

    const haloRadius = 0.78;
    const haloSegs = 6;
    for (let i = 0; i < haloSegs; i++) {
        const angle = (i / haloSegs) * Math.PI * 2 + 0.25;
        const hx = Math.cos(angle) * haloRadius;
        const hy = Math.sin(angle) * haloRadius;
        addBox(halo, 0.38, 0.18, 0.12, obsidianMid, hx, hy, 0, 0, 0, angle + Math.PI * 0.5);
        addBox(halo, 0.40, 0.07, 0.14, goldMat,     hx, hy, 0, 0, 0, angle + Math.PI * 0.5);
        const gAngle = angle + Math.PI / haloSegs;
        addOcta(halo, 0.095, moltenAmber, Math.cos(gAngle) * haloRadius, Math.sin(gAngle) * haloRadius, 0.01, 0.85, 1.35, 0.65, 0, 0, gAngle, false, false);
    }

    // --- CROWNED OBSIDIAN SOVEREIGN HELM (y = 2.48..3.12) ---
    const head = new THREE.Group();
    head.position.set(0, 2.48, 0);
    group.add(head);

    addBox(head, 0.42, 0.44, 0.44, obsidianDark, 0, 0.22, 0);
    addBox(head, 0.46, 0.12, 0.48, obsidianMid,  0, 0.38, 0.02);
    addBox(head, 0.34, 0.095, 0.07, cavityMat,   0, 0.23, 0.205);
    addBox(head, 0.115, 0.048, 0.05, moltenBright, -0.09, 0.23, 0.232, 0, 0, -0.10, false, false);
    addBox(head, 0.115, 0.048, 0.05, moltenBright,  0.09, 0.23, 0.232, 0, 0,  0.10, false, false);
    addBox(head, 0.068, 0.32, 0.07, goldMat, 0, 0.20, 0.238);
    // 5-Point Sovereign Crown
    addBox(head, 0.48, 0.08, 0.50, goldMat, 0, 0.44, 0.01);
    const crownSpikes = [
        [ 0.00, 0.59,  0.22, 0.050, 0.26],
        [-0.18, 0.56,  0.16, 0.042, 0.20],
        [ 0.18, 0.56,  0.16, 0.042, 0.20],
        [-0.22, 0.54, -0.06, 0.038, 0.16],
        [ 0.22, 0.54, -0.06, 0.038, 0.16]
    ];
    for (let i = 0; i < crownSpikes.length; i++) {
        const [cx, cy, cz, cr, ch] = crownSpikes[i];
        addCone(head, cr, ch, 4, goldMat, cx, cy, cz);
    }

    // --- DUAL-LAYERED PAULDRON MANTLES & HEROIC ARMS ---
    const buildBossArm = (side) => {
        const arm = new THREE.Group();
        arm.position.set(side * 0.74, 2.26, 0);

        addBox(arm, 0.56, 0.14, 0.58, goldMat,      side * 0.10,  0.18, 0, 0, 0, -side * 0.26);
        addBox(arm, 0.50, 0.24, 0.54, obsidianDark, side * 0.08,  0.04, 0, 0, 0, -side * 0.22);
        addBox(arm, 0.44, 0.16, 0.48, obsidianMid,  side * 0.09, -0.14, 0, 0, 0, -side * 0.14);
        addBox(arm, 0.46, 0.055, 0.50, goldDark,    side * 0.09, -0.22, 0, 0, 0, -side * 0.14);
        addCone(arm, 0.058, 0.26, 5, goldMat, side * 0.25, 0.27, 0, 0, 0, -side * 0.45);

        addBox(arm, 0.28, 0.40, 0.30, obsidianMid,  side * 0.02, -0.38, 0);
        addBox(arm, 0.31, 0.12, 0.32, ironDark,     side * 0.02, -0.60, 0);
        addBox(arm, 0.32, 0.46, 0.34, obsidianDark, side * 0.02, -0.86, 0.02);
        addBox(arm, 0.055, 0.28, 0.055, moltenAmber, side * 0.19, -0.86, 0.02, 0, 0, 0, false, false);
        addBox(arm, 0.35, 0.08, 0.37, goldMat,      side * 0.02, -1.04, 0.02);
        addBox(arm, 0.30, 0.24, 0.30, ironDark,     side * 0.02, -1.18, 0.04);

        group.add(arm);
        return arm;
    };
    const armL = buildBossArm(-1);
    const armR = buildBossArm(1);
    armL.rotation.set(-0.14, 0,  0.14);
    armR.rotation.set(-0.18, 0, -0.18);

    // --- TOWERING TOWER-SHIELD ON armL (angled outward ry = 0.34) ---
    const towerShield = new THREE.Group();
    towerShield.position.set(-0.26, -0.80, 0.18);
    towerShield.rotation.y = 0.34;
    armL.add(towerShield);

    addBox(towerShield, 0.10, 1.48, 0.80, obsidianDark, 0, 0, 0);
    addBox(towerShield, 0.12, 1.56, 0.09, goldMat,      0, 0,  0.40);
    addBox(towerShield, 0.12, 1.56, 0.09, goldMat,      0, 0, -0.40);
    addBox(towerShield, 0.12, 0.09, 0.88, goldMat,      0,  0.75, 0);
    addBox(towerShield, 0.12, 0.09, 0.88, goldMat,      0, -0.75, 0);
    addBox(towerShield, 0.11, 0.18, 0.26, goldMat,      0,  0.86, 0);
    addCyl(towerShield, 0.12, 0.18, 0.10, 8, goldMat, -0.06, 0.05, 0, 0, 0, Math.PI * 0.5);
    addOcta(towerShield, 0.11, moltenAmber, -0.11, 0.05, 0, 0.5, 1.25, 0.95, 0, 0, 0, false, false);
    addBox(towerShield, 0.055, 1.02, 0.065, moltenAmber, -0.058, 0, 0, 0, 0, 0, false, false);

    // --- 1.8m RUNIC GREATSWORD-HALBERD SWUNG DIAGONALLY OUTWARD IN armR ---
    const weapon = new THREE.Group();
    weapon.position.set(0.08, -1.16, 0.12);
    weapon.rotation.set(0.24, 0.18, -0.38);
    armR.add(weapon);

    addOcta(weapon, 0.085, goldMat, 0, -0.58, 0, 1, 1.2, 1);
    addCyl(weapon, 0.038, 0.042, 0.92, 8, ironDark, 0, -0.10, 0);
    addCyl(weapon, 0.050, 0.050, 0.22, 8, goldMat,  0,  0.02, 0);
    // Winged gilded crossguard
    addBox(weapon, 0.11, 0.11, 0.56, goldMat, 0, 0.38, 0);
    addCone(weapon, 0.058, 0.18, 4, goldMat, 0, 0.38,  0.34,  Math.PI * 0.5, 0, 0);
    addCone(weapon, 0.058, 0.18, 4, goldMat, 0, 0.38, -0.34, -Math.PI * 0.5, 0, 0);
    // Broad obsidian-and-steel 1.8m greatsword blade with blazing molten fuller
    addBox(weapon, 0.054, 1.50, 0.24, obsidianDark, 0, 1.18, 0);
    addBox(weapon, 0.026, 1.56, 0.30, steelEdge,    0, 1.18, 0);
    addBox(weapon, 0.068, 1.14, 0.07, moltenAmber,  0, 1.12, 0, 0, 0, 0, false, false);
    addCone(weapon, 0.15, 0.38, 4, steelEdge, 0, 2.12, 0, 0, Math.PI * 0.25, 0);

    return {
        group,
        limbs: { head, torso, armL, armR, legL, legR, halo, coreLight, coreMat: moltenAmber }
    };
}

// ============================================================================
// 3. HOMESTEAD & HARDCORE SURVIVAL 3D PROPS (7 TYPES)
// ============================================================================

function buildWallSconce(textures) {
    const group = new THREE.Group();
    const ironMat     = matPhong(0x343c48, 70);
    const brassMat    = matPhong(0xc89944, 100);
    const glassMat    = matPhong(0xffe6b3, 110, null, { emissive: 0xd9822b, emissiveIntensity: 0.20, transparent: true, opacity: 0.32 });
    const flameOuter  = matBasic(0xff8c1a);
    const flameInner  = matBasic(0xfff7cc);

    // Wall backplate flush at z = -0.18
    addBox(group, 0.16, 0.46, 0.036, ironMat, 0, 0.55, -0.18);
    addBox(group, 0.21, 0.06, 0.044, ironMat, 0, 0.76, -0.18);
    addBox(group, 0.21, 0.06, 0.044, ironMat, 0, 0.34, -0.18);
    addSphere(group, 0.017, 6, 6, brassMat, 0, 0.72, -0.156);
    addSphere(group, 0.017, 6, 6, brassMat, 0, 0.38, -0.156);

    // Horizontal iron bracket arm + diagonal strut
    addBox(group, 0.048, 0.048, 0.34, ironMat, 0, 0.58, -0.02);
    addLimbSegment(group, 0, 0.39, -0.16, 0, 0.58, 0.08, 0.022, 0.024, 6, ironMat);

    // Brass oil-lamp reservoir & lantern cage at z = +0.13
    const lz = 0.13;
    addCyl(group, 0.10, 0.07, 0.08, 8, brassMat, 0, 0.61, lz);
    addCyl(group, 0.125, 0.105, 0.03, 8, ironMat, 0, 0.66, lz);
    // Translucent warm glass panes (opacity 0.32 reveals 2-layer inner flame cleanly!)
    addCyl(group, 0.095, 0.085, 0.22, 6, glassMat, 0, 0.78, lz, 0, 0, 0, false, false);
    for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        addCyl(group, 0.013, 0.013, 0.24, 6, brassMat, Math.cos(a) * 0.104, 0.78, lz + Math.sin(a) * 0.104);
    }
    // 2-Layer glowing flame teardrop inside (grouped for fuel gating)
    const flameMesh = new THREE.Group();
    addCone(flameMesh, 0.042, 0.125, 6, flameOuter, 0, 0.77, lz, 0, 0, 0, false, false);
    addSphere(flameMesh, 0.028, 6, 6, flameInner, 0, 0.74, lz, 0.9, 1.35, 0.9, false, false);
    group.add(flameMesh);

    // Domed chimney hood & brass finial
    addCone(group, 0.148, 0.11, 8, ironMat,  0, 0.94, lz);
    addCyl(group, 0.042, 0.054, 0.06, 8, brassMat, 0, 1.01, lz);
    addSphere(group, 0.024, 6, 6, brassMat, 0, 1.055, lz);

    const flameLight = new THREE.PointLight(0xffa43b, 1.15, 7.0, 1.6);
    flameLight.position.set(0, 0.78, lz + 0.08);
    group.add(flameLight);

    return { group, light: flameLight, flameMesh, limbs: { flameLight, flameMesh } };
}

function buildWeaponRack(textures) {
    const tex = textures || {};
    const group = new THREE.Group();
    const oakDark  = matLambert(0x52341d, tex.bark);
    const oakMid   = matLambert(0x784e2c, tex.bark);
    const ashShaft = matLambert(0x9b7244, tex.bark);
    const leather  = matLambert(0x3e2518);
    const ironMat  = matPhong(0x323945, 68);
    const steelMat = matPhong(0xb4c0ce, 115);

    // Timber A-frame uprights grounded cleanly on foot-sleds at y = 0
    for (let sx = -1; sx <= 1; sx += 2) {
        const px = sx * 0.56;
        addBox(group, 0.10, 0.08, 0.56, oakDark, px, 0.04, 0);
        addLimbSegment(group, px, 0.06,  0.22, px, 1.08,  0.03, 0.044, 0.050, 6, oakMid);
        addLimbSegment(group, px, 0.06, -0.22, px, 1.08, -0.03, 0.044, 0.050, 6, oakMid);
        addBox(group, 0.12, 0.09, 0.14, oakDark, px, 1.10, 0);
        addBox(group, 0.13, 0.04, 0.15, ironMat, px, 1.04, 0);
    }

    // Lower horizontal stretcher beam (y = 0.14)
    addBox(group, 1.12, 0.065, 0.075, oakDark, 0, 0.14, 0);

    // Twin horizontal notched oak crossbars & deep forged iron U-cradle hooks
    const barSpecs = [
        { y: 0.46, z: 0.11, hookD: 0.12 },
        { y: 0.84, z: 0.05, hookD: 0.10 }
    ];
    for (let i = 0; i < barSpecs.length; i++) {
        const b = barSpecs[i];
        addBox(group, 1.24, 0.075, 0.075, oakDark, 0, b.y, b.z);
        for (let sx = -1; sx <= 1; sx += 2) {
            addBox(group, 0.055, 0.11, 0.095, ironMat, sx * 0.36, b.y + 0.01, b.z + 0.02);
            addBox(group, 0.048, 0.032, b.hookD, ironMat, sx * 0.36, b.y - 0.01, b.z + 0.04 + b.hookD * 0.5);
            addBox(group, 0.048, 0.075, 0.028, ironMat, sx * 0.36, b.y + 0.03, b.z + 0.04 + b.hookD);
        }
    }

    // DISPLAYED WEAPON 1 (Upper Bar): Forged Leaf-Bladed Spear
    const spear = new THREE.Group();
    spear.position.set(0.02, 0.88, 0.13);
    group.add(spear);
    addCyl(spear, 0.020, 0.020, 1.48, 8, ashShaft, -0.08, 0, 0, 0, 0, Math.PI * 0.5);
    addCyl(spear, 0.025, 0.025, 0.24, 8, leather,  -0.14, 0, 0, 0, 0, Math.PI * 0.5);
    addCyl(spear, 0.026, 0.022, 0.12, 8, ironMat,   0.64, 0, 0, 0, 0, Math.PI * 0.5);
    addBox(spear, 0.16, 0.075, 0.018, steelMat, 0.76, 0, 0);
    addCone(spear, 0.042, 0.14, 4, steelMat, 0.90, 0, 0, 0, 0, -Math.PI * 0.5);

    // DISPLAYED WEAPON 2 (Lower Bar): Beveled Nordic Battle Axe (ashShaft handle, offset forward z = 0.19)
    const axe = new THREE.Group();
    axe.position.set(-0.22, 0.49, 0.19);
    group.add(axe);
    addCyl(axe, 0.022, 0.024, 1.04, 8, ashShaft, -0.02, 0, 0, 0, 0, Math.PI * 0.5);
    addCyl(axe, 0.028, 0.028, 0.22, 8, leather,  -0.34, 0, 0, 0, 0, Math.PI * 0.5);
    addBox(axe, 0.11, 0.09, 0.07, ironMat,  0.34,  0.00, 0);
    addBox(axe, 0.14, 0.22, 0.032, ironMat, 0.36, -0.14, 0);
    addBox(axe, 0.19, 0.085, 0.016, steelMat, 0.37, -0.25, 0);
    addCone(axe, 0.032, 0.09, 4, ironMat, 0.34, 0.09, 0);

    // Leaning Wooden Buckler Shield resting cleanly on lower right side (y = 0)
    const buckler = new THREE.Group();
    buckler.position.set(0.38, 0.232, 0.16);
    buckler.rotation.set(-0.22, -0.28, 0);
    group.add(buckler);
    addCyl(buckler, 0.22, 0.22, 0.036, 12, oakMid, 0, 0, 0, Math.PI * 0.5, 0, 0);
    addTorus(buckler, 0.215, 0.018, 6, 14, Math.PI * 2, ironMat, 0, 0, 0);
    addSphere(buckler, 0.062, 8, 6, steelMat, 0, 0, 0.022, 1.0, 1.0, 0.55);

    return { group, limbs: {} };
}

function buildArmorStand(textures) {
    const tex = textures || {};
    const group = new THREE.Group();

    const stoneMat   = matLambert(0x5f6773, tex.carvedStone);
    const oakDark    = matLambert(0x54361e, tex.bark);
    const oakMid     = matLambert(0x784e2c, tex.bark);
    const leatherMat = matLambert(0x4d2e1b);
    const ironMat    = matPhong(0x3a4250, 75);
    const bronzeMat  = matPhong(0xc89440, 100);
    const studMat    = matPhong(0xe6be62, 115);

    // Heavy octagonal stone-trimmed plinth grounded cleanly at y = 0
    addCyl(group, 0.34, 0.38, 0.10, 8, stoneMat, 0, 0.05, 0);
    addCyl(group, 0.24, 0.28, 0.08, 8, oakDark,  0, 0.14, 0);

    // Carved oak T-post mannequin
    addCyl(group, 0.052, 0.062, 1.38, 8, oakMid, 0, 0.84, 0);
    addBox(group, 0.64, 0.085, 0.085, oakDark, 0, 1.36, 0);
    addCyl(group, 0.044, 0.050, 0.10, 8, oakDark, 0, 1.54, 0);
    addSphere(group, 0.105, 10, 8, oakMid, 0, 1.66, 0, 0.92, 1.08, 0.92);

    // Forged Iron Helmet Cap over the top knob (y = 1.68)
    addSphere(group, 0.128, 12, 8, ironMat, 0, 1.68, 0, 1.0, 1.05, 1.04, true, true, 0, Math.PI * 2, 0, Math.PI * 0.58);
    addTorus(group, 0.126, 0.016, 6, 12, Math.PI * 2, bronzeMat, 0, 1.67, 0, Math.PI * 0.5, 0, 0);
    addBox(group, 0.026, 0.11, 0.024, bronzeMat, 0, 1.63, 0.125);

    // Tapered Iron-and-Leather Cuirass (chest 0.48 -> waist 0.36 + front hanging tasset skirt)
    addBox(group, 0.48, 0.34, 0.26, leatherMat, 0, 1.24, 0);
    addBox(group, 0.36, 0.24, 0.24, leatherMat, 0, 0.98, 0);
    // Hammered iron breastplate & backplate
    addBox(group, 0.44, 0.32, 0.06, ironMat, 0, 1.24,  0.145);
    addBox(group, 0.34, 0.20, 0.06, ironMat, 0, 0.98,  0.135);
    addBox(group, 0.42, 0.44, 0.06, ironMat, 0, 1.16, -0.145);
    // Bronze gorget neck collar & leather waist belt
    addCyl(group, 0.14, 0.18, 0.08, 10, bronzeMat, 0, 1.44, 0);
    addBox(group, 0.42, 0.075, 0.28, oakDark,   0, 0.87, 0);
    addBox(group, 0.10, 0.095, 0.06, bronzeMat, 0, 0.87, 0.158);
    // Front hanging tasset skirt plates
    addBox(group, 0.32, 0.22, 0.045, leatherMat, 0, 0.72, 0.13, 0.08, 0, 0);
    addBox(group, 0.28, 0.18, 0.032, ironMat,    0, 0.73, 0.145, 0.08, 0, 0);
    addBox(group, 0.34, 0.04, 0.048, bronzeMat,  0, 0.62, 0.14, 0.08, 0, 0);

    // Brass studs & shoulder straps
    for (let sx = -1; sx <= 1; sx += 2) {
        addSphere(group, 0.020, 6, 6, studMat, sx * 0.14, 1.32, 0.178);
        addSphere(group, 0.020, 6, 6, studMat, sx * 0.14, 1.16, 0.178);
        addSphere(group, 0.018, 6, 6, studMat, sx * 0.11, 0.98, 0.168);
        addBox(group, 0.09, 0.05, 0.28, leatherMat, sx * 0.15, 1.42, 0);
    }

    // Mirrored Forged Bronze Pauldrons seated snugly on BOTH shoulders at x = ±0.25 (zero gap!)
    for (let sx = -1; sx <= 1; sx += 2) {
        addBox(group, 0.24, 0.16, 0.28, bronzeMat, sx * 0.25, 1.36, 0, 0, 0, -sx * 0.26);
        addBox(group, 0.26, 0.05, 0.30, ironMat,   sx * 0.27, 1.43, 0, 0, 0, -sx * 0.26);
        addBox(group, 0.20, 0.12, 0.24, bronzeMat, sx * 0.29, 1.24, 0, 0, 0, -sx * 0.16);
        addSphere(group, 0.018, 6, 6, studMat, sx * 0.37, 1.36,  0.08);
        addSphere(group, 0.018, 6, 6, studMat, sx * 0.37, 1.36, -0.08);
    }

    return { group, limbs: {} };
}

function buildClayCrock(textures) {
    const tex = textures || {};
    const group = new THREE.Group();

    const clayGlaze  = matPhong(0xb0502d, 90);
    const clayDark   = matPhong(0x82371d, 70);
    const clayRim    = matPhong(0xc8623a, 98);
    const twineMat   = matLambert(0xd6c192);
    const woodLidMat = matLambert(0x7c532f, tex.bark);
    const woodKnob   = matLambert(0x5c3b1e, tex.bark);

    // Smooth LatheGeometry turned terracotta preservation jar grounded cleanly at y = 0
    const crockProfile = [
        [0.002, 0.00],
        [0.190, 0.00],
        [0.215, 0.07],
        [0.268, 0.22],
        [0.288, 0.38],
        [0.272, 0.52],
        [0.222, 0.64],
        [0.212, 0.68],
        [0.240, 0.74],
        [0.210, 0.75]
    ];
    addLathe(group, crockProfile, 18, clayGlaze, 0, 0, 0);

    // Waxed twine rim wrap & hanging knot tails
    addTorus(group, 0.218, 0.018, 6, 16, Math.PI * 2, twineMat, 0, 0.67, 0, Math.PI * 0.5, 0, 0);
    addSphere(group, 0.026, 6, 6, twineMat, 0, 0.67, 0.232);
    addCyl(group, 0.009, 0.009, 0.11, 6, twineMat, -0.016, 0.60, 0.236, 0.08, 0, -0.18);
    addCyl(group, 0.009, 0.009, 0.09, 6, twineMat,  0.016, 0.61, 0.236, 0.08, 0,  0.22);

    // Twin Curved TorusGeometry Ceramic Loop Handles on sides
    for (let sx = -1; sx <= 1; sx += 2) {
        addTorus(group, 0.085, 0.022, 6, 10, Math.PI, clayRim, sx * 0.255, 0.48, 0, 0, 0, sx * -Math.PI * 0.5);
    }

    // Fitted wooden lid & carved center knob
    addCyl(group, 0.225, 0.232, 0.055, 16, woodLidMat, 0, 0.77, 0);
    addCyl(group, 0.048, 0.060, 0.068, 10, woodKnob,   0, 0.83, 0);

    return { group, limbs: {} };
}

function buildCharcoalPit(textures) {
    const tex = textures || {};
    const group = new THREE.Group();

    const earthDark  = matLambert(0x3a2e25, tex.terrain);
    const turfMat    = matLambert(0x4b5e34, tex.terrain);
    const turfLight  = matLambert(0x5b6e3c, tex.terrain);
    const stoneMat   = matLambert(0x626872, tex.carvedStone);
    const charredLog = matLambert(0x231e1b, tex.bark);
    const woodLog    = matLambert(0x634024, tex.bark);
    const emberHot   = matBasic(0xff6b1a);
    const emberGlow  = matBasic(0xffb438);

    // 12 Perimeter hearth stones with deterministic size/angle jitter grounded cleanly at y = 0
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        if (Math.sin(a) > 0.72 && Math.abs(Math.cos(a)) < 0.45) continue;
        const jW = 0.20 + ((i * 37) % 7) * 0.012;
        const jH = 0.13 + ((i * 53) % 5) * 0.014;
        const jD = 0.16 + ((i * 29) % 6) * 0.010;
        const jR = 0.61 + ((i * 19) % 5 - 2) * 0.014;
        const jTilt = (((i * 41) % 7) - 3) * 0.06;
        addBox(group, jW, jH, jD, stoneMat, Math.cos(a) * jR, jH * 0.5, Math.sin(a) * jR, jTilt * 0.5, -a + jTilt, 0);
    }

    // Single Domed Earthen Mound (SphereGeometry hemisphere 0.62, scaled (1, 1.15, 1), grounded at y = 0)
    addSphere(group, 0.62, 16, 10, earthDark, 0, 0.0, 0, 1.0, 1.15, 1.0, true, true, 0, Math.PI * 2, 0, Math.PI * 0.50);

    // 6 Organic Contoured Grassy-Turf Patches hugging the earthen dome cleanly
    const turfPatches = [
        [ 0.26, 0.40,  0.20, 0.22, 0.14, 0.20, turfMat],
        [-0.28, 0.38,  0.16, 0.24, 0.14, 0.22, turfLight],
        [ 0.04, 0.42, -0.30, 0.26, 0.14, 0.20, turfMat],
        [-0.32, 0.24, -0.22, 0.22, 0.15, 0.22, turfLight],
        [ 0.34, 0.24, -0.20, 0.22, 0.15, 0.20, turfMat],
        [-0.08, 0.50,  0.24, 0.19, 0.12, 0.19, turfLight]
    ];
    for (let i = 0; i < turfPatches.length; i++) {
        const [tx, ty, tz, sx, sy, sz, tm] = turfPatches[i];
        addSphere(group, 1.0, 8, 6, tm, tx, ty, tz, sx, sy, sz);
    }

    // Open TorusGeometry Stone Flue Ring at y = 0.70 revealing glowing emberHot core at y = 0.71!
    addTorus(group, 0.15, 0.045, 6, 12, Math.PI * 2, stoneMat, 0, 0.70, 0, Math.PI * 0.5, 0, 0);
    addCyl(group, 0.11, 0.11, 0.04, 10, emberHot, 0, 0.71, 0, 0, 0, 0, false, false);
    addSphere(group, 0.045, 6, 6, emberGlow, 0, 0.725, 0, 1.1, 0.6, 1.1, false, false);

    // Recessed Front Draft Vent Arch with Stacked Charred Logs & Smoldering Embers
    addBox(group, 0.36, 0.26, 0.24, stoneMat,   0, 0.13, 0.52);
    addBox(group, 0.24, 0.18, 0.26, charredLog, 0, 0.09, 0.54);
    addBox(group, 0.20, 0.06, 0.18, emberHot,   0, 0.035, 0.60, 0, 0, 0, false, false);
    addSphere(group, 0.042, 6, 6, emberGlow, -0.05, 0.058, 0.62, 1.2, 0.7, 1.0, false, false);
    addSphere(group, 0.036, 6, 6, emberGlow,  0.06, 0.052, 0.63, 1.0, 0.7, 1.2, false, false);

    addCyl(group, 0.044, 0.046, 0.34, 8, charredLog, -0.06, 0.11, 0.62, Math.PI * 0.48,  0.12, 0);
    addCyl(group, 0.042, 0.044, 0.34, 8, woodLog,     0.06, 0.11, 0.64, Math.PI * 0.48, -0.10, 0);
    addCyl(group, 0.040, 0.042, 0.30, 8, charredLog,  0.00, 0.17, 0.60, Math.PI * 0.48,  0.02, 0);

    const emberLight = new THREE.PointLight(0xff6b1a, 0.90, 5.5, 1.6);
    emberLight.position.set(0, 0.24, 0.74);
    group.add(emberLight);

    return { group, limbs: { emberLight } };
}

function buildBerryPlanter(textures) {
    const tex = textures || {};
    const group = new THREE.Group();

    const oakDark    = matLambert(0x52341c, tex.bark);
    const oakMid     = matLambert(0x754c2a, tex.bark);
    const oakTrim    = matLambert(0x885b35, tex.bark);
    const ironMat    = matPhong(0x2e3540, 65);
    const soilMat    = matLambert(0x332419, tex.terrain);
    const stemMat    = matLambert(0x4a331e);
    const leafDark   = matLambert(0x2d5a27);
    const leafMid    = matLambert(0x3f7a32);
    const leafBright = matLambert(0x56963d);
    const berryMat   = matPhong(0xdc2638, 95);

    const half = 0.44;
    for (let sx = -1; sx <= 1; sx += 2) {
        for (let sz = -1; sz <= 1; sz += 2) {
            addBox(group, 0.11, 0.40, 0.11, oakDark, sx * half, 0.20, sz * half);
            addBox(group, 0.125, 0.055, 0.125, ironMat, sx * half, 0.31, sz * half);
            addBox(group, 0.125, 0.055, 0.125, ironMat, sx * half, 0.08, sz * half);
        }
    }
    const plankYs = [0.11, 0.26];
    for (let i = 0; i < plankYs.length; i++) {
        const py = plankYs[i];
        const m = (i === 0) ? oakDark : oakMid;
        addBox(group, 0.84, 0.14, 0.055, m, 0, py,  half);
        addBox(group, 0.84, 0.14, 0.055, m, 0, py, -half);
        addBox(group, 0.055, 0.14, 0.84, m,  half, py, 0);
        addBox(group, 0.055, 0.14, 0.84, m, -half, py, 0);
    }

    // Beveled Top Wooden Trim Rail around all 4 sides (y = 0.36)
    addBox(group, 0.98, 0.048, 0.095, oakTrim, 0, 0.36,  half);
    addBox(group, 0.98, 0.048, 0.095, oakTrim, 0, 0.36, -half);
    addBox(group, 0.095, 0.048, 0.98, oakTrim,  half, 0.36, 0);
    addBox(group, 0.095, 0.048, 0.98, oakTrim, -half, 0.36, 0);

    // Rich dark soil bed
    addBox(group, 0.82, 0.30, 0.82, soilMat, 0, 0.17, 0);
    addSphere(group, 0.38, 10, 6, soilMat, 0, 0.32, 0, 1.05, 0.26, 1.05);

    // Woody branching berry bush stems
    addLimbSegment(group, 0, 0.34, 0,  0.14, 0.62,  0.10, 0.022, 0.032, 6, stemMat);
    addLimbSegment(group, 0, 0.34, 0, -0.15, 0.64,  0.08, 0.022, 0.032, 6, stemMat);
    addLimbSegment(group, 0, 0.34, 0,  0.04, 0.66, -0.14, 0.022, 0.032, 6, stemMat);

    // Faceted DodecahedronGeometry Leaf Clusters
    const foliage = [
        [ 0.00, 0.72,  0.00, 0.26, leafMid,    0.2, 0.4, 0.1],
        [-0.20, 0.62,  0.14, 0.21, leafDark,   0.5, 0.1, 0.3],
        [ 0.21, 0.60,  0.12, 0.20, leafBright, 0.1, 0.6, 0.2],
        [ 0.16, 0.64, -0.16, 0.21, leafDark,   0.3, 0.2, 0.5],
        [-0.18, 0.65, -0.15, 0.20, leafMid,    0.4, 0.5, 0.1],
        [ 0.02, 0.88, -0.02, 0.19, leafBright, 0.2, 0.3, 0.4],
        [ 0.00, 0.48,  0.04, 0.20, leafDark,   0.1, 0.2, 0.3]
    ];
    for (let i = 0; i < foliage.length; i++) {
        const [fx, fy, fz, fr, fm, rx, ry, rz] = foliage[i];
        addDodeca(group, fr, fm, fx, fy, fz, 1.05, 0.92, 1.05, rx, ry, rz);
    }

    // Tight 2-3 Crimson Berry Sprigs nestled visibly in outer foliage creases
    const sprigCenters = [
        [-0.22, 0.64,  0.34],
        [ 0.24, 0.62,  0.31],
        [ 0.02, 0.84,  0.21],
        [ 0.23, 0.68, -0.33],
        [-0.24, 0.66, -0.31],
        [-0.37, 0.62,  0.08],
        [ 0.36, 0.63,  0.04],
        [ 0.08, 1.00,  0.06]
    ];
    for (let i = 0; i < sprigCenters.length; i++) {
        const [cx, cy, cz] = sprigCenters[i];
        addSphere(group, 0.032, 6, 6, berryMat, cx,         cy,         cz);
        addSphere(group, 0.028, 6, 6, berryMat, cx + 0.028, cy - 0.022, cz + 0.014);
        if (i % 2 === 0) {
            addSphere(group, 0.026, 6, 6, berryMat, cx - 0.024, cy - 0.020, cz + 0.018);
        }
    }

    return { group, limbs: {} };
}

function buildLeatherBellows(textures) {
    const tex = textures || {};
    const group = new THREE.Group();

    const oakDark    = matLambert(0x52341d, tex.bark);
    const oakMid     = matLambert(0x7c522e, tex.bark);
    const leatherMid = matLambert(0x6e3a20);
    const leatherDk  = matLambert(0x4c2614);
    const brassMat   = matPhong(0xcc9942, 105);
    const ironMat    = matPhong(0x2d3440, 72);

    // Forged iron resting feet grounded cleanly at y = 0
    addBox(group, 0.34, 0.035, 0.05, ironMat, 0, 0.018,  0.06);
    addBox(group, 0.22, 0.035, 0.05, ironMat, 0, 0.018, -0.22);

    const buildPaddle = (parent, isTop) => {
        const m = isTop ? oakMid : oakDark;
        addCyl(parent, 0.22, 0.22, 0.034, 12, m, 0, 0, -0.04);
        addBox(parent, 0.26, 0.034, 0.22, m, 0, 0, 0.14);
        addCyl(parent, 0.028, 0.034, 0.28, 8, oakDark, 0, 0, -0.34, Math.PI * 0.5, 0, 0);
        addSphere(parent, 0.036, 8, 6, brassMat, 0, 0, -0.48);
        for (let i = 0; i < 8; i++) {
            const a = -Math.PI * 0.78 + (i / 7) * Math.PI * 1.56;
            const ry = isTop ? 0.020 : -0.020;
            addSphere(parent, 0.011, 5, 5, brassMat, Math.sin(a) * 0.20, ry, -0.04 + Math.cos(a) * 0.20);
        }
    };

    const lowerPaddle = new THREE.Group();
    lowerPaddle.position.set(0, 0.052, 0);
    group.add(lowerPaddle);
    buildPaddle(lowerPaddle, false);

    const upperPaddle = new THREE.Group();
    upperPaddle.position.set(0, 0.095, 0.26);
    upperPaddle.rotation.x = 0.36;
    group.add(upperPaddle);
    const upperInner = new THREE.Group();
    upperInner.position.set(0, 0, -0.26);
    upperPaddle.add(upperInner);
    buildPaddle(upperInner, true);

    // Visible Horizontal Brass Hinge Pin & Bridging Strap at (0, 0.095, 0.26)
    addCyl(group, 0.016, 0.016, 0.22, 8, brassMat, 0, 0.095, 0.26, 0, 0, Math.PI * 0.5);
    addBox(group, 0.16, 0.024, 0.09, brassMat, 0, 0.108, 0.25, 0.16, 0, 0);

    // 4 Pleated Chestnut Leather Accordion Folds
    for (let f = 0; f < 4; f++) {
        const t = (f + 0.5) / 4;
        const fy = 0.070 + t * 0.16;
        const fTilt = t * 0.34;
        const rad = (f % 2 === 0) ? 0.205 : 0.175;
        const lMat = (f % 2 === 0) ? leatherMid : leatherDk;
        addCyl(group, rad, rad, 0.042, 12, lMat, 0, fy, -0.03, fTilt, 0, 0);
        addBox(group, rad * 1.15, 0.040, 0.18, lMat, 0, fy - 0.025, 0.12, fTilt * 0.5, 0, 0);
    }

    // Brass collar ferrule & tapered forged-iron blast nozzle
    addCyl(group, 0.068, 0.082, 0.09, 10, brassMat, 0, 0.085, 0.28, Math.PI * 0.5, 0, 0);
    addCyl(group, 0.028, 0.062, 0.30, 10, ironMat,  0, 0.085, 0.47, Math.PI * 0.5, 0, 0);
    addCyl(group, 0.034, 0.034, 0.03, 10, brassMat, 0, 0.085, 0.61, Math.PI * 0.5, 0, 0);

    return { group, limbs: { upperPaddle } };
}


function buildFirewoodPileMesh(textures) {
    const tex = textures || {};
    const group = new THREE.Group();
    const barkMat = matLambert(0x5b3a22, tex.bark);
    const heartMat = matLambert(0xd9be8c, tex.planks);
    // 4x4 cross-stacked split firewood logs
    for (let layer = 0; layer < 4; layer++) {
        const y = 0.12 + layer * 0.24;
        const rotY = (layer % 2 === 0) ? 0 : Math.PI * 0.5;
        for (let col = -1.5; col <= 1.5; col += 1.0) {
            const jx = ((layer * 7 + Math.round(col * 3)) % 3 - 1) * 0.015;
            const log = new THREE.Group();
            addBox(log, 0.21, 0.20, 0.92, barkMat, 0, 0, 0);
            addBox(log, 0.16, 0.15, 0.93, heartMat, 0, 0, 0);
            log.position.set(rotY === 0 ? col * 0.23 + jx : 0, y, rotY === 0 ? 0 : col * 0.23 + jx);
            log.rotation.y = rotY;
            group.add(log);
        }
    }
    return group;
}

function buildCharcoalPileMesh(textures) {
    const tex = textures || {};
    const group = new THREE.Group();
    const coalMat = matLambert(0x1b1e24, tex.stone);
    const sootMat = matLambert(0x111317, tex.bark);
    for (let i = 0; i < 12; i++) {
        const layer = Math.floor(i / 4);
        const idx = i % 4;
        const x = ((idx % 2) - 0.5) * 0.42 + (((i * 13) % 5) - 2) * 0.03;
        const z = (Math.floor(idx / 2) - 0.5) * 0.42 + (((i * 17) % 5) - 2) * 0.03;
        const y = 0.14 + layer * 0.24;
        addBox(group, 0.34, 0.22, 0.34, i % 2 === 0 ? coalMat : sootMat, x, y, z, ((i * 7) % 3) * 0.06, ((i * 11) % 5) * 0.18, 0);
    }
    return group;
}

function buildV7PropMesh(type, textures) {
    switch (type) {
        case 'wall_sconce':     return buildWallSconce(textures);
        case 'weapon_rack':     return buildWeaponRack(textures);
        case 'armor_stand':     return buildArmorStand(textures);
        case 'clay_crock':      return buildClayCrock(textures);
        case 'charcoal_pit':    return buildCharcoalPit(textures);
        case 'firewood_pile':   return buildFirewoodPileMesh(textures);
        case 'charcoal_pile':   return buildCharcoalPileMesh(textures);
        case 'berry_planter':   return buildBerryPlanter(textures);
        case 'leather_bellows': return buildLeatherBellows(textures);
        default:                return buildClayCrock(textures);
    }
}

// ============================================================================
// EXPORT TO window.AE (cleanly overrides v6Models enemy builders)
// ============================================================================
Object.assign(window.AE, {
    buildAquaticMesh,
    buildRuinSentinelMesh,
    buildCaveStalkerMesh,
    buildAncientWardenBossMesh,
    buildV7PropMesh,
    buildFirewoodPileMesh,
    buildCharcoalPileMesh
});

})();
