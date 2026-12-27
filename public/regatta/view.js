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

const C = {water: '#1f7f95', deep: '#1a7188', ripple: '#5fb4c2', foam: '#eafaf7', puddle: '#0b4051', stirred: '#3a90a3', bank: '#7fae4f',
    grass: '#94c25f', path: '#e6d3a3', tree: '#3f7a43', treeLight: '#5b9a50', wood: '#80562f', ink: '#12303a',
    red: '#e2412f', white: '#ffffff', yellow: '#ffd21f', skin: ['#f3c7a2', '#c98a5e', '#8a5a3c', '#e8b48c', '#6e4530', '#d9a077']};

const PUSHED = '#ff2f20';
// the blades, seen flat: [m from the neck, m to the side]. Larger than life, or you couldn't tell them apart
const BLADES = {
    cleaver: [[-0.05, -0.03], [0.14, -0.12], [0.66, -0.13], [0.7, -0.09], [0.7, 0.24], [0.66, 0.28], [0.2, 0.26], [0.08, 0.14], [-0.05, 0.03]],      // a hatchet: straight, and lower on one side
    macon: [[-0.05, -0.03], [0.2, -0.09], [0.42, -0.17], [0.6, -0.17], [0.73, -0.09], [0.77, 0], [0.73, 0.09], [0.6, 0.17], [0.42, 0.17], [0.2, 0.09], [-0.05, 0.03]],   // a tulip: round, widest near the end
    spoon: [[-0.1, -0.03], [0.1, -0.075], [0.75, -0.08], [0.9, -0.04], [0.9, 0.04], [0.75, 0.08], [0.1, 0.075], [-0.1, 0.03]]       // long and slim
};

class View {
    constructor(canvas) {
        this.canvas = canvas;
        this.g = canvas.getContext('2d');
        this.camera = null;
        this.particles = [];
        this.puddles = [];
        this.foot = 0;           // px at the bottom with numbers on them
    }

    resize() {
        const box = this.canvas.getBoundingClientRect();
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        this.w = box.width; this.h = box.height;
        this.canvas.width = Math.round(box.width * ratio);
        this.canvas.height = Math.round(box.height * ratio);
        this.g.setTransform(ratio, 0, 0, ratio, 0, 0);
        // six lanes and a strip of the far bank always fit in the height
        // on a phone a little closer: the outer lanes may touch the numbers and the bank
        const phone = this.w < 700 || this.h < 500;
        const fits = (this.h - this.foot) / this.tall();
        this.scale = this.base = Math.max(8, phone ? Math.min(fits * 1.12, this.w / 18.5) : fits);     // a narrow screen still shows whole boats
    }

    // how many metres of screen fit in the height
    tall() { return 6 * LANE * Y[1] + 9.5; }
    // [how far away the camera goes, 0-1; how far down the middle of the course is]:
    // further away near the finish and the drawbridge, to see what stands on the bank
    shot(goal) {
        const near = Math.max(smooth((this.camera - goal + 65) / 40), 0.6 * smooth(1.5 - Math.abs(this.camera - goal - this.BRIDGE + 6) / 28));
        return [near, 2.6 + 3.2 * near];
    }

    at(x, y, z = 0) {
        const dx = x - this.camera, dy = y - this.middle;
        return [this.ox + (dx * X[0] + dy * Y[0]) * this.scale,
                this.oy + (dx * X[1] + dy * Y[1] + z * Z) * this.scale];
    }
    // degrees on the screen, clockwise from the right
    direction(x, y) { return Math.atan2(x * X[1] + y * Y[1], x * X[0] + y * Y[0]) * 180 / Math.PI; }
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

