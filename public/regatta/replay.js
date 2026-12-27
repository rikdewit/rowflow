// A close finish again, in slow motion: seen from the side, over the whole screen, like the photo-finish camera.
// The last metres of every boat are recorded in race time and drawn again by the same code as in the race, through a camera with perspective.
(function() {
const {clamp, smooth} = Rowing;
const View = RegattaView, {LANE, BOAT} = View;
const CLOSE = {win: 0.6, you: 0.5, medal: 0.3};       // s between two boats
const KEYS = ['distance', 'hull', 'speed', 'freshness', 'chop', 'wake', 'surf', 'surfing', 'rise', 'oar', 'legs', 'back', 'arms', 'load', 'phaseTime', 'inPuddles', 'lean', 'hung'];
const mix = (a, b, k) => a + (b - a) * k;

// ---- recording ----
let tapes = new Map();
const clear = () => { tapes = new Map(); };
function note(boats, clock, goal) {
    if (!boats.some(b => b.s.distance > goal - 60)) return;
    for (const b of boats) {
        const s = b.s, list = tapes.get(b) || tapes.set(b, []).get(b);
        if (s.distance > goal + 40 || s.distance < goal - 60) continue;
        const shot = {t: clock, phase: s.phase, stroke: s.stroke && {...s.stroke, on: {...s.stroke.on}}, crab: s.crab && {...s.crab}, wash: s.wash && {...s.wash}, held: {...s.held}, last: s.strokes[s.strokes.length - 1]};
        for (const k of KEYS) shot[k] = s[k];
        list.push(shot);
    }
}
// The place of a boat comes from its speed, counted from the line at its official time: a friend's boat can jump on the tape, when news from the other phone comes in.
function aligned(b, goal) {
    const tape = tapes.get(b); if (!tape || !tape.length) return null;
    const i = tape.findIndex(x => x.distance >= goal), at = i < 0 ? tape.length - 1 : i, a = tape[Math.max(0, at - 1)], c = tape[at];
    const step = c.distance - a.distance, cross = at && step > 0 && step < 1 ? mix(a.t, c.t, clamp((goal - a.distance) / step, 0, 1)) : c.t;
    const run = [0]; for (let k = 1; k < tape.length; k++) run.push(run[k - 1] + (tape[k].hull + tape[k - 1].hull) / 2 * (tape[k].t - tape[k - 1].t));
    const zero = run[at] - c.hull * (c.t - cross);
    return {b, tape, shift: b.s.finishTime - cross, place: run.map(r => goal + r - zero)};
}
// how the boat was at race time t, as something view.boat can draw
function pose(track, t) {
    const {tape} = track, at = clamp(t - track.shift, tape[0].t, tape[tape.length - 1].t);
    let lo = 0, hi = tape.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tape[m].t <= at) lo = m; else hi = m; }
    const a = tape[lo], c = tape[hi] || a, k = clamp((at - a.t) / (c.t - a.t || 1), 0, 1), s = {...a, strokes: [a.last || {pull: 1, torn: 0, catchScore: 1, pushScore: 1, releaseScore: 1}], ten: 0, finishTime: 1, animals: []};
    for (const key of KEYS) s[key] = key === 'phaseTime' && c.phase !== a.phase ? a[key] : mix(a[key], c[key], k);
    // before or after the tape it just runs on
    s.distance = mix(track.place[lo], track.place[hi] ?? track.place[lo], k) + s.hull * (t - track.shift - at);
    if (a.stroke && c.stroke && c.phase === a.phase) s.stroke = {...a.stroke, depth: mix(a.stroke.depth || 0, c.stroke.depth || 0, k)};
    return s;
}

