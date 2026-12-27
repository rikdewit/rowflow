// What your coach has to say about your strokes in a race: a few words at the top of the screen, together with the shout from the megaphone.
// One thing at a time, only when you do it again and again, and a word of praise once it is better.
(function() {
const KEY = 'rowflow-coach', $ = id => document.getElementById(id), {PARTS} = Rowing;
const SHOWS = 2.8, REST = 6.5, FIRST = 4;       // s on the screen, s between two remarks, strokes before the first one
const SPRINT = 30;                              // s before the line that a sprint pays off most
const any = x => Object.keys(x.pressed).length > 0, bit = (e, much) => Math.abs(e) > much ? '' : 'a bit ';
// The costliest first. wrong: was it wrong in this stroke. say: x is the last stroke that was
const FAULTS = [
    {name: 'push early', wrong: x => any(x) && x.lost > 0.15, say: () => 'Blades in first, then push!'},
    {name: 'catch late', wrong: x => x.catchError > 0 && x.catchScore < 0.7, say: x => `Catch ${bit(x.catchError, 0.14)}sooner!`},
    {name: 'catch early', wrong: x => x.catchError < 0 && x.catchScore < 0.7, say: x => any(x) ? 'Too early! Slide further forward!' : 'Wait until you are fully forward!'},
    {name: 'release late', wrong: x => x.releaseError > 0 && x.releaseScore < 0.7, say: x => `Let go ${bit(x.releaseError, 0.14)}sooner!`},
    {name: 'release early', wrong: x => x.releaseError < 0 && x.releaseScore < 0.7, say: () => 'Hold on until the hands reach the body!'},
    {name: 'empty', wrong: (x, s) => PARTS.some(p => p in x.pressed && s.fresh(p) < 0.12), say: (x, s) => { const out = PARTS.filter(p => p in x.pressed && s.fresh(p) < 0.12); return `${out.length > 1 ? 'You’re empty! Row' : `Your ${out[0]} ${out[0] === 'back' ? 'is' : 'are'} empty! Row`} a few strokes without a push!`; }},
    {name: 'no push', wrong: (x, s) => !any(x) && (s.ten || s.freshness > 0.85), say: (x, s) => s.ten ? 'Push! It’s a power ten!' : 'You’re still fresh. Push with your legs!'}
];
const BETTER = ['That’s it!', 'Much better!', 'Yes, like that!'], GOOD = ['Beautiful strokes!', 'Good rhythm, keep it!', 'Clean! Keep going!'];
let on = true, s = null, seen = 0, until = 0, rest = 0, fault = null, called = false, praised = 0, turn = 0, tenAt = 0, told = new Map();
try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* no storage: on */ }

// what to say after this stroke: null, or the words
function judge() {
    const last = s.strokes.slice(-3), x = last[2], togo = (s.goal - s.distance) / Math.max(3, s.speed);
    if (!called && togo < SPRINT && s.fresh('legs') > 0.3) { called = true; fault = null; return 'Sprint now! Short strokes, push hard!'; }
    tenAt = s.tenReady ? tenAt + 1 : 0;
    if (s.time < rest) return null;
    if (tenAt > 3) { tenAt = -6; return 'Use your power ten!'; }
    // it was better in all strokes since the remark
    if (fault && last.every(y => !fault.wrong(y, s))) { fault = null; return BETTER[turn++ % 3]; }
    const now = FAULTS.find(f => f.wrong(x, s) && last.filter(y => f.wrong(y, s)).length > 1);
    // the same thing again only after a while, and the push at most twice in a race: rowing easy can be a plan
    if (now && s.time > (told.get(now)?.next ?? 0)) {
        const times = (told.get(now)?.times || 0) + 1;
        told.set(now, {times, next: now.name === 'no push' && times > 1 && !s.ten ? 1e9 : s.time + 14}); fault = now; return now.say(x, s);
    }
    if (s.time - praised > 25 && s.strokes.slice(-5).every(y => y.quality > 0.9)) { praised = s.time; return GOOD[turn++ % 3]; }
    return null;
}
function hide() { until = 0; $('coach').hidden = true; }
// busy: something else is written there, or a tip for new rowers already explains it
function update(state, sculler, busy) {
    if (sculler !== s) { s = sculler; seen = FIRST - 1; rest = 0; fault = null; called = false; praised = 0; tenAt = 0; told = new Map(); hide(); }
    if (state !== 'race' || !on || s.finishTime !== null || s.phase === 'crab') { if (until) hide(); seen = Math.max(seen, s.strokes.length); return; }
    if (until && (busy || s.time > until)) hide();
    if (s.strokes.length <= seen) return;
    seen = s.strokes.length;
    if (busy) return;
    const words = judge(); if (!words) return;
    $('coach-words').textContent = words; $('coach').hidden = false;
    until = s.time + SHOWS; rest = s.time + REST;
    Sound.coachSays(turn + seen);
}
function button() { const b = $('coach-on'); b.setAttribute('aria-pressed', on); b.textContent = `Advice from your coach: ${on ? 'on' : 'off'}`; }
$('coach-on').addEventListener('click', () => { on = !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* only for this visit */ } button(); });
button();
window.Advice = {update};
})();
