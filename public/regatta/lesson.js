// The first row, on the canal at Thêta: exercises one after the other, without rivals or a clock. This decides what to do next; game.js runs the boat, theta.js draws.
(function() {
const {Sculler, Crew} = Rowing, KEY = 'rowflow-lesson', $ = id => document.getElementById(id);
const CATCH = '<kbd class="mouse">Space</kbd><kbd class="touch"><i data-thumb="catch">Right</i> thumb</kbd>', PUSH = '<kbd class="mouse">Any letter</kbd><kbd class="touch"><i data-thumb="push">Left</i> thumb</kbd>';
const RATE = 45, MOST = 14;              // strokes a minute that count as a sprint; and after this many strokes you may always go on
const has = (x, part) => part in x.pressed, any = x => Object.keys(x.pressed).length > 0;
// need: good strokes. good: was this one. hint: what the coach shouts when it wasn't
const STEPS = [
    {title: 'Welcome to Thêta', words: `Your blades are in the water. Press and hold ${CATCH} to row away`, use: 'catch', say: 'Off you go!'},
    {title: 'Letting go', words: `Hold ${CATCH} while you pull. Let go when the hands reach the body`, use: 'catch', need: 3, say: 'Hands to the body!',
        good: x => x.releaseScore > 0.6, hint: x => x.releaseError < 0 ? 'Hold on a bit longer!' : 'Let go a bit sooner!'},
    {title: 'Catching', words: `Press and hold ${CATCH} again when the rower is fully forward`, use: 'catch', need: 3, say: 'Slide forward, then catch!',
        good: x => !x.first && x.catchScore > 0.6, hint: x => x.catchError < 0 ? 'Wait until you are forward!' : 'Catch a bit sooner!'},
    {title: 'Only legs', words: `Blades in? Then hold ${PUSH} too. Let go of it when the legs are straight, and finish the stroke without`, use: 'push', need: 4, say: 'Push with the legs only!',
        good: x => has(x, 'legs') && !has(x, 'arms') && x.lost < 0.15, hint: x => !any(x) ? 'Now push!' : x.lost >= 0.15 ? 'First the blades in, then push!' : has(x, 'arms') ? 'Only the legs! Let go sooner!' : 'Push sooner, with the legs!'},
    {title: 'Full push', words: `Hold ${PUSH} all the way: legs, back and arms. Let go of both together`, use: 'push', need: 4, say: 'Now legs, back and arms!',
        good: x => has(x, 'legs') && has(x, 'arms') && x.lost < 0.15, hint: x => !any(x) ? 'Now push!' : x.lost >= 0.15 ? 'First the blades in, then push!' : has(x, 'legs') ? 'Keep pushing, to the end!' : 'Push sooner, with the legs!'},
    {title: 'Catch your breath', words: 'Pushing makes you tired. Row on without it, and see the bars of legs, back and arms fill up', use: 'catch', need: 4, say: 'Easy! Long and relaxed!',
        good: x => !any(x), hint: () => 'No pushing now!'},
    {title: 'Sprint', words: `Catch a bit <b>before</b> you are fully forward and hold ${PUSH} right after it. Get above ${RATE} strokes a minute`, use: 'push', need: 4, say: 'Sprint! Short and fast!', live: s => `Rate ${Math.round(s.rate || 0)}`,
        good: x => x.rate >= RATE, hint: x => !any(x) ? 'Push right after the catch!' : 'Catch earlier! Shorter!'},
    {title: 'Power ten', words: 'For ten strokes a push costs nothing extra. Press <kbd class="mouse">Enter</kbd><span class="touch">the yellow button</span> and push hard, to the bridge of Geldrop', use: '', last: true, say: 'Power ten! To the bridge!'}
];
const PRAISE = ['Yes!', 'Nice one!', 'That’s it!', 'Beautiful!', 'Good stroke!'];
let on = false, at = 0, count = 0, tries = 0, strokes = 0, pause = 0, ended = 0, nextTrainer = 0, hooks = null, wasLive = '';

const done = () => { try { return !!localStorage.getItem(KEY); } catch (e) { return true; } };
const finished = () => { try { localStorage.setItem(KEY, 'done'); } catch (e) { /* only for this visit */ } };
// somebody who played before the lesson was there, doesn't have to go back to school
const firstTime = () => { try { return !done() && !['rowflow-race', 'rowflow-tips', 'rowflow-look', 'rowflow-name'].some(k => localStorage.getItem(k)); } catch (e) { return false; } };

function say(words, time = 2.2) { hooks.view.say = {words, until: (hooks.view.now || 0) + time}; Sound.coachSays(count + at); }
function card() {
    const step = STEPS[at], total = STEPS.length - 1;
    $('lesson-count').textContent = at ? `Exercise ${at} of ${total}` : 'Your first row';
    $('lesson-title').textContent = step.title; $('lesson-words').innerHTML = step.words;
    $('lesson-pips').innerHTML = '<i></i>'.repeat(step.need || 0); $('lesson-live').textContent = wasLive = '';
    $('lesson').className = ''; $('lesson').dataset.use = step.use; $('lesson-home').hidden = true; $('swap').hidden = at > 1;
    document.body.dataset.tip = step.use;
    pips(); hooks.changed(); room();
}
// the boat stays above the card; on a phone on its side the card stands beside it
function room() { if (hooks) hooks.view.card = matchMedia('(max-height:500px) and (min-width:560px)').matches ? 0 : $('lesson').offsetHeight + (STEPS[at].last ? innerHeight < 620 ? 66 : 40 : 16); }
addEventListener('resize', room);
function pips() { [...$('lesson-pips').children].forEach((p, i) => p.classList.toggle('on', i < count)); }
function begin(h) {
    hooks = h; on = true; at = count = tries = strokes = pause = ended = 0; nextTrainer = 95;
    document.body.dataset.lesson = true; $('lesson').hidden = false; card();
}
function end() { on = false; delete document.body.dataset.lesson; document.body.dataset.tip = ''; $('lesson').hidden = true; }
function goOn(s) {
    at++; count = tries = 0; strokes = s.strokes.length; card();
    say(STEPS[at].say, 3);
    if (STEPS[at].last) {
        s.tenReady = true;
        const bridge = s.distance + 115;          // the bend comes first, and it is still out of sight
        hooks.view.geldrop = bridge; hooks.finishAt(bridge + 22);
    }
}
// somebody from the club comes past, rowing home
function trainer(x) {
    const s = new Sculler(1e4), look = Look.any(), crew = new Crew(s, {error: 0.05, plan: [[0, 25, '']], openingFocus: []});
    s.water = null; s.lane = -1.16; s.markers = []; s.animals = []; s.neighbours = [];
    for (let i = 0; i < 1400; i++) crew.step(1 / 120);
    hooks.view.trainers.push({crew, mirror: x + s.distance, boat: {...look, suit: '#1b1d20', trim: '#f5cf12', name: '', s, lane: -1.16}});
}
function step(dt, s) {
    if (!on) return;
    const v = hooks.view;
    for (const t of v.trainers) t.crew.step(dt);
    v.trainers = v.trainers.filter(t => t.mirror - t.boat.s.distance > s.distance - 60);
    if (s.distance > nextTrainer && !v.geldrop) { trainer(s.distance + 85); if (Math.random() < 0.35) trainer(s.distance + 108); nextTrainer = s.distance + 130 + 60 * Math.random(); }
}
function update(dt, s) {
    if (!on) return;
    if (ended) { if ((ended -= dt) <= 0) { ended = 0; hooks.over(); } return; }
    if (s.finishTime !== null) {
        finished(); Tips.learned(); ended = 9; say('You are a rower now!', 6);
        $('lesson-count').textContent = 'Lesson done'; $('lesson-title').textContent = 'You can row!'; $('lesson-live').textContent = ''; $('lesson-pips').innerHTML = '';
        $('lesson-words').textContent = 'You know the catch, the release, pushing, resting, the sprint and the power ten. Time for a race.';
        $('lesson').className = 'done'; $('lesson-home').hidden = false; room(); document.body.dataset.tip = ''; delete $('lesson').dataset.use;
        return;
    }
    const step = STEPS[at];
    if (step.live) { const t = step.live(s); if (t !== wasLive) $('lesson-live').textContent = wasLive = t; }
    if (pause > 0) { if ((pause -= dt) <= 0) goOn(s); return; }
    if (at === 0) { if (s.phase === 'drive') goOn(s); return; }
    if (step.last) { if (s.tens && !$('lesson').className) { $('lesson').className = 'going'; room(); } return; }       // under way: only the title
    while (strokes < s.strokes.length) {
        const x = s.strokes[strokes++], ok = step.good(x);
        tries++; if (ok) count++;
        pips();
        if (count >= step.need || tries >= MOST) {
            say(count >= step.need ? 'Great! Next one!' : 'Good enough, on we go!'); $('lesson').className = 'done'; pause = 1.4;
            return;
        }
        if (ok) say(PRAISE[(count + at) % PRAISE.length], 1.2); else if (tries > 1 || at > 2) say(step.hint(x), 1.9);
    }
}
$('swap').addEventListener('click', e => { e.currentTarget.blur(); document.querySelector(`button[data-hands=${document.body.dataset.hands === 'left' ? 'right' : 'left'}]`).click(); });
$('lesson-home').addEventListener('click', () => { if (on) hooks.over(); });
window.Lesson = {begin, end, step, update, firstTime, finished, get on() { return on; }, get at() { return at; }, STEPS, trainer};
})();
