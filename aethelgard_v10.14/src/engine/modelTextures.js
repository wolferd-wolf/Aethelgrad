// ============================================================================
// AETHELGARD — DEDICATED MODEL TEXTURE & UV-SCALED GEOMETRY ENGINE
// ============================================================================
// Strictly separate from block/grass textures (src/engine/textures.js).
// Eliminates single-texture UV stretching on all mobs, player, tools, trees,
// underwater props, dungeon monsters, workstations, and homestead models.
// ============================================================================
(function () {
    'use strict';
    window.AE = window.AE || {};

    const texCache = new Map();
    const matCache = new Map();

    function hash2(x, y, seed) {
        let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
        n = (n ^ (n >>> 13)) >>> 0;
        n = Math.imul(n, 1274126177) >>> 0;
        return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    }

    function hexToRgb(hex) {
        const h = (typeof hex === 'number') ? hex : parseInt(String(hex).replace('#', ''), 16);
        return { r: (h >> 16) & 255, g: (h >> 8) & 255, b: h & 255 };
    }

    function rgbCss(r, g, b, a = 1) {
        r = Math.max(0, Math.min(255, Math.round(r)));
        g = Math.max(0, Math.min(255, Math.round(g)));
        b = Math.max(0, Math.min(255, Math.round(b)));
        return a < 1 ? `rgba(${r},${g},${b},${a})` : `rgb(${r},${g},${b})`;
    }

    function shadeRgb(rgb, factor, add = 0) {
        return {
            r: Math.max(0, Math.min(255, rgb.r * factor + add)),
            g: Math.max(0, Math.min(255, rgb.g * factor + add)),
            b: Math.max(0, Math.min(255, rgb.b * factor + add))
        };
    }

    function mixRgb(a, b, t) {
        return {
            r: a.r + (b.r - a.r) * t,
            g: a.g + (b.g - a.g) * t,
            b: a.b + (b.b - a.b) * t
        };
    }

    function makeCanvasTex(key, size, drawFn, opts = {}) {
        if (texCache.has(key)) return texCache.get(key);
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        drawFn(ctx, size);
        const tex = new THREE.CanvasTexture(canvas);
        if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
        tex.wrapT = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
        tex.magFilter = THREE.LinearFilter;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        texCache.set(key, tex);
        return tex;
    }

    // ------------------------------------------------------------------------
    // 1. UV-SCALED GEOMETRY HELPERS (ZERO ASPECT-RATIO TEXTURE STRETCHING)
    // ------------------------------------------------------------------------
    function scaleBoxUVs(geo, w, h, d, density = 1.6) {
        const uv = geo.attributes.uv;
        if (!uv) return geo;
        // Three.js BoxGeometry face order: +x (d,h), -x (d,h), +y (w,d), -y (w,d), +z (w,h), -z (w,h)
        const faceDims = [
            [d, h], [d, h],
            [w, d], [w, d],
            [w, h], [w, h]
        ];
        const vertsPerFace = uv.count / 6;
        for (let f = 0; f < 6; f++) {
            const sx = Math.max(0.15, faceDims[f][0] * density);
            const sy = Math.max(0.15, faceDims[f][1] * density);
            const base = f * vertsPerFace;
            for (let i = 0; i < vertsPerFace; i++) {
                const idx = base + i;
                uv.setXY(idx, uv.getX(idx) * sx, uv.getY(idx) * sy);
            }
        }
        uv.needsUpdate = true;
        return geo;
    }

    function scaleCylUVs(geo, rTop, rBot, h, density = 1.6) {
        const uv = geo.attributes.uv;
        if (!uv) return geo;
        const rAvg = Math.max(0.05, (rTop + rBot) * 0.5);
        const circ = Math.PI * 2 * rAvg;
        const su = Math.max(0.3, circ * density * 0.65);
        const sv = Math.max(0.2, h * density);
        for (let i = 0; i < uv.count; i++) {
            uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
        }
        uv.needsUpdate = true;
        return geo;
    }

    function boxGeo(w, h, d, density = 1.6) {
        return scaleBoxUVs(new THREE.BoxGeometry(w, h, d), w, h, d, density);
    }

    function cylGeo(rTop, rBot, h, _segs = 4, density = 1.6) {
        const w = Math.max(0.02, Math.max(rTop || 0.05, rBot || 0.05) * 1.72);
        return boxGeo(w, Math.max(0.02, h || 0.1), w, density);
    }

    function coneGeo(r, h, _segs = 4, density = 1.6) {
        const w = Math.max(0.02, (r || 0.08) * 1.55);
        return boxGeo(w, Math.max(0.02, h || 0.1), w, density);
    }

    function sphereBoxGeo(r, density = 1.6) {
        const s = Math.max(0.02, (r || 0.1) * 1.72);
        return boxGeo(s, s, s, density);
    }

    function torusBoxGeo(r, tube, density = 1.6) {
        const w = Math.max(0.04, (r || 0.15) * 1.85);
        const h = Math.max(0.03, (tube || 0.04) * 2.2);
        return boxGeo(w, h, w, density);
    }

    function fixGroupUVs(root, density = 1.5) {
        if (!root || typeof root.traverse !== 'function') return root;
        root.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || obj.userData.__uvFixed) return;
            const g = obj.geometry;
            const p = g.parameters;
            if (!p) return;
            const sx = Math.abs(obj.scale ? obj.scale.x : 1);
            const sy = Math.abs(obj.scale ? obj.scale.y : 1);
            const sz = Math.abs(obj.scale ? obj.scale.z : 1);
            if (g.type === 'BoxGeometry' || g.type === 'BoxBufferGeometry') {
                const w = (p.width || 1) * sx;
                const h = (p.height || 1) * sy;
                const d = (p.depth || 1) * sz;
                if (w > 0 && h > 0 && d > 0) {
                    const cloned = g.clone();
                    scaleBoxUVs(cloned, w, h, d, density);
                    obj.geometry = cloned;
                    obj.userData.__uvFixed = true;
                }
            } else if (g.type === 'CylinderGeometry' || g.type === 'CylinderBufferGeometry') {
                const rt = (p.radiusTop !== undefined ? p.radiusTop : 0.5) * Math.max(sx, sz);
                const rb = (p.radiusBottom !== undefined ? p.radiusBottom : 0.5) * Math.max(sx, sz);
                const h = (p.height || 1) * sy;
                const cloned = g.clone();
                scaleCylUVs(cloned, rt, rb, h, density);
                obj.geometry = cloned;
                obj.userData.__uvFixed = true;
            } else if (g.type === 'ConeGeometry' || g.type === 'ConeBufferGeometry') {
                const r = (p.radius || 0.5) * Math.max(sx, sz);
                const h = (p.height || 1) * sy;
                const cloned = g.clone();
                scaleCylUVs(cloned, 0.01, r, h, density);
                obj.geometry = cloned;
                obj.userData.__uvFixed = true;
            }
        });
        return root;
    }

    // ------------------------------------------------------------------------
    // 2. PROCEDURAL TEXTURE GENERATORS
    // ------------------------------------------------------------------------
    function furTex(baseHex, accentHex, style = 'short') {
        const key = `fur_${style}_${baseHex}_${accentHex || 'none'}`;
        return makeCanvasTex(key, 128, (ctx, S) => {
            const base = hexToRgb(baseHex);
            const acc = accentHex !== undefined && accentHex !== null ? hexToRgb(accentHex) : shadeRgb(base, 0.72);
            const light = shadeRgb(base, 1.18, 8);
            const dark = shadeRgb(base, 0.72);

            ctx.fillStyle = rgbCss(base.r, base.g, base.b);
            ctx.fillRect(0, 0, S, S);

            // Subtle undercoat mottling
            for (let i = 0; i < 90; i++) {
                const x = hash2(i, 1, 11) * S;
                const y = hash2(i, 2, 11) * S;
                const r = 8 + hash2(i, 3, 11) * 18;
                const c = hash2(i, 4, 11) > 0.5 ? light : dark;
                ctx.fillStyle = rgbCss(c.r, c.g, c.b, 0.14);
                ctx.beginPath();
                ctx.arc(x, y, r, 0, Math.PI * 2);
                ctx.fill();
            }

            // Species markings before hair strokes so fur blends naturally
            if (style === 'tiger' || style === 'striped') {
                ctx.strokeStyle = rgbCss(acc.r, acc.g, acc.b, 0.85);
                for (let s = 0; s < 6; s++) {
                    const bx = (s / 6) * S + 8;
                    ctx.lineWidth = style === 'tiger' ? (4 + (s % 2) * 3) : 5;
                    ctx.beginPath();
                    ctx.moveTo(bx, 0);
                    ctx.bezierCurveTo(bx + 10, S * 0.35, bx - 10, S * 0.65, bx + 4, S);
                    ctx.stroke();
                }
            } else if (style === 'rosette' || style === 'spotted' || style === 'cheetah' || style === 'hyena') {
                const count = style === 'cheetah' ? 42 : 24;
                for (let i = 0; i < count; i++) {
                    const x = hash2(i, 5, 29) * S;
                    const y = hash2(i, 6, 29) * S;
                    const rad = style === 'cheetah' ? (2.5 + hash2(i, 7, 29) * 2.5) : (5 + hash2(i, 7, 29) * 4.5);
                    if (style === 'rosette') {
                        ctx.strokeStyle = rgbCss(acc.r, acc.g, acc.b, 0.82);
                        ctx.lineWidth = 2.4;
                        ctx.beginPath();
                        ctx.arc(x, y, rad, 0.2, Math.PI * 1.85);
                        ctx.stroke();
                        const inner = shadeRgb(base, 0.88);
                        ctx.fillStyle = rgbCss(inner.r, inner.g, inner.b, 0.55);
                        ctx.beginPath();
                        ctx.arc(x, y, rad * 0.55, 0, Math.PI * 2);
                        ctx.fill();
                    } else {
                        ctx.fillStyle = rgbCss(acc.r, acc.g, acc.b, style === 'hyena' ? 0.58 : 0.86);
                        ctx.beginPath();
                        ctx.ellipse(x, y, rad, rad * 0.8, hash2(i, 8, 29) * 3, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            } else if (style === 'giraffe') {
                ctx.fillStyle = rgbCss(acc.r, acc.g, acc.b, 0.9);
                const cells = 4;
                const step = S / cells;
                for (let gx = 0; gx < cells; gx++) {
                    for (let gy = 0; gy < cells; gy++) {
                        const cx = (gx + 0.5) * step + (hash2(gx, gy, 41) - 0.5) * 6;
                        const cy = (gy + 0.5) * step + (hash2(gx, gy, 43) - 0.5) * 6;
                        const rw = step * 0.36;
                        const rh = step * 0.34;
                        ctx.beginPath();
                        ctx.moveTo(cx - rw, cy - rh * 0.5);
                        ctx.lineTo(cx, cy - rh);
                        ctx.lineTo(cx + rw, cy - rh * 0.3);
                        ctx.lineTo(cx + rw * 0.8, cy + rh * 0.8);
                        ctx.lineTo(cx - rw * 0.7, cy + rh);
                        ctx.closePath();
                        ctx.fill();
                    }
                }
            } else if (style === 'cow') {
                // Bold Holstein organic cow patches
                ctx.fillStyle = rgbCss(acc.r, acc.g, acc.b, 0.94);
                const patches = [[22, 26, 26, 20, 0.3], [92, 34, 24, 28, -0.4], [52, 94, 30, 22, 0.2], [108, 102, 22, 18, -0.2]];
                for (const [px, py, rx, ry, rot] of patches) {
                    ctx.beginPath(); ctx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2); ctx.fill();
                }
            } else if (style === 'dappled') {
                for (let i = 0; i < 22; i++) {
                    const x = hash2(i, 9, 53) * S;
                    const y = hash2(i, 10, 53) * S;
                    const r = 3 + hash2(i, 11, 53) * 3.5;
                    ctx.fillStyle = rgbCss(light.r, light.g, light.b, 0.62);
                    ctx.beginPath();
                    ctx.ellipse(x, y, r * 1.25, r * 0.85, 0, 0, Math.PI * 2);
                    ctx.fill();
                }
            } else if (style === 'wool') {
                for (let i = 0; i < 160; i++) {
                    const x = hash2(i, 12, 67) * S;
                    const y = hash2(i, 13, 67) * S;
                    const r = 4 + hash2(i, 14, 67) * 5;
                    const c = hash2(i, 15, 67) > 0.45 ? light : dark;
                    ctx.strokeStyle = rgbCss(c.r, c.g, c.b, 0.45);
                    ctx.lineWidth = 1.6;
                    ctx.beginPath();
                    ctx.arc(x, y, r, 0, Math.PI * 1.6);
                    ctx.stroke();
                }
            }

            // Layered directional fur strands
            const strands = style === 'shaggy' || style === 'mane' ? 520 : (style === 'wool' ? 180 : 380);
            const lenBase = style === 'shaggy' || style === 'mane' ? 16 : 9;
            for (let i = 0; i < strands; i++) {
                const x = hash2(i, 21, 71) * S;
                const y = hash2(i, 22, 71) * S;
                const len = lenBase + hash2(i, 23, 71) * 7;
                const ang = (style === 'mane' ? Math.PI * 0.5 : Math.PI * 0.5) + (hash2(i, 24, 71) - 0.5) * 0.45;
                const pick = hash2(i, 25, 71);
                const c = pick < 0.35 ? dark : (pick > 0.72 ? light : base);
                ctx.strokeStyle = rgbCss(c.r, c.g, c.b, style === 'shaggy' || style === 'mane' ? 0.55 : 0.38);
                ctx.lineWidth = style === 'shaggy' || style === 'mane' ? 1.5 : 1.05;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
                ctx.stroke();
            }
        });
    }

    function hideTex(baseHex, style = 'elephant') {
        const key = `hide_${style}_${baseHex}`;
        return makeCanvasTex(key, 128, (ctx, S) => {
            const base = hexToRgb(baseHex);
            const dark = shadeRgb(base, 0.68);
            const light = shadeRgb(base, 1.16, 6);
            ctx.fillStyle = rgbCss(base.r, base.g, base.b);
            ctx.fillRect(0, 0, S, S);

            if (style === 'elephant') {
                // Wrinkled pebbled pachyderm hide
                for (let i = 0; i < 240; i++) {
                    const x = hash2(i, 1, 83) * S;
                    const y = hash2(i, 2, 83) * S;
                    const r = 1.5 + hash2(i, 3, 83) * 2.5;
                    const c = hash2(i, 4, 83) > 0.5 ? light : dark;
                    ctx.fillStyle = rgbCss(c.r, c.g, c.b, 0.25);
                    ctx.fillRect(x, y, r, r);
                }
                for (let w = 0; w < 48; w++) {
                    const x = hash2(w, 5, 83) * S;
                    const y = hash2(w, 6, 83) * S;
                    const r = 6 + hash2(w, 7, 83) * 12;
                    const c = hash2(w, 8, 83) > 0.5 ? dark : light;
                    ctx.fillStyle = rgbCss(c.r, c.g, c.b, 0.16);
                    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.85, hash2(w, 9, 83) * 3, 0, Math.PI * 2); ctx.fill();
                }
            } else if (style === 'leather' || style === 'dark_leather') {
                // Grainy tanned leather + subtle stitch line
                for (let i = 0; i < 360; i++) {
                    const x = hash2(i, 1, 97) * S;
                    const y = hash2(i, 2, 97) * S;
                    const c = hash2(i, 3, 97) > 0.5 ? light : dark;
                    ctx.fillStyle = rgbCss(c.r, c.g, c.b, 0.18);
                    ctx.fillRect(x, y, 2.2, 2.2);
                }
                for (let i = 0; i < 16; i++) {
                    const x = hash2(i, 4, 97) * S;
                    const y = hash2(i, 5, 97) * S;
                    ctx.strokeStyle = rgbCss(dark.r, dark.g, dark.b, 0.28);
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.moveTo(x, y);
                    ctx.lineTo(x + (hash2(i, 6, 97) - 0.5) * 26, y + (hash2(i, 7, 97) - 0.5) * 26);
                    ctx.stroke();
                }
            } else if (style === 'ivory' || style === 'horn' || style === 'hoof') {
                // Longitudinal striations & growth rings
                const horiz = style === 'horn';
                for (let i = 0; i < 42; i++) {
                    const p = (i / 42) * S;
                    const c = i % 2 === 0 ? dark : light;
                    ctx.strokeStyle = rgbCss(c.r, c.g, c.b, style === 'horn' ? 0.34 : 0.22);
                    ctx.lineWidth = style === 'horn' ? 2.2 : 1.3;
                    ctx.beginPath();
                    if (horiz) { ctx.moveTo(0, p); ctx.lineTo(S, p); }
                    else { ctx.moveTo(p, 0); ctx.lineTo(p, S); }
                    ctx.stroke();
                }
            } else {
                // Pebbled nose / wet skin
                for (let i = 0; i < 220; i++) {
                    const x = hash2(i, 1, 101) * S;
                    const y = hash2(i, 2, 101) * S;
                    ctx.fillStyle = rgbCss(light.r, light.g, light.b, 0.24);
                    ctx.fillRect(x, y, 2, 2);
                }
            }
        });
    }

    function scalesTex(baseHex, accentHex, style = 'reptile') {
        const key = `scales_${style}_${baseHex}_${accentHex || 'none'}`;
        return makeCanvasTex(key, 128, (ctx, S) => {
            const base = hexToRgb(baseHex);
            const acc = accentHex !== undefined && accentHex !== null ? hexToRgb(accentHex) : shadeRgb(base, 1.24, 10);
            const dark = shadeRgb(base, 0.58);
            ctx.fillStyle = rgbCss(base.r, base.g, base.b);
            ctx.fillRect(0, 0, S, S);

            if (style === 'shell') {
                // Hexagonal tortoise scutes with concentric rings
                const rows = 4, cols = 4;
                const cw = S / cols, ch = S / rows;
                for (let r = 0; r < rows; r++) {
                    for (let c = 0; c < cols; c++) {
                        const cx = (c + (r % 2) * 0.5) * cw;
                        const cy = (r + 0.5) * ch;
                        ctx.strokeStyle = rgbCss(dark.r, dark.g, dark.b, 0.85);
                        ctx.lineWidth = 2.4;
                        ctx.fillStyle = rgbCss(acc.r, acc.g, acc.b, 0.35);
                        ctx.beginPath();
                        for (let k = 0; k < 6; k++) {
                            const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
                            const px = cx + Math.cos(a) * cw * 0.48;
                            const py = cy + Math.sin(a) * ch * 0.48;
                            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                        }
                        ctx.closePath();
                        ctx.fill();
                        ctx.stroke();
                    }
                }
            } else if (style === 'chitin') {
                // Segmented glossy carapace plates
                for (let y = 0; y < S; y += 16) {
                    const grad = ctx.createLinearGradient(0, y, 0, y + 16);
                    grad.addColorStop(0, rgbCss(acc.r, acc.g, acc.b, 0.55));
                    grad.addColorStop(0.5, rgbCss(base.r, base.g, base.b, 0.85));
                    grad.addColorStop(1, rgbCss(dark.r, dark.g, dark.b, 0.95));
                    ctx.fillStyle = grad;
                    ctx.fillRect(0, y, S, 16);
                    ctx.strokeStyle = rgbCss(dark.r, dark.g, dark.b, 0.9);
                    ctx.beginPath(); ctx.moveTo(0, y + 15.5); ctx.lineTo(S, y + 15.5); ctx.stroke();
                }
            } else {
                // Overlapping scales (fish / reptile / croc)
                const step = style === 'croc' ? 18 : (style === 'fish' ? 12 : 14);
                for (let row = -1; row <= S / step + 1; row++) {
                    for (let col = -1; col <= S / step + 1; col++) {
                        const cx = col * step + (row % 2) * (step * 0.5);
                        const cy = row * (step * 0.78);
                        const r = step * 0.54;
                        ctx.fillStyle = rgbCss(acc.r, acc.g, acc.b, style === 'fish' ? 0.38 : 0.25);
                        ctx.beginPath();
                        ctx.arc(cx, cy, r, 0, Math.PI);
                        ctx.fill();
                        ctx.strokeStyle = rgbCss(dark.r, dark.g, dark.b, 0.65);
                        ctx.lineWidth = style === 'croc' ? 2.0 : 1.25;
                        ctx.beginPath();
                        ctx.arc(cx, cy, r, 0.12, Math.PI - 0.12);
                        ctx.stroke();
                    }
                }
            }
        });
    }

    function feathersTex(baseHex, accentHex, style = 'plumage') {
        const key = `feathers_${style}_${baseHex}_${accentHex || 'none'}`;
        return makeCanvasTex(key, 128, (ctx, S) => {
            const base = hexToRgb(baseHex);
            const acc = accentHex !== undefined && accentHex !== null ? hexToRgb(accentHex) : shadeRgb(base, 1.22, 10);
            const dark = shadeRgb(base, 0.66);
            ctx.fillStyle = rgbCss(base.r, base.g, base.b);
            ctx.fillRect(0, 0, S, S);

            const step = style === 'wing' ? 16 : 14;
            for (let row = 0; row <= S / step + 1; row++) {
                for (let col = 0; col <= S / step + 1; col++) {
                    const cx = col * step + (row % 2) * (step * 0.5);
                    const cy = row * (step * 0.85);
                    ctx.fillStyle = rgbCss(acc.r, acc.g, acc.b, 0.28);
                    ctx.beginPath();
                    ctx.ellipse(cx, cy, step * 0.42, step * 0.62, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.strokeStyle = rgbCss(dark.r, dark.g, dark.b, 0.52);
                    ctx.lineWidth = 1.1;
                    ctx.beginPath();
                    ctx.arc(cx, cy + 2, step * 0.42, 0.2, Math.PI - 0.2);
                    ctx.stroke();
                    // Quill rachis
                    ctx.strokeStyle = rgbCss(acc.r, acc.g, acc.b, 0.4);
                    ctx.beginPath();
                    ctx.moveTo(cx, cy - step * 0.4);
                    ctx.lineTo(cx, cy + step * 0.45);
                    ctx.stroke();
                }
            }
        });
    }

    function marineSkinTex(baseHex, accentHex) {
        const key = `marine_${baseHex}_${accentHex || 'none'}`;
        return makeCanvasTex(key, 128, (ctx, S) => {
            const base = hexToRgb(baseHex);
            const acc = accentHex !== undefined && accentHex !== null ? hexToRgb(accentHex) : shadeRgb(base, 1.18, 10);
            const dark = shadeRgb(base, 0.78);
            const g = ctx.createLinearGradient(0, 0, 0, S);
            g.addColorStop(0, rgbCss(dark.r, dark.g, dark.b));
            g.addColorStop(0.55, rgbCss(base.r, base.g, base.b));
            g.addColorStop(1, rgbCss(acc.r, acc.g, acc.b));
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, S, S);
            for (let i = 0; i < 65; i++) {
                const x = hash2(i, 1, 131) * S;
                const y = hash2(i, 2, 131) * S;
                const r = 4 + hash2(i, 3, 131) * 11;
                ctx.fillStyle = rgbCss(acc.r, acc.g, acc.b, 0.12);
                ctx.beginPath(); ctx.ellipse(x, y, r * 1.4, r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
            }
        });
    }

    function eyeTex(irisHex = 0xd4982a, pupilStyle = 'round') {
        const key = `eye_${irisHex}_${pupilStyle}`;
        return makeCanvasTex(key, 64, (ctx, S) => {
            const iris = hexToRgb(irisHex);
            const darkIris = shadeRgb(iris, 0.45);
            // Sclera / dark rim
            ctx.fillStyle = '#141418';
            ctx.fillRect(0, 0, S, S);
            const g = ctx.createRadialGradient(S * 0.5, S * 0.5, 4, S * 0.5, S * 0.5, S * 0.44);
            g.addColorStop(0, rgbCss(iris.r, iris.g, iris.b));
            g.addColorStop(0.72, rgbCss(iris.r * 0.85, iris.g * 0.85, iris.b * 0.85));
            g.addColorStop(1, rgbCss(darkIris.r, darkIris.g, darkIris.b));
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(S * 0.5, S * 0.5, S * 0.43, 0, Math.PI * 2);
            ctx.fill();

            // Pupil
            ctx.fillStyle = '#07080a';
            ctx.beginPath();
            if (pupilStyle === 'slit') {
                ctx.ellipse(S * 0.5, S * 0.5, S * 0.08, S * 0.30, 0, 0, Math.PI * 2);
            } else {
                ctx.arc(S * 0.5, S * 0.5, S * 0.21, 0, Math.PI * 2);
            }
            ctx.fill();

            // Crisp catchlight
            ctx.fillStyle = 'rgba(255,255,255,0.92)';
            ctx.beginPath();
            ctx.arc(S * 0.37, S * 0.36, S * 0.10, 0, Math.PI * 2);
            ctx.fill();
        }, { clamp: true });
    }

    function woodTex(baseHex, style = 'plank') {
        const key = `wood_${style}_${baseHex}`;
        return makeCanvasTex(key, 128, (ctx, S) => {
            const base = hexToRgb(baseHex);
            const dark = shadeRgb(base, 0.64);
            const light = shadeRgb(base, 1.18, 6);
            ctx.fillStyle = rgbCss(base.r, base.g, base.b);
            ctx.fillRect(0, 0, S, S);

            // Fine wood grain fibers
            for (let i = 0; i < 64; i++) {
                const y = (i / 64) * S;
                const c = hash2(i, 1, 149) > 0.5 ? light : dark;
                ctx.strokeStyle = rgbCss(c.r, c.g, c.b, 0.28);
                ctx.lineWidth = 1.2 + hash2(i, 2, 149) * 1.4;
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.bezierCurveTo(S * 0.33, y + (hash2(i, 3, 149) - 0.5) * 4, S * 0.66, y + (hash2(i, 4, 149) - 0.5) * 4, S, y);
                ctx.stroke();
            }

            if (style === 'plank') {
                // Horizontal plank seams + subtle end joints
                for (let p = 0; p < 4; p++) {
                    const y = p * (S / 4);
                    ctx.fillStyle = rgbCss(dark.r, dark.g, dark.b, 0.72);
                    ctx.fillRect(0, y, S, 2);
                    ctx.fillStyle = rgbCss(light.r, light.g, light.b, 0.25);
                    ctx.fillRect(0, y + 2, S, 1.5);
                }
            } else if (style === 'shingle') {
                const rows = 4, cols = 4;
                const rh = S / rows, cw = S / cols;
                for (let r = 0; r < rows; r++) {
                    ctx.fillStyle = rgbCss(dark.r, dark.g, dark.b, 0.75);
                    ctx.fillRect(0, r * rh, S, 2.5);
                    const off = (r % 2) * (cw * 0.5);
                    for (let c = 0; c <= cols; c++) {
                        ctx.fillRect((c * cw + off) % S, r * rh, 1.8, rh);
                    }
                }
            } else if (style === 'charred') {
                ctx.fillStyle = 'rgba(18,16,15,0.65)';
                ctx.fillRect(0, 0, S, S);
                for (let i = 0; i < 36; i++) {
                    const x = hash2(i, 5, 151) * S;
                    const y = hash2(i, 6, 151) * S;
                    ctx.strokeStyle = i % 5 === 0 ? 'rgba(245,95,22,0.75)' : 'rgba(6,6,6,0.9)';
                    ctx.lineWidth = 1.6;
                    ctx.beginPath();
                    ctx.moveTo(x, y);
                    ctx.lineTo(x + (hash2(i, 7, 151) - 0.5) * 20, y + (hash2(i, 8, 151) - 0.5) * 20);
                    ctx.stroke();
                }
            }
        });
    }

    function barkTex(species = 'oak', baseHex = 0x5c4028) {
        const key = `bark_${species}_${baseHex}`;
        return makeCanvasTex(key, 128, (ctx, S) => {
            const base = hexToRgb(baseHex);
            const dark = shadeRgb(base, 0.56);
            const light = shadeRgb(base, 1.20, 8);
            ctx.fillStyle = rgbCss(base.r, base.g, base.b);
            ctx.fillRect(0, 0, S, S);

            if (species === 'birch') {
                ctx.fillStyle = '#e5e0d4';
                ctx.fillRect(0, 0, S, S);
                for (let i = 0; i < 42; i++) {
                    const x = hash2(i, 1, 163) * S;
                    const y = hash2(i, 2, 163) * S;
                    const w = 10 + hash2(i, 3, 163) * 28;
                    const h = 1.8 + hash2(i, 4, 163) * 3.2;
                    ctx.fillStyle = i % 4 === 0 ? '#2b2622' : '#575049';
                    ctx.fillRect(x, y, w, h);
                }
                return;
            }

            // Vertical bark furrows
            const furrows = species === 'redwood' ? 38 : (species === 'pine' ? 24 : 30);
            for (let i = 0; i < furrows; i++) {
                const x = (i / furrows) * S + (hash2(i, 1, 167) - 0.5) * 4;
                ctx.strokeStyle = rgbCss(dark.r, dark.g, dark.b, 0.7);
                ctx.lineWidth = species === 'pine' ? 3.2 : 2.2;
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.bezierCurveTo(x + 4, S * 0.35, x - 4, S * 0.7, x + 2, S);
                ctx.stroke();
                ctx.strokeStyle = rgbCss(light.r, light.g, light.b, 0.3);
                ctx.lineWidth = 1.1;
                ctx.beginPath();
                ctx.moveTo(x + 2, 0);
                ctx.lineTo(x + 2, S);
                ctx.stroke();
            }

            if (species === 'swamp') {
                // Moss patches
                for (let i = 0; i < 18; i++) {
                    const x = hash2(i, 5, 173) * S;
                    const y = hash2(i, 6, 173) * S;
                    ctx.fillStyle = 'rgba(72,112,56,0.52)';
                    ctx.beginPath(); ctx.ellipse(x, y, 8, 12, 0, 0, Math.PI * 2); ctx.fill();
                }
            } else if (species === 'ancient') {
                // Glowing cyan-gold ancient sap veins
                ctx.strokeStyle = 'rgba(110,210,230,0.48)';
                ctx.lineWidth = 1.6;
                for (let i = 0; i < 4; i++) {
                    const x = 18 + i * 30;
                    ctx.beginPath();
                    ctx.moveTo(x, 0);
                    ctx.bezierCurveTo(x + 12, S * 0.4, x - 12, S * 0.7, x, S);
                    ctx.stroke();
                }
            }
        });
    }

    function foliageTex(baseHex, accentHex, style = 'broadleaf') {
        const key = `foliage_${style}_${baseHex}_${accentHex || 'none'}`;
        return makeCanvasTex(key, 128, (ctx, S) => {
            const base = hexToRgb(baseHex);
            const acc = accentHex !== undefined && accentHex !== null ? hexToRgb(accentHex) : shadeRgb(base, 1.26, 8);
            const dark = shadeRgb(base, 0.62);
            ctx.fillStyle = rgbCss(dark.r, dark.g, dark.b);
            ctx.fillRect(0, 0, S, S);

            const count = style === 'needle' ? 220 : 140;
            for (let i = 0; i < count; i++) {
                const x = hash2(i, 1, 181) * S;
                const y = hash2(i, 2, 181) * S;
                const ang = hash2(i, 3, 181) * Math.PI * 2;
                const pick = hash2(i, 4, 181);
                const c = pick < 0.3 ? dark : (pick > 0.68 ? acc : base);
                ctx.fillStyle = rgbCss(c.r, c.g, c.b, 0.85);
                ctx.save();
                ctx.translate(x, y);
                ctx.rotate(ang);
                if (style === 'needle') {
                    ctx.fillRect(-6, -1.3, 12, 2.6);
                } else {
                    ctx.beginPath();
                    ctx.ellipse(0, 0, 6.5, 3.8, 0, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.restore();
            }
        });
    }

    function metalTex(baseHex, style = 'iron') {
        const key = `metal_${style}_${baseHex}`;
        return makeCanvasTex(key, 128, (ctx, S) => {
            const base = hexToRgb(baseHex);
            const dark = shadeRgb(base, 0.66);
            const light = shadeRgb(base, 1.28, 12);
            ctx.fillStyle = rgbCss(base.r, base.g, base.b);
            ctx.fillRect(0, 0, S, S);

            if (style === 'steel' || style === 'brass') {
                // Brushed directional sheen
                for (let i = 0; i < 120; i++) {
                    const y = hash2(i, 1, 191) * S;
                    const c = hash2(i, 2, 191) > 0.5 ? light : dark;
                    ctx.strokeStyle = rgbCss(c.r, c.g, c.b, 0.24);
                    ctx.lineWidth = 1.2;
                    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke();
                }
            } else {
                // Hammered forged iron / aged bronze dimples
                for (let i = 0; i < 110; i++) {
                    const x = hash2(i, 3, 193) * S;
                    const y = hash2(i, 4, 193) * S;
                    const r = 3 + hash2(i, 5, 193) * 6;
                    const c = hash2(i, 6, 193) > 0.5 ? light : dark;
                    ctx.fillStyle = rgbCss(c.r, c.g, c.b, 0.22);
                    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
                }
            }
        });
    }

    function fabricTex(baseHex, accentHex, style = 'wool') {
        const key = `fabric_${style}_${baseHex}_${accentHex || 'none'}`;
        return makeCanvasTex(key, 128, (ctx, S) => {
            const base = hexToRgb(baseHex);
            const dark = shadeRgb(base, 0.78);
            const light = shadeRgb(base, 1.15, 6);
            ctx.fillStyle = rgbCss(base.r, base.g, base.b);
            ctx.fillRect(0, 0, S, S);

            if (style === 'quilt') {
                // Quilted diamond stitch pattern
                ctx.strokeStyle = rgbCss(dark.r, dark.g, dark.b, 0.55);
                ctx.lineWidth = 1.6;
                for (let i = -S; i < S * 2; i += 22) {
                    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + S, S); ctx.stroke();
                    ctx.beginPath(); ctx.moveTo(i, S); ctx.lineTo(i + S, 0); ctx.stroke();
                }
            } else if (style === 'straw') {
                for (let i = 0; i < 260; i++) {
                    const x = hash2(i, 1, 199) * S;
                    const y = hash2(i, 2, 199) * S;
                    const c = hash2(i, 3, 199) > 0.5 ? light : dark;
                    ctx.strokeStyle = rgbCss(c.r, c.g, c.b, 0.55);
                    ctx.lineWidth = 1.4;
                    ctx.beginPath();
                    ctx.moveTo(x, y);
                    ctx.lineTo(x + 14, y + (hash2(i, 4, 199) - 0.5) * 6);
                    ctx.stroke();
                }
            } else {
                // Woven twill / linen crosshatch
                const step = style === 'linen' ? 5 : 4;
                for (let i = 0; i < S; i += step) {
                    ctx.fillStyle = rgbCss(light.r, light.g, light.b, 0.16);
                    ctx.fillRect(i, 0, 1.5, S);
                    ctx.fillStyle = rgbCss(dark.r, dark.g, dark.b, 0.18);
                    ctx.fillRect(0, i, S, 1.5);
                }
            }
        });
    }

    function stoneTex(baseHex, accentHex, style = 'runestone') {
        const key = `stone_${style}_${baseHex}_${accentHex || 'none'}`;
        return makeCanvasTex(key, 128, (ctx, S) => {
            const base = hexToRgb(baseHex);
            const dark = shadeRgb(base, 0.62);
            const light = shadeRgb(base, 1.22, 8);
            ctx.fillStyle = rgbCss(base.r, base.g, base.b);
            ctx.fillRect(0, 0, S, S);

            // Mineral grain speckle
            for (let i = 0; i < 300; i++) {
                const x = hash2(i, 1, 211) * S;
                const y = hash2(i, 2, 211) * S;
                const c = hash2(i, 3, 211) > 0.5 ? light : dark;
                ctx.fillStyle = rgbCss(c.r, c.g, c.b, 0.24);
                ctx.fillRect(x, y, 2.5, 2.5);
            }

            if (style === 'brick' || style === 'runestone') {
                const rows = 4, rh = S / rows;
                ctx.strokeStyle = rgbCss(dark.r, dark.g, dark.b, 0.72);
                ctx.lineWidth = 2.2;
                for (let r = 0; r < rows; r++) {
                    const y = r * rh;
                    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke();
                    const off = (r % 2) * (S * 0.25);
                    for (let c = 0; c < 2; c++) {
                        const x = (c * S * 0.5 + off) % S;
                        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + rh); ctx.stroke();
                    }
                }
                if (style === 'runestone' && accentHex) {
                    const acc = hexToRgb(accentHex);
                    ctx.strokeStyle = rgbCss(acc.r, acc.g, acc.b, 0.65);
                    ctx.lineWidth = 1.8;
                    ctx.strokeRect(18, 18, S - 36, S - 36);
                    ctx.beginPath();
                    ctx.moveTo(S * 0.5, 24); ctx.lineTo(S * 0.5, S - 24);
                    ctx.moveTo(32, S * 0.5); ctx.lineTo(S - 32, S * 0.5);
                    ctx.stroke();
                }
            } else if (style === 'clay') {
                // Wheel-thrown pottery horizontal rings
                for (let y = 0; y < S; y += 6) {
                    const c = y % 12 === 0 ? light : dark;
                    ctx.strokeStyle = rgbCss(c.r, c.g, c.b, 0.22);
                    ctx.lineWidth = 1.8;
                    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke();
                }
            } else if (style === 'cobble' || style === 'moss_stone') {
                const rows = 4, rh = S / rows;
                ctx.strokeStyle = rgbCss(dark.r, dark.g, dark.b, 0.52);
                ctx.lineWidth = 2.0;
                for (let r = 0; r < rows; r++) {
                    const y = r * rh;
                    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke();
                    const off = (r % 2) * (S * 0.25);
                    for (let c = 0; c < 2; c++) {
                        const x = (c * S * 0.5 + off) % S;
                        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + rh); ctx.stroke();
                    }
                }
                if (style === 'moss_stone') {
                    for (let i = 0; i < 14; i++) {
                        const x = hash2(i, 9, 223) * S;
                        const y = hash2(i, 10, 223) * S;
                        ctx.fillStyle = 'rgba(76,120,58,0.45)';
                        ctx.beginPath(); ctx.arc(x, y, 6 + hash2(i, 11, 223) * 8, 0, Math.PI * 2); ctx.fill();
                    }
                }
            }
        });
    }

    function coralTex(baseHex, accentHex, style = 'branch') {
        const key = `coral_${style}_${baseHex}_${accentHex || 'none'}`;
        return makeCanvasTex(key, 128, (ctx, S) => {
            const base = hexToRgb(baseHex);
            const acc = accentHex !== undefined && accentHex !== null ? hexToRgb(accentHex) : shadeRgb(base, 1.32, 16);
            const dark = shadeRgb(base, 0.55);
            ctx.fillStyle = rgbCss(base.r, base.g, base.b);
            ctx.fillRect(0, 0, S, S);

            if (style === 'brain') {
                for (let y = 8; y < S; y += 16) {
                    ctx.strokeStyle = rgbCss(dark.r, dark.g, dark.b, 0.85);
                    ctx.lineWidth = 4.5;
                    ctx.beginPath();
                    ctx.moveTo(0, y);
                    for (let x = 0; x <= S; x += 16) {
                        ctx.lineTo(x, y + Math.sin(x * 0.18 + y) * 5.5);
                    }
                    ctx.stroke();
                    ctx.strokeStyle = rgbCss(acc.r, acc.g, acc.b, 0.7);
                    ctx.lineWidth = 2.0;
                    ctx.stroke();
                }
            } else {
                // Porous coral polyps
                for (let i = 0; i < 110; i++) {
                    const x = hash2(i, 1, 239) * S;
                    const y = hash2(i, 2, 239) * S;
                    const r = 2.2 + hash2(i, 3, 239) * 3.0;
                    ctx.fillStyle = rgbCss(dark.r, dark.g, dark.b, 0.52);
                    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
                    ctx.strokeStyle = rgbCss(acc.r, acc.g, acc.b, 0.65);
                    ctx.lineWidth = 1.0;
                    ctx.stroke();
                }
            }
        });
    }

    // ------------------------------------------------------------------------
    // 3. MATERIAL FACTORY (CACHED OR CLONABLE FOR HIT-FLASH)
    // ------------------------------------------------------------------------
    function makeMat(kind, baseHex, opts = {}) {
        const style = opts.style || 'default';
        const accent = opts.accent !== undefined ? opts.accent : null;
        let map = null;
        if (kind === 'fur') map = furTex(baseHex, accent, style === 'default' ? 'short' : style);
        else if (kind === 'hide') map = hideTex(baseHex, style === 'default' ? 'elephant' : style);
        else if (kind === 'scales') map = scalesTex(baseHex, accent, style === 'default' ? 'reptile' : style);
        else if (kind === 'feathers') map = feathersTex(baseHex, accent, style === 'default' ? 'plumage' : style);
        else if (kind === 'marine') map = marineSkinTex(baseHex, accent);
        else if (kind === 'eye') map = eyeTex(baseHex, style === 'default' ? 'round' : style);
        else if (kind === 'wood') map = woodTex(baseHex, style === 'default' ? 'plank' : style);
        else if (kind === 'bark') map = barkTex(style === 'default' ? 'oak' : style, baseHex);
        else if (kind === 'foliage') map = foliageTex(baseHex, accent, style === 'default' ? 'broadleaf' : style);
        else if (kind === 'metal') map = metalTex(baseHex, style === 'default' ? 'iron' : style);
        else if (kind === 'fabric') map = fabricTex(baseHex, accent, style === 'default' ? 'wool' : style);
        else if (kind === 'stone') map = stoneTex(baseHex, accent, style === 'default' ? 'runestone' : style);
        else if (kind === 'coral') map = coralTex(baseHex, accent, style === 'default' ? 'branch' : style);

        const usePhong = opts.phong || kind === 'metal' || kind === 'eye' || kind === 'marine' || (kind === 'scales' && (style === 'fish' || style === 'chitin'));
        const params = {
            color: 0xffffff, // texture carries the rich color directly (zero muddy double-tint!)
            map: map
        };
        if (opts.tint !== undefined) params.color = opts.tint;
        if (opts.emissive !== undefined) params.emissive = opts.emissive;
        if (opts.emissiveIntensity !== undefined) params.emissiveIntensity = opts.emissiveIntensity;
        if (opts.transparent) { params.transparent = true; params.opacity = opts.opacity !== undefined ? opts.opacity : 0.85; }
        if (opts.side !== undefined) params.side = opts.side;
        if (usePhong) {
            params.shininess = opts.shininess !== undefined ? opts.shininess : (kind === 'eye' ? 110 : (kind === 'metal' ? 68 : 48));
            params.specular = opts.specular !== undefined ? opts.specular : (kind === 'metal' ? 0x99aabb : 0x55606e);
        }

        // If caller needs a unique instance (e.g., hit-flash material on a mob), don't share from cache
        if (opts.unique) {
            return usePhong ? new THREE.MeshPhongMaterial(params) : new THREE.MeshLambertMaterial(params);
        }

        const cacheKey = JSON.stringify([kind, baseHex, style, accent, opts.tint, opts.emissive, opts.emissiveIntensity, opts.transparent, opts.opacity, opts.side, usePhong, opts.shininess]);
        if (matCache.has(cacheKey)) return matCache.get(cacheKey);
        const m = usePhong ? new THREE.MeshPhongMaterial(params) : new THREE.MeshLambertMaterial(params);
        matCache.set(cacheKey, m);
        return m;
    }

    // ------------------------------------------------------------------------
    // 4. SCULPTED PRIMITIVE BUILDERS (AUTO UV-SCALED)
    // ------------------------------------------------------------------------
    function addBox(parent, w, h, d, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shadow = true, density = 1.6) {
        const m = new THREE.Mesh(boxGeo(w, h, d, density), mat);
        m.position.set(x, y, z);
        if (rx || ry || rz) m.rotation.set(rx, ry, rz);
        m.castShadow = shadow;
        m.receiveShadow = true;
        if (parent) parent.add(m);
        return m;
    }

    function addCyl(parent, rTop, rBot, h, segs, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shadow = true, density = 1.6) {
        const m = new THREE.Mesh(cylGeo(rTop, rBot, h, segs || 12, density), mat);
        m.position.set(x, y, z);
        if (rx || ry || rz) m.rotation.set(rx, ry, rz);
        m.castShadow = shadow;
        m.receiveShadow = true;
        if (parent) parent.add(m);
        return m;
    }

    function addCone(parent, r, h, segs, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shadow = true, density = 1.6) {
        const m = new THREE.Mesh(coneGeo(r, h, segs || 12, density), mat);
        m.position.set(x, y, z);
        if (rx || ry || rz) m.rotation.set(rx, ry, rz);
        m.castShadow = shadow;
        m.receiveShadow = true;
        if (parent) parent.add(m);
        return m;
    }

    function addSphere(parent, r, ws, hs, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, shadow = true) {
        const m = new THREE.Mesh(sphereBoxGeo(r, 1.6), mat);
        m.position.set(x, y, z);
        m.scale.set(sx, sy, sz);
        m.castShadow = shadow;
        m.receiveShadow = true;
        if (parent) parent.add(m);
        return m;
    }

    function addLathe(parent, pairs, segs, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, shadow = true) {
        const pts = pairs.map((p) => new THREE.Vector2(Math.max(0.001, p[0]), p[1]));
        const m = new THREE.Mesh(new THREE.LatheGeometry(pts, segs || 16), mat);
        m.position.set(x, y, z);
        if (rx || ry || rz) m.rotation.set(rx, ry, rz);
        m.scale.set(sx, sy, sz);
        m.castShadow = shadow;
        m.receiveShadow = true;
        if (parent) parent.add(m);
        return m;
    }

    function addFin(parent, pts2D, thickness, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shadow = true) {
        const shape = new THREE.Shape();
        shape.moveTo(pts2D[0][0], pts2D[0][1]);
        for (let i = 1; i < pts2D.length; i++) shape.lineTo(pts2D[i][0], pts2D[i][1]);
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: true, bevelThickness: thickness * 0.25, bevelSize: thickness * 0.2, bevelSegments: 1 });
        geo.translate(0, 0, -thickness * 0.5);
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z);
        if (rx || ry || rz) m.rotation.set(rx, ry, rz);
        m.castShadow = shadow;
        m.receiveShadow = true;
        if (parent) parent.add(m);
        return m;
    }

    window.AE.MT = {
        scaleBoxUVs,
        scaleCylUVs,
        boxGeo,
        cylGeo,
        coneGeo,
        fixGroupUVs,
        furTex,
        hideTex,
        scalesTex,
        feathersTex,
        marineSkinTex,
        eyeTex,
        woodTex,
        barkTex,
        foliageTex,
        metalTex,
        fabricTex,
        stoneTex,
        coralTex,
        mat: makeMat,
        addBox,
        addCyl,
        addCone,
        addSphere,
        addLathe,
        addFin
    };
})();
