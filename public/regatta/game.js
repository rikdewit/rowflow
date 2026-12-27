// The race: input, computer crews, start, result and the panel under the course.
{
const {P, Sculler, Crew, PARTS, clamp} = Rowing, C = RegattaColors;
const $ = id => document.getElementById(id);
const FULL_STROKE = P.FORCE * P.LENGTH;   // J, a whole stroke at power 1
const STEP = 1 / 120;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// plan: how each rower divides the race, as [part of the race, stroke rate, what to push on: z legs, x back, c arms]
const RIVALS = [
    {name: 'Vos', about: 'Flies off the start and tries to hold on', openingFocus: ['z', 'zx', 'zxc'], plan: [[0, 39, 'zxc'], [0.17, 34, ''], [0.85, 36, 'c']], color: '#e2412f', shade: '#a82a1c', blade: '#ffffff', suit: '#8f1f1f', trim: '#ffffff', hair: '#3a2418', skin: '#c98a5e'},   // flies and tries to hold on
    {name: 'Lindqvist', about: 'The same pace all the way', plan: [[0, 36, 'c'], [0.08, 35, ''], [0.88, 36, 'c']], color: '#ffffff', shade: '#b9c9ce', blade: '#2b5fa8', suit: '#1f4a86', trim: '#ffd21f', hair: '#e8c66a', skin: '#8a5a3c'},            // even all the way
    {name: 'Okafor', about: 'Waits for the sprint', plan: [[0, 36, 'x'], [0.06, 34, ''], [0.8, 38, 'zxc']], color: '#2fa36b', shade: '#1f7049', blade: '#ffffff', suit: '#14573a', trim: '#ffffff', hair: '#1b1512', skin: '#e8b48c'},   // waits for the sprint
    {name: 'Moreau', about: 'Rows by the book', plan: [[0, 36, 'xc'], [0.1, 34, 'z'], [0.87, 36, 'xc']], color: '#2b5fa8', shade: '#1b3f73', blade: '#e2412f', suit: '#e8eef0', trim: '#e2412f', hair: '#4a2c1a', skin: '#6e4530'},  // the textbook
    {name: 'Tanaka', about: 'Attacks halfway', plan: [[0, 37, 'xc'], [0.08, 35, ''], [0.45, 36, 'xc'], [0.53, 34, ''], [0.9, 37, 'zxc']], color: '#f08a3c', shade: '#b05c1c', blade: '#12303a', suit: '#12303a', trim: '#f08a3c', hair: '#15110f', skin: '#d9a077'} // attacks halfway
];
const LEVELS = Course.LEVELS;
const SIXTH = {color: '#8f63c9', shade: '#633f94', blade: '#ffffff', suit: '#4a2d73', trim: '#ffffff', hair: '#2a1d16', skin: '#c98a5e'};
const LOOKS = [SIXTH, ...RIVALS.map(({name, about, plan, openingFocus, ...look}) => look)];
// The looks of the people in a room, from their codes (look.js) in the order of its list; no code: the first colours nobody has.
// The same list gives the same colours on every phone.
function paint(codes) {
    const own = codes.map(Look.read), free = LOOKS.filter(l => !own.some(o => o && o.color === l.color));
    return own.map(o => o || free.shift());
}
// computer rowers keep their own colours, unless somebody in the race has them already
function dress(rivals, taken) {
    const free = LOOKS.filter(l => ![...taken, ...rivals].some(o => o.color === l.color));
    return rivals.map(r => taken.some(o => o.color === r.color) ? {...r, ...(free.shift() || {})} : r);
}

const views = {bosbaan: new RegattaView($('course')), henley: new HenleyView($('course')), theta: new ThetaView($('course'))};
let place = Course.COURSES.bosbaan, view = views.bosbaan, playerLane = 3;
let traffic = [];                      // pleasure boats that cross
let splits = [], callUntil = 0;        // intermediate times
let distance = 500, state = 'home', boats = [], player = null;
let clock = 0, startIn = 0, stateTime = 0, last = null, left = 0, held = false, shown = 0;
let weather = null;                    // wind and waves of this race
let launch = new Course.Launch();
let gull = new Course.Gull();
let online = null;                     // the race against friends you are in, see friends.js
let career = null;                     // a race from story mode: see prepare() at the end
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
    s.water = weather; s.lane = lane; s.markers = Course.markers(distance);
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
    if (online) return friendBoats();
    if (Lesson.on) return lessonBoat();
    arrive();
    if (career) return careerBoats();
    distance = (place.metres[chosen.distance] || Number(chosen.distance)) * Course.SCALE;
    weather = new Course.Conditions(chosen.wind, chosen.from, Math.random, place.lanes);
    crabs = Course.crabs(chosen.crabs, distance, Math.random, place.lanes);
    const {error: errors, skill} = LEVELS[chosen.level], params = skill === null ? P : Setup.build({stats: {legs: skill, back: skill, arms: skill, stamina: skill}});
    const order = RIVALS.map((_, i) => i).sort(() => Math.random() - 0.5);
    const me = Look.mine, rivals = dress(RIVALS, [me]);
    boats = [];
    for (let lane = 0; lane < place.lanes; lane++) {
        const s = onWater(lane, lane === playerLane ? P : params);
        if (lane === playerLane) {
            player = {...me, s, lane, name: 'You', prompt: CRAB_PROMPT};
            boats.push(player);
        } else {
            const i = order.pop(), error = errors[0] + (errors[1] - errors[0]) * Math.random();
            boats.push({...rivals[i], s, lane, crew: new Crew(s, {error, plan: RIVALS[i].plan, openingFocus: RIVALS[i].openingFocus})});
        }
    }
    fresh();
}
// the lesson: you alone on the canal at Thêta, in calm weather
function lessonBoat() {
    place = Course.SCHOOL; playerLane = 0; distance = 1e5; crabs = [];
    if (view !== views.theta) { view = views.theta; view.resize(); }
    weather = new Course.Conditions('calm', 'any', Math.random, 1);
    player = {...Look.mine, s: onWater(0), lane: 0, name: 'You', prompt: CRAB_PROMPT};
    player.s.markers = [];
    boats = [player];
    fresh();
    launch.x = -1e4;
}
function lesson() {
    career = null; held = false; $('call').textContent = '';
    Lesson.begin({view: views.theta, changed: showHands, over: leaveLesson, finishAt(d) { distance = player.s.goal = d; }});
    newRace(); go('race');       // no lights: you go when you want
}
function leaveLesson() {
    Lesson.finished(); Lesson.end(); pushers.clear(); document.body.classList.remove('pushing'); held = false;
    newRace(); go('home');
}
// the same race on every phone: the dice give everybody the same wind, crabs, lanes and computer rowers
function friendBoats() {
    const roll = Friends.dice(online.seed), set = online.set, pick = k => Object.hasOwn(Course.CHOICES[k][1], set[k]) ? set[k] : Course.CHOICES[k][2];
    const from = set.from === 'any' || /^\d{1,3}$/.test(set.from) ? set.from : 'any';
    place = Course.COURSES[pick('course')];
    if (view !== views[pick('course')]) { view = views[pick('course')]; view.resize(); }
    distance = (place.metres[pick('distance')] || Number(pick('distance'))) * Course.SCALE;
    weather = new Course.Conditions(pick('wind'), from, roll, place.lanes);
    crabs = Course.crabs(pick('crabs'), distance, roll, place.lanes);
    const {error: errors, skill} = LEVELS[pick('level')], params = skill === null ? P : Setup.build({stats: {legs: skill, back: skill, arms: skill, stamina: skill}});
    const looks = paint(online.looks), others = dress(RIVALS.slice(0, place.lanes - online.people), looks);
    playerLane = online.seats.indexOf(Friends.me);
    boats = [];
    for (let lane = 0; lane < place.lanes; lane++) {
        const id = online.seats[lane];
        if (!id) continue;
        const s = onWater(lane), look = looks[online.order.indexOf(id)];
        if (id === Friends.me) {
            player = {...look, s, lane, name: 'You', prompt: CRAB_PROMPT, log: new Friends.Log(s)};
            boats.push(player);
        } else boats.push({...look, name: online.names[id], s, lane, id, crew: new Friends.Echo(s, Friends.pause(online.people) + 0.3)});
    }
    for (let lane = 0; lane < place.lanes; lane++) {
        if (online.seats[lane] || set.fill === 'no') continue;
        const s = onWater(lane, params), r = others.shift(), error = errors[0] + (errors[1] - errors[0]) * roll();
        const b = {...r, s, lane, computer: {error, plan: r.plan, openingFocus: r.openingFocus}, crew: new Friends.Echo(s, Friends.pause(online.people) + 0.3)};
        boats.push(b);
    }
    boats.sort((a, b) => a.lane - b.lane);
    fresh();
    takeOver();
}
// one phone rows the computer boats, and another goes on with them when it leaves
function takeOver() {
    const mine = Friends.rowsComputers();
    for (const b of boats) if (b.computer && mine !== !!b.log) {
        b.crew = mine ? new Crew(b.s, b.computer) : new Friends.Echo(b.s, Friends.pause(online.people) + 0.3);
        b.log = mine ? new Friends.Log(b.s) : null;
    }
    for (const b of boats) if (b.id && !b.gone && b.s.finishTime === null && !Friends.rowing(b.id)) { b.gone = true; b.name += ' (gone)'; }
        else if (b.gone && Friends.rowing(b.id)) { b.gone = false; b.name = online.names[b.id]; }
}
Friends.init({
    at: () => online && ['intro', 'start', 'race'].includes(state) ? 'race' : 'room',
    intro: Intro.long,
    settings: () => ({...chosen, fill}),
    look: () => Look.code,
    changed: () => showRoom(),
    start(race) { online = race; held = false; go('start'); },
    row(m) { const b = boats.find(x => x.lane === m.l); if (online && b && b !== player && !b.log) b.crew.hear(m); },
    gull(m) { const b = boats.find(x => x.lane === m.l); if (online && b && !gull.to && Math.abs(clock - m.t) < 2) { gull.fly(b, m.t); gullCalls(b); } }
});
function neighbours() {
    for (const b of boats) b.s.neighbours = boats.filter(o => Math.abs(o.lane - b.lane) === 1).map(o => o.s);
}
function fresh() {
    neighbours();
    view.populate(distance);
    launch = new Course.Launch(place.lanes);
    gull = new Course.Gull(online ? Friends.dice(online.seed + 7) : Math.random);
    // a short race has room for one
    traffic = place.openings.slice(0, distance < 600 ? 1 : 2).map(part => new Course.Crossing(part * distance, place.lanes));
    splits = []; callUntil = 0; delete document.body.dataset.split; delete document.body.dataset.gull;
    view.camera = null; view.puddles = []; view.particles = [];
    clock = 0; left = 0; falseStarts = 0; wait = 0; settled = 0; Replay.clear();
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
    if (next === 'start' && !again) { newRace(); if (!career) next = 'intro'; }       // first everybody is introduced
    grace = state === 'intro' ? 0.6 : 0;
    state = next; stateTime = 0;
    document.body.dataset.state = next;
    if (next === 'intro') { $('call').textContent = ''; introduce(); } else Intro.stop();
    if (next === 'start') { startIn = online ? online.green - Friends.now() : (place.stations ? 3.6 : 2.6) + Math.random() * 1.2; }  // the real start is unpredictable too
    if (next === 'finish') { settle(); if (online) $('again').textContent = 'Back to the room'; else if (!career) $('again').textContent = AGAIN; }
}

