// The race: input, computer crews, start, result and the panel under the course.
{
const {P, Sculler, Crew, PARTS, clamp} = Rowing, C = RegattaColors;
const $ = id => document.getElementById(id);
const FULL_STROKE = P.FORCE * P.LENGTH;   // J, a whole stroke at power 1
const STEP = 1 / 120, PLAYER_LANE = 3;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// plan: how each rower divides the race, as [part of the race, stroke rate, taps per second]
const RIVALS = [
    {name: 'Vos', openingTempo: [5.5, 6.5, 7], plan: [[0, 42, 6, 8.5], [0.3, 33, 5, 5], [0.8, 36, 5, 6.5]], color: '#e2412f', shade: '#a82a1c', blade: '#ffffff', suit: '#8f1f1f', trim: '#ffffff', hair: '#3a2418'},   // flies and tries to hold on
    {name: 'Lindqvist', plan: [[0, 36, 5, 6], [0.08, 33, 5, 5.2]], color: '#ffffff', shade: '#b9c9ce', blade: '#2b5fa8', suit: '#1f4a86', trim: '#ffd21f', hair: '#e8c66a'},            // even all the way
    {name: 'Okafor', plan: [[0, 38, 5, 6], [0.1, 31, 4.5, 4.5], [0.68, 37, 6, 8.5]], color: '#2fa36b', shade: '#1f7049', blade: '#ffffff', suit: '#14573a', trim: '#ffffff', hair: '#1b1512'},   // waits for the sprint
    {name: 'Moreau', plan: [[0, 39, 5.5, 8.5], [0.17, 32, 5, 4.6], [0.77, 37, 5.5, 8.5]], color: '#2b5fa8', shade: '#1b3f73', blade: '#e2412f', suit: '#e8eef0', trim: '#e2412f', hair: '#4a2c1a'},  // the textbook
    {name: 'Tanaka', plan: [[0, 39, 5.5, 7], [0.12, 32, 5, 4.6], [0.45, 35, 6, 8.5], [0.57, 32, 4.5, 4.5], [0.85, 38, 6, 8.5]], color: '#f08a3c', shade: '#b05c1c', blade: '#12303a', suit: '#12303a', trim: '#f08a3c', hair: '#15110f'} // attacks halfway
];
const LEVELS = {club: [0.055, 0.1], national: [0.03, 0.06], world: [0.008, 0.032]};

const view = new RegattaView($('course'));
let distance = 500, level = 'club', state = 'menu', boats = [], player = null;
let clock = 0, startIn = 0, stateTime = 0, last = null, left = 0, held = false, shown = 0;
let falseStarts = 0, stoppedAt = 0;   // one false start is a warning, two is out
const REACTION = 0.5, STOPPED = 3;    // s after a false start

function newRace() {
    const errors = LEVELS[level], order = RIVALS.map((_, i) => i).sort(() => Math.random() - 0.5);
    boats = [];
    for (let lane = 0; lane < 6; lane++) {
        const s = new Sculler(distance);
        if (lane === PLAYER_LANE) {
            player = {s, lane, name: 'You', prompt: 'Crab! Tap fast', color: C.yellow, shade: '#c99a00', blade: C.yellow, suit: '#12303a', trim: C.yellow,
                hair: '#5a3a22', skin: C.skin[0]};
            boats.push(player);
        } else {
            const i = order.pop(), error = errors[0] + (errors[1] - errors[0]) * Math.random();
            boats.push({...RIVALS[i], s, lane, skin: C.skin[i + 1], crew: new Crew(s, {error, plan: RIVALS[i].plan, openingTempo: RIVALS[i].openingTempo})});
        }
    }
    view.camera = null; view.puddles = []; view.particles = [];
    clock = 0; left = 0; falseStarts = 0;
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
    if (held) return;
    held = true;
    if (state === 'menu') return go('start');
    if (state === 'result') { if (stateTime > 1.5) go('start'); return; }
    if (state === 'start') return say('Blades in');
    if (player.s.finishTime !== null || (state === 'recall' && stateTime > STOPPED)) return;
    const first = player.s.phase === 'ready';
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
    player.s.tap();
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
        player.s = new Sculler(distance);
        go('start', true);     // same lanes, and the warning stays
    }
}
function push() {
    const s = player.s;
    if (state === 'start') return falseStart();
    if (state === 'recall') { if (stateTime < STOPPED) s.tap(); return; }
    if (s.phase === 'crab') return void s.tap();
    if (state === 'race' && s.tap() && s.stroke.taps === 1 && s.stroke.depth < 0.6) say('Pushed too early');
}
function lift() {
    held = false;
    if (state !== 'race' && state !== 'result' && state !== 'recall') return;
    if (!player.s.release()) return;
    const s = player.s.strokes[player.s.strokes.length - 1];
    say(s.releaseScore > 0.93 ? 'Clean release' : s.releaseError < 0 ? 'Released early' : 'Released late');
    if (s.releaseScore > 0.93 && s.trail > 0.03) say('Eased off early');
}

