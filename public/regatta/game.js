// The race: input, computer crews, start, result and the panel under the course.
{
const {P, Sculler, Crew, PARTS, clamp} = Rowing, C = RegattaColors;
const $ = id => document.getElementById(id);
const FULL_STROKE = P.FORCE * P.LENGTH;   // J, a whole stroke at power 1
const STEP = 1 / 120, PLAYER_LANE = 3;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// plan: how each rower divides the race, as [part of the race, stroke rate, focus: z legs, x back, c arms]
const RIVALS = [
    {name: 'Vos', openingFocus: ['z', 'zx', 'zxc'], plan: [[0, 39, 'zxc'], [0.17, 34, ''], [0.85, 36, 'c']], color: '#e2412f', shade: '#a82a1c', blade: '#ffffff', suit: '#8f1f1f', trim: '#ffffff', hair: '#3a2418', skin: '#c98a5e'},   // flies and tries to hold on
    {name: 'Lindqvist', plan: [[0, 36, 'c'], [0.08, 35, ''], [0.88, 36, 'c']], color: '#ffffff', shade: '#b9c9ce', blade: '#2b5fa8', suit: '#1f4a86', trim: '#ffd21f', hair: '#e8c66a', skin: '#8a5a3c'},            // even all the way
    {name: 'Okafor', plan: [[0, 36, 'x'], [0.06, 34, ''], [0.8, 38, 'zxc']], color: '#2fa36b', shade: '#1f7049', blade: '#ffffff', suit: '#14573a', trim: '#ffffff', hair: '#1b1512', skin: '#e8b48c'},   // waits for the sprint
    {name: 'Moreau', plan: [[0, 36, 'xc'], [0.1, 34, 'z'], [0.87, 36, 'xc']], color: '#2b5fa8', shade: '#1b3f73', blade: '#e2412f', suit: '#e8eef0', trim: '#e2412f', hair: '#4a2c1a', skin: '#6e4530'},  // the textbook
    {name: 'Tanaka', plan: [[0, 37, 'xc'], [0.08, 35, ''], [0.45, 36, 'xc'], [0.53, 34, ''], [0.9, 37, 'zxc']], color: '#f08a3c', shade: '#b05c1c', blade: '#12303a', suit: '#12303a', trim: '#f08a3c', hair: '#15110f', skin: '#d9a077'} // attacks halfway
];
const LEVELS = {club: [0.055, 0.1], national: [0.03, 0.06], world: [0.008, 0.032]};

const view = new RegattaView($('course'));
let distance = 500, level = 'club', state = 'menu', boats = [], player = null;
let clock = 0, startIn = 0, stateTime = 0, last = null, left = 0, held = false, shown = 0;
let career = null;                     // a race from the career: see race() at the end
let falseStarts = 0, stoppedAt = 0;   // one false start is a warning, two is out
const AGAIN = matchMedia('(pointer: coarse)').matches ? 'Race again' : 'Press space to race again';
const PERFECT = 0.92;                 // lift you only reach with Z, X and C well timed
const REACTION = 0.5, STOPPED = 3;    // s after a false start

// two ways to add power: one Push button for the part that is working, or Z, X and C for each part
let controls = 'push';
try { if (localStorage.getItem('rowflow-controls') === 'keys') controls = 'keys'; } catch (e) { /* no storage: push */ }
const crabPrompt = () => controls === 'push' ? 'Crab! Tap Push fast' : 'Crab! Hit Z X C fast';
function setControls(next) {
    pushers.clear(); player.s.unpush();
    controls = next; player.prompt = crabPrompt();
    try { localStorage.setItem('rowflow-controls', next); } catch (e) { /* only for this visit */ }
    markChoices();
}

function newRace() {
    if (career) return careerBoats();
    const errors = LEVELS[level], order = RIVALS.map((_, i) => i).sort(() => Math.random() - 0.5);
    boats = [];
    for (let lane = 0; lane < 6; lane++) {
        const s = new Sculler(distance);
        if (lane === PLAYER_LANE) {
            player = {s, lane, name: 'You', prompt: crabPrompt(), color: C.yellow, shade: '#c99a00', blade: C.yellow, suit: '#12303a', trim: C.yellow,
                hair: '#5a3a22', skin: C.skin[0]};
            boats.push(player);
        } else {
            const i = order.pop(), error = errors[0] + (errors[1] - errors[0]) * Math.random();
            boats.push({...RIVALS[i], s, lane, crew: new Crew(s, {error, plan: RIVALS[i].plan, openingFocus: RIVALS[i].openingFocus})});
        }
    }
    fresh();
}
function fresh() {
    view.camera = null; view.puddles = []; view.particles = [];
    clock = 0; left = 0; falseStarts = 0;
}
const careerSculler = () => new Sculler(career.distance, Math.random, career.params, career.start);
function careerBoats() {
    distance = career.distance;
    player = {prompt: crabPrompt(), ...career.look, s: careerSculler(), lane: PLAYER_LANE};
    boats = [player];
    const lanes = [0, 1, 2, 4, 5].sort(() => Math.random() - 0.5);
    for (const r of career.rivals) {
        const s = new Sculler(distance, Math.random, r.params);
        boats.push({...r, s, lane: lanes.pop(), crew: new Crew(s, {error: r.error, plan: r.plan, openingFocus: r.openingFocus})});
    }
    boats.sort((a, b) => a.lane - b.lane);
    fresh();
}

function go(next, again = false) {
    state = next; stateTime = 0;
    document.body.dataset.state = next;
    if (next === 'start') { if (!again) newRace(); startIn = 2.6 + Math.random() * 1.2; }  // the real start is unpredictable too
    if (next === 'result') showResult();
}

// words about each stroke; off by default, because the water already shows it
let tips = false;
try { tips = localStorage.getItem('rowflow-tips') === 'on'; } catch (e) { /* no storage: stays off */ }
function say(words) { if (state === 'recall' || !tips) return; player.call = words; player.callAge = 0; }

function press() {
    if (held || state === 'shed') return;
    held = true;
    if (state === 'menu') return go('start');
    if (state === 'result') { if (stateTime > 1.5) next(); return; }
    if (state === 'start') return falseStart();
    if (player.s.finishTime !== null || (state === 'recall' && stateTime > STOPPED)) return;
    if (player.s.phase === 'crab') return void player.s.focus('legs');
    const first = player.s.phase === 'ready';
    player.s.pushing = pushers.size > 0;      // Push was already down
    if (!player.s.takeCatch()) return;
    if (first) return;
    const e = player.s.stroke.catchError;
    if (player.s.stroke.catchScore > 0.93 && e < -0.08) say('Short stroke');
    else say(player.s.stroke.catchScore > 0.93 ? 'Clean catch' : e < 0 ? 'Early catch' : 'Late catch');
}
function falseStart() {
    falseStarts++;
    $('call').textContent = '';
    player.s.takeCatch();      // you really go; the referee needs a moment to react
    go('recall');
}

// your boat runs until the referee has stopped you, then it is brought back to the line
function recall(dt) {
    const out = falseStarts > 1;
    if (stateTime > REACTION) {
        $('call').textContent = out ? 'Second false start' : 'False start. One more and you are out';
    }
    if (stateTime < STOPPED) {
        left += Math.min(dt, 0.1);
        while (left >= STEP) { left -= STEP; player.s.step(STEP); }
        stoppedAt = player.s.distance;
        return;
    }
    if (out) return go('result');
    const back = (stateTime - STOPPED) / 1.2;
    player.s.distance = stoppedAt * (1 - Rowing.smooth(back));
    if (back >= 1) {
        player.s = career ? careerSculler() : new Sculler(distance);
        go('start', true);     // same lanes, and the warning stays
    }
}
// hold Z, X, C: the focus on legs, back or arms, until you let go together with the blades
const NAMES = {legs: 'Legs', back: 'Back', arms: 'Arms'};
function focus(part) {
    if (state !== 'race' && !(state === 'recall' && stateTime < STOPPED)) return;
    const s = player.s, stuck = s.phase === 'crab', score = s.focus(part);
    if (score === null || stuck) return;
    if (part === 'legs' && s.stroke.depth < 0.6) say('Pushed too early');
    else say(NAMES[part] + (score > 0.8 ? '' : ' too early'));
}
// Push: everything that holds it down right now (keys, a thumb, the right mouse button)
const pushers = new Set();
function pushDown(by) {
    pushers.add(by);
    document.body.classList.add('pushing');
    if (state !== 'race' && !(state === 'recall' && stateTime < STOPPED)) return;
    const s = player.s;
    if (s.phase === 'drive' && !s.stroke.first && s.phaseTime < P.BURY * 0.6) say('Pushed too early');
    s.push();
}
function pushUp(by) {
    if (!pushers.delete(by) || pushers.size) return;
    document.body.classList.remove('pushing');
    player.s.unpush();
}
function lift() {
    held = false;
    if (state !== 'race' && state !== 'result' && state !== 'recall') return;
    if (!player.s.release()) return;
    const s = player.s.strokes[player.s.strokes.length - 1];
    say(s.releaseScore > 0.93 && s.rise > PERFECT ? 'Perfect stroke' : s.releaseScore > 0.93 ? 'Clean release' : s.releaseError < 0 ? 'Released early' : 'Released late');
}

const FOCUS_KEYS = {KeyZ: 'legs', KeyX: 'back', KeyC: 'arms'};
addEventListener('keydown', e => {
    if (state === 'shed') return;       // shed.js has its own keys
    if (e.code === 'Escape') { if (career) leave(); else if (state === 'menu') toShed(); else toMenu(); return; }
    if (controls === 'push' && /^Key[A-Z]$/.test(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) { if (!e.repeat) pushDown(e.code); return; }
    if (controls === 'keys' && FOCUS_KEYS[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey) { if (!e.repeat) focus(FOCUS_KEYS[e.code]); return; }
    if (e.code !== 'Space') return;
    e.preventDefault();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (!e.repeat) press();
});
addEventListener('keyup', e => {
    pushUp(e.code);
    if (state === 'shed') { held = false; return; }
    if (FOCUS_KEYS[e.code]) player.s.unfocus(FOCUS_KEYS[e.code]);
    if (e.code === 'Space') { e.preventDefault(); lift(); }
});
// on a phone: hold one thumb on the course, slide the other over the three buttons and lift it at the release
let thumb = null;
$('course').addEventListener('pointerdown', e => {
    e.preventDefault();
    // left half catches, right half pushes; with a mouse the right button pushes
    const rowing = state === 'start' || state === 'race' || state === 'recall';
    if (controls === 'push' && rowing && (e.pointerType === 'mouse' ? e.button === 2 : e.clientX > innerWidth / 2)) return pushDown(e.pointerId);
    if (thumb !== null) return;
    thumb = e.pointerId;
    press();
});
for (const type of ['pointerup', 'pointercancel']) {
    addEventListener(type, e => { pushUp(e.pointerId); if (e.pointerId === thumb) { thumb = null; lift(); } });
}
let slider = null;
const touched = new Set();
function slide(e) {
    const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-focus]');
    if (!b || touched.has(b)) return;
    touched.add(b);
    b.classList.add('on');
    focus(b.dataset.focus);
}
document.querySelector('.focus').addEventListener('pointerdown', e => {
    e.preventDefault();
    if (slider !== null) return;
    slider = e.pointerId;
    slide(e);
});
addEventListener('pointermove', e => { if (e.pointerId === slider) slide(e); });
for (const type of ['pointerup', 'pointercancel']) {
    addEventListener(type, e => {
        if (e.pointerId !== slider) return;
        slider = null;
        for (const b of touched) { b.classList.remove('on'); player.s.unfocus(b.dataset.focus); }
        touched.clear();
    });
}
addEventListener('blur', () => { pushers.clear(); document.body.classList.remove('pushing'); player.s.unpush(); for (const part of PARTS) player.s.unfocus(part); lift(); });
$('course').addEventListener('contextmenu', e => e.preventDefault());

// also inside the shed's explanation, which is drawn later
document.addEventListener('click', e => {
    const b = e.target.closest('[data-controls-choice]');
    if (b) setControls(b.dataset.controlsChoice);
});
for (const button of document.querySelectorAll('[data-distance],[data-level]')) {
    button.addEventListener('click', () => {
        if (button.dataset.distance) distance = Number(button.dataset.distance);
        if (button.dataset.level) level = button.dataset.level;
        markChoices(); newRace();
    });
}
$('tips').addEventListener('click', () => {
    tips = !tips;
    try { localStorage.setItem('rowflow-tips', tips ? 'on' : 'off'); } catch (e) { /* only for this visit */ }
    markChoices();
});
function markChoices() {
    document.body.dataset.controls = controls;
    for (const b of document.querySelectorAll('[data-controls-choice]')) b.setAttribute('aria-pressed', b.dataset.controlsChoice === controls);
    $('tips').setAttribute('aria-pressed', tips);
    $('tips').textContent = 'Stroke tips: ' + (tips ? 'on' : 'off');
    for (const b of document.querySelectorAll('[data-distance]')) b.setAttribute('aria-pressed', Number(b.dataset.distance) === distance);
    for (const b of document.querySelectorAll('[data-level]')) b.setAttribute('aria-pressed', b.dataset.level === level);
}
$('row').addEventListener('click', () => go('start'));
$('again').addEventListener('click', next);
$('home').addEventListener('click', toShed);
function next() { if (career) leave(); else go('start'); }
function toMenu() { newRace(); $('call').textContent = ''; go('menu'); }
$('change').addEventListener('click', toMenu);
$('menu').addEventListener('click', () => career ? leave() : toMenu());
// back to the shed; a race that was not finished can still be rowed
function leave() {
    const done = career.onLeave;
    career = null; distance = 500; held = false;
    $('call').textContent = ''; $('again').textContent = AGAIN;
    markChoices(); newRace(); go('shed');
    done();
}
function toShed() { go('shed'); if (window.regatta.onShed) window.regatta.onShed(); }

function time(t) {
    t = Math.round(t * 10) / 10;   // before splitting, or 59.96 becomes 0:60.0
    const m = Math.floor(t / 60), s = (t - m * 60).toFixed(1).padStart(4, '0');
    return m + ':' + s;
}
const ranking = () => boats.slice().sort((a, b) =>
    (a.s.finishTime ?? Infinity) - (b.s.finishTime ?? Infinity) || b.s.distance - a.s.distance);

function panel() {
    const s = player.s, strokes = s.strokes, stroke = strokes[strokes.length - 1];
    $('time').textContent = time(s.finishTime ?? clock);
    $('place').textContent = state === 'race' && clock > 2 ? (ranking().indexOf(player) + 1) + ' of ' + boats.length : '–';
    $('rate').textContent = s.rate ? Math.round(s.rate) : '–';
    $('split').textContent = s.speed > 1 ? time(500 / s.speed) : '–';
    $('ratio').textContent = stroke && stroke.ratio ? '1 : ' + stroke.ratio.toFixed(1) : '–';
    for (const part of PARTS) {
        const fresh = s.fresh(part);
        $(part).style.width = (fresh * 100).toFixed(1) + '%';
        $(part).dataset.low = fresh < Rowing.P.TIRED_FROM;
        $(part).dataset.up = fresh < 0.95 && s.trend[part] < -8;
    }
    $('arms').dataset.risk = s.gripRisk > 0;   // C can cause a crab now
    $('lift').style.width = (s.rise * 100).toFixed(1) + '%';
    $('lift').dataset.full = s.rise > PERFECT;
    $('flow').style.width = (s.flow * 100).toFixed(1) + '%';
    $('power').textContent = s.phase === 'ready' ? '–' : Math.round(s.load * 100) + '%';
    for (let lane = 0; lane < 6; lane++) $('dot' + lane).hidden = !boats.some(b => b.lane === lane);
    for (const b of boats) {
        const dot = $('dot' + b.lane);
        dot.style.left = clamp(b.s.distance / distance, 0, 1) * 100 + '%';
        dot.style.background = b.color;
    }
}

function showStandings() {
    if (falseStarts > 1) {
        $('title').textContent = 'Disqualified: two false starts';
        $('standings').textContent = $('report').textContent = '';
        return;
    }
    const order = ranking(), place = order.indexOf(player) + 1;
    if (boats.length === 1) {
        $('title').textContent = 'Test row: ' + time(player.s.finishTime ?? clock);
        $('standings').textContent = '';
        return;
    }
    $('title').textContent = place === 1 ? 'You won the race' :
        `${order[0].name} wins, you finish ${['', '', 'second', 'third', 'fourth', 'fifth', 'last'][place]}`;
    const list = $('standings');
    list.textContent = '';
    for (const b of order) {
        const li = document.createElement('li'), name = document.createElement('span'), t = document.createElement('span');
        name.textContent = b.name;
        t.textContent = b.s.finishTime !== null ? time(b.s.finishTime) : 'still rowing';
        if (b === player) li.className = 'you';
        li.append(name, t); list.append(li);
    }
}

function showResult() {
    const s = player.s;
    showStandings();
    $('note').textContent = '';
    if (career) {
        const order = ranking(), place = order.indexOf(player) + 1;
        // counted right away, so closing the page now doesn't lose the prize
        $('note').textContent = career.onResult({out: falseStarts > 1, place, time: s.finishTime ?? clock, beat: order.slice(place).map(b => b.name)});
        $('again').textContent = 'Back to the shed';
    }
    if (falseStarts > 1) return;
    const strokes = s.strokes.slice(1), n = strokes.length || 1;
    const mean = f => strokes.reduce((sum, x) => sum + f(x), 0) / n;
    const ms = f => { const v = Math.round(mean(f) * 1000); return Math.abs(v) < 5 ? 'on time' : Math.abs(v) + ' ms ' + (v < 0 ? 'early' : 'late'); };
    const half = [strokes.slice(0, n / 2), strokes.slice(n / 2)].map(l => l.reduce((a, x) => a + x.rate, 0) / (l.length || 1));
    // Push: only the start of the push is yours to time; the other parts follow by themselves
    const focused = strokes.flatMap(x => Object.values(x.push ? x.timed : x.pressed).slice(0, x.push ? 1 : 3));
    const letGo = strokes.map(x => x.offError).filter(x => x !== null);
    const rows = [
        ['Clean catches', Math.round(100 * strokes.filter(x => x.catchScore > 0.93).length / n) + '%, on average ' + ms(x => x.catchError)],
        ['Clean releases', Math.round(100 * strokes.filter(x => x.releaseScore > 0.93).length / n) + '%, on average ' + ms(x => x.releaseError)],
        ['Leg drive wasted', Math.round(100 * mean(x => x.lost)) + '%'],
        ['Blades slipping', s.strokes.reduce((a, x) => a + x.torn, 0).toFixed(1) + ' s in the whole race'],
        ['Crabs', String(s.crabs)],
        ['Boat lift', Math.round(100 * mean(x => x.rise)) + '%'],
        ['Perfect strokes', `${strokes.filter(x => x.rise > PERFECT && x.releaseScore > 0.93).length} of ${strokes.length}`],
        ['Stroke length', Math.round(100 * mean(x => x.length)) + '%'],
        ['Power in legs, back, arms', PARTS.map(p => Math.round(100 * mean(x => x.work[p]) / P.WORK[p] / FULL_STROKE) + '%').join(', ')],
        [(controls === 'push' ? 'Push' : 'Focus') + ' on legs, back, arms', PARTS.map(p => Math.round(100 * mean(x => p in x.pressed ? 1 : 0)) + '%').join(', ') + ' of strokes'],
        [(controls === 'push' ? 'Push' : 'Focus') + ' started on time', focused.length ? Math.round(100 * focused.filter(x => x > 0.8).length / focused.length) + '%' : 'not used'],
        [controls === 'push' ? 'Push let go at release' : 'Focus let go', letGo.length ? `${Math.round(100 * letGo.filter(x => Math.abs(x) < 0.06).length / letGo.length)}% on time, ${Math.round(1000 * letGo.reduce((a, x) => a + Math.abs(x), 0) / letGo.length)} ms off` : 'not used'],
        ['Stroke rate', `${Math.round(half[0])} first half, ${Math.round(half[1])} second half`],
        ['Left in legs, back, arms', PARTS.map(p => Math.round(100 * s.fresh(p)) + '%').join(', ')]
    ];
    const report = $('report');
    report.textContent = '';
    for (const [k, v] of rows) {
        const dt = document.createElement('dt'), dd = document.createElement('dd');
        dt.textContent = k; dd.textContent = v; report.append(dt, dd);
    }
}

function update(dt) {
    stateTime += dt;
    if (state === 'start') {
        const t = stateTime;
        $('light').dataset.on = t >= startIn ? 'green' : 'red';
        $('call').textContent = 'Attention';
        if (t >= startIn) {
            $('call').textContent = 'Go!';
            go('race');
        }
        return;
    }
    if (state === 'recall') return recall(dt);
    if ((state !== 'race' && state !== 'result') || falseStarts > 1) return;
    if (state === 'race' && stateTime > 1.2) $('call').textContent = '';
    const now = player.s.phase === 'drive' && player.s.stroke;
    if (now && now.torn > 0.3 && !now.told) { now.told = true; say('Blades slip, too hard'); }
    left += Math.min(dt, 0.1);
    while (left >= STEP) {
        left -= STEP;
        clock += STEP;
        for (const b of boats) {
            // after the line everybody finishes the stroke and lets it run
            if (b.s.finishTime !== null && b.s.phase === 'recovery') { b.s.waiting = 0; b.s.slide = Math.min(b.s.slide, 0.5); }
            if (b.crew) b.crew.step(STEP); else b.s.step(STEP);
        }
    }
    const finished = boats.filter(b => b.s.finishTime !== null).length;
    if (state === 'result' && finished !== shown) showStandings();
    shown = finished;
    const done = player.s.finishTime !== null && clock > player.s.finishTime + 2.5;
    if (state === 'race' && (done || clock > distance)) go('result');   // at 1 m/s you have given up
}

function frame(now) {
    const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.1);
    last = now;
    update(dt);
    const flag = state === 'recall' && stateTime > REACTION ? 'red' :
        state === 'race' && stateTime > 0.25 && stateTime < 3.5 ? 'white' : null;
    if (state === 'shed') { requestAnimationFrame(frame); return; }
    view.draw(boats, player, distance, dt, now / 1000, still, flag);
    panel();
    requestAnimationFrame(frame);
}

for (let lane = 0; lane < 6; lane++) {
    const dot = document.createElement('i'); dot.id = 'dot' + lane; $('strip').append(dot);
}
new ResizeObserver(() => view.resize()).observe($('course'));
$('again').textContent = AGAIN;
view.resize(); markChoices(); newRace(); go('shed');
requestAnimationFrame(frame);
window.regatta = {get player() { return player; }, get boats() { return boats; }, get state() { return state; }, press, lift, RIVALS, time, markChoices, toMenu() { go('menu'); },
    // config: {distance, params, start, look, rivals, onResult(result) -> note, onLeave()}
    race(config) { career = config; go('start'); }};
}
