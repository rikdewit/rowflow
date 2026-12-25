// The first row, on the canal at Thêta: exercises one after the other, without rivals or a clock. This decides what to do next; game.js runs the boat, theta.js draws.
(function() {
const {Sculler, Crew} = Rowing, KEY = 'rowflow-lesson', $ = id => document.getElementById(id);
const CATCH = '<kbd class="mouse">Space</kbd><kbd class="touch"><i data-thumb="catch">Right</i> thumb</kbd>', PUSH = '<kbd class="mouse">Any letter</kbd><kbd class="touch"><i data-thumb="push">Left</i> thumb</kbd>';
const RATE = 45, MOST = 24;              // strokes a minute that count as a sprint; and after this many strokes you may always go on
const has = (x, part) => part in x.pressed, any = x => Object.keys(x.pressed).length > 0;
// need: good strokes. good: was this one. hint: what the coach shouts when it wasn't. push: this one is about both buttons together
const pushHint = x => !any(x) ? 'Now push!' : x.lost >= 0.15 ? 'First catch, then push!' : null;
const STEPS = [
    {title: 'Welcome', words: `Your blades are in the water. Press and hold ${CATCH} to pull them through`, use: 'catch', say: 'Off you go!'},
    {title: 'Full strokes', words: `Hold ${CATCH} for the whole pull. Let go when the hands reach the body: the rower slides forward again. Then hold for the next stroke`, use: 'catch', need: 8, say: 'Long, full strokes!',
        good: x => x.length > 0.7, hint: () => 'Hold on, all the way to the body!'},
    {title: 'The release', words: `Now the timing. Let go of ${CATCH} at the moment the hands touch the body. Too late, and your oars get stuck`, use: 'catch', need: 6, say: 'Watch the hands!',
        good: x => x.releaseScore > 0.6, hint: x => x.releaseError < 0 ? 'Hold on a bit longer!' : 'Let go a bit sooner!'},
    {title: 'The catch', words: `Hold ${CATCH} again at the moment the rower is fully forward, with bent knees`, use: 'catch', need: 6, say: 'Slide forward, then catch!',
        good: x => !x.first && x.catchScore > 0.6, hint: x => x.catchError < 0 ? 'Wait until you are forward!' : 'Catch a bit sooner!'},
    {title: 'Full push', words: `Use both together. Hold ${CATCH}, and right after it hold ${PUSH} too. Keep both down until the hands reach the body, then let go of both`, use: 'push', push: true, need: 8, say: 'Catch, then push! Hold both!',
        good: x => has(x, 'legs') && has(x, 'arms') && x.lost < 0.15, hint: x => pushHint(x) || (has(x, 'legs') ? 'Keep both down, to the end!' : 'Push sooner, right after the catch!')},
    {title: 'Only legs', words: `Again hold ${CATCH} and then ${PUSH}. When the legs are straight, let go of ${PUSH} but keep ${CATCH} down. That saves your back and arms`, use: 'push', push: true, need: 8, say: 'Push with the legs only!',
        good: x => has(x, 'legs') && !has(x, 'arms') && x.lost < 0.15, hint: x => pushHint(x) || (has(x, 'arms') ? 'Only the legs! Stop pushing sooner!' : 'Push sooner, right after the catch!')},
    {title: 'Catch your breath', words: 'Pushing makes you tired. Row on without it, and see the bars of legs, back and arms fill up', use: 'catch', need: 6, say: 'Easy! Long and relaxed!',
        good: x => !any(x), hint: () => 'No pushing now!'},
    {title: 'Sprint', words: `Hold ${CATCH} a bit <b>before</b> you are fully forward, and ${PUSH} right after it. Get above ${RATE} strokes a minute`, use: 'push', push: true, need: 6, say: 'Sprint! Short and fast!', live: s => `Rate ${Math.round(s.rate || 0)}`,
        good: x => any(x) && x.rate >= RATE, hint: x => pushHint(x) || 'Catch earlier! Shorter!'},
    {title: 'Power ten', words: 'Ten strokes as hard as you can: that is how crews overtake. Start it with <kbd class="mouse">Enter</kbd><span class="touch">the yellow button</span>', use: '', last: true, say: 'Power ten! Press the button!', live: s => s.ten ? `${s.ten} to go` : ''}
];
// what the card explains when you push without the blades in the water
const EARLY = `You pushed before the catch. With the blades out of the water there is nothing to push against. First hold ${CATCH}, then hold ${PUSH} as well`;
const NO_PUSH = `You are not pushing yet. Keep ${CATCH} down, and hold ${PUSH} at the same time. You go on when you have used both`;
// without crabs in the water and in calm weather there is only one way to get stuck: holding on after the end of the stroke
const CRAB = `Your oar got stuck: that is called a crab. You held on too long. Tap ${PUSH} fast to free it. Next time, let go of ${CATCH} just before the end of the stroke`;
const TEN = [`This is your power ten. For ten strokes pushing hardly tires you, so hold ${PUSH} in every stroke, right after the catch`,
    'That was your power ten. In a race you earn one when you pass a 250 m sign in good flow. Now row on to the bridge'];
const PRAISE = ['Yes!', 'Nice one!', 'That’s it!', 'Beautiful!', 'Good stroke!'];
let on = false, at = 0, count = 0, tries = 0, strokes = 0, pause = 0, ended = 0, nextTrainer = 0, hooks = null, wasLive = '', told = '', pushed = false, idle = 0, crab = 0;       // crab: strokes that the explanation of a crab still stays

const done = () => { try { return !!localStorage.getItem(KEY); } catch (e) { return true; } };
const finished = () => { try { localStorage.setItem(KEY, 'done'); } catch (e) { /* only for this visit */ } };
// somebody who played before the lesson was there, doesn't have to go back to school
const firstTime = () => { try { return !done() && !['rowflow-race', 'rowflow-tips', 'rowflow-look', 'rowflow-name'].some(k => localStorage.getItem(k)); } catch (e) { return false; } };

function say(words, time = 2.2) { hooks.view.say = {words, until: (hooks.view.now || 0) + time}; Sound.coachSays(count + at); }
function card() {
    const step = STEPS[at], total = STEPS.length - 1;
    $('lesson-count').textContent = at ? `Exercise ${at} of ${total}` : 'Your first row';
    $('lesson-title').textContent = step.title; told = ''; tell(step.words);
    $('lesson-pips').innerHTML = '<i></i>'.repeat(step.need || 0); $('lesson-live').textContent = wasLive = '';
    $('lesson').className = ''; $('lesson').dataset.use = step.use; $('lesson-home').hidden = true; $('swap').hidden = at > 1;
    document.body.dataset.tip = step.use;
    pips(); hooks.changed(); room();
}
// the words on the card
function tell(words, wrong = false) {
    if (words === told) return;
    told = words; $('lesson-words').innerHTML = words; $('lesson-words').classList.toggle('wrong', wrong);
    hooks.changed(); room();
}
// the boat stays above the card; on a phone on its side the card stands beside it
function room() { if (hooks) hooks.view.card = matchMedia('(max-height:500px) and (min-width:560px)').matches ? 0 : $('lesson').offsetHeight + (STEPS[at].last ? innerHeight < 620 ? 66 : 40 : 16); }
addEventListener('resize', room);
function pips() { [...$('lesson-pips').children].forEach((p, i) => p.classList.toggle('on', i < count)); }
function begin(h) {
    hooks = h; on = true; at = count = tries = strokes = pause = ended = crab = 0; nextTrainer = 95;
    document.body.dataset.lesson = true; $('lesson').hidden = false; card();
}
function end() { on = false; delete document.body.dataset.lesson; document.body.dataset.tip = ''; $('lesson').hidden = true; }
function goOn(s) {
    at++; count = tries = idle = crab = 0; strokes = s.strokes.length; card();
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
    hooks.view.trainers.push({crew, mirror: x + s.distance, boat: {...look, suit: '#f5cf12', trim: '#5b3a22', name: '', s, lane: -1.16}});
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
        $('lesson-words').className = ''; $('lesson-words').textContent = 'You know the catch, the release, pushing, resting, the sprint and the power ten. Time for a race.';
        $('lesson').className = 'done'; $('lesson-home').hidden = false; room(); document.body.dataset.tip = ''; delete $('lesson').dataset.use;
        return;
    }
    const step = STEPS[at];
    if (step.live) { const t = step.live(s); if (t !== wasLive) $('lesson-live').textContent = wasLive = t; }
    if (s.phase === 'crab') {
        if (strokes >= s.strokes.length && crab) return;        // still stuck
        if (pause > 0) { pause = 0; goOn(s); }
        strokes = s.strokes.length; if (!step.push) tries++; crab = 3;          // the stroke that got stuck is never a good one
        tell(CRAB, true); document.body.dataset.tip = 'push'; say('Let go before the end!', 3.5);
        return;
    }
    if (crab && document.body.dataset.tip !== STEPS[at].use) document.body.dataset.tip = STEPS[at].use;       // free again
    if (crab && step.last && s.strokes.length > strokes) { strokes = s.strokes.length; if (!--crab) tell(step.words); }
    // Push goes down while the blades are still in the air: say so right away
    const early = s.pushing && !pushed && s.phase === 'recovery'; pushed = s.pushing;
    if (step.push && early && pause <= 0 && !crab) { tell(EARLY, true); say('First catch, then push!'); }
    if (pause > 0) { if ((pause -= dt) <= 0) goOn(s); return; }
    if (at === 0) { if (s.phase === 'drive') goOn(s); return; }
    if (step.last) { if (s.tens && !crab) tell(TEN[s.ten ? 0 : 1]); return; }       // what it is, while you do it
    while (strokes < s.strokes.length) {
        const x = s.strokes[strokes++], ok = step.good(x);
        if (any(x) || !step.push) tries++; else idle++;        // without a push you never get past an exercise with pushing
        if (ok) count++;
        if (tries > 1 && !$('swap').hidden) { $('swap').hidden = true; room(); }       // you know your thumbs by now
        pips();
        if (count >= step.need || tries >= MOST) {
            say(count >= step.need ? 'Great! Next one!' : 'Good enough, on we go!'); $('lesson').className = 'done'; pause = 1.4;
            return;
        }
        if (crab && !--crab) tell(step.words);
        if (any(x)) idle = 0;
        const wrong = any(x) ? x.lost >= 0.15 && EARLY : idle > 1 && NO_PUSH;          // the first stroke you may still be reading
        if (step.push && !crab) tell(wrong || step.words, !!wrong);
        if (ok) say(PRAISE[(count + at) % PRAISE.length], 1.2); else if (tries > 1 || at > 2) say(step.hint(x), 1.9);
    }
}
$('swap').addEventListener('click', e => { e.currentTarget.blur(); document.querySelector(`button[data-hands=${document.body.dataset.hands === 'left' ? 'right' : 'left'}]`).click(); });
$('lesson-home').addEventListener('click', () => { if (on) hooks.over(); });
window.Lesson = {begin, end, step, update, firstTime, finished, get on() { return on; }, get at() { return at; }, STEPS, trainer};
})();