// any other key taps for power
const isTap = e => /^(Key|Digit|Arrow|Enter|Numpad)/.test(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey;
addEventListener('keydown', e => {
    if (e.code === 'Escape') { if (state !== 'menu') toMenu(); return; }
    if (isTap(e) && (held || player.s.phase === 'crab') && state !== 'menu' && state !== 'result') { e.preventDefault(); if (!e.repeat) push(); return; }
    if (e.code !== 'Space') return;
    e.preventDefault();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (!e.repeat) press();
});
addEventListener('keyup', e => { if (e.code === 'Space') { e.preventDefault(); lift(); } });
// on a phone: hold one thumb on the course, tap with the other
let thumb = null;
$('course').addEventListener('pointerdown', e => {
    e.preventDefault();
    if (thumb !== null || player.s.phase === 'crab') return push();
    thumb = e.pointerId;
    press();
});
for (const type of ['pointerup', 'pointercancel']) {
    addEventListener(type, e => { if (e.pointerId === thumb) { thumb = null; lift(); } });
}
addEventListener('blur', lift);
$('course').addEventListener('contextmenu', e => e.preventDefault());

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
    $('tips').setAttribute('aria-pressed', tips);
    $('tips').textContent = 'Stroke tips: ' + (tips ? 'on' : 'off');
    for (const b of document.querySelectorAll('[data-distance]')) b.setAttribute('aria-pressed', Number(b.dataset.distance) === distance);
    for (const b of document.querySelectorAll('[data-level]')) b.setAttribute('aria-pressed', b.dataset.level === level);
}
$('row').addEventListener('click', () => go('start'));
$('again').addEventListener('click', () => go('start'));
function toMenu() { newRace(); $('call').textContent = ''; go('menu'); }
$('change').addEventListener('click', toMenu);
$('menu').addEventListener('click', toMenu);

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
    $('place').textContent = state === 'race' && clock > 2 ? (ranking().indexOf(player) + 1) + ' of 6' : '–';
    $('rate').textContent = s.rate ? Math.round(s.rate) : '–';
    $('split').textContent = s.speed > 1 ? time(500 / s.speed) : '–';
    $('ratio').textContent = stroke && stroke.ratio ? '1 : ' + stroke.ratio.toFixed(1) : '–';
    for (const part of PARTS) {
        const fresh = s.fresh(part);
        $(part).style.width = (fresh * 100).toFixed(1) + '%';
        $(part).dataset.low = fresh < Rowing.P.TIRED_FROM;
        $(part).dataset.up = fresh < 0.95 && s.trend[part] < (part === 'legs' ? -8 : -12);
    }
    $('lift').style.width = (s.rise * 100).toFixed(1) + '%';
    $('flow').style.width = (s.flow * 100).toFixed(1) + '%';
    $('power').textContent = s.phase === 'ready' ? '–' : Math.round(s.push * 100) + '%';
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
    if (falseStarts > 1) return;
    const strokes = s.strokes.slice(1), n = strokes.length || 1;
    const mean = f => strokes.reduce((sum, x) => sum + f(x), 0) / n;
    const ms = f => { const v = Math.round(mean(f) * 1000); return Math.abs(v) < 5 ? 'on time' : Math.abs(v) + ' ms ' + (v < 0 ? 'early' : 'late'); };
    const half = [strokes.slice(0, n / 2), strokes.slice(n / 2)].map(l => l.reduce((a, x) => a + x.rate, 0) / (l.length || 1));
    const rows = [
        ['Clean catches', Math.round(100 * strokes.filter(x => x.catchScore > 0.93).length / n) + '%, on average ' + ms(x => x.catchError)],
        ['Clean releases', Math.round(100 * strokes.filter(x => x.releaseScore > 0.93).length / n) + '%, on average ' + ms(x => x.releaseError)],
        ['First push', strokes.some(x => x.firstTap !== null) ? Math.round(1000 * strokes.reduce((a, x) => a + (x.firstTap ?? 0), 0) / (strokes.filter(x => x.firstTap !== null).length)) + ' ms after the catch, blades are in at ' + Math.round(P.BURY * 1000) : 'none'],
        ['Leg drive wasted', Math.round(100 * mean(x => x.lost)) + '%'],
        ['Blades slipping', s.strokes.reduce((a, x) => a + x.torn, 0).toFixed(1) + ' s in the whole race'],
        ['Crabs', String(s.crabs)],
        ['Boat lift', Math.round(100 * mean(x => x.rise)) + '%'],
        ['Stroke length', Math.round(100 * mean(x => x.length)) + '%'],
        ['Power in legs, back, arms', PARTS.map(p => Math.round(100 * mean(x => x.work[p]) / P.WORK[p] / FULL_STROKE) + '%').join(', ')],
        ['Tapping', mean(x => x.taps) < 0.5 ? 'none' : `${mean(x => x.taps).toFixed(1)} per stroke, ${Math.round(100 * mean(x => x.tapScore))}% even`],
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
        $('call').textContent = !held && t > 0.4 ? 'Hold space' : 'Attention';
        if (t >= startIn) {
            $('call').textContent = 'Go!';
            go('race');
            if (held) player.s.takeCatch();   // the blades were waiting: the first tap moves the boat
        }
        return;
    }
    if (state === 'recall') return recall(dt);
    if ((state !== 'race' && state !== 'result') || falseStarts > 1) return;
    if (state === 'race' && stateTime > 1.2) $('call').textContent = '';
    const now = player.s.phase === 'drive' && player.s.stroke;
    if (now && now.torn > 0.3 && !now.told) { now.told = true; say('Blades slip, push softer'); }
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
    view.draw(boats, player, distance, dt, now / 1000, still, flag);
    panel();
    requestAnimationFrame(frame);
}

for (let lane = 0; lane < 6; lane++) {
    const dot = document.createElement('i'); dot.id = 'dot' + lane; $('strip').append(dot);
}
new ResizeObserver(() => view.resize()).observe($('course'));
view.resize(); markChoices(); newRace(); go('menu');
requestAnimationFrame(frame);
window.regatta = {get player() { return player; }, get boats() { return boats; }, get state() { return state; }, press, lift};
}
