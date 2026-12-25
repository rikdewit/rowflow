// All sound, and the menu music, made on the spot with Web Audio. Only the music of the race is a file, race.mp3. It only listens to the race and never changes it.
// Your own stroke comes first: catch, push, release and the seat rolling forward. See docs/regatta-design.md, Sound.
{
const {clamp, smooth} = Rowing;
const KEY = 'rowflow-sound', on = {sound: true, music: true};
try { const old = JSON.parse(localStorage.getItem(KEY)) || {}; for (const k in on) if (typeof old[k] === 'boolean') on[k] = old[k]; } catch (e) { /* no storage */ }

let ctx = null, sfx, music, hall, white, loops;
const rnd = (a, b) => a + (b - a) * Math.random();
const ready = () => ctx && ctx.state === 'running';
const LOUD = {sound: 1.4, music: 0.55};

// ---- building blocks ----
function noiseBuffer(seconds) {
    const b = ctx.createBuffer(1, seconds * ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
}
function gainNode(value, to) { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; }
function panned(pan, to) {
    if (!pan || !ctx.createStereoPanner) return to;
    const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); p.connect(to); return p;
}
// a gain that opens and dies away
function shape(at, attack, length, loud, to) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, loud), at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(attack + 0.01, length));
    g.connect(to); return g;
}
function tone({f, to = f, wait = 0, attack = 0.004, length = 0.1, loud = 0.2, type = 'sine', pan = 0, out = sfx, glide = length}) {
    const at = ctx.currentTime + wait, o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, at);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + glide);
    o.connect(shape(at, attack, length, loud, panned(pan, out)));
    o.start(at); o.stop(at + length + 0.05);
}
function hiss({f, to = f, q = 0.8, kind = 'bandpass', wait = 0, attack = 0.005, length = 0.15, loud = 0.2, pan = 0, out = sfx}) {
    const at = ctx.currentTime + wait, n = ctx.createBufferSource(), b = ctx.createBiquadFilter();
    n.buffer = white; b.type = kind; b.Q.value = q; b.frequency.setValueAtTime(f, at);
    if (to !== f) b.frequency.exponentialRampToValueAtTime(to, at + length);
    n.connect(b); b.connect(shape(at, attack, length, loud, panned(pan, out)));
    n.start(at, Math.random() * 1.5); n.stop(at + length + 0.05);
}
// a sound that goes on; you turn its loudness and pitch
function loop(kind, f, q) {
    const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = gainNode(0, sfx);
    n.buffer = white; n.loop = true; b.type = kind; b.frequency.value = f; b.Q.value = q;
    n.connect(b); b.connect(g); n.start(0, Math.random());
    return {set(loud, freq, soft = 0.04) {
        g.gain.setTargetAtTime(loud, ctx.currentTime, soft);
        if (freq) b.frequency.setTargetAtTime(freq, ctx.currentTime, soft);
    }};
}
function motor(f) {
    const b = ctx.createBiquadFilter(), g = gainNode(0, sfx), parts = [1, 1.51, 2.02].map(k => {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * k; o.connect(b); o.start(); return [o, k];
    });
    b.type = 'lowpass'; b.frequency.value = 260; b.connect(g);
    return {set(loud, freq) { g.gain.setTargetAtTime(loud, ctx.currentTime, 0.15); for (const [o, k] of parts) o.frequency.setTargetAtTime(freq * k, ctx.currentTime, 0.2); }};
}

// An iPhone on silent also mutes Web Audio, but not a page that says it plays something, like a video does.
// Older ones only listen to a real audio element, so there one plays silence.
let silence = null;
function speakUp() {
    try { if (navigator.audioSession) { navigator.audioSession.type = 'playback'; return; } } catch (e) { /* the old way */ }
    if (!/iP(hone|ad|od)/.test(navigator.userAgent) && !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return;
    if (!silence) {
        const n = 8000, wav = new Uint8Array(44 + n).fill(128), v = new DataView(wav.buffer), word = (at, w) => [...w].forEach((c, i) => { wav[at + i] = c.charCodeAt(0); });
        word(0, 'RIFF'); v.setUint32(4, 36 + n, true); word(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
        v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); word(36, 'data'); v.setUint32(40, n, true);
        silence = new Audio(URL.createObjectURL(new Blob([wav], {type: 'audio/wav'})));
        silence.loop = true; silence.setAttribute('playsinline', '');
    }
    silence.play().catch(() => {});
}
function wake() {
    if (!on.sound && !on.music) return;
    speakUp();
    if (!ctx) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return;
        ctx = new Context({latencyHint: 'interactive'});
        const limit = ctx.createDynamicsCompressor();          // so that a lot at once never cracks
        limit.threshold.value = -12; limit.ratio.value = 8; limit.attack.value = 0.003; limit.release.value = 0.2;
        limit.connect(ctx.destination);
        api.out = limit;
        sfx = gainNode(on.sound ? LOUD.sound : 0, limit); music = gainNode(on.music ? LOUD.music : 0, limit);
        white = noiseBuffer(3);
        const room = ctx.createConvolver(), echo = ctx.createBuffer(2, 1.8 * ctx.sampleRate, ctx.sampleRate);
        for (let c = 0; c < 2; c++) { const d = echo.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
        room.buffer = echo;
        hall = gainNode(1, music); room.connect(gainNode(0.22, music)); hall.connect(room);
        loops = {hull: loop('bandpass', 400, 0.5), push: loop('lowpass', 300, 0.7), seat: loop('bandpass', 300, 5), drag: loop('bandpass', 700, 1.2),
            skim: loop('highpass', 2500, 0.5), wind: loop('bandpass', 380, 0.9), crowd: loop('bandpass', 850, 0.8), launch: motor(48)};
    }
    if (ctx.state !== 'running') {
        ctx.resume().catch(() => {});
        const n = ctx.createBufferSource(); n.buffer = ctx.createBuffer(1, 1, 22050); n.connect(ctx.destination); n.start();       // Safari wants to hear something in the tap itself
    }
}
// Safari allows sound when a finger comes off the screen, not when it lands
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, e => {
    if (type === 'pointerdown' && e.pointerType !== 'mouse') return;
    if (!document.hidden && !ready()) wake();
}, true);
document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { ctx.suspend(); if (silence) silence.pause(); } else { ctx.resume().catch(() => {}); if (silence && (on.sound || on.music)) silence.play().catch(() => {}); }
});

