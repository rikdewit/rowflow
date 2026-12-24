// Henley Royal Regatta on the Thames, seen from the Buckinghamshire side. Crews row upstream: Temple Island at the start, then the
// Barrier, Fawley, Remenham and the enclosures on the Berkshire bank, and after the finish the church and Henley Bridge.
// Only drawing: the rules of the course are in course.js.
(function() {
const C = RegattaColors, {LANE} = RegattaView, {clamp, smooth} = Rowing, {COURSES, CROSS} = Course;
const WIDE = 2 * LANE, EDGE = -7, NEAR = WIDE + 13, BOOM = 1.2, OPEN = 9;     // m; OPEN: half an opening in the booms
const chance = n => Math.abs(Math.sin(n * 127.1 + 311.7) * 43758.5) % 1;
const pick = (list, r) => list[Math.floor(r * list.length) % list.length];
const TEAL = '#2f8f8b', CREAM = '#f4ecd6', STRAW = '#ecd9a0', NAVY = '#1c2f57', STONE = '#e9d9ae', WALL = '#cdbb8c', LEAD = '#7b8794', TIMBER = '#b98d5c', LAWN = '#8dbb57';
// [blazer, stripes or edge, tie]. Navy, Leander pink, dark and light blue, and striped club blazers
const BLAZERS = [[NAVY, null, C.red], [NAVY, null, C.yellow], ['#e58aa6', null, NAVY], ['#8ec3e6', C.white, NAVY], [CREAM, NAVY, NAVY], ['#a8283a', C.white, C.white],
    ['#1f5b43', C.yellow, C.yellow], [CREAM, '#a8283a', '#a8283a'], ['#5d3a78', C.white, C.yellow], ['#8b8f96', null, '#e58aa6'], ['#2f62ad', null, C.white], [C.white, '#e58aa6', NAVY]];
const DRESSES = ['#f2b8c6', '#f6e27a', '#ffffff', '#9fd0c4', '#e7705c', '#b9c6ee', '#d9a6d6'];
const BUNTING = [C.red, C.white, NAVY, C.yellow, TEAL];
const TEMPLE = 24;      // m from the upstream end of the island
const FULL = COURSES.henley.metres[2000] * Course.SCALE;

class HenleyView extends RegattaView {
    tall() { return this.w < 700 ? 35 : 31; }
    // back a bit for the island and for the enclosures
    shot(goal) {
        const island = smooth(1.7 - Math.abs(this.camera - this.island + TEMPLE + 8) / 32), end = smooth((this.camera - goal + 75) / 40);
        return [Math.max(0.55 * island, 0.75 * end), 2.2 - 3.4 * island + 2.6 * end];
    }
    populate(goal) {
        this.island = Math.min(112, Math.max(66, 0.32 * goal));     // where it ends: shorter in a short race
        super.populate(goal);
        this.ducks = this.ducks.filter(() => Math.random() < 0.6);
        // swans keep to the sides, and pleasure boats go up and down outside the booms
        this.swans = [];
        for (let x = 20; x < goal + 40; x += 60 + 70 * Math.random()) {
            const y = Math.random() < 0.5 ? -4.5 : WIDE + 8.2, n = 1 + Math.floor(Math.random() * 3);
            for (let i = 0; i < n; i++) this.swans.push([x + i * 1.9, y + (i % 2) * 0.7, Math.random() * 6]);
        }
        this.cruising = [];
        for (let x = this.island + 40; x < goal + 60; x += 45 + 50 * Math.random()) this.cruising.push({x, v: (Math.random() < 0.6 ? 1 : -0.8) * (1.2 + Math.random()), type: Math.floor(Math.random() * 3)});
        this.openings = COURSES.henley.openings.map(o => o * goal);
    }
    // ---- people in club colours ----
    // Every guest is one of 90 people, drawn once and then copied: hundreds of them stand along the last stretch.
    guest(x, y, z, seed, cheer = 0, sits = false) {
        const [sx, sy] = this.at(x, y, z), edge = 3 * this.scale;
        if (sx < -edge || sx > this.w + edge || sy < -edge || sy > this.h + edge) return;
        const who = Math.floor(chance(seed) * 90), key = who + (sits ? 100 : 0) + (cheer ? 200 : 0), size = this.base * (window.devicePixelRatio > 1 ? 2 : 1.25);
        if (this.albumSize !== size) { this.album = new Map(); this.albumSize = size; }
        let picture = this.album.get(key);
        if (!picture) {
            picture = document.createElement('canvas');
            picture.width = Math.ceil(1.6 * size); picture.height = Math.ceil(2.2 * size);
            const mine = [this.g, this.scale, this.ox, this.oy, this.camera];
            Object.assign(this, {g: picture.getContext('2d'), scale: size, camera: 0, ox: 0, oy: 0});
            const [a, b] = this.at(0, 0, 0);
            this.ox = 0.8 * size - a; this.oy = 1.95 * size - b;
            this.portrait(who, cheer, sits);
            [this.g, this.scale, this.ox, this.oy, this.camera] = mine;
            this.album.set(key, picture);
        }
        const up = cheer && !this.still ? cheer * Math.max(0, Math.sin(this.now * 7 + chance(seed + 1) * 20)) * 0.25 : 0, [a, b] = this.at(x, y, z + up), s = this.scale;
        this.g.drawImage(picture, a - 0.8 * s, b - 1.95 * s, 1.6 * s, 2.2 * s);
    }
    portrait(seed, cheer, sits) {
        const x = 0, y = 0;
        const r = chance(seed), r2 = chance(seed * 1.7 + 5), r3 = chance(seed * 2.3 + 9), skin = pick(C.skin, r2 * 7 % 1);
        const h = sits ? -0.35 : 0;
        if (r < 0.62) {       // blazer, light trousers, tie
            const [coat, stripe, tie] = pick(BLAZERS, r / 0.62);
            if (!sits) this.line([[x, y, h + 0.1], [x, y, h + 0.6]], r2 > 0.4 ? CREAM : '#c9c3b4', 0.36);
            this.line([[x, y, h + 0.72], [x, y, h + 1.12]], coat, 0.54);
            if (stripe) for (const d of [-0.15, 0.15]) this.line([[x + d, y, h + 0.6], [x + d, y, h + 1.2]], stripe, 0.07);
            this.line([[x, y, h + 0.95], [x, y, h + 1.27]], C.white, 0.15);
            this.line([[x, y, h + 0.82], [x, y, h + 1.2]], tie, 0.07);
        } else {              // summer dress
            const dress = pick(DRESSES, r3);
            this.poly([[x - 0.14, y, h + 1.2], [x + 0.14, y, h + 1.2], [x + 0.36, y, h + 0.25], [x - 0.36, y, h + 0.25]], dress);
            this.line([[x, y, h + 0.8], [x, y, h + 1.1]], dress, 0.38);
        }
        this.dot(x, y, h + 1.5, 0.23, skin);
        // boater with a ribbon, panama, club cap, wide hat, or nothing
        const hat = (color, ribbon, wide) => {
            this.line([[x - wide, y, h + 1.62], [x + wide, y, h + 1.62]], color, 0.09);
            this.line([[x - 0.11, y, h + 1.74], [x + 0.11, y, h + 1.74]], color, 0.22);
            this.line([[x - 0.17, y, h + 1.67], [x + 0.17, y, h + 1.67]], ribbon, 0.07);
        };
        if (r >= 0.62) { if (r2 < 0.7) hat(pick(DRESSES, r2 * 5 % 1), C.white, 0.42); else this.dot(x, y + 0.02, h + 1.6, 0.21, pick(['#4a2c1a', '#e8c66a', '#1b1512'], r3)); }
        else if (r3 < 0.42) hat(STRAW, pick([NAVY, C.red, '#e58aa6', TEAL], r2), 0.33);
        else if (r3 < 0.6) hat('#fbf6e6', '#3a2a20', 0.3);
        else if (r3 < 0.75) this.line([[x - 0.12, y, h + 1.68], [x + 0.2, y, h + 1.64]], pick(BLAZERS, r2)[0], 0.18);
        else this.dot(x, y, h + 1.6, 0.2, pick(['#4a2c1a', '#e8c66a', '#1b1512', '#b9b4a8'], r2));
        if (cheer && r2 > 0.62) this.line([[x + 0.2, y, h + 1.1], [x + 0.42, y, h + 1.75]], skin, 0.12);
    }
    crowd(x0, x1, y, z, seed, full, cheer) {
        const step = 0.82;
        for (let i = Math.ceil(x0 / step); i * step < x1; i++) if (chance(i * 1.3 + seed) < full) this.guest(i * step + 0.25 * chance(i + seed), y, z, i * 3.7 + seed, cheer);
    }

    // ---- buildings ----
    bunting(x0, x1, y, z) {
        const n = Math.round((x1 - x0) / 1.1), at = i => [x0 + (x1 - x0) * i / n, y, z - 0.35 * Math.sin(Math.PI * (i % 6) / 6)];
        this.line(Array.from({length: n + 1}, (_, i) => at(i)), C.white, 0.04);
        for (let i = 0; i < n; i++) { const [x, , h] = at(i); this.poly([[x, y, h], [x + 0.6, y, h], [x + 0.3, y, h - 0.55]], BUNTING[i % 5]); }
    }
    // a long white tent, or one with blue-green stripes, with scallops along the edge
    marquee(x0, x1, y0, y1, h, stripes) {
        if (!this.seen(x0, x1)) return;
        const middle = (y0 + y1) / 2, top = h + (y1 - y0) * 0.32, n = Math.round((x1 - x0) / 1.6), w = (x1 - x0) / n;
        this.box(x0, x1, y0, y1, 0, h, '#eef1ec', '#d3d8d2', C.white);
        this.poly([[x0, y0, h], [x0, middle, top], [x0, y1, h]], '#dfe4de');
        this.poly([[x0 + 0.4, y1, 0.1], [x1 - 0.4, y1, 0.1], [x1 - 0.4, y1, h - 0.6], [x0 + 0.4, y1, h - 0.6]], '#5b6a62');
        this.crowd(x0 + 0.8, x1 - 0.6, y1 + 0.05, 0.1, x0, 0.4, 0);
        this.poly([[x0, middle, top], [x1, middle, top], [x1, y0, h], [x0, y0, h]], '#cfd6d0');
        for (let i = 0; i < n; i++) {
            const a = x0 + i * w, color = stripes && i % 2 ? TEAL : '#fdfefb';
            this.poly([[a, middle, top], [a + w, middle, top], [a + w, y1 + 0.2, h], [a, y1 + 0.2, h]], color, stripes ? null : '#dfe5df');
            this.poly([[a, y1 + 0.2, h], [a + w, y1 + 0.2, h], [a + w, y1 + 0.2, h - 0.35], [a + w / 2, y1 + 0.2, h - 0.6], [a, y1 + 0.2, h - 0.35]], color);
        }
    }
    pagoda(x, y, size, h, color = '#fdfefb') {
        if (!this.seen(x, x + size)) return;
        const top = [x + size / 2, y - size / 2, h + size * 0.55];
        for (const [a, b] of [[0, -size], [size, -size]]) this.line([[x + a, y + b, 0], [x + a, y + b, h]], '#d5dad4', 0.12);
        this.crowd(x + 0.7, x + size - 0.5, y - size * 0.45, 0, x, 0.55, 0);
        for (const a of [0, size]) this.line([[x + a, y, 0], [x + a, y, h]], C.white, 0.14);
        this.poly([[x, y - size, h], top, [x, y, h]], '#d9dfd9');
        this.poly([[x, y, h], [x + size, y, h], top], color, '#dfe5df');
        this.poly([[x + size, y, h], [x + size, y - size, h], top], '#e8ece7');
        this.poly([[x, y, h], [x + size, y, h], [x + size, y, h - 0.4], [x, y, h - 0.4]], color);
        this.pennant(...top, 1, BUNTING[Math.floor(chance(x) * 5)]);
    }
    // rows of seats under a striped roof
    grandstand(x0, x1, y, color) {
        if (!this.seen(x0, x1)) return;
        const rows = 4, deep = rows * 1.1;
        for (const x of [x0 + 0.2, (x0 + x1) / 2, x1 - 0.2]) this.line([[x, y - deep, 0], [x, y - deep, 6]], '#d5dad4', 0.16);
        for (let row = rows - 1; row >= 0; row--) {
            const b = y - row * 1.1, z = 0.7 + row * 0.75;
            this.box(x0, x1, b - 1.1, b, 0, z, row ? '#dfe5e2' : '#f6f8f5', '#b9c3bf', '#e6ebe8');
            this.crowd(x0 + 0.7, x1 - 0.4, b - 0.5, z - 0.05, x0 + row * 11, 0.9, 0.8);
        }
        const n = Math.round((x1 - x0) / 1.5), w = (x1 - x0) / n;
        for (let i = 0; i < n; i++) {
            const a = x0 + i * w, c = i % 2 ? color : '#fdfefb';
            this.poly([[a, y - deep, 6.6], [a + w, y - deep, 6.6], [a + w, y - 1.7, 5.9], [a, y - 1.7, 5.9]], c);
            this.poly([[a, y - 1.7, 5.9], [a + w, y - 1.7, 5.9], [a + w, y - 1.7, 5.45], [a + w / 2, y - 1.7, 5.25], [a, y - 1.7, 5.45]], c);
        }
        for (const x of [x0 + 0.2, x1 - 0.2]) this.line([[x, y - 1.7, 2], [x, y - 1.7, 5.9]], C.white, 0.14);
    }
    // the white stand with two decks right at the finish, over the water
    twoDecks(x0, x1) {
        if (!this.seen(x0, x1)) return;
        const y0 = -10.6, y1 = EDGE + 1.1, posts = [0, 1, 2, 3].map(i => x0 + 0.2 + (x1 - x0 - 0.4) * i / 3);
        for (const x of posts) this.line([[x, y1 - 0.2, -0.2], [x, y1 - 0.2, 0.7]], '#6d7470', 0.3);
        for (const floor of [0.6, 4]) {
            this.box(x0, x1, y0, y1, floor - 0.35, floor, C.white, '#ccd3d0', '#b9ab8c');
            this.poly([[x0, y0, floor], [x1, y0, floor], [x1, y0, floor + 2.8], [x0, y0, floor + 2.8]], '#54625d');
            for (const row of [2, 1, 0]) this.crowd(x0 + 0.6, x1 - 0.4, y1 - 0.8 - row * 1.05, floor + row * 0.3, floor * 9 + row * 7, 0.93, 1);
            this.poly([[x0, y1, floor - 0.35], [x1, y1, floor - 0.35], [x1, y1, floor + 0.75], [x0, y1, floor + 0.75]], '#fbfcfa', '#ccd3d0');
            for (const x of posts) this.line([[x, y1, floor], [x, y1, floor + 3.2]], C.white, 0.2);
        }
        this.box(x0 - 0.4, x1 + 0.4, y0, y1 + 0.4, 7.3, 7.7, C.white, '#ccd3d0', '#eef2ef');
        for (let i = 0; i < 4; i++) this.pennant(x0 + 1 + i * (x1 - x0 - 2) / 3, y0 + 1, 7.7, 2.4, [C.white, NAVY, C.red, '#e58aa6'][i]);
    }
    // the ring of pillars with a dome: of the temple, or striped for the bandstand
    rotunda(x, y, z, r, h, dome, pillar) {
        const ring = (k, size = r) => [x + size * Math.cos(k), y + size * Math.sin(k)], n = 8;
        const pillars = Array.from({length: n}, (_, i) => ring(i * 2 * Math.PI / n + 0.2)).sort((a, b) => a[1] - b[1]);
        const disk = (size, height, color) => this.poly(Array.from({length: 20}, (_, i) => [...ring(i * Math.PI / 10, size), height]), color);
        disk(r * 1.15, z, '#d8caa0');
        pillars.forEach(([a, b], i) => {
            if (i === n / 2) this.rotundaInside(x, y, z, h, dome);
            this.line([[a, b, z], [a, b, z + h]], pillar, 0.26);
            this.line([[a + 0.07, b, z], [a + 0.07, b, z + h]], '#c9c3b2', 0.07);
        });
        disk(r * 1.2, z + h, '#cfcab8'); disk(r * 1.2, z + h + 0.35, '#f7f3e6');
        for (let i = 0; i < 6; i++) disk(r * 1.05 * Math.cos(i * Math.PI / 12.5), z + h + 0.4 + r * 0.85 * Math.sin(i * Math.PI / 12.5), dome[i % dome.length]);
        this.line([[x, y, z + h + r * 0.9], [x, y, z + h + r * 0.9 + 1.1]], C.ink, 0.1);
        this.line([[x - 0.35, y, z + h + r * 0.9 + 0.8], [x + 0.45, y, z + h + r * 0.9 + 0.8]], C.ink, 0.08);
    }
    rotundaInside(x, y, z, h, dome) {
        if (dome.length === 2) { for (const d of [-0.9, 0, 0.9]) { this.line([[x + d, y, z + 0.2], [x + d, y, z + 1.1]], C.red, 0.5); this.dot(x + d, y, z + 1.45, 0.22, C.skin[1]); this.line([[x + d, y + 0.1, z + 1], [x + d + 0.3, y + 0.1, z + 0.8]], C.yellow, 0.16); } }
        else { this.line([[x, y, z], [x, y, z + 0.5]], '#cfcab8', 0.6); this.line([[x, y, z + 0.6], [x, y, z + 1.6]], '#f2efe4', 0.34); this.dot(x, y, z + 1.9, 0.18, '#f2efe4'); }
    }
    leaf(x, y, big, seed) {
        const s = this.still || !this.weather ? 0 : 0.03 * this.weather.speed * Math.sin(this.now * 1.7 + x), light = chance(seed) > 0.5;
        this.line([[x, y, 0], [x, y, big * 1.4]], '#7a5a3a', 0.35);
        this.dot(x + s, y, big * 1.5, big, light ? '#4d8a46' : '#3b7441');
        this.dot(x - big * 0.45 + s, y, big * 1.15, big * 0.65, light ? '#4d8a46' : '#3b7441');
        this.dot(x - big * 0.25 + s * 1.4, y, big * 1.9, big * 0.62, light ? '#76ad58' : C.treeLight);
    }

    // ---- the Berkshire bank ----
    stands(goal) { const z = this.zones(goal); return [z.club, [z.enclosure, goal]]; }
    zones(goal) {
        const enclosure = goal - Math.min(430, Math.max(92, 0.34 * goal));
        const club = Math.min(0.63 * goal - 16, enclosure - 35);
        return {club: [club, club + 30], enclosure, stewards: goal - 62};
    }
    farBank(goal) {
        const a = this.from - 20, b = this.to + 20, z = this.zones(goal), marks = COURSES.henley.marks.map(m => m[1] * goal);
        this.poly([[a, EDGE], [b, EDGE], [b, EDGE - 60], [a, EDGE - 60]], C.bank);
        const built = [...goal < 300 ? [] : [z.club], [z.enclosure - 4, goal + 48], ...marks.map(x => [x - 5, x + 5])];
        for (let row = 4; row >= 0; row--) for (let i = Math.floor(a / 6); i < b / 6; i++) {
            const r = chance(i * 3.1 + row * 17), x = i * 6 + r * 4 + row * 1.7, y = EDGE - 6.5 - row * 3.8 - r * 2;
            if (row < 3 && built.some(([p, q]) => x > p - 2 && x < q + 2) || row < 2 && r < 0.45 || Math.abs(x - goal - 74) < 6) continue;
            this.leaf(x, y, 1.5 + r * 0.9, i + row);
        }
        // the towpath
        this.poly([[a, EDGE - 0.9], [b, EDGE - 0.9], [b, EDGE - 2.4], [a, EDGE - 2.4]], C.path);
        this.hospitality(goal, z);
        this.enclosures(goal, z);
        // walkers everywhere, more and more towards the finish
        const walk = this.still ? 0 : this.now * 0.5;
        for (let i = Math.floor((a - walk) / 2.4); i < (b - walk) / 2.4; i++) {
            const r = chance(i * 9.1), x = i * 2.4 + r * 2 + walk;
            if (r < 0.25 + 0.4 * clamp(x / goal, 0, 1) && x < z.enclosure - 3) this.guest(x, EDGE - 1.3 - r, 0, i * 5.3, 0.3);
        }
        this.line([[a, EDGE], [b, EDGE]], '#6b8f45', 0.4);
        this.line([[Math.max(a, z.enclosure), EDGE + 0.05, -0.05], [Math.min(b, goal + 48), EDGE + 0.05, -0.05]], '#8a7a5c', 0.35);
        this.twoDecks(goal - 15, goal + 1.5);
        this.boards(goal);
        for (const [x, y, turn] of this.swans) if (y < 0 && this.seen(x)) this.swan(x, y, turn);
        for (const t of this.traffic) if (t.y <= -1) this.craft(t.x, t.y, t.heading, 0, 1, t.speed);
    }
    hospitality(goal, z) {
        // fields with now and then a few white tents
        for (let i = Math.floor(this.from / 62); i <= this.to / 62; i++) {
            const x = i * 62 + 20 * chance(i * 4.7);
            if (x < 24 || x + 18 > z.enclosure || (x + 18 > z.club[0] && x < z.club[1])) continue;
            if (COURSES.henley.marks.some(m => m[1] * goal > x - 7 && m[1] * goal < x + 23)) continue;
            for (let k = 0; k < 3; k++) this.pagoda(x + k * 5.4, EDGE - 3.6, 4.6, 2.4);
        }
        // Remenham Club: a lawn behind a hedge, a clubhouse and members in their caps
        if (goal < 300) return;       // no room for it
        const [c, d] = z.club;
        if (!this.seen(c, d)) return;
        this.poly([[c, EDGE - 2.6], [d, EDGE - 2.6], [d, EDGE - 9], [c, EDGE - 9]], LAWN);
        this.box(c + 9, d - 7, EDGE - 11, EDGE - 7, 0, 3, '#f3ece0', '#d5cbb8', '#a65a3c');
        this.poly([[c + 8.5, EDGE - 6.8, 3], [d - 6.5, EDGE - 6.8, 3], [d - 8, EDGE - 9, 5], [c + 10, EDGE - 9, 5]], '#a9583d');
        for (let x = c + 10; x < d - 8; x += 2.2) this.poly([[x, EDGE - 7, 0.6], [x + 1.2, EDGE - 7, 0.6], [x + 1.2, EDGE - 7, 2.2], [x, EDGE - 7, 2.2]], '#4b6672', C.white);
        this.marquee(c, c + 8, EDGE - 9, EDGE - 5.4, 2.5, false);
        for (let row = 2; row >= 0; row--) this.crowd(c + 1, d - 1, EDGE - 3.2 - row * 1.1, 0, row * 13, 0.7, 0.6);
        this.bunting(c, d, EDGE - 2.7, 2.6);
    }
    enclosures(goal, z) {
        const start = z.enclosure, end = goal + 48;
        if (!this.seen(start, end)) return;
        this.poly([[start, EDGE - 0.5], [end, EDGE - 0.5], [end, EDGE - 17], [start, EDGE - 17]], LAWN);
        const back = EDGE - 6.2;
        // blocks of 40 m up to the Stewards' Enclosure
        const n = Math.max(1, Math.round((z.stewards - start) / 40)), size = (z.stewards - start) / n;
        for (let i = 0; i < n; i++) {
            const x = start + i * size, w = size - 3;
            if (!this.seen(x, x + size)) continue;
            if (i % 3 === 0) { this.marquee(x + 1, x + w * 0.62, back - 5, back, 2.9, true); this.pagoda(x + w * 0.68, back + 0.6, 5, 2.6); this.pagoda(x + w * 0.85, back + 0.6, 5, 2.6); }
            else if (i % 3 === 1) { this.grandstand(x + 1, x + w * 0.6, back + 1, NAVY); this.marquee(x + w * 0.66, x + w, back - 5, back, 2.9, false); }
            else { this.marquee(x + 1, x + w, back - 6, back, 3.2, false); for (let k = 0; k < 4; k++) this.pennant(x + 3 + k * w / 4, back - 6, 3, 3.6, BUNTING[k]); }
        }
        // the Stewards' Enclosure: the bandstand and the Members' grandstand
        if (this.seen(goal - 62, goal - 52)) this.rotunda(goal - 56, back - 0.5, 0.8, 2.3, 2.6, [TEAL, '#fdfefb'], C.white);
        this.grandstand(goal - 51, goal - 34, back + 1, TEAL);
        this.grandstand(goal - 33, goal - 16.5, back + 1, TEAL);
        // after the finish the boat tents
        for (let x = goal + 6; x < goal + 28; x += 5.4) {
            if (!this.seen(x, x + 5.4)) continue;
            this.box(x, x + 5.2, back - 8, back, 0, 2.6, '#eef1ec', '#d3d8d2', C.white);
            this.poly([[x, back, 2.6], [x + 5.2, back, 2.6], [x + 2.6, back, 4.6]], '#fdfefb', '#d3d8d2');
            this.poly([[x, back, 2.6], [x + 2.6, back, 4.6], [x + 2.6, back - 8, 4.6], [x, back - 8, 2.6]], '#dfe5df');
            this.poly([[x + 1, back, 0], [x + 4.2, back, 0], [x + 4.2, back, 2], [x + 1, back, 2]], '#6d7d77');
            for (const h of [0.7, 1.4]) this.line([[x + 1.4, back, h], [x + 3.8, back, h]], pick([C.yellow, C.white, C.red], chance(x + h)), 0.22);
        }
        this.leander(goal + 33);
        // people on the lawn behind the white rail
        for (let row = 3; row >= 0; row--) {
            this.crowd(start + 0.5, goal - 15.5, EDGE - 0.95 - row * 1.15, 0, row * 17, 0.92 - row * 0.14, 1);
            this.crowd(goal + 2.5, goal + 30, EDGE - 0.95 - row * 1.15, 0, row * 17, 0.6 - row * 0.14, 0.5);
        }
        const from = Math.max(start, Math.floor(this.from / 2) * 2), to = Math.min(end, this.to);
        for (const h of [0.45, 0.9]) this.line([[from, EDGE - 0.35, h], [to, EDGE - 0.35, h]], C.white, 0.11);
        for (let x = from; x <= to; x += 2) this.line([[x, EDGE - 0.35, 0], [x, EDGE - 0.35, 0.95]], C.white, 0.15);
    }
    // the pink club by the bridge
    leander(x) {
        if (!this.seen(x, x + 13)) return;
        const y = EDGE - 6;
        this.box(x, x + 13, y - 6, y, 0, 4, '#c9705d', '#a65647', '#8e4637');
        this.poly([[x - 0.4, y + 0.3, 4], [x + 13.4, y + 0.3, 4], [x + 12, y - 3, 6.2], [x + 1, y - 3, 6.2]], '#94493a');
        for (const d of [1.2, 8.4]) this.poly([[x + d, y + 0.1, 3.4], [x + d + 3.4, y + 0.1, 3.4], [x + d + 1.7, y + 0.1, 5.8]], '#f6efe2', '#7a5a3a');
        this.poly([[x, y + 0.6, 2.1], [x + 13, y + 0.6, 2.1], [x + 13, y + 0.6, 2.7], [x, y + 0.6, 2.7]], C.white);
        for (let d = 0.8; d < 12; d += 2.4) for (const h of [0.4, 2.8]) this.poly([[x + d, y + 0.05, h], [x + d + 1.3, y + 0.05, h], [x + d + 1.3, y + 0.05, h + 1.1], [x + d, y + 0.05, h + 1.1]], '#dfeef2', C.white);
        this.pennant(x + 6.5, y - 3, 6.2, 3, '#e58aa6');
    }
    // timing huts at the Barrier and Fawley, and boards with how far you are on the full course
    boards(goal) {
        const show = (x, words, long) => {
            if (!this.seen(x - 4, x + 4)) return;
            for (const d of [-long * 0.5, long * 0.5]) this.line([[x + d, EDGE + 1, -0.1], [x + d, EDGE + 1, 1.2]], C.white, 0.2);
            this.sign(x, EDGE + 1, 1.8, 1.25, words, C.white, NAVY, long);
        };
        for (const [name, part] of COURSES.henley.marks) {
            const x = part * goal;
            if (this.seen(x - 5, x + 5)) {
                for (const d of [1.3, 3.5]) this.line([[x + d, EDGE + 1.4, -0.2], [x + d, EDGE + 1.4, 1]], '#6d6350', 0.25);
                this.box(x + 1, x + 3.8, EDGE - 0.6, EDGE + 1.6, 0.9, 3.1, C.white, '#ccd3d0', NAVY);
                this.poly([[x + 1.3, EDGE + 1.6, 1.8], [x + 3.5, EDGE + 1.6, 1.8], [x + 3.5, EDGE + 1.6, 2.8], [x + 1.3, EDGE + 1.6, 2.8]], '#4b6672');
                this.dot(x + 2, EDGE + 1.65, 2.2, 0.24, C.skin[0]); this.line([[x + 1.7, EDGE + 1.65, 2.42], [x + 2.3, EDGE + 1.65, 2.42]], STRAW, 0.12);
                this.pennant(x + 3.6, EDGE, 3.1, 2, C.red);
            }
            show(x - 1.8, name, 3.4);
        }
        // the miles are only true on the full course
        if (goal === FULL) for (const [miles, words] of [[0.25, '¼ Mile'], [0.5, '½ Mile'], [0.75, '¾ Mile'], [1, '1 Mile'], [1.125, '1⅛ Mile']]) show(miles * 1609.34 * Course.SCALE, words, 3.8);
    }

    // ---- on the water ----
    // white posts with long wooden beams between them. The far one lies before the boats, the near one after them.
    buoys(k, goal) {
        if (k === 1) return;
        const y = k ? WIDE + BOOM : -BOOM, step = 6, a = Math.max(-18, Math.floor(this.from / step) * step), b = Math.min(this.to, goal + 24);
        const open = x => this.openings.some(o => Math.abs(x - o) < OPEN);
        for (let x = a; x < b; x += step) {
            const l = Math.max(x, ...this.openings.filter(o => o + OPEN > x && o + OPEN < x + step).map(o => o + OPEN)), r = Math.min(x + step, ...this.openings.filter(o => o - OPEN > x && o - OPEN < x + step).map(o => o - OPEN));
            if (open((l + r) / 2)) continue;
            const bob = this.still ? 0 : 0.04 * Math.sin(this.now * 1.6 + x);
            this.line([[l, y + 0.22, -0.05], [r, y + 0.22, -0.05]], C.deep, 0.3);
            this.line([[l, y, 0.12 + bob], [r, y, 0.12 - bob]], '#8c683f', 0.34);
            this.line([[l, y - 0.03, 0.2 + bob], [r, y - 0.03, 0.2 - bob]], TIMBER, 0.2);
        }
        const post = (x, h, top) => { this.line([[x, y, -0.1], [x, y, h]], C.white, 0.27); this.line([[x + 0.08, y, 0], [x + 0.08, y, h]], '#c8d2d2', 0.08); if (top) this.dot(x, y, h + 0.15, 0.24, top); };
        for (let x = a; x < b; x += step) if (!open(x)) post(x, 1.35);
        for (const o of this.openings) for (const d of [-OPEN, OPEN]) if (this.seen(o + d)) post(o + d, 2, C.red);
    }
    swan(x, y, turn) {
        const t = this.still ? 0 : this.now, a = x + 0.4 * Math.sin(t * 0.25 + turn), z = 0.04 * Math.sin(t * 2 + turn);
        this.flat(a, y + 0.1, 0.6, C.deep, 0.5);
        this.line([[a - 0.4, y, z + 0.28], [a + 0.3, y, z + 0.26]], C.white, 0.5);
        this.line([[a - 0.45, y, z + 0.4], [a - 0.8, y, z + 0.55]], C.white, 0.22);
        this.line([[a + 0.4, y, z + 0.3], [a + 0.62, y, z + 0.7], [a + 0.5, y, z + 1.1], [a + 0.66, y, z + 1.25]], C.white, 0.15);
        this.line([[a + 0.7, y, z + 1.25], [a + 0.92, y, z + 1.15]], '#e8622c', 0.12);
    }
    // Pleasure boats, in any direction. 0: a launch with a wooden cabin and a red ensign; 1: an open slipper launch; 2: a white cruiser.
    craft(x, y, heading, type, seed, speed = 0) {
        if (!this.seen(x - 8, x + 8)) return;
        const cos = Math.cos(heading), sin = Math.sin(heading), bob = this.still ? 0 : 0.05 * Math.sin(this.now * 1.8 + seed);
        const p = (a, b, c = 0) => [x + a * cos - b * sin, y + a * sin + b * cos, c + bob];
        const shape = [[5, 0], [4, 0.6], [2.4, 1.1], [0, 1.3], [-3, 1.2], [-4.4, 0.8]], outline = (z, k = 1) => [...shape.map(([a, b]) => p(a * k, b * k, z)), ...shape.map(([a, b]) => p(a * k, -b * k, z)).reverse()];
        // a solid body: thin slices from the bottom up
        const slices = (z0, z1, color, k = 1) => { for (let z = z0; z <= z1 + 1e-6; z += 0.12) this.poly(outline(z, k), color); };
        const block = (a0, a1, b, z0, z1, color) => { for (let z = z0; z <= z1 + 1e-6; z += 0.12) this.poly([p(a0, b, z), p(a1, b, z), p(a1, -b, z), p(a0, -b, z)], color); };
        const run = clamp(speed / 4, 0, 1);
        if (run) { this.g.globalAlpha = 0.55 * run; for (const side of [-1, 1]) this.line([p(4.6, side * 0.4), p(-5, side * 2.6)], C.foam, 0.2); this.line([p(-4.4, 0), p(-7.5 - 3 * run, 0)], C.foam, 0.7); this.g.globalAlpha = 1; }
        const wood = '#b8743a', hull = [['#14202b', wood], ['#7c3f1d', '#a55b2a'], ['#f7f8f6', '#2f62ad']][type];
        slices(-0.05, 0.6, hull[0], 0.97); slices(0.6, 0.85, hull[1]);
        this.poly(outline(0.88, 0.95), type === 2 ? '#e4e8e6' : '#d6a066');
        // whoever is further away first
        const people = [[2.7, 0.35], [2.3, -0.4]].sort((m, n) => p(...m)[1] - p(...n)[1]);
        const seat = ([a, b], i) => { const [q, w] = p(a, b); this.guest(q, w, 0.65 + bob, seed * 7 + i * 3, 0, true); };
        if (type === 1) {
            block(-3.6, 3, 0.72, 0.9, 0.9, '#5b3018');
            [[2, 0], [0.4, 0.4], [0.3, -0.4], [-1.6, 0.4], [-1.7, -0.4]].sort((m, n) => p(...m)[1] - p(...n)[1]).forEach(seat);
            this.poly([p(2.9, 0.7, 0.9), p(2.9, -0.7, 0.9), p(2.6, -0.6, 1.6), p(2.6, 0.6, 1.6)], '#9fd3e690', C.white);
        } else {
            const top = type ? 1.9 : 2.2, front = type ? 1.6 : 1.9;
            if (cos < 0) people.forEach(seat);
            block(-3.4, front, 0.95, 0.9, 1.2, type ? '#f7f8f6' : wood); block(-3.4, front, 0.93, 1.2, top - 0.2, type ? '#40606e' : '#dfeef2');
            for (let a = -3.4; a <= front + 0.01; a += (front + 3.4) / 5) for (const side of [-1, 1]) this.line([p(a, side * 0.95, 1.1), p(a, side * 0.95, top)], type ? C.white : wood, 0.14);
            block(-3.7, front + 0.3, 1.1, top, top + 0.15, type ? C.white : wood); this.poly([p(-3.7, 1.05, top + 0.2), p(front + 0.3, 1.05, top + 0.2), p(front + 0.3, -1.05, top + 0.2), p(-3.7, -1.05, top + 0.2)], '#fbf8ef');
            if (cos >= 0) people.forEach(seat);
        }
        const [q, w] = p(-4.3, 0), wave = this.still ? 0 : 0.12 * Math.sin(this.now * 5 + seed);       // the ensign
        this.line([p(-4.3, 0, 0.8), p(-4.7, 0, 2.3)], C.white, 0.1);
        const e = [q - cos * 0.4, w - sin * 0.4], side = cos >= 0 ? -1 : 1;
        this.poly([[...e, 2.3], [e[0] + side * 1.2, e[1], 2.15 + wave], [e[0] + side * 1.2, e[1], 1.45 + wave], [...e, 1.6]], '#c8202f');
        this.poly([[...e, 2.3], [e[0] + side * 0.5, e[1], 2.24], [e[0] + side * 0.5, e[1], 1.9], [...e, 1.95]], NAVY);
    }
    animals(boats, player, dt) {
        for (const t of this.traffic) if (t.y > -1 && t.y < WIDE + 1) this.crossed(t);
        super.animals(boats, player, dt);
        for (const t of this.traffic) if (t.y > -1 && t.y < WIDE + 1) this.craft(t.x, t.y, t.heading, 0, 1, t.speed);
    }
    trail(launch) { super.trail(launch); for (const t of this.traffic) if (t.y <= -1) this.crossed(t); }
    // its waves roll out along the course
    crossed(t) {
        const g = this.g;
        for (const behind of [0, 1.1, 2.2]) for (const side of [-1, 1]) {
            const crest = [];
            let oldest = 0;
            for (let y = Math.floor(WIDE); y >= -1; y--) {
                const at = t.trail.get(y), age = at === undefined ? 0 : t.time - at - behind;
                if (age > 0) { crest.push([t.at + side * (1 + age * CROSS.spread), y]); oldest = Math.max(oldest, age); }
            }
            const strong = 1.2 * CROSS.power * Math.exp(-oldest / CROSS.fade * 1.2) * (1 - behind / 4);
            if (crest.length < 2 || strong < 0.04) continue;
            g.globalAlpha = Math.min(0.85, strong);
            this.line(crest, C.foam, 0.2);
        }
        g.globalAlpha = 1;
    }
    // the umpire's launch: long and varnished, with the umpire in front, and coaches and guests on the benches
    umpire(launch, flag) {
        const x = launch.x, y = launch.y, run = clamp(launch.speed / 7, 0, 1);
        if (!this.seen(x - 14, x + 6)) return;
        const bob = this.still ? 0 : 0.04 * Math.sin(this.now * 2) * (1 + 2 * (this.weather ? this.weather.chop : 0)), p = (a, b, c = 0) => [x + a, y + b, c + bob];
        this.g.globalAlpha = 0.45 * run;
        for (const side of [-1, 1]) this.line([p(3.4, side * 0.3), p(-6, side * 1.7)], C.foam, 0.2);
        this.line([p(-6.4, 0), p(-7.5 - 6 * run, 0)], C.foam, 0.7);
        this.g.globalAlpha = 1;
        const shape = [[4.2, 0], [3, 0.55], [1, 0.95], [-3, 1.05], [-6, 0.75], [-6.6, 0]], ring = (z, k = 1) => [...shape.map(([a, b]) => p(a, b * k, z)), ...shape.map(([a, b]) => p(a, -b * k, z)).reverse()];
        for (let z = 0; z < 0.8; z += 0.1) this.poly(ring(z, 0.85 + 0.18 * z), z < 0.15 ? '#5b2d14' : '#8f4f24');
        this.poly(ring(0.85), '#c98a4a');
        this.line(shape.slice(0, 5).map(([a, b]) => p(a, b, 0.85)), '#f0d9a8', 0.1);
        this.poly([p(1.4, 0.68, 0.87), p(1.4, -0.68, 0.87), p(-5.6, -0.6, 0.87), p(-5.6, 0.6, 0.87)], '#4c2814');
        // the flag of the regatta at the stern
        this.pennant(x - 6.1, y, 0.8 + bob, 2.1, C.white);
        // two on each bench, one of them with binoculars, one with a stopwatch
        [-5, -3.7, -2.4].forEach((a, i) => {
            this.line([p(a - 0.35, -0.6, 0.95), p(a - 0.35, 0.6, 0.95)], '#a8283a', 0.3);
            for (const b of [-0.38, 0.38]) this.guest(x + a, y + b, 0.75 + bob, 3 + i * 4 + (b > 0 ? 2 : 0), 0, true);
            if (i === 2) this.line([p(a + 0.15, 0.42, 1.95), p(a + 0.45, 0.42, 1.95)], C.ink, 0.17);
            if (i === 1) { this.line([p(a + 0.1, 0.45, 1.4), p(a + 0.4, 0.45, 1.6)], NAVY, 0.13); this.dot(...p(a + 0.45, 0.45, 1.68), 0.12, C.yellow); }
        });
        // the driver at the wheel
        this.guest(x - 1, y, 0.75 + bob, 21, 0, true);
        this.line([p(-0.5, -0.25, 1.35), p(-0.5, 0.25, 1.35)], '#3a2010', 0.12);
        this.poly([p(1.3, 0.75, 0.87), p(1.3, -0.75, 0.87), p(1, -0.7, 1.55), p(1, 0.7, 1.55)], '#9fd3e690', C.white);
        this.referee(x + 0.2, y, 0.8 + bob, flag);
    }

    // ---- the Buckinghamshire side ----
    nearBank() {
        const a = this.from - 20, b = this.to + 20, goal = this.openings[0] / COURSES.henley.openings[0];
        // boats moored along the booms, all the way up
        for (let i = Math.floor(a / 12.5); i < b / 12.5; i++) {
            const r = chance(i * 6.1), x = i * 12.5 + r * 2;
            if (x < this.island + 14 || x > goal + 12 || r < 0.22 || this.openings.some(o => Math.abs(x - o) < OPEN + 6)) continue;
            this.craft(x, WIDE + 4.6, r > 0.6 ? 0 : Math.PI, Math.floor(r * 30) % 3, i);
        }
        for (const t of this.traffic) if (t.y >= WIDE + 1) this.craft(t.x, t.y, t.heading, 0, 1, t.speed);
        for (const c of this.cruising) { if (!this.still) c.x += c.v * this.dt; if (c.x > this.island + 12 && c.x < goal + 62) this.craft(c.x, WIDE + 11.3, c.v > 0 ? 0 : Math.PI, c.type, c.type + 4, Math.abs(c.v) * 1.3); }
        for (const [x, y, turn] of this.swans) if (y > 0 && x > this.island + 6 && this.seen(x)) this.swan(x, y, turn);
        this.poly([[a, NEAR], [b, NEAR], [b, NEAR + 40], [a, NEAR + 40]], C.bank);
        this.line([[a, NEAR], [b, NEAR]], '#6b8f45', 0.4);
        for (let i = Math.floor(a / 1.3); i < b / 1.3; i++) {
            const r = chance(i * 7.7), x = i * 1.3 + r;
            if (r > 0.45 && x < goal + 30) this.line([[x, NEAR, 0], [x + 0.15, NEAR, 0.6 + r * 0.8]], r > 0.75 ? '#a9b85a' : '#5f8a3e', 0.1);
        }
        for (let i = Math.floor(a / 9); i < b / 9; i++) { const r = chance(i * 2.9); if (r > 0.45 && (i * 9 < goal + 30)) this.leaf(i * 9 + r * 4, NEAR + 3 + r * 3, 1.4 + r, i); }
        this.temple();
        this.town(goal);
    }
    // Temple Island: trees behind, the yellow folly of 1771 with its white rotunda at the upstream end, and a lawn in front of it
    temple() {
        const x0 = 2, x1 = this.island, at = x1 - TEMPLE, y = WIDE + 7.6;
        if (!this.seen(x0 - 4, x1 + 4)) return;
        const shore = [[x0, y], [x0 + 6, y - 3], [x0 + 30, y - 3.8], [at, y - 3.6], [x1 - 8, y - 2.4], [x1, y], [x1 - 8, y + 2.6], [at, y + 4], [x0 + 20, y + 4], [x0 + 4, y + 2.6]];
        this.poly(shore.map(([a, b]) => [a, b + 0.3, -0.1]), '#7a8a72');
        this.poly(shore.map(([a, b]) => [a, b, 0.25]), LAWN);
        for (let i = 0; i < 30; i++) {
            const x = x0 + 5 + i * 2.5, r = chance(i * 5.7);
            if (x < at - 9) this.leaf(x + r, y - 1 + (i % 3) * 1.6, 1.15 + 0.5 * r, i);
        }
        for (const d of [-1, 1]) for (const [a, r] of [[-5.6, 1.1], [4.4, 0.9]]) this.dot(at + a, y + d * 2.9, 0.8, r, '#41763d');
        // the house
        this.box(at - 4.6, at - 2.4, y - 1.6, y + 1.6, 0.2, 2.3, STONE, WALL, '#6b5a50');
        this.box(at - 2.4, at + 2.6, y - 2.2, y + 2.2, 0.2, 3.2, STONE, WALL, '#efe3bf');
        this.line([[at - 2.5, y + 2.25, 3.2], [at + 2.7, y + 2.25, 3.2]], '#fbf4dc', 0.25);
        for (const d of [-1.7, -0.3, 1.1]) this.poly([[at + d, y + 2.25, 0.7], [at + d + 0.9, y + 2.25, 0.7], [at + d + 0.9, y + 2.25, 2.5], [at + d, y + 2.25, 2.5]], '#4b6672', C.white);
        this.rotunda(at + 0.2, y, 3.3, 1.6, 2.5, [LEAD, '#8793a0', '#96a1ac'], C.white);
        // red flowers along the path, and a party on the lawn
        this.poly([[at + 3, y - 0.5, 0.27], [x1 - 9, y - 0.5, 0.27], [x1 - 9, y + 0.5, 0.27], [at + 3, y + 0.5, 0.27]], C.path);
        for (let x = at + 4; x < x1 - 9; x += 0.9) for (const d of [-0.9, 0.9]) this.dot(x, y + d, 0.45, 0.24, '#c23a3a');
        this.pagoda(at + 7, y + 3.1, 4, 2.3);
        for (let i = 0; i < 14; i++) this.guest(at + 4 + chance(i * 3) * 14, y - 2.2 + chance(i * 8) * 0.8, 0.2, i * 11, 0.5);
        this.line([[at + 3, y - 2.7, 0.9], [x1 - 7, y - 2.2, 0.9]], C.white, 0.09);
        for (let x = at + 3; x < x1 - 7; x += 1.5) this.line([[x, y - 2.65, 0.2], [x, y - 2.65, 0.95]], C.white, 0.09);
    }
    // after the finish: gabled houses along the water and St Mary's church
    town(goal) {
        if (!this.seen(goal + 28, goal + 74)) return;
        for (let i = 0; i < 5; i++) {
            const x = goal + 30 + i * 6.5, y = NEAR + 2.5, wall = ['#f6efe2', '#c9705d', '#fbfaf5', '#e6c9a0', '#f6efe2'][i];
            this.box(x, x + 5.8, y - 1.5, y + 4, 0, 3.4, wall, '#c9bda6', '#94493a');
            this.poly([[x, y - 1.5, 3.4], [x + 2.9, y - 1.5, 5.6], [x + 2.9, y + 4, 5.6], [x, y + 4, 3.4]], '#a9583d');
            this.poly([[x + 2.9, y - 1.5, 5.6], [x + 5.8, y - 1.5, 3.4], [x + 5.8, y + 4, 3.4], [x + 2.9, y + 4, 5.6]], '#94493a');
            this.poly([[x, y + 4, 3.4], [x + 5.8, y + 4, 3.4], [x + 2.9, y + 4, 5.6]], wall);
        }
        const x = goal + 63, y = NEAR + 3.5, stone = '#b8ac94', dark = '#998d76';
        this.box(x + 4, x + 14, y - 1, y + 4, 0, 4, stone, dark, '#7b6f63');
        this.box(x, x + 4.6, y - 1, y + 3.6, 0, 11, stone, dark, '#8b8070');
        for (const [a, b] of [[0, -1], [4, -1], [0, 3], [4, 3]]) this.box(x + a - 0.3, x + a + 0.9, y + b - 0.2, y + b + 0.8, 0, 12.2, stone, dark, '#cfc4ac');
        for (const h of [5, 8.2]) this.poly([[x + 1.5, y + 3.62, h], [x + 3.1, y + 3.62, h], [x + 3.1, y + 3.62, h + 1.7], [x + 2.3, y + 3.62, h + 2.2], [x + 1.5, y + 3.62, h + 1.7]], '#4c4438');
        this.pennant(x + 2.3, y + 1, 11, 3.6, C.white);
    }
    // Henley Bridge: five arches of stone over the river. On top of everything, so boats that glide on go under it.
    cables(goal) {
        const x = goal + 74, y0 = EDGE - 3, y1 = NEAR + 3, n = 5, w = (y1 - y0) / n, stone = '#d9cfb8', dark = '#b9ad92';
        if (!this.seen(x - 4, x + 6)) return;
        const deck = y => 3 + 1.1 * Math.sin(Math.PI * (y - y0) / (y1 - y0));
        const edge = Array.from({length: 21}, (_, i) => y0 + (y1 - y0) * i / 20);
        for (let i = 0; i < n; i++) {
            const a = y0 + i * w, b = a + w, m = (a + b) / 2, r = w / 2 - 0.7, top = deck(m) - 0.8;
            const arch = Array.from({length: 11}, (_, k) => { const t = Math.PI * k / 10; return [x, m - r * Math.cos(t), top * Math.sin(t)]; });
            this.poly([[x, a, 0], ...arch, [x, b, 0], [x, b, deck(b)], [x, m, deck(m)], [x, a, deck(a)]], dark);
        }
        this.poly([...edge.map(y => [x, y, deck(y)]), ...edge.map(y => [x + 4.5, y, deck(y)]).reverse()], '#c9c2b2');
        for (const d of [0, 4.5]) this.line(edge.map(y => [x + d, y, deck(y) + 0.35]), stone, 0.5);
    }
}
Object.assign(HenleyView.prototype, {lanes: 2, middle: LANE, edge: EDGE, near: NEAR});
window.HenleyView = HenleyView;
})();
