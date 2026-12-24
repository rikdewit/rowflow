// The race: input, computer crews, start, result and the panel under the course.
{
const {P, Sculler, Crew, PARTS, clamp} = Rowing, C = RegattaColors;
const $ = id => document.getElementById(id);
const FULL_STROKE = P.FORCE * P.LENGTH;   // J, a whole stroke at power 1
const STEP = 1 / 120;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// plan: how each rower divides the race, as [part of the race, stroke rate, what to push on: z legs, x back, c arms]
const RIVALS = [
    {name: 'Vos', openingFocus: ['z', 'zx', 'zxc'], plan: [[0, 39, 'zxc'], [0.17, 34, ''], [0.85, 36, 'c']], color: '#e2412f', shade: '#a82a1c', blade: '#ffffff', suit: '#8f1f1f', trim: '#ffffff', hair: '#3a2418', skin: '#c98a5e'},   // flies and tries to hold on
    {name: 'Lindqvist', plan: [[0, 36, 'c'], [0.08, 35, ''], [0.88, 36, 'c']], color: '#ffffff', shade: '#b9c9ce', blade: '#2b5fa8', suit: '#1f4a86', trim: '#ffd21f', hair: '#e8c66a', skin: '#8a5a3c'},            // even all the way
    {name: 'Okafor', plan: [[0, 36, 'x'], [0.06, 34, ''], [0.8, 38, 'zxc']], color: '#2fa36b', shade: '#1f7049', blade: '#ffffff', suit: '#14573a', trim: '#ffffff', hair: '#1b1512', skin: '#e8b48c'},   // waits for the sprint
    {name: 'Moreau', plan: [[0, 36, 'xc'], [0.1, 34, 'z'], [0.87, 36, 'xc']], color: '#2b5fa8', shade: '#1b3f73', blade: '#e2412f', suit: '#e8eef0', trim: '#e2412f', hair: '#4a2c1a', skin: '#6e4530'},  // the textbook
    {name: 'Tanaka', plan: [[0, 37, 'xc'], [0.08, 35, ''], [0.45, 36, 'xc'], [0.53, 34, ''], [0.9, 37, 'zxc']], color: '#f08a3c', shade: '#b05c1c', blade: '#12303a', suit: '#12303a', trim: '#f08a3c', hair: '#15110f', skin: '#d9a077'} // attacks halfway
];
const LEVELS = Course.LEVELS;

const views = {bosbaan: new RegattaView($('course')), henley: new HenleyView($('course'))};
let place = Course.COURSES.bosbaan, view = views.bosbaan, playerLane = 3;
let traffic = [];                      // pleasure boats that cross
let splits = [], callUntil = 0;        // intermediate times
let distance = 500, state = 'home', boats = [], player = null;
let clock = 0, startIn = 0, stateTime = 0, last = null, left = 0, held = false, shown = 0;
let weather = null;                    // wind and waves of this race
let launch = new Course.Launch();
let career = null;                     // a race from story mode: see prepare() at the end
let wild = false, party = null;        // the Wild race: chosen in the main menu; items and mischief of this race (wild.js)
let falseStarts = 0, stoppedAt = 0;   // one false start is a warning, two is out
const AGAIN = matchMedia('(pointer: coarse)').matches ? 'Race again' : 'Press space to race again';

const REACTION = 0.5, STOPPED = 3;    // s after a false start

const CRAB_PROMPT = 'Crab! Tap Push fast';
// what you chose on the race screen
const chosen = Object.fromEntries(Object.entries(Course.CHOICES).map(([k, c]) => [k, c[2]]));
chosen.from = 'any';          // the wind direction: degrees, see course.js
try {
    const old = JSON.parse(localStorage.getItem('rowflow-race')) || {};
    for (const k in Course.CHOICES) if (Object.hasOwn(Course.CHOICES[k][1], old[k])) chosen[k] = old[k];
    if (/^\d{1,3}$/.test(old.from) && old.from < 360) chosen.from = old.from;
} catch (e) { /* no storage: the first answers */ }
// where: story races are on the Bosbaan
function arrive() {
    const key = career ? 'bosbaan' : chosen.course;
    place = Course.COURSES[key];
    if (view !== views[key]) { view = views[key]; view.resize(); }
    // at Henley the draw decides your side of the river
    playerLane = place.lanes === 6 ? 3 : Math.floor(Math.random() * place.lanes);
}
// the test row is always the same, so that you can compare
const today = () => career && career.test ? {...chosen, wind: 'calm', crabs: 'none'} : chosen;

const out = () => falseStarts > 1;      // the first false start is a warning
// a rower on the water of today
let crabs = [];                        // of this race, for all lanes
function onWater(lane, params = P, start = 1) {
    const s = new Sculler(distance, Math.random, params, start);
    s.water = weather; s.lane = lane;
    s.animals = crabs.filter(a => a.line === lane || a.line === lane + 1);
    return s;
}
// after a false start: a fresh body, the same crabs
function again() {
    const old = player.s;
    player.s = career ? careerSculler() : onWater(playerLane);
    player.s.animals = old.animals;
    for (const a of old.animals) { a.hit = false; a.by = null; }
    neighbours();
}

function newRace() {
    arrive();
    if (career) return careerBoats();
    distance = (place.metres[chosen.distance] || Number(chosen.distance)) * Course.SCALE;
    weather = new Course.Conditions(chosen.wind, chosen.from, Math.random, place.lanes);
    crabs = Course.crabs(chosen.crabs, distance, Math.random, place.lanes);
    const {error: errors, skill} = LEVELS[chosen.level], params = skill === null ? P : Setup.build({stats: {legs: skill, back: skill, arms: skill, stamina: skill}});
    const order = RIVALS.map((_, i) => i).sort(() => Math.random() - 0.5);
    boats = [];
    for (let lane = 0; lane < place.lanes; lane++) {
        const s = onWater(lane, lane === playerLane ? P : params);
        if (lane === playerLane) {
            player = {s, lane, name: 'You', prompt: CRAB_PROMPT, color: C.yellow, shade: '#c99a00', blade: C.yellow, suit: '#12303a', trim: C.yellow,
                hair: '#5a3a22', skin: C.skin[0]};
            boats.push(player);
        } else {
            const i = order.pop(), error = errors[0] + (errors[1] - errors[0]) * Math.random();
            boats.push({...RIVALS[i], s, lane, crew: new Crew(s, {error, plan: RIVALS[i].plan, openingFocus: RIVALS[i].openingFocus})});
        }
    }
    fresh();
}
function neighbours() {
    for (const b of boats) b.s.neighbours = boats.filter(o => Math.abs(o.lane - b.lane) === 1).map(o => o.s);
}
function fresh() {
    neighbours();
    view.populate(distance);
    launch = new Course.Launch(place.lanes);
    // a short race has room for one
    traffic = place.openings.slice(0, distance < 600 ? 1 : 2).map(part => new Course.Crossing(part * distance, place.lanes));
    party = wild && !career ? new WildRace.Wild(boats, distance, {lanes: place.lanes, crabs, stands: view.stands(distance)}) : null;
    view.wild = party; showItem();
    splits = []; callUntil = 0; delete document.body.dataset.split;
    view.camera = null; view.puddles = []; view.particles = [];
    clock = 0; left = 0; falseStarts = 0;
}
const careerSculler = () => onWater(playerLane, career.params, career.start);
function careerBoats() {
    distance = career.distance * Course.SCALE;
    weather = new Course.Conditions(today().wind, today().from);
    crabs = Course.crabs(today().crabs, distance);
    player = {prompt: CRAB_PROMPT, ...career.look, s: careerSculler(), lane: playerLane};
    boats = [player];
    const lanes = [0, 1, 2, 4, 5].sort(() => Math.random() - 0.5);
    for (const r of career.rivals(chosen.level)) {
        const lane = lanes.pop(), s = onWater(lane, r.params);
        boats.push({...r, s, lane, crew: new Crew(s, {error: r.error, plan: r.plan, openingFocus: r.openingFocus})});
    }
    boats.sort((a, b) => a.lane - b.lane);
    fresh();
}

function go(next, again = false) {
    state = next; stateTime = 0;
    document.body.dataset.state = next;
    if (next === 'start') { if (!again) newRace(); startIn = (place.stations ? 3.6 : 2.6) + Math.random() * 1.2; }  // the real start is unpredictable too
    if (next === 'finish') settle();
}

function press() {
    if (held || state === 'shed' || state === 'home' || state === 'help') return;
    held = true;
    if (state === 'menu') return go('start');
    if (state === 'result') { if (stateTime > 1.5) next(); return; }
    if (state === 'finish') return;           // you are probably still rowing: only the button opens the report
    if (state === 'start') return falseStart();
    if (player.s.finishTime !== null || (state === 'recall' && stateTime > STOPPED)) return;
    if (player.s.phase === 'crab') { player.s.push(); if (!pushers.size) player.s.unpush(); return; }
    player.s.pushing = pushers.size > 0;      // Push was already down
    player.s.takeCatch();
}
function falseStart() {
    falseStarts++;
    $('call').textContent = '';
    player.s.takeCatch();      // you really go; the referee needs a moment to react
    go('recall');
}

// your boat runs until the referee has stopped you, then it is brought back to the line
function recall(dt) {
    if (stateTime > REACTION) {
        $('call').textContent = out() ? 'Second false start' : 'False start. One more and you are out';
    }
    if (stateTime < STOPPED) {
        left += Math.min(dt, 0.1);
        while (left >= STEP) { left -= STEP; player.s.step(STEP); }
        stoppedAt = player.s.distance;
        return;
    }
    if (out()) { settle(); return go('result'); }       // nothing to see on the water
    const back = (stateTime - STOPPED) / 1.2;
    player.s.distance = stoppedAt * (1 - Rowing.smooth(back));
    if (back >= 1) {
        again();
        go('start', true);     // same lanes, and the warning stays
    }
}
// Push: everything that holds it down right now (keys, a thumb, the right mouse button)
const pushers = new Set();
function pushDown(by) {
    pushers.add(by);
    document.body.classList.add('pushing');
    if (state !== 'race' && !(state === 'recall' && stateTime < STOPPED)) return;
    const s = player.s;
    s.push();
}
function pushUp(by) {
    if (!pushers.delete(by) || pushers.size) return;
    document.body.classList.remove('pushing');
    player.s.unpush();
}
function lift() {
    held = false;
    if (state !== 'race' && state !== 'finish' && state !== 'result' && state !== 'recall') return;
    player.s.release();
}

addEventListener('keydown', e => {
    if (state === 'shed') return;       // shed.js has its own keys
    if (e.code === 'Escape') { e.stopImmediatePropagation(); back(); return; }   // or the shed goes back too
    if (/^Key[A-Z]$/.test(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) { if (!e.repeat) pushDown(e.code); return; }
    if (party && state === 'race' && (e.code === 'Enter' || e.code === 'NumpadEnter')) { e.preventDefault(); if (!e.repeat) useItem(); return; }
    if (state === 'finish' && (e.code === 'Enter' || e.code === 'NumpadEnter')) { e.preventDefault(); if (!e.repeat) go('result'); return; }
    if (e.code !== 'Space') return;
    e.preventDefault();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (!e.repeat) press();
});
addEventListener('keyup', e => {
    pushUp(e.code);
    if (state === 'shed') { held = false; return; }
    if (e.code === 'Space') { e.preventDefault(); lift(); }
});
// pointerdown: your left thumb is usually still on the water
$('item').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); useItem(); });
let thumb = null;
$('course').addEventListener('pointerdown', e => {
    e.preventDefault();
    // left half catches, right half pushes; with a mouse the right button pushes
    const rowing = state === 'start' || state === 'race' || state === 'recall';
    if (rowing && (e.pointerType === 'mouse' ? e.button === 2 : e.clientX > innerWidth / 2)) return pushDown(e.pointerId);
    if (thumb !== null) return;
    thumb = e.pointerId;
    press();
});
for (const type of ['pointerup', 'pointercancel']) {
    addEventListener(type, e => { pushUp(e.pointerId); if (e.pointerId === thumb) { thumb = null; lift(); } });
}
addEventListener('blur', () => { pushers.clear(); document.body.classList.remove('pushing'); player.s.unpush(); lift(); });
$('course').addEventListener('contextmenu', e => e.preventDefault());