// ---- water and oars ----
const bubble = (loud, pan = 0, wait = 0) => { const f = rnd(420, 1300); tone({f, to: f * rnd(1.25, 1.8), length: rnd(0.03, 0.08), loud, pan, wait}); };
// score 1 is a clean plop. Early: a light, high splash of drops. Late: the blades tear along the surface.
function catchSound(stroke, loud, pan) {
    const bad = stroke.first ? 0 : smooth((1 - stroke.catchScore) / 0.7), early = bad > 0.02 && stroke.catchError < 0;
    if (early) {
        // nothing hard in it: the water opens softly, then drops fall back
        for (const [f, wait] of [[760, 0], [980, 0.03]]) tone({f, to: f * 0.6, attack: 0.012, length: 0.09, loud: 0.09 * loud, pan, wait});
        hiss({f: 2600, to: 3800, q: 0.7, attack: 0.05, length: 0.16 + 0.24 * bad, loud: (0.04 + 0.1 * bad) * loud, pan});
        for (let i = 0; i < 7 * bad; i++) bubble(rnd(0.012, 0.035) * loud, pan, rnd(0.1, 0.45));
        return;
    }
    for (const side of [0, 0.012]) tone({f: 420 - 120 * bad, to: 170, attack: 0.006, length: 0.09, loud: 0.2 * loud, pan, wait: side});
    hiss({f: 1500, to: 700, attack: 0.008, length: 0.08 + 0.05 * bad, loud: 0.14 * loud, pan});
    if (bad > 0.08) hiss({f: 900, to: 2300, q: 0.6, attack: 0.06, length: 0.2 + 0.3 * bad, loud: 0.3 * bad * loud, pan});
}
// the oars turn in the oarlocks: a double knock. Clean: with a small ring and a few drops. Not clean: dull, with a gurgle
function releaseSound(stroke, loud, pan) {
    const good = stroke.releaseScore * stroke.pushScore, bad = smooth((1 - good) / 0.7);
    for (const wait of [0, 0.022]) {
        hiss({f: 1900 - 800 * bad, q: 5, attack: 0.001, length: 0.035, loud: 0.5 * loud, pan, wait});
        tone({f: 420 - 130 * bad, to: 260 - 60 * bad, attack: 0.001, length: 0.05, loud: 0.2 * loud, pan, wait, type: 'triangle'});
    }
    if (bad < 0.15) tone({f: 1760, length: 0.16, loud: 0.035 * loud, pan, wait: 0.02});
    else for (let i = 0; i < 7 * bad; i++) tone({f: rnd(150, 330), to: rnd(340, 560), length: rnd(0.05, 0.1), loud: 0.16 * bad * loud, pan, wait: i * 0.04});
    for (let i = 0; i < 4; i++) bubble(rnd(0.01, 0.035) * loud, pan, 0.12 + rnd(0, 0.35));
}
function crabSound(loud, pan) {
    tone({f: 130, to: 42, length: 0.35, loud: 0.42 * loud, pan});
    hiss({f: 1600, to: 380, q: 0.4, length: 0.8, loud: 0.42 * loud, pan});
    hiss({f: 1300, q: 6, attack: 0.001, length: 0.05, loud: 0.4 * loud, pan});
    for (let i = 0; i < 12; i++) bubble(0.08 * loud, pan, rnd(0.1, 0.9));
}
// the claws of a crab: two hard shells that close
function snap(loud, pan = 0, wait = 0) {
    for (const [f, at] of [[2600, 0], [3300, 0.028]]) {
        hiss({f, q: 7, attack: 0.001, length: 0.03, loud: 0.9 * loud, pan, wait: wait + at});
        tone({f: f * 0.62, to: f * 0.45, attack: 0.001, length: 0.025, loud: 0.3 * loud, pan, wait: wait + at, type: 'square'});
    }
}
// breathing out in the drive and in on the way forward
function breath(tired, inwards) {
    const loud = 0.16 * smooth((tired - 0.3) / 0.6);
    if (loud < 0.004) return;
    hiss(inwards ? {f: 1500, to: 2300, q: 1.6, attack: 0.2, length: 0.45, loud: loud * 0.6} : {f: 1300, to: 650, q: 1.3, attack: 0.05, length: 0.5, loud});
}

