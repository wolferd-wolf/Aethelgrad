// ============================================================================
// AETHELGARD — UPGRADED V8 AQUATIC MOBS & UNDERWATER REEF PROPS (CRITIC-POLISHED)
// ============================================================================
// Sleek sculpted multi-part silhouettes with dedicated non-stretched procedural
// textures via window.AE.MT.
// ============================================================================
(function () {
    'use strict';
    window.AE = window.AE || {};

    function getMT() { return window.AE.MT; }

    function reg(flashMats, m) {
        if (flashMats && m) flashMats.push(m);
        return m;
    }

    function addEyePair(parent, x, y, z, r, irisHex, pupilStyle) {
        const MT = getMT();
        const eyeMat = MT.mat('eye', irisHex || 0xd8a030, { style: pupilStyle || 'round', shininess: 120 });
        for (const s of [-1, 1]) {
            const e = new THREE.Mesh(new THREE.BoxGeometry(((r) * 1.72), ((r) * 1.72), ((r) * 1.72)), eyeMat);
            e.position.set(s * x, y, z);
            e.rotation.y = s * Math.PI * 0.42;
            parent.add(e);
        }
    }

    // ------------------------------------------------------------------------
    // SCULPTED SLEEK HYDRODYNAMIC FISH BUILDER (PROPER ELONGATED PROPORTIONS)
    // ------------------------------------------------------------------------
    function buildSculptedFish(cfg) {
        const MT = getMT();
        const group = new THREE.Group();
        const limbs = {};
        const coatMeshes = [];
        const flashMats = [];

        const bodyMat = reg(flashMats, MT.mat('scales', cfg.bodyHex, { accent: cfg.accentHex, style: 'fish', unique: true, shininess: 62 }));
        const bellyMat = reg(flashMats, MT.mat('marine', cfg.bellyHex || 0xeaeef2, { unique: true, shininess: 48 }));
        const finMat = reg(flashMats, MT.mat('scales', cfg.finHex || cfg.accentHex || cfg.bodyHex, { style: 'fish', transparent: true, opacity: 0.90, side: THREE.DoubleSide, unique: true }));
        const stripeMat = cfg.stripeHex !== undefined ? reg(flashMats, MT.mat('marine', cfg.stripeHex, { unique: true, shininess: 50 })) : null;
        const darkMat = reg(flashMats, MT.mat('marine', 0x161a20, { unique: true, shininess: 55 }));

        const len = cfg.len || 0.96;
        const hRad = cfg.hRad || 0.17; // vertical half-height (sleek!)
        const wRad = cfg.wRad || 0.10; // lateral half-width

        // Sleek fusiform Lathe body along +Z (nose at +len*0.5, peduncle at -len*0.48)
        // Lathe revolves around local Y; rotating rx = +PI/2 maps local +Y -> world +Z, local +Z -> world -Y
        const profile = [
            [0.015, -len * 0.48],
            [0.055, -len * 0.34],
            [0.125, -len * 0.14],
            [0.165,  len * 0.06],
            [0.160,  len * 0.24],
            [0.110,  len * 0.40],
            [0.042,  len * 0.49],
            [0.008,  len * 0.51]
        ];
        const body = MT.addLathe(group, profile, 16, bodyMat, 0, 0.28, 0, Math.PI * 0.5, 0, 0, wRad / 0.165, 1.0, hRad / 0.165);
        coatMeshes.push(body);

        // Countershaded pale belly keel
        MT.addSphere(group, 0.14, 12, 8, bellyMat, 0, 0.28 - hRad * 0.46, len * 0.05, wRad * 5.2, hRad * 3.1, len * 2.55);

        // Catfish wide flattened head
        if (cfg.flatHead) {
            MT.addSphere(group, 0.16, 12, 8, bodyMat, 0, 0.27, len * 0.34, wRad * 8.6, hRad * 4.4, 1.45);
        }

        // Bold clownfish / lionfish / koi vertical bands placed right across the torso!
        if (cfg.bands && stripeMat) {
            for (const bzFrac of cfg.bands) {
                const bz = bzFrac * len;
                const localW = wRad * (1 - Math.abs(bzFrac) * 0.72) * 1.04;
                const localH = hRad * (1 - Math.abs(bzFrac) * 0.72) * 1.04;
                const band = new THREE.Mesh(new THREE.BoxGeometry((Math.max(1, 1) * 1.72), len * 0.11, (Math.max(1, 1) * 1.72)), stripeMat);
                band.rotation.x = Math.PI * 0.5;
                band.scale.set(localW, 1, localH);
                band.position.set(0, 0.28, bz);
                band.castShadow = true;
                group.add(band);
                // Crisp black outline rings
                for (const off of [-len * 0.058, len * 0.058]) {
                    const rim = new THREE.Mesh(new THREE.BoxGeometry((Math.max(1, 1) * 1.72), 0.014, (Math.max(1, 1) * 1.72)), darkMat);
                    rim.rotation.x = Math.PI * 0.5;
                    rim.scale.set(localW * 1.02, 1, localH * 1.02);
                    rim.position.set(0, 0.28, bz + off);
                    group.add(rim);
                }
            }
        }

        // Blue tang iconic black palette marking
        if (cfg.tangPalette) {
            for (const s of [-1, 1]) {
                MT.addSphere(group, 0.11, 10, 8, darkMat, s * wRad * 0.82, 0.32, -len * 0.02, 0.22, hRad * 3.6, len * 2.4);
            }
        }

        // Koi calico dorsal patches
        if (cfg.koiPatches) {
            const orangeMat = reg(flashMats, MT.mat('scales', 0xe84d18, { accent: 0xff7b36, style: 'fish', unique: true }));
            MT.addSphere(group, 0.11, 10, 8, orangeMat, 0, 0.36, len * 0.20, wRad * 6.5, hRad * 2.8, 1.35);
            MT.addSphere(group, 0.10, 10, 8, orangeMat, 0.02, 0.35, -len * 0.08, wRad * 5.8, hRad * 2.6, 1.25);
            MT.addSphere(group, 0.08, 8, 6, darkMat, -0.02, 0.35, len * 0.06, wRad * 4.8, hRad * 2.2, 0.95);
        }

        // Sculpted gill slits
        for (const s of [-1, 1]) {
            MT.addSphere(group, 0.055, 8, 6, darkMat, s * wRad * 0.92, 0.27, len * 0.22, 0.15, hRad * 4.8, 0.45, false);
        }

        // Dorsal & anal fins (ExtrudeGeometry in XY; rotated ry = -PI/2 maps +X -> +Z, -X -> -Z!)
        if (cfg.lionSpines) {
            const spineMat = reg(flashMats, MT.mat('hide', 0xf4e8d8, { style: 'ivory', unique: true }));
            for (let i = 0; i < 9; i++) {
                const t = i / 8;
                const ang = -0.25 + t * 0.85;
                MT.addCone(group, 0.013, 0.32 + Math.sin(t * Math.PI) * 0.12, 6, i % 2 === 0 ? spineMat : finMat, 0, 0.28 + hRad * 1.15, len * (0.24 - t * 0.56), -ang, 0, 0);
            }
            for (const s of [-1, 1]) {
                for (let i = 0; i < 5; i++) {
                    MT.addCone(group, 0.012, 0.34, 6, i % 2 === 0 ? finMat : spineMat, s * (wRad + 0.10), 0.26 - i * 0.015, len * (0.14 - i * 0.08), 0.18, 0, -s * (1.05 + i * 0.10));
                }
            }
        } else {
            const dH = hRad * (cfg.tallDorsal ? 1.05 : 0.82);
            const dorsalPts = [[len * 0.18, 0], [len * 0.04, dH], [-len * 0.26, dH * 0.82], [-len * 0.30, 0]];
            MT.addFin(group, dorsalPts, 0.016, finMat, 0, 0.28 + hRad * 0.82, 0, 0, -Math.PI * 0.5, 0);
            MT.addFin(group, [[0, 0], [-len * 0.18, -hRad * 0.52], [-len * 0.24, 0]], 0.014, finMat, 0, 0.28 - hRad * 0.72, -len * 0.08, 0, -Math.PI * 0.5, 0);
        }

        // Articulated Pectoral Fins
        const finPts = [[0, 0], [len * 0.18, 0.04], [len * 0.22, -0.05], [len * 0.04, -0.08]];
        const finL = new THREE.Group(); finL.position.set(-wRad * 0.92, 0.24, len * 0.14);
        MT.addFin(finL, finPts, 0.012, finMat, 0, 0, 0, 0.22, Math.PI * 0.82, -0.22);
        group.add(finL); limbs.finL = finL;

        const finR = new THREE.Group(); finR.position.set(wRad * 0.92, 0.24, len * 0.14);
        MT.addFin(finR, finPts, 0.012, finMat, 0, 0, 0, 0.22, Math.PI * 0.18, 0.22);
        group.add(finR); limbs.finR = finR;

        // Articulated Forked / Fanned Caudal Tail extending cleanly BACKWARD (-Z)!
        // With ry = -PI/2, local -X maps to world -Z!
        const tail = new THREE.Group();
        tail.position.set(0, 0.28, -len * 0.44);
        const tLen = len * (cfg.tailLen || 0.28);
        const tH = hRad * (cfg.tailHeight || 1.25);
        const tailPts = [[0.03, 0.02], [-tLen, tH], [-tLen * 0.62, 0], [-tLen, -tH], [0.03, -0.02]];
        MT.addFin(tail, tailPts, 0.016, finMat, 0, 0, 0, 0, -Math.PI * 0.5, 0);
        group.add(tail); limbs.tail = tail;

        // Barbels / whiskers for catfish & koi
        if (cfg.whiskers) {
            const wMat = reg(flashMats, MT.mat('hide', 0x3b332c, { style: 'horn', unique: true }));
            for (const s of [-1, 1]) {
                MT.addCyl(group, 0.006, 0.011, len * 0.24, 6, wMat, s * wRad * 0.85, 0.24, len * 0.48, 0.35, s * 0.4, -s * 1.15);
                MT.addCyl(group, 0.005, 0.009, len * 0.16, 6, wMat, s * wRad * 0.65, 0.21, len * 0.49, 0.42, s * 0.3, -s * 0.9);
            }
        }

        // Lips & Eyes
        MT.addSphere(group, wRad * 0.48, 8, 8, bellyMat, 0, 0.26, len * 0.49, 0.88, 0.68, 0.65);
        addEyePair(group, wRad * 0.72, 0.28 + hRad * 0.24, len * 0.35, Math.max(0.028, hRad * 0.20), cfg.eyeHex || 0xf0c030, 'round');

        return { group, limbs, coatMeshes, flashMats };
    }

    // ------------------------------------------------------------------------
    // MAIN V8 AQUATIC DISPATCHER
    // ------------------------------------------------------------------------
    function buildV8AquaticMesh(speciesId) {
        const MT = getMT();

        if (speciesId === 'clownfish') {
            return buildSculptedFish({ bodyHex: 0xf26419, accentHex: 0xff8c38, bellyHex: 0xf7a25c, finHex: 0xe85a10, stripeHex: 0xfafafa, bands: [0.22, -0.02, -0.26], len: 0.82, hRad: 0.17, wRad: 0.10, tailLen: 0.28, tailHeight: 1.15, eyeHex: 0xffa834 });
        }
        if (speciesId === 'blue_tang') {
            return buildSculptedFish({ bodyHex: 0x1a5ee0, accentHex: 0x2d74f5, bellyHex: 0x3b7ef5, finHex: 0xf5d020, tangPalette: true, len: 0.88, hRad: 0.20, wRad: 0.085, tallDorsal: true, tailLen: 0.28, tailHeight: 1.20, eyeHex: 0xe6c830 });
        }
        if (speciesId === 'parrotfish') {
            return buildSculptedFish({ bodyHex: 0x1bb8a2, accentHex: 0x2692d4, bellyHex: 0xf27d8e, finHex: 0xf06292, len: 1.04, hRad: 0.19, wRad: 0.11, tailLen: 0.28, tailHeight: 1.25, eyeHex: 0xf5b840 });
        }
        if (speciesId === 'lionfish') {
            return buildSculptedFish({ bodyHex: 0xb82e24, accentHex: 0xf4e4d4, bellyHex: 0xe6d5c3, finHex: 0xd94436, stripeHex: 0xf5ece2, bands: [0.22, 0.04, -0.14, -0.30], len: 0.90, hRad: 0.17, wRad: 0.10, lionSpines: true, tailLen: 0.34, tailHeight: 1.35, eyeHex: 0xffc436 });
        }
        if (speciesId === 'koi_carp') {
            return buildSculptedFish({ bodyHex: 0xf6f3ec, accentHex: 0xe8521c, bellyHex: 0xfaf7f2, finHex: 0xf5a65b, koiPatches: true, len: 1.10, hRad: 0.17, wRad: 0.12, whiskers: true, tailLen: 0.36, tailHeight: 1.38, eyeHex: 0xd48e28 });
        }
        if (speciesId === 'catfish') {
            return buildSculptedFish({ bodyHex: 0x4d5446, accentHex: 0x6b7362, bellyHex: 0xaeb39d, finHex: 0x3d4438, flatHead: true, len: 1.18, hRad: 0.15, wRad: 0.15, whiskers: true, tailLen: 0.30, tailHeight: 1.25, eyeHex: 0xc2b048 });
        }

        const group = new THREE.Group();
        const limbs = {};
        const coatMeshes = [];
        const flashMats = [];

        // SEAHORSE (Matte armored rings + seamlessly overlapping curled tail!)
        if (speciesId === 'seahorse') {
            const bodyMat = reg(flashMats, MT.mat('hide', 0xd99220, { style: 'elephant', unique: true }));
            const bellyMat = reg(flashMats, MT.mat('hide', 0xf2c65a, { style: 'ivory', unique: true }));
            const finMat = reg(flashMats, MT.mat('scales', 0xf8d878, { transparent: true, opacity: 0.80, side: THREE.DoubleSide, unique: true }));
            const segs = [
                [0, 0.58, 0.02, 0.072], [0, 0.50, 0.05, 0.088], [0, 0.41, 0.06, 0.095],
                [0, 0.32, 0.04, 0.080], [0, 0.24, 0.00, 0.062]
            ];
            segs.forEach(([x, y, z, r]) => {
                const m = MT.addSphere(group, r, 10, 8, bodyMat, x, y, z, 0.85, 1.05, 1.12);
                coatMeshes.push(m);
                MT.addSphere(group, r * 0.78, 8, 6, bellyMat, x, y, z + r * 0.38, 0.75, 0.88, 0.65);
            });
            const head = new THREE.Group(); head.position.set(0, 0.67, 0.03);
            MT.addSphere(head, 0.084, 10, 8, bodyMat, 0, 0, 0, 0.86, 0.96, 1.18);
            MT.addCyl(head, 0.019, 0.030, 0.15, 8, bodyMat, 0, -0.01, 0.11, Math.PI * 0.52, 0, 0);
            for (let i = -1; i <= 1; i++) MT.addCone(head, 0.017, 0.055, 6, bellyMat, i * 0.022, 0.088, -0.01, -0.15, 0, i * 0.22);
            addEyePair(head, 0.060, 0.015, 0.038, 0.024, 0x262626, 'round');
            group.add(head); limbs.head = head;

            // Seamlessly connected overlapping curled prehensile tail
            const tail = new THREE.Group(); tail.position.set(0, 0.22, -0.01);
            const curl = [
                [0, -0.03, -0.01, 0.052], [0, -0.075, 0.00, 0.046], [0, -0.115, 0.025, 0.040],
                [0, -0.145, 0.060, 0.035], [0, -0.150, 0.095, 0.030], [0, -0.125, 0.118, 0.025],
                [0, -0.095, 0.112, 0.020]
            ];
            curl.forEach(([x, y, z, r]) => MT.addSphere(tail, r, 8, 6, bodyMat, x, y, z, 0.9, 1.0, 1.1));
            group.add(tail); limbs.tail = tail;
            MT.addFin(group, [[0, 0], [-0.11, 0.06], [-0.12, -0.06], [0, -0.04]], 0.012, finMat, 0, 0.41, -0.04, 0, -Math.PI * 0.5, 0);
            return { group, limbs, coatMeshes, flashMats };
        }

        // MANTA RAY
        if (speciesId === 'manta_ray') {
            const topMat = reg(flashMats, MT.mat('marine', 0x1c2c3d, { accent: 0x354d66, unique: true, shininess: 52 }));
            const bellyMat = reg(flashMats, MT.mat('marine', 0xdde6ee, { accent: 0xc2d0de, unique: true, shininess: 42 }));
            const spotMat = reg(flashMats, MT.mat('marine', 0x8ea8c2, { unique: true }));
            const core = MT.addSphere(group, 0.42, 16, 12, topMat, 0, 0.34, 0.02, 1.0, 0.32, 1.45);
            coatMeshes.push(core);
            MT.addSphere(group, 0.38, 14, 10, bellyMat, 0, 0.28, 0.04, 0.96, 0.24, 1.38);
            for (const s of [-1, 1]) MT.addSphere(group, 0.16, 10, 8, spotMat, s * 0.24, 0.40, 0.18, 1.1, 0.18, 1.3);
            const wingPts = [[0, 0.42], [0.95, 0.06], [0.88, -0.14], [0.35, -0.42], [0, -0.44]];
            const wL = new THREE.Group(); wL.position.set(-0.22, 0.33, 0.02);
            MT.addFin(wL, wingPts.map(([x, y]) => [-x, y]), 0.055, topMat, 0, 0, 0, Math.PI * 0.5, 0, 0);
            MT.addFin(wL, wingPts.map(([x, y]) => [-x * 0.92, y * 0.92]), 0.02, bellyMat, 0, -0.025, 0, Math.PI * 0.5, 0, 0);
            group.add(wL); limbs.wingL = wL;
            const wR = new THREE.Group(); wR.position.set(0.22, 0.33, 0.02);
            MT.addFin(wR, wingPts, 0.055, topMat, 0, 0, 0, Math.PI * 0.5, 0, 0);
            MT.addFin(wR, wingPts.map(([x, y]) => [x * 0.92, y * 0.92]), 0.02, bellyMat, 0, -0.025, 0, Math.PI * 0.5, 0, 0);
            group.add(wR); limbs.wingR = wR;
            for (const s of [-1, 1]) MT.addCone(group, 0.055, 0.34, 8, topMat, s * 0.19, 0.31, 0.62, Math.PI * 0.52, -s * 0.18, 0);
            addEyePair(group, 0.25, 0.34, 0.46, 0.032, 0x1a2634, 'round');
            const tail = new THREE.Group(); tail.position.set(0, 0.32, -0.56);
            MT.addCone(tail, 0.042, 1.25, 8, topMat, 0, 0, -0.62, -Math.PI * 0.5, 0, 0);
            group.add(tail); limbs.tail = tail;
            return { group, limbs, coatMeshes, flashMats };
        }

        // DOLPHIN / ORCA / NARWHAL
        if (speciesId === 'dolphin' || speciesId === 'orca' || speciesId === 'narwhal') {
            const isOrca = speciesId === 'orca';
            const isNar = speciesId === 'narwhal';
            const topHex = isOrca ? 0x141920 : (isNar ? 0x4b5c6e : 0x46769e);
            const accHex = isOrca ? 0x262e3a : (isNar ? 0x8da0b2 : 0x7ba8cc);
            const belHex = isOrca ? 0xf2f5f8 : (isNar ? 0xd4dfe8 : 0xdceaf5);
            const topMat = reg(flashMats, MT.mat('marine', topHex, { accent: accHex, unique: true, shininess: 68 }));
            const belMat = reg(flashMats, MT.mat('marine', belHex, { unique: true, shininess: 52 }));
            const s = isOrca ? 1.55 : (isNar ? 1.22 : 1.0);
            const profile = [
                [0.02, -0.95], [0.09, -0.72], [0.18, -0.42], [0.27, -0.08],
                [0.30,  0.22], [0.28,  0.50], [0.20,  0.72], [0.08,  0.86], [0.01, 0.90]
            ].map(([r, z]) => [r * s, z * s]);
            const body = MT.addLathe(group, profile, 18, topMat, 0, 0.36 * s, 0, Math.PI * 0.5, 0, 0, 0.92, 1.0, 1.02);
            coatMeshes.push(body);
            MT.addSphere(group, 0.25 * s, 14, 10, belMat, 0, 0.23 * s, 0.16 * s, 0.88, 0.62, 2.55);
            if (isOrca) {
                const saddleMat = reg(flashMats, MT.mat('marine', 0x62707e, { unique: true }));
                MT.addSphere(group, 0.22 * s, 10, 8, saddleMat, 0, 0.52 * s, -0.08 * s, 0.95, 0.45, 0.95);
                for (const side of [-1, 1]) MT.addSphere(group, 0.085 * s, 10, 8, belMat, side * 0.20 * s, 0.42 * s, 0.52 * s, 0.45, 0.62, 1.55);
            } else if (isNar) {
                const tuskMat = reg(flashMats, MT.mat('hide', 0xede6d2, { style: 'ivory', unique: true }));
                MT.addCone(group, 0.036 * s, 1.15 * s, 10, tuskMat, 0, 0.38 * s, 1.42 * s, Math.PI * 0.5, 0, 0);
            } else {
                MT.addCyl(group, 0.055 * s, 0.095 * s, 0.34 * s, 12, topMat, 0, 0.32 * s, 0.96 * s, Math.PI * 0.52, 0, 0);
                MT.addCyl(group, 0.048 * s, 0.082 * s, 0.30 * s, 10, belMat, 0, 0.29 * s, 0.94 * s, Math.PI * 0.52, 0, 0);
            }
            if (!isNar) {
                const dH = isOrca ? 0.58 * s : 0.26 * s;
                MT.addFin(group, [[0.08 * s, 0], [-0.14 * s, dH], [-0.32 * s, dH * 0.85], [-0.26 * s, 0]], 0.04 * s, topMat, 0, 0.60 * s, 0.05 * s, 0, -Math.PI * 0.5, 0);
            } else {
                MT.addBox(group, 0.04 * s, 0.07 * s, 0.55 * s, topMat, 0, 0.63 * s, -0.08 * s);
            }
            const flipPts = [[0, 0], [0.34 * s, -0.06 * s], [0.28 * s, -0.22 * s], [0.04 * s, -0.14 * s]];
            const finL = new THREE.Group(); finL.position.set(-0.24 * s, 0.24 * s, 0.28 * s);
            MT.addFin(finL, flipPts.map(([x, y]) => [-x, y]), 0.032 * s, topMat, 0, 0, 0, 0.25, 0.32, 0.35);
            group.add(finL); limbs.finL = finL;
            const finR = new THREE.Group(); finR.position.set(0.24 * s, 0.24 * s, 0.28 * s);
            MT.addFin(finR, flipPts, 0.032 * s, topMat, 0, 0, 0, 0.25, -0.32, -0.35);
            group.add(finR); limbs.finR = finR;
            const tail = new THREE.Group(); tail.position.set(0, 0.36 * s, -0.88 * s);
            MT.addFin(tail, [[0, 0.08 * s], [0.42 * s, -0.16 * s], [0.16 * s, -0.22 * s], [0, -0.08 * s], [-0.16 * s, -0.22 * s], [-0.42 * s, -0.16 * s]], 0.03 * s, topMat, 0, 0, 0, Math.PI * 0.5, 0, 0);
            group.add(tail); limbs.tail = tail;
            addEyePair(group, 0.20 * s, 0.38 * s, 0.64 * s, 0.028 * s, 0x1e2833, 'round');
            return { group, limbs, coatMeshes, flashMats };
        }

        // HAMMERHEAD SHARK
        if (speciesId === 'hammerhead_shark') {
            const topMat = reg(flashMats, MT.mat('marine', 0x506072, { accent: 0x728294, unique: true, shininess: 52 }));
            const belMat = reg(flashMats, MT.mat('marine', 0xd8e0e6, { unique: true, shininess: 40 }));
            const gillMat = reg(flashMats, MT.mat('marine', 0x28303a, { unique: true }));
            const profile = [
                [0.02, -1.05], [0.09, -0.78], [0.18, -0.44], [0.28, -0.06],
                [0.31,  0.30], [0.25,  0.65], [0.14,  0.88], [0.02, 0.94]
            ];
            const body = MT.addLathe(group, profile, 16, topMat, 0, 0.34, 0, Math.PI * 0.5, 0, 0, 0.92, 1.0, 0.96);
            coatMeshes.push(body);
            MT.addSphere(group, 0.24, 12, 10, belMat, 0, 0.23, 0.16, 0.92, 0.56, 2.75);
            MT.addBox(group, 0.96, 0.11, 0.22, topMat, 0, 0.35, 0.88, 0, 0, 0, true, 1.8);
            MT.addBox(group, 0.90, 0.05, 0.19, belMat, 0, 0.29, 0.88, 0, 0, 0, true, 1.8);
            addEyePair(group, 0.47, 0.35, 0.90, 0.034, 0xd8b030, 'slit');
            for (const s of [-1, 1]) {
                for (let g = 0; g < 5; g++) MT.addBox(group, 0.015, 0.13, 0.014, gillMat, s * 0.27, 0.33, 0.46 - g * 0.052);
            }
            MT.addFin(group, [[0.10, 0], [-0.14, 0.52], [-0.34, 0.44], [-0.28, 0]], 0.036, topMat, 0, 0.58, 0.16, 0, -Math.PI * 0.5, 0);
            const finL = new THREE.Group(); finL.position.set(-0.24, 0.24, 0.28);
            MT.addFin(finL, [[0, 0], [-0.48, -0.08], [-0.40, -0.24], [-0.06, -0.14]], 0.03, topMat, 0, 0, 0, 0.2, 0.28, 0.28);
            group.add(finL); limbs.finL = finL;
            const finR = new THREE.Group(); finR.position.set(0.24, 0.24, 0.28);
            MT.addFin(finR, [[0, 0], [0.48, -0.08], [0.40, -0.24], [0.06, -0.14]], 0.03, topMat, 0, 0, 0, 0.2, -0.28, -0.28);
            group.add(finR); limbs.finR = finR;
            const tail = new THREE.Group(); tail.position.set(0, 0.34, -0.98);
            MT.addFin(tail, [[0.02, 0.04], [-0.42, 0.46], [-0.24, 0.02], [-0.30, -0.26], [0.02, -0.05]], 0.032, topMat, 0, 0, 0, 0, -Math.PI * 0.5, 0);
            group.add(tail); limbs.tail = tail;
            return { group, limbs, coatMeshes, flashMats };
        }

        // ANGLERFISH (Fierce gaping jaw, prominent white fangs, ragged dorsal/pectoral/caudal fins, mottled abyssal skin!)
        if (speciesId === 'anglerfish') {
            const skinMat = reg(flashMats, MT.mat('hide', 0x2b2038, { style: 'elephant', unique: true }));
            const jawMat  = reg(flashMats, MT.mat('hide', 0x3e2f50, { style: 'elephant', unique: true }));
            const mouthIn = new THREE.MeshLambertMaterial({ color: 0x1a0b18 });
            const toothMat = reg(flashMats, MT.mat('hide', 0xf6f4ea, { style: 'ivory', unique: true }));
            const finMat  = reg(flashMats, MT.mat('scales', 0x45355a, { accent: 0x6f588a, style: 'fish', transparent: true, opacity: 0.88, side: THREE.DoubleSide, unique: true }));
            const lureMat = new THREE.MeshBasicMaterial({ color: 0x7df9ff });

            // Tapered abyssal body (bulbous front, tapering cleanly to tail peduncle)
            const body = MT.addSphere(group, 0.27, 12, 10, skinMat, 0, 0.32, 0.04, 0.92, 0.92, 1.32);
            coatMeshes.push(body);
            MT.addCone(group, 0.19, 0.46, 10, skinMat, 0, 0.31, -0.34, -Math.PI * 0.5, 0, 0);

            // Wide gaping underbite jaw + dark mouth cavity + prominent translucent needle fangs
            MT.addBox(group, 0.36, 0.14, 0.22, mouthIn, 0, 0.26, 0.30);
            MT.addBox(group, 0.40, 0.09, 0.28, jawMat, 0, 0.16, 0.32, -0.14, 0, 0);
            for (let i = -3; i <= 3; i++) {
                const tx = i * 0.056;
                const tz = 0.43 - Math.abs(i) * 0.022;
                MT.addCone(group, 0.017, 0.12, 6, toothMat, tx, 0.25, tz, -0.18, 0, 0);
                MT.addCone(group, 0.015, 0.09, 6, toothMat, tx * 0.92, 0.34, tz - 0.02, Math.PI + 0.15, 0, 0);
            }

            // Arched bioluminescent esca lure stalk
            const lure = new THREE.Group(); lure.position.set(0, 0.54, 0.16);
            MT.addCyl(lure, 0.012, 0.020, 0.34, 7, skinMat, 0, 0.14, 0.13, 0.68, 0, 0);
            MT.addCyl(lure, 0.009, 0.012, 0.24, 7, skinMat, 0, 0.14, 0.33, 1.92, 0, 0);
            MT.addSphere(lure, 0.068, 10, 8, lureMat, 0, 0.03, 0.41, 1, 1.15, 1, false);
            group.add(lure); limbs.lure = lure;

            // Spiky dorsal fin, fanned pectoral fins, and ragged caudal tail fin extending -Z!
            MT.addFin(group, [[0.10, 0], [-0.08, 0.22], [-0.26, 0.16], [-0.28, 0]], 0.018, finMat, 0, 0.52, -0.14, 0, -Math.PI * 0.5, 0);
            const finL = new THREE.Group(); finL.position.set(-0.24, 0.26, 0.06);
            MT.addFin(finL, [[0, 0], [-0.22, 0.08], [-0.26, -0.08], [-0.04, -0.10]], 0.016, finMat, 0, 0, 0, 0.2, 0.35, 0.2);
            group.add(finL); limbs.finL = finL;
            const finR = new THREE.Group(); finR.position.set(0.24, 0.26, 0.06);
            MT.addFin(finR, [[0, 0], [0.22, 0.08], [0.26, -0.08], [0.04, -0.10]], 0.016, finMat, 0, 0, 0, 0.2, -0.35, -0.2);
            group.add(finR); limbs.finR = finR;

            const tail = new THREE.Group(); tail.position.set(0, 0.31, -0.52);
            MT.addFin(tail, [[0.02, 0.02], [-0.30, 0.22], [-0.20, 0], [-0.30, -0.22], [0.02, -0.02]], 0.018, finMat, 0, 0, 0, 0, -Math.PI * 0.5, 0);
            group.add(tail); limbs.tail = tail;
            addEyePair(group, 0.19, 0.40, 0.26, 0.046, 0x9cf4ff, 'round');
            return { group, limbs, coatMeshes, flashMats };
        }

        // JELLYFISH (Gently curving multi-segment undulating tentacles!)
        if (speciesId === 'jellyfish') {
            const bellMat = reg(flashMats, MT.mat('marine', 0xd688f5, { accent: 0xf4c8ff, transparent: true, opacity: 0.74, emissive: 0x7b2cbf, emissiveIntensity: 0.42, unique: true, shininess: 92 }));
            const innerMat = new THREE.MeshBasicMaterial({ color: 0xffb3f6, transparent: true, opacity: 0.68 });
            const tentMat = reg(flashMats, MT.mat('marine', 0xe8a8ff, { transparent: true, opacity: 0.78, emissive: 0x9d4edd, emissiveIntensity: 0.35, unique: true }));
            const bellProfile = [
                [0.001, 0.30], [0.16, 0.28], [0.28, 0.20], [0.33, 0.08], [0.32, 0.0], [0.27, -0.03]
            ];
            const bell = MT.addLathe(group, bellProfile, 20, bellMat, 0, 0.58, 0);
            coatMeshes.push(bell);
            MT.addSphere(group, 0.14, 12, 8, innerMat, 0, 0.68, 0, 1.0, 0.7, 1.0, false);
            const tentacles = new THREE.Group(); tentacles.position.set(0, 0.56, 0);
            for (let i = 0; i < 10; i++) {
                const ang = (i / 10) * Math.PI * 2;
                const rad = i < 4 ? 0.08 : 0.22;
                const rTop = i < 4 ? 0.028 : 0.014;
                const seg1 = 0.24 + (i % 2) * 0.04;
                const seg2 = 0.24 + (i % 3) * 0.05;
                const bx = Math.cos(ang) * rad, bz = Math.sin(ang) * rad;
                const swayX = Math.cos(ang + 0.6) * 0.045, swayZ = Math.sin(ang + 0.6) * 0.045;
                MT.addCyl(tentacles, rTop, rTop * 0.7, seg1, 6, tentMat, bx + swayX * 0.5, -seg1 * 0.5, bz + swayZ * 0.5, swayZ * 2.8, 0, -swayX * 2.8, false);
                MT.addCone(tentacles, rTop * 0.7, seg2, 6, tentMat, bx + swayX * 0.3, -seg1 - seg2 * 0.5, bz + swayZ * 0.3, Math.PI - swayZ * 2.5, 0, swayX * 2.5, false);
            }
            group.add(tentacles); limbs.tentacles = tentacles;
            return { group, limbs, coatMeshes, flashMats };
        }

        // OCTOPUS & GIANT SQUID (Connected curving tentacles, matte mottled skin!)
        if (speciesId === 'octopus' || speciesId === 'giant_squid') {
            const isSq = speciesId === 'giant_squid';
            const skinHex = isSq ? 0xa82e3c : 0xc24838;
            const suckerHex = 0xf2d8c8;
            const skinMat = reg(flashMats, MT.mat('hide', skinHex, { style: 'elephant', unique: true }));
            const suckerMat = reg(flashMats, MT.mat('hide', suckerHex, { style: 'ivory', unique: true }));

            if (isSq) {
                const mantleProfile = [
                    [0.01, -0.85], [0.16, -0.58], [0.24, -0.22], [0.26, 0.12], [0.22, 0.34], [0.16, 0.42]
                ];
                const mantle = MT.addLathe(group, mantleProfile, 14, skinMat, 0, 0.38, -0.15, Math.PI * 0.5, 0, 0);
                coatMeshes.push(mantle);
                MT.addFin(group, [[0, 0.22], [0.36, -0.06], [0, -0.34], [-0.36, -0.06]], 0.032, skinMat, 0, 0.40, -0.78, Math.PI * 0.5, 0, 0);
                MT.addSphere(group, 0.19, 10, 8, skinMat, 0, 0.36, 0.34, 1.05, 0.92, 1.0);
                addEyePair(group, 0.16, 0.38, 0.38, 0.056, 0xf2c840, 'round');
            } else {
                const mantle = MT.addSphere(group, 0.27, 12, 10, skinMat, 0, 0.44, -0.06, 0.96, 1.08, 1.20);
                coatMeshes.push(mantle);
                MT.addSphere(group, 0.21, 10, 8, skinMat, 0, 0.24, 0.06, 1.08, 0.78, 1.02);
                addEyePair(group, 0.15, 0.30, 0.18, 0.044, 0xf2b830, 'slit');
            }

            const tentacles = new THREE.Group();
            tentacles.position.set(0, isSq ? 0.34 : 0.16, isSq ? 0.44 : 0.02);
            const armCount = isSq ? 10 : 8;
            for (let i = 0; i < armCount; i++) {
                const ang = (i / armCount) * Math.PI * 2;
                const isClub = isSq && (i === 0 || i === 5);
                const armG = new THREE.Group();
                if (isSq) {
                    const armLen = isClub ? 1.15 : 0.78;
                    armG.position.set(Math.cos(ang) * 0.10, Math.sin(ang) * 0.09, 0);
                    MT.addCone(armG, 0.042, armLen, 8, skinMat, Math.cos(ang) * 0.05, Math.sin(ang) * 0.04, armLen * 0.5, Math.PI * 0.5, 0, 0);
                    if (isClub) MT.addSphere(armG, 0.065, 8, 6, suckerMat, Math.cos(ang) * 0.07, Math.sin(ang) * 0.05, armLen, 0.9, 0.5, 1.8);
                } else {
                    // Continuous sculpted TubeGeometry curving tentacle from body center outward!
                    const pts = [];
                    const segs = 6;
                    for (let k = 0; k <= segs; k++) {
                        const t = k / segs;
                        const dist = 0.06 + t * 0.50;
                        const curlAng = ang + t * 0.42;
                        const ny = -Math.sin(t * Math.PI * 0.85) * 0.09 + (t > 0.75 ? (t - 0.75) * 0.22 : 0);
                        pts.push(new THREE.Vector3(Math.cos(curlAng) * dist, ny, Math.sin(curlAng) * dist));
                    }
                    const curve = new THREE.CatmullRomCurve3(pts);
                    const tubeGeo = new THREE.TubeGeometry(curve, 14, 0.042, 8, false);
                    const posAttr = tubeGeo.attributes.position;
                    // Taper radius smoothly along tentacle length
                    for (let v = 0; v < posAttr.count; v++) {
                        const ringIdx = Math.floor(v / 9);
                        const t = Math.min(1, ringIdx / 14);
                        const c = curve.getPointAt(t);
                        const taper = 1.18 - t * 0.82;
                        posAttr.setXYZ(
                            v,
                            c.x + (posAttr.getX(v) - c.x) * taper,
                            c.y + (posAttr.getY(v) - c.y) * taper,
                            c.z + (posAttr.getZ(v) - c.z) * taper
                        );
                    }
                    tubeGeo.computeVertexNormals();
                    const armMesh = new THREE.Mesh(tubeGeo, skinMat);
                    armMesh.castShadow = true; armMesh.receiveShadow = true;
                    armG.add(armMesh);
                    // Underside suckers along the continuous curve
                    for (let k = 1; k <= 4; k++) {
                        const pS = curve.getPointAt(k / 5.5);
                        MT.addSphere(armG, 0.018 * (1.1 - k * 0.14), 6, 6, suckerMat, pS.x, pS.y - 0.025, pS.z);
                    }
                }
                tentacles.add(armG);
            }
            group.add(tentacles); limbs.tentacles = tentacles;
            return { group, limbs, coatMeshes, flashMats };
        }

        // WALRUS (Stylized blubbery voxel-organic segments, matte mottled hide, deeply attached flippers!)
        if (speciesId === 'walrus') {
            const hideMat = reg(flashMats, MT.mat('hide', 0x7c5f4e, { style: 'elephant', unique: true }));
            const darkHide = reg(flashMats, MT.mat('hide', 0x5c4436, { style: 'elephant', unique: true }));
            const bellyMat = reg(flashMats, MT.mat('hide', 0x997c69, { style: 'elephant', unique: true }));
            const tuskMat = reg(flashMats, MT.mat('hide', 0xf2ead6, { style: 'ivory', unique: true }));
            const whiskMat = reg(flashMats, MT.mat('fur', 0xc9b498, { style: 'shaggy', unique: true }));

            // Multi-tier sculpted blubber torso (chest + mid-body + tapered hindquarters)
            const chest = MT.addBox(group, 0.72, 0.56, 0.62, hideMat, 0, 0.38, 0.24, 0.08, 0, 0, true, 1.8);
            coatMeshes.push(chest);
            MT.addBox(group, 0.64, 0.48, 0.56, hideMat, 0, 0.34, -0.24, -0.08, 0, 0, true, 1.8);
            MT.addBox(group, 0.48, 0.36, 0.44, darkHide, 0, 0.24, -0.62, -0.14, 0, 0, true, 1.8);
            MT.addBox(group, 0.58, 0.16, 0.92, bellyMat, 0, 0.14, 0.04, 0, 0, 0, true, 1.8);

            // Neck & sculpted head + chubby bristle whisker pads + curved ivory tusks
            const head = new THREE.Group(); head.position.set(0, 0.54, 0.56);
            MT.addBox(head, 0.44, 0.38, 0.38, hideMat, 0, 0.08, 0.06, 0, 0, 0, true, 2.0);
            MT.addBox(head, 0.38, 0.24, 0.22, whiskMat, 0, -0.02, 0.28, 0, 0, 0, true, 2.0);
            for (const s of [-1, 1]) {
                MT.addSphere(head, 0.10, 8, 6, whiskMat, s * 0.10, -0.04, 0.36, 0.95, 0.85, 0.75);
                MT.addCone(head, 0.036, 0.42, 8, tuskMat, s * 0.10, -0.26, 0.34, Math.PI + 0.10, 0, 0);
            }
            addEyePair(head, 0.18, 0.12, 0.20, 0.030, 0x1a1614, 'round');
            group.add(head); limbs.head = head;

            // Deeply inset angled flippers attached solidly to shoulders & rear pelvis!
            for (const [k, sx] of [['fl', -1], ['fr', 1]]) {
                const fl = new THREE.Group(); fl.position.set(sx * 0.32, 0.24, 0.26);
                MT.addBox(fl, 0.24, 0.14, 0.24, darkHide, sx * 0.06, -0.06, 0, 0, 0, -sx * 0.42, true, 2.0);
                MT.addBox(fl, 0.32, 0.07, 0.24, darkHide, sx * 0.18, -0.15, 0.05, 0, sx * 0.28, -sx * 0.18, true, 2.0);
                group.add(fl); limbs[k] = fl;
            }
            for (const [k, sx] of [['bl', -1], ['br', 1]]) {
                const fl = new THREE.Group(); fl.position.set(sx * 0.16, 0.16, -0.80);
                MT.addBox(fl, 0.22, 0.08, 0.34, darkHide, sx * 0.06, -0.05, -0.12, 0.12, -sx * 0.25, 0, true, 2.0);
                group.add(fl); limbs[k] = fl;
            }
            return { group, limbs, coatMeshes, flashMats };
        }

        // SNAPPING TURTLE
        if (speciesId === 'snapping_turtle') {
            const shellMat = reg(flashMats, MT.mat('scales', 0x3b482e, { accent: 0x5c6e46, style: 'shell', unique: true }));
            const plastronMat = reg(flashMats, MT.mat('hide', 0x9e9270, { style: 'ivory', unique: true }));
            const skinMat = reg(flashMats, MT.mat('scales', 0x4b563c, { accent: 0x6b7856, style: 'croc', unique: true }));
            const dome = MT.addSphere(group, 0.42, 14, 10, shellMat, 0, 0.26, -0.02, 1.05, 0.56, 1.24);
            coatMeshes.push(dome);
            MT.addCyl(group, 0.38, 0.36, 0.08, 12, plastronMat, 0, 0.15, -0.02);
            for (let i = -2; i <= 2; i++) MT.addCone(group, 0.045, 0.08, 5, shellMat, 0, 0.48 - Math.abs(i) * 0.025, i * 0.14);
            const head = new THREE.Group(); head.position.set(0, 0.24, 0.48);
            MT.addCyl(head, 0.08, 0.10, 0.22, 10, skinMat, 0, 0.02, 0.08, Math.PI * 0.48, 0, 0);
            MT.addSphere(head, 0.11, 10, 8, skinMat, 0, 0.04, 0.22, 0.95, 0.82, 1.22);
            MT.addCone(head, 0.055, 0.10, 6, plastronMat, 0, 0.02, 0.35, Math.PI * 0.58, 0, 0);
            addEyePair(head, 0.075, 0.08, 0.26, 0.024, 0xd8a832, 'round');
            group.add(head); limbs.head = head;
            for (const [k, sx, sz] of [['fl', -1, 0.26], ['fr', 1, 0.26], ['bl', -1, -0.28], ['br', 1, -0.28]]) {
                const lg = new THREE.Group(); lg.position.set(sx * 0.34, 0.16, sz);
                MT.addCyl(lg, 0.068, 0.056, 0.20, 8, skinMat, sx * 0.06, -0.06, 0, 0, 0, -sx * 0.35);
                MT.addBox(lg, 0.14, 0.04, 0.16, skinMat, sx * 0.10, -0.14, 0.03);
                group.add(lg); limbs[k] = lg;
            }
            const tail = new THREE.Group(); tail.position.set(0, 0.18, -0.50);
            MT.addCone(tail, 0.062, 0.42, 8, skinMat, 0, -0.02, -0.20, -Math.PI * 0.52, 0, 0);
            group.add(tail); limbs.tail = tail;
            return { group, limbs, coatMeshes, flashMats };
        }

        // PENGUIN
        if (speciesId === 'penguin') {
            const backMat = reg(flashMats, MT.mat('feathers', 0x1a202c, { accent: 0x303a4d, style: 'plumage', unique: true }));
            const bellyMat = reg(flashMats, MT.mat('feathers', 0xf2f4f7, { accent: 0xffffff, style: 'down', unique: true }));
            const goldMat = reg(flashMats, MT.mat('feathers', 0xf0a828, { accent: 0xffcf56, style: 'down', unique: true }));
            const beakMat = reg(flashMats, MT.mat('hide', 0xe87b1e, { style: 'horn', unique: true }));
            const body = MT.addSphere(group, 0.22, 14, 10, backMat, 0, 0.38, 0, 0.92, 1.38, 0.88);
            coatMeshes.push(body);
            MT.addSphere(group, 0.19, 12, 10, bellyMat, 0, 0.36, 0.055, 0.84, 1.24, 0.76);
            MT.addSphere(group, 0.14, 10, 8, goldMat, 0, 0.56, 0.05, 0.88, 0.46, 0.72);
            const head = new THREE.Group(); head.position.set(0, 0.70, 0.02);
            MT.addSphere(head, 0.14, 12, 10, backMat, 0, 0, 0, 0.95, 0.95, 1.05);
            for (const s of [-1, 1]) MT.addSphere(head, 0.052, 8, 6, goldMat, s * 0.10, -0.02, 0.03, 0.5, 0.9, 0.8);
            MT.addCone(head, 0.042, 0.16, 8, beakMat, 0, -0.02, 0.17, Math.PI * 0.55, 0, 0);
            addEyePair(head, 0.095, 0.03, 0.08, 0.024, 0x22262e, 'round');
            group.add(head); limbs.head = head;
            const wL = new THREE.Group(); wL.position.set(-0.20, 0.52, 0);
            MT.addBox(wL, 0.04, 0.30, 0.11, backMat, -0.02, -0.14, 0, 0.08, 0, 0.18, true, 2.0);
            group.add(wL); limbs.wingL = wL;
            const wR = new THREE.Group(); wR.position.set(0.20, 0.52, 0);
            MT.addBox(wR, 0.04, 0.30, 0.11, backMat, 0.02, -0.14, 0, 0.08, 0, -0.18, true, 2.0);
            group.add(wR); limbs.wingR = wR;
            for (const [k, sx] of [['fl', -1], ['fr', 1]]) {
                const ft = new THREE.Group(); ft.position.set(sx * 0.09, 0.07, 0.04);
                MT.addBox(ft, 0.09, 0.035, 0.15, beakMat, 0, -0.04, 0.04);
                group.add(ft); limbs[k] = ft;
            }
            return { group, limbs, coatMeshes, flashMats };
        }

        // FROG (Cohesive matte mottled amphibian body + articulated folded legs & splayed webbed toes!)
        if (speciesId === 'frog') {
            const skinMat = reg(flashMats, MT.mat('hide', 0x3b8e42, { style: 'elephant', unique: true }));
            const darkMat = reg(flashMats, MT.mat('hide', 0x255e2c, { style: 'elephant', unique: true }));
            const bellyMat = reg(flashMats, MT.mat('hide', 0xcfdca0, { style: 'ivory', unique: true }));
            // Cohesive stylized voxel-sculpted amphibian torso & head
            const body = MT.addBox(group, 0.28, 0.18, 0.34, skinMat, 0, 0.14, -0.02, -0.16, 0, 0, true, 2.2);
            coatMeshes.push(body);
            MT.addBox(group, 0.26, 0.14, 0.18, skinMat, 0, 0.17, 0.17, 0.06, 0, 0, true, 2.2);
            MT.addBox(group, 0.24, 0.06, 0.30, bellyMat, 0, 0.07, 0.04, 0, 0, 0, true, 2.2);
            for (const s of [-1, 1]) {
                MT.addBox(group, 0.06, 0.03, 0.12, darkMat, s * 0.08, 0.23, -0.04);
                MT.addBox(group, 0.08, 0.075, 0.08, skinMat, s * 0.095, 0.26, 0.13);
            }
            addEyePair(group, 0.10, 0.27, 0.17, 0.030, 0xf2c22e, 'slit');
            // Articulated folded hind thighs + shins + splayed webbed toes
            for (const [k, sx] of [['bl', -1], ['br', 1]]) {
                const lg = new THREE.Group(); lg.position.set(sx * 0.14, 0.12, -0.10);
                MT.addCyl(lg, 0.055, 0.042, 0.18, 8, darkMat, sx * 0.04, -0.02, 0.02, Math.PI * 0.42, 0, -sx * 0.22);
                MT.addCyl(lg, 0.032, 0.026, 0.16, 7, skinMat, sx * 0.07, -0.08, 0.04, Math.PI * 0.48, sx * 0.2, 0);
                for (let t = -1; t <= 1; t++) {
                    MT.addBox(lg, 0.020, 0.018, 0.11, skinMat, sx * 0.08 + t * 0.026, -0.10, 0.12, 0, t * 0.35, 0);
                }
                group.add(lg); limbs[k] = lg;
            }
            for (const [k, sx] of [['fl', -1], ['fr', 1]]) {
                const lg = new THREE.Group(); lg.position.set(sx * 0.12, 0.10, 0.14);
                MT.addCyl(lg, 0.026, 0.022, 0.11, 7, skinMat, 0, -0.04, 0.02, 0.22, 0, 0);
                for (let t = -1; t <= 1; t++) {
                    MT.addBox(lg, 0.016, 0.014, 0.065, skinMat, t * 0.020, -0.09, 0.06, 0, t * 0.35, 0);
                }
                group.add(lg); limbs[k] = lg;
            }
            return { group, limbs, coatMeshes, flashMats };
        }

        // DUCK (Mallard Drake — matte feathered emerald head!)
        if (speciesId === 'duck') {
            const bodyMat = reg(flashMats, MT.mat('feathers', 0x7d766b, { accent: 0xaba396, style: 'plumage', unique: true }));
            const chestMat = reg(flashMats, MT.mat('feathers', 0x6b3a24, { accent: 0x8a4e32, style: 'plumage', unique: true }));
            const headMat = reg(flashMats, MT.mat('feathers', 0x186342, { accent: 0x269666, style: 'plumage', unique: true }));
            const ringMat = reg(flashMats, MT.mat('feathers', 0xf4f4f2, { style: 'down', unique: true }));
            const wingMat = reg(flashMats, MT.mat('feathers', 0x4e4842, { accent: 0x2856a8, style: 'wing', unique: true }));
            const billMat = reg(flashMats, MT.mat('hide', 0xeba824, { style: 'horn', unique: true }));

            const body = MT.addSphere(group, 0.21, 12, 10, bodyMat, 0, 0.26, -0.02, 0.92, 0.82, 1.48);
            coatMeshes.push(body);
            MT.addSphere(group, 0.16, 10, 8, chestMat, 0, 0.27, 0.17, 0.88, 0.85, 0.88);
            MT.addCone(group, 0.08, 0.18, 8, wingMat, 0, 0.30, -0.34, -Math.PI * 0.42, 0, 0);
            const head = new THREE.Group(); head.position.set(0, 0.38, 0.24);
            MT.addCyl(head, 0.068, 0.082, 0.16, 10, headMat, 0, 0.08, 0, 0.12, 0, 0);
            MT.addCyl(head, 0.076, 0.078, 0.026, 10, ringMat, 0, 0.03, 0);
            MT.addSphere(head, 0.105, 10, 8, headMat, 0, 0.18, 0.03, 0.92, 0.88, 1.12);
            MT.addBox(head, 0.085, 0.038, 0.14, billMat, 0, 0.16, 0.16, 0.06, 0, 0, true, 2.0);
            addEyePair(head, 0.075, 0.20, 0.07, 0.020, 0x2b1d12, 'round');
            group.add(head); limbs.head = head;
            const wL = new THREE.Group(); wL.position.set(-0.18, 0.28, -0.02);
            MT.addSphere(wL, 0.14, 10, 8, wingMat, -0.02, 0, -0.04, 0.35, 0.72, 1.65);
            group.add(wL); limbs.wingL = wL;
            const wR = new THREE.Group(); wR.position.set(0.18, 0.28, -0.02);
            MT.addSphere(wR, 0.14, 10, 8, wingMat, 0.02, 0, -0.04, 0.35, 0.72, 1.65);
            group.add(wR); limbs.wingR = wR;
            for (const [k, sx] of [['fl', -1], ['fr', 1]]) {
                const lg = new THREE.Group(); lg.position.set(sx * 0.08, 0.12, 0.0);
                MT.addCyl(lg, 0.018, 0.016, 0.12, 8, billMat, 0, -0.05, 0);
                MT.addBox(lg, 0.08, 0.02, 0.12, billMat, 0, -0.11, 0.03);
                group.add(lg); limbs[k] = lg;
            }
            return { group, limbs, coatMeshes, flashMats };
        }

        return buildSculptedFish({ bodyHex: 0x4a82a8, accentHex: 0x7cb0d4, bellyHex: 0xd8e8f2, finHex: 0x5d94b8 });
    }

    // ------------------------------------------------------------------------
    // UPGRADED V8 UNDERWATER PROPS (ALL 9 SCULPTED & CRITIC-POLISHED)
    // ------------------------------------------------------------------------
    function buildV8UnderwaterProp(propType) {
        const MT = getMT();
        const group = new THREE.Group();
        const swayParts = [];
        const rockMat = MT.mat('stone', 0x4f5864, { style: 'moss_stone' });

        if (propType === 'kelp_stalk') {
            const stemMat = MT.mat('foliage', 0x266b43, { accent: 0x4ca66c, style: 'broadleaf', side: THREE.DoubleSide });
            const bladderMat = MT.mat('marine', 0x7ca840, { shininess: 65 });
            MT.addSphere(group, 0.18, 10, 8, rockMat, 0, 0.06, 0, 1.2, 0.5, 1.2);
            for (let i = 0; i < 5; i++) {
                const seg = new THREE.Group();
                seg.position.set(Math.sin(i * 0.9) * 0.05, 0.12 + i * 0.52, Math.cos(i * 0.9) * 0.05);
                MT.addCyl(seg, 0.028, 0.036, 0.56, 8, stemMat, 0, 0.28, 0);
                for (const s of [-1, 1]) {
                    const ang = i * 1.15 + (s > 0 ? 0 : Math.PI);
                    MT.addSphere(seg, 0.032, 8, 6, bladderMat, Math.cos(ang) * 0.05, 0.26, Math.sin(ang) * 0.05);
                    MT.addFin(seg, [[0, 0], [0.28, 0.08], [0.42, 0.02], [0.24, -0.07]], 0.012, stemMat, Math.cos(ang) * 0.06, 0.28, Math.sin(ang) * 0.06, 0.18, ang, 0.25);
                }
                group.add(seg);
                swayParts.push(seg);
            }
        } else if (propType === 'seagrass_tuft') {
            const bladeMat = MT.mat('foliage', 0x2f854d, { accent: 0x5dc47a, style: 'needle', side: THREE.DoubleSide });
            const tipMat = MT.mat('foliage', 0x4da662, { accent: 0x7be08e, style: 'needle', side: THREE.DoubleSide });
            MT.addSphere(group, 0.16, 8, 6, rockMat, 0, 0.03, 0, 1.2, 0.35, 1.2);
            for (let i = 0; i < 12; i++) {
                const ang = (i / 12) * Math.PI * 2 + (i % 2) * 0.2;
                const rad = 0.04 + (i % 3) * 0.05;
                const h = 0.48 + (i % 4) * 0.14;
                const blade = new THREE.Group();
                blade.position.set(Math.cos(ang) * rad, 0.02, Math.sin(ang) * rad);
                MT.addFin(blade, [[-0.035, 0], [0.035, 0], [0.018, h * 0.6], [0, h], [-0.022, h * 0.55]], 0.01, i % 2 === 0 ? bladeMat : tipMat, 0, 0, 0, 0.18, ang, 0.12);
                group.add(blade);
                swayParts.push(blade);
            }
        } else if (propType === 'hydrothermal_vent') {
            const basaltMat = MT.mat('stone', 0x282d36, { style: 'basalt' });
            const basaltDark = MT.mat('stone', 0x1c2028, { style: 'basalt' });
            const sulfurMat = MT.mat('coral', 0x9c8230, { accent: 0xc2a644, style: 'branch' });
            const magmaMat = new THREE.MeshBasicMaterial({ color: 0xff6b1a });
            const coreGlow = new THREE.MeshBasicMaterial({ color: 0xffb347 });
            // Craggy tiered volcanic chimney with organic mineral outcrops (no flat yellow rectangles!)
            MT.addCyl(group, 0.36, 0.56, 0.52, 9, basaltMat, 0, 0.26, 0, 0, 0, 0, true, 1.8);
            MT.addCyl(group, 0.26, 0.40, 0.48, 8, basaltDark, 0.03, 0.72, -0.02, 0, 0.4, 0, true, 1.8);
            MT.addCyl(group, 0.17, 0.27, 0.42, 8, basaltMat, -0.02, 1.12, 0.01, 0, 0.8, 0, true, 1.8);
            // Side volcanic spires & faceted sulfur mineral crystals
            MT.addCyl(group, 0.10, 0.18, 0.58, 7, basaltDark, 0.36, 0.29, 0.18);
            MT.addCyl(group, 0.09, 0.16, 0.46, 7, basaltMat, -0.32, 0.23, -0.20);
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2;
                const m = new THREE.Mesh(new THREE.BoxGeometry(((0.08 + (i % 2) * 0.03) * 1.72), ((0.08 + (i % 2) * 0.03) * 1.72), ((0.08 + (i % 2) * 0.03) * 1.72)), sulfurMat);
                m.position.set(Math.cos(a) * 0.32, 0.18 + (i % 3) * 0.32, Math.sin(a) * 0.32);
                m.scale.set(1.0, 0.7, 1.0);
                group.add(m);
            }
            // Glowing magma crater & recessed lava glow
            MT.addCyl(group, 0.13, 0.15, 0.07, 12, magmaMat, -0.02, 1.32, 0.01, 0, 0, 0, false);
            MT.addSphere(group, 0.08, 8, 6, coreGlow, -0.02, 1.35, 0.01, 1.1, 0.45, 1.1, false);
        } else if (propType === 'giant_clam') {
            // Rich warm sea-stone shell + vivid iridescent teal-indigo ruffled mantle lip + glowing pearl!
            const shellMat = MT.mat('stone', 0x7a766d, { style: 'runestone' });
            const ribMat   = MT.mat('stone', 0x999488, { style: 'clay' });
            const mantleMat = MT.mat('marine', 0x168a9c, { accent: 0x3ef0f5, emissive: 0x0b4c5c, emissiveIntensity: 0.45, shininess: 88 });
            const lipMat    = MT.mat('marine', 0x26b8c4, { accent: 0x72f8ff, emissive: 0x106878, emissiveIntensity: 0.52, shininess: 95 });
            const pearlMat = new THREE.MeshPhongMaterial({ color: 0xf7fbff, specular: 0xffffff, shininess: 140, emissive: 0x304860, emissiveIntensity: 0.32 });
            MT.addSphere(group, 0.34, 10, 8, rockMat, 0, 0.06, 0, 1.3, 0.35, 1.1);
            const lower = new THREE.Group(); lower.position.set(0, 0.14, 0);
            MT.addSphere(lower, 0.32, 14, 10, shellMat, 0, 0, 0, 1.25, 0.38, 1.02);
            for (let i = -3; i <= 3; i++) MT.addCyl(lower, 0.028, 0.045, 0.36, 6, ribMat, i * 0.085, 0.02, 0.12, Math.PI * 0.48, i * 0.14, 0);
            group.add(lower);
            const upper = new THREE.Group(); upper.position.set(0, 0.18, -0.26); upper.rotation.x = -0.78;
            MT.addSphere(upper, 0.31, 14, 10, shellMat, 0, 0.04, 0.26, 1.22, 0.36, 1.0);
            for (let i = -3; i <= 3; i++) MT.addCyl(upper, 0.026, 0.042, 0.36, 6, ribMat, i * 0.082, 0.06, 0.36, Math.PI * 0.48, i * 0.14, 0);
            group.add(upper); swayParts.push(upper);
            // Vivid iridescent turquoise mantle & ruffled lip visible around shell edge
            MT.addSphere(group, 0.28, 12, 8, mantleMat, 0, 0.20, 0.06, 1.18, 0.28, 0.95);
            for (let i = -3; i <= 3; i++) {
                MT.addSphere(group, 0.055, 8, 6, lipMat, i * 0.088, 0.22, 0.29 - Math.abs(i) * 0.025, 1.1, 0.55, 0.85);
            }
            MT.addSphere(group, 0.095, 14, 12, pearlMat, 0, 0.29, 0.05);
        } else if (propType === 'brain_coral') {
            const brainMat = MT.mat('coral', 0xc99636, { accent: 0xf2cf72, style: 'brain' });
            const baseMat = MT.mat('stone', 0x5c584e, { style: 'cobble' });
            MT.addCyl(group, 0.34, 0.42, 0.12, 12, baseMat, 0, 0.06, 0);
            MT.addSphere(group, 0.36, 18, 14, brainMat, 0, 0.24, 0, 1.12, 0.88, 1.05);
            MT.addSphere(group, 0.22, 14, 10, brainMat, 0.22, 0.18, 0.14, 1.0, 0.82, 1.0);
            MT.addSphere(group, 0.18, 12, 10, brainMat, -0.20, 0.16, -0.14, 1.05, 0.85, 0.95);
        } else if (propType === 'tube_coral') {
            const tubeMat = MT.mat('coral', 0x8b55d6, { accent: 0xc298ff, style: 'branch' });
            const rimMat = MT.mat('coral', 0xb685ff, { accent: 0xebd6ff, style: 'branch' });
            const holeMat = new THREE.MeshLambertMaterial({ color: 0x1a0d2e });
            MT.addSphere(group, 0.32, 10, 8, rockMat, 0, 0.07, 0, 1.15, 0.42, 1.15);
            const tubes = [
                [0, 0.46, 0, 0.075, 0.06, 0, 0], [0.16, 0.38, 0.10, 0.062, 0.05, 0.16, -0.18],
                [-0.15, 0.42, 0.12, 0.068, 0.052, 0.18, 0.16], [0.14, 0.32, -0.14, 0.058, 0.048, -0.18, -0.14],
                [-0.16, 0.34, -0.12, 0.060, 0.05, -0.16, 0.18], [0.02, 0.28, 0.22, 0.052, 0.044, 0.28, 0.04],
                [-0.04, 0.30, -0.22, 0.055, 0.046, -0.24, -0.05]
            ];
            tubes.forEach(([x, h, z, rt, rb, rx, rz]) => {
                const tG = new THREE.Group(); tG.position.set(x, 0.08, z); tG.rotation.set(rx, 0, rz);
                MT.addCyl(tG, rt, rb, h, 10, tubeMat, 0, h * 0.5, 0);
                MT.addCyl(tG, rt * 1.08, rt, 0.04, 10, rimMat, 0, h, 0);
                MT.addCyl(tG, rt * 0.68, rt * 0.68, 0.02, 10, holeMat, 0, h + 0.015, 0, 0, 0, 0, false);
                group.add(tG);
            });
        } else if (propType === 'sea_anemone') {
            const footMat = MT.mat('coral', 0x9c285e, { accent: 0xc94280, style: 'branch' });
            const tentMat = MT.mat('marine', 0xec4899, { accent: 0xff9ec9, emissive: 0x6b1440, emissiveIntensity: 0.32 });
            const tipMat = new THREE.MeshBasicMaterial({ color: 0xffd1eb });
            MT.addSphere(group, 0.24, 10, 8, rockMat, 0, 0.05, 0, 1.2, 0.4, 1.2);
            MT.addCyl(group, 0.18, 0.22, 0.20, 12, footMat, 0, 0.16, 0);
            for (let i = 0; i < 18; i++) {
                const ring = i < 7 ? 0.08 : 0.16;
                const ang = (i / (i < 7 ? 7 : 11)) * Math.PI * 2 + (i < 7 ? 0 : 0.3);
                const lean = i < 7 ? 0.32 : 0.72;
                const h = i < 7 ? 0.28 : 0.34;
                const tg = new THREE.Group();
                tg.position.set(Math.cos(ang) * ring, 0.24, Math.sin(ang) * ring);
                tg.rotation.set(Math.sin(ang) * lean, 0, -Math.cos(ang) * lean);
                MT.addCyl(tg, 0.018, 0.032, h, 7, tentMat, 0, h * 0.5, 0);
                MT.addSphere(tg, 0.024, 7, 6, tipMat, 0, h, 0, 1, 1, 1, false);
                group.add(tg);
                swayParts.push(tg);
            }
        } else {
            const isFire = propType === 'fire_coral';
            const bodyHex = isFire ? 0xe05224 : 0xe85a74;
            const tipHex = isFire ? 0xffd466 : 0xffccd6;
            const cMat = MT.mat('coral', bodyHex, { accent: tipHex, style: 'branch', emissive: isFire ? 0x6b1e08 : 0x3b0f1c, emissiveIntensity: isFire ? 0.28 : 0.12 });
            const tMat = MT.mat('coral', tipHex, { style: 'branch' });
            MT.addSphere(group, 0.30, 10, 8, rockMat, 0, 0.07, 0, 1.25, 0.45, 1.25);

            const branches = isFire ? [
                [0, 0, 0, 0.54, 0.06, 0.12, 0.08],
                [0.18, 0.04, 0.04, 0.42, 0.05, 0.22, -0.48],
                [-0.18, 0.04, -0.04, 0.46, 0.05, -0.22, 0.45],
                [0.04, 0.04, -0.16, 0.38, 0.045, -0.45, -0.12]
            ] : [
                [0, 0, 0, 0.48, 0.055, 0.08, 0.12],
                [0.12, 0.06, 0.08, 0.44, 0.048, 0.32, -0.38],
                [-0.14, 0.06, 0.06, 0.46, 0.048, 0.28, 0.42],
                [0.08, 0.06, -0.14, 0.42, 0.046, -0.40, -0.26],
                [-0.10, 0.06, -0.12, 0.40, 0.045, -0.36, 0.34]
            ];
            branches.forEach(([x, y, z, h, r, rx, rz], idx) => {
                const bg = new THREE.Group();
                bg.position.set(x, 0.10 + y, z);
                bg.rotation.set(rx, idx * 0.4, rz);
                MT.addCyl(bg, r * 0.72, r, h, 8, cMat, 0, h * 0.5, 0);
                MT.addSphere(bg, r * 0.76, 8, 6, tMat, 0, h, 0);
                for (const s of [-1, 1]) {
                    const subH = h * 0.56;
                    const sg = new THREE.Group();
                    sg.position.set(0, h * 0.55, 0);
                    sg.rotation.set(s * 0.32, s * 0.5, s * 0.52);
                    MT.addCyl(sg, r * 0.44, r * 0.65, subH, 7, cMat, 0, subH * 0.5, 0);
                    MT.addSphere(sg, r * 0.48, 7, 6, tMat, 0, subH, 0);
                    bg.add(sg);
                }
                group.add(bg);
            });
        }

        return { group, swayParts };
    }

    Object.assign(window.AE, {
        buildV8AquaticMesh,
        buildV8UnderwaterProp
    });
})();