for (const [key, [question, answers]] of Object.entries(Course.CHOICES)) {
    const box = document.createElement('div'), title = document.createElement('h2'), row = document.createElement('div');
    box.id = 'choose-' + key; title.textContent = question;
    row.className = 'choice'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', question);
    for (const k of Object.keys(answers)) {
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.choice = key; b.value = k; b.textContent = answers[k].name;
        b.addEventListener('click', () => {
            chosen[key] = k;
            try { localStorage.setItem('rowflow-race', JSON.stringify(chosen)); } catch (e) { /* only for this visit */ }
            markChoices(); newRace();
        });
        row.append(b);
    }
    box.append(title, row); $('choices').append(box);
}
// where the wind comes from: turn it to any direction. The boat in the middle rows to the right, like on the course.
$('choose-wind').after($('choose-from'));
const dial = $('dial');
function aim(degrees) { chosen.from = String((Math.round(degrees) % 360 + 360) % 360); showDial(); }
function aimed() {
    try { localStorage.setItem('rowflow-race', JSON.stringify(chosen)); } catch (e) { /* only for this visit */ }
    newRace();
}
function aimAt(e) {
    const box = dial.getBoundingClientRect(), x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height / 2;
    aim(Math.atan2(y, -x) * 180 / Math.PI);
}
dial.addEventListener('pointerdown', e => { e.preventDefault(); dial.setPointerCapture(e.pointerId); dial.focus(); aimAt(e); });
dial.addEventListener('pointermove', e => { if (dial.hasPointerCapture(e.pointerId)) aimAt(e); });
dial.addEventListener('lostpointercapture', aimed);
dial.addEventListener('keydown', e => {
    const turn = {ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5}[e.key];
    if (!turn) return;
    e.preventDefault(); aim((chosen.from === 'any' ? 0 : Number(chosen.from)) + turn); aimed();
});
$('any-wind').addEventListener('click', () => { chosen.from = 'any'; showDial(); aimed(); });
function showDial() {
    const any = chosen.from === 'any', a = Number(chosen.from) * Math.PI / 180, range = Course.WIND[chosen.wind].speed, speed = (range[0] + range[1]) / 2;
    const head = -speed * Math.cos(a), cross = Math.abs(speed * Math.sin(a));
    $('any-wind').setAttribute('aria-pressed', any);
    $('dial-wind').setAttribute('visibility', any ? 'hidden' : 'visible');
    if (!any) $('dial-wind').setAttribute('transform', `rotate(${-chosen.from})`);
    dial.setAttribute('aria-valuenow', any ? 0 : chosen.from);
    const words = any ? 'Surprise' : Course.parts(head, cross) || 'Hardly any wind';
    dial.setAttribute('aria-valuetext', words);
    $('dial-words').textContent = any ? 'Could come from anywhere' : 'About ' + words + ' m/s';
    $('wind-hint').textContent = any ? 'The wind sign shows it at the start. Drag around the boat to choose.' : Course.effects(head, cross);
}
function markChoices() {
    for (const b of document.querySelectorAll('[data-choice]')) b.setAttribute('aria-pressed', chosen[b.dataset.choice] === b.value);
    $('choose-distance').hidden = $('choose-course').hidden = career !== null;         // story races have their own
    for (const b of $('choose-distance').querySelectorAll('button')) b.textContent = (Course.COURSES[chosen.course].metres[b.value] || b.value) + ' m';
    $('choose-from').hidden = chosen.wind === 'calm';
    showDial();
    $('race-name').textContent = career ? career.name : wild ? 'Wild race' : 'Quick race';
}
$('row').addEventListener('click', () => go('start'));
$('again').addEventListener('click', next);
$('home').addEventListener('click', back);
$('quick').addEventListener('click', () => { wild = false; toMenu(); });
$('wild').addEventListener('click', () => { wild = true; toMenu(); });
$('story').addEventListener('click', () => { go('shed'); window.regatta.onShed(); });
// the explanation, from wherever you are
let before = 'home';
function help() { before = state; go('help'); document.querySelector('.card.help').scrollTop = 0; }
$('understood').addEventListener('click', back);
document.addEventListener('click', e => { if (e.target.closest('[data-help]')) help(); });
function back() {
    if (state === 'help') { state = before; document.body.dataset.state = before; }
    else if (career) leave();
    else if (state === 'menu') toHome();
    else if (state !== 'home') toMenu();
}
function toHome() {
    $('story-now').textContent = window.regatta.story ? window.regatta.story() : '';
    go('home');
}
function next() { if (career) leave(); else go('start'); }
function toMenu() { markChoices(); newRace(); $('call').textContent = ''; go('menu'); }
$('full').addEventListener('click', () => go('result'));
$('change').addEventListener('click', back);
$('menu').addEventListener('click', back);
// back to the shed; a race that was not finished can still be rowed
function leave() {
    const done = career.onLeave, started = state !== 'menu';
    career = null; held = false;
    $('call').textContent = ''; $('again').textContent = AGAIN;
    markChoices(); newRace(); go('shed');
    done(started);
}