// ---- voices and signals ----
// a voice through a megaphone, as good as it gets without a recording: a buzz with two vowel tones
function shout(syllables, loud, pan = 0) {
    let at = 0;
    for (const [pitch, first, second, length] of syllables) {
        const t = ctx.currentTime + at, o = ctx.createOscillator(), end = shape(t, 0.025, length, loud, panned(pan, sfx));
        o.type = 'sawtooth'; o.frequency.setValueAtTime(pitch * 1.06, t); o.frequency.exponentialRampToValueAtTime(pitch * 0.88, t + length);
        for (const f of [first, second]) { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 6; o.connect(b); b.connect(end); }
        o.start(t); o.stop(t + length + 0.05);
        at += length * 0.85;
    }
}
const VOICE = {attention: [[165, 750, 1300, 0.16], [205, 560, 1850, 0.26], [160, 480, 1500, 0.34]], go: [[230, 480, 880, 0.5]], hup: [[215, 640, 1150, 0.17]]};
const beep = (f, length, loud) => { for (const k of [1, 2.01]) tone({f: f * k, length: length * 1.15, attack: 0.008, loud: loud / k, type: k === 1 ? 'square' : 'sine'}); };
function bell(loud, wait = 0) { for (const [k, l, long] of [[1, 1, 1.3], [2.01, 0.6, 0.9], [2.76, 0.45, 0.6], [5.4, 0.25, 0.25]]) tone({f: 740 * k, attack: 0.002, length: long, loud: loud * l, wait}); }
function horn(loud, pan = 0, length = 0.5) { for (const f of [311, 370, 466]) tone({f, to: f * 0.985, attack: 0.03, length: length * 1.2, loud: loud / 2.5, type: 'sawtooth', pan}); }
const chime = (notes, loud = 0.12, step = 0.09) => notes.forEach((n, i) => { tone({f: pitch(n), length: 0.6, loud, wait: i * step}); tone({f: pitch(n) * 2, length: 0.25, loud: loud * 0.3, wait: i * step}); });
const bicycle = pan => { for (const wait of [0, 0.16]) for (const f of [2350, 3560]) tone({f, attack: 0.001, length: 0.5, loud: 0.022, wait, pan}); };
const quack = (pan, loud) => { for (let i = 0, n = 2 + Math.random() * 3; i < n; i++) {
    const at = ctx.currentTime + i * rnd(0.17, 0.21), o = ctx.createOscillator(), b = ctx.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(270, at); o.frequency.exponentialRampToValueAtTime(185, at + 0.12);
    b.type = 'bandpass'; b.frequency.value = 1150; b.Q.value = 4; o.connect(b); b.connect(shape(at, 0.012, 0.14, loud, panned(pan, sfx))); o.start(at); o.stop(at + 0.2);
} };
// a gull: a hoarse cry that breaks upwards and falls
function mew(loud, pan = 0) {
    [[0, 0.3], [0.34, 0.2], [0.57, 0.18], [0.78, 0.17]].forEach(([wait, length], i) => {
        const t = ctx.currentTime + wait, o = ctx.createOscillator(), b = ctx.createBiquadFilter();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(900, t); o.frequency.linearRampToValueAtTime(1500 - 60 * i, t + length * 0.3); o.frequency.exponentialRampToValueAtTime(950, t + length);
        b.type = 'bandpass'; b.frequency.value = 2300; b.Q.value = 1.8; o.connect(b); b.connect(shape(t, 0.02, length, loud, panned(clamp(pan, -1, 1), sfx))); o.start(t); o.stop(t + length + 0.08);
    });
}
function splash(loud, pan = 0) {
    tone({f: 210, to: 60, attack: 0.002, length: 0.16, loud: 0.6 * loud, pan});
    hiss({f: 1100, to: 350, q: 0.8, attack: 0.002, length: 0.28, loud: 0.7 * loud, pan});
    for (let i = 0; i < 6; i++) hiss({f: rnd(500, 1500), to: 300, q: 4, attack: 0.004, length: 0.07, loud: 0.3 * loud, pan, wait: rnd(0.08, 0.5)});
}
function cheer(loud) {
    hiss({f: 1000, to: 1300, q: 1.2, attack: 0.4, length: 2.4, loud: 0.16 * loud});
    for (let i = 0; i < 9; i++) { const f = rnd(260, 520), wait = rnd(0, 1.6); hiss({f: f * 3, to: f * 4, q: 7, wait, attack: 0.1, length: rnd(0.4, 0.9), loud: 0.22 * loud, pan: rnd(-0.8, 0.8)}); }
}
const click = (high) => { if (ready()) { tone({f: high ? 620 : 460, to: high ? 520 : 330, attack: 0.001, length: 0.06, loud: 0.16, type: 'triangle'}); hiss({f: 2200, q: 3, attack: 0.001, length: 0.02, loud: 0.1}); } };

