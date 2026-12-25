// The canal at E.S.R. Thêta in autumn, where you learn to row: the raft and the wooden clubhouse, the white bridge, the cycle path under the trees,
// anglers, club members who train the other way, and the narrow bridge of Geldrop behind a bend. Only drawing: the exercises are in lesson.js.
(function() {
const C = RegattaColors, {LANE} = RegattaView, {clamp, smooth} = Rowing;
const chance = n => Math.abs(Math.sin(n * 127.1 + 311.7) * 43758.5) % 1;
const pick = (list, r) => list[Math.floor(r * list.length) % list.length];
const FAR = -10, NEAR = 9.8, WHITE = 64, CLUB = [-34, 8], RAFT = [-31, 5], TRUCK = 13;      // m
const LEAVES = ['#c8742a', '#d99a2b', '#b4502a', '#94893a', '#e0b33c', '#7f8440', '#a8622c'], TEAL = '#23827f', WOOD = '#6e5d4d', WOOD_DARK = '#4c4036', BLACK = '#1b1d20', YELLOW = '#f5cf12';
const GRASS = '#8d9f4a', DECK = '#b39a78';

class ThetaView extends RegattaView {
    tall() { return this.w < 700 ? 32 : 30; }
    // further away at the club and at the last bridge
    shot() {
        const club = smooth((46 - this.camera) / 40), end = this.geldrop ? smooth(1.6 - Math.abs(this.camera - this.geldrop) / 26) : 0;
        return [0.75 * club + 0.5 * end, 3.6 + (this.w < 700 ? 2 : 4.5) * club - this.card / 2 / this.scale];      // the card with the exercise lies over the near bank
    }
    populate() {
        this.riders = new Map(); this.ducks = []; this.trainers = []; this.geldrop = null; this.say = null; this.mirror = null; this.rigid = null;
        for (let x = 46; x < 1900; x += 45 + 60 * Math.random()) {
            const far = Math.random() < 0.6, n = 2 + Math.floor(Math.random() * 3);
            if (Math.abs(x - WHITE) > 8) for (let i = 0; i < n; i++) this.ducks.push({x: x + i * 1.1, y: (far ? FAR + 1.3 : NEAR - 0.8) + (i % 2) * 0.4, z: 0, drake: i % 2 === 0, fly: 0, turn: Math.random() * 6});
        }
    }
    deck() { return 0; }

    // ---- the canal bends before the last bridge: everything moves aside, and a boat stays straight ----
    bend(x) { return this.geldrop ? 17 * smooth((x - this.geldrop + 66) / 52) : 0; }
    at(x, y, z = 0) {
        if (this.mirror !== null && this.mirror !== undefined) x = this.mirror - x;
        if (this.geldrop) {
            const c = this.rigid;
            y += (c === null ? this.bend(x) : this.bend(c) + (this.bend(c + 1) - this.bend(c - 1)) / 2 * (x - c)) - this.bend(this.camera);
        }
        return super.at(x, y, z);
    }
    boat(b, time, dt, still) {
        const x = b.s.distance - 7;
        this.rigid = this.mirror === null ? x : this.mirror - x;
        super.boat(b, time, dt, still);
        this.rigid = null;
    }
    // club members on their way back. They are drawn in a mirror, and what they leave on the water is put on its real place
    training(dt) {
        for (const t of this.trainers) {
            if (!this.seen(t.mirror - t.boat.s.distance, t.mirror - t.boat.s.distance + 15)) continue;
            const drops = this.particles.length, rings = this.puddles.length;
            this.mirror = t.mirror; this.boat(t.boat, this.now, dt, this.still); this.mirror = null;
            for (let i = drops; i < this.particles.length; i++) { const p = this.particles[i]; p.x = t.mirror - p.x; p.vx = -p.vx; }
            for (let i = rings; i < this.puddles.length; i++) { const p = this.puddles[i]; p.x = t.mirror - p.x; if (p.streak) p.x2 = t.mirror - p.x2; }
        }
    }

    // ---- water ----
    edge0(x) { return FAR - 5 * smooth((30 - x) / 20); }          // the pond at the club
    path(x) { return -13.6 - 8 * smooth((44 - x) / 16); }
    strip(a, b, y0, y1, color) {        // between two lines along the canal
        const xs = []; for (let x = Math.floor(a / 4) * 4; x <= b + 4; x += 4) xs.push(x);
        this.poly([...xs.map(x => [x, typeof y0 === 'function' ? y0(x) : y0]), ...xs.reverse().map(x => [x, typeof y1 === 'function' ? y1(x) : y1])], color);
    }
    waves(time) {
        const a = this.from - 20, b = this.to + 20, g = this.g;
        this.strip(a, b, -40, 40, '#3f6f63');
        // the trees in the water
        g.globalAlpha = 0.5; this.strip(a, b, x => this.edge0(x), x => this.edge0(x) + 4.2, '#4c5a38');
        g.globalAlpha = 0.3; this.strip(a, b, x => this.edge0(x) + 4, x => this.edge0(x) + 6.6, '#8a6d3c'); g.globalAlpha = 1;
        super.waves(time);
        // duckweed in the quiet corners
        for (let i = Math.floor(this.from / 2.6); i < this.to / 2.6; i++) {
            const r = chance(i * 6.1 + 4), x = i * 2.6 + r; if (chance(Math.floor(i / 5) * 3.3) < 0.45) continue;
            for (let k = 0; k < 7; k++) { const q = chance(i * 7.7 + k); this.flat(x + k * 0.37, this.edge0(x) + 0.25 + q * 1.3, 0.12 + q * 0.2, '#93a94c', 0.6); if (r > 0.4) this.flat(x + k * 0.37, NEAR - 0.2 - q * 0.9, 0.12 + q * 0.16, '#93a94c', 0.55); }
        }
        // fallen leaves on the water, most of them along the sides
        const drift = this.still ? 0 : 0.12 * time;
        for (let i = Math.floor((this.from - drift) / 1.5); i < (this.to - drift) / 1.5; i++) {
            const r = chance(i * 3.7), r2 = chance(i * 9.1 + 2), side = r2 < 0.42 ? this.edge0(i * 1.5) + 0.4 + r * 3 : r2 < 0.8 ? NEAR - 0.4 - r * 2.4 : -6 + r * 13;
            this.flat(i * 1.5 + r + drift, side, 0.15 + 0.1 * r2, pick(LEAVES, r2 * 7 % 1), 0.9);
        }
    }
    lines() {}
    buoys() {}

    // ---- trees in autumn ----
    tree(x, y, high, big, seed) {
        const sway = this.still || !this.weather ? 0 : 0.05 * Math.sin(this.now * 1.4 + x), r = chance(seed), a = pick(LEAVES, r), b = pick(LEAVES, r * 5 % 1);
        this.line([[x, y, 0], [x + 0.1, y, high]], r > 0.5 ? '#5f4a38' : '#4d3d30', 0.34);
        this.line([[x, y, high * 0.7], [x - big * 0.5, y, high + 0.4]], '#5f4a38', 0.16);
        const s = this.g, puff = (dx, dz, k, color) => this.dot(x + dx * big + sway * (1 + dz), y, high + dz * big, k * big, color);
        puff(-0.55, 0.25, 0.72, this.mix(a, '#3a2c20', 0.22)); puff(0.6, 0.3, 0.75, this.mix(a, '#3a2c20', 0.16)); puff(0, 0.75, 0.95, a);
        puff(-0.3, 1.05, 0.5, b); puff(0.35, 0.6, 0.4, this.mix(b, '#ffffff', 0.12));
    }
    built(x) { return x > CLUB[0] - 5 && x < TRUCK + 17 || Math.abs(x - WHITE) < 5; }
    farBank(goal, boats, player) {
        const a = this.from - 20, b = this.to + 20, g = this.geldrop, edge = x => this.edge0(x);
        this.strip(a, b, edge, -70, GRASS);
        this.strip(a, b, x => edge(x) + 0.05, x => edge(x) - 0.5, '#6d7038');
        // a carpet of leaves, and the wood behind the path from the back to the front
        for (let i = Math.floor(a / 0.9); i < b / 0.9; i++) { const r = chance(i * 5.9), x = i * 0.9 + r; this.flat(x, edge(x) - 0.8 - 10 * chance(i * 2.3), 0.16, pick(LEAVES, r), 0.75); }
        for (let row = 4; row >= 0; row--) for (let i = Math.floor(a / 4.6); i < b / 4.6; i++) {
            const r = chance(i * 3.1 + row * 17), x = i * 4.6 + r * 3 + row * 1.9, y = this.path(x) - 3 - row * 3.3 - r;
            if (this.built(x) && row < 3 || g && Math.abs(x - g) < 6) continue;
            this.tree(x, y - (this.built(x) ? 5 : 0), 2.6 + r, 1.7 + 0.8 * r, i * 7 + row * 31);
        }
        // the cycle path
        this.strip(a, b, x => this.path(x) + 1.25, x => this.path(x) - 1.25, '#a9a295');
        for (let i = Math.floor(a / 3); i < b / 3; i++) this.line([[i * 3, this.path(i * 3)], [i * 3 + 1.2, this.path(i * 3 + 1.2)]], '#e9e4d6', 0.09);
        if (this.seen(CLUB[0] - 4, TRUCK + 16)) this.club();
        this.rider(player);
        if (this.seen(CLUB[0] - 4, TRUCK + 16)) { this.truck(TRUCK); this.raft(); }
        // tall trees between the path and the water, with the path under their branches
        for (let i = Math.floor(a / 6); i < b / 6; i++) {
            const r = chance(i * 6.7 + 3), x = i * 6 + r * 3, y = edge(x) - 1.6 - r;
            if (this.built(x) || r < 0.12 || this.angler(Math.round((x - 3) / 7.5), true) || g && Math.abs(x - g) < 7) continue;
            this.tree(x, y, 5.4 + r, 2 + r * 0.6, i * 11 + 5);
        }
        this.reeds(a, b, edge, 0.4);
        this.anglers(true, boats);
        this.training(this.dt);
    }
    reeds(a, b, edge, least) {
        for (let i = Math.floor(a / 0.8); i < b / 0.8; i++) {
            const r = chance(i * 5.3 + least), x = i * 0.8 + r * 0.5, patch = chance(Math.floor(i / 9) * 2.1 + least);
            if (patch < least || this.built(x) && least === 0.4) continue;
            const y = edge(x) + 0.15, s = this.still ? 0 : 0.1 * Math.sin(this.now * 1.6 + x), h = 0.9 + r * 0.9;
            this.line([[x, y, 0], [x + 0.1 + s, y, h]], r > 0.5 ? '#c9a75c' : '#a88a48', 0.08);
            if (r > 0.45) this.line([[x + 0.1 + s, y, h], [x + 0.16 + s * 1.3, y, h + 0.35]], '#8a6239', 0.15);
        }
    }

    // ---- the club ----
    club() {
        const [x0, x1] = CLUB, y = -15.6, h = 3.5;
        this.box(x0 + 5, x1 - 2, y - 11, y - 6, 0, 4.3, WOOD, WOOD_DARK, '#77695b');
        this.box(x0, x1, y - 7, y, 0, h, WOOD, WOOD_DARK, '#8a7d6e');
        for (let x = x0 + 0.7; x < x1; x += 0.7) this.line([[x, y, 0.05], [x, y, h - 0.05]], chance(x) > 0.5 ? '#5e4f41' : '#7d6b59', 0.12);
        // sheds with boats on racks, and the windows of the bar
        for (const x of [x0 + 4, x0 + 11, x0 + 18]) {
            this.poly([[x, y, 0], [x + 4.2, y, 0], [x + 4.2, y, 2.7], [x, y, 2.7]], '#1f1c1a');
            for (const z of [0.6, 1.3, 2]) for (const d of [1, 2.1, 3.2]) this.dot(x + d, y + 0.02, z, 0.27, chance(x + z * 3 + d) > 0.45 ? YELLOW : C.white);
        }
        for (const x of [x1 - 15.5, x1 - 11, x1 - 6.5]) {
            this.poly([[x, y, 0.5], [x + 3.6, y, 0.5], [x + 3.6, y, 2.8], [x, y, 2.8]], '#ffdf9a');
            for (const d of [0.9, 2, 3]) this.person(x + d, y + 0.02, 0.55, x * 3 + d);
            for (const d of [0, 1.8, 3.6]) this.line([[x + d, y, 0.5], [x + d, y, 2.8]], WOOD_DARK, 0.14);
        }
        this.sign(x1 - 15, y + 0.03, h + 0.75, 1.5, 'E.S.R. THÊTA', BLACK, YELLOW, 5.6);
        this.pennant(x1 + 1, y + 0.6, 0, 6.4, YELLOW); this.pennant(x1 + 1, y + 0.6, 0, 5.6, BLACK);
    }
    // the black boat truck, loaded with white boats and boats in yellow covers
    truck(x) {
        const y = -17.4, w = 2.2;
        for (const d of [1.6, 9.8, 11]) this.dot(x + 14 - d, y + 0.05, 0.5, 0.5, '#111');
        this.box(x, x + 11, y - w, y, 0.5, 1.5, BLACK, '#0c0d0f', '#3a3d42');
        this.line([[x + 0.2, y, 0.7], [x + 10.8, y, 0.7]], YELLOW, 0.12);
        this.sign(x + 5.4, y + 0.02, 1.1, 0.95, 'THÊTA', BLACK, YELLOW, 3.4);
        for (const d of [0.8, 5.4, 10.4]) this.line([[x + d, y - 1, 1.4], [x + d, y - 1, 4.6]], '#6d747a', 0.18);
        for (let k = 0; k < 4; k++) {
            const z = 1.95 + k * 0.78;
            for (const d of [0.8, 5.4, 10.4]) this.line([[x + d, y - w, z - 0.25], [x + d, y, z - 0.25]], BLACK, 0.1);
            for (const [s, off] of [[-w + 0.4, 0.7], [-0.4, 0]]) { const c = (k + (s < -1 ? 1 : 0)) % 2 ? YELLOW : C.white; this.hull(x - 1.8 + off, x + 13.2 + off, y + s, z, c); }
        }
        this.box(x + 11.2, x + 14, y - w, y, 0.5, 3.1, BLACK, '#0c0d0f', '#2c2f33');
        this.poly([[x + 12, y, 1.8], [x + 13.7, y, 1.8], [x + 13.7, y, 2.8], [x + 12, y, 2.8]], '#9fd3e6');
        this.poly([[x + 11.4, y, 0.8], [x + 11.9, y, 0.8], [x + 11.9, y, 2.9], [x + 11.4, y, 2.9]], YELLOW);
    }
    hull(x0, x1, y, z, color) {
        const d = x1 - x0, shape = [[0, 0.18], [0.1, 0.02], [0.3, -0.16], [0.7, -0.16], [0.9, 0.02], [1, 0.18]];
        this.poly([...shape.map(([k, h]) => [x0 + k * d, y, z + h]), [x1, y, z + 0.24], [x0, y, z + 0.24]], color, 'rgba(18,48,58,.35)');
        if (color === YELLOW) for (const k of [0.2, 0.4, 0.6, 0.8]) this.line([[x0 + k * d, y, z - 0.15], [x0 + k * d, y, z + 0.22]], BLACK, 0.07);
    }
    // somebody of the club, now and then with a drink
    member(x, y, z, seed, sits = false) {
        const r = chance(seed), r2 = chance(seed * 1.9 + 4), coat = r < 0.34 ? YELLOW : r < 0.6 ? BLACK : pick([C.white, '#c0392b', '#2b5fa8', '#7a8c5a', '#d98a3c'], r2), skin = pick(C.skin, r2);
        const lift = !this.still && r2 > 0.55 ? 0.14 * Math.max(0, Math.sin(this.now * 1.3 + seed)) : 0, h = sits ? -0.35 : 0;
        if (!sits) this.line([[x, y, z + 0.1], [x, y, z + 0.55]], '#33404d', 0.32);
        this.line([[x, y, z + 0.65 + h], [x, y, z + 1.05 + h]], coat, 0.5);
        this.dot(x, y, z + 1.45 + h, 0.24, skin);
        this.dot(x + 0.03, y, z + 1.55 + h, 0.2, pick(['#4a2c1a', '#e8c66a', '#1b1512', '#a8622c'], r));
        if (r2 > 0.4) { this.line([[x + 0.18, y, z + 0.95 + h], [x + 0.44, y, z + 1.02 + h + lift]], skin, 0.12); this.line([[x + 0.47, y, z + 0.98 + h + lift], [x + 0.47, y, z + 1.22 + h + lift]], '#f0b429', 0.15); }
    }
    raft() {
        const [x0, x1] = RAFT, back = -15.4, front = -4.9, z = 0.35;
        this.box(x0, x1, back, front, 0, z, '#7a6750', '#66553f', DECK);
        for (let y = back + 1; y < front; y += 1) this.line([[x0, y, z], [x1, y, z]], '#9c8363', 0.06);
        for (let x = x0 + 6; x < x1; x += 6) this.line([[x, back, z], [x, front, z]], '#8d7558', 0.09);
        const things = [];
        // parasols with tables, a barbecue, crates, and boats on trestles that are being worked on
        for (const [x, y, color] of [[-26, -12.6, '#c0392b'], [-18, -13, YELLOW], [-9.5, -12.4, '#c0392b'], [-1, -12.8, YELLOW]]) things.push([y, () => {
            for (const [dx, dy, s] of [[-1.3, -0.6, 1], [1.2, -0.7, 2], [-0.4, -1, 3]]) this.member(x + dx, y + dy, z, x * 3 + s, true);
            this.box(x - 1, x + 1, y - 0.4, y + 0.4, z + 0.55, z + 0.7, '#8b5e36', '#70492a', '#c08a55');
            for (const d of [-0.6, 0, 0.5]) this.line([[x + d, y, z + 0.7], [x + d, y, z + 0.95]], d ? '#f0b429' : '#3f8a4a', 0.14);
            for (const [dx, s] of [[-0.8, 4], [0.7, 5]]) this.member(x + dx, y + 0.8, z, x * 3 + s, true);
            this.line([[x, y, z + 0.5], [x, y, z + 3.2]], '#e9e2d2', 0.1);
            for (let i = 0; i < 6; i++) { const p = k => [x + 1.9 * Math.cos(k * Math.PI / 3), y + 1.9 * Math.sin(k * Math.PI / 3), z + 2.6]; this.poly([p(i), p(i + 1), [x, y, z + 3.4]], i % 2 ? C.white : color); }
        }]);
        things.push([-9.6, () => {
            const x = -23.4, y = -9.6; for (const d of [-0.4, 0.4]) this.line([[x + d, y, z], [x + d, y, z + 0.7]], '#333', 0.09);
            this.line([[x - 0.55, y, z + 0.8], [x + 0.55, y, z + 0.8]], '#2a2a2a', 0.36); for (const d of [-0.4, -0.1, 0.25]) this.dot(x + d, y, z + 1, 0.12, '#a0522d');
            for (let i = 0; i < 5; i++) { const t = ((this.still ? 0.3 : this.now * 0.4) + i / 5) % 1; this.g.globalAlpha = 0.35 * (1 - t); this.dot(x + t * 1.6 + 0.2 * Math.sin(i * 3 + t * 5), y, z + 1.2 + t * 3.4, 0.25 + t * 0.6, '#eef0ee'); } this.g.globalAlpha = 1;
            this.member(x - 1.2, y + 0.1, z, 71); this.member(x + 1.3, y - 0.2, z, 45); this.member(x + 2.1, y + 0.4, z, 18);
        }]);
        for (const [x, y] of [[-15.6, -10.6], [3.2, -10]]) things.push([y, () => { for (const k of [0, 1]) this.box(x, x + 1, y - 0.7, y, z + k * 0.42, z + 0.4 + k * 0.42, '#d9a514', '#a87c0c', '#7a4a1e'); }]);
        for (const [x, y, color, s] of [[-21, -7.1, C.white, 7], [-5.4, -8.6, YELLOW, 12]]) things.push([y, () => {
            this.member(x + 3, y - 0.7, z, s); this.member(x + 7.4, y - 0.7, z, s + 5);
            for (const d of [2, 7]) { this.line([[x + d - 0.4, y, z], [x + d + 0.4, y, z + 0.95]], '#8a939b', 0.1); this.line([[x + d + 0.4, y, z], [x + d - 0.4, y, z + 0.95]], '#8a939b', 0.1); }
            this.hull(x - 1.5, x + 10, y, z + 1.15, color); this.member(x + 5, y + 0.7, z, s + 9);
        }]);
        for (let i = 0; i < 34; i++) { const x = x0 + 1 + chance(i * 4.1) * (x1 - x0 - 2), y = back + 1 + chance(i * 7.9 + 1) * (front - back - 1.8); things.push([y, () => { this.member(x, y, z, i * 5 + 3); if (i % 3 === 0) this.member(x + 0.9, y + 0.2, z, i * 5 + 90); }]); }
        // some sit on the edge, with their feet over the water
        for (let i = 0; i < 9; i++) { const x = x0 + 2 + i * 3.8 + chance(i) * 1.5; things.push([front, () => { this.member(x, front, z, i * 13 + 200, true); this.line([[x, front, z + 0.2], [x, front + 0.3, 0.1]], '#33404d', 0.2); }]); }
        for (const [, draw] of things.sort((a, b) => a[0] - b[0])) draw();
    }

    // ---- the coach on the cycle path ----
    rider(player) {
        const shouting = this.say && this.now < this.say.until, stand = {lane: 0, color: '#e9b90c', s: {distance: Math.max(player.s.distance, 6) - (this.w < 700 ? 8 : 0)}}, shouts = this.shouts;
        this.shouts = new Set(shouting ? [stand] : []);
        const x = this.riders.get(0) ?? stand.s.distance + 4, was = this.at;
        this.at = (px, py, pz) => was.call(this, px, py + 4.9 + this.path(px), pz);        // coaches() rides along the Bosbaan: here that road lies somewhere else
        super.coaches(1e5, [stand], player);
        delete this.at; this.shouts = shouts;
    }
    bubble() {
        const x = this.riders.get(0);
        if (!this.say || this.now > this.say.until || x === undefined) return;
        const g = this.g, size = clamp(1.05 * this.scale, 15, 24), [cx, cy] = this.at(x + 1, this.path(x), 2.9);
        g.font = `700 ${size}px "Barlow Condensed","Arial Narrow",sans-serif`;
        const w = g.measureText(this.say.words).width + size, h = size * 1.5, left = clamp(cx + 4, 8, this.w - w - (this.w < 700 ? 90 : 290)), top = Math.max(cy - h - size * 0.5, 8);
        g.fillStyle = C.white; g.beginPath(); g.roundRect(left, top, w, h, 7); g.fill();
        g.beginPath(); g.moveTo(clamp(cx + 6, left + 6, left + w - 20), top + h - 1); g.lineTo(cx, cy); g.lineTo(clamp(cx + 20, left + 18, left + w - 6), top + h - 1); g.fill();
        g.fillStyle = C.ink; g.textAlign = 'left'; g.fillText(this.say.words, left + size / 2, top + h * 0.7);
    }

    // ---- anglers: they lift their rod when a boat comes by ----
    angler(i, far) {        // every place along the canal: is somebody there?
        const x = i * 7.5 + 3, r = chance(i * 8.3 + (far ? 1 : 40));
        return r < (far ? 0.2 : 0.26) && x > 84 && !(this.geldrop && Math.abs(x - this.geldrop) < 12) ? x : null;
    }
    anglers(far, boats) {
        for (let i = Math.floor((this.from - 8) / 7.5); i < (this.to + 8) / 7.5; i++) {
            const x = this.angler(i, far); if (x === null) continue;
            const side = far ? 1 : -1, y = far ? FAR - 1 : NEAR + 1, r = chance(i * 3.3 + (far ? 7 : 1)), p = (a, b, c) => [x + a, y + b * side, c];
            const close = Math.min(...boats.map(b => Math.abs(b.s.distance - 6 - x)), ...this.trainers.map(t => Math.abs(t.mirror - t.boat.s.distance + 6 - x))), up = smooth((19 - close) / 8);
            if (r > 0.45) {           // a green umbrella against the leaves
                this.line([p(-0.5, -0.6, 0), p(-0.3, -0.6, 2.5)], '#cfd3cf', 0.08);
                for (let k = 0; k < 6; k++) { const q = j => p(-0.3 + 1.7 * Math.cos(j * Math.PI / 3), -0.6 + 1.7 * Math.sin(j * Math.PI / 3), 2.15); this.poly([q(k), q(k + 1), p(-0.3, -0.6, 2.9)], k % 2 ? '#3d6a45' : '#33583a'); }
            }
            this.box(x + 0.8, x + 1.4, y - 0.3, y + 0.3, 0, 0.4, '#3b78a8', '#2a5a80', '#7fb2d4');       // the bucket
            this.box(x - 0.4, x + 0.35, y - 0.35, y + 0.25, 0, 0.5, '#5a6b4a', '#46543a', '#6d7f5b');
            this.line([p(0, 0.1, 0.6), p(0.1, 0.65, 0.55), p(0.1, 0.75, 0.05)], '#3e4a3a', 0.24);
            this.line([p(0, 0, 0.7), p(0, 0.05, 1.25)], pick(['#55683f', '#6b5b3c', '#3f5866'], r * 3 % 1), 0.52);
            this.dot(...p(0, 0.05, 1.65), 0.25, pick(C.skin, r)); this.line([p(-0.25, 0.05, 1.8), p(0.27, 0.05, 1.8)], '#4a5a35', 0.12); this.dot(...p(0, 0.05, 1.88), 0.18, '#4a5a35');
            // the rod, the line and the float
            const tip = p(0.4, 4.6 - 3.2 * up, 1.9 + 3.6 * up), hand = p(0.15, 0.5, 1.05), bob = this.still ? 0 : 0.05 * Math.sin(this.now * 2 + x);
            this.line([p(0, 0.05, 1.15), hand], pick(['#55683f', '#6b5b3c', '#3f5866'], r * 3 % 1), 0.15);
            this.line([hand, tip], '#2e2a26', 0.07);
            const float = up > 0.4 ? [tip[0], tip[1], tip[2] - 1.6] : p(0.5, 5, 0.1 + bob);
            this.line([tip, float], '#ffffffb0', 0.03); if (up <= 0.4) this.flat(float[0], float[1], 0.3, C.foam, 0.35);
            this.dot(...float, 0.13, '#e2412f');
        }
    }

    nearBank() {
        const a = this.from - 20, b = this.to + 20;
        this.strip(a, b, NEAR, NEAR + 40, GRASS); this.strip(a, b, NEAR - 0.05, NEAR + 0.5, '#6d7038');
        for (let i = Math.floor(a / 0.8); i < b / 0.8; i++) { const r = chance(i * 4.3); this.flat(i * 0.8 + r, NEAR + 0.9 + 16 * chance(i * 7.7), 0.17, pick(LEAVES, r), 0.8); }
        this.reeds(a, b, () => NEAR, 0.45);
        this.anglers(false, this.boatsNow);
        for (let i = Math.floor(a / 6.5); i < b / 6.5; i++) {
            const r = chance(i * 9.7 + 6), x = i * 6.5 + r * 4;
            if (r > 0.18 && !(this.geldrop && Math.abs(x - this.geldrop) < 7) && Math.abs(x - WHITE) > 7) this.tree(x, NEAR + 11.5 + 5 * r, 2.4 + r, 1.7 + 0.7 * r, i * 13 + 2);
        }
    }
    animals(boats, player, dt) { this.boatsNow = boats; super.animals(boats, player, dt); }

    // ---- bridges, over the boats ----
    cables() {
        if (this.seen(WHITE - 6, WHITE + 6)) this.whiteBridge(WHITE);
        if (this.geldrop && this.seen(this.geldrop - 16, this.geldrop + 8)) this.narrowBridge(this.geldrop);
    }
    // the white bridge beside the club: a low arch with railings like branches
    whiteBridge(x0) {
        const from = FAR - 2.5, to = NEAR + 2.5, n = 24, y = i => from + (to - from) * i / n, z = i => 1.6 + 2.7 * Math.sin(Math.PI * i / n), white = '#f7f5ee', all = Array.from({length: n + 1}, (_, i) => i);
        const rail = x => {
            for (let i = 0; i < n; i++) {
                const r = chance(i * 3.3 + 1), m = 0.35 + 0.4 * r, p = (k, h) => [x, y(i + k), z(i + k) + h];
                this.line([p(0, 0), p(m, 0.62), p(1, 1.25)], white, 0.13); this.line([p(m, 0.62), p(r > 0.5 ? 0.1 : 0.4, 1.25)], white, 0.11); this.line([p(m, 0.62), p(0.95, 0)], white, 0.11);
            }
            this.line(all.map(i => [x, y(i), z(i) + 1.25]), white, 0.2); this.line(all.map(i => [x, y(i), z(i)]), white, 0.26);
        };
        this.g.globalAlpha = 0.25; this.strip2(x0 - 1.6, x0 + 1.6, FAR, NEAR); this.g.globalAlpha = 1;
        for (const [a, b] of [[from - 1, from + 1.2], [to - 1.2, to + 1]]) this.box(x0 - 1.8, x0 + 1.8, a, b, 0, 1.9, '#d9d5c8', '#bdb8a8', '#e8e4d8');
        rail(x0 + 1.5);
        this.poly([...all.map(i => [x0 - 1.5, y(i), z(i)]), ...all.slice().reverse().map(i => [x0 + 1.5, y(i), z(i)])], '#bdb5a5');
        this.poly([...all.map(i => [x0 - 1.5, y(i), z(i)]), ...all.slice().reverse().map(i => [x0 - 1.5, y(i), z(i) - 0.45])], '#dedacd');
        for (const [i, s] of [[8, 31], [9, 66], [16, 12]]) this.member(x0 - 0.4, y(i), z(i), s);
        rail(x0 - 1.5);
    }
    strip2(x0, x1, y0, y1) { this.poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], '#0b2a2c'); }
    // the bridge of Geldrop: one boat wide, with a green railing and wooden beams to guide you in
    narrowBridge(x0) {
        const a = -2.2, b = NEAR + 0.1, z = 4, green = TEAL;
        this.g.globalAlpha = 0.35; this.strip2(x0 - 1.7, x0 + 1.7, a, b); this.g.globalAlpha = 1;
        const post = (y, side) => {
            for (const d of [-9, -6, -3]) this.line([[x0 + d, y + side * (-d - 3) * 0.18, -0.2], [x0 + d, y + side * (-d - 3) * 0.18, 1.5]], '#5a4632', 0.4);
            for (const h of [0.6, 1.2]) this.line([[x0 - 9.6, y + side * 1.15, h], [x0 - 2, y, h]], '#8a6d4c', 0.24);
        };
        this.box(x0 - 2, x0 + 2, FAR - 4, a, 0, z - 0.4, '#a9a69c', '#8b887f', '#b9b5a8');
        post(a, -1);
        this.box(x0 - 2, x0 + 2, b, b + 6, 0, z - 0.4, '#a9a69c', '#8b887f', '#b9b5a8');
        const rail = x => { for (const h of [0.4, 0.8, 1.2]) this.line([[x, FAR - 4, z + h], [x, b + 6, z + h]], green, h > 1 ? 0.2 : 0.13); for (let y = FAR - 4; y <= b + 6; y += 2.5) this.line([[x, y, z], [x, y, z + 1.2]], green, 0.17); };
        rail(x0 + 1.9);
        this.box(x0 - 2, x0 + 2, FAR - 4, b + 6, z - 0.45, z, '#8f8c83', '#77746c', '#a39f94');
        for (const [y, s] of [[-0.5, 31], [1, 77], [2.1, 9], [6.4, 50]]) this.member(x0 - 0.6, y, z, s);
        rail(x0 - 1.9);
        this.sign(x0 - 2.1, 3.9, z - 0.15, 1, 'GELDROP', '#1f5fae', C.white, 3.6);
    }
    birds() {
        // leaves come down all the time
        const t = this.still ? 0 : this.now;
        for (let i = 0; i < 34; i++) {
            const r = chance(i * 2.9), fall = (t * (0.7 + 0.5 * r) + r * 9) % 9, wide = 76, x = this.camera - 38 + (((i * 41.3 + t * 0.9 - this.camera) % wide) + wide) % wide, swing = Math.sin(t * 2.2 + i) * 0.6;
            this.dot(x + swing, -14 + chance(i * 5.1) * 32, 9 - fall, 0.13 + 0.07 * r, pick(LEAVES, r * 3 % 1));
        }
        this.bubble();
    }
}
Object.assign(ThetaView.prototype, {lanes: 1, middle: LANE / 2, edge: FAR - 5, near: NEAR, card: 0, mirror: null, rigid: null, geldrop: null});
window.ThetaView = ThetaView;
})();