function time(t, digits = 1) {
    t = Number(t.toFixed(digits));   // before splitting, or 59.96 becomes 0:60.0
    const m = Math.floor(t / 60), s = (t - m * 60).toFixed(digits).padStart(digits ? 4 : 2, '0');
    return m + ':' + s;
}
const ranking = () => boats.slice().sort((a, b) =>
    (a.s.finishTime ?? Infinity) - (b.s.finishTime ?? Infinity) || b.s.distance - a.s.distance);

// A boat surges and slows down within every stroke. So this is the average over your last two whole strokes,
// in whole seconds, and it changes once a second.
let track = [], tracked = null, splitAt = 0;
function showSplit(s) {
    const end = track[track.length - 1];
    if (tracked !== s || (end && s.distance < end[1] - 0.5)) { tracked = s; track = []; splitAt = 0; }
    if (!track.length || s.time > track[track.length - 1][0]) track.push([s.time, s.distance]);
    const from = s.time - 2 * 60 / clamp(s.rate || 34, 20, 50);
    while (track.length > 2 && track[1][0] <= from) track.shift();
    if (s.time < splitAt && splitAt) return;
    const [t, x] = track[0], speed = (s.distance - x) / (s.time - t);
    splitAt = s.time + 1;
    $('split').textContent = s.time - t > 1 && speed > 1 ? time(500 * Course.SCALE / speed, 0) : '–';     // of the metres on the signs
}