    // weather: wind and waves (Conditions in course.js); raceTime: s, moves the gusts as the boats feel them
    draw(boats, player, goal, dt, time, still, flag = null, weather = null, raceTime = 0, launch = null) {
        Object.assign(this, {dt, now: time, still, weather, raceTime});
        // follow the player loosely, so the surge of the hull stays visible, and lean towards the others
        const others = boats.reduce((sum, b) => sum + b.s.distance, 0) / boats.length - player.s.distance;
        // on a phone a bit further back at the start, to see the umpire's flag
        const back = this.w < 700 ? 6 * (1 - smooth((player.s.distance - 6) / 25)) : 0;
        // but your own boat, 14 m long, stays on the screen
        const wide = this.w / this.scale, place = this.w < 700 ? 0.68 : 0.52;
        const target = player.s.distance + clamp(others * 0.7, -clamp((1 - place) * wide - 1.5, 0, 8), clamp(place * wide - 13, 0, 8)) - back;
        if (this.camera === null) this.camera = target;
        this.camera += player.s.speed * dt + (target - this.camera) * Math.min(1, dt * 1.5);
        this.camera = clamp(this.camera, target - 0.15 * wide, target + 0.15 * wide);        // also after a phone was asleep
        const [near, down] = this.shot(goal);
        this.scale = this.base * (1 - 0.2 * near);
        // The lanes run slanting over the screen: without this an outer lane is metres further to the left or right than the middle one.
        // Up and down it goes half of the way, so that you still see the others.
        const aside = (player.lane + 0.5) * LANE - this.middle;
        this.ox = this.w * place - aside * Y[0] * this.scale;
        this.oy = (this.h - this.foot) * 0.5 + (down - aside * Y[1] * 0.5) * this.scale;
        const more = Math.abs(aside) * 0.6;
        this.from = this.camera - this.w / this.scale * 0.75 - 16 - more;
        this.to = this.camera + this.w / this.scale * 0.75 + 16 + more;

        this.g.fillStyle = C.water;
        this.g.fillRect(0, 0, this.w, this.h);
        this.waves(time);
        this.farBank(goal, boats, player);
        // your own lane is a little lighter
        if (this.lanes > 1) {
            const y = player.lane * LANE;
            this.g.globalAlpha = 0.1;
            this.poly([[this.from, y], [Math.min(this.to, goal), y], [Math.min(this.to, goal), y + LANE], [this.from, y + LANE]], C.white);
            this.g.globalAlpha = 1;
        }
        this.lines(goal);
        if (launch) this.trail(launch);
        this.wash(dt);
        for (let k = 0; k < this.lanes; k++) this.buoys(k, goal);   // they float on top of the puddles
        this.animals(boats, player, dt);
        let followed = !launch;
        for (const boat of boats) {
            if (!followed && (boat.lane + 0.5) * LANE > launch.y) { followed = true; this.umpire(launch, flag); }
            this.boat(boat, time, dt, still);
        }
        if (!followed) this.umpire(launch, flag);
        this.buoys(this.lanes, goal);
        this.nearBank();
        this.cables(goal);
        this.spray(dt);
        this.birds(boats);
        if (this.mark) this.mark();
        this.mark = null;
        if (this.onTop) this.onTop();
        this.onTop = null;
        this.splat(player);
    }

