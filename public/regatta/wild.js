// The Wild race: items to pick up, ways to catch up and to bother the others. Only rules, no drawing: also runs in node.
// Everybody has the same rules. A boat is {s: Sculler, lane, crew}; crew is missing for the player.
(function(root) {
const LANE = 7.7;
const ITEMS = {
    gust: {name: 'Tailwind', what: 'Wind behind you alone'},
    drink: {name: 'Energy drink', what: 'Fresh legs, back and arms'},
    ten: {name: 'Power ten', what: 'Ten strokes: a push costs nothing extra'},
    crab: {name: 'Crab', what: 'Throw it at a rival'},
    wake: {name: 'Big wake', what: 'Your strokes make waves for the others'},
    gull: {name: 'Seagull', what: 'It flies to the leader. Splat'}
};
// how often you get what: in front, and at the back
const CHANCE = {gust: [1, 3], drink: [3, 1.5], ten: [0.5, 3], crab: [1.5, 2], wake: [3, 1], gull: [0, 2.5]};
const RULES = {
    BUOYS: {from: 34, every: 38, apart: 2.6, grab: 1, side: 3.1},   // m. Two buoys per lane in every row; grab: how close the blade has to go in
    GUST: {wind: 12, lasts: 7},                                     // m/s, s
    DRINK: 0.35,                                                    // part of the full reserve
    TEN: 10,                                                        // strokes
    THROW: 1,                                                       // s in the air
    WAKE: {strokes: 5, speed: 7, reach: 24, power: 0.7, fade: 1},   // rings that roll out: m/s, m, 0-1, s that the boat keeps rocking
    GULL: {flies: 2.4, lasts: 5.5, blur: 0.1, rest: 17},          // s to get there, s of white, s of extra timing noise for a rival, s before the next
    SAFE: 7,                                                        // s without new attacks after one
    DRAFT: {near: 2, far: 15, after: 8, less: 0.13, charge: 3, sling: 0.32, lasts: 3, rest: 9},  // m, m, s; part of the drag that goes; s
    ROAR: 0.3,                                                      // flow per second, as part of what is missing
    DUCKS: {every: 110, from: 62, speed: 1.5, wide: 1.1, side: 1.3, flow: 0.6}   // m between families; flow: what is left when you hit one
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

class Wild {
    // stands: [[from, to]] in m, where the crowd is
    constructor(boats, distance, {lanes = 6, crabs = [], stands = [], random = Math.random} = {}) {
        Object.assign(this, {boats, distance, lanes, random, stands, time: 0, flying: [], rings: [], gulls: [], events: [], roaring: null, gullAt: 0});
        const B = RULES.BUOYS, D = RULES.DUCKS;
        this.buoys = [];
        for (let x = B.from; x < distance - 22; x += B.every) {
            let at = x + 8 * random();
            while (crabs.some(c => Math.abs(c.x - at - B.apart / 2) < 4)) at += 2;
            for (let lane = 0; lane < lanes; lane++) for (const i of [0, 1]) this.buoys.push({x: at + i * B.apart, lane, taken: false});
        }
        this.families = [];
        for (let x = D.from; x < distance - 25; x += D.every) this.families.push({x: x + 50 * random(), y: null, dir: random() < 0.5 ? -1 : 1, lane: Math.floor(random() * lanes), size: 5, gone: 0});
        for (const b of boats) b.wild = {item: null, since: 0, stroke: null, charge: 0, sling: 0, rest: 0, riding: false, rock: 0, safe: 0, gust: 0, ten: 0, wake: 0, white: 0, spots: 0, past: []};
    }
    tell(kind, boat, by) { this.events.push({kind, boat, by}); }
    get order() { return this.boats.filter(b => b.s.finishTime === null).sort((a, b) => b.s.distance - a.s.distance); }

    pick(boat) {
        const all = this.boats.slice().sort((a, b) => b.s.distance - a.s.distance), back = all.indexOf(boat) / Math.max(1, all.length - 1);
        const list = Object.entries(CHANCE).map(([k, [front, last]]) => [k, front + (last - front) * back]);
        let n = this.random() * list.reduce((sum, x) => sum + x[1], 0);
        for (const [k, w] of list) if ((n -= w) <= 0) return k;
        return 'gust';
    }
    // the boat just ahead; when you lead, the one just behind you
    target(boat) {
        const free = this.order.filter(b => b !== boat && b.wild.safe <= 0);
        return free.filter(b => b.s.distance > boat.s.distance).pop() || free[0] || null;
    }
    // Uses the item. Returns false when there is nobody to use it on: then you keep it.
    use(boat) {
        const w = boat.wild, item = w.item;
        if (!item || boat.s.finishTime !== null) return false;
        if (item === 'gust') w.gust = RULES.GUST.lasts;
        if (item === 'drink') for (const part in boat.s.reserve) {
            const full = boat.s.reserveMax * boat.s.p.TANK[part];
            boat.s.reserve[part] = Math.min(full, boat.s.reserve[part] + RULES.DRINK * full);
        }
        if (item === 'ten') w.ten = RULES.TEN;
        if (item === 'wake') w.wake = RULES.WAKE.strokes;
        if (item === 'crab') {
            const to = this.target(boat);
            if (!to) return false;
            to.wild.safe = RULES.SAFE;
            // where the blades will go in the stroke after next, so whoever keeps the rhythm hits it
            const x = to.s.nextCatch + this.cycle(to) * (to.s.phase === 'recovery' ? 1 : 0.9), line = to.lane + (boat.lane > to.lane ? 0 : 1);
            this.flying.push({from: [boat.s.distance - 7, (boat.lane + 0.5) * LANE], x, line, to, by: boat, age: 0});
            this.tell('thrown', to, boat);
        }
        if (item === 'gull') {
            const to = this.order.find(b => b !== boat);
            if (!to || this.time < this.gullAt) return false;
            this.gullAt = this.time + RULES.GULL.rest;
            this.gulls.push({to, by: boat, age: 0, dropped: false});
            this.tell('gull', to, boat);
        }
        w.item = null;
        this.tell('used', boat, boat); this.events[this.events.length - 1].item = item;
        return true;
    }
    // m between two catches
    cycle(boat) { return Math.max(3, boat.s.speed) * 60 / clamp(boat.s.rate || 34, 24, 44); }
    grabs(boat, x) { return this.buoys.find(o => o.lane === boat.lane && !o.taken && Math.abs(o.x - x) <= RULES.BUOYS.grab) || null; }
    // the ducks a blade going in at x would land on
    ducks(boat, x) {
        const D = RULES.DUCKS, y = (boat.lane + 0.5) * LANE;
        return this.families.find(f => f.y !== null && !f.gone && Math.abs(f.x - x) < D.wide && this.brood(f).some(d => [-3.5, 3.5].some(side => Math.abs(d - y - side) < D.side))) || null;
    }
    // where the mother and her ducklings swim, across the course
    brood(f) { return Array.from({length: f.size}, (_, i) => f.y - f.dir * (i ? 0.5 + i * 0.75 : 0)); }

    caught(boat) {
        const s = boat.s, w = boat.wild, at = s.stroke.entry, buoy = this.grabs(boat, at);
        if (buoy) {
            for (const o of this.buoys) if (o.lane === boat.lane && Math.abs(o.x - buoy.x) < 4) o.taken = true;
            if (!w.item) { w.item = this.pick(boat); w.since = this.time; w.wait = 0.8 + 3 * this.random(); this.tell('got', boat); }
        }
        const family = this.ducks(boat, at);
        if (family) {
            family.gone = 0.01;
            s.flow *= RULES.DUCKS.flow;
            s.stroke.miss = Math.max(s.stroke.miss || 0, 0.3);       // the blades stay clear of them, and miss water
            this.tell('ducks', boat);
        }
        if (w.wake > 0) {
            w.wake--;
            this.rings.push({x: s.distance - 7, y: (boat.lane + 0.5) * LANE, by: boat, age: 0});
        }
        if (w.ten > 0) w.ten--;
    }
    // a computer crew uses what it has when that makes sense
    think(boat) {
        const w = boat.wild, s = boat.s, held = this.time - w.since;
        if (!w.item || held < w.wait || s.phase === 'crab') return;
        const others = this.order.filter(b => b !== boat);
        const sense = {gust: true, ten: s.fresh('arms') > 0.25, drink: s.freshness < 0.72,
            crab: others.some(b => Math.abs(b.s.distance - s.distance) < 45), gull: true,
            wake: others.some(b => Math.abs(b.lane - boat.lane) <= 2 && Math.abs(b.s.distance - s.distance) < 14)}[w.item];
        if (sense || held > 14) this.use(boat);
    }

    step(dt) {
        this.time += dt;
        const D = RULES.DRAFT, racing = this.order;
        for (const b of this.boats) {
            const w = b.wild, s = b.s;
            for (const k of ['safe', 'gust', 'sling', 'rest', 'white']) w[k] = Math.max(0, w[k] - dt);
            w.rock *= Math.exp(-dt / RULES.WAKE.fade);
            if (s.finishTime !== null) { s.fair = s.draft = 0; s.freePush = false; if (b.crew) b.crew.blur = 0; continue; }
            if (s.stroke && s.stroke !== w.stroke) { w.stroke = s.stroke; if (!s.stroke.first) this.caught(b); }
            // slipstream: on the waves behind a boat in the next lane. Long enough, and they throw you past
            const ahead = this.time > D.after && s.speed > 3 && racing.find(o => Math.abs(o.lane - b.lane) === 1 && o.s.distance - s.distance > D.near && o.s.distance - s.distance < D.far);
            w.riding = Boolean(ahead) && !w.sling;
            w.charge = clamp(w.charge + (w.riding && !w.rest ? dt / D.charge : -dt / 2), 0, 1);
            if (w.charge >= 1) { w.charge = 0; w.sling = D.lasts; w.rest = D.rest; this.tell('sling', b); }
            s.draft = w.sling ? D.sling : w.riding ? D.less : 0;
            s.fair = RULES.GUST.wind * clamp(w.gust / 0.8, 0, 1);
            s.freePush = w.ten > 0;
            if (b.crew) { b.crew.blur = w.white > 0 ? RULES.GULL.blur : 0; this.think(b); }
        }
        this.crowd(dt, racing);
        for (const f of this.flying) if ((f.age += dt) >= RULES.THROW) f.to.s.animals.push({x: f.x, line: f.line, thrown: true, unseen: Boolean(f.to.crew) && this.random() < 0.35 + 3 * f.to.crew.error});   // a rival can be too surprised to dodge
        this.flying = this.flying.filter(f => f.age < RULES.THROW);
        for (const r of this.rings) {
            r.age += dt;
            const R = r.age * RULES.WAKE.speed;
            for (const b of this.boats) {
                const away = Math.hypot(b.s.distance - 7 - r.x, (b.lane + 0.5) * LANE - r.y);
                if (b !== r.by && Math.abs(away - R) < 1.5) b.wild.rock = Math.max(b.wild.rock, RULES.WAKE.power * (1 - away / RULES.WAKE.reach * 0.6));
            }
        }
        this.rings = this.rings.filter(r => r.age * RULES.WAKE.speed < RULES.WAKE.reach);
        for (const b of this.boats) if (b.wild.rock > b.s.wake) b.s.wake = b.wild.rock;
        for (const g of this.gulls) {
            g.age += dt;
            if (!g.dropped && g.age >= RULES.GULL.flies) {
                g.dropped = true;
                if (g.to.s.finishTime === null) { g.to.wild.white = RULES.GULL.lasts; g.to.wild.spots++; this.tell('splat', g.to, g.by); }
            }
        }
        this.gulls = this.gulls.filter(g => g.age < RULES.GULL.flies + 3);
        this.swim(dt, racing);
    }
    // near the stands the crowd shouts for the boat that gains the most on the others
    crowd(dt, racing) {
        for (const b of racing) {
            const past = b.wild.past;
            if (!past.length || this.time - past[past.length - 1][0] > 0.2) past.push([this.time, b.s.distance]);
            while (past.length > 2 && this.time - past[0][0] > 3.6) past.shift();        // two strokes
        }
        const here = racing.filter(b => this.stands.some(([from, to]) => b.s.distance > from && b.s.distance < to));
        const pace = b => (b.s.distance - b.wild.past[0][1]) / Math.max(0.5, this.time - b.wild.past[0][0]);
        // it stays with somebody for at least two seconds
        if (this.roaring && here.includes(this.roaring) && this.time < this.roarUntil) { this.cheer(this.roaring, dt); return; }
        const best = here.length ? here.reduce((a, b) => pace(b) > pace(a) + (a === this.roaring ? 0.12 : 0) ? b : a) : null;
        if (best && best !== this.roaring) { this.tell('roar', best); this.roarUntil = this.time + 2.5; }
        this.roaring = best;
        if (best) this.cheer(best, dt);
    }
    cheer(boat, dt) { boat.s.flow += (1 - boat.s.flow) * RULES.ROAR * dt; }
    // a duck family sets off so that it is on the course when the first boat gets there
    swim(dt, racing) {
        const D = RULES.DUCKS, first = racing[0];
        for (const f of this.families) {
            if (f.gone) { f.gone += dt; continue; }
            if (f.y === null) { if (first && f.x - first.s.distance < 45) f.y = (f.lane + 0.5) * LANE - f.dir * D.speed * 9; else continue; }
            f.y += f.dir * D.speed * dt;
        }
    }
}

const api = {ITEMS, RULES, Wild};
if (typeof module !== 'undefined') module.exports = api; else root.WildRace = api;
})(typeof window === 'undefined' ? globalThis : window);
