// Races against friends: a room with a code, one start for everybody, and the boats of the others on your water.
// Phones talk through Supabase Realtime (a public channel per room, nothing is stored). They don't send positions all the time
// but strokes: every phone rows all boats itself, see Echo. Drawn and started by game.js.
(function(root) {
const {Sculler, Crew, PARTS, clamp} = root.Rowing || require('./sim.js');

// The key is meant to be public: it only opens the channels, and this project has no data.
const SERVER = {url: 'wss://tmrnjdbadpvdlmtxtxsx.supabase.co/realtime/v1/websocket', key: 'sb_publishable_3k3OEoM6GZkAO_UbOQzODQ_aI1C8dFV'};
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LONG = 5;       // of a code; no I, L, O, 0 or 1
const MOST = 6;
const BEAT = 3, SILENT = 6.5;        // s between two heartbeats, and after how long without any answer the line is dead
const HELLO = 2.5, GONE = 12;        // s between signs of life, and how long somebody can be silent
const FIRST = 0.8, LEAD = 3.6;       // s from 'start' to the introduction of the boats, and from its end to the green light at its shortest
// The free plan counts every message once for the sender and once for everybody who gets it, 100 a second in all.
const pause = people => Math.max(0.2, people * people / 60);       // s between two messages of one phone in a race

// ---- the line: the part of the Phoenix protocol that Supabase Realtime needs ----
class Line {
    constructor(code, heard, changed) {
        this.topic = 'realtime:rowflow-' + code; this.heard = heard; this.changed = changed;
        this.ref = 0; this.open = false; this.closed = false; this.tries = 0;
        this.connect();
    }
    connect() {
        clearTimeout(this.again); this.joining = null; this.heardAt = this.checked = wall();
        const server = root.ROWFLOW_SERVER || SERVER, ws = this.ws = new WebSocket(`${server.url}?apikey=${server.key}&vsn=1.0.0`);
        ws.onopen = () => {
            this.joining = this.put(this.topic, 'phx_join', {config: {broadcast: {self: false, ack: false}, presence: {enabled: false}, private: false}});
        };
        clearInterval(this.beat); this.beat = setInterval(() => this.check(ws), 500); this.beats = 0;
        ws.onmessage = e => {
            if (this.ws !== ws) return;
            this.heardAt = wall();
            let m; try { m = JSON.parse(e.data); } catch (x) { return; }
            if (m.event === 'phx_reply' && m.ref === this.joining) {
                if (m.payload && m.payload.status === 'ok') { this.open = true; this.tries = 0; this.changed(); } else ws.close();
            } else if (m.topic === this.topic && (m.event === 'phx_error' || m.event === 'phx_close')) ws.close();
            else if (m.event === 'broadcast' && m.topic === this.topic && m.payload && m.payload.payload) this.heard(m.payload.payload);
        };
        ws.onclose = () => {
            if (this.ws === ws) this.lost();
        };
    }
    // a phone that changes from wifi to 4G keeps a dead line for minutes without telling, so listen for answers yourself
    check(ws) {
        const t = wall();
        if (t - this.checked > 2.5) { this.heardAt = t; this.beats = 0; }        // the phone was asleep: first see if an answer comes
        this.checked = t;
        if (t - this.heardAt > (ws.readyState === 0 ? 4 : SILENT)) return this.lost();
        if (ws.readyState === 1 && t - this.beats > BEAT) { this.beats = t; this.put('phoenix', 'heartbeat', {}); }
    }
    lost() {
        const ws = this.ws;
        clearInterval(this.beat); this.ws = null; this.open = false;
        try { if (ws) ws.close(); } catch (e) { /* it was already gone */ }
        if (this.closed) return;
        this.tries++; this.changed();
        this.again = setTimeout(() => { if (!this.closed && !this.ws) this.connect(); }, Math.min(3000, 300 * this.tries));
    }
    put(topic, event, payload) {
        const ref = String(++this.ref);
        if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify({topic, event, payload, ref, join_ref: this.joining || ref}));
        return ref;
    }
    say(payload) {
        if (!this.open || !this.ws || this.ws.readyState !== 1) return false;
        this.put(this.topic, 'broadcast', {type: 'broadcast', event: 'm', payload});
        return true;
    }
    close() { this.closed = true; clearInterval(this.beat); clearTimeout(this.again); if (this.ws) this.ws.close(); }
}

// ---- a boat of this phone: writes down what the rower does ----
class Log {
    constructor(s) { this.s = s; this.phase = s.phase; this.pushing = false; this.tens = 0; this.events = []; this.trace = []; this.last = null; this.told = 0; }      // told: how often the time at the line was sent
    // after every step of the race
    note() {
        const s = this.s, t = s.time, add = (...e) => this.events.push([Number(t.toFixed(3)), ...e]);
        if (s.phase !== this.phase) {
            if (s.phase === 'drive') add('c', Number((s.stroke.catchError || 0).toFixed(3)));
            else if (s.phase === 'crab') add('x', s.crab.side);
            else if (this.phase === 'crab') add('o');
            else add('r');
            this.phase = s.phase;
        }
        if (s.pushing !== this.pushing) add((this.pushing = s.pushing) ? 'p' : 'u');
        if (s.tens !== this.tens) { this.tens = s.tens; add('t'); }
        const old = this.trace[this.trace.length - 1];
        if (!old || t - old[0] > 0.1) { this.trace.push([t, s.distance]); if (this.trace.length > 20) this.trace.shift(); }
        if (this.events.length > 80) this.events.shift();
    }
    // where the boat is, and its speed over the last stroke or two
    report(lane) {
        const s = this.s, [t, x] = this.trace[0] || [0, 0], r = (n, d = 2) => Number(n.toFixed(d));
        return {l: lane, e: this.events, s: [r(s.time, 3), r(s.distance), r(s.time - t > 0.3 ? (s.distance - x) / (s.time - t) : s.speed), r(s.flow), ...PARTS.map(p => r(s.fresh(p)))], f: s.finishTime === null ? null : r(s.finishTime, 3)};
    }
    sent() { this.events = []; if (this.s.finishTime !== null) this.told++; }
}

// ---- a boat of another phone ----
// It rows here with the same body, on the strokes that come in. Those are a moment old, so the rower moves a moment late, but the boat
// is steered to where it must be right now. So who is in front is right, and the times at the line are those of the rower's own phone.
class Echo {
    constructor(s, wait) { this.s = s; this.wait = wait; this.events = []; this.at = null; this.finish = null; this.acted = 0; }
    hear(m) {
        const nice = a => Array.isArray(a) && a.every(n => typeof n === 'number' && Number.isFinite(n));
        if (Array.isArray(m.e)) for (const e of m.e.slice(0, 80)) if (Array.isArray(e) && Number.isFinite(e[0]) && typeof e[1] === 'string') this.events.push(e);
        if (nice(m.s) && m.s.length === 7 && (!this.at || m.s[0] >= this.at[0])) { this.at = m.s; m.s[2] = clamp(m.s[2], 0, 8); }
        if (Number.isFinite(m.f) && m.f > 0) this.finish = m.f;
    }
    act([t, what, x]) {
        const s = this.s;
        if (what === 'c') {
            if (s.phase === 'crab') this.free();
            if (s.phase === 'drive') s.release();
            if (s.phase === 'recovery') {      // sits where the other rower sat
                const error = clamp(Number(x) || 0, -1, 2);
                s.slide = error < 0 ? Math.max(0.45, 1 + error / s.recoveryLength()) : 1; s.waiting = Math.max(0, error);
                s.recover(0);
            }
            s.takeCatch();
        } else if (what === 'r') s.release();
        else if (what === 'p') s.push();
        else if (what === 'u') s.unpush();
        else if (what === 't') { s.tenReady = true; s.powerTen(); }
        else if (what === 'x' && s.from && s.phase !== 'crab') {
            const crab = this.animals.find(a => !a.hit && Math.abs(a.x - s.bladeAt) < 3);
            if (crab) { crab.hit = true; crab.by = s.lane; }
            s.catchCrab(x === 1 ? 1 : -1);
        } else if (what === 'o') this.free();
    }
    free() { const s = this.s; if (s.phase === 'crab') { s.crab = null; s.phase = 'recovery'; s.phaseTime = 0; } }
    // one number that is no number would spread to the camera, the places and the sound of the whole race
    mend() {
        const s = this.s, ok = Number.isFinite;
        if (ok(s.distance + s.speed + s.legs + s.back + s.arms + s.slide + s.pace + s.flow + s.rise) && PARTS.every(p => ok(s.reserve[p]))) { this.good = s.distance; return; }
        s.distance = this.good || 0; s.speed = s.hull = this.at ? this.at[2] : 0; s.pace = 1.2; s.flow = 0.3; s.rise = s.rate = s.slide = s.waiting = s.load = s.reach = 0;
        for (const p of PARTS) { s.reserve[p] = s.reserveMax * s.p.TANK[p] / 2; s.trend[p] = s.power[p] = 0; }
        s.from = {legs: 1, back: 1, arms: 1, follow: 1}; s.legs = s.back = s.arms = 1; s.follow = 1; s.held = {}; s.wash = s.crab = null; s.phase = 'recovery'; s.phaseTime = 0;
    }
    step(dt) {
        const s = this.s, now = s.time - this.wait;
        this.animals = s.animals;
        while (this.events.length && this.events[0][0] <= now) { const e = this.events.shift(); if (e[0] > now - 1) { this.act(e); this.acted = s.time; } }
        // nothing came in for a while: it rows on by itself, until its phone is back or gone
        if (this.finish === null && this.at && this.at[2] > 1 && s.time - this.acted > 2 && s.time - this.at[0] < GONE) {
            if (s.phase === 'crab') this.free();
            else if (s.phase === 'drive' ? s.arms > 0.95 : s.phase === 'recovery' && s.slide >= 1) this.act([now, s.phase === 'drive' ? 'r' : 'c', 0]);
        }
        // crabs of either kind only come from the other phone
        s.animals = [];
        s.random = () => 1;
        s.step(dt);
        this.mend();
        if (s.phase === 'crab') s.crab.freed = Math.min(s.crab.freed, 0.9);
        s.animals = this.animals;
        s.finishTime = this.finish !== null && s.time >= this.finish ? this.finish : null;
        if (!this.at) return;
        const [t, x, v, flow, ...fresh] = this.at, off = x + v * clamp(s.time - t, 0, GONE) - s.distance;
        s.distance += Math.abs(off) > 20 ? off : off * Math.min(1, dt * 2.5);
        const pull = Math.min(1, dt * 2);
        s.flow += (clamp(flow, 0, 1) - s.flow) * pull;
        PARTS.forEach((p, i) => { s.reserve[p] += (clamp(fresh[i], 0, 1) * s.reserveMax * s.p.TANK[p] - s.reserve[p]) * pull; });
    }
}

// the same dice on every phone (mulberry32)
function dice(seed) {
    return () => {
        seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

// ---- the room ----
// One phone is the host: it keeps the list, the settings and the clock. When it goes away the next one on the list takes over.
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
const wall = () => Date.now() / 1000;
const cleanName = n => String(n || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e]/g, '').trim().slice(0, 12);
const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LONG);
const cleanLook = l => typeof l === 'string' && /^[a-z0-9]{1,40}$/.test(l) ? l : null;     // look.js reads it
const isId = x => typeof x === 'string' && /^[a-z0-9]{8}$/.test(x);

const me = Array.from({length: 8}, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)]).join('');
let hooks = null, line = null, code = null, timer = null;
let host = null, members = [], term = 0, settings = null, offset = 0, joinedAt = 0, full = false;
const seen = new Map();             // id -> when we last heard them
let pings = [], lastHello = 0, lastPing = 0, number = 0, current = null, lastRow = 0;