// ---- what to show: null when it wasn't close ----
// the two boats of the photo finish, and the place of the first of them (0 = the win)
function close(order, player) {
    const done = order.filter(b => b.s.finishTime !== null), gap = i => done[i + 1] ? done[i + 1].s.finishTime - done[i].s.finishTime : 99, me = done.indexOf(player);
    let i = -1;
    if (gap(0) < CLOSE.win) i = 0;
    else if (me >= 0 && Math.min(me ? gap(me - 1) : 99, gap(me)) < CLOSE.you) i = me && gap(me - 1) <= gap(me) ? me - 1 : me;
    else if (gap(2) < CLOSE.medal) i = 2;
    return i < 0 ? null : {i, done, pair: [done[i], done[i + 1]]};
}
function plan(order, player, goal, narrow) {
    const found = close(order, player); if (!found) return null;
    const {i, done, pair} = found, T1 = pair[0].s.finishTime, T2 = pair[1].s.finishTime;
    // whoever was near them comes along
    const near = done.filter(b => !pair.includes(b)).map(b => ({b, d: Math.min(Math.abs(b.s.finishTime - T1), Math.abs(b.s.finishTime - T2))})).filter(x => x.d < 1).sort((x, y) => x.d - y.d).slice(0, narrow ? 1 : 2).map(x => x.b);
    const tracks = [...pair, ...near].map(b => aligned(b, goal));
    if (!tracks[0] || !tracks[1]) return null;
    const cast = tracks.filter(Boolean).sort((x, y) => x.b.lane - y.b.lane);
    cast.forEach((c, slot) => { c.slot = slot; c.boat = Object.assign(Object.create(null), c.b, {lane: slot, glow: null, lastPhase: undefined, drops: [], surfs: 0, skim: null, nextSkim: null, crew: null, log: null}); });
    const crossing = Math.max(1.5, (T2 - T1) * 6);
    const shots = [
        {kind: 'side', from: T1 - 3.2, to: T1 - 1.3, long: 4},
        {kind: 'face', who: tracks[1], from: T1 - 1.3, to: T1 - 0.95, long: 1.7},
        {kind: 'face', who: tracks[0], from: T1 - 0.95, to: T1 - 0.6, long: 1.7},
        {kind: 'line', from: T1 - 0.6, to: T1, long: 2.8},
        {kind: 'line', from: T1, to: T2, long: crossing},
        {kind: 'line', from: T2, to: T2 + 0.03, long: 3.2, over: true}];
    let at = 0; for (const s of shots) { s.at = at; at += s.long; }
    const mine = pair.indexOf(player), th = n => ['', 'first', 'second', 'third', 'fourth', 'fifth', 'last'][n];
    return {shots, cast, tracks, pair, goal, T1, T2, place: i + 1, end: at, line: shots[4].at, second: shots[5].at,
        stake: i === 0 ? 'For the win' : `For ${th(i + 1)} place`,
        gap: T2 - T1 < 0.095 ? (T2 - T1).toFixed(3) : (T2 - T1).toFixed(2),
        verdict: mine === 0 ? `You beat ${pair[1].name} to ${th(i + 1)} place` : mine === 1 ? `${pair[0].name} takes ${th(i + 1)} place from you` : `${pair[0].name} beats ${pair[1].name}`};
}

