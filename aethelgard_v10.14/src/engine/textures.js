// Module: src/engine/textures.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v2.0 — Procedural Surface & Custom Workstation Texture Generator
// Seamless 128×128 wrap-around terrain grain, furrowed bark, lush foliage,
// caustic water ripples, and chiseled ashlar stone!
// ============================================================================

function hash2(x, y, seed = 0) {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
    return n - Math.floor(n);
}

// Seamless periodic 2D value noise (wraps cleanly at period `p`)
function periodicNoise(x, y, p, seed = 0) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);

    const x0 = ((xi % p) + p) % p;
    const x1 = (x0 + 1) % p;
    const y0 = ((yi % p) + p) % p;
    const y1 = (y0 + 1) % p;

    const a = hash2(x0, y0, seed);
    const b = hash2(x1, y0, seed);
    const c = hash2(x0, y1, seed);
    const d = hash2(x1, y1, seed);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function makeCanvasTexture(size, drawFn, nearest = true) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    drawFn(ctx, size);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    if (nearest) {
        tex.magFilter = THREE.NearestFilter;
        tex.minFilter = THREE.NearestMipmapLinearFilter;
    }
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    return tex;
}

    // ========================================================================
    // HAND-PAINTED SURFACES: 32x32 art tile; drawn 1.5 times per block in game, several hues, painted light
    // Values are multipliers on the block colour (mean matched to the old grain).
    // ========================================================================
    function paintSurface(painter, targetMean = 194, N = 32) {
        const px = new Array(N * N).fill(null).map(() => [190, 190, 190]);
        const wrap = v => ((v % N) + N) % N;
        const set = (x, y, c, k = 1) => { px[wrap(y) * N + wrap(x)] = [c[0] * k, c[1] * k, c[2] * k]; };
        painter(set, N, wrap);
        let sum = 0;
        for (const c of px) sum += 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
        const gain = targetMean ? targetMean / (sum / px.length) : 1; // 0 = keep absolute colours
        return makeCanvasTexture(N * 4, ctx => {
            for (let i = 0; i < px.length; i++) {
                const c = px[i].map(v => Math.max(0, Math.min(255, Math.round(v * gain))));
                ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
                ctx.fillRect((i % N) * 4, Math.floor(i / N) * 4, 4, 4);
            }
        });
    }
    const fillBase = (set, N, tones, seed) => {
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const clump = periodicNoise(x / (N / 4), y / (N / 4), 4, seed) * 0.65 + hash2(x, y, seed + 1) * 0.35;
            set(x, y, tones[Math.max(0, Math.min(tones.length - 1, Math.floor((clump - 0.2) / 0.6 * tones.length)))]);
        }
    };
    // Cellular stones: returns nearest-cell info with wrap-around
    const cells = (N, count, seed) => {
        const pts = [];
        for (let i = 0; i < count; i++) pts.push([hash2(i, 1, seed) * N, hash2(i, 2, seed) * N]);
        return (x, y) => {
            let d1 = 1e9, d2 = 1e9, id = 0, dx = 0, dy = 0;
            pts.forEach((p, i) => {
                let ex = x - p[0], ey = y - p[1];
                ex -= Math.round(ex / N) * N; ey -= Math.round(ey / N) * N;
                const d = Math.hypot(ex, ey);
                if (d < d1) { d2 = d1; d1 = d; id = i; dx = ex; dy = ey; } else if (d < d2) d2 = d;
            });
            return { edge: d2 - d1, id, lit: -(dx + dy), d: d1 };
        };
    };

    function paintGrass(set, N) {
        fillBase(set, N, [[132, 170, 118], [158, 196, 128], [180, 210, 134]], 301);
        const blades = [[[120, 158, 108], [196, 226, 138]], [[138, 180, 110], [224, 236, 140]], [[110, 156, 122], [170, 214, 150]], [[156, 150, 100], [222, 204, 128]]];
        for (let i = 0; i < 150 * (N / 32) ** 2; i++) {
            const x = Math.floor(hash2(i, 0, 311) * N), y = Math.floor(hash2(i, 1, 311) * N);
            const r = hash2(i, 2, 311), pal = blades[r > 0.93 ? 3 : Math.floor(r / 0.93 * 3)];
            const len = 2 + Math.floor(hash2(i, 3, 311) * 3), lean = hash2(i, 4, 311) > 0.5 ? 1 : -1;
            set(x + 1, y + 1, [96, 128, 92]);                       // shadow at the root
            for (let k = 0; k < len; k++) set(x + (k >= 2 ? lean : 0), y - k, k >= len - 1 ? pal[1] : pal[0]);
        }
    }
    function paintPebble(set, x, y, rx, ry, tone) {
        for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) {
            const q = (i * i) / (rx * rx + 0.6) + (j * j) / (ry * ry + 0.6);
            if (q > 1) continue;
            const light = -(i / (rx + 1) + j / (ry + 1));
            set(x + i, y + j, tone, light > 0.45 ? 1.22 : (light < -0.45 ? 0.76 : 1));
        }
        for (let i = -rx + 1; i <= rx; i++) set(x + i, y + ry + 1, [112, 90, 72]);  // cast shadow
    }
    function paintSoil(set, N) {
        fillBase(set, N, [[168, 140, 116], [190, 160, 130], [208, 178, 144], [196, 158, 122]], 401);
        for (let i = 0; i < 40 * (N / 32) ** 2; i++) set(hash2(i, 0, 405) * N | 0, hash2(i, 1, 405) * N | 0, [118, 96, 82]);
        for (let i = 0; i < 11 * (N / 32) ** 2; i++) {
            const tones = [[214, 200, 184], [178, 170, 164], [224, 188, 150]];
            paintPebble(set, hash2(i, 0, 411) * N | 0, hash2(i, 1, 411) * N | 0, 1 + (hash2(i, 2, 411) > 0.6), 1, tones[i % 3]);
        }
        for (let i = 0; i < 5 * (N / 32) ** 2; i++) {             // roots and twigs
            let x = hash2(i, 0, 421) * N | 0, y = hash2(i, 1, 421) * N | 0;
            for (let k = 0; k < 6; k++) { set(x, y, [226, 196, 150]); set(x, y + 1, [124, 98, 78]); x++; if (hash2(i, k, 423) > 0.6) y++; }
        }
    }
    function paintSand(set, N) {
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const wave = Math.sin((y + Math.sin(x / N * Math.PI * 4) * 2.2) / N * Math.PI * 8);
            const g = hash2(x, y, 501);
            let c = wave > 0.6 ? [216, 204, 172] : (wave < -0.7 ? [184, 164, 136] : [200, 186, 154]);
            if (g > 0.90) c = [230, 222, 196]; else if (g < 0.09) c = [170, 146, 118];
            set(x, y, c);
        }
        for (let i = 0; i < 7 * (N / 32) ** 2; i++) paintPebble(set, hash2(i, 0, 511) * N | 0, hash2(i, 1, 511) * N | 0, 1, 0, i % 2 ? [238, 230, 214] : [176, 156, 140]);
    }
    function paintRock(set, N) {
        const at = cells(N, 7, 601);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const s = at(x, y), tone = [[190, 192, 196], [204, 200, 192], [178, 184, 194]][s.id % 3];
            const grain = 0.93 + hash2(x, y, 603) * 0.14;
            if (s.edge < 1.0) set(x, y, [112, 110, 116]);
            else if (s.edge < 2.4) set(x, y, tone, (s.lit > 0 ? 1.20 : 0.82) * grain);
            else set(x, y, tone, grain);
        }
        for (let i = 0; i < 14 * (N / 32) ** 2; i++) set(hash2(i, 0, 611) * N | 0, hash2(i, 1, 611) * N | 0, [168, 190, 140]);
    }
    function paintCobble(set, N) {
        const at = cells(N, 22, 701);
        const tones = [[206, 202, 194], [180, 182, 190], [214, 190, 166], [164, 160, 156]];
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const s = at(x, y);
            if (s.edge < 1.2) set(x, y, [104, 92, 82]);
            else set(x, y, tones[s.id % 4], 1 + Math.max(-0.26, Math.min(0.26, s.lit * 0.085)));
        }
    }
    // Overlapping leaves with a lit upper half and dark gaps between them
    function paintLeaves(set, N) {
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) set(x, y, hash2(x, y, 801) > 0.5 ? [112, 136, 116] : [132, 160, 128]);
        const greens = [[182, 214, 152], [206, 228, 148], [160, 204, 170], [222, 218, 138]];
        for (let i = 0; i < 95 * (N / 32) ** 2; i++) {
            const x = hash2(i, 0, 811) * N | 0, y = hash2(i, 1, 811) * N | 0;
            const r = hash2(i, 2, 811), c = greens[r > 0.94 ? 3 : Math.floor(r / 0.94 * 3)];
            const dir = hash2(i, 3, 811) > 0.5 ? 1 : -1;
            set(x, y, c, 1.16); set(x + dir, y, c, 1.16);
            set(x - dir, y + 1, c); set(x, y + 1, c); set(x + dir, y + 1, c, 0.92);
            set(x - dir, y + 2, c, 0.80); set(x, y + 2, c, 0.84);
            set(x, y + 3, [92, 112, 98]); set(x - dir, y + 3, [92, 112, 98]);
        }
    }
    // Broken, wandering bark plates with deep furrows
    function paintBark(set, N, wrap) {
        fillBase(set, N, [[190, 170, 150], [206, 188, 164], [218, 196, 166]], 901);
        for (let f = 0; f < N * 6 / 32; f++) {
            let x = Math.floor(f * 32 / 6 + hash2(f, 0, 911) * 3);
            const start = x;
            for (let y = 0; y < N; y++) {
                const r = hash2(f, y, 913);
                if (y > N - 5) x += Math.sign(start - x); else if (r > 0.76) x++; else if (r < 0.24) x--;
                set(x, y, [106, 86, 76]);
                if (hash2(f, y >> 2, 915) > 0.45) set(x + 1, y, [128, 106, 92]);
                set(x - 1, y, [160, 140, 124]);
                set(x + 2, y, [238, 218, 188]);
            }
        }
        for (let i = 0; i < 12 * (N / 32) ** 2; i++) {                              // horizontal plate breaks
            const x = hash2(i, 0, 921) * N | 0, y = hash2(i, 1, 921) * N | 0;
            for (let k = 0; k < 4; k++) { set(x + k, y, [116, 96, 84]); set(x + k, y + 1, [232, 212, 184]); }
        }
        for (let i = 0; i < 16 * (N / 32) ** 2; i++) set(hash2(i, 0, 931) * N | 0, hash2(i, 1, 931) * N | 0, [164, 190, 140]);
    }

