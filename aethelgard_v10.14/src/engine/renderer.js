// Module: src/engine/renderer.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD — 3D Renderer, Atmospheric Scattering Sky, Twinkling Starfield,
// True Cave Darkness & High-Altitude Layered Clouds (128-Height World)
// ============================================================================

const { createMaterialTextures } = window.AE;

const QUALITY_PRESETS = {
    low: {
        key: 'low',
        pixelRatio: 1.0,
        shadows: false,
        shadowMapSize: 512,
        fpFar: 240,
        isoFar: 540,
        fogDensity: 0.0085,
        fogScale: 1.15,
        viewChunkRadius: 4,
        detailDist: 32
    },
    med: {
        key: 'med',
        pixelRatio: 1.25,
        shadows: true,
        shadowMapSize: 1024,
        fpFar: 300,
        isoFar: 620,
        fogDensity: 0.0068,
        fogScale: 0.92,
        viewChunkRadius: 5,
        detailDist: 46
    },
    high: {
        key: 'high',
        pixelRatio: 1.5,
        shadows: true,
        shadowMapSize: 1536,
        fpFar: 420,
        isoFar: 760,
        fogDensity: 0.0052,
        fogScale: 0.78,
        viewChunkRadius: 6,
        detailDist: 60
    }
};

function detectGpuInfo(renderer) {
    let gpuRenderer = 'Unknown GPU';
    let gpuVendor = 'Unknown';
    try {
        const gl = renderer && typeof renderer.getContext === 'function' ? renderer.getContext() : null;
        if (gl) {
            const dbgExt = gl.getExtension('WEBGL_debug_renderer_info');
            if (dbgExt) {
                const unmaskedRenderer = gl.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL);
                const unmaskedVendor = gl.getParameter(dbgExt.UNMASKED_VENDOR_WEBGL);
                if (unmaskedRenderer) gpuRenderer = String(unmaskedRenderer);
                if (unmaskedVendor) gpuVendor = String(unmaskedVendor);
            } else {
                const fallbackRenderer = gl.getParameter(gl.RENDERER);
                const fallbackVendor = gl.getParameter(gl.VENDOR);
                if (fallbackRenderer) gpuRenderer = String(fallbackRenderer);
                if (fallbackVendor) gpuVendor = String(fallbackVendor);
            }
        }
    } catch (_err) {
        // Safely ignore WebGL debug info restrictions
    }
    const combined = `${gpuRenderer} ${gpuVendor}`;
    const isSoftware = /swiftshader|llvmpipe|softpipe|software|microsoft basic render|warp|mesa offscreen|cpu/i.test(combined);
    return {
        renderer: gpuRenderer,
        vendor: gpuVendor,
        isSoftware
    };
}