function panel() {
    const s = player.s, strokes = s.strokes, stroke = strokes[strokes.length - 1];
    $('time').textContent = time(s.finishTime ?? clock);
    $('place').textContent = (state === 'race' && clock > 2) || (state === 'finish' && boats.length > 1) ? (ranking().indexOf(player) + 1) + ' of ' + boats.length : '–';
    $('rate').textContent = s.rate ? Math.round(s.rate) : '–';
    showSplit(s);
    $('ratio').textContent = stroke && stroke.ratio ? '1 : ' + stroke.ratio.toFixed(1) : '–';
    for (const part of PARTS) {
        const fresh = s.fresh(part);
        $(part).style.width = (fresh * 100).toFixed(1) + '%';
        $(part).dataset.low = fresh < Rowing.P.TIRED_FROM;
        $(part).dataset.up = fresh < 0.95 && s.trend[part] < -8;
    }
    $('arms').dataset.risk = s.weakGrip;   // a late release ends in a crab sooner
    $('lift').style.width = (s.rise * 100).toFixed(1) + '%';
    // yellow in full flow, red for a moment when a mistake breaks it
    if (s.flow < flowSeen - 0.1) flowLost = s.time + 0.7;
    if (s.flow < flowSeen - 0.1 || s.flow > flowSeen || s.time < 0.1) flowSeen = s.flow;
    if (s.time < 0.1) flowLost = 0;
    $('flow').style.width = (s.flow * 100).toFixed(1) + '%';
    $('flow').dataset.is = s.time < flowLost ? 'lost' : s.flow > 0.82 ? 'full' : '';
    $('power').textContent = s.phase === 'ready' ? '–' : Math.round(s.load * 100) + '%';
    windSign(s);
    for (let lane = 0; lane < 6; lane++) { $('dot' + lane).hidden = !boats.some(b => b.lane === lane); $('dot' + lane).className = lane === playerLane ? 'you' : ''; }
    for (const b of boats) {
        const dot = $('dot' + b.lane);
        dot.style.left = clamp(b.s.distance / distance, 0, 1) * 100 + '%';
        dot.style.background = b.color;
    }
}