// ---- your coach, with the megaphone: coach5.mp3. A person with a bit of chicken in the voice (docs/make-coach.py) ----
// All coaches use it, each at his own pitch. He shouts when you pass somebody or somebody passes you, and counts the strokes of a power ten. Each line: [where in the file, length] in s
const LINES = {up1: [0.1, 1.07], up2: [1.32, 0.91], up3: [2.38, 0.99], down1: [3.52, 1.145], down2: [4.815, 0.915], down3: [5.88, 0.915], ten: [6.945, 1.09], n2: [8.185, 0.475], n3: [8.81, 0.46], n4: [9.42, 0.485], n5: [10.055, 0.57], n6: [10.775, 0.48], n7: [11.405, 0.525], n8: [12.08, 0.585], n9: [12.814, 0.615], last: [13.579, 0.92]};
const coach = {voice: null, s: null, rank: 0, seen: 0, since: 0, until: 0, rest: 0, turn: 0, driving: false};
function loadCoach() {
    if (coach.voice || !on.sound || !ctx) return;
    coach.voice = 'loading';
    fetch('coach5.mp3').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(data => new Promise((yes, no) => ctx.decodeAudioData(data, yes, no)))
        .then(sound => { coach.voice = sound; }).catch(() => { coach.voice = 'failed'; });
}
const RATES = [0.84, 1.13, 0.92, 1.2, 0.79, 1.06];       // by lane: every other coach has his own voice
const others = new WeakMap();
function call(c, line, now, loud, pan = -0.3, rate = 1) {
    const [from, length] = LINES[line];
    c.until = now + length / rate; c.said = line;
    if (!ready() || !on.sound) return;
    if (!coach.voice || typeof coach.voice === 'string') { shout(line === 'ten' ? [[190, 640, 1150, 0.16], [240, 640, 1150, 0.26]] : VOICE.hup, 0.12 * loud, pan); return; }
    const n = ctx.createBufferSource(); n.buffer = coach.voice; n.playbackRate.value = rate;
    n.connect(gainNode(0.12 * loud, panned(clamp(pan, -1, 1), sfx))); n.start(0, from - 0.03, length + 0.1);
}
// what the coach c of this boat shouts now, if anything
function shouts(c, state, boats, boat) {
    const s = boat.s, now = s.time, drives = s.phase === 'drive' && !c.driving;
    c.driving = s.phase === 'drive';
    // half a metre in front counts, so two boats side by side don't make him shout all the time
    const rank = boats.filter(b => b !== boat && !b.gone && b.s.distance > s.distance + (c.ahead?.has(b) ? -0.5 : 0.5));
    if (c.s !== s) Object.assign(c, {s, rank: 0, until: 0, rest: 0, tens: s.tens});
    c.ahead = new Set(rank);
    if (state !== 'race' || s.finishTime !== null || boat.gone) return null;
    if (s.tens > c.tens) { c.tens = s.tens; return 'ten'; }
    // in the first seconds everybody changes places
    if (now < 7) { c.rank = c.seen = rank.length; return null; }
    if (rank.length !== c.seen) { c.seen = rank.length; c.since = now; }
    if (c.rank !== c.seen && now - c.since > 0.5 && now > c.until + 0.1 && now > c.rest) {
        const up = c.seen < c.rank;
        c.rank = c.seen; c.rest = now + 4; c.turn++;
        const line = (up ? 'up' : 'down') + (c.turn % 3 + 1);
        return line === 'up2' && c.rank === 0 ? 'up1' : line;       // in front there is no next one
    }
    const stroke = 11 - s.ten;       // of the power ten
    return drives && s.ten && stroke > 1 && now > c.until - 0.1 ? stroke >= 10 ? 'last' : 'n' + stroke : null;
}
// the lesson: any line will do, nobody understands him
function coachSays(n) { if (coach.s && coach.s.time > coach.until) call(coach, ['up1', 'up3', 'down2', 'up2', 'down1', 'down3'][n % 6], coach.s.time, 0.9); }
// also runs without sound: then you still see them shout. Gives the boats whose coach is shouting
function coaching(state, boats, player) {
    const mine = shouts(coach, state, boats, player), busy = new Set();
    if (mine) {
        call(coach, mine, player.s.time, mine[0] === 'n' || mine === 'last' ? 0.85 : 1);
        if (mine === 'ten' && ready()) tone({f: 90, to: 40, length: 0.4, loud: 0.5});
    }
    if (state === 'race' && player.s.time < coach.until) busy.add(player);
    const rivals = boats.filter(b => b !== player);
    for (const b of rivals) {
        if (!others.has(b)) others.set(b, {s: null, rank: 0, seen: 0, since: 0, until: 0, rest: 0, turn: b.lane, driving: false});
        const c = others.get(b);
        if (c.s === b.s && state === 'race' && b.s.time < c.until) busy.add(b);
    }
    for (const b of rivals) {
        const c = others.get(b), line = shouts(c, state, boats, b), ahead = b.s.distance - player.s.distance;
        // at most two of them at the same time, and in a power ten only every third stroke: yours stays the one you hear best
        if (!line || busy.size - busy.has(player) >= 2 || /^n[^369]/.test(line)) continue;
        call(c, line, b.s.time, 0.55 / (1 + ahead * ahead / 500), ahead / 18, RATES[b.lane % 6]);
        busy.add(b);
    }
    return busy;
}

// ---- the music of the race: race.mp3 ----
// 104 bars at 176 beats per minute. After the last one it goes on at bar 9, past the quiet beginning, right on the beat
const BAR = 240 / 176, TRACK = {file: 'race.mp3', loud: 0.55, from: 0.023 + 8 * BAR, to: 0.023 + 104 * BAR};
let track = null, playing = null;        // track: 'loading', the sound itself, or 'failed'; then the menu song plays on
function loadTrack() {
    if (track || !on.music || !ctx) return;
    track = 'loading';
    fetch(TRACK.file).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(data => new Promise((yes, no) => ctx.decodeAudioData(data, yes, no)))
        .then(sound => { track = sound; }).catch(() => { track = 'failed'; });
}
function startTrack() {
    if (playing || !track || typeof track === 'string' || !on.music) return;
    const n = ctx.createBufferSource(), g = gainNode(TRACK.loud, music);
    n.buffer = track; n.loop = true; n.loopStart = TRACK.from; n.loopEnd = TRACK.to;
    n.connect(g); n.start(); playing = {n, g};
}
function stopTrack(fade) {
    if (!playing) return;
    playing.g.gain.setTargetAtTime(0, ctx.currentTime, fade / 4); playing.n.stop(ctx.currentTime + fade);
    playing = null;
}

// ---- music of the menu: one upbeat song ----
const pitch = n => 440 * Math.pow(2, (n - 69) / 12);
const STEP = 60 / 122 / 4;             // s, a sixteenth at 122 beats per minute
const CHORDS = {D: [38, 62, 66, 69], A: [33, 61, 64, 69], Bm: [35, 62, 66, 71], G: [31, 62, 67, 71]};
// eight bars each: chord, then the melody as note, length in eighths; 0 is a rest
const VERSE = [['D', 74, 1, 78, 1, 81, 2, 78, 1, 76, 1, 74, 2], ['A', 76, 3, 73, 1, 69, 2, 0, 2], ['Bm', 74, 1, 78, 1, 83, 2, 81, 1, 78, 1, 74, 2], ['G', 79, 3, 78, 1, 76, 2, 0, 2],
    ['D', 74, 1, 78, 1, 81, 2, 78, 1, 76, 1, 74, 2], ['A', 76, 1, 78, 1, 76, 2, 73, 2, 69, 2], ['G', 71, 1, 74, 1, 79, 2, 78, 1, 76, 1, 74, 2], ['D', 74, 3, 69, 1, 74, 2, 0, 2]];
