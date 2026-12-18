// Module: src/engine/noise.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD — Dynamic Seeded 2D Noise & FBM Utilities
// Supports unique random seeds per new expedition & deterministic save reload
// ============================================================================

const { WORLD_SEED } = window.AE;

let activeSeed = WORLD_SEED;

function setWorldSeed(seed) {
    activeSeed = (Math.floor(Number(seed)) || WORLD_SEED) | 0;
    return activeSeed;
}

function getWorldSeed() {
    return activeSeed;
}

function generateRandomSeed() {
    return (Math.floor(Math.random() * 2000000000) + 1000) | 0;
}

function hash2D(ix, iz, seedOffset = 0) {
    let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(activeSeed + seedOffset, 1442695041);
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x, z, seedOffset = 0) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = hash2D(ix, iz, seedOffset);
    const b = hash2D(ix + 1, iz, seedOffset);
    const c = hash2D(ix, iz + 1, seedOffset);
    const d = hash2D(ix + 1, iz + 1, seedOffset);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

class NoiseField {
    constructor(seedOffset = 0) {
        this.seedOffset = seedOffset;
    }

    fbm(x, z, octaves = 3) {
        let val = 0;
        let amp = 0.5;
        let freq = 1;
        let norm = 0;
        for (let i = 0; i < octaves; i++) {
            val += valueNoise2D(x * freq, z * freq, this.seedOffset + i * 17) * amp;
            norm += amp;
            amp *= 0.5;
            freq *= 2.02;
        }
        return val / norm;
    }
}

const elevNoise   = new NoiseField(11);
const riverNoise  = new NoiseField(37);
const moistNoise  = new NoiseField(73);
const tempNoise   = new NoiseField(109);
const detailNoise = new NoiseField(163);

    Object.assign(window.AE, {
        setWorldSeed, getWorldSeed, generateRandomSeed,
        hash2D, valueNoise2D, NoiseField,
        elevNoise, riverNoise, moistNoise, tempNoise, detailNoise
    });
})();