function createMaterialTextures() {
    // 1. Seamless 128×128 Rich Handcrafted Voxel Terrain Texture (crisp at both ISO & FP!)
    const terrain = makeCanvasTexture(128, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const data = img.data;
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                const qx = x & ~3; // 4px stylized clusters so detail survives ISO mipmapping
                const qy = y & ~3;
                const fx = x & ~1; // 2px fine mineral grit for FP close-ups
                const fy = y & ~1;
                const n1 = periodicNoise(qx / 32, qy / 32, 4, 11);
                const n2 = periodicNoise(qx / 16, qy / 16, 8, 23);
                const n3 = periodicNoise(qx / 8,  qy / 8,  16, 37);
                const tuft = hash2(qx, qy, 53);
                const grit = hash2(fx, fy, 97);

                let lum = 194 + (n1 - 0.5) * 34 + (n2 - 0.5) * 32 + (n3 - 0.5) * 26;
                if (tuft > 0.80) lum += 20;
                else if (tuft < 0.18) lum -= 24;
                if (grit > 0.86) lum += 10;
                else if (grit < 0.14) lum -= 12;

                const v = Math.max(132, Math.min(236, Math.round(lum)));
                const idx = (y * s + x) * 4;
                data[idx]     = v;
                data[idx + 1] = v;
                data[idx + 2] = Math.max(0, v - 3);
                data[idx + 3] = 255;
            }
        }
        ctx.putImageData(img, 0, 0);
    });

    // 2. Seamless 128×128 Furrowed Timber Bark with knots & lichen flecks
    // 2A. Rich Pixel-Art Furrowed Voxel Bark (128×128, 4px voxel-crisp ridges + bark plates + knots)
    const bark = makeCanvasTexture(128, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const data = img.data;
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                const qx = x & ~3;
                const qy = y & ~3;
                const warp = periodicNoise(qx / 16, qy / 24, 8, 5) * 2.8;
                const ridge = Math.sin((qx / s) * Math.PI * 12 + warp);
                const plateBreak = hash2(Math.floor(qx / 16), Math.floor(qy / 20), 43);
                const grain = periodicNoise(qx / 4, qy / 12, 32, 17);
                const crevice = ridge < -0.58 ? -42 : (ridge > 0.55 ? 18 : 0);
                let lum = 198 + ridge * 24 + crevice + (grain - 0.5) * 26 + (plateBreak - 0.5) * 18;
                // Subtle horizontal bark cracks
                if ((qy % 28 === 0) && hash2(qx, qy, 91) > 0.55) lum -= 28;

                const r = Math.max(96, Math.min(242, Math.round(lum + 5)));
                const g = Math.max(90, Math.min(234, Math.round(lum - 2)));
                const b = Math.max(82, Math.min(224, Math.round(lum - 11)));
                const idx = (y * s + x) * 4;
                data[idx] = r; data[idx + 1] = g; data[idx + 2] = b; data[idx + 3] = 255;
            }
        }
        ctx.putImageData(img, 0, 0);
        // Organic bark knot & highlight rim
        ctx.fillStyle = 'rgba(20,12,6,0.34)';
        ctx.fillRect(48, 36, 12, 16);
        ctx.fillStyle = 'rgba(255,236,205,0.14)';
        ctx.fillRect(44, 36, 4, 16);
    });

    // 2B. Concentric Growth-Ring Cut Log End (128×128 Vintage Story heartwood/sapwood rings)
    const logTop = makeCanvasTexture(128, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const data = img.data;
        const cx = s * 0.5, cy = s * 0.5;
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                const qx = x & ~3;
                const qy = y & ~3;
                const dx = (qx + 2 - cx) / (s * 0.5);
                const dy = (qy + 2 - cy) / (s * 0.5);
                const dist = Math.hypot(dx, dy);
                const edgeDist = Math.max(Math.abs(dx), Math.abs(dy));
                const n = (periodicNoise(qx / 16, qy / 16, 8, 19) - 0.5) * 0.08;
                let lum;
                if (edgeDist > 0.84) {
                    // Outer dark bark ring
                    lum = 128 + (hash2(qx, qy, 33) - 0.5) * 28;
                } else {
                    const ringWave = Math.sin((dist + n) * Math.PI * 10);
                    const heartwood = dist < 0.42 ? -18 : 12;
                    lum = 210 + heartwood + (ringWave > 0.35 ? -24 : 10) + (hash2(qx, qy, 77) - 0.5) * 14;
                }
                const r = Math.max(92, Math.min(246, Math.round(lum + 6)));
                const g = Math.max(84, Math.min(238, Math.round(lum - 2)));
                const b = Math.max(72, Math.min(224, Math.round(lum - 14)));
                const idx = (y * s + x) * 4;
                data[idx] = r; data[idx + 1] = g; data[idx + 2] = b; data[idx + 3] = 255;
            }
        }
        ctx.putImageData(img, 0, 0);
        // Subtle radial drying check crack
        ctx.fillStyle = 'rgba(28,16,8,0.32)';
        ctx.fillRect(62, 62, 4, 32);
    });

    // 2C. Sawn Wooden Planks (128×128: 4 horizontal boards, crisp seams, staggered joints, grain & pegs)
    const planks = makeCanvasTexture(128, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const data = img.data;
        const boardH = 32;
        const boardTones = [6, -8, 10, -4];
        const jointX = [44, 96, 20, 76];
        for (let y = 0; y < s; y++) {
            const bIdx = Math.floor(y / boardH);
            const ly = y % boardH;
            const jx = jointX[bIdx];
            for (let x = 0; x < s; x++) {
                const qx = x & ~1;
                const qy = y & ~1;
                const isHSeam = ly === 0 || ly === 1 || ly === boardH - 1;
                const isHBevel = ly === 2 || ly === 3;
                const isVSeam = Math.abs(x - jx) <= 1;
                const fiber = periodicNoise(qx / 20, qy / 4, 8, 29 + bIdx * 7);
                const fine = Math.sin((qy * 0.45) + fiber * 3.6) * 10;
                const speck = (hash2(qx, qy, 53 + bIdx) - 0.5) * 12;

                let lum = 206 + boardTones[bIdx] + (fiber - 0.5) * 24 + fine + speck;
                if (isHSeam || isVSeam) lum -= 68;
                else if (isHBevel) lum += 14;

                const r = Math.max(88, Math.min(246, Math.round(lum + 6)));
                const g = Math.max(80, Math.min(238, Math.round(lum - 2)));
                const b = Math.max(68, Math.min(224, Math.round(lum - 14)));
                const idx = (y * s + x) * 4;
                data[idx] = r; data[idx + 1] = g; data[idx + 2] = b; data[idx + 3] = 255;
            }
        }
        ctx.putImageData(img, 0, 0);
        // Subtle wooden dowel pegs near each board end joint
        ctx.fillStyle = 'rgba(26,15,7,0.45)';
        for (let bIdx = 0; bIdx < 4; bIdx++) {
            const by = bIdx * boardH;
            const jx = jointX[bIdx];
            ctx.fillRect((jx + 5) % s, by + 8, 3, 3);
            ctx.fillRect((jx + 5) % s, by + 20, 3, 3);
            ctx.fillRect((jx - 8 + s) % s, by + 8, 3, 3);
            ctx.fillRect((jx - 8 + s) % s, by + 20, 3, 3);
        }
    });

    // 3. Seamless 128×128 Dappled Leaf-Cluster Foliage
    const foliage = makeCanvasTexture(128, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const data = img.data;
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                const qx = x & ~1;
                const qy = y & ~1;
                const cluster = periodicNoise(qx / 12, qy / 12, 10, 31);
                const leaf = periodicNoise(qx / 4, qy / 4, 32, 47);
                const glint = hash2(qx, qy, 89);

                let lum = 186 + (cluster - 0.5) * 34 + (leaf - 0.5) * 28;
                if (glint > 0.86) lum += 16;
                else if (glint < 0.14) lum -= 22;

                const v = Math.max(132, Math.min(230, Math.round(lum)));
                const idx = (y * s + x) * 4;
                data[idx]     = Math.max(0, v - 3);
                data[idx + 1] = Math.min(255, v + 4);
                data[idx + 2] = Math.max(0, v - 6);
                data[idx + 3] = 255;
            }
        }
        ctx.putImageData(img, 0, 0);
    });

    // 4. Seamless 128×128 Caustic Water Ripples
    const water = makeCanvasTexture(128, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const data = img.data;
        for (let y = 0; y < s; y++) {
            for (let x = 0; x < s; x++) {
                const qx = x & ~1;
                const qy = y & ~1;
                const u = (qx / s) * Math.PI * 2;
                const v = (qy / s) * Math.PI * 2;
                const w1 = Math.sin(u * 3 + Math.sin(v * 2) * 1.3);
                const w2 = Math.cos(v * 3 - Math.cos(u * 2) * 1.1);
                const w3 = periodicNoise(qx / 16, qy / 16, 8, 61) * 2 - 1;
                const crest = (w1 + w2) * 0.4 + w3 * 0.25;

                let r = 196, g = 220, b = 234;
                if (crest > 0.42) {
                    r += 24; g += 20; b += 14;
                } else if (crest < -0.42) {
                    r -= 20; g -= 14; b -= 8;
                }
                const idx = (y * s + x) * 4;
                data[idx] = Math.min(240, r);
                data[idx + 1] = Math.min(246, g);
                data[idx + 2] = Math.min(252, b);
                data[idx + 3] = 255;
            }
        }
        ctx.putImageData(img, 0, 0);
    });

    // 5. Chiseled 128×128 Ashlar Carved Stone
    const carvedStone = makeCanvasTexture(128, (ctx, s) => {
        ctx.fillStyle = '#c4c9cf';
        ctx.fillRect(0, 0, s, s);
        for (let x = 0; x < s; x += 2) {
            for (let y = 0; y < s; y += 2) {
                const n = periodicNoise(x / 16, y / 16, 8, 73);
                const v = Math.round(182 + n * 34 + (hash2(x, y, 41) - 0.5) * 14);
                ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
                ctx.fillRect(x, y, 2, 2);
            }
        }
        ctx.strokeStyle = 'rgba(22,32,44,0.45)';
        ctx.lineWidth = 3;
        ctx.strokeRect(4, 4, s - 8, s - 8);
        ctx.beginPath();
        ctx.moveTo(4, s / 2); ctx.lineTo(s - 4, s / 2);
        ctx.moveTo(s / 2, 4); ctx.lineTo(s / 2, s / 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(6, 6, s - 12, 3);
        ctx.fillRect(6, s / 2 + 2, s - 12, 3);
    });

    // Custom Crafting Table Top (wood drafting grid + brass corners + iron rivets)
    const tableTop = makeCanvasTexture(64, (ctx, s) => {
        ctx.fillStyle = '#9e6f40';
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = '#57381b';
        ctx.lineWidth = 4;
        ctx.strokeRect(2, 2, s - 4, s - 4);
        ctx.strokeStyle = '#6b4726';
        ctx.lineWidth = 2;
        for (let i = 1; i <= 2; i++) {
            const p = Math.round(10 + (s - 20) * (i / 3));
            ctx.beginPath(); ctx.moveTo(10, p); ctx.lineTo(s - 10, p); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(p, 10); ctx.lineTo(p, s - 10); ctx.stroke();
        }
        ctx.strokeRect(10, 10, s - 20, s - 20);
        ctx.fillStyle = '#475569';
        [[6,6],[s-10,6],[6,s-10],[s-10,s-10]].forEach(([x,y]) => ctx.fillRect(x, y, 4, 4));
    });

    // Custom Crafting Table Side (framed timber joinery + hanging iron tools)
    const tableSide = makeCanvasTexture(64, (ctx, s) => {
        ctx.fillStyle = '#75502d';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#94673b';
        ctx.fillRect(0, 0, s, 14);
        ctx.fillStyle = '#472f17';
        ctx.fillRect(0, 14, s, 3);
        ctx.fillRect(4, 17, 6, s - 17);
        ctx.fillRect(s - 10, 17, 6, s - 17);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(18, 24, 5, 22);
        ctx.fillRect(36, 26, 12, 6);
        ctx.fillStyle = '#593a1d';
        ctx.fillRect(40, 32, 4, 18);
    });

    // Custom Stone Furnace Front (masonry blocks + arched glowing iron-grate firebox)
    const furnaceFront = makeCanvasTexture(64, (ctx, s) => {
        ctx.fillStyle = '#535a64';
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = '#31373f';
        ctx.lineWidth = 2;
        for (let y = 0; y < s; y += 16) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y); ctx.stroke();
            for (let x = (y % 32 === 0 ? 0 : 12); x < s; x += 24) {
                ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 16); ctx.stroke();
            }
        }
        ctx.fillStyle = '#1c2026';
        ctx.fillRect(16, 10, 32, 8);
        ctx.fillStyle = '#191514';
        ctx.fillRect(14, 28, 36, 28);
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(18, 36, 28, 18);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(22, 42, 20, 10);
        ctx.fillStyle = '#252a31';
        ctx.fillRect(24, 30, 3, 26);
        ctx.fillRect(36, 30, 3, 26);
    });

    // Custom Stone Furnace Side/Top (chiseled hearth stone masonry)
    const furnaceSide = makeCanvasTexture(64, (ctx, s) => {
        ctx.fillStyle = '#4e545d';
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = '#2f343b';
        ctx.lineWidth = 2;
        for (let y = 0; y < s; y += 16) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y); ctx.stroke();
            for (let x = (y % 32 === 0 ? 0 : 16); x < s; x += 32) {
                ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 16); ctx.stroke();
            }
        }
        ctx.strokeRect(3, 3, s - 6, s - 6);
    });

    // Hand-authored Minecraft-style 16x16 / 16x32 pixel-art foliage sprites (NearestFilter, crisp cutout!)
    function makeSpriteFromGrid(rows, palette) {
        const h = rows.length;
        const w = rows[0].length;
        const scale = 4; // 4x integer upscale (64x64 or 64x128) with NearestFilter for ultra-crisp edges
        const c = document.createElement('canvas');
        c.width = w * scale;
        c.height = h * scale;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.clearRect(0, 0, c.width, c.height);
        for (let y = 0; y < h; y++) {
            const row = rows[y];
            for (let x = 0; x < w; x++) {
                const ch = row[x];
                const col = palette[ch];
                if (!col) continue;
                ctx.fillStyle = col;
                ctx.fillRect(x * scale, y * scale, scale, scale);
            }
        }
        // Dilate opaque blade RGB into adjacent transparent pixels (alpha stays 0) so WebGL filtering NEVER creates a black outline!
        const imgData = ctx.getImageData(0, 0, c.width, c.height);
        const d = imgData.data;
        const cw = c.width, ch = c.height;
        for (let pass = 0; pass < 3; pass++) {
            const copy = new Uint8ClampedArray(d);
            for (let py = 0; py < ch; py++) {
                for (let px = 0; px < cw; px++) {
                    const idx = (py * cw + px) * 4;
                    if (copy[idx + 3] > 0) continue;
                    let r = 0, g = 0, b = 0, cnt = 0;
                    for (let oy = -1; oy <= 1; oy++) {
                        const ny = py + oy;
                        if (ny < 0 || ny >= ch) continue;
                        for (let ox = -1; ox <= 1; ox++) {
                            const nx = px + ox;
                            if (nx < 0 || nx >= cw) continue;
                            const nIdx = (ny * cw + nx) * 4;
                            if (copy[nIdx + 3] > 0 || (copy[nIdx] | copy[nIdx + 1] | copy[nIdx + 2]) > 0) {
                                r += copy[nIdx]; g += copy[nIdx + 1]; b += copy[nIdx + 2]; cnt++;
                            }
                        }
                    }
                    if (cnt > 0) {
                        d[idx] = Math.round(r / cnt);
                        d[idx + 1] = Math.round(g / cnt);
                        d[idx + 2] = Math.round(b / cnt);
                    }
                }
            }
        }
        ctx.putImageData(imgData, 0, 0);
        const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        tex.magFilter = THREE.NearestFilter;
        tex.minFilter = THREE.NearestFilter;
        tex.generateMipmaps = false;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        return tex;
    }

    // 4-tone neutral luminance ramp (tinted cleanly by biome/season instanceColor just like Minecraft!)
    const MC_TINT_PAL = {
        '1': '#a4a4a4', // soft shaded base
        '2': '#c4c4c4', // mid blade
        '3': '#e4e4e4', // bright blade
        '4': '#ffffff'  // sunlit blade tip
    };

    // Clean Airy Windswept Short Grass (zero dark outline)
    const mcShortGrass = makeSpriteFromGrid([
        '................',
        '................',
        '................',
        '.......4........',
        '..4....3.....4..',
        '...3...3....3...',
        '...3..42...3....',
        '.4..3.32..3...4.',
        '..3.2.22.34..3..',
        '..2.2322.32.3...',
        '...22221.222....',
        '...221212212....',
        '....2121121.....',
        '....1121112.....',
        '.....11111......',
        '.....11111......'
    ], MC_TINT_PAL);

    // Clean Airy Tall Meadow Grass (slender natural blades, zero dark outline)
    const mcTallGrass = makeSpriteFromGrid([
        '................',
        '........4.......',
        '.......3....4...',
        '...4...3...3....',
        '...3..32...3....',
        '....3.32..3...4.',
        '....3.22..3..3..',
        '.4..2.22.32.3...',
        '..3.2322.22.3...',
        '..3.2222.223....',
        '...22221.222..4.',
        '...22121222..3..',
        '...22121221.3...',
        '....21212123....',
        '...42121212.....',
        '...32112122.....',
        '....2121212.....',
        '....2211212.....',
        '...321212123....',
        '...221212122....',
        '....2121212.....',
        '....2111212.....',
        '....1211211.....',
        '....1211121.....',
        '.....121111.....',
        '.....111211.....',
        '.....111111.....',
        '.....111111.....',
        '.....111111.....',
        '......1111......',
        '......1111......',
        '......1111......'
    ], MC_TINT_PAL);

    // Classic Minecraft-style 16x16 Woodland Fern
    const mcFern = makeSpriteFromGrid([
        '................',
        '.......44.......',
        '......4334......',
        '.....332233.....',
        '....43222234....',
        '...3322332233...',
        '..432232232234..',
        '..322322223223..',
        '...2322112232...',
        '..322212212223..',
        '.32211211211223.',
        '..211211112112..',
        '...1111221111...',
        '.....111111.....',
        '......1111......',
        '.......11.......'
    ], MC_TINT_PAL);

    // Classic Minecraft-style 16x16 Wildflower Cluster (pre-colored stems + cheerful blooms)
    const mcFlower = makeSpriteFromGrid([
        '................',
        '................',
        '.......YY.......',
        '......YOY.......',
        '...WW..YY...BB..',
        '..WYW..g...BWB..',
        '...WW..g....BB..',
        '....g..g...g....',
        '....g.gg..gg....',
        '...gg.gG..g.....',
        '....g.GG.gg.....',
        '....GgGGgG......',
        '.....GGGG.......',
        '.....dGGd.......',
        '......dd........',
        '......dd........'
    ], {
        'd': '#355c24',
        'G': '#477a30',
        'g': '#5d963d',
        'Y': '#f7d648',
        'O': '#c97f18',
        'W': '#faf7ee',
        'B': '#74a8f2'
    });

    // Outline-free Underwater Seagrass (matches mcShortGrass pixel-art style)
    const mcSeagrass = makeSpriteFromGrid([
        '................',
        '........4.......',
        '...4....3....4..',
        '...3...42...3...',
        '....3..32..3....',
        '.4..2..22..3..4.',
        '..3.2.322.2..3..',
        '..2.22221.2.3...',
        '...222221222....',
        '...221212212....',
        '...21212121.....',
        '....1212121.....',
        '....1121112.....',
        '....1112111.....',
        '.....11111......',
        '.....11111......'
    ], MC_TINT_PAL);

    // Outline-free Tall Underwater Kelp Frond (16x16 tiled/stacked smoothly)
    const mcKelp = makeSpriteFromGrid([
        '......43........',
        '.....3234.......',
        '......223.......',
        '.....322........',
        '....4223........',
        '.....22234......',
        '......223.......',
        '.....322........',
        '....4222........',
        '.....22234......',
        '......2123......',
        '.....3122.......',
        '....3212........',
        '.....12123......',
        '......112.......',
        '......111.......'
    ], MC_TINT_PAL);

    // Outline-free Branching Reef Coral Fan (tinted coral/magenta/teal/gold per instance)
    const mcCoral = makeSpriteFromGrid([
        '................',
        '....4......4....',
        '...34..4...34...',
        '...32..34..32...',
        '.4..2..32..2..4.',
        '.34.23.22.32.34.',
        '..3222.22.2223..',
        '...2222222222...',
        '....22122122....',
        '.....212212.....',
        '....21211212....',
        '.....112211.....',
        '......1221......',
        '......1111......',
        '.....111111.....',
        '.....111111.....'
    ], MC_TINT_PAL);

    // Classic Minecraft-style 16x32 Shoreline Reeds & Cattails
    const mcReeds = makeSpriteFromGrid([
        '................',
        '................',
        '....g.......g...',
        '....g..g....g...',
        '....B..g....B...',
        '....BB.g...BB...',
        '....BB.g...BB...',
        '....BB.g...BB...',
        '....B..g....B...',
        '....g..g....g...',
        '..g.g..g.g..g...',
        '..g.g..g.g..g...',
        '..g.g.Gg.g..g.g.',
        '..g.G.Gg.g.Gg.g.',
        '...gG.Gg.g.Gg.g.',
        '...GG.Gg.G.Gg...',
        '...GG.GG.G.GG...',
        '...GG.GG.G.GG...',
        '...GG.GG.G.GG...',
        '...GG.GG.G.GG...',
        '...dG.GG.G.Gd...',
        '...dG.dG.G.Gd...',
        '...dG.dG.d.Gd...',
        '...dd.dG.d.dd...',
        '...dd.dd.d.dd...',
        '....d.dd.d.d....',
        '....d.dd.d.d....',
        '....d.dd.d.d....',
        '....d.dd.d.d....',
        '....d.dd.d.d....',
        '....d.dd.d.d....',
        '....d.dd.d.d....'
    ], {
        'd': '#365922',
        'G': '#4c7a2d',
        'g': '#67993c',
        'B': '#5e381e'
    });


    // 128x128 Natural Organic Ore Texture Atlas (4 cols x 5 rows = 512x640, matching Aethelgard's natural rock grain!)
    const oreAtlas = (() => {
        const COLS = 4, ROWS = 5, TILE = 128;
        const c = document.createElement('canvas');
        c.width = COLS * TILE;
        c.height = ROWS * TILE;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        const img = ctx.createImageData(c.width, c.height);
        const data = img.data;

        const hexRgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
        const ORE_SPECS = [
            // (0,0) Native Copper (burnished copper + verdigris patina in natural granite)
            { col:0, row:0, rock:0x6d7278, oreA:0xd47134, oreB:0xf2ad72, acc:0x3f9678, seed:11, thresh:0.65, vein:false },
            // (1,0) Hematite Iron (rust-red & dark metallic specular pockets)
            { col:1, row:0, rock:0x686d73, oreA:0x9e5034, oreB:0xd6a587, acc:0x5e2a1c, seed:23, thresh:0.64, vein:false },
            // (2,0) Cassiterite Tin (dark metallic slate-blue crystals with bright silver glints)
            { col:2, row:0, rock:0x636972, oreA:0x4b5869, oreB:0xd4e0ee, acc:0x27303c, seed:37, thresh:0.65, vein:false },
            // (3,0) Sphalerite Zinc (amber-olive translucent mineral clusters)
            { col:3, row:0, rock:0x696d68, oreA:0x78915b, oreB:0xc8db9f, acc:0x475736, seed:41, thresh:0.65, vein:false },
            // (0,1) Bismuthinite (iridescent teal-cyan-violet crystal streaks)
            { col:0, row:1, rock:0x5c636b, oreA:0x14b09e, oreB:0x9af5e3, acc:0x9c7cf2, seed:53, thresh:0.66, vein:false },
            // (1,1) Electrum Gold/Silver (bright gold & silver flecks in dark rock)
            { col:1, row:1, rock:0x61656b, oreA:0xe6b012, oreB:0xfef29a, acc:0xdde5f0, seed:67, thresh:0.67, vein:false },
            // (2,1) Lignite Coal (chunky matte dark-brown/charcoal seams)
            { col:2, row:1, rock:0x727470, oreA:0x2b241f, oreB:0x473c34, acc:0x14110f, seed:79, thresh:0.61, vein:false },
            // (3,1) Bituminous Coal (glossy jet-black fractured coal bands)
            { col:3, row:1, rock:0x5c6169, oreA:0x151921, oreB:0x384050, acc:0x080a0e, seed:83, thresh:0.61, vein:false },
            // (0,2) Quartz Vein (bright diagonal milky-white crystalline seams)
            { col:0, row:2, rock:0x696c70, oreA:0xe2e6ec, oreB:0xffffff, acc:0xb8c4d4, seed:97, thresh:0.63, vein:true },
            // (1,2) Obsidian Vein (volcanic black glass with violet specular sheen)
            { col:1, row:2, rock:0x393c45, oreA:0x22173d, oreB:0x7d4ee8, acc:0x0f0c18, seed:109, thresh:0.62, vein:false },
            // (2,2) Flint Seam (dark chert/flint nodules in pale limestone)
            { col:2, row:2, rock:0x8c8a7e, oreA:0x333c4a, oreB:0x657285, acc:0x1b212b, seed:127, thresh:0.64, vein:false },
            // (3,2) Malachite (banded emerald-green copper carbonate in pale limestone)
            { col:3, row:2, rock:0x8d8b7e, oreA:0x199e63, oreB:0x6ef0b4, acc:0x0f5c3a, seed:149, thresh:0.63, vein:false },
            // (0,3) Galena / Lead Ore (cubic metallic blue-silver lead crystals in dark slate)
            { col:0, row:3, rock:0x565c66, oreA:0x7a8799, oreB:0xcad6e6, acc:0x363e4a, seed:163, thresh:0.64, vein:false },
            // (1,3) Halite / Rock Salt (crystalline pink-white translucent salt beds)
            { col:1, row:3, rock:0x998e88, oreA:0xf2dfd8, oreB:0xffffff, acc:0xd9ada3, seed:179, thresh:0.59, vein:true },
            // (2,3) Sulfur Ore (bright brimstone yellow crystalline pockets in dark volcanic rock)
            { col:2, row:3, rock:0x4b4e54, oreA:0xd9c216, oreB:0xfff37a, acc:0x94790b, seed:191, thresh:0.63, vein:false },
            // (3,3) Saltpeter Deposit (pale frost-cream fibrous nitrate veins on cave walls)
            { col:3, row:3, rock:0x747670, oreA:0xdddad0, oreB:0xfaf8f0, acc:0xb3ae9f, seed:211, thresh:0.62, vein:false },
            // (0,4) Native Gold (gleaming warm pure gold veins in quartz-speckled stone)
            { col:0, row:4, rock:0x5c6068, oreA:0xeab308, oreB:0xfef08a, acc:0xb45309, seed:227, thresh:0.66, vein:true },
            // (1,4) Native Silver (lustrous cool sterling-silver veins in dark granite)
            { col:1, row:4, rock:0x585e68, oreA:0xcbd5e1, oreB:0xf8fafc, acc:0x64748b, seed:241, thresh:0.66, vein:true },
            // (2,4) Deep Gemstones (vivid ruby, emerald & sapphire crystal clusters in deep slate)
            { col:2, row:4, rock:0x444954, oreA:0xe11d48, oreB:0x38bdf8, acc:0x10b981, seed:257, thresh:0.67, vein:false },
            // (3,4) Fallback Ore
            { col:3, row:4, rock:0x6b7075, oreA:0x8c97a6, oreB:0xe2e8f0, acc:0x475569, seed:139, thresh:0.66, vein:false }
        ];

        for (let t = 0; t < ORE_SPECS.length; t++) {
            const sp = ORE_SPECS[t];
            const rk = hexRgb(sp.rock), oa = hexRgb(sp.oreA), ob = hexRgb(sp.oreB), ac = hexRgb(sp.acc);
            const ox = sp.col * TILE, oy = sp.row * TILE;
            for (let y = 0; y < TILE; y++) {
                for (let x = 0; x < TILE; x++) {
                    // Base natural Aethelgard rock grain (128x128 smooth organic noise + fine grit)
                    const n1 = periodicNoise(x / 32, y / 32, 4, sp.seed);
                    const n2 = periodicNoise(x / 16, y / 16, 8, sp.seed + 13);
                    const n3 = periodicNoise(x / 6,  y / 6,  21, sp.seed + 29);
                    const grit = hash2(x >> 1, y >> 1, sp.seed + 43);
                    const rockMod = 0.84 + (n1 - 0.5) * 0.22 + (n2 - 0.5) * 0.18 + (grit - 0.5) * 0.10;

                    let r = rk[0] * rockMod, g = rk[1] * rockMod, b = rk[2] * rockMod;

                    // Organic mineral cluster / diagonal quartz vein mask
                    let oreField;
                    if (sp.vein) {
                        const diag = Math.sin(((x + y * 0.85) / TILE) * Math.PI * 4 + n1 * 2.6) * 0.5 + 0.5;
                        oreField = diag * 0.58 + n2 * 0.26 + n3 * 0.16;
                    } else {
                        const cA = periodicNoise(x / 20 + 1.3, y / 20 - 0.7, 6, sp.seed + 71);
                        const cB = periodicNoise(x / 10 - 2.1, y / 10 + 1.9, 12, sp.seed + 89);
                        oreField = cA * 0.62 + cB * 0.38;
                    }

                    if (oreField > sp.thresh) {
                        const d = Math.min(1, (oreField - sp.thresh) / (1.0 - sp.thresh));
                        const edgeDark = d < 0.22 ? (0.72 + d * 1.2) : 1.0;
                        const glint = (n3 > 0.72 && d > 0.32) ? 1.0 : 0.0;
                        const useAcc = (n2 < 0.28 && d > 0.25);
                        const srcCol = glint ? ob : (useAcc ? ac : oa);
                        const blend = Math.min(1, 0.55 + d * 0.9);
                        r = r * (1 - blend) + srcCol[0] * edgeDark * blend;
                        g = g * (1 - blend) + srcCol[1] * edgeDark * blend;
                        b = b * (1 - blend) + srcCol[2] * edgeDark * blend;
                    }

                    const idx = ((oy + y) * c.width + (ox + x)) * 4;
                    data[idx]     = Math.max(0, Math.min(255, Math.round(r)));
                    data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
                    data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
                    data[idx + 3] = 255;
                }
            }
        }
        ctx.putImageData(img, 0, 0);
        const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        tex.magFilter = THREE.NearestFilter;
        tex.minFilter = THREE.NearestMipmapLinearFilter;
        tex.wrapS = THREE.ClampToEdgeWrapping || THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping || THREE.RepeatWrapping;
        tex.anisotropy = 8;
        tex.needsUpdate = true;
        return tex;
    })();

    // 128x128 Natural Grass-Overhang-on-Earth Side Texture (top ~30% organic dangling grass blades over rich textured soil!)
    const turfSide = paintSurface((set, N) => {
        paintSoil((x, y, c, k = 1) => set(x, y, [c[0] * 0.74, c[1] * 0.58, c[2] * 0.44], k), N); // soil is absolute brown
        for (let x = 0; x < N; x++) {
            const hang = 7 + Math.floor(periodicNoise(x / 6, 1.5, 8, 17) * 7) + (hash2(x, 3, 59) > 0.72 ? 4 : 0); // 48px tile
            for (let y = 0; y < hang; y++) {
                const g = hash2(x, y, 61);
                set(x, y, y >= hang - 1 ? [190, 214, 140] : (g > 0.7 ? [220, 240, 176] : (g < 0.25 ? [156, 190, 140] : [196, 224, 156])));
            }
            set(x, hang, [70, 50, 36]);
        }
    }, 0, 48);
    turfSide.wrapT = THREE.ClampToEdgeWrapping;

    const snowSide = makeCanvasTexture(128, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const data = img.data;
        for (let y = 0; y < s; y++) {
            const qy = y & ~3;
            for (let x = 0; x < s; x++) {
                const qx = x & ~3;
                const wave1 = periodicNoise(qx / 20, 0.5, 6, 41);
                const wave2 = periodicNoise(qx / 8,  1.2, 16, 61);
                const overhangY = (Math.floor((28 + wave1 * 16 + wave2 * 8) / 4)) * 4;
                const n1 = periodicNoise(qx / 28, qy / 28, 4, 19);
                const n2 = periodicNoise(qx / 12, qy / 12, 10, 37);
                const grit = hash2(qx, qy, 83);

                let r, g, b;
                if (qy < overhangY) {
                    const isBlueShadow = (qy >= overhangY - 4) || (n1 < 0.28 && n2 < 0.42);
                    if (isBlueShadow) { r = 212; g = 224; b = 238; }
                    else { r = 244 + Math.round((grit - 0.5) * 10); g = 248 + Math.round((grit - 0.5) * 8); b = 254; }
                } else {
                    const shadowCrease = (qy - overhangY < 4) ? 0.72 : 1.0;
                    const soilMod = (0.86 + (n1 - 0.5) * 0.26 + (n2 - 0.5) * 0.20 + (grit - 0.5) * 0.14) * shadowCrease;
                    const isStone = (grit > 0.90 && n2 > 0.5);
                    if (isStone) {
                        r = Math.round(132 * shadowCrease);
                        g = Math.round(134 * shadowCrease);
                        b = Math.round(138 * shadowCrease);
                    } else {
                        r = Math.round(112 * soilMod);
                        g = Math.round(98 * soilMod);
                        b = Math.round(86 * soilMod);
                    }
                }
                const idx = (y * s + x) * 4;
                data[idx]     = Math.max(0, Math.min(255, r));
                data[idx + 1] = Math.max(0, Math.min(255, g));
                data[idx + 2] = Math.max(0, Math.min(255, b));
                data[idx + 3] = 255;
            }
        }
        ctx.putImageData(img, 0, 0);
    }, true);

    snowSide.wrapT = THREE.ClampToEdgeWrapping;

    // 128x128 Natural Snow Top Texture (95% clean snow white, 5% subtle soft cool-gray wind ripples)

    snowSide.wrapT = THREE.ClampToEdgeWrapping;

    // 128x128 Natural Snow Top Texture (95% clean snow white, 5% subtle soft cool-gray wind ripples)
    const snowTop = makeCanvasTexture(128, (ctx, s) => {
        const img = ctx.createImageData(s, s);
        const data = img.data;
        for (let y = 0; y < s; y++) {
            const qy = y & ~3;
            for (let x = 0; x < s; x++) {
                const qx = x & ~3;
                const drift = periodicNoise(qx / 32, qy / 18, 4, 71);
                const fine  = periodicNoise(qx / 12, qy / 12, 10, 89);
                const sparkle = hash2(qx, qy, 103);
                const isGray = (drift < 0.28 && fine < 0.44);
                let r, g, b;
                if (isGray) {
                    r = 214; g = 224; b = 238;
                } else {
                    const v = sparkle > 0.94 ? 255 : (244 + Math.round((fine - 0.5) * 12));
                    r = v; g = Math.min(255, v + 2); b = Math.min(255, v + 5);
                }
                const idx = (y * s + x) * 4;
                data[idx] = r; data[idx + 1] = g; data[idx + 2] = b; data[idx + 3] = 255;
            }
        }
        ctx.putImageData(img, 0, 0);
    }, true);

    // Experimental Texture-Only Contrast Pass (preserves exact mean brightness & alpha per texture)
    function applyTextureContrast(tex, factor) {
        if (!tex || !tex.image || typeof tex.image.getContext !== 'function') return tex;
        const c = tex.image;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) return tex;
        const img = ctx.getImageData(0, 0, c.width, c.height);
        const d = img.data;
        let sumR = 0, sumG = 0, sumB = 0, cnt = 0;
        for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] > 10) {
                sumR += d[i]; sumG += d[i + 1]; sumB += d[i + 2]; cnt++;
            }
        }
        if (cnt === 0) return tex;
        const mR = sumR / cnt, mG = sumG / cnt, mB = sumB / cnt;
        for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] > 10) {
                d[i]     = Math.max(0, Math.min(255, Math.round(mR + (d[i]     - mR) * factor)));
                d[i + 1] = Math.max(0, Math.min(255, Math.round(mG + (d[i + 1] - mG) * factor)));
                d[i + 2] = Math.max(0, Math.min(255, Math.round(mB + (d[i + 2] - mB) * factor)));
            }
        }
        ctx.putImageData(img, 0, 0);
        tex.needsUpdate = true;
        return tex;
    }

    const gGrass  = paintSurface(paintGrass);
    const gSoil   = paintSurface(paintSoil);
    const gSand   = paintSurface(paintSand, 202);
    const gRock   = paintSurface(paintRock);
    const gCobble = paintSurface(paintCobble, 188);
    const barkPainted = paintSurface(paintBark, 192, 48);
    const leavesPainted = paintSurface(paintLeaves, 190);

    const worldTex = [terrain, oreAtlas, snowSide, logTop, planks, water, carvedStone, tableTop, tableSide, furnaceFront, furnaceSide];
    for (let i = 0; i < worldTex.length; i++) applyTextureContrast(worldTex[i], 1.18);
    applyTextureContrast(snowTop, 1.12);
    const spriteTex = [mcShortGrass, mcTallGrass, mcFern, mcFlower, mcReeds, mcKelp, mcSeagrass, mcCoral];
    for (let i = 0; i < spriteTex.length; i++) applyTextureContrast(spriteTex[i], 1.14);

    return {
        gGrass, gSoil, gSand, gRock, gCobble,
        terrain, oreAtlas, turfSide, snowSide, snowTop, bark: barkPainted, logTop, planks, foliage: leavesPainted, water, carvedStone, tableTop, tableSide, furnaceFront, furnaceSide,
        mcShortGrass, mcTallGrass, mcFern, mcFlower, mcReeds, mcKelp, mcSeagrass, mcCoral
    };
}

    Object.assign(window.AE, { createMaterialTextures });
})();