const CHORUS = [['G', 83, 2, 81, 1, 79, 3, 0, 2], ['A', 81, 2, 79, 1, 76, 3, 0, 2], ['D', 78, 1, 79, 1, 81, 2, 78, 2, 74, 2], ['Bm', 78, 2, 76, 1, 74, 3, 0, 2],
    ['G', 79, 1, 78, 1, 79, 2, 83, 2, 79, 2], ['A', 81, 1, 79, 1, 81, 2, 85, 2, 81, 2], ['Bm', 86, 3, 85, 1, 83, 2, 78, 2], ['A', 81, 4, 76, 2, 73, 2]];
const BREAK = [['D'], ['D'], ['G'], ['G'], ['Bm'], ['Bm'], ['A'], ['A']];
const SONG = [VERSE, VERSE, CHORUS, BREAK, VERSE, CHORUS, CHORUS, BREAK];      // two minutes, then again

function pluck(n, wait, length, loud, pan = 0) {
    tone({f: pitch(n), wait, length, loud, pan, out: hall, type: 'triangle'});
    tone({f: pitch(n) * 2, wait, attack: 0.002, length: length * 0.4, loud: loud * 0.4, pan, out: hall});
}
function lead(n, wait, length, loud) {
    const at = ctx.currentTime + wait, b = ctx.createBiquadFilter(), g = ctx.createGain();
    b.type = 'lowpass'; b.Q.value = 1; b.frequency.setValueAtTime(pitch(n) * 5, at); b.frequency.exponentialRampToValueAtTime(pitch(n) * 1.8, at + 0.25);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + 0.008); g.gain.setTargetAtTime(loud * 0.45, at + 0.02, 0.1); g.gain.setTargetAtTime(0, at + length * 0.85, 0.03);
    b.connect(g); g.connect(hall);
    for (const [type, k] of [['square', 1], ['triangle', 1.004]]) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = pitch(n) * k; o.connect(b); o.start(at); o.stop(at + length + 0.25); }
}
const band = {step: 0, at: 0};
function sixteenth(step, wait) {
    const bar = Math.floor(step / 16) % (8 * SONG.length), part = SONG[Math.floor(bar / 8)], [name, ...melody] = part[bar % 8];
    const chord = CHORDS[name], k = step % 16, rests = part === BREAK, builds = rests && bar % 8 > 3, chorus = part === CHORUS;
    // drums: the break starts without them and builds up
    if (k % 4 === 0 && (!rests || builds)) tone({f: 140, to: 48, wait, attack: 0.002, length: 0.16, loud: 0.42, out: music});
    if (k % 8 === 4 && !rests || rests && bar % 8 === 7 && k > 7 && k % 2 === 0) hiss({f: 1800, q: 0.9, wait, attack: 0.002, length: 0.11, loud: 0.16, out: music});
    if (k % 2 === 0) hiss({f: 8500, kind: 'highpass', wait, attack: 0.001, length: k % 4 === 2 ? 0.06 : 0.025, loud: k % 4 === 2 ? 0.055 : 0.025, out: music});
    // a bouncing bass, chords between the beats
    if (k % 2 === 0 && (!rests || builds)) { const n = chord[0] + (chord[0] < 36 ? 12 : 0) + (k % 4 === 2 ? 12 : 0); tone({f: pitch(n), wait, attack: 0.005, length: 0.2, loud: 0.17, out: music, type: 'triangle'}); }
    if (k % 4 === 2) for (const n of chord.slice(1)) pluck(n, wait, 0.16, 0.05, -0.25);
    // quick broken chords in the break and the chorus
    if (rests || chorus) if (k % 2 === 0 || k === 7 || k === 13) pluck(chord[1 + [0, 1, 2, 1, 2, 0, 1, 2][k >> 1]] + 12, wait, 0.22, rests ? 0.075 : 0.035, 0.3);
    for (let i = 0, from = 0; i < melody.length; from += melody[i + 1] * 2, i += 2)
        if (from === k && melody[i]) lead(melody[i], wait, melody[i + 1] * 2 * STEP, 0.075);
}
// ---- music of the podium: a fanfare, then a march. Four bars in, the winner steps up on the third ----
const PROUD = 60 / 126 / 4;            // s, a sixteenth: a bar takes 1.9 s
// each bar: chord, then note, length in sixteenths
const FANFARE = [['D', 69, 3, 69, 1, 69, 4, 74, 8], ['G', 74, 3, 74, 1, 74, 4, 79, 8], ['D', 81, 6, 79, 2, 78, 4, 81, 4], ['A', 76, 3, 76, 1, 81, 12]];
const MARCH = [['D', 78, 4, 76, 2, 78, 2, 81, 8], ['G', 83, 6, 81, 2, 79, 8], ['A', 81, 4, 79, 2, 81, 2, 76, 8], ['D', 78, 6, 76, 2, 74, 8],
    ['Bm', 78, 4, 79, 2, 81, 2, 83, 8], ['G', 86, 6, 83, 2, 79, 4, 83, 4], ['A', 81, 3, 81, 1, 81, 4, 85, 8], ['D', 86, 12, 0, 4]];