let stirred = false, flowSeen = 0, flowLost = 0;
function windSign(s) {
    // the gust you are in right now, and where it blows to on the screen
    const now = weather.speed * (0.8 + 0.7 * weather.gust(s.distance, s.time));
    $('wind-words').textContent = now < 0.8 ? 'Calm' : 'Wind ' + now.toFixed(1) + ' m/s';
    // the two parts it has for you
    const share = now / (weather.speed || 1);
    $('wind-tip').textContent = Course.parts(-weather.x * share, Math.abs(weather.y) * share);
    $('wind-arrow').style.transform = `rotate(${view.direction(weather.x, weather.y)}deg)`;
    // one sign for the water you are in
    if (s.dirt > 0.1) stirred = true; else if (s.dirt < 0.04) stirred = false;
    const words = s.wake > 0.15 ? party && player.wild.rock >= s.wake ? 'Waves from a rival' : player.swell ? 'Waves from a pleasure boat' : 'Waves from the launch' : stirred ? 'Puddles of others' : '';
    if (words) $('wind-words').textContent = words;
    $('wind').dataset.gust = words !== '' || now > weather.speed * 1.1;
}

function showStandings() {
    if (out()) {
        $('title').textContent = 'Disqualified: two false starts';
        $('standings').textContent = $('report').textContent = '';
        return;
    }
    const order = ranking(), rank = order.indexOf(player) + 1;
    fillOrder($('order'), order);
    if (boats.length === 1) {
        $('title').textContent = 'Test row: ' + time(player.s.finishTime ?? clock);
        $('standings').textContent = '';
        return;
    }
    // a duel ends with a verdict in lengths, once both are in
    if (boats.length === 2 && order[1].s.finishTime !== null) {
        const gap = Course.verdict((order[1].s.finishTime - order[0].s.finishTime) * distance / order[1].s.finishTime);
        $('title').textContent = (rank === 1 ? 'You win ' : order[0].name + ' wins ') + (gap === 'easily' ? gap : 'by ' + gap);
    } else $('title').textContent = rank === 1 ? 'You won the race' :
        boats.length === 2 ? `${order[0].name} wins` : `${order[0].name} wins, you finish ${['', '', 'second', 'third', 'fourth', 'fifth', 'last'][rank]}`;
    fillOrder($('standings'), order);
}
// places and times; whoever is not there yet is still rowing
function fillOrder(list, order) {
    list.textContent = '';
    for (const b of order) {
        const li = document.createElement('li'), name = document.createElement('span'), t = document.createElement('span');
        name.textContent = b.name;
        t.textContent = b.s.finishTime !== null ? time(b.s.finishTime) : 'still rowing';
        if (b === player) li.className = 'you';
        li.append(name, t); list.append(li);
    }
}

