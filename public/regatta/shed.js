// The career on screen: story, shed, training, boat building and the mirror. Rules are in career.js, drawings in art.js.
{
const {CATALOG, GEARING} = Setup, {esc, line, rect, dot, path} = Art, {Sculler, clamp} = Rowing;
const root = document.getElementById('career');
const SAVE = 'rowflow-career';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STATS = {legs: 'Legs', back: 'Back', arms: 'Arms', stamina: 'Stamina'};
let game = null, play = null, screen = 'title', saved = true;

const load = () => { try { const g = JSON.parse(localStorage.getItem(SAVE)); return g && g.v === 1 ? g : null; } catch (e) { return null; } };
function save() { try { localStorage.setItem(SAVE, JSON.stringify(game)); } catch (e) { saved = false; } }

// what people in the story look like
const people = {};
for (const r of regatta.RIVALS) people[r.name] = r;
for (const n in Career.LOCALS) people[n] = {name: n, ...Career.LOCALS[n]};
people.Lindqvist.style = 'bun'; people.Vos.style = 'short';
const looks = n => ({...Career.LOOK, ...people[n]});
const myName = () => game.look.name.trim() || 'You';

function show(name, html) {
    play = null; screen = name; root.dataset.screen = name;
    root.innerHTML = html; root.scrollTop = 0;
}

// ---- title ----
function title() {
    const g = load();
    const back = g || Career.newGame();
    show('title', `<div class="cover">${Art.shed(back, true)}</div><section class="paper opening"><h1>The old shed</h1>
        <p>You inherit a rowing shed with a leaky wooden skiff inside. Fix it, train, and row your way up from the village race.</p>
        ${g ? `<button class="go" data-do="continue">Continue, week ${g.week}</button><button data-do="new">Start a new story</button>` : '<button class="go" data-do="new">Start the story</button>'}
        <button data-do="quick">Quick race</button></section>`);
}
function askNew() {
    if (!load()) return begin();
    show('ask', `<section class="paper middle"><h2>Start over?</h2><p>Your rower, boat and money from the current story will be gone.</p>
        <button class="go" data-do="title">Keep my story</button><button data-do="begin">Start over</button></section>`);
}
function begin() { game = Career.newGame(); save(); resume(); }

// ---- the story decides which screen comes next ----
function resume() {
    if (game.step === 'intro') return talk('intro', () => step('look'));
    if (game.step === 'look') return mirror();
    if (game.step === 'repair') return talk('repair', repair);
    if (game.step === 'repaired') return talk('repaired', () => step('week'));
    if (game.step === 'story') return talk(game.told, () => step('week'));
    hub();
}
function step(s) { game.step = s; save(); resume(); }

function talk(key, then) {
    const lines = Career.STORY[key]; let i = 0;
    const page = () => {
        const [who, words] = lines[i];
        show('talk', `<div class="cover">${Art.shed(game, true)}</div><section class="talk ${who ? '' : 'teller'}">${who ? `<div class="face">${Art.bust(looks(who))}</div>` : ''}
            <div>${who ? `<h2>${who}</h2>` : ''}<p>${words}</p></div><button class="go" data-do="next">${i < lines.length - 1 ? 'Next' : 'Continue'}</button></section>`);
        play = {next() { if (++i < lines.length) page(); else then(); }, space() { this.next(); }};
    };
    page();
}

// ---- the shed ----
const status = () => `<header><b>Week ${game.week}</b><span class="turns" aria-label="${game.actions} of ${Career.ACTIONS} actions left">${[0, 1, 2].map(i => `<i class="${i < game.actions ? 'on' : ''}"></i>`).join('')} ${game.actions} left</span>
    <span><b>${game.money}</b> coins</span><span class="tired">Tired <span class="meter"><i style="width:${game.tired}%" class="${game.tired > 60 ? 'red' : game.tired > 30 ? 'mid' : ''}"></i></span></span></header>`;
const statBars = (gains = {}) => `<dl class="stats">${Object.keys(STATS).map(k => {
    const now = game.stats[k], was = gains[k] ? gains[k][0] : now;
    return `<dt>${STATS[k]}</dt><dd><span class="meter"><i style="width:${now * 5}%" class="gain"></i><i style="width:${was * 5}%"></i></span><b>${now.toFixed(1)}</b>${gains[k] ? `<em>+${(now - was).toFixed(1)}</em>` : ''}</dd>`; }).join('')}</dl>`;
function hub(note = '') {
    const race = Career.RACES[game.race], none = game.actions < 1;
    const act = (what, name, info) => `<button data-do="${what}" ${none ? 'disabled' : ''}><b>${name}</b><span>${info}</span></button>`;
    show('hub', `${status()}<div class="room">${Art.shed(game)}</div>
        <div class="desk"><section class="race"><h2>${race.name}</h2><p>${race.distance} m against ${race.rivals.map(r => r[0]).join(', ')}. First prize ${race.pay[0]} coins.</p>
            <p>${note || (none ? 'Your week is full. Time to race.' : game.tired > 60 ? 'You are very tired. Rest before you race, or you start with empty arms and legs.' : 'Use your week well, then race.')}</p>
            <button class="go" data-do="race">Go to the race</button>
            <div class="two"><button data-do="test">Test row</button><button data-do="boat">Your boat</button></div></section>
        <section class="acts"><h2>This week</h2>${act('erg', 'Erg', 'A bit of everything')}${act('gym', 'Weights', 'Legs, back or arms')}${act('cardio', 'Run', 'Stamina')}${act('job', 'Repair job', 'Earns coins')}${act('rest', 'Rest', 'Less tired')}</section>
        <section><h2>${esc(myName())}</h2>${statBars()}<div class="two"><button data-do="look">Mirror</button><button data-do="book">Notebook</button></div><button class="quiet" data-do="title">Main menu</button></section></div>
        ${saved ? '' : '<p class="warn">Your browser doesn’t let this page save, so the story is lost when you close it.</p>'}`);
}
function book() {
    show('book', `<section class="paper middle"><h1>Wim’s notebook</h1>${Career.PAGES.map(([t, words], i) => i < game.pages ? `<h2>${t}</h2><p>${words}</p>` : '<p class="torn">The next page is stuck. Row another race first.</p>').filter((x, i) => i <= game.pages).join('')}
        <button class="go" data-do="hub">Back to the shed</button></section>`);
}

// ---- the mirror: what your rower looks like ----
const CHOICES = {
    skin: ['Skin', ['#f6d3b5', '#f3c7a2', '#d9a077', '#c98a5e', '#8a5a3c', '#6e4530']],
    style: ['Hair', ['short', 'long', 'bun', 'curls', 'cap', 'bald']],
    hair: ['Hair colour', ['#1b1512', '#5a3a22', '#a8622c', '#e8c66a', '#c9522c', '#b9c0c4']],
    suit: ['Suit', ['#12303a', '#2b5fa8', '#e2412f', '#1f7049', '#7a3f8c', '#e8eef0']],
    trim: ['Stripe and cap', ['#ffd21f', '#ffffff', '#e2412f', '#8fdcec', '#f08a3c', '#2fa36b']],
    boat: ['Boat', ['#b9783f', '#ffd21f', '#e2412f', '#2b5fa8', '#2fa36b', '#ffffff']],
    blade: ['Blades', ['#ffd21f', '#ffffff', '#e2412f', '#2b5fa8', '#2fa36b', '#f08a3c']]
};
const COLORS = {'#1b1512': 'black', '#5a3a22': 'brown', '#a8622c': 'chestnut', '#e8c66a': 'blond', '#c9522c': 'red', '#b9c0c4': 'grey', '#12303a': 'dark blue', '#2b5fa8': 'blue', '#e2412f': 'red', '#1f7049': 'dark green', '#7a3f8c': 'purple', '#e8eef0': 'light grey', '#ffd21f': 'yellow', '#ffffff': 'white', '#8fdcec': 'light blue', '#f08a3c': 'orange', '#2fa36b': 'green', '#b9783f': 'wood'};
function mirror() {
    const row = ([key, [name, options]]) => `<fieldset><legend>${name}</legend>${options.map((o, i) => `<button data-look="${key}" data-value="${o}" aria-pressed="${game.look[key] === o}" ${o[0] === '#' ? `class="swatch" style="background:${o}" aria-label="${key === 'skin' ? 'skin tone ' + (i + 1) : COLORS[o]}"` : ''}>${o[0] === '#' ? '' : o[0].toUpperCase() + o.slice(1)}</button>`).join('')}</fieldset>`;
    show('mirror', `<div class="glass"><div id="me">${Art.standing(game.look)}</div><div id="mine">${Art.boatSvg(game.look, game.boat)}</div></div>
        <section class="paper"><h1>Who rows here?</h1><label for="name">Name</label><input id="name" maxlength="14" autocomplete="off" placeholder="You" value="${esc(game.look.name)}">
        ${Object.entries(CHOICES).map(row).join('')}<button class="go" data-do="looked">${game.step === 'look' ? 'That’s me' : 'Back to the shed'}</button></section>`);
}
function pick(key, value) {
    game.look[key] = value; save();
    for (const b of root.querySelectorAll(`[data-look=${key}]`)) b.setAttribute('aria-pressed', b.dataset.value === value);
    root.querySelector('#me').innerHTML = Art.standing(game.look);
    root.querySelector('#mine').innerHTML = Art.boatSvg(game.look, game.boat);
}

// ---- scenes that move: training and jobs ----
function scene({name, how, button, box = '0 0 700 400', frame, down, up}) {
    show('scene', `<section class="stage"><header><h1>${name}</h1><button data-do="hub">Stop</button></header>
        <svg viewBox="${box}" id="stage" aria-label="${name}"></svg><p id="how">${how}</p>${button ? `<button class="go hold" id="hold">${button}</button>` : ''}</section>`);
    const me = play = {t: 0, down, up, held: false, svg: root.querySelector('#stage'),
        press() { if (me.held) return; me.held = true; if (down) down(); }, lift() { if (!me.held) return; me.held = false; if (up) up(); },
        words(s) { const p = root.querySelector('#how'); if (p) p.textContent = s; }};
    if (button) for (const el of [me.svg, root.querySelector('#hold')]) {
        el.style.touchAction = 'none';
        el.addEventListener('pointerdown', e => { e.preventDefault(); me.press(); });
        el.addEventListener('contextmenu', e => e.preventDefault());
    }
    let last = null;
    const tick = now => {
        if (play !== me) return;
        const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000);
        last = now; me.t += dt;
        const html = frame(dt, me.t, me);
        if (play === me && html) me.svg.innerHTML = html;
        requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return me;
}
const verdict = s => s > 0.85 ? 'Excellent session' : s > 0.6 ? 'Good session' : s > 0.35 ? 'Not bad' : 'A messy session, but it still helped';
function trained(kind, score) {
    if (game.actions < 1) return hub();
    const gains = Career.train(game, kind, clamp(score, 0, 1)); save();
    show('done', `${status()}<section class="paper middle"><h1>${verdict(score)}</h1><p>${Math.round(score * 100)}% of what this training could give you.</p>${statBars(gains)}
        <button class="go" data-do="hub">Back to the shed</button></section>`);
}

const wall = (floor = 345) => rect(0, 0, 700, 400, '#a86f43') + Array.from({length: 10}, (_, i) => rect(i * 72, 0, 3, floor, '#94603a')).join('') + rect(0, floor, 700, 400 - floor, '#80562f');

// the erg uses the real stroke, so you train the timing you need in a race
function erg() {
    const TOTAL = 12, s = new Sculler(500, () => 1, Career.params(game), Career.freshness(game)), scores = [];
    let said = 'Hold to pull', wheel = 0, counted = 0;
    const me = scene({name: 'Erg', button: 'Hold to pull', how: `${TOTAL} strokes. Hold space or the button when you are fully forward, let go when your hands reach your body.`,
        down() { if (s.phase === 'crab') s.freeOar(); else s.takeCatch(); }, up() { s.release(); },
        frame(dt) {
            if (dt > 0) for (let i = 0; i < 4; i++) s.step(dt / 4);
            if (s.phase === 'crab') s.freeOar();
            while (counted < s.strokes.length) {
                const x = s.strokes[counted++], ms = v => Math.round(Math.abs(v) * 1000);
                if (x.first || counted === 1) { said = 'Good, keep going'; continue; }
                scores.push((x.catchScore + x.releaseScore) / 2);
                said = x.catchScore > 0.9 && x.releaseScore > 0.9 ? 'Clean stroke' : x.catchScore < x.releaseScore ? `Pulled ${ms(x.catchError)} ms ${x.catchError < 0 ? 'early' : 'late'}` : `Let go ${ms(x.releaseError)} ms ${x.releaseError < 0 ? 'early' : 'late'}`;
            }
            if (scores.length >= TOTAL) return void trained('erg', scores.reduce((a, b) => a + b, 0) / TOTAL);
            wheel += dt * (60 + s.speed * 90);
            const hip = [292 + 86 * s.legs, 268], lean = -0.42 + 0.85 * s.back, sh = [hip[0] + Math.sin(lean) * 92, hip[1] - Math.cos(lean) * 92];
            const hand = [sh[0] - 92 + 76 * s.arms, sh[1] + 26 + 24 * s.arms];
            return wall() + line([[130, 300], [560, 290]], '#8fa3ab', 14) + line([[180, 300], [168, 356]], Art.INK, 12) + line([[545, 292], [556, 356]], Art.INK, 12)
                + dot(140, 262, 62, Art.INK) + dot(140, 262, 50, '#d5dde0') + `<g transform="rotate(${-wheel} 140 262)">${[0, 60, 120].map(a => `<g transform="rotate(${a} 140 262)">${line([[140, 216], [140, 308]], '#8fa3ab', 9)}</g>`).join('')}</g>` + dot(140, 262, 12, '#e2412f')
                + line([[150, 226], hand], '#5f6f76', 4) + rect(hip[0] - 26, 284, 56, 13, '#ffd21f', 'rx="6"') + line([[232, 296], [250, 262]], Art.INK, 12)
                + Art.side(game.look, {foot: [244, 272], hip, shoulder: sh, hand, lean, elbow: -1}) + line([[hand[0], hand[1] - 13], [hand[0], hand[1] + 13]], '#ffd21f', 9)
                + `<g>${rect(24, 22, 300, 96, Art.INK, 'rx="8"')}${rect(34, 32, 280, 76, '#cfe8d0', 'rx="4"')}<text x="48" y="64" class="lcd">${said}</text><text x="48" y="96" class="lcd small">${scores.length} of ${TOTAL} strokes${s.rate ? ', rate ' + Math.round(s.rate) : ''}</text></g>`;
        }});
    me.sculler = s;
}

function gymMenu() {
    const look = {legs: ['Squats', 'Pushes you off the start'], back: ['Deadlifts', 'Power through the middle'], arms: ['Bent-over rows', 'Strong finish, fewer crabs']};
    show('gym', `${status()}<section class="paper middle"><h1>Weights</h1><p>Six lifts. What do you train?</p><div class="pick">${Object.entries(look).map(([k, [n, i]]) => `<button data-do="lift-${k}"><svg viewBox="180 60 260 300" aria-hidden="true">${pose(k, 0.75)}</svg><b>${n}</b><span>${STATS[k]} now ${game.stats[k].toFixed(1)}. ${i}.</span></button>`).join('')}</div>
        <button data-do="hub">Back to the shed</button></section>`);
}
// h: 0 = down, 1 = where the lift is finished
function lifter(kind, h) {
    const mix = (a, b) => a + (b - a) * h;
    if (kind === 'legs') { const hip = [mix(352, 312), mix(272, 198)], lean = mix(-0.55, -0.05), sh = [hip[0] + Math.sin(lean) * 92, hip[1] - Math.cos(lean) * 92];
        return {hip, lean, sh, hand: [sh[0] - 16, sh[1] + 14], bar: [sh[0] + 8, sh[1] - 2]}; }
    if (kind === 'back') { const hip = [mix(356, 312), mix(236, 198)], lean = mix(-1.05, 0.04), sh = [hip[0] + Math.sin(lean) * 92, hip[1] - Math.cos(lean) * 92], hand = [mix(sh[0] - 2, sh[0] - 12), sh[1] + 95];
        return {hip, lean, sh, hand, bar: hand}; }
    const hip = [336, 214], lean = -0.95, sh = [hip[0] + Math.sin(lean) * 92, hip[1] - Math.cos(lean) * 92], hand = [mix(sh[0] - 4, sh[0] + 22), mix(sh[1] + 96, sh[1] + 34)];
    return {hip, lean, sh, hand, bar: hand};
}
function pose(kind, h) {
    const p = lifter(kind, h), plate = dot(...p.bar, 36, Art.INK) + dot(...p.bar, 27, '#e2412f') + dot(...p.bar, 7, '#d5dde0');
    const man = Art.side(game.look, {foot: [308, 340], hip: p.hip, shoulder: p.sh, hand: p.hand, lean: p.lean, elbow: kind === 'legs' ? 1 : -1});
    return kind === 'legs' ? plate + man : man + plate;
}
function gym(kind) {
    const REPS = 6, scores = [];
    let h = 0, up = false, spent = false, speed = 0.75, said = '';
    const score = () => { const e = h - 1; scores.push(Math.exp(-((Math.max(0, Math.abs(e) - 0.03) / 0.12) ** 2))); said = scores[scores.length - 1] > 0.8 ? 'Full lift' : e < 0 ? 'Too low' : 'Too far'; up = false; spent = true; };
    scene({name: {legs: 'Squats', back: 'Deadlifts', arms: 'Bent-over rows'}[kind], button: 'Hold to lift', how: 'Hold space or the button to lift. Let go when the middle of the weight is on the yellow line. Every lift has its own speed.',
        down() { if (h < 0.05) { up = true; spent = false; speed = 0.6 + Math.random() * 0.65; } }, up() { if (up) score(); },
        frame(dt) {
            if (up) { h += dt * speed * (1.15 - 0.3 * h); if (h > 1.3) score(); } else h = Math.max(0, h - dt * 1.7);
            if (scores.length >= REPS && h === 0) return void trained(kind, scores.reduce((a, b) => a + b, 0) / REPS);
            const y = lifter(kind, 1).bar[1];
            return wall() + line([[130, y], [560, y]], '#ffd21f', 5, 'stroke-dasharray="16 12"') + pose(kind, h)
                + `<text x="40" y="60" class="big">${spent ? said : ''}</text>` + Array.from({length: REPS}, (_, i) => dot(470 + i * 34, 52, 12, i < scores.length ? (scores[i] > 0.8 ? '#ffd21f' : '#e2412f') : '#00000040')).join('');
        }});
}

// a run on the dyke: hold to run harder, and keep your pulse steady while the ground goes up and down
function cardio() {
    const TIME = 24; let effort = 0.4, pulse = 0.35, way = 0, inside = 0, beat = 0;
    const ground = x => 336 - 26 * Math.sin(x / 210) - 16 * Math.sin(x / 97 + 1), LOW = 0.52, HIGH = 0.7;
    scene({name: 'Run along the canal', button: 'Hold to run harder', how: 'Hold space or the button to speed up, let go to ease off. Keep your heart in the yellow part of the bar. Uphill it beats faster.',
        frame(dt, t, me) {
            effort = clamp(effort + (me.held ? 0.75 : -0.65) * dt, 0.1, 1);
            way += dt * (90 + 170 * effort);
            const slope = (ground(way + 10) - ground(way - 10)) / 20;           // negative = up
            pulse += (0.2 + 0.68 * effort - 1.15 * slope - pulse) * dt * 1.1;
            pulse = clamp(pulse, 0, 1);
            const good = pulse > LOW && pulse < HIGH;
            if (t > 3 && good) inside += dt;
            if (t > TIME) return void trained('cardio', clamp(inside / (TIME - 3) * 1.1, 0, 1));
            beat += dt * (6 + 10 * pulse);
            const x = 260, y = ground(way), swing = Math.sin(way / 24), hip = [0, -128 + 4 * Math.abs(swing)], sh = [-14, hip[1] - 90];
            const foot = q => [-46 * q, -4 - 34 * Math.max(0, Math.cos(way / 24) * (q === swing ? 1 : -1))];
            const pts = Array.from({length: 36}, (_, i) => { const px = i * 20; return `${px} ${ground(way + px - x).toFixed(1)}`; });
            const trees = Array.from({length: 5}, (_, i) => { const px = ((i * 190 - way * 0.4) % 950 + 950) % 950 - 100; return rect(px - 5, 178, 10, 50, '#80562f') + dot(px, 160, 34, '#3f7a43') + dot(px + 10, 150, 20, '#5b9a50'); }).join('');
            return rect(0, 0, 700, 400, '#bfe6ea') + path('M0 210H700V400H0Z', '#94c25f') + trees + rect(0, 226, 700, 40, '#1f7f95') + path(`M0 400L${pts.join('L')}V400Z`, '#7fae4f') + `<path d="M${pts.join('L')}" fill="none" stroke="#e6d3a3" stroke-width="12"/>`
                + `<g transform="translate(${x} ${y}) scale(-.8 .8)">${Art.side(game.look, {hip, shoulder: sh, lean: -0.15, foot: foot(swing), foot2: foot(-swing), hand: [sh[0] - 30 + 32 * swing, sh[1] + 48 - 12 * swing], hand2: [sh[0] - 30 - 32 * swing, sh[1] + 48 + 12 * swing], elbow: -1, knee: 1})}</g>`
                + rect(96, 28, 570, 34, '#fff', 'rx="17"') + rect(96 + 570 * LOW, 28, 570 * (HIGH - LOW), 34, '#ffd21f')
                + `<g transform="translate(${96 + 570 * pulse} 45) scale(${calm ? 1 : 1 + 0.12 * Math.sin(beat)})">${path('M0 20C-34-4-20-26 0-12C20-26 34-4 0 20Z', good ? '#e2412f' : Art.INK)}</g><text x="30" y="54" class="big dark">${Math.max(0, Math.ceil(TIME - t))}</text>`;
        }});
}

function job() {
    const TIME = 16, owner = ['Bas', 'Fenna', 'Joris', 'Mo', 'Tilde'][Math.floor(Math.random() * 5)];
    const spots = Array.from({length: 24}, (_, i) => ({x: 80 + (i % 8) * 77 + Math.random() * 34, y: 150 + Math.floor(i / 8) * 42 + Math.random() * 18, r: 16 + Math.random() * 12, left: 1}));
    let brush = [350, 330], started = null, down = false;
    const rub = (s, n) => { s.left = Math.max(0, s.left - n); if (started === null) started = 0; };
    const me = scene({name: `Clean ${owner}’s boat`, how: 'Rub the algae off the hull before the time is up. With the keyboard: tap space.',
        frame(dt) {
            if (started !== null) started += dt;
            const left = spots.reduce((a, s) => a + s.left, 0), done = 1 - left / spots.length;
            if (left === 0 || started > TIME) {
                if (game.actions < 1) return void hub();
                const pay = Career.job(game, done); save();
                return void show('done', `${status()}<section class="paper middle"><h1>${done > 0.95 ? 'Spotless' : done > 0.6 ? 'Good work' : 'Half clean'}</h1><p>${owner} pays you ${pay} coins.</p><button class="go" data-do="hub">Back to the shed</button></section>`);
            }
            return wall() + line([[150, 240], [130, 380]], '#5f3d22', 16) + line([[550, 240], [570, 380]], '#5f3d22', 16) + path('M20 150Q350 100 680 150Q640 292 350 296Q60 292 20 150Z', people[owner].color, `stroke="${people[owner].shade}" stroke-width="7"`) + path('M60 168Q350 124 640 168', 'none', 'stroke="#ffffff80" stroke-width="8" stroke-linecap="round"')
                + spots.map(s => s.left ? dot(s.x, s.y, s.r, '#4d6b2a', `opacity="${0.25 + 0.7 * s.left}"`) : '').join('') + rect(brush[0] - 28, brush[1] - 14, 56, 28, '#ffd21f', 'rx="6"') + rect(brush[0] - 28, brush[1] + 6, 56, 9, '#2fa36b', 'rx="4"')
                + `<text x="30" y="58" class="big">${Math.ceil(TIME - (started || 0))} s</text>`;
        }});
    me.space = () => { const s = spots.find(s => s.left); if (s) { rub(s, 0.36); brush = [s.x, s.y]; } };
    me.svg.style.touchAction = 'none';
    me.svg.addEventListener('pointerdown', e => { down = true; me.svg.setPointerCapture(e.pointerId); });
    me.svg.addEventListener('pointerup', () => { down = false; });
    me.svg.addEventListener('pointercancel', () => { down = false; });
    me.svg.addEventListener('pointermove', e => {
        const p = point(me.svg, e), moved = Math.hypot(p[0] - brush[0], p[1] - brush[1]); brush = p;
        if (down) for (const s of spots) if (s.left && Math.hypot(p[0] - s.x, p[1] - s.y) < s.r + 22) rub(s, moved / 110);
    });
}
function point(svg, e) { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; }

// ---- repairing Wim's skiff: every piece has one place ----
function repair() {
    const oar = Art.oar(game.look, 'spoon', 0, 0, 0).replace('<g ', '<g data-s="1" ');
    const pieces = {
        plank: {name: 'Plank', at: [255, 150], from: [120, 420], art: rect(-60, -18, 120, 36, '#d9a15c', 'rx="5" stroke="#80562f" stroke-width="4"') + dot(-46, 0, 4, '#80562f') + dot(46, 0, 4, '#80562f')},
        seat: {name: 'Seat', at: [522, 150], from: [330, 420], art: rect(-24, -26, 48, 52, '#e6d3a3', 'rx="10" stroke="#80562f" stroke-width="4"')},
        rigger: {name: 'Riggers', at: [500, 150], from: [540, 420], art: [-1, 1].map(s => line([[-60, s * 34], [5, s * 96], [60, s * 34]], '#c4ced2', 9) + dot(5, s * 96, 8, '#e2412f')).join('')},
        oars: {name: 'Oars', at: [505, 150], from: [820, 420], art: `<g transform="translate(-80 -26)">${oar}</g><g transform="translate(-80 26)">${oar}</g>`}
    };
    const placed = {}; let drag = null;
    show('repair', `<section class="stage"><header><h1>Repair the skiff</h1></header><svg viewBox="0 -45 1000 585" id="stage"></svg><p id="how">Drag each piece to its place on the boat.</p></section>`);
    const svg = root.querySelector('#stage'); svg.style.touchAction = 'none';
    const draw = () => {
        const missing = Object.keys(pieces).filter(k => !placed[k]);
        svg.innerHTML = rect(0, -45, 1000, 585, '#80562f') + [110, 230, 350].map(y => rect(0, y, 1000, 4, '#6b4626')).join('') + rect(0, 345, 1000, 195, '#a86f43')
            + Art.boat(game.look, game.boat, missing)
            + (placed.plank ? `<g transform="translate(255 150)">${pieces.plank.art}</g>` : path('M205 140L232 130L250 142L280 128L306 146L290 166L262 160L236 172L214 162Z', '#1c140d'))
            + missing.map(k => { const p = pieces[k], at = drag && drag.k === k ? drag.at : p.from; return `<g data-piece="${k}" tabindex="0" role="button" aria-label="${p.name}, press Enter to fit" class="piece" transform="translate(${at[0]} ${at[1]}) scale(${drag && drag.k === k || k !== 'rigger' ? 1 : 0.62})">${rect(-90, -60, 180, 120, 'transparent')}${p.art}</g>${drag && drag.k === k ? '' : `<text x="${p.from[0]}" y="520" class="tag">${p.name}</text>`}`; }).join('')
            + (drag ? `<circle cx="${pieces[drag.k].at[0]}" cy="${pieces[drag.k].at[1]}" r="62" fill="none" stroke="#ffd21f" stroke-width="6" stroke-dasharray="14 10"/>` : '');
    };
    const put = k => {
        placed[k] = true; draw();
        const n = Object.keys(placed).length, p = root.querySelector('#how');
        if (n === 4) { p.innerHTML = 'She’s whole again.'; svg.insertAdjacentHTML('afterend', '<button class="go" data-do="floated">Put her in the water</button>'); play = {space: () => step('repaired')}; }
        else p.textContent = {plank: 'No more leak.', seat: 'The seat slides again.', rigger: 'The riggers hold the oars.', oars: 'Wooden spoons, just like Wim’s.'}[k];
    };
    svg.addEventListener('pointerdown', e => {
        const g = e.target.closest('[data-piece]'); if (!g) return;
        e.preventDefault(); drag = {k: g.dataset.piece, at: point(svg, e)}; svg.setPointerCapture(e.pointerId); draw();
    });
    svg.addEventListener('pointermove', e => { if (drag) { drag.at = point(svg, e); draw(); } });
    const drop = e => {
        if (!drag) return;
        const {k, at} = drag, to = pieces[k].at; drag = null;
        if (e.type === 'pointerup' && Math.hypot(at[0] - to[0], at[1] - to[1]) < 95) put(k);
        else { draw(); root.querySelector('#how').textContent = 'Not quite. Drop it on the yellow circle.'; }
    };
    svg.addEventListener('pointerup', drop); svg.addEventListener('pointercancel', drop);
    svg.addEventListener('keydown', e => { const g = e.target.closest('[data-piece]'); if (g && e.key === 'Enter') { put(g.dataset.piece); const n = svg.querySelector('[data-piece]'); if (n) n.focus(); } });
    draw();
}

// ---- your boat: drag parts onto it, or press the button ----
function workshop(note = '') {
    const card = (slot, k) => { const p = CATALOG[slot][k], own = game.owned.includes(k), on = game.boat[slot] === k, poor = !own && game.money < p.price;
        return `<article class="${on ? 'on' : ''}"><div class="part" ${on || poor ? '' : `data-part="${k}"`}>${Art.partIcon(slot, k, game.look)}</div><h3>${p.name}</h3><p class="plus">${p.good}</p><p class="minus">${p.bad}</p>
            <button data-fit="${k}" ${on || poor ? 'disabled' : ''}>${on ? 'On your boat' : own ? 'Fit' : poor ? `Costs ${p.price}` : `Buy for ${p.price}`}</button></article>`; };
    show('workshop', `${status()}<div class="bench" id="bench">${Art.boatSvg(game.look, game.boat)}</div>
        <div class="tools"><p role="status">${note || 'Drag a part onto the boat, or use its button. Changing parts takes no time from your week.'}</p><button data-do="test">Test row</button><button class="go" data-do="hub">Back to the shed</button></div>
        ${Object.keys(CATALOG).map(slot => `<section class="shelf"><h2>${CATALOG[slot].name}</h2><div>${Object.keys(CATALOG[slot]).filter(k => k !== 'name').map(k => card(slot, k)).join('')}</div></section>`).join('')}
        <section class="shelf"><h2>Gearing</h2><p>Moves the dark ring on your oars. Free to change.</p><div>${Object.entries(GEARING).map(([k, p]) => `<article class="${game.boat.gearing === k ? 'on' : ''}"><h3>${p.name}</h3><p class="plus">${p.good}</p><p class="minus">${p.bad}</p><button data-gear="${k}" ${game.boat.gearing === k ? 'disabled' : ''}>${game.boat.gearing === k ? 'Set' : 'Choose'}</button></article>`).join('')}</div></section>`);
}
function fitPart(k) {
    const slot = Career.find(k), what = Career.fit(game, k), y = root.scrollTop;
    if (what === 'poor') return;
    save(); workshop(`${CATALOG[slot][k].name} ${what === 'bought' ? 'bought and fitted' : 'fitted'}. Take a test row to feel it.`);
    root.scrollTop = y;
}
function dragPart(e, el) {
    e.preventDefault();
    const ghost = el.cloneNode(true), bench = root.querySelector('#bench'); ghost.className = 'ghost'; root.append(ghost);
    const place = ev => { ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px'; const b = bench.getBoundingClientRect(); bench.classList.toggle('over', ev.clientY < b.bottom && ev.clientY > b.top); };
    const end = ev => {
        removeEventListener('pointermove', place); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
        ghost.remove(); const over = bench.classList.contains('over'); bench.classList.remove('over');
        if (over && ev.type === 'pointerup') fitPart(el.dataset.part);
    };
    place(e); addEventListener('pointermove', place); addEventListener('pointerup', end); addEventListener('pointercancel', end);
}

// ---- to the water ----
const BEAM = {wide: 1.2, round: 1, narrow: 0.8};
function config(more) {
    const l = game.look;
    return {params: Career.params(game), start: Career.freshness(game), rivals: [], look: {...l, name: myName(), color: l.boat, shade: Art.shade(l.boat, 0.7), beam: BEAM[game.boat.hull]}, ...more};
}
function race() {
    const r = Career.RACES[game.race]; let ended = false;
    regatta.race(config({distance: r.distance,
        rivals: r.rivals.map(([name, level, error]) => ({...people[name], name, error, params: Career.rivalParams(level), beam: BEAM.wide})),
        onResult(result) {
            ended = true;
            const o = Career.finishRace(game, result);
            game.step = 'story'; game.told = o.story; save();
            return (o.pay ? `You earn ${o.pay} coins. ` : 'No prize money. ') + (o.prize === 'glass' ? 'And you win a fibreglass hull!' : o.prize ? 'And 150 extra from Vos.' : '');
        },
        onLeave() { if (ended) resume(); else hub('You left before the finish. The race is still waiting for you.'); }}));
}
function test() {
    const from = screen === 'workshop' ? workshop : hub;
    let note = '';
    regatta.race(config({distance: 250,
        onResult(r) {
            if (r.out) return 'Two false starts. Nobody saw it.';
            const t = regatta.time(r.time), before = game.lastTest;
            game.lastTest = r.time; save();
            note = `Last test row: ${t} over 250 m.`;
            return before ? `The row before this was ${regatta.time(before)}.` : 'Remember this time, change something, and row again.';
        },
        onLeave() { from(note); }}));
}

const DO = {title, new: askNew, begin, continue() { game = load(); resume(); }, quick() { regatta.toMenu(); }, next() { play.next(); }, hub: () => hub(), book, look: mirror,
    looked() { game.look.name = root.querySelector('#name').value.trim(); if (game.step === 'look') step('repair'); else { save(); hub(); } },
    floated() { step('repaired'); }, boat: () => workshop(), race, test, erg, gym: gymMenu, cardio, job,
    rest() { Career.rest(game); save(); hub('You sleep in, and wake up fresher.'); },
    'lift-legs': () => gym('legs'), 'lift-back': () => gym('back'), 'lift-arms': () => gym('arms')};
const COSTS = ['erg', 'gym', 'cardio', 'job', 'rest'];
root.addEventListener('click', e => {
    const b = e.target.closest('[data-do],[data-look],[data-fit],[data-gear]');
    if (!b || b.disabled) return;
    if (b.dataset.look) return pick(b.dataset.look, b.dataset.value);
    if (b.dataset.fit) return fitPart(b.dataset.fit);
    if (b.dataset.gear) { const y = root.scrollTop; game.boat.gearing = b.dataset.gear; save(); workshop('Gearing changed. Your strokes will take a little ' + {light: 'less time.', middle: 'getting used to.', heavy: 'longer.'}[b.dataset.gear]); root.scrollTop = y; return; }
    const what = b.dataset.do;
    if (b.closest('.scene') && screen !== 'hub') return;       // the shed as a backdrop
    if (COSTS.includes(what) && game.actions < 1) return hub('Your week is full. Time to race.');
    DO[what]();
});
root.addEventListener('input', e => { if (e.target.id === 'name') { game.look.name = e.target.value; save(); } });
root.addEventListener('pointerdown', e => { const p = e.target.closest('[data-part]'); if (p) dragPart(e, p); });
const inShed = () => regatta.state === 'shed';
addEventListener('keydown', e => {
    if (!inShed() || e.target.tagName === 'INPUT') return;
    if (e.code === 'Escape' && game && ['scene', 'workshop', 'book', 'gym', 'done'].includes(screen)) return hub();
    if (e.code !== 'Space' || !play) return;
    e.preventDefault();
    if (e.repeat) return;
    if (play.space) play.space(); else if (play.press) play.press();
});
addEventListener('keyup', e => { if (e.code === 'Space' && inShed() && play) { e.preventDefault(); if (play.lift) play.lift(); } });
for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => { if (play && play.lift) play.lift(); });
regatta.onShed = title;
title();
window.shed = {get game() { return game; }, get screen() { return screen; }, get play() { return play; }};
}