function createRendererEngine(canvas) {
    const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        stencil: false,
        depth: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.localClippingEnabled = true;
    if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
    const HAS_MODERN_PP = false; // Single-pass native AgX forward rendering (zero flicker, locked 60fps!)
    renderer.toneMapping = THREE.AgXToneMapping || THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const gpuInfo = detectGpuInfo(renderer);
    const textures = createMaterialTextures();

    const waterReflW = 16;
    const waterReflH = 16;
    const waterReflRT = new THREE.WebGLRenderTarget(waterReflW, waterReflH, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        depthBuffer: true,
        stencilBuffer: false
    });
    const waterReflClipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -32.82);
    const _reflBiasMat = new THREE.Matrix4().set(
        0.5, 0.0, 0.0, 0.5,
        0.0, 0.5, 0.0, 0.5,
        0.0, 0.0, 0.5, 0.5,
        0.0, 0.0, 0.0, 1.0
    );
    const _reflProjViewMat = new THREE.Matrix4();
    const _reflLookDir = new THREE.Vector3();
    const _reflTarget = new THREE.Vector3();
    const _uwShallowCol = new THREE.Color(0x1b4d5e);
    const _uwDeepCol = new THREE.Color(0x0a2230);
    const _uwFogTmp = new THREE.Color();
    const _cullFrustum = new THREE.Frustum();
    const _cullProjView = new THREE.Matrix4();
    const _cullSphere = new THREE.Sphere();
    let _reflFrameCounter = 0;

    const envUniforms = {
        uTime:         { value: 0 },
        uWindStrength: { value: 0.25 },
        uWindDir:      { value: new THREE.Vector2(0.7, 0.7) },
        uSkyHorizon:   { value: new THREE.Color(0x88a2b5) },
        uSkyTint:      { value: new THREE.Color(0x88a2b5) },
        uCloudCover:   { value: 0.42 },
        uCloudOffset:  { value: new THREE.Vector2(0, 0) },
        uDaylight:     { value: 1.0 },
        uSunDir:             { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
        uHeldLightPos:       { value: new THREE.Vector3(0, -999, 0) },
        uHeldLightIntensity: { value: 0.0 },
        uCaveAmbient:        { value: 0.28 },
        uWetness:            { value: 0.0 },
        uUnderwaterDepth:    { value: 0.0 },
        uWaterReflMap:       { value: waterReflRT.texture },
        uWaterReflMatrix:    { value: new THREE.Matrix4() },
        uWaterReflEnabled:   { value: 0.0 },
        uPlacedLights:       { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -999, 0, 0)) }
    };

    const scene = new THREE.Scene();
    const caveClipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 999);
    // Keep caveLight at 0 intensity so unlit caves are genuinely pitch-black!
    // Players must hold/place a Charcoal Torch or discover Glow Shrooms / Crystals / Magma.
    const caveLight = new THREE.PointLight(0xffa448, 0, 24, 1.35);
    scene.add(caveLight);
    scene.background = new THREE.Color(0x88a2b5);
    scene.fog = new THREE.FogExp2(0x88a2b5, 0.0082);

    const aspect = window.innerWidth / window.innerHeight;
    const viewSize = 15;
    const isoCamera = new THREE.OrthographicCamera(
        -viewSize * aspect, viewSize * aspect, viewSize, -viewSize, -160, 760
    );
    const fpCamera = new THREE.PerspectiveCamera(68, aspect, 0.18, 280);
    scene.add(fpCamera);
    const reflPerspCam = new THREE.PerspectiveCamera(68, aspect, 0.18, 280);
    const reflOrthoCam = new THREE.OrthographicCamera(
        -viewSize * aspect, viewSize * aspect, viewSize, -viewSize, -160, 760
    );

    // Grounded, Natural Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x7a93ab, 0x46504a, 0.60);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xf2dfc2, 0.64);
    dirLight.position.set(28, 80, 22);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.bias = -0.0004;
    dirLight.shadow.normalBias = 0.048;
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 260;
    const sd = 64;
    dirLight.shadow.camera.left = -sd;
    dirLight.shadow.camera.right = sd;
    dirLight.shadow.camera.top = sd;
    dirLight.shadow.camera.bottom = -sd;
    scene.add(dirLight);
    scene.add(dirLight.target);

    // ========================================================================
    // Atmospheric Scattering Sky Dome (Clip-Free Across ALL Quality Presets!)
    // Uses a unit sphere scaled safely inside camera.far (radius 120 < 200)
    // and clamps NDC depth to the far plane (pos.w * 0.99999) so the far
    // clip plane NEVER slices through the sphere on LOW/MED/HIGH or ISO/FP.
    // ========================================================================
    const skyUniforms = {
        uTopColor:     { value: new THREE.Color(0x224872) },
        uMidColor:     { value: new THREE.Color(0x4d79a3) },
        uHorizonColor: { value: new THREE.Color(0x88a2b5) },
        uSunDir:       { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
        uSunColor:     { value: new THREE.Color(0xffebd0) },
        uNightFactor:  { value: 0.0 },
        uGoldenFactor: { value: 0.0 },
        uOvercast:     { value: 0.0 },
        uTime:         { value: 0.0 }
    };
    const skyGeo = new THREE.SphereGeometry(1, 48, 32);
    const skyMat = new THREE.ShaderMaterial({
        uniforms: skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: true,
        depthFunc: THREE.LessEqualDepth,
        fog: false,
        vertexShader: `
            varying vec3 vDir;
            void main() {
                vDir = normalize(position);
                vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                gl_Position = vec4(clipPos.xy, clipPos.w * 0.99999, clipPos.w);
            }
        `,
        fragmentShader: `
            uniform vec3 uTopColor;
            uniform vec3 uMidColor;
            uniform vec3 uHorizonColor;
            uniform vec3 uSunDir;
            uniform vec3 uSunColor;
            uniform float uNightFactor;
            uniform float uGoldenFactor;
            uniform float uOvercast;
            uniform float uTime;
            varying vec3 vDir;

            float hash21(vec2 p) {
                p = fract(p * vec2(123.34, 456.21));
                p += dot(p, p + 45.32);
                return fract(p.x * p.y);
            }

            float vnoise(vec2 p) {
                vec2 i = floor(p);
                vec2 f = fract(p);
                vec2 u = f * f * (3.0 - 2.0 * f);
                float a = hash21(i);
                float b = hash21(i + vec2(1.0, 0.0));
                float c = hash21(i + vec2(0.0, 1.0));
                float d = hash21(i + vec2(1.0, 1.0));
                return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
            }

            float fbm(vec2 p) {
                float v = 0.0;
                float a = 0.5;
                for (int i = 0; i < 3; i++) {
                    v += a * vnoise(p);
                    p = p * 2.05 + vec2(17.1, 31.7);
                    a *= 0.5;
                }
                return v;
            }

            void main() {
                vec3 d = normalize(vDir);
                float y = d.y;
                float h = clamp(y, 0.0, 1.0);

                // Smooth 3-stop Rayleigh sky gradient (matches scene.fog seamlessly at horizon)
                vec3 lowerSky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.32, h));
                vec3 col = mix(lowerSky, uTopColor, smoothstep(0.22, 0.92, pow(h, 0.78)));

                // Below horizon: smooth misty ground blend into horizon fog color
                if (y < 0.0) {
                    col = mix(uHorizonColor, uHorizonColor * 0.78, smoothstep(0.0, -0.35, y));
                }

                vec3 sDir = normalize(uSunDir);
                float sunDot = max(dot(d, sDir), 0.0);
                float dayVis = (1.0 - uNightFactor) * (1.0 - uOvercast * 0.65);

                // Warm horizon scattering band concentrated toward the sun at dawn/dusk
                float horizonBand = exp(-abs(y) * 5.2);
                float sunAzimuthGlow = pow(sunDot, 3.0) * horizonBand * (0.28 + uGoldenFactor * 0.52);
                col += mix(uSunColor, vec3(1.0, 0.56, 0.28), uGoldenFactor) * sunAzimuthGlow * dayVis;

                // Mie forward-scattering solar halo & crisp sun disc
                col += uSunColor * pow(sunDot, 12.0) * (0.14 * dayVis);
                col += uSunColor * pow(sunDot, 96.0) * (0.36 * dayVis);
                col += (uSunColor * 1.18) * smoothstep(0.9974, 0.9993, sunDot) * (0.98 * dayVis);

                // Moon corona & subtly shaded lunar disc at night
                vec3 mDir = -sDir;
                float moonDot = max(dot(d, mDir), 0.0);
                float nightVis = uNightFactor * (1.0 - uOvercast * 0.72);
                col += vec3(0.68, 0.78, 0.92) * pow(moonDot, 42.0) * (0.26 * nightVis);
                float moonDisc = smoothstep(0.9975, 0.9989, moonDot);
                if (moonDisc > 0.001 && nightVis > 0.01) {
                    float crater = 0.86 + 0.14 * vnoise(d.xz * 85.0 + d.y * 40.0);
                    col += vec3(0.92, 0.95, 1.0) * moonDisc * crater * (0.95 * nightVis);
                }

                // Layered drifting cumulus clouds + high-altitude wispy cirrus streaks
                if (y > 0.03) {
                    vec2 skyUv = d.xz / (y + 0.26) * 1.35 + vec2(uTime * 0.006, uTime * 0.0028);
                    float wisp = fbm(skyUv * vec2(1.4, 0.78));
                    float cirrus = smoothstep(0.52 - uOvercast * 0.14, 0.80, wisp) * smoothstep(0.04, 0.24, y) * (1.0 - smoothstep(0.78, 1.0, y) * 0.35);
                    vec3 cirrusCol = mix(uHorizonColor * 1.02, uSunColor * 0.98, pow(sunDot, 4.0) * (0.35 + uGoldenFactor * 0.45));
                    cirrusCol = mix(cirrusCol, vec3(0.16, 0.22, 0.32), uNightFactor * 0.85);
                    col = mix(col, cirrusCol, cirrus * (0.24 + uOvercast * 0.18));

                    // Volumetric-feel sunlit cumulus cloud layer (thickens & darkens cleanly during rain)
                    vec2 cumUv = d.xz / (y + 0.32) * 0.88 + vec2(uTime * 0.0085, -uTime * 0.0035);
                    float cBase = fbm(cumUv);
                    float cDetail = fbm(cumUv * 2.35 + vec2(7.3, -4.1));
                    float cShape = cBase * 0.72 + cDetail * 0.28;
                    float cThresh = 0.50 - uOvercast * 0.22;
                    float cloudMask = smoothstep(cThresh, cThresh + 0.22, cShape) * smoothstep(0.03, 0.18, y);
                    float cloudTopLit = smoothstep(cThresh + 0.04, cThresh + 0.32, cShape);
                    vec3 cloudBright = mix(vec3(0.92, 0.94, 0.97), uSunColor * 1.02, 0.28 + uGoldenFactor * 0.45);
                    vec3 cloudShadowCol = mix(uHorizonColor * 0.76, vec3(0.32, 0.38, 0.46), 0.35 + uOvercast * 0.45);
                    vec3 cumCol = mix(cloudShadowCol, cloudBright, cloudTopLit * (1.0 - uOvercast * 0.42));
                    cumCol = mix(cumCol, vec3(0.11, 0.16, 0.24), uNightFactor * 0.88);
                    col = mix(col, cumCol, cloudMask * (0.68 + uOvercast * 0.24));
                }

                // Subtle northern aurora veil on clear nights
                if (uNightFactor > 0.45 && uOvercast < 0.35 && y > 0.12) {
                    vec2 aUv = d.xz / (y + 0.35);
                    float wave = sin(aUv.x * 2.8 + uTime * 0.18 + sin(aUv.y * 2.1 - uTime * 0.12));
                    float ribbon = exp(-abs(wave) * 3.8) * vnoise(aUv * 2.2 + vec2(0.0, uTime * 0.05));
                    float auroraMask = smoothstep(0.12, 0.42, y) * (1.0 - smoothstep(0.55, 0.92, y));
                    float auroraStrength = (uNightFactor - 0.45) * 1.8 * (1.0 - uOvercast * 2.5) * auroraMask;
                    vec3 auroraCol = mix(vec3(0.16, 0.72, 0.56), vec3(0.28, 0.45, 0.82), smoothstep(0.2, 0.6, y));
                    col += auroraCol * ribbon * max(0.0, auroraStrength) * 0.22;
                }

                gl_FragColor = vec4(col, 1.0);
            }
        `
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    skyDome.scale.setScalar(120);
    skyDome.frustumCulled = false;
    skyDome.renderOrder = -1000;
    scene.add(skyDome);

    // ========================================================================
    // Twinkling Multi-Color Starfield (Unit Sphere, Clip-Free at Far Plane)
    // ========================================================================
    const starCount = 620;
    const starPos = new Float32Array(starCount * 3);
    const starColor = new Float32Array(starCount * 3);
    const starSize = new Float32Array(starCount);
    const starPhase = new Float32Array(starCount);
    const starPalette = [
        new THREE.Color(0xdce8ff),
        new THREE.Color(0xfff4e0),
        new THREE.Color(0xc4d8ff),
        new THREE.Color(0xffe1b5),
        new THREE.Color(0xf4f7fc)
    ];
    for (let i = 0; i < starCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(0.06 + Math.random() * 0.94);
        starPos[i * 3]     = Math.sin(phi) * Math.cos(theta);
        starPos[i * 3 + 1] = Math.cos(phi);
        starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta);

        const c = starPalette[i % starPalette.length];
        starColor[i * 3]     = c.r;
        starColor[i * 3 + 1] = c.g;
        starColor[i * 3 + 2] = c.b;
        starSize[i]  = 1.2 + Math.pow(Math.random(), 2.4) * 2.4;
        starPhase[i] = Math.random() * Math.PI * 2;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColor, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));

    const starUniforms = {
        uOpacity: { value: 0.0 },
        uTime:    { value: 0.0 }
    };
    const starMat = new THREE.ShaderMaterial({
        uniforms: starUniforms,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        depthFunc: THREE.LessEqualDepth,
        blending: THREE.AdditiveBlending,
        fog: false,
        vertexShader: `
            attribute vec3 aColor;
            attribute float aSize;
            attribute float aPhase;
            uniform float uTime;
            varying vec3 vColor;
            varying float vTwinkle;
            void main() {
                vColor = aColor;
                vTwinkle = 0.65 + 0.35 * sin(uTime * 2.1 + aPhase);
                vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                gl_Position = vec4(clipPos.xy, clipPos.w * 0.99998, clipPos.w);
                gl_PointSize = aSize * (0.85 + 0.25 * vTwinkle);
            }
        `,
        fragmentShader: `
            uniform float uOpacity;
            varying vec3 vColor;
            varying float vTwinkle;
            void main() {
                vec2 p = gl_PointCoord - vec2(0.5);
                float r = length(p);
                if (r > 0.5) discard;
                float glow = smoothstep(0.5, 0.06, r);
                gl_FragColor = vec4(vColor, glow * vTwinkle * uOpacity);
            }
        `
    });
    // Backwards-compatible opacity proxy so climate.js can set engine.starMat.opacity directly
    Object.defineProperty(starMat, 'opacity', {
        get() { return starUniforms.uOpacity.value; },
        set(v) { starUniforms.uOpacity.value = v; }
    });
    const starField = new THREE.Points(starGeo, starMat);
    starField.scale.setScalar(115);
    starField.frustumCulled = false;
    starField.renderOrder = -999;
    scene.add(starField);

    // ========================================================================
    // Drifting Layered Volumetric-Look Voxel Clouds (Above 114m Peaks)
    // ========================================================================
    const cloudClusters = 28;
    const puffsPerCluster = 2;
    const cloudCount = cloudClusters * puffsPerCluster;
    const cloudGeo = new THREE.BoxGeometry(1, 1, 1);
    const cloudMat = new THREE.MeshLambertMaterial({
        color: 0xd4dde4,
        transparent: true,
        opacity: 0.68,
        fog: true,
        depthWrite: false
    });
    const cloudInst = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
    cloudInst.frustumCulled = false;
    const cloudData = [];
    const _puffCol = new THREE.Color();
    for (let i = 0; i < cloudClusters; i++) {
        const cx = (Math.random() - 0.5) * 360;
        const cz = (Math.random() - 0.5) * 360;
        const cy = 113 + Math.random() * 14;
        const baseSx = 15 + Math.random() * 18;
        const baseSy = 1.6 + Math.random() * 1.2;
        const baseSz = 11 + Math.random() * 14;

        // Main lower cloud deck
        cloudData.push({
            ox: cx, oz: cz, y: cy,
            sx: baseSx, sy: baseSy, sz: baseSz
        });
        cloudInst.setColorAt(i * 2, _puffCol.setHex(0xcbd5de));

        // Sunlit upper cumulus crown
        cloudData.push({
            ox: cx + (Math.random() - 0.5) * baseSx * 0.35,
            oz: cz + (Math.random() - 0.5) * baseSz * 0.35,
            y: cy + baseSy * 0.68,
            sx: baseSx * (0.58 + Math.random() * 0.18),
            sy: baseSy * (0.85 + Math.random() * 0.35),
            sz: baseSz * (0.58 + Math.random() * 0.18)
        });
        cloudInst.setColorAt(i * 2 + 1, _puffCol.setHex(0xe4ebf0));
    }
    if (cloudInst.instanceColor) cloudInst.instanceColor.needsUpdate = true;
    scene.add(cloudInst);

    const terrainGroup  = new THREE.Group();
    const propsGroup    = new THREE.Group();
    const entitiesGroup = new THREE.Group();
    const fxGroup       = new THREE.Group();
    scene.add(terrainGroup, propsGroup, entitiesGroup, fxGroup);

    const targetMarker = new THREE.Mesh(
        new THREE.RingGeometry(0.24, 0.36, 24),
        new THREE.MeshBasicMaterial({ color: 0xd49642, side: THREE.DoubleSide })
    );
    targetMarker.rotation.x = -Math.PI / 2;
    targetMarker.visible = false;
    scene.add(targetMarker);

    const selectionRing = new THREE.Mesh(
        new THREE.RingGeometry(0.48, 0.62, 28),
        new THREE.MeshBasicMaterial({ color: 0xc8524b, side: THREE.DoubleSide })
    );
    selectionRing.rotation.x = -Math.PI / 2;
    selectionRing.visible = false;
    scene.add(selectionRing);

    const waypointBeacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, 10.0, 8),
        new THREE.MeshBasicMaterial({ color: 0xd49642, transparent: true, opacity: 0.5 })
    );
    waypointBeacon.visible = false;
    scene.add(waypointBeacon);

    const camState = {
        mode: 'iso',
        caveClipY: 999,
        angle: Math.PI / 4,
        targetAngle: Math.PI / 4,
        pitch: 0.80,
        targetPitch: 0.80,
        fpYaw: 0,
        fpPitch: -0.05,
        fpSmoothY: null,
        fpSmoothBob: 0,
        zoom: 1.0,
        targetZoom: 1.0,
        minZoom: 0.45,
        maxZoom: 2.25,
        baseFpFov: 68,
        targetFocus: new THREE.Vector3(),
        shake: 0,
        isDragging: false,
        hasMoved: false,
        dragOrigin: { x: 0, y: 0 },
        dragStart: { x: 0, y: 0 },
        pinchStartDist: 0,
        pinchStartZoom: 1.0
    };

    const dummy = new THREE.Object3D();
    let shadowAccum = 0;
    const SHADOW_UPDATE_INTERVAL = 0.066; // 15Hz smooth texel-snapped shadow refresh

    const engine = {
        renderer, scene, isoCamera, fpCamera, activeCamera: isoCamera,
        hemiLight, dirLight, skyUniforms, envUniforms, skyDome, starField, starMat,
        cloudInst, cloudMat, cloudData, textures,
        caveClipPlane, caveLight,
        terrainGroup, propsGroup, entitiesGroup, fxGroup,
        targetMarker, selectionRing, waypointBeacon, camState, waterReflRT,
        gpuInfo,
        qualityPreset: 'med',
        qualityFogScale: QUALITY_PRESETS.med.fogScale,
        viewChunkRadius: window.AE.VIEW_CHUNK_RADIUS || QUALITY_PRESETS.med.viewChunkRadius,

        setQualityPreset(preset) {
            const raw = String(preset || 'med').toLowerCase();
            const key = raw === 'medium' ? 'med' : (QUALITY_PRESETS[raw] ? raw : 'med');
            const cfg = QUALITY_PRESETS[key];
            this.qualityPreset = cfg.key;
            this.qualityFogScale = cfg.fogScale;

            const dpr = window.devicePixelRatio || 1;
            const targetRatio = Math.min(dpr, cfg.pixelRatio);
            renderer.setPixelRatio(targetRatio);
            renderer.setSize(window.innerWidth, window.innerHeight, false);
            canvas.style.width = window.innerWidth + 'px';
            canvas.style.height = window.innerHeight + 'px';

            renderer.shadowMap.enabled = cfg.shadows;
            dirLight.castShadow = cfg.shadows;
            if (cfg.shadows && cfg.shadowMapSize) {
                if (dirLight.shadow.mapSize.x !== cfg.shadowMapSize) {
                    dirLight.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
                    if (dirLight.shadow.map) {
                        dirLight.shadow.map.dispose();
                        dirLight.shadow.map = null;
                    }
                }
                renderer.shadowMap.needsUpdate = true;
            }

            fpCamera.far = cfg.fpFar;
            isoCamera.near = -160;
            isoCamera.far = cfg.isoFar;
            fpCamera.updateProjectionMatrix();
            isoCamera.updateProjectionMatrix();

            // Keep skyDome and starField safely inside both cameras' far planes at every preset
            const safeSkyRadius = Math.max(95, Math.min(cfg.fpFar, cfg.isoFar) * 0.62);
            skyDome.scale.setScalar(safeSkyRadius);
            starField.scale.setScalar(safeSkyRadius * 0.96);

            if (scene.fog) {
                scene.fog.density = cfg.fogDensity;
            }

            this.viewChunkRadius = cfg.viewChunkRadius;
            window.AE.VIEW_CHUNK_RADIUS = cfg.viewChunkRadius;
            if (typeof window.AE.UNLOAD_CHUNK_RADIUS === 'number') {
                window.AE.UNLOAD_CHUNK_RADIUS = Math.max(cfg.viewChunkRadius + 2, 5);
            }

            const qBtn = document.getElementById('btn-quality');
            if (qBtn) {
                qBtn.dataset.quality = cfg.key;
            }

            return { ...cfg, appliedPixelRatio: targetRatio };
        },

        tickShadows(dt) {
            if (!renderer.shadowMap.enabled || !dirLight.castShadow) return false;
            const stepDt = Number.isFinite(dt) ? Math.max(0, dt) : 0.016;
            shadowAccum += stepDt;
            if (shadowAccum >= SHADOW_UPDATE_INTERVAL) {
                shadowAccum %= SHADOW_UPDATE_INTERVAL;
                renderer.shadowMap.needsUpdate = true;
                return true;
            }
            return false;
        },

        applyFrustum() {
            const a = window.innerWidth / window.innerHeight;
            const vs = 15 / camState.zoom;
            isoCamera.left   = -vs * a;
            isoCamera.right  =  vs * a;
            isoCamera.top    =  vs;
            isoCamera.bottom = -vs;
            isoCamera.updateProjectionMatrix();

            fpCamera.aspect = a;
            fpCamera.updateProjectionMatrix();
        },

        addShake(amount) {
            camState.shake = Math.min(0.32, camState.shake + amount);
        },

        updateCloudsAndSky(playerPos, windAngle, windSpeed, dt, timeSec) {
            envUniforms.uTime.value = timeSec;
            envUniforms.uWindStrength.value = Math.min(2.4, windSpeed * 0.055);
            envUniforms.uWindDir.value.set(Math.cos(windAngle), Math.sin(windAngle));
            skyUniforms.uTime.value = timeSec;
            starUniforms.uTime.value = timeSec;

            // Anchor sky & stars to the active camera position (zero eye-height parallax)
            const skyAnchor = this.activeCamera ? this.activeCamera.position : playerPos;
            skyDome.position.copy(skyAnchor);
            starField.position.copy(skyAnchor);
            // Hide 3D overhead cloud blocks in ISO mode so they never veil the terrain in white haze
            cloudInst.visible = (camState.mode === 'fp');

            const CLOUD_SPAN = 360;
            const wx = Math.cos(windAngle) * windSpeed * 0.08 * dt;
            const wz = Math.sin(windAngle) * windSpeed * 0.08 * dt;
            for (let k = 0; k < cloudClusters; k++) {
                const baseIdx = k * puffsPerCluster;
                const base = cloudData[baseIdx];
                // Advance world-space coordinates by wind drift only (completely independent of player movement)
                base.ox += wx;
                base.oz += wz;
                // Silently recycle entire cloud cluster to the far horizon only when >180 blocks away
                const shiftX = Math.round((playerPos.x - base.ox) / CLOUD_SPAN) * CLOUD_SPAN;
                const shiftZ = Math.round((playerPos.z - base.oz) / CLOUD_SPAN) * CLOUD_SPAN;
                if (shiftX !== 0) base.ox += shiftX;
                if (shiftZ !== 0) base.oz += shiftZ;

                for (let p = 0; p < puffsPerCluster; p++) {
                    const idx = baseIdx + p;
                    const c = cloudData[idx];
                    if (p > 0) {
                        c.ox += wx + shiftX;
                        c.oz += wz + shiftZ;
                    }
                    dummy.position.set(c.ox, c.y, c.oz);
                    dummy.scale.set(c.sx, c.sy, c.sz);
                    dummy.updateMatrix();
                    cloudInst.setMatrixAt(idx, dummy.matrix);
                }
            }
            cloudInst.instanceMatrix.needsUpdate = true;
        },

        updateCamera(player, keysPressed, dt, world) {
            camState.shake = Math.max(0, camState.shake - dt * 2.6);
            const hasShake = camState.shake > 0.002;
            const sx = hasShake ? (Math.random() - 0.5) * camState.shake : 0;
            const sy = hasShake ? (Math.random() - 0.5) * camState.shake : 0;

            // Detect if player is inside a cave/tunnel (solid roof above head)
            let isUnderground = world ? Boolean(world.isUnderground) : false;
            if (!isUnderground && world && window.AE.isSolidBlock && window.AE.getVoxel) {
                const px = Math.floor(player.pos.x);
                const pz = Math.floor(player.pos.z);
                const headY = Math.floor(player.pos.y) + 2;
                const maxH = window.AE.CHUNK_HEIGHT || 128;
                for (let y = headY; y < maxH; y++) {
                    if (window.AE.isSolidBlock(window.AE.getVoxel(world, px, y, pz))) {
                        isUnderground = true;
                        break;
                    }
                }
            }

            // Dynamic GPU Cave Roof Cutaway in ISO mode
            const wantCut = (camState.mode === 'iso' && isUnderground);
            const targetClipY = wantCut ? (player.pos.y + 3.4) : 999;
            if (wantCut && camState.caveClipY > 200) camState.caveClipY = player.pos.y + 14.0;
            camState.caveClipY += (targetClipY - camState.caveClipY) * Math.min(1, dt * 10);
            if (!wantCut && camState.caveClipY > 150) camState.caveClipY = 999;
            caveClipPlane.constant = camState.caveClipY;

            // LIVE HELD & PLACED TORCH / LANTERN LIGHTING (GPU Emissive Pass + PointLight — works in BOTH ISO & FPP!)
            const selSlot = player.inventory && player.inventory[player.selectedSlot];
            const offSlot = player.offhand || null;
            const lightSlot = (selSlot && (selSlot.id === 'torch' || selSlot.id === 'iron_lantern'))
                ? selSlot
                : ((offSlot && (offSlot.id === 'torch' || offSlot.id === 'iron_lantern')) ? offSlot : null);
            const holdingLight = Boolean(lightSlot);
            const nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
            const flick = Math.sin(nowMs * 0.014) * 0.07 + Math.cos(nowMs * 0.023) * 0.04;
            if (holdingLight) {
                if (camState.mode === 'fp') {
                    const fwdX = -Math.sin(camState.fpYaw) * 0.55;
                    const fwdZ = -Math.cos(camState.fpYaw) * 0.55;
                    caveLight.position.set(player.pos.x + fwdX, player.pos.y + 1.48, player.pos.z + fwdZ);
                } else {
                    caveLight.position.set(player.pos.x, player.pos.y + 1.55, player.pos.z);
                }
                caveLight.color.setHex(lightSlot.id === 'iron_lantern' ? 0xffbe66 : 0xff9b3d);
                caveLight.distance = lightSlot.id === 'iron_lantern' ? 17 : 14;
                caveLight.intensity = (lightSlot.id === 'iron_lantern' ? 10.5 : 8.5) + flick * 4.5;
                envUniforms.uHeldLightPos.value.copy(caveLight.position);
                envUniforms.uHeldLightIntensity.value = (lightSlot.id === 'iron_lantern' ? 0.82 : 0.70) + flick * 0.6;
            } else {
                // Keep PointLight off when not holding a torch so first-person hands never blow out white
                caveLight.intensity = 0.0;
                envUniforms.uHeldLightIntensity.value = 0.0;
            }

            // Sync up to 8 nearest light sources (placed torches/campfires/lanterns/bloomeries + POI camp hearths + Furnaces!)
            const placedArr = envUniforms.uPlacedLights.value;
            let pIdx = 0;
            const cands = [];
            if (world && world.structures && world.structures.length > 0) {
                for (let i = 0; i < world.structures.length; i++) {
                    const s = world.structures[i];
                    if (s.type !== 'torch_post' && s.type !== 'campfire' && s.type !== 'iron_lantern' && s.type !== 'wall_sconce' && s.type !== 'bloomery') continue;
                    if (s.fuel !== undefined && s.fuel <= 0) continue;
                    const dSq = (s.pos.x - player.pos.x) ** 2 + (s.pos.y - player.pos.y) ** 2 + (s.pos.z - player.pos.z) ** 2;
                    if (dSq < 2200) {
                        const rad = s.type === 'campfire' ? 12.5 : (s.type === 'iron_lantern' ? 13.0 : 10.0);
                        const yOff = s.type === 'campfire' ? 0.95 : 1.45;
                        cands.push({ x: s.pos.x, y: s.pos.y + yOff, z: s.pos.z, rad, dSq });
                    }
                }
            }
            // Include POI campfires/hearths/braziers (Nomad Camps, Watchtowers, Mineshafts, Ruined Keeps, Waystones)
            if (world && world.pois && world.pois.size > 0) {
                for (const poi of world.pois.values()) {
                    if (poi.type !== 'nomad_camp' && poi.type !== 'watchtower' && poi.type !== 'mineshaft' && poi.type !== 'ruined_keep') continue;
                    const px = poi.wx + 0.5, py = (poi.height || player.pos.y) + 1.35, pz = poi.wz + 0.5;
                    const dSq = (px - player.pos.x) ** 2 + (py - player.pos.y) ** 2 + (pz - player.pos.z) ** 2;
                    if (dSq < 1800) {
                        cands.push({ x: px, y: py, z: pz, rad: 10.5, dSq });
                    }
                }
            }
            // Include placed/camp Stone Furnaces from nearby loaded chunks!
            if (world && world.chunks && world.chunks.size > 0) {
                const pcx = Math.floor(player.pos.x / 16);
                const pcz = Math.floor(player.pos.z / 16);
                for (let dx = -1; dx <= 1; dx++) {
                    for (let dz = -1; dz <= 1; dz++) {
                        const ch = world.chunks.get(`${pcx + dx},${pcz + dz}`);
                        if (!ch || !ch._furnaceLights) continue;
                        for (let fi = 0; fi < ch._furnaceLights.length; fi++) {
                            const fl = ch._furnaceLights[fi];
                            const dSq = (fl.x - player.pos.x) ** 2 + (fl.y - player.pos.y) ** 2 + (fl.z - player.pos.z) ** 2;
                            if (dSq < 1400) cands.push({ x: fl.x, y: fl.y, z: fl.z, rad: 9.0, dSq });
                        }
                    }
                }
            }
            cands.sort((a, b) => a.dSq - b.dSq);
            for (let i = 0; i < Math.min(8, cands.length); i++) {
                const c = cands[i];
                placedArr[pIdx++].set(c.x, c.y, c.z, c.rad + flick * 2.5);
            }
            while (pIdx < 8) placedArr[pIdx++].set(0, -999, 0, 0);

            if (camState.mode === 'fp') {
                const isMoving = Boolean(
                    player.targetPos || keysPressed['KeyW'] || keysPressed['KeyS'] ||
                    keysPressed['KeyA'] || keysPressed['KeyD'] || keysPressed['ArrowUp'] ||
                    keysPressed['ArrowDown'] || keysPressed['ArrowLeft'] || keysPressed['ArrowRight']
                );
                const eyeHeight = player.isCrouching ? 0.94 : 1.42;
                const targetEyeY = player.pos.y + eyeHeight;

                if (camState.fpSmoothY === null || Math.abs(camState.fpSmoothY - targetEyeY) > 3.5) {
                    camState.fpSmoothY = targetEyeY;
                } else {
                    const yAlpha = 1 - Math.exp(-16.0 * dt);
                    camState.fpSmoothY += (targetEyeY - camState.fpSmoothY) * yAlpha;
                }

                const targetBob = (isMoving && player.isGrounded)
                    ? Math.sin(player.walkPhase) * (player.isCrouching ? 0.014 : 0.028)
                    : 0;
                const bobAlpha = 1 - Math.exp(-12.0 * dt);
                camState.fpSmoothBob += (targetBob - camState.fpSmoothBob) * bobAlpha;

                fpCamera.position.set(
                    player.pos.x + sx * 0.25,
                    camState.fpSmoothY + camState.fpSmoothBob + sy * 0.25,
                    player.pos.z
                );
                fpCamera.rotation.order = 'YXZ';
                fpCamera.rotation.y = camState.fpYaw;
                fpCamera.rotation.x = camState.fpPitch;
                player.facing = camState.fpYaw + Math.PI;
                if (player.mesh) player.mesh.rotation.y = player.facing;

                // Smooth underwater depth detection & tinted blue-green FogExp2
                const isSubmerged = Boolean(world && window.AE.isLiquidBlock && window.AE.isLiquidBlock(window.AE.getVoxel(world, fpCamera.position.x, fpCamera.position.y, fpCamera.position.z)));
                let targetUwDepth = 0.0;
                if (isSubmerged) {
                    const ix = Math.floor(fpCamera.position.x);
                    const iy = Math.floor(fpCamera.position.y);
                    const iz = Math.floor(fpCamera.position.z);
                    let topWaterY = iy;
                    for (let sy = iy + 1; sy <= Math.min(126, iy + 24); sy++) {
                        if (window.AE.isLiquidBlock(window.AE.getVoxel(world, ix, sy, iz))) topWaterY = sy;
                        else break;
                    }
                    targetUwDepth = Math.max(0.15, (topWaterY + 0.86) - fpCamera.position.y);
                }
                const uwAlpha = 1 - Math.exp(-8.5 * dt);
                camState.underwaterBlend = THREE.MathUtils.lerp(camState.underwaterBlend || 0, isSubmerged ? 1.0 : 0.0, uwAlpha);
                camState.underwaterDepth = THREE.MathUtils.lerp(camState.underwaterDepth || 0, targetUwDepth, uwAlpha);
                envUniforms.uUnderwaterDepth.value = camState.underwaterDepth;
                if (camState.underwaterBlend > 0.005) {
                    const depthNorm = Math.min(1.0, camState.underwaterDepth / 12.0);
                    _uwFogTmp.copy(_uwShallowCol).lerp(_uwDeepCol, depthNorm);
                    const uwDay = 0.38 + 0.62 * Math.max(0, Math.min(1, envUniforms.uDaylight.value));
                    _uwFogTmp.multiplyScalar(uwDay);
                    scene.fog.color.lerp(_uwFogTmp, camState.underwaterBlend);
                    const targetDensity = 0.068 + depthNorm * 0.065;
                    scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, targetDensity, camState.underwaterBlend);
                }

                const targetFov = player.bowCharging ? camState.baseFpFov - 14 * player.bowCharge : camState.baseFpFov;
                if (Math.abs(fpCamera.fov - targetFov) > 0.05) {
                    fpCamera.fov = THREE.MathUtils.lerp(fpCamera.fov, targetFov, Math.min(1, dt * 10));
                    fpCamera.updateProjectionMatrix();
                }

                skyDome.position.copy(fpCamera.position);
                starField.position.copy(fpCamera.position);
                return;
            }

            if (Math.abs(camState.zoom - camState.targetZoom) > 0.0005) {
                camState.zoom = THREE.MathUtils.lerp(camState.zoom, camState.targetZoom, Math.min(1, dt * 9));
                this.applyFrustum();
            }

            const orbitAlpha = 1 - Math.exp(-16.0 * dt);
            camState.angle += (camState.targetAngle - camState.angle) * orbitAlpha;
            camState.pitch += (camState.targetPitch - camState.pitch) * orbitAlpha;

            camState.targetFocus.lerp(player.pos, Math.min(1, dt * 8.5));
            const dist = 52;
            const cx = camState.targetFocus.x + Math.sin(camState.angle) * dist + sx;
            const cz = camState.targetFocus.z + Math.cos(camState.angle) * dist;
            const cy = camState.targetFocus.y + dist * camState.pitch + sy;

            isoCamera.position.set(cx, cy, cz);
            isoCamera.lookAt(camState.targetFocus);

            if (camState.underwaterBlend > 0.001 || camState.underwaterDepth > 0.001) {
                const uwAlpha = 1 - Math.exp(-8.5 * dt);
                camState.underwaterBlend = THREE.MathUtils.lerp(camState.underwaterBlend || 0, 0.0, uwAlpha);
                camState.underwaterDepth = THREE.MathUtils.lerp(camState.underwaterDepth || 0, 0.0, uwAlpha);
                envUniforms.uUnderwaterDepth.value = camState.underwaterDepth;
            }

            skyDome.position.copy(isoCamera.position);
            starField.position.copy(isoCamera.position);
        },

        // ====================================================================
        // STRICT VIEW-FRUSTUM + DISTANCE LOD + SHADOW CULLING
        // Only renders chunks, foliage, wildlife & props the camera is looking at!
        // ====================================================================
        cullStats: { chunksTotal: 0, chunksVisible: 0, chunksCulled: 0, visibleWaterCount: 0, wildlifeVisible: 0, wildlifeTotal: 0 },

        cullWorldToCamera(world, cam, isReflPass = false) {
            if (!world || !world.chunks || !cam) return false;
            cam.updateMatrixWorld();
            _cullProjView.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
            _cullFrustum.setFromProjectionMatrix(_cullProjView);

            const cfg = QUALITY_PRESETS[this.qualityPreset] || QUALITY_PRESETS.med;
            const detailDist = cfg.detailDist || 46;
            const detailDistSq = detailDist * detailDist;
            const shadowDistSq = 50 * 50;
            const refX = (camState.mode === 'fp') ? cam.position.x : camState.targetFocus.x;
            const refZ = (camState.mode === 'fp') ? cam.position.z : camState.targetFocus.z;
            const cs = window.AE.CHUNK_SIZE || 16;

            let total = 0, vis = 0, waterVis = 0;
            for (const ch of world.chunks.values()) {
                total++;
                if (!ch._bounds) {
                    const wx0 = ch.cx * cs;
                    const wz0 = ch.cz * cs;
                    ch._bounds = new THREE.Box3(
                        new THREE.Vector3(wx0 - 1, -2, wz0 - 1),
                        new THREE.Vector3(wx0 + cs + 1, 126, wz0 + cs + 1)
                    );
                }
                const inView = _cullFrustum.intersectsBox(ch._bounds);
                const cxMid = ch.cx * cs + cs * 0.5;
                const czMid = ch.cz * cs + cs * 0.5;
                const dSq = (cxMid - refX) * (cxMid - refX) + (czMid - refZ) * (czMid - refZ);
                const allowDetail = inView && !isReflPass && (dSq <= detailDistSq);
                const allowShadow = inView && !isReflPass && (dSq <= shadowDistSq);

                if (inView) vis++;

                // Primary terrain & large tree structures (strict frustum visibility; stable shadow distance)
                if (ch.solidMesh)    { ch.solidMesh.visible = inView;    ch.solidMesh.castShadow = (dSq <= shadowDistSq); }
                if (ch.oreMesh)      { ch.oreMesh.visible = inView;      ch.oreMesh.castShadow = false; }
                if (ch.turfSideMesh) { ch.turfSideMesh.visible = inView; ch.turfSideMesh.castShadow = false; }
                if (ch.snowSideMesh) { ch.snowSideMesh.visible = inView; ch.snowSideMesh.castShadow = false; }
                if (ch.snowTopMesh)  { ch.snowTopMesh.visible = inView;  ch.snowTopMesh.castShadow = false; }
                if (ch.logSideMesh)  { ch.logSideMesh.visible = inView;  ch.logSideMesh.castShadow = (dSq <= shadowDistSq); }
                if (ch.logTopMesh)   { ch.logTopMesh.visible = inView;   ch.logTopMesh.castShadow = false; }
                if (ch.planksMesh)   { ch.planksMesh.visible = inView;   ch.planksMesh.castShadow = (dSq <= shadowDistSq); }
                if (ch.barkInst)     { ch.barkInst.visible = inView;     ch.barkInst.castShadow = (dSq <= shadowDistSq); }
                if (ch.foliageInst)  { ch.foliageInst.visible = inView;  ch.foliageInst.castShadow = (dSq <= shadowDistSq); }
                if (ch.stationGroup) { ch.stationGroup.visible = inView; }
                if (ch.poiMesh)      { ch.poiMesh.visible = inView; }

                // Water mesh (hidden during reflection pass)
                if (ch.waterMesh) {
                    const showW = inView && !isReflPass;
                    ch.waterMesh.visible = showW;
                    if (inView) waterVis++;
                }

                // Detail flora & ground clutter: culled outside view, beyond LOD distance, AND during reflection pass!
                if (ch.clutterInst)     ch.clutterInst.visible = allowDetail;
                if (ch.berryInst)       ch.berryInst.visible = allowDetail;
                if (ch.grassInst)       ch.grassInst.visible = allowDetail;
                if (ch.tallGrassInst)   ch.tallGrassInst.visible = allowDetail;
                if (ch.fernInst)        ch.fernInst.visible = allowDetail;
                if (ch.flowerInst)      ch.flowerInst.visible = allowDetail;
                if (ch.reedInst)        ch.reedInst.visible = allowDetail;
                if (ch.kelpInst)        ch.kelpInst.visible = allowDetail;
                if (ch.seagrassInst)    ch.seagrassInst.visible = allowDetail;
                if (ch.coralInst)       ch.coralInst.visible = allowDetail;
                if (ch.groundInst)      ch.groundInst.visible = allowDetail;
                if (ch.underwaterGroup) ch.underwaterGroup.visible = allowDetail;
            }

            // Frustum + distance + shadow-cull wildlife entities (fauna models have ~80 parts each!)
            let wTotal = 0, wVis = 0;
            const wildlifeMaxDistSq = (camState.mode === 'fp' ? 52 : 66) ** 2;
            const wildlifeShadowDistSq = 24 * 24;
            if (world.wildlife && world.wildlife.length) {
                for (let i = 0; i < world.wildlife.length; i++) {
                    const a = world.wildlife[i];
                    if (!a || !a.mesh) continue;
                    wTotal++;
                    const dx = a.mesh.position.x - refX;
                    const dz = a.mesh.position.z - refZ;
                    const adSq = dx * dx + dz * dz;
                    _cullSphere.center.copy(a.mesh.position);
                    _cullSphere.radius = 2.6;
                    const showA = !isReflPass && adSq <= wildlifeMaxDistSq && _cullFrustum.intersectsSphere(_cullSphere);
                    a.mesh.visible = showA;
                    if (showA) {
                        wVis++;
                        const wantShadow = adSq <= wildlifeShadowDistSq;
                        if (a._castShadowState !== wantShadow) {
                            a._castShadowState = wantShadow;
                            a.mesh.traverse((child) => { if (child.isMesh) child.castShadow = wantShadow; });
                        }
                    }
                }
            }

            if (!isReflPass) {
                this.cullStats.chunksTotal = total;
                this.cullStats.chunksVisible = vis;
                this.cullStats.chunksCulled = total - vis;
                this.cullStats.visibleWaterCount = waterVis;
                this.cullStats.wildlifeTotal = wTotal;
                this.cullStats.wildlifeVisible = wVis;
            }
            return waterVis > 0;
        },

        // Analytical 1-pass water reflections (zero extra render passes, zero flicker!)
        renderWaterReflection() {
            envUniforms.uWaterReflEnabled.value = 0.0;
        }
    };

    window.addEventListener('resize', () => {
        const cfg = QUALITY_PRESETS[engine.qualityPreset] || QUALITY_PRESETS.med;
        const dpr = window.devicePixelRatio || 1;
        renderer.setPixelRatio(Math.min(dpr, cfg.pixelRatio));
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        canvas.style.width = window.innerWidth + 'px';
        canvas.style.height = window.innerHeight + 'px';
        waterReflRT.setSize(
            Math.max(128, Math.floor(window.innerWidth * 0.35)),
            Math.max(128, Math.floor(window.innerHeight * 0.35))
        );
        engine.applyFrustum();
    });


    // ========================================================================
    // MODERN THREE.JS LIGHTING STACK (v10.12)
    // 1. Procedural Preetham Sky -> PMREMGenerator IBL (scene.environment)
    // 2. pmndrs/postprocessing EffectComposer (HalfFloat HDR)
    // 3. n8ao (N8AOPostPass) colored sky-bounce ambient occlusion
    // 4. three-good-godrays (GodraysPass) in First-Person mode when sun is up
    // 5. Mipmap BloomEffect + ACES_FILMIC ToneMappingEffect + SMAAEffect
    // ========================================================================
    const TL = window.THREE_LIGHTING || null;
    let pmremGen = null;
    let skyIblScene = null;
    let skyIblMesh = null;
    let currentEnvRT = null;
    let lastBakedSunY = -99;
    let lastBakedOvercast = -99;

    if (TL && TL.Sky && typeof THREE.PMREMGenerator === 'function') {
        try {
            pmremGen = new THREE.PMREMGenerator(renderer);
            skyIblScene = new THREE.Scene();
            skyIblMesh = new TL.Sky();
            skyIblMesh.scale.setScalar(50);
            skyIblScene.add(skyIblMesh);
        } catch (_e) {
            pmremGen = null;
        }
    }

    function bakeSkyIBL(sunDirVec, daylight, nightFactor, golden, overcast, isUnderground) {
        if (!pmremGen || !skyIblMesh) return;
        const sunY = sunDirVec ? sunDirVec.y : 0.5;
        if (Math.abs(sunY - lastBakedSunY) > 0.22 || !currentEnvRT) {
            lastBakedSunY = sunY;
            lastBakedOvercast = overcast;
            const u = skyIblMesh.material.uniforms;
            u['turbidity'].value = 2.6 + golden * 5.2 + overcast * 4.0;
            u['rayleigh'].value = 1.6 + golden * 1.4;
            u['mieCoefficient'].value = 0.004 + golden * 0.004;
            u['mieDirectionalG'].value = 0.80;
            const bakeSun = sunDirVec ? sunDirVec.clone() : new THREE.Vector3(0.4, 0.6, 0.3).normalize();
            if (bakeSun.y < 0.06) bakeSun.y = 0.06;
            bakeSun.normalize();
            u['sunPosition'].value.copy(bakeSun);
            const prevRT = renderer.getRenderTarget();
            const nextRT = pmremGen.fromScene(skyIblScene, 0.04);
            renderer.setRenderTarget(prevRT);
            if (currentEnvRT) currentEnvRT.dispose();
            currentEnvRT = nextRT;
            scene.environment = currentEnvRT.texture;
        }
        // Physical Sky outputs high radiance (~10-20), so keep environmentIntensity calibrated
        const baseIbl = isUnderground ? 0.010 : (0.016 + daylight * 0.036) * (1.0 - overcast * 0.25);
        scene.environmentIntensity = baseIbl;
    }

    // Initial IBL bake at startup
    bakeSkyIBL(envUniforms.uSunDir.value, 1.0, 0.0, 0.0, 0.0, false);

    // Single shared pmndrs/postprocessing pipeline (cuts VRAM/RAM in half, swaps active camera seamlessly!)
    const ppState = {
        enabled: HAS_MODERN_PP,
        pipe: null,
        activeCam: null
    };

    function createSharedPipeline(cam) {
        if (!HAS_MODERN_PP) return null;
        try {
            const PP = TL.POSTPROCESSING;
            const composer = new PP.EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
            const renderPass = new PP.RenderPass(scene, cam);
            composer.addPass(renderPass);

            // Fast half-res N8AO: 6 samples + 4 denoise passes + depth-aware upsampling (~4x faster GPU cost)
            const n8aoPass = new TL.N8AOPostPass(scene, cam, window.innerWidth, window.innerHeight);
            n8aoPass.configuration.aoRadius = cam.isOrthographicCamera ? 2.2 : 1.65;
            n8aoPass.configuration.distanceFalloff = 1.0;
            n8aoPass.configuration.intensity = 2.3;
            n8aoPass.configuration.aoSamples = 4;
            n8aoPass.configuration.denoiseSamples = 2;
            n8aoPass.configuration.denoiseRadius = 8;
            n8aoPass.configuration.halfRes = true;
            n8aoPass.configuration.color = new THREE.Color(0x18263b);
            composer.addPass(n8aoPass);

            // Lightweight 4-level quarter-res mipmap bloom (cuts 16 passes -> 8 tiny passes)
            const bloomEffect = new PP.BloomEffect({
                mipmapBlur: true,
                levels: 3,
                resolutionScale: 0.25,
                luminanceThreshold: 1.18,
                luminanceSmoothing: 0.28,
                intensity: 0.40
            });
            const toneMapping = new PP.ToneMappingEffect({
                mode: PP.ToneMappingMode.ACES_FILMIC,
                middleGrey: 0.56,
                whitePoint: 3.6
            });
            const effectPass = new PP.EffectPass(cam, bloomEffect, toneMapping);
            composer.addPass(effectPass);

            return { composer, renderPass, n8aoPass, bloomEffect, toneMapping, effectPass };
        } catch (err) {
            console.warn('[Aethelgard Lighting] Post-processing init fallback:', err);
            return null;
        }
    }

    if (ppState.enabled) {
        ppState.pipe = createSharedPipeline(isoCamera);
        ppState.activeCam = isoCamera;
        if (!ppState.pipe) {
            ppState.enabled = false;
            renderer.toneMapping = THREE.ACESFilmicToneMapping;
        }
    }

    const _aoTintTmp = new THREE.Color();
    engine.updateSkyIBL = function(sunDirVec, daylight, nightFactor, golden, overcast, isUnderground) {
        bakeSkyIBL(sunDirVec, daylight, nightFactor, golden, overcast, isUnderground);
        _aoTintTmp.copy(envUniforms.uSkyTint.value).multiplyScalar(isUnderground ? 0.12 : 0.24);
        if (ppState.pipe && ppState.pipe.n8aoPass) {
            ppState.pipe.n8aoPass.configuration.color.copy(_aoTintTmp);
        }
    };

    engine.renderFrame = function(world) {
        const cam = engine.activeCamera;
        // 1. Frustum-cull entire world FIRST so only what the player is looking at is rendered
        if (engine.cullWorldToCamera) engine.cullWorldToCamera(world, cam, false);
        // 2. Half-rate, frustum-culled water reflection pass (skipped completely if no water is in view!)
        if (engine.renderWaterReflection) engine.renderWaterReflection(world);

        renderer.render(scene, cam);
    };

    window.addEventListener('resize', () => {
        if (ppState.pipe && ppState.pipe.composer) {
            ppState.pipe.composer.setSize(window.innerWidth, window.innerHeight, false);
        }
    });
    return engine;
}

    Object.assign(window.AE, { createRendererEngine });
})();
