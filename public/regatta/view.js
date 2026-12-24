// Draws the course, the boats and the rowers on a canvas, from diagonally above without perspective.
// World: x along the course, y across the lanes (towards the viewer), z up. All in metres.
(function() {
const {P, PARTS, clamp, smooth} = Rowing;

const LANE = 7.7;            // narrower than the real 12.5-13.5 m, so all six boats fit
const BOAT = 1.7;            // boats drawn larger than life
const YAW = 20 * Math.PI / 180, PITCH = 40 * Math.PI / 180;
const X = [Math.cos(YAW), -Math.sin(YAW) * Math.sin(PITCH)];
const Y = [Math.sin(YAW), Math.cos(YAW) * Math.sin(PITCH)];
const Z = -Math.cos(PITCH);

const C = {water: '#1f7f95', deep: '#1a7188', ripple: '#5fb4c2', foam: '#eafaf7', puddle: '#0b4051', bank: '#7fae4f',
    grass: '#94c25f', path: '#e6d3a3', tree: '#3f7a43', treeLight: '#5b9a50', wood: '#80562f', ink: '#12303a',
    red: '#e2412f', white: '#ffffff', yellow: '#ffd21f', skin: ['#f3c7a2', '#c98a5e', '#8a5a3c', '#e8b48c', '#6e4530', '#d9a077']};

class View {
    constructor(canvas) {
        this.canvas = canvas;
        this.g = canvas.getContext('2d');
        this.camera = null;
        this.particles = [];
        this.puddles = [];
    }

    resize() {
        const box = this.canvas.getBoundingClientRect();
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        this.w = box.width; this.h = box.height;
        this.canvas.width = Math.round(box.width * ratio);
        this.canvas.height = Math.round(box.height * ratio);
        this.g.setTransform(ratio, 0, 0, ratio, 0, 0);
        // six lanes and a strip of the far bank always fit in the height
        this.scale = Math.max(8, this.h / (6 * LANE * Y[1] + 6.5));
    }

    at(x, y, z = 0) {
        const dx = x - this.camera, dy = y - 3 * LANE;
        return [this.ox + (dx * X[0] + dy * Y[0]) * this.scale,
                this.oy + (dx * X[1] + dy * Y[1] + z * Z) * this.scale];
    }
    poly(points, fill, stroke) {
        const g = this.g;
        g.beginPath();
        points.forEach((p, i) => { const [a, b] = this.at(...p); i ? g.lineTo(a, b) : g.moveTo(a, b); });
        g.closePath();
        if (fill) { g.fillStyle = fill; g.fill(); }
        if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.stroke(); }
    }
    line(points, color, width) {
        const g = this.g;
        g.beginPath();
        points.forEach((p, i) => { const [a, b] = this.at(...p); i ? g.lineTo(a, b) : g.moveTo(a, b); });
        g.strokeStyle = color; g.lineWidth = width * this.scale; g.lineCap = g.lineJoin = 'round';
        g.stroke();
    }
    dot(x, y, z, r, color) {
        const [a, b] = this.at(x, y, z), g = this.g;
        g.beginPath(); g.arc(a, b, r * this.scale, 0, 7); g.fillStyle = color; g.fill();
    }
    flat(x, y, r, color, alpha) {
        const [a, b] = this.at(x, y), g = this.g;
        g.globalAlpha = alpha;
        g.beginPath(); g.ellipse(a, b, r * this.scale, r * this.scale * 0.72, 0, 0, 7);
        g.fillStyle = color; g.fill();
        g.globalAlpha = 1;
    }
    text(words, x, y, z, color, size, align = 'center') {
        const [a, b] = this.at(x, y, z), g = this.g;
        g.font = `600 ${Math.max(11, size * this.scale)}px "Barlow Condensed", "Arial Narrow", sans-serif`;
        g.textAlign = align; g.fillStyle = color;
        g.fillText(words, a, b);
    }

    draw(boats, player, goal, dt, time, still, flag = null) {
        // follow the player loosely, so the surge of the hull stays visible, and lean towards the others
        const others = boats.reduce((sum, b) => sum + b.s.distance, 0) / boats.length - player.s.distance;
        const target = player.s.distance + clamp(others * 0.7, -8, 8);
        if (this.camera === null) this.camera = target;
        this.camera += player.s.speed * dt + (target - this.camera) * Math.min(1, dt * 1.5);
        this.ox = this.w * (this.w < 700 ? 0.68 : 0.52);
        this.oy = this.h * 0.5 + 1.7 * this.scale;
        this.from = this.camera - this.w / this.scale * 0.75 - 12;
        this.to = this.camera + this.w / this.scale * 0.75 + 12;

        this.g.fillStyle = C.water;
        this.g.fillRect(0, 0, this.w, this.h);
        this.water(time, still);
        this.farBank(goal);
        this.lines(goal);
        this.referee(flag, time, still);
        this.wash(dt);
        for (let k = 0; k < 6; k++) this.buoys(k, goal);   // they float on top of the puddles
        for (const boat of boats) this.boat(boat, time, dt, still);
        this.buoys(6, goal);
        this.spray(dt);
    }

    water(time, still) {
        const drift = still ? 0 : time * 0.35;
        for (let i = Math.floor(this.from / 3); i < this.to / 3; i++) {
            for (let k = -1; k < 9; k++) {
                const r = Math.abs(Math.sin(i * 127.1 + k * 311.7) * 43758.5) % 1;
                const x = i * 3 + r * 3 + drift % 3, y = k * LANE + ((r * 17) % 1) * LANE;
                this.g.globalAlpha = 0.18 + 0.2 * ((r * 7) % 1);
                this.line([[x, y], [x + 0.7 + r * 1.3, y + 0.05]], C.ripple, 0.06);
            }
        }
        this.g.globalAlpha = 1;
    }

    farBank(goal) {
        const a = this.from - 20, b = this.to + 20, edge = -2.2;
        this.poly([[a, edge], [b, edge], [b, edge - 40], [a, edge - 40]], C.bank);
        this.line([[a, edge], [b, edge]], C.path, 0.35);
        this.poly([[a, edge - 2], [b, edge - 2], [b, edge - 3.4], [a, edge - 3.4]], C.path);
        for (let i = Math.floor(a / 7); i < b / 7; i++) {
            const r = Math.abs(Math.sin(i * 91.7) * 9973) % 1, x = i * 7 + r * 4;
            if (Math.abs(x - goal) < 26) continue;
            const y = edge - 5.5 - r * 2.5;
            this.line([[x, y, 0], [x, y, 1.4]], '#7a5a3a', 0.3);
            this.dot(x, y, 2.4, 1.35 + r * 0.5, C.tree);
            this.dot(x - 0.35, y, 2.9, 0.8 + r * 0.3, C.treeLight);
        }
        for (let m = 250; m < goal; m += 250) this.board(m, edge - 0.9, m + ' m');
        this.stand(goal - 8, edge - 4.2);
        this.board(goal, edge - 0.9, 'Finish');
    }
    board(x, y, words) {
        if (x < this.from - 5 || x > this.to + 5) return;
        this.line([[x, y, 0], [x, y, 1.6]], C.ink, 0.12);
        this.poly([[x - 1.6, y, 1.4], [x + 1.6, y, 1.4], [x + 1.6, y, 2.9], [x - 1.6, y, 2.9]], C.white);
        this.text(words, x, y, 1.85, C.ink, 1);
    }
    stand(x, y) {
        if (x > this.to + 30 || x < this.from - 30) return;
        const coats = [C.red, C.yellow, C.white, '#2b5fa8', '#f08a3c', '#7a3f8c'];
        for (let row = 3; row >= 0; row--) {
            const z = row * 0.7, yy = y - row * 1.1;
            this.poly([[x - 14, yy, z], [x + 14, yy, z], [x + 14, yy, z - 0.7], [x - 14, yy, z - 0.7]], '#cfd8da');
            for (let i = 0; i < 26; i++) {
                const r = Math.abs(Math.sin(i * 37.1 + row * 11.3) * 977) % 1;
                this.line([[x - 13 + i * 1.02, yy - 0.3, z + 0.2], [x - 13 + i * 1.02, yy - 0.3, z + 0.7]],
                    coats[Math.floor(r * 6)], 0.5);
                this.dot(x - 13 + i * 1.02, yy - 0.3, z + 1.15, 0.24, C.skin[Math.floor(r * 60) % 6]);
            }
        }
    }

    lines(goal) {
        // start pontoons
        if (this.from < 5) {
            for (let k = 0; k < 6; k++) {
                const y = (k + 0.5) * LANE;
                this.poly([[-24, y - 0.9], [-12.8, y - 0.9], [-12.8, y + 0.9], [-24, y + 0.9]], C.wood);
            }
        }
        this.g.setLineDash([this.scale * 0.8, this.scale * 0.5]);
        this.line([[goal, 0], [goal, 6 * LANE]], C.white, 0.18);
        this.g.setLineDash([]);
        for (const y of [-0.8, 6 * LANE + 0.6]) {
            this.line([[goal, y, 0], [goal, y, 2.4]], C.white, 0.14);
            this.poly([[goal, y, 2.4], [goal + 1.5, y, 2.1], [goal, y, 1.6]], C.red);
        }
    }
    // stands on a platform by the start line: red flag for a false start, white for a good one
    referee(flag, time, still) {
        const x = -3, y = -0.7, top = 0.45;
        if (this.from > x + 4) return;
        for (const [a, b] of [[-1, -0.8], [1, -0.8], [-1, 0.8], [1, 0.8]]) {
            this.line([[x + a, y + b, 0], [x + a, y + b, top]], C.wood, 0.16);
        }
        this.poly([[x - 1.2, y - 1, top], [x + 1.2, y - 1, top], [x + 1.2, y + 1, top], [x - 1.2, y + 1, top]], '#a87848');
        this.poly([[x - 1.2, y + 1, top], [x + 1.2, y + 1, top], [x + 1.2, y + 1, top - 0.3], [x - 1.2, y + 1, top - 0.3]], C.wood);
        for (const side of [-0.18, 0.18]) this.line([[x + side, y, top + 0.1], [x + side, y, top + 1.2]], '#d8cfb8', 0.3);
        this.line([[x, y, top + 1.35], [x, y, top + 2.1]], C.ink, 0.72);
        this.line([[x - 0.35, y, top + 2.2], [x - 0.6, y, top + 1.4]], C.ink, 0.24);
        this.dot(x, y, top + 2.65, 0.36, C.skin[3]);
        this.line([[x - 0.25, y, top + 2.88], [x + 0.25, y, top + 2.88]], C.white, 0.22);
        // the arm: down with the flag rolled up, or waving above the head
        const shoulder = [x + 0.35, y, top + 2.2];
        const swing = flag ? (still ? 0.25 : 0.35 + Math.sin(time * 7) * 0.65) : 0;
        const along = flag ? [Math.sin(swing), Math.cos(swing)] : [0.35, -0.94];
        const at = d => [shoulder[0] + along[0] * d, y, shoulder[2] + along[1] * d];
        const color = flag === 'red' ? C.red : C.white;
        if (flag) {
            // the cloth trails behind the swing
            const trail = still ? 0.3 : -Math.cos(time * 7) * 0.5, side = still || Math.cos(time * 7) < 0 ? 1 : -1;
            const a = at(0.95), b = at(2.1);
            const cloth = p => [p[0] + side * 1.7, y, p[2] - 0.15 + trail * 0.4 * side];
            const middle = (p, dz) => [p[0] + side * 0.85, y, p[2] + dz];
            this.poly([a, middle(a, 0.15), cloth(a), cloth(b), middle(b, 0.15), b], color, C.ink);
        }
        this.line([at(0.7), at(2.1)], flag ? C.wood : C.red, flag ? 0.1 : 0.2);
        this.line([shoulder, at(0.85)], C.ink, 0.24);
    }
    // red in the first 100 m and the last 250 m, as on a real course
    buoys(k, goal) {
        const y = k * LANE;
        this.g.globalAlpha = 0.35;
        this.line([[Math.max(this.from, 0), y], [Math.min(this.to, goal), y]], C.deep, 0.07);
        this.g.globalAlpha = 1;
        for (let x = Math.max(0, Math.ceil(this.from / 5) * 5); x < Math.min(this.to, goal); x += 5) {
            if (x > 100 && x % 10) continue;
            const red = x <= 100 || x >= goal - 250;
            this.flat(x + 0.05, y + 0.1, 0.32, C.deep, 0.6);
            this.dot(x, y, 0.12, 0.26, red ? C.red : (x % 250 === 0 ? C.red : C.white));
        }
    }

    // What a stroke leaves behind. Dark and big: a full blade of still water was moved, no air in it.
    // White: air was pulled down behind the blade. Small: little water was moved.
    wash(dt) {
        const g = this.g;
        this.puddles = this.puddles.filter(p => (p.age += dt) < p.life && p.x > this.from);
        for (const p of this.puddles) {
            const fade = 1 - p.age / p.life;
            if (p.streak) {
                g.globalAlpha = 0.85 * fade;
                this.line([[p.x, p.y], [p.x2, p.y2]], C.foam, 0.16);
                g.globalAlpha = 1;
                continue;
            }
            const r = p.r * (1 + p.age * 0.13), [a, b] = this.at(p.x, p.y), R = r * this.scale;
            this.flat(p.x, p.y, r, this.mix(C.puddle, C.foam, p.air), (0.3 + 0.6 * Math.max(p.clean, p.air)) * fade);
            // the swirl turns slowly in the middle
            g.globalAlpha = (0.35 + 0.35 * p.air) * fade;
            g.strokeStyle = p.air > 0.4 ? C.white : C.ripple;
            g.lineWidth = Math.max(1, 0.07 * this.scale);
            for (const [size, turn] of [[0.95, 0], [0.55, 2]]) {
                g.beginPath();
                g.ellipse(a, b, R * size, R * size * 0.72, 0, turn + p.age * 1.5, turn + p.age * 1.5 + 3.6);
                g.stroke();
            }
            g.globalAlpha = 1;
        }
    }
    puddle(x, y, stroke) {
        const share = PARTS.reduce((sum, part) => sum + stroke.work[part], 0) / (P.FORCE * P.LENGTH);
        const air = clamp(stroke.torn * 2, 0, 1);
        const clean = stroke.catchScore * stroke.pushScore * stroke.releaseScore;
        this.puddles.push({x, y, r: 0.3 + 1.15 * clamp(share * (0.45 + 0.55 * clean), 0, 1) + 0.5 * air, air, clean, age: 0, life: 8});
    }
    streak(x, y, x2, y2) { this.puddles.push({streak: true, x, y, x2, y2, age: 0, life: 2.2}); }
    splash(x, y, amount) {
        for (let i = 0; i < amount; i++) {
            this.particles.push({x, y, z: 0.1, vx: (Math.random() - 0.3) * 3.5, vy: (Math.random() - 0.5) * 2.5,
                vz: 1.5 + Math.random() * 2.8, r: 0.05 + Math.random() * 0.07, life: 0.9, color: C.foam});
        }
    }
    sweat(x, y, z) {
        this.particles.push({x, y, z, vx: 0.5 - Math.random() * 1.5, vy: (Math.random() - 0.5) * 2, vz: 1.4,
            r: 0.07, life: 0.7, color: '#c9f1ff'});
    }
    spray(dt) {
        this.particles = this.particles.filter(p => (p.life -= dt) > 0 && p.z > -0.05);
        for (const p of this.particles) {
            p.vz -= 8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
            this.dot(p.x, p.y, p.z, p.r, p.color);
        }
    }

    boat(b, time, dt, still) {
        const s = b.s, y0 = (b.lane + 0.5) * LANE, x0 = s.distance - 4.1 * BOAT; // distance = the bow ball
        const tired = 1 - s.freshness;
        const up = 0.24 * s.rise;                // the hull comes out of the water
        const p = (x, y, z = 0) => [x0 + x * BOAT, y0 + y * BOAT, (z + up) * BOAT];
        const onWater = (x, y) => [x0 + x * BOAT, y0 + y * BOAT, 0];

        // the oars sweep from 62 degrees at the catch to -42 at the finish
        const angle = (62 - 104 * s.handle) * Math.PI / 180;
        const crab = s.crab;
        // how far the stuck oar has swung past the rower
        const swung = crab ? Math.min(1, crab.age / 0.18) * (1 - smooth(crab.freed)) : 0;
        const inWater = s.phase === 'drive' || s.phase === 'ready';   // at the start the blades wait in the water
        const sit = 0.42, rig = 0.82, gate = 0.42;
        // the blades need a moment to sink in; only then is there something to push against
        // pushed before the blades were in: they skim over the surface first
        const skims = s.phase === 'drive' && s.stroke.lost > 0.03 && s.phaseTime < 0.08 + s.stroke.lost * 1.3;
        const depth = skims ? 0.8 : s.phase === 'ready' ? 1 : inWater ? s.stroke.depth : 0;
        // not clean out: the blades drag water along behind them
        const drags = s.phase === 'recovery' && s.wash && s.wash.age > 0.06 &&
            (Object.keys(s.held).length > 0 || s.wash.until > 0.16);
        const bladeZ = inWater ? 0.26 - 0.3 * depth - up : drags ? 0.06 - up : 0.3;
        // the shaft bends under load, so the blade trails the handle
        const bent = angle + (inWater ? 0.22 * s.load : 0);
        const oars = [-1, 1].map(side => {
            const px = 0, py = side * rig, z = gate;
            if (crab && crab.side === side) {
                // blade pinned along the hull, handle over the rower's head to the bow
                const a = angle - swung * 0.95, up2 = 0.75 * swung, wet = crab.freed < 0.6 ? -0.02 - up : 0.25;
                return {side, stuck: true,
                    pin: [px, py, z],
                    hand: [px - 0.84 * Math.sin(a), py - side * 0.84 * Math.cos(a) + side * 0.12, z + 0.1 + up2],
                    mid: [px + 0.8 * Math.sin(a), py + side * 0.8 * Math.cos(a), z + (wet - z) * 0.45],
                    blade: [px + 1.95 * Math.sin(a), py + side * 1.95 * Math.cos(a), wet],
                    neck: [px + 1.5 * Math.sin(a), py + side * 1.5 * Math.cos(a), wet + 0.1]};
            }
            return {side,
                pin: [px, py, z],
                hand: [px - 0.84 * Math.sin(angle), py - side * 0.84 * Math.cos(angle) + side * 0.12, z + (inWater ? 0.12 : 0.02)],
                mid: [px + 0.8 * Math.sin(angle), py + side * 0.8 * Math.cos(angle), z + (bladeZ - z) * 0.45],
                blade: [px + 1.95 * Math.sin(bent), py + side * 1.95 * Math.cos(bent), bladeZ],
                neck: [px + 1.5 * Math.sin(bent), py + side * 1.5 * Math.cos(bent), bladeZ + 0.1]};
        });

        // things that happen at the catch and the release
        if (b.lastPhase !== s.phase) {
            for (const o of oars) {
                const [x, y] = onWater(o.blade[0], o.blade[1]);
                // blades that go in before the rower is forward hit the water and throw it up
                const hasty = s.phase === 'drive' && s.stroke.catchError < 0 ? 1 - s.stroke.catchScore : 0;
                if (s.phase === 'drive') this.splash(x, y, Math.round(2 + 34 * hasty));
                if (b.lastPhase === 'drive' && s.phase !== 'ready') this.puddle(x, y, s.strokes[s.strokes.length - 1]);
                if (s.phase === 'crab' && s.crab.side === o.side) this.splash(x, y, 40);
            }
            b.lastPhase = s.phase;
        }

        if (skims) {
            oars.forEach((o, i) => {
                const [x, y] = onWater(o.blade[0], o.blade[1]);
                if (b.skim) this.streak(b.skim[i][0], b.skim[i][1], x, y);
                if (Math.random() < dt * 45) this.splash(x, y, 2);
                (b.nextSkim = b.nextSkim || [])[i] = [x, y];
            });
            b.skim = b.nextSkim.slice();
        } else b.skim = null;
        if (crab && crab.freed < 0.6 && Math.random() < dt * 25) {
            const o = oars.find(o => o.stuck);
            this.splash(...onWater(o.blade[0], o.blade[1]).slice(0, 2), 3);
        }
        if (drags) {
            for (const o of oars) {
                const [x, y] = onWater(o.blade[0], o.blade[1]);
                if (Math.random() < dt * 50) this.splash(x, y, 2);
                this.flat(x, y, 0.5, C.foam, 0.5);
            }
        }
        // blades that tear through the water throw up foam
        if (s.phase === 'drive' && s.stroke.tearing) {
            for (const o of oars) {
                const [x, y] = onWater(o.blade[0], o.blade[1]);
                if (Math.random() < dt * 25) this.splash(x, y, 2);
                this.flat(x, y, 0.75, C.foam, 0.55);
            }
        }

        // wake and shadow
        const run = clamp(s.speed / 5, 0, 1);
        for (const side of [-1, 1]) {
            this.g.globalAlpha = 0.3 * run;
            this.line([onWater(3.2 - 1.6 * s.rise, side * 0.1), onWater(-4.2, side * 0.55), onWater(-9.5, side * 1.05)], C.foam, 0.1);
        }
        this.g.globalAlpha = 0.25;
        this.poly([onWater(4, 0.25), onWater(1.5, 0.6 + up), onWater(-2.5, 0.6 + up), onWater(-4, 0.25)], C.ink);
        this.g.globalAlpha = 1;

        // hull
        const half = [[4.1, 0], [2.6, 0.17], [1, 0.27], [-1, 0.27], [-2.6, 0.17], [-4.1, 0]].map(([x, w]) => [x, w * (b.beam || 1)]);
        const near = half.map(([x, w]) => p(x, w, 0.24)), far = half.map(([x, w]) => p(x, -w, 0.24)).reverse();
        this.poly([...near, ...half.map(([x, w]) => p(x, w * 0.8, 0)).reverse()], b.shade);
        this.poly([...near, ...far], b.color);
        this.poly([p(1.35, 0.17, 0.25), p(1.35, -0.17, 0.25), p(-1.25, -0.17, 0.25), p(-1.25, 0.17, 0.25)], C.ink);
        this.dot(...p(4.1, 0, 0.24), 0.11, C.white);

        const oar = o => {
            this.line([p(0.25, o.side * 0.25, 0.25), p(...o.pin), p(-0.45, o.side * 0.25, 0.25)], '#d5dde0', 0.07);
            this.line([p(...o.hand), p(...o.pin), p(...o.mid), p(...o.neck)], '#20262a', 0.09);
            // feathered on the recovery, square in the water
            this.g.globalAlpha = depth === 1 ? 0.45 : 1;       // under water
            this.line([p(...o.neck), p(...o.blade)], b.blade, inWater ? 0.2 : 0.32);
            this.g.globalAlpha = 1;
        };
        oar(oars[0]);

        // rower: faces the stern, slides to the bow during the drive
        const breath = still ? 0 : Math.sin(time * (3 + 5 * tired)) * 0.02 * (1 + 3 * tired);
        const slump = 0.1 * smooth((tired - 0.4) / 0.6);
        const hip = [-0.32 + 0.62 * s.legs, 0, sit];
        const lean = -0.42 + 0.85 * s.back + 0.35 * swung;      // radians, to the stern at the catch
        const tall = 0.62 - slump + breath;
        const shoulder = [hip[0] + Math.sin(lean) * tall, 0, hip[2] + Math.cos(lean) * tall];
        const foot = [-1.02, 0, 0.36];
        const reach = Math.hypot(hip[0] - foot[0], hip[2] - foot[2]);
        const bend = Math.sqrt(Math.max(0, 0.69 * 0.69 - reach * reach / 4));
        const knee = [(hip[0] + foot[0]) / 2, 0, (hip[2] + foot[2]) / 2 + bend];
        const flushed = this.mix(b.skin, '#e8503a', 0.6 * smooth((tired - 0.25) / 0.65));
        // the part of the body that is working lights up with the power it gives
        const focused = part => s.held[part] && s.stroke.pressed[part] > 0.3;   // Z, X or C, held and started in time
        const lit = (color, on, focus) => inWater && on ? this.mix(color, '#fff36b', focus ? 0.95 : 0.4) : color;
        const legsOn = s.legs < 1, backOn = s.legs > P.JOIN && s.back < 1, armsOn = s.back > P.JOIN_ARMS && s.arms < 1;
        const arm = o => {
            const sh = [shoulder[0], o.side * 0.22, shoulder[2] - 0.05];
            const mid = [(sh[0] + o.hand[0]) / 2 + 0.24 * s.arms, (sh[1] + o.hand[1]) / 2 + o.side * 0.14 * s.arms,
                (sh[2] + o.hand[2]) / 2 - 0.05];
            this.line([p(...sh), p(...mid), p(...o.hand)], lit(flushed, armsOn, focused('arms')), 0.16);
        };
        arm(oars[0]);
        for (const side of [-1, 1]) {
            const w = v => p(v[0], side * 0.11, v[2]);
            this.line([w(hip), w(knee)], lit(b.suit, legsOn, focused('legs')), 0.22);
            this.line([w(knee), w(foot)], lit(flushed, legsOn, focused('legs')), 0.17);
        }
        this.line([p(...hip), p(...shoulder)], lit(b.suit, backOn, focused('back')), 0.44);
        this.line([p(hip[0], 0, hip[2] + 0.12), p(...shoulder)], b.trim, 0.12);
        const head = [shoulder[0] + Math.sin(lean) * 0.2 - 0.03, 0, shoulder[2] + 0.25 - slump * 0.6];
        this.dot(...p(...head), 0.23, flushed);
        if (b.style === 'long') this.line([p(head[0] + 0.12, 0, head[2]), p(head[0] + 0.2, 0, head[2] - 0.32)], b.hair, 0.26);
        if (b.style === 'bun') this.dot(...p(head[0] + 0.2, 0, head[2] + 0.2), 0.12, b.hair);
        if (b.style !== 'bald') this.dot(...p(head[0] + 0.05, 0, head[2] + 0.08), b.style === 'curls' ? 0.27 : 0.21, b.style === 'cap' ? b.trim : b.hair);
        this.dot(...p(head[0] - 0.08, 0, head[2] - 0.03), 0.16, flushed);
        arm(oars[1]);
        oar(oars[1]);

        if (!still && Math.random() < dt * 9 * smooth((tired - 0.3) / 0.6)) this.sweat(...p(...head));

        // name on the water behind the boat, gap to the player in boat lengths
        this.text(b.name, ...p(-4.6, 0.12), 'rgba(255,255,255,.92)', 0.95, 'right');
        // the one message that always shows: it asks you to do something
        if (crab && b.prompt) {
            const beat = still ? 1 : 1 + 0.08 * Math.sin(time * 22);
            this.text(b.prompt, ...p(0, 0, 2.75), C.white, 1.5 * beat);
            this.line([p(-1.3, 0, 2.35), p(1.3, 0, 2.35)], C.ink, 0.36);
            this.line([p(-1.3, 0, 2.35), p(-1.3 + 2.6 * clamp(crab.freed, 0, 1), 0, 2.35)], C.yellow, 0.24);
        }
        if (b.call && !crab && (b.callAge += dt) < 0.9) {
            this.g.globalAlpha = 1 - smooth((b.callAge - 0.5) / 0.4);
            this.text(b.call, ...p(0, 0, 2.3 + b.callAge * 0.4), C.white, 1.15);
            this.g.globalAlpha = 1;
        }
    }
    mix(a, b, t) {
        const c = h => h[0] === '#' ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : h.match(/\d+/g).map(Number);
        const p = c(a), q = c(b);
        return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * t))})`;
    }
}

window.RegattaView = View;
window.RegattaColors = C;
})();