// the race is over for you: count it and write the report, which waits behind the button
function settle() {
    const s = player.s;
    showStandings();
    $('note').textContent = '';
    if (career) {
        const order = ranking(), rank = order.indexOf(player) + 1;
        // counted right away, so closing the page now doesn't lose the prize
        $('note').textContent = career.onResult({out: out(), place: rank, time: s.finishTime ?? clock, beat: order.slice(rank).map(b => b.name)});
        $('again').textContent = 'Back to the shed';
    }
    if (out()) return;
    const strokes = s.strokes.slice(1), n = strokes.length || 1;
    const mean = f => strokes.reduce((sum, x) => sum + f(x), 0) / n;
    const ms = f => { const v = Math.round(mean(f) * 1000); return Math.abs(v) < 5 ? 'on time' : Math.abs(v) + ' ms ' + (v < 0 ? 'early' : 'late'); };
    const half = [strokes.slice(0, n / 2), strokes.slice(n / 2)].map(l => l.reduce((a, x) => a + x.rate, 0) / (l.length || 1));
    // Push: only the start of the push is yours to time; the other parts follow by themselves
    const focused = strokes.flatMap(x => Object.values(x.timed).slice(0, 1));
    const letGo = strokes.map(x => x.offError).filter(x => x !== null);
    const rows = [
        ...splits,
        ['Clean catches', Math.round(100 * strokes.filter(x => x.catchScore > 0.93).length / n) + '%, on average ' + ms(x => x.catchError)],
        ['Clean releases', Math.round(100 * strokes.filter(x => x.releaseScore > 0.93).length / n) + '%, on average ' + ms(x => x.releaseError)],
        ['Leg drive wasted', Math.round(100 * mean(x => x.lost)) + '%'],
        ['Blades slipping', s.strokes.reduce((a, x) => a + x.torn, 0).toFixed(1) + ' s in the whole race'],
        ['Wind', Course.parts(-weather.x, Math.abs(weather.y)) || 'Calm'],
        ...weather.x < -0.8 ? [['Held on with tired arms against the wind', Math.round(100 * strokes.filter(x => x.stalled > 0.02).length / n) + '% of strokes']] : [],
        ['Oars stuck', s.crabs + ' times'],
        ...s.animals.length ? [['Crabs avoided', `${s.animals.filter(a => a.by !== player.lane).length} of ${s.animals.length}`]] : [],
        ...boats.length > 1 ? [['Strokes in puddles of others', Math.round(100 * strokes.filter(x => x.puddles > 0.1).length / n) + '%']] : [],
        ['Boat lift', Math.round(100 * mean(x => x.rise)) + '%'],
        ['Stroke length', Math.round(100 * mean(x => x.length)) + '%'],
        ['Power in legs, back, arms', PARTS.map(p => Math.round(100 * mean(x => x.work[p]) / P.WORK[p] / FULL_STROKE) + '%').join(', ')],
        ['Push on legs, back, arms', PARTS.map(p => Math.round(100 * mean(x => p in x.pressed ? 1 : 0)) + '%').join(', ') + ' of strokes'],
        ['Push started on time', focused.length ? Math.round(100 * focused.filter(x => x > 0.8).length / focused.length) + '%' : 'not used'],
        ['Push let go at release', letGo.length ? `${Math.round(100 * letGo.filter(x => Math.abs(x) < 0.06).length / letGo.length)}% on time, ${Math.round(1000 * letGo.reduce((a, x) => a + Math.abs(x), 0) / letGo.length)} ms off` : 'not used'],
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
        // at Henley you first hear which side you drew
        const early = place.stations && t < startIn - 1.6;
        $('call').textContent = early ? `You: ${place.stations[playerLane]} side` : 'Attention';
        if (t >= startIn) {
            $('call').textContent = 'Go!';
            go('race');
        }
        return;
    }
    if (state === 'recall') return recall(dt);
    if ((state !== 'race' && state !== 'finish' && state !== 'result') || out()) return;
    if (state === 'race' && stateTime > 1.2 && clock > callUntil) { $('call').textContent = ''; delete document.body.dataset.split; }
    left += Math.min(dt, 0.1);
    while (left >= STEP) {
        left -= STEP;
        clock += STEP;
        for (const b of boats) {
            // after the line everybody finishes the stroke and lets it run
            if (b.s.finishTime !== null && b.s.phase === 'recovery') { b.s.waiting = 0; b.s.slide = Math.min(b.s.slide, 0.5); }
            if (b.crew) b.crew.step(STEP); else b.s.step(STEP);
        }
        launch.step(STEP, boats);
        for (const t of traffic) t.step(STEP, boats);
        for (const b of boats) {
            const waves = Math.max(0, ...traffic.map(t => t.wake(b.s.distance - 7, (b.lane + 0.5) * Course.LANE)));
            b.swell = waves > b.s.wake;
            if (b.swell) b.s.wake = waves;
        }
        if (party) party.step(STEP);
        intermediate();
    }
    if (party) mischief();
    const finished = boats.filter(b => b.s.finishTime !== null).length;
    if (state !== 'race' && finished !== shown) showStandings();
    shown = finished;
    if (state === 'race' && (player.s.finishTime !== null || clock > distance)) go('finish');   // at 1 m/s you have given up
}