// the names and faces before the start
let grace = 0;                          // s: a tap that was meant to skip the introduction is no false start
function introduce() {
    const from = weather.speed < 1 ? 'Calm' : `Wind ${weather.speed.toFixed(1)} m/s`;
    $('skip-intro').hidden = !!online;             // friends watch it together
    Intro.start(boats, {still, title: place.name, words: `${place.metres[online ? online.set.distance : chosen.distance] || Math.round(distance / Course.SCALE)} m · ${from}`,
        lane: b => place.stations ? place.stations[b.lane] : 'Lane ' + (b.lane + 1),
        name: b => b === player && online ? Friends.name() : b.name,
        about: b => b === player ? online ? 'You' : 'Your boat' : b.id ? 'Your friend' : b.about || ''});
}
function endIntro() { if (state === 'intro') go('start', true); }
$('skip-intro').addEventListener('click', endIntro);
function press() {
    if (held || ['shed', 'home', 'look', 'help', 'friends', 'room'].includes(state)) return;
    held = true;
    if (state === 'menu') return row();
    if (state === 'result') { if (stateTime > 1.5) next(); return; }
    if (state === 'replay') { if (stateTime > 1.5) podium(); return; }
    if (state === 'podium') { if (stateTime > 2) go('result'); return; }
    if (state === 'finish') return;           // you are probably still rowing: only the button opens the report
    if (state === 'intro') { if (!online && stateTime > 0.4) endIntro(); return; }
    if (state === 'start') { if (stateTime > grace) falseStart(); return; }
    if (online && clock < wait) return;       // too early at the start
    if (player.s.finishTime !== null || (state === 'recall' && stateTime > STOPPED)) return;
    if (player.s.phase === 'crab') { player.s.push(); if (!pushers.size) player.s.unpush(); return; }
    player.s.pushing = pushers.size > 0;      // Push was already down
    player.s.takeCatch();
}
let wait = 0;                             // s after the green light that you have to wait, only against friends
function falseStart() {
    if (online) { wait = 2; $('call').textContent = 'Too early: you wait 2 seconds'; return; }     // no second start for everybody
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
    if (e.target.tagName === 'INPUT' && e.code !== 'Escape') return;      // your name or a code
    if (state === 'shed') return;       // shed.js has its own keys
    if (e.code === 'Escape') { e.stopImmediatePropagation(); back(); return; }   // or the shed goes back too
    if (/^Key[A-Z]$/.test(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) { if (!e.repeat) pushDown(e.code); return; }
    if (state === 'race' && (e.code === 'Enter' || e.code === 'NumpadEnter')) { e.preventDefault(); if (!e.repeat) player.s.powerTen(); return; }
    if (state === 'intro' && (e.code === 'Enter' || e.code === 'NumpadEnter')) { e.preventDefault(); if (!e.repeat && !online) endIntro(); return; }
    if (state === 'replay' && (e.code === 'Enter' || e.code === 'NumpadEnter')) { e.preventDefault(); if (!e.repeat) podium(); return; }
    if ((state === 'finish' || state === 'podium') && (e.code === 'Enter' || e.code === 'NumpadEnter')) { e.preventDefault(); if (!e.repeat) go('result'); return; }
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
// pointerdown: your other thumb is usually still on the water
for (const type of ['pointerdown', 'touchstart', 'click']) $('ten').addEventListener(type, e => { if (e.cancelable) e.preventDefault(); if (type !== 'touchstart') e.stopPropagation(); if (state === 'race') player.s.powerTen(); }, {passive: false});
let thumb = null;
// which thumb works the blades; the other one pushes. Only for touch: with a mouse it's the left button
let hands = 'right';
try { if (localStorage.getItem('rowflow-hands') === 'left') hands = 'left'; } catch (e) { /* no storage: right */ }
function showHands() {
    document.body.dataset.hands = hands;
    for (const b of document.querySelectorAll('button[data-hands]')) b.setAttribute('aria-pressed', b.dataset.hands === hands);
    for (const i of document.querySelectorAll('[data-thumb]')) {
        const side = (i.dataset.thumb === 'catch') === (hands === 'right') ? 'right' : 'left';
        i.textContent = i.closest('kbd') ? side[0].toUpperCase() + side.slice(1) : side;
    }
}
for (const b of document.querySelectorAll('button[data-hands]')) b.addEventListener('click', () => {
    hands = b.dataset.hands;
    try { localStorage.setItem('rowflow-hands', hands); } catch (e) { /* only for this visit */ }
    showHands();
});
showHands(); Tips.changed = showHands;       // a tip names your thumbs
// full screen, where the browser can do it (Safari on an iPhone may not: then there is no button)
{
    const root = document.documentElement, b = $('fullscreen'), full = () => document.fullscreenElement || document.webkitFullscreenElement;
    const enter = root.requestFullscreen || root.webkitRequestFullscreen, leave = document.exitFullscreen || document.webkitExitFullscreen;
    b.hidden = !enter || !(document.fullscreenEnabled || document.webkitFullscreenEnabled);
    // on a phone without full screen: how to put the game on the home screen, where it has no browser bar
    const how = $('no-bar'), app = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
    how.hidden = !b.hidden || app || !matchMedia('(pointer: coarse)').matches;
    $('own-address').hidden = /\.github\.io$/.test(location.hostname);
    how.addEventListener('click', () => {
        const box = $('no-bar-how');
        box.hidden = !box.hidden; how.setAttribute('aria-expanded', !box.hidden);
        if (!box.hidden) box.scrollIntoView({block: 'nearest'});
    });
    const show = () => { b.classList.toggle('on', !!full()); b.lastChild.textContent = full() ? 'Leave full screen' : 'Full screen'; };
    b.addEventListener('click', async () => {
        b.blur();       // or space would press it again
        try { await (full() ? leave.call(document) : enter.call(root, {navigationUI: 'hide'})); }
        catch (e) { b.lastChild.textContent = 'Full screen is not allowed here'; }
    });
    for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, show);
}
// touch: one half of the screen catches, the other pushes
$('course').addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    e.preventDefault();
    const rowing = state === 'start' || state === 'race' || state === 'recall';
    if (rowing && (e.clientX > innerWidth / 2) !== (hands === 'right')) return pushDown(e.pointerId);
    if (thumb !== null) return;
    thumb = e.pointerId;
    press();
});
// Safari on an iPhone selects text and shows its magnifier on a double tap, unless the touch itself is stopped
document.addEventListener('selectstart', e => { if (e.target.nodeName !== 'INPUT') e.preventDefault(); });
document.addEventListener('dblclick', e => { if (e.target.nodeName !== 'INPUT') e.preventDefault(); });
document.addEventListener('selectionchange', () => {
    const s = getSelection();
    if (s && !s.isCollapsed && document.activeElement?.tagName !== 'INPUT') s.removeAllRanges();
});
for (const type of ['touchstart', 'touchend']) document.querySelector('main').addEventListener(type, e => {
    if (e.cancelable && (e.target.closest('#ten') || !e.target.closest('button, a, input, .card, .order'))) e.preventDefault();
}, {passive: false});
for (const type of ['pointerup', 'pointercancel']) {
    addEventListener(type, e => { pushUp(e.pointerId); if (e.pointerId === thumb) { thumb = null; lift(); } });
}
addEventListener('blur', () => { pushers.clear(); document.body.classList.remove('pushing'); player.s.unpush(); thumb = null; lift(); });
// mouse: the left button catches, the right one pushes. Mouse events, because a second button gives no pointerdown
$('course').addEventListener('mousedown', e => {
    e.preventDefault();
    if (e.button === 2) pushDown('mouse');
    else if (e.button === 0 && thumb === null) { thumb = 'mouse'; press(); }
});
addEventListener('mouseup', e => {
    if (e.button === 2) pushUp('mouse');
    if (e.button === 0 && thumb === 'mouse') { thumb = null; lift(); }
});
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
    $('race-name').textContent = career ? career.name : Friends.code ? 'The race with your friends' : 'Quick race';
}
// from the race screen: start, or back to your friends with these settings
function row() { if (Friends.code) { Friends.changedSettings(); toRoom(); } else go('start'); }
$('row').addEventListener('click', row);
$('again').addEventListener('click', next);
$('home').addEventListener('click', back);
$('quick').addEventListener('click', toMenu);
// the explanation, from wherever you are
let before = 'home';
function help() { before = state; go('help'); document.querySelector('.card.help').scrollTop = 0; }
$('understood').addEventListener('click', back);
document.addEventListener('click', e => { if (e.target.closest('[data-help]')) help(); });
function back() {
    if (Lesson.on) return leaveLesson();
    if (state === 'help') { state = before; document.body.dataset.state = before; }
    else if (state === 'look') { go(lookFrom); if (Friends.code) showRoom(); }
    else if (state === 'friends') toHome();
    else if (state === 'room') { Friends.leave(); toFriends(); }
    else if (Friends.code) toRoom();
    else if (career) leave();
    else if (state === 'menu') toHome();
    else if (state !== 'home') toMenu();
}
function toHome() {
    go('home');
}
let lookFrom = 'home';
function toLook() { lookFrom = state; go('look'); document.querySelector('.card.look').scrollTop = 0; }
$('to-look').addEventListener('click', toLook);
Look.onChange(() => { if (Friends.code) Friends.changedSettings(); else newRace(); });
function next() { if (online) toRoom(); else if (career) leave(); else go('start'); }
function toMenu() { markChoices(); newRace(); $('call').textContent = ''; go('menu'); }
$('full').addEventListener('click', () => go('result'));
$('to-report').addEventListener('click', () => go('result'));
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