function brass(n, wait, length, loud, pan = 0, out = hall) {
    const at = ctx.currentTime + wait, b = ctx.createBiquadFilter(), g = ctx.createGain(), f = pitch(n);
    b.type = 'lowpass'; b.Q.value = 0.8; b.frequency.setValueAtTime(f * 1.2, at); b.frequency.linearRampToValueAtTime(Math.min(9000, f * 6), at + 0.05); b.frequency.setTargetAtTime(f * 3.2, at + 0.06, 0.12);
    loud *= 1.7;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + 0.025); g.gain.setTargetAtTime(loud * 0.7, at + 0.05, 0.1); g.gain.setTargetAtTime(0, at + length * 0.88, 0.035);
    b.connect(g); g.connect(panned(pan, out));
    for (const k of [0.997, 1.003]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * k; o.connect(b); o.start(at); o.stop(at + length + 0.3); }
}
const drum = (wait, f, loud) => { tone({f: f * 1.25, to: f, wait, attack: 0.003, length: 0.45, loud, out: hall}); hiss({f: 220, wait, attack: 0.002, length: 0.07, loud: loud * 0.4, out: music}); };
const snare = (wait, loud) => hiss({f: 2300, q: 0.6, wait, attack: 0.002, length: 0.09, loud, out: music});
// ---- music of the slow motion: a drone, a heart and strings that climb to the line, one blow, and then silence ----
let film = null;                 // its own gain, so it can stop at once
function stopDrama() {
    if (!film) return;
    film.gain.setTargetAtTime(0, ctx.currentTime, 0.12); const old = film; film = null; setTimeout(() => old.disconnect(), 1500);
}
function drama({shots, line, second, end}, skip) {
    if (!ready()) return;
    stopDrama();
    const out = film = gainNode(0.8, hall), low = (n, wait, length, loud) => brass(n, wait, length, loud, 0, out), from = 0.08 - skip;
    const boom = (wait, loud) => { tone({f: 95, to: 32, wait, attack: 0.004, length: 1.5, loud, out, glide: 0.5}); hiss({f: 160, kind: 'lowpass', wait, attack: 0.003, length: 0.5, loud: loud * 0.8, out}); };
    if (!skip) {
        // the drone, and a big low chord at every cut
        for (const [n, loud] of [[26, 0.3], [38, 0.16], [45, 0.07]]) tone({f: pitch(n), wait: from, attack: 1.2, length: line + 1.5, loud, type: n > 26 ? 'triangle' : 'sine', out});
        const chords = [[26, 33, 38, 41], [22, 34, 38, 46], [31, 34, 43, 46], [33, 40, 45, 49]];
        shots.slice(0, 4).forEach((s, i) => { boom(from + s.at, 0.5 + 0.08 * i); chords[i].forEach((n, j) => low(n, from + s.at, 1.5, 0.075 - j * 0.01)); });
        // the heart: slow, then faster
        for (let t = 1; t < line - 0.3;) { const fast = t / line; tone({f: 62, to: 40, wait: from + t, length: 0.16, loud: 0.5, out}); tone({f: 55, to: 36, wait: from + t + 0.17, length: 0.18, loud: 0.34, out}); t += 1.05 - 0.55 * fast; }
        // short strings, higher after every cut and louder all the way
        const steps = [[62, 65, 69, 65], [62, 65, 70, 65], [67, 70, 74, 70], [69, 73, 76, 73]];
        for (let i = 0, t = 0.6; t < line - 0.12; i++, t += 0.135) {
            const part = shots.slice(0, 4).filter(s => t >= s.at).length - 1, k = t / line, n = steps[part][i % 4] + (part === 3 && t > shots[3].at + shots[3].long / 2 ? 12 : 0);
            for (const [m, l] of [[n, 1], [n - 12, 0.8]]) tone({f: pitch(m), wait: from + t, attack: 0.008, length: 0.14, loud: (0.03 + 0.07 * k * k) * l * (i % 4 ? 0.75 : 1.15), type: 'sawtooth', pan: i % 2 ? 0.3 : -0.3, out});
        }
        // the air is sucked away before the line
        hiss({f: 350, to: 7000, q: 1.4, wait: from + line - 2.6, attack: 2.45, length: 2.6, loud: 0.3, out});
        boom(from + line, 1.1); hiss({f: 5000, kind: 'highpass', wait: from + line, attack: 0.002, length: 2.6, loud: 0.26, out});
        [26, 38, 45, 50].forEach(n => low(n, from + line, 2.2, 0.09));
        boom(from + second, 0.6);
    }
    // the answer: the light comes in, in major
    const at = Math.max(0, from + second + 0.35), long = end - second - 0.4;
    [38, 45, 50, 54, 57, 62].forEach((n, j) => { low(n, at + j * 0.05, long, 0.06); tone({f: pitch(n + 12), wait: at, attack: 0.6, length: long, loud: 0.03, out}); });
    hiss({f: 1000, to: 1400, q: 1, wait: Math.max(0, from + line + 0.1), attack: 0.5, length: 3.4, loud: 0.2});         // the crowd
}
const honour = {step: 0, at: 0, time: 0, on: false};
function proudStep(step, wait) {
    const bar = Math.floor(step / 16), k = step % 16, march = bar >= FANFARE.length, [name, ...tune] = march ? MARCH[(bar - FANFARE.length) % MARCH.length] : FANFARE[bar];
    const chord = CHORDS[name], again = march && Math.floor((bar - FANFARE.length) / MARCH.length) % 2 === 1;
    for (let i = 0, from = 0; i < tune.length; from += tune[i + 1], i += 2) if (from === k && tune[i]) {
        const n = tune[i], long = tune[i + 1] * PROUD;
        brass(n, wait, long, 0.085, 0.12);
        // the second and third trumpet, on the notes of the chord below
        const under = [chord[1], chord[2], chord[3]].flatMap(c => [c, c + 12, c + 24]).filter(c => c < n - 2).sort((a, b) => b - a);
        brass(under[0], wait, long, 0.05, -0.25); if (long > 0.4 || !march) brass(under[1], wait, long, 0.04, 0.35);
        if (again) lead(n + 12, wait, long, 0.02);
    }
    // low brass and kettledrums
    if (march ? k % 8 === 0 : k === 0 || k === 8) { const low = chord[0] + (chord[0] < 34 ? 12 : 0) + (march && k === 8 ? 7 : 0); brass(low, wait, PROUD * 5, 0.09); drum(wait, pitch(chord[0] + (chord[0] < 36 ? 12 : 0)), k ? 0.3 : 0.45); }
    if (march) { if (k % 8 === 4) snare(wait, 0.13); if (k === 14 || k === 15 || k === 10) snare(wait, 0.06); }
    else if (bar === 1 && k > 7 || bar === 3 && k > 3) snare(wait, 0.03 + 0.008 * k);         // a roll towards the winner, and towards the march
    if (k === 0 && (bar === 2 || bar === 4 || march && (bar - 4) % 8 === 0)) hiss({f: 6500, kind: 'highpass', wait, attack: 0.003, length: 1.6, loud: 0.13, out: hall});
}
function celebrate(dt, state) {
    if (!honour.on) Object.assign(honour, {on: true, step: 0, at: ctx.currentTime + 0.1, time: 0});
    const before = honour.time; honour.time += dt;
    // the crowd greets number three, two and one
    for (const [at, loud] of [[0.4, 0.45], [2.1, 0.6], [4, 1.1]]) if (state === 'podium' && before < at && honour.time >= at) cheer(loud);
    if (!on.music) { honour.at = ctx.currentTime + 0.05; return; }
    if (honour.at < ctx.currentTime - 0.3) honour.at = ctx.currentTime + 0.05;
    while (honour.at < ctx.currentTime + 0.2) { proudStep(honour.step++, Math.max(0, honour.at - ctx.currentTime)); honour.at += PROUD; }
}

