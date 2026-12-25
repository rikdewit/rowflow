// What you choose before a race: opponents, wind, waves and crabs. No drawing: also runs in node.
(function(root) {
// Only the opponents. Your own rowing works the same everywhere.
// error: s of timing noise; skill: their training (0-20), null = world class; career: what is added to their skill in story mode
const LEVELS = {
    easy: {name: 'Easy', error: [0.085, 0.11], skill: 7, career: -2},
    normal: {name: 'Normal', error: [0.055, 0.09], skill: null, career: 0},
    hard: {name: 'Hard', error: [0.037, 0.06], skill: null, career: 3},
    extreme: {name: 'Extreme', error: [0.02, 0.036], skill: null, career: 7}
};
// m/s, lowest and highest
const WIND = {
    calm: {name: 'Calm', speed: [0.2, 0.6]},
    light: {name: 'Light', speed: [1.5, 3]},
    fresh: {name: 'Fresh', speed: [3.5, 5]},
    strong: {name: 'Strong', speed: [5.5, 7]},
    any: {name: 'Surprise', speed: [0.3, 6]}
};
// The direction is any whole number of degrees: 0 = from straight behind, 90 = from the near bank, 180 = straight against, 270 = from the far bank.
// 'any' is a surprise.
const angleOf = (from, random) => from === 'any' ? random() * 360 : Number(from);
// per 500 m (on the signs) in every lane
const CRABS = {none: {name: 'None', count: 0}, few: {name: 'A few', count: 3}, many: {name: 'Many', count: 6}};
// m of water per metre on a sign. 1 = real distances. Smaller moves all signs closer together, so a race is shorter than its name.
const SCALE = 0.8;
// Where you race. lanes; metres: what each distance really is there; marks: places with an intermediate time and
// openings where pleasure boats cross, both as part of the course; stations: the names of the lanes.
const COURSES = {
    bosbaan: {name: 'Bosbaan', lanes: 6, metres: {}, marks: [], openings: []},
    // Henley Royal Regatta: 1 mile 550 yards up the Thames, two boats, from Temple Island. The Barrier is at 2,089 feet, Fawley at
    // 3,435 and the finish at 6,930. Shorter races row the same course, squeezed, so you always pass everything.
    henley: {name: 'Henley', lanes: 2, metres: {2000: 2112}, marks: [['Barrier', 2089 / 6930], ['Fawley', 3435 / 6930]], openings: [0.53, 0.72],
        stations: ['Berkshire', 'Buckinghamshire']}
};
const DISTANCES = {500: {name: '500 m'}, 1000: {name: '1000 m'}, 2000: {name: '2000 m'}};
// every choice of the race screen: [question, answers, the answer at first]
const CHOICES = {
    course: ['Course', COURSES, 'bosbaan'],
    distance: ['Distance', DISTANCES, '500'], level: ['Opponents', LEVELS, 'normal'],
    wind: ['Wind', WIND, 'light'], crabs: ['Crabs in the water', CRABS, 'few']
};

// what the two parts of the wind do, for the race screen. head: m/s against you (negative = behind you), cross: from the side
function effects(head, cross) {
    const words = [];
    if (head > 0.7) words.push('Against you: heavy, tires you fast. Wait at the front, hold on to the end. Tired? Finish earlier.');
    if (head < -0.7) words.push('Behind you: catch quick and exact, push early, get out on time.');
    if (cross > 0.7) words.push('From the side: tiring, needs sharp timing.');
    return words.join(' ') || 'Hardly any wind: full strokes.';
}
// 'Head 2.1 · Side 2.4'
function parts(head, cross) {
    return [Math.abs(head) >= 0.5 && (head > 0 ? 'Head ' : 'Tail ') + Math.abs(head).toFixed(1), cross >= 0.5 && 'Side ' + cross.toFixed(1)].filter(Boolean).join(' · ');
}

const GUST = 26;      // m, half the distance between two gusts

class Conditions {
    constructor(wind, from, random = Math.random, lanes = 6) {
        this.lanes = lanes;
        const [low, high] = WIND[wind].speed;
        this.speed = low + (high - low) * random();
        const angle = angleOf(from, random);
        this.x = this.speed * Math.cos(angle * Math.PI / 180);     // where it blows to: along the course
        this.y = -this.speed * Math.sin(angle * Math.PI / 180);    // and across, positive = towards the near bank
        this.chop = Math.min(1, this.speed / 7);                  // 0-1, how high the waves are
        this.phase = random() * 7;
    }
    // 0-1: gusts are patches that travel over the water with the wind
    gust(x, time) {
        const k = Math.sin((x - this.x * time) / GUST + this.phase) * Math.sin((x - this.x * time) / (GUST * 2.7) + this.phase * 2);
        return Math.max(0, k);
    }
    // the trees keep the wind off the lanes beside the bank it comes from
    shelter(lane) {
        const away = this.y < 0 ? this.lanes - 1 - lane : lane;
        return 1 - 0.2 * Math.min(1, Math.abs(this.y) / 2) * Math.max(0, 1 - away / 3);
    }
    // m/s against you; negative is a tailwind
    head(lane, x, time) { return -this.x * this.shelter(lane) * (0.8 + 0.7 * this.gust(x, time)); }
    side(lane, x, time) { return Math.abs(this.y) * this.shelter(lane) * (0.8 + 0.7 * this.gust(x, time)); }
}

// where the crabs are: {x, line}; never in the first 50 m or right before the finish. They sit on the lines between the lanes,
// line 0 above lane 0, so the oars on both sides can hit them. Every lane passes the same number: lines 1, 3 and 5 together
// touch each lane once, and so do 0, 2, 4 and 6.
function crabs(amount, distance, random = Math.random, lanes = 6) {
    const n = Math.round(CRABS[amount].count * distance / (500 * SCALE)), from = 50, room = (distance - 30 - from) / n;
    return Array.from({length: n}, (_, i) => (random() < 0.5 ? [1, 3, 5] : [0, 2, 4, 6]).filter(line => line <= lanes)
        .map(line => ({x: from + room * (i + 0.15 + 0.7 * random()), line}))).flat();
}

// The umpire's launch. It follows the last boat. When that one falls too far behind the boat before it, the launch goes past,
// and everybody it leaves behind gets its waves. It is part of the race: they carry you forward (surf in sim.js), back to the others.
const LANE = 7.7;                    // m, as drawn
// gap: this far behind and it passes you. close: how it follows with somebody just behind it. back: and then it drops back again
const LAUNCH = {start: -16, behind: 20, close: 13, gap: 18, back: 12, top: 9.5, pull: 2.6, aside: 3, spread: 4.5, fade: 16, wash: 9};
class Launch {
    constructor(lanes = 6) {
        this.middle = lanes / 2;
        // the lines it can take, best first. With two lanes it passes between a boat and the booms.
        this.lines = lanes === 2 ? [1, 0.2, 1.8] : [3, 2, 4, 1, 5, 0, 6];
        // there it has less room beside the boats, so it passes later and stays further back
        this.room = lanes === 2 ? {close: 23, gap: 36, back: 28} : LAUNCH;
        this.x = LAUNCH.start; this.y = this.middle * LANE; this.speed = 0; this.time = 0; this.wash = 0; this.passing = []; this.trail = new Map();
    }
    // the boat it stays behind; boats are {s: Sculler, lane}
    follow(boats) {
        const order = boats.slice().sort((a, b) => a.s.distance - b.s.distance);
        let i = 0;
        while (i < order.length - 1) {
            const own = order[i].s, next = order[i + 1].s, passed = this.x > own.distance;
            if (next.finishTime !== null && own.finishTime === null) break;       // no race left up there
            if (own.finishTime === null && next.distance - own.distance < (passed ? this.room.back : this.room.gap)) break;
            i++;
        }
        this.passing = order.slice(0, i);
        return order[i];
    }
    step(dt, boats) {
        this.time += dt;
        const boat = this.follow(boats), goal = boat.s.goal;
        const to = Math.min(boat.s.distance - (this.passing.length ? this.room.close : LAUNCH.behind), goal - 8);
        const wanted = Math.max(0, Math.min(LAUNCH.top, boat.s.speed + (to - this.x) * 0.6));
        this.speed += Math.max(-LAUNCH.pull * 1.5, Math.min(LAUNCH.pull, (wanted - this.speed) / 0.4)) * dt;
        // on a line between two lanes, with a lane to spare beside the boats it passes
        const beside = boats.filter(b => b.s.distance > this.x - 30 && b.s.distance < this.x + (this.passing.includes(b) ? 21 : 12));
        const free = line => beside.every(b => Math.abs(line - b.lane - 0.5) > 1);
        const line = this.lines.filter(free).sort((a, b) => Math.abs(a * LANE - this.y) - Math.abs(b * LANE - this.y))[0] ?? this.y / LANE;
        const side = (beside.length ? line : this.middle) * LANE - this.y;
        const y = this.y + Math.max(-LAUNCH.aside * dt, Math.min(LAUNCH.aside * dt, side));
        // never across the lane of a boat that is near
        const off = (at, b) => Math.abs(at / LANE - b.lane - 0.5);
        if (!beside.some(b => off(y, b) < 0.9 && off(y, b) < off(this.y, b))) this.y = y;
        // only passes when it is out of the way
        const blocked = beside.find(b => b.s.distance > this.x && off(this.y, b) < 0.9);
        if (blocked) this.speed = Math.min(this.speed, blocked.s.speed);
        this.x += this.speed * dt;
        // the wash of a sprint keeps rolling along with the launch for a while after it slows down
        this.wash = Math.max(this.wash * Math.exp(-dt / LAUNCH.wash), Math.min(1, (this.speed / LAUNCH.top - 0.55) / 0.35));
        this.trail.set(Math.floor(this.x), {time: this.time, y: this.y, power: this.wash});
        for (const b of boats) b.s.surf = this.wake(b.s.distance - 7, (b.lane + 0.5) * LANE);
    }
    // 0-1: the waves at one place. They roll out to the sides and die down.
    wake(x, y) {
        const at = this.trail.get(Math.floor(x));
        if (!at) return 0;
        const age = this.time - at.time, away = Math.abs(y - at.y), here = age - away / LAUNCH.spread;
        return here <= 0 ? 0 : at.power * Math.min(1, here / 0.8) * Math.exp(-here / LAUNCH.fade) / (1 + away / 30);
    }
}

// One of the two white birds. Now and then it flies to a boat and drops something: whoever rows it has a white screen for a while.
// The further in front, the more likely it is you. likes: per place, from the leader to the last. blur: s of extra timing noise for a computer rower
const GULL = {first: [14, 9], rest: [20, 12], flies: 2.4, back: 3, lasts: 5.5, blur: 0.05, likes: [6, 4.4, 3, 1.9, 1.1, 0.5], again: 0.5};
class Gull {
    constructor(random = Math.random) { this.random = random; this.next = GULL.first[0] + GULL.first[1] * random(); this.to = null; this.last = null; this.from = -99; this.age = 0; this.dropped = true; }
    // whom it takes now
    pick(boats) {
        const there = boats.filter(b => !b.gone).sort((a, b) => b.s.distance - a.s.distance);
        const list = there.map((b, i) => [b, b.s.finishTime !== null || b.s.goal - b.s.distance < 15 ? 0 : GULL.likes[Math.min(i, 5)] * (b === this.last ? GULL.again : 1)]);
        let left = Math.random() * list.reduce((sum, x) => sum + x[1], 0);
        for (const [b, share] of list) if (share && (left -= share) <= 0) return b;
        return null;
    }
    fly(boat, from) { this.to = this.last = boat; this.from = from; this.dropped = false; }
    // decides: with friends only one phone picks, the others hear it. Gives the boat it starts for, or null
    step(dt, time, boats, decides) {
        for (const b of boats) if (b.white > 0) b.white -= dt;
        let started = null;
        if (time >= this.next) {
            // the same moments on every phone
            this.next += GULL.rest[0] + GULL.rest[1] * this.random();
            if (decides && !this.to) { started = this.pick(boats); if (started) this.fly(started, time); }
        }
        if (this.to) {
            this.age = time - this.from;
            if (!this.dropped && this.age >= GULL.flies) { this.dropped = true; if (this.to.s.finishTime === null) this.to.white = GULL.lasts; }
            if (this.age > GULL.flies + GULL.back) this.to = null;
        }
        for (const b of boats) if (b.crew && 'blur' in b.crew) b.crew.blur = b.white > 0 ? GULL.blur : 0;
        return started;
    }
}

// Swans: a family in every lane, somewhere on the way; longer races have more. Not on top of a crab, so there is always a way through
function swans(distance, crabs = [], random = Math.random, lanes = 6) {
    const n = Math.max(1, Math.round(distance / 420)), from = 0.2 * Math.min(distance, 800), room = (distance * 0.9 - from) / n, list = [];
    for (let i = 0; i < n; i++) for (let lane = 0; lane < lanes; lane++) {
        const dice = Array.from({length: 6}, random), free = x => crabs.every(c => c.line !== lane && c.line !== lane + 1 || Math.abs(c.x - x) > 7);
        const spots = dice.slice(0, 5).map(r => from + room * (i + 0.05 + 0.9 * r));
        list.push({x: spots.find(free) ?? spots[0], lane, turn: dice[5] * 6, angry: false});
    }
    return list;
}

// The Bosbaan lies next to Schiphol. A plane comes over low, and a few seconds later its air rolls over the lanes, from the far bank to the near one.
// s: first, then every rest; it is overhead `over` s after you hear it, and the air comes `after` s later. The band is `wide` m and goes `speed` m/s
const PLANE = {first: [20, 16], rest: [65, 35], over: 5, after: 2, wide: 27, speed: 7};
class Plane {
    constructor(random = Math.random, lanes = 6) { this.random = random; this.width = lanes * LANE; this.at = PLANE.first[0] + PLANE.first[1] * random(); this.age = null; }
    // s since it was overhead; before that negative
    get since() { return this.age === null ? null : this.age - PLANE.over; }
    // the front of the air
    get front() { return this.age === null ? -99 : (this.since - PLANE.after) * PLANE.speed - 3; }
    air(y) { const into = this.front - y; return into <= 0 || into >= PLANE.wide ? 0 : Math.min(1, into / 3, (PLANE.wide - into) / 5); }
    // true when a new one comes
    step(time, boats) {
        let comes = false;
        if (this.age === null && time >= this.at) comes = true;
        if (comes || this.age !== null) {
            this.age = time - this.at;
            if (this.front > this.width + PLANE.wide) { this.age = null; this.at += PLANE.rest[0] + PLANE.rest[1] * this.random(); }
        }
        for (const b of boats) b.s.blast = this.age === null ? 0 : this.air((b.lane + 0.5) * LANE);
        return comes;
    }
}

// A pleasure boat that crosses the course through an opening in the booms, right in front of the race. It is always gone before the
// first boat gets there, but its waves are not. Then it goes down the channel on the far side.
const CROSS = {from: 5.5, notice: 58, clear: 17, slow: 2.6, fast: 7, turn: 5, channel: -4.1, power: 0.75, spread: 3, fade: 9, cruise: 2.4};
class Crossing {
    constructor(x, lanes) {
        this.at = this.x = x; this.width = lanes * LANE;
        this.y = this.width + CROSS.from; this.heading = -Math.PI / 2; this.speed = 0; this.time = 0; this.trail = new Map();
        this.bend = CROSS.channel + CROSS.turn;       // from here it turns downstream
    }
    get crossing() { return this.speed > 0 && this.y > -1; }
    step(dt, boats) {
        this.time += dt;
        const first = boats.reduce((a, b) => b.s.distance > a.s.distance ? b : a).s, gap = this.at - first.distance;
        if (!this.speed && gap > CROSS.notice) return;
        const left = Math.max(0, this.y - this.bend) + CROSS.turn * 1.6, until = Math.max(0.5, (gap - CROSS.clear) / Math.max(first.speed, 1));
        const wanted = this.y > this.bend || this.heading > -Math.PI * 0.95 ? Math.max(CROSS.slow, Math.min(CROSS.fast, left / until)) : CROSS.cruise;
        this.speed += Math.max(-2 * dt, Math.min(2 * dt, wanted - this.speed));
        if (this.y < this.bend) this.heading = Math.max(-Math.PI, this.heading - this.speed / CROSS.turn * dt);
        this.x += Math.cos(this.heading) * this.speed * dt;
        this.y += Math.sin(this.heading) * this.speed * dt;
        if (this.y > -2) this.trail.set(Math.floor(this.y), this.time);
    }
    // 0-1: its waves at one place, rolling out up and down the course
    wake(x, y) {
        const at = this.trail.get(Math.floor(y));
        if (at === undefined) return 0;
        const away = Math.abs(x - this.at), here = this.time - at - away / CROSS.spread;
        return here <= 0 ? 0 : CROSS.power * Math.min(1, here / 0.8) * Math.exp(-here / CROSS.fade) / (1 + away / 20);
    }
}

// Where you can earn a power ten, in m: every 250 m on the signs, on every course
function markers(distance) {
    return Array.from({length: Math.ceil(distance / (250 * SCALE) - 0.01) - 1}, (_, i) => (i + 1) * 250 * SCALE);
}

// what the finish judge says about the gap, in m
const BOAT = 8.2;
function verdict(gap) {
    const n = gap / BOAT;
    if (gap < 0.3) return 'a few inches';
    if (gap < 1.4) return Math.max(1, Math.round(gap / 0.3048)) === 1 ? '1 foot' : Math.round(gap / 0.3048) + ' feet';
    if (n < 0.22) return 'a canvas';
    if (n > 5) return 'easily';
    const quarters = Math.max(1, Math.round(n * 4)), whole = Math.floor(quarters / 4), part = ['', '¼', '½', '¾'][quarters % 4];
    return (whole || '') + part + (quarters > 4 ? ' lengths' : ' length');
}

const api = {SCALE, COURSES, CROSS, Crossing, markers, verdict, LANE, LAUNCH, Launch, GULL, Gull, swans, PLANE, Plane, LEVELS, WIND, CRABS, CHOICES, Conditions, effects, parts, crabs};
if (typeof module !== 'undefined') module.exports = api; else root.Course = api;
})(typeof window === 'undefined' ? globalThis : window);