// a short message at the top
function say(words, seconds = 2.2) {
    $('call').textContent = words;
    document.body.dataset.split = true;     // smaller, without the light
    callUntil = clock + seconds;
}
// what just happened in a Wild race, as far as it concerns you
function mischief() {
    for (const {kind, boat, by, item} of party.events.splice(0)) {
        if (kind === 'ducks') view.splash(boat.s.distance - 7, (boat.lane + 0.5) * Course.LANE + 3.5, 14);
        if (boat !== player && by !== player || state !== 'race') continue;
        const me = boat === player;
        if (kind === 'thrown') say(me ? `${by.name} throws a crab at you!` : `Crab for ${boat.name}!`);
        if (kind === 'gull') say(me ? 'A seagull is after you!' : `Seagull after ${boat.name}!`);
        if (kind === 'splat' && me) say('Splat! Row by feel', 3);
        if (kind === 'sling') say('Slingshot!');
        if (kind === 'roar') say('The crowd cheers for you!');
        if (kind === 'ducks') say('Mind the ducks!');
        if (kind === 'used' && (item === 'gust' || item === 'drink' || item === 'ten' || item === 'wake')) say(WildRace.ITEMS[item].what);
    }
    showItem();
}
function useItem() {
    if (!party || state !== 'race') return;
    if (player.wild.item && !party.use(player)) say('Nobody to aim at yet');
    mischief();
}
let itemShown;
const ICONS = {
    gust: '<path d="M4 16h22a6 6 0 1 0-6-6M4 24h32a6 6 0 1 1-6 6M4 32h16a5 5 0 1 1-5 5"/>',
    drink: '<path d="M13 10h18v28a4 4 0 0 1-4 4H17a4 4 0 0 1-4-4ZM17 4h10v6H17Z"/><path d="m24 17-6 9h8l-6 9"/>',
    ten: '<path d="M10 14l6-5v28M10 37h12"/><path d="M34 9c-5 0-7 6-7 14s2 14 7 14 7-6 7-14-2-14-7-14Z"/>',
    crab: '<path d="M12 28c0-7 5-10 12-10s12 3 12 10-5 10-12 10-12-3-12-10ZM13 22l-7-5 1-9 6 5M35 22l7-5-1-9-6 5M12 32l-7 3M13 36l-6 5M36 32l7 3M35 36l6 5M20 26v1M28 26v1"/>',
    wake: '<path d="M3 17q5-8 10 0t10 0 10 0 10 0M3 28q5-8 10 0t10 0 10 0 10 0M3 39q5-8 10 0t10 0 10 0 10 0"/>',
    gull: '<path d="M3 15q12-7 21 6 9-13 21-6M24 21v5M24 33c-3 4-4 5-4 8a4 4 0 0 0 8 0c0-3-1-4-4-8Z"/>'
};
function showItem() {
    const item = party ? player.wild.item : null, now = party ? item || 'none' : 'off';
    $('item').hidden = !party;
    if (now === itemShown) return;
    itemShown = now;
    $('item').dataset.has = Boolean(item);
    $('item-icon').innerHTML = item ? ICONS[item] : '<path d="M17 17a7 7 0 1 1 9 7c-2 1-2 3-2 5M24 36v1"/>';
    $('item-name').textContent = item ? WildRace.ITEMS[item].name : 'Hit a ? box';
    $('item').setAttribute('aria-label', item ? `Use ${WildRace.ITEMS[item].name}. ${WildRace.ITEMS[item].what}` : 'No item yet');
}

