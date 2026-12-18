// Module: src/engine/particles.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD — Zero-Allocation Pooled Particle System & Upgraded Weather FX
// Block-Occluded Diagonal Rain, Surface Impact Ripples, Fluttering Snowflakes
// & Desert Sandstorm Grit (Zero Rain Inside Caves or Through Solid Roofs!)
// ============================================================================

const MAX_POOL = 320;
const MAX_RIPPLES = 180;

// Fast O(1) cached surface heightmap per 16x16 chunk for rain/snow occlusion & ripple impacts
function getRainSurfaceInfo(world, wx, wz) {
    if (!world || !world.chunks) return null;
    const CHUNK_SIZE = window.AE.CHUNK_SIZE || 16;
    const CHUNK_HEIGHT = window.AE.CHUNK_HEIGHT || 128;
    const ix = Math.floor(wx);
    const iz = Math.floor(wz);
    const cx = Math.floor(ix / CHUNK_SIZE);
    const cz = Math.floor(iz / CHUNK_SIZE);
    const ch = world.chunks.get(`${cx},${cz}`);
    if (!ch || !ch.voxels) return null;

    if (!ch._rainTopY) {
        const topY = new Float32Array(CHUNK_SIZE * CHUNK_SIZE);
        const isW  = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
        const vox = ch.voxels;
        const isSolid = window.AE.isSolidBlock;
        const isLiquid = window.AE.isLiquidBlock;
        const vIdx = window.AE.voxelIdx;
        if (isSolid && isLiquid && vIdx) {
            for (let lz = 0; lz < CHUNK_SIZE; lz++) {
                for (let lx = 0; lx < CHUNK_SIZE; lx++) {
                    let hitY = -10;
                    let water = 0;
                    for (let y = CHUNK_HEIGHT - 1; y >= 0; y--) {
                        const id = vox[vIdx(lx, y, lz)];
                        if (id === 0) continue;
                        if (isLiquid(id)) {
                            hitY = y + 0.88;
                            water = 1;
                            break;
                        }
                        if (isSolid(id)) {
                            hitY = y + 1.0;
                            water = 0;
                            break;
                        }
                    }
                    const ci = (lz << 4) | lx;
                    topY[ci] = hitY;
                    isW[ci] = water;
                }
            }
        }
        ch._rainTopY = topY;
        ch._rainIsWater = isW;
    }

    const lx = ix - cx * CHUNK_SIZE;
    const lz = iz - cz * CHUNK_SIZE;
    const ci = (lz << 4) | lx;
    return { y: ch._rainTopY[ci], isWater: ch._rainIsWater[ci] === 1 };
}