    lines(goal) {
        // start pontoons
        if (this.from < 5) {
            for (let k = 0; k < this.lanes; k++) {
                const y = (k + 0.5) * LANE;
                this.poly([[-24, y - 0.9], [-12.8, y - 0.9], [-12.8, y + 0.9], [-24, y + 0.9]], C.wood);
            }
        }
        this.g.setLineDash([this.scale * 0.8, this.scale * 0.5]);
        this.line([[goal, 0], [goal, this.lanes * LANE]], C.white, 0.18);
        this.g.setLineDash([]);
        for (const y of [-0.8, this.lanes * LANE + 0.6]) {
            this.line([[goal, y, 0], [goal, y, 2.4]], C.white, 0.14);
            this.poly([[goal, y, 2.4], [goal + 1.5, y, 2.1], [goal, y, 1.6]], C.red);
        }
    }
    // red in the first 100 m and the last 250 m, as on a real course (metres on the signs)
    buoys(k, goal) {
        const y = k * LANE;
        this.g.globalAlpha = 0.35;
        this.line([[Math.max(this.from, 0), y], [Math.min(this.to, goal), y]], C.deep, 0.07);
        this.g.globalAlpha = 1;
        for (let x = Math.max(0, Math.ceil(this.from / 5) * 5); x < Math.min(this.to, goal); x += 5) {
            const first = 100 * Course.SCALE;
            if (x > first && x % 10) continue;
            const red = x <= first || x >= goal - 250 * Course.SCALE;
            this.flat(x + 0.05, y + 0.1, 0.32, C.deep, 0.6);
            this.dot(x, y, 0.12, 0.26, red ? C.red : C.white);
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
            const r = p.r * (1 + p.age * 0.04), [a, b] = this.at(p.x, p.y), R = r * this.scale;
            this.flat(p.x, p.y, r, this.mix(C.puddle, C.stirred, p.bad), 0.8 * fade);
            // the swirl turns slowly in the middle
            g.globalAlpha = 0.4 * fade;
            g.strokeStyle = C.ripple;
            g.lineWidth = Math.max(1, 0.07 * this.scale);
            for (const [size, turn] of [[0.95, 0], [0.55, 2]]) {
                g.beginPath();
                g.ellipse(a, b, R * size, R * size * 0.72, 0, turn + p.age * 1.5, turn + p.age * 1.5 + 3.6);
                g.stroke();
            }
            g.globalAlpha = 1;
        }
    }
    // Size: how much you moved, the length of the stroke times the force on the blades. Color: how accurate it was, from dark to a little lighter than the water. Both on purpose subtle.
    puddle(x, y, stroke) {
        const hung = Math.exp(-Math.pow((stroke.stalled || 0) / 0.2, 2)), torn = 1 - clamp(stroke.torn * 2, 0, 1);
        const accurate = stroke.catchScore * stroke.pushScore * stroke.releaseScore * hung * torn;
        this.puddles.push({x, y, r: clamp(0.6 + 0.6 * stroke.pull, 0.65, 1.3), bad: smooth((0.97 - accurate) / 0.67), age: 0, life: 8});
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

    // The water tells you about the catch. Clean: a few drops. Too early: the blades slap down while they still go forward,
    // and throw a high fan up ahead. Too late: a low sheet to the stern.
    catchSplash(x, y, stroke) {
        const bad = 1 - stroke.catchScore;
        if (bad < 0.07 || stroke.first) return this.splash(x, y, 2);
        if (stroke.catchError > 0) return this.sheet(x, y, Math.round(10 + 22 * bad), bad);
        for (let i = 0, n = Math.round(16 + 40 * bad); i < n; i++) {
            const wide = Math.random() - 0.5;
            this.particles.push({x, y, z: 0.1, vx: 1.5 + 4 * Math.random(), vy: wide * 6,
                vz: (2.5 + 3.5 * Math.random()) * (0.75 + 0.5 * bad), r: 0.07 + Math.random() * 0.09, life: 1.3, color: C.foam});
        }
    }
    sheet(x, y, amount, bad) {
        for (let i = 0; i < amount; i++) {
            this.particles.push({x, y: y + (Math.random() - 0.5) * 0.5, z: 0.05, vx: -(3 + 5 * Math.random()) * (0.7 + 0.5 * bad), vy: (Math.random() - 0.5) * 1.6,
                vz: 0.5 + Math.random() * 1.1, r: 0.06 + Math.random() * 0.08, life: 0.9, color: C.foam});
        }
    }

    boat(b, time, dt, still) {
        const s = b.s, y0 = (b.lane + 0.5) * LANE, x0 = s.distance - 4.1 * BOAT; // distance = the bow ball
        const tired = 1 - s.freshness;
        const bob = still ? 0 : (0.05 * s.chop + 0.1 * Math.max(s.wake, s.surf)) * Math.sin(time * 2.4 + b.lane * 2 + x0 * 0.2);
        const up = bob + 0.24 * s.rise;                // the hull comes out of the water
        const p = (x, y, z = 0) => [x0 + x * BOAT, y0 + y * BOAT, (z + up) * BOAT];
        const onWater = (x, y) => [x0 + x * BOAT, y0 + y * BOAT, 0];

        // the oars sweep from P.ANGLE[0] degrees at the catch to P.ANGLE[1] at the finish
        const angle = (P.ANGLE[0] + (P.ANGLE[1] - P.ANGLE[0]) * s.oar) * Math.PI / 180;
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
                if (s.phase === 'drive') this.catchSplash(x, y, s.stroke);
                if (b.lastPhase === 'drive' && s.phase !== 'ready') this.puddle(x, y, s.strokes[s.strokes.length - 1]);
                if (s.phase === 'crab' && s.crab.side === o.side) this.splash(x, y, 40);
            }
            b.lastPhase = s.phase;
        }