// ---- the camera ----
// the light: a photo finish is in the evening
const EVENING = {sky: ['#2a3f6b', '#c9705c', '#ffc27a'], trees: ['#2c4a45', '#35564a'], bank: '#56683f', water: ['#d9906a', '#4f7f8e', '#0f4256'], glint: '#ffdca8', people: 1};
class Cinema extends View {
    at(x, y, z = 0) {
        const c = this.cam, k = c.f / Math.max(3, c.y - y);
        return [this.w * c.sx + (x - c.x) * k, this.h * c.sy + (c.z - z) * k];
    }
    // lines and dots are as thick as they are far away
    depth(y) { this.scale = this.cam.f / Math.max(3, this.cam.y - y); }
    flat(x, y, r, color, alpha) {
        const g = this.g, [a, b] = this.at(x, y);
        g.globalAlpha = alpha; g.beginPath(); g.ellipse(a, b, r * this.scale, r * this.scale * this.cam.tilt, 0, 0, 7); g.fillStyle = color; g.fill(); g.globalAlpha = 1;
    }
    get plain() { return true; }        // no red or yellow on the body: that is for whoever rows
    text() {}
    // finer drops than in the race, where you see them from far away
    fine(before) { for (let i = before; i < this.particles.length; i++) this.particles[i].r *= 0.3 + 0.35 * Math.random(); }
    splash(x, y, n) { const b = this.particles.length; super.splash(x, y, n); this.fine(b); }
    sheet(x, y, n, bad) { const b = this.particles.length; super.sheet(x, y, n * 0.7, bad); this.fine(b); }
    catchSplash(x, y, s) { const b = this.particles.length; super.catchSplash(x, y, {...s, catchScore: Math.max(0.6, s.catchScore)}); for (let i = b; i < this.particles.length; i++) if (this.particles[i].r > 0.05) this.particles[i].r *= 0.6; }
    sweat() {}
    // the far bank in evening light, and the water
    world(goal, time, lanes) {
        const L = this.light || EVENING, g = this.g, {w, h, cam} = this, bank = this.at(cam.x, -13)[1], k = cam.f / (cam.y + 13), sky = g.createLinearGradient(0, 0, 0, Math.max(1, bank));
        sky.addColorStop(0, L.sky[0]); sky.addColorStop(0.55, L.sky[1]); sky.addColorStop(1, L.sky[2]);
        g.fillStyle = sky; g.fillRect(0, 0, w, h);
        const x0 = cam.x - w * cam.sx / k, x1 = cam.x + w * (1 - cam.sx) / k;
        for (let i = Math.floor(x0 / 5) - 1; i * 5 < x1 + 5; i++) {         // trees, and people in front of them
            const r = Math.abs(Math.sin(i * 7.3)); this.scale = k;
            this.dot(i * 5 + r * 2, -13, 3 + r, 3.2 + r * 1.3, L.trees[Math.abs(i % 2)]);
        }
        if (!L.people) this.poly([[x0, -13, 3.2], [x1, -13, 3.2], [x1, -13, 0], [x0, -13, 0]], L.trees[0]);      // bushes
        if (L.people) for (let i = Math.floor(x0 / 0.9) - 1; i * 0.9 < x1 + 1; i++) {
            const r = Math.abs(Math.sin(i * 12.9)), up = Math.abs(Math.sin(time * 5 + r * 9)) * 0.25, x = i * 0.9 + r * 0.3;
            this.line([[x, -13, 0.8 + up], [x, -13, 1.35 + up]], ['#a8433c', '#c79b3d', '#b9a99a', '#3a5078', '#a8633c', '#3f6b56'][Math.floor(r * 60) % 6], 0.6);
            this.dot(x, -13, 2 + up, 0.26, ['#c99a77', '#a0704e', '#6f4a34'][Math.floor(r * 30) % 3]);
        }
        this.poly([[x0, -13, 0.75], [x1, -13, 0.75], [x1, -13, 0], [x0, -13, 0]], L.bank);
        const water = g.createLinearGradient(0, bank, 0, h);
        water.addColorStop(0, L.water[0]); water.addColorStop(0.22, L.water[1]); water.addColorStop(1, L.water[2]);
        g.fillStyle = water; g.fillRect(0, bank, w, h - bank);
        // light on the water
        for (let i = 0; i < 90; i++) {
            const y = -12 + (i * 0.618 % 1) * (cam.y - 8 + 12), kk = cam.f / (cam.y - y), wide = w / kk + 8, x = cam.x - w * cam.sx / kk - 4 + (((i * 37.7 - cam.x + time * 0.5) % wide) + wide) % wide;
            this.depth(y); g.globalAlpha = 0.16 + 0.2 * Math.abs(Math.sin(time * 1.5 + i));
            this.line([[x, y], [x + 0.8 + (i % 5) * 0.4, y]], L.glint, 0.06);
        }
        g.globalAlpha = 1;
    }
    buoyLine(slot, goal) {
        const y = slot * LANE; this.depth(y);
        for (let x = Math.floor((this.from) / 5) * 5; x < this.to; x += 5) if (x < goal) { this.flat(x, y, 0.36, '#0b3547', 0.5); this.dot(x, y, 0.14, 0.27, '#d8402f'); }
    }
    film(p, t) {
        const shot = p.shots.find(s => t < s.at + s.long) || p.shots[p.shots.length - 1], k = clamp((t - shot.at) / shot.long, 0, 1), race = mix(shot.from, shot.to, k), dt = clamp(race - (this.race ?? race), 0, 0.1);
        const {w, h} = this, tall = h > w, n = p.cast.length, middle = n * LANE / 2, now = p.cast.map(c => pose(c, race)), of = tr => now[p.cast.indexOf(tr)];
        this.race = race;
        const lead = of(p.tracks[0]).distance, next = of(p.tracks[1]).distance;
        let focusY = shot.kind === 'line' ? (p.tracks[0].slot + p.tracks[1].slot + 1) / 2 * LANE : middle, wide, cam;
        if (shot.kind === 'side') {              // along with the boats, slowly closer
            wide = mix(tall ? 17 : 27, tall ? 14.5 : 20, smooth(k));
            cam = {x: (lead + next) / 2 - (tall ? 5.5 : 7) + mix(-1.5, 1, k), z: tall ? 17 : 9, away: 32, sx: 0.5, sy: tall ? 0.12 : 0.02};
        } else if (shot.kind === 'face') {       // one rower fills the screen
            const s = of(shot.who); focusY = (shot.who.slot + 0.5) * LANE;
            wide = mix(tall ? 4 : 7.6, tall ? 3.5 : 6.6, k);
            cam = {x: s.distance - 4.1 * BOAT + 0.35 + (s.legs - 0.5) * 0.6, z: 3, away: 22, sx: 0.5, sy: 0.5};
        } else {                                 // on the finish line itself: there you really see who is first
            const done = shot.over ? 1 : clamp((race - p.T1 + 0.6) / 0.6, 0, 1);
            wide = mix(tall ? 10 : 18, tall ? 7 : 12.5, smooth(done));
            // the winner's bow stays in the picture until the second one is there
            const past = (p.T2 - p.T1) * 6 + 1.2; wide = Math.max(wide, past / 0.55);
            cam = {x: p.goal, z: tall ? 15 : 8, away: 32, sx: Math.min(tall ? 0.68 : 0.64, 1 - past / wide), sy: 0};
        }
        cam.y = focusY + cam.away; cam.f = w / wide * cam.away; cam.tilt = clamp(cam.z / cam.away, 0.12, 0.6);
        // what it looks at sits in the middle of the height: a face, or everything between the outer boats (at the line only the two)
        if (shot.kind === 'face') cam.sy = 0.5 - (cam.z - 1.55) * cam.f / cam.away / h;
        else {
            const who = shot.kind === 'side' ? p.cast : p.tracks.slice(0, 2), slots = who.map(c => c.slot), low = z => slots.map(i => (z - 0.6) * cam.f / (cam.y - (i + 0.5) * LANE));
            const room = h * (tall ? 0.4 : 0.36), tallest = low(cam.z), spread = Math.max(...tallest) - Math.min(...tallest);
            if (spread > room) cam.z = 0.6 + (cam.z - 0.6) * room / spread;
            const ys = low(cam.z); cam.tilt = clamp(cam.z / cam.away, 0.1, 0.6);
            cam.sy = 0.6 - (Math.max(...ys) + Math.min(...ys)) / 2 / h;
        }
        if (this.shake > 0) { cam.sx += Math.sin(t * 71) * 0.006 * this.shake; cam.sy += Math.cos(t * 83) * 0.006 * this.shake; }
        this.cam = cam; this.from = cam.x - wide * 1.4 - 9; this.to = cam.x + wide * 1.4 + 9; this.close = shot.kind === 'face';
        this.world(p.goal, race, n);
        this.depth(middle); this.wash(dt);
        // the line, with a post on the far side
        const drawLine = () => { const a = this.at(p.goal, -2), b = this.at(p.goal, n * LANE + 6), g = this.g, near = cam.f / 26 * 0.16; g.fillStyle = '#ffffffd9'; g.beginPath(); g.moveTo(a[0] - near * 0.5, a[1]); g.lineTo(a[0] + near * 0.5, a[1]); g.lineTo(b[0] + near, b[1]); g.lineTo(b[0] - near, b[1]); g.fill();
            this.depth(-2); this.line([[p.goal, -2, 0], [p.goal, -2, 4.4]], '#d9cfc6', 0.13); this.poly([[p.goal, -2, 4.4], [p.goal + 2.4, -2, 3.8], [p.goal, -2, 3.2]], '#e2412f'); };
        if (shot.kind !== 'face') drawLine();
        p.cast.forEach((c, i) => {
            this.buoyLine(i, p.goal);
            this.depth((i + 0.5) * LANE);
            if (shot.kind === 'face' && c !== shot.who) return;       // nobody else's face behind this one
            c.boat.s = now[i];
            this.particles = c.boat.drops;
            this.boat(c.boat, race, dt, false);
            this.spray(dt); c.boat.drops = this.particles;
        });
        if (shot.kind !== 'face') this.buoyLine(n, p.goal);
        this.g.globalAlpha = 1;
        this.grade(p, t, shot, k, now);
    }
    // the look of a film: darker edges, black bars, the words
    grade(p, t, shot, k, now) {
        const {g, w, h} = this, tall = h > w, r = Math.hypot(w, h) / 2, edge = g.createRadialGradient(w / 2, h / 2, r * 0.45, w / 2, h / 2, r);
        edge.addColorStop(0, 'rgba(8,16,30,0)'); edge.addColorStop(1, 'rgba(8,16,30,.72)'); g.fillStyle = edge; g.fillRect(0, 0, w, h);
        const bar = h * (tall ? 0.115 : 0.105) * smooth(t / 0.7); g.fillStyle = '#05090f'; g.fillRect(0, 0, w, bar); g.fillRect(0, h - bar, w, bar);
        // a short dip to black between the shots, a flash on the line
        const cut = p.shots.filter(s => s.kind !== 'line' || s === p.shots[3]).map(s => t - s.at).filter(x => x >= 0 && x < 0.16)[0];
        if (cut !== undefined) { g.fillStyle = `rgba(5,9,15,${1 - cut / 0.16})`; g.fillRect(0, 0, w, h); }
        for (const [at, loud] of [[p.line, 0.85], [p.second, 0.45]]) { const x = t - at; if (!this.calm && x >= 0 && x < 0.4) { g.fillStyle = `rgba(255,255,255,${loud * (1 - x / 0.4)})`; g.fillRect(0, 0, w, h); } }
        this.shake = this.calm ? 0 : Math.max(0, 1 - Math.abs(t - p.line - 0.2) * 4);
        const say = (words, y, size, color, alpha = 1, max = w - 32) => {
            g.globalAlpha = alpha; g.textAlign = 'center'; g.font = `700 ${size}px "Barlow Condensed","Arial Narrow",sans-serif`;
            const wide = g.measureText(words).width; if (wide > max) g.font = g.font.replace(/[\d.]+px/, size * max / wide + 'px');
            g.lineWidth = size / 9; g.lineJoin = 'round'; g.strokeStyle = 'rgba(5,9,15,.55)'; g.strokeText(words, w / 2, y); g.fillStyle = color; g.fillText(words, w / 2, y); g.globalAlpha = 1;
        };
        const big = clamp(Math.min(w / 6.5, h / 7), 34, 92);
        if (shot.kind === 'side') { const a = smooth((t - 0.5) / 0.5) * smooth((shot.long - t) / 0.4); say('Photo finish', bar + big * 1.05, big, '#fff', a); say(p.stake, bar + big * 1.65, big * 0.46, '#ffd21f', a); }
        if (shot.kind === 'face') say(shot.who.b.name, h - bar - big * 0.35, big * 0.7, '#fff', smooth(k * 5));
        if (shot.over) { const a = smooth((t - shot.at - 0.35) / 0.35); say(p.gap + ' s', bar + big * 1.1, big * 1.15, '#ffd21f', a); say(p.verdict, bar + big * 1.75, big * 0.5, '#fff', a); }
        // who is who, next to the boats at the line
        if (shot.kind === 'line' && shot.at >= p.line) p.cast.forEach((c, i) => {
            if (c !== p.tracks[0] && !(c === p.tracks[1] && t >= p.second)) return;
            const [bow, level] = this.at(Math.max(p.goal, now[i].distance), (i + 0.5) * LANE, 0.4), size = clamp(big * 0.42, 17, 30), n = p.place + (c === p.tracks[1] ? 1 : 0), words = `${n}  ${c.b.name}`;
            g.font = `700 ${size}px "Barlow Condensed","Arial Narrow",sans-serif`; g.textAlign = 'left';
            const right = w - g.measureText(words).width - 22, x = Math.min(bow + 16, right), y = bow + 16 > right ? level - size * 1.4 : level;       // no room: above the bow
            g.fillStyle = c.b.prompt ? '#ffd21f' : '#fff'; g.fillRect(x, y - size * 0.85, Math.min(g.measureText(words).width + 16, w - x), size * 1.3); g.fillStyle = '#12303a'; g.fillText(words, x + 8, y + size * 0.12);
        });
    }
}

let screen = null, now = null;
function start(p, canvas, calm) {
    if (!screen) { screen = new Cinema(canvas); new ResizeObserver(() => { if (now) screen.resize(); }).observe(canvas); }
    Object.assign(screen, {particles: [], puddles: [], race: undefined, calm, shake: 0}); now = p; screen.resize();
    // without moving pictures: only the photo itself
    p.skip = calm ? p.second + 0.8 : 0;
}
// t: s since it began. True when it's over
function frame(t) {
    if (!now) return true;
    if (screen.w) screen.film(now, Math.min(now.end - 0.001, t + now.skip));
    return t + now.skip >= now.end;
}
function stop() { now = null; clear(); }
window.Replay = {Cinema, CLOSE, close, clear, note, plan, start, frame, stop, get now() { return now; }};
})();