// called every frame; plans a little ahead, because frames don't come exactly on time
function play() {
    if (!on.music) return;
    const now = ctx.currentTime;
    if (band.at < now - 0.2) band.at = now + 0.06;           // was off or away for a while
    while (band.at < now + 0.2) { sixteenth(band.step++, Math.max(0, band.at - now)); band.at += STEP; }
}

// ---- the race, frame by frame ----
const heard = new WeakMap();
let was = {}, bubbles = 0, next = {bell: 12, snap: 0}, lastLegs = 0, over = 0;
const quiet = () => { for (const k in loops) loops[k].set(0, k === 'launch' ? 48 : 0, 0.1); };
function rower(b, me, loud, pan) {
    const s = b.s, old = heard.get(b) || {};
    if (old.s !== s) { heard.set(b, {s, phase: s.phase, done: s.finishTime !== null}); return; }
    if (old.phase !== s.phase) {
        if (s.phase === 'drive') catchSound(s.stroke, loud, pan);
        else if (s.phase === 'crab') {
            crabSound(loud, pan);
            // an animal, and not tired arms: it bites
            if (s.animals.some(a => a.hit && a.by === s.lane && Math.abs(a.x - s.bladeAt) < 2.5)) for (const wait of [0.05, 0.3, 0.42]) snap(0.55 * loud, pan, wait);
        }
        else if (s.phase === 'recovery' && old.phase === 'drive' && s.strokes.length) releaseSound(s.strokes[s.strokes.length - 1], loud, pan);
        else if (s.phase === 'recovery' && old.phase === 'crab') hiss({f: 1500, q: 5, attack: 0.001, length: 0.05, loud: 0.5 * loud, pan});
        if (me) {
            if (s.phase === 'drive' || s.phase === 'recovery') breath(1 - s.freshness, s.phase === 'recovery');
        }
        old.phase = s.phase;
    }
    if (s.finishTime !== null && !old.done) { old.done = true; if (!Lesson.on) horn(me ? 0.3 : 0.13, pan, me ? 0.7 : 0.4); }
}
const audible = new Set(['start', 'recall', 'race', 'finish', 'result']);
function update(dt, {state, boats, player, distance, view, weather, launch, called, gull, split}) {
    view.shouts = coaching(state, boats, player);
    if (!ready()) { was = {state, called, ten: false, tens: player.s.tens, split}; return; }
    const s = player.s, proud = state === 'podium' || state === 'result' && honour.on, racing = audible.has(state) && !proud, changed = was.state !== state;
    if (racing) {
        // your boat. The hull is all the time, the push only while the blades are in
        const fast = clamp(s.speed / 6, 0, 1.3), driving = s.phase === 'drive' ? s.stroke.depth * clamp(s.load, 0, 2.2) : 0;
        // after the line it all dies away
        over = s.finishTime !== null ? over + dt : 0;
        const calm = Math.exp(-over / 2.5);
        // on the waves of the launch the water rushes along
        const surf = s.surfing * clamp(s.speed / 3, 0, 1);
        loops.hull.set((0.035 * fast * fast + 0.09 * surf) * calm, 260 + 520 * fast + 200 * s.rise + 350 * surf, 0.1);
        if (surf > 0.4 && !was.surf) hiss({f: 500, to: 2200, q: 0.7, attack: 0.25, length: 0.9, loud: 0.3});
        loops.push.set(0.24 * driving * (0.4 + 0.6 * fast), 220 + 420 * driving);
        // the seat rolls while the legs move, higher as you come forward, and stops at the front
        const rolls = dt > 0 && s.phase !== 'drive' ? clamp((lastLegs - s.legs) / dt / 1.6, 0, 1.4) : 0;
        lastLegs = s.legs;
        loops.seat.set(0.32 * rolls, 230 + 420 * (1 - s.legs), 0.02);
        const drags = s.phase === 'drive' && s.stroke.dragged > 0.06 ? 1 : s.phase === 'recovery' && s.wash && s.wash.until > 0.16 ? 0.5 : 0;
        loops.drag.set(0.2 * drags * fast, rnd(450, 950), 0.03);
        loops.skim.set(s.phase === 'drive' && s.stroke.lost > 0.03 && s.phaseTime < 0.08 + s.stroke.lost * 1.3 ? 0.2 : 0, 2500, 0.02);
        if ((bubbles -= dt * (1 + 13 * fast * (0.5 + 0.5 * s.flow))) < 0) { bubbles = rnd(0.4, 1.6); bubble(rnd(0.006, 0.022) * (0.3 + fast) * calm, rnd(-0.4, 0.4)); }
        // the others: left and right as on the screen, softer when they are further away
        for (const b of boats) {
            const ahead = b.s.distance - s.distance, across = (b.lane - player.lane) * Course.LANE;
            rower(b, b === player, b === player ? 1 : 0.42 / (1 + (ahead * ahead + across * across) / 160), b === player ? 0 : ahead / 18);
        }
        const near = Math.hypot(launch.x - s.distance, launch.y - (player.lane + 0.5) * Course.LANE);
        loops.launch.set(0.022 / (1 + near * near / 220) * (0.4 + launch.speed / 8), 40 + 5 * launch.speed);
        const gust = weather.speed * (0.75 + 0.7 * weather.gust(s.distance, s.time));
        loops.wind.set(0.1 * Math.pow(clamp(gust / 8, 0, 1.4), 1.6), 280 + 45 * gust, 0.4);
        // the crowd: from 130 m before the finish, and after it
        const close = Lesson.on ? 0.8 * smooth((50 - s.distance) / 45) : smooth(1 - (distance - s.distance - 10) / 120);     // on the raft of the club they talk and laugh
        loops.crowd.set(0.05 * close * rnd(0.7, 1.3) * calm, rnd(900, 1150), 0.25);
        if (state === 'race' || state === 'finish') {
            for (const d of view.ducks || []) if (d.fly && !d.heard) { d.heard = true; if (d.fly < 1) quack(clamp((d.x - s.distance) / 18, -1, 1), 0.28); }
            // your blade is about to land on a crab: the claws go as long as the red ring is there
            next.snap -= dt;
            const crab = s.finishTime === null && s.animals.find(a => !a.hit && a.x - s.distance < 26 && s.willHit(a));
            if (crab && next.snap < 0) { next.snap = 0.26; snap(0.2, crab.line > s.lane ? 0.35 : -0.35); }
            if ((next.bell -= dt) < 0) { next.bell = rnd(14, 32); bicycle(rnd(-0.5, 0.2)); }
        }
        // the white bird
        if (gull) {
            const hunts = state === 'race' && s.finishTime === null ? gull.to : null, mine = hunts === player, pan = hunts ? (hunts.s.distance - s.distance) / 18 : 0;
            if (hunts && was.hunts !== hunts) mew(mine ? 0.3 : 0.1, pan);
            if (hunts && gull.dropped && !was.dropped) splash(mine ? 0.75 : 0.15, pan);
            was.hunts = hunts; was.dropped = gull.dropped;
        }
        // the umpire, and signals
        if (called !== was.called && called === 'Attention') shout(VOICE.attention, 0.55);
        if (state === 'race' && was.state === 'start') { beep(880, 0.55, 0.13); shout(VOICE.go, 0.5); }
        if (state === 'recall' && called && !was.called) for (let i = 0; i < 6; i++) bell(0.16, i * 0.22);
        if (s.tenReady && !was.ten) chime([74, 78, 81]);
        if (split && !was.split) chime([69, 74], 0.09, 0.14);
        if (state === 'finish' && was.state === 'race') cheer(0.8);
    } else if (changed) quiet();
    // music: every race starts the track from the beginning; only a false start lets it run on
    loadTrack(); loadCoach();
    const song = racing && Lesson.on;            // the lesson has the song of the menu
    if (racing && !song) {
        if (state === 'start' && changed && was.state !== 'recall') stopTrack(0.15);
        startTrack();
    } else stopTrack(0.8);
    if (state !== 'replay') stopDrama();
    if (proud) celebrate(dt, state); else honour.on = false;
    if (!proud && state !== 'replay' && (!racing || song || track === 'failed')) play();
    else band.step = 0;
    was = {state, called, hunts: was.hunts, dropped: was.dropped, ten: s.tenReady, tens: s.tens, split, s, surf: racing && s.surfing > (was.surf ? 0.1 : 0.4)};
}

// ---- the buttons ----
function show() {
    for (const b of document.querySelectorAll('[data-audio]')) {
        const k = b.dataset.audio;
        b.setAttribute('aria-pressed', on[k]);
        b.setAttribute('aria-label', `${k === 'sound' ? 'Sound' : 'Music'} ${on[k] ? 'on' : 'off'}`);
        const words = b.querySelector('span'); if (words) words.textContent = `${k === 'sound' ? 'Sound' : 'Music'}: ${on[k] ? 'on' : 'off'}`;
    }
}
function toggle(k) {
    on[k] = !on[k];
    try { localStorage.setItem(KEY, JSON.stringify(on)); } catch (e) { /* only for this visit */ }
    wake();
    if (ctx) (k === 'sound' ? sfx : music).gain.setTargetAtTime(on[k] ? LOUD[k] : 0, ctx.currentTime, 0.03);
    show();
}
document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.audio) { toggle(b.dataset.audio); b.blur(); }        // or space would press it again
    click(b.classList.contains('go') || b.classList.contains('mode'));
});
show();
const api = window.Sound = {coachSays, drama, coach, others, update, toggle, on, get ctx() { return ctx; }, out: null};
}