const isHost = () => host === me;
const now = () => wall() + offset;     // the clock of the room
const say = m => line !== null && line.say({...m, from: me});
const alive = id => id === me || wall() - (seen.get(id) || 0) < GONE;
let outs = new Set();               // who left this race for the room
let quits = new Set();              // who closed the game
let ready = false;                  // you want to start; asked again before every race
let again = false;                  // somebody missed something: tell the times once more
const rowing = id => alive(id) && !outs.has(id);
const changed = () => hooks.changed();

function join(wanted) {
    leave();
    code = cleanCode(wanted) || Array.from({length: LONG}, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
    host = wanted ? null : me; term = wanted ? 0 : 1; offset = 0; full = false; joinedAt = 0; number = 0; pings = []; ready = false;
    members = [{id: me, name: name(), look: hooks.look()}];
    line = new Line(code, hear, () => {
        if (line && line.open) {
            // back after a while: the others only seemed silent, because you were
            if (joinedAt) for (const m of members) seen.set(m.id, wall());
            else joinedAt = wall();
            hello(true);
            if (current) { again = true; say({m: 'back', n: current.seed}); }
        }
        changed();
    });
    timer = setInterval(tick, 500);
    changed();
}
function leave() {
    if (!line) return;
    say({m: 'bye'}); const old = line; setTimeout(() => old.close(), 150);
    clearInterval(timer);
    line = code = host = current = null; members = []; seen.clear();
}
const name = () => cleanName(store('rowflow-name')) || 'Rower';
function rename(n) {
    store('rowflow-name', cleanName(n));
    const mine = members.find(m => m.id === me);
    if (mine) { mine.name = name(); hello(true); changed(); }
}

function hello(soon) {
    if (!line || !line.open || (!soon && wall() - lastHello < (hooks.at() === 'race' ? 2 * GONE / 5 : HELLO))) return;
    lastHello = wall();
    const mine = members.find(m => m.id === me);
    if (mine) { mine.at = hooks.at(); mine.look = hooks.look(); mine.ready = ready; }
    if (isHost()) say({m: 'room', term, members, set: hooks.settings(), at: hooks.at()});
    else say({m: 'hi', name: name(), look: hooks.look(), at: hooks.at(), ready});
}
function tick() {
    if (!line || !line.open) return;
    hello(false);
    // nobody answers: then this is your room
    if (host === null && !full && wall() - joinedAt > 4) { host = me; term = 1; hello(true); changed(); }
    if (host !== null && !isHost()) {
        if (!alive(host)) {
            members = members.filter(m => m.id !== host);
            const next = members.find(m => alive(m.id));
            host = next ? next.id : me; seen.set(host, wall());
            if (isHost()) { term++; hello(true); }
            changed();
        } else if (pings.length < 6 && wall() - lastPing > 0.4) { lastPing = wall(); say({m: 'ping', t: wall()}); }
    }
    if (isHost()) {
        const left = members.filter(m => alive(m.id));
        if (left.length !== members.length) { members = left; hello(true); changed(); }
    }
}

function hear(m) {
    if (!line || !m || typeof m !== 'object' || !isId(m.from) || m.from === me) return;
    if (m.m !== 'bye') { seen.set(m.from, wall()); quits.delete(m.from); }
    const them = members.find(x => x.id === m.from);
    if (them && typeof m.at === 'string') them.at = m.at === 'race' ? 'race' : 'room';
    if (m.m === 'hi' && isHost()) {
        const n = cleanName(m.name) || 'Rower', look = cleanLook(m.look), set = m.ready === true;
        if (them) { if (them.name !== n || them.look !== look || them.ready !== set) { them.name = n; them.look = look; them.ready = set; hello(true); } }
        else if (members.length < MOST) { members.push({id: m.from, name: n, look, at: 'room', ready: set}); hello(true); }
        else say({m: 'full', to: m.from});
        changed();
    } else if (m.m === 'full' && m.to === me && host === null) { full = true; changed(); }
    else if (m.m === 'room') {
        if (!Array.isArray(m.members) || !Number.isFinite(m.term)) return;
        // two hosts, for example after a phone was asleep: the latest one stays, or else the first in the alphabet
        if (host !== null && host !== m.from && (m.term < term || (m.term === term && m.from > host))) return;
        if (host !== m.from) { pings = []; }
        host = m.from; term = m.term; full = false;
        members = m.members.filter(x => x && isId(x.id)).slice(0, MOST).map(x => ({id: x.id, name: cleanName(x.name) || 'Rower', look: cleanLook(x.look), at: x.at === 'race' ? 'race' : 'room', ready: x.ready === true}));
        for (const x of members) if (!seen.has(x.id)) seen.set(x.id, wall());
        settings = m.set && typeof m.set === 'object' ? m.set : null;
        if (!members.some(x => x.id === me)) hello(true);
        changed();
    } else if (m.m === 'bye') {
        seen.set(m.from, 0); quits.add(m.from);
        if (isHost()) { members = members.filter(x => x.id !== m.from); hello(true); }
        changed();
    } else if (m.m === 'ping' && isHost()) say({m: 'pong', to: m.from, t: m.t, h: now()});
    else if (m.m === 'pong' && m.to === me && m.from === host && Number.isFinite(m.t) && Number.isFinite(m.h)) {
        // the quickest answer tells the time best
        const back = wall(), trip = back - m.t;
        if (trip < 0 || trip > 5) return;
        pings.push([trip, m.h + trip / 2 - back]);
        offset = pings.reduce((a, b) => a[0] <= b[0] ? a : b)[1];
    } else if (m.m === 'back') { if (current && m.n === current.seed) again = true; }
    else if (m.m === 'out') { if (current && m.n === current.seed) outs.add(m.from); }
    else if (m.m === 'go' && m.from === host) begin(m);
    else if (m.m === 'gull' && current && m.n === current.seed && current.seats.includes(m.from) && Number.isInteger(m.l) && Number.isFinite(m.t)) hooks.gull(m);
    else if (m.m === 'row' && current && m.n === current.seed && Array.isArray(m.b)) {
        for (const b of m.b.slice(0, MOST)) {
            if (!b || typeof b !== 'object') continue;
            const owner = current.seats[b.l];
            // your own boat only listens to you; a computer rower to whoever rows it
            if (owner === me || (isId(owner) && owner !== m.from)) continue;
            hooks.row(b, m.from);
        }
    }
}

const waiting = () => members.filter(m => m.id !== host && !(m.id === me ? ready : m.ready));        // whoever starts the race is ready by doing that
function setReady(on) { ready = on; hello(true); changed(); }
// everybody on the line? set: the choices of the host
function start(set, lanes) {
    if (!isHost() || members.length > lanes || waiting().length) return;
    const seed = Math.floor(Math.random() * 1e9), roll = dice(seed), seats = Array(lanes).fill(null);
    for (const m of members) { const free = seats.flatMap((x, i) => x ? [] : [i]); seats[free[Math.floor(roll() * free.length)]] = m.id; }
    const intro = now() + FIRST, boats = set.fill === 'no' ? members.length : lanes;
    const go = {m: 'go', intro, seed, set, seats, order: members.map(m => m.id), names: Object.fromEntries(members.map(m => [m.id, m.name])), looks: Object.fromEntries(members.map(m => [m.id, m.look])), green: intro + hooks.intro(boats) + LEAD + Math.random() * 1.4};
    say(go); setTimeout(() => say(go), 700); setTimeout(() => say(go), 1500);      // once more for a phone that just lost its line
    begin(go);
}
function begin(go) {
    if (current && current.seed === go.seed || go.seed === number) return;
    if (!Number.isFinite(go.seed) || !Number.isFinite(go.green) || !Array.isArray(go.seats) || !go.seats.includes(me) || go.seats.length > MOST) return;
    ready = false; for (const m of members) m.ready = false;
    number = go.seed; lastRow = 0; outs = new Set(); again = false;
    const names = go.names || {}, looks = go.looks || {};
    current = {seed: go.seed, set: go.set || {}, green: go.green, intro: Number.isFinite(go.intro) ? go.intro : 0, seats: go.seats.map(x => isId(x) ? x : null), names: Object.fromEntries(go.seats.filter(isId).map(id => [id, cleanName(names[id]) || 'Rower']))};
    current.people = current.seats.filter(Boolean).length;
    // who chose no colours gets them from the place on the list
    const ids = current.seats.filter(Boolean), listed = Array.isArray(go.order) ? go.order.filter(id => ids.includes(id)) : [];
    current.order = [...new Set([...listed, ...ids])];
    current.looks = current.order.map(id => cleanLook(looks[id]));
    hooks.start(current);
}
// the first one on the start list who is still here rows the computer boats
const rowsComputers = () => current !== null && current.seats.find(id => id && rowing(id)) === me;
// logs: {lane: Log} of this phone's boats
function send(boats) {
    if (!current || !boats.length || wall() - lastRow < pause(current.people)) return;
    if (again) { again = false; for (const b of boats) b.log.told = 0; }
    if (boats.every(b => b.s.finishTime !== null && b.s.time - b.s.finishTime > 4 && b.log.told > 3)) return;      // everybody knows
    lastRow = wall();
    if (say({m: 'row', n: current.seed, b: boats.map(b => b.log.report(b.lane))})) for (const b of boats) b.log.sent();
}

// the bird goes for the boat in this lane, at this time of the race
const gull = (lane, time) => { if (current) say({m: 'gull', n: current.seed, l: lane, t: time}); };

// not rowing on, and not because that rower chose to stop
const dropped = id => !rowing(id) && !outs.has(id) && !quits.has(id);
if (root.addEventListener) root.addEventListener('online', () => { if (line && !line.open && !line.closed) { line.lost(); line.connect(); } });

const api = {gull, dropped, Log, Echo, Line, dice, pause, cleanName, cleanCode, LONG, MOST, join, leave, rename, name, start, setReady, waiting, send, now, rowing, rowsComputers, me, changedSettings: () => hello(true),
    init(h) { hooks = h; }, stop() { if (current) say({m: 'out', n: current.seed}); current = null; },
    get code() { return code; }, get isHost() { return isHost(); }, get host() { return host; }, get members() { return members; }, get settings() { return settings; },
    get open() { return line !== null && line.open; }, get tries() { return line ? line.tries : 0; }, get full() { return full; }, get ready() { return ready; }};
if (typeof module !== 'undefined') module.exports = api; else root.Friends = api;
})(typeof window === 'undefined' ? globalThis : window);
