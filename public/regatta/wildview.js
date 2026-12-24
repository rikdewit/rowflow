// What you see of the Wild race (rules in wild.js). Adds to the View of view.js, so it works on every course.
(function() {
const View = RegattaView.prototype, C = RegattaColors, {LANE} = RegattaView, {clamp, smooth} = Rowing, {RULES} = WildRace;
const GOOD = '#36c26a', PAPER = ['#ffd21f', '#e2412f', '#ffffff', '#2fa36b', '#f08a3c'];

Object.assign(View, {
    middleOf(boat) { return (boat.lane + 0.5) * LANE; },
    ring(x, y, r, color, width, alpha = 1) {
        const g = this.g, [a, b] = this.at(x, y), R = r * this.scale;
        g.globalAlpha = alpha; g.beginPath(); g.ellipse(a, b, R, R * 0.72, 0, 0, 7);
        g.strokeStyle = color; g.lineWidth = Math.max(1.5, width * this.scale); g.stroke(); g.globalAlpha = 1;
    },
    // on the water, under the boats
    wildWater(boats, player) {
        const w = this.wild, {BUOYS, WAKE} = RULES, now = this.still ? 0 : this.now;
        for (const r of w.rings) for (const back of [0, 1.6]) {
            const R = r.age * WAKE.speed - back;
            if (R > 0) this.ring(r.x, r.y, R, C.foam, 0.28, 0.75 * (1 - R / WAKE.reach));
        }
        for (const b of boats) {
            const s = b.s, y = this.middleOf(b), x = s.distance;
            // riding a wave: streaks beside the hull that grow brighter until you are thrown past
            if (b.wild.riding || b.wild.sling) for (let i = 0; i < 6; i++) {
                const strong = b.wild.sling ? 1 : 0.25 + 0.6 * b.wild.charge, side = i % 2 ? 1 : -1, at = x - 1 - ((now * (b.wild.sling ? 16 : 7) + i * 3.1) % 15);
                this.g.globalAlpha = strong; this.line([[at, y + side * (1.2 + i * 0.12)], [at - 2.4, y + side * (1.4 + i * 0.12)]], b.wild.sling ? C.yellow : C.foam, 0.16);
            }
            this.g.globalAlpha = 1;
        }
        const s = player.s, y = this.middleOf(player), racing = s.finishTime === null && s.phase !== 'ready', next = s.nextCatch;
        const ahead = w.buoys.filter(o => o.lane === player.lane && !o.taken && o.x > next - 2 && o.x - s.distance < 24);
        // where your blades go in if you keep this rhythm: the next catch and the two after it
        if (racing && ahead.length && s.rate) for (let i = 0; i < 3; i++) {
            const x = next + i * w.cycle(player);
            this.ring(x, y + BUOYS.side, 0.45, C.white, 0.09, 0.95 - 0.25 * i);
        }
        for (const o of w.buoys) {
            if (o.taken || !this.seen(o.x)) continue;
            const by = (o.lane + 0.5) * LANE + BUOYS.side, mine = o.lane === player.lane, z = 0.1 + 0.07 * Math.sin(now * 2.6 + o.x), hit = mine && racing && Math.abs(next - o.x) <= BUOYS.grab;
            if (hit) this.ring(o.x, by, 1.25, GOOD, 0.2);
            this.g.globalAlpha = mine ? 1 : 0.55;
            this.flat(o.x + 0.1, by + 0.15, 0.7, C.deep, mine ? 0.7 : 0.35);
            this.g.globalAlpha = mine ? 1 : 0.55;
            this.box(o.x - 0.5, o.x + 0.5, by - 0.45, by + 0.45, z, z + 0.95, hit ? GOOD : C.yellow, '#c99a00', '#ffe98a');
            this.text('?', o.x, by + 0.45, z + 0.18, C.ink, 1.05);
            this.g.globalAlpha = 1;
        }
        // the duck family, mother first
        for (const f of w.families) {
            if (f.y === null || f.gone > 3 || !this.seen(f.x)) continue;
            const danger = racing && w.ducks(player, next) === f && f.x - s.distance < 24;
            w.brood(f).forEach((d, i) => {
                if (d < -1.5 || d > this.lanes * LANE + 1.5) return;
                const k = i ? 0.62 : 1.05, away = f.gone ? f.gone * (3 + i) : 0, x = f.x + away * (i % 2 ? 1 : -0.6), z = f.gone ? 1.6 * f.gone * (1 + i * 0.15) : 0.05 * Math.sin(now * 5 + i);
                if (danger) this.ring(f.x, d, 0.8 * k + 0.2, C.red, 0.14);
                const p = (a, b, c) => [x + b * k, d + a * k * f.dir, z + c * k], body = i ? '#f2cf3a' : '#8a6a45';
                this.flat(x, d, 0.4 * k, C.deep, 0.5);
                this.line([p(-0.32, 0, 0.2), p(0.2, 0, 0.18)], body, 0.36 * k);
                this.line([p(0.22, 0, 0.2), p(0.3, 0, 0.42)], body, 0.15 * k);
                this.dot(...p(0.32, 0, 0.5), 0.17 * k, i ? body : '#6e5030');
                this.line([p(0.42, 0, 0.48), p(0.6, 0, 0.45)], '#f0702a', 0.1 * k);
                if (f.gone) for (const side of [-1, 1]) this.line([p(0, 0, 0.25), p(-0.1, side * 0.6, 0.3 + 0.45 * Math.sin(this.now * 30 + i))], '#6e5a48', 0.17 * k);
            });
        }
    },
    // above the boats
    wildAir(boats, player) {
        const w = this.wild, now = this.still ? 0 : this.now;
        for (const b of boats) {
            const x = b.s.distance - 7, y = this.middleOf(b), me = b.wild;
            if (me.gust > 0) for (let i = 0; i < 7; i++) {          // wind lines past the boat
                const at = x - 9 + ((now * 15 + i * 4.3) % 19), z = 0.7 + (i % 4) * 0.55;
                this.g.globalAlpha = 0.8; this.line([[at, y + (i % 3 - 1) * 1.1, z], [at + 2.6, y + (i % 3 - 1) * 1.1, z]], C.white, 0.09);
            }
            this.g.globalAlpha = 1;
            if (me.ten > 0) this.text(String(me.ten), x, y, 3, C.yellow, 1.5);
            if (me.item && b !== player) this.text('?', x, y, 2.7, C.yellow, 1.1);
            if (me.spots) for (const [a, c, r] of [[0, 0, 0.2], [0.35, 0.18, 0.13], [-0.3, -0.12, 0.15], [1.4, 0.1, 0.2], [-1.5, -0.15, 0.17]]) this.dot(x + a, y + c, Math.abs(a) < 1 ? 1.75 : 0.45, r, '#f7f8f2');
            if (w.roaring === b && !this.still && Math.random() < this.dt * 26) this.particles.push({x: x + 6 * Math.random() - 1, y: y - 3 - 2 * Math.random(), z: 4, vx: 3 + 2 * Math.random(), vy: 1.5,
                vz: 1, r: 0.12, life: 1.3, color: PAPER[Math.floor(Math.random() * PAPER.length)]});
        }
        for (const f of w.flying) {
            const t = f.age / RULES.THROW, x = f.from[0] + (f.x - f.from[0]) * t, y = f.from[1] + (f.line * LANE - f.from[1]) * t;
            this.flat(x, y, 0.5, C.ink, 0.3);
            this.crabAt(x, y, 6 * t * (1 - t) * 2, true);
        }
        for (const u of w.gulls) {
            const {flies} = RULES.GULL, x = u.to.s.distance - 7, y = this.middleOf(u.to), t = u.age - flies, k = clamp(u.age / flies, 0, 1);
            const gx = x + (t < 0 ? -22 * (1 - smooth(k)) : 9 * t), gy = y - 1, gz = (t < 0 ? 4.6 : 4.6 + 2 * t), beat = Math.sin(now * 13) * 0.6;
            // a mark on the boat it is after
            if (t < 0) this.ring(x, y, 2.4 - 1.2 * k, C.white, 0.14, 0.4 + 0.6 * k);
            const p = (a, b, c) => [gx + a * 1.8, gy + b * 1.8, gz + c * 1.8];
            this.flat(gx, y, 0.6, C.ink, 0.3);
            for (const side of [-1, 1]) this.poly([p(0.25, 0, 0.05), p(0.3, side * 0.7, 0.15 + beat * 0.6), p(-0.3, side * 1.6, beat), p(-0.15, side * 0.6, 0.08 + beat * 0.5), p(-0.25, 0, 0.05)], side < 0 ? '#dfe5e6' : C.white, '#8fa3ab');
            this.line([p(-0.45, 0, 0), p(0.3, 0, 0.05)], C.white, 0.6);
            this.dot(...p(0.42, 0, 0.12), 0.32, C.white); this.dot(...p(0.5, 0.1, 0.17), 0.07, C.ink);
            this.line([p(0.58, 0, 0.1), p(0.78, 0, 0.04)], '#f0a020', 0.14);
            if (t > -0.4 && t < 0) this.dot(x, y, 1.5 + 3 * (-t / 0.4), 0.24, '#f7f8f2');
        }
    },
    // White all over your screen. It lands with a smack, runs down and slowly slides off.
    splat(player) {
        const left = player.wild.white, {lasts} = RULES.GULL;
        if (left <= 0) { this.mess = null; return; }
        const g = this.g, size = Math.min(this.w, this.h * 1.6), age = lasts - left;
        if (!this.mess || age < this.mess.age) {
            const [x, y] = this.at(player.s.distance - 6, this.middleOf(player));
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