// an intermediate time, and how far you are in front or behind
function intermediate() {
    const mark = place.marks[splits.length];
    if (!mark || state !== 'race' || player.s.distance < mark[1] * distance) return;
    const lead = player.s.distance - Math.max(...boats.filter(b => b !== player).map(b => b.s.distance)), gap = Course.verdict(Math.abs(lead));
    const words = Math.abs(lead) < 0.3 ? 'level' : (gap === 'easily' ? 'over 5 lengths' : gap) + (lead > 0 ? ' up' : ' down');
    splits.push([mark[0], `${time(clock)}, ${words}`]);
    $('call').textContent = `${mark[0]}: ${words}`;
    document.body.dataset.split = true;     // smaller, without the light
    callUntil = clock + 3.5;
}

function frame(now) {
    const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.1);
    last = now;
    update(dt);
    if (state !== 'shed') render(dt);
    requestAnimationFrame(frame);
}
function render(dt) {
    const now = last || 0;
    // the Henley umpire holds the red flag up at 'Attention' and drops it at 'Go'
    const flag = place.stations && state === 'start' && stateTime > startIn - 1.6 ? 'up' : state === 'recall' && stateTime > REACTION ? 'red' :
        !place.stations && state === 'race' && stateTime > 0.25 && stateTime < 3.5 ? 'white' : null;
    view.traffic = traffic;
    view.draw(boats, player, distance, dt, now / 1000, still, flag, weather, player.s.time, launch);
    panel();
}

for (let lane = 0; lane < 6; lane++) {
    const dot = document.createElement('i'); dot.id = 'dot' + lane; $('strip').append(dot);
}
// a new size empties the canvas, so draw right away
new ResizeObserver(() => { view.resize(); if (state !== 'shed' && view.w) render(0); }).observe($('course'));
$('again').textContent = AGAIN;
view.resize(); markChoices(); newRace(); go('home');
requestAnimationFrame(frame);
window.regatta = {get player() { return player; }, get boats() { return boats; }, get state() { return state; }, get chosen() { return chosen; }, get weather() { return weather; }, get launch() { return launch; }, get traffic() { return traffic; }, get party() { return party; }, get view() { return view; }, press, lift, RIVALS, time, toHome, help,
    // story races. config: {name, distance, params, start, look, rivals(level), test, onResult(result) -> note, onLeave(started)}
    prepare(config) { career = config; markChoices(); newRace(); go('menu'); },      // first the race screen
    race(config) { career = config; markChoices(); go('start'); }};
}