// ---- friends: name and code, and the room ----
let fill = 'yes';
const ownPlace = /\.github\.io$|^localhost$|^127\./.test(location.hostname);       // the page on claude.ai may not talk to other servers
$('friends').hidden = !ownPlace; $('friends-where').hidden = ownPlace;
function toFriends(code = '') {
    delete document.body.dataset.room;
    if (/^#room-/.test(location.hash)) history.replaceState(null, '', location.pathname);
    $('my-name').value = Friends.name() === 'Rower' ? '' : Friends.name(); $('room-code').value = code;
    go('friends');
}
function toRoom() {
    online = null; Friends.stop(); held = false; $('call').textContent = '';
    newRace(); showRoom(); go('room');
    document.querySelector('.card.room').scrollTop = 0;
}
function enter(code) {
    Friends.rename($('my-name').value);
    Friends.join(code);
    document.body.dataset.room = Friends.code;
    try { history.replaceState(null, '', '#room-' + Friends.code); } catch (e) { /* the code is on the screen */ }
    document.activeElement?.blur();
    toRoom();
}
$('friends').addEventListener('click', () => toFriends());
$('make-room').addEventListener('click', () => enter(''));
$('join-room').addEventListener('submit', e => {
    e.preventDefault();
    const code = Friends.cleanCode($('room-code').value);
    if (code.length === Friends.LONG) enter(code); else $('room-code').focus();
});
for (const b of document.querySelectorAll('[data-back]')) b.addEventListener('click', back);
for (const b of document.querySelectorAll('[data-fill]')) b.addEventListener('click', () => { fill = b.dataset.fill; Friends.changedSettings(); showRoom(); });
$('ready').addEventListener('click', () => Friends.setReady(!Friends.ready));
$('room-set').addEventListener('click', toMenu);
$('room-start').addEventListener('click', () => Friends.start({...chosen, fill}, Course.COURSES[chosen.course].lanes));
$('share').addEventListener('click', async () => {
    const url = location.origin + location.pathname + '#room-' + Friends.code;
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({title: 'Rowflow', text: 'Row against me! Room ' + Friends.code, url}); } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); $('share').textContent = 'Link copied'; } catch (e) { $('share').textContent = url; }
    setTimeout(() => { $('share').textContent = 'Share the link'; }, 4000);
});
function showRoom() {
    if (!Friends.code) return;
    const {members, isHost, host} = Friends, set = isHost ? {...chosen, fill} : Friends.settings, name = (k, v) => Object.hasOwn(Course.CHOICES[k][1], v) ? Course.CHOICES[k][1][v].name : '';
    const course = set && Course.COURSES[Object.hasOwn(Course.COURSES, set.course) ? set.course : 'bosbaan'], many = course && members.length > course.lanes;
    const busy = members.filter(m => m.id !== Friends.me && m.at === 'race'), first = members.find(m => m.id === host), late = Friends.waiting();
    $('code').textContent = Friends.code;
    $('room-state').textContent = Friends.full ? 'This room is full: six rowers already.' :
        !Friends.open ? Friends.tries > 2 ? 'Can’t reach the race server. Check your internet. It keeps trying.' : 'Connecting…' :
        host === null ? 'Looking for your friends…' :
        members.length < 2 ? 'Nobody else is here yet. Share the link, or let them type this code.' :
        busy.length ? busy.map(m => m.name).join(', ') + (busy.length > 1 ? ' are' : ' is') + ' still rowing.' :
        isHost && many ? `${course.name} only has room for ${course.lanes}. Choose another course.` :
        !isHost && !Friends.ready ? 'Tap “I’m ready” when you want to race.' :
        late.length ? `Waiting for ${late.map(m => m.name).join(', ')} to be ready.` :
        isHost ? 'Everybody is ready. Start the race!' : `Everybody is ready. ${first ? first.name : 'The host'} starts the race.`;
    $('people').textContent = '';
    const looks = paint(members.map(m => m.look));
    for (const m of members) {
        const li = document.createElement('li'), who = document.createElement('span'), what = document.createElement('span');
        who.textContent = m.name + (m.id === Friends.me ? ' (you)' : ''); what.textContent = m.at === 'race' && m.id !== Friends.me ? 'rowing' : m.id === host ? 'starts the race' : late.includes(m) ? 'not ready yet' : 'ready ✓';
        li.classList.toggle('late', late.includes(m));
        if (m.id === Friends.me) li.classList.add('you');
        const boat = document.createElement('i'); boat.style.background = looks[members.indexOf(m)].color; who.prepend(boat);
        li.append(who, what); $('people').append(li);
    }
    $('room-race').textContent = !set ? '' : [name('course', set.course), (course.metres[set.distance] || Number(set.distance) || 500) + ' m', 'wind: ' + name('wind', set.wind).toLowerCase(), 'crabs: ' + name('crabs', set.crabs).toLowerCase(),
        set.fill === 'no' ? 'only friends' : 'computers: ' + name('level', set.level).toLowerCase()].join(' · ');
    $('host-only').hidden = !isHost; $('ready').hidden = isHost || host === null || Friends.full;
    $('ready').textContent = Friends.ready ? 'Ready ✓ Tap to wait' : 'I’m ready'; $('ready').setAttribute('aria-pressed', Friends.ready);
    for (const b of document.querySelectorAll('[data-fill]')) b.setAttribute('aria-pressed', b.dataset.fill === fill);
    $('room-start').disabled = !Friends.open || many || busy.length > 0 || late.length > 0 || (members.length < 2 && fill === 'no');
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

// The yellow piece on a bar: what this stroke has added or taken so far. A stroke only moves a few percent, so small
// changes are drawn five times as big, up to 15% of the bar; bigger ones as they are.
const changes = {};
function change(name, now, s, dt) {
    const c = changes[name] ||= {}, stroke = s.strokes.length + (s.phase === 'drive' ? 1 : 0);
    if (c.s !== s) Object.assign(c, {s, from: now, before: now, shown: 0, stroke});
    if (stroke !== c.stroke && s.phase === 'drive') c.from = c.before;     // from just before the catch
    c.stroke = stroke; c.before = now;
    const d = s.finishTime !== null ? 0 : now - c.from, size = Math.max(Math.abs(d), Math.min(5 * Math.abs(d), 0.15));
    c.shown += (Math.sign(d) * size - c.shown) * Math.min(1, dt * 14);
    const bar = $(name).parentElement, up = c.shown > 0, wide = Math.min(Math.abs(c.shown), up ? now : 1 - now);
    const piece = bar.lastElementChild;
    piece.style.left = ((up ? now - wide : now) * 100).toFixed(2) + '%';
    piece.style.width = (wide * 100).toFixed(2) + '%';
    bar.previousElementSibling.dataset.change = c.shown > 0.008 ? 'up' : c.shown < -0.008 ? 'down' : '';
}
function panel(dt) {
    const s = player.s, strokes = s.strokes, stroke = strokes[strokes.length - 1];
    const hide = state === 'finish' && secret(player);
    $('time').textContent = hide || time(s.finishTime ?? clock);
    $('place').textContent = hide ? '–' : (state === 'race' && clock > 2) || (state === 'finish' && boats.length > 1) ? (ranking().indexOf(player) + 1) + ' of ' + boats.length : '–';
    $('rate').textContent = s.rate ? Math.round(s.rate) : '–';
    showSplit(s);
    $('ratio').textContent = stroke && stroke.ratio ? '1 : ' + stroke.ratio.toFixed(1) : '–';
    for (const part of PARTS) {
        const fresh = s.fresh(part);
        $(part).style.width = (fresh * 100).toFixed(1) + '%';
        $(part).dataset.low = fresh < Rowing.P.TIRED_FROM;
        change(part, fresh, s, dt);
    }
    $('arms').dataset.risk = s.weakGrip;   // a late release ends in a crab sooner
    $('lift').style.width = (s.rise * 100).toFixed(1) + '%';
    $('flow').style.width = (s.flow * 100).toFixed(1) + '%';
    $('flow').dataset.is = s.flow > 0.82 ? 'full' : '';
    change('flow', s.flow, s, dt);
    const ten = Math.min(P.TEN.strokes, s.ten);
    $('ten').dataset.is = s.finishTime !== null ? 'off' : s.tenReady ? 'ready' : ten ? 'on' : 'off';
    $('ten-left').textContent = s.tenReady || !ten ? P.TEN.strokes : ten;
    $('power').textContent = s.phase === 'ready' ? '–' : Math.round(s.load * 100) + '%';
    windSign(s);
    for (let lane = 0; lane < 6; lane++) { $('dot' + lane).hidden = !boats.some(b => b.lane === lane); $('dot' + lane).className = lane === playerLane ? 'you' : ''; }
    for (const b of boats) {
        const dot = $('dot' + b.lane);
        dot.style.left = clamp(b.s.distance / distance, 0, 1) * 100 + '%';
        dot.style.background = b.color;
    }
}

let stirred = false, surfs = false;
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
    if (s.surfing > 0.3) surfs = true; else if (s.surfing < 0.05) surfs = false;
    const words = surfs ? 'Surfing the launch!' : s.wake > 0.15 ? 'Waves from a pleasure boat' : stirred ? 'Puddles of others' : '';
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
    } else $('title').textContent = rank === 1 && (alone() || boats.some(b => b.gone && lost(b) && b.s.finishTime === null)) ? 'You finished. A connection was lost, so the winner isn’t sure' : rank === 1 ? 'You won the race' :
        boats.length === 2 ? `${order[0].name} wins` : `${order[0].name} wins, you finish ${['', '', 'second', 'third', 'fourth', 'fifth', 'last'][rank]}`;
    fillOrder($('standings'), order);
}
// when everybody is in: a close finish again in slow motion, then the podium
let settled = 0;
const lost = b => !!b.id && Friends.dropped(b.id);
const alone = () => online && !Friends.open;          // you don't know how the others did
function ceremony(dt) {
    // somebody who lost the connection may come back with a time
    const there = boats.filter(b => !b.gone || b.s.finishTime !== null || (lost(b) && stateTime < 25)), needs = Math.min(3, there.length);
    // a friend who stopped rowing doesn't keep the others here for ever
    const all = there.every(b => b.s.finishTime !== null) || (player.s.finishTime !== null && stateTime > 60 && there.filter(b => b.s.finishTime !== null).length >= needs);
    settled = needs > 1 && all ? settled + dt : 0;
    if (settled < 1.4) return;
    const close = Replay.plan(ranking(), player, distance, view.w < view.h);
    if (!close) return podium();
    go('replay');           // first, so the canvas has a size
    Replay.start(close, $('film'), still);
    Sound.drama(close, close.skip);
}
function podium() {
    Replay.stop();
    const first = ranking().filter(b => b.s.finishTime !== null).slice(0, 3), rank = first.indexOf(player);
    $('podium-title').textContent = rank === 0 && alone() ? 'You finished. No connection with the others' : rank === 0 ? 'You won!' : rank > 0 ? `You are ${['', 'second', 'third'][rank]}!` : `${first[0].name} wins`;
    Podium.show($('podium-scene'), first.map(b => ({look: b, name: b.name, time: time(b.s.finishTime), you: b === player})));
    go('podium');
}
$('skip').addEventListener('click', () => { if (state === 'replay') podium(); });
// places and times; whoever is not there yet is still rowing
// On the water a photo finish keeps its secret until the slow motion: PF for a time, and those two in the order of their lanes.
// Just over the line you can't know yet whether another boat comes right behind: '…'
const secret = b => boats.length < 2 || b.s.finishTime === null ? '' : Replay.close(ranking(), player)?.pair.includes(b) ? 'PF' : clock - b.s.finishTime < Replay.CLOSE.win + 0.05 ? '…' : '';
function fillOrder(list, order) {
    list.textContent = '';
    const water = list === $('order'), pf = water ? order.filter(b => secret(b) === 'PF') : [];
    if (pf.length) { order = order.slice(); order.splice(order.indexOf(pf[0]), 2, ...pf.sort((a, b) => a.lane - b.lane)); }
    for (const b of order) {
        const li = document.createElement('li'), name = document.createElement('span'), t = document.createElement('span');
        name.textContent = b.name;
        t.textContent = water && secret(b) || (b.s.finishTime !== null ? time(b.s.finishTime) : b.gone ? lost(b) ? 'no connection' : 'stopped' : 'still rowing');
        if (b === player) li.className = 'you';
        if (pf.includes(b)) li.classList.add('pf');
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
        ...s.markers.length ? [['Power tens', `${s.tens} of ${s.markers.length} markers`]] : [],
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

let taped = 0;
function update(dt) {
    stateTime += dt;
    if (state === 'intro') {
        if (online) stateTime = Friends.now() - online.intro;
        if (stateTime >= Intro.long(boats.length)) endIntro();
        return;
    }
    if (state === 'start') {
        if (online) stateTime = startIn - (online.green - Friends.now());      // one clock for everybody
        const t = stateTime;
        $('light').dataset.on = t >= startIn ? 'green' : 'red';
        // at Henley you first hear which side you drew
        const early = place.stations && t < startIn - 1.6;
        $('call').textContent = early ? `You: ${place.stations[playerLane]} side` : 'Attention';
        if (t >= startIn) {
            $('call').textContent = wait ? 'Too early: you wait 2 seconds' : 'Go!';
            go('race');
        }
        return;
    }
    if (state === 'recall') return recall(dt);
    if (!['race', 'finish', 'replay', 'podium', 'result'].includes(state) || out()) return;
    if (state === 'race' && stateTime > 1.2 + wait && clock > callUntil) { $('call').textContent = ''; delete document.body.dataset.split; delete document.body.dataset.gull; }
    // against friends the race goes on while your phone is busy; then this catches up
    if (state === 'race' && alone()) { $('call').textContent = 'No connection, row on'; document.body.dataset.split = true; callUntil = clock + 0.3; }
    if (online) { left = Math.min(Friends.now() - online.green - clock, 5); takeOver(); } else left += Math.min(dt, 0.1);
    while (left >= STEP) {
        left -= STEP;
        clock += STEP;
        for (const b of boats) {
            // after the line everybody finishes the stroke and lets it run
            if (b.s.finishTime !== null && b.s.phase === 'recovery') { b.s.waiting = 0; b.s.slide = Math.min(b.s.slide, 0.5); }
            if (b.crew) b.crew.step(STEP); else b.s.step(STEP);
            if (b.log) b.log.note();
        }
        if (state === 'race' || state === 'finish') { if (++taped % 2 === 0) Replay.note(boats, clock, distance); }
        if (Lesson.on) { Lesson.step(STEP, player.s); continue; }
        launch.step(STEP, boats);
        for (const t of traffic) t.step(STEP, boats);
        for (const b of boats) {
            const waves = Math.max(0, ...traffic.map(t => t.wake(b.s.distance - 7, (b.lane + 0.5) * Course.LANE)));
            b.s.wake = waves;
        }
        intermediate();
        const hunted = gull.step(STEP, clock, boats, state === 'race' && (!online || Friends.rowsComputers()));
        if (hunted) { if (online) Friends.gull(hunted.lane, clock); gullCalls(hunted); }
    }
    if (online) Friends.send(boats.filter(b => b.log));
    const finished = boats.map(b => b.s.finishTime !== null ? secret(b) + 1 : b.gone ? 'gone' : 0).join() + !!alone();      // also when a time may be shown
    if (state !== 'race' && finished !== shown) showStandings();
    shown = finished;
    if (state === 'finish') ceremony(dt);
    if (state === 'race' && !Lesson.on && (player.s.finishTime !== null || clock > distance)) go('finish');   // at 1 m/s you have given up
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
    delete document.body.dataset.gull;
    callUntil = clock + 3.5;
}
function gullCalls(boat) {
    if (state !== 'race' || player.s.finishTime !== null) return;
    $('call').textContent = boat === player ? 'The gull is after you!' : `The gull is after ${boat.name}`;
    document.body.dataset.split = document.body.dataset.gull = true;
    callUntil = clock + 2.6;
}

function frame(now) {
    requestAnimationFrame(frame);        // first, so that an error in one frame never stops the race
    const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.1);
    last = now;
    update(dt);
    if (Lesson.on) Lesson.update(dt, player.s); else Tips.update(state, player.s, dt);
    Advice.update(Lesson.on ? 'lesson' : state, player.s, $('call').textContent !== '' || !$('tip').hidden);
    if (state === 'replay') { if (Replay.frame(stateTime)) podium(); } else if (state === 'intro') Intro.frame(stateTime); else if (state !== 'shed') render(dt);
    Sound.update(dt, {state, boats, player, distance, view, weather, launch, called: $('call').textContent, gull, split: 'split' in document.body.dataset && !('gull' in document.body.dataset)});
}
function render(dt) {
    const now = last || 0;
    // the Henley umpire holds the red flag up at 'Attention' and drops it at 'Go'
    const flag = place.stations && state === 'start' && stateTime > startIn - 1.6 ? 'up' : state === 'recall' && stateTime > REACTION ? 'red' :
        !place.stations && state === 'race' && stateTime > 0.25 && stateTime < 3.5 ? 'white' : null;
    view.traffic = traffic; view.gull = gull;
    view.draw(boats, player, distance, dt, now / 1000, still, flag, weather, player.s.time, Lesson.on ? null : launch);
    panel(dt);
}

for (let lane = 0; lane < 6; lane++) {
    const dot = document.createElement('i'); dot.id = 'dot' + lane; $('strip').append(dot);
}
// a new size empties the canvas, so draw right away
{
    const bottom = document.querySelector('.panel'), seen = new ResizeObserver(() => {
        // the numbers lie over the water: the boats stay above them
        document.body.style.setProperty('--foot', bottom.offsetHeight + 'px');
        for (const k in views) views[k].foot = bottom.offsetHeight;
        view.resize(); if (state !== 'shed' && view.w) render(0);
    });
    seen.observe($('course')); seen.observe(bottom);
}
$('again').textContent = AGAIN;
view.resize(); markChoices(); newRace(); go('home');
$('learn').addEventListener('click', lesson); $('learn-too').addEventListener('click', lesson);
if (Lesson.firstTime() && !/^#room-/i.test(location.hash)) lesson();
function invited() { const m = /^#room-([A-Z0-9]{5})$/i.exec(location.hash); if (m && ownPlace && !Friends.code && Lesson.on) leaveLesson(); if (m && ownPlace && !Friends.code) toFriends(m[1].toUpperCase()); }
invited(); addEventListener('hashchange', invited);
requestAnimationFrame(frame);
window.regatta = {get player() { return player; }, get boats() { return boats; }, get state() { return state; }, get chosen() { return chosen; }, get weather() { return weather; }, get gull() { return gull; }, get launch() { return launch; }, get traffic() { return traffic; }, get view() { return view; }, press, lift, RIVALS, time, toHome, help,
    // Races of story mode, which is not in the game now: shed.js, career.js, art.js and shed.css are kept but not loaded. config: {name, distance, params, start, look, rivals(level), test, onResult(result) -> note, onLeave(started)}
    prepare(config) { career = config; markChoices(); newRace(); go('menu'); },      // first the race screen
    race(config) { career = config; markChoices(); go('start'); }};
}