function createParticleSystem(scene) {
    const boxGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const inst = new THREE.InstancedMesh(boxGeo, mat, MAX_POOL);
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst.frustumCulled = false;

    const dummy = new THREE.Object3D();
    const colorTmp = new THREE.Color();
    const pool = [];
    for (let i = 0; i < MAX_POOL; i++) {
        pool.push({
            active: false,
            pos: new THREE.Vector3(),
            vel: new THREE.Vector3(),
            gravity: 6.5,
            life: 0,
            maxLife: 0.6,
            size: 1
        });
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        inst.setColorAt(i, colorTmp.setHex(0xffffff));
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    scene.add(inst);

    // Pooled Expanding Rain Impact Ripples (AdditiveBlending + per-instance color fade = silky smooth fadeout!)
    const rippleGeo = new THREE.RingGeometry(0.085, 0.135, 16);
    rippleGeo.rotateX(-Math.PI / 2);
    const rippleMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
    });
    const rippleInst = new THREE.InstancedMesh(rippleGeo, rippleMat, MAX_RIPPLES);
    rippleInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    rippleInst.frustumCulled = false;
    const ripples = [];
    for (let i = 0; i < MAX_RIPPLES; i++) {
        ripples.push({
            active: false,
            x: 0, y: 0, z: 0,
            age: 0,
            maxAge: 0.4,
            maxScale: 1.8,
            isWater: false
        });
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        rippleInst.setMatrixAt(i, dummy.matrix);
        rippleInst.setColorAt(i, colorTmp.setHex(0x000000));
    }
    rippleInst.instanceMatrix.needsUpdate = true;
    if (rippleInst.instanceColor) rippleInst.instanceColor.needsUpdate = true;
    scene.add(rippleInst);
    let rippleCursor = 0;

    function spawnRainRipple(x, y, z, isWater) {
        const idx = rippleCursor;
        rippleCursor = (rippleCursor + 1) % MAX_RIPPLES;
        const r = ripples[idx];
        r.active = true;
        r.x = x;
        r.y = y + 0.025;
        r.z = z;
        r.age = 0;
        r.isWater = isWater;
        r.maxAge = isWater ? (0.42 + Math.random() * 0.20) : (0.20 + Math.random() * 0.12);
        r.maxScale = isWater ? (2.3 + Math.random() * 1.2) : (0.95 + Math.random() * 0.55);
    }

    // 1. Diagonal Wind-Angled Rain / Sandstorm Streaks (LineSegments = 2 verts per drop!)
    const streakCount = 1400;
    const streakData = new Float32Array(streakCount * 3);
    const streakVerts = new Float32Array(streakCount * 6);
    for (let i = 0; i < streakCount; i++) {
        streakData[i * 3]     = (Math.random() - 0.5) * 60;
        streakData[i * 3 + 1] = Math.random() * 24;
        streakData[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const streakGeo = new THREE.BufferGeometry();
    streakGeo.setAttribute('position', new THREE.BufferAttribute(streakVerts, 3));
    const streakMat = new THREE.LineBasicMaterial({ color: 0x9ec5e0, transparent: true, opacity: 0 });
    const streakMesh = new THREE.LineSegments(streakGeo, streakMat);
    streakMesh.frustumCulled = false;
    scene.add(streakMesh);

    // 2. Fluttering Snowflakes (Points)
    const snowCount = 1400;
    const snowGeo = new THREE.BufferGeometry();
    const snowPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
        snowPos[i * 3]     = (Math.random() - 0.5) * 64;
        snowPos[i * 3 + 1] = Math.random() * 24;
        snowPos[i * 3 + 2] = (Math.random() - 0.5) * 64;
    }
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    let snowSpriteTex = null;
    if (typeof document !== 'undefined' && document.createElement) {
        const sc = document.createElement('canvas');
        sc.width = 32; sc.height = 32;
        const sctx = sc.getContext('2d');
        if (sctx && sctx.createRadialGradient) {
            const g = sctx.createRadialGradient(16, 16, 2, 16, 16, 15);
            g.addColorStop(0, 'rgba(255,255,255,1)');
            g.addColorStop(0.55, 'rgba(235,245,255,0.85)');
            g.addColorStop(1, 'rgba(220,238,255,0)');
            sctx.fillStyle = g;
            sctx.fillRect(0, 0, 32, 32);
            snowSpriteTex = new THREE.CanvasTexture(sc);
        }
    }
    const snowMat = new THREE.PointsMaterial({ color: 0xeef5fc, map: snowSpriteTex, alphaTest: 0.05, size: 0.26, transparent: true, opacity: 0, depthWrite: false });
    const snowMesh = new THREE.Points(snowGeo, snowMat);
    snowMesh.frustumCulled = false;
    scene.add(snowMesh);

    let cursor = 0;
    let timeAccum = 0;

    return {
        spawnBurst(origin, colorHex, count = 6, opts = {}) {
            const grav = opts.gravity !== undefined ? opts.gravity : 6.5;
            const spread = opts.spread !== undefined ? opts.spread : 2.3;
            const upVel = opts.upVel !== undefined ? opts.upVel : 2.0;
            const lifeBase = opts.life !== undefined ? opts.life : 0.55;
            const size = opts.size !== undefined ? opts.size : 1.0;

            colorTmp.setHex(colorHex);
            for (let n = 0; n < count; n++) {
                const p = pool[cursor];
                const idx = cursor;
                cursor = (cursor + 1) % MAX_POOL;

                p.active = true;
                p.isLeaf = false;
                p.pos.set(
                    origin.x + (Math.random() - 0.5) * 0.4,
                    origin.y + 0.3,
                    origin.z + (Math.random() - 0.5) * 0.4
                );
                p.vel.set(
                    (Math.random() - 0.5) * spread,
                    upVel + Math.random() * 1.8,
                    (Math.random() - 0.5) * spread
                );
                p.gravity = grav;
                p.life = lifeBase + Math.random() * 0.25;
                p.maxLife = p.life;
                p.size = size;
                inst.setColorAt(idx, colorTmp);
            }
            if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        },

        spawnFallingLeaf(origin, colorHex = 0x4d7c32) {
            const p = pool[cursor];
            cursor = (cursor + 1) % MAX_POOL;
            p.active = true;
            p.isLeaf = true;
            p.phase = Math.random() * Math.PI * 2;
            p.pos.copy(origin);
            p.vel.set((Math.random() - 0.5) * 0.6, -(0.65 + Math.random() * 0.45), (Math.random() - 0.5) * 0.6);
            p.life = 3.2 + Math.random() * 2.0;
            p.maxLife = p.life;
            p.gravity = 0.0;
            p.size = 1.35 + Math.random() * 0.45;
            const leafCol = new THREE.Color(colorHex);
            inst.setColorAt(cursor === 0 ? MAX_POOL - 1 : cursor - 1, leafCol);
            if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        },

        spawnAmbientMote(origin, colorHex, upward = 0.6, life = 1.6, size = 0.85) {
            const idx = cursor;
            cursor = (cursor + 1) % MAX_POOL;
            const p = pool[idx];
            p.active = true;
            p.isLeaf = false;
            p.pos.copy(origin);
            p.vel.set((Math.random() - 0.5) * 0.45, upward + Math.random() * 0.4, (Math.random() - 0.5) * 0.45);
            p.gravity = -0.05;
            p.life = life;
            p.maxLife = life;
            p.size = size;
            inst.setColorAt(idx, colorTmp.setHex(colorHex));
            if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        },

        spawnRainRipple,

        update(dt, world, playerPos, engine) {
            timeAccum += dt;
            const windX = Math.cos(world.windAngle || 0) * ((world.windSpeed || 6) * 0.22);
            const windZ = Math.sin(world.windAngle || 0) * ((world.windSpeed || 6) * 0.22);
            let dirty = false;
            for (let i = 0; i < MAX_POOL; i++) {
                const p = pool[i];
                if (!p.active) continue;
                dirty = true;
                p.life -= dt;
                if (p.life <= 0) {
                    p.active = false;
                    dummy.scale.setScalar(0);
                    dummy.updateMatrix();
                    inst.setMatrixAt(i, dummy.matrix);
                    continue;
                }
                if (p.isLeaf) {
                    p.phase = (p.phase || 0) + dt * 3.0;
                    p.pos.x += (p.vel.x + Math.sin(p.phase) * 0.55 + windX * 0.35) * dt;
                    p.pos.y += p.vel.y * dt;
                    p.pos.z += (p.vel.z + Math.cos(p.phase * 0.85) * 0.45 + windZ * 0.35) * dt;
                    dummy.rotation.set(p.phase * 0.6, p.phase * 0.9, p.phase * 0.5);
                } else {
                    p.vel.y -= p.gravity * dt;
                    p.pos.addScaledVector(p.vel, dt);
                    dummy.rotation.set(0, 0, 0);
                }
                const t = p.life / p.maxLife;
                dummy.position.copy(p.pos);
                dummy.scale.setScalar(Math.max(0.01, t * p.size));
                dummy.updateMatrix();
                inst.setMatrixAt(i, dummy.matrix);
            }
            if (dirty) inst.instanceMatrix.needsUpdate = true;

            // Update expanding rain impact ripples
            let rippleDirty = false;
            for (let i = 0; i < MAX_RIPPLES; i++) {
                const r = ripples[i];
                if (!r.active) continue;
                rippleDirty = true;
                r.age += dt;
                if (r.age >= r.maxAge) {
                    r.active = false;
                    dummy.scale.setScalar(0);
                    dummy.updateMatrix();
                    rippleInst.setMatrixAt(i, dummy.matrix);
                    rippleInst.setColorAt(i, colorTmp.setRGB(0, 0, 0));
                    continue;
                }
                const prog = r.age / r.maxAge;
                const ease = 1.0 - (1.0 - prog) * (1.0 - prog);
                const fade = Math.pow(1.0 - prog, 1.45);
                const sc = 0.22 + ease * r.maxScale;
                dummy.position.set(r.x, r.y, r.z);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(sc, 1.0, sc);
                dummy.updateMatrix();
                rippleInst.setMatrixAt(i, dummy.matrix);
                if (r.isWater) {
                    colorTmp.setRGB(0.62 * fade, 0.80 * fade, 0.94 * fade);
                } else {
                    colorTmp.setRGB(0.42 * fade, 0.54 * fade, 0.66 * fade);
                }
                rippleInst.setColorAt(i, colorTmp);
            }
            if (rippleDirty) {
                rippleInst.instanceMatrix.needsUpdate = true;
                if (rippleInst.instanceColor) rippleInst.instanceColor.needsUpdate = true;
            }

            const mode = world.localWeatherMode || 'clear';

            // Keep rain/snow rendering outdoors even when viewing from inside a cave mouth
            // (each drop stops strictly at the highest solid/water block so nothing falls inside caves!)
            const wantStreaks = (mode === 'rain' || mode === 'sandstorm' || mode === 'dust');
            const wantSnow = (mode === 'snow');

            if (!wantStreaks) {
                streakMat.opacity = Math.max(0, streakMat.opacity - dt * 1.4);
                streakMesh.visible = streakMat.opacity > 0.005;
            } else {
                streakMesh.visible = true;
                const isSand = (mode === 'sandstorm' || mode === 'dust');
                streakMat.color.setHex(isSand ? 0xc9ae82 : 0xa3c4dc);
                const pInt = world.precipIntensity !== undefined ? Math.max(0.05, world.precipIntensity) : 1.0;
                const targetOp = (mode === 'dust' ? 0.30 : (isSand ? 0.58 : 0.48)) * (0.25 + 0.75 * pInt);
                streakMat.opacity += (targetOp - streakMat.opacity) * Math.min(1, dt * 3.0);

                const fallSpd = isSand ? 3.2 : 21.5;
                const sWindX = isSand ? windX * 3.2 : windX * 0.85;
                const sWindZ = isSand ? windZ * 3.2 : windZ * 0.85;
                const tailX = sWindX * (isSand ? 0.14 : 0.045);
                const tailY = isSand ? 0.12 : 0.95;
                const tailZ = sWindZ * (isSand ? 0.14 : 0.045);

                const isIso = Boolean(engine && engine.camState && engine.camState.mode === 'iso');
                const focus = (isIso && engine.camState.targetFocus) ? engine.camState.targetFocus : playerPos;
                let halfSpan = 34;
                let isoTailScale = 1.0;
                if (isIso && engine.isoCamera) {
                    const hw = Math.abs(engine.isoCamera.right - engine.isoCamera.left) * 0.5;
                    const hh = Math.abs(engine.isoCamera.top - engine.isoCamera.bottom) * 0.5;
                    const pitchSin = Math.sin(Math.atan(engine.camState.pitch || 0.8));
                    halfSpan = Math.max(58, Math.hypot(hw, hh / Math.max(0.45, pitchSin)) * 1.18);
                    isoTailScale = Math.min(1.9, Math.max(1.0, 1.0 / (engine.camState.zoom || 1.0)));
                }
                const span = halfSpan * 2;
                const baseY = focus.y - (isIso ? 18 : 4);
                const topY = focus.y + (isIso ? 36 : 22);
                const activeDrops = isIso ? streakCount : Math.min(streakCount, 760);
                streakGeo.setDrawRange(0, activeDrops * 2);
                const vArr = streakGeo.attributes.position.array;
                const tX = tailX * isoTailScale, tY = tailY * isoTailScale, tZ = tailZ * isoTailScale;
                const rippleRadiusSq = isIso ? (34 * 34) : (26 * 26);

                for (let i = 0; i < activeDrops; i++) {
                    const i3 = i * 3;
                    let px = streakData[i3] + sWindX * dt;
                    let py = streakData[i3 + 1] - fallSpd * dt;
                    let pz = streakData[i3 + 2] + sWindZ * dt;

                    const surf = getRainSurfaceInfo(world, px, pz);
                    const hitY = surf ? surf.y : baseY;

                    // Stop rain cleanly at solid/water surfaces (never falls through roofs or into caves!)
                    if (py <= hitY || py < baseY || Math.abs(px - focus.x) > halfSpan || Math.abs(pz - focus.z) > halfSpan) {
                        // Spawn surface impact ripple right where rain hits!
                        if (!isSand && surf && py <= hitY && Math.abs(px - focus.x) <= halfSpan && Math.abs(pz - focus.z) <= halfSpan) {
                            const dx = px - focus.x;
                            const dz = pz - focus.z;
                            const dSq = dx * dx + dz * dz;
                            if (dSq < rippleRadiusSq && Math.random() < (surf.isWater ? 0.55 : 0.18)) {
                                spawnRainRipple(px, hitY, pz, surf.isWater);
                            }
                        }
                        px = focus.x + (Math.random() - 0.5) * span;
                        pz = focus.z + (Math.random() - 0.5) * span;
                        const newSurf = getRainSurfaceInfo(world, px, pz);
                        const minSpawnY = Math.max(baseY, newSurf ? newSurf.y + 1.2 : baseY);
                        const maxSpawnY = Math.max(minSpawnY + 8, topY);
                        py = minSpawnY + Math.random() * (maxSpawnY - minSpawnY);
                    }
                    streakData[i3] = px;
                    streakData[i3 + 1] = py;
                    streakData[i3 + 2] = pz;

                    const v6 = i * 6;
                    vArr[v6]     = px;
                    vArr[v6 + 1] = py;
                    vArr[v6 + 2] = pz;
                    vArr[v6 + 3] = px - tX;
                    vArr[v6 + 4] = py + tY;
                    vArr[v6 + 5] = pz - tZ;
                }
                streakGeo.attributes.position.needsUpdate = true;
            }

            if (!wantSnow) {
                snowMat.opacity = Math.max(0, snowMat.opacity - dt * 1.2);
                snowMesh.visible = snowMat.opacity > 0.005;
            } else {
                snowMesh.visible = true;
                snowMat.opacity = Math.min(0.78, snowMat.opacity + dt * 0.55);
                const isIso = Boolean(engine && engine.camState && engine.camState.mode === 'iso');
                const focus = (isIso && engine.camState.targetFocus) ? engine.camState.targetFocus : playerPos;
                const wantAtten = !isIso;
                if (snowMat.sizeAttenuation !== wantAtten) {
                    snowMat.sizeAttenuation = wantAtten;
                    snowMat.needsUpdate = true;
                }
                snowMat.size = isIso ? Math.max(3.4, 4.6 * (engine.camState.zoom || 1.0)) : 0.28;
                let halfSpan = 36;
                if (isIso && engine.isoCamera) {
                    const hw = Math.abs(engine.isoCamera.right - engine.isoCamera.left) * 0.5;
                    const hh = Math.abs(engine.isoCamera.top - engine.isoCamera.bottom) * 0.5;
                    const pitchSin = Math.sin(Math.atan(engine.camState.pitch || 0.8));
                    halfSpan = Math.max(60, Math.hypot(hw, hh / Math.max(0.45, pitchSin)) * 1.18);
                }
                const span = halfSpan * 2;
                const baseY = focus.y - (isIso ? 18 : 4);
                const topY = focus.y + (isIso ? 36 : 22);
                const activeFlakes = isIso ? snowCount : Math.min(snowCount, 850);
                snowGeo.setDrawRange(0, activeFlakes);
                const posAttr = snowGeo.attributes.position;
                const sArr = posAttr.array;
                for (let i = 0; i < activeFlakes; i++) {
                    const j = i * 3;
                    const flutter = Math.sin(timeAccum * 2.2 + i * 0.7) * 0.8;
                    let px = sArr[j] + (windX * 0.75 + flutter) * dt;
                    let py = sArr[j + 1] - 3.6 * dt;
                    let pz = sArr[j + 2] + (windZ * 0.75 + Math.cos(timeAccum * 1.9 + i) * 0.6) * dt;

                    const surf = getRainSurfaceInfo(world, px, pz);
                    const hitY = surf ? surf.y : baseY;

                    if (py <= hitY || py < baseY || Math.abs(px - focus.x) > halfSpan || Math.abs(pz - focus.z) > halfSpan) {
                        px = focus.x + (Math.random() - 0.5) * span;
                        pz = focus.z + (Math.random() - 0.5) * span;
                        const newSurf = getRainSurfaceInfo(world, px, pz);
                        const minSpawnY = Math.max(baseY, newSurf ? newSurf.y + 1.0 : baseY);
                        const maxSpawnY = Math.max(minSpawnY + 8, topY);
                        py = minSpawnY + Math.random() * (maxSpawnY - minSpawnY);
                    }
                    sArr[j] = px; sArr[j + 1] = py; sArr[j + 2] = pz;
                }
                posAttr.needsUpdate = true;
            }
        }
    };
}

    Object.assign(window.AE, { createParticleSystem });
})();