        // caught too late: the blades miss the first part of the stroke and tear a white track along the water
        if (s.phase === 'drive' && s.stroke.catchError > 0 && !s.stroke.first && s.phaseTime < 0.3 && s.stroke.catchScore < 0.93) for (const o of oars) {
            const [x, y] = onWater(o.blade[0], o.blade[1]), bad = 1 - s.stroke.catchScore;
            this.flat(x, y, 0.45 + 0.5 * bad, C.foam, 0.8);
            if (Math.random() < dt * (30 + 50 * bad)) this.sheet(x, y, 2, bad);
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
        // in the puddles of the boat next to you the water is stirred: it bubbles around your blades
        if (b.prompt && s.phase === 'drive' && s.inPuddles > 0.1) for (const o of oars) {
            const [x, y] = onWater(o.blade[0], o.blade[1]);
            if (Math.random() < dt * 14) this.splash(x, y, 1);
        }
        // held on too long against the wind with a tired back and arms: the blades hang and hold the boat
        if (s.phase === 'drive' && s.lean * s.hung > 0.15 && s.arms > 0.65) for (const o of oars) {
            const [x, y] = onWater(o.blade[0], o.blade[1]);
            if (Math.random() < dt * 40 * s.lean * s.hung) this.splash(x, y, 2);
            this.flat(x, y, 0.6, C.foam, 0.3 + 0.4 * s.lean * s.hung);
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

        // on the waves of the launch: a white wave under the stern pushes, and the bow throws up foam
        const surf = b.surfs = (b.surfs || 0) + (s.surfing * clamp(s.speed / 3, 0, 1) - (b.surfs || 0)) * Math.min(1, dt * 5);
        if (surf > 0.03) {
            const roll = still ? 0 : time * 9;
            this.g.globalAlpha = 0.85 * surf;
            for (const side of [-1, 1]) {
                for (let i = 0; i < 3; i++) { const back = -3.4 - i * 1.5 - 0.35 * Math.sin(roll + i), wide = 0.5 + i * 0.32; this.line([onWater(back + 0.9, side * wide * 0.55), onWater(back, side * wide), onWater(back - 1.2, side * wide * 1.15)], C.white, 0.26 - 0.06 * i); }
                this.line([onWater(4.3, side * 0.08), onWater(3.2, side * (0.5 + 0.08 * Math.sin(roll))), onWater(1.9, side * 0.85)], C.white, 0.2);
            }
            for (let i = 0; i < 7; i++) { const fly = still ? 0.4 : (time * 1.9 + i * 0.37) % 1; this.dot(...onWater(3.6 - 2.6 * fly, (i % 2 ? 1 : -1) * (0.25 + 0.75 * fly)).slice(0, 2), (0.15 + 1.6 * fly * (1 - fly)) * BOAT, 0.1 * (1.2 - fly), C.white); }
            this.g.globalAlpha = 1;
        }

        // hull
        const half = [[4.1, 0], [2.6, 0.17], [1, 0.27], [-1, 0.27], [-2.6, 0.17], [-4.1, 0]].map(([x, w]) => [x, w * (b.beam || 1)]);
        const near = half.map(([x, w]) => p(x, w, 0.24)), far = half.map(([x, w]) => p(x, -w, 0.24)).reverse();
        this.poly([...near, ...half.map(([x, w]) => p(x, w * 0.8, 0)).reverse()], b.shade);
        this.poly([...near, ...far], b.color);
        if (b.material === 'cedar') for (const k of [-0.5, 0, 0.5]) this.line(half.map(([x, w]) => p(x * 0.97, w * k, 0.245)), b.shade, 0.035);
        // carbon: bare at both ends
        if (b.material === 'carbon') for (const e of [1, -1]) this.poly([p(4.1 * e, 0, 0.245), p(2.6 * e, 0.17, 0.245), p(1.9 * e, 0.21, 0.245), p(1.9 * e, -0.21, 0.245), p(2.6 * e, -0.17, 0.245)], '#2b3338');
        this.poly([p(1.35, 0.17, 0.25), p(1.35, -0.17, 0.25), p(-1.25, -0.17, 0.25), p(-1.25, 0.17, 0.25)], C.ink);
        this.dot(...p(4.1, 0, 0.24), 0.11, C.white);

        const oar = o => {
            this.line([p(0.25, o.side * 0.25, 0.25), p(...o.pin), p(-0.45, o.side * 0.25, 0.25)], '#d5dde0', 0.07);
            this.line([p(...o.hand), p(...o.pin), p(...o.mid), p(...o.neck)], b.oars && b.oars !== 'cleaver' ? '#c98f4c' : '#20262a', 0.09);
            // feathered on the recovery, square in the water
            this.g.globalAlpha = depth === 1 ? 0.45 : 1;       // under water
            const shape = BLADES[b.oars] || BLADES.cleaver, d = o.blade.map((v, i) => v - o.neck[i]), long = Math.hypot(...d) || 1, u = d.map(v => v / long);
            const flat = Math.hypot(u[0], u[1]) || 1, wide = inWater ? [0, 0, -1] : [-u[1] / flat * o.side, u[0] / flat * o.side, 0];
            this.poly(shape.map(([x, w]) => p(...o.neck.map((v, i) => v + u[i] * x + wide[i] * w))), b.blade, 'rgba(18,48,58,.55)');
            this.g.globalAlpha = 1;
        };
        oar(oars[0]);

        // rower: faces the stern, slides to the bow during the drive
        const breath = still ? 0 : Math.sin(time * (3 + 5 * tired)) * 0.02 * (1 + 3 * tired);
        const slump = 0.1 * smooth((tired - 0.4) / 0.6);
        const hip = [-0.14 + 0.62 * s.legs, 0, sit];             // seat and foot stretcher sit well towards the bow, seen from the oarlocks
        const lean = -0.42 + 0.85 * s.back + 0.35 * swung;      // radians, to the stern at the catch
        const tall = 0.62 - slump + breath;
        const shoulder = [hip[0] + Math.sin(lean) * tall, 0, hip[2] + Math.cos(lean) * tall];
        const foot = [-0.84, 0, 0.36];
        const reach = Math.hypot(hip[0] - foot[0], hip[2] - foot[2]);
        const bend = Math.sqrt(Math.max(0, 0.69 * 0.69 - reach * reach / 4));
        const knee = [(hip[0] + foot[0]) / 2, 0, (hip[2] + foot[2]) / 2 + bend];
        const flushed = this.mix(b.skin, '#e8503a', 0.6 * smooth((tired - 0.25) / 0.65));
        // the part you push gets a red tint, which fades in about a second after you let go. The part that is working lights up a little.
        // It counts from about 0.04 s, so letting go a moment late doesn't add the next part.
        const glow = b.glow ||= {legs: 0, back: 0, arms: 0};
        for (const part of PARTS) glow[part] = s.phase === 'drive' && s.held[part] && s.stroke.on[part] > 0.5 ? Math.min(1, glow[part] + dt * 9) : glow[part] * Math.exp(-dt * 2);
        const lit = (color, on, part) => { if (this.plain) return color; const c = inWater && on ? this.mix(color, '#fff36b', 0.4 * (1 - glow[part])) : color; return glow[part] > 0.03 ? this.mix(c, PUSHED, 0.78 * glow[part]) : c; };
        const fat = {slim: 0.84, sturdy: 1.2, big: 1.5}[b.build] || 1, strong = {thin: 0.78, strong: 1.35, huge: 1.75}[b.muscles] || 1, legs = 0.4 + 0.6 * fat;
        const legsOn = s.legs < 1, backOn = s.legs > P.JOIN && s.back < 1, armsOn = s.back > P.JOIN_ARMS && s.arms < 1;
        const arm = o => {
            const sh = [shoulder[0], o.side * 0.22, shoulder[2] - 0.05];
            const mid = [(sh[0] + o.hand[0]) / 2 + 0.24 * s.arms, (sh[1] + o.hand[1]) / 2 + o.side * 0.14 * s.arms,
                (sh[2] + o.hand[2]) / 2 - 0.05];
            this.line([p(...sh), p(...mid), p(...o.hand)], lit(b.skin, armsOn, 'arms'), 0.16 * Math.min(1, strong) * (0.7 + 0.3 * fat));
            if (strong > 1) this.line([p(...sh), p(...mid)], lit(b.skin, armsOn, 'arms'), 0.16 * strong * (0.7 + 0.3 * fat));      // biceps
        };
        arm(oars[0]);
        for (const side of [-1, 1]) {
            const w = v => p(v[0], side * 0.11, v[2]);
            this.line([w(hip), w(knee)], lit(b.suit, legsOn, 'legs'), 0.22 * legs);
            this.line([w(knee), w(foot)], lit(b.skin, legsOn, 'legs'), 0.17 * legs);
        }
        this.line([p(...hip), p(...shoulder)], lit(b.suit, backOn, 'back'), 0.44 * (0.55 + 0.45 * fat));
        if (fat > 1) this.dot(...p(hip[0] - 0.09 * fat, 0, hip[2] + 0.2), 0.24 * fat, lit(b.suit, backOn, 'back'));       // a belly
        this.line([p(hip[0], 0, hip[2] + 0.12), p(...shoulder)], b.trim, 0.12);
        const head = [shoulder[0] + Math.sin(lean) * 0.2 - 0.03, 0, shoulder[2] + 0.25 - slump * 0.6];
        this.dot(...p(...head), 0.23, flushed);
        if (b.style === 'long') this.line([p(head[0] + 0.12, 0, head[2]), p(head[0] + 0.2, 0, head[2] - 0.32)], b.hair, 0.26);
        if (b.style === 'bun') this.dot(...p(head[0] + 0.2, 0, head[2] + 0.2), 0.12, b.hair);
        if (b.style !== 'bald') this.dot(...p(head[0] + 0.05, 0, head[2] + 0.08), b.style === 'curls' ? 0.27 : 0.21, b.style === 'cap' ? b.trim : b.hair);
        this.dot(...p(head[0] - 0.08, 0, head[2] - 0.03), 0.16, flushed);
        if (b.beard === 'full' || b.beard === 'goatee') this.dot(...p(head[0] - 0.13, 0, head[2] - 0.12), b.beard === 'full' ? 0.12 : 0.08, b.hair);
        // only in the close-up of the replay: a face that works hard
        if (this.close) {
            const f = (x, z, r, color) => this.dot(...p(head[0] - 0.08 + x, 0, head[2] - 0.03 + z), r, color), skin = this.mix(flushed, C.ink, 0.22), e = b.extra;
            f(-0.09, -0.012, 0.045, flushed); f(0.055, -0.01, 0.042, skin);
            if (e === 'sunglasses' || e === 'glasses') { this.line([p(head[0] - 0.14, 0, head[2]), p(head[0] - 0.02, 0, head[2] - 0.01)], C.ink, 0.025); f(-0.05, 0.022, 0.05, e === 'glasses' ? '#d8eef2' : C.ink); if (e === 'glasses') f(-0.055, 0.022, 0.018, C.ink); }
            else { f(-0.05, 0.018, 0.034, C.white); f(-0.057, 0.018, 0.018, b.eye || C.ink); }
            this.line([p(head[0] - 0.155, 0, head[2] + 0.012), p(head[0] - 0.105, 0, head[2] + 0.024)], b.hair, 0.026);
            if (this.relaxed) this.line([p(head[0] - 0.15, 0, head[2] - 0.082), p(head[0] - 0.125, 0, head[2] - 0.09), p(head[0] - 0.095, 0, head[2] - 0.072)], C.ink, 0.022);       // before the start: a smile
            else this.line([p(head[0] - 0.145, 0, head[2] - 0.082), p(head[0] - 0.105, 0, head[2] - 0.078)], C.ink, 0.05);
            if (!this.relaxed) this.line([p(head[0] - 0.142, 0, head[2] - 0.081), p(head[0] - 0.108, 0, head[2] - 0.079)], C.white, 0.026);        // teeth
        }
        arm(oars[1]);
        oar(oars[1]);
        if (crab && crab.animal) { const o = oars.find(o => o.stuck), [x, y] = onWater(...o.blade); this.crabAt(x, y, 0.5, true); }

        if (!still && Math.random() < dt * 9 * smooth((tired - 0.3) / 0.6)) this.sweat(...p(...head));

        // name on the water behind the boat, gap to the player in boat lengths
        const mine = b.prompt && this.lanes > 1;
        if (!mine) this.text(b.name, ...p(-4.6, 0.12), b.prompt ? C.yellow : 'rgba(255,255,255,.92)', b.prompt ? 1.1 : 0.95, 'right');
        // yours has a sign with an arrow above your head, on top of everything else
        else if (!crab && !this.plain) this.mark = () => {
            const [x, y] = this.at(x0 + 0.1 * BOAT, y0, 1.75 * BOAT), g = this.g, size = clamp(1.15 * this.scale, 15, 24), wide = size * 2.3, high = size * 1.3, tip = size * 0.6;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x - tip, y - tip); g.lineTo(x - wide / 2, y - tip); g.lineTo(x - wide / 2, y - tip - high); g.lineTo(x + wide / 2, y - tip - high); g.lineTo(x + wide / 2, y - tip); g.lineTo(x + tip, y - tip); g.closePath();
            g.fillStyle = C.yellow; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
            g.font = `700 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`; g.textAlign = 'center'; g.fillStyle = C.ink; g.fillText('YOU', x, y - tip - high * 0.23);
        };
        if (s.ten && s.finishTime === null) this.text(String(Math.min(P.TEN.strokes, s.ten)), ...p(mine ? 1.5 : 0.3, 0, b.prompt && !mine ? 2.6 : 2.3), C.yellow, 1.5);      // a power ten
        // the one message that always shows: it asks you to do something
        if (crab && b.prompt) this.onTop = () => {       // drawn last, over cables and birds
            const beat = still ? 1 : 1 + 0.08 * Math.sin(time * 22);
            this.text(b.prompt, ...p(0, 0, 2.75), C.white, 1.5 * beat);
            this.line([p(-1.3, 0, 2.35), p(1.3, 0, 2.35)], C.ink, 0.36);
            this.line([p(-1.3, 0, 2.35), p(-1.3 + 2.6 * clamp(crab.freed, 0, 1), 0, 2.35)], C.yellow, 0.24);
        };
    }
    mix(a, b, t) {
        const c = h => h[0] === '#' ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : h.match(/\d+/g).map(Number);
        const p = c(a), q = c(b);
        return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * t))})`;
    }
}

// the shape of the water; other courses change these
Object.assign(View.prototype, {lanes: 6, middle: 3 * LANE, edge: -2.2, near: 6 * LANE + 5.5, traffic: []});
View.LANE = LANE; View.BOAT = BOAT; window.RegattaView = View;
window.RegattaColors = C;
})();
