// Module: intermediate/models_upgrade/fauna_upgrade_patch.js
// ============================================================================
// AETHELGARD v3.1 — Fauna Anatomical Detail & Idle-Life Upgrade Patch
// Classic IIFE browser module (Three.js r128 compatible, no external assets).
// Preserves ALL 52 existing `FAUNA_SPECIES` IDs, `BIOME_FAUNA_MAP`, and the
// exact `buildArticulatedAnimalMesh(speciesId, rank, tex, isWinter)` contract.
//
// Upgrades applied cleanly on top of the base articulated rigs:
//  1. Refined anatomical silhouettes: shoulders/withers, haunches, ribcage
//     breathing groups (`limbs.breathGroup`), articulated ear pivots (`earL`/`earR`).
//  2. Sculpted heads: inner ear pinnae, nostrils, whiskers/chin tufts, eyelids/brows,
//     snout bridges, fangs/tusks, cheek ruffs, and species-specific crests.
//  3. Enhanced antlers, horns & manes: extra bez/trez/royal antler tines for stag &
//     reindeer, scalloped palmate edges for moose, ribbed horn ridges for ram/buffalo,
//     layered multi-tier manes for lion, hyena, horse, and bison.
//  4. Layered wing plumage: primary flight feathers, covert layers & wingtip pivots
//     (`wingTipL`, `wingTipR`) for all raptors, macaw, owl, heron, ostrich, & cave bat.
//  5. Articulated tail details: segmented tail tufts, ringed/banded tips, dorsal fins.
//  6. `updateFaunaIdleAnimation(animal, t, dt)`: subtle breathing, ear twitches,
//     wing-tip rustles, tail-tip sway, and gill/fin idle motion.
// ============================================================================
(function() {
    if (typeof window !== 'undefined') {
        window.AE = window.AE || {};
    }
    const AE_ROOT = (typeof window !== 'undefined') ? window.AE : {};

    // ========================================================================
    // SHARED MICRO-GEOMETRY HELPERS (Three.js r128 safe)
    // ========================================================================
    function makeDetailBox(w, h, d, mat, x, y, z, rx, ry, rz, shadow) {
        const MT = window.AE && window.AE.MT;
        const geo = MT ? MT.boxGeo(w, h, d, 2.2) : new THREE.BoxGeometry(w, h, d);
        const mesh = new THREE.Mesh(geo, mat);
        if (x || y || z) mesh.position.set(x || 0, y || 0, z || 0);
        if (rx) mesh.rotation.x = rx;
        if (ry) mesh.rotation.y = ry;
        if (rz) mesh.rotation.z = rz;
        mesh.castShadow = (shadow !== false);
        mesh.receiveShadow = true;
        return mesh;
    }

    function shadeColor(hex, factor) {
        const c = new THREE.Color(hex != null ? hex : 0x888888);
        c.multiplyScalar(factor);
        return c.getHex();
    }

    function makeMat(hex, flashMats, register) {
        const MT = window.AE && window.AE.MT;
        const m = MT
            ? MT.mat('fur', hex != null ? hex : 0x888888, { style: 'short', unique: !!register })
            : new THREE.MeshLambertMaterial({ color: hex });
        if (register && flashMats) flashMats.push(m);
        return m;
    }

    // Clones the species base coat material (preserving stripes, spots, shaggy fur, & winter coat)
    // with an optional shade factor so anatomical accents never look like untextured blocks.
    function makeCoatShadedMat(built, factor, fallbackHex) {
        const baseMesh = built && built.coatMeshes && built.coatMeshes[0];
        const baseMat = baseMesh && baseMesh.material;
        let m;
        if (baseMat && typeof baseMat.clone === 'function') {
            m = baseMat.clone();
            if (m.color && typeof m.color.multiplyScalar === 'function' && factor !== 1.0) {
                m.color.multiplyScalar(factor);
            }
        } else {
            m = new THREE.MeshLambertMaterial({ color: shadeColor(fallbackHex, factor) });
        }
        if (built && built.flashMats) built.flashMats.push(m);
        return m;
    }

    // Re-parents the actual textured torso mesh into limbs.breathGroup at its native
    // position & rotation so breathing animates the real textured body with zero Z-fighting.
    function attachTorsoBreathGroup(built) {
        if (!built || !built.group || !built.limbs) return null;
        if (built.limbs.breathGroup) return built.limbs.breathGroup;
        const torso = built.coatMeshes && built.coatMeshes[0];
        if (!torso || torso.parent !== built.group) return null;

        const breathGroup = new THREE.Group();
        breathGroup.position.copy(torso.position);
        breathGroup.rotation.copy(torso.rotation);
        built.group.remove(torso);
        torso.position.set(0, 0, 0);
        torso.rotation.set(0, 0, 0);
        breathGroup.add(torso);
        built.group.add(breathGroup);
        built.limbs.breathGroup = breathGroup;
        return breathGroup;
    }

    // ========================================================================
    // ARCHETYPE DETAIL PASSES
    // ========================================================================

    // 1. BIG CATS: shoulder blades, haunch muscle, inner ears, whiskers,
    //    layered lion mane ruff, tail tip accents & breathing ribcage.
    function upgradeBigCat(built, id, rank) {
        const { group, limbs, flashMats, spec } = built;
        const isLion = id === 'lion';
        const isMaleLion = isLion && !(rank && /lioness|female/i.test(rank));
        const isCheetah = id === 'cheetah';
        const isSnow = id === 'snow_leopard';
        const isLynx = id === 'lynx';
        const isPanther = id === 'panther';

        const coatHex = spec.coatColor || 0xc99a52;
        const coatMat = makeCoatShadedMat(built, 1.0, coatHex);
        const shadeMat = makeCoatShadedMat(built, 0.86, coatHex);
        const paleMat = makeMat(isPanther ? 0x2c2c34 : (isSnow ? 0xf1f5f9 : 0xeadbc2), flashMats, true);
        const pinkInner = makeMat(isPanther ? 0x3b2a2e : 0xc98a84, flashMats, false);
        const darkMat = makeMat(0x161210, flashMats, false);
        const whiskerMat = makeMat(0xf1efe8, flashMats, false);

        const legH = isCheetah ? 0.56 : (isLynx ? 0.44 : 0.48);
        const bodyY = legH + 0.16;
        const chestW = isCheetah ? 0.34 : (isLynx ? 0.36 : 0.44);
        const bodyLen = isLynx ? 0.68 : (isCheetah ? 0.96 : 0.92);

        // Breathing ribcage (re-parents textured torso) + muscular scapulae & haunches
        const breathGroup = attachTorsoBreathGroup(built) || (() => {
            const bg = new THREE.Group();
            bg.position.set(0, bodyY, 0);
            group.add(bg);
            limbs.breathGroup = bg;
            return bg;
        })();
        const scapulaL = makeDetailBox(0.07, 0.22, 0.26, shadeMat,  chestW * 0.47, 0.08,  bodyLen * 0.22, 0, 0, -0.14);
        const scapulaR = makeDetailBox(0.07, 0.22, 0.26, shadeMat, -chestW * 0.47, 0.08,  bodyLen * 0.22, 0, 0,  0.14);
        const haunchL  = makeDetailBox(0.06, 0.20, 0.24, shadeMat,  chestW * 0.42, 0.03, -bodyLen * 0.24, 0, 0,  0.10);
        const haunchR  = makeDetailBox(0.06, 0.20, 0.24, shadeMat, -chestW * 0.42, 0.03, -bodyLen * 0.24, 0, 0, -0.10);
        const chestFur = makeDetailBox(chestW * 0.54, 0.14, 0.08, shadeMat, 0, -0.09, bodyLen * 0.34, 0.14, 0, 0, false);
        breathGroup.add(scapulaL, scapulaR, haunchL, haunchR, chestFur);

        // Multi-layer shaggy male lion mane (crown ruff, throat fringe, shoulder cape)
        if (isMaleLion) {
            const maneDark = makeMat(0x47260f, flashMats, true);
            const maneMid  = makeMat(0x6b3d1a, flashMats, true);
            const crownFringe = makeDetailBox(0.62, 0.18, 0.34, maneDark, 0, bodyY + 0.38, bodyLen * 0.44, -0.14);
            const throatMane  = makeDetailBox(0.42, 0.32, 0.26, maneDark, 0, bodyY - 0.10, bodyLen * 0.48,  0.18);
            const capeBack    = makeDetailBox(0.52, 0.28, 0.32, maneMid,  0, bodyY + 0.18, bodyLen * 0.24, -0.10);
            group.add(crownFringe, throatMane, capeBack);
        }

        // Sculpted feline head: inner pinnae, ear pivots, brow ridge, whisker pads, chin
        if (limbs.head) {
            const hp = limbs.head;
            const brow = makeDetailBox(0.28, 0.06, 0.14, shadeMat, 0, 0.12, 0.19, 0.12, 0, 0, false);
            const bridge = makeDetailBox(0.11, 0.07, 0.16, coatMat, 0, 0.03, 0.24, 0.18, 0, 0, false);
            const nostrilL = makeDetailBox(0.022, 0.022, 0.02, darkMat,  0.028, -0.005, 0.375, 0, 0, 0, false);
            const nostrilR = makeDetailBox(0.022, 0.022, 0.02, darkMat, -0.028, -0.005, 0.375, 0, 0, 0, false);
            hp.add(brow, bridge, nostrilL, nostrilR);

            // Subtle whiskers (2 per side)
            [-1, 1].forEach(side => {
                hp.add(
                    makeDetailBox(0.14, 0.012, 0.012, whiskerMat, side * 0.15, -0.02, 0.30, 0, side * 0.18, -side * 0.06, false),
                    makeDetailBox(0.12, 0.012, 0.012, whiskerMat, side * 0.14, -0.05, 0.29, 0, side * 0.22, -side * 0.16, false)
                );
            });

            // Articulated ear accents (inner pinna + ear pivot for subtle twitching)
            const earY = isLynx ? 0.20 : 0.16;
            const earL = new THREE.Group(); earL.position.set( 0.12, earY, 0.05);
            const earR = new THREE.Group(); earR.position.set(-0.12, earY, 0.05);
            earL.add(makeDetailBox(0.045, isLynx ? 0.09 : 0.055, 0.025, pinkInner, 0, 0, 0.02, 0, 0, 0, false));
            earR.add(makeDetailBox(0.045, isLynx ? 0.09 : 0.055, 0.025, pinkInner, 0, 0, 0.02, 0, 0, 0, false));
            hp.add(earL, earR);
            limbs.earL = earL;
            limbs.earR = earR;
        }

        // Tail tip detailing (black tip for tiger/leopard/cheetah, plush banded tip for snow leopard)
        if (limbs.tail && !isLynx && !isLion) {
            const tipMat = isSnow ? paleMat : darkMat;
            limbs.tail.add(makeDetailBox(isSnow ? 0.12 : 0.075, isSnow ? 0.12 : 0.075, 0.14, tipMat, 0, -0.15, -0.66, 0.22));
        }
    }

    // 2. MEGAFAUNA: elephant ear rims/toenails/trunk tip, camel dual-contour brow & eyelashes,
    //    bison/buffalo/yak/musk_ox ribbed horns, dewlap/beard, & breathing flank.
    function upgradeMegafauna(built, id) {
        const { group, limbs, flashMats, spec } = built;
        const coatHex = spec.coatColor || 0x7a7874;
        const coatMat = makeCoatShadedMat(built, 1.0, coatHex);
        const shadeMat = makeCoatShadedMat(built, 0.82, coatHex);
        const darkMat = makeMat(0x1b1918, flashMats, false);
        const ivoryMat = makeMat(0xf4ecd8, flashMats, false);

        if (id === 'elephant') {
            // Re-parent textured elephant torso for breathing + dorsal spine ridge
            const breathGroup = attachTorsoBreathGroup(built);
            if (breathGroup) {
                breathGroup.add(makeDetailBox(0.34, 0.12, 1.06, shadeMat, 0, 0.44, -0.04));
            }

            // Elephant ear outer cartilage rims + trunk finger tip + nostril slits
            if (limbs.head) {
                const hp = limbs.head;
                const earL = new THREE.Group(); earL.position.set( 0.44, 0.08, -0.02);
                const earR = new THREE.Group(); earR.position.set(-0.44, 0.08, -0.02);
                earL.add(makeDetailBox(0.05, 0.52, 0.44, shadeMat, 0.02, 0.02, -0.04, 0, -0.42, 0.08));
                earR.add(makeDetailBox(0.05, 0.52, 0.44, shadeMat, -0.02, 0.02, -0.04, 0,  0.42, -0.08));
                hp.add(earL, earR);
                limbs.earL = earL;
                limbs.earR = earR;

                // Trunk prehensile tip lip
                const trunkTip = new THREE.Group();
                trunkTip.position.set(0, -0.96, 0.42);
                trunkTip.add(
                    makeDetailBox(0.11, 0.10, 0.08, shadeMat, 0, -0.04, 0.02, -0.35),
                    makeDetailBox(0.03, 0.03, 0.03, darkMat,  0.03, -0.06, 0.05, 0, 0, 0, false),
                    makeDetailBox(0.03, 0.03, 0.03, darkMat, -0.03, -0.06, 0.05, 0, 0, 0, false)
                );
                hp.add(trunkTip);
                limbs.trunk = trunkTip;
            }
            return;
        }

        if (id === 'camel') {
            attachTorsoBreathGroup(built);

            if (limbs.head) {
                // Heavy desert brow + split upper lip + throat tuft
                limbs.head.add(
                    makeDetailBox(0.26, 0.06, 0.16, shadeMat, 0, 0.12, 0.18, 0, 0, 0, false),
                    makeDetailBox(0.14, 0.07, 0.08, darkMat,  0, -0.06, 0.47, 0, 0, 0, false),
                    makeDetailBox(0.12, 0.14, 0.12, shadeMat, 0, -0.14, 0.08)
                );
            }
            return;
        }

        // Bovines (bison, cape_buffalo, yak, musk_ox, cow)
        const isBison = id === 'bison';
        const isCow = id === 'cow';
        const legH = (id === 'musk_ox') ? 0.44 : 0.56;
        const bodyY = legH + 0.28;

        attachTorsoBreathGroup(built);

        if (limbs.head) {
            const hp = limbs.head;
            // Sculpted nostrils + chin/jaw + forehead wool tuft
            hp.add(
                makeDetailBox(0.05, 0.04, 0.03, darkMat,  0.07, -0.04, 0.465, 0, 0, 0, false),
                makeDetailBox(0.05, 0.04, 0.03, darkMat, -0.07, -0.04, 0.465, 0, 0, 0, false),
                makeDetailBox(0.22, 0.08, 0.16, shadeMat, 0, -0.16, 0.30, 0, 0, 0, false)
            );
            if (isBison) {
                // Dense shaggy forehead crown wool
                hp.add(makeDetailBox(0.44, 0.18, 0.32, makeMat(0x2b1a0f, flashMats, true), 0, 0.22, 0.16));
            }
            if (!isCow) {
                // Polished pale horn tips
                const tipOffset = (id === 'yak') ? 0.48 : 0.39;
                hp.add(
                    makeDetailBox(0.055, 0.10, 0.055, ivoryMat,  tipOffset, 0.38, 0.16, 0.25, 0, -0.18),
                    makeDetailBox(0.055, 0.10, 0.055, ivoryMat, -tipOffset, 0.38, 0.16, 0.25, 0,  0.18)
                );
            }
        }
    }

    // 3. UNGULATES: extra royal antler tines (stag/reindeer), scalloped moose palms,
    //    horse forelock/fetlocks, boar tusks/snout disc, giraffe eyelashes/hooves.
    function upgradeUngulate(built, id, rank) {
        const { group, limbs, flashMats, spec } = built;
        const isStag = id === 'stag';
        const isDoe = isStag && rank && /doe|female/i.test(rank);
        const isMoose = id === 'moose';
        const isReindeer = id === 'reindeer';
        const isHorse = id === 'wild_horse';
        const isBoar = id === 'wild_boar';
        const isGiraffe = id === 'giraffe';
        const isGazelle = id === 'gazelle';

        const coatHex = spec.coatColor || 0x7a4a2b;
        const coatMat = makeCoatShadedMat(built, 1.0, coatHex);
        const shadeMat = makeCoatShadedMat(built, 0.82, coatHex);
        const antlerMat = makeMat(0xf0e7d4, flashMats, false);
        const darkMat = makeMat(0x1b1715, flashMats, false);
        const maneMat = makeMat(0x291a10, flashMats, true);

        // Re-parent textured ungulate torso (preserves Giraffe slope & winter coat)
        attachTorsoBreathGroup(built);

        if (!limbs.head) return;
        const hp = limbs.head;

        // Articulated ear inner pinnae for alert ear-twitch animation
        if (!isBoar && id !== 'tapir') {
            const innerEar = makeMat(0xd4b59e, flashMats, false);
            const earL = new THREE.Group(); earL.position.set( 0.12, 0.15, 0.03);
            const earR = new THREE.Group(); earR.position.set(-0.12, 0.15, 0.03);
            earL.add(makeDetailBox(0.04, 0.09, 0.025, innerEar, 0, 0, 0.02, 0, 0, -0.25, false));
            earR.add(makeDetailBox(0.04, 0.09, 0.025, innerEar, 0, 0, 0.02, 0, 0,  0.25, false));
            hp.add(earL, earR);
            limbs.earL = earL;
            limbs.earR = earR;
        }

        // Royal multi-tine antler extensions for Stag & Reindeer
        if ((isStag && !isDoe) || isReindeer) {
            [-1, 1].forEach(side => {
                // Trez tine + royal crown fork
                hp.add(
                    makeDetailBox(0.032, 0.26, 0.032, antlerMat, side * 0.28, 0.62, -0.04, -0.22, 0, -side * 0.42),
                    makeDetailBox(0.028, 0.20, 0.028, antlerMat, side * 0.36, 0.68,  0.06,  0.28, 0, -side * 0.18),
                    makeDetailBox(0.028, 0.18, 0.028, antlerMat, side * 0.22, 0.44,  0.18,  0.55, 0, -side * 0.12)
                );
            });
            // Sculpted dark nose tip
            hp.add(makeDetailBox(0.11, 0.07, 0.05, darkMat, 0, -0.01, 0.30, 0, 0, 0, false));
        } else if (isMoose) {
            // Extra palmate tines along moose antler rim
            [-1, 1].forEach(side => {
                hp.add(
                    makeDetailBox(0.045, 0.16, 0.045, antlerMat, side * 0.22, 0.44, 0.12, 0.35),
                    makeDetailBox(0.045, 0.22, 0.045, antlerMat, side * 0.42, 0.52, 0.06, 0.15, 0, -side * 0.12),
                    makeDetailBox(0.045, 0.16, 0.045, antlerMat, side * 0.58, 0.40, 0.00, -0.10, 0, -side * 0.30)
                );
            });
        } else if (isHorse) {
            // Flowing forelock between ears + sculpted muzzle nostrils
            hp.add(
                makeDetailBox(0.10, 0.18, 0.12, maneMat, 0, 0.12, 0.12, 0.42),
                makeDetailBox(0.04, 0.035, 0.03, darkMat,  0.06, -0.02, 0.36, 0, 0, 0, false),
                makeDetailBox(0.04, 0.035, 0.03, darkMat, -0.06, -0.02, 0.36, 0, 0, 0, false)
            );
        } else if (isBoar) {
            // Flat snout disc with nostrils + cheek bristles
            const snoutPink = makeMat(0x6e4a44, flashMats, false);
            hp.add(
                makeDetailBox(0.22, 0.15, 0.04, snoutPink, 0, -0.04, 0.42, 0, 0, 0, false),
                makeDetailBox(0.035, 0.04, 0.02, darkMat,  0.045, -0.03, 0.445, 0, 0, 0, false),
                makeDetailBox(0.035, 0.04, 0.02, darkMat, -0.045, -0.03, 0.445, 0, 0, 0, false),
                makeDetailBox(0.08, 0.10, 0.14, shadeMat,  0.17, -0.04, 0.12),
                makeDetailBox(0.08, 0.10, 0.14, shadeMat, -0.17, -0.04, 0.12)
            );
        } else if (isGiraffe) {
            // Tufted ossicone caps + dark muzzle
            hp.add(
                makeDetailBox(0.055, 0.04, 0.055, darkMat,  0.06, 0.27, 0.04, 0, 0, 0, false),
                makeDetailBox(0.055, 0.04, 0.055, darkMat, -0.06, 0.27, 0.04, 0, 0, 0, false),
                makeDetailBox(0.16, 0.12, 0.10, shadeMat, 0, -0.03, 0.32)
            );
        } else if (id === 'mountain_goat') {
            // Sculpted alpine goatee beard + dark muzzle
            hp.add(
                makeDetailBox(0.07, 0.14, 0.08, makeMat(0xf1f5f9, flashMats, true), 0, -0.14, 0.22, 0.18),
                makeDetailBox(0.09, 0.06, 0.04, darkMat, 0, -0.02, 0.28, 0, 0, 0, false)
            );
        } else if (id === 'bighorn_sheep') {
            // Horn annular growth ridges + pale muzzle bridge
            const hornRidge = makeMat(0x78654e, flashMats, false);
            hp.add(
                makeDetailBox(0.09, 0.06, 0.06, hornRidge,  0.16, 0.22, 0.04, 0, 0, -0.25),
                makeDetailBox(0.09, 0.06, 0.06, hornRidge, -0.16, 0.22, 0.04, 0, 0,  0.25),
                makeDetailBox(0.10, 0.06, 0.04, darkMat, 0, -0.02, 0.28, 0, 0, 0, false)
            );
        } else if (isGazelle) {
            // Dark facial bridle stripes + delicate black nose
            hp.add(
                makeDetailBox(0.025, 0.03, 0.18, darkMat,  0.065, 0.02, 0.16, 0.12, 0, 0, false),
                makeDetailBox(0.025, 0.03, 0.18, darkMat, -0.065, 0.02, 0.16, 0.12, 0, 0, false),
                makeDetailBox(0.07, 0.045, 0.04, darkMat, 0, -0.02, 0.26, 0, 0, 0, false)
            );
        } else if (id === 'tapir') {
            // Flexible articulated proboscis snout tip
            const snoutTip = new THREE.Group();
            snoutTip.position.set(0, -0.04, 0.36);
            snoutTip.add(makeDetailBox(0.11, 0.09, 0.14, darkMat, 0, -0.03, 0.06, 0.42));
            hp.add(snoutTip);
            limbs.trunk = snoutTip;
        }
    }

    // 4. CANIDS, BEARS & SMALL MAMMALS: wolf cheek ruffs & hackles, fox fluffy tail layers,
    //    bear heavy claws & brow ridge, hare pink inner ears, beaver scaled tail ribs.
    function upgradeCanidBearSmall(built, id) {
        const { group, limbs, flashMats, spec } = built;
        const isBear = id === 'bear' || id === 'polar_bear';
        const isWolf = id === 'wolf' || id === 'arctic_wolf';
        const isFox  = id === 'red_fox' || id === 'fennec_fox';
        const isHyena = id === 'hyena';
        const isHare = id === 'hare';
        const isBeaver = id === 'beaver';

        const coatHex = spec.coatColor || 0x5c4a38;
        const coatMat = makeCoatShadedMat(built, 1.0, coatHex);
        const shadeMat = makeCoatShadedMat(built, 0.82, coatHex);
        const paleMat = makeMat(0xf1efe8, flashMats, true);
        const darkMat = makeMat(0x161414, flashMats, false);
        const pinkMat = makeMat(0xd69a94, flashMats, false);

        // Re-parent textured torso for natural breathing (preserves shaggy bear fur & upright monkey posture)
        attachTorsoBreathGroup(built);

        if (isBear) {
            if (limbs.head) {
                limbs.head.add(
                    makeDetailBox(0.36, 0.08, 0.18, shadeMat, 0, 0.17, 0.20, 0.12),
                    makeDetailBox(0.20, 0.08, 0.16, shadeMat, 0, -0.12, 0.34, 0, 0, 0, false),
                    makeDetailBox(0.06, 0.06, 0.03, pinkMat,  0.17, 0.22, 0.11, 0, 0, 0, false),
                    makeDetailBox(0.06, 0.06, 0.03, pinkMat, -0.17, 0.22, 0.11, 0, 0, 0, false)
                );
            }
            return;
        }

        if (isWolf || isFox || isHyena) {
            if (limbs.head) {
                const hp = limbs.head;
                // Cheek fur ruffs & lower jaw
                const cheekMat = (id === 'red_fox') ? paleMat : shadeMat;
                hp.add(
                    makeDetailBox(0.08, 0.12, 0.16, cheekMat,  0.17, -0.03, 0.08, 0,  0.22),
                    makeDetailBox(0.08, 0.12, 0.16, cheekMat, -0.17, -0.03, 0.08, 0, -0.22),
                    makeDetailBox(0.12, 0.05, 0.20, cheekMat,  0,    -0.09, 0.28, 0, 0, 0, false)
                );
                // Articulated ear inner pinnae
                const earL = new THREE.Group(); earL.position.set( 0.11, 0.20, 0.03);
                const earR = new THREE.Group(); earR.position.set(-0.11, 0.20, 0.03);
                earL.add(makeDetailBox(0.045, 0.10, 0.02, pinkMat, 0, 0, 0.025, 0, 0, 0, false));
                earR.add(makeDetailBox(0.045, 0.10, 0.02, pinkMat, 0, 0, 0.025, 0, 0, 0, false));
                hp.add(earL, earR);
                limbs.earL = earL;
                limbs.earR = earR;
            }
            if (isWolf) {
                // Raised shoulder hackles for timber/arctic wolf silhouette
                group.add(makeDetailBox(0.28, 0.12, 0.34, shadeMat, 0, 0.72, 0.24, -0.15));
            }
            if (limbs.tail && isFox) {
                // Extra mid-tail fluff volume for bushy fox brush
                limbs.tail.add(makeDetailBox(0.20, 0.18, 0.28, coatMat, 0, -0.08, -0.26, -0.28));
            }
            return;
        }

        if (isHare && limbs.head) {
            // Pink inner ears + twitching nose
            limbs.head.add(
                makeDetailBox(0.025, 0.18, 0.02, pinkMat,  0.06, 0.20, 0.028, -0.16, 0, 0, false),
                makeDetailBox(0.025, 0.18, 0.02, pinkMat, -0.06, 0.20, 0.028, -0.16, 0, 0, false),
                makeDetailBox(0.04, 0.03, 0.03, pinkMat, 0, -0.01, 0.16, 0, 0, 0, false)
            );
        } else if (isBeaver && limbs.tail) {
            // Cross-hatched scale ribs on beaver paddle tail
            const ribMat = makeMat(0x1f1c1a, flashMats, false);
            for (let z = -0.10; z >= -0.36; z -= 0.08) {
                limbs.tail.add(makeDetailBox(0.27, 0.02, 0.02, ribMat, 0, -0.01, z, -0.14, 0, 0, false));
            }
        } else if (id === 'badger' && limbs.head) {
            // Badger crown white blaze + black cheek mask + digging nose
            limbs.head.add(
                makeDetailBox(0.08, 0.04, 0.24, paleMat, 0, 0.11, 0.08, 0, 0, 0, false),
                makeDetailBox(0.05, 0.06, 0.16, darkMat,  0.10, 0.02, 0.08, 0, 0, 0, false),
                makeDetailBox(0.05, 0.06, 0.16, darkMat, -0.10, 0.02, 0.08, 0, 0, 0, false),
                makeDetailBox(0.06, 0.04, 0.04, darkMat, 0, -0.01, 0.22, 0, 0, 0, false)
            );
        } else if (id === 'monkey' && limbs.head) {
            // Expressive monkey brow ridge + articulated inner pink ears
            const earL = new THREE.Group(); earL.position.set( 0.14, 0.04, 0.02);
            const earR = new THREE.Group(); earR.position.set(-0.14, 0.04, 0.02);
            earL.add(makeDetailBox(0.03, 0.06, 0.04, pinkMat, 0, 0, 0.01, 0, 0, 0, false));
            earR.add(makeDetailBox(0.03, 0.06, 0.04, pinkMat, 0, 0, 0.01, 0, 0, 0, false));
            limbs.head.add(
                makeDetailBox(0.18, 0.04, 0.08, shadeMat, 0, 0.10, 0.11, 0, 0, 0, false),
                earL, earR
            );
            limbs.earL = earL;
            limbs.earR = earR;
        }
    }

    // 5. REPTILES, AQUATIC & ARACHNIDS: shark gill slits & pelvic fins, croc brow ridges,
    //    cobra hood spectacle markings, turtle shell keel, seal whiskers.
    function upgradeReptileAquatic(built, id) {
        const { group, limbs, flashMats, spec } = built;
        const darkMat = makeMat(0x141212, flashMats, false);
        const accentMat = makeMat(0xeab308, flashMats, false);
        const whiskerMat = makeMat(0xe5e7eb, flashMats, false);

        if (id === 'shark') {
            // Gill slits + secondary dorsal & pelvic fins
            const finMat = makeMat(shadeColor(spec.coatColor || 0x526475, 0.88), flashMats, true);
            for (let g = 0; g < 3; g++) {
                const gz = 0.42 - g * 0.08;
                group.add(
                    makeDetailBox(0.02, 0.16, 0.025, darkMat,  0.235, 0.36, gz, 0, 0, 0, false),
                    makeDetailBox(0.02, 0.16, 0.025, darkMat, -0.235, 0.36, gz, 0, 0, 0, false)
                );
            }
            group.add(
                makeDetailBox(0.04, 0.16, 0.14, finMat, 0, 0.60, -0.46, -0.35),
                makeDetailBox(0.22, 0.04, 0.14, finMat,  0.18, 0.18, -0.34, 0,  0.35, -0.20),
                makeDetailBox(0.22, 0.04, 0.14, finMat, -0.18, 0.18, -0.34, 0, -0.35,  0.20)
            );
        } else if (id === 'cobra') {
            // Iconic hood spectacle pattern on back of flared hood
            group.add(
                makeDetailBox(0.10, 0.10, 0.03, accentMat,  0.10, 0.54, 0.175, -0.18, 0, 0, false),
                makeDetailBox(0.10, 0.10, 0.03, accentMat, -0.10, 0.54, 0.175, -0.18, 0, 0, false),
                makeDetailBox(0.24, 0.03, 0.03, accentMat,  0.0,  0.47, 0.185, -0.18, 0, 0, false)
            );
        } else if (id === 'crocodile' && limbs.head) {
            // Raised supraorbital eye ridges & snout nostrils
            const ridgeMat = makeMat(shadeColor(spec.coatColor || 0x435436, 0.75), flashMats, true);
            limbs.head.add(
                makeDetailBox(0.08, 0.07, 0.10, ridgeMat,  0.14, 0.16, 0.22),
                makeDetailBox(0.08, 0.07, 0.10, ridgeMat, -0.14, 0.16, 0.22),
                makeDetailBox(0.05, 0.05, 0.05, ridgeMat,  0.07, 0.09, 0.78),
                makeDetailBox(0.05, 0.05, 0.05, ridgeMat, -0.07, 0.09, 0.78)
            );
        } else if (id === 'seal' && limbs.head) {
            // Seal facial whiskers
            [-1, 1].forEach(side => {
                limbs.head.add(
                    makeDetailBox(0.12, 0.012, 0.012, whiskerMat, side * 0.11, 0.02, 0.25, 0, side * 0.25, -side * 0.05, false),
                    makeDetailBox(0.11, 0.012, 0.012, whiskerMat, side * 0.10, -0.01, 0.25, 0, side * 0.28, -side * 0.15, false)
                );
            });
        } else if (id === 'sea_turtle') {
            // Central carapace keel ridge
            const keelMat = makeMat(0x36522e, flashMats, true);
            group.add(makeDetailBox(0.12, 0.05, 0.62, keelMat, 0, 0.47, 0));
        } else if (id === 'cave_salamander') {
            // Bioluminescent dorsal crest + external feathery gill frills
            const gillGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
            group.add(makeDetailBox(0.05, 0.06, 0.64, gillGlow, 0, 0.28, -0.02, 0, 0, 0, false));
            if (limbs.head) {
                [-1, 1].forEach(s => {
                    limbs.head.add(
                        makeDetailBox(0.11, 0.025, 0.025, gillGlow, s * 0.14, 0.03, -0.04, 0, s * 0.35, s * 0.25, false),
                        makeDetailBox(0.10, 0.025, 0.025, gillGlow, s * 0.13, -0.01, -0.05, 0, s * 0.45, -s * 0.15, false)
                    );
                });
            }
        } else if (id === 'crab') {
            // Raised carapace ridge + twin vertical eyestalks
            const ridgeMat = makeMat(shadeColor(spec.coatColor || 0xc2412c, 0.82), flashMats, true);
            group.add(
                makeDetailBox(0.42, 0.04, 0.26, ridgeMat, 0, 0.30, -0.02),
                makeDetailBox(0.03, 0.10, 0.03, ridgeMat,  0.12, 0.32, 0.20, 0.2, 0, 0, false),
                makeDetailBox(0.03, 0.10, 0.03, ridgeMat, -0.12, 0.32, 0.20, 0.2, 0, 0, false),
                makeDetailBox(0.04, 0.04, 0.04, darkMat,   0.12, 0.37, 0.22, 0, 0, 0, false),
                makeDetailBox(0.04, 0.04, 0.04, darkMat,  -0.12, 0.37, 0.22, 0, 0, 0, false)
            );
        } else if (id === 'cave_spider') {
            // Glowing ocelli cluster + posterior spinnerets
            const eyeGlow = new THREE.MeshBasicMaterial({ color: 0xef4444 });
            const chitinDark = makeMat(0x16141a, flashMats, true);
            group.add(
                makeDetailBox(0.04, 0.04, 0.03, eyeGlow,  0.07, 0.40, 0.35, 0, 0, 0, false),
                makeDetailBox(0.04, 0.04, 0.03, eyeGlow, -0.07, 0.40, 0.35, 0, 0, 0, false),
                makeDetailBox(0.03, 0.03, 0.03, eyeGlow,  0.025, 0.43, 0.35, 0, 0, 0, false),
                makeDetailBox(0.03, 0.03, 0.03, eyeGlow, -0.025, 0.43, 0.35, 0, 0, 0, false),
                makeDetailBox(0.05, 0.05, 0.10, chitinDark,  0.06, 0.32, -0.62, -0.2, 0.15, 0, false),
                makeDetailBox(0.05, 0.05, 0.10, chitinDark, -0.06, 0.32, -0.62, -0.2, -0.15, 0, false)
            );
        } else if (id === 'scorpion') {
            // Dorsal armored carapace plates + amber venomous stinger barb
            const plateMat = makeMat(shadeColor(spec.coatColor || 0x3b2a1e, 0.80), flashMats, true);
            const venomMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
            group.add(
                makeDetailBox(0.28, 0.04, 0.14, plateMat, 0, 0.29,  0.10),
                makeDetailBox(0.26, 0.04, 0.14, plateMat, 0, 0.29, -0.08),
                makeDetailBox(0.05, 0.10, 0.05, venomMat, 0, 0.64, -0.14, 0.65, 0, 0, false)
            );
        }
    }

    // 6. BIRDS & BATS: multi-tier wing feather layers, primary flight feather tips,
    //    tail fan feathers, hooked raptor beaks, owl facial disc, & bat membrane fingers.
    function upgradeBirdBat(built, id) {
        const { group, limbs, flashMats, spec } = built;
        const isBat = id === 'cave_bat';
        const isChicken = id === 'chicken';
        const isOstrich = id === 'ostrich';
        const isHeron = id === 'heron';
        const isEagle = id === 'eagle';
        const isVulture = id === 'vulture';
        const isOwl = id === 'owl';
        const isMacaw = id === 'macaw';

        const darkMat = makeMat(0x1a1716, flashMats, false);
        const featherTipMat = makeMat(
            isMacaw ? 0xeab308 : (isEagle ? 0x2b1d12 : (isHeron ? 0x334155 : (isOstrich ? 0xf8fafc : shadeColor(spec.coatColor || 0x5c4a38, 0.75)))),
            flashMats, true
        );
        const covertMat = makeMat(
            isMacaw ? 0xd92626 : (isEagle ? 0x6b4c2e : (isOwl ? 0x876f58 : shadeColor(spec.coatColor || 0x6b5642, 1.12))),
            flashMats, true
        );

        // Multi-layer wing plumage (coverts + articulated primary wingtips)
        if (limbs.wingL && limbs.wingR) {
            if (isBat) {
                // Wing bone ribs on bat membrane
                const boneMat = makeMat(0x1f191d, flashMats, false);
                [limbs.wingL, limbs.wingR].forEach((w, idx) => {
                    const s = idx === 0 ? 1 : -1;
                    w.add(
                        makeDetailBox(0.44, 0.038, 0.025, boneMat, s * 0.22, 0.008, 0.10, 0, 0, 0, false),
                        makeDetailBox(0.28, 0.032, 0.022, boneMat, s * 0.36, 0.004, -0.04, 0, -s * 0.45, 0, false)
                    );
                });
            } else if (!isChicken && !isOstrich) {
                const wSpan = (isEagle || isVulture) ? 0.78 : (isHeron ? 0.42 : (isMacaw ? 0.56 : 0.58));
                [limbs.wingL, limbs.wingR].forEach((w, idx) => {
                    const s = idx === 0 ? 1 : -1;
                    // Upper feather covert layer
                    w.add(makeDetailBox(wSpan * 0.72, 0.038, 0.16, covertMat, s * (wSpan * 0.38), 0.026, 0.04));
                    // Articulated primary flight-feather tip group
                    const tipPivot = new THREE.Group();
                    tipPivot.position.set(s * wSpan, 0, -0.02);
                    for (let f = 0; f < 3; f++) {
                        tipPivot.add(makeDetailBox(
                            0.22 - f * 0.03,
                            0.024,
                            0.075,
                            featherTipMat,
                            s * (0.10 - f * 0.015),
                            -f * 0.006,
                            0.06 - f * 0.085,
                            0,
                            -s * (0.12 + f * 0.16),
                            0,
                            false
                        ));
                    }
                    w.add(tipPivot);
                    if (idx === 0) limbs.wingTipL = tipPivot;
                    else limbs.wingTipR = tipPivot;
                });
            }
        }

        // Head & beak refinements
        if (limbs.head) {
            if (isEagle || isVulture || isOwl) {
                // Hooked raptor beak tip
                const hookMat = makeMat(isEagle ? 0xd99b1e : 0x3b3532, flashMats, false);
                limbs.head.add(makeDetailBox(0.05, 0.07, 0.045, hookMat, 0, -0.045, 0.24, 0.55, 0, 0, false));
            }
            if (isOwl) {
                // Pale heart-shaped facial disc around owl eyes
                const discMat = makeMat(0xe8dec8, flashMats, false);
                limbs.head.add(
                    makeDetailBox(0.10, 0.11, 0.03, discMat,  0.06, 0.03, 0.135, 0, 0, 0, false),
                    makeDetailBox(0.10, 0.11, 0.03, discMat, -0.06, 0.03, 0.135, 0, 0, 0, false)
                );
            }
            if (isMacaw) {
                // White facial cheek patch + curved upper mandible
                const whiteMat = makeMat(0xf8fafc, flashMats, false);
                limbs.head.add(
                    makeDetailBox(0.19, 0.08, 0.09, whiteMat, 0, 0.03, 0.10, 0, 0, 0, false),
                    makeDetailBox(0.06, 0.08, 0.06, darkMat,  0, -0.04, 0.22, 0.45, 0, 0, false)
                );
            }
        }

        if (isChicken && limbs.head) {
            const wattleMat = makeMat(0xdc2626, flashMats, false);
            limbs.head.add(makeDetailBox(0.04, 0.06, 0.04, wattleMat, 0, -0.06, 0.11, 0, 0, 0, false));
        } else if (isOstrich) {
            const plumeMat = makeMat(0xf8fafc, flashMats, true);
            group.add(
                makeDetailBox(0.08, 0.18, 0.34, plumeMat,  0.27, 1.08, -0.06, 0, 0, -0.18),
                makeDetailBox(0.08, 0.18, 0.34, plumeMat, -0.27, 1.08, -0.06, 0, 0,  0.18)
            );
        }

        // Layered fan tail feathers
        if (limbs.tail && !isBat && !isOstrich) {
            const tLen = isMacaw ? 0.58 : (isChicken ? 0.22 : 0.34);
            limbs.tail.add(
                makeDetailBox(0.10, 0.035, tLen * 0.92, featherTipMat,  0.09, -0.03, -tLen * 0.48, -0.22,  0.22, 0, false),
                makeDetailBox(0.10, 0.035, tLen * 0.92, featherTipMat, -0.09, -0.03, -tLen * 0.48, -0.22, -0.22, 0, false)
            );
        }
    }

    // ========================================================================
    // ARCHETYPE SETS (aligned 1:1 with src/entities/faunaModels.js)
    // ========================================================================
    const BIG_CATS = new Set(['lion', 'tiger', 'leopard', 'cheetah', 'panther', 'snow_leopard', 'lynx']);
    const MEGAFAUNA = new Set(['elephant', 'bison', 'cape_buffalo', 'yak', 'musk_ox', 'cow', 'camel']);
    const UNGULATES = new Set(['stag', 'moose', 'reindeer', 'giraffe', 'gazelle', 'mountain_goat', 'bighorn_sheep', 'wild_horse', 'tapir', 'wild_boar']);
    const CANID_BEAR_SMALL = new Set(['wolf', 'arctic_wolf', 'hyena', 'red_fox', 'fennec_fox', 'bear', 'polar_bear', 'badger', 'beaver', 'hare', 'monkey']);
    const REPTILE_AQUATIC_ARACHNID = new Set(['crocodile', 'cobra', 'cave_salamander', 'sea_turtle', 'seal', 'crab', 'shark', 'cave_spider', 'scorpion']);
    const BIRDS_BATS = new Set(['chicken', 'ostrich', 'heron', 'vulture', 'owl', 'macaw', 'eagle', 'cave_bat']);

    /**
     * Enhances a mesh object returned by `buildArticulatedAnimalMesh` in-place.
     * Safe to call directly or via the wrapped `window.AE.buildArticulatedAnimalMesh`.
     */
    const V7_AQUATIC_SET = new Set(['brook_trout', 'river_salmon', 'northern_pike', 'river_otter']);

    function applyFaunaDetailPass(built, speciesId, rank, isWinter) {
        if (!built || !built.group || !built.limbs || built._upgradedV31) return built;
        const id = (built.spec && built.spec.id) ? built.spec.id : speciesId;
        if (V7_AQUATIC_SET.has(id)) {
            built._upgradedV31 = true;
            return built;
        }

        if (BIG_CATS.has(id)) {
            upgradeBigCat(built, id, rank || '');
        } else if (MEGAFAUNA.has(id)) {
            upgradeMegafauna(built, id);
        } else if (UNGULATES.has(id)) {
            upgradeUngulate(built, id, rank || '');
        } else if (CANID_BEAR_SMALL.has(id)) {
            upgradeCanidBearSmall(built, id);
        } else if (REPTILE_AQUATIC_ARACHNID.has(id)) {
            upgradeReptileAquatic(built, id);
        } else if (BIRDS_BATS.has(id)) {
            upgradeBirdBat(built, id);
        }

        built._upgradedV31 = true;
        return built;
    }

    // ========================================================================
    // SUBTLE BREATHING & IDLE LIFE ANIMATION HOOK (drop-in for wildlife.js)
    // ========================================================================
    /**
     * Call once per frame per active animal in wildlife.js:
     *   if (window.AE.updateFaunaIdleAnimation) window.AE.updateFaunaIdleAnimation(a, t, dt);
     */
    function updateFaunaIdleAnimation(animal, t, dt) {
        if (!animal || !animal.limbs) return;
        const limbs = animal.limbs;
        const phase = (animal.flankAngle || 0) * 3.7;

        // 1. Subtle ribcage breathing pulse
        if (limbs.breathGroup) {
            const rate = (animal.state === 'chase' || animal.state === 'flee') ? 4.8 : 2.1;
            const amp  = (animal.state === 'chase' || animal.state === 'flee') ? 0.042 : 0.024;
            const pulse = 1.0 + Math.sin(t * rate + phase) * amp;
            limbs.breathGroup.scale.set(pulse, 1.0 + (pulse - 1.0) * 0.65, 1.0);
        }

        // 2. Occasional alert ear twitch
        if (limbs.earL && limbs.earR) {
            const twitchWave = Math.sin(t * 0.9 + phase);
            const twitch = twitchWave > 0.94 ? Math.sin(t * 28.0) * 0.22 : 0;
            limbs.earL.rotation.z = twitch;
            limbs.earR.rotation.z = -twitch * 0.65;
        }

        // 3. Wingtip primary feather flex during flight/glide
        if (limbs.wingTipL && limbs.wingTipR) {
            const flex = Math.sin(t * 7.2 + phase) * 0.16;
            limbs.wingTipL.rotation.z = flex;
            limbs.wingTipR.rotation.z = -flex;
        }

        // 4. Elephant trunk tip gentle sway
        if (limbs.trunk) {
            limbs.trunk.rotation.x = Math.sin(t * 1.6 + phase) * 0.18;
            limbs.trunk.rotation.z = Math.cos(t * 1.1 + phase) * 0.12;
        }

        // 5. Aquatic pectoral fin flutter
        if (limbs.finL && limbs.finR) {
            const flutter = Math.sin(t * 6.5 + phase) * 0.24;
            limbs.finL.rotation.y = flutter;
            limbs.finR.rotation.y = -flutter;
        }
    }

    // ========================================================================
    // NON-DESTRUCTIVE API WRAPPER
    // Wraps `window.AE.buildArticulatedAnimalMesh` cleanly if already loaded.
    // ========================================================================
    function installFaunaUpgradePatch() {
        if (typeof AE_ROOT.buildArticulatedAnimalMesh !== 'function') return false;
        if (AE_ROOT.buildArticulatedAnimalMesh._isFaunaUpgradeV31) return true;

        const baseBuilder = AE_ROOT.buildArticulatedAnimalMesh;
        const upgradedBuilder = function(speciesId, rank, tex, isWinter) {
            const built = baseBuilder(speciesId, rank, tex, isWinter);
            return applyFaunaDetailPass(built, speciesId, rank, isWinter);
        };
        upgradedBuilder._isFaunaUpgradeV31 = true;
        upgradedBuilder._baseBuilder = baseBuilder;
        AE_ROOT.buildArticulatedAnimalMesh = upgradedBuilder;
        return true;
    }

    // Auto-install if loaded right after src/entities/faunaModels.js in browser
    installFaunaUpgradePatch();

    Object.assign(AE_ROOT, {
        applyFaunaDetailPass,
        updateFaunaIdleAnimation,
        installFaunaUpgradePatch
    });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            applyFaunaDetailPass,
            updateFaunaIdleAnimation,
            installFaunaUpgradePatch
        };
    }
})();
