// What a rower and a boat are made of, and how that changes the numbers in sim.js.
// No drawing: also runs in node, so the effect of every part can be measured.
(function(root) {
const {P, PARTS} = typeof module !== 'undefined' ? require('./sim.js') : root.Rowing;

// Every part has a downside; nothing is simply better. good/bad are shown in the shed.
const CATALOG = {
    hull: {
        name: 'Hull shape',
        wide: {name: 'Wide hull', price: 0, good: 'Forgives sloppy timing', bad: 'More drag',
            set: p => { p.DRAG *= 1.022; p.CATCH_FREE += 0.03; p.RELEASE_FREE += 0.03; p.CRAB_FROM += 0.04; }},
        round: {name: 'Round hull', price: 140, good: 'Good at everything', bad: 'Best at nothing', set: () => {}},
        narrow: {name: 'Narrow hull', price: 260, good: 'Least drag', bad: 'Punishes sloppy timing',
            set: p => { p.DRAG *= 0.97; p.CATCH_FREE -= 0.02; p.RELEASE_FREE -= 0.03; p.CRAB_FROM -= 0.02; }}
    },
    material: {
        name: 'Hull material',
        cedar: {name: 'Cedar', price: 0, good: 'Keeps its lift between strokes', bad: 'Heavy, slow to get going',
            set: p => { p.BOAT += 5; p.RISE_DOWN *= 1.2; }},
        glass: {name: 'Fibreglass', price: 150, good: 'Lighter than wood', bad: 'Bends a little under power',
            set: p => { p.BOAT += 1; p.GEAR *= 0.997; }},
        carbon: {name: 'Carbon', price: 320, good: 'Light and stiff, leaps away', bad: 'Drops back into the water quickly',
            set: p => { p.BOAT -= 4; p.RISE_DOWN *= 0.93; }}
    },
    oars: {
        name: 'Oars',
        spoon: {name: 'Wooden spoons', price: 0, good: 'Come out of the water clean', bad: 'Small blades slip sooner',
            set: p => { p.GRIP = p.GRIP.map(g => g * 0.95); p.HOLDS = p.HOLDS.map(h => h * 0.95); p.WASH *= 0.6; }},
        macon: {name: 'Slim blades', price: 110, good: 'Kind to back and arms', bad: 'Less bite with Z, X and C',
            set: p => { p.FOCUS_COST = scale(p.FOCUS_COST, 0.85); p.FOCUS = scale(p.FOCUS, 0.97); }},
        cleaver: {name: 'Big blades', price: 220, good: 'Grip the water, hard to tear loose', bad: 'Drag water if you let go badly',
            set: p => { p.GRIP = p.GRIP.map(g => g * 1.14); p.HOLDS = p.HOLDS.map(h => h * 1.1); p.WASH *= 1.4; }}
    }
};
// a setting on the riggers: free to change
const GEARING = {
    light: {name: 'Light', good: 'Quick strokes, easy on the body', bad: 'Less boat per stroke at speed',
        set: p => { p.GEAR *= 1.03; p.FOCUS_COST = scale(p.FOCUS_COST, 0.9); }},
    middle: {name: 'Middle', good: 'Balanced', bad: 'No special strength', set: () => {}},
    heavy: {name: 'Heavy', good: 'More boat per stroke', bad: 'Z, X and C tire you faster',
        set: p => { p.GEAR *= 0.97; p.FOCUS_COST = scale(p.FOCUS_COST, 1.08); }}
};
const scale = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v * f]));

// Skills run from 0 to 20. 20 is a world-class rower: the plain numbers of sim.js.
const TOP = 20;
const weaker = (level, most) => 1 - most * Math.pow(1 - Math.min(level, TOP) / TOP, 1.2);

// tired: 0-1, from training too much in the week before the race
function build({stats, boat, tired = 0} = {}) {
    const p = {...P};
    if (stats) {
        p.STRENGTH = {...P.STRENGTH}; p.TANK = {...P.TANK};
        for (const part of PARTS) {
            p.STRENGTH[part] *= weaker(stats[part], 0.17);
            p.TANK[part] *= weaker(stats[part], 0.15);
        }
        p.SUPPLY = scale(P.SUPPLY, weaker(stats.stamina, 0.16));
        p.RESERVE = scale(P.RESERVE, weaker(stats.stamina, 0.3));
    }
    if (tired) p.SUPPLY = scale(p.SUPPLY, 1 - 0.14 * tired);
    if (boat) {
        for (const slot in CATALOG) CATALOG[slot][boat[slot]].set(p);
        GEARING[boat.gearing].set(p);
    }
    return p;
}

const api = {CATALOG, GEARING, TOP, build};
if (typeof module !== 'undefined') module.exports = api; else root.Setup = api;
})(typeof window === 'undefined' ? globalThis : window);
