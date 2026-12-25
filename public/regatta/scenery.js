// Everything around the rowers: the Bosbaan with its banks, buildings and bridge, the umpire's launch,
// coaches on bikes, animals, wind and waves. Adds to the View of view.js; nothing here changes the race.
(function() {
const {SCALE} = Course;
const View = RegattaView.prototype, C = RegattaColors, {LANE} = RegattaView, {clamp, smooth} = Rowing;
const WIDE = 6 * LANE, EDGE = -2.2, ROAD = -4.9, NEAR = WIDE + 5.5;
const COATS = [C.red, C.yellow, C.white, '#2b5fa8', '#f08a3c', '#7a3f8c'];
const ZINC = '#c3ccd0', ZINC_DARK = '#9aa7ad', GLASS = '#9fd3e6', BRICK = '#a65a3c';
// where things stand, in metres from the finish
const BRIDGE = View.BRIDGE = -200 * SCALE, GREEN = [-112, -64], BOATHOUSE = [-54, -16], TOWER = [-3.5, 3.5], STAND = [9, 37];
const chance = n => Math.abs(Math.sin(n * 127.1 + 311.7) * 43758.5) % 1;

Object.assign(View, {
    // a new race: new animals, everybody back to their place
    populate(goal) {
        this.riders = new Map();
        this.ducks = [];
        for (let x = 25; x < goal + 30; x += 28 + 45 * Math.random()) {
            const line = (this.lanes === 6 ? [-1, 1, 2, 4, 5, 6.35] : [-1, 1, 2.4])[Math.floor(Math.random() * (this.lanes === 6 ? 6 : 3))];
            const n = 2 + Math.floor(Math.random() * 4);
            for (let i = 0; i < n; i++) this.ducks.push({x: x + i * 1.1 + Math.random() * 0.4, y: line < 0 ? -1.1 : line * LANE + (i % 2) * 0.5 - 0.2, z: 0, drake: i % 2 === 0, fly: 0, turn: Math.random() * 6});
        }
    },
    seen(a, b = a) { return b > this.from && a < this.to; },
    // a building: you see its front (to the water), its left side and its roof
    box(x0, x1, y0, y1, z0, z1, front, side, top) {
        this.poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], top);
        this.poly([[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], side);
        this.poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], front);
    },
    person(x, y, z, seed, cheer = 0) {
        const r = chance(seed), up = cheer * Math.max(0, Math.sin(this.now * 7 + r * 20)) * 0.3;
        this.line([[x, y, z + 0.2 + up], [x, y, z + 0.75 + up]], COATS[Math.floor(r * 6)], 0.5);
        this.dot(x, y, z + 1.2 + up, 0.25, C.skin[Math.floor(r * 60) % 6]);
        if (cheer && r > 0.6) this.line([[x, y, z + 0.8 + up], [x + 0.35, y, z + 1.6 + up]], C.skin[Math.floor(r * 60) % 6], 0.14);
    },
    pennant(x, y, z, height, color) {
        const w = this.weather, long = 0.8 + 0.25 * Math.min(4, w ? w.speed : 1), way = w && w.x < 0 ? -1 : 1;
        this.line([[x, y, z], [x, y, z + height]], C.white, 0.12);
        const wave = i => this.still ? 0 : 0.14 * i * Math.sin(this.now * 6 - i * 1.6 + x);
        const top = [0, 1, 2].map(i => [x + way * long * i / 2, y, z + height + wave(i)]);
        this.poly([...top, ...top.map(([a, b, c]) => [a, b, c - 0.7]).reverse()], color);
    },

    // ---- water, wind and waves ----
    waves(time) {
        const w = this.weather, speed = w ? w.speed : 0.6, wx = w ? w.x : 0.6, wy = w ? w.y : 0, chop = w ? w.chop : 0.1;
        const t = this.still ? 0 : time, dx = wx * 0.35 * t, dy = wy * 0.35 * t, g = this.g;
        // gusts: dark patches that travel with the wind
        if (w && w.speed > 0.9) for (let x = Math.floor(this.from / 5) * 5; x < this.to; x += 5) {
            const gust = w.gust(x, this.raceTime);
            if (gust < 0.3) continue;
            for (let k = 0; k < 7; k++) this.flat(x + chance(k + Math.round(x)) * 3, k * LANE + 2, 3.6, C.deep, 0.75 * (gust - 0.3) * Math.min(1, w.speed / 3));
        }
        // short crests, square to the wind; higher and with white tops when it blows harder
        const cx = -wy / speed, cy = wx / speed, high = 10 * LANE;
        for (let i = Math.floor((this.from - dx) / 3); i < (this.to - dx) / 3; i++) {
            for (let k = 0; k < 10; k++) {
                const r = chance(i + k * 2.4), x = i * 3 + r * 3 + dx;
                const y = (((k + (r * 17) % 1) * LANE + dy) % high + high) % high - LANE;
                if (y < this.edge || y > this.near) continue;
                const len = (0.35 + 0.5 * r) * (1 + 0.8 * chop), top = chop > 0.6 && r > 1.25 - 0.45 * chop;
                g.globalAlpha = top ? 0.8 : 0.18 + 0.2 * ((r * 7) % 1) + 0.25 * chop;
                this.line([[x - cx * len, y - cy * len], [x + wx / speed * 0.25 * chop, y + wy / speed * 0.25 * chop], [x + cx * len, y + cy * len]],
                    top ? C.white : C.ripple, 0.06 + 0.06 * chop);
            }
        }
        g.globalAlpha = 1;
    },

    // ---- the far bank ----
    farBank(goal, boats, player) {
        const a = this.from - 20, b = this.to + 20;
        this.poly([[a, EDGE], [b, EDGE], [b, EDGE - 60], [a, EDGE - 60]], C.bank);
        const built = [[...GREEN], [...BOATHOUSE], [...TOWER], [...STAND]].map(([p, q]) => [goal + p - 3, goal + q + 3]);
        const sway = this.still || !this.weather ? 0 : 0.03 * this.weather.speed;
        // the wood of the Amsterdamse Bos, from the back to the front
        for (let row = 5; row >= 0; row--) {
            const base = EDGE - 7 - row * 3.6;
            for (let i = Math.floor(a / 5); i < b / 5; i++) {
                const r = chance(i * 3.1 + row * 17), x = i * 5 + r * 4 + row * 1.7, y = base - r * 2;
                if (row < 4 && built.some(([p, q]) => x > p && x < q) || row === 0 && r < 0.35 || Math.abs(x - goal - BRIDGE) < 7) continue;
                const s = sway * Math.sin(this.now * 1.7 + x), big = 1.15 + r * 0.7;
                this.line([[x, y, 0], [x, y, 1.6]], '#7a5a3a', 0.3);
                this.dot(x + s, y, 2.3 + big * 0.4, big, r > 0.5 ? C.tree : '#356b3c');
                this.dot(x - 0.35 + s * 1.4, y, 2.9 + big * 0.5, big * 0.6, C.treeLight);
            }
        }
        this.greenTerrace(goal + GREEN[0], goal + GREEN[1]);
        this.boathouse(goal + BOATHOUSE[0], goal + BOATHOUSE[1]);
        this.tower(goal);
        this.stand(goal + STAND[0], goal + STAND[1]);
        if (this.seen(-12, 4)) {       // the start hut
            this.box(-3, 1, -11, -8, 0, 2.6, C.white, ZINC_DARK, ZINC);
            this.poly([[-2.4, -8, 1.1], [0.4, -8, 1.1], [0.4, -8, 2.1], [-2.4, -8, 2.1]], GLASS);
        }
        // the cycle road and the grass verge
        this.poly([[a, ROAD + 0.9], [b, ROAD + 0.9], [b, ROAD - 0.9], [a, ROAD - 0.9]], C.path);
        this.line([[a, EDGE], [b, EDGE]], '#6b8f45', 0.35);
        for (let i = Math.floor(a / 2.3); i < b / 2.3; i++) {    // reeds
            const r = chance(i * 5.3), x = i * 2.3 + r;
            if (r < 0.45 || x > goal - 60 || Math.abs(x - goal - BRIDGE) < 5) continue;
            for (const d of [0, 0.25, 0.5]) this.line([[x + d, EDGE + 0.15, 0], [x + d + 0.1 + sway * Math.sin(this.now * 2 + x), EDGE + 0.15, 0.8 + r * 0.5]], '#a9b85a', 0.08);
        }
        this.drawbridge(goal, false);
        this.coaches(goal, boats, player);
        this.drawbridge(goal, true);
        // metres on the full course: a 500 m race starts at the 1500 m mark
        for (let metres = 2000; metres >= 0; metres -= 250) {
            const x = goal - (2000 - metres) * SCALE;
            if (x < -1 || x < a || x > b) continue;
            const at = x - 2.6;      // beside the pole of the cable
            for (const d of [-1, 1]) this.line([[at + d, EDGE - 0.6, 0], [at + d, EDGE - 0.6, 1]], C.ink, 0.16);
            this.sign(at, EDGE - 0.6, 2.1, 2.9, metres);
        }
    },
    // grass steps with people on them
    greenTerrace(x0, x1) {
        if (!this.seen(x0, x1)) return;
        for (let row = 3; row >= 0; row--) {
            const y = -8 - row * 1.5, z = 0.5 + row * 0.6;
            this.box(x0 + row, x1 - row, y - 1.5, y, 0, z, '#6f9c43', '#5d8738', C.grass);
            for (let x = x0 + row + 1.5; x < x1 - row - 1; x += 1.3) if (chance(x + row * 7) > 0.5) this.person(x, y - 0.6, z - 0.2, Math.round(x * 3) + row, 0.4);
        }
    },
    // the listed boathouse, with standing room on its roof
    boathouse(x0, x1) {
        if (!this.seen(x0, x1)) return;
        this.box(x0, x1, -15, -8, 0, 2.7, BRICK, '#84452d', '#d9d2c2');
        for (let x = x0 + 1.5; x < x1 - 3; x += 4.6) {
            this.poly([[x, -8, 0], [x + 3.2, -8, 0], [x + 3.2, -8, 2], [x, -8, 2]], '#2f5d46');
            this.line([[x + 1.6, -8, 0.05], [x + 1.6, -8, 1.95]], '#e9e2d0', 0.07);
        }
        for (let row = 2; row >= 0; row--) {
            const y = -9.3 - row * 1.5, z = 2.7 + row * 0.55;
            if (row) this.box(x0 + 1, x1 - 1, y - 0.8, y + 0.7, 2.7, z, '#cfc7b4', '#b3aa95', '#e4ddcc');
            for (let x = x0 + 2; x < x1 - 1; x += 1.05) if (chance(x * 1.7 + row) > 0.25) this.person(x, y, z, Math.round(x * 5) + row * 3, 1);
        }
        this.line([[x0, -8.1, 3.5], [x1, -8.1, 3.5]], C.white, 0.1);
        for (let x = x0; x <= x1; x += 3.8) this.line([[x, -8.1, 2.7], [x, -8.1, 3.5]], C.white, 0.08);
        for (let i = 0; i < 4; i++) this.pennant(x0 + 2 + i * (x1 - x0 - 4) / 3, -14.5, 2.7, 3.4, [C.red, C.white, '#2b5fa8', C.yellow][i]);
    },
    // The finish tower by Mecanoo (2005): two rectangular volumes of different heights, glass to the water, zinc on the other sides.
    // Below the jury on two floors, above them the speaker.
    tower(goal) {
        const [x0, x1] = TOWER.map(x => x + goal);
        if (!this.seen(x0, x1 + 3)) return;
        const windows = (a, b, y, z0, z1, n) => {
            this.poly([[a, y, z0], [b, y, z0], [b, y, z1], [a, y, z1]], GLASS);
            for (let i = 0; i <= n; i++) this.line([[a + (b - a) * i / n, y, z0], [a + (b - a) * i / n, y, z1]], ZINC_DARK, 0.09);
        };
        this.box(x0 + 2.4, x1, -13, -9, 4.4, 8, ZINC, ZINC_DARK, '#dbe2e5');       // the speaker
        windows(x0 + 2.7, x1 - 0.3, -9, 5.5, 7.6, 3);
        this.box(x0, x1, -13, -7.6, 0, 4.4, ZINC, ZINC_DARK, '#dbe2e5');           // the jury
        windows(x0 + 0.3, x1 - 0.3, -7.6, 0.4, 2, 5);
        windows(x0 + 0.3, x1 - 0.3, -7.6, 2.5, 4.1, 5);
        for (const i of [1, 2, 4]) this.person(x0 + i * 1.3, -7.7, 2.3, i * 9);
        this.person(x1 - 2, -9.1, 5.4, 77);
        for (const d of [0.7, 1.5]) {           // loudspeakers
            this.box(x0 + d, x0 + d + 0.5, -9, -8.4, 4.4, 5.2, C.ink, '#0b2028', '#33525c');
        }
        this.pennant(x1 - 0.4, -12.6, 8, 2.4, C.red);
    },
    // the big grandstand for the last metres
    stand(x0, x1) {
        if (!this.seen(x0, x1)) return;
        for (let row = 5; row >= 0; row--) {
            const y = -8 - row * 1.1, z = 0.6 + row * 0.7;
            this.box(x0, x1, y - 1.1, y, 0, z, '#cfd8da', '#aab6ba', '#e3e9ea');
            for (let x = x0 + 0.8; x < x1 - 0.4; x += 1.02) if (chance(x * 2.3 + row * 5) > 0.12) this.person(x, y - 0.5, z - 0.2, Math.round(x * 7) + row, 1);
        }
        for (let i = 0; i < 5; i++) this.pennant(x0 + i * (x1 - x0) / 4, -14.8, 4.5, 3, COATS[i]);
    },
    // a yellow square with black figures; the words lean with the sign
    sign(x, y, z, size, words, fill = C.yellow, ink = '#111', long = 1) {
        const h = size / 2, g = this.g, [a, b] = this.at(x, y, z), [c, d] = this.at(x + 1, y, z);
        const w = h * long;
        this.poly([[x - w, y, z - h * 0.9], [x + w, y, z - h * 0.9], [x + w, y, z + h * 0.9], [x - w, y, z + h * 0.9]], fill, C.ink);
        g.save();
        g.transform((c - a) / this.scale, (d - b) / this.scale, 0, 0.9, a, b);
        g.font = `700 ${size * (long > 1 ? 0.95 : String(words).length > 1 ? 0.5 : 0.95) * this.scale}px "Barlow Condensed", "Arial Narrow", sans-serif`;
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
        g.fillText(words, 0, size * 0.05 * this.scale);
        g.restore();
    },
    // a cable over the water every 500 m, with a number above every lane
    cables(goal) {
        for (let x = goal; x > -1; x -= 500 * SCALE) {
            if (!this.seen(x - 10, x + 10)) continue;
            const from = -3.3, to = NEAR + 0.8, high = y => 6.6 - 0.9 * Math.sin(Math.PI * (y - from) / (to - from));
            for (const y of [from, to]) this.line([[x, y, 0], [x, y, 6.8]], '#e9eef0', 0.24);
            this.line(Array.from({length: 13}, (_, i) => { const y = from + (to - from) * i / 12; return [x, y, high(y)]; }), C.ink, 0.07);
            for (let lane = 0; lane < 6; lane++) {
                const y = (lane + 0.5) * LANE, swing = this.still || !this.weather ? 0 : 0.03 * this.weather.speed * Math.sin(this.now * 2 + lane), z = high(y);
                this.line([[x, y, z], [x + swing, y, z - 0.5]], C.ink, 0.07);
                this.sign(x + swing, y, z - 1.2, 1.7, lane + 1);
            }
        }
    },

    // every boat has its own coach, in the colour of the boat, with a megaphone
    coaches(goal, boats, player) {
        const moving = !this.still;
        for (const boat of boats) {
            // six bikes don't fit side by side, so each has its own distance to its boat
            const i = boat.lane, wander = moving ? Math.sin(this.now * 0.4 + i * 2) * 0.4 : 0;
            const target = Math.min(boat.s.distance - 1 + (2.5 - i) * 2.1 + wander, goal + 8 - i * 2.1), was = this.riders.get(boat.lane) ?? target;
            const x = was + (target - was) * Math.min(1, this.dt * 4), y = ROAD + (i % 2 ? 0.4 : -0.35), s = 1.25;
            this.riders.set(boat.lane, x);
            if (!this.seen(x - 2, x + 2)) continue;
            const high = this.deck(goal, x), p = (a, b) => [x + a * s, y, high + b * s], turn = x / 0.42 / s + i;
            for (const wheel of [-0.55, 0.55]) {
                const [cx, cy] = this.at(...p(wheel, 0.36)), g = this.g;
                g.beginPath(); g.arc(cx, cy, 0.34 * s * this.scale, 0, 7); g.strokeStyle = C.ink; g.lineWidth = 0.08 * this.scale; g.stroke();
            }
            this.line([p(-0.55, 0.36), p(-0.25, 0.85), p(0.4, 0.85), p(0.55, 0.36)], COATS[(i + 2) % 6], 0.1);
            this.line([p(-0.25, 0.85), p(0, 0.36), p(0.4, 0.85), p(0.45, 1.1)], COATS[(i + 2) % 6], 0.1);
            for (const half of [0, Math.PI]) {
                const fx = Math.cos(turn + half) * 0.17, fz = 0.36 - Math.sin(turn + half) * 0.17;
                this.line([p(-0.28, 1), p(0.12 + fx * 0.6, 0.72 + (fz - 0.36) * 0.6), p(fx, fz)], C.ink, 0.17);
            }
            const coat = boat.color;
            this.line([p(-0.28, 1.05), p(0, 1.6)], coat, 0.42);
            this.line([p(0, 1.52), p(0.42, 1.15)], coat, 0.15);
            this.dot(...p(0.08, 1.9), 0.27, C.skin[(i * 2 + 1) % 6]);
            this.dot(...p(0.04, 1.98), 0.23, [C.white, C.ink, '#2b5fa8', C.white, '#8a5a2c', C.red][i]);
            {
                this.line([p(0, 1.55), p(0.35, 1.8)], coat, 0.15);
                this.poly([p(0.3, 1.88), p(0.3, 1.74), p(0.8, 1.6), p(0.8, 2.02)], C.white, C.ink);
                if (this.shouts?.has?.(boat)) for (const r of moving && this.now * 5 % 1 < 0.4 ? [1] : [1, 1.2, 1.4]) this.line([p(r, 1.65), p(r + 0.08, 1.81), p(r, 1.97)], C.white, 0.08);
            }
        }
    },

    // ---- on the water ----
    animals(boats, player, dt) {
        const drawn = new Set();
        for (const boat of boats) for (const a of boat.s.animals) {
            if (a.hit || !this.seen(a.x)) continue;
            if (boat !== player && (drawn.has(a) || player.s.animals.includes(a))) continue;     // two lanes share it: once, with your ring
            drawn.add(a);
            const y = a.line * LANE, ahead = a.x - boat.s.distance;
            const danger = boat === player && ahead < 26 && boat.s.willHit(a);
            if (boat === player && ahead < 26 && boat.s.bladeAt - a.x < 3) {
                const [cx, cy] = this.at(a.x, y), R = (danger ? 1.15 + (this.still ? 0 : 0.1 * Math.sin(this.now * 14)) : 1) * this.scale, g = this.g;
                g.beginPath(); g.ellipse(cx, cy, R, R * 0.72, 0, 0, 7);
                g.fillStyle = danger ? '#e2412f90' : '#ffffff30'; g.fill();
                g.strokeStyle = danger ? C.white : '#ffffffb0'; g.lineWidth = Math.max(1.5, 0.1 * this.scale); g.stroke();
                if (danger) this.text('!', a.x, y, 1.5, C.white, 1.9);
            }
            // a blade that sweeps past makes it duck
            const near = boats.some(b => b.s.phase === 'drive' && b.s.animals.includes(a) && Math.abs(b.s.bladeAt - a.x) < 1.3);
            a.down = clamp((a.down || 0) + (near ? 6 : -1.5) * dt, 0, 1);
            if (a.down > 0) this.flat(a.x, y, 0.5 + 0.5 * a.down, C.foam, 0.35 * a.down);
            this.g.globalAlpha = 1 - 0.85 * a.down;
            this.crabAt(a.x, y, -0.3 * a.down, danger);
            this.g.globalAlpha = 1;
        }
        for (const d of this.ducks) {
            if (!this.seen(d.x) || d.fly > 4) continue;
            if (!d.fly && boats.some(b => Math.abs((b.lane + 0.5) * LANE - d.y) < 5 && d.x - b.s.distance < 7 && d.x - b.s.distance > -14)) { d.fly = 0.01; this.splash(d.x, d.y, 4); }
            if (d.fly) { d.fly += dt; d.x += 9 * dt; d.y += (d.y < this.middle ? -3 : 3) * dt; d.z += 2.6 * dt; }
            const bob = this.still || d.fly ? 0 : 0.04 * Math.sin(this.now * 2.5 + d.turn), z = d.z + bob, x = d.x + (d.fly || this.still ? 0 : 0.3 * Math.sin(this.now * 0.3 + d.turn));
            if (d.fly) this.flat(x, d.y, 0.3, C.deep, 0.5);
            this.line([[x - 0.32, d.y, z + 0.2], [x + 0.2, d.y, z + 0.16]], d.drake ? '#b9b4a8' : '#8a6a45', 0.34);
            this.line([[x + 0.22, d.y, z + 0.2], [x + 0.3, d.y, z + 0.42]], d.drake ? C.white : '#8a6a45', 0.13);
            this.dot(x + 0.32, d.y, z + 0.5, 0.15, d.drake ? '#1f7049' : '#6e5030');
            this.line([[x + 0.42, d.y, z + 0.48], [x + 0.56, d.y, z + 0.46]], '#f0a020', 0.09);
            if (d.fly) { const f = Math.sin(d.fly * 28) * 0.5; for (const side of [-1, 1]) this.line([[x, d.y, z + 0.25], [x - 0.15, d.y + side * 0.7, z + 0.25 + f]], '#6e5a48', 0.2); }
        }
    },
    crabAt(x, y, z, angry) {
        const t = this.still ? 0 : this.now, bob = 0.05 * Math.sin(t * 3 + x), snap = angry ? 0.12 * Math.abs(Math.sin(t * 12)) : 0.05;
        const p = (a, b, c = 0) => [x + a, y + b, z + 0.12 + bob + c], shell = '#e8622c', dark = '#a83c17';
        for (const side of [-1, 1]) {
            for (const l of [-0.25, 0, 0.25]) this.line([p(side * 0.3, l), p(side * 0.62, l * 1.7 + 0.05 * Math.sin(t * 9 + l * 9)), p(side * 0.75, l * 2 + 0.12)], dark, 0.08);
            const claw = p(side * 0.55, 0.38, 0.35);
            this.line([p(side * 0.3, 0.25), p(side * 0.6, 0.35, 0.15), claw], dark, 0.12);
            this.line([claw, [claw[0] - side * (0.05 + snap), claw[1], claw[2] + 0.3]], shell, 0.16);
            this.line([claw, [claw[0] + side * (0.08 + snap), claw[1], claw[2] + 0.28]], shell, 0.16);
        }
        this.line([p(-0.22, 0), p(0.22, 0)], dark, 0.72);
        this.line([p(-0.22, 0, 0.1), p(0.22, 0, 0.1)], shell, 0.62);
        for (const side of [-1, 1]) { this.dot(...p(side * 0.16, 0.2, 0.4), 0.11, C.white); this.dot(...p(side * 0.16, 0.22, 0.4), 0.05, C.ink); }
    },
    // the waves the launch leaves behind roll out to both sides
    trail(launch) {
        const {LAUNCH} = Course, end = launch.x - 3, g = this.g;
        const stripe = (a, b, width) => {         // square ends, or you see where two pieces meet
            g.beginPath(); g.moveTo(...this.at(...a)); g.lineTo(...this.at(...b));
            g.lineCap = 'butt'; g.lineWidth = width * this.scale; g.strokeStyle = C.foam; g.stroke();
        };
        for (const [behind, strong] of [[0, 1], [1.1, 0.6], [2.2, 0.35]]) for (const side of [-1, 1]) {
            let last = null;
            for (let x = Math.max(Math.floor(this.from), -14); x < end; x += 2) {
                const at = launch.trail.get(x);
                if (!at) { last = null; continue; }
                const age = launch.time - at.time - behind, out = age * LAUNCH.spread, y = at.y + side * (0.8 + out);
                const shown = age > 0 && y > this.edge && y < this.near ? Math.min(0.9, 1.5 * at.power * strong * Math.exp(-age / LAUNCH.fade * 1.4)) : 0;
                if (last && shown > 0.03) { this.g.globalAlpha = shown; stripe(last, [x, y], 0.13 + 0.22 * at.power); }
                last = shown > 0.03 ? [x, y] : null;
            }
        }
        this.g.globalAlpha = 1;
    },
    // the umpire follows the race: red flag for a false start, white for a good one
    umpire(launch, flag) {
        const x = launch.x, y = launch.y, run = clamp(launch.speed / 7, 0, 1);
        if (!this.seen(x - 12, x + 5)) return;
        const bob = this.still ? 0 : 0.05 * Math.sin(this.now * 2.2) * (1 + 2 * (this.weather ? this.weather.chop : 0)), p = (a, b, c = 0) => [x + a, y + b, c + bob];
        this.g.globalAlpha = 0.45 * run;
        for (const side of [-1, 1]) this.line([p(3, side * 0.3), p(-3, side * 1.2)], C.foam, 0.22);
        this.line([p(-3, 0), p(-4 - 6 * run, 0)], C.foam, 0.7);
        this.g.globalAlpha = 1;
        const shape = [[3.6, 0], [2.6, 0.7], [1, 1], [-3, 1]], ring = z => [...shape.map(([a, b]) => p(a, b, z)), ...shape.map(([a, b]) => p(a, -b, z)).reverse()];
        this.poly([...shape.map(([a, b]) => p(a, b, 0.9)), ...shape.map(([a, b]) => p(a * 0.96, b * 0.9, 0)).reverse()], '#c9d3d6');
        this.poly([p(-3, -1, 0.9), p(-3, 1, 0.9), p(-2.9, 0.9, 0), p(-2.9, -0.9, 0)], '#aab6ba');
        this.poly(ring(0.9), C.white);
        this.poly([p(1.2, 0.75, 0.92), p(1.2, -0.75, 0.92), p(-2.7, -0.75, 0.92), p(-2.7, 0.75, 0.92)], '#7d6a4c');
        this.line([p(3.2, 0.55, 0.62), p(1, 1, 0.6), p(-3, 1, 0.6)], '#e2412f', 0.14);
        this.box(x - 3.5, x - 2.9, y - 0.3, y + 0.3, 0.3, 1.4, C.ink, '#0b2028', '#33525c');      // the engine
        this.poly([p(1.2, -0.8, 0.9), p(1.2, 0.8, 0.9), p(0.8, 0.7, 1.9), p(0.8, -0.7, 1.9)], '#9fd3e6b0', C.white);
        // the driver sits, the umpire stands in front
        this.line([p(-1.6, 0, 1.2), p(-1.5, 0, 2)], '#2b5fa8', 0.62); this.dot(...p(-1.5, 0, 2.5), 0.32, C.skin[1]); this.dot(...p(-1.55, 0, 2.6), 0.28, C.white);
        this.referee(x + 0.1, y, 0.9 + bob, flag);
    },
    referee(x, y, top, flag) {
        const time = this.now, still = this.still;
        for (const side of [-0.18, 0.18]) this.line([[x + side, y, top + 0.1], [x + side, y, top + 1.2]], '#d8cfb8', 0.3);
        this.line([[x, y, top + 1.35], [x, y, top + 2.1]], C.ink, 0.72);
        this.line([[x - 0.35, y, top + 2.2], [x - 0.6, y, top + 1.4]], C.ink, 0.24);
        this.dot(x, y, top + 2.65, 0.36, C.skin[3]);
        this.line([[x - 0.25, y, top + 2.88], [x + 0.25, y, top + 2.88]], C.white, 0.22);
        // the arm: down with the flag rolled up, or waving above the head
        const shoulder = [x + 0.35, y, top + 2.2];
        const swing = flag === 'up' ? 0.05 : flag ? (still ? 0.25 : 0.35 + Math.sin(time * 7) * 0.65) : 0;
        const along = flag ? [Math.sin(swing), Math.cos(swing)] : [0.35, -0.94];
        const at = d => [shoulder[0] + along[0] * d, y, shoulder[2] + along[1] * d];
        const color = flag !== 'white' ? C.red : C.white;
        if (flag) {
            // the cloth trails behind the swing
            const trail = still || flag === 'up' ? 0.3 : -Math.cos(time * 7) * 0.5, side = still || flag === 'up' || Math.cos(time * 7) < 0 ? 1 : -1;
            const a = at(0.95), b = at(2.1);
            const cloth = p => [p[0] + side * 1.7, y, p[2] - 0.15 + trail * 0.4 * side];
            const middle = (p, dz) => [p[0] + side * 0.85, y, p[2] + dz];
            this.poly([a, middle(a, 0.15), cloth(a), cloth(b), middle(b, 0.15), b], color, C.ink);
        }
        this.line([at(0.7), at(2.1)], flag ? C.wood : C.red, flag ? 0.1 : 0.2);
        this.line([shoulder, at(0.85)], C.ink, 0.24);
    },

    // ---- in front of and above the boats ----
    nearBank() {
        const a = this.from - 20, b = this.to + 20;
        this.poly([[a, NEAR], [b, NEAR], [b, NEAR + 40], [a, NEAR + 40]], C.bank);
        for (let i = Math.floor(a / 1.1); i < b / 1.1; i++) {
            const r = chance(i * 7.7), x = i * 1.1 + r;
            if (r > 0.35) this.line([[x, NEAR, 0], [x + 0.15, NEAR, 0.9 + r * 0.9]], r > 0.7 ? '#a9b85a' : '#5f8a3e', 0.1);
        }
    },
    // The white double drawbridge that carries the cycle road over a side ditch, a couple of hundred metres
    // before the finish. front: what stands between the riders and you.
    deck(goal, x) { return 1.1 * smooth(1 - Math.abs(x - goal - BRIDGE) / 13); },
    drawbridge(goal, front) {
        const x0 = goal + BRIDGE, side = ROAD + (front ? 1.15 : -1.15), at = x => this.deck(goal, x);
        if (!this.seen(x0 - 14, x0 + 14)) return;
        const xs = Array.from({length: 13}, (_, i) => x0 - 12 + i * 2), white = '#fbfaf5', grey = '#cfd0c8';
        if (!front) {
            this.poly([[x0 - 4.6, EDGE, 0], [x0 + 4.6, EDGE, 0], [x0 + 4.6, EDGE - 60, 0], [x0 - 4.6, EDGE - 60, 0]], C.water);
            for (const d of [-4.6, 4.6]) this.line([[x0 + d, EDGE, 0], [x0 + d, EDGE - 40, 0]], '#6b8f45', 0.3);
            this.poly([...xs.map(x => [x, ROAD - 1.15, at(x)]), ...xs.map(x => [x, ROAD + 1.15, at(x)]).reverse()], '#b9ab8c');
            this.line([[x0, ROAD - 1.1, at(x0)], [x0, ROAD + 1.1, at(x0)]], '#6b6350', 0.08);
        } else {
            for (const d of [-4, 4]) this.line([[x0 + d, side, -0.1], [x0 + d, side, at(x0 + d)]], '#4a463c', 0.5);
            this.line(xs.slice(3, 10).map(x => [x, side, at(x) - 0.15]), '#4a463c', 0.3);
        }
        // the railing
        for (const h of [0.55, 1]) this.line(xs.map(x => [x, side, at(x) + h]), white, 0.13);
        for (const x of xs) this.line([[x, side, at(x)], [x, side, at(x) + 1]], white, 0.15);
        // on each bank a gate with a balance on top, and the chains that lift the deck
        for (const d of [-1, 1]) {
            const x = x0 + d * 4, z = at(x), top = z + 4.4, tip = [x0 + d * 0.7, side, top + 0.75], tail = [x + d * 3.4, side, top - 0.45];
            this.line([[x, side, z], [x, side, top]], white, 0.36);
            this.line([[x + d * 3, side, at(x + d * 3) + 0.1], [x, side, z + 3]], grey, 0.07);
            if (front) {
                // the arch between the two posts
                const arch = Array.from({length: 9}, (_, i) => { const a = Math.PI * i / 8; return [x, ROAD - 0.95 * Math.cos(a), z + 2.5 + 1.1 * Math.sin(a)]; });
                this.poly([[x, ROAD - 1.15, z + 2.4], ...arch, [x, ROAD + 1.15, z + 2.4], [x, ROAD + 1.15, top], [x, ROAD - 1.15, top]], white);
                this.poly([[tail[0], ROAD - 1.3, tail[2]], [tail[0], ROAD + 1.3, tail[2]], [tail[0] - d * 1.3, ROAD + 1.3, tail[2] + 0.22], [tail[0] - d * 1.3, ROAD - 1.3, tail[2] + 0.22]], grey, C.ink);
            }
            this.line([tail, tip], white, 0.3);
            this.line([tip, [tip[0], side, at(tip[0])]], '#4a463c', 0.06);
        }
    },
    // ---- swans ----
    // up: 0-1 wings lifted; flap: they beat; stretch: neck forward
    bigSwan(x, y, z, size, up = 0, flap = 0, stretch = 0) {
        const p = (a, b, c) => [x + a * size, y + b * size, z + c * size], f = flap && !this.still ? 0.65 * Math.sin(this.now * 15) : 0;
        this.flat(x, y + 0.1, 0.62 * size, C.deep, 0.45);
        this.line([p(-0.45, 0, 0.4), p(-0.85, 0, 0.55)], C.white, 0.24 * size);
        this.line([p(-0.42, 0, 0.28), p(0.32, 0, 0.26)], C.white, 0.52 * size);
        const neck = stretch ? [p(0.4, 0, 0.35), p(0.8, 0, 0.62), p(1.25, 0, 0.7)] : [p(0.4, 0, 0.3), p(0.64, 0, 0.7), p(0.5, 0, 1.1), p(0.68, 0, 1.26)], [hx, hz] = stretch ? [1.3, 0.7] : [0.72, 1.26];
        if (up > 0.05) for (const side of [-1, 1]) this.poly([p(0.25, side * 0.15, 0.4), p(0.3, side * (0.4 + 0.7 * up), 0.5 + 0.7 * up + f), p(-0.2, side * (0.5 + 1.3 * up), 0.45 + 1.1 * up + 1.4 * f), p(-0.5, side * (0.3 + 0.6 * up), 0.4 + 0.5 * up + 0.7 * f), p(-0.4, side * 0.12, 0.4)], side < 0 ? '#e3e9ea' : C.white, '#a9b8be');
        this.line(neck, C.white, 0.17 * size);
        this.dot(...p(hx, 0, hz), 0.14 * size, C.white);
        this.line([p(hx + 0.1, 0, hz - 0.01), p(hx + 0.32, 0, hz - 0.1)], '#e8622c', 0.12 * size);
        this.dot(...p(hx + 0.1, 0, hz), 0.05 * size, C.ink);
    },
    cygnet(x, y, z, size) {
        const p = (a, b, c) => [x + a * size, y + b * size, z + c * size];
        this.flat(x, y + 0.05, 0.3 * size, C.deep, 0.4);
        this.line([p(-0.2, 0, 0.14), p(0.18, 0, 0.14)], '#b7aea2', 0.32 * size);
        this.line([p(0.2, 0, 0.2), p(0.26, 0, 0.45)], '#b7aea2', 0.12 * size); this.dot(...p(0.3, 0, 0.5), 0.12 * size, '#b7aea2');
        this.line([p(0.38, 0, 0.48), p(0.5, 0, 0.45)], '#4b4540', 0.08 * size);
    },
    // two grown-ups with the young between them, across the lane. They make way for the hull, and lift their wings when your next catch would land among them
    swanFamilies(boats, dt) {
        for (const b of boats) for (const f of b.s.families) {
            if (!this.seen(f.x)) continue;
            const ahead = f.x - b.s.distance, near = ahead < 1.5 && ahead > -9 * 1.7, middle = (b.lane + 0.5) * LANE, t = this.still ? 0 : this.now;
            f.apart = clamp((f.apart || 0) + (near ? 1.6 : -0.4) * dt, 0, 1);
            const fears = !f.angry && ahead < 24 && ahead > -9 && b.s.finishTime === null && b.s.scares(f);
            f.wings = clamp((f.wings || 0) + (fears ? 5 : -4) * dt, 0, 1);
            const drift = 0.5 * Math.sin(t * 0.3 + f.turn), birds = [[-0.55, -1.5, 1], [0.25, -0.75, 0], [-0.1, 0, 0], [0.3, 0.75, 0], [0.45, 1.55, 1]];
            birds.forEach(([dx, dy, big], i) => {
                if (i === 4 && f.angry) return;           // that one is after you
                const y = middle + drift * (1 - f.apart) + dy * (1 + 0.3 * f.apart) + Math.sign(dy || 1) * f.apart * (big ? 0.7 : 1.1), x = f.x + dx + 0.15 * Math.sin(t * 0.7 + i), z = 0.04 * Math.sin(t * 2 + i);
                if (big) this.bigSwan(x, y, z, 1.25, f.wings, f.wings > 0.5); else this.cygnet(x, y, z, 1.25);
            });
        }
    },
    // the angry one, half flying, half running over the water
    chasers(boats) {
        for (const b of boats) {
            const c = b.s.chase;
            if (!c) continue;
            const stern = b.s.distance - 8.2 * 1.7, y = (b.lane + 0.5) * LANE + 0.35;
            if (!c.over) { c.at = stern - 0.9 - c.gap * 1.2 * Math.min(1, 0.4 + c.age) - Math.max(0, 1 - c.age) * 2; c.up = 0.45; }
            else { c.at += Math.max(0, 1.6 - c.age) * this.dt * (c.over === 'bit' ? 3 : 2); c.up = Math.max(0, 0.45 - c.age * 0.5); }
            const run = !c.over || c.age < 0.7;
            if (!this.seen(c.at)) continue;
            if (run && !this.still && Math.random() < 0.5) this.splash(c.at - 0.8, y, 1);
            this.bigSwan(c.at, y, c.up + (run && !this.still ? 0.12 * Math.sin(this.now * 15) : 0), 1.5, run ? 1 : 0, run, run);
            if (c.over === 'bit' && c.age < 0.8) for (let i = 0; i < 7; i++) { const a = i * 0.9, far = 0.6 + 2.2 * c.age; this.dot(stern + Math.cos(a) * far, y + Math.sin(a) * far, 1.2 + Math.sin(i * 3) * 0.5 - c.age, 0.13, C.white); }        // feathers
        }
    },

    // ---- the plane from Schiphol ----
    // its air on the water: a dark band with quick ripples, over the lanes
    air() {
        const plane = this.plane;
        if (!plane || plane.since === null) return;
        const {wide, speed} = Course.PLANE, front = plane.front, from = Math.max(0, front - wide), to = Math.min(this.lanes * LANE, front), t = this.still ? 0 : this.now, g = this.g;
        if (to <= from) return;
        g.globalAlpha = 0.16; this.poly([[this.from, from], [this.to, from], [this.to, to], [this.from, to]], C.ink); g.globalAlpha = 1;
        for (let k = Math.floor((from - t * speed) / 1.7); k * 1.7 + t * speed < to; k++) {
            const y = k * 1.7 + t * speed;
            if (y < from) continue;
            const strong = plane.air(y);
            if (strong < 0.05) continue;
            g.globalAlpha = 0.55 * strong;
            for (let x = Math.floor(this.from / 5) * 5; x < this.to; x += 5) {
                const r = chance(x * 0.31 + k * 1.7), a = x + r * 4;
                if (r < 0.75) this.line([[a, y - 0.25, 0], [a + 0.9, y, 0], [a + 1.8 + r, y - 0.2, 0]], C.foam, 0.1);
            }
        }
        g.globalAlpha = 1;
    },
    // the shadow first, then the plane itself, low over the water
    jet() {
        const plane = this.plane, t = plane ? plane.since : null;
        if (t === null || t < -2.2 || t > 2.4) return;
        const cx = this.camera + t * 34, cy = this.middle + t * 9, S = 12.5, turn = Math.atan2(9, 34), ca = Math.cos(turn), sa = Math.sin(turn), g = this.g;
        const shape = (parts, dx, dy, z, k = 1) => parts.map(([a, b]) => [cx + dx + (a * ca - b * sa) * S * k, cy + dy + (a * sa + b * ca) * S * k, z]);
        const body = [[1.05, 0], [0.98, 0.06], [0.85, 0.1], [-0.7, 0.1], [-1.05, 0.03], [-1.05, -0.03], [-0.7, -0.1], [0.85, -0.1], [0.98, -0.06]];
        const wing = s => [[0.32, 0.08 * s], [-0.22, 1.02 * s], [-0.38, 1.02 * s], [-0.16, 0.08 * s]], tail = s => [[-0.78, 0.05 * s], [-0.98, 0.4 * s], [-1.08, 0.4 * s], [-1, 0.03 * s]], engine = s => [[0.27, 0.31 * s], [0.27, 0.4 * s], [0, 0.4 * s], [0, 0.31 * s]];
        g.globalAlpha = 0.24;
        for (const part of [body, wing(1), wing(-1), tail(1), tail(-1)]) this.poly(shape(part, 7, 5, 0), C.ink);
        g.globalAlpha = 1;
        const z = 9;
        for (const s of [-1, 1]) { this.poly(shape(engine(s), 0, 0, z), '#7d8b92'); this.poly(shape(wing(s), 0, 0, z), s < 0 ? '#cfd8db' : '#e4eaec', '#9fb0b7'); this.poly(shape(tail(s), 0, 0, z), '#d6dee1', '#9fb0b7'); }
        this.poly(shape(body, 0, 0, z + 0.4), C.white, '#9fb0b7');
        this.poly(shape([[0.93, 0.05], [0.85, 0.075], [0.85, -0.075], [0.93, -0.05]], 0, 0, z + 0.5), C.ink);
        const [fin, fin2, top, top2] = [[-0.72, 0], [-1.04, 0], [-1.1, 0], [-0.98, 0]].map((q, i) => shape([q], 0, 0, z + (i < 2 ? 0.5 : 4))[0]);
        this.poly([fin, fin2, top, top2], '#f08a3c');
    },
    birds(boats) {
        const t = this.still ? 3 : this.now;
        const bird = (x, y, z, size, color, beat, neck) => {
            const f = this.still ? 0.2 : Math.sin(beat) * 0.55;
            this.flat(x, y, 0.3 * size, C.ink, 0.18);
            const at = (a, b, c) => [x + a * size, y + b * size, z + c * size];
            this.line([at(-0.35, 0, 0), at(0.25, 0, 0.04)], color, 0.26 * size);
            if (neck) { this.line([at(0.25, 0, 0.04), at(0.75, 0, 0.1)], C.ink, 0.12 * size); this.dot(...at(0.8, 0, 0.11), 0.1 * size, C.ink); }
            // wings bent at the elbow, swept back
            for (const side of [-1, 1]) this.poly([at(0.22, 0, 0.05), at(0.3, side * 0.6, 0.12 + f * 0.7), at(-0.35, side * 1.45, f), at(-0.12, side * 0.55, 0.08 + f * 0.6), at(-0.22, 0, 0.05)], color);
        };
        // geese in a V now and then, and two gulls that hang around
        const pass = (t * 7) % 210, gx = this.camera - 45 + pass - 20;
        if (pass < 130) for (let i = 0; i < 7; i++) {
            const side = i % 2 ? 1 : -1, k = Math.ceil(i / 2);
            bird(gx - k * 1.9, 13 + side * k * 1.7 + pass * 0.05, 9, 1.15, '#5b4c40', t * 7 - k, true);
        }
        // what it left on a boat
        for (const b of boats) if (b.white > 0) { const x = b.s.distance - 6, y = (b.lane + 0.5) * Course.LANE; for (const [dx, dy, r] of [[0, 0, 0.42], [0.8, 0.12, 0.26], [-0.8, -0.1, 0.3], [-1.5, 0.12, 0.16], [1.5, -0.08, 0.14]]) this.dot(x + dx, y + dy, 0.5, r * Math.min(1, b.white), '#fbfcf7'); }
        for (const i of [0, 1]) {
            const home = [this.camera + Math.sin(t * 0.23 + i * 2.5) * 17, 9 + 20 * i + Math.sin(t * 0.31 + i) * 6, 6 + Math.sin(t * 0.5 + i)];
            if (i === 0 && this.gull?.to) this.hunter(home); else bird(...home, 0.85, C.white, t * (4 + i));
        }
    },
    // the white bird on its way to a boat, and back. home: where it hangs around, k: 0 at home, 1 above the boat
    hunter(home) {
        const u = this.gull, {flies, back} = Course.GULL, x = u.to.s.distance - 6, y = (u.to.lane + 0.5) * Course.LANE - 0.5, t = u.age - flies;
        const k = t < 0 ? smooth(clamp(u.age / flies, 0, 1)) : 1 - smooth(clamp((t - 0.25) / (back - 0.25), 0, 1));
        const mix = (a, b) => a + (b - a) * k, gx = mix(home[0], x), gy = mix(home[1], y), gz = mix(home[2], 4.4), size = mix(0.85, 1.8);
        const beat = this.still ? 0.2 : Math.sin(this.now * 13) * 0.6, p = (a, b, c) => [gx + a * size, gy + b * size, gz + c * size];
        this.flat(gx, gy, 0.33 * size, C.ink, 0.25);
        for (const side of [-1, 1]) this.poly([p(0.25, 0, 0.05), p(0.3, side * 0.7, 0.15 + beat * 0.6), p(-0.3, side * 1.6, beat), p(-0.15, side * 0.6, 0.08 + beat * 0.5), p(-0.25, 0, 0.05)], side < 0 ? '#dfe5e6' : C.white, '#8fa3ab');
        this.line([p(-0.45, 0, 0), p(0.3, 0, 0.05)], C.white, 0.33 * size);
        this.dot(...p(0.42, 0, 0.12), 0.18 * size, C.white); this.dot(...p(0.5, 0.1, 0.17), 0.04 * size, C.ink);
        this.line([p(0.58, 0, 0.1), p(0.78, 0, 0.04)], '#f0a020', 0.08 * size);
        if (t > -0.35 && t < 0) this.dot(x, y, 0.8 - 3.6 * t / 0.35, 0.3, '#f7f8f2');
    },
    // White all over your screen. It lands with a smack, runs down and slowly slides off.
    splat(player) {
        const left = player.s.finishTime === null ? player.white || 0 : Math.min(player.white || 0, 0.5), {lasts} = Course.GULL;
        if (left <= 0) { this.mess = null; return; }
        const g = this.g, size = Math.min(this.w, this.h * 1.6), age = lasts - left;
        if (!this.mess || age < this.mess.age) {
            const [x, y] = this.at(player.s.distance - 6, (player.lane + 0.5) * Course.LANE);
            this.mess = {blobs: Array.from({length: 17}, (_, i) => {
                const a = i * 2.4 + Math.random(), far = i ? (0.06 + 0.3 * Math.sqrt(i / 17)) * size : 0;
                return {x: x + Math.cos(a) * far * 1.25, y: y + Math.sin(a) * far * 0.75, r: size * (i ? 0.035 + 0.065 * Math.random() : 0.13), run: 0.4 + Math.random(), wide: 0.25 + 0.3 * Math.random()};
            })};
        }
        this.mess.age = age;
        const grow = this.still ? 1 : 1 + 0.25 * Math.exp(-age * 7) - Math.exp(-age * 22), fade = smooth(left / 1.6), down = this.still ? 0 : size * 0.05 * age;
        g.save(); g.globalAlpha = 0.96 * fade;
        for (const [color, d, k] of [['#c3cbbd', 3, 1.02], ['#fbfcf7', 0, 1]]) {
            g.fillStyle = color;
            for (const b of this.mess.blobs) {
                const r = b.r * grow * k, x = b.x + d, y = b.y + down * b.run * 0.3 + d;
                g.beginPath();               // a ragged edge: it burst when it landed
                for (let n = 0; n <= 40; n++) {
                    const a = n * Math.PI / 20, R = r * (1 + 0.13 * Math.sin(7 * a + b.run * 9) + 0.1 * Math.sin(11 * a + b.wide * 30) + 0.05 * Math.sin(3 * a + b.x));
                    g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R * 0.84);
                }
                g.fill();
                for (let n = 0; n < 5; n++) {        // drops around it
                    const a = n * 1.3 + b.run * 7, far = r * (1.3 + 0.35 * Math.sin(n * 5 + b.x));
                    g.beginPath(); g.ellipse(x + Math.cos(a) * far, y + Math.sin(a) * far * 0.84, r * 0.13, r * 0.1, a, 0, 7); g.fill();
                }
                for (const [side, share] of [[-0.35, 0.6], [0.2, 1]]) {      // thin streaks run down
                    const long = down * b.run * share * 1.3, wide = r * 0.09 + 1.5, top = y + r * 0.6, sx = x + side * r;
                    if (long < 3) continue;
                    g.beginPath(); g.moveTo(sx - wide * 1.8, top); g.quadraticCurveTo(sx - wide * 0.7, top + long * 0.4, sx - wide * 0.8, top + long);
                    g.arc(sx, top + long, wide, Math.PI, 0, true); g.quadraticCurveTo(sx + wide * 0.7, top + long * 0.4, sx + wide * 1.8, top); g.fill();
                }
            }
        }
        g.fillStyle = '#59624a'; g.globalAlpha = 0.55 * fade;
        for (const b of this.mess.blobs.slice(0, 9)) for (let n = 0; n < 4; n++) {      // specks
            const a = n * 1.9 + b.run * 5, far = b.r * (0.12 + 0.09 * n);
            g.beginPath(); g.ellipse(b.x + Math.cos(a) * far, b.y + down * b.run * 0.3 + Math.sin(a) * far, b.r * 0.07 * grow, b.r * 0.045 * grow, a, 0, 7); g.fill();
        }
        g.restore();
    }
});
})();
