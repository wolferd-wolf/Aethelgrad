// Module: src/config/constants.js
(function() {
    window.AE = window.AE || {};
// ============================================================================
// AETHELGARD v2.0 — Constants, 27 Locked Biomes, Vintage Story Metallurgy
// (Stone -> Copper -> Bronze Alloys -> Iron Bloomery -> Cementation Steel),
// Dedicated Workstations & Hardcore Durability
// ============================================================================

const CHUNK_SIZE = 16;
const VIEW_CHUNK_RADIUS = 4;
const UNLOAD_CHUNK_RADIUS = 5;
const WATER_LEVEL = 32.15;
const WORLD_SEED = 48271;

const SVG_ICONS = {
    door:          `<svg viewBox="0 0 24 24" fill="none" stroke="#c79a63" stroke-width="1.8"><rect x="6" y="3" width="12" height="18" rx="1" fill="#6b4728"/><circle cx="15" cy="12" r="1.3" fill="#eab308"/><line x1="6" y1="9" x2="18" y2="9" stroke="#3d2714"/><line x1="6" y1="15" x2="18" y2="15" stroke="#3d2714"/></svg>`,
    stairs:        `<svg viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="1.8"><path d="M4 20h16V4h-5v5h-5v5H4v6z" fill="#6b7280"/></svg>`,
    fence:         `<svg viewBox="0 0 24 24" fill="none" stroke="#c79a63" stroke-width="1.8"><rect x="5" y="5" width="3" height="15" fill="#6b4728"/><rect x="16" y="5" width="3" height="15" fill="#6b4728"/><line x1="3" y1="10" x2="21" y2="10" stroke="#9c7448" stroke-width="2.2"/><line x1="3" y1="15" x2="21" y2="15" stroke="#9c7448" stroke-width="2.2"/></svg>`,
    glass:         `<svg viewBox="0 0 24 24" fill="none" stroke="#7dd3fc" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="1" fill="#1e3a4c"/><path d="M7 10l4-4M11 16l6-6" stroke="#bae6fd" stroke-width="1.4"/></svg>`,
    lantern:       `<svg viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="1.8"><path d="M9 5h6M10 5V3h4v2" stroke="#94a3b8"/><rect x="7" y="7" width="10" height="12" rx="2" fill="#d97706" stroke="#475569"/><circle cx="12" cy="13" r="2.5" fill="#fef08a"/></svg>`,
    chest:         `<svg viewBox="0 0 24 24" fill="none" stroke="#d49642" stroke-width="1.8"><rect x="4" y="6" width="16" height="13" rx="2" fill="#6b4728"/><line x1="4" y1="11" x2="20" y2="11" stroke="#334155" stroke-width="2"/><rect x="10" y="10" width="4" height="3" fill="#eab308"/></svg>`,
    raft:          `<svg viewBox="0 0 24 24" fill="none" stroke="#c79a63" stroke-width="1.8"><rect x="3" y="15" width="18" height="4" rx="1" fill="#7d542d"/><line x1="12" y1="15" x2="12" y2="4" stroke="#8a5c32" stroke-width="2"/><polygon points="12 5 20 11 12 13" fill="#e2e8f0" stroke="#94a3b8"/></svg>`,
    crop:          `<svg viewBox="0 0 24 24" fill="none" stroke="#84cc16" stroke-width="1.8"><path d="M4 19h16" stroke="#63503e" stroke-width="3"/><path d="M8 19v-7M12 19v-9M16 19v-6"/><circle cx="12" cy="8" r="2" fill="#eab308"/></svg>`,
    wooden_pan:    `<svg viewBox="0 0 24 24" fill="none" stroke="#c9935b" stroke-width="1.8"><ellipse cx="12" cy="14" rx="9" ry="4" fill="#7d542d"/><path d="M3 14c1 4 4 6 9 6s8-2 9-6" fill="#5e3e1f"/><circle cx="10" cy="14" r="1" fill="#f5a66c"/><circle cx="14" cy="15" r="1" fill="#cbd5e1"/></svg>`,
    mortar:        `<svg viewBox="0 0 24 24" fill="none" stroke="#d4ccb8" stroke-width="1.8"><path d="M5 10h14l-2 9H7l-2-9z" fill="#9c9586"/><path d="M12 10l4-6" stroke="#8a5c32" stroke-width="2.2"/></svg>`,
    log:           `<svg viewBox="0 0 24 24" fill="none" stroke="#8a5c32" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="2" fill="#4e3423"/><circle cx="12" cy="12" r="5" stroke="#c79a63" stroke-width="1.3"/><circle cx="12" cy="12" r="2" stroke="#9c7448" stroke-width="1.2"/></svg>`,
    firewood:      `<svg viewBox="0 0 24 24" fill="none" stroke="#c79a63" stroke-width="1.6"><rect x="3" y="13" width="8" height="6" rx="1.5" fill="#6b4423"/><rect x="13" y="13" width="8" height="6" rx="1.5" fill="#59371b"/><rect x="8" y="7" width="8" height="6" rx="1.5" fill="#8a5c32"/><circle cx="7" cy="16" r="1.4" fill="#e8cfa0"/><circle cx="17" cy="16" r="1.4" fill="#e8cfa0"/><circle cx="12" cy="10" r="1.4" fill="#e8cfa0"/></svg>`,
    sapling:       `<svg viewBox="0 0 24 24" fill="none" stroke="#64b878" stroke-width="1.8" stroke-linecap="round"><path d="M12 20V10" stroke="#8a5c32" stroke-width="2"/><circle cx="12" cy="8" r="5" fill="#3a6b40"/></svg>`,
    bricks:        `<svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.6"><rect x="3" y="4" width="18" height="16" rx="1.5" fill="#5c636e"/><path d="M3 9.5h18M3 14.5h18M9 4v5.5M15 9.5v5M10 14.5v5.5" stroke="#2c3138" stroke-width="1.3"/></svg>`,
    sandstone:     `<svg viewBox="0 0 24 24" fill="none" stroke="#d4bc8c" stroke-width="1.6"><rect x="3" y="4" width="18" height="16" rx="1.5" fill="#9c8865"/><path d="M3 10h18M3 15h18" stroke="#786646" stroke-width="1.3"/></svg>`,
    stick:         `<svg viewBox="0 0 24 24" fill="none" stroke="#d49642" stroke-width="1.8" stroke-linecap="round"><path d="M5 19L19 5"/><path d="M12 12l3-1"/><path d="M9 15l-1-3"/></svg>`,
    flint:         `<svg viewBox="0 0 24 24" fill="none" stroke="#9aa7b8" stroke-width="1.8" stroke-linejoin="round"><polygon points="12 3 20 10 17 20 7 20 4 10 12 3"/></svg>`,
    stone:         `<svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.8" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2" fill="#525a66"/><path d="M4 12h16M12 4v8M8 12v8" stroke="#94a3b8" stroke-width="1.2"/></svg>`,
    limestone:     `<svg viewBox="0 0 24 24" fill="none" stroke="#d4ccb8" stroke-width="1.8" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2" fill="#9c937e"/><path d="M4 11h16M4 16h16" stroke="#c8bfa8" stroke-width="1.2"/></svg>`,
    slate:         `<svg viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="1.8" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2" fill="#334155"/><path d="M4 9h16M4 15h16" stroke="#475569" stroke-width="1.2"/></svg>`,
    dirt:          `<svg viewBox="0 0 24 24" fill="none" stroke="#8a6c52" stroke-width="1.8" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2" fill="#5c4838"/><path d="M4 9h16" stroke="#5b6e49" stroke-width="2.5"/></svg>`,
    sand:          `<svg viewBox="0 0 24 24" fill="none" stroke="#cbb68e" stroke-width="1.8" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2" fill="#9e8962"/><path d="M7 11h4M13 15h4M8 16h2" stroke="#d8c7a3" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    planks:        `<svg viewBox="0 0 24 24" fill="none" stroke="#c79a63" stroke-width="1.8" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2" fill="#7d5a34"/><path d="M4 9.5h16M4 14.5h16M11 4v5.5M14 9.5v5M9 14.5v5.5" stroke="#573d21" stroke-width="1.3"/></svg>`,
    workbench:     `<svg viewBox="0 0 24 24" fill="none" stroke="#d49642" stroke-width="1.8" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2" fill="#6b4728"/><rect x="4" y="4" width="16" height="6" fill="#a87946"/><path d="M9 10v10M15 10v10M8 7h8" stroke="#3d2714" stroke-width="1.4"/></svg>`,
    furnace:       `<svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.8" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2" fill="#474d57"/><path d="M8 19v-5a4 4 0 0 1 8 0v5" fill="#d96b27" stroke="#f59e0b" stroke-width="1.4"/><line x1="7" y1="8" x2="17" y2="8" stroke="#1e2329" stroke-width="1.6"/></svg>`,
    bloomery:      `<svg viewBox="0 0 24 24" fill="none" stroke="#c2784a" stroke-width="1.8" stroke-linejoin="round"><path d="M7 20L9 4h6l2 16H7z" fill="#6e442c"/><path d="M10 20v-4a2 2 0 0 1 4 0v4" fill="#ff7a1a" stroke="#fde047" stroke-width="1.2"/></svg>`,
    anvil:         `<svg viewBox="0 0 24 24" fill="none" stroke="#d49642" stroke-width="1.8" stroke-linejoin="round"><path d="M3 10h18l-2 4h-4l2 5H7l2-5H5l-2-4z" fill="#8f6334"/></svg>`,
    charcoal:      `<svg viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="1.8" stroke-linejoin="round"><polygon points="6 16 9 7 16 6 19 13 15 19 8 19 6 16" fill="#1e2229"/><path d="M10 11l3 2M12 15l2-1" stroke="#94a3b8" stroke-width="1.3"/></svg>`,
    copper_nugget: `<svg viewBox="0 0 24 24" fill="none" stroke="#e8945a" stroke-width="1.8"><polygon points="6 15 9 6 16 6 19 13 14 19 8 18" fill="#b85a2a"/><circle cx="12" cy="11" r="2" fill="#f5a66c"/></svg>`,
    tin_nugget:    `<svg viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="1.8"><polygon points="6 15 9 7 16 6 19 14 14 19 8 18" fill="#64748b"/><circle cx="13" cy="12" r="2" fill="#e2e8f0"/></svg>`,
    zinc_nugget:   `<svg viewBox="0 0 24 24" fill="none" stroke="#93c5fd" stroke-width="1.8"><polygon points="6 15 10 6 17 7 19 14 14 19 8 18" fill="#475569"/><circle cx="12" cy="12" r="2" fill="#bfdbfe"/></svg>`,
    bismuth_nugget:`<svg viewBox="0 0 24 24" fill="none" stroke="#5eead4" stroke-width="1.8"><polygon points="6 15 9 6 16 6 19 13 14 19 8 18" fill="#115e59"/><circle cx="12" cy="12" r="2" fill="#c084fc"/></svg>`,
    silver_gold:   `<svg viewBox="0 0 24 24" fill="none" stroke="#fde047" stroke-width="1.8"><polygon points="6 15 9 6 16 6 19 13 14 19 8 18" fill="#a16207"/><circle cx="12" cy="11" r="2.2" fill="#fef08a"/></svg>`,
    iron_ore:      `<svg viewBox="0 0 24 24" fill="none" stroke="#e2a876" stroke-width="1.8" stroke-linejoin="round"><polygon points="6 16 9 6 16 5 20 12 16 19 8 19 6 16" fill="#52525b"/><circle cx="12" cy="11" r="2" fill="#9a3412"/><circle cx="15" cy="15" r="1.5" fill="#d97706"/></svg>`,
    copper_ingot:  `<svg viewBox="0 0 24 24" fill="none" stroke="#f5a66c" stroke-width="1.8"><polygon points="4 15 8 8 18 8 20 15 4 15" fill="#b85a2a"/><polygon points="4 15 20 15 18 19 6 19" fill="#8c3d19"/></svg>`,
    bronze_ingot:  `<svg viewBox="0 0 24 24" fill="none" stroke="#eab308" stroke-width="1.8"><polygon points="4 15 8 8 18 8 20 15 4 15" fill="#a17428"/><polygon points="4 15 20 15 18 19 6 19" fill="#785218"/></svg>`,
    iron_bloom:    `<svg viewBox="0 0 24 24" fill="none" stroke="#fb923c" stroke-width="1.8"><circle cx="12" cy="12" r="7" fill="#52525b"/><path d="M9 10l6 4M14 9l-4 6" stroke="#f97316" stroke-width="1.6"/></svg>`,
    iron_ingot:    `<svg viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="1.8"><polygon points="4 15 8 8 18 8 20 15 4 15" fill="#71717a"/><polygon points="4 15 20 15 18 19 6 19" fill="#52525b"/></svg>`,
    steel_ingot:   `<svg viewBox="0 0 24 24" fill="none" stroke="#93c5fd" stroke-width="1.8"><polygon points="4 15 8 8 18 8 20 15 4 15" fill="#334155"/><polygon points="4 15 20 15 18 19 6 19" fill="#1e293b"/></svg>`,
    obsidian:      `<svg viewBox="0 0 24 24" fill="none" stroke="#a78bfa" stroke-width="1.8" stroke-linejoin="round"><polygon points="12 2 19 9 16 21 8 21 5 9 12 2" fill="#312e59"/></svg>`,
    coal:          `<svg viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="1.8" stroke-linejoin="round"><polygon points="6 15 9 6 16 5 20 12 16 19 8 19" fill="#1e293b"/><line x1="9" y1="11" x2="14" y2="14" stroke="#475569"/></svg>`,
    gem_uncut:     `<svg viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="1.8"><polygon points="12 3 19 9 16 20 8 20 5 9" fill="#059669"/><polygon points="12 3 15 9 12 20 9 9" fill="#6ee7b7" opacity="0.5"/></svg>`,
    support_beam:  `<svg viewBox="0 0 24 24" fill="none" stroke="#d4a373" stroke-width="1.8"><rect x="4" y="4" width="16" height="4" fill="#7a5430"/><rect x="6" y="8" width="4" height="12" fill="#5c3d20"/><rect x="14" y="8" width="4" height="12" fill="#5c3d20"/><line x1="6" y1="12" x2="10" y2="8" stroke="#9c7448" stroke-width="2"/><line x1="18" y1="12" x2="14" y2="8" stroke="#9c7448" stroke-width="2"/></svg>`,
    mining_hammer: `<svg viewBox="0 0 24 24" fill="none" stroke="#f5a66c" stroke-width="1.8" stroke-linecap="round"><line x1="5" y1="19" x2="14" y2="10" stroke="#8a5c32" stroke-width="2.4"/><rect x="12" y="4" width="8" height="6" rx="1" transform="rotate(45 16 7)" fill="#b0802e"/></svg>`,
    crystal:       `<svg viewBox="0 0 24 24" fill="none" stroke="#67e8f9" stroke-width="1.8"><polygon points="12 2 17 10 15 21 9 21 7 10" fill="#0891b2"/></svg>`,
    glow_shroom:   `<svg viewBox="0 0 24 24" fill="none" stroke="#2dd4bf" stroke-width="1.8"><path d="M4 13a8 8 0 0 1 16 0H4z" fill="#0d9488"/><rect x="10" y="13" width="4" height="7" fill="#99f6e4"/></svg>`,
    fiber:         `<svg viewBox="0 0 24 24" fill="none" stroke="#8ab858" stroke-width="1.8" stroke-linecap="round"><path d="M7 20c0-6 3-11 9-15"/><path d="M12 20c0-5 2-9 6-12"/><path d="M16 20c0-3 1-6 3-8"/></svg>`,
    berries:       `<svg viewBox="0 0 24 24" fill="none" stroke="#d66575" stroke-width="1.8"><circle cx="9" cy="15" r="3.2" fill="#b8384c"/><circle cx="15.5" cy="14" r="2.8" fill="#b8384c"/><path d="M9 11.5C9 8 13 6 16 6" stroke="#6aa86e"/></svg>`,
    herb:          `<svg viewBox="0 0 24 24" fill="none" stroke="#64b878" stroke-width="1.8" stroke-linecap="round"><path d="M12 20V6"/><path d="M12 14c-4 0-6-2-6-5 3 0 6 2 6 5z"/><path d="M12 11c4 0 6-2 6-5-3 0-6 2-6 5z"/></svg>`,
    raw_meat:      `<svg viewBox="0 0 24 24" fill="none" stroke="#d9706a" stroke-width="1.8"><path d="M19 8c0 4.5-4.5 9-9.5 9C6.5 17 4 15 4 12.5 4 9 8.5 5 13.5 5 16.5 5 19 6.2 19 8z" fill="#9c2d28"/><circle cx="13" cy="10" r="1.4" fill="#f2d5d3"/></svg>`,
    spoiled_meat:  `<svg viewBox="0 0 24 24" fill="none" stroke="#84cc16" stroke-width="1.8"><path d="M19 8c0 4.5-4.5 9-9.5 9C6.5 17 4 15 4 12.5 4 9 8.5 5 13.5 5 16.5 5 19 6.2 19 8z" fill="#3f4f26"/></svg>`,
    cooked_meat:   `<svg viewBox="0 0 24 24" fill="none" stroke="#d49642" stroke-width="1.8"><path d="M19 8c0 4.5-4.5 9-9.5 9C6.5 17 4 15 4 12.5 4 9 8.5 5 13.5 5 16.5 5 19 6.2 19 8z" fill="#783f18"/><path d="M9 9l4 4M12 8l3 3" stroke="#e8b86b"/></svg>`,
    fish:          `<svg viewBox="0 0 24 24" fill="none" stroke="#7ab5d6" stroke-width="1.8"><path d="M3 12s4-5 10-5 7 5 7 5-3 5-7 5-10-5-10-5z" fill="#2d5f7d"/><path d="M19 12l3-3v6l-3-3z"/></svg>`,
    cooked_fish:   `<svg viewBox="0 0 24 24" fill="none" stroke="#e0a452" stroke-width="1.8"><path d="M3 12s4-5 10-5 7 5 7 5-3 5-7 5-10-5-10-5z" fill="#7a4c1d"/><path d="M19 12l3-3v6l-3-3z"/></svg>`,
    pelt:          `<svg viewBox="0 0 24 24" fill="none" stroke="#c4bdb4" stroke-width="1.8" stroke-linejoin="round"><path d="M6 4h12l2 5-2 11H6L4 9l2-5z" fill="#59524c"/></svg>`,
    pickaxe:       `<svg viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="1.8" stroke-linecap="round"><line x1="5" y1="19" x2="15" y2="9" stroke="#b8844c" stroke-width="2.2"/><path d="M9 4c4 1 8 4 11 10l-3 1c-2-4-5-6-9-7l1-4z" fill="#94a3b8"/></svg>`,
    prospect_pick: `<svg viewBox="0 0 24 24" fill="none" stroke="#f5a66c" stroke-width="1.8" stroke-linecap="round"><line x1="5" y1="19" x2="15" y2="9" stroke="#8a5c32" stroke-width="2.2"/><path d="M10 5l9 5-2 3-5-3-3-3z" fill="#d97736"/><circle cx="18" cy="6" r="2" fill="#38bdf8"/></svg>`,
    mine_ladder:   `<svg viewBox="0 0 24 24" fill="none" stroke="#b07c48" stroke-width="2.2" stroke-linecap="round"><line x1="7" y1="3" x2="7" y2="21"/><line x1="17" y1="3" x2="17" y2="21"/><line x1="7" y1="7" x2="17" y2="7" stroke="#d4a373"/><line x1="7" y1="12" x2="17" y2="12" stroke="#d4a373"/><line x1="7" y1="17" x2="17" y2="17" stroke="#d4a373"/></svg>`,
    blasting_bomb: `<svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.7"><circle cx="11" cy="14" r="7" fill="#27272a" stroke="#52525b"/><path d="M15 8c2-2 3-3 5-2" stroke="#d4a373" stroke-width="2"/><circle cx="20" cy="6" r="2.2" fill="#facc15" stroke="#f97316"/></svg>`,
    lead_nugget:   `<svg viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="1.6"><polygon points="6,15 9,7 16,8 19,14 14,19 8,18" fill="#64748b"/></svg>`,
    rock_salt:     `<svg viewBox="0 0 24 24" fill="none" stroke="#fecdd3" stroke-width="1.6"><rect x="6" y="7" width="8" height="8" rx="1" fill="#fce7f3"/><rect x="11" y="10" width="7" height="7" rx="1" fill="#ffffff"/></svg>`,
    salted_meat:   `<svg viewBox="0 0 24 24" fill="none" stroke="#fca5a5" stroke-width="1.7"><ellipse cx="12" cy="13" rx="7" ry="5" fill="#991b1b"/><circle cx="10" cy="12" r="1" fill="#fff"/><circle cx="14" cy="14" r="1" fill="#fff"/><circle cx="13" cy="11" r="1" fill="#fff"/></svg>`,
    sulfur:        `<svg viewBox="0 0 24 24" fill="none" stroke="#fef08a" stroke-width="1.6"><polygon points="12,4 18,10 15,19 7,18 6,10" fill="#eab308"/></svg>`,
    saltpeter:     `<svg viewBox="0 0 24 24" fill="none" stroke="#e7e5e4" stroke-width="1.6"><path d="M5 17l4-9 4 4 3-6 3 11z" fill="#d6d3d1"/></svg>`,
    gold_nugget:   `<svg viewBox="0 0 24 24" fill="none" stroke="#fef08a" stroke-width="1.6"><polygon points="7,16 10,6 17,9 18,16 12,19" fill="#eab308"/></svg>`,
    silver_nugget: `<svg viewBox="0 0 24 24" fill="none" stroke="#f8fafc" stroke-width="1.6"><polygon points="7,16 10,6 17,9 18,16 12,19" fill="#cbd5e1"/></svg>`,
    roof_slope:    `<svg viewBox="0 0 24 24" fill="none" stroke="#d49642" stroke-width="1.8"><polygon points="4,18 19,5 20,18" fill="#7c4f2a"/><line x1="6" y1="16" x2="19" y2="16" stroke="#4e3018"/></svg>`,
    fence_gate:    `<svg viewBox="0 0 24 24" fill="none" stroke="#c4955a" stroke-width="1.8"><rect x="3" y="5" width="3" height="15" fill="#5c3a1e"/><rect x="18" y="5" width="3" height="15" fill="#5c3a1e"/><rect x="6" y="8" width="12" height="9" fill="#8b5e34"/><line x1="6" y1="12" x2="18" y2="12" stroke="#472b14"/></svg>`,
    camp_bed:      `<svg viewBox="0 0 24 24" fill="none" stroke="#d4a373" stroke-width="1.7"><rect x="3" y="11" width="18" height="6" rx="1" fill="#991b1b"/><rect x="4" y="9" width="5" height="3" rx="1" fill="#f3ecde"/><line x1="3" y1="8" x2="3" y2="19" stroke="#6b4423" stroke-width="2.2"/><line x1="21" y1="11" x2="21" y2="19" stroke="#6b4423" stroke-width="2.2"/></svg>`,
    wood_shield:   `<svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.8"><path d="M12 3l7 3v5c0 5-3.2 8.4-7 10-3.8-1.6-7-5-7-10V6l7-3z" fill="#7c502b"/><circle cx="12" cy="11" r="2.4" fill="#94a3b8"/></svg>`,
    iron_shield:   `<svg viewBox="0 0 24 24" fill="none" stroke="#e2e8f0" stroke-width="1.8"><path d="M12 3l7 3v5c0 5-3.2 8.4-7 10-3.8-1.6-7-5-7-10V6l7-3z" fill="#475569"/><path d="M12 5v13M7 10h10" stroke="#d49642" stroke-width="1.8"/></svg>`,
    copper_pick:   `<svg viewBox="0 0 24 24" fill="none" stroke="#f5a66c" stroke-width="1.8" stroke-linecap="round"><line x1="5" y1="19" x2="15" y2="9" stroke="#8a5c32" stroke-width="2.2"/><path d="M9 4c4 1 8 4 11 10l-3 1c-2-4-5-6-9-7l1-4z" fill="#c86b35"/></svg>`,
    bronze_pick:   `<svg viewBox="0 0 24 24" fill="none" stroke="#eab308" stroke-width="1.8" stroke-linecap="round"><line x1="5" y1="19" x2="15" y2="9" stroke="#8a5c32" stroke-width="2.2"/><path d="M9 4c4 1 8 4 11 10l-3 1c-2-4-5-6-9-7l1-4z" fill="#b0802e"/></svg>`,
    iron_pick:     `<svg viewBox="0 0 24 24" fill="none" stroke="#e2e8f0" stroke-width="1.8" stroke-linecap="round"><line x1="5" y1="19" x2="15" y2="9" stroke="#785230" stroke-width="2.2"/><path d="M9 4c4 1 8 4 11 10l-3 1c-2-4-5-6-9-7l1-4z" fill="#71717a"/></svg>`,
    steel_pick:    `<svg viewBox="0 0 24 24" fill="none" stroke="#93c5fd" stroke-width="1.8" stroke-linecap="round"><line x1="5" y1="19" x2="15" y2="9" stroke="#475569" stroke-width="2.2"/><path d="M9 4c4 1 8 4 11 10l-3 1c-2-4-5-6-9-7l1-4z" fill="#334155"/></svg>`,
    obsidian_pick: `<svg viewBox="0 0 24 24" fill="none" stroke="#c4b5fd" stroke-width="1.8" stroke-linecap="round"><line x1="5" y1="19" x2="15" y2="9" stroke="#d49642" stroke-width="2.2"/><path d="M9 4c4 1 8 4 11 10l-3 1c-2-4-5-6-9-7l1-4z" fill="#5b21b6"/></svg>`,
    spear:         `<svg viewBox="0 0 24 24" fill="none" stroke="#d8dfe8" stroke-width="1.8" stroke-linecap="round"><line x1="4" y1="20" x2="17" y2="7"/><polygon points="15 5 20 4 19 9" fill="#9aa7b8"/></svg>`,
    bronze_spear:  `<svg viewBox="0 0 24 24" fill="none" stroke="#eab308" stroke-width="1.8" stroke-linecap="round"><line x1="4" y1="20" x2="17" y2="7"/><polygon points="14 4 21 3 20 10" fill="#b0802e"/></svg>`,
    iron_spear:    `<svg viewBox="0 0 24 24" fill="none" stroke="#e2e8f0" stroke-width="1.8" stroke-linecap="round"><line x1="4" y1="20" x2="17" y2="7"/><polygon points="14 4 21 3 20 10" fill="#71717a"/></svg>`,
    steel_spear:   `<svg viewBox="0 0 24 24" fill="none" stroke="#93c5fd" stroke-width="1.8" stroke-linecap="round"><line x1="4" y1="20" x2="17" y2="7"/><polygon points="14 4 21 3 20 10" fill="#334155"/></svg>`,
    obsidian_spear:`<svg viewBox="0 0 24 24" fill="none" stroke="#c4b5fd" stroke-width="1.8" stroke-linecap="round"><line x1="4" y1="20" x2="17" y2="7"/><polygon points="14 4 21 3 20 10" fill="#5b21b6"/></svg>`,
    bow:           `<svg viewBox="0 0 24 24" fill="none" stroke="#c98e49" stroke-width="1.8" stroke-linecap="round"><path d="M6 4c8 2 12 6 14 14"/><line x1="6" y1="4" x2="20" y2="18" stroke="#c4bdb4" stroke-width="1.2"/><line x1="5" y1="19" x2="17" y2="7" stroke="#d8dfe8"/></svg>`,
    recurve_bow:   `<svg viewBox="0 0 24 24" fill="none" stroke="#e8b86b" stroke-width="2" stroke-linecap="round"><path d="M5 4c9 1 14 6 15 15"/><line x1="5" y1="4" x2="20" y2="19" stroke="#e2e8f0" stroke-width="1.2"/><line x1="4" y1="20" x2="18" y2="6" stroke="#c4b5fd"/></svg>`,
    arrow:         `<svg viewBox="0 0 24 24" fill="none" stroke="#d8dfe8" stroke-width="1.8" stroke-linecap="round"><line x1="5" y1="19" x2="19" y2="5"/><polyline points="13 5 19 5 19 11"/><line x1="5" y1="15" x2="9" y2="19" stroke="#d49642"/></svg>`,
    axe:           `<svg viewBox="0 0 24 24" fill="none" stroke="#c98e49" stroke-width="1.8" stroke-linecap="round"><line x1="6" y1="20" x2="18" y2="6"/><path d="M13 5c3 0 6 2 6 5l-4 2-3-3 1-4z" fill="#9aa7b8" stroke="#cbd5e1"/></svg>`,
    cloak:         `<svg viewBox="0 0 24 24" fill="none" stroke="#b0a79b" stroke-width="1.8"><path d="M8 4h8l4 16H4L8 4z" fill="#47423d"/><path d="M9 4c0 2 6 2 6 0"/></svg>`,
    hide_armor:    `<svg viewBox="0 0 24 24" fill="none" stroke="#c29568" stroke-width="1.8"><path d="M6 4l4 2h4l4-2 2 5-3 2v9H7v-9L4 9l2-5z" fill="#6b4423"/></svg>`,
    copper_armor:  `<svg viewBox="0 0 24 24" fill="none" stroke="#e08d58" stroke-width="1.8"><path d="M6 4l4 2h4l4-2 2 5-3 2v9H7v-9L4 9l2-5z" fill="#a85732"/><path d="M8 11h8M8 15h8" stroke="#f0b078" stroke-width="1.2"/></svg>`,
    bronze_armor:  `<svg viewBox="0 0 24 24" fill="none" stroke="#e3b659" stroke-width="1.8"><path d="M6 4l4 2h4l4-2 2 5-3 2v9H7v-9L4 9l2-5z" fill="#9c742b"/><path d="M8 10h8M8 14h8M12 6v14" stroke="#f2cf7e" stroke-width="1.2"/></svg>`,
    iron_armor:    `<svg viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="1.8"><path d="M6 4l4 2h4l4-2 2 5-3 2v9H7v-9L4 9l2-5z" fill="#475569"/><path d="M9 9h6v6H9z" stroke="#94a3b8" stroke-width="1.3"/></svg>`,
    hearty_stew:   `<svg viewBox="0 0 24 24" fill="none" stroke="#e09a48" stroke-width="1.8"><path d="M4 12h16a7 7 0 0 1-16 0z" fill="#7c3e1d"/><path d="M8 8c0-1.5 1-2 1-3M12 8c0-1.5 1-2 1-3M16 8c0-1.5 1-2 1-3" stroke="#e2e8f0"/></svg>`,
    yarrow_tea:    `<svg viewBox="0 0 24 24" fill="none" stroke="#6ee7b7" stroke-width="1.8"><path d="M5 10h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-6z" fill="#1e4d3b"/><path d="M16 11h2a2 2 0 0 1 0 4h-2"/><path d="M9 6c0-1 1-1.5 1-2.5M12 6c0-1 1-1.5 1-2.5"/></svg>`,
    boiled_water:  `<svg viewBox="0 0 24 24" fill="none" stroke="#7dd3fc" stroke-width="1.8"><path d="M12 3s6 7 6 11a6 6 0 1 1-12 0c0-4 6-11 6-11z" fill="#0369a1"/></svg>`,
    salted_jerky:  `<svg viewBox="0 0 24 24" fill="none" stroke="#d97757" stroke-width="1.8"><rect x="4" y="7" width="16" height="10" rx="3" fill="#6e2c1c"/><circle cx="9" cy="11" r="1" fill="#f1f5f9"/><circle cx="15" cy="13" r="1" fill="#f1f5f9"/><circle cx="12" cy="10" r="0.8" fill="#f1f5f9"/></svg>`,
    timber_splint: `<svg viewBox="0 0 24 24" fill="none" stroke="#d4a373" stroke-width="1.8"><rect x="6" y="3" width="4" height="18" rx="1" fill="#7c502b"/><rect x="14" y="3" width="4" height="18" rx="1" fill="#7c502b"/><path d="M5 8h14M5 16h14" stroke="#e5dccb" stroke-width="2"/></svg>`,
    whetstone:     `<svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.8"><polygon points="4,15 16,6 20,10 8,19" fill="#475569"/><line x1="8" y1="12" x2="14" y2="8" stroke="#e2e8f0"/></svg>`,
    fire_striker:  `<svg viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="1.8"><path d="M6 16l6-10 4 4-6 10z" fill="#64748b"/><path d="M15 5l3 2M17 9l3-1M14 3l1 3" stroke="#f97316"/></svg>`,
    lantern_oil:   `<svg viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="1.8"><path d="M9 4h6v3l3 4v7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-7l3-4V4z" fill="#78350f"/></svg>`,
    leather_bellows:`<svg viewBox="0 0 24 24" fill="none" stroke="#d49642" stroke-width="1.8"><path d="M4 16l10-8 6 4-10 8z" fill="#6b3e22"/><line x1="18" y1="10" x2="22" y2="7" stroke="#94a3b8" stroke-width="2.2"/></svg>`,
    wall_sconce:   `<svg viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="1.8"><path d="M5 4v14M5 12h6" stroke="#94a3b8" stroke-width="2"/><rect x="11" y="7" width="8" height="10" rx="2" fill="rgba(245,158,11,0.35)"/></svg>`,
    weapon_rack:   `<svg viewBox="0 0 24 24" fill="none" stroke="#b07c48" stroke-width="1.8"><path d="M5 20V5M19 20V5M4 9h16M4 15h16"/><line x1="8" y1="6" x2="16" y2="18" stroke="#cbd5e1"/></svg>`,
    armor_stand:   `<svg viewBox="0 0 24 24" fill="none" stroke="#d49642" stroke-width="1.8"><path d="M12 4v16M7 8h10M8 20h8"/><rect x="8" y="8" width="8" height="7" rx="1" fill="#475569"/></svg>`,
    knife:         `<svg viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="1.8" stroke-linecap="round"><path d="M5 19l5-5" stroke="#b8844c" stroke-width="2.4"/><path d="M10 14l9-9c1 3-1 7-5 10l-4-1z" fill="#94a3b8"/></svg>`,
    shovel:        `<svg viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="1.8" stroke-linecap="round"><line x1="6" y1="18" x2="14" y2="10" stroke="#b8844c" stroke-width="2.2"/><path d="M13 6l5 5-3 3-5-5 3-3z" fill="#94a3b8"/></svg>`,
    hoe:           `<svg viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="1.8" stroke-linecap="round"><line x1="6" y1="19" x2="16" y2="9" stroke="#b8844c" stroke-width="2.2"/><path d="M13 6h6v4l-3 1-3-5z" fill="#94a3b8"/></svg>`,
    clay_crock:    `<svg viewBox="0 0 24 24" fill="none" stroke="#d97757" stroke-width="1.8"><ellipse cx="12" cy="14" rx="6.5" ry="7" fill="#8c3b23"/><path d="M7 8h10M8 6h8" stroke="#e2d4be"/></svg>`,
    charcoal_pit:  `<svg viewBox="0 0 24 24" fill="none" stroke="#a8a29e" stroke-width="1.8"><path d="M3 19c2-9 6-13 9-13s7 4 9 13z" fill="#3f362e"/><circle cx="12" cy="8" r="2.2" fill="#f97316"/></svg>`,
    berry_planter: `<svg viewBox="0 0 24 24" fill="none" stroke="#86efac" stroke-width="1.8"><rect x="4" y="13" width="16" height="7" rx="1" fill="#6b4423"/><circle cx="12" cy="9" r="5" fill="#2d6a3e"/><circle cx="10" cy="8" r="1.2" fill="#ef4444"/><circle cx="14" cy="10" r="1.2" fill="#ef4444"/></svg>`,
    gravel:        `<svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.5"><rect x="3" y="4" width="18" height="16" rx="2" fill="#6b6963"/><circle cx="8" cy="9" r="2" fill="#8b8880"/><circle cx="15" cy="9" r="1.8" fill="#57554f"/><circle cx="11" cy="14" r="2.2" fill="#9ca3af"/><circle cx="16.5" cy="15.5" r="1.5" fill="#787670"/></svg>`,
    kelp:          `<svg viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="1.8" stroke-linecap="round"><path d="M12 21c-2-4 2-7 0-11s2-5 0-8"/><path d="M12 16c-3-1-4-3-3-5"/><path d="M12 11c3-1 4-3 3-5"/></svg>`,
    dried_kelp:    `<svg viewBox="0 0 24 24" fill="none" stroke="#65a30d" stroke-width="1.8"><rect x="5" y="7" width="14" height="10" rx="2" fill="#365314"/><path d="M8 10h8M8 14h6" stroke="#84cc16"/></svg>`,
    coral_shard:   `<svg viewBox="0 0 24 24" fill="none" stroke="#fb7185" stroke-width="1.8" stroke-linecap="round"><path d="M12 20V9M12 14l-5-4M12 12l5-5M7 10V6M17 7V4"/></svg>`,
    sea_pearl:     `<svg viewBox="0 0 24 24" fill="none" stroke="#e2e8f0" stroke-width="1.6"><circle cx="12" cy="12" r="7" fill="#cbd5e1"/><circle cx="9.5" cy="9.5" r="2" fill="#ffffff"/></svg>`,
    warden_heart:  `<svg viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="1.8"><polygon points="12,3 20,12 12,21 4,12" fill="#d97706"/><polygon points="12,7 16,12 12,17 8,12" fill="#fef08a"/></svg>`,
    waterskin:     `<svg viewBox="0 0 24 24" fill="none" stroke="#5da8cf" stroke-width="1.8"><path d="M10 3h4v3l3 4v8a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3v-8l3-4V3z" fill="#1d5a7d"/></svg>`,
    poultice:      `<svg viewBox="0 0 24 24" fill="none" stroke="#64b878" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="4" fill="#1e4a2c"/><path d="M12 8v8M8 12h8"/></svg>`,
    torch:         `<svg viewBox="0 0 24 24" fill="none" stroke="#e08942" stroke-width="1.8"><line x1="7" y1="21" x2="14" y2="11" stroke="#8a5226" stroke-width="2.2"/><path d="M15 4c2 2 3 4 2 6a3 3 0 0 1-4-4c0-1 1-2 2-2z" fill="#e07026"/></svg>`,
    campfire:      `<svg viewBox="0 0 24 24" fill="none" stroke="#e07b39" stroke-width="1.8"><path d="M12 3c2 3 4 5.5 4 8.5a4 4 0 0 1-8 0c0-2 1.5-4.5 4-8.5z" fill="#d45d1e"/><line x1="5" y1="20" x2="19" y2="17" stroke="#8a5226"/><line x1="5" y1="17" x2="19" y2="20" stroke="#8a5226"/></svg>`,
    shelter:       `<svg viewBox="0 0 24 24" fill="none" stroke="#d49642" stroke-width="1.8" stroke-linejoin="round"><polygon points="12 4 21 19 3 19 12 4"/><line x1="12" y1="4" x2="12" y2="19"/></svg>`,
    snare:         `<svg viewBox="0 0 24 24" fill="none" stroke="#d4b242" stroke-width="1.8"><circle cx="12" cy="13" r="6"/><path d="M12 7V3M9 4h6"/></svg>`,
    torch_post:    `<svg viewBox="0 0 24 24" fill="none" stroke="#e08942" stroke-width="1.8"><line x1="12" y1="21" x2="12" y2="9"/><path d="M12 3c1.5 2 3 3.5 3 5a3 3 0 1 1-6 0c0-1.5 1.5-3 3-5z" fill="#e07026"/></svg>`,
    sun:           `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`,
    cloud:         `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>`,
    rain:          `<svg viewBox="0 0 24 24" fill="none" stroke="#5da8cf" stroke-width="1.8"><path d="M17.5 17H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/><line x1="9" y1="19" x2="8" y2="22"/><line x1="14" y1="19" x2="13" y2="22"/></svg>`,
    snow:          `<svg viewBox="0 0 24 24" fill="none" stroke="#cce4f5" stroke-width="1.8"><line x1="12" y1="2" x2="12" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/><line x1="19.07" y1="4.93" x2="4.93" y2="19.07"/></svg>`
};

// Material-tinted medieval armory SVG generators (keeps icon art crisp & consistent)
const MAT_PAL = {
    flint:    { fill: '#6c7582', stroke: '#cbd5e1', trim: '#9c7448' },
    hide:     { fill: '#6b4423', stroke: '#c29568', trim: '#9c7448' },
    copper:   { fill: '#c86b35', stroke: '#f5a66c', trim: '#8a5c32' },
    bronze:   { fill: '#b0802e', stroke: '#f2cf7e', trim: '#7a5130' },
    obsidian: { fill: '#4c2882', stroke: '#c4b5fd', trim: '#d49642' },
    iron:     { fill: '#64748b', stroke: '#e2e8f0', trim: '#785230' },
    steel:    { fill: '#334155', stroke: '#93c5fd', trim: '#475569' }
};
for (const [m, p] of Object.entries(MAT_PAL)) {
    SVG_ICONS[`dagger_${m}`] = `<svg viewBox="0 0 24 24" fill="none" stroke="${p.stroke}" stroke-width="1.7" stroke-linecap="round"><polygon points="10,14 19,5 15,14" fill="${p.fill}"/><line x1="7" y1="17" x2="11" y2="13" stroke="${p.trim}" stroke-width="2.4"/><line x1="9" y1="12" x2="12" y2="15" stroke="${p.stroke}"/></svg>`;
    SVG_ICONS[`sword_${m}`] = `<svg viewBox="0 0 24 24" fill="none" stroke="${p.stroke}" stroke-width="1.7" stroke-linecap="round"><polygon points="9,15 19,4 20,5 12,17" fill="${p.fill}"/><line x1="6" y1="18" x2="10" y2="14" stroke="${p.trim}" stroke-width="2.5"/><line x1="8" y1="11" x2="13" y2="16" stroke="${p.stroke}" stroke-width="2"/></svg>`;
    SVG_ICONS[`battleaxe_${m}`] = `<svg viewBox="0 0 24 24" fill="none" stroke="${p.stroke}" stroke-width="1.7" stroke-linecap="round"><line x1="5" y1="19" x2="18" y2="6" stroke="${p.trim}" stroke-width="2.4"/><path d="M12 5c4-1 7 2 8 6l-5 2-3-3z" fill="${p.fill}"/><path d="M11 8l-3 3 2 3 3-3z" fill="${p.fill}"/></svg>`;
    SVG_ICONS[`mace_${m}`] = `<svg viewBox="0 0 24 24" fill="none" stroke="${p.stroke}" stroke-width="1.7" stroke-linecap="round"><line x1="5" y1="19" x2="14" y2="10" stroke="${p.trim}" stroke-width="2.4"/><polygon points="12,8 16,4 20,8 16,12" fill="${p.fill}"/><circle cx="16" cy="8" r="2" fill="${p.stroke}"/></svg>`;
    SVG_ICONS[`halberd_${m}`] = `<svg viewBox="0 0 24 24" fill="none" stroke="${p.stroke}" stroke-width="1.7" stroke-linecap="round"><line x1="4" y1="20" x2="17" y2="7" stroke="${p.trim}" stroke-width="2"/><polygon points="15,5 20,3 19,9" fill="${p.fill}"/><path d="M13 8c3-1 5 1 5 4l-4 1z" fill="${p.fill}"/></svg>`;
    SVG_ICONS[`crossbow_${m}`] = `<svg viewBox="0 0 24 24" fill="none" stroke="${p.stroke}" stroke-width="1.8" stroke-linecap="round"><line x1="5" y1="19" x2="18" y2="6" stroke="${p.trim}" stroke-width="2.4"/><path d="M9 5c5 1 9 5 10 10" stroke="${p.fill}" stroke-width="2.4"/><line x1="9" y1="5" x2="19" y2="15" stroke="#cbd5e1" stroke-width="1.2"/></svg>`;
    SVG_ICONS[`helmet_${m}`] = `<svg viewBox="0 0 24 24" fill="none" stroke="${p.stroke}" stroke-width="1.7"><path d="M5 13a7 7 0 0 1 14 0v5h-4v-3h-6v3H5v-5z" fill="${p.fill}"/><line x1="12" y1="6" x2="12" y2="14" stroke="${p.stroke}"/></svg>`;
    SVG_ICONS[`boots_${m}`] = `<svg viewBox="0 0 24 24" fill="none" stroke="${p.stroke}" stroke-width="1.7"><path d="M6 5h5v9l6 1v4H6V5z" fill="${p.fill}"/><line x1="6" y1="9" x2="11" y2="9" stroke="${p.trim}"/></svg>`;
}
SVG_ICONS.obsidian_armor = `<svg viewBox="0 0 24 24" fill="none" stroke="#c4b5fd" stroke-width="1.8"><path d="M6 4l4 2h4l4-2 2 5-3 2v9H7v-9L4 9l2-5z" fill="#4c2882"/><path d="M9 9h6v6H9z" stroke="#d49642" stroke-width="1.3"/></svg>`;
SVG_ICONS.steel_armor = `<svg viewBox="0 0 24 24" fill="none" stroke="#93c5fd" stroke-width="1.8"><path d="M6 4l4 2h4l4-2 2 5-3 2v9H7v-9L4 9l2-5z" fill="#334155"/><path d="M9 8h6v8H9z" stroke="#cbd5e1" stroke-width="1.4"/><line x1="12" y1="6" x2="12" y2="20" stroke="#93c5fd"/></svg>`;
SVG_ICONS.bronze_shield = `<svg viewBox="0 0 24 24" fill="none" stroke="#f2cf7e" stroke-width="1.8"><circle cx="12" cy="12" r="8" fill="#9c742b"/><circle cx="12" cy="12" r="2.6" fill="#f2cf7e"/></svg>`;
SVG_ICONS.obsidian_shield = `<svg viewBox="0 0 24 24" fill="none" stroke="#c4b5fd" stroke-width="1.8"><path d="M12 3l7 3v5c0 5-3.2 8.4-7 10-3.8-1.6-7-5-7-10V6l7-3z" fill="#4c2882"/><polygon points="12,7 15,12 12,17 9,12" fill="#d49642"/></svg>`;
SVG_ICONS.steel_shield = `<svg viewBox="0 0 24 24" fill="none" stroke="#93c5fd" stroke-width="1.8"><path d="M12 3l8 3v6c0 5-3.6 8.2-8 10-4.4-1.8-8-5-8-10V6l8-3z" fill="#334155"/><path d="M12 5v14M7 10h10" stroke="#93c5fd" stroke-width="1.8"/></svg>`;
SVG_ICONS.bolt = `<svg viewBox="0 0 24 24" fill="none" stroke="#93c5fd" stroke-width="1.8" stroke-linecap="round"><line x1="5" y1="19" x2="17" y2="7"/><polygon points="15,5 20,4 19,9" fill="#94a3b8"/><line x1="5" y1="16" x2="8" y2="19" stroke="#d49642"/></svg>`;
SVG_ICONS.runeforge = `<svg viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="1.8"><polygon points="6,20 8,10 16,10 18,20" fill="#334155"/><polygon points="12,3 16,8 12,11 8,8" fill="#38bdf8"/><line x1="9" y1="15" x2="15" y2="15" stroke="#fbbf24"/></svg>`;

// 27 Grounded, Desaturated Natural Biomes (LOCKED)
const BIOMES = {
    ABYSSAL_TRENCH:   { id: 'ABYSSAL_TRENCH',   name: 'Abyssal Vent Trench',       short: 'Abyssal Trench', color: 0x0c1b29, hex: '#0c1b29', walkable: false, liquid: true,  footstep: 'water'  },
    DEEP_OCEAN:       { id: 'DEEP_OCEAN',       name: 'Pelagic Open Ocean',        short: 'Pelagic Ocean',  color: 0x162f42, hex: '#162f42', walkable: false, liquid: true,  footstep: 'water'  },
    OCEAN:            { id: 'OCEAN',            name: 'Coastal Open Sea',          short: 'Open Sea',       color: 0x20475e, hex: '#20475e', walkable: false, liquid: true,  footstep: 'water'  },
    POLAR_SEA:        { id: 'POLAR_SEA',        name: 'Frozen Polar Sea',          short: 'Polar Sea',      color: 0x3a6c82, hex: '#3a6c82', walkable: false, liquid: true,  footstep: 'water'  },
    KELP_FOREST:      { id: 'KELP_FOREST',      name: 'Kelp Forest Shelf',         short: 'Kelp Forest',    color: 0x1f6a63, hex: '#1f6a63', walkable: false, liquid: true,  footstep: 'water'  },
    CORAL_REEF:       { id: 'CORAL_REEF',       name: 'Coral Reef Shallows',       short: 'Coral Reef',     color: 0x2ca6a4, hex: '#2ca6a4', walkable: true,  liquid: true,  footstep: 'water'  },
    SEAGRASS_MEADOW:  { id: 'SEAGRASS_MEADOW',  name: 'Seagrass Meadow',           short: 'Seagrass',       color: 0x358873, hex: '#358873', walkable: true,  liquid: true,  footstep: 'water'  },
    ISLAND_SHORE:     { id: 'ISLAND_SHORE',     name: 'Archipelago Island',        short: 'Island',         color: 0x998e72, hex: '#998e72', walkable: true,  liquid: false, footstep: 'gravel' },
    ALPINE_LAKE:      { id: 'ALPINE_LAKE',      name: 'Alpine Glacial Lake',       short: 'Alpine Lake',    color: 0x22536e, hex: '#22536e', walkable: false, liquid: true,  footstep: 'water'  },
    DEEP_WATER:       { id: 'DEEP_WATER',       name: 'Deep Freshwater Lake',      short: 'Deep Lake',      color: 0x24495e, hex: '#24495e', walkable: false, liquid: true,  footstep: 'water'  },
    RIVER:            { id: 'RIVER',            name: 'Winding Gravel River',      short: 'River',          color: 0x346d86, hex: '#346d86', walkable: true,  liquid: true,  footstep: 'water'  },
    LILY_POND:        { id: 'LILY_POND',        name: 'Meadow Lily Pond',          short: 'Lily Pond',      color: 0x38786d, hex: '#38786d', walkable: true,  liquid: true,  footstep: 'water'  },
    BAYOU_POOL:       { id: 'BAYOU_POOL',       name: 'Murky Bayou Pool',          short: 'Bayou Pool',     color: 0x2e4a38, hex: '#2e4a38', walkable: true,  liquid: true,  footstep: 'water'  },
    OASIS_POOL:       { id: 'OASIS_POOL',       name: 'Desert Oasis Pool',         short: 'Oasis Pool',     color: 0x269994, hex: '#269994', walkable: true,  liquid: true,  footstep: 'water'  },
    THERMAL_SPRING:   { id: 'THERMAL_SPRING',   name: 'Geothermal Hot Spring',     short: 'Hot Spring',     color: 0x369ca8, hex: '#369ca8', walkable: true,  liquid: true,  footstep: 'water'  },
    SHALLOW_WATER:    { id: 'SHALLOW_WATER',    name: 'Riverbank Shallows',        short: 'Shallows',       color: 0x3b6778, hex: '#3b6778', walkable: true,  liquid: true,  footstep: 'water'  },
    SAND:             { id: 'SAND',             name: 'Alluvial Gravel & Silt',    short: 'Coast',          color: 0xa3977c, hex: '#a3977c', walkable: true,  liquid: false, footstep: 'gravel' },
    CYPRESS_SWAMP:    { id: 'CYPRESS_SWAMP',    name: 'Murky Willow Swamp',        short: 'Swamp',          color: 0x364730, hex: '#364730', walkable: true,  liquid: false, footstep: 'mud'    },
    PEAT_BOG:         { id: 'PEAT_BOG',         name: 'Misty Peatland Bog',        short: 'Peat Bog',       color: 0x414d3c, hex: '#414d3c', walkable: true,  liquid: false, footstep: 'mud'    },
    SAND_DESERT:      { id: 'SAND_DESERT',      name: 'Sahara Erg Desert',         short: 'Sahara Desert',  color: 0xc9ab6e, hex: '#c9ab6e', walkable: true,  liquid: false, footstep: 'gravel' },
    SALT_FLATS:       { id: 'SALT_FLATS',       name: 'Alkali Salt Flats',         short: 'Salt Flats',     color: 0xc2beb2, hex: '#c2beb2', walkable: true,  liquid: false, footstep: 'gravel' },
    CANYON_MESA:      { id: 'CANYON_MESA',      name: 'Redrock Canyon & Terraces', short: 'Redrock Mesa',   color: 0x8f5b44, hex: '#8f5b44', walkable: true,  liquid: false, footstep: 'stone'  },
    SUNLIT_PLAINS:    { id: 'SUNLIT_PLAINS',    name: 'Expansive Grass Plains',    short: 'Grass Plains',   color: 0x67754e, hex: '#67754e', walkable: true,  liquid: false, footstep: 'grass'  },
    SAVANNA:          { id: 'SAVANNA',          name: 'Dry Acacia Savanna',        short: 'Acacia Savanna', color: 0x857b4e, hex: '#857b4e', walkable: true,  liquid: false, footstep: 'grass'  },
    MEADOW:           { id: 'MEADOW',           name: 'Sunlit Steppe Meadow',      short: 'Steppe Meadow',  color: 0x5b6e49, hex: '#5b6e49', walkable: true,  liquid: false, footstep: 'grass'  },
    HEATHER_MOOR:     { id: 'HEATHER_MOOR',     name: 'Wind-Swept Heather Moor',   short: 'Heather Moor',   color: 0x665863, hex: '#665863', walkable: true,  liquid: false, footstep: 'grass'  },
    SNOWY_TUNDRA:     { id: 'SNOWY_TUNDRA',     name: 'Frozen Arctic Tundra',      short: 'Arctic Tundra',  color: 0xbcc7cf, hex: '#bcc7cf', walkable: true,  liquid: false, footstep: 'snow'   },
    TROPICAL_JUNGLE:  { id: 'TROPICAL_JUNGLE',  name: 'Amazon Rainforest',         short: 'Amazon Jungle',  color: 0x28542e, hex: '#28542e', walkable: true,  liquid: false, footstep: 'grass'  },
    WOODLAND:         { id: 'WOODLAND',         name: 'Temperate Broadleaf Woods', short: 'Broadleaf Woods',color: 0x43593d, hex: '#43593d', walkable: true,  liquid: false, footstep: 'grass'  },
    AUTUMN_BIRCH:     { id: 'AUTUMN_BIRCH',     name: 'Golden Birch Highlands',    short: 'Birch Highlands',color: 0x78764c, hex: '#78764c', walkable: true,  liquid: false, footstep: 'grass'  },
    ANCIENT_GROVE:    { id: 'ANCIENT_GROVE',    name: 'Old-Growth Moss Grove',     short: 'Ancient Grove',  color: 0x354d3c, hex: '#354d3c', walkable: true,  liquid: false, footstep: 'grass'  },
    REDWOOD_FOREST:   { id: 'REDWOOD_FOREST',   name: 'Coastal Redwood Forest',    short: 'Redwood Forest', color: 0x3b4d32, hex: '#3b4d32', walkable: true,  liquid: false, footstep: 'grass'  },
    TAIGA:            { id: 'TAIGA',            name: 'Boreal Conifer Taiga',      short: 'Boreal Taiga',   color: 0x314537, hex: '#314537', walkable: true,  liquid: false, footstep: 'grass'  },
    ALPINE_MEADOW:    { id: 'ALPINE_MEADOW',    name: 'Alpine Flower Meadow',      short: 'Alpine Meadow',  color: 0x52694f, hex: '#52694f', walkable: true,  liquid: false, footstep: 'grass'  },
    MOUNTAINS:        { id: 'MOUNTAINS',        name: 'Rugged Mountains',          short: 'Mountains',      color: 0x5c6469, hex: '#5c6469', walkable: true,  liquid: false, footstep: 'stone'  },
    ALPINE:           { id: 'ALPINE',           name: 'Large Alpine Mountains',    short: 'Large Mountains',color: 0x6b7075, hex: '#6b7075', walkable: true,  liquid: false, footstep: 'stone'  },
    BASALT_SCREE:     { id: 'BASALT_SCREE',     name: 'Basalt Scree & Crags',      short: 'Basalt Crags',   color: 0x464a52, hex: '#464a52', walkable: true,  liquid: false, footstep: 'stone'  },
    VOLCANIC_CALDERA: { id: 'VOLCANIC_CALDERA', name: 'Ashen Volcanic Caldera',    short: 'Volcanic Peak',  color: 0x333036, hex: '#333036', walkable: true,  liquid: false, footstep: 'stone'  },
    SNOW_PEAK:        { id: 'SNOW_PEAK',        name: 'Glacial Summit',            short: 'Glacial Summit', color: 0xcfd8df, hex: '#cfd8df', walkable: true,  liquid: false, footstep: 'snow'   },
    GLACIAL_ICE_PEAKS:{ id: 'GLACIAL_ICE_PEAKS',name: 'Glacial Ice Spires',        short: 'Ice Spires',     color: 0x9cb8c9, hex: '#9cb8c9', walkable: true,  liquid: false, footstep: 'snow'   }
};

const SEASONS = [
    { name: 'Spring', cls: 'spring', baseTemp: 15, floraRate: 1.4, grassTint: new THREE.Color(0x5b6e49), leafTint: new THREE.Color(0x455c3c) },
    { name: 'Summer', cls: 'summer', baseTemp: 23, floraRate: 1.2, grassTint: new THREE.Color(0x636e44), leafTint: new THREE.Color(0x3f5436) },
    { name: 'Autumn', cls: 'autumn', baseTemp: 10, floraRate: 0.7, grassTint: new THREE.Color(0x7a6845), leafTint: new THREE.Color(0x8c5b34) },
    { name: 'Winter', cls: 'winter', baseTemp: -5, floraRate: 0.1, grassTint: new THREE.Color(0xc2ccd4), leafTint: new THREE.Color(0x6e7b85) }
];

const WEATHER_TYPES = {
    CLEAR:    { name: 'Clear Skies',      iconKey: 'sun',   tempMod: 2,  windBase: 7,  precip: 0, wetnessRate: -0.08, fogDensity: 0.0082 },
    OVERCAST: { name: 'Overcast Breeze',  iconKey: 'cloud', tempMod: -1, windBase: 14, precip: 0, wetnessRate: -0.04, fogDensity: 0.0115 },
    RAIN:     { name: 'Cold Downpour',    iconKey: 'rain',  tempMod: -4, windBase: 18, precip: 1, wetnessRate: 0.14,  fogDensity: 0.0155 },
    STORM:    { name: 'Gale Tempest',     iconKey: 'rain',  tempMod: -7, windBase: 28, precip: 2, wetnessRate: 0.24,  fogDensity: 0.0200 },
    SNOW:     { name: 'Heavy Snowfall',   iconKey: 'snow',  tempMod: -6, windBase: 16, precip: 3, wetnessRate: 0.06,  fogDensity: 0.0170 },
    BLIZZARD: { name: 'Whiteout Blizzard',iconKey: 'snow',  tempMod: -12,windBase: 34, precip: 4, wetnessRate: 0.12,  fogDensity: 0.0260 }
};

const ITEMS = {
    // Placeable Building & Workstation Blocks
    // v2.1 Wood Logs, Species Planks, Saplings & Stone Masonry Blocks
    oak_log:         { name: 'Oak Log',           iconKey: 'log',       category: 'block', placeBlock: 'OAK_LOG',          handColor: 0x4e3423, desc: 'Felled Oak timber. Hew into 4 Oak Planks (B) or place directly (R).' },
    pine_log:        { name: 'Pine Log',          iconKey: 'log',       category: 'block', placeBlock: 'PINE_LOG',         handColor: 0x3f281b, desc: 'Resinous boreal Pine log. Hew into 4 Pine Planks (B) or place (R).' },
    birch_log:       { name: 'Birch Log',         iconKey: 'log',       category: 'block', placeBlock: 'BIRCH_LOG',        handColor: 0xd9d4c9, desc: 'Pale golden Birch log. Hew into 4 Birch Planks (B) or place (R).' },
    ancient_log:     { name: 'Ancient Log',       iconKey: 'log',       category: 'block', placeBlock: 'ANCIENT_LOG',      handColor: 0x3b2316, desc: 'Dense old-growth hardwood. Hew into 4 Ancient Planks (B) or place (R).' },
    redwood_log:     { name: 'Redwood Log',       iconKey: 'log',       category: 'block', placeBlock: 'REDWOOD_LOG',      handColor: 0x6e3222, desc: 'Colossal reddish Coastal Redwood timber. Hew into 4 Redwood Planks or place.' },
    jungle_log:      { name: 'Jungle Log',        iconKey: 'log',       category: 'block', placeBlock: 'JUNGLE_LOG',       handColor: 0x594228, desc: 'Dense Amazonian rainforest hardwood. Hew into 4 Jungle Planks or place.' },
    swamp_log:       { name: 'Swamp Oak Log',     iconKey: 'log',       category: 'block', placeBlock: 'SWAMP_LOG',        handColor: 0x3f3b2c, desc: 'Moss-darkened swamp timber. Hew into 4 Swamp Planks or place.' },
    acacia_log:      { name: 'Acacia Log',        iconKey: 'log',       category: 'block', placeBlock: 'ACACIA_LOG',       handColor: 0x7a5c3d, desc: 'Warm sun-cured savanna acacia timber. Hew into 4 Acacia Planks or place.' },
    redwood_planks:  { name: 'Redwood Planks',    iconKey: 'planks',    category: 'block', placeBlock: 'REDWOOD_PLANKS',   handColor: 0x8a432e, desc: 'Rich crimson-tinted redwood building planks.' },
    jungle_planks:   { name: 'Jungle Planks',     iconKey: 'planks',    category: 'block', placeBlock: 'JUNGLE_PLANKS',    handColor: 0x916742, desc: 'Warm honey-brown rainforest hardwood planks.' },
    swamp_planks:    { name: 'Swamp Planks',      iconKey: 'planks',    category: 'block', placeBlock: 'SWAMP_PLANKS',     handColor: 0x5d5742, desc: 'Weathered moss-grey swamp timber planks.' },
    acacia_planks:   { name: 'Acacia Planks',     iconKey: 'planks',    category: 'block', placeBlock: 'ACACIA_PLANKS',    handColor: 0xb06d3c, desc: 'Amber-orange savanna acacia planks.' },
    redwood_sapling: { name: 'Redwood Sapling',   iconKey: 'sapling',   category: 'block', plantSapling: 'redwood_tree',      handColor: 0x265430, desc: 'Plant on soil to grow a towering Redwood.' },
    jungle_sapling:  { name: 'Jungle Sapling',    iconKey: 'sapling',   category: 'block', plantSapling: 'jungle_tree',       handColor: 0x2a7032, desc: 'Plant on soil to grow an Amazonian Canopy Tree.' },
    swamp_sapling:   { name: 'Swamp Sapling',     iconKey: 'sapling',   category: 'block', plantSapling: 'swamp_tree',        handColor: 0x3b5932, desc: 'Plant on soil to grow a Swamp Oak.' },
    acacia_sapling:  { name: 'Acacia Sapling',    iconKey: 'sapling',   category: 'block', plantSapling: 'acacia_tree',       handColor: 0x708538, desc: 'Plant on soil to grow a Savanna Acacia.' },
    pine_planks:     { name: 'Pine Planks',       iconKey: 'planks',    category: 'block', placeBlock: 'PINE_PLANKS',      handColor: 0x7d5836, desc: 'Warm dark-red conifer planks for cabins and roofs (R to place).' },
    birch_planks:    { name: 'Birch Planks',      iconKey: 'planks',    category: 'block', placeBlock: 'BIRCH_PLANKS',     handColor: 0xc9bc9b, desc: 'Bright cream-toned timber planks for lodges (R to place).' },
    ancient_planks:  { name: 'Ancient Planks',    iconKey: 'planks',    category: 'block', placeBlock: 'ANCIENT_PLANKS',   handColor: 0x5c402c, desc: 'Heavy aged hardwood planks for fortified beams (R to place).' },
    oak_sapling:     { name: 'Oak Sapling',       iconKey: 'sapling',   category: 'block', plantSapling: 'oak_tree',       handColor: 0x457a3c, desc: 'Press R on soil/grass to plant a new Oak Tree.' },
    pine_sapling:    { name: 'Pine Sapling',      iconKey: 'sapling',   category: 'block', plantSapling: 'pine_tree',      handColor: 0x265c3e, desc: 'Press R on soil/grass to plant a new Boreal Pine.' },
    birch_sapling:   { name: 'Birch Sapling',     iconKey: 'sapling',   category: 'block', plantSapling: 'birch_tree',     handColor: 0xd99b26, desc: 'Press R on soil/grass to plant a new Birch Tree.' },
    ancient_sapling: { name: 'Ancient Sapling',   iconKey: 'sapling',   category: 'block', plantSapling: 'ancient_tree',   handColor: 0x2b4536, desc: 'Press R on soil/grass to plant an Old-Growth Tree.' },
    mortar:          { name: 'Lime Mortar',       iconKey: 'mortar',    category: 'mat',   handColor: 0xa6a192,            desc: 'Binding mortar (Limestone or Dirt + Sand) required for Stone Ashlar & Brick masonry.' },
    stone_bricks:    { name: 'Stone Ashlar Bricks',iconKey:'bricks',    category: 'block', placeBlock: 'STONE_BRICKS',     handColor: 0x7a8087, desc: 'Mortar-bound dressed granite masonry for towers and keeps (R to place).' },
    mossy_bricks:    { name: 'Mossy Stone Bricks',iconKey: 'bricks',    category: 'block', placeBlock: 'MOSSY_BRICKS',     handColor: 0x5c7058, desc: 'Weathered overgrown temple & ruin masonry (R to place).' },
    limestone_bricks:{ name: 'Limestone Ashlar',  iconKey: 'bricks',    category: 'block', placeBlock: 'LIMESTONE_BRICKS', handColor: 0xa6a192, desc: 'Mortar-bound pale limestone ceremonial blocks (R to place).' },
    slate_bricks:    { name: 'Slate Shingle Block',iconKey:'bricks',    category: 'block', placeBlock: 'SLATE_BRICKS',     handColor: 0x444c57, desc: 'Clay-bound dark metamorphic slate roofing & walls (R to place).' },
    sandstone:       { name: 'Compressed Sandstone',iconKey:'sandstone',category: 'block', placeBlock: 'SANDSTONE',        handColor: 0x9c8865, desc: 'Compacted desert stone (R to place or dress with Mortar into Ashlar).' },
    sandstone_bricks:{ name: 'Sandstone Ashlar',  iconKey: 'sandstone', category: 'block', placeBlock: 'SANDSTONE_BRICKS', handColor: 0xb8a074, desc: 'Carved desert shrine sandstone bricks (R to place).' },
    basalt_bricks:   { name: 'Basalt Ashlar',     iconKey: 'bricks',    category: 'block', placeBlock: 'BASALT_BRICKS',    handColor: 0x363942, desc: 'Charcoal-cured volcanic basalt masonry (R to place).' },
    mudbricks:       { name: 'Sun-Dried Mudbrick',iconKey: 'bricks',    category: 'block', placeBlock: 'MUDBRICKS',        handColor: 0x7d654d, desc: 'Early-game fiber-reinforced earthen bricks (R to place).' },
    wooden_pan:      { name: 'Wooden Pan',        iconKey: 'wooden_pan',category: 'tool',  maxDurability: 35, isPan: true, handColor: 0x7d542d, desc: 'Hold/carry at river Sand or Gravel (E) to pan for Native Copper & Flint.' },
    stone:          { name: 'Stone Block',       iconKey: 'stone',          category: 'block', placeBlock: 'COBBLE',         handColor: 0x737a82, desc: 'Mined stone block. Select & press R to build walls, bridges, or furnaces.' },
    limestone:      { name: 'Limestone Block',   iconKey: 'limestone',      category: 'block', placeBlock: 'LIMESTONE',      handColor: 0x9c937e, desc: 'Sedimentary limestone from upper strata (R to place).' },
    slate:          { name: 'Slate Block',       iconKey: 'slate',          category: 'block', placeBlock: 'SLATE',          handColor: 0x3b4754, desc: 'Metamorphic dark slate from mid-depth strata (R to place).' },
    dirt:           { name: 'Earth Block',       iconKey: 'dirt',           category: 'block', placeBlock: 'DIRT',           handColor: 0x63503e, desc: 'Mined soil block. Select & press R to place stairs or terrain.' },
    sand:           { name: 'Sand Block',        iconKey: 'sand',           category: 'block', placeBlock: 'SAND',           handColor: 0xb59f76, desc: 'Mined sand block. Select & press R to place.' },
    gravel:         { name: 'Alluvial Gravel',   iconKey: 'gravel',         category: 'block', placeBlock: 'GRAVEL',         handColor: 0x787670, desc: 'Crunchy river & seabed gravel (R to place, or knap into Flint).' },
    kelp:           { name: 'Fresh Sea Kelp',    iconKey: 'kelp',           category: 'food',  hunger: 8, thirst: 10, hp: 2, handColor: 0x2d6a4f, desc: 'Crisp ocean kelp (+8 Satiety, +10 Hydration). Dry at a Campfire.' },
    dried_kelp:     { name: 'Roasted Kelp Strip',iconKey: 'dried_kelp',     category: 'food',  hunger: 20, hp: 4, handColor: 0x365314, desc: 'Light, non-spoiling campfire-dried kelp (+20 Satiety, +4 HP).' },
    coral_shard:    { name: 'Reef Coral Shard',  iconKey: 'coral_shard',    category: 'mat',   handColor: 0xfb7185, desc: 'Vibrant calcareous reef coral harvested from tropical shallows.' },
    sea_pearl:      { name: 'Iridescent Pearl',  iconKey: 'sea_pearl',      category: 'mat',   handColor: 0xe2e8f0, desc: 'Rare luminous pearl pried from a Giant Clam on the ocean floor.' },
    planks:         { name: 'Timber Planks',     iconKey: 'planks',         category: 'block', placeBlock: 'PLANKS',         handColor: 0x9c7448, desc: 'Sawn wood planks for shelters, floors, and Crafting Tables (R to place).' },
    workbench:      { name: 'Crafting Table',    iconKey: 'workbench',      category: 'block', placeBlock: 'CRAFTING_TABLE', handColor: 0xb3824c, desc: 'Place with R, then press E on it to open the Crafting Table menu.' },
    furnace:        { name: 'Stone Furnace',     iconKey: 'furnace',        category: 'block', placeBlock: 'FURNACE',        handColor: 0x5c626b, desc: 'Place with R, then press E on it to smelt Charcoal, Copper & Bronze Alloys.' },
    torch:          { name: 'Charcoal Torch',    iconKey: 'torch',          category: 'block', placeStructure: 'torch_post', handColor: 0xe07026, desc: 'Hold in hand to light pitch-black caves, or press R to plant on any block.' },

    // Vintage Story Ores, Nuggets & Metal Ingots
    copper_nugget:  { name: 'Native Copper',     iconKey: 'copper_nugget',  category: 'mat',   handColor: 0xc86b35, desc: 'Surface markers & shallow veins. Smelt 4 with Charcoal in a Stone Furnace (1084°C).' },
    tin_nugget:     { name: 'Cassiterite Tin',   iconKey: 'tin_nugget',     category: 'mat',   handColor: 0x94a3b8, desc: 'Mid-depth granite ore. Alloy with Copper in a Furnace to forge Tin Bronze.' },
    zinc_nugget:    { name: 'Sphalerite Zinc',   iconKey: 'zinc_nugget',    category: 'mat',   handColor: 0x64748b, desc: 'Metamorphic slate ore. Alloy with Copper & Bismuth for Bismuth Bronze.' },
    bismuth_nugget: { name: 'Bismuthinite',      iconKey: 'bismuth_nugget', category: 'mat',   handColor: 0x2dd4bf, desc: 'Iridescent limestone ore. Alloy with Copper & Zinc for Bismuth Bronze.' },
    silver_gold:    { name: 'Gold/Silver Electrum', iconKey: 'silver_gold', category: 'mat',   handColor: 0xeab308, desc: 'Rare deep igneous ore. Alloy with Copper for Black Bronze.' },
    iron_ore:       { name: 'Hematite Iron Ore', iconKey: 'iron_ore',       category: 'mat',   handColor: 0x8f3f24, desc: 'Deep strata ore (requires Bronze/Obsidian Pickaxe). Smelt in a Bloomery.' },
    copper_ingot:   { name: 'Copper Ingot',      iconKey: 'copper_ingot',   category: 'mat',   handColor: 0xc86b35, desc: 'Tier-2 cast copper ingot for Copper Pickaxes & Prospecting Picks.' },
    bronze_ingot:   { name: 'Bronze Ingot',      iconKey: 'bronze_ingot',   category: 'mat',   handColor: 0xb0802e, desc: 'Tier-3 crucible alloy ingot. Forges Bronze Anvil, Bronze Pickaxe & Spear.' },
    iron_bloom:     { name: 'Raw Iron Bloom',    iconKey: 'iron_bloom',     category: 'mat',   handColor: 0x71717a, desc: 'Spongy iron bloom from a Bloomery. Hammer on a Bronze Anvil into Iron Ingots.' },
    iron_ingot:     { name: 'Forged Iron Ingot', iconKey: 'iron_ingot',     category: 'mat',   handColor: 0x94a3b8, desc: 'Tier-4 hammered iron for Iron Pickaxes, Iron Spears & Steel Cementation.' },
    steel_ingot:    { name: 'Cementation Steel', iconKey: 'steel_ingot',    category: 'mat',   handColor: 0x334155, desc: 'Tier-5 carburized steel forged in a Bloomery with heavy Charcoal.' },
    crystal_shard:  { name: 'Geode Crystal',     iconKey: 'crystal',        category: 'mat',   handColor: 0x38bdf8, desc: 'Luminous subterranean quartz crystal from Crystal Geode caverns.' },
    glow_shroom:    { name: 'Bioluminescent Cap',iconKey: 'glow_shroom',    category: 'food',  hunger: 10, thirst: 6, hp: 4, handColor: 0x2dd4bf, desc: 'Glowing cave fungus (+10 Satiety, +6 Hydration).' },

    // Core Materials
    stick:          { name: 'Dry Branches',      iconKey: 'stick',          category: 'mat',   handColor: 0x8a5c32, desc: 'Timber for planks, charcoal, tools, torches, and campfires.' },
    charcoal:       { name: 'Charcoal',          iconKey: 'charcoal',       category: 'mat',   handColor: 0x262930, desc: 'High-heat metallurgical fuel smelted in a Stone Furnace from Dry Branches.' },
    coal:           { name: 'Mineral Coal',      iconKey: 'coal',           category: 'mat',   handColor: 0x1e293b, desc: 'Lignite & Bituminous coal mined from sedimentary strata. Long-burn furnace fuel.' },
    gem_uncut:      { name: 'Uncut Gemstone',    iconKey: 'gem_uncut',      category: 'mat',   handColor: 0x10b981, desc: 'Rare mineral crystal from quartz veins & river panning.' },
    support_beam:   { name: 'Support Beam',      iconKey: 'support_beam',   category: 'block', placeBlock: 'SUPPORT_BEAM', handColor: 0x7a5430, desc: 'Braces a 9×5×9 underground mine volume to prevent TFC-style cave-ins (R to place).' },
    mine_ladder:    { name: 'Mine Ladder',       iconKey: 'mine_ladder',    category: 'block', placeStructure: 'mine_ladder', handColor: 0x9c6d3e, desc: 'Climbable wooden shaft ladder (R to place on walls/shafts, W/Space to climb up, S/C to descend safely).' },
    roof_slope:     { name: 'Sloped Timber Roof',iconKey: 'roof_slope',     category: 'block', placeStructure: 'roof_slope',  handColor: 0x7c4f2a, desc: '45° pitched shingle roof (R to place) — encloses cabins for True Indoor Shelter.' },
    fence_gate:     { name: 'Timber Fence Gate', iconKey: 'fence_gate',     category: 'block', placeStructure: 'fence_gate',  handColor: 0x8b5e34, desc: 'Hinged wooden yard gate (R to place, E to swing open/closed).' },
    camp_bed:       { name: 'Wilderness Bed',    iconKey: 'camp_bed',       category: 'block', placeStructure: 'camp_bed',    handColor: 0x991b1b, desc: 'Straw & wool camp bed (R to place, E to sleep until dawn, heal +45 HP, and set your respawn point).' },
    wood_shield:    { name: 'Oak Buckler Shield',iconKey: 'wood_shield',    category: 'gear',  maxDurability: 70,  blockPct: 0.65, parryBonus: 0.00, handColor: 0x7c502b, desc: 'Equip in Off-Hand (X), then hold F to raise shield and block 65% of incoming damage + stagger foes.' },
    bronze_shield:  { name: 'Bronze Round Shield',iconKey:'bronze_shield', category: 'gear',  maxDurability: 120, blockPct: 0.75, parryBonus: 0.08, handColor: 0xb0802e, desc: 'Tier-3 riveted bronze round shield (75% block, +8% parry window). Equip in Off-Hand (X).' },
    obsidian_shield:{ name: 'Obsidian Ward Shield',iconKey:'obsidian_shield',category:'gear', maxDurability: 110, blockPct: 0.78, parryBonus: 0.10, thornsDmg: 6, handColor: 0x4c2882, desc: 'Volcanic-rimmed ward shield (78% block, reflects 6 damage on block). Equip in Off-Hand (X).' },
    iron_shield:    { name: 'Iron Heater Shield',iconKey: 'iron_shield',    category: 'gear',  maxDurability: 160, blockPct: 0.85, parryBonus: 0.05, handColor: 0x64748b, desc: 'Forged iron heater shield (X to equip, hold F to block 85% damage & stagger Ruin Sentinels).' },
    steel_shield:   { name: 'Steel Tower Shield',iconKey:'steel_shield',   category: 'gear',  maxDurability: 260, blockPct: 0.90, parryBonus: 0.14, handColor: 0x334155, desc: 'Masterwork steel tower shield (90% block, +14% parry window, massive stagger).' },
    blasting_bomb:  { name: 'Ore Blasting Bomb', iconKey: 'blasting_bomb',  category: 'tool',  placeStructure: 'blasting_bomb', handColor: 0x27272a, desc: 'Lit black-powder charge (R to place): detonates after 3s in a 3-block radius, dropping full graded ore nuggets.' },
    lead_nugget:    { name: 'Galena Lead',       iconKey: 'lead_nugget',    category: 'mat', handColor: 0x64748b, desc: 'Dense cubic galena lead ore ready for smelting.' },
    // v10.0 Vintage Story Stone Knapping, Clay Forming, Pottery, Metallurgy & Ecology Items
    red_clay:          { name: 'Red Clay',           iconKey: 'dirt',        category: 'mat',  handColor: 0x9e543c, weight: 0.45, desc: 'Malleable red clay. Press G to form bowls, crucibles, crocks, and molds.' },
    blue_clay:         { name: 'Blue Clay',          iconKey: 'dirt',        category: 'mat',  handColor: 0x627380, weight: 0.45, desc: 'Dense riverbank blue clay for pottery, molds, and clay bricks.' },
    fire_clay:         { name: 'Fire Clay',          iconKey: 'dirt',        category: 'mat',  handColor: 0x7d7668, weight: 0.50, desc: 'Heat-resistant clay required for Fireclay Bricks (Bloomery) and Refractory Bricks (Steel).' },
    dry_grass:         { name: 'Dry Grass',          iconKey: 'fiber',       category: 'mat',  handColor: 0xc2a96b, weight: 0.05, desc: 'Tinder layer for 1×1 Pit Kilns (10 required per kiln) and animal troughs.' },
    flint_axe_head:    { name: 'Flint Axe Head',     iconKey: 'axe',         category: 'mat',  handColor: 0x4b535e, weight: 0.40, desc: 'Knapped 10×10 flint axe blade. Bind with a stick.' },
    flint_knife_head:  { name: 'Flint Knife Blade',  iconKey: 'knife',       category: 'mat',  handColor: 0x4b535e, weight: 0.25, desc: 'Knapped razor flint blade for skinning and carving.' },
    flint_shovel_head: { name: 'Flint Shovel Head',  iconKey: 'shovel',      category: 'mat',  handColor: 0x4b535e, weight: 0.45, desc: 'Knapped digging blade for soil and clay deposits.' },
    flint_spear_head:  { name: 'Flint Spear Head',   iconKey: 'spear',       category: 'mat',  handColor: 0x4b535e, weight: 0.35, desc: 'Knapped hunting spear point.' },
    flint_hoe_head:    { name: 'Flint Hoe Head',     iconKey: 'hoe',         category: 'mat',  handColor: 0x4b535e, weight: 0.35, desc: 'Knapped tilling blade for N-P-K farmland.' },
    flint_arrowheads:  { name: 'Flint Arrowheads',   iconKey: 'arrow',       category: 'mat',  handColor: 0x4b535e, weight: 0.12, desc: 'Set of knapped flint arrowheads.' },
    raw_crucible:      { name: 'Raw Clay Crucible',  iconKey: 'mortar',      category: 'mat',  handColor: 0x9e543c, weight: 0.80, desc: 'Unfired crucible. Fire in a 1×1 Pit Kiln before smelting alloys.' },
    crucible:          { name: 'Fired Crucible',     iconKey: 'mortar',      category: 'tool', handColor: 0x6b3e2e, weight: 0.75, desc: 'Holds up to 512 ore nuggets for Tin, Bismuth, and Black Bronze casting.' },
    raw_ingot_mold:    { name: 'Raw Ingot Mold',     iconKey: 'bricks',      category: 'mat',  handColor: 0x9e543c, weight: 0.70, desc: 'Unfired clay ingot mold. Fire in a Pit Kiln.' },
    ingot_mold:        { name: 'Clay Ingot Mold',    iconKey: 'bricks',      category: 'tool', handColor: 0x6b3e2e, weight: 0.65, desc: 'Pour 100 units (20 nuggets) of molten copper or bronze to cast an ingot.' },
    raw_pick_mold:     { name: 'Raw Pickaxe Mold',   iconKey: 'pickaxe',     category: 'mat',  handColor: 0x9e543c, weight: 0.85, desc: 'Unfired pickaxe head mold. Fire in a Pit Kiln.' },
    pick_mold:         { name: 'Clay Pickaxe Mold',  iconKey: 'pickaxe',     category: 'tool', handColor: 0x6b3e2e, weight: 0.80, desc: 'Cast a copper or bronze pickaxe head directly from a hot crucible.' },
    raw_crock:         { name: 'Raw Storage Crock',  iconKey: 'mortar',      category: 'mat',  handColor: 0x9e543c, weight: 0.75, desc: 'Unfired meal crock. Fire in a Pit Kiln.' },
    crock:             { name: 'Clay Meal Crock',    iconKey: 'mortar',      category: 'tool', handColor: 0x6b3e2e, weight: 0.70, desc: 'Holds 4 servings; seal with fat or beeswax for 0.1× cellar spoilage.' },
    sealed_crock:      { name: 'Sealed Meal Crock',  iconKey: 'mortar',      category: 'food', hunger: 45, thirst: 10, nutrition: { protein: 25, veg: 20, grain: 20 }, handColor: 0xd4a373, weight: 1.10, desc: 'Wax-sealed 4-serving stew crock (0.1× spoilage rate).' },
    raw_vessel:        { name: 'Raw Storage Vessel', iconKey: 'mortar',      category: 'mat',  handColor: 0x9e543c, weight: 1.40, desc: 'Unfired 12-slot cellar vessel. Fire in a Pit Kiln.' },
    storage_vessel:    { name: 'Storage Vessel',     iconKey: 'mortar',      category: 'structure', handColor: 0x6b3e2e, weight: 1.30, desc: 'Cellar food vessel: 0.75× veggie & 0.50× grain spoilage.' },
    raw_cooking_pot:   { name: 'Raw Cooking Pot',    iconKey: 'mortar',      category: 'mat',  handColor: 0x9e543c, weight: 0.85, desc: 'Unfired 4-slot cooking pot. Fire in a Pit Kiln.' },
    cooking_pot:       { name: 'Clay Cooking Pot',   iconKey: 'mortar',      category: 'tool', handColor: 0x5c3629, weight: 0.80, desc: 'Cook multi-ingredient stews & porridges (+50% satiety, nutrition delay).' },
    raw_fireclay_brick:{ name: 'Raw Fireclay Brick', iconKey: 'bricks',      category: 'mat',  handColor: 0x7d7668, weight: 0.90, desc: 'Formed from Fire Clay. Fire in a Pit Kiln for Bloomeries.' },
    fireclay_brick:    { name: 'Fireclay Brick',     iconKey: 'bricks',      category: 'mat',  handColor: 0xa6947c, weight: 0.85, desc: '12 Fireclay Bricks build an Iron Bloomery (20 ore + 1 charcoal = 1 bloom).' },
    refractory_brick:  { name: 'Refractory Brick',   iconKey: 'bricks',      category: 'block', placeBlock: 'REFRACTORY_BRICK', handColor: 0xc2b299, weight: 1.30, desc: 'Tiered heat-resistant brick for 5×5×6 Cementation Steel Furnaces.' },
    blister_steel:     { name: 'Blister Steel',      iconKey: 'iron_ingot',  category: 'mat',  handColor: 0x52525b, weight: 1.85, desc: 'Carburized steel from a 160h Cementation Coffin. Refine at ≥801°C on an Iron Anvil.' },
    tin_bronze_ingot:  { name: 'Tin Bronze Ingot',   iconKey: 'bronze_ingot',category: 'mat',  handColor: 0xc98a4b, weight: 1.60, desc: '88–92% Copper + 8–12% Tin alloy (melts at 950°C).' },
    bismuth_bronze_ingot:{ name: 'Bismuth Bronze Ingot', iconKey: 'bronze_ingot', category: 'mat', handColor: 0x6c8c6e, weight: 1.60, desc: '50–70% Cu + 20–30% Zn + 10–20% Bi alloy (melts at 850°C).' },
    black_bronze_ingot:{ name: 'Black Bronze Ingot', iconKey: 'bronze_ingot',category: 'mat',  handColor: 0x453a4a, weight: 1.70, desc: '68–84% Cu + 8–16% Au + 8–16% Ag alloy (melts at 1020°C).' },
    rot:               { name: 'Rot',                iconKey: 'dirt',        category: 'mat',  handColor: 0x3f3328, weight: 0.20, desc: 'Spoiled organic matter. Seal 64 Rot in a barrel for Compost.' },
    compost:           { name: 'Compost',            iconKey: 'dirt',        category: 'mat',  handColor: 0x3b2c1e, weight: 0.50, desc: 'Rich N-P-K fertilizer (+40% N, +8% P, +8% K) and Terra Preta base.' },
    potash:            { name: 'Potash',             iconKey: 'mortar',      category: 'mat',  handColor: 0xcbd5e1, weight: 0.30, desc: 'Permanently raises farmland max K fertility by +15% (+60% K).' },
    beeswax:           { name: 'Beeswax',            iconKey: 'mortar',      category: 'mat',  handColor: 0xeab308, weight: 0.15, desc: 'Pressed from honeycomb. Seals food crocks to 0.1× spoilage.' },
    honeycomb:         { name: 'Honeycomb',          iconKey: 'berries',     category: 'food', hunger: 14, thirst: 4, nutrition: { fruit: 18 }, handColor: 0xf59e0b, weight: 0.25, desc: 'Harvested from skeps. Squeeze for 0.2L Honey + 1 Beeswax.' },
    milk_bucket:       { name: 'Bucket of Milk',     iconKey: 'waterskin',   category: 'food', hunger: 16, thirst: 28, nutrition: { dairy: 40 }, handColor: 0xf8fafc, weight: 1.50, desc: 'Milked from Gen 1+ ewes or goats (+Dairy nutrition).' },
    glass_block:       { name: 'Greenhouse Glass',   iconKey: 'stone',       category: 'block', placeBlock: 'GLASS_BLOCK', handColor: 0xd9f2f7, weight: 0.80, desc: 'Enclose ≥50% roof skylight for a +5°C Greenhouse.' },
    wooden_barrel:     { name: 'Wooden Barrel',      iconKey: 'planks',      category: 'structure', handColor: 0x7c5432, weight: 4.50, desc: 'In-world 50L soaking barrel (R to place). Make Limewater, Tannin, Leather & Compost.' },
    lime:              { name: 'Powdered Lime',      iconKey: 'mortar',      category: 'mat',  handColor: 0xe5e7eb, weight: 0.20, desc: 'Ground from Limestone in a Stone Quern. Mix into Barrel Water for Limewater.' },
    soaked_hide:       { name: 'Lime-Soaked Hide',   iconKey: 'pelt',        category: 'mat',  handColor: 0xd6cab8, weight: 0.90, desc: 'Hide soaked 20h in Limewater. Scrape with a Blade/Axe to remove hair.' },
    scraped_hide:      { name: 'Scraped Hide',       iconKey: 'pelt',        category: 'mat',  handColor: 0xe7dfd1, weight: 0.80, desc: 'Clean scraped hide. Seal in Weak Tannin (72h) inside a Wooden Barrel.' },
    prepared_hide:     { name: 'Prepared Hide',      iconKey: 'pelt',        category: 'mat',  handColor: 0xa06438, weight: 0.80, desc: 'Weak-tanned hide. Seal in Strong Tannin (108h) for Tanned Leather.' },
    leather:           { name: 'Tanned Leather',     iconKey: 'pelt',        category: 'mat',  handColor: 0x5c2f14, weight: 0.65, desc: 'Supple barrel-tanned leather for patching winter gear (+65%) & heavy craft.' },
    animal_fat:        { name: 'Animal Fat',         iconKey: 'mortar',      category: 'food', hunger: 10, nutrition: { protein: 12 }, handColor: 0xf3e5ab, weight: 0.25, desc: 'Harvested from carcasses. Seals filled Clay Crocks (0.1× rot) & greases Windmills.' },
    clay_bowl:         { name: 'Clay Bowl',          iconKey: 'clay_crock',  category: 'tool', handColor: 0x9a5c3c, weight: 0.30, desc: 'Scoop hot meal portions from an in-world Cooking Pot or Clay Crock (E).' },
    clay_oven:         { name: 'Domed Clay Oven',    iconKey: 'stone',       category: 'structure', handColor: 0xa86c48, weight: 6.50, desc: 'In-world baking oven (R to place). Preheat with Firewood, then bake Bread & Pies.' },
    grain:             { name: 'Wild Grain',         iconKey: 'berries',     category: 'food', hunger: 8, nutrition: { grain: 14 }, handColor: 0xd4a957, weight: 0.15, desc: 'Harvested from farms. Simmer in a Cooking Pot or grind in a Quern into Flour.' },
    flour:             { name: 'Milled Flour',       iconKey: 'mortar',      category: 'mat',  handColor: 0xf3e8c8, weight: 0.15, desc: 'Ground from Grain in a Stone Quern. Mix into Bread Dough.' },
    dough:             { name: 'Bread Dough',        iconKey: 'mortar',      category: 'mat',  handColor: 0xe8dec3, weight: 0.35, desc: 'Raw dough. Slide into a preheated Clay Oven (160°C+) for Bread or Pies.' },
    bread_loaf:        { name: 'Baked Bread Loaf',   iconKey: 'cooked_meat', category: 'food', hunger: 42, hp: 6, nutrition: { grain: 48 }, handColor: 0xc27a34, weight: 0.40, desc: 'Crusty oven-baked loaf (+Grain nutrition, 5× raw grain value).' },
    meat_pie:          { name: 'Hearty Meat Pie',    iconKey: 'cooked_meat', category: 'food', hunger: 58, hp: 14, nutrition: { grain: 35, protein: 42 }, handColor: 0xb4622a, weight: 0.55, desc: 'Oven-baked meat pie (+Grain & Protein, long shelf life).' },
    berry_pie:         { name: 'Wild Berry Pie',     iconKey: 'berries',     category: 'food', hunger: 50, hp: 12, nutrition: { grain: 35, fruit: 40 }, handColor: 0x8f2d4c, weight: 0.50, desc: 'Oven-baked berry pie (+Grain & Fruit).' },
    hot_meal_bowl:     { name: 'Hearty Meal Bowl',   iconKey: 'clay_crock',  category: 'food', hunger: 54, hp: 12, nutrition: { protein: 32, veg: 24, grain: 20 }, handColor: 0x9c4221, weight: 0.55, desc: 'Cooked pot meal (+50% satiety + 60s Hunger Pause; returns Clay Bowl).' },
    filled_crock:      { name: 'Filled Clay Crock',  iconKey: 'clay_crock',  category: 'structure', handColor: 0x8c3b23, weight: 1.60, desc: '4 portions of cooked meal (R to place in cellar, seal with Fat/Beeswax).' },
    windmill_rotor:    { name: 'Windmill Rotor',     iconKey: 'planks',      category: 'structure', handColor: 0xe8dec8, weight: 6.00, desc: '4-Sail Windmill (R to place). Auto-powers Querns & Helve Hammers within 12m.' },
    helve_hammer:      { name: 'Helve Hammer',       iconKey: 'anvil',       category: 'structure', handColor: 0x634024, weight: 7.00, desc: 'Wind-powered forging hammer (R to place near Windmill). Auto-forges Iron Blooms.' },
    chisel:            { name: 'Iron Chisel',        iconKey: 'knife',       category: 'tool', maxDurability: 180, handColor: 0x94a3b8, weight: 0.90, desc: 'Press G to sculpt 16×16×16 micro-blocks (multi-material supported).' },

    quern:             { name: 'Stone Quern',        iconKey: 'stone',       category: 'structure', handColor: 0x737a82, weight: 5.00, desc: 'Grinds grain, bone, lime, and salt (manual or ≥25% wind power).' },
    pulverizer:        { name: 'Ore Pulverizer',     iconKey: 'anvil',       category: 'structure', handColor: 0x57534e, weight: 6.50, desc: 'Wind-powered crusher for quartz, bauxite, olivine, and ilmenite.' },
    lead_ingot:     { name: 'Lead Ingot',        iconKey: 'iron_ingot',     category: 'mat', handColor: 0x64748b, desc: 'Smelted heavy lead bar for weights and fittings.' },
    rock_salt:      { name: 'Rock Salt',         iconKey: 'rock_salt',      category: 'mat', handColor: 0xfce7f3, desc: 'Crystalline halite salt — combine with Raw Meat to craft non-spoiling Salted Meat.' },
    salted_meat:    { name: 'Salted Meat',       iconKey: 'salted_meat',    category: 'food',  hunger: 46, hp: 10, handColor: 0x991b1b, desc: 'Salt-cured jerky that never spoils in your satchel (+46 Hunger, +10 HP).' },
    sulfur:         { name: 'Brimstone Sulfur',  iconKey: 'sulfur',         category: 'mat', handColor: 0xeab308, desc: 'Volcanic yellow sulfur — key ingredient for Ore Blasting Bombs.' },
    saltpeter:      { name: 'Saltpeter',         iconKey: 'saltpeter',      category: 'mat', handColor: 0xd6d3d1, desc: 'Cave-wall nitrate mineral — combine with Sulfur and Charcoal to craft Blasting Bombs.' },
    gold_nugget:    { name: 'Native Gold',       iconKey: 'gold_nugget',    category: 'mat', handColor: 0xeab308, desc: 'Pure gleaming gold ore mined from deep veins.' },
    silver_nugget:  { name: 'Native Silver',     iconKey: 'silver_nugget',  category: 'mat', handColor: 0xcbd5e1, desc: 'Lustrous sterling silver ore from deep granite seams.' },
    gold_ingot:     { name: 'Gold Ingot',        iconKey: 'bronze_ingot',   category: 'mat', handColor: 0xfbbf24, desc: 'Refined pure gold bar.' },
    silver_ingot:   { name: 'Silver Ingot',      iconKey: 'iron_ingot',     category: 'mat', handColor: 0xe2e8f0, desc: 'Refined pure silver bar.' },
    flint:          { name: 'Knapped Flint',     iconKey: 'flint',          category: 'mat',   handColor: 0x6c7582, desc: 'Fractured stone for Tier-1 hatchets, pickaxes, spears, and arrowheads.' },
    obsidian:       { name: 'Obsidian Shard',    iconKey: 'obsidian',       category: 'mat',   handColor: 0x4c2882, desc: 'Volcanic glass from Basalt & Caldera strata for sharp weapons & picks.' },
    fiber:          { name: 'Plant Fiber',       iconKey: 'fiber',          category: 'mat',   handColor: 0x6b8c4a, desc: 'Twisted reeds and grass for bowstrings, cordage, and bandages.' },
    herb:           { name: 'Yarrow Herb',       iconKey: 'herb',           category: 'mat',   handColor: 0x528f5e, desc: 'Medicinal herb used in Herbal Poultices to heal & stop bleeding.' },
    pelt:           { name: 'Thick Animal Hide', iconKey: 'pelt',           category: 'mat',   handColor: 0x786c5e, desc: 'Insulating fur pelt for cloaks and waterskins.' },

    // Food, Drink & Medicine
    berries:        { name: 'Wild Berries',      iconKey: 'berries',        category: 'food',  hunger: 14, thirst: 8,  hp: 2,  handColor: 0xb8384c, desc: 'Foraged forest berries (+14 Satiety, +8 Hydration).' },
    raw_meat:       { name: 'Raw Venison',       iconKey: 'raw_meat',       category: 'food',  hunger: 18, thirst: 0,  hp: -6, handColor: 0x9c2d28, desc: 'Perishable! Spoils over time — roast at a Campfire or Furnace quickly.' },
    spoiled_meat:   { name: 'Spoiled Meat',      iconKey: 'spoiled_meat',   category: 'food',  hunger: 6,  thirst: -6, hp: -14,handColor: 0x4d5e2b, desc: 'Rotted raw meat. Eating causes severe sickness (-14 Vitality).' },
    cooked_meat:    { name: 'Roasted Venison',   iconKey: 'cooked_meat',    category: 'food',  hunger: 48, thirst: 4,  hp: 14, handColor: 0x783f18, desc: 'Hearty preserved roasted meat (+48 Satiety, +14 Vitality).' },
    fish:           { name: 'Raw River Trout',   iconKey: 'fish',           category: 'food',  hunger: 20, thirst: 4,  hp: 2,  handColor: 0x4b7a96, desc: 'Fresh trout; smoke at a Campfire or Furnace for extra nutrition.' },
    cooked_fish:    { name: 'Smoked Trout',      iconKey: 'cooked_fish',    category: 'food',  hunger: 42, thirst: 6,  hp: 16, handColor: 0x8f5b28, desc: 'Fire-smoked river trout (+42 Satiety, +16 Vitality).' },
    waterskin:      { name: 'Birch Waterskin',   iconKey: 'waterskin',      category: 'drink', hunger: 0,  thirst: 45, hp: 2,  handColor: 0x2d6485, desc: 'Refillable 3-use water flask (+45 Hydration; refill at rivers).' },
    poultice:       { name: 'Herbal Poultice',   iconKey: 'poultice',       category: 'med',   hunger: 0,  thirst: 0,  hp: 45, curesBleed: true, handColor: 0x3b7a4c, desc: 'Yarrow bandage: restores +45 Vitality and immediately stops Bleeding.' },

    // Tools, Weapons & Gear (with Vintage Story Tier & Hardcore Durability)
    pickaxe:        { name: 'Flint Pickaxe',     iconKey: 'pickaxe',        category: 'tool',  tier: 1, maxDurability: 28,  desc: 'Tier-1 brittle flint pickaxe. Mines stone & surface Copper (28 uses).' },
    prospect_pick:  { name: 'Prospecting Pick',  iconKey: 'prospect_pick',  category: 'tool',  tier: 2, maxDurability: 110, isProspector: true, desc: 'Vintage Story 2-mode Propick: Density Search (‰) & 6m Node Search. Press P or Right-Click to switch modes.' },
    mining_hammer:  { name: 'Mining Hammer',     iconKey: 'mining_hammer',  category: 'tool',  tier: 2, maxDurability: 180, isHammer: true, desc: 'Tier-2 TFC-style crushing hammer: +1 bonus ore nugget per vein block & fast stone breaking.' },
    copper_pick:    { name: 'Copper Pickaxe',    iconKey: 'copper_pick',    category: 'tool',  tier: 2, maxDurability: 115, desc: 'Tier-2 cast copper pickaxe. Mines Copper, Tin, Zinc, Bismuth & Gold veins.' },
    obsidian_pick:  { name: 'Obsidian Pickaxe',  iconKey: 'obsidian_pick',  category: 'tool',  tier: 3, maxDurability: 150, desc: 'Tier-3 volcanic pickaxe. Mines Iron Ore & doubles Obsidian yield.' },
    bronze_pick:    { name: 'Bronze Pickaxe',    iconKey: 'bronze_pick',    category: 'tool',  tier: 3, maxDurability: 190, desc: 'Tier-3 alloy pickaxe forged on an Anvil. Mines deep Iron Ore veins.' },
    iron_pick:      { name: 'Iron Pickaxe',      iconKey: 'iron_pick',      category: 'tool',  tier: 4, maxDurability: 300, desc: 'Tier-4 hammered iron pickaxe. High durability & rapid excavation.' },
    steel_pick:     { name: 'Steel Pickaxe',     iconKey: 'steel_pick',     category: 'tool',  tier: 5, maxDurability: 480, desc: 'Tier-5 masterwork steel pickaxe. Cleaves any rock stratum effortlessly.' },
    knife:          { name: 'Flint Knife',       iconKey: 'knife',          category: 'tool',  weaponClass: 'dagger', tier: 1, damage: 14, reach: 2.2, cooldown: 0.24, maxDurability: 30, desc: 'Knapped flint blade (30 uses) for scraping hides in barrels & cutting reeds.' },
    axe:            { name: 'Flint Hatchet',     iconKey: 'axe',            category: 'tool',  weaponClass: 'axe', tier: 1, logsPerSwing: 1, damage: 20, reach: 2.5, cooldown: 0.32, maxDurability: 18,  desc: 'Brittle Tier-1 flint axe (18 uses, 1 log/swing). Breaks partway through giant trees.' },
    copper_axe:     { name: 'Copper Axe',        iconKey: 'axe',            category: 'tool',  weaponClass: 'axe', tier: 2, logsPerSwing: 2, damage: 26, reach: 2.6, cooldown: 0.30, maxDurability: 55,  desc: 'Tier-2 cast copper axe (55 uses, 2 logs/swing).' },
    bronze_axe:     { name: 'Bronze Axe',        iconKey: 'axe',            category: 'tool',  weaponClass: 'axe', tier: 3, logsPerSwing: 3, damage: 32, reach: 2.6, cooldown: 0.28, maxDurability: 95,  desc: 'Tier-3 alloy axe (95 uses, 3 logs/swing).' },
    iron_axe:       { name: 'Iron Axe',          iconKey: 'axe',            category: 'tool',  weaponClass: 'axe', tier: 4, logsPerSwing: 4, damage: 38, reach: 2.7, cooldown: 0.27, maxDurability: 180, desc: 'Tier-4 forged iron axe (180 uses, 4 logs/swing).' },
    steel_axe:      { name: 'Steel Axe',         iconKey: 'axe',            category: 'tool',  weaponClass: 'axe', tier: 5, logsPerSwing: 6, damage: 46, reach: 2.8, cooldown: 0.25, maxDurability: 320, desc: 'Tier-5 masterwork steel axe (320 uses, 6 logs/swing).' },
    spear:          { name: 'Hunting Spear',     iconKey: 'spear',          category: 'tool',  weaponClass: 'spear', tier: 1, damage: 26, reach: 3.3, cooldown: 0.34, knockback: 0.65, maxDurability: 55,  desc: 'Tier-1 thrusting spear (26 dmg, 3.3m reach); spears river trout.' },
    bronze_spear:   { name: 'Bronze Spear',      iconKey: 'bronze_spear',   category: 'tool',  weaponClass: 'spear', tier: 3, damage: 36, reach: 3.35, cooldown: 0.33, knockback: 0.75, maxDurability: 150, desc: 'Tier-3 bronze-tipped hunting spear (36 dmg, 150 uses).' },
    obsidian_spear: { name: 'Obsidian Spear',    iconKey: 'obsidian_spear', category: 'tool',  weaponClass: 'spear', tier: 3, damage: 38, reach: 3.35, cooldown: 0.33, knockback: 0.95, innateBleed: 0.30, maxDurability: 115, desc: 'Tier-3 volcanic-glass spear (38 dmg, bleed & high knockback).' },
    iron_spear:     { name: 'Iron Spear',        iconKey: 'iron_spear',     category: 'tool',  weaponClass: 'spear', tier: 4, damage: 44, reach: 3.4, cooldown: 0.32, knockback: 0.85, maxDurability: 230, desc: 'Tier-4 forged iron spear (44 dmg, lethal against apex predators).' },
    steel_spear:    { name: 'Steel Spear',       iconKey: 'steel_spear',    category: 'tool',  weaponClass: 'spear', tier: 5, damage: 52, reach: 3.45, cooldown: 0.31, knockback: 0.95, maxDurability: 360, desc: 'Tier-5 cementation steel spear (52 dmg, masterwork durability).' },
    bow:            { name: 'Ash Hunting Bow',   iconKey: 'bow',            category: 'tool',  weaponClass: 'bow', tier: 1, maxDurability: 75,  desc: 'Hold Right-Click to draw & loose arrows. Stealth shots deal 1.85×.' },
    recurve_bow:    { name: 'Recurve Warbow',    iconKey: 'recurve_bow',    category: 'tool',  weaponClass: 'bow', tier: 3, maxDurability: 170, desc: 'High-velocity warbow (+35% arrow speed & damage).' },
    arrow:          { name: 'Flint Arrows',      iconKey: 'arrow',          category: 'ammo',  handColor: 0xb8844c, desc: 'Ammunition for Hunting & Recurve Bows.' },
    bolt:           { name: 'Crossbow Bolts',    iconKey: 'bolt',           category: 'ammo',  handColor: 0x64748b, desc: 'Heavy iron-tipped bolts for Medieval Crossbows (high armor-pierce).' },
    cloak:          { name: 'Wolf-Pelt Cloak',   iconKey: 'cloak',          category: 'gear',  handColor: 0x47423d, desc: 'Essential thermal insulation against alpine windchill & winter blizzards.' },
    // === v7.0 / v10.0 EQUIPPABLE ARMOR SETS (Helmet / Chest / Boots) ===
    hide_armor:     { name: 'Hide Brigandine',   iconKey: 'hide_armor',     category: 'gear',  armorSlot: 'chest', armorSet: 'hide',     armorPct: 0.18, warmthBonus: 6, maxDurability: 110, handColor: 0x6b4423, desc: 'Reinforced hide armor (-18% dmg, +6°C warmth). Equip in Inventory (I).' },
    copper_armor:   { name: 'Copper Scale Mail', iconKey: 'copper_armor',   category: 'gear',  armorSlot: 'chest', armorSet: 'copper',   armorPct: 0.28, warmthBonus: 3, maxDurability: 150, handColor: 0xb86438, desc: 'Riveted copper lamellar cuirass (-28% dmg, +3°C warmth). Equip in Inventory (I).' },
    bronze_armor:   { name: 'Bronze Lamellar',   iconKey: 'bronze_armor',   category: 'gear',  armorSlot: 'chest', armorSet: 'bronze',   armorPct: 0.38, warmthBonus: 2, maxDurability: 210, handColor: 0xc99642, desc: 'Hardened bronze ranger armor (-38% dmg, +2°C warmth). Equip in Inventory (I).' },
    obsidian_armor: { name: 'Obsidian Scale',    iconKey: 'obsidian_armor', category: 'gear',  armorSlot: 'chest', armorSet: 'obsidian', armorPct: 0.42, warmthBonus: 2, critBonus: 0.10, thornsDmg: 4, maxDurability: 175, handColor: 0x4c2882, desc: 'Volcanic-glass scale cuirass (-42% dmg, +10% crit, 4 thorns). Equip in Inventory (I).' },
    iron_armor:     { name: 'Forged Iron Plate', iconKey: 'iron_armor',     category: 'gear',  armorSlot: 'chest', armorSet: 'iron',     armorPct: 0.50, warmthBonus: 1, maxDurability: 290, handColor: 0x5c6876, desc: 'Heavy forged iron breastplate & pauldrons (-50% dmg). Equip in Inventory (I).' },
    steel_armor:    { name: 'Steel Knight Plate',iconKey: 'steel_armor',    category: 'gear',  armorSlot: 'chest', armorSet: 'steel',    armorPct: 0.58, warmthBonus: 2, maxDurability: 440, handColor: 0x334155, desc: 'Masterwork cementation steel cuirass (-58% dmg, elite protection). Equip in Inventory (I).' },
    // === v7.0 COOKING BUFFS, WATER PURIFICATION & PRESERVATION ===
    hearty_stew:    { name: 'Hearty Hunter Stew',iconKey: 'hearty_stew',    category: 'food',  hunger: 65, thirst: 22, hp: 28, buff: 'vigor', handColor: 0x8f4c24, desc: 'Rich venison & berry stew (+65 Satiety, +22 Hydration, +28 HP, 3m Cold Immunity & Fast Stamina).' },
    yarrow_tea:     { name: 'Yarrow Herbal Tea', iconKey: 'yarrow_tea',     category: 'drink', hunger: 4,  thirst: 42, hp: 18, curesSickness: true, buff: 'calm', handColor: 0x2d6e54, desc: 'Boiled yarrow infusion (+42 Hydration, cures Water Sickness & Infection, 3m Deep Breath).' },
    boiled_water:   { name: 'Boiled Water Flask',iconKey: 'boiled_water',   category: 'drink', hunger: 0,  thirst: 52, hp: 4,  purified: true, handColor: 0x38bdf8, desc: 'Fire-purified drinking water (+52 Hydration, 0% dysentery risk).' },
    salted_jerky:   { name: 'Salt-Cured Jerky',  iconKey: 'salted_jerky',   category: 'food',  hunger: 48, thirst: -4, hp: 10, nonSpoiling: true, handColor: 0x6e2c1c, desc: 'Halite-cured expedition meat (+48 Satiety, never spoils — ideal for winter & deep caves).' },
    // === v7.0 HARDCORE MEDICAL, DURABILITY, SMELTING & FIRE GEAR ===
    timber_splint:  { name: 'Timber & Fiber Splint', iconKey: 'timber_splint', category: 'med', hp: 15, curesFracture: true, handColor: 0x8a5b32, desc: 'Braces sprained or fractured legs from high falls, restoring full sprint & movement speed.' },
    whetstone:      { name: 'Fine Whetstone',    iconKey: 'whetstone',      category: 'tool',  handColor: 0x64748b, desc: 'Use from hotbar/inventory to sharpen & restore 100% durability on all dull tools & weapons in your satchel.' },
    firestarter:    { name: 'Bow-Drill Firestarter', iconKey: 'fire_striker', category: 'tool', maxDurability: 8, handColor: 0x8a5c32, weight: 0.35, desc: 'Primitive Vintage Story firestarter (8 uses). Ignites Firepits & Pit Kilns (E).' },
    peat:           { name: 'Peat Brick',            iconKey: 'dirt',         category: 'mat',  handColor: 0x4a3b2c, weight: 0.55, desc: 'Dug from Peat Bogs. High-heat 900°C Firepit & Pit Kiln fuel.' },
    fire_striker:   { name: 'Flint & Steel Striker', iconKey: 'fire_striker', category: 'tool', handColor: 0x94a3b8, desc: 'Reliable fire-starter for igniting firepits, torches & charcoal pits even in damp weather.' },
    lantern_oil:    { name: 'Tallow Lantern Oil',iconKey: 'lantern_oil',    category: 'mat',   handColor: 0xd97706, desc: 'Refuels Wrought Lanterns & Wall Sconces for long cavern expeditions.' },
    leather_bellows:{ name: 'Leather Forge Bellows', iconKey: 'leather_bellows', category: 'block', placeStructure: 'leather_bellows', handColor: 0x6b3e22, desc: 'Pumps Bloomery & Furnace heat (+450°C burst) for iron/steel smelting, or place (R).' },
    // === v7.0 HOMESTEAD & HARDCORE STRUCTURES ===
    wall_sconce:    { name: 'Iron Wall Sconce',  iconKey: 'wall_sconce',    category: 'block', placeStructure: 'wall_sconce',   handColor: 0xf59e0b, desc: 'Warm oil-lamp wall sconce for cabins & mine shafts (R to place, refuel with Lantern Oil).' },
    weapon_rack:    { name: 'Oak Weapon Rack',   iconKey: 'weapon_rack',    category: 'block', placeStructure: 'weapon_rack',   handColor: 0x7c502b, desc: 'Display rack for spears, axes & shields in your homestead (R to place).' },
    armor_stand:    { name: 'Oak Armor Stand',   iconKey: 'armor_stand',    category: 'block', placeStructure: 'armor_stand',   handColor: 0x9c742b, desc: 'Carved timber armor stand for showcasing forged cuirasses (R to place).' },
    clay_crock:     { name: 'Clay Storage Crock',iconKey: 'clay_crock',     category: 'block', placeStructure: 'clay_crock',    handColor: 0x9e472a, desc: 'Glazed cellar preservation jar — cuts meat spoilage by 90% when nearby (R to place).' },
    storage_chest:  { name: 'Storage Chest',     iconKey: 'chest',          category: 'block', placeStructure: 'storage_chest', handColor: 0x7c5432, weight: 4.5, desc: '16-slot iron-banded wooden chest (R to place, E to open).' },
    wooden_door:    { name: 'Wooden Door',       iconKey: 'door',           category: 'block', placeStructure: 'wooden_door',   handColor: 0x7a5230, weight: 3.0, desc: 'Hinged timber door for cabins & cellars (R to place, E to open/close).' },
    wood_fence:     { name: 'Timber Fence Gate', iconKey: 'fence',          category: 'block', placeStructure: 'fence_gate',    handColor: 0x7a5230, weight: 2.0, desc: 'Sturdy timber fence gate for livestock pens (R to place, E to toggle).' },
    crop_plot:      { name: 'Fertile Crop Plot', iconKey: 'crop',           category: 'block', placeStructure: 'crop_plot',     handColor: 0x5c432c, weight: 2.2, desc: 'Tilled soil plot that grows Berries, Grain & Yarrow (R to place).' },
    iron_lantern:   { name: 'Iron Lantern',      iconKey: 'lantern',        category: 'block', placeStructure: 'iron_lantern',  handColor: 0xf59e0b, weight: 1.5, desc: 'Weatherproof iron oil lantern that stays lit in rain (R to place).' },
    timber_raft:    { name: 'Timber Sailing Raft',iconKey: 'raft',          category: 'block', placeStructure: 'timber_raft',   handColor: 0x805632, weight: 6.0, desc: 'Crafted wooden raft for crossing rivers and seas (R to launch, E to board).' },
    glass_pane:     { name: 'Clear Glass Pane',  iconKey: 'glass',          category: 'block', placeBlock: 'GLASS_BLOCK',       handColor: 0xd9f2f7, weight: 0.7, desc: 'Smelted quartz glass block for sunlit windows & greenhouses (R to place).' },
    wood_stairs:    { name: 'Timber Stairs',     iconKey: 'stairs',         category: 'block', placeBlock: 'OAK_PLANKS',        handColor: 0x8c6239, weight: 1.4, desc: 'Crafted wooden stair blocks for cabins and mines (R to place).' },
    stone_stairs:   { name: 'Stone Stairs',      iconKey: 'stairs',   category: 'block', placeBlock: 'STONE_BRICKS',      handColor: 0x7b8086, weight: 2.2, desc: 'Carved stone stair blocks for cellars and fortresses (R to place).' },
    firewood:       { name: 'Split Firewood',       iconKey: 'firewood',     category: 'block', placeBlock: 'FIREWOOD_PILE',   handColor: 0x8a5c32, desc: 'Split firewood logs (R to stack in a dug pit). Ignite with a Torch (E) and seal completely with solid blocks (no air openings!) to make Charcoal.' },
    berry_planter:  { name: 'Berry Planter Bed', iconKey: 'berry_planter',  category: 'block', placeStructure: 'berry_planter', handColor: 0x2d6a3e, desc: 'Transplanted homestead berry bed that regrows fresh berries in Spring–Autumn (R to place).' },
    runeforge:      { name: 'Runeforge Altar',   iconKey: 'runeforge',      category: 'block', placeStructure: 'runeforge',     handColor: 0x38bdf8, desc: 'Arcane smithing altar (R to place, E to socket Sulfur, Geode Crystal, Silver, or Gold Solar runes onto forged gear).' },
    // === v7.0 BOSS RELIC ===
    warden_heart:   { name: 'Ancient Warden Heart', iconKey: 'warden_heart', category: 'med',  hp: 100, handColor: 0xf59e0b, desc: 'Pulsing relic dropped by the Ancient Warden Boss. Consume to permanently gain +25 Max HP & +15 Max Stamina!' }
};

// === v10.0 MEDIEVAL ARMORY GENERATOR (6 Weapon Classes + Helmets + Boots) ===
const WEAPON_MAT_STATS = {
    flint:    { label: 'Flint',    tier: 1, station: 'table', mat: 'flint',         dur: 50,  dmgScale: 1.00, color: 0x6c7582 },
    copper:   { label: 'Copper',   tier: 2, station: 'table', mat: 'copper_ingot',  dur: 105, dmgScale: 1.28, color: 0xc86b35 },
    bronze:   { label: 'Bronze',   tier: 3, station: 'anvil', mat: 'bronze_ingot',  dur: 165, dmgScale: 1.62, color: 0xb0802e, staggerBonus: 0.15 },
    obsidian: { label: 'Obsidian', tier: 3, station: 'table', mat: 'obsidian',      dur: 115, dmgScale: 1.72, color: 0x4c2882, bleedBonus: 0.30, critBonus: 0.25 },
    iron:     { label: 'Iron',     tier: 4, station: 'anvil', mat: 'iron_ingot',    dur: 250, dmgScale: 1.95, color: 0x94a3b8, pierceBonus: 0.08 },
    steel:    { label: 'Steel',    tier: 5, station: 'anvil', mat: 'steel_ingot',   dur: 390, dmgScale: 2.32, color: 0x475569, pierceBonus: 0.12 }
};
const WEAPON_CLASS_SPECS = [
    { cls: 'dagger',    name: 'Dirk Dagger',  mats: ['flint', 'copper', 'bronze', 'obsidian', 'iron', 'steel'], baseDmg: 18, reach: 2.4, cooldown: 0.20, cleaveArc: 0.0, stagger: 0.15, pierce: 0.05, critMult: 2.40, bleed: 0.45, durMult: 0.90, matCost: 1, sticks: 1, desc: 'Swift close-quarters blade; 2.4× stealth crit & high Bleed chance.' },
    { cls: 'sword',     name: 'Arming Sword', mats: ['flint', 'copper', 'bronze', 'obsidian', 'iron', 'steel'], baseDmg: 23, reach: 2.9, cooldown: 0.28, cleaveArc: 1.1, stagger: 0.28, pierce: 0.10, critMult: 1.60, bleed: 0.15, durMult: 1.00, matCost: 2, sticks: 1, desc: 'Balanced medieval sword; cleaves front targets & +25% dmg vs staggered foes.' },
    { cls: 'battleaxe', name: 'Battleaxe',    mats: ['copper', 'bronze', 'obsidian', 'iron', 'steel'],          baseDmg: 26, reach: 2.9, cooldown: 0.42, cleaveArc: 1.4, stagger: 0.38, pierce: 0.12, critMult: 1.65, bleed: 0.55, durMult: 1.05, matCost: 2, sticks: 2, desc: 'Heavy sweeping axe with Bleed; also fells trees at 2.5× speed.' },
    { cls: 'mace',      name: 'Warhammer',    mats: ['flint', 'copper', 'bronze', 'iron', 'steel'],              baseDmg: 24, reach: 2.8, cooldown: 0.40, cleaveArc: 0.5, stagger: 0.85, pierce: 0.35, critMult: 1.50, bleed: 0.00, durMult: 1.12, matCost: 2, sticks: 2, desc: 'Armor-crushing mace; heavy Stagger & pierces Sentinel/Warden plating.' },
    { cls: 'halberd',   name: 'Halberd',      mats: ['bronze', 'iron', 'steel'],                                 baseDmg: 27, reach: 3.8, cooldown: 0.44, cleaveArc: 1.5, stagger: 0.45, pierce: 0.22, critMult: 1.55, bleed: 0.20, durMult: 1.10, matCost: 3, sticks: 2, desc: 'Long-reach polearm (3.8m) with wide sweep & heavy knockback.' },
    { cls: 'crossbow',  name: 'Crossbow',     mats: ['bronze', 'iron', 'steel'],                                 baseDmg: 28, reach: 2.5, cooldown: 1.20, cleaveArc: 0.0, stagger: 0.30, pierce: 0.45, critMult: 1.85, bleed: 0.00, durMult: 0.95, matCost: 2, sticks: 3, desc: 'Right-Click to fire high-velocity Bolts (45% armor-pierce, 1.2s reload).' }
];
const ARMOR_EXTRA_SPECS = [
    { set: 'hide',     label: 'Hide',     station: 'table', mat: 'pelt',         dur: 106, helmPct: 0.06, bootPct: 0.06, color: 0x6b4423, helmDesc: 'Warm fur-lined hood (-6% dmg, +3°C warmth).', bootDesc: 'Soft ranger boots (-6% dmg, +8% move speed).' },
    { set: 'copper',   label: 'Copper',   station: 'table', mat: 'copper_ingot', dur: 135, helmPct: 0.09, bootPct: 0.08, color: 0xc86b35, helmDesc: 'Riveted copper nasal helm (-9% dmg).', bootDesc: 'Copper greaves (-8% dmg, -25% fall damage).' },
    { set: 'bronze',   label: 'Bronze',   station: 'anvil', mat: 'bronze_ingot', dur: 190, helmPct: 0.12, bootPct: 0.10, color: 0xb0802e, helmDesc: 'Fluted bronze barbute helm (-12% dmg).', bootDesc: 'Bronze greaves (-10% dmg, -25% fall damage).' },
    { set: 'obsidian', label: 'Obsidian', station: 'table', mat: 'obsidian',     dur: 155, helmPct: 0.13, bootPct: 0.11, color: 0x4c2882, helmDesc: 'Volcanic-rimmed helm (-13% dmg, +10% stealth crit).', bootDesc: 'Obsidian-plated boots (-11% dmg, +10% dodge distance).' },
    { set: 'iron',     label: 'Iron',     station: 'anvil', mat: 'iron_ingot',   dur: 265, helmPct: 0.15, bootPct: 0.13, color: 0x64748b, helmDesc: 'Forged iron kettle helm (-15% dmg).', bootDesc: 'Iron sabatons (-13% dmg, -50% fall fracture risk).' },
    { set: 'steel',    label: 'Steel',    station: 'anvil', mat: 'steel_ingot',  dur: 400, helmPct: 0.18, bootPct: 0.16, color: 0x334155, helmDesc: 'Steel greathelm (-18% dmg, +25% stagger resist).', bootDesc: 'Steel knight sabatons (-16% dmg, -50% fracture resist).' }
];

// STRICTLY STATION-EXCLUSIVE RECIPES
// Hand (B) | Crafting Table (E) | Stone Furnace (E) | Campfire (E) | Bloomery (E) | Bronze Anvil (E)
const RECIPES = [
    // 1. HAND CRAFTING (Press B anywhere — basic survival & placing stations ONLY)
    { id: 'oak_planks_log', station: 'hand',     name: 'Oak Planks (4)',     iconKey: 'planks',        cost: { oak_log: 1 },                       output: { item: 'planks', count: 4 },       desc: 'Split 1 Oak Log into 4 placeable Oak Timber Planks.' },
    { id: 'pine_planks',    station: 'hand',     name: 'Pine Planks (4)',    iconKey: 'planks',        cost: { pine_log: 1 },                      output: { item: 'pine_planks', count: 4 },  desc: 'Split 1 Pine Log into 4 dark-red Pine Planks.' },
    { id: 'birch_planks',   station: 'hand',     name: 'Birch Planks (4)',   iconKey: 'planks',        cost: { birch_log: 1 },                     output: { item: 'birch_planks', count: 4 }, desc: 'Split 1 Birch Log into 4 pale Birch Planks.' },
    { id: 'ancient_planks', station: 'hand',     name: 'Ancient Planks (4)', iconKey: 'planks',        cost: { ancient_log: 1 },                   output: { item: 'ancient_planks', count: 4 },desc: 'Split 1 Ancient Log into 4 heavy hardwood Planks.' },
    { id: 'redwood_planks', station: 'hand',     name: 'Redwood Planks (x4)', iconKey: 'planks',    cost: { redwood_log: 1 },                output: { item: 'redwood_planks', count: 4 }, desc: 'Hew 1 Redwood Log into 4 rich crimson planks.' },
    { id: 'jungle_planks',  station: 'hand',     name: 'Jungle Planks (x4)',  iconKey: 'planks',    cost: { jungle_log: 1 },                 output: { item: 'jungle_planks', count: 4 },  desc: 'Hew 1 Jungle Log into 4 warm hardwood planks.' },
    { id: 'swamp_planks',   station: 'hand',     name: 'Swamp Planks (x4)',   iconKey: 'planks',    cost: { swamp_log: 1 },                  output: { item: 'swamp_planks', count: 4 },   desc: 'Hew 1 Swamp Oak Log into 4 weathered planks.' },
    { id: 'acacia_planks',  station: 'hand',     name: 'Acacia Planks (x4)',  iconKey: 'planks',    cost: { acacia_log: 1 },                 output: { item: 'acacia_planks', count: 4 },  desc: 'Hew 1 Acacia Log into 4 amber acacia planks.' },
    { id: 'firewood_oak',     station: 'hand',     name: 'Split Firewood (Oak ×4)',     iconKey: 'firewood', cost: { oak_log: 1 },     output: { item: 'firewood', count: 4 }, desc: 'Split 1 Oak Log into 4 Firewood. Stack underground, ignite with Torch (E), and seal airtight for Charcoal.' },
    { id: 'firewood_pine',    station: 'hand',     name: 'Split Firewood (Pine ×4)',    iconKey: 'firewood', cost: { pine_log: 1 },    output: { item: 'firewood', count: 4 }, desc: 'Split 1 Pine Log into 4 Firewood for charcoal pits.' },
    { id: 'firewood_birch',   station: 'hand',     name: 'Split Firewood (Birch ×4)',   iconKey: 'firewood', cost: { birch_log: 1 },   output: { item: 'firewood', count: 4 }, desc: 'Split 1 Birch Log into 4 Firewood for charcoal pits.' },
    { id: 'firewood_ancient', station: 'hand',     name: 'Split Firewood (Ancient ×4)', iconKey: 'firewood', cost: { ancient_log: 1 }, output: { item: 'firewood', count: 4 }, desc: 'Split 1 Ancient Log into 4 Firewood for charcoal pits.' },
    { id: 'firewood_redwood', station: 'hand',     name: 'Split Firewood (Redwood ×4)', iconKey: 'firewood', cost: { redwood_log: 1 }, output: { item: 'firewood', count: 4 }, desc: 'Split 1 Redwood Log into 4 Firewood for charcoal pits.' },
    { id: 'firewood_jungle',  station: 'hand',     name: 'Split Firewood (Jungle ×4)',  iconKey: 'firewood', cost: { jungle_log: 1 },  output: { item: 'firewood', count: 4 }, desc: 'Split 1 Jungle Log into 4 Firewood for charcoal pits.' },
    { id: 'firewood_swamp',   station: 'hand',     name: 'Split Firewood (Swamp ×4)',   iconKey: 'firewood', cost: { swamp_log: 1 },   output: { item: 'firewood', count: 4 }, desc: 'Split 1 Swamp Log into 4 Firewood for charcoal pits.' },
    { id: 'firewood_acacia',  station: 'hand',     name: 'Split Firewood (Acacia ×4)',  iconKey: 'firewood', cost: { acacia_log: 1 },  output: { item: 'firewood', count: 4 }, desc: 'Split 1 Acacia Log into 4 Firewood for charcoal pits.' },
    { id: 'wood_fence',     station: 'hand',     name: 'Timber Fence (2)',   iconKey: 'fence',         cost: { planks: 2, stick: 2 },              output: { item: 'wood_fence', count: 2 },   desc: 'Craft 2 rustic timber fence sections (R to place).' },
    { id: 'crop_plot',      station: 'hand',     name: 'Fertile Crop Plot',  iconKey: 'crop',          cost: { dirt: 2, berries: 2 },              output: { item: 'crop_plot', count: 1 },    desc: 'Plant a farm plot that grows Wild Berries & Yarrow (faster near water).' },
    { id: 'wooden_pan',     station: 'hand',     name: 'Wooden Pan',         iconKey: 'wooden_pan',    cost: { planks: 2, stick: 1 },              output: { item: 'wooden_pan', count: 1 },   desc: 'Required to pan river Sand & Gravel for Native Copper nuggets (35 uses).' },
    { id: 'mortar_lime',    station: 'hand',     name: 'Lime Mortar (4)',    iconKey: 'mortar',        cost: { limestone: 1, sand: 2 },            output: { item: 'mortar', count: 4 },       desc: 'Vintage Story masonry mortar (Limestone + Sand) for dressing stone bricks.' },
    { id: 'mortar_clay',    station: 'hand',     name: 'Clay Mortar (2)',    iconKey: 'mortar',        cost: { dirt: 2, sand: 2 },                 output: { item: 'mortar', count: 2 },       desc: 'Earthen mortar (Earth + Sand) for binding stone bricks.' },
    { id: 'mudbricks',      station: 'hand',     name: 'Mudbricks (4)',      iconKey: 'bricks',        cost: { dirt: 2, sand: 1, fiber: 1 },       output: { item: 'mudbricks', count: 4 },    desc: 'Early-game fiber-bound earthen bricks for quick shelters.' },
    { id: 'planks',         station: 'hand',     name: 'Timber Planks (4)',  iconKey: 'planks',        cost: { stick: 2 },                       output: { item: 'planks', count: 4 },       desc: 'Hew branches into 4 placeable Timber Planks (R to build).' },
    { id: 'workbench',      station: 'hand',     name: 'Crafting Table',     iconKey: 'workbench',     cost: { planks: 4 },                      output: { item: 'workbench', count: 1 },    desc: 'Place with R, then press E on it for bows, spears, gear & Bloomery.' },
    { id: 'furnace',        station: 'hand',     name: 'Stone Furnace',      iconKey: 'furnace',       cost: { stone: 6 },                       output: { item: 'furnace', count: 1 },      desc: 'Place with R, then press E on it to smelt Charcoal, Copper & Bronze.' },
    { id: 'firestarter_grass', station: 'hand',  name: 'Bow-Drill Firestarter', iconKey: 'fire_striker', cost: { stick: 2, dry_grass: 1 },       output: { item: 'firestarter', count: 1 },  desc: 'Primitive firestarter (8 uses). Place Dry Grass (R) + 4 Firewood (E), then ignite!' },
    { id: 'firestarter_fiber', station: 'hand',  name: 'Bow-Drill Firestarter (Fiber)', iconKey: 'fire_striker', cost: { stick: 2, fiber: 1 },  output: { item: 'firestarter', count: 1 },  desc: 'Primitive firestarter (8 uses). Place Dry Grass/Fiber (R) + 4 Firewood (E), then ignite!' },
    { id: 'torch',          station: 'hand',     name: 'Charcoal Torch (2)', iconKey: 'torch',         cost: { stick: 1, charcoal: 1 },          output: { item: 'torch', count: 2 },        desc: 'Hold in hand to light pitch-black caves or press R to plant.' },
    { id: 'torch_coal',     station: 'hand',     name: 'Coal Torch (4)',     iconKey: 'torch',         cost: { stick: 2, coal: 1 },              output: { item: 'torch', count: 4 },        desc: 'Mine-grade coal torches (4×) for deep cavern shafts.' },
    { id: 'support_beam_h', station: 'hand',     name: 'Support Beam (4)',   iconKey: 'support_beam',  cost: { planks: 2, stick: 2 },            output: { item: 'support_beam', count: 4 }, desc: 'Wooden mine bracing (prevents 9×5×9 cave-ins underground).' },
    { id: 'mine_ladder_h',  station: 'hand',     name: 'Mine Ladder (4)',    iconKey: 'mine_ladder',   cost: { stick: 4, fiber: 1 },             output: { item: 'mine_ladder', count: 4 },  desc: 'Climbable wooden ladder for vertical mine shafts.' },
    { id: 'roof_slope_h',   station: 'hand',     name: 'Sloped Roof (4)',    iconKey: 'roof_slope',    cost: { planks: 3, stick: 2 },            output: { item: 'roof_slope', count: 4 },   desc: 'Pitched timber shingle roofs for true indoor shelter.' },
    { id: 'fence_gate_h',   station: 'hand',     name: 'Fence Gate',         iconKey: 'fence_gate',    cost: { planks: 2, stick: 3 },            output: { item: 'fence_gate', count: 1 },   desc: 'Hinged wooden fence gate (E to open/close).' },
    { id: 'camp_bed_h',     station: 'hand',     name: 'Wilderness Bed',     iconKey: 'camp_bed',      cost: { planks: 3, pelt: 2, fiber: 4 },   output: { item: 'camp_bed', count: 1 },     desc: 'Sleep through the night to dawn and set your respawn point.' },
    { id: 'wood_shield_h',  station: 'hand',     name: 'Oak Buckler Shield', iconKey: 'wood_shield',   cost: { planks: 4, fiber: 2 },            output: { item: 'wood_shield', count: 1 },  desc: 'Off-hand wooden shield (X to equip, hold F to block 65% damage).' },
    { id: 'salted_meat',    station: 'hand',     name: 'Salted Meat',        iconKey: 'salted_meat',   cost: { raw_meat: 1, rock_salt: 1 },      output: { item: 'salted_meat', count: 1 },  desc: 'Preserved travel rations (+46 Hunger, never spoils).' },

    { id: 'poultice_hand',  station: 'hand',     name: 'Herbal Poultice',    iconKey: 'poultice',      cost: { herb: 1, fiber: 2 },              output: { item: 'poultice', count: 1 },     desc: 'Yarrow bandage: restores +45 Vitality and stops Bleeding wounds.' },

    // 2. CAMPFIRE (Press E on a placed Campfire)
    { id: 'roast',          station: 'campfire', name: 'Roast Venison',      iconKey: 'cooked_meat',   cost: { raw_meat: 1 },                    output: { item: 'cooked_meat', count: 1 },  desc: 'Roast raw venison before it spoils (+48 Satiety, +14 Vitality).' },
    { id: 'smoke_fish',     station: 'campfire', name: 'Smoke River Trout',  iconKey: 'cooked_fish',   cost: { fish: 1 },                        output: { item: 'cooked_fish', count: 1 },  desc: 'Smoke fresh river trout (+42 Satiety, +16 Vitality).' },

    // 3. STONE FURNACE (Press E on a placed Stone Furnace — Charcoal & Crucible Alloys)
    { id: 'glass_pane',     station: 'furnace',  name: 'Blown Glass (2)',    iconKey: 'glass',         cost: { sand: 3, charcoal: 1 },             output: { item: 'glass_pane', count: 2 },   desc: 'Melt Sand with Charcoal into 2 translucent Glass Window Panes.' },
    { id: 'charcoal',       station: 'furnace',  name: 'Smelt Charcoal (2)', iconKey: 'charcoal',      cost: { stick: 2 },                       output: { item: 'charcoal', count: 2 },     desc: 'Pyrolyze Dry Branches into high-heat metallurgical Charcoal.' },
    { id: 'copper_ingot',   station: 'furnace',  name: 'Cast Copper Ingot',  iconKey: 'copper_ingot',  cost: { copper_nugget: 4, charcoal: 1 },  output: { item: 'copper_ingot', count: 1 }, desc: 'Smelt 4 Native Copper nuggets at 1084°C into a Copper Ingot.' },
    { id: 'tin_bronze',     station: 'furnace',  name: 'Tin Bronze Ingot',   iconKey: 'bronze_ingot',  cost: { copper_nugget: 3, tin_nugget: 1, charcoal: 1 }, output: { item: 'bronze_ingot', count: 1 }, desc: 'Crucible alloy (3 Copper + 1 Cassiterite Tin) -> Tier-3 Bronze.' },
    { id: 'bismuth_bronze', station: 'furnace',  name: 'Bismuth Bronze Ingot',iconKey:'bronze_ingot',  cost: { copper_nugget: 2, zinc_nugget: 1, bismuth_nugget: 1, charcoal: 1 }, output: { item: 'bronze_ingot', count: 1 }, desc: 'Crucible alloy (2 Copper + 1 Zinc + 1 Bismuth) -> Tier-3 Bronze.' },
    { id: 'black_bronze',   station: 'furnace',  name: 'Black Bronze Ingot', iconKey: 'bronze_ingot',  cost: { copper_nugget: 3, silver_gold: 1, charcoal: 1 }, output: { item: 'bronze_ingot', count: 1 }, desc: 'Crucible alloy (3 Copper + 1 Electrum) -> Tier-3 Bronze.' },
    { id: 'roast_furnace',  station: 'furnace',  name: 'Roast Venison',      iconKey: 'cooked_meat',   cost: { raw_meat: 1 },                    output: { item: 'cooked_meat', count: 1 },  desc: 'Roast raw venison inside the Stone Furnace (+48 Satiety).' },
    { id: 'fish_furnace',   station: 'furnace',  name: 'Bake River Trout',   iconKey: 'cooked_fish',   cost: { fish: 1 },                        output: { item: 'cooked_fish', count: 1 },  desc: 'Bake river trout inside the Stone Furnace (+42 Satiety).' },

    // 4. CRAFTING TABLE (Press E on a placed Crafting Table — Gear, Copper Tools, Bloomery & Anvil)
    { id: 'stone_bricks',    station: 'table',   name: 'Stone Ashlar (4)',   iconKey: 'bricks',        cost: { stone: 2, mortar: 1 },              output: { item: 'stone_bricks', count: 4 },    desc: 'Dress granite stone with Mortar into 4 fortified Stone Ashlar Bricks.' },
    { id: 'mossy_bricks',    station: 'table',   name: 'Mossy Bricks (2)',   iconKey: 'bricks',        cost: { stone_bricks: 2, fiber: 2 },        output: { item: 'mossy_bricks', count: 2 },    desc: 'Age Stone Bricks with forest fiber into weathered Mossy Bricks.' },
    { id: 'limestone_bricks',station: 'table',   name: 'Limestone Ashlar(4)',iconKey: 'bricks',        cost: { limestone: 2, mortar: 1 },          output: { item: 'limestone_bricks', count: 4 },desc: 'Dress sedimentary Limestone with Mortar into ceremonial Ashlar.' },
    { id: 'slate_bricks',    station: 'table',   name: 'Slate Shingles (4)', iconKey: 'bricks',        cost: { slate: 2, dirt: 1 },                output: { item: 'slate_bricks', count: 4 },    desc: 'Bind split Slate with earthen clay into weatherproof Slate Shingles.' },
    { id: 'sandstone_make',  station: 'table',   name: 'Sandstone (2)',      iconKey: 'sandstone',     cost: { sand: 3, dirt: 1 },                 output: { item: 'sandstone', count: 2 },       desc: 'Compress desert Sand & clay into solid Sandstone blocks.' },
    { id: 'sandstone_bricks',station: 'table',   name: 'Sandstone Ashlar(4)',iconKey: 'sandstone',     cost: { sandstone: 2, mortar: 1 },          output: { item: 'sandstone_bricks', count: 4 },desc: 'Carve Sandstone with Mortar into 4 Desert Shrine Ashlar Bricks.' },
    { id: 'basalt_bricks',   station: 'table',   name: 'Basalt Ashlar (4)',  iconKey: 'bricks',        cost: { stone: 2, charcoal: 1, mortar: 1 }, output: { item: 'basalt_bricks', count: 4 },   desc: 'Cure dark volcanic masonry with Charcoal & Mortar.' },
    { id: 'wooden_door',    station: 'table',    name: 'Wooden Door',        iconKey: 'door',          cost: { planks: 4, stick: 1 },              output: { item: 'wooden_door', count: 1 },  desc: 'Hinged cabin door — press E to open & close.' },
    { id: 'wood_stairs',    station: 'table',    name: 'Timber Stairs (2)',  iconKey: 'stairs',        cost: { planks: 3 },                        output: { item: 'wood_stairs', count: 2 },  desc: '2 stepped timber staircases for cabins.' },
    { id: 'stone_stairs',   station: 'table',    name: 'Stone Stairs (2)',   iconKey: 'stairs',        cost: { stone_bricks: 3 },                  output: { item: 'stone_stairs', count: 2 }, desc: '2 dressed stone staircases for towers & cellars.' },
    { id: 'iron_lantern',   station: 'table',    name: 'Wrought Lantern',    iconKey: 'lantern',       cost: { copper_ingot: 1, torch: 1 },        output: { item: 'iron_lantern', count: 1 }, desc: 'Permanent bright warm lantern (R to place).' },
    { id: 'storage_chest',  station: 'table',    name: 'Storage Chest',      iconKey: 'chest',         cost: { planks: 6, copper_ingot: 1 },       output: { item: 'storage_chest', count: 1 },desc: 'Iron-banded oak chest to store & retrieve items (E).' },
    { id: 'timber_raft',    station: 'table',    name: 'Sailing Timber Raft',iconKey: 'raft',          cost: { planks: 6, fiber: 4 },              output: { item: 'timber_raft', count: 1 },  desc: 'Sail across oceans to distant Archipelago Islands (R on water, E to board).' },
    { id: 'copper_pick',    station: 'table',    name: 'Copper Pickaxe',     iconKey: 'copper_pick',   cost: { copper_ingot: 2, stick: 2, fiber: 1 }, output: { item: 'copper_pick', count: 1 }, desc: 'Tier-2 pickaxe (115 uses). Mines Copper, Tin, Zinc, Bismuth & Gold veins.' },
    { id: 'prospect_pick',  station: 'table',    name: 'Prospecting Pick',   iconKey: 'prospect_pick', cost: { copper_ingot: 1, stick: 2, fiber: 1 }, output: { item: 'prospect_pick', count: 1 }, desc: '2-Mode VS Propick (Density ‰ + 6m Node Search). Press P to toggle.' },
    { id: 'mining_hammer',  station: 'table',    name: 'Mining Hammer',      iconKey: 'mining_hammer', cost: { copper_ingot: 2, stick: 2, fiber: 1 }, output: { item: 'mining_hammer', count: 1 }, desc: 'TFC Mining Hammer: +1 bonus ore nugget per mined vein block.' },
    { id: 'support_beam_t', station: 'table',    name: 'Support Beams (6)',  iconKey: 'support_beam',  cost: { planks: 3, stick: 2 },               output: { item: 'support_beam', count: 6 },  desc: 'Heavy timber mine bracing (prevents 9×5×9 cave-ins).' },
    { id: 'mine_ladder_t',  station: 'table',    name: 'Mine Ladders (6)',   iconKey: 'mine_ladder',   cost: { planks: 2, stick: 4 },               output: { item: 'mine_ladder', count: 6 },   desc: 'Sturdy timber shaft ladders (climb with W/Space, descend with S/C).' },
    { id: 'roof_slope_t',   station: 'table',    name: 'Sloped Roofs (6)',   iconKey: 'roof_slope',    cost: { planks: 4, stick: 2 },               output: { item: 'roof_slope', count: 6 },    desc: 'Pitched timber shingle roof sections for cabins.' },
    { id: 'camp_bed_t',     station: 'table',    name: 'Wilderness Bed',     iconKey: 'camp_bed',      cost: { planks: 3, pelt: 2, fiber: 3 },      output: { item: 'camp_bed', count: 1 },      desc: 'Rest until dawn (+45 HP) and bind your respawn point.' },
    { id: 'iron_shield_t',  station: 'table',    name: 'Iron Heater Shield', iconKey: 'iron_shield',   cost: { iron_ingot: 2, planks: 2, pelt: 1 }, output: { item: 'iron_shield', count: 1 },   desc: 'Heavy steel-rimmed shield (X to equip, hold F to block 85% damage).' },
    { id: 'blasting_bomb',  station: 'table',    name: 'Blasting Bomb (2)',  iconKey: 'blasting_bomb', cost: { sulfur: 2, saltpeter: 2, charcoal: 1, fiber: 1 }, output: { item: 'blasting_bomb', count: 2 }, desc: '3s fuse black-powder charge — blasts a 3-block tunnel & yields full graded ores.' },
    { id: 'blasting_bomb_c',station: 'table',    name: 'Blasting Bomb (Coal)',iconKey: 'blasting_bomb',cost: { sulfur: 2, saltpeter: 2, coal: 1, fiber: 1 },     output: { item: 'blasting_bomb', count: 2 }, desc: 'Coal-powder blasting charge — shatters a 3-block radius of rock & ores.' },
    { id: 'smelt_lead',     station: 'furnace',  name: 'Lead Ingot',         iconKey: 'lead_nugget',   cost: { lead_nugget: 2, charcoal: 1 },       output: { item: 'lead_ingot', count: 1 },    desc: 'Smelt Galena into a heavy Lead Ingot.' },
    { id: 'smelt_gold',     station: 'furnace',  name: 'Gold Ingot',         iconKey: 'gold_nugget',   cost: { gold_nugget: 2, charcoal: 1 },       output: { item: 'gold_ingot', count: 1 },    desc: 'Smelt Native Gold into a pure Gold Ingot.' },
    { id: 'smelt_silver',   station: 'furnace',  name: 'Silver Ingot',       iconKey: 'silver_nugget', cost: { silver_nugget: 2, charcoal: 1 },     output: { item: 'silver_ingot', count: 1 },  desc: 'Smelt Native Silver into a pure Silver Ingot.' },
    { id: 'bloomery',       station: 'table',    name: 'Clay Bloomery',      iconKey: 'bloomery',      cost: { stone: 8, dirt: 4, charcoal: 2 }, deployable: 'bloomery',                     desc: 'High-heat chimney furnace for smelting Iron Blooms & Cementation Steel.' },
    { id: 'anvil',          station: 'table',    name: 'Bronze Anvil',       iconKey: 'anvil',         cost: { bronze_ingot: 3, stone: 2 },      deployable: 'anvil',                        desc: 'Heavy smithing anvil to hammer Iron Blooms & forge Bronze/Iron/Steel tools.' },
    { id: 'bow',            station: 'table',    name: 'Ash Hunting Bow',    iconKey: 'bow',           cost: { stick: 3, fiber: 3 },             output: { item: 'bow', count: 1 },          desc: 'Ranged bow (Hold Right-Click to aim & loose arrows).' },
    { id: 'recurve_bow',    station: 'table',    name: 'Recurve Warbow',     iconKey: 'recurve_bow',   cost: { stick: 4, fiber: 4, obsidian: 2 },output: { item: 'recurve_bow', count: 1 },  desc: 'High-velocity warbow (+35% arrow speed & damage).' },

    { id: 'obsidian_spear', station: 'table',    name: 'Obsidian Spear',     iconKey: 'obsidian_spear',cost: { stick: 3, obsidian: 2, flint: 2 },output: { item: 'obsidian_spear', count: 1 }, desc: 'Tier-3 volcanic-glass spear (40 dmg, high knockback).' },
    { id: 'obsidian_pick',  station: 'table',    name: 'Obsidian Pickaxe',   iconKey: 'obsidian_pick', cost: { stick: 2, obsidian: 2, stone: 3 },output: { item: 'obsidian_pick', count: 1 }, desc: 'Tier-3 volcanic pickaxe (mines Iron Ore & doubles Obsidian yield).' },
    { id: 'cloak',          station: 'table',    name: 'Wolf-Pelt Cloak',    iconKey: 'cloak',         cost: { pelt: 2, fiber: 2 },              output: { item: 'cloak', count: 1 },        unique: true, desc: 'Essential thermal protection for alpine gales & winter blizzards.' },
    { id: 'waterskin',      station: 'table',    name: 'Birch Waterskin',    iconKey: 'waterskin',     cost: { pelt: 1, fiber: 2 },              output: { item: 'waterskin', count: 1 },    unique: true, desc: 'Refillable 3-use hydration flask (refill at rivers).' },
    // === v10.0 VINTAGE STORY HAFTING, SEALED CROCK & POWER RECIPES ===
    { id: 'haft_flint_axe',    station: 'hand',  name: 'Flint Hatchet (Haft)',   iconKey: 'axe',            cost: { flint_axe_head: 1, stick: 1 },    output: { item: 'axe', count: 1 },            desc: 'Haft a knapped Flint Axe Head onto a Stick (18 uses, 1 log/swing).' },
    { id: 'haft_flint_knife',  station: 'hand',  name: 'Flint Knife (Haft)',     iconKey: 'knife',          cost: { flint_knife_head: 1, stick: 1 },  output: { item: 'knife', count: 1 },          desc: 'Haft a knapped Flint Knife Blade onto a Stick.' },
    { id: 'haft_flint_shovel', station: 'hand',  name: 'Flint Pickaxe (Haft)',   iconKey: 'pickaxe',        cost: { flint_shovel_head: 1, stick: 1 }, output: { item: 'pickaxe', count: 1 },        desc: 'Haft a knapped Flint Digging/Pick Head onto a Stick (28 uses).' },
    { id: 'haft_flint_spear',  station: 'hand',  name: 'Flint Spear (Haft)',     iconKey: 'spear',          cost: { flint_spear_head: 1, stick: 1 },  output: { item: 'spear', count: 1 },          desc: 'Haft a knapped Flint Spear Head onto a Stick.' },
    { id: 'haft_flint_hoe',    station: 'hand',  name: 'Flint Clearing Axe',     iconKey: 'axe',            cost: { flint_hoe_head: 1, stick: 1 },    output: { item: 'axe', count: 1 },            desc: 'Haft a knapped Flint Hoe Blade onto a Stick.' },
    { id: 'fletch_flint_arr',  station: 'hand',  name: 'Flint Arrows (×4)',      iconKey: 'arrow',          cost: { flint_arrowheads: 1, stick: 2 },  output: { item: 'arrow', count: 4 },          desc: 'Fletch 4 hunting arrows from knapped Flint Arrowheads + Sticks.' },
    { id: 'seal_meal_crock',   station: 'hand',  name: 'Seal Meal Crock',     iconKey: 'clay_crock',     cost: { crock: 1, cooked_meat: 2, beeswax: 1 },     output: { item: 'sealed_crock', count: 1 },   desc: 'Seal cooked stew in a fired crock with beeswax (0.1× rot).' },
    { id: 'craft_iron_chisel', station: 'anvil', name: 'Forge Iron Chisel',   iconKey: 'knife',          cost: { iron_ingot: 1, stick: 1 },                  output: { item: 'chisel', count: 1 },         desc: 'Chisel for 16×16×16 micro-block sculpting (Press N).' },


    // === v7.0 HARDCORE SURVIVAL, ARMOR, COOKING & HOMESTEAD RECIPES ===
    { id: 'timber_splint_h',station: 'hand',     name: 'Timber & Fiber Splint', iconKey: 'timber_splint', cost: { stick: 2, fiber: 2 },        output: { item: 'timber_splint', count: 1 }, desc: 'Stabilizes sprained or fractured legs from high falls.' },
    { id: 'whetstone_h',    station: 'hand',     name: 'Fine Whetstone',     iconKey: 'whetstone',     cost: { stone: 2, flint: 1 },             output: { item: 'whetstone', count: 1 },     desc: 'Sharpens dull tools & weapons back to 100% durability.' },
    { id: 'fire_striker_h', station: 'hand',     name: 'Flint & Steel',      iconKey: 'fire_striker',  cost: { flint: 2, stick: 1 },             output: { item: 'fire_striker', count: 1 },  desc: 'Reliable fire-starter for campfires & charcoal pits.' },
    { id: 'salted_jerky_h', station: 'hand',     name: 'Salt-Cured Jerky (2)',iconKey: 'salted_jerky', cost: { raw_meat: 2, saltpeter: 1 },      output: { item: 'salted_jerky', count: 2 },  desc: 'Cure raw venison with mineral salt so it never spoils.' },
    { id: 'salted_jerky_s', station: 'hand',     name: 'Halite Jerky (2)',   iconKey: 'salted_jerky',  cost: { raw_meat: 2, rock_salt: 1 },      output: { item: 'salted_jerky', count: 2 },  desc: 'Cure raw venison with rock salt so it never spoils.' },
    { id: 'flint_gravel_h', station: 'hand',     name: 'Knap Flint (2)',     iconKey: 'flint',         cost: { gravel: 2 },                      output: { item: 'flint', count: 2 },         desc: 'Sift & knap Alluvial Gravel into sharp Flint.' },
    { id: 'dried_kelp_cf',  station: 'campfire', name: 'Roast Sea Kelp (2)', iconKey: 'dried_kelp',    cost: { kelp: 2 },                        output: { item: 'dried_kelp', count: 2 },    desc: 'Dry fresh sea kelp into crisp, non-spoiling trail rations.' },
    { id: 'boil_water_cf',  station: 'campfire', name: 'Boil Safe Water (2)',iconKey: 'boiled_water',  cost: { stick: 1 },                       output: { item: 'boiled_water', count: 2 },  desc: 'Boil pure drinking water over a campfire (zero sickness risk).' },
    { id: 'yarrow_tea_cf',  station: 'campfire', name: 'Yarrow Herbal Tea',  iconKey: 'yarrow_tea',    cost: { herb: 1, berries: 1 },            output: { item: 'yarrow_tea', count: 1 },    desc: 'Brew curing tea (+42 Hydration, cures Sickness, 3m Deep Breath).' },
    { id: 'hearty_stew_cf', station: 'campfire', name: 'Hearty Hunter Stew', iconKey: 'hearty_stew',   cost: { raw_meat: 1, berries: 2, herb: 1 }, output: { item: 'hearty_stew', count: 1 }, desc: 'Cook warming stew (+65 Satiety, 3m Cold Immunity & Fast Stamina).' },
    { id: 'lantern_oil_cf', station: 'campfire', name: 'Render Lantern Oil', iconKey: 'lantern_oil',   cost: { raw_meat: 1, charcoal: 1 },       output: { item: 'lantern_oil', count: 2 },   desc: 'Render tallow oil to refuel lanterns & wall sconces.' },
    { id: 'hide_armor_t',   station: 'table',    name: 'Hide Brigandine',    iconKey: 'hide_armor',    cost: { pelt: 3, fiber: 3 },              output: { item: 'hide_armor', count: 1 },    desc: 'Reinforced hide chest armor (-18% dmg, +6°C warmth).' },
    { id: 'copper_armor_t', station: 'table',    name: 'Copper Scale Mail',  iconKey: 'copper_armor',  cost: { copper_ingot: 4, pelt: 2 },       output: { item: 'copper_armor', count: 1 },  desc: 'Riveted copper cuirass (-28% dmg, +3°C warmth).' },
    { id: 'bronze_armor_a', station: 'anvil',    name: 'Bronze Lamellar',    iconKey: 'bronze_armor',  cost: { bronze_ingot: 4, pelt: 2 },       output: { item: 'bronze_armor', count: 1 },  desc: 'Hardened bronze armor (-38% dmg, +2°C warmth).' },
    { id: 'iron_armor_a',   station: 'anvil',    name: 'Forged Iron Plate',  iconKey: 'iron_armor',    cost: { iron_ingot: 5, pelt: 2 },         output: { item: 'iron_armor', count: 1 },    desc: 'Heavy forged iron plate (-50% dmg taken).' },
    { id: 'bellows_t',      station: 'table',    name: 'Leather Bellows',    iconKey: 'leather_bellows', cost: { pelt: 2, planks: 2, copper_ingot: 1 }, output: { item: 'leather_bellows', count: 1 }, desc: 'Pumps Bloomery & Furnace heat (+450°C burst) for high-tier smelting.' },
    { id: 'wall_sconce_t',  station: 'table',    name: 'Iron Wall Sconce',   iconKey: 'wall_sconce',   cost: { iron_ingot: 1, lantern_oil: 1 },  output: { item: 'wall_sconce', count: 1 },   desc: 'Warm cabin & mine wall lamp (R to place).' },
    { id: 'weapon_rack_t',  station: 'table',    name: 'Oak Weapon Rack',    iconKey: 'weapon_rack',   cost: { planks: 4, stick: 2 },            output: { item: 'weapon_rack', count: 1 },   desc: 'Homestead weapon display rack (R to place).' },
    { id: 'armor_stand_t',  station: 'table',    name: 'Oak Armor Stand',    iconKey: 'armor_stand',   cost: { planks: 3, stone: 2 },            output: { item: 'armor_stand', count: 1 },   desc: 'Homestead armor display stand (R to place).' },
    { id: 'clay_crock_t',   station: 'table',    name: 'Clay Storage Crock', iconKey: 'clay_crock',    cost: { dirt: 4, fiber: 1 },              output: { item: 'clay_crock', count: 1 },    desc: 'Cellar food-preservation jar (-90% nearby meat spoilage).' },
    { id: 'berry_planter_t',station: 'table',    name: 'Berry Planter Bed',  iconKey: 'berry_planter', cost: { planks: 4, dirt: 2, berries: 3 }, output: { item: 'berry_planter', count: 1 }, desc: 'Transplanted homestead berry bed that regrows berries (R to place).' },
    { id: 'shelter',        station: 'table',    name: 'Lean-To Shelter',    iconKey: 'shelter',       cost: { planks: 4, fiber: 3 },            deployable: 'shelter',                      desc: 'Shields from storms; press E nearby to rest & skip 6 hours.' },
    { id: 'snare',          station: 'table',    name: 'Snare Trap',         iconKey: 'snare',         cost: { stick: 2, fiber: 2 },             deployable: 'snare',                        desc: 'Passively traps Hares in meadows, plains & woodlands.' },

    // 5. BLOOMERY FURNACE (Press E on a placed Clay Bloomery — Iron Blooms & Steel)
    { id: 'iron_bloom',     station: 'bloomery', name: 'Smelt Iron Blooms (2)', iconKey: 'iron_bloom', cost: { iron_ore: 4, charcoal: 3 },       output: { item: 'iron_bloom', count: 2 },   desc: 'Reduce Hematite Iron Ore with Charcoal into 2 Raw Iron Blooms.' },
    { id: 'steel_ingot',    station: 'bloomery', name: 'Cementation Steel',     iconKey: 'steel_ingot',cost: { iron_ingot: 2, charcoal: 4 },     output: { item: 'steel_ingot', count: 1 },  desc: 'Carburize 2 Iron Ingots in heavy Charcoal to forge Tier-5 Steel.' },

    // 6. BRONZE ANVIL (Press E on a placed Bronze Anvil — Heavy Smithing)
    { id: 'iron_ingot',     station: 'anvil',    name: 'Hammer Iron Ingot',  iconKey: 'iron_ingot',    cost: { iron_bloom: 1, charcoal: 1 },     output: { item: 'iron_ingot', count: 1 },   desc: 'Beat slag from a Raw Iron Bloom to forge a pure Iron Ingot.' },
    { id: 'bronze_pick',    station: 'anvil',    name: 'Bronze Pickaxe',     iconKey: 'bronze_pick',   cost: { bronze_ingot: 2, stick: 2 },      output: { item: 'bronze_pick', count: 1 },  desc: 'Tier-3 pickaxe (190 uses). Required to mine deep Hematite Iron veins.' },
    { id: 'bronze_spear',   station: 'anvil',    name: 'Bronze Spear',       iconKey: 'bronze_spear',  cost: { bronze_ingot: 2, stick: 2 },      output: { item: 'bronze_spear', count: 1 }, desc: 'Tier-3 forged bronze spear (36 dmg, 150 uses).' },
    { id: 'iron_pick',      station: 'anvil',    name: 'Iron Pickaxe',       iconKey: 'iron_pick',     cost: { iron_ingot: 2, stick: 2 },        output: { item: 'iron_pick', count: 1 },    desc: 'Tier-4 forged iron pickaxe (300 uses).' },
    { id: 'iron_spear',     station: 'anvil',    name: 'Iron Spear',         iconKey: 'iron_spear',    cost: { iron_ingot: 2, stick: 2 },        output: { item: 'iron_spear', count: 1 },   desc: 'Tier-4 forged iron spear (44 dmg, 230 uses).' },
    { id: 'steel_pick',     station: 'anvil',    name: 'Steel Pickaxe',      iconKey: 'steel_pick',    cost: { steel_ingot: 2, stick: 2 },       output: { item: 'steel_pick', count: 1 },   desc: 'Tier-5 cementation steel pickaxe (480 uses).' },
    { id: 'steel_spear',    station: 'anvil',    name: 'Steel Spear',        iconKey: 'steel_spear',   cost: { steel_ingot: 2, stick: 2 },       output: { item: 'steel_spear', count: 1 },  desc: 'Tier-5 cementation steel spear (52 dmg, 360 uses).' },
    { id: 'bronze_shield_a',station: 'anvil',    name: 'Bronze Round Shield',iconKey: 'bronze_shield', cost: { bronze_ingot: 2, planks: 2 },     output: { item: 'bronze_shield', count: 1 },desc: 'Tier-3 round shield (75% block, +8% parry window).' },
    { id: 'obsidian_shield_t',station:'table',   name: 'Obsidian Ward Shield',iconKey:'obsidian_shield',cost:{ obsidian: 3, planks: 2, fiber: 2 },output:{ item: 'obsidian_shield',count:1},desc: 'Volcanic ward shield (78% block, reflects 6 damage on block).' },
    { id: 'steel_shield_a', station: 'anvil',    name: 'Steel Tower Shield', iconKey: 'steel_shield',  cost: { steel_ingot: 3, planks: 2, pelt: 1 },output:{ item: 'steel_shield', count: 1 },desc: 'Elite steel tower shield (90% block, +14% parry window).' },
    { id: 'obsidian_armor_t',station:'table',    name: 'Obsidian Scale',     iconKey: 'obsidian_armor',cost: { obsidian: 4, pelt: 2, fiber: 2 }, output: { item: 'obsidian_armor', count: 1 },desc: 'Volcanic-glass scale armor (-42% dmg, +10% crit, 4 thorns).' },
    { id: 'steel_armor_a',  station: 'anvil',    name: 'Steel Knight Plate', iconKey: 'steel_armor',   cost: { steel_ingot: 5, pelt: 2 },        output: { item: 'steel_armor', count: 1 },  desc: 'Masterwork steel cuirass (-58% dmg taken).' },
    { id: 'bolt_t',         station: 'table',    name: 'Crossbow Bolts (6)', iconKey: 'bolt',          cost: { bronze_ingot: 1, stick: 2 },      output: { item: 'bolt', count: 6 },         desc: 'Forge 6 bronze-tipped Crossbow Bolts.' },
    { id: 'bolt_a',         station: 'anvil',    name: 'Crossbow Bolts (10)',iconKey: 'bolt',          cost: { iron_ingot: 1, stick: 3 },        output: { item: 'bolt', count: 10 },        desc: 'Hammer 10 heavy iron-tipped Crossbow Bolts.' },
    { id: 'runeforge_t',    station: 'table',    name: 'Runeforge Altar',    iconKey: 'runeforge',     cost: { stone_bricks: 6, bronze_ingot: 2, crystal_shard: 2, charcoal: 2 }, output: { item: 'runeforge', count: 1 }, desc: 'Placeable arcane altar (R to place, E to infuse gear with Sulfur, Crystal, Silver & Gold).' },
    { id: 'runeforge_a',    station: 'anvil',    name: 'Runeforge Altar',    iconKey: 'runeforge',     cost: { stone_bricks: 6, bronze_ingot: 2, crystal_shard: 2, charcoal: 2 }, output: { item: 'runeforge', count: 1 }, desc: 'Placeable arcane altar (R to place, E to infuse gear with Sulfur, Crystal, Silver & Gold).' }
];

// Register generated medieval weapons & multi-piece armor into ITEMS & RECIPES
for (const spec of WEAPON_CLASS_SPECS) {
    for (const matKey of spec.mats) {
        const ms = WEAPON_MAT_STATS[matKey];
        const id = `${matKey}_${spec.cls}`;
        const dmg = Math.round(spec.baseDmg * ms.dmgScale);
        const dur = Math.round(ms.dur * spec.durMult);
        const stagger = Number((spec.stagger + (ms.staggerBonus || 0)).toFixed(2));
        const pierce = Number(Math.min(0.75, spec.pierce + (ms.pierceBonus || 0)).toFixed(2));
        const bleed = Number(Math.min(0.85, spec.bleed + (ms.bleedBonus || 0)).toFixed(2));
        const critMult = Number((spec.critMult + (ms.critBonus || 0)).toFixed(2));
        ITEMS[id] = {
            name: `${ms.label} ${spec.name}`,
            iconKey: `${spec.cls}_${matKey}`,
            category: 'tool',
            weaponClass: spec.cls,
            material: matKey,
            tier: ms.tier,
            damage: dmg,
            reach: spec.reach,
            cooldown: spec.cooldown,
            cleaveArc: spec.cleaveArc,
            staggerPower: stagger,
            armorPierce: pierce,
            critMult,
            innateBleed: bleed,
            maxDurability: dur,
            handColor: ms.color,
            desc: `Tier-${ms.tier} ${ms.label} ${spec.name} (${dmg} dmg). ${spec.desc}`
        };
        const cost = { [ms.mat]: spec.matCost, stick: spec.sticks };
        if (matKey === 'flint' || matKey === 'obsidian') cost.fiber = 1;
        if (spec.cls === 'crossbow') cost.fiber = 2;
        RECIPES.push({
            id: `${id}_craft`,
            station: ms.station,
            name: `${ms.label} ${spec.name}`,
            iconKey: `${spec.cls}_${matKey}`,
            cost,
            output: { item: id, count: 1 },
            desc: ITEMS[id].desc
        });
    }
}

for (const as of ARMOR_EXTRA_SPECS) {
    const helmId = `${as.set}_helmet`;
    const bootId = `${as.set}_boots`;
    ITEMS[helmId] = {
        name: `${as.label} Helmet`,
        iconKey: `helmet_${as.set}`,
        category: 'gear',
        armorSlot: 'helmet',
        armorSet: as.set,
        armorPct: as.helmPct,
        warmthBonus: as.set === 'hide' ? 3 : 1,
        critBonus: as.set === 'obsidian' ? 0.10 : 0,
        staggerResist: as.set === 'steel' ? 0.25 : 0,
        maxDurability: Math.round(as.dur * 0.9),
        handColor: as.color,
        desc: as.helmDesc
    };
    ITEMS[bootId] = {
        name: `${as.label} Boots`,
        iconKey: `boots_${as.set}`,
        category: 'gear',
        armorSlot: 'boots',
        armorSet: as.set,
        armorPct: as.bootPct,
        warmthBonus: as.set === 'hide' ? 2 : 0,
        speedBonus: as.set === 'hide' ? 0.08 : 0,
        fallResist: (as.set === 'copper' || as.set === 'bronze') ? 0.25 : 0,
        dodgeBonus: as.set === 'obsidian' ? 0.10 : 0,
        fractureResist: (as.set === 'iron' || as.set === 'steel') ? 0.50 : 0,
        maxDurability: Math.round(as.dur * 0.85),
        handColor: as.color,
        desc: as.bootDesc
    };
    const helmCost = as.set === 'hide' ? { pelt: 2, fiber: 2 } : { [as.mat]: 2, pelt: 1 };
    const bootCost = as.set === 'hide' ? { pelt: 2, fiber: 2 } : { [as.mat]: 2, pelt: 1 };
    RECIPES.push(
        { id: `${helmId}_craft`, station: as.station, name: ITEMS[helmId].name, iconKey: ITEMS[helmId].iconKey, cost: helmCost, output: { item: helmId, count: 1 }, desc: as.helmDesc },
        { id: `${bootId}_craft`, station: as.station, name: ITEMS[bootId].name, iconKey: ITEMS[bootId].iconKey, cost: bootCost, output: { item: bootId, count: 1 }, desc: as.bootDesc }
    );
}

if (Array.isArray(RECIPES)) {
    RECIPES.push(
        { id: 'v105_wooden_barrel',  station: 'hand',  name: 'Wooden Barrel (50L)',   iconKey: 'planks',     cost: { planks: 4, stick: 2 },              output: { item: 'wooden_barrel', count: 1 },  desc: 'Place in-world (R) for Limewater, Tannin, Leather & Compost.' },
        { id: 'v105_clay_bowl',      station: 'hand',  name: 'Clay Bowl (×2)',        iconKey: 'clay_crock', cost: { clay: 2 },                          output: { item: 'clay_bowl', count: 2 },      desc: 'Scoop cooked meals from in-world Cooking Pots & Crocks.' },
        { id: 'v105_cooking_pot',    station: 'hand',  name: 'Clay Cooking Pot',      iconKey: 'mortar',     cost: { clay: 4, firewood: 1 },             output: { item: 'cooking_pot', count: 1 },    desc: 'Mount on a Lit Firepit (E) to simmer 4-ingredient meals.' },
        { id: 'v109_crucible',       station: 'hand',  name: 'Fired Clay Crucible',   iconKey: 'mortar',     cost: { clay: 3, firewood: 1 },             output: { item: 'crucible', count: 1 },       desc: 'Mount on a Firepit (E), load 20+ ore nuggets & fuel with Charcoal (1300°C) to smelt ingots.' },
        { id: 'v105_clay_oven',      station: 'hand',  name: 'Domed Clay Oven',       iconKey: 'stone',      cost: { clay: 6, stone: 4 },                output: { item: 'clay_oven', count: 1 },      desc: 'Place in-world (R), preheat with Firewood, bake Bread & Pies.' },
        { id: 'v105_bread_dough',    station: 'hand',  name: 'Bread Dough',           iconKey: 'mortar',     cost: { flour: 2 },                         output: { item: 'dough', count: 1 },          desc: 'Slide into a preheated Clay Oven (160°C+) to bake.' },
        { id: 'v105_stone_quern',    station: 'hand',  name: 'Stone Quern',           iconKey: 'stone',      cost: { stone: 6, stick: 2 },               output: { item: 'quern', count: 1 },          desc: 'Place in-world (R) to grind Limestone->Lime & Grain->Flour.' },
        { id: 'v105_windmill_rotor', station: 'table', name: '4-Sail Windmill',       iconKey: 'planks',     cost: { planks: 6, fiber: 6, animal_fat: 1 }, output: { item: 'windmill_rotor', count: 1 }, desc: 'Place in-world (R) to power nearby Querns & Helve Hammers.' },
        { id: 'v105_helve_hammer',   station: 'table', name: 'Mechanical Helve Hammer', iconKey: 'anvil',    cost: { planks: 4, log: 2, iron_ingot: 2 }, output: { item: 'helve_hammer', count: 1 }, desc: 'Place near a Windmill (R) to auto-forge Iron Blooms.' },
        { id: 'v105_press_beeswax',  station: 'hand',  name: 'Press Beeswax',           iconKey: 'mortar',   cost: { honeycomb: 1 }, output: { item: 'beeswax', count: 1 }, desc: 'Squeeze Honeycomb into Beeswax for sealing Clay Crocks (0.1× rot).' },
        { id: 'v106_copper_axe',     station: 'table', name: 'Copper Axe',              iconKey: 'axe',      cost: { copper_ingot: 2, stick: 2, fiber: 1 }, output: { item: 'copper_axe', count: 1 }, desc: 'Tier-2 copper axe (55 uses, 2 logs/swing).' },
        { id: 'v106_bronze_axe',     station: 'anvil', name: 'Bronze Axe',              iconKey: 'axe',      cost: { bronze_ingot: 2, stick: 2 }, output: { item: 'bronze_axe', count: 1 }, desc: 'Tier-3 bronze axe (95 uses, 3 logs/swing).' },
        { id: 'v106_iron_axe',       station: 'anvil', name: 'Iron Axe',                iconKey: 'axe',      cost: { iron_ingot: 2, stick: 2 }, output: { item: 'iron_axe', count: 1 }, desc: 'Tier-4 iron axe (180 uses, 4 logs/swing).' },
        { id: 'v106_steel_axe',      station: 'anvil', name: 'Steel Axe',               iconKey: 'axe',      cost: { steel_ingot: 2, stick: 2 }, output: { item: 'steel_axe', count: 1 }, desc: 'Tier-5 steel axe (320 uses, 6 logs/swing).' }
    );
}

    Object.assign(window.AE, { CHUNK_SIZE, VIEW_CHUNK_RADIUS, UNLOAD_CHUNK_RADIUS, WATER_LEVEL, WORLD_SEED, SVG_ICONS, BIOMES, SEASONS, WEATHER_TYPES, ITEMS, RECIPES, WEAPON_MAT_STATS, WEAPON_CLASS_SPECS });
})();
