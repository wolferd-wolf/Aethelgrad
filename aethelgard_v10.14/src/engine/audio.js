// Module: src/engine/audio.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v3.1 — Organic Physical-Modeling Web Audio Foley & Soundscape Engine
//
// Core Design Principles:
//   1. Zero raw synth beeps: replaces naked square/sawtooth/sine bleeps with
//      sculpted multi-layer physical foley built on pre-baked seamless noise
//      buffers (white, pink, brown, velvet, sparse crackle), resonant modal
//      bandpass/comb filter banks, micro-pitch randomization, and natural
//      attack/decay envelopes.
//   2. Layered living soundscapes: altitude-coupled wind + foliage rustle +
//      alpine ridge howl, soft natural rain (droplet patter + sheet hiss,
//      never harsh static), multi-stage rolling thunder, warm crackling
//      campfire, flowing river ambience, dusk/night insects, and organic
//      multi-formant wildlife vocalizations (birdsong, owl, wolf, stag, etc.).
//   3. 100% API backward compatibility with every soundEngine caller in src/.
// ============================================================================

const soundEngine = {
    ctx: null,
    enabled: true,
    masterGain: null,
    masterWarmth: null,
    masterLowCut: null,
    compressor: null,

    // Shared procedural reverb buses (zero per-sound IR allocations)
    reverbNode: null,
    reverbSend: null,
    caveReverbNode: null,
    caveReverbSend: null,

    // Pre-baked seamless reusable noise buffers & soft-clipping curves
    whiteBuffer: null,
    pinkBuffer: null,
    brownBuffer: null,
    velvetBuffer: null,   // Sparse random ±1 impulses (~1800/s) for organic rain/gravel/snow/leaf
    crackleBuffer: null,  // Ultra-sparse random ±1 impulses (~85/s) for fire pops & twigs
    noiseBuffer: null,    // Backward-compatible alias to whiteBuffer
    warmCurve: null,
    softCurve: null,

    // Continuous wind, foliage rustle & mountain ridge howl nodes
    windSource: null,
    windFilter: null,
    windGain: null,
    foliageSource: null,
    foliageFilter: null,
    foliageGain: null,
    howlSource: null,
    howlFilter: null,
    howlGain: null,

    // Continuous natural rain, campfire, river & dusk insect ambience nodes
    rainSheetSource: null,
    rainSheetFilter: null,
    rainSheetGain: null,
    rainDropSource: null,
    rainDropFilter: null,
    rainDropGain: null,

    fireHumSource: null,
    fireHumFilter: null,
    fireHumGain: null,
    fireCrackleSource: null,
    fireCrackleFilter: null,
    fireCrackleGain: null,

    riverBodySource: null,
    riverBodyFilter: null,
    riverBodyGain: null,
    riverTrickleSource: null,
    riverTrickleFilter: null,
    riverTrickleGain: null,

    insectSource: null,
    insectFilter: null,
    insectGain: null,
    insectLfo: null,
    insectLfoGain: null,

    // Timers & modulation state
    ambientTimer: 7,
    caveDripTimer: 3.5,
    firePopTimer: 0.4,
    rainPlinkTimer: 0.25,
    windPhase: 0,
    ambiencePhase: 0,
    _stepSide: 1,
    _rainLevel: 0,
    _fireLevel: 0,
    _riverLevel: 0,

    // Sparse acoustic Nordic music & low-HP heartbeat state
    musicGain: null,
    musicReverbSend: null,
    musicTimer: 16,
    heartbeatTimer: 0,

    // ========================================================================
    // Initialization & Master Acoustic Chain
    // ========================================================================
    init() {
        if (this.ctx) return;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();

        // Master bus: subsonic DC cleanup -> acoustic air warmth -> gentle bus limiter
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.94;

        this.masterLowCut = this.ctx.createBiquadFilter();
        this.masterLowCut.type = 'highpass';
        this.masterLowCut.frequency.value = 28;
        this.masterLowCut.Q.value = 0.7;

        // Gentle high-shelf air-absorption warmth so broadband noise never feels brittle
        this.masterWarmth = this.ctx.createBiquadFilter();
        this.masterWarmth.type = 'highshelf';
        this.masterWarmth.frequency.value = 4800;
        this.masterWarmth.gain.value = -3.0;

        this._underwaterLp = this.ctx.createBiquadFilter();
        this._underwaterLp.type = 'lowpass';
        this._underwaterLp.frequency.value = 20000;
        this._underwaterLp.Q.value = 0.7;

        this.masterGain.connect(this.masterLowCut);
        this.masterLowCut.connect(this._underwaterLp);
        this._underwaterLp.connect(this.masterWarmth);

        if (typeof this.ctx.createDynamicsCompressor === 'function') {
            this.compressor = this.ctx.createDynamicsCompressor();
            this.compressor.threshold.value = -11;
            this.compressor.knee.value = 20;
            this.compressor.ratio.value = 3.6;
            this.compressor.attack.value = 0.005;
            this.compressor.release.value = 0.2;
            this.masterWarmth.connect(this.compressor);
            this.compressor.connect(this.ctx.destination);
        } else {
            this.masterWarmth.connect(this.ctx.destination);
        }

        // Build seamless 6-second noise buffers (no audible loop seam or short-cycle periodicity)
        this._buildNoiseBuffers(6);
        this.warmCurve = this._makeWarmCurve(2.2);
        this.softCurve = this._makeWarmCurve(1.4);

        // Shared outdoor woodland & deep cavern impulse-response reverb buses
        if (typeof this.ctx.createConvolver === 'function') {
            this.reverbNode = this.ctx.createConvolver();
            this.reverbNode.buffer = this._buildImpulseResponse(1.05, 3.3, 0.42);
            this.reverbSend = this.ctx.createGain();
            this.reverbSend.gain.value = 0.30;
            const revLp = this.ctx.createBiquadFilter();
            revLp.type = 'lowpass';
            revLp.frequency.value = 3100;
            this.reverbSend.connect(this.reverbNode);
            this.reverbNode.connect(revLp);
            revLp.connect(this.masterGain);

            this.caveReverbNode = this.ctx.createConvolver();
            this.caveReverbNode.buffer = this._buildImpulseResponse(2.35, 2.1, 0.58);
            this.caveReverbSend = this.ctx.createGain();
            this.caveReverbSend.gain.value = 0.44;
            const caveLp = this.ctx.createBiquadFilter();
            caveLp.type = 'lowpass';
            caveLp.frequency.value = 1750;
            this.caveReverbSend.connect(this.caveReverbNode);
            this.caveReverbNode.connect(caveLp);
            caveLp.connect(this.masterGain);
        }

        // Initialize continuous ambient soundscape beds
        this._initWindBeds();
        this._initRainBeds();
        this._initCampfireBeds();
        this._initRiverBeds();
        this._initInsectBed();

        // Dedicated acoustic music bus (fades cleanly to 0 inside caves)
        this._ensureMusicBus();
    },

    _initWindBeds() {
        // Layer 1: Deep brown-noise gust bed
        this.windSource = this.ctx.createBufferSource();
        this.windSource.buffer = this.brownBuffer;
        this.windSource.loop = true;

        this.windFilter = this.ctx.createBiquadFilter();
        this.windFilter.type = 'lowpass';
        this.windFilter.frequency.value = 240;
        this.windFilter.Q.value = 1.05;

        this.windGain = this.ctx.createGain();
        this.windGain.gain.value = 0.01;

        this.windSource.connect(this.windFilter);
        this.windFilter.connect(this.windGain);
        this.windGain.connect(this.masterGain);
        this.windSource.start();

        // Layer 2: Soft pink-noise canopy foliage rustle
        this.foliageSource = this.ctx.createBufferSource();
        this.foliageSource.buffer = this.pinkBuffer;
        this.foliageSource.loop = true;

        this.foliageFilter = this.ctx.createBiquadFilter();
        this.foliageFilter.type = 'bandpass';
        this.foliageFilter.frequency.value = 1120;
        this.foliageFilter.Q.value = 0.85;

        this.foliageGain = this.ctx.createGain();
        this.foliageGain.gain.value = 0.0;

        this.foliageSource.connect(this.foliageFilter);
        this.foliageFilter.connect(this.foliageGain);
        this.foliageGain.connect(this.masterGain);
        this.foliageSource.start();

        // Layer 3: High-Q alpine ridge wind howl (silent until altitudeFactor > 1.35)
        this.howlSource = this.ctx.createBufferSource();
        this.howlSource.buffer = this.pinkBuffer;
        this.howlSource.loop = true;

        this.howlFilter = this.ctx.createBiquadFilter();
        this.howlFilter.type = 'bandpass';
        this.howlFilter.frequency.value = 720;
        this.howlFilter.Q.value = 11.5;

        this.howlGain = this.ctx.createGain();
        this.howlGain.gain.value = 0.0;

        this.howlSource.connect(this.howlFilter);
        this.howlFilter.connect(this.howlGain);
        this.howlGain.connect(this.masterGain);
        this.howlSource.start();
    },

    _initRainBeds() {
        // Layer 1: Soft steady distant rain sheet (warm pink noise, never harsh static)
        this.rainSheetSource = this.ctx.createBufferSource();
        this.rainSheetSource.buffer = this.pinkBuffer;
        this.rainSheetSource.loop = true;

        this.rainSheetFilter = this.ctx.createBiquadFilter();
        this.rainSheetFilter.type = 'bandpass';
        this.rainSheetFilter.frequency.value = 980;
        this.rainSheetFilter.Q.value = 0.55;

        this.rainSheetGain = this.ctx.createGain();
        this.rainSheetGain.gain.value = 0.0;

        this.rainSheetSource.connect(this.rainSheetFilter);
        this.rainSheetFilter.connect(this.rainSheetGain);
        this.rainSheetGain.connect(this.masterGain);
        this.rainSheetSource.start();

        // Layer 2: Organic broadband droplet patter on leaves & soil (velvet noise)
        this.rainDropSource = this.ctx.createBufferSource();
        this.rainDropSource.buffer = this.velvetBuffer;
        this.rainDropSource.loop = true;

        this.rainDropFilter = this.ctx.createBiquadFilter();
        this.rainDropFilter.type = 'bandpass';
        this.rainDropFilter.frequency.value = 2250;
        this.rainDropFilter.Q.value = 0.9;

        this.rainDropGain = this.ctx.createGain();
        this.rainDropGain.gain.value = 0.0;

        this.rainDropSource.connect(this.rainDropFilter);
        this.rainDropFilter.connect(this.rainDropGain);
        this.rainDropGain.connect(this.masterGain);
        this.rainDropSource.start();
    },

    _initCampfireBeds() {
        // Layer 1: Warm low ember & flame draft hum
        this.fireHumSource = this.ctx.createBufferSource();
        this.fireHumSource.buffer = this.brownBuffer;
        this.fireHumSource.loop = true;

        this.fireHumFilter = this.ctx.createBiquadFilter();
        this.fireHumFilter.type = 'lowpass';
        this.fireHumFilter.frequency.value = 185;
        this.fireHumFilter.Q.value = 1.2;

        this.fireHumGain = this.ctx.createGain();
        this.fireHumGain.gain.value = 0.0;

        this.fireHumSource.connect(this.fireHumFilter);
        this.fireHumFilter.connect(this.fireHumGain);
        this.fireHumGain.connect(this.masterGain);
        this.fireHumSource.start();

        // Layer 2: Continuous fine hearth crackle bed
        this.fireCrackleSource = this.ctx.createBufferSource();
        this.fireCrackleSource.buffer = this.crackleBuffer;
        this.fireCrackleSource.loop = true;

        this.fireCrackleFilter = this.ctx.createBiquadFilter();
        this.fireCrackleFilter.type = 'bandpass';
        this.fireCrackleFilter.frequency.value = 2650;
        this.fireCrackleFilter.Q.value = 1.4;

        this.fireCrackleGain = this.ctx.createGain();
        this.fireCrackleGain.gain.value = 0.0;

        this.fireCrackleSource.connect(this.fireCrackleFilter);
        this.fireCrackleFilter.connect(this.fireCrackleGain);
        this.fireCrackleGain.connect(this.masterGain);
        this.fireCrackleSource.start();
    },

    _initRiverBeds() {
        // Layer 1: Deep continuous river current
        this.riverBodySource = this.ctx.createBufferSource();
        this.riverBodySource.buffer = this.brownBuffer;
        this.riverBodySource.loop = true;

        this.riverBodyFilter = this.ctx.createBiquadFilter();
        this.riverBodyFilter.type = 'bandpass';
        this.riverBodyFilter.frequency.value = 420;
        this.riverBodyFilter.Q.value = 0.7;

        this.riverBodyGain = this.ctx.createGain();
        this.riverBodyGain.gain.value = 0.0;

        this.riverBodySource.connect(this.riverBodyFilter);
        this.riverBodyFilter.connect(this.riverBodyGain);
        this.riverBodyGain.connect(this.masterGain);
        this.riverBodySource.start();

        // Layer 2: Surface babbling water trickle & riffles
        this.riverTrickleSource = this.ctx.createBufferSource();
        this.riverTrickleSource.buffer = this.velvetBuffer;
        this.riverTrickleSource.loop = true;

        this.riverTrickleFilter = this.ctx.createBiquadFilter();
        this.riverTrickleFilter.type = 'bandpass';
        this.riverTrickleFilter.frequency.value = 1780;
        this.riverTrickleFilter.Q.value = 1.3;

        this.riverTrickleGain = this.ctx.createGain();
        this.riverTrickleGain.gain.value = 0.0;

        this.riverTrickleSource.connect(this.riverTrickleFilter);
        this.riverTrickleFilter.connect(this.riverTrickleGain);
        this.riverTrickleGain.connect(this.masterGain);
        this.riverTrickleSource.start();
    },

    _initInsectBed() {
        // Subtle dusk/night distant meadow insect murmur (softly filtered velvet/pink, zero piercing sine)
        this.insectSource = this.ctx.createBufferSource();
        this.insectSource.buffer = this.velvetBuffer;
        this.insectSource.loop = true;

        this.insectFilter = this.ctx.createBiquadFilter();
        this.insectFilter.type = 'bandpass';
        this.insectFilter.frequency.value = 3950;
        this.insectFilter.Q.value = 6.5;

        const insectModGain = this.ctx.createGain();
        insectModGain.gain.value = 0.65;

        this.insectLfo = this.ctx.createOscillator();
        this.insectLfo.type = 'sine';
        this.insectLfo.frequency.value = 3.4;
        this.insectLfoGain = this.ctx.createGain();
        this.insectLfoGain.gain.value = 0.35;
        this.insectLfo.connect(this.insectLfoGain);
        this.insectLfoGain.connect(insectModGain.gain);

        this.insectGain = this.ctx.createGain();
        this.insectGain.gain.value = 0.0;

        this.insectSource.connect(this.insectFilter);
        this.insectFilter.connect(insectModGain);
        insectModGain.connect(this.insectGain);
        this.insectGain.connect(this.masterGain);

        this.insectSource.start();
        this.insectLfo.start();
    },

    // ========================================================================
    // Seamless Pre-Baked Noise Buffers (White, Pink, Brown, Velvet, Crackle)
    // ========================================================================
    _crossfadeLoop(data, fadeSamples) {
        const len = data.length;
        const n = Math.min(fadeSamples, Math.floor(len * 0.1));
        for (let i = 0; i < n; i++) {
            const t = i / n;
            const tailIdx = len - n + i;
            data[i] = data[i] * t + data[tailIdx] * (1 - t);
        }
    },

    _buildNoiseBuffers(seconds) {
        const sr = this.ctx.sampleRate;
        const len = Math.floor(sr * seconds);
        const fadeLen = Math.floor(sr * 0.18);

        // 1. White noise
        this.whiteBuffer = this.ctx.createBuffer(1, len, sr);
        const white = this.whiteBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
            white[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = this.whiteBuffer;

        // 2. Pink noise (Paul Kellet's 7-stage -3dB/oct IIR)
        this.pinkBuffer = this.ctx.createBuffer(1, len, sr);
        const pink = this.pinkBuffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        let maxPink = 0.0001;
        for (let i = 0; i < len; i++) {
            const w = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + w * 0.0555179;
            b1 = 0.99332 * b1 + w * 0.0750759;
            b2 = 0.96900 * b2 + w * 0.1538520;
            b3 = 0.86650 * b3 + w * 0.3104856;
            b4 = 0.55000 * b4 + w * 0.5329522;
            b5 = -0.7616 * b5 - w * 0.0168980;
            const val = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
            b6 = w * 0.115926;
            pink[i] = val;
            const abs = Math.abs(val);
            if (abs > maxPink) maxPink = abs;
        }
        const pinkNorm = 0.9 / maxPink;
        for (let i = 0; i < len; i++) pink[i] *= pinkNorm;
        this._crossfadeLoop(pink, fadeLen);

        // 3. Brown noise (-6dB/oct leaky integrator with gentle DC bleed)
        this.brownBuffer = this.ctx.createBuffer(1, len, sr);
        const brown = this.brownBuffer.getChannelData(0);
        let lastOut = 0;
        let maxBrown = 0.0001;
        for (let i = 0; i < len; i++) {
            const w = Math.random() * 2 - 1;
            lastOut = (lastOut + 0.02 * w) / 1.02;
            brown[i] = lastOut;
            const abs = Math.abs(lastOut);
            if (abs > maxBrown) maxBrown = abs;
        }
        const brownNorm = 0.9 / maxBrown;
        for (let i = 0; i < len; i++) brown[i] *= brownNorm;
        this._crossfadeLoop(brown, fadeLen);

        // 4. Velvet noise (sparse random ±1 impulses ~1800/sec with organic micro-envelope)
        // Gives natural granular texture for rain droplets, snow crunch, gravel & leaves
        this.velvetBuffer = this.ctx.createBuffer(1, len, sr);
        const velvet = this.velvetBuffer.getChannelData(0);
        const gridStep = Math.max(8, Math.floor(sr / 1800));
        for (let base = 0; base < len - gridStep; base += gridStep) {
            const pos = base + Math.floor(Math.random() * gridStep);
            const sign = Math.random() < 0.5 ? 1 : -1;
            const amp = 0.35 + Math.random() * 0.65;
            velvet[pos] = sign * amp;
            if (pos + 1 < len) velvet[pos + 1] = sign * amp * 0.45;
            if (pos + 2 < len) velvet[pos + 2] = -sign * amp * 0.18;
        }

        // 5. Sparse crackle noise (~85 impulses/sec for campfire embers & dry twigs)
        this.crackleBuffer = this.ctx.createBuffer(1, len, sr);
        const crackle = this.crackleBuffer.getChannelData(0);
        const crackStep = Math.max(120, Math.floor(sr / 85));
        for (let base = 0; base < len - crackStep; base += crackStep) {
            if (Math.random() < 0.65) {
                const pos = base + Math.floor(Math.random() * crackStep);
                const sign = Math.random() < 0.5 ? 1 : -1;
                const amp = Math.pow(Math.random(), 1.8); // mostly subtle, occasional bright pop
                crackle[pos] = sign * amp;
                if (pos + 1 < len) crackle[pos + 1] = sign * amp * 0.52;
                if (pos + 2 < len) crackle[pos + 2] = -sign * amp * 0.25;
                if (pos + 3 < len) crackle[pos + 3] = sign * amp * 0.10;
            }
        }
    },

    _buildImpulseResponse(duration, decayPower, dampFactor) {
        const sr = this.ctx.sampleRate;
        const len = Math.max(1, Math.floor(sr * duration));
        const buf = this.ctx.createBuffer(2, len, sr);
        for (let ch = 0; ch < 2; ch++) {
            const data = buf.getChannelData(ch);
            let lp = 0;
            for (let i = 0; i < len; i++) {
                const t = i / len;
                // Natural early reflections + smooth diffuse tail
                const early = i < sr * 0.045 && Math.random() < 0.015 ? (Math.random() * 2 - 1) * 0.45 : 0;
                const env = Math.pow(1 - t, decayPower);
                const raw = (Math.random() * 2 - 1) * env + early;
                const alpha = Math.max(0.05, 1 - dampFactor * t);
                lp = lp + alpha * (raw - lp);
                data[i] = lp * 0.68;
            }
        }
        return buf;
    },

    _makeWarmCurve(drive = 2.0) {
        const samples = 512;
        const curve = new Float32Array(samples);
        const denom = Math.tanh(drive) || 1;
        for (let i = 0; i < samples; i++) {
            const x = (i * 2) / samples - 1;
            curve[i] = Math.tanh(x * drive) / denom;
        }
        return curve;
    },

    _out() {
        return this.masterGain || this.ctx.destination;
    },

    _route(node, { pan = 0, room = 0, cave = 0 } = {}) {
        let tail = node;
        if (pan !== 0 && typeof this.ctx.createStereoPanner === 'function') {
            const panner = this.ctx.createStereoPanner();
            panner.pan.value = Math.max(-1, Math.min(1, pan));
            tail.connect(panner);
            tail = panner;
        }
        tail.connect(this._out());
        if (room > 0 && this.reverbSend) {
            const rGain = this.ctx.createGain();
            rGain.gain.value = room;
            tail.connect(rGain);
            rGain.connect(this.reverbSend);
        }
        if (cave > 0 && this.caveReverbSend) {
            const cGain = this.ctx.createGain();
            cGain.gain.value = cave;
            tail.connect(cGain);
            cGain.connect(this.caveReverbSend);
        }
        return tail;
    },

    _createNoiseSource(buffer, startTime, duration, playbackRate = 1.0) {
        const buf = buffer || this.pinkBuffer || this.whiteBuffer;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        if (playbackRate !== 1.0 && src.playbackRate) {
            src.playbackRate.setValueAtTime(playbackRate, startTime);
        }
        const bufDur = buf.duration || 4.0;
        const effectiveDur = duration * Math.max(0.5, playbackRate);
        if (effectiveDur >= bufDur - 0.12) {
            src.loop = true;
            src.start(startTime, Math.random() * (bufDur * 0.5));
            src.stop(startTime + duration + 0.025);
        } else {
            const maxOffset = Math.max(0.01, bufDur - effectiveDur - 0.06);
            src.start(startTime, Math.random() * maxOffset, duration + 0.025);
        }
        return src;
    },

    _createShaper(soft = false) {
        const curve = soft ? this.softCurve : this.warmCurve;
        if (typeof this.ctx.createWaveShaper !== 'function' || !curve) return null;
        const ws = this.ctx.createWaveShaper();
        ws.curve = curve;
        ws.oversample = '2x';
        return ws;
    },

    // Physical modal resonator helper: excites parallel bandpass resonators with
    // a short filtered noise impulse (sounds like real wood, stone, bone, or metal — never a beep)
    _triggerModalBody(startTime, {
        buffer = null,
        impulseDur = 0.028,
        modes = [{ f: 240, q: 7, g: 1.0 }],
        volume = 0.1,
        decay = 0.09,
        pan = 0,
        room = 0.18,
        cave = 0
    } = {}) {
        const src = this._createNoiseSource(buffer || this.pinkBuffer, startTime, Math.max(impulseDur, decay * 0.85));
        const excEnv = this.ctx.createGain();
        excEnv.gain.setValueAtTime(0.0005, startTime);
        excEnv.gain.linearRampToValueAtTime(1.0, startTime + Math.min(0.003, impulseDur * 0.25));
        excEnv.gain.exponentialRampToValueAtTime(0.0005, startTime + impulseDur);
        src.connect(excEnv);

        const outBus = this.ctx.createGain();
        outBus.gain.setValueAtTime(volume, startTime);
        outBus.gain.exponentialRampToValueAtTime(0.0004, startTime + decay);

        for (let i = 0; i < modes.length; i++) {
            const m = modes[i];
            const bp = this.ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(Math.max(45, Math.min(12000, m.f)), startTime);
            bp.Q.value = m.q || 6.0;
            const mg = this.ctx.createGain();
            mg.gain.value = m.g != null ? m.g : 1.0;
            excEnv.connect(bp);
            bp.connect(mg);
            mg.connect(outBus);
        }
        this._route(outBus, { pan, room, cave });
    },

    toggle() {
        this.enabled = !this.enabled;
        if (this.enabled) {
            this.init();
            if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
        } else if (this.ctx) {
            const now = this.ctx.currentTime;
            const fadeNodes = [
                this.windGain, this.foliageGain, this.howlGain,
                this.rainSheetGain, this.rainDropGain,
                this.fireHumGain, this.fireCrackleGain,
                this.riverBodyGain, this.riverTrickleGain,
                this.insectGain, this.musicGain
            ];
            for (let i = 0; i < fadeNodes.length; i++) {
                if (fadeNodes[i]) fadeNodes[i].gain.setTargetAtTime(0, now, 0.14);
            }
        }
        return this.enabled;
    },

    // ========================================================================
    // Continuous Layered Ambience: Wind, Foliage, Rain, Campfire, River, Insects
    // ========================================================================
    updateRain(intensity = 0, dt = 0.016, isUnderground = false, muffle = 1.0) {
        if (!this.enabled || !this.ctx || !this.rainSheetGain) return;
        const now = this.ctx.currentTime;
        const stepDt = Number.isFinite(dt) ? Math.max(0, Math.min(0.5, dt)) : 0.016;
        const level = isUnderground ? 0 : Math.max(0, Math.min(1, Number.isFinite(intensity) ? intensity : 0));
        const mf = Math.max(0.25, Math.min(1.0, Number.isFinite(muffle) ? muffle : 1.0));
        this._rainLevel = level;

        if (level <= 0.008) {
            this.rainSheetGain.gain.setTargetAtTime(0, now, 0.55);
            if (this.rainDropGain) this.rainDropGain.gain.setTargetAtTime(0, now, 0.45);
            return;
        }

        // Gentle, warm rainfall bed (smoothly low-pass muffled & faded as player walks deeper into caves)
        const swell = 0.88 + 0.12 * Math.sin(this.ambiencePhase * 0.43 + 1.4);
        const sheetVol = (0.007 + level * 0.020) * swell;
        const dropVol = (0.005 + level * 0.017) * swell * mf;

        this.rainSheetGain.gain.setTargetAtTime(sheetVol, now, 0.45);
        this.rainSheetFilter.frequency.setTargetAtTime((560 + level * 310) * mf, now, 0.5);

        if (this.rainDropGain && this.rainDropFilter) {
            this.rainDropGain.gain.setTargetAtTime(dropVol, now, 0.35);
            this.rainDropFilter.frequency.setTargetAtTime((1420 + level * 520 + 120 * Math.sin(this.ambiencePhase * 0.9)) * mf, now, 0.35);
        }

        // Subtle close-up leaf/puddle droplet plinks
        this.rainPlinkTimer -= stepDt * (0.55 + level * 1.2);
        if (this.rainPlinkTimer <= 0) {
            this.rainPlinkTimer = 0.18 + Math.random() * 0.42;
            const t = now + Math.random() * 0.03;
            const pan = (Math.random() - 0.5) * 1.1;
            const f = 1250 + Math.random() * 1950;
            this._triggerModalBody(t, {
                buffer: this.velvetBuffer,
                impulseDur: 0.008,
                modes: [{ f, q: 7.0, g: 1.0 }],
                volume: (0.006 + Math.random() * 0.008) * level,
                decay: 0.026,
                pan,
                room: 0.18
            });
        }
    },

    updateCampfire(proximity = 0, dt = 0.016) {
        if (!this.enabled || !this.ctx || !this.fireHumGain) return;
        const now = this.ctx.currentTime;
        const stepDt = Number.isFinite(dt) ? Math.max(0, Math.min(0.5, dt)) : 0.016;
        const prox = Math.max(0, Math.min(1, Number.isFinite(proximity) ? proximity : 0));
        this._fireLevel = prox;

        if (prox <= 0.01) {
            this.fireHumGain.gain.setTargetAtTime(0, now, 0.35);
            if (this.fireCrackleGain) this.fireCrackleGain.gain.setTargetAtTime(0, now, 0.3);
            return;
        }

        const flicker = 0.82 + 0.18 * Math.sin(this.ambiencePhase * 3.1) + 0.08 * Math.sin(this.ambiencePhase * 7.3);
        this.fireHumGain.gain.setTargetAtTime(0.055 * prox * flicker, now, 0.25);
        this.fireHumFilter.frequency.setTargetAtTime(145 + 65 * flicker, now, 0.22);

        if (this.fireCrackleGain) {
            this.fireCrackleGain.gain.setTargetAtTime(0.068 * prox * (0.75 + 0.25 * flicker), now, 0.2);
        }

        // Randomized warm woody resin snaps & ember pops
        this.firePopTimer -= stepDt;
        if (this.firePopTimer <= 0) {
            this.firePopTimer = 0.18 + Math.random() * 0.65;
            const t = now + Math.random() * 0.02;
            const pan = (Math.random() - 0.5) * 0.45;
            const isWoodPop = Math.random() < 0.45;
            this._triggerModalBody(t, {
                buffer: this.whiteBuffer,
                impulseDur: isWoodPop ? 0.007 : 0.004,
                modes: isWoodPop
                    ? [{ f: 1150 + Math.random() * 900, q: 4.5, g: 0.8 }, { f: 2900 + Math.random() * 1400, q: 5.5, g: 0.6 }]
                    : [{ f: 3400 + Math.random() * 2100, q: 3.5, g: 1.0 }],
                volume: (0.018 + Math.random() * 0.032) * prox,
                decay: isWoodPop ? 0.034 : 0.018,
                pan,
                room: 0.14
            });
        }
    },

    updateRiver(proximity = 0, dt = 0.016) {
        if (!this.enabled || !this.ctx || !this.riverBodyGain) return;
        const now = this.ctx.currentTime;
        const prox = Math.max(0, Math.min(1, Number.isFinite(proximity) ? proximity : 0));
        this._riverLevel = prox;

        if (prox <= 0.01) {
            this.riverBodyGain.gain.setTargetAtTime(0, now, 0.45);
            if (this.riverTrickleGain) this.riverTrickleGain.gain.setTargetAtTime(0, now, 0.4);
            return;
        }

        const flow = 0.88 + 0.12 * Math.sin(this.ambiencePhase * 0.72 + 0.5);
        this.riverBodyGain.gain.setTargetAtTime(0.052 * prox * flow, now, 0.4);
        this.riverBodyFilter.frequency.setTargetAtTime(360 + 140 * flow, now, 0.45);

        if (this.riverTrickleGain && this.riverTrickleFilter) {
            this.riverTrickleGain.gain.setTargetAtTime(0.034 * prox * flow, now, 0.35);
            this.riverTrickleFilter.frequency.setTargetAtTime(1650 + 480 * Math.sin(this.ambiencePhase * 1.15), now, 0.35);
        }
    },

    updateAmbience({
        windSpeed = 5,
        timeOfDay = 12,
        dt = 0.016,
        altitudeFactor = 1.0,
        isUnderground = false,
        rainIntensity = 0,
        fireProximity = 0,
        riverProximity = 0
    } = {}) {
        this.updateWind(windSpeed, timeOfDay, dt, altitudeFactor, isUnderground, null, fireProximity, riverProximity);
        this.updateRain(rainIntensity, dt, isUnderground);
    },

    updateWind(windSpeed = 5, timeOfDay = 12, dt = 0.016, altitudeFactor = 1.0, isUnderground = false, weatherMode = null, fireProximity = null, riverProximity = null) {
        if (!this.enabled || !this.windGain || !this.ctx) return;

        const now = this.ctx.currentTime;
        const stepDt = Number.isFinite(dt) ? Math.max(0, Math.min(0.5, dt)) : 0.016;
        const alt = Number.isFinite(altitudeFactor) ? Math.max(0, altitudeFactor) : 1.0;
        const speed = Number.isFinite(windSpeed) ? Math.max(0, windSpeed) : 5;
        this.windPhase += stepDt * (0.38 + speed * 0.022);
        this.ambiencePhase += stepDt;

        // Optional integrated rain / fire / river updates when passed
        if (typeof weatherMode === 'string') {
            const wm = weatherMode.toLowerCase();
            const rainVal = wm === 'storm' ? 0.95 : (wm === 'rain' ? 0.65 : (wm === 'drizzle' ? 0.35 : 0));
            this.updateRain(rainVal, stepDt, isUnderground);
        } else if (typeof weatherMode === 'number') {
            this.updateRain(weatherMode, stepDt, isUnderground);
        }
        if (typeof fireProximity === 'number') this.updateCampfire(fireProximity, stepDt);
        if (typeof riverProximity === 'number') this.updateRiver(riverProximity, stepDt);

        if (isUnderground || alt <= 0.05) {
            // Smoothly attenuate surface wind, foliage, howl & insects to quiet cavern draft
            this.windGain.gain.setTargetAtTime(0.0024, now, 0.45);
            this.windFilter.frequency.setTargetAtTime(118, now, 0.5);
            if (this.foliageGain) this.foliageGain.gain.setTargetAtTime(0, now, 0.35);
            if (this.howlGain) this.howlGain.gain.setTargetAtTime(0, now, 0.3);
            if (this.insectGain) this.insectGain.gain.setTargetAtTime(0, now, 0.35);
            // Rain fade inside caves is driven smoothly by skylight depth in climate.js

            // Occasional reverberant cavern water drips
            this.caveDripTimer -= stepDt;
            if (this.caveDripTimer <= 0) {
                this.caveDripTimer = 3.2 + Math.random() * 7.2;
                this.playCaveDrip();
            }
            return;
        }

        // Organic multi-harmonic gust breathing
        const gust = 0.82
            + 0.14 * Math.sin(this.windPhase)
            + 0.08 * Math.sin(this.windPhase * 2.13 + 0.7)
            + 0.04 * Math.sin(this.windPhase * 0.37 + 2.4);

        // Layer 1: Elevation + Wind-Speed coupled brown-noise wind bed
        // Quiet whisper in calm low valleys -> strong rushing gales on high mountain peaks & storms
        const elevNorm = Math.max(0, Math.min(1.8, (alt - 0.50) / 1.10));
        const speedNorm = Math.max(0, Math.min(1.6, speed / 22));
        // Smooth, unobtrusive natural wind bed (~60% softer & warmer lowpass cutoff)
        const windPower = (0.005 + speedNorm * 0.052) * (0.45 + elevNorm * 0.72);
        const targetWind = Math.min(0.105, windPower) * gust;
        const targetCutoff = Math.min(520, 95 + speed * 9.5 + elevNorm * 115 + 32 * Math.sin(this.windPhase * 0.61));
        this.windGain.gain.setTargetAtTime(targetWind, now, 0.42);
        this.windFilter.frequency.setTargetAtTime(targetCutoff, now, 0.48);

        // Layer 2: Soft canopy leaf breeze shimmer
        if (this.foliageGain && this.foliageFilter) {
            const canopyMask = Math.max(0.25, 1.0 - Math.max(0, elevNorm - 0.85) * 0.65);
            const foliageVol = Math.min(0.015, Math.max(0.0006, (speed - 1.5) * 0.00075)) * canopyMask * Math.max(0.35, gust);
            const foliageFreq = 720 + speed * 22 + 120 * Math.sin(this.windPhase * 0.79 + 2.1);
            this.foliageGain.gain.setTargetAtTime(Math.max(0, foliageVol), now, 0.48);
            this.foliageFilter.frequency.setTargetAtTime(Math.min(1750, foliageFreq), now, 0.48);
        }

        // Layer 3: Gentle alpine ridge breeze (mellow Q, never piercing)
        if (this.howlGain && this.howlFilter) {
            if (alt > 1.15 && speed > 4.0) {
                const ridgeIntensity = Math.min(1.0, (alt - 1.15) / 1.15);
                const speedFactor = Math.min(1.0, Math.max(0.15, (speed - 3.5) / 20));
                const howlLfo = 0.56 + 0.44 * Math.sin(this.windPhase * 0.68 + 1.1);
                const howlVol = 0.014 * ridgeIntensity * speedFactor * howlLfo;
                const howlFreq = 480 + ridgeIntensity * 210 + speed * 4.2 + 95 * Math.sin(this.windPhase * 0.49);
                this.howlGain.gain.setTargetAtTime(howlVol, now, 0.52);
                this.howlFilter.frequency.setTargetAtTime(Math.min(1050, howlFreq), now, 0.45);
                this.howlFilter.Q.setTargetAtTime(6.5 + ridgeIntensity * 2.5, now, 0.5);
            } else {
                this.howlGain.gain.setTargetAtTime(0, now, 0.38);
            }
        }

        // Layer 4: Subtle dusk & evening meadow insects (quiet in storms or high alpine peaks)
        if (this.insectGain) {
            const tod = Number.isFinite(timeOfDay) ? timeOfDay : 12;
            const isDuskOrNight = (tod >= 18.2 || tod <= 5.2);
            const quietWeather = alt < 1.35 && speed < 16 && this._rainLevel < 0.25;
            const targetInsects = (isDuskOrNight && quietWeather)
                ? 0.0085 * (0.75 + 0.25 * Math.sin(this.ambiencePhase * 0.29))
                : 0;
            this.insectGain.gain.setTargetAtTime(targetInsects, now, 1.2);
        }

        // Surface distant wildlife ambience (time-of-day aware)
        this.ambientTimer -= stepDt;
        if (this.ambientTimer <= 0) {
            this.ambientTimer = 13 + Math.random() * 19;
            const tod = Number.isFinite(timeOfDay) ? timeOfDay : 12;
            if (tod < 5.3 || tod > 20.3) {
                // Nocturnal forest: owl hoots & occasional distant wolf howl
                if (Math.random() < 0.58) this.playOwlHoot();
                else this.playAnimalCall('canid');
            } else if (tod >= 5.3 && tod <= 8.5) {
                // Dawn chorus: woodland birdsong & occasional distant stag bugle
                if (Math.random() < 0.82) this.playAnimalCall('avian');
                else this.playStagBugle();
            } else if (tod > 8.5 && tod < 17.8) {
                this.playAnimalCall('avian');
            } else {
                // Dusk twilight: stag bugle or early owl
                if (Math.random() < 0.5) this.playStagBugle();
                else this.playOwlHoot();
            }
        }
    },

    // ========================================================================
    // Cavern Water Drip (Micro-Splash + Noise-Excited Minnaert Bubble + Echoes)
    // ========================================================================
    playCaveDrip() {
        if (!this.enabled || !this.ctx) return;
        const now = this.ctx.currentTime;
        const pitchJitter = 0.86 + Math.random() * 0.30;
        const fStart = 580 * pitchJitter;
        const fEnd = 1440 * pitchJitter;
        const baseVol = 0.044 + Math.random() * 0.018;
        const basePan = (Math.random() - 0.5) * 0.68;

        // Tiny surface impact micro-splash before bubble cavity resonance
        if (this.velvetBuffer) {
            this._triggerModalBody(now, {
                buffer: this.velvetBuffer,
                impulseDur: 0.008,
                modes: [{ f: 3400 * pitchJitter, q: 3.4, g: 1.0 }],
                volume: baseVol * 0.42,
                decay: 0.018,
                pan: basePan,
                cave: 0.38
            });
        }

        const scheduleDrop = (delay, vol, cutoff, pan, caveSend) => {
            const t = now + delay;
            const osc = this.ctx.createOscillator();
            const filter = this.ctx.createBiquadFilter();
            const gain = this.ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(fStart, t);
            osc.frequency.exponentialRampToValueAtTime(fEnd, t + 0.042);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(cutoff, t);

            gain.gain.setValueAtTime(0.0004, t);
            gain.gain.linearRampToValueAtTime(vol, t + 0.0035);
            gain.gain.exponentialRampToValueAtTime(0.0004, t + 0.064);

            osc.connect(filter);
            filter.connect(gain);
            this._route(gain, { pan, cave: caveSend });
            osc.start(t);
            osc.stop(t + 0.072);
        };

        // Direct drip + three decaying, spatially-shifted damp cavern reflections
        scheduleDrop(0.003, baseVol, 3200, basePan, 0.65);
        scheduleDrop(0.165 + Math.random() * 0.025, baseVol * 0.36, 1750, -basePan * 0.6, 0.35);
        scheduleDrop(0.355 + Math.random() * 0.035, baseVol * 0.16, 1200, basePan * 0.4, 0.2);
        scheduleDrop(0.585 + Math.random() * 0.045, baseVol * 0.068, 880, -basePan * 0.25, 0.1);
    },

    // ========================================================================
    // Context-Aware Tactile Foley Dispatcher (Replaces Raw Synth Beeps)
    // Preserves 100% signature compatibility with playTone(freq, dur, type, gain)
    // ========================================================================
    playTone(freq, duration = 0.14, type = 'triangle', gain = 0.08) {
        if (!this.enabled || !this.ctx) return;
        const f = Number.isFinite(freq) ? freq : 260;
        const d = Number.isFinite(duration) ? Math.max(0.04, Math.min(1.6, duration)) : 0.14;
        const v = Number.isFinite(gain) ? Math.max(0.005, Math.min(0.24, gain)) : 0.08;
        const t = String(type || 'triangle').toLowerCase();

        // 1. Heavy impact / combat hit / hard fall (previously harsh sawtooth beeps)
        if (t === 'sawtooth') {
            this.playHitImpact(f < 120 ? 'fall' : 'flesh', Math.min(1.2, v / 0.1));
            return;
        }

        // 2. Unbreakable / blocked strike (previously harsh square beep)
        if (t === 'square') {
            this.playMiningHit('metal');
            return;
        }

        // 3. Grass / bush / fern / herb harvest (interaction.js:418 -> 260Hz, 0.09s)
        if (f >= 248 && f <= 272 && d <= 0.11) {
            this.playGrassHarvest();
            return;
        }

        // 4. Furnace / bloomery bellows craft (crafting.js:262 -> 280Hz, 0.18s)
        if (f >= 274 && f <= 292 && d >= 0.16) {
            this.playForgeBellows();
            return;
        }

        // 5. Dodge roll / jump push-off (player.js -> 170Hz or 230Hz)
        if (f >= 160 && f <= 240 && t === 'triangle') {
            this.playMovementFoley(f < 200 ? 'dodge' : 'jump');
            return;
        }

        // 6. Drinking water / fishing splash (crafting.js:191, interaction.js:386,402 -> 405-445Hz sine)
        if (t === 'sine' && f >= 405 && f <= 450) {
            this.playWaterDrink(f <= 418 ? 'splash' : 'drink');
            return;
        }

        // 7. Campfire stoke / thermal spring (335-355Hz)
        if (f >= 335 && f <= 355) {
            this.playCampfireStoke();
            return;
        }

        // 8. Bandage / herb / food use (380-400Hz sine)
        if (t === 'sine' && f >= 380 && f <= 402) {
            this.playParchmentRustle(0.85);
            return;
        }

        // 9. Tracker Sense / soft resonant awareness cue (main.js -> 620Hz sine)
        if (f >= 580 && t === 'sine') {
            this.playTrackerCue();
            return;
        }

        // 10. General crafting / loot / rest / skinning -> tactile wood & parchment foley
        if (f >= 455 && f <= 540) {
            this.playUiClick('craft');
            this.playParchmentRustle(0.55);
            return;
        }

        // Fallback: warm noise-excited wooden kalimba/block tap (zero raw oscillator beep)
        const now = this.ctx.currentTime;
        const jitter = 0.96 + Math.random() * 0.08;
        const safeF = Math.max(120, Math.min(2200, f * jitter));
        this._triggerModalBody(now, {
            buffer: this.pinkBuffer,
            impulseDur: 0.012,
            modes: [
                { f: safeF, q: 11.0, g: 1.0 },
                { f: safeF * 2.02, q: 12.0, g: 0.35 },
                { f: safeF * 3.85, q: 9.0, g: 0.14 }
            ],
            volume: v * 1.15,
            decay: Math.min(0.24, Math.max(0.06, d * 1.15)),
            pan: (Math.random() - 0.5) * 0.12,
            room: 0.18
        });
    },

    // ========================================================================
    // Tactile UI, Parchment, Movement, Combat Impact & Campfire One-Shot Foley
    // ========================================================================
    playUiClick(variant = 'wood') {
        if (!this.enabled || !this.ctx || !this.pinkBuffer) return;
        const now = this.ctx.currentTime;
        const jitter = 0.94 + Math.random() * 0.12;
        const isCraft = variant === 'craft';
        this._triggerModalBody(now, {
            buffer: this.velvetBuffer || this.pinkBuffer,
            impulseDur: 0.009,
            modes: isCraft
                ? [{ f: 420 * jitter, q: 6.5, g: 0.9 }, { f: 1180 * jitter, q: 5.5, g: 0.55 }, { f: 2450 * jitter, q: 4.0, g: 0.25 }]
                : [{ f: 520 * jitter, q: 7.0, g: 0.85 }, { f: 1480 * jitter, q: 5.0, g: 0.45 }],
            volume: isCraft ? 0.085 : 0.06,
            decay: isCraft ? 0.055 : 0.036,
            room: 0.12
        });
    },

    playParchmentRustle(intensity = 1.0) {
        if (!this.enabled || !this.ctx || !this.pinkBuffer) return;
        const now = this.ctx.currentTime;
        const jitter = 0.93 + Math.random() * 0.14;
        const vol = 0.048 * Math.max(0.2, Math.min(1.5, intensity));

        // Two overlapping soft paper/cloth crinkle sweeps
        for (let i = 0; i < 2; i++) {
            const t = now + i * 0.042;
            const dur = 0.085 + i * 0.025;
            const src = this._createNoiseSource(i === 0 ? this.pinkBuffer : this.velvetBuffer, t, dur);
            const bp = this.ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime((1650 + i * 950) * jitter, t);
            bp.frequency.exponentialRampToValueAtTime((1050 + i * 520) * jitter, t + dur);
            bp.Q.value = 1.5;

            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0004, t);
            g.gain.linearRampToValueAtTime(vol * (1 - i * 0.22), t + 0.014);
            g.gain.exponentialRampToValueAtTime(0.0004, t + dur);

            src.connect(bp);
            bp.connect(g);
            this._route(g, { pan: (i - 0.5) * 0.16, room: 0.1 });
        }
    },

    playGrassHarvest() {
        if (!this.enabled || !this.ctx || !this.pinkBuffer) return;
        const now = this.ctx.currentTime;
        const jitter = 0.90 + Math.random() * 0.20;
        const pan = (Math.random() - 0.5) * 0.25;

        // 1. Crisp fibrous stem snap (velvet transient + sharp woody click)
        this._triggerModalBody(now, {
            buffer: this.velvetBuffer || this.whiteBuffer,
            impulseDur: 0.011,
            modes: [
                { f: 1950 * jitter, q: 4.5, g: 0.85 },
                { f: 3650 * jitter, q: 3.8, g: 0.55 }
            ],
            volume: 0.068,
            decay: 0.032,
            pan,
            room: 0.12
        });

        // 2. Two-stage organic leaf brush & foliage rustle
        const brushes = [
            { delay: 0.008, f0: 1450, f1: 920, dur: 0.095, vol: 0.048, buf: this.pinkBuffer },
            { delay: 0.042, f0: 2650, f1: 1550, dur: 0.088, vol: 0.034, buf: this.velvetBuffer }
        ];
        for (let i = 0; i < brushes.length; i++) {
            const b = brushes[i];
            const t = now + b.delay;
            const src = this._createNoiseSource(b.buf, t, b.dur);
            const bp = this.ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(b.f0 * jitter, t);
            bp.frequency.exponentialRampToValueAtTime(b.f1 * jitter, t + b.dur);
            bp.Q.value = 1.4;
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0004, t);
            g.gain.linearRampToValueAtTime(b.vol, t + 0.012);
            g.gain.exponentialRampToValueAtTime(0.0004, t + b.dur);
            src.connect(bp);
            bp.connect(g);
            this._route(g, { pan: pan + (i === 0 ? -0.08 : 0.08), room: 0.14 });
        }
    },

    playForgeBellows() {
        if (!this.enabled || !this.ctx || !this.brownBuffer) return;
        const now = this.ctx.currentTime;
        const jitter = 0.94 + Math.random() * 0.12;

        // 1. Leather bellows air whoosh (sweeping warm draft)
        const airDur = 0.36;
        const air = this._createNoiseSource(this.pinkBuffer, now, airDur);
        const airBp = this.ctx.createBiquadFilter();
        airBp.type = 'bandpass';
        airBp.frequency.setValueAtTime(280 * jitter, now);
        airBp.frequency.exponentialRampToValueAtTime(920 * jitter, now + 0.14);
        airBp.frequency.exponentialRampToValueAtTime(340 * jitter, now + airDur);
        airBp.Q.value = 1.3;
        const airG = this.ctx.createGain();
        airG.gain.setValueAtTime(0.0005, now);
        airG.gain.linearRampToValueAtTime(0.095, now + 0.08);
        airG.gain.exponentialRampToValueAtTime(0.0005, now + airDur);
        air.connect(airBp);
        airBp.connect(airG);
        this._route(airG, { room: 0.22 });

        // 2. Coal/ember flare hiss & crackle
        const ember = this._createNoiseSource(this.crackleBuffer || this.velvetBuffer, now + 0.05, 0.34);
        const emBp = this.ctx.createBiquadFilter();
        emBp.type = 'bandpass';
        emBp.frequency.value = 2850 * jitter;
        emBp.Q.value = 1.6;
        const emG = this.ctx.createGain();
        emG.gain.setValueAtTime(0.0005, now + 0.05);
        emG.gain.linearRampToValueAtTime(0.058, now + 0.12);
        emG.gain.exponentialRampToValueAtTime(0.0005, now + 0.39);
        ember.connect(emBp);
        emBp.connect(emG);
        this._route(emG, { room: 0.2 });
    },

    playCampfireStoke() {
        if (!this.enabled || !this.ctx || !this.brownBuffer) return;
        const now = this.ctx.currentTime;
        const jitter = 0.93 + Math.random() * 0.14;

        // Warm flame puff
        const puff = this._createNoiseSource(this.brownBuffer, now, 0.24);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(380 * jitter, now);
        lp.frequency.exponentialRampToValueAtTime(140, now + 0.22);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0005, now);
        g.gain.linearRampToValueAtTime(0.09, now + 0.035);
        g.gain.exponentialRampToValueAtTime(0.0005, now + 0.24);
        puff.connect(lp);
        lp.connect(g);
        this._route(g, { room: 0.18 });

        // 3 randomized woody spark pops
        for (let i = 0; i < 3; i++) {
            const t = now + 0.02 + i * 0.048 + Math.random() * 0.02;
            this._triggerModalBody(t, {
                buffer: this.whiteBuffer,
                impulseDur: 0.007,
                modes: [{ f: (1800 + Math.random() * 2200) * jitter, q: 4.5, g: 1.0 }],
                volume: 0.045 * (1 - i * 0.2),
                decay: 0.028,
                pan: (Math.random() - 0.5) * 0.35,
                room: 0.16
            });
        }
    },

    playWaterDrink(mode = 'drink') {
        if (!this.enabled || !this.ctx || !this.pinkBuffer) return;
        const now = this.ctx.currentTime;
        const jitter = 0.92 + Math.random() * 0.16;

        if (mode === 'splash') {
            // Fishing cast / river splash
            const sp = this._createNoiseSource(this.pinkBuffer, now, 0.18);
            const bp = this.ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(620 * jitter, now);
            bp.frequency.exponentialRampToValueAtTime(1950 * jitter, now + 0.12);
            bp.Q.value = 1.6;
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0005, now);
            g.gain.linearRampToValueAtTime(0.068, now + 0.018);
            g.gain.exponentialRampToValueAtTime(0.0005, now + 0.18);
            sp.connect(bp);
            bp.connect(g);
            this._route(g, { room: 0.2 });
            return;
        }

        // Two soft organic water sloshes / gulps
        for (let i = 0; i < 2; i++) {
            const t = now + i * 0.115;
            const src = this._createNoiseSource(this.pinkBuffer, t, 0.095);
            const bp = this.ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime((420 + i * 90) * jitter, t);
            bp.frequency.exponentialRampToValueAtTime((1080 + i * 160) * jitter, t + 0.08);
            bp.Q.value = 3.8;
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0005, t);
            g.gain.linearRampToValueAtTime(0.048 * (1 - i * 0.18), t + 0.018);
            g.gain.exponentialRampToValueAtTime(0.0005, t + 0.092);
            src.connect(bp);
            bp.connect(g);
            this._route(g, { room: 0.12 });
        }
    },

    playMovementFoley(kind = 'jump') {
        if (!this.enabled || !this.ctx || !this.pinkBuffer) return;
        const now = this.ctx.currentTime;
        const jitter = 0.92 + Math.random() * 0.16;
        const isDodge = kind === 'dodge';

        // Soft cloth/leather whoosh
        const dur = isDodge ? 0.22 : 0.11;
        const src = this._createNoiseSource(this.pinkBuffer, now, dur);
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime((isDodge ? 580 : 820) * jitter, now);
        bp.frequency.exponentialRampToValueAtTime((isDodge ? 260 : 420) * jitter, now + dur);
        bp.Q.value = 1.25;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0005, now);
        g.gain.linearRampToValueAtTime(isDodge ? 0.072 : 0.044, now + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
        src.connect(bp);
        bp.connect(g);
        this._route(g, { room: 0.12 });

        // Ground push-off scuff
        this._triggerModalBody(now, {
            buffer: this.brownBuffer,
            impulseDur: 0.024,
            modes: [{ f: (isDodge ? 140 : 185) * jitter, q: 2.2, g: 1.0 }],
            volume: isDodge ? 0.075 : 0.055,
            decay: 0.068,
            room: 0.08
        });
    },

    playHitImpact(kind = 'flesh', intensity = 1.0) {
        if (!this.enabled || !this.ctx || !this.brownBuffer) return;
        const now = this.ctx.currentTime;
        const jitter = 0.91 + Math.random() * 0.18;
        const scale = Math.max(0.4, Math.min(1.4, intensity));
        const isFall = kind === 'fall';

        // 1. Heavy dull physical thud (low-passed brown noise — zero synth kick)
        const thud = this._createNoiseSource(this.brownBuffer, now, isFall ? 0.19 : 0.12);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime((isFall ? 260 : 340) * jitter, now);
        lp.frequency.exponentialRampToValueAtTime(68, now + (isFall ? 0.17 : 0.10));
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.18 * scale, now);
        g.gain.exponentialRampToValueAtTime(0.0005, now + (isFall ? 0.185 : 0.115));
        thud.connect(lp);
        lp.connect(g);
        this._route(g, { room: 0.16 });

        // 2. Crisp impact slap / grit scatter
        this._triggerModalBody(now, {
            buffer: isFall ? this.velvetBuffer : this.pinkBuffer,
            impulseDur: 0.016,
            modes: isFall
                ? [{ f: 460 * jitter, q: 2.4, g: 0.9 }, { f: 1420 * jitter, q: 2.2, g: 0.45 }]
                : [{ f: 680 * jitter, q: 2.8, g: 0.9 }, { f: 1950 * jitter, q: 2.5, g: 0.5 }],
            volume: 0.085 * scale,
            decay: isFall ? 0.095 : 0.055,
            room: 0.16
        });
    },

    playTrackerCue() {
        if (!this.enabled || !this.ctx || !this.pinkBuffer) return;
        const now = this.ctx.currentTime;
        // Soft breathy wind-chime / wooden resonance whisper
        const src = this._createNoiseSource(this.pinkBuffer, now, 0.42);
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(587.33, now);
        bp.frequency.exponentialRampToValueAtTime(880.0, now + 0.28);
        bp.Q.value = 14.0;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0004, now);
        g.gain.linearRampToValueAtTime(0.042, now + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0004, now + 0.40);
        src.connect(bp);
        bp.connect(g);
        this._route(g, { room: 0.48 });
    },

    // ========================================================================
    // Realistic Multi-Layer Physical Footsteps (Zero Synth-Kick Oscillators)
    // Surfaces: 'grass', 'dirt', 'stone', 'rock', 'gravel', 'sand',
    //           'mud', 'snow', 'water', 'wood', 'plank', 'timber'
    // ========================================================================
    playFootstep(surface = 'grass') {
        if (!this.enabled) return;
        if (!this.ctx) this.init();
        if (!this.ctx || !this.pinkBuffer) return;
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        const now = this.ctx.currentTime;
        const s = String(surface || 'grass').toLowerCase();

        // Subtle natural left/right stride alternation + micro-pitch variation
        this._stepSide = -this._stepSide;
        const strideBias = this._stepSide > 0 ? 1.025 : 0.975;
        const jitter = (0.91 + Math.random() * 0.18) * strideBias;
        const stepPan = this._stepSide * (0.05 + Math.random() * 0.05);

        if (s === 'ice' || s === 'crystal') {
            const isCry = s === 'crystal';
            this._triggerModalBody(now, {
                buffer: this.velvetBuffer,
                impulseDur: 0.014,
                modes: [
                    { f: (isCry ? 1480 : 1120) * jitter, q: 11.0, g: 1.0 },
                    { f: (isCry ? 2320 : 1860) * jitter, q: 12.0, g: 0.65 },
                    { f: (isCry ? 3480 : 2750) * jitter, q: 9.0,  g: 0.35 }
                ],
                volume: 0.39,
                decay: isCry ? 0.14 : 0.09,
                pan: stepPan,
                room: 0.28
            });
            const scrape = this._createNoiseSource(this.velvetBuffer, now + 0.008, 0.045);
            const hp = this.ctx.createBiquadFilter();
            hp.type = 'bandpass'; hp.frequency.value = 3400 * jitter; hp.Q.value = 1.8;
            const sg = this.ctx.createGain();
            sg.gain.setValueAtTime(0.310, now + 0.008);
            sg.gain.exponentialRampToValueAtTime(0.0005, now + 0.052);
            scrape.connect(hp); hp.connect(sg);
            this._route(sg, { pan: stepPan, room: 0.20 });
            return;
        }

        if (s === 'ore' || s === 'metal') {
            this._triggerModalBody(now, {
                buffer: this.pinkBuffer,
                impulseDur: 0.016,
                modes: [
                    { f: 420 * jitter, q: 6.5, g: 0.9 },
                    { f: 1180 * jitter, q: 10.0, g: 0.8 },
                    { f: 2150 * jitter, q: 11.0, g: 0.45 }
                ],
                volume: 0.41,
                decay: 0.11,
                pan: stepPan,
                room: 0.25
            });
            return;
        }

        if (s === 'wood' || s === 'plank' || s === 'timber') {
            // Hollow resonant plank thud (3-mode wooden cavity resonance) + boot heel knock + dry scuff
            this._triggerModalBody(now, {
                buffer: this.pinkBuffer,
                impulseDur: 0.022,
                modes: [
                    { f: 148 * jitter, q: 5.5, g: 1.0 },
                    { f: 335 * jitter, q: 6.2, g: 0.72 },
                    { f: 690 * jitter, q: 5.0, g: 0.34 }
                ],
                volume: 0.520,
                decay: 0.088,
                pan: stepPan,
                room: 0.24
            });

            // Boot heel contact & toe-roll sole scuff
            const scuff = this._createNoiseSource(this.velvetBuffer, now + 0.022, 0.042);
            const scBp = this.ctx.createBiquadFilter();
            scBp.type = 'bandpass';
            scBp.frequency.value = 1580 * jitter;
            scBp.Q.value = 2.0;
            const scG = this.ctx.createGain();
            scG.gain.setValueAtTime(0.105, now + 0.022);
            scG.gain.exponentialRampToValueAtTime(0.0004, now + 0.062);
            scuff.connect(scBp);
            scBp.connect(scG);
            this._route(scG, { pan: stepPan, room: 0.16 });
            return;
        }

        if (s === 'gravel') {
            // Dedicated crunchy multi-pebble gravel footstep (rolling stone clicks + crisp grit)
            for (let i = 0; i < 10; i++) {
                const offset = i * 0.009 + Math.random() * 0.007;
                const t = now + offset;
                const grainDur = 0.018 + Math.random() * 0.012;
                const src = this._createNoiseSource(this.velvetBuffer || this.whiteBuffer, t, grainDur);
                const bp = this.ctx.createBiquadFilter();
                bp.type = i % 2 === 0 ? 'bandpass' : 'highpass';
                bp.frequency.setValueAtTime((2250 + (i % 4) * 520) * jitter, t);
                bp.Q.value = 3.1;
                const g = this.ctx.createGain();
                const peak = 0.205 * (1 - i * 0.065);
                g.gain.setValueAtTime(0.0004, t);
                g.gain.linearRampToValueAtTime(peak, t + 0.002);
                g.gain.exponentialRampToValueAtTime(0.0004, t + grainDur);
                src.connect(bp);
                bp.connect(g);
                this._route(g, { pan: stepPan + (Math.random() - 0.5) * 0.28, room: 0.14 });
            }
            const weight = this._createNoiseSource(this.brownBuffer, now, 0.065);
            const wLp = this.ctx.createBiquadFilter();
            wLp.type = 'lowpass';
            wLp.frequency.value = 250;
            const wG = this.ctx.createGain();
            wG.gain.setValueAtTime(0.23, now);
            wG.gain.exponentialRampToValueAtTime(0.0004, now + 0.064);
            weight.connect(wLp);
            wLp.connect(wG);
            this._route(wG, { pan: stepPan });
            return;
        }

        if (s === 'sand') {
            for (let i = 0; i < 5; i++) {
                const offset = (i * 0.015) + Math.random() * 0.008;
                const t = now + offset;
                const grainDur = 0.034;
                const src = this._createNoiseSource(this.pinkBuffer, t, grainDur);
                const bp = this.ctx.createBiquadFilter();
                bp.type = i % 3 === 0 ? 'highpass' : 'bandpass';
                bp.frequency.setValueAtTime(1450 * jitter + i * 310, t);
                bp.Q.value = 1.3;
                const g = this.ctx.createGain();
                const peak = 0.132 * (1 - i * 0.08);
                g.gain.setValueAtTime(0.0004, t);
                g.gain.linearRampToValueAtTime(peak, t + 0.003);
                g.gain.exponentialRampToValueAtTime(0.0004, t + grainDur);
                src.connect(bp);
                bp.connect(g);
                this._route(g, { pan: stepPan + (Math.random() - 0.5) * 0.2, room: 0.12 });
            }
            const weight = this._createNoiseSource(this.brownBuffer, now, 0.07);
            const wLp = this.ctx.createBiquadFilter();
            wLp.type = 'lowpass';
            wLp.frequency.value = 165;
            const wG = this.ctx.createGain();
            wG.gain.setValueAtTime(0.228, now);
            wG.gain.exponentialRampToValueAtTime(0.0004, now + 0.068);
            weight.connect(wLp);
            wLp.connect(wG);
            this._route(wG, { pan: stepPan });
            return;
        }

        if (s === 'stone' || s === 'rock') {
            // Crisp mineral tap (3-mode dense rock resonator) + gritty sole scrape
            this._triggerModalBody(now, {
                buffer: this.velvetBuffer || this.whiteBuffer,
                impulseDur: 0.012,
                modes: [
                    { f: 420 * jitter, q: 4.0, g: 0.65 },
                    { f: 1180 * jitter, q: 5.2, g: 0.85 },
                    { f: 2680 * jitter, q: 4.8, g: 0.62 }
                ],
                volume: 0.60,
                decay: 0.046,
                pan: stepPan,
                room: 0.24
            });

            // Heel impact weight
            const heel = this._createNoiseSource(this.brownBuffer, now, 0.04);
            const hLp = this.ctx.createBiquadFilter();
            hLp.type = 'lowpass';
            hLp.frequency.value = 210;
            const hG = this.ctx.createGain();
            hG.gain.setValueAtTime(0.255, now);
            hG.gain.exponentialRampToValueAtTime(0.0004, now + 0.038);
            heel.connect(hLp);
            hLp.connect(hG);
            this._route(hG, { pan: stepPan, room: 0.14 });

            // Gritty mineral scrape on toe-off
            const grit = this._createNoiseSource(this.velvetBuffer, now + 0.022, 0.044);
            const gritBp = this.ctx.createBiquadFilter();
            gritBp.type = 'bandpass';
            gritBp.frequency.setValueAtTime(3250 * jitter, now + 0.022);
            gritBp.frequency.exponentialRampToValueAtTime(2100 * jitter, now + 0.064);
            gritBp.Q.value = 1.8;
            const gritG = this.ctx.createGain();
            gritG.gain.setValueAtTime(0.095, now + 0.022);
            gritG.gain.exponentialRampToValueAtTime(0.0004, now + 0.065);
            grit.connect(gritBp);
            gritBp.connect(gritG);
            this._route(gritG, { pan: stepPan, room: 0.14 });
            return;
        }

        if (s === 'snow') {
            // Crunchy high-pass granular snow compress (velvet crystal fractures + cold squeak + powder bed)
            const squeakSrc = this._createNoiseSource(this.velvetBuffer, now, 0.125);
            const squeakBp = this.ctx.createBiquadFilter();
            squeakBp.type = 'bandpass';
            squeakBp.frequency.setValueAtTime(1420 * jitter, now);
            squeakBp.frequency.exponentialRampToValueAtTime(2650 * jitter, now + 0.095);
            squeakBp.Q.value = 6.2;
            const squeakG = this.ctx.createGain();
            squeakG.gain.setValueAtTime(0.0006, now);
            squeakG.gain.linearRampToValueAtTime(0.38, now + 0.022);
            squeakG.gain.exponentialRampToValueAtTime(0.0004, now + 0.118);
            squeakSrc.connect(squeakBp);
            squeakBp.connect(squeakG);
            this._route(squeakG, { pan: stepPan, room: 0.06 });

            // Staggered ice-crystal micro-crunch grains
            for (let i = 0; i < 5; i++) {
                const t = now + 0.008 + i * 0.017 + Math.random() * 0.007;
                const ic = this._createNoiseSource(this.velvetBuffer, t, 0.024);
                const icHp = this.ctx.createBiquadFilter();
                icHp.type = 'highpass';
                icHp.frequency.value = (2400 + i * 480) * jitter;
                const icG = this.ctx.createGain();
                icG.gain.setValueAtTime(0.096 * (1 - i * 0.12), t);
                icG.gain.exponentialRampToValueAtTime(0.0004, t + 0.022);
                ic.connect(icHp);
                icHp.connect(icG);
                this._route(icG, { pan: stepPan + (Math.random() - 0.5) * 0.14 });
            }

            // Deep muffled powder compression bed
            const comp = this._createNoiseSource(this.brownBuffer, now, 0.105);
            const compLp = this.ctx.createBiquadFilter();
            compLp.type = 'lowpass';
            compLp.frequency.setValueAtTime(210, now);
            compLp.frequency.exponentialRampToValueAtTime(95, now + 0.1);
            const compG = this.ctx.createGain();
            compG.gain.setValueAtTime(0.275, now);
            compG.gain.exponentialRampToValueAtTime(0.0004, now + 0.1);
            comp.connect(compLp);
            compLp.connect(compG);
            this._route(compG, { pan: stepPan });
            return;
        }

        if (s === 'water' || s === 'mud') {
            const isMud = s === 'mud';
            // 1. Primary wet displacement / squelch sweep
            const sweepSrc = this._createNoiseSource(this.pinkBuffer, now, 0.15);
            const sweepBp = this.ctx.createBiquadFilter();
            sweepBp.type = 'bandpass';
            sweepBp.frequency.setValueAtTime((isMud ? 270 : 380) * jitter, now);
            sweepBp.frequency.exponentialRampToValueAtTime((isMud ? 840 : 1380) * jitter, now + 0.12);
            sweepBp.Q.value = isMud ? 5.6 : 3.0;
            const sweepG = this.ctx.createGain();
            sweepG.gain.setValueAtTime(0.0006, now);
            sweepG.gain.linearRampToValueAtTime(isMud ? 0.125 : 0.120, now + 0.016);
            sweepG.gain.exponentialRampToValueAtTime(0.0004, now + 0.145);
            sweepSrc.connect(sweepBp);
            sweepBp.connect(sweepG);
            this._route(sweepG, { pan: stepPan, room: 0.16 });

            // 2. Wet spray / mud texture burst
            const spray = this._createNoiseSource(this.velvetBuffer, now + 0.014, 0.13);
            const spBp = this.ctx.createBiquadFilter();
            spBp.type = 'bandpass';
            spBp.frequency.setValueAtTime((isMud ? 980 : 2350) * jitter, now + 0.014);
            spBp.Q.value = 1.3;
            const spG = this.ctx.createGain();
            spG.gain.setValueAtTime(isMud ? 0.062 : 0.088, now + 0.014);
            spG.gain.exponentialRampToValueAtTime(0.0004, now + 0.14);
            spray.connect(spBp);
            spBp.connect(spG);
            this._route(spG, { pan: stepPan, room: 0.16 });

            if (isMud) {
                // Sticky mud suction release squelch (noise-filtered resonant sweep — no synth boop)
                const suc = this._createNoiseSource(this.pinkBuffer, now + 0.055, 0.075);
                const sucBp = this.ctx.createBiquadFilter();
                sucBp.type = 'bandpass';
                sucBp.frequency.setValueAtTime(260 * jitter, now + 0.055);
                sucBp.frequency.exponentialRampToValueAtTime(780 * jitter, now + 0.115);
                sucBp.Q.value = 8.5;
                const sucG = this.ctx.createGain();
                sucG.gain.setValueAtTime(0.0005, now + 0.055);
                sucG.gain.linearRampToValueAtTime(0.185, now + 0.072);
                sucG.gain.exponentialRampToValueAtTime(0.0004, now + 0.128);
                suc.connect(sucBp);
                sucBp.connect(sucG);
                this._route(sucG, { pan: stepPan });
            } else {
                // Multi-bubble water splash pops (4 staggered tiny resonant bubble bursts)
                for (let b = 0; b < 4; b++) {
                    const bt = now + 0.022 + b * 0.026 + Math.random() * 0.012;
                    const bf = (580 + Math.random() * 1150) * jitter;
                    const bub = this._createNoiseSource(this.velvetBuffer, bt, 0.032);
                    const bBp = this.ctx.createBiquadFilter();
                    bBp.type = 'bandpass';
                    bBp.frequency.setValueAtTime(bf, bt);
                    bBp.frequency.exponentialRampToValueAtTime(bf * 1.9, bt + 0.028);
                    bBp.Q.value = 11.0;
                    const bG = this.ctx.createGain();
                    bG.gain.setValueAtTime(0.138 * (1 - b * 0.18), bt);
                    bG.gain.exponentialRampToValueAtTime(0.0004, bt + 0.03);
                    bub.connect(bBp);
                    bBp.connect(bG);
                    this._route(bG, { pan: stepPan + (Math.random() - 0.5) * 0.26, room: 0.18 });
                }
            }
            return;
        }

        // Default: 'grass' vs 'dirt' — clearly audible natural footsteps (distinct leafy swish vs earthy soil crunch)
        const isDirt = (s === 'dirt');
        const scheduleRustle = (delay, f0, f1, q, peak, dur, buf) => {
            const t = now + delay;
            const src = this._createNoiseSource(buf || this.pinkBuffer, t, dur);
            const bp = this.ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(f0 * jitter, t);
            bp.frequency.exponentialRampToValueAtTime(f1 * jitter, t + dur);
            bp.Q.value = q;

            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0005, t);
            g.gain.linearRampToValueAtTime(peak, t + 0.009);
            g.gain.exponentialRampToValueAtTime(0.0005, t + dur);

            src.connect(bp);
            bp.connect(g);
            this._route(g, { pan: stepPan, room: 0.14 });
        };

        if (isDirt) {
            // Packed earth thump + crisp dry soil grit crunch
            scheduleRustle(0, 680, 380, 1.1, 0.275, 0.068, this.pinkBuffer);
            scheduleRustle(0.015, 2200, 1250, 1.5, 0.160, 0.052, this.velvetBuffer);
            scheduleRustle(0.030, 1180, 740, 1.3, 0.148, 0.055, this.pinkBuffer);
        } else {
            // Crisp grass blade swish + tactile turf heel impact + toe-lift brush
            scheduleRustle(0, 1080, 680, 1.15, 0.245, 0.072, this.pinkBuffer);
            scheduleRustle(0.016, 3100, 1850, 1.4, 0.150, 0.058, this.velvetBuffer);
            scheduleRustle(0.032 + Math.random() * 0.01, 1680, 1120, 1.25, 0.175, 0.064, this.pinkBuffer);
        }

        // Grounded earthen sole compression thud
        const earth = this._createNoiseSource(this.brownBuffer, now, 0.075);
        const eLp = this.ctx.createBiquadFilter();
        eLp.type = 'lowpass';
        eLp.frequency.setValueAtTime((isDirt ? 240 : 205) * jitter, now);
        eLp.frequency.exponentialRampToValueAtTime(88, now + 0.070);
        const eG = this.ctx.createGain();
        eG.gain.setValueAtTime(isDirt ? 0.58 : 0.48, now);
        eG.gain.exponentialRampToValueAtTime(0.0005, now + 0.074);
        earth.connect(eLp);
        eLp.connect(eG);
        this._route(eG, { pan: stepPan });
    },

    // ========================================================================
    // Wood Chopping (Deep Hollow Trunk Thump + Splinter Crack + Canopy Leaf Rustle)
    // ========================================================================
    playWoodChop() {
        if (!this.enabled || !this.ctx || !this.pinkBuffer) return;
        const now = this.ctx.currentTime;
        const jitter = 0.91 + Math.random() * 0.18;

        // 1. Deep hollow timber trunk thump (3-mode cavity resonance, no synth tom)
        this._triggerModalBody(now, {
            buffer: this.pinkBuffer,
            impulseDur: 0.024,
            modes: [
                { f: 118 * jitter, q: 5.0, g: 1.0 },
                { f: 248 * jitter, q: 6.0, g: 0.85 },
                { f: 525 * jitter, q: 4.8, g: 0.42 }
            ],
            volume: 0.21,
            decay: 0.115,
            room: 0.26
        });

        // 2. Crisp axe-edge bite into bark
        const bite = this._createNoiseSource(this.whiteBuffer, now, 0.022);
        const biteBp = this.ctx.createBiquadFilter();
        biteBp.type = 'bandpass';
        biteBp.frequency.value = 2150 * jitter;
        biteBp.Q.value = 2.2;
        const biteG = this.ctx.createGain();
        biteG.gain.setValueAtTime(0.088, now);
        biteG.gain.exponentialRampToValueAtTime(0.0004, now + 0.02);
        bite.connect(biteBp);
        biteBp.connect(biteG);
        this._route(biteG, { room: 0.22 });

        // 3. Sharp wood-fiber splinter cracks (3 staggered organic snaps)
        for (let i = 0; i < 3; i++) {
            const t = now + 0.008 + i * 0.018 + Math.random() * 0.007;
            this._triggerModalBody(t, {
                buffer: this.velvetBuffer || this.whiteBuffer,
                impulseDur: 0.012,
                modes: [
                    { f: (1650 + i * 780) * jitter, q: 3.4, g: 0.9 },
                    { f: (3100 + i * 620) * jitter, q: 4.2, g: 0.5 }
                ],
                volume: 0.068 * (1 - i * 0.2),
                decay: 0.036,
                pan: (i - 1) * 0.22,
                room: 0.2
            });
        }

        // 4. Scattered flying wood chips (light hollow ticks)
        for (let c = 0; c < 3; c++) {
            const ct = now + 0.06 + c * 0.038 + Math.random() * 0.024;
            this._triggerModalBody(ct, {
                buffer: this.pinkBuffer,
                impulseDur: 0.008,
                modes: [{ f: (1080 + Math.random() * 920) * jitter, q: 5.5, g: 1.0 }],
                volume: 0.032 * (1 - c * 0.22),
                decay: 0.022,
                pan: (Math.random() - 0.5) * 0.7,
                room: 0.16
            });
        }

        // 5. Subtle overhead canopy leaf rustle from the tree shuddering (~75ms after strike)
        const leafStart = now + 0.072;
        const leafDur = 0.28;
        const leaf = this._createNoiseSource(this.pinkBuffer, leafStart, leafDur);
        const leafBp = this.ctx.createBiquadFilter();
        leafBp.type = 'bandpass';
        leafBp.frequency.setValueAtTime(1850 * jitter, leafStart);
        leafBp.frequency.exponentialRampToValueAtTime(1020 * jitter, leafStart + leafDur);
        leafBp.Q.value = 1.1;
        const leafG = this.ctx.createGain();
        leafG.gain.setValueAtTime(0.0004, leafStart);
        leafG.gain.linearRampToValueAtTime(0.026, leafStart + 0.065);
        leafG.gain.exponentialRampToValueAtTime(0.0004, leafStart + leafDur);
        leaf.connect(leafBp);
        leafBp.connect(leafG);
        this._route(leafG, { pan: (Math.random() - 0.5) * 0.4, room: 0.28 });
    },

    // ========================================================================
    // Stone / Ore / Dirt Mining Foley
    // ========================================================================
    playMiningHit(material = 'stone') {
        if (!this.enabled || !this.ctx || !this.whiteBuffer) return;
        const now = this.ctx.currentTime;
        const m = String(material || 'stone').toLowerCase();
        const jitter = 0.92 + Math.random() * 0.16;

        if (m === 'wood' || m === 'timber' || m === 'log' || m === 'plank') {
            this.playWoodChop();
            return;
        }

        if (m === 'gravel' || m === 'rubble') {
            for (let i = 0; i < 8; i++) {
                const t = now + i * 0.015 + Math.random() * 0.01;
                const src = this._createNoiseSource(this.velvetBuffer || this.whiteBuffer, t, 0.032);
                const bp = this.ctx.createBiquadFilter();
                bp.type = 'bandpass';
                bp.frequency.value = (1550 + Math.random() * 1400) * jitter;
                bp.Q.value = 2.8;
                const g = this.ctx.createGain();
                g.gain.setValueAtTime(0.068 * (1 - i * 0.09), t);
                g.gain.exponentialRampToValueAtTime(0.0004, t + 0.03);
                src.connect(bp);
                bp.connect(g);
                this._route(g, { pan: (Math.random() - 0.5) * 0.45, room: 0.15 });
            }
            return;
        }

        if (m === 'dirt' || m === 'soil' || m === 'clay' || m === 'sand' || m === 'mud') {
            // 1. Crisp shovel/pick entry bite
            const bite = this._createNoiseSource(this.velvetBuffer, now, 0.048);
            const biteBp = this.ctx.createBiquadFilter();
            biteBp.type = 'bandpass';
            biteBp.frequency.setValueAtTime(1180 * jitter, now);
            biteBp.Q.value = 1.5;
            const biteG = this.ctx.createGain();
            biteG.gain.setValueAtTime(0.064, now);
            biteG.gain.exponentialRampToValueAtTime(0.0004, now + 0.045);
            bite.connect(biteBp);
            biteBp.connect(biteG);
            this._route(biteG, { room: 0.1 });

            // 2. Heavy earthen body thud (low-passed brown noise, no oscillator)
            const src = this._createNoiseSource(this.brownBuffer, now, 0.15);
            const lp = this.ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(340 * jitter, now);
            lp.frequency.exponentialRampToValueAtTime(88, now + 0.13);
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.15, now);
            g.gain.exponentialRampToValueAtTime(0.0004, now + 0.145);
            src.connect(lp);
            lp.connect(g);
            this._route(g, { room: 0.1 });

            // 3. Crumbling soil & pebble scatter tail
            for (let i = 0; i < 5; i++) {
                const t = now + 0.028 + i * 0.024 + Math.random() * 0.014;
                const crumb = this._createNoiseSource(this.velvetBuffer, t, 0.042);
                const cBp = this.ctx.createBiquadFilter();
                cBp.type = 'bandpass';
                cBp.frequency.value = (760 + Math.random() * 1150) * jitter;
                cBp.Q.value = 1.6;
                const cG = this.ctx.createGain();
                cG.gain.setValueAtTime(0.032 * (1 - i * 0.15), t);
                cG.gain.exponentialRampToValueAtTime(0.0004, t + 0.04);
                crumb.connect(cBp);
                cBp.connect(cG);
                this._route(cG, { pan: (Math.random() - 0.5) * 0.5, room: 0.1 });
            }
            return;
        }

        const isMetal = m === 'ore' || m === 'metal' || m === 'iron' || m === 'gold' || m === 'copper' || m === 'steel';

        // 1. Sharp metallic pickaxe-on-rock clink (noise-excited high-Q modal resonators)
        this._triggerModalBody(now, {
            buffer: this.whiteBuffer,
            impulseDur: 0.014,
            modes: isMetal
                ? [
                    { f: 1460 * jitter, q: 26, g: 0.85 },
                    { f: 2380 * jitter, q: 24, g: 0.70 },
                    { f: 3690 * jitter, q: 20, g: 0.45 },
                    { f: 4920 * jitter, q: 16, g: 0.25 }
                ]
                : [
                    { f: 1080 * jitter, q: 7.5, g: 0.85 },
                    { f: 2420 * jitter, q: 9.0, g: 0.75 },
                    { f: 3850 * jitter, q: 8.0, g: 0.40 }
                ],
            volume: isMetal ? 0.145 : 0.135,
            decay: isMetal ? 0.34 : 0.095,
            room: isMetal ? 0.36 : 0.26
        });

        // 2. Heavy solid rock mass impact (brown noise thump)
        const mass = this._createNoiseSource(this.brownBuffer, now, 0.085);
        const massLp = this.ctx.createBiquadFilter();
        massLp.type = 'lowpass';
        massLp.frequency.setValueAtTime(240 * jitter, now);
        massLp.frequency.exponentialRampToValueAtTime(75, now + 0.075);
        const massG = this.ctx.createGain();
        massG.gain.setValueAtTime(0.115, now);
        massG.gain.exponentialRampToValueAtTime(0.0004, now + 0.082);
        mass.connect(massLp);
        massLp.connect(massG);
        this._route(massG, { room: 0.16 });

        // 3. Crumbling rock rubble & tumbling mineral chips (stereo spread)
        const chips = isMetal ? 5 : 7;
        for (let i = 0; i < chips; i++) {
            const t = now + 0.028 + i * 0.023 + Math.random() * 0.018;
            this._triggerModalBody(t, {
                buffer: this.velvetBuffer || this.whiteBuffer,
                impulseDur: 0.009,
                modes: [{ f: (1550 + Math.random() * 2800) * jitter, q: 4.5, g: 1.0 }],
                volume: 0.044 * (1 - i * 0.1),
                decay: 0.028,
                pan: (Math.random() - 0.5) * 0.72,
                room: 0.2
            });
        }

        // 4. Dusty rock rubble settle tail
        const dust = this._createNoiseSource(this.pinkBuffer, now + 0.042, 0.16);
        const dustBp = this.ctx.createBiquadFilter();
        dustBp.type = 'bandpass';
        dustBp.frequency.value = 920 * jitter;
        dustBp.Q.value = 1.05;
        const dustG = this.ctx.createGain();
        dustG.gain.setValueAtTime(0.028, now + 0.042);
        dustG.gain.exponentialRampToValueAtTime(0.0004, now + 0.195);
        dust.connect(dustBp);
        dustBp.connect(dustG);
        this._route(dustG, { room: 0.18 });
    },

    playAnvilStrike() {
        if (!this.enabled || !this.ctx || !this.whiteBuffer) return;
        const now = this.ctx.currentTime;
        const jitter = 0.985 + Math.random() * 0.03;

        // 1. Crisp hammer-on-hot-steel transient + oak stump base thud
        const hitSrc = this._createNoiseSource(this.whiteBuffer, now, 0.026);
        const hitBp = this.ctx.createBiquadFilter();
        hitBp.type = 'bandpass';
        hitBp.frequency.value = 3250 * jitter;
        hitBp.Q.value = 2.0;
        const hitG = this.ctx.createGain();
        hitG.gain.setValueAtTime(0.11, now);
        hitG.gain.exponentialRampToValueAtTime(0.0004, now + 0.024);
        hitSrc.connect(hitBp);
        hitBp.connect(hitG);
        this._route(hitG, { room: 0.36 });

        const stump = this._createNoiseSource(this.brownBuffer, now, 0.09);
        const stLp = this.ctx.createBiquadFilter();
        stLp.type = 'lowpass';
        stLp.frequency.value = 210 * jitter;
        const stG = this.ctx.createGain();
        stG.gain.setValueAtTime(0.11, now);
        stG.gain.exponentialRampToValueAtTime(0.0004, now + 0.088);
        stump.connect(stLp);
        stLp.connect(stG);
        this._route(stG, { room: 0.2 });

        // 2. Damped inharmonic forged-iron modal ring (warmed through lowpass decay)
        const ringBus = this.ctx.createGain();
        const ringLp = this.ctx.createBiquadFilter();
        ringLp.type = 'lowpass';
        ringLp.frequency.setValueAtTime(5600, now);
        ringLp.frequency.exponentialRampToValueAtTime(1650, now + 0.65);
        ringBus.connect(ringLp);
        this._route(ringLp, { room: 0.44 });

        const partials = [
            { freq: 882,  vol: 0.056, dur: 0.72 },
            { freq: 886,  vol: 0.022, dur: 0.58 },
            { freq: 1354, vol: 0.044, dur: 0.56 },
            { freq: 2126, vol: 0.032, dur: 0.42 },
            { freq: 3310, vol: 0.020, dur: 0.28 },
            { freq: 4480, vol: 0.010, dur: 0.16 }
        ];
        for (let i = 0; i < partials.length; i++) {
            const p = partials[i];
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(p.freq * jitter, now);
            g.gain.setValueAtTime(0.0004, now);
            g.gain.linearRampToValueAtTime(p.vol, now + 0.002);
            g.gain.exponentialRampToValueAtTime(0.0004, now + p.dur);
            osc.connect(g);
            g.connect(ringBus);
            osc.start(now);
            osc.stop(now + p.dur + 0.02);
        }
    },

    playBowLoose() {
        if (!this.enabled || !this.ctx || !this.pinkBuffer) return;
        const now = this.ctx.currentTime;
        const jitter = 0.94 + Math.random() * 0.12;

        // 1. Leather finger-tab / nock release click
        this._triggerModalBody(now, {
            buffer: this.velvetBuffer,
            impulseDur: 0.01,
            modes: [{ f: 2450 * jitter, q: 3.0, g: 1.0 }],
            volume: 0.062,
            decay: 0.026,
            room: 0.15
        });

        // 2. Yew-wood bow-limb recoil thump
        this._triggerModalBody(now, {
            buffer: this.brownBuffer,
            impulseDur: 0.02,
            modes: [{ f: 145 * jitter, q: 4.5, g: 1.0 }, { f: 310 * jitter, q: 4.0, g: 0.45 }],
            volume: 0.14,
            decay: 0.092,
            room: 0.16
        });

        // 3. Taut hemp bowstring twang (filtered warm plucked harmonic decay)
        const strBus = this.ctx.createGain();
        const strLp = this.ctx.createBiquadFilter();
        strLp.type = 'lowpass';
        strLp.frequency.setValueAtTime(1850 * jitter, now);
        strLp.frequency.exponentialRampToValueAtTime(340, now + 0.19);
        const shaper = this._createShaper(true);
        if (shaper) {
            strBus.connect(shaper);
            shaper.connect(strLp);
        } else {
            strBus.connect(strLp);
        }
        this._route(strLp, { room: 0.2 });

        const strPartials = [
            { f0: 278, f1: 144, amp: 0.058, dur: 0.19, wave: 'triangle' },
            { f0: 558, f1: 289, amp: 0.024, dur: 0.13, wave: 'sine' },
            { f0: 842, f1: 438, amp: 0.012, dur: 0.08, wave: 'sine' }
        ];
        for (let i = 0; i < strPartials.length; i++) {
            const sp = strPartials[i];
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = sp.wave;
            osc.frequency.setValueAtTime(sp.f0 * jitter, now);
            osc.frequency.exponentialRampToValueAtTime(sp.f1 * jitter, now + sp.dur);
            g.gain.setValueAtTime(0.0004, now);
            g.gain.linearRampToValueAtTime(sp.amp, now + 0.003);
            g.gain.exponentialRampToValueAtTime(0.0004, now + sp.dur);
            osc.connect(g);
            g.connect(strBus);
            osc.start(now);
            osc.stop(now + sp.dur + 0.015);
        }

        // 4. Aerodynamic arrow whoosh + feather fletching air hiss
        const whooshStart = now + 0.014;
        const whoosh = this._createNoiseSource(this.pinkBuffer, whooshStart, 0.19);
        const wBp = this.ctx.createBiquadFilter();
        wBp.type = 'bandpass';
        wBp.frequency.setValueAtTime(2200 * jitter, whooshStart);
        wBp.frequency.exponentialRampToValueAtTime(520 * jitter, whooshStart + 0.175);
        wBp.Q.value = 2.3;
        const wG = this.ctx.createGain();
        wG.gain.setValueAtTime(0.0004, whooshStart);
        wG.gain.linearRampToValueAtTime(0.08, whooshStart + 0.03);
        wG.gain.exponentialRampToValueAtTime(0.0004, whooshStart + 0.185);
        whoosh.connect(wBp);
        wBp.connect(wG);
        this._route(wG, { room: 0.18 });

        const fletch = this._createNoiseSource(this.velvetBuffer, whooshStart + 0.01, 0.13);
        const fBp = this.ctx.createBiquadFilter();
        fBp.type = 'bandpass';
        fBp.frequency.setValueAtTime(4100 * jitter, whooshStart + 0.01);
        fBp.frequency.exponentialRampToValueAtTime(1800 * jitter, whooshStart + 0.13);
        fBp.Q.value = 3.0;
        const fG = this.ctx.createGain();
        fG.gain.setValueAtTime(0.0004, whooshStart + 0.01);
        fG.gain.linearRampToValueAtTime(0.026, whooshStart + 0.035);
        fG.gain.exponentialRampToValueAtTime(0.0004, whooshStart + 0.135);
        fletch.connect(fBp);
        fBp.connect(fG);
        this._route(fG, { room: 0.15 });
    },

    // ========================================================================
    // River Panning Sift (Rhythmic Wet Gravel & Water Swish in Wooden Pan)
    // ========================================================================
    playPanSift() {
        if (!this.enabled || !this.ctx || !this.pinkBuffer) return;
        const now = this.ctx.currentTime;
        const jitter = 0.94 + Math.random() * 0.12;

        const strokes = [
            { delay: 0.00, dur: 0.28, pan: -0.28, f0: 360, fPeak: 1180, f1: 520, vol: 0.070 },
            { delay: 0.30, dur: 0.32, pan:  0.26, f0: 410, fPeak: 1320, f1: 440, vol: 0.062 }
        ];

        for (let s = 0; s < strokes.length; s++) {
            const st = strokes[s];
            const t = now + st.delay;

            // 1. Sloshing water wave
            const water = this._createNoiseSource(this.pinkBuffer, t, st.dur);
            const wBp = this.ctx.createBiquadFilter();
            wBp.type = 'bandpass';
            wBp.frequency.setValueAtTime(st.f0 * jitter, t);
            wBp.frequency.exponentialRampToValueAtTime(st.fPeak * jitter, t + st.dur * 0.45);
            wBp.frequency.exponentialRampToValueAtTime(st.f1 * jitter, t + st.dur);
            wBp.Q.value = 2.0;
            const wG = this.ctx.createGain();
            wG.gain.setValueAtTime(0.0004, t);
            wG.gain.linearRampToValueAtTime(st.vol, t + st.dur * 0.32);
            wG.gain.exponentialRampToValueAtTime(0.0004, t + st.dur);
            water.connect(wBp);
            wBp.connect(wG);
            this._route(wG, { pan: st.pan, room: 0.18 });

            // 2. Wet sand & fine gravel sliding along the wooden pan
            const grainCount = 6;
            for (let gIdx = 0; gIdx < grainCount; gIdx++) {
                const gt = t + 0.024 + gIdx * (st.dur * 0.13) + Math.random() * 0.012;
                const gDur = 0.032 + Math.random() * 0.015;
                const grit = this._createNoiseSource(this.velvetBuffer, gt, gDur);
                const gBp = this.ctx.createBiquadFilter();
                gBp.type = 'bandpass';
                gBp.frequency.value = (2050 + Math.random() * 2150) * jitter;
                gBp.Q.value = 2.8;
                const gEnv = this.ctx.createGain();
                const arch = Math.sin(((gIdx + 0.5) / grainCount) * Math.PI);
                gEnv.gain.setValueAtTime(0.0004, gt);
                gEnv.gain.linearRampToValueAtTime(0.026 * arch, gt + 0.006);
                gEnv.gain.exponentialRampToValueAtTime(0.0004, gt + gDur);
                grit.connect(gBp);
                gBp.connect(gEnv);
                this._route(gEnv, { pan: st.pan * 0.8 + (Math.random() - 0.5) * 0.25, room: 0.12 });
            }

            // 3. Subtle hollow wooden pan rim resonance
            const rim = this._createNoiseSource(this.brownBuffer, t + 0.02, st.dur * 0.65);
            const rimBp = this.ctx.createBiquadFilter();
            rimBp.type = 'bandpass';
            rimBp.frequency.value = 305 * jitter;
            rimBp.Q.value = 4.2;
            const rimG = this.ctx.createGain();
            rimG.gain.setValueAtTime(0.0004, t + 0.02);
            rimG.gain.linearRampToValueAtTime(0.032, t + st.dur * 0.28);
            rimG.gain.exponentialRampToValueAtTime(0.0004, t + st.dur * 0.65);
            rim.connect(rimBp);
            rimBp.connect(rimG);
            this._route(rimG, { pan: st.pan * 0.5, room: 0.15 });
        }
    },

    // ========================================================================
    // Solid Block Placement & Sapling Planting Foley
    // ========================================================================
    playBlockPlace(material = 'stone') {
        if (!this.enabled || !this.ctx || !this.pinkBuffer) return;
        const now = this.ctx.currentTime;
        const m = String(material || 'stone').toLowerCase();
        const jitter = 0.93 + Math.random() * 0.14;

        if (m === 'gravel' || m === 'rubble') {
            for (let i = 0; i < 9; i++) {
                const t = now + i * 0.014 + Math.random() * 0.009;
                const src = this._createNoiseSource(this.velvetBuffer || this.whiteBuffer, t, 0.028);
                const bp = this.ctx.createBiquadFilter();
                bp.type = i % 2 === 0 ? 'bandpass' : 'highpass';
                bp.frequency.value = (1800 + i * 240) * jitter;
                bp.Q.value = 2.7;
                const g = this.ctx.createGain();
                g.gain.setValueAtTime(0.085 * (1 - i * 0.08), t);
                g.gain.exponentialRampToValueAtTime(0.0004, t + 0.026);
                src.connect(bp);
                bp.connect(g);
                this._route(g, { pan: (Math.random() - 0.5) * 0.35, room: 0.14 });
            }
            return;
        }

        if (m === 'sapling' || m === 'plant' || m === 'dirt' || m === 'soil' || m === 'grass') {
            // Soft earthy pat + soil tuck + leafy sapling rustle
            const soil = this._createNoiseSource(this.brownBuffer, now, 0.12);
            const soilLp = this.ctx.createBiquadFilter();
            soilLp.type = 'lowpass';
            soilLp.frequency.setValueAtTime(340 * jitter, now);
            soilLp.frequency.exponentialRampToValueAtTime(110, now + 0.11);
            const soilG = this.ctx.createGain();
            soilG.gain.setValueAtTime(0.115, now);
            soilG.gain.exponentialRampToValueAtTime(0.0004, now + 0.115);
            soil.connect(soilLp);
            soilLp.connect(soilG);
            this._route(soilG, { room: 0.1 });

            if (m === 'sapling' || m === 'plant' || m === 'grass') {
                const leaf = this._createNoiseSource(this.pinkBuffer, now + 0.022, 0.16);
                const leafBp = this.ctx.createBiquadFilter();
                leafBp.type = 'bandpass';
                leafBp.frequency.setValueAtTime(1950 * jitter, now + 0.022);
                leafBp.frequency.exponentialRampToValueAtTime(1120 * jitter, now + 0.17);
                leafBp.Q.value = 1.5;
                const leafG = this.ctx.createGain();
                leafG.gain.setValueAtTime(0.0004, now + 0.022);
                leafG.gain.linearRampToValueAtTime(0.04, now + 0.055);
                leafG.gain.exponentialRampToValueAtTime(0.0004, now + 0.18);
                leaf.connect(leafBp);
                leafBp.connect(leafG);
                this._route(leafG, { room: 0.16 });
            }
            return;
        }

        if (m === 'wood' || m === 'plank' || m === 'log' || m === 'timber') {
            // Warm timber clunk + crisp wood-on-wood set-down tap
            this._triggerModalBody(now, {
                buffer: this.pinkBuffer,
                impulseDur: 0.02,
                modes: [
                    { f: 165 * jitter, q: 5.0, g: 1.0 },
                    { f: 375 * jitter, q: 5.5, g: 0.72 },
                    { f: 1420 * jitter, q: 3.5, g: 0.30 }
                ],
                volume: 0.155,
                decay: 0.088,
                room: 0.24
            });
            return;
        }

        // Default: 'stone' / 'rock' / 'metal' — heavy masonry thud + crisp stone clack + grit
        const thud = this._createNoiseSource(this.brownBuffer, now, 0.09);
        const tLp = this.ctx.createBiquadFilter();
        tLp.type = 'lowpass';
        tLp.frequency.setValueAtTime(220 * jitter, now);
        tLp.frequency.exponentialRampToValueAtTime(72, now + 0.085);
        const tG = this.ctx.createGain();
        tG.gain.setValueAtTime(0.13, now);
        tG.gain.exponentialRampToValueAtTime(0.0004, now + 0.088);
        thud.connect(tLp);
        tLp.connect(tG);
        this._route(tG, { room: 0.2 });

        this._triggerModalBody(now, {
            buffer: this.velvetBuffer || this.whiteBuffer,
            impulseDur: 0.014,
            modes: [
                { f: 860 * jitter, q: 4.0, g: 0.85 },
                { f: 2180 * jitter, q: 4.2, g: 0.65 }
            ],
            volume: 0.11,
            decay: 0.055,
            room: 0.28
        });

        const grit = this._createNoiseSource(this.pinkBuffer, now + 0.024, 0.052);
        const gritBp = this.ctx.createBiquadFilter();
        gritBp.type = 'bandpass';
        gritBp.frequency.value = 1650 * jitter;
        gritBp.Q.value = 1.8;
        const gritG = this.ctx.createGain();
        gritG.gain.setValueAtTime(0.026, now + 0.024);
        gritG.gain.exponentialRampToValueAtTime(0.0004, now + 0.074);
        grit.connect(gritBp);
        gritBp.connect(gritG);
        this._route(gritG, { room: 0.16 });
    },

    // ========================================================================
    // Multi-Stage Rolling Thunder (Distant Crack + Pressure Boom + Valley Roll)
    // ========================================================================
    playThunder() {
        if (!this.enabled || !this.ctx || !this.brownBuffer) return;
        const now = this.ctx.currentTime;
        const panBias = (Math.random() - 0.5) * 0.45;
        const distance = 0.25 + Math.random() * 0.55; // closer = sharper crack, farther = deeper roll

        // Stage 1: Atmospheric lightning rip/crack (velvet + pink through sweeping filter)
        const crackDur = 0.28 + distance * 0.14;
        const crackSrc = this._createNoiseSource(this.velvetBuffer || this.whiteBuffer, now, crackDur);
        const crackBp = this.ctx.createBiquadFilter();
        crackBp.type = 'bandpass';
        crackBp.frequency.setValueAtTime(1850 - distance * 750, now);
        crackBp.frequency.exponentialRampToValueAtTime(240, now + crackDur);
        crackBp.Q.value = 0.85;
        const crackG = this.ctx.createGain();
        crackG.gain.setValueAtTime(0.001, now);
        crackG.gain.linearRampToValueAtTime(0.18 * (1.15 - distance * 0.4), now + 0.014);
        crackG.gain.exponentialRampToValueAtTime(0.0005, now + crackDur);
        const crackWs = this._createShaper(true);
        crackSrc.connect(crackBp);
        if (crackWs) {
            crackBp.connect(crackWs);
            crackWs.connect(crackG);
        } else {
            crackBp.connect(crackG);
        }
        this._route(crackG, { pan: panBias, room: 0.52 });

        // Stage 2: Deep chest-shaking thunderclap pressure wave (pure brown noise, no sine hum)
        const clapDur = 2.8;
        const clapSrc = this._createNoiseSource(this.brownBuffer, now + 0.02, clapDur);
        const clapLp = this.ctx.createBiquadFilter();
        clapLp.type = 'lowpass';
        clapLp.frequency.setValueAtTime(620 - distance * 180, now + 0.02);
        clapLp.frequency.exponentialRampToValueAtTime(88, now + 2.2);
        clapLp.Q.value = 0.9;

        const clapG = this.ctx.createGain();
        clapG.gain.setValueAtTime(0.001, now + 0.02);
        clapG.gain.linearRampToValueAtTime(0.34, now + 0.075);
        clapG.gain.exponentialRampToValueAtTime(0.12, now + 0.72);
        clapG.gain.exponentialRampToValueAtTime(0.0006, now + clapDur);

        clapSrc.connect(clapLp);
        clapLp.connect(clapG);
        this._route(clapG, { pan: panBias * 0.6, room: 0.4 });

        // Stage 3: Multi-stage distant rolling mountain/valley echo billows
        const billows = [
            { delay: 0.62, dur: 2.3, fStart: 250, fEnd: 82, peak: 0.18, pan: -panBias * 0.8 },
            { delay: 1.42, dur: 2.6, fStart: 190, fEnd: 66, peak: 0.15, pan:  panBias * 0.9 },
            { delay: 2.30, dur: 2.4, fStart: 145, fEnd: 54, peak: 0.10, pan: -panBias * 0.6 },
            { delay: 3.15, dur: 2.1, fStart: 110, fEnd: 46, peak: 0.06, pan:  panBias * 0.3 }
        ];
        for (let i = 0; i < billows.length; i++) {
            const b = billows[i];
            const bt = now + b.delay;
            const rSrc = this._createNoiseSource(this.brownBuffer, bt, b.dur);
            const rLp = this.ctx.createBiquadFilter();
            rLp.type = 'lowpass';
            rLp.frequency.setValueAtTime(b.fStart, bt);
            rLp.frequency.exponentialRampToValueAtTime(b.fEnd, bt + b.dur);
            const rG = this.ctx.createGain();
            rG.gain.setValueAtTime(0.0008, bt);
            rG.gain.linearRampToValueAtTime(b.peak, bt + b.dur * 0.28);
            rG.gain.linearRampToValueAtTime(b.peak * 0.65, bt + b.dur * 0.58);
            rG.gain.exponentialRampToValueAtTime(0.0005, bt + b.dur);
            rSrc.connect(rLp);
            rLp.connect(rG);
            this._route(rG, { pan: b.pan, room: 0.35 });
        }
    },

    // ========================================================================
    // Waystone Harmonic Resonant Stone/Bell Chord
    // ========================================================================
    playWaystoneChime() {
        if (!this.enabled || !this.ctx) return;
        const now = this.ctx.currentTime;

        // Grounding carved-stone sub-octave resonance
        const hum = this.ctx.createOscillator();
        const humLp = this.ctx.createBiquadFilter();
        const humG = this.ctx.createGain();
        hum.type = 'triangle';
        hum.frequency.setValueAtTime(164.81, now); // E3
        humLp.type = 'lowpass';
        humLp.frequency.value = 340;
        humG.gain.setValueAtTime(0.0004, now);
        humG.gain.linearRampToValueAtTime(0.04, now + 0.24);
        humG.gain.exponentialRampToValueAtTime(0.0004, now + 1.9);
        hum.connect(humLp);
        humLp.connect(humG);
        this._route(humG, { cave: 0.45 });
        hum.start(now);
        hum.stop(now + 1.95);

        const notes = [329.63, 440.0, 554.37, 659.25, 987.77];
        for (let idx = 0; idx < notes.length; idx++) {
            const t = now + idx * 0.095;
            const f = notes[idx];
            const pan = (idx - 2) * 0.16;

            // Stone mallet onset tap
            if (this.pinkBuffer) {
                this._triggerModalBody(t, {
                    buffer: this.pinkBuffer,
                    impulseDur: 0.012,
                    modes: [{ f: Math.min(3800, f * 3.0), q: 4.5, g: 1.0 }],
                    volume: 0.022,
                    decay: 0.024,
                    pan,
                    cave: 0.32
                });
            }

            const scale = idx === notes.length - 1 ? 0.52 : 1.0;
            const partials = [
                { mult: 1.0,   vol: 0.042 * scale, dur: 1.35 },
                { mult: 1.003, vol: 0.020 * scale, dur: 1.15 },
                { mult: 2.0,   vol: 0.015 * scale, dur: 0.72 },
                { mult: 2.756, vol: 0.009 * scale, dur: 0.40 }
            ];
            for (let j = 0; j < partials.length; j++) {
                const p = partials[j];
                const osc = this.ctx.createOscillator();
                const g = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(f * p.mult, t);
                g.gain.setValueAtTime(0.0004, t);
                g.gain.linearRampToValueAtTime(p.vol, t + 0.022);
                g.gain.exponentialRampToValueAtTime(0.0004, t + p.dur);
                osc.connect(g);
                this._route(g, { pan, room: 0.28, cave: 0.55 });
                osc.start(t);
                osc.stop(t + p.dur + 0.025);
            }
        }
    },

    // ========================================================================
    // Organic Multi-Formant Animal Vocalizations (Zero Raw Sawtooth Buzz)
    // Helper: creates a breathy, soft-clipped glottal excitation source (never
    // a naked sawtooth) and routes it through a multi-formant vocal tract +
    // natural woodland air-absorption lowpass.
    // ========================================================================
    _createGlottalVoice(startTime, dur, {
        fStart = 120,
        fMid = 100,
        fEnd = 70,
        midFrac = 0.4,
        raspHz = 0,
        raspDepth = 0,
        breathGain = 0.45,
        breathBuf = null,
        formants = [{ f0: 300, f1: 240, q: 3.5, g: 1.0 }],
        volume = 0.08,
        attack = 0.12,
        pan = 0,
        room = 0.42,
        airCutoff = 2800
    } = {}) {
        const glottalMix = this.ctx.createGain();

        // Warm glottal pulse (lowpassed triangle + subtle soft-clipped 2nd harmonic)
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(fStart, startTime);
        osc.frequency.linearRampToValueAtTime(fMid, startTime + dur * midFrac);
        osc.frequency.exponentialRampToValueAtTime(Math.max(25, fEnd), startTime + dur);

        const oscSub = this.ctx.createOscillator();
        oscSub.type = 'sine';
        oscSub.frequency.setValueAtTime(fStart * 0.5, startTime);
        oscSub.frequency.linearRampToValueAtTime(fMid * 0.5, startTime + dur * midFrac);
        oscSub.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd * 0.5), startTime + dur);
        const subG = this.ctx.createGain();
        subG.gain.value = 0.35;

        // Optional vocal-fold rasp / organic pitch jitter
        let lfo = null;
        if (raspHz > 0 && raspDepth > 0) {
            lfo = this.ctx.createOscillator();
            const lfoG = this.ctx.createGain();
            lfo.frequency.value = raspHz * (0.9 + Math.random() * 0.2);
            lfoG.gain.value = raspDepth;
            lfo.connect(lfoG);
            lfoG.connect(osc.frequency);
            lfo.start(startTime);
            lfo.stop(startTime + dur + 0.03);
        }

        const shaper = this._createShaper(false);
        if (shaper) {
            osc.connect(shaper);
            oscSub.connect(subG);
            subG.connect(shaper);
            shaper.connect(glottalMix);
        } else {
            osc.connect(glottalMix);
            oscSub.connect(subG);
            subG.connect(glottalMix);
        }

        // Breathy vocal-tract airflow turbulence blended into the same formants
        if (breathGain > 0) {
            const air = this._createNoiseSource(breathBuf || this.pinkBuffer, startTime, dur);
            const airG = this.ctx.createGain();
            airG.gain.value = breathGain;
            air.connect(airG);
            airG.connect(glottalMix);
        }

        // Parallel formant filter bank -> air absorption lowpass -> envelope
        const tractBus = this.ctx.createGain();
        for (let i = 0; i < formants.length; i++) {
            const fm = formants[i];
            const bp = this.ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(fm.f0, startTime);
            if (fm.fMid != null) {
                bp.frequency.linearRampToValueAtTime(fm.fMid, startTime + dur * midFrac);
            }
            if (fm.f1 != null) {
                bp.frequency.linearRampToValueAtTime(fm.f1, startTime + dur);
            }
            bp.Q.value = fm.q || 3.5;
            const fg = this.ctx.createGain();
            fg.gain.value = fm.g != null ? fm.g : 1.0;
            glottalMix.connect(bp);
            bp.connect(fg);
            fg.connect(tractBus);
        }

        const airLp = this.ctx.createBiquadFilter();
        airLp.type = 'lowpass';
        airLp.frequency.value = airCutoff;

        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.0005, startTime);
        env.gain.linearRampToValueAtTime(volume, startTime + Math.min(attack, dur * 0.45));
        env.gain.linearRampToValueAtTime(volume * 0.72, startTime + dur * 0.65);
        env.gain.exponentialRampToValueAtTime(0.0004, startTime + dur);

        tractBus.connect(airLp);
        airLp.connect(env);
        this._route(env, { pan, room });

        osc.start(startTime);
        oscSub.start(startTime);
        osc.stop(startTime + dur + 0.03);
        oscSub.stop(startTime + dur + 0.03);
    },

    // Dedicated nocturnal owl hoot ("hoo, hoo-hoo... hooo")
    playOwlHoot() {
        if (!this.enabled || !this.ctx || !this.pinkBuffer) return;
        const now = this.ctx.currentTime;
        const jitter = 0.92 + Math.random() * 0.16;
        const pan = (Math.random() - 0.5) * 0.85;
        const baseF = (355 + Math.random() * 45) * jitter;

        const pattern = [
            { dt: 0.00, dur: 0.34, f0: baseF * 1.04, f1: baseF * 0.96, vol: 0.028 },
            { dt: 0.58, dur: 0.18, f0: baseF * 1.02, f1: baseF * 0.98, vol: 0.022 },
            { dt: 0.82, dur: 0.20, f0: baseF * 1.06, f1: baseF * 0.96, vol: 0.024 },
            { dt: 1.12, dur: 0.56, f0: baseF * 1.02, f1: baseF * 0.86, vol: 0.030 }
        ];

        for (let i = 0; i < pattern.length; i++) {
            const p = pattern[i];
            const t = now + p.dt;
            // Hollow breathy whistle (soft sine + narrow pink-noise breath)
            const osc = this.ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(p.f0, t);
            osc.frequency.exponentialRampToValueAtTime(p.f1, t + p.dur);

            const lp = this.ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.value = p.f0 * 2.2;

            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0003, t);
            g.gain.linearRampToValueAtTime(p.vol, t + 0.055);
            g.gain.exponentialRampToValueAtTime(0.0003, t + p.dur);

            osc.connect(lp);
            lp.connect(g);
            this._route(g, { pan, room: 0.62 });
            osc.start(t);
            osc.stop(t + p.dur + 0.03);

            // Soft owl air-chiff
            const air = this._createNoiseSource(this.pinkBuffer, t, p.dur);
            const airBp = this.ctx.createBiquadFilter();
            airBp.type = 'bandpass';
            airBp.frequency.value = p.f0 * 1.5;
            airBp.Q.value = 6.5;
            const airG = this.ctx.createGain();
            airG.gain.setValueAtTime(0.0003, t);
            airG.gain.linearRampToValueAtTime(p.vol * 0.45, t + 0.05);
            airG.gain.exponentialRampToValueAtTime(0.0003, t + p.dur);
            air.connect(airBp);
            airBp.connect(airG);
            this._route(airG, { pan, room: 0.58 });
        }
    },

    // Dedicated wilderness stag/elk bugle (low chest grunt -> rising resonant bugle -> tail grunt)
    playStagBugle() {
        if (!this.enabled || !this.ctx || !this.pinkBuffer) return;
        const now = this.ctx.currentTime;
        const jitter = 0.93 + Math.random() * 0.14;
        const pan = (Math.random() - 0.5) * 0.78;

        this._createGlottalVoice(now, 1.55, {
            fStart: 190 * jitter,
            fMid: 680 * jitter,
            fEnd: 290 * jitter,
            midFrac: 0.36,
            raspHz: 7.5,
            raspDepth: 8,
            breathGain: 0.62,
            breathBuf: this.pinkBuffer,
            formants: [
                { f0: 420 * jitter, fMid: 1120 * jitter, f1: 620 * jitter, q: 4.5, g: 0.9 },
                { f0: 980 * jitter, fMid: 2150 * jitter, f1: 1240 * jitter, q: 5.5, g: 0.65 }
            ],
            volume: 0.044,
            attack: 0.22,
            pan,
            room: 0.60,
            airCutoff: 2900
        });

        // Two short trailing rutting chest grunts
        for (let i = 0; i < 2; i++) {
            const gt = now + 1.68 + i * 0.26;
            this._createGlottalVoice(gt, 0.18, {
                fStart: 128 * jitter,
                fMid: 95 * jitter,
                fEnd: 68 * jitter,
                midFrac: 0.5,
                raspHz: 24,
                raspDepth: 11,
                breathGain: 0.8,
                breathBuf: this.brownBuffer,
                formants: [
                    { f0: 260, f1: 190, q: 3.0, g: 1.0 },
                    { f0: 620, f1: 420, q: 3.5, g: 0.5 }
                ],
                volume: 0.036 * (1 - i * 0.2),
                attack: 0.03,
                pan,
                room: 0.45,
                airCutoff: 1800
            });
        }
    },

    playAnimalCall(soundGroup = 'avian') {
        if (!this.enabled || !this.ctx || !this.pinkBuffer) return;
        const now = this.ctx.currentTime;
        const group = String(soundGroup || 'avian').toLowerCase();
        const jitter = 0.92 + Math.random() * 0.16;
        const pan = (Math.random() - 0.5) * 0.65;

        if (group === 'owl') {
            this.playOwlHoot();
            return;
        }
        if (group === 'stag' || group === 'elk') {
            this.playStagBugle();
            return;
        }

        // 1. FELID (also 'roar') — Deep chesty big-cat roar with breathy rasp & shifting formants
        if (group === 'felid' || group === 'roar') {
            this._createGlottalVoice(now, 1.28, {
                fStart: 114 * jitter,
                fMid: 88 * jitter,
                fEnd: 52 * jitter,
                midFrac: 0.34,
                raspHz: 26,
                raspDepth: 14,
                breathGain: 0.95,
                breathBuf: this.brownBuffer,
                formants: [
                    { f0: 240, f1: 165, q: 2.8, g: 1.0 },
                    { f0: 610, f1: 390, q: 3.4, g: 0.72 },
                    { f0: 1150, f1: 720, q: 4.0, g: 0.36 }
                ],
                volume: 0.092,
                attack: 0.14,
                pan,
                room: 0.44,
                airCutoff: 2200
            });
            return;
        }

        // 2. CANID (also 'howl') — Haunting distant wolf howl (+ occasional faint pack answer)
        if (group === 'canid' || group === 'howl') {
            const scheduleHowl = (t, pitchScale, volScale, hPan) => {
                const dur = 1.95 + Math.random() * 0.35;
                this._createGlottalVoice(t, dur, {
                    fStart: 255 * pitchScale,
                    fMid: 425 * pitchScale,
                    fEnd: 235 * pitchScale,
                    midFrac: 0.32,
                    raspHz: 4.6,
                    raspDepth: 4.2,
                    breathGain: 0.55,
                    breathBuf: this.pinkBuffer,
                    formants: [
                        { f0: 460 * pitchScale, fMid: 760 * pitchScale, f1: 410 * pitchScale, q: 4.2, g: 1.0 },
                        { f0: 980 * pitchScale, fMid: 1420 * pitchScale, f1: 840 * pitchScale, q: 5.0, g: 0.52 }
                    ],
                    volume: 0.048 * volScale,
                    attack: 0.36,
                    pan: hPan,
                    room: 0.62,
                    airCutoff: 2400
                });
            };
            scheduleHowl(now, jitter, 1.0, pan);
            // 38% chance of a fainter distant packmate answering from the opposite ridge
            if (Math.random() < 0.38) {
                scheduleHowl(now + 0.85 + Math.random() * 0.45, jitter * (1.14 + Math.random() * 0.08), 0.52, -pan * 0.85);
            }
            return;
        }

        // 3. URSID — Heavy guttural bear woof/growl with coarse throat rattle & exhalation huff
        if (group === 'ursid') {
            this._createGlottalVoice(now, 1.08, {
                fStart: 84 * jitter,
                fMid: 68 * jitter,
                fEnd: 46 * jitter,
                midFrac: 0.42,
                raspHz: 19,
                raspDepth: 11,
                breathGain: 1.05,
                breathBuf: this.brownBuffer,
                formants: [
                    { f0: 170, f1: 135, q: 2.6, g: 1.0 },
                    { f0: 410, f1: 320, q: 3.2, g: 0.62 }
                ],
                volume: 0.105,
                attack: 0.11,
                pan,
                room: 0.36,
                airCutoff: 1650
            });
            return;
        }

        // 4. UNGULATE (also 'bellow') — Deep bison chest bellow or stag bugle
        if (group === 'ungulate' || group === 'bellow') {
            if (group === 'ungulate' && Math.random() < 0.5) {
                this.playStagBugle();
                return;
            }
            this._createGlottalVoice(now, 1.15, {
                fStart: 96 * jitter,
                fMid: 108 * jitter,
                fEnd: 62 * jitter,
                midFrac: 0.25,
                raspHz: 16,
                raspDepth: 7,
                breathGain: 0.72,
                breathBuf: this.brownBuffer,
                formants: [
                    { f0: 220, f1: 185, q: 3.0, g: 1.0 },
                    { f0: 510, f1: 420, q: 3.4, g: 0.65 },
                    { f0: 1180, f1: 920, q: 4.2, g: 0.28 }
                ],
                volume: 0.088,
                attack: 0.16,
                pan,
                room: 0.42,
                airCutoff: 2100
            });
            return;
        }

        // 5. PACHYDERM (also 'trumpet') — Resonant nasal trumpet + trunk air blast
        if (group === 'pachyderm' || group === 'trumpet') {
            this._createGlottalVoice(now, 0.96, {
                fStart: 275 * jitter,
                fMid: 615 * jitter,
                fEnd: 330 * jitter,
                midFrac: 0.25,
                raspHz: 14,
                raspDepth: 12,
                breathGain: 0.75,
                breathBuf: this.pinkBuffer,
                formants: [
                    { f0: 780, fMid: 1160, f1: 880, q: 3.6, g: 0.9 },
                    { f0: 1680, f1: 1450, q: 4.2, g: 0.65 },
                    { f0: 2520, f1: 2100, q: 4.5, g: 0.32 }
                ],
                volume: 0.078,
                attack: 0.08,
                pan,
                room: 0.45,
                airCutoff: 3200
            });
            return;
        }

        // 6. PRIMATE — Expressive rhythmic whoop/chatter with vowel formant sweep
        if (group === 'primate') {
            for (let i = 0; i < 3; i++) {
                const t = now + i * 0.17;
                const bDur = i === 2 ? 0.22 : 0.135;
                const fBase = (280 + i * 45) * jitter;
                this._createGlottalVoice(t, bDur, {
                    fStart: fBase,
                    fMid: fBase * 1.48,
                    fEnd: fBase * 0.84,
                    midFrac: 0.45,
                    breathGain: 0.48,
                    formants: [
                        { f0: 520 * jitter, fMid: 960 * jitter, f1: 470 * jitter, q: 3.6, g: 1.0 },
                        { f0: 1420 * jitter, f1: 1220 * jitter, q: 4.2, g: 0.55 }
                    ],
                    volume: 0.058,
                    attack: 0.022,
                    pan,
                    room: 0.36,
                    airCutoff: 2800
                });
            }
            return;
        }

        // 7. AQUATIC — Resonant wet amphibian double croak + water ripple
        if (group === 'aquatic') {
            for (let p = 0; p < 2; p++) {
                const t = now + p * 0.225;
                this._createGlottalVoice(t, 0.175, {
                    fStart: 168 * jitter,
                    fMid: 272 * jitter,
                    fEnd: 148 * jitter,
                    midFrac: 0.65,
                    raspHz: 34,
                    raspDepth: 22,
                    breathGain: 0.45,
                    formants: [{ f0: 520 * jitter, fMid: 920 * jitter, f1: 580 * jitter, q: 4.6, g: 1.0 }],
                    volume: 0.062,
                    attack: 0.025,
                    pan,
                    room: 0.34,
                    airCutoff: 2200
                });
            }
            return;
        }

        // 8. RODENT — Quick organic chittering pips
        if (group === 'rodent') {
            const pips = 3 + (Math.random() > 0.5 ? 1 : 0);
            const base = (2500 + Math.random() * 550) * jitter;
            for (let i = 0; i < pips; i++) {
                const t = now + i * 0.072;
                const f0 = base * (1 + (i % 2) * 0.11);
                this._triggerModalBody(t, {
                    buffer: this.pinkBuffer,
                    impulseDur: 0.018,
                    modes: [{ f: f0, q: 14.0, g: 1.0 }],
                    volume: 0.036,
                    decay: 0.052,
                    pan,
                    room: 0.2
                });
            }
            return;
        }

        // Legacy alias: 'hiss' — Sharp sibilant highpass burst
        if (group === 'hiss') {
            const dur = 0.38;
            const src = this._createNoiseSource(this.pinkBuffer, now, dur);
            const hp = this.ctx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.setValueAtTime(3000, now);
            const sib = this.ctx.createBiquadFilter();
            sib.type = 'bandpass';
            sib.frequency.setValueAtTime(5100 * jitter, now);
            sib.frequency.exponentialRampToValueAtTime(3700 * jitter, now + dur);
            sib.Q.value = 2.6;
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0008, now);
            g.gain.linearRampToValueAtTime(0.065, now + 0.022);
            g.gain.exponentialRampToValueAtTime(0.0004, now + dur);
            src.connect(hp);
            hp.connect(sib);
            sib.connect(g);
            this._route(g, { pan, room: 0.22 });
            return;
        }

        // Legacy alias: 'bark' — Short punchy formant yip/bark
        if (group === 'bark') {
            this._createGlottalVoice(now, 0.165, {
                fStart: 375 * jitter,
                fMid: 265 * jitter,
                fEnd: 148 * jitter,
                midFrac: 0.4,
                breathGain: 0.65,
                formants: [
                    { f0: 720 * jitter, f1: 390 * jitter, q: 2.8, g: 1.0 },
                    { f0: 1480 * jitter, f1: 920 * jitter, q: 3.2, g: 0.45 }
                ],
                volume: 0.082,
                attack: 0.014,
                pan,
                room: 0.3,
                airCutoff: 2600
            });
            return;
        }

        // 9. AVIAN (default & 'chirp') — 4 organic woodland bird species (never a robotic sine beep)
        const speciesRoll = Math.random();
        if (speciesRoll < 0.22) {
            // Distant forest crow / raven caw (2 raspy formant croaks)
            for (let c = 0; c < 2; c++) {
                const ct = now + c * (0.28 + Math.random() * 0.08);
                this._createGlottalVoice(ct, 0.22, {
                    fStart: 480 * jitter,
                    fMid: 430 * jitter,
                    fEnd: 350 * jitter,
                    midFrac: 0.5,
                    raspHz: 42,
                    raspDepth: 28,
                    breathGain: 0.85,
                    formants: [
                        { f0: 1180 * jitter, f1: 980 * jitter, q: 3.4, g: 0.9 },
                        { f0: 2150 * jitter, f1: 1850 * jitter, q: 4.0, g: 0.55 }
                    ],
                    volume: 0.032,
                    attack: 0.025,
                    pan,
                    room: 0.55,
                    airCutoff: 3000
                });
            }
            return;
        }

        // Songbirds (wood thrush, chickadee "fee-bee", or warbler trill) with breathy air-chiff
        const scheduleBirdNote = (t, fStart, fPeak, fEnd, dur, vol) => {
            const osc = this.ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(fStart, t);
            osc.frequency.exponentialRampToValueAtTime(fPeak, t + dur * 0.38);
            osc.frequency.exponentialRampToValueAtTime(fEnd, t + dur);

            const lp = this.ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.value = Math.min(4800, fPeak * 1.85);

            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0003, t);
            g.gain.linearRampToValueAtTime(vol, t + Math.min(0.016, dur * 0.22));
            g.gain.exponentialRampToValueAtTime(0.0003, t + dur);

            osc.connect(lp);
            lp.connect(g);
            this._route(g, { pan, room: 0.52 });
            osc.start(t);
            osc.stop(t + dur + 0.02);

            // Subtle syrinx breath chiff so the note feels biological rather than electronic
            const chiff = this._createNoiseSource(this.pinkBuffer, t, dur);
            const cBp = this.ctx.createBiquadFilter();
            cBp.type = 'bandpass';
            cBp.frequency.value = fPeak;
            cBp.Q.value = 9.0;
            const cG = this.ctx.createGain();
            cG.gain.setValueAtTime(0.0002, t);
            cG.gain.linearRampToValueAtTime(vol * 0.35, t + 0.01);
            cG.gain.exponentialRampToValueAtTime(0.0002, t + dur);
            chiff.connect(cBp);
            cBp.connect(cG);
            this._route(cG, { pan, room: 0.5 });
        };

        if (speciesRoll < 0.52) {
            // Chickadee "fee-bee" clear woodland two-note whistle
            const fHi = (2750 + Math.random() * 420) * jitter;
            scheduleBirdNote(now, fHi * 0.98, fHi, fHi * 0.99, 0.16, 0.018);
            scheduleBirdNote(now + 0.22, fHi * 0.87, fHi * 0.86, fHi * 0.84, 0.21, 0.017);
        } else if (speciesRoll < 0.80) {
            // Wood thrush melodic liquid phrase (3 descending-arched flute-like notes)
            const base = (1750 + Math.random() * 480) * jitter;
            scheduleBirdNote(now, base * 0.9, base * 1.18, base * 1.05, 0.12, 0.017);
            scheduleBirdNote(now + 0.145, base * 1.12, base * 1.32, base * 1.15, 0.14, 0.019);
            scheduleBirdNote(now + 0.32, base * 1.02, base * 0.88, base * 0.82, 0.22, 0.016);
        } else {
            // Distant warbler rapid cascade trill (4–5 delicate descending notes)
            const notes = 4 + (Math.random() > 0.5 ? 1 : 0);
            const base = (2450 + Math.random() * 620) * jitter;
            for (let i = 0; i < notes; i++) {
                const t = now + i * (0.068 + Math.random() * 0.012);
                const fn = base * (1.0 - i * 0.055);
                scheduleBirdNote(t, fn * 0.94, fn * 1.16, fn * 0.88, 0.062, 0.016 * (1 - i * 0.12));
            }
        }
    },

    // ========================================================================
    // Water Plunge, Swimming Strokes & Underwater Muffled Ambience + Bubbles
    // ========================================================================
    playWaterPlunge(entering = true) {
        if (!this.enabled || !this.ctx || !this.pinkBuffer) return;
        const now = this.ctx.currentTime;
        const src = this._createNoiseSource(this.pinkBuffer, now, entering ? 0.42 : 0.28);
        const bp = this.ctx.createBiquadFilter();
        bp.type = entering ? 'lowpass' : 'bandpass';
        bp.frequency.setValueAtTime(entering ? 1200 : 1600, now);
        bp.frequency.exponentialRampToValueAtTime(entering ? 240 : 680, now + (entering ? 0.38 : 0.25));
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(entering ? 0.19 : 0.14, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0004, now + (entering ? 0.40 : 0.26));
        src.connect(bp);
        bp.connect(g);
        this._route(g, { room: 0.22 });
        if (entering) {
            for (let b = 0; b < 4; b++) {
                const bt = now + 0.07 + b * 0.065;
                const osc = this.ctx.createOscillator();
                const bg = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(340 + b * 95, bt);
                osc.frequency.exponentialRampToValueAtTime(680 + b * 110, bt + 0.045);
                bg.gain.setValueAtTime(0.0004, bt);
                bg.gain.linearRampToValueAtTime(0.032, bt + 0.008);
                bg.gain.exponentialRampToValueAtTime(0.0004, bt + 0.055);
                osc.connect(bg);
                bg.connect(this._out());
                osc.start(bt);
                osc.stop(bt + 0.06);
            }
        }
    },

    playSwimStroke() {
        if (!this.enabled || !this.ctx || !this.pinkBuffer) return;
        const now = this.ctx.currentTime;
        const src = this._createNoiseSource(this.pinkBuffer, now, 0.22);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(520, now);
        lp.frequency.exponentialRampToValueAtTime(190, now + 0.20);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0005, now);
        g.gain.linearRampToValueAtTime(0.095, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0004, now + 0.21);
        src.connect(lp);
        lp.connect(g);
        this._route(g, { pan: (Math.random() - 0.5) * 0.35, room: 0.18 });
    },

    updateWaterAudio(dt, headUnderwater, isSwimming, isMoving) {
        if (!this.enabled || !this.ctx) return;
        if (this._underwaterLp) {
            const targetFreq = headUnderwater ? 480 : 20000;
            this._underwaterLp.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.08);
        }
        this._swimStrokeTimer = Math.max(0, (this._swimStrokeTimer || 0) - dt);
        this._uwBubbleTimer = Math.max(0, (this._uwBubbleTimer || 0) - dt);
        if (isSwimming && isMoving && this._swimStrokeTimer <= 0) {
            this._swimStrokeTimer = 0.56;
            this.playSwimStroke();
        }
        if (headUnderwater && this._uwBubbleTimer <= 0) {
            this._uwBubbleTimer = 0.48 + Math.random() * 0.55;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sine';
            const f0 = 310 + Math.random() * 240;
            osc.frequency.setValueAtTime(f0, now);
            osc.frequency.exponentialRampToValueAtTime(f0 * 1.95, now + 0.055);
            g.gain.setValueAtTime(0.0004, now);
            g.gain.linearRampToValueAtTime(0.024, now + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0004, now + 0.065);
            osc.connect(g);
            g.connect(this._out());
            osc.start(now);
            osc.stop(now + 0.07);
        }
    },

    // Backward-compatible ambient helpers
    playBirdChirp() {
        this.playAnimalCall('avian');
    },

    playWolfHowl() {
        this.playAnimalCall('canid');
    },

    // ========================================================================
    // Sparse Adaptive Acoustic Nordic Music (Plucked Lyre & Wooden Flute)
    // ========================================================================
    _ensureMusicBus() {
        if (!this.ctx || this.musicGain) return;
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 1.0;
        this.musicGain.connect(this._out());
        if (this.reverbSend) {
            this.musicReverbSend = this.ctx.createGain();
            this.musicReverbSend.gain.value = 0.48;
            this.musicGain.connect(this.musicReverbSend);
            this.musicReverbSend.connect(this.reverbSend);
        }
    },

    _playLyreNote(freq, startTime, duration = 2.4, vol = 0.034, pan = 0) {
        if (!this.ctx || !this.musicGain) return;
        const t = Math.max(this.ctx.currentTime, startTime);
        const f0 = freq * (0.997 + Math.random() * 0.006);

        if (this.pinkBuffer) {
            const pluck = this._createNoiseSource(this.pinkBuffer, t, 0.014);
            const bp = this.ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.value = Math.min(3200, f0 * 3.0);
            bp.Q.value = 2.6;
            const pG = this.ctx.createGain();
            pG.gain.setValueAtTime(vol * 0.34, t);
            pG.gain.exponentialRampToValueAtTime(0.0003, t + 0.014);
            pluck.connect(bp);
            bp.connect(pG);
            pG.connect(this.musicGain);
        }

        const noteOut = this.ctx.createGain();
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(Math.min(3400, f0 * 4.8), t);
        lp.frequency.exponentialRampToValueAtTime(Math.max(200, f0 * 1.4), t + duration * 0.85);
        noteOut.connect(lp);

        if (pan !== 0 && typeof this.ctx.createStereoPanner === 'function') {
            const panner = this.ctx.createStereoPanner();
            panner.pan.value = Math.max(-1, Math.min(1, pan));
            lp.connect(panner);
            panner.connect(this.musicGain);
        } else {
            lp.connect(this.musicGain);
        }

        const partials = [
            { mult: 1.0,  amp: 0.72, dec: duration,        wave: 'triangle' },
            { mult: 2.0,  amp: 0.22, dec: duration * 0.55, wave: 'sine' },
            { mult: 3.01, amp: 0.08, dec: duration * 0.28, wave: 'sine' }
        ];
        for (let i = 0; i < partials.length; i++) {
            const p = partials[i];
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = p.wave;
            osc.frequency.setValueAtTime(f0 * p.mult * 1.007, t);
            osc.frequency.exponentialRampToValueAtTime(f0 * p.mult, t + 0.024);

            g.gain.setValueAtTime(0.0003, t);
            g.gain.linearRampToValueAtTime(vol * p.amp, t + 0.009);
            g.gain.exponentialRampToValueAtTime(0.0003, t + p.dec);

            osc.connect(g);
            g.connect(noteOut);
            osc.start(t);
            osc.stop(t + p.dec + 0.03);
        }
    },

    _playWoodenFluteNote(freq, startTime, duration = 2.1, vol = 0.026, pan = 0) {
        if (!this.ctx || !this.musicGain) return;
        const t = Math.max(this.ctx.currentTime, startTime);
        const f0 = freq * (0.998 + Math.random() * 0.004);
        const atk = Math.min(0.24, duration * 0.25);

        const voiceGain = this.ctx.createGain();
        voiceGain.gain.setValueAtTime(0.0003, t);
        voiceGain.gain.linearRampToValueAtTime(vol, t + atk);
        voiceGain.gain.setValueAtTime(vol * 0.88, t + duration * 0.65);
        voiceGain.gain.exponentialRampToValueAtTime(0.0003, t + duration);

        const bodyLp = this.ctx.createBiquadFilter();
        bodyLp.type = 'lowpass';
        bodyLp.frequency.setValueAtTime(Math.min(2600, f0 * 3.2), t);
        voiceGain.connect(bodyLp);

        if (pan !== 0 && typeof this.ctx.createStereoPanner === 'function') {
            const panner = this.ctx.createStereoPanner();
            panner.pan.value = Math.max(-1, Math.min(1, pan));
            bodyLp.connect(panner);
            panner.connect(this.musicGain);
        } else {
            bodyLp.connect(this.musicGain);
        }

        const osc1 = this.ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(f0 * 0.992, t);
        osc1.frequency.exponentialRampToValueAtTime(f0, t + 0.085);

        const osc2 = this.ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(f0 * 2.0, t);
        const g2 = this.ctx.createGain();
        g2.gain.value = 0.13;

        const vib = this.ctx.createOscillator();
        const vibG = this.ctx.createGain();
        vib.frequency.value = 4.4 + Math.random() * 0.6;
        vibG.gain.setValueAtTime(0.0, t);
        vibG.gain.linearRampToValueAtTime(f0 * 0.008, t + atk + 0.25);
        vib.connect(vibG);
        vibG.connect(osc1.frequency);

        osc1.connect(voiceGain);
        osc2.connect(g2);
        g2.connect(voiceGain);

        if (this.pinkBuffer) {
            const air = this._createNoiseSource(this.pinkBuffer, t, duration);
            const airBp = this.ctx.createBiquadFilter();
            airBp.type = 'bandpass';
            airBp.frequency.value = Math.min(3000, f0 * 2.0);
            airBp.Q.value = 5.5;
            const airG = this.ctx.createGain();
            airG.gain.setValueAtTime(0.0003, t);
            airG.gain.linearRampToValueAtTime(0.28, t + atk * 0.6);
            airG.gain.exponentialRampToValueAtTime(0.07, t + duration);
            air.connect(airBp);
            airBp.connect(airG);
            airG.connect(voiceGain);
        }

        osc1.start(t);
        osc2.start(t);
        vib.start(t);
        osc1.stop(t + duration + 0.04);
        osc2.stop(t + duration + 0.04);
        vib.stop(t + duration + 0.04);
    },

    _playNordicPhrase(mood = 'dawn') {
        if (!this.ctx || !this.musicGain) return;
        const now = this.ctx.currentTime + 0.05;
        const N = {
            D3: 146.83, F3: 174.61, G3: 196.00, A3: 220.00, B3: 246.94, C4: 261.63,
            D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88, C5: 523.25, D5: 587.33
        };

        const motifs = {
            dawn: [
                [
                    { inst: 'lyre',  f: N.D3, dt: 0.00, dur: 3.1, vol: 0.030, pan: -0.22 },
                    { inst: 'lyre',  f: N.A3, dt: 0.55, dur: 2.7, vol: 0.028, pan: -0.10 },
                    { inst: 'lyre',  f: N.D4, dt: 1.15, dur: 2.8, vol: 0.032, pan:  0.08 },
                    { inst: 'flute', f: N.A4, dt: 1.55, dur: 2.2, vol: 0.023, pan:  0.22 },
                    { inst: 'flute', f: N.B4, dt: 3.35, dur: 1.8, vol: 0.021, pan:  0.16 },
                    { inst: 'flute', f: N.A4, dt: 4.85, dur: 2.5, vol: 0.022, pan:  0.10 },
                    { inst: 'lyre',  f: N.F3, dt: 4.95, dur: 3.0, vol: 0.026, pan: -0.18 }
                ],
                [
                    { inst: 'lyre',  f: N.D3, dt: 0.00, dur: 3.2, vol: 0.028, pan: -0.18 },
                    { inst: 'lyre',  f: N.G3, dt: 0.65, dur: 2.6, vol: 0.026, pan:  0.14 },
                    { inst: 'lyre',  f: N.A3, dt: 1.40, dur: 2.8, vol: 0.030, pan: -0.08 },
                    { inst: 'flute', f: N.D5, dt: 2.10, dur: 2.1, vol: 0.020, pan:  0.20 },
                    { inst: 'flute', f: N.C5, dt: 3.85, dur: 1.7, vol: 0.019, pan:  0.12 },
                    { inst: 'flute', f: N.A4, dt: 5.20, dur: 2.6, vol: 0.021, pan:  0.04 }
                ]
            ],
            dusk: [
                [
                    { inst: 'lyre',  f: N.A3, dt: 0.00, dur: 2.8, vol: 0.030, pan: -0.16 },
                    { inst: 'lyre',  f: N.F3, dt: 0.80, dur: 2.9, vol: 0.028, pan:  0.12 },
                    { inst: 'lyre',  f: N.D3, dt: 1.65, dur: 3.6, vol: 0.033, pan: -0.10 },
                    { inst: 'flute', f: N.F4, dt: 2.10, dur: 2.3, vol: 0.022, pan:  0.20 },
                    { inst: 'flute', f: N.D4, dt: 4.10, dur: 2.8, vol: 0.021, pan:  0.08 },
                    { inst: 'lyre',  f: N.A3, dt: 4.30, dur: 3.2, vol: 0.024, pan: -0.18 }
                ],
                [
                    { inst: 'lyre',  f: N.D4, dt: 0.00, dur: 2.5, vol: 0.028, pan:  0.15 },
                    { inst: 'lyre',  f: N.C4, dt: 0.72, dur: 2.5, vol: 0.026, pan: -0.12 },
                    { inst: 'lyre',  f: N.A3, dt: 1.50, dur: 3.0, vol: 0.030, pan:  0.08 },
                    { inst: 'lyre',  f: N.D3, dt: 2.45, dur: 3.8, vol: 0.032, pan: -0.16 },
                    { inst: 'flute', f: N.G4, dt: 2.90, dur: 2.0, vol: 0.020, pan:  0.22 },
                    { inst: 'flute', f: N.F4, dt: 4.60, dur: 2.6, vol: 0.019, pan:  0.10 }
                ]
            ],
            ridge: [
                [
                    { inst: 'lyre',  f: N.D3, dt: 0.00, dur: 3.5, vol: 0.028, pan: -0.25 },
                    { inst: 'lyre',  f: N.A3, dt: 0.48, dur: 3.2, vol: 0.026, pan:  0.22 },
                    { inst: 'flute', f: N.A4, dt: 1.05, dur: 2.6, vol: 0.024, pan: -0.14 },
                    { inst: 'flute', f: N.D5, dt: 3.30, dur: 2.3, vol: 0.022, pan:  0.18 },
                    { inst: 'flute', f: N.B4, dt: 5.25, dur: 1.9, vol: 0.020, pan:  0.05 },
                    { inst: 'flute', f: N.A4, dt: 6.80, dur: 2.8, vol: 0.021, pan: -0.08 },
                    { inst: 'lyre',  f: N.D3, dt: 6.95, dur: 3.6, vol: 0.026, pan: -0.20 }
                ],
                [
                    { inst: 'flute', f: N.D4, dt: 0.00, dur: 2.4, vol: 0.022, pan: -0.15 },
                    { inst: 'lyre',  f: N.A3, dt: 0.70, dur: 3.0, vol: 0.026, pan:  0.20 },
                    { inst: 'flute', f: N.G4, dt: 2.15, dur: 2.2, vol: 0.023, pan:  0.12 },
                    { inst: 'flute', f: N.A4, dt: 4.05, dur: 2.7, vol: 0.023, pan: -0.10 },
                    { inst: 'lyre',  f: N.D4, dt: 4.35, dur: 3.0, vol: 0.024, pan:  0.16 },
                    { inst: 'lyre',  f: N.D3, dt: 5.30, dur: 3.6, vol: 0.028, pan: -0.20 }
                ]
            ]
        };

        const pool = motifs[mood] || motifs.dawn;
        const phrase = pool[Math.floor(Math.random() * pool.length)];
        for (let i = 0; i < phrase.length; i++) {
            const note = phrase[i];
            const jitter = (Math.random() - 0.5) * 0.04;
            if (note.inst === 'flute') {
                this._playWoodenFluteNote(note.f, now + note.dt + jitter, note.dur, note.vol, note.pan);
            } else {
                this._playLyreNote(note.f, now + note.dt + jitter, note.dur, note.vol, note.pan);
            }
        }
    },

    updateMusic(dt = 0.016, timeOfDay = 12, isUnderground = false, altitudeFactor = 1.0, biomeName = '') {
        if (!this.enabled || !this.ctx) return;
        this._ensureMusicBus();

        const now = this.ctx.currentTime;
        const stepDt = Number.isFinite(dt) ? Math.max(0, Math.min(0.5, dt)) : 0.016;
        const alt = Number.isFinite(altitudeFactor) ? altitudeFactor : 1.0;

        if (isUnderground || alt <= 0.05) {
            this.musicGain.gain.setTargetAtTime(0.0, now, 0.45);
            return;
        }

        this.musicGain.gain.setTargetAtTime(1.0, now, 0.65);

        const tod = Number.isFinite(timeOfDay) ? timeOfDay : 12;
        const isDawn = tod >= 5.0 && tod <= 8.5;
        const isDusk = tod >= 17.0 && tod <= 20.5;
        const isHighRidge = alt >= 1.35 || /mountain|peak|ridge|alpine|highland|tundra/i.test(String(biomeName || ''));

        if (!isDawn && !isDusk && !isHighRidge) {
            if (this.musicTimer < 6) this.musicTimer = 6;
            return;
        }

        this.musicTimer -= stepDt;
        if (this.musicTimer <= 0) {
            this.musicTimer = 25 + Math.random() * 20;
            const mood = isHighRidge ? 'ridge' : (isDawn ? 'dawn' : 'dusk');
            this._playNordicPhrase(mood);
        }
    },

    // ========================================================================
    // Low-HP / Bleeding Realistic Muffled Double-Thump ("Lub-Dub") Heartbeat
    // ========================================================================
    updateHeartbeat(dt = 0.016, hp = 100, maxHp = 100, bleeding = false) {
        if (!this.enabled || !this.ctx) return;
        const stepDt = Number.isFinite(dt) ? Math.max(0, Math.min(0.5, dt)) : 0.016;
        const safeMax = (Number.isFinite(maxHp) && maxHp > 0) ? maxHp : 100;
        const safeHp = Number.isFinite(hp) ? hp : safeMax;
        const hpRatio = safeHp / safeMax;

        const active = safeHp > 0 && (Boolean(bleeding) || hpRatio < 0.30);
        if (!active) {
            this.heartbeatTimer = Math.min(this.heartbeatTimer, 0.2);
            return;
        }

        const lowHpSeverity = hpRatio < 0.30 ? Math.min(1.0, (0.30 - hpRatio) / 0.30) : 0;
        const severity = Math.max(bleeding ? 0.45 : 0, lowHpSeverity);
        const interval = 0.92 - severity * 0.36;

        this.heartbeatTimer -= stepDt;
        if (this.heartbeatTimer > 0) return;
        this.heartbeatTimer = interval;

        const now = this.ctx.currentTime;
        const baseVol = 0.055 + severity * 0.085;

        const scheduleBeat = (delay, startHz, endHz, dur, vol) => {
            const t = now + delay;
            const osc = this.ctx.createOscillator();
            const lp = this.ctx.createBiquadFilter();
            const g = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(startHz, t);
            osc.frequency.exponentialRampToValueAtTime(endHz, t + dur);
            lp.type = 'lowpass';
            lp.frequency.value = 105;
            g.gain.setValueAtTime(0.0004, t);
            g.gain.linearRampToValueAtTime(vol, t + 0.016);
            g.gain.exponentialRampToValueAtTime(0.0004, t + dur);
            osc.connect(lp);
            lp.connect(g);
            this._route(g, { room: 0.04 });
            osc.start(t);
            osc.stop(t + dur + 0.02);

            if (this.brownBuffer) {
                const thud = this._createNoiseSource(this.brownBuffer, t, dur * 0.9);
                const thudLp = this.ctx.createBiquadFilter();
                thudLp.type = 'lowpass';
                thudLp.frequency.value = 92;
                const thudG = this.ctx.createGain();
                thudG.gain.setValueAtTime(0.0004, t);
                thudG.gain.linearRampToValueAtTime(vol * 0.65, t + 0.014);
                thudG.gain.exponentialRampToValueAtTime(0.0004, t + dur * 0.9);
                thud.connect(thudLp);
                thudLp.connect(thudG);
                this._route(thudG);
            }
        };

        scheduleBeat(0.00, 62, 34, 0.115, baseVol);
        scheduleBeat(0.185 - severity * 0.03, 74, 40, 0.088, baseVol * 0.76);
    },

    // ========================================================================
    // Wooden Door Foley (Stick-Slip Velvet Creak + Iron Latch + Oak Frame Thud)
    // ========================================================================
    playDoorToggle(isOpen = true) {
        if (!this.enabled || !this.ctx) return;
        const now = this.ctx.currentTime;
        const jitter = 0.94 + Math.random() * 0.12;

        const scheduleLatch = (t, pitchMult) => {
            this._triggerModalBody(t, {
                buffer: this.velvetBuffer || this.whiteBuffer,
                impulseDur: 0.01,
                modes: [
                    { f: 680 * pitchMult * jitter, q: 6.0, g: 0.75 },
                    { f: 2280 * pitchMult * jitter, q: 7.5, g: 0.9 }
                ],
                volume: 0.095,
                decay: 0.034,
                room: 0.22
            });
        };

        const scheduleCreak = (t, dur, fStart, fMid, fEnd) => {
            // Stick-slip wooden hinge friction using velvet/crackle noise through narrow resonant modes
            const src = this._createNoiseSource(this.crackleBuffer || this.velvetBuffer, t, dur, 0.85 + Math.random() * 0.3);
            const bp1 = this.ctx.createBiquadFilter();
            bp1.type = 'bandpass';
            bp1.frequency.setValueAtTime(fStart * jitter, t);
            bp1.frequency.linearRampToValueAtTime(fMid * jitter, t + dur * 0.55);
            bp1.frequency.exponentialRampToValueAtTime(fEnd * jitter, t + dur);
            bp1.Q.value = 14.0;

            const bp2 = this.ctx.createBiquadFilter();
            bp2.type = 'bandpass';
            bp2.frequency.setValueAtTime(fStart * 2.35 * jitter, t);
            bp2.frequency.linearRampToValueAtTime(fMid * 2.25 * jitter, t + dur * 0.55);
            bp2.frequency.exponentialRampToValueAtTime(fEnd * 2.15 * jitter, t + dur);
            bp2.Q.value = 12.0;

            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0004, t);
            g.gain.linearRampToValueAtTime(0.09, t + 0.045);
            g.gain.setValueAtTime(0.068, t + dur * 0.72);
            g.gain.exponentialRampToValueAtTime(0.0004, t + dur);

            src.connect(bp1);
            src.connect(bp2);
            bp1.connect(g);
            bp2.connect(g);
            this._route(g, { room: 0.26 });

            // Dry wood-on-wood friction rub
            if (this.pinkBuffer) {
                const rub = this._createNoiseSource(this.pinkBuffer, t, dur);
                const rubBp = this.ctx.createBiquadFilter();
                rubBp.type = 'bandpass';
                rubBp.frequency.value = 580 * jitter;
                rubBp.Q.value = 2.4;
                const rubG = this.ctx.createGain();
                rubG.gain.setValueAtTime(0.0004, t);
                rubG.gain.linearRampToValueAtTime(0.022, t + 0.04);
                rubG.gain.exponentialRampToValueAtTime(0.0004, t + dur);
                rub.connect(rubBp);
                rubBp.connect(rubG);
                this._route(rubG, { room: 0.22 });
            }
        };

        const scheduleWoodThud = (t, vol) => {
            this._triggerModalBody(t, {
                buffer: this.brownBuffer,
                impulseDur: 0.024,
                modes: [
                    { f: 118 * jitter, q: 4.2, g: 1.0 },
                    { f: 245 * jitter, q: 4.5, g: 0.65 }
                ],
                volume: vol * 1.65,
                decay: 0.088,
                room: 0.25
            });
        };

        if (isOpen) {
            scheduleLatch(now, 1.08);
            scheduleCreak(now + 0.045, 0.31, 360, 520, 410);
            scheduleWoodThud(now + 0.34, 0.055);
        } else {
            scheduleCreak(now, 0.21, 490, 390, 320);
            scheduleWoodThud(now + 0.20, 0.095);
            scheduleLatch(now + 0.235, 0.92);
        }
    },

    // ========================================================================
    // Masterwork Forging Chime (Warm Bright Steel Harmonic Chord)
    // ========================================================================
    playMasterworkChime() {
        if (!this.enabled || !this.ctx) return;
        const now = this.ctx.currentTime;

        if (this.velvetBuffer) {
            this._triggerModalBody(now, {
                buffer: this.velvetBuffer,
                impulseDur: 0.012,
                modes: [{ f: 4400, q: 5.0, g: 1.0 }],
                volume: 0.052,
                decay: 0.036,
                room: 0.45
            });
        }

        const chord = [
            { f: 293.66, dt: 0.00,  dur: 2.35, vol: 0.048, pan: -0.22 },
            { f: 440.00, dt: 0.045, dur: 2.20, vol: 0.042, pan:  0.18 },
            { f: 587.33, dt: 0.095, dur: 2.05, vol: 0.038, pan: -0.12 },
            { f: 739.99, dt: 0.145, dur: 1.95, vol: 0.032, pan:  0.24 },
            { f: 880.00, dt: 0.200, dur: 1.85, vol: 0.028, pan: -0.05 },
            { f: 1318.51, dt: 0.265, dur: 1.65, vol: 0.018, pan: 0.12 }
        ];

        for (let i = 0; i < chord.length; i++) {
            const c = chord[i];
            const t = now + c.dt;

            const osc = this.ctx.createOscillator();
            osc.type = i < 2 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(c.f, t);

            const overtone = this.ctx.createOscillator();
            overtone.type = 'sine';
            overtone.frequency.setValueAtTime(c.f * 2.756, t);

            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0004, t);
            g.gain.linearRampToValueAtTime(c.vol, t + 0.015);
            g.gain.exponentialRampToValueAtTime(0.0004, t + c.dur);

            const oG = this.ctx.createGain();
            oG.gain.setValueAtTime(0.0004, t);
            oG.gain.linearRampToValueAtTime(c.vol * 0.22, t + 0.008);
            oG.gain.exponentialRampToValueAtTime(0.0004, t + Math.min(0.42, c.dur * 0.28));

            const lp = this.ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(Math.min(6800, c.f * 5.6), t);
            lp.frequency.exponentialRampToValueAtTime(Math.max(850, c.f * 2.0), t + c.dur);

            osc.connect(g);
            overtone.connect(oG);
            g.connect(lp);
            oG.connect(lp);
            this._route(lp, { pan: c.pan, room: 0.58 });

            osc.start(t);
            overtone.start(t);
            osc.stop(t + c.dur + 0.03);
            overtone.stop(t + Math.min(0.48, c.dur * 0.34) + 0.03);
        }
    },

    playWeaponSlash(weaponClass) {
        if (!this.enabled || !this.ctx) return;
        const t = this.ctx.currentTime;
        const isDagger = weaponClass === 'dagger';
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(isDagger ? 560 : 380, t);
        osc.frequency.exponentialRampToValueAtTime(isDagger ? 180 : 110, t + (isDagger ? 0.08 : 0.13));
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.09, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0005, t + (isDagger ? 0.09 : 0.14));
        osc.connect(g);
        this._route(g, { pan: 0, room: 0.22 });
        osc.start(t);
        osc.stop(t + 0.15);
    },

    playHeavyImpact() {
        if (!this.enabled || !this.ctx) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(145, t);
        osc.frequency.exponentialRampToValueAtTime(42, t + 0.18);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.18, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0005, t + 0.20);
        osc.connect(g);
        this._route(g, { pan: 0, room: 0.35 });
        osc.start(t);
        osc.stop(t + 0.21);
    },

    playProfessionUnlock() {
        if (!this.enabled || !this.ctx) return;
        const freqs = [440, 554.37, 659.25, 880];
        const t0 = this.ctx.currentTime;
        for (let i = 0; i < freqs.length; i++) {
            const t = t0 + i * 0.075;
            const osc = this.ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freqs[i], t);
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0005, t);
            g.gain.linearRampToValueAtTime(0.08, t + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0004, t + 0.55);
            osc.connect(g);
            this._route(g, { pan: (i - 1.5) * 0.12, room: 0.50 });
            osc.start(t);
            osc.stop(t + 0.58);
        }
    },

    playCrossbowLoose() {
        if (!this.enabled || !this.ctx) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(340, t);
        osc.frequency.exponentialRampToValueAtTime(95, t + 0.09);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.14, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0005, t + 0.11);
        osc.connect(g);
        this._route(g, { pan: 0, room: 0.25 });
        osc.start(t);
        osc.stop(t + 0.12);
    },

    playRuneforgeChime() {
        if (!this.enabled || !this.ctx) return;
        const freqs = [392.0, 523.25, 659.25, 783.99];
        const t0 = this.ctx.currentTime;
        for (let i = 0; i < freqs.length; i++) {
            const t = t0 + i * 0.065;
            const osc = this.ctx.createOscillator();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freqs[i], t);
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0008, t);
            g.gain.linearRampToValueAtTime(0.085, t + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0004, t + 0.55);
            osc.connect(g);
            this._route(g, { pan: (i - 1.5) * 0.15, room: 0.52 });
            osc.start(t);
            osc.stop(t + 0.58);
        }
    }
};

    Object.assign(window.AE, { soundEngine });
})();
